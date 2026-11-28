import { useState } from 'react';
import type { FormEvent } from 'react';
import { FaEdit, FaPlus, FaTrash } from 'react-icons/fa';
import { api } from '../../api';
import type { Station } from '../../types';
import { useApiList } from './useApiList';
import type { Notice } from './useApiList';

type Full = Station & { address: string | null };
const empty = { name: '', city: '', address: '', latitude: '', longitude: '' };

export default function StationsTab() {
  const { items, loading, error, reload } = useApiList<Full>('/stations');
  const [f, setF] = useState(empty);
  const [editId, setEditId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  function edit(s: Full) {
    setEditId(s.id);
    setF({ name: s.name, city: s.city, address: s.address ?? '', latitude: String(s.latitude), longitude: String(s.longitude) });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const body = { name: f.name, city: f.city, address: f.address || undefined, latitude: Number(f.latitude), longitude: Number(f.longitude) };
    try {
      await api(editId ? `/stations/${editId}` : '/stations', { method: editId ? 'PATCH' : 'POST', body });
      setNotice({ ok: true, text: editId ? 'Station modifiée.' : 'Station ajoutée.' });
      setF(empty);
      setEditId(null);
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  async function remove(s: Full) {
    if (!confirm(`Supprimer la station "${s.name}" ?`)) return;
    try {
      await api(`/stations/${s.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  return (
    <>
      <form className="card" onSubmit={save}>
        <h2>{editId ? 'Modifier la station' : 'Ajouter une station'}</h2>
        <div className="form-grid">
          <label className="field">Nom<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
          <label className="field">Ville<input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} required /></label>
          <label className="field">Adresse<input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
          <label className="field">Latitude<input type="number" step="any" value={f.latitude} onChange={(e) => setF({ ...f, latitude: e.target.value })} required /></label>
          <label className="field">Longitude<input type="number" step="any" value={f.longitude} onChange={(e) => setF({ ...f, longitude: e.target.value })} required /></label>
        </div>
        <div className="actions">
          <button className="btn" type="submit"><FaPlus /> {editId ? 'Enregistrer' : 'Ajouter'}</button>
          {editId && <button type="button" className="btn ghost" onClick={() => { setEditId(null); setF(empty); }}>Annuler</button>}
        </div>
        {notice && <p className={`msg ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
      </form>

      <div className="card">
        <h2>Stations ({items.length})</h2>
        {error && <p className="msg err">{error}</p>}
        {loading ? <p className="empty-note">Chargement...</p> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Nom</th><th>Ville</th><th>Coordonnées</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.city}</td>
                    <td>{s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn ghost small" onClick={() => edit(s)}><FaEdit /> Modifier</button>
                        <button className="btn danger small" onClick={() => remove(s)}><FaTrash /></button>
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
