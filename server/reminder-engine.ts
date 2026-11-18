/**
 * Smart Festival & Event Reminders Engine
 * Generates proactive culturally respectful reminders at customized intervals (1d, 3d, 7d, 14d, 30d).
 * Analyzes upcoming deadlines around festival periods without presuming personal practices.
 */

import { CalendarEvent, Task, Reminder, AppNotification, UserPreferences } from '../src/types';

export function evaluateUpcomingFestivalReminders(
  currentDateStr: string,
  events: CalendarEvent[],
  tasks: Task[],
  preferences: UserPreferences,
  existingReminders: Reminder[]
): { remindersToCreate: Reminder[]; notificationsToDeliver: AppNotification[] } {
  const curDate = new Date(`${currentDateStr}T00:00:00Z`);
  const intervals = preferences.reminderIntervals || [1, 3, 7, 14, 30];

  const remindersToCreate: Reminder[] = [];
  const notificationsToDeliver: AppNotification[] = [];

  // Filter cultural events based on user preferences
  const activeEvents = events.filter(e => {
    if (e.calendarType === 'indian_festival' && !preferences.culturalInterests?.indianFestivals) return false;
    if (e.calendarType === 'indian_holiday' && !preferences.culturalInterests?.indianHolidays) return false;
    if (e.calendarType === 'islamic_hijri' && !preferences.culturalInterests?.islamicHijri) return false;
    if (e.calendarType === 'international' && !preferences.culturalInterests?.internationalObservances) return false;
    return e.importance === 'high' || e.importance === 'medium';
  });

  for (const event of activeEvents) {
    const eventDate = new Date(`${event.date}T00:00:00Z`);
    const diffMs = eventDate.getTime() - curDate.getTime();
    const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (daysUntil <= 0 || daysUntil > 45) continue;

    for (const interval of intervals) {
      if (daysUntil === interval) {
        // Check if reminder already exists
        const alreadyExists = existingReminders.some(
          r => r.targetEventId === event.id && r.daysBefore === interval
        );

        if (!alreadyExists) {
          // Check for deadline clustering during that festival week
          const weekStart = new Date(eventDate);
          weekStart.setUTCDate(weekStart.getUTCDate() - 3);
          const weekEnd = new Date(eventDate);
          weekEnd.setUTCDate(weekEnd.getUTCDate() + 3);

          const weekStartStr = weekStart.toISOString().split('T')[0];
          const weekEndStr = weekEnd.toISOString().split('T')[0];

          const nearbyDeadlines = tasks.filter(
            t => t.deadline >= weekStartStr && t.deadline <= weekEndStr && t.status !== 'completed'
          );

          let message = `${event.title} is approaching in ${interval} day${interval > 1 ? 's' : ''} (${event.date}).`;

          if (nearbyDeadlines.length > 0) {
            message += ` You have ${nearbyDeadlines.length} task deadline(s) scheduled near that time (e.g., "${nearbyDeadlines[0].title}"). Consider advancing your deliverables to avoid holiday bottlenecks.`;
          } else {
            message += ` Your schedule around this date looks open for observances, personal commitments, or travel.`;
          }

          const reminderId = `rem_${event.id}_${interval}d`;
          const newReminder: Reminder = {
            id: reminderId,
            userId: event.userId || 'usr_demo_primary',
            targetEventId: event.id,
            targetEventType: event.calendarType,
            title: `${event.title} in ${interval} Days`,
            eventDate: event.date,
            triggerDate: currentDateStr,
            daysBefore: interval,
            message,
            status: 'pending',
            channel: 'in_app',
            createdAt: new Date().toISOString()
          };

          remindersToCreate.push(newReminder);

          // Deliver immediate notification if today is the trigger date
          notificationsToDeliver.push({
            id: `notif_${reminderId}_${Date.now()}`,
            userId: event.userId || 'usr_demo_primary',
            title: `Festival Reminder: ${event.title}`,
            message,
            type: 'festival',
            createdAt: new Date().toISOString(),
            read: false,
            actionUrl: `/calendar?date=${event.date}`
          });
        }
      }
    }
  }

  return { remindersToCreate, notificationsToDeliver };
}
