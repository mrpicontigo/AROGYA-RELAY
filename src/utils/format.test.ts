import { describe, expect, it } from 'vitest';
import { createInitialDemoDataset } from '../data/demoSeed';
import {
  findNextMatchingBloodCentre,
  findNextMatchingHospital,
} from './format';
import { FacilityRequest } from '../types/domain';

describe('next matching facility selection', () => {
  it('returns the next snakebite-capable hospital after a declined or unanswered request without filtering by species', () => {
    const dataset = createInitialDemoDataset();
    const declinedReq: FacilityRequest = {
      id: 'req-1',
      case_id: 'case-1',
      request_type: 'antivenom_receiving',
      target_facility_id: '11111111-1111-4111-8111-111111111101', // CHC Kutra
      requesting_facility_id: null,
      requested_by: 'demo-asha-1',
      requested_blood_group: null,
      requested_component: null,
      requested_units: null,
      status: 'declined',
      confirmed_antivenom: false,
      confirmed_receiving: false,
      confirmed_units: null,
      response_note: 'No bed',
      responded_by: 'demo-hosp-kutra',
      requested_at: new Date().toISOString(),
      responded_at: new Date().toISOString(),
      response_due_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const next = findNextMatchingHospital(dataset.facilities, [declinedReq], 'Sundargarh');
    expect(next?.id).toBe('11111111-1111-4111-8111-111111111102'); // SDH Rajgangpur
  });

  it('returns the next blood centre with matching ABO/Rh group and component after decline/unanswered', () => {
    const dataset = createInitialDemoDataset();
    const unansweredReq: FacilityRequest = {
      id: 'req-b1',
      case_id: 'case-b1',
      request_type: 'blood_supply',
      target_facility_id: '22222222-2222-4222-8222-222222222201', // Sundargarh Blood Centre
      requesting_facility_id: '11111111-1111-4111-8111-111111111101',
      requested_by: 'demo-hosp-kutra',
      requested_blood_group: 'O-',
      requested_component: 'packed_red_cells',
      requested_units: 2,
      status: 'unanswered',
      confirmed_antivenom: null,
      confirmed_receiving: null,
      confirmed_units: null,
      response_note: 'No response',
      responded_by: null,
      requested_at: new Date().toISOString(),
      responded_at: new Date().toISOString(),
      response_due_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const next = findNextMatchingBloodCentre(
      dataset.facilities,
      dataset.inventory,
      [unansweredReq],
      'Sundargarh',
      'O-',
      'packed_red_cells'
    );

    expect(next?.facility.id).toBe('22222222-2222-4222-8222-222222222202'); // Rourkela Red Cross
    expect(next?.inventory.units_reported).toBe(5);
  });

  it('returns null when all snakebite hospitals in the district have already been requested', () => {
    const dataset = createInitialDemoDataset();
    const allHospitalIds = dataset.facilities
      .filter((f) => f.facility_type === 'hospital' && f.snakebite_capable)
      .map((f) => f.id);

    const reqs: FacilityRequest[] = allHospitalIds.map((id, idx) => ({
      id: `req-all-${idx}`,
      case_id: 'case-1',
      request_type: 'antivenom_receiving',
      target_facility_id: id,
      requesting_facility_id: null,
      requested_by: 'demo-asha-1',
      requested_blood_group: null,
      requested_component: null,
      requested_units: null,
      status: 'declined',
      confirmed_antivenom: false,
      confirmed_receiving: false,
      confirmed_units: null,
      response_note: 'Full',
      responded_by: 'staff',
      requested_at: new Date().toISOString(),
      responded_at: new Date().toISOString(),
      response_due_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    expect(findNextMatchingHospital(dataset.facilities, reqs, 'Sundargarh')).toBeNull();
  });

  it('returns null when no blood centres match a rare blood group/component', () => {
    const dataset = createInitialDemoDataset();
    const next = findNextMatchingBloodCentre(
      dataset.facilities,
      dataset.inventory,
      [],
      'Sundargarh',
      'AB-',
      'platelets'
    );
    expect(next).toBeNull();
  });
});
