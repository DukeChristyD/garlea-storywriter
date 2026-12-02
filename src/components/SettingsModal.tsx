import React, { useState, useEffect } from 'react';
import {
  X,
  Sliders,
  Bell,
  Database,
  Cpu,
  Send,
  CheckCircle2,
  Keyboard,
} from 'lucide-react';
import { AppSettings, StoryAccentColor } from '../types/story';
import { THEMES } from '../constants/themes';
import { sendDiscordStoryNotification } from '../services/discordService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (updated: AppSettings) => void;
  storyAccent: StoryAccentColor;
  onChangeStoryAccent: (accent: StoryAccentColor) => void;
  userName: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  storyAccent,
  onChangeStoryAccent,
  userName,
}) => {
  const [activeTab, setActiveTab] = useState<'appearance' | 'integrations' | 'firebase' | 'shortcuts'>(
    'appearance'
  );
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [testStatus, setTestStatus] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSave = () => {
    onUpdateSettings(draft);
    onClose();
  };

  const handleTestDiscord = async () => {
    setTestStatus('Sending test ping to Discord...');
    const res = await sendDiscordStoryNotification({
      webhookUrl: draft.discordWebhookUrl,
      action: 'edited',
      userName,
      storyTitle: 'Garlea Webhook Connection Test',
      chapterTitle: 'Settings Verification',
    });
    setTestStatus(res.ok ? 'Discord webhook delivered! ✓' : `Failed: ${res.error}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-2xl bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-3xl border border-[var(--border-subtle)] shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scale-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Garlea Studio Settings</h3>
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                Customize workspace theme, typography, Discord webhooks, Firebase & custom APIs
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Pills */}
        <div className="px-6 py-2.5 border-b border-gray-200/70 dark:border-gray-800 flex flex-wrap gap-2 bg-[#f8f9fa] dark:bg-[#17181b]">
          {[
            { id: 'appearance', label: 'Appearance & Editor', icon: Sliders },
            { id: 'integrations', label: 'Discord & Custom API', icon: Bell },
            { id: 'firebase', label: 'Firebase Sync Config', icon: Database },
            { id: 'shortcuts', label: 'Shortcuts & Fullscreen', icon: Keyboard },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  active
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
          {activeTab === 'appearance' && (
            <div className="space-y-5">
              {/* Studio Color Themes */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                  Color Theme ({THEMES.length} Presets)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {THEMES.map((themeItem) => {
                    const selected = draft.theme === themeItem.id;
                    return (
                      <button
                        key={themeItem.id}
                        type="button"
                        onClick={() => setDraft({ ...draft, theme: themeItem.id })}
                        className={`p-2.5 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                          selected
                            ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-500/10'
                            : 'border-[var(--border-subtle)] hover:border-amber-400/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center -space-x-1">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                              style={{ backgroundColor: themeItem.swatches.canvas }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                              style={{ backgroundColor: themeItem.swatches.surface }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                              style={{ backgroundColor: themeItem.swatches.accent }}
                            />
                          </div>
                          <span className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-secondary)]">
                            {themeItem.isDark ? 'Dark' : 'Light'}
                          </span>
                        </div>
                        <div>
                          <div className="text-xs font-semibold truncate">{themeItem.name}</div>
                          <div className="text-[10px] text-[var(--text-secondary)] truncate">
                            {themeItem.tagline}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Story Card Accent Color */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6] mb-2">
                  Active Story Card Accent
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {(
                    [
                      ['default', 'Neutral', 'bg-gray-400'],
                      ['amber', 'Amber', 'bg-amber-500'],
                      ['orange', 'Orange', 'bg-orange-500'],
                      ['emerald', 'Emerald', 'bg-emerald-500'],
                      ['teal', 'Teal', 'bg-teal-500'],
                      ['cyan', 'Cyan', 'bg-cyan-500'],
                      ['sky', 'Sky', 'bg-sky-500'],
                      ['indigo', 'Indigo', 'bg-indigo-500'],
                      ['violet', 'Violet', 'bg-violet-500'],
                      ['fuchsia', 'Fuchsia', 'bg-fuchsia-500'],
                      ['rose', 'Rose', 'bg-rose-500'],
                      ['pink', 'Pink', 'bg-pink-500'],
                    ] as const
                  ).map(([id, label, bg]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeStoryAccent(id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
                        storyAccent === id
                          ? 'border-amber-500 ring-2 ring-amber-500/20 font-semibold'
                          : 'border-gray-200 dark:border-gray-700'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${bg}`} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Typography */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6] mb-2">
                    Editor Font Family
                  </label>
                  <select
                    value={draft.fontFamily}
                    onChange={(e) =>
                      setDraft({ ...draft, fontFamily: e.target.value as AppSettings['fontFamily'] })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 text-xs font-medium"
                  >
                    <option value="sans">Google Sans / Inter (Clean UI)</option>
                    <option value="serif">Lora Literary Serif (Novel Mode)</option>
                    <option value="mono">JetBrains Mono (Ink Script Mode)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6] mb-2">
                    Font Size ({draft.fontSize}px)
                  </label>
                  <input
                    type="range"
                    min={13}
                    max={22}
                    value={draft.fontSize}
                    onChange={(e) => setDraft({ ...draft, fontSize: Number(e.target.value) })}
                    className="w-full accent-amber-500 mt-2"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'integrations' && (
            <div className="space-y-5">
              {/* Discord Webhook */}
              <div className="p-4 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200/80 dark:border-gray-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs flex items-center gap-2">
                    <Bell className="w-4 h-4 text-indigo-500" /> Discord Activity Webhook
                  </span>
                  <button
                    type="button"
                    onClick={handleTestDiscord}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-semibold transition-colors"
                  >
                    <Send className="w-3 h-3" />
                    <span>Test Webhook</span>
                  </button>
                </div>

                <input
                  type="url"
                  placeholder="https://discord.com/api/webhooks/..."
                  value={draft.discordWebhookUrl}
                  onChange={(e) => setDraft({ ...draft, discordWebhookUrl: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-indigo-500"
                />

                <div className="flex items-center gap-5 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.notifyOnUpload}
                      onChange={(e) => setDraft({ ...draft, notifyOnUpload: e.target.checked })}
                      className="accent-amber-500 rounded"
                    />
                    <span>Notify when story uploaded</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.notifyOnEdit}
                      onChange={(e) => setDraft({ ...draft, notifyOnEdit: e.target.checked })}
                      className="accent-amber-500 rounded"
                    />
                    <span>Notify when story edited</span>
                  </label>
                </div>

                {testStatus && (
                  <p className="text-xs font-medium text-indigo-500">{testStatus}</p>
                )}
              </div>

              {/* Custom External API Option */}
              <div className="p-4 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200/80 dark:border-gray-800 space-y-3">
                <span className="font-bold text-xs flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-emerald-500" /> Custom AI / External Story API
                </span>
                <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                  Connect any OpenAI-compatible or custom REST endpoint to continue scenes or analyze Ink branches inside the editor.
                </p>
                <input
                  type="url"
                  placeholder="Custom API Endpoint (e.g., https://api.openai.com/v1/chat/completions)"
                  value={draft.customApiEndpoint}
                  onChange={(e) => setDraft({ ...draft, customApiEndpoint: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-emerald-500"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    placeholder="API Bearer Key"
                    value={draft.customApiKey}
                    onChange={(e) => setDraft({ ...draft, customApiKey: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    placeholder="Model Name (e.g., gpt-4o-mini)"
                    value={draft.customApiModel}
                    onChange={(e) => setDraft({ ...draft, customApiModel: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'firebase' && (
            <div className="space-y-3">
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                Configure your Google Firebase project for real-time multi-user sync, cloud persistence, and Google OAuth sign-in.
              </p>
              {(
                [
                  ['apiKey', 'Firebase API Key'],
                  ['authDomain', 'Auth Domain'],
                  ['projectId', 'Project ID'],
                  ['storageBucket', 'Storage Bucket'],
                  ['messagingSenderId', 'Messaging Sender ID'],
                  ['appId', 'App ID'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="block text-[11px] font-semibold mb-1">{label}</label>
                  <input
                    type="text"
                    value={draft.firebaseConfig[field]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        firebaseConfig: {
                          ...draft.firebaseConfig,
                          [field]: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'shortcuts' && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] flex items-center justify-between">
                <span>Toggle Zen Fullscreen Mode</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#202124] border border-gray-300 dark:border-gray-700 font-mono">
                  Alt + Tab / Alt + Enter
                </kbd>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] flex items-center justify-between">
                <span>Save, Snapshot & Notify Discord</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#202124] border border-gray-300 dark:border-gray-700 font-mono">
                  Ctrl / Cmd + S
                </kbd>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] flex items-center justify-between">
                <span>Insert Ink Choice Snippet</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#202124] border border-gray-300 dark:border-gray-700 font-mono">
                  * [Choice] -&gt; knot
                </kbd>
              </div>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6] pt-1">
                Note: Your operating system reserves <code>Alt + Tab</code> when switching OS windows; when focused inside Garlea, both <code>Alt + Tab</code> (where permitted by browser) and <code>Alt + Enter</code> toggle fullscreen smoothly.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
};
