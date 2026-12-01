import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../common/crypto.service';
import { AuditService } from '../common/audit.service';

export interface EmergencyContactInput {
  name: string;
  relationship: string;
  phone: string;
  whatsapp?: string;
}

export interface UpdateProfileInput {
  name?: string;
  phone?: string;
  country?: string;
  avatarUrl?: string;
  dietaryPreferences?: string[];
  mobilityNotes?: string;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
    private readonly auditService: AuditService,
  ) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        country: true,
        avatarUrl: true,
        dietaryPreferences: true,
        mobilityNotes: true,
        emergencyContactEnc: true,
        referralCode: true,
        walletCreditPkr: true,
        emailVerified: true,
        createdAt: true,
        deletedAt: true,
      },
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException('User profile not found');
    }

    let emergencyContact: EmergencyContactInput | null = null;
    if (user.emergencyContactEnc) {
      try {
        emergencyContact = JSON.parse(
          this.cryptoService.decrypt(user.emergencyContactEnc),
        );
      } catch {
        emergencyContact = null;
      }
    }

    const { emergencyContactEnc: _enc, deletedAt: _del, ...safe } = user;
    return { ...safe, emergencyContact };
  }

  async updateProfile(userId: string, data: UpdateProfileInput, ipAddress?: string) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('User profile not found');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.phone !== undefined ? { phone: data.phone.trim() } : {}),
        ...(data.country !== undefined ? { country: data.country.trim() } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        ...(data.dietaryPreferences !== undefined
          ? { dietaryPreferences: data.dietaryPreferences }
          : {}),
        ...(data.mobilityNotes !== undefined
          ? { mobilityNotes: data.mobilityNotes.trim() }
          : {}),
      },
    });

    await this.auditService.log({
      actorType: 'USER',
      actorId: userId,
      action: 'PROFILE_UPDATE',
      entityType: 'User',
      entityId: userId,
      ipAddress,
    });

    return this.findById(userId);
  }

  async updateEmergencyContact(
    userId: string,
    contact: EmergencyContactInput,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('User profile not found');
    }

    const encrypted = this.cryptoService.encrypt(JSON.stringify(contact));

    await this.prisma.user.update({
      where: { id: userId },
      data: { emergencyContactEnc: encrypted },
    });

    await this.auditService.log({
      actorType: 'USER',
      actorId: userId,
      action: 'EMERGENCY_CONTACT_UPDATE',
      entityType: 'User',
      entityId: userId,
      ipAddress,
    });

    return { updated: true, emergencyContact: contact };
  }

  async softDelete(userId: string, ipAddress?: string) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('User profile not found');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { deletedAt: new Date() },
      }),
      this.prisma.session.deleteMany({ where: { userId } }),
    ]);

    await this.auditService.log({
      actorType: 'USER',
      actorId: userId,
      action: 'USER_SOFT_DELETE',
      entityType: 'User',
      entityId: userId,
      ipAddress,
    });

    return { deleted: true };
  }
}
