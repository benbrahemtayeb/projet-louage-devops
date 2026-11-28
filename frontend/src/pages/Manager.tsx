import { useCallback, useEffect, useState } from 'react';
import { FaBullhorn, FaPlay, FaTrash, FaUserPlus } from 'react-icons/fa';
import { api } from '../api';
import RequireRole from '../auth/RequireRole';
import TicketScanner from '../components/TicketScanner';
import '../css/Panel.css';

type Entry = {
  id: number;
  position: number;
  status: 'waiting' | 'called';
  tripId: number;
  tripStatus: string;
  plate: string;
  driver: string;
  date: string;
  time: string;
  seatsTotal: number;
  seatsLeft: number;
  canBoard: boolean;
  boardingOpensAt: string;
  walkIns: { id: number; seats: number }[];
};
type Destination = { destinationId: number; destinationCity: string; entries: Entry[] };
type Overview = { station: { id: number; name: string; city: string }; queue: Destination[] };
type Notice = { text: string; kind: 'ok' | 'err' };

function ManagerView() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [walkInSeats, setWalkInSeats] = useState<Record<number, number>>({});

  const load = useCallback(async () => {
    try {
      setOverview(await api<Overview>('/manager/overview'));
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Chargement impossible.', kind: 'err' });
    }
  }, []);

  // seats and the queue change all the time (online bookings, drivers): refresh every 10 seconds
  useEffect(() => {
    async function refresh() {
      await load();
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function run(action: () => Promise<Overview>, success: string) {
    setBusy(true);
    setNotice(null);
    try {
      setOverview(await action());
      setNotice({ text: success, kind: 'ok' });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Action impossible.', kind: 'err' });
      await load();
    } finally {
      setBusy(false);
    }
  }

  const callNext = (destinationId: number) =>
    run(
      () => api<Overview>('/manager/queue/call-next', { body: { destinationStationId: destinationId } }),
      'Louage appelé à l’embarquement.',
    );

  const depart = (tripId: number) =>
    run(() => api<Overview>(`/manager/trips/${tripId}/status`, { method: 'PATCH', body: { status: 'departed' } }), 'Départ enregistré. Le suivi GPS démarre.');

  const addWalkIn = (entry: Entry) =>
    run(
      () => api<Overview>(`/manager/trips/${entry.tripId}/walk-ins`, { body: { seats: walkInSeats[entry.id] ?? 1 } }),
      'Passager du guichet ajouté.',
    );

  const removeWalkIn = (bookingId: number) =>
    run(() => api<Overview>(`/manager/walk-ins/${bookingId}`, { method: 'DELETE' }), 'Passager du guichet retiré, la place est libre.');

  return (
    <div className="container panel-page">
      <h1>Ma station{overview ? ` : ${overview.station.name}` : ''}</h1>
      <p className="panel-sub">File d’attente des départs, passagers du guichet et validation des billets.</p>
      {notice && <p className={`msg ${notice.kind}`}>{notice.text}</p>}

      <h2 className="section-title">File d’attente par destination</h2>
      {!overview ? (
        <div className="card">Chargement...</div>
      ) : overview.queue.length === 0 ? (
        <div className="card">Aucun louage en attente dans les 12 prochaines heures.</div>
      ) : (
        overview.queue.map((destination) => {
          const boarding = destination.entries.some((e) => e.status === 'called');
          return (
            <div className="card" key={destination.destinationId}>
              <h2>
                Vers {destination.destinationCity}
                <span className="badge muted">{destination.entries.length} louage(s)</span>
              </h2>
              <div className="actions" style={{ marginTop: 0, marginBottom: 12 }}>
                <button className="btn" type="button" disabled={busy || boarding} onClick={() => callNext(destination.destinationId)}>
                  <FaBullhorn /> Appeler le suivant
                </button>
                {boarding && <span className="panel-sub" style={{ margin: 0, alignSelf: 'center' }}>Un louage embarque déjà : faites-le partir d’abord.</span>}
              </div>

              {destination.entries.map((entry, index) => (
                <div className="queue-entry" key={entry.id}>
                  <div className="queue-head">
                    <strong>#{index + 1} · {entry.plate}</strong>
                    <span className={entry.status === 'called' ? 'badge ok' : 'badge warn'}>
                      {entry.status === 'called' ? 'Embarquement' : 'En file'}
                    </span>
                    <span className="panel-sub" style={{ margin: 0 }}>
                      {entry.driver} · départ {entry.time} ({entry.date}) · {entry.seatsLeft}/{entry.seatsTotal} places libres
                    </span>
                  </div>

                  {entry.status === 'waiting' && !entry.canBoard && (
                    <p className="panel-sub" style={{ margin: '6px 0 0' }}>
                      Embarquement possible à partir du {entry.boardingOpensAt}.
                    </p>
                  )}

                  <div className="actions" style={{ marginTop: 10 }}>
                    {entry.status === 'called' && (
                      <button className="btn" type="button" disabled={busy} onClick={() => depart(entry.tripId)}>
                        <FaPlay /> Marquer parti
                      </button>
                    )}
                    {entry.seatsLeft > 0 && (
                      <>
                        <select
                          aria-label="Places du guichet"
                          value={walkInSeats[entry.id] ?? 1}
                          onChange={(e) => setWalkInSeats({ ...walkInSeats, [entry.id]: Number(e.target.value) })}
                          className="inline-select"
                        >
                          {Array.from({ length: Math.min(entry.seatsLeft, 8) }, (_, i) => i + 1).map((n) => (
                            <option key={n} value={n}>{n} place{n > 1 ? 's' : ''}</option>
                          ))}
                        </select>
                        <button className="btn ghost" type="button" disabled={busy} onClick={() => addWalkIn(entry)}>
                          <FaUserPlus /> Vendre au guichet
                        </button>
                      </>
                    )}
                  </div>

                  {entry.walkIns.map((w) => (
                    <p className="walk-in-line" key={w.id}>
                      Guichet · {w.seats} place(s)
                      <button className="btn danger small" type="button" disabled={busy} onClick={() => removeWalkIn(w.id)}>
                        <FaTrash /> Retirer
                      </button>
                    </p>
                  ))}
                </div>
              ))}
            </div>
          );
        })
      )}

      <h2 className="section-title">Valider un billet</h2>
      <div className="card">
        <TicketScanner />
      </div>
    </div>
  );
}

export default function Manager() {
  return <RequireRole roles={['manager']}><ManagerView /></RequireRole>;
}