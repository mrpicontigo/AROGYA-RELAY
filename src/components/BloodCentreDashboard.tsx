import React, { useState } from 'react';
import { Droplets, CheckCircle2, XCircle, Package } from 'lucide-react';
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
} from '../types/domain';
import { respondToBloodRequest, updateBloodStock } from '../services/relayStore';
import { formatClockTime, formatComponentLabel, formatTimeAgo } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface BloodCentreDashboardProps {
  actor: Profile;
  facilities: Facility[];
  inventory: InventoryItem[];
  cases: CaseRecord[];
  requests: FacilityRequest[];
  onChanged: () => void;
}

export const BloodCentreDashboard: React.FC<BloodCentreDashboardProps> = ({
  actor,
  facilities,
  inventory,
  cases,
  requests,
  onChanged,
}) => {
  const myCentre = facilities.find((f) => f.id === actor.facility_id);
  const [tab, setTab] = useState<'requests' | 'stock'>('requests');
  const [unitsInput, setUnitsInput] = useState<Record<string, number>>({});
  const [noteInput, setNoteInput] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Stock update form
  const [stockGroup, setStockGroup] = useState<BloodGroup>('O-');
  const [stockComponent, setStockComponent] = useState<BloodComponent>('packed_red_cells');
  const [stockUnits, setStockUnits] = useState<number>(3);
  const [stockNote, setStockNote] = useState<string>('');

  if (!myCentre) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        No blood centre assigned to this staff profile.
      </div>
    );
  }

  const incomingRequests = requests
    .filter(
      (r) => r.request_type === 'blood_supply' && r.target_facility_id === myCentre.id
    )
    .sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime());

  const myInventory = inventory
    .filter((i) => i.facility_id === myCentre.id && i.item_category === 'blood')
    .sort((a, b) => (a.blood_group ?? '').localeCompare(b.blood_group ?? ''));

  const handleRespond = async (req: FacilityRequest, decision: 'confirmed' | 'declined') => {
    setError(null);
    setStatusMsg(null);
    const confirmedUnits = unitsInput[req.id] ?? req.requested_units ?? 1;
    try {
      await respondToBloodRequest({
        requestId: req.id,
        decision,
        confirmedUnits: decision === 'confirmed' ? confirmedUnits : 0,
        note: noteInput[req.id] ?? '',
        actor,
      });
      setStatusMsg(
        decision === 'confirmed'
          ? `Confirmed ${confirmedUnits} unit(s) for request. Live reply sent to hospital and ASHA.`
          : 'Request declined. Requesting hospital will see the next matching centre.'
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond');
    }
  };

  const handleUpdateStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      await updateBloodStock({
        facilityId: myCentre.id,
        bloodGroup: stockGroup,
        component: stockComponent,
        unitsReported: stockUnits,
        available: stockUnits > 0,
        note: stockNote,
        actor,
      });
      setStatusMsg(
        `Updated reported stock for ${stockGroup} ${formatComponentLabel(stockComponent)}: ${stockUnits} units.`
      );
      setStockNote('');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update inventory');
    }
  };

  return (
    <div className="space-y-4">
      <div className="banner-blood rounded-2xl border border-rose-200 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
            <Droplets className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-rose-900">
              Blood-Centre Staff Dashboard
            </p>
            <h2 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
              {myCentre.name}
            </h2>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`min-h-[42px] rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'requests'
                ? 'bg-rose-600 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Incoming Requests ({incomingRequests.filter((r) => r.status === 'pending').length}{' '}
            pending)
          </button>
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`min-h-[42px] rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'stock'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Manage My Centre Stock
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

      {tab === 'requests' ? (
        <section className="space-y-3">
          <p className="text-xs text-slate-600">
            Confirming units communicates current supply capability only; it does not reserve units.
            Compatibility, cross-match, release, and transfer remain with the hospital and blood
            centre.
          </p>

          {incomingRequests.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-600">
              No incoming blood requests for {myCentre.name} yet.
            </div>
          ) : (
            incomingRequests.map((req) => {
              const reqHosp = facilities.find((f) => f.id === req.requesting_facility_id);
              const c = cases.find((cs) => cs.id === req.case_id);
              const matchingInv = myInventory.find(
                (i) =>
                  i.blood_group === req.requested_blood_group &&
                  i.component === req.requested_component
              );
              const defaultUnits =
                unitsInput[req.id] ??
                Math.max(
                  1,
                  Math.min(
                    req.requested_units ?? 1,
                    matchingInv?.units_reported && matchingInv.units_reported > 0
                      ? matchingInv.units_reported
                      : req.requested_units ?? 1
                  )
                );

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        From: {reqHosp?.name ?? 'Hospital'} • {c?.case_code ?? 'Case'} (
                        {c?.village_or_landmark ?? ''})
                      </p>
                      <h3 className="mt-0.5 text-base font-bold text-slate-900">
                        {req.requested_blood_group}{' '}
                        {formatComponentLabel(req.requested_component)} — Requested:{' '}
                        {req.requested_units} unit(s)
                      </h3>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    Your Reported Inventory:{' '}
                    <strong>{matchingInv?.units_reported ?? 0} unit(s)</strong> (updated{' '}
                    {formatTimeAgo(matchingInv?.updated_at)})
                  </div>

                  {req.status === 'pending' ? (
                    <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Units You Can Supply (separate from reported stock)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            value={defaultUnits}
                            onChange={(e) =>
                              setUnitsInput((prev) => ({
                                ...prev,
                                [req.id]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Reply Note
                          </label>
                          <input
                            type="text"
                            value={noteInput[req.id] ?? ''}
                            onChange={(e) =>
                              setNoteInput((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="e.g. Send requisition form & EDTA sample"
                            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          disabled={defaultUnits <= 0}
                          onClick={() => void handleRespond(req, 'confirmed')}
                          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Confirm {defaultUnits} Unit(s)
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespond(req, 'declined')}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800 hover:bg-rose-100"
                        >
                          <XCircle className="h-4 w-4" />
                          Decline Request
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-800">
                      <p>
                        <strong>Confirmed Units:</strong> {req.confirmed_units ?? 0}
                      </p>
                      {req.response_note ? (
                        <p className="mt-1">
                          <strong>Note:</strong> {req.response_note}
                        </p>
                      ) : null}
                      <p className="mt-1 text-slate-500">
                        Responded {formatTimeAgo(req.responded_at)} (
                        {formatClockTime(req.responded_at)})
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
          <div className="card-surface min-w-0 rounded-2xl border border-slate-200 p-4 lg:col-span-6">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-rose-700" />
              <h3 className="text-base font-bold text-slate-900">
                Update Reported Blood Stock ({myCentre.name})
              </h3>
            </div>
            <form onSubmit={handleUpdateStock} className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select
                  value={stockGroup}
                  onChange={(e) => setStockGroup(e.target.value as BloodGroup)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
                <select
                  value={stockComponent}
                  onChange={(e) => setStockComponent(e.target.value as BloodComponent)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {BLOOD_COMPONENTS.map((comp) => (
                    <option key={comp.value} value={comp.value}>
                      {comp.shortLabel}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  value={stockUnits}
                  onChange={(e) => setStockUnits(Math.max(0, Number(e.target.value) || 0))}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                />
              </div>
              <input
                type="text"
                value={stockNote}
                onChange={(e) => setStockNote(e.target.value)}
                placeholder="Optional stock note"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="min-h-[46px] w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
              >
                Save Reported Stock
              </button>
            </form>
          </div>

          <div className="min-w-0 space-y-2 lg:col-span-6">
            {myInventory.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-slate-900">
                    {item.blood_group} {formatComponentLabel(item.component)}
                  </span>
                  <span className="ml-2 text-slate-500">
                    Updated {formatTimeAgo(item.updated_at)}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-1 font-bold text-rose-900">
                  {item.units_reported} units
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
