import React, { useState, useEffect } from 'react';
import {
  Plane,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  Trash2,
  Plus,
  MapPin,
  Clock,
  Compass
} from 'lucide-react';
import { TravelPlan, TravelSuggestion, Task } from '../types';
import { api } from '../lib/api';

interface TravelPlannerViewProps {
  tasks: Task[];
  onRefreshData: () => void;
  onOpenNewTripModal: () => void;
}

export const TravelPlannerView: React.FC<TravelPlannerViewProps> = ({
  tasks,
  onRefreshData,
  onOpenNewTripModal
}) => {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [suggestions, setSuggestions] = useState<TravelSuggestion[]>([]);
  const [plans, setPlans] = useState<TravelPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'opportunities' | 'my_trips'>('opportunities');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sugRes, planRes] = await Promise.all([
        api.getTravelSuggestions(selectedYear),
        api.getTravelPlans()
      ]);
      setSuggestions(sugRes.suggestions);
      setPlans(planRes.plans);
    } catch (err) {
      console.error('Failed to load travel data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedYear]);

  const handleDeletePlan = async (id: string) => {
    if (!confirm('Are you sure you want to remove this trip plan?')) return;
    try {
      await api.deleteTravelPlan(id);
      await fetchData();
      onRefreshData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleQuickBookSuggestion = async (sug: TravelSuggestion) => {
    try {
      await api.createTravelPlan({
        title: sug.title,
        destination: sug.destinationRecommendations[0] || 'Short Vacation Getaway',
        startDate: sug.startDate,
        endDate: sug.endDate,
        connectedHolidays: sug.bridgeHolidays,
        notes: `Automatically booked from travel opportunity: ${sug.rationale}`
      });
      await fetchData();
      onRefreshData();
      setActiveTab('my_trips');
    } catch (err: any) {
      alert(err.message || 'Failed to save travel plan');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-stone-800 p-6 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Smart Travel & Long Weekend Planner
            </h1>
            <span className="px-2 py-0.5 text-[10px] font-bold bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 rounded uppercase font-mono">
              Bridge Engine
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Detects long weekends, bridge holiday opportunities, and warns against task deadline overlaps.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Year selector */}
          <div className="flex items-center border border-stone-200 dark:border-stone-700 rounded-lg p-0.5 text-xs font-bold">
            {[2025, 2026, 2027].map(yr => (
              <button
                key={yr}
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1 rounded transition ${
                  selectedYear === yr
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <button
            onClick={onOpenNewTripModal}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded-lg shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Trip</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-700 pb-2">
        <button
          onClick={() => setActiveTab('opportunities')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeTab === 'opportunities'
              ? 'bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          Discovered Travel Windows ({suggestions.length})
        </button>
        <button
          onClick={() => setActiveTab('my_trips')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeTab === 'my_trips'
              ? 'bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          My Scheduled Trips ({plans.length})
        </button>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="text-center py-12 text-stone-500 text-xs animate-pulse">
          Computing holiday alignments and bridge opportunities...
        </div>
      ) : activeTab === 'opportunities' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {suggestions.map(sug => {
            // Check conflicts with tasks
            const conflictingTasks = tasks.filter(
              t => t.deadline >= sug.startDate && t.deadline <= sug.endDate && t.status !== 'completed'
            );

            return (
              <div
                key={sug.id}
                className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 shadow-sm space-y-4 flex flex-col justify-between hover:border-teal-400 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300 rounded font-mono uppercase">
                        {sug.freeDaysCount} Free Days
                        {sug.bridgeDaysRequired > 0 && ` • 1 Bridge Day`}
                      </span>
                      <h3 className="font-bold text-sm text-stone-900 dark:text-stone-100 mt-1">
                        {sug.title}
                      </h3>
                    </div>
                    <span className="text-xs font-mono text-stone-500 shrink-0">
                      {sug.startDate} – {sug.endDate}
                    </span>
                  </div>

                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                    {sug.rationale}
                  </p>

                  {/* Conflicting Tasks Banner */}
                  {conflictingTasks.length > 0 && (
                    <div className="p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                      <div>
                        <strong>Deadline Notice:</strong> {conflictingTasks.length} task(s) due during this window (including "{conflictingTasks[0].title}"). Plan ahead to avoid rush.
                      </div>
                    </div>
                  )}

                  {/* Destination Ideas */}
                  {sug.destinationRecommendations && sug.destinationRecommendations.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-stone-700">
                      <p className="text-[11px] font-bold text-stone-500 uppercase">
                        Recommended Getaways:
                      </p>
                      <ul className="text-xs text-stone-600 dark:text-stone-400 space-y-1">
                        {sug.destinationRecommendations.map((dest, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 text-teal-500 shrink-0" />
                            <span>{dest}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-stone-100 dark:border-stone-700 flex items-center justify-between">
                  <span className="text-xs font-mono text-stone-400">
                    Fit Score: {sug.score}%
                  </span>
                  <button
                    onClick={() => handleQuickBookSuggestion(sug)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                  >
                    <Plane className="w-3.5 h-3.5" />
                    <span>Confirm Travel Plan</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* My Scheduled Trips */
        <div className="space-y-4">
          {plans.length === 0 ? (
            <div className="bg-white dark:bg-stone-800 rounded-2xl p-12 text-center border border-stone-200 dark:border-stone-700 space-y-3">
              <Plane className="w-8 h-8 text-stone-400 mx-auto" />
              <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                No Trips Registered Yet
              </h3>
              <p className="text-xs text-stone-500">
                Browse discovered long weekend windows above or click "Add Trip" to register your journey.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {plans.map(plan => (
                <div
                  key={plan.id}
                  className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-200 dark:border-stone-700 shadow-sm space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 rounded uppercase font-mono">
                          {plan.freeDaysCount} Days Away
                        </span>
                        <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 mt-1">
                          {plan.title}
                        </h3>
                        <p className="text-xs text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5" />
                          {plan.destination}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeletePlan(plan.id)}
                        className="p-1.5 text-stone-400 hover:text-red-600 rounded"
                        title="Delete Trip"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-stone-500 font-mono">
                      Dates: {plan.startDate} to {plan.endDate}
                    </p>

                    {plan.notes && (
                      <p className="text-xs text-stone-600 dark:text-stone-400 bg-stone-50 dark:bg-stone-900/40 p-2.5 rounded-lg border border-stone-200/60 dark:border-stone-700/60">
                        {plan.notes}
                      </p>
                    )}

                    {plan.travelConsiderations && plan.travelConsiderations.length > 0 && (
                      <div className="space-y-1 text-xs text-stone-600 dark:text-stone-400">
                        <p className="font-bold text-[11px] text-stone-500 uppercase">
                          AI Destination Insights:
                        </p>
                        {plan.travelConsiderations.map((item, idx) => (
                          <p key={idx} className="flex items-start gap-1 text-[11px]">
                            <span className="text-teal-500">•</span>
                            <span>{item}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
