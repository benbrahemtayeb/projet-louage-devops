import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaIdCard,
  FaLock,
  FaPhone,
  FaTaxi,
  FaUser,
  FaUserPlus,
} from 'react-icons/fa';
import { api } from '../api';
import '../css/Auth.css';

type Role = 'passenger' | 'driver';

export default function Register() {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>('passenger');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [plate, setPlate] = useState('');
  const [model, setModel] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!email && !phone) {
      setError('Renseignez au moins une adresse e-mail ou un numéro de téléphone.');
      return;
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      const res = await api<{ message: string }>('/auth/register', {
        body: {
          firstName,
          lastName,
          email: email || null,
          phone: phone || null,
          password,
          role,
          ...(role === 'driver' ? { licenseNumber, plate, model: model || undefined } : {}),
        },
        auth: false,
      });
      navigate('/login', { state: { info: res.message } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inscription impossible pour le moment.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={handleSubmit}>
          <h1>Inscription</h1>
          <p className="auth-sub">Choisissez votre profil et remplissez vos informations.</p>

          <div className="role-pick">
            <button
              type="button"
              className={role === 'passenger' ? 'role active' : 'role'}
              onClick={() => setRole('passenger')}
            >
              <FaUser /> Passager
            </button>
            <button
              type="button"
              className={role === 'driver' ? 'role active' : 'role'}
              onClick={() => setRole('driver')}
            >
              <FaTaxi /> Chauffeur
            </button>
          </div>

          <div className="row-2">
            <label>
              Prénom
              <div className="input-box">
                <FaUser />
                <input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
              </div>
            </label>
            <label>
              Nom
              <div className="input-box">
                <FaUser />
                <input value={lastName} onChange={(e) => setLastName(e.target.value)} required />
              </div>
            </label>
          </div>

          <label>
            E-mail
            <div className="input-box">
              <FaEnvelope />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="exemple@mail.tn"
              />
            </div>
          </label>

          <label>
            Téléphone
            <div className="input-box">
              <FaPhone />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+216 20 000 000"
              />
            </div>
          </label>

          <div className="row-2">
            <label>
              Mot de passe
              <div className="input-box">
                <FaLock />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8 caractères minimum"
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
            <label>
              Confirmation
              <div className="input-box">
                <FaLock />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
            </label>
          </div>

          {role === 'driver' && (
            <>
              <div className="row-2">
                <label>
                  N° de permis
                  <div className="input-box">
                    <FaIdCard />
                    <input
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      placeholder="TN-LIC-000000"
                      required
                    />
                  </div>
                </label>
                <label>
                  Immatriculation
                  <div className="input-box">
                    <FaTaxi />
                    <input
                      value={plate}
                      onChange={(e) => setPlate(e.target.value)}
                      placeholder="123 TUN 4567"
                      required
                    />
                  </div>
                </label>
              </div>
              <label>
                Modèle du véhicule (facultatif)
                <div className="input-box">
                  <FaTaxi />
                  <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Peugeot 508" />
                </div>
              </label>
              <p className="auth-note">
                Les comptes chauffeur sont vérifiés par un administrateur avant activation.
              </p>
            </>
          )}

          {error && <p className="auth-error">{error}</p>}

          <button type="submit" className="auth-submit" disabled={loading}>
            <FaUserPlus /> {loading ? 'Création...' : 'Créer mon compte'}
          </button>

          <p className="auth-switch">
            Déjà inscrit ? <Link to="/login">Se connecter</Link>
          </p>
        </form>
      </div>
    </section>
  );
}