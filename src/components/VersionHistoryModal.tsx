import React, { useState, useRef } from 'react';
import { History, RotateCcw, X, Clock, GitCompare } from 'lucide-react';
import { Chapter, StoryVersion } from '../types/story';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

interface VersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  versions: StoryVersion[];
  currentChapters?: Chapter[];
  onRollback: (version: StoryVersion) => void;
}

function computeLineDiff(oldText: string, newText: string): Array<{ type: 'same' | 'removed' | 'added'; text: string }> {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  const result: Array<{ type: 'same' | 'removed' | 'added'; text: string }> = [];

  for (const line of oldLines) {
    if (!newSet.has(line) && line.trim()) {
      result.push({ type: 'removed', text: line });
    }
  }
  for (const line of newLines) {
    if (!oldSet.has(line) && line.trim()) {
      result.push({ type: 'added', text: line });
    }
  }
  return result.slice(0, 60);
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  isOpen,
  onClose,
  versions,
  currentChapters = [],
  onRollback,
}) => {
  const [diffVersionId, setDiffVersionId] = useState<string | null>(null);
  const modalRef = useRef<HTMLElement>(null);

  useModalAccessibility(isOpen, onClose, modalRef);

  if (!isOpen) return null;

  const currentJoined = currentChapters.map((c) => `# ${c.title}\n${c.content}`).join('\n\n');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Version History"
    >
      <section
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700 shadow-2xl flex flex-col overflow-hidden animate-scale-in"
      >
        <header className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <History className="w-5 h-5 text-violet-500" />
            <div>
              <h2 className="font-bold">Version History</h2>
              <p className="text-xs text-gray-500">Snapshots for this story from the last 7 days</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="overflow-y-auto p-4 space-y-2.5">
          {!versions.length ? (
            <p className="p-8 text-center text-sm text-gray-500">
              No saved versions for this story yet.
            </p>
          ) : (
            versions.map((version) => {
              const showDiff = diffVersionId === version.id;
              const versionJoined = version.chapters
                .map((c) => `# ${c.title}\n${c.content}`)
                .join('\n\n');
              const diffLines = showDiff ? computeLineDiff(versionJoined, currentJoined) : [];

              return (
                <article
                  key={version.id}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-gray-700 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="font-semibold truncate">{version.summary || version.title}</h3>
                      <p className="text-xs text-gray-500 mt-1">
                        {version.authorName} · {new Date(version.timestamp).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setDiffVersionId((curr) => (curr === version.id ? null : version.id))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                          showDiff
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                            : 'border-gray-200 dark:border-gray-700 hover:bg-black/5 dark:hover:bg-white/10'
                        }`}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        <span>{showDiff ? 'Hide Diff' : 'Diff'}</span>
                      </button>
                      <button
                        onClick={() => {
                          onRollback(version);
                          onClose();
                        }}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-gray-500 flex flex-wrap gap-4">
                    <span>{version.chapters.length} chapters</span>
                    <span>{version.characters?.length || 0} characters</span>
                    <span>{version.suggestions?.length || 0} suggestions</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      7-day history
                    </span>
                  </div>

                  {showDiff && (
                    <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-black/30 border border-gray-200/70 dark:border-gray-800 max-h-48 overflow-y-auto font-mono text-[11px] space-y-1">
                      {diffLines.length === 0 ? (
                        <div className="text-gray-500 italic">
                          No text differences from current draft.
                        </div>
                      ) : (
                        diffLines.map((line, i) => (
                          <div
                            key={i}
                            className={`px-2 py-0.5 rounded ${
                              line.type === 'added'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {line.type === 'added' ? '+ ' : '- '}
                            {line.text}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
