import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, Sparkles, Tag, AlertCircle } from 'lucide-react';
import { CalendarEvent, CalendarType } from '../types';

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (eventData: Partial<CalendarEvent>) => Promise<void>;
  onDelete?: (id: string) => Promise<void> | void;
  initialEvent?: CalendarEvent | null;
  defaultDate?: string;
}

export const EventModal: React.FC<EventModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialEvent,
  defaultDate
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDate || new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [allDay, setAllDay] = useState(false);
  const [calendarType, setCalendarType] = useState<CalendarType>('personal');
  const [importance, setImportance] = useState<'low' | 'medium' | 'high'>('medium');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialEvent) {
      setTitle(initialEvent.title);
      setDescription(initialEvent.description || '');
      setDate(initialEvent.date);
      setStartTime(initialEvent.startTime || '09:00');
      setEndTime(initialEvent.endTime || '10:00');
      setAllDay(Boolean(initialEvent.allDay));
      setCalendarType(initialEvent.calendarType);
      setImportance(initialEvent.importance);
    } else {
      setTitle('');
      setDescription('');
      setDate(defaultDate || new Date().toISOString().split('T')[0]);
      setStartTime('09:00');
      setEndTime('10:00');
      setAllDay(false);
      setCalendarType('personal');
      setImportance('medium');
    }
  }, [initialEvent, defaultDate, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;

    setSaving(true);
    try {
      await onSave({
        ...(initialEvent ? { id: initialEvent.id } : {}),
        title,
        description,
        date,
        startTime: allDay ? undefined : startTime,
        endTime: allDay ? undefined : endTime,
        allDay,
        calendarType,
        importance,
        color:
          calendarType === 'work'
            ? '#4F46E5'
            : calendarType === 'travel'
            ? '#0D9488'
            : calendarType === 'indian_festival'
            ? '#D97706'
            : calendarType === 'islamic_hijri'
            ? '#059669'
            : '#DB2777'
      });
      onClose();
    } catch (err: any) {
      alert(err.message || 'Failed to save event');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-stone-800 w-full max-w-lg rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-700 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-700">
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
            {initialEvent ? 'Edit Calendar Event' : 'Add New Calendar Event'}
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
              Event Title:
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Quarterly Life Planning Review"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-stone-500"
            />
          </div>

          <div>
            <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
              Description / Notes:
            </label>
            <textarea
              rows={2}
              placeholder="Optional notes or agenda"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                Calendar Layer:
              </label>
              <select
                value={calendarType}
                onChange={e => setCalendarType(e.target.value as CalendarType)}
                className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
              >
                <option value="personal">Personal</option>
                <option value="work">Work & Focus</option>
                <option value="travel">Travel</option>
                <option value="indian_festival">Indian Festival</option>
                <option value="islamic_hijri">Islamic / Hijri</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                Importance:
              </label>
              <select
                value={importance}
                onChange={e => setImportance(e.target.value as any)}
                className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                Date:
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono"
              />
            </div>

            {!allDay && (
              <>
                <div>
                  <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                    Start Time:
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                    End Time:
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={e => setEndTime(e.target.value)}
                    className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="allDayCheck"
              checked={allDay}
              onChange={e => setAllDay(e.target.checked)}
              className="rounded text-stone-900 focus:ring-stone-500"
            />
            <label htmlFor="allDayCheck" className="text-stone-700 dark:text-stone-300 font-medium">
              All-Day Event (No specific hours)
            </label>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-stone-100 dark:border-stone-700">
            <div>
              {initialEvent && initialEvent.id && onDelete && (
                <button
                  type="button"
                  id="event-modal-delete-btn"
                  onClick={async () => {
                    if (confirm(`Are you sure you want to delete "${initialEvent.title}"?`)) {
                      await onDelete(initialEvent.id);
                      onClose();
                    }
                  }}
                  className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold rounded-lg transition"
                >
                  Delete Event
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="event-modal-cancel-btn"
                onClick={onClose}
                className="px-4 py-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                id="event-modal-submit-btn"
                disabled={saving}
                className="px-5 py-2 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold rounded-xl shadow-sm hover:bg-stone-800 transition"
              >
                {saving ? 'Saving...' : initialEvent ? 'Update Event' : 'Create Event'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
