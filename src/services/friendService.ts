import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAt,
  endAt,
  onSnapshot,
  serverTimestamp,
  Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Friendship,
  BlockRecord,
  UserPublicSummary,
  getFriendshipId,
  getBlockId
} from '../types/friend';
import { UserProfile } from '../types/user';

/**
 * Searches for users by username prefix or exact email match.
 * Excludes the current user and provides clean public preview profiles.
 */
export async function searchUsers(
  searchTerm: string,
  currentUserId: string
): Promise<UserPublicSummary[]> {
  const term = searchTerm.trim().toLowerCase().replace(/^@/, '');
  if (!term || term.length < 2) {
    return [];
  }

  const resultsMap = new Map<string, UserPublicSummary>();
  const path = 'usernames';

  try {
    // 1. If input contains '@', attempt email search query
    if (term.includes('@')) {
      const emailQ = query(
        collection(db, 'usernames'),
        where('emailLower', '==', term),
        limit(5)
      );
      const emailSnap = await getDocs(emailQ);
      emailSnap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.uid && d.uid !== currentUserId) {
          resultsMap.set(d.uid, {
            uid: d.uid,
            username: d.username || docSnap.id,
            displayName: d.displayName || d.username || docSnap.id,
            photoURL: d.photoURL || '',
            email: d.emailLower || ''
          });
        }
      });
    }

    // 2. Search by username prefix / range
    const usernameQ = query(
      collection(db, 'usernames'),
      orderBy('username'),
      startAt(term),
      endAt(term + '\uf8ff'),
      limit(10)
    );

    const userSnap = await getDocs(usernameQ);
    userSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d.uid && d.uid !== currentUserId) {
        resultsMap.set(d.uid, {
          uid: d.uid,
          username: d.username || docSnap.id,
          displayName: d.displayName || d.username || docSnap.id,
          photoURL: d.photoURL || '',
          email: d.emailLower || ''
        });
      }
    });

    // 3. Fallback: check exact username match
    if (!resultsMap.has(term)) {
      const exactSnap = await getDoc(doc(db, 'usernames', term));
      if (exactSnap.exists()) {
        const d = exactSnap.data();
        if (d.uid && d.uid !== currentUserId) {
          resultsMap.set(d.uid, {
            uid: d.uid,
            username: d.username || exactSnap.id,
            displayName: d.displayName || d.username || exactSnap.id,
            photoURL: d.photoURL || '',
            email: d.emailLower || ''
          });
        }
      }
    }

    return Array.from(resultsMap.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return [];
  }
}

/**
 * Checks if a block exists between two users in either direction.
 */
export async function isBlockedRelationship(uidA: string, uidB: string): Promise<boolean> {
  try {
    const blockAtoB = await getDoc(doc(db, 'blocks', getBlockId(uidA, uidB)));
    if (blockAtoB.exists()) return true;

    const blockBtoA = await getDoc(doc(db, 'blocks', getBlockId(uidB, uidA)));
    return blockBtoA.exists();
  } catch {
    return false;
  }
}

/**
 * Sends a friend request to a target user.
 * Validates deterministic doc IDs, pending status, and prevents requests to/from blocked users.
 */
export async function sendFriendRequest(
  currentUser: UserProfile,
  targetUser: UserPublicSummary
): Promise<void> {
  if (currentUser.uid === targetUser.uid) {
    throw new Error('You cannot send a friend request to yourself.');
  }

  const friendshipId = getFriendshipId(currentUser.uid, targetUser.uid);
  const path = `friendships/${friendshipId}`;

  try {
    // 1. Verify neither user has blocked the other
    const blocked = await isBlockedRelationship(currentUser.uid, targetUser.uid);
    if (blocked) {
      throw new Error('Cannot send friend request: This user cannot be contacted.');
    }

    // 2. Check existing relationship state
    const existingSnap = await getDoc(doc(db, 'friendships', friendshipId));
    if (existingSnap.exists()) {
      const data = existingSnap.data() as Friendship;
      if (data.status === 'accepted') {
        throw new Error('You are already friends with this user.');
      }
      if (data.status === 'pending') {
        if (data.requesterId === currentUser.uid) {
          throw new Error('You have already sent a friend request to this user.');
        } else {
          throw new Error('This user already sent you a friend request. You can accept it from incoming requests!');
        }
      }
    }

    // 3. Create pending friendship record
    const participants = [currentUser.uid, targetUser.uid].sort() as [string, string];
    const newFriendship: Record<string, any> = {
      id: friendshipId,
      participants,
      requesterId: currentUser.uid,
      addresseeId: targetUser.uid,
      status: 'pending',
      requesterSnapshot: {
        uid: currentUser.uid,
        username: currentUser.username,
        displayName: currentUser.displayName,
        photoURL: currentUser.photoURL || ''
      },
      addresseeSnapshot: {
        uid: targetUser.uid,
        username: targetUser.username,
        displayName: targetUser.displayName,
        photoURL: targetUser.photoURL || ''
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, 'friendships', friendshipId), newFriendship);
  } catch (error: any) {
    if (error.message && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Accepts an incoming friend request. Only the addressee can accept.
 */
export async function acceptFriendRequest(
  friendshipId: string,
  currentUserId: string
): Promise<void> {
  const path = `friendships/${friendshipId}`;
  try {
    const friendshipRef = doc(db, 'friendships', friendshipId);
    const snap = await getDoc(friendshipRef);
    if (!snap.exists()) {
      throw new Error('Friend request no longer exists.');
    }
    const data = snap.data() as Friendship;
    if (data.addresseeId !== currentUserId) {
      throw new Error('Only the recipient of the friend request can accept it.');
    }

    await updateDoc(friendshipRef, {
      status: 'accepted',
      updatedAt: serverTimestamp()
    });
  } catch (error: any) {
    if (error.message && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Declines an incoming friend request. Removes the pending record cleanly.
 */
export async function declineFriendRequest(
  friendshipId: string,
  currentUserId: string
): Promise<void> {
  const path = `friendships/${friendshipId}`;
  try {
    const friendshipRef = doc(db, 'friendships', friendshipId);
    const snap = await getDoc(friendshipRef);
    if (!snap.exists()) return;

    const data = snap.data() as Friendship;
    if (data.addresseeId !== currentUserId && data.requesterId !== currentUserId) {
      throw new Error('Not authorized to decline this request.');
    }

    await deleteDoc(friendshipRef);
  } catch (error: any) {
    if (error.message && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Cancels an outgoing pending friend request.
 */
export async function cancelFriendRequest(
  friendshipId: string,
  currentUserId: string
): Promise<void> {
  const path = `friendships/${friendshipId}`;
  try {
    const friendshipRef = doc(db, 'friendships', friendshipId);
    const snap = await getDoc(friendshipRef);
    if (!snap.exists()) return;

    const data = snap.data() as Friendship;
    if (data.requesterId !== currentUserId) {
      throw new Error('Only the sender can cancel this request.');
    }

    await deleteDoc(friendshipRef);
  } catch (error: any) {
    if (error.message && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Removes an existing accepted friend.
 */
export async function removeFriend(
  friendshipId: string,
  currentUserId: string
): Promise<void> {
  const path = `friendships/${friendshipId}`;
  try {
    const friendshipRef = doc(db, 'friendships', friendshipId);
    const snap = await getDoc(friendshipRef);
    if (!snap.exists()) return;

    const data = snap.data() as Friendship;
    if (!data.participants.includes(currentUserId)) {
      throw new Error('You are not a member of this friendship.');
    }

    await deleteDoc(friendshipRef);
  } catch (error: any) {
    if (error.message && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Blocks a user:
 * 1. Creates a block document `/blocks/{currentUserId}_{targetUserId}`
 * 2. Dissolves any existing friendship or pending request between them.
 */
export async function blockUser(
  currentUser: UserProfile,
  targetUser: UserPublicSummary
): Promise<void> {
  if (currentUser.uid === targetUser.uid) {
    throw new Error('You cannot block yourself.');
  }

  const blockId = getBlockId(currentUser.uid, targetUser.uid);
  const blockPath = `blocks/${blockId}`;
  const friendshipId = getFriendshipId(currentUser.uid, targetUser.uid);

  try {
    // 1. Create block document
    await setDoc(doc(db, 'blocks', blockId), {
      id: blockId,
      blockerId: currentUser.uid,
      blockedId: targetUser.uid,
      blockedUserSnapshot: {
        uid: targetUser.uid,
        username: targetUser.username,
        displayName: targetUser.displayName,
        photoURL: targetUser.photoURL || ''
      },
      createdAt: serverTimestamp()
    });

    // 2. Dissolve any active or pending friendship
    const friendSnap = await getDoc(doc(db, 'friendships', friendshipId));
    if (friendSnap.exists()) {
      await deleteDoc(doc(db, 'friendships', friendshipId)).catch(() => {});
    }
  } catch (error: any) {
    if (error.message && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, blockPath);
  }
}

/**
 * Unblocks a previously blocked user.
 */
export async function unblockUser(
  currentUserId: string,
  blockedUserId: string
): Promise<void> {
  const blockId = getBlockId(currentUserId, blockedUserId);
  const blockPath = `blocks/${blockId}`;

  try {
    await deleteDoc(doc(db, 'blocks', blockId));
  } catch (error: any) {
    if (error.message && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, blockPath);
  }
}

/**
 * Real-time subscription to all friendships involving the current user.
 * Catches errors with the standard Firestore error handler.
 */
export function subscribeToFriendships(
  currentUserId: string,
  onUpdate: (friendships: Friendship[]) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const path = 'friendships';
  const q = query(
    collection(db, 'friendships'),
    where('participants', 'array-contains', currentUserId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Friendship[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Friendship);
      });
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Real-time subscription to the current user's blocked list.
 */
export function subscribeToBlockedUsers(
  currentUserId: string,
  onUpdate: (blocks: BlockRecord[]) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const path = 'blocks';
  const q = query(
    collection(db, 'blocks'),
    where('blockerId', '==', currentUserId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: BlockRecord[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as BlockRecord);
      });
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
