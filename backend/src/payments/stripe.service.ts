import { BadGatewayException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

/** Thin wrapper around the Stripe SDK (test mode keys work out of the box). */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private stripe: Stripe | null = null;

  constructor(private config: ConfigService) {}

  get frontendUrl(): string {
    return (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:5173').replace(/\/$/, '');
  }

  /** Currency sent to Stripe (default EUR: it works on every Stripe account). */
  get currency(): string {
    return (this.config.get<string>('STRIPE_CURRENCY') ?? 'eur').toLowerCase();
  }

  /** How many TND are worth 1 unit of the Stripe currency (1 EUR is about 3.4 TND). */
  get tndRate(): number {
    const rate = Number(this.config.get<string>('STRIPE_TND_RATE') ?? 3.4);
    return rate > 0 ? rate : 3.4;
  }

  get client(): Stripe {
    if (this.stripe) return this.stripe;
    const key = this.config.get<string>('STRIPE_SECRET_KEY');
    if (!key || !key.startsWith('sk_') || key.includes('replace_me')) {
      throw new ServiceUnavailableException(
        'Le paiement par carte n’est pas configuré (STRIPE_SECRET_KEY manquante dans back/.env).',
      );
    }
    this.stripe = new Stripe(key);
    return this.stripe;
  }

  /** Converts a price in TND into the smallest unit of the Stripe currency. */
  toStripeAmount(amountTnd: number): number {
    const currency = this.currency;
    if (currency === 'tnd') {
      // TND has 3 decimals and Stripe wants the last digit to be 0
      return Math.round((amountTnd * 1000) / 10) * 10;
    }
    return Math.max(50, Math.round((amountTnd / this.tndRate) * 100));
  }

  async refund(paymentIntentId: string | null): Promise<void> {
    // demo rows from seed.sql have fake ids: nothing to refund on Stripe
    if (!paymentIntentId || paymentIntentId.startsWith('pi_demo')) return;
    try {
      await this.client.refunds.create({ payment_intent: paymentIntentId });
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'charge_already_refunded') return;
      this.logger.error(`Refund failed for ${paymentIntentId}: ${(err as Error).message}`);
      throw new BadGatewayException('Le remboursement Stripe a échoué. Réessayez dans un instant.');
    }
  }
}