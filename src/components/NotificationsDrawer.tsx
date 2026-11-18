import React from 'react';
import { X, Bell, CheckCircle2, Trash2, Calendar, Sparkles, Plane, Clock } from 'lucide-react';
import { AppNotification } from '../types';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onClearAll: () => void;
  onRequestBrowserPermission: () => void;
  browserPermissionGranted: boolean;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkRead,
  onClearAll,
  onRequestBrowserPermission,
  browserPermissionGranted
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative w-full max-w-md bg-white dark:bg-stone-800 h-full shadow-2xl border-l border-stone-200 dark:border-stone-700 flex flex-col z-10 text-xs">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-stone-100 dark:border-stone-700">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-stone-700 dark:text-stone-200" />
            <h2 className="font-bold text-stone-900 dark:text-stone-100 text-sm">
              Notifications & Alerts ({notifications.filter(n => !n.read).length} unread)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Browser Permission Banner */}
        {!browserPermissionGranted && (
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between">
            <div className="text-[11px] text-indigo-900 dark:text-indigo-200">
              Enable browser desktop alerts for proactive festival notices.
            </div>
            <button
              onClick={onRequestBrowserPermission}
              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold text-[10px] shrink-0"
            >
              Enable
            </button>
          </div>
        )}

        {/* Action bar */}
        {notifications.length > 0 && (
          <div className="px-4 py-2 border-b border-stone-100 dark:border-stone-700/60 flex items-center justify-end">
            <button
              onClick={onClearAll}
              className="text-[11px] text-stone-500 hover:text-red-600 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear all</span>
            </button>
          </div>
        )}

        {/* Notifications list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-16 text-stone-400 space-y-2">
              <CheckCircle2 className="w-8 h-8 mx-auto text-stone-300" />
              <p>You're completely caught up!</p>
            </div>
          ) : (
            notifications.map(notif => (
              <div
                key={notif.id}
                onClick={() => onMarkRead(notif.id)}
                className={`p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
                  notif.read
                    ? 'bg-stone-50/50 dark:bg-stone-900/30 border-stone-200 dark:border-stone-700/60 opacity-70'
                    : 'bg-white dark:bg-stone-800 border-indigo-200 dark:border-indigo-900 shadow-xs'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {notif.type === 'festival' ? (
                    <Sparkles className="w-4 h-4 text-amber-500" />
                  ) : notif.type === 'travel' ? (
                    <Plane className="w-4 h-4 text-teal-500" />
                  ) : notif.type === 'focus' ? (
                    <Clock className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Calendar className="w-4 h-4 text-indigo-500" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-stone-900 dark:text-stone-100 text-xs truncate">
                      {notif.title}
                    </h4>
                    {!notif.read && (
                      <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-stone-600 dark:text-stone-400 text-[11px] mt-0.5 leading-relaxed">
                    {notif.message}
                  </p>
                  <span className="text-[10px] text-stone-400 font-mono mt-1 block">
                    {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
