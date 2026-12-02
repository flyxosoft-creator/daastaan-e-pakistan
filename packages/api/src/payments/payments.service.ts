import {
  Injectable,
  Optional,
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../common/audit.service';
import { CryptoService } from '../common/crypto.service';
import { ReferralsService } from '../referrals/referrals.service';
import {
  BookingStatus,
  PaymentGateway,
  PaymentStatus,
} from '@prisma/client';
import Stripe from 'stripe';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private stripe: Stripe | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly auditService: AuditService,
    private readonly cryptoService: CryptoService,
    @Optional() private readonly referralsService?: ReferralsService,
  ) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (secretKey) {
      this.stripe = new Stripe(secretKey, {
        apiVersion: '2025-02-24.acacia',
      });
      this.logger.log('[Stripe] Initialized Stripe SDK');
    } else {
      this.logger.warn('[Stripe] No STRIPE_SECRET_KEY configured; staging fallback active outside production');
    }
  }

  private get isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  /**
   * Generates a Stripe PaymentIntent for USD/GBP international checkouts.
   * Uses booking.chargedAmount directly (stored in minor units: cents / pence / paisa).
   */
  async createStripeIntent(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { package: true, customer: true, payment: true },
    });
    if (!booking) throw new BadRequestException('Booking not found');
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException(`Cannot create payment intent for ${booking.status} booking`);
    }
    if (booking.status === BookingStatus.CONFIRMED && booking.payment?.status === PaymentStatus.SUCCESS) {
      throw new BadRequestException('Booking has already been paid and confirmed');
    }

    const minorUnitAmount = Math.max(50, Math.round(booking.chargedAmount));

    if (this.stripe) {
      try {
        const paymentIntent = await this.stripe.paymentIntents.create({
          amount: minorUnitAmount,
          currency: (booking.currency || 'USD').toLowerCase(),
          metadata: {
            bookingId: booking.id,
            customerId: booking.customerId,
            packageId: booking.packageId,
          },
          automatic_payment_methods: { enabled: true },
          description: `Daastaan Tour Booking: ${booking.id}`,
        });

        await this.prisma.$transaction([
          this.prisma.booking.update({
            where: { id: booking.id },
            data: {
              paymentIntentId: paymentIntent.id,
              gateway: PaymentGateway.STRIPE,
            },
          }),
          this.prisma.payment.upsert({
            where: { bookingId: booking.id },
            update: {
              gateway: PaymentGateway.STRIPE,
              gatewayPaymentId: paymentIntent.id,
              amountPkr: booking.totalPkr,
              currency: booking.currency,
              chargedAmount: minorUnitAmount,
              status: PaymentStatus.PENDING,
            },
            create: {
              bookingId: booking.id,
              gateway: PaymentGateway.STRIPE,
              gatewayPaymentId: paymentIntent.id,
              amountPkr: booking.totalPkr,
              currency: booking.currency,
              chargedAmount: minorUnitAmount,
              status: PaymentStatus.PENDING,
              webhookEvents: [],
            },
          }),
        ]);

        return {
          clientSecret: paymentIntent.client_secret,
          paymentIntentId: paymentIntent.id,
          bookingId: booking.id,
          amount: minorUnitAmount,
          currency: booking.currency,
          publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
          isLive: true,
        };
      } catch (err: any) {
        this.logger.error(`[Stripe Error] Failed to create PaymentIntent: ${err.message}`);
        throw new BadRequestException(`Stripe error: ${err.message}`);
      }
    }

    if (this.isProduction) {
      throw new ServiceUnavailableException(
        'Stripe payment gateway is not configured in production',
      );
    }

    const stagingIntentId = `pi_staging_${booking.id}`;
    await this.prisma.$transaction([
      this.prisma.booking.update({
        where: { id: booking.id },
        data: {
          paymentIntentId: stagingIntentId,
          gateway: PaymentGateway.STRIPE,
        },
      }),
      this.prisma.payment.upsert({
        where: { bookingId: booking.id },
        update: {
          gateway: PaymentGateway.STRIPE,
          gatewayPaymentId: stagingIntentId,
          amountPkr: booking.totalPkr,
          currency: booking.currency,
          chargedAmount: minorUnitAmount,
          status: PaymentStatus.PENDING,
        },
        create: {
          bookingId: booking.id,
          gateway: PaymentGateway.STRIPE,
          gatewayPaymentId: stagingIntentId,
          amountPkr: booking.totalPkr,
          currency: booking.currency,
          chargedAmount: minorUnitAmount,
          status: PaymentStatus.PENDING,
          webhookEvents: [],
        },
      }),
    ]);

    return {
      clientSecret: `${stagingIntentId}_secret_staging`,
      paymentIntentId: stagingIntentId,
      bookingId: booking.id,
      amount: minorUnitAmount,
      currency: booking.currency,
      publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
      isLive: false,
      stagingMode: true,
    };
  }

  /**
   * Verifies Stripe Webhook HMAC signature when STRIPE_WEBHOOK_SECRET is configured (mandatory in production)
   * and idempotently confirms booking + payment + dispatches notifications.
   */
  async handleStripeWebhook(
    payload: any,
    signature?: string,
    rawBody?: Buffer | string,
  ) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    let event: any = payload;

    if (webhookSecret || this.isProduction) {
      if (!this.stripe || !webhookSecret) {
        throw new ServiceUnavailableException(
          'Stripe webhook verification secret is not configured',
        );
      }
      if (!signature) {
        throw new UnauthorizedException('Missing stripe-signature header');
      }
      const bodyBuffer =
        rawBody !== undefined
          ? rawBody
          : typeof payload === 'string'
            ? payload
            : JSON.stringify(payload);
      try {
        event = this.stripe.webhooks.constructEvent(
          bodyBuffer,
          signature,
          webhookSecret,
        );
      } catch (err: any) {
        this.logger.warn(`[Stripe Webhook] Invalid signature: ${err.message}`);
        throw new UnauthorizedException(`Invalid Stripe webhook signature: ${err.message}`);
      }
    }

    const eventType: string = event?.type || 'payment_intent.succeeded';
    const dataObject = event?.data?.object || {};
    const bookingId: string | undefined =
      dataObject?.metadata?.bookingId || event?.bookingId;
    const gatewayPaymentId: string =
      dataObject?.id ||
      dataObject?.payment_intent ||
      `pi_webhook_${bookingId || 'unknown'}`;

    this.logger.log(`[Stripe Webhook] Processing event ${eventType}`);

    if (!bookingId) {
      return { received: true, ignored: 'No bookingId in event metadata' };
    }

    if (eventType === 'payment_intent.payment_failed') {
      await this.markPaymentFailed(bookingId, gatewayPaymentId, event);
      return { received: true, status: 'FAILED', bookingId };
    }

    if (
      eventType !== 'payment_intent.succeeded' &&
      eventType !== 'checkout.session.completed'
    ) {
      return { received: true, eventType };
    }

    return this.confirmBookingFromWebhook({
      bookingId,
      gateway: PaymentGateway.STRIPE,
      gatewayPaymentId,
      rawEvent: event,
    });
  }

  /**
   * Initializes Safepay checkout for local PKR payments (JazzCash / Easypaisa / Local Cards).
   */
  async initSafepay(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { customer: true, package: true },
    });
    if (!booking) throw new BadRequestException('Booking not found');
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException(`Cannot initialize Safepay for ${booking.status} booking`);
    }

    const safepayKey = process.env.SAFEPAY_API_KEY;
    const safepayEnv = process.env.SAFEPAY_ENV === 'production' ? 'production' : 'sandbox';
    const baseApi =
      safepayEnv === 'production'
        ? 'https://api.getsafepay.com'
        : 'https://sandbox.api.getsafepay.com';
    const webAppUrl = process.env.WEB_APP_URL || 'http://localhost:3000';
    const majorPkr = Math.max(100, Math.round(booking.totalPkr / 100));

    if (safepayKey) {
      const response = await fetch(`${baseApi}/order/v1/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client: safepayKey,
          amount: majorPkr,
          currency: 'PKR',
          environment: safepayEnv,
        }),
      });

      const json: any = await response.json().catch(() => ({}));
      const trackerToken: string | undefined = json?.data?.token;
      if (!response.ok || !trackerToken) {
        this.logger.error(`[Safepay] Order init failed (${response.status})`);
        throw new BadRequestException('Failed to initialize Safepay payment session');
      }

      await this.prisma.$transaction([
        this.prisma.booking.update({
          where: { id: booking.id },
          data: {
            gateway: PaymentGateway.SAFEPAY,
            paymentIntentId: trackerToken,
          },
        }),
        this.prisma.payment.upsert({
          where: { bookingId: booking.id },
          update: {
            gateway: PaymentGateway.SAFEPAY,
            gatewayPaymentId: trackerToken,
            amountPkr: booking.totalPkr,
            currency: booking.currency,
            chargedAmount: booking.totalPkr,
            status: PaymentStatus.PENDING,
          },
          create: {
            bookingId: booking.id,
            gateway: PaymentGateway.SAFEPAY,
            gatewayPaymentId: trackerToken,
            amountPkr: booking.totalPkr,
            currency: booking.currency,
            chargedAmount: booking.totalPkr,
            status: PaymentStatus.PENDING,
            webhookEvents: [],
          },
        }),
      ]);

      const checkoutBase =
        safepayEnv === 'production'
          ? 'https://getsafepay.com/checkout/pay'
          : 'https://sandbox.api.getsafepay.com/checkout/pay';
      const redirectUrl = encodeURIComponent(`${webAppUrl}/booking/${booking.id}/success`);
      const cancelUrl = encodeURIComponent(`${webAppUrl}/my-bookings`);

      return {
        checkoutUrl: `${checkoutBase}?tracker=${encodeURIComponent(trackerToken)}&order_id=${encodeURIComponent(booking.id)}&source=custom&redirect_url=${redirectUrl}&cancel_url=${cancelUrl}`,
        tracker: trackerToken,
        bookingId: booking.id,
        isLive: safepayEnv === 'production',
      };
    }

    if (this.isProduction) {
      throw new ServiceUnavailableException(
        'Safepay gateway API key is not configured in production',
      );
    }

    const stagingTracker = `track_staging_${booking.id}`;
    await this.prisma.$transaction([
      this.prisma.booking.update({
        where: { id: booking.id },
        data: {
          gateway: PaymentGateway.SAFEPAY,
          paymentIntentId: stagingTracker,
        },
      }),
      this.prisma.payment.upsert({
        where: { bookingId: booking.id },
        update: {
          gateway: PaymentGateway.SAFEPAY,
          gatewayPaymentId: stagingTracker,
          amountPkr: booking.totalPkr,
          currency: booking.currency,
          chargedAmount: booking.totalPkr,
          status: PaymentStatus.PENDING,
        },
        create: {
          bookingId: booking.id,
          gateway: PaymentGateway.SAFEPAY,
          gatewayPaymentId: stagingTracker,
          amountPkr: booking.totalPkr,
          currency: booking.currency,
          chargedAmount: booking.totalPkr,
          status: PaymentStatus.PENDING,
          webhookEvents: [],
        },
      }),
    ]);

    return {
      checkoutUrl: `${webAppUrl}/booking/${booking.id}/success?staging_safepay=${encodeURIComponent(stagingTracker)}`,
      tracker: stagingTracker,
      bookingId: booking.id,
      isLive: false,
      stagingMode: true,
    };
  }

  /**
   * Verifies Safepay HMAC-SHA256 webhook signature (when SAFEPAY_WEBHOOK_SECRET is configured)
   * and idempotently confirms the booking.
   */
  async handleSafepayWebhook(
    payload: any,
    signature?: string,
    rawBody?: Buffer | string,
  ) {
    const webhookSecret = process.env.SAFEPAY_WEBHOOK_SECRET;
    if (webhookSecret || this.isProduction) {
      if (!webhookSecret) {
        throw new ServiceUnavailableException(
          'Safepay webhook secret is not configured',
        );
      }
      if (!signature) {
        throw new UnauthorizedException('Missing x-sfpy-signature header');
      }
      const message =
        rawBody !== undefined
          ? Buffer.isBuffer(rawBody)
            ? rawBody.toString('utf8')
            : rawBody
          : typeof payload === 'string'
            ? payload
            : JSON.stringify(payload);
      const expected = crypto
        .createHmac('sha256', webhookSecret)
        .update(message)
        .digest('hex');

      const sigBuf = Buffer.from(signature.trim());
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        throw new UnauthorizedException('Invalid Safepay webhook signature');
      }
    }

    const tracker: string | undefined =
      payload?.data?.tracker || payload?.tracker;
    let bookingId: string | undefined =
      payload?.data?.metadata?.order_id ||
      payload?.data?.metadata?.bookingId ||
      payload?.order_id ||
      payload?.bookingId;

    if (!bookingId && tracker) {
      const payment = await this.prisma.payment.findFirst({
        where: { gatewayPaymentId: tracker },
        select: { bookingId: true },
      });
      bookingId = payment?.bookingId;
    }

    if (!bookingId) {
      return { received: true, ignored: 'Unable to match booking for Safepay webhook' };
    }

    const state = (payload?.data?.state || payload?.state || 'PAID').toString().toUpperCase();
    if (state === 'FAILED' || state === 'CANCELLED') {
      await this.markPaymentFailed(bookingId, tracker || `sf_${bookingId}`, payload);
      return { received: true, status: 'FAILED', bookingId };
    }

    return this.confirmBookingFromWebhook({
      bookingId,
      gateway: PaymentGateway.SAFEPAY,
      gatewayPaymentId: tracker || `sf_${bookingId}`,
      rawEvent: payload,
    });
  }

  private async markPaymentFailed(
    bookingId: string,
    gatewayPaymentId: string,
    rawEvent: any,
  ) {
    const existing = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!existing) return;

    await this.prisma.payment.upsert({
      where: { bookingId },
      update: {
        status: PaymentStatus.FAILED,
        gatewayPaymentId,
        webhookEvents: { push: rawEvent },
      },
      create: {
        bookingId,
        gateway: existing.gateway,
        gatewayPaymentId,
        amountPkr: existing.totalPkr,
        currency: existing.currency,
        chargedAmount: existing.chargedAmount,
        status: PaymentStatus.FAILED,
        webhookEvents: [rawEvent],
      },
    });
  }

  private async confirmBookingFromWebhook(params: {
    bookingId: string;
    gateway: PaymentGateway;
    gatewayPaymentId: string;
    rawEvent: any;
  }) {
    const existing = await this.prisma.booking.findUnique({
      where: { id: params.bookingId },
      include: { payment: true },
    });
    if (!existing) {
      throw new NotFoundException(`Booking '${params.bookingId}' not found`);
    }

    const alreadyConfirmed =
      existing.status === BookingStatus.CONFIRMED &&
      existing.payment?.status === PaymentStatus.SUCCESS;

    if (alreadyConfirmed) {
      return {
        received: true,
        idempotent: true,
        status: BookingStatus.CONFIRMED,
        bookingId: existing.id,
      };
    }

    const booking = await this.prisma.$transaction(async (tx) => {
      const updatedBooking = await tx.booking.update({
        where: { id: existing.id },
        data: {
          status: BookingStatus.CONFIRMED,
          gateway: params.gateway,
          paymentIntentId: params.gatewayPaymentId,
        },
        include: {
          package: { include: { city: { select: { name: true } } } },
          customer: true,
          guide: true,
        },
      });

      await tx.package.update({
        where: { id: updatedBooking.packageId },
        data: { bookingCount: { increment: 1 } },
      });

      await tx.payment.upsert({
        where: { bookingId: existing.id },
        update: {
          gateway: params.gateway,
          gatewayPaymentId: params.gatewayPaymentId,
          status: PaymentStatus.SUCCESS,
          amountPkr: existing.totalPkr,
          currency: existing.currency,
          chargedAmount: existing.chargedAmount,
          webhookEvents: { push: params.rawEvent },
        },
        create: {
          bookingId: existing.id,
          gateway: params.gateway,
          gatewayPaymentId: params.gatewayPaymentId,
          status: PaymentStatus.SUCCESS,
          amountPkr: existing.totalPkr,
          currency: existing.currency,
          chargedAmount: existing.chargedAmount,
          webhookEvents: [params.rawEvent],
        },
      });

      return updatedBooking;
    });

    await this.auditService.log({
      actorType: 'SYSTEM',
      action: 'PAYMENT_CONFIRMED',
      entityType: 'Booking',
      entityId: booking.id,
      metadata: {
        gateway: params.gateway,
        gatewayPaymentId: params.gatewayPaymentId,
        chargedAmount: booking.chargedAmount,
        currency: booking.currency,
      },
    });

    if (this.referralsService) {
      await this.referralsService
        .completeReferralForBooking(booking.customerId)
        .catch(() => {});
    }

    const conciergeEmail =
      process.env.CONCIERGE_EMAIL || 'operations@daastaanpakistan.com';

    let emergencyContactName = 'Nominated Contact';
    let emergencyContactPhone = 'Not provided';
    if (booking.customer?.emergencyContactEnc) {
      try {
        const decrypted = JSON.parse(
          this.cryptoService.decrypt(booking.customer.emergencyContactEnc),
        );
        if (decrypted?.name) emergencyContactName = decrypted.name;
        if (decrypted?.phone) emergencyContactPhone = decrypted.phone;
      } catch {
        // Non-fatal if encrypted contact payload cannot be parsed
      }
    }

    await this.notifications.sendCustomerBookingConfirmation({
      bookingId: booking.id,
      customerName: booking.customer?.name || 'Valued Traveller',
      customerEmail: booking.customer?.email || conciergeEmail,
      tourName: booking.package?.title || 'Cultural Experience',
      city: booking.package?.city?.name || 'Pakistan',
      startDate: booking.startDate.toISOString().split('T')[0],
      endDate: booking.endDate.toISOString().split('T')[0],
      partySize: booking.partySize,
      totalAmountFormatted: `${booking.currency} ${(booking.chargedAmount / 100).toFixed(2)}`,
      guideName: booking.guide?.name || 'Certified Local Storyteller',
      emergencyContactName,
      emergencyContactPhone,
    });

    if (booking.guide) {
      await this.notifications.sendGuideDispatchNotification({
        guideEmail: conciergeEmail,
        guideName: booking.guide.name,
        bookingId: booking.id,
        tourName: booking.package?.title || 'Heritage Experience',
        customerName: booking.customer?.name || 'Traveller',
        partySize: booking.partySize,
        pickupLocation: booking.pickupLocation || 'Rendezvous Point',
        specialRequests: booking.specialRequests || undefined,
        tourDate: booking.startDate.toISOString().split('T')[0],
      });

      if (booking.guide.whatsappNumber) {
        await this.notifications.sendSms(
          booking.guide.whatsappNumber,
          `[Daastaan Ops] New confirmed booking #${booking.id}: ${booking.package?.title} on ${booking.startDate.toISOString().split('T')[0]} (${booking.partySize} guests).`,
        );
      }
    }

    return {
      received: true,
      status: BookingStatus.CONFIRMED,
      bookingId: booking.id,
      gateway: params.gateway,
    };
  }

  // ─── Admin Reconciliation & Refunds ───────────────────────────────────────

  async findAllAdmin(filters: {
    status?: PaymentStatus;
    gateway?: PaymentGateway;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 25));
    const where: any = {};

    if (filters.status) where.status = filters.status;
    if (filters.gateway) where.gateway = filters.gateway;
    if (filters.search) {
      const q = filters.search.trim();
      where.OR = [
        { bookingId: { contains: q, mode: 'insensitive' } },
        { gatewayPaymentId: { contains: q, mode: 'insensitive' } },
        { booking: { customer: { name: { contains: q, mode: 'insensitive' } } } },
        { booking: { customer: { email: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    const [items, total, succeededAgg, refundedCount] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          booking: {
            select: {
              id: true,
              status: true,
              startDate: true,
              customer: { select: { id: true, name: true, email: true } },
              package: { select: { id: true, title: true } },
            },
          },
        },
      }),
      this.prisma.payment.count({ where }),
      this.prisma.payment.aggregate({
        where: { status: PaymentStatus.SUCCESS },
        _sum: { amountPkr: true },
        _count: { id: true },
      }),
      this.prisma.payment.count({
        where: {
          status: PaymentStatus.REFUNDED,
        },
      }),
    ]);

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      summary: {
        totalSucceededPkr: succeededAgg._sum.amountPkr || 0,
        succeededCount: succeededAgg._count.id || 0,
        refundedCount,
      },
    };
  }

  async refundAdmin(
    paymentId: string,
    amountMinorUnits?: number,
    reason?: string,
    adminId?: string,
  ) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { booking: true },
    });
    if (!payment) throw new NotFoundException('Payment record not found');
    if (payment.status !== PaymentStatus.SUCCESS) {
      throw new BadRequestException(
        `Only SUCCESS payments can be refunded (current: ${payment.status})`,
      );
    }

    const refundAmount =
      amountMinorUnits !== undefined
        ? Math.round(amountMinorUnits)
        : payment.chargedAmount;
    if (refundAmount <= 0 || refundAmount > payment.chargedAmount) {
      throw new BadRequestException('Invalid refund amount');
    }

    const isFull = refundAmount === payment.chargedAmount;
    let gatewayRefundId: string | undefined;

    if (
      payment.gateway === PaymentGateway.STRIPE &&
      !payment.gatewayPaymentId.startsWith('pi_staging_')
    ) {
      if (!this.stripe) {
        if (this.isProduction) {
          throw new ServiceUnavailableException('Stripe SDK unavailable for live refund');
        }
      } else {
        const refund = await this.stripe.refunds.create({
          payment_intent: payment.gatewayPaymentId,
          amount: refundAmount,
          reason: 'requested_by_customer',
          metadata: { bookingId: payment.bookingId, adminReason: reason || '' },
        });
        gatewayRefundId = refund.id;
      }
    }

    const nextStatus = PaymentStatus.REFUNDED;

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: nextStatus,
          refundedAt: new Date(),
          refundAmount,
        },
      });

      if (isFull) {
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { status: BookingStatus.CANCELLED },
        });
      }

      return updatedPayment;
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: isFull ? 'PAYMENT_REFUNDED' : 'PAYMENT_PARTIALLY_REFUNDED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: {
        bookingId: payment.bookingId,
        refundAmount,
        gatewayRefundId: gatewayRefundId || null,
        reason: reason || null,
      },
    });

    return updated;
  }
}
