import { describe, expect, it } from 'vitest';
import { createInitialDemoDataset } from '../data/demoSeed';
import { directionsUrl, distanceKm, facilityCoordinates, rankFacilities } from './location';

describe('facility location ranking', () => {
  it('ranks known coordinates by distance and leaves unknown locations last', () => {
    const [first, second, third] = createInitialDemoDataset().facilities;
    const ranked = rankFacilities([
      { ...first, latitude: 0, longitude: 2 },
      { ...second, latitude: 0, longitude: 1 },
      { ...third, latitude: null, longitude: null },
    ], { latitude: 0, longitude: 0 }).sort((a, b) => a.distance_order - b.distance_order);
    expect(ranked.map((f) => f.id)).toEqual([second.id, first.id, third.id]);
    expect(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })).toBeCloseTo(111.2, 0);
  });

  it('builds key-free directions only for valid facility coordinates', () => {
    const [facility] = createInitialDemoDataset().facilities;
    expect(facilityCoordinates(facility)).toBeNull();
    expect(facilityCoordinates({ ...facility, latitude: 91, longitude: 77 })).toBeNull();
    expect(facilityCoordinates({ ...facility, latitude: 12.9, longitude: 77.5 })).toEqual({ latitude: 12.9, longitude: 77.5 });
    const url = new URL(directionsUrl({ latitude: 12.9, longitude: 77.5 }));
    expect(url.origin).toBe('https://www.google.com');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('destination')).toBe('12.9,77.5');
  });
});
