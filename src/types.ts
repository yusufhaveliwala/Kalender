/**
 * Core Data Models and Types for Kalandar
 * Intelligent Multi-Calendar & Life Planning Web Application
 */

export type CalendarSystemType = 
  | 'gregorian'
  | 'indian_festival'
  | 'indian_holiday'
  | 'islamic_hijri'
  | 'international'
  | 'personal'
  | 'work'
  | 'travel';

export type CalendarType = CalendarSystemType;

export type TaskCategory = 'work' | 'personal' | 'festival_prep' | 'travel_prep' | 'health' | 'learning';

export type EventImportance = 'high' | 'medium' | 'low';

export interface CalendarEvent {
  id: string;
  userId?: string; // empty if public/system event
  title: string;
  description?: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm (optional, for timed events)
  endTime?: string; // HH:mm
  allDay: boolean;
  calendarType: CalendarSystemType;
  country?: string; // e.g., 'India', 'Global', 'Saudi Arabia', 'International'
  culturalRegion?: string;
  importance: EventImportance;
  source: string; // e.g. 'National Calendar', 'Astronomical Calculation', 'User Created', 'Nager.Date API'
  isRecurring?: boolean;
  recurrenceRule?: string; // 'yearly', 'monthly', 'weekly'
  isCalculatedMoonSighting?: boolean; // Hijri dates that depend on local sighting
  color?: string;
  reminderDaysBefore?: number[]; // e.g. [1, 3, 7, 14, 30]
  tags?: string[];
  travelPlanId?: string;
  taskId?: string;
}

export interface HijriDateInfo {
  day: number;
  monthNumber: number;
  monthNameEn: string;
  monthNameAr: string;
  year: number;
  formatted: string; // e.g. "5 Rabi' al-Awwal 1448 AH"
  designation: string; // "AH"
  isAstronomicalCalculated: boolean;
  moonSightingOffset: number; // -1, 0, +1
  calculationMethod: string;
}

export interface IndianDateInfo {
  sakaYear: number;
  sakaMonthName: string;
  sakaDay: number;
  tithi?: string;
  nakshatra?: string;
  formatted: string; // e.g. "26 Bhadrapada 1948 Saka"
}

export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskStatus = 'not_started' | 'in_progress' | 'completed' | 'overdue';

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description?: string;
  deadline: string; // YYYY-MM-DD
  deadlineTime?: string; // HH:mm
  priority: TaskPriority;
  status: TaskStatus;
  category: 'work' | 'personal' | 'festival_prep' | 'travel_prep' | 'health' | 'learning';
  subtasks: TaskSubtask[];
  estimatedMinutes?: number;
  scheduledSlot?: {
    date: string; // YYYY-MM-DD
    startTime: string; // HH:mm
    endTime: string; // HH:mm
  };
  recurringRule?: 'none' | 'daily' | 'weekly' | 'monthly';
  createdAt: string;
  updatedAt: string;
}

export interface FocusRecommendation {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  rationale: string;
  priorityScore: number;
  matchedTaskIds: string[];
  status: 'suggested' | 'accepted' | 'rejected' | 'modified';
  calendarEventId?: string;
}

export interface TravelPlan {
  id: string;
  userId: string;
  title: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  rationale?: string;
  connectedHolidays: string[];
  freeDaysCount: number;
  status: 'draft' | 'confirmed' | 'completed';
  notes?: string;
  conflictingTaskIds: string[];
  travelConsiderations?: string[];
  createdAt: string;
}

export interface TravelSuggestion {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  freeDaysCount: number;
  bridgeDaysRequired: number;
  bridgeDates: string[]; // dates that need leave taken
  bridgeHolidays: string[];
  rationale: string;
  score: number;
  destinationRecommendations: string[];
  status: 'pending' | 'accepted' | 'dismissed';
}

export interface Reminder {
  id: string;
  userId: string;
  targetEventId: string;
  targetEventType: CalendarSystemType;
  title: string;
  eventDate: string;
  triggerDate: string; // YYYY-MM-DD
  daysBefore: number;
  message: string;
  status: 'pending' | 'delivered' | 'dismissed';
  channel: 'in_app' | 'browser';
  createdAt: string;
}

export interface PlanningSuggestion {
  id: string;
  userId: string;
  type: 'festival_preparation' | 'workload_smoothing' | 'long_weekend' | 'deadline_clustering' | 'travel_window';
  title: string;
  description: string;
  suggestedAction: string;
  actionType: 'create_task' | 'schedule_focus' | 'plan_travel' | 'add_reminder';
  actionPayload?: Record<string, any>;
  targetDate?: string;
  status: 'active' | 'accepted' | 'dismissed' | 'snoozed';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'festival' | 'task' | 'travel' | 'focus' | 'system' | 'planning';
  createdAt: string;
  read: boolean;
  actionUrl?: string;
}

export interface UserPreferences {
  hijriMethod: 'umm_al_qura' | 'diyanet' | 'isna' | 'mwl';
  hijriMoonOffset: number; // -1, 0, 1
  workingHoursStart: string; // "09:00"
  workingHoursEnd: string; // "17:30"
  workDays: number[]; // [1, 2, 3, 4, 5] (Monday-Friday)
  enabledCalendars: Record<CalendarSystemType, boolean>;
  reminderIntervals: number[]; // [1, 3, 7, 14, 30]
  culturalInterests: {
    indianFestivals: boolean;
    indianHolidays: boolean;
    islamicHijri: boolean;
    internationalObservances: boolean;
  };
  notificationPreferences: {
    inApp: boolean;
    browser: boolean;
    quietHoursStart?: string;
    quietHoursEnd?: string;
  };
  theme: 'light' | 'dark' | 'system';
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role?: string;
  preferences: UserPreferences;
  createdAt: string;
}

export interface DashboardSummary {
  today: {
    gregorian: {
      date: string;
      dayOfWeek: string;
      formatted: string;
    };
    hijri: HijriDateInfo;
    indian: IndianDateInfo;
    festivals: CalendarEvent[];
    events: CalendarEvent[];
    tasks: Task[];
    reminders: Reminder[];
    focusWindows: FocusRecommendation[];
  };
  upcoming: {
    festivals: CalendarEvent[];
    holidays: CalendarEvent[];
    personalEvents: CalendarEvent[];
    deadlines: Task[];
    travelPlans: TravelPlan[];
    internationalEvents: CalendarEvent[];
  };
  smartInsights: {
    id: string;
    text: string;
    type: 'alert' | 'recommendation' | 'opportunity' | 'info';
    actionLabel?: string;
    actionType?: string;
  }[];
}
