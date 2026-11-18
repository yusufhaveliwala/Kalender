/**
 * Typed API Client for Kalandar
 * Seamlessly interfaces with all backend endpoints, with auth token persistence and error recovery.
 */

import {
  CalendarEvent,
  DashboardSummary,
  FocusRecommendation,
  PlanningSuggestion,
  Reminder,
  Task,
  TravelPlan,
  TravelSuggestion,
  UserProfile,
  UserPreferences,
  AppNotification
} from '../types';

import { auth } from '../services/firebase';

const TOKEN_KEY = 'kalandar_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  let token = getStoredToken();
  if (auth.currentUser) {
    try {
      token = await auth.currentUser.getIdToken();
    } catch (tokenErr) {
      console.warn('Could not retrieve current Firebase ID token:', tokenErr);
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Request failed with status ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Auth
  register: (data: { name: string; email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  login: (data: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  getMe: () => request<{ user: UserProfile }>('/api/auth/me'),

  updatePreferences: (prefs: Partial<UserPreferences>) =>
    request<{ preferences: UserPreferences }>('/api/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs)
    }),

  updateProfile: (data: { name?: string; currentPassword?: string; newPassword?: string }) =>
    request<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  // Dashboard
  getDashboardSummary: (date?: string) =>
    request<{ summary: DashboardSummary }>(`/api/dashboard/summary${date ? `?date=${date}` : ''}`),

  // Calendar
  getUnifiedEvents: (year: number, includeTasks: boolean = true) =>
    request<{ events: CalendarEvent[] }>(`/api/calendar/unified?year=${year}&includeTasks=${includeTasks}`),

  createEvent: (eventData: Partial<CalendarEvent>) =>
    request<{ event: CalendarEvent }>('/api/calendar/events', {
      method: 'POST',
      body: JSON.stringify(eventData)
    }),

  updateEvent: (id: string, eventData: Partial<CalendarEvent>) =>
    request<{ event: CalendarEvent }>(`/api/calendar/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(eventData)
    }),

  deleteEvent: (id: string) =>
    request<{ success: boolean }>(`/api/calendar/events/${id}`, {
      method: 'DELETE'
    }),

  getHijriInfo: (date: string, offset: number = 0, method: string = 'umm_al_qura') =>
    request<{ hijri: any }>(`/api/calendar/hijri-info?date=${date}&offset=${offset}&method=${method}`),

  getIndianInfo: (date: string) =>
    request<{ indian: any }>(`/api/calendar/indian-info?date=${date}`),

  // Tasks
  getTasks: () => request<{ tasks: Task[] }>('/api/tasks'),

  createTask: (taskData: Partial<Task>) =>
    request<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(taskData)
    }),

  updateTask: (id: string, taskData: Partial<Task>) =>
    request<{ task: Task }>(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(taskData)
    }),

  deleteTask: (id: string) =>
    request<{ success: boolean }>(`/api/tasks/${id}`, {
      method: 'DELETE'
    }),

  scheduleTaskSlot: (id: string, slot: { date: string; startTime: string; endTime: string }) =>
    request<{ task: Task; event: CalendarEvent }>(`/api/tasks/${id}/schedule`, {
      method: 'POST',
      body: JSON.stringify(slot)
    }),

  // Focus Planner
  getFocusRecommendations: (date: string) =>
    request<{ recommendations: FocusRecommendation[] }>(`/api/focus/recommendations?date=${date}`),

  acceptFocusRecommendation: (recommendationId: string, taskId?: string) =>
    request<{ success: boolean; event: CalendarEvent }>('/api/focus/accept', {
      method: 'POST',
      body: JSON.stringify({ recommendationId, taskId })
    }),

  rejectFocusRecommendation: (recommendationId: string) =>
    request<{ success: boolean }>('/api/focus/reject', {
      method: 'POST',
      body: JSON.stringify({ recommendationId })
    }),

  // Travel Planner
  getTravelSuggestions: (year: number) =>
    request<{ suggestions: TravelSuggestion[] }>(`/api/travel/suggestions?year=${year}`),

  getTravelPlans: () => request<{ plans: TravelPlan[] }>('/api/travel/plans'),

  createTravelPlan: (data: Partial<TravelPlan>) =>
    request<{ plan: TravelPlan; conflicts: any }>('/api/travel/plans', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  deleteTravelPlan: (id: string) =>
    request<{ success: boolean }>(`/api/travel/plans/${id}`, {
      method: 'DELETE'
    }),

  checkTravelConflicts: (startDate: string, endDate: string) =>
    request<{ conflicts: any }>('/api/travel/check-conflicts', {
      method: 'POST',
      body: JSON.stringify({ startDate, endDate })
    }),

  // Reminders & Plan Ahead
  getReminders: () => request<{ reminders: Reminder[] }>('/api/reminders'),

  evaluateReminders: (date?: string) =>
    request<{ createdRemindersCount: number; deliveredNotificationsCount: number }>('/api/reminders/evaluate', {
      method: 'POST',
      body: JSON.stringify({ date })
    }),

  getPlanAheadSuggestions: (date?: string) =>
    request<{ suggestions: PlanningSuggestion[] }>(`/api/planahead/suggestions${date ? `?date=${date}` : ''}`),

  takePlanAheadAction: (suggestionId: string, action: 'accept' | 'dismiss' | 'snooze' | 'convert_task') =>
    request<{ success: boolean; task?: Task }>('/api/planahead/action', {
      method: 'POST',
      body: JSON.stringify({ suggestionId, action })
    }),

  // Notifications
  getNotifications: () => request<{ notifications: AppNotification[] }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/api/notifications/${id}/read`, {
      method: 'PUT'
    }),

  clearNotifications: () =>
    request<{ success: boolean }>('/api/notifications', {
      method: 'DELETE'
    })
};
