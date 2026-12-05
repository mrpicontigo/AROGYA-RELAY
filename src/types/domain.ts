export type UserRole =
  | 'asha'
  | 'hospital_staff'
  | 'blood_centre_staff'
  | 'snake_reviewer';

export type BloodGroup =
  | 'O-'
  | 'O+'
  | 'A-'
  | 'A+'
  | 'B-'
  | 'B+'
  | 'AB-'
  | 'AB+';

export type BloodComponent =
  | 'packed_red_cells'
  | 'platelets'
  | 'plasma'
  | 'whole_blood';

export type FacilityType = 'hospital' | 'blood_centre';
export type CaseType = 'snakebite' | 'urgent_blood';
export type CaseStatus = 'open' | 'coordinating' | 'resolved' | 'closed';
export type RequestType = 'antivenom_receiving' | 'blood_supply';
export type RequestStatus = 'pending' | 'confirmed' | 'declined' | 'unanswered';
export type AiStatus =
  | 'not_requested'
  | 'suggested'
  | 'unable_to_identify'
  | 'simulated'
  | 'error';
export type ReviewStatus = 'pending' | 'published';

export const DEMO_DISTRICT = 'Sundargarh';

export const BLOOD_GROUPS: BloodGroup[] = [
  'O-',
  'O+',
  'A-',
  'A+',
  'B-',
  'B+',
  'AB-',
  'AB+',
];

export const BLOOD_COMPONENTS: { value: BloodComponent; label: string; shortLabel: string }[] = [
  { value: 'packed_red_cells', label: 'Packed Red Cells (PRBC)', shortLabel: 'Packed Red Cells' },
  { value: 'platelets', label: 'Platelets', shortLabel: 'Platelets' },
  { value: 'plasma', label: 'Fresh Frozen Plasma', shortLabel: 'Plasma' },
  { value: 'whole_blood', label: 'Whole Blood', shortLabel: 'Whole Blood' },
];

export const COMMON_SNAKE_SPECIES = [
  'Spectacled Cobra (Naja naja)',
  'Common Krait (Bungarus caeruleus)',
  "Russell's Viper (Daboia russelii)",
  'Saw-scaled Viper (Echis carinatus)',
  'Non-venomous Rat Snake (Ptyas mucosa)',
  'Unable to identify',
] as const;

export interface Facility {
  id: string;
  code: string;
  name: string;
  facility_type: FacilityType;
  district: string;
  block_or_area: string;
  phone: string;
  snakebite_capable: boolean;
  antivenom_available: boolean;
  antivenom_vials_reported: number;
  receiving_capable: boolean;
  antivenom_updated_at: string | null;
  distance_order: number;
  latitude?: number | null;
  longitude?: number | null;
  updated_at: string;
}

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  district: string;
  facility_id: string | null;
  email?: string;
}

export interface InventoryItem {
  id: string;
  facility_id: string;
  item_category: 'antivenom' | 'blood';
  blood_group: BloodGroup | null;
  component: BloodComponent | null;
  units_reported: number;
  available: boolean;
  note: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface CaseRecord {
  id: string;
  case_code: string;
  case_type: CaseType;
  district: string;
  village_or_landmark: string;
  case_note: string;
  created_by: string;
  assigned_asha_id: string | null;
  treating_hospital_id: string | null;
  requested_blood_group: BloodGroup | null;
  requested_component: BloodComponent | null;
  requested_units: number | null;
  status: CaseStatus;
  handover_summary: string | null;
  handover_mode: 'ai' | 'fallback' | null;
  handover_generated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FacilityRequest {
  id: string;
  case_id: string;
  request_type: RequestType;
  target_facility_id: string;
  requesting_facility_id: string | null;
  requested_by: string;
  requested_blood_group: BloodGroup | null;
  requested_component: BloodComponent | null;
  requested_units: number | null;
  status: RequestStatus;
  confirmed_antivenom: boolean | null;
  confirmed_receiving: boolean | null;
  confirmed_units: number | null;
  response_note: string | null;
  responded_by: string | null;
  requested_at: string;
  responded_at: string | null;
  response_due_at: string;
  updated_at: string;
}

export interface SnakePhotoReview {
  id: string;
  case_id: string;
  uploaded_by: string;
  storage_path: string;
  safety_acknowledged: boolean;
  ai_suggestion: string | null;
  ai_status: AiStatus;
  ai_is_simulated: boolean;
  ai_is_unverified: boolean;
  ai_suggested_at: string | null;
  reviewer_result: string | null;
  reviewer_note: string | null;
  review_status: ReviewStatus;
  published_to_asha: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppDataset {
  facilities: Facility[];
  inventory: InventoryItem[];
  cases: CaseRecord[];
  facilityRequests: FacilityRequest[];
  snakePhotoReviews: SnakePhotoReview[];
  snakeWitnessObservations: SnakeWitnessObservation[];
  profiles: Profile[];
}

export type SnakeWitnessStatus = 'species_match' | 'not_sure' | 'none_of_these';

export interface SnakeWitnessObservation {
  id: string;
  case_id: string;
  witness_label: string;
  status: SnakeWitnessStatus;
  selected_species_id: string | null;
  selected_species: string | null;
  observation_note: string;
  submitted_by: string;
  created_at: string;
  updated_at: string;
}

export interface BloodSearchResult {
  facility: Facility;
  inventory: InventoryItem;
}
