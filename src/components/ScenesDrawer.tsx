import React, { useMemo, useState } from 'react';
import { Check, Focus, GitBranch, GripVertical, ListTree, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ChapterSceneBlock, toKnotName } from '../utils/formattingAndScenes';
import { DrawerShell } from './DrawerShell';

interface ScenesDrawerProps {
  chapterTitle: string;
  scenes: ChapterSceneBlock[];
  activeSceneId?: string | null;
  isolatedSceneId?: string | null;
  onClose: () => void;
  onJumpToScene: (scene: ChapterSceneBlock) => void;
  onToggleIsolateScene: (sceneId: string) => void;
  onReorderScenes: (fromIndex: number, toIndex: number) => void;
  onAddScene: (name: string) => void;
  onRenameScene: (scene: ChapterSceneBlock, newName: string) => void;
  onDeleteScene: (sceneIndex: number) => void;
}

function scenePreview(scene: ChapterSceneBlock): string {
  const body = scene.rawText.split('\n').slice(scene.hasHeader ? 1 : 0);
  const firstProse = body.find((line) => {
    const t = line.trim();
    return t && !t.startsWith('*') && !t.startsWith('->') && !t.startsWith('//') && !t.startsWith('+');
  });
  return (firstProse || '').replace(/\*\*|<\/?u>|\*/g, '').trim();
}

export const ScenesDrawer: React.FC<ScenesDrawerProps> = ({
  chapterTitle,
  scenes,
  activeSceneId,
  isolatedSceneId,
  onClose,
  onJumpToScene,
  onToggleIsolateScene,
  onReorderScenes,
  onAddScene,
  onRenameScene,
  onDeleteScene,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newSceneName, setNewSceneName] = useState('');

  const totals = useMemo(
    () => scenes.reduce((acc, s) => ({ words: acc.words + s.wordCount, choices: acc.choices + s.choiceCount }), { words: 0, choices: 0 }),
    [scenes]
  );

  const commitRename = (scene: ChapterSceneBlock) => {
    const next = toKnotName(renameValue);
    if (next && next !== scene.name) onRenameScene(scene, next);
    setRenamingId(null);
  };

  return (
    <DrawerShell
      icon={ListTree}
      tone="emerald"
      title="Scenes"
      subtitle={`${scenes.length} ${scenes.length === 1 ? 'scene' : 'scenes'} · ${totals.words} words · ${chapterTitle}`}
      onClose={onClose}
      footer={
        <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)] bg-black/[0.02] dark:bg-white/[0.02]">
          Drag to reorder · double-click to rename · Ctrl+Shift+Enter in the editor adds a scene
        </div>
      }
    >
      <form
        className="p-3.5 border-b border-[var(--border-subtle)] bg-black/[0.02] dark:bg-white/[0.02] flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onAddScene(toKnotName(newSceneName) || 'scene');
          setNewSceneName('');
        }}
      >
        <input
          value={newSceneName}
          onChange={(e) => setNewSceneName(e.target.value)}
          placeholder="New scene name (optional)"
          className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-emerald-500"
          aria-label="New scene name"
        />
        <button
          type="submit"
          className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors flex-shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Scene</span>
        </button>
      </form>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {scenes.length === 0 ? (
          <div className="text-center py-12 px-4">
            <ListTree className="w-8 h-8 text-emerald-500/40 mx-auto mb-2" />
            <p className="text-xs text-[var(--text-secondary)]">No scenes yet. Add one above or type <code>=== name ===</code> in the editor.</p>
          </div>
        ) : (
          scenes.map((scene, idx) => {
            const isActive = activeSceneId === scene.id;
            const isIsolated = isolatedSceneId === scene.id;
            const isDropTarget = overIdx === idx && dragIdx !== null && dragIdx !== idx;
            const preview = scenePreview(scene);
            const renaming = renamingId === scene.id;
            const confirming = confirmDeleteId === scene.id;

            return (
              <div
                key={scene.id}
                draggable={scenes.length > 1 && !renaming}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  setDragIdx(idx);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overIdx !== idx) setOverIdx(idx);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null && dragIdx !== idx) onReorderScenes(dragIdx, idx);
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onClick={() => !renaming && onJumpToScene(scene)}
                className={`p-3 rounded-2xl border shadow-sm cursor-pointer transition-all group ${
                  isDropTarget
                    ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-500/10'
                    : isActive
                    ? 'border-emerald-500/60 bg-emerald-500/[0.07]'
                    : 'bg-white dark:bg-[#28292d] border-gray-200/80 dark:border-gray-700/80 hover:shadow-keep'
                } ${dragIdx === idx ? 'opacity-50' : ''}`}
              >
                <div className="flex items-start gap-2">
                  {scenes.length > 1 && (
                    <GripVertical className="w-3.5 h-3.5 mt-0.5 opacity-30 group-hover:opacity-80 cursor-grab flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono text-[var(--text-secondary)] flex-shrink-0">{idx + 1}</span>
                      <GitBranch className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                      {renaming ? (
                        <input
                          autoFocus
                          value={renameValue}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(scene);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          onBlur={() => commitRename(scene)}
                          className="flex-1 min-w-0 px-1.5 py-0.5 text-xs font-semibold rounded-md bg-[var(--bg-surface)] border border-emerald-500 focus:outline-none"
                          aria-label="Scene name"
                        />
                      ) : (
                        <h4
                          className="text-sm font-bold truncate"
                          onDoubleClick={(e) => {
                            if (!scene.hasHeader) return;
                            e.stopPropagation();
                            setRenameValue(scene.name);
                            setRenamingId(scene.id);
                          }}
                          title={scene.hasHeader ? 'Double-click to rename' : 'Text before the first scene header'}
                        >
                          {scene.title}
                        </h4>
                      )}
                    </div>
                    {preview && (
                      <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2 break-words">{preview}</p>
                    )}
                    <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-mono text-[var(--text-secondary)]">
                      <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/5">{scene.wordCount}w</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/5">{scene.choiceCount} choices</span>
                      {isActive && <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-sans font-semibold">editing</span>}
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-0.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteScene(idx);
                            setConfirmDeleteId(null);
                          }}
                          className="p-1 rounded-lg bg-rose-500 text-white"
                          title="Confirm delete"
                          aria-label="Confirm delete scene"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                          title="Cancel"
                          aria-label="Cancel delete"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleIsolateScene(scene.id)}
                          className={`p-1 rounded-lg transition-colors ${
                            isIsolated ? 'bg-emerald-500 text-white' : 'opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-black/10 dark:hover:bg-white/10'
                          }`}
                          title={isIsolated ? 'Show all scenes' : 'Focus only this scene'}
                          aria-label={isIsolated ? 'Show all scenes' : 'Focus only this scene'}
                        >
                          <Focus className="w-3 h-3" />
                        </button>
                        {scene.hasHeader && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenameValue(scene.name);
                              setRenamingId(scene.id);
                            }}
                            className="p-1 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition-opacity"
                            title="Rename scene (updates diverts too)"
                            aria-label="Rename scene"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(scene.id)}
                          className="p-1 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-500/15 text-rose-500 transition-opacity"
                          title="Delete scene"
                          aria-label="Delete scene"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </DrawerShell>
  );
};
