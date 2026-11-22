import React from 'react';
import { X, AlertTriangle, Send, Megaphone, Trash2, CheckCircle2 } from 'lucide-react';

export type ConfirmationVariant = 'primary' | 'danger' | 'warning' | 'publish' | 'announce';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmationVariant;
  icon?: React.ReactNode;
  loading?: boolean;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  icon,
  loading = false,
}) => {
  if (!isOpen) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case 'publish':
        return {
          iconBg: 'bg-amber-500/15 text-amber-500',
          confirmBtn: 'bg-amber-500 hover:bg-amber-600 text-white',
          defaultIcon: <Send className="w-5 h-5" />,
        };
      case 'announce':
        return {
          iconBg: 'bg-sky-500/15 text-sky-500',
          confirmBtn: 'bg-sky-500 hover:bg-sky-600 text-white',
          defaultIcon: <Megaphone className="w-5 h-5" />,
        };
      case 'danger':
        return {
          iconBg: 'bg-rose-500/15 text-rose-500',
          confirmBtn: 'bg-rose-500 hover:bg-rose-600 text-white',
          defaultIcon: <Trash2 className="w-5 h-5" />,
        };
      case 'warning':
        return {
          iconBg: 'bg-amber-500/15 text-amber-500',
          confirmBtn: 'bg-amber-500 hover:bg-amber-600 text-white',
          defaultIcon: <AlertTriangle className="w-5 h-5" />,
        };
      default:
        return {
          iconBg: 'bg-emerald-500/15 text-emerald-500',
          confirmBtn: 'bg-emerald-500 hover:bg-emerald-600 text-white',
          defaultIcon: <CheckCircle2 className="w-5 h-5" />,
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in select-none">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-2xl p-6 relative animate-scale-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl ${styles.iconBg} flex-shrink-0`}>
              {icon || styles.defaultIcon}
            </div>
            <div>
              <h3 className="font-bold text-base text-[#202124] dark:text-[#e8eaed]">
                {title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content / Description */}
        <div className="mt-4 text-xs text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed">
          {description}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center justify-end gap-2.5 pt-4 border-t border-gray-200/70 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
            }}
            disabled={loading}
            className={`px-5 py-2 text-xs font-semibold rounded-xl shadow-sm transition-all duration-150 flex items-center gap-1.5 ${styles.confirmBtn} disabled:opacity-50`}
          >
            {icon || styles.defaultIcon}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
