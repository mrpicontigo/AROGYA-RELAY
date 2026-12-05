import React, { useState } from 'react';
import { LogOut, RotateCcw, ExternalLink, UserCheck, Info, Lock } from 'lucide-react';
import { DEMO_PROFILES } from '../data/demoSeed';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { Profile, UserRole } from '../types/domain';

interface AuthBarProps {
  currentUser: Profile | null;
  onSelectDemoUser: (profile: Profile | null) => void;
  onSupabaseSignIn: (email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onResetDemoData: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  asha: 'ASHA Worker',
  hospital_staff: 'Hospital Staff',
  blood_centre_staff: 'Blood Centre',
  snake_reviewer: 'Snake Reviewer',
};

export const AuthBar: React.FC<AuthBarProps> = ({
  currentUser,
  onSelectDemoUser,
  onSupabaseSignIn,
  onSignOut,
  onResetDemoData,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      await onSupabaseSignIn(email.trim(), password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <section className="border-b border-amber-200 bg-amber-50/90">
        <div className="mx-auto max-w-4xl px-3 py-3 sm:px-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs text-amber-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <span className="font-bold">Local Demo Mode (No Supabase credentials):</span>{' '}
                Live sync works across tabs in this browser. Cross-device real-time updates and
                database RLS require Supabase credentials in <code className="rounded bg-amber-100 px-1">.env</code>.
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.open(window.location.href, '_blank')}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open 2nd Tab
              </button>
              <button
                type="button"
                onClick={onResetDemoData}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-600">Demo Account:</span>
            {DEMO_PROFILES.map((profile) => {
              const active = currentUser?.id === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onSelectDemoUser(profile)}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {profile.full_name.split(' (')[0]} · {ROLE_LABELS[profile.role]}
                  {profile.id === 'demo-hosp-rajgangpur' ? ' (SDH Rajgangpur)' : ''}
                  {profile.id === 'demo-hosp-kutra' ? ' (CHC Kutra)' : ''}
                  {profile.id === 'demo-bc-sundargarh' ? ' (Sundargarh)' : ''}
                  {profile.id === 'demo-bc-rourkela' ? ' (Rourkela)' : ''}
                </button>
              );
            })}
            {currentUser ? (
              <button
                type="button"
                onClick={() => onSelectDemoUser(null)}
                className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Sign Out
              </button>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  // Supabase Live Mode
  if (currentUser) {
    return (
      <section className="border-b border-teal-100 bg-teal-50/70">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-2 text-xs text-teal-950">
            <UserCheck className="h-4 w-4 text-teal-700" />
            <span className="font-bold">{currentUser.full_name}</span>
            <span className="rounded-full bg-teal-100 px-2 py-0.5 font-semibold text-teal-800">
              {ROLE_LABELS[currentUser.role]}
            </span>
            <span className="text-slate-600">• District: {currentUser.district}</span>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto mt-6 max-w-md px-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-slate-900">
          <Lock className="h-5 w-5 text-teal-700" />
          <h2 className="text-base font-bold">Sign in to Arogya Relay</h2>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Use your ASHA, Hospital Staff, Blood Centre, or Snake Reviewer account. Emergency{' '}
          <strong>Call 112</strong> above remains available without sign-in.
        </p>

        <form onSubmit={handleLogin} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="asha.kutra@arogyarelay.demo"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          {authError ? (
            <p className="rounded-lg bg-rose-50 p-2 text-xs font-medium text-rose-700">
              {authError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Demo Email Quick-Fill (see README for setup)
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DEMO_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => p.email && setEmail(p.email)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                {ROLE_LABELS[p.role]}: {p.email}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
