import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ShieldCheck,
  AlertCircle,
  Loader2,
  Users,
  Calendar,
  Compass,
  Lock,
  Sun,
  Moon,
  Laptop
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { user, signInWithGoogle, loading, error, clearError } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (user && !loading) {
      const from = (location.state as any)?.from?.pathname || '/';
      navigate(from, { replace: true });
    }
  }, [user, loading, navigate, location]);

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      
      {/* Top Floating Theme Switcher */}
      <div className="absolute top-6 right-6 flex items-center p-1 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-sm">
        <button
          type="button"
          onClick={() => setTheme('light')}
          className={`p-1.5 rounded-lg transition ${
            theme === 'light' ? 'bg-stone-100 dark:bg-stone-800 text-amber-600' : 'text-stone-400'
          }`}
          title="Light mode"
        >
          <Sun className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setTheme('dark')}
          className={`p-1.5 rounded-lg transition ${
            theme === 'dark' ? 'bg-stone-100 dark:bg-stone-800 text-indigo-400' : 'text-stone-400'
          }`}
          title="Dark mode"
        >
          <Moon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setTheme('system')}
          className={`p-1.5 rounded-lg transition ${
            theme === 'system' ? 'bg-stone-100 dark:bg-stone-800 text-emerald-600' : 'text-stone-400'
          }`}
          title="System mode"
        >
          <Laptop className="w-4 h-4" />
        </button>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white text-3xl font-black shadow-lg shadow-emerald-500/25">
          K
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-stone-900 dark:text-stone-100 tracking-tight">
          Welcome to Kalandar
        </h2>
        <p className="mt-2 text-center text-sm text-stone-600 dark:text-stone-400">
          Stage 1: Multi-User Authentication & Profiles
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-stone-900 py-8 px-6 sm:px-10 shadow-xl rounded-3xl border border-stone-200 dark:border-stone-800">
          
          <div className="space-y-4 mb-6">
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700/80 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-900 dark:text-stone-100">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Zero-Trust Firebase Security</span>
              </div>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                Sign in securely with your Google Account. Your profile will be automatically generated with an exclusive, case-insensitive username protected by Firestore Security Rules.
              </p>
            </div>

            {error && (
              <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs">
                  <p className="font-bold text-red-800 dark:text-red-300">Sign-in Notice</p>
                  <p className="text-red-700 dark:text-red-400 mt-0.5 leading-relaxed">{error}</p>
                  <button
                    type="button"
                    onClick={clearError}
                    className="mt-2 text-xs underline font-semibold text-red-800 dark:text-red-300 hover:text-red-900"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <button
              id="google-signin-btn"
              type="button"
              disabled={loading}
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-bold text-sm shadow-sm hover:bg-stone-50 dark:hover:bg-stone-750 active:scale-98 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2 justify-center text-[11px] text-stone-500 font-medium">
              <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Google Sign-In only • Protected application routes</span>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-stone-200 dark:border-stone-800">
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-3">
              Application Architecture Stages
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>1. Auth & Profiles</span>
              </div>
              <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-400 flex items-center gap-2">
                <Users className="w-4 h-4 shrink-0" />
                <span>2. Friends Zone</span>
              </div>
              <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-400 flex items-center gap-2">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>3. Timetables</span>
              </div>
              <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-400 flex items-center gap-2">
                <Compass className="w-4 h-4 shrink-0" />
                <span>4. Trips</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
