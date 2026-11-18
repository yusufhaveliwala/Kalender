import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { updateUserProfile } from '../services/userService';
import {
  User,
  Mail,
  Lock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  ShieldCheck,
  Sparkles,
  Palette
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { userProfile, isAdmin, refreshProfile } = useAuth();
  const { theme, setTheme } = useTheme();

  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhotoURL(userProfile.photoURL || '');
      setBio(userProfile.bio || '');
    }
  }, [userProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    // Validation matching blueprint & rules
    if (!displayName.trim()) {
      setErrorMessage('Display name cannot be empty.');
      return;
    }
    if (displayName.trim().length > 100) {
      setErrorMessage('Display name must be 100 characters or fewer.');
      return;
    }
    if (photoURL && photoURL.length > 1000) {
      setErrorMessage('Photo URL must be 1000 characters or fewer.');
      return;
    }
    if (bio && bio.length > 300) {
      setErrorMessage('Bio must be 300 characters or fewer.');
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile(userProfile.uid, {
        displayName: displayName.trim(),
        photoURL: photoURL.trim(),
        bio: bio.trim(),
        themePreference: theme
      });
      await refreshProfile();
      setSuccessMessage('Profile updated successfully in Cloud Firestore!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      console.error('Profile update failed:', err);
      setErrorMessage(err?.message || 'Failed to update profile. Check security rule permissions.');
    } finally {
      setSaving(false);
    }
  };

  const formattedCreated = userProfile?.createdAt
    ? typeof userProfile.createdAt === 'object' && 'toDate' in userProfile.createdAt
      ? (userProfile.createdAt as any).toDate().toLocaleString()
      : new Date(userProfile.createdAt as string).toLocaleString()
    : 'N/A';

  const formattedUpdated = userProfile?.updatedAt
    ? typeof userProfile.updatedAt === 'object' && 'toDate' in userProfile.updatedAt
      ? (userProfile.updatedAt as any).toDate().toLocaleString()
      : new Date(userProfile.updatedAt as string).toLocaleString()
    : 'N/A';

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tracking-tight">
          User Profile & Identity
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
          Review your verified identity credentials and customize your public presence.
        </p>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-emerald-800 dark:text-emerald-200 text-xs font-semibold animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 flex items-center gap-3 text-red-800 dark:text-red-200 text-xs font-semibold">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Card: Avatar Preview & Protected Identity */}
        <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6 flex flex-col items-center text-center">
          <div className="relative">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName || 'Avatar'}
                className="w-24 h-24 rounded-full object-cover ring-4 ring-emerald-500/20 shadow-md"
                referrerPolicy="no-referrer"
                onError={() => {
                  // Fallback if broken image URL
                }}
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white text-3xl font-bold flex items-center justify-center shadow-md">
                {displayName ? displayName.charAt(0).toUpperCase() : 'U'}
              </div>
            )}
            <div className="absolute bottom-0 right-0 p-1.5 rounded-full bg-emerald-600 text-white shadow-md" title="Google Verified">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>

          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {displayName || 'Anonymous User'}
            </h2>
            <p className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
              @{userProfile?.username}
            </p>
            {isAdmin && (
              <div className="mt-2 flex flex-col items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                  <ShieldCheck className="w-3 h-3" />
                  <span>App Administrator</span>
                </span>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Open Admin Console</span>
                </Link>
              </div>
            )}
            {bio && (
              <p className="text-xs text-stone-600 dark:text-stone-400 mt-2 italic px-2">
                "{bio}"
              </p>
            )}
          </div>

          <div className="w-full pt-4 border-t border-stone-100 dark:border-stone-800 text-left space-y-3">
            <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
              Immutable Credentials
            </div>
            
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-stone-500 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-stone-400" />
                <span>Account UID</span>
              </label>
              <input
                type="text"
                readOnly
                value={userProfile?.uid || ''}
                className="w-full px-3 py-1.5 text-xs font-mono bg-stone-100 dark:bg-stone-800 text-stone-500 rounded-xl border border-stone-200 dark:border-stone-700 cursor-not-allowed select-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-stone-500 flex items-center gap-1.5">
                <Mail className="w-3 h-3 text-stone-400" />
                <span>Google Email</span>
              </label>
              <input
                type="text"
                readOnly
                value={userProfile?.email || ''}
                className="w-full px-3 py-1.5 text-xs font-mono bg-stone-100 dark:bg-stone-800 text-stone-500 rounded-xl border border-stone-200 dark:border-stone-700 cursor-not-allowed select-all"
              />
            </div>

            <div className="space-y-1 text-xs text-stone-500 dark:text-stone-400 pt-2 font-mono text-[10px]">
              <div>Registered: {formattedCreated}</div>
              <div>Last Updated: {formattedUpdated}</div>
            </div>
          </div>
        </div>

        {/* Right Card: Editable Profile Fields Form */}
        <div className="lg:col-span-2 bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-xs">
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Profile Information
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Public profile details stored in <code className="text-emerald-600 font-mono">/users/{userProfile?.uid}</code>.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-full">
                Zero-Trust Rules Guarded
              </span>
            </div>

            {/* Username (Read-only representation of unique claim) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                Username Handle
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400 text-xs font-mono font-bold">
                  @
                </div>
                <input
                  type="text"
                  readOnly
                  value={userProfile?.username || ''}
                  className="w-full pl-7 pr-3 py-2 text-xs font-mono bg-stone-100 dark:bg-stone-800 text-stone-500 rounded-xl border border-stone-200 dark:border-stone-700 cursor-not-allowed"
                />
              </div>
              <p className="text-[11px] text-stone-400">
                Case-insensitive reservation in <code className="text-stone-500 font-mono">/usernames/{userProfile?.username}</code>. Cannot be duplicated by other users.
              </p>
            </div>

            {/* Display Name */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                Display Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Alex Johnson"
                className="w-full px-3.5 py-2 text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 rounded-xl border border-stone-200 dark:border-stone-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <div className="flex justify-between text-[11px] text-stone-400">
                <span>Your visible public name</span>
                <span>{displayName.length}/100</span>
              </div>
            </div>

            {/* Photo URL */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                Avatar Photo URL
              </label>
              <input
                type="url"
                maxLength={1000}
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className="w-full px-3.5 py-2 text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 rounded-xl border border-stone-200 dark:border-stone-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <p className="text-[11px] text-stone-400">
                Provided automatically by Google or set custom image URL.
              </p>
            </div>

            {/* Bio */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                Bio / About Me
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell friends about your schedule, travel interests, or hobbies..."
                className="w-full px-3.5 py-2 text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 rounded-xl border border-stone-200 dark:border-stone-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
              <div className="flex justify-between text-[11px] text-stone-400">
                <span>Maximum 300 characters</span>
                <span>{bio.length}/300</span>
              </div>
            </div>

            {/* Theme Preference Setting */}
            <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-emerald-600" />
                <span>Interface Theme Preference</span>
              </label>
              <div className="grid grid-cols-3 gap-3">
                {(['light', 'dark', 'system'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTheme(mode)}
                    className={`py-2 px-3 text-xs font-semibold rounded-xl border capitalize transition ${
                      theme === mode
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {mode} Mode
                  </button>
                ))}
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded-xl shadow-md hover:bg-stone-800 dark:hover:bg-stone-200 transition active:scale-98 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving to Firestore...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
};
