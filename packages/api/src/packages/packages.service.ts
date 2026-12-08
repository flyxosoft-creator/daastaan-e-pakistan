import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { PackageTier, PackageStatus } from '@prisma/client';

export interface CatalogFilterParams {
  city?: string;
  tier?: PackageTier;
  duration?: string;
  search?: string;
  page?: number;
  limit?: number;
  sort?: 'popular' | 'rating' | 'newest';
}

export interface CreatePackageInput {
  slug: string;
  title: string;
  tier: PackageTier;
  cityId: string;
  durationHours?: number | null;
  durationDays?: number | null;
  minParty?: number;
  maxParty?: number;
  basePricePkr: number;
  description: string;
  included: string[];
  excluded: string[];
  itinerary: any;
  images: string[];
  isFeatured?: boolean;
  status?: PackageStatus;
  seoTitle?: string;
  seoDescription?: string;
}

export interface CreateAddOnInput {
  name: string;
  description: string;
  pricePkr: number;
  isActive?: boolean;
}

@Injectable()
export class PackagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(params: CatalogFilterParams) {
    const {
      city,
      tier,
      duration,
      search,
      page = 1,
      limit = 12,
      sort = 'popular',
    } = params;

    const where: any = {
      status: PackageStatus.PUBLISHED,
    };

    if (city) {
      where.city = { slug: city.toLowerCase().trim() };
    }

    if (tier) {
      where.tier = tier;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (duration === 'half-day') {
      where.durationHours = { lte: 4 };
    } else if (duration === 'full-day') {
      where.durationHours = { gt: 4 };
    } else if (duration === 'multi-day') {
      where.durationDays = { gte: 1 };
    }

    let orderBy: any = { bookingCount: 'desc' };
    if (sort === 'rating') {
      orderBy = { rating: 'desc' };
    } else if (sort === 'newest') {
      orderBy = { createdAt: 'desc' };
    }

    const [total, packages] = await Promise.all([
      this.prisma.package.count({ where }),
      this.prisma.package.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          slug: true,
          title: true,
          tier: true,
          durationHours: true,
          durationDays: true,
          minParty: true,
          maxParty: true,
          rating: true,
          reviewCount: true,
          images: true,
          description: true,
          city: {
            select: { name: true, slug: true },
          },
          // basePricePkr deliberately excluded on catalog card per FR-016
        },
      }),
    ]);

    return {
      packages,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findFeatured(limit = 6) {
    return this.prisma.package.findMany({
      where: {
        status: PackageStatus.PUBLISHED,
        isFeatured: true,
      },
      take: limit,
      select: {
        id: true,
        slug: true,
        title: true,
        tier: true,
        durationHours: true,
        durationDays: true,
        minParty: true,
        maxParty: true,
        rating: true,
        reviewCount: true,
        images: true,
        description: true,
        city: {
          select: { name: true, slug: true },
        },
      },
    });
  }

  async findBySlug(slug: string) {
    const pkg = await this.prisma.package.findUnique({
      where: { slug },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        addOns: { where: { isActive: true } },
        reviews: {
          where: { status: 'APPROVED' },
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            rating: true,
            title: true,
            body: true,
            createdAt: true,
            customer: { select: { name: true, country: true } },
          },
        },
      },
    });

    if (!pkg || pkg.status !== PackageStatus.PUBLISHED) {
      throw new NotFoundException(`Tour package '${slug}' not found`);
    }

    const featuredGuide = await this.prisma.guide
      .findFirst({
        where: {
          cityId: pkg.cityId,
          status: 'ACTIVE',
          isVerified: true,
        },
        orderBy: { rating: 'desc' },
        select: {
          id: true,
          name: true,
          gender: true,
          avatarUrl: true,
          rating: true,
          reviewCount: true,
          languages: true,
          specialities: true,
          bio: true,
        },
      })
      .catch(() => null);

    return {
      ...pkg,
      ...(featuredGuide ? { guide: featuredGuide } : {}),
    };
  }

  // ─── Admin CMS CRUD ──────────────────────────────────────────────────────────

  async findAllAdmin(filters?: { status?: PackageStatus; cityId?: string; search?: string }) {
    const where: any = {};
    if (filters?.status) where.status = filters.status;
    if (filters?.cityId) where.cityId = filters.cityId;
    if (filters?.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { slug: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.package.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        addOns: true,
        _count: { select: { bookings: true, reviews: true } },
      },
    });
  }

  async findByIdAdmin(id: string) {
    const pkg = await this.prisma.package.findUnique({
      where: { id },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        addOns: true,
      },
    });
    if (!pkg) throw new NotFoundException(`Package '${id}' not found`);
    return pkg;
  }

  async create(input: CreatePackageInput, adminId?: string) {
    const slug = input.slug.toLowerCase().trim().replace(/\s+/g, '-');
    const existing = await this.prisma.package.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException(`Package with slug '${slug}' already exists`);
    }

    const city = await this.prisma.city.findUnique({ where: { id: input.cityId } });
    if (!city) {
      throw new BadRequestException(`City '${input.cityId}' does not exist`);
    }

    if (input.basePricePkr <= 0) {
      throw new BadRequestException('basePricePkr must be positive');
    }

    const created = await this.prisma.package.create({
      data: {
        slug,
        title: input.title.trim(),
        tier: input.tier,
        cityId: input.cityId,
        durationHours: input.durationHours ?? null,
        durationDays: input.durationDays ?? null,
        minParty: input.minParty ?? 1,
        maxParty: input.maxParty ?? 12,
        basePricePkr: input.basePricePkr,
        description: input.description,
        included: input.included ?? [],
        excluded: input.excluded ?? [],
        itinerary: input.itinerary ?? [],
        images: input.images ?? [],
        isFeatured: Boolean(input.isFeatured),
        status: input.status ?? PackageStatus.DRAFT,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
      },
      include: { city: { select: { id: true, name: true, slug: true } }, addOns: true },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PACKAGE_CREATE',
      entityType: 'Package',
      entityId: created.id,
      metadata: { slug: created.slug, title: created.title },
    });

    return created;
  }

  async update(id: string, input: Partial<CreatePackageInput>, adminId?: string) {
    const existing = await this.prisma.package.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Package '${id}' not found`);

    const updated = await this.prisma.package.update({
      where: { id },
      data: {
        ...(input.slug !== undefined
          ? { slug: input.slug.toLowerCase().trim().replace(/\s+/g, '-') }
          : {}),
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.tier !== undefined ? { tier: input.tier } : {}),
        ...(input.cityId !== undefined ? { cityId: input.cityId } : {}),
        ...(input.durationHours !== undefined ? { durationHours: input.durationHours } : {}),
        ...(input.durationDays !== undefined ? { durationDays: input.durationDays } : {}),
        ...(input.minParty !== undefined ? { minParty: input.minParty } : {}),
        ...(input.maxParty !== undefined ? { maxParty: input.maxParty } : {}),
        ...(input.basePricePkr !== undefined ? { basePricePkr: input.basePricePkr } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.included !== undefined ? { included: input.included } : {}),
        ...(input.excluded !== undefined ? { excluded: input.excluded } : {}),
        ...(input.itinerary !== undefined ? { itinerary: input.itinerary } : {}),
        ...(input.images !== undefined ? { images: input.images } : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined
          ? { seoDescription: input.seoDescription }
          : {}),
      },
      include: { city: { select: { id: true, name: true, slug: true } }, addOns: true },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PACKAGE_UPDATE',
      entityType: 'Package',
      entityId: id,
    });

    return updated;
  }

  async remove(id: string, adminId?: string) {
    const existing = await this.prisma.package.findUnique({
      where: { id },
      include: { _count: { select: { bookings: true } } },
    });
    if (!existing) throw new NotFoundException(`Package '${id}' not found`);

    if (existing._count.bookings > 0) {
      // Soft-archive to DRAFT if bookings reference this package
      const archived = await this.prisma.package.update({
        where: { id },
        data: { status: PackageStatus.DRAFT },
      });
      await this.auditService.log({
        actorType: 'ADMIN',
        actorId: adminId,
        action: 'PACKAGE_ARCHIVE',
        entityType: 'Package',
        entityId: id,
      });
      return { archived: true, package: archived };
    }

    await this.prisma.package.delete({ where: { id } });
    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PACKAGE_DELETE',
      entityType: 'Package',
      entityId: id,
    });
    return { deleted: true, id };
  }

  async addAddOn(packageId: string, input: CreateAddOnInput, adminId?: string) {
    const pkg = await this.prisma.package.findUnique({ where: { id: packageId } });
    if (!pkg) throw new NotFoundException(`Package '${packageId}' not found`);
    if (input.pricePkr < 0) throw new BadRequestException('Add-on price cannot be negative');

    const addon = await this.prisma.addOn.create({
      data: {
        packageId,
        name: input.name.trim(),
        description: input.description.trim(),
        pricePkr: input.pricePkr,
        isActive: input.isActive ?? true,
      },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'ADDON_CREATE',
      entityType: 'AddOn',
      entityId: addon.id,
      metadata: { packageId },
    });

    return addon;
  }

  async updateAddOn(addonId: string, input: Partial<CreateAddOnInput>) {
    const existing = await this.prisma.addOn.findUnique({ where: { id: addonId } });
    if (!existing) throw new NotFoundException(`AddOn '${addonId}' not found`);

    return this.prisma.addOn.update({
      where: { id: addonId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description.trim() } : {}),
        ...(input.pricePkr !== undefined ? { pricePkr: input.pricePkr } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  }

  async deleteAddOn(addonId: string) {
    const existing = await this.prisma.addOn.findUnique({ where: { id: addonId } });
    if (!existing) throw new NotFoundException(`AddOn '${addonId}' not found`);
    await this.prisma.addOn.delete({ where: { id: addonId } });
    return { deleted: true, id: addonId };
  }
}
