import { Link } from 'react-router-dom';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { effectiveTripStatus } from '../types';
import type { Station, Trip } from '../types';
import '../css/MapView.css';

type Props = { stations: Station[]; trips: Trip[] };

export default function MapView({ stations, trips }: Props) {
  const live = trips.filter((t) => effectiveTripStatus(t) !== 'arrived');
  const onRoad = live.filter((t) => effectiveTripStatus(t) === 'departed');
  // louages waiting or boarding, grouped by the station they leave from
  const waiting = live.filter((t) => ['waiting', 'boarding'].includes(effectiveTripStatus(t)));

  return (
    <div className="map-wrapper">
      <MapContainer center={[34.6, 9.8]} zoom={6} scrollWheelZoom={false} className="map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {stations.map((s) => {
          const here = waiting.filter((t) => t.from === s.city);
          return (
            <CircleMarker
              key={`s-${s.id}`}
              center={[s.latitude, s.longitude]}
              radius={here.length > 0 ? 11 : 8}
              pathOptions={
                here.length > 0
                  ? { color: '#1d6b3a', fillColor: '#2fa35a', fillOpacity: 0.95 }
                  : { color: '#1f3864', fillColor: '#2e75b6', fillOpacity: 0.9 }
              }
            >
              <Popup>
                <strong>{s.name}</strong>
                <br />
                {s.city}
                <br />
                {here.length === 0 ? (
                  'Aucun louage en attente'
                ) : (
                  <>
                    <strong>{here.length} louage(s) en attente :</strong>
                    {here.map((t) => (
                      <div key={t.id}>
                        {t.time} → {t.to} · {t.seatsLeft} place(s)
                      </div>
                    ))}
                  </>
                )}
              </Popup>
            </CircleMarker>
          );
        })}

        {onRoad.map((t) => (
          <CircleMarker
            key={`t-${t.id}`}
            center={[t.latitude, t.longitude]}
            radius={8}
            pathOptions={{ color: '#a86312', fillColor: '#e08a1e', fillOpacity: 1 }}
          >
            <Popup>
              <strong>
                {t.from} vers {t.to}
              </strong>
              <br />
              {t.plate}
              <br />
              Arrivée estimée : {t.eta}
              <br />
              <Link to={`/tracking/${t.id}`}>Suivre en direct</Link>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>

      <div className="map-legend">
        <span>
          <i className="legend-dot station" /> Station
        </span>
        <span>
          <i className="legend-dot waiting" /> Louages en attente
        </span>
        <span>
          <i className="legend-dot road" /> Louage en route
        </span>
      </div>
    </div>
  );
}