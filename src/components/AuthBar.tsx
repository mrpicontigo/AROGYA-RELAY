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

const DEMO_SHORT_LABELS: Record<string, string> = {
  'demo-asha-1': 'ASHA (Kutra)',
  'demo-hosp-kutra': 'Hosp: CHC Kutra',
  'demo-hosp-rajgangpur': 'Hosp: SDH Rajgangpur',
  'demo-bc-sundargarh': 'Blood: Sundargarh',
  'demo-bc-rourkela': 'Blood: Rourkela',
  'demo-reviewer-1': 'Snake Reviewer',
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
      <section className="demo-toolbar border-b border-amber-200 bg-amber-50/90">
        <div className="mx-auto max-w-5xl px-3 py-2.5 sm:px-5 sm:py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-2 text-xs text-amber-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="min-w-0">
                <span className="font-bold">Prototype workspace.</span>{' '}
                Use the role selector to try each part of the service. Data stays in this browser.
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.open(window.location.href, '_blank')}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open 2nd Tab
              </button>
              <button
                type="button"
                onClick={onResetDemoData}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo
              </button>
            </div>
          </div>

          {/* Mobile: compact single-row role selector so main actions stay above the fold */}
          <div className="mt-2.5 flex items-center gap-2 sm:hidden">
            <label htmlFor="mobile-demo-role" className="shrink-0 text-xs font-semibold text-slate-700">
              Account:
            </label>
            <select
              id="mobile-demo-role"
              value={currentUser?.id ?? ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  onSelectDemoUser(null);
                  return;
                }
                const found = DEMO_PROFILES.find((p) => p.id === val) ?? null;
                onSelectDemoUser(found);
              }}
              className="min-h-[44px] w-full min-w-0 rounded-xl border border-amber-300 bg-white px-3 py-2 text-base font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {DEMO_PROFILES.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {DEMO_SHORT_LABELS[profile.id] ?? profile.full_name}
                </option>
              ))}
              <option value="">Signed Out (Test 112)</option>
            </select>
          </div>

          {/* Tablet/Laptop: 1-tap role switcher pills */}
          <div className="mt-2.5 hidden flex-wrap items-center gap-1.5 sm:flex">
            <span className="mr-1 text-xs font-semibold text-slate-600">Switch Demo Role:</span>
            {DEMO_PROFILES.map((profile) => {
              const active = currentUser?.id === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onSelectDemoUser(profile)}
                  className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {DEMO_SHORT_LABELS[profile.id] ?? `${profile.full_name} · ${ROLE_LABELS[profile.role]}`}
                </button>
              );
            })}
            {currentUser ? (
              <button
                type="button"
                onClick={() => onSelectDemoUser(null)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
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
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-teal-950">
            <UserCheck className="h-4 w-4 shrink-0 text-teal-700" />
            <span className="truncate font-bold">{currentUser.full_name}</span>
            <span className="rounded-full bg-teal-100 px-2 py-0.5 font-semibold text-teal-800">
              {ROLE_LABELS[currentUser.role]}
            </span>
            <span className="text-slate-600">• District: {currentUser.district}</span>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="login-layout service-container">
      <div className="login-intro"><p className="eyebrow">A CONNECTED HEALTHCARE NETWORK</p><h1>Better coordination.<br />Better access to care.</h1><p>A shared space for field workers and facilities to coordinate urgent healthcare requests.</p><div className="login-intro-note"><span>01</span><p>Connect with facilities<br/><strong>Track a request from start to finish.</strong></p></div><div className="login-intro-note"><span>02</span><p>Built for the field<br/><strong>Access essential information wherever you work.</strong></p></div></div>
      <div className="login-card">
        <div className="flex items-center gap-2 text-slate-900">
          <Lock className="h-5 w-5 text-teal-700" />
          <h2 className="text-xl font-bold">Sign in to your account</h2>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          For ASHA workers, hospital staff, blood centres and reviewers. Emergency <strong>112</strong> remains available without signing in.
        </p>

        <form onSubmit={handleLogin} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-600 focus:outline-none sm:text-sm"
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
              className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-600 focus:outline-none sm:text-sm"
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

        <details className="mt-4 border-t border-slate-100 pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-teal-800">Test account shortcuts</summary>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Demo Email Quick-Fill (see README for setup)
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DEMO_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => p.email && setEmail(p.email)}
                className="max-w-full truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                {ROLE_LABELS[p.role]}: {p.email}
              </button>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
};
