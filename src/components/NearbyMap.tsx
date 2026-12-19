import { useEffect } from 'react';
import { divIcon } from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Facility, InventoryItem } from '../types/domain';
import { Coordinates, facilityCoordinates } from '../utils/location';
import { formatComponentLabel, formatTimeAgo } from '../utils/format';
import { NearbyPlace } from '../services/nearbyPlaces';

const defaultCenter: [number, number] = [12.9279, 77.5155]; // RR Nagar, Bengaluru
const facilityIcon = divIcon({
  className: 'nearby-map-marker',
  html: '<span aria-hidden="true"></span>',
  iconSize: [24, 32],
  iconAnchor: [12, 32],
  popupAnchor: [0, -30],
});

function UpdateCenter({ position }: { position: Coordinates | null }) {
  const map = useMap();
  useEffect(() => {
    map.setView(position ? [position.latitude, position.longitude] : defaultCenter, map.getZoom());
  }, [map, position]);
  return null;
}

export function NearbyMap({ facilities, inventory, places, position, onSelect, onError }: {
  facilities: Facility[];
  inventory: InventoryItem[];
  places: NearbyPlace[];
  position: Coordinates | null;
  onSelect: (facility: Facility) => void;
  onError: (message: string) => void;
}) {
  return <MapContainer
    className="nearby-map"
    center={position ? [position.latitude, position.longitude] : defaultCenter}
    zoom={12}
    scrollWheelZoom={false}
    aria-label="Map of listed hospitals and blood centres"
  >
    <TileLayer
      attribution={'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      eventHandlers={{ tileerror: () => onError('Map tiles could not load. Check your connection; the facility list remains available.') }}
    />
    <UpdateCenter position={position} />
    {position && <CircleMarker center={[position.latitude, position.longitude]} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}><Popup>Your live location</Popup></CircleMarker>}
    {places.map((place) => <Marker key={place.id} position={[place.latitude, place.longitude]} icon={facilityIcon} title={place.name}>
      <Popup><strong>{place.name}</strong><br />{place.address || 'Address not listed'}<br />OpenStreetMap listing; antivenom, blood and vaccine availability unknown. Confirm directly.</Popup>
    </Marker>)}
    {facilities.map((facility) => {
      const coordinates = facilityCoordinates(facility);
      if (!coordinates || !['hospital', 'blood_centre'].includes(facility.facility_type)) return null;
      const blood = inventory.filter((item) => item.facility_id === facility.id && item.item_category === 'blood');
      return <Marker
        key={facility.id}
        position={[coordinates.latitude, coordinates.longitude]}
        icon={facilityIcon}
        title={facility.name}
        eventHandlers={{ click: () => onSelect(facility) }}
      >
        <Popup>
          <strong>{facility.name}</strong><br />
          {facility.facility_type === 'hospital' ? <>
            {facility.snakebite_capable ? <>
              Antivenom: {facility.antivenom_available ? `${facility.antivenom_vials_reported} vials reported` : 'Not reported available'}<br />
              Last updated: {formatTimeAgo(facility.antivenom_updated_at)}
            </> : 'Antivenom stock not reported.'}
          </> : blood.length ? <>
            Reported blood stock:
            <ul>{blood.map((item) => <li key={item.id}>{item.blood_group} {formatComponentLabel(item.component)}: {item.units_reported} units{!item.available ? ' (not available)' : ''} · updated {formatTimeAgo(item.updated_at)}</li>)}</ul>
          </> : 'Blood stock not reported.'}
        </Popup>
      </Marker>;
    })}
  </MapContainer>;
}
