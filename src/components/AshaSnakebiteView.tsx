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
  Users,
} from 'lucide-react';
import { SAMPLE_SNAKE_PHOTOS } from '../data/demoSeed';
import { SNAKE_REFERENCES } from '../data/snakeReferences';
import {
  CaseRecord,
  DEMO_DISTRICT,
  Facility,
  FacilityRequest,
  Profile,
  SnakePhotoReview,
  SnakeWitnessObservation,
  SnakeWitnessStatus,
} from '../types/domain';
import {
  createSnakebiteCase,
  markRequestUnanswered,
  requestHospitalConfirmation,
  submitSnakePhoto,
  submitSnakeWitnessObservation,
  generateSnakeHandover,
} from '../services/relayStore';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { DirectionsLink } from './DirectionsLink';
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
  witnessObservations: SnakeWitnessObservation[];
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
  witnessObservations,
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
  const [telegramStatus, setTelegramStatus] = useState('');
  const [photoSuccessMsg, setPhotoSuccessMsg] = useState<string | null>(null);
  const [busyFacilityId, setBusyFacilityId] = useState<string | null>(null);
  const [witnessStatus, setWitnessStatus] = useState<SnakeWitnessStatus | null>(null);
  const [selectedReferenceId, setSelectedReferenceId] = useState('');
  const [witnessNote, setWitnessNote] = useState('');
  const [submittingWitness, setSubmittingWitness] = useState(false);
  const [witnessSuccessMsg, setWitnessSuccessMsg] = useState<string | null>(null);
  const [generatingHandover, setGeneratingHandover] = useState(false);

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
      setTelegramStatus('');
      const request = await requestHospitalConfirmation({
        caseId: activeCase.id,
        targetFacilityId: facilityId,
        actor,
      });
      onChanged();
      if (!isSupabaseConfigured || !supabase) {
        setTelegramStatus('Request saved in local demo mode. No Telegram alert was sent.');
      } else {
        try {
          const { data, error } = await supabase.functions.invoke('telegram-hospital-alert', { body: { requestId: request.id } });
          setTelegramStatus(!error && data?.sent ? 'Request saved and Telegram accepted the alert. Hospital response is still pending.' : 'Request saved, but the Telegram alert could not be confirmed. Contact the hospital directly.');
        } catch {
          setTelegramStatus('Request saved, but the Telegram alert could not be confirmed. Contact the hospital directly.');
        }
      }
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

  const handleWitnessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !witnessStatus) return;
    setError(null);
    setWitnessSuccessMsg(null);
    setSubmittingWitness(true);
    try {
      const caseObservations = witnessObservations.filter(
        (observation) => observation.case_id === activeCase.id
      );
      const witnessNumber = caseObservations.length + 1;
      if (witnessNumber > 5) {
        throw new Error('The maximum of five witness observations has been reached.');
      }
      const selectedReference =
        witnessStatus === 'species_match'
          ? SNAKE_REFERENCES.find((reference) => reference.id === selectedReferenceId)
          : undefined;
      await submitSnakeWitnessObservation({
        caseId: activeCase.id,
        witnessLabel: `Witness ${witnessNumber}`,
        status: witnessStatus,
        selectedSpeciesId: selectedReference?.id,
        selectedSpecies: selectedReference?.species,
        observationNote: witnessNote,
        actor,
      });
      setWitnessStatus(null);
      setSelectedReferenceId('');
      setWitnessNote('');
      setWitnessSuccessMsg(
        `Witness ${witnessNumber} response submitted. Earlier witness answers are not displayed.`
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit witness observation');
    } finally {
      setSubmittingWitness(false);
    }
  };

  const handleGenerateHandover = async () => {
    if (!activeCase) return;
    setError(null);
    setGeneratingHandover(true);
    try {
      await generateSnakeHandover(activeCase.id, actor);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create handover summary');
    } finally {
      setGeneratingHandover(false);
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

        <div className="banner-snakebite rounded-2xl border border-amber-200 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Start Snakebite Case</h2>
              <p className="text-xs text-slate-700">
                Hospital search starts immediately. Photo upload is optional and never blocks care.
              </p>
            </div>
          </div>

          <form onSubmit={handleStartCase} className="mt-4 space-y-4 rounded-xl bg-white/85 p-4 backdrop-blur-sm">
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
  const caseWitnessObservations = witnessObservations
    .filter((observation) => observation.case_id === activeCase.id)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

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
      {telegramStatus && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{telegramStatus}</div>}
      <div className="banner-snakebite rounded-2xl border border-amber-200 p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-900">
              Snakebite Coordination • {activeCase.district} District
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-slate-900 sm:text-xl">
              {activeCase.village_or_landmark}
            </h2>
            {activeCase.case_note ? (
              <p className="mt-1 text-sm text-slate-800">{activeCase.case_note}</p>
            ) : null}
          </div>
          <span className="shrink-0 rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-slate-700">
            Opened {formatTimeAgo(activeCase.created_at)} ({formatClockTime(activeCase.created_at)})
          </span>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        <div className="min-w-0 space-y-4 lg:col-span-6">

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
                        className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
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

        {/* Next Matching Hospital Banner or All-Exhausted Fallback */}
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
                <div className="mt-2"><DirectionsLink facility={nextHospital} /></div>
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
        ) : !hasConfirmedHospital && hasDeclinedOrUnanswered ? (
          <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900">
            <p className="font-bold">
              All snakebite-capable hospitals in {activeCase.district} were declined or unanswered.
            </p>
            <p className="mt-1">
              Use <strong>Call 112</strong> at the top of the screen immediately or contact the
              hospital desk numbers directly below.
            </p>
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
              className="min-h-[48px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-semibold text-slate-700 focus:border-teal-600 focus:outline-none sm:text-xs"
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

      {/* Optional independent witness observations */}
      <section className="rounded-2xl border border-violet-200 bg-white p-4 shadow-sm">
        <div className="flex items-start gap-2.5">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              3. Optional Snake Reference & Witness Observations
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              When no safe photo is available, up to five witnesses may compare the snake only from
              geographically appropriate reference images. Do not approach or capture the snake.
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-violet-100 bg-violet-50/60 p-3 text-xs text-violet-950">
          Submitted witnesses: <strong>{caseWitnessObservations.length} / 5</strong>. Earlier witness
          answers are hidden until a new witness submits their own independent response.
        </div>

        {witnessSuccessMsg ? (
          <p className="mt-3 rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
            {witnessSuccessMsg}
          </p>
        ) : null}

        {caseWitnessObservations.length >= 5 ? (
          <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            Five witness responses have been submitted. The snake reviewer can see each independent
            observation and its disagreements.
          </p>
        ) : (
          <form onSubmit={handleWitnessSubmit} className="mt-3 space-y-3">
            <fieldset>
              <legend className="text-xs font-bold text-slate-800">
                Witness {caseWitnessObservations.length + 1}: record only what you observed
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SNAKE_REFERENCES.map((reference) => (
                  <div
                    key={reference.id}
                    className={`overflow-hidden rounded-xl border text-left transition ${
                      witnessStatus === 'species_match' &&
                      selectedReferenceId === reference.id
                        ? 'border-violet-700 ring-2 ring-violet-200'
                        : 'border-slate-200 hover:border-violet-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setWitnessStatus('species_match');
                        setSelectedReferenceId(reference.id);
                      }}
                      className="w-full text-left"
                    >
                      <img
                        src={reference.imageUrl}
                        alt={`${reference.species} reference`}
                        className="h-28 w-full bg-slate-100 object-cover"
                      />
                      <span className="block p-2.5">
                      <span className="block text-xs font-bold text-slate-900">
                        {reference.species}
                      </span>
                      <span className="mt-1 block text-[10px] leading-snug text-slate-600">
                        {reference.features}
                      </span>
                      </span>
                    </button>
                    <a
                      href={reference.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block border-t border-slate-100 px-2.5 py-2 text-[10px] font-semibold text-violet-700 underline"
                    >
                      Source: {reference.artist} · {reference.license}
                    </a>
                  </div>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setWitnessStatus('not_sure');
                  setSelectedReferenceId('');
                }}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-sm font-bold ${
                  witnessStatus === 'not_sure'
                    ? 'border-violet-700 bg-violet-700 text-white'
                    : 'border-slate-300 bg-white text-slate-800'
                }`}
              >
                Not sure
              </button>
              <button
                type="button"
                onClick={() => {
                  setWitnessStatus('none_of_these');
                  setSelectedReferenceId('');
                }}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-sm font-bold ${
                  witnessStatus === 'none_of_these'
                    ? 'border-violet-700 bg-violet-700 text-white'
                    : 'border-slate-300 bg-white text-slate-800'
                }`}
              >
                None of these
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Optional visible features observed (no medical assumptions)
              </label>
              <textarea
                rows={2}
                value={witnessNote}
                onChange={(event) => setWitnessNote(event.target.value)}
                placeholder="e.g. dark bands, pale underside, seen near the path"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-violet-700 focus:outline-none"
              />
            </div>

            <p className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-700">
              These are unverified witness reports, not diagnoses or probability estimates. They
              never determine urgency, treatment, or hospital eligibility.
            </p>

            <button
              type="submit"
              disabled={
                submittingWitness ||
                !witnessStatus ||
                (witnessStatus === 'species_match' && !selectedReferenceId)
              }
              className="min-h-[48px] w-full rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submittingWitness ? 'Submitting...' : `Submit Independent Witness ${caseWitnessObservations.length + 1} Response`}
            </button>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">4. Handover Summary</h3>
            <p className="mt-1 text-xs text-slate-600">
              Concise case handover from the information entered in this app. Witness matches remain
              unverified and never determine treatment or hospital routing.
            </p>
          </div>
        </div>

        {activeCase.handover_summary ? (
          <div
            className={`mt-3 rounded-xl border p-3 ${
              activeCase.handover_mode === 'ai'
                ? 'border-sky-200 bg-sky-50'
                : 'border-amber-200 bg-amber-50'
            }`}
          >
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  activeCase.handover_mode === 'ai'
                    ? 'bg-sky-700 text-white'
                    : 'bg-amber-700 text-white'
                }`}
              >
                {activeCase.handover_mode === 'ai'
                  ? 'AI-assisted server summary'
                  : 'Non-AI fallback summary'}
              </span>
              {activeCase.handover_generated_at ? (
                <span className="text-[11px] text-slate-500">
                  Generated {formatTimeAgo(activeCase.handover_generated_at)}
                </span>
              ) : null}
            </div>
            <p className="text-sm leading-relaxed text-slate-900">
              {activeCase.handover_summary}
            </p>
            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
              <p className="font-bold text-slate-900">Original case information</p>
              <p className="mt-1">Village: {activeCase.village_or_landmark}</p>
              <p>District: {activeCase.district}</p>
              <p>Case note: {activeCase.case_note || 'Missing — no note entered'}</p>
              <p>
                Witness observations: {caseWitnessObservations.length
                  ? `${caseWitnessObservations.length} submitted`
                  : 'Missing — none submitted'}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            No summary generated yet. The original case details and hospital search remain available.
          </p>
        )}

        <button
          type="button"
          onClick={() => void handleGenerateHandover()}
          disabled={generatingHandover}
          className="mt-3 min-h-[48px] w-full rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-800 disabled:opacity-50"
        >
          {generatingHandover
            ? 'Generating Handover...'
            : activeCase.handover_summary
              ? 'Refresh Handover Summary'
              : 'Generate Handover Summary'}
        </button>
      </section>
      </div>

      {/* Immediate Facility Search List (never filtered by species) */}
      <section className="min-w-0 space-y-2.5 lg:col-span-6">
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

                <DirectionsLink facility={fac} />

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
    </div>
  );
};
