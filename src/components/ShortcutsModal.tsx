import React, { useRef } from 'react';
import { X, Keyboard } from 'lucide-react';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}> = [
  {
    title: 'Navigation & Search',
    items: [
      { keys: ['Ctrl', 'K'], label: 'Open Command Palette' },
      { keys: ['Ctrl', 'F'], label: 'Find & Replace in chapter or story' },
      { keys: ['?'], label: 'Open Keyboard Shortcuts' },
      { keys: ['Esc'], label: 'Close active modal or bar' },
    ],
  },
  {
    title: 'Editing & History',
    items: [
      { keys: ['Ctrl', 'Z'], label: 'Undo last edit (Yjs + local)' },
      { keys: ['Ctrl', 'Shift', 'Z'], label: 'Redo edit' },
      { keys: ['Ctrl', 'Y'], label: 'Redo edit (alternate)' },
      { keys: ['@'], label: 'Mention & autocomplete character' },
    ],
  },
  {
    title: 'Workspace & Publishing',
    items: [
      { keys: ['Ctrl', 'S'], label: 'Save & Sync story to cloud' },
      { keys: ['Alt', 'Enter'], label: 'Toggle Focus Fullscreen' },
      { keys: ['Alt', 'Tab'], label: 'Toggle Focus Fullscreen (where allowed)' },
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useModalAccessibility(isOpen, onClose, modalRef, closeBtnRef);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden animate-scale-in"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200/80 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Keyboard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#202124] dark:text-[#e8eaed]">
                Keyboard Shortcuts
              </h2>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                Navigate, edit, and collaborate at full speed
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
            aria-label="Close Keyboard Shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                {group.title}
              </h3>
              <div className="rounded-2xl border border-gray-200/80 dark:border-gray-800 divide-y divide-gray-200/60 dark:divide-gray-800/80 overflow-hidden">
                {group.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between px-3.5 py-2.5 bg-black/[0.01] dark:bg-white/[0.01]"
                  >
                    <span className="text-xs text-[#202124] dark:text-[#e8eaed]">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold bg-white dark:bg-[#2a2b2f] border border-gray-200 dark:border-gray-700 text-[#202124] dark:text-[#e8eaed] shadow-sm"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
