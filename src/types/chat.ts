import { Timestamp } from 'firebase/firestore';
import { UserPublicSummary } from './friend';

export type ConversationType = 'direct' | 'group' | 'trip';

export type ChatCardType = 'timetable_entry' | 'trip_invite' | 'focus_window';

export interface TimetableCardPayload {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  subject: string;
  room?: string;
  teacher?: string;
}

export interface TripCardPayload {
  tripId: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  coverPhoto?: string;
}

export interface FocusWindowCardPayload {
  startTime: string;
  endTime: string;
  durationMinutes: number;
  rationale: string;
}

export interface ChatCard {
  type: ChatCardType;
  title: string;
  payload: TimetableCardPayload | TripCardPayload | FocusWindowCardPayload;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderUsername?: string;
  senderPhotoURL?: string;
  text: string;
  card?: ChatCard;
  readBy?: string[];
  createdAt: any; // Timestamp | string
}

export interface LastMessageSnapshot {
  text: string;
  senderId: string;
  senderName: string;
  createdAt: any;
  hasCard?: boolean;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  participants: string[];
  participantSnapshots?: Record<string, UserPublicSummary>;
  title?: string;
  tripId?: string;
  lastMessage?: LastMessageSnapshot;
  unreadCounts?: Record<string, number>;
  typing?: Record<string, boolean>;
  createdAt: any;
  updatedAt: any;
}
