import React, { useState } from 'react';
import {
  Feather,
  Sparkles,
  GitBranch,
  Users,
  History,
  Bell,
  ShieldCheck,
  Settings2,
  Sun,
  Moon,
  ArrowRight,
  Play,
} from 'lucide-react';
import { FirebaseCustomConfig, ThemeMode, UserProfile } from '../types/story';
import { isFirebaseConfigured } from '../services/firebase';

interface IntroLoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onGoogleSignIn: () => Promise<void>;
  onEnterDemoMode: (user: UserProfile) => void;
  firebaseConfig: FirebaseCustomConfig;
  onSaveFirebaseConfig: (cfg: FirebaseCustomConfig) => Promise<void>;
  authError: string | null;
}

export const IntroLoginScreen: React.FC<IntroLoginScreenProps> = ({
  theme,
  onToggleTheme,
  onGoogleSignIn,
  onEnterDemoMode,
  firebaseConfig,
  onSaveFirebaseConfig,
  authError,
}) => {
  const [step, setStep] = useState<'intro' | 'login'>('intro');
  const [loading, setLoading] = useState(false);
  const [showConfigBox, setShowConfigBox] = useState(false);
  const [cfg, setCfg] = useState<FirebaseCustomConfig>(firebaseConfig);
  const [cfgSavedMsg, setCfgSavedMsg] = useState(false);

  const configured = isFirebaseConfigured(cfg);

  const handleGoogleClick = async () => {
    setLoading(true);
    try {
      await onGoogleSignIn();
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveFirebaseConfig(cfg);
    setCfgSavedMsg(true);
    setTimeout(() => setCfgSavedMsg(false), 3000);
  };

  return (
    <div className="min-h-screen w-full bg-[#f8f9fa] dark:bg-[#17181b] text-[#202124] dark:text-[#e8eaed] flex flex-col justify-between transition-colors duration-300 overflow-y-auto">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
            <Feather className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xl tracking-tight">Garlea</span>
            <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              Studio 1.0
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleTheme}
            className="p-2.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Toggle Light / Dark Mode"
          >
            {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-5xl mx-auto px-6 py-8 flex-1 flex items-center justify-center">
        {step === 'intro' ? (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center animate-fade-in">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-sm text-xs font-medium text-amber-600 dark:text-amber-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Next-Gen Interactive Narrative & Collaborative Studio</span>
              </div>

              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-[1.15]">
                Craft branching worlds,{' '}
                <span className="text-amber-500">together in real time.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed max-w-xl">
                Welcome to <strong>Garlea</strong> — combining Inky-style interactive storytelling with the tactile clarity of Google Keep & Tasks, browser-style story tabs, live Firebase sync, Discord webhooks, and 7-day rolling version rollback.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={() => setStep('login')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-lg shadow-amber-500/25 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <span>Enter Garlea Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Feature Cards (Google Keep aesthetic) */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#202124] border border-gray-200/80 dark:border-gray-700/80 shadow-keep transition-all hover:shadow-keep-hover">
                <div className="flex items-center gap-3 mb-1.5">
                  <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300">
                    <GitBranch className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-sm">Chrome Tabs & Multi-Chapter</h3>
                </div>
                <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                  Switch between stories effortlessly via vertical browser tabs, complete with chapters and interactive playtesting.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#202124] border border-gray-200/80 dark:border-gray-700/80 shadow-keep transition-all hover:shadow-keep-hover">
                <div className="flex items-center gap-3 mb-1.5">
                  <div className="p-2 rounded-lg bg-sky-100 dark:bg-sky-500/20 text-sky-600 dark:text-sky-300">
                    <Users className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-sm">Characters, Suggestions & Sync</h3>
                </div>
                <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                  Slide-out cast rosters and task-style co-writer suggestions with conflict-safe Firebase synchronization.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#202124] border border-gray-200/80 dark:border-gray-700/80 shadow-keep transition-all hover:shadow-keep-hover">
                <div className="flex items-center gap-3 mb-1.5">
                  <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
                    <Bell className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-sm">Discord Webhooks & 7-Day Rollback</h3>
                </div>
                <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                  Instant Discord alerts on every upload or edit, plus rolling 1-week version history with 1-click restore.
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Sign In With Google Only Card */
          <div className="w-full max-w-md bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700/90 shadow-keep p-8 animate-scale-in">
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mb-4">
                <Feather className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight">Sign in to Garlea</h2>
              <p className="text-sm text-[#5f6368] dark:text-[#9aa0a6] mt-1.5">
                Authenticate exclusively with your Google account to sync stories, chapters, and team activity.
              </p>
            </div>

            {authError && (
              <div className="mt-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                {authError}
              </div>
            )}

            <div className="mt-7 space-y-3">
              <button
                onClick={handleGoogleClick}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-full bg-white dark:bg-[#292a2d] hover:bg-gray-50 dark:hover:bg-[#323438] text-[#202124] dark:text-[#e8eaed] font-semibold text-sm border border-gray-300 dark:border-gray-600 shadow-sm transition-all duration-200 disabled:opacity-60"
              >
                {/* Official Google G SVG */}
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>{loading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              <div className="pt-2 flex items-center justify-between text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                <button
                  type="button"
                  onClick={() => setShowConfigBox(!showConfigBox)}
                  className="inline-flex items-center gap-1.5 hover:text-amber-500 transition-colors"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>{configured ? 'Firebase Connected ✓' : 'Configure Firebase Keys'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onEnterDemoMode({
                      uid: 'demo_user_garlea',
                      displayName: 'Garlea Creator (Sandbox)',
                      email: 'creator@garlea.app',
                      photoURL: '',
                      isDemo: true,
                    })
                  }
                  className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 hover:underline font-medium"
                  title="Preview full workspace locally without Firebase credentials"
                >
                  <Play className="w-3 h-3" />
                  <span>Sandbox Preview</span>
                </button>
              </div>
            </div>

            {showConfigBox && (
              <form
                onSubmit={handleSaveConfig}
                className="mt-5 pt-5 border-t border-gray-200 dark:border-gray-700 space-y-2.5 text-left animate-fade-in"
              >
                <p className="text-xs font-semibold text-[#202124] dark:text-[#e8eaed]">
                  Firebase Project Credentials
                </p>
                {(
                  [
                    ['apiKey', 'API Key'],
                    ['authDomain', 'Auth Domain (project.firebaseapp.com)'],
                    ['projectId', 'Project ID'],
                    ['appId', 'App ID'],
                  ] as const
                ).map(([key, label]) => (
                  <input
                    key={key}
                    type="text"
                    placeholder={label}
                    value={cfg[key]}
                    onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
                  />
                ))}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors"
                  >
                    Save Firebase Config
                  </button>
                  {cfgSavedMsg && (
                    <span className="text-xs text-emerald-500 font-medium">Saved! Ready for Google Sign-In.</span>
                  )}
                </div>
              </form>
            )}

            <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
              <button
                onClick={() => setStep('intro')}
                className="hover:text-[#202124] dark:hover:text-white transition-colors"
              >
                ← Back to Intro
              </button>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Google OAuth 2.0 Only
              </span>
            </div>
          </div>
        )}
      </main>

      <footer className="py-4 text-center text-xs text-[#5f6368] dark:text-[#9aa0a6]">
        Garlea Interactive Story Studio • Built for Collaborative Writers
      </footer>
    </div>
  );
};
