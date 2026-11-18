import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Filter,
  Search,
  Calendar as CalendarIcon,
  Clock,
  Sparkles,
  Plane,
  Briefcase,
  User,
  CheckSquare,
  Moon,
  Sun,
  Flag,
  Globe
} from 'lucide-react';
import { CalendarEvent, CalendarType } from '../types';
import { getHijriDate, getIndianDate } from '../../server/calendar-engine';

interface CalendarViewProps {
  events: CalendarEvent[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onAddEvent: (date?: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  hijriOffset?: number;
  hijriMethod?: string;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  selectedDate,
  onSelectDate,
  onAddEvent,
  onEditEvent,
  onDeleteEvent,
  hijriOffset = 0,
  hijriMethod = 'umm_al_qura'
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'agenda'>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCalendarTypes, setSelectedCalendarTypes] = useState<Record<string, boolean>>({
    gregorian: true,
    indian_festival: true,
    indian_holiday: true,
    islamic_hijri: true,
    international: true,
    personal: true,
    work: true,
    travel: true
  });

  const [activeDateObj, setActiveDateObj] = useState(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  });

  const currentYear = activeDateObj.getFullYear();
  const currentMonth = activeDateObj.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrev = () => {
    if (viewMode === 'month') {
      setActiveDateObj(new Date(currentYear, currentMonth - 1, 1));
    } else if (viewMode === 'week') {
      const nextD = new Date(activeDateObj);
      nextD.setDate(nextD.getDate() - 7);
      setActiveDateObj(nextD);
    } else {
      const nextD = new Date(activeDateObj);
      nextD.setDate(nextD.getDate() - 1);
      setActiveDateObj(nextD);
    }
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      setActiveDateObj(new Date(currentYear, currentMonth + 1, 1));
    } else if (viewMode === 'week') {
      const nextD = new Date(activeDateObj);
      nextD.setDate(nextD.getDate() + 7);
      setActiveDateObj(nextD);
    } else {
      const nextD = new Date(activeDateObj);
      nextD.setDate(nextD.getDate() + 1);
      setActiveDateObj(nextD);
    }
  };

  const handleToday = () => {
    const now = new Date();
    setActiveDateObj(now);
    onSelectDate(now.toISOString().split('T')[0]);
  };

  // Toggle calendar filter layer
  const toggleCalendarType = (type: string) => {
    setSelectedCalendarTypes(prev => ({
      ...prev,
      [type]: !prev[type]
    }));
  };

  // Filter events based on active layers and search
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      if (!selectedCalendarTypes[e.calendarType]) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          (e.description && e.description.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [events, selectedCalendarTypes, searchQuery]);

  // Calendar Layers Definition
  const layers = [
    { id: 'indian_festival', label: 'Indian Festivals', color: '#D97706', icon: Sparkles },
    { id: 'indian_holiday', label: 'Public Holidays', color: '#DC2626', icon: Flag },
    { id: 'islamic_hijri', label: 'Islamic / Hijri', color: '#059669', icon: Moon },
    { id: 'international', label: 'International Observances', color: '#2563EB', icon: Globe },
    { id: 'work', label: 'Work & Focus', color: '#4F46E5', icon: Briefcase },
    { id: 'personal', label: 'Personal Life', color: '#DB2777', icon: User },
    { id: 'travel', label: 'Travel & Trips', color: '#0D9488', icon: Plane }
  ];

  // Generate Month Matrix
  const monthMatrix = useMemo(() => {
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sun
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const prevMonthDays = new Date(currentYear, currentMonth, 0).getDate();

    const cells: {
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      isSelected: boolean;
      hijriSummary: string;
      indianSummary: string;
    }[] = [];

    const todayStr = new Date().toISOString().split('T')[0];

    // Previous month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthDays - i;
      const d = new Date(currentYear, currentMonth - 1, dayNum);
      const dStr = d.toISOString().split('T')[0];
      const hijri = getHijriDate(dStr, hijriOffset, hijriMethod);
      const indian = getIndianDate(dStr);

      cells.push({
        dateStr: dStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dStr === todayStr,
        isSelected: dStr === selectedDate,
        hijriSummary: `${hijri.day} ${hijri.monthNameEn.slice(0, 3)}`,
        indianSummary: `${indian.sakaDay} ${indian.sakaMonthName.slice(0, 4)}`
      });
    }

    // Current month days
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const d = new Date(currentYear, currentMonth, dayNum);
      const dStr = d.toISOString().split('T')[0];
      const hijri = getHijriDate(dStr, hijriOffset, hijriMethod);
      const indian = getIndianDate(dStr);

      cells.push({
        dateStr: dStr,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: dStr === todayStr,
        isSelected: dStr === selectedDate,
        hijriSummary: `${hijri.day} ${hijri.monthNameEn.slice(0, 3)}`,
        indianSummary: `${indian.sakaDay} ${indian.sakaMonthName.slice(0, 4)}`
      });
    }

    // Next month padding to complete 35 or 42 grid
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let dayNum = 1; dayNum <= remaining; dayNum++) {
      const d = new Date(currentYear, currentMonth + 1, dayNum);
      const dStr = d.toISOString().split('T')[0];
      const hijri = getHijriDate(dStr, hijriOffset, hijriMethod);
      const indian = getIndianDate(dStr);

      cells.push({
        dateStr: dStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dStr === todayStr,
        isSelected: dStr === selectedDate,
        hijriSummary: `${hijri.day} ${hijri.monthNameEn.slice(0, 3)}`,
        indianSummary: `${indian.sakaDay} ${indian.sakaMonthName.slice(0, 4)}`
      });
    }

    return cells;
  }, [currentYear, currentMonth, selectedDate, hijriOffset, hijriMethod]);

  const activeDateEvents = useMemo(() => {
    return filteredEvents.filter(e => e.date === selectedDate);
  }, [filteredEvents, selectedDate]);

  // Calculate 7 days for the active week view
  const weekDays = useMemo(() => {
    const current = new Date(activeDateObj);
    const dayOfWeek = current.getDay();
    const start = new Date(current);
    start.setDate(current.getDate() - dayOfWeek);

    const todayStr = new Date().toISOString().split('T')[0];
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const hijri = getHijriDate(dateStr, hijriOffset, hijriMethod);
      const indian = getIndianDate(dateStr);
      const dayEvents = filteredEvents.filter(e => e.date === dateStr);
      days.push({
        dateObj: d,
        dateStr,
        dayNumber: d.getDate(),
        dayName: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i],
        hijriSummary: `${hijri.day} ${hijri.monthNameEn.slice(0, 3)}`,
        indianSummary: `${indian.sakaDay} ${indian.sakaMonthName.slice(0, 4)}`,
        isToday: dateStr === todayStr,
        isSelected: dateStr === selectedDate,
        events: dayEvents
      });
    }
    return days;
  }, [activeDateObj, filteredEvents, selectedDate, hijriOffset, hijriMethod]);

  const headerTitle = useMemo(() => {
    if (viewMode === 'month') {
      return `${monthNames[currentMonth]} ${currentYear}`;
    } else if (viewMode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      return `${monthNames[first.dateObj.getMonth()].slice(0, 3)} ${first.dayNumber} - ${monthNames[last.dateObj.getMonth()].slice(0, 3)} ${last.dayNumber}, ${currentYear}`;
    } else if (viewMode === 'day') {
      return `${monthNames[activeDateObj.getMonth()]} ${activeDateObj.getDate()}, ${activeDateObj.getFullYear()}`;
    }
    return `Agenda for ${monthNames[currentMonth]} ${currentYear}`;
  }, [viewMode, currentMonth, currentYear, weekDays, activeDateObj, monthNames]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* 1. Header Controls: Navigation, View Toggle, Add Event */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-stone-800 p-4 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm">
        {/* Month / Week / Day Navigator */}
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100 min-w-[220px]">
            {headerTitle}
          </h2>
          <div className="flex items-center gap-1 border border-stone-200 dark:border-stone-700 rounded-lg p-0.5">
            <button
              onClick={handlePrev}
              className="p-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 rounded"
              title="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleToday}
              className="px-2 py-1 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 rounded"
            >
              Today
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 rounded"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & View Switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search events..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-500 w-44"
            />
          </div>

          {/* View Mode Buttons */}
          <div className="flex items-center border border-stone-200 dark:border-stone-700 rounded-lg p-0.5 text-xs">
            {(['month', 'week', 'day', 'agenda'] as const).map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded capitalize font-medium transition ${
                  viewMode === mode
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            onClick={() => onAddEvent(selectedDate)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-stone-200 rounded-lg shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* 2. Multi-Calendar Filter Layer Pills */}
      <div className="flex flex-wrap items-center gap-2 py-1">
        <span className="text-xs font-semibold text-stone-500 flex items-center gap-1">
          <Filter className="w-3.5 h-3.5" /> Layers:
        </span>
        {layers.map(layer => {
          const active = selectedCalendarTypes[layer.id];
          const Icon = layer.icon;
          return (
            <button
              key={layer.id}
              onClick={() => toggleCalendarType(layer.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                active
                  ? 'bg-white dark:bg-stone-800 border-stone-300 dark:border-stone-600 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-900 border-transparent text-stone-400 opacity-60'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: active ? layer.color : '#9CA3AF' }}
              />
              <Icon className="w-3 h-3 text-stone-500" />
              <span>{layer.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Main Calendar Views */}
      {viewMode === 'month' && (
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
          {/* Day of week headers */}
          <div className="grid grid-cols-7 border-b border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50 text-center py-2.5 text-xs font-bold text-stone-600 dark:text-stone-400 uppercase tracking-wider">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {/* Day Cells Grid */}
          <div className="grid grid-cols-7 auto-rows-[110px] sm:auto-rows-[130px] divide-x divide-y divide-stone-200 dark:divide-stone-700">
            {monthMatrix.map(cell => {
              const cellEvents = filteredEvents.filter(e => e.date === cell.dateStr);

              return (
                <div
                  key={cell.dateStr}
                  onClick={() => onSelectDate(cell.dateStr)}
                  className={`p-1.5 sm:p-2 relative flex flex-col justify-between transition cursor-pointer overflow-hidden group ${
                    !cell.isCurrentMonth
                      ? 'bg-stone-50/40 dark:bg-stone-900/20 text-stone-400'
                      : 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100'
                  } ${
                    cell.isSelected
                      ? 'ring-2 ring-stone-900 dark:ring-stone-100 z-10'
                      : 'hover:bg-stone-50 dark:hover:bg-stone-750'
                  }`}
                >
                  {/* Top Bar: Gregorian Day, Hijri & Indian markers */}
                  <div className="flex items-start justify-between">
                    <span
                      className={`text-xs sm:text-sm font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                        cell.isToday
                          ? 'bg-emerald-600 text-white'
                          : cell.isCurrentMonth
                          ? 'text-stone-800 dark:text-stone-200'
                          : 'text-stone-400'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {/* Cultural Badges */}
                    <div className="text-[9px] font-mono text-stone-400 dark:text-stone-500 text-right leading-tight hidden sm:block">
                      <div className="text-emerald-700 dark:text-emerald-400/80">
                        {cell.hijriSummary}
                      </div>
                      <div className="text-amber-700 dark:text-amber-400/80">
                        {cell.indianSummary}
                      </div>
                    </div>
                  </div>

                  {/* Event Chips List */}
                  <div className="space-y-1 overflow-y-auto max-h-[70px] sm:max-h-[85px] my-1 pr-0.5">
                    {cellEvents.slice(0, 3).map(evt => (
                      <div
                        key={evt.id}
                        onClick={e => {
                          e.stopPropagation();
                          onEditEvent(evt);
                        }}
                        className="px-1.5 py-0.5 text-[10px] font-medium rounded truncate flex items-center gap-1 shadow-xs"
                        style={{
                          backgroundColor: `${evt.color || '#4F46E5'}18`,
                          color: evt.color || '#4F46E5',
                          borderLeft: `2.5px solid ${evt.color || '#4F46E5'}`
                        }}
                        title={`${evt.title} (${evt.startTime ? `${evt.startTime} - ${evt.endTime}` : 'All day'})`}
                      >
                        <span className="truncate">{evt.title}</span>
                      </div>
                    ))}
                    {cellEvents.length > 3 && (
                      <span className="text-[9px] font-semibold text-stone-500 pl-1">
                        +{cellEvents.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {viewMode === 'week' && (
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
          <div className="grid grid-cols-7 border-b border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50">
            {weekDays.map(day => (
              <div
                key={day.dateStr}
                onClick={() => onSelectDate(day.dateStr)}
                className={`py-3 px-2 text-center border-r border-stone-200 dark:border-stone-700 last:border-r-0 cursor-pointer transition ${
                  day.isSelected
                    ? 'bg-stone-100 dark:bg-stone-800 font-bold'
                    : 'hover:bg-stone-100/60 dark:hover:bg-stone-850'
                }`}
              >
                <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                  {day.dayName}
                </div>
                <div
                  className={`w-7 h-7 mx-auto mt-1 flex items-center justify-center rounded-full text-xs font-bold ${
                    day.isToday
                      ? 'bg-emerald-600 text-white'
                      : day.isSelected
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                      : 'text-stone-800 dark:text-stone-200'
                  }`}
                >
                  {day.dayNumber}
                </div>
                <div className="text-[9px] font-mono mt-1 text-stone-400">
                  <div className="text-emerald-700 dark:text-emerald-400">{day.hijriSummary}</div>
                  <div className="text-amber-700 dark:text-amber-400">{day.indianSummary}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 min-h-[360px] divide-x divide-stone-200 dark:divide-stone-700">
            {weekDays.map(day => (
              <div
                key={day.dateStr}
                onClick={() => onSelectDate(day.dateStr)}
                className={`p-2 space-y-1.5 transition cursor-pointer flex flex-col justify-between ${
                  day.isSelected ? 'bg-stone-50/50 dark:bg-stone-900/20' : ''
                }`}
              >
                <div className="space-y-1 overflow-y-auto max-h-[300px]">
                  {day.events.length === 0 ? (
                    <span className="text-[10px] text-stone-300 dark:text-stone-600 italic block text-center py-4">
                      No events
                    </span>
                  ) : (
                    day.events.map(evt => (
                      <div
                        key={evt.id}
                        onClick={e => {
                          e.stopPropagation();
                          onEditEvent(evt);
                        }}
                        className="p-1.5 text-[10px] font-medium rounded-lg truncate flex flex-col gap-0.5 shadow-xs hover:opacity-85 transition"
                        style={{
                          backgroundColor: `${evt.color || '#4F46E5'}18`,
                          color: evt.color || '#4F46E5',
                          borderLeft: `3px solid ${evt.color || '#4F46E5'}`
                        }}
                      >
                        <span className="font-bold truncate">{evt.title}</span>
                        <span className="text-[9px] opacity-80">
                          {evt.allDay ? 'All Day' : evt.startTime || ''}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <button
                  onClick={e => {
                    e.stopPropagation();
                    onAddEvent(day.dateStr);
                  }}
                  className="w-full py-1 text-[10px] text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 rounded transition flex items-center justify-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Day View */}
      {viewMode === 'day' && (
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200 dark:border-stone-700 pb-4">
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Detailed Schedule for {selectedDate}
              </h3>
              <p className="text-xs text-stone-500 font-mono mt-0.5">
                Hijri: {getHijriDate(selectedDate, hijriOffset, hijriMethod).formatted} • Saka: {getIndianDate(selectedDate).formatted}
              </p>
            </div>
            <button
              onClick={() => onAddEvent(selectedDate)}
              className="flex items-center gap-1 px-3 py-1.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded-lg transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Event for Today</span>
            </button>
          </div>

          <div className="space-y-3">
            {activeDateEvents.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed border-stone-200 dark:border-stone-700 rounded-xl space-y-2">
                <Clock className="w-8 h-8 text-stone-300 mx-auto" />
                <p className="text-xs text-stone-500">No events or deliverables scheduled for this day.</p>
                <button
                  onClick={() => onAddEvent(selectedDate)}
                  className="px-3 py-1 bg-stone-100 dark:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-lg text-xs font-semibold hover:bg-stone-200 transition"
                >
                  Schedule Event
                </button>
              </div>
            ) : (
              activeDateEvents.map(evt => (
                <div
                  key={evt.id}
                  onClick={() => onEditEvent(evt)}
                  className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-750 transition flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-2.5 h-10 rounded-full shrink-0"
                      style={{ backgroundColor: evt.color || '#4F46E5' }}
                    />
                    <div>
                      <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {evt.title}
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {evt.description || evt.source}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs text-stone-600 dark:text-stone-400 shrink-0">
                    {evt.allDay ? 'All Day' : `${evt.startTime} - ${evt.endTime}`}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 4. Agenda / List View */}
      {viewMode === 'agenda' && (
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-4">
          <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm">
            Agenda for {monthNames[currentMonth]} {currentYear}
          </h3>

          <div className="divide-y divide-stone-200 dark:divide-stone-700">
            {filteredEvents
              .filter(e => e.date.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`))
              .sort((a, b) => a.date.localeCompare(b.date))
              .map(evt => (
                <div
                  key={evt.id}
                  onClick={() => onEditEvent(evt)}
                  className="py-3 flex items-center justify-between hover:bg-stone-50 dark:hover:bg-stone-900/40 p-2 rounded-lg transition cursor-pointer"
                >
                  <div className="flex items-center gap-4">
                    <div className="text-center w-12 shrink-0">
                      <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {evt.date.slice(8)}
                      </div>
                      <div className="text-[10px] text-stone-400 uppercase font-mono">
                        {monthNames[currentMonth].slice(0, 3)}
                      </div>
                    </div>
                    <div
                      className="w-2 h-8 rounded-full shrink-0"
                      style={{ backgroundColor: evt.color || '#4F46E5' }}
                    />
                    <div>
                      <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {evt.title}
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {evt.description || evt.source}
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] font-mono text-stone-500">
                    {evt.allDay ? 'All Day' : `${evt.startTime} - ${evt.endTime}`}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 5. Selected Day Detail Panel */}
      <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-700 pb-3 mb-4">
          <div>
            <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm">
              Schedule for {selectedDate}
            </h3>
            <p className="text-xs text-stone-500 font-mono">
              Hijri: {getHijriDate(selectedDate, hijriOffset, hijriMethod).formatted} • Saka: {getIndianDate(selectedDate).formatted}
            </p>
          </div>
          <button
            onClick={() => onAddEvent(selectedDate)}
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add to this day</span>
          </button>
        </div>

        {activeDateEvents.length === 0 ? (
          <p className="text-xs text-stone-400 py-4 text-center">
            No events scheduled for {selectedDate}.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeDateEvents.map(evt => (
              <div
                key={evt.id}
                onClick={() => onEditEvent(evt)}
                className="p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/40 hover:border-stone-400 transition cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className="px-2 py-0.5 text-[9px] font-bold rounded-full uppercase"
                      style={{
                        backgroundColor: `${evt.color || '#4F46E5'}20`,
                        color: evt.color || '#4F46E5'
                      }}
                    >
                      {evt.calendarType.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10px] font-mono text-stone-500">
                      {evt.allDay ? 'All Day' : `${evt.startTime} - ${evt.endTime}`}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100">
                    {evt.title}
                  </h4>
                  {evt.description && (
                    <p className="text-[11px] text-stone-500 mt-1 line-clamp-2">
                      {evt.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
