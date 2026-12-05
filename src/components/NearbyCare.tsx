import { useEffect, useState } from 'react';
import { Coordinates } from '../utils/location';

export function NearbyCare({ onLocationChange }: { onLocationChange: (position: Coordinates | null) => void }) {
  const [enabled, setEnabled] = useState(false);
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    setPosition(null);
    onLocationChange(null);
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage('Location requires a supported browser and HTTPS (or localhost on this computer).');
      return;
    }
    setMessage('Finding your location…');
    let active = true;
    const id = navigator.geolocation.watchPosition(({ coords }) => {
      if (!active) return;
      setPosition({ latitude: coords.latitude, longitude: coords.longitude });
      onLocationChange({ latitude: coords.latitude, longitude: coords.longitude });
      setMessage('Live location active.');
    }, (error) => {
      if (!active) return;
      setPosition(null);
      onLocationChange(null);
      setMessage(error.code === 1 ? 'Location permission denied. Enable it in browser and device settings.' : 'Location unavailable. Check device settings and try again.');
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    return () => { active = false; navigator.geolocation.clearWatch(id); };
  }, [enabled, retry, onLocationChange]);

  const mapsUrl = (query: string) => `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${position!.latitude},${position!.longitude},13z`;
  return <section className="mb-4 rounded-xl border border-teal-200 bg-white p-3">
    <div className="flex flex-wrap items-center gap-2">
      <strong className="text-sm text-slate-900">Nearby care</strong>
      <button type="button" className="min-h-[44px] rounded-lg bg-teal-700 px-3 text-sm font-bold text-white" onClick={() => { if (enabled) setRetry((value) => value + 1); else setEnabled(true); }}>{enabled ? 'Refresh location' : 'Use live location'}</button>
      {enabled && <button type="button" className="min-h-[44px] px-2 text-sm font-semibold text-slate-700" onClick={() => { setEnabled(false); setPosition(null); onLocationChange(null); setMessage('Location stopped.'); }}>Stop location</button>}
      {message && <span role="status" className="text-xs text-slate-700">{message}</span>}
    </div>
    {position && <div className="mt-2 flex flex-wrap gap-3 text-sm font-semibold text-teal-800">
      <a href={mapsUrl('hospital')} target="_blank" rel="noopener noreferrer">Nearby hospitals ↗</a>
      <a href={mapsUrl('blood bank')} target="_blank" rel="noopener noreferrer">Nearby blood banks ↗</a>
      <a href={mapsUrl('rabies vaccination hospital')} target="_blank" rel="noopener noreferrer">Rabies vaccine search ↗</a>
    </div>}
    <p className="mt-2 text-xs text-slate-600">In-app lists use straight-line distance where coordinates are available; other facilities follow in their existing order. Confirm locations, services and availability directly.</p>
  </section>;
}
