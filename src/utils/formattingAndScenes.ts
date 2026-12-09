export interface FormatToggleResult {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

/**
 * Returns true if the line at the given cursor is Ink structural syntax
 * (knot header `=== ... ===` or divert `-> ...`) that should not be wrapped in markdown.
 */
export function isProtectedInkSyntaxLine(line: string): boolean {
  const trimmed = line.trim();
  return /^={2,}\s*[^=].*?$/.test(trimmed) || /^->\s*[a-zA-Z0-9_-]+$/.test(trimmed);
}

/**
 * Smartly toggles inline formatting (`**`, `*`, `<u>...</u>`) around a selection.
 * - If selection is already wrapped in the marker, unwraps it.
 * - If selection is empty, inserts `openMarker + closeMarker` and places cursor in the middle.
 * - If the current line is a knot header or divert, returns the text unchanged.
 */
export function toggleInlineFormat(
  text: string,
  selectionStart: number,
  selectionEnd: number,
  openMarker: string,
  closeMarker: string = openMarker
): FormatToggleResult {
  const lineStart = text.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1;
  const rawLineEnd = text.indexOf('\n', selectionStart);
  const lineEnd = rawLineEnd === -1 ? text.length : rawLineEnd;
  const currentLine = text.slice(lineStart, lineEnd);

  if (isProtectedInkSyntaxLine(currentLine)) {
    return { text, selectionStart, selectionEnd };
  }

  const openLen = openMarker.length;
  const closeLen = closeMarker.length;
  const selected = text.slice(selectionStart, selectionEnd);

  // Case 1: Selection itself includes the markers
  if (
    selected.length >= openLen + closeLen &&
    selected.startsWith(openMarker) &&
    selected.endsWith(closeMarker)
  ) {
    const inner = selected.slice(openLen, selected.length - closeLen);
    const updated = text.slice(0, selectionStart) + inner + text.slice(selectionEnd);
    return {
      text: updated,
      selectionStart,
      selectionEnd: selectionStart + inner.length,
    };
  }

  // Case 2: Markers sit immediately outside the selection
  const beforeSlice = text.slice(Math.max(0, selectionStart - openLen), selectionStart);
  const afterSlice = text.slice(selectionEnd, selectionEnd + closeLen);
  const isDoubleStarCollision =
    openMarker === '*' &&
    text.slice(Math.max(0, selectionStart - 2), selectionStart) === '**' &&
    text.slice(Math.max(0, selectionStart - 3), selectionStart) !== '***' &&
    text.slice(selectionEnd, selectionEnd + 2) === '**' &&
    text.slice(selectionEnd, selectionEnd + 3) !== '***';

  if (beforeSlice === openMarker && afterSlice === closeMarker && !isDoubleStarCollision) {
    const updated =
      text.slice(0, selectionStart - openLen) +
      selected +
      text.slice(selectionEnd + closeLen);
    return {
      text: updated,
      selectionStart: selectionStart - openLen,
      selectionEnd: selectionEnd - openLen,
    };
  }

  // Case 3: Empty selection -> insert marker pair and place caret in the middle
  if (selectionStart === selectionEnd) {
    const updated =
      text.slice(0, selectionStart) +
      openMarker +
      closeMarker +
      text.slice(selectionEnd);
    const caret = selectionStart + openLen;
    return {
      text: updated,
      selectionStart: caret,
      selectionEnd: caret,
    };
  }

  // Case 4: Wrap selection
  const updated =
    text.slice(0, selectionStart) +
    openMarker +
    selected +
    closeMarker +
    text.slice(selectionEnd);
  return {
    text: updated,
    selectionStart: selectionStart + openLen,
    selectionEnd: selectionEnd + openLen,
  };
}

export interface ChapterSceneBlock {
  id: string;
  name: string;
  title: string;
  startLineIdx: number;
  endLineIdx: number; // inclusive
  rawText: string;
  wordCount: number;
  choiceCount: number;
  hasHeader: boolean;
}

/**
 * Slices a chapter's raw text into ordered Scene Blocks delimited by `=== scene_name ===`.
 * Compatible with `parseInkChapter` in `inkEngine.ts`.
 */
export function parseChapterScenes(rawText: string): ChapterSceneBlock[] {
  const lines = rawText.split('\n');
  const scenes: ChapterSceneBlock[] = [];
  let currentStart = 0;
  let currentName = 'opening_scene';
  let hasHeader = false;

  const pushScene = (start: number, end: number, name: string, headerFlag: boolean) => {
    const slice = lines.slice(start, end + 1);
    const bodyLines = headerFlag ? slice.slice(1) : slice;
    const bodyText = bodyLines.join('\n');
    const wordCount = bodyText.trim().split(/\s+/).filter(Boolean).length;
    const choiceCount = bodyLines.filter((l) => /^[*+]\s*/.test(l.trim())).length;

    scenes.push({
      id: `${name}_${start}`,
      name,
      title: name.replace(/_/g, ' '),
      startLineIdx: start,
      endLineIdx: end,
      rawText: slice.join('\n'),
      wordCount,
      choiceCount,
      hasHeader: headerFlag,
    });
  };

  lines.forEach((line, idx) => {
    const match = line.trim().match(/^={2,}\s*(.+?)\s*=*$/);
    if (match && match[1].trim().length > 0 && !/^=+$/.test(match[1].trim())) {
      if (idx > currentStart || hasHeader) {
        pushScene(currentStart, idx - 1, currentName, hasHeader);
      }
      currentStart = idx;
      currentName = match[1].trim();
      hasHeader = true;
    }
  });

  if (lines.length > 0) {
    pushScene(currentStart, lines.length - 1, currentName, hasHeader);
  }

  return scenes;
}

/**
 * Moves a scene block from `fromIndex` to `toIndex` and returns the updated full chapter text.
 */
export function reorderScenesInText(
  rawText: string,
  fromIndex: number,
  toIndex: number
): string {
  const scenes = parseChapterScenes(rawText);
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= scenes.length ||
    toIndex >= scenes.length
  ) {
    return rawText;
  }

  const next = [...scenes];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next.map((s) => s.rawText).join('\n');
}

/** Normalizes free text into an Ink-safe knot name. */
export function toKnotName(value: string): string {
  return value.trim().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
}

/** Picks `base`, `base_2`, … so the new knot name doesn't collide with existing scenes. */
export function uniqueSceneName(rawText: string, base = 'scene'): string {
  const taken = new Set(parseChapterScenes(rawText).map((s) => s.name));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}_${n}`)) n += 1;
  return `${base}_${n}`;
}

/** Appends a new scene at the end of the chapter. Returns the text and the header's line index. */
export function appendScene(rawText: string, name: string): { text: string; headerLineIdx: number } {
  const trimmed = rawText.replace(/\s+$/, '');
  const prefix = trimmed ? `${trimmed}\n\n` : '';
  const text = `${prefix}=== ${name} ===\n`;
  return { text, headerLineIdx: text.split('\n').length - 2 };
}

/** Renames a knot header and every divert that targets it. */
export function renameSceneInText(rawText: string, oldName: string, newName: string): string {
  if (!newName || oldName === newName) return rawText;
  const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return rawText
    .split('\n')
    .map((line) => {
      const header = line.trim().match(/^(={2,})\s*(.+?)\s*(=*)$/);
      if (header && header[2].trim() === oldName) return line.replace(header[2], newName);
      return line.replace(new RegExp(`->\\s*${escaped}(?![a-zA-Z0-9_-])`, 'g'), `-> ${newName}`);
    })
    .join('\n');
}

/** Removes a whole scene block (header + body). */
export function removeSceneFromText(rawText: string, sceneIndex: number): string {
  const scenes = parseChapterScenes(rawText);
  const target = scenes[sceneIndex];
  if (!target) return rawText;
  const lines = rawText.split('\n');
  lines.splice(target.startLineIdx, target.endLineIdx - target.startLineIdx + 1);
  return lines.join('\n');
}

/**
 * Splits the chapter at `lineIdx` by inserting a new `=== scene_name ===` header.
 */
export function splitSceneAtLine(
  rawText: string,
  lineIdx: number,
  newSceneName = `scene_${Date.now().toString().slice(-4)}`
): string {
  const lines = rawText.split('\n');
  const clamped = Math.max(0, Math.min(lineIdx, lines.length));
  const updated = [
    ...lines.slice(0, clamped),
    `=== ${newSceneName} ===`,
    ...lines.slice(clamped),
  ];
  return updated.join('\n');
}
