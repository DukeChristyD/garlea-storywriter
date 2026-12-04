import React, { useState } from 'react';
import { GripVertical, GitBranch, ListTree, ChevronRight, Focus } from 'lucide-react';
import { ChapterSceneBlock } from '../utils/formattingAndScenes';

interface SceneOutlineRailProps {
  scenes: ChapterSceneBlock[];
  activeSceneId?: string | null;
  isolatedSceneId?: string | null;
  onJumpToScene: (scene: ChapterSceneBlock) => void;
  onToggleIsolateScene: (sceneId: string) => void;
  onReorderScenes: (fromIndex: number, toIndex: number) => void;
}

/**
 * Collapsible right-hand Scene Navigator & Drag-to-Reorder outline rail
 * for multi-scene chapters.
 */
export const SceneOutlineRail: React.FC<SceneOutlineRailProps> = ({
  scenes,
  activeSceneId,
  isolatedSceneId,
  onJumpToScene,
  onToggleIsolateScene,
  onReorderScenes,
}) => {
  const [open, setOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  if (scenes.length === 0) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden xl:flex items-center gap-1.5 py-2.5 px-2 rounded-l-2xl bg-[var(--bg-surface)]/95 garlea-glass border-l border-t border-b border-[var(--border-subtle)] shadow-keep text-[11px] font-semibold text-[var(--text-secondary)] hover:text-amber-500 transition-all select-none absolute right-0 top-16 z-20"
        title="Open Scene Outline Rail"
      >
        <ListTree className="w-3.5 h-3.5 text-amber-500" />
        <span className="[writing-mode:vertical-rl] rotate-180 tracking-wide">
          Scenes ({scenes.length})
        </span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Scene Outline Rail"
      className="hidden xl:flex w-60 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 garlea-glass z-20 animate-slide-in-right flex-shrink-0"
    >
      <div className="px-3.5 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ListTree className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-xs font-bold">Scene Outline</span>
          <span className="text-[10px] font-mono text-[var(--text-secondary)]">
            ({scenes.length})
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-colors"
          title="Collapse Scene Outline"
          aria-label="Collapse Scene Outline"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {scenes.map((scene, idx) => {
          const isActive = activeSceneId === scene.id;
          const isIsolated = isolatedSceneId === scene.id;
          const isDropTarget = overIdx === idx && dragIdx !== null && dragIdx !== idx;

          return (
            <div
              key={scene.id}
              draggable={scenes.length > 1}
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                if (overIdx !== idx) setOverIdx(idx);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorderScenes(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              onClick={() => onJumpToScene(scene)}
              className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl cursor-pointer transition-all text-left ${
                isDropTarget
                  ? 'ring-2 ring-amber-500 bg-amber-500/10'
                  : isActive
                  ? 'bg-amber-500/15 text-[#202124] dark:text-white'
                  : 'hover:bg-black/5 dark:hover:bg-white/5 text-[var(--text-secondary)]'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {scenes.length > 1 && (
                  <GripVertical className="w-3 h-3 opacity-30 group-hover:opacity-80 cursor-grab flex-shrink-0" />
                )}
                <GitBranch className="w-3 h-3 text-amber-500 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{scene.title}</div>
                  <div className="text-[10px] font-mono opacity-70">
                    {scene.wordCount}w · {scene.choiceCount}c
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleIsolateScene(scene.id);
                }}
                className={`p-1 rounded-lg transition-colors flex-shrink-0 ${
                  isIsolated
                    ? 'bg-amber-500 text-white'
                    : 'opacity-0 group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
                title={isIsolated ? 'Exit Single-Scene Focus' : 'Focus Only This Scene'}
                aria-label="Focus single scene"
              >
                <Focus className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="px-3 py-2 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)]">
        Drag scenes to reorder · Ctrl+Shift+Enter for new scene
      </div>
    </aside>
  );
};
