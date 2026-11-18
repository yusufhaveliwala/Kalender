import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Bell,
  ArrowRight,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { PlanningSuggestion, Reminder, UserPreferences } from '../types';
import { api } from '../lib/api';

interface PlanAheadViewProps {
  onRefreshData: () => void;
  onNavigateTab: (tab: string) => void;
}

export const PlanAheadView: React.FC<PlanAheadViewProps> = ({
  onRefreshData,
  onNavigateTab
}) => {
  const [suggestions, setSuggestions] = useState<PlanningSuggestion[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sugRes, remRes] = await Promise.all([
        api.getPlanAheadSuggestions(),
        api.getReminders()
      ]);
      setSuggestions(sugRes.suggestions.filter(s => s.status === 'active'));
      setReminders(remRes.reminders);
    } catch (err) {
      console.error('Failed to load plan ahead data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAction = async (
    suggestionId: string,
    action: 'accept' | 'dismiss' | 'snooze' | 'convert_task'
  ) => {
    try {
      await api.takePlanAheadAction(suggestionId, action);
      await fetchData();
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Action failed');
    }
  };

  const handleEvaluateReminders = async () => {
    setEvaluating(true);
    try {
      const res = await api.evaluateReminders();
      setStatusMessage(
        `Scanned calendar: Generated ${res.createdRemindersCount} new reminder(s) and delivered ${res.deliveredNotificationsCount} notification(s).`
      );
      await fetchData();
      onRefreshData();
      setTimeout(() => setStatusMessage(null), 5000);
    } catch (err) {
      console.error(err);
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-stone-800 p-6 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Plan-Ahead & Cultural Foresight
            </h1>
            <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 rounded uppercase font-mono">
              Foresight Engine
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Proactively scans the upcoming 30-90 days for festival clusters, deadline collisions, and travel openings.
          </p>
        </div>

        <button
          onClick={handleEvaluateReminders}
          disabled={evaluating}
          className="flex items-center gap-2 px-3.5 py-2 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded-xl shadow-sm hover:bg-stone-800 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${evaluating ? 'animate-spin' : ''}`} />
          <span>{evaluating ? 'Scanning Engine...' : 'Scan Upcoming Events'}</span>
        </button>
      </div>

      {statusMessage && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Foresight Suggestions Grid */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold tracking-tight text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-500" />
          Active Planning Suggestions ({suggestions.length})
        </h2>

        {loading ? (
          <div className="text-center py-12 text-stone-500 text-xs animate-pulse">
            Analyzing upcoming cultural holidays and pending milestones...
          </div>
        ) : suggestions.length === 0 ? (
          <div className="bg-white dark:bg-stone-800 rounded-2xl p-10 text-center border border-stone-200 dark:border-stone-700 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
              Your Upcoming Schedule is Balanced
            </h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              No severe deadline collisions or unaddressed festival windows were detected in the next 60 days.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {suggestions.map(sug => (
              <div
                key={sug.id}
                className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 shadow-sm flex flex-col justify-between space-y-4 hover:border-indigo-300 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase font-mono ${
                        sug.type === 'deadline_clustering'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                          : sug.type === 'long_weekend'
                          ? 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {sug.type.replace(/_/g, ' ')}
                    </span>
                    {sug.targetDate && (
                      <span className="text-xs font-mono text-stone-400">
                        Date: {sug.targetDate}
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-sm text-stone-900 dark:text-stone-100">
                    {sug.title}
                  </h3>

                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                    {sug.description}
                  </p>

                  <div className="bg-stone-50 dark:bg-stone-900/40 p-3 rounded-xl border border-stone-200/60 dark:border-stone-700/60">
                    <p className="text-[11px] font-bold text-stone-500 uppercase">
                      Recommended Action:
                    </p>
                    <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 mt-0.5">
                      {sug.suggestedAction}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-stone-100 dark:border-stone-700 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAction(sug.id, 'dismiss')}
                      className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                    >
                      Dismiss
                    </button>
                    <span>•</span>
                    <button
                      onClick={() => handleAction(sug.id, 'snooze')}
                      className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                    >
                      Snooze 7d
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      if (sug.actionType === 'plan_travel') {
                        onNavigateTab('travel');
                      } else {
                        handleAction(sug.id, 'convert_task');
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded-lg hover:bg-stone-800 transition"
                  >
                    <span>Execute Action</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Festival Reminders */}
      <div className="space-y-4 pt-4">
        <h2 className="text-sm font-bold tracking-tight text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-500" />
          Configured Festival & Cultural Reminders ({reminders.length})
        </h2>

        {reminders.length === 0 ? (
          <p className="text-xs text-stone-500">
            Click "Scan Upcoming Events" above to populate automated cultural reminders based on your preference intervals (1d, 3d, 7d, 14d, 30d).
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {reminders.slice(0, 9).map(rem => (
              <div
                key={rem.id}
                className="p-4 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 shadow-xs text-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {rem.title}
                  </span>
                  <span className="px-1.5 py-0.5 text-[9px] bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 rounded font-mono font-semibold">
                    {rem.daysBefore}d Notice
                  </span>
                </div>
                <p className="text-stone-500 text-[11px] leading-relaxed">
                  {rem.message}
                </p>
                <div className="text-[10px] text-stone-400 font-mono flex items-center justify-between pt-1 border-t border-stone-100 dark:border-stone-700">
                  <span>Occurs: {rem.eventDate}</span>
                  <span className="capitalize">{rem.channel}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
