import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  onSnapshot,
  Timestamp,
  Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  TimetableEntry,
  UserTimetable,
  DayOfWeek,
  DAYS_OF_WEEK,
  FreeTimeSlot,
  TimetableVisibility
} from '../types/timetable';

/**
 * Formats a Date object to "YYYY-MM-DD".
 */
export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses "YYYY-MM-DD" safely into a local Date.
 */
export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export interface WeekDayInfo {
  day: DayOfWeek;
  dateStr: string;     // "YYYY-MM-DD"
  displayDate: string; // e.g. "Oct 26"
  dayNumber: number;   // e.g. 26
  monthName: string;   // e.g. "October"
  year: number;        // e.g. 2026
  isToday: boolean;
}

/**
 * Returns the 7 days of the week (Monday through Sunday) for any given reference date.
 */
export function getWeekDates(refDate: Date): WeekDayInfo[] {
  const current = new Date(refDate);
  // Get day index: 0 = Sun, 1 = Mon, ... 6 = Sat
  const dayIndex = current.getDay();
  // Distance to Monday (if dayIndex === 0, Monday was 6 days ago)
  const diffToMonday = dayIndex === 0 ? -6 : 1 - dayIndex;

  const monday = new Date(current);
  monday.setDate(current.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const todayStr = formatDateKey(new Date());

  const week: WeekDayInfo[] = [];

  for (let i = 0; i < 7; i++) {
    const dayDate = new Date(monday);
    dayDate.setDate(monday.getDate() + i);

    const dateStr = formatDateKey(dayDate);
    const dayOfWeek = DAYS_OF_WEEK[i];
    const displayDate = dayDate.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric'
    });
    const monthName = dayDate.toLocaleDateString(undefined, { month: 'long' });

    week.push({
      day: dayOfWeek,
      dateStr,
      displayDate,
      dayNumber: dayDate.getDate(),
      monthName,
      year: dayDate.getFullYear(),
      isToday: dateStr === todayStr
    });
  }

  return week;
}

/**
 * Converts a time string "HH:mm" to minutes since midnight.
 */
export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Converts minutes since midnight back to "HH:mm".
 */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Formats 24h time to readable format, e.g. "09:30" -> "9:30 AM", "14:00" -> "2:00 PM".
 */
export function formatTimeDisplay(timeStr: string): string {
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Validates that an interval has startTime < endTime and valid HH:mm bounds.
 */
export function validateInterval(startTime: string, endTime: string): string | null {
  if (!startTime || !endTime) {
    return 'Start time and end time are required.';
  }
  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  if (isNaN(startMin) || isNaN(endMin)) {
    return 'Invalid time format. Please select valid hours and minutes.';
  }
  if (startMin >= endMin) {
    return 'Start time must be before end time.';
  }
  return null;
}

/**
 * Checks if a timetable entry applies to a specific calendar date and day of week.
 */
export function matchesEntryForDate(
  entry: TimetableEntry,
  day: DayOfWeek,
  targetDateStr: string
): boolean {
  // If entry has a specific date, it matches if exact date matches
  if (entry.date) {
    return entry.date === targetDateStr;
  }
  // Otherwise, if it has no date or is recurring, it matches by day of week
  return entry.dayOfWeek === day;
}

/**
 * Detects overlapping entries within a set of timetable entries for a specific day and date.
 * Returns a set of entry IDs that have at least one overlap.
 */
export function findOverlappingEntryIds(
  entries: TimetableEntry[],
  day: DayOfWeek,
  targetDateStr?: string
): Set<string> {
  const dayEntries = entries.filter((e) =>
    targetDateStr ? matchesEntryForDate(e, day, targetDateStr) : e.dayOfWeek === day
  );
  const overlappingIds = new Set<string>();

  for (let i = 0; i < dayEntries.length; i++) {
    const aStart = timeToMinutes(dayEntries[i].startTime);
    const aEnd = timeToMinutes(dayEntries[i].endTime);

    for (let j = i + 1; j < dayEntries.length; j++) {
      const bStart = timeToMinutes(dayEntries[j].startTime);
      const bEnd = timeToMinutes(dayEntries[j].endTime);

      // Overlap condition: max(startA, startB) < min(endA, endB)
      if (Math.max(aStart, bStart) < Math.min(aEnd, bEnd)) {
        overlappingIds.add(dayEntries[i].id);
        overlappingIds.add(dayEntries[j].id);
      }
    }
  }

  return overlappingIds;
}

/**
 * Calculates common free time slots among multiple users for a specific day and date.
 */
export function calculateCommonFreeSlots(
  schedules: { userId: string; displayName: string; entries: TimetableEntry[] }[],
  day: DayOfWeek,
  targetDateStr?: string,
  windowStartStr = '08:00',
  windowEndStr = '20:00',
  minDurationMinutes = 15
): FreeTimeSlot[] {
  const windowStart = timeToMinutes(windowStartStr);
  const windowEnd = timeToMinutes(windowEndStr);

  if (windowStart >= windowEnd) {
    return [];
  }

  // 1. Gather all busy intervals across all participants for the day
  const rawIntervals: [number, number][] = [];

  for (const schedule of schedules) {
    const userDayEntries = schedule.entries.filter((e) =>
      targetDateStr ? matchesEntryForDate(e, day, targetDateStr) : e.dayOfWeek === day
    );
    for (const entry of userDayEntries) {
      const start = Math.max(windowStart, timeToMinutes(entry.startTime));
      const end = Math.min(windowEnd, timeToMinutes(entry.endTime));
      if (start < end) {
        rawIntervals.push([start, end]);
      }
    }
  }

  // If no busy intervals at all, the entire window is free!
  if (rawIntervals.length === 0) {
    return [
      {
        dayOfWeek: day,
        date: targetDateStr,
        startTime: windowStartStr,
        endTime: windowEndStr,
        durationMinutes: windowEnd - windowStart
      }
    ];
  }

  // 2. Sort intervals by start time
  rawIntervals.sort((a, b) => a[0] - b[0]);

  // 3. Merge overlapping and adjacent busy intervals
  const mergedBusy: [number, number][] = [];
  let current = rawIntervals[0];

  for (let i = 1; i < rawIntervals.length; i++) {
    const next = rawIntervals[i];
    if (next[0] <= current[1]) {
      current = [current[0], Math.max(current[1], next[1])];
    } else {
      mergedBusy.push(current);
      current = next;
    }
  }
  mergedBusy.push(current);

  // 4. Invert merged busy intervals within [windowStart, windowEnd]
  const freeSlots: FreeTimeSlot[] = [];
  let cursor = windowStart;

  for (const [busyStart, busyEnd] of mergedBusy) {
    if (busyStart > cursor) {
      const duration = busyStart - cursor;
      if (duration >= minDurationMinutes) {
        freeSlots.push({
          dayOfWeek: day,
          date: targetDateStr,
          startTime: minutesToTime(cursor),
          endTime: minutesToTime(busyStart),
          durationMinutes: duration
        });
      }
    }
    cursor = Math.max(cursor, busyEnd);
  }

  if (cursor < windowEnd) {
    const duration = windowEnd - cursor;
    if (duration >= minDurationMinutes) {
      freeSlots.push({
        dayOfWeek: day,
        date: targetDateStr,
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(windowEnd),
        durationMinutes: duration
      });
    }
  }

  return freeSlots;
}

/**
 * Fetches user timetable document by UID, or creates an initial one if not found.
 */
export async function getOrCreateUserTimetable(userId: string): Promise<UserTimetable> {
  const path = `timetables/${userId}`;
  try {
    const docRef = doc(db, 'timetables', userId);
    const snap = await getDoc(docRef);

    if (snap.exists()) {
      return snap.data() as UserTimetable;
    }

    const initial: Record<string, any> = {
      id: userId,
      userId,
      visibility: 'friends',
      title: 'Annual & Weekly Timetable',
      entries: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await setDoc(docRef, initial);

    return {
      id: userId,
      userId,
      visibility: 'friends',
      title: 'Annual & Weekly Timetable',
      entries: [],
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    throw error;
  }
}

/**
 * Subscribes to real-time changes to the user's timetable document.
 */
export function subscribeToUserTimetable(
  userId: string,
  onUpdate: (timetable: UserTimetable | null) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const path = `timetables/${userId}`;
  const docRef = doc(db, 'timetables', userId);

  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as UserTimetable);
      } else {
        onUpdate(null);
      }
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

/**
 * Updates timetable visibility: 'private' (owner only) vs 'friends' (accepted friends).
 */
export async function updateTimetableVisibility(
  userId: string,
  visibility: TimetableVisibility
): Promise<void> {
  const path = `timetables/${userId}`;
  try {
    const docRef = doc(db, 'timetables', userId);
    await updateDoc(docRef, {
      visibility,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Adds a new entry/task to the user's timetable.
 */
export async function addTimetableEntry(
  userId: string,
  currentEntries: TimetableEntry[],
  newEntryData: Omit<TimetableEntry, 'id'>
): Promise<TimetableEntry> {
  const err = validateInterval(newEntryData.startTime, newEntryData.endTime);
  if (err) throw new Error(err);

  const path = `timetables/${userId}`;
  const newEntry: TimetableEntry = {
    ...newEntryData,
    id: `entry_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    subject: newEntryData.subject.trim().slice(0, 100),
    location: (newEntryData.location || '').trim().slice(0, 100),
    completed: newEntryData.completed ?? false
  };

  const updatedEntries = [...currentEntries, newEntry];

  try {
    const docRef = doc(db, 'timetables', userId);
    await updateDoc(docRef, {
      entries: updatedEntries,
      updatedAt: serverTimestamp()
    });
    return newEntry;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Updates an existing entry in the user's timetable.
 */
export async function updateTimetableEntry(
  userId: string,
  currentEntries: TimetableEntry[],
  entryId: string,
  updates: Partial<TimetableEntry>
): Promise<void> {
  const existing = currentEntries.find((e) => e.id === entryId);
  if (!existing) {
    throw new Error('Timetable entry not found.');
  }

  const merged = { ...existing, ...updates };
  const err = validateInterval(merged.startTime, merged.endTime);
  if (err) throw new Error(err);

  const updatedEntries = currentEntries.map((e) =>
    e.id === entryId
      ? {
          ...merged,
          subject: merged.subject.trim().slice(0, 100),
          location: (merged.location || '').trim().slice(0, 100)
        }
      : e
  );

  const path = `timetables/${userId}`;
  try {
    const docRef = doc(db, 'timetables', userId);
    await updateDoc(docRef, {
      entries: updatedEntries,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Toggles the completion status of a task/entry in the timetable.
 */
export async function toggleTaskCompletion(
  userId: string,
  currentEntries: TimetableEntry[],
  entryId: string
): Promise<void> {
  const target = currentEntries.find((e) => e.id === entryId);
  if (!target) return;
  await updateTimetableEntry(userId, currentEntries, entryId, {
    completed: !target.completed
  });
}

/**
 * Deletes an entry from the user's timetable.
 */
export async function deleteTimetableEntry(
  userId: string,
  currentEntries: TimetableEntry[],
  entryId: string
): Promise<void> {
  const path = `timetables/${userId}`;
  const updatedEntries = currentEntries.filter((e) => e.id !== entryId);

  try {
    const docRef = doc(db, 'timetables', userId);
    await updateDoc(docRef, {
      entries: updatedEntries,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Replaces the entire entries array for the user's timetable (used for Picture Mode save/merge).
 */
export async function saveAllTimetableEntries(
  userId: string,
  entries: TimetableEntry[]
): Promise<void> {
  const path = `timetables/${userId}`;
  try {
    const docRef = doc(db, 'timetables', userId);
    await updateDoc(docRef, {
      entries,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

/**
 * Fetches a friend's timetable.
 */
export async function getFriendTimetable(friendId: string): Promise<UserTimetable | null> {
  const path = `timetables/${friendId}`;
  try {
    const docRef = doc(db, 'timetables', friendId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      return null;
    }
    return snap.data() as UserTimetable;
  } catch (error: any) {
    if (error.code === 'permission-denied' || (error.message && error.message.includes('permission'))) {
      throw new Error('Access denied: Friend timetable is set to private or you are not confirmed friends.');
    }
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}
