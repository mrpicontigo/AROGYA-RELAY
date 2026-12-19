import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Coordinates, distanceKm, facilityCoordinates } from '../utils/location';
import { Facility, FacilityRequest, InventoryItem } from '../types/domain';
import { formatTimeAgo } from '../utils/format';
import { DirectionsLink } from './DirectionsLink';
import { fetchNearbyPlaces, NearbyPlace } from '../services/nearbyPlaces';
import { directionsUrl } from '../utils/location';

const NearbyMap = lazy(() => import('./NearbyMap').then((module) => ({ default: module.NearbyMap })));

class MapErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

type Service = 'hospitals' | 'blood' | 'antivenom' | 'rabies';

export function NearbyCare({ onLocationChange, facilities, inventory, requests, onContactFacility, isDemo, requiresSignIn }: {
  onLocationChange: (position: Coordinates | null) => void;
  facilities: Facility[];
  inventory: InventoryItem[];
  requests: FacilityRequest[];
  onContactFacility: (facility: Facility) => void;
  isDemo: boolean;
  requiresSignIn: boolean;
}) {
  const [enabled, setEnabled] = useState(false);
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [service, setService] = useState<Service>('hospitals');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [mapError, setMapError] = useState('');
  const [selectedFacility, setSelectedFacility] = useState<Facility | null>(null);
  const [searchOrigin, setSearchOrigin] = useState<Coordinates | null>(null);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [placeMessage, setPlaceMessage] = useState('');
  const [searchRetry, setSearchRetry] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    setPosition(null);
    onLocationChange(null);
    setSearchOrigin(null);
    setPlaces([]);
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
        const current = { latitude: coords.latitude, longitude: coords.longitude };
        setSearchOrigin((previous) => !previous || distanceKm(previous, current) >= 1 ? current : previous);
      setMessage('Live location active.');
    }, (error) => {
      if (!active) return;
      setPosition(null);
      onLocationChange(null);
        setSearchOrigin(null);
        setPlaces([]);
      setMessage(error.code === 1 ? 'Location permission denied. Enable it in browser and device settings.' : 'Location unavailable. Check device settings and try again.');
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    return () => { active = false; navigator.geolocation.clearWatch(id); };
  }, [enabled, retry, onLocationChange]);

  useEffect(() => {
    if (!searchOrigin) return;
    const controller = new AbortController();
    setPlaces([]);
    setPlaceMessage('Searching OpenStreetMap for nearby hospitals and blood centres…');
    void fetchNearbyPlaces(searchOrigin, controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      setPlaces(items);
      setPlaceMessage(items.length ? `${items.length} nearby places found within 10 km.` : 'No nearby places found in OpenStreetMap. This does not mean care is unavailable.');
    }).catch(() => {
      if (!controller.signal.aborted) setPlaceMessage('Nearby search is unavailable. Check your connection and try again.');
    });
    return () => controller.abort();
  }, [searchOrigin, searchRetry]);

  const results = facilities.filter((facility) => service === 'blood'
    ? facility.facility_type === 'blood_centre'
    : facility.facility_type === 'hospital' && (service !== 'antivenom' || facility.snakebite_capable)
  ).sort((a, b) => a.distance_order - b.distance_order);
  const services: { id: Service; label: string }[] = [
    { id: 'hospitals', label: 'Hospitals' },
    { id: 'blood', label: 'Blood centres' },
    { id: 'antivenom', label: 'Antivenom hospitals' },
    { id: 'rabies', label: 'Rabies vaccine' },
  ];
  const renderFacility = (facility: Facility) => {
    const coordinates = facilityCoordinates(facility);
    const distance = position && coordinates ? distanceKm(position, coordinates) : null;
    const blood = inventory.filter((item) => item.facility_id === facility.id && item.item_category === 'blood');
    const latestBloodUpdate = blood.map((item) => item.updated_at).filter(Boolean).sort().at(-1);
    const latestRequest = requests.filter((request) => request.target_facility_id === facility.id)
      .sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime())[0];
    return <article key={facility.id} className="nearby-result">
      <div className="nearby-result-main"><h3>{facility.name}</h3><p>{facility.block_or_area} · {facility.district}</p>
        <p>{distance === null ? 'Distance unknown' : `${distance.toFixed(1)} km away (straight line)`}</p>
        {facility.facility_type === 'hospital' && facility.snakebite_capable && <p><strong>Reported antivenom:</strong> {facility.antivenom_available ? `${facility.antivenom_vials_reported} vials` : 'Not reported available'} · Updated {formatTimeAgo(facility.antivenom_updated_at)}</p>}
        {facility.facility_type === 'blood_centre' && <p><strong>Blood stock:</strong> {blood.length ? `Stock reports available; confirm group and component. Updated ${formatTimeAgo(latestBloodUpdate)}` : 'No stock report available.'}</p>}
        {facility.facility_type === 'hospital' && service === 'rabies' && <p><strong>Rabies vaccine:</strong> Availability unknown. Ask the facility.</p>}
        {latestRequest && <p><strong>Latest visible request:</strong> {latestRequest.status} · {formatTimeAgo(latestRequest.requested_at)}</p>}
      </div><div className="nearby-result-actions"><button type="button" className="nearby-contact" onClick={() => onContactFacility(facility)}>Contact facility</button>
        <DirectionsLink facility={facility} className="nearby-contact nearby-directions" />
      </div>
    </article>;
  };
  return <details id="nearby-care" className="nearby-panel"><summary><span>Find services near you</span><span className="nearby-summary-detail">Use your device location <span aria-hidden="true">＋</span></span></summary><section className="nearby-panel-content">
    <div className="flex flex-wrap items-center gap-2">
      <strong className="text-sm text-slate-900">Nearby care</strong>
      <button type="button" className="min-h-[44px] rounded-lg bg-teal-700 px-3 text-sm font-bold text-white" onClick={() => { if (enabled) setRetry((value) => value + 1); else setEnabled(true); }}>{enabled ? 'Refresh location' : 'Enable live location & nearby search'}</button>
      {enabled && <button type="button" className="min-h-[44px] px-2 text-sm font-semibold text-slate-700" onClick={() => { setEnabled(false); setPosition(null); onLocationChange(null); setSearchOrigin(null); setPlaces([]); setPlaceMessage(''); setMessage('Location stopped.'); }}>Stop location</button>}
      {message && <span role="status" className="text-xs text-slate-700">{message}</span>}
    </div>
    <p className="mt-2 text-xs text-slate-600">With location permission, your location is sent to the OpenStreetMap search provider to find nearby care. Stop location to stop updates and clear nearby results.</p>
    <div className="nearby-filter" role="group" aria-label="Choose a facility service">
      {services.map((item) => <button key={item.id} type="button" aria-pressed={service === item.id} className={service === item.id ? 'nearby-filter-button active' : 'nearby-filter-button'} onClick={() => setService(item.id)}>{item.label}</button>)}
    </div>
    {isDemo && <p className="nearby-notice">Demo accounts and the app directory use simulated facilities and stock. OpenStreetMap results below are separate and unverified.</p>}
    {position && <section className="mt-4" aria-label="Nearby OpenStreetMap results">
      <h3 className="font-bold text-slate-900">Nearby places from OpenStreetMap</h3>
      <p role="status" className="mt-1 text-xs text-slate-600">{placeMessage}</p>
      <p className="mt-1 text-xs text-slate-600">Locations and services may be incomplete or outdated. Antivenom, blood and vaccine availability are unknown; contact a facility directly. Do not delay urgent care.</p>
      <button type="button" onClick={() => { setSearchOrigin({ latitude: position.latitude, longitude: position.longitude }); setSearchRetry((value) => value + 1); }} className="min-h-[44px] text-sm font-semibold text-teal-800 underline">Refresh nearby results</button>
      <p className="text-xs text-slate-600">Data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors</a>.</p>
      <div className="nearby-results">{places.filter((place) => service === 'blood' ? place.type === 'blood_centre' : place.type === 'hospital').map((place) => {
        const safePhone = place.phone?.replace(/[^+\d]/g, '');
        return <article key={place.id} className="nearby-result"><div className="nearby-result-main"><h4>{place.name}</h4><p>{place.address || 'Address not listed'}</p><p>{distanceKm(position, place).toFixed(1)} km away (straight line)</p><p>Antivenom, blood and vaccine stock: unknown. Confirm directly.</p></div><div className="nearby-result-actions">{safePhone && <a className="nearby-contact nearby-directions" href={`tel:${safePhone}`}>Call {place.phone}</a>}<a className="nearby-contact nearby-directions" href={directionsUrl(place)} target="_blank" rel="noopener noreferrer">Directions ↗</a></div></article>;
      })}</div>
    </section>}
    <div className="nearby-view-toggle" role="group" aria-label="View facilities as list or map">
      <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
      <button type="button" aria-pressed={view === 'map'} onClick={() => { setMapError(''); setSelectedFacility(null); setView('map'); }}>Map</button>
    </div>
    {mapError && <p role="alert" className="nearby-notice">{mapError}</p>}
    {requiresSignIn ? <p className="nearby-empty">Sign in to view facilities available to your account.</p> : view === 'map' ? <>
      <MapErrorBoundary onError={() => { setMapError('The map could not load. The facility list remains available.'); setView('list'); }}>
        <Suspense fallback={<p role="status" className="nearby-empty">Loading map…</p>}>
          <NearbyMap facilities={facilities} inventory={inventory} places={places} position={position} onSelect={setSelectedFacility} onError={(reason) => { setMapError(reason); setView('list'); }} />
        </Suspense>
      </MapErrorBoundary>
      <p className="mt-2 text-xs text-slate-600">Pins show app facilities and unverified OpenStreetMap listings. {position ? 'The blue dot is your live location.' : 'Location unavailable; map centred on RR Nagar, Bengaluru.'} App facilities without coordinates remain in List.</p>
      {places.length === 0 && !facilities.some((facility) => facilityCoordinates(facility)) && <p className="nearby-empty">No facilities with coordinates are available to display yet.</p>}
      {selectedFacility && <div className="nearby-results">{renderFacility(facilities.find((facility) => facility.id === selectedFacility.id) ?? selectedFacility)}</div>}
    </> : results.length === 0 ? <p className="nearby-empty">No facilities for this service are listed. A missing result does not mean services are unavailable.</p> : <div className="nearby-results">{results.map(renderFacility)}</div>}
    <p className="mt-3 text-xs text-slate-600">Only facilities in the app’s directory are shown. Distance is straight-line where coordinates are available; other facilities follow in their existing order. Confirm location and services directly. Do not delay urgent care while searching.</p>
  </section></details>;
}
