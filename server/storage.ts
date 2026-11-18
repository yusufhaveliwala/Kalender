/**
 * Persistent Data Storage Engine
 * Manages users, events, tasks, travel plans, focus recommendations, reminders, planning suggestions, and notifications.
 * Uses atomic disk persistence with memory index for sub-millisecond query latency.
 */

import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import {
  CalendarEvent,
  Task,
  TravelPlan,
  FocusRecommendation,
  Reminder,
  PlanningSuggestion,
  AppNotification,
  UserProfile,
  UserPreferences
} from '../src/types';
import { generateIndianFestivals, generateIslamicEvents, generateInternationalEvents } from './calendar-engine';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  events: CalendarEvent[];
  tasks: Task[];
  travelPlans: TravelPlan[];
  focusRecommendations: FocusRecommendation[];
  reminders: Reminder[];
  planningSuggestions: PlanningSuggestion[];
  notifications: AppNotification[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'app_db.json');

const DEFAULT_PREFERENCES: UserPreferences = {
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
};

class StorageEngine {
  private db: DatabaseSchema = {
    users: [],
    events: [],
    tasks: [],
    travelPlans: [],
    focusRecommendations: [],
    reminders: [],
    planningSuggestions: [],
    notifications: []
  };
  private isLoaded = false;
  private persistTimer: NodeJS.Timeout | null = null;
  private isPersisting = false;
  private pendingPersist = false;

  constructor() {
    this.init();
  }

  private async init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.db = JSON.parse(raw);
        this.isLoaded = true;
      } else {
        await this.seedInitialData();
        await this.flushToDisk();
        this.isLoaded = true;
      }
    } catch (err) {
      console.error('StorageEngine init error:', err);
      await this.seedInitialData();
      this.isLoaded = true;
    }
  }

  /**
   * High-Performance non-blocking disk persistence.
   * Modifies memory indices immediately (<0.1ms) and flushes to disk in the background.
   */
  private async persist(): Promise<void> {
    if (this.persistTimer) {
      return;
    }
    this.persistTimer = setTimeout(async () => {
      this.persistTimer = null;
      await this.flushToDisk();
    }, 80);
  }

  private async flushToDisk(): Promise<void> {
    if (this.isPersisting) {
      this.pendingPersist = true;
      return;
    }
    this.isPersisting = true;
    try {
      const tempPath = `${DB_FILE}.tmp`;
      await fs.promises.writeFile(tempPath, JSON.stringify(this.db, null, 2), 'utf-8');
      await fs.promises.rename(tempPath, DB_FILE);
    } catch (err) {
      console.error('Failed to persist database:', err);
    } finally {
      this.isPersisting = false;
      if (this.pendingPersist) {
        this.pendingPersist = false;
        this.flushToDisk().catch(() => {});
      }
    }
  }

  private async seedInitialData() {
    const demoPasswordHash = bcrypt.hashSync('password123', 10);
    const demoUser: StoredUser = {
      id: 'usr_demo_primary',
      name: 'Yusuf Haveliwala',
      email: 'demo@kalandar.app',
      passwordHash: demoPasswordHash,
      preferences: { ...DEFAULT_PREFERENCES },
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    this.db.users = [demoUser];

    // Seed initial personal/work events for demo user in 2026
    this.db.events = [
      {
        id: 'evt_demo_1',
        userId: 'usr_demo_primary',
        title: 'Quarterly Strategic Planning Review',
        description: 'Review product milestones, sprint priorities, and calendar bandwidth',
        date: '2026-09-18',
        startTime: '10:00',
        endTime: '11:30',
        allDay: false,
        calendarType: 'work',
        importance: 'high',
        source: 'User Created',
        color: '#4F46E5',
        reminderDaysBefore: [1]
      },
      {
        id: 'evt_demo_2',
        userId: 'usr_demo_primary',
        title: 'Team Standup & Sync',
        description: 'Engineering cross-functional alignment',
        date: '2026-09-18',
        startTime: '14:00',
        endTime: '14:45',
        allDay: false,
        calendarType: 'work',
        importance: 'medium',
        source: 'User Created',
        color: '#4F46E5',
        reminderDaysBefore: [1]
      },
      {
        id: 'evt_demo_3',
        userId: 'usr_demo_primary',
        title: 'Family Gathering for Mawlid / Autumn',
        description: 'Dinner and reflection with family and elders',
        date: '2026-09-20',
        startTime: '18:30',
        endTime: '21:00',
        allDay: false,
        calendarType: 'personal',
        importance: 'high',
        source: 'User Created',
        color: '#EC4899',
        reminderDaysBefore: [1, 3]
      },
      {
        id: 'evt_demo_4',
        userId: 'usr_demo_primary',
        title: 'Client System Architecture Delivery',
        description: 'Final presentation and hand-off milestone',
        date: '2026-09-24',
        startTime: '11:00',
        endTime: '12:30',
        allDay: false,
        calendarType: 'work',
        importance: 'high',
        source: 'User Created',
        color: '#4F46E5',
        reminderDaysBefore: [1, 3]
      },
      {
        id: 'evt_demo_5',
        userId: 'usr_demo_primary',
        title: 'Gandhi Jayanti Long Weekend Road Trip',
        description: 'Scenic holiday trip to Western Ghats',
        date: '2026-10-02',
        startTime: '08:00',
        endTime: '20:00',
        allDay: true,
        calendarType: 'travel',
        importance: 'high',
        source: 'Travel Planner',
        color: '#0D9488',
        reminderDaysBefore: [1, 3, 7]
      }
    ];

    // Seed tasks
    this.db.tasks = [
      {
        id: 'tsk_demo_1',
        userId: 'usr_demo_primary',
        title: 'Deliver Multi-Calendar Core Engine Spec',
        description: 'Complete high-precision lunisolar integration algorithms and test cases',
        deadline: '2026-09-19',
        deadlineTime: '17:00',
        priority: 'urgent',
        status: 'in_progress',
        category: 'work',
        estimatedMinutes: 120,
        subtasks: [
          { id: 'sub_1', title: 'Implement Umm al-Qura Hijri converter', completed: true },
          { id: 'sub_2', title: 'Build Indian Panchang holiday generator', completed: true },
          { id: 'sub_3', title: 'Verify focus window slot algorithm', completed: false }
        ],
        createdAt: '2026-09-15T09:00:00.000Z',
        updatedAt: '2026-09-17T10:00:00.000Z'
      },
      {
        id: 'tsk_demo_2',
        userId: 'usr_demo_primary',
        title: 'Prepare Diwali Preparation Shopping & Gift List',
        description: 'Early order for brass diyas, organic sweets, and gifting boxes before festival price surge',
        deadline: '2026-10-15',
        priority: 'high',
        status: 'not_started',
        category: 'festival_prep',
        estimatedMinutes: 60,
        subtasks: [
          { id: 'sub_4', title: 'Compile recipient directory', completed: false },
          { id: 'sub_5', title: 'Order artisan sweets box', completed: false }
        ],
        createdAt: '2026-09-16T14:00:00.000Z',
        updatedAt: '2026-09-16T14:00:00.000Z'
      },
      {
        id: 'tsk_demo_3',
        userId: 'usr_demo_primary',
        title: 'Review Travel Bookings for Gandhi Jayanti Holiday',
        description: 'Verify eco-resort confirmation and vehicle service schedule',
        deadline: '2026-09-25',
        priority: 'medium',
        status: 'not_started',
        category: 'travel_prep',
        estimatedMinutes: 45,
        subtasks: [
          { id: 'sub_6', title: 'Check accommodation voucher', completed: false },
          { id: 'sub_7', title: 'Check highway toll fastag balance', completed: false }
        ],
        createdAt: '2026-09-16T15:00:00.000Z',
        updatedAt: '2026-09-16T15:00:00.000Z'
      },
      {
        id: 'tsk_demo_4',
        userId: 'usr_demo_primary',
        title: 'Draft Annual Financial & Tax Strategy',
        description: 'Organize tax-saving investment allocations before festival spending season',
        deadline: '2026-09-30',
        priority: 'high',
        status: 'not_started',
        category: 'personal',
        estimatedMinutes: 90,
        subtasks: [],
        createdAt: '2026-09-14T11:00:00.000Z',
        updatedAt: '2026-09-14T11:00:00.000Z'
      }
    ];

    // Seed initial travel plan
    this.db.travelPlans = [
      {
        id: 'trv_demo_1',
        userId: 'usr_demo_primary',
        title: 'Mahatma Gandhi Jayanti Long Weekend Getaway',
        destination: 'Western Ghats & Coorg, India',
        startDate: '2026-10-02',
        endDate: '2026-10-04',
        rationale: 'Friday Oct 2 is Mahatma Gandhi Jayanti national holiday, creating a natural 3-day weekend with zero work leaves needed.',
        connectedHolidays: ['Mahatma Gandhi Jayanti (2026-10-02)'],
        freeDaysCount: 3,
        status: 'confirmed',
        notes: 'Coffee plantation eco-stay booked.',
        conflictingTaskIds: [],
        travelConsiderations: ['Post-monsoon lush weather, pleasant temperatures between 18°C–24°C.'],
        createdAt: '2026-09-10T12:00:00.000Z'
      }
    ];

    // Seed proactive festival reminders
    this.db.reminders = [
      {
        id: 'rem_demo_1',
        userId: 'usr_demo_primary',
        targetEventId: 'ind_fest_2026_14',
        targetEventType: 'indian_holiday',
        title: 'Mahatma Gandhi Jayanti is approaching in 14 days',
        eventDate: '2026-10-02',
        triggerDate: '2026-09-18',
        daysBefore: 14,
        message: 'Mahatma Gandhi Jayanti is 14 days away (Friday, Oct 2). You have a scheduled 3-day travel plan. Review work commitments ahead of time.',
        status: 'pending',
        channel: 'in_app',
        createdAt: '2026-09-15T00:00:00.000Z'
      },
      {
        id: 'rem_demo_2',
        userId: 'usr_demo_primary',
        targetEventId: 'ind_fest_2026_16',
        targetEventType: 'indian_holiday',
        title: 'Dussehra (Vijayadashami) is 30 days away',
        eventDate: '2026-10-20',
        triggerDate: '2026-09-20',
        daysBefore: 30,
        message: 'Dussehra arrives in 30 days followed shortly by Diwali on Nov 8. Plan major project milestones before the festive peak.',
        status: 'pending',
        channel: 'in_app',
        createdAt: '2026-09-15T00:00:00.000Z'
      }
    ];

    // Seed plan-ahead suggestions
    this.db.planningSuggestions = [
      {
        id: 'pln_sug_1',
        userId: 'usr_demo_primary',
        type: 'deadline_clustering',
        title: 'Cluster of deliverables before Gandhi Jayanti long weekend',
        description: 'You have 2 high-priority tasks due between Sept 24–30 right before your scheduled 3-day trip. Completing them by Sept 25 will give you complete peace of mind during travel.',
        suggestedAction: 'Schedule 2 uninterrupted focus blocks next Tuesday and Thursday morning',
        actionType: 'schedule_focus',
        actionPayload: { suggestedDate: '2026-09-22', durationMinutes: 120 },
        targetDate: '2026-09-25',
        status: 'active',
        createdAt: '2026-09-17T08:00:00.000Z'
      },
      {
        id: 'pln_sug_2',
        userId: 'usr_demo_primary',
        type: 'festival_preparation',
        title: 'Diwali (Nov 8, 2026) Preparation Runway',
        description: 'Diwali is an auspicious high-activity period with significant cultural events. Major projects should ideally achieve code freeze or client delivery prior to Nov 5.',
        suggestedAction: 'Create a milestone checklist for Q4 deliverables',
        actionType: 'create_task',
        actionPayload: { taskTitle: 'Q4 Pre-Diwali Milestone Delivery', category: 'work', priority: 'high', deadline: '2026-11-04' },
        targetDate: '2026-11-08',
        status: 'active',
        createdAt: '2026-09-17T08:00:00.000Z'
      }
    ];

    // Seed initial notifications
    this.db.notifications = [
      {
        id: 'notif_1',
        userId: 'usr_demo_primary',
        title: 'Optimal Focus Window Detected Tomorrow',
        message: 'You have a 2.5-hour uninterrupted block from 09:00 AM to 11:30 AM before your strategic review. Click to claim this slot.',
        type: 'focus',
        createdAt: '2026-09-17T12:00:00.000Z',
        read: false
      },
      {
        id: 'notif_2',
        userId: 'usr_demo_primary',
        title: 'Gandhi Jayanti Long Weekend Detected',
        message: 'October 2 (Friday) is a national holiday. Your 3-day travel getaway is ready to be locked in.',
        type: 'travel',
        createdAt: '2026-09-17T09:00:00.000Z',
        read: false
      },
      {
        id: 'notif_3',
        userId: 'usr_demo_primary',
        title: 'Hijri Calendar Synchronized',
        message: 'Hijri dates calculated using Umm al-Qura methodology (currently Rabi\' al-Awwal 1448 AH).',
        type: 'system',
        createdAt: '2026-09-17T08:00:00.000Z',
        read: true
      }
    ];
  }

  // --- Users & Auth ---
  async getUserByEmail(email: string): Promise<StoredUser | undefined> {
    return this.db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  async getUserById(id: string): Promise<StoredUser | undefined> {
    return this.db.users.find(u => u.id === id);
  }

  async createUser(user: StoredUser): Promise<StoredUser> {
    this.db.users.push(user);
    await this.persist();
    return user;
  }

  async updateUserPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences | null> {
    const user = this.db.users.find(u => u.id === userId);
    if (!user) return null;
    user.preferences = { ...user.preferences, ...prefs };
    await this.persist();
    return user.preferences;
  }

  async updateUserProfile(userId: string, data: { name?: string; passwordHash?: string }): Promise<StoredUser | null> {
    const user = this.db.users.find(u => u.id === userId);
    if (!user) return null;
    if (data.name) user.name = data.name;
    if (data.passwordHash) user.passwordHash = data.passwordHash;
    await this.persist();
    return user;
  }

  // --- Events ---
  async getEvents(userId: string): Promise<CalendarEvent[]> {
    return this.db.events.filter(e => !e.userId || e.userId === userId);
  }

  async getEventById(id: string): Promise<CalendarEvent | undefined> {
    return this.db.events.find(e => e.id === id);
  }

  async createEvent(event: CalendarEvent): Promise<CalendarEvent> {
    this.db.events.push(event);
    await this.persist();
    return event;
  }

  async updateEvent(id: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent | null> {
    const idx = this.db.events.findIndex(e => e.id === id);
    if (idx === -1) return null;
    this.db.events[idx] = { ...this.db.events[idx], ...updates };
    await this.persist();
    return this.db.events[idx];
  }

  async deleteEvent(id: string): Promise<boolean> {
    const initialLen = this.db.events.length;
    this.db.events = this.db.events.filter(e => e.id !== id);
    if (this.db.events.length !== initialLen) {
      await this.persist();
      return true;
    }
    return false;
  }

  // --- Tasks ---
  async getTasks(userId: string): Promise<Task[]> {
    return this.db.tasks.filter(t => t.userId === userId);
  }

  async getTaskById(id: string): Promise<Task | undefined> {
    return this.db.tasks.find(t => t.id === id);
  }

  async createTask(task: Task): Promise<Task> {
    this.db.tasks.push(task);
    await this.persist();
    return task;
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task | null> {
    const idx = this.db.tasks.findIndex(t => t.id === id);
    if (idx === -1) return null;
    this.db.tasks[idx] = { ...this.db.tasks[idx], ...updates, updatedAt: new Date().toISOString() };
    await this.persist();
    return this.db.tasks[idx];
  }

  async deleteTask(id: string): Promise<boolean> {
    const initialLen = this.db.tasks.length;
    this.db.tasks = this.db.tasks.filter(t => t.id !== id);
    if (this.db.tasks.length !== initialLen) {
      await this.persist();
      return true;
    }
    return false;
  }

  // --- Travel Plans ---
  async getTravelPlans(userId: string): Promise<TravelPlan[]> {
    return this.db.travelPlans.filter(p => p.userId === userId);
  }

  async createTravelPlan(plan: TravelPlan): Promise<TravelPlan> {
    this.db.travelPlans.push(plan);
    // Also create corresponding calendar event for seamless connectivity!
    const travelEvent: CalendarEvent = {
      id: `evt_travel_${plan.id}`,
      userId: plan.userId,
      title: `Travel: ${plan.title} (${plan.destination})`,
      description: `${plan.notes || ''}\nRationale: ${plan.rationale || ''}`,
      date: plan.startDate,
      allDay: true,
      calendarType: 'travel',
      importance: 'high',
      source: 'Travel Planner',
      color: '#0D9488',
      travelPlanId: plan.id,
      reminderDaysBefore: [1, 3, 7]
    };
    this.db.events.push(travelEvent);
    await this.persist();
    return plan;
  }

  async updateTravelPlan(id: string, updates: Partial<TravelPlan>): Promise<TravelPlan | null> {
    const idx = this.db.travelPlans.findIndex(p => p.id === id);
    if (idx === -1) return null;
    this.db.travelPlans[idx] = { ...this.db.travelPlans[idx], ...updates };
    await this.persist();
    return this.db.travelPlans[idx];
  }

  async deleteTravelPlan(id: string): Promise<boolean> {
    const initialLen = this.db.travelPlans.length;
    this.db.travelPlans = this.db.travelPlans.filter(p => p.id !== id);
    this.db.events = this.db.events.filter(e => e.travelPlanId !== id);
    if (this.db.travelPlans.length !== initialLen) {
      await this.persist();
      return true;
    }
    return false;
  }

  // --- Focus Recommendations ---
  async getFocusRecommendations(userId: string): Promise<FocusRecommendation[]> {
    return this.db.focusRecommendations.filter(r => r.userId === userId);
  }

  async saveFocusRecommendations(recs: FocusRecommendation[]): Promise<void> {
    for (const rec of recs) {
      const idx = this.db.focusRecommendations.findIndex(r => r.id === rec.id);
      if (idx >= 0) {
        this.db.focusRecommendations[idx] = rec;
      } else {
        this.db.focusRecommendations.push(rec);
      }
    }
    await this.persist();
  }

  async updateFocusRecommendation(id: string, updates: Partial<FocusRecommendation>): Promise<FocusRecommendation | null> {
    const idx = this.db.focusRecommendations.findIndex(r => r.id === id);
    if (idx === -1) return null;
    this.db.focusRecommendations[idx] = { ...this.db.focusRecommendations[idx], ...updates };
    await this.persist();
    return this.db.focusRecommendations[idx];
  }

  // --- Reminders ---
  async getReminders(userId: string): Promise<Reminder[]> {
    return this.db.reminders.filter(r => r.userId === userId);
  }

  async createReminder(reminder: Reminder): Promise<Reminder> {
    this.db.reminders.push(reminder);
    await this.persist();
    return reminder;
  }

  async updateReminder(id: string, updates: Partial<Reminder>): Promise<Reminder | null> {
    const idx = this.db.reminders.findIndex(r => r.id === id);
    if (idx === -1) return null;
    this.db.reminders[idx] = { ...this.db.reminders[idx], ...updates };
    await this.persist();
    return this.db.reminders[idx];
  }

  // --- Planning Suggestions ---
  async getPlanningSuggestions(userId: string): Promise<PlanningSuggestion[]> {
    return this.db.planningSuggestions.filter(s => s.userId === userId);
  }

  async savePlanningSuggestions(suggestions: PlanningSuggestion[]): Promise<void> {
    for (const s of suggestions) {
      const idx = this.db.planningSuggestions.findIndex(x => x.id === s.id);
      if (idx >= 0) {
        this.db.planningSuggestions[idx] = s;
      } else {
        this.db.planningSuggestions.push(s);
      }
    }
    await this.persist();
  }

  async updatePlanningSuggestion(id: string, updates: Partial<PlanningSuggestion>): Promise<PlanningSuggestion | null> {
    const idx = this.db.planningSuggestions.findIndex(s => s.id === id);
    if (idx === -1) return null;
    this.db.planningSuggestions[idx] = { ...this.db.planningSuggestions[idx], ...updates };
    await this.persist();
    return this.db.planningSuggestions[idx];
  }

  // --- Notifications ---
  async getNotifications(userId: string): Promise<AppNotification[]> {
    return this.db.notifications
      .filter(n => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createNotification(notif: AppNotification): Promise<AppNotification> {
    // Avoid exact duplicate messages within 24h
    const existing = this.db.notifications.find(n => n.userId === notif.userId && n.title === notif.title && n.message === notif.message);
    if (existing) return existing;

    this.db.notifications.unshift(notif);
    if (this.db.notifications.length > 200) {
      this.db.notifications = this.db.notifications.slice(0, 200);
    }
    await this.persist();
    return notif;
  }

  async markNotificationRead(id: string): Promise<boolean> {
    const notif = this.db.notifications.find(n => n.id === id);
    if (notif) {
      notif.read = true;
      await this.persist();
      return true;
    }
    return false;
  }

  async clearAllNotifications(userId: string): Promise<void> {
    this.db.notifications = this.db.notifications.filter(n => n.userId !== userId);
    await this.persist();
  }
}

export const storage = new StorageEngine();
