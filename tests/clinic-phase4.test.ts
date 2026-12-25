import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv } from '../src/config/env';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../src/modules/auth/auth.service';

async function makeValidPngBuffer(): Promise<Buffer> {
  return sharp({
    create: {
      width: 120,
      height: 60,
      channels: 4,
      background: { r: 19, g: 74, b: 49, alpha: 0.9 },
    },
  })
    .png()
    .toBuffer();
}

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

function makeProf(
  id: string,
  name: string,
  slug: string,
  email: string,
  opts?: { crp?: string; headline?: string; role?: string; offersOnline?: boolean; offersInPerson?: boolean },
) {
  const now = new Date();
  return {
    id,
    name,
    displayName: name,
    headline: opts?.headline ?? null,
    bio: 'Atendimento clínico acolhedor.',
    slug,
    email,
    publicEmail: null,
    googleSub: null,
    avatarUrl: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    crp: opts?.crp ?? '08/12345',
    whatsappInstance: null,
    phone: '42999990000',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 0,
    minAdvanceHours: 0,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: 'LOCAL' as const,
    googleCalendarId: null,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: false,
    offersOnline: opts?.offersOnline ?? true,
    offersInPerson: opts?.offersInPerson ?? true,
    clinicAddress: 'Rua Clínica, 100',
    defaultSessionPriceCents: 20000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    chargeNoShowByDefault: false,
    role: opts?.role ?? 'professional',
    accountStatus: 'active',
    approvedAt: now,
    approvedBy: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

function createPhase4FakeDb() {
  const profs = new Map<string, ReturnType<typeof makeProf>>();
  const sessions = new Map<
    string,
    { id: string; tokenHash: string; professionalId: string; lastSeenAt: Date; expiresAt: Date; revokedAt: Date | null }
  >();
  const subscriptions = new Map<
    string,
    {
      id: string;
      professionalId: string | null;
      clinicId: string | null;
      planTier: string;
      status: string;
      billingSource: string;
      currentPeriodEnd: Date | null;
      graceUntil: Date | null;
      manualLockUntil: Date | null;
      entitlementOverrides: Record<string, unknown>;
      adminNote: string | null;
      createdAt: Date;
      updatedAt: Date;
    }
  >();
  const clinics = new Map<
    string,
    {
      id: string;
      name: string;
      slug: string;
      ownerProfessionalId: string;
      billingMode: string;
      showColleagueNameOnBusy: boolean;
      turnaroundMinutes: number;
      publicBookingEnabled: boolean;
      publicDescription: string | null;
      publicAddress: string | null;
      publicPhone: string | null;
      publicWebsite: string | null;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    }
  >();
  const rooms = new Map<
    string,
    { id: string; clinicId: string; name: string; colorHex: string; description: string | null; isActive: boolean; sortOrder: number; createdAt: Date; updatedAt: Date }
  >();
  const members = new Map<
    string,
    { id: string; clinicId: string; professionalId: string; role: string; canManageFinance: boolean; canManageAllAgendas: boolean; defaultRoomId: string | null; status: string; joinedAt: Date }
  >();
  const clinicLetterheads = new Map<
    string,
    {
      clinicId: string;
      layout: string;
      accentColor: string;
      logoScale: string;
      headerTitle: string;
      headerContact: string | null;
      headerAddress: string | null;
      footerText: string | null;
      logoData: Uint8Array | null;
      logoWidth: number | null;
      logoHeight: number | null;
      logoEtag: string | null;
      logoVersion: number;
      updatedAt: Date;
    }
  >();
  const profLetterheads = new Map<
    string,
    {
      professionalId: string;
      layout: string;
      accentColor: string;
      fontSize: string;
      showLogo: boolean;
      logoScale: string;
      showWatermark: boolean;
      showSignature: boolean;
      applyToReceipts: boolean;
      useClinicLetterhead: boolean;
      headerName: string | null;
      headerCrp: string | null;
      headerSpecialty: string | null;
      headerContact: string | null;
      headerAddress: string | null;
      footerText: string | null;
      updatedAt: Date;
    }
  >();
  const profAssets = new Map<
    string,
    {
      professionalId: string;
      assetType: string;
      imageData: Uint8Array;
      contentType: string;
      width: number;
      height: number;
      etag: string;
      version: number;
      updatedAt: Date;
    }
  >();
  const financeRules = new Map<
    string,
    {
      id: string;
      clinicId: string;
      professionalId: string;
      model: string;
      clinicSharePct: number | null;
      fixedFeeCents: number | null;
      roomHourlyCents: number | null;
      applyToOnline: boolean;
      updatedAt: Date;
    }
  >();
  const rules = new Map<string, Array<{ id: string; professionalId: string; dayOfWeek: number; startTime: string; endTime: string; isActive: boolean }>>();
  const appointments = new Map<
    string,
    {
      id: string;
      professionalId: string;
      patientId: string;
      startsAt: Date;
      endsAt: Date;
      status: AppointmentStatus;
      modality: AppointmentModality;
      roomId: string | null;
      clinicId: string | null;
      priceCents: number | null;
      paymentStatus: string;
      notes: string | null;
    }
  >();
  const patients = new Map<string, { id: string; professionalId: string; name: string }>();
  const auditLogs: Array<Record<string, unknown>> = [];

  let seq = 0;
  const uuid = () => {
    seq += 1;
    return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
  };

  function hydrateClinic(c: (typeof clinics extends Map<string, infer V> ? V : never)) {
    const lh = clinicLetterheads.get(c.id) ?? null;
    const clinicRooms = Array.from(rooms.values()).filter((r) => r.clinicId === c.id && r.isActive);
    const clinicMembers = Array.from(members.values())
      .filter((m) => m.clinicId === c.id && m.status === 'active')
      .map((m) => ({
        ...m,
        professional: profs.get(m.professionalId) ?? null,
      }));
    const sub = Array.from(subscriptions.values()).find((s) => s.clinicId === c.id) ?? null;
    const owner = profs.get(c.ownerProfessionalId) ?? null;
    return {
      ...c,
      letterheadSettings: lh,
      rooms: clinicRooms,
      members: clinicMembers,
      subscription: sub,
      owner,
    };
  }

  function hydrateMember(m: (typeof members extends Map<string, infer V> ? V : never)) {
    const clinic = clinics.get(m.clinicId);
    const sub = clinic
      ? (Array.from(subscriptions.values()).find((s) => s.clinicId === clinic.id) ?? null)
      : null;
    return {
      ...m,
      clinic: clinic
        ? {
            ...clinic,
            letterheadSettings: clinicLetterheads.get(clinic.id) ?? null,
            subscription: sub,
          }
        : null,
      professional: profs.get(m.professionalId) ?? null,
    };
  }

  const prisma = {
    $transaction: async <T>(fn: (tx: PrismaClient) => Promise<T>) => fn(prisma as unknown as PrismaClient),
    $queryRaw: vi.fn().mockResolvedValue([]),
    professional: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; slug?: string } }) => {
        if (where.id) return profs.get(where.id) ?? null;
        if (where.slug) return Array.from(profs.values()).find((p) => p.slug === where.slug) ?? null;
        return null;
      }),
      findMany: vi.fn(async () => Array.from(profs.values())),
    },
    session: {
      findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) => {
        const s = sessions.get(where.tokenHash);
        if (!s || s.revokedAt) return null;
        const prof = profs.get(s.professionalId);
        if (!prof) return null;
        return { ...s, professional: prof };
      }),
      create: vi.fn(async ({ data }: { data: any }) => {
        const row = { id: uuid(), lastSeenAt: new Date(), revokedAt: null, ...data };
        sessions.set(row.tokenHash, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id?: string; tokenHash?: string }; data: any }) => {
        const target = Array.from(sessions.values()).find(
          (s) => s.id === where.id || s.tokenHash === where.tokenHash,
        );
        if (!target) return null;
        Object.assign(target, data);
        return target;
      }),
    },
    subscription: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; professionalId?: string; clinicId?: string } }) => {
        return (
          Array.from(subscriptions.values()).find(
            (s) =>
              (where.id && s.id === where.id) ||
              (where.professionalId && s.professionalId === where.professionalId) ||
              (where.clinicId && s.clinicId === where.clinicId),
          ) ?? null
        );
      }),
      findMany: vi.fn(async () => Array.from(subscriptions.values())),
      create: vi.fn(async ({ data }: { data: any }) => {
        const now = new Date();
        const row = {
          id: uuid(),
          professionalId: null,
          clinicId: null,
          currentPeriodEnd: null,
          graceUntil: null,
          manualLockUntil: null,
          entitlementOverrides: {},
          adminNote: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        subscriptions.set(row.id, row);
        return row;
      }),
    },
    clinic: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; slug?: string } }) => {
        const found = where.id
          ? clinics.get(where.id)
          : Array.from(clinics.values()).find((c) => c.slug === where.slug);
        return found ? hydrateClinic(found) : null;
      }),
      findMany: vi.fn(async () => Array.from(clinics.values()).map(hydrateClinic)),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: any }) => {
        const found = clinics.get(where.id);
        if (!found) throw new Error('Clinic not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateClinic(found);
      }),
    },
    clinicRoom: {
      findMany: vi.fn(async ({ where }: { where?: { clinicId?: string; isActive?: boolean } }) =>
        Array.from(rooms.values()).filter(
          (r) =>
            (!where?.clinicId || r.clinicId === where.clinicId) &&
            (where?.isActive === undefined || r.isActive === where.isActive),
        ),
      ),
      count: vi.fn(async ({ where }: { where?: { clinicId?: string; isActive?: boolean } }) =>
        Array.from(rooms.values()).filter(
          (r) =>
            (!where?.clinicId || r.clinicId === where.clinicId) &&
            (where?.isActive === undefined || r.isActive === where.isActive),
        ).length,
      ),
    },
    clinicMember: {
      findFirst: vi.fn(async ({ where }: { where: any }) => {
        const match = Array.from(members.values()).find((m) => {
          if (where.clinicId && m.clinicId !== where.clinicId) return false;
          if (where.professionalId && m.professionalId !== where.professionalId) return false;
          if (where.status && m.status !== where.status) return false;
          if (where.role?.in && !where.role.in.includes(m.role)) return false;
          if (where.clinic?.isActive !== undefined) {
            const c = clinics.get(m.clinicId);
            if (!c || c.isActive !== where.clinic.isActive) return false;
          }
          return true;
        });
        return match ? hydrateMember(match) : null;
      }),
      findMany: vi.fn(async ({ where }: { where: any }) =>
        Array.from(members.values())
          .filter((m) => {
            if (where?.clinicId && m.clinicId !== where.clinicId) return false;
            if (where?.professionalId && m.professionalId !== where.professionalId) return false;
            if (where?.status && m.status !== where.status) return false;
            if (where?.role?.in && !where.role.in.includes(m.role)) return false;
            return true;
          })
          .map(hydrateMember),
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: any }) => {
        const entry = Array.from(members.entries()).find(([, m]) => m.id === where.id);
        if (!entry) return null;
        Object.assign(entry[1], data);
        return hydrateMember(entry[1]);
      }),
    },
    clinicInvite: {
      findMany: vi.fn(async () => []),
    },
    clinicAuditLog: {
      create: vi.fn(async ({ data }: { data: any }) => {
        const entry = { id: uuid(), createdAt: new Date(), ...data };
        auditLogs.push(entry);
        return entry;
      }),
      findMany: vi.fn(async () => auditLogs),
    },
    clinicLetterheadSetting: {
      findUnique: vi.fn(async ({ where }: { where: { clinicId: string } }) => clinicLetterheads.get(where.clinicId) ?? null),
      upsert: vi.fn(async ({ where, create, update }: { where: { clinicId: string }; create: any; update: any }) => {
        const existing = clinicLetterheads.get(where.clinicId);
        if (existing) {
          const next = { ...existing, ...update, updatedAt: new Date() };
          if (update.logoVersion && typeof update.logoVersion === 'object' && 'increment' in update.logoVersion) {
            next.logoVersion = (existing.logoVersion || 0) + Number(update.logoVersion.increment);
          }
          clinicLetterheads.set(where.clinicId, next);
          return next;
        }
        const created = {
          layout: 'classic',
          accentColor: 'green',
          logoScale: 'md',
          headerContact: null,
          headerAddress: null,
          footerText: null,
          logoData: null,
          logoWidth: null,
          logoHeight: null,
          logoEtag: null,
          logoVersion: 0,
          updatedAt: new Date(),
          ...create,
        };
        clinicLetterheads.set(where.clinicId, created);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { clinicId: string }; data: any }) => {
        const existing = clinicLetterheads.get(where.clinicId);
        if (!existing) throw new Error('Not found');
        const next = { ...existing, ...data, updatedAt: new Date() };
        if (data.logoVersion && typeof data.logoVersion === 'object' && 'increment' in data.logoVersion) {
          next.logoVersion = (existing.logoVersion || 0) + Number(data.logoVersion.increment);
        }
        clinicLetterheads.set(where.clinicId, next);
        return next;
      }),
    },
    professionalLetterheadSetting: {
      findUnique: vi.fn(async ({ where }: { where: { professionalId: string } }) => profLetterheads.get(where.professionalId) ?? null),
      upsert: vi.fn(async ({ where, create, update }: { where: { professionalId: string }; create: any; update: any }) => {
        const existing = profLetterheads.get(where.professionalId);
        const saved = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : { updatedAt: new Date(), ...create };
        profLetterheads.set(where.professionalId, saved);
        return saved;
      }),
    },
    professionalLetterheadAsset: {
      findMany: vi.fn(async ({ where }: { where: { professionalId: string } }) =>
        Array.from(profAssets.values()).filter((a) => a.professionalId === where.professionalId),
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { professionalId_assetType: { professionalId: string; assetType: string } } }) =>
          profAssets.get(`${where.professionalId_assetType.professionalId}:${where.professionalId_assetType.assetType}`) ?? null,
      ),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const key = `${where.professionalId_assetType.professionalId}:${where.professionalId_assetType.assetType}`;
        const existing = profAssets.get(key);
        if (existing) {
          const next = { ...existing, ...update, updatedAt: new Date() };
          if (update.version && typeof update.version === 'object' && 'increment' in update.version) {
            next.version = (existing.version || 0) + Number(update.version.increment);
          }
          profAssets.set(key, next);
          return next;
        }
        const created = { updatedAt: new Date(), ...create };
        profAssets.set(key, created);
        return created;
      }),
      deleteMany: vi.fn(async ({ where }: { where: { professionalId: string; assetType: string } }) => {
        profAssets.delete(`${where.professionalId}:${where.assetType}`);
        return { count: 1 };
      }),
    },
    clinicFinanceRule: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = `${where.clinicId_professionalId.clinicId}:${where.clinicId_professionalId.professionalId}`;
        return financeRules.get(key) ?? null;
      }),
      findMany: vi.fn(async ({ where }: { where: { clinicId: string } }) =>
        Array.from(financeRules.values()).filter((r) => r.clinicId === where.clinicId),
      ),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const key = `${where.clinicId_professionalId.clinicId}:${where.clinicId_professionalId.professionalId}`;
        const existing = financeRules.get(key);
        const saved = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : { id: uuid(), updatedAt: new Date(), ...create };
        financeRules.set(key, saved);
        return saved;
      }),
    },
    availabilityRule: {
      findMany: vi.fn(async ({ where }: { where: { professionalId: string } }) => rules.get(where.professionalId) ?? []),
    },
    availabilityOverride: {
      findMany: vi.fn(async () => []),
    },
    agendaItem: {
      findMany: vi.fn(async () => []),
    },
    appointment: {
      findMany: vi.fn(async ({ where }: { where: any }) =>
        Array.from(appointments.values()).filter((a) => {
          if (where.clinicId && a.clinicId !== where.clinicId) return false;
          if (where.professionalId) {
            if (typeof where.professionalId === 'string' && a.professionalId !== where.professionalId) return false;
            if (where.professionalId.in && !where.professionalId.in.includes(a.professionalId)) return false;
          }
          if (where.roomId?.in && (!a.roomId || !where.roomId.in.includes(a.roomId))) return false;
          if (where.modality && a.modality !== where.modality) return false;
          if (typeof where.status === 'string' && a.status !== where.status) return false;
          if (where.status?.in && !where.status.in.includes(a.status)) return false;
          if (where.startsAt?.gte && a.startsAt < where.startsAt.gte) return false;
          if (where.startsAt?.lt && a.startsAt >= where.startsAt.lt) return false;
          if (where.endsAt?.gt && a.endsAt <= where.endsAt.gt) return false;
          return true;
        }),
      ),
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
    subscriptions,
    clinics,
    rooms,
    members,
    clinicLetterheads,
    profLetterheads,
    profAssets,
    financeRules,
    rules,
    appointments,
    patients,
    auditLogs,
    uuid,
    issueCookie,
  };
}

describe('Etapa 4 — Página pública da clínica, Timbre compartilhado, Financeiro consolidado e /admin', () => {
  it('bloqueia solo e shared_room com 403 ENTITLEMENT_REQUIRED nos recursos de clínica da Etapa 4', async () => {
    const db = createPhase4FakeDb();
    const solo = makeProf(db.uuid(), 'Dr. Solo', 'dr-solo', 'solo@vernapsi.test');
    const srOwner = makeProf(db.uuid(), 'Dra. Shared', 'dra-shared', 'shared@vernapsi.test');
    db.profs.set(solo.id, solo);
    db.profs.set(srOwner.id, srOwner);

    db.subscriptions.set(db.uuid(), {
      id: db.uuid(),
      professionalId: solo.id,
      clinicId: null,
      planTier: 'solo',
      status: 'active',
      billingSource: 'manual',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: null,
      entitlementOverrides: {},
      adminNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const srClinicId = db.uuid();
    db.clinics.set(srClinicId, {
      id: srClinicId,
      name: 'Sala Shared',
      slug: 'sala-shared',
      ownerProfessionalId: srOwner.id,
      billingMode: 'workspace_covers_members',
      showColleagueNameOnBusy: false,
      turnaroundMinutes: 0,
      publicBookingEnabled: false,
      publicDescription: null,
      publicAddress: null,
      publicPhone: null,
      publicWebsite: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    db.members.set(db.uuid(), {
      id: db.uuid(),
      clinicId: srClinicId,
      professionalId: srOwner.id,
      role: 'owner',
      canManageFinance: true,
      canManageAllAgendas: true,
      defaultRoomId: null,
      status: 'active',
      joinedAt: new Date(),
    });
    const srSubId = db.uuid();
    db.subscriptions.set(srSubId, {
      id: srSubId,
      professionalId: null,
      clinicId: srClinicId,
      planTier: 'shared_room',
      status: 'active',
      billingSource: 'manual',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: null,
      entitlementOverrides: {},
      adminNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const srCookie = db.issueCookie(srOwner.id);

    const pubRes = await app.inject({
      method: 'PUT',
      url: '/api/clinic',
      headers: { cookie: srCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ publicBookingEnabled: true }),
    });
    expect(pubRes.statusCode).toBe(403);
    expect(pubRes.json().code).toBe('ENTITLEMENT_REQUIRED');

    const lhGet = await app.inject({
      method: 'GET',
      url: '/api/clinic/letterhead',
      headers: { cookie: srCookie },
    });
    expect(lhGet.statusCode).toBe(403);
    expect(lhGet.json().code).toBe('ENTITLEMENT_REQUIRED');

    const lhPut = await app.inject({
      method: 'PUT',
      url: '/api/clinic/letterhead',
      headers: { cookie: srCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ headerTitle: 'Clínica X' }),
    });
    expect(lhPut.statusCode).toBe(403);
    expect(lhPut.json().code).toBe('ENTITLEMENT_REQUIRED');

    const finGet = await app.inject({
      method: 'GET',
      url: '/api/clinic/finance/summary?month=2027-01',
      headers: { cookie: srCookie },
    });
    expect(finGet.statusCode).toBe(403);
    expect(finGet.json().code).toBe('ENTITLEMENT_REQUIRED');

    const finRule = await app.inject({
      method: 'PUT',
      url: `/api/clinic/finance/rules/${srOwner.id}`,
      headers: { cookie: srCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ model: 'percentage', clinicSharePct: 20 }),
    });
    expect(finRule.statusCode).toBe(403);
    expect(finRule.json().code).toBe('ENTITLEMENT_REQUIRED');

    const finCsv = await app.inject({
      method: 'GET',
      url: '/api/clinic/finance/export.csv?month=2027-01',
      headers: { cookie: srCookie },
    });
    expect(finCsv.statusCode).toBe(403);
    expect(finCsv.json().code).toBe('ENTITLEMENT_REQUIRED');

    await app.close();
  });

  it('renderiza página pública /agendar/clinica/:slug com filtro, logo, CSP, ocupação de sala e 404 após downgrade', async () => {
    const db = createPhase4FakeDb();
    const owner = makeProf(db.uuid(), 'Dra. Helena', 'dra-helena', 'helena@clinica.test', { crp: '08/11111', headline: 'TCC' });
    const col = makeProf(db.uuid(), 'Dr. Lucas', 'dr-lucas', 'lucas@clinica.test', { crp: '08/22222', headline: 'Psicanálise', offersInPerson: true, offersOnline: false });
    db.profs.set(owner.id, owner);
    db.profs.set(col.id, col);

    const clinicId = db.uuid();
    db.clinics.set(clinicId, {
      id: clinicId,
      name: 'Instituto Raiz',
      slug: 'instituto-raiz',
      ownerProfessionalId: owner.id,
      billingMode: 'workspace_covers_members',
      showColleagueNameOnBusy: false,
      turnaroundMinutes: 0,
      publicBookingEnabled: false,
      publicDescription: 'Espaço acolhedor para psicoterapia.',
      publicAddress: 'Av. Brasil, 500',
      publicPhone: '5542998222385',
      publicWebsite: 'https://institutoraiz.com.br',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const roomId = db.uuid();
    db.rooms.set(roomId, {
      id: roomId,
      clinicId,
      name: 'Sala 1',
      colorHex: '#134a31',
      description: null,
      isActive: true,
      sortOrder: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    db.members.set(db.uuid(), {
      id: db.uuid(),
      clinicId,
      professionalId: owner.id,
      role: 'owner',
      canManageFinance: true,
      canManageAllAgendas: true,
      defaultRoomId: roomId,
      status: 'active',
      joinedAt: new Date(),
    });
    db.members.set(db.uuid(), {
      id: db.uuid(),
      clinicId,
      professionalId: col.id,
      role: 'psychologist',
      canManageFinance: false,
      canManageAllAgendas: false,
      defaultRoomId: roomId,
      status: 'active',
      joinedAt: new Date(),
    });
    const subId = db.uuid();
    const clinicSub = {
      id: subId,
      professionalId: null,
      clinicId,
      planTier: 'clinic',
      status: 'active',
      billingSource: 'manual',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: null,
      entitlementOverrides: {},
      adminNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.subscriptions.set(subId, clinicSub);

    // Weekly rules for next Monday
    const nextMonday = DateTime.now().setZone('America/Sao_Paulo').plus({ weeks: 1 }).startOf('week');
    db.rules.set(owner.id, [{ id: db.uuid(), professionalId: owner.id, dayOfWeek: 1, startTime: '09:00', endTime: '11:00', isActive: true }]);
    db.rules.set(col.id, [{ id: db.uuid(), professionalId: col.id, dayOfWeek: 1, startTime: '09:00', endTime: '11:00', isActive: true }]);

    // Occupy the ONLY room at 09:00 on nextMonday with owner's IN_PERSON appointment
    const occStart = nextMonday.set({ hour: 9, minute: 0, second: 0, millisecond: 0 }).toJSDate();
    const occEnd = nextMonday.set({ hour: 9, minute: 50, second: 0, millisecond: 0 }).toJSDate();
    db.appointments.set(db.uuid(), {
      id: db.uuid(),
      professionalId: owner.id,
      patientId: db.uuid(),
      startsAt: occStart,
      endsAt: occEnd,
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.IN_PERSON,
      roomId,
      clinicId,
      priceCents: 20000,
      paymentStatus: 'PAID',
      notes: 'SEGREDO_CLINICO_NAO_EXPOR',
    });

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const ownerCookie = db.issueCookie(owner.id);

    // Disabled -> 404
    const offRes = await app.inject({ method: 'GET', url: '/agendar/clinica/instituto-raiz' });
    expect(offRes.statusCode).toBe(404);

    // Enable public booking & upload clinic logo
    const enableRes = await app.inject({
      method: 'PUT',
      url: '/api/clinic',
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ publicBookingEnabled: true }),
    });
    expect(enableRes.statusCode).toBe(200);

    const logoUp = await app.inject({
      method: 'POST',
      url: '/api/clinic/letterhead/logo',
      headers: { cookie: ownerCookie, 'content-type': 'image/png' },
      payload: await makeValidPngBuffer(),
    });
    expect(logoUp.statusCode).toBe(200);
    expect(logoUp.json().hasLogo).toBe(true);

    // Public SSR HTML
    const pageRes = await app.inject({ method: 'GET', url: '/agendar/clinica/instituto-raiz' });
    expect(pageRes.statusCode).toBe(200);
    expect(pageRes.headers['content-language']).toBe('pt-BR');
    expect(pageRes.headers['x-robots-tag']).toContain('noindex');
    expect(pageRes.headers['content-security-policy']).toContain("script-src 'self' 'nonce-");
    expect(pageRes.body).toContain('<html lang="pt-BR">');
    expect(pageRes.body).not.toContain('/panel-app.js');
    expect(pageRes.body).not.toContain('SEGREDO_CLINICO_NAO_EXPOR');
    expect(pageRes.body).toContain('Instituto Raiz');
    expect(pageRes.body).toContain('(42) 99822-2385');
    expect(pageRes.body).toContain('Dra. Helena');
    expect(pageRes.body).toContain('Dr. Lucas');
    expect(pageRes.body).toContain('/api/public/clinics/instituto-raiz/logo?v=1');

    // Public JSON verifies Dr. Lucas (IN_PERSON only) does NOT have 09:00 on nextMonday due to occupied room
    const apiRes = await app.inject({ method: 'GET', url: '/api/public/clinics/instituto-raiz' });
    expect(apiRes.statusCode).toBe(200);
    const lucasCard = apiRes.json().professionals.find((p: any) => p.slug === 'dr-lucas');
    expect(lucasCard).toBeTruthy();
    const monIso = nextMonday.toFormat('yyyy-MM-dd');
    expect(lucasCard.nextSlots.some((s: any) => s.date === monIso && s.time === '09:00')).toBe(false);

    // Public logo returns WebP
    const pubLogoRes = await app.inject({ method: 'GET', url: '/api/public/clinics/instituto-raiz/logo?v=1' });
    expect(pubLogoRes.statusCode).toBe(200);
    expect(pubLogoRes.headers['content-type']).toContain('image/webp');

    // Downgrade immediately hides page (404)
    clinicSub.planTier = 'shared_room';
    const downgradedRes = await app.inject({ method: 'GET', url: '/agendar/clinica/instituto-raiz' });
    expect(downgradedRes.statusCode).toBe(404);

    await app.close();
  });

  it('herda timbre da clínica preservando nome, CRP e assinatura individuais', async () => {
    const db = createPhase4FakeDb();
    const owner = makeProf(db.uuid(), 'Dra. Ana Gestora', 'dra-ana', 'ana@clinica.test', { crp: '08/10001' });
    const psy = makeProf(db.uuid(), 'Dr. Bruno Psi', 'dr-bruno', 'bruno@clinica.test', { crp: '08/20002', headline: 'Terapia Cognitiva' });
    db.profs.set(owner.id, owner);
    db.profs.set(psy.id, psy);

    const clinicId = db.uuid();
    db.clinics.set(clinicId, {
      id: clinicId,
      name: 'Clínica Aurora',
      slug: 'clinica-aurora',
      ownerProfessionalId: owner.id,
      billingMode: 'workspace_covers_members',
      showColleagueNameOnBusy: false,
      turnaroundMinutes: 0,
      publicBookingEnabled: false,
      publicDescription: null,
      publicAddress: null,
      publicPhone: null,
      publicWebsite: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    db.members.set(db.uuid(), {
      id: db.uuid(),
      clinicId,
      professionalId: owner.id,
      role: 'owner',
      canManageFinance: true,
      canManageAllAgendas: true,
      defaultRoomId: null,
      status: 'active',
      joinedAt: new Date(),
    });
    db.members.set(db.uuid(), {
      id: db.uuid(),
      clinicId,
      professionalId: psy.id,
      role: 'psychologist',
      canManageFinance: false,
      canManageAllAgendas: false,
      defaultRoomId: null,
      status: 'active',
      joinedAt: new Date(),
    });
    db.subscriptions.set(db.uuid(), {
      id: db.uuid(),
      professionalId: null,
      clinicId,
      planTier: 'clinic',
      status: 'active',
      billingSource: 'manual',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: null,
      entitlementOverrides: {},
      adminNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const ownerCookie = db.issueCookie(owner.id);
    const psyCookie = db.issueCookie(psy.id);

    // Owner configures clinic letterhead + logo
    await app.inject({
      method: 'PUT',
      url: '/api/clinic/letterhead',
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({
        layout: 'editorial',
        accentColor: 'navy',
        logoScale: 'lg',
        headerTitle: 'Instituto Aurora de Psicologia',
        headerAddress: 'Rua das Flores, 200',
        footerText: 'Atendimento sigiloso CFP',
      }),
    });
    const validPng = await makeValidPngBuffer();
    const clhLogoUp = await app.inject({
      method: 'POST',
      url: '/api/clinic/letterhead/logo',
      headers: { cookie: ownerCookie, 'content-type': 'image/png' },
      payload: validPng,
    });
    expect(clhLogoUp.statusCode).toBe(200);

    // Bruno uploads his own individual signature
    const sigUp = await app.inject({
      method: 'POST',
      url: '/api/letterhead/signature',
      headers: { cookie: psyCookie, 'content-type': 'image/png' },
      payload: validPng,
    });
    expect(sigUp.statusCode).toBe(200);

    // Before enabling inheritance: Bruno keeps individual defaults
    const before = (await app.inject({ method: 'GET', url: '/api/letterhead', headers: { cookie: psyCookie } })).json();
    expect(before.useClinicLetterhead).toBe(false);
    expect(before.clinicHeaderTitle).toBeNull();
    expect(before.layout).toBe('classic');

    // Enable clinic letterhead inheritance for Bruno
    const after = (
      await app.inject({
        method: 'PUT',
        url: '/api/letterhead',
        headers: { cookie: psyCookie, 'content-type': 'application/json' },
        payload: JSON.stringify({ useClinicLetterhead: true }),
      })
    ).json();

    expect(after.useClinicLetterhead).toBe(true);
    expect(after.canUseClinicLetterhead).toBe(true);
    expect(after.clinicHeaderTitle).toBe('Instituto Aurora de Psicologia');
    expect(after.layout).toBe('editorial');
    expect(after.accentColor).toBe('navy');
    expect(after.logoScale).toBe('lg');
    expect(after.logoUrl).toBe('/api/clinic/letterhead/logo?v=1');
    expect(after.resolved.headerAddress).toBe('Rua das Flores, 200');
    expect(after.resolved.footerText).toBe('Atendimento sigiloso CFP');
    // Individual identity & signature strictly preserved!
    expect(after.resolved.headerName).toBe('Dr. Bruno Psi');
    expect(after.resolved.headerCrp).toBe('08/20002');
    expect(after.resolved.headerSpecialty).toBe('Terapia Cognitiva');
    expect(after.signatureUrl).toBe('/api/letterhead/assets/signature?v=1');

    // Bruno (active member) can fetch the private clinic logo
    const logoFetch = await app.inject({
      method: 'GET',
      url: '/api/clinic/letterhead/logo?v=1',
      headers: { cookie: psyCookie },
    });
    expect(logoFetch.statusCode).toBe(200);
    expect(logoFetch.headers['content-type']).toContain('image/webp');

    await app.close();
  });

  it('calcula repasses exatos (percentage, fixed_per_session, room_hourly), ocupação, CSV BOM sem PII e /api/admin/clinics', async () => {
    const db = createPhase4FakeDb();
    const adminUser = makeProf(db.uuid(), 'Platform Admin', 'plat-admin', 'admin@vernapsi.test', { role: 'admin' });
    const owner = makeProf(db.uuid(), 'Dra. Clara', 'dra-clara', 'clara@clinica.test');
    const psyPct = makeProf(db.uuid(), 'Dr. Pct', 'dr-pct', 'pct@clinica.test');
    const psyFix = makeProf(db.uuid(), 'Dra. Fixa', 'dra-fixa', 'fixa@clinica.test');
    const psyHr = makeProf(db.uuid(), 'Dr. Hora', 'dr-hora', 'hora@clinica.test');
    [adminUser, owner, psyPct, psyFix, psyHr].forEach((p) => db.profs.set(p.id, p));

    const clinicId = db.uuid();
    db.clinics.set(clinicId, {
      id: clinicId,
      name: 'Espaço Vereda',
      slug: 'espaco-vereda',
      ownerProfessionalId: owner.id,
      billingMode: 'workspace_covers_members',
      showColleagueNameOnBusy: false,
      turnaroundMinutes: 0,
      publicBookingEnabled: true,
      publicDescription: null,
      publicAddress: null,
      publicPhone: null,
      publicWebsite: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const roomId = db.uuid();
    db.rooms.set(roomId, {
      id: roomId,
      clinicId,
      name: 'Sala Jardim',
      colorHex: '#134a31',
      description: null,
      isActive: true,
      sortOrder: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const addMem = (profId: string, role: string) =>
      db.members.set(db.uuid(), {
        id: db.uuid(),
        clinicId,
        professionalId: profId,
        role,
        canManageFinance: role === 'owner',
        canManageAllAgendas: role === 'owner',
        defaultRoomId: roomId,
        status: 'active',
        joinedAt: new Date(),
      });
    addMem(owner.id, 'owner');
    addMem(psyPct.id, 'psychologist');
    addMem(psyFix.id, 'psychologist');
    addMem(psyHr.id, 'psychologist');

    db.subscriptions.set(db.uuid(), {
      id: db.uuid(),
      professionalId: null,
      clinicId,
      planTier: 'clinic',
      status: 'active',
      billingSource: 'manual',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: null,
      entitlementOverrides: {},
      adminNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // January 2027 appointments
    const makeAppt = (profId: string, day: number, hour: number, durMin: number, mod: AppointmentModality, priceCents: number) => {
      const start = DateTime.fromObject({ year: 2027, month: 1, day, hour, minute: 0 }, { zone: 'America/Sao_Paulo' }).toJSDate();
      const end = new Date(start.getTime() + durMin * 60_000);
      db.appointments.set(db.uuid(), {
        id: db.uuid(),
        professionalId: profId,
        patientId: db.uuid(),
        startsAt: start,
        endsAt: end,
        status: AppointmentStatus.COMPLETED,
        modality: mod,
        roomId: mod === AppointmentModality.IN_PERSON ? roomId : null,
        clinicId: mod === AppointmentModality.IN_PERSON ? clinicId : null,
        priceCents,
        paymentStatus: 'PAID',
        notes: 'PACIENTE_SIGILOSO_XYZ',
      });
    };

    // psyPct: 1 IN_PERSON R$200 + 1 ONLINE R$200
    makeAppt(psyPct.id, 11, 9, 50, AppointmentModality.IN_PERSON, 20000);
    makeAppt(psyPct.id, 12, 10, 50, AppointmentModality.ONLINE, 20000);
    // psyFix: 2 IN_PERSON R$150
    makeAppt(psyFix.id, 13, 14, 50, AppointmentModality.IN_PERSON, 15000);
    makeAppt(psyFix.id, 14, 15, 50, AppointmentModality.IN_PERSON, 15000);
    // psyHr: 1 IN_PERSON 60 min R$220
    makeAppt(psyHr.id, 15, 16, 60, AppointmentModality.IN_PERSON, 22000);

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const ownerCookie = db.issueCookie(owner.id);
    const psyCookie = db.issueCookie(psyPct.id);
    const adminCookie = db.issueCookie(adminUser.id);

    // Psychologist receives 403 on consolidated finance
    expect((await app.inject({ method: 'GET', url: '/api/clinic/finance/summary?month=2027-01', headers: { cookie: psyCookie } })).statusCode).toBe(403);
    expect((await app.inject({ method: 'PUT', url: `/api/clinic/finance/rules/${psyPct.id}`, headers: { cookie: psyCookie, 'content-type': 'application/json' }, payload: JSON.stringify({ model: 'none' }) })).statusCode).toBe(403);
    expect((await app.inject({ method: 'GET', url: '/api/clinic/finance/export.csv?month=2027-01', headers: { cookie: psyCookie } })).statusCode).toBe(403);

    // Owner configures payout rules
    await app.inject({
      method: 'PUT',
      url: `/api/clinic/finance/rules/${psyPct.id}`,
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ model: 'percentage', clinicSharePct: 30, applyToOnline: false }),
    });
    await app.inject({
      method: 'PUT',
      url: `/api/clinic/finance/rules/${psyFix.id}`,
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ model: 'fixed_per_session', fixedFeeCents: 4000, applyToOnline: false }),
    });
    await app.inject({
      method: 'PUT',
      url: `/api/clinic/finance/rules/${psyHr.id}`,
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ model: 'room_hourly', roomHourlyCents: 5000, applyToOnline: false }),
    });

    const sumRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/finance/summary?month=2027-01',
      headers: { cookie: ownerCookie },
    });
    expect(sumRes.statusCode).toBe(200);
    const sum = sumRes.json();

    const pctRow = sum.professionals.find((r: any) => r.professionalId === psyPct.id);
    expect(pctRow.grossCents).toBe(40000);
    expect(pctRow.clinicShareCents).toBe(6000); // 30% of R$200 (IN_PERSON only)
    expect(pctRow.professionalNetCents).toBe(34000);

    const fixRow = sum.professionals.find((r: any) => r.professionalId === psyFix.id);
    expect(fixRow.grossCents).toBe(30000);
    expect(fixRow.clinicShareCents).toBe(8000); // 2 * R$40
    expect(fixRow.professionalNetCents).toBe(22000);

    const hrRow = sum.professionals.find((r: any) => r.professionalId === psyHr.id);
    expect(hrRow.grossCents).toBe(22000);
    expect(hrRow.clinicShareCents).toBe(5000); // 60min * R$50/h
    expect(hrRow.professionalNetCents).toBe(17000);

    // Room occupancy
    expect(sum.rooms).toHaveLength(1);
    expect(sum.rooms[0].bookedMinutes).toBe(210); // 50 + 50 + 50 + 60
    expect(sum.rooms[0].occupancyPct).toBeGreaterThan(0);
    expect(sum.rooms[0].idlestShift).toBe('Noite');

    // CSV with UTF-8 BOM and zero clinical text/PII
    const csvRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/finance/export.csv?month=2027-01',
      headers: { cookie: ownerCookie },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.body.startsWith('\uFEFF')).toBe(true);
    expect(csvRes.body).toContain('Dr. Pct');
    expect(csvRes.body).toContain('TOTAL DA CLÍNICA');
    expect(csvRes.body).not.toContain('PACIENTE_SIGILOSO_XYZ');

    // /api/admin/clinics: 404 for non-admin, 200 for platform admin
    expect((await app.inject({ method: 'GET', url: '/api/admin/clinics', headers: { cookie: ownerCookie } })).statusCode).toBe(404);
    const adminClinicsRes = await app.inject({
      method: 'GET',
      url: '/api/admin/clinics',
      headers: { cookie: adminCookie },
    });
    expect(adminClinicsRes.statusCode).toBe(200);
    const ac = adminClinicsRes.json().clinics[0];
    expect(ac.name).toBe('Espaço Vereda');
    expect(ac.activeRoomsCount).toBe(1);
    expect(ac.activeClinicalMembersCount).toBe(4);
    expect(ac.publicBookingEnabled).toBe(true);
    expect(ac.subscription?.planTier).toBe('clinic');
    expect(adminClinicsRes.body).not.toContain('PACIENTE_SIGILOSO_XYZ');

    // Verify SSR modal & delegated rule handler in /painel/financeiro and /panel-app.js
    const finHtmlRes = await app.inject({
      method: 'GET',
      url: '/painel/financeiro',
      headers: { cookie: ownerCookie },
    });
    expect(finHtmlRes.statusCode).toBe(200);
    expect(finHtmlRes.body).toContain('id="clinic-finance-rule-modal"');
    expect(finHtmlRes.body).toContain('id="cfr-form"');
    expect(finHtmlRes.body).toContain('id="cfr-model"');
    expect(finHtmlRes.body).toContain('id="cfr-apply-online"');
    expect(finHtmlRes.body).toContain('id="cfr-save-btn"');
    expect(finHtmlRes.body).not.toMatch(/onclick\s*=/i);

    const appJsRes = await app.inject({ method: 'GET', url: '/panel-app.js?v=38' });
    expect(appJsRes.statusCode).toBe(200);
    expect(appJsRes.body).toContain('data-action="open-clinic-finance-rule"');
    expect(appJsRes.body).toContain('openOverlay(cfrModal)');
    expect(appJsRes.body).toContain('/api/clinic/finance/rules/');
    expect(appJsRes.body).not.toContain("document.getElementById('clinic-finance-rule-modal')");

    // Multi-profile overview containment: clinic pulse, receptionist day board, room/professional tags
    const baseCssRes = await app.inject({ method: 'GET', url: '/panel-base.css?v=41' });
    expect(baseCssRes.statusCode).toBe(200);
    expect(baseCssRes.body).toMatch(/\.ovw-workspace-card\s*\{[^}]*min-width:\s*0;[^}]*max-width:\s*100%;[^}]*overflow:\s*hidden;/);
    expect(baseCssRes.body).toMatch(/\.ovw-reception-board\s*\{[^}]*min-width:\s*0;[^}]*max-width:\s*100%;/);
    expect(baseCssRes.body).toMatch(/\.ovw-reception-patient\s*\{[^}]*text-overflow:\s*ellipsis;/);
    expect(appJsRes.body).toContain('ovw-pending-item');
    expect(appJsRes.body).toContain('appt.roomName');
    expect(appJsRes.body).toContain('appt.professionalName');

    // Updating a rule immediately recalculates GET /api/clinic/finance/summary
    const updatePctRes = await app.inject({
      method: 'PUT',
      url: `/api/clinic/finance/rules/${psyPct.id}`,
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ model: 'percentage', clinicSharePct: 50, applyToOnline: true }),
    });
    expect(updatePctRes.statusCode).toBe(200);
    const updatedSumRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/finance/summary?month=2027-01',
      headers: { cookie: ownerCookie },
    });
    expect(updatedSumRes.statusCode).toBe(200);
    const updatedPctRow = updatedSumRes.json().professionals.find((r: any) => r.professionalId === psyPct.id);
    expect(updatedPctRow.clinicShareCents).toBe(20000); // 50% of R$400 (in-person + online)
    expect(updatedPctRow.professionalNetCents).toBe(20000);

    // Owner switches workspace context clinic <-> personal via POST /api/panel/workspace-context and SSR reflects it
    const toPersonalRes = await app.inject({
      method: 'POST',
      url: '/api/panel/workspace-context',
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: { mode: 'personal' },
    });
    expect(toPersonalRes.statusCode).toBe(200);
    expect(toPersonalRes.json().workspaceContext.mode).toBe('personal');
    const setCookieHdr = String(toPersonalRes.headers['set-cookie'] || '');
    expect(setCookieHdr).toContain('vernapsi_workspace_ctx=personal');
    expect(setCookieHdr).toContain('HttpOnly');

    const ssrPersonalRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: `${ownerCookie}; vernapsi_workspace_ctx=personal` },
    });
    expect(ssrPersonalRes.statusCode).toBe(200);
    expect(ssrPersonalRes.body).toContain('Meu consultório');
    expect(ssrPersonalRes.body).toContain('"mode":"personal"');
    // Clinic owner in personal mode must have #ovw-workspace-card hidden already in SSR (zero height jump)
    expect(ssrPersonalRes.body).toContain('id="ovw-workspace-card" class="ovw-workspace-card hidden"');

    const ssrClinicRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: `${ownerCookie}; vernapsi_workspace_ctx=clinic` },
    });
    expect(ssrClinicRes.statusCode).toBe(200);
    expect(ssrClinicRes.body).toContain('id="ovw-workspace-card" class="ovw-workspace-card is-loading-pulse"');

    const toClinicRes = await app.inject({
      method: 'POST',
      url: '/api/panel/workspace-context',
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      payload: { mode: 'clinic' },
    });
    expect(toClinicRes.statusCode).toBe(200);
    expect(toClinicRes.json().workspaceContext.mode).toBe('clinic');

    // Member psychologist gets ONLY own repasse (blocked from consolidated summary with 403)
    const blockedSumRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/finance/summary?month=2027-01',
      headers: { cookie: psyCookie },
    });
    expect(blockedSumRes.statusCode).toBe(403);

    const myRepasseRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/my-repasse?month=2027-01',
      headers: { cookie: psyCookie },
    });
    expect(myRepasseRes.statusCode).toBe(200);
    expect(myRepasseRes.json().summary.completedSessions).toBe(2);
    expect(myRepasseRes.json().summary.grossCents).toBe(40000);
    expect(myRepasseRes.json().summary.clinicShareCents).toBe(20000);
    expect(myRepasseRes.json().summary.netCents).toBe(20000);

    // Check-in and member preferences endpoints
    const myPrefsRes = await app.inject({
      method: 'PATCH',
      url: '/api/clinic/my-preferences',
      headers: { cookie: psyCookie, 'content-type': 'application/json' },
      payload: { showInVitrine: false, useClinicLetterhead: true },
    });
    expect(myPrefsRes.statusCode).toBe(200);
    expect(myPrefsRes.json().myMembership.showInVitrine).toBe(false);
    expect(myPrefsRes.json().myMembership.useClinicLetterhead).toBe(true);

    await app.close();
  });
});
