import { useState } from 'react';
import { api } from '../api';
import { reportTypeLabels } from '../types';
import Stars from './Stars';

type FormProps = {
  tripId: number;
  onDone: (message: string) => void;
  onCancel: () => void;
};

/** F27: rate the driver and the trip (1 to 5 stars + optional comment). */
export function ReviewForm({ tripId, onDone, onCancel }: FormProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError('Choisissez une note de 1 à 5 étoiles.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api('/reviews', { body: { tripId, rating, comment: comment.trim() || undefined } });
      onDone('Merci pour votre avis ! La note du chauffeur a été mise à jour.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible.');
      setSaving(false);
    }
  }

  return (
    <form className="feedback-form" onSubmit={submit}>
      <h3>Noter ce trajet</h3>
      <Stars value={rating} onChange={setRating} size={28} />
      <label className="field">
        Commentaire (facultatif)
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Ponctualité, propreté, conduite..."
        />
      </label>
      {error && <p className="msg err">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn" disabled={saving}>
          {saving ? 'Envoi...' : 'Envoyer mon avis'}
        </button>
        <button type="button" className="btn ghost" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}

/** F28: report an incident (overcharging, unsafe driving, delay, other). */
export function ReportForm({ tripId, onDone, onCancel }: FormProps) {
  const [type, setType] = useState('delay');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError('Décrivez le problème en quelques mots (10 caractères minimum).');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api('/reports', { body: { tripId, type, description: description.trim() } });
      onDone('Signalement envoyé. Notre équipe va l’examiner.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible.');
      setSaving(false);
    }
  }

  return (
    <form className="feedback-form" onSubmit={submit}>
      <h3>Signaler un problème</h3>
      <label className="field">
        Type de problème
        <select value={type} onChange={(e) => setType(e.target.value)}>
          {Object.entries(reportTypeLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Que s’est-il passé ?"
        />
      </label>
      {error && <p className="msg err">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn danger" disabled={saving}>
          {saving ? 'Envoi...' : 'Envoyer le signalement'}
        </button>
        <button type="button" className="btn ghost" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}
