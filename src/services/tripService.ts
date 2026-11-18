import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Trip,
  TripParticipant,
  ItineraryItem,
  PackingItem,
  TripStatus
} from '../types/trip';
import { UserPublicSummary } from '../types/friend';
import { TimetableEntry, UserTimetable } from '../types/timetable';
import { addTimetableEntry, matchesEntryForDate } from './timetableService';

/**
 * Calculates number of days between two YYYY-MM-DD dates inclusive.
 */
export function calculateTripDays(startDateStr: string, endDateStr: string): number {
  const [y1, m1, d1] = startDateStr.split('-').map(Number);
  const [y2, m2, d2] = endDateStr.split('-').map(Number);
  const dStart = new Date(y1, m1 - 1, d1);
  const dEnd = new Date(y2, m2 - 1, d2);
  const diffTime = dEnd.getTime() - dStart.getTime();
  const diffDays = Math.round(diffTime / (1000 * 3600 * 24)) + 1;
  return Math.max(1, diffDays);
}

/**
 * Generates an array of date strings ["YYYY-MM-DD", ...] for the trip span.
 */
export function getTripDateList(startDateStr: string, endDateStr: string): string[] {
  const dates: string[] = [];
  const [y1, m1, d1] = startDateStr.split('-').map(Number);
  const [y2, m2, d2] = endDateStr.split('-').map(Number);
  const cursor = new Date(y1, m1 - 1, d1);
  const end = new Date(y2, m2 - 1, d2);

  while (cursor <= end) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

/**
 * Subscribes in real-time to all trips where the user is either a participant or an invited friend.
 */
export function subscribeToUserTrips(
  userId: string,
  onUpdate: (trips: Trip[]) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const tripsRef = collection(db, 'trips');
  
  // Real-time listener for trips where user is a participant
  const qParticipant = query(tripsRef, where('participantIds', 'array-contains', userId));
  const qInvited = query(tripsRef, where('invitedFriendIds', 'array-contains', userId));

  let participantTrips: Trip[] = [];
  let invitedTrips: Trip[] = [];

  const mergeAndNotify = () => {
    const tripMap = new Map<string, Trip>();
    participantTrips.forEach((t) => tripMap.set(t.id, t));
    invitedTrips.forEach((t) => tripMap.set(t.id, t));
    const combined = Array.from(tripMap.values()).sort((a, b) => {
      return a.startDate.localeCompare(b.startDate);
    });
    onUpdate(combined);
  };

  const unsubParticipant = onSnapshot(
    qParticipant,
    (snapshot) => {
      participantTrips = snapshot.docs.map((docSnap) => docSnap.data() as Trip);
      mergeAndNotify();
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.GET, 'trips?participantIds');
    }
  );

  const unsubInvited = onSnapshot(
    qInvited,
    (snapshot) => {
      invitedTrips = snapshot.docs.map((docSnap) => docSnap.data() as Trip);
      mergeAndNotify();
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.GET, 'trips?invitedFriendIds');
    }
  );

  return () => {
    unsubParticipant();
    unsubInvited();
  };
}

/**
 * Creates a new collaborative trip.
 */
export async function createTrip(
  user: UserPublicSummary,
  data: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    notes?: string;
    connectedHolidays?: string[];
    invitedFriends?: UserPublicSummary[];
  }
): Promise<Trip> {
  const tripId = `trip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `trips/${tripId}`;

  const participantsMap: Record<string, TripParticipant> = {
    [user.uid]: {
      uid: user.uid,
      displayName: user.displayName,
      username: user.username,
      photoURL: user.photoURL,
      role: 'creator',
      status: 'accepted',
      joinedAt: new Date().toISOString()
    }
  };

  const invitedFriendIds: string[] = [];
  if (data.invitedFriends && data.invitedFriends.length > 0) {
    data.invitedFriends.forEach((friend) => {
      invitedFriendIds.push(friend.uid);
      participantsMap[friend.uid] = {
        uid: friend.uid,
        displayName: friend.displayName,
        username: friend.username,
        photoURL: friend.photoURL,
        role: 'member',
        status: 'invited'
      };
    });
  }

  const newTrip: Trip = {
    id: tripId,
    creatorId: user.uid,
    creatorSnapshot: user,
    title: data.title.trim().slice(0, 100),
    destination: data.destination.trim().slice(0, 100),
    startDate: data.startDate,
    endDate: data.endDate,
    status: 'planning',
    participantIds: [user.uid],
    invitedFriendIds,
    participants: participantsMap,
    itinerary: [],
    packingList: [],
    notes: (data.notes || '').slice(0, 1000),
    connectedHolidays: data.connectedHolidays || [],
    createdAt: serverTimestamp() as any,
    updatedAt: serverTimestamp() as any
  };

  try {
    const docRef = doc(db, 'trips', tripId);
    await setDoc(docRef, newTrip);
    return {
      ...newTrip,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
}

/**
 * Updates trip general details (creator only).
 */
export async function updateTripDetails(
  tripId: string,
  updates: Partial<Pick<Trip, 'title' | 'destination' | 'startDate' | 'endDate' | 'status' | 'notes'>>
): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    const docRef = doc(db, 'trips', tripId);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Invites additional friends to an existing trip.
 */
export async function inviteFriendsToTrip(
  trip: Trip,
  friendsToInvite: UserPublicSummary[]
): Promise<void> {
  const path = `trips/${trip.id}`;
  const currentInvited = new Set(trip.invitedFriendIds || []);
  const currentParticipants = new Set(trip.participantIds || []);
  const participantsMap = { ...(trip.participants || {}) };

  friendsToInvite.forEach((friend) => {
    if (!currentParticipants.has(friend.uid)) {
      currentInvited.add(friend.uid);
      participantsMap[friend.uid] = {
        uid: friend.uid,
        displayName: friend.displayName,
        username: friend.username,
        photoURL: friend.photoURL,
        role: 'member',
        status: 'invited'
      };
    }
  });

  try {
    const docRef = doc(db, 'trips', trip.id);
    await updateDoc(docRef, {
      invitedFriendIds: Array.from(currentInvited),
      participants: participantsMap,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Responds to a trip invitation (accept or decline).
 */
export async function respondToTripInvitation(
  trip: Trip,
  user: UserPublicSummary,
  accept: boolean
): Promise<void> {
  const path = `trips/${trip.id}`;
  const invitedList = (trip.invitedFriendIds || []).filter((id) => id !== user.uid);
  const participantList = new Set(trip.participantIds || []);
  const participantsMap = { ...(trip.participants || {}) };

  if (accept) {
    participantList.add(user.uid);
    participantsMap[user.uid] = {
      uid: user.uid,
      displayName: user.displayName,
      username: user.username,
      photoURL: user.photoURL,
      role: 'member',
      status: 'accepted',
      joinedAt: new Date().toISOString()
    };
  } else {
    delete participantsMap[user.uid];
  }

  try {
    const docRef = doc(db, 'trips', trip.id);
    await updateDoc(docRef, {
      participantIds: Array.from(participantList),
      invitedFriendIds: invitedList,
      participants: participantsMap,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Adds an itinerary item to the trip.
 */
export async function addItineraryItem(
  tripId: string,
  currentItinerary: ItineraryItem[],
  item: Omit<ItineraryItem, 'id'>
): Promise<ItineraryItem> {
  const path = `trips/${tripId}`;
  const newItem: ItineraryItem = {
    ...item,
    id: `itin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    completed: item.completed || false
  };

  const updated = [...currentItinerary, newItem];

  try {
    const docRef = doc(db, 'trips', tripId);
    await updateDoc(docRef, {
      itinerary: updated,
      updatedAt: serverTimestamp()
    });
    return newItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Toggles an itinerary item's completion.
 */
export async function toggleItineraryItem(
  tripId: string,
  currentItinerary: ItineraryItem[],
  itemId: string
): Promise<void> {
  const path = `trips/${tripId}`;
  const updated = currentItinerary.map((item) =>
    item.id === itemId ? { ...item, completed: !item.completed } : item
  );

  try {
    const docRef = doc(db, 'trips', tripId);
    await updateDoc(docRef, {
      itinerary: updated,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Deletes an itinerary item.
 */
export async function deleteItineraryItem(
  tripId: string,
  currentItinerary: ItineraryItem[],
  itemId: string
): Promise<void> {
  const path = `trips/${tripId}`;
  const updated = currentItinerary.filter((item) => item.id !== itemId);

  try {
    const docRef = doc(db, 'trips', tripId);
    await updateDoc(docRef, {
      itinerary: updated,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Adds a packing item to the trip.
 */
export async function addPackingItem(
  tripId: string,
  currentPacking: PackingItem[],
  item: Omit<PackingItem, 'id'>
): Promise<PackingItem> {
  const path = `trips/${tripId}`;
  const newItem: PackingItem = {
    ...item,
    id: `pack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    completed: item.completed || false
  };

  const updated = [...currentPacking, newItem];

  try {
    const docRef = doc(db, 'trips', tripId);
    await updateDoc(docRef, {
      packingList: updated,
      updatedAt: serverTimestamp()
    });
    return newItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Toggles a packing item completion.
 */
export async function togglePackingItem(
  tripId: string,
  currentPacking: PackingItem[],
  itemId: string
): Promise<void> {
  const path = `trips/${tripId}`;
  const updated = currentPacking.map((item) =>
    item.id === itemId ? { ...item, completed: !item.completed } : item
  );

  try {
    const docRef = doc(db, 'trips', tripId);
    await updateDoc(docRef, {
      packingList: updated,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Deletes a packing item.
 */
export async function deletePackingItem(
  tripId: string,
  currentPacking: PackingItem[],
  itemId: string
): Promise<void> {
  const path = `trips/${tripId}`;
  const updated = currentPacking.filter((item) => item.id !== itemId);

  try {
    const docRef = doc(db, 'trips', tripId);
    await updateDoc(docRef, {
      packingList: updated,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Deletes the trip completely (creator only).
 */
export async function deleteTrip(tripId: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    const docRef = doc(db, 'trips', tripId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
}

/**
 * Checks for schedule conflicts between the trip dates and a user's timetable entries.
 * Returns any timetable entries that coincide with the trip dates.
 */
export function findTripScheduleConflicts(
  trip: Trip,
  timetable: UserTimetable | null
): { dateStr: string; entry: TimetableEntry }[] {
  if (!timetable || !timetable.entries || timetable.entries.length === 0) {
    return [];
  }

  const conflicts: { dateStr: string; entry: TimetableEntry }[] = [];
  const tripDates = getTripDateList(trip.startDate, trip.endDate);

  tripDates.forEach((dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dayOfWeek = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday'
    ][dateObj.getDay()] as any;

    const dayEntries = timetable.entries.filter((entry) =>
      matchesEntryForDate(entry, dayOfWeek, dateStr)
    );

    dayEntries.forEach((entry) => {
      conflicts.push({ dateStr, entry });
    });
  });

  return conflicts;
}

/**
 * Syncs the entire trip directly into the user's personal timetable.
 * Inserts a dedicated trip entry for each day of the journey.
 */
export async function syncTripToTimetable(
  trip: Trip,
  userId: string,
  currentEntries: TimetableEntry[]
): Promise<number> {
  const tripDates = getTripDateList(trip.startDate, trip.endDate);
  let addedCount = 0;

  for (const dateStr of tripDates) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dayOfWeek = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday'
    ][dateObj.getDay()] as any;

    // Check if an entry for this trip already exists on this date
    const alreadyExists = currentEntries.some(
      (e) => e.date === dateStr && e.subject.includes(trip.title)
    );

    if (!alreadyExists) {
      await addTimetableEntry(userId, currentEntries, {
        dayOfWeek,
        date: dateStr,
        isRecurring: false,
        startTime: '09:00',
        endTime: '18:00',
        subject: `✈️ Trip: ${trip.title} (${trip.destination})`,
        location: trip.destination,
        category: 'other',
        notes: `Collaborative trip with friends: ${trip.title}`,
        isPrivate: false,
        completed: false
      });
      addedCount++;
    }
  }

  return addedCount;
}
