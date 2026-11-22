import React from 'react';
import { RefreshCw, CloudDownload, AlertTriangle } from 'lucide-react';
import { Story } from '../types/story';

interface SyncConflictModalProps {
  remoteStory: Story | null;
  onSyncNow: (remote: Story) => void;
  onKeepLocal: () => void;
}

export const SyncConflictModal: React.FC<SyncConflictModalProps> = ({
  remoteStory,
  onSyncNow,
  onKeepLocal,
}) => {
  if (!remoteStory) return null;

  const editedTime = new Date(remoteStory.updatedAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-md bg-white dark:bg-[#202124] rounded-3xl border border-amber-300 dark:border-amber-500/40 shadow-2xl p-6 animate-scale-in">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-base">New Firebase Updates Available</h3>
            <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
              Collaborative Sync Guard
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#202124] dark:text-[#e8eaed]">
          <strong>{remoteStory.lastEditedBy?.name || 'Another writer'}</strong> uploaded or edited{' '}
          <strong>“{remoteStory.title}”</strong> on <strong>{editedTime}</strong> (Revision v
          {remoteStory.revision}).
        </p>

        <p className="mt-2 text-xs text-[#5f6368] dark:text-[#9aa0a6]">
          Would you like to sync up the story changes from Firebase before continuing to edit?
        </p>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={() => onSyncNow(remoteStory)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-md transition-colors"
          >
            <CloudDownload className="w-4 h-4" />
            <span>Sync Up Story Changes</span>
          </button>

          <button
            onClick={onKeepLocal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-semibold transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Keep My Draft</span>
          </button>
        </div>
      </div>
    </div>
  );
};
