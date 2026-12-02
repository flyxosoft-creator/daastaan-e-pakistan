import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../common/audit.service';
import { BookingStatus, ReviewStatus } from '@prisma/client';

@Injectable()
export class SafetySchedulerService {
  private readonly logger = new Logger(SafetySchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  @Cron(CronExpression.EVERY_10_MINUTES)
  async runSafetyAndReviewAutomations() {
    if (process.env.DISABLE_CRON_JOBS === 'true') return;
    await Promise.allSettled([
      this.checkMissedCheckIns(),
      this.processPendingPaymentLifecycle(),
      this.sendPostTripReviewPrompts(),
      this.sendSevenDayReviewReminders(),
      this.purgeExpiredPrivacyRecords(),
    ]);
  }

  /**
   * Alerts operations if a CONFIRMED booking started > 30 minutes ago without a TRIP_START check-in.
   */
  async checkMissedCheckIns(now = new Date()) {
    const thirtyMinsAgo = new Date(now.getTime() - 30 * 60 * 1000);
    const lookbackStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const overdueBookings = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        safetyLayerOn: true,
        startDate: { gte: lookbackStart, lte: thirtyMinsAgo },
        checkIns: { none: {} },
      },
      include: {
        guide: { select: { name: true, whatsappNumber: true } },
        package: { select: { title: true } },
        customer: { select: { name: true } },
      },
    });

    const conciergeEmail =
      process.env.CONCIERGE_EMAIL || 'operations@daastaanpakistan.com';
    let alertedCount = 0;

    for (const b of overdueBookings) {
      const alreadySent = await this.prisma.auditLog.findFirst({
        where: {
          action: 'MISSED_CHECKIN_ALERT',
          entityId: b.id,
        },
        select: { id: true },
      });
      if (alreadySent) continue;

      await this.notifications
        .sendEmail(
          conciergeEmail,
          `[Missed Check-In Alert] Booking #${b.id} (${b.guide?.name || 'Guide'})`,
          `<p>Confirmed tour <strong>${b.package?.title}</strong> (#${b.id}) has no TRIP_START check-in 30+ minutes past schedule. Guide: ${b.guide?.name} (${b.guide?.whatsappNumber || 'no WhatsApp'}).</p>`,
        )
        .catch(() => {});

      await this.auditService.log({
        actorType: 'SYSTEM',
        action: 'MISSED_CHECKIN_ALERT',
        entityType: 'Booking',
        entityId: b.id,
      });
      alertedCount++;
    }

    return { checked: overdueBookings.length, alertedCount };
  }

  /**
   * Emails a verified review invitation ~24 hours after a booking transitions to COMPLETED.
   */
  async sendPostTripReviewPrompts(now = new Date()) {
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const seventyTwoHoursAgo = new Date(now.getTime() - 72 * 60 * 60 * 1000);

    const completedBookings = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.COMPLETED,
        updatedAt: { gte: seventyTwoHoursAgo, lte: twentyFourHoursAgo },
        review: null,
      },
      include: {
        customer: { select: { name: true, email: true } },
        package: { select: { title: true } },
      },
    });

    const webUrl = process.env.WEB_APP_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
    let sentCount = 0;

    for (const b of completedBookings) {
      if (!b.customer?.email) continue;
      const alreadySent = await this.prisma.auditLog.findFirst({
        where: { action: 'REVIEW_PROMPT_SENT', entityId: b.id },
        select: { id: true },
      });
      if (alreadySent) continue;

      const reviewUrl = `${webUrl}/trips/${b.id}/review`;
      await this.notifications
        .sendEmail(
          b.customer.email,
          `How was ${b.package?.title || 'your Daastaan tour'}? Share your story`,
          `<div style="font-family: sans-serif; padding: 20px; color: #123C2D;"><h2>Salaam ${b.customer.name},</h2><p>We hope you enjoyed <strong>${b.package?.title}</strong>. Leave a verified review at <a href="${reviewUrl}">${reviewUrl}</a>.</p></div>`,
        )
        .catch(() => {});

      await this.auditService.log({
        actorType: 'SYSTEM',
        action: 'REVIEW_PROMPT_SENT',
        entityType: 'Booking',
        entityId: b.id,
      });
      sentCount++;
    }

    return { eligible: completedBookings.length, sentCount };
  }

  /**
   * FR-091 & FR-092: Sends a payment reminder email after 10 minutes pending
   * and releases slots past the 15-minute hold expiry (`slotHeldUntil <= now`).
   */
  async processPendingPaymentLifecycle(now = new Date()) {
    const tenMinsAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const pendingDueReminder = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.PENDING_PAYMENT,
        createdAt: { lte: tenMinsAgo },
        slotHeldUntil: { gt: now },
      },
      include: {
        customer: { select: { name: true, email: true } },
        package: { select: { title: true, slug: true } },
      },
    });

    const webUrl = process.env.WEB_APP_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
    let remindersSent = 0;

    for (const b of pendingDueReminder) {
      if (!b.customer?.email) continue;
      const alreadySent = await this.prisma.auditLog.findFirst({
        where: { action: 'PAYMENT_HOLD_REMINDER_SENT', entityId: b.id },
        select: { id: true },
      });
      if (alreadySent) continue;

      await this.notifications
        .sendEmail(
          b.customer.email,
          `Complete your Daastaan reservation (#${b.id}) — Slot hold expiring soon`,
          `<div style="font-family: sans-serif; padding: 20px; color: #123C2D;"><h2>Your tour slot is held briefly</h2><p>Hello ${b.customer.name}, your booking for <strong>${b.package?.title}</strong> is reserved for a few more minutes. Visit <a href="${webUrl}/dashboard">${webUrl}/dashboard</a> to complete checkout.</p></div>`,
        )
        .catch(() => {});

      await this.auditService.log({
        actorType: 'SYSTEM',
        action: 'PAYMENT_HOLD_REMINDER_SENT',
        entityType: 'Booking',
        entityId: b.id,
      });
      remindersSent++;
    }

    const expired = await this.prisma.booking.updateMany({
      where: {
        status: BookingStatus.PENDING_PAYMENT,
        slotHeldUntil: { lte: now },
      },
      data: {
        status: BookingStatus.CANCELLED,
      },
    });

    return { remindersSent, releasedExpiredCount: expired.count || 0 };
  }

  /**
   * FR-107: Sends 7-day follow-up review reminder if still no review was submitted.
   */
  async sendSevenDayReviewReminders(now = new Date()) {
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);

    const eligible = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.COMPLETED,
        updatedAt: { gte: tenDaysAgo, lte: sevenDaysAgo },
        review: null,
      },
      include: {
        customer: { select: { name: true, email: true } },
        package: { select: { title: true } },
      },
    });

    const webUrl = process.env.WEB_APP_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
    let sentCount = 0;

    for (const b of eligible) {
      if (!b.customer?.email) continue;
      const alreadySent = await this.prisma.auditLog.findFirst({
        where: { action: 'REVIEW_REMINDER_7D_SENT', entityId: b.id },
        select: { id: true },
      });
      if (alreadySent) continue;

      const reviewUrl = `${webUrl}/trips/${b.id}/review`;
      await this.notifications
        .sendEmail(
          b.customer.email,
          `Reminder: Share your feedback for ${b.package?.title || 'your Daastaan tour'}`,
          `<div style="font-family: sans-serif; padding: 20px; color: #123C2D;"><h2>Salaam ${b.customer.name},</h2><p>Your perspective helps fellow travellers trust local Pakistani guides. Leave a quick review for <strong>${b.package?.title}</strong> at <a href="${reviewUrl}">${reviewUrl}</a>.</p></div>`,
        )
        .catch(() => {});

      await this.auditService.log({
        actorType: 'SYSTEM',
        action: 'REVIEW_REMINDER_7D_SENT',
        entityType: 'Booking',
        entityId: b.id,
      });
      sentCount++;
    }

    return { eligible: eligible.length, sentCount };
  }

  /**
   * FR-168 & FR-044: Purges rejected reviews older than 90 days and anonymizes soft-deleted accounts > 30 days.
   */
  async purgeExpiredPrivacyRecords(now = new Date()) {
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [deletedReviews, anonymizedUsers] = await Promise.all([
      this.prisma.review
        .deleteMany({
          where: {
            status: ReviewStatus.REJECTED,
            updatedAt: { lte: ninetyDaysAgo },
          },
        })
        .catch(() => ({ count: 0 })),
      this.prisma.user
        .updateMany({
          where: {
            deletedAt: { not: null, lte: thirtyDaysAgo },
            NOT: { name: 'Deleted Traveller' },
          },
          data: {
            name: 'Deleted Traveller',
            phone: null,
            avatarUrl: null,
            emergencyContactEnc: null,
          },
        })
        .catch(() => ({ count: 0 })),
    ]);

    return {
      purgedRejectedReviews: deletedReviews.count || 0,
      anonymizedUsers: anonymizedUsers.count || 0,
    };
  }
}
