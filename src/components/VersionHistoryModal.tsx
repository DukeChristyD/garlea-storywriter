import React from 'react';
import { History, RotateCcw, X, Clock } from 'lucide-react';
import { StoryVersion } from '../types/story';

interface VersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  versions: StoryVersion[];
  onRollback: (version: StoryVersion) => void;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({ isOpen, onClose, versions, onRollback }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <section className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700 shadow-2xl flex flex-col overflow-hidden">
        <header className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-3"><History className="w-5 h-5 text-violet-500" /><div><h2 className="font-bold">Version History</h2><p className="text-xs text-gray-500">Snapshots for this story from the last 7 days</p></div></div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10" aria-label="Close"><X className="w-5 h-5" /></button>
        </header>
        <div className="overflow-y-auto p-4 space-y-2">
          {!versions.length ? <p className="p-8 text-center text-sm text-gray-500">No saved versions for this story yet.</p> : versions.map((version) => (
            <article key={version.id} className="p-4 rounded-2xl border border-gray-200 dark:border-gray-700">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0"><h3 className="font-semibold truncate">{version.summary || version.title}</h3><p className="text-xs text-gray-500 mt-1">{version.authorName} · {new Date(version.timestamp).toLocaleString()}</p></div>
                <button onClick={() => { onRollback(version); onClose(); }} className="shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"><RotateCcw className="w-3.5 h-3.5" />Restore</button>
              </div>
              <div className="mt-3 text-xs text-gray-500 flex gap-4"><span>{version.chapters.length} chapters</span><span>{version.characters?.length || 0} characters</span><span>{version.suggestions?.length || 0} suggestions</span><span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />7-day history</span></div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
