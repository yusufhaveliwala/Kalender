import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  subscribeToAllUsers,
  subscribeToLoginEvents,
  subscribeToAllConversations,
  subscribeToConversationMessagesAdmin
} from '../services/adminService';
import { UserProfile, LoginEvent, isAdminEmail } from '../types/user';
import { Conversation, ChatMessage } from '../types/chat';
import {
  ShieldCheck,
  ShieldAlert,
  Users,
  MessageSquare,
  Search,
  Copy,
  Check,
  Clock,
  KeyRound,
  Activity,
  Compass,
  Calendar,
  Zap,
  Eye,
  Lock,
  Loader2,
  ArrowLeft,
  Mail,
  User as UserIcon,
  Power,
  PowerOff,
  Save
} from 'lucide-react';
import { useSiteStatus } from '../context/SiteStatusContext';

function formatTimestamp(val: any): string {
  if (!val) return 'Never recorded';
  try {
    let date: Date;
    if (typeof val === 'object' && typeof val.toDate === 'function') {
      date = val.toDate();
    } else if (typeof val === 'object' && typeof val.seconds === 'number') {
      date = new Date(val.seconds * 1000);
    } else {
      date = new Date(val);
    }
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return 'Unknown';
  }
}

export const AdminPage: React.FC = () => {
  const { user, userProfile, isAdmin } = useAuth();
  const { isOnline, offlineMessage, updatingStatus, statusError, setSiteStatus } = useSiteStatus();

  const [activeTab, setActiveTab] = useState<'users' | 'chats'>('users');
  const [draftOfflineMsg, setDraftOfflineMsg] = useState(offlineMessage);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loginEvents, setLoginEvents] = useState<LoginEvent[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [chatTypeFilter, setChatTypeFilter] = useState<'all' | 'direct' | 'trip' | 'group'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraftOfflineMsg(offlineMessage);
  }, [offlineMessage]);

  const handleToggleSiteAvailability = async () => {
    setStatusFeedback(null);
    try {
      const nextOnline = !isOnline;
      await setSiteStatus(nextOnline, draftOfflineMsg);
      setStatusFeedback(
        nextOnline
          ? 'Site is now ONLINE for all users.'
          : 'Site is now OFFLINE. Regular users see the maintenance screen.'
      );
      setTimeout(() => setStatusFeedback(null), 3500);
    } catch {
      // Handled via statusError
    }
  };

  const handleSaveOfflineMessage = async () => {
    setStatusFeedback(null);
    try {
      await setSiteStatus(isOnline, draftOfflineMsg);
      setStatusFeedback('Maintenance notice updated.');
      setTimeout(() => setStatusFeedback(null), 3000);
    } catch {
      // Handled via statusError
    }
  };

  const handleCopy = (value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(value);
    setTimeout(() => setCopiedId((prev) => (prev === value ? null : prev)), 1800);
  };

  // Subscribe to Users, LoginEvents, and All Conversations when verified Admin
  useEffect(() => {
    if (!user || !isAdmin) {
      setLoadingUsers(false);
      setLoadingEvents(false);
      setLoadingConversations(false);
      return;
    }

    setErrorMsg(null);

    const unsubUsers = subscribeToAllUsers(
      (list) => {
        setUsers(list);
        setLoadingUsers(false);
      },
      (err) => {
        setErrorMsg(err.message || 'Failed to subscribe to user directory.');
        setLoadingUsers(false);
      }
    );

    const unsubEvents = subscribeToLoginEvents(
      (list) => {
        setLoginEvents(list);
        setLoadingEvents(false);
      },
      (err) => {
        console.warn('Login events subscription error:', err);
        setLoadingEvents(false);
      }
    );

    const unsubConvs = subscribeToAllConversations(
      (list) => {
        setConversations(list);
        setLoadingConversations(false);
        setSelectedConvId((prev) => prev || (list[0]?.id ?? null));
      },
      (err) => {
        setErrorMsg(err.message || 'Failed to subscribe to platform conversations.');
        setLoadingConversations(false);
      }
    );

    return () => {
      unsubUsers();
      unsubEvents();
      unsubConvs();
    };
  }, [user, isAdmin]);

  // Subscribe to messages of the currently inspected conversation
  useEffect(() => {
    if (!user || !isAdmin || !selectedConvId) {
      setMessages([]);
      return;
    }

    setLoadingMessages(true);
    const unsubMsgs = subscribeToConversationMessagesAdmin(
      selectedConvId,
      (msgs) => {
        setMessages(msgs);
        setLoadingMessages(false);
      },
      (err) => {
        console.warn('Admin message inspector error:', err);
        setLoadingMessages(false);
      }
    );

    return () => unsubMsgs();
  }, [user, isAdmin, selectedConvId]);

  const usersById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    users.forEach((u) => map.set(u.uid, u));
    return map;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.uid.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.displayName || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredLoginEvents = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return loginEvents;
    return loginEvents.filter(
      (ev) =>
        ev.uid.toLowerCase().includes(q) ||
        (ev.email || '').toLowerCase().includes(q) ||
        (ev.username || '').toLowerCase().includes(q) ||
        (ev.displayName || '').toLowerCase().includes(q)
    );
  }, [loginEvents, userSearch]);

  const getConversationTitle = (conv: Conversation): string => {
    if (conv.title) return conv.title;
    const names = (conv.participants || []).map((pid) => {
      const snap = conv.participantSnapshots?.[pid];
      const userDoc = usersById.get(pid);
      return snap?.displayName || userDoc?.displayName || snap?.username || pid.slice(0, 8);
    });
    return names.join(' ↔ ') || conv.id;
  };

  const filteredConversations = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (chatTypeFilter !== 'all' && conv.type !== chatTypeFilter) return false;
      if (!q) return true;
      const title = getConversationTitle(conv).toLowerCase();
      const idsMatch = (conv.participants || []).some((p) => p.toLowerCase().includes(q));
      const lastMsgMatch = (conv.lastMessage?.text || '').toLowerCase().includes(q);
      return title.includes(q) || idsMatch || lastMsgMatch || conv.id.toLowerCase().includes(q);
    });
  }, [conversations, chatSearch, chatTypeFilter, usersById]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) || null,
    [conversations, selectedConvId]
  );

  // Access Denied Screen for non-admin accounts
  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white dark:bg-stone-900 border border-red-200 dark:border-red-900/60 rounded-3xl p-8 text-center space-y-5 shadow-xs">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-black text-stone-900 dark:text-stone-100">
            Administrator Access Required
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            This console is strictly restricted to the verified app administrator (<strong className="font-mono">yusufhaveliwala53@gmail.com</strong>). Your current account (<span className="font-mono">{user?.email || userProfile?.email || 'Unknown'}</span>) does not have administrative permissions.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold hover:opacity-90 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    );
  }

  const directChatCount = conversations.filter((c) => c.type === 'direct').length;
  const tripGroupCount = conversations.filter((c) => c.type !== 'direct').length;

  return (
    <div className="space-y-6 pb-8">
      {/* ADMIN HEADER */}
      <div className="bg-gradient-to-br from-emerald-50 via-white to-stone-50 dark:from-emerald-950/40 dark:via-stone-900 dark:to-stone-900 border border-emerald-200/80 dark:border-emerald-800/50 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Administrator Console</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-stone-100 tracking-tight">
            Platform Oversight &amp; Audit Hub
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
            Signed in as <strong className="font-mono text-emerald-700 dark:text-emerald-300">{user?.email}</strong> — real-time directory of all logged-in user IDs and every platform conversation.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-white dark:bg-stone-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Logins &amp; User IDs ({users.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'chats'
                ? 'bg-white dark:bg-stone-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Every Chat ({conversations.length})</span>
          </button>
        </div>
      </div>

      {/* SITE AVAILABILITY CONTROL (ONLINE / OFFLINE) */}
      <div
        className={`rounded-3xl p-5 border shadow-xs transition ${
          isOnline
            ? 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800'
            : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/70'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`p-3 rounded-2xl shrink-0 ${
                isOnline
                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isOnline ? <Power className="w-6 h-6" /> : <PowerOff className="w-6 h-6" />}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-stone-900 dark:text-stone-100">
                  Site Availability Control
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    isOnline
                      ? 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200'
                      : 'bg-amber-200 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-600'
                    }`}
                  />
                  {isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {isOnline
                  ? 'All logged-in users and visitors can access Kalandar normally.'
                  : 'Site is currently offline for all regular users. Your Administrator session stays active.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:min-w-[460px]">
            <input
              type="text"
              maxLength={300}
              value={draftOfflineMsg}
              onChange={(e) => setDraftOfflineMsg(e.target.value)}
              placeholder="Maintenance notice displayed when site is offline..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="button"
              onClick={handleSaveOfflineMessage}
              disabled={updatingStatus || draftOfflineMsg.trim() === offlineMessage.trim()}
              title="Save notice text"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-xs font-bold text-stone-700 dark:text-stone-200 transition disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Notice</span>
            </button>
            <button
              type="button"
              onClick={handleToggleSiteAvailability}
              disabled={updatingStatus}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-black text-white shadow-sm transition active:scale-95 cursor-pointer shrink-0 disabled:opacity-60 ${
                isOnline
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {updatingStatus ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isOnline ? (
                <PowerOff className="w-4 h-4" />
              ) : (
                <Power className="w-4 h-4" />
              )}
              <span>{isOnline ? 'Take Site Offline' : 'Bring Site Online'}</span>
            </button>
          </div>
        </div>

        {(statusFeedback || statusError) && (
          <p
            className={`mt-3 text-xs font-semibold ${
              statusError ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {statusError || statusFeedback}
          </p>
        )}
      </div>

      {/* KPI METRICS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Total Users</p>
            <p className="text-xl font-black text-stone-900 dark:text-stone-100">{users.length}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Login Events</p>
            <p className="text-xl font-black text-stone-900 dark:text-stone-100">{loginEvents.length}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Total Chats</p>
            <p className="text-xl font-black text-stone-900 dark:text-stone-100">{conversations.length}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Direct / Group</p>
            <p className="text-xl font-black text-stone-900 dark:text-stone-100">
              {directChatCount} <span className="text-xs font-medium text-stone-400">/ {tripGroupCount}</span>
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: LOGGED-IN PEOPLE & USER IDS */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search any person by Firebase UID, email, @username, or display name..."
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-sm text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-emerald-500/40 outline-none shadow-2xs"
            />
          </div>

          {/* Registered Users Directory Table */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Every Person &amp; Login ID ({filteredUsers.length})
                </h2>
              </div>
              <span className="text-[11px] font-mono text-stone-400">Live Firestore Sync</span>
            </div>

            {loadingUsers ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-stone-400">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                <span>Loading user directory...</span>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-12 text-center text-xs text-stone-400">
                No matching user accounts found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50/80 dark:bg-stone-800/50 border-b border-stone-200 dark:border-stone-800 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      <th className="py-3 px-5">Person</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">User ID (UID)</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Last Login</th>
                      <th className="py-3 px-5">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80 text-xs">
                    {filteredUsers.map((person) => {
                      const personIsAdmin = isAdminEmail(person.email);
                      return (
                        <tr
                          key={person.uid}
                          className="hover:bg-stone-50/80 dark:hover:bg-stone-800/30 transition"
                        >
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              {person.photoURL ? (
                                <img
                                  src={person.photoURL}
                                  alt={person.displayName}
                                  className="w-9 h-9 rounded-full object-cover ring-1 ring-stone-200 dark:ring-stone-700 shrink-0"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">
                                  {(person.displayName || 'U').charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-bold text-stone-900 dark:text-stone-100 truncate">
                                  {person.displayName}
                                </p>
                                <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                                  @{person.username}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 font-mono text-stone-700 dark:text-stone-300">
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span>{person.email}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleCopy(person.uid)}
                              title="Copy Firebase User ID"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 font-mono text-[11px] text-stone-800 dark:text-stone-200 transition cursor-pointer"
                            >
                              <span className="max-w-[180px] truncate">{person.uid}</span>
                              {copiedId === person.uid ? (
                                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : (
                                <Copy className="w-3 h-3 text-stone-400 shrink-0" />
                              )}
                            </button>
                          </td>

                          <td className="py-3.5 px-4">
                            {personIsAdmin ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold uppercase">
                                <ShieldCheck className="w-3 h-3" />
                                Admin
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-[10px] font-semibold uppercase">
                                Member
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-stone-600 dark:text-stone-400 whitespace-nowrap">
                            {formatTimestamp(person.lastLoginAt || person.updatedAt)}
                          </td>

                          <td className="py-3.5 px-5 text-stone-500 dark:text-stone-400 whitespace-nowrap">
                            {formatTimestamp(person.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Login Activity Stream */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Recent Login Audit Log ({filteredLoginEvents.length})
                </h2>
              </div>
              <span className="text-[11px] font-mono text-stone-400">Immutable Sign-In Feed</span>
            </div>

            {loadingEvents ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-stone-400">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>Loading login sessions...</span>
              </div>
            ) : filteredLoginEvents.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-400 px-4">
                No new login audit events recorded yet. New logins appear here automatically in real time.
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800/80 max-h-96 overflow-y-auto">
                {filteredLoginEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-stone-50/70 dark:hover:bg-stone-800/30 transition"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-stone-900 dark:text-stone-100">
                          {ev.displayName || 'User'}
                        </span>
                        {ev.username && (
                          <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                            @{ev.username}
                          </span>
                        )}
                        <span className="text-stone-500 dark:text-stone-400 font-mono">
                          ({ev.email})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                        <span className="font-mono">UID: {ev.uid}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(ev.uid)}
                          className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                        >
                          {copiedId === ev.uid ? 'Copied' : 'Copy ID'}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-stone-500 dark:text-stone-400 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatTimestamp(ev.timestamp)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EVERY PLATFORM CHAT */}
      {activeTab === 'chats' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[580px]">
          {/* Left Pane: All Platform Conversations */}
          <div className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl flex flex-col overflow-hidden shadow-xs">
            <div className="p-4 border-b border-stone-100 dark:border-stone-800 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  placeholder="Search chats by user, UID, or message..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div className="flex items-center gap-1">
                {(['all', 'direct', 'trip', 'group'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setChatTypeFilter(type)}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold capitalize transition cursor-pointer ${
                      chatTypeFilter === type
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/80 max-h-[600px]">
              {loadingConversations ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-stone-400">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Loading all chats...</span>
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="py-12 text-center text-xs text-stone-400 px-4">
                  No conversations match your filter.
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isSelected = conv.id === selectedConvId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => setSelectedConvId(conv.id)}
                      className={`w-full text-left p-4 transition cursor-pointer space-y-1.5 ${
                        isSelected
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-l-4 border-emerald-600'
                          : 'hover:bg-stone-50 dark:hover:bg-stone-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                          {getConversationTitle(conv)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-[10px] font-mono uppercase text-stone-600 dark:text-stone-300 shrink-0">
                          {conv.type}
                        </span>
                      </div>

                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        {conv.lastMessage?.text
                          ? `${conv.lastMessage.senderName}: ${conv.lastMessage.text}`
                          : 'No messages yet'}
                      </p>

                      <div className="flex items-center justify-between text-[10px] text-stone-400 font-mono">
                        <span>{conv.participants?.length || 0} participants</span>
                        <span>{formatTimestamp(conv.updatedAt)}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Selected Conversation Inspector */}
          <div className="lg:col-span-8 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl flex flex-col overflow-hidden shadow-xs">
            {!selectedConversation ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-stone-400 space-y-2">
                <MessageSquare className="w-8 h-8 text-stone-300 dark:text-stone-700" />
                <p className="text-sm font-semibold text-stone-600 dark:text-stone-300">
                  Select any conversation to inspect messages
                </p>
                <p className="text-xs max-w-sm">
                  All direct, group, and trip conversations across the platform appear on the left.
                </p>
              </div>
            ) : (
              <>
                {/* Inspector Header */}
                <div className="p-5 border-b border-stone-100 dark:border-stone-800 space-y-3 bg-stone-50/50 dark:bg-stone-900/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                          {getConversationTitle(selectedConversation)}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase">
                          {selectedConversation.type}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-stone-400 mt-0.5">
                        Conversation ID: {selectedConversation.id}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Admin Audit View</span>
                    </span>
                  </div>

                  {/* Participant UID Chips */}
                  <div className="flex flex-wrap gap-2">
                    {(selectedConversation.participants || []).map((pid) => {
                      const snap = selectedConversation.participantSnapshots?.[pid];
                      const uDoc = usersById.get(pid);
                      const label = snap?.displayName || uDoc?.displayName || 'User';
                      const handle = snap?.username || uDoc?.username;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => handleCopy(pid)}
                          title={`Click to copy UID: ${pid}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-[11px] hover:border-emerald-400 transition cursor-pointer"
                        >
                          <UserIcon className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span className="font-semibold text-stone-800 dark:text-stone-200">
                            {label}
                          </span>
                          {handle && (
                            <span className="font-mono text-stone-400">@{handle}</span>
                          )}
                          <span className="font-mono text-[10px] text-stone-400 border-l border-stone-200 dark:border-stone-700 pl-1.5">
                            {copiedId === pid ? 'Copied!' : pid.slice(0, 10) + '…'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Messages Stream */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[480px]">
                  {loadingMessages ? (
                    <div className="py-12 flex items-center justify-center gap-2 text-xs text-stone-400">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                      <span>Loading conversation messages...</span>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-12 text-center text-xs text-stone-400">
                      This conversation has no messages yet.
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const senderProfile = usersById.get(msg.senderId);
                      return (
                        <div
                          key={msg.id}
                          className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/80 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-stone-900 dark:text-stone-100">
                                {msg.senderName || senderProfile?.displayName || 'Unknown'}
                              </span>
                              {(msg.senderUsername || senderProfile?.username) && (
                                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                  @{msg.senderUsername || senderProfile?.username}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCopy(msg.senderId)}
                                className="px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-stone-700 font-mono text-[10px] text-stone-600 dark:text-stone-300 hover:bg-stone-300 dark:hover:bg-stone-600 transition cursor-pointer"
                                title="Copy sender UID"
                              >
                                {copiedId === msg.senderId ? 'Copied UID' : `UID: ${msg.senderId.slice(0, 12)}…`}
                              </button>
                            </div>

                            <span className="font-mono text-stone-400">
                              {formatTimestamp(msg.createdAt)}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-stone-800 dark:text-stone-200 whitespace-pre-wrap leading-relaxed">
                            {msg.text}
                          </p>

                          {msg.card && (
                            <div className="p-2.5 rounded-xl bg-white dark:bg-stone-900 border border-emerald-200 dark:border-emerald-800/60 text-[11px] flex items-center gap-2">
                              {msg.card.type === 'timetable_entry' && <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />}
                              {msg.card.type === 'trip_invite' && <Compass className="w-4 h-4 text-indigo-600 shrink-0" />}
                              {msg.card.type === 'focus_window' && <Zap className="w-4 h-4 text-amber-600 shrink-0" />}
                              <div>
                                <span className="font-bold text-stone-800 dark:text-stone-200 block">
                                  Attached Card: {msg.card.title}
                                </span>
                                <span className="font-mono text-stone-400">{msg.card.type}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Read-Only Footer Notice */}
                <div className="px-5 py-3 border-t border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/90 flex items-center justify-between text-[11px] text-stone-500">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-stone-400" />
                    <span>Read-only audit mode — inspecting messages without altering read receipts.</span>
                  </div>
                  <span className="font-mono">{messages.length} messages</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
