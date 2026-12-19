import { Coordinates, distanceKm } from '../utils/location';

export interface NearbyPlace {
  id: string;
  name: string;
  type: 'hospital' | 'blood_centre';
  latitude: number;
  longitude: number;
  address: string | null;
  phone: string | null;
}

/** OpenStreetMap is a directory, not a source of verified treatment or stock data. */
export async function fetchNearbyPlaces(position: Coordinates, signal: AbortSignal): Promise<NearbyPlace[]> {
  const { latitude, longitude } = position;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error('Invalid location');
  const query = `[out:json][timeout:20];(nwr["amenity"="hospital"](around:10000,${latitude},${longitude});nwr["healthcare"="blood_donation"](around:10000,${latitude},${longitude});nwr["amenity"="blood_bank"](around:10000,${latitude},${longitude}););out center tags 100;`;
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: new URLSearchParams({ data: query }),
    signal,
  });
  if (!response.ok) throw new Error('Nearby search is temporarily unavailable.');
  const data = await response.json() as { elements?: Array<{ id: number; type: string; lat?: number; lon?: number; center?: { lat?: number; lon?: number }; tags?: Record<string, string> }> };
  return (data.elements ?? []).flatMap((element) => {
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    const tags = element.tags ?? {};
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
    const isBlood = tags.healthcare === 'blood_donation' || tags.amenity === 'blood_bank';
    const address = [tags['addr:housenumber'], tags['addr:street'], tags['addr:city']].filter(Boolean).join(' ');
    return [{ id: `osm-${element.type}-${element.id}`, name: tags.name || (isBlood ? 'Unnamed blood centre' : 'Unnamed hospital'), type: isBlood ? 'blood_centre' as const : 'hospital' as const, latitude: lat, longitude: lng, address: address || null, phone: tags['contact:phone'] || tags.phone || null }];
  }).sort((a, b) => distanceKm(position, a) - distanceKm(position, b));
}
