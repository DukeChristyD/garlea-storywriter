import React, { useState } from 'react';
import {
  X,
  MessageSquarePlus,
  CheckCircle2,
  Circle,
  Trash2,
  Send,
} from 'lucide-react';
import { Chapter, StorySuggestion, UserProfile } from '../types/story';

interface SuggestionsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  suggestions: StorySuggestion[];
  chapters: Chapter[];
  activeChapterId: string;
  currentUser: UserProfile;
  onAddSuggestion: (sug: StorySuggestion) => void;
  onToggleStatus: (id: string) => void;
  onDeleteSuggestion: (id: string) => void;
}

export const SuggestionsDrawer: React.FC<SuggestionsDrawerProps> = ({
  isOpen,
  onClose,
  suggestions,
  chapters,
  activeChapterId,
  currentUser,
  onAddSuggestion,
  onToggleStatus,
  onDeleteSuggestion,
}) => {
  const [text, setText] = useState('');
  const [targetChapterId, setTargetChapterId] = useState<string>(activeChapterId);

  if (!isOpen) return null;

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
    };

    onAddSuggestion(sug);
    setText('');
  };

  const openList = suggestions.filter((s) => s.status === 'open');
  const resolvedList = suggestions.filter((s) => s.status === 'resolved');

  return (
    <div className="w-80 sm:w-96 h-full border-l border-gray-200 dark:border-gray-800 bg-white dark:bg-[#202124] flex flex-col shadow-xl animate-slide-in-right z-20">
      {/* Google Tasks Style Header */}
      <div className="px-5 py-4 border-b border-gray-200/80 dark:border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/15 text-sky-500">
            <MessageSquarePlus className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Reader & Team Suggestions</h3>
            <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
              {openList.length} open • {resolvedList.length} resolved
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Add Suggestion Form */}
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

        <textarea
          rows={2}
          placeholder="Suggest a plot twist, dialogue tweak, or branch choice..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-sky-500 resize-none"
        />

        <button
          type="submit"
          className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Post Suggestion</span>
        </button>
      </form>

      {/* Google Tasks-like Checkable Suggestion Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {suggestions.length === 0 ? (
          <p className="text-center text-xs text-[#5f6368] dark:text-[#9aa0a6] py-8">
            No suggestions yet. Collaborators can leave actionable notes here.
          </p>
        ) : (
          <>
            <div className="space-y-2">
              {openList.map((sug) => (
                <div
                  key={sug.id}
                  className="p-3 rounded-2xl bg-white dark:bg-[#28292d] border border-gray-200/80 dark:border-gray-700/80 shadow-sm flex items-start gap-2.5 group transition-all"
                >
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
                    {sug.chapterTitle && (
                      <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.2 rounded bg-sky-500/10 text-sky-600 dark:text-sky-300 font-medium">
                        {sug.chapterTitle}
                      </span>
                    )}
                    <p className="mt-1 text-xs leading-relaxed">{sug.text}</p>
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

            {resolvedList.length > 0 && (
              <div className="pt-2 border-t border-gray-200/70 dark:border-gray-800 space-y-2">
                <p className="text-[11px] font-semibold text-[#5f6368] dark:text-[#9aa0a6]">
                  Completed ({resolvedList.length})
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
                      <p className="text-xs line-through text-[#5f6368] dark:text-[#9aa0a6]">
                        {sug.text}
                      </p>
                      <span className="text-[10px] text-[#5f6368]">by {sug.authorName}</span>
                    </div>
                    <button
                      onClick={() => onDeleteSuggestion(sug.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-rose-500"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
