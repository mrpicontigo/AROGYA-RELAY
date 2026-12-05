import { AppDataset, DEMO_DISTRICT, Profile } from '../types/domain';

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

export const DEMO_PROFILES: Profile[] = [
  {
    id: 'demo-asha-1',
    role: 'asha',
    full_name: 'Sunita Lakra (ASHA — Kutra)',
    phone: '+91 94370 11220',
    district: DEMO_DISTRICT,
    facility_id: null,
    email: 'asha.kutra@arogyarelay.demo',
  },
  {
    id: 'demo-hosp-kutra',
    role: 'hospital_staff',
    full_name: 'Dr. Ramesh Nayak (CHC Kutra)',
    phone: '+91 6622 241108',
    district: DEMO_DISTRICT,
    facility_id: '11111111-1111-4111-8111-111111111101',
    email: 'hosp.kutra@arogyarelay.demo',
  },
  {
    id: 'demo-hosp-rajgangpur',
    role: 'hospital_staff',
    full_name: 'Dr. Priya Mohanty (SDH Rajgangpur)',
    phone: '+91 6624 220102',
    district: DEMO_DISTRICT,
    facility_id: '11111111-1111-4111-8111-111111111102',
    email: 'hosp.rajgangpur@arogyarelay.demo',
  },
  {
    id: 'demo-bc-sundargarh',
    role: 'blood_centre_staff',
    full_name: 'Bikash Patel (Sundargarh Blood Centre)',
    phone: '+91 6622 272555',
    district: DEMO_DISTRICT,
    facility_id: '22222222-2222-4222-8222-222222222201',
    email: 'bc.sundargarh@arogyarelay.demo',
  },
  {
    id: 'demo-bc-rourkela',
    role: 'blood_centre_staff',
    full_name: 'Meera Das (Rourkela Red Cross Blood Centre)',
    phone: '+91 6612 510444',
    district: DEMO_DISTRICT,
    facility_id: '22222222-2222-4222-8222-222222222202',
    email: 'bc.rourkela@arogyarelay.demo',
  },
  {
    id: 'demo-reviewer-1',
    role: 'snake_reviewer',
    full_name: 'Dr. Arvind Behera (Snake ID Reviewer)',
    phone: '+91 94370 55443',
    district: DEMO_DISTRICT,
    facility_id: null,
    email: 'reviewer@arogyarelay.demo',
  },
];

export const SAMPLE_SNAKE_PHOTOS: {
  id: string;
  label: string;
  simulatedHint: string;
  dataUrl: string;
}[] = [
  {
    id: 'sample-cobra',
    label: 'Sample Photo A (hooded pattern, taken from safe distance)',
    simulatedHint: 'Spectacled Cobra (Naja naja)',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
          <rect width="480" height="320" fill="#d6cbb5"/>
          <path d="M40 270 Q120 220 180 240 T300 200 Q340 160 320 110" stroke="#5c4028" stroke-width="26" fill="none" stroke-linecap="round"/>
          <ellipse cx="320" cy="100" rx="34" ry="26" fill="#4e3520"/>
          <path d="M302 98 Q312 85 320 98 Q328 85 338 98" stroke="#f5e6c8" stroke-width="4" fill="none"/>
          <circle cx="309" cy="84" r="3" fill="#111"/>
          <circle cx="331" cy="84" r="3" fill="#111"/>
          <rect x="12" y="12" width="270" height="28" rx="6" fill="#1e293b" fill-opacity="0.82"/>
          <text x="22" y="31" fill="#f8fafc" font-family="sans-serif" font-size="13">DEMO SAMPLE PHOTO A — Safe Distance</text>
        </svg>`
      ),
  },
  {
    id: 'sample-krait',
    label: 'Sample Photo B (banded dark body, evening porch)',
    simulatedHint: 'Common Krait (Bungarus caeruleus)',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
          <rect width="480" height="320" fill="#9ca3af"/>
          <path d="M55 245 Q150 180 230 220 T410 155" stroke="#1e293b" stroke-width="22" fill="none" stroke-linecap="round"/>
          <path d="M110 212 L118 225 M165 198 L172 213 M222 214 L230 228 M280 205 L286 219 M340 182 L346 196" stroke="#f8fafc" stroke-width="4"/>
          <rect x="12" y="12" width="270" height="28" rx="6" fill="#1e293b" fill-opacity="0.82"/>
          <text x="22" y="31" fill="#f8fafc" font-family="sans-serif" font-size="13">DEMO SAMPLE PHOTO B — Safe Distance</text>
        </svg>`
      ),
  },
  {
    id: 'sample-unclear',
    label: 'Sample Photo C (blurry / tail only in grass)',
    simulatedHint: 'Unable to identify',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
          <rect width="480" height="320" fill="#a3b18a"/>
          <path d="M80 250 Q160 220 220 235" stroke="#588157" stroke-width="18" fill="none" stroke-opacity="0.65" stroke-linecap="round"/>
          <path d="M120 280 L135 200 M190 290 L180 210 M240 285 L260 205" stroke="#3a5a40" stroke-width="6"/>
          <rect x="12" y="12" width="290" height="28" rx="6" fill="#1e293b" fill-opacity="0.82"/>
          <text x="22" y="31" fill="#f8fafc" font-family="sans-serif" font-size="13">DEMO SAMPLE PHOTO C — Unclear Grass</text>
        </svg>`
      ),
  },
];

export function createInitialDemoDataset(): AppDataset {
  return {
    profiles: DEMO_PROFILES,
    facilities: [
      {
        id: '11111111-1111-4111-8111-111111111101',
        code: 'HOSP-CHC-KUTRA',
        name: 'CHC Kutra Community Health Centre',
        facility_type: 'hospital',
        district: DEMO_DISTRICT,
        block_or_area: 'Kutra Block (12 km from Kutra Bazar)',
        phone: '+91 6622 241108',
        snakebite_capable: true,
        antivenom_available: true,
        antivenom_vials_reported: 14,
        receiving_capable: true,
        antivenom_updated_at: minsAgo(18),
        distance_order: 1,
        updated_at: minsAgo(18),
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        code: 'HOSP-SDH-RAJGANGPUR',
        name: 'Sub-Divisional Hospital Rajgangpur',
        facility_type: 'hospital',
        district: DEMO_DISTRICT,
        block_or_area: 'Rajgangpur Town (22 km)',
        phone: '+91 6624 220102',
        snakebite_capable: true,
        antivenom_available: true,
        antivenom_vials_reported: 24,
        receiving_capable: true,
        antivenom_updated_at: minsAgo(35),
        distance_order: 2,
        updated_at: minsAgo(35),
      },
      {
        id: '11111111-1111-4111-8111-111111111103',
        code: 'HOSP-DHH-SUNDARGARH',
        name: 'District Headquarters Hospital Sundargarh',
        facility_type: 'hospital',
        district: DEMO_DISTRICT,
        block_or_area: 'Sundargarh Town (36 km)',
        phone: '+91 6622 272201',
        snakebite_capable: true,
        antivenom_available: true,
        antivenom_vials_reported: 42,
        receiving_capable: true,
        antivenom_updated_at: minsAgo(12),
        distance_order: 3,
        updated_at: minsAgo(12),
      },
      {
        id: '22222222-2222-4222-8222-222222222201',
        code: 'BC-SUNDARGARH-DHH',
        name: 'Sundargarh District Blood Centre',
        facility_type: 'blood_centre',
        district: DEMO_DISTRICT,
        block_or_area: 'DHH Campus, Sundargarh',
        phone: '+91 6622 272555',
        snakebite_capable: false,
        antivenom_available: false,
        antivenom_vials_reported: 0,
        receiving_capable: false,
        antivenom_updated_at: null,
        distance_order: 1,
        updated_at: minsAgo(25),
      },
      {
        id: '22222222-2222-4222-8222-222222222202',
        code: 'BC-ROURKELA-IGH',
        name: 'Rourkela Red Cross Blood Centre',
        facility_type: 'blood_centre',
        district: DEMO_DISTRICT,
        block_or_area: 'Sector 19, Rourkela',
        phone: '+91 6612 510444',
        snakebite_capable: false,
        antivenom_available: false,
        antivenom_vials_reported: 0,
        receiving_capable: false,
        antivenom_updated_at: null,
        distance_order: 2,
        updated_at: minsAgo(14),
      },
      {
        id: '22222222-2222-4222-8222-222222222203',
        code: 'BC-RAJGANGPUR-UNIT',
        name: 'Rajgangpur Regional Blood Storage Unit',
        facility_type: 'blood_centre',
        district: DEMO_DISTRICT,
        block_or_area: 'Station Road, Rajgangpur',
        phone: '+91 6624 221909',
        snakebite_capable: false,
        antivenom_available: false,
        antivenom_vials_reported: 0,
        receiving_capable: false,
        antivenom_updated_at: null,
        distance_order: 3,
        updated_at: minsAgo(55),
      },
    ],
    inventory: [
      {
        id: 'inv-antivenom-1',
        facility_id: '11111111-1111-4111-8111-111111111101',
        item_category: 'antivenom',
        blood_group: null,
        component: null,
        units_reported: 14,
        available: true,
        note: 'Polyvalent ASV vials in emergency fridge',
        updated_by: 'demo-hosp-kutra',
        updated_at: minsAgo(18),
      },
      {
        id: 'inv-antivenom-2',
        facility_id: '11111111-1111-4111-8111-111111111102',
        item_category: 'antivenom',
        blood_group: null,
        component: null,
        units_reported: 24,
        available: true,
        note: 'Polyvalent ASV vials + 24x7 duty doctor',
        updated_by: 'demo-hosp-rajgangpur',
        updated_at: minsAgo(35),
      },
      {
        id: 'inv-antivenom-3',
        facility_id: '11111111-1111-4111-8111-111111111103',
        item_category: 'antivenom',
        blood_group: null,
        component: null,
        units_reported: 42,
        available: true,
        note: 'ICU + Polyvalent ASV stock',
        updated_by: null,
        updated_at: minsAgo(12),
      },
      // Sundargarh District Blood Centre
      {
        id: 'inv-bc1-oneg-prc',
        facility_id: '22222222-2222-4222-8222-222222222201',
        item_category: 'blood',
        blood_group: 'O-',
        component: 'packed_red_cells',
        units_reported: 3,
        available: true,
        note: 'Verified morning stock count',
        updated_by: 'demo-bc-sundargarh',
        updated_at: minsAgo(25),
      },
      {
        id: 'inv-bc1-opos-prc',
        facility_id: '22222222-2222-4222-8222-222222222201',
        item_category: 'blood',
        blood_group: 'O+',
        component: 'packed_red_cells',
        units_reported: 8,
        available: true,
        note: 'Standard cross-match queue open',
        updated_by: 'demo-bc-sundargarh',
        updated_at: minsAgo(25),
      },
      {
        id: 'inv-bc1-apos-prc',
        facility_id: '22222222-2222-4222-8222-222222222201',
        item_category: 'blood',
        blood_group: 'A+',
        component: 'packed_red_cells',
        units_reported: 5,
        available: true,
        note: 'Ready for requisition',
        updated_by: 'demo-bc-sundargarh',
        updated_at: minsAgo(40),
      },
      {
        id: 'inv-bc1-bpos-plt',
        facility_id: '22222222-2222-4222-8222-222222222201',
        item_category: 'blood',
        blood_group: 'B+',
        component: 'platelets',
        units_reported: 4,
        available: true,
        note: 'Random donor platelets',
        updated_by: 'demo-bc-sundargarh',
        updated_at: minsAgo(50),
      },
      {
        id: 'inv-bc1-abpos-pls',
        facility_id: '22222222-2222-4222-8222-222222222201',
        item_category: 'blood',
        blood_group: 'AB+',
        component: 'plasma',
        units_reported: 6,
        available: true,
        note: 'FFP stored at -30C',
        updated_by: 'demo-bc-sundargarh',
        updated_at: minsAgo(60),
      },
      // Rourkela Red Cross Blood Centre
      {
        id: 'inv-bc2-oneg-prc',
        facility_id: '22222222-2222-4222-8222-222222222202',
        item_category: 'blood',
        blood_group: 'O-',
        component: 'packed_red_cells',
        units_reported: 5,
        available: true,
        note: '24x7 issue counter active',
        updated_by: 'demo-bc-rourkela',
        updated_at: minsAgo(14),
      },
      {
        id: 'inv-bc2-oneg-pls',
        facility_id: '22222222-2222-4222-8222-222222222202',
        item_category: 'blood',
        blood_group: 'O-',
        component: 'plasma',
        units_reported: 2,
        available: true,
        note: 'Fresh frozen plasma',
        updated_by: 'demo-bc-rourkela',
        updated_at: minsAgo(30),
      },
      {
        id: 'inv-bc2-bneg-prc',
        facility_id: '22222222-2222-4222-8222-222222222202',
        item_category: 'blood',
        blood_group: 'B-',
        component: 'packed_red_cells',
        units_reported: 2,
        available: true,
        note: 'Rare group reserve',
        updated_by: 'demo-bc-rourkela',
        updated_at: minsAgo(45),
      },
      {
        id: 'inv-bc2-opos-plt',
        facility_id: '22222222-2222-4222-8222-222222222202',
        item_category: 'blood',
        blood_group: 'O+',
        component: 'platelets',
        units_reported: 6,
        available: true,
        note: 'Platelet concentrate',
        updated_by: 'demo-bc-rourkela',
        updated_at: minsAgo(20),
      },
      // Rajgangpur Regional Blood Storage Unit
      {
        id: 'inv-bc3-oneg-prc',
        facility_id: '22222222-2222-4222-8222-222222222203',
        item_category: 'blood',
        blood_group: 'O-',
        component: 'packed_red_cells',
        units_reported: 1,
        available: true,
        note: 'Single unit in storage fridge',
        updated_by: null,
        updated_at: minsAgo(55),
      },
      {
        id: 'inv-bc3-opos-prc',
        facility_id: '22222222-2222-4222-8222-222222222203',
        item_category: 'blood',
        blood_group: 'O+',
        component: 'packed_red_cells',
        units_reported: 4,
        available: true,
        note: 'Routine storage',
        updated_by: null,
        updated_at: minsAgo(55),
      },
      {
        id: 'inv-bc3-aneg-prc',
        facility_id: '22222222-2222-4222-8222-222222222203',
        item_category: 'blood',
        blood_group: 'A-',
        component: 'packed_red_cells',
        units_reported: 2,
        available: true,
        note: 'Routine storage',
        updated_by: null,
        updated_at: minsAgo(75),
      },
    ],
    cases: [],
    facilityRequests: [],
    snakePhotoReviews: [],
    snakeWitnessObservations: [],
  };
}
