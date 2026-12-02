import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FxService } from '../common/fx.service';
import { AuditService } from '../common/audit.service';
import {
  BookingStatus,
  GuideStatus,
  PaymentStatus,
  ReviewStatus,
} from '@prisma/client';

const DEFAULT_GUIDE_SHARE_RATE = 0.8;

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fxService: FxService,
    private readonly auditService: AuditService,
  ) {}

  async getFxRates() {
    return this.fxService.getRates();
  }

  async getDashboardMetrics(filters?: { startDate?: string; endDate?: string }) {
    const dateFilter: any = {};
    if (filters?.startDate || filters?.endDate) {
      dateFilter.createdAt = {};
      if (filters.startDate) dateFilter.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) dateFilter.createdAt.lte = new Date(filters.endDate);
    }

    const [
      totalBookings,
      confirmedBookings,
      inProgressBookings,
      completedBookings,
      activeGuides,
      pendingReviews,
      approvedReviews,
      activeSubscribers,
      openSosCount,
      revenueAgg,
      guideRatingAgg,
      topPackages,
      recentBookings,
    ] = await Promise.all([
      this.prisma.booking.count({ where: dateFilter }),
      this.prisma.booking.count({
        where: { ...dateFilter, status: BookingStatus.CONFIRMED },
      }),
      this.prisma.booking.count({
        where: { ...dateFilter, status: BookingStatus.IN_PROGRESS },
      }),
      this.prisma.booking.count({
        where: { ...dateFilter, status: BookingStatus.COMPLETED },
      }),
      this.prisma.guide.count({ where: { status: GuideStatus.ACTIVE } }),
      this.prisma.review.count({ where: { status: ReviewStatus.PENDING } }),
      this.prisma.review.count({ where: { status: ReviewStatus.APPROVED } }),
      this.prisma.newsletterSubscriber.count({ where: { isActive: true } }),
      this.prisma.sosEvent.count({ where: { resolvedAt: null } }),
      this.prisma.payment.aggregate({
        where: { ...dateFilter, status: PaymentStatus.SUCCESS },
        _sum: { amountPkr: true },
      }),
      this.prisma.guide.aggregate({
        where: { status: GuideStatus.ACTIVE, reviewCount: { gt: 0 } },
        _avg: { rating: true },
      }),
      this.prisma.package.findMany({
        take: 5,
        orderBy: { bookingCount: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          tier: true,
          bookingCount: true,
          rating: true,
          basePricePkr: true,
          city: { select: { name: true } },
        },
      }),
      this.prisma.booking.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { name: true, email: true } },
          guide: { select: { name: true } },
          package: { select: { title: true, city: { select: { name: true } } } },
        },
      }),
    ]);

    return {
      totalBookings,
      confirmedBookings,
      inProgressBookings,
      completedBookings,
      activeGuides,
      pendingReviews,
      approvedReviews,
      activeSubscribers,
      openSosCount,
      totalRevenuePkr: revenueAgg._sum?.amountPkr || 0,
      avgGuideRating: Number((guideRatingAgg._avg?.rating || 0).toFixed(2)),
      topPackages,
      recentBookings,
    };
  }

  /**
   * Computes completed bookings payout ledger per guide vs prior settlements recorded in AuditLog.
   */
  async getGuidePayouts() {
    const shareRate = Number(process.env.GUIDE_PAYOUT_SHARE || DEFAULT_GUIDE_SHARE_RATE);
    const [guides, completedBookings, payoutLogs] = await Promise.all([
      this.prisma.guide.findMany({
        include: { city: { select: { name: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.booking.findMany({
        where: { status: BookingStatus.COMPLETED },
        select: { id: true, guideId: true, totalPkr: true },
      }),
      this.prisma.auditLog.findMany({
        where: { action: 'GUIDE_PAYOUT_SETTLED', entityType: 'Guide' },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const settledByGuide = new Map<string, Set<string>>();
    const lastPaidAtMap = new Map<string, Date>();
    for (const log of payoutLogs) {
      if (!log.entityId) continue;
      if (!lastPaidAtMap.has(log.entityId)) {
        lastPaidAtMap.set(log.entityId, log.createdAt);
      }
      const meta = (log.metadata as any) || {};
      const settledIds = Array.isArray(meta.bookingIds) ? meta.bookingIds : [];
      const set = settledByGuide.get(log.entityId) || new Set<string>();
      for (const id of settledIds) set.add(String(id));
      settledByGuide.set(log.entityId, set);
    }

    return guides.map((g) => {
      const done = completedBookings.filter((b) => b.guideId === g.id);
      const settledIds = settledByGuide.get(g.id) || new Set<string>();
      const unpaid = done.filter((b) => !settledIds.has(b.id));
      const grossPkr = done.reduce((s, b) => s + b.totalPkr, 0);
      const unpaidPayoutPkr = Math.round(
        unpaid.reduce((s, b) => s + b.totalPkr * shareRate, 0),
      );
      const settledPayoutPkr = Math.round(
        done
          .filter((b) => settledIds.has(b.id))
          .reduce((s, b) => s + b.totalPkr * shareRate, 0),
      );

      return {
        guideId: g.id,
        name: g.name,
        city: g.city?.name || 'Pakistan',
        whatsappNumber: g.whatsappNumber,
        completedTours: done.length,
        unpaidTours: unpaid.length,
        unpaidBookingIds: unpaid.map((b) => b.id),
        grossBookingPkr: grossPkr,
        unpaidPayoutPkr,
        settledPayoutPkr,
        lastPaidAt: lastPaidAtMap.get(g.id) || null,
      };
    });
  }

  async markGuidePayoutPaid(
    guideId: string,
    adminId?: string,
    reference?: string,
  ) {
    const guide = await this.prisma.guide.findUnique({ where: { id: guideId } });
    if (!guide) throw new NotFoundException(`Guide '${guideId}' not found`);

    const ledger = await this.getGuidePayouts();
    const row = ledger.find((r) => r.guideId === guideId);
    if (!row || row.unpaidBookingIds.length === 0) {
      throw new BadRequestException('No unpaid completed tours remaining for this guide');
    }

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'GUIDE_PAYOUT_SETTLED',
      entityType: 'Guide',
      entityId: guideId,
      metadata: {
        bookingIds: row.unpaidBookingIds,
        settledAmountPkr: row.unpaidPayoutPkr,
        reference: reference || null,
      },
    });

    return {
      guideId,
      settledCount: row.unpaidBookingIds.length,
      settledAmountPkr: row.unpaidPayoutPkr,
    };
  }
}
