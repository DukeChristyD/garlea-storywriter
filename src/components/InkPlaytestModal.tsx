import React, { useState, useEffect } from 'react';
import { Play, RotateCcw, X, Sparkles, ChevronRight } from 'lucide-react';
import { Chapter } from '../types/story';
import { parseInkChapter } from '../services/inkEngine';

interface InkPlaytestModalProps {
  isOpen: boolean;
  onClose: () => void;
  storyTitle: string;
  chapter: Chapter;
}

export const InkPlaytestModal: React.FC<InkPlaytestModalProps> = ({
  isOpen,
  onClose,
  storyTitle,
  chapter,
}) => {
  const parsed = parseInkChapter(chapter.content);
  const [currentKnot, setCurrentKnot] = useState<string>(parsed.startNode);
  const [historyLog, setHistoryLog] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      const fresh = parseInkChapter(chapter.content);
      setCurrentKnot(fresh.startNode);
      setHistoryLog([]);
    }
  }, [isOpen, chapter]);

  if (!isOpen) return null;

  const activeNode = parsed.nodes[currentKnot] || parsed.nodes[parsed.startNode];

  const handleChoose = (choiceText: string, target: string) => {
    setHistoryLog((prev) => [...prev, choiceText]);
    setCurrentKnot(target);
  };

  const handleRestart = () => {
    setCurrentKnot(parsed.startNode);
    setHistoryLog([]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-2xl max-h-[82vh] bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700 shadow-2xl flex flex-col overflow-hidden animate-scale-in">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
              <Play className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Interactive Reader Preview</h3>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                {storyTitle} • {chapter.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-7 space-y-5">
          {historyLog.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Path:</span>
              {historyLog.map((step, i) => (
                <span key={i} className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300">
                  {step}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-4 font-serif text-base leading-relaxed">
            {activeNode?.paragraphs.length ? (
              activeNode.paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
            ) : (
              <p className="italic text-[#5f6368]">(Empty knot: {currentKnot})</p>
            )}
          </div>

          {/* Interactive Choices */}
          <div className="pt-4 border-t border-gray-200/70 dark:border-gray-800 space-y-2">
            {activeNode && !activeNode.isEnd && activeNode.choices.length > 0 ? (
              activeNode.choices.map((c, idx) => (
                <button
                  key={idx}
                  onClick={() => handleChoose(c.text, c.target)}
                  className="w-full text-left px-4 py-3 rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 border border-amber-200/80 dark:border-amber-500/30 text-sm font-medium flex items-center justify-between transition-all group"
                >
                  <span>{c.text}</span>
                  <ChevronRight className="w-4 h-4 text-amber-500 group-hover:translate-x-0.5 transition-transform" />
                </button>
              ))
            ) : (
              <div className="text-center py-4">
                <span className="inline-block px-4 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800 text-xs font-semibold text-[#5f6368] dark:text-[#9aa0a6]">
                  — End of Branch —
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
