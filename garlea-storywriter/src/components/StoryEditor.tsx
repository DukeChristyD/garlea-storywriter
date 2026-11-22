import React, { useState } from 'react';
import {
  CloudUpload,
  Users,
  MessageSquarePlus,
  History,
  Play,
  Maximize2,
  Minimize2,
  GitBranch,
  CornerDownRight,
  Sparkles,
  Check,
} from 'lucide-react';
import {
  AppSettings,
  Chapter,
  Story,
  StoryAccentColor,
} from '../types/story';

interface StoryEditorProps {
  story: Story;
  activeChapter: Chapter;
  settings: AppSettings;
  isFullscreen: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  onToggleFullscreen: () => void;
  onUpdateStoryMeta: (title: string, synopsis: string) => void;
  onUpdateChapterContent: (content: string) => void;
  onSaveAndSync: (action: 'uploaded' | 'edited') => Promise<void>;
  onOpenCharacters: () => void;
  onOpenSuggestions: () => void;
  onOpenHistory: () => void;
  onOpenPlaytest: () => void;
  charactersOpen: boolean;
  suggestionsOpen: boolean;
}

const CARD_ACCENT_STYLES: Record<StoryAccentColor, string> = {
  default: 'bg-white dark:bg-[#202124] border-gray-200/90 dark:border-gray-800',
  amber: 'bg-amber-50/35 dark:bg-amber-950/15 border-amber-200/80 dark:border-amber-800/40',
  emerald: 'bg-emerald-50/35 dark:bg-emerald-950/15 border-emerald-200/80 dark:border-emerald-800/40',
  sky: 'bg-sky-50/35 dark:bg-sky-950/15 border-sky-200/80 dark:border-sky-800/40',
  violet: 'bg-violet-50/35 dark:bg-violet-950/15 border-violet-200/80 dark:border-violet-800/40',
  rose: 'bg-rose-50/35 dark:bg-rose-950/15 border-rose-200/80 dark:border-rose-800/40',
};

export const StoryEditor: React.FC<StoryEditorProps> = ({
  story,
  activeChapter,
  settings,
  isFullscreen,
  isSaving,
  hasUnsavedChanges,
  onToggleFullscreen,
  onUpdateStoryMeta,
  onUpdateChapterContent,
  onSaveAndSync,
  onOpenCharacters,
  onOpenSuggestions,
  onOpenHistory,
  onOpenPlaytest,
  charactersOpen,
  suggestionsOpen,
}) => {
  const [aiLoading, setAiLoading] = useState(false);

  const fontClass =
    settings.fontFamily === 'serif'
      ? 'font-serif'
      : settings.fontFamily === 'mono'
      ? 'font-mono'
      : 'font-sans';

  const insertSnippet = (snippet: string) => {
    const prefix = activeChapter.content.endsWith('\n') || !activeChapter.content ? '' : '\n\n';
    onUpdateChapterContent(activeChapter.content + prefix + snippet);
  };

  const handleCustomApiAssist = async () => {
    if (!settings.customApiEndpoint) {
      alert('Configure a Custom API Endpoint in Settings -> Discord & Custom API first!');
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch(settings.customApiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(settings.customApiKey
            ? { Authorization: `Bearer ${settings.customApiKey}` }
            : {}),
        },
        body: JSON.stringify({
          model: settings.customApiModel || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are an interactive fiction co-writer for Garlea. Continue the scene concisely in Ink format with 2 choices.',
            },
            {
              role: 'user',
              content: activeChapter.content.slice(-1500),
            },
          ],
        }),
      });
      const data = await res.json();
      const addition =
        data?.choices?.[0]?.message?.content ||
        data?.text ||
        data?.output ||
        '';
      if (addition) {
        insertSnippet(addition.trim());
      }
    } catch (err) {
      console.error('Custom API error:', err);
      alert('Could not reach Custom API endpoint. Check Settings.');
    } finally {
      setAiLoading(false);
    }
  };

  const openSuggestionsCount = story.suggestions.filter((s) => s.status === 'open').length;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#f8f9fa] dark:bg-[#17181b]">
      {/* Story Action Toolbar (Google Keep / Tasks Pill Toolbar) */}
      <div className="px-5 py-3 border-b border-gray-200/80 dark:border-gray-800 bg-white/80 dark:bg-[#202124]/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        {/* Ink Quick-Insert Snippets */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => insertSnippet('=== new_scene ===\nScene text goes here...')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-amber-500/15 text-xs font-medium transition-colors"
            title="Insert Ink Knot"
          >
            <GitBranch className="w-3.5 h-3.5 text-amber-500" />
            <span>+ Knot</span>
          </button>

          <button
            onClick={() => insertSnippet('* [Choice option] -> new_scene')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-amber-500/15 text-xs font-medium transition-colors"
            title="Insert Branching Choice"
          >
            <CornerDownRight className="w-3.5 h-3.5 text-sky-500" />
            <span>+ Choice</span>
          </button>

          <button
            onClick={onOpenPlaytest}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Playtest Chapter</span>
          </button>

          {settings.customApiEndpoint && (
            <button
              onClick={handleCustomApiAssist}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-500/15 hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 text-xs font-semibold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{aiLoading ? 'Generating...' : 'Custom API Assist'}</span>
            </button>
          )}
        </div>

        {/* Right Side Controls: Characters, Suggestions, Rollback, Fullscreen, Upload/Sync */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onOpenCharacters}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              charactersOpen
                ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                : 'bg-white dark:bg-[#28292d] border-gray-200 dark:border-gray-700 hover:border-amber-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Characters ({story.characters.length})</span>
          </button>

          <button
            onClick={onOpenSuggestions}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              suggestionsOpen
                ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                : 'bg-white dark:bg-[#28292d] border-gray-200 dark:border-gray-700 hover:border-sky-400'
            }`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>Suggestions ({openSuggestionsCount})</span>
          </button>

          <button
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 hover:border-violet-400 text-xs font-semibold transition-colors"
            title="7-Day Version History & Rollback"
          >
            <History className="w-3.5 h-3.5 text-violet-500" />
            <span className="hidden sm:inline">Rollback</span>
          </button>

          <button
            onClick={onToggleFullscreen}
            className="p-2 rounded-full bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 hover:border-gray-400 transition-colors"
            title={isFullscreen ? 'Exit Fullscreen (Alt+Enter)' : 'Zen Fullscreen (Alt+Enter)'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            onClick={() => onSaveAndSync(story.revision === 1 && hasUnsavedChanges ? 'uploaded' : 'edited')}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-60"
          >
            {isSaving ? (
              <span>Syncing...</span>
            ) : hasUnsavedChanges ? (
              <>
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Upload & Notify</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Synced (v{story.revision})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Google Keep Elevated Writing Surface */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8">
        <div
          className={`max-w-4xl mx-auto rounded-3xl border shadow-keep transition-all duration-300 p-6 sm:p-10 min-h-[75vh] flex flex-col ${
            CARD_ACCENT_STYLES[story.accentColor || 'default']
          }`}
        >
          {/* Story Title & Synopsis */}
          <input
            type="text"
            value={story.title}
            onChange={(e) => onUpdateStoryMeta(e.target.value, story.synopsis)}
            placeholder="Story Title..."
            className="w-full bg-transparent text-2xl sm:text-3xl font-bold tracking-tight focus:outline-none placeholder:opacity-40"
          />
          <input
            type="text"
            value={story.synopsis}
            onChange={(e) => onUpdateStoryMeta(story.title, e.target.value)}
            placeholder="Add a brief logline or synopsis for co-writers..."
            className="w-full bg-transparent text-xs sm:text-sm text-[#5f6368] dark:text-[#9aa0a6] mt-1.5 pb-4 border-b border-gray-200/70 dark:border-gray-800 focus:outline-none"
          />

          {/* Active Chapter Banner */}
          <div className="py-3 flex items-center justify-between text-xs text-[#5f6368] dark:text-[#9aa0a6]">
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              {activeChapter.title}
            </span>
            <span>
              Last edited by {story.lastEditedBy?.name} •{' '}
              {new Date(story.updatedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          {/* Main Story & Ink Script Canvas */}
          <textarea
            value={activeChapter.content}
            onChange={(e) => onUpdateChapterContent(e.target.value)}
            placeholder="Begin writing your chapter here... Use === knot === and * [Choice] -> knot for interactive branches."
            style={{
              fontSize: `${settings.fontSize}px`,
              lineHeight: settings.lineHeight,
            }}
            className={`w-full flex-1 bg-transparent resize-none focus:outline-none mt-2 ${fontClass}`}
          />
        </div>
      </div>
    </div>
  );
};
