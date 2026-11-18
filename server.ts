/**
 * Main Backend Server
 * Express 4 + Vite middleware for full-stack Kalandar life planning platform.
 */

import express, { Response } from 'express';
import path from 'path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

import { storage, StoredUser } from './server/storage';
import {
  getHijriDate,
  getIndianDate,
  generateIndianFestivals,
  generateIslamicEvents,
  generateInternationalEvents
} from './server/calendar-engine';
import { analyzeFocusOpportunities } from './server/focus-engine';
import { analyzeTravelOpportunities, checkTravelConflicts } from './server/travel-engine';
import { evaluateUpcomingFestivalReminders } from './server/reminder-engine';
import { generatePlanAheadSuggestions } from './server/planahead-engine';
import { generateSmartScheduleInsight, generateTravelDestinationAdvice } from './server/gemini-service';
import { authMiddleware, generateToken, AuthenticatedRequest } from './server/auth';
import { CalendarEvent, DashboardSummary, Task, TravelPlan } from './src/types';
import {
  verifyFirebaseToken,
  checkRateLimit,
  parseTimetableWithGroq
} from './server/timetable-vision-service';

dotenv.config({ path: '.env.local' });
dotenv.config();

// Crash resilience: Prevent unexpected backend crashes from unhandled async promises
process.on('uncaughtException', (err) => {
  console.error('[Server Resilience] Caught unexpected exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Server Resilience] Caught unhandled rejection:', reason);
});

const app = express();
const PORT = 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Gracefully handle malformed client JSON payloads
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && 'status' in err && (err as any).status === 400 && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON payload.' });
    return;
  }
  next(err);
});

// --- High-Speed Health & Readiness Checks ---
app.get(['/api/health', '/api/ready'], (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// ==========================================
// GROQ VISION TIMETABLE PARSING ROUTE
// ==========================================
app.post('/api/parse-timetable', async (req, res) => {
  try {
    // 1. Verify Firebase authentication via ID token Bearer header
    const authHeader = req.headers.authorization;
    const authUser = await verifyFirebaseToken(authHeader);
    if (!authUser) {
      res.status(401).json({
        error: 'Unauthorized: A valid Firebase ID token is required to parse timetables with AI.'
      });
      return;
    }

    // 2. Per-user rate limiting (10 requests per 5 minutes)
    const rateCheck = checkRateLimit(authUser.uid);
    if (!rateCheck.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rateCheck.retryAfterSeconds} seconds before uploading more timetable images.`
      });
      return;
    }

    // 3. Validate image payload
    const { images } = req.body;
    if (!images || !Array.isArray(images) || images.length === 0) {
      res.status(400).json({ error: 'At least one timetable image is required.' });
      return;
    }

    if (images.length > 3) {
      res.status(400).json({ error: 'A maximum of 3 timetable images can be uploaded at a time.' });
      return;
    }

    // Validate size and structure
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      if (typeof img !== 'string') {
        res.status(400).json({ error: `Image ${i + 1} is invalid.` });
        return;
      }
      // ~7.5MB base64 corresponds to ~5MB binary image
      if (img.length > 7.5 * 1024 * 1024) {
        res.status(400).json({
          error: `Image ${i + 1} exceeds 5 MB. Please select or compress a smaller image.`
        });
        return;
      }
    }

    // 4. Call Groq Vision API
    const result = await parseTimetableWithGroq(images);

    res.json({
      success: true,
      entries: result.entries
    });
  } catch (err: any) {
    console.error('Error in /api/parse-timetable:', err);
    const msg = err.message || 'Failed to parse timetable';
    if (msg.includes('GROQ_RATE_LIMIT')) {
      res.status(429).json({ error: msg });
    } else if (msg.includes('TIMETABLE_TIMEOUT')) {
      res.status(504).json({ error: msg });
    } else if (
      msg.includes('INVALID_IMAGE') ||
      msg.includes('VALIDATION_ERROR') ||
      msg.includes('NO_TIMETABLE_FOUND') ||
      msg.includes('PARSE_ERROR')
    ) {
      res.status(400).json({ error: msg });
    } else {
      res.status(500).json({ error: msg });
    }
  }
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ error: 'Name, email, and password are required' });
      return;
    }

    const existing = await storage.getUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const newUser: StoredUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name,
      email: email.toLowerCase(),
      passwordHash,
      preferences: {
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
      },
      createdAt: new Date().toISOString()
    };

    await storage.createUser(newUser);
    const token = generateToken(newUser);

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        preferences: newUser.preferences,
        createdAt: newUser.createdAt
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const user = await storage.getUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = bcrypt.compareSync(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = generateToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        preferences: user.preferences,
        createdAt: user.createdAt
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

app.get('/api/auth/me', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

app.put('/api/auth/preferences', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const updated = await storage.updateUserPreferences(req.user.id, req.body);
    res.json({ preferences: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/auth/profile', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { name, currentPassword, newPassword } = req.body;
    const updates: { name?: string; passwordHash?: string } = {};

    if (name) updates.name = name;
    if (newPassword) {
      const stored = await storage.getUserById(req.user.id);
      if (!stored || !currentPassword || !bcrypt.compareSync(currentPassword, stored.passwordHash)) {
        res.status(400).json({ error: 'Current password verification failed' });
        return;
      }
      updates.passwordHash = bcrypt.hashSync(newPassword, 10);
    }

    const user = await storage.updateUserProfile(req.user.id, updates);
    res.json({ user });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// UNIFIED CALENDAR ROUTES
// ==========================================

app.get('/api/calendar/unified', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const prefs = req.user?.preferences || {
      hijriMethod: 'umm_al_qura',
      hijriMoonOffset: 0,
      culturalInterests: {
        indianFestivals: true,
        indianHolidays: true,
        islamicHijri: true,
        internationalObservances: true
      },
      enabledCalendars: {
        gregorian: true,
        indian_festival: true,
        indian_holiday: true,
        islamic_hijri: true,
        international: true,
        personal: true,
        work: true,
        travel: true
      }
    };

    const year = parseInt(req.query.year as string, 10) || 2026;
    const startMonth = parseInt(req.query.month as string, 10) || 0; // 0-based or all year

    // 1. Fetch system events for this year and adjacent year
    const indianFestivals = generateIndianFestivals(year);
    const islamicEvents = generateIslamicEvents(year, prefs.hijriMoonOffset || 0, prefs.hijriMethod || 'umm_al_qura');
    const internationalEvents = generateInternationalEvents(year);

    // 2. Fetch user's personal/work events & travel plans
    const userEvents = await storage.getEvents(userId);
    const tasks = await storage.getTasks(userId);

    // Combine into unified array
    let allEvents: CalendarEvent[] = [
      ...indianFestivals,
      ...islamicEvents,
      ...internationalEvents,
      ...userEvents
    ];

    // Optionally include tasks with scheduled slots or deadlines
    if (req.query.includeTasks === 'true' || prefs.enabledCalendars?.gregorian) {
      for (const t of tasks) {
        if (t.scheduledSlot) {
          allEvents.push({
            id: `tsk_slot_${t.id}`,
            userId,
            title: `Task Focus: ${t.title}`,
            description: t.description,
            date: t.scheduledSlot.date,
            startTime: t.scheduledSlot.startTime,
            endTime: t.scheduledSlot.endTime,
            allDay: false,
            calendarType: 'work',
            importance: t.priority === 'urgent' || t.priority === 'high' ? 'high' : 'medium',
            source: 'Scheduled Task',
            color: '#8B5CF6',
            taskId: t.id
          });
        } else if (t.status !== 'completed' && t.deadline) {
          allEvents.push({
            id: `tsk_dl_${t.id}`,
            userId,
            title: `Deadline: ${t.title}`,
            description: `Priority: ${t.priority.toUpperCase()}`,
            date: t.deadline,
            allDay: true,
            calendarType: 'work',
            importance: t.priority === 'urgent' ? 'high' : 'medium',
            source: 'Task Deadline',
            color: '#EF4444',
            taskId: t.id
          });
        }
      }
    }

    res.json({ events: allEvents });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/calendar/events', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const { title, description, date, startTime, endTime, allDay, calendarType, importance, color, reminderDaysBefore } = req.body;

    if (!title || !date) {
      res.status(400).json({ error: 'Title and date are required' });
      return;
    }

    const event: CalendarEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      userId,
      title,
      description: description || '',
      date,
      startTime: allDay ? undefined : startTime,
      endTime: allDay ? undefined : endTime,
      allDay: Boolean(allDay),
      calendarType: calendarType || 'personal',
      importance: importance || 'medium',
      source: 'User Created',
      color: color || (calendarType === 'work' ? '#4F46E5' : '#10B981'),
      reminderDaysBefore: reminderDaysBefore || [1]
    };

    const saved = await storage.createEvent(event);

    // Auto-create in-app reminder if requested
    if (reminderDaysBefore && Array.isArray(reminderDaysBefore)) {
      for (const d of reminderDaysBefore) {
        const trigger = new Date(`${date}T00:00:00Z`);
        trigger.setUTCDate(trigger.getUTCDate() - d);
        const triggerDateStr = trigger.toISOString().split('T')[0];

        await storage.createReminder({
          id: `rem_${saved.id}_${d}d`,
          userId,
          targetEventId: saved.id,
          targetEventType: saved.calendarType,
          title: `Upcoming: ${saved.title}`,
          eventDate: saved.date,
          triggerDate: triggerDateStr,
          daysBefore: d,
          message: `Reminder: "${saved.title}" is scheduled on ${saved.date} (${d} day${d > 1 ? 's' : ''} away).`,
          status: 'pending',
          channel: 'in_app',
          createdAt: new Date().toISOString()
        });
      }
    }

    res.status(201).json({ event: saved });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/calendar/events/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await storage.updateEvent(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.json({ event: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/calendar/events/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await storage.deleteEvent(req.params.id);
    if (!success) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/calendar/hijri-info', (req, res) => {
  const dateStr = (req.query.date as string) || new Date().toISOString().split('T')[0];
  const offset = parseInt(req.query.offset as string, 10) || 0;
  const method = (req.query.method as string) || 'umm_al_qura';

  const hijri = getHijriDate(dateStr, offset, method);
  res.json({ hijri });
});

app.get('/api/calendar/indian-info', (req, res) => {
  const dateStr = (req.query.date as string) || new Date().toISOString().split('T')[0];
  const indian = getIndianDate(dateStr);
  res.json({ indian });
});

// ==========================================
// TASKS MANAGEMENT
// ==========================================

app.get('/api/tasks', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const tasks = await storage.getTasks(userId);
    res.json({ tasks });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tasks', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const { title, description, deadline, deadlineTime, priority, category, estimatedMinutes, subtasks } = req.body;

    if (!title || !deadline) {
      res.status(400).json({ error: 'Task title and deadline are required' });
      return;
    }

    const task: Task = {
      id: `tsk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      userId,
      title,
      description: description || '',
      deadline,
      deadlineTime,
      priority: priority || 'medium',
      status: 'not_started',
      category: category || 'work',
      estimatedMinutes: estimatedMinutes || 60,
      subtasks: Array.isArray(subtasks) ? subtasks : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const saved = await storage.createTask(task);
    res.status(201).json({ task: saved });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/tasks/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await storage.updateTask(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json({ task: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tasks/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await storage.deleteTask(req.params.id);
    if (!success) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Schedulable task directly into an available calendar slot
app.post('/api/tasks/:id/schedule', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const { date, startTime, endTime } = req.body;

    if (!date || !startTime || !endTime) {
      res.status(400).json({ error: 'date, startTime, and endTime are required' });
      return;
    }

    const task = await storage.getTaskById(req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    const scheduledSlot = { date, startTime, endTime };
    const updatedTask = await storage.updateTask(task.id, {
      scheduledSlot,
      status: task.status === 'not_started' ? 'in_progress' : task.status
    });

    // Create a corresponding calendar focus event
    const event: CalendarEvent = {
      id: `evt_focus_task_${task.id}`,
      userId,
      title: `Focus Session: ${task.title}`,
      description: `Dedicated work slot for task: ${task.title}\nCategory: ${task.category}`,
      date,
      startTime,
      endTime,
      allDay: false,
      calendarType: 'work',
      importance: task.priority === 'urgent' ? 'high' : 'medium',
      source: 'Scheduled Task Focus',
      color: '#6366F1',
      taskId: task.id
    };

    await storage.createEvent(event);

    res.json({ task: updatedTask, event });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// FOCUS PLANNER ROUTES
// ==========================================

app.get('/api/focus/recommendations', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const targetDate = (req.query.date as string) || new Date().toISOString().split('T')[0];
    const prefs = req.user?.preferences || {
      workingHoursStart: '09:00',
      workingHoursEnd: '18:00',
      workDays: [1, 2, 3, 4, 5]
    };

    const year = parseInt(targetDate.split('-')[0], 10);
    const systemEvents = [
      ...generateIndianFestivals(year),
      ...generateIslamicEvents(year),
      ...generateInternationalEvents(year)
    ];
    const userEvents = await storage.getEvents(userId);
    const allEvents = [...systemEvents, ...userEvents];

    const tasks = await storage.getTasks(userId);

    const recs = analyzeFocusOpportunities(userId, targetDate, allEvents, tasks, prefs as any);
    await storage.saveFocusRecommendations(recs);

    res.json({ recommendations: recs });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/focus/accept', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const { recommendationId, taskId } = req.body;

    const recs = await storage.getFocusRecommendations(userId);
    let rec = recs.find(r => r.id === recommendationId);

    if (!rec) {
      // Robust recovery: If recommendation was generated on dashboard or not yet cached
      const todayStr = new Date().toISOString().split('T')[0];
      const match = recommendationId?.match(/^foc_(\d{4})(\d{2})(\d{2})/);
      const targetDate = match ? `${match[1]}-${match[2]}-${match[3]}` : todayStr;
      const year = parseInt(targetDate.split('-')[0], 10);
      const systemEvents = [
        ...generateIndianFestivals(year),
        ...generateIslamicEvents(year),
        ...generateInternationalEvents(year)
      ];
      const userEvents = await storage.getEvents(userId);
      const allEvents = [...systemEvents, ...userEvents];
      const tasks = await storage.getTasks(userId);
      const user = await storage.getUserById(userId);
      const prefs = user?.preferences || {
        workingHoursStart: '09:00',
        workingHoursEnd: '18:00',
        workDays: [1, 2, 3, 4, 5]
      };
      const generated = analyzeFocusOpportunities(userId, targetDate, allEvents, tasks, prefs as any);
      await storage.saveFocusRecommendations(generated);
      rec = generated.find(r => r.id === recommendationId) || generated[0];
    }

    if (!rec) {
      res.status(404).json({ error: 'Recommendation not found' });
      return;
    }

    // Create an accepted calendar event
    const event: CalendarEvent = {
      id: `evt_focus_block_${rec.id}`,
      userId,
      title: `Scheduled Focus Block`,
      description: rec.rationale,
      date: rec.date,
      startTime: rec.startTime,
      endTime: rec.endTime,
      allDay: false,
      calendarType: 'work',
      importance: 'high',
      source: 'Focus Planner Accepted',
      color: '#4F46E5',
      taskId
    };

    await storage.createEvent(event);
    await storage.updateFocusRecommendation(rec.id, {
      status: 'accepted',
      calendarEventId: event.id
    });

    // If a task was linked, update its scheduled slot
    if (taskId) {
      await storage.updateTask(taskId, {
        scheduledSlot: { date: rec.date, startTime: rec.startTime, endTime: rec.endTime },
        status: 'in_progress'
      });
    }

    res.json({ success: true, event });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/focus/reject', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { recommendationId } = req.body;
    await storage.updateFocusRecommendation(recommendationId, { status: 'rejected' });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// TRAVEL PLANNER ROUTES
// ==========================================

app.get('/api/travel/suggestions', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const year = parseInt(req.query.year as string, 10) || 2026;

    const allEvents = [
      ...generateIndianFestivals(year),
      ...generateIslamicEvents(year),
      ...generateInternationalEvents(year),
      ...(await storage.getEvents(userId))
    ];
    const tasks = await storage.getTasks(userId);
    const existingPlans = await storage.getTravelPlans(userId);

    const suggestions = analyzeTravelOpportunities(year, allEvents, tasks, existingPlans);
    res.json({ suggestions });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/travel/plans', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const plans = await storage.getTravelPlans(userId);
    res.json({ plans });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/travel/plans', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const { title, destination, startDate, endDate, notes, connectedHolidays } = req.body;

    if (!title || !destination || !startDate || !endDate) {
      res.status(400).json({ error: 'Title, destination, startDate, and endDate are required' });
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const freeDaysCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    // Conflict detection
    const tasks = await storage.getTasks(userId);
    const events = await storage.getEvents(userId);
    const conflicts = checkTravelConflicts(startDate, endDate, tasks, events);

    // AI travel advice if destination specified
    const considerations = await generateTravelDestinationAdvice(destination, startDate, endDate);

    const plan: TravelPlan = {
      id: `trv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      userId,
      title,
      destination,
      startDate,
      endDate,
      rationale: `Covers ${freeDaysCount} days across ${startDate} to ${endDate}.`,
      connectedHolidays: Array.isArray(connectedHolidays) ? connectedHolidays : [],
      freeDaysCount,
      status: 'confirmed',
      notes: notes || '',
      conflictingTaskIds: conflicts.conflictingTaskIds,
      travelConsiderations: considerations,
      createdAt: new Date().toISOString()
    };

    const saved = await storage.createTravelPlan(plan);

    // Notify user if conflicts were detected
    if (conflicts.warnings.length > 0) {
      await storage.createNotification({
        id: `notif_trv_conflict_${saved.id}`,
        userId,
        title: `Travel Plan Added: ${title}`,
        message: `Travel scheduled for ${destination} (${startDate} to ${endDate}). ${conflicts.warnings.join(' ')}`,
        type: 'travel',
        createdAt: new Date().toISOString(),
        read: false
      });
    }

    res.status(201).json({ plan: saved, conflicts });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/travel/plans/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await storage.deleteTravelPlan(req.params.id);
    if (!success) {
      res.status(404).json({ error: 'Travel plan not found' });
      return;
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/travel/check-conflicts', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const { startDate, endDate } = req.body;
    const tasks = await storage.getTasks(userId);
    const events = await storage.getEvents(userId);
    const conflicts = checkTravelConflicts(startDate, endDate, tasks, events);
    res.json({ conflicts });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// SMART FESTIVAL REMINDERS & NOTIFICATIONS
// ==========================================

app.get('/api/reminders', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const reminders = await storage.getReminders(userId);
    res.json({ reminders });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reminders/evaluate', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const todayStr = (req.body.date as string) || new Date().toISOString().split('T')[0];
    const year = parseInt(todayStr.split('-')[0], 10);

    const allEvents = [
      ...generateIndianFestivals(year),
      ...generateIslamicEvents(year),
      ...generateInternationalEvents(year)
    ];
    const tasks = await storage.getTasks(userId);
    const prefs = req.user?.preferences || (await storage.getUserById(userId))?.preferences;
    const existing = await storage.getReminders(userId);

    const { remindersToCreate, notificationsToDeliver } = evaluateUpcomingFestivalReminders(
      todayStr,
      allEvents,
      tasks,
      prefs as any,
      existing
    );

    for (const r of remindersToCreate) {
      await storage.createReminder(r);
    }
    for (const n of notificationsToDeliver) {
      await storage.createNotification(n);
    }

    res.json({
      createdRemindersCount: remindersToCreate.length,
      deliveredNotificationsCount: notificationsToDeliver.length
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/notifications', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const notifications = await storage.getNotifications(userId);
    res.json({ notifications });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notifications/:id/read', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const success = await storage.markNotificationRead(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notifications', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    await storage.clearAllNotifications(userId);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// PLAN-AHEAD FORESIGHT ENGINE
// ==========================================

app.get('/api/planahead/suggestions', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const todayStr = (req.query.date as string) || new Date().toISOString().split('T')[0];
    const year = parseInt(todayStr.split('-')[0], 10);

    const events = [
      ...generateIndianFestivals(year),
      ...generateIslamicEvents(year),
      ...generateInternationalEvents(year),
      ...(await storage.getEvents(userId))
    ];
    const tasks = await storage.getTasks(userId);
    const travelPlans = await storage.getTravelPlans(userId);

    const suggestions = generatePlanAheadSuggestions(userId, todayStr, events, tasks, travelPlans);
    await storage.savePlanningSuggestions(suggestions);

    res.json({ suggestions });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/planahead/action', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const { suggestionId, action } = req.body; // 'accept' | 'dismiss' | 'snooze' | 'convert_task'

    const suggestions = await storage.getPlanningSuggestions(userId);
    const sug = suggestions.find(s => s.id === suggestionId);
    if (!sug) {
      res.status(404).json({ error: 'Suggestion not found' });
      return;
    }

    if (action === 'convert_task' || (action === 'accept' && sug.actionType === 'create_task')) {
      const payload = sug.actionPayload || {};
      const newTask: Task = {
        id: `tsk_pln_${Date.now()}`,
        userId,
        title: payload.taskTitle || sug.title,
        description: `Created from Plan-Ahead insight: ${sug.description}`,
        deadline: payload.deadline || sug.targetDate || new Date().toISOString().split('T')[0],
        priority: payload.priority || 'medium',
        status: 'not_started',
        category: payload.category || 'festival_prep',
        subtasks: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await storage.createTask(newTask);
      await storage.updatePlanningSuggestion(sug.id, { status: 'accepted' });
      res.json({ success: true, task: newTask });
      return;
    }

    if (action === 'dismiss') {
      await storage.updatePlanningSuggestion(sug.id, { status: 'dismissed' });
    } else if (action === 'snooze') {
      await storage.updatePlanningSuggestion(sug.id, { status: 'snoozed' });
    } else {
      await storage.updatePlanningSuggestion(sug.id, { status: 'accepted' });
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// UNIFIED USER DASHBOARD SUMMARY
// ==========================================

app.get('/api/dashboard/summary', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id || 'usr_demo_primary';
    const dateStr = (req.query.date as string) || new Date().toISOString().split('T')[0];
    const year = parseInt(dateStr.split('-')[0], 10);
    const prefs = req.user?.preferences || {
      hijriMethod: 'umm_al_qura',
      hijriMoonOffset: 0
    };

    // Calculate dates
    const hijri = getHijriDate(dateStr, prefs.hijriMoonOffset || 0, prefs.hijriMethod || 'umm_al_qura');
    const indian = getIndianDate(dateStr);

    const [yStr, mStr, dStr] = dateStr.split('-');
    const dateObj = new Date(parseInt(yStr), parseInt(mStr) - 1, parseInt(dStr));
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    // Multi-calendar datasets
    const indianFestivals = generateIndianFestivals(year);
    const islamicEvents = generateIslamicEvents(year, prefs.hijriMoonOffset || 0, prefs.hijriMethod || 'umm_al_qura');
    const internationalEvents = generateInternationalEvents(year);
    const userEvents = await storage.getEvents(userId);
    const tasks = await storage.getTasks(userId);
    const reminders = await storage.getReminders(userId);
    const travelPlans = await storage.getTravelPlans(userId);

    // Today's matches
    const todayFestivals = [
      ...indianFestivals.filter(f => f.date === dateStr),
      ...islamicEvents.filter(i => i.date === dateStr)
    ];

    const todayEvents = [
      ...internationalEvents.filter(e => e.date === dateStr),
      ...userEvents.filter(e => e.date === dateStr)
    ];

    const todayTasks = tasks.filter(t => t.deadline === dateStr || t.scheduledSlot?.date === dateStr);
    const todayReminders = reminders.filter(r => r.triggerDate === dateStr || r.eventDate === dateStr);

    // Focus analysis for today
    const allEvents = [...indianFestivals, ...islamicEvents, ...internationalEvents, ...userEvents];
    const focusWindows = analyzeFocusOpportunities(userId, dateStr, allEvents, tasks, req.user?.preferences as any || {
      workingHoursStart: '09:00',
      workingHoursEnd: '18:00',
      workDays: [1, 2, 3, 4, 5]
    });
    if (focusWindows.length > 0) {
      await storage.saveFocusRecommendations(focusWindows);
    }

    // Upcoming within 30 days
    const next30DaysDate = new Date(dateObj);
    next30DaysDate.setDate(next30DaysDate.getDate() + 30);
    const next30Str = next30DaysDate.toISOString().split('T')[0];

    const upcomingFestivals = indianFestivals
      .filter(f => f.date > dateStr && f.date <= next30Str)
      .slice(0, 5);

    const upcomingHolidays = indianFestivals
      .filter(f => f.calendarType === 'indian_holiday' && f.date > dateStr && f.date <= next30Str)
      .slice(0, 5);

    const upcomingPersonal = userEvents
      .filter(e => e.date > dateStr && e.date <= next30Str)
      .slice(0, 5);

    const upcomingDeadlines = tasks
      .filter(t => t.deadline >= dateStr && t.status !== 'completed')
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
      .slice(0, 5);

    const upcomingTravel = travelPlans
      .filter(p => p.endDate >= dateStr)
      .slice(0, 3);

    const upcomingIntl = internationalEvents
      .filter(e => e.date > dateStr && e.date <= next30Str)
      .slice(0, 5);

    // AI / Smart synthesized insights
    const smartInsights: DashboardSummary['smartInsights'] = [];

    if (focusWindows.length > 0) {
      smartInsights.push({
        id: 'ins_focus',
        text: `You have an optimal ${Math.floor(focusWindows[0].durationMinutes / 60)}h ${focusWindows[0].durationMinutes % 60 ? `${focusWindows[0].durationMinutes % 60}m ` : ''}uninterrupted focus window today from ${focusWindows[0].startTime} to ${focusWindows[0].endTime}.`,
        type: 'opportunity',
        actionLabel: 'Schedule Slot',
        actionType: 'focus_schedule'
      });
    }

    if (upcomingFestivals.length > 0) {
      const daysUntil = Math.round((new Date(upcomingFestivals[0].date).getTime() - dateObj.getTime()) / (1000 * 60 * 60 * 24));
      smartInsights.push({
        id: 'ins_fest',
        text: `${upcomingFestivals[0].title} is arriving in ${daysUntil} days (${upcomingFestivals[0].date}).`,
        type: 'info',
        actionLabel: 'View Reminders',
        actionType: 'view_reminders'
      });
    }

    const travelSugs = analyzeTravelOpportunities(year, allEvents, tasks, travelPlans);
    if (travelSugs.length > 0) {
      smartInsights.push({
        id: 'ins_travel',
        text: `Long weekend opportunity: ${travelSugs[0].title} (${travelSugs[0].startDate} to ${travelSugs[0].endDate}).`,
        type: 'recommendation',
        actionLabel: 'Plan Trip',
        actionType: 'plan_travel'
      });
    }

    // Optional AI executive briefing
    const aiBriefing = await generateSmartScheduleInsight({
      todayGregorian: `${dayNames[dateObj.getDay()]}, ${monthNames[dateObj.getMonth()]} ${dStr}, ${yStr}`,
      todayHijri: hijri.formatted,
      todayIndian: indian.formatted,
      festivals: todayFestivals.map(f => f.title),
      tasks: tasks.filter(t => t.status !== 'completed').map(t => ({ title: t.title, deadline: t.deadline, priority: t.priority })),
      focusOpportunities: focusWindows.map(f => `${f.startTime}-${f.endTime}`),
      travelWindows: travelSugs.slice(0, 1).map(s => s.title)
    });

    if (aiBriefing) {
      smartInsights.unshift({
        id: 'ins_ai_briefing',
        text: aiBriefing,
        type: 'info'
      });
    }

    const summary: DashboardSummary = {
      today: {
        gregorian: {
          date: dateStr,
          dayOfWeek: dayNames[dateObj.getDay()],
          formatted: `${monthNames[dateObj.getMonth()]} ${parseInt(dStr, 10)}, ${yStr}`
        },
        hijri,
        indian,
        festivals: todayFestivals,
        events: todayEvents,
        tasks: todayTasks,
        reminders: todayReminders,
        focusWindows
      },
      upcoming: {
        festivals: upcomingFestivals,
        holidays: upcomingHolidays,
        personalEvents: upcomingPersonal,
        deadlines: upcomingDeadlines,
        travelPlans: upcomingTravel,
        internationalEvents: upcomingIntl
      },
      smartInsights
    };

    res.json({ summary });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// VITE MIDDLEWARE / STATIC ASSETS
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kalandar Multi-Calendar Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
