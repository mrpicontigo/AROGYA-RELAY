import React from 'react';
import { Phone, X, AlertTriangle } from 'lucide-react';
import { isForcedDemoBanner, isSupabaseConfigured } from '../lib/supabaseClient';
import { Facility } from '../types/domain';

interface ContactFacilityModalProps {
  facility: Facility | null;
  onClose: () => void;
}

export const ContactFacilityModal: React.FC<ContactFacilityModalProps> = ({
  facility,
  onClose,
}) => {
  if (!facility) return null;
  const demoSimulated = !isSupabaseConfigured || isForcedDemoBanner;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
              {facility.facility_type === 'hospital' ? 'Hospital Contact' : 'Blood Centre Contact'}
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900">{facility.name}</h2>
            <p className="text-xs text-slate-600">{facility.block_or_area}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-100 p-3.5 text-center">
          <p className="text-xs font-medium text-slate-500">Desk Phone Number</p>
          <p className="mt-0.5 text-xl font-extrabold text-slate-900">{facility.phone}</p>
        </div>

        {demoSimulated ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Demo Mode: Synthetic facility phone number. No real phone call is placed.
            </span>
          </div>
        ) : null}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
          {demoSimulated ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              <Phone className="h-4 w-4" />
              Simulated Call Ready — Close
            </button>
          ) : (
            <a
              href={`tel:${facility.phone.replace(/\s+/g, '')}`}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              <Phone className="h-4 w-4" />
              Call {facility.phone}
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
