import React, { useEffect } from 'react';
import { PanelRightClose } from 'lucide-react';

export type DrawerTone = 'amber' | 'sky' | 'emerald';

const TONE_CLASSES: Record<DrawerTone, { badge: string; tab: string; icon: string }> = {
  amber: {
    badge: 'bg-amber-500/15 text-amber-500',
    tab: 'hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10',
    icon: 'text-amber-500',
  },
  sky: {
    badge: 'bg-sky-500/15 text-sky-500',
    tab: 'hover:text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-500/10',
    icon: 'text-sky-500',
  },
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-500',
    tab: 'hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/10',
    icon: 'text-emerald-500',
  },
};

interface DrawerShellProps {
  icon: React.ComponentType<{ className?: string }>;
  tone: DrawerTone;
  title: string;
  subtitle: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Right-hand slide-over panel shared by Scenes, Characters and Comments.
 * Docked beside the editor on desktop, overlays the editor on narrow screens.
 */
export const DrawerShell: React.FC<DrawerShellProps> = ({ icon: Icon, tone, title, subtitle, onClose, children, footer }) => {
  const toneClasses = TONE_CLASSES[tone];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (event.key === 'Escape' && !typing && !document.querySelector('[role="dialog"]')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside
      aria-label={title}
      className="absolute inset-y-0 right-0 md:static w-[min(24rem,100vw)] md:w-80 lg:w-96 h-full border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col shadow-xl animate-slide-in-right z-30 flex-shrink-0"
    >
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`p-2 rounded-xl ${toneClasses.badge}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm truncate">{title}</h3>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-colors"
          title="Collapse panel (Esc)"
          aria-label={`Close ${title}`}
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>
      {children}
      {footer}
    </aside>
  );
};

export interface EdgeTab {
  id: string;
  label: string;
  count: number;
  icon: React.ComponentType<{ className?: string }>;
  tone: DrawerTone;
  onOpen: () => void;
}

/** Vertical tab stack on the right edge; one consistent entry point for every drawer. */
export const DrawerEdgeTabs: React.FC<{ tabs: EdgeTab[] }> = ({ tabs }) => (
  <div className="absolute right-0 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-2">
    {tabs.map(({ id, label, count, icon: Icon, tone, onOpen }) => (
      <button
        key={id}
        type="button"
        onClick={onOpen}
        className={`flex items-center gap-1.5 py-3 px-1.5 rounded-l-2xl bg-[var(--bg-surface)] border-l border-t border-b border-[var(--border-subtle)] shadow-keep text-xs font-semibold text-[var(--text-secondary)] transition-all select-none ${TONE_CLASSES[tone].tab}`}
        title={`Open ${label}`}
        aria-label={`Open ${label} (${count})`}
      >
        <Icon className={`w-4 h-4 ${TONE_CLASSES[tone].icon}`} />
        <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold tracking-wide">
          {label} ({count})
        </span>
      </button>
    ))}
  </div>
);
