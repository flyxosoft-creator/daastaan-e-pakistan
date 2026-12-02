import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Resend } from 'resend';
import twilio from 'twilio';
import { generateReceiptPdfBuffer } from '../common/receipt-pdf';

export interface BookingEmailPayload {
  bookingId: string;
  customerName: string;
  customerEmail: string;
  tourName: string;
  city: string;
  startDate: string;
  endDate: string;
  partySize: number;
  totalAmountFormatted: string;
  guideName: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface GuideDispatchPayload {
  guideEmail: string;
  guideName: string;
  bookingId: string;
  tourName: string;
  customerName: string;
  partySize: number;
  pickupLocation: string;
  specialRequests?: string;
  tourDate: string;
  guidePortalUrl?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async sendEmail(
    to: string,
    subject: string,
    htmlContent: string,
    attachments?: Array<{ filename: string; content: Buffer }>,
  ) {
    const apiKey = process.env.RESEND_API_KEY;
    const fromAddress =
      process.env.EMAIL_FROM || 'Daastaan-e-Pakistan <bookings@daastaanpakistan.com>';

    if (!apiKey) {
      this.logger.warn(
        `[Email Staging - NO RESEND_API_KEY] Would send "${subject}" to ${to}`,
      );
      return { success: false, queued: false, to, subject, reason: 'RESEND_API_KEY missing' };
    }

    const resend = new Resend(apiKey);
    const result = await resend.emails.send({
      from: fromAddress,
      to,
      subject,
      html: htmlContent,
      ...(attachments?.length ? { attachments } : {}),
    });

    if ((result as any)?.error) {
      this.logger.error(`[Resend Error] ${(result as any).error?.message}`);
      throw new Error((result as any).error?.message || 'Failed to dispatch email');
    }

    this.logger.log(`[Email Sent] "${subject}" → ${to}`);
    return { success: true, id: (result as any)?.data?.id, to, subject };
  }

  async sendSms(to: string, message: string) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromPhone = process.env.TWILIO_PHONE_NUMBER;

    if (!sid || !authToken || !fromPhone) {
      this.logger.warn(
        `[SMS Staging - NO TWILIO CREDENTIALS] Would send SMS to ${to}`,
      );
      return { success: false, to, message, reason: 'Twilio credentials missing' };
    }

    const client = twilio(sid, authToken);
    const sent = await client.messages.create({
      body: message,
      from: fromPhone,
      to,
    });
    this.logger.log(`[SMS Sent] ${sent.sid} → ${to}`);
    return { success: true, sid: sent.sid, to };
  }

  /**
   * Dispatches branded luxury confirmation email to the traveller
   */
  async sendCustomerBookingConfirmation(payload: BookingEmailPayload) {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #FAF6ED; margin: 0; padding: 20px; color: #123C2D; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #B99550; overflow: hidden; }
          .header { background: #123C2D; color: #FAF6ED; padding: 32px 24px; text-align: center; }
          .header h1 { margin: 0; font-family: Georgia, serif; font-size: 28px; }
          .content { padding: 32px 24px; }
          .badge { display: inline-block; background: #E5B558; color: #123C2D; padding: 4px 12px; border-radius: 20px; font-weight: bold; font-size: 11px; }
          .details-card { background: #FAF6ED; border-radius: 12px; padding: 20px; margin: 24px 0; border: 1px solid #E8DFD0; }
          .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 13px; }
          .label { color: #666; font-weight: bold; }
          .value { color: #123C2D; font-weight: bold; }
          .footer { background: #F3ECE0; padding: 20px; text-align: center; font-size: 11px; color: #777; border-top: 1px solid #E8DFD0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <span class="badge">RESERVATION CONFIRMED</span>
            <h1>Daastaan-e-Pakistan</h1>
            <p style="margin: 8px 0 0 0; font-size: 13px; color: #E5B558;">Booking #${payload.bookingId}</p>
          </div>
          <div class="content">
            <h2 style="font-family: Georgia, serif; color: #123C2D; margin-top: 0;">Shukriya, ${payload.customerName}!</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #444;">
              Your upcoming journey in <strong>${payload.city}</strong> is confirmed. Your certified local storyteller, <strong>${payload.guideName}</strong>, is preparing a memorable experience.
            </p>

            <div class="details-card">
              <div class="row"><span class="label">Experience:</span><span class="value">${payload.tourName}</span></div>
              <div class="row"><span class="label">Schedule:</span><span class="value">${payload.startDate} ${payload.endDate !== payload.startDate ? '→ ' + payload.endDate : ''}</span></div>
              <div class="row"><span class="label">Party Size:</span><span class="value">${payload.partySize} Guests</span></div>
              <div class="row"><span class="label">Total Paid:</span><span class="value">${payload.totalAmountFormatted}</span></div>
              <div class="row"><span class="label">Safety Tracking:</span><span class="value" style="color: #047857;">ACTIVE (${payload.emergencyContactName})</span></div>
            </div>

            <p style="font-size: 12px; color: #666; line-height: 1.5;">
              <strong>Universal Safety:</strong> A live GPS tracking link will be sent to your emergency contact (${payload.emergencyContactPhone}) when your tour departs.
            </p>
          </div>
          <div class="footer">
            <p>Daastaan-e-Pakistan • Department of Tourist Services Lic. #DTS-PAK-2026</p>
            <p>Questions? Contact us at info@daastaanpakistan.com</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const receiptPdf = generateReceiptPdfBuffer({
      bookingId: payload.bookingId,
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      tourTitle: payload.tourName,
      city: payload.city,
      startDate: payload.startDate,
      endDate: payload.endDate,
      partySize: payload.partySize,
      guideName: payload.guideName,
      totalAmountFormatted: payload.totalAmountFormatted,
      gateway: 'VERIFIED',
      status: 'CONFIRMED',
    });

    return this.sendEmail(
      payload.customerEmail,
      `Booking Confirmed: ${payload.tourName} (Daastaan #${payload.bookingId})`,
      html,
      [
        {
          filename: `Daastaan-Receipt-${payload.bookingId}.pdf`,
          content: receiptPdf,
        },
      ],
    );
  }

  /**
   * Dispatches operational guide briefing
   */
  async sendGuideDispatchNotification(payload: GuideDispatchPayload) {
    const html = `
      <div style="font-family: sans-serif; padding: 20px; color: #123C2D;">
        <h2>Daastaan Operations: New Tour Assignment #${payload.bookingId}</h2>
        <p>Salaam <strong>${payload.guideName}</strong>,</p>
        <p>You have been assigned to lead <strong>${payload.tourName}</strong> on <strong>${payload.tourDate}</strong>.</p>
        <ul>
          <li><strong>Guest:</strong> ${payload.customerName} (${payload.partySize} People)</li>
          <li><strong>Pickup Location:</strong> ${payload.pickupLocation || 'Delhi Gate Rendezvous'}</li>
          ${payload.specialRequests ? `<li><strong>Notes:</strong> ${payload.specialRequests}</li>` : ''}
        </ul>
        <p>Please complete your 3 mandatory check-ins (<strong>Trip Start</strong>, <strong>Pickup Done</strong>, and <strong>Trip Complete</strong>) in the Guide PWA:</p>
        ${
          payload.guidePortalUrl
            ? `<p><a href="${payload.guidePortalUrl}" style="display:inline-block;padding:10px 18px;background:#123C2D;color:#FAF6ED;border-radius:8px;text-decoration:none;font-weight:bold;">Open Guide Check-In PWA</a></p>`
            : ''
        }
      </div>
    `;

    return this.sendEmail(
      payload.guideEmail,
      `[Guide Assignment] ${payload.tourName} — ${payload.tourDate}`,
      html,
    );
  }

  /**
   * Dispatches welcome email after social or email signup
   */
  async sendWelcomeEmail(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const html = `
      <div style="font-family: Georgia, serif; background: #FAF6ED; padding: 28px; color: #123C2D;">
        <h1>Khush Amdeed to Daastaan-e-Pakistan, ${user.name}</h1>
        <p style="font-family: sans-serif; font-size: 14px; color: #333;">
          Your Heritage Patron profile is ready. Share your personal code <strong>${user.referralCode}</strong> with fellow travellers.
        </p>
      </div>
    `;
    return this.sendEmail(user.email, 'Welcome to Daastaan-e-Pakistan', html);
  }

  /**
   * Dispatches account email verification link
   */
  async sendVerificationEmail(userId: string, token: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const verifyUrl = `${frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const html = `
      <div style="font-family: sans-serif; padding: 24px; color: #123C2D;">
        <h2>Verify your Daastaan-e-Pakistan email</h2>
        <p>Hello ${user.name}, please verify your email address by visiting the link below:</p>
        <p><a href="${verifyUrl}">${verifyUrl}</a></p>
      </div>
    `;
    return this.sendEmail(user.email, 'Verify your email — Daastaan-e-Pakistan', html);
  }

  /**
   * Dispatches password reset link
   */
  async sendPasswordResetEmail(userId: string, token: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const resetUrl = `${frontendUrl}/forgot-password?token=${encodeURIComponent(token)}`;
    const html = `
      <div style="font-family: sans-serif; padding: 24px; color: #123C2D;">
        <h2>Reset your Daastaan-e-Pakistan password</h2>
        <p>Hello ${user.name}, click the link below to choose a new password (valid for 1 hour):</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
      </div>
    `;
    return this.sendEmail(user.email, 'Password Reset Request — Daastaan-e-Pakistan', html);
  }

  /**
   * Dispatches immediate high-priority SOS SMS & Email alerts to nominated emergency contact and ops concierge
   */
  async sendSosEmergencyAlert(payload: {
    bookingId: string;
    customerName: string;
    tourName: string;
    guideName: string;
    guidePhone?: string | null;
    lat: number;
    lng: number;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactEmail?: string;
    trackingUrl?: string;
  }) {
    const mapsLink = `https://maps.google.com/?q=${payload.lat},${payload.lng}`;
    const conciergeEmail =
      process.env.CONCIERGE_EMAIL || 'operations@daastaanpakistan.com';

    const smsBody = `[URGENT SOS - Daastaan] Guest ${payload.customerName} on "${payload.tourName}" triggered an emergency alert! Guide: ${payload.guideName}. GPS: ${mapsLink}${payload.trackingUrl ? ` Live: ${payload.trackingUrl}` : ''}`;

    const html = `
      <div style="font-family: sans-serif; padding: 24px; border: 3px solid #dc2626; border-radius: 12px; color: #111827;">
        <h2 style="color: #dc2626; margin-top: 0;">URGENT SOS ALERT — Booking #${payload.bookingId}</h2>
        <p><strong>Traveler:</strong> ${payload.customerName}</p>
        <p><strong>Experience:</strong> ${payload.tourName}</p>
        <p><strong>Assigned Guide:</strong> ${payload.guideName} (${payload.guidePhone || 'No phone'})</p>
        <p><strong>GPS Coordinates:</strong> ${payload.lat.toFixed(6)}, ${payload.lng.toFixed(6)} — <a href="${mapsLink}">View on Google Maps</a></p>
        ${payload.trackingUrl ? `<p><strong>Live Safety Tracker:</strong> <a href="${payload.trackingUrl}">${payload.trackingUrl}</a></p>` : ''}
        <p style="font-size: 12px; color: #6b7280;">Triggered via Daastaan-e-Pakistan Universal Safety Layer.</p>
      </div>
    `;

    const dispatches: Promise<unknown>[] = [
      this.sendEmail(
        conciergeEmail,
        `[URGENT SOS] ${payload.customerName} — Booking #${payload.bookingId}`,
        html,
      ),
    ];

    if (payload.emergencyContactPhone) {
      dispatches.push(this.sendSms(payload.emergencyContactPhone, smsBody));
    }
    if (payload.emergencyContactEmail) {
      dispatches.push(
        this.sendEmail(
          payload.emergencyContactEmail,
          `URGENT Safety Alert for ${payload.customerName}`,
          html,
        ),
      );
    }

    await Promise.allSettled(dispatches);
    return { dispatched: true };
  }

  /**
   * Notifies traveller when a review is moderated by Admin
   */
  async sendReviewModerationEmail(payload: {
    customerEmail: string;
    customerName: string;
    packageTitle: string;
    status: string;
    rejectionReason?: string;
  }) {
    const isApproved = payload.status === 'APPROVED';
    const subject = isApproved
      ? `Thank you for reviewing ${payload.packageTitle}`
      : `Update on your review for ${payload.packageTitle}`;
    const html = `
      <div style="font-family: sans-serif; padding: 24px; color: #123C2D;">
        <h2>Hello ${payload.customerName},</h2>
        ${
          isApproved
            ? `<p>Your verified review for <strong>${payload.packageTitle}</strong> has been published on Daastaan-e-Pakistan.</p>`
            : `<p>Your review for <strong>${payload.packageTitle}</strong> could not be published.</p><p><strong>Reason:</strong> ${payload.rejectionReason || 'Policy compliance review'}</p>`
        }
      </div>
    `;
    return this.sendEmail(payload.customerEmail, subject, html);
  }

  // ─── Web Push (VAPID) Management ───────────────────────────────────────────

  getVapidConfig() {
    const publicKey =
      process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
    return {
      configured: Boolean(publicKey && process.env.VAPID_PRIVATE_KEY),
      publicKey: publicKey || null,
    };
  }

  signVapidJwt(audience: string, subject = 'mailto:info@daastaanpakistan.com'): string | null {
    const privateKeyPem = process.env.VAPID_PRIVATE_KEY;
    if (!privateKeyPem) return null;

    const header = Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })).toString('base64url');
    const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
    const payload = Buffer.from(JSON.stringify({ aud: audience, exp, sub: subject })).toString('base64url');
    const unsigned = `${header}.${payload}`;
    const signature = crypto
      .createSign('SHA256')
      .update(unsigned)
      .sign({ key: privateKeyPem.replace(/\\n/g, '\n'), dsaEncoding: 'ieee-p1363' });
    return `${unsigned}.${signature.toString('base64url')}`;
  }

  async getPushPreferences(userId: string) {
    const latest = await this.prisma.auditLog.findFirst({
      where: {
        actorId: userId,
        action: { in: ['WEB_PUSH_SUBSCRIBED', 'WEB_PUSH_UNSUBSCRIBED'] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!latest || latest.action === 'WEB_PUSH_UNSUBSCRIBED') {
      return {
        subscribed: false,
        preferences: { bookingUpdates: true, safetyAlerts: true, promoAlerts: false },
      };
    }

    const meta = (latest.metadata as any) || {};
    return {
      subscribed: true,
      endpoint: meta.endpoint || null,
      preferences: meta.preferences || {
        bookingUpdates: true,
        safetyAlerts: true,
        promoAlerts: false,
      },
    };
  }

  async subscribeWebPush(
    userId: string,
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    preferences?: {
      bookingUpdates?: boolean;
      safetyAlerts?: boolean;
      promoAlerts?: boolean;
    },
  ) {
    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      throw new BadRequestException('Valid browser PushSubscription object is required');
    }

    const normalizedPrefs = {
      bookingUpdates: preferences?.bookingUpdates ?? true,
      safetyAlerts: preferences?.safetyAlerts ?? true,
      promoAlerts: preferences?.promoAlerts ?? false,
    };

    await this.prisma.auditLog.create({
      data: {
        actorType: 'USER',
        actorId: userId,
        userId,
        action: 'WEB_PUSH_SUBSCRIBED',
        entityType: 'User',
        entityId: userId,
        metadata: {
          endpoint: subscription.endpoint,
          keys: subscription.keys,
          preferences: normalizedPrefs,
        },
      },
    });

    return { subscribed: true, preferences: normalizedPrefs };
  }

  async unsubscribeWebPush(userId: string) {
    await this.prisma.auditLog.create({
      data: {
        actorType: 'USER',
        actorId: userId,
        userId,
        action: 'WEB_PUSH_UNSUBSCRIBED',
        entityType: 'User',
        entityId: userId,
      },
    });
    return { subscribed: false };
  }
}
