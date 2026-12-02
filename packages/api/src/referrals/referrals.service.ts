import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';

const REFERRAL_BONUS_PKR_PAISA = 50000; // PKR 500

@Injectable()
export class ReferralsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async applyReferralCode(code: string, newUserId: string) {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode) {
      throw new BadRequestException('Referral code is required');
    }

    const referrer = await this.prisma.user.findUnique({
      where: { referralCode: cleanCode },
    });

    if (!referrer || referrer.id === newUserId) {
      throw new BadRequestException('Invalid referral code');
    }

    const existing = await this.prisma.referral.findUnique({
      where: { refereeId: newUserId },
    });
    if (existing) {
      throw new ConflictException('A referral code has already been applied to your account');
    }

    const created = await this.prisma.referral.create({
      data: {
        referrerId: referrer.id,
        refereeId: newUserId,
        creditEarnedPkr: REFERRAL_BONUS_PKR_PAISA,
        isCompleted: false,
      },
      include: {
        referrer: { select: { id: true, name: true, referralCode: true } },
      },
    });

    await this.auditService.log({
      actorType: 'USER',
      actorId: newUserId,
      action: 'REFERRAL_APPLIED',
      entityType: 'Referral',
      entityId: created.id,
      metadata: { referrerId: referrer.id, code: cleanCode },
    });

    return created;
  }

  /**
   * Awards wallet credit to both referrer and referee on the referee's first confirmed booking.
   * Idempotent via isCompleted check inside a transaction.
   */
  async completeReferralForBooking(customerId: string) {
    const referral = await this.prisma.referral.findUnique({
      where: { refereeId: customerId },
    });
    if (!referral || referral.isCompleted) {
      return null;
    }

    const reward = referral.creditEarnedPkr || REFERRAL_BONUS_PKR_PAISA;

    const completed = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.referral.update({
        where: { id: referral.id },
        data: { isCompleted: true, completedAt: new Date() },
      });
      await tx.user.update({
        where: { id: referral.referrerId },
        data: { walletCreditPkr: { increment: reward } },
      });
      await tx.user.update({
        where: { id: referral.refereeId },
        data: { walletCreditPkr: { increment: reward } },
      });
      return updated;
    });

    await this.auditService.log({
      actorType: 'SYSTEM',
      action: 'REFERRAL_REWARD_CREDITED',
      entityType: 'Referral',
      entityId: referral.id,
      metadata: { referrerId: referral.referrerId, refereeId: referral.refereeId, reward },
    });

    return completed;
  }

  async getMyReferrals(userId: string) {
    const [user, referrals] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { referralCode: true, walletCreditPkr: true },
      }),
      this.prisma.referral.findMany({
        where: { referrerId: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          referee: { select: { name: true, createdAt: true } },
        },
      }),
    ]);

    return {
      referralCode: user?.referralCode || null,
      walletCreditPkr: user?.walletCreditPkr || 0,
      referrals,
    };
  }
}
