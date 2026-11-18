/**
 * Intelligent Focus Work Planning Engine
 * Analyzes calendar density, meetings, holidays, task priorities & deadlines
 * to discover optimal uninterrupted focus windows with actionable rationales.
 */

import { CalendarEvent, Task, FocusRecommendation, UserPreferences } from '../src/types';

interface TimeInterval {
  startMinutes: number; // minutes from midnight
  endMinutes: number;
}

function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function analyzeFocusOpportunities(
  userId: string,
  targetDate: string,
  events: CalendarEvent[],
  tasks: Task[],
  preferences: UserPreferences
): FocusRecommendation[] {
  const dateObj = new Date(targetDate);
  const dayOfWeek = dateObj.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat

  // Check if target date is in user's work days
  if (!preferences.workDays.includes(dayOfWeek)) {
    return [];
  }

  // Check if target date is a full day travel or major holiday
  const dayEvents = events.filter(e => e.date === targetDate);
  const hasAllDayTravelOrHoliday = dayEvents.some(e => e.allDay && (e.calendarType === 'travel' || e.calendarType === 'indian_holiday'));
  if (hasAllDayTravelOrHoliday) {
    return [];
  }

  const workStart = timeToMinutes(preferences.workingHoursStart || '09:00');
  const workEnd = timeToMinutes(preferences.workingHoursEnd || '18:00');

  // Collect busy intervals within working hours
  const busyIntervals: TimeInterval[] = [];

  for (const event of dayEvents) {
    if (event.allDay) continue;
    if (!event.startTime || !event.endTime) continue;

    const eventStart = Math.max(workStart, timeToMinutes(event.startTime));
    const eventEnd = Math.min(workEnd, timeToMinutes(event.endTime));

    if (eventStart < eventEnd) {
      busyIntervals.push({ startMinutes: eventStart, endMinutes: eventEnd });
    }
  }

  // Sort busy intervals by start time
  busyIntervals.sort((a, b) => a.startMinutes - b.startMinutes);

  // Merge overlapping busy intervals
  const mergedBusy: TimeInterval[] = [];
  for (const interval of busyIntervals) {
    if (mergedBusy.length === 0) {
      mergedBusy.push({ ...interval });
    } else {
      const prev = mergedBusy[mergedBusy.length - 1];
      if (interval.startMinutes <= prev.endMinutes) {
        prev.endMinutes = Math.max(prev.endMinutes, interval.endMinutes);
      } else {
        mergedBusy.push({ ...interval });
      }
    }
  }

  // Identify free intervals >= 60 minutes
  const freeIntervals: TimeInterval[] = [];
  let currentPointer = workStart;

  for (const busy of mergedBusy) {
    if (busy.startMinutes - currentPointer >= 60) {
      freeIntervals.push({ startMinutes: currentPointer, endMinutes: busy.startMinutes });
    }
    currentPointer = Math.max(currentPointer, busy.endMinutes);
  }

  if (workEnd - currentPointer >= 60) {
    freeIntervals.push({ startMinutes: currentPointer, endMinutes: workEnd });
  }

  // Rank pending tasks that could fit
  const pendingTasks = tasks
    .filter(t => t.status !== 'completed')
    .sort((a, b) => {
      const priorityWeights = { urgent: 4, high: 3, medium: 2, low: 1 };
      const weightA = priorityWeights[a.priority] || 1;
      const weightB = priorityWeights[b.priority] || 1;
      if (weightA !== weightB) return weightB - weightA;
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });

  const recommendations: FocusRecommendation[] = [];

  for (let i = 0; i < freeIntervals.length; i++) {
    const interval = freeIntervals[i];
    const duration = interval.endMinutes - interval.startMinutes;
    const startStr = minutesToTime(interval.startMinutes);
    const endStr = minutesToTime(interval.endMinutes);

    // Find best task matches
    const matchedTaskIds: string[] = [];
    let taskExplanation = '';

    for (const task of pendingTasks) {
      const est = task.estimatedMinutes || 60;
      if (est <= duration && matchedTaskIds.length < 2) {
        matchedTaskIds.push(task.id);
      }
    }

    const matchedTaskTitles = tasks.filter(t => matchedTaskIds.includes(t.id)).map(t => `"${t.title}"`);
    
    // Construct transparent, non-presumptuous rationale
    let rationale = `You have an uninterrupted ${Math.floor(duration / 60)}h ${duration % 60 ? `${duration % 60}m ` : ''}window from ${formatDisplayTime(startStr)} to ${formatDisplayTime(endStr)}.`;
    
    if (matchedTaskTitles.length > 0) {
      rationale += ` This slot provides ample quiet time to advance your high-priority deliverable ${matchedTaskTitles.join(' and ')}.`;
    } else {
      rationale += ` This open block is well suited for deep creative work, code review, or planning ahead.`;
    }

    recommendations.push({
      id: `foc_${targetDate.replace(/-/g, '')}_${i + 1}`,
      userId,
      date: targetDate,
      startTime: startStr,
      endTime: endStr,
      durationMinutes: duration,
      rationale,
      priorityScore: duration >= 120 ? 95 : 80,
      matchedTaskIds,
      status: 'suggested'
    });
  }

  return recommendations;
}

function formatDisplayTime(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}
