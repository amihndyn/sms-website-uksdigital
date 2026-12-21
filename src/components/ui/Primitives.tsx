import { ReactNode } from 'react';
import { X, AlertTriangle, Inbox } from 'lucide-react';
import { getStatusStyle } from '../../types/uks';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold text-[#243B64] tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[#646A74] mt-1 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  emphasis = 'default',
  onClick,
}: {
  label: string;
  value: number | string;
  subtext?: string;
  icon: ReactNode;
  emphasis?: 'default' | 'navy' | 'gold' | 'crimson' | 'amber';
  onClick?: () => void;
}) {
  const iconStyles = {
    default: 'bg-[#F2F3F5] text-[#243B64]',
    navy: 'bg-[#EDF1F7] text-[#243B64]',
    gold: 'bg-[#FAF5EB] text-[#9E7E42]',
    crimson: 'bg-[#FDF0EE] text-[#9E2118]',
    amber: 'bg-[#FEF6E6] text-[#925808]',
  }[emphasis];

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') onClick();
            }
          : undefined
      }
      className={`bg-white border border-[#E2E4E8] rounded-xl p-5 transition-colors ${
        onClick ? 'cursor-pointer hover:border-[#C6A66B]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#646A74] leading-snug">{label}</p>
          <p className="text-2xl sm:text-3xl font-semibold text-[#243B64] tabular-nums mt-2 font-display">
            {value}
          </p>
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconStyles}`}>
          {icon}
        </div>
      </div>
      {subtext && <p className="text-xs text-[#646A74] mt-3">{subtext}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = getStatusStyle(status);
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-md whitespace-nowrap ${s.bg} ${s.text} ${s.border}`}
    >
      {status}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E2E4E8] rounded-xl px-6 py-12 text-center">
      <div className="w-12 h-12 rounded-xl bg-[#F2F3F5] text-[#646A74] flex items-center justify-center mx-auto mb-3.5">
        <Inbox className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-[#243B64]">{title}</h3>
      <p className="text-sm text-[#646A74] mt-1 max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
      <div className="divide-y divide-[#E2E4E8]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="flex items-center gap-4 px-5 py-4 animate-pulse">
            {Array.from({ length: cols }).map((__, cIdx) => (
              <div
                key={cIdx}
                className="h-3.5 bg-[#EAECEF] rounded flex-1"
                style={{ maxWidth: cIdx === 0 ? '200px' : undefined }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1B2D4E]/45 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
    >
      <div
        className={`w-full ${maxWidth} bg-white border border-[#E2E4E8] rounded-2xl shadow-lg overflow-hidden my-auto max-h-[92vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E4E8] bg-[#FAF8F4] shrink-0">
          <div className="min-w-0">
            <h2 id="modal-heading" className="text-lg font-semibold text-[#243B64] leading-snug">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#646A74] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#646A74] hover:text-[#243B64] hover:bg-[#EFECE6] transition-colors shrink-0 cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1B2D4E]/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white border border-[#E2E4E8] rounded-2xl p-6 shadow-lg">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              danger ? 'bg-[#FDF0EE] text-[#9E2118]' : 'bg-[#FAF5EB] text-[#9E7E42]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[#243B64]">{title}</h3>
            <p className="text-sm text-[#646A74] mt-1 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2.5 mt-6">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#30343B] bg-[#F2F3F5] rounded-lg hover:bg-[#E5E7EB] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors cursor-pointer disabled:opacity-60 ${
              danger ? 'bg-[#9E2118] hover:bg-[#7F1A13]' : 'bg-[#243B64] hover:bg-[#1B2D4E]'
            }`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-[#30343B]">
        {label}
        {required && <span className="text-[#9E2118] ml-0.5">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-[#646A74]">{hint}</span>}
    </label>
  );
}

export const inputClassName =
  'w-full min-h-[42px] px-3 py-2 text-sm text-[#30343B] bg-white border border-[#D4D8DF] rounded-lg placeholder:text-[#8E95A0] focus:border-[#243B64] focus:outline-none transition-colors';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#243B64] rounded-lg hover:bg-[#1B2D4E] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-[#243B64] bg-white border border-[#D4D8DF] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60';

export const btnGoldClass =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-[#1B2D4E] bg-[#C6A66B] rounded-lg hover:bg-[#B49356] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60';

export const btnDangerClass =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-[#9E2118] bg-[#FDF0EE] border border-[#EFC7C3] rounded-lg hover:bg-[#F9DDD9] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60';
