import { Timestamp } from 'firebase/firestore';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
];

export type TimetableVisibility = 'private' | 'friends';

export type TaskCategory =
  | 'study'
  | 'work'
  | 'personal'
  | 'fitness'
  | 'deadline'
  | 'meeting'
  | 'other';

export interface TimetableEntry {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm format, e.g. "09:00"
  endTime: string;   // HH:mm format, e.g. "10:30"
  subject: string;
  location?: string;
  date?: string;     // Specific calendar date "YYYY-MM-DD" for annual planning
  isRecurring?: boolean; // If true, repeats every week on dayOfWeek
  completed?: boolean;   // Checkable task status
  category?: TaskCategory;
  color?: string;        // Hex or preset color tag
  notes?: string;
  isPrivate?: boolean;
  room?: string;
  teacher?: string;
}

export interface UserTimetable {
  id: string; // matches userId
  userId: string;
  visibility: TimetableVisibility;
  entries: TimetableEntry[];
  title?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface FreeTimeSlot {
  dayOfWeek: DayOfWeek;
  date?: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  durationMinutes: number;
}
