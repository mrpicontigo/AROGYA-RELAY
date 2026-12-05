import React from 'react';
import { PhoneCall, RefreshCw, Wifi, WifiOff, ShieldAlert } from 'lucide-react';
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
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Arogya Relay
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isSupabaseConfigured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {isSupabaseConfigured ? 'LIVE SYNC' : 'DEMO MODE'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                {isOnline ? (
                  <>
                    <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-rose-600" />
                    <span className="font-medium text-rose-700">Offline</span>
                  </>
                )}
              </span>
              <span>•</span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={isSyncing}
                className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-900 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Always-visible Call 112 button — accessible without sign-in */}
        <button
          type="button"
          onClick={onCall112}
          className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 active:scale-[0.98]"
        >
          <PhoneCall className="h-4 w-4" />
          <span>Call 112</span>
        </button>
      </div>
    </header>
  );
};
