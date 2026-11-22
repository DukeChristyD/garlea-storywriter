export interface InkChoice {
  text: string;
  target: string;
}

export interface InkNode {
  name: string;
  paragraphs: string[];
  choices: InkChoice[];
  isEnd?: boolean;
}

export interface ParsedInkStory {
  nodes: Record<string, InkNode>;
  startNode: string;
}

/**
 * Lightweight Inky-compatible parser supporting:
 * - Knots: === knot_name ===
 * - Choices: * [Choice Text] -> target_knot  OR  + [Choice Text] -> target_knot
 * - Diverts: -> target_knot or -> END
 * - Standard narrative prose (automatically playable if no knots are defined)
 */
export function parseInkChapter(content: string): ParsedInkStory {
  const lines = content.split(/\r?\n/);
  const nodes: Record<string, InkNode> = {};

  let currentNodeName = 'start';
  let firstNodeName: string | null = null;

  const ensureNode = (name: string) => {
    if (!nodes[name]) {
      nodes[name] = { name, paragraphs: [], choices: [] };
    }
    if (!firstNodeName) firstNodeName = name;
    return nodes[name];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Knot header: === knot_name ===
    const knotMatch = line.match(/^={2,}\s*([a-zA-Z0-9_-]+)\s*=*$/);
    if (knotMatch) {
      currentNodeName = knotMatch[1];
      ensureNode(currentNodeName);
      continue;
    }

    const node = ensureNode(currentNodeName);

    // Choice line: * [Choice label] -> target  OR  * Choice label -> target
    const choiceMatch = line.match(/^[*+]\s*(?:\[([^\]]+)\]|([^-]+?))\s*->\s*([a-zA-Z0-9_-]+)$/);
    if (choiceMatch) {
      const label = (choiceMatch[1] || choiceMatch[2] || 'Continue').trim();
      const target = choiceMatch[3].trim();
      node.choices.push({ text: label, target });
      continue;
    }

    // Direct divert: -> target or -> END
    const divertMatch = line.match(/^->\s*([a-zA-Z0-9_-]+)$/);
    if (divertMatch) {
      const target = divertMatch[1].trim();
      if (target.toUpperCase() === 'END') {
        node.isEnd = true;
      } else {
        node.choices.push({ text: 'Continue', target });
      }
      continue;
    }

    // Comment line //
    if (line.startsWith('//')) continue;

    // Normal narrative paragraph
    node.paragraphs.push(line);
  }

  const startNode = firstNodeName || 'start';
  ensureNode(startNode);
  return { nodes, startNode };
}
