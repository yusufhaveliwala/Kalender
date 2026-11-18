import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Edit2,
  Trash2,
  Globe,
  Lock,
  Users,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Check,
  CalendarDays,
  Repeat,
  Tag,
  Square,
  CheckSquare,
  LayoutGrid,
  List
} from 'lucide-react';
import {
  TimetableEntry,
  UserTimetable,
  DayOfWeek,
  DAYS_OF_WEEK,
  TimetableVisibility,
  FreeTimeSlot,
  TaskCategory
} from '../types/timetable';
import { Friendship } from '../types/friend';
import {
  getOrCreateUserTimetable,
  subscribeToUserTimetable,
  updateTimetableVisibility,
  addTimetableEntry,
  updateTimetableEntry,
  deleteTimetableEntry,
  toggleTaskCompletion,
  getFriendTimetable,
  calculateCommonFreeSlots,
  findOverlappingEntryIds,
  formatTimeDisplay,
  getWeekDates,
  formatDateKey,
  parseDateKey,
  matchesEntryForDate,
  timeToMinutes
} from '../services/timetableService';
import { subscribeToFriendships } from '../services/friendService';
import { updateUserProfile } from '../services/userService';
import { PictureModeTimetable } from '../components/PictureModeTimetable';

// Standard hourly schedule blocks (07:00 to 22:00)
const STANDARD_HOURS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00'
];

const CATEGORIES: { label: string; value: TaskCategory; colorClass: string; borderClass: string; bgClass: string }[] = [
  { label: 'Study', value: 'study', colorClass: 'text-emerald-700 dark:text-emerald-300', borderClass: 'border-emerald-300 dark:border-emerald-800', bgClass: 'bg-emerald-50 dark:bg-emerald-950/40' },
  { label: 'Work', value: 'work', colorClass: 'text-blue-700 dark:text-blue-300', borderClass: 'border-blue-300 dark:border-blue-800', bgClass: 'bg-blue-50 dark:bg-blue-950/40' },
  { label: 'Meeting', value: 'meeting', colorClass: 'text-indigo-700 dark:text-indigo-300', borderClass: 'border-indigo-300 dark:border-indigo-800', bgClass: 'bg-indigo-50 dark:bg-indigo-950/40' },
  { label: 'Personal', value: 'personal', colorClass: 'text-purple-700 dark:text-purple-300', borderClass: 'border-purple-300 dark:border-purple-800', bgClass: 'bg-purple-50 dark:bg-purple-950/40' },
  { label: 'Fitness', value: 'fitness', colorClass: 'text-amber-700 dark:text-amber-300', borderClass: 'border-amber-300 dark:border-amber-800', bgClass: 'bg-amber-50 dark:bg-amber-950/40' },
  { label: 'Deadline', value: 'deadline', colorClass: 'text-rose-700 dark:text-rose-300', borderClass: 'border-rose-300 dark:border-rose-800', bgClass: 'bg-rose-50 dark:bg-rose-950/40' },
  { label: 'Other', value: 'other', colorClass: 'text-stone-700 dark:text-stone-300', borderClass: 'border-stone-300 dark:border-stone-700', bgClass: 'bg-stone-100 dark:bg-stone-800' }
];

export const TimetablePage: React.FC = () => {
  const { user, userProfile } = useAuth();

  // Navigation & Date State (Year-round planning)
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => formatDateKey(new Date()));
  const [viewMode, setViewMode] = useState<'day-timeline' | 'week-grid' | 'compare'>('day-timeline');
  const daysRibbonRef = useRef<HTMLDivElement>(null);

  // Timetable Mode: Manual Mode vs Picture Mode (remembered in user's profile document)
  const [timetableMode, setTimetableMode] = useState<'manual' | 'picture'>(() => {
    return (userProfile?.timetableMode as 'manual' | 'picture') || 'manual';
  });

  // Sync mode if userProfile loads later
  useEffect(() => {
    if (userProfile?.timetableMode && userProfile.timetableMode !== timetableMode) {
      setTimetableMode(userProfile.timetableMode);
    }
  }, [userProfile?.timetableMode]);

  const handleModeChange = async (newMode: 'manual' | 'picture') => {
    setTimetableMode(newMode);
    if (user) {
      try {
        await updateUserProfile(user.uid, { timetableMode: newMode }, userProfile?.username);
      } catch (err) {
        console.warn('Could not save timetable mode to Firebase user document:', err);
      }
    }
  };

  // Auto-update date ticker so date indicators self-update when the date changes or midnight passes
  const [, setDateTicker] = useState<number>(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setDateTicker((t) => t + 1);
    }, 30000); // check periodically
    return () => clearInterval(interval);
  }, []);

  const [timetable, setTimetable] = useState<UserTimetable | null>(null);
  const [loading, setLoading] = useState(true);

  // Accepted friends list for comparison
  const [acceptedFriendships, setAcceptedFriendships] = useState<Friendship[]>([]);
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [friendTimetables, setFriendTimetables] = useState<Record<string, UserTimetable | null>>({});
  const [loadingFriends, setLoadingFriends] = useState(false);

  // Modal form states
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [formDay, setFormDay] = useState<DayOfWeek>('Monday');
  const [formDate, setFormDate] = useState<string>('');
  const [formIsRecurring, setFormIsRecurring] = useState<boolean>(true);
  const [formStartTime, setFormStartTime] = useState('09:00');
  const [formEndTime, setFormEndTime] = useState('10:00');
  const [formSubject, setFormSubject] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formCategory, setFormCategory] = useState<TaskCategory>('study');
  const [formNotes, setFormNotes] = useState('');
  const [formIsPrivate, setFormIsPrivate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  // Delete candidate
  const [deleteCandidate, setDeleteCandidate] = useState<TimetableEntry | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Compute the 7 calendar days of the currently navigated week (for week grid)
  const weekDays = useMemo(() => {
    return getWeekDates(currentDate);
  }, [currentDate]);

  // Full 12-Month Year Timeline: Starts from Jan 1st of the current year through Dec 31st (all 12 months)
  const currentYear = currentDate.getFullYear();
  const timelineDays = useMemo(() => {
    const days: {
      day: DayOfWeek;
      dateStr: string;
      displayDate: string;
      dayNumber: number;
      monthIndex: number;
      monthShort: string;
      monthName: string;
      year: number;
      isToday: boolean;
      isFirstOfMonth: boolean;
      dateObj: Date;
    }[] = [];

    const todayStr = formatDateKey(new Date());
    const cursor = new Date(currentYear, 0, 1);
    cursor.setHours(0, 0, 0, 0);

    // Populate every single day of the 12 months of the year
    while (cursor.getFullYear() === currentYear) {
      const d = new Date(cursor);
      const dateStr = formatDateKey(d);
      const dayOfWeek = DAYS_OF_WEEK[(d.getDay() + 6) % 7];
      days.push({
        day: dayOfWeek,
        dateStr,
        displayDate: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        dayNumber: d.getDate(),
        monthIndex: d.getMonth(),
        monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
        monthName: d.toLocaleDateString(undefined, { month: 'long' }),
        year: currentYear,
        isToday: dateStr === todayStr,
        isFirstOfMonth: d.getDate() === 1,
        dateObj: d
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  }, [currentYear]);

  const activeDayInfo = useMemo(() => {
    const target = timelineDays.find((d) => d.dateStr === selectedDateStr);
    if (target) return target;
    const d = parseDateKey(selectedDateStr);
    const dayOfWeek = DAYS_OF_WEEK[(d.getDay() + 6) % 7];
    return {
      day: dayOfWeek,
      dateStr: selectedDateStr,
      displayDate: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      dayNumber: d.getDate(),
      monthIndex: d.getMonth(),
      monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
      monthName: d.toLocaleDateString(undefined, { month: 'long' }),
      year: d.getFullYear(),
      isToday: selectedDateStr === formatDateKey(new Date()),
      isFirstOfMonth: d.getDate() === 1,
      dateObj: d
    };
  }, [selectedDateStr, timelineDays]);

  const scrollToDate = (dateStr: string) => {
    if (!daysRibbonRef.current) return;
    const el = document.getElementById(`day-pill-${dateStr}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const scrollRibbon = (amount: number) => {
    if (daysRibbonRef.current) {
      daysRibbonRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  const handleJumpToMonth = (monthIndex: number) => {
    const mStr = String(monthIndex + 1).padStart(2, '0');
    const targetDateStr = `${currentYear}-${mStr}-01`;
    const targetD = new Date(currentYear, monthIndex, 1);
    setSelectedDateStr(targetDateStr);
    setCurrentDate(targetD);
    scrollToDate(targetDateStr);
  };

  // Center on current selected day on initial load
  const initialCenteredRef = useRef(false);
  useEffect(() => {
    if (!initialCenteredRef.current) {
      initialCenteredRef.current = true;
      const timer = setTimeout(() => {
        scrollToDate(selectedDateStr);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [selectedDateStr]);

  // Load and subscribe to user's timetable
  useEffect(() => {
    if (!user) return;

    let unsub: (() => void) | null = null;

    getOrCreateUserTimetable(user.uid)
      .then((initial) => {
        setTimetable(initial);
        setLoading(false);
        unsub = subscribeToUserTimetable(user.uid, (updated) => {
          if (updated) setTimetable(updated);
        });
      })
      .catch((err) => {
        console.error('Failed to load user timetable:', err);
        setLoading(false);
      });

    return () => {
      if (unsub) unsub();
    };
  }, [user]);

  // Load user's accepted friendships
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToFriendships(user.uid, (list) => {
      const accepted = list.filter((f) => f.status === 'accepted');
      setAcceptedFriendships(accepted);
    });
    return () => unsub();
  }, [user]);

  // Auto-dismiss notification toast
  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => setNotification(null), 3500);
    return () => clearTimeout(t);
  }, [notification]);

  // Fetch friend timetables when selected for comparison
  useEffect(() => {
    if (selectedFriendIds.length === 0) {
      setFriendTimetables({});
      return;
    }

    setLoadingFriends(true);
    const fetchPromises = selectedFriendIds.map(async (friendId) => {
      try {
        const friendSchedule = await getFriendTimetable(friendId);
        return { friendId, schedule: friendSchedule };
      } catch (err) {
        console.warn(`Could not load timetable for friend ${friendId}:`, err);
        return { friendId, schedule: null };
      }
    });

    Promise.all(fetchPromises).then((results) => {
      const map: Record<string, UserTimetable | null> = {};
      results.forEach((r) => {
        map[r.friendId] = r.schedule;
      });
      setFriendTimetables(map);
      setLoadingFriends(false);
    });
  }, [selectedFriendIds]);

  // Entries matching active day & date
  const activeDayEntries = useMemo(() => {
    if (!timetable?.entries) return [];
    return timetable.entries
      .filter((e) =>
        matchesEntryForDate(e, activeDayInfo.day, activeDayInfo.dateStr)
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [timetable, activeDayInfo]);

  // Detect overlapping entries on active day
  const overlappingIds = useMemo(() => {
    if (!timetable?.entries) return new Set<string>();
    return findOverlappingEntryIds(
      timetable.entries,
      activeDayInfo.day,
      activeDayInfo.dateStr
    );
  }, [timetable, activeDayInfo]);

  // Accepted friends details
  const friendOptions = useMemo(() => {
    if (!user) return [];
    return acceptedFriendships.map((f) => {
      const friend =
        f.requesterId === user.uid ? f.addresseeSnapshot : f.requesterSnapshot;
      return {
        uid: friend.uid,
        displayName: friend.displayName,
        username: friend.username,
        photoURL: friend.photoURL
      };
    });
  }, [acceptedFriendships, user]);

  // Common free slots for comparison on the active date
  const commonFreeSlots: FreeTimeSlot[] = useMemo(() => {
    if (!userProfile || selectedFriendIds.length === 0) return [];

    const schedulesList = [
      {
        userId: userProfile.uid,
        displayName: userProfile.displayName,
        entries: timetable?.entries || []
      }
    ];

    selectedFriendIds.forEach((fId) => {
      const friendData = friendOptions.find((fo) => fo.uid === fId);
      const friendSchedule = friendTimetables[fId];
      if (friendData && friendSchedule) {
        schedulesList.push({
          userId: fId,
          displayName: friendData.displayName,
          entries: friendSchedule.entries || []
        });
      }
    });

    return calculateCommonFreeSlots(
      schedulesList,
      activeDayInfo.day,
      activeDayInfo.dateStr,
      '08:00',
      '20:00'
    );
  }, [userProfile, timetable, selectedFriendIds, friendOptions, friendTimetables, activeDayInfo]);

  // Navigation handlers
  const handlePrevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d);
    const dateStr = formatDateKey(d);
    setSelectedDateStr(dateStr);
    scrollToDate(dateStr);
  };

  const handleNextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d);
    const dateStr = formatDateKey(d);
    setSelectedDateStr(dateStr);
    scrollToDate(dateStr);
  };

  const handleGoToday = () => {
    const today = new Date();
    setCurrentDate(today);
    const todayStr = formatDateKey(today);
    setSelectedDateStr(todayStr);
    scrollToDate(todayStr);
  };

  const handleJumpDate = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      const [y, m, d] = e.target.value.split('-').map(Number);
      const newD = new Date(y, m - 1, d);
      setCurrentDate(newD);
      setSelectedDateStr(e.target.value);
      scrollToDate(e.target.value);
    }
  };

  // Visibility toggle
  const handleToggleVisibility = async () => {
    if (!user || !timetable) return;
    const nextVis: TimetableVisibility =
      timetable.visibility === 'friends' ? 'private' : 'friends';
    try {
      await updateTimetableVisibility(user.uid, nextVis);
      setNotification({
        type: 'success',
        message:
          nextVis === 'friends'
            ? 'Visibility set to Friends: Confirmed friends can now view your timetable.'
            : 'Visibility set to Private: Only you can view your schedule.'
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to update visibility.'
      });
    }
  };

  // Open modal with pre-fills
  const openAddModal = (day?: DayOfWeek, dateStr?: string, defaultStart?: string) => {
    setEditingEntryId(null);
    setFormDay(day || activeDayInfo.day);
    setFormDate(dateStr || activeDayInfo.dateStr);
    setFormIsRecurring(false); // default to specific date task for annual planning
    const start = defaultStart || '09:00';
    setFormStartTime(start);
    // Default +1 hour end time
    const [h, m] = start.split(':').map(Number);
    const endH = Math.min(23, h + 1);
    setFormEndTime(`${String(endH).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    setFormSubject('');
    setFormLocation('');
    setFormCategory('study');
    setFormNotes('');
    setFormIsPrivate(false);
    setFormError(null);
    setIsEntryModalOpen(true);
  };

  const openEditModal = (entry: TimetableEntry) => {
    setEditingEntryId(entry.id);
    setFormDay(entry.dayOfWeek);
    setFormDate(entry.date || activeDayInfo.dateStr);
    setFormIsRecurring(!!entry.isRecurring || !entry.date);
    setFormStartTime(entry.startTime);
    setFormEndTime(entry.endTime);
    setFormSubject(entry.subject);
    setFormLocation(entry.location || '');
    setFormCategory(entry.category || 'study');
    setFormNotes(entry.notes || '');
    setFormIsPrivate(!!entry.isPrivate);
    setFormError(null);
    setIsEntryModalOpen(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !timetable) return;

    if (!formSubject.trim()) {
      setFormError('Task or subject name is required.');
      return;
    }

    setSavingEntry(true);
    setFormError(null);

    const payload: Omit<TimetableEntry, 'id'> = {
      dayOfWeek: formDay,
      startTime: formStartTime,
      endTime: formEndTime,
      subject: formSubject,
      location: formLocation,
      date: formIsRecurring ? undefined : formDate,
      isRecurring: formIsRecurring,
      category: formCategory,
      notes: formNotes,
      isPrivate: formIsPrivate
    };

    try {
      if (editingEntryId) {
        await updateTimetableEntry(user.uid, timetable.entries, editingEntryId, payload);
        setNotification({
          type: 'success',
          message: 'Task updated successfully.'
        });
      } else {
        await addTimetableEntry(user.uid, timetable.entries, payload);
        setNotification({
          type: 'success',
          message: `Added task for ${formIsRecurring ? `every ${formDay}` : formDate}.`
        });
      }
      setIsEntryModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save task.');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleToggleTask = async (entryId: string) => {
    if (!user || !timetable) return;
    try {
      await toggleTaskCompletion(user.uid, timetable.entries, entryId);
    } catch (err: any) {
      console.error('Failed to toggle task:', err);
    }
  };

  const executeDeleteEntry = async () => {
    if (!user || !timetable || !deleteCandidate) return;
    try {
      await deleteTimetableEntry(user.uid, timetable.entries, deleteCandidate.id);
      setNotification({
        type: 'success',
        message: 'Task removed from timetable.'
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to delete task.'
      });
    } finally {
      setDeleteCandidate(null);
    }
  };

  // Helper to adjust duration quickly in the form
  const setDurationMinutes = (minutes: number) => {
    const startMin = timeToMinutes(formStartTime);
    const endMin = Math.min(23 * 60 + 59, startMin + minutes);
    const h = Math.floor(endMin / 60);
    const m = endMin % 60;
    setFormEndTime(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  };

  const toggleFriendSelection = (friendId: string) => {
    if (selectedFriendIds.includes(friendId)) {
      setSelectedFriendIds(selectedFriendIds.filter((id) => id !== friendId));
    } else {
      setSelectedFriendIds([...selectedFriendIds, friendId]);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Switch at the Top of the Timetable Page */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-3 sm:p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            {timetableMode === 'manual' ? (
              <Calendar className="w-5 h-5" />
            ) : (
              <Sparkles className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-stone-900 dark:text-stone-100 uppercase tracking-wider">
                Mode:
              </span>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {timetableMode === 'manual' ? 'Manual Timetable' : 'Picture Mode (AI Vision OCR)'}
              </span>
            </div>
            <p className="text-[11px] text-stone-500">
              {timetableMode === 'manual'
                ? 'Standard manual scheduling, hourly day slots, and week grid.'
                : 'Upload or take photos of your timetable to automatically populate your schedule with Groq Vision.'}
            </p>
          </div>
        </div>

        {/* Mode Toggle Buttons */}
        <div className="flex items-center p-1 rounded-xl bg-stone-100 dark:bg-stone-800 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleModeChange('manual')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              timetableMode === 'manual'
                ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Manual mode</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('picture')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              timetableMode === 'picture'
                ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Picture mode</span>
          </button>
        </div>
      </div>

      {/* Picture Mode vs Manual Mode */}
      {timetableMode === 'picture' ? (
        <PictureModeTimetable
          currentEntries={timetable?.entries || []}
          onSaved={(msg) => {
            setNotification({ type: 'success', message: msg });
          }}
          onSwitchToManual={() => handleModeChange('manual')}
        />
      ) : (
        <>
          {/* Top Annual Header with Week Navigation & Quick Actions */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <CalendarDays className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <span>Weekly & Annual Schedule</span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-mono">
                    {weekDays[0].year}
                  </span>
                </h1>
                <p className="text-xs sm:text-sm text-stone-500">
                  Plan ahead across the entire year. Dates and standard time slots are synchronized automatically.
                </p>
              </div>
            </div>
          </div>

          {/* Visibility and Task Add Button */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleVisibility}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                timetable?.visibility === 'friends'
                  ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                  : 'border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
              title="Click to toggle between Friends and Private visibility"
            >
              {timetable?.visibility === 'friends' ? (
                <>
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Visibility: Friends</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-stone-500" />
                  <span>Visibility: Private</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>
          </div>
        </div>

        {/* Annual Week Navigator & Date Picker Ribbon */}
        <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Week Paging buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevWeek}
              className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNextWeek}
              className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 pl-2 flex items-center">
              <span
                key={activeDayInfo.dateStr}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-stone-900 dark:text-stone-100 shadow-xs transition-all duration-150"
              >
                <span className="text-emerald-600 dark:text-emerald-400 font-extrabold uppercase tracking-wide text-xs">
                  {activeDayInfo.day}
                </span>
                <span className="text-stone-300 dark:text-stone-600 font-normal">•</span>
                <span className="font-bold text-stone-900 dark:text-stone-100">
                  {activeDayInfo.displayDate}, {activeDayInfo.year}
                </span>
                {activeDayInfo.isToday && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500 text-white font-extrabold uppercase tracking-wider shadow-2xs">
                    Today
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Jump to specific date in the year & View Mode Switcher */}
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-stone-500 font-medium">
              <span>Jump to Date:</span>
              <input
                type="date"
                value={formatDateKey(currentDate)}
                onChange={handleJumpDate}
                className="px-2.5 py-1 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-emerald-500/40"
              />
            </label>

            <div className="flex items-center p-0.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('day-timeline')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                  viewMode === 'day-timeline'
                    ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Day Slots</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week-grid')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                  viewMode === 'week-grid'
                    ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Week Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compare')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                  viewMode === 'compare'
                    ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Compare</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Notification Toast */}
      {notification && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm p-4 rounded-xl text-xs font-semibold flex items-center justify-between shadow-xl transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/90 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/90 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="p-1 hover:opacity-75 transition ml-2 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Days of the Year Ribbon: Full 12 Months (Jan 1 to Dec 31) with Month Quick-Jump & Month Separators */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-3.5 shadow-xs space-y-3">
        {/* Panel Toolbar with Year Context, Navigation & 12 Month Indicators */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-1 text-xs">
          <div className="flex items-center flex-wrap gap-2">
            <span className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Full Year {currentYear}</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold">
              12 Months (Jan 1 – Dec 31)
            </span>
            <span className="text-[11px] text-stone-400 hidden lg:inline">
              • Viewing {activeDayInfo.monthName} {currentYear}
            </span>
          </div>

          <div className="flex items-center gap-1.5 self-end md:self-auto">
            <button
              type="button"
              onClick={() => {
                const todayStr = formatDateKey(new Date());
                setSelectedDateStr(todayStr);
                setCurrentDate(new Date());
                scrollToDate(todayStr);
              }}
              className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-[11px] font-semibold text-stone-700 dark:text-stone-300 transition flex items-center gap-1"
            >
              <span>Today</span>
            </button>

            <button
              type="button"
              onClick={() => scrollRibbon(-320)}
              className="p-1 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition"
              title="Scroll Days Left"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => scrollRibbon(320)}
              className="p-1 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition"
              title="Scroll Days Right"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 12 Months Quick Jump Strip */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 pt-0.5 scrollbar-thin scrollbar-thumb-stone-200 dark:scrollbar-thumb-stone-800">
          {[
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
          ].map((mName, mIdx) => {
            const isCurrentActiveMonth = activeDayInfo.monthIndex === mIdx;
            return (
              <button
                key={mName}
                type="button"
                onClick={() => handleJumpToMonth(mIdx)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  isCurrentActiveMonth
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={`Jump to ${mName} 1, ${currentYear}`}
              >
                {mName}
              </button>
            );
          })}
        </div>

        {/* Horizontally Scrollable 12 Months Days Container (Starts Jan 1) */}
        <div
          ref={daysRibbonRef}
          className="flex items-center gap-2 overflow-x-auto scroll-smooth py-1.5 px-0.5 scrollbar-thin scrollbar-thumb-stone-300 dark:scrollbar-thumb-stone-700"
        >
          {timelineDays.map((dayInfo) => {
            const isSelected = selectedDateStr === dayInfo.dateStr;
            const entriesCount =
              timetable?.entries?.filter((e) =>
                matchesEntryForDate(e, dayInfo.day, dayInfo.dateStr)
              ).length || 0;

            return (
              <React.Fragment key={dayInfo.dateStr}>
                {/* Month Separator Badge for the Start of Each Month */}
                {dayInfo.isFirstOfMonth && (
                  <div className="shrink-0 flex items-center pr-1 pl-0.5">
                    <span className="px-2.5 py-1.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-[10px] font-black uppercase tracking-wider shadow-xs flex items-center gap-1 select-none">
                      <Sparkles className="w-3 h-3 text-emerald-400 dark:text-emerald-600" />
                      <span>{dayInfo.monthShort}</span>
                    </span>
                  </div>
                )}

                <button
                  id={`day-pill-${dayInfo.dateStr}`}
                  type="button"
                  onClick={() => {
                    setSelectedDateStr(dayInfo.dateStr);
                    setCurrentDate(dayInfo.dateObj);
                  }}
                  className={`shrink-0 w-20 sm:w-24 flex flex-col items-center justify-center py-2.5 px-2 rounded-xl text-xs font-semibold transition relative cursor-pointer select-none ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-500/50 scale-[1.03]'
                      : dayInfo.isToday
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-2 border-emerald-500 dark:border-emerald-500 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100'
                      : 'bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/80 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700'
                  }`}
                >
                  {dayInfo.isToday && !isSelected && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-stone-900 animate-pulse" />
                  )}

                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider opacity-80">
                    <span>{dayInfo.day.slice(0, 3)}</span>
                    <span>•</span>
                    <span>{dayInfo.monthShort}</span>
                  </div>

                  <span className="text-lg font-black my-0.5 leading-none">
                    {dayInfo.dayNumber}
                  </span>

                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono mt-0.5 ${
                      isSelected
                        ? 'bg-emerald-700/80 text-white'
                        : entriesCount > 0
                        ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 font-bold'
                        : 'bg-stone-200/80 dark:bg-stone-700 text-stone-500'
                    }`}
                  >
                    {entriesCount} {entriesCount === 1 ? 'task' : 'tasks'}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* VIEW 1: DAY TIMELINE WITH STANDARD TIME SLOTS (07:00 to 22:00) */}
      {viewMode === 'day-timeline' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800 gap-2">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <span>{activeDayInfo.day}, {activeDayInfo.displayDate}, {activeDayInfo.year}</span>
                {activeDayInfo.isToday && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold">
                    TODAY
                  </span>
                )}
              </h2>
              <p className="text-xs text-stone-500">
                Hourly standard schedule. Click &ldquo;+ Add Task&rdquo; on any time slot to schedule tasks at your will.
              </p>
            </div>

            {overlappingIds.size > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4" />
                <span>Overlapping activities on this day</span>
              </span>
            )}
          </div>

          {/* Standard Hourly Slots Grid */}
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {STANDARD_HOURS.map((hourStr, idx) => {
              const nextHourStr =
                idx < STANDARD_HOURS.length - 1
                  ? STANDARD_HOURS[idx + 1]
                  : '22:00';
              const hourStartMin = timeToMinutes(hourStr);
              const hourEndMin = timeToMinutes(nextHourStr);

              // Find entries that start in or cover this hour
              const matchingEntries = activeDayEntries.filter((e) => {
                const s = timeToMinutes(e.startTime);
                return s >= hourStartMin && s < hourEndMin;
              });

              return (
                <div
                  key={hourStr}
                  className="py-1.5 sm:py-2 flex flex-col md:flex-row md:items-center gap-2 hover:bg-stone-50/70 dark:hover:bg-stone-800/40 rounded-xl px-2 transition group"
                >
                  {/* Time label column */}
                  <div className="w-20 shrink-0 flex items-center gap-1.5 text-xs font-bold font-mono text-stone-500">
                    <Clock className="w-3.5 h-3.5 text-stone-400" />
                    <span>{formatTimeDisplay(hourStr)}</span>
                  </div>

                  {/* Tasks or Add Task Button */}
                  <div className="flex-1 min-w-0 space-y-2">
                    {matchingEntries.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {matchingEntries.map((entry) => {
                          const categoryConfig =
                            CATEGORIES.find((c) => c.value === entry.category) ||
                            CATEGORIES[0];
                          const isConflict = overlappingIds.has(entry.id);

                          return (
                            <div
                              key={entry.id}
                              className={`p-3 rounded-xl border transition shadow-xs flex items-start justify-between gap-3 ${
                                isConflict
                                  ? 'border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-950/20'
                                  : `${categoryConfig.borderClass} ${categoryConfig.bgClass}`
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                {/* Completion Checkbox */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleTask(entry.id)}
                                  className="mt-0.5 text-stone-400 hover:text-emerald-600 transition"
                                  title={entry.completed ? 'Mark uncompleted' : 'Mark completed'}
                                >
                                  {entry.completed ? (
                                    <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Square className="w-4 h-4" />
                                  )}
                                </button>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`text-[11px] font-bold font-mono ${
                                        entry.completed ? 'line-through opacity-60' : 'text-stone-900 dark:text-stone-100'
                                      }`}
                                    >
                                      {formatTimeDisplay(entry.startTime)} – {formatTimeDisplay(entry.endTime)}
                                    </span>
                                    {entry.isRecurring && (
                                      <span
                                        title="Repeats weekly"
                                        className="px-1.5 py-0.2 rounded bg-stone-200 dark:bg-stone-800 text-[9px] font-bold text-stone-600 dark:text-stone-400 flex items-center gap-0.5"
                                      >
                                        <Repeat className="w-2.5 h-2.5" />
                                        <span>Weekly</span>
                                      </span>
                                    )}
                                    {entry.isPrivate && (
                                      <span title="Private slot">
                                        <Lock className="w-3 h-3 text-stone-400" />
                                      </span>
                                    )}
                                  </div>

                                  <h4
                                    className={`text-xs font-bold mt-0.5 truncate ${
                                      entry.completed
                                        ? 'line-through text-stone-400'
                                        : 'text-stone-900 dark:text-stone-100'
                                    }`}
                                  >
                                    {entry.subject}
                                  </h4>

                                  {entry.location && (
                                    <p className="text-[11px] text-stone-500 flex items-center gap-1 mt-0.5 truncate">
                                      <MapPin className="w-3 h-3" />
                                      <span>{entry.location}</span>
                                    </p>
                                  )}

                                  {entry.notes && (
                                    <p className="text-[11px] text-stone-500 mt-1 italic line-clamp-1">
                                      {entry.notes}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Action buttons */}
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(entry)}
                                  className="p-1 text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 rounded-lg"
                                  title="Edit task"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteCandidate(entry)}
                                  className="p-1 text-stone-400 hover:text-red-600 rounded-lg"
                                  title="Delete task"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() =>
                            openAddModal(
                              activeDayInfo.day,
                              activeDayInfo.dateStr,
                              hourStr
                            )
                          }
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-dashed border-stone-300 dark:border-stone-700 hover:border-emerald-500 text-stone-400 hover:text-emerald-600 text-[11px] font-medium transition group-hover:border-emerald-500/70"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Task at {formatTimeDisplay(hourStr)}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: WEEK GRID OVERVIEW (All 7 Days Side by Side) */}
      {viewMode === 'week-grid' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3 overflow-x-auto">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Week at a Glance ({weekDays[0].displayDate} – {weekDays[6].displayDate})
              </h2>
              <p className="text-xs text-stone-500">
                Quick weekly overview. Click on any day card to view tasks or add a new task.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-7 gap-3 min-w-[700px]">
            {weekDays.map((dayInfo) => {
              const dayTasks = (timetable?.entries || [])
                .filter((e) =>
                  matchesEntryForDate(e, dayInfo.day, dayInfo.dateStr)
                )
                .sort((a, b) => a.startTime.localeCompare(b.startTime));

              return (
                <div
                  key={dayInfo.dateStr}
                  onClick={() => {
                    setSelectedDateStr(dayInfo.dateStr);
                    const [y, m, d] = dayInfo.dateStr.split('-').map(Number);
                    setCurrentDate(new Date(y, m - 1, d));
                  }}
                  className={`border rounded-2xl p-3 flex flex-col justify-between space-y-3 min-h-[220px] cursor-pointer transition select-none ${
                    selectedDateStr === dayInfo.dateStr
                      ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/30'
                      : dayInfo.isToday
                      ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/20 dark:bg-emerald-950/10 hover:border-emerald-500'
                      : 'border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-850/40 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-stone-200 dark:border-stone-700">
                      <div>
                        <p className="text-[11px] font-bold text-stone-800 dark:text-stone-200">
                          {dayInfo.day.slice(0, 3)}
                        </p>
                        <p className="text-xs text-stone-500 font-mono">
                          {dayInfo.displayDate}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openAddModal(dayInfo.day, dayInfo.dateStr, '09:00')
                        }
                        className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg"
                        title="Add task for this day"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {dayTasks.length === 0 ? (
                      <p className="text-[11px] text-stone-400 italic py-6 text-center">
                        No tasks
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {dayTasks.map((task) => (
                          <div
                            key={task.id}
                            onClick={() => openEditModal(task)}
                            className={`p-2 rounded-lg border text-[11px] cursor-pointer hover:shadow-xs transition ${
                              task.completed
                                ? 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 opacity-60'
                                : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700'
                            }`}
                          >
                            <p className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-[10px]">
                              {formatTimeDisplay(task.startTime)}
                            </p>
                            <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {task.subject}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openAddModal(dayInfo.day, dayInfo.dateStr, '10:00')
                    }
                    className="w-full py-1.5 text-[11px] font-semibold text-stone-500 hover:text-emerald-600 hover:bg-white dark:hover:bg-stone-800 rounded-lg border border-dashed border-stone-200 dark:border-stone-700 transition"
                  >
                    + Add Task
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 3: MULTI-USER SIDE-BY-SIDE COMPARISON */}
      {viewMode === 'compare' && (
        <div className="space-y-6">
          {/* Friend Selection Panel */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Compare Availability on {activeDayInfo.day}, {activeDayInfo.displayDate}</span>
                </h3>
                <p className="text-xs text-stone-500">
                  Select friends to check mutual free slots and compare standard timetables side by side.
                </p>
              </div>
              <span className="text-xs font-bold text-stone-400">
                {selectedFriendIds.length} selected
              </span>
            </div>

            {friendOptions.length === 0 ? (
              <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/60 text-xs text-stone-500 text-center">
                You have not added any confirmed friends yet. Go to the <strong>Friends Zone</strong> to connect with friends first!
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {friendOptions.map((fr) => {
                  const isSelected = selectedFriendIds.includes(fr.uid);
                  return (
                    <button
                      key={fr.uid}
                      type="button"
                      onClick={() => toggleFriendSelection(fr.uid)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 shadow-xs'
                          : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {fr.photoURL ? (
                        <img
                          src={fr.photoURL}
                          alt={fr.displayName}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center">
                          {fr.displayName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span>{fr.displayName}</span>
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <span className="text-[10px] text-stone-400">@{fr.username}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Highlighted Common Free Time Slots Banner */}
          {selectedFriendIds.length > 0 && (
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl p-5 shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-emerald-300" />
                  <h3 className="text-sm font-bold tracking-tight">
                    Mutual Free Time Slots on {activeDayInfo.day}, {activeDayInfo.displayDate} (08:00 – 20:00 Window)
                  </h3>
                </div>
                <span className="text-xs text-stone-200 font-mono">
                  {commonFreeSlots.length} available {commonFreeSlots.length === 1 ? 'window' : 'windows'}
                </span>
              </div>

              {commonFreeSlots.length === 0 ? (
                <p className="text-xs text-stone-200 italic">
                  No mutual free slots found between 08:00 and 20:00 on {activeDayInfo.day}.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                  {commonFreeSlots.map((slot, idx) => {
                    const hours = Math.floor(slot.durationMinutes / 60);
                    const mins = slot.durationMinutes % 60;
                    const durationStr =
                      hours > 0 ? `${hours}h ${mins > 0 ? `${mins}m` : ''}` : `${mins}m`;

                    return (
                      <div
                        key={idx}
                        className="bg-white/15 backdrop-blur-md border border-white/20 rounded-xl p-3 space-y-1 shadow-xs"
                      >
                        <div className="flex items-center justify-between text-xs font-black">
                          <span>
                            {formatTimeDisplay(slot.startTime)} – {formatTimeDisplay(slot.endTime)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-400/30 text-white text-[10px] font-mono">
                            {durationStr}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-200">
                          All selected friends are free during this window!
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Side-by-Side Comparison Columns */}
          {selectedFriendIds.length === 0 ? (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-12 text-center text-stone-400 text-xs space-y-2">
              <Users className="w-8 h-8 mx-auto text-stone-300 dark:text-stone-700" />
              <p className="font-semibold text-stone-700 dark:text-stone-300">
                Choose friends from the panel above to view side-by-side comparison
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Column 1: Current User */}
              <div className="bg-white dark:bg-stone-900 border-2 border-emerald-500/40 rounded-2xl p-4 shadow-xs space-y-3">
                <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100 dark:border-stone-800">
                  {userProfile?.photoURL ? (
                    <img
                      src={userProfile.photoURL}
                      alt={userProfile.displayName}
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-emerald-500/30"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                      {userProfile?.displayName ? userProfile.displayName.charAt(0).toUpperCase() : 'U'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h4 className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 truncate">
                      {userProfile?.displayName} (You)
                    </h4>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                      {timetable?.visibility === 'friends' ? 'Public to Friends' : 'Private'}
                    </span>
                  </div>
                </div>

                {activeDayEntries.length === 0 ? (
                  <p className="text-xs text-stone-400 italic py-6 text-center">
                    No entries for {activeDayInfo.day}, {activeDayInfo.displayDate}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeDayEntries.map((e) => (
                      <div
                        key={e.id}
                        className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/60 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold font-mono text-emerald-600 dark:text-emerald-400">
                          <span>
                            {formatTimeDisplay(e.startTime)} – {formatTimeDisplay(e.endTime)}
                          </span>
                        </div>
                        <p className="font-semibold text-stone-900 dark:text-stone-100">
                          {e.subject}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Columns for Selected Friends */}
              {selectedFriendIds.map((fId) => {
                const friendData = friendOptions.find((fo) => fo.uid === fId);
                const friendSchedule = friendTimetables[fId];
                const friendDayEntries =
                  friendSchedule?.entries
                    ?.filter((e) =>
                      matchesEntryForDate(e, activeDayInfo.day, activeDayInfo.dateStr)
                    )
                    .sort((a, b) => a.startTime.localeCompare(b.startTime)) || [];

                return (
                  <div
                    key={fId}
                    className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs space-y-3"
                  >
                    <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100 dark:border-stone-800">
                      {friendData?.photoURL ? (
                        <img
                          src={friendData.photoURL}
                          alt={friendData.displayName}
                          className="w-8 h-8 rounded-full object-cover ring-2 ring-stone-200 dark:ring-stone-700"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-stone-400 dark:bg-stone-700 text-white font-bold text-xs flex items-center justify-center">
                          {friendData?.displayName ? friendData.displayName.charAt(0).toUpperCase() : 'F'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 truncate">
                          {friendData?.displayName}
                        </h4>
                        <span className="text-[10px] text-stone-400 font-mono">
                          @{friendData?.username}
                        </span>
                      </div>
                    </div>

                    {loadingFriends ? (
                      <div className="flex items-center justify-center py-8 text-stone-400 text-xs">
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        <span>Fetching timetable...</span>
                      </div>
                    ) : friendSchedule === null ? (
                      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-center space-y-1 text-xs">
                        <Lock className="w-4 h-4 text-amber-600 mx-auto" />
                        <p className="font-semibold text-amber-800 dark:text-amber-300">
                          Timetable is Private
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {friendData?.displayName} has not enabled friends-only visibility for their schedule.
                        </p>
                      </div>
                    ) : friendDayEntries.length === 0 ? (
                      <p className="text-xs text-stone-400 italic py-6 text-center">
                        Free all day (no tasks scheduled).
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {friendDayEntries.map((e) => (
                          <div
                            key={e.id}
                            className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/60 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px] font-bold font-mono text-stone-700 dark:text-stone-300">
                              <span>
                                {formatTimeDisplay(e.startTime)} – {formatTimeDisplay(e.endTime)}
                              </span>
                            </div>
                            <p className="font-semibold text-stone-900 dark:text-stone-100">
                              {e.isPrivate ? 'Busy (Private task)' : e.subject}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADD / EDIT TASK WITH FULL YEAR PLANNING & CUSTOM TIME SLOTS */}
      {isEntryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {editingEntryId ? 'Edit Schedule Task' : 'Add Schedule Task'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEntry} className="space-y-4 text-xs">
              {/* Task/Subject Title */}
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Task or Activity Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Distributed Systems Lecture, Gym Session, Project Presentation"
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-emerald-500/40 text-sm"
                />
              </div>

              {/* Annual Planning: Specific Date vs Weekly Recurring */}
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-700 dark:text-stone-300">
                    Schedule Type
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormIsRecurring(false)}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${
                        !formIsRecurring
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Specific Date
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormIsRecurring(true)}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${
                        formIsRecurring
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Repeats Weekly
                    </button>
                  </div>
                </div>

                {!formIsRecurring ? (
                  <div className="space-y-1 pt-1">
                    <label className="text-stone-500 block">
                      Target Date in the Year
                    </label>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => {
                        setFormDate(e.target.value);
                        if (e.target.value) {
                          const [y, m, d] = e.target.value.split('-').map(Number);
                          const dt = new Date(y, m - 1, d);
                          const idx = dt.getDay();
                          const dayMap: DayOfWeek[] = [
                            'Sunday',
                            'Monday',
                            'Tuesday',
                            'Wednesday',
                            'Thursday',
                            'Friday',
                            'Saturday'
                          ];
                          setFormDay(dayMap[idx]);
                        }
                      }}
                      required
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                ) : (
                  <div className="space-y-1 pt-1">
                    <label className="text-stone-500 block">
                      Day of the Week
                    </label>
                    <select
                      value={formDay}
                      onChange={(e) => setFormDay(e.target.value as DayOfWeek)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                    >
                      {DAYS_OF_WEEK.map((d) => (
                        <option key={d} value={d}>
                          Every {d}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Standard Time Intervals & Quick Duration Customization */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-stone-700 dark:text-stone-300">
                    Standard Time Slot
                  </label>
                  {/* Quick duration presets according to user's will */}
                  <div className="flex items-center gap-1 text-[10px]">
                    <span className="text-stone-400">Duration:</span>
                    <button
                      type="button"
                      onClick={() => setDurationMinutes(30)}
                      className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-600 dark:text-stone-300 font-bold"
                    >
                      30m
                    </button>
                    <button
                      type="button"
                      onClick={() => setDurationMinutes(45)}
                      className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-600 dark:text-stone-300 font-bold"
                    >
                      45m
                    </button>
                    <button
                      type="button"
                      onClick={() => setDurationMinutes(60)}
                      className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-600 dark:text-stone-300 font-bold"
                    >
                      1h
                    </button>
                    <button
                      type="button"
                      onClick={() => setDurationMinutes(90)}
                      className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-600 dark:text-stone-300 font-bold"
                    >
                      1.5h
                    </button>
                    <button
                      type="button"
                      onClick={() => setDurationMinutes(120)}
                      className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-600 dark:text-stone-300 font-bold"
                    >
                      2h
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-stone-500 block">Start Time</label>
                    <input
                      type="time"
                      value={formStartTime}
                      onChange={(e) => setFormStartTime(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-sm font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-stone-500 block">End Time</label>
                    <input
                      type="time"
                      value={formEndTime}
                      onChange={(e) => setFormEndTime(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Category / Color Tag */}
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Category Tag
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setFormCategory(cat.value)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                        formCategory === cat.value
                          ? `${cat.bgClass} ${cat.borderClass} ${cat.colorClass} ring-2 ring-emerald-500/30`
                          : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Location */}
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Location (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Science Block 102, Online Zoom link, Library"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  maxLength={100}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>

              {/* Optional Notes */}
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Task Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Additional reminders or agenda..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  maxLength={200}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>

              {/* Privacy flag */}
              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formIsPrivate}
                  onChange={(e) => setFormIsPrivate(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-stone-600 dark:text-stone-400">
                  Mark as private (Friends see &ldquo;Busy&rdquo; without details)
                </span>
              </label>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsEntryModalOpen(false)}
                  disabled={savingEntry}
                  className="px-4 py-2 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEntry}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs transition flex items-center gap-1.5"
                >
                  {savingEntry ? 'Saving...' : editingEntryId ? 'Update Task' : 'Add Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE CONFIRMATION */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Delete Task?
                </h3>
                <p className="text-xs text-stone-500">
                  {deleteCandidate.date || deleteCandidate.dayOfWeek}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              Are you sure you want to delete <strong className="text-stone-900 dark:text-stone-100">&ldquo;{deleteCandidate.subject}&rdquo;</strong> ({formatTimeDisplay(deleteCandidate.startTime)} – {formatTimeDisplay(deleteCandidate.endTime)})?
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeleteEntry}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition shadow-xs"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
