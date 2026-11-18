import React, { useState } from 'react';
import {
  Calendar,
  Compass,
  Clock,
  CheckSquare,
  Sparkles,
  Bell,
  Sun,
  Moon,
  Plus,
  Settings,
  User,
  LogOut,
  ChevronDown,
  Layers,
  Menu,
  X
} from 'lucide-react';
import { UserProfile } from '../types';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  user: UserProfile | null;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
  onQuickAdd: (type: 'event' | 'task' | 'travel') => void;
  selectedDate: string;
  onResetToday: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  hijriSummary?: string;
  indianSummary?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  user,
  unreadCount,
  onOpenNotifications,
  onOpenSettings,
  onOpenAuthModal,
  onLogout,
  onQuickAdd,
  selectedDate,
  onResetToday,
  darkMode,
  onToggleDarkMode,
  hijriSummary = '1448 AH',
  indianSummary = '1948 Saka'
}) => {
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Compass },
    { id: 'calendar', label: 'Unified Calendar', icon: Calendar },
    { id: 'focus', label: 'Focus Planner', icon: Clock },
    { id: 'travel', label: 'Travel & Holidays', icon: Layers },
    { id: 'tasks', label: 'Tasks & Deadlines', icon: CheckSquare },
    { id: 'planahead', label: 'Plan Ahead', icon: Sparkles }
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-stone-900/95 backdrop-blur border-b border-stone-200 dark:border-stone-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Brand Identity */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onSelectTab('dashboard')}
              className="flex items-center gap-2.5 text-left group focus:outline-none"
            >
              <div className="w-9 h-9 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-lg tracking-tight text-stone-900 dark:text-stone-100">
                    Kalandar
                  </span>
                  <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-medium bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 rounded border border-amber-200/60 dark:border-amber-800/60">
                    Unified
                  </span>
                </div>
                <div className="hidden md:flex items-center gap-1 text-[10px] text-stone-500 dark:text-stone-400 font-mono">
                  <span>{hijriSummary}</span>
                  <span>•</span>
                  <span>{indianSummary}</span>
                </div>
              </div>
            </button>
          </div>

          {/* Center: Desktop Navigation Tabs */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-sm'
                      : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white dark:text-stone-900' : 'text-stone-400'}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Quick Actions & Profile */}
          <div className="flex items-center gap-2">
            {/* Today Jump Indicator */}
            <button
              onClick={onResetToday}
              title="Jump to Today"
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-lg border border-stone-200 dark:border-stone-700 transition"
            >
              <span>Today</span>
              <span className="text-[10px] text-stone-400 dark:text-stone-500 font-mono">
                {selectedDate.slice(5)}
              </span>
            </button>

            {/* Quick Add Dropdown */}
            <div className="relative">
              <button
                onClick={() => setQuickAddOpen(!quickAddOpen)}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add</span>
                <ChevronDown className="w-3 h-3 text-emerald-200" />
              </button>

              {quickAddOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setQuickAddOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-stone-800 rounded-xl shadow-xl border border-stone-200 dark:border-stone-700 p-1.5 z-50 text-xs">
                    <button
                      onClick={() => {
                        setQuickAddOpen(false);
                        onQuickAdd('event');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition"
                    >
                      <Calendar className="w-4 h-4 text-emerald-600" />
                      <span>New Calendar Event</span>
                    </button>
                    <button
                      onClick={() => {
                        setQuickAddOpen(false);
                        onQuickAdd('task');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition"
                    >
                      <CheckSquare className="w-4 h-4 text-indigo-600" />
                      <span>New Task / Deliverable</span>
                    </button>
                    <button
                      onClick={() => {
                        setQuickAddOpen(false);
                        onQuickAdd('travel');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition"
                    >
                      <Layers className="w-4 h-4 text-amber-600" />
                      <span>New Travel / Trip Plan</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Notifications Bell */}
            <button
              onClick={onOpenNotifications}
              className="relative p-2 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition"
              aria-label="View Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white dark:ring-stone-900" />
              )}
            </button>

            {/* Dark / Light Toggle */}
            <button
              onClick={onToggleDarkMode}
              className="p-2 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User Account / Profile */}
            <div className="relative">
              {user ? (
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 p-1.5 text-xs rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                >
                  <div className="w-7 h-7 rounded-full bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 flex items-center justify-center font-bold text-xs">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <ChevronDown className="w-3 h-3 text-stone-400 hidden sm:inline" />
                </button>
              ) : (
                <button
                  onClick={onOpenAuthModal}
                  className="px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-lg transition"
                >
                  Sign In
                </button>
              )}

              {userDropdownOpen && user && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-stone-800 rounded-xl shadow-xl border border-stone-200 dark:border-stone-700 p-2 z-50 text-xs">
                    <div className="px-3 py-2 border-b border-stone-100 dark:border-stone-700/60 mb-1">
                      <p className="font-semibold text-stone-900 dark:text-stone-100">{user.name}</p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{user.email}</p>
                    </div>

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onOpenSettings();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition"
                    >
                      <Settings className="w-4 h-4 text-stone-500" />
                      <span>Preferences & Hijri Settings</span>
                    </button>

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Mobile Hamburger Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-3 border-t border-stone-200 dark:border-stone-800 space-y-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
};
