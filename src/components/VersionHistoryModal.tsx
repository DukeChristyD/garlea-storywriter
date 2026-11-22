import React, { useState } from 'react';
import {
  History,
  RotateCcw,
  X,
  Clock,
  ShieldAlert,
  Code,
  FileText,
  Copy,
  Check,
  Database,
  Layers,
} from 'lucide-react';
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
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    versions[0]?.id || null
  );
  const [previewTab, setPreviewTab] = useState<'visual' | 'firestore-json'>('visual');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const activePreview =
    versions.find((v) => v.id === selectedVersionId) || versions[0] || null;

  const formatExpiry = (timestamp: number) => {
    const expiresAt = timestamp + 7 * 24 * 60 * 60 * 1000;
    const hoursLeft = Math.max(1, Math.round((expiresAt - Date.now()) / 3600_000));
    if (hoursLeft > 24) {
      return `Auto-deletes in ${Math.round(hoursLeft / 24)}d`;
    }
    return `Auto-deletes in ${hoursLeft}h`;
  };

  // Structured Firestore JSON document payload
  const buildFirestorePayload = (version: StoryVersion) => {
    return {
      versionId: version.versionId || version.id,
      storyId: version.storyId,
      timestamp: version.timestamp,
      createdAtIso: new Date(version.timestamp).toISOString(),
      author: {
        name: version.authorName,
        email: version.authorEmail,
      },
      summary: version.summary,
      storyMeta: {
        title: version.title,
        synopsis: version.synopsis,
      },
      chapters: version.chapters.map((ch) => ({
        id: ch.id,
        title: ch.title,
        order: ch.order,
        wordCount: ch.content.trim().split(/\s+/).filter(Boolean).length,
        content: ch.content,
        updatedAt: ch.updatedAt,
        updatedBy: ch.updatedBy,
      })),
      nodes: version.nodes || {},
      suggestions: version.suggestions || [],
      metadata: {
        firestorePath: `stories/${version.storyId}/versions/${version.versionId || version.id}`,
        retentionPolicy: '7-day rolling purge',
        source: 'Firebase Firestore Ready',
      },
    };
  };

  const currentPayloadJson = activePreview
    ? JSON.stringify(buildFirestorePayload(activePreview), null, 2)
    : '{}';

  const handleCopyJson = () => {
    navigator.clipboard.writeText(currentPayloadJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalWords = activePreview
    ? activePreview.chapters.reduce(
        (acc, ch) => acc + ch.content.trim().split(/\s+/).filter(Boolean).length,
        0
      )
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-5xl h-[84vh] bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700 shadow-2xl flex flex-col overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-violet-500/15 text-violet-500">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base">Version History & Snapshots</h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-semibold border border-amber-500/20">
                  <Database className="w-3 h-3" />
                  <span>Firestore Ready</span>
                </span>
              </div>
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                Rolling 7-day cloud snapshots structured for Firebase Firestore document sync.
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
          <div className="w-80 border-r border-gray-200 dark:border-gray-800 overflow-y-auto p-3 space-y-2 bg-[#f8f9fa] dark:bg-[#17181b] flex-shrink-0">
            {versions.length === 0 ? (
              <div className="text-center py-10 px-4 text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                No snapshots recorded within the last 7 days yet. Publish or edit your story to create a checkpoint.
              </div>
            ) : (
              versions.map((v) => {
                const isSelected = activePreview?.id === v.id;
                return (
                  <div
                    key={v.id}
                    onClick={() => setSelectedVersionId(v.id)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-white dark:bg-[#202124] border-violet-500 ring-2 ring-violet-500/20 shadow-sm'
                        : 'bg-white/60 dark:bg-[#202124]/60 border-gray-200/70 dark:border-gray-800 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <div className="flex items-center gap-1.5 truncate">
                        <div className="w-4 h-4 rounded-full bg-violet-500/20 text-violet-600 dark:text-violet-400 text-[10px] flex items-center justify-center font-bold">
                          {v.authorName?.charAt(0) || 'A'}
                        </div>
                        <span className="truncate">{v.authorName}</span>
                      </div>
                      <span className="text-[#5f6368] dark:text-[#9aa0a6] flex items-center gap-1 text-[10px]">
                        <Clock className="w-3 h-3" />
                        {new Date(v.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="text-xs font-semibold mt-1.5 text-[#202124] dark:text-[#e8eaed]">
                      {v.summary}
                    </p>

                    <div className="mt-2 text-[10px] font-mono text-[#5f6368] dark:text-[#9aa0a6] truncate">
                      ID: {v.versionId || v.id}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#5f6368] dark:text-[#9aa0a6]">
                      <span>{new Date(v.timestamp).toLocaleDateString()}</span>
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        {formatExpiry(v.timestamp)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Inspector */}
          <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-[#202124]">
            {activePreview ? (
              <>
                {/* Preview Action Bar */}
                <div className="px-6 py-3 border-b border-gray-200 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3 bg-amber-50/40 dark:bg-amber-500/5">
                  <div className="flex items-center gap-2">
                    {/* View Switcher: Visual vs Firestore JSON */}
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-black/5 dark:bg-white/10 text-xs">
                      <button
                        onClick={() => setPreviewTab('visual')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all ${
                          previewTab === 'visual'
                            ? 'bg-white dark:bg-[#28292d] shadow-sm text-[#202124] dark:text-white'
                            : 'text-[#5f6368] dark:text-[#9aa0a6]'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Visual Snapshot</span>
                      </button>

                      <button
                        onClick={() => setPreviewTab('firestore-json')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all ${
                          previewTab === 'firestore-json'
                            ? 'bg-white dark:bg-[#28292d] shadow-sm text-[#202124] dark:text-white'
                            : 'text-[#5f6368] dark:text-[#9aa0a6]'
                        }`}
                      >
                        <Code className="w-3.5 h-3.5 text-amber-500" />
                        <span>Firestore Document JSON</span>
                      </button>
                    </div>

                    {previewTab === 'firestore-json' && (
                      <button
                        onClick={handleCopyJson}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 hover:border-amber-400 text-xs font-semibold transition-colors"
                        title="Copy Firestore JSON Document"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-500">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-[#5f6368]" />
                            <span>Copy JSON</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      onRollback(activePreview);
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Snapshot</span>
                  </button>
                </div>

                {/* Structured Metadata Strip */}
                <div className="px-6 py-2.5 border-b border-gray-100 dark:border-gray-800/80 bg-[#f8f9fa] dark:bg-[#17181b] flex flex-wrap items-center justify-between text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                  <div className="flex items-center gap-3">
                    <span>
                      Author: <strong className="text-[#202124] dark:text-white">{activePreview.authorName}</strong> ({activePreview.authorEmail || 'N/A'})
                    </span>
                    <span>•</span>
                    <span>
                      Chapters: <strong className="text-[#202124] dark:text-white">{activePreview.chapters.length}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Total Words: <strong className="text-[#202124] dark:text-white">{totalWords}</strong>
                    </span>
                  </div>

                  <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                    docId: {activePreview.versionId || activePreview.id}
                  </span>
                </div>

                {/* Main Content Area */}
                <div className="flex-1 overflow-y-auto p-6">
                  {previewTab === 'visual' ? (
                    <div className="space-y-6">
                      <div>
                        <h4 className="text-2xl font-bold tracking-tight">{activePreview.title}</h4>
                        <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6] mt-1.5 leading-relaxed">
                          {activePreview.synopsis}
                        </p>
                      </div>

                      <div className="space-y-4">
                        {activePreview.chapters.map((ch, idx) => (
                          <div
                            key={ch.id}
                            className="p-5 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200/80 dark:border-gray-800"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                                Chapter {idx + 1}: {ch.title}
                              </span>
                              <span className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                                {ch.content.trim().split(/\s+/).filter(Boolean).length} words
                              </span>
                            </div>
                            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#202124] dark:text-[#e8eaed]">
                              {ch.content}
                            </pre>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    /* Inspectable Firestore JSON Payload */
                    <div className="h-full flex flex-col space-y-2">
                      <div className="text-[11px] font-mono text-[#5f6368] dark:text-[#9aa0a6] flex items-center justify-between">
                        <span>Firestore Document Schema (`stories/{activePreview.storyId}/versions/{activePreview.versionId || activePreview.id}`)</span>
                        <span>{new Blob([currentPayloadJson]).size} bytes</span>
                      </div>
                      <pre className="flex-1 p-4 rounded-2xl bg-[#17181b] text-emerald-400 font-mono text-xs overflow-auto leading-relaxed border border-gray-800 selection:bg-emerald-500/30">
                        {currentPayloadJson}
                      </pre>
                    </div>
                  )}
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
