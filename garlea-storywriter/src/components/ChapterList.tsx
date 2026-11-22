import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Edit3,
  Check,
} from 'lucide-react';
import { Chapter } from '../types/story';

interface ChapterListProps {
  chapters: Chapter[];
  activeChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  onAddChapter: () => void;
  onRenameChapter: (chapterId: string, newTitle: string) => void;
  onDeleteChapter: (chapterId: string) => void;
  onMoveChapter: (chapterId: string, direction: 'up' | 'down') => void;
}

export const ChapterList: React.FC<ChapterListProps> = ({
  chapters,
  activeChapterId,
  onSelectChapter,
  onAddChapter,
  onRenameChapter,
  onDeleteChapter,
  onMoveChapter,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const startEdit = (ch: Chapter, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(ch.id);
    setDraftTitle(ch.title);
  };

  const commitEdit = (id: string) => {
    if (draftTitle.trim()) {
      onRenameChapter(id, draftTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="w-64 flex-shrink-0 border-r border-gray-200/80 dark:border-gray-800 bg-white/60 dark:bg-[#1b1c20] flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-200/70 dark:border-gray-800 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
          Chapters ({chapters.length})
        </span>
        <button
          onClick={onAddChapter}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-colors"
          title="Add New Chapter"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {chapters.map((ch, idx) => {
          const active = ch.id === activeChapterId;
          const words = ch.content.trim().split(/\s+/).filter(Boolean).length;

          return (
            <div
              key={ch.id}
              onClick={() => onSelectChapter(ch.id)}
              className={`group p-2.5 rounded-xl border cursor-pointer transition-all duration-150 ${
                active
                  ? 'bg-amber-50/90 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 shadow-sm'
                  : 'bg-white dark:bg-[#202124] border-gray-200/70 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <FileText
                    className={`w-3.5 h-3.5 flex-shrink-0 ${
                      active ? 'text-amber-500' : 'text-gray-400'
                    }`}
                  />
                  {editingId === ch.id ? (
                    <div
                      className="flex items-center gap-1 flex-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && commitEdit(ch.id)}
                        className="w-full px-1.5 py-0.5 text-xs rounded bg-white dark:bg-[#17181b] border border-amber-500 focus:outline-none"
                      />
                      <button
                        onClick={() => commitEdit(ch.id)}
                        className="p-0.5 text-emerald-500"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold truncate">{ch.title}</span>
                  )}
                </div>

                {editingId !== ch.id && (
                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity">
                    <button
                      onClick={(e) => startEdit(ch, e)}
                      className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                      title="Rename Chapter"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    {idx > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveChapter(ch.id, 'up');
                        }}
                        className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3 h-3" />
                      </button>
                    )}
                    {idx < chapters.length - 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveChapter(ch.id, 'down');
                        }}
                        className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    )}
                    {chapters.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteChapter(ch.id);
                        }}
                        className="p-1 rounded hover:bg-rose-500/15 text-rose-500"
                        title="Delete Chapter"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#5f6368] dark:text-[#9aa0a6]">
                <span>Chapter {idx + 1}</span>
                <span>{words} words</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
