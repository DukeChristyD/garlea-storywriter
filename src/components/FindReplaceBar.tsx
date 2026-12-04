import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Replace,
  ChevronUp,
  ChevronDown,
  X,
  CaseSensitive,
  Regex,
} from 'lucide-react';
import { Chapter } from '../types/story';

export interface FindMatch {
  chapterId: string;
  chapterTitle: string;
  start: number;
  end: number;
  lineIdx: number;
}

interface FindReplaceBarProps {
  isOpen: boolean;
  onClose: () => void;
  chapters: Chapter[];
  activeChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  onUpdateChapterById: (chapterId: string, content: string) => void;
  onHighlightMatch?: (chapterId: string, start: number, end: number, lineIdx: number) => void;
  onToast?: (msg: string, type?: 'success' | 'info' | 'error' | 'warning') => void;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const FindReplaceBar: React.FC<FindReplaceBarProps> = ({
  isOpen,
  onClose,
  chapters,
  activeChapterId,
  onSelectChapter,
  onUpdateChapterById,
  onHighlightMatch,
  onToast,
}) => {
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [scope, setScope] = useState<'chapter' | 'story'>('chapter');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const { matches, regexError } = useMemo<{ matches: FindMatch[]; regexError: string | null }>(() => {
    if (!findQuery) return { matches: [], regexError: null };

    let pattern: RegExp;
    try {
      const source = useRegex ? findQuery : escapeRegExp(findQuery);
      const flags = caseSensitive ? 'g' : 'gi';
      pattern = new RegExp(source, flags);
    } catch (err) {
      return {
        matches: [],
        regexError: err instanceof Error ? err.message : 'Invalid regular expression',
      };
    }

    const targetChapters =
      scope === 'chapter'
        ? chapters.filter((ch) => ch.id === activeChapterId)
        : chapters;

    const found: FindMatch[] = [];
    for (const ch of targetChapters) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(ch.content)) !== null) {
        if (match[0].length === 0) {
          pattern.lastIndex += 1;
          continue;
        }
        const lineIdx = ch.content.slice(0, match.index).split('\n').length - 1;
        found.push({
          chapterId: ch.id,
          chapterTitle: ch.title,
          start: match.index,
          end: match.index + match[0].length,
          lineIdx,
        });
        if (found.length >= 500) break;
      }
      if (found.length >= 500) break;
    }

    return { matches: found, regexError: null };
  }, [findQuery, caseSensitive, useRegex, scope, chapters, activeChapterId]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [findQuery, caseSensitive, useRegex, scope]);

  const navigateMatch = (direction: 1 | -1) => {
    if (matches.length === 0) return;
    const nextIdx = (activeMatchIdx + direction + matches.length) % matches.length;
    setActiveMatchIdx(nextIdx);
    const target = matches[nextIdx];
    if (target.chapterId !== activeChapterId) {
      onSelectChapter(target.chapterId);
    }
    onHighlightMatch?.(target.chapterId, target.start, target.end, target.lineIdx);
  };

  const handleReplaceCurrent = () => {
    if (matches.length === 0) return;
    const current = matches[activeMatchIdx] || matches[0];
    const chapter = chapters.find((ch) => ch.id === current.chapterId);
    if (!chapter) return;

    const updated =
      chapter.content.slice(0, current.start) +
      replaceQuery +
      chapter.content.slice(current.end);
    onUpdateChapterById(chapter.id, updated);
    onToast?.('Replaced 1 occurrence', 'info');
  };

  const handleReplaceAll = () => {
    if (!findQuery || regexError || matches.length === 0) return;
    let pattern: RegExp;
    try {
      const source = useRegex ? findQuery : escapeRegExp(findQuery);
      pattern = new RegExp(source, caseSensitive ? 'g' : 'gi');
    } catch {
      return;
    }

    const targetChapters =
      scope === 'chapter'
        ? chapters.filter((ch) => ch.id === activeChapterId)
        : chapters;

    let totalReplaced = 0;
    for (const ch of targetChapters) {
      const chMatches = ch.content.match(pattern);
      if (chMatches && chMatches.length > 0) {
        totalReplaced += chMatches.length;
        onUpdateChapterById(ch.id, ch.content.replace(pattern, replaceQuery));
      }
    }

    if (totalReplaced > 0) {
      onToast?.(
        `Replaced ${totalReplaced} occurrence${totalReplaced === 1 ? '' : 's'}`,
        'success'
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="sticky top-2 z-30 mx-auto max-w-2xl mb-4 rounded-2xl bg-white/95 dark:bg-[#202124]/95 garlea-glass border border-gray-200/90 dark:border-gray-700/80 shadow-xl p-2.5 space-y-2 animate-slide-in-up"
      role="region"
      aria-label="Find and Replace"
    >
      {/* Find Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowReplace((prev) => !prev)}
          className={`p-1.5 rounded-xl transition-colors ${
            showReplace
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : 'text-gray-400 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
          title="Toggle Replace"
          aria-label="Toggle Replace"
        >
          <Replace className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1 min-w-[160px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-transparent focus-within:border-amber-500/60">
          <Search className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                navigateMatch(e.shiftKey ? -1 : 1);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Find in text..."
            className="flex-1 bg-transparent text-xs text-[#202124] dark:text-[#e8eaed] placeholder-gray-400 focus:outline-none"
          />
          {findQuery && (
            <span className="text-[10px] font-mono text-[#5f6368] dark:text-[#9aa0a6] tabular-nums">
              {regexError
                ? 'ERR'
                : matches.length > 0
                ? `${activeMatchIdx + 1}/${matches.length}`
                : '0/0'}
            </span>
          )}
        </div>

        {/* Options */}
        <button
          type="button"
          onClick={() => setCaseSensitive((prev) => !prev)}
          className={`p-1.5 rounded-xl text-xs transition-colors ${
            caseSensitive
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : 'text-gray-400 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
          title="Match Case"
          aria-pressed={caseSensitive}
        >
          <CaseSensitive className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setUseRegex((prev) => !prev)}
          className={`p-1.5 rounded-xl text-xs transition-colors ${
            useRegex
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : 'text-gray-400 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
          title="Use Regular Expression"
          aria-pressed={useRegex}
        >
          <Regex className="w-3.5 h-3.5" />
        </button>

        {/* Scope Toggle */}
        <button
          type="button"
          onClick={() => setScope((prev) => (prev === 'chapter' ? 'story' : 'chapter'))}
          className="px-2 py-1 rounded-xl text-[10px] font-semibold bg-black/5 dark:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] hover:text-[#202124] dark:hover:text-white transition-colors"
          title="Switch search scope"
        >
          {scope === 'chapter' ? 'Chapter' : 'All Chapters'}
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => navigateMatch(-1)}
            disabled={matches.length === 0}
            className="p-1.5 rounded-xl text-gray-500 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 transition-colors"
            title="Previous match (Shift+Enter)"
            aria-label="Previous match"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigateMatch(1)}
            disabled={matches.length === 0}
            className="p-1.5 rounded-xl text-gray-500 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 transition-colors"
            title="Next match (Enter)"
            aria-label="Next match"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          title="Close (Esc)"
          aria-label="Close Find and Replace"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Replace Row */}
      {showReplace && (
        <div className="flex flex-wrap items-center gap-1.5 pl-8">
          <input
            type="text"
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleReplaceCurrent();
              }
            }}
            placeholder="Replace with..."
            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] text-xs text-[#202124] dark:text-[#e8eaed] placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-amber-500/60"
          />
          <button
            type="button"
            onClick={handleReplaceCurrent}
            disabled={matches.length === 0}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 disabled:opacity-35 transition-colors"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={matches.length === 0}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-500 hover:bg-amber-600 text-white disabled:opacity-35 transition-colors"
          >
            Replace All
          </button>
        </div>
      )}

      {regexError && (
        <p className="text-[11px] text-rose-500 pl-8">{regexError}</p>
      )}
    </div>
  );
};
