import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const API_ROOT = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(API_ROOT, '..', '..');

const bcrypt = require('bcrypt');
const { CryptoService } = require(`${API_ROOT}/dist/common/crypto.service.js`);
const { AuthService } = require(`${API_ROOT}/dist/auth/auth.service.js`);
const { UsersService } = require(`${API_ROOT}/dist/users/users.service.js`);
const { CitiesService } = require(`${API_ROOT}/dist/cities/cities.service.js`);
const { AdminAuthGuard } = require(`${API_ROOT}/dist/common/guards/admin-auth.guard.js`);
const { RolesGuard, AdminRole } = require(`${API_ROOT}/dist/common/guards/roles.guard.js`);

function makeConfig(map) {
  return {
    getOrThrow(key) {
      if (!(key in map) || map[key] === undefined) {
        throw new Error(`Configuration key "${key}" does not exist`);
      }
      return map[key];
    },
    get(key, def) {
      return key in map && map[key] !== undefined ? map[key] : def;
    },
  };
}

function makeInMemoryPrisma() {
  let seq = 1;
  const users = [];
  const adminUsers = [];
  const sessions = [];
  const emailTokens = [];
  const resetTokens = [];
  const cities = [];
  const auditLogs = [];

  return {
    user: {
      async findUnique({ where }) {
        return users.find((u) => (where.id && u.id === where.id) || (where.email && u.email === where.email)) ?? null;
      },
      async findFirst({ where }) {
        if (where?.OR) {
          return users.find((u) =>
            where.OR.some((cond) => Object.entries(cond).every(([k, v]) => u[k] === v))
          ) ?? null;
        }
        return users.find((u) => Object.entries(where || {}).every(([k, v]) => u[k] === v)) ?? null;
      },
      async create({ data }) {
        const record = {
          id: `usr_${seq++}`,
          phone: null,
          country: null,
          avatarUrl: null,
          googleId: null,
          emailVerified: false,
          passwordHash: null,
          emergencyContactEnc: null,
          dietaryPreferences: [],
          mobilityNotes: null,
          walletCreditPkr: 0,
          loginAttempts: 0,
          lockedUntil: null,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        users.push(record);
        return { ...record };
      },
      async update({ where, data }) {
        const u = users.find((x) => x.id === where.id);
        if (!u) throw new Error('User not found');
        Object.assign(u, data, { updatedAt: new Date() });
        return { ...u };
      },
    },
    adminUser: {
      async findUnique({ where }) {
        return adminUsers.find((a) => (where.id && a.id === where.id) || (where.email && a.email === where.email)) ?? null;
      },
      async update({ where, data }) {
        const a = adminUsers.find((x) => x.id === where.id);
        Object.assign(a, data, { updatedAt: new Date() });
        return { ...a };
      },
    },
    session: {
      async create({ data }) {
        const rec = { id: `ses_${seq++}`, createdAt: new Date(), rememberMe: false, ...data };
        sessions.push(rec);
        return { ...rec };
      },
      async findUnique({ where, include }) {
        const s = sessions.find((x) => x.token === where.token);
        if (!s) return null;
        if (include?.user) {
          const user = users.find((u) => u.id === s.userId) ?? null;
          return { ...s, user: user ? { ...user } : null };
        }
        return { ...s };
      },
      async delete({ where }) {
        const idx = sessions.findIndex((x) => x.token === where.token);
        if (idx >= 0) return sessions.splice(idx, 1)[0];
        return null;
      },
      async deleteMany({ where }) {
        let count = 0;
        for (let i = sessions.length - 1; i >= 0; i--) {
          if (Object.entries(where).every(([k, v]) => sessions[i][k] === v)) {
            sessions.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    emailVerificationToken: {
      async upsert({ where, create, update }) {
        const existing = emailTokens.find((t) => t.userId === where.userId);
        if (existing) { Object.assign(existing, update); return { ...existing }; }
        const rec = { id: `evt_${seq++}`, ...create };
        emailTokens.push(rec);
        return { ...rec };
      },
      async findUnique({ where, include }) {
        const rec = emailTokens.find((t) => t.token === where.token);
        if (!rec) return null;
        if (include?.user) {
          const user = users.find((u) => u.id === rec.userId) ?? null;
          return { ...rec, user };
        }
        return { ...rec };
      },
      async delete({ where }) {
        const idx = emailTokens.findIndex((t) => t.token === where.token);
        if (idx >= 0) return emailTokens.splice(idx, 1)[0];
        return null;
      },
    },
    passwordResetToken: {
      async upsert({ where, create, update }) {
        const existing = resetTokens.find((t) => t.userId === where.userId);
        if (existing) { Object.assign(existing, update); return { ...existing }; }
        const rec = { id: `prt_${seq++}`, ...create };
        resetTokens.push(rec);
        return { ...rec };
      },
      async findUnique({ where }) {
        return resetTokens.find((t) => t.token === where.token) ?? null;
      },
      async delete({ where }) {
        const idx = resetTokens.findIndex((t) => t.token === where.token);
        if (idx >= 0) return resetTokens.splice(idx, 1)[0];
        return null;
      },
    },
    city: {
      async findMany({ where } = {}) {
        const list = where?.isActive !== undefined
          ? cities.filter((c) => c.isActive === where.isActive)
          : [...cities];
        return list.sort((a, b) => a.sortOrder - b.sortOrder).map((c) => ({ ...c, _count: { packages: 0, guides: 0 } }));
      },
      async findUnique({ where }) {
        return cities.find((c) => (where.id && c.id === where.id) || (where.slug && c.slug === where.slug)) ?? null;
      },
      async create({ data }) {
        const rec = { id: `city_${seq++}`, ...data, createdAt: new Date(), updatedAt: new Date() };
        cities.push(rec);
        return { ...rec };
      },
      async update({ where, data }) {
        const c = cities.find((x) => x.id === where.id);
        Object.assign(c, data, { updatedAt: new Date() });
        return { ...c };
      },
      async delete({ where }) {
        const idx = cities.findIndex((x) => x.id === where.id);
        return cities.splice(idx, 1)[0];
      },
    },
    referral: { async create() { return {}; } },
    auditLog: { async create({ data }) { auditLogs.push(data); return data; } },
    async $transaction(ops) { return Promise.all(ops); },
    _store: { users, adminUsers, sessions, emailTokens, resetTokens, cities, auditLogs },
  };
}

test('CryptoService: strict key check, AES-256-GCM roundtrip & tamper detection', () => {
  assert.throws(() => new CryptoService(makeConfig({})), /ENCRYPTION_KEY/);
  const cryptoSvc = new CryptoService(makeConfig({
    ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  }));
  const payload = JSON.stringify({ name: 'Farhan Khan', phone: '+923001234567' });
  const c1 = cryptoSvc.encrypt(payload);
  const c2 = cryptoSvc.encrypt(payload);
  assert.notEqual(c1, c2);
  assert.equal(cryptoSvc.decrypt(c1), payload);
  const parts = c1.split(':');
  parts[2] = parts[2].slice(0, -2) + (parts[2].endsWith('AA') ? 'BB' : 'AA');
  assert.throws(() => cryptoSvc.decrypt(parts.join(':')));
});

test('AuthService: customer auth, whitespace brute-force guard, Google SSO & AdminUser authentication', async () => {
  const prisma = makeInMemoryPrisma();
  const cryptoSvc = new CryptoService(makeConfig({
    ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  }));
  const auditSvc = { logs: [], async log(d) { this.logs.push(d); } };
  const sentEmails = [];
  const notifSvc = {
    async sendWelcomeEmail(id) { sentEmails.push({ type: 'welcome', id }); },
    async sendVerificationEmail(id, token) { sentEmails.push({ type: 'verify', id, token }); },
    async sendPasswordResetEmail(id, token) { sentEmails.push({ type: 'reset', id, token }); },
  };
  const authSvc = new AuthService(prisma, {}, makeConfig({}), cryptoSvc, auditSvc, notifSvc);

  const signupRes = await authSvc.signup(
    { name: 'Zoya Khan', email: '  Zoya@Example.com ', password: 'ZoyaStrong#99' },
    '127.0.0.1',
  );
  assert.equal(signupRes.user.email, 'zoya@example.com');
  assert.equal(signupRes.user.passwordHash, undefined);

  await assert.rejects(() => authSvc.signup({ name: 'Z', email: 'zoya@example.com', password: 'ZoyaStrong#99' }), /already exists/);
  await authSvc.login('zoya@example.com', 'ZoyaStrong#99', true);

  for (let i = 0; i < 5; i++) {
    await assert.rejects(() => authSvc.login('  ZOYA@Example.com  ', 'WrongPass!', false), /Invalid email/);
  }
  await assert.rejects(() => authSvc.login('zoya@example.com', 'ZoyaStrong#99', false), /Account locked/);

  await authSvc.forgotPassword('zoya@example.com');
  const resetToken = sentEmails.find((e) => e.type === 'reset').token;
  await authSvc.resetPassword(resetToken, 'NewStrongPass9');
  assert.equal(prisma._store.sessions.length, 0);

  await authSvc.login('zoya@example.com', 'NewStrongPass9', false);

  const gRes = await authSvc.googleLogin({
    googleId: 'g-1',
    email: '  Traveler@Gmail.com ',
    name: 'Amina Tariq',
  });
  assert.equal(gRes.user.email, 'traveler@gmail.com');
  await assert.rejects(() => authSvc.googleLogin({ googleId: 'g-2', email: '', name: 'X' }), /email/);

  // Real AdminUser authentication
  const adminHash = await bcrypt.hash('ChangeMe@123', 10);
  prisma._store.adminUsers.push({
    id: 'adm_1',
    email: 'admin@daastaan-e-pakistan.com',
    name: 'Ahmad Fawad',
    passwordHash: adminHash,
    role: 'SUPER_ADMIN',
    isActive: true,
  });

  await assert.rejects(() => authSvc.adminLogin('admin@daastaan-e-pakistan.com', 'WrongPass'), /Invalid admin credentials/);
  const adminRes = await authSvc.adminLogin('  ADMIN@daastaan-e-pakistan.com ', 'ChangeMe@123', '127.0.0.1');
  assert.equal(adminRes.isAdmin, true);
  assert.equal(adminRes.role, 'SUPER_ADMIN');
  assert.ok(await authSvc.validateAdmin('adm_1'));

  prisma._store.adminUsers[0].isActive = false;
  await assert.rejects(() => authSvc.adminLogin('admin@daastaan-e-pakistan.com', 'ChangeMe@123'), /inactive/);
  assert.equal(await authSvc.validateAdmin('adm_1'), null);
});

test('UsersService, CitiesService & Guards', async () => {
  const prisma = makeInMemoryPrisma();
  const cryptoSvc = new CryptoService(makeConfig({
    ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  }));
  const usersSvc = new UsersService(prisma, cryptoSvc, { async log() {} });
  const citiesSvc = new CitiesService(prisma);

  const u = await prisma.user.create({ data: { name: 'Ali Raza', email: 'ali@example.com', referralCode: 'ALI-1234' } });
  await usersSvc.updateEmergencyContact(u.id, { name: 'Sara', relationship: 'Sister', phone: '+923009998877' });
  const profile = await usersSvc.findById(u.id);
  assert.equal(profile.emergencyContact.name, 'Sara');
  await usersSvc.softDelete(u.id);
  await assert.rejects(() => usersSvc.findById(u.id), /not found/);

  const c = await citiesSvc.create({
    name: 'Lahore',
    slug: 'Lahore',
    heroImage: '/x.jpg',
    introCopy: 'Heart',
    seoTitle: 'Lahore',
    seoDescription: 'Desc',
    isActive: true,
    sortOrder: 1,
  });
  assert.equal(c.slug, 'lahore');
  assert.equal((await citiesSvc.findAll(true)).length, 1);

  const guard = new AdminAuthGuard();
  assert.throws(() => guard.handleRequest(null, { isAdmin: false }, null, {}), /Admin access required/);
  const rolesGuard = new RolesGuard({ getAllAndOverride: () => [AdminRole.SUPER_ADMIN] });
  assert.equal(rolesGuard.canActivate({
    getHandler: () => {},
    getClass: () => {},
    switchToHttp: () => ({ getRequest: () => ({ user: { role: AdminRole.SUPER_ADMIN } }) }),
  }), true);
});

test('Repository Security Hygiene: no secrets in tracked web/admin auth files', () => {
  const webAuth = fs.readFileSync(path.join(REPO_ROOT, 'apps/web/auth.ts'), 'utf8');
  assert.ok(!webAuth.includes('GOCSPX-'));
  const adminLoginRoute = fs.readFileSync(path.join(REPO_ROOT, 'apps/admin/app/api/auth/login/route.ts'), 'utf8');
  assert.ok(adminLoginRoute.includes('/auth/admin/login'));
  assert.ok(adminLoginRoute.includes("process.env.NODE_ENV === 'production'"));
});
