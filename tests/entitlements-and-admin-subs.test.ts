import { PrismaClient, Professional } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { renderAdminPage } from '../src/modules/admin/admin.page';
import {
  POPULAR_PLAN_CACHE_TTL_MS,
  PopularPlanResolver,
  pickMostPopularPlanTier,
} from '../src/modules/entitlements/popular-plan.service';
import {
  EntitlementError,
  PLAN_PRESETS,
  PlanTier,
  applyGatewaySubscriptionUpdate,
  assertCapability,
  assertLimit,
  assertSubscriptionOperational,
  evaluateSubscriptionAccess,
  resolveEntitlements,
} from '../src/modules/entitlements/entitlements';

const TEST_SESSION_SECRET = 'test-session-secret-entitlements-32chars!!';

function makeEnv(): AppEnv {
  return {
    NODE_ENV: 'test',
    PORT: 3000,
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
    APP_BASE_URL: 'http://localhost:3000',
    TZ: 'America/Sao_Paulo',
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    REMINDER_ENABLED: false,
    REMINDER_CRON_EXPRESSION: '0 * * * *',
    REMINDER_HOURS_BEFORE: 24,
    ENABLE_DEV_ROUTES: false,
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CLINICAL_DATA_ENCRYPTION_KEY: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    ADMIN_API_KEY: 'test-admin-key',
    PRIVACY_CONTACT_EMAIL: 'contato@vernapsi.com.br',
  } as AppEnv;
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: overrides.id ?? randomUUID(),
    name: overrides.name ?? 'Dra. Teste Licenca',
    displayName: overrides.displayName ?? 'Dra. Teste Licenca',
    headline: null,
    bio: null,
    slug: overrides.slug ?? `prof-${Math.random().toString(36).slice(2, 8)}`,
    email: overrides.email ?? `prof-${Math.random().toString(36).slice(2, 8)}@exemplo.com`,
    publicEmail: null,
    googleSub: overrides.googleSub ?? `sub-${Math.random().toString(36).slice(2, 8)}`,
    avatarUrl: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    crp: '08/12345',
    whatsappInstance: null,
    phone: '5511999990000',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: 'LOCAL',
    googleCalendarId: null,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: true,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: null,
    defaultSessionPriceCents: 20000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    chargeNoShowByDefault: false,
    role: overrides.role ?? 'professional',
    accountStatus: overrides.accountStatus ?? 'active',
    approvedAt: new Date(),
    approvedBy: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Professional;
}

describe('Entitlements & License Architecture (Etapa 1)', () => {
  it.each<[unknown, unknown, Partial<ReturnType<typeof resolveEntitlements>>]>([
    ['solo', {}, PLAN_PRESETS.solo],
    ['shared_room', {}, PLAN_PRESETS.shared_room],
    ['clinic', {}, PLAN_PRESETS.clinic],
    ['unknown_tier', {}, PLAN_PRESETS.solo],
    [null, {}, PLAN_PRESETS.solo],
    [
      'solo',
      { maxRooms: 2, canShareRooms: true },
      { ...PLAN_PRESETS.solo, maxRooms: 2, canShareRooms: true },
    ],
    [
      'clinic',
      { canUseReception: false, maxMembers: 4 },
      { ...PLAN_PRESETS.clinic, canUseReception: false, maxMembers: 4 },
    ],
    [
      'solo',
      {
        maxMembers: -5,
        maxRooms: '99',
        canShareRooms: 'yes',
        injectedFlag: true,
      },
      PLAN_PRESETS.solo,
    ],
  ])('resolveEntitlements(%j, %j) resolves fail-closed safely', (tier, overrides, expected) => {
    expect(resolveEntitlements(tier as PlanTier, overrides)).toEqual(expected);
  });

  it('enforces assertCapability, assertLimit and evaluateSubscriptionAccess rules', () => {
    const solo = resolveEntitlements('solo');
    expect(() => assertCapability(solo, 'canShareRooms')).toThrow(EntitlementError);
    try {
      assertCapability(solo, 'canShareRooms');
    } catch (err) {
      expect(err).toBeInstanceOf(EntitlementError);
      expect((err as EntitlementError).statusCode).toBe(403);
      expect((err as EntitlementError).code).toBe('ENTITLEMENT_REQUIRED');
    }

    expect(() => assertLimit(solo, 'maxMembers', 0)).not.toThrow();
    expect(() => assertLimit(solo, 'maxMembers', 1)).toThrow(EntitlementError);
    try {
      assertLimit(solo, 'maxMembers', 1);
    } catch (err) {
      expect((err as EntitlementError).code).toBe('PLAN_LIMIT_REACHED');
    }

    const now = new Date('2026-12-22T12:00:00.000Z');
    const active = evaluateSubscriptionAccess({ status: 'active' }, now);
    expect(active.isOperationalActive).toBe(true);
    expect(active.isReadOnlyGraceExpired).toBe(false);
    expect(active.showPastDueBanner).toBe(false);

    const trialing = evaluateSubscriptionAccess({ status: 'trialing' }, now);
    expect(trialing.isOperationalActive).toBe(true);

    const pastDueInGrace = evaluateSubscriptionAccess(
      { status: 'past_due', graceUntil: new Date('2026-12-25T12:00:00.000Z') },
      now,
    );
    expect(pastDueInGrace.isOperationalActive).toBe(true);
    expect(pastDueInGrace.showPastDueBanner).toBe(true);
    expect(pastDueInGrace.isReadOnlyGraceExpired).toBe(false);

    const pastDueExpired = evaluateSubscriptionAccess(
      { status: 'past_due', graceUntil: new Date('2026-12-21T12:00:00.000Z') },
      now,
    );
    expect(pastDueExpired.isOperationalActive).toBe(false);
    expect(pastDueExpired.showPastDueBanner).toBe(true);
    expect(pastDueExpired.isReadOnlyGraceExpired).toBe(true);
    expect(() => assertSubscriptionOperational(pastDueExpired)).toThrow(EntitlementError);

    const paused = evaluateSubscriptionAccess({ status: 'paused' }, now);
    expect(paused.isOperationalActive).toBe(false);
    expect(paused.isReadOnlyGraceExpired).toBe(true);

    const canceled = evaluateSubscriptionAccess({ status: 'canceled' }, now);
    expect(canceled.isOperationalActive).toBe(false);
    expect(canceled.isReadOnlyGraceExpired).toBe(true);
  });

  it('protects manually locked subscriptions from gateway overwrites and writes audit log', async () => {
    const subId = randomUUID();
    const auditLogs: Array<any> = [];
    let currentSub: any = {
      id: subId,
      professionalId: randomUUID(),
      planTier: 'clinic',
      status: 'active',
      billingSource: 'manual',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: new Date('2026-12-30T00:00:00.000Z'),
      entitlementOverrides: { maxRooms: 8 },
      externalProvider: 'stripe',
      externalCustomerId: 'cus_1',
      externalSubscriptionId: 'sub_1',
      adminNote: 'Acordo manual',
    };

    const tx = {
      subscription: {
        findUnique: vi.fn().mockImplementation(async () => currentSub),
        update: vi.fn().mockImplementation(async (args: any) => {
          currentSub = { ...currentSub, ...args.data };
          return currentSub;
        }),
      },
      subscriptionAuditLog: {
        create: vi.fn().mockImplementation(async (args: any) => {
          auditLogs.push(args.data);
          return { id: randomUUID(), ...args.data };
        }),
      },
    };

    const blocked = await applyGatewaySubscriptionUpdate(
      tx,
      subId,
      { status: 'canceled', planTier: 'solo' },
      { now: new Date('2026-12-22T12:00:00.000Z') },
    );
    expect(blocked.applied).toBe(false);
    expect(blocked.blockedByManualLock).toBe(true);
    expect(currentSub.status).toBe('active');
    expect(currentSub.planTier).toBe('clinic');
    expect(tx.subscription.update).not.toHaveBeenCalled();
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].actorSource).toBe('gateway');
    expect(auditLogs[0].afterJson.gatewayUpdateBlocked).toBe(true);

    const applied = await applyGatewaySubscriptionUpdate(
      tx,
      subId,
      { status: 'past_due', planTier: 'shared_room' },
      { now: new Date('2027-01-05T12:00:00.000Z') },
    );
    expect(applied.applied).toBe(true);
    expect(applied.blockedByManualLock).toBe(false);
    expect(currentSub.status).toBe('past_due');
    expect(currentSub.planTier).toBe('shared_room');
    expect(currentSub.billingSource).toBe('gateway');
    expect(auditLogs).toHaveLength(2);
  });

  it('enforces admin RBAC, mandatory reason, live entitlement reflection, restore defaults, and CFP/LGPD read-only safety', async () => {
    const adminProf = makeProfessional({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Admin VernaPsi',
      role: 'admin',
      accountStatus: 'active',
    });
    const prof = makeProfessional({
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Dra. Maria Clara',
      role: 'professional',
      accountStatus: 'active',
    });
    const subId = '33333333-3333-4333-8333-333333333333';
    const patId = '44444444-4444-4444-8444-444444444444';

    const subs = new Map<string, any>([
      [
        subId,
        {
          id: subId,
          professionalId: prof.id,
          planTier: 'solo',
          status: 'active',
          billingSource: 'manual',
          currentPeriodEnd: null,
          graceUntil: null,
          manualLockUntil: null,
          entitlementOverrides: {},
          externalProvider: null,
          externalCustomerId: null,
          externalSubscriptionId: null,
          adminNote: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          professional: { name: prof.name, email: prof.email, crp: prof.crp },
        },
      ],
    ]);
    const subAuditLogs: Array<any> = [];
    const patientRow = {
      id: patId,
      professionalId: prof.id,
      name: 'Paciente Sigilo',
      phone: '5511988881111',
      email: null,
      cpf: null,
      birthDate: null,
      gender: null,
      groupTag: 'ADULT',
      status: 'ACTIVE',
      customSessionPriceCents: null,
      preferredModality: 'ONLINE',
      waitingList: false,
      waitingListPreference: null,
      notes: null,
      clinicalHistory: null,
      anamnesisNotes: null,
      emergencyContactName: null,
      emergencyContactPhone: null,
      financialResponsibleName: null,
      financialResponsibleCpf: null,
      guardianName: null,
      guardianCpf: null,
      addressStreet: null,
      addressNumber: null,
      addressComplement: null,
      addressNeighborhood: null,
      addressCity: null,
      addressState: null,
      addressZip: null,
      intakeCompletedAt: null,
      appointments: [],
      clinicalEvolutions: [],
      issuedDocuments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const prisma = {
      professional: {
        findUnique: vi.fn().mockImplementation(async (args: any) => {
          if (args.where?.id === adminProf.id) return adminProf;
          if (args.where?.id === prof.id) return prof;
          return null;
        }),
        findFirst: vi.fn().mockImplementation(async (args: any) => {
          if (args?.where?.id === adminProf.id) return adminProf;
          if (args?.where?.id === prof.id) return prof;
          return null;
        }),
        update: vi.fn(),
      },
      session: { findUnique: vi.fn().mockResolvedValue(null) },
      professionalSession: { findUnique: vi.fn().mockResolvedValue(null) },
      professionalAvatar: { findUnique: vi.fn().mockResolvedValue(null) },
      subscription: {
        findUnique: vi.fn().mockImplementation(async (args: any) => {
          if (args.where?.id) return subs.get(args.where.id) ?? null;
          if (args.where?.professionalId) {
            for (const s of subs.values()) {
              if (s.professionalId === args.where.professionalId) return s;
            }
          }
          return null;
        }),
        findMany: vi.fn().mockImplementation(async () => Array.from(subs.values())),
        update: vi.fn().mockImplementation(async (args: any) => {
          const cur = subs.get(args.where.id);
          const next = { ...cur, ...args.data, updatedAt: new Date() };
          subs.set(args.where.id, next);
          return next;
        }),
      },
      subscriptionAuditLog: {
        create: vi.fn().mockImplementation(async (args: any) => {
          const entry = {
            id: randomUUID(),
            ...args.data,
            actor: { name: adminProf.name, email: adminProf.email },
            createdAt: new Date(),
          };
          subAuditLogs.unshift(entry);
          return entry;
        }),
        findMany: vi.fn().mockImplementation(async (args: any) =>
          subAuditLogs.filter((l) => l.subscriptionId === args.where?.subscriptionId),
        ),
      },
      patient: {
        findFirst: vi.fn().mockImplementation(async (args: any) =>
          args.where?.id === patId && args.where?.professionalId === prof.id
            ? patientRow
            : null,
        ),
        findMany: vi.fn().mockResolvedValue([patientRow]),
        count: vi.fn().mockResolvedValue(1),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      clinicalEvolution: { findMany: vi.fn().mockResolvedValue([]) },
      issuedDocument: { findMany: vi.fn().mockResolvedValue([]) },
      patientPackage: { findMany: vi.fn().mockResolvedValue([]) },
      patientIntakeToken: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn().mockImplementation(async (fn: any) => fn(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const adminCookie = `agenda_session=${signToken({ pid: adminProf.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const profCookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // Stealth 404 for unauthenticated and non-admin callers
    expect((await app.inject({ method: 'GET', url: '/api/admin/subscriptions' })).statusCode).toBe(404);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/admin/subscriptions',
          headers: { cookie: profCookie },
        })
      ).statusCode,
    ).toBe(404);

    // Requires mandatory reason
    const missingReason = await app.inject({
      method: 'PUT',
      url: `/api/admin/subscriptions/${subId}`,
      headers: { cookie: adminCookie },
      payload: { planTier: 'clinic', reason: 'ok' },
    });
    expect(missingReason.statusCode).toBe(400);

    // Upgrade to clinic with override + audit log
    const upgradeRes = await app.inject({
      method: 'PUT',
      url: `/api/admin/subscriptions/${subId}`,
      headers: { cookie: adminCookie },
      payload: {
        planTier: 'clinic',
        status: 'active',
        entitlementOverrides: { maxRooms: 9 },
        manualLockUntil: '2027-01-01T00:00:00.000Z',
        reason: 'Upgrade manual aprovado pelo suporte comercial',
      },
    });
    expect(upgradeRes.statusCode).toBe(200);
    expect(upgradeRes.json().effectiveEntitlements.maxRooms).toBe(9);
    expect(upgradeRes.json().access.isManualLocked).toBe(true);

    // Live reflection in GET /api/panel/entitlements
    const entRes = await app.inject({
      method: 'GET',
      url: '/api/panel/entitlements',
      headers: { cookie: profCookie },
    });
    expect(entRes.statusCode).toBe(200);
    expect(entRes.headers['cache-control']).toBe('no-store');
    expect(entRes.json().planTier).toBe('clinic');
    expect(entRes.json().entitlements.maxRooms).toBe(9);

    // Restore defaults clears overrides
    const restoreRes = await app.inject({
      method: 'PUT',
      url: `/api/admin/subscriptions/${subId}`,
      headers: { cookie: adminCookie },
      payload: {
        restoreDefaults: true,
        reason: 'Restaurando limites padrão do plano clínica',
      },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().entitlementOverrides).toEqual({});
    expect(restoreRes.json().effectiveEntitlements.maxRooms).toBe(PLAN_PRESETS.clinic.maxRooms);

    // Pause subscription -> blocks operational writes, keeps clinical read/export open (CFP/LGPD)
    const pauseRes = await app.inject({
      method: 'PUT',
      url: `/api/admin/subscriptions/${subId}`,
      headers: { cookie: adminCookie },
      payload: {
        status: 'paused',
        reason: 'Pausa temporária solicitada pelo profissional',
      },
    });
    expect(pauseRes.statusCode).toBe(200);

    const blockedWrite = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie: profCookie },
      payload: { name: 'Novo Paciente Bloqueado', phone: '11999998888' },
    });
    expect(blockedWrite.statusCode).toBe(403);
    expect(blockedWrite.json().code).toBe('SUBSCRIPTION_RESTRICTED');

    const blockedAppt = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: profCookie },
      payload: {
        patientId: patId,
        date: '2026-12-28',
        startTime: '10:00',
        endTime: '10:50',
        modality: 'ONLINE',
      },
    });
    expect(blockedAppt.statusCode).toBe(403);
    expect(blockedAppt.json().code).toBe('SUBSCRIPTION_RESTRICTED');

    // Reads & exports remain 200 OK
    const readPatientRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patId}`,
      headers: { cookie: profCookie },
    });
    expect(readPatientRes.statusCode).toBe(200);

    const exportRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patId}/export`,
      headers: { cookie: profCookie },
    });
    expect(exportRes.statusCode).toBe(200);

    // Audit trail contains beforeJson/afterJson
    const auditRes = await app.inject({
      method: 'GET',
      url: `/api/admin/subscriptions/${subId}/audit`,
      headers: { cookie: adminCookie },
    });
    expect(auditRes.statusCode).toBe(200);
    expect(auditRes.json().logs.length).toBe(3);
    expect(auditRes.json().logs[0].beforeJson.status).toBe('active');
    expect(auditRes.json().logs[0].afterJson.status).toBe('paused');
  });

  it('renders /admin executive control center cleanly with 7 sections, zero native dialogs, zero inline handlers, balanced CSS, and valid JS', () => {
    const html = renderAdminPage({
      admin: { id: 'adm-1', name: 'Admin', email: 'admin@vernapsi.com.br' },
    });
    expect(html).toContain('lang="pt-BR"');
    expect(html).toContain('Visão executiva');
    expect(html).toContain('Aprovações e espera');
    expect(html).toContain('Contas e licenças');
    expect(html).toContain('Clínicas e salas');
    expect(html).toContain('Códigos de convite');
    expect(html).toContain('Auditoria');
    expect(html).toContain('Saúde do sistema');
    expect(html).toContain('id="adm-account-drawer-backdrop"');
    expect(html).toContain('id="adm-confirm-backdrop"');
    expect(html).toContain('href="/admin-base.css?v=1"');
    expect(html).toContain('src="/vendor/gsap.min.js?v=1"');
    expect(html).toContain('src="/admin-app.js?v=1"');
    expect(html).not.toContain('window.alert');
    expect(html).not.toContain('window.confirm');
    expect(html).not.toContain('localStorage');
    expect(html).not.toContain('sessionStorage');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
    const markupOnly = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    expect(markupOnly).not.toMatch(/\son[a-z]+\s*=/i);

    const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
    expect(styleMatch).not.toBeNull();
    expect(styleMatch![1]!.match(/\{/g)?.length).toBe(styleMatch![1]!.match(/\}/g)?.length);

    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(scriptMatch).not.toBeNull();
    expect(() => new Function(scriptMatch![1]!)).not.toThrow();

    // Every getElementById / byId literal must exist in HTML
    const htmlIds = new Set(Array.from(html.matchAll(/\bid=["']([^"']+)["']/g), (m) => m[1]));
    const refIds = Array.from(
      scriptMatch![1]!.matchAll(/(?:document\.getElementById|byId)\(['"]([^'"]+)['"]\)/g),
      (m) => m[1],
    );
    expect(refIds.filter((id) => !htmlIds.has(id))).toEqual([]);
  });

  it('supports manual approval with planTier + trialing (14d), global filtered subscription audit logs, and expanded overview KPIs', async () => {
    const subs: any[] = [];
    const subAudits: any[] = [];
    const adminAudits: any[] = [];
    const sendEmail = vi.fn().mockResolvedValue({ sent: true, messageId: 'ok-1' });
    const pendingProf = makeProfessional({
      id: '00000000-0000-4000-8000-000000000501',
      name: 'Dr. Marcos Teste',
      email: 'marcos@exemplo.com',
      accountStatus: 'pending_approval',
      role: 'professional',
    });
    const adminProf = makeProfessional({
      id: '00000000-0000-4000-8000-000000000502',
      name: 'Admin VernaPsi',
      email: 'admin@vernapsi.com.br',
      accountStatus: 'active',
      role: 'admin',
    });
    const profs = new Map<string, any>([
      [pendingProf.id, pendingProf],
      [adminProf.id, adminProf],
    ]);
    const sessions = new Map<string, any>();
    const rawAdminToken = 'admin-tok-stage23';
    const tokenHash = createHash('sha256').update(rawAdminToken).digest('hex');
    sessions.set(tokenHash, {
      id: 'sess-adm',
      professionalId: adminProf.id,
      tokenHash,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      lastSeenAt: new Date(),
      professional: adminProf,
    });

    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
      $transaction: vi.fn(async (cb: any) => cb(prisma)),
      session: {
        findUnique: vi.fn(async ({ where }: any) => sessions.get(where.tokenHash) ?? null),
        update: vi.fn(async ({ where, data }: any) => {
          for (const s of sessions.values()) {
            if (s.id === where.id) Object.assign(s, data);
          }
        }),
      },
      professional: {
        findUnique: vi.fn(async ({ where }: any) => profs.get(where.id) ?? null),
        findFirst: vi.fn(async ({ where }: any) => profs.get(where.id) ?? null),
        count: vi.fn().mockResolvedValue(2),
        update: vi.fn(async ({ where, data }: any) => {
          const p = profs.get(where.id);
          Object.assign(p, data);
          return p;
        }),
      },
      appointment: { count: vi.fn().mockResolvedValue(0) },
      platformSetting: { findUnique: vi.fn().mockResolvedValue(null) },
      accessWaitlistRequest: { count: vi.fn().mockResolvedValue(3) },
      accessInviteCode: {
        findMany: vi.fn().mockResolvedValue([
          { usedCount: 0, maxUses: 1, revokedAt: null, expiresAt: null },
        ]),
      },
      clinic: { count: vi.fn().mockResolvedValue(1) },
      clinicRoom: { count: vi.fn().mockResolvedValue(2) },
      subscription: {
        findUnique: vi.fn(async ({ where }: any) =>
          subs.find((s) => s.professionalId === where.professionalId) ?? null,
        ),
        findMany: vi.fn(async () => subs),
        create: vi.fn(async ({ data }: any) => {
          const row = { id: 'sub-created-1', ...data, createdAt: new Date(), updatedAt: new Date() };
          subs.push(row);
          return row;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const row = subs.find((s) => s.id === where.id);
          Object.assign(row, data);
          return row;
        }),
      },
      subscriptionAuditLog: {
        create: vi.fn(async ({ data }: any) => {
          const row = {
            id: `sa-${subAudits.length + 1}`,
            ...data,
            createdAt: new Date(),
            actor: { name: adminProf.name, email: adminProf.email },
            subscription: {
              professional: { name: pendingProf.name, email: pendingProf.email },
              clinic: null,
            },
          };
          subAudits.push(row);
          return row;
        }),
        findMany: vi.fn(async ({ where }: any) =>
          where?.actorSource
            ? subAudits.filter((l) => l.actorSource === where.actorSource)
            : subAudits,
        ),
      },
      adminAuditLog: {
        create: vi.fn(async ({ data }: any) => {
          const row = { id: `aa-${adminAudits.length + 1}`, ...data, createdAt: new Date() };
          adminAudits.push(row);
          return row;
        }),
        findMany: vi.fn(async () => adminAudits),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      emailProvider: { name: 'mock', sendEmail },
    });
    const cookie = `agenda_session=${signToken({ pid: adminProf.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const approveRes = await app.inject({
      method: 'PATCH',
      url: `/api/admin/accounts/${pendingProf.id}/status`,
      headers: { cookie, 'content-type': 'application/json' },
      payload: JSON.stringify({
        action: 'approve',
        planTier: 'shared_room',
        subscriptionStatus: 'trialing',
        trialDays: 14,
      }),
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json().emailSent).toBe(true);
    expect(subs).toHaveLength(1);
    expect(subs[0].planTier).toBe('shared_room');
    expect(subs[0].status).toBe('trialing');
    expect(subs[0].trialStartedAt).toBeInstanceOf(Date);
    expect(subs[0].currentPeriodEnd).toBeInstanceOf(Date);
    expect(subAudits).toHaveLength(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0]?.[0]?.text).toContain('Sala compartilhada');

    const overviewRes = await app.inject({
      method: 'GET',
      url: '/api/admin/overview',
      headers: { cookie },
    });
    expect(overviewRes.statusCode).toBe(200);
    expect(overviewRes.json().kpis.pendingWaitlistCount).toBe(3);
    expect(overviewRes.json().kpis.activeInviteCodesCount).toBe(1);
    expect(overviewRes.json().kpis.activeClinicsCount).toBe(1);
    expect(overviewRes.json().kpis.activeRoomsCount).toBe(2);
    expect(overviewRes.json().kpis.trialingAccountsCount).toBe(1);

    const auditRes = await app.inject({
      method: 'GET',
      url: '/api/admin/audit-logs?actorSource=admin&search=marcos',
      headers: { cookie },
    });
    expect(auditRes.statusCode).toBe(200);
    expect(auditRes.json().subscriptionLogs).toHaveLength(1);
    expect(auditRes.json().subscriptionLogs[0].targetName).toBe('Dr. Marcos Teste');

    // Non-admin stays stealth 404
    expect((await app.inject({ method: 'GET', url: '/api/admin/audit-logs' })).statusCode).toBe(404);
  });

  it('computes honest most-popular plan tier with 24h in-memory cache and cold-start/tie fallback', async () => {
    expect(pickMostPopularPlanTier({ solo: 1, shared_room: 2, clinic: 1 })).toBe('solo');
    expect(pickMostPopularPlanTier({ solo: 2, shared_room: 3, clinic: 3 })).toBe('solo');
    expect(pickMostPopularPlanTier({ solo: 1, shared_room: 4, clinic: 2 })).toBe('shared_room');
    expect(pickMostPopularPlanTier({ solo: 1, shared_room: 1, clinic: 5 })).toBe('clinic');

    let nowMs = 1_700_000_000_000;
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([
        { planTier: 'shared_room' },
        { planTier: 'shared_room' },
        { planTier: 'shared_room' },
        { planTier: 'shared_room' },
        { planTier: 'solo' },
      ])
      .mockResolvedValueOnce([
        { planTier: 'clinic' },
        { planTier: 'clinic' },
        { planTier: 'clinic' },
        { planTier: 'clinic' },
        { planTier: 'solo' },
      ]);

    const resolver = new PopularPlanResolver(
      { subscription: { findMany } } as unknown as PrismaClient,
      { ttlMs: POPULAR_PLAN_CACHE_TTL_MS, now: () => nowMs },
    );

    expect(await resolver.resolveMostPopularPlanTier()).toBe('shared_room');
    expect(findMany).toHaveBeenCalledTimes(1);

    // Repeated call within 24h reuses cache (zero DB hits)
    nowMs += 60 * 60 * 1000;
    expect(await resolver.resolveMostPopularPlanTier()).toBe('shared_room');
    expect(findMany).toHaveBeenCalledTimes(1);

    // After 24h TTL expires, queries DB again and updates leader
    nowMs += POPULAR_PLAN_CACHE_TTL_MS;
    expect(await resolver.resolveMostPopularPlanTier()).toBe('clinic');
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});
