import React, { useState } from 'react';
import { History, RotateCcw, X, Clock, ShieldAlert } from 'lucide-react';
import { StoryVersion } from '../types/story';

interface VersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  versions: StoryVersion[];
  onRollback: (version: StoryVersion) => void;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  isOpen,
  onClose,
  versions,
  onRollback,
}) => {
  const [selectedVersion, setSelectedVersion] = useState<StoryVersion | null>(
    versions[0] || null
  );

  if (!isOpen) return null;

  const activePreview = selectedVersion || versions[0] || null;

  const formatExpiry = (timestamp: number) => {
    const expiresAt = timestamp + 7 * 24 * 60 * 60 * 1000;
    const hoursLeft = Math.max(1, Math.round((expiresAt - Date.now()) / 3600_000));
    if (hoursLeft > 24) {
      return `Auto-deletes in ${Math.round(hoursLeft / 24)}d`;
    }
    return `Auto-deletes in ${hoursLeft}h`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-4xl h-[80vh] bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700 shadow-2xl flex flex-col overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-violet-500/15 text-violet-500">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Version History & 1-Week Rollback</h3>
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                Snapshots are retained for 7 days and automatically purged afterward.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Timeline */}
          <div className="w-80 border-r border-gray-200 dark:border-gray-800 overflow-y-auto p-3 space-y-2 bg-[#f8f9fa] dark:bg-[#17181b]">
            {versions.length === 0 ? (
              <div className="text-center py-10 px-4 text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                No snapshots recorded within the last 7 days yet. Save or sync your story to create a checkpoint.
              </div>
            ) : (
              versions.map((v) => {
                const isSelected = activePreview?.id === v.id;
                return (
                  <div
                    key={v.id}
                    onClick={() => setSelectedVersion(v)}
                    className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-white dark:bg-[#202124] border-violet-500 shadow-sm'
                        : 'bg-white/60 dark:bg-[#202124]/60 border-gray-200/70 dark:border-gray-800 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="truncate">{v.authorName}</span>
                      <span className="text-[#5f6368] dark:text-[#9aa0a6] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(v.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs font-medium mt-1">{v.summary}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-[#5f6368] dark:text-[#9aa0a6]">
                      <span>{new Date(v.timestamp).toLocaleDateString()}</span>
                      <span className="text-amber-600 dark:text-amber-400">
                        {formatExpiry(v.timestamp)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Preview */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {activePreview ? (
              <>
                <div className="px-6 py-3.5 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between bg-amber-50/50 dark:bg-amber-500/5">
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    <span>
                      Previewing snapshot from{' '}
                      <strong>{new Date(activePreview.timestamp).toLocaleString()}</strong>
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      onRollback(activePreview);
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rollback to This Version</span>
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  <div>
                    <h4 className="text-xl font-bold">{activePreview.title}</h4>
                    <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6] mt-1">
                      {activePreview.synopsis}
                    </p>
                  </div>

                  {activePreview.chapters.map((ch, idx) => (
                    <div
                      key={ch.id}
                      className="p-4 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200/80 dark:border-gray-800"
                    >
                      <div className="text-xs font-bold text-amber-600 dark:text-amber-400 mb-2">
                        Chapter {idx + 1}: {ch.title}
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#202124] dark:text-[#e8eaed]">
                        {ch.content}
                      </pre>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-[#5f6368]">
                Select a version snapshot on the left to inspect or roll back.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
