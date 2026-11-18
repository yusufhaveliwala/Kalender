/**
 * Plan-Ahead Engine
 * Scans the upcoming 30-90 days, identifies clusters of festivals, holidays,
 * personal deadlines, and travel opportunities to offer proactive life-planning suggestions.
 */

import { CalendarEvent, Task, PlanningSuggestion, TravelPlan } from '../src/types';

export function generatePlanAheadSuggestions(
  userId: string,
  todayStr: string,
  events: CalendarEvent[],
  tasks: Task[],
  travelPlans: TravelPlan[]
): PlanningSuggestion[] {
  const today = new Date(`${todayStr}T00:00:00Z`);
  const suggestions: PlanningSuggestion[] = [];

  // 1. Check for upcoming high-importance festivals within 60 days
  const festivals = events.filter(e => 
    (e.calendarType === 'indian_festival' || e.calendarType === 'indian_holiday' || e.calendarType === 'islamic_hijri') &&
    e.importance === 'high'
  );

  for (const fest of festivals) {
    const festDate = new Date(`${fest.date}T00:00:00Z`);
    const diffDays = Math.round((festDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays > 5 && diffDays <= 50) {
      // Find tasks due within 7 days of this festival
      const festStartStr = new Date(festDate.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const festEndStr = new Date(festDate.getTime() + 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const conflictingTasks = tasks.filter(t => t.deadline >= festStartStr && t.deadline <= festEndStr && t.status !== 'completed');

      if (conflictingTasks.length > 0) {
        suggestions.push({
          id: `pln_fest_cluster_${fest.id}`,
          userId,
          type: 'deadline_clustering',
          title: `Heavy workload detected around ${fest.title}`,
          description: `${fest.title} occurs on ${fest.date} (${diffDays} days away). You have ${conflictingTasks.length} pending deadline(s) scheduled in that week (including "${conflictingTasks[0].title}"). Completing these deliverables earlier will prevent last-minute stress.`,
          suggestedAction: `Schedule an early focus session for "${conflictingTasks[0].title}"`,
          actionType: 'schedule_focus',
          actionPayload: {
            taskId: conflictingTasks[0].id,
            suggestedDate: new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            durationMinutes: 120
          },
          targetDate: fest.date,
          status: 'active',
          createdAt: new Date().toISOString()
        });
      } else {
        // Preparation task suggestion
        suggestions.push({
          id: `pln_fest_prep_${fest.id}`,
          userId,
          type: 'festival_preparation',
          title: `Upcoming Cultural Landmark: ${fest.title}`,
          description: `${fest.title} arrives in ${diffDays} days. If you plan celebrations, personal leave, or family visits, consider blocking the calendar dates early.`,
          suggestedAction: `Create preparation checklist task for ${fest.title}`,
          actionType: 'create_task',
          actionPayload: {
            taskTitle: `Prepare for ${fest.title}`,
            category: 'festival_prep',
            priority: 'medium',
            deadline: new Date(festDate.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
          },
          targetDate: fest.date,
          status: 'active',
          createdAt: new Date().toISOString()
        });
      }
    }
  }

  // 2. Check for long weekends and open travel windows
  const holidays = events.filter(e => e.calendarType === 'indian_holiday' || e.calendarType === 'international');
  for (const hol of holidays) {
    const holDate = new Date(`${hol.date}T00:00:00Z`);
    const dayOfWeek = holDate.getUTCDay();
    const diffDays = Math.round((holDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays >= 7 && diffDays <= 60 && (dayOfWeek === 1 || dayOfWeek === 5)) {
      const alreadyHasTravel = travelPlans.some(p => p.startDate <= hol.date && p.endDate >= hol.date);
      if (!alreadyHasTravel) {
        suggestions.push({
          id: `pln_trv_window_${hol.id}`,
          userId,
          type: 'long_weekend',
          title: `Long Weekend Opportunity: ${hol.title}`,
          description: `${hol.title} falls on a ${dayOfWeek === 5 ? 'Friday' : 'Monday'} (${hol.date}), creating a consecutive 3-day weekend. Your calendar has open bandwidth for travel or personal restoration.`,
          suggestedAction: `Explore 3-day itinerary or personal retreat`,
          actionType: 'plan_travel',
          actionPayload: {
            startDate: dayOfWeek === 5 ? hol.date : new Date(holDate.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            endDate: dayOfWeek === 5 ? new Date(holDate.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] : hol.date,
            title: `Long Weekend around ${hol.title}`
          },
          targetDate: hol.date,
          status: 'active',
          createdAt: new Date().toISOString()
        });
      }
    }
  }

  return suggestions;
}
