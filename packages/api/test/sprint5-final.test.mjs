import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const API_ROOT = path.resolve(import.meta.dirname, '..');

const { parseSentryDsn, ObservabilityService } = require(`${API_ROOT}/dist/common/observability.service.js`);
const { NotificationsService } = require(`${API_ROOT}/dist/notifications/notifications.service.js`);
const { MediaService } = require(`${API_ROOT}/dist/content/media.service.js`);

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

    // Initial state -> unsubscribed
    const initial = await notifications.getPushPreferences('user_1');
    assert.equal(initial.subscribed, false);

    // Reject malformed subscription
    await assert.rejects(
      () => notifications.subscribeWebPush('user_1', { endpoint: '', keys: {} }),
      /Valid browser PushSubscription object is required/,
    );

    // Subscribe + persist preferences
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

    // Unsubscribe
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

test('Final WBS Suite: Cloudinary Upload Signature & Strict Image Validation', async () => {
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
