import {
  Injectable,
  Optional,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PromoCodesService } from '../promo-codes/promo-codes.service';
import { AuditService } from '../common/audit.service';
import { FxService } from '../common/fx.service';
import {
  BookingStatus,
  GuideStatus,
  PackageStatus,
  PaymentGateway,
  SupportedCurrency,
} from '@prisma/client';

export interface CreateBookingInput {
  packageId: string;
  guideId?: string;
  startDate: string;
  endDate?: string;
  partySize: number;
  addOnIds?: string[];
  promoCode?: string;
  applyWalletCredit?: boolean;
  currency?: SupportedCurrency;
  gateway?: PaymentGateway;
  safetyLayerOn?: boolean;
  pickupLocation?: string;
  specialRequests?: string;
}

const DEFAULT_FX_PKR: Record<SupportedCurrency, number> = {
  PKR: 1,
  USD: 280,
  GBP: 355,
};

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly promoCodesService: PromoCodesService,
    private readonly auditService: AuditService,
    @Optional() private readonly fxService?: FxService,
  ) {}

  convertPkrPaisaToMinorUnits(
    totalPkrPaisa: number,
    currency: SupportedCurrency,
  ): number {
    if (currency === SupportedCurrency.PKR) {
      return Math.max(0, Math.round(totalPkrPaisa));
    }

    const envRate =
      currency === SupportedCurrency.USD
        ? Number(process.env.FX_USD_PKR || DEFAULT_FX_PKR.USD)
        : Number(process.env.FX_GBP_PKR || DEFAULT_FX_PKR.GBP);
    const rate = Number.isFinite(envRate) && envRate > 0 ? envRate : DEFAULT_FX_PKR[currency];
    // totalPkrPaisa / 100 = PKR rupees; divide by FX rate = major currency; * 100 = cents/pence
    return Math.max(50, Math.round(totalPkrPaisa / rate));
  }

  private normalizeUtcDay(input: Date): Date {
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }

  private async ensureGuideAvailable(
    guideId: string,
    startDay: Date,
    endDay: Date,
    excludeBookingId?: string,
  ): Promise<boolean> {
    const blocked = await this.prisma.guideAvailability.findFirst({
      where: {
        guideId,
        isBlocked: true,
        date: { gte: startDay, lte: endDay },
      },
    });
    if (blocked) return false;

    const now = new Date();
    const overlapping = await this.prisma.booking.findFirst({
      where: {
        guideId,
        ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
        startDate: { lte: endDay },
        endDate: { gte: startDay },
        OR: [
          { status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] } },
          {
            status: BookingStatus.PENDING_PAYMENT,
            slotHeldUntil: { gt: now },
          },
        ],
      },
      select: { id: true },
    });

    return !overlapping;
  }

  /**
   * Server-authoritative booking creation (computes package + add-ons + promo + FX conversion,
   * validates party bounds & guide availability, holds slot for 15 minutes in a transaction).
   */
  async create(
    customerId: string,
    input: CreateBookingInput,
    ipAddress?: string,
  ) {
    if (!input.packageId) {
      throw new BadRequestException('packageId is required');
    }

    const pkg = await this.prisma.package.findUnique({
      where: { id: input.packageId },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        addOns: { where: { isActive: true } },
      },
    });
    if (!pkg || pkg.status !== PackageStatus.PUBLISHED) {
      throw new NotFoundException('Published package not found');
    }

    const partySize = Number(input.partySize);
    if (!Number.isInteger(partySize) || partySize < pkg.minParty || partySize > pkg.maxParty) {
      throw new BadRequestException(
        `Party size must be between ${pkg.minParty} and ${pkg.maxParty} guests`,
      );
    }

    const parsedStart = new Date(input.startDate);
    if (Number.isNaN(parsedStart.getTime())) {
      throw new BadRequestException('Invalid startDate');
    }
    const startDay = this.normalizeUtcDay(parsedStart);
    const todayDay = this.normalizeUtcDay(new Date());
    if (startDay < todayDay) {
      throw new BadRequestException('Booking startDate cannot be in the past');
    }

    let endDay: Date;
    if (input.endDate) {
      const parsedEnd = new Date(input.endDate);
      if (Number.isNaN(parsedEnd.getTime())) {
        throw new BadRequestException('Invalid endDate');
      }
      endDay = this.normalizeUtcDay(parsedEnd);
      if (endDay < startDay) {
        throw new BadRequestException('Booking endDate cannot precede startDate');
      }
    } else {
      const daysOffset = Math.max(0, (pkg.durationDays || 1) - 1);
      endDay = new Date(startDay.getTime() + daysOffset * 86_400_000);
    }

    // Resolve and verify guide in package city
    let selectedGuideId = input.guideId;
    if (selectedGuideId) {
      const guide = await this.prisma.guide.findUnique({
        where: { id: selectedGuideId },
      });
      if (!guide || guide.status !== GuideStatus.ACTIVE || guide.cityId !== pkg.cityId) {
        throw new BadRequestException(
          'Selected guide is not active or not assigned to this city',
        );
      }
      const isAvailable = await this.ensureGuideAvailable(guide.id, startDay, endDay);
      if (!isAvailable) {
        throw new BadRequestException(
          `Guide ${guide.name} is unavailable on the selected dates`,
        );
      }
    } else {
      const candidates = await this.prisma.guide.findMany({
        where: { cityId: pkg.cityId, status: GuideStatus.ACTIVE },
        orderBy: [{ isVerified: 'desc' }, { rating: 'desc' }],
      });
      for (const candidate of candidates) {
        if (await this.ensureGuideAvailable(candidate.id, startDay, endDay)) {
          selectedGuideId = candidate.id;
          break;
        }
      }
      if (!selectedGuideId) {
        throw new BadRequestException(
          'No certified local guides are available for the selected dates',
        );
      }
    }

    // Resolve valid active add-ons belonging to this package
    const requestedAddOnIds = Array.from(new Set(input.addOnIds || [])).filter(Boolean);
    const validAddOnMap = new Map(pkg.addOns.map((a) => [a.id, a]));
    const selectedAddOns = requestedAddOnIds.map((id) => {
      const found = validAddOnMap.get(id);
      if (!found) {
        throw new BadRequestException(`Add-on '${id}' is invalid or inactive for this package`);
      }
      return found;
    });

    const addOnsPkr = selectedAddOns.reduce((sum, a) => sum + a.pricePkr, 0);
    const subtotalPkr = pkg.basePricePkr * partySize + addOnsPkr;

    let discountPkr = 0;
    let promoCodeId: string | undefined;
    let promoCodeApplied: string | undefined;

    if (input.promoCode && input.promoCode.trim()) {
      const promoResult = await this.promoCodesService.validateCode(
        input.promoCode,
        subtotalPkr,
        { tier: pkg.tier, userId: customerId },
      );
      discountPkr = promoResult.discountPkr;
      promoCodeId = promoResult.promoCodeId;
      promoCodeApplied = promoResult.code;
    }

    let totalPkr = Math.max(0, subtotalPkr - discountPkr);
    let walletUsedPkr = 0;

    if (input.applyWalletCredit && totalPkr > 0) {
      const customer = await this.prisma.user.findUnique({
        where: { id: customerId },
        select: { walletCreditPkr: true },
      });
      const availableCredit = customer?.walletCreditPkr || 0;
      if (availableCredit > 0) {
        walletUsedPkr = Math.min(availableCredit, totalPkr);
        totalPkr = Math.max(0, totalPkr - walletUsedPkr);
      }
    }

    const currency = input.currency || SupportedCurrency.USD;
    const gateway =
      input.gateway ||
      (currency === SupportedCurrency.PKR
        ? PaymentGateway.SAFEPAY
        : PaymentGateway.STRIPE);
    const chargedAmount = this.fxService
      ? await this.fxService.convertPkrPaisaToMinorUnits(totalPkr, currency)
      : this.convertPkrPaisaToMinorUnits(totalPkr, currency);
    const slotHeldUntil = new Date(Date.now() + 15 * 60 * 1000);

    const booking = await this.prisma.$transaction(async (tx) => {
      if (walletUsedPkr > 0) {
        await tx.user.update({
          where: { id: customerId },
          data: { walletCreditPkr: { decrement: walletUsedPkr } },
        });
      }
      const created = await tx.booking.create({
        data: {
          customerId,
          packageId: pkg.id,
          guideId: selectedGuideId!,
          startDate: startDay,
          endDate: endDay,
          partySize,
          status: BookingStatus.PENDING_PAYMENT,
          totalPkr,
          currency,
          chargedAmount,
          gateway,
          safetyLayerOn: Boolean(input.safetyLayerOn),
          pickupLocation: input.pickupLocation?.trim() || null,
          specialRequests: input.specialRequests?.trim()?.slice(0, 500) || null,
          promoCodeId: promoCodeId || null,
          slotHeldUntil,
          addOns: selectedAddOns.length
            ? {
                create: selectedAddOns.map((a) => ({
                  addOnId: a.id,
                  pricePkr: a.pricePkr,
                })),
              }
            : undefined,
        },
        include: {
          package: {
            select: {
              id: true,
              slug: true,
              title: true,
              tier: true,
              images: true,
              city: { select: { name: true, slug: true } },
            },
          },
          guide: {
            select: {
              id: true,
              name: true,
              avatarUrl: true,
              rating: true,
              languages: true,
              whatsappNumber: true,
            },
          },
          addOns: {
            include: { addOn: { select: { id: true, name: true } } },
          },
        },
      });

      if (promoCodeId) {
        await tx.promoUsage.create({
          data: {
            promoCodeId,
            userId: customerId,
            bookingId: created.id,
          },
        });
        await tx.promoCode.update({
          where: { id: promoCodeId },
          data: { usedCount: { increment: 1 } },
        });
      }

      return created;
    });

    await this.auditService.log({
      actorType: 'USER',
      actorId: customerId,
      action: 'BOOKING_CREATED',
      entityType: 'Booking',
      entityId: booking.id,
      ipAddress,
      metadata: {
        packageId: pkg.id,
        guideId: selectedGuideId,
        totalPkr,
        walletUsedPkr,
        chargedAmount,
        currency,
        gateway,
        promoCode: promoCodeApplied || null,
      },
    });

    return {
      ...booking,
      pricingBreakdown: {
        subtotalPkr,
        addOnsPkr,
        discountPkr,
        walletUsedPkr,
        totalPkr,
        chargedAmount,
        currency,
        promoCode: promoCodeApplied || null,
      },
    };
  }

  async findById(id: string, requester?: { id?: string; isAdmin?: boolean }) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            emergencyContactEnc: true,
          },
        },
        guide: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            rating: true,
            languages: true,
            whatsappNumber: true,
          },
        },
        package: {
          select: {
            id: true,
            slug: true,
            title: true,
            tier: true,
            images: true,
            durationHours: true,
            durationDays: true,
            city: { select: { id: true, name: true, slug: true } },
          },
        },
        addOns: {
          include: { addOn: { select: { id: true, name: true, description: true } } },
        },
        promoCode: {
          select: { id: true, code: true, discountType: true, discountValue: true },
        },
        payment: true,
      },
    });

    if (!booking) throw new NotFoundException('Booking not found');
    if (
      requester &&
      !requester.isAdmin &&
      requester.id &&
      booking.customerId !== requester.id
    ) {
      throw new ForbiddenException('You do not have access to this booking');
    }

    return booking;
  }

  async findByCustomer(customerId: string) {
    return this.prisma.booking.findMany({
      where: { customerId },
      orderBy: { startDate: 'desc' },
      include: {
        guide: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            whatsappNumber: true,
            languages: true,
            rating: true,
          },
        },
        package: {
          select: {
            id: true,
            slug: true,
            title: true,
            tier: true,
            images: true,
            city: { select: { name: true, slug: true } },
          },
        },
        payment: {
          select: {
            id: true,
            status: true,
            gateway: true,
            chargedAmount: true,
            currency: true,
          },
        },
        review: { select: { id: true } },
      },
    });
  }

  async cancelByCustomer(bookingId: string, customerId: string, ipAddress?: string) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.customerId !== customerId) {
      throw new ForbiddenException('You can only cancel your own booking');
    }
    if (
      booking.status === BookingStatus.COMPLETED ||
      booking.status === BookingStatus.IN_PROGRESS ||
      booking.status === BookingStatus.CANCELLED
    ) {
      throw new BadRequestException(
        `Bookings in status ${booking.status} cannot be cancelled directly`,
      );
    }

    const updated = await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.CANCELLED },
    });

    await this.auditService.log({
      actorType: 'USER',
      actorId: customerId,
      action: 'BOOKING_CANCELLED',
      entityType: 'Booking',
      entityId: bookingId,
      ipAddress,
      metadata: { previousStatus: booking.status },
    });

    return updated;
  }

  // ─── Admin Operations ─────────────────────────────────────────────────────

  async findAllAdmin(filters: {
    status?: BookingStatus;
    cityId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 25));
    const where: any = {};

    if (filters.status) where.status = filters.status;
    if (filters.cityId) where.package = { cityId: filters.cityId };
    if (filters.search) {
      const q = filters.search.trim();
      where.OR = [
        { id: { contains: q, mode: 'insensitive' } },
        { customer: { name: { contains: q, mode: 'insensitive' } } },
        { customer: { email: { contains: q, mode: 'insensitive' } } },
        { package: { title: { contains: q, mode: 'insensitive' } } },
        { guide: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { id: true, name: true, email: true, phone: true } },
          guide: { select: { id: true, name: true, whatsappNumber: true } },
          package: {
            select: {
              id: true,
              slug: true,
              title: true,
              tier: true,
              city: { select: { id: true, name: true, slug: true } },
            },
          },
          payment: {
            select: {
              id: true,
              gateway: true,
              gatewayPaymentId: true,
              status: true,
              chargedAmount: true,
              currency: true,
            },
          },
        },
      }),
      this.prisma.booking.count({ where }),
    ]);

    return { items, total, page, totalPages: Math.ceil(total / limit) };
  }

  async findByIdAdmin(id: string) {
    return this.findById(id, { isAdmin: true });
  }

  async updateStatusAdmin(
    id: string,
    status: BookingStatus,
    adminId?: string,
    internalNotes?: string,
  ) {
    const existing = await this.prisma.booking.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Booking not found');

    const updated = await this.prisma.booking.update({
      where: { id },
      data: {
        status,
        ...(internalNotes !== undefined ? { internalNotes } : {}),
      },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        guide: { select: { id: true, name: true } },
        package: { select: { id: true, title: true } },
        payment: true,
      },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'BOOKING_STATUS_UPDATED',
      entityType: 'Booking',
      entityId: id,
      metadata: { previousStatus: existing.status, nextStatus: status },
    });

    return updated;
  }

  async assignGuideAdmin(id: string, guideId: string, adminId?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { package: { select: { cityId: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');

    const guide = await this.prisma.guide.findUnique({ where: { id: guideId } });
    if (!guide || guide.status !== GuideStatus.ACTIVE) {
      throw new BadRequestException('Target guide not found or inactive');
    }
    if (booking.package && guide.cityId !== booking.package.cityId) {
      throw new BadRequestException('Guide is not stationed in the package city');
    }

    const available = await this.ensureGuideAvailable(
      guideId,
      this.normalizeUtcDay(booking.startDate),
      this.normalizeUtcDay(booking.endDate),
      id,
    );
    if (!available) {
      throw new BadRequestException('Guide has a conflicting booking or blocked date');
    }

    const updated = await this.prisma.booking.update({
      where: { id },
      data: { guideId },
      include: { guide: { select: { id: true, name: true, whatsappNumber: true } } },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'BOOKING_GUIDE_REASSIGNED',
      entityType: 'Booking',
      entityId: id,
      metadata: { previousGuideId: booking.guideId, newGuideId: guideId },
    });

    return updated;
  }

  async updateInternalNotesAdmin(id: string, internalNotes: string, adminId?: string) {
    const existing = await this.prisma.booking.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Booking not found');

    const updated = await this.prisma.booking.update({
      where: { id },
      data: { internalNotes },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'BOOKING_NOTES_UPDATED',
      entityType: 'Booking',
      entityId: id,
    });

    return updated;
  }
}
