import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const API_ROOT = path.resolve(import.meta.dirname, '..');

const bcrypt = require('bcrypt');
const { JwtService } = require('@nestjs/jwt');
const { FxService } = require(`${API_ROOT}/dist/common/fx.service.js`);
const { BookingsService } = require(`${API_ROOT}/dist/bookings/bookings.service.js`);
const { SafetySchedulerService } = require(`${API_ROOT}/dist/safety/safety-scheduler.service.js`);
const { AnalyticsService } = require(`${API_ROOT}/dist/analytics/analytics.service.js`);
const { AuthService } = require(`${API_ROOT}/dist/auth/auth.service.js`);

function makeConfig(map) {
  return {
    getOrThrow(k) {
      return map[k];
    },
    get(k, def) {
      return k in map ? map[k] : def;
    },
  };
}

test('WBS Gap Closure Suite: Wallet Checkout Deduction, Crons, Guide Payouts & Admin Invites + TOTP 2FA', async () => {
  let seq = 1;
  const users = [
    { id: 'u1', name: 'Ali', email: 'ali@example.com', walletCreditPkr: 100000 }, // PKR 1,000
  ];
  const adminUsers = [
    {
      id: 'adm_super',
      email: 'super@daastaan.com',
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      passwordHash: await bcrypt.hash('SuperPass123', 4),
      isActive: true,
      twoFaEnabled: false,
      twoFaSecret: null,
    },
  ];
  const cities = [{ id: 'c1', name: 'Lahore', slug: 'lahore' }];
  const guides = [
    { id: 'g1', name: 'Tariq', status: 'ACTIVE', isVerified: true, cityId: 'c1', rating: 4.9, whatsappNumber: '+923000000000', city: cities[0] },
  ];
  const packages = [
    {
      id: 'p1',
      slug: 'lahore-walk',
      title: 'Walled City Walk',
      tier: 'CULTURAL',
      cityId: 'c1',
      city: cities[0],
      minParty: 1,
      maxParty: 8,
      basePricePkr: 500000,
      status: 'PUBLISHED',
      addOns: [],
    },
  ];
  const bookings = [
    {
      id: 'bk_missed',
      customerId: 'u1',
      guideId: 'g1',
      packageId: 'p1',
      status: 'CONFIRMED',
      safetyLayerOn: true,
      startDate: new Date(Date.now() - 45 * 60 * 1000),
      updatedAt: new Date(),
      totalPkr: 500000,
      checkIns: [],
      review: null,
    },
    {
      id: 'bk_review_due',
      customerId: 'u1',
      guideId: 'g1',
      packageId: 'p1',
      status: 'COMPLETED',
      safetyLayerOn: true,
      startDate: new Date(Date.now() - 30 * 3600 * 1000),
      updatedAt: new Date(Date.now() - 30 * 3600 * 1000),
      totalPkr: 500000,
      checkIns: [{ id: 'chk1' }],
      review: null,
    },
  ];
  const auditLogs = [];

  const prisma = {
    async $transaction(fn) {
      return fn(prisma);
    },
    user: {
      async findUnique({ where }) {
        return users.find((u) => u.id === where.id) || null;
      },
      async update({ where, data }) {
        const u = users.find((x) => x.id === where.id);
        if (data.walletCreditPkr?.decrement) {
          u.walletCreditPkr -= data.walletCreditPkr.decrement;
        }
        return u;
      },
    },
    adminUser: {
      async findUnique({ where }) {
        return adminUsers.find((a) => a.id === where.id || a.email === where.email) || null;
      },
      async findMany() {
        return adminUsers;
      },
      async create({ data }) {
        const rec = { id: `adm_${seq++}`, twoFaEnabled: false, createdAt: new Date(), ...data };
        adminUsers.push(rec);
        return rec;
      },
      async update({ where, data }) {
        const a = adminUsers.find((x) => x.id === where.id);
        Object.assign(a, data);
        return a;
      },
    },
    package: {
      async findUnique({ where }) {
        return packages.find((p) => p.id === where.id) || null;
      },
    },
    guide: {
      async findMany() {
        return guides;
      },
      async findUnique({ where }) {
        return guides.find((g) => g.id === where.id) || null;
      },
    },
    guideAvailability: {
      async findFirst() {
        return null;
      },
    },
    booking: {
      async findFirst() {
        return null;
      },
      async findMany({ where } = {}) {
        return bookings
          .filter((b) => (!where?.status || b.status === where.status))
          .filter((b) => (!where?.checkIns?.none || b.checkIns.length === 0))
          .map((b) => ({
            ...b,
            customer: users.find((u) => u.id === b.customerId),
            guide: guides.find((g) => g.id === b.guideId),
            package: packages.find((p) => p.id === b.packageId),
          }));
      },
      async create({ data }) {
        const { addOns: _a, ...rest } = data;
        const rec = { id: `bk_${seq++}`, checkIns: [], ...rest };
        bookings.push(rec);
        return rec;
      },
    },
    auditLog: {
      async findFirst({ where }) {
        return auditLogs.find((l) => l.action === where.action && l.entityId === where.entityId) || null;
      },
      async findMany({ where } = {}) {
        return auditLogs.filter((l) => (!where?.action || l.action === where.action));
      },
      async create({ data }) {
        const rec = { id: `aud_${seq++}`, createdAt: new Date(), ...data };
        auditLogs.push(rec);
        return rec;
      },
    },
  };

  const sentEmails = [];
  const notificationsSvc = {
    async sendEmail(to, subject, html) {
      sentEmails.push({ to, subject, html });
    },
  };
  const auditSvc = {
    async log(data) {
      await prisma.auditLog.create({ data });
    },
  };

  // 1. FxService & Wallet Deduction on Booking
  process.env.FX_USD_PKR = '280';
  process.env.FX_GBP_PKR = '355';
  const fxSvc = new FxService();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false });
  const rates = await fxSvc.getRates();
  globalThis.fetch = originalFetch;
  assert.equal(rates.pkrPerUsd, 280);

  const bookingsSvc = new BookingsService(prisma, { validateCode: async () => ({}) }, auditSvc, fxSvc);
  const future = new Date(Date.now() + 7 * 86_400_000).toISOString().split('T')[0];
  const createdBooking = await bookingsSvc.create('u1', {
    packageId: 'p1',
    guideId: 'g1',
    startDate: future,
    partySize: 1,
    applyWalletCredit: true,
    currency: 'USD',
  });
  // 500000 - 100000 wallet = 400000 paisa -> round(400000/280) = 1429 cents
  assert.equal(createdBooking.totalPkr, 400000);
  assert.equal(createdBooking.pricingBreakdown.walletUsedPkr, 100000);
  assert.equal(users[0].walletCreditPkr, 0);

  // 2. Scheduled Safety Missed Check-In & Review Prompt Crons (deduplicated)
  const scheduler = new SafetySchedulerService(prisma, notificationsSvc, auditSvc);
  const missed = await scheduler.checkMissedCheckIns();
  assert.equal(missed.alertedCount, 1);
  const missedReplay = await scheduler.checkMissedCheckIns();
  assert.equal(missedReplay.alertedCount, 0);

  const reviewPrompts = await scheduler.sendPostTripReviewPrompts();
  assert.equal(reviewPrompts.sentCount, 1);
  const reviewReplay = await scheduler.sendPostTripReviewPrompts();
  assert.equal(reviewReplay.sentCount, 0);

  // 3. Guide Payouts Ledger & Mark-As-Paid
  const analyticsSvc = new AnalyticsService(prisma, fxSvc, auditSvc);
  const ledgerBefore = await analyticsSvc.getGuidePayouts();
  assert.equal(ledgerBefore[0].unpaidTours, 1);
  assert.equal(ledgerBefore[0].unpaidPayoutPkr, 400000); // 80% of 500000

  await analyticsSvc.markGuidePayoutPaid('g1', 'adm_super', 'BANK-REF-1');
  const ledgerAfter = await analyticsSvc.getGuidePayouts();
  assert.equal(ledgerAfter[0].unpaidTours, 0);
  assert.equal(ledgerAfter[0].settledPayoutPkr, 400000);

  // 4. Admin Invite-Only Signup + RFC 6238 TOTP 2FA
  const jwtSvc = new JwtService({ secret: 'test_secret' });
  const authSvc = new AuthService(
    prisma,
    jwtSvc,
    makeConfig({ ADMIN_APP_URL: 'http://localhost:3001' }),
    {},
    auditSvc,
    notificationsSvc,
  );

  const invite = await authSvc.inviteAdmin('ops2@daastaan.com', 'OPS_ADMIN', 'adm_super');
  const newStaff = await authSvc.acceptAdminInvite(invite.inviteToken, 'Sara Ops', 'OpsStrongPass1');
  assert.equal(newStaff.email, 'ops2@daastaan.com');

  const twoFa = await authSvc.setupAdmin2fa('adm_super');
  const validCode = authSvc.computeTotpCode(twoFa.secret);
  await authSvc.enableAdmin2fa('adm_super', validCode);

  await assert.rejects(
    () => authSvc.adminLogin('super@daastaan.com', 'SuperPass123'),
    /2FA_REQUIRED/,
  );
  await assert.rejects(
    () => authSvc.adminLogin('super@daastaan.com', 'SuperPass123', '127.0.0.1', '000000'),
    /Invalid 2FA authenticator code/,
  );
  const okAdmin = await authSvc.adminLogin('super@daastaan.com', 'SuperPass123', '127.0.0.1', validCode);
  assert.equal(okAdmin.twoFaEnabled, true);
});
