import React, { useState } from 'react';
import { X, Plane, Calendar, MapPin, AlertTriangle } from 'lucide-react';
import { TravelPlan } from '../types';

interface TravelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (tripData: Partial<TravelPlan>) => Promise<void>;
  defaultStartDate?: string;
}

export const TravelModal: React.FC<TravelModalProps> = ({
  isOpen,
  onClose,
  onSave,
  defaultStartDate
}) => {
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(defaultStartDate || new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(defaultStartDate || new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !destination.trim() || !startDate || !endDate) return;

    setSaving(true);
    try {
      await onSave({
        title,
        destination,
        startDate,
        endDate,
        notes
      });
      onClose();
      // Reset
      setTitle('');
      setDestination('');
      setNotes('');
    } catch (err: any) {
      alert(err.message || 'Failed to register trip');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-stone-800 w-full max-w-lg rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-700 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-700">
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <Plane className="w-4 h-4 text-teal-600" />
            <span>Register Travel or Trip Plan</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
              Trip Title:
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Diwali Family Visit / Goa Long Weekend"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
              Destination:
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Munnar, Kerala / Jaipur / Istanbul"
              value={destination}
              onChange={e => setDestination(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                Departure Date:
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                Return Date:
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
              Itinerary Notes / Logistics:
            </label>
            <textarea
              rows={3}
              placeholder="Flight details, hotel reservations, or special activities"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none"
            />
          </div>

          <p className="text-[11px] text-stone-500 italic">
            Saving will automatically block out calendar commitments, notify you of task deadline overlaps, and retrieve seasonal destination tips.
          </p>

          <div className="flex justify-end gap-2 pt-4 border-t border-stone-100 dark:border-stone-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow-sm transition"
            >
              {saving ? 'Scheduling...' : 'Save Travel Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
