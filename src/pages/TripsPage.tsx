import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Compass,
  MapPin,
  Calendar,
  Users,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  Check,
  X,
  ChevronRight,
  Luggage,
  CalendarCheck,
  Tag,
  Edit2,
  Loader2,
  ExternalLink,
  MessageCircle
} from 'lucide-react';
import {
  Trip,
  ItineraryItem,
  PackingItem,
  TripStatus
} from '../types/trip';
import { Friendship } from '../types/friend';
import { UserTimetable } from '../types/timetable';
import { subscribeToFriendships } from '../services/friendService';
import {
  getOrCreateUserTimetable,
  subscribeToUserTimetable
} from '../services/timetableService';
import {
  subscribeToUserTrips,
  createTrip,
  updateTripDetails,
  inviteFriendsToTrip,
  respondToTripInvitation,
  addItineraryItem,
  toggleItineraryItem,
  deleteItineraryItem,
  addPackingItem,
  togglePackingItem,
  deletePackingItem,
  deleteTrip,
  findTripScheduleConflicts,
  syncTripToTimetable,
  calculateTripDays,
  getTripDateList
} from '../services/tripService';

// Curated 2026 Cultural & Long Weekend Bridge Opportunities
const CURATED_LONG_WEEKENDS = [
  {
    title: 'Holi & Spring Long Weekend',
    destination: 'Jaipur / Pushkar, Rajasthan',
    startDate: '2026-03-03',
    endDate: '2026-03-06',
    holidays: ['Holi', 'Spring Festival'],
    rationale: 'Holi falls on Wednesday; combine with Thursday-Friday for a 5-day vibrant spring escape.'
  },
  {
    title: 'Eid al-Fitr & Spring Break',
    destination: 'Kerala Backwaters & Munnar',
    startDate: '2026-03-20',
    endDate: '2026-03-23',
    holidays: ['Eid al-Fitr Holiday'],
    rationale: 'Celebrate Eid with tranquil backwaters and tea plantations over a scenic 4-day weekend.'
  },
  {
    title: 'Independence Day Monsoon Trek',
    destination: 'Coorg & Western Ghats',
    startDate: '2026-08-14',
    endDate: '2026-08-17',
    holidays: ['Independence Day', 'Weekend Bridge'],
    rationale: 'Monsoon lush greenery in full bloom. Perfect 4-day road trip & hiking getaway.'
  },
  {
    title: 'Diwali & Festival of Lights Holiday',
    destination: 'Udaipur / Goa Coastline',
    startDate: '2026-11-06',
    endDate: '2026-11-10',
    holidays: ['Diwali', 'Bhai Dooj', 'Govardhan Puja'],
    rationale: 'Prime 5-day festival break. Ideal for a collaborative friend vacation before end-of-year exams.'
  },
  {
    title: 'Year-End Winter Holiday',
    destination: 'Manali & Solang Valley, Himachal',
    startDate: '2026-12-25',
    endDate: '2026-12-29',
    holidays: ['Christmas', 'Winter Break'],
    rationale: 'Snowfall season in Himachal with outdoor winter sports and cozy mountain retreats.'
  }
];

export const TripsPage: React.FC = () => {
  const { user, userProfile } = useAuth();

  // Trips real-time state
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);

  // Accepted friends list for inviting
  const [acceptedFriendships, setAcceptedFriendships] = useState<Friendship[]>([]);

  // User's own timetable for conflict detection & sync
  const [userTimetable, setUserTimetable] = useState<UserTimetable | null>(null);

  // Active view tab
  const [activeTab, setActiveTab] = useState<'my-trips' | 'invites' | 'opportunities'>('my-trips');

  // Selected trip for details modal / workspace
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);

  // Modal states
  const [isNewTripModalOpen, setIsNewTripModalOpen] = useState(false);
  const [isInviteFriendsOpen, setIsInviteFriendsOpen] = useState(false);
  const [selectedFriendsToInvite, setSelectedFriendsToInvite] = useState<string[]>([]);

  // New Trip form state
  const [tripFormTitle, setTripFormTitle] = useState('');
  const [tripFormDestination, setTripFormDestination] = useState('');
  const [tripFormStartDate, setTripFormStartDate] = useState('');
  const [tripFormEndDate, setTripFormEndDate] = useState('');
  const [tripFormNotes, setTripFormNotes] = useState('');
  const [tripFormHolidays, setTripFormHolidays] = useState<string[]>([]);
  const [tripFormFriends, setTripFormFriends] = useState<string[]>([]);
  const [savingTrip, setSavingTrip] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Itinerary item form state
  const [itineraryDate, setItineraryDate] = useState('');
  const [itineraryTime, setItineraryTime] = useState('10:00');
  const [itineraryTitle, setItineraryTitle] = useState('');
  const [itineraryLocation, setItineraryLocation] = useState('');
  const [itineraryCategory, setItineraryCategory] = useState<'activity' | 'travel' | 'food' | 'stay' | 'sightseeing'>('sightseeing');
  const [addingItinerary, setAddingItinerary] = useState(false);

  // Packing item form state
  const [packingItemText, setPackingItemText] = useState('');
  const [packingCategory, setPackingCategory] = useState<'essentials' | 'clothing' | 'electronics' | 'documents' | 'toiletries' | 'other'>('essentials');

  // Notifications / Feedback toast
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [syncingTimetable, setSyncingTimetable] = useState(false);

  // Auto-dismiss notification
  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => setNotification(null), 3500);
    return () => clearTimeout(t);
  }, [notification]);

  // Load and subscribe to real-time trips
  useEffect(() => {
    if (!user) return;
    setLoadingTrips(true);
    const unsub = subscribeToUserTrips(
      user.uid,
      (fetchedTrips) => {
        setTrips(fetchedTrips);
        setLoadingTrips(false);
        // If a trip is currently selected, keep it updated
        setSelectedTrip((curr) => {
          if (!curr) return null;
          return fetchedTrips.find((t) => t.id === curr.id) || null;
        });
      },
      (err) => {
        console.error('Failed to subscribe to trips:', err);
        setLoadingTrips(false);
      }
    );
    return () => unsub();
  }, [user]);

  // Load user's accepted friends
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToFriendships(user.uid, (list) => {
      const accepted = list.filter((f) => f.status === 'accepted');
      setAcceptedFriendships(accepted);
    });
    return () => unsub();
  }, [user]);

  // Load user's timetable for conflict detection
  useEffect(() => {
    if (!user) return;
    getOrCreateUserTimetable(user.uid).then((tt) => setUserTimetable(tt));
    const unsub = subscribeToUserTimetable(user.uid, (tt) => {
      if (tt) setUserTimetable(tt);
    });
    return () => unsub();
  }, [user]);

  // Transform accepted friends to convenient option list
  const friendOptions = useMemo(() => {
    if (!user) return [];
    return acceptedFriendships.map((f) => {
      const friend = f.requesterId === user.uid ? f.addresseeSnapshot : f.requesterSnapshot;
      return {
        uid: friend.uid,
        displayName: friend.displayName,
        username: friend.username,
        photoURL: friend.photoURL
      };
    });
  }, [acceptedFriendships, user]);

  // Separate trips: active/accepted vs pending invitations
  const { acceptedTrips, pendingInviteTrips } = useMemo(() => {
    if (!user) return { acceptedTrips: [], pendingInviteTrips: [] };
    const accepted: Trip[] = [];
    const pending: Trip[] = [];

    trips.forEach((trip) => {
      if (trip.participantIds?.includes(user.uid)) {
        accepted.push(trip);
      } else if (trip.invitedFriendIds?.includes(user.uid)) {
        pending.push(trip);
      }
    });

    return { acceptedTrips: accepted, pendingInviteTrips: pending };
  }, [trips, user]);

  // Check schedule conflicts for the active selected trip
  const currentTripConflicts = useMemo(() => {
    if (!selectedTrip || !userTimetable) return [];
    return findTripScheduleConflicts(selectedTrip, userTimetable);
  }, [selectedTrip, userTimetable]);

  // Days list for the selected trip
  const selectedTripDates = useMemo(() => {
    if (!selectedTrip) return [];
    return getTripDateList(selectedTrip.startDate, selectedTrip.endDate);
  }, [selectedTrip]);

  // Handle open create modal
  const handleOpenCreateModal = (prefill?: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    notes?: string;
    holidays?: string[];
  }) => {
    if (prefill) {
      setTripFormTitle(prefill.title);
      setTripFormDestination(prefill.destination);
      setTripFormStartDate(prefill.startDate);
      setTripFormEndDate(prefill.endDate);
      setTripFormNotes(prefill.notes || '');
      setTripFormHolidays(prefill.holidays || []);
    } else {
      setTripFormTitle('');
      setTripFormDestination('');
      const today = new Date();
      const inTwoWeeks = new Date(today);
      inTwoWeeks.setDate(today.getDate() + 14);
      const inThreeWeeks = new Date(today);
      inThreeWeeks.setDate(today.getDate() + 18);
      const formatDate = (d: Date) => d.toISOString().split('T')[0];
      setTripFormStartDate(formatDate(inTwoWeeks));
      setTripFormEndDate(formatDate(inThreeWeeks));
      setTripFormNotes('');
      setTripFormHolidays([]);
    }
    setTripFormFriends([]);
    setFormError(null);
    setIsNewTripModalOpen(true);
  };

  // Submit create trip
  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userProfile) return;

    if (!tripFormTitle.trim() || !tripFormDestination.trim()) {
      setFormError('Title and destination are required.');
      return;
    }
    if (tripFormStartDate > tripFormEndDate) {
      setFormError('Start date must be before or equal to end date.');
      return;
    }

    setSavingTrip(true);
    setFormError(null);

    const friendsToInviteObjects = friendOptions.filter((f) =>
      tripFormFriends.includes(f.uid)
    );

    try {
      const newTrip = await createTrip(
        {
          uid: user.uid,
          displayName: userProfile.displayName,
          username: userProfile.username,
          photoURL: userProfile.photoURL
        },
        {
          title: tripFormTitle,
          destination: tripFormDestination,
          startDate: tripFormStartDate,
          endDate: tripFormEndDate,
          notes: tripFormNotes,
          connectedHolidays: tripFormHolidays,
          invitedFriends: friendsToInviteObjects
        }
      );

      setIsNewTripModalOpen(false);
      setSelectedTrip(newTrip);
      setNotification({
        type: 'success',
        message: `Trip "${newTrip.title}" created! Invitations sent to ${friendsToInviteObjects.length} friends.`
      });
      setActiveTab('my-trips');
    } catch (err: any) {
      setFormError(err.message || 'Failed to create trip.');
    } finally {
      setSavingTrip(false);
    }
  };

  // Accept or decline trip invitation
  const handleRespondInvitation = async (trip: Trip, accept: boolean) => {
    if (!user || !userProfile) return;
    try {
      await respondToTripInvitation(
        trip,
        {
          uid: user.uid,
          displayName: userProfile.displayName,
          username: userProfile.username,
          photoURL: userProfile.photoURL
        },
        accept
      );
      setNotification({
        type: 'success',
        message: accept
          ? `Joined trip "${trip.title}"! You can now collaborate on the itinerary.`
          : `Declined invitation for "${trip.title}".`
      });
      if (accept) {
        setSelectedTrip(trip);
        setActiveTab('my-trips');
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to respond to invitation.'
      });
    }
  };

  // Invite more friends
  const handleSendMoreInvites = async () => {
    if (!selectedTrip || selectedFriendsToInvite.length === 0) return;
    const friends = friendOptions.filter((f) =>
      selectedFriendsToInvite.includes(f.uid)
    );
    try {
      await inviteFriendsToTrip(selectedTrip, friends);
      setIsInviteFriendsOpen(false);
      setSelectedFriendsToInvite([]);
      setNotification({
        type: 'success',
        message: `Sent trip invitations to ${friends.length} friend${friends.length > 1 ? 's' : ''}.`
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to invite friends.'
      });
    }
  };

  // Add itinerary item
  const handleAddItineraryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrip || !user || !userProfile || !itineraryTitle.trim()) return;

    setAddingItinerary(true);
    const dateToUse = itineraryDate || selectedTrip.startDate;

    try {
      await addItineraryItem(selectedTrip.id, selectedTrip.itinerary || [], {
        date: dateToUse,
        time: itineraryTime,
        title: itineraryTitle.trim(),
        location: itineraryLocation.trim(),
        category: itineraryCategory,
        completed: false,
        addedByUid: user.uid,
        addedByName: userProfile.displayName
      });
      setItineraryTitle('');
      setItineraryLocation('');
      setNotification({
        type: 'success',
        message: 'Added activity to shared itinerary!'
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to add itinerary item.'
      });
    } finally {
      setAddingItinerary(false);
    }
  };

  // Toggle itinerary item
  const handleToggleItinerary = async (itemId: string) => {
    if (!selectedTrip) return;
    try {
      await toggleItineraryItem(selectedTrip.id, selectedTrip.itinerary || [], itemId);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Delete itinerary item
  const handleDeleteItinerary = async (itemId: string) => {
    if (!selectedTrip) return;
    try {
      await deleteItineraryItem(selectedTrip.id, selectedTrip.itinerary || [], itemId);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Add packing item
  const handleAddPackingItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrip || !packingItemText.trim() || !user || !userProfile) return;

    try {
      await addPackingItem(selectedTrip.id, selectedTrip.packingList || [], {
        item: packingItemText.trim(),
        category: packingCategory,
        completed: false,
        assignedToUid: user.uid,
        assignedToName: userProfile.displayName
      });
      setPackingItemText('');
    } catch (err: any) {
      console.error(err);
    }
  };

  // Toggle packing item
  const handleTogglePacking = async (itemId: string) => {
    if (!selectedTrip) return;
    try {
      await togglePackingItem(selectedTrip.id, selectedTrip.packingList || [], itemId);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Delete packing item
  const handleDeletePacking = async (itemId: string) => {
    if (!selectedTrip) return;
    try {
      await deletePackingItem(selectedTrip.id, selectedTrip.packingList || [], itemId);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Update trip status
  const handleUpdateStatus = async (status: TripStatus) => {
    if (!selectedTrip || selectedTrip.creatorId !== user?.uid) return;
    try {
      await updateTripDetails(selectedTrip.id, { status });
      setNotification({
        type: 'success',
        message: `Trip status updated to ${status}.`
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to update status.'
      });
    }
  };

  // Delete trip completely
  const handleDeleteTrip = async (tripId: string) => {
    if (!confirm('Are you sure you want to permanently cancel and delete this trip plan?')) return;
    try {
      await deleteTrip(tripId);
      if (selectedTrip?.id === tripId) setSelectedTrip(null);
      setNotification({
        type: 'success',
        message: 'Trip cancelled and removed.'
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to delete trip.'
      });
    }
  };

  // Sync trip directly to user's personal timetable
  const handleSyncToTimetable = async () => {
    if (!selectedTrip || !user || !userTimetable) return;
    setSyncingTimetable(true);
    try {
      const added = await syncTripToTimetable(
        selectedTrip,
        user.uid,
        userTimetable.entries || []
      );
      setNotification({
        type: 'success',
        message: added > 0
          ? `Synced ${added} trip day${added > 1 ? 's' : ''} directly into your Annual & Weekly Timetable!`
          : 'Trip dates are already scheduled in your timetable.'
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to sync trip to timetable.'
      });
    } finally {
      setSyncingTimetable(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification Container */}
      {notification && (
        <div className="fixed top-20 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold backdrop-blur-md transition-all animate-in slide-in-from-top-2 border ${
          notification.type === 'success'
            ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20'
            : 'bg-rose-600 text-white border-rose-500 shadow-rose-500/20'
        }">
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Hero Header: Stage 4 Live Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white dark:from-emerald-950/80 dark:via-teal-950/70 dark:to-stone-900 text-stone-900 dark:text-white p-6 sm:p-8 border border-emerald-100/90 dark:border-stone-800 shadow-sm dark:shadow-xl transition-colors duration-200">
        <div className="relative z-10 space-y-4 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-emerald-100/80 dark:bg-white/15 backdrop-blur-md text-[11px] font-mono font-bold tracking-wide flex items-center gap-1.5 border border-emerald-200/60 dark:border-white/20 text-emerald-800 dark:text-emerald-300">
              <Compass className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
              <span>Stage 4 Active • Collaborative Trip Planning</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white dark:bg-emerald-400 dark:text-emerald-950 text-[10px] font-black uppercase tracking-wider font-mono">
              Live & Synchronized
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900 dark:text-white flex items-center gap-3">
              <span>Collaborative Trips & Long Weekend Gateways</span>
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100 mt-2 leading-relaxed">
              Plan vacations with confirmed friends, invite group members, build shared daily itineraries, check real-time schedule conflicts against your timetables, and sync directly to your calendar.
            </p>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="bg-white/80 dark:bg-black/30 backdrop-blur-sm border border-emerald-200/50 dark:border-white/10 rounded-2xl p-3 shadow-2xs">
              <span className="text-[10px] text-stone-500 dark:text-emerald-200 font-bold uppercase tracking-wider block">
                Active Trips
              </span>
              <span className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
                {acceptedTrips.length}
              </span>
            </div>
            <div className="bg-white/80 dark:bg-black/30 backdrop-blur-sm border border-emerald-200/50 dark:border-white/10 rounded-2xl p-3 shadow-2xs">
              <span className="text-[10px] text-stone-500 dark:text-emerald-200 font-bold uppercase tracking-wider block">
                Pending Invites
              </span>
              <span className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-300 font-mono">
                {pendingInviteTrips.length}
              </span>
            </div>
            <div className="bg-white/80 dark:bg-black/30 backdrop-blur-sm border border-emerald-200/50 dark:border-white/10 rounded-2xl p-3 shadow-2xs">
              <span className="text-[10px] text-stone-500 dark:text-emerald-200 font-bold uppercase tracking-wider block">
                Friends Connected
              </span>
              <span className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
                {friendOptions.length}
              </span>
            </div>
            <div className="bg-white/80 dark:bg-black/30 backdrop-blur-sm border border-emerald-200/50 dark:border-white/10 rounded-2xl p-3 shadow-2xs">
              <span className="text-[10px] text-stone-500 dark:text-emerald-200 font-bold uppercase tracking-wider block">
                Long Weekends
              </span>
              <span className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
                {CURATED_LONG_WEEKENDS.length}
              </span>
            </div>
          </div>

          {/* Primary Action Button */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleOpenCreateModal()}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-white dark:text-emerald-900 dark:hover:bg-emerald-50 font-bold text-xs shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white dark:text-emerald-600" />
              <span>Create Shared Trip</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('opportunities')}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 dark:bg-white/15 dark:hover:bg-white/25 text-stone-700 dark:text-white font-semibold text-xs border border-stone-200 dark:border-white/20 shadow-2xs transition flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
              <span>Browse Long Weekend Bridges</span>
            </button>
          </div>
        </div>

        {/* Ambient background deco */}
        <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-emerald-200/50 dark:bg-emerald-500/20 blur-3xl pointer-events-none" />
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 p-1 rounded-2xl bg-stone-100 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('my-trips')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition ${
            activeTab === 'my-trips'
              ? 'bg-white dark:bg-stone-900 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
          }`}
        >
          <Luggage className="w-4 h-4" />
          <span>My Trips ({acceptedTrips.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('invites')}
          className={`relative flex items-center gap-2 px-4 py-2 rounded-xl transition ${
            activeTab === 'invites'
              ? 'bg-white dark:bg-stone-900 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Trip Invitations</span>
          {pendingInviteTrips.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black leading-none">
              {pendingInviteTrips.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('opportunities')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition ${
            activeTab === 'opportunities'
              ? 'bg-white dark:bg-stone-900 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-500" />
          <span>2026 Bridge Holidays</span>
        </button>
      </div>

      {/* TAB 1: MY TRIPS & SHARED TRIPS */}
      {activeTab === 'my-trips' && (
        <div className="space-y-4">
          {loadingTrips ? (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-12 text-center text-stone-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
              <span>Loading collaborative trips...</span>
            </div>
          ) : acceptedTrips.length === 0 ? (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Compass className="w-8 h-8" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  No Trips Planned Yet
                </h3>
                <p className="text-xs text-stone-500 leading-relaxed">
                  Start your first group trip with friends, or browse long-weekend bridge holiday recommendations!
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleOpenCreateModal()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-xs flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create First Trip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('opportunities')}
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 font-semibold text-xs transition"
                >
                  View Long Weekend Bridges
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {acceptedTrips.map((trip) => {
                const daysCount = calculateTripDays(trip.startDate, trip.endDate);
                const isCreator = trip.creatorId === user?.uid;
                const membersCount = trip.participantIds?.length || 1;
                const invitedCount = trip.invitedFriendIds?.length || 0;

                return (
                  <div
                    key={trip.id}
                    onClick={() => setSelectedTrip(trip)}
                    className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-5 shadow-xs hover:border-emerald-500 hover:shadow-md transition cursor-pointer flex flex-col justify-between space-y-4 group"
                  >
                    <div className="space-y-3">
                      {/* Top status & creator badge */}
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full font-mono ${
                          trip.status === 'confirmed'
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                            : trip.status === 'completed'
                            ? 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                            : trip.status === 'cancelled'
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                            : 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                        }`}>
                          {trip.status}
                        </span>

                        <span className="text-[10px] font-mono text-stone-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{daysCount} Days</span>
                        </span>
                      </div>

                      {/* Destination & Title */}
                      <div>
                        <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition leading-snug">
                          {trip.title}
                        </h3>
                        <p className="text-xs text-stone-500 flex items-center gap-1.5 mt-1 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span className="truncate">{trip.destination}</span>
                        </p>
                      </div>

                      {/* Date Range */}
                      <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-850/60 border border-stone-200/80 dark:border-stone-800 text-xs flex items-center justify-between font-mono">
                        <div className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                          <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{trip.startDate}</span>
                        </div>
                        <span className="text-stone-400 text-[10px]">→</span>
                        <div className="text-stone-700 dark:text-stone-300">
                          <span>{trip.endDate}</span>
                        </div>
                      </div>

                      {/* Connected holidays if any */}
                      {trip.connectedHolidays && trip.connectedHolidays.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {trip.connectedHolidays.map((h, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold border border-amber-200 dark:border-amber-900/60 flex items-center gap-1"
                            >
                              <Sparkles className="w-2.5 h-2.5 text-amber-500" />
                              <span>{h}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer: Participants & Creator Snapshot */}
                    <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2 overflow-hidden">
                          {trip.participants &&
                            Object.values(trip.participants)
                              .filter((p) => p.status === 'accepted')
                              .slice(0, 4)
                              .map((p) =>
                                p.photoURL ? (
                                  <img
                                    key={p.uid}
                                    src={p.photoURL}
                                    alt={p.displayName}
                                    className="inline-block h-6 w-6 rounded-full ring-2 ring-white dark:ring-stone-900 object-cover"
                                  />
                                ) : (
                                  <div
                                    key={p.uid}
                                    className="inline-block h-6 w-6 rounded-full bg-emerald-600 text-white font-bold text-[10px] ring-2 ring-white dark:ring-stone-900 flex items-center justify-center"
                                  >
                                    {p.displayName.charAt(0).toUpperCase()}
                                  </div>
                                )
                              )}
                        </div>
                        <span className="text-[11px] text-stone-500 font-medium">
                          {membersCount} {membersCount === 1 ? 'member' : 'members'}
                          {invitedCount > 0 && ` (${invitedCount} invited)`}
                        </span>
                      </div>

                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition">
                        <span>Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PENDING TRIP INVITATIONS */}
      {activeTab === 'invites' && (
        <div className="space-y-4">
          {pendingInviteTrips.length === 0 ? (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-12 text-center text-stone-400 text-xs space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">
                No Pending Invitations
              </p>
              <p className="text-stone-500">
                You are all caught up! When friends invite you to collaborative trips, they will appear right here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingInviteTrips.map((trip) => (
                <div
                  key={trip.id}
                  className="bg-white dark:bg-stone-900 border-2 border-amber-300 dark:border-amber-700/60 rounded-3xl p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-mono">
                        Pending Trip Invitation
                      </span>
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        {trip.title}
                      </h3>
                      <p className="text-xs text-stone-500 flex items-center gap-1 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>{trip.destination}</span>
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-mono text-stone-600 dark:text-stone-400 block font-bold">
                        {trip.startDate}
                      </span>
                      <span className="text-[10px] text-stone-400 font-mono">
                        to {trip.endDate}
                      </span>
                    </div>
                  </div>

                  {/* Creator Info */}
                  <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-850 flex items-center gap-3">
                    {trip.creatorSnapshot?.photoURL ? (
                      <img
                        src={trip.creatorSnapshot.photoURL}
                        alt={trip.creatorSnapshot.displayName}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                        {trip.creatorSnapshot?.displayName?.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="text-xs">
                      <p className="font-bold text-stone-900 dark:text-stone-100">
                        Invited by {trip.creatorSnapshot?.displayName}
                      </p>
                      <p className="text-[10px] text-stone-400 font-mono">
                        @{trip.creatorSnapshot?.username}
                      </p>
                    </div>
                  </div>

                  {trip.notes && (
                    <p className="text-xs text-stone-600 dark:text-stone-300 italic">
                      &ldquo;{trip.notes}&rdquo;
                    </p>
                  )}

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                    <button
                      type="button"
                      onClick={() => handleRespondInvitation(trip, false)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondInvitation(trip, true)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-xs flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Accept & Join Trip</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 2026 LONG WEEKEND BRIDGE OPPORTUNITIES */}
      {activeTab === 'opportunities' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-5 shadow-xs space-y-2">
            <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Smart Long Weekend Bridge Opportunities (2026)</span>
            </h3>
            <p className="text-xs text-stone-500 leading-relaxed">
              Engineered by analyzing Indian national festivals, state holidays, and Islamic Hijri dates with minimal leave days required. One-click convert any opportunity into a shared trip with your friend group!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CURATED_LONG_WEEKENDS.map((opp, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-emerald-500 hover:shadow-md transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold">
                      {opp.startDate} → {opp.endDate}
                    </span>
                    <span className="font-bold text-stone-500">
                      {calculateTripDays(opp.startDate, opp.endDate)} Days
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-base text-stone-900 dark:text-stone-100">
                      {opp.title}
                    </h4>
                    <p className="text-xs text-stone-500 flex items-center gap-1 mt-1 font-semibold">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      <span>{opp.destination}</span>
                    </p>
                  </div>

                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed bg-stone-50 dark:bg-stone-850/60 p-3 rounded-2xl border border-stone-200/80 dark:border-stone-800">
                    {opp.rationale}
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {opp.holidays.map((h, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold border border-amber-200 dark:border-amber-900/60"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleOpenCreateModal({
                      title: opp.title,
                      destination: opp.destination,
                      startDate: opp.startDate,
                      endDate: opp.endDate,
                      notes: opp.rationale,
                      holidays: opp.holidays
                    })
                  }
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-xs flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Turn into Shared Trip</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TRIP DETAILS & WORKSPACE MODAL */}
      {selectedTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-4xl w-full p-5 sm:p-7 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            {/* Top Workspace Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full font-mono ${
                    selectedTrip.status === 'confirmed'
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : selectedTrip.status === 'completed'
                      ? 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                      : selectedTrip.status === 'cancelled'
                      ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                      : 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                  }`}>
                    {selectedTrip.status}
                  </span>
                  <span className="text-xs font-mono text-stone-400">
                    {calculateTripDays(selectedTrip.startDate, selectedTrip.endDate)} Days
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-stone-100">
                  {selectedTrip.title}
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 flex items-center gap-1.5 font-medium">
                  <MapPin className="w-4 h-4 text-rose-500" />
                  <span>{selectedTrip.destination}</span>
                  <span className="text-stone-300 dark:text-stone-700">•</span>
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span className="font-mono">{selectedTrip.startDate} to {selectedTrip.endDate}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to={`/chat?tripId=${selectedTrip.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold transition shadow-2xs"
                  title="Open Group Chat for this Trip"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Trip Group Chat</span>
                </Link>

                {selectedTrip.creatorId === user?.uid && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTrip(selectedTrip.id)}
                    className="p-2 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition"
                    title="Cancel and delete trip"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedTrip(null)}
                  className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* REAL-TIME TIMETABLE CONFLICT / SYNC STRIP */}
            <div className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              currentTripConflicts.length > 0
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
            }`}>
              <div className="flex items-start gap-2.5">
                {currentTripConflicts.length > 0 ? (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <CalendarCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider">
                    {currentTripConflicts.length > 0
                      ? `Timetable Overlap Warning (${currentTripConflicts.length} conflict${currentTripConflicts.length > 1 ? 's' : ''} detected)`
                      : 'Schedule Clearance Confirmed'}
                  </h4>
                  <p className="text-[11px] mt-0.5 opacity-90">
                    {currentTripConflicts.length > 0
                      ? `You have tasks scheduled on ${currentTripConflicts.map((c) => `${c.dateStr} ("${c.entry.subject}")`).join(', ')}.`
                      : 'No classes or personal tasks overlap with these trip dates!'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSyncToTimetable}
                disabled={syncingTimetable}
                className="px-4 py-2 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-900 dark:text-stone-100 font-bold shadow-xs border border-stone-200 dark:border-stone-700 transition flex items-center gap-1.5 shrink-0"
              >
                {syncingTimetable ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span>Sync to My Timetable</span>
              </button>
            </div>

            {/* PARTICIPANTS & INVITE FRIEND BAR */}
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>Trip Group Members</span>
                </span>
                {selectedTrip.creatorId === user?.uid && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFriendsToInvite([]);
                      setIsInviteFriendsOpen(true);
                    }}
                    className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Invite Friends</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedTrip.participants &&
                  Object.values(selectedTrip.participants).map((p) => (
                    <div
                      key={p.uid}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-xs"
                    >
                      {p.photoURL ? (
                        <img
                          src={p.photoURL}
                          alt={p.displayName}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center">
                          {p.displayName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="font-bold text-stone-900 dark:text-stone-100">
                        {p.displayName}
                      </span>
                      {p.role === 'creator' && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold font-mono">
                          CREATOR
                        </span>
                      )}
                      {p.status === 'invited' && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold font-mono">
                          INVITED
                        </span>
                      )}
                    </div>
                  ))}
              </div>
            </div>

            {/* TWO-COLUMN WORKSPACE: ITINERARY (LEFT) & PACKING / NOTES (RIGHT) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* LEFT: COLLABORATIVE ITINERARY */}
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600" />
                    <span>Daily Itinerary & Schedule</span>
                  </h3>
                  <span className="text-xs font-mono text-stone-400">
                    {(selectedTrip.itinerary || []).length} items
                  </span>
                </div>

                {/* Quick Add Itinerary Item Form */}
                <form
                  onSubmit={handleAddItineraryItem}
                  className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700/80 space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-stone-500 text-[10px] block font-bold">
                        Target Date
                      </label>
                      <select
                        value={itineraryDate || selectedTrip.startDate}
                        onChange={(e) => setItineraryDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 font-mono text-[11px]"
                      >
                        {selectedTripDates.map((dt, i) => (
                          <option key={dt} value={dt}>
                            Day {i + 1} ({dt})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-stone-500 text-[10px] block font-bold">
                        Time Slot
                      </label>
                      <input
                        type="time"
                        value={itineraryTime}
                        onChange={(e) => setItineraryTime(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <input
                      type="text"
                      placeholder="e.g. Scuba diving, Sunset view at Fort Aguada, Team Dinner"
                      value={itineraryTitle}
                      onChange={(e) => setItineraryTitle(e.target.value)}
                      maxLength={100}
                      required
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Location (Optional)"
                      value={itineraryLocation}
                      onChange={(e) => setItineraryLocation(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs"
                    />
                    <select
                      value={itineraryCategory}
                      onChange={(e) => setItineraryCategory(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs"
                    >
                      <option value="sightseeing">Sightseeing</option>
                      <option value="activity">Activity / Adventure</option>
                      <option value="food">Food & Dining</option>
                      <option value="travel">Travel / Transit</option>
                      <option value="stay">Hotel / Resort</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={addingItinerary}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{addingItinerary ? 'Adding...' : 'Add to Itinerary'}</span>
                  </button>
                </form>

                {/* Itinerary Items List */}
                <div className="space-y-2">
                  {(!selectedTrip.itinerary || selectedTrip.itinerary.length === 0) ? (
                    <p className="text-xs text-stone-400 italic py-6 text-center">
                      No activities added yet. Use the form above to add activities with friends!
                    </p>
                  ) : (
                    selectedTrip.itinerary
                      .sort((a, b) => {
                        const dateCmp = a.date.localeCompare(b.date);
                        if (dateCmp !== 0) return dateCmp;
                        return (a.time || '').localeCompare(b.time || '');
                      })
                      .map((item) => (
                        <div
                          key={item.id}
                          className={`p-3 rounded-2xl border text-xs transition flex items-start justify-between gap-3 ${
                            item.completed
                              ? 'bg-stone-100 dark:bg-stone-800/50 border-stone-200 dark:border-stone-700 opacity-60'
                              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-emerald-500'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleToggleItinerary(item.id)}
                              className="mt-0.5 text-stone-400 hover:text-emerald-600"
                            >
                              {item.completed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <div className="w-4 h-4 rounded-md border border-stone-300 dark:border-stone-600" />
                              )}
                            </button>
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5 font-mono text-[10px]">
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                  {item.date} {item.time && `• ${item.time}`}
                                </span>
                                <span className="px-1.5 py-0.2 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 uppercase">
                                  {item.category}
                                </span>
                              </div>
                              <p className={`font-bold text-stone-900 dark:text-stone-100 ${
                                item.completed ? 'line-through' : ''
                              }`}>
                                {item.title}
                              </p>
                              {item.location && (
                                <p className="text-[11px] text-stone-500 flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-rose-500" />
                                  <span>{item.location}</span>
                                </p>
                              )}
                              <p className="text-[10px] text-stone-400">
                                Added by {item.addedByName}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteItinerary(item.id)}
                            className="p-1 text-stone-300 hover:text-rose-500 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                  )}
                </div>
              </div>

              {/* RIGHT: PACKING CHECKLIST & COLLABORATIVE NOTES */}
              <div className="space-y-6">
                {/* Packing Checklist */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
                    <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                      <Luggage className="w-4 h-4 text-emerald-600" />
                      <span>Collaborative Packing List</span>
                    </h3>
                    <span className="text-xs font-mono text-stone-400">
                      {(selectedTrip.packingList || []).filter((p) => p.completed).length}/{(selectedTrip.packingList || []).length} Packed
                    </span>
                  </div>

                  <form onSubmit={handleAddPackingItem} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add item (Sunscreen, Chargers, First aid...)"
                      value={packingItemText}
                      onChange={(e) => setPackingItemText(e.target.value)}
                      maxLength={60}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-xs"
                    >
                      Add
                    </button>
                  </form>

                  <div className="space-y-1.5 max-h-52 overflow-y-auto">
                    {(!selectedTrip.packingList || selectedTrip.packingList.length === 0) ? (
                      <p className="text-xs text-stone-400 italic py-4 text-center">
                        No packing items yet. Keep track of group essentials together.
                      </p>
                    ) : (
                      selectedTrip.packingList.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-stone-50 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-800 text-xs"
                        >
                          <label className="flex items-center gap-2 cursor-pointer flex-1">
                            <input
                              type="checkbox"
                              checked={item.completed}
                              onChange={() => handleTogglePacking(item.id)}
                              className="rounded text-emerald-600 focus:ring-emerald-500"
                            />
                            <span className={`font-semibold text-stone-800 dark:text-stone-200 ${
                              item.completed ? 'line-through text-stone-400 dark:text-stone-500' : ''
                            }`}>
                              {item.item}
                            </span>
                          </label>

                          <div className="flex items-center gap-2">
                            {item.assignedToName && (
                              <span className="text-[10px] text-stone-400 font-mono">
                                {item.assignedToName}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeletePacking(item.id)}
                              className="p-1 text-stone-300 hover:text-rose-500"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Collaborative Trip Notes & Creator Controls */}
                <div className="space-y-3 pt-2">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-emerald-600" />
                    <span>Trip Notes & Logistics</span>
                  </h3>
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-800 text-xs text-stone-700 dark:text-stone-300 whitespace-pre-wrap leading-relaxed">
                    {selectedTrip.notes || 'No specific notes recorded. Update details anytime.'}
                  </div>

                  {/* Creator Status Management */}
                  {selectedTrip.creatorId === user?.uid && (
                    <div className="p-3.5 rounded-2xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 space-y-2 text-xs">
                      <span className="font-bold text-stone-700 dark:text-stone-300 block">
                        Trip Lifecycle Status (Creator)
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {(['planning', 'confirmed', 'completed', 'cancelled'] as TripStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleUpdateStatus(st)}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition capitalize ${
                              selectedTrip.status === st
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE NEW TRIP */}
      {isNewTripModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Plan Shared Group Trip
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewTripModalOpen(false)}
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

            <form onSubmit={handleCreateTrip} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Trip Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Goa Monsoon Getaway, Diwali Break in Jaipur"
                  value={tripFormTitle}
                  onChange={(e) => setTripFormTitle(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Destination *
                </label>
                <input
                  type="text"
                  placeholder="e.g. North Goa, Udaipur, Munnar"
                  value={tripFormDestination}
                  onChange={(e) => setTripFormDestination(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 dark:text-stone-300 block">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={tripFormStartDate}
                    onChange={(e) => setTripFormStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 dark:text-stone-300 block">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={tripFormEndDate}
                    onChange={(e) => setTripFormEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Invite Confirmed Friends */}
              <div className="space-y-2">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Invite Friends from Friends Zone
                </label>
                {friendOptions.length === 0 ? (
                  <p className="text-xs text-stone-400 italic">
                    You have not added any confirmed friends yet. You can invite friends later from the Friends Zone.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                    {friendOptions.map((fr) => {
                      const isSelected = tripFormFriends.includes(fr.uid);
                      return (
                        <button
                          key={fr.uid}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setTripFormFriends(tripFormFriends.filter((id) => id !== fr.uid));
                            } else {
                              setTripFormFriends([...tripFormFriends, fr.uid]);
                            }
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                              : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-700'
                          }`}
                        >
                          <span>{fr.displayName}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Notes & Details (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Transport ideas, hotel options, or packing reminders..."
                  value={tripFormNotes}
                  onChange={(e) => setTripFormNotes(e.target.value)}
                  maxLength={500}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsNewTripModalOpen(false)}
                  disabled={savingTrip}
                  className="px-4 py-2 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTrip}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition flex items-center gap-1.5"
                >
                  {savingTrip ? 'Creating...' : 'Create Trip Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: INVITE FRIENDS TO ACTIVE TRIP */}
      {isInviteFriendsOpen && selectedTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Invite Friends to Trip
              </h3>
              <button
                type="button"
                onClick={() => setIsInviteFriendsOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-500">
              Select confirmed friends to invite to <strong>&ldquo;{selectedTrip.title}&rdquo;</strong>:
            </p>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {friendOptions
                .filter(
                  (f) =>
                    !selectedTrip.participantIds?.includes(f.uid) &&
                    !selectedTrip.invitedFriendIds?.includes(f.uid)
                )
                .map((fr) => {
                  const isChecked = selectedFriendsToInvite.includes(fr.uid);
                  return (
                    <button
                      key={fr.uid}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          setSelectedFriendsToInvite(
                            selectedFriendsToInvite.filter((id) => id !== fr.uid)
                          );
                        } else {
                          setSelectedFriendsToInvite([...selectedFriendsToInvite, fr.uid]);
                        }
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-2xl border text-xs font-semibold transition ${
                        isChecked
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                          : 'border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {fr.photoURL ? (
                          <img
                            src={fr.photoURL}
                            alt={fr.displayName}
                            className="w-6 h-6 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center">
                            {fr.displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span>{fr.displayName}</span>
                      </div>
                      {isChecked && <Check className="w-4 h-4 text-emerald-600" />}
                    </button>
                  );
                })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setIsInviteFriendsOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendMoreInvites}
                disabled={selectedFriendsToInvite.length === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-xs"
              >
                Send {selectedFriendsToInvite.length} Invite{selectedFriendsToInvite.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
