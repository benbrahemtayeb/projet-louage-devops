import { useState } from 'react';
import type { FormEvent } from 'react';
import { FaEdit, FaPlus, FaTrash } from 'react-icons/fa';
import { api } from '../../api';
import { useApiList } from './useApiList';
import type { Notice } from './useApiList';

type Vehicle = { id: number; plate: string; model: string | null; capacity: number; status: string; driverId: number; driverName: string };
type Driver = { id: number; firstName: string; lastName: string; status: string };

const statusLabels: Record<string, { text: string; cls: string }> = {
  active: { text: 'Actif', cls: 'green' },
  inactive: { text: 'Inactif', cls: 'red' },
  maintenance: { text: 'Maintenance', cls: 'orange' },
};
const empty = { plate: '', driverId: '', model: '', capacity: '8', status: 'active' };

export default function VehiclesTab() {
  const { items, loading, error, reload } = useApiList<Vehicle>('/vehicles');
  const { items: drivers } = useApiList<Driver>('/admin/drivers');
  const [f, setF] = useState(empty);
  const [editId, setEditId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  function edit(v: Vehicle) {
    setEditId(v.id);
    setF({ plate: v.plate, driverId: String(v.driverId), model: v.model ?? '', capacity: String(v.capacity), status: v.status });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const body = { plate: f.plate, driverId: Number(f.driverId), model: f.model || undefined, capacity: Number(f.capacity), status: f.status };
    try {
      await api(editId ? `/vehicles/${editId}` : '/vehicles', { method: editId ? 'PATCH' : 'POST', body });
      setNotice({ ok: true, text: editId ? 'Véhicule modifié.' : 'Véhicule ajouté.' });
      setF(empty);
      setEditId(null);
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  async function remove(v: Vehicle) {
    if (!confirm(`Supprimer le véhicule ${v.plate} ?`)) return;
    try {
      await api(`/vehicles/${v.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  return (
    <>
      <form className="card" onSubmit={save}>
        <h2>{editId ? 'Modifier le véhicule' : 'Ajouter un véhicule'}</h2>
        <div className="form-grid">
          <label className="field">Immatriculation<input value={f.plate} onChange={(e) => setF({ ...f, plate: e.target.value })} placeholder="123 TUN 4567" required /></label>
          <label className="field">
            Chauffeur
            <select value={f.driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })} required>
              <option value="">Choisir...</option>
              {drivers.map((d) => (<option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>))}
            </select>
          </label>
          <label className="field">Modèle<input value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} /></label>
          <label className="field">Places<input type="number" min="1" max="9" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} required /></label>
          <label className="field">
            État
            <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
              <option value="active">Actif</option>
              <option value="inactive">Inactif</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </label>
        </div>
        <div className="actions">
          <button className="btn" type="submit"><FaPlus /> {editId ? 'Enregistrer' : 'Ajouter'}</button>
          {editId && <button type="button" className="btn ghost" onClick={() => { setEditId(null); setF(empty); }}>Annuler</button>}
        </div>
        {notice && <p className={`msg ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
      </form>

      <div className="card">
        <h2>Véhicules ({items.length})</h2>
        {error && <p className="msg err">{error}</p>}
        {loading ? <p className="empty-note">Chargement...</p> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Immatriculation</th><th>Modèle</th><th>Chauffeur</th><th>Places</th><th>État</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((v) => (
                  <tr key={v.id}>
                    <td><strong>{v.plate}</strong></td>
                    <td>{v.model ?? '-'}</td>
                    <td>{v.driverName}</td>
                    <td>{v.capacity}</td>
                    <td><span className={`badge ${statusLabels[v.status]?.cls}`}>{statusLabels[v.status]?.text ?? v.status}</span></td>
                    <td>
                      <div className="row-actions">
                        <button className="btn ghost small" onClick={() => edit(v)}><FaEdit /> Modifier</button>
                        <button className="btn danger small" onClick={() => remove(v)}><FaTrash /></button>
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
