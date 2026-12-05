import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Phone,
  ShieldAlert,
  AlertTriangle,
  ArrowRightCircle,
  Upload,
} from 'lucide-react';
import { SAMPLE_SNAKE_PHOTOS } from '../data/demoSeed';
import {
  CaseRecord,
  DEMO_DISTRICT,
  Facility,
  FacilityRequest,
  Profile,
  SnakePhotoReview,
} from '../types/domain';
import {
  createSnakebiteCase,
  markRequestUnanswered,
  requestHospitalConfirmation,
  submitSnakePhoto,
} from '../services/relayStore';
import {
  findNextMatchingHospital,
  formatClockTime,
  formatTimeAgo,
} from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface AshaSnakebiteViewProps {
  actor: Profile;
  activeCase: CaseRecord | null;
  facilities: Facility[];
  requests: FacilityRequest[];
  reviews: SnakePhotoReview[];
  onCaseCreated: (created: CaseRecord) => void;
  onBack: () => void;
  onChanged: () => void;
  onContactFacility: (facility: Facility) => void;
}

export const AshaSnakebiteView: React.FC<AshaSnakebiteViewProps> = ({
  actor,
  activeCase,
  facilities,
  requests,
  reviews,
  onCaseCreated,
  onBack,
  onChanged,
  onContactFacility,
}) => {
  const [village, setVillage] = useState('');
  const [caseNote, setCaseNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Optional photo state (never blocks facility search or requests)
  const [safetyAck, setSafetyAck] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | undefined>(undefined);
  const [selectedSampleId, setSelectedSampleId] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoSuccessMsg, setPhotoSuccessMsg] = useState<string | null>(null);
  const [busyFacilityId, setBusyFacilityId] = useState<string | null>(null);

  const handleStartCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!village.trim()) {
      setError('Please enter a village or landmark.');
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const created = await createSnakebiteCase({
        district: actor.district || DEMO_DISTRICT,
        villageOrLandmark: village,
        caseNote,
        actor,
      });
      onCaseCreated(created);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open case');
    } finally {
      setCreating(false);
    }
  };

  const handleRequestHospital = async (facilityId: string) => {
    if (!activeCase) return;
    setError(null);
    setBusyFacilityId(facilityId);
    try {
      await requestHospitalConfirmation({
        caseId: activeCase.id,
        targetFacilityId: facilityId,
        actor,
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send request');
    } finally {
      setBusyFacilityId(null);
    }
  };

  const handleMarkUnanswered = async (requestId: string) => {
    setError(null);
    try {
      await markRequestUnanswered(requestId);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark unanswered');
    }
  };

  const handleUploadPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase) return;
    setError(null);
    setPhotoSuccessMsg(null);
    setUploadingPhoto(true);
    try {
      await submitSnakePhoto({
        caseId: activeCase.id,
        file: selectedFile,
        samplePhotoId: selectedSampleId || undefined,
        safetyAcknowledged: safetyAck,
        actor,
      });
      setSelectedFile(undefined);
      setSelectedSampleId('');
      setPhotoSuccessMsg('Photo sent privately to the Snake Reviewer. Waiting for expert review.');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (!activeCase) {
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

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Start Snakebite Case</h2>
              <p className="text-xs text-slate-600">
                Hospital search starts immediately. Photo upload is optional and never blocks care.
              </p>
            </div>
          </div>

          <form onSubmit={handleStartCase} className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Village or Landmark *
              </label>
              <input
                type="text"
                required
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="e.g. Kutra Bazar, near weekly haat"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Short Case Note (for hospital)
              </label>
              <textarea
                rows={3}
                value={caseNote}
                onChange={(e) => setCaseNote(e.target.value)}
                placeholder="e.g. Adult bitten on ankle 20 mins ago, patient conscious, family arranging auto"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            {error ? (
              <p className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={creating}
              className="min-h-[54px] w-full rounded-xl bg-teal-700 px-4 py-3 text-base font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
            >
              {creating ? 'Opening Case...' : 'Find Snakebite Hospitals Now'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Active snakebite case view
  // IMPORTANT: Never filter hospitals by snake species
  const snakebiteHospitals = facilities
    .filter(
      (f) =>
        f.facility_type === 'hospital' &&
        f.district.toLowerCase() === activeCase.district.toLowerCase() &&
        f.snakebite_capable
    )
    .sort((a, b) => a.distance_order - b.distance_order);

  const caseRequests = requests
    .filter(
      (r) => r.case_id === activeCase.id && r.request_type === 'antivenom_receiving'
    )
    .sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime());

  const caseReviews = reviews
    .filter((r) => r.case_id === activeCase.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const hasConfirmedHospital = caseRequests.some((r) => r.status === 'confirmed');
  const hasDeclinedOrUnanswered = caseRequests.some(
    (r) => r.status === 'declined' || r.status === 'unanswered'
  );
  const nextHospital =
    !hasConfirmedHospital && hasDeclinedOrUnanswered
      ? findNextMatchingHospital(facilities, caseRequests, activeCase.district)
      : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to ASHA Home
        </button>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
          Case {activeCase.case_code}
        </span>
      </div>

      {/* Case summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Snakebite Coordination • {activeCase.district} District
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900">
              {activeCase.village_or_landmark}
            </h2>
            {activeCase.case_note ? (
              <p className="mt-1 text-sm text-slate-700">{activeCase.case_note}</p>
            ) : null}
          </div>
          <span className="text-xs text-slate-500">
            Opened {formatTimeAgo(activeCase.created_at)} ({formatClockTime(activeCase.created_at)})
          </span>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      ) : null}

      {/* SEPARATE UPDATE 1: Hospital Confirmation Updates */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-teal-700" />
          <h3 className="text-base font-bold text-slate-900">
            1. Hospital Antivenom & Receiving Updates
          </h3>
        </div>

        {caseRequests.length === 0 ? (
          <p className="mt-2 text-xs text-slate-600">
            No confirmation request sent yet. Tap &ldquo;Request Confirmation&rdquo; on a hospital
            below.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {caseRequests.map((req) => {
              const fac = facilities.find((f) => f.id === req.target_facility_id);
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {fac?.name ?? 'Hospital'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Requested {formatTimeAgo(req.requested_at)} ({formatClockTime(req.requested_at)})
                      </p>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  {req.status === 'confirmed' ? (
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                        Antivenom: {req.confirmed_antivenom ? 'Confirmed in stock' : 'Not confirmed'}
                      </div>
                      <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                        Receiving: {req.confirmed_receiving ? 'Ready to receive patient' : 'Not ready'}
                      </div>
                    </div>
                  ) : null}

                  {req.response_note ? (
                    <p className="mt-2 text-xs text-slate-700">
                      <span className="font-semibold">Hospital note:</span> {req.response_note}
                    </p>
                  ) : null}

                  {req.responded_at ? (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Updated {formatTimeAgo(req.responded_at)} ({formatClockTime(req.responded_at)})
                    </p>
                  ) : null}

                  {req.status === 'pending' ? (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                      <span className="inline-flex items-center gap-1 text-xs text-amber-800">
                        <Clock className="h-3.5 w-3.5" />
                        Waiting for hospital staff confirmation...
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleMarkUnanswered(req.id)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Mark Unanswered (Demo)
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        {/* Next Matching Hospital Banner when declined or unanswered */}
        {nextHospital ? (
          <div className="mt-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-amber-900">
                  Next Matching Snakebite Hospital
                </p>
                <p className="text-sm font-bold text-slate-900">{nextHospital.name}</p>
                <p className="text-xs text-slate-700">
                  {nextHospital.block_or_area} • Reported {nextHospital.antivenom_vials_reported} ASV
                  vials ({formatTimeAgo(nextHospital.antivenom_updated_at)})
                </p>
              </div>
              <button
                type="button"
                disabled={busyFacilityId === nextHospital.id}
                onClick={() => void handleRequestHospital(nextHospital.id)}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                <ArrowRightCircle className="h-4 w-4" />
                Request Next Hospital
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* SEPARATE UPDATE 2: Snake Photo Reviewer Result (only shown after approval) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-indigo-700" />
          <h3 className="text-base font-bold text-slate-900">
            2. Snake Photo Identification Update (Optional)
          </h3>
        </div>

        {caseReviews.length > 0 ? (
          <div className="mt-3 space-y-2.5">
            {caseReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                {rev.published_to_asha ? (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-900">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Reviewer Published Result
                      </span>
                      <span className="text-xs text-slate-500">
                        Reviewed {formatTimeAgo(rev.reviewed_at)} ({formatClockTime(rev.reviewed_at)})
                      </span>
                    </div>
                    <p className="mt-2 text-base font-bold text-slate-900">
                      {rev.reviewer_result || 'Unable to identify'}
                    </p>
                    {rev.reviewer_note ? (
                      <p className="mt-1 text-xs text-slate-700">
                        <span className="font-semibold">Reviewer note:</span> {rev.reviewer_note}
                      </p>
                    ) : null}
                    <p className="mt-2 rounded-lg bg-slate-200/70 p-2 text-[11px] text-slate-700">
                      Identification is informational only. It does not determine bite severity,
                      medication, or which hospital can treat the patient.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        Photo submitted to Snake Reviewer
                      </p>
                      <p className="text-xs text-slate-500">
                        Submitted {formatTimeAgo(rev.created_at)} • Waiting for reviewer approval
                        before publishing.
                      </p>
                    </div>
                    <StatusBadge status="pending" customLabel="Awaiting Reviewer" />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : null}

        {/* Optional Photo Upload Form */}
        <form onSubmit={handleUploadPhoto} className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <p>
                <strong>Safety First:</strong> Stay away from the snake. Never approach, chase, or
                capture it for a photo. Only upload a photo someone already took safely from a
                distance.
              </p>
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-800 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={safetyAck}
              onChange={(e) => setSafetyAck(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-teal-700"
            />
            <span>
              I confirm this photo was already taken safely and nobody approached or handled the
              snake.
            </span>
          </label>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-4 w-4" />
              <span className="truncate">
                {selectedFile ? selectedFile.name : 'Choose Safe Photo File'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setSelectedFile(file);
                  if (file) setSelectedSampleId('');
                }}
              />
            </label>

            <select
              value={selectedSampleId}
              onChange={(e) => {
                setSelectedSampleId(e.target.value);
                if (e.target.value) setSelectedFile(undefined);
              }}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="">Or pick a Sample Safe Photo (Demo)...</option>
              {SAMPLE_SNAKE_PHOTOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {photoSuccessMsg ? (
            <p className="rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
              {photoSuccessMsg}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={uploadingPhoto || !safetyAck || (!selectedFile && !selectedSampleId)}
            className="min-h-[48px] w-full rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {uploadingPhoto ? 'Submitting Photo...' : 'Send Optional Photo to Snake Reviewer'}
          </button>
        </form>
      </section>

      {/* Immediate Facility Search List (never filtered by species) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Snakebite-Capable Hospitals ({snakebiteHospitals.length})
          </h3>
          <span className="text-xs text-slate-500">All district hospitals shown</span>
        </div>

        {snakebiteHospitals.map((fac) => {
          const existingReq = caseRequests.find((r) => r.target_facility_id === fac.id);
          return (
            <div
              key={fac.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-slate-900">{fac.name}</h4>
                  <p className="text-xs text-slate-600">{fac.block_or_area}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    fac.antivenom_available
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-rose-100 text-rose-900'
                  }`}
                >
                  {fac.antivenom_available
                    ? `Antivenom: ${fac.antivenom_vials_reported} vials`
                    : 'Antivenom Out of Stock'}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span>Snakebite Treatment: Yes</span>
                <span>•</span>
                <span>
                  Stock updated: {formatTimeAgo(fac.antivenom_updated_at)} (
                  {formatClockTime(fac.antivenom_updated_at)})
                </span>
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onContactFacility(fac)}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Phone className="h-4 w-4 text-teal-700" />
                  Contact {fac.phone}
                </button>

                {existingReq ? (
                  <div className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-slate-100 px-3">
                    <StatusBadge status={existingReq.status} />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyFacilityId === fac.id}
                    onClick={() => void handleRequestHospital(fac.id)}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    {busyFacilityId === fac.id
                      ? 'Sending...'
                      : 'Request Antivenom & Receiving Confirmation'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
