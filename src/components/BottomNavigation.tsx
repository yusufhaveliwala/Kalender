import React, { useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Clock,
  Plane,
  CheckSquare,
  Compass,
  Sparkles,
  Plus,
  Settings,
  Bell,
  User,
  Moon,
  Sun,
  X,
  ChevronUp,
  CalendarCheck,
  CheckCircle2,
  Calendar,
  LogOut,
  LogIn
} from 'lucide-react';
import { UserProfile } from '../types';

interface BottomNavigationProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  user: UserProfile | null;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
  onQuickAdd: (type: 'event' | 'task' | 'travel') => void;
  onResetToday: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  currentTab,
  onSelectTab,
  user,
  unreadCount,
  onOpenNotifications,
  onOpenSettings,
  onOpenAuthModal,
  onLogout,
  onQuickAdd,
  onResetToday,
  darkMode,
  onToggleDarkMode
}) => {
  const [isSlideOpen, setIsSlideOpen] = useState(false);

  // Main primary tabs
  const mainTabs = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      description: 'Daily briefing, today at a glance & smart insights'
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: CalendarDays,
      description: 'Lunisolar multi-calendar, Hijri & Indian Panchang'
    },
    {
      id: 'focus',
      label: 'Focus Planner',
      icon: Clock,
      description: 'Deep work & uninterrupted slot recommendation engine'
    },
    {
      id: 'travel',
      label: 'Travel & Trips',
      icon: Plane,
      description: 'Holiday bridge planner & long weekend getaways'
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: CheckSquare,
      description: 'Deliverables, checklist & calendar slot integration'
    },
    {
      id: 'planahead',
      label: 'Plan Ahead',
      icon: Compass,
      description: 'Proactive cultural notices & festival preparations'
    }
  ];

  const handleAction = (callback: () => void) => {
    setIsSlideOpen(false);
    callback();
  };

  return (
    <>
      {/* 1. SLIDE-UP BOTTOM DRAWER / SHEET */}
      {isSlideOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop Overlay */}
          <div
            id="bottom-slide-backdrop"
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsSlideOpen(false)}
          />

          {/* Slide Content */}
          <div
            id="bottom-slide-container"
            className="relative z-10 w-full max-w-2xl mx-auto bg-white dark:bg-stone-850 rounded-t-3xl shadow-2xl border-t border-x border-stone-200 dark:border-stone-700 max-h-[85vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-8 duration-250 ease-out"
          >
            {/* Grab Bar & Top Header */}
            <div className="pt-3 pb-2 px-6 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-1 bg-stone-300 dark:bg-stone-600 rounded-full mx-auto" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Navigation & Quick Access
                </span>
              </div>
              <button
                id="bottom-slide-close-btn"
                onClick={() => setIsSlideOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                aria-label="Close navigation slide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Functions List */}
            <div className="p-5 overflow-y-auto space-y-6 text-xs">
              {/* Section 1: Main Pages / Functions */}
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3 px-1">
                  Core Pages & Modules
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {mainTabs.map(tab => {
                    const Icon = tab.icon;
                    const isActive = currentTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        id={`bottom-slide-tab-${tab.id}`}
                        onClick={() => handleAction(() => onSelectTab(tab.id))}
                        className={`p-3 rounded-2xl text-left border transition flex flex-col justify-between group ${
                          isActive
                            ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 border-stone-900 dark:border-stone-100 shadow-sm'
                            : 'bg-stone-50 dark:bg-stone-900/60 border-stone-200/80 dark:border-stone-700/80 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full mb-2">
                          <Icon
                            className={`w-5 h-5 ${
                              isActive
                                ? 'text-white dark:text-stone-900'
                                : 'text-stone-600 dark:text-stone-400 group-hover:text-stone-900 dark:group-hover:text-white'
                            }`}
                          />
                          {isActive && (
                            <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-xs">{tab.label}</p>
                          <p
                            className={`text-[10px] line-clamp-1 mt-0.5 ${
                              isActive
                                ? 'text-stone-300 dark:text-stone-600'
                                : 'text-stone-500 dark:text-stone-400'
                            }`}
                          >
                            {tab.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Quick Creation Functions (from side/quick dropdown) */}
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3 px-1">
                  Quick Create Actions
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    id="bottom-slide-add-event"
                    onClick={() => handleAction(() => onQuickAdd('event'))}
                    className="p-3 rounded-2xl bg-indigo-50/70 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/80 text-left transition flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-indigo-950 dark:text-indigo-200">
                        New Calendar Event
                      </p>
                      <p className="text-[10px] text-indigo-700/80 dark:text-indigo-300/80 truncate">
                        Schedule meeting or appointment
                      </p>
                    </div>
                  </button>

                  <button
                    id="bottom-slide-add-task"
                    onClick={() => handleAction(() => onQuickAdd('task'))}
                    className="p-3 rounded-2xl bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/80 text-left transition flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-emerald-950 dark:text-emerald-200">
                        New Task Deliverable
                      </p>
                      <p className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 truncate">
                        Deadline, priority & subtasks
                      </p>
                    </div>
                  </button>

                  <button
                    id="bottom-slide-add-travel"
                    onClick={() => handleAction(() => onQuickAdd('travel'))}
                    className="p-3 rounded-2xl bg-teal-50/70 hover:bg-teal-100 dark:bg-teal-950/40 dark:hover:bg-teal-900/60 border border-teal-200/80 dark:border-teal-800/80 text-left transition flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                      <Plane className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-teal-950 dark:text-teal-200">
                        Register Travel / Trip
                      </p>
                      <p className="text-[10px] text-teal-700/80 dark:text-teal-300/80 truncate">
                        Long weekend & holiday itinerary
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Section 3: Preferences, Alerts & Profile Functions */}
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3 px-1">
                  Utilities & Account
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    id="bottom-slide-settings-btn"
                    onClick={() => handleAction(onOpenSettings)}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center gap-2 transition"
                  >
                    <Settings className="w-4 h-4 text-stone-500 shrink-0" />
                    <span className="font-semibold truncate">Settings & Rules</span>
                  </button>

                  <button
                    id="bottom-slide-notifications-btn"
                    onClick={() => handleAction(onOpenNotifications)}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center justify-between transition"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Bell className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="font-semibold truncate">Alerts</span>
                    </div>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.2 bg-indigo-600 text-white text-[10px] font-bold rounded-full">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  <button
                    id="bottom-slide-today-btn"
                    onClick={() => handleAction(onResetToday)}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center gap-2 transition"
                  >
                    <CalendarCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="font-semibold truncate">Jump to Today</span>
                  </button>

                  <button
                    id="bottom-slide-theme-btn"
                    onClick={onToggleDarkMode}
                    className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center gap-2 transition"
                  >
                    {darkMode ? (
                      <>
                        <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="font-semibold truncate">Light Mode</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4 text-stone-600 shrink-0" />
                        <span className="font-semibold truncate">Dark Mode</span>
                      </>
                    )}
                  </button>
                </div>

                {/* User Session Bar */}
                <div className="mt-3 p-3 bg-stone-100 dark:bg-stone-800/80 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 flex items-center justify-center font-bold text-xs">
                      {user ? user.name[0].toUpperCase() : 'U'}
                    </div>
                    <div>
                      <p className="font-bold text-xs text-stone-900 dark:text-stone-100">
                        {user ? user.name : 'Guest Session'}
                      </p>
                      <p className="text-[10px] text-stone-500 dark:text-stone-400 truncate">
                        {user ? user.email : 'Local profile'}
                      </p>
                    </div>
                  </div>

                  {user ? (
                    <button
                      id="bottom-slide-logout-btn"
                      onClick={() => handleAction(onLogout)}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition font-semibold"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  ) : (
                    <button
                      id="bottom-slide-login-btn"
                      onClick={() => handleAction(onOpenAuthModal)}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold transition shadow-xs"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SLIM, ELEGANT BOTTOM SLIDE DOCK / BAR */}
      <nav
        id="bottom-dock-navigation"
        aria-label="Bottom Navigation Dock"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 shadow-lg px-3 py-2 transition-all"
      >
        <div className="max-w-lg mx-auto flex items-center justify-between">
          {/* Dashboard */}
          <button
            id="bottom-dock-dashboard"
            onClick={() => onSelectTab('dashboard')}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition ${
              currentTab === 'dashboard'
                ? 'text-stone-900 dark:text-stone-100 font-bold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] tracking-tight">Home</span>
          </button>

          {/* Calendar */}
          <button
            id="bottom-dock-calendar"
            onClick={() => onSelectTab('calendar')}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition ${
              currentTab === 'calendar'
                ? 'text-stone-900 dark:text-stone-100 font-bold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <CalendarDays className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] tracking-tight">Calendar</span>
          </button>

          {/* Center: Slide-Up Launcher / Action Button */}
          <div className="flex-1 flex justify-center">
            <button
              id="bottom-dock-slide-toggle"
              onClick={() => setIsSlideOpen(!isSlideOpen)}
              className={`w-11 h-11 -mt-4 rounded-full flex items-center justify-center shadow-md transition-transform hover:scale-105 active:scale-95 ${
                isSlideOpen
                  ? 'bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900 ring-4 ring-stone-100 dark:ring-stone-800'
                  : 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 ring-4 ring-stone-100 dark:ring-stone-800'
              }`}
              title="Open Navigation & Functions Slide"
              aria-expanded={isSlideOpen}
            >
              {isSlideOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Plus className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Focus */}
          <button
            id="bottom-dock-focus"
            onClick={() => onSelectTab('focus')}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition ${
              currentTab === 'focus'
                ? 'text-stone-900 dark:text-stone-100 font-bold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <Clock className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] tracking-tight">Focus</span>
          </button>

          {/* More / Functions slide trigger */}
          <button
            id="bottom-dock-more"
            onClick={() => setIsSlideOpen(true)}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition relative ${
              isSlideOpen
                ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <Compass className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] tracking-tight">More</span>
            {unreadCount > 0 && (
              <span className="absolute top-1 right-3 w-2 h-2 bg-indigo-600 rounded-full ring-2 ring-white dark:ring-stone-900" />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};
