import { useState } from 'react';
import type { FormEvent } from 'react';
import { FaArrowRight, FaEdit, FaPlus, FaTrash } from 'react-icons/fa';
import { api } from '../../api';
import type { Station } from '../../types';
import { useApiList } from './useApiList';
import type { Notice } from './useApiList';

type RouteRow = {
  id: number;
  originStationId: number;
  originCity: string;
  destinationStationId: number;
  destinationCity: string;
  distanceKm: number;
  baseDurationMin: number;
  fare: number;
};
const empty = { originStationId: '', destinationStationId: '', distanceKm: '', baseDurationMin: '', fare: '' };

export default function RoutesTab() {
  const { items, loading, error, reload } = useApiList<RouteRow>('/routes');
  const { items: stations } = useApiList<Station>('/stations');
  const [f, setF] = useState(empty);
  const [editId, setEditId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  function edit(r: RouteRow) {
    setEditId(r.id);
    setF({
      originStationId: String(r.originStationId),
      destinationStationId: String(r.destinationStationId),
      distanceKm: String(r.distanceKm),
      baseDurationMin: String(r.baseDurationMin),
      fare: String(r.fare),
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const body = {
      originStationId: Number(f.originStationId),
      destinationStationId: Number(f.destinationStationId),
      distanceKm: Number(f.distanceKm),
      baseDurationMin: Number(f.baseDurationMin),
      fare: Number(f.fare),
    };
    try {
      await api(editId ? `/routes/${editId}` : '/routes', { method: editId ? 'PATCH' : 'POST', body });
      setNotice({ ok: true, text: editId ? 'Trajet modifié.' : 'Trajet ajouté.' });
      setF(empty);
      setEditId(null);
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  async function remove(r: RouteRow) {
    if (!confirm(`Supprimer le trajet ${r.originCity} → ${r.destinationCity} ?`)) return;
    try {
      await api(`/routes/${r.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  return (
    <>
      <form className="card" onSubmit={save}>
        <h2>{editId ? 'Modifier le trajet et son tarif' : 'Ajouter un trajet'}</h2>
        <div className="form-grid">
          <label className="field">
            Station de départ
            <select value={f.originStationId} onChange={(e) => setF({ ...f, originStationId: e.target.value })} required>
              <option value="">Choisir...</option>
              {stations.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </label>
          <label className="field">
            Station d'arrivée
            <select value={f.destinationStationId} onChange={(e) => setF({ ...f, destinationStationId: e.target.value })} required>
              <option value="">Choisir...</option>
              {stations.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </label>
          <label className="field">Distance (km)<input type="number" step="0.1" min="1" value={f.distanceKm} onChange={(e) => setF({ ...f, distanceKm: e.target.value })} required /></label>
          <label className="field">Durée (min)<input type="number" min="5" value={f.baseDurationMin} onChange={(e) => setF({ ...f, baseDurationMin: e.target.value })} required /></label>
          <label className="field">Tarif par place (TND)<input type="number" step="0.5" min="0.5" value={f.fare} onChange={(e) => setF({ ...f, fare: e.target.value })} required /></label>
        </div>
        <div className="actions">
          <button className="btn" type="submit"><FaPlus /> {editId ? 'Enregistrer' : 'Ajouter'}</button>
          {editId && <button type="button" className="btn ghost" onClick={() => { setEditId(null); setF(empty); }}>Annuler</button>}
        </div>
        {notice && <p className={`msg ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
      </form>

      <div className="card">
        <h2>Trajets et tarifs ({items.length})</h2>
        {error && <p className="msg err">{error}</p>}
        {loading ? <p className="empty-note">Chargement...</p> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Trajet</th><th>Distance</th><th>Durée</th><th>Tarif</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.originCity} <FaArrowRight style={{ verticalAlign: 'middle', fontSize: 11 }} /> {r.destinationCity}</strong></td>
                    <td>{r.distanceKm} km</td>
                    <td>{r.baseDurationMin} min</td>
                    <td>{r.fare} TND</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn ghost small" onClick={() => edit(r)}><FaEdit /> Modifier</button>
                        <button className="btn danger small" onClick={() => remove(r)}><FaTrash /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
