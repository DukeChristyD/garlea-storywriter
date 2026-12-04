import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  X,
  ChevronRight,
  Sun,
  Moon,
  BookOpen,
  Sparkles,
  Bookmark,
  Undo2,
  GitBranch,
  Copy,
  Check,
} from 'lucide-react';
import { Chapter } from '../types/story';
import { parseInkChapter, evaluateInkCondition, InkVarValue } from '../services/inkEngine';

interface InkPlaytestModalProps {
  isOpen: boolean;
  onClose: () => void;
  storyTitle: string;
  chapter: Chapter;
}

type ReaderTheme = 'light' | 'sepia' | 'dark';

export const InkPlaytestModal: React.FC<InkPlaytestModalProps> = ({
  isOpen,
  onClose,
  storyTitle,
  chapter,
}) => {
  const parsed = parseInkChapter(chapter.content);
  const [currentKnot, setCurrentKnot] = useState<string>(parsed.startNode);
  const [stepStack, setStepStack] = useState<Array<{ knot: string; choiceText: string }>>([]);
  const [visitedKnots, setVisitedKnots] = useState<string[]>([parsed.startNode]);
  const [vars, setVars] = useState<Record<string, InkVarValue>>(parsed.variables || {});
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('sepia');
  const [readerFontSize, setReaderFontSize] = useState<number>(20);

  useEffect(() => {
    if (isOpen) {
      const fresh = parseInkChapter(chapter.content);
      setCurrentKnot(fresh.startNode);
      setStepStack([]);
      setVisitedKnots([fresh.startNode]);
      setVars(fresh.variables || {});
    }
  }, [isOpen, chapter]);

  const activeNode = parsed.nodes[currentKnot] || parsed.nodes[parsed.startNode];
  const visibleChoices = (activeNode?.choices || []).filter((c) =>
    evaluateInkCondition(c.condition, vars)
  );

  const applyNodeMutations = (targetKnot: string, baseVars: Record<string, InkVarValue>) => {
    const targetNode = parsed.nodes[targetKnot];
    if (!targetNode?.mutations?.length) return baseVars;
    const next = { ...baseVars };
    targetNode.mutations.forEach((m) => {
      next[m.name] = m.value;
    });
    return next;
  };

  const handleChoose = (choiceText: string, target: string) => {
    setStepStack((prev) => [...prev, { knot: currentKnot, choiceText }]);
    setVisitedKnots((prev) => (prev.includes(target) ? prev : [...prev, target]));
    setVars((prev) => applyNodeMutations(target, prev));
    setCurrentKnot(target);
  };

  const handleStepBack = () => {
    if (stepStack.length === 0) return;
    const prevStep = stepStack[stepStack.length - 1];
    setStepStack((prev) => prev.slice(0, -1));
    setCurrentKnot(prevStep.knot);
  };

  const handleRewindTo = (index: number) => {
    const targetStep = stepStack[index];
    if (!targetStep) return;
    setStepStack((prev) => prev.slice(0, index));
    setCurrentKnot(targetStep.knot);
  };

  const handleRestart = () => {
    setCurrentKnot(parsed.startNode);
    setStepStack([]);
    setVisitedKnots([parsed.startNode]);
    setVars(parsed.variables || {});
  };

  // Keyboard shortcuts: Escape to close, 1-9 to select choice
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (/^[1-9]$/.test(e.key) && activeNode && !activeNode.isEnd) {
        const idx = Number(e.key) - 1;
        const choice = visibleChoices[idx];
        if (choice) {
          e.preventDefault();
          handleChoose(choice.text, choice.target);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen) return null;

  // Kindle theme styles
  const themeClasses: Record<ReaderTheme, { bg: string; text: string; header: string; choice: string; border: string }> = {
    light: {
      bg: 'bg-[#fbfbf9]',
      text: 'text-[#1c1c1c]',
      header: 'border-b border-[#e8e6e0] bg-[#fbfbf9]/95 text-[#555555]',
      choice: 'bg-[#f0eee9] hover:bg-[#e7e4dc] border-[#e2ded5] text-[#222222]',
      border: 'border-[#e8e6e0]',
    },
    sepia: {
      bg: 'bg-[#f4ecd8]',
      text: 'text-[#443525]',
      header: 'border-b border-[#ded2b8] bg-[#f4ecd8]/95 text-[#6c5942]',
      choice: 'bg-[#e8ddc4] hover:bg-[#ded1b4] border-[#d6c7a4] text-[#3b2d1d]',
      border: 'border-[#ded2b8]',
    },
    dark: {
      bg: 'bg-[#141414]',
      text: 'text-[#d8d8d8]',
      header: 'border-b border-[#242424] bg-[#141414]/95 text-[#888888]',
      choice: 'bg-[#1e1e1e] hover:bg-[#282828] border-[#2e2e2e] text-[#f0f0f0]',
      border: 'border-[#242424]',
    },
  };

  const currentStyle = themeClasses[readerTheme];
  const pageNumber = stepStack.length + 1;
  const totalKnots = Object.keys(parsed.nodes).length;
  const exploredPct = totalKnots > 0 ? Math.round((visitedKnots.length / totalKnots) * 100) : 100;

  const handleCopyTranscript = async () => {
    const lines: string[] = [
      `# ${storyTitle} — ${chapter.title}`,
      '',
    ];
    stepStack.forEach((step, idx) => {
      const node = parsed.nodes[step.knot];
      if (node?.paragraphs.length) {
        lines.push(...node.paragraphs);
      }
      lines.push(`> Choice ${idx + 1}: ${step.choiceText}`);
      lines.push('');
    });
    if (activeNode?.paragraphs.length) {
      lines.push(...activeNode.paragraphs);
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden transition-colors duration-300 ${currentStyle.bg} ${currentStyle.text} animate-fade-in`}
    >
      {/* Distraction-Free Kindle Comfort Header */}
      <header
        className={`w-full px-6 py-3.5 flex items-center justify-between flex-shrink-0 backdrop-blur-md transition-colors ${currentStyle.header}`}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-serif font-bold text-sm tracking-tight">
            <Bookmark className="w-4 h-4 opacity-70" />
            <span className="truncate max-w-[200px] sm:max-w-md">{storyTitle}</span>
          </div>
          <span className="opacity-40">•</span>
          <span className="text-xs font-serif italic opacity-80 truncate max-w-[150px]">
            {chapter.title}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-sans font-semibold bg-black/5 dark:bg-white/10 opacity-75">
            Page {pageNumber}
          </span>
        </div>

        {/* Kindle Comfort Reading Controls */}
        <div className="flex items-center gap-2">
          {/* Themes: Light, Sepia, Dark */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-black/5 dark:bg-white/10">
            <button
              onClick={() => setReaderTheme('light')}
              className={`p-1.5 rounded-full transition-all ${
                readerTheme === 'light'
                  ? 'bg-white text-gray-900 shadow-sm scale-105'
                  : 'opacity-60 hover:opacity-100'
              }`}
              title="Kindle Paperwhite (Light)"
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setReaderTheme('sepia')}
              className={`p-1.5 rounded-full transition-all ${
                readerTheme === 'sepia'
                  ? 'bg-[#ebdfc6] text-[#443525] shadow-sm scale-105'
                  : 'opacity-60 hover:opacity-100'
              }`}
              title="Kindle Warm Sepia"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setReaderTheme('dark')}
              className={`p-1.5 rounded-full transition-all ${
                readerTheme === 'dark'
                  ? 'bg-neutral-800 text-white shadow-sm scale-105'
                  : 'opacity-60 hover:opacity-100'
              }`}
              title="Kindle Charcoal (Dark)"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Font Size Adjusters */}
          <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-black/5 dark:bg-white/10 text-xs font-serif">
            <button
              onClick={() => setReaderFontSize((prev) => Math.max(prev - 2, 14))}
              className="px-1 hover:opacity-75"
              title="Smaller font"
            >
              A-
            </button>
            <span className="opacity-40">|</span>
            <button
              onClick={() => setReaderFontSize((prev) => Math.min(prev + 2, 32))}
              className="px-1 font-bold hover:opacity-75"
              title="Larger font"
            >
              A+
            </button>
          </div>

          {/* Backtrack one choice */}
          <button
            onClick={handleStepBack}
            disabled={stepStack.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-xs font-sans font-semibold opacity-80 hover:opacity-100 disabled:opacity-30 transition-all"
            title="Step back one choice"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back</span>
          </button>

          {/* Knot State Inspector Toggle */}
          <button
            onClick={() => setInspectorOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-sans font-semibold transition-all ${
              inspectorOpen
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100'
            }`}
            title="Toggle Knot State Inspector"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Inspector</span>
          </button>

          {/* Copy Playthrough Transcript */}
          <button
            onClick={handleCopyTranscript}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-xs font-sans font-semibold opacity-75 hover:opacity-100 transition-all"
            title="Copy playthrough transcript to clipboard"
          >
            {copiedTranscript ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">{copiedTranscript ? 'Copied' : 'Transcript'}</span>
          </button>

          {/* Restart */}
          <button
            onClick={handleRestart}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 opacity-70 hover:opacity-100 transition-opacity"
            title="Restart Chapter (First page)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Close Reader */}
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 opacity-70 hover:opacity-100 transition-opacity"
            title="Exit Reader (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Centered Story Text with Page Progression */}
      <main className="flex-1 overflow-y-auto px-6 sm:px-12 py-8 sm:py-12 flex flex-col items-center">
        <div className="w-full max-w-2xl sm:max-w-3xl flex-1 flex flex-col justify-start">
          {/* Knot State Inspector */}
          {inspectorOpen && (
            <div className="mb-6 p-3.5 rounded-2xl border border-amber-500/25 bg-amber-500/5 font-sans text-xs space-y-2 animate-scale-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="w-3.5 h-3.5 text-amber-500" />
                  <span className="font-bold">Current Knot:</span>
                  <code className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[11px]">
                    {currentKnot}
                  </code>
                </div>
                <span className="text-[11px] opacity-75">
                  Visited {visitedKnots.length} / {totalKnots} knots ({exploredPct}% explored)
                </span>
              </div>
              {activeNode && activeNode.choices.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] opacity-70">Targets:</span>
                  {activeNode.choices.map((c, i) => (
                    <span
                      key={i}
                      className={`px-2 py-0.5 rounded-full font-mono text-[10px] ${
                        evaluateInkCondition(c.condition, vars)
                          ? 'bg-black/5 dark:bg-white/10'
                          : 'bg-rose-500/15 text-rose-500 line-through'
                      }`}
                    >
                      {c.condition ? `{${c.condition}} ` : ''}→ {c.target}
                    </span>
                  ))}
                </div>
              )}
              {Object.keys(vars).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-500/15">
                  <span className="text-[11px] opacity-70">Variables (click to toggle):</span>
                  {Object.entries(vars).map(([k, val]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        if (typeof val === 'boolean') {
                          setVars((prev) => ({ ...prev, [k]: !val }));
                        } else if (typeof val === 'number') {
                          setVars((prev) => ({ ...prev, [k]: val + 1 }));
                        }
                      }}
                      className="px-2 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 font-mono text-[10px] transition-colors"
                      title="Click to toggle/increment variable"
                    >
                      {k} = {String(val)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Breadcrumb path history (clickable to rewind) */}
          {stepStack.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center gap-1.5 text-xs opacity-70 font-serif">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Path:</span>
              {stepStack.map((step, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleRewindTo(idx)}
                  className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-amber-500/20 italic text-[11px] transition-colors"
                  title={`Rewind to before "${step.choiceText}"`}
                >
                  {step.choiceText}
                </button>
              ))}
            </div>
          )}

          {/* Current Page Story Content */}
          <div
            style={{ fontSize: `${readerFontSize}px`, lineHeight: 1.85 }}
            className="font-serif space-y-6 tracking-normal transition-all animate-fade-in"
          >
            {activeNode?.paragraphs.length ? (
              activeNode.paragraphs.map((para, idx) => (
                <p key={idx} className="first-letter:text-2xl first-letter:font-bold">
                  {para}
                </p>
              ))
            ) : (
              <p className="italic opacity-50">(Scene knot: {currentKnot})</p>
            )}
          </div>
        </div>
      </main>

      {/* Bottom-Anchored Interactive Choices */}
      <footer className={`w-full border-t py-3.5 sm:py-4 px-6 sm:px-10 flex-shrink-0 transition-colors ${currentStyle.border}`}>
        <div className="w-full max-w-xl sm:max-w-2xl mx-auto space-y-2">
          {activeNode && !activeNode.isEnd && visibleChoices.length > 0 ? (
            <div className="space-y-2">
              <div className="text-[11px] uppercase font-sans tracking-widest opacity-60 text-center mb-1 font-medium">
                Choose how to proceed:
              </div>
              {visibleChoices.map((choice, idx) => (
                <button
                  key={idx}
                  onClick={() => handleChoose(choice.text, choice.target)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all duration-150 flex items-center justify-between group shadow-sm hover:shadow hover:-translate-y-0.5 ${currentStyle.choice}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-3">
                    <span className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-sans font-semibold opacity-60 bg-black/5 dark:bg-white/10 flex-shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-serif text-xs sm:text-sm font-medium truncate">
                      {choice.text}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 flex-shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-2.5 space-y-2">
              <div className="inline-block px-4 py-1.5 rounded-full bg-black/5 dark:bg-white/10 text-xs font-serif font-semibold opacity-75">
                — End of Branch Path —
              </div>
              <div>
                <button
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Start from Beginning</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
