import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  UserPlus,
  Clock,
  ShieldAlert,
  Search,
  Check,
  X,
  UserMinus,
  Ban,
  Unlock,
  AlertCircle,
  Loader2,
  Sparkles,
  Info,
  MessageSquare
} from 'lucide-react';
import {
  Friendship,
  BlockRecord,
  UserPublicSummary
} from '../types/friend';
import {
  searchUsers,
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  cancelFriendRequest,
  removeFriend,
  blockUser,
  unblockUser,
  subscribeToFriendships,
  subscribeToBlockedUsers
} from '../services/friendService';

type TabType = 'friends' | 'requests' | 'search' | 'blocked';

export const FriendsPage: React.FC = () => {
  const { user, userProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<TabType>('friends');
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [blocks, setBlocks] = useState<BlockRecord[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserPublicSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Action status / feedback
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Confirmation dialogs
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    type: 'removeFriend' | 'blockUser';
    targetUser: UserPublicSummary;
    friendshipId?: string;
  } | null>(null);

  // Real-time subscriptions
  useEffect(() => {
    if (!user) return;

    const unsubFriendships = subscribeToFriendships(
      user.uid,
      (list) => {
        setFriendships(list);
        setLoadingInitial(false);
      },
      (err) => {
        console.error('Subscription error (friendships):', err);
        setLoadingInitial(false);
      }
    );

    const unsubBlocks = subscribeToBlockedUsers(
      user.uid,
      (list) => {
        setBlocks(list);
      },
      (err) => {
        console.error('Subscription error (blocks):', err);
      }
    );

    return () => {
      unsubFriendships();
      unsubBlocks();
    };
  }, [user]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 4000);
    return () => clearTimeout(timer);
  }, [notification]);

  // Partitioned categories
  const acceptedFriends = useMemo(() => {
    return friendships.filter((f) => f.status === 'accepted');
  }, [friendships]);

  const incomingRequests = useMemo(() => {
    if (!user) return [];
    return friendships.filter((f) => f.status === 'pending' && f.addresseeId === user.uid);
  }, [friendships, user]);

  const outgoingRequests = useMemo(() => {
    if (!user) return [];
    return friendships.filter((f) => f.status === 'pending' && f.requesterId === user.uid);
  }, [friendships, user]);

  const blockedUserIds = useMemo(() => {
    return new Set(blocks.map((b) => b.blockedId));
  }, [blocks]);

  // Execute user search
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !searchQuery.trim()) return;

    setSearching(true);
    setHasSearched(true);
    try {
      const results = await searchUsers(searchQuery, user.uid);
      setSearchResults(results);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Error occurred while searching for users.'
      });
    } finally {
      setSearching(false);
    }
  };

  // Helper to determine relationship state with a user
  const getRelationshipStatus = (targetUid: string) => {
    if (blockedUserIds.has(targetUid)) {
      return { type: 'blocked' as const };
    }
    const friendship = friendships.find((f) => f.participants.includes(targetUid));
    if (!friendship) {
      return { type: 'none' as const };
    }
    if (friendship.status === 'accepted') {
      return { type: 'accepted' as const, friendshipId: friendship.id };
    }
    if (friendship.status === 'pending') {
      if (friendship.requesterId === user?.uid) {
        return { type: 'outgoing' as const, friendshipId: friendship.id };
      } else {
        return { type: 'incoming' as const, friendshipId: friendship.id };
      }
    }
    return { type: 'none' as const };
  };

  // Actions
  const handleSendRequest = async (targetUser: UserPublicSummary) => {
    if (!userProfile) return;
    setActionLoading(targetUser.uid);
    try {
      await sendFriendRequest(userProfile, targetUser);
      setNotification({
        type: 'success',
        message: `Friend request sent to @${targetUser.username}!`
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to send friend request.'
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleAcceptRequest = async (friendshipId: string, senderName: string) => {
    if (!user) return;
    setActionLoading(friendshipId);
    try {
      await acceptFriendRequest(friendshipId, user.uid);
      setNotification({
        type: 'success',
        message: `You are now friends with ${senderName}!`
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to accept friend request.'
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeclineRequest = async (friendshipId: string) => {
    if (!user) return;
    setActionLoading(friendshipId);
    try {
      await declineFriendRequest(friendshipId, user.uid);
      setNotification({
        type: 'success',
        message: 'Friend request declined.'
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to decline friend request.'
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelRequest = async (friendshipId: string) => {
    if (!user) return;
    setActionLoading(friendshipId);
    try {
      await cancelFriendRequest(friendshipId, user.uid);
      setNotification({
        type: 'success',
        message: 'Friend request cancelled.'
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to cancel request.'
      });
    } finally {
      setActionLoading(null);
    }
  };

  const executeRemoveFriend = async () => {
    if (!confirmDialog || !user || !confirmDialog.friendshipId) return;
    const { friendshipId, targetUser } = confirmDialog;
    setActionLoading(friendshipId);
    try {
      await removeFriend(friendshipId, user.uid);
      setNotification({
        type: 'success',
        message: `Removed @${targetUser.username} from your friends.`
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to remove friend.'
      });
    } finally {
      setActionLoading(null);
      setConfirmDialog(null);
    }
  };

  const executeBlockUser = async () => {
    if (!confirmDialog || !userProfile) return;
    const { targetUser } = confirmDialog;
    setActionLoading(targetUser.uid);
    try {
      await blockUser(userProfile, targetUser);
      setNotification({
        type: 'success',
        message: `@${targetUser.username} has been blocked.`
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to block user.'
      });
    } finally {
      setActionLoading(null);
      setConfirmDialog(null);
    }
  };

  const handleUnblockUser = async (targetUid: string, username: string) => {
    if (!user) return;
    setActionLoading(targetUid);
    try {
      await unblockUser(user.uid, targetUid);
      setNotification({
        type: 'success',
        message: `@${username} has been unblocked.`
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to unblock user.'
      });
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Stats Header */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                  Friends Zone
                </h1>
                <p className="text-xs sm:text-sm text-stone-500">
                  Connect with friends, manage requests, and control your trusted circle.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-2 text-xs">
            <div className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/60 flex items-center gap-2">
              <span className="font-bold text-stone-900 dark:text-stone-100">{acceptedFriends.length}</span>
              <span className="text-stone-500">Friends</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/60 flex items-center gap-2">
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{incomingRequests.length}</span>
              <span className="text-stone-500">Requests</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/60 flex items-center gap-2">
              <span className="font-bold text-stone-500">{blocks.length}</span>
              <span className="text-stone-500">Blocked</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-stone-100 dark:border-stone-800 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('friends')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'friends'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Friends ({acceptedFriends.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'requests'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Requests</span>
            {incomingRequests.length > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === 'requests' ? 'bg-white text-emerald-700' : 'bg-emerald-600 text-white'
              }`}>
                {incomingRequests.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'search'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>Find Users</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('blocked')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'blocked'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Blocked ({blocks.length})</span>
          </button>
        </div>
      </div>

      {/* Floating Feedback Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between shadow-md transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="p-1 hover:opacity-75 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: ACCEPTED FRIENDS */}
      {activeTab === 'friends' && (
        <div className="space-y-4">
          {loadingInitial ? (
            <div className="flex items-center justify-center p-12 text-stone-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" />
              <span>Loading friends...</span>
            </div>
          ) : acceptedFriends.length === 0 ? (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-12 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-400">
                <Users className="w-6 h-6" />
              </div>
              <div className="max-w-sm mx-auto space-y-1">
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  No friends added yet
                </h3>
                <p className="text-xs text-stone-500 leading-relaxed">
                  Search for classmates, colleagues, or travel partners to share your timetable and plan trips together.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('search')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search Users</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {acceptedFriends.map((friendship) => {
                const friend =
                  friendship.requesterId === user?.uid
                    ? friendship.addresseeSnapshot
                    : friendship.requesterSnapshot;

                return (
                  <div
                    key={friendship.id}
                    className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs hover:border-emerald-500/30 transition flex flex-col justify-between space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      {friend.photoURL ? (
                        <img
                          src={friend.photoURL}
                          alt={friend.displayName}
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-emerald-500/20"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-sm shadow-xs">
                          {friend.displayName ? friend.displayName.charAt(0).toUpperCase() : 'U'}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                          {friend.displayName}
                        </h4>
                        <p className="text-xs text-stone-500 font-mono truncate">
                          @{friend.username}
                        </p>
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                          <Check className="w-3 h-3" />
                          <span>Friends</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-stone-100 dark:border-stone-800/80">
                      <Link
                        to={`/chat?friendId=${friend.uid}`}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition shadow-2xs"
                        title="Chat with friend"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Message</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            isOpen: true,
                            type: 'removeFriend',
                            targetUser: friend,
                            friendshipId: friendship.id
                          })
                        }
                        disabled={actionLoading === friendship.id}
                        className="p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition"
                        title="Unfriend"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            isOpen: true,
                            type: 'blockUser',
                            targetUser: friend
                          })
                        }
                        disabled={actionLoading === friend.uid}
                        className="p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-stone-400 hover:text-red-600 dark:hover:text-red-400 transition"
                        title="Block user"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REQUESTS (INCOMING & OUTGOING) */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          {/* Incoming Requests Section */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Incoming Requests ({incomingRequests.length})
                </h3>
              </div>
              <span className="text-xs text-stone-400">People who want to be your friend</span>
            </div>

            {incomingRequests.length === 0 ? (
              <p className="text-xs text-stone-400 italic py-3 text-center">
                No incoming friend requests at the moment.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {incomingRequests.map((req) => {
                  const sender = req.requesterSnapshot;
                  const isLoading = actionLoading === req.id;
                  return (
                    <div key={req.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {sender.photoURL ? (
                          <img
                            src={sender.photoURL}
                            alt={sender.displayName}
                            className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/20"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                            {sender.displayName ? sender.displayName.charAt(0).toUpperCase() : 'U'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 truncate">
                            {sender.displayName}
                          </p>
                          <p className="text-[11px] text-stone-500 font-mono truncate">
                            @{sender.username}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAcceptRequest(req.id, sender.displayName)}
                          disabled={isLoading}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclineRequest(req.id)}
                          disabled={isLoading}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-600 dark:text-stone-300 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Outgoing Requests Section */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-stone-500" />
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Outgoing Requests ({outgoingRequests.length})
                </h3>
              </div>
              <span className="text-xs text-stone-400">Waiting for their confirmation</span>
            </div>

            {outgoingRequests.length === 0 ? (
              <p className="text-xs text-stone-400 italic py-3 text-center">
                You haven&apos;t sent any pending friend requests.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {outgoingRequests.map((req) => {
                  const recipient = req.addresseeSnapshot;
                  const isLoading = actionLoading === req.id;
                  return (
                    <div key={req.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {recipient.photoURL ? (
                          <img
                            src={recipient.photoURL}
                            alt={recipient.displayName}
                            className="w-10 h-10 rounded-full object-cover ring-2 ring-stone-200 dark:ring-stone-700"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-stone-300 dark:bg-stone-700 text-stone-800 dark:text-stone-200 font-bold flex items-center justify-center text-xs">
                            {recipient.displayName ? recipient.displayName.charAt(0).toUpperCase() : 'U'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 truncate">
                            {recipient.displayName}
                          </p>
                          <p className="text-[11px] text-stone-500 font-mono truncate">
                            @{recipient.username}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCancelRequest(req.id)}
                        disabled={isLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-600 dark:text-stone-300 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancel Request</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: USER SEARCH */}
      {activeTab === 'search' && (
        <div className="space-y-6">
          {/* Search Box */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Search Users by Handle or Email
              </h3>
              <p className="text-xs text-stone-500">
                Enter a username (e.g. &ldquo;alex&rdquo; or &ldquo;@alex&rdquo;) or an exact email address to find people.
              </p>
            </div>

            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by username or email..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition shadow-xs flex items-center gap-2 disabled:opacity-50"
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <span>Search</span>
                )}
              </button>
            </form>

            <div className="flex items-center gap-2 text-[11px] text-stone-400">
              <Info className="w-3.5 h-3.5 text-stone-400" />
              <span>
                Search searches registered handles and normalized emails. You will not see your own profile in search results.
              </span>
            </div>
          </div>

          {/* Results Area */}
          {hasSearched && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider px-1">
                Search Results ({searchResults.length})
              </h4>

              {searchResults.length === 0 ? (
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-8 text-center text-stone-500 text-xs space-y-1">
                  <p className="font-semibold text-stone-700 dark:text-stone-300">
                    No matching users found
                  </p>
                  <p>Check the spelling or try searching for another username or email.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {searchResults.map((result) => {
                    const status = getRelationshipStatus(result.uid);
                    const isLoading = actionLoading === result.uid;

                    return (
                      <div
                        key={result.uid}
                        className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {result.photoURL ? (
                            <img
                              src={result.photoURL}
                              alt={result.displayName}
                              className="w-11 h-11 rounded-full object-cover ring-2 ring-emerald-500/20"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-sm">
                              {result.displayName ? result.displayName.charAt(0).toUpperCase() : 'U'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                              {result.displayName}
                            </p>
                            <p className="text-xs text-stone-500 font-mono truncate">
                              @{result.username}
                            </p>
                          </div>
                        </div>

                        {/* Relationship state button */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {status.type === 'blocked' ? (
                            <span className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/50 text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1">
                              <Ban className="w-3 h-3" />
                              <span>Blocked</span>
                            </span>
                          ) : status.type === 'accepted' ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/50 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              <span>Friends</span>
                            </span>
                          ) : status.type === 'outgoing' ? (
                            <button
                              type="button"
                              onClick={() => handleCancelRequest(status.friendshipId)}
                              disabled={isLoading}
                              className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-[11px] font-semibold text-stone-600 dark:text-stone-300"
                            >
                              <span>Requested (Cancel)</span>
                            </button>
                          ) : status.type === 'incoming' ? (
                            <button
                              type="button"
                              onClick={() => handleAcceptRequest(status.friendshipId, result.displayName)}
                              disabled={isLoading}
                              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                            >
                              <span>Accept Request</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSendRequest(result)}
                                disabled={isLoading}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>Add Friend</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDialog({
                                    isOpen: true,
                                    type: 'blockUser',
                                    targetUser: result
                                  })
                                }
                                title="Block user"
                                className="p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-stone-400 hover:text-red-600 transition"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BLOCKED USERS */}
      {activeTab === 'blocked' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-500" />
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Blocked Users ({blocks.length})
              </h3>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Blocked users cannot send you friend requests, view your private timetables, or send you chat messages. Any previous friendship records are dissolved automatically.
            </p>
          </div>

          {blocks.length === 0 ? (
            <p className="text-xs text-stone-400 italic py-4 text-center">
              You haven&apos;t blocked any users.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {blocks.map((block) => {
                const target = block.blockedUserSnapshot;
                const isLoading = actionLoading === block.blockedId;
                return (
                  <div key={block.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {target.photoURL ? (
                        <img
                          src={target.photoURL}
                          alt={target.displayName}
                          className="w-10 h-10 rounded-full object-cover grayscale opacity-75"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-stone-300 dark:bg-stone-700 text-stone-700 dark:text-stone-300 font-bold flex items-center justify-center text-xs">
                          {target.displayName ? target.displayName.charAt(0).toUpperCase() : 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 truncate">
                          {target.displayName}
                        </p>
                        <p className="text-[11px] text-stone-500 font-mono truncate">
                          @{target.username}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUnblockUser(block.blockedId, target.username)}
                      disabled={isLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition"
                    >
                      <Unlock className="w-3.5 h-3.5 text-stone-500" />
                      <span>Unblock</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CONFIRMATION MODAL (Zero window.alert/confirm dependency) */}
      {confirmDialog && confirmDialog.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50">
                {confirmDialog.type === 'blockUser' ? (
                  <Ban className="w-5 h-5" />
                ) : (
                  <UserMinus className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {confirmDialog.type === 'blockUser' ? 'Block User?' : 'Remove Friend?'}
                </h3>
                <p className="text-xs text-stone-500">@{confirmDialog.targetUser.username}</p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              {confirmDialog.type === 'blockUser'
                ? `Are you sure you want to block @${confirmDialog.targetUser.username}? Any existing friendship will be removed, and they will not be able to contact you or view your timetables.`
                : `Are you sure you want to remove @${confirmDialog.targetUser.username} from your friends? They will lose access to your friends-only schedules.`}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={
                  confirmDialog.type === 'blockUser'
                    ? executeBlockUser
                    : executeRemoveFriend
                }
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition shadow-xs"
              >
                {confirmDialog.type === 'blockUser' ? 'Confirm Block' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
