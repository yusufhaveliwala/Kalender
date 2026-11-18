import React, { useState, useEffect } from 'react';
import { Link, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Sun,
  Moon,
  Laptop,
  LogOut,
  User as UserIcon,
  Home,
  Users,
  Calendar,
  Compass,
  MessageSquare,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Power,
  PowerOff,
  Loader2
} from 'lucide-react';
import { useSiteStatus } from '../context/SiteStatusContext';
import { subscribeToFriendships } from '../services/friendService';
import { subscribeToUserTrips } from '../services/tripService';
import { subscribeToUserConversations } from '../services/chatService';

export const AppLayout: React.FC = () => {
  const { user, userProfile, isAdmin, signOutUser } = useAuth();
  const { isOnline, updatingStatus, toggleSiteStatus } = useSiteStatus();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [pendingIncomingCount, setPendingIncomingCount] = useState(0);
  const [pendingTripInvitesCount, setPendingTripInvitesCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // Subscribe to pending incoming friend requests to show badge on Friends link
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToFriendships(
      user.uid,
      (friendships) => {
        const incoming = friendships.filter(
          (f) => f.status === 'pending' && f.addresseeId === user.uid
        );
        setPendingIncomingCount(incoming.length);
      },
      (err) => {
        console.warn('Friendship counter error:', err);
      }
    );
    return () => unsub();
  }, [user]);

  // Subscribe to pending trip invitations
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToUserTrips(
      user.uid,
      (trips) => {
        const pending = trips.filter((t) => t.invitedFriendIds?.includes(user.uid));
        setPendingTripInvitesCount(pending.length);
      },
      (err) => {
        console.warn('Trips counter error:', err);
      }
    );
    return () => unsub();
  }, [user]);

  // Subscribe to unread chat count across all user conversations
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToUserConversations(
      user.uid,
      (convs) => {
        const totalUnread = convs.reduce((sum, c) => {
          return sum + (c.unreadCounts?.[user.uid] || 0);
        }, 0);
        setUnreadChatCount(totalUnread);
      },
      (err) => {
        console.warn('Chat unread counter error:', err);
      }
    );
    return () => unsub();
  }, [user]);

  const confirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOutUser();
    } finally {
      setSigningOut(false);
      setShowSignOutConfirm(false);
    }
  };

  const navLinks = [
    { name: 'Home', path: '/', icon: Home, active: location.pathname === '/' },
    {
      name: 'Friends',
      path: '/friends',
      icon: Users,
      active: location.pathname === '/friends',
      badge: pendingIncomingCount > 0 ? pendingIncomingCount : null
    },
    {
      name: 'Timetable',
      path: '/timetable',
      icon: Calendar,
      active: location.pathname === '/timetable'
    },
    {
      name: 'Trips',
      path: '/trips',
      icon: Compass,
      active: location.pathname === '/trips',
      badge: pendingTripInvitesCount > 0 ? pendingTripInvitesCount : null
    },
    {
      name: 'Chat',
      path: '/chat',
      icon: MessageSquare,
      active: location.pathname.startsWith('/chat'),
      badge: unreadChatCount > 0 ? unreadChatCount : null
    },
    { name: 'Profile', path: '/profile', icon: UserIcon, active: location.pathname === '/profile' },
    ...(isAdmin
      ? [{ name: 'Admin', path: '/admin', icon: ShieldCheck, active: location.pathname === '/admin', badge: null as number | null }]
      : [])
  ];

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col transition-colors duration-200">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800">
        <div className="w-full max-w-7xl xl:max-w-[1400px] mx-auto px-3 sm:px-5 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
            
            {/* Brand Logo & Title */}
            <div className="flex items-center gap-2.5 shrink-0">
              <Link to="/" className="flex items-center gap-2 group">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-black shadow-md shadow-emerald-500/20 group-hover:scale-105 transition">
                  K
                </div>
                <div>
                  <span className="font-bold text-base tracking-tight text-stone-900 dark:text-stone-100 block leading-tight">
                    Kalandar
                  </span>
                  <span className="text-[9px] uppercase font-mono tracking-wider text-emerald-600 dark:text-emerald-400 font-bold block">
                    Multi-User Platform
                  </span>
                </div>
              </Link>

              {/* All Stages Live Badge */}
              <div className="hidden 2xl:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 ml-2 shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>All 5 Stages Live • Production Ready</span>
              </div>
            </div>

            {/* Desktop Navigation Links - neatly and properly encased inside the box */}
            <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-stone-100/90 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/80 shadow-2xs shrink-0">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 ${
                      item.active
                        ? 'bg-white dark:bg-stone-900 text-emerald-600 dark:text-emerald-400 shadow-xs font-bold'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-stone-700/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.name}</span>
                    {item.badge && (
                      <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-bold leading-none animate-pulse">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Admin Site Toggle, Theme Toggle, User Profile & Dedicated Logout Option */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={toggleSiteStatus}
                  disabled={updatingStatus}
                  title={isOnline ? 'Click to take site offline for users' : 'Click to bring site back online'}
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition shadow-2xs active:scale-95 cursor-pointer shrink-0 disabled:opacity-60 ${
                    isOnline
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-300 dark:border-amber-800 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/70 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {updatingStatus ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : isOnline ? (
                    <Power className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <PowerOff className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{isOnline ? 'Site Online' : 'Site Offline'}</span>
                </button>
              )}

              {/* Light / Dark Mode Switch */}
              <div
                className="flex items-center p-0.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-100/90 dark:bg-stone-800/90 shrink-0"
                role="group"
                aria-label="Theme switcher"
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  title="Switch to Light mode"
                  className={`px-2 py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                    resolvedTheme === 'light'
                      ? 'bg-white shadow-xs text-amber-600 font-bold'
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline text-xs font-semibold">Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  title="Switch to Dark mode"
                  className={`px-2 py-1 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                    resolvedTheme === 'dark'
                      ? 'bg-stone-700 shadow-xs text-indigo-300 font-bold'
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline text-xs font-semibold">Dark</span>
                </button>
              </div>

              {/* User Profile Thumbnail */}
              {userProfile && (
                <Link
                  to="/profile"
                  className="flex items-center gap-2 p-1 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition group shrink-0"
                  title="View Profile"
                >
                  {userProfile.photoURL ? (
                    <img
                      src={userProfile.photoURL}
                      alt={userProfile.displayName}
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-emerald-500/30"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                      {userProfile.displayName ? userProfile.displayName.charAt(0).toUpperCase() : 'U'}
                    </div>
                  )}
                  <div className="hidden xl:block text-left text-xs">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-stone-900 dark:text-stone-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition leading-tight">
                        {userProfile.displayName}
                      </p>
                      {isAdmin && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[9px] font-black uppercase tracking-wider">
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-stone-500 font-mono">
                      @{userProfile.username}
                    </p>
                  </div>
                </Link>
              )}

              {/* Dedicated LOGOUT Option - prominent, unmistakable, fits strictly inside the box */}
              <button
                type="button"
                onClick={() => setShowSignOutConfirm(true)}
                disabled={signingOut}
                title="Logout of Kalandar"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-red-300 dark:border-red-800/80 bg-red-50 hover:bg-red-100 dark:bg-red-950/70 dark:hover:bg-red-900/60 text-red-600 dark:text-red-300 text-xs font-bold transition shadow-2xs hover:shadow-xs active:scale-95 cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0 text-red-600 dark:text-red-400" />
                <span>Logout</span>
              </button>

              {/* Mobile menu hamburger */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 pt-3 pb-4 space-y-2">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold ${
                    item.active
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All 5 Stages Live &amp; Complete</span>
              </div>
            </div>

            {isAdmin && (
              <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    toggleSiteStatus();
                    setMobileMenuOpen(false);
                  }}
                  disabled={updatingStatus}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
                    isOnline
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {isOnline ? <Power className="w-4 h-4" /> : <PowerOff className="w-4 h-4" />}
                    <span>{isOnline ? 'Site is Online (Tap to take Offline)' : 'Site is Offline (Tap to go Online)'}</span>
                  </div>
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowSignOutConfirm(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-xl cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Admin Offline Mode Notice Banner */}
      {isAdmin && !isOnline && (
        <div className="bg-amber-500 text-stone-950 px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-center gap-3 shadow-xs">
          <div className="flex items-center gap-1.5">
            <PowerOff className="w-4 h-4 shrink-0" />
            <span>SITE IS OFFLINE — Only Administrator access is active; regular users see the maintenance screen.</span>
          </div>
          <button
            type="button"
            onClick={toggleSiteStatus}
            disabled={updatingStatus}
            className="px-3 py-1 rounded-lg bg-stone-950 text-white hover:bg-stone-800 transition text-[11px] font-bold cursor-pointer disabled:opacity-60"
          >
            {updatingStatus ? 'Updating...' : 'Bring Site Online'}
          </button>
        </div>
      )}

      {/* Main Page Body */}
      <main className="flex-1 w-full max-w-7xl xl:max-w-[1400px] mx-auto px-3 sm:px-5 lg:px-8 py-2 sm:py-3.5">
        <Outlet />
      </main>

      {/* In-App Logout Confirmation Modal Dialog (No window.alert/confirm) */}
      {showSignOutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">Logout</h3>
                <p className="text-xs text-stone-500">End your current session</p>
              </div>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              Are you sure you want to log out? You can sign right back in anytime with your Google account.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSignOutConfirm(false)}
                disabled={signingOut}
                className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmSignOut}
                disabled={signingOut}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                {signingOut ? 'Logging out...' : 'Confirm Logout'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 py-2.5 sm:py-3 text-xs text-stone-500">
        <div className="max-w-7xl xl:max-w-[1400px] mx-auto px-3 sm:px-5 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              <strong>All 5 Stages Complete:</strong> Multi-Calendar Engine, Friends Zone, AI Vision Timetables, Collaborative Trips &amp; Real-Time Chat.
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-mono text-stone-400">
            <span>React + Vite</span>
            <span>•</span>
            <span>Cloud Firestore</span>
            <span>•</span>
            <span>Security Rules Active</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
