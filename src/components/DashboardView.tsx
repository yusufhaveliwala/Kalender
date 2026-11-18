import React from 'react';
import {
  Calendar,
  Sparkles,
  Clock,
  CheckCircle2,
  Circle,
  AlertCircle,
  ChevronRight,
  Plane,
  Flag,
  Moon,
  Sun,
  ShieldCheck,
  Plus
} from 'lucide-react';
import { DashboardSummary, Task } from '../types';

interface DashboardViewProps {
  summary: DashboardSummary | null;
  loading: boolean;
  onNavigateTab: (tab: string) => void;
  onToggleTask: (task: Task) => void;
  onQuickAdd: (type: 'event' | 'task' | 'travel') => void;
  onAcceptFocusBlock: (recId: string) => void;
  onSelectDate: (date: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  loading,
  onNavigateTab,
  onToggleTask,
  onQuickAdd,
  onAcceptFocusBlock,
  onSelectDate
}) => {
  const [schedulingFocusId, setSchedulingFocusId] = React.useState<string | null>(null);
  const [scheduledFocusSuccess, setScheduledFocusSuccess] = React.useState<string | null>(null);

  const handleScheduleClick = async (id: string) => {
    setSchedulingFocusId(id);
    try {
      await onAcceptFocusBlock(id);
      setScheduledFocusSuccess(id);
    } catch {
      // Handled in parent
    } finally {
      setSchedulingFocusId(null);
    }
  };

  if (loading || !summary) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-pulse">
          <div className="md:col-span-2 h-64 bg-stone-200 dark:bg-stone-800 rounded-2xl" />
          <div className="h-64 bg-stone-200 dark:bg-stone-800 rounded-2xl" />
          <div className="md:col-span-3 h-80 bg-stone-200 dark:bg-stone-800 rounded-2xl" />
        </div>
      </div>
    );
  }

  const { today, upcoming, smartInsights } = summary;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. TOP SECTION: Unified Multi-Calendar Today Header */}
      <section className="bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-stone-800">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Main Date & Cultural Systems */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 text-xs font-semibold uppercase tracking-wider bg-white/10 rounded-full text-stone-200 backdrop-blur">
                Multi-Calendar Synchronized
              </span>
              <span className="text-xs text-stone-400 font-mono">
                {today.gregorian.dayOfWeek}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
              {today.gregorian.formatted}
            </h1>

            {/* Cultural Calendars Dual Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {/* Islamic Hijri */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 backdrop-blur">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold mb-1">
                  <Moon className="w-3.5 h-3.5" />
                  <span>Islamic / Hijri Calendar</span>
                  <span className="ml-auto text-[10px] text-stone-400">
                    {today.hijri.calculationMethod}
                  </span>
                </div>
                <div className="text-lg font-bold text-stone-100 font-mono">
                  {today.hijri.formatted}
                </div>
                <div className="text-[11px] text-stone-400 flex items-center justify-between mt-1">
                  <span>Month {today.hijri.monthNumber} of 12</span>
                  <span>Offset: {today.hijri.moonSightingOffset >= 0 ? `+${today.hijri.moonSightingOffset}` : today.hijri.moonSightingOffset}d</span>
                </div>
              </div>

              {/* Indian National Saka */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 backdrop-blur">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold mb-1">
                  <Sun className="w-3.5 h-3.5" />
                  <span>Indian National Calendar (Saka)</span>
                </div>
                <div className="text-lg font-bold text-stone-100 font-mono">
                  {today.indian.formatted}
                </div>
                <div className="text-[11px] text-stone-400 flex items-center justify-between mt-1">
                  <span>Month: {today.indian.sakaMonthName}</span>
                  <span>Solar Civil Reckoning</span>
                </div>
              </div>
            </div>

            {/* Today's Festivals / Observances Badge */}
            {today.festivals.length > 0 && (
              <div className="flex items-center gap-2 p-3 bg-amber-500/20 border border-amber-500/30 rounded-xl text-amber-200 text-xs">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>Today's Observances:</strong> {today.festivals.map(f => f.title).join(', ')}
                </span>
              </div>
            )}
          </div>

          {/* Quick Metrics & Focus Window */}
          <div className="lg:col-span-4 bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-stone-300" />
              Focus & Activity Rhythm
            </h2>

            {today.focusWindows && today.focusWindows.length > 0 ? (
              <div className="bg-white/10 rounded-xl p-3 border border-white/10">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-emerald-300">
                    Prime Focus Window
                  </span>
                  <span className="text-xs font-mono text-stone-300">
                    {today.focusWindows[0].durationMinutes} mins
                  </span>
                </div>
                <p className="text-sm font-bold text-white">
                  {today.focusWindows[0].startTime} – {today.focusWindows[0].endTime}
                </p>
                <p className="text-xs text-stone-300 mt-1 line-clamp-2">
                  {today.focusWindows[0].rationale}
                </p>
                <button
                  id={`dashboard-schedule-focus-${today.focusWindows[0].id}`}
                  onClick={() => handleScheduleClick(today.focusWindows[0].id)}
                  disabled={schedulingFocusId === today.focusWindows[0].id || scheduledFocusSuccess === today.focusWindows[0].id}
                  className={`mt-2.5 w-full py-2 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm ${
                    scheduledFocusSuccess === today.focusWindows[0].id
                      ? 'bg-emerald-700 text-white cursor-default'
                      : schedulingFocusId === today.focusWindows[0].id
                      ? 'bg-emerald-600/80 text-white cursor-wait'
                      : 'bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white'
                  }`}
                >
                  {scheduledFocusSuccess === today.focusWindows[0].id ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Scheduled in Calendar</span>
                    </>
                  ) : schedulingFocusId === today.focusWindows[0].id ? (
                    <>
                      <Clock className="w-3.5 h-3.5 animate-spin" />
                      <span>Scheduling Slot...</span>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Schedule Focus Block</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <p className="text-xs text-stone-300">
                Balanced meeting load today. No extended blocks detected.
              </p>
            )}

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-stone-300">
              <span>{today.tasks.length} task(s) active</span>
              <span>{today.events.length} schedule event(s)</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SMART INSIGHTS STRIP */}
      {smartInsights.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-tight text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Intelligent Life Planning Insights
            </h2>
            <button
              onClick={() => onNavigateTab('planahead')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <span>Explore All Foresight</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {smartInsights.map((insight, idx) => (
              <div
                key={insight.id || idx}
                className="bg-white dark:bg-stone-800 rounded-2xl p-4 border border-stone-200 dark:border-stone-700 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        insight.type === 'opportunity'
                          ? 'bg-emerald-500'
                          : insight.type === 'recommendation'
                          ? 'bg-amber-500'
                          : 'bg-indigo-500'
                      }`}
                    />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 font-mono">
                      {insight.type}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                    {insight.text}
                  </p>
                </div>

                {insight.actionLabel && (
                  <div className="mt-3 pt-3 border-t border-stone-100 dark:border-stone-700">
                    <button
                      onClick={() => {
                        if (insight.actionType === 'focus_schedule') onNavigateTab('focus');
                        else if (insight.actionType === 'plan_travel') onNavigateTab('travel');
                        else onNavigateTab('planahead');
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1"
                    >
                      <span>{insight.actionLabel}</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. MAIN DASHBOARD CONTENT: 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Today's Tasks & Today's Schedule (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Tasks */}
          <div className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                  Today's Active Tasks & Deadlines
                </h3>
                <span className="px-2 py-0.5 text-xs font-semibold bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 rounded-full">
                  {today.tasks.length}
                </span>
              </div>
              <button
                onClick={() => onQuickAdd('task')}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>

            {today.tasks.length === 0 ? (
              <div className="text-center py-6 text-stone-500 dark:text-stone-400 text-xs">
                No tasks due or scheduled for today.
              </div>
            ) : (
              <div className="space-y-2">
                {today.tasks.map(task => {
                  const isCompleted = task.status === 'completed';
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-stone-50 dark:bg-stone-900/50 border border-stone-200/60 dark:border-stone-700/60 hover:border-stone-300 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          onClick={() => onToggleTask(task)}
                          className="text-stone-400 hover:text-emerald-600 focus:outline-none shrink-0"
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-semibold truncate ${
                              isCompleted
                                ? 'line-through text-stone-400 dark:text-stone-500'
                                : 'text-stone-900 dark:text-stone-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] text-stone-500 dark:text-stone-400">
                            <span className="capitalize">{task.category}</span>
                            <span>•</span>
                            <span>{task.estimatedMinutes || 60}m est.</span>
                            {task.scheduledSlot && (
                              <>
                                <span>•</span>
                                <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                                  {task.scheduledSlot.startTime} – {task.scheduledSlot.endTime}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold rounded-md shrink-0 uppercase font-mono ${
                          task.priority === 'urgent'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                            : task.priority === 'high'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {task.priority}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Today's Schedule & Events */}
          <div className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                Today's Schedule & Commitments
              </h3>
              <button
                onClick={() => onQuickAdd('event')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Event</span>
              </button>
            </div>

            {today.events.length === 0 && (!today.focusWindows || today.focusWindows.length === 0) ? (
              <div className="text-center py-6 text-stone-500 dark:text-stone-400 text-xs">
                No events or meetings scheduled for today.
              </div>
            ) : (
              <div className="space-y-2.5">
                {today.events.map(event => (
                  <div
                    key={event.id}
                    className="p-3 rounded-xl border border-stone-200 dark:border-stone-700 flex items-start gap-3 bg-stone-50/50 dark:bg-stone-900/30"
                  >
                    <div
                      className="w-1.5 self-stretch rounded-full shrink-0"
                      style={{ backgroundColor: event.color || '#4F46E5' }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                          {event.title}
                        </h4>
                        <span className="text-[10px] text-stone-500 font-mono shrink-0">
                          {event.allDay ? 'All Day' : `${event.startTime} - ${event.endTime}`}
                        </span>
                      </div>
                      {event.description && (
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                          {event.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Upcoming 30-Day Timeline & Holidays (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-500" />
                Upcoming Cultural Festivals & Holidays
              </h3>
              <button
                onClick={() => onNavigateTab('calendar')}
                className="text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
              >
                Calendar &rarr;
              </button>
            </div>

            <div className="space-y-3">
              {upcoming.festivals.map(f => (
                <div
                  key={f.id}
                  onClick={() => onSelectDate(f.date)}
                  className="cursor-pointer p-3 rounded-xl bg-stone-50 dark:bg-stone-900/50 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 border border-stone-200/80 dark:border-stone-700/80 transition flex items-center justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-stone-900 dark:text-stone-100 truncate">
                        {f.title}
                      </span>
                      {f.calendarType === 'indian_holiday' && (
                        <span className="px-1.5 py-0.2 text-[9px] bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 rounded font-semibold">
                          Gazetted
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-500 font-mono mt-0.5">
                      {f.date}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-stone-400" />
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Deadlines & Travel */}
          <div className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 shadow-sm space-y-4">
            <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-2">
              <Plane className="w-4 h-4 text-teal-600" />
              Travel Plans & Major Deadlines
            </h3>

            {upcoming.travelPlans.length === 0 && upcoming.deadlines.length === 0 ? (
              <p className="text-xs text-stone-500">No upcoming travel or critical deadlines registered.</p>
            ) : (
              <div className="space-y-3">
                {upcoming.travelPlans.map(trv => (
                  <div
                    key={trv.id}
                    className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-teal-900 dark:text-teal-200">
                      <span>✈️ {trv.title}</span>
                      <span className="font-mono text-[10px]">{trv.freeDaysCount} days</span>
                    </div>
                    <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                      {trv.destination} ({trv.startDate} to {trv.endDate})
                    </p>
                  </div>
                ))}

                {upcoming.deadlines.slice(0, 3).map(d => (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/50 border border-stone-200 dark:border-stone-700 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-stone-900 dark:text-stone-100">{d.title}</p>
                      <p className="text-[10px] text-stone-500 font-mono">Due: {d.deadline}</p>
                    </div>
                    <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase bg-stone-200 dark:bg-stone-700 rounded">
                      {d.priority}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
