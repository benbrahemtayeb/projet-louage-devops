import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  import { InjectDataSource } from '@nestjs/typeorm';
  import { DataSource } from 'typeorm';
  import type Stripe from 'stripe';
  import type { AuthUser } from '../common/auth-user';
  import { StripeService } from './stripe.service';
  
  @Injectable()
  export class PaymentsService {
    constructor(
      @InjectDataSource() private db: DataSource,
      private stripe: StripeService,
    ) {}
  
    /** Creates a Stripe Checkout page for a locked card booking and returns its URL. */
    async createCheckout(user: AuthUser, bookingId: number) {
      await this.db.query(
        `UPDATE bookings SET status = 'cancelled' WHERE status = 'locked' AND lock_expires_at <= NOW()`,
      );
      const [b] = await this.db.query(
        `SELECT b.id, b.seats, b.status, b.payment_method AS "paymentMethod", b.total_price::float AS total,
                os.city AS "from", ds.city AS "to",
                to_char(t.scheduled_departure, 'DD/MM/YYYY HH24:MI') AS "when"
         FROM bookings b
         JOIN trips t ON t.id = b.trip_id
         JOIN routes r ON r.id = t.route_id
         JOIN stations os ON os.id = r.origin_station_id
         JOIN stations ds ON ds.id = r.destination_station_id
         WHERE b.id = $1 AND b.passenger_id = $2`,
        [bookingId, user.id],
      );
      if (!b) throw new NotFoundException('Réservation introuvable.');
      if (b.paymentMethod !== 'card') throw new BadRequestException('Cette réservation se paie à bord.');
      if (b.status === 'confirmed') throw new BadRequestException('Cette réservation est déjà payée.');
      if (b.status !== 'locked') {
        throw new BadRequestException('Le délai de paiement a expiré. Refaites la réservation.');
      }
  
      const stripe = this.stripe.client;
      const front = this.stripe.frontendUrl;
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        client_reference_id: String(b.id),
        customer_email: user.email ?? undefined,
        metadata: { bookingId: String(b.id), userId: String(user.id) },
        payment_intent_data: { metadata: { bookingId: String(b.id), userId: String(user.id) } },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: this.stripe.currency,
              unit_amount: this.stripe.toStripeAmount(b.total),
              product_data: {
                name: `Louagi : ${b.from} → ${b.to}`,
                description: `${b.seats} place(s) · départ ${b.when} · ${b.total} TND`,
              },
            },
          },
        ],
        success_url: `${front}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${front}/bookings?payment=cancelled`,
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // Stripe minimum is 30 minutes
      });
  
      await this.db.query(
        `UPDATE payments SET stripe_session_id = $1 WHERE booking_id = $2 AND status = 'pending'`,
        [session.id, b.id],
      );
      return { url: session.url };
    }
  
    /** Called by the success page: asks Stripe if the session was really paid. */
    async confirmSession(user: AuthUser, sessionId: string) {
      let session: Stripe.Checkout.Session;
      try {
        session = await this.stripe.client.checkout.sessions.retrieve(sessionId);
      } catch {
        throw new NotFoundException('Session de paiement introuvable.');
      }
      if (session.metadata?.userId !== String(user.id)) {
        throw new ForbiddenException('Cette session de paiement ne vous appartient pas.');
      }
      if (session.payment_status !== 'paid') {
        throw new BadRequestException('Le paiement n’a pas été finalisé.');
      }
      return this.finalizeSession(session);
    }
  
    /** Marks the booking as paid. Safe to call several times (success page + webhook). */
    async finalizeSession(session: Stripe.Checkout.Session) {
      const bookingId = Number(session.metadata?.bookingId);
      if (!bookingId) throw new BadRequestException('Session sans réservation.');
      const intentId =
        typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
  
      const outcome = await this.db.transaction(async (tx) => {
        const [b] = await tx.query(
          `SELECT id, trip_id AS "tripId", seats, status, payment_status AS "paymentStatus"
           FROM bookings WHERE id = $1 FOR UPDATE`,
          [bookingId],
        );
        if (!b) throw new NotFoundException('Réservation introuvable.');
        if (b.paymentStatus === 'paid' || b.paymentStatus === 'refunded') {
          return { kind: 'already' as const, bookingId, status: b.status as string };
        }
  
        if (b.status === 'cancelled') {
          // The lock expired (or the passenger cancelled) before the payment arrived:
          // take the seats back if they are still free, otherwise refund.
          const [trip] = await tx.query(
            `SELECT id, status, scheduled_departure <= NOW() AS started, seats_total AS "seatsTotal"
             FROM trips WHERE id = $1 FOR UPDATE`,
            [b.tripId],
          );
          const [{ used }] = await tx.query(
            `SELECT COALESCE(SUM(seats), 0)::int AS used FROM bookings
             WHERE trip_id = $1 AND id <> $2
               AND (status IN ('confirmed', 'used') OR (status = 'locked' AND lock_expires_at > NOW()))`,
            [b.tripId, b.id],
          );
          const open =
            trip &&
            ['waiting', 'boarding'].includes(trip.status) &&
            !(trip.status === 'waiting' && trip.started) &&
            trip.seatsTotal - used >= b.seats;
          if (!open) return { kind: 'refund' as const, bookingId };
        }
  
        await tx.query(
          `UPDATE bookings SET status = 'confirmed', payment_status = 'paid', lock_expires_at = NULL WHERE id = $1`,
          [b.id],
        );
        await tx.query(
          `UPDATE payments SET status = 'succeeded', stripe_session_id = $2, stripe_payment_intent_id = $3
           WHERE booking_id = $1 AND status = 'pending'`,
          [b.id, session.id, intentId],
        );
        return { kind: 'paid' as const, bookingId, status: 'confirmed' };
      });
  
      if (outcome.kind === 'refund') {
        await this.stripe.refund(intentId);
        await this.db.query(`UPDATE bookings SET payment_status = 'refunded' WHERE id = $1`, [bookingId]);
        await this.db.query(
          `UPDATE payments SET status = 'refunded', stripe_session_id = $2, stripe_payment_intent_id = $3
           WHERE booking_id = $1 AND status = 'pending'`,
          [bookingId, session.id, intentId],
        );
        throw new ConflictException(
          'Le délai de réservation a expiré et la place n’est plus disponible. Votre paiement a été remboursé.',
        );
      }
      return { bookingId: outcome.bookingId, status: outcome.status };
    }
  }