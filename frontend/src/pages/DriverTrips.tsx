import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaExchangeAlt } from 'react-icons/fa';
import { api } from '../api';
import RequireRole from '../auth/RequireRole';
import TicketScanner from '../components/TicketScanner';
import { bookingStatusLabels, tripStatusLabels } from '../driverShared';
import type { DriverTrip as Trip } from '../driverShared';
import type { Station } from '../types';
import '../css/Panel.css';

type Vehicle = { id: number; plate: string; capacity: number };
type RouteInfo = {
  id: number;
  originStationId: number;
  destinationStationId: number;
  distanceKm: number;
  baseDurationMin: number;
  fare: number;
};
type Notice = { text: string; kind: 'ok' | 'err' };

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

/** Estimated arrival (HH:MM) from a datetime-local value and a duration. */
function arrivalTime(departure: string, minutes: number): string {
  const date = new Date(departure);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() + minutes);
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** Current local time in the format expected by <input type="datetime-local" min=...>. */
function nowLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function stationLabel(s: Station): string {
  return s.name.toLowerCase().includes(s.city.toLowerCase()) ? s.city : `${s.city} (${s.name})`;
}

function DriverTripsView() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [vehicleId, setVehicleId] = useState('');
  const [originId, setOriginId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [departure, setDeparture] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [plate, setPlate] = useState('');
  const [model, setModel] = useState('');
  const [capacity, setCapacity] = useState(8);

  const load = useCallback(async () => {
    const [vehicleData, stationData, routeData, tripData] = await Promise.all([
      api<Vehicle[]>('/vehicles'),
      api<Station[]>('/stations', { auth: false }),
      api<RouteInfo[]>('/routes', { auth: false }),
      api<Trip[]>('/trips/mine'),
    ]);
    setVehicles(vehicleData);
    setStations(stationData);
    setRoutes(routeData);
    setTrips(tripData);
    setVehicleId((current) => current || (vehicleData[0] ? String(vehicleData[0].id) : ''));
  }, []);

  useEffect(() => {
    async function loadTrips() {
      try {
        await load();
      } catch (error) {
        setNotice({ text: error instanceof Error ? error.message : 'Chargement impossible.', kind: 'err' });
      }
    }
    void loadTrips();
  }, [load]);

  // A route works in both directions: Nabeul -> Tunis is the same as Tunis -> Nabeul.
  const connections = useMemo(() => {
    const map = new Map<number, Set<number>>();
    const link = (a: number, b: number) => {
      if (!map.has(a)) map.set(a, new Set());
      map.get(a)!.add(b);
    };
    routes.forEach((r) => {
      link(r.originStationId, r.destinationStationId);
      link(r.destinationStationId, r.originStationId);
    });
    return map;
  }, [routes]);

  const originOptions = stations.filter((s) => connections.has(s.id));
  const destinationOptions = stations.filter((s) => connections.get(Number(originId))?.has(s.id));

  const route = useMemo(() => {
    const a = Number(originId);
    const b = Number(destinationId);
    if (!a || !b) return null;
    return (
      routes.find((r) => r.originStationId === a && r.destinationStationId === b) ??
      routes.find((r) => r.originStationId === b && r.destinationStationId === a) ??
      null
    );
  }, [routes, originId, destinationId]);

  function changeOrigin(value: string) {
    setOriginId(value);
    if (!connections.get(Number(value))?.has(Number(destinationId))) setDestinationId('');
  }

  function swapStations() {
    if (!originId || !destinationId) return;
    setOriginId(destinationId);
    setDestinationId(originId);
  }

  async function createTrip() {
    setSaving(true);
    setNotice(null);
    try {
      await api('/trips', {
        body: {
          vehicleId: Number(vehicleId),
          originStationId: Number(originId),
          destinationStationId: Number(destinationId),
          scheduledDeparture: departure,
        },
      });
      setNotice({ text: 'Départ créé.', kind: 'ok' });
      setDeparture('');
      await load();
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Création impossible.', kind: 'err' });
    } finally {
      setSaving(false);
    }
  }

  async function createVehicle() {
    try {
      await api('/vehicles/mine', { body: { plate, model: model || undefined, capacity } });
      setNotice({ text: 'Votre louage a été créé.', kind: 'ok' });
      setPlate('');
      setModel('');
      await load();
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Création impossible.', kind: 'err' });
    }
  }

  async function changeStatus(id: number, status: string) {
    if (
      status === 'cancelled' &&
      !window.confirm('Annuler ce départ ? Toutes les réservations seront annulées et les paiements par carte remboursés.')
    ) {
      return;
    }
    try {
      await api(`/trips/${id}/status`, { method: 'PATCH', body: { status } });
      setNotice(null);
      await load();
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Mise à jour impossible.', kind: 'err' });
    }
  }

  // finished and cancelled trips live in the History page
  const activeTrips = trips.filter((t) => ['waiting', 'boarding', 'departed'].includes(t.status));

  return (
    <div className="container panel-page">
      <h1>Mon louage</h1>
      <p className="panel-sub">Créez un départ et mettez à jour son état en temps réel.</p>
      {notice && <p className={`msg ${notice.kind}`}>{notice.text}</p>}
      {vehicles.length === 0 && (
        <div className="card">
          <h2>Créer mon louage</h2>
          <p className="panel-sub">Associez un seul véhicule à votre compte chauffeur.</p>
          <div className="form-grid">
            <label className="field">Immatriculation
              <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="245 TUN 8812" />
            </label>
            <label className="field">Modèle
              <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Peugeot 508" />
            </label>
            <label className="field">Places
              <input type="number" min={1} max={9} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} />
            </label>
          </div>
          <div className="actions">
            <button className="btn" type="button" onClick={createVehicle} disabled={!plate.trim()}>Créer mon louage</button>
          </div>
        </div>
      )}
      {vehicles.length > 0 && (
        <div className="card">
          <h2>Nouveau départ</h2>
          <div className="form-grid">
            <label className="field">Véhicule
              <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.plate}</option>)}
              </select>
            </label>
            <label className="field">Départ (station)
              <select value={originId} onChange={(e) => changeOrigin(e.target.value)}>
                <option value="">Choisir la station de départ</option>
                {originOptions.map((s) => <option key={s.id} value={s.id}>{stationLabel(s)}</option>)}
              </select>
            </label>
            <label className="field">Destination (station)
              <select value={destinationId} onChange={(e) => setDestinationId(e.target.value)} disabled={!originId}>
                <option value="">{originId ? 'Choisir la destination' : 'Choisissez d’abord le départ'}</option>
                {destinationOptions.map((s) => <option key={s.id} value={s.id}>{stationLabel(s)}</option>)}
              </select>
            </label>
            <label className="field">Date et heure de départ
              <input type="datetime-local" min={nowLocal()} value={departure} onChange={(e) => setDeparture(e.target.value)} required />
            </label>
          </div>
          {route && (
            <p className="panel-sub" style={{ marginTop: 14, marginBottom: 0 }}>
              Durée estimée : <strong>{formatDuration(route.baseDurationMin)}</strong> · Distance : <strong>{route.distanceKm} km</strong> · Tarif : <strong>{route.fare} TND</strong> par place
              {departure && <> · Arrivée estimée : <strong>{arrivalTime(departure, route.baseDurationMin)}</strong></>}
              <br />
              (identique dans les deux sens)
            </p>
          )}
          <div className="actions">
            <button className="btn ghost" type="button" onClick={swapStations} disabled={!originId || !destinationId}>
              <FaExchangeAlt /> Inverser départ / destination
            </button>
            <button className="btn" type="button" onClick={createTrip} disabled={saving || !departure || !vehicleId || !originId || !destinationId}>
              {saving ? 'Création...' : 'Créer le départ'}
            </button>
          </div>
        </div>
      )}
      {vehicles.length > 0 && (
        <div className="card">
          <h2>Valider un billet</h2>
          <p className="panel-sub">Scannez le QR code du passager à l’embarquement.</p>
          <TicketScanner />
        </div>
      )}
      {vehicles.length > 0 && <h2 className="section-title">Mes départs en cours</h2>}
      {vehicles.length > 0 && activeTrips.length === 0 && (
        <div className="card">
          Aucun départ en cours. Les trajets terminés ou annulés sont dans l’<Link to="/driver/history">historique</Link>.
        </div>
      )}
      {activeTrips.map((trip) => (
        <div className="card driver-trip-card" key={trip.id}>
          <h2>{trip.from} → {trip.to}</h2>
          <p className="panel-sub">
            {trip.plate} · {trip.scheduledDeparture.replace('T', ' à ')} (arrivée estimée {trip.eta}) · {trip.seatsLeft}/{trip.seatsTotal} places libres
          </p>
          <strong>{tripStatusLabels[trip.status] ?? trip.status}</strong>
          <button className="btn ghost" type="button" onClick={() => setSelectedTrip(selectedTrip === trip.id ? null : trip.id)}>
            {selectedTrip === trip.id ? 'Masquer les détails' : 'Voir les détails'}
          </button>
          {selectedTrip === trip.id && (
            <div className="trip-details">
              <p><strong>Places restantes :</strong> {trip.seatsLeft} sur {trip.seatsTotal}</p>
              <p><strong>Réservations :</strong> {trip.bookings.length}</p>
              {trip.bookings.length > 0 ? trip.bookings.map((booking) => (
                <p key={booking.id}>
                  {booking.passenger} · {booking.seats} place(s) · {bookingStatusLabels[booking.status] ?? booking.status} · {booking.paymentMethod === 'on_board' ? 'À bord' : 'Carte'}
                </p>
              )) : <p>Aucune réservation pour le moment.</p>}
            </div>
          )}
          <div className="actions">
            {trip.status === 'waiting' && (trip.canBoard
              ? <button className="btn" type="button" onClick={() => changeStatus(trip.id, 'boarding')}>Embarquement</button>
              : <span className="panel-sub" style={{ margin: 0, alignSelf: 'center' }}>Embarquement possible à partir du {trip.boardingOpensAt}</span>)}
            {trip.status === 'boarding' && <button className="btn" type="button" onClick={() => changeStatus(trip.id, 'departed')}>Démarrer</button>}
            {trip.status === 'departed' && <button className="btn" type="button" onClick={() => changeStatus(trip.id, 'arrived')}>Marquer arrivé</button>}
            {['waiting', 'boarding'].includes(trip.status) && <button className="btn danger" type="button" onClick={() => changeStatus(trip.id, 'cancelled')}>Annuler</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DriverTrips() {
  return <RequireRole roles={['driver']}><DriverTripsView /></RequireRole>;
}