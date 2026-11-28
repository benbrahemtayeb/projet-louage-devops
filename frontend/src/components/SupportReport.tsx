import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FaBug } from 'react-icons/fa';
import { api } from '../api';

const options = [
  { value: 'bug', label: 'Bug de l’application' },
  { value: 'account', label: 'Problème de compte' },
  { value: 'other', label: 'Autre demande' },
];

/** Profile page: report a bug or an account problem. It arrives in the admin's "Signalements" list. */
export default function SupportReport() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('bug');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError('Décrivez le problème en quelques mots (10 caractères minimum).');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api('/reports/bug', { body: { type, description: description.trim() } });
      setSent(true);
      setOpen(false);
      setDescription('');
      setType('bug');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card">
      <h2>Signaler un bug</h2>
      <p className="panel-sub" style={{ marginBottom: 0 }}>
        Une erreur dans l’application, un problème avec votre compte ? Décrivez-le : l’administration le reçoit et vous répond
        dans <Link to="/my-reports">Mes signalements</Link>.
      </p>
      {sent && (
        <p className="msg ok">
          Signalement envoyé. Suivez son état dans <Link to="/my-reports">Mes signalements</Link>.
        </p>
      )}
      {open ? (
        <form className="feedback-form" onSubmit={submit}>
          <label className="field">
            Type de problème
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Décrivez le problème (obligatoire)
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Que s’est-il passé ? Sur quelle page ? Que faisiez-vous ?"
            />
          </label>
          {error && <p className="msg err">{error}</p>}
          <div className="actions" style={{ marginTop: 0 }}>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? 'Envoi...' : 'Envoyer le signalement'}
            </button>
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <div className="actions">
          <button type="button" className="btn" onClick={() => { setOpen(true); setSent(false); }}>
            <FaBug /> Signaler un bug
          </button>
        </div>
      )}
    </div>
  );
}
