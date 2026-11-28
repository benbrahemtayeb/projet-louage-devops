import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import RequireRole from '../auth/RequireRole';
import { reportStatusDisplay, reportTypeDisplay } from '../types';
import type { ReportStatus } from '../types';
import '../css/Panel.css';

type MyReport = {
  id: number;
  type: string;
  description: string;
  status: ReportStatus;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
  tripId: number | null;
  from: string | null;
  to: string | null;
  departure: string | null;
  plate: string | null;
};

const waitingText: Record<ReportStatus, string> = {
  open: 'Votre signalement a bien été reçu. Il sera examiné prochainement.',
  in_review: 'Votre signalement est en cours d’examen. La réponse apparaîtra ici.',
  resolved: '',
};

function MyReportsView() {
  const [reports, setReports] = useState<MyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setReports(await api<MyReport[]>('/reports/mine'));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chargement impossible.');
    } finally {
      setLoading(false);
    }
  }, []);

  // the status and the answer of the admin appear without reloading the page
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <div className="container panel-page">
      <h1>Mes signalements</h1>
      <p className="panel-sub">L’état de vos signalements et la réponse de l’administration.</p>
      {error && <p className="msg err">{error}</p>}
      {loading ? (
        <p className="empty-note">Chargement...</p>
      ) : reports.length === 0 ? (
        <div className="card">
          Vous n’avez envoyé aucun signalement. Pour signaler un bug, rendez-vous dans <Link to="/profile">Mon profil</Link>.
        </div>
      ) : (
        reports.map((r) => (
          <div className="card" key={r.id}>
            <h2>
              {reportTypeDisplay[r.type] ?? r.type} <span className={`badge ${reportStatusDisplay[r.status].cls}`}>{reportStatusDisplay[r.status].text}</span>
            </h2>
            <p className="panel-sub">
              Envoyé le {r.createdAt}
              {r.from && ` · ${r.from} → ${r.to} · départ ${r.departure} · ${r.plate}`}
            </p>
            <p className="report-body">{r.description}</p>
            {r.status === 'resolved' ? (
              <div className="admin-reply">
                <strong>Réponse de l’administration</strong>
                {r.resolvedAt && <span className="panel-sub"> · {r.resolvedAt}</span>}
                <p>{r.resolution ?? 'Signalement traité.'}</p>
              </div>
            ) : (
              <p className="panel-sub" style={{ marginBottom: 0 }}>
                {waitingText[r.status]}
              </p>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default function MyReports() {
  return (
    <RequireRole roles={['passenger', 'driver', 'manager']}>
      <MyReportsView />
    </RequireRole>
  );
}
