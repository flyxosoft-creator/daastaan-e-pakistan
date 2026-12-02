import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CryptoService } from '../common/crypto.service';
import { AuditService } from '../common/audit.service';
import { BookingStatus, CheckInType } from '@prisma/client';

@Injectable()
export class SafetyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly cryptoService: CryptoService,
    private readonly auditService: AuditService,
  ) {}

  private getSigningSecret(): string {
    return (
      process.env.SAFETY_TOKEN_SECRET ||
      process.env.JWT_SECRET ||
      process.env.ENCRYPTION_KEY ||
      'dev-safety-tracking-secret'
    );
  }

  private assertCoords(lat: number, lng: number) {
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      throw new BadRequestException('Valid latitude (-90..90) and longitude (-180..180) are required');
    }
  }

  generateShareToken(bookingId: string, ttlSeconds = 72 * 3600): string {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const payload = Buffer.from(JSON.stringify({ bookingId, exp })).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  verifyShareToken(token: string): string {
    const parts = (token || '').split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException('Malformed tracking share token');
    }
    const [payloadB64, providedSig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(payloadB64)
      .digest('base64url');

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid tracking share token signature');
    }

    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed?.bookingId || !parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('Tracking share token has expired');
    }
    return parsed.bookingId;
  }

  generateGuideAccessToken(guideId: string, ttlSeconds = 14 * 24 * 3600): string {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const payload = Buffer.from(JSON.stringify({ kind: 'guide_pwa', guideId, exp })).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  verifyGuideAccessToken(token: string): string {
    const parts = (token || '').split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException('Malformed guide PWA token');
    }
    const [payloadB64, providedSig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(payloadB64)
      .digest('base64url');

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid guide PWA token signature');
    }

    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (
      parsed?.kind !== 'guide_pwa' ||
      !parsed?.guideId ||
      !parsed?.exp ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      throw new UnauthorizedException('Guide PWA token has expired');
    }
    return parsed.guideId;
  }

  async getGuideTripsByToken(token: string) {
    const guideId = this.verifyGuideAccessToken(token);
    const guide = await this.prisma.guide.findUnique({
      where: { id: guideId },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        isVerified: true,
        status: true,
        city: { select: { name: true } },
      },
    });
    if (!guide) throw new NotFoundException('Assigned guide record not found');

    const trips = await this.prisma.booking.findMany({
      where: {
        guideId,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED] },
      },
      orderBy: { startDate: 'asc' },
      take: 25,
      include: {
        customer: { select: { name: true } },
        package: { select: { title: true, durationDays: true, city: { select: { name: true } } } },
        checkIns: { orderBy: { completedAt: 'desc' } },
      },
    });

    return { guide, trips };
  }

  async submitGuideCheckInByToken(
    token: string,
    bookingId: string,
    type: CheckInType,
    options?: { dayNumber?: number; lat?: number; lng?: number; notes?: string },
  ) {
    const guideId = this.verifyGuideAccessToken(token);
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.guideId !== guideId) {
      throw new ForbiddenException('You are not assigned to this booking');
    }
    return this.submitCheckIn(bookingId, type, {
      ...options,
      actorId: guideId,
    });
  }

  async triggerSos(
    bookingId: string,
    lat: number,
    lng: number,
    requester?: { id?: string; isAdmin?: boolean },
    notes?: string,
  ) {
    this.assertCoords(lat, lng);

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        customer: true,
        guide: true,
        package: { select: { title: true } },
      },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (requester && !requester.isAdmin && requester.id && booking.customerId !== requester.id) {
      throw new ForbiddenException('You can only trigger SOS for your own booking');
    }

    const sos = await this.prisma.sosEvent.create({
      data: {
        bookingId,
        lat,
        lng,
        notes: notes?.trim() || null,
      },
    });

    let emergencyContactName: string | undefined;
    let emergencyContactPhone: string | undefined;
    let emergencyContactEmail: string | undefined;
    if (booking.customer?.emergencyContactEnc) {
      try {
        const decrypted = JSON.parse(
          this.cryptoService.decrypt(booking.customer.emergencyContactEnc),
        );
        emergencyContactName = decrypted?.name;
        emergencyContactPhone = decrypted?.phone || decrypted?.whatsapp;
        emergencyContactEmail = decrypted?.email;
      } catch {
        // Non-fatal decryption fallback
      }
    }

    const shareToken = this.generateShareToken(booking.id);
    const webUrl = process.env.WEB_APP_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
    const trackingUrl = `${webUrl}/safety/track/${shareToken}`;

    await this.notifications.sendSosEmergencyAlert({
      bookingId: booking.id,
      customerName: booking.customer?.name || 'Traveller',
      tourName: booking.package?.title || 'Daastaan Experience',
      guideName: booking.guide?.name || 'Assigned Guide',
      guidePhone: booking.guide?.whatsappNumber,
      lat,
      lng,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactEmail,
      trackingUrl,
    });

    await this.auditService.log({
      actorType: requester?.isAdmin ? 'ADMIN' : 'USER',
      actorId: requester?.id || booking.customerId,
      action: 'SOS_TRIGGERED',
      entityType: 'SosEvent',
      entityId: sos.id,
      metadata: { bookingId, lat, lng },
    });

    return {
      message: 'SOS Alert triggered. Emergency contacts and operations concierge notified.',
      sosEventId: sos.id,
      timestamp: sos.alertedAt,
      trackingUrl,
    };
  }

  async recordLocation(
    bookingId: string,
    lat: number,
    lng: number,
    accuracy?: number,
    requester?: { id?: string; isAdmin?: boolean },
  ) {
    this.assertCoords(lat, lng);
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (requester && !requester.isAdmin && requester.id && booking.customerId !== requester.id) {
      throw new ForbiddenException('You can only log telemetry for your own booking');
    }

    return this.prisma.tripLocation.create({
      data: {
        bookingId,
        lat,
        lng,
        accuracy: typeof accuracy === 'number' && Number.isFinite(accuracy) ? accuracy : null,
      },
    });
  }

  async submitCheckIn(
    bookingId: string,
    type: CheckInType,
    options?: {
      dayNumber?: number;
      lat?: number;
      lng?: number;
      notes?: string;
      actorId?: string;
    },
  ) {
    if (!Object.values(CheckInType).includes(type)) {
      throw new BadRequestException(`Invalid check-in type '${type}'`);
    }

    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException('Booking not found');

    const result = await this.prisma.$transaction(async (tx) => {
      const checkIn = await tx.guideCheckIn.create({
        data: {
          bookingId,
          type,
          dayNumber: options?.dayNumber ?? null,
          lat: options?.lat ?? null,
          lng: options?.lng ?? null,
          notes: options?.notes?.trim() || null,
        },
      });

      let nextBookingStatus = booking.status;
      if (type === CheckInType.TRIP_START && booking.status === BookingStatus.CONFIRMED) {
        await tx.booking.update({
          where: { id: bookingId },
          data: { status: BookingStatus.IN_PROGRESS },
        });
        nextBookingStatus = BookingStatus.IN_PROGRESS;
      } else if (
        type === CheckInType.TRIP_COMPLETE &&
        (booking.status === BookingStatus.IN_PROGRESS || booking.status === BookingStatus.CONFIRMED)
      ) {
        await tx.booking.update({
          where: { id: bookingId },
          data: { status: BookingStatus.COMPLETED },
        });
        nextBookingStatus = BookingStatus.COMPLETED;
      }

      return { checkIn, bookingStatus: nextBookingStatus };
    });

    await this.auditService.log({
      actorType: 'GUIDE',
      actorId: options?.actorId || booking.guideId,
      action: `GUIDE_CHECKIN_${type}`,
      entityType: 'Booking',
      entityId: bookingId,
      metadata: { checkInId: result.checkIn.id, bookingStatus: result.bookingStatus },
    });

    return result;
  }

  async getTripTelemetry(bookingId: string, requester?: { id?: string; isAdmin?: boolean }) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        package: { select: { id: true, title: true, slug: true, city: { select: { name: true } } } },
        guide: { select: { id: true, name: true, avatarUrl: true, whatsappNumber: true, rating: true } },
        checkIns: { orderBy: { completedAt: 'desc' } },
        sosEvents: { orderBy: { alertedAt: 'desc' } },
        locationUpdates: { take: 50, orderBy: { capturedAt: 'desc' } },
      },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (requester && !requester.isAdmin && requester.id && booking.customerId !== requester.id) {
      throw new ForbiddenException('Access denied for trip telemetry');
    }

    return {
      ...booking,
      shareToken: this.generateShareToken(booking.id),
    };
  }

  async getPublicTrackingByToken(token: string) {
    const bookingId = this.verifyShareToken(token);
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        package: { select: { title: true, city: { select: { name: true } } } },
        guide: { select: { name: true, avatarUrl: true, isVerified: true } },
        checkIns: { orderBy: { completedAt: 'desc' } },
        sosEvents: {
          where: { resolvedAt: null },
          orderBy: { alertedAt: 'desc' },
          select: { id: true, lat: true, lng: true, alertedAt: true },
        },
        locationUpdates: { take: 20, orderBy: { capturedAt: 'desc' } },
      },
    });
    if (!booking) throw new NotFoundException('Tracked booking not found');

    return {
      bookingId: booking.id,
      status: booking.status,
      safetyLayerOn: booking.safetyLayerOn,
      startDate: booking.startDate,
      endDate: booking.endDate,
      packageTitle: booking.package?.title,
      city: booking.package?.city?.name,
      guide: booking.guide,
      checkIns: booking.checkIns,
      activeSosEvents: booking.sosEvents,
      locationUpdates: booking.locationUpdates,
    };
  }

  // ─── Admin Operations ──────────────────────────────────────────────────────

  async getActiveTrips() {
    const [activeTrips, openSosEvents] = await Promise.all([
      this.prisma.booking.findMany({
        where: { status: { in: [BookingStatus.IN_PROGRESS, BookingStatus.CONFIRMED] } },
        orderBy: { startDate: 'asc' },
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          guide: { select: { id: true, name: true, whatsappNumber: true } },
          package: { select: { id: true, title: true, city: { select: { name: true } } } },
          checkIns: { orderBy: { completedAt: 'desc' } },
          sosEvents: { orderBy: { alertedAt: 'desc' } },
          locationUpdates: { take: 1, orderBy: { capturedAt: 'desc' } },
        },
      }),
      this.prisma.sosEvent.findMany({
        where: { resolvedAt: null },
        orderBy: { alertedAt: 'desc' },
        include: {
          booking: {
            select: {
              id: true,
              status: true,
              customer: { select: { id: true, name: true, phone: true } },
              guide: { select: { id: true, name: true, whatsappNumber: true } },
              package: { select: { title: true, city: { select: { name: true } } } },
            },
          },
        },
      }),
    ]);

    return { activeTrips, openSosEvents };
  }

  async resolveSosEvent(sosId: string, adminId?: string, notes?: string) {
    const existing = await this.prisma.sosEvent.findUnique({ where: { id: sosId } });
    if (!existing) throw new NotFoundException(`SOS Event '${sosId}' not found`);

    const resolved = await this.prisma.sosEvent.update({
      where: { id: sosId },
      data: {
        resolvedAt: new Date(),
        resolvedBy: adminId || 'admin',
        notes: notes?.trim() || existing.notes || 'Resolved by Operations Hub',
      },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'SOS_RESOLVED',
      entityType: 'SosEvent',
      entityId: sosId,
      metadata: { bookingId: existing.bookingId, notes },
    });

    return resolved;
  }
}
