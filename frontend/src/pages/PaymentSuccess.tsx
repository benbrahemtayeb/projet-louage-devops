import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa';
import { api } from '../api';
import RequireRole from '../auth/RequireRole';
import '../css/Panel.css';

function PaymentResult() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = params.get('session_id');
  const started = useRef(false);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(sessionId ? 'loading' : 'error');
  const [error, setError] = useState(sessionId ? '' : 'Session de paiement manquante.');

  useEffect(() => {
    if (!sessionId || started.current) return;
    started.current = true;
    api('/payments/confirm', { body: { sessionId } })
      .then(() => {
        setState('ok');
        window.setTimeout(() => navigate('/bookings', { replace: true }), 2500);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Vérification du paiement impossible.');
        setState('error');
      });
  }, [sessionId, navigate]);

  return (
    <div className="container panel-page">
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        {state === 'loading' && (
          <>
            <h1>Vérification du paiement...</h1>
            <p className="panel-sub">Merci de patienter quelques secondes.</p>
          </>
        )}
        {state === 'ok' && (
          <>
            <FaCheckCircle size={56} color="#16a34a" />
            <h1>Paiement réussi</h1>
            <p className="panel-sub">Votre réservation est confirmée. Redirection vers vos réservations...</p>
            <Link className="btn" to="/bookings">Voir mes réservations</Link>
          </>
        )}
        {state === 'error' && (
          <>
            <FaExclamationTriangle size={56} color="#dc2626" />
            <h1>Paiement non confirmé</h1>
            <p className="msg err">{error}</p>
            <Link className="btn" to="/bookings">Mes réservations</Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaymentSuccess() {
  return (
    <RequireRole roles={['passenger']}>
      <PaymentResult />
    </RequireRole>
  );
}