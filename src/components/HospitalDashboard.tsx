import React, { useEffect, useState } from 'react';
import {
  Building2,
  Droplets,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  ArrowRightCircle,
  Package,
  Clock,
} from 'lucide-react';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  BloodComponent,
  BloodGroup,
  CaseRecord,
  Facility,
  FacilityRequest,
  InventoryItem,
  Profile,
  SnakeWitnessObservation,
} from '../types/domain';
import {
  createBloodCase,
  markRequestUnanswered,
  respondToHospitalConfirmation,
  submitBloodSupplyRequest,
  updateHospitalAntivenomStock,
} from '../services/relayStore';
import {
  findNextMatchingBloodCentre,
  formatClockTime,
  formatComponentLabel,
  formatTimeAgo,
} from '../utils/format';
import { StatusBadge } from './StatusBadge';
import { DirectionsLink } from './DirectionsLink';

interface HospitalDashboardProps {
  actor: Profile;
  facilities: Facility[];
  inventory: InventoryItem[];
  cases: CaseRecord[];
  requests: FacilityRequest[];
  witnessObservations: SnakeWitnessObservation[];
  onChanged: () => void;
}

type HospitalTab = 'snakebite' | 'blood' | 'stock';

export const HospitalDashboard: React.FC<HospitalDashboardProps> = ({
  actor,
  facilities,
  inventory,
  cases,
  requests,
  witnessObservations,
  onChanged,
}) => {
  const [tab, setTab] = useState<HospitalTab>('snakebite');
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const myFacility = facilities.find((f) => f.id === actor.facility_id);

  // Snakebite response state per request
  const [notesByReq, setNotesByReq] = useState<Record<string, string>>({});
  const [antivenomCheckByReq, setAntivenomCheckByReq] = useState<Record<string, boolean>>({});
  const [receivingCheckByReq, setReceivingCheckByReq] = useState<Record<string, boolean>>({});

  // Blood request composer state
  const bloodCentres = facilities
    .filter((f) => f.facility_type === 'blood_centre' && f.district === actor.district)
    .sort((a, b) => a.distance_order - b.distance_order);

  const hospitalBloodCases = cases
    .filter(
      (c) =>
        c.case_type === 'urgent_blood' &&
        (c.treating_hospital_id === actor.facility_id || c.district === actor.district)
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const [selectedCaseId, setSelectedCaseId] = useState<string>(hospitalBloodCases[0]?.id ?? '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O-');
  const [component, setComponent] = useState<BloodComponent>('packed_red_cells');
  const [units, setUnits] = useState<number>(2);
  const [targetCentreId, setTargetCentreId] = useState<string>(bloodCentres[0]?.id ?? '');

  // Quick walk-in blood case creation from Hospital
  const [showNewCaseForm, setShowNewCaseForm] = useState(false);
  const [newBloodVillage, setNewBloodVillage] = useState('');
  const [newBloodNote, setNewBloodNote] = useState('');

  // Sync form fields when a live ASHA blood case arrives or selection changes
  useEffect(() => {
    if (hospitalBloodCases.length === 0) return;
    const active =
      hospitalBloodCases.find((c) => c.id === selectedCaseId) ?? hospitalBloodCases[0];
    if (!active) return;
    if (selectedCaseId !== active.id) {
      setSelectedCaseId(active.id);
    }
    if (active.requested_blood_group) setBloodGroup(active.requested_blood_group);
    if (active.requested_component) setComponent(active.requested_component);
    if (active.requested_units) setUnits(active.requested_units);
  }, [hospitalBloodCases, selectedCaseId]);

  // Own antivenom stock state
  const [asvAvailable, setAsvAvailable] = useState<boolean>(
    myFacility?.antivenom_available ?? true
  );
  const [asvVials, setAsvVials] = useState<number>(
    myFacility?.antivenom_vials_reported ?? 14
  );
  const [receivingCapable, setReceivingCapable] = useState<boolean>(
    myFacility?.receiving_capable ?? true
  );
  const [asvNote, setAsvNote] = useState<string>('');

  if (!myFacility) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        No hospital facility assigned to this staff profile.
      </div>
    );
  }

  const incomingSnakeRequests = requests
    .filter(
      (r) =>
        r.request_type === 'antivenom_receiving' && r.target_facility_id === myFacility.id
    )
    .sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime());

  const outgoingBloodRequests = requests
    .filter(
      (r) =>
        r.request_type === 'blood_supply' && r.requesting_facility_id === myFacility.id
    )
    .sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime());

  const handleSnakeResponse = async (reqId: string, decision: 'confirmed' | 'declined') => {
    setError(null);
    setStatusMsg(null);
    try {
      const confirmedAntivenom = antivenomCheckByReq[reqId] ?? true;
      const confirmedReceiving = receivingCheckByReq[reqId] ?? true;
      await respondToHospitalConfirmation({
        requestId: reqId,
        decision,
        confirmedAntivenom,
        confirmedReceiving,
        note: notesByReq[reqId] ?? '',
        actor,
      });
      setStatusMsg(
        decision === 'confirmed'
          ? 'Confirmed antivenom and receiving capability to ASHA.'
          : 'Declined request. ASHA screen will show the next matching hospital.'
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond');
    }
  };

  const handleCreateAndUseBloodCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBloodVillage.trim()) return;
    setError(null);
    try {
      const created = await createBloodCase({
        district: actor.district,
        villageOrLandmark: newBloodVillage,
        caseNote: newBloodNote,
        bloodGroup,
        component,
        units,
        treatingHospitalId: myFacility.id,
        actor,
      });
      setSelectedCaseId(created.id);
      setNewBloodVillage('');
      setNewBloodNote('');
      setStatusMsg(`Created blood case ${created.case_code}. Select a blood centre to submit.`);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create case');
    }
  };

  const handleSubmitBloodRequest = async (
    overrideCaseId?: string,
    overrideCentreId?: string,
    overrideGroup?: BloodGroup,
    overrideComp?: BloodComponent,
    overrideUnits?: number
  ) => {
    setError(null);
    setStatusMsg(null);
    const chosenCaseId = overrideCaseId || selectedCaseId || hospitalBloodCases[0]?.id;
    const chosenCentreId = overrideCentreId || targetCentreId || bloodCentres[0]?.id;
    if (!chosenCaseId) {
      setError('Select or create an urgent blood case first.');
      return;
    }
    if (!chosenCentreId) {
      setError('Select a blood centre.');
      return;
    }

    try {
      await submitBloodSupplyRequest({
        caseId: chosenCaseId,
        targetBloodCentreId: chosenCentreId,
        requestingHospitalId: myFacility.id,
        bloodGroup: overrideGroup ?? bloodGroup,
        component: overrideComp ?? component,
        units: overrideUnits ?? units,
        actor,
      });
      setStatusMsg('Blood supply request sent to blood centre.');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit blood request');
    }
  };

  const handleMarkUnanswered = async (requestId: string) => {
    setError(null);
    try {
      await markRequestUnanswered(requestId);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark unanswered');
    }
  };

  const handleSaveAntivenomStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      await updateHospitalAntivenomStock({
        facilityId: myFacility.id,
        available: asvAvailable,
        vialsReported: asvVials,
        receivingCapable,
        note: asvNote,
        actor,
      });
      setStatusMsg('Updated antivenom stock timestamp for ' + myFacility.name);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update stock');
    }
  };

  const activeSelectedCase =
    hospitalBloodCases.find((c) => c.id === selectedCaseId) ?? hospitalBloodCases[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Facility Header */}
      <div className="card-surface rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/90 to-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
                Hospital Staff Dashboard
              </p>
              <h2 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                {myFacility.name}
              </h2>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-bold text-slate-800 shadow-xs">
            Reported ASV: {myFacility.antivenom_vials_reported} vials
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={() => setTab('snakebite')}
            className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'snakebite'
                ? 'bg-teal-700 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Snakebite Requests ({incomingSnakeRequests.filter((r) => r.status === 'pending').length})
          </button>
          <button
            type="button"
            onClick={() => setTab('blood')}
            className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'blood'
                ? 'bg-rose-600 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Urgent Blood Requests ({outgoingBloodRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'stock'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            My Antivenom Stock
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      ) : null}
      {statusMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
          {statusMsg}
        </div>
      ) : null}

      {/* TAB 1: SNAKEBITE REQUESTS */}
      {tab === 'snakebite' ? (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            Incoming Snakebite Antivenom &amp; Receiving Requests
          </h3>
          {incomingSnakeRequests.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-600">
              No snakebite confirmation requests for {myFacility.name} yet.
            </div>
          ) : (
            incomingSnakeRequests.map((req) => {
              const c = cases.find((cs) => cs.id === req.case_id);
              const antivenomChecked = antivenomCheckByReq[req.id] ?? true;
              const receivingChecked = receivingCheckByReq[req.id] ?? true;

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-amber-600" />
                        <span className="text-xs font-bold text-amber-900">
                          {c?.case_code ?? 'Case'}
                        </span>
                        <span className="text-xs text-slate-500">
                          Requested {formatTimeAgo(req.requested_at)} (
                          {formatClockTime(req.requested_at)})
                        </span>
                      </div>
                      <p className="mt-1 text-base font-bold text-slate-900">
                        {c?.village_or_landmark ?? 'Unknown village'}
                      </p>
                      {c?.case_note ? (
                        <p className="mt-0.5 text-sm text-slate-700">{c.case_note}</p>
                      ) : null}
                      {c ? (
                        <div className="mt-2 rounded-xl border border-sky-200 bg-sky-50 p-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-sky-900">
                            Handover Summary
                          </p>
                          {c.handover_summary ? (
                            <>
                              <p className="mt-1 text-xs leading-relaxed text-slate-800">
                                {c.handover_summary}
                              </p>
                              <p className="mt-1 text-[10px] font-semibold text-slate-600">
                                {c.handover_mode === 'ai'
                                  ? 'AI-assisted server summary'
                                  : 'Non-AI fallback summary'}
                              </p>
                            </>
                          ) : (
                            <p className="mt-1 text-xs text-slate-700">
                              Not generated yet. Original case: {c.village_or_landmark}; case note:{' '}
                              {c.case_note || 'Missing'}
                            </p>
                          )}
                          <p className="mt-1 text-[10px] text-slate-600">
                            Witness observations:{' '}
                            {witnessObservations.filter((observation) => observation.case_id === c.id)
                              .length
                              ? witnessObservations.filter(
                                  (observation) => observation.case_id === c.id
                                ).length
                              : 'Missing'}
                          </p>
                        </div>
                      ) : null}
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  {req.status === 'pending' ? (
                    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800">
                          <input
                            type="checkbox"
                            checked={antivenomChecked}
                            onChange={(e) =>
                              setAntivenomCheckByReq((prev) => ({
                                ...prev,
                                [req.id]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-teal-700"
                          />
                          Antivenom (ASV) in stock
                        </label>
                        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800">
                          <input
                            type="checkbox"
                            checked={receivingChecked}
                            onChange={(e) =>
                              setReceivingCheckByReq((prev) => ({
                                ...prev,
                                [req.id]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-teal-700"
                          />
                          Emergency bay ready to receive patient
                        </label>
                      </div>

                      <input
                        type="text"
                        value={notesByReq[req.id] ?? ''}
                        onChange={(e) =>
                          setNotesByReq((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Optional response note (e.g. 14 ASV vials ready, duty MO alerted)"
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                      />

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => void handleSnakeResponse(req.id, 'confirmed')}
                          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Confirm Antivenom &amp; Receiving
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSnakeResponse(req.id, 'declined')}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800 hover:bg-rose-100"
                        >
                          <XCircle className="h-4 w-4" />
                          Decline
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      <p>
                        <strong>Antivenom:</strong> {req.confirmed_antivenom ? 'Yes' : 'No'} •{' '}
                        <strong>Receiving:</strong> {req.confirmed_receiving ? 'Yes' : 'No'}
                      </p>
                      {req.response_note ? (
                        <p className="mt-1">
                          <strong>Note:</strong> {req.response_note}
                        </p>
                      ) : null}
                      {req.responded_at ? (
                        <p className="mt-1 text-slate-500">
                          Updated {formatTimeAgo(req.responded_at)} (
                          {formatClockTime(req.responded_at)})
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      ) : null}

      {/* TAB 2: URGENT BLOOD REQUESTS */}
      {tab === 'blood' ? (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
          {/* Submit a blood request */}
          <div className="card-surface min-w-0 rounded-2xl border border-slate-200 p-4 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Droplets className="h-5 w-5 text-rose-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Submit Blood Request to Blood Centre
                </h3>
              </div>
              {hospitalBloodCases.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowNewCaseForm((prev) => !prev)}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {showNewCaseForm ? 'Cancel New Case' : '+ New Blood Case'}
                </button>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Select an ASHA/hospital blood case, exact ABO/Rh group, component, units, and
              receiving blood centre.
            </p>

            {hospitalBloodCases.length === 0 || showNewCaseForm ? (
              <form
                onSubmit={(e) => {
                  void handleCreateAndUseBloodCase(e);
                  setShowNewCaseForm(false);
                }}
                className="mt-3 space-y-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5"
              >
                <p className="text-xs font-bold text-slate-800">
                  {hospitalBloodCases.length === 0
                    ? 'No active blood case yet — open one to link ASHA & blood centre:'
                    : 'Open an additional urgent blood case for this hospital:'}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={newBloodVillage}
                    onChange={(e) => setNewBloodVillage(e.target.value)}
                    placeholder="Village / Ward (e.g. Kutra Block)"
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newBloodNote}
                    onChange={(e) => setNewBloodNote(e.target.value)}
                    placeholder="Short clinical context (optional)"
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Create Urgent Blood Case
                </button>
              </form>
            ) : null}

            {hospitalBloodCases.length > 0 ? (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Active Patient Case
                  </label>
                  <select
                    value={activeSelectedCase?.id ?? ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedCaseId(nextId);
                      const found = hospitalBloodCases.find((c) => c.id === nextId);
                      if (found?.requested_blood_group) setBloodGroup(found.requested_blood_group);
                      if (found?.requested_component) setComponent(found.requested_component);
                      if (found?.requested_units) setUnits(found.requested_units);
                    }}
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {hospitalBloodCases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.case_code} — {c.village_or_landmark} ({c.requested_blood_group}{' '}
                        {formatComponentLabel(c.requested_component)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      ABO/Rh Group
                    </label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                      className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Component</label>
                    <select
                      value={component}
                      onChange={(e) => setComponent(e.target.value as BloodComponent)}
                      className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {BLOOD_COMPONENTS.map((comp) => (
                        <option key={comp.value} value={comp.value}>
                          {comp.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Units</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={units}
                      onChange={(e) => setUnits(Math.max(1, Number(e.target.value) || 1))}
                      className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Receiving Blood Centre
                  </label>
                  <select
                    value={targetCentreId}
                    onChange={(e) => setTargetCentreId(e.target.value)}
                    className="mt-1 min-h-[46px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                  >
                    {bloodCentres.map((bc) => {
                      const inv = inventory.find(
                        (i) =>
                          i.facility_id === bc.id &&
                          i.item_category === 'blood' &&
                          i.blood_group === bloodGroup &&
                          i.component === component
                      );
                      return (
                        <option key={bc.id} value={bc.id}>
                          {bc.name} — Reported: {inv?.units_reported ?? 0} units (
                          {inv ? formatTimeAgo(inv.updated_at) : 'no stock row'})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSubmitBloodRequest()}
                  className="min-h-[48px] w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
                >
                  Submit Blood Request ({bloodGroup} {formatComponentLabel(component)} × {units})
                </button>
              </div>
            ) : null}
          </div>

          {/* Outgoing Blood Requests & Live Responses */}
          <div className="min-w-0 space-y-2.5 lg:col-span-7">
            <h3 className="text-base font-bold text-slate-900">
              Submitted Blood Requests ({outgoingBloodRequests.length})
            </h3>
            <p className="text-xs text-slate-600">
              Confirmation alone does not reserve units. Compatibility, release, and transfer
              decisions stay with the hospital and blood centre.
            </p>

            {outgoingBloodRequests.map((req) => {
              const bc = facilities.find((f) => f.id === req.target_facility_id);
              const c = cases.find((cs) => cs.id === req.case_id);
              const reportedInv = inventory.find(
                (i) =>
                  i.facility_id === req.target_facility_id &&
                  i.item_category === 'blood' &&
                  i.blood_group === req.requested_blood_group &&
                  i.component === req.requested_component
              );

              const sameCaseReqs = outgoingBloodRequests.filter((r) => r.case_id === req.case_id);
              const caseHasConfirmed = sameCaseReqs.some((r) => r.status === 'confirmed');
              const isLatestForCase = sameCaseReqs[0]?.id === req.id;
              const nextMatch =
                isLatestForCase &&
                !caseHasConfirmed &&
                (req.status === 'declined' || req.status === 'unanswered')
                  ? findNextMatchingBloodCentre(
                      facilities,
                      inventory,
                      sameCaseReqs,
                      actor.district,
                      req.requested_blood_group,
                      req.requested_component
                    )
                  : null;

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        {c?.case_code ?? 'Case'} • {c?.village_or_landmark ?? ''}
                      </p>
                      <h4 className="text-base font-bold text-slate-900">
                        {bc?.name ?? 'Blood Centre'}
                      </h4>
                      <p className="text-xs font-semibold text-rose-800">
                        Requested: {req.requested_blood_group}{' '}
                        {formatComponentLabel(req.requested_component)} × {req.requested_units}{' '}
                        units
                      </p>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
                      Centre Reported Stock:{' '}
                      <strong>{reportedInv?.units_reported ?? 0} units</strong> (updated{' '}
                      {formatTimeAgo(reportedInv?.updated_at)})
                    </div>
                    <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-900">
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
                    <p className="mt-2 text-xs text-slate-700">
                      <strong>Blood centre reply:</strong> {req.response_note}
                    </p>
                  ) : null}

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      Requested {formatClockTime(req.requested_at)}
                      {req.responded_at ? ` • Updated ${formatClockTime(req.responded_at)}` : ''}
                    </span>
                    {req.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkUnanswered(req.id)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Clock className="h-3 w-3" />
                        Mark Unanswered (Demo)
                      </button>
                    ) : null}
                  </div>

                  {nextMatch ? (
                    <div className="mt-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-amber-900">
                            Next Matching Blood Centre
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {nextMatch.facility.name}
                          </p>
                          <p className="text-xs text-slate-700">
                            Reported stock: {nextMatch.inventory.units_reported} units (updated{' '}
                            {formatTimeAgo(nextMatch.inventory.updated_at)})
                          </p>
                          <div className="mt-2"><DirectionsLink facility={nextMatch.facility} /></div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleSubmitBloodRequest(
                              req.case_id,
                              nextMatch.facility.id,
                              req.requested_blood_group ?? bloodGroup,
                              req.requested_component ?? component,
                              req.requested_units ?? units
                            )
                          }
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
                        >
                          <ArrowRightCircle className="h-4 w-4" />
                          Request Next Centre
                        </button>
                      </div>
                    </div>
                  ) : isLatestForCase &&
                    !caseHasConfirmed &&
                    (req.status === 'declined' || req.status === 'unanswered') ? (
                    <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
                      <strong>No untried matching blood centres remain in {actor.district}.</strong>{' '}
                      Contact blood centres directly by phone or escalate to adjacent district
                      centres / 112.
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* TAB 3: OWN ANTIVENOM STOCK */}
      {tab === 'stock' ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-bold text-slate-900">
              Update Antivenom Stock ({myFacility.name})
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Authorized staff can only update stock for their own hospital.
          </p>

          <form onSubmit={handleSaveAntivenomStock} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={asvAvailable}
                  onChange={(e) => setAsvAvailable(e.target.checked)}
                  className="h-4 w-4 accent-teal-700"
                />
                Antivenom Available
              </label>

              <label className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={receivingCapable}
                  onChange={(e) => setReceivingCapable(e.target.checked)}
                  className="h-4 w-4 accent-teal-700"
                />
                Receiving Snakebite Patients
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Reported ASV Vials Count
              </label>
              <input
                type="number"
                min={0}
                value={asvVials}
                onChange={(e) => setAsvVials(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Stock Note</label>
              <input
                type="text"
                value={asvNote}
                onChange={(e) => setAsvNote(e.target.value)}
                placeholder="e.g. Verified morning cold-chain count"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              Save Antivenom Stock Update
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
};
