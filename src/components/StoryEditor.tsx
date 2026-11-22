import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Users,
  MessageSquarePlus,
  History,
  Play,
  Maximize2,
  Minimize2,
  GitBranch,
  CornerDownRight,
  Sparkles,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Plus,
  Minus,
  Quote,
  Eye,
  Edit2,
  ChevronDown,
  Share2,
} from 'lucide-react';
import {
  AppSettings,
  Chapter,
  CharacterProfile,
  Story,
  StoryAccentColor,
  StorySuggestion,
} from '../types/story';

interface StoryEditorProps {
  story: Story;
  activeChapter: Chapter;
  settings: AppSettings;
  isFullscreen: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  viewMode?: 'sheet' | 'raw';
  charactersOpen?: boolean;
  onToggleFullscreen: () => void;
  onUpdateStoryMeta: (title: string, synopsis: string) => void;
  onUpdateChapterContent: (content: string) => void;
  onOpenCharacters: () => void;
  onOpenSuggestions: (quote?: string) => void;
  onFocusSuggestion?: (id: string) => void;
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
  viewMode: propViewMode,
  charactersOpen = false,
  onToggleFullscreen,
  onUpdateStoryMeta,
  onUpdateChapterContent,
  onOpenCharacters,
  onOpenSuggestions,
  onFocusSuggestion,
}) => {
  const [aiLoading, setAiLoading] = useState(false);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [fontSize, setFontSize] = useState<number>(settings.fontSize || 16);
  const [selectedText, setSelectedText] = useState<string>('');
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number } | null>(null);
  const [internalViewMode, setInternalViewMode] = useState<'sheet' | 'raw'>('sheet');
  const viewMode = propViewMode ?? internalViewMode;
  const [editingBlockIdx, setEditingBlockIdx] = useState<number | null>(null);
  const [editingBlockContent, setEditingBlockContent] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // @ character autocomplete state
  const [atMentionActive, setAtMentionActive] = useState(false);
  const [atMentionFilter, setAtMentionFilter] = useState('');
  const [atMentionCursorPos, setAtMentionCursorPos] = useState(0);

  useEffect(() => {
    if (settings.fontSize) {
      setFontSize(settings.fontSize);
    }
  }, [settings.fontSize]);

  const fontClass =
    settings.fontFamily === 'serif'
      ? 'font-serif'
      : settings.fontFamily === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const insertSnippet = (snippet: string) => {
    const prefix = activeChapter.content.endsWith('\n') || !activeChapter.content ? '' : '\n\n';
    onUpdateChapterContent(activeChapter.content + prefix + snippet);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Formatting helpers for Excalidraw-style toolbar
  const applyFormatting = (prefix: string, suffix: string = prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const fullText = activeChapter.content;
    const selected = fullText.substring(start, end);

    if (selected) {
      const newText =
        fullText.substring(0, start) + prefix + selected + suffix + fullText.substring(end);
      onUpdateChapterContent(newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + prefix.length, end + prefix.length);
      }, 10);
    } else {
      const placeholder = 'text';
      const newText =
        fullText.substring(0, start) + prefix + placeholder + suffix + fullText.substring(end);
      onUpdateChapterContent(newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + prefix.length, start + prefix.length + placeholder.length);
      }, 10);
    }
  };

  // Track selection for Notion-style inline comments
  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const sel = textarea.value.substring(start, end).trim();

    if (sel.length > 0) {
      setSelectedText(sel);
      setSelectionRange({ start, end });
    } else {
      setSelectedText('');
      setSelectionRange(null);
    }
  };

  // @ character autocomplete handler
  const handleEditorKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    handleSelect(e as any);
    const textarea = e.currentTarget;
    const cursorPos = textarea.selectionStart;
    const textBefore = textarea.value.substring(0, cursorPos);

    // Find the last @ before cursor that isn't preceded by a word char
    const atMatch = textBefore.match(/(^|[\s\n])@([a-zA-Z0-9_ ]*)$/);
    if (atMatch) {
      setAtMentionActive(true);
      setAtMentionFilter(atMatch[2].toLowerCase());
      setAtMentionCursorPos(cursorPos);
    } else {
      setAtMentionActive(false);
      setAtMentionFilter('');
    }
  };

  const handleInsertMention = (charName: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const fullText = activeChapter.content;
    const textBefore = fullText.substring(0, atMentionCursorPos);
    const atIdx = textBefore.lastIndexOf('@');
    if (atIdx < 0) return;

    const mention = `@${charName}`;
    const newText = fullText.substring(0, atIdx) + mention + fullText.substring(atMentionCursorPos);
    onUpdateChapterContent(newText);
    setAtMentionActive(false);
    setAtMentionFilter('');

    setTimeout(() => {
      textarea.focus();
      const newPos = atIdx + mention.length;
      textarea.setSelectionRange(newPos, newPos);
    }, 10);
  };

  const filteredCharacters = useMemo(() => {
    if (!atMentionActive) return [];
    return story.characters.filter((c) =>
      c.name.toLowerCase().includes(atMentionFilter)
    );
  }, [atMentionActive, atMentionFilter, story.characters]);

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

  const openSuggestions = story.suggestions.filter(
    (s) => s.status === 'open' && (!s.chapterId || s.chapterId === activeChapter.id)
  );
  const openSuggestionsCount = story.suggestions.filter((s) => s.status === 'open').length;

  // Parse content into blocks for Sheet view
  const contentBlocks = useMemo(() => {
    const lines = activeChapter.content.split('\n');
    const blocks: { type: 'knot' | 'choice' | 'divert' | 'text' | 'empty'; raw: string; lineIdx: number }[] = [];

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) {
        blocks.push({ type: 'empty', raw: line, lineIdx: idx });
      } else if (/^={2,}\s*[a-zA-Z0-9_-]+\s*=*$/.test(trimmed)) {
        blocks.push({ type: 'knot', raw: line, lineIdx: idx });
      } else if (/^[*+]\s/.test(trimmed)) {
        blocks.push({ type: 'choice', raw: line, lineIdx: idx });
      } else if (/^->\s/.test(trimmed)) {
        blocks.push({ type: 'divert', raw: line, lineIdx: idx });
      } else {
        blocks.push({ type: 'text', raw: line, lineIdx: idx });
      }
    });

    return blocks;
  }, [activeChapter.content]);

  // Render formatted inline text with @mentions and suggestion highlights
  const renderFormattedText = (text: string) => {
    const segments: React.ReactNode[] = [];
    // Simple inline parser: **bold**, *italic*, <u>underline</u>, @Mention
    const regex = /(\*\*(.+?)\*\*)|(\*(.+?)\*)|(<u>(.+?)<\/u>)|(@[a-zA-Z0-9_ ]+)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        segments.push(text.substring(lastIndex, match.index));
      }
      if (match[1]) {
        // Bold
        segments.push(<strong key={match.index} className="font-bold">{match[2]}</strong>);
      } else if (match[3]) {
        // Italic
        segments.push(<em key={match.index} className="italic">{match[4]}</em>);
      } else if (match[5]) {
        // Underline
        segments.push(<u key={match.index}>{match[6]}</u>);
      } else if (match[0].startsWith('@')) {
        // @Mention
        segments.push(
          <span
            key={match.index}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#5865F2]/15 text-[#5865F2] dark:text-[#7983f5] text-[11px] font-semibold cursor-default"
          >
            {match[0]}
          </span>
        );
      }
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
      segments.push(text.substring(lastIndex));
    }

    // Apply suggestion highlight overlays
    const finalSegments: React.ReactNode[] = [];
    segments.forEach((seg, sIdx) => {
      if (typeof seg !== 'string') {
        finalSegments.push(seg);
        return;
      }
      let subText = seg;
      let highlighted = false;
      openSuggestions.forEach((sug) => {
        if (!sug.selectedText || sug.selectedText.length < 2) return;
        if (typeof subText === 'string' && subText.includes(sug.selectedText)) {
          const parts = subText.split(sug.selectedText);
          parts.forEach((part, pIdx) => {
            if (pIdx > 0) {
              finalSegments.push(
                <mark
                  key={`sug-${sug.id}-${sIdx}-${pIdx}`}
                  onClick={() => {
                    onFocusSuggestion?.(sug.id);
                    onOpenSuggestions();
                  }}
                  className="bg-amber-300/50 dark:bg-amber-500/30 text-amber-950 dark:text-amber-100 rounded px-1 py-0.5 border-b-2 border-amber-500 cursor-pointer font-medium hover:bg-amber-400/60 transition-colors"
                  title={`Suggestion by ${sug.authorName}`}
                >
                  {sug.selectedText}
                </mark>
              );
            }
            finalSegments.push(part);
          });
          highlighted = true;
        }
      });
      if (!highlighted) {
        finalSegments.push(subText);
      }
    });

    return finalSegments.length > 0 ? finalSegments : [text];
  };

  // Sheet view: click block to edit inline
  const handleBlockClick = (blockIdx: number, raw: string) => {
    setEditingBlockIdx(blockIdx);
    setEditingBlockContent(raw);
  };

  const commitBlockEdit = (blockIdx: number) => {
    const lines = activeChapter.content.split('\n');
    const block = contentBlocks[blockIdx];
    if (block) {
      lines[block.lineIdx] = editingBlockContent;
      onUpdateChapterContent(lines.join('\n'));
    }
    setEditingBlockIdx(null);
  };

  // Render Sheet mode blocks
  const renderSheetView = () => {
    if (contentBlocks.length === 0 || (contentBlocks.length === 1 && !contentBlocks[0].raw.trim())) {
      return (
        <div className="text-sm opacity-40 italic py-4">
          Empty chapter. Switch to Raw Ink to start writing, or use the toolbar to insert knots and choices.
        </div>
      );
    }

    return (
      <div className="space-y-1">
        {contentBlocks.map((block, idx) => {
          if (block.type === 'empty') return <div key={idx} className="h-3" />;

          const isEditing = editingBlockIdx === idx;

          if (isEditing) {
            return (
              <div key={idx} className="flex items-center gap-2">
                <input
                  autoFocus
                  value={editingBlockContent}
                  onChange={(e) => setEditingBlockContent(e.target.value)}
                  onBlur={() => commitBlockEdit(idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitBlockEdit(idx);
                    if (e.key === 'Escape') setEditingBlockIdx(null);
                  }}
                  className="w-full px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-[#17181b] border border-amber-500 focus:outline-none font-mono"
                />
              </div>
            );
          }

          if (block.type === 'knot') {
            const knotName = block.raw.replace(/^=+\s*/, '').replace(/\s*=+$/, '').trim();
            return (
              <div
                key={idx}
                onClick={() => handleBlockClick(idx, block.raw)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-sm font-semibold cursor-pointer hover:bg-amber-500/20 transition-colors mt-3 mb-1"
              >
                <GitBranch className="w-3.5 h-3.5 text-amber-500" />
                <span>{knotName}</span>
              </div>
            );
          }

          if (block.type === 'choice') {
            const choiceMatch = block.raw.match(/^[*+]\s*(?:\[([^\]]+)\]|([^-]+?))\s*(?:->\s*(.+))?$/);
            const label = choiceMatch ? (choiceMatch[1] || choiceMatch[2] || '').trim() : block.raw;
            const target = choiceMatch?.[3]?.trim() || '';
            return (
              <div
                key={idx}
                onClick={() => handleBlockClick(idx, block.raw)}
                className="ml-4 flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-700 dark:text-sky-300 text-sm cursor-pointer hover:bg-sky-500/20 transition-colors"
              >
                <CornerDownRight className="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
                <span className="font-medium">{label}</span>
                {target && (
                  <span className="text-[10px] opacity-60 ml-auto font-mono">→ {target}</span>
                )}
              </div>
            );
          }

          if (block.type === 'divert') {
            const divertTarget = block.raw.replace(/^->\s*/, '').trim();
            return (
              <div
                key={idx}
                onClick={() => handleBlockClick(idx, block.raw)}
                className="ml-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-[11px] font-mono text-[#5f6368] dark:text-[#9aa0a6] cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                <span>→ {divertTarget}</span>
              </div>
            );
          }

          // Regular text block
          return (
            <div
              key={idx}
              onClick={() => handleBlockClick(idx, block.raw)}
              className="py-1 px-1 rounded-md hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-text leading-relaxed transition-colors"
            >
              {renderFormattedText(block.raw)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#f8f9fa] dark:bg-[#17181b] relative">
      {/* Main Canvas Workspace with Excalidraw-Style Floating Toolbar */}
      <div className="flex-1 overflow-hidden relative flex">
        {/* Excalidraw-Style Left Floating Vertical Toolbar */}
        <aside
          aria-label="Editor Formatting Toolbar"
          className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1 p-1.5 rounded-2xl bg-white/95 dark:bg-[#202124]/95 border border-gray-200/90 dark:border-gray-700/80 shadow-keep backdrop-blur-md select-none animate-fade-in"
        >
          {/* Characters Drawer Toggle */}
          <button
            type="button"
            onClick={onOpenCharacters}
            className={`p-2 rounded-xl transition-all ${charactersOpen
              ? 'bg-amber-500 text-white shadow-sm'
              : 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15'
              }`}
            title={`Characters Cast (${story.characters.length}) - Type @ to mention`}
          >
            <Users className="w-4 h-4" />
          </button>

          {/* Divider */}
          <div className="w-5 h-px bg-gray-200 dark:bg-gray-700 my-0.5" />

          {/* Knot Insertion */}
          <button
            type="button"
            onClick={() => insertSnippet('=== knot_name ===\nScene text goes here...')}
            className="p-2 rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 transition-all"
            title="Insert Ink Knot (=== knot ===)"
          >
            <GitBranch className="w-4 h-4" />
          </button>

          {/* Choice Insertion */}
          <button
            type="button"
            onClick={() => insertSnippet('* [Choice option] -> knot_name')}
            className="p-2 rounded-xl text-sky-600 dark:text-sky-400 hover:bg-sky-500/15 transition-all"
            title="Insert Choice Branch (* [Choice] -> knot)"
          >
            <CornerDownRight className="w-4 h-4" />
          </button>

          {/* Divider */}
          <div className="w-5 h-px bg-gray-200 dark:bg-gray-700 my-0.5" />

          {/* Bold */}
          <button
            type="button"
            onClick={() => applyFormatting('**')}
            className="p-2 rounded-xl text-[#5f6368] dark:text-[#9aa0a6] hover:text-[#202124] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Bold (**text**)"
          >
            <Bold className="w-4 h-4" />
          </button>

          {/* Italic */}
          <button
            type="button"
            onClick={() => applyFormatting('*')}
            className="p-2 rounded-xl text-[#5f6368] dark:text-[#9aa0a6] hover:text-[#202124] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Italic (*text*)"
          >
            <Italic className="w-4 h-4" />
          </button>

          {/* Underline */}
          <button
            type="button"
            onClick={() => applyFormatting('<u>', '</u>')}
            className="p-2 rounded-xl text-[#5f6368] dark:text-[#9aa0a6] hover:text-[#202124] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Underline (<u>text</u>)"
          >
            <Underline className="w-4 h-4" />
          </button>

          {/* Divider */}
          <div className="w-5 h-px bg-gray-200 dark:bg-gray-700 my-0.5" />

          {/* Alignment Controls */}
          <button
            type="button"
            onClick={() => setTextAlign('left')}
            className={`p-2 rounded-xl transition-colors ${textAlign === 'left'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
              : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            title="Align Left"
          >
            <AlignLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setTextAlign('center')}
            className={`p-2 rounded-xl transition-colors ${textAlign === 'center'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
              : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            title="Align Center"
          >
            <AlignCenter className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setTextAlign('right')}
            className={`p-2 rounded-xl transition-colors ${textAlign === 'right'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
              : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            title="Align Right"
          >
            <AlignRight className="w-4 h-4" />
          </button>

          {/* Divider */}
          <div className="w-5 h-px bg-gray-200 dark:bg-gray-700 my-0.5" />

          {/* Font Size Adjusters */}
          <button
            type="button"
            onClick={() => setFontSize((prev) => Math.min(prev + 1, 28))}
            className="p-1.5 rounded-lg text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Increase Font Size"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <span className="text-[10px] font-mono text-[#5f6368] dark:text-[#9aa0a6]">
            {fontSize}
          </span>

          <button
            type="button"
            onClick={() => setFontSize((prev) => Math.max(prev - 1, 12))}
            className="p-1.5 rounded-lg text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Decrease Font Size"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </aside>

        {/* Canvas Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto pl-16 sm:pl-20 pr-4 sm:pr-8 py-6">
          <div
            className={`max-w-4xl mx-auto rounded-3xl border shadow-keep transition-all duration-300 p-6 sm:p-10 min-h-[75vh] flex flex-col relative ${CARD_ACCENT_STYLES[story.accentColor || 'default']
              }`}
          >
            {/* Direct Canvas Workspace Insertion Bar */}
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-200/60 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => insertSnippet('=== knot_name ===\nScene content goes here...')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold border border-amber-500/20 transition-colors"
                  title="Insert Knot into Canvas"
                >
                  <GitBranch className="w-3.5 h-3.5 text-amber-500" />
                  <span>+ Knot</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('* [Choice branch option] -> target_knot')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-semibold border border-sky-500/20 transition-colors"
                  title="Insert Choice into Canvas"
                >
                  <CornerDownRight className="w-3.5 h-3.5 text-sky-500" />
                  <span>+ Choice</span>
                </button>
              </div>

              {/* Notion-Style Inline Suggestion Trigger when text is highlighted */}
              {selectedText && (
                <button
                  type="button"
                  onClick={() => onOpenSuggestions(selectedText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold shadow-md animate-scale-in transition-all"
                  title="Attach Suggestion to Selected Text"
                >
                  <Quote className="w-3 h-3" />
                  <span>Suggest on Selection ({selectedText.slice(0, 15)}...)</span>
                </button>
              )}
            </div>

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

            {/* Active Chapter Banner & Suggestions Highlight Indicators */}
            <div className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5f6368] dark:text-[#9aa0a6]">
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                {activeChapter.title}
              </span>

              {/* Active highlighted suggestion chips for this chapter */}
              {openSuggestions.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    Highlighted threads:
                  </span>
                  {openSuggestions.map((sug) => (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => {
                        onFocusSuggestion?.(sug.id);
                        onOpenSuggestions();
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-[10px] font-medium border border-amber-500/30 transition-colors"
                      title={sug.text}
                    >
                      <Quote className="w-2.5 h-2.5 text-amber-500" />
                      <span className="max-w-[100px] truncate">
                        {sug.selectedText || sug.text}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <span>
                Last edited by {story.lastEditedBy?.name || 'Writer'} •{' '}
                {new Date(story.updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            {/* Writing Surface: Sheet View or Raw Textarea */}
            {viewMode === 'raw' ? (
              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={activeChapter.content}
                  onChange={(e) => onUpdateChapterContent(e.target.value)}
                  onSelect={handleSelect}
                  onMouseUp={handleSelect}
                  onKeyUp={handleEditorKeyUp}
                  placeholder="Begin writing your chapter here... Use === knot === and * [Choice] -> knot for interactive branches. Type @ to mention characters."
                  style={{
                    fontSize: `${fontSize}px`,
                    lineHeight: settings.lineHeight,
                    textAlign,
                  }}
                  className={`w-full flex-1 bg-transparent resize-none focus:outline-none mt-2 min-h-[50vh] ${fontClass}`}
                />

                {/* @ Character Autocomplete Dropdown */}
                {atMentionActive && filteredCharacters.length > 0 && (
                  <div className="absolute left-4 top-16 w-56 py-1.5 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in max-h-48 overflow-y-auto">
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
                      Characters
                    </div>
                    {filteredCharacters.map((char) => (
                      <button
                        key={char.id}
                        onClick={() => handleInsertMention(char.name)}
                        className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 transition-colors"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#5865F2]/20 text-[#5865F2] text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                          {char.name.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate">{char.name}</div>
                          <div className="text-[10px] font-normal text-[#5f6368] dark:text-[#9aa0a6] truncate">{char.role}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {atMentionActive && filteredCharacters.length === 0 && story.characters.length === 0 && (
                  <div className="absolute left-4 top-16 w-56 py-3 px-3 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                    No characters yet. Open the Characters panel to create some.
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: settings.lineHeight,
                  textAlign,
                }}
                className={`w-full flex-1 bg-transparent mt-2 p-2 rounded-xl overflow-y-auto ${fontClass}`}
              >
                {renderSheetView()}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
