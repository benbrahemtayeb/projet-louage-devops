import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { FaLocationArrow } from 'react-icons/fa';
import { api } from '../api';
import RequireRole from '../auth/RequireRole';
import '../css/MapView.css';
import '../css/Panel.css';

type Point = { name: string; city: string; latitude: number; longitude: number };

type TrackingData = {
  id: number;
  status: 'waiting' | 'boarding' | 'departed' | 'arrived' | 'cancelled';
  plate: string;
  driver: string;
  rating: number;
  from: Point;
  to: Point;
  date: string;
  time: string;
  scheduledEta: string;
  etaLive: string | null;
  delayMin: number;
  minutesToDeparture: number;
  seatsTotal: number;
  seatsLeft: number;
  distanceKm: number;
  progress: number;
  remainingKm: number;
  remainingMin: number | null;
  position: { latitude: number; longitude: number; speedKmh: number | null; heading: number | null; secondsAgo: number } | null;
  path: [number, number][];
};

const statusLabels: Record<TrackingData['status'], string> = {
  waiting: 'En attente au départ',
  boarding: 'Embarquement en cours',
  departed: 'En route',
  arrived: 'Arrivé',
  cancelled: 'Départ annulé',
};

function distanceKm(a: [number, number], b: [number, number]): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b[0] - a[0]) / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

/** Zooms the map on the whole road, once per route (not at every refresh). */
function FitRoute({ path, routeKey }: { path: [number, number][]; routeKey: string }) {
  const map = useMap();
  const fitted = useRef('');
  useEffect(() => {
    if (fitted.current !== routeKey && path.length > 1) {
      map.fitBounds(path, { padding: [30, 30] });
      fitted.current = routeKey;
    }
  }, [map, path, routeKey]);
  return null;
}

function TrackingView() {
  const { id } = useParams();
  const [data, setData] = useState<TrackingData | null>(null);
  const [error, setError] = useState('');
  const [myDistance, setMyDistance] = useState<number | null>(null);
  const [geoError, setGeoError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api<TrackingData>(`/trips/${id}/tracking`));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Chargement impossible.');
    }
  }, [id]);

  // live position: refreshed every 5 seconds
  useEffect(() => {
    async function refresh() {
      await load();
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  function locateMe() {
    setGeoError('');
    if (!data || !navigator.geolocation) {
      setGeoError('La géolocalisation n’est pas disponible sur cet appareil.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setMyDistance(distanceKm([pos.coords.latitude, pos.coords.longitude], [data.from.latitude, data.from.longitude])),
      () => setGeoError('Position refusée ou indisponible.'),
    );
  }

  if (!data) {
    return (
      <div className="container panel-page">
        {error ? <p className="msg err">{error}</p> : <p className="panel-sub">Chargement du suivi...</p>}
      </div>
    );
  }

  const onRoad = data.status === 'departed';
  const before = data.status === 'waiting' || data.status === 'boarding';
  const louage: [number, number] | null = data.position ? [data.position.latitude, data.position.longitude] : null;

  return (
    <div className="container panel-page">
      <Link to="/" className="panel-sub">← Retour aux louages</Link>
      <h1>Suivi du louage</h1>
      <p className="panel-sub">
        {data.from.city} → {data.to.city} · {data.plate} · {data.driver}
      </p>
      {error && <p className="msg err">{error}</p>}

      <div className="card">
        <h2>
          {statusLabels[data.status]}
          {onRoad && <span className="badge ok">En direct</span>}
        </h2>

        {onRoad && data.delayMin >= 5 && (
          <p className="msg err">
            Retard estimé : {data.delayMin} min (arrivée prévue à {data.scheduledEta}).
          </p>
        )}

        {(onRoad || data.status === 'arrived') && (
          <div className="progress" aria-label={`Trajet effectué à ${Math.round(data.progress * 100)} %`}>
            <span style={{ width: `${Math.round(data.progress * 100)}%` }} />
          </div>
        )}

        <div className="stat-grid">
          {onRoad && (
            <>
              <div className="stat-tile"><span>Trajet effectué</span><strong>{Math.round(data.progress * 100)} %</strong></div>
              <div className="stat-tile"><span>Distance restante</span><strong>{data.remainingKm} km</strong></div>
              <div className="stat-tile"><span>Arrivée estimée</span><strong>{data.etaLive}</strong></div>
              <div className="stat-tile"><span>Temps restant</span><strong>{formatMinutes(data.remainingMin ?? 0)}</strong></div>
              <div className="stat-tile"><span>Vitesse</span><strong>{data.position?.speedKmh ?? '-'} km/h</strong></div>
              <div className="stat-tile"><span>Dernière position</span><strong>il y a {data.position?.secondsAgo ?? '-'} s</strong></div>
            </>
          )}
          {before && (
            <>
              <div className="stat-tile"><span>Station de départ</span><strong>{data.from.name}</strong></div>
              <div className="stat-tile">
                <span>Départ prévu</span>
                <strong>{data.time} ({data.date})</strong>
              </div>
              <div className="stat-tile">
                <span>Départ dans</span>
                <strong>{data.minutesToDeparture > 0 ? formatMinutes(data.minutesToDeparture) : 'imminent'}</strong>
              </div>
              <div className="stat-tile">
                <span>Places libres</span>
                <strong>{data.seatsLeft} / {data.seatsTotal}</strong>
              </div>
              <div className="stat-tile"><span>Arrivée prévue</span><strong>{data.scheduledEta}</strong></div>
            </>
          )}
          {data.status === 'arrived' && (
            <div className="stat-tile"><span>Arrivé à</span><strong>{data.to.name}</strong></div>
          )}
        </div>

        {before && (
          <div className="actions">
            <button className="btn ghost" type="button" onClick={locateMe}>
              <FaLocationArrow /> Ma distance jusqu’à la station
            </button>
            {myDistance !== null && (
              <span className="panel-sub" style={{ margin: 0, alignSelf: 'center' }}>
                Vous êtes à environ {myDistance.toFixed(1)} km de {data.from.name}.
              </span>
            )}
            {geoError && <span className="msg err" style={{ margin: 0 }}>{geoError}</span>}
          </div>
        )}
        {before && (
          <p className="panel-sub" style={{ marginTop: 12 }}>
            Le louage attend à la station : sa position n’est partagée qu’une fois le trajet commencé.
          </p>
        )}
      </div>

      <div className="map-wrapper">
        <MapContainer center={[34.6, 9.8]} zoom={6} scrollWheelZoom className="map">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitRoute path={data.path} routeKey={`${data.from.name}-${data.to.name}`} />
          <Polyline positions={data.path} pathOptions={{ color: '#2e75b6', weight: 5, opacity: 0.7 }} />
          <CircleMarker
            center={[data.from.latitude, data.from.longitude]}
            radius={9}
            pathOptions={{ color: '#1f3864', fillColor: '#2e75b6', fillOpacity: 0.95 }}
          >
            <Popup><strong>Départ</strong><br />{data.from.name}</Popup>
          </CircleMarker>
          <CircleMarker
            center={[data.to.latitude, data.to.longitude]}
            radius={9}
            pathOptions={{ color: '#1d6b3a', fillColor: '#2fa35a', fillOpacity: 0.95 }}
          >
            <Popup><strong>Destination</strong><br />{data.to.name}</Popup>
          </CircleMarker>
          {louage && (
            <CircleMarker
              center={louage}
              radius={11}
              pathOptions={{ color: '#a86312', fillColor: '#e08a1e', fillOpacity: 1, weight: 3 }}
            >
              <Popup>
                <strong>{data.plate}</strong><br />
                {data.position?.speedKmh ?? '-'} km/h
              </Popup>
            </CircleMarker>
          )}
        </MapContainer>
        <div className="map-legend">
          <span><i className="legend-dot station" /> Départ</span>
          <span><i className="legend-dot waiting" /> Destination</span>
          <span><i className="legend-dot road" /> Louage</span>
        </div>
      </div>
    </div>
  );
}

export default function Tracking() {
  return <RequireRole><TrackingView /></RequireRole>;
}