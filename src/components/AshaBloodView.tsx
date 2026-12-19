import React, { useState } from 'react';
import {
  ArrowLeft,
  Droplets,
  Phone,
  Building2,
  Search,
  Info,
  ArrowRightCircle,
} from 'lucide-react';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  BloodComponent,
  BloodGroup,
  CaseRecord,
  DEMO_DISTRICT,
  Facility,
  FacilityRequest,
  InventoryItem,
  Profile,
} from '../types/domain';
import { createBloodCase } from '../services/relayStore';
import {
  findNextMatchingBloodCentre,
  formatClockTime,
  formatComponentLabel,
  formatTimeAgo,
} from '../utils/format';
import { StatusBadge } from './StatusBadge';
import { DirectionsLink } from './DirectionsLink';

interface AshaBloodViewProps {
  actor: Profile;
  facilities: Facility[];
  inventory: InventoryItem[];
  cases: CaseRecord[];
  requests: FacilityRequest[];
  initialBloodGroup?: BloodGroup;
  initialComponent?: BloodComponent;
  onBack: () => void;
  onChanged: () => void;
  onContactFacility: (facility: Facility) => void;
}

export const AshaBloodView: React.FC<AshaBloodViewProps> = ({
  actor,
  facilities,
  inventory,
  cases,
  requests,
  initialBloodGroup,
  initialComponent,
  onBack,
  onChanged,
  onContactFacility,
}) => {
  const [district, setDistrict] = useState(actor.district || DEMO_DISTRICT);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(initialBloodGroup ?? 'O-');
  const [component, setComponent] = useState<BloodComponent>(
    initialComponent ?? 'packed_red_cells'
  );

  const hospitals = facilities
    .filter((f) => f.facility_type === 'hospital' && f.district === district)
    .sort((a, b) => a.distance_order - b.distance_order);

  const [treatingHospitalId, setTreatingHospitalId] = useState<string>(
    hospitals[0]?.id ?? ''
  );
  const [village, setVillage] = useState('');
  const [unitsNeeded, setUnitsNeeded] = useState(2);
  const [caseNote, setCaseNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  const matchingCentres = facilities
    .filter(
      (f) =>
        f.facility_type === 'blood_centre' &&
        f.district.toLowerCase() === district.toLowerCase()
    )
    .sort((a, b) => a.distance_order - b.distance_order)
    .map((facility) => {
      const inv = inventory.find(
        (item) =>
          item.facility_id === facility.id &&
          item.item_category === 'blood' &&
          item.blood_group === bloodGroup &&
          item.component === component
      );
      return { facility, inventory: inv };
    })
    .filter((entry) => entry.inventory && entry.inventory.available && entry.inventory.units_reported > 0);

  const ashaBloodCases = cases
    .filter(
      (c) =>
        c.case_type === 'urgent_blood' &&
        (c.assigned_asha_id === actor.id || c.created_by === actor.id)
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const handleCreateBloodCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!village.trim()) {
      setError('Enter village or landmark to open the coordination case.');
      return;
    }
    if (!treatingHospitalId) {
      setError('Select the treating hospital.');
      return;
    }
    setError(null);
    setCreatedBanner(null);
    setSubmitting(true);
    try {
      const created = await createBloodCase({
        district,
        villageOrLandmark: village,
        caseNote,
        bloodGroup,
        component,
        units: unitsNeeded,
        treatingHospitalId,
        actor,
      });
      setVillage('');
      setCaseNote('');
      setCreatedBanner(
        `Case ${created.case_code} sent to treating hospital. Live blood-centre replies will appear below.`
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open blood case');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to ASHA Home
      </button>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
      <div className="min-w-0 space-y-4 lg:col-span-5">
      {/* Search Blood Centres */}
      <section className="banner-blood rounded-2xl border border-rose-200 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
            <Search className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Find Urgent Blood</h2>
            <p className="text-xs text-slate-700">
              Search blood centres by district, exact ABO/Rh group, and component.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3 rounded-xl bg-white/85 p-3.5 backdrop-blur-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700">District</label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="mt-1 min-h-[46px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-semibold text-slate-800 focus:border-teal-600 focus:outline-none sm:text-sm"
            >
              <option value="Sundargarh">Sundargarh (Demo District)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Exact ABO / Rh Blood Group
            </label>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
              {BLOOD_GROUPS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBloodGroup(bg)}
                  className={`min-h-[46px] rounded-xl text-sm font-bold transition ${
                    bloodGroup === bg
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Blood Component</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {BLOOD_COMPONENTS.map((comp) => (
                <button
                  key={comp.value}
                  type="button"
                  onClick={() => setComponent(comp.value)}
                  className={`min-h-[46px] rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
                    component === comp.value
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {comp.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Coordinate with Treating Hospital */}
      <section className="card-surface rounded-2xl border border-slate-200 p-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-teal-700" />
          <h3 className="text-base font-bold text-slate-900">
            Coordinate with Treating Hospital
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Open a case for the treating hospital so hospital staff can submit a formal blood supply
          request and you see the blood centre&apos;s live response.
        </p>

        <form onSubmit={handleCreateBloodCase} className="mt-3 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Treating Hospital *
              </label>
              <select
                value={treatingHospitalId}
                onChange={(e) => setTreatingHospitalId(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Units Needed *
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={unitsNeeded}
                onChange={(e) => setUnitsNeeded(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Village or Landmark *
            </label>
            <input
              type="text"
              required
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="e.g. Biringatoli village, postpartum referral"
              className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Short Coordination Note
            </label>
            <input
              type="text"
              value={caseNote}
              onChange={(e) => setCaseNote(e.target.value)}
              placeholder="e.g. Family en route to CHC Kutra; please request O- PRBC"
              className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          {error ? (
            <p className="rounded-lg bg-rose-50 p-2.5 text-xs font-semibold text-rose-700">
              {error}
            </p>
          ) : null}
          {createdBanner ? (
            <p className="rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
              {createdBanner}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {submitting
              ? 'Sending to Hospital...'
              : `Open Blood Case (${bloodGroup} ${formatComponentLabel(component)})`}
          </button>
        </form>
      </section>
      </div>

      <div className="min-w-0 space-y-4 lg:col-span-7">
      {/* Matching Blood Centres */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Matching Centres for {bloodGroup} {formatComponentLabel(component)} (
            {matchingCentres.length})
          </h3>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <p>
              Reported stock below is informational only and does not reserve units. Formal
              requests and compatibility/release decisions happen between the treating hospital and
              blood centre.
            </p>
          </div>
        </div>

        {matchingCentres.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-600">
            No blood centres currently report positive stock for{' '}
            <strong>
              {bloodGroup} {formatComponentLabel(component)}
            </strong>{' '}
            in {district}. Coordinate with the treating hospital or call 112.
          </div>
        ) : (
          matchingCentres.map(({ facility, inventory: inv }) => (
            <div
              key={facility.id}
              className="card-surface rounded-2xl border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-base font-bold text-slate-900">{facility.name}</h4>
                  <p className="text-xs text-slate-600">{facility.block_or_area}</p>
                </div>
                <span className="shrink-0 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
                  Reported Stock: {inv?.units_reported ?? 0} units
                </span>
              </div>

              <div className="mt-2 text-xs text-slate-600">
                Last stock update: {formatTimeAgo(inv?.updated_at)} (
                {formatClockTime(inv?.updated_at)})
                {inv?.note ? ` • ${inv.note}` : ''}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onContactFacility(facility)}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
                >
                  <Phone className="h-4 w-4 text-teal-700" />
                  Contact Centre: {facility.phone}
                </button>
                <DirectionsLink facility={facility} />
              </div>
            </div>
          ))
        )}
      </section>

      {/* Live Blood Requests for ASHA's cases */}
      <section className="space-y-2.5">
        <h3 className="text-base font-bold text-slate-900">
          Your Assigned Urgent Blood Cases ({ashaBloodCases.length})
        </h3>
        {ashaBloodCases.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
            No urgent blood cases assigned yet. Open one above or wait for a hospital-initiated
            case.
          </p>
        ) : (
          ashaBloodCases.map((c) => {
            const treatingHosp = facilities.find((f) => f.id === c.treating_hospital_id);
            const caseReqs = requests
              .filter((r) => r.case_id === c.id && r.request_type === 'blood_supply')
              .sort(
                (a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime()
              );
            const hasConfirmed = caseReqs.some((r) => r.status === 'confirmed');
            const hasDeclinedOrUnanswered = caseReqs.some(
              (r) => r.status === 'declined' || r.status === 'unanswered'
            );
            const nextCentre =
              !hasConfirmed && hasDeclinedOrUnanswered
                ? findNextMatchingBloodCentre(
                    facilities,
                    inventory,
                    caseReqs,
                    c.district,
                    c.requested_blood_group,
                    c.requested_component
                  )
                : null;

            return (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-900">
                        {c.case_code}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {c.requested_blood_group} {formatComponentLabel(c.requested_component)} •{' '}
                        {c.requested_units} units
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {c.village_or_landmark}
                    </p>
                    <p className="text-xs text-slate-600">
                      Treating Hospital: {treatingHosp?.name ?? 'Not assigned'}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500">
                    {formatTimeAgo(c.created_at)}
                  </span>
                </div>

                {caseReqs.length === 0 ? (
                  <p className="mt-2.5 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900">
                    Waiting for treating hospital staff to submit a formal blood request to a blood
                    centre.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {caseReqs.map((req) => {
                      const bc = facilities.find((f) => f.id === req.target_facility_id);
                      const reportedInv = inventory.find(
                        (i) =>
                          i.facility_id === req.target_facility_id &&
                          i.item_category === 'blood' &&
                          i.blood_group === req.requested_blood_group &&
                          i.component === req.requested_component
                      );
                      return (
                        <div
                          key={req.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <Droplets className="h-4 w-4 text-rose-600" />
                              <span className="text-sm font-bold text-slate-900">
                                {bc?.name ?? 'Blood Centre'}
                              </span>
                            </div>
                            <StatusBadge status={req.status} />
                          </div>

                          <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                            <div className="rounded-lg bg-white px-2.5 py-1.5 text-slate-700">
                              Centre Reported Stock:{' '}
                              <strong>{reportedInv?.units_reported ?? 0} units</strong>
                            </div>
                            <div className="rounded-lg bg-white px-2.5 py-1.5 text-slate-900">
                              Confirmed for This Request:{' '}
                              <strong>
                                {req.status === 'confirmed'
                                  ? `${req.confirmed_units ?? 0} units`
                                  : req.status === 'declined'
                                  ? '0 units (Declined)'
                                  : req.status === 'unanswered'
                                  ? 'Unanswered'
                                  : 'Pending'}
                              </strong>
                            </div>
                          </div>

                          {req.response_note ? (
                            <p className="mt-1.5 text-xs text-slate-700">
                              <span className="font-semibold">Centre reply:</span>{' '}
                              {req.response_note}
                            </p>
                          ) : null}

                          <p className="mt-1 text-[11px] text-slate-500">
                            Requested {formatClockTime(req.requested_at)}
                            {req.responded_at
                              ? ` • Responded ${formatClockTime(req.responded_at)}`
                              : ''}
                          </p>
                        </div>
                      );
                    })}
                    <p className="text-[11px] text-slate-500">
                      Note: Confirmation alone does not reserve units. Compatibility, release, and
                      transfer decisions stay with the hospital and blood centre.
                    </p>
                  </div>
                )}

                {nextCentre ? (
                  <div className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <div className="flex items-start gap-2">
                      <ArrowRightCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <div>
                        <span className="font-bold">Next matching centre available:</span>{' '}
                        {nextCentre.facility.name} ({nextCentre.inventory.units_reported} units
                        reported, updated {formatTimeAgo(nextCentre.inventory.updated_at)}). Notify
                        the treating hospital to request from this centre.
                        <div className="mt-2"><DirectionsLink facility={nextCentre.facility} /></div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </section>
      </div>
      </div>
    </div>
  );
};
