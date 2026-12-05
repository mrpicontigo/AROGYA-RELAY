import React from 'react';
import { PhoneCall, AlertTriangle, X } from 'lucide-react';
import { isForcedDemoBanner, isSupabaseConfigured } from '../lib/supabaseClient';

interface Call112ModalProps {
  open: boolean;
  onClose: () => void;
  villageContext?: string;
}

export const Call112Modal: React.FC<Call112ModalProps> = ({
  open,
  onClose,
  villageContext,
}) => {
  if (!open) return null;

  const demoSimulated = !isSupabaseConfigured || isForcedDemoBanner;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-112-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700">
              <PhoneCall className="h-6 w-6" />
            </div>
            <div>
              <h2 id="call-112-title" className="text-lg font-bold text-slate-900">
                Emergency Number 112
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Available without sign-in
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              {demoSimulated ? (
                <>
                  <p className="font-semibold">
                    Demo Mode: Simulated 112 Call (no real call placed)
                  </p>
                  <p className="mt-1 text-xs text-amber-900">
                    In field deployment on an Android phone, this button opens the phone dialer for{' '}
                    <strong>112</strong> immediately—even when offline or signed out.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold">Ready to dial India Emergency 112</p>
                  <p className="mt-1 text-xs text-amber-900">
                    Tap Dial 112 below to place a call from your device.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        {villageContext ? (
          <div className="mt-3 rounded-xl bg-slate-100 p-3 text-xs text-slate-700">
            <span className="font-semibold">Location note to share with operator:</span>{' '}
            {villageContext}
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          {!demoSimulated ? (
            <a
              href="tel:112"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white hover:bg-rose-700"
            >
              <PhoneCall className="h-4 w-4" />
              Dial 112 Now
            </a>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white hover:bg-rose-700"
            >
              <PhoneCall className="h-4 w-4" />
              Simulated 112 Call Logged — Close
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
