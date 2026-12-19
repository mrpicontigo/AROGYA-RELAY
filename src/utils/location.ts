import { Facility } from '../types/domain';

export interface Coordinates { latitude: number; longitude: number }

export function facilityCoordinates(facility: Facility): Coordinates | null {
  const { latitude, longitude } = facility;
  return typeof latitude === 'number' && Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
    typeof longitude === 'number' && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;
}

export function directionsUrl(coordinates: Coordinates): string {
  const params = new URLSearchParams({ api: '1', destination: `${coordinates.latitude},${coordinates.longitude}` });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function rankFacilities(facilities: Facility[], position: Coordinates | null): Facility[] {
  if (!position) return facilities;
  const known = facilities.filter((f) => typeof f.latitude === 'number' && Number.isFinite(f.latitude) && Math.abs(f.latitude) <= 90 && typeof f.longitude === 'number' && Number.isFinite(f.longitude) && Math.abs(f.longitude) <= 180)
    .sort((a, b) => distanceKm(position, { latitude: a.latitude!, longitude: a.longitude! }) - distanceKm(position, { latitude: b.latitude!, longitude: b.longitude! }));
  const ranks = new Map(known.map((facility, index) => [facility.id, index]));
  return facilities.map((facility) => ({ ...facility, distance_order: ranks.get(facility.id) ?? known.length + facility.distance_order }));
}
