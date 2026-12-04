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
  Undo2,
  Redo2,
  Search,
  Focus,
  Columns,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Scissors,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Columns2,
} from 'lucide-react';
import { FindReplaceBar } from './FindReplaceBar';
import { SceneOutlineRail } from './SceneOutlineRail';
import { parseInkChapter } from '../services/inkEngine';
import {
  toggleInlineFormat,
  parseChapterScenes,
  reorderScenesInText,
  splitSceneAtLine,
} from '../utils/formattingAndScenes';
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
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  chapters?: Chapter[];
  onSelectChapter?: (chapterId: string) => void;
  onUpdateChapterById?: (chapterId: string, content: string) => void;
  findOpen?: boolean;
  onOpenFind?: () => void;
  onCloseFind?: () => void;
  highlightedLineIdx?: number | null;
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
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  chapters = [],
  onSelectChapter,
  onUpdateChapterById,
  findOpen = false,
  onOpenFind,
  onCloseFind,
  highlightedLineIdx = null,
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

  // Zen Margins, Focus Spotlight, Breadcrumb Knot Picker, & Slash Menu
  const [zenWidth, setZenWidth] = useState<'58ch' | '68ch' | '85ch' | 'full'>(() => {
    try {
      const saved = localStorage.getItem('garlea_zen_width_v1');
      if (saved === '58ch' || saved === '68ch' || saved === '85ch' || saved === 'full') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'full';
  });
  const [focusSpotlight, setFocusSpotlight] = useState(false);
  const [typewriterMode, setTypewriterMode] = useState(false);
  const [knotDropdownOpen, setKnotDropdownOpen] = useState(false);
  const [localJumpLineIdx, setLocalJumpLineIdx] = useState<number | null>(null);
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');
  const [slashSelectedIdx, setSlashSelectedIdx] = useState(0);
  const [collapsedSceneNames, setCollapsedSceneNames] = useState<string[]>([]);
  const [isolatedSceneId, setIsolatedSceneId] = useState<string | null>(null);
  const [healthOpen, setHealthOpen] = useState(false);
  const [dragSceneIdx, setDragSceneIdx] = useState<number | null>(null);
  const [dropSceneIdx, setDropSceneIdx] = useState<number | null>(null);
  const [splitSceneView, setSplitSceneView] = useState(false);
  const [splitLeftSceneIdx, setSplitLeftSceneIdx] = useState(0);
  const [splitRightSceneIdx, setSplitRightSceneIdx] = useState(1);

  const chapterScenes = useMemo(
    () => parseChapterScenes(activeChapter.content),
    [activeChapter.content]
  );

  const toggleSceneCollapsed = (sceneName: string) => {
    setCollapsedSceneNames((prev) =>
      prev.includes(sceneName) ? prev.filter((n) => n !== sceneName) : [...prev, sceneName]
    );
  };

  const cycleZenWidth = () => {
    const order: Array<'full' | '85ch' | '68ch' | '58ch'> = ['full', '85ch', '68ch', '58ch'];
    const next = order[(order.indexOf(zenWidth) + 1) % order.length];
    setZenWidth(next);
    try {
      localStorage.setItem('garlea_zen_width_v1', next);
    } catch {
      // Ignore
    }
  };

  const SLASH_COMMANDS = useMemo(
    () => [
      { id: 'knot', label: 'New Ink Knot / Scene', hint: '=== new_knot ===', snippet: '=== new_knot ===\n' },
      { id: 'choice', label: 'Branching Choice', hint: '* [Choice] -> target', snippet: '* [Choice option] -> target_knot' },
      { id: 'divert', label: 'Divert to Knot', hint: '-> target_knot', snippet: '-> target_knot' },
      { id: 'end', label: 'End Branch', hint: '-> END', snippet: '-> END' },
      { id: 'thought', label: 'Internal Monologue', hint: '*thought*', snippet: '*Internal thought...*' },
      { id: 'break', label: 'Scene Break', hint: '* * *', snippet: '* * *' },
      { id: 'split', label: 'Split Scene Here', hint: '=== scene ===', snippet: '__SPLIT_SCENE__' },
      { id: 'note', label: 'Writer Comment', hint: '// TODO:', snippet: '// TODO: ' },
    ],
    []
  );

  const filteredSlashCommands = useMemo(() => {
    const q = slashFilter.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) => cmd.label.toLowerCase().includes(q) || cmd.id.toLowerCase().includes(q)
    );
  }, [SLASH_COMMANDS, slashFilter]);

  const inkAnalysis = useMemo(() => {
    const parsed = parseInkChapter(activeChapter.content);
    const knotLineMap: Record<string, number> = {};
    const incomingCountMap: Record<string, number> = {};
    const knotWordCountMap: Record<string, number> = {};
    const rawLines = activeChapter.content.split('\n');

    rawLines.forEach((raw, idx) => {
      const m = raw.trim().match(/^={2,}\s*(.+?)\s*=*$/);
      if (m && m[1].trim().length > 0 && !/^=+$/.test(m[1].trim()) && knotLineMap[m[1].trim()] === undefined) {
        knotLineMap[m[1].trim()] = idx;
      }
    });

    Object.entries(parsed.nodes).forEach(([name, node]) => {
      knotWordCountMap[name] = node.paragraphs
        .join(' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      node.choices.forEach((choice) => {
        incomingCountMap[choice.target] = (incomingCountMap[choice.target] || 0) + 1;
      });
    });

    const knotList = Object.entries(knotLineMap)
      .sort((a, b) => a[1] - b[1])
      .map(([name, lineIdx]) => ({
        name,
        lineIdx,
        wordCount: knotWordCountMap[name] || 0,
        incoming: incomingCountMap[name] || 0,
      }));

    const brokenLinks: Array<{ fromKnot: string; target: string; lineIdx: number }> = [];
    rawLines.forEach((raw, idx) => {
      const m = raw.trim().match(/->\s*([a-zA-Z0-9_-]+)$/);
      if (m) {
        const target = m[1];
        if (target.toUpperCase() !== 'END' && knotLineMap[target] === undefined) {
          brokenLinks.push({ fromKnot: `Line ${idx + 1}`, target, lineIdx: idx });
        }
      }
    });

    const orphanKnots = knotList.filter(
      (k) => k.name !== parsed.startNode && k.incoming === 0
    );

    return { parsed, knotLineMap, incomingCountMap, knotWordCountMap, knotList, brokenLinks, orphanKnots };
  }, [activeChapter.content]);

  const jumpToLocalLine = (lineIdx: number) => {
    setLocalJumpLineIdx(lineIdx);
    const el = cardRef.current?.querySelector(`[data-line-idx="${lineIdx}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(() => {
      setLocalJumpLineIdx((curr) => (curr === lineIdx ? null : curr));
    }, 2200);
  };

  useEffect(() => {
    if (settings.fontSize) {
      setFontSize(settings.fontSize);
    }
  }, [settings.fontSize]);

  useEffect(() => {
    if (highlightedLineIdx === null || highlightedLineIdx === undefined) return;
    const el = cardRef.current?.querySelector(`[data-line-idx="${highlightedLineIdx}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedLineIdx]);

  // Keep active Sheet View line input in sync when Ctrl+Z / Ctrl+Shift+Z or remote Yjs updates change activeChapter.content
  useEffect(() => {
    if (editingLineIdx === null) return;
    const latestLine = activeChapter.content.split('\n')[editingLineIdx];
    if (latestLine !== undefined && latestLine !== editingLineContent) {
      setEditingLineContent(latestLine);
    }
  }, [activeChapter.content]);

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
      const result = toggleInlineFormat(
        activeChapter.content,
        textarea.selectionStart,
        textarea.selectionEnd,
        prefix,
        suffix
      );
      if (result.text !== activeChapter.content) {
        onUpdateChapterContent(result.text);
      }
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
      }, 10);
      return;
    }

    if (editingLineIdx !== null && blockInputRef.current) {
      const input = blockInputRef.current;
      const result = toggleInlineFormat(
        editingLineContent,
        input.selectionStart,
        input.selectionEnd,
        prefix,
        suffix
      );
      if (result.text !== editingLineContent) {
        handleEditingLineChange(editingLineIdx, result.text);
      }
      setTimeout(() => {
        input.focus();
        input.setSelectionRange(result.selectionStart, result.selectionEnd);
      }, 10);
      return;
    }

    if (selectionRange) {
      const result = toggleInlineFormat(
        activeChapter.content,
        selectionRange.start,
        selectionRange.end,
        prefix,
        suffix
      );
      if (result.text !== activeChapter.content) {
        onUpdateChapterContent(result.text);
      }
      setSelectedText('');
      setSelectionRange(null);
      setCommentPosition(null);
      return;
    }

    onToast?.('Select text or click a line to edit first, then apply formatting.', 'info');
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
    if (typewriterMode && blockInputRef.current && canvasScrollRef.current) {
      const container = canvasScrollRef.current;
      const inputRect = blockInputRef.current.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const targetOffset = containerRect.height * 0.45;
      const delta = inputRect.top - containerRect.top - targetOffset;
      if (Math.abs(delta) > 12) {
        container.scrollBy({ top: delta, behavior: 'smooth' });
      }
    }
  };

  const handleInsertLineAt = (targetIdx: number) => {
    const updated = [...lines];
    updated.splice(targetIdx, 0, '');
    onUpdateChapterContent(updated.join('\n'));
    setEditingLineIdx(targetIdx);
    setEditingLineContent('');
    setAtMentionActive(false);
  };

  const applySlashCommand = (idx: number, snippet: string) => {
    if (snippet === '__SPLIT_SCENE__') {
      const updated = splitSceneAtLine(activeChapter.content, idx);
      onUpdateChapterContent(updated);
      setEditingLineIdx(null);
      setSlashMenuOpen(false);
      setSlashFilter('');
      onToast?.('Split into a new scene', 'success');
      return;
    }
    handleEditingLineChange(idx, snippet);
    setSlashMenuOpen(false);
    setSlashFilter('');
  };

  const handleBlockKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    idx: number
  ) => {
    // Ctrl/Cmd + B / I / U smart formatting toggle
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const key = e.key.toLowerCase();
      if (key === 'b' || key === 'i' || key === 'u') {
        e.preventDefault();
        const textarea = e.currentTarget;
        const openMarker = key === 'b' ? '**' : key === 'i' ? '*' : '<u>';
        const closeMarker = key === 'u' ? '</u>' : openMarker;
        const result = toggleInlineFormat(
          editingLineContent,
          textarea.selectionStart,
          textarea.selectionEnd,
          openMarker,
          closeMarker
        );
        if (result.text !== editingLineContent) {
          handleEditingLineChange(idx, result.text);
          window.requestAnimationFrame(() => {
            blockInputRef.current?.setSelectionRange(result.selectionStart, result.selectionEnd);
          });
        }
        return;
      }
    }

    // Ctrl+Shift+Enter -> New Scene Below
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Enter') {
      e.preventDefault();
      const sceneName = `scene_${Date.now().toString().slice(-4)}`;
      const updated = [...lines];
      updated[idx] = editingLineContent;
      updated.splice(idx + 1, 0, '', `=== ${sceneName} ===`, '');
      onUpdateChapterContent(updated.join('\n'));
      setEditingLineIdx(idx + 2);
      setEditingLineContent('');
      setSlashMenuOpen(false);
      onToast?.(`Created === ${sceneName} ===`, 'info');
      return;
    }

    if (slashMenuOpen && filteredSlashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashSelectedIdx((prev) => (prev + 1) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashSelectedIdx((prev) => (prev - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const chosen = filteredSlashCommands[slashSelectedIdx] || filteredSlashCommands[0];
        if (chosen) {
          applySlashCommand(idx, chosen.snippet);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenuOpen(false);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const updated = [...lines];
      updated[idx] = editingLineContent;
      updated.splice(idx + 1, 0, '');
      onUpdateChapterContent(updated.join('\n'));
      setEditingLineIdx(idx + 1);
      setEditingLineContent('');
      setAtMentionActive(false);
      setSlashMenuOpen(false);
    } else if (e.key === 'Backspace' && editingLineContent === '' && lines.length > 1) {
      e.preventDefault();
      const updated = [...lines];
      updated.splice(idx, 1);
      onUpdateChapterContent(updated.join('\n'));
      const prevIdx = Math.max(0, idx - 1);
      setEditingLineIdx(prevIdx);
      setEditingLineContent(updated[prevIdx] || '');
      setAtMentionActive(false);
      setSlashMenuOpen(false);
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

    const slashMatch = textarea.value.match(/^\/([a-zA-Z0-9_-]*)$/);
    if (slashMatch) {
      setSlashMenuOpen(true);
      setSlashFilter(slashMatch[1]);
      setSlashSelectedIdx(0);
    } else {
      setSlashMenuOpen(false);
      setSlashFilter('');
    }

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

    const activeIsolatedScene = isolatedSceneId
      ? chapterScenes.find((s) => s.id === isolatedSceneId) || null
      : null;

    const renderLineBlock = (line: string, idx: number, skipSceneFilter = false) => {
      const owningScene = chapterScenes.find(
        (s) => idx >= s.startLineIdx && idx <= s.endLineIdx
      );
      if (!skipSceneFilter && activeIsolatedScene && owningScene && owningScene.id !== activeIsolatedScene.id) {
        return null;
      }

      const trimmed = line.trim();
      const knotHeaderMatch = trimmed.match(/^={2,}\s*(.+?)\s*=*$/);
      const isKnot = Boolean(
        knotHeaderMatch &&
          knotHeaderMatch[1].trim().length > 0 &&
          !/^=+$/.test(knotHeaderMatch[1].trim())
      );
      const nextTrimmed = (lines[idx + 1] || '').trim();
      const nextIsKnot = Boolean(
        nextTrimmed.match(/^={2,}\s*(.+?)\s*=*$/) && !/^=+$/.test(nextTrimmed)
      );
      const prevTrimmed = idx > 0 ? (lines[idx - 1] || '').trim() : '';
      const prevIsKnot = Boolean(
        prevTrimmed.match(/^={2,}\s*(.+?)\s*=*$/) && !/^=+$/.test(prevTrimmed)
      );
      const isInlinePairedKnot = isKnot && (nextIsKnot || prevIsKnot);
      const isSceneBreak = /^\*\s*\*\s*\*$/.test(trimmed);

      if (!skipSceneFilter && !isKnot && owningScene && collapsedSceneNames.includes(owningScene.name)) {
        return null;
      }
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

                  {/* Slash Command Menu (/) inside Sheet View line */}
                  {slashMenuOpen && filteredSlashCommands.length > 0 && (
                    <div className="absolute left-0 top-full mt-1 w-64 py-1.5 rounded-2xl bg-white/95 dark:bg-[#28292d]/95 garlea-glass border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in overflow-hidden">
                      <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
                        Insert Ink Block
                      </div>
                      {filteredSlashCommands.map((cmd, cIdx) => (
                        <button
                          key={cmd.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applySlashCommand(idx, cmd.snippet);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                            cIdx === slashSelectedIdx
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold'
                              : 'hover:bg-black/5 dark:hover:bg-white/10'
                          }`}
                        >
                          <span>{cmd.label}</span>
                          <code className="text-[10px] font-mono opacity-60">{cmd.hint}</code>
                        </button>
                      ))}
                    </div>
                  )}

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
                  data-line-idx={idx}
                  className={`relative group/line rounded-lg hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-all cursor-text ${
                    isInlinePairedKnot
                      ? 'inline-block align-middle mr-1.5 px-0.5 py-0.5 leading-none'
                      : isSyntaxLine
                      ? 'px-2 -mx-2 py-0.5 leading-none'
                      : 'px-2 -mx-2 py-0.5 min-h-[1.5em]'
                  } ${
                    highlightedLineIdx === idx || localJumpLineIdx === idx
                      ? 'ring-2 ring-amber-500/60 bg-amber-500/10'
                      : ''
                  } ${
                    focusSpotlight && editingLineIdx !== null && editingLineIdx !== idx
                      ? 'opacity-35'
                      : 'opacity-100'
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
                  ) : isSceneBreak ? (
                    <div className="py-3 flex items-center justify-center gap-3 select-none opacity-60">
                      <span className="h-px w-10 bg-current opacity-30" />
                      <span className="text-xs tracking-[0.45em] font-serif">* * *</span>
                      <span className="h-px w-10 bg-current opacity-30" />
                    </div>
                  ) : isKnot ? (() => {
                    const knotName = trimmed.replace(/^=+\s*/, '').replace(/\s*=+$/, '');
                    const incoming = inkAnalysis.incomingCountMap[knotName] || 0;
                    const words = inkAnalysis.knotWordCountMap[knotName] || 0;
                    const isCollapsed = collapsedSceneNames.includes(knotName);
                    const sceneIndex = chapterScenes.findIndex(
                      (s) => s.name === knotName && s.startLineIdx === idx
                    );
                    const sceneObj = sceneIndex !== -1 ? chapterScenes[sceneIndex] : undefined;
                    const isIsolated = Boolean(sceneObj && isolatedSceneId === sceneObj.id);
                    const isDropTarget =
                      dropSceneIdx === sceneIndex &&
                      dragSceneIdx !== null &&
                      dragSceneIdx !== sceneIndex;
                    return (
                      <div
                        draggable={sceneIndex !== -1 && chapterScenes.length > 1}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragSceneIdx(sceneIndex);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (sceneIndex !== -1 && dropSceneIdx !== sceneIndex) {
                            setDropSceneIdx(sceneIndex);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (
                            dragSceneIdx !== null &&
                            sceneIndex !== -1 &&
                            dragSceneIdx !== sceneIndex
                          ) {
                            const reordered = reorderScenesInText(
                              activeChapter.content,
                              dragSceneIdx,
                              sceneIndex
                            );
                            if (reordered !== activeChapter.content) {
                              onUpdateChapterContent(reordered);
                              onToast?.(`Moved "${knotName}"`, 'info');
                            }
                          }
                          setDragSceneIdx(null);
                          setDropSceneIdx(null);
                        }}
                        onDragEnd={() => {
                          setDragSceneIdx(null);
                          setDropSceneIdx(null);
                        }}
                        className={`group/scene my-0.5 inline-flex max-w-full flex-wrap items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] leading-tight font-medium transition-all break-words [overflow-wrap:anywhere] ${
                          isDropTarget
                            ? 'ring-2 ring-amber-500 bg-amber-500/25 border-amber-500 text-amber-900 dark:text-white'
                            : 'bg-amber-500/[0.08] border-amber-500/20 text-amber-800 dark:text-amber-300 hover:bg-amber-500/15'
                        } ${chapterScenes.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
                      >
                        {chapterScenes.length > 1 && (
                          <GripVertical className="w-2.5 h-2.5 opacity-40 group-hover/scene:opacity-90 flex-shrink-0" />
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSceneCollapsed(knotName);
                          }}
                          className="p-0.2 rounded hover:bg-amber-500/20 transition-colors"
                          title={isCollapsed ? 'Expand Scene' : 'Collapse Scene'}
                          aria-label={isCollapsed ? 'Expand Scene' : 'Collapse Scene'}
                        >
                          {isCollapsed ? (
                            <ChevronRight className="w-2.5 h-2.5 text-amber-500" />
                          ) : (
                            <ChevronDown className="w-2.5 h-2.5 text-amber-500" />
                          )}
                        </button>
                        <GitBranch className="w-2.5 h-2.5 text-amber-500/80 flex-shrink-0" />
                        <span className="break-words [overflow-wrap:anywhere]">{knotName}</span>
                        {incoming > 0 && (
                          <span className="px-1 rounded bg-amber-500/15 text-[9px] font-mono">
                            ←{incoming}
                          </span>
                        )}
                        <span className="text-[9px] font-mono opacity-60">{words}w</span>
                        {isCollapsed && sceneObj && (
                          <span className="text-[9px] opacity-55 italic">
                            ({sceneObj.choiceCount}c)
                          </span>
                        )}
                        {sceneObj && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsolatedSceneId((curr) => (curr === sceneObj.id ? null : sceneObj.id));
                            }}
                            className={`inline-flex items-center gap-0.5 px-1 rounded text-[9px] transition-all ${
                              isIsolated
                                ? 'bg-amber-500 text-white'
                                : 'opacity-0 group-hover/scene:opacity-100 hover:bg-amber-500/20'
                            }`}
                            title={isIsolated ? 'Exit Single-Scene Focus' : 'Focus Only This Scene'}
                          >
                            <Focus className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })() : isChoice ? (() => {
                    const targetMatch = trimmed.match(/->\s*([a-zA-Z0-9_-]+)$/);
                    const target = targetMatch?.[1];
                    const isEnd = target?.toUpperCase() === 'END';
                    const targetLine = target ? inkAnalysis.knotLineMap[target] : undefined;
                    const isValid = isEnd || targetLine !== undefined;
                    return (
                      <div className="ml-1.5 sm:ml-2 my-0.5 inline-flex max-w-[calc(100%-0.5rem)] flex-wrap items-center gap-1.5 px-2 py-1 rounded-xl bg-sky-500/[0.08] border border-sky-500/20 text-sky-800 dark:text-sky-300 text-[11px] leading-tight font-medium transition-all hover:bg-sky-500/15 break-words [overflow-wrap:anywhere]">
                        <CornerDownRight className="w-3 h-3 text-sky-500 flex-shrink-0" />
                        <span className="break-words [overflow-wrap:anywhere]">{trimmed.replace(/->\s*[a-zA-Z0-9_-]+$/, '').trim()}</span>
                        {target && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (targetLine !== undefined) jumpToLocalLine(targetLine);
                            }}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md font-mono text-[10px] transition-colors ${
                              isEnd
                                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                : isValid
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 cursor-pointer'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            }`}
                            title={
                              isEnd
                                ? 'Ends branch'
                                : isValid
                                ? `Jump to ${target}`
                                : `Missing knot "${target}"`
                            }
                          >
                            {!isValid && <AlertTriangle className="w-2.5 h-2.5" />}
                            <span>→ {target}</span>
                          </button>
                        )}
                      </div>
                    );
                  })() : isDivert ? (() => {
                    const targetMatch = trimmed.match(/^->\s*([a-zA-Z0-9_-]+)$/);
                    const target = targetMatch?.[1];
                    const isEnd = target?.toUpperCase() === 'END';
                    const targetLine = target ? inkAnalysis.knotLineMap[target] : undefined;
                    const isValid = isEnd || targetLine !== undefined;
                    return (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (targetLine !== undefined) jumpToLocalLine(targetLine);
                        }}
                        className={`ml-1.5 sm:ml-2 my-0.5 inline-flex max-w-full flex-wrap items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] leading-tight font-mono transition-colors break-all ${
                          isEnd
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : isValid
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 cursor-pointer'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        }`}
                        title={
                          isEnd
                            ? 'Ends branch'
                            : isValid
                            ? `Jump to ${target}`
                            : `Missing knot "${target}"`
                        }
                      >
                        {!isValid && <AlertTriangle className="w-2.5 h-2.5" />}
                        <span>{trimmed}</span>
                      </button>
                    );
                  })() : (
                    <p className="leading-relaxed break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {renderFormattedText(line, idx, lines.slice(0, idx).reduce((sum, item) => sum + item.length + 1, 0))}
                    </p>
                  )}
                </div>
              )}
            </React.Fragment>
      );
    };

    if (splitSceneView && chapterScenes.length >= 2) {
      const leftScene = chapterScenes[Math.min(splitLeftSceneIdx, chapterScenes.length - 1)];
      const rightScene = chapterScenes[Math.min(splitRightSceneIdx, chapterScenes.length - 1)];
      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {[
            { scene: leftScene, selectedIdx: Math.min(splitLeftSceneIdx, chapterScenes.length - 1), onChange: setSplitLeftSceneIdx },
            { scene: rightScene, selectedIdx: Math.min(splitRightSceneIdx, chapterScenes.length - 1), onChange: setSplitRightSceneIdx },
          ].map((pane, pIdx) => (
            <div
              key={pIdx}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragSceneIdx !== null) {
                  pane.onChange(dragSceneIdx);
                  setDragSceneIdx(null);
                  setDropSceneIdx(null);
                }
              }}
              className="rounded-2xl border border-[var(--border-subtle)] bg-black/[0.015] dark:bg-white/[0.015] p-3.5 space-y-2 min-w-0 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]/70">
                <select
                  value={pane.selectedIdx}
                  onChange={(e) => pane.onChange(Number(e.target.value))}
                  className="bg-transparent text-xs font-semibold text-amber-600 dark:text-amber-400 focus:outline-none truncate max-w-full cursor-pointer"
                >
                  {chapterScenes.map((s, sIdx) => (
                    <option key={s.id} value={sIdx} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      {s.title} ({s.wordCount}w)
                    </option>
                  ))}
                </select>
                <span className="text-[10px] font-mono text-[var(--text-secondary)] flex-shrink-0">
                  {pane.scene.choiceCount}c
                </span>
              </div>
              <div className="space-y-0.5">
                {lines
                  .slice(pane.scene.startLineIdx, pane.scene.endLineIdx + 1)
                  .map((line, offset) => renderLineBlock(line, pane.scene.startLineIdx + offset, true))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="space-y-0.5">
        {dragSceneIdx !== null && chapterScenes.length >= 2 && (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const otherIdx = dragSceneIdx === 0 ? 1 : 0;
              setSplitLeftSceneIdx(otherIdx);
              setSplitRightSceneIdx(dragSceneIdx);
              setSplitSceneView(true);
              setDragSceneIdx(null);
              setDropSceneIdx(null);
              onToast?.('Opened scenes side-by-side', 'info');
            }}
            className="mb-2 px-3 py-1.5 rounded-xl border border-dashed border-amber-500/60 bg-amber-500/10 text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-1.5 animate-fade-in"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Drop here to place scenes side-by-side (2-Col)</span>
          </div>
        )}
        {lines.map((line, idx) => renderLineBlock(line, idx))}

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

            {/* Undo / Redo / Find */}
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            )}
            {onOpenFind && (
              <button
                type="button"
                onClick={onOpenFind}
                className={`p-1.5 rounded-xl transition-colors ${
                  findOpen
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
                }`}
                title="Find & Replace (Ctrl+F)"
                aria-label="Find and Replace"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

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
          {findOpen && onCloseFind && onSelectChapter && onUpdateChapterById && (
            <FindReplaceBar
              isOpen={findOpen}
              onClose={onCloseFind}
              chapters={chapters.length > 0 ? chapters : story.chapters}
              activeChapterId={activeChapter.id}
              onSelectChapter={onSelectChapter}
              onUpdateChapterById={onUpdateChapterById}
              onHighlightMatch={(_chId, start, end) => {
                if (viewMode === 'raw' && textareaRef.current) {
                  textareaRef.current.focus();
                  textareaRef.current.setSelectionRange(start, end);
                }
              }}
              onToast={onToast}
            />
          )}
          <div
            ref={cardRef}
            style={{
              maxWidth: zenWidth === 'full' ? '100%' : zenWidth,
            }}
            className={`w-full mx-auto rounded-2xl border shadow-keep transition-all duration-300 ${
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

            {/* Floating Selection Pill when text is highlighted */}
            {selectedText && commentPosition && (
              <div
                className="fixed z-50 flex items-center gap-1 p-1 rounded-full bg-[#202124]/95 garlea-glass border border-white/10 text-white shadow-xl animate-fade-in"
                style={{ left: commentPosition.x, top: commentPosition.y }}
              >
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onOpenSuggestions(selectedText, selectedLineIdx ?? undefined, selectionRange?.start, selectionRange?.end);
                    setSelectedText('');
                    setCommentPosition(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full hover:bg-white/15 text-xs font-semibold transition-colors cursor-pointer"
                  title="Comment on selection"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 text-amber-400" />
                  <span>Comment</span>
                </button>
                <div className="w-px h-4 bg-white/15" />
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (selectionRange) {
                      const result = toggleInlineFormat(
                        activeChapter.content,
                        selectionRange.start,
                        selectionRange.end,
                        '**'
                      );
                      if (result.text !== activeChapter.content) {
                        onUpdateChapterContent(result.text);
                      }
                    }
                    setSelectedText('');
                    setCommentPosition(null);
                  }}
                  className="p-1.5 rounded-full hover:bg-white/15 transition-colors"
                  title="Toggle Bold"
                >
                  <Bold className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (selectionRange) {
                      const result = toggleInlineFormat(
                        activeChapter.content,
                        selectionRange.start,
                        selectionRange.end,
                        '*'
                      );
                      if (result.text !== activeChapter.content) {
                        onUpdateChapterContent(result.text);
                      }
                    }
                    setSelectedText('');
                    setCommentPosition(null);
                  }}
                  className="p-1.5 rounded-full hover:bg-white/15 transition-colors"
                  title="Toggle Italic"
                >
                  <Italic className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (selectionRange) {
                      const knotSlug = `knot_${Date.now().toString().slice(-4)}`;
                      const before = activeChapter.content.slice(0, selectionRange.start);
                      const sel = activeChapter.content.slice(selectionRange.start, selectionRange.end);
                      const after = activeChapter.content.slice(selectionRange.end);
                      const updated = `${before}-> ${knotSlug}${after}\n\n=== ${knotSlug} ===\n${sel}`;
                      onUpdateChapterContent(updated);
                      onToast?.(`Extracted selection to === ${knotSlug} ===`, 'success');
                    }
                    setSelectedText('');
                    setCommentPosition(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-white/15 text-[11px] font-semibold text-emerald-300 transition-colors"
                  title="Extract selection into a new Ink knot"
                >
                  <GitBranch className="w-3 h-3" />
                  <span>Extract Knot</span>
                </button>
              </div>
            )}

            {/* Breadcrumb Navigation Bar & Zen Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-subtle)]/70 text-[11px] text-[var(--text-secondary)]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate max-w-[140px] font-medium">{story.title || 'Untitled'}</span>
                <span className="opacity-40">›</span>
                <span className="truncate max-w-[140px]">{activeChapter.title}</span>
                {inkAnalysis.knotList.length > 0 && (
                  <>
                    <span className="opacity-40">›</span>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setKnotDropdownOpen((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold hover:bg-amber-500/20 transition-colors"
                      >
                        <GitBranch className="w-3 h-3" />
                        <span>{inkAnalysis.knotList.length} knots</span>
                        <ChevronDown className="w-3 h-3 opacity-70" />
                      </button>
                      {knotDropdownOpen && (
                        <div className="absolute left-0 top-full mt-1 w-56 py-1 rounded-xl bg-white/95 dark:bg-[#28292d]/95 garlea-glass border border-gray-200 dark:border-gray-700 shadow-xl z-40 max-h-56 overflow-y-auto animate-scale-in">
                          {inkAnalysis.knotList.map((k) => (
                            <button
                              key={k.name}
                              type="button"
                              onClick={() => {
                                jumpToLocalLine(k.lineIdx);
                                setKnotDropdownOpen(false);
                              }}
                              className="w-full text-left px-3 py-1.5 text-xs hover:bg-amber-500/10 flex items-center justify-between gap-2"
                            >
                              <span className="font-mono truncate">{k.name}</span>
                              <span className="text-[10px] opacity-60">{k.wordCount}w</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {/* Story Health Linter Pill */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setHealthOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                      inkAnalysis.brokenLinks.length > 0
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : inkAnalysis.orphanKnots.length > 0
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                    title="Inspect broken diverts & orphan knots"
                  >
                    <span>
                      {inkAnalysis.brokenLinks.length === 0 && inkAnalysis.orphanKnots.length === 0
                        ? '✓ Healthy'
                        : `${inkAnalysis.brokenLinks.length} broken · ${inkAnalysis.orphanKnots.length} orphan`}
                    </span>
                  </button>
                  {healthOpen && (
                    <div className="absolute right-0 top-full mt-1 w-64 p-3 rounded-2xl bg-white/95 dark:bg-[#28292d]/95 garlea-glass border border-gray-200 dark:border-gray-700 shadow-xl z-40 space-y-2 animate-scale-in">
                      <div className="text-[11px] font-bold">Chapter Ink Health</div>
                      {inkAnalysis.brokenLinks.length === 0 && inkAnalysis.orphanKnots.length === 0 ? (
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                          All diverts resolve cleanly and every scene is reachable.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto">
                          {inkAnalysis.brokenLinks.map((b, i) => (
                            <button
                              key={`brk_${i}`}
                              type="button"
                              onClick={() => {
                                jumpToLocalLine(b.lineIdx);
                                setHealthOpen(false);
                              }}
                              className="w-full text-left px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-[10px] font-mono"
                            >
                              {b.fromKnot}: missing → {b.target}
                            </button>
                          ))}
                          {inkAnalysis.orphanKnots.map((o) => (
                            <button
                              key={`orp_${o.name}`}
                              type="button"
                              onClick={() => {
                                jumpToLocalLine(o.lineIdx);
                                setHealthOpen(false);
                              }}
                              className="w-full text-left px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-mono"
                            >
                              Orphan knot: === {o.name} ===
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {chapterScenes.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setSplitSceneView((prev) => !prev)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                      splitSceneView
                        ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                    }`}
                    title="View & edit two scenes side-by-side"
                  >
                    <Columns2 className="w-3 h-3" />
                    <span>2-Col</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={cycleZenWidth}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-[10px] font-mono transition-colors"
                  title="Cycle Zen Page Width (Full / 85ch / 68ch / 58ch)"
                >
                  <Columns className="w-3 h-3" />
                  <span>{zenWidth}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTypewriterMode((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                    typewriterMode
                      ? 'bg-sky-500/20 text-sky-700 dark:text-sky-300'
                      : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                  }`}
                  title="Toggle Typewriter Scrolling (locks active line at 45% height)"
                >
                  <span>Typewriter</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFocusSpotlight((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                    focusSpotlight
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                  }`}
                  title="Toggle Active-Block Spotlight (dims non-active lines)"
                >
                  <Focus className="w-3 h-3" />
                  <span>Spotlight</span>
                </button>
              </div>
            </div>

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
                {isolatedSceneId && chapterScenes.length > 1 && (() => {
                  const currIdx = chapterScenes.findIndex((s) => s.id === isolatedSceneId);
                  if (currIdx === -1) return null;
                  const prevScene = currIdx > 0 ? chapterScenes[currIdx - 1] : null;
                  const nextScene = currIdx < chapterScenes.length - 1 ? chapterScenes[currIdx + 1] : null;
                  return (
                    <div className="mt-8 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        disabled={!prevScene}
                        onClick={() => prevScene && setIsolatedSceneId(prevScene.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{prevScene ? prevScene.title : 'First Scene'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsolatedSceneId(null)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold hover:bg-amber-500/25 transition-colors"
                      >
                        Show All Scenes ({chapterScenes.length})
                      </button>
                      <button
                        type="button"
                        disabled={!nextScene}
                        onClick={() => nextScene && setIsolatedSceneId(nextScene.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
                      >
                        <span>{nextScene ? nextScene.title : 'Last Scene'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>

        {/* Right-Hand Scene Outline & Drag-to-Reorder Rail */}
        <SceneOutlineRail
          scenes={chapterScenes}
          activeSceneId={
            editingLineIdx !== null
              ? chapterScenes.find(
                  (s) => editingLineIdx >= s.startLineIdx && editingLineIdx <= s.endLineIdx
                )?.id
              : chapterScenes[0]?.id
          }
          isolatedSceneId={isolatedSceneId}
          onJumpToScene={(scene) => {
            if (isolatedSceneId) setIsolatedSceneId(scene.id);
            jumpToLocalLine(scene.startLineIdx);
          }}
          onToggleIsolateScene={(sceneId) =>
            setIsolatedSceneId((curr) => (curr === sceneId ? null : sceneId))
          }
          onReorderScenes={(fromIdx, toIdx) => {
            const reordered = reorderScenesInText(activeChapter.content, fromIdx, toIdx);
            if (reordered !== activeChapter.content) {
              onUpdateChapterContent(reordered);
              onToast?.('Reordered scenes', 'info');
            }
          }}
        />
      </div>
    </div>
  );
};
