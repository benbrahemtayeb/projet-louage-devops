import {
    BadRequestException,
    Body,
    Controller,
    Headers,
    HttpCode,
    Post,
    Req,
    UseGuards,
  } from '@nestjs/common';
  import type { RawBodyRequest } from '@nestjs/common';
  import { ConfigService } from '@nestjs/config';
  import { IsInt, IsPositive, IsString, MinLength } from 'class-validator';
  import type { Request } from 'express';
  import type Stripe from 'stripe';
  import { CurrentUser } from '../auth/current-user.decorator';
  import { JwtAuthGuard } from '../auth/jwt-auth.guard';
  import { Roles } from '../auth/roles.decorator';
  import { RolesGuard } from '../auth/roles.guard';
  import type { AuthUser } from '../common/auth-user';
  import { PaymentsService } from './payments.service';
  import { StripeService } from './stripe.service';
  
  class CheckoutDto {
    @IsInt() @IsPositive() bookingId: number;
  }
  
  class ConfirmDto {
    @IsString() @MinLength(10) sessionId: string;
  }
  
  @Controller('payments')
  export class PaymentsController {
    constructor(
      private payments: PaymentsService,
      private stripe: StripeService,
      private config: ConfigService,
    ) {}
  
    @Post('checkout')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('passenger')
    checkout(@CurrentUser() user: AuthUser, @Body() dto: CheckoutDto) {
      return this.payments.createCheckout(user, dto.bookingId);
    }
  
    @Post('confirm')
    @HttpCode(200)
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('passenger')
    confirm(@CurrentUser() user: AuthUser, @Body() dto: ConfirmDto) {
      return this.payments.confirmSession(user, dto.sessionId);
    }
  
    /** Optional safety net: Stripe calls this even if the passenger closes the tab after paying. */
    @Post('webhook')
    @HttpCode(200)
    async webhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature?: string) {
      const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
      if (!secret || secret.includes('replace_me') || !signature || !req.rawBody) {
        throw new BadRequestException('Webhook non configuré.');
      }
      let event: Stripe.Event;
      try {
        event = this.stripe.client.webhooks.constructEvent(req.rawBody, signature, secret);
      } catch {
        throw new BadRequestException('Signature Stripe invalide.');
      }
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        if (session.payment_status === 'paid') await this.payments.finalizeSession(session);
      }
      return { received: true };
    }
  }