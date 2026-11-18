import { Timestamp } from 'firebase/firestore';

export type FriendshipStatus = 'pending' | 'accepted' | 'declined';

export interface UserPublicSummary {
  uid: string;
  username: string;
  displayName: string;
  photoURL?: string;
  email?: string;
  emailLower?: string;
}

export interface Friendship {
  id: string; // `${minUid}_${maxUid}`
  participants: [string, string];
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  requesterSnapshot: UserPublicSummary;
  addresseeSnapshot: UserPublicSummary;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface BlockRecord {
  id: string; // `${blockerId}_${blockedId}`
  blockerId: string;
  blockedId: string;
  blockedUserSnapshot: UserPublicSummary;
  createdAt: Timestamp | string;
}

export function getFriendshipId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function getBlockId(blockerId: string, blockedId: string): string {
  return `${blockerId}_${blockedId}`;
}
