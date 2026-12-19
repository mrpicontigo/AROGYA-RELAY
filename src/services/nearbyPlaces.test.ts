import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchNearbyPlaces } from './nearbyPlaces';

afterEach(() => vi.unstubAllGlobals());

describe('nearby OpenStreetMap search', () => {
  it('uses location to return sorted hospitals and blood centres without inventing stock', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ elements: [
      { type: 'way', id: 1, center: { lat: 12.94, lon: 77.51 }, tags: { amenity: 'hospital', name: 'Hospital A' } },
      { type: 'node', id: 2, lat: 12.931, lon: 77.51, tags: { healthcare: 'blood_donation', name: 'Blood centre B' } },
      { type: 'node', id: 3, lat: 999, lon: 77.51, tags: { amenity: 'hospital' } },
    ] }) });
    vi.stubGlobal('fetch', fetchMock);
    const places = await fetchNearbyPlaces({ latitude: 12.93, longitude: 77.51 }, new AbortController().signal);
    expect(places.map((place) => place.name)).toEqual(['Blood centre B', 'Hospital A']);
    expect(places[0].type).toBe('blood_centre');
    expect(places[1]).not.toHaveProperty('antivenom_available');
    expect(fetchMock.mock.calls[0][1].body.get('data')).toContain('around:10000,12.93,77.51');
  });

  it('reports a failed provider response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(fetchNearbyPlaces({ latitude: 0, longitude: 0 }, new AbortController().signal)).rejects.toThrow('temporarily unavailable');
  });
});
