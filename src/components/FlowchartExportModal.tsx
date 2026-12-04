import React, { useMemo, useRef, useCallback, useState, useEffect } from 'react';
import { X, Download, ZoomIn, ZoomOut, Maximize2, RotateCcw } from 'lucide-react';
import { Chapter } from '../types/story';
import { parseInkChapter, ParsedInkStory, InkNode } from '../services/inkEngine';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

interface FlowchartExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  storyTitle: string;
  chapters: Chapter[];
  onJumpToKnot?: (chapterId: string, knotName: string, lineIdx: number) => void;
}

interface LayoutNode {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  isEnd: boolean;
  role: 'start' | 'hub' | 'converge' | 'end' | 'orphan' | 'scene';
  paragraphPreview: string;
}

interface LayoutEdge {
  from: string;
  to: string;
  label: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

function layoutFlowchart(parsed: ParsedInkStory): { nodes: LayoutNode[]; edges: LayoutEdge[]; width: number; height: number } {
  const nodeNames = Object.keys(parsed.nodes);
  if (nodeNames.length === 0) return { nodes: [], edges: [], width: 400, height: 200 };

  // BFS from start to determine levels
  const levels: Map<string, number> = new Map();
  const queue: string[] = [parsed.startNode];
  levels.set(parsed.startNode, 0);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = parsed.nodes[current];
    if (!node) continue;
    const currentLevel = levels.get(current) || 0;
    for (const choice of node.choices) {
      if (!levels.has(choice.target) && parsed.nodes[choice.target]) {
        levels.set(choice.target, currentLevel + 1);
        queue.push(choice.target);
      }
    }
  }

  // Track reachable nodes & degree counts for node role coloring
  const reachable = new Set<string>(levels.keys());
  const incomingCount: Record<string, number> = {};
  for (const name of nodeNames) {
    const node = parsed.nodes[name];
    if (!node) continue;
    for (const c of node.choices) {
      incomingCount[c.target] = (incomingCount[c.target] || 0) + 1;
    }
  }

  // Add any unreached nodes
  for (const name of nodeNames) {
    if (!levels.has(name)) {
      levels.set(name, (Math.max(...Array.from(levels.values())) || 0) + 1);
    }
  }

  // Group by level
  const levelGroups: Map<number, string[]> = new Map();
  levels.forEach((level, name) => {
    if (!levelGroups.has(level)) levelGroups.set(level, []);
    levelGroups.get(level)!.push(name);
  });

  const NODE_W = 200;
  const NODE_H = 80;
  const GAP_X = 80;
  const GAP_Y = 120;
  const PADDING = 60;

  const layoutNodes: LayoutNode[] = [];
  const posMap: Map<string, { x: number; y: number }> = new Map();

  const sortedLevels = Array.from(levelGroups.keys()).sort((a, b) => a - b);

  for (const level of sortedLevels) {
    const group = levelGroups.get(level)!;
    const totalWidth = group.length * NODE_W + (group.length - 1) * GAP_X;
    const startX = PADDING + (level === 0 ? 0 : 0);

    group.forEach((name, idx) => {
      const node = parsed.nodes[name];
      const x = PADDING + idx * (NODE_W + GAP_X) + (totalWidth < 600 ? (600 - totalWidth) / 2 : 0);
      const y = PADDING + level * (NODE_H + GAP_Y);
      posMap.set(name, { x, y });
      const outgoing = node?.choices.length || 0;
      const incoming = incomingCount[name] || 0;
      const role: LayoutNode['role'] =
        name === parsed.startNode
          ? 'start'
          : !reachable.has(name)
          ? 'orphan'
          : node?.isEnd
          ? 'end'
          : outgoing >= 3
          ? 'hub'
          : incoming >= 3
          ? 'converge'
          : 'scene';
      layoutNodes.push({
        id: name,
        label: name.replace(/_/g, ' '),
        x,
        y,
        w: NODE_W,
        h: NODE_H,
        isEnd: node?.isEnd || false,
        role,
        paragraphPreview: node?.paragraphs.slice(0, 2).join(' ').slice(0, 60) || '',
      });
    });
  }

  const layoutEdges: LayoutEdge[] = [];
  for (const name of nodeNames) {
    const node = parsed.nodes[name];
    const fromPos = posMap.get(name);
    if (!node || !fromPos) continue;
    for (const choice of node.choices) {
      const toPos = posMap.get(choice.target);
      if (toPos) {
        layoutEdges.push({
          from: name,
          to: choice.target,
          label: choice.text,
          fromX: fromPos.x + NODE_W / 2,
          fromY: fromPos.y + NODE_H,
          toX: toPos.x + NODE_W / 2,
          toY: toPos.y,
        });
      }
    }
  }

  const maxX = Math.max(...layoutNodes.map((n) => n.x + n.w)) + PADDING;
  const maxY = Math.max(...layoutNodes.map((n) => n.y + n.h)) + PADDING;

  return { nodes: layoutNodes, edges: layoutEdges, width: Math.max(maxX, 600), height: Math.max(maxY, 400) };
}

function buildExcalidrawJson(layout: ReturnType<typeof layoutFlowchart>, title: string): string {
  const elements: any[] = [];
  let id = 1;

  for (const node of layout.nodes) {
    elements.push({
      id: `node_${id}`,
      type: 'rectangle',
      x: node.x,
      y: node.y,
      width: node.w,
      height: node.h,
      strokeColor: node.isEnd ? '#e03131' : '#1971c2',
      backgroundColor: node.isEnd ? '#ffc9c9' : '#d0ebff',
      fillStyle: 'solid',
      strokeWidth: 2,
      roundness: { type: 3 },
      label: { text: node.label },
    });
    id++;
  }

  for (const edge of layout.edges) {
    elements.push({
      id: `edge_${id}`,
      type: 'arrow',
      x: edge.fromX,
      y: edge.fromY,
      width: edge.toX - edge.fromX,
      height: edge.toY - edge.fromY,
      strokeColor: '#495057',
      strokeWidth: 2,
      label: { text: edge.label },
      startArrowhead: null,
      endArrowhead: 'arrow',
    });
    id++;
  }

  return JSON.stringify(
    {
      type: 'excalidraw',
      version: 2,
      source: 'garlea-flowchart-export',
      elements,
      appState: {
        viewBackgroundColor: '#ffffff',
        gridSize: null,
      },
      files: {},
    },
    null,
    2
  );
}

export const FlowchartExportModal: React.FC<FlowchartExportModalProps> = ({
  isOpen,
  onClose,
  storyTitle,
  chapters,
  onJumpToKnot,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
    moved: false,
  });

  useModalAccessibility(isOpen, onClose, modalRef);

  const layout = useMemo(() => {
    // Parse all chapters and merge their nodes
    const mergedNodes: Record<string, InkNode> = {};
    let startNode = 'start';
    let isFirst = true;

    for (const ch of chapters) {
      const parsed = parseInkChapter(ch.content);
      Object.assign(mergedNodes, parsed.nodes);
      if (isFirst) {
        startNode = parsed.startNode;
        isFirst = false;
      }
    }

    return layoutFlowchart({ nodes: mergedNodes, startNode });
  }, [chapters]);

  const relatedNodes = useMemo(() => {
    if (!hoveredNodeId) return null;
    const related = new Set<string>([hoveredNodeId]);
    // BFS upstream & downstream
    const downQueue = [hoveredNodeId];
    while (downQueue.length > 0) {
      const curr = downQueue.shift()!;
      for (const edge of layout.edges) {
        if (edge.from === curr && !related.has(edge.to)) {
          related.add(edge.to);
          downQueue.push(edge.to);
        }
      }
    }
    const upQueue = [hoveredNodeId];
    while (upQueue.length > 0) {
      const curr = upQueue.shift()!;
      for (const edge of layout.edges) {
        if (edge.to === curr && !related.has(edge.from)) {
          related.add(edge.from);
          upQueue.push(edge.from);
        }
      }
    }
    return related;
  }, [hoveredNodeId, layout.edges]);

  const knotLocationMap = useMemo(() => {
    const map = new Map<string, { chapterId: string; lineIdx: number }>();
    for (const ch of chapters) {
      const lines = ch.content.split('\n');
      lines.forEach((line, lineIdx) => {
        const match = line.trim().match(/^={2,}\s*(.+?)\s*=*$/);
        if (match && match[1].trim().length > 0 && !/^=+$/.test(match[1].trim()) && !map.has(match[1].trim())) {
          map.set(match[1].trim(), { chapterId: ch.id, lineIdx });
        }
      });
    }
    return map;
  }, [chapters]);

  const handleFitToView = useCallback(() => {
    const container = canvasRef.current;
    if (!container || layout.width === 0 || layout.height === 0) {
      setScale(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const rect = container.getBoundingClientRect();
    const fitScale = Math.min(
      Math.max(Math.min((rect.width - 40) / layout.width, (rect.height - 40) / layout.height), 0.35),
      1.35
    );
    setScale(Number(fitScale.toFixed(2)));
    setPan({
      x: Math.max(0, (rect.width - layout.width * fitScale) / 2),
      y: Math.max(0, (rect.height - layout.height * fitScale) / 2),
    });
  }, [layout.width, layout.height]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(handleFitToView, 30);
    }
  }, [isOpen, handleFitToView]);

  const excalidrawJson = useMemo(() => buildExcalidrawJson(layout, storyTitle), [layout, storyTitle]);

  const handleExportExcalidraw = useCallback(() => {
    const blob = new Blob([excalidrawJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${storyTitle.replace(/\s+/g, '_')}_flowchart.excalidraw`;
    a.click();
    URL.revokeObjectURL(url);
  }, [excalidrawJson, storyTitle]);

  const handleExportSVG = useCallback(() => {
    if (!svgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([svgData], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${storyTitle.replace(/\s+/g, '_')}_flowchart.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }, [storyTitle]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Story Flowchart"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl h-[88vh] bg-white dark:bg-[#202124] rounded-3xl border border-gray-200 dark:border-gray-700 shadow-2xl flex flex-col overflow-hidden animate-scale-in"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-500">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="5" r="3" />
                <line x1="12" y1="8" x2="12" y2="13" />
                <line x1="12" y1="13" x2="6" y2="18" />
                <line x1="12" y1="13" x2="18" y2="18" />
                <circle cx="6" cy="19" r="2" />
                <circle cx="18" cy="19" r="2" />
              </svg>
            </div>
            <div>
              <h3 className="font-bold text-base">Story Flowchart</h3>
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                {layout.nodes.length} knots • {layout.edges.length} branches
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportExcalidraw}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-colors"
              title="Download .excalidraw file"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.excalidraw</span>
            </button>
            <button
              onClick={handleExportSVG}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-sm transition-colors"
              title="Download SVG"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.svg</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Zoom & Pan Controls */}
        <div className="px-6 py-2 border-b border-gray-100 dark:border-gray-800/80 flex flex-wrap items-center gap-2 bg-[#f8f9fa] dark:bg-[#17181b]">
          <button
            onClick={() => setScale((s) => Math.min(Number((s + 0.15).toFixed(2)), 2.5))}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6]"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono text-[#5f6368] dark:text-[#9aa0a6] min-w-[44px] text-center tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => setScale((s) => Math.max(Number((s - 0.15).toFixed(2)), 0.3))}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6]"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleFitToView}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[11px] font-medium text-[#5f6368] dark:text-[#9aa0a6]"
            title="Fit Flowchart to View"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fit</span>
          </button>
          <button
            onClick={() => {
              setScale(1);
              setPan({ x: 0, y: 0 });
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[11px] font-medium text-[#5f6368] dark:text-[#9aa0a6]"
            title="Reset Zoom & Pan"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <span className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6] ml-auto">
            Drag to pan • Wheel to zoom • Click a knot to jump to it in the editor
          </span>
        </div>

        {/* Interactive Pan & Zoom SVG Canvas */}
        <div
          ref={canvasRef}
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.1 : -0.1;
            setScale((s) => Math.min(Math.max(Number((s + delta).toFixed(2)), 0.3), 2.5));
          }}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            setIsPanning(true);
            dragStartRef.current = {
              x: e.clientX,
              y: e.clientY,
              panX: pan.x,
              panY: pan.y,
              moved: false,
            };
          }}
          onMouseMove={(e) => {
            if (!isPanning) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
              dragStartRef.current.moved = true;
            }
            setPan({
              x: dragStartRef.current.panX + dx,
              y: dragStartRef.current.panY + dy,
            });
          }}
          onMouseUp={() => setIsPanning(false)}
          onMouseLeave={() => setIsPanning(false)}
          className={`flex-1 overflow-hidden relative bg-[#fbfbf9] dark:bg-[#17181b] ${
            isPanning ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transformOrigin: '0 0',
              width: layout.width,
              height: layout.height,
            }}
            className="transition-transform duration-75 ease-out"
          >
          <svg
            ref={svgRef}
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            xmlns="http://www.w3.org/2000/svg"
            className="select-none"
          >
            <defs>
              <marker
                id="arrowhead"
                markerWidth="10"
                markerHeight="8"
                refX="9"
                refY="4"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L10,4 L0,8 Z" fill="#6b7280" />
              </marker>
            </defs>

            {/* Edges */}
            {layout.edges.map((edge, idx) => {
              const midX = (edge.fromX + edge.toX) / 2;
              const midY = (edge.fromY + edge.toY) / 2;
              const controlY = edge.fromY + (edge.toY - edge.fromY) * 0.5;
              const isHighlighted =
                relatedNodes !== null &&
                relatedNodes.has(edge.from) &&
                relatedNodes.has(edge.to);
              return (
                <g key={`edge-${idx}`} opacity={relatedNodes && !isHighlighted ? 0.2 : 1}>
                  <path
                    d={`M ${edge.fromX} ${edge.fromY} C ${edge.fromX} ${controlY}, ${edge.toX} ${controlY}, ${edge.toX} ${edge.toY}`}
                    fill="none"
                    stroke={isHighlighted ? '#f59e0b' : '#9ca3af'}
                    strokeWidth={isHighlighted ? '2.5' : '2'}
                    markerEnd="url(#arrowhead)"
                    className={isHighlighted ? '' : 'dark:stroke-gray-600'}
                  />
                  {edge.label && edge.label !== 'Continue' && (
                    <text
                      x={midX}
                      y={midY - 6}
                      textAnchor="middle"
                      className="text-[10px] fill-[#5f6368] dark:fill-[#9aa0a6]"
                      fontFamily="Inter, sans-serif"
                      fontSize="10"
                    >
                      {edge.label.length > 25 ? edge.label.slice(0, 25) + '…' : edge.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {layout.nodes.map((node) => {
              const loc = knotLocationMap.get(node.id);
              const isHovered = hoveredNodeId === node.id;
              const isDimmed = relatedNodes !== null && !relatedNodes.has(node.id);
              const roleStroke =
                isHovered
                  ? '#f59e0b'
                  : node.role === 'start'
                  ? '#10b981'
                  : node.role === 'hub'
                  ? '#6366f1'
                  : node.role === 'converge'
                  ? '#0ea5e9'
                  : node.role === 'orphan'
                  ? '#f97316'
                  : node.isEnd
                  ? '#ef4444'
                  : '#3b82f6';
              const roleFill =
                node.role === 'start'
                  ? '#ecfdf5'
                  : node.role === 'hub'
                  ? '#eef2ff'
                  : node.role === 'orphan'
                  ? '#fff7ed'
                  : node.isEnd
                  ? '#fef2f2'
                  : '#eff6ff';
              return (
              <g
                key={node.id}
                opacity={isDimmed ? 0.25 : 1}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dragStartRef.current.moved) return;
                  if (onJumpToKnot && loc) {
                    onJumpToKnot(loc.chapterId, node.id, loc.lineIdx);
                    onClose();
                  }
                }}
                className={onJumpToKnot && loc ? 'cursor-pointer' : 'cursor-default'}
              >
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx="12"
                  ry="12"
                  fill={roleFill}
                  stroke={roleStroke}
                  strokeWidth={isHovered ? '3' : '2'}
                  strokeDasharray={node.role === 'orphan' ? '5 4' : undefined}
                  className="dark:fill-[#1e1e2e] transition-all"
                />
                <text
                  x={node.x + node.w / 2}
                  y={node.y + 28}
                  textAnchor="middle"
                  className="text-xs font-semibold fill-[#202124] dark:fill-[#e8eaed]"
                  fontFamily="Inter, sans-serif"
                  fontSize="12"
                  fontWeight="600"
                >
                  {node.label.length > 22 ? node.label.slice(0, 22) + '…' : node.label}
                </text>
                {node.paragraphPreview && (
                  <text
                    x={node.x + node.w / 2}
                    y={node.y + 48}
                    textAnchor="middle"
                    className="fill-[#5f6368] dark:fill-[#9aa0a6]"
                    fontFamily="Inter, sans-serif"
                    fontSize="9"
                  >
                    {node.paragraphPreview.length > 30 ? node.paragraphPreview.slice(0, 30) + '…' : node.paragraphPreview}
                  </text>
                )}
                {node.isEnd && (
                  <text
                    x={node.x + node.w / 2}
                    y={node.y + 65}
                    textAnchor="middle"
                    className="fill-red-500"
                    fontFamily="Inter, sans-serif"
                    fontSize="9"
                    fontWeight="bold"
                  >
                    END
                  </text>
                )}
              </g>
              );
            })}
          </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
