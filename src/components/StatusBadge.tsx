import React from 'react';
import { RequestStatus } from '../types/domain';

const STATUS_STYLES: Record<
  RequestStatus,
  { bg: string; text: string; dot: string; label: string }
> = {
  pending: {
    bg: 'bg-amber-50 border-amber-300',
    text: 'text-amber-900',
    dot: 'bg-amber-500 animate-pulse',
    label: 'Pending Response',
  },
  confirmed: {
    bg: 'bg-emerald-50 border-emerald-300',
    text: 'text-emerald-900',
    dot: 'bg-emerald-500',
    label: 'Confirmed',
  },
  declined: {
    bg: 'bg-rose-50 border-rose-300',
    text: 'text-rose-900',
    dot: 'bg-rose-500',
    label: 'Declined',
  },
  unanswered: {
    bg: 'bg-slate-100 border-slate-300',
    text: 'text-slate-800',
    dot: 'bg-slate-400',
    label: 'Unanswered',
  },
};

export const StatusBadge: React.FC<{ status: RequestStatus; customLabel?: string }> = ({
  status,
  customLabel,
}) => {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${style.bg} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {customLabel ?? style.label}
    </span>
  );
};
