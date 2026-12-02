import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../common/audit.service';
import { BookingStatus, ReviewStatus } from '@prisma/client';

export interface SubmitReviewInput {
  bookingId: string;
  rating: number;
  title?: string;
  body: string;
  photos?: string[];
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  private async recomputePackageRating(tx: any, packageId: string) {
    const approved = await tx.review.aggregate({
      where: { packageId, status: ReviewStatus.APPROVED },
      _avg: { rating: true },
      _count: { id: true },
    });

    await tx.package.update({
      where: { id: packageId },
      data: {
        rating: Number((approved._avg?.rating || 0).toFixed(2)),
        reviewCount: approved._count?.id || 0,
      },
    });
  }

  async submit(customerId: string, input: SubmitReviewInput) {
    const rating = Number(input.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer between 1 and 5');
    }
    if (!input.body || input.body.trim().length < 10) {
      throw new BadRequestException('Review body must be at least 10 characters');
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: input.bookingId },
      include: { review: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.customerId !== customerId) {
      throw new ForbiddenException('You can only review your own completed trips');
    }
    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException('Reviews can only be submitted for completed bookings');
    }
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const completedAnchor = new Date(booking.updatedAt || booking.endDate || booking.startDate).getTime();
    if (Date.now() - completedAnchor > thirtyDaysMs) {
      throw new BadRequestException('The 30-day review window for this trip has closed');
    }
    if (booking.review) {
      throw new ConflictException('A review has already been submitted for this booking');
    }

    const photos = Array.isArray(input.photos) ? input.photos.slice(0, 5) : [];

    const created = await this.prisma.review.create({
      data: {
        bookingId: booking.id,
        customerId,
        packageId: booking.packageId,
        rating,
        title: input.title?.trim()?.slice(0, 80) || null,
        body: input.body.trim(),
        photos,
        status: ReviewStatus.PENDING,
      },
      include: {
        package: { select: { title: true } },
      },
    });

    await this.auditService.log({
      actorType: 'USER',
      actorId: customerId,
      action: 'REVIEW_SUBMITTED',
      entityType: 'Review',
      entityId: created.id,
      metadata: { bookingId: booking.id, packageId: booking.packageId, rating },
    });

    return created;
  }

  async findByPackage(packageId: string) {
    return this.prisma.review.findMany({
      where: {
        packageId,
        status: ReviewStatus.APPROVED,
      },
      include: {
        customer: { select: { name: true, country: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findFeatured(limit = 6) {
    return this.prisma.review.findMany({
      where: { status: ReviewStatus.APPROVED },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { name: true, country: true, avatarUrl: true } },
        package: { select: { id: true, slug: true, title: true } },
      },
    });
  }

  // ─── Admin Moderation Queue ────────────────────────────────────────────────

  async findAllAdmin(filters?: { status?: ReviewStatus; search?: string }) {
    const where: any = {};
    if (filters?.status) where.status = filters.status;
    if (filters?.search) {
      const q = filters.search.trim();
      where.OR = [
        { body: { contains: q, mode: 'insensitive' } },
        { customer: { name: { contains: q, mode: 'insensitive' } } },
        { package: { title: { contains: q, mode: 'insensitive' } } },
      ];
    }

    return this.prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { id: true, name: true, email: true, country: true } },
        package: { select: { id: true, title: true, slug: true } },
        booking: { select: { id: true, startDate: true } },
      },
    });
  }

  async moderateAdmin(
    id: string,
    status: ReviewStatus,
    rejectionReason?: string,
    adminId?: string,
  ) {
    const existing = await this.prisma.review.findUnique({
      where: { id },
      include: {
        customer: { select: { name: true, email: true } },
        package: { select: { id: true, title: true } },
      },
    });
    if (!existing) throw new NotFoundException(`Review '${id}' not found`);

    if (status === ReviewStatus.REJECTED && !rejectionReason?.trim()) {
      throw new BadRequestException('A rejectionReason is required when rejecting a review');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const rev = await tx.review.update({
        where: { id },
        data: {
          status,
          rejectionReason:
            status === ReviewStatus.REJECTED ? rejectionReason?.trim() : null,
        },
        include: {
          customer: { select: { id: true, name: true, email: true } },
          package: { select: { id: true, title: true } },
        },
      });

      await this.recomputePackageRating(tx, existing.packageId);
      return rev;
    });

    if (existing.customer?.email && (status === ReviewStatus.APPROVED || status === ReviewStatus.REJECTED)) {
      await this.notifications
        .sendReviewModerationEmail({
          customerEmail: existing.customer.email,
          customerName: existing.customer.name,
          packageTitle: existing.package?.title || 'Daastaan Experience',
          status,
          rejectionReason: rejectionReason?.trim(),
        })
        .catch(() => {});
    }

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: `REVIEW_MODERATED_${status}`,
      entityType: 'Review',
      entityId: id,
      metadata: { packageId: existing.packageId, rejectionReason: rejectionReason || null },
    });

    return updated;
  }

  async removeAdmin(id: string, adminId?: string) {
    const existing = await this.prisma.review.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Review '${id}' not found`);

    await this.prisma.$transaction(async (tx) => {
      await tx.review.delete({ where: { id } });
      await this.recomputePackageRating(tx, existing.packageId);
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'REVIEW_DELETED',
      entityType: 'Review',
      entityId: id,
    });

    return { deleted: true, id };
  }
}
