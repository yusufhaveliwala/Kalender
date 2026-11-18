/**
 * Authentication & Security Middleware
 * Provides password hashing, JWT token issue/verification, and user session isolation.
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { storage, StoredUser } from './storage';
import { UserProfile } from '../src/types';
import { verifyFirebaseToken } from './timetable-vision-service';

const JWT_SECRET = process.env.JWT_SECRET || 'kalandar-secret-signing-key-production';

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

export function generateToken(user: UserProfile): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

export async function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    // Check query param for fallback / demo access
    if (typeof req.query.token === 'string') {
      token = req.query.token;
    }
  }

  // 1. Check if the token is a valid Firebase ID token (from Google Sign-In)
  if (authHeader) {
    try {
      const fbUser = await verifyFirebaseToken(authHeader);
      if (fbUser) {
        let storedUser = await storage.getUserById(fbUser.uid);
        if (!storedUser) {
          const newUser: StoredUser = {
            id: fbUser.uid,
            name: fbUser.email?.split('@')[0] || 'User',
            email: (fbUser.email || `${fbUser.uid}@firebase.user`).toLowerCase(),
            passwordHash: '',
            preferences: {
              hijriMethod: 'umm_al_qura',
              hijriMoonOffset: 0,
              workingHoursStart: '09:00',
              workingHoursEnd: '18:00',
              workDays: [1, 2, 3, 4, 5],
              enabledCalendars: {
                gregorian: true,
                indian_festival: true,
                indian_holiday: true,
                islamic_hijri: true,
                international: true,
                personal: true,
                work: true,
                travel: true
              },
              reminderIntervals: [1, 3, 7, 14, 30],
              culturalInterests: {
                indianFestivals: true,
                indianHolidays: true,
                islamicHijri: true,
                internationalObservances: true
              },
              notificationPreferences: {
                inApp: true,
                browser: true,
                quietHoursStart: '22:00',
                quietHoursEnd: '07:00'
              },
              theme: 'light'
            },
            createdAt: new Date().toISOString()
          };
          await storage.createUser(newUser);
          storedUser = newUser;
        }

        const isAdminEmail =
          (fbUser.email || '').trim().toLowerCase() === 'yusufhaveliwala53@gmail.com';

        req.user = {
          id: storedUser.id,
          name: storedUser.name,
          email: storedUser.email,
          role: isAdminEmail ? 'admin' : storedUser.role,
          preferences: storedUser.preferences,
          createdAt: storedUser.createdAt
        };
        return next();
      }
    } catch (fbErr) {
      console.warn('Firebase token verification error in authMiddleware:', fbErr);
    }
  }

  // 2. Check if the token is a local JWT token (from custom login / registration)
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string };
      const storedUser = await storage.getUserById(decoded.id);

      if (storedUser) {
        req.user = {
          id: storedUser.id,
          name: storedUser.name,
          email: storedUser.email,
          role: storedUser.role,
          preferences: storedUser.preferences,
          createdAt: storedUser.createdAt
        };
        return next();
      }
    } catch (err) {
      // If token was explicitly passed but neither Firebase nor JWT could verify it:
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }
  }

  // 3. Fallback for unauthenticated access: use primary demo account so visitors can explore
  const defaultUser = await storage.getUserById('usr_demo_primary');
  if (defaultUser) {
    req.user = {
      id: defaultUser.id,
      name: defaultUser.name,
      email: defaultUser.email,
      role: defaultUser.role,
      preferences: defaultUser.preferences,
      createdAt: defaultUser.createdAt
    };
    return next();
  }

  res.status(401).json({ error: 'Authentication required' });
}
