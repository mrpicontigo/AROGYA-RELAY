import React from 'react';
import { PhoneCall, RefreshCw, Wifi, WifiOff, HeartPulse } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabaseClient';

interface EmergencyHeaderProps {
  isOnline: boolean;
  isSyncing: boolean;
  onRefresh: () => void;
  onCall112: () => void;
}

export const EmergencyHeader: React.FC<EmergencyHeaderProps> = ({
  isOnline,
  isSyncing,
  onRefresh,
  onCall112,
}) => {
  return (
    <header className="glass-panel sticky top-0 z-30 border-b border-slate-200/80 shadow-xs">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-800 text-white shadow-md shadow-teal-900/15 ring-1 ring-white/25">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                Arogya Relay
              </h1>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ring-1 sm:text-[11px] ${
                  isSupabaseConfigured
                    ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                    : 'bg-amber-50 text-amber-900 ring-amber-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isSupabaseConfigured ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {isSupabaseConfigured ? 'LIVE SYNC' : 'DEMO MODE'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                {isOnline ? (
                  <>
                    <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="font-medium text-slate-700">Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-rose-600" />
                    <span className="font-semibold text-rose-700">Offline</span>
                  </>
                )}
              </span>
              <span aria-hidden="true">•</span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={isSyncing}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-md px-1 font-semibold text-teal-700 transition hover:bg-teal-50 hover:text-teal-900 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Always-visible Call 112 button — accessible without sign-in */}
        <button
          type="button"
          onClick={onCall112}
          className="emergency-pulse inline-flex min-h-[46px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-3.5 py-2 text-sm font-extrabold text-white shadow-md shadow-rose-900/20 ring-1 ring-rose-500 transition hover:from-rose-700 hover:to-red-700 active:scale-[0.97] sm:gap-2 sm:px-4"
        >
          <PhoneCall className="h-4 w-4 shrink-0" />
          <span>Call 112</span>
        </button>
      </div>
    </header>
  );
};
