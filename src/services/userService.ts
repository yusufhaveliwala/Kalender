import {
  doc,
  getDoc,
  writeBatch,
  updateDoc,
  serverTimestamp,
  Timestamp,
  setDoc
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { UserProfile, UpdateProfileInput } from '../types/user';

/**
 * Normalizes username to lowercase alphanumeric and underscores only.
 * Strips special characters, spaces, and trims to between 3 and 25 characters.
 */
export function normalizeUsername(input: string): string {
  const clean = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (clean.length < 3) {
    return `user_${Math.floor(1000 + Math.random() * 9000)}`;
  }
  return clean.slice(0, 25);
}

/**
 * Checks if a normalized username is currently available.
 */
export async function isUsernameAvailable(normalizedUsername: string): Promise<boolean> {
  const path = `usernames/${normalizedUsername}`;
  try {
    const usernameDoc = await getDoc(doc(db, 'usernames', normalizedUsername));
    return !usernameDoc.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Generates an available unique username using a seed (display name or email prefix).
 * If collision occurs, appends short numerical tokens until an unclaimed username is found.
 */
export async function findUniqueUsername(seed: string): Promise<string> {
  let base = normalizeUsername(seed);
  let candidate = base;
  let counter = 1;

  while (!(await isUsernameAvailable(candidate))) {
    const suffix = `${Math.floor(100 + Math.random() * 900)}`;
    const maxBaseLen = 30 - (suffix.length + 1);
    candidate = `${base.slice(0, maxBaseLen)}_${suffix}`;
    counter++;
    if (counter > 10) {
      candidate = `user_${Date.now().toString(36).slice(-6)}`;
      break;
    }
  }

  return candidate;
}

/**
 * Ensures the username document has public search preview data populated.
 * Handles users created in Stage 1 without search preview data.
 */
export async function syncUsernameDirectory(profile: UserProfile): Promise<void> {
  if (!profile.username) return;
  const usernameRef = doc(db, 'usernames', profile.username.toLowerCase());
  try {
    await setDoc(
      usernameRef,
      {
        uid: profile.uid,
        username: profile.username.toLowerCase(),
        displayName: profile.displayName || profile.username,
        photoURL: profile.photoURL || '',
        emailLower: (profile.email || '').toLowerCase(),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  } catch (error) {
    console.warn('Could not sync username search directory:', error);
  }
}

/**
 * Fetches user profile document by UID.
 */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const userDocRef = doc(db, 'users', uid);
    const snap = await getDoc(userDocRef);
    if (!snap.exists()) {
      return null;
    }
    const profile = snap.data() as UserProfile;
    // Asynchronously ensure search directory is synchronized
    syncUsernameDirectory(profile).catch(() => {});
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Handles user login:
 * If user profile exists, returns it without overwriting.
 * If user is logging in for the first time, allocates a unique normalized username
 * and initializes their Firestore profile record atomically in a batch write.
 */
export async function createOrGetUserProfile(authUser: User): Promise<UserProfile> {
  const uid = authUser.uid;
  const existing = await getUserProfile(uid);
  if (existing) {
    return existing;
  }

  // Derive initial username seed from displayName or email
  const seed = authUser.displayName || (authUser.email ? authUser.email.split('@')[0] : 'user');
  const uniqueUsername = await findUniqueUsername(seed);

  const userDocPath = `users/${uid}`;
  const usernameDocPath = `usernames/${uniqueUsername}`;

  try {
    const batch = writeBatch(db);

    // 1. Reserve username document with search preview fields
    const usernameRef = doc(db, 'usernames', uniqueUsername);
    batch.set(usernameRef, {
      uid,
      username: uniqueUsername,
      displayName: authUser.displayName || uniqueUsername,
      photoURL: authUser.photoURL || '',
      emailLower: (authUser.email || '').toLowerCase(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // 2. Create user profile document
    const userRef = doc(db, 'users', uid);
    const profilePayload: Record<string, any> = {
      uid,
      displayName: authUser.displayName || uniqueUsername,
      email: authUser.email || '',
      username: uniqueUsername,
      photoURL: authUser.photoURL || '',
      bio: '',
      themePreference: 'system',
      lastLoginAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    batch.set(userRef, profilePayload);
    await batch.commit();

    const createdProfile: UserProfile = {
      uid,
      displayName: profilePayload.displayName,
      email: profilePayload.email,
      username: uniqueUsername,
      photoURL: profilePayload.photoURL,
      bio: '',
      themePreference: 'system',
      lastLoginAt: Timestamp.now(),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    };

    // Record initial login event
    recordUserLogin(createdProfile, true).catch(() => {});

    return createdProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userDocPath} & ${usernameDocPath}`);
  }
}

/**
 * Records a user's login timestamp on their profile and writes an immutable login audit event.
 * Uses sessionStorage deduplication on routine refreshes while always recording explicit sign-ins.
 */
export async function recordUserLogin(
  profile: UserProfile,
  forceNewEvent = false
): Promise<void> {
  if (!profile?.uid) return;
  const sessionKey = `kalandar_login_recorded_${profile.uid}`;
  if (!forceNewEvent) {
    try {
      if (sessionStorage.getItem(sessionKey)) {
        return;
      }
      sessionStorage.setItem(sessionKey, '1');
    } catch {
      // Ignore storage errors
    }
  } else {
    try {
      sessionStorage.setItem(sessionKey, '1');
    } catch {}
  }

  // 1. Update lastLoginAt on user profile
  const userRef = doc(db, 'users', profile.uid);
  updateDoc(userRef, {
    lastLoginAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }).catch((err) => {
    console.warn('Could not update lastLoginAt:', err);
  });

  // 2. Append immutable login audit log
  const eventId = `login_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const loginRef = doc(db, 'loginEvents', eventId);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 290) : 'server';

  try {
    await setDoc(loginRef, {
      id: eventId,
      uid: profile.uid,
      email: (profile.email || '').slice(0, 254),
      displayName: (profile.displayName || profile.username || 'User').slice(0, 100),
      username: (profile.username || '').slice(0, 30),
      provider: 'google.com',
      userAgent: ua,
      timestamp: serverTimestamp()
    });
  } catch (error) {
    console.warn('Could not record login event:', error);
  }
}

/**
 * Updates mutable profile fields for the authenticated user.
 * Protected identity fields (uid, email, createdAt) cannot be modified.
 */
export async function updateUserProfile(
  uid: string,
  updates: UpdateProfileInput,
  currentUsername?: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const payload: Record<string, any> = {
      updatedAt: serverTimestamp()
    };

    if (updates.displayName !== undefined) {
      payload.displayName = updates.displayName.trim().slice(0, 100);
    }
    if (updates.photoURL !== undefined) {
      payload.photoURL = updates.photoURL.trim().slice(0, 1000);
    }
    if (updates.bio !== undefined) {
      payload.bio = updates.bio.trim().slice(0, 300);
    }
    if (updates.themePreference !== undefined) {
      payload.themePreference = updates.themePreference;
    }
    if (updates.timetableMode !== undefined) {
      payload.timetableMode = updates.timetableMode;
    }

    await updateDoc(userRef, payload);

    // Also update username search snapshot if displayName or photoURL changed
    if (currentUsername && (updates.displayName !== undefined || updates.photoURL !== undefined)) {
      const usernameRef = doc(db, 'usernames', currentUsername.toLowerCase());
      const usernameUpdate: Record<string, any> = {
        updatedAt: serverTimestamp()
      };
      if (updates.displayName !== undefined) {
        usernameUpdate.displayName = updates.displayName.trim().slice(0, 100);
      }
      if (updates.photoURL !== undefined) {
        usernameUpdate.photoURL = updates.photoURL.trim().slice(0, 1000);
      }
      await updateDoc(usernameRef, usernameUpdate).catch((err) => {
        console.warn('Failed to update username preview:', err);
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
