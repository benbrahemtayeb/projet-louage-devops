import { Fragment, useState } from 'react';
import { FaCheck, FaSearch } from 'react-icons/fa';
import { api } from '../../api';
import { reportStatusDisplay, reportTypeDisplay } from '../../types';
import type { ReportStatus } from '../../types';
import { useApiList } from './useApiList';
import type { Notice } from './useApiList';

type Report = {
  id: number;
  type: string;
  description: string;
  status: ReportStatus;
  createdAt: string;
  reporter: string;
  reporterRole: string;
  resolution: string | null;
  resolvedAt: string | null;
  tripId: number | null;
  from: string | null;
  to: string | null;
  departure: string | null;
  plate: string | null;
  driver: string | null;
};

const roleLabels: Record<string, string> = { passenger: 'Passager', driver: 'Chauffeur', manager: 'Responsable', admin: 'Admin' };

/** F30: the admin examines the reports and, when he resolves one, writes the outcome the reporter will read. */
export default function ReportsTab() {
  const [filter, setFilter] = useState('');
  const { items, loading, error, reload } = useApiList<Report>(`/admin/reports${filter ? `?status=${filter}` : ''}`);
  const [notice, setNotice] = useState<Notice>(null);
  const [resolving, setResolving] = useState<number | null>(null);
  const [outcome, setOutcome] = useState('');
  const [saving, setSaving] = useState(false);

  async function send(r: Report, status: 'in_review' | 'resolved', resolution?: string) {
    setSaving(true);
    try {
      await api(`/admin/reports/${r.id}/status`, { method: 'PATCH', body: { status, resolution } });
      setNotice({
        ok: true,
        text: status === 'resolved' ? `Signalement n°${r.id} résolu. Votre réponse est visible par ${r.reporter}.` : `Signalement n°${r.id} : en cours d’examen.`,
      });
      setResolving(null);
      setOutcome('');
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    } finally {
      setSaving(false);
    }
  }

  function startResolving(r: Report) {
    setNotice(null);
    setOutcome('');
    setResolving(resolving === r.id ? null : r.id);
  }

  return (
    <div className="card">
      <h2>Signalements</h2>
      <p className="panel-sub">Incidents sur un trajet, bugs et problèmes de compte envoyés par les utilisateurs.</p>
      <div className="toolbar">
        <label className="field">
          Statut
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tous</option>
            <option value="open">Ouverts</option>
            <option value="in_review">En cours</option>
            <option value="resolved">Résolus</option>
          </select>
        </label>
      </div>
      {error && <p className="msg err">{error}</p>}
      {notice && <p className={`msg ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
      {loading ? (
        <p className="empty-note">Chargement...</p>
      ) : items.length === 0 ? (
        <p className="empty-note">Aucun signalement.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Signalé par</th>
                <th>Concerne</th>
                <th>Problème</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <Fragment key={r.id}>
                  <tr>
                    <td>{r.createdAt}</td>
                    <td>
                      {r.reporter}
                      <br />
                      <small>{roleLabels[r.reporterRole] ?? r.reporterRole}</small>
                    </td>
                    <td>
                      {r.from ? (
                        <>
                          {r.from} → {r.to}
                          <br />
                          <small>
                            {r.driver ? `${r.driver} · ` : ''}
                            {r.plate ?? ''}
                          </small>
                        </>
                      ) : (
                        <small>Application / compte</small>
                      )}
                    </td>
                    <td className="report-text">
                      <strong>{reportTypeDisplay[r.type] ?? r.type}</strong>
                      <br />
                      {r.description}
                      {r.status === 'resolved' && r.resolution && (
                        <div className="admin-reply small">
                          <strong>Réponse envoyée</strong> {r.resolvedAt && <small>· {r.resolvedAt}</small>}
                          <p>{r.resolution}</p>
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${reportStatusDisplay[r.status].cls}`}>{reportStatusDisplay[r.status].text}</span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {r.status === 'open' && (
                          <button className="btn ghost small" onClick={() => send(r, 'in_review')} disabled={saving}>
                            <FaSearch /> Examiner
                          </button>
                        )}
                        {r.status !== 'resolved' && (
                          <button className="btn ok small" onClick={() => startResolving(r)} disabled={saving}>
                            <FaCheck /> Résolu
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {resolving === r.id && (
                    <tr className="resolve-row">
                      <td colSpan={6}>
                        <label className="field">
                          Réponse envoyée à {r.reporter} (obligatoire)
                          <textarea
                            value={outcome}
                            onChange={(e) => setOutcome(e.target.value)}
                            rows={3}
                            maxLength={1000}
                            placeholder="Expliquez ce qui a été fait ou décidé..."
                            autoFocus
                          />
                        </label>
                        <div className="row-actions" style={{ marginTop: 10 }}>
                          <button className="btn ok small" disabled={saving || outcome.trim().length < 5} onClick={() => send(r, 'resolved', outcome.trim())}>
                            <FaCheck /> Confirmer la résolution
                          </button>
                          <button className="btn ghost small" onClick={() => setResolving(null)}>
                            Annuler
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
