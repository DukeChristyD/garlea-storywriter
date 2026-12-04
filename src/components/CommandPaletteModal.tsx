import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  BookOpen,
  FileText,
  GitBranch,
  Play,
  Network,
  Settings,
  History,
  Users,
  MessageSquare,
  Maximize2,
  Plus,
  Save,
  Keyboard,
  Palette,
  CornerDownLeft,
} from 'lucide-react';
import { Story, ThemeMode } from '../types/story';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

export interface CommandItem {
  id: string;
  group: 'Actions' | 'Stories' | 'Chapters' | 'Ink Knots' | 'Themes';
  title: string;
  subtitle?: string;
  shortcut?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  stories: Story[];
  activeStory: Story | null;
  activeChapterId: string;
  currentTheme: ThemeMode;
  onSelectStory: (storyId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onJumpToKnot: (chapterId: string, knotName: string, lineIdx: number) => void;
  onNewStory: () => void;
  onNewChapter: () => void;
  onSaveAndSync: () => void;
  onOpenFindReplace: () => void;
  onOpenPlaytest: () => void;
  onOpenFlowchart: () => void;
  onOpenHistory: () => void;
  onOpenCharacters: () => void;
  onOpenSuggestions: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onToggleFullscreen: () => void;
  onSelectTheme: (theme: ThemeMode) => void;
}

const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'sage', label: 'Sage' },
  { id: 'dark', label: 'Dark' },
  { id: 'midnight', label: 'Midnight' },
  { id: 'nord', label: 'Nord' },
  { id: 'forest', label: 'Forest' },
  { id: 'plum', label: 'Plum' },
];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  stories,
  activeStory,
  activeChapterId,
  currentTheme,
  onSelectStory,
  onSelectChapter,
  onJumpToKnot,
  onNewStory,
  onNewChapter,
  onSaveAndSync,
  onOpenFindReplace,
  onOpenPlaytest,
  onOpenFlowchart,
  onOpenHistory,
  onOpenCharacters,
  onOpenSuggestions,
  onOpenSettings,
  onOpenShortcuts,
  onToggleFullscreen,
  onSelectTheme,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useModalAccessibility(isOpen, onClose, modalRef, inputRef);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    // Actions
    list.push(
      {
        id: 'action-save',
        group: 'Actions',
        title: 'Save & Sync Story',
        subtitle: 'Commit changes to cloud and notify collaborators',
        shortcut: 'Ctrl+S',
        icon: <Save className="w-4 h-4 text-emerald-500" />,
        onSelect: onSaveAndSync,
      },
      {
        id: 'action-find',
        group: 'Actions',
        title: 'Find & Replace',
        subtitle: 'Search across active chapter or full story',
        shortcut: 'Ctrl+F',
        icon: <Search className="w-4 h-4 text-sky-500" />,
        onSelect: onOpenFindReplace,
      },
      {
        id: 'action-new-story',
        group: 'Actions',
        title: 'Create New Story',
        subtitle: 'Open a fresh story tab in the workspace',
        icon: <Plus className="w-4 h-4 text-amber-500" />,
        onSelect: onNewStory,
      },
      {
        id: 'action-new-chapter',
        group: 'Actions',
        title: 'Add New Chapter',
        subtitle: activeStory ? `In "${activeStory.title}"` : 'Requires active story',
        icon: <FileText className="w-4 h-4 text-amber-500" />,
        onSelect: onNewChapter,
      },
      {
        id: 'action-playtest',
        group: 'Actions',
        title: 'Interactive Playtest',
        subtitle: 'Play through branching Ink choices',
        icon: <Play className="w-4 h-4 text-emerald-500" />,
        onSelect: onOpenPlaytest,
      },
      {
        id: 'action-flowchart',
        group: 'Actions',
        title: 'Story Flowchart & Export',
        subtitle: 'Inspect branching graph and jump to knots',
        icon: <Network className="w-4 h-4 text-indigo-500" />,
        onSelect: onOpenFlowchart,
      },
      {
        id: 'action-characters',
        group: 'Actions',
        title: 'Open Cast Roster',
        subtitle: 'View and edit story characters',
        icon: <Users className="w-4 h-4 text-sky-500" />,
        onSelect: onOpenCharacters,
      },
      {
        id: 'action-suggestions',
        group: 'Actions',
        title: 'Open Suggestions Drawer',
        subtitle: 'Review collaborator feedback threads',
        icon: <MessageSquare className="w-4 h-4 text-violet-500" />,
        onSelect: onOpenSuggestions,
      },
      {
        id: 'action-history',
        group: 'Actions',
        title: '7-Day Version History',
        subtitle: 'Preview or roll back past snapshots',
        icon: <History className="w-4 h-4 text-indigo-500" />,
        onSelect: onOpenHistory,
      },
      {
        id: 'action-fullscreen',
        group: 'Actions',
        title: 'Toggle Focus Fullscreen',
        shortcut: 'Alt+Enter',
        icon: <Maximize2 className="w-4 h-4 text-gray-500" />,
        onSelect: onToggleFullscreen,
      },
      {
        id: 'action-shortcuts',
        group: 'Actions',
        title: 'Keyboard Shortcuts',
        subtitle: 'View all editor and navigation shortcuts',
        shortcut: '?',
        icon: <Keyboard className="w-4 h-4 text-amber-500" />,
        onSelect: onOpenShortcuts,
      },
      {
        id: 'action-settings',
        group: 'Actions',
        title: 'Studio Settings',
        subtitle: 'Typography, webhooks, and Firebase config',
        icon: <Settings className="w-4 h-4 text-gray-500" />,
        onSelect: onOpenSettings,
      }
    );

    // Stories
    stories.forEach((story) => {
      list.push({
        id: `story-${story.id}`,
        group: 'Stories',
        title: story.title || 'Untitled Story',
        subtitle: `${story.chapters.length} chapter${story.chapters.length === 1 ? '' : 's'}${
          activeStory?.id === story.id ? ' • Active' : ''
        }`,
        icon: <BookOpen className="w-4 h-4 text-amber-500" />,
        onSelect: () => onSelectStory(story.id),
      });
    });

    // Chapters & Knots in Active Story
    if (activeStory) {
      activeStory.chapters.forEach((chapter, chIdx) => {
        list.push({
          id: `chapter-${chapter.id}`,
          group: 'Chapters',
          title: chapter.title || `Chapter ${chIdx + 1}`,
          subtitle: chapter.id === activeChapterId ? 'Current chapter' : `Chapter ${chIdx + 1}`,
          icon: <FileText className="w-4 h-4 text-sky-500" />,
          onSelect: () => onSelectChapter(chapter.id),
        });

        const lines = chapter.content.split('\n');
        lines.forEach((line, lineIdx) => {
          const match = line.trim().match(/^={2,}\s*(.+?)\s*=*$/);
          if (match && match[1].trim().length > 0 && !/^=+$/.test(match[1].trim())) {
            const knotName = match[1].trim();
            list.push({
              id: `knot-${chapter.id}-${knotName}-${lineIdx}`,
              group: 'Ink Knots',
              title: knotName.replace(/_/g, ' '),
              subtitle: `=== ${knotName} === • ${chapter.title}`,
              icon: <GitBranch className="w-4 h-4 text-purple-500" />,
              onSelect: () => onJumpToKnot(chapter.id, knotName, lineIdx),
            });
          }
        });
      });
    }

    // Themes
    THEMES.forEach((theme) => {
      list.push({
        id: `theme-${theme.id}`,
        group: 'Themes',
        title: `Switch Theme: ${theme.label}`,
        subtitle: currentTheme === theme.id ? 'Currently active' : undefined,
        icon: <Palette className="w-4 h-4 text-rose-400" />,
        onSelect: () => onSelectTheme(theme.id),
      });
    });

    return list;
  }, [
    stories,
    activeStory,
    activeChapterId,
    currentTheme,
    onSaveAndSync,
    onOpenFindReplace,
    onNewStory,
    onNewChapter,
    onOpenPlaytest,
    onOpenFlowchart,
    onOpenCharacters,
    onOpenSuggestions,
    onOpenHistory,
    onToggleFullscreen,
    onOpenShortcuts,
    onOpenSettings,
    onSelectStory,
    onSelectChapter,
    onJumpToKnot,
    onSelectTheme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q))
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/45 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl rounded-3xl bg-white/95 dark:bg-[#202124]/95 garlea-glass border border-gray-200/80 dark:border-gray-700/80 shadow-2xl overflow-hidden animate-scale-in"
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-200/80 dark:border-gray-700/70">
          <Search className="w-4 h-4 text-amber-500 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to story, chapter, knot, theme, or action..."
            className="flex-1 bg-transparent text-sm text-[#202124] dark:text-[#e8eaed] placeholder-gray-400 focus:outline-none"
          />
          <kbd className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-black/5 dark:bg-white/10 text-gray-500 dark:text-gray-400">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-500 dark:text-gray-400">
              No matching commands, chapters, or knots found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const prevGroup = idx > 0 ? filtered[idx - 1].group : null;
              const showGroupHeader = item.group !== prevGroup;

              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      item.onSelect();
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left transition-all ${
                      isSelected
                        ? 'bg-amber-500/12 dark:bg-amber-500/20 text-[#202124] dark:text-white shadow-sm'
                        : 'text-[#202124] dark:text-[#e8eaed] hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-center flex-shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.title}</div>
                        {item.subtitle && (
                          <div className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6] truncate">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                    </div>

                    {item.shortcut ? (
                      <kbd className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-black/5 dark:bg-white/10 text-gray-500 dark:text-gray-400 flex-shrink-0">
                        {item.shortcut}
                      </kbd>
                    ) : (
                      isSelected && (
                        <CornerDownLeft className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                      )
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-gray-200/70 dark:border-gray-700/60 bg-black/[0.02] dark:bg-white/[0.02] flex items-center justify-between text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
          <span>Use ↑↓ to navigate, Enter to run</span>
          <span>{filtered.length} results</span>
        </div>
      </div>
    </div>
  );
};
