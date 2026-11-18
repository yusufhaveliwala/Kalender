import {
  collection,
  query,
  limit,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { UserProfile, LoginEvent } from '../types/user';
import { Conversation, ChatMessage } from '../types/chat';

function toMillis(val: any): number {
  if (!val) return 0;
  if (typeof val === 'object' && typeof val.toMillis === 'function') {
    return val.toMillis();
  }
  if (typeof val === 'object' && typeof val.seconds === 'number') {
    return val.seconds * 1000;
  }
  const parsed = new Date(val).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Admin-only real-time subscription to ALL user accounts in Firestore (/users).
 */
export function subscribeToAllUsers(
  onUpdate: (users: UserProfile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path));

  return onSnapshot(
    q,
    (snapshot) => {
      const users: UserProfile[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as UserProfile;
        users.push({
          ...data,
          uid: data.uid || docSnap.id
        });
      });

      // Sort by most recently logged in / updated
      users.sort((a, b) => {
        const tA = toMillis(a.lastLoginAt) || toMillis(a.updatedAt) || toMillis(a.createdAt);
        const tB = toMillis(b.lastLoginAt) || toMillis(b.updatedAt) || toMillis(b.createdAt);
        return tB - tA;
      });

      onUpdate(users);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Admin-only real-time subscription to recent user login audit events (/loginEvents).
 */
export function subscribeToLoginEvents(
  onUpdate: (events: LoginEvent[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'loginEvents';
  const q = query(collection(db, path), limit(250));

  return onSnapshot(
    q,
    (snapshot) => {
      const events: LoginEvent[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as LoginEvent;
        events.push({
          ...data,
          id: data.id || docSnap.id
        });
      });

      events.sort((a, b) => toMillis(b.timestamp) - toMillis(a.timestamp));
      onUpdate(events);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Admin-only real-time subscription to EVERY conversation on the platform (/conversations).
 */
export function subscribeToAllConversations(
  onUpdate: (conversations: Conversation[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'conversations';
  const q = query(collection(db, path));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Conversation[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Conversation;
        items.push({
          ...data,
          id: docSnap.id
        });
      });

      items.sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onUpdate(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Admin-only read-only subscription to all messages inside any selected conversation.
 */
export function subscribeToConversationMessagesAdmin(
  conversationId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `conversations/${conversationId}/messages`;
  const q = query(collection(db, 'conversations', conversationId, 'messages'), limit(300));

  return onSnapshot(
    q,
    (snapshot) => {
      const msgs: ChatMessage[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ChatMessage;
        msgs.push({
          ...data,
          id: docSnap.id
        });
      });

      msgs.sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
      onUpdate(msgs);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}
