import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import * as bcrypt from 'bcrypt'
import * as crypto from 'crypto'
import { AdminRole } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CryptoService } from '../common/crypto.service'
import { AuditService } from '../common/audit.service'
import { NotificationsService } from '../notifications/notifications.service'
import { SignupDto } from './dto/signup.dto'

const BCRYPT_ROUNDS = 12
const MAX_LOGIN_ATTEMPTS = 5
const ADMIN_MAX_LOGIN_ATTEMPTS = 3
const ADMIN_LOCKOUT_WINDOW_MINUTES = 30
const LOCKOUT_WINDOW_MINUTES = 15
const SESSION_TTL_DAYS = 7
const REMEMBER_SESSION_TTL_DAYS = 30
const EMAIL_VERIFY_TTL_HOURS = 24
const PASSWORD_RESET_TTL_HOURS = 1

const COMMON_BREACHED_PASSWORDS = new Set([
  'password',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'admin123',
  'welcome123',
  'pakistan123',
  'letmein123',
  'abc123456',
])

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly cryptoService: CryptoService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ─── Signup ──────────────────────────────────────────────────────────────────

  async signup(dto: SignupDto, ipAddress?: string) {
    if (COMMON_BREACHED_PASSWORDS.has((dto.password || '').toLowerCase().trim())) {
      throw new BadRequestException(
        'This password appears in known data breaches. Please choose a stronger passphrase.',
      )
    }
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    })
    if (existing) {
      throw new ConflictException('An account with this email already exists')
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS)
    const referralCode = await this.generateUniqueReferralCode(dto.name)

    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase().trim(),
        name: dto.name.trim(),
        passwordHash,
        referralCode,
        acceptedTermsAt: new Date(),
      },
    })

    // If they came with a referral code, apply it
    if (dto.referralCode) {
      await this.applyReferralCode(dto.referralCode, user.id).catch(() => {})
    }

    // Send verification email
    await this.sendVerificationEmail(user.id)

    const sessionToken = await this.createSession(user.id, false)

    await this.auditService.log({
      actorType: 'USER',
      actorId: user.id,
      action: 'USER_SIGNUP',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    })

    return { user: this.sanitiseUser(user), sessionToken }
  }

  // ─── Login ───────────────────────────────────────────────────────────────────

  async login(
    email: string,
    password: string,
    rememberMe = false,
    ipAddress?: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    })

    if (!user) {
      throw new UnauthorizedException('Invalid email or password')
    }

    if (user.deletedAt) {
      throw new UnauthorizedException('Account has been deactivated')
    }

    // Lockout check
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remaining = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000,
      )
      throw new UnauthorizedException(
        `Account locked. Try again in ${remaining} minute(s)`,
      )
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        'This account uses social login. Please sign in with Google.',
      )
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash)
    if (!passwordValid) {
      await this.incrementLoginAttempt(email)
      throw new UnauthorizedException('Invalid email or password')
    }

    // Reset login attempts on success
    await this.prisma.user.update({
      where: { id: user.id },
      data: { loginAttempts: 0, lockedUntil: null },
    })

    const sessionToken = await this.createSession(user.id, rememberMe)

    await this.auditService.log({
      actorType: 'USER',
      actorId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    })

    return { user: this.sanitiseUser(user), sessionToken }
  }

  // ─── Google Login ─────────────────────────────────────────────────────────────

  async googleLogin(
    profile: {
      googleId: string
      email: string
      name: string
      avatarUrl?: string
    },
    ipAddress?: string,
  ) {
    if (!profile?.email) {
      throw new BadRequestException('Google profile did not include an email address')
    }

    const normalizedEmail = profile.email.toLowerCase().trim()

    let user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { googleId: profile.googleId },
          { email: normalizedEmail },
        ],
      },
    })

    if (!user) {
      const referralCode = await this.generateUniqueReferralCode(profile.name)
      user = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          name: profile.name,
          googleId: profile.googleId,
          avatarUrl: profile.avatarUrl ?? null,
          emailVerified: true,
          referralCode,
          acceptedTermsAt: new Date(),
        },
      })
      await this.notificationsService.sendWelcomeEmail(user.id)
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: profile.googleId,
          avatarUrl: user.avatarUrl ?? profile.avatarUrl ?? null,
          emailVerified: true,
        },
      })
    }

    const sessionToken = await this.createSession(user.id, false)

    await this.auditService.log({
      actorType: 'USER',
      actorId: user.id,
      action: 'USER_GOOGLE_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    })

    return { user: this.sanitiseUser(user), sessionToken }
  }

  // ─── Admin Login, Invites & TOTP 2FA ────────────────────────────────────────

  private generateBase32Secret(byteLen = 20): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
    const bytes = crypto.randomBytes(byteLen)
    let bits = 0
    let value = 0
    let out = ''
    for (const byte of bytes) {
      value = (value << 8) | byte
      bits += 8
      while (bits >= 5) {
        out += alphabet[(value >>> (bits - 5)) & 31]
        bits -= 5
      }
    }
    if (bits > 0) out += alphabet[(value << (5 - bits)) & 31]
    return out
  }

  private decodeBase32(secret: string): Buffer {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
    const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '')
    let bits = 0
    let value = 0
    const out: number[] = []
    for (const ch of clean) {
      const idx = alphabet.indexOf(ch)
      if (idx === -1) continue
      value = (value << 5) | idx
      bits += 5
      if (bits >= 8) {
        out.push((value >>> (bits - 8)) & 0xff)
        bits -= 8
      }
    }
    return Buffer.from(out)
  }

  computeTotpCode(secret: string, counterOffset = 0): string {
    const key = this.decodeBase32(secret)
    const step = Math.floor(Date.now() / 1000 / 30) + counterOffset
    const buf = Buffer.alloc(8)
    buf.writeBigUInt64BE(BigInt(step))
    const hmac = crypto.createHmac('sha1', key).update(buf).digest()
    const offset = hmac[hmac.length - 1] & 0x0f
    const binary =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)
    return String(binary % 1_000_000).padStart(6, '0')
  }

  verifyTotpCode(secret: string, code: string): boolean {
    const clean = (code || '').trim()
    if (!/^\d{6}$/.test(clean)) return false
    for (const offset of [-1, 0, 1]) {
      const expected = this.computeTotpCode(secret, offset)
      if (crypto.timingSafeEqual(Buffer.from(clean), Buffer.from(expected))) {
        return true
      }
    }
    return false
  }

  async adminLogin(
    email: string,
    password: string,
    ipAddress?: string,
    totpCode?: string,
  ) {
    const normalizedEmail = email.toLowerCase().trim()
    const admin = await this.prisma.adminUser.findUnique({
      where: { email: normalizedEmail },
    })

    if (!admin || !admin.isActive) {
      throw new UnauthorizedException('Invalid admin credentials or inactive account')
    }

    // FR-136: Lock admin login for 30 minutes after 3 failed attempts within 30 minutes
    const lockoutSince = new Date(
      Date.now() - ADMIN_LOCKOUT_WINDOW_MINUTES * 60 * 1000,
    )
    const recentFailures = this.prisma.auditLog?.findMany
      ? await this.prisma.auditLog
          .findMany({
            where: {
              actorType: 'ADMIN',
              actorId: admin.id,
              action: { in: ['ADMIN_LOGIN_FAILED', 'ADMIN_LOGIN'] },
              createdAt: { gte: lockoutSince },
            },
            orderBy: { createdAt: 'desc' },
            take: ADMIN_MAX_LOGIN_ATTEMPTS + 1,
          })
          .catch(() => [])
      : []
    let consecutiveFailures = 0
    for (const row of recentFailures) {
      if (row.action === 'ADMIN_LOGIN') break
      if (row.action === 'ADMIN_LOGIN_FAILED') consecutiveFailures++
    }
    if (consecutiveFailures >= ADMIN_MAX_LOGIN_ATTEMPTS) {
      throw new UnauthorizedException(
        `Admin account temporarily locked after repeated failures. Try again in ${ADMIN_LOCKOUT_WINDOW_MINUTES} minutes.`,
      )
    }

    const passwordValid = await bcrypt.compare(password, admin.passwordHash)
    if (!passwordValid) {
      await this.auditService.log({
        actorType: 'ADMIN',
        actorId: admin.id,
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'AdminUser',
        entityId: admin.id,
        ipAddress,
      })
      throw new UnauthorizedException('Invalid admin credentials')
    }

    if (admin.twoFaEnabled) {
      if (!totpCode) {
        throw new UnauthorizedException('2FA_REQUIRED')
      }
      if (!admin.twoFaSecret || !this.verifyTotpCode(admin.twoFaSecret, totpCode)) {
        throw new UnauthorizedException('Invalid 2FA authenticator code')
      }
    }

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    })

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: admin.id,
      action: 'ADMIN_LOGIN',
      entityType: 'AdminUser',
      entityId: admin.id,
      ipAddress,
    })

    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      twoFaEnabled: admin.twoFaEnabled,
      isAdmin: true,
    }
  }

  async setupAdmin2fa(adminId: string) {
    const admin = await this.prisma.adminUser.findUnique({ where: { id: adminId } })
    if (!admin) throw new NotFoundException('Admin account not found')

    const secret = this.generateBase32Secret()
    await this.prisma.adminUser.update({
      where: { id: adminId },
      data: { twoFaSecret: secret, twoFaEnabled: false },
    })

    const issuer = encodeURIComponent('Daastaan-e-Pakistan Admin')
    const account = encodeURIComponent(admin.email)
    return {
      secret,
      otpauthUrl: `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&digits=6&period=30`,
    }
  }

  async enableAdmin2fa(adminId: string, totpCode: string) {
    const admin = await this.prisma.adminUser.findUnique({ where: { id: adminId } })
    if (!admin || !admin.twoFaSecret) {
      throw new BadRequestException('Initialize 2FA setup before enabling')
    }
    if (!this.verifyTotpCode(admin.twoFaSecret, totpCode)) {
      throw new BadRequestException('Invalid 6-digit verification code')
    }

    await this.prisma.adminUser.update({
      where: { id: adminId },
      data: { twoFaEnabled: true },
    })
    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'ADMIN_2FA_ENABLED',
      entityType: 'AdminUser',
      entityId: adminId,
    })
    return { twoFaEnabled: true }
  }

  async disableAdmin2fa(adminId: string, totpCode: string) {
    const admin = await this.prisma.adminUser.findUnique({ where: { id: adminId } })
    if (!admin || !admin.twoFaEnabled || !admin.twoFaSecret) {
      throw new BadRequestException('2FA is not currently enabled')
    }
    if (!this.verifyTotpCode(admin.twoFaSecret, totpCode)) {
      throw new UnauthorizedException('Invalid 6-digit authenticator code')
    }

    await this.prisma.adminUser.update({
      where: { id: adminId },
      data: { twoFaEnabled: false, twoFaSecret: null },
    })
    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'ADMIN_2FA_DISABLED',
      entityType: 'AdminUser',
      entityId: adminId,
    })
    return { twoFaEnabled: false }
  }

  async inviteAdmin(email: string, role: AdminRole, inviterId: string) {
    const cleanEmail = email.toLowerCase().trim()
    const existing = await this.prisma.adminUser.findUnique({
      where: { email: cleanEmail },
    })
    if (existing) {
      throw new ConflictException(`Staff member '${cleanEmail}' already exists`)
    }

    const inviteToken = this.jwtService.sign(
      { type: 'admin_invite', email: cleanEmail, role, invitedBy: inviterId },
      { expiresIn: '48h' },
    )

    const adminUrl = process.env.ADMIN_APP_URL || 'http://localhost:3001'
    const inviteUrl = `${adminUrl}/accept-invite?token=${encodeURIComponent(inviteToken)}`

    await this.notificationsService
      .sendEmail(
        cleanEmail,
        'Invitation to Daastaan-e-Pakistan Admin Operations',
        `<div style="font-family: sans-serif; padding: 20px; color: #123C2D;"><h2>Staff Operations Invite (${role})</h2><p>You have been invited to join the Daastaan-e-Pakistan admin console. Complete your account setup within 48 hours:</p><p><a href="${inviteUrl}">${inviteUrl}</a></p></div>`,
      )
      .catch(() => {})

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: inviterId,
      action: 'ADMIN_INVITED',
      entityType: 'AdminUser',
      metadata: { invitedEmail: cleanEmail, role },
    })

    return { email: cleanEmail, role, inviteToken, inviteUrl }
  }

  async acceptAdminInvite(
    token: string,
    name: string,
    password: string,
    ipAddress?: string,
  ) {
    let payload: any
    try {
      payload = this.jwtService.verify(token)
    } catch {
      throw new BadRequestException('Invalid or expired admin invitation token')
    }
    if (payload?.type !== 'admin_invite' || !payload?.email) {
      throw new BadRequestException('Invalid admin invitation payload')
    }

    const existing = await this.prisma.adminUser.findUnique({
      where: { email: payload.email },
    })
    if (existing) {
      throw new ConflictException('Admin account already exists for this email')
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
    const created = await this.prisma.adminUser.create({
      data: {
        email: payload.email,
        name: name.trim(),
        passwordHash,
        role: payload.role || AdminRole.OPS_ADMIN,
        invitedBy: payload.invitedBy || null,
        isActive: true,
      },
    })

    await this.auditService.log({
      actorType: 'ADMIN',
      actorId: created.id,
      action: 'ADMIN_INVITE_ACCEPTED',
      entityType: 'AdminUser',
      entityId: created.id,
      ipAddress,
    })

    return {
      id: created.id,
      email: created.email,
      name: created.name,
      role: created.role,
      twoFaEnabled: created.twoFaEnabled,
      isAdmin: true,
    }
  }

  async listAdmins() {
    return this.prisma.adminUser.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        twoFaEnabled: true,
        invitedBy: true,
        lastLoginAt: true,
        createdAt: true,
      },
    })
  }

  async validateAdmin(adminId: string) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    })
    if (!admin || !admin.isActive) return null
    return { ...admin, isAdmin: true }
  }

  // ─── Logout ──────────────────────────────────────────────────────────────────

  async logout(sessionToken: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { token: sessionToken } })
  }

  // ─── Email Verification ──────────────────────────────────────────────────────

  async sendVerificationEmail(userId: string): Promise<void> {
    const token = this.cryptoService.generateToken(32)
    const expiresAt = new Date(
      Date.now() + EMAIL_VERIFY_TTL_HOURS * 60 * 60 * 1000,
    )

    await this.prisma.emailVerificationToken.upsert({
      where: { userId },
      create: { userId, token, expiresAt },
      update: { token, expiresAt },
    })

    await this.notificationsService.sendVerificationEmail(userId, token)
  }

  async verifyEmail(token: string): Promise<void> {
    const record = await this.prisma.emailVerificationToken.findUnique({
      where: { token },
      include: { user: true },
    })

    if (!record) {
      throw new BadRequestException('Invalid or expired verification token')
    }

    if (record.expiresAt < new Date()) {
      throw new BadRequestException('Verification token has expired')
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerified: true },
      }),
      this.prisma.emailVerificationToken.delete({ where: { token } }),
    ])
  }

  // ─── Password Reset ──────────────────────────────────────────────────────────

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    })
    // Silently succeed even if no account found (security best practice)
    if (!user || user.deletedAt) return

    const token = this.cryptoService.generateToken(32)
    const expiresAt = new Date(
      Date.now() + PASSWORD_RESET_TTL_HOURS * 60 * 60 * 1000,
    )

    await this.prisma.passwordResetToken.upsert({
      where: { userId: user.id },
      create: { userId: user.id, token, expiresAt },
      update: { token, expiresAt },
    })

    // Queue email
    await this.notificationsService.sendPasswordResetEmail(user.id, token)
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    if (COMMON_BREACHED_PASSWORDS.has((newPassword || '').toLowerCase().trim())) {
      throw new BadRequestException(
        'This password appears in known data breaches. Please choose a stronger passphrase.',
      )
    }
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { token },
    })

    if (!record) {
      throw new BadRequestException('Invalid or expired reset token')
    }

    if (record.expiresAt < new Date()) {
      await this.prisma.passwordResetToken.delete({ where: { token } })
      throw new BadRequestException('Reset token has expired')
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, loginAttempts: 0, lockedUntil: null },
      }),
      this.prisma.session.deleteMany({ where: { userId: record.userId } }),
      this.prisma.passwordResetToken.delete({ where: { token } }),
    ])
  }

  // ─── Session Management ──────────────────────────────────────────────────────

  async validateSession(token: string) {
    const session = await this.prisma.session.findUnique({
      where: { token },
      include: { user: true },
    })

    if (!session) return null
    if (session.expiresAt < new Date()) {
      await this.prisma.session.delete({ where: { token } })
      return null
    }
    if (session.user.deletedAt) return null

    return session.user
  }

  async refreshSession(oldToken: string) {
    const session = await this.prisma.session.findUnique({
      where: { token: oldToken },
    })
    if (!session) {
      throw new UnauthorizedException('Session not found')
    }

    await this.prisma.session.delete({ where: { token: oldToken } })
    const newToken = await this.createSession(session.userId, session.rememberMe)
    return { sessionToken: newToken }
  }

  // ─── Login Attempt Throttling ─────────────────────────────────────────────────

  async incrementLoginAttempt(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    })
    if (!user) return

    const attempts = (user.loginAttempts ?? 0) + 1
    const update: any = { loginAttempts: attempts }

    if (attempts >= MAX_LOGIN_ATTEMPTS) {
      update.lockedUntil = new Date(
        Date.now() + LOCKOUT_WINDOW_MINUTES * 60 * 1000,
      )
    }

    await this.prisma.user.update({ where: { id: user.id }, data: update })
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  private async createSession(
    userId: string,
    rememberMe: boolean,
  ): Promise<string> {
    const token = this.cryptoService.generateToken(40)
    const ttlDays = rememberMe ? REMEMBER_SESSION_TTL_DAYS : SESSION_TTL_DAYS
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000)

    await this.prisma.session.create({
      data: { userId, token, expiresAt, rememberMe },
    })

    return token
  }

  private async generateUniqueReferralCode(name: string): Promise<string> {
    const base = name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 4)
      .padEnd(4, 'X')

    for (let i = 0; i < 10; i++) {
      const suffix = Math.floor(1000 + Math.random() * 9000).toString()
      const code = `${base}-${suffix}`
      const exists = await this.prisma.user.findFirst({
        where: { referralCode: code },
      })
      if (!exists) return code
    }

    // Fallback: use a random token segment
    return `REF-${this.cryptoService.generateToken(4).toUpperCase()}`
  }

  private async applyReferralCode(
    code: string,
    newUserId: string,
  ): Promise<void> {
    const referrer = await this.prisma.user.findFirst({
      where: { referralCode: code },
    })
    if (!referrer || referrer.id === newUserId) return

    await this.prisma.referral
      .create({
        data: { referrerId: referrer.id, refereeId: newUserId },
      })
      .catch(() => {})
  }

  sanitiseUser(user: any) {
    const {
      passwordHash: _ph,
      loginAttempts: _la,
      lockedUntil: _lu,
      googleId: _gi,
      ...safe
    } = user
    return safe
  }
}
