import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const API_ROOT = path.resolve(import.meta.dirname, '..');

const { CryptoService } = require(`${API_ROOT}/dist/common/crypto.service.js`);
const { SafetyService } = require(`${API_ROOT}/dist/safety/safety.service.js`);
const { ReviewsService } = require(`${API_ROOT}/dist/reviews/reviews.service.js`);
const { ReferralsService } = require(`${API_ROOT}/dist/referrals/referrals.service.js`);
const { NewsletterService } = require(`${API_ROOT}/dist/newsletter/newsletter.service.js`);
const { ContentService } = require(`${API_ROOT}/dist/content/content.service.js`);
const { AnalyticsService } = require(`${API_ROOT}/dist/analytics/analytics.service.js`);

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

function makeSprint3Prisma() {
  let seq = 1;
  const users = [];
  const guides = [
    { id: 'guide_1', name: 'Tariq Mehmood', whatsappNumber: '+923008492551', avatarUrl: 'https://example.com/g.jpg', rating: 4.9, reviewCount: 10, isVerified: true, status: 'ACTIVE' },
  ];
  const packages = [
    { id: 'pkg_1', slug: 'walled-city', title: 'Walled City Walk', tier: 'CULTURAL', rating: 0, reviewCount: 0, bookingCount: 1, basePricePkr: 500000, city: { name: 'Lahore' } },
  ];
  const bookings = [];
  const checkIns = [];
  const tripLocations = [];
  const sosEvents = [];
  const reviews = [];
  const referrals = [];
  const subscribers = [];
  const blogPosts = [];
  const faqs = [];
  const payments = [
    { id: 'pay_1', bookingId: 'bk_1', amountPkr: 900000, status: 'SUCCESS', createdAt: new Date() },
  ];
  const auditLogs = [];

  const applyInc = (obj, data) => {
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && 'increment' in v) {
        obj[k] = (obj[k] || 0) + v.increment;
      } else {
        obj[k] = v;
      }
    }
  };

  const prisma = {
    async $transaction(fn) {
      return fn(prisma);
    },
    user: {
      async findUnique({ where }) {
        return users.find((u) => u.id === where.id || u.referralCode === where.referralCode) || null;
      },
      async update({ where, data }) {
        const u = users.find((x) => x.id === where.id);
        applyInc(u, data);
        return { ...u };
      },
    },
    booking: {
      async findUnique({ where }) {
        const b = bookings.find((x) => x.id === where.id);
        if (!b) return null;
        return {
          ...b,
          customer: users.find((u) => u.id === b.customerId) || null,
          guide: guides.find((g) => g.id === b.guideId) || null,
          package: packages.find((p) => p.id === b.packageId) || null,
          checkIns: checkIns.filter((c) => c.bookingId === b.id),
          sosEvents: sosEvents.filter((s) => s.bookingId === b.id),
          locationUpdates: tripLocations.filter((l) => l.bookingId === b.id).reverse(),
          review: reviews.find((r) => r.bookingId === b.id) || null,
        };
      },
      async findMany({ where } = {}) {
        return bookings
          .filter((b) => (!where?.status?.in || where.status.in.includes(b.status)))
          .map((b) => ({
            ...b,
            customer: users.find((u) => u.id === b.customerId) || null,
            guide: guides.find((g) => g.id === b.guideId) || null,
            package: packages.find((p) => p.id === b.packageId) || null,
            checkIns: checkIns.filter((c) => c.bookingId === b.id),
            sosEvents: sosEvents.filter((s) => s.bookingId === b.id),
            locationUpdates: tripLocations.filter((l) => l.bookingId === b.id),
          }));
      },
      async count({ where } = {}) {
        return bookings.filter((b) => !where?.status || b.status === where.status).length;
      },
      async update({ where, data }) {
        const b = bookings.find((x) => x.id === where.id);
        Object.assign(b, data);
        return { ...b };
      },
    },
    package: {
      async findMany() {
        return packages;
      },
      async update({ where, data }) {
        const p = packages.find((x) => x.id === where.id);
        Object.assign(p, data);
        return { ...p };
      },
    },
    guide: {
      async count({ where } = {}) {
        return guides.filter((g) => !where?.status || g.status === where.status).length;
      },
      async aggregate() {
        return { _avg: { rating: 4.9 } };
      },
    },
    guideCheckIn: {
      async create({ data }) {
        const rec = { id: `chk_${seq++}`, completedAt: new Date(), ...data };
        checkIns.push(rec);
        return rec;
      },
    },
    tripLocation: {
      async create({ data }) {
        const rec = { id: `loc_${seq++}`, capturedAt: new Date(), ...data };
        tripLocations.push(rec);
        return rec;
      },
    },
    sosEvent: {
      async findUnique({ where }) {
        return sosEvents.find((s) => s.id === where.id) || null;
      },
      async findMany({ where } = {}) {
        return sosEvents
          .filter((s) => (where?.resolvedAt === null ? s.resolvedAt === null : true))
          .map((s) => ({ ...s, booking: bookings.find((b) => b.id === s.bookingId) || null }));
      },
      async count({ where } = {}) {
        return sosEvents.filter((s) => (where?.resolvedAt === null ? s.resolvedAt === null : true)).length;
      },
      async create({ data }) {
        const rec = { id: `sos_${seq++}`, alertedAt: new Date(), resolvedAt: null, ...data };
        sosEvents.push(rec);
        return rec;
      },
      async update({ where, data }) {
        const s = sosEvents.find((x) => x.id === where.id);
        Object.assign(s, data);
        return { ...s };
      },
    },
    review: {
      async findUnique({ where }) {
        const r = reviews.find((x) => x.id === where.id);
        if (!r) return null;
        return {
          ...r,
          customer: users.find((u) => u.id === r.customerId) || null,
          package: packages.find((p) => p.id === r.packageId) || null,
        };
      },
      async findMany({ where } = {}) {
        return reviews
          .filter((r) => (!where?.status || r.status === where.status) && (!where?.packageId || r.packageId === where.packageId))
          .map((r) => ({
            ...r,
            customer: users.find((u) => u.id === r.customerId) || null,
            package: packages.find((p) => p.id === r.packageId) || null,
          }));
      },
      async count({ where } = {}) {
        return reviews.filter((r) => !where?.status || r.status === where.status).length;
      },
      async aggregate({ where }) {
        const matched = reviews.filter((r) => r.packageId === where.packageId && r.status === where.status);
        const avg = matched.length ? matched.reduce((s, r) => s + r.rating, 0) / matched.length : 0;
        return { _avg: { rating: avg }, _count: { id: matched.length } };
      },
      async create({ data }) {
        const rec = { id: `rev_${seq++}`, createdAt: new Date(), updatedAt: new Date(), ...data };
        reviews.push(rec);
        return { ...rec, package: packages.find((p) => p.id === rec.packageId) };
      },
      async update({ where, data }) {
        const r = reviews.find((x) => x.id === where.id);
        Object.assign(r, data, { updatedAt: new Date() });
        return {
          ...r,
          customer: users.find((u) => u.id === r.customerId) || null,
          package: packages.find((p) => p.id === r.packageId) || null,
        };
      },
      async delete({ where }) {
        const idx = reviews.findIndex((x) => x.id === where.id);
        if (idx >= 0) return reviews.splice(idx, 1)[0];
        return null;
      },
    },
    referral: {
      async findUnique({ where }) {
        return referrals.find((r) => r.refereeId === where.refereeId || r.id === where.id) || null;
      },
      async findMany({ where }) {
        return referrals.filter((r) => r.referrerId === where.referrerId);
      },
      async create({ data }) {
        const rec = { id: `ref_${seq++}`, createdAt: new Date(), ...data };
        referrals.push(rec);
        return { ...rec, referrer: users.find((u) => u.id === rec.referrerId) };
      },
      async update({ where, data }) {
        const r = referrals.find((x) => x.id === where.id);
        Object.assign(r, data);
        return { ...r };
      },
    },
    newsletterSubscriber: {
      async findUnique({ where }) {
        return subscribers.find((s) => s.id === where.id || s.email === where.email) || null;
      },
      async findMany() {
        return subscribers;
      },
      async count({ where } = {}) {
        return subscribers.filter((s) => (where?.isActive !== undefined ? s.isActive === where.isActive : true)).length;
      },
      async upsert({ where, update, create }) {
        let s = subscribers.find((x) => x.email === where.email);
        if (s) {
          Object.assign(s, update);
          return s;
        }
        const rec = { id: `sub_${seq++}`, unsubToken: `unsub_${seq}`, subscribedAt: new Date(), ...create };
        subscribers.push(rec);
        return rec;
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const s of subscribers) {
          if (s.unsubToken === where.unsubToken) {
            Object.assign(s, data);
            count++;
          }
        }
        return { count };
      },
      async delete({ where }) {
        const idx = subscribers.findIndex((s) => s.id === where.id);
        if (idx >= 0) return subscribers.splice(idx, 1)[0];
        return null;
      },
    },
    blogPost: {
      async findUnique({ where }) {
        return blogPosts.find((b) => b.id === where.id || b.slug === where.slug) || null;
      },
      async findMany({ where } = {}) {
        return blogPosts.filter((b) => (where?.isPublished !== undefined ? b.isPublished === where.isPublished : true));
      },
      async create({ data }) {
        const rec = { id: `blog_${seq++}`, createdAt: new Date(), ...data };
        blogPosts.push(rec);
        return rec;
      },
    },
    faq: {
      async findMany({ where } = {}) {
        return faqs.filter((f) => (where?.isActive !== undefined ? f.isActive === where.isActive : true));
      },
      async create({ data }) {
        const rec = { id: `faq_${seq++}`, createdAt: new Date(), ...data };
        faqs.push(rec);
        return rec;
      },
    },
    payment: {
      async aggregate({ where } = {}) {
        const rows = payments.filter((p) => !where?.status || p.status === where.status);
        return { _sum: { amountPkr: rows.reduce((s, p) => s + p.amountPkr, 0) } };
      },
    },
    auditLog: {
      async create({ data }) {
        const rec = { id: `aud_${seq++}`, ...data };
        auditLogs.push(rec);
        return rec;
      },
    },
    _state: { users, packages, bookings, checkIns, tripLocations, sosEvents, reviews, referrals, subscribers, blogPosts, faqs, auditLogs },
  };

  return prisma;
}

test('Sprint 3 SQA Suite: Safety SOS/GPS/CheckIns, Reviews & Rating Recompute, Referrals Wallet Credit, Newsletter, Content & Analytics', async () => {
  const prisma = makeSprint3Prisma();
  const cryptoSvc = new CryptoService(
    makeConfig({ ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' }),
  );
  const auditSvc = {
    async log(data) {
      await prisma.auditLog.create({ data });
    },
  };
  const alerts = [];
  const notificationsSvc = {
    async sendSosEmergencyAlert(p) {
      alerts.push({ type: 'sos', ...p });
    },
    async sendReviewModerationEmail(p) {
      alerts.push({ type: 'review', ...p });
    },
  };

  const encryptedContact = cryptoSvc.encrypt(
    JSON.stringify({ name: 'Farhan Khan', phone: '+923009998877', email: 'farhan@example.com' }),
  );

  prisma._state.users.push(
    { id: 'usr_referrer', name: 'Zainab', email: 'zainab@example.com', referralCode: 'ZAINAB10', walletCreditPkr: 0 },
    { id: 'usr_referee', name: 'Omar', email: 'omar@example.com', referralCode: 'OMAR20', walletCreditPkr: 0, emergencyContactEnc: encryptedContact },
  );
  prisma._state.bookings.push({
    id: 'bk_1',
    customerId: 'usr_referee',
    guideId: 'guide_1',
    packageId: 'pkg_1',
    status: 'CONFIRMED',
    totalPkr: 900000,
    safetyLayerOn: true,
    startDate: new Date(),
    endDate: new Date(),
  });

  const safetySvc = new SafetyService(prisma, notificationsSvc, cryptoSvc, auditSvc);
  const reviewsSvc = new ReviewsService(prisma, notificationsSvc, auditSvc);
  const referralsSvc = new ReferralsService(prisma, auditSvc);
  const newsletterSvc = new NewsletterService(prisma, auditSvc);
  const contentSvc = new ContentService(prisma, auditSvc);
  const analyticsSvc = new AnalyticsService(prisma);

  // 1. Safety: Guide Check-In -> Live GPS -> SOS Dispatch + Public Signed Tracking Token
  const checkStart = await safetySvc.submitCheckIn('bk_1', 'TRIP_START', { lat: 31.5892, lng: 74.316 });
  assert.equal(checkStart.bookingStatus, 'IN_PROGRESS');

  await safetySvc.recordLocation('bk_1', 31.5895, 74.3165, 10, { id: 'usr_referee' });

  // Ownership check on SOS trigger
  await assert.rejects(
    () => safetySvc.triggerSos('bk_1', 31.5895, 74.3165, { id: 'usr_referrer' }),
    /own booking/i,
  );

  const sosRes = await safetySvc.triggerSos('bk_1', 31.5895, 74.3165, { id: 'usr_referee' });
  assert.ok(sosRes.sosEventId);
  assert.equal(alerts[0].emergencyContactPhone, '+923009998877');
  assert.equal(alerts[0].emergencyContactEmail, 'farhan@example.com');

  const token = sosRes.trackingUrl.split('/').pop();
  assert.throws(() => safetySvc.verifyShareToken(`${token}tampered`), /Invalid tracking/i);
  const publicTelemetry = await safetySvc.getPublicTrackingByToken(token);
  assert.equal(publicTelemetry.bookingId, 'bk_1');
  assert.equal(publicTelemetry.activeSosEvents.length, 1);

  await safetySvc.resolveSosEvent(sosRes.sosEventId, 'admin_1', 'Verified guest safe');
  assert.ok(prisma._state.sosEvents[0].resolvedAt instanceof Date);

  // 2. Reviews: blocked until COMPLETED, then approved -> recomputes package rating
  await assert.rejects(
    () => reviewsSvc.submit('usr_referee', { bookingId: 'bk_1', rating: 5, body: 'Great experience in Lahore!' }),
    /completed bookings/i,
  );

  const checkDone = await safetySvc.submitCheckIn('bk_1', 'TRIP_COMPLETE');
  assert.equal(checkDone.bookingStatus, 'COMPLETED');

  const rev = await reviewsSvc.submit('usr_referee', {
    bookingId: 'bk_1',
    rating: 5,
    title: 'Amazing Mughal Walk',
    body: 'Tariq knew every hidden fresco and courtyard across Androon Lahore.',
  });
  assert.equal(rev.status, 'PENDING');
  assert.equal(prisma._state.packages[0].rating, 0);

  await reviewsSvc.moderateAdmin(rev.id, 'APPROVED', undefined, 'admin_1');
  assert.equal(prisma._state.packages[0].rating, 5);
  assert.equal(prisma._state.packages[0].reviewCount, 1);

  // 3. Referrals: apply + complete credits both referrer & referee wallets
  await assert.rejects(() => referralsSvc.applyReferralCode('OMAR20', 'usr_referee'), /Invalid referral/i);
  await referralsSvc.applyReferralCode('ZAINAB10', 'usr_referee');
  await referralsSvc.completeReferralForBooking('usr_referee');
  // Idempotent second call must not double credit
  await referralsSvc.completeReferralForBooking('usr_referee');
  assert.equal(prisma._state.users[0].walletCreditPkr, 50000);
  assert.equal(prisma._state.users[1].walletCreditPkr, 50000);

  // 4. Newsletter & Content CMS & Live Analytics
  const sub = await newsletterSvc.subscribe('Traveler@Example.com', true);
  assert.equal(sub.email, 'traveler@example.com');
  const subAdmin = await newsletterSvc.findAllAdmin();
  assert.equal(subAdmin.activeCount, 1);
  await newsletterSvc.unsubscribe(sub.unsubToken);
  assert.equal((await newsletterSvc.findAllAdmin()).activeCount, 0);

  await contentSvc.createBlogPost(
    {
      slug: 'hidden-havelis-lahore',
      title: 'Hidden Havelis of Lahore',
      excerpt: 'Inside 19th-century courtyard architecture.',
      content: 'Detailed story text...',
      category: 'Heritage',
      isPublished: true,
    },
    'admin_1',
  );
  assert.equal((await contentSvc.getBlogPosts()).length, 1);

  const dashboard = await analyticsSvc.getDashboardMetrics();
  assert.equal(dashboard.totalRevenuePkr, 900000);
  assert.equal(dashboard.completedBookings, 1);
  assert.equal(dashboard.approvedReviews, 1);
  assert.equal(dashboard.openSosCount, 0);
});
