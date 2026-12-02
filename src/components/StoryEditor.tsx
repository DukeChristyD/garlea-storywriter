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
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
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
  onCursorChange?: (offset: number, lineIdx?: number) => void;
  onPointerChange?: (x: number, y: number, visible?: boolean) => void;
  onEditingChange?: (editing: boolean) => void;
  collaborators?: Array<{
    uid: string;
    name: string;
    photoURL: string;
    chapterId: string;
    sessionId: string;
    cursorOffset?: number;
    pointerX?: number;
    pointerY?: number;
    isEditing?: boolean;
    activeLineIdx?: number;
    pointerVisible?: boolean;
    updatedAt?: number;
  }>;
  currentUserId?: string;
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
  onCursorChange,
  onPointerChange,
  onEditingChange,
  collaborators = [],
  currentUserId,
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
  const [toolbarOpen, setToolbarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('garlea_toolbar_open_v1') === 'true';
    } catch {
      return false;
    }
  });

  const toggleToolbar = (open: boolean) => {
    setToolbarOpen(open);
    try {
      localStorage.setItem('garlea_toolbar_open_v1', String(open));
    } catch {
      // Ignore storage errors
    }
  };

  // Sheet mode block editing state
  const [editingLineIdx, setEditingLineIdx] = useState<number | null>(null);
  const [editingLineContent, setEditingLineContent] = useState('');
  const blockInputRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasScrollRef = useRef<HTMLDivElement>(null);
  const textMeasureCanvas = useRef<HTMLCanvasElement | null>(null);

  // @ character autocomplete state
  const [atMentionActive, setAtMentionActive] = useState(false);
  const [atMentionFilter, setAtMentionFilter] = useState('');
  const [atMentionCursorPos, setAtMentionCursorPos] = useState(0);
  const [remoteRawCaretPositions, setRemoteRawCaretPositions] = useState<Record<string, { left: number; top: number }>>({});

  useEffect(() => {
    if (settings.fontSize) {
      setFontSize(settings.fontSize);
    }
  }, [settings.fontSize]);

  const computedFont = useMemo(() => {
    const family =
      settings.fontFamily === 'serif'
        ? 'Georgia, Cambria, "Times New Roman", serif'
        : settings.fontFamily === 'mono'
          ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
          : 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    return `${fontSize}px ${family}`;
  }, [fontSize, settings.fontFamily]);

  const measureTextWidth = (text: string, font: string): number => {
    if (!textMeasureCanvas.current) {
      textMeasureCanvas.current = document.createElement('canvas');
    }
    const ctx = textMeasureCanvas.current.getContext('2d');
    if (!ctx) return text.length * 8;
    ctx.font = font;
    return ctx.measureText(text).width;
  };

  const remoteCollaborators = useMemo(() => {
    return (collaborators || []).filter(
      (person) => person.uid !== currentUserId && person.chapterId === activeChapter.id
    );
  }, [collaborators, currentUserId, activeChapter.id]);

  const updateRawCaretPositions = () => {
    const textarea = textareaRef.current;
    if (!textarea || viewMode !== 'raw') return;

    const positions: Record<string, { left: number; top: number }> = {};
    remoteCollaborators.forEach((person) => {
      const offset = Math.max(0, Math.min(person.cursorOffset ?? 0, textarea.value.length));
      const before = textarea.value.slice(0, offset);
      const mirror = document.createElement('div');
      const styles = getComputedStyle(textarea);
      mirror.style.position = 'absolute';
      mirror.style.left = '-9999px';
      mirror.style.top = '0';
      mirror.style.visibility = 'hidden';
      mirror.style.whiteSpace = 'pre-wrap';
      mirror.style.wordWrap = 'break-word';
      mirror.style.overflowWrap = 'anywhere';
      mirror.style.width = `${textarea.clientWidth}px`;
      mirror.style.height = 'auto';
      mirror.style.font = styles.font;
      mirror.style.fontSize = styles.fontSize;
      mirror.style.fontFamily = styles.fontFamily;
      mirror.style.fontWeight = styles.fontWeight;
      mirror.style.lineHeight = styles.lineHeight;
      mirror.style.letterSpacing = styles.letterSpacing;
      mirror.style.padding = styles.padding;
      mirror.style.border = styles.border;
      mirror.style.boxSizing = styles.boxSizing;
      mirror.textContent = before;
      const marker = document.createElement('span');
      marker.textContent = '\u200b';
      mirror.appendChild(marker);
      document.body.appendChild(mirror);

      const markerLeft = marker.offsetLeft;
      const markerTop = marker.offsetTop;
      mirror.remove();

      positions[person.sessionId] = {
        left: markerLeft - textarea.scrollLeft,
        top: markerTop - textarea.scrollTop,
      };
    });
    setRemoteRawCaretPositions(positions);
  };

  useEffect(() => {
    updateRawCaretPositions();
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.addEventListener('scroll', updateRawCaretPositions);
      window.addEventListener('resize', updateRawCaretPositions);
      return () => {
        textarea.removeEventListener('scroll', updateRawCaretPositions);
        window.removeEventListener('resize', updateRawCaretPositions);
      };
    }
  }, [remoteCollaborators, activeChapter.content, viewMode, fontSize, settings.lineHeight, settings.fontFamily]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = Math.round(event.clientX - rect.left);
    const y = Math.round(event.clientY - rect.top);
    onPointerChange?.(x, y, true);
  };

  const handleMouseLeave = () => {
    onPointerChange?.(0, 0, false);
  };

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

  const wrapSelection = (
    text: string,
    start: number,
    end: number,
    prefix: string,
    suffix: string
  ) => {
    const selected = text.substring(start, end);
    const inner = selected || 'text';
    return {
      nextText: text.substring(0, start) + prefix + inner + suffix + text.substring(end),
      selStart: start + prefix.length,
      selEnd: start + prefix.length + inner.length,
    };
  };

  // Formatting helpers for collapsible toolbar (works in both Raw Ink and active Sheet View line)
  const applyFormatting = (prefix: string, suffix: string = prefix) => {
    if (viewMode === 'raw' && textareaRef.current) {
      const textarea = textareaRef.current;
      const { nextText, selStart, selEnd } = wrapSelection(
        activeChapter.content,
        textarea.selectionStart,
        textarea.selectionEnd,
        prefix,
        suffix
      );
      onUpdateChapterContent(nextText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(selStart, selEnd);
      }, 10);
      return;
    }

    if (editingLineIdx !== null && blockInputRef.current) {
      const input = blockInputRef.current;
      const { nextText, selStart, selEnd } = wrapSelection(
        editingLineContent,
        input.selectionStart,
        input.selectionEnd,
        prefix,
        suffix
      );
      handleEditingLineChange(editingLineIdx, nextText);
      setTimeout(() => {
        input.focus();
        input.setSelectionRange(selStart, selEnd);
      }, 10);
      return;
    }

    onToast?.('Click a line to edit first, then apply formatting.', 'info');
  };

  // Track selection for Notion-style inline comments
  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    onCursorChange?.(end);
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

  const chapterStats = useMemo(() => {
    const words = activeChapter.content.trim()
      ? activeChapter.content.trim().split(/\s+/).filter(Boolean).length
      : 0;
    const knots = lines.filter((line) => /^={2,}\s*[a-zA-Z0-9_-]+\s*=*$/.test(line.trim())).length;
    return { words, knots };
  }, [activeChapter.content, lines]);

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
    onEditingChange?.(true);
    setAtMentionActive(false);
  };

  const handleCommitLine = (idx: number) => {
    const updated = [...lines];
    updated[idx] = editingLineContent;
    onUpdateChapterContent(updated.join('\n'));
    setEditingLineIdx(null);
    onEditingChange?.(false);
    setAtMentionActive(false);
  };

  const handleEditingLineChange = (idx: number, content: string) => {
    setEditingLineContent(content);
    const updated = [...lines];
    updated[idx] = content;
    onUpdateChapterContent(updated.join('\n'));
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
    if (editingLineIdx !== null) {
      const lineStarts = activeChapter.content.split('\n');
      let offset = 0;
      for (let line = 0; line < editingLineIdx; line += 1) {
        offset += lineStarts[line].length + 1;
      }
      onCursorChange?.(offset + cursorPos);
    }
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
          const isSyntaxLine = isKnot || isChoice || isDivert;
          const isEditing = editingLineIdx === idx;
          const lineStart = lines.slice(0, idx).reduce((sum, item) => sum + item.length + 1, 0);
          const remoteLineCursors = remoteCollaborators
            .filter((person) => {
              const offset = person.cursorOffset ?? 0;
              return (offset >= lineStart && offset <= lineStart + line.length) || person.activeLineIdx === idx;
            })
            .map((person, personIndex) => {
              const offset = person.cursorOffset ?? lineStart;
              const col = Math.max(0, Math.min(offset - lineStart, line.length));
              const textBefore = isEditing ? editingLineContent.slice(0, col) : line.slice(0, col);
              const measuredWidth = measureTextWidth(textBefore, computedFont);
              return {
                person,
                personIndex,
                column: col,
                caretLeft: (isEditing ? 12 : 8) + measuredWidth,
              };
            });

          return (
            <React.Fragment key={idx}>
              {/* Line Block Item */}
              {isEditing ? (
                <div className="relative px-2 py-0.5 -mx-2">
                  {remoteLineCursors.map(({ person, personIndex, caretLeft }) => {
                    const hue = (personIndex * 67 + 210) % 360;
                    const color = `hsl(${hue} 85% 45%)`;
                    return (
                      <div
                        key={`editing_caret_${person.sessionId}`}
                        className="absolute z-20 pointer-events-none transition-all duration-75"
                        style={{
                          left: `${caretLeft}px`,
                          top: '0.125rem',
                        }}
                      >
                        <div className="w-[2px] h-[1.35em] rounded-full" style={{ backgroundColor: color }} />
                        <div
                          className="absolute left-0 -top-4 px-1.5 py-0.5 rounded-t-sm rounded-br-sm text-[9px] font-semibold text-white whitespace-nowrap shadow-xs select-none max-w-[100px] truncate"
                          style={{ backgroundColor: color }}
                        >
                          {person.name}
                        </div>
                      </div>
                    );
                  })}
                  <textarea
                    ref={blockInputRef}
                    autoFocus
                    value={editingLineContent}
                    onChange={(e) => handleEditingLineChange(idx, e.target.value)}
                    onBlur={() => {
                      setEditingLineIdx(null);
                      onEditingChange?.(false);
                    }}
                    onKeyDown={(e) => handleBlockKeyDown(e, idx)}
                    onKeyUp={handleBlockKeyUp}
                    className="w-full bg-transparent border-0 outline-none ring-0 p-0 m-0 resize-none font-inherit text-inherit leading-relaxed break-words whitespace-pre-wrap [overflow-wrap:anywhere]"
                    placeholder="Type narrative or @mention character... Press Enter for new line"
                    style={{ minHeight: '1.5em' }}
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
                  className={`relative group/line rounded-lg px-2 -mx-2 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-text ${
                    isSyntaxLine ? 'py-0 leading-none' : 'py-0.5 min-h-[1.5em]'
                  }`}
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
                >
                  {remoteLineCursors.map(({ person, personIndex, caretLeft }) => {
                    const hue = (personIndex * 67 + 210) % 360;
                    const color = `hsl(${hue} 85% 45%)`;
                    return (
                      <div
                        key={`caret_${person.sessionId}`}
                        className="absolute z-20 pointer-events-none transition-all duration-75"
                        style={{
                          left: `${caretLeft}px`,
                          top: '0.125rem',
                        }}
                      >
                        <div
                          className="w-[2px] h-[1.35em] rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <div
                          className="absolute left-0 -top-4 px-1.5 py-0.5 rounded-t-sm rounded-br-sm text-[9px] font-semibold text-white whitespace-nowrap shadow-xs select-none max-w-[100px] truncate"
                          style={{ backgroundColor: color }}
                        >
                          {person.name}
                        </div>
                      </div>
                    );
                  })}
                  {trimmed === '' ? (
                    <div className="min-h-[1.5em] py-0.5" />
                  ) : isKnot ? (
                    <div className="inline-flex max-w-full flex-wrap items-center gap-1 px-1.5 py-[1px] rounded bg-amber-500/[0.08] border border-amber-500/15 text-amber-700/75 dark:text-amber-300/70 text-[10px] leading-tight font-medium opacity-80 hover:opacity-100 transition-opacity break-words [overflow-wrap:anywhere]">
                      <GitBranch className="w-2.5 h-2.5 text-amber-500/75 flex-shrink-0" />
                      <span className="break-words [overflow-wrap:anywhere]">{trimmed.replace(/^=+\s*/, '').replace(/\s*=+$/, '')}</span>
                    </div>
                  ) : isChoice ? (
                    <div className="ml-1.5 sm:ml-2 inline-flex max-w-[calc(100%-0.5rem)] flex-wrap items-center gap-1 px-1.5 py-[1px] rounded bg-sky-500/[0.08] border border-sky-500/15 text-sky-700/80 dark:text-sky-300/75 text-[10px] leading-tight font-normal opacity-80 hover:opacity-100 transition-opacity break-words [overflow-wrap:anywhere]">
                      <CornerDownRight className="w-2.5 h-2.5 text-sky-500/75 flex-shrink-0" />
                      <span className="break-words [overflow-wrap:anywhere]">{trimmed}</span>
                    </div>
                  ) : isDivert ? (
                    <div className="ml-1.5 sm:ml-2 inline-flex max-w-full flex-wrap items-center gap-1 px-1.5 py-[1px] rounded bg-gray-100/80 dark:bg-gray-800/70 text-[9.5px] leading-tight font-mono text-[#5f6368]/75 dark:text-[#9aa0a6]/65 opacity-75 hover:opacity-100 transition-opacity break-all">
                      <span>{trimmed}</span>
                    </div>
                  ) : (
                    <p className="leading-relaxed break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {renderFormattedText(line, idx, lines.slice(0, idx).reduce((sum, item) => sum + item.length + 1, 0))}
                    </p>
                  )}
                </div>
              )}
            </React.Fragment>
          );
        })}

        {/* Bottom insertion button */}
        <div className="pt-1.5">
          <button
            type="button"
            onClick={() => handleInsertLineAt(lines.length)}
            className="w-full py-1 border border-dashed border-gray-300/70 dark:border-gray-700/60 hover:border-amber-500/60 rounded-lg text-[11px] text-[#5f6368]/70 dark:text-[#9aa0a6]/60 hover:text-amber-600 dark:hover:text-amber-400 transition-colors flex items-center justify-center gap-1"
          >
            <Plus className="w-3 h-3" />
            <span>Add Line Block</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] relative transition-colors duration-200"
    >
      {/* Main Canvas Workspace with Collapsible Floating Toolbar */}
      <div className="flex-1 overflow-hidden relative flex">
        {/* Collapsible Formatting & Ink Toolbar */}
        {!toolbarOpen ? (
          <button
            type="button"
            onClick={() => toggleToolbar(true)}
            aria-label="Open Formatting & Ink Tools"
            title="Open Formatting & Ink Tools"
            className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1 p-2 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-amber-500 shadow-md backdrop-blur-md select-none transition-all hover:scale-105"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <ChevronRight className="w-3 h-3 opacity-60" />
          </button>
        ) : (
          <aside
            aria-label="Editor Formatting Toolbar"
            className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-0.5 p-1 rounded-2xl bg-[var(--bg-surface)]/95 border border-[var(--border-subtle)] shadow-lg backdrop-blur-md select-none transition-all animate-scale-in"
          >
            {/* Collapse Button */}
            <button
              type="button"
              onClick={() => toggleToolbar(false)}
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Collapse Toolbar"
              aria-label="Collapse Toolbar"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <div className="w-5 h-px bg-[var(--border-subtle)] my-0.5" />

            {/* Knot Insertion */}
            <button
              type="button"
              onClick={() => insertSnippet('=== knot_name ===\nScene content goes here...')}
              className="p-1.5 rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 transition-colors"
              title="Insert Knot into Canvas"
            >
              <GitBranch className="w-4 h-4" />
            </button>

            {/* Choice Insertion */}
            <button
              type="button"
              onClick={() => insertSnippet('* [Choice branch option] -> target_knot')}
              className="p-1.5 rounded-xl text-sky-600 dark:text-sky-400 hover:bg-sky-500/15 transition-colors"
              title="Insert Choice into Canvas"
            >
              <CornerDownRight className="w-4 h-4" />
            </button>

            {/* AI Co-Writer */}
            <button
              type="button"
              onClick={handleCustomApiAssist}
              disabled={aiLoading}
              className="p-1.5 rounded-xl text-violet-600 dark:text-violet-400 hover:bg-violet-500/15 transition-colors disabled:opacity-50"
              title="AI Co-Writer (Continue Scene via Custom API)"
            >
              <Sparkles className={`w-4 h-4 ${aiLoading ? 'animate-spin' : ''}`} />
            </button>

            {/* Divider */}
            <div className="w-5 h-px bg-[var(--border-subtle)] my-0.5" />

            {/* Text Formatting Controls: Bold, Italic, Underline */}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormatting('**')}
              className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Bold (**text**)"
            >
              <Bold className="w-4 h-4" />
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormatting('*')}
              className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Italic (*text*)"
            >
              <Italic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormatting('<u>', '</u>')}
              className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Underline (<u>text</u>)"
            >
              <Underline className="w-4 h-4" />
            </button>

            {/* Divider */}
            <div className="w-5 h-px bg-[var(--border-subtle)] my-0.5" />

            {/* Alignment */}
            <button
              type="button"
              onClick={() => setTextAlign('left')}
              className={`p-1.5 rounded-xl transition-colors ${
                textAlign === 'left'
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              title="Align Left"
            >
              <AlignLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setTextAlign('center')}
              className={`p-1.5 rounded-xl transition-colors ${
                textAlign === 'center'
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              title="Align Center"
            >
              <AlignCenter className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setTextAlign('right')}
              className={`p-1.5 rounded-xl transition-colors ${
                textAlign === 'right'
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              title="Align Right"
            >
              <AlignRight className="w-4 h-4" />
            </button>

            {/* Divider */}
            <div className="w-5 h-px bg-[var(--border-subtle)] my-0.5" />

            {/* Font Size Adjusters */}
            <button
              type="button"
              onClick={() => setFontSize((prev) => Math.min(prev + 1, 28))}
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Increase Font Size"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            <span className="text-[10px] font-mono text-[var(--text-secondary)]">
              {fontSize}
            </span>

            <button
              type="button"
              onClick={() => setFontSize((prev) => Math.max(prev - 1, 12))}
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Decrease Font Size"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </aside>
        )}

        {/* Canvas Scrollable Workspace - Clean padding avoiding forced vertical scroll */}
        <div
          ref={canvasScrollRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="flex-1 overflow-y-auto overflow-x-hidden pl-2 sm:pl-3 pr-7 sm:pr-8 py-1.5 sm:py-2"
        >
          <div
            ref={cardRef}
            className={`w-full rounded-2xl border shadow-keep transition-all duration-300 ${
              toolbarOpen ? 'pl-14 sm:pl-16' : 'pl-12 sm:pl-14'
            } pr-5 sm:pr-7 py-4 sm:py-5 min-h-full flex flex-col relative bg-[var(--bg-surface)] border-[var(--border-subtle)] min-w-0 overflow-hidden break-words`}
          >
            {/* Live Collaborator Pointers inside Card */}
            {remoteCollaborators.map((person, index) => {
              if (person.pointerX === undefined || person.pointerY === undefined) return null;
              if (person.pointerVisible === false) return null;
              if (person.updatedAt && Date.now() - person.updatedAt > 6_000) return null;

              const hue = (index * 67 + 210) % 360;
              const color = `hsl(${hue} 85% 45%)`;

              return (
                <div
                  key={`pointer_${person.sessionId}`}
                  className="absolute z-30 pointer-events-none transition-[left,top] duration-100 ease-out select-none"
                  style={{
                    left: `${person.pointerX}px`,
                    top: `${person.pointerY}px`,
                  }}
                >
                  <svg
                    className="w-3.5 h-3.5 drop-shadow -rotate-12 transform origin-top-left"
                    viewBox="0 0 24 24"
                    fill={color}
                    stroke="white"
                    strokeWidth="1.5"
                  >
                    <path d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87a.5.5 0 0 0 .35-.85L6.35 2.85a.5.5 0 0 0-.85.36z" />
                  </svg>
                  <div
                    className="mt-0.5 ml-2.5 px-1.5 py-0.5 rounded-full text-[9px] font-medium text-white shadow-xs max-w-[100px] truncate"
                    style={{ backgroundColor: color }}
                  >
                    <span className="truncate">{person.name}</span>
                  </div>
                </div>
              );
            })}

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
              className="w-full bg-transparent text-2xl sm:text-3xl font-bold tracking-tight focus:outline-none placeholder:opacity-40 break-words"
            />
            <textarea
              value={story.synopsis}
              rows={1}
              onChange={(e) => {
                onUpdateStoryMeta(story.title, e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.max(28, e.target.scrollHeight)}px`;
              }}
              placeholder="Add a brief logline or synopsis for co-writers..."
              className="w-full bg-transparent text-xs sm:text-sm text-[var(--text-secondary)] mt-1.5 pb-2 border-b border-[var(--border-subtle)]/70 focus:outline-none resize-none break-words whitespace-pre-wrap [overflow-wrap:anywhere]"
            />

            {/* Active Chapter Banner & Metadata */}
            <div className="py-1.5 flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] border-b border-[var(--border-subtle)]/70 mb-3">
              <span className="font-semibold text-amber-600 dark:text-amber-400 truncate max-w-[200px] sm:max-w-sm" title={activeChapter.title}>
                {activeChapter.title}
              </span>

              <div className="flex items-center gap-3 min-w-0">
                <span className="hidden sm:inline text-[11px] opacity-75 font-mono">
                  {chapterStats.words} {chapterStats.words === 1 ? 'word' : 'words'}
                  {chapterStats.knots > 0 ? ` · ${chapterStats.knots} ${chapterStats.knots === 1 ? 'scene' : 'scenes'}` : ''}
                </span>
                <span className="text-[11px] opacity-75 truncate max-w-[240px]">
                  Last edited by {story.lastEditedBy?.name || 'Writer'} •{' '}
                  {new Date(story.updatedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </div>

            {/* Writing Surface: Sheet View or Raw Textarea */}
            {viewMode === 'raw' ? (
              <div className="relative flex-1 flex flex-col min-h-[350px]">
                {/* Live Raw Carets inside Relative Container */}
                {Object.entries(remoteRawCaretPositions).map(([sessionId, position], index) => {
                  const person = remoteCollaborators.find((item) => item.sessionId === sessionId);
                  if (!person) return null;
                  const hue = (index * 67 + 210) % 360;
                  const color = `hsl(${hue} 85% 45%)`;
                  return (
                    <div
                      key={`raw_caret_${sessionId}`}
                      className="absolute z-20 pointer-events-none transition-all duration-75"
                      style={{ left: `${position.left}px`, top: `${position.top}px` }}
                    >
                      <div className="w-[2px] h-[1.35em] rounded-full" style={{ backgroundColor: color }} />
                      <div
                        className="absolute left-0 -top-4 px-1.5 py-0.5 rounded-t-sm rounded-br-sm text-[9px] font-semibold text-white whitespace-nowrap shadow-xs select-none max-w-[100px] truncate"
                        style={{ backgroundColor: color }}
                      >
                        {person.name}
                      </div>
                    </div>
                  );
                })}

                <textarea
                  ref={textareaRef}
                  value={activeChapter.content}
                  onChange={(e) => {
                    const newPos = e.target.selectionEnd;
                    const line = e.target.value.slice(0, newPos).split('\n').length - 1;
                    onCursorChange?.(newPos, line);
                    onEditingChange?.(true);
                    onUpdateChapterContent(e.target.value);
                  }}
                  onClick={(e) => {
                    const newPos = e.currentTarget.selectionEnd;
                    const line = e.currentTarget.value.slice(0, newPos).split('\n').length - 1;
                    onCursorChange?.(newPos, line);
                  }}
                  onBlur={() => onEditingChange?.(false)}
                  onSelect={handleSelect}
                  onMouseUp={handleSelect}
                  onKeyUp={handleEditorKeyUp}
                  placeholder="Begin writing your chapter here... Use === knot === and * [Choice] -> knot for interactive branches. Type @ to mention characters."
                  style={{
                    fontSize: `${fontSize}px`,
                    lineHeight: settings.lineHeight,
                    textAlign,
                  }}
                  className={`w-full flex-1 bg-transparent resize-none focus:outline-none mt-2 min-h-[350px] break-words whitespace-pre-wrap [overflow-wrap:anywhere] ${fontClass}`}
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
