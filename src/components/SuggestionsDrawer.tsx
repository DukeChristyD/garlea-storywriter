import React, { useState, useEffect } from 'react';
import {
  X,
  MessageSquarePlus,
  CheckCircle2,
  Circle,
  Trash2,
  Send,
  Quote,
  PanelRightClose,
  PanelRightOpen,
  Megaphone,
} from 'lucide-react';
import { Chapter, StorySuggestion, UserProfile } from '../types/story';

interface SuggestionsDrawerProps {
  isOpen: boolean;
  isAnyDrawerOpen?: boolean;
  onClose: () => void;
  onOpen: () => void;
  suggestions: StorySuggestion[];
  chapters: Chapter[];
  activeChapterId: string;
  currentUser: UserProfile;
  initialQuote?: string;
  initialLineIdx?: number;
  initialStartIndex?: number;
  initialEndIndex?: number;
  onClearInitialQuote?: () => void;
  onAddSuggestion: (sug: StorySuggestion) => void;
  onToggleStatus: (id: string) => void;
  onDeleteSuggestion: (id: string) => void;
  focusedId?: string | null;
  onAnnounceSuggestions?: () => void;
}

export const SuggestionsDrawer: React.FC<SuggestionsDrawerProps> = ({
  isOpen,
  isAnyDrawerOpen = false,
  onClose,
  onOpen,
  suggestions,
  chapters,
  activeChapterId,
  currentUser,
  initialQuote = '',
  initialLineIdx,
  initialStartIndex,
  initialEndIndex,
  onClearInitialQuote,
  onAddSuggestion,
  onToggleStatus,
  onDeleteSuggestion,
  focusedId,
  onAnnounceSuggestions,
}) => {
  const [text, setText] = useState('');
  const [attachedQuote, setAttachedQuote] = useState(initialQuote);
  const [attachedLineIdx, setAttachedLineIdx] = useState<number | undefined>(initialLineIdx);
  const [attachedRange, setAttachedRange] = useState<{ start: number; end: number } | undefined>(
    Number.isInteger(initialStartIndex) && Number.isInteger(initialEndIndex) ? { start: initialStartIndex!, end: initialEndIndex! } : undefined
  );
  const [targetChapterId, setTargetChapterId] = useState<string>(activeChapterId);

  useEffect(() => {
    if (initialQuote) {
      setAttachedQuote(initialQuote);
    }
  }, [initialQuote]);

  useEffect(() => {
    setAttachedLineIdx(initialLineIdx);
  }, [initialLineIdx]);

  useEffect(() => {
    setAttachedRange(Number.isInteger(initialStartIndex) && Number.isInteger(initialEndIndex) ? { start: initialStartIndex!, end: initialEndIndex! } : undefined);
  }, [initialStartIndex, initialEndIndex]);

  useEffect(() => {
    if (activeChapterId) {
      setTargetChapterId(activeChapterId);
    }
  }, [activeChapterId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const chap = chapters.find((c) => c.id === targetChapterId);
    const sug: StorySuggestion = {
      id: `sug_${Date.now()}`,
      authorName: currentUser.displayName,
      authorPhoto: currentUser.photoURL,
      chapterId: chap?.id,
      chapterTitle: chap?.title,
      text: text.trim(),
      status: 'open',
      createdAt: Date.now(),
      selectedText: attachedQuote ? attachedQuote.trim() : undefined,
      lineIdx: attachedLineIdx,
      startIndex: attachedRange?.start,
      endIndex: attachedRange?.end,
    };

    onAddSuggestion(sug);
    setText('');
    setAttachedQuote('');
    setAttachedLineIdx(undefined);
    setAttachedRange(undefined);
    onClearInitialQuote?.();
  };

  const openList = suggestions.filter((s) => s.status === 'open');
  const resolvedList = suggestions.filter((s) => s.status === 'resolved');

  // When collapsed: render sleek slim edge toggle on the right (hidden if any side panel is open)
  if (!isOpen) {
    if (isAnyDrawerOpen) return null;
    return (
      <div className="absolute right-0 top-[58%] -translate-y-1/2 z-30">
        <button
          onClick={onOpen}
          className="flex items-center gap-1.5 py-3 px-1.5 rounded-l-2xl bg-white dark:bg-[#202124] border-l border-t border-b border-gray-200 dark:border-gray-700 shadow-keep text-xs font-semibold text-[#5f6368] dark:text-[#9aa0a6] hover:text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-500/10 transition-all select-none cursor-pointer"
          title="Expand Suggestions Panel"
        >
          <MessageSquarePlus className="w-4 h-4 text-sky-500" />
          <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold tracking-wide">
            Suggestions ({openList.length})
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-80 sm:w-96 h-full border-l border-gray-200 dark:border-gray-800 bg-white dark:bg-[#202124] flex flex-col shadow-xl animate-slide-in-right z-30 flex-shrink-0">
      {/* Header with Collapsible Toggle */}
      <div className="px-5 py-3.5 border-b border-gray-200/80 dark:border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/15 text-sky-500">
            <MessageSquarePlus className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Suggestions & Feedback</h3>
            <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
              {openList.length} open • {resolvedList.length} resolved
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
          title="Collapse Panel"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {/* Add Suggestion Form with Notion-style Quote Attachment */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-b border-gray-200/80 dark:border-gray-800 bg-[#f8f9fa] dark:bg-[#17181b] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-[#5f6368] dark:text-[#9aa0a6]">
            Target Chapter:
          </label>
          <select
            value={targetChapterId}
            onChange={(e) => setTargetChapterId(e.target.value)}
            className="text-xs px-2.5 py-1 rounded-lg bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none max-w-[180px] truncate"
          >
            <option value="">General Story</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        {/* Attached Selected Text Quote Box */}
        {attachedQuote && (
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start justify-between gap-2 animate-fade-in">
            <div className="flex items-start gap-1.5 min-w-0">
              <Quote className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-900 dark:text-amber-200 italic font-serif line-clamp-2">
                &ldquo;{attachedQuote}&rdquo;
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAttachedQuote('');
                setAttachedRange(undefined);
                onClearInitialQuote?.();
              }}
              className="p-0.5 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 rounded"
              title="Detach quote"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <textarea
          rows={2}
          placeholder="Suggest a twist, line edit, or choice branch..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-sky-500 resize-none"
        />

        <button
          type="submit"
          className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Comment</span>
        </button>
      </form>

      {/* Suggestion Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {suggestions.length === 0 ? (
          <p className="text-center text-xs text-[#5f6368] dark:text-[#9aa0a6] py-8">
            No suggestions yet. Highlight text in the editor to leave a pinned note or comment here.
          </p>
        ) : (
          <>
            <div className="space-y-2.5">
              {openList.map((sug) => {
                const isFocused = focusedId === sug.id;
                return (
                  <div
                    key={sug.id}
                    className={`p-3 rounded-2xl border transition-all duration-200 group ${isFocused
                      ? 'bg-amber-50/80 dark:bg-amber-500/15 border-amber-400 dark:border-amber-500 ring-2 ring-amber-400/30'
                      : 'bg-white dark:bg-[#28292d] border-gray-200/80 dark:border-gray-700/80 shadow-sm hover:border-gray-300'
                      }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        onClick={() => onToggleStatus(sug.id)}
                        className="mt-0.5 text-sky-500 hover:scale-110 transition-transform flex-shrink-0"
                        title="Mark as Resolved"
                      >
                        <Circle className="w-4 h-4" />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold truncate">{sug.authorName}</span>
                          <span className="text-[10px] text-[#5f6368] dark:text-[#9aa0a6]">
                            {new Date(sug.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>

                        {/* Quoted text span if attached */}
                        {sug.selectedText && (
                          <div className="mt-1.5 px-2 py-1 rounded bg-amber-500/10 border-l-2 border-amber-500 text-amber-900 dark:text-amber-200 text-[11px] italic font-serif truncate">
                            &ldquo;{sug.selectedText}&rdquo;
                          </div>
                        )}

                        <p className="mt-1.5 text-xs leading-relaxed text-[#202124] dark:text-[#e8eaed] break-words [overflow-wrap:anywhere]">
                          {sug.text}
                        </p>

                        {sug.chapterTitle && (
                          <div className="mt-2 flex items-center gap-1 text-[10px] text-[#5f6368] dark:text-[#9aa0a6]">
                            <span>in</span>
                            <span className="font-semibold">{sug.chapterTitle}</span>
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => onDeleteSuggestion(sug.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-rose-500 hover:bg-rose-500/10 rounded transition-opacity"
                        title="Delete Suggestion"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {resolvedList.length > 0 && (
              <div className="pt-2 border-t border-gray-200/70 dark:border-gray-800 space-y-2">
                <p className="text-[11px] font-semibold text-[#5f6368] dark:text-[#9aa0a6]">
                  Resolved ({resolvedList.length})
                </p>
                {resolvedList.map((sug) => (
                  <div
                    key={sug.id}
                    className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#17181b] border border-transparent flex items-start gap-2.5 opacity-70 group"
                  >
                    <button
                      onClick={() => onToggleStatus(sug.id)}
                      className="mt-0.5 text-emerald-500 flex-shrink-0"
                      title="Reopen Suggestion"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <div className="flex-1 min-w-0">
                      {sug.selectedText && (
                        <p className="text-[10px] italic text-[#5f6368] dark:text-[#9aa0a6] truncate mb-0.5">
                          &ldquo;{sug.selectedText}&rdquo;
                        </p>
                      )}
                      <p className="text-xs line-through text-[#5f6368] dark:text-[#9aa0a6] break-words [overflow-wrap:anywhere]">
                        {sug.text}
                      </p>
                      <span className="text-[10px] text-[#5f6368]">by {sug.authorName}</span>
                    </div>
                    <button
                      onClick={() => onDeleteSuggestion(sug.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-rose-500 hover:bg-rose-500/10 rounded transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Footer with Announce Suggestion button at bottom-left */}
      <div className="p-3 border-t border-gray-200/80 dark:border-gray-800 bg-[#f8f9fa] dark:bg-[#17181b] flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            onAnnounceSuggestions?.();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold border border-amber-500/25 transition-colors shadow-sm"
          title="Announce open suggestions to Discord or collaborators"
        >
          <Megaphone className="w-3.5 h-3.5 text-amber-500" />
          <span>Announce Suggestions</span>
        </button>
        <span className="text-[10px] text-[#5f6368] dark:text-[#9aa0a6]">
          {openList.length} open
        </span>
      </div>
    </div>
  );
};
