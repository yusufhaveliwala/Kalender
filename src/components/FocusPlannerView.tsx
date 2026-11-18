import React, { useState, useEffect } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Check,
  X,
  Calendar,
  Layers,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { FocusRecommendation, Task } from '../types';
import { api } from '../lib/api';

interface FocusPlannerViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  tasks: Task[];
  onRefreshData: () => void;
}

export const FocusPlannerView: React.FC<FocusPlannerViewProps> = ({
  selectedDate,
  onSelectDate,
  tasks,
  onRefreshData
}) => {
  const [recommendations, setRecommendations] = useState<FocusRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Record<string, string>>({}); // recId -> taskId

  const fetchRecommendations = async (date: string) => {
    setLoading(true);
    try {
      const res = await api.getFocusRecommendations(date);
      setRecommendations(res.recommendations);

      // Pre-select first matched task if available
      const preselected: Record<string, string> = {};
      res.recommendations.forEach(r => {
        if (r.matchedTaskIds && r.matchedTaskIds.length > 0) {
          preselected[r.id] = r.matchedTaskIds[0];
        }
      });
      setSelectedTaskIds(preselected);
    } catch (err) {
      console.error('Failed to load focus recommendations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations(selectedDate);
  }, [selectedDate]);

  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    onSelectDate(d.toISOString().split('T')[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    onSelectDate(d.toISOString().split('T')[0]);
  };

  const handleAccept = async (rec: FocusRecommendation) => {
    setProcessingId(rec.id);
    try {
      const taskId = selectedTaskIds[rec.id];
      await api.acceptFocusRecommendation(rec.id, taskId);
      await fetchRecommendations(selectedDate);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to accept focus recommendation');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (recId: string) => {
    setProcessingId(recId);
    try {
      await api.rejectFocusRecommendation(recId);
      await fetchRecommendations(selectedDate);
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingId(null);
    }
  };

  const pendingTasks = tasks.filter(t => t.status !== 'completed');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Date Switcher */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-stone-800 p-6 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Intelligent Focus Work Planner
            </h1>
            <span className="px-2 py-0.5 text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded uppercase font-mono">
              Deep Work Engine
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Identifies uninterrupted deep work slots by cross-referencing your meetings, deadlines, and working hours.
          </p>
        </div>

        {/* Date Selector */}
        <div className="flex items-center gap-2">
          <div className="flex items-center border border-stone-200 dark:border-stone-700 rounded-lg p-0.5">
            <button
              onClick={handlePrevDay}
              className="p-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 rounded text-stone-600 dark:text-stone-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 text-xs font-bold font-mono text-stone-900 dark:text-stone-100">
              {selectedDate}
            </span>
            <button
              onClick={handleNextDay}
              className="p-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 rounded text-stone-600 dark:text-stone-300"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Recommendations Grid */}
      {loading ? (
        <div className="text-center py-12 text-stone-500 text-xs animate-pulse">
          Analyzing calendar density and pending deliverables...
        </div>
      ) : recommendations.length === 0 ? (
        <div className="bg-white dark:bg-stone-800 rounded-2xl p-8 border border-stone-200 dark:border-stone-700 text-center space-y-3">
          <Clock className="w-8 h-8 text-stone-400 mx-auto" />
          <h3 className="font-bold text-stone-800 dark:text-stone-200 text-sm">
            No Open Focus Windows Detected for {selectedDate}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Your schedule for this date either has continuous commitments, falls outside regular working days, or includes a full-day holiday. Try navigating to another weekday.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {recommendations.map(rec => {
            const isAccepted = rec.status === 'accepted';
            const isRejected = rec.status === 'rejected';

            return (
              <div
                key={rec.id}
                className={`bg-white dark:bg-stone-800 rounded-2xl p-6 border shadow-sm transition flex flex-col justify-between ${
                  isAccepted
                    ? 'border-emerald-500/50 bg-emerald-50/20 dark:bg-emerald-950/10'
                    : isRejected
                    ? 'border-stone-200 opacity-50'
                    : 'border-stone-200 dark:border-stone-700 hover:border-indigo-300'
                }`}
              >
                <div className="space-y-4">
                  {/* Top Bar: Time and Suitability Score */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span className="text-base font-bold text-stone-900 dark:text-stone-100 font-mono">
                        {rec.startTime} – {rec.endTime}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-stone-100 dark:bg-stone-700 text-stone-700 dark:text-stone-300 rounded font-mono">
                        {Math.floor(rec.durationMinutes / 60)}h {rec.durationMinutes % 60 ? `${rec.durationMinutes % 60}m` : ''}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 rounded font-mono">
                        {rec.priorityScore}% Fit
                      </span>
                    </div>
                  </div>

                  {/* Transparent Rationale */}
                  <div className="bg-stone-50 dark:bg-stone-900/40 p-3.5 rounded-xl border border-stone-200/60 dark:border-stone-700/60">
                    <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                      {rec.rationale}
                    </p>
                  </div>

                  {/* Linkable Task Selector */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-600 dark:text-stone-400 uppercase tracking-wider block">
                      Assign Deliverable / Task:
                    </label>
                    <select
                      disabled={isAccepted || isRejected}
                      value={selectedTaskIds[rec.id] || ''}
                      onChange={e => setSelectedTaskIds(prev => ({ ...prev, [rec.id]: e.target.value }))}
                      className="w-full text-xs p-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none"
                    >
                      <option value="">-- General Uninterrupted Focus --</option>
                      {pendingTasks.map(t => (
                        <option key={t.id} value={t.id}>
                          [{t.priority.toUpperCase()}] {t.title} (Due: {t.deadline})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 pt-4 border-t border-stone-100 dark:border-stone-700/60 flex items-center justify-between">
                  {isAccepted ? (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Scheduled into Calendar</span>
                    </div>
                  ) : isRejected ? (
                    <span className="text-xs text-stone-400 italic">Recommendation dismissed</span>
                  ) : (
                    <div className="flex items-center gap-2 w-full">
                      <button
                        onClick={() => handleReject(rec.id)}
                        disabled={processingId === rec.id}
                        className="px-3 py-1.5 text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 rounded-lg"
                      >
                        Dismiss
                      </button>
                      <button
                        onClick={() => handleAccept(rec)}
                        disabled={processingId === rec.id}
                        className="ml-auto flex items-center gap-1.5 px-4 py-2 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-stone-200 text-xs font-bold rounded-xl shadow-sm transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept & Block in Calendar</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
