import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { createInitialDemoDataset, DEMO_PROFILES, SAMPLE_SNAKE_PHOTOS } from '../data/demoSeed';
import {
  AppDataset,
  BloodComponent,
  BloodGroup,
  CaseRecord,
  DEMO_DISTRICT,
  Facility,
  FacilityRequest,
  InventoryItem,
  Profile,
  SnakePhotoReview,
  SnakeWitnessObservation,
  SnakeWitnessStatus,
  UserRole,
} from '../types/domain';
import { generateCaseCode } from '../utils/format';

const STORAGE_KEY = 'arogya_relay_demo_dataset_v1';
const CHANNEL_NAME = 'arogya_relay_demo_sync_v1';
const LOCAL_PHOTO_PREFIX = 'local-photo:';

export interface CreateSnakebiteCaseInput {
  district: string;
  villageOrLandmark: string;
  caseNote: string;
  actor: Profile;
}

export interface CreateBloodCaseInput {
  district: string;
  villageOrLandmark: string;
  caseNote: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  treatingHospitalId: string | null;
  actor: Profile;
}

export interface SubmitSnakePhotoInput {
  caseId: string;
  file?: File;
  samplePhotoId?: string;
  safetyAcknowledged: boolean;
  actor: Profile;
}

export interface RequestHospitalConfirmationInput {
  caseId: string;
  targetFacilityId: string;
  actor: Profile;
}

export interface RespondHospitalConfirmationInput {
  requestId: string;
  decision: 'confirmed' | 'declined';
  confirmedAntivenom: boolean;
  confirmedReceiving: boolean;
  note: string;
  actor: Profile;
}

export interface SubmitBloodRequestInput {
  caseId: string;
  targetBloodCentreId: string;
  requestingHospitalId: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  actor: Profile;
}

export interface RespondBloodRequestInput {
  requestId: string;
  decision: 'confirmed' | 'declined';
  confirmedUnits: number | null;
  note: string;
  actor: Profile;
}

export interface UpdateAntivenomStockInput {
  facilityId: string;
  available: boolean;
  vialsReported: number;
  receivingCapable: boolean;
  note: string;
  actor: Profile;
}

export interface UpdateBloodStockInput {
  facilityId: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsReported: number;
  available: boolean;
  note: string;
  actor: Profile;
}

export interface PublishSnakeReviewInput {
  reviewId: string;
  reviewerResult: string;
  reviewerNote: string;
  actor: Profile;
}

export interface SubmitSnakeWitnessObservationInput {
  caseId: string;
  witnessLabel: string;
  status: SnakeWitnessStatus;
  selectedSpeciesId?: string;
  selectedSpecies?: string;
  observationNote: string;
  actor: Profile;
}

export interface WitnessMatch {
  species: string;
  selections: number;
  witnesses: string[];
  basis: string;
}

function readLocalDataset(): AppDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDataset;
      if (parsed && Array.isArray(parsed.facilities) && Array.isArray(parsed.inventory)) {
        if (!Array.isArray(parsed.snakeWitnessObservations)) {
          parsed.snakeWitnessObservations = [];
        }
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  const initial = createInitialDemoDataset();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function writeLocalDataset(dataset: AppDataset) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ type: 'DATASET_UPDATED', updatedAt: Date.now() });
    ch.close();
  }
}

export function resetLocalDemoDataset(): AppDataset {
  const initial = createInitialDemoDataset();
  writeLocalDataset(initial);
  return initial;
}

export function subscribeDemoUpdates(onUpdate: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onUpdate();
  };
  window.addEventListener('storage', handleStorage);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = () => onUpdate();
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    channel?.close();
  };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read selected photo file'));
    reader.readAsDataURL(file);
  });
}

export function getDemoPhotoDataUrl(storagePath: string): string | null {
  if (storagePath.startsWith(LOCAL_PHOTO_PREFIX)) {
    const sampleId = storagePath.slice(LOCAL_PHOTO_PREFIX.length);
    const sample = SAMPLE_SNAKE_PHOTOS.find((s) => s.id === sampleId);
    if (sample) return sample.dataUrl;
    return localStorage.getItem(`arogya_photo_${sampleId}`);
  }
  if (storagePath.startsWith('data:image/')) {
    return storagePath;
  }
  return null;
}

export async function resolveSnakePhotoUrl(storagePath: string): Promise<string | null> {
  const localUrl = getDemoPhotoDataUrl(storagePath);
  if (localUrl) return localUrl;

  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.storage
    .from('snake-photos')
    .createSignedUrl(storagePath, 300);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function fetchAppDataset(actorRole?: UserRole): Promise<AppDataset> {
  if (!isSupabaseConfigured || !supabase) {
    return readLocalDataset();
  }

  const reviewTable =
    actorRole === 'asha' ? 'asha_snake_reviews' : 'snake_photo_reviews';

  const [
    { data: facilities, error: facErr },
    { data: inventory, error: invErr },
    { data: cases, error: caseErr },
    { data: facilityRequests, error: reqErr },
    { data: snakePhotoReviews, error: revErr },
    { data: snakeWitnessObservations, error: witnessErr },
    { data: profiles, error: profErr },
  ] = await Promise.all([
    supabase.from('facilities').select('*').order('distance_order', { ascending: true }),
    supabase.from('inventory').select('*').order('updated_at', { ascending: false }),
    supabase.from('cases').select('*').order('created_at', { ascending: false }),
    supabase.from('facility_requests').select('*').order('requested_at', { ascending: false }),
    supabase.from(reviewTable).select('*').order('created_at', { ascending: false }),
    supabase.from('snake_witness_observations').select('*').order('created_at', { ascending: true }),
    supabase.from('profiles').select('*'),
  ]);

  if (facErr) throw new Error(facErr.message);
  if (invErr) throw new Error(invErr.message);
  if (caseErr) throw new Error(caseErr.message);
  if (reqErr) throw new Error(reqErr.message);
  if (revErr) throw new Error(revErr.message);
  if (witnessErr) throw new Error(witnessErr.message);
  if (profErr) throw new Error(profErr.message);

  const normalizedReviews = ((snakePhotoReviews ?? []) as Partial<SnakePhotoReview>[]).map(
    (rev) => ({
      ai_suggestion: null,
      ai_status: 'not_requested',
      ai_is_simulated: false,
      ai_is_unverified: true,
      ai_suggested_at: null,
      ...rev,
    })
  ) as SnakePhotoReview[];
  const normalizedCases = ((cases ?? []) as Partial<CaseRecord>[]).map((caseRecord) => ({
    handover_summary: null,
    handover_mode: null,
    handover_generated_at: null,
    ...caseRecord,
  })) as CaseRecord[];

  return {
    facilities: (facilities ?? []) as Facility[],
    inventory: (inventory ?? []) as InventoryItem[],
    cases: normalizedCases,
    facilityRequests: (facilityRequests ?? []) as FacilityRequest[],
    snakePhotoReviews: normalizedReviews,
    snakeWitnessObservations: (snakeWitnessObservations ?? []) as SnakeWitnessObservation[],
    profiles: (profiles ?? []) as Profile[],
  };
}

export function buildSnakeHandoverFallback(
  caseRecord: CaseRecord,
  observations: SnakeWitnessObservation[]
): string {
  const originalNote = caseRecord.case_note.trim();
  const witnessLines = observations.map((observation) => {
    const response =
      observation.status === 'species_match'
        ? `possible reference selected: ${observation.selected_species ?? 'selection not recorded'}`
        : observation.status === 'not_sure'
          ? 'not sure'
          : 'none of these';
    const note = observation.observation_note.trim();
    return `${observation.witness_label}: ${response}${note ? `; visible features noted: ${note}` : ''}`;
  });

  const lines = [
    `Snakebite handover — ${caseRecord.case_code}, ${caseRecord.village_or_landmark}, ${caseRecord.district} district.`,
    `Case information entered: ${originalNote || 'No short case note was entered.'}`,
    observations.length
      ? `Witness observations (${observations.length}/5): ${witnessLines.join(' | ')}. Disagreements and uncertainty are retained; these are unverified witness reports, not identification.`
      : 'Witness observations: None submitted. Missing: independent witness observations.',
    'Reference photo: No status is inferred here; any photo or witness information remains separate from the emergency request.',
    'This non-AI summary is not a diagnosis and gives no treatment, severity, or hospital-routing recommendation.',
  ];
  return lines.join(' ');
}

export async function generateSnakeHandover(
  caseId: string,
  actor: Profile
): Promise<CaseRecord> {
  if (actor.role !== 'asha' && actor.role !== 'snake_reviewer' && actor.role !== 'hospital_staff') {
    throw new Error('Only ASHA, hospital staff, and snake reviewers may view this handover.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const caseRecord = dataset.cases.find((item) => item.id === caseId);
    if (!caseRecord) throw new Error('Snakebite case not found');
    const observations = dataset.snakeWitnessObservations
      .filter((item) => item.case_id === caseId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const nowIso = new Date().toISOString();
    const updated: CaseRecord = {
      ...caseRecord,
      handover_summary: buildSnakeHandoverFallback(caseRecord, observations),
      handover_mode: 'fallback',
      handover_generated_at: nowIso,
      updated_at: nowIso,
    };
    dataset.cases = dataset.cases.map((item) => (item.id === caseId ? updated : item));
    writeLocalDataset(dataset);
    return updated;
  }

  const { data, error } = await supabase.functions.invoke('generate-snake-handover', {
    body: { caseId },
  });
  if (error) throw new Error(error.message);
  if (!data?.case) throw new Error('No handover returned');
  return data.case as CaseRecord;
}

export function rankSnakeWitnessMatches(
  observations: SnakeWitnessObservation[]
): WitnessMatch[] {
  const speciesSelections = new Map<string, string[]>();
  for (const observation of observations) {
    if (observation.status !== 'species_match' || !observation.selected_species) continue;
    const witnesses = speciesSelections.get(observation.selected_species) ?? [];
    witnesses.push(observation.witness_label);
    speciesSelections.set(observation.selected_species, witnesses);
  }

  return [...speciesSelections.entries()]
    .map(([species, witnesses]) => ({
      species,
      selections: witnesses.length,
      witnesses,
      basis: `Selected independently by ${witnesses.length} of ${observations.length} submitted witness${observations.length === 1 ? '' : 'es'}.`,
    }))
    .sort((a, b) => b.selections - a.selections || a.species.localeCompare(b.species))
    .slice(0, 5);
}

export async function submitSnakeWitnessObservation(
  input: SubmitSnakeWitnessObservationInput
): Promise<SnakeWitnessObservation> {
  if (input.actor.role !== 'asha') {
    throw new Error('Only an ASHA worker can submit witness observations.');
  }
  if (input.status === 'species_match' && (!input.selectedSpeciesId || !input.selectedSpecies)) {
    throw new Error('Choose a reference match or select “Not sure” or “None of these.”');
  }

  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const caseRecord = dataset.cases.find((item) => item.id === input.caseId);
    if (!caseRecord) throw new Error('Snakebite case not found');
    if (caseRecord.created_by !== input.actor.id && caseRecord.assigned_asha_id !== input.actor.id) {
      throw new Error('Not authorized for this case.');
    }

    const existing = dataset.snakeWitnessObservations.filter((item) => item.case_id === input.caseId);
    if (existing.length >= 5) throw new Error('At most five witness observations can be submitted.');
    if (existing.some((item) => item.witness_label === input.witnessLabel)) {
      throw new Error('This witness observation has already been submitted.');
    }

    const record: SnakeWitnessObservation = {
      id: crypto.randomUUID(),
      case_id: input.caseId,
      witness_label: input.witnessLabel,
      status: input.status,
      selected_species_id:
        input.status === 'species_match' ? input.selectedSpeciesId ?? null : null,
      selected_species:
        input.status === 'species_match' ? input.selectedSpecies ?? null : null,
      observation_note: input.observationNote.trim(),
      submitted_by: input.actor.id,
      created_at: nowIso,
      updated_at: nowIso,
    };
    dataset.snakeWitnessObservations = [record, ...dataset.snakeWitnessObservations];
    writeLocalDataset(dataset);
    return record;
  }

  const { data, error } = await supabase
    .from('snake_witness_observations')
    .insert({
      case_id: input.caseId,
      witness_label: input.witnessLabel,
      status: input.status,
      selected_species_id:
        input.status === 'species_match' ? input.selectedSpeciesId ?? null : null,
      selected_species:
        input.status === 'species_match' ? input.selectedSpecies ?? null : null,
      observation_note: input.observationNote.trim(),
      submitted_by: input.actor.id,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Could not submit witness observation');
  }
  return data as SnakeWitnessObservation;
}

export async function createSnakebiteCase(input: CreateSnakebiteCaseInput): Promise<CaseRecord> {
  if (!input.villageOrLandmark.trim()) {
    throw new Error('Please enter a village or landmark.');
  }
  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const record: CaseRecord = {
      id: crypto.randomUUID(),
      case_code: generateCaseCode('SB'),
      case_type: 'snakebite',
      district: input.district || DEMO_DISTRICT,
      village_or_landmark: input.villageOrLandmark.trim(),
      case_note: input.caseNote.trim(),
      created_by: input.actor.id,
      assigned_asha_id: input.actor.id,
      treating_hospital_id: null,
      requested_blood_group: null,
      requested_component: null,
      requested_units: null,
      status: 'open',
      handover_summary: null,
      handover_mode: null,
      handover_generated_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    dataset.cases = [record, ...dataset.cases];
    writeLocalDataset(dataset);
    return record;
  }

  const { data, error } = await supabase
    .from('cases')
    .insert({
      case_code: generateCaseCode('SB'),
      case_type: 'snakebite',
      district: input.district || DEMO_DISTRICT,
      village_or_landmark: input.villageOrLandmark.trim(),
      case_note: input.caseNote.trim(),
      created_by: input.actor.id,
      assigned_asha_id: input.actor.id,
      status: 'open',
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not create snakebite case');
  return data as CaseRecord;
}

export async function createBloodCase(input: CreateBloodCaseInput): Promise<CaseRecord> {
  if (!input.villageOrLandmark.trim()) {
    throw new Error('Please enter a village or landmark.');
  }
  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const record: CaseRecord = {
      id: crypto.randomUUID(),
      case_code: generateCaseCode('BL'),
      case_type: 'urgent_blood',
      district: input.district || DEMO_DISTRICT,
      village_or_landmark: input.villageOrLandmark.trim(),
      case_note: input.caseNote.trim(),
      created_by: input.actor.id,
      assigned_asha_id: input.actor.role === 'asha' ? input.actor.id : DEMO_PROFILES[0].id,
      treating_hospital_id: input.treatingHospitalId,
      requested_blood_group: input.bloodGroup,
      requested_component: input.component,
      requested_units: input.units,
      status: 'open',
      handover_summary: null,
      handover_mode: null,
      handover_generated_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    dataset.cases = [record, ...dataset.cases];
    writeLocalDataset(dataset);
    return record;
  }

  const { data, error } = await supabase
    .from('cases')
    .insert({
      case_code: generateCaseCode('BL'),
      case_type: 'urgent_blood',
      district: input.district || DEMO_DISTRICT,
      village_or_landmark: input.villageOrLandmark.trim(),
      case_note: input.caseNote.trim(),
      created_by: input.actor.id,
      assigned_asha_id: input.actor.role === 'asha' ? input.actor.id : null,
      treating_hospital_id: input.treatingHospitalId,
      requested_blood_group: input.bloodGroup,
      requested_component: input.component,
      requested_units: input.units,
      status: 'open',
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not create blood case');
  return data as CaseRecord;
}

export async function submitSnakePhoto(input: SubmitSnakePhotoInput): Promise<SnakePhotoReview> {
  if (!input.safetyAcknowledged) {
    throw new Error('Please confirm the photo was already taken safely without approaching the snake.');
  }
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    let storagePath = '';
    if (input.samplePhotoId) {
      storagePath = `${LOCAL_PHOTO_PREFIX}${input.samplePhotoId}`;
    } else if (input.file) {
      const dataUrl = await fileToDataUrl(input.file);
      const customId = `upload-${Date.now()}`;
      localStorage.setItem(`arogya_photo_${customId}`, dataUrl);
      storagePath = `${LOCAL_PHOTO_PREFIX}${customId}`;
    } else {
      throw new Error('Select a photo file or choose a sample demo photo.');
    }

    const review: SnakePhotoReview = {
      id: crypto.randomUUID(),
      case_id: input.caseId,
      uploaded_by: input.actor.id,
      storage_path: storagePath,
      safety_acknowledged: true,
      ai_suggestion: null,
      ai_status: 'not_requested',
      ai_is_simulated: false,
      ai_is_unverified: true,
      ai_suggested_at: null,
      reviewer_result: null,
      reviewer_note: null,
      review_status: 'pending',
      published_to_asha: false,
      reviewed_by: null,
      reviewed_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    dataset.snakePhotoReviews = [review, ...dataset.snakePhotoReviews];
    writeLocalDataset(dataset);
    return review;
  }

  let fileBlob: Blob;
  let ext = 'jpg';
  if (input.file) {
    fileBlob = input.file;
    ext = input.file.name.split('.').pop()?.toLowerCase() || 'jpg';
  } else if (input.samplePhotoId) {
    const sample = SAMPLE_SNAKE_PHOTOS.find((s) => s.id === input.samplePhotoId);
    if (!sample) throw new Error('Sample photo not found');
    const resp = await fetch(sample.dataUrl);
    fileBlob = await resp.blob();
    ext = 'png';
  } else {
    throw new Error('Select a photo file or sample photo.');
  }

  const storagePath = `${input.actor.id}/${input.caseId}-${Date.now()}.${ext}`;
  const { error: uploadErr } = await supabase.storage
    .from('snake-photos')
    .upload(storagePath, fileBlob, { upsert: false });

  if (uploadErr) throw new Error(`Photo upload failed: ${uploadErr.message}`);

  const { data, error } = await supabase
    .from('snake_photo_reviews')
    .insert({
      case_id: input.caseId,
      uploaded_by: input.actor.id,
      storage_path: storagePath,
      safety_acknowledged: true,
      review_status: 'pending',
      published_to_asha: false,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not create photo review');
  return data as SnakePhotoReview;
}

export async function requestAiSuggestionForReview(
  reviewId: string,
  actor: Profile
): Promise<SnakePhotoReview> {
  if (actor.role !== 'snake_reviewer') {
    throw new Error('Only the snake reviewer may request an AI suggestion.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const idx = dataset.snakePhotoReviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) throw new Error('Review not found');
    const review = dataset.snakePhotoReviews[idx];

    let simulatedSuggestion = 'Common Krait (Bungarus caeruleus)';
    if (review.storage_path.startsWith(LOCAL_PHOTO_PREFIX)) {
      const sampleId = review.storage_path.slice(LOCAL_PHOTO_PREFIX.length);
      const sample = SAMPLE_SNAKE_PHOTOS.find((s) => s.id === sampleId);
      if (sample) {
        simulatedSuggestion = sample.simulatedHint;
      } else {
        const image = getDemoPhotoDataUrl(review.storage_path);
        if (!image) throw new Error('The photo is unavailable in this browser.');
        let response: Response;
        try {
          response = await fetch('http://127.0.0.1:8766/predict', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }),
            signal: AbortSignal.timeout(30000),
          });
        } catch {
          throw new Error('Local research model is unavailable. Start the model service or review manually.');
        }
        const result = await response.json();
        if (!response.ok || !result.candidate) throw new Error(result.error || 'Could not analyze the photo.');
        const latestDataset = readLocalDataset();
        const latestIndex = latestDataset.snakePhotoReviews.findIndex((item) => item.id === reviewId);
        if (latestIndex === -1) throw new Error('The review is no longer available.');
        const updated: SnakePhotoReview = {
          ...latestDataset.snakePhotoReviews[latestIndex],
          ai_suggestion: `Experimental two-class comparison: ${result.candidate}. NOT an identification. Unknown species can be misclassified; expert review required.`,
          ai_status: 'suggested', ai_is_simulated: false, ai_is_unverified: true,
          ai_suggested_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        };
        latestDataset.snakePhotoReviews[latestIndex] = updated;
        writeLocalDataset(latestDataset);
        return updated;
      }
    }

    const updated: SnakePhotoReview = {
      ...review,
      ai_suggestion: simulatedSuggestion,
      ai_status: 'simulated',
      ai_is_simulated: true,
      ai_is_unverified: true,
      ai_suggested_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    dataset.snakePhotoReviews[idx] = updated;
    writeLocalDataset(dataset);
    return updated;
  }

  const { data, error } = await supabase.functions.invoke('suggest-snake-species', {
    body: { reviewId },
  });
  if (error) throw new Error(error.message);
  if (!data?.review) throw new Error('No review returned from suggestion service');
  return data.review as SnakePhotoReview;
}

export async function publishSnakeReview(
  input: PublishSnakeReviewInput
): Promise<SnakePhotoReview> {
  if (input.actor.role !== 'snake_reviewer') {
    throw new Error('Only a snake reviewer can publish an identification.');
  }
  const nowIso = new Date().toISOString();
  const cleanResult = input.reviewerResult.trim() || 'Unable to identify';

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const idx = dataset.snakePhotoReviews.findIndex((r) => r.id === input.reviewId);
    if (idx === -1) throw new Error('Review not found');
    const updated: SnakePhotoReview = {
      ...dataset.snakePhotoReviews[idx],
      reviewer_result: cleanResult,
      reviewer_note: input.reviewerNote.trim() || null,
      review_status: 'published',
      published_to_asha: true,
      reviewed_by: input.actor.id,
      reviewed_at: nowIso,
      updated_at: nowIso,
    };
    dataset.snakePhotoReviews[idx] = updated;
    writeLocalDataset(dataset);
    return updated;
  }

  const { data, error } = await supabase
    .from('snake_photo_reviews')
    .update({
      reviewer_result: cleanResult,
      reviewer_note: input.reviewerNote.trim() || null,
      review_status: 'published',
      published_to_asha: true,
      reviewed_by: input.actor.id,
      reviewed_at: nowIso,
    })
    .eq('id', input.reviewId)
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not publish review');
  return data as SnakePhotoReview;
}

export async function requestHospitalConfirmation(
  input: RequestHospitalConfirmationInput
): Promise<FacilityRequest> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const dueIso = new Date(now + 5 * 60_000).toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const req: FacilityRequest = {
      id: crypto.randomUUID(),
      case_id: input.caseId,
      request_type: 'antivenom_receiving',
      target_facility_id: input.targetFacilityId,
      requesting_facility_id: null,
      requested_by: input.actor.id,
      requested_blood_group: null,
      requested_component: null,
      requested_units: null,
      status: 'pending',
      confirmed_antivenom: null,
      confirmed_receiving: null,
      confirmed_units: null,
      response_note: null,
      responded_by: null,
      requested_at: nowIso,
      responded_at: null,
      response_due_at: dueIso,
      updated_at: nowIso,
    };
    dataset.facilityRequests = [req, ...dataset.facilityRequests];
    const caseIdx = dataset.cases.findIndex((c) => c.id === input.caseId);
    if (caseIdx !== -1) {
      dataset.cases[caseIdx] = {
        ...dataset.cases[caseIdx],
        status: 'coordinating',
        updated_at: nowIso,
      };
    }
    writeLocalDataset(dataset);
    return req;
  }

  const { data, error } = await supabase
    .from('facility_requests')
    .insert({
      case_id: input.caseId,
      request_type: 'antivenom_receiving',
      target_facility_id: input.targetFacilityId,
      requested_by: input.actor.id,
      status: 'pending',
      response_due_at: dueIso,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not submit confirmation request');
  return data as FacilityRequest;
}

export async function respondToHospitalConfirmation(
  input: RespondHospitalConfirmationInput
): Promise<FacilityRequest> {
  if (input.actor.role !== 'hospital_staff' || !input.actor.facility_id) {
    throw new Error('Only authorized hospital staff can respond to this request.');
  }
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const idx = dataset.facilityRequests.findIndex((r) => r.id === input.requestId);
    if (idx === -1) throw new Error('Request not found');
    const existing = dataset.facilityRequests[idx];
    if (existing.target_facility_id !== input.actor.facility_id) {
      throw new Error('Not authorized to respond for another facility.');
    }

    const updated: FacilityRequest = {
      ...existing,
      status: input.decision,
      confirmed_antivenom: input.decision === 'confirmed' ? input.confirmedAntivenom : false,
      confirmed_receiving: input.decision === 'confirmed' ? input.confirmedReceiving : false,
      response_note: input.note.trim() || null,
      responded_by: input.actor.id,
      responded_at: nowIso,
      updated_at: nowIso,
    };
    dataset.facilityRequests[idx] = updated;
    if (input.decision === 'confirmed') {
      const caseIdx = dataset.cases.findIndex((c) => c.id === existing.case_id);
      if (caseIdx !== -1) {
        dataset.cases[caseIdx] = {
          ...dataset.cases[caseIdx],
          treating_hospital_id: existing.target_facility_id,
          status: 'coordinating',
          updated_at: nowIso,
        };
      }
    }
    writeLocalDataset(dataset);
    return updated;
  }

  const { data, error } = await supabase
    .from('facility_requests')
    .update({
      status: input.decision,
      confirmed_antivenom: input.decision === 'confirmed' ? input.confirmedAntivenom : false,
      confirmed_receiving: input.decision === 'confirmed' ? input.confirmedReceiving : false,
      response_note: input.note.trim() || null,
      responded_by: input.actor.id,
      responded_at: nowIso,
    })
    .eq('id', input.requestId)
    .eq('target_facility_id', input.actor.facility_id)
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not update confirmation');
  const updatedReq = data as FacilityRequest;
  if (input.decision === 'confirmed') {
    await supabase
      .from('cases')
      .update({
        treating_hospital_id: updatedReq.target_facility_id,
        status: 'coordinating',
      })
      .eq('id', updatedReq.case_id);
  }
  return updatedReq;
}

export async function submitBloodSupplyRequest(
  input: SubmitBloodRequestInput
): Promise<FacilityRequest> {
  if (input.actor.role !== 'hospital_staff' || !input.actor.facility_id) {
    throw new Error('Only hospital staff can submit formal blood supply requests.');
  }
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const dueIso = new Date(now + 5 * 60_000).toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const req: FacilityRequest = {
      id: crypto.randomUUID(),
      case_id: input.caseId,
      request_type: 'blood_supply',
      target_facility_id: input.targetBloodCentreId,
      requesting_facility_id: input.requestingHospitalId,
      requested_by: input.actor.id,
      requested_blood_group: input.bloodGroup,
      requested_component: input.component,
      requested_units: input.units,
      status: 'pending',
      confirmed_antivenom: null,
      confirmed_receiving: null,
      confirmed_units: null,
      response_note: null,
      responded_by: null,
      requested_at: nowIso,
      responded_at: null,
      response_due_at: dueIso,
      updated_at: nowIso,
    };
    dataset.facilityRequests = [req, ...dataset.facilityRequests];
    const caseIdx = dataset.cases.findIndex((c) => c.id === input.caseId);
    if (caseIdx !== -1) {
      dataset.cases[caseIdx] = {
        ...dataset.cases[caseIdx],
        treating_hospital_id: input.requestingHospitalId,
        status: 'coordinating',
        updated_at: nowIso,
      };
    }
    writeLocalDataset(dataset);
    return req;
  }

  const { data, error } = await supabase
    .from('facility_requests')
    .insert({
      case_id: input.caseId,
      request_type: 'blood_supply',
      target_facility_id: input.targetBloodCentreId,
      requesting_facility_id: input.requestingHospitalId,
      requested_by: input.actor.id,
      requested_blood_group: input.bloodGroup,
      requested_component: input.component,
      requested_units: input.units,
      status: 'pending',
      response_due_at: dueIso,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not submit blood request');
  await supabase
    .from('cases')
    .update({
      treating_hospital_id: input.requestingHospitalId,
      status: 'coordinating',
    })
    .eq('id', input.caseId);
  return data as FacilityRequest;
}

export async function respondToBloodRequest(
  input: RespondBloodRequestInput
): Promise<FacilityRequest> {
  if (input.actor.role !== 'blood_centre_staff' || !input.actor.facility_id) {
    throw new Error('Only authorized blood-centre staff can respond.');
  }
  if (
    input.decision === 'confirmed' &&
    (input.confirmedUnits === null || input.confirmedUnits <= 0)
  ) {
    throw new Error(
      'Confirmed units must be at least 1. Use Decline if no units can be supplied.'
    );
  }
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const idx = dataset.facilityRequests.findIndex((r) => r.id === input.requestId);
    if (idx === -1) throw new Error('Request not found');
    const existing = dataset.facilityRequests[idx];
    if (existing.target_facility_id !== input.actor.facility_id) {
      throw new Error('Not authorized to respond for another blood centre.');
    }

    const updated: FacilityRequest = {
      ...existing,
      status: input.decision,
      confirmed_units: input.decision === 'confirmed' ? input.confirmedUnits : 0,
      response_note: input.note.trim() || null,
      responded_by: input.actor.id,
      responded_at: nowIso,
      updated_at: nowIso,
    };
    dataset.facilityRequests[idx] = updated;
    writeLocalDataset(dataset);
    return updated;
  }

  const { data, error } = await supabase
    .from('facility_requests')
    .update({
      status: input.decision,
      confirmed_units: input.decision === 'confirmed' ? input.confirmedUnits : 0,
      response_note: input.note.trim() || null,
      responded_by: input.actor.id,
      responded_at: nowIso,
    })
    .eq('id', input.requestId)
    .eq('target_facility_id', input.actor.facility_id)
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Could not update blood request');
  return data as FacilityRequest;
}

export async function markRequestUnanswered(requestId: string): Promise<FacilityRequest> {
  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const idx = dataset.facilityRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) throw new Error('Request not found');
    const existing = dataset.facilityRequests[idx];
    if (existing.status !== 'pending') return existing;
    const updated: FacilityRequest = {
      ...existing,
      status: 'unanswered',
      response_note: existing.response_note || 'No response received in time window',
      responded_at: nowIso,
      updated_at: nowIso,
    };
    dataset.facilityRequests[idx] = updated;
    writeLocalDataset(dataset);
    return updated;
  }

  const { data, error } = await supabase.rpc('mark_request_unanswered', {
    p_request_id: requestId,
  });
  if (error || !data) throw new Error(error?.message || 'Could not mark request unanswered');
  return data as FacilityRequest;
}

export async function updateHospitalAntivenomStock(input: UpdateAntivenomStockInput): Promise<void> {
  if (input.actor.role !== 'hospital_staff' || input.actor.facility_id !== input.facilityId) {
    throw new Error('You may only update antivenom stock for your own hospital.');
  }
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const facIdx = dataset.facilities.findIndex((f) => f.id === input.facilityId);
    if (facIdx !== -1) {
      dataset.facilities[facIdx] = {
        ...dataset.facilities[facIdx],
        antivenom_available: input.available,
        antivenom_vials_reported: input.vialsReported,
        receiving_capable: input.receivingCapable,
        antivenom_updated_at: nowIso,
        updated_at: nowIso,
      };
    }
    const invIdx = dataset.inventory.findIndex(
      (i) => i.facility_id === input.facilityId && i.item_category === 'antivenom'
    );
    if (invIdx !== -1) {
      dataset.inventory[invIdx] = {
        ...dataset.inventory[invIdx],
        units_reported: input.vialsReported,
        available: input.available,
        note: input.note.trim() || null,
        updated_by: input.actor.id,
        updated_at: nowIso,
      };
    }
    writeLocalDataset(dataset);
    return;
  }

  const { error: facErr } = await supabase
    .from('facilities')
    .update({
      antivenom_available: input.available,
      antivenom_vials_reported: input.vialsReported,
      receiving_capable: input.receivingCapable,
      antivenom_updated_at: nowIso,
    })
    .eq('id', input.facilityId);

  if (facErr) throw new Error(facErr.message);

  const { error: invErr } = await supabase
    .from('inventory')
    .update({
      units_reported: input.vialsReported,
      available: input.available,
      note: input.note.trim() || null,
      updated_by: input.actor.id,
      updated_at: nowIso,
    })
    .eq('facility_id', input.facilityId)
    .eq('item_category', 'antivenom');

  if (invErr) throw new Error(invErr.message);
}

export async function updateBloodStock(input: UpdateBloodStockInput): Promise<void> {
  if (input.actor.role !== 'blood_centre_staff' || input.actor.facility_id !== input.facilityId) {
    throw new Error('You may only update blood inventory for your own blood centre.');
  }
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const dataset = readLocalDataset();
    const invIdx = dataset.inventory.findIndex(
      (i) =>
        i.facility_id === input.facilityId &&
        i.item_category === 'blood' &&
        i.blood_group === input.bloodGroup &&
        i.component === input.component
    );
    if (invIdx !== -1) {
      dataset.inventory[invIdx] = {
        ...dataset.inventory[invIdx],
        units_reported: input.unitsReported,
        available: input.available && input.unitsReported > 0,
        note: input.note.trim() || null,
        updated_by: input.actor.id,
        updated_at: nowIso,
      };
    } else {
      dataset.inventory.push({
        id: crypto.randomUUID(),
        facility_id: input.facilityId,
        item_category: 'blood',
        blood_group: input.bloodGroup,
        component: input.component,
        units_reported: input.unitsReported,
        available: input.available && input.unitsReported > 0,
        note: input.note.trim() || null,
        updated_by: input.actor.id,
        updated_at: nowIso,
      });
    }
    writeLocalDataset(dataset);
    return;
  }

  const { data: existing } = await supabase
    .from('inventory')
    .select('id')
    .eq('facility_id', input.facilityId)
    .eq('item_category', 'blood')
    .eq('blood_group', input.bloodGroup)
    .eq('component', input.component)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from('inventory')
      .update({
        units_reported: input.unitsReported,
        available: input.available && input.unitsReported > 0,
        note: input.note.trim() || null,
        updated_by: input.actor.id,
        updated_at: nowIso,
      })
      .eq('id', existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('inventory').insert({
      facility_id: input.facilityId,
      item_category: 'blood',
      blood_group: input.bloodGroup,
      component: input.component,
      units_reported: input.unitsReported,
      available: input.available && input.unitsReported > 0,
      note: input.note.trim() || null,
      updated_by: input.actor.id,
      updated_at: nowIso,
    });
    if (error) throw new Error(error.message);
  }
}
