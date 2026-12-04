import React, { useState, useMemo, useEffect } from 'react';
import { Play, RotateCcw, Undo2, X, ChevronRight, GitBranch } from 'lucide-react';
import { Chapter } from '../types/story';
import { parseInkChapter, evaluateInkCondition, InkVarValue } from '../services/inkEngine';

interface SplitPlaytestPaneProps {
  isOpen: boolean;
  onClose: () => void;
  chapter: Chapter;
}

/**
 * Docked side-by-side Live Playtest pane that hot-reloads as you edit
 * without resetting your current knot or variable state.
 */
export const SplitPlaytestPane: React.FC<SplitPlaytestPaneProps> = ({
  isOpen,
  onClose,
  chapter,
}) => {
  const parsed = useMemo(() => parseInkChapter(chapter.content), [chapter.content]);
  const [currentKnot, setCurrentKnot] = useState<string>(parsed.startNode);
  const [stepStack, setStepStack] = useState<Array<{ knot: string; choiceText: string }>>([]);
  const [vars, setVars] = useState<Record<string, InkVarValue>>(parsed.variables || {});

  useEffect(() => {
    setVars((prev) => ({ ...(parsed.variables || {}), ...prev }));
    if (!parsed.nodes[currentKnot]) {
      setCurrentKnot(parsed.startNode);
    }
  }, [parsed, currentKnot]);

  if (!isOpen) return null;

  const activeNode = parsed.nodes[currentKnot] || parsed.nodes[parsed.startNode];
  const visibleChoices = (activeNode?.choices || []).filter((c) =>
    evaluateInkCondition(c.condition, vars)
  );

  const handleChoose = (choiceText: string, target: string) => {
    setStepStack((prev) => [...prev, { knot: currentKnot, choiceText }]);
    const targetNode = parsed.nodes[target];
    if (targetNode?.mutations?.length) {
      setVars((prev) => {
        const next = { ...prev };
        targetNode.mutations?.forEach((m) => {
          next[m.name] = m.value;
        });
        return next;
      });
    }
    setCurrentKnot(target);
  };

  const handleBack = () => {
    if (stepStack.length === 0) return;
    const prev = stepStack[stepStack.length - 1];
    setStepStack((s) => s.slice(0, -1));
    setCurrentKnot(prev.knot);
  };

  const handleRestart = () => {
    setCurrentKnot(parsed.startNode);
    setStepStack([]);
    setVars(parsed.variables || {});
  };

  return (
    <aside
      aria-label="Live Split Playtest"
      className="w-80 lg:w-96 h-full border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col shadow-xl animate-slide-in-right z-20 flex-shrink-0"
    >
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-xl bg-emerald-500/15 text-emerald-500">
            <Play className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">Live Split Playtest</div>
            <div className="text-[10px] font-mono text-[var(--text-secondary)] truncate flex items-center gap-1">
              <GitBranch className="w-2.5 h-2.5 text-amber-500" />
              <span>{currentKnot}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleBack}
            disabled={stepStack.length === 0}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
            title="Step Back"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Restart Chapter"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Close Split Playtest"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {Object.keys(vars).length > 0 && (
        <div className="px-4 py-2 border-b border-[var(--border-subtle)] bg-black/[0.02] dark:bg-white/[0.02] flex flex-wrap gap-1">
          {Object.entries(vars).map(([k, val]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                if (typeof val === 'boolean') setVars((p) => ({ ...p, [k]: !val }));
                else if (typeof val === 'number') setVars((p) => ({ ...p, [k]: val + 1 }));
              }}
              className="px-2 py-0.5 rounded-full bg-amber-500/15 text-[10px] font-mono text-amber-700 dark:text-amber-300"
              title="Click to toggle variable"
            >
              {k}={String(val)}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 font-serif text-sm leading-relaxed space-y-3">
        {activeNode?.paragraphs.length ? (
          activeNode.paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
        ) : (
          <p className="italic opacity-50 text-xs">(Empty knot: {currentKnot})</p>
        )}
      </div>

      <div className="p-3 border-t border-[var(--border-subtle)] space-y-1.5 bg-black/[0.015] dark:bg-white/[0.015]">
        {activeNode && !activeNode.isEnd && visibleChoices.length > 0 ? (
          visibleChoices.map((choice, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleChoose(choice.text, choice.target)}
              className="w-full text-left px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-amber-500/50 text-xs font-medium flex items-center justify-between gap-2 transition-all"
            >
              <span className="truncate">{choice.text}</span>
              <ChevronRight className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
            </button>
          ))
        ) : (
          <div className="text-center py-1 space-y-1.5">
            <div className="text-[11px] font-serif italic opacity-60">— End of Branch —</div>
            <button
              type="button"
              onClick={handleRestart}
              className="px-3 py-1 rounded-full bg-amber-500 text-white text-[11px] font-semibold"
            >
              Restart
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
