import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const API_ROOT = path.resolve(import.meta.dirname, '..');

const Stripe = require('stripe');
const { CryptoService } = require(`${API_ROOT}/dist/common/crypto.service.js`);
const { PackagesService } = require(`${API_ROOT}/dist/packages/packages.service.js`);
const { GuidesService } = require(`${API_ROOT}/dist/guides/guides.service.js`);
const { PromoCodesService } = require(`${API_ROOT}/dist/promo-codes/promo-codes.service.js`);
const { BookingsService } = require(`${API_ROOT}/dist/bookings/bookings.service.js`);
const { PaymentsService } = require(`${API_ROOT}/dist/payments/payments.service.js`);

function makeConfig(map) {
  return {
    getOrThrow(key) {
      if (!(key in map) || map[key] === undefined) {
        throw new Error(`Missing config key ${key}`);
      }
      return map[key];
    },
    get(key, def) {
      return key in map && map[key] !== undefined ? map[key] : def;
    },
  };
}

function makeSprint2Prisma() {
  let seq = 1;
  const cities = [{ id: 'city_lhr', name: 'Lahore', slug: 'lahore', isActive: true }];
  const users = [
    {
      id: 'usr_1',
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      phone: '+923001112233',
      emergencyContactEnc: null,
    },
  ];
  const guides = [];
  const guideAvailabilities = [];
  const packages = [];
  const addOns = [];
  const promoCodes = [];
  const promoUsages = [];
  const bookings = [];
  const bookingAddOns = [];
  const payments = [];
  const auditLogs = [];

  const applyInc = (obj, data) => {
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && 'increment' in v) {
        obj[k] = (obj[k] || 0) + v.increment;
      } else if (v && typeof v === 'object' && 'push' in v) {
        obj[k] = Array.isArray(obj[k]) ? [...obj[k], v.push] : [v.push];
      } else {
        obj[k] = v;
      }
    }
  };

  const enrichBooking = (b) => ({
    ...b,
    customer: users.find((u) => u.id === b.customerId) || null,
    guide: guides.find((g) => g.id === b.guideId) || null,
    package: (() => {
      const p = packages.find((x) => x.id === b.packageId);
      if (!p) return null;
      return { ...p, city: cities.find((c) => c.id === p.cityId) || null };
    })(),
    payment: payments.find((py) => py.bookingId === b.id) || null,
    addOns: bookingAddOns
      .filter((ba) => ba.bookingId === b.id)
      .map((ba) => ({ ...ba, addOn: addOns.find((a) => a.id === ba.addOnId) || null })),
    promoCode: promoCodes.find((pc) => pc.id === b.promoCodeId) || null,
  });

  const prisma = {
    async $transaction(arg) {
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return arg(prisma);
    },
    city: {
      async findUnique({ where }) {
        return cities.find((c) => c.id === where.id || c.slug === where.slug) || null;
      },
    },
    user: {
      async findUnique({ where }) {
        return users.find((u) => u.id === where.id) || null;
      },
    },
    package: {
      async findMany({ where } = {}) {
        return packages
          .filter((p) => {
            if (where?.status && p.status !== where.status) return false;
            if (where?.cityId && p.cityId !== where.cityId) return false;
            return true;
          })
          .map((p) => ({
            ...p,
            city: cities.find((c) => c.id === p.cityId) || null,
            addOns: addOns.filter((a) => a.packageId === p.id),
            _count: {
              bookings: bookings.filter((b) => b.packageId === p.id).length,
              addOns: addOns.filter((a) => a.packageId === p.id).length,
            },
          }));
      },
      async count({ where } = {}) {
        return (await prisma.package.findMany({ where })).length;
      },
      async findUnique({ where, include }) {
        const p = packages.find((x) => x.id === where.id || x.slug === where.slug);
        if (!p) return null;
        return {
          ...p,
          city: cities.find((c) => c.id === p.cityId) || null,
          addOns: include?.addOns
            ? addOns.filter((a) => {
                if (a.packageId !== p.id) return false;
                if (include.addOns?.where?.isActive !== undefined) {
                  return a.isActive === include.addOns.where.isActive;
                }
                return true;
              })
            : addOns.filter((a) => a.packageId === p.id),
          _count: {
            bookings: bookings.filter((b) => b.packageId === p.id).length,
          },
        };
      },
      async create({ data }) {
        const rec = {
          id: `pkg_${seq++}`,
          bookingCount: 0,
          rating: 0,
          reviewCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        packages.push(rec);
        return { ...rec, city: cities.find((c) => c.id === rec.cityId) || null };
      },
      async update({ where, data }) {
        const p = packages.find((x) => x.id === where.id);
        if (!p) throw new Error('Package not found');
        applyInc(p, data);
        p.updatedAt = new Date();
        return { ...p, city: cities.find((c) => c.id === p.cityId) || null };
      },
      async delete({ where }) {
        const idx = packages.findIndex((x) => x.id === where.id);
        if (idx >= 0) return packages.splice(idx, 1)[0];
        return null;
      },
    },
    addOn: {
      async findUnique({ where }) {
        return addOns.find((a) => a.id === where.id) || null;
      },
      async create({ data }) {
        const rec = { id: `addon_${seq++}`, isActive: true, createdAt: new Date(), ...data };
        addOns.push(rec);
        return { ...rec };
      },
      async update({ where, data }) {
        const a = addOns.find((x) => x.id === where.id);
        Object.assign(a, data);
        return { ...a };
      },
      async delete({ where }) {
        const idx = addOns.findIndex((x) => x.id === where.id);
        if (idx >= 0) return addOns.splice(idx, 1)[0];
        return null;
      },
    },
    bookingAddOn: {
      async count({ where }) {
        return bookingAddOns.filter((ba) => ba.addOnId === where.addOnId).length;
      },
    },
    guide: {
      async findMany({ where } = {}) {
        return guides
          .filter((g) => {
            if (where?.status && g.status !== where.status) return false;
            if (where?.cityId && g.cityId !== where.cityId) return false;
            if (where?.gender && g.gender !== where.gender) return false;
            if (where?.availabilities?.none) {
              const { date, isBlocked } = where.availabilities.none;
              const dayMs = new Date(date).toISOString().split('T')[0];
              const hit = guideAvailabilities.some(
                (ga) =>
                  ga.guideId === g.id &&
                  ga.isBlocked === isBlocked &&
                  new Date(ga.date).toISOString().split('T')[0] === dayMs,
              );
              if (hit) return false;
            }
            return true;
          })
          .map((g) => ({
            ...g,
            city: cities.find((c) => c.id === g.cityId) || null,
            _count: { bookings: bookings.filter((b) => b.guideId === g.id).length },
          }));
      },
      async findUnique({ where }) {
        const g = guides.find((x) => x.id === where.id);
        if (!g) return null;
        return {
          ...g,
          city: cities.find((c) => c.id === g.cityId) || null,
          availabilities: guideAvailabilities.filter((ga) => ga.guideId === g.id),
          _count: { bookings: bookings.filter((b) => b.guideId === g.id).length },
        };
      },
      async create({ data }) {
        const rec = {
          id: `guide_${seq++}`,
          rating: 0,
          reviewCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        guides.push(rec);
        return { ...rec, city: cities.find((c) => c.id === rec.cityId) || null };
      },
      async update({ where, data }) {
        const g = guides.find((x) => x.id === where.id);
        Object.assign(g, data, { updatedAt: new Date() });
        return { ...g, city: cities.find((c) => c.id === g.cityId) || null };
      },
    },
    guideAvailability: {
      async findFirst({ where }) {
        return (
          guideAvailabilities.find(
            (ga) =>
              ga.guideId === where.guideId &&
              ga.isBlocked === where.isBlocked &&
              new Date(ga.date) >= new Date(where.date.gte) &&
              new Date(ga.date) <= new Date(where.date.lte),
          ) || null
        );
      },
      async upsert({ where, update, create }) {
        const key = where.guideId_date;
        const targetDay = new Date(key.date).toISOString().split('T')[0];
        let existing = guideAvailabilities.find(
          (ga) =>
            ga.guideId === key.guideId &&
            new Date(ga.date).toISOString().split('T')[0] === targetDay,
        );
        if (existing) {
          Object.assign(existing, update);
          return { ...existing };
        }
        const rec = { id: `ga_${seq++}`, ...create };
        guideAvailabilities.push(rec);
        return { ...rec };
      },
    },
    promoCode: {
      async findMany() {
        return promoCodes.map((p) => ({
          ...p,
          _count: { usages: promoUsages.filter((u) => u.promoCodeId === p.id).length, bookings: 0 },
        }));
      },
      async findUnique({ where }) {
        return promoCodes.find((p) => p.id === where.id || p.code === where.code) || null;
      },
      async create({ data }) {
        const rec = { id: `promo_${seq++}`, usedCount: 0, createdAt: new Date(), ...data };
        promoCodes.push(rec);
        return { ...rec };
      },
      async update({ where, data }) {
        const p = promoCodes.find((x) => x.id === where.id);
        applyInc(p, data);
        return { ...p };
      },
      async delete({ where }) {
        const idx = promoCodes.findIndex((x) => x.id === where.id);
        if (idx >= 0) return promoCodes.splice(idx, 1)[0];
        return null;
      },
    },
    promoUsage: {
      async count({ where }) {
        return promoUsages.filter(
          (u) => u.promoCodeId === where.promoCodeId && u.userId === where.userId,
        ).length;
      },
      async create({ data }) {
        const rec = { id: `pu_${seq++}`, usedAt: new Date(), ...data };
        promoUsages.push(rec);
        return { ...rec };
      },
    },
    booking: {
      async findFirst({ where }) {
        return (
          bookings.find((b) => {
            if (where.guideId && b.guideId !== where.guideId) return false;
            if (where.id?.not && b.id === where.id.not) return false;
            if (where.startDate?.lte && new Date(b.startDate) > new Date(where.startDate.lte)) {
              return false;
            }
            if (where.endDate?.gte && new Date(b.endDate) < new Date(where.endDate.gte)) {
              return false;
            }
            if (where.OR) {
              const ok = where.OR.some((cond) => {
                if (cond.status?.in) return cond.status.in.includes(b.status);
                if (cond.status && cond.slotHeldUntil?.gt) {
                  return b.status === cond.status && new Date(b.slotHeldUntil) > cond.slotHeldUntil.gt;
                }
                return false;
              });
              if (!ok) return false;
            }
            return true;
          }) || null
        );
      },
      async findUnique({ where }) {
        const b = bookings.find((x) => x.id === where.id);
        return b ? enrichBooking(b) : null;
      },
      async findMany({ where } = {}) {
        return bookings
          .filter((b) => {
            if (where?.customerId && b.customerId !== where.customerId) return false;
            if (where?.status && b.status !== where.status) return false;
            return true;
          })
          .map(enrichBooking);
      },
      async count({ where } = {}) {
        return (await prisma.booking.findMany({ where })).length;
      },
      async create({ data }) {
        const { addOns: nestedAddOns, ...rest } = data;
        const rec = {
          id: `bk_${seq++}`,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...rest,
        };
        bookings.push(rec);
        if (nestedAddOns?.create) {
          for (const a of nestedAddOns.create) {
            bookingAddOns.push({
              id: `ba_${seq++}`,
              bookingId: rec.id,
              addOnId: a.addOnId,
              pricePkr: a.pricePkr,
            });
          }
        }
        return enrichBooking(rec);
      },
      async update({ where, data }) {
        const b = bookings.find((x) => x.id === where.id);
        if (!b) throw new Error('Booking not found');
        Object.assign(b, data, { updatedAt: new Date() });
        return enrichBooking(b);
      },
    },
    payment: {
      async findFirst({ where }) {
        return payments.find((p) => p.gatewayPaymentId === where.gatewayPaymentId) || null;
      },
      async findUnique({ where }) {
        const py = payments.find((p) => p.id === where.id || p.bookingId === where.bookingId);
        return py ? { ...py, booking: enrichBooking(bookings.find((b) => b.id === py.bookingId)) } : null;
      },
      async findMany() {
        return payments.map((p) => ({
          ...p,
          booking: enrichBooking(bookings.find((b) => b.id === p.bookingId)),
        }));
      },
      async count({ where } = {}) {
        return payments.filter((p) => !where?.status || p.status === where.status).length;
      },
      async aggregate({ where } = {}) {
        const matches = payments.filter((p) => !where?.status || p.status === where.status);
        return {
          _sum: { amountPkr: matches.reduce((s, p) => s + p.amountPkr, 0) },
          _count: { id: matches.length },
        };
      },
      async upsert({ where, update, create }) {
        let p = payments.find((x) => x.bookingId === where.bookingId);
        if (p) {
          applyInc(p, update);
          p.updatedAt = new Date();
          return { ...p };
        }
        const rec = { id: `pay_${seq++}`, createdAt: new Date(), updatedAt: new Date(), ...create };
        payments.push(rec);
        return { ...rec };
      },
      async update({ where, data }) {
        const p = payments.find((x) => x.id === where.id);
        applyInc(p, data);
        p.updatedAt = new Date();
        return { ...p };
      },
    },
    auditLog: {
      async create({ data }) {
        const rec = { id: `audit_${seq++}`, createdAt: new Date(), ...data };
        auditLogs.push(rec);
        return rec;
      },
    },
    _state: {
      packages,
      addOns,
      guides,
      guideAvailabilities,
      promoCodes,
      promoUsages,
      bookings,
      payments,
      auditLogs,
    },
  };

  return prisma;
}

test('Sprint 2 SQA Suite: Packages, Guides CNIC/Verification, Promos, Server-Authoritative Bookings, Signed Webhooks & Refunds', async () => {
  const prisma = makeSprint2Prisma();
  const cryptoSvc = new CryptoService(
    makeConfig({ ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' }),
  );
  const auditSvc = {
    async log(data) {
      await prisma.auditLog.create({ data });
    },
  };
  const emailLog = [];
  const notificationsSvc = {
    async sendCustomerBookingConfirmation(p) {
      emailLog.push({ type: 'customer', bookingId: p.bookingId, total: p.totalAmountFormatted });
    },
    async sendGuideDispatchNotification(p) {
      emailLog.push({ type: 'guide', bookingId: p.bookingId, guide: p.guideName });
    },
    async sendSms(to, msg) {
      emailLog.push({ type: 'sms', to, msg });
    },
  };

  const packagesSvc = new PackagesService(prisma, auditSvc);
  const guidesSvc = new GuidesService(prisma, cryptoSvc, auditSvc);
  const promoSvc = new PromoCodesService(prisma, auditSvc);
  const bookingsSvc = new BookingsService(prisma, promoSvc, auditSvc);

  // Set test webhook secrets for cryptographic verification assertions
  process.env.STRIPE_SECRET_KEY = 'sk_test_mock_sprint2_verifier';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_sprint2_secret';
  process.env.SAFEPAY_WEBHOOK_SECRET = 'sf_test_sprint2_secret';
  const paymentsSvc = new PaymentsService(prisma, notificationsSvc, auditSvc, cryptoSvc);

  // 1. Packages + Add-On CRUD
  const pkg = await packagesSvc.create(
    {
      slug: 'walled-city-walk',
      title: 'Walled City Heritage Walk',
      tier: 'CULTURAL',
      cityId: 'city_lhr',
      durationHours: 4,
      minParty: 1,
      maxParty: 8,
      basePricePkr: 500000, // PKR 5,000 in paisa
      description: 'Historic Delhi Gate & Wazir Khan walk.',
      included: ['Licensed Guide'],
      excluded: ['Tips'],
      itinerary: [{ timeSlot: '09:00 AM', title: 'Delhi Gate', description: 'Meet' }],
      images: ['https://example.com/1.jpg'],
      status: 'PUBLISHED',
    },
    'admin_1',
  );
  const pickupAddon = await packagesSvc.addAddOn(
    pkg.id,
    { name: 'Hotel Pickup', description: 'AC sedan', pricePkr: 250000 },
    'admin_1',
  );
  assert.equal(pkg.status, 'PUBLISHED');
  assert.equal(pickupAddon.pricePkr, 250000);

  // 2. Guide onboarding with CNIC encryption, police clearance & date blocking
  const rawCnic = '35202-9876543-1';
  const guide = await guidesSvc.create(
    {
      name: 'Tariq Mehmood',
      bio: 'Historian',
      gender: 'MALE',
      cityId: 'city_lhr',
      cnic: rawCnic,
      languages: ['Urdu', 'English'],
      specialities: ['Mughal History'],
      whatsappNumber: '+923008492551',
    },
    'admin_1',
  );
  assert.notEqual(prisma._state.guides[0].cnicEncrypted, rawCnic);
  assert.equal(cryptoSvc.decrypt(prisma._state.guides[0].cnicEncrypted), rawCnic);
  assert.equal(guide.cnicMasked, '35202-*******-1');

  // Pending guide is excluded from available public list until police verification
  let avail = await guidesSvc.findAvailable('city_lhr');
  assert.equal(avail.length, 0);

  await guidesSvc.verifyAndSetStatus(
    guide.id,
    { policeStatus: 'CLEARED', status: 'ACTIVE' },
    'admin_1',
  );
  const futureDate = new Date(Date.now() + 5 * 86_400_000).toISOString().split('T')[0];
  const anotherDate = new Date(Date.now() + 10 * 86_400_000).toISOString().split('T')[0];

  await guidesSvc.setDateAvailability(guide.id, futureDate, true, 'admin_1');
  avail = await guidesSvc.findAvailable('city_lhr', undefined, futureDate);
  assert.equal(avail.length, 0, 'Blocked date must hide guide from availability search');
  avail = await guidesSvc.findAvailable('city_lhr', undefined, anotherDate);
  assert.equal(avail.length, 1);

  // 3. Promo Code validation & constraints
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString();
  await promoSvc.create(
    {
      code: 'heritage10',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      maxUses: 5,
      maxPerUser: 1,
      validFrom: yesterday,
      validUntil: nextMonth,
      applicableTiers: ['CULTURAL'],
    },
    'admin_1',
  );

  // Tier mismatch rejection
  await assert.rejects(
    () => promoSvc.validateCode('HERITAGE10', 1000000, { tier: 'NATURE', userId: 'usr_1' }),
    /does not apply/i,
  );

  // 4. Server-Authoritative Booking Creation
  // 2 guests * 500000 + 250000 pickup = 1,250,000 paisa (PKR 12,500) - 10% (125,000) = 1,125,000 paisa
  const booking = await bookingsSvc.create('usr_1', {
    packageId: pkg.id,
    guideId: guide.id,
    startDate: anotherDate,
    partySize: 2,
    addOnIds: [pickupAddon.id],
    promoCode: 'HERITAGE10',
    currency: 'USD',
    gateway: 'STRIPE',
    safetyLayerOn: true,
    pickupLocation: 'Pearl Continental Lahore',
  });

  assert.equal(booking.status, 'PENDING_PAYMENT');
  assert.equal(booking.totalPkr, 1125000);
  assert.equal(booking.pricingBreakdown.discountPkr, 125000);
  // 1,125,000 paisa / 280 PKR/USD = 4018 cents ($40.18)
  assert.equal(booking.chargedAmount, Math.round(1125000 / 280));
  assert.ok(booking.slotHeldUntil > new Date());
  assert.equal(prisma._state.promoCodes[0].usedCount, 1);

  // Reject per-user promo reuse & reject double-booking overlapping held slot
  await assert.rejects(
    () => promoSvc.validateCode('HERITAGE10', 1000000, { tier: 'CULTURAL', userId: 'usr_1' }),
    /already redeemed/i,
  );
  await assert.rejects(
    () =>
      bookingsSvc.create('usr_1', {
        packageId: pkg.id,
        guideId: guide.id,
        startDate: anotherDate,
        partySize: 1,
      }),
    /unavailable/i,
  );

  // Reject booking directly on blocked date
  await assert.rejects(
    () =>
      bookingsSvc.create('usr_1', {
        packageId: pkg.id,
        guideId: guide.id,
        startDate: futureDate,
        partySize: 1,
      }),
    /unavailable/i,
  );

  // 5. Stripe HMAC Webhook Signature + Idempotency + Confirmation Notifications
  const stripePayloadObj = {
    id: 'evt_test_sprint2_1',
    type: 'payment_intent.succeeded',
    data: {
      object: {
        id: 'pi_test_sprint2_real_1',
        metadata: { bookingId: booking.id },
      },
    },
  };
  const stripePayloadStr = JSON.stringify(stripePayloadObj);
  const validStripeSig = Stripe.webhooks.generateTestHeaderString({
    payload: stripePayloadStr,
    secret: process.env.STRIPE_WEBHOOK_SECRET,
  });

  // Tampered signature must fail closed (Unauthorized)
  await assert.rejects(
    () => paymentsSvc.handleStripeWebhook(stripePayloadObj, 't=123,v1=deadbeef', stripePayloadStr),
    /Invalid Stripe webhook signature/i,
  );

  const firstWebhook = await paymentsSvc.handleStripeWebhook(
    stripePayloadObj,
    validStripeSig,
    stripePayloadStr,
  );
  assert.equal(firstWebhook.status, 'CONFIRMED');
  assert.equal(prisma._state.bookings[0].status, 'CONFIRMED');
  assert.equal(prisma._state.packages[0].bookingCount, 1);
  assert.equal(prisma._state.payments[0].status, 'SUCCESS');
  assert.equal(emailLog.length, 3, 'Customer email + guide email + guide WhatsApp SMS triggered');

  // Replay webhook -> strictly idempotent, bookingCount stays 1
  const replay = await paymentsSvc.handleStripeWebhook(
    stripePayloadObj,
    validStripeSig,
    stripePayloadStr,
  );
  assert.equal(replay.idempotent, true);
  assert.equal(prisma._state.packages[0].bookingCount, 1);

  // Safepay HMAC-SHA256 verification test
  const sfPayload = { data: { tracker: 'sf_track_1', metadata: { bookingId: booking.id }, state: 'PAID' } };
  const sfRaw = JSON.stringify(sfPayload);
  const validSfSig = crypto
    .createHmac('sha256', process.env.SAFEPAY_WEBHOOK_SECRET)
    .update(sfRaw)
    .digest('hex');

  await assert.rejects(
    () => paymentsSvc.handleSafepayWebhook(sfPayload, '0'.repeat(validSfSig.length), sfRaw),
    /Invalid Safepay webhook signature/i,
  );
  const sfReplay = await paymentsSvc.handleSafepayWebhook(sfPayload, validSfSig, sfRaw);
  assert.equal(sfReplay.idempotent, true);

  // Admin full refund (on staging/non-live pi prefix to avoid external Stripe network call)
  prisma._state.payments[0].gatewayPaymentId = `pi_staging_${booking.id}`;
  const refunded = await paymentsSvc.refundAdmin(
    prisma._state.payments[0].id,
    undefined,
    'Guest requested full refund',
    'admin_1',
  );
  assert.equal(refunded.status, 'REFUNDED');
  assert.equal(prisma._state.bookings[0].status, 'CANCELLED');

  // Admin soft-archive package when booking history exists
  const removed = await packagesSvc.remove(pkg.id, 'admin_1');
  assert.equal(removed.archived, true);
  assert.equal(prisma._state.packages[0].status, 'DRAFT');
});
