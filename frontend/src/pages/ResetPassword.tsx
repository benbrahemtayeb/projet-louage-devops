import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FaLock, FaSave } from 'react-icons/fa';
import { api } from '../api';
import '../css/Auth.css';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
    if (password !== confirm) return setError('Les mots de passe ne correspondent pas.');
    setLoading(true);
    try {
      const res = await api<{ message: string }>('/auth/reset-password', { body: { token, password }, auth: false });
      navigate('/login', { state: { info: res.message } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <section className="auth-page">
        <div className="auth-form-wrap">
          <div className="auth-form">
            <h1>Lien invalide</h1>
            <p className="auth-sub">Ce lien de réinitialisation est incomplet.</p>
            <Link to="/forgot-password" className="auth-submit" style={{ textAlign: 'center' }}>
              Demander un nouveau lien
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="auth-page">
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={handleSubmit}>
          <h1>Nouveau mot de passe</h1>
          <p className="auth-sub">Choisissez un mot de passe d'au moins 8 caractères.</p>
          <label>
            Nouveau mot de passe
            <div className="input-box">
              <FaLock />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
          </label>
          <label>
            Confirmation
            <div className="input-box">
              <FaLock />
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </div>
          </label>
          {error && <p className="auth-error">{error}</p>}
          <button type="submit" className="auth-submit" disabled={loading}>
            <FaSave /> {loading ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </form>
      </div>
    </section>
  );
}
