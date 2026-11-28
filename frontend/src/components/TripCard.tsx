import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaArrowRight,
  FaClock,
  FaHourglassHalf,
  FaLocationArrow,
  FaStar,
  FaTicketAlt,
  FaUser,
} from 'react-icons/fa';
import { effectiveTripStatus } from '../types';
import type { Trip, TripStatus } from '../types';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import '../css/TripCard.css';

const statusLabels: Record<TripStatus, string> = {
  waiting: 'En attente',
  boarding: 'Embarquement',
  departed: 'En route',
  arrived: 'Arrivé',
};

function formatDay(date: string): string {
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  if (date === today) return "Aujourd'hui";
  if (date === tomorrow) return 'Demain';
  return new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

export default function TripCard({ trip, onBooked }: { trip: Trip; onBooked?: () => void }) {
  const { user } = useAuth();
  const [bookingOpen, setBookingOpen] = useState(false);
  const [seats, setSeats] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<'on_board' | 'card'>('on_board');
  const [message, setMessage] = useState('');
  const [booking, setBooking] = useState(false);
  const taken = trip.seatsTotal - trip.seatsLeft;
  const currentStatus = effectiveTripStatus(trip);
  const onRoad = currentStatus === 'departed';
  const isFull = trip.seatsLeft === 0;

  async function submitBooking() {
    setBooking(true);
    setMessage('');
    let bookingId: number | null = null;
    try {
      const result = await api<{ id: number; qrToken: string; paymentRequired: boolean }>(`/trips/${trip.id}/bookings`, {
        body: { seats, paymentMethod },
      });
      bookingId = result.id;
      onBooked?.(); // refresh the seats shown on the cards

      if (result.paymentRequired) {
        // card payment: go to the Stripe payment page
        setMessage('Redirection vers le paiement sécurisé Stripe...');
        const { url } = await api<{ url: string }>('/payments/checkout', { body: { bookingId: result.id } });
        window.location.assign(url);
        return; // keep the button disabled while the browser leaves the page
      }
      setMessage('Réservation confirmée. Retrouvez votre billet dans « Mes réservations ».');
    } catch (error) {
      // the Stripe page could not be opened: release the seats right away
      if (paymentMethod === 'card' && bookingId !== null) {
        await api(`/trips/bookings/${bookingId}/cancel`, { method: 'PATCH' }).catch(() => undefined);
        onBooked?.();
      }
      setMessage(error instanceof Error ? error.message : 'Réservation impossible.');
    }
    setBooking(false);
  }

  return (
    <article className="trip-card">
      <div className="trip-top">
        <span className={`status status-${currentStatus}`}>{statusLabels[currentStatus]}</span>
        <span className="trip-plate">{trip.plate}</span>
      </div>

      <div className="trip-route">
        <strong>{trip.from}</strong>
        <FaArrowRight />
        <strong>{trip.to}</strong>
      </div>

      <div className="trip-driver">
        <FaUser />
        <span>{trip.driver}</span>
        <span className="rating">
          <FaStar /> {trip.rating.toFixed(1)}
        </span>
      </div>

      <div className="trip-times">
        <div>
          <FaClock />
          <span>{onRoad ? 'Parti à' : 'Départ estimé'}</span>
          <strong>{trip.time}</strong>
        </div>
        <div>
          <FaHourglassHalf />
          <span>Arrivée estimée</span>
          <strong>{trip.eta}</strong>
        </div>
      </div>

      <div className="trip-seats">
        <div className="seat-dots" aria-label={`${trip.seatsLeft} places restantes`}>
          {Array.from({ length: trip.seatsTotal }).map((_, i) => (
            <span key={i} className={i < taken ? 'dot taken' : 'dot free'} />
          ))}
        </div>
        <span className={isFull ? 'seats-text full' : 'seats-text'}>
          {isFull ? 'Complet' : `${trip.seatsLeft} place${trip.seatsLeft > 1 ? 's' : ''} restante${trip.seatsLeft > 1 ? 's' : ''}`}
        </span>
      </div>

      <div className="trip-bottom">
        <div className="trip-price">
          {trip.price} <small>TND</small>
          <div className="trip-day">{formatDay(trip.date)}</div>
        </div>

        {onRoad ? (
          <Link to={user ? `/tracking/${trip.id}` : '/login'} className="trip-btn track">
            <FaLocationArrow /> Suivre en direct
          </Link>
        ) : isFull ? (
          <Link to="/login" className="trip-btn waitlist">
            Liste d'attente
          </Link>
        ) : user?.role === 'passenger' ? (
          <button type="button" className="trip-btn book" onClick={() => setBookingOpen((open) => !open)}>
            <FaTicketAlt /> Réserver
          </button>
        ) : (
          <Link to="/login" className="trip-btn book">
            <FaTicketAlt /> Réserver
          </Link>
        )}
      </div>
      {bookingOpen && (
        <div className="booking-box">
          <label>
            Places
            <select value={seats} onChange={(e) => setSeats(Number(e.target.value))}>
              {Array.from({ length: Math.min(trip.seatsLeft, 8) }, (_, index) => index + 1).map((count) => (
                <option key={count} value={count}>{count}</option>
              ))}
            </select>
          </label>
          <label>
            Paiement
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'on_board' | 'card')}>
              <option value="on_board">Paiement à bord</option>
              <option value="card">Carte bancaire (paiement en ligne)</option>
            </select>
          </label>
          <button type="button" className="trip-btn book" disabled={booking} onClick={submitBooking}>
            {booking ? 'Veuillez patienter...' : paymentMethod === 'card' ? 'Payer par carte' : 'Confirmer'}
          </button>
          {message && <p className="booking-message">{message}</p>}
          {message.startsWith('Réservation confirmée') && (
            <Link to="/bookings" className="trip-btn track">Voir mes réservations</Link>
          )}
        </div>
      )}
    </article>
  );
}