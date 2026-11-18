import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { DashboardSummary, FocusRecommendation, Task } from '../types';
import {
  ShieldCheck,
  User,
  Users,
  Calendar,
  Compass,
  MessageSquare,
  ArrowRight,
  Sparkles,
  Lock,
  Layers,
  Database,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Plus,
  Check,
  Zap,
  Globe,
  Bell
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { userProfile } = useAuth();

  // Backend live summary state with instant session cache hydration
  const [summary, setSummary] = useState<DashboardSummary | null>(() => {
    try {
      const cached = sessionStorage.getItem('kalandar_dashboard_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loadingSummary, setLoadingSummary] = useState<boolean>(() => !sessionStorage.getItem('kalandar_dashboard_cache'));
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Quick Task form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDeadline, setNewTaskDeadline] = useState(() => new Date().toISOString().split('T')[0]);
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [isSubmittingTask, setIsSubmittingTask] = useState(false);
  const [taskFeedback, setTaskFeedback] = useState<string | null>(null);

  // Focus acceptance state
  const [acceptingFocusId, setAcceptingFocusId] = useState<string | null>(null);
  const [focusFeedback, setFocusFeedback] = useState<string | null>(null);

  const fetchSummary = async () => {
    if (!summary) {
      setLoadingSummary(true);
    }
    setSummaryError(null);
    try {
      const data = await api.getDashboardSummary();
      setSummary(data.summary);
      try {
        sessionStorage.setItem('kalandar_dashboard_cache', JSON.stringify(data.summary));
      } catch {}
    } catch (err: any) {
      console.warn('Failed to load dashboard summary:', err);
      setSummaryError(err.message || 'Could not load live dashboard summary');
    } finally {
      setLoadingSummary(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const titleToCreate = newTaskTitle.trim();
    const deadlineToCreate = newTaskDeadline;
    const priorityToCreate = newTaskPriority;

    setIsSubmittingTask(true);
    setTaskFeedback(null);
    setNewTaskTitle('');

    // Instant Optimistic UI Update: command takes effect in 0ms
    const tempTask: Task = {
      id: `tsk_temp_${Date.now()}`,
      userId: userProfile?.uid || 'usr_current',
      title: titleToCreate,
      deadline: deadlineToCreate,
      priority: priorityToCreate,
      category: 'work',
      status: 'not_started',
      subtasks: [],
      estimatedMinutes: 45,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setSummary((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        today: {
          ...prev.today,
          tasks: [tempTask, ...prev.today.tasks]
        }
      };
    });

    try {
      await api.createTask({
        title: titleToCreate,
        deadline: deadlineToCreate,
        priority: priorityToCreate,
        category: 'work'
      });
      setTaskFeedback('Task created and scheduled into your backend task stream!');
      fetchSummary();
      setTimeout(() => setTaskFeedback(null), 3500);
    } catch (err: any) {
      setTaskFeedback(`Failed to create task: ${err.message}`);
      fetchSummary();
    } finally {
      setIsSubmittingTask(false);
    }
  };

  const handleAcceptFocus = async (rec: FocusRecommendation) => {
    setAcceptingFocusId(rec.id);
    setFocusFeedback(null);
    try {
      await api.acceptFocusRecommendation(rec.id);
      setFocusFeedback(`Scheduled focus block for ${rec.startTime} – ${rec.endTime} into your calendar!`);
      fetchSummary();
      setTimeout(() => setFocusFeedback(null), 4000);
    } catch (err: any) {
      setFocusFeedback(`Could not accept focus slot: ${err.message}`);
    } finally {
      setAcceptingFocusId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Welcome Banner Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white dark:from-emerald-950/80 dark:via-teal-950/70 dark:to-stone-900 text-stone-900 dark:text-white p-6 sm:p-8 border border-emerald-100/90 dark:border-stone-800 shadow-sm dark:shadow-xl transition-colors duration-200">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 dark:bg-white/15 backdrop-blur-md text-xs font-semibold tracking-wide uppercase text-emerald-800 dark:text-emerald-300">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
            <span>Intelligent Life Planning Platform • All Systems Connected</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight text-stone-900 dark:text-white">
            Welcome back, {userProfile?.displayName || 'Friend'}!
          </h1>

          <p className="text-stone-600 dark:text-stone-200 text-sm sm:text-base leading-relaxed">
            Your unique handle <strong className="text-emerald-700 dark:text-emerald-300 font-mono">@{userProfile?.username}</strong> is synced with the backend intelligence engines. Plan your year with synchronized Gregorian and Hijri multi-calendars, manage group trips, chat in real time, and organize your weekly schedule with AI Vision.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              to="/timetable"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition active:scale-98"
            >
              <Calendar className="w-4 h-4 text-white" />
              <span>Timetable (Manual &amp; AI Picture Mode)</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>

            <Link
              to="/trips"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white hover:bg-stone-50 dark:bg-white/10 dark:hover:bg-white/20 text-stone-700 dark:text-white font-semibold text-xs shadow-2xs backdrop-blur-xs transition"
            >
              <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Collaborative Trips</span>
            </Link>

            <Link
              to="/chat"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white hover:bg-stone-50 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 font-bold text-xs shadow-2xs backdrop-blur-xs transition"
            >
              <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Real-Time Chat</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse ml-0.5" />
            </Link>

            <Link
              to="/friends"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white hover:bg-stone-50 dark:bg-white/10 dark:hover:bg-white/20 text-stone-700 dark:text-white font-semibold text-xs shadow-2xs backdrop-blur-xs transition"
            >
              <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Friends Zone</span>
            </Link>

            <button
              type="button"
              onClick={fetchSummary}
              disabled={loadingSummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white/70 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-700 text-xs font-semibold shadow-2xs transition"
              title="Refresh live dashboard intelligence"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSummary ? 'animate-spin text-emerald-600' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute -right-12 -bottom-16 w-80 h-80 rounded-full bg-emerald-200/50 dark:bg-emerald-500/10 blur-3xl pointer-events-none" />
      </div>

      {/* LIVE UNIFIED MULTI-CALENDAR SECTION */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800 gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Multi-Calendar Engine (Gregorian • Islamic Hijri)
              </h2>
              <p className="text-xs text-stone-500">
                Synchronized astronomical and civil date conversions live from backend algorithms.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold self-start sm:self-auto">
            Live Astronomical Sync
          </span>
        </div>

        {loadingSummary && !summary ? (
          <div className="py-8 flex items-center justify-center text-stone-400 text-xs gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Calculating multi-calendar dates...</span>
          </div>
        ) : summary ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Gregorian */}
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 font-mono">
                Gregorian Calendar
              </span>
              <p className="text-base font-black text-stone-900 dark:text-stone-100">
                {summary.today.gregorian.dayOfWeek}, {summary.today.gregorian.formatted}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">Standard Civil Date</p>
            </div>

            {/* Hijri */}
            <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-mono">
                Islamic Hijri Calendar • التقويم الهجري
              </span>
              <p
                className="text-lg sm:text-xl font-black text-emerald-900 dark:text-emerald-100 font-serif leading-tight tracking-normal"
                dir="rtl"
                lang="ar"
              >
                {String(summary.today.hijri.day).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])}{' '}
                {summary.today.hijri.monthNameAr || 'جُمَادَى الأُولَى'}{' '}
                {String(summary.today.hijri.year).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])} هـ
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {summary.today.hijri.formatted} (Umm al-Qura)
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-stone-400 italic">No summary data available.</p>
        )}

        {/* Today's Festivals & Events */}
        {summary && (summary.today.festivals.length > 0 || summary.today.events.length > 0) && (
          <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
            <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5 uppercase tracking-wide">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Festivals &amp; Observances Active Today</span>
            </span>
            <div className="flex flex-wrap gap-2 pt-1">
              {summary.today.festivals.map((fest) => (
                <span
                  key={fest.id}
                  className="px-3 py-1 rounded-xl bg-white dark:bg-stone-900 border border-emerald-300 dark:border-emerald-700 text-xs font-bold text-emerald-800 dark:text-emerald-200 shadow-2xs"
                >
                  {fest.title}
                </span>
              ))}
              {summary.today.events.map((evt) => (
                <span
                  key={evt.id}
                  className="px-3 py-1 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 shadow-2xs"
                >
                  {evt.title}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* FEEDBACK TOAST FOR TASK / FOCUS ACTIONS */}
      {(taskFeedback || focusFeedback) && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/90 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-900 dark:text-emerald-100 flex items-center gap-2.5 shadow-md animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{taskFeedback || focusFeedback}</span>
        </div>
      )}

      {/* TWO-COLUMN GRID: FOCUS PLANNER & TASK MANAGEMENT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT COLUMN: INTELLIGENT FOCUS ENGINE */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Focus Work Opportunity Engine
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
                Auto-Discovered
              </span>
            </div>

            <p className="text-xs text-stone-500">
              Analyzes gaps between timetable classes, meetings, and prayers to locate uninterrupted deep work blocks.
            </p>

            {loadingSummary && !summary ? (
              <div className="py-6 flex items-center justify-center text-stone-400 text-xs">
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                <span>Scanning calendar density...</span>
              </div>
            ) : summary?.today.focusWindows && summary.today.focusWindows.length > 0 ? (
              <div className="space-y-3 pt-1">
                {summary.today.focusWindows.map((win) => {
                  const hours = Math.floor(win.durationMinutes / 60);
                  const mins = win.durationMinutes % 60;
                  const durationStr = `${hours > 0 ? `${hours}h ` : ''}${mins > 0 ? `${mins}m` : ''}`.trim();
                  const isAccepting = acceptingFocusId === win.id;

                  return (
                    <div
                      key={win.id}
                      className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/60 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-indigo-950 dark:text-indigo-200 font-mono">
                          {win.startTime} – {win.endTime} ({durationStr})
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200">
                          Score: {win.priorityScore}/100
                        </span>
                      </div>

                      <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                        {win.rationale}
                      </p>

                      <div className="pt-1 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => handleAcceptFocus(win)}
                          disabled={isAccepting}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-2xs disabled:opacity-60"
                        >
                          {isAccepting ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Scheduling...</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Schedule Focus Block</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-850 text-stone-500 text-xs text-center space-y-1">
                <Clock className="w-5 h-5 mx-auto text-stone-400" />
                <p className="font-semibold text-stone-700 dark:text-stone-300">
                  No open 60m+ focus blocks found today
                </p>
                <p className="text-[11px] text-stone-400">
                  Your day is either filled with classes and travel, or it is outside normal working hours.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: QUICK TASK SCHEDULER & DEADLINES */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Quick Task Dispatch &amp; Deadlines
              </h3>
            </div>
            <span className="text-[10px] font-mono text-stone-400">Backend Sync</span>
          </div>

          {/* Quick Task Creation Form */}
          <form onSubmit={handleQuickAddTask} className="space-y-3 text-xs">
            <div className="space-y-1">
              <input
                type="text"
                placeholder="Task title (e.g., Prepare Research Deck, Math Problem Set 4)..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                  Deadline Date
                </label>
                <input
                  type="date"
                  value={newTaskDeadline}
                  onChange={(e) => setNewTaskDeadline(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                  Priority
                </label>
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as any)}
                  className="w-full px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs font-bold"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSubmittingTask || !newTaskTitle.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition disabled:opacity-50"
              >
                {isSubmittingTask ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Adding Task...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create &amp; Schedule Task</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Today's Tasks & Deadlines List */}
          {summary && summary.today.tasks.length > 0 && (
            <div className="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-2">
              <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                Today&apos;s Active Tasks ({summary.today.tasks.length})
              </span>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {summary.today.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-stone-900 dark:text-stone-100 truncate max-w-[200px]">
                      {task.title}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        task.priority === 'urgent'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : task.priority === 'high'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {task.priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FOUR INTERCONNECTED HUBS: TIMETABLE, TRIPS, CHAT, FRIENDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Hub 1: Timetable with Picture Mode */}
        <Link
          to="/timetable"
          className="p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:border-emerald-500/50 shadow-xs hover:shadow-md transition space-y-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition">
              <Calendar className="w-6 h-6" />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold font-mono">
              AI Vision OCR
            </span>
          </div>
          <div>
            <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition flex items-center gap-1.5">
              <span>Timetable Hub</span>
              <ArrowRight className="w-4 h-4 ml-1 opacity-0 group-hover:opacity-100 transition" />
            </h3>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              Switch between <strong>Manual Mode</strong> and <strong>Picture Mode</strong> to auto-extract classes via Groq Vision, compare weekly schedules, and highlight free slots.
            </p>
          </div>
        </Link>

        {/* Hub 2: Collaborative Trips */}
        <Link
          to="/trips"
          className="p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:border-emerald-500/50 shadow-xs hover:shadow-md transition space-y-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 group-hover:scale-105 transition">
              <Compass className="w-6 h-6" />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 text-[10px] font-bold font-mono">
              Group Travel
            </span>
          </div>
          <div>
            <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition flex items-center gap-1.5">
              <span>Collaborative Trips</span>
              <ArrowRight className="w-4 h-4 ml-1 opacity-0 group-hover:opacity-100 transition" />
            </h3>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              Create multi-user trips, invite confirmed friends, build shared day-by-day itineraries and packing checklists with automated timetable conflict checks.
            </p>
          </div>
        </Link>

        {/* Hub 3: Real-Time Chat & Channels */}
        <Link
          to="/chat"
          className="p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:border-emerald-500/50 shadow-xs hover:shadow-md transition space-y-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition">
              <MessageSquare className="w-6 h-6" />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold font-mono">
              Live Messaging
            </span>
          </div>
          <div>
            <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition flex items-center gap-1.5">
              <span>Real-Time Chat</span>
              <ArrowRight className="w-4 h-4 ml-1 opacity-0 group-hover:opacity-100 transition" />
            </h3>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              1-on-1 direct messaging, trip group channels, read receipts, typing status, and interactive card attachments for timetable slots and travel plans.
            </p>
          </div>
        </Link>

        {/* Hub 4: Friends Zone */}
        <Link
          to="/friends"
          className="p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:border-emerald-500/50 shadow-xs hover:shadow-md transition space-y-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition">
              <Users className="w-6 h-6" />
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 text-[10px] font-bold font-mono">
              Privacy First
            </span>
          </div>
          <div>
            <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition flex items-center gap-1.5">
              <span>Friends Zone</span>
              <ArrowRight className="w-4 h-4 ml-1 opacity-0 group-hover:opacity-100 transition" />
            </h3>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              Search by unique @username handles or email, manage pending requests, block users, and share verified availability with zero-trust privacy controls.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
};
