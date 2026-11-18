import { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'yusufhaveliwala53@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  username: string;
  bio?: string;
  themePreference?: 'light' | 'dark' | 'system';
  timetableMode?: 'manual' | 'picture';
  lastLoginAt?: Timestamp | string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface LoginEvent {
  id: string;
  uid: string;
  email: string;
  displayName?: string;
  username?: string;
  provider?: string;
  userAgent?: string;
  timestamp: Timestamp | string;
}

export interface UsernameDoc {
  uid: string;
  createdAt: Timestamp | string;
}

export interface UpdateProfileInput {
  displayName?: string;
  photoURL?: string;
  bio?: string;
  themePreference?: 'light' | 'dark' | 'system';
  timetableMode?: 'manual' | 'picture';
}
