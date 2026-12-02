import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { DiscountType, PackageTier } from '@prisma/client';

export interface CreatePromoCodeInput {
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minAmountPkr?: number | null;
  maxUses?: number | null;
  maxPerUser?: number;
  validFrom: string;
  validUntil: string;
  applicableTiers?: PackageTier[];
  isActive?: boolean;
}

@Injectable()
export class PromoCodesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async validateCode(
    code: string,
    amountPkr: number,
    options?: { tier?: PackageTier; userId?: string },
  ) {
    const cleanCode = (code || '').toUpperCase().trim();
    if (!cleanCode) {
      throw new BadRequestException('Promo code is required');
    }

    const promo = await this.prisma.promoCode.findUnique({
      where: { code: cleanCode },
    });

    if (!promo || !promo.isActive) {
      throw new BadRequestException('Invalid or inactive promo code');
    }

    const now = new Date();
    if (now < promo.validFrom || now > promo.validUntil) {
      throw new BadRequestException('Promo code has expired or is not yet active');
    }

    if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
      throw new BadRequestException('Promo code redemption limit reached');
    }

    if (
      options?.tier &&
      promo.applicableTiers.length > 0 &&
      !promo.applicableTiers.includes(options.tier)
    ) {
      throw new BadRequestException(
        `Promo code '${promo.code}' does not apply to ${options.tier} tier experiences`,
      );
    }

    if (options?.userId) {
      const priorUses = await this.prisma.promoUsage.count({
        where: { promoCodeId: promo.id, userId: options.userId },
      });
      if (priorUses >= promo.maxPerUser) {
        throw new BadRequestException('You have already redeemed this promo code');
      }
    }

    if (promo.minAmountPkr && amountPkr < promo.minAmountPkr) {
      throw new BadRequestException(
        `Minimum booking amount of PKR ${(promo.minAmountPkr / 100).toLocaleString()} required`,
      );
    }

    let discountPkr = 0;
    if (promo.discountType === DiscountType.PERCENTAGE) {
      discountPkr = Math.round((amountPkr * promo.discountValue) / 100);
    } else {
      discountPkr = promo.discountValue;
    }
    discountPkr = Math.min(amountPkr, Math.max(0, discountPkr));

    return {
      promoCodeId: promo.id,
      code: promo.code,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      discountPkr,
      finalAmountPkr: Math.max(0, amountPkr - discountPkr),
    };
  }

  async findAllAdmin() {
    return this.prisma.promoCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { usages: true, bookings: true } },
      },
    });
  }

  async create(input: CreatePromoCodeInput, adminId?: string) {
    const cleanCode = input.code.toUpperCase().trim();
    const existing = await this.prisma.promoCode.findUnique({ where: { code: cleanCode } });
    if (existing) {
      throw new ConflictException(`Promo code '${cleanCode}' already exists`);
    }

    if (input.discountType === DiscountType.PERCENTAGE && (input.discountValue <= 0 || input.discountValue > 90)) {
      throw new BadRequestException('Percentage discount must be between 1 and 90');
    }

    const created = await this.prisma.promoCode.create({
      data: {
        code: cleanCode,
        discountType: input.discountType,
        discountValue: input.discountValue,
        minAmountPkr: input.minAmountPkr ?? null,
        maxUses: input.maxUses ?? null,
        maxPerUser: input.maxPerUser ?? 1,
        validFrom: new Date(input.validFrom),
        validUntil: new Date(input.validUntil),
        applicableTiers: input.applicableTiers ?? [],
        isActive: input.isActive ?? true,
      },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PROMO_CODE_CREATE',
      entityType: 'PromoCode',
      entityId: created.id,
      metadata: { code: created.code },
    });

    return created;
  }

  async update(id: string, input: Partial<CreatePromoCodeInput>, adminId?: string) {
    const existing = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Promo code '${id}' not found`);

    const updated = await this.prisma.promoCode.update({
      where: { id },
      data: {
        ...(input.code !== undefined ? { code: input.code.toUpperCase().trim() } : {}),
        ...(input.discountType !== undefined ? { discountType: input.discountType } : {}),
        ...(input.discountValue !== undefined ? { discountValue: input.discountValue } : {}),
        ...(input.minAmountPkr !== undefined ? { minAmountPkr: input.minAmountPkr } : {}),
        ...(input.maxUses !== undefined ? { maxUses: input.maxUses } : {}),
        ...(input.maxPerUser !== undefined ? { maxPerUser: input.maxPerUser } : {}),
        ...(input.validFrom !== undefined ? { validFrom: new Date(input.validFrom) } : {}),
        ...(input.validUntil !== undefined ? { validUntil: new Date(input.validUntil) } : {}),
        ...(input.applicableTiers !== undefined
          ? { applicableTiers: input.applicableTiers }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PROMO_CODE_UPDATE',
      entityType: 'PromoCode',
      entityId: id,
    });

    return updated;
  }

  async remove(id: string, adminId?: string) {
    const existing = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Promo code '${id}' not found`);

    await this.prisma.promoCode.delete({ where: { id } });
    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PROMO_CODE_DELETE',
      entityType: 'PromoCode',
      entityId: id,
    });

    return { deleted: true, id };
  }
}
