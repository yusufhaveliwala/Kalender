/**
 * Intelligent Travel Planner Engine
 * Detects long weekends, bridge holiday opportunities, connects holidays and free days,
 * and analyzes calendar conflicts with task deadlines.
 */

import { CalendarEvent, Task, TravelSuggestion, TravelPlan } from '../src/types';

export function analyzeTravelOpportunities(
  year: number,
  allEvents: CalendarEvent[],
  tasks: Task[],
  existingPlans: TravelPlan[]
): TravelSuggestion[] {
  // Filter all gazetted holidays, festivals, and personal events
  const holidays = allEvents.filter(e => e.calendarType === 'indian_holiday' || e.calendarType === 'international');

  const suggestions: TravelSuggestion[] = [];

  // Group holidays and look for adjacency to weekends (Friday or Monday) or Thursday/Tuesday bridge opportunities
  for (const holiday of holidays) {
    const holDate = new Date(`${holiday.date}T00:00:00Z`);
    const dayOfWeek = holDate.getUTCDay(); // 0 = Sun, 1 = Mon ... 5 = Fri, 6 = Sat

    // Case 1: Friday holiday -> 3-day weekend (Fri, Sat, Sun)
    if (dayOfWeek === 5) {
      const startDate = holiday.date;
      const sunDate = new Date(holDate);
      sunDate.setUTCDate(sunDate.getUTCDate() + 2);
      const endDate = sunDate.toISOString().split('T')[0];

      // Check if already covered by an existing travel plan
      const alreadyPlanned = existingPlans.some(p => p.startDate <= endDate && p.endDate >= startDate);
      if (!alreadyPlanned && !suggestions.some(s => s.startDate === startDate)) {
        // Detect tasks due in or near this window
        const conflictingTasks = tasks.filter(t => t.deadline >= startDate && t.deadline <= endDate && t.status !== 'completed');

        suggestions.push({
          id: `trv_sug_${startDate.replace(/-/g, '')}`,
          title: `Long Weekend around ${holiday.title}`,
          startDate,
          endDate,
          freeDaysCount: 3,
          bridgeDaysRequired: 0,
          bridgeDates: [],
          bridgeHolidays: [`${holiday.title} (${holiday.date})`],
          rationale: `Friday (${holiday.date}) is a public holiday for ${holiday.title}, creating a natural 3-day weekend without taking any annual leave days.${conflictingTasks.length > 0 ? ` Note: You currently have ${conflictingTasks.length} task(s) due during this period.` : ' Your schedule has minimal conflicts.'}`,
          score: 95,
          destinationRecommendations: [
            'Western Ghats / Coorg / Munnar (Ideal short road-trip)',
            'Jaipur / Udaipur (Cultural heritage getaway)',
            'Goa / Gokarna (Relaxed coastal retreat)'
          ],
          status: 'pending'
        });
      }
    }

    // Case 2: Monday holiday -> 3-day weekend (Sat, Sun, Mon)
    if (dayOfWeek === 1) {
      const satDate = new Date(holDate);
      satDate.setUTCDate(satDate.getUTCDate() - 2);
      const startDate = satDate.toISOString().split('T')[0];
      const endDate = holiday.date;

      const alreadyPlanned = existingPlans.some(p => p.startDate <= endDate && p.endDate >= startDate);
      if (!alreadyPlanned && !suggestions.some(s => s.startDate === startDate)) {
        const conflictingTasks = tasks.filter(t => t.deadline >= startDate && t.deadline <= endDate && t.status !== 'completed');

        suggestions.push({
          id: `trv_sug_${startDate.replace(/-/g, '')}`,
          title: `3-Day Extended Weekend around ${holiday.title}`,
          startDate,
          endDate,
          freeDaysCount: 3,
          bridgeDaysRequired: 0,
          bridgeDates: [],
          bridgeHolidays: [`${holiday.title} (${holiday.date})`],
          rationale: `Monday (${holiday.date}) is a holiday for ${holiday.title}. Combined with Saturday and Sunday, you have a consecutive 3-day break.${conflictingTasks.length > 0 ? ` Caution: Check deadlines for ${conflictingTasks.map(t => `"${t.title}"`).join(', ')}.` : ''}`,
          score: 92,
          destinationRecommendations: [
            'Rishikesh & Haridwar (Spiritual & mountain retreat)',
            'Pondicherry / Mahabalipuram (Colonial coastal getaway)',
            'Lonavala / Alibaug (Nature and tranquility)'
          ],
          status: 'pending'
        });
      }
    }

    // Case 3: Thursday holiday -> 4-day bridge opportunity (Thu, Fri [bridge leave], Sat, Sun)
    if (dayOfWeek === 4) {
      const startDate = holiday.date;
      const friDate = new Date(holDate);
      friDate.setUTCDate(friDate.getUTCDate() + 1);
      const bridgeDateStr = friDate.toISOString().split('T')[0];

      const sunDate = new Date(holDate);
      sunDate.setUTCDate(sunDate.getUTCDate() + 3);
      const endDate = sunDate.toISOString().split('T')[0];

      const alreadyPlanned = existingPlans.some(p => p.startDate <= endDate && p.endDate >= startDate);
      if (!alreadyPlanned && !suggestions.some(s => s.startDate === startDate)) {
        suggestions.push({
          id: `trv_sug_brg_${startDate.replace(/-/g, '')}`,
          title: `4-Day Bridge Holiday around ${holiday.title}`,
          startDate,
          endDate,
          freeDaysCount: 4,
          bridgeDaysRequired: 1,
          bridgeDates: [bridgeDateStr],
          bridgeHolidays: [`${holiday.title} (${holiday.date})`],
          rationale: `Thursday (${holiday.date}) is a public holiday. By taking just 1 bridge day off on Friday (${bridgeDateStr}), you can secure a continuous 4-day getaway across the weekend.`,
          score: 88,
          destinationRecommendations: [
            'Himachal Pradesh (Shimla / Manali scenic mountain views)',
            'Andaman Islands (Sun and beach exploration)',
            'Kerala Backwaters & Alleppey (Houseboat cruise)'
          ],
          status: 'pending'
        });
      }
    }

    // Case 4: Tuesday holiday -> 4-day bridge opportunity (Sat, Sun, Mon [bridge leave], Tue)
    if (dayOfWeek === 2) {
      const satDate = new Date(holDate);
      satDate.setUTCDate(satDate.getUTCDate() - 3);
      const startDate = satDate.toISOString().split('T')[0];

      const monDate = new Date(holDate);
      monDate.setUTCDate(monDate.getUTCDate() - 1);
      const bridgeDateStr = monDate.toISOString().split('T')[0];
      const endDate = holiday.date;

      const alreadyPlanned = existingPlans.some(p => p.startDate <= endDate && p.endDate >= startDate);
      if (!alreadyPlanned && !suggestions.some(s => s.startDate === startDate)) {
        suggestions.push({
          id: `trv_sug_brg_${startDate.replace(/-/g, '')}`,
          title: `4-Day Bridge Window around ${holiday.title}`,
          startDate,
          endDate,
          freeDaysCount: 4,
          bridgeDaysRequired: 1,
          bridgeDates: [bridgeDateStr],
          bridgeHolidays: [`${holiday.title} (${holiday.date})`],
          rationale: `Tuesday (${holiday.date}) is a holiday for ${holiday.title}. Taking Monday (${bridgeDateStr}) as leave connects your weekend into 4 full days of exploration.`,
          score: 85,
          destinationRecommendations: [
            'Hampi / Badami (Ancient architecture & heritage)',
            'Kaziranga & Meghalaya (Wild landscapes & living root bridges)'
          ],
          status: 'pending'
        });
      }
    }
  }

  return suggestions.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
}

/**
 * Checks for conflicts between a travel plan and user tasks/events.
 */
export function checkTravelConflicts(
  startDate: string,
  endDate: string,
  tasks: Task[],
  events: CalendarEvent[]
): { conflictingTaskIds: string[]; conflictingEventIds: string[]; warnings: string[] } {
  const conflictingTaskIds: string[] = [];
  const conflictingEventIds: string[] = [];
  const warnings: string[] = [];

  for (const task of tasks) {
    if (task.status !== 'completed' && task.deadline >= startDate && task.deadline <= endDate) {
      conflictingTaskIds.push(task.id);
      warnings.push(`Task "${task.title}" has a deadline on ${task.deadline} during your planned travel.`);
    }
  }

  for (const evt of events) {
    if (evt.date >= startDate && evt.date <= endDate && evt.calendarType === 'work' && evt.importance === 'high') {
      conflictingEventIds.push(evt.id);
      warnings.push(`High-importance meeting "${evt.title}" on ${evt.date} overlaps with your travel.`);
    }
  }

  return { conflictingTaskIds, conflictingEventIds, warnings };
}
