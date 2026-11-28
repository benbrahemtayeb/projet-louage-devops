import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import jsPDF from 'jspdf';
import { FaCreditCard, FaDownload, FaFileInvoice, FaQrcode, FaTimes, FaLocationArrow, FaStar, FaFlag } from 'react-icons/fa';
import { api } from '../api';
import RequireRole from '../auth/RequireRole';
import Stars from '../components/Stars';
import { ReportForm, ReviewForm } from '../components/FeedbackForms';
import '../css/Panel.css';


type Booking = {
  id: number;
  seats: number;
  status: 'locked' | 'confirmed' | 'cancelled' | 'used' | 'no_show';
  paymentMethod: 'card' | 'on_board';
  paymentStatus: 'pending' | 'paid' | 'refunded';
  totalPrice: number;
  qrToken: string;
  createdAt: string;
  date: string;
  time: string;
  from: string;
  to: string;
  plate: string;
  tripId: number;
  tripStatus: 'waiting' | 'boarding' | 'departed' | 'arrived' | 'cancelled';
  canCancel: boolean; // computed by the backend (trip not started, 30 min rule)
  isPast: boolean; // computed by the backend (trip started / finished / cancelled)
  canReview: boolean; // computed by the backend (trip finished, not rated yet)
  myRating: number | null; // the rating this passenger already gave
  canReport: boolean; // computed by the backend (trip started, not reported yet)
  reported: boolean; // an incident report was already sent for this trip
  passengerFirstName: string;
  passengerLastName: string;
  passengerEmail: string | null;
  passengerPhone: string | null;
};

type Notice = { text: string; kind: 'ok' | 'err' };

function reference(booking: Booking): string {
  return `LOU-${String(booking.id).padStart(6, '0')}`;
}

function paymentLabel(booking: Booking): string {
  if (booking.paymentStatus === 'paid') return 'Payé par carte bancaire';
  if (booking.paymentStatus === 'refunded') return 'Remboursé';
  return booking.paymentMethod === 'card' ? 'Paiement par carte en attente' : 'À régler à bord';
}

function statusBadge(booking: Booking): { text: string; className: string } {
  switch (booking.status) {
    case 'locked':
      return { text: 'En attente de paiement', className: 'badge warn' };
    case 'confirmed':
      if (booking.tripStatus === 'departed') return { text: 'En route', className: 'badge warn' };
      return booking.isPast
        ? { text: 'Terminée', className: 'badge muted' }
        : { text: 'Confirmée', className: 'badge ok' };
    case 'used':
      // the ticket was scanned at boarding
      return booking.tripStatus === 'arrived'
        ? { text: 'Terminée', className: 'badge muted' }
        : { text: 'Embarqué', className: 'badge warn' };
    case 'no_show':
      return { text: 'Absent', className: 'badge muted' };
    default:
      return {
        text: booking.paymentStatus === 'refunded' ? 'Annulée · remboursée' : 'Annulée',
        className: 'badge err',
      };
  }
}

/** Receipt PDF (proof of the reservation and of the payment). */
function downloadReceipt(booking: Booking) {
  const pdf = new jsPDF();
  const passenger = `${booking.passengerFirstName} ${booking.passengerLastName}`;
  pdf.setTextColor(25, 55, 100);
  pdf.setFontSize(22);
  pdf.text('Louagi - Reçu de réservation', 20, 25);
  pdf.setDrawColor(210, 220, 235);
  pdf.line(20, 32, 190, 32);
  pdf.setTextColor(40, 40, 40);
  pdf.setFontSize(12);
  const rows: [string, string][] = [
    ['Référence', reference(booking)],
    ['Réservé le', booking.createdAt],
    ['Passager', passenger],
    ['Contact', booking.passengerEmail ?? booking.passengerPhone ?? '-'],
    ['Trajet', `${booking.from} -> ${booking.to}`],
    ['Date et heure', `${booking.date} à ${booking.time}`],
    ['Véhicule', booking.plate],
    ['Places', String(booking.seats)],
    ['Paiement', paymentLabel(booking)],
  ];
  let y = 48;
  rows.forEach(([label, value]) => {
    pdf.setTextColor(110, 110, 110);
    pdf.text(`${label} :`, 20, y);
    pdf.setTextColor(40, 40, 40);
    pdf.text(value, 70, y);
    y += 10;
  });
  pdf.setDrawColor(210, 220, 235);
  pdf.line(20, y, 190, y);
  pdf.setFontSize(15);
  pdf.setTextColor(25, 55, 100);
  pdf.text(`Total : ${booking.totalPrice} TND`, 20, y + 12);
  pdf.setFontSize(9);
  pdf.setTextColor(120, 120, 120);
  pdf.text('Merci d’avoir voyagé avec Louagi.', 20, y + 28);
  pdf.save(`recu-louagi-${reference(booking)}.pdf`);
}

function Ticket({ booking }: { booking: Booking }) {
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(booking.qrToken, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
    })
      .then(setQr)
      .catch(() => setError('Le QR code n’a pas pu être généré.'));
  }, [booking.qrToken]);

  async function downloadPdf() {
    setDownloading(true);
    try {
      const pdf = new jsPDF();
      const passenger = `${booking.passengerFirstName} ${booking.passengerLastName}`;
      pdf.setTextColor(25, 55, 100);
      pdf.setFontSize(22);
      pdf.text('Louagi - Billet de réservation', 20, 25);
      pdf.setDrawColor(210, 220, 235);
      pdf.line(20, 32, 190, 32);
      pdf.setTextColor(40, 40, 40);
      pdf.setFontSize(12);
      pdf.text(`Passager : ${passenger}`, 20, 48);
      pdf.text(`Contact : ${booking.passengerEmail ?? booking.passengerPhone ?? '-'}`, 20, 58);
      pdf.text(`Trajet : ${booking.from} -> ${booking.to}`, 20, 72);
      pdf.text(`Date et heure : ${booking.date} à ${booking.time}`, 20, 82);
      pdf.text(`Véhicule : ${booking.plate}`, 20, 92);
      pdf.text(`Places : ${booking.seats}`, 20, 102);
      pdf.text(`Montant : ${booking.totalPrice} TND`, 20, 112);
      pdf.text(`Paiement : ${paymentLabel(booking)}`, 20, 122);
      pdf.setFontSize(10);
      pdf.setTextColor(90, 90, 90);
      pdf.text('Présentez ce QR code à l’embarquement.', 20, 140);
      if (qr) pdf.addImage(qr, 'PNG', 20, 148, 55, 55);
      pdf.setFontSize(9);
      pdf.text(`Référence : ${booking.qrToken}`, 20, 216);
      pdf.save(`billet-louagi-${booking.id}.pdf`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="ticket">
      <div>
        <h3>Billet numérique</h3>
        <p className="panel-sub">Présentez ce QR code à l’embarquement.</p>
        {qr && <img className="ticket-qr" src={qr} alt={`QR code du billet ${booking.id}`} />}
        {error && <p className="msg err">{error}</p>}
      </div>
      {qr && (
        <button className="btn" type="button" disabled={downloading} onClick={downloadPdf}>
          <FaDownload /> {downloading ? 'Génération...' : 'Télécharger le billet PDF'}
        </button>
      )}
    </div>
  );
}

function BookingList() {
  const [params, setParams] = useSearchParams();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(() =>
    params.get('payment') === 'cancelled'
      ? {
          text: 'Paiement annulé. Vos places restent bloquées quelques minutes : payez maintenant ou annulez la réservation.',
          kind: 'err',
        }
      : null,
  );
  const [openTicket, setOpenTicket] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [openForm, setOpenForm] = useState<{ id: number; kind: 'review' | 'report' } | null>(null);

  const load = useCallback(async () => {
    setBookings(await api<Booking[]>('/trips/bookings/me'));
  }, []);

  useEffect(() => {
    async function loadBookings() {
      try {
        await load();
      } catch (error) {
        setNotice({ text: error instanceof Error ? error.message : 'Chargement impossible.', kind: 'err' });
      } finally {
        setLoading(false);
      }
    }
    void loadBookings();
  }, [load]);

  // back from the Stripe page without paying: the notice is already set, just clean the URL
  useEffect(() => {
    if (params.get('payment')) setParams({}, { replace: true });
  }, [params, setParams]);

  async function cancel(booking: Booking) {
    const paid = booking.paymentStatus === 'paid';
    const question = paid
      ? 'Annuler cette réservation ? Votre paiement par carte sera remboursé.'
      : 'Annuler cette réservation ?';
    if (!window.confirm(question)) return;
    setBusy(booking.id);
    setNotice(null);
    try {
      await api(`/trips/bookings/${booking.id}/cancel`, { method: 'PATCH' });
      await load();
      setOpenTicket(null);
      setNotice({
        text: paid
          ? 'Réservation annulée et remboursée. Les places sont de nouveau disponibles.'
          : 'Réservation annulée. Les places sont de nouveau disponibles.',
        kind: 'ok',
      });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Annulation impossible.', kind: 'err' });
      await load().catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  async function pay(booking: Booking) {
    setBusy(booking.id);
    setNotice(null);
    try {
      const { url } = await api<{ url: string }>('/payments/checkout', { body: { bookingId: booking.id } });
      window.location.assign(url);
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Paiement impossible.', kind: 'err' });
      await load().catch(() => undefined);
      setBusy(null);
    }
  }

  function feedbackDone(text: string) {
    setOpenForm(null);
    setNotice({ text, kind: 'ok' });
    void load().catch(() => undefined);
  }

  const upcoming = bookings.filter((b) => ['locked', 'confirmed'].includes(b.status) && !b.isPast);
  const history = bookings.filter((b) => !upcoming.includes(b));

  function renderCard(booking: Booking) {
    const badge = statusBadge(booking);
    const hasReceipt = booking.isPast && ['confirmed', 'used'].includes(booking.status);
    const ticketOpen = openTicket === booking.id;
    const formKind = openForm?.id === booking.id ? openForm.kind : null;
    return (
      <div className="card booking-history-card" key={booking.id}>
        <div>
          <h2>
            {booking.from} → {booking.to} <span className={badge.className}>{badge.text}</span>
          </h2>
          <p className="panel-sub">
            {booking.date} à {booking.time} · {booking.plate} · {reference(booking)}
          </p>
          <p>
            {booking.seats} place(s) · {booking.totalPrice} TND · {paymentLabel(booking)}
          </p>
          {booking.status === 'confirmed' && !booking.isPast && !booking.canCancel && (
            <p className="panel-sub">Annulation impossible moins de 30 minutes avant le départ.</p>
          )}
          {booking.myRating && (
            <p className="panel-sub">
              Votre note : <Stars value={booking.myRating} size={14} />
            </p>
          )}
          {booking.reported && (
            <p className="panel-sub">
              <FaFlag /> Problème signalé : suivez la réponse dans <Link to="/my-reports">Mes signalements</Link>.
            </p>
          )}
        </div>

        <div className="actions">
          {booking.status === 'locked' && (
            <button type="button" className="btn" disabled={busy === booking.id} onClick={() => pay(booking)}>
              <FaCreditCard /> Payer maintenant
            </button>
          )}
          {booking.status === 'confirmed' && !booking.isPast && (
            <button type="button" className="btn" onClick={() => setOpenTicket(ticketOpen ? null : booking.id)}>
              <FaQrcode /> {ticketOpen ? 'Masquer le billet' : 'Voir le billet'}
            </button>
          )}
          {['confirmed', 'used'].includes(booking.status) && ['waiting', 'boarding', 'departed'].includes(booking.tripStatus) && (
            <Link className="btn" to={`/tracking/${booking.tripId}`}>
              <FaLocationArrow /> {booking.tripStatus === 'departed' ? 'Suivre en direct' : 'Voir le louage'}
            </Link>
          )}
          {booking.canCancel && (
            <button type="button" className="btn danger" disabled={busy === booking.id} onClick={() => cancel(booking)}>
              <FaTimes /> {busy === booking.id ? 'Veuillez patienter...' : 'Annuler'}
            </button>
          )}
          {booking.canReview && (
            <button type="button" className="btn" onClick={() => setOpenForm(formKind === 'review' ? null : { id: booking.id, kind: 'review' })}>
              <FaStar /> Noter le trajet
            </button>
          )}
          {booking.canReport && (
            <button type="button" className="btn ghost" onClick={() => setOpenForm(formKind === 'report' ? null : { id: booking.id, kind: 'report' })}>
              <FaFlag /> Signaler un problème
            </button>
          )}
          {hasReceipt && (
            <button type="button" className="btn" onClick={() => downloadReceipt(booking)}>
              <FaFileInvoice /> Reçu
            </button>
          )}
        </div>
        {ticketOpen && <Ticket booking={booking} />}
        {formKind === 'review' && (
          <ReviewForm tripId={booking.tripId} onDone={feedbackDone} onCancel={() => setOpenForm(null)} />
        )}
        {formKind === 'report' && (
          <ReportForm tripId={booking.tripId} onDone={feedbackDone} onCancel={() => setOpenForm(null)} />
        )}
      </div>
    );
  }

  return (
    <div className="container panel-page">
      <h1>Mes réservations</h1>
      <p className="panel-sub">Retrouvez vos billets et l'état de vos trajets.</p>
      {notice && <p className={`msg ${notice.kind}`}>{notice.text}</p>}
      {loading ? (
        <div className="card">Chargement...</div>
      ) : bookings.length === 0 ? (
        <div className="card">Aucune réservation.</div>
      ) : (
        <>
          <h2 className="section-title">À venir</h2>
          {upcoming.length === 0 ? <div className="card">Aucune réservation à venir.</div> : upcoming.map(renderCard)}
          {history.length > 0 && (
            <>
              <h2 className="section-title">Historique</h2>
              {history.map(renderCard)}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function Bookings() {
  return (
    <RequireRole roles={['passenger']}>
      <BookingList />
    </RequireRole>
  );
}