import { describe, expect, it } from 'vitest';
import { createInitialDemoDataset } from '../data/demoSeed';
import { distanceKm, rankFacilities } from './location';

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
});
