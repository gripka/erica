import { AppointmentModality, AppointmentStatus, PrismaClient, Professional } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { sanitizeCsvCell } from '../src/modules/admin/admin.service';

const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_TOKEN_KEY = randomBytes(32).toString('hex');
const TEST_CLINICAL_KEY = randomBytes(32).toString('hex');

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'admin-api-key-test-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'https://vernapsi.com.br',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
    CLINICAL_DATA_ENCRYPTION_KEY: TEST_CLINICAL_KEY,
  });
}

function makeProf(overrides: Partial<Professional> = {}): Professional {
  return {
    id: randomUUID(),
    name: 'Dra. Helena Duarte',
    slug: `helena-${randomBytes(3).toString('hex')}`,
    email: `helena-${randomBytes(3).toString('hex')}@exemplo.com`,
    googleSub: `gsub-${randomBytes(4).toString('hex')}`,
    avatarUrl: null,
    crp: '06/123456',
    whatsappInstance: null,
    phone: '5511999990000',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    bookingWindowDays: 30,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: null,
    defaultSessionPriceCents: 20000,
    pixKey: 'pix-secreto@exemplo.com',
    pixKeyType: 'EMAIL',
    pixRecipientName: 'Helena Duarte',
    pixRecipientCity: 'Sao Paulo',
    isBookingOpen: true,
    requireBookingApproval: false,
    calendarProvider: 'LOCAL',
    googleCalendarId: 'primary',
    googleCalendarConnected: true,
    googleAccessTokenEnc: 'enc-access-secret',
    googleRefreshTokenEnc: 'enc-refresh-secret',
    googleTokenExpiresAt: null,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    autoCreateGoogleMeet: false,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: new Date(),
    approvedBy: null,
    displayName: null,
    headline: null,
    bio: null,
    publicEmail: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function createExecutiveTestStore(initialProfs: Professional[]) {
  const professionals = [...initialProfs];
  const subscriptions: Array<any> = [];
  const subAuditLogs: Array<any> = [];
  const adminAuditLogs: Array<any> = [];
  const appointments: Array<any> = [];
  const waitlistRequests: Array<any> = [];
  const sessions = new Map<string, any>();

  const matchesProf = (p: Professional, where: Record<string, unknown> | undefined): boolean => {
    if (!where) return true;
    if (typeof where.id === 'string' && p.id !== where.id) return false;
    if (typeof where.isActive === 'boolean' && p.isActive !== where.isActive) return false;
    if (typeof where.role === 'string' && p.role !== where.role) return false;
    if (typeof where.accountStatus === 'string' && p.accountStatus !== where.accountStatus) return false;
    return true;
  };

  const prisma: any = {
    $queryRaw: vi.fn().mockImplementation(async (strings: TemplateStringsArray) => {
      const sql = Array.isArray(strings) ? strings.join(' ') : '';
      if (sql.includes('_prisma_migrations')) return [{ count: 27 }];
      return [{ '?column?': 1 }];
    }),
    $transaction: vi.fn().mockImplementation(async (fn: (tx: any) => Promise<any>) => fn(prisma)),
    professional: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
        const found = professionals.find((p) => p.id === where.id) ?? null;
        if (!found) return null;
        return {
          ...found,
          _count: {
            patients: 4,
            appointments: appointments.filter((a) => a.professionalId === found.id).length,
          },
          sessions: [],
        };
      }),
      findFirst: vi.fn().mockImplementation(async ({ where }: any = {}) => {
        return professionals.find((p) => matchesProf(p, where)) ?? null;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: any = {}) => {
        return professionals
          .filter((p) => matchesProf(p, where))
          .map((p) => ({
            ...p,
            _count: {
              patients: 4,
              appointments: appointments.filter((a) => a.professionalId === p.id).length,
            },
            sessions: [],
          }));
      }),
      count: vi.fn().mockImplementation(async ({ where }: any = {}) => {
        return professionals.filter((p) => matchesProf(p, where)).length;
      }),
    },
    subscription: {
      findMany: vi.fn().mockImplementation(async () => subscriptions),
      findFirst: vi.fn().mockImplementation(async ({ where }: any = {}) => {
        return (
          subscriptions.find(
            (s) =>
              (!where?.professionalId || s.professionalId === where.professionalId) &&
              (!where?.id || s.id === where.id),
          ) ?? null
        );
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
        const sub = subscriptions.find((s) => s.id === where.id || (where.professionalId && s.professionalId === where.professionalId)) ?? null;
        if (!sub) return null;
        const prof = professionals.find((p) => p.id === sub.professionalId) ?? null;
        return {
          ...sub,
          professional: prof ? { name: prof.name, email: prof.email, crp: prof.crp } : null,
          clinic: null,
        };
      }),
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const rec = {
          id: randomUUID(),
          professionalId: data.professionalId ?? null,
          clinicId: data.clinicId ?? null,
          planTier: data.planTier ?? 'solo',
          status: data.status ?? 'active',
          billingSource: data.billingSource ?? 'manual',
          trialStartedAt: data.trialStartedAt ?? null,
          currentPeriodEnd: data.currentPeriodEnd ?? null,
          graceUntil: data.graceUntil ?? null,
          manualLockUntil: data.manualLockUntil ?? null,
          entitlementOverrides: data.entitlementOverrides ?? {},
          externalProvider: null,
          adminNote: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        subscriptions.push(rec);
        return rec;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: any) => {
        const idx = subscriptions.findIndex((s) => s.id === where.id);
        if (idx < 0) throw new Error('Subscription not found');
        Object.assign(subscriptions[idx], data, { updatedAt: new Date() });
        const prof = professionals.find((p) => p.id === subscriptions[idx].professionalId) ?? null;
        return {
          ...subscriptions[idx],
          professional: prof ? { name: prof.name, email: prof.email, crp: prof.crp } : null,
          clinic: null,
        };
      }),
    },
    subscriptionAuditLog: {
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const entry = { id: randomUUID(), ...data, createdAt: new Date() };
        subAuditLogs.unshift(entry);
        return entry;
      }),
      findMany: vi.fn().mockImplementation(async () => subAuditLogs),
    },
    adminAuditLog: {
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const entry = {
          id: randomUUID(),
          ...data,
          createdAt: new Date(),
        };
        adminAuditLogs.unshift(entry);
        return entry;
      }),
      findMany: vi.fn().mockImplementation(async ({ where, take = 40 }: any = {}) => {
        return adminAuditLogs
          .filter((l) => !where?.targetProfessionalId || l.targetProfessionalId === where.targetProfessionalId)
          .slice(0, take)
          .map((l) => {
            const actor = professionals.find((p) => p.id === l.adminUserId) ?? null;
            const target = professionals.find((p) => p.id === l.targetProfessionalId) ?? null;
            return {
              ...l,
              actor: actor ? { name: actor.name, email: actor.email } : null,
              target: target ? { name: target.name, email: target.email } : null,
            };
          });
      }),
      count: vi.fn().mockImplementation(async () => adminAuditLogs.length),
    },
    platformSetting: {
      findUnique: vi.fn().mockResolvedValue({ key: 'require_manual_approval', boolValue: false, updatedAt: new Date() }),
    },
    clinic: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    clinicRoom: {
      count: vi.fn().mockResolvedValue(0),
    },
    clinicMember: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    accessInviteCode: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    accessWaitlistRequest: {
      findMany: vi.fn().mockImplementation(async () => waitlistRequests),
      count: vi.fn().mockImplementation(async () => waitlistRequests.filter((w) => w.status === 'pending').length),
    },
    availabilityRule: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    professionalHoliday: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    appointment: {
      findMany: vi.fn().mockImplementation(async () => appointments),
      count: vi.fn().mockImplementation(async ({ where }: any = {}) => {
        if (where?.professionalId) {
          return appointments.filter((a) => a.professionalId === where.professionalId).length;
        }
        return appointments.length;
      }),
    },
    session: {
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const rec = { id: randomUUID(), ...data, revokedAt: null };
        sessions.set(rec.tokenHash, rec);
        return rec;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
        const rec = sessions.get(where.tokenHash);
        if (!rec) return null;
        const prof = professionals.find((p) => p.id === rec.professionalId) ?? null;
        return { ...rec, professional: prof };
      }),
      update: vi.fn().mockResolvedValue(null),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      count: vi.fn().mockImplementation(async () => sessions.size),
    },
    // Poisoned clinical tables — MUST NEVER BE CALLED BY /api/admin/*
    patient: {
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('CFP/LGPD FIREWALL VIOLATION: patient.findMany called by admin');
      }),
    },
    sessionNote: {
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('CFP/LGPD FIREWALL VIOLATION: sessionNote.findMany called by admin');
      }),
    },
    patientDocument: {
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('CFP/LGPD FIREWALL VIOLATION: patientDocument.findMany called by admin');
      }),
    },
    patientIntake: {
      findMany: vi.fn().mockImplementation(() => {
        throw new Error('CFP/LGPD FIREWALL VIOLATION: patientIntake.findMany called by admin');
      }),
    },
  };

  const createCookie = (professionalId: string): string => {
    const raw = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(raw).digest('hex');
    sessions.set(tokenHash, {
      id: randomUUID(),
      professionalId,
      tokenHash,
      lastSeenAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    return `agenda_session=${raw}`;
  };

  return {
    prisma: prisma as PrismaClient,
    professionals,
    subscriptions,
    subAuditLogs,
    adminAuditLogs,
    appointments,
    waitlistRequests,
    createCookie,
  };
}

describe('Executive Admin Console (/admin): Analytics, Health, CSV Defense, Account Drawer & Clinical Firewall', () => {
  it('blocks non-admin and unauthenticated access with stealth 404 across all new executive routes and static assets', async () => {
    const regular = makeProf({ role: 'professional', accountStatus: 'active' });
    const store = createExecutiveTestStore([regular]);
    const app = await buildApp({ env: makeEnv(), prisma: store.prisma });
    const profCookie = store.createCookie(regular.id);

    const endpoints: Array<{ method: 'GET' | 'POST'; url: string; payload?: Record<string, unknown> }> = [
      { method: 'GET', url: '/api/admin/executive-summary?range=30d' },
      { method: 'GET', url: '/api/admin/system-health' },
      { method: 'GET', url: '/api/admin/export?dataset=executive&range=30d' },
      { method: 'GET', url: `/api/admin/accounts/${regular.id}/summary` },
      { method: 'POST', url: `/api/admin/accounts/${regular.id}/extend-trial`, payload: { days: 7 } },
      { method: 'POST', url: `/api/admin/accounts/${regular.id}/subscription`, payload: { planTier: 'clinic', reason: 'Teste bloqueio' } },
      { method: 'GET', url: '/admin-base.css' },
      { method: 'GET', url: '/admin-app.js' },
    ];

    for (const ep of endpoints) {
      const unauth = await app.inject({ method: ep.method, url: ep.url, payload: ep.payload });
      expect(unauth.statusCode).toBe(404);
      const nonAdmin = await app.inject({
        method: ep.method,
        url: ep.url,
        headers: { cookie: profCookie },
        payload: ep.payload,
      });
      expect(nonAdmin.statusCode).toBe(404);
    }
  });

  it('serves executive-summary, system-health, and CSV export (with formula injection defense) without ever touching clinical tables', async () => {
    const admin = makeProf({ name: 'Dra. Beatriz Admin', email: 'beatriz@exemplo.com', role: 'admin' });
    const formulaProf = makeProf({
      name: '=CMD|\' /C calc\'!A0',
      email: 'formula@exemplo.com',
      role: 'professional',
      accountStatus: 'active',
    });
    const pendingProf = makeProf({
      name: 'Dr. Novo Cadastro',
      email: 'novo@exemplo.com',
      role: 'professional',
      accountStatus: 'pending_approval',
    });

    const store = createExecutiveTestStore([admin, formulaProf, pendingProf]);
    const trialEnd = new Date(Date.now() + 3 * 86_400_000);
    store.subscriptions.push({
      id: randomUUID(),
      professionalId: formulaProf.id,
      clinicId: null,
      planTier: 'shared_room',
      status: 'trialing',
      billingSource: 'manual',
      trialStartedAt: new Date(Date.now() - 11 * 86_400_000),
      currentPeriodEnd: trialEnd,
      graceUntil: null,
      manualLockUntil: null,
      entitlementOverrides: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    store.appointments.push(
      { professionalId: admin.id, modality: AppointmentModality.ONLINE, lgpdConsentAt: new Date(), status: AppointmentStatus.CONFIRMED, createdAt: new Date() },
      { professionalId: formulaProf.id, modality: AppointmentModality.IN_PERSON, lgpdConsentAt: null, status: AppointmentStatus.CONFIRMED, createdAt: new Date() },
    );
    store.waitlistRequests.push({
      id: randomUUID(),
      name: '+EVIL_LEAD',
      email: 'lead@exemplo.com',
      desiredPlan: 'clinic',
      status: 'pending',
      createdAt: new Date(),
    });

    const app = await buildApp({ env: makeEnv(), prisma: store.prisma });
    const adminCookie = store.createCookie(admin.id);

    // 1. Executive Summary
    const execRes = await app.inject({
      method: 'GET',
      url: '/api/admin/executive-summary?range=30d',
      headers: { cookie: adminCookie },
    });
    expect(execRes.statusCode).toBe(200);
    const exec = execRes.json();
    expect(exec.range).toBe('30d');
    expect(exec.kpis.activeAccounts.current).toBe(2);
    expect(exec.kpis.activeAccounts.breakdown.pending).toBe(1);
    expect(exec.kpis.activeAccounts.breakdown.expiringSoon).toBe(1);
    expect(exec.kpis.platformSessions.current).toBe(2);
    expect(exec.kpis.platformSessions.onlineCount).toBe(1);
    expect(exec.kpis.platformSessions.inPersonCount).toBe(1);
    expect(exec.planCohorts).toHaveLength(3);
    expect(exec.activationFunnel).toHaveLength(5);
    expect(exec.activitySeries.length).toBe(30);
    expect(exec.attentionQueue.pendingAccountsCount).toBe(1);
    expect(exec.attentionQueue.pendingWaitlistCount).toBe(1);
    expect(exec.attentionQueue.expiringTrialsCount).toBe(1);

    // Zero secrets & zero clinical data leaked
    const execRaw = JSON.stringify(exec);
    expect(execRaw).not.toContain('enc-access-secret');
    expect(execRaw).not.toContain('pix-secreto@exemplo.com');

    // 2. System Health
    const healthRes = await app.inject({
      method: 'GET',
      url: '/api/admin/system-health',
      headers: { cookie: adminCookie },
    });
    expect(healthRes.statusCode).toBe(200);
    const health = healthRes.json();
    expect(health.database.status).toBe('connected');
    expect(health.database.migrationsApplied).toBe(27);
    expect(health.runtime.nodeVersion).toBe(process.version);
    expect(health.entities.professionals).toBe(3);
    expect(JSON.stringify(health)).not.toContain(TEST_SESSION_SECRET);

    // 3. CSV export + formula injection neutralization
    expect(sanitizeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(sanitizeCsvCell('+SUM(A1)')).toBe('"\'+SUM(A1)"');
    expect(sanitizeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(sanitizeCsvCell('@CMD')).toBe('"\'@CMD"');

    const csvRes = await app.inject({
      method: 'GET',
      url: '/api/admin/export?dataset=accounts&range=30d',
      headers: { cookie: adminCookie },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.body.startsWith('\uFEFF')).toBe(true);
    expect(csvRes.body).toContain('"\'=CMD|\' /C calc\'!A0"');

    // Poisoned clinical tables were NEVER queried
    expect((store.prisma as any).patient.findMany).not.toHaveBeenCalled();
    expect((store.prisma as any).sessionNote.findMany).not.toHaveBeenCalled();
    expect((store.prisma as any).patientDocument.findMany).not.toHaveBeenCalled();
    expect((store.prisma as any).patientIntake.findMany).not.toHaveBeenCalled();
  });

  it('supports account drawer summary, plan change, and trial extension with mandatory audit trail, plus clean HTML/CSS/JS integrity', async () => {
    const admin = makeProf({ name: 'Dra. Beatriz Admin', email: 'beatriz@exemplo.com', role: 'admin' });
    const target = makeProf({ name: 'Dr. Lucas Solo', email: 'lucas@exemplo.com', role: 'professional' });
    const store = createExecutiveTestStore([admin, target]);
    const app = await buildApp({ env: makeEnv(), prisma: store.prisma });
    const adminCookie = store.createCookie(admin.id);

    // 1. Account drawer summary
    const sumRes = await app.inject({
      method: 'GET',
      url: `/api/admin/accounts/${target.id}/summary`,
      headers: { cookie: adminCookie },
    });
    expect(sumRes.statusCode).toBe(200);
    expect(sumRes.json().stats.patientsCount).toBe(4);

    // 2. Plan change -> clinic + audit trail
    const subRes = await app.inject({
      method: 'POST',
      url: `/api/admin/accounts/${target.id}/subscription`,
      headers: { cookie: adminCookie },
      payload: {
        planTier: 'clinic',
        status: 'active',
        reason: 'Upgrade aprovado para clínica piloto',
      },
    });
    expect(subRes.statusCode).toBe(200);
    expect(subRes.json().planTier).toBe('clinic');
    expect(store.adminAuditLogs.some((l) => l.action === 'subscription_updated' && l.targetProfessionalId === target.id)).toBe(true);
    expect(store.subAuditLogs.length).toBeGreaterThanOrEqual(1);

    // 3. Extend trial +15d + audit trail
    const extRes = await app.inject({
      method: 'POST',
      url: `/api/admin/accounts/${target.id}/extend-trial`,
      headers: { cookie: adminCookie },
      payload: { days: 15, reason: 'Cortesia de implantação da clínica' },
    });
    expect(extRes.statusCode).toBe(200);
    expect(extRes.json().status).toBe('trialing');
    expect(store.adminAuditLogs.some((l) => l.action === 'trial_extended' && l.targetProfessionalId === target.id)).toBe(true);

    // 4. HTML, CSS & JS asset integrity (zero CDN, balanced braces, valid JS, missingIds: [], CSP nonce)
    const [pageRes, cssRes, jsRes] = await Promise.all([
      app.inject({ method: 'GET', url: '/admin', headers: { cookie: adminCookie } }),
      app.inject({ method: 'GET', url: '/admin-base.css?v=1', headers: { cookie: adminCookie } }),
      app.inject({ method: 'GET', url: '/admin-app.js?v=1', headers: { cookie: adminCookie } }),
    ]);
    expect(pageRes.statusCode).toBe(200);
    expect(cssRes.statusCode).toBe(200);
    expect(jsRes.statusCode).toBe(200);
    expect(pageRes.body).toContain('href="/admin-base.css?v=1"');
    expect(pageRes.body).toContain('src="/vendor/gsap.min.js?v=1"');
    expect(pageRes.body).toContain('src="/admin-app.js?v=1"');
    expect(pageRes.body).not.toMatch(/cdnjs|jsdelivr|unpkg|chart\.js/i);
    expect(jsRes.body).not.toContain('localStorage');
    expect(jsRes.body).not.toContain('sessionStorage');
    expect(jsRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(cssRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(() => new Function(jsRes.body)).not.toThrow();

    const cssClean = cssRes.body.replace(/\/\*[\s\S]*?\*\//g, '');
    expect((cssClean.match(/\{/g) ?? []).length).toBe((cssClean.match(/\}/g) ?? []).length);

    const htmlIds = new Set(Array.from(pageRes.body.matchAll(/\bid=["']([^"']+)["']/g), (m) => m[1]));
    const jsIds = Array.from(jsRes.body.matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g), (m) => m[1]);
    expect(jsIds.filter((id) => !htmlIds.has(id))).toEqual([]);
  });
});
