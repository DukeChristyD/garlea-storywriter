/**
 * Inline tokenizer for the Sheet (paragraph) view.
 *
 * Splits a line of Ink/markdown-ish source into visible runs. Every run knows the
 * source offset of its first character, and its `text` maps 1:1 onto source
 * characters, so a DOM selection inside a run converts to an exact source offset
 * (markers like `**` and `<u>` are hidden and never part of a run).
 */
export interface InlineRun {
  text: string;
  /** Offset of text[0] within the line source. */
  start: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  mention?: boolean;
}

interface Style {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function buildMentionPattern(names: string[]): string {
  const escaped = names
    .map((n) => n.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex);
  return escaped.length ? `@(?:${escaped.join('|')}|[a-zA-Z0-9_-]+)` : '@[a-zA-Z0-9_-]+';
}

export function tokenizeInline(source: string, mentionPattern: string, base = 0, style: Style = {}): InlineRun[] {
  const runs: InlineRun[] = [];
  const regex = new RegExp(`(\\*\\*(.+?)\\*\\*)|(<u>(.+?)<\\/u>)|(\\*(.+?)\\*)|(${mentionPattern})`, 'g');
  let last = 0;
  let match: RegExpExecArray | null;
  const pushPlain = (from: number, to: number) => {
    if (to > from) runs.push({ text: source.slice(from, to), start: base + from, ...style });
  };
  while ((match = regex.exec(source)) !== null) {
    pushPlain(last, match.index);
    if (match[1]) {
      runs.push(...tokenizeInline(match[2], mentionPattern, base + match.index + 2, { ...style, bold: true }));
    } else if (match[3]) {
      runs.push(...tokenizeInline(match[4], mentionPattern, base + match.index + 3, { ...style, underline: true }));
    } else if (match[5]) {
      runs.push(...tokenizeInline(match[6], mentionPattern, base + match.index + 1, { ...style, italic: true }));
    } else {
      runs.push({ text: match[0], start: base + match.index, mention: true, ...style });
    }
    last = match.index + match[0].length;
  }
  pushPlain(last, source.length);
  return runs;
}

/** Visible text of a line (markers removed). */
export function stripInlineMarkers(source: string): string {
  return source.replace(/\*\*(.+?)\*\*/g, '$1').replace(/<u>(.+?)<\/u>/g, '$1').replace(/\*(.+?)\*/g, '$1');
}

/**
 * Converts a DOM point inside the sheet into an absolute source offset, using the
 * `data-s` attribute (absolute start offset) that every rendered run carries.
 */
export function domPointToSourceOffset(node: Node, offset: number): number | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const host = (node.parentElement as HTMLElement | null)?.closest<HTMLElement>('[data-s]');
    if (!host) return null;
    // Offset within the run = offset in this text node + text in earlier text nodes of the run.
    let preceding = 0;
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current && current !== node) {
      preceding += current.textContent?.length || 0;
      current = walker.nextNode();
    }
    return Number(host.dataset.s) + preceding + offset;
  }
  const element = node as HTMLElement;
  const childAt = element.childNodes[offset] as Node | undefined;
  if (childAt) {
    const run = childAt.nodeType === Node.ELEMENT_NODE
      ? ((childAt as HTMLElement).matches('[data-s]') ? (childAt as HTMLElement) : (childAt as HTMLElement).querySelector<HTMLElement>('[data-s]'))
      : null;
    if (run) return Number(run.dataset.s);
  }
  // Offset past the last child: end of the last run inside this element.
  const runs = element.querySelectorAll<HTMLElement>('[data-s]');
  const lastRun = runs[runs.length - 1];
  if (lastRun) return Number(lastRun.dataset.s) + (lastRun.textContent?.length || 0);
  const lineEnd = element.closest<HTMLElement>('[data-line-end]');
  return lineEnd ? Number(lineEnd.dataset.lineEnd) : null;
}

/** Character offset under a viewport point (for click-to-place-caret). */
export function sourceOffsetFromPoint(x: number, y: number): number | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(x, y);
    if (pos) return domPointToSourceOffset(pos.offsetNode, pos.offset);
  }
  if (document.caretRangeFromPoint) {
    const range = document.caretRangeFromPoint(x, y);
    if (range) return domPointToSourceOffset(range.startContainer, range.startOffset);
  }
  return null;
}
