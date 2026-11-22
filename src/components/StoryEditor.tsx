import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  MessageSquarePlus,
  GitBranch,
  CornerDownRight,
  Sparkles,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Plus,
  Minus,
  Quote,
} from 'lucide-react';
import {
  AppSettings,
  Chapter,
  CharacterProfile,
  Story,
  StoryAccentColor,
  StorySuggestion,
} from '../types/story';

interface StoryEditorProps {
  story: Story;
  activeChapter: Chapter;
  settings: AppSettings;
  isFullscreen: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  viewMode?: 'sheet' | 'raw';
  charactersOpen?: boolean;
  onToggleFullscreen: () => void;
  onUpdateStoryMeta: (title: string, synopsis: string) => void;
  onUpdateChapterContent: (content: string) => void;
  onOpenCharacters: () => void;
  onOpenSuggestions: (quote?: string, lineIdx?: number, startIndex?: number, endIndex?: number) => void;
  onFocusSuggestion?: (id: string) => void;
  onToast?: (msg: string, type?: 'success' | 'info' | 'error' | 'warning') => void;
}

function visibleOffsetToSourceOffset(source: string, targetOffset: number): number {
  const markerTokens = ['**', '<u>', '</u>', '*'];
  let sourceOffset = 0;
  let visibleOffset = 0;
  while (sourceOffset < source.length && visibleOffset < targetOffset) {
    const marker = markerTokens.find((token) => source.startsWith(token, sourceOffset));
    if (marker) sourceOffset += marker.length;
    else { sourceOffset += 1; visibleOffset += 1; }
  }
  while (sourceOffset < source.length) {
    const marker = markerTokens.find((token) => source.startsWith(token, sourceOffset));
    if (!marker) break;
    sourceOffset += marker.length;
  }
  return sourceOffset;
}

export const StoryEditor: React.FC<StoryEditorProps> = ({
  story,
  activeChapter,
  settings,
  isFullscreen,
  isSaving,
  hasUnsavedChanges,
  viewMode: propViewMode,
  charactersOpen = false,
  onToggleFullscreen,
  onUpdateStoryMeta,
  onUpdateChapterContent,
  onOpenCharacters,
  onOpenSuggestions,
  onFocusSuggestion,
  onToast,
}) => {
  const [aiLoading, setAiLoading] = useState(false);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [fontSize, setFontSize] = useState<number>(settings.fontSize || 16);
  const [selectedText, setSelectedText] = useState<string>('');
  const [selectedLineIdx, setSelectedLineIdx] = useState<number | null>(null);
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number } | null>(null);
  const [commentPosition, setCommentPosition] = useState<{ x: number; y: number } | null>(null);
  const [internalViewMode, setInternalViewMode] = useState<'sheet' | 'raw'>('sheet');
  const viewMode = propViewMode ?? internalViewMode;

  // Sheet mode block editing state
  const [editingLineIdx, setEditingLineIdx] = useState<number | null>(null);
  const [editingLineContent, setEditingLineContent] = useState('');
  const blockInputRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // @ character autocomplete state
  const [atMentionActive, setAtMentionActive] = useState(false);
  const [atMentionFilter, setAtMentionFilter] = useState('');
  const [atMentionCursorPos, setAtMentionCursorPos] = useState(0);

  useEffect(() => {
    if (settings.fontSize) {
      setFontSize(settings.fontSize);
    }
  }, [settings.fontSize]);

  const fontClass =
    settings.fontFamily === 'serif'
      ? 'font-serif'
      : settings.fontFamily === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const insertSnippet = (snippet: string) => {
    const prefix = activeChapter.content.endsWith('\n') || !activeChapter.content ? '' : '\n\n';
    onUpdateChapterContent(activeChapter.content + prefix + snippet);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Formatting helpers for Excalidraw-style toolbar
  const applyFormatting = (prefix: string, suffix: string = prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const fullText = activeChapter.content;
    const selected = fullText.substring(start, end);

    if (selected) {
      const newText =
        fullText.substring(0, start) + prefix + selected + suffix + fullText.substring(end);
      onUpdateChapterContent(newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + prefix.length, end + prefix.length);
      }, 10);
    } else {
      const placeholder = 'text';
      const newText =
        fullText.substring(0, start) + prefix + placeholder + suffix + fullText.substring(end);
      onUpdateChapterContent(newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + prefix.length, start + prefix.length + placeholder.length);
      }, 10);
    }
  };

  // Track selection for Notion-style inline comments
  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const rawSelection = textarea.value.substring(start, end);
    const leading = rawSelection.length - rawSelection.trimStart().length;
    const trailing = rawSelection.length - rawSelection.trimEnd().length;
    const sel = rawSelection.trim();

    if (sel.length > 0) {
      setSelectedText(sel);
      setSelectedLineIdx(textarea.value.slice(0, start + leading).split('\n').length - 1);
      setSelectionRange({ start: start + leading, end: end - trailing });
      const rect = textarea.getBoundingClientRect();
      const line = textarea.value.slice(0, start).split('\n').length - 1;
      const lineHeight = Number.parseFloat(getComputedStyle(textarea).lineHeight) || fontSize * 1.5;
      setCommentPosition({ x: Math.min(window.innerWidth - 100, rect.left + 18), y: Math.max(8, rect.top + Math.min(line * lineHeight, rect.height - 16) - 42) });
    } else {
      setSelectedText('');
      setSelectedLineIdx(null);
      setSelectionRange(null);
      setCommentPosition(null);
    }
  };

  // @ character autocomplete handler for Raw Ink editor
  const handleEditorKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    handleSelect(e as any);
    const textarea = e.currentTarget;
    const cursorPos = textarea.selectionStart;
    const textBefore = textarea.value.substring(0, cursorPos);

    const atMatch = textBefore.match(/(^|[\s\n])@([a-zA-Z0-9_ ]*)$/);
    if (atMatch) {
      setAtMentionActive(true);
      setAtMentionFilter(atMatch[2].toLowerCase());
      setAtMentionCursorPos(cursorPos);
    } else {
      setAtMentionActive(false);
      setAtMentionFilter('');
    }
  };

  const handleInsertMention = (charName: string) => {
    if (viewMode === 'raw' && textareaRef.current) {
      const fullText = activeChapter.content;
      const textBefore = fullText.substring(0, atMentionCursorPos);
      const atIdx = textBefore.lastIndexOf('@');
      if (atIdx < 0) return;

      const mention = `@${charName}`;
      const newText = fullText.substring(0, atIdx) + mention + fullText.substring(atMentionCursorPos);
      onUpdateChapterContent(newText);
      setAtMentionActive(false);
      setAtMentionFilter('');

      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          const newPos = atIdx + mention.length;
          textareaRef.current.setSelectionRange(newPos, newPos);
        }
      }, 10);
    } else if (editingLineIdx !== null) {
      const textBefore = editingLineContent.substring(0, atMentionCursorPos);
      const atIdx = textBefore.lastIndexOf('@');
      if (atIdx < 0) return;

      const mention = `@${charName}`;
      const newContent =
        editingLineContent.substring(0, atIdx) +
        mention +
        editingLineContent.substring(atMentionCursorPos);

      setEditingLineContent(newContent);
      const lines = activeChapter.content.split('\n');
      lines[editingLineIdx] = newContent;
      onUpdateChapterContent(lines.join('\n'));
      setAtMentionActive(false);
      setAtMentionFilter('');

      setTimeout(() => {
        if (blockInputRef.current) {
          blockInputRef.current.focus();
          const newPos = atIdx + mention.length;
          blockInputRef.current.setSelectionRange(newPos, newPos);
        }
      }, 10);
    }
  };

  const filteredCharacters = useMemo(() => {
    if (!atMentionActive) return [];
    return story.characters.filter((c) =>
      c.name.toLowerCase().includes(atMentionFilter)
    );
  }, [atMentionActive, atMentionFilter, story.characters]);

  const handleCustomApiAssist = async () => {
    if (!settings.customApiEndpoint) {
      if (onToast) {
        onToast('Configure a Custom API Endpoint in Settings -> Discord & Custom API first!', 'warning');
      } else {
        alert('Configure a Custom API Endpoint in Settings -> Discord & Custom API first!');
      }
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch(settings.customApiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(settings.customApiKey
            ? { Authorization: `Bearer ${settings.customApiKey}` }
            : {}),
        },
        body: JSON.stringify({
          model: settings.customApiModel || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are an interactive fiction co-writer for Garlea. Continue the scene concisely in Ink format with 2 choices.',
            },
            {
              role: 'user',
              content: activeChapter.content.slice(-1500),
            },
          ],
        }),
      });
      const data = await res.json();
      const addition =
        data?.choices?.[0]?.message?.content ||
        data?.text ||
        data?.output ||
        '';
      if (addition) {
        insertSnippet(addition.trim());
      }
    } catch (err) {
      console.error('Custom API error:', err);
      if (onToast) {
        onToast('Could not reach Custom API endpoint. Check Settings.', 'error');
      } else {
        alert('Could not reach Custom API endpoint. Check Settings.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const openSuggestions = story.suggestions.filter(
    (s) => s.status === 'open' && (!s.chapterId || s.chapterId === activeChapter.id)
  );

  // Split chapter into lines for Sheet view
  const lines = useMemo(() => {
    return activeChapter.content ? activeChapter.content.split('\n') : [''];
  }, [activeChapter.content]);

  // Render formatted inline text with @mentions and suggestion highlights
  const renderFormattedText = (text: string, currentLineIdx?: number, lineStartOffset = 0, applyAnchoredComments = true): React.ReactNode[] => {
    if (applyAnchoredComments && currentLineIdx !== undefined) {
      const lineEndOffset = lineStartOffset + text.length;
      const anchored = openSuggestions.find((suggestion) =>
        suggestion.chapterId === activeChapter.id &&
        suggestion.lineIdx === currentLineIdx &&
        Number.isInteger(suggestion.startIndex) && Number.isInteger(suggestion.endIndex) &&
        suggestion.startIndex! >= lineStartOffset && suggestion.endIndex! <= lineEndOffset &&
        suggestion.endIndex! > suggestion.startIndex!
      );
      if (anchored) {
        const start = anchored.startIndex! - lineStartOffset;
        const end = anchored.endIndex! - lineStartOffset;
        return [
          ...renderFormattedText(text.slice(0, start), currentLineIdx, lineStartOffset, false),
          <mark key={`anchor-${anchored.id}`} onClick={() => { onFocusSuggestion?.(anchored.id); onOpenSuggestions(); }} className="bg-amber-300/50 dark:bg-amber-500/30 text-amber-950 dark:text-amber-100 rounded px-1 py-0.5 border-b-2 border-amber-500 cursor-pointer font-medium" title={`Comment by ${anchored.authorName}`}>
            {renderFormattedText(text.slice(start, end), currentLineIdx, lineStartOffset + start, false)}
          </mark>,
          ...renderFormattedText(text.slice(end), currentLineIdx, lineStartOffset + end, false),
        ];
      }
    }
    const segments: React.ReactNode[] = [];

    // Dynamically match character names or single-word @mentions (never greedy space swallow!)
    const characterNamePatterns = story.characters
      .map((c) => c.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .filter((n) => n.length > 0)
      .sort((a, b) => b.length - a.length);

    const mentionPattern =
      characterNamePatterns.length > 0
        ? `@(?:${characterNamePatterns.join('|')}|[a-zA-Z0-9_-]+)`
        : `@[a-zA-Z0-9_-]+`;

    const regex = new RegExp(
      `(\\*\\*(.+?)\\*\\*)|(\\*(.+?)\\*)|(<u>(.+?)<\\/u>)|(${mentionPattern})`,
      'g'
    );
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        segments.push(text.substring(lastIndex, match.index));
      }
      if (match[1]) {
        segments.push(<strong key={match.index} className="font-bold">{match[2]}</strong>);
      } else if (match[3]) {
        segments.push(<em key={match.index} className="italic">{match[4]}</em>);
      } else if (match[5]) {
        segments.push(<u key={match.index}>{match[6]}</u>);
      } else if (match[0].startsWith('@')) {
        segments.push(
          <span
            key={match.index}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-[#5865F2]/15 text-[#5865F2] dark:text-[#7983f5] text-[11px] font-semibold cursor-default"
          >
            {match[0]}
          </span>
        );
      }
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
      segments.push(text.substring(lastIndex));
    }

    return segments.length > 0 ? segments : [text];
  };

  // Sheet view block interactions
  const handleStartEditingLine = (idx: number, rawLine: string) => {
    setEditingLineIdx(idx);
    setEditingLineContent(rawLine);
    setAtMentionActive(false);
  };

  const handleCommitLine = (idx: number) => {
    const updated = [...lines];
    updated[idx] = editingLineContent;
    onUpdateChapterContent(updated.join('\n'));
    setEditingLineIdx(null);
    setAtMentionActive(false);
  };

  const handleInsertLineAt = (targetIdx: number) => {
    const updated = [...lines];
    updated.splice(targetIdx, 0, '');
    onUpdateChapterContent(updated.join('\n'));
    setEditingLineIdx(targetIdx);
    setEditingLineContent('');
    setAtMentionActive(false);
  };

  const handleBlockKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    idx: number
  ) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const updated = [...lines];
      updated[idx] = editingLineContent;
      updated.splice(idx + 1, 0, '');
      onUpdateChapterContent(updated.join('\n'));
      setEditingLineIdx(idx + 1);
      setEditingLineContent('');
      setAtMentionActive(false);
    } else if (e.key === 'Backspace' && editingLineContent === '' && lines.length > 1) {
      e.preventDefault();
      const updated = [...lines];
      updated.splice(idx, 1);
      onUpdateChapterContent(updated.join('\n'));
      const prevIdx = Math.max(0, idx - 1);
      setEditingLineIdx(prevIdx);
      setEditingLineContent(updated[prevIdx] || '');
      setAtMentionActive(false);
    } else if (e.key === 'Escape') {
      handleCommitLine(idx);
    }
  };

  const handleBlockKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    const cursorPos = textarea.selectionStart;
    const textBefore = textarea.value.substring(0, cursorPos);

    const atMatch = textBefore.match(/(^|[\s\n])@([a-zA-Z0-9_ ]*)$/);
    if (atMatch) {
      setAtMentionActive(true);
      setAtMentionFilter(atMatch[2].toLowerCase());
      setAtMentionCursorPos(cursorPos);
    } else {
      setAtMentionActive(false);
      setAtMentionFilter('');
    }
  };

  // Render Sheet mode blocks with between-lines insertion
  const renderSheetView = () => {
    if (lines.length === 0 || (lines.length === 1 && !lines[0].trim())) {
      return (
        <div className="py-6 text-center space-y-3">
          <p className="text-sm opacity-40 italic">
            Empty chapter. Click below to add your first line, or switch to Raw Ink.
          </p>
          <button
            type="button"
            onClick={() => handleInsertLineAt(0)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold border border-amber-500/25 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add First Line</span>
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-0.5">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          const isKnot = /^={2,}\s*[a-zA-Z0-9_-]+\s*=*$/.test(trimmed);
          const isChoice = /^[*+]\s/.test(trimmed);
          const isDivert = /^->\s/.test(trimmed);
          const isEditing = editingLineIdx === idx;

          return (
            <React.Fragment key={idx}>
              {/* Subtle hover line to insert a new text box between lines */}
              {idx > 0 && (
                <div
                  onClick={() => handleInsertLineAt(idx)}
                  className="group relative h-2 -my-1 cursor-pointer flex items-center justify-center select-none z-10"
                  title="Click to insert line between blocks"
                >
                  <div className="h-0.5 w-full bg-amber-400/0 group-hover:bg-amber-400/40 rounded transition-colors" />
                  <span className="opacity-0 group-hover:opacity-100 bg-amber-500 text-white rounded-full px-2 py-0.5 text-[9px] font-semibold absolute shadow-sm transition-opacity flex items-center gap-1">
                    <Plus className="w-2.5 h-2.5" /> Insert Line
                  </span>
                </div>
              )}

              {/* Line Block Item */}
              {isEditing ? (
                <div className="relative py-1">
                  <textarea
                    ref={blockInputRef}
                    autoFocus
                    rows={Math.max(1, Math.ceil(editingLineContent.length / 65))}
                    value={editingLineContent}
                    onChange={(e) => setEditingLineContent(e.target.value)}
                    onBlur={() => handleCommitLine(idx)}
                    onKeyDown={(e) => handleBlockKeyDown(e, idx)}
                    onKeyUp={handleBlockKeyUp}
                    className="w-full px-3 py-1.5 text-sm rounded-lg bg-[#f8f9fa] dark:bg-[#17181b] border border-amber-500 focus:outline-none resize-none font-sans"
                    placeholder="Type narrative or @mention character... Press Enter for new line"
                  />

                  {/* Character autocomplete inside Sheet View line */}
                  {atMentionActive && filteredCharacters.length > 0 && (
                    <div className="absolute left-0 top-full mt-1 w-56 py-1.5 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in max-h-48 overflow-y-auto">
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
                        Characters
                      </div>
                      {filteredCharacters.map((char) => (
                        <button
                          key={char.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleInsertMention(char.name);
                          }}
                          className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 transition-colors"
                        >
                          <span className="w-5 h-5 rounded-full bg-[#5865F2]/20 text-[#5865F2] text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                            {char.name.charAt(0)}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate">{char.name}</div>
                            <div className="text-[10px] font-normal text-[#5f6368] dark:text-[#9aa0a6] truncate">{char.role}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onClick={() => {
                    const sel = window.getSelection();
                    if (!sel || sel.toString().trim().length === 0) {
                      handleStartEditingLine(idx, line);
                    }
                  }}
                  onMouseUp={(event) => {
                    const selection = window.getSelection();
                    const sel = selection?.toString().trim();
                    if (sel && sel.length > 0) {
                      setSelectedText(sel);
                      setSelectedLineIdx(idx);
                      if (selection?.rangeCount) {
                        const range = selection.getRangeAt(0);
                        const prefixRange = document.createRange();
                        prefixRange.selectNodeContents(event.currentTarget);
                        prefixRange.setEnd(range.startContainer, range.startOffset);
                        const visibleStart = prefixRange.toString().length;
                        const leading = selection.toString().length - selection.toString().trimStart().length;
                        const rawLineStart = lines.slice(0, idx).reduce((sum, item) => sum + item.length + 1, 0);
                        const localStart = visibleOffsetToSourceOffset(line, visibleStart + leading);
                        const localEnd = visibleOffsetToSourceOffset(line, visibleStart + leading + sel.length);
                        setSelectionRange({ start: rawLineStart + localStart, end: rawLineStart + localEnd });
                      }
                      setCommentPosition({ x: Math.min(window.innerWidth - 100, event.clientX), y: Math.max(8, event.clientY - 44) });
                    } else {
                      setSelectedText('');
                      setSelectedLineIdx(null);
                      setSelectionRange(null);
                      setCommentPosition(null);
                    }
                  }}
                  className="group/line rounded-lg px-2 py-1 -mx-2 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-text"
                >
                  {trimmed === '' ? (
                    <div className="h-4 rounded opacity-25 group-hover/line:opacity-75 text-[11px] italic text-gray-400">
                      (empty line - click to type)
                    </div>
                  ) : isKnot ? (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-semibold my-1">
                      <GitBranch className="w-3.5 h-3.5 text-amber-500" />
                      <span>{trimmed.replace(/^=+\s*/, '').replace(/\s*=+$/, '')}</span>
                    </div>
                  ) : isChoice ? (
                    <div className="ml-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-medium my-0.5">
                      <CornerDownRight className="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
                      <span>{trimmed}</span>
                    </div>
                  ) : isDivert ? (
                    <div className="ml-4 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-[11px] font-mono text-[#5f6368] dark:text-[#9aa0a6]">
                      <span>{trimmed}</span>
                    </div>
                  ) : (
                    <p className="leading-relaxed">
                      {renderFormattedText(line, idx, lines.slice(0, idx).reduce((sum, item) => sum + item.length + 1, 0))}
                    </p>
                  )}
                </div>
              )}
            </React.Fragment>
          );
        })}

        {/* Bottom insertion button */}
        <div className="pt-3">
          <button
            type="button"
            onClick={() => handleInsertLineAt(lines.length)}
            className="w-full py-2 border border-dashed border-gray-300 dark:border-gray-700 hover:border-amber-500 rounded-xl text-xs text-[#5f6368] dark:text-[#9aa0a6] hover:text-amber-600 transition-colors flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add Line Block</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#f8f9fa] dark:bg-[#17181b] relative">
      {/* Main Canvas Workspace with Excalidraw-Style Floating Toolbar */}
      <div className="flex-1 overflow-hidden relative flex">
        {/* Excalidraw-Style Left Floating Vertical Toolbar */}
        <aside
          aria-label="Editor Formatting Toolbar"
          className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1 p-1.5 rounded-2xl bg-white/95 dark:bg-[#202124]/95 border border-gray-200/90 dark:border-gray-700/80 shadow-keep backdrop-blur-md select-none animate-fade-in"
        >
          {/* Knot Insertion */}
          <button
            type="button"
            onClick={() => insertSnippet('=== knot_name ===\nScene content goes here...')}
            className="p-2 rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 transition-colors"
            title="Insert Knot into Canvas"
          >
            <GitBranch className="w-4 h-4" />
          </button>

          {/* Choice Insertion */}
          <button
            type="button"
            onClick={() => insertSnippet('* [Choice branch option] -> target_knot')}
            className="p-2 rounded-xl text-sky-600 dark:text-sky-400 hover:bg-sky-500/15 transition-colors"
            title="Insert Choice into Canvas"
          >
            <CornerDownRight className="w-4 h-4" />
          </button>

          {/* AI Co-Writer */}
          <button
            type="button"
            onClick={handleCustomApiAssist}
            disabled={aiLoading}
            className="p-2 rounded-xl text-violet-600 dark:text-violet-400 hover:bg-violet-500/15 transition-colors disabled:opacity-50"
            title="AI Co-Writer (Continue Scene via Custom API)"
          >
            <Sparkles className={`w-4 h-4 ${aiLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Divider */}
          <div className="w-5 h-px bg-gray-200 dark:bg-gray-700 my-0.5" />

          {/* Text Formatting Controls: Bold, Italic, Underline */}
          <button
            type="button"
            onClick={() => applyFormatting('**')}
            className="p-2 rounded-xl text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Bold (**text**)"
          >
            <Bold className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => applyFormatting('*')}
            className="p-2 rounded-xl text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Italic (*text*)"
          >
            <Italic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => applyFormatting('<u>', '</u>')}
            className="p-2 rounded-xl text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Underline (<u>text</u>)"
          >
            <Underline className="w-4 h-4" />
          </button>

          {/* Divider */}
          <div className="w-5 h-px bg-gray-200 dark:bg-gray-700 my-0.5" />

          {/* Alignment */}
          <button
            type="button"
            onClick={() => setTextAlign('left')}
            className={`p-2 rounded-xl transition-colors ${
              textAlign === 'left'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
                : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
            title="Align Left"
          >
            <AlignLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setTextAlign('center')}
            className={`p-2 rounded-xl transition-colors ${
              textAlign === 'center'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
                : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
            title="Align Center"
          >
            <AlignCenter className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setTextAlign('right')}
            className={`p-2 rounded-xl transition-colors ${
              textAlign === 'right'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
                : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
            title="Align Right"
          >
            <AlignRight className="w-4 h-4" />
          </button>

          {/* Divider */}
          <div className="w-5 h-px bg-gray-200 dark:bg-gray-700 my-0.5" />

          {/* Font Size Adjusters */}
          <button
            type="button"
            onClick={() => setFontSize((prev) => Math.min(prev + 1, 28))}
            className="p-1.5 rounded-lg text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Increase Font Size"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <span className="text-[10px] font-mono text-[#5f6368] dark:text-[#9aa0a6]">
            {fontSize}
          </span>

          <button
            type="button"
            onClick={() => setFontSize((prev) => Math.max(prev - 1, 12))}
            className="p-1.5 rounded-lg text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            title="Decrease Font Size"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </aside>

        {/* Canvas Scrollable Workspace - Clean padding avoiding forced vertical scroll */}
        <div className="flex-1 overflow-y-auto pl-16 sm:pl-20 pr-4 sm:pr-8 py-3 sm:py-4">
          <div className="max-w-4xl mx-auto rounded-3xl border shadow-keep transition-all duration-300 p-6 sm:p-8 min-h-full flex flex-col relative bg-white dark:bg-[#202124] border-gray-200/90 dark:border-gray-800">
            {/* Floating Selection Comment Pill when text is highlighted */}
            {selectedText && commentPosition && (
              <div className="fixed z-50 animate-fade-in" style={{ left: commentPosition.x, top: commentPosition.y }}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => { onOpenSuggestions(selectedText, selectedLineIdx ?? undefined, selectionRange?.start, selectionRange?.end); setSelectedText(''); setCommentPosition(null); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#202124] hover:bg-black text-white text-xs font-semibold shadow-lg transition-all cursor-pointer"
                  title="Comment on selection"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Comment</span>
                </button>
              </div>
            )}

            {/* Story Title & Synopsis */}
            <input
              type="text"
              value={story.title}
              onChange={(e) => onUpdateStoryMeta(e.target.value, story.synopsis)}
              placeholder="Story Title..."
              className="w-full bg-transparent text-2xl sm:text-3xl font-bold tracking-tight focus:outline-none placeholder:opacity-40"
            />
            <input
              type="text"
              value={story.synopsis}
              onChange={(e) => onUpdateStoryMeta(story.title, e.target.value)}
              placeholder="Add a brief logline or synopsis for co-writers..."
              className="w-full bg-transparent text-xs sm:text-sm text-[#5f6368] dark:text-[#9aa0a6] mt-1.5 pb-3 border-b border-gray-200/70 dark:border-gray-800 focus:outline-none"
            />

            {/* Active Chapter Banner & Metadata */}
            <div className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5f6368] dark:text-[#9aa0a6]">
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                {activeChapter.title}
              </span>

              <span>
                Last edited by {story.lastEditedBy?.name || 'Writer'} •{' '}
                {new Date(story.updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            {/* Writing Surface: Sheet View or Raw Textarea */}
            {viewMode === 'raw' ? (
              <div className="relative flex-1 flex flex-col min-h-[350px]">
                <textarea
                  ref={textareaRef}
                  value={activeChapter.content}
                  onChange={(e) => onUpdateChapterContent(e.target.value)}
                  onSelect={handleSelect}
                  onMouseUp={handleSelect}
                  onKeyUp={handleEditorKeyUp}
                  placeholder="Begin writing your chapter here... Use === knot === and * [Choice] -> knot for interactive branches. Type @ to mention characters."
                  style={{
                    fontSize: `${fontSize}px`,
                    lineHeight: settings.lineHeight,
                    textAlign,
                  }}
                  className={`w-full flex-1 bg-transparent resize-none focus:outline-none mt-2 min-h-[350px] ${fontClass}`}
                />

                {/* @ Character Autocomplete Dropdown */}
                {atMentionActive && filteredCharacters.length > 0 && (
                  <div className="absolute left-4 top-16 w-56 py-1.5 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in max-h-48 overflow-y-auto">
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
                      Characters
                    </div>
                    {filteredCharacters.map((char) => (
                      <button
                        key={char.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleInsertMention(char.name);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 transition-colors"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#5865F2]/20 text-[#5865F2] text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                          {char.name.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate">{char.name}</div>
                          <div className="text-[10px] font-normal text-[#5f6368] dark:text-[#9aa0a6] truncate">{char.role}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {atMentionActive && filteredCharacters.length === 0 && story.characters.length === 0 && (
                  <div className="absolute left-4 top-16 w-56 py-3 px-3 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                    No characters yet. Open the Characters panel to create some.
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: settings.lineHeight,
                  textAlign,
                }}
                className={`w-full flex-1 bg-transparent mt-2 p-1 rounded-xl ${fontClass}`}
              >
                {renderSheetView()}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
