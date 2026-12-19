import React, { useEffect, useState } from 'react';
import { Camera, Sparkles, CheckCircle2, AlertTriangle, Users } from 'lucide-react';
import {
  COMMON_SNAKE_SPECIES,
  CaseRecord,
  Profile,
  SnakePhotoReview,
  SnakeWitnessObservation,
} from '../types/domain';
import {
  publishSnakeReview,
  requestAiSuggestionForReview,
  resolveSnakePhotoUrl,
  rankSnakeWitnessMatches,
} from '../services/relayStore';
import { formatClockTime, formatTimeAgo } from '../utils/format';

interface SnakeReviewerDashboardProps {
  actor: Profile;
  cases: CaseRecord[];
  reviews: SnakePhotoReview[];
  witnessObservations: SnakeWitnessObservation[];
  onChanged: () => void;
}

const PhotoPreview: React.FC<{ storagePath: string }> = ({ storagePath }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void resolveSnakePhotoUrl(storagePath).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [storagePath]);

  if (!url) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-500">
        Loading private photo preview...
      </div>
    );
  }

  return (
    <img
      src={url}
      alt="Submitted snake photo for expert review"
      className="max-h-64 w-full rounded-xl border border-slate-200 bg-slate-900/5 object-contain"
    />
  );
};

export const SnakeReviewerDashboard: React.FC<SnakeReviewerDashboardProps> = ({
  actor,
  cases,
  reviews,
  witnessObservations,
  onChanged,
}) => {
  const [resultByReview, setResultByReview] = useState<Record<string, string>>({});
  const [noteByReview, setNoteByReview] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const sortedReviews = [...reviews].sort((a, b) => {
    if (a.published_to_asha !== b.published_to_asha) {
      return a.published_to_asha ? 1 : -1;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const handleGetAiSuggestion = async (rev: SnakePhotoReview) => {
    setError(null);
    setStatusMsg(null);
    setBusyId(rev.id);
    try {
      await requestAiSuggestionForReview(rev.id, actor);
      setStatusMsg('Suggestion requested. Review the photo independently and enter your own assessment before publishing.');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch suggestion');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (rev: SnakePhotoReview) => {
    setError(null);
    setStatusMsg(null);
    setBusyId(rev.id);
    try {
      const chosenResult =
        resultByReview[rev.id] ?? rev.reviewer_result ?? 'Unable to identify';
      await publishSnakeReview({
        reviewId: rev.id,
        reviewerResult: chosenResult,
        reviewerNote: noteByReview[rev.id] ?? rev.reviewer_note ?? '',
        actor,
      });
      setStatusMsg('Approved & published identification to ASHA screen.');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish review');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
        <div className="flex items-center gap-2.5">
          <Camera className="h-5 w-5 text-indigo-700" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-900">
              Snake Identification Reviewer Dashboard
            </p>
            <h2 className="text-base font-bold text-slate-900">
              Private Photo Review Queue ({reviews.filter((r) => !r.published_to_asha).length}{' '}
              pending)
            </h2>
          </div>
        </div>
        <p className="mt-1.5 text-xs text-indigo-950">
          AI/simulated suggestions are visible ONLY to you and marked <strong>unverified</strong>.
          Nothing is shown to ASHA until you edit/approve and publish. Do not infer severity or
          recommend drugs.
        </p>
        <p className="mt-2 text-xs font-bold text-rose-900">Research prototype: the local model compares only two species, missed 6 of 15 cobra test photos and cannot reliably recognize other species. Do not use it to identify a bite, assess venom risk or guide care.</p>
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

      <section className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
        <div className="flex items-start gap-2.5">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Unverified Witness Reference Reports
            </h3>
            <p className="mt-1 text-xs text-violet-950">
              These reports are combined only as possible reference matches. They are not diagnoses,
              not probability estimates, and must never determine treatment or hospital eligibility.
            </p>
          </div>
        </div>

        {witnessObservations.length === 0 ? (
          <p className="mt-3 rounded-xl border border-violet-100 bg-white p-3 text-xs text-slate-600">
            No independent witness observations submitted.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {cases
              .filter(
                (caseRecord) =>
                  caseRecord.case_type === 'snakebite' &&
                  witnessObservations.some(
                    (observation) => observation.case_id === caseRecord.id
                  )
              )
              .map((caseRecord) => {
                const observations = witnessObservations
                  .filter((observation) => observation.case_id === caseRecord.id)
                  .sort(
                    (a, b) =>
                      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
                  );
                const matches = rankSnakeWitnessMatches(observations);
                return (
                  <div
                    key={caseRecord.id}
                    className="rounded-xl border border-violet-100 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-900">
                          {caseRecord.case_code}
                        </span>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">
                          {caseRecord.village_or_landmark}
                        </h4>
                      </div>
                      <span className="text-xs font-semibold text-slate-600">
                        {observations.length} / 5 submitted
                      </span>
                    </div>

                    {matches.length > 0 ? (
                      <div className="mt-3">
                        <p className="text-xs font-bold text-slate-800">
                          Combined possible matches (unverified)
                        </p>
                        <ol className="mt-2 space-y-2">
                          {matches.map((match, index) => (
                            <li
                              key={match.species}
                              className="rounded-lg border border-amber-200 bg-amber-50 p-2.5"
                            >
                              <p className="text-sm font-bold text-slate-900">
                                {index + 1}. {match.species}
                              </p>
                              <p className="mt-1 text-[11px] text-slate-700">
                                {match.basis} This is a witness-selection count, not a probability.
                              </p>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : (
                      <p className="mt-3 rounded-lg bg-slate-100 p-2.5 text-xs font-semibold text-slate-700">
                        Evidence is insufficient for a possible-match list.
                      </p>
                    )}

                    <div className="mt-3 border-t border-slate-200 pt-3">
                      <p className="text-xs font-bold text-slate-800">
                        Individual observations retained
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {observations.map((observation) => (
                          <div
                            key={observation.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                          >
                            <p className="text-xs font-bold text-slate-900">
                              {observation.witness_label}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-violet-900">
                              {observation.status === 'species_match'
                                ? observation.selected_species
                                : observation.status === 'not_sure'
                                  ? 'Not sure'
                                  : 'None of these'}
                            </p>
                            {observation.observation_note ? (
                              <p className="mt-1 text-[11px] text-slate-700">
                                Visible features: {observation.observation_note}
                              </p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      {sortedReviews.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          No snake photos submitted yet. When an ASHA worker submits a safely captured photo, it
          will appear here.
        </div>
      ) : (
        sortedReviews.map((rev) => {
          const c = cases.find((cs) => cs.id === rev.case_id);
          const currentResult =
            resultByReview[rev.id] ?? rev.reviewer_result ?? '';

          return (
            <div
              key={rev.id}
              className="card-surface rounded-2xl border border-slate-200 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                    {c?.case_code ?? 'Case'}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900">
                    {c?.village_or_landmark ?? 'Snakebite Case'}
                  </h3>
                  {c?.case_note ? (
                    <p className="text-xs text-slate-600">{c.case_note}</p>
                  ) : null}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                    rev.published_to_asha
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {rev.published_to_asha ? 'Published to ASHA' : 'Pending Review'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 lg:col-span-5">
                <PhotoPreview storagePath={rev.storage_path} />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Submitted {formatTimeAgo(rev.created_at)} ({formatClockTime(rev.created_at)}) •
                  Safety acknowledgement confirmed: {rev.safety_acknowledged ? 'Yes' : 'No'}
                </p>
              </div>

              <div className="min-w-0 space-y-3 lg:col-span-7">
              {/* Separate Unverified AI / Simulated Suggestion */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                    <Sparkles className="h-4 w-4 text-amber-700" />
                    <span>
                      Optional Assistant Suggestion (Unverified — Never Shown to ASHA Directly)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => void handleGetAiSuggestion(rev)}
                    className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                  >
                    {busyId === rev.id ? 'Checking...' : 'Request Suggestion'}
                  </button>
                </div>

                {rev.ai_suggestion ? (
                  <div className="mt-2 rounded-lg bg-white p-2.5 text-xs text-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                        Unverified
                      </span>
                      {rev.ai_is_simulated ? (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-800">
                          Simulated (No AI Key Configured)
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 font-semibold">{rev.ai_suggestion}</p>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] text-amber-900">
                    No suggestion requested yet. You can review manually or request a server-side
                    / simulated suggestion.
                  </p>
                )}
              </div>

              {/* Reviewer Editable Output */}
              <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-slate-800">
                  Editable Reviewer Identification (Published to ASHA)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_SNAKE_SPECIES.map((species) => (
                    <button
                      key={species}
                      type="button"
                      onClick={() =>
                        setResultByReview((prev) => ({ ...prev, [rev.id]: species }))
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        currentResult === species
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {species}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={currentResult}
                  onChange={(e) =>
                    setResultByReview((prev) => ({ ...prev, [rev.id]: e.target.value }))
                  }
                  placeholder="Enter possible species or 'Unable to identify'"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-indigo-600 focus:outline-none"
                />

                <input
                  type="text"
                  value={noteByReview[rev.id] ?? rev.reviewer_note ?? ''}
                  onChange={(e) =>
                    setNoteByReview((prev) => ({ ...prev, [rev.id]: e.target.value }))
                  }
                  placeholder="Optional reviewer note (visual features only — no medical advice)"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-600 focus:outline-none"
                />

                <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>
                    Do not include bite severity estimates, medication names, or hospital
                    filtering instructions.
                  </span>
                </div>

                <button
                  type="button"
                  disabled={busyId === rev.id}
                  onClick={() => void handlePublish(rev)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="break-words">
                    {rev.published_to_asha
                      ? `Update Published: "${currentResult.trim() || 'Unable to identify'}"`
                      : `Approve & Publish "${currentResult.trim() || 'Unable to identify'}" to ASHA`}
                  </span>
                </button>
              </div>
              </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
