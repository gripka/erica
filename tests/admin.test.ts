import { PrismaClient, Professional } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { GoogleOAuthClient } from '../src/modules/auth/google-oauth.client';
import { parseAdminCliArgs, runAdminCliCommand } from '../src/scripts/admin-cli';

const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_TOKEN_KEY = randomBytes(32).toString('hex');
const TEST_CLINICAL_KEY = randomBytes(32).toString('hex');

function makeEnv(overrides: Record<string, string | undefined> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'admin-api-key-test-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'https://vernapsi.com.br',
    GOOGLE_OAUTH_CLIENT_ID: 'google-client-id',
    GOOGLE_OAUTH_CLIENT_SECRET: 'google-client-secret',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
    CLINICAL_DATA_ENCRYPTION_KEY: TEST_CLINICAL_KEY,
    ...overrides,
  });
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: randomUUID(),
    name: 'Dra. Clara Mendes',
    slug: `dra-clara-${randomBytes(3).toString('hex')}`,
    email: `clara-${randomBytes(3).toString('hex')}@exemplo.com`,
    googleSub: `google-sub-${randomBytes(4).toString('hex')}`,
    avatarUrl: null,
    crp: '06/123456',
    whatsappInstance: null,
    phone: '5511999998888',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    bookingWindowDays: 30,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Rua das Flores, 100',
    defaultSessionPriceCents: 22000,
    pixKey: 'pix-secreto@exemplo.com',
    pixKeyType: 'EMAIL',
    pixRecipientName: 'Clara Mendes',
    pixRecipientCity: 'Sao Paulo',
    isBookingOpen: true,
    requireBookingApproval: false,
    calendarProvider: 'LOCAL',
    googleCalendarId: 'primary',
    googleCalendarConnected: true,
    googleAccessTokenEnc: 'enc-google-access-secret',
    googleRefreshTokenEnc: 'enc-google-refresh-secret',
    googleTokenExpiresAt: null,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    autoCreateGoogleMeet: false,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: null,
    approvedBy: null,
    displayName: null,
    headline: null,
    bio: null,
    publicEmail: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    createdAt: new Date('2026-10-01T12:00:00.000Z'),
    updatedAt: new Date('2026-10-02T12:00:00.000Z'),
    ...overrides,
  };
}

interface AuditLogEntry {
  id: string;
  adminUserId: string | null;
  action: string;
  targetProfessionalId: string | null;
  targetEmail: string | null;
  metadata: Record<string, unknown> | null;
  ipMasked: string | null;
  userAgentSummary: string | null;
  createdAt: Date;
}

function createAdminTestStore(initialProfessionals: Professional[]) {
  const professionals = [...initialProfessionals];
  const settings = new Map<string, { key: string; boolValue: boolean; updatedAt: Date; updatedBy: string | null }>([
    [
      'require_manual_approval',
      { key: 'require_manual_approval', boolValue: false, updatedAt: new Date(), updatedBy: null },
    ],
  ]);
  const auditLogs: AuditLogEntry[] = [];
  const sessions = new Map<
    string,
    {
      id: string;
      professionalId: string;
      tokenHash: string;
      deviceLabel: string | null;
      ipMasked: string | null;
      lastSeenAt: Date;
      expiresAt: Date;
      revokedAt: Date | null;
    }
  >();
  const sessionsRevokedFor: string[] = [];
  const countsByProfessional = new Map<string, { patients: number; appointments: number }>();

  const matchesProfessionalWhere = (p: Professional, where: Record<string, unknown> | undefined): boolean => {
    if (!where) return true;
    if (typeof where.id === 'string' && p.id !== where.id) return false;
    if (typeof where.slug === 'string' && p.slug !== where.slug) return false;
    if (typeof where.googleSub === 'string' && p.googleSub !== where.googleSub) return false;
    if (typeof where.isActive === 'boolean' && p.isActive !== where.isActive) return false;
    if (typeof where.role === 'string' && p.role !== where.role) return false;
    if (typeof where.accountStatus === 'string' && p.accountStatus !== where.accountStatus) return false;
    if (
      typeof where.googleCalendarConnected === 'boolean' &&
      p.googleCalendarConnected !== where.googleCalendarConnected
    ) {
      return false;
    }
    if (where.email) {
      if (typeof where.email === 'string') {
        if ((p.email ?? '').toLowerCase() !== where.email.toLowerCase()) return false;
      } else if (typeof where.email === 'object' && where.email !== null && 'equals' in where.email) {
        const eq = String((where.email as { equals: string }).equals).toLowerCase();
        if ((p.email ?? '').toLowerCase() !== eq) return false;
      }
    }
    if (Array.isArray(where.OR)) {
      const anyMatch = where.OR.some((clause: Record<string, unknown>) => {
        for (const [field, cond] of Object.entries(clause)) {
          if (typeof cond === 'object' && cond !== null && 'contains' in cond) {
            const needle = String((cond as { contains: string }).contains).toLowerCase();
            const val = String((p as unknown as Record<string, unknown>)[field] ?? '').toLowerCase();
            if (val.includes(needle)) return true;
          } else if (matchesProfessionalWhere(p, { [field]: cond })) {
            return true;
          }
        }
        return false;
      });
      if (!anyMatch) return false;
    }
    return true;
  };

  const prisma = {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    professional: {
      findFirst: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return professionals.find((p) => matchesProfessionalWhere(p, where)) ?? null;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
        return professionals.find((p) => matchesProfessionalWhere(p, where)) ?? null;
      }),
      findMany: vi.fn().mockImplementation(async (args?: { where?: Record<string, unknown>; select?: Record<string, unknown>; skip?: number; take?: number }) => {
        const filtered = professionals.filter((p) => matchesProfessionalWhere(p, args?.where));
        const sliced = filtered.slice(args?.skip ?? 0, args?.take ? (args.skip ?? 0) + args.take : undefined);
        return sliced.map((p) => {
          const counts = countsByProfessional.get(p.id) ?? { patients: 0, appointments: 0 };
          if (args?.select) {
            const row: Record<string, unknown> = {};
            for (const key of Object.keys(args.select)) {
              if (key === '_count') {
                row._count = counts;
              } else if (key === 'sessions') {
                const profSessions = Array.from(sessions.values())
                  .filter((s) => s.professionalId === p.id)
                  .sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
                row.sessions = profSessions.slice(0, 1).map((s) => ({ lastSeenAt: s.lastSeenAt }));
              } else {
                row[key] = (p as unknown as Record<string, unknown>)[key];
              }
            }
            return row;
          }
          return p;
        });
      }),
      count: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return professionals.filter((p) => matchesProfessionalWhere(p, where)).length;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const created = makeProfessional({
          ...data,
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
        } as Partial<Professional>);
        professionals.push(created);
        return created;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const idx = professionals.findIndex((p) => p.id === where.id);
        if (idx < 0) throw new Error('Professional not found');
        Object.assign(professionals[idx]!, data, { updatedAt: new Date() });
        return professionals[idx]!;
      }),
    },
    platformSetting: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { key: string } }) => {
        return settings.get(where.key) ?? null;
      }),
      upsert: vi.fn().mockImplementation(async ({ where, create, update }: { where: { key: string }; create: { key: string; boolValue: boolean; updatedBy?: string | null }; update: { boolValue: boolean; updatedBy?: string | null } }) => {
        const existing = settings.get(where.key);
        const next = existing
          ? { ...existing, boolValue: update.boolValue, updatedBy: update.updatedBy ?? null, updatedAt: new Date() }
          : { key: create.key, boolValue: create.boolValue, updatedBy: create.updatedBy ?? null, updatedAt: new Date() };
        settings.set(where.key, next);
        return next;
      }),
    },
    adminAuditLog: {
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const entry: AuditLogEntry = {
          id: randomUUID(),
          adminUserId: (data.adminUserId as string | null) ?? null,
          action: String(data.action),
          targetProfessionalId: (data.targetProfessionalId as string | null) ?? null,
          targetEmail: (data.targetEmail as string | null) ?? null,
          metadata: (data.metadata as Record<string, unknown> | null) ?? null,
          ipMasked: (data.ipMasked as string | null) ?? null,
          userAgentSummary: (data.userAgentSummary as string | null) ?? null,
          createdAt: new Date(),
        };
        auditLogs.unshift(entry);
        return entry;
      }),
      findMany: vi.fn().mockImplementation(async ({ take = 30 }: { take?: number } = {}) => {
        return auditLogs.slice(0, take).map((entry) => {
          const adminUser = professionals.find((p) => p.id === entry.adminUserId);
          return {
            ...entry,
            adminUser: adminUser
              ? { id: adminUser.id, name: adminUser.name, email: adminUser.email }
              : null,
          };
        });
      }),
    },
    session: {
      create: vi.fn().mockImplementation(async ({ data }: { data: { professionalId: string; tokenHash: string; deviceLabel?: string | null; ipMasked?: string | null; lastSeenAt: Date; expiresAt: Date } }) => {
        const record = {
          id: randomUUID(),
          professionalId: data.professionalId,
          tokenHash: data.tokenHash,
          deviceLabel: data.deviceLabel ?? null,
          ipMasked: data.ipMasked ?? null,
          lastSeenAt: data.lastSeenAt,
          expiresAt: data.expiresAt,
          revokedAt: null,
        };
        sessions.set(record.tokenHash, record);
        return record;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { tokenHash?: string; id?: string } }) => {
        if (where.tokenHash) {
          const rec = sessions.get(where.tokenHash);
          if (!rec) return null;
          const prof = professionals.find((p) => p.id === rec.professionalId) ?? null;
          return { ...rec, professional: prof };
        }
        return null;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        for (const rec of sessions.values()) {
          if (rec.id === where.id) {
            Object.assign(rec, data);
            return rec;
          }
        }
        return null;
      }),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { professionalId?: string; revokedAt?: null }; data: { revokedAt?: Date } }) => {
        let count = 0;
        for (const rec of sessions.values()) {
          if (where.professionalId && rec.professionalId !== where.professionalId) continue;
          if (where.revokedAt === null && rec.revokedAt !== null) continue;
          if (data.revokedAt) rec.revokedAt = data.revokedAt;
          count += 1;
        }
        if (where.professionalId) sessionsRevokedFor.push(where.professionalId);
        return { count };
      }),
    },
    patient: {
      count: vi.fn().mockImplementation(async () => {
        let total = 0;
        for (const c of countsByProfessional.values()) total += c.patients;
        return total;
      }),
      // Poisoned read methods: Admin routes must NEVER call patient.findMany or clinical reads
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('LGPD VIOLATION: admin route attempted to query patient rows');
      }),
    },
    appointment: {
      count: vi.fn().mockImplementation(async () => {
        let total = 0;
        for (const c of countsByProfessional.values()) total += c.appointments;
        return total;
      }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    sessionNote: {
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('LGPD VIOLATION: admin route attempted to query session notes');
      }),
    },
    patientDocument: {
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('LGPD VIOLATION: admin route attempted to query clinical documents');
      }),
    },
    patientIntake: {
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('LGPD VIOLATION: admin route attempted to query anamnesis records');
      }),
    },
    availabilityRule: {
      count: vi.fn().mockResolvedValue(0),
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    availabilityOverride: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  } as unknown as PrismaClient;

  const createSessionCookie = (professionalId: string): string => {
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    sessions.set(tokenHash, {
      id: randomUUID(),
      professionalId,
      tokenHash,
      deviceLabel: 'Test Browser',
      ipMasked: '127.0.0.x',
      lastSeenAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    return `agenda_session=${rawToken}`;
  };

  return {
    prisma,
    professionals,
    settings,
    auditLogs,
    sessionsRevokedFor,
    countsByProfessional,
    createSessionCookie,
  };
}

describe('Closed Administrative Panel (/admin), RBAC, Manual Approval & CLI', () => {
  it('returns stealth HTTP 404 (no redirect) for unauthenticated and non-admin users across /admin and /api/admin/*', async () => {
    const regularProf = makeProfessional({
      name: 'Dr. Marcos Silva',
      email: 'marcos@exemplo.com',
      role: 'professional',
      accountStatus: 'active',
    });
    const store = createAdminTestStore([regularProf]);
    const app = await buildApp({ env: makeEnv(), prisma: store.prisma });
    const profCookie = store.createSessionCookie(regularProf.id);

    const probes: Array<{ method: 'GET' | 'PATCH'; url: string; payload?: Record<string, unknown> }> = [
      { method: 'GET', url: '/admin' },
      { method: 'GET', url: '/api/admin/overview' },
      { method: 'GET', url: '/api/admin/accounts' },
      { method: 'PATCH', url: `/api/admin/accounts/${regularProf.id}/status`, payload: { action: 'suspend' } },
      { method: 'PATCH', url: '/api/admin/settings', payload: { requireManualApproval: true } },
      { method: 'GET', url: '/api/admin/audit-logs' },
    ];

    // Unauthenticated probes -> strict 404, no Location header
    for (const probe of probes) {
      const res = await app.inject({
        method: probe.method,
        url: probe.url,
        payload: probe.payload,
      });
      expect(res.statusCode).toBe(404);
      expect(res.headers.location).toBeUndefined();
      expect(res.json()).toMatchObject({ error: 'Not Found', statusCode: 404 });
    }

    // Authenticated non-admin probes -> strict 404, no Location header
    for (const probe of probes) {
      const res = await app.inject({
        method: probe.method,
        url: probe.url,
        headers: { cookie: profCookie },
        payload: probe.payload,
      });
      expect(res.statusCode).toBe(404);
      expect(res.headers.location).toBeUndefined();
      expect(res.json()).toMatchObject({ error: 'Not Found', statusCode: 404 });
    }

    // Regular professional /painel HTML must NOT contain any link or mention to /admin
    const panelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: profCookie },
    });
    expect(panelRes.statusCode).toBe(200);
    expect(panelRes.body).not.toContain('href="/admin"');
    expect(panelRes.body).not.toContain('Administração');

    // Public SEO endpoints must never reveal /admin
    const robots = await app.inject({ method: 'GET', url: '/robots.txt' });
    expect(robots.statusCode).toBe(200);
    expect(robots.body.toLowerCase()).not.toContain('admin');

    const sitemap = await app.inject({ method: 'GET', url: '/sitemap.xml' });
    expect(sitemap.statusCode).toBe(200);
    expect(sitemap.body.toLowerCase()).not.toContain('admin');
  });

  it('serves /admin and SSR shortcut in /painel only for active admins, re-validates live in DB, and satisfies CSP/pt-BR/zero-emoji/JS integrity', async () => {
    const adminProf = makeProfessional({
      name: 'Dra. Beatriz Oliveira',
      email: 'beatriz@exemplo.com',
      role: 'admin',
      accountStatus: 'active',
    });
    const store = createAdminTestStore([adminProf]);
    const app = await buildApp({ env: makeEnv(), prisma: store.prisma });
    const adminCookie = store.createSessionCookie(adminProf.id);

    // SSR shortcut present in /painel for active admin
    const panelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: adminCookie },
    });
    expect(panelRes.statusCode).toBe(200);
    expect(panelRes.body).toContain('href="/admin"');
    expect(panelRes.body).toContain('Administração');

    // GET /admin returns 200 with strict headers & valid markup
    const adminPageRes = await app.inject({
      method: 'GET',
      url: '/admin',
      headers: { cookie: adminCookie },
    });
    expect(adminPageRes.statusCode).toBe(200);
    expect(adminPageRes.headers['cache-control']).toBe('no-store');
    expect(adminPageRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(adminPageRes.headers['content-language']).toBe('pt-BR');

    const html = adminPageRes.body;
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).toContain('color-scheme: light only');
    expect(html).toContain('#f8f7f3');
    expect(html).toContain('#134a31');
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
    expect(html).not.toContain('localStorage');
    expect(html).not.toContain('sessionStorage');

    const scriptMatch = html.match(/<script nonce="([^"]+)">([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    const scriptBody = scriptMatch![2]!;
    expect(() => new Function(scriptBody)).not.toThrow();

    // Every getElementById referenced by script must exist in rendered HTML
    const htmlIds = new Set(Array.from(html.matchAll(/\bid=["']([^"']+)["']/g), (m) => m[1]));
    const referencedIds = Array.from(
      scriptBody.matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g),
      (m) => m[1],
    );
    expect(referencedIds.filter((id) => !htmlIds.has(id))).toEqual([]);

    // Live DB re-validation: revoking role in DB immediately returns 404 even with valid session cookie
    adminProf.role = 'professional';
    const revokedPageRes = await app.inject({
      method: 'GET',
      url: '/admin',
      headers: { cookie: adminCookie },
    });
    expect(revokedPageRes.statusCode).toBe(404);

    const revokedApiRes = await app.inject({
      method: 'GET',
      url: '/api/admin/overview',
      headers: { cookie: adminCookie },
    });
    expect(revokedApiRes.statusCode).toBe(404);

    // Suspending an admin in DB also immediately returns 404 on /admin
    adminProf.role = 'admin';
    adminProf.accountStatus = 'suspended';
    const suspendedAdminRes = await app.inject({
      method: 'GET',
      url: '/admin',
      headers: { cookie: adminCookie },
    });
    expect(suspendedAdminRes.statusCode).toBe(404);
  });

  it('strictly isolates LGPD/CFP clinical data: never queries patient/clinical tables or leaks secrets in /api/admin/*', async () => {
    const adminProf = makeProfessional({
      name: 'Dra. Beatriz Admin',
      email: 'beatriz@exemplo.com',
      role: 'admin',
      accountStatus: 'active',
    });
    const otherProf = makeProfessional({
      name: 'Dr. Lucas Terapeuta',
      email: 'lucas@exemplo.com',
      role: 'professional',
      accountStatus: 'active',
      pixKey: 'chave-pix-ultra-privada@exemplo.com',
      googleAccessTokenEnc: 'segredo-google-access-token',
      googleRefreshTokenEnc: 'segredo-google-refresh-token',
    });

    const store = createAdminTestStore([adminProf, otherProf]);
    store.countsByProfessional.set(adminProf.id, { patients: 14, appointments: 42 });
    store.countsByProfessional.set(otherProf.id, { patients: 9, appointments: 28 });

    const app = await buildApp({ env: makeEnv(), prisma: store.prisma });
    const adminCookie = store.createSessionCookie(adminProf.id);

    const overviewRes = await app.inject({
      method: 'GET',
      url: '/api/admin/overview',
      headers: { cookie: adminCookie },
    });
    expect(overviewRes.statusCode).toBe(200);
    const overview = overviewRes.json();
    expect(overview.kpis.totalAccounts).toBe(2);
    expect(overview.kpis.activeAccounts).toBe(2);
    expect(overview.kpis.pendingApprovalAccounts).toBe(0);
    expect(overview.kpis.suspendedAccounts).toBe(0);
    expect(overview.kpis.monthlyAppointmentsCount).toBe(70);
    expect(overview.kpis.googleConnectedAccounts).toBe(2);
    expect(overview.systemHealth.database.status).toBe('connected');
    expect(overview.settings.requireManualApproval).toBe(false);

    const accountsRes = await app.inject({
      method: 'GET',
      url: '/api/admin/accounts',
      headers: { cookie: adminCookie },
    });
    expect(accountsRes.statusCode).toBe(200);
    const accountsJson = accountsRes.json();
    expect(accountsJson.accounts).toHaveLength(2);
    expect(accountsJson.accounts[0]).toMatchObject({
      patientsCount: expect.any(Number),
      appointmentsCount: expect.any(Number),
    });

    // Zero clinical table scans ever happened
    expect(store.prisma.patient.findMany).not.toHaveBeenCalled();
    expect(store.prisma.sessionNote.findMany).not.toHaveBeenCalled();
    expect(store.prisma.patientDocument.findMany).not.toHaveBeenCalled();
    expect(store.prisma.patientIntake.findMany).not.toHaveBeenCalled();

    // Zero secrets or clinical fields serialized in any admin payload
    const serialized = JSON.stringify({ overview, accountsJson });
    expect(serialized).not.toContain('chave-pix-ultra-privada');
    expect(serialized).not.toContain('segredo-google-access-token');
    expect(serialized).not.toContain('segredo-google-refresh-token');
    expect(serialized).not.toContain('googleAccessTokenEnc');
    expect(serialized).not.toContain('pixKey');
    expect(serialized).not.toContain('defaultSessionPriceCents');
  });

  it('supports opt-in manual approval workflow, blocks pending/suspended accounts from /painel & /agendar/:slug, and enforces self/last-admin guards and CSRF', async () => {
    const adminProf = makeProfessional({
      name: 'Dra. Beatriz Admin',
      email: 'admin@exemplo.com',
      role: 'admin',
      accountStatus: 'active',
    });
    const store = createAdminTestStore([adminProf]);

    let nextOAuthUser = {
      sub: 'sub-novo-1',
      email: 'novo1@exemplo.com',
      emailVerified: true,
      name: 'Dr. Novo Ativo',
      picture: null,
    };

    const oauthClient: GoogleOAuthClient = {
      generateAuthUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}`,
      exchangeCode: vi.fn().mockImplementation(async () => ({
        accessToken: 'acc-tok',
        refreshToken: 'ref-tok',
        expiresAt: new Date(Date.now() + 3600_000),
        user: nextOAuthUser,
      })),
    };

    const app = await buildApp({
      env: makeEnv({ NODE_ENV: 'production' }),
      prisma: store.prisma,
      googleOAuthClient: oauthClient,
    });
    const adminCookie = store.createSessionCookie(adminProf.id);

    async function completeGoogleLogin(): Promise<{ cookie: string; prof: Professional }> {
      const startRes = await app.inject({ method: 'GET', url: '/auth/google' });
      expect(startRes.statusCode).toBe(302);
      const location = new URL(String(startRes.headers.location));
      const state = location.searchParams.get('state')!;
      const rawSetCookie = startRes.headers['set-cookie'];
      const stateCookie = (Array.isArray(rawSetCookie) ? rawSetCookie[0] : rawSetCookie)!.split(';')[0]!;

      const cbRes = await app.inject({
        method: 'GET',
        url: `/auth/google/callback?code=code-123&state=${encodeURIComponent(state)}`,
        headers: { cookie: stateCookie },
      });
      expect(cbRes.statusCode).toBe(302);
      const cbCookies = Array.isArray(cbRes.headers['set-cookie'])
        ? cbRes.headers['set-cookie']
        : [String(cbRes.headers['set-cookie'])];
      const sessionCookie = cbCookies.find((c) => c.startsWith('agenda_session='))!.split(';')[0]!;
      const createdProf = store.professionals.find((p) => p.email === nextOAuthUser.email)!;
      return { cookie: sessionCookie, prof: createdProf };
    }

    // 1. Default require_manual_approval = false -> new user enters active
    const firstSignup = await completeGoogleLogin();
    expect(firstSignup.prof.accountStatus).toBe('active');
    const firstPanel = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: firstSignup.cookie },
    });
    expect(firstPanel.statusCode).toBe(200);

    // 2. CSRF blocks cross-site PATCH for admin (403), while still returning 404 for non-admin
    const csrfBlockedAdmin = await app.inject({
      method: 'PATCH',
      url: '/api/admin/settings',
      headers: {
        cookie: adminCookie,
        'sec-fetch-site': 'cross-site',
        origin: 'https://evil.example',
      },
      payload: { requireManualApproval: true },
    });
    expect(csrfBlockedAdmin.statusCode).toBe(403);

    const csrfNonAdmin = await app.inject({
      method: 'PATCH',
      url: '/api/admin/settings',
      headers: {
        cookie: firstSignup.cookie,
        'sec-fetch-site': 'cross-site',
        origin: 'https://evil.example',
      },
      payload: { requireManualApproval: true },
    });
    expect(csrfNonAdmin.statusCode).toBe(404);

    // 3. Admin enables require_manual_approval with valid same-origin headers
    const toggleRes = await app.inject({
      method: 'PATCH',
      url: '/api/admin/settings',
      headers: {
        cookie: adminCookie,
        origin: 'https://vernapsi.com.br',
      },
      payload: { requireManualApproval: true },
    });
    expect(toggleRes.statusCode).toBe(200);
    expect(toggleRes.json().requireManualApproval).toBe(true);
    expect(store.auditLogs[0]?.action).toBe('toggle_manual_approval');

    // 4. New OAuth signup now lands in pending_approval
    nextOAuthUser = {
      sub: 'sub-pendente-2',
      email: 'pendente@exemplo.com',
      emailVerified: true,
      name: 'Dra. Pendente Silva',
      picture: null,
    };
    const pendingSignup = await completeGoogleLogin();
    expect(pendingSignup.prof.accountStatus).toBe('pending_approval');

    // Pending user is redirected to /aguardando-ativacao on /painel, gets 403 ACCOUNT_PENDING on /api/panel/me, and 404 on /agendar/:slug
    const pendingPanelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: pendingSignup.cookie },
    });
    expect(pendingPanelRes.statusCode).toBe(302);
    expect(pendingPanelRes.headers.location).toBe('/aguardando-ativacao');

    const awaitingRes = await app.inject({
      method: 'GET',
      url: '/aguardando-ativacao',
      headers: { cookie: pendingSignup.cookie },
    });
    expect(awaitingRes.statusCode).toBe(200);
    expect(awaitingRes.body).toContain('Aguardando liberação');
    expect(awaitingRes.body).toContain('Tem um código de convite?');
    expect(awaitingRes.body).not.toContain('/panel-app.js');
    expect(awaitingRes.body).not.toMatch(/\son[a-z]+\s*=/i);

    const pendingApiRes = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: pendingSignup.cookie },
    });
    expect(pendingApiRes.statusCode).toBe(403);
    expect(pendingApiRes.json().code).toBe('ACCOUNT_PENDING');

    const pendingPublicRes = await app.inject({
      method: 'GET',
      url: `/agendar/${pendingSignup.prof.slug}`,
    });
    expect(pendingPublicRes.statusCode).toBe(404);

    // 5. Admin approves pending account -> audit logged -> user gains immediate access
    const approveRes = await app.inject({
      method: 'PATCH',
      url: `/api/admin/accounts/${pendingSignup.prof.id}/status`,
      headers: {
        cookie: adminCookie,
        origin: 'https://vernapsi.com.br',
      },
      payload: { action: 'approve' },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(pendingSignup.prof.accountStatus).toBe('active');
    expect(pendingSignup.prof.approvedBy).toBe(adminProf.id);
    expect(store.auditLogs[0]?.action).toBe('approve_account');

    const approvedPanelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: pendingSignup.cookie },
    });
    expect(approvedPanelRes.statusCode).toBe(200);

    const approvedApiRes = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: pendingSignup.cookie },
    });
    expect(approvedApiRes.statusCode).toBe(200);

    const approvedPublicRes = await app.inject({
      method: 'GET',
      url: `/agendar/${pendingSignup.prof.slug}`,
    });
    expect(approvedPublicRes.statusCode).toBe(200);

    // 6. Admin suspends account -> sessions revoked, /painel 403 suspended page, /agendar/:slug 404
    const suspendRes = await app.inject({
      method: 'PATCH',
      url: `/api/admin/accounts/${pendingSignup.prof.id}/status`,
      headers: {
        cookie: adminCookie,
        origin: 'https://vernapsi.com.br',
      },
      payload: { action: 'suspend' },
    });
    expect(suspendRes.statusCode).toBe(200);
    expect(store.sessionsRevokedFor).toContain(pendingSignup.prof.id);
    expect(store.auditLogs[0]?.action).toBe('suspend_account');

    // Old session cookie was revoked on suspend -> redirects to /login
    const revokedOldSessionRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: pendingSignup.cookie },
    });
    expect(revokedOldSessionRes.statusCode).toBe(302);

    // If suspended professional signs in again, /painel shows 403 suspended status screen
    const reloginSuspended = await completeGoogleLogin();
    const suspendedPanelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: reloginSuspended.cookie },
    });
    expect(suspendedPanelRes.statusCode).toBe(403);
    expect(suspendedPanelRes.body).toContain('Acesso temporariamente suspenso');

    const suspendedPublicRes = await app.inject({
      method: 'GET',
      url: `/agendar/${pendingSignup.prof.slug}`,
    });
    expect(suspendedPublicRes.statusCode).toBe(404);

    // 7. Admin reactivates account -> audit logged -> restored
    const reactivateRes = await app.inject({
      method: 'PATCH',
      url: `/api/admin/accounts/${pendingSignup.prof.id}/status`,
      headers: {
        cookie: adminCookie,
        origin: 'https://vernapsi.com.br',
      },
      payload: { action: 'reactivate' },
    });
    expect(reactivateRes.statusCode).toBe(200);
    expect(store.auditLogs[0]?.action).toBe('reactivate_account');

    // 8. Admin cannot suspend self
    const selfSuspendRes = await app.inject({
      method: 'PATCH',
      url: `/api/admin/accounts/${adminProf.id}/status`,
      headers: {
        cookie: adminCookie,
        origin: 'https://vernapsi.com.br',
      },
      payload: { action: 'suspend' },
    });
    expect(selfSuspendRes.statusCode).toBe(400);

    // 9. Audit logs endpoint lists recorded actions
    const logsRes = await app.inject({
      method: 'GET',
      url: '/api/admin/audit-logs',
      headers: { cookie: adminCookie },
    });
    expect(logsRes.statusCode).toBe(200);
    const actions = logsRes.json().logs.map((l: { action: string }) => l.action);
    expect(actions).toContain('toggle_manual_approval');
    expect(actions).toContain('approve_account');
    expect(actions).toContain('suspend_account');
    expect(actions).toContain('reactivate_account');
  });

  it('applies ADMIN_BOOTSTRAP_EMAIL strictly when zero admins exist in the database', async () => {
    const store = createAdminTestStore([]);
    let currentUser = {
      sub: 'sub-bootstrap-1',
      email: 'fundador@vernapsi.com.br',
      emailVerified: true,
      name: 'Fundador VernaPsi',
      picture: null,
    };

    const oauthClient: GoogleOAuthClient = {
      generateAuthUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}`,
      exchangeCode: vi.fn().mockImplementation(async () => ({
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
        expiresAt: new Date(Date.now() + 3600_000),
        user: currentUser,
      })),
    };

    const app = await buildApp({
      env: makeEnv({ ADMIN_BOOTSTRAP_EMAIL: 'fundador@vernapsi.com.br' }),
      prisma: store.prisma,
      googleOAuthClient: oauthClient,
    });

    async function runOAuthLogin() {
      const startRes = await app.inject({ method: 'GET', url: '/auth/google' });
      const state = new URL(String(startRes.headers.location)).searchParams.get('state')!;
      const rawSetCookie = startRes.headers['set-cookie'];
      const stateCookie = (Array.isArray(rawSetCookie) ? rawSetCookie[0] : rawSetCookie)!.split(';')[0]!;
      return app.inject({
        method: 'GET',
        url: `/auth/google/callback?code=c1&state=${encodeURIComponent(state)}`,
        headers: { cookie: stateCookie },
      });
    }

    // With 0 admins in DB, matching verified email is promoted once
    const firstRes = await runOAuthLogin();
    expect(firstRes.statusCode).toBe(302);
    const firstProf = store.professionals.find((p) => p.email === 'fundador@vernapsi.com.br')!;
    expect(firstProf.role).toBe('admin');
    expect(firstProf.accountStatus).toBe('active');
    expect(store.auditLogs[0]?.action).toBe('grant_admin');
    expect(store.auditLogs[0]?.metadata).toEqual({ via: 'env_bootstrap' });

    // Once an admin exists, another user (or even re-check if another admin exists) is never auto-promoted
    currentUser = {
      sub: 'sub-other-2',
      email: 'outro@vernapsi.com.br',
      emailVerified: true,
      name: 'Outro Usuario',
      picture: null,
    };
    await runOAuthLogin();
    const otherProf = store.professionals.find((p) => p.email === 'outro@vernapsi.com.br')!;
    expect(otherProf.role).toBe('professional');

    // Even if bootstrap email matches a different professional while another admin already exists, COUNT(role='admin') > 0 blocks promotion
    const storeWithExistingAdmin = createAdminTestStore([
      makeProfessional({ email: 'ja-admin@vernapsi.com.br', role: 'admin', accountStatus: 'active' }),
    ]);
    const appWithAdmin = await buildApp({
      env: makeEnv({ ADMIN_BOOTSTRAP_EMAIL: 'segundo@vernapsi.com.br' }),
      prisma: storeWithExistingAdmin.prisma,
      googleOAuthClient: {
        generateAuthUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}`,
        exchangeCode: vi.fn().mockResolvedValue({
          accessToken: 'acc-2',
          refreshToken: 'ref-2',
          expiresAt: new Date(Date.now() + 3600_000),
          user: {
            sub: 'sub-segundo',
            email: 'segundo@vernapsi.com.br',
            emailVerified: true,
            name: 'Segundo Usuario',
            picture: null,
          },
        }),
      },
    });
    const s2 = await appWithAdmin.inject({ method: 'GET', url: '/auth/google' });
    const st2 = new URL(String(s2.headers.location)).searchParams.get('state')!;
    const sc2 = (Array.isArray(s2.headers['set-cookie']) ? s2.headers['set-cookie'][0] : s2.headers['set-cookie'])!.split(';')[0]!;
    await appWithAdmin.inject({
      method: 'GET',
      url: `/auth/google/callback?code=c2&state=${encodeURIComponent(st2)}`,
      headers: { cookie: sc2 },
    });
    const secondProf = storeWithExistingAdmin.professionals.find((p) => p.email === 'segundo@vernapsi.com.br')!;
    expect(secondProf.role).toBe('professional');
  });

  it('validates and executes operational admin CLI (grant, revoke, missing email, and last-admin protection)', async () => {
    expect('error' in parseAdminCliArgs([])).toBe(true);
    expect('error' in parseAdminCliArgs(['promote', 'a@b.com'])).toBe(true);
    expect('error' in parseAdminCliArgs(['grant', 'not-an-email'])).toBe(true);
    expect(parseAdminCliArgs(['grant', '--', 'Admin@Exemplo.com'])).toEqual({
      action: 'grant',
      email: 'admin@exemplo.com',
    });

    const profA = makeProfessional({
      email: 'prof-a@exemplo.com',
      role: 'professional',
      accountStatus: 'pending_approval',
    });
    const profB = makeProfessional({
      email: 'prof-b@exemplo.com',
      role: 'professional',
      accountStatus: 'active',
    });
    const store = createAdminTestStore([profA, profB]);

    // Missing account returns clear error
    const missingRes = await runAdminCliCommand(store.prisma, ['grant', 'naoexiste@exemplo.com']);
    expect(missingRes.ok).toBe(false);
    expect(missingRes.message).toContain('Nenhuma conta profissional encontrada');

    // Grant promotes profA to active admin and writes audit log
    const grantA = await runAdminCliCommand(store.prisma, ['grant', 'prof-a@exemplo.com']);
    expect(grantA.ok).toBe(true);
    expect(profA.role).toBe('admin');
    expect(profA.accountStatus).toBe('active');
    expect(store.auditLogs[0]?.action).toBe('grant_admin');

    // Refuses to revoke the last active admin
    const blockedRevoke = await runAdminCliCommand(store.prisma, ['revoke', 'prof-a@exemplo.com']);
    expect(blockedRevoke.ok).toBe(false);
    expect(blockedRevoke.message).toContain('último administrador ativo');
    expect(profA.role).toBe('admin');

    // Grant second admin, then revoke first admin succeeds
    const grantB = await runAdminCliCommand(store.prisma, ['grant', 'prof-b@exemplo.com']);
    expect(grantB.ok).toBe(true);

    const revokeA = await runAdminCliCommand(store.prisma, ['revoke', 'prof-a@exemplo.com']);
    expect(revokeA.ok).toBe(true);
    expect(profA.role).toBe('professional');
    expect(store.auditLogs[0]?.action).toBe('revoke_admin');
  });
});
