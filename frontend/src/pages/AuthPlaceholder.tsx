import { Link } from 'react-router-dom';
import { FaTools } from 'react-icons/fa';
import '../css/AuthPlaceholder.css';

type Props = { mode: 'login' | 'register' };

export default function AuthPlaceholder({ mode }: Props) {
  const title = mode === 'login' ? 'Connexion' : 'Inscription';

  return (
    <section className="auth-placeholder">
      <div className="auth-card">
        <FaTools className="auth-icon" />
        <h1>{title}</h1>
        <p>Test.</p>
        <Link to="/" className="auth-back">
          Retour à l'accueil
        </Link>
      </div>
    </section>
  );
}
