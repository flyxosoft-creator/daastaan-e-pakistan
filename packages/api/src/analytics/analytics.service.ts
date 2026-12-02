import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  BookingStatus,
  GuideStatus,
  PaymentStatus,
  ReviewStatus,
} from '@prisma/client';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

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
}
