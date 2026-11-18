import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useSiteStatus } from '../context/SiteStatusContext';
import { PowerOff, ShieldCheck, LogOut, RefreshCw, Loader2 } from 'lucide-react';

export const SiteOfflineScreen: React.FC = () => {
  const { user, signInWithGoogle, signOutUser, loading, error } = useAuth();
  const { offlineMessage } = useSiteStatus();

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col items-center justify-center p-4 sm:p-6 transition-colors duration-200">
      <div className="max-w-md w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 shadow-xl text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-sm">
          <PowerOff className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            Site Offline
          </span>
          <h1 className="text-2xl font-black tracking-tight text-stone-900 dark:text-stone-100 pt-1">
            Kalandar Is Temporarily Offline
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            {offlineMessage}
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80 text-xs text-stone-500 dark:text-stone-400 flex items-center justify-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin" />
          <span>This page updates automatically as soon as the site returns online.</span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 text-left">
            {error}
          </div>
        )}

        <div className="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-3">
          {user ? (
            <>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Signed in as <span className="font-mono font-semibold">{user.email}</span>
              </p>
              <button
                type="button"
                onClick={signOutUser}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-xs font-bold text-stone-700 dark:text-stone-200 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out / Switch Account</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Administrator Google Sign-In</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
