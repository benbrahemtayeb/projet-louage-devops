import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaKey, FaSave, FaTrash } from 'react-icons/fa';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import SupportReport from '../components/SupportReport';
import type { DriverStatus, Role } from '../types';
import '../css/Panel.css';

const roleLabels: Record<Role, string> = {
  passenger: 'Passager',
  driver: 'Chauffeur',
  manager: 'Responsable de station',
  admin: 'Administrateur',
};
const driverLabels: Record<DriverStatus, { text: string; cls: string }> = {
  pending: { text: "En attente d'approbation", cls: 'orange' },
  approved: { text: 'Approuvé', cls: 'green' },
  rejected: { text: 'Refusé', cls: 'red' },
};

type Feedback = { ok: boolean; text: string } | null;

export default function Profile() {
  const { user, refresh, signOut } = useAuth();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [infoMsg, setInfoMsg] = useState<Feedback>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<Feedback>(null);

  const [deleting, setDeleting] = useState(false);
  const [deletePwd, setDeletePwd] = useState('');
  const [delMsg, setDelMsg] = useState<Feedback>(null);

  if (!user) return null;

  async function saveInfo(e: FormEvent) {
    e.preventDefault();
    setInfoMsg(null);
    try {
      await api('/users/me', { method: 'PATCH', body: { firstName, lastName, email, phone } });
      await refresh();
      setInfoMsg({ ok: true, text: 'Profil mis à jour.' });
    } catch (err) {
      setInfoMsg({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    try {
      await api('/users/me/password', { method: 'PATCH', body: { currentPassword, newPassword } });
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg({ ok: true, text: 'Mot de passe modifié.' });
    } catch (err) {
      setPwdMsg({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  async function deleteAccount(e: FormEvent) {
    e.preventDefault();
    setDelMsg(null);
    try {
      await api('/users/me', { method: 'DELETE', body: { password: deletePwd } });
      signOut();
      navigate('/');
    } catch (err) {
      setDelMsg({ ok: false, text: err instanceof Error ? err.message : 'Erreur.' });
    }
  }

  return (
    <div className="container panel-page">
      <h1>Mon profil</h1>
      <p className="panel-sub">
        <span className="badge">{roleLabels[user.role]}</span>{' '}
        {user.role === 'driver' && user.driverStatus && (
          <span className={`badge ${driverLabels[user.driverStatus].cls}`}>
            {driverLabels[user.driverStatus].text}
          </span>
        )}{' '}
        {user.role === 'manager' && user.stationName && <span className="badge">{user.stationName}</span>}
      </p>

      <form className="card" onSubmit={saveInfo}>
        <h2>Informations personnelles</h2>
        <div className="form-grid">
          <label className="field">
            Prénom
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          </label>
          <label className="field">
            Nom
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          </label>
          <label className="field">
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            Téléphone
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
        </div>
        {user.licenseNumber && (
          <p className="panel-sub" style={{ marginTop: 14, marginBottom: 0 }}>
            N° de permis : <strong>{user.licenseNumber}</strong>
          </p>
        )}
        <div className="actions">
          <button className="btn" type="submit">
            <FaSave /> Enregistrer
          </button>
        </div>
        {infoMsg && <p className={`msg ${infoMsg.ok ? 'ok' : 'err'}`}>{infoMsg.text}</p>}
      </form>

      <form className="card" onSubmit={savePassword}>
        <h2>Changer le mot de passe</h2>
        <div className="form-grid">
          <label className="field">
            Mot de passe actuel
            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </label>
          <label className="field">
            Nouveau mot de passe (8 caractères min.)
            <input type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </label>
        </div>
        <div className="actions">
          <button className="btn" type="submit">
            <FaKey /> Modifier
          </button>
        </div>
        {pwdMsg && <p className={`msg ${pwdMsg.ok ? 'ok' : 'err'}`}>{pwdMsg.text}</p>}
      </form>

      {user.role !== 'admin' && <SupportReport />}

      {user.role !== 'admin' && (
        <div className="card">
          <h2>Supprimer mon compte</h2>
          <p className="panel-sub" style={{ marginBottom: 0 }}>
            Vos données personnelles sont effacées. Vos réservations à venir sont annulées. Cette action est définitive.
          </p>
          {deleting ? (
            <form onSubmit={deleteAccount}>
              <label className="field" style={{ marginTop: 14, maxWidth: 320 }}>
                Confirmez avec votre mot de passe
                <input type="password" value={deletePwd} onChange={(e) => setDeletePwd(e.target.value)} required />
              </label>
              <div className="actions">
                <button className="btn danger" type="submit">
                  <FaTrash /> Supprimer définitivement
                </button>
                <button className="btn ghost" type="button" onClick={() => setDeleting(false)}>
                  Annuler
                </button>
              </div>
            </form>
          ) : (
            <div className="actions">
              <button className="btn danger" type="button" onClick={() => setDeleting(true)}>
                <FaTrash /> Supprimer mon compte
              </button>
            </div>
          )}
          {delMsg && <p className={`msg ${delMsg.ok ? 'ok' : 'err'}`}>{delMsg.text}</p>}
        </div>
      )}
    </div>
  );
}
