import React, { useState } from 'react';
import {
  Feather,
  Sparkles,
  GitBranch,
  Users,
  Bell,
  Sun,
  Moon,
  ShieldCheck,
  Play,
  Server,
} from 'lucide-react';
import { ThemeMode, UserProfile } from '../types/story';

export const DiscordLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.893.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

interface IntroLoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onDiscordSignIn: () => Promise<void> | void;
  onEnterDemoMode?: (user: UserProfile) => void;
  discordServerPlaceholder?: string;
  authError?: string | null;
}

export const IntroLoginScreen: React.FC<IntroLoginScreenProps> = ({
  theme,
  onToggleTheme,
  onDiscordSignIn,
  onEnterDemoMode,
  discordServerPlaceholder = '',
  authError,
}) => {
  const [loading, setLoading] = useState(false);

  const handleDiscordClick = async () => {
    setLoading(true);
    try {
      await onDiscordSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#f8f9fa] dark:bg-[#17181b] text-[#202124] dark:text-[#e8eaed] flex flex-col justify-between transition-colors duration-300 overflow-y-auto">
      {/* Top Bar */}
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
            <Feather className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xl tracking-tight">Garlea</span>
            <span className="ml-2 text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              Studio
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {discordServerPlaceholder ? (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700/80 text-xs text-[#5f6368] dark:text-[#9aa0a6]">
              <Server className="w-3.5 h-3.5 text-[#5865F2]" />
              <span>Workspace: <strong className="text-[#202124] dark:text-white font-semibold">{discordServerPlaceholder}</strong></span>
            </div>
          ) : null}

          <button
            onClick={onToggleTheme}
            className="p-2.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Toggle Light / Dark Mode"
          >
            {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Split-Screen Content */}
      <main className="w-full max-w-7xl mx-auto px-6 py-8 sm:py-12 flex-1 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Side: Landing hero, product overview, and feature highlights */}
          <div className="lg:col-span-7 space-y-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-sm text-xs font-medium text-amber-600 dark:text-amber-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Next-Gen Interactive Narrative & Collaborative Studio</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.12]">
              Craft branching worlds,{' '}
              <span className="text-amber-500">together in real time.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed max-w-2xl">
              Welcome to <strong>Garlea</strong> — combining Inky-style interactive storytelling with the tactile clarity of Google Keep & Tasks, browser-style story tabs, Discord server workspaces, and 7-day rolling version rollback.
            </p>

            {/* Feature Highlights Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#202124] border border-gray-200/80 dark:border-gray-700/80 shadow-keep transition-all hover:shadow-keep-hover">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300">
                    <GitBranch className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-xs sm:text-sm">Canvas & Tabs</h3>
                </div>
                <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed">
                  Vertical browser tabs, floating canvas toolbars, and instant branching choices.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#202124] border border-gray-200/80 dark:border-gray-700/80 shadow-keep transition-all hover:shadow-keep-hover">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="p-2 rounded-lg bg-sky-100 dark:bg-sky-500/20 text-sky-600 dark:text-sky-300">
                    <Users className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-xs sm:text-sm">Cast & Suggestions</h3>
                </div>
                <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed">
                  Slide-out cast roster, inline text comments, and Notion-style suggestions.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#202124] border border-gray-200/80 dark:border-gray-700/80 shadow-keep transition-all hover:shadow-keep-hover">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="p-2 rounded-lg bg-[#5865F2]/15 text-[#5865F2]">
                    <Bell className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-xs sm:text-sm">Discord Publishing</h3>
                </div>
                <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed">
                  Publish updates directly to your Discord server channels and track revisions.
                </p>
              </div>
            </div>
          </div>

          {/* Right Side: Clean sign-in card with SINGLE Discord SSO login button */}
          <div className="lg:col-span-5 w-full max-w-md mx-auto animate-scale-in">
            <div className="bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700/90 shadow-keep p-8 sm:p-9">
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-[#5865F2]/15 text-[#5865F2] flex items-center justify-center mb-4 shadow-sm">
                  <DiscordLogo className="w-9 h-9" />
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-[#202124] dark:text-[#e8eaed]">
                  Sign in to Garlea
                </h2>
                <p className="text-xs sm:text-sm text-[#5f6368] dark:text-[#9aa0a6] mt-1.5 leading-relaxed">
                  Authenticate with your Discord account to join your server's collaborative story room.
                </p>
              </div>

              {authError && (
                <div className="mt-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                  {authError}
                </div>
              )}

              {/* Single Discord SSO Login Button */}
              <div className="mt-8 space-y-4">
                <button
                  type="button"
                  onClick={handleDiscordClick}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 px-6 py-4 rounded-full bg-[#5865F2] hover:bg-[#4752c4] text-white font-semibold text-sm shadow-md shadow-[#5865F2]/25 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
                >
                  <DiscordLogo className="w-5 h-5 flex-shrink-0" />
                  <span>{loading ? 'Connecting to Discord...' : 'Continue with Discord'}</span>
                </button>

                {onEnterDemoMode && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        onEnterDemoMode({
                          uid: 'member_' + Date.now().toString(36),
                          displayName: 'Story Writer',
                          email: '',
                          photoURL: '',
                          isDemo: true,
                          discordServerName: '',
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs text-[#5f6368] dark:text-[#9aa0a6] hover:text-amber-500 dark:hover:text-amber-400 font-medium transition-colors"
                      title="Preview full workspace locally"
                    >
                      <Play className="w-3 h-3 text-amber-500" />
                      <span>Or enter Sandbox Preview (Local)</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-8 pt-5 border-t border-gray-100 dark:border-gray-800 flex items-center justify-center text-[11px] text-[#5f6368] dark:text-[#9aa0a6] gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                <span>Discord OAuth 2.0 Single Sign-On</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-[#5f6368] dark:text-[#9aa0a6] border-t border-gray-200/50 dark:border-gray-800/50">
        Garlea Interactive Story Studio • Built for Collaborative Writers & Discord Communities
      </footer>
    </div>
  );
};
