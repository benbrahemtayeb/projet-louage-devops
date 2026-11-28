import { useState } from 'react';
import { FaBan, FaCheck, FaTimes, FaUndo } from 'react-icons/fa';
import { api } from '../../api';
import type { DriverStatus } from '../../types';
import { useApiList } from './useApiList';
import type { Notice } from './useApiList';

type Driver = {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  status: DriverStatus;
  isActive: boolean;
  licenseNumber: string;
  plate: string | null;
  model: string | null;
  ratingAvg: number;
};

const badge: Record<DriverStatus, { text: string; cls: string }> = {
  pending: { text: 'En attente', cls: 'orange' },
  approved: { text: 'Approuvé', cls: 'green' },
  rejected: { text: 'Refusé', cls: 'red' },
};

export default function DriversTab() {
  const [filter, setFilter] = useState('');
  const { items, loading, error, reload } = useApiList<Driver>(`/admin/drivers${filter ? `?status=${filter}` : ''}`);
  const [notice, setNotice] = useState<Notice>(null);

  async function setStatus(d: Driver, status: DriverStatus) {
    try {
      await api(`/admin/drivers/${d.id}/status`, { method: 'PATCH', body: { status } });
      setNotice({ ok: true, text: `${d.firstName} ${d.lastName} : ${badge[status].text.toLowerCase()}.` });
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  async function setActive(d: Driver, isActive: boolean) {
    if (!isActive && !window.confirm(`Suspendre le compte de ${d.firstName} ${d.lastName} ? Il ne pourra plus se connecter.`)) return;
    try {
      await api(`/admin/users/${d.id}/active`, { method: 'PATCH', body: { isActive } });
      setNotice({ ok: true, text: `${d.firstName} ${d.lastName} : compte ${isActive ? 'réactivé' : 'suspendu'}.` });
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  return (
    <div className="card">
      <h2>Validation des chauffeurs et véhicules</h2>
      <div className="toolbar">
        <label className="field">
          Statut
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tous</option>
            <option value="pending">En attente</option>
            <option value="approved">Approuvés</option>
            <option value="rejected">Refusés</option>
          </select>
        </label>
      </div>
      {error && <p className="msg err">{error}</p>}
      {notice && <p className={`msg ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
      {loading ? (
        <p className="empty-note">Chargement...</p>
      ) : items.length === 0 ? (
        <p className="empty-note">Aucun chauffeur.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Chauffeur</th>
                <th>Contact</th>
                <th>Permis</th>
                <th>Véhicule</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((d) => (
                <tr key={d.id}>
                  <td>
                    <strong>
                      {d.firstName} {d.lastName}
                    </strong>
                  </td>
                  <td>{d.email ?? d.phone}</td>
                  <td>{d.licenseNumber}</td>
                  <td>{d.plate ? `${d.plate}${d.model ? ` (${d.model})` : ''}` : 'Aucun'}</td>
                  <td>
                    <div className="badge-row">
                      <span className={`badge ${badge[d.status].cls}`}>{badge[d.status].text}</span>
                      {!d.isActive && <span className="badge red">Suspendu</span>}
                    </div>
                  </td>
                  <td>
                    <div className="row-actions">
                      {d.status !== 'approved' && (
                        <button className="btn ok small" onClick={() => setStatus(d, 'approved')}>
                          <FaCheck /> Approuver
                        </button>
                      )}
                      {d.status !== 'rejected' && (
                        <button className="btn danger small" onClick={() => setStatus(d, 'rejected')}>
                          <FaTimes /> Refuser
                        </button>
                      )}
                      {d.isActive && d.status === 'approved' && (
                        <button className="btn warn small" onClick={() => setActive(d, false)}>
                          <FaBan /> Suspendre
                        </button>
                      )}
                      {!d.isActive && (
                        <button className="btn ok small" onClick={() => setActive(d, true)}>
                          <FaUndo /> Réactiver
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
