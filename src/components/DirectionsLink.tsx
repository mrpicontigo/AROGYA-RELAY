import { Facility } from '../types/domain';
import { directionsUrl, facilityCoordinates } from '../utils/location';

export function DirectionsLink({ facility, className }: { facility: Facility; className?: string }) {
  const coordinates = facilityCoordinates(facility);
  if (!coordinates) return null;
  return <a
    href={directionsUrl(coordinates)}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={`Directions to ${facility.name} (opens Google Maps in a new tab)`}
    className={className ?? 'inline-flex min-h-[46px] items-center justify-center rounded-xl border border-teal-700 bg-white px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50'}
  >Directions ↗</a>;
}
