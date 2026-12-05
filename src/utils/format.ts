import { BloodComponent, Facility, FacilityRequest, InventoryItem } from '../types/domain';

export function formatTimeAgo(iso: string | null | undefined): string {
  if (!iso) return 'Unknown time';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Unknown time';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ${diffMin % 60}m ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatClockTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatComponentLabel(component: BloodComponent | null | undefined): string {
  switch (component) {
    case 'packed_red_cells':
      return 'Packed Red Cells';
    case 'platelets':
      return 'Platelets';
    case 'plasma':
      return 'Plasma';
    case 'whole_blood':
      return 'Whole Blood';
    default:
      return 'Component';
  }
}

/**
 * Finds the next matching snakebite-capable hospital that has not already been
 * requested/declined/unanswered for this case.
 * IMPORTANT: Never filters hospitals by snake species.
 */
export function findNextMatchingHospital(
  facilities: Facility[],
  requestsForCase: FacilityRequest[],
  district: string
): Facility | null {
  const attemptedIds = new Set(
    requestsForCase
      .filter((r) => r.request_type === 'antivenom_receiving')
      .map((r) => r.target_facility_id)
  );

  const candidates = facilities
    .filter(
      (f) =>
        f.facility_type === 'hospital' &&
        f.district.toLowerCase() === district.toLowerCase() &&
        f.snakebite_capable &&
        !attemptedIds.has(f.id)
    )
    .sort((a, b) => a.distance_order - b.distance_order);

  return candidates[0] ?? null;
}

/**
 * Finds the next matching blood centre with reported stock for the exact requested
 * ABO/Rh group and component that has not yet been tried for this case.
 */
export function findNextMatchingBloodCentre(
  facilities: Facility[],
  inventory: InventoryItem[],
  requestsForCase: FacilityRequest[],
  district: string,
  bloodGroup: string | null | undefined,
  component: string | null | undefined
): { facility: Facility; inventory: InventoryItem } | null {
  if (!bloodGroup || !component) return null;

  const attemptedIds = new Set(
    requestsForCase
      .filter(
        (r) =>
          r.request_type === 'blood_supply' &&
          r.requested_blood_group === bloodGroup &&
          r.requested_component === component
      )
      .map((r) => r.target_facility_id)
  );

  const matchingCentres = facilities
    .filter(
      (f) =>
        f.facility_type === 'blood_centre' &&
        f.district.toLowerCase() === district.toLowerCase() &&
        !attemptedIds.has(f.id)
    )
    .sort((a, b) => a.distance_order - b.distance_order);

  for (const facility of matchingCentres) {
    const inv = inventory.find(
      (item) =>
        item.facility_id === facility.id &&
        item.item_category === 'blood' &&
        item.blood_group === bloodGroup &&
        item.component === component &&
        item.available &&
        item.units_reported > 0
    );
    if (inv) {
      return { facility, inventory: inv };
    }
  }

  // If no centre has >0 reported stock left, return next blood centre in district anyway
  // so staff can still inspect or contact it manually
  const fallback = matchingCentres[0];
  if (fallback) {
    const inv = inventory.find(
      (item) =>
        item.facility_id === fallback.id &&
        item.item_category === 'blood' &&
        item.blood_group === bloodGroup &&
        item.component === component
    );
    if (inv) {
      return { facility: fallback, inventory: inv };
    }
  }

  return null;
}

export function generateCaseCode(prefix: 'SB' | 'BL'): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}
