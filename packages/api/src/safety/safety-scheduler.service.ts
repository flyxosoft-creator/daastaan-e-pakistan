import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../common/audit.service';
import { BookingStatus } from '@prisma/client';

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
      this.sendPostTripReviewPrompts(),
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
}
