import React, { useRef } from 'react';
import { X, Download, FileCode2, FileText, Globe } from 'lucide-react';
import { Story } from '../types/story';
import { parseInkChapter } from '../services/inkEngine';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

interface ExportStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  story: Story;
  onToast?: (msg: string, type?: 'success' | 'info' | 'error' | 'warning') => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function stripInkToMarkdown(story: Story): string {
  const sections: string[] = [`# ${story.title || 'Untitled Story'}`];
  if (story.synopsis) sections.push('', `> ${story.synopsis}`);

  for (const ch of story.chapters) {
    sections.push('', `## ${ch.title}`, '');
    const cleanLines = ch.content
      .split('\n')
      .map((l) => l.trim())
      .filter(
        (l) =>
          l.length > 0 &&
          !/^={2,}/.test(l) &&
          !/^->/.test(l) &&
          !/^VAR\s+/.test(l) &&
          !/^~\s*/.test(l) &&
          !/^\/\//.test(l)
      )
      .map((l) => {
        const choice = l.match(/^[*+]\s*(?:\{[^}]+\}\s*)?(?:\[([^\]]+)\]|([^-]+?))\s*->/);
        if (choice) return `- *${(choice[1] || choice[2] || '').trim()}*`;
        return l;
      });
    sections.push(...cleanLines);
  }
  return sections.join('\n');
}

function buildPlayableHtml(story: Story): string {
  const firstChapter = story.chapters[0];
  const parsed = parseInkChapter(firstChapter?.content || '');
  const safeJson = JSON.stringify(parsed).replace(/</g, '\\u003c');
  const title = (story.title || 'Garlea Story').replace(/</g, '&lt;');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<style>
  body { font-family: Georgia, serif; background: #f4ecd8; color: #3b2d1d; margin: 0; padding: 2rem 1rem; line-height: 1.8; }
  .wrap { max-width: 680px; margin: 0 auto; }
  h1 { font-size: 1.75rem; margin-bottom: 0.25rem; }
  .sub { font-family: system-ui, sans-serif; font-size: 0.8rem; opacity: 0.7; margin-bottom: 2rem; }
  .choice { display: block; width: 100%; text-align: left; margin: 0.5rem 0; padding: 0.85rem 1rem; border-radius: 12px; border: 1px solid #d6c7a4; background: #e8ddc4; color: #3b2d1d; font-family: Georgia, serif; font-size: 1rem; cursor: pointer; }
  .choice:hover { background: #ded1b4; }
  .restart { margin-top: 1.5rem; padding: 0.6rem 1.2rem; border-radius: 999px; border: none; background: #d97706; color: #fff; font-family: system-ui, sans-serif; font-weight: 600; cursor: pointer; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>${title}</h1>
    <div class="sub">${(firstChapter?.title || 'Chapter 1').replace(/</g, '&lt;')}</div>
    <div id="story"></div>
    <div id="choices"></div>
  </div>
  <script>
    const data = ${safeJson};
    let current = data.startNode;
    function render() {
      const node = data.nodes[current] || data.nodes[data.startNode];
      document.getElementById('story').innerHTML = (node.paragraphs || []).map(p => '<p>' + p.replace(/</g,'&lt;') + '</p>').join('');
      const cEl = document.getElementById('choices');
      if (!node.isEnd && node.choices && node.choices.length) {
        cEl.innerHTML = '';
        node.choices.forEach(c => {
          const btn = document.createElement('button');
          btn.className = 'choice';
          btn.textContent = c.text;
          btn.onclick = () => { current = c.target; render(); };
          cEl.appendChild(btn);
        });
      } else {
        cEl.innerHTML = '<button class="restart" onclick="current=data.startNode;render()">Restart Story</button>';
      }
    }
    render();
  </script>
</body>
</html>`;
}

export const ExportStudioModal: React.FC<ExportStudioModalProps> = ({
  isOpen,
  onClose,
  story,
  onToast,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  useModalAccessibility(isOpen, onClose, modalRef);

  if (!isOpen) return null;

  const slug = (story.title || 'garlea_story').replace(/\s+/g, '_').toLowerCase();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Export Studio"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden animate-scale-in"
      >
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Export Studio</h2>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                Export &ldquo;{story.title || 'Untitled Story'}&rdquo; in 3 formats
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <button
            type="button"
            onClick={() => {
              downloadFile(`${slug}_playable.html`, buildPlayableHtml(story), 'text/html');
              onToast?.('Exported Standalone Playable HTML', 'success');
              onClose();
            }}
            className="w-full p-4 rounded-2xl border border-gray-200 dark:border-gray-700 hover:border-amber-500/50 bg-black/[0.015] dark:bg-white/[0.02] text-left flex items-center gap-3.5 transition-all"
          >
            <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-500">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold">Standalone Playable HTML (.html)</div>
              <div className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                Self-contained interactive reader you can share with anyone
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              downloadFile(`${slug}_manuscript.md`, stripInkToMarkdown(story), 'text/markdown');
              onToast?.('Exported Clean Markdown Manuscript', 'success');
              onClose();
            }}
            className="w-full p-4 rounded-2xl border border-gray-200 dark:border-gray-700 hover:border-amber-500/50 bg-black/[0.015] dark:bg-white/[0.02] text-left flex items-center gap-3.5 transition-all"
          >
            <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-500">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold">Clean Manuscript (.md)</div>
              <div className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                Strips Ink syntax into linear prose across all {story.chapters.length} chapters
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              const rawInk = story.chapters
                .map((ch) => `// === ${ch.title} ===\n${ch.content}`)
                .join('\n\n');
              downloadFile(`${slug}.ink`, rawInk, 'text/plain');
              onToast?.('Exported Standard .ink Source', 'success');
              onClose();
            }}
            className="w-full p-4 rounded-2xl border border-gray-200 dark:border-gray-700 hover:border-amber-500/50 bg-black/[0.015] dark:bg-white/[0.02] text-left flex items-center gap-3.5 transition-all"
          >
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold">Standard Ink Source (.ink)</div>
              <div className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                Full branching script compatible with Inkle&apos;s Inky editor
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
