import React, { useState } from 'react';
import { X, Settings, Moon, Clock, Bell, User, Check, Shield } from 'lucide-react';
import { UserPreferences, UserProfile } from '../types';
import { api } from '../lib/api';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  onUpdatePreferences: (prefs: UserPreferences) => void;
  onRefreshUser: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdatePreferences,
  onRefreshUser
}) => {
  const [activeTab, setActiveTab] = useState<'calendar' | 'work' | 'reminders' | 'profile'>('calendar');

  // Form states initialized from user.preferences
  const [hijriMethod, setHijriMethod] = useState(user?.preferences?.hijriMethod || 'umm_al_qura');
  const [hijriMoonOffset, setHijriMoonOffset] = useState<number>(user?.preferences?.hijriMoonOffset || 0);

  const [culturalInterests, setCulturalInterests] = useState(
    user?.preferences?.culturalInterests || {
      indianFestivals: true,
      indianHolidays: true,
      islamicHijri: true,
      internationalObservances: true
    }
  );

  const [workingHoursStart, setWorkingHoursStart] = useState(user?.preferences?.workingHoursStart || '09:00');
  const [workingHoursEnd, setWorkingHoursEnd] = useState(user?.preferences?.workingHoursEnd || '18:00');
  const [workDays, setWorkDays] = useState<number[]>(user?.preferences?.workDays || [1, 2, 3, 4, 5]);

  const [reminderIntervals, setReminderIntervals] = useState<number[]>(
    user?.preferences?.reminderIntervals || [1, 3, 7, 14, 30]
  );

  // Profile form states
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const handleToggleWorkDay = (dayIdx: number) => {
    setWorkDays(prev =>
      prev.includes(dayIdx) ? prev.filter(d => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  const handleToggleReminderInterval = (days: number) => {
    setReminderIntervals(prev =>
      prev.includes(days) ? prev.filter(d => d !== days) : [...prev, days].sort((a, b) => a - b)
    );
  };

  const handleSavePreferences = async () => {
    setSaving(true);
    try {
      const updatedPrefs: UserPreferences = {
        ...(user?.preferences || ({} as any)),
        hijriMethod: hijriMethod as any,
        hijriMoonOffset,
        culturalInterests,
        workingHoursStart,
        workingHoursEnd,
        workDays,
        reminderIntervals
      };

      const res = await api.updatePreferences(updatedPrefs);
      onUpdatePreferences(res.preferences);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to update preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateProfile({
        name,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined
      });
      setCurrentPassword('');
      setNewPassword('');
      onRefreshUser();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-stone-800 w-full max-w-2xl rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-700 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-700">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-stone-700 dark:text-stone-300" />
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Preferences & Multi-Calendar Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="flex items-center gap-2 px-6 pt-3 border-b border-stone-100 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/40 text-xs font-bold">
          <button
            onClick={() => setActiveTab('calendar')}
            className={`pb-2.5 border-b-2 px-2 transition ${
              activeTab === 'calendar'
                ? 'border-stone-900 dark:border-stone-100 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 hover:text-stone-700'
            }`}
          >
            Multi-Calendar & Hijri
          </button>
          <button
            onClick={() => setActiveTab('work')}
            className={`pb-2.5 border-b-2 px-2 transition ${
              activeTab === 'work'
                ? 'border-stone-900 dark:border-stone-100 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 hover:text-stone-700'
            }`}
          >
            Work Rhythm & Hours
          </button>
          <button
            onClick={() => setActiveTab('reminders')}
            className={`pb-2.5 border-b-2 px-2 transition ${
              activeTab === 'reminders'
                ? 'border-stone-900 dark:border-stone-100 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 hover:text-stone-700'
            }`}
          >
            Reminders & Notifications
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`pb-2.5 border-b-2 px-2 transition ${
              activeTab === 'profile'
                ? 'border-stone-900 dark:border-stone-100 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 hover:text-stone-700'
            }`}
          >
            User Account
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs flex-1">
          {saveSuccess && (
            <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Settings successfully updated and synchronized!</span>
            </div>
          )}

          {/* 1. Multi-Calendar & Hijri */}
          {activeTab === 'calendar' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-bold text-stone-900 dark:text-stone-100 mb-1">
                  Islamic / Hijri Calculation Method
                </h3>
                <p className="text-stone-500 mb-2">
                  Select your preferred astronomical calculation methodology for Islamic dates:
                </p>
                <select
                  value={hijriMethod}
                  onChange={e => setHijriMethod(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                >
                  <option value="umm_al_qura">Umm al-Qura (Saudi Arabia / Global Standard)</option>
                  <option value="diyanet">Diyanet (Presidency of Religious Affairs, Turkey)</option>
                  <option value="isna">ISNA (Islamic Society of North America)</option>
                  <option value="mwl">Muslim World League</option>
                </select>
              </div>

              <div>
                <h3 className="font-bold text-stone-900 dark:text-stone-100 mb-1">
                  Regional Moon Sighting Offset
                </h3>
                <p className="text-stone-500 mb-2">
                  Fine-tune the Hijri calendar by 1 day based on verified regional lunar sightings:
                </p>
                <div className="flex gap-2">
                  {[-1, 0, 1].map(offset => (
                    <button
                      key={offset}
                      type="button"
                      onClick={() => setHijriMoonOffset(offset)}
                      className={`flex-1 py-2 rounded-xl font-bold border transition ${
                        hijriMoonOffset === offset
                          ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                          : 'bg-white dark:bg-stone-900 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {offset > 0 ? `+${offset} Day` : offset < 0 ? `${offset} Day` : 'Standard (0)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-700 space-y-2">
                <h3 className="font-bold text-stone-900 dark:text-stone-100">
                  Cultural Calendars & Observances Displayed
                </h3>
                {[
                  { key: 'indianFestivals', label: 'Indian Festivals (Diwali, Holi, Pongal, Raksha Bandhan, etc.)' },
                  { key: 'indianHolidays', label: 'Indian National Gazetted Public Holidays' },
                  { key: 'islamicHijri', label: 'Islamic / Hijri Calendar & Key Dates (Ramadan, Eid, Muharram)' },
                  { key: 'internationalObservances', label: 'UN & World Observance Days' }
                ].map(item => (
                  <label key={item.key} className="flex items-center gap-2.5 cursor-pointer py-1">
                    <input
                      type="checkbox"
                      checked={(culturalInterests as any)[item.key]}
                      onChange={e =>
                        setCulturalInterests(prev => ({
                          ...prev,
                          [item.key]: e.target.checked
                        }))
                      }
                      className="rounded text-stone-900"
                    />
                    <span className="text-stone-700 dark:text-stone-300 font-medium">
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>

              <button
                onClick={handleSavePreferences}
                disabled={saving}
                className="w-full py-2.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold hover:bg-stone-800 transition"
              >
                {saving ? 'Saving...' : 'Save Calendar Settings'}
              </button>
            </div>
          )}

          {/* 2. Work Rhythm & Hours */}
          {activeTab === 'work' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                    Working Hours Start:
                  </label>
                  <input
                    type="time"
                    value={workingHoursStart}
                    onChange={e => setWorkingHoursStart(e.target.value)}
                    className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                    Working Hours End:
                  </label>
                  <input
                    type="time"
                    value={workingHoursEnd}
                    onChange={e => setWorkingHoursEnd(e.target.value)}
                    className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-stone-700 dark:text-stone-300 block mb-2">
                  Designated Work Days:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {dayNames.map((dName, idx) => {
                    const isSelected = workDays.includes(idx);
                    return (
                      <button
                        key={dName}
                        type="button"
                        onClick={() => handleToggleWorkDay(idx)}
                        className={`p-2 rounded-xl border text-center font-semibold transition ${
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-700 dark:text-indigo-300'
                            : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-500'
                        }`}
                      >
                        {dName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={handleSavePreferences}
                disabled={saving}
                className="w-full py-2.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold hover:bg-stone-800 transition"
              >
                {saving ? 'Saving...' : 'Save Work Rhythm'}
              </button>
            </div>
          )}

          {/* 3. Reminders & Notifications */}
          {activeTab === 'reminders' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-bold text-stone-900 dark:text-stone-100 mb-1">
                  Proactive Cultural & Festival Notice Intervals
                </h3>
                <p className="text-stone-500 mb-3">
                  Kalandar will analyze deadlines and alert you ahead of festivals at your selected intervals:
                </p>
                <div className="flex flex-wrap gap-2">
                  {[1, 3, 7, 14, 30].map(days => {
                    const active = reminderIntervals.includes(days);
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => handleToggleReminderInterval(days)}
                        className={`px-3 py-2 rounded-xl font-mono font-bold border transition ${
                          active
                            ? 'bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950 dark:text-amber-200'
                            : 'bg-stone-50 dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-500'
                        }`}
                      >
                        {days} Day{days > 1 ? 's' : ''} Prior
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={handleSavePreferences}
                disabled={saving}
                className="w-full py-2.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold hover:bg-stone-800 transition"
              >
                {saving ? 'Saving...' : 'Save Reminder Intervals'}
              </button>
            </div>
          )}

          {/* 4. User Profile */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                  Full Name:
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                  Email Address:
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 text-stone-500 cursor-not-allowed"
                />
              </div>

              <div className="pt-2 border-t border-stone-100 dark:border-stone-700 space-y-3">
                <h4 className="font-bold text-stone-900 dark:text-stone-100">
                  Update Password:
                </h4>
                <div>
                  <label className="text-stone-600 dark:text-stone-400 block mb-1">
                    Current Password:
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900"
                  />
                </div>
                <div>
                  <label className="text-stone-600 dark:text-stone-400 block mb-1">
                    New Password:
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold hover:bg-stone-800 transition"
              >
                {saving ? 'Updating...' : 'Update Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
