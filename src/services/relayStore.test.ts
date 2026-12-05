import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_PROFILES } from '../data/demoSeed';
import {
  createBloodCase,
  createSnakebiteCase,
  fetchAppDataset,
  markRequestUnanswered,
  publishSnakeReview,
  requestAiSuggestionForReview,
  requestHospitalConfirmation,
  resetLocalDemoDataset,
  respondToBloodRequest,
  respondToHospitalConfirmation,
  submitBloodSupplyRequest,
  submitSnakePhoto,
} from './relayStore';

function setupMemoryStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
    },
    configurable: true,
  });
  if (typeof globalThis.window === 'undefined') {
    Object.defineProperty(globalThis, 'window', {
      value: globalThis,
      configurable: true,
    });
  }
}

describe('Arogya Relay Demo MVP Flows', () => {
  const asha = DEMO_PROFILES.find((p) => p.role === 'asha')!;
  const hospKutra = DEMO_PROFILES.find((p) => p.id === 'demo-hosp-kutra')!;
  const hospRajgangpur = DEMO_PROFILES.find((p) => p.id === 'demo-hosp-rajgangpur')!;
  const bcSundargarh = DEMO_PROFILES.find((p) => p.id === 'demo-bc-sundargarh')!;
  const bcRourkela = DEMO_PROFILES.find((p) => p.id === 'demo-bc-rourkela')!;
  const reviewer = DEMO_PROFILES.find((p) => p.role === 'snake_reviewer')!;

  beforeEach(() => {
    setupMemoryStorage();
    resetLocalDemoDataset();
  });

  it('Flow 1: Snakebite case opens immediately, photo stays private until reviewer publishes, hospital confirms separately', async () => {
    const sbCase = await createSnakebiteCase({
      district: 'Sundargarh',
      villageOrLandmark: 'Kutra Bazar',
      caseNote: 'Bitten on ankle 20 mins ago',
      actor: asha,
    });

    // Hospitals available before any photo
    let data = await fetchAppDataset();
    const hospitals = data.facilities.filter(
      (f) => f.facility_type === 'hospital' && f.snakebite_capable
    );
    expect(hospitals.length).toBeGreaterThanOrEqual(3);

    // Submit optional photo with safety acknowledgement
    const review = await submitSnakePhoto({
      caseId: sbCase.id,
      samplePhotoId: 'sample-cobra',
      safetyAcknowledged: true,
      actor: asha,
    });
    expect(review.published_to_asha).toBe(false);

    // Reviewer requests simulated suggestion (marked unverified & simulated)
    const suggested = await requestAiSuggestionForReview(review.id, reviewer);
    expect(suggested.ai_is_unverified).toBe(true);
    expect(suggested.ai_is_simulated).toBe(true);
    expect(suggested.published_to_asha).toBe(false);

    // Reviewer approves & publishes identification
    const published = await publishSnakeReview({
      reviewId: review.id,
      reviewerResult: 'Spectacled Cobra (Naja naja)',
      reviewerNote: 'Hood marking visible',
      actor: reviewer,
    });
    expect(published.published_to_asha).toBe(true);

    // ASHA requests hospital confirmation & Hospital confirms
    const req = await requestHospitalConfirmation({
      caseId: sbCase.id,
      targetFacilityId: hospKutra.facility_id!,
      actor: asha,
    });
    const confirmed = await respondToHospitalConfirmation({
      requestId: req.id,
      decision: 'confirmed',
      confirmedAntivenom: true,
      confirmedReceiving: true,
      note: '14 vials ready',
      actor: hospKutra,
    });

    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.confirmed_antivenom).toBe(true);
    expect(confirmed.confirmed_receiving).toBe(true);

    // Unauthorized hospital cannot respond for another facility
    await expect(
      respondToHospitalConfirmation({
        requestId: req.id,
        decision: 'declined',
        confirmedAntivenom: false,
        confirmedReceiving: false,
        note: 'Spoof',
        actor: hospRajgangpur,
      })
    ).rejects.toThrow(/Not authorized/i);

    data = await fetchAppDataset();
    expect(data.snakePhotoReviews[0].published_to_asha).toBe(true);
    expect(data.facilityRequests[0].status).toBe('confirmed');
  });

  it('Flow 2 & 3: O-negative PRBC request -> decline/unanswered -> next blood centre confirms separately from reported stock', async () => {
    const bloodCase = await createBloodCase({
      district: 'Sundargarh',
      villageOrLandmark: 'Biringatoli',
      caseNote: 'Urgent O- PRBC needed',
      bloodGroup: 'O-',
      component: 'packed_red_cells',
      units: 2,
      treatingHospitalId: hospKutra.facility_id,
      actor: asha,
    });

    // Hospital submits request to Sundargarh Blood Centre
    const req1 = await submitBloodSupplyRequest({
      caseId: bloodCase.id,
      targetBloodCentreId: bcSundargarh.facility_id!,
      requestingHospitalId: hospKutra.facility_id!,
      bloodGroup: 'O-',
      component: 'packed_red_cells',
      units: 2,
      actor: hospKutra,
    });

    // Sundargarh declines (or goes unanswered)
    const declined = await respondToBloodRequest({
      requestId: req1.id,
      decision: 'declined',
      confirmedUnits: 0,
      note: 'Units reserved for ongoing cross-match',
      actor: bcSundargarh,
    });
    expect(declined.status).toBe('declined');

    // Hospital submits to next matching centre (Rourkela Red Cross)
    const req2 = await submitBloodSupplyRequest({
      caseId: bloodCase.id,
      targetBloodCentreId: bcRourkela.facility_id!,
      requestingHospitalId: hospKutra.facility_id!,
      bloodGroup: 'O-',
      component: 'packed_red_cells',
      units: 2,
      actor: hospKutra,
    });

    // Test unanswered helper on another pending request
    const req3 = await submitBloodSupplyRequest({
      caseId: bloodCase.id,
      targetBloodCentreId: '22222222-2222-4222-8222-222222222203',
      requestingHospitalId: hospKutra.facility_id!,
      bloodGroup: 'O-',
      component: 'packed_red_cells',
      units: 2,
      actor: hospKutra,
    });
    const unanswered = await markRequestUnanswered(req3.id);
    expect(unanswered.status).toBe('unanswered');

    // Rourkela confirms 2 units (reported stock remains 5, separate from confirmed_units=2)
    const confirmed = await respondToBloodRequest({
      requestId: req2.id,
      decision: 'confirmed',
      confirmedUnits: 2,
      note: 'Send requisition & sample',
      actor: bcRourkela,
    });
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.confirmed_units).toBe(2);

    const data = await fetchAppDataset();
    const rourkelaInv = data.inventory.find(
      (i) =>
        i.facility_id === bcRourkela.facility_id &&
        i.blood_group === 'O-' &&
        i.component === 'packed_red_cells'
    );
    expect(rourkelaInv?.units_reported).toBe(5);
  });
});
