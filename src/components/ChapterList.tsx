import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Edit3,
  Check,
  Layers,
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
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const activeChapter = chapters.find((c) => c.id === activeChapterId) || chapters[0];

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
    <div className="w-full flex-shrink-0 border-t border-gray-200/80 dark:border-gray-800 bg-white/90 dark:bg-[#1b1c20]/95 backdrop-blur-md shadow-lg transition-all duration-300 z-20">
      {/* Header Bar / Toggle Header (Always visible & keeps + New Chapter accessible) */}
      <div className="h-10 px-4 flex items-center justify-between border-b border-gray-200/50 dark:border-gray-800/60 select-none">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] hover:text-[#202124] dark:hover:text-white transition-colors"
            title={isCollapsed ? 'Expand Chapters Dock' : 'Collapse Chapters Dock'}
          >
            {isCollapsed ? (
              <ChevronUp className="w-4 h-4 text-amber-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-500" />
            )}
            <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Chapters ({chapters.length})</span>
            </span>
          </button>

          {activeChapter && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-semibold border border-amber-500/20 max-w-[220px] truncate">
              <span>Active:</span>
              <strong className="truncate font-semibold">{activeChapter.title}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* + New Chapter: accessible in both collapsed and expanded states */}
          <button
            onClick={onAddChapter}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-all duration-150 hover:-translate-y-0.5"
            title="Create New Chapter"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chapter</span>
          </button>
        </div>
      </div>

      {/* Horizontal Scrollable Chapters Strip */}
      {!isCollapsed && (
        <div className="h-28 px-4 py-3 flex items-center gap-3 overflow-x-auto scrollbar-thin animate-fade-in">
          {chapters.map((ch, idx) => {
            const active = ch.id === activeChapterId;
            const words = ch.content.trim().split(/\s+/).filter(Boolean).length;

            return (
              <div
                key={ch.id}
                onClick={() => onSelectChapter(ch.id)}
                className={`group w-60 h-full flex-shrink-0 p-3 rounded-2xl border cursor-pointer flex flex-col justify-between transition-all duration-150 ${
                  active
                    ? 'bg-amber-50/90 dark:bg-amber-500/15 border-amber-400 dark:border-amber-500/50 shadow-sm ring-1 ring-amber-400/30'
                    : 'bg-white dark:bg-[#202124] border-gray-200/80 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 hover:shadow-keep'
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
                          className="p-0.5 text-emerald-500 hover:bg-emerald-500/10 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-semibold truncate text-[#202124] dark:text-[#e8eaed]">
                          {ch.title}
                        </span>
                        <span className="text-[10px] font-mono text-[#5f6368] dark:text-[#9aa0a6] opacity-70 flex-shrink-0">
                          {ch.content.trim().split(/\s+/).filter(Boolean).length}w
                        </span>
                      </div>
                    )}
                  </div>

                  {editingId !== ch.id && (
                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity">
                      <button
                        onClick={(e) => startEdit(ch, e)}
                        className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6]"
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
                          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6]"
                          title="Move Left"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                      )}
                      {idx < chapters.length - 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveChapter(ch.id, 'down');
                          }}
                          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6]"
                          title="Move Right"
                        >
                          <ChevronRight className="w-3 h-3" />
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

                <div className="flex items-center justify-between text-[11px] text-[#5f6368] dark:text-[#9aa0a6] pt-1 border-t border-gray-100 dark:border-gray-800/60">
                  <span className="font-medium">Chapter {idx + 1}</span>
                  <span>{words} words</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
