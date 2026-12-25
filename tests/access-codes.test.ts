import { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv } from '../src/config/env';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../src/modules/auth/auth.service';
import {
  INVALID_ACCESS_CODE_MESSAGE,
  buildAccessCodeHint,
  generateAccessInviteCode,
  hashAccessInviteCode,
} from '../src/modules/invites/access-codes.service';

function makeEnv(): AppEnv {
  return {
    NODE_ENV: 'test',
    PORT: 3000,
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    APP_BASE_URL: 'https://vernapsi.com.br',
    ENABLE_DEV_ROUTES: false,
    CALENDAR_PROVIDER: 'local',
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    REMINDER_ENABLED: false,
    REMINDER_CRON_EXPRESSION: '0 * * * *',
    REMINDER_HOURS_BEFORE: 24,
    SESSION_SECRET: 'test-session-secret-that-is-at-least-32-chars-long',
    SESSION_TTL_DAYS: 7,
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CLINICAL_DATA_ENCRYPTION_KEY:
      'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    ADMIN_API_KEY: 'test-admin-key',
    TZ: 'America/Sao_Paulo',
  } as AppEnv;
}

function createFakeAccessCodesDb() {
  const profs = new Map<string, any>();
  const credentials = new Map<string, { professionalId: string; passwordHash: string }>();
  const sessions = new Map<string, any>();
  const subscriptions = new Map<string, any>();
  const subAudits: any[] = [];
  const adminAudits: any[] = [];
  const codes = new Map<string, any>();
  const redemptions = new Map<string, any>();

  let seq = 0;
  const uuid = () => {
    seq += 1;
    return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
  };

  function makeProf(overrides: Partial<any> = {}) {
    const now = new Date();
    return {
      id: uuid(),
      name: 'Prof Teste',
      displayName: 'Prof Teste',
      slug: `prof-${seq}`,
      email: `prof-${seq}@vernapsi.test`,
      crp: null,
      avatarMode: 'initials',
      avatarVersion: 0,
      profileCustomized: false,
      timezone: 'America/Sao_Paulo',
      sessionDurationMinutes: 50,
      bufferMinutes: 10,
      minAdvanceHours: 2,
      isBookingOpen: true,
      bookingWindowDays: 30,
      calendarProvider: 'LOCAL',
      googleCalendarConnected: false,
      autoCreateGoogleMeet: false,
      role: 'professional',
      accountStatus: 'active',
      approvedAt: now,
      approvedBy: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  // Snapshot helpers so failed transactions roll back atomically just like PostgreSQL
  function snapshot() {
    return {
      profs: new Map(Array.from(profs.entries()).map(([k, v]) => [k, { ...v }])),
      credentials: new Map(Array.from(credentials.entries()).map(([k, v]) => [k, { ...v }])),
      sessions: new Map(Array.from(sessions.entries()).map(([k, v]) => [k, { ...v }])),
      subscriptions: new Map(Array.from(subscriptions.entries()).map(([k, v]) => [k, { ...v }])),
      codes: new Map(Array.from(codes.entries()).map(([k, v]) => [k, { ...v }])),
      redemptions: new Map(Array.from(redemptions.entries()).map(([k, v]) => [k, { ...v }])),
    };
  }

  function restore(s: ReturnType<typeof snapshot>) {
    profs.clear();
    s.profs.forEach((v, k) => profs.set(k, v));
    credentials.clear();
    s.credentials.forEach((v, k) => credentials.set(k, v));
    sessions.clear();
    s.sessions.forEach((v, k) => sessions.set(k, v));
    subscriptions.clear();
    s.subscriptions.forEach((v, k) => subscriptions.set(k, v));
    codes.clear();
    s.codes.forEach((v, k) => codes.set(k, v));
    redemptions.clear();
    s.redemptions.forEach((v, k) => redemptions.set(k, v));
  }

  // Simulate atomic row lock / SQL UPDATE ... WHERE used_count < max_uses RETURNING *
  const prisma: any = {
    $transaction: async <T>(fn: (tx: any) => Promise<T>): Promise<T> => {
      const snap = snapshot();
      try {
        return await fn(prisma);
      } catch (err) {
        restore(snap);
        throw err;
      }
    },
    $queryRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: any[]) => {
      const [codeHash, now] = values as [string, Date];
      const row = Array.from(codes.values()).find((c) => c.codeHash === codeHash);
      if (!row) return [];
      if (row.revokedAt !== null) return [];
      if (row.expiresAt && row.expiresAt.getTime() <= now.getTime()) return [];
      if (row.usedCount >= row.maxUses) return [];
      row.usedCount += 1;
      return [
        {
          id: row.id,
          code_hint: row.codeHint,
          plan_tier: row.planTier,
          bound_email: row.boundEmail,
          max_uses: row.maxUses,
          used_count: row.usedCount,
          expires_at: row.expiresAt,
          revoked_at: row.revokedAt,
        },
      ];
    }),
    professional: {
      findUnique: vi.fn(async ({ where, include }: any) => {
        const found = where.id
          ? profs.get(where.id)
          : where.slug
            ? Array.from(profs.values()).find((p) => p.slug === where.slug)
            : where.email
              ? Array.from(profs.values()).find((p) => p.email === where.email)
              : null;
        if (!found) return null;
        return include?.credential
          ? { ...found, credential: credentials.get(found.id) ?? null }
          : found;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        if (where.email) {
          return Array.from(profs.values()).find((p) => p.email === where.email) ?? null;
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = makeProf(data);
        profs.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = profs.get(where.id);
        if (!existing) throw new Error('Not found');
        Object.assign(existing, data, { updatedAt: new Date() });
        return existing;
      }),
    },
    professionalCredential: {
      create: vi.fn(async ({ data }: any) => {
        credentials.set(data.professionalId, {
          professionalId: data.professionalId,
          passwordHash: data.passwordHash,
        });
        return data;
      }),
    },
    availabilityRule: {
      createMany: vi.fn(async () => ({ count: 10 })),
    },
    session: {
      findUnique: vi.fn(async ({ where }: any) => {
        const s = sessions.get(where.tokenHash);
        if (!s || s.revokedAt) return null;
        const prof = profs.get(s.professionalId);
        if (!prof) return null;
        return { ...s, professional: prof };
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: uuid(), lastSeenAt: new Date(), revokedAt: null, ...data };
        sessions.set(row.tokenHash, row);
        return row;
      }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    subscription: {
      findUnique: vi.fn(async ({ where }: any) =>
        Array.from(subscriptions.values()).find((s) =>
          where.professionalId ? s.professionalId === where.professionalId : s.id === where.id,
        ) ?? null,
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: uuid(), ...data, createdAt: new Date(), updatedAt: new Date() };
        subscriptions.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = subscriptions.get(where.id);
        if (!existing) throw new Error('Not found');
        Object.assign(existing, data, { updatedAt: new Date() });
        return existing;
      }),
    },
    subscriptionAuditLog: {
      create: vi.fn(async ({ data }: any) => {
        subAudits.push(data);
        return data;
      }),
    },
    adminAuditLog: {
      create: vi.fn(async ({ data }: any) => {
        adminAudits.push(data);
        return data;
      }),
    },
    accessInviteCode: {
      findMany: vi.fn(async () =>
        Array.from(codes.values()).map((c) => ({
          ...c,
          redemptions: Array.from(redemptions.values())
            .filter((r) => r.inviteCodeId === c.id)
            .map((r) => ({
              ...r,
              professional: profs.get(r.professionalId) ?? null,
            })),
        })),
      ),
      findUnique: vi.fn(async ({ where }: any) => {
        const found = where.id
          ? codes.get(where.id)
          : Array.from(codes.values()).find((c) => c.codeHash === where.codeHash);
        if (!found) return null;
        return {
          ...found,
          redemptions: Array.from(redemptions.values())
            .filter((r) => r.inviteCodeId === found.id)
            .map((r) => ({
              ...r,
              professional: profs.get(r.professionalId) ?? null,
            })),
        };
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: uuid(), createdAt: new Date(), revokedAt: null, ...data };
        codes.set(row.id, row);
        return { ...row, redemptions: [] };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = codes.get(where.id);
        if (!existing) throw new Error('Not found');
        Object.assign(existing, data);
        return {
          ...existing,
          redemptions: Array.from(redemptions.values())
            .filter((r) => r.inviteCodeId === existing.id)
            .map((r) => ({ ...r, professional: profs.get(r.professionalId) ?? null })),
        };
      }),
    },
    accessInviteRedemption: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = `${where.inviteCodeId_professionalId.inviteCodeId}:${where.inviteCodeId_professionalId.professionalId}`;
        return redemptions.get(key) ?? null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const key = `${data.inviteCodeId}:${data.professionalId}`;
        if (redemptions.has(key)) throw new Error('Unique constraint');
        const row = { id: uuid(), redeemedAt: new Date(), ...data };
        redemptions.set(key, row);
        return row;
      }),
    },
  };

  function issueCookie(professionalId: string) {
    const raw = `tok_${uuid()}`;
    const tokenHash = hashSessionToken(raw);
    sessions.set(tokenHash, {
      id: uuid(),
      tokenHash,
      professionalId,
      lastSeenAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
    });
    return `${SESSION_COOKIE_NAME}=${raw}`;
  }

  return {
    prisma: prisma as unknown as PrismaClient,
    profs,
    credentials,
    subscriptions,
    subAudits,
    adminAudits,
    codes,
    redemptions,
    makeProf,
    issueCookie,
    uuid,
  };
}

describe('Códigos de Convite / Tokens de Acesso Seguros', () => {
  it('gera código Crockford Base32 legível e armazena apenas hash SHA-256 + hint mascarado', async () => {
    const sample = generateAccessInviteCode();
    expect(sample).toMatch(/^VPSI-[A-HJ-KM-NP-TV-Z2-9]{4}(-[A-HJ-KM-NP-TV-Z2-9]{4}){3}$/);
    expect(buildAccessCodeHint(sample)).toMatch(/^VPSI-[A-HJ-KM-NP-TV-Z2-9]{4}-••••$/);

    const db = createFakeAccessCodesDb();
    const admin = db.makeProf({ role: 'admin', email: 'admin@vernapsi.test' });
    const regular = db.makeProf({ role: 'professional', email: 'user@vernapsi.test' });
    db.profs.set(admin.id, admin);
    db.profs.set(regular.id, regular);

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const adminCookie = db.issueCookie(admin.id);
    const userCookie = db.issueCookie(regular.id);

    // Non-admin / unauth get stealth 404
    expect((await app.inject({ method: 'GET', url: '/api/admin/access-codes' })).statusCode).toBe(404);
    expect((await app.inject({ method: 'POST', url: '/api/admin/access-codes', headers: { cookie: userCookie } })).statusCode).toBe(404);

    // Admin creates code
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/admin/access-codes',
      headers: { cookie: adminCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({
        planTier: 'shared_room',
        boundEmail: 'Ana@Consultorio.com.br',
        maxUses: 1,
        expiresInDays: 30,
        label: 'Piloto Ana',
      }),
    });
    expect(createRes.statusCode).toBe(201);
    const body = createRes.json();
    expect(body.plainCode).toMatch(/^VPSI-[A-HJ-KM-NP-TV-Z2-9]{4}(-[A-HJ-KM-NP-TV-Z2-9]{4}){3}$/);
    expect(body.redeemUrl).toContain('/acesso?codigo=');

    // Plain code is NOT stored in DB
    const storedRows = Array.from(db.codes.values());
    expect(storedRows).toHaveLength(1);
    expect(JSON.stringify(storedRows[0])).not.toContain(body.plainCode);
    expect(storedRows[0].codeHash).toBe(hashAccessInviteCode(body.plainCode));
    expect(storedRows[0].boundEmail).toBe('ana@consultorio.com.br');

    // Listing does NOT expose plainCode
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/admin/access-codes',
      headers: { cookie: adminCookie },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body).not.toContain(body.plainCode);
    expect(listRes.json().codes[0].status).toBe('ativo');

    await app.close();
  });

  it('aplica anti-enumeração uniforme em qualquer falha e não vaza bound_email/label/used_count', async () => {
    const db = createFakeAccessCodesDb();
    const admin = db.makeProf({ role: 'admin', email: 'admin@vernapsi.test' });
    db.profs.set(admin.id, admin);

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const adminCookie = db.issueCookie(admin.id);

    const validCreated = (
      await app.inject({
        method: 'POST',
        url: '/api/admin/access-codes',
        headers: { cookie: adminCookie, 'content-type': 'application/json' },
        payload: JSON.stringify({
          planTier: 'clinic',
          boundEmail: 'restrito@clinica.test',
          label: 'SEGREDO_INTERNO_ADMIN',
          maxUses: 2,
          expiresInDays: 15,
        }),
      })
    ).json();

    // Validate accepts code without hyphens and lowercased, returns safe fields only
    const strippedLower = validCreated.plainCode.replace(/-/g, '').toLowerCase();
    const valOk = await app.inject({
      method: 'POST',
      url: '/api/access-codes/validate',
      headers: { 'content-type': 'application/json' },
      remoteAddress: '10.0.0.1',
      payload: JSON.stringify({ code: strippedLower }),
    });
    expect(valOk.statusCode).toBe(200);
    expect(valOk.json()).toEqual({
      valid: true,
      planTier: 'clinic',
      planLabel: 'Clínica',
      requiresSpecificEmail: true,
    });
    expect(valOk.body).not.toContain('restrito@clinica.test');
    expect(valOk.body).not.toContain('SEGREDO_INTERNO_ADMIN');
    expect(valOk.body).not.toContain('usedCount');

    // Non-existent code
    const missRes = await app.inject({
      method: 'POST',
      url: '/api/access-codes/validate',
      remoteAddress: '10.0.0.2',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ code: 'VPSI-AAAA-BBBB-CCCC-DDDD' }),
    });
    expect(missRes.statusCode).toBe(400);
    expect(missRes.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);

    // Wrong bound_email on redeem returns same generic 400 and rolls back used_count
    const wrongEmailRes = await app.inject({
      method: 'POST',
      url: '/api/access-codes/redeem',
      remoteAddress: '10.0.0.3',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({
        code: validCreated.plainCode,
        name: 'Intruso',
        email: 'outro@clinica.test',
        password: 'Password123',
      }),
    });
    expect(wrongEmailRes.statusCode).toBe(400);
    expect(wrongEmailRes.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);
    expect(Array.from(db.codes.values())[0].usedCount).toBe(0);

    // Revoked code returns same generic 400
    await app.inject({
      method: 'DELETE',
      url: `/api/admin/access-codes/${validCreated.code.id}`,
      headers: { cookie: adminCookie },
    });
    const revRes = await app.inject({
      method: 'POST',
      url: '/api/access-codes/validate',
      remoteAddress: '10.0.0.4',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ code: validCreated.plainCode }),
    });
    expect(revRes.statusCode).toBe(400);
    expect(revRes.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);

    // Expired code returns same generic 400
    const expCreated = (
      await app.inject({
        method: 'POST',
        url: '/api/admin/access-codes',
        headers: { cookie: adminCookie, 'content-type': 'application/json' },
        payload: JSON.stringify({ planTier: 'solo', expiresInDays: 1 }),
      })
    ).json();
    db.codes.get(expCreated.code.id).expiresAt = new Date(Date.now() - 10_000);
    const expRes = await app.inject({
      method: 'POST',
      url: '/api/access-codes/validate',
      remoteAddress: '10.0.0.5',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ code: expCreated.plainCode }),
    });
    expect(expRes.statusCode).toBe(400);
    expect(expRes.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);

    await app.close();
  });

  it('garante consumo atômico em concorrência (max_uses = 1 -> 1 sucesso e 1 falha 400)', async () => {
    const db = createFakeAccessCodesDb();
    const admin = db.makeProf({ role: 'admin', email: 'admin@vernapsi.test' });
    db.profs.set(admin.id, admin);

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const adminCookie = db.issueCookie(admin.id);

    const created = (
      await app.inject({
        method: 'POST',
        url: '/api/admin/access-codes',
        headers: { cookie: adminCookie, 'content-type': 'application/json' },
        payload: JSON.stringify({ planTier: 'shared_room', maxUses: 1 }),
      })
    ).json();

    const [r1, r2] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        remoteAddress: '10.1.0.1',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({
          code: created.plainCode,
          name: 'Dra. Um',
          email: 'um@vernapsi.test',
          password: 'Password123',
        }),
      }),
      app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        remoteAddress: '10.1.0.2',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({
          code: created.plainCode,
          name: 'Dra. Dois',
          email: 'dois@vernapsi.test',
          password: 'Password123',
        }),
      }),
    ]);

    const statuses = [r1.statusCode, r2.statusCode].sort();
    expect(statuses).toEqual([201, 400]);
    const failed = r1.statusCode === 400 ? r1 : r2;
    const succeeded = r1.statusCode === 201 ? r1 : r2;
    expect(failed.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);
    expect(succeeded.json().planTier).toBe('shared_room');
    expect(succeeded.headers['set-cookie']).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(succeeded.headers['set-cookie']).toContain('HttpOnly');

    // Subsequent password login works for newly created account
    const registeredEmail = succeeded.json().professional.email;
    const pwdLogin = await app.inject({
      method: 'POST',
      url: '/auth/password-login',
      remoteAddress: '10.1.0.3',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ email: registeredEmail, password: 'Password123' }),
    });
    expect(pwdLogin.statusCode).toBe(200);
    expect(pwdLogin.headers['set-cookie']).toContain(`${SESSION_COOKIE_NAME}=`);

    // Password is stored hashed with scrypt, never plaintext
    const storedCred = Array.from(db.credentials.values())[0]!;
    expect(storedCred.passwordHash.startsWith('scrypt:')).toBe(true);
    expect(storedCred.passwordHash).not.toContain('Password123');

    await app.close();
  });

  it('ativa conta pending_approval autenticada com o plano do convite e aplica rate limit 429', async () => {
    const db = createFakeAccessCodesDb();
    const admin = db.makeProf({ role: 'admin', email: 'admin@vernapsi.test' });
    const pendingUser = db.makeProf({
      role: 'professional',
      accountStatus: 'pending_approval',
      approvedAt: null,
      email: 'pendente@vernapsi.test',
    });
    db.profs.set(admin.id, admin);
    db.profs.set(pendingUser.id, pendingUser);

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const adminCookie = db.issueCookie(admin.id);
    const pendingCookie = db.issueCookie(pendingUser.id);

    const created = (
      await app.inject({
        method: 'POST',
        url: '/api/admin/access-codes',
        headers: { cookie: adminCookie, 'content-type': 'application/json' },
        payload: JSON.stringify({ planTier: 'clinic', maxUses: 5 }),
      })
    ).json();

    const redeemAuth = await app.inject({
      method: 'POST',
      url: '/api/access-codes/redeem',
      remoteAddress: '10.2.0.1',
      headers: { cookie: pendingCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ code: created.plainCode }),
    });
    expect(redeemAuth.statusCode).toBe(200);
    expect(redeemAuth.json().planTier).toBe('clinic');
    expect(db.profs.get(pendingUser.id).accountStatus).toBe('active');

    // Same user cannot consume same code twice
    const redeemTwice = await app.inject({
      method: 'POST',
      url: '/api/access-codes/redeem',
      remoteAddress: '10.2.0.2',
      headers: { cookie: pendingCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ code: created.plainCode }),
    });
    expect(redeemTwice.statusCode).toBe(400);
    expect(redeemTwice.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);

    // Rate limit blocks after 8 attempts from the same IP
    let got429 = false;
    for (let i = 0; i < 9; i += 1) {
      const r = await app.inject({
        method: 'POST',
        url: '/api/access-codes/validate',
        remoteAddress: '10.3.0.99',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ code: 'VPSI-ZZZZ-ZZZZ-ZZZZ-ZZZZ' }),
      });
      if (r.statusCode === 429) {
        got429 = true;
        break;
      }
    }
    expect(got429).toBe(true);

    // SSR /acesso and /login checks
    const acessoRes = await app.inject({ method: 'GET', url: `/acesso?codigo=${encodeURIComponent(created.plainCode)}` });
    expect(acessoRes.statusCode).toBe(200);
    expect(acessoRes.headers['content-language']).toBe('pt-BR');
    expect(acessoRes.headers['cache-control']).toBe('no-store');
    expect(acessoRes.headers['x-robots-tag']).toContain('noindex');
    expect(acessoRes.headers['content-security-policy']).toContain("script-src 'self' 'nonce-");
    expect(acessoRes.body).toContain('<html lang="pt-BR">');
    expect(acessoRes.body).not.toContain('/panel-app.js');
    expect(acessoRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const noScripts = acessoRes.body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    expect(noScripts).not.toMatch(/\son[a-z]+\s*=/i);

    const loginRes = await app.inject({ method: 'GET', url: '/login' });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.body).toContain('Tenho um código de convite');
    expect(loginRes.body.length).toBeLessThan(20_000);

    await app.close();
  });

  it('marca pedido da lista de espera como invited ao gerar convite vinculado a waitlistRequestId', async () => {
    const db = createFakeAccessCodesDb();
    const admin = db.makeProf({ role: 'admin', email: 'admin@vernapsi.test' });
    db.profs.set(admin.id, admin);

    const waitlistId = '00000000-0000-4000-8000-000000000777';
    const waitlistRow = {
      id: waitlistId,
      name: 'Dra. Júlia',
      email: 'julia@consultorio.com.br',
      desiredPlanTier: 'shared_room',
      note: null,
      status: 'pending',
      createdAt: new Date(),
    };
    (db.prisma as any).accessWaitlistRequest = {
      update: vi.fn(async ({ where, data }: any) => {
        if (where.id === waitlistId) {
          Object.assign(waitlistRow, data);
          return waitlistRow;
        }
        throw new Error('Not found');
      }),
    };

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const adminCookie = db.issueCookie(admin.id);
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/access-codes',
      headers: { cookie: adminCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({
        planTier: 'shared_room',
        boundEmail: 'julia@consultorio.com.br',
        waitlistRequestId: waitlistId,
      }),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().waitlistUpdated).toBe(true);
    expect(waitlistRow.status).toBe('invited');
    await app.close();
  });
});
