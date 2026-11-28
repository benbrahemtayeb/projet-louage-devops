import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import RequireRole from '../auth/RequireRole';
import { bookingStatusLabels } from '../driverShared';
import type { DriverTrip } from '../driverShared';
import '../css/Panel.css';

const PAGE_SIZE = 15;

/** Bookings that really carried a passenger (paid or confirmed, not waiting for payment). */
function counted(trip: DriverTrip) {
  return trip.bookings.filter((b) => b.status === 'confirmed' || b.status === 'used');
}

function money(value: number): string {
  return `${Math.round(value * 100) / 100} TND`;
}

function DriverHistoryView() {
  const [trips, setTrips] = useState<DriverTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);

  useEffect(() => {
    async function load() {
      try {
        setTrips(await api<DriverTrip[]>('/trips/mine'));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Chargement impossible.');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  // the API sends the trips newest first; history = trips that are over
  const history = useMemo(() => trips.filter((t) => t.status === 'arrived' || t.status === 'cancelled'), [trips]);

  const summary = useMemo(() => {
    let passengers = 0;
    let earnings = 0;
    const done = history.filter((t) => t.status === 'arrived');
    for (const trip of done) {
      for (const b of counted(trip)) {
        passengers += b.seats;
        earnings += b.totalPrice;
      }
    }
    return { completed: done.length, cancelled: history.length - done.length, passengers, earnings };
  }, [history]);

  return (
    <div className="container panel-page">
      <h1>Historique des trajets</h1>
      <p className="panel-sub">Vos trajets terminés ou annulés, avec les passagers transportés et les recettes.</p>
      {error && <p className="msg err">{error}</p>}
      {loading ? (
        <p className="empty-note">Chargement...</p>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-tile">
              <span>Trajets terminés</span>
              <strong>{summary.completed}</strong>
            </div>
            <div className="stat-tile">
              <span>Trajets annulés</span>
              <strong>{summary.cancelled}</strong>
            </div>
            <div className="stat-tile">
              <span>Passagers transportés</span>
              <strong>{summary.passengers}</strong>
            </div>
            <div className="stat-tile">
              <span>Recettes (réservations)</span>
              <strong>{money(summary.earnings)}</strong>
            </div>
          </div>

          {history.length === 0 ? (
            <div className="card" style={{ marginTop: 16 }}>
              Aucun trajet terminé pour le moment.
            </div>
          ) : (
            history.slice(0, shown).map((trip) => {
              const rows = counted(trip);
              const seats = rows.reduce((sum, b) => sum + b.seats, 0);
              const total = rows.reduce((sum, b) => sum + b.totalPrice, 0);
              const cancelled = trip.status === 'cancelled';
              return (
                <div className="card driver-trip-card" key={trip.id}>
                  <h2>
                    {trip.from} → {trip.to}{' '}
                    <span className={`badge ${cancelled ? 'red' : 'green'}`}>{cancelled ? 'Annulé' : 'Arrivé'}</span>
                  </h2>
                  <p className="panel-sub">
                    {trip.plate} · {trip.scheduledDeparture.replace('T', ' à ')} (arrivée prévue {trip.eta})
                  </p>
                  {!cancelled && (
                    <p>
                      <strong>{seats}</strong> passager(s) sur {trip.seatsTotal} places · <strong>{money(total)}</strong>
                    </p>
                  )}
                  {!cancelled && rows.length > 0 && (
                    <button className="btn ghost" type="button" onClick={() => setSelected(selected === trip.id ? null : trip.id)}>
                      {selected === trip.id ? 'Masquer les passagers' : 'Voir les passagers'}
                    </button>
                  )}
                  {selected === trip.id && (
                    <div className="trip-details">
                      {rows.map((b) => (
                        <p key={b.id}>
                          {b.passenger} · {b.seats} place(s) · {money(b.totalPrice)} · {bookingStatusLabels[b.status] ?? b.status} ·{' '}
                          {b.paymentMethod === 'on_board' ? 'À bord' : 'Carte'}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {history.length > shown && (
            <div className="actions">
              <button className="btn ghost" type="button" onClick={() => setShown(shown + PAGE_SIZE)}>
                Afficher plus ({history.length - shown} restants)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function DriverHistory() {
  return (
    <RequireRole roles={['driver']}>
      <DriverHistoryView />
    </RequireRole>
  );
}
