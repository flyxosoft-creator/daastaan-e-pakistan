import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateCityInput {
  name: string;
  slug: string;
  heroImage: string;
  introCopy: string;
  seoTitle: string;
  seoDescription: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateCityInput {
  name?: string;
  slug?: string;
  heroImage?: string;
  introCopy?: string;
  seoTitle?: string;
  seoDescription?: string;
  isActive?: boolean;
  sortOrder?: number;
}

@Injectable()
export class CitiesService {
  constructor(private prisma: PrismaService) {}

  async findAll(onlyActive = true) {
    return this.prisma.city.findMany({
      where: onlyActive ? { isActive: true } : undefined,
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: { packages: true, guides: true },
        },
      },
    });
  }

  async findBySlug(slug: string) {
    const city = await this.prisma.city.findUnique({
      where: { slug },
      include: {
        packages: {
          where: { status: 'PUBLISHED' },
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
          },
        },
        guides: {
          where: { status: 'ACTIVE' },
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            rating: true,
            specialities: true,
            gender: true,
          },
        },
      },
    });

    if (!city) throw new NotFoundException(`City '${slug}' not found`);
    return city;
  }

  async create(input: CreateCityInput) {
    const slug = input.slug.toLowerCase().trim();
    const existing = await this.prisma.city.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException(`City with slug '${slug}' already exists`);
    }

    return this.prisma.city.create({
      data: {
        name: input.name.trim(),
        slug,
        heroImage: input.heroImage,
        introCopy: input.introCopy,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        isActive: input.isActive ?? false,
        sortOrder: input.sortOrder ?? 0,
      },
    });
  }

  async update(id: string, input: UpdateCityInput) {
    const existing = await this.prisma.city.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`City '${id}' not found`);

    return this.prisma.city.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.slug !== undefined ? { slug: input.slug.toLowerCase().trim() } : {}),
        ...(input.heroImage !== undefined ? { heroImage: input.heroImage } : {}),
        ...(input.introCopy !== undefined ? { introCopy: input.introCopy } : {}),
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined
          ? { seoDescription: input.seoDescription }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.city.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`City '${id}' not found`);

    return this.prisma.city.delete({ where: { id } });
  }
}
