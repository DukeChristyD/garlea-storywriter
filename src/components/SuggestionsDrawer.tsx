import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Circle, CornerDownRight, Megaphone, MessageSquare, MessageSquarePlus, Quote, Send, Trash2, X } from 'lucide-react';
import { Chapter, CommentReply, StorySuggestion, UserProfile } from '../types/story';
import { DrawerShell } from './DrawerShell';
import { collaboratorColor } from '../services/collaborationService';

export interface CommentDraft {
  quote: string;
  chapterId: string;
  lineIdx?: number;
  start?: number;
  end?: number;
}

interface SuggestionsDrawerProps {
  onClose: () => void;
  suggestions: StorySuggestion[];
  chapters: Chapter[];
  activeChapterId: string;
  currentUser: UserProfile;
  draft: CommentDraft | null;
  onClearDraft: () => void;
  onAddSuggestion: (sug: StorySuggestion) => void;
  onReply: (id: string, reply: CommentReply) => void;
  onToggleStatus: (id: string) => void;
  onDeleteSuggestion: (id: string) => void;
  onJumpToComment: (sug: StorySuggestion) => void;
  /** Ids of comments on the active chapter whose quoted text no longer exists. */
  detachedIds: Set<string>;
  focusedId?: string | null;
  onAnnounceSuggestions?: () => void;
}

export function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 45_000) return 'just now';
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  if (diff < 7 * 86_400_000) return `${Math.round(diff / 86_400_000)}d ago`;
  return new Date(ts).toLocaleDateString();
}

const Avatar: React.FC<{ name: string; photo?: string; id?: string; size?: string }> = ({ name, photo, id, size = 'w-6 h-6' }) =>
  photo ? (
    <img src={photo} alt="" referrerPolicy="no-referrer" className={`${size} rounded-full object-cover flex-shrink-0`} />
  ) : (
    <span
      className={`${size} rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0`}
      style={{ backgroundColor: collaboratorColor(id || name) }}
      aria-hidden="true"
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const SuggestionsDrawer: React.FC<SuggestionsDrawerProps> = ({
  onClose,
  suggestions,
  chapters,
  activeChapterId,
  currentUser,
  draft,
  onClearDraft,
  onAddSuggestion,
  onReply,
  onToggleStatus,
  onDeleteSuggestion,
  onJumpToComment,
  detachedIds,
  focusedId,
  onAnnounceSuggestions,
}) => {
  const [text, setText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'open' | 'resolved'>('open');
  const [scope, setScope] = useState<'chapter' | 'all'>('chapter');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (draft) window.setTimeout(() => composerRef.current?.focus(), 30);
  }, [draft]);

  useEffect(() => {
    if (!focusedId) return;
    const target = suggestions.find((s) => s.id === focusedId);
    if (target) {
      setStatusFilter(target.status);
      if (target.chapterId && target.chapterId !== activeChapterId) setScope('all');
    }
    window.setTimeout(() => {
      listRef.current?.querySelector(`[data-comment-id="${focusedId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  }, [focusedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const chapterTitle = (id?: string) => chapters.find((c) => c.id === id)?.title;

  const counts = useMemo(() => {
    const inScope = suggestions.filter((s) => scope === 'all' || !s.chapterId || s.chapterId === activeChapterId);
    return {
      open: inScope.filter((s) => s.status === 'open').length,
      resolved: inScope.filter((s) => s.status === 'resolved').length,
      totalOpen: suggestions.filter((s) => s.status === 'open').length,
      list: inScope.filter((s) => s.status === statusFilter),
    };
  }, [suggestions, scope, activeChapterId, statusFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const chapterId = draft?.chapterId || activeChapterId;
    onAddSuggestion({
      id: newId('sug'),
      authorName: currentUser.displayName,
      authorUid: currentUser.uid,
      authorPhoto: currentUser.photoURL || undefined,
      chapterId,
      chapterTitle: chapterTitle(chapterId),
      text: text.trim(),
      status: 'open',
      createdAt: Date.now(),
      selectedText: draft?.quote?.trim() || undefined,
      lineIdx: draft?.lineIdx,
      startIndex: draft?.start,
      endIndex: draft?.end,
      replies: [],
    });
    setText('');
    setStatusFilter('open');
    onClearDraft();
  };

  const submitReply = (sug: StorySuggestion) => {
    const value = (replyDrafts[sug.id] || '').trim();
    if (!value) return;
    onReply(sug.id, {
      id: newId('rep'),
      authorName: currentUser.displayName,
      authorUid: currentUser.uid,
      authorPhoto: currentUser.photoURL || undefined,
      text: value,
      createdAt: Date.now(),
    });
    setReplyDrafts((prev) => ({ ...prev, [sug.id]: '' }));
  };

  const canDelete = (sug: StorySuggestion) => !sug.authorUid || sug.authorUid === currentUser.uid;

  const pillClass = (active: boolean) =>
    `px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
      active ? 'bg-sky-500 text-white shadow-sm' : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
    }`;

  return (
    <DrawerShell
      icon={MessageSquarePlus}
      tone="sky"
      title="Comments"
      subtitle={`${counts.totalOpen} open across the story`}
      onClose={onClose}
      footer={
        <div className="p-3 border-t border-[var(--border-subtle)] bg-black/[0.02] dark:bg-white/[0.02] flex items-center justify-between">
          <button
            type="button"
            onClick={() => onAnnounceSuggestions?.()}
            disabled={counts.totalOpen === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold border border-amber-500/25 transition-colors disabled:opacity-40"
            title="Announce open comments on Discord"
          >
            <Megaphone className="w-3.5 h-3.5 text-amber-500" />
            <span>Announce</span>
          </button>
          <span className="text-[10px] text-[var(--text-secondary)]">Select text in the editor to comment on it</span>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="p-4 border-b border-[var(--border-subtle)] bg-black/[0.02] dark:bg-white/[0.02] space-y-2.5">
        {draft?.quote ? (
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start justify-between gap-2 animate-fade-in">
            <div className="flex items-start gap-1.5 min-w-0">
              <Quote className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-900 dark:text-amber-200 italic font-serif line-clamp-3 break-words">&ldquo;{draft.quote}&rdquo;</p>
            </div>
            <button type="button" onClick={onClearDraft} className="p-0.5 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 rounded" title="Detach quote" aria-label="Detach quote">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-[var(--text-secondary)]">
            General comment on <span className="font-semibold">{chapterTitle(activeChapterId) || 'this chapter'}</span>
          </p>
        )}
        <textarea
          ref={composerRef}
          rows={2}
          placeholder={draft?.quote ? 'Comment on the highlighted text…' : 'Suggest a twist, line edit, or choice branch…'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSubmit(e);
            if (e.key === 'Escape' && draft) onClearDraft();
          }}
          className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-sky-500 resize-none"
          aria-label="New comment"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Comment</span>
          <kbd className="ml-1 text-[9px] opacity-70 font-mono">Ctrl+Enter</kbd>
        </button>
      </form>

      <div className="px-4 pt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1" role="tablist" aria-label="Comment status">
          <button type="button" role="tab" aria-selected={statusFilter === 'open'} onClick={() => setStatusFilter('open')} className={pillClass(statusFilter === 'open')}>
            Open ({counts.open})
          </button>
          <button type="button" role="tab" aria-selected={statusFilter === 'resolved'} onClick={() => setStatusFilter('resolved')} className={pillClass(statusFilter === 'resolved')}>
            Resolved ({counts.resolved})
          </button>
        </div>
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as 'chapter' | 'all')}
          className="text-[11px] px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none"
          aria-label="Comment scope"
        >
          <option value="chapter">This chapter</option>
          <option value="all">All chapters</option>
        </select>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {counts.list.length === 0 ? (
          <div className="text-center py-10 px-4">
            <MessageSquare className="w-8 h-8 text-sky-500/40 mx-auto mb-2" />
            <p className="text-xs text-[var(--text-secondary)]">
              {statusFilter === 'open' ? 'No open comments here. Highlight text in the editor to start a thread.' : 'Nothing resolved yet.'}
            </p>
          </div>
        ) : (
          counts.list.map((sug) => {
            const isFocused = focusedId === sug.id;
            const resolved = sug.status === 'resolved';
            const detached = detachedIds.has(sug.id);
            const replies = sug.replies || [];
            return (
              <div
                key={sug.id}
                data-comment-id={sug.id}
                className={`p-3 rounded-2xl border transition-all duration-200 group ${
                  isFocused
                    ? 'bg-amber-50/80 dark:bg-amber-500/15 border-amber-400 dark:border-amber-500 ring-2 ring-amber-400/30'
                    : resolved
                    ? 'bg-black/[0.02] dark:bg-white/[0.02] border-transparent opacity-80'
                    : 'bg-white dark:bg-[#28292d] border-gray-200/80 dark:border-gray-700/80 shadow-sm hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <Avatar name={sug.authorName} photo={sug.authorPhoto} id={sug.authorUid} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold truncate">{sug.authorName}</span>
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <span className="text-[10px] text-[var(--text-secondary)] mr-1" title={new Date(sug.createdAt).toLocaleString()}>
                          {formatRelativeTime(sug.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleStatus(sug.id)}
                          className={`p-1 rounded-lg transition-colors ${resolved ? 'text-emerald-500 hover:bg-emerald-500/10' : 'text-[var(--text-secondary)] hover:text-emerald-500 hover:bg-emerald-500/10'}`}
                          title={resolved ? 'Reopen thread' : 'Resolve thread'}
                          aria-label={resolved ? 'Reopen thread' : 'Resolve thread'}
                        >
                          {resolved ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                        </button>
                        {canDelete(sug) && (
                          confirmDeleteId === sug.id ? (
                            <button type="button" onClick={() => { onDeleteSuggestion(sug.id); setConfirmDeleteId(null); }} onBlur={() => setConfirmDeleteId(null)} autoFocus className="px-1.5 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-semibold">
                              Delete?
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(sug.id)}
                              className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                              title="Delete thread"
                              aria-label="Delete thread"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {sug.selectedText && (
                      <button
                        type="button"
                        onClick={() => onJumpToComment(sug)}
                        className={`mt-1.5 w-full text-left px-2 py-1 rounded border-l-2 text-[11px] italic font-serif line-clamp-2 break-words transition-colors ${
                          detached
                            ? 'bg-black/5 dark:bg-white/5 border-gray-400 text-[var(--text-secondary)] line-through'
                            : 'bg-amber-500/10 border-amber-500 text-amber-900 dark:text-amber-200 hover:bg-amber-500/20'
                        }`}
                        title={detached ? 'The quoted text was edited away' : 'Show in editor'}
                      >
                        &ldquo;{sug.selectedText}&rdquo;
                      </button>
                    )}
                    {detached && <p className="mt-1 text-[10px] text-[var(--text-secondary)]">Quoted text was changed or removed.</p>}

                    <p className={`mt-1.5 text-xs leading-relaxed break-words [overflow-wrap:anywhere] whitespace-pre-wrap ${resolved ? 'text-[var(--text-secondary)]' : ''}`}>{sug.text}</p>

                    {(scope === 'all' || !sug.selectedText) && sug.chapterId && (
                      <button type="button" onClick={() => onJumpToComment(sug)} className="mt-1.5 text-[10px] text-[var(--text-secondary)] hover:text-sky-500">
                        in <span className="font-semibold">{chapterTitle(sug.chapterId) || sug.chapterTitle || 'deleted chapter'}</span>
                      </button>
                    )}

                    {replies.length > 0 && (
                      <div className="mt-2.5 space-y-2 border-l-2 border-[var(--border-subtle)] pl-2.5">
                        {replies.map((reply) => (
                          <div key={reply.id} className="flex items-start gap-2">
                            <Avatar name={reply.authorName} photo={reply.authorPhoto} id={reply.authorUid} size="w-5 h-5" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-semibold truncate">{reply.authorName}</span>
                                <span className="text-[10px] text-[var(--text-secondary)]">{formatRelativeTime(reply.createdAt)}</span>
                              </div>
                              <p className="text-xs leading-relaxed break-words [overflow-wrap:anywhere] whitespace-pre-wrap">{reply.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {resolved ? (
                      sug.resolvedBy && <p className="mt-2 text-[10px] text-emerald-600 dark:text-emerald-400">Resolved by {sug.resolvedBy}</p>
                    ) : (
                      <div className="mt-2 flex items-center gap-1.5">
                        <CornerDownRight className="w-3 h-3 text-[var(--text-secondary)] flex-shrink-0" />
                        <input
                          value={replyDrafts[sug.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [sug.id]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              submitReply(sug);
                            }
                          }}
                          placeholder="Reply…"
                          className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-transparent focus:border-sky-500 focus:outline-none"
                          aria-label={`Reply to ${sug.authorName}`}
                        />
                        {(replyDrafts[sug.id] || '').trim() && (
                          <button type="button" onClick={() => submitReply(sug)} className="p-1 rounded-lg text-sky-500 hover:bg-sky-500/10" aria-label="Send reply">
                            <Send className="w-3 h-3" />
                          </button>
                        )}
                      </div>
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
