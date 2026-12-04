export type InkVarValue = boolean | number | string;

export interface InkChoice {
  text: string;
  target: string;
  condition?: string;
}

export interface InkMutation {
  name: string;
  value: InkVarValue;
}

export interface InkNode {
  name: string;
  paragraphs: string[];
  choices: InkChoice[];
  mutations?: InkMutation[];
  isEnd?: boolean;
}

export interface ParsedInkStory {
  nodes: Record<string, InkNode>;
  startNode: string;
  variables?: Record<string, InkVarValue>;
}

function parseInkLiteral(raw: string): InkVarValue {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  return trimmed.replace(/^["']|["']$/g, '');
}

/**
 * Evaluates simple Ink conditions like `flag`, `!flag`, `score >= 2`, `role == "hero"`.
 */
export function evaluateInkCondition(
  condition: string | undefined,
  vars: Record<string, InkVarValue>
): boolean {
  if (!condition) return true;
  const trimmed = condition.trim();
  if (!trimmed) return true;

  if (trimmed.startsWith('!')) {
    const key = trimmed.slice(1).trim();
    return !Boolean(vars[key]);
  }

  const cmpMatch = trimmed.match(/^([a-zA-Z0-9_]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
  if (cmpMatch) {
    const [, key, op, rawVal] = cmpMatch;
    const left = vars[key];
    const right = parseInkLiteral(rawVal);
    if (op === '==') return left === right;
    if (op === '!=') return left !== right;
    if (typeof left === 'number' && typeof right === 'number') {
      if (op === '>=') return left >= right;
      if (op === '<=') return left <= right;
      if (op === '>') return left > right;
      if (op === '<') return left < right;
    }
    return false;
  }

  return Boolean(vars[trimmed]);
}

/**
 * Lightweight Inky-compatible parser supporting:
 * - Knots: === knot_name ===
 * - Variables: VAR flag = false / ~ flag = true
 * - Choices: * [Choice Text] -> target_knot  OR  * {flag} [Choice Text] -> target_knot
 * - Diverts: -> target_knot or -> END
 * - Standard narrative prose (automatically playable if no knots are defined)
 */
export function parseInkChapter(content: string): ParsedInkStory {
  const lines = content.split(/\r?\n/);
  const nodes: Record<string, InkNode> = {};
  const variables: Record<string, InkVarValue> = {};

  let currentNodeName = 'start';
  let firstNodeName: string | null = null;

  const ensureNode = (name: string) => {
    if (!nodes[name]) {
      nodes[name] = { name, paragraphs: [], choices: [], mutations: [] };
    }
    if (!firstNodeName) firstNodeName = name;
    return nodes[name];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Variable declaration: VAR name = value
    const varMatch = line.match(/^VAR\s+([a-zA-Z0-9_]+)\s*=\s*(.+)$/);
    if (varMatch) {
      variables[varMatch[1]] = parseInkLiteral(varMatch[2]);
      continue;
    }

    // Knot / Scene header: === knot_name === or === Multi Word Scene Title ===
    const knotMatch = line.match(/^={2,}\s*(.+?)\s*=*$/);
    if (knotMatch && knotMatch[1].trim().length > 0 && !/^=+$/.test(knotMatch[1].trim())) {
      currentNodeName = knotMatch[1].trim();
      ensureNode(currentNodeName);
      continue;
    }

    const node = ensureNode(currentNodeName);

    // State mutation: ~ name = value
    const mutMatch = line.match(/^~\s*([a-zA-Z0-9_]+)\s*=\s*(.+)$/);
    if (mutMatch) {
      node.mutations = node.mutations || [];
      node.mutations.push({
        name: mutMatch[1],
        value: parseInkLiteral(mutMatch[2]),
      });
      continue;
    }

    // Choice line: * {cond} [Choice label] -> target  OR  * [Choice label] -> target
    const choiceMatch = line.match(
      /^[*+]\s*(?:\{([^}]+)\}\s*)?(?:\[([^\]]+)\]|([^-]+?))\s*->\s*([a-zA-Z0-9_-]+)$/
    );
    if (choiceMatch) {
      const condition = choiceMatch[1]?.trim();
      const label = (choiceMatch[2] || choiceMatch[3] || 'Continue').trim();
      const target = choiceMatch[4].trim();
      node.choices.push({ text: label, target, condition });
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
  return { nodes, startNode, variables };
}
