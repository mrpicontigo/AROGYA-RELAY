import { useCallback, useEffect, useState } from 'react';
import { PhoneCall, ShieldCheck } from 'lucide-react';
import { DEMO_PROFILES, createInitialDemoDataset } from './data/demoSeed';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import {
  fetchAppDataset,
  resetLocalDemoDataset,
  subscribeDemoUpdates,
} from './services/relayStore';
import { AppDataset, Facility, Profile } from './types/domain';
import { EmergencyHeader } from './components/EmergencyHeader';
import { Call112Modal } from './components/Call112Modal';
import { ContactFacilityModal } from './components/ContactFacilityModal';
import { AuthBar } from './components/AuthBar';
import { AshaDashboard } from './components/AshaDashboard';
import { HospitalDashboard } from './components/HospitalDashboard';
import { BloodCentreDashboard } from './components/BloodCentreDashboard';
import { SnakeReviewerDashboard } from './components/SnakeReviewerDashboard';

const DEMO_USER_STORAGE_KEY = 'arogya_relay_demo_user_id_v1';

export function App() {
  const [dataset, setDataset] = useState<AppDataset>(() => createInitialDemoDataset());
  const [currentUser, setCurrentUser] = useState<Profile | null>(() => {
    if (isSupabaseConfigured) return null;
    const savedId = sessionStorage.getItem(DEMO_USER_STORAGE_KEY);
    if (savedId === 'signed_out') return null;
    return DEMO_PROFILES.find((p) => p.id === savedId) ?? DEMO_PROFILES[0];
  });

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [call112Open, setCall112Open] = useState<boolean>(false);
  const [contactFacility, setContactFacility] = useState<Facility | null>(null);

  const refreshData = useCallback(async () => {
    if (isSupabaseConfigured && !currentUser) return;
    setIsSyncing(true);
    setLoadError(null);
    try {
      const next = await fetchAppDataset();
      setDataset(next);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to refresh state');
    } finally {
      setIsSyncing(false);
    }
  }, [currentUser]);

  // Initial load + refresh when currentUser changes
  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Refresh saved state on network reconnect & window focus
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void refreshData();
    };
    const handleOffline = () => setIsOnline(false);
    const handleFocus = () => {
      if (navigator.onLine) void refreshData();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshData]);

  // Supabase Auth session listener
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const sb = supabase;

    const loadProfile = async (userId: string) => {
      const { data, error } = await sb
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (!error && data) {
        setCurrentUser(data as Profile);
      }
    };

    void sb.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void loadProfile(data.session.user.id);
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void loadProfile(session.user.id);
      } else {
        setCurrentUser(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Live Updates: Supabase Realtime OR Demo cross-tab BroadcastChannel
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return subscribeDemoUpdates(() => {
        void refreshData();
      });
    }

    if (!currentUser) return;
    const sb = supabase;

    const channel = sb
      .channel('arogya-relay-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'facilities' }, () => {
        void refreshData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory' }, () => {
        void refreshData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cases' }, () => {
        void refreshData();
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'facility_requests' },
        () => {
          void refreshData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'snake_photo_reviews' },
        () => {
          void refreshData();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void refreshData();
        }
      });

    return () => {
      void sb.removeChannel(channel);
    };
  }, [currentUser, refreshData]);

  const handleSelectDemoUser = (profile: Profile | null) => {
    if (profile) {
      sessionStorage.setItem(DEMO_USER_STORAGE_KEY, profile.id);
    } else {
      sessionStorage.setItem(DEMO_USER_STORAGE_KEY, 'signed_out');
    }
    setCurrentUser(profile);
  };

  const handleSupabaseSignIn = async (email: string, password: string) => {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUser(null);
  };

  const handleResetDemoData = () => {
    const fresh = resetLocalDemoDataset();
    setDataset(fresh);
  };

  const activeVillageContext = dataset.cases[0]?.village_or_landmark;

  return (
    <div className="min-h-screen bg-slate-50 pb-12 text-slate-900">
      <EmergencyHeader
        isOnline={isOnline}
        isSyncing={isSyncing}
        onRefresh={() => void refreshData()}
        onCall112={() => setCall112Open(true)}
      />

      <AuthBar
        currentUser={currentUser}
        onSelectDemoUser={handleSelectDemoUser}
        onSupabaseSignIn={handleSupabaseSignIn}
        onSignOut={handleSignOut}
        onResetDemoData={handleResetDemoData}
      />

      <main className="mx-auto max-w-4xl px-3 py-4 sm:px-4">
        {loadError ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {loadError}
          </div>
        ) : null}

        {!currentUser ? (
          !isSupabaseConfigured ? (
            <div className="mx-auto mt-4 max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                <PhoneCall className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-base font-bold text-slate-900">
                Signed Out — Call 112 Remains Ready
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Emergency <strong>Call 112</strong> in the top bar works without sign-in. Choose a
                demo account above or below to coordinate hospital or blood requests.
              </p>
              <button
                type="button"
                onClick={() => handleSelectDemoUser(DEMO_PROFILES[0])}
                className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
              >
                <ShieldCheck className="h-4 w-4" />
                Sign In as Demo ASHA Worker
              </button>
            </div>
          ) : null
        ) : currentUser.role === 'asha' ? (
          <AshaDashboard
            actor={currentUser}
            facilities={dataset.facilities}
            inventory={dataset.inventory}
            cases={dataset.cases}
            requests={dataset.facilityRequests}
            reviews={dataset.snakePhotoReviews}
            onChanged={() => void refreshData()}
            onContactFacility={(f) => setContactFacility(f)}
          />
        ) : currentUser.role === 'hospital_staff' ? (
          <HospitalDashboard
            actor={currentUser}
            facilities={dataset.facilities}
            inventory={dataset.inventory}
            cases={dataset.cases}
            requests={dataset.facilityRequests}
            onChanged={() => void refreshData()}
          />
        ) : currentUser.role === 'blood_centre_staff' ? (
          <BloodCentreDashboard
            actor={currentUser}
            facilities={dataset.facilities}
            inventory={dataset.inventory}
            cases={dataset.cases}
            requests={dataset.facilityRequests}
            onChanged={() => void refreshData()}
          />
        ) : (
          <SnakeReviewerDashboard
            actor={currentUser}
            cases={dataset.cases}
            reviews={dataset.snakePhotoReviews}
            onChanged={() => void refreshData()}
          />
        )}
      </main>

      <Call112Modal
        open={call112Open}
        onClose={() => setCall112Open(false)}
        villageContext={activeVillageContext}
      />

      <ContactFacilityModal
        facility={contactFacility}
        onClose={() => setContactFacility(null)}
      />
    </div>
  );
}

export default App;
