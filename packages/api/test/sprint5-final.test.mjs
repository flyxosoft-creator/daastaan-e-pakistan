import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const API_ROOT = path.resolve(import.meta.dirname, '..');

const bcrypt = require('bcrypt');
const { JwtService } = require('@nestjs/jwt');
const { parseSentryDsn, ObservabilityService } = require(`${API_ROOT}/dist/common/observability.service.js`);
const { generateReceiptPdfBuffer } = require(`${API_ROOT}/dist/common/receipt-pdf.js`);
const { NotificationsService } = require(`${API_ROOT}/dist/notifications/notifications.service.js`);
const { MediaService, hasValidImageSignature } = require(`${API_ROOT}/dist/content/media.service.js`);
const { SafetyService } = require(`${API_ROOT}/dist/safety/safety.service.js`);
const { SafetySchedulerService } = require(`${API_ROOT}/dist/safety/safety-scheduler.service.js`);
const { AuthService } = require(`${API_ROOT}/dist/auth/auth.service.js`);

test('Final WBS Suite: Sentry DSN Parsing & Observability Exception Reporter', async () => {
  assert.equal(parseSentryDsn(undefined), null);
  assert.equal(parseSentryDsn('not-a-valid-url'), null);

  const parsed = parseSentryDsn('https://abc123def456@o12345.ingest.sentry.io/987654');
  assert.deepEqual(parsed, {
    publicKey: 'abc123def456',
    storeUrl: 'https://o12345.ingest.sentry.io/api/987654/store/',
  });

  const prevDsn = process.env.SENTRY_DSN;
  delete process.env.SENTRY_DSN;
  const obs = new ObservabilityService();
  const unconfigured = await obs.captureException(new Error('Test outage'), { route: '/test' });
  assert.equal(unconfigured.sent, false);
  if (prevDsn !== undefined) process.env.SENTRY_DSN = prevDsn;
});

test('Final WBS Suite: VAPID ES256 JWT Signing & Web Push Subscription Lifecycle', async () => {
  const auditLogs = [];
  const prisma = {
    auditLog: {
      async findFirst({ where, orderBy }) {
        const filtered = auditLogs.filter(
          (l) =>
            l.actorId === where.actorId &&
            where.action.in.includes(l.action),
        );
        if (!filtered.length) return null;
        return orderBy?.createdAt === 'desc' ? filtered[filtered.length - 1] : filtered[0];
      },
      async create({ data }) {
        const entry = { id: `log_${auditLogs.length + 1}`, createdAt: new Date(), ...data };
        auditLogs.push(entry);
        return entry;
      },
    },
  };

  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const prevPriv = process.env.VAPID_PRIVATE_KEY;
  const prevPub = process.env.VAPID_PUBLIC_KEY;
  process.env.VAPID_PRIVATE_KEY = privateKey;
  process.env.VAPID_PUBLIC_KEY = publicKey;

  try {
    const notifications = new NotificationsService(prisma);
    const config = notifications.getVapidConfig();
    assert.equal(config.configured, true);
    assert.ok(config.publicKey);

    const jwt = notifications.signVapidJwt('https://fcm.googleapis.com');
    assert.ok(jwt);
    const parts = jwt.split('.');
    assert.equal(parts.length, 3);
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    assert.equal(header.alg, 'ES256');
    assert.equal(payload.aud, 'https://fcm.googleapis.com');

    const initial = await notifications.getPushPreferences('user_1');
    assert.equal(initial.subscribed, false);

    await assert.rejects(
      () => notifications.subscribeWebPush('user_1', { endpoint: '', keys: {} }),
      /Valid browser PushSubscription object is required/,
    );

    const subResult = await notifications.subscribeWebPush(
      'user_1',
      {
        endpoint: 'https://fcm.googleapis.com/fcm/send/example',
        keys: { p256dh: 'key_p256dh', auth: 'key_auth' },
      },
      { bookingUpdates: true, safetyAlerts: true, promoAlerts: true },
    );
    assert.equal(subResult.subscribed, true);
    assert.equal(subResult.preferences.promoAlerts, true);

    const afterSub = await notifications.getPushPreferences('user_1');
    assert.equal(afterSub.subscribed, true);
    assert.equal(afterSub.preferences.promoAlerts, true);

    await notifications.unsubscribeWebPush('user_1');
    const afterUnsub = await notifications.getPushPreferences('user_1');
    assert.equal(afterUnsub.subscribed, false);
  } finally {
    if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = prevPriv;
    if (prevPub === undefined) delete process.env.VAPID_PUBLIC_KEY;
    else process.env.VAPID_PUBLIC_KEY = prevPub;
  }
});

test('Final WBS Suite: Cloudinary Upload Signature, MIME & Magic-Byte Validation', async () => {
  const prevName = process.env.CLOUDINARY_CLOUD_NAME;
  const prevKey = process.env.CLOUDINARY_API_KEY;
  const prevSecret = process.env.CLOUDINARY_API_SECRET;

  process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
  process.env.CLOUDINARY_API_KEY = '1234567890';
  process.env.CLOUDINARY_API_SECRET = 'super_secret_test_only';

  try {
    const media = new MediaService();
    const signed = media.createUploadSignature('daastaan/reviews');
    assert.equal(signed.cloudName, 'demo-cloud');
    assert.equal(signed.apiKey, '1234567890');
    assert.equal(signed.folder, 'daastaan/reviews');
    assert.match(signed.signature, /^[a-f0-9]{40}$/);

    // Magic byte helpers
    assert.equal(
      hasValidImageSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]), 'image/jpeg'),
      true,
    );
    assert.equal(
      hasValidImageSignature(Buffer.from('MZ_SPOOFED_EXECUTABLE'), 'image/jpeg'),
      false,
    );

    await assert.rejects(
      () =>
        media.uploadImageBuffer({
          buffer: Buffer.from('not-an-image'),
          mimetype: 'application/pdf',
          size: 100,
        }),
      /Only JPEG, PNG, and WebP images are supported/,
    );

    await assert.rejects(
      () =>
        media.uploadImageBuffer({
          buffer: Buffer.from('MZ_SPOOFED_EXECUTABLE_CONTENT'),
          mimetype: 'image/jpeg',
          size: 1024,
        }),
      /does not match a valid image signature/,
    );

    await assert.rejects(
      () =>
        media.uploadImageBuffer({
          buffer: Buffer.alloc(10),
          mimetype: 'image/jpeg',
          size: 6 * 1024 * 1024,
        }),
      /exceeds 5 MB maximum/,
    );
  } finally {
    if (prevName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = prevName;
    if (prevKey === undefined) delete process.env.CLOUDINARY_API_KEY;
    else process.env.CLOUDINARY_API_KEY = prevKey;
    if (prevSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
    else process.env.CLOUDINARY_API_SECRET = prevSecret;
  }
});

test('BA Gap Closure: PDF Receipt Generator, Guide PWA Check-Ins, Admin 3-Strike Lockout & Lifecycle Crons', async () => {
  // 1. Receipt PDF generation (FR-089)
  const pdfBuf = generateReceiptPdfBuffer({
    bookingId: 'bk_pdf_1',
    customerName: 'Amina Khan',
    customerEmail: 'amina@example.com',
    tourTitle: 'Walled City Heritage Walk',
    city: 'Lahore',
    startDate: '2026-12-20',
    endDate: '2026-12-20',
    partySize: 2,
    guideName: 'Tariq Mehmood',
    totalAmountFormatted: 'PKR 5,000',
    gateway: 'SAFEPAY',
    status: 'CONFIRMED',
  });
  const pdfText = pdfBuf.toString('utf8');
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('bk_pdf_1'));
  assert.ok(pdfText.trim().endsWith('%%EOF'));

  // 2. Guide PWA token generation + check-in workflow (FR-125)
  const bookings = [
    { id: 'bk_g1', guideId: 'guide_1', status: 'CONFIRMED' },
  ];
  const checkIns = [];
  const auditLogs = [];
  const prismaSafety = {
    async $transaction(fn) {
      return fn(prismaSafety);
    },
    booking: {
      async findUnique({ where }) {
        return bookings.find((b) => b.id === where.id) || null;
      },
      async update({ where, data }) {
        const b = bookings.find((x) => x.id === where.id);
        Object.assign(b, data);
        return b;
      },
    },
    guideCheckIn: {
      async create({ data }) {
        const rec = { id: `chk_${checkIns.length + 1}`, completedAt: new Date(), ...data };
        checkIns.push(rec);
        return rec;
      },
    },
  };
  const safety = new SafetyService(
    prismaSafety,
    { sendSosEmergencyAlert: async () => ({}) },
    { decrypt: (s) => s },
    { log: async (entry) => auditLogs.push({ createdAt: new Date(), ...entry }) },
  );
  const guideToken = safety.generateGuideAccessToken('guide_1');
  assert.equal(safety.verifyGuideAccessToken(guideToken), 'guide_1');

  const wrongGuideToken = safety.generateGuideAccessToken('guide_other');
  await assert.rejects(
    () => safety.submitGuideCheckInByToken(wrongGuideToken, 'bk_g1', 'TRIP_START'),
    /not assigned to this booking/,
  );

  const started = await safety.submitGuideCheckInByToken(guideToken, 'bk_g1', 'TRIP_START');
  assert.equal(started.bookingStatus, 'IN_PROGRESS');
  const completed = await safety.submitGuideCheckInByToken(guideToken, 'bk_g1', 'TRIP_COMPLETE');
  assert.equal(completed.bookingStatus, 'COMPLETED');

  // 3. Admin 3-strike 30m lockout & breached password rejection (FR-035, FR-136)
  const adminUsers = [
    {
      id: 'adm_lock',
      email: 'ops@daastaan.com',
      name: 'Ops Admin',
      role: 'OPS_ADMIN',
      passwordHash: await bcrypt.hash('CorrectHorse!99', 4),
      isActive: true,
      twoFaEnabled: false,
    },
  ];
  const adminAuditLogs = [];
  const authPrisma = {
    adminUser: {
      async findUnique({ where }) {
        return adminUsers.find((a) => a.email === where.email || a.id === where.id) || null;
      },
      async update({ where, data }) {
        const a = adminUsers.find((x) => x.id === where.id);
        Object.assign(a, data);
        return a;
      },
    },
    user: {
      async findUnique() { return null; },
    },
    auditLog: {
      async findMany({ where }) {
        return adminAuditLogs
          .filter(
            (l) =>
              l.actorType === where.actorType &&
              l.actorId === where.actorId &&
              where.action.in.includes(l.action),
          )
          .reverse();
      },
    },
  };
  const authService = new AuthService(
    authPrisma,
    new JwtService({ secret: 'test-secret' }),
    { get: () => 'test-secret', getOrThrow: () => 'test-secret' },
    { generateToken: () => 'tok' },
    { log: async (entry) => adminAuditLogs.push({ createdAt: new Date(), ...entry }) },
    {},
  );

  await assert.rejects(
    () => authService.signup({ name: 'Test', email: 'u@example.com', password: 'password123' }),
    /known data breaches/,
  );

  for (let i = 0; i < 3; i++) {
    await assert.rejects(
      () => authService.adminLogin('ops@daastaan.com', 'WrongPass'),
      /Invalid admin credentials/,
    );
  }
  await assert.rejects(
    () => authService.adminLogin('ops@daastaan.com', 'CorrectHorse!99'),
    /Admin account temporarily locked/,
  );

  // 4. Lifecycle crons: pending payment reminder/expiry & retention purge (FR-091, FR-092, FR-107, FR-168)
  const sentEmails = [];
  const schedulerBookings = [
    {
      id: 'bk_rem',
      status: 'PENDING_PAYMENT',
      createdAt: new Date(Date.now() - 12 * 60 * 1000),
      slotHeldUntil: new Date(Date.now() + 3 * 60 * 1000),
      customer: { name: 'Zainab', email: 'z@example.com' },
      package: { title: 'Food Trail' },
    },
    {
      id: 'bk_exp',
      status: 'PENDING_PAYMENT',
      createdAt: new Date(Date.now() - 20 * 60 * 1000),
      slotHeldUntil: new Date(Date.now() - 5 * 60 * 1000),
      customer: { name: 'Saad', email: 's@example.com' },
      package: { title: 'Heritage Walk' },
    },
  ];
  const schedulerPrisma = {
    booking: {
      async findMany({ where }) {
        if (where.status === 'PENDING_PAYMENT') {
          return schedulerBookings.filter(
            (b) => b.status === 'PENDING_PAYMENT' && b.slotHeldUntil > new Date(),
          );
        }
        return [];
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const b of schedulerBookings) {
          if (b.status === where.status && b.slotHeldUntil <= where.slotHeldUntil.lte) {
            b.status = data.status;
            count++;
          }
        }
        return { count };
      },
    },
    review: {
      async deleteMany() { return { count: 2 }; },
    },
    user: {
      async updateMany() { return { count: 1 }; },
    },
    auditLog: {
      async findFirst() { return null; },
    },
  };
  const scheduler = new SafetySchedulerService(
    schedulerPrisma,
    { sendEmail: async (to, subj) => sentEmails.push({ to, subj }) },
    { log: async () => {} },
  );
  const payRes = await scheduler.processPendingPaymentLifecycle();
  assert.equal(payRes.remindersSent, 1);
  assert.equal(payRes.releasedExpiredCount, 1);
  assert.equal(schedulerBookings[1].status, 'CANCELLED');

  const purgeRes = await scheduler.purgeExpiredPrivacyRecords();
  assert.equal(purgeRes.purgedRejectedReviews, 2);
  assert.equal(purgeRes.anonymizedUsers, 1);
});
