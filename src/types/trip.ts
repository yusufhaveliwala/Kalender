import { Timestamp } from 'firebase/firestore';
import { UserPublicSummary } from './friend';

export type TripStatus = 'planning' | 'confirmed' | 'completed' | 'cancelled';

export interface TripParticipant {
  uid: string;
  displayName: string;
  username: string;
  photoURL?: string;
  role: 'creator' | 'member';
  status: 'accepted' | 'invited';
  joinedAt?: string;
}

export interface ItineraryItem {
  id: string;
  date: string; // "YYYY-MM-DD"
  time?: string; // "HH:mm"
  title: string;
  description?: string;
  location?: string;
  category?: 'activity' | 'travel' | 'food' | 'stay' | 'sightseeing';
  completed?: boolean;
  addedByUid: string;
  addedByName: string;
}

export interface PackingItem {
  id: string;
  item: string;
  category?: 'essentials' | 'clothing' | 'electronics' | 'documents' | 'toiletries' | 'other';
  completed: boolean;
  assignedToUid?: string;
  assignedToName?: string;
}

export interface TripBudget {
  estimatedTotal?: number;
  currency?: string;
  perPersonTarget?: number;
}

export interface Trip {
  id: string;
  creatorId: string;
  creatorSnapshot: UserPublicSummary;
  title: string;
  destination: string;
  startDate: string; // "YYYY-MM-DD"
  endDate: string;   // "YYYY-MM-DD"
  status: TripStatus;
  participantIds: string[];
  invitedFriendIds?: string[];
  participants?: Record<string, TripParticipant>;
  itinerary?: ItineraryItem[];
  packingList?: PackingItem[];
  notes?: string;
  budget?: TripBudget;
  connectedHolidays?: string[];
  coverPhoto?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}
