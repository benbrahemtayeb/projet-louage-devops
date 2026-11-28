import { useState } from 'react';
import type { FormEvent } from 'react';
import { FaBan, FaPlus, FaUndo } from 'react-icons/fa';
import { api } from '../../api';
import type { Role, Station } from '../../types';
import { useAuth } from '../../auth/useAuth';
import { useApiList } from './useApiList';
import type { Notice } from './useApiList';

type Row = {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  role: Role;
  isActive: boolean;
  stationName: string | null;
};

const roleLabels: Record<Role, string> = { passenger: 'Passager', driver: 'Chauffeur', manager: 'Responsable', admin: 'Admin' };

export default function UsersTab() {
  const { user: me } = useAuth();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (q) params.set('q', q);
  const { items, loading, error, reload } = useApiList<Row>(`/admin/users?${params.toString()}`);
  const { items: stations } = useApiList<Station>('/stations');
  const [notice, setNotice] = useState<Notice>(null);

  // new staff account (manager or admin)
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', role: 'manager', stationId: '' });

  async function toggle(u: Row) {
    try {
      await api(`/admin/users/${u.id}/active`, { method: 'PATCH', body: { isActive: !u.isActive } });
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await api('/admin/users', {
        body: {
          firstName: f.firstName,
          lastName: f.lastName,
          email: f.email,
          phone: f.phone || undefined,
          password: f.password,
          role: f.role,
          ...(f.role === 'manager' ? { stationId: Number(f.stationId) } : {}),
        },
      });
      setNotice({ ok: true, text: 'Compte créé.' });
      setF({ firstName: '', lastName: '', email: '', phone: '', password: '', role: 'manager', stationId: '' });
      reload();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  return (
    <>
      <form className="card" onSubmit={create}>
        <h2>Créer un responsable de station ou un administrateur</h2>
        <div className="form-grid">
          <label className="field">Prénom<input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} required /></label>
          <label className="field">Nom<input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} required /></label>
          <label className="field">E-mail<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
          <label className="field">Téléphone<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="field">Mot de passe<input type="password" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /></label>
          <label className="field">
            Rôle
            <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              <option value="manager">Responsable de station</option>
              <option value="admin">Administrateur</option>
            </select>
          </label>
          {f.role === 'manager' && (
            <label className="field">
              Station
              <select value={f.stationId} onChange={(e) => setF({ ...f, stationId: e.target.value })} required>
                <option value="">Choisir...</option>
                {stations.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
              </select>
            </label>
          )}
        </div>
        <div className="actions"><button className="btn" type="submit"><FaPlus /> Créer le compte</button></div>
      </form>

      <div className="card">
        <h2>Utilisateurs</h2>
        <div className="toolbar">
          <label className="field">
            Rôle
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">Tous</option>
              <option value="passenger">Passagers</option>
              <option value="driver">Chauffeurs</option>
              <option value="manager">Responsables</option>
              <option value="admin">Admins</option>
            </select>
          </label>
          <label className="field">
            Recherche
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, e-mail, téléphone" />
          </label>
        </div>
        {error && <p className="msg err">{error}</p>}
        {notice && <p className={`msg ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
        {loading ? <p className="empty-note">Chargement...</p> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Nom</th><th>Contact</th><th>Rôle</th><th>État</th><th>Action</th></tr></thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.firstName} {u.lastName}</strong></td>
                    <td>{u.email ?? u.phone}</td>
                    <td>{roleLabels[u.role]}{u.stationName ? ` · ${u.stationName}` : ''}</td>
                    <td><span className={`badge ${u.isActive ? 'green' : 'red'}`}>{u.isActive ? 'Actif' : 'Suspendu'}</span></td>
                    <td>
                      {u.id !== me?.id && (
                        <button className={`btn small ${u.isActive ? 'danger' : 'ok'}`} onClick={() => toggle(u)}>
                          {u.isActive ? <><FaBan /> Suspendre</> : <><FaUndo /> Réactiver</>}
                        </button>
                      )}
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
