import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  AuthError
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../services/firebase';
import { createOrGetUserProfile, getUserProfile, recordUserLogin } from '../services/userService';
import { UserProfile, isAdminEmail } from '../types/user';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const CACHED_PROFILE_KEY = 'kalandar_cached_profile';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(CACHED_PROFILE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(() => !auth.currentUser && !localStorage.getItem(CACHED_PROFILE_KEY));
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async (firebaseUser: User, explicitSignIn = false) => {
    try {
      const profile = await createOrGetUserProfile(firebaseUser);
      setUserProfile(profile);
      try {
        localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(profile));
      } catch {}
      // Non-blocking login timestamp & audit log
      recordUserLogin(profile, explicitSignIn).catch(() => {});
      return profile;
    } catch (err: any) {
      console.error('Failed to load or create user profile:', err);
      // Attempt read-only fallback in case rules allow get
      const existing = await getUserProfile(firebaseUser.uid).catch(() => null);
      if (existing) {
        setUserProfile(existing);
        try {
          localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(existing));
        } catch {}
        recordUserLogin(existing, explicitSignIn).catch(() => {});
        return existing;
      }
      setError(err?.message || 'Failed to initialize user profile document.');
      return null;
    }
  };

  useEffect(() => {
    // onAuthStateChanged keeps the user logged in across page refreshes
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setError(null);
      if (currentUser) {
        setUser(currentUser);
        await fetchProfile(currentUser, false);
      } else {
        setUser(null);
        setUserProfile(null);
        try {
          localStorage.removeItem(CACHED_PROFILE_KEY);
        } catch {}
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      setUser(result.user);
      await fetchProfile(result.user, true);
    } catch (err: any) {
      const authErr = err as AuthError;
      if (authErr.code === 'auth/popup-closed-by-user') {
        setError('Sign-in cancelled. The popup window was closed before completing authentication.');
      } else if (authErr.code === 'auth/cancelled-popup-request') {
        setError('Sign-in was cancelled due to multiple simultaneous requests.');
      } else if (authErr.code === 'auth/popup-blocked') {
        setError('The Google sign-in popup was blocked by your browser. Please allow popups for this site.');
      } else if (authErr.code === 'auth/network-request-failed') {
        setError('Network error: Unable to reach Google authentication servers.');
      } else if (authErr.code === 'auth/unauthorized-domain') {
        setError(`This domain (${window.location.hostname}) is not authorized for OAuth in the Firebase Console. Please add it to Authentication > Settings > Authorized domains.`);
      } else {
        setError(authErr.message || 'An unexpected error occurred during Google sign-in.');
      }
      console.error('Google Sign-In Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = Boolean(
    (user && user.emailVerified && isAdminEmail(user.email)) ||
    (!user && userProfile && isAdminEmail(userProfile.email))
  );

  const signOutUser = async () => {
    setLoading(true);
    const currentUid = user?.uid;
    try {
      await signOut(auth);
      setUser(null);
      setUserProfile(null);
      setError(null);
      try {
        localStorage.removeItem(CACHED_PROFILE_KEY);
        if (currentUid) {
          sessionStorage.removeItem(`kalandar_login_recorded_${currentUid}`);
        }
      } catch {}
    } catch (err: any) {
      setError(err?.message || 'Failed to sign out');
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      const profile = await getUserProfile(user.uid);
      if (profile) {
        setUserProfile(profile);
      }
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        isAdmin,
        loading,
        error,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
        clearError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
