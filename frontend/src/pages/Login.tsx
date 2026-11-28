import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaEye, FaEyeSlash, FaLock, FaSignInAlt, FaUser } from 'react-icons/fa';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import type { User } from '../types';
import '../css/Auth.css';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();
  const info = (location.state as { info?: string } | null)?.info;
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api<{ accessToken: string; user: User }>('/auth/login', {
        body: { identifier, password },
        auth: false,
      });
      signIn(data.accessToken, data.user);
      navigate(
        data.user.role === 'admin'
          ? '/admin'
          : data.user.role === 'driver'
            ? '/driver/trips'
            : data.user.role === 'manager'
              ? '/manager'
              : '/',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={handleSubmit}>
          <h1>Connexion</h1>
          <p className="auth-sub">Entrez vos identifiants pour accéder à votre compte.</p>

          <label>
            E-mail ou téléphone
            <div className="input-box">
              <FaUser />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="exemple@mail.tn ou +216 20 000 000"
                required
              />
            </div>
          </label>

          <label>
            Mot de passe
            <div className="input-box">
              <FaLock />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Votre mot de passe"
                required
              />
              <button
                type="button"
                className="eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="Afficher le mot de passe"
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
          </label>

          {info && <p className="auth-note">{info}</p>}
          {error && <p className="auth-error">{error}</p>}

          <Link to="/forgot-password" className="auth-forgot">
            Mot de passe oublié ?
          </Link>

          <button type="submit" className="auth-submit" disabled={loading}>
            <FaSignInAlt /> {loading ? 'Connexion...' : 'Se connecter'}
          </button>

          <p className="auth-switch">
            Pas encore de compte ? <Link to="/register">Créer un compte</Link>
          </p>
        </form>
      </div>
    </section>
  );
}