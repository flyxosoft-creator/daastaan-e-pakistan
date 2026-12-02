import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../common/crypto.service';
import { AuditService } from '../common/audit.service';
import { GuideStatus, Gender, PoliceStatus } from '@prisma/client';

export interface CreateGuideInput {
  name: string;
  bio: string;
  gender: Gender;
  languages: string[];
  specialities: string[];
  avatarUrl?: string;
  cnic: string;
  cityId: string;
  whatsappNumber?: string;
}

export interface VerifyGuideInput {
  policeStatus: PoliceStatus;
  status: GuideStatus;
  notes?: string;
}

@Injectable()
export class GuidesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
    private readonly auditService: AuditService,
  ) {}

  private maskCnic(encrypted: string): string {
    try {
      const plain = this.cryptoService.decrypt(encrypted);
      if (plain.length >= 6) {
        return `${plain.slice(0, 5)}-*******-${plain.slice(-1)}`;
      }
    } catch {
      // ignore placeholder values
    }
    return '35202-*******-*';
  }

  async findAvailable(cityId?: string, genderPref?: Gender, dateStr?: string) {
    const where: any = {
      status: GuideStatus.ACTIVE,
    };

    if (cityId) {
      where.cityId = cityId;
    }

    if (genderPref) {
      where.gender = genderPref;
    }

    if (dateStr) {
      const targetDate = new Date(dateStr);
      if (!Number.isNaN(targetDate.getTime())) {
        where.availabilities = {
          none: {
            date: targetDate,
            isBlocked: true,
          },
        };
      }
    }

    return this.prisma.guide.findMany({
      where,
      orderBy: { rating: 'desc' },
      select: {
        id: true,
        name: true,
        gender: true,
        avatarUrl: true,
        rating: true,
        reviewCount: true,
        specialities: true,
        languages: true,
        bio: true,
        isVerified: true,
        city: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async findFeatured(limit = 6) {
    return this.prisma.guide.findMany({
      where: {
        status: GuideStatus.ACTIVE,
        isVerified: true,
      },
      take: limit,
      orderBy: { rating: 'desc' },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        rating: true,
        specialities: true,
        city: { select: { name: true } },
      },
    });
  }

  // ─── Admin Vetting & Management ─────────────────────────────────────────────

  async findAllAdmin(filters?: { status?: GuideStatus; cityId?: string }) {
    const where: any = {};
    if (filters?.status) where.status = filters.status;
    if (filters?.cityId) where.cityId = filters.cityId;

    const guides = await this.prisma.guide.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        _count: { select: { bookings: true } },
      },
    });

    return guides.map((g) => {
      const { cnicEncrypted, ...rest } = g;
      return {
        ...rest,
        cnicMasked: this.maskCnic(cnicEncrypted),
        completedTours: g._count.bookings,
      };
    });
  }

  async findByIdAdmin(id: string) {
    const guide = await this.prisma.guide.findUnique({
      where: { id },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        availabilities: { orderBy: { date: 'asc' }, take: 30 },
        _count: { select: { bookings: true } },
      },
    });
    if (!guide) throw new NotFoundException(`Guide '${id}' not found`);

    const { cnicEncrypted, ...rest } = guide;
    return {
      ...rest,
      cnicMasked: this.maskCnic(cnicEncrypted),
    };
  }

  async create(input: CreateGuideInput, adminId?: string) {
    const city = await this.prisma.city.findUnique({ where: { id: input.cityId } });
    if (!city) throw new BadRequestException(`City '${input.cityId}' not found`);

    const cleanCnic = (input.cnic || '').trim();
    if (cleanCnic.length < 7) {
      throw new BadRequestException('Valid national CNIC number is required');
    }

    const cnicEncrypted = this.cryptoService.encrypt(cleanCnic);

    const created = await this.prisma.guide.create({
      data: {
        name: input.name.trim(),
        bio: input.bio.trim(),
        gender: input.gender,
        languages: input.languages ?? ['Urdu', 'English'],
        specialities: input.specialities ?? [],
        avatarUrl:
          input.avatarUrl ||
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=300&auto=format&fit=crop',
        cnicEncrypted,
        policeStatus: PoliceStatus.PENDING,
        status: GuideStatus.PENDING,
        isVerified: false,
        cityId: input.cityId,
        whatsappNumber: input.whatsappNumber?.trim() || null,
      },
      include: { city: { select: { id: true, name: true } } },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'GUIDE_CREATE',
      entityType: 'Guide',
      entityId: created.id,
      metadata: { name: created.name, cityId: created.cityId },
    });

    const { cnicEncrypted: _enc, ...safe } = created;
    return { ...safe, cnicMasked: this.maskCnic(cnicEncrypted) };
  }

  async update(id: string, input: Partial<CreateGuideInput>, adminId?: string) {
    const existing = await this.prisma.guide.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Guide '${id}' not found`);

    const data: any = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.bio !== undefined) data.bio = input.bio.trim();
    if (input.gender !== undefined) data.gender = input.gender;
    if (input.languages !== undefined) data.languages = input.languages;
    if (input.specialities !== undefined) data.specialities = input.specialities;
    if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl;
    if (input.cityId !== undefined) data.cityId = input.cityId;
    if (input.whatsappNumber !== undefined) data.whatsappNumber = input.whatsappNumber;
    if (input.cnic !== undefined && input.cnic.trim().length >= 7) {
      data.cnicEncrypted = this.cryptoService.encrypt(input.cnic.trim());
    }

    const updated = await this.prisma.guide.update({
      where: { id },
      data,
      include: { city: { select: { id: true, name: true } } },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'GUIDE_UPDATE',
      entityType: 'Guide',
      entityId: id,
    });

    const { cnicEncrypted, ...safe } = updated;
    return { ...safe, cnicMasked: this.maskCnic(cnicEncrypted) };
  }

  async verifyAndSetStatus(id: string, input: VerifyGuideInput, adminId?: string) {
    const existing = await this.prisma.guide.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Guide '${id}' not found`);

    const isVerified =
      input.policeStatus === PoliceStatus.CLEARED &&
      (input.status === GuideStatus.VERIFIED || input.status === GuideStatus.ACTIVE);

    const updated = await this.prisma.guide.update({
      where: { id },
      data: {
        policeStatus: input.policeStatus,
        status: input.status,
        isVerified,
      },
      include: { city: { select: { id: true, name: true } } },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'GUIDE_VERIFICATION_UPDATE',
      entityType: 'Guide',
      entityId: id,
      metadata: {
        policeStatus: input.policeStatus,
        status: input.status,
        notes: input.notes,
      },
    });

    const { cnicEncrypted, ...safe } = updated;
    return { ...safe, cnicMasked: this.maskCnic(cnicEncrypted) };
  }

  async setDateAvailability(
    guideId: string,
    dateStr: string,
    isBlocked: boolean,
    adminId?: string,
  ) {
    const existing = await this.prisma.guide.findUnique({ where: { id: guideId } });
    if (!existing) throw new NotFoundException(`Guide '${guideId}' not found`);

    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    const record = await this.prisma.guideAvailability.upsert({
      where: { guideId_date: { guideId, date } },
      create: { guideId, date, isBlocked },
      update: { isBlocked },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'GUIDE_AVAILABILITY_UPDATE',
      entityType: 'Guide',
      entityId: guideId,
      metadata: { date: dateStr, isBlocked },
    });

    return record;
  }
}
