import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FaPaperPlane, FaUser } from 'react-icons/fa';
import { api } from '../api';
import '../css/Auth.css';

type Reply = { message: string; devResetLink?: string };

export default function ForgotPassword() {
  const [identifier, setIdentifier] = useState('');
  const [reply, setReply] = useState<Reply | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      setReply(await api<Reply>('/auth/forgot-password', { body: { identifier }, auth: false }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={handleSubmit}>
          <h1>Mot de passe oublié</h1>
          <p className="auth-sub">Entrez votre e-mail ou téléphone pour recevoir un lien de réinitialisation.</p>

          <label>
            E-mail ou téléphone
            <div className="input-box">
              <FaUser />
              <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
            </div>
          </label>

          {error && <p className="auth-error">{error}</p>}
          {reply && <p className="auth-success">{reply.message}</p>}
          {reply?.devResetLink && (
            <p className="auth-devlink">
              Mode démo (aucun e-mail n'est envoyé) : <Link to={reply.devResetLink.replace('http://localhost:5173', '')}>ouvrir le lien</Link>
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={loading}>
            <FaPaperPlane /> {loading ? 'Envoi...' : 'Envoyer le lien'}
          </button>
          <p className="auth-switch">
            <Link to="/login">Retour à la connexion</Link>
          </p>
        </form>
      </div>
    </section>
  );
}
