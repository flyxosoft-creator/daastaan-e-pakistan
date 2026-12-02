import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';

@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async subscribe(email: string, gdprConsent = false, userId?: string) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new BadRequestException('Valid email address is required');
    }

    return this.prisma.newsletterSubscriber.upsert({
      where: { email: cleanEmail },
      update: {
        isActive: true,
        unsubscribedAt: null,
        gdprConsent: Boolean(gdprConsent),
        ...(userId ? { userId } : {}),
      },
      create: {
        email: cleanEmail,
        gdprConsent: Boolean(gdprConsent),
        isActive: true,
        ...(userId ? { userId } : {}),
      },
    });
  }

  async unsubscribe(token: string) {
    if (!token || !token.trim()) {
      throw new BadRequestException('Unsubscribe token is required');
    }
    return this.prisma.newsletterSubscriber.updateMany({
      where: { unsubToken: token.trim() },
      data: { isActive: false, unsubscribedAt: new Date() },
    });
  }

  async findAllAdmin(filters?: { activeOnly?: boolean }) {
    const where: any = {};
    if (filters?.activeOnly) where.isActive = true;

    const [items, totalCount, activeCount] = await Promise.all([
      this.prisma.newsletterSubscriber.findMany({
        where,
        orderBy: { subscribedAt: 'desc' },
      }),
      this.prisma.newsletterSubscriber.count(),
      this.prisma.newsletterSubscriber.count({ where: { isActive: true } }),
    ]);

    return { items, totalCount, activeCount };
  }

  async removeAdmin(id: string, adminId?: string) {
    const existing = await this.prisma.newsletterSubscriber.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Subscriber '${id}' not found`);

    await this.prisma.newsletterSubscriber.delete({ where: { id } });
    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'NEWSLETTER_SUBSCRIBER_DELETED',
      entityType: 'NewsletterSubscriber',
      entityId: id,
    });
    return { deleted: true, id };
  }
}
