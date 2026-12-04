import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sliders,
  Bell,
  Cpu,
  Send,
  Keyboard,
  Check,
  Sparkles,
  GitBranch,
  RotateCcw,
} from 'lucide-react';
import { AppSettings, StoryAccentColor } from '../types/story';
import { THEMES, getThemeDefinition } from '../constants/themes';
import { sendDiscordStoryNotification } from '../services/discordService';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (updated: AppSettings) => void;
  storyAccent: StoryAccentColor;
  onChangeStoryAccent: (accent: StoryAccentColor) => void;
  userName: string;
}

const ACCENT_OPTIONS: ReadonlyArray<[StoryAccentColor, string, string]> = [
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
];

const SHORTCUT_LIST: Array<{ keys: string[]; label: string }> = [
  { keys: ['Ctrl', 'K'], label: 'Command Palette (stories, knots, actions)' },
  { keys: ['Ctrl', 'F'], label: 'Find & Replace across chapter or story' },
  { keys: ['Ctrl', 'B / I / U'], label: 'Smart Bold, Italic & Underline toggle' },
  { keys: ['Ctrl', 'Z'], label: 'Undo (Yjs collaborative + local)' },
  { keys: ['Ctrl', 'Shift', 'Z'], label: 'Redo edit' },
  { keys: ['Ctrl', 'Shift', 'Enter'], label: 'Insert new scene below' },
  { keys: ['Ctrl', 'S'], label: 'Save & Sync story to cloud' },
  { keys: ['Alt', 'Enter'], label: 'Toggle Zen Fullscreen' },
  { keys: ['?'], label: 'Open Keyboard Shortcuts modal' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  storyAccent,
  onChangeStoryAccent,
  userName,
}) => {
  const [activeTab, setActiveTab] = useState<'appearance' | 'integrations' | 'shortcuts'>(
    'appearance'
  );
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [testStatus, setTestStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useModalAccessibility(isOpen, onClose, modalRef);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setTestStatus(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const previewTheme = getThemeDefinition(draft.theme);
  const previewFontClass =
    draft.fontFamily === 'serif'
      ? 'font-serif'
      : draft.fontFamily === 'mono'
      ? 'font-mono'
      : 'font-sans';

  const handleSave = () => {
    onUpdateSettings(draft);
    onClose();
  };

  const handleTestDiscord = async () => {
    setTestStatus({ ok: true, msg: 'Sending test ping to Discord...' });
    const res = await sendDiscordStoryNotification({
      webhookUrl: draft.discordWebhookUrl,
      action: 'edited',
      userName,
      storyTitle: 'Garlea Webhook Connection Test',
      chapterTitle: 'Settings Verification',
    });
    setTestStatus({
      ok: res.ok,
      msg: res.ok ? 'Discord webhook delivered!' : `Failed: ${res.error}`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Garlea Studio Settings"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-3xl border border-[var(--border-subtle)] shadow-2xl overflow-hidden flex flex-col max-h-[86vh] animate-scale-in"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-amber-500/15 text-amber-500">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base tracking-tight">
                Garlea Studio Settings
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Themes, typography, Discord publishing &amp; workspace shortcuts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-colors"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Rail on sm+ | Horizontal Tabs on Mobile */}
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          <nav
            aria-label="Settings Sections"
            className="sm:w-52 flex-shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 p-2.5 flex sm:flex-col gap-1 overflow-x-auto"
          >
            {[
              { id: 'appearance', label: 'Appearance & Editor', icon: Sliders },
              { id: 'integrations', label: 'Discord & Publishing', icon: Bell },
              { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: Keyboard },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`inline-flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Scrollable Settings Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 text-sm">
            {activeTab === 'appearance' && (
              <div className="space-y-6">
                {/* Live Theme & Typography Preview */}
                <div
                  className="p-4 rounded-2xl border border-[var(--border-subtle)] transition-colors space-y-2"
                  style={{
                    backgroundColor: previewTheme.swatches.surface,
                    color: previewTheme.isDark ? '#e8eaed' : '#202124',
                  }}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono opacity-70">
                    <span>LIVE PREVIEW • {previewTheme.name.toUpperCase()}</span>
                    <span>
                      {draft.fontFamily} · {draft.fontSize}px · {draft.lineHeight}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-500 text-[11px] font-semibold">
                    <GitBranch className="w-3 h-3" />
                    <span>opening_scene</span>
                  </div>
                  <p
                    className={`${previewFontClass} opacity-90`}
                    style={{ fontSize: `${draft.fontSize}px`, lineHeight: draft.lineHeight }}
                  >
                    Lantern light spilled across the cobbled square as the clocktower chimed midnight.
                  </p>
                </div>

                {/* 8 Studio Themes */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2.5">
                    Studio Theme ({THEMES.length} Presets)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                            {selected && <Check className="w-3.5 h-3.5 text-amber-500" />}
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

                {/* Font Family Cards */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2.5">
                    Editor Typography
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'sans', title: 'Sans', sub: 'Inter / Clean UI', cls: 'font-sans' },
                        { id: 'serif', title: 'Serif', sub: 'Lora / Novel', cls: 'font-serif' },
                        { id: 'mono', title: 'Mono', sub: 'JetBrains / Ink', cls: 'font-mono' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setDraft({ ...draft, fontFamily: f.id })}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          draft.fontFamily === f.id
                            ? 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/20'
                            : 'border-[var(--border-subtle)] hover:border-amber-400/50'
                        }`}
                      >
                        <div className={`text-sm font-bold ${f.cls}`}>Aa {f.title}</div>
                        <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                          {f.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size & Line Height Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-2xl bg-black/[0.025] dark:bg-white/[0.03] border border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between text-xs font-semibold mb-2">
                      <span>Font Size</span>
                      <span className="font-mono text-amber-500">{draft.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={13}
                      max={22}
                      value={draft.fontSize}
                      onChange={(e) => setDraft({ ...draft, fontSize: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                  <div className="p-3.5 rounded-2xl bg-black/[0.025] dark:bg-white/[0.03] border border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between text-xs font-semibold mb-2">
                      <span>Line Spacing</span>
                      <span className="font-mono text-amber-500">{draft.lineHeight}</span>
                    </div>
                    <input
                      type="range"
                      min={1.4}
                      max={2.2}
                      step={0.05}
                      value={draft.lineHeight}
                      onChange={(e) => setDraft({ ...draft, lineHeight: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Active Story Card Accent */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                    Active Story Card Accent
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {ACCENT_OPTIONS.map(([id, label, bg]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeStoryAccent(id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-all ${
                          storyAccent === id
                            ? 'border-amber-500 ring-2 ring-amber-500/20 font-semibold'
                            : 'border-[var(--border-subtle)] hover:border-amber-400/50'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${bg}`} />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'integrations' && (
              <div className="space-y-5">
                {/* Discord Webhook Card */}
                <div className="p-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.03] border border-[var(--border-subtle)] space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#5865F2]" /> Discord Activity Webhook
                    </span>
                    <button
                      type="button"
                      onClick={handleTestDiscord}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#5865F2] hover:bg-[#4752c4] text-white text-xs font-semibold transition-colors"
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
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-[#5865F2]"
                  />

                  <div className="flex flex-wrap items-center gap-4 text-xs">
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
                    <p
                      className={`text-xs font-medium ${
                        testStatus.ok ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {testStatus.msg}
                    </p>
                  )}
                </div>

                {/* Auto-Save Interval */}
                <div className="p-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.03] border border-[var(--border-subtle)] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold">Auto-Save Cadence</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Local draft snapshot interval while writing
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[15, 30, 60].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setDraft({ ...draft, autoSaveSeconds: sec })}
                        className={`px-3 py-1 rounded-full text-xs font-mono font-semibold transition-colors ${
                          draft.autoSaveSeconds === sec
                            ? 'bg-amber-500 text-white'
                            : 'bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional External API */}
                <div className="p-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.03] border border-[var(--border-subtle)] space-y-3">
                  <span className="font-bold text-xs flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-emerald-500" /> External Story Endpoint (Optional)
                  </span>
                  <input
                    type="url"
                    placeholder="Custom REST Endpoint URL"
                    value={draft.customApiEndpoint}
                    onChange={(e) => setDraft({ ...draft, customApiEndpoint: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-emerald-500"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="password"
                      placeholder="API Bearer Key"
                      value={draft.customApiKey}
                      onChange={(e) => setDraft({ ...draft, customApiKey: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      placeholder="Model Name"
                      value={draft.customApiModel}
                      onChange={(e) => setDraft({ ...draft, customApiModel: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'shortcuts' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>All studio keyboard shortcuts work across Sheet View and Modals.</span>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
                  {SHORTCUT_LIST.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between px-4 py-2.5 text-xs"
                    >
                      <span>{item.label}</span>
                      <div className="flex items-center gap-1">
                        {item.keys.map((k) => (
                          <kbd
                            key={k}
                            className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold bg-black/5 dark:bg-white/10 border border-[var(--border-subtle)]"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 flex items-center justify-between gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                theme: 'light',
                fontFamily: 'sans',
                fontSize: 16,
                lineHeight: 1.75,
                autoSaveSeconds: 30,
              })
            }
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Appearance</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
