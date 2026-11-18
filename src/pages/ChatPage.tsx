import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  MessageSquare,
  Send,
  Plus,
  Search,
  Users,
  Compass,
  Calendar,
  Clock,
  Sparkles,
  Check,
  CheckCheck,
  Trash2,
  Paperclip,
  X,
  AlertCircle,
  Loader2,
  ArrowLeft,
  User,
  Shield,
  Smile,
  Zap,
  Info,
  CalendarCheck
} from 'lucide-react';
import {
  Conversation,
  ChatMessage,
  ChatCard,
  ConversationType
} from '../types/chat';
import { Friendship, UserPublicSummary } from '../types/friend';
import { Trip } from '../types/trip';
import { TimetableEntry } from '../types/timetable';
import {
  subscribeToUserConversations,
  subscribeToMessages,
  sendMessage,
  markConversationRead,
  setTypingStatus,
  deleteChatMessage,
  getOrCreateDirectConversation,
  getOrCreateTripConversation
} from '../services/chatService';
import { subscribeToFriendships } from '../services/friendService';
import { subscribeToUserTrips } from '../services/tripService';
import { getOrCreateUserTimetable } from '../services/timetableService';

export const ChatPage: React.FC = () => {
  const { user, userProfile } = useAuth();
  const { conversationId: routeConvId } = useParams<{ conversationId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Conversations state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(routeConvId || null);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [convFilter, setConvFilter] = useState<'all' | 'direct' | 'trip'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Messages state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // New Chat Modal & Selection
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [friendsList, setFriendsList] = useState<Friendship[]>([]);
  const [tripsList, setTripsList] = useState<Trip[]>([]);

  // Card Attachment Picker Modal
  const [isCardPickerOpen, setIsCardPickerOpen] = useState(false);
  const [cardPickerTab, setCardPickerTab] = useState<'timetable' | 'trip' | 'focus'>('timetable');
  const [userTimetableEntries, setUserTimetableEntries] = useState<TimetableEntry[]>([]);
  const [selectedCardToAttach, setSelectedCardToAttach] = useState<ChatCard | null>(null);

  // Typing tracking
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of messages
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  // 1. Subscribe to user conversations
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToUserConversations(
      user.uid,
      (convs) => {
        setConversations(convs);
        setLoadingConversations(false);
      },
      (err) => {
        console.error('Conversations listener error:', err);
        setLoadingConversations(false);
      }
    );
    return () => unsub();
  }, [user]);

  // 2. Subscribe to user friends & trips for new chat picker
  useEffect(() => {
    if (!user) return;
    const unsubFriends = subscribeToFriendships(
      user.uid,
      (friends) => {
        const accepted = friends.filter((f) => f.status === 'accepted');
        setFriendsList(accepted);
      }
    );
    const unsubTrips = subscribeToUserTrips(
      user.uid,
      (trips) => {
        setTripsList(trips);
      }
    );
    return () => {
      unsubFriends();
      unsubTrips();
    };
  }, [user]);

  // 3. Handle query params ?friendId= or ?tripId= for quick deep-linking
  useEffect(() => {
    if (!user || !userProfile) return;
    const targetFriendId = searchParams.get('friendId');
    const targetTripId = searchParams.get('tripId');

    const initializeDeepLink = async () => {
      if (targetFriendId && friendsList.length > 0) {
        const friendship = friendsList.find((f) => f.participants.includes(targetFriendId));
        if (friendship) {
          const friendSnapshot =
            friendship.requesterId === user.uid
              ? friendship.addresseeSnapshot
              : friendship.requesterSnapshot;

          try {
            const cid = await getOrCreateDirectConversation(
              {
                uid: user.uid,
                displayName: userProfile.displayName,
                username: userProfile.username,
                photoURL: userProfile.photoURL
              },
              friendSnapshot
            );
            setSelectedConvId(cid);
          } catch (err) {
            console.error('Could not open direct chat:', err);
          }
        }
      } else if (targetTripId && tripsList.length > 0) {
        const trip = tripsList.find((t) => t.id === targetTripId);
        if (trip) {
          try {
            const cid = await getOrCreateTripConversation(trip, {
              uid: user.uid,
              displayName: userProfile.displayName,
              username: userProfile.username,
              photoURL: userProfile.photoURL
            });
            setSelectedConvId(cid);
          } catch (err) {
            console.error('Could not open trip chat:', err);
          }
        }
      }
    };

    initializeDeepLink();
  }, [user, userProfile, searchParams, friendsList, tripsList]);

  // 4. Update route selection when route param changes
  useEffect(() => {
    if (routeConvId) {
      setSelectedConvId(routeConvId);
    }
  }, [routeConvId]);

  // 5. Subscribe to messages of active conversation
  useEffect(() => {
    if (!selectedConvId || !user) {
      setMessages([]);
      return;
    }

    setLoadingMessages(true);
    const unsub = subscribeToMessages(
      selectedConvId,
      (msgs) => {
        setMessages(msgs);
        setLoadingMessages(false);
        // Mark as read
        const unreadIds = msgs
          .filter((m) => m.senderId !== user.uid && (!m.readBy || !m.readBy.includes(user.uid)))
          .map((m) => m.id);
        markConversationRead(selectedConvId, user.uid, unreadIds);
        setTimeout(() => scrollToBottom('auto'), 50);
      },
      (err) => {
        console.error('Messages listener error:', err);
        setLoadingMessages(false);
      }
    );

    return () => unsub();
  }, [selectedConvId, user]);

  // 6. Load user timetable entries for card sharing
  useEffect(() => {
    if (!user || !isCardPickerOpen) return;
    const fetchTimetable = async () => {
      try {
        const tt = await getOrCreateUserTimetable(user.uid);
        if (tt?.entries) {
          setUserTimetableEntries(tt.entries);
        }
      } catch (err) {
        console.warn('Could not load timetable for card sharing:', err);
      }
    };
    fetchTimetable();
  }, [user, isCardPickerOpen]);

  // Active conversation object
  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === selectedConvId) || null;
  }, [conversations, selectedConvId]);

  // Participant info for active direct chat
  const activeChatPartner = useMemo(() => {
    if (!activeConversation || !user) return null;
    if (activeConversation.type !== 'direct') return null;
    const otherUid = activeConversation.participants.find((p) => p !== user.uid);
    if (!otherUid || !activeConversation.participantSnapshots) return null;
    return activeConversation.participantSnapshots[otherUid] || null;
  }, [activeConversation, user]);

  // Typing indicator check
  const isPartnerTyping = useMemo(() => {
    if (!activeConversation || !user || !activeConversation.typing) return false;
    return Object.entries(activeConversation.typing).some(
      ([uid, isTyping]) => uid !== user.uid && isTyping
    );
  }, [activeConversation, user]);

  // Filtered conversations list
  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      // Type filter
      if (convFilter === 'direct' && c.type !== 'direct') return false;
      if (convFilter === 'trip' && c.type !== 'trip' && c.type !== 'group') return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (c.title && c.title.toLowerCase().includes(q)) return true;
        if (c.participantSnapshots) {
          const match = Object.values(c.participantSnapshots).some(
            (snap) =>
              snap.displayName?.toLowerCase().includes(q) ||
              snap.username?.toLowerCase().includes(q)
          );
          if (match) return true;
        }
        return false;
      }

      return true;
    });
  }, [conversations, convFilter, searchQuery]);

  // Send Message Handler
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedConvId || !user || !userProfile) return;
    if (!inputText.trim() && !selectedCardToAttach) return;

    setSending(true);
    setSendError(null);

    try {
      await sendMessage(
        selectedConvId,
        {
          uid: user.uid,
          displayName: userProfile.displayName,
          username: userProfile.username,
          photoURL: userProfile.photoURL
        },
        inputText,
        selectedCardToAttach || undefined
      );

      setInputText('');
      setSelectedCardToAttach(null);

      // Stop typing
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      setTypingStatus(selectedConvId, user.uid, false);

      setTimeout(() => scrollToBottom('smooth'), 100);
    } catch (err: any) {
      setSendError(err.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  // Typing status trigger
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    if (!selectedConvId || !user) return;

    setTypingStatus(selectedConvId, user.uid, true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setTypingStatus(selectedConvId, user.uid, false);
    }, 2000);
  };

  // Keyboard shortcut: Enter to send, Shift+Enter for newline
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Start direct chat with friend
  const handleStartFriendChat = async (friend: UserPublicSummary) => {
    if (!user || !userProfile) return;
    try {
      const cid = await getOrCreateDirectConversation(
        {
          uid: user.uid,
          displayName: userProfile.displayName,
          username: userProfile.username,
          photoURL: userProfile.photoURL
        },
        friend
      );
      setSelectedConvId(cid);
      setIsNewChatModalOpen(false);
    } catch (err: any) {
      console.error('Error starting friend chat:', err);
    }
  };

  // Start trip group chat
  const handleStartTripChat = async (trip: Trip) => {
    if (!user || !userProfile) return;
    try {
      const cid = await getOrCreateTripConversation(trip, {
        uid: user.uid,
        displayName: userProfile.displayName,
        username: userProfile.username,
        photoURL: userProfile.photoURL
      });
      setSelectedConvId(cid);
      setIsNewChatModalOpen(false);
    } catch (err: any) {
      console.error('Error starting trip chat:', err);
    }
  };

  return (
    <div className="h-[calc(100vh-8.5rem)] min-h-[550px] max-w-7xl mx-auto flex rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-sm overflow-hidden">
      {/* ========================================================
          LEFT COLUMN: CONVERSATION LIST & SEARCH
          ======================================================== */}
      <div
        className={`w-full md:w-80 lg:w-96 flex flex-col border-r border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 ${
          selectedConvId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Top Header & New Chat button */}
        <div className="p-4 border-b border-stone-200 dark:border-stone-800 space-y-3 bg-white dark:bg-stone-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <span>Chat &amp; Channels</span>
                </h1>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                  Stage 5 Real-Time Active
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsNewChatModalOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
              title="Start a new chat with a friend or trip group"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-stone-400" />
            <input
              type="text"
              placeholder="Search conversations & friends..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setConvFilter('all')}
              className={`flex-1 py-1 rounded-lg text-center transition ${
                convFilter === 'all'
                  ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              All ({conversations.length})
            </button>
            <button
              type="button"
              onClick={() => setConvFilter('direct')}
              className={`flex-1 py-1 rounded-lg text-center transition ${
                convFilter === 'direct'
                  ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              1-on-1
            </button>
            <button
              type="button"
              onClick={() => setConvFilter('trip')}
              className={`flex-1 py-1 rounded-lg text-center transition ${
                convFilter === 'trip'
                  ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              Trips
            </button>
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/60">
          {loadingConversations ? (
            <div className="p-8 text-center text-xs text-stone-400 space-y-2">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-600" />
              <p>Loading channels...</p>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-400 space-y-3">
              <MessageSquare className="w-8 h-8 mx-auto text-stone-300 dark:text-stone-700" />
              <p className="font-semibold text-stone-600 dark:text-stone-400">
                {searchQuery ? 'No matching conversations' : 'No conversations yet'}
              </p>
              <p className="text-[11px] leading-relaxed">
                Connect with confirmed friends from your Friends Zone or open a Collaborative Trip channel.
              </p>
              <button
                type="button"
                onClick={() => setIsNewChatModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start First Chat</span>
              </button>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === selectedConvId;
              const isTrip = conv.type === 'trip';
              const unread = (user && conv.unreadCounts?.[user.uid]) || 0;

              // Find partner snapshot for direct chat
              let displayTitle = conv.title || 'Conversation';
              let displaySubtitle = '';
              let avatarUrl = '';

              if (!isTrip && conv.participantSnapshots && user) {
                const otherUid = conv.participants.find((p) => p !== user.uid);
                if (otherUid && conv.participantSnapshots[otherUid]) {
                  const partner = conv.participantSnapshots[otherUid];
                  displayTitle = partner.displayName || 'Friend';
                  displaySubtitle = `@${partner.username}`;
                  avatarUrl = partner.photoURL || '';
                }
              }

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setSelectedConvId(conv.id);
                    navigate(`/chat/${conv.id}`, { replace: true });
                  }}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-l-4 border-emerald-600'
                      : 'hover:bg-stone-100/80 dark:hover:bg-stone-800/50'
                  }`}
                >
                  {/* Avatar */}
                  <div className="relative shrink-0 mt-0.5">
                    {isTrip ? (
                      <div className="w-10 h-10 rounded-2xl bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold shadow-xs">
                        <Compass className="w-5 h-5" />
                      </div>
                    ) : avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayTitle}
                        className="w-10 h-10 rounded-2xl object-cover ring-2 ring-emerald-500/20"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shadow-xs">
                        {displayTitle.charAt(0).toUpperCase()}
                      </div>
                    )}

                    {/* Unread badge indicator */}
                    {unread > 0 && (
                      <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-black leading-none animate-pulse">
                        {unread}
                      </span>
                    )}
                  </div>

                  {/* Channel details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h2 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                        {displayTitle}
                      </h2>
                      {conv.lastMessage?.createdAt && (
                        <span className="text-[10px] text-stone-400 font-mono shrink-0">
                          {conv.lastMessage.createdAt.toDate
                            ? conv.lastMessage.createdAt.toDate().toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : 'Just now'}
                        </span>
                      )}
                    </div>

                    {displaySubtitle && (
                      <p className="text-[10px] text-stone-500 font-mono truncate">
                        {displaySubtitle}
                      </p>
                    )}

                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                        {conv.typing &&
                        user &&
                        Object.entries(conv.typing).some(([u, t]) => u !== user.uid && t) ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold italic animate-pulse">
                            typing...
                          </span>
                        ) : conv.lastMessage?.text ? (
                          conv.lastMessage.text
                        ) : (
                          <span className="italic opacity-60">No messages yet</span>
                        )}
                      </p>

                      {unread > 0 && (
                        <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0 ml-1" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ========================================================
          RIGHT COLUMN: ACTIVE CHAT CONVERSATION FEED
          ======================================================== */}
      <div
        className={`flex-1 flex-col bg-white dark:bg-stone-900 ${
          selectedConvId ? 'flex' : 'hidden md:flex'
        }`}
      >
        {activeConversation ? (
          <>
            {/* Active Chat Top Header */}
            <div className="p-3.5 sm:p-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3 bg-white/95 dark:bg-stone-900/95 backdrop-blur-xs">
              <div className="flex items-center gap-3 min-w-0">
                {/* Mobile back button */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConvId(null);
                    navigate('/chat', { replace: true });
                  }}
                  className="md:hidden p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                {/* Avatar */}
                {activeConversation.type === 'trip' ? (
                  <div className="w-10 h-10 rounded-2xl bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold shrink-0">
                    <Compass className="w-5 h-5" />
                  </div>
                ) : activeChatPartner?.photoURL ? (
                  <img
                    src={activeChatPartner.photoURL}
                    alt={activeChatPartner.displayName}
                    className="w-10 h-10 rounded-2xl object-cover ring-2 ring-emerald-500/20 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {(activeChatPartner?.displayName || activeConversation.title || 'C')
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                      {activeChatPartner
                        ? activeChatPartner.displayName
                        : activeConversation.title || 'Group Channel'}
                    </h2>
                    {activeConversation.type === 'trip' && (
                      <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono text-[10px] font-bold">
                        Trip Group
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 truncate">
                    {isPartnerTyping ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold italic animate-pulse">
                        typing a response...
                      </span>
                    ) : activeChatPartner ? (
                      <span>@{activeChatPartner.username} • Verified Friend</span>
                    ) : (
                      <span>{activeConversation.participants.length} trip participants</span>
                    )}
                  </p>
                </div>
              </div>

              {/* Quick Navigation buttons */}
              <div className="flex items-center gap-2 shrink-0">
                {activeConversation.type === 'trip' && activeConversation.tripId ? (
                  <Link
                    to="/trips"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-300 transition"
                  >
                    <Compass className="w-3.5 h-3.5 text-teal-600" />
                    <span className="hidden sm:inline">View Trip</span>
                  </Link>
                ) : (
                  <Link
                    to="/timetable"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-300 transition"
                  >
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="hidden sm:inline">Compare Timetable</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Message Feed Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-stone-50/40 dark:bg-stone-950/30">
              {loadingMessages ? (
                <div className="py-12 text-center text-xs text-stone-400 space-y-2">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-600" />
                  <p>Loading conversation messages...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-16 text-center space-y-3 max-w-sm mx-auto">
                  <div className="w-12 h-12 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-xs">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-stone-800 dark:text-stone-200">
                    Start of this secure conversation
                  </h3>
                  <p className="text-xs text-stone-500 leading-relaxed">
                    Messages are delivered in real time. You can chat freely or attach interactive
                    timetable slots, trip details, and focus windows using the card button below.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === user?.uid;
                  const timeFormatted = msg.createdAt?.toDate
                    ? msg.createdAt.toDate().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                    : 'Just now';

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} space-y-1`}
                    >
                      {/* Sender label for group chat */}
                      {!isMine && activeConversation.type !== 'direct' && (
                        <span className="text-[10px] font-bold text-stone-500 pl-2">
                          {msg.senderName}
                        </span>
                      )}

                      {/* Main Message Bubble */}
                      <div
                        className={`max-w-[85%] sm:max-w-md p-3.5 rounded-2xl shadow-xs space-y-2 transition-all ${
                          isMine
                            ? 'bg-emerald-600 text-white rounded-br-xs'
                            : 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700/80 rounded-bl-xs'
                        }`}
                      >
                        {/* Message Text */}
                        {msg.text && (
                          <p className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed break-words">
                            {msg.text}
                          </p>
                        )}

                        {/* Interactive Attached Card */}
                        {msg.card && (
                          <div
                            className={`p-3 rounded-xl border text-xs space-y-2 ${
                              isMine
                                ? 'bg-emerald-700/60 border-emerald-500/80 text-white'
                                : 'bg-stone-50 dark:bg-stone-900/90 border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px]">
                              {msg.card.type === 'timetable_entry' ? (
                                <>
                                  <Calendar className="w-3.5 h-3.5 text-amber-300 dark:text-amber-400" />
                                  <span>Timetable Class Card</span>
                                </>
                              ) : msg.card.type === 'trip_invite' ? (
                                <>
                                  <Compass className="w-3.5 h-3.5 text-teal-300 dark:text-teal-400" />
                                  <span>Trip Invitation Card</span>
                                </>
                              ) : (
                                <>
                                  <Zap className="w-3.5 h-3.5 text-indigo-300 dark:text-indigo-400" />
                                  <span>Focus Window Opportunity</span>
                                </>
                              )}
                            </div>

                            <p className="font-bold text-xs">{msg.card.title}</p>

                            {/* Card Payload Details */}
                            {msg.card.type === 'timetable_entry' && (
                              <div className="text-[11px] opacity-90 space-y-0.5 font-mono">
                                <p>
                                  {(msg.card.payload as any).dayOfWeek} •{' '}
                                  {(msg.card.payload as any).startTime} –{' '}
                                  {(msg.card.payload as any).endTime}
                                </p>
                                {(msg.card.payload as any).room && (
                                  <p>Room: {(msg.card.payload as any).room}</p>
                                )}
                              </div>
                            )}

                            {msg.card.type === 'trip_invite' && (
                              <div className="text-[11px] opacity-90 space-y-1">
                                <p>Destination: {(msg.card.payload as any).destination}</p>
                                <p className="font-mono text-[10px]">
                                  {(msg.card.payload as any).startDate} →{' '}
                                  {(msg.card.payload as any).endDate}
                                </p>
                              </div>
                            )}

                            {msg.card.type === 'focus_window' && (
                              <p className="text-[11px] opacity-90 leading-tight">
                                {(msg.card.payload as any).rationale}
                              </p>
                            )}

                            {/* Action Link inside Card */}
                            <div className="pt-1 flex items-center justify-end">
                              {msg.card.type === 'timetable_entry' ? (
                                <Link
                                  to="/timetable"
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                    isMine
                                      ? 'bg-white text-emerald-800'
                                      : 'bg-emerald-600 text-white'
                                  }`}
                                >
                                  View in Timetable
                                </Link>
                              ) : msg.card.type === 'trip_invite' ? (
                                <Link
                                  to="/trips"
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                    isMine ? 'bg-white text-teal-800' : 'bg-teal-600 text-white'
                                  }`}
                                >
                                  Open Trip Details
                                </Link>
                              ) : (
                                <Link
                                  to="/"
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                    isMine ? 'bg-white text-indigo-800' : 'bg-indigo-600 text-white'
                                  }`}
                                >
                                  Open Home Planner
                                </Link>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Timestamp & Read Receipt */}
                        <div
                          className={`flex items-center justify-end gap-1.5 text-[9px] ${
                            isMine ? 'text-emerald-100' : 'text-stone-400'
                          }`}
                        >
                          <span>{timeFormatted}</span>
                          {isMine && (
                            <span>
                              {msg.readBy && msg.readBy.length > 1 ? (
                                <CheckCheck className="w-3.5 h-3.5 text-white" />
                              ) : (
                                <Check className="w-3 h-3 text-emerald-200" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Card Preview Banner (if currently attached to draft) */}
            {selectedCardToAttach && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/70 border-t border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-semibold">Attached Card:</span>
                  <span className="font-bold underline">{selectedCardToAttach.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCardToAttach(null)}
                  className="p-1 text-emerald-700 dark:text-emerald-300 hover:opacity-75"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Error banner if rate limit or send failed */}
            {sendError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/70 border-t border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{sendError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSendError(null)}
                  className="p-1 hover:opacity-75"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Input Composer Bar */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 sm:p-4 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-end gap-2"
            >
              {/* Attach Rich Card button */}
              <button
                type="button"
                onClick={() => setIsCardPickerOpen(true)}
                className={`p-2.5 rounded-xl border transition cursor-pointer ${
                  selectedCardToAttach
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                    : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300'
                }`}
                title="Attach an interactive Timetable Slot or Trip Card"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              {/* Textarea Input */}
              <textarea
                value={inputText}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Type a message... (Press Enter to send, Shift+Enter for new line)"
                rows={1}
                className="flex-1 max-h-32 min-h-[42px] px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs sm:text-sm resize-none focus:ring-2 focus:ring-emerald-500/40"
              />

              {/* Send Button */}
              <button
                type="submit"
                disabled={sending || (!inputText.trim() && !selectedCardToAttach)}
                className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-50 active:scale-95 cursor-pointer shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </button>
            </form>
          </>
        ) : (
          /* Empty Chat View State */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-xs">
              <MessageSquare className="w-8 h-8" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                Select a Conversation to Start Chatting
              </h2>
              <p className="text-xs text-stone-500 leading-relaxed">
                Stage 5 brings instant real-time messaging, multi-user trip channels, read receipts,
                and interactive card sharing with timetable overlap synchronization.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsNewChatModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition"
            >
              <Plus className="w-4 h-4" />
              <span>Start New Conversation</span>
            </button>
          </div>
        )}
      </div>

      {/* ========================================================
          MODAL: START NEW CHAT (FRIENDS & TRIPS PICKER)
          ======================================================== */}
      {isNewChatModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Start a New Conversation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewChatModalOpen(false)}
                className="p-1 hover:opacity-75 text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-500 leading-relaxed">
              Pick a confirmed friend from your Friends Zone or open a group channel for one of your Collaborative Trips.
            </p>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {/* Friends section */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block font-mono">
                  Confirmed Friends ({friendsList.length})
                </span>
                {friendsList.length === 0 ? (
                  <p className="text-xs text-stone-400 italic">
                    No confirmed friends yet. Add friends via the Friends Zone first!
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {friendsList.map((f) => {
                      const friendSnap =
                        f.requesterId === user?.uid ? f.addresseeSnapshot : f.requesterSnapshot;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleStartFriendChat(friendSnap)}
                          className="w-full p-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 hover:border-emerald-500/80 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center justify-between transition cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2.5">
                            {friendSnap.photoURL ? (
                              <img
                                src={friendSnap.photoURL}
                                alt={friendSnap.displayName}
                                className="w-8 h-8 rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                                {friendSnap.displayName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                                {friendSnap.displayName}
                              </p>
                              <p className="text-[10px] text-stone-400 font-mono">
                                @{friendSnap.username}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            Message
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Collaborative Trips section */}
              <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block font-mono">
                  Your Collaborative Trips ({tripsList.length})
                </span>
                {tripsList.length === 0 ? (
                  <p className="text-xs text-stone-400 italic">No trips planned yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {tripsList.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleStartTripChat(t)}
                        className="w-full p-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 hover:border-teal-500/80 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center justify-between transition cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold">
                            <Compass className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                              {t.title}
                            </p>
                            <p className="text-[10px] text-stone-400">
                              {t.destination} • {t.participantIds.length} members
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400">
                          Open Group
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: RICH CARD ATTACHMENT PICKER
          ======================================================== */}
      {isCardPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Attach an Interactive Card
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCardPickerOpen(false)}
                className="p-1 hover:opacity-75 text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Card Type Selector */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCardPickerTab('timetable')}
                className={`flex-1 py-1.5 rounded-lg text-center transition ${
                  cardPickerTab === 'timetable'
                    ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Timetable Class
              </button>
              <button
                type="button"
                onClick={() => setCardPickerTab('trip')}
                className={`flex-1 py-1.5 rounded-lg text-center transition ${
                  cardPickerTab === 'trip'
                    ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Collaborative Trip
              </button>
            </div>

            {/* List options */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {cardPickerTab === 'timetable' && (
                <>
                  {userTimetableEntries.length === 0 ? (
                    <div className="p-6 text-center text-xs text-stone-400">
                      <p>No timetable classes saved yet.</p>
                      <Link to="/timetable" className="text-emerald-600 underline font-bold mt-1 block">
                        Add classes in Timetable page
                      </Link>
                    </div>
                  ) : (
                    userTimetableEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setSelectedCardToAttach({
                            type: 'timetable_entry',
                            title: `${entry.subject} (${entry.dayOfWeek})`,
                            payload: {
                              dayOfWeek: entry.dayOfWeek,
                              startTime: entry.startTime,
                              endTime: entry.endTime,
                              subject: entry.subject,
                              room: entry.room || entry.location,
                              teacher: entry.teacher
                            }
                          });
                          setIsCardPickerOpen(false);
                        }}
                        className="w-full p-3 rounded-2xl border border-stone-200 dark:border-stone-700 hover:border-emerald-500 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center justify-between text-left text-xs transition cursor-pointer"
                      >
                        <div>
                          <p className="font-bold text-stone-900 dark:text-stone-100">
                            {entry.subject}
                          </p>
                          <p className="text-[11px] text-stone-500 font-mono">
                            {entry.dayOfWeek} • {entry.startTime} – {entry.endTime}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-600">Attach</span>
                      </button>
                    ))
                  )}
                </>
              )}

              {cardPickerTab === 'trip' && (
                <>
                  {tripsList.length === 0 ? (
                    <div className="p-6 text-center text-xs text-stone-400">
                      <p>No trips planned yet.</p>
                      <Link to="/trips" className="text-teal-600 underline font-bold mt-1 block">
                        Create a trip first
                      </Link>
                    </div>
                  ) : (
                    tripsList.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedCardToAttach({
                            type: 'trip_invite',
                            title: t.title,
                            payload: {
                              tripId: t.id,
                              title: t.title,
                              destination: t.destination,
                              startDate: t.startDate,
                              endDate: t.endDate
                            }
                          });
                          setIsCardPickerOpen(false);
                        }}
                        className="w-full p-3 rounded-2xl border border-stone-200 dark:border-stone-700 hover:border-teal-500 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center justify-between text-left text-xs transition cursor-pointer"
                      >
                        <div>
                          <p className="font-bold text-stone-900 dark:text-stone-100">{t.title}</p>
                          <p className="text-[11px] text-stone-500">
                            {t.destination} ({t.startDate} – {t.endDate})
                          </p>
                        </div>
                        <span className="text-[11px] font-bold text-teal-600">Attach</span>
                      </button>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
