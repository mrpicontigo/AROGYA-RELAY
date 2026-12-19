import React, { useState } from 'react';
import { ShieldAlert, Droplets, ChevronRight, Camera, Building2, ArrowLeft } from 'lucide-react';
import {
  BloodComponent,
  BloodGroup,
  CaseRecord,
  Facility,
  FacilityRequest,
  InventoryItem,
  Profile,
  SnakePhotoReview,
  SnakeWitnessObservation,
} from '../types/domain';
import { formatComponentLabel, formatTimeAgo } from '../utils/format';
import { AshaSnakebiteView } from './AshaSnakebiteView';
import { AshaBloodView } from './AshaBloodView';
import { StatusBadge } from './StatusBadge';
import { DirectionsLink } from './DirectionsLink';

interface AshaDashboardProps {
  actor: Profile;
  facilities: Facility[];
  inventory: InventoryItem[];
  cases: CaseRecord[];
  requests: FacilityRequest[];
  reviews: SnakePhotoReview[];
  witnessObservations: SnakeWitnessObservation[];
  onChanged: () => void;
  onContactFacility: (facility: Facility) => void;
}

type AshaScreen = 'home' | 'snakebite' | 'blood' | 'animalbite';

export const AshaDashboard: React.FC<AshaDashboardProps> = ({
  actor,
  facilities,
  inventory,
  cases,
  requests,
  reviews,
  witnessObservations,
  onChanged,
  onContactFacility,
}) => {
  const [screen, setScreen] = useState<AshaScreen>('home');
  const [activeSnakeCaseId, setActiveSnakeCaseId] = useState<string | null>(null);
  const [initialBloodFilter, setInitialBloodFilter] = useState<{
    group?: BloodGroup;
    component?: BloodComponent;
  }>({});

  const activeSnakeCase =
    activeSnakeCaseId ? cases.find((c) => c.id === activeSnakeCaseId) ?? null : null;

  if (screen === 'animalbite') {
    const hospitals = facilities.filter((facility) =>
      facility.facility_type === 'hospital' && facility.district === actor.district
    ).sort((a, b) => a.distance_order - b.distance_order);
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setScreen('home')} className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-teal-800"><ArrowLeft className="h-4 w-4" /> Back</button>
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <h2 className="text-xl font-bold text-slate-900">Animal bite: find care</h2>
          <p className="mt-2 text-sm text-slate-800">Seek medical care promptly after an animal bite or scratch. A clinician can assess whether rabies vaccination or other care is needed. Do not delay care while searching.</p>
          <p className="mt-2 text-sm font-semibold text-amber-950">Vaccine availability is not tracked yet. Contact a facility to confirm availability; this list does not indicate that vaccines are in stock.</p>
        </section>
        <h3 className="font-bold text-slate-900">Hospitals in {actor.district}</h3>
        {hospitals.length === 0 ? <p>No hospitals are listed for this district. Seek medical care without waiting for this list.</p> : hospitals.map((facility) => (
          <div key={facility.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h4 className="font-bold text-slate-900">{facility.name}</h4>
            <p className="mt-1 text-sm text-slate-600">{facility.block_or_area}</p>
            <p className="mt-2 text-sm font-semibold text-amber-800">Vaccine availability: unknown</p>
            <button type="button" onClick={() => onContactFacility(facility)} className="mt-3 min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-2 font-bold text-white sm:w-auto">Contact facility</button>
            <span className="ml-2 inline-flex"><DirectionsLink facility={facility} /></span>
          </div>
        ))}
      </div>
    );
  }

  if (screen === 'snakebite') {
    return (
      <AshaSnakebiteView
        actor={actor}
        activeCase={activeSnakeCase}
        facilities={facilities}
        requests={requests}
        reviews={reviews}
        witnessObservations={witnessObservations}
        onCaseCreated={(created) => setActiveSnakeCaseId(created.id)}
        onBack={() => {
          setActiveSnakeCaseId(null);
          setScreen('home');
        }}
        onChanged={onChanged}
        onContactFacility={onContactFacility}
      />
    );
  }

  if (screen === 'blood') {
    return (
      <AshaBloodView
        actor={actor}
        facilities={facilities}
        inventory={inventory}
        cases={cases}
        requests={requests}
        initialBloodGroup={initialBloodFilter.group}
        initialComponent={initialBloodFilter.component}
        onBack={() => {
          setInitialBloodFilter({});
          setScreen('home');
        }}
        onChanged={onChanged}
        onContactFacility={onContactFacility}
      />
    );
  }

  const myCases = cases
    .filter((c) => c.created_by === actor.id || c.assigned_asha_id === actor.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <div className="dashboard-home">
      <div className="dashboard-intro">
        <div><p className="eyebrow">FIELD WORKER PORTAL <span> / </span> {actor.district.toUpperCase()}</p><h1>Healthcare coordination dashboard</h1><p>Find a facility, submit a request and monitor responses.</p></div>
        <div className="dashboard-intro-aside"><span>YOUR WORKSPACE</span><strong>ASHA field console</strong><small>{actor.district} district</small></div>
      </div>
      <div className="section-heading"><div><p className="eyebrow">SERVICE DIRECTORY</p><h2>Select a service</h2><p>Choose the type of assistance required.</p></div><span className="section-heading-meta">03 SERVICES</span></div>
      <div className="service-grid">
        <button
          type="button"
          onClick={() => {
            setActiveSnakeCaseId(null);
            setScreen('snakebite');
          }}
          className="service-card"
        >
          <div className="service-card-top"><span className="service-card-number">01 / URGENT CARE</span>
            <div className="service-card-icon">
              <ShieldAlert className="h-6 w-6" />
            </div>
          </div>
          <div><span className="service-card-title">Snakebite</span><span className="service-card-description">Find hospitals, request receiving confirmation and share a photo for review.</span></div>
          <span className="service-card-link">Find snakebite care <ChevronRight size={17}/></span>
        </button>

        <button type="button" onClick={() => setScreen('animalbite')} className="service-card">
          <div className="service-card-top"><span className="service-card-number">02 / FIND CARE</span><div className="service-card-icon"><ShieldAlert className="h-6 w-6" /></div></div>
          <div><span className="service-card-title">Animal bites</span><span className="service-card-description">Find a hospital and ask about vaccine availability after an animal bite.</span></div>
          <span className="service-card-link">Find animal bite care <ChevronRight size={17}/></span>
        </button>

        <button
          type="button"
          onClick={() => setScreen('blood')}
          className="service-card"
        >
          <div className="service-card-top"><span className="service-card-number">03 / BLOOD SERVICES</span>
            <div className="service-card-icon">
              <Droplets className="h-6 w-6" />
            </div>
          </div>
          <div><span className="service-card-title">Find blood</span><span className="service-card-description">Search reported blood stock and coordinate with a treating hospital.</span></div>
          <span className="service-card-link">Find blood services <ChevronRight size={17}/></span>
        </button>
      </div>

      {/* Active Cases & Live Updates */}
      <section className="case-section space-y-2.5">
        <div className="section-heading"><div><p className="eyebrow">YOUR ACTIVITY</p><h2>Active cases</h2><p>Follow requests and responses from your facilities.</p></div><span className="case-count">{myCases.length} {myCases.length === 1 ? 'CASE' : 'CASES'}</span></div>

        {myCases.length === 0 ? (
          <div className="case-empty">
            <Building2 size={21} aria-hidden="true"/><div><strong>No active cases yet</strong><p>New requests and facility responses will appear here.</p></div>
          </div>
        ) : (
          myCases.map((c) => {
            const caseReqs = requests.filter((r) => r.case_id === c.id);
            const latestReq = caseReqs[0];
            const publishedReview = reviews.find(
              (r) => r.case_id === c.id && r.published_to_asha
            );
            const pendingReview = reviews.find(
              (r) => r.case_id === c.id && !r.published_to_asha
            );

            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  if (c.case_type === 'snakebite') {
                    setActiveSnakeCaseId(c.id);
                    setScreen('snakebite');
                  } else {
                    setInitialBloodFilter({
                      group: c.requested_blood_group ?? undefined,
                      component: c.requested_component ?? undefined,
                    });
                    setScreen('blood');
                  }
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-teal-400"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        c.case_type === 'snakebite'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-rose-100 text-rose-900'
                      }`}
                    >
                      {c.case_code} • {c.case_type === 'snakebite' ? 'Snakebite' : 'Urgent Blood'}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatTimeAgo(c.created_at)}
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>

                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {c.village_or_landmark}
                </p>

                {c.case_type === 'urgent_blood' ? (
                  <p className="mt-0.5 text-xs font-medium text-rose-800">
                    {c.requested_blood_group} {formatComponentLabel(c.requested_component)} •{' '}
                    {c.requested_units} units
                  </p>
                ) : null}

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {latestReq ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-800">
                      <Building2 className="h-3.5 w-3.5 text-teal-700" />
                      <span>
                        {facilities.find((f) => f.id === latestReq.target_facility_id)?.name ??
                          'Facility'}
                        :
                      </span>
                      <StatusBadge status={latestReq.status} />
                    </span>
                  ) : null}

                  {publishedReview ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-900">
                      <Camera className="h-3.5 w-3.5" />
                      Reviewer: {publishedReview.reviewer_result}
                    </span>
                  ) : pendingReview ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      <Camera className="h-3.5 w-3.5" />
                      Photo awaiting reviewer
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })
        )}
      </section>
    </div>
  );
};
