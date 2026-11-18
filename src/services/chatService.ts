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
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  increment,
  Unsubscribe
} from 'firebase/firestore';
import { db } from './firebase';
import {
  Conversation,
  ChatMessage,
  ChatCard,
  ConversationType,
  LastMessageSnapshot
} from '../types/chat';
import { UserPublicSummary } from '../types/friend';
import { Trip } from '../types/trip';

const CONVERSATIONS_COLLECTION = 'conversations';
const MESSAGES_COLLECTION = 'messages';

/**
 * Predictable deterministic direct conversation ID: conv_{minUid}_{maxUid}
 */
export function getDirectConversationId(u1: string, u2: string): string {
  const sorted = [u1, u2].sort();
  return `conv_${sorted[0]}_${sorted[1]}`;
}

/**
 * Predictable trip group conversation ID: conv_trip_{tripId}
 */
export function getTripConversationId(tripId: string): string {
  return `conv_trip_${tripId}`;
}

/**
 * Client-side rate limiting tracker: prevents flooding messages faster than 1 message per 600ms
 * or more than 6 messages within 5 seconds.
 */
const sendHistory: number[] = [];
export function checkClientSendRateLimit(): { allowed: boolean; waitMs?: number } {
  const now = Date.now();
  // Filter entries in last 5000ms
  const recent = sendHistory.filter((t) => now - t < 5000);
  if (recent.length >= 8) {
    const oldestInWindow = recent[0];
    const waitMs = Math.max(500, 5000 - (now - oldestInWindow));
    return { allowed: false, waitMs };
  }
  // Cooldown between individual consecutive messages
  const lastTime = sendHistory[sendHistory.length - 1];
  if (lastTime && now - lastTime < 500) {
    return { allowed: false, waitMs: 500 - (now - lastTime) };
  }
  sendHistory.push(now);
  if (sendHistory.length > 20) sendHistory.shift();
  return { allowed: true };
}

/**
 * Creates or retrieves a 1-on-1 direct conversation between two confirmed friends.
 */
export async function getOrCreateDirectConversation(
  currentUser: { uid: string; displayName: string; username: string; photoURL?: string },
  friend: UserPublicSummary
): Promise<string> {
  const convId = getDirectConversationId(currentUser.uid, friend.uid);
  const convRef = doc(db, CONVERSATIONS_COLLECTION, convId);
  const convSnap = await getDoc(convRef);

  if (convSnap.exists()) {
    // Optionally update participant snapshots if changed
    const data = convSnap.data() as Conversation;
    const currentSnap = data.participantSnapshots?.[currentUser.uid];
    if (
      !currentSnap ||
      currentSnap.displayName !== currentUser.displayName ||
      currentSnap.photoURL !== currentUser.photoURL
    ) {
      await updateDoc(convRef, {
        [`participantSnapshots.${currentUser.uid}`]: {
          uid: currentUser.uid,
          displayName: currentUser.displayName,
          username: currentUser.username,
          photoURL: currentUser.photoURL || ''
        },
        [`participantSnapshots.${friend.uid}`]: {
          uid: friend.uid,
          displayName: friend.displayName,
          username: friend.username,
          photoURL: friend.photoURL || ''
        },
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }
    return convId;
  }

  const newConv: Conversation = {
    id: convId,
    type: 'direct',
    participants: [currentUser.uid, friend.uid],
    participantSnapshots: {
      [currentUser.uid]: {
        uid: currentUser.uid,
        displayName: currentUser.displayName,
        username: currentUser.username,
        photoURL: currentUser.photoURL || ''
      },
      [friend.uid]: {
        uid: friend.uid,
        displayName: friend.displayName,
        username: friend.username,
        photoURL: friend.photoURL || ''
      }
    },
    unreadCounts: {
      [currentUser.uid]: 0,
      [friend.uid]: 0
    },
    typing: {
      [currentUser.uid]: false,
      [friend.uid]: false
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(convRef, newConv);
  return convId;
}

/**
 * Creates or retrieves a collaborative trip group conversation.
 */
export async function getOrCreateTripConversation(
  trip: Trip,
  currentUser: { uid: string; displayName: string; username: string; photoURL?: string }
): Promise<string> {
  const convId = getTripConversationId(trip.id);
  const convRef = doc(db, CONVERSATIONS_COLLECTION, convId);
  const convSnap = await getDoc(convRef);

  // Ensure participants includes all confirmed trip participants + creator
  const allParticipantIds = Array.from(
    new Set([...trip.participantIds, trip.creatorId, currentUser.uid])
  );

  if (convSnap.exists()) {
    const data = convSnap.data() as Conversation;
    const missingParticipants = allParticipantIds.filter(
      (id) => !data.participants.includes(id)
    );
    if (missingParticipants.length > 0 || data.title !== trip.title) {
      await updateDoc(convRef, {
        participants: allParticipantIds,
        title: `${trip.title} (${trip.destination})`,
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }
    return convId;
  }

  const unreadMap: Record<string, number> = {};
  const snapshotsMap: Record<string, UserPublicSummary> = {};

  allParticipantIds.forEach((uid) => {
    unreadMap[uid] = 0;
    if (trip.participants?.[uid]) {
      snapshotsMap[uid] = trip.participants[uid];
    }
  });

  // Ensure current user snapshot is present
  snapshotsMap[currentUser.uid] = {
    uid: currentUser.uid,
    displayName: currentUser.displayName,
    username: currentUser.username,
    photoURL: currentUser.photoURL || ''
  };

  const newConv: Conversation = {
    id: convId,
    type: 'trip',
    tripId: trip.id,
    title: `${trip.title} (${trip.destination})`,
    participants: allParticipantIds,
    participantSnapshots: snapshotsMap,
    unreadCounts: unreadMap,
    typing: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(convRef, newConv);
  return convId;
}

/**
 * Subscribes to all conversations where the user is a participant.
 */
export function subscribeToUserConversations(
  userId: string,
  onUpdate: (conversations: Conversation[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, CONVERSATIONS_COLLECTION),
    where('participants', 'array-contains', userId)
  );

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

      // Sort client-side by updatedAt descending
      items.sort((a, b) => {
        const timeA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt ? new Date(a.updatedAt).getTime() : 0);
        const timeB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt ? new Date(b.updatedAt).getTime() : 0);
        return timeB - timeA;
      });

      onUpdate(items);
    },
    (err) => {
      console.error('Conversations subscription error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Subscribes to real-time messages in a specific conversation.
 */
export function subscribeToMessages(
  conversationId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const messagesRef = collection(db, CONVERSATIONS_COLLECTION, conversationId, MESSAGES_COLLECTION);
  const q = query(messagesRef, limit(150));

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

      // Sort chronologically ascending
      msgs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
        const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
        return timeA - timeB;
      });

      onUpdate(msgs);
    },
    (err) => {
      console.error('Messages subscription error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Sends a message inside a conversation with optional rich card attachment.
 */
export async function sendMessage(
  conversationId: string,
  sender: { uid: string; displayName: string; username: string; photoURL?: string },
  text: string,
  card?: ChatCard
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed && !card) {
    throw new Error('Message cannot be empty.');
  }

  if (trimmed.length > 2000) {
    throw new Error('Message exceeds 2000 characters maximum.');
  }

  // Check rate limit
  const rate = checkClientSendRateLimit();
  if (!rate.allowed) {
    const sec = Math.ceil((rate.waitMs || 1000) / 1000);
    throw new Error(`Slow down! Please wait ${sec}s before sending another message.`);
  }

  const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const messageDocRef = doc(db, CONVERSATIONS_COLLECTION, conversationId, MESSAGES_COLLECTION, messageId);

  const newMsg: ChatMessage = {
    id: messageId,
    conversationId,
    senderId: sender.uid,
    senderName: sender.displayName || 'Friend',
    senderUsername: sender.username || '',
    senderPhotoURL: sender.photoURL || '',
    text: trimmed || (card ? `Shared: ${card.title}` : ''),
    readBy: [sender.uid],
    createdAt: serverTimestamp()
  };

  if (card) {
    newMsg.card = card;
  }

  // 1. Write message document
  await setDoc(messageDocRef, newMsg);

  // 2. Update conversation document metadata
  const convRef = doc(db, CONVERSATIONS_COLLECTION, conversationId);
  const convSnap = await getDoc(convRef);
  if (convSnap.exists()) {
    const convData = convSnap.data() as Conversation;
    const updates: any = {
      lastMessage: {
        text: trimmed || (card ? `Shared: ${card.title}` : ''),
        senderId: sender.uid,
        senderName: sender.displayName || 'Friend',
        createdAt: serverTimestamp(),
        hasCard: !!card
      },
      updatedAt: serverTimestamp()
    };

    // Increment unread count for other participants
    convData.participants.forEach((pId) => {
      if (pId !== sender.uid) {
        updates[`unreadCounts.${pId}`] = increment(1);
      }
    });

    await updateDoc(convRef, updates).catch((err) => {
      console.warn('Could not update conversation metadata:', err);
    });
  }

  return messageId;
}

/**
 * Marks conversation as read for the current user and clears unread counter.
 */
export async function markConversationRead(
  conversationId: string,
  userId: string,
  unreadMessageIds?: string[]
): Promise<void> {
  const convRef = doc(db, CONVERSATIONS_COLLECTION, conversationId);

  // Reset unread count for user in conversation
  await updateDoc(convRef, {
    [`unreadCounts.${userId}`]: 0,
    updatedAt: serverTimestamp()
  }).catch(() => {});

  // Update readBy on unread messages
  if (unreadMessageIds && unreadMessageIds.length > 0) {
    const promises = unreadMessageIds.slice(0, 20).map((msgId) => {
      const msgRef = doc(db, CONVERSATIONS_COLLECTION, conversationId, MESSAGES_COLLECTION, msgId);
      return updateDoc(msgRef, {
        readBy: arrayUnion(userId)
      }).catch(() => {});
    });
    await Promise.allSettled(promises);
  }
}

/**
 * Updates typing presence status for a user.
 */
export async function setTypingStatus(
  conversationId: string,
  userId: string,
  isTyping: boolean
): Promise<void> {
  const convRef = doc(db, CONVERSATIONS_COLLECTION, conversationId);
  await updateDoc(convRef, {
    [`typing.${userId}`]: isTyping,
    updatedAt: serverTimestamp()
  }).catch(() => {});
}

/**
 * Deletes a message sent by the user.
 */
export async function deleteChatMessage(
  conversationId: string,
  messageId: string
): Promise<void> {
  const msgRef = doc(db, CONVERSATIONS_COLLECTION, conversationId, MESSAGES_COLLECTION, messageId);
  await deleteDoc(msgRef);
}
