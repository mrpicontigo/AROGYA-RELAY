import React from 'react';
import { RequestStatus } from '../types/domain';

const STATUS_STYLES: Record<RequestStatus, { bg: string; text: string; label: string }> = {
  pending: {
    bg: 'bg-amber-100 border-amber-300',
    text: 'text-amber-900',
    label: 'Pending Response',
  },
  confirmed: {
    bg: 'bg-emerald-100 border-emerald-300',
    text: 'text-emerald-900',
    label: 'Confirmed',
  },
  declined: {
    bg: 'bg-rose-100 border-rose-300',
    text: 'text-rose-900',
    label: 'Declined',
  },
  unanswered: {
    bg: 'bg-slate-200 border-slate-300',
    text: 'text-slate-800',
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
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${style.bg} ${style.text}`}
    >
      {customLabel ?? style.label}
    </span>
  );
};
