import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv } from '../src/config/env';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../src/modules/auth/auth.service';
import { hashInviteToken, ROOM_CONFLICT_MESSAGE } from '../src/modules/clinic/clinic.service';
import { EmailProvider } from '../src/providers/email/email.provider';

function makeEnv(overrides: Partial<AppEnv> = {}): AppEnv {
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
    ...overrides,
  } as AppEnv;
}

interface FakeProf {
  id: string;
  name: string;
  displayName: string | null;
  headline: string | null;
  bio: string | null;
  slug: string;
  email: string;
  publicEmail: string | null;
  googleSub: string | null;
  avatarUrl: string | null;
  avatarMode: string;
  avatarVersion: number;
  profileCustomized: boolean;
  crp: string | null;
  whatsappInstance: string | null;
  phone: string | null;
  timezone: string;
  timeFormat: string;
  sessionDurationMinutes: number;
  bufferMinutes: number;
  minAdvanceHours: number;
  isBookingOpen: boolean;
  bookingOpenUntil: Date | null;
  bookingWindowDays: number;
  calendarProvider: 'LOCAL' | 'GOOGLE';
  googleCalendarId: string | null;
  googleAccessTokenEnc: string | null;
  googleRefreshTokenEnc: string | null;
  googleTokenExpiresAt: Date | null;
  googleCalendarConnected: boolean;
  autoCreateGoogleMeet: boolean;
  googleCalendarReminders: unknown;
  invitePatientToGoogleEvent: boolean;
  requireBookingApproval: boolean;
  offersOnline: boolean;
  offersInPerson: boolean;
  clinicAddress: string | null;
  defaultSessionPriceCents: number | null;
  pixKey: string | null;
  pixKeyType: string | null;
  pixRecipientName: string | null;
  pixRecipientCity: string | null;
  chargeNoShowByDefault: boolean;
  role: string;
  accountStatus: string;
  approvedAt: Date | null;
  approvedBy: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function makeProf(id: string, name: string, slug: string, email: string): FakeProf {
  const now = new Date();
  return {
    id,
    name,
    displayName: name,
    headline: null,
    bio: null,
    slug,
    email,
    publicEmail: null,
    googleSub: null,
    avatarUrl: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    crp: '08/12345',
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
    calendarProvider: 'LOCAL',
    googleCalendarId: null,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: false,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Rua Exemplo, 100',
    defaultSessionPriceCents: 18000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    chargeNoShowByDefault: false,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: now,
    approvedBy: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * In-memory relational fake implementing clinics, rooms, members, invites, subscriptions,
 * patients, and appointments including half-open [) room overlap exclusion (simulating PG 23P01).
 */
function createClinicFakeDb() {
  const profs = new Map<string, FakeProf>();
  const sessions = new Map<string, { id: string; tokenHash: string; professionalId: string; lastSeenAt: Date; expiresAt: Date; revokedAt: Date | null }>();
  const subscriptions = new Map<string, {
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
  }>();
  const auditLogs: Array<Record<string, unknown>> = [];
  const clinics = new Map<string, {
    id: string;
    name: string;
    slug: string;
    ownerProfessionalId: string;
    billingMode: string;
    showColleagueNameOnBusy: boolean;
    turnaroundMinutes: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>();
  const rooms = new Map<string, {
    id: string;
    clinicId: string;
    name: string;
    colorHex: string;
    description: string | null;
    isActive: boolean;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }>();
  const members = new Map<string, {
    id: string;
    clinicId: string;
    professionalId: string;
    role: string;
    defaultRoomId: string | null;
    status: string;
    joinedAt: Date;
  }>();
  const invites = new Map<string, {
    id: string;
    clinicId: string;
    email: string;
    role: string;
    tokenHash: string;
    invitedById: string;
    expiresAt: Date;
    acceptedAt: Date | null;
    revokedAt: Date | null;
    createdAt: Date;
  }>();
  const patients = new Map<string, {
    id: string;
    professionalId: string;
    name: string;
    phone: string;
    email: string | null;
    cpf: string | null;
    customSessionPriceCents: number | null;
  }>();
  const appointments = new Map<string, {
    id: string;
    professionalId: string;
    patientId: string;
    startsAt: Date;
    endsAt: Date;
    status: AppointmentStatus;
    modality: AppointmentModality;
    roomId: string | null;
    clinicId: string | null;
    googleEventId: string | null;
    meetingUrl: string | null;
    notes: string | null;
    rejectionReason: string | null;
    recurrenceGroupId: string | null;
    priceCents: number | null;
    paymentStatus: string;
    paymentMethod: string | null;
    paidAt: Date | null;
    paymentNotes: string | null;
    sessionTranscript: string | null;
    lgpdConsentAt: Date | null;
    cancelledAt: Date | null;
    reminderSentAt: Date | null;
  }>();
  const availabilityRules = new Map<string, Array<{
    id: string;
    professionalId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isActive: boolean;
  }>>();

  let seq = 0;
  const nextUuid = () => {
    seq += 1;
    return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
  };

  function checkRoomExclusion(
    roomId: string | null,
    status: AppointmentStatus,
    startsAt: Date,
    endsAt: Date,
    ignoreId?: string,
  ) {
    if (!roomId) return;
    if (!['PENDING', 'CONFIRMED', 'COMPLETED'].includes(status)) return;
    for (const a of appointments.values()) {
      if (a.id === ignoreId) continue;
      if (a.roomId !== roomId) continue;
      if (!['PENDING', 'CONFIRMED', 'COMPLETED'].includes(a.status)) continue;
      if (startsAt.getTime() < a.endsAt.getTime() && endsAt.getTime() > a.startsAt.getTime()) {
        const err = new Error('conflicting key value violates exclusion constraint "appointments_room_time_excl"');
        (err as { code?: string }).code = '23P01';
        throw err;
      }
    }
  }

  function hydrateMember(m: typeof members extends Map<string, infer V> ? V : never) {
    const clinic = clinics.get(m.clinicId)!;
    const sub = Array.from(subscriptions.values()).find((s) => s.clinicId === clinic.id) ?? null;
    return {
      ...m,
      clinic: { ...clinic, subscription: sub },
      professional: profs.get(m.professionalId) ?? null,
    };
  }

  const prismaMock = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(prismaMock),
    session: {
      create: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { tokenHash: string } }) => {
        const s = sessions.get(where.tokenHash);
        if (!s || s.revokedAt || s.expiresAt.getTime() <= Date.now()) return null;
        return { ...s, professional: profs.get(s.professionalId) ?? null };
      }),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    professional: {
      findMany: vi.fn().mockImplementation(async () =>
        Array.from(profs.values()).map((p) => ({
          ...p,
          _count: {
            patients: Array.from(patients.values()).filter((pt) => pt.professionalId === p.id).length,
            appointments: Array.from(appointments.values()).filter((a) => a.professionalId === p.id).length,
          },
          sessions: [],
        })),
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
        for (const p of profs.values()) {
          if (where.id && p.id === where.id) return p;
          if (where.slug && p.slug === where.slug) return p;
        }
        return null;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
        if (where.id) return profs.get(where.id) ?? null;
        if (where.slug) {
          for (const p of profs.values()) {
            if (p.slug === where.slug) return p;
          }
        }
        return null;
      }),
    },
    subscription: {
      findMany: vi.fn().mockImplementation(async ({ where }: { where?: { professionalId?: { in?: string[] } } }) => {
        return Array.from(subscriptions.values())
          .filter((s) => {
            if (where?.professionalId?.in) {
              return s.professionalId !== null && where.professionalId.in.includes(s.professionalId);
            }
            return true;
          })
          .map((s) => ({
            ...s,
            updatedAt: new Date(),
            createdAt: new Date(),
            externalProvider: null,
            adminNote: null,
            professional: s.professionalId ? profs.get(s.professionalId) ?? null : null,
            clinic: s.clinicId ? clinics.get(s.clinicId) ?? null : null,
          }));
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { professionalId?: string; clinicId?: string; id?: string } }) => {
        for (const s of subscriptions.values()) {
          if (where.id && s.id === where.id) {
            return {
              ...s,
              updatedAt: new Date(),
              createdAt: new Date(),
              externalProvider: null,
              adminNote: null,
              professional: s.professionalId ? profs.get(s.professionalId) ?? null : null,
            };
          }
          if (where.professionalId && s.professionalId === where.professionalId) {
            return {
              ...s,
              updatedAt: new Date(),
              createdAt: new Date(),
              externalProvider: null,
              adminNote: null,
            };
          }
          if (where.clinicId && s.clinicId === where.clinicId) {
            return {
              ...s,
              updatedAt: new Date(),
              createdAt: new Date(),
              externalProvider: null,
              adminNote: null,
            };
          }
        }
        return null;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextUuid(),
          professionalId: (data.professionalId as string | null) ?? null,
          clinicId: (data.clinicId as string | null) ?? null,
          planTier: (data.planTier as string) ?? 'solo',
          status: (data.status as string) ?? 'active',
          billingSource: (data.billingSource as string) ?? 'manual',
          currentPeriodEnd: (data.currentPeriodEnd as Date | null) ?? null,
          graceUntil: (data.graceUntil as Date | null) ?? null,
          manualLockUntil: (data.manualLockUntil as Date | null) ?? null,
          entitlementOverrides: (data.entitlementOverrides as Record<string, unknown>) ?? {},
        };
        subscriptions.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = subscriptions.get(where.id)!;
        Object.assign(row, data);
        return {
          ...row,
          updatedAt: new Date(),
          createdAt: new Date(),
          externalProvider: null,
          adminNote: (data.adminNote as string | null) ?? null,
          professional: row.professionalId ? profs.get(row.professionalId) ?? null : null,
        };
      }),
    },
    subscriptionAuditLog: {
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        auditLogs.push(data);
        return data;
      }),
    },
    clinic: {
      findMany: vi.fn().mockImplementation(async ({ where }: { where?: { ownerProfessionalId?: string } }) => {
        return Array.from(clinics.values())
          .filter((c) => !where?.ownerProfessionalId || c.ownerProfessionalId === where.ownerProfessionalId)
          .map((c) => ({
            ...c,
            subscription: Array.from(subscriptions.values()).find((s) => s.clinicId === c.id) ?? null,
          }));
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        const c = clinics.get(where.id);
        if (!c) return null;
        const sub = Array.from(subscriptions.values()).find((s) => s.clinicId === c.id) ?? null;
        return { ...c, subscription: sub };
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const row = {
          id: nextUuid(),
          name: data.name as string,
          slug: data.slug as string,
          ownerProfessionalId: data.ownerProfessionalId as string,
          billingMode: (data.billingMode as string) ?? 'workspace_covers_members',
          showColleagueNameOnBusy: Boolean(data.showColleagueNameOnBusy),
          turnaroundMinutes: Number(data.turnaroundMinutes ?? 0),
          isActive: data.isActive !== false,
          createdAt: now,
          updatedAt: now,
        };
        clinics.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = clinics.get(where.id)!;
        Object.assign(row, data, { updatedAt: new Date() });
        return row;
      }),
    },
    clinicRoom: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string; isActive?: boolean } }) => {
        return Array.from(rooms.values()).filter(
          (r) => r.clinicId === where.clinicId && (where.isActive === undefined || r.isActive === where.isActive),
        ).length;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { clinicId?: string; isActive?: boolean; id?: { in: string[] } } }) => {
        return Array.from(rooms.values())
          .filter((r) => {
            if (where.clinicId && r.clinicId !== where.clinicId) return false;
            if (where.isActive !== undefined && r.isActive !== where.isActive) return false;
            if (where.id?.in && !where.id.in.includes(r.id)) return false;
            return true;
          })
          .sort((a, b) => a.sortOrder - b.sortOrder);
      }),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; clinicId: string; isActive?: boolean } }) => {
        return Array.from(rooms.values()).find(
          (r) =>
            r.clinicId === where.clinicId &&
            (where.id === undefined || r.id === where.id) &&
            (where.isActive === undefined || r.isActive === where.isActive),
        ) ?? null;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const row = {
          id: nextUuid(),
          clinicId: data.clinicId as string,
          name: data.name as string,
          colorHex: (data.colorHex as string) ?? '#134a31',
          description: (data.description as string | null) ?? null,
          isActive: data.isActive !== false,
          sortOrder: Number(data.sortOrder ?? 0),
          createdAt: now,
          updatedAt: now,
        };
        rooms.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = rooms.get(where.id)!;
        Object.assign(row, data, { updatedAt: new Date() });
        return row;
      }),
      delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        rooms.delete(where.id);
        return {};
      }),
    },
    clinicMember: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string; status?: string; professionalId?: { not?: string } } }) => {
        return Array.from(members.values()).filter(
          (m) =>
            m.clinicId === where.clinicId &&
            (where.status === undefined || m.status === where.status) &&
            (!where.professionalId?.not || m.professionalId !== where.professionalId.not),
        ).length;
      }),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string; status?: string; clinicId?: string | { not?: string }; clinic?: { isActive?: boolean } } }) => {
        for (const m of members.values()) {
          if (where.id && m.id !== where.id) continue;
          if (where.professionalId && m.professionalId !== where.professionalId) continue;
          if (where.status && m.status !== where.status) continue;
          if (typeof where.clinicId === 'string' && m.clinicId !== where.clinicId) continue;
          if (typeof where.clinicId === 'object' && where.clinicId?.not && m.clinicId === where.clinicId.not) continue;
          const c = clinics.get(m.clinicId);
          if (where.clinic?.isActive !== undefined && (!c || c.isActive !== where.clinic.isActive)) continue;
          return hydrateMember(m);
        }
        return null;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { clinicId_professionalId: { clinicId: string; professionalId: string } } }) => {
        const { clinicId, professionalId } = where.clinicId_professionalId;
        for (const m of members.values()) {
          if (m.clinicId === clinicId && m.professionalId === professionalId) return m;
        }
        return null;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { clinicId?: string; professionalId?: { in?: string[] }; status?: string; clinic?: { isActive?: boolean } } }) => {
        return Array.from(members.values())
          .filter((m) => {
            if (where.clinicId && m.clinicId !== where.clinicId) return false;
            if (where.professionalId?.in && !where.professionalId.in.includes(m.professionalId)) return false;
            if (where.status !== undefined && m.status !== where.status) return false;
            if (where.clinic?.isActive !== undefined) {
              const c = clinics.get(m.clinicId);
              if (!c || c.isActive !== where.clinic.isActive) return false;
            }
            return true;
          })
          .map(hydrateMember);
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextUuid(),
          clinicId: data.clinicId as string,
          professionalId: data.professionalId as string,
          role: (data.role as string) ?? 'psychologist',
          defaultRoomId: (data.defaultRoomId as string | null) ?? null,
          status: (data.status as string) ?? 'active',
          joinedAt: new Date(),
        };
        members.set(row.id, row);
        return row;
      }),
      upsert: vi.fn().mockImplementation(async ({ where, create, update }: { where: { clinicId_professionalId: { clinicId: string; professionalId: string } }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const { clinicId, professionalId } = where.clinicId_professionalId;
        for (const m of members.values()) {
          if (m.clinicId === clinicId && m.professionalId === professionalId) {
            Object.assign(m, update);
            return m;
          }
        }
        const row = {
          id: nextUuid(),
          clinicId: create.clinicId as string,
          professionalId: create.professionalId as string,
          role: (create.role as string) ?? 'psychologist',
          defaultRoomId: (create.defaultRoomId as string | null) ?? null,
          status: (create.status as string) ?? 'active',
          joinedAt: new Date(),
        };
        members.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = members.get(where.id)!;
        Object.assign(row, data);
        return row;
      }),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { clinicId: string; defaultRoomId: string }; data: Record<string, unknown> }) => {
        let count = 0;
        for (const m of members.values()) {
          if (m.clinicId === where.clinicId && m.defaultRoomId === where.defaultRoomId) {
            Object.assign(m, data);
            count += 1;
          }
        }
        return { count };
      }),
    },
    clinicInvite: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string; acceptedAt: null; revokedAt: null; expiresAt: { gt: Date } } }) => {
        return Array.from(invites.values()).filter(
          (i) => i.clinicId === where.clinicId && !i.acceptedAt && !i.revokedAt && i.expiresAt.getTime() > where.expiresAt.gt.getTime(),
        ).length;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string } }) => {
        return Array.from(invites.values()).filter(
          (i) => i.clinicId === where.clinicId && !i.acceptedAt && !i.revokedAt && i.expiresAt.getTime() > Date.now(),
        );
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { tokenHash: string } }) => {
        for (const i of invites.values()) {
          if (i.tokenHash === where.tokenHash) {
            return {
              ...i,
              clinic: clinics.get(i.clinicId) ?? null,
              invitedBy: profs.get(i.invitedById) ?? null,
            };
          }
        }
        return null;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextUuid(),
          clinicId: data.clinicId as string,
          email: data.email as string,
          role: (data.role as string) ?? 'psychologist',
          tokenHash: data.tokenHash as string,
          invitedById: data.invitedById as string,
          expiresAt: data.expiresAt as Date,
          acceptedAt: null,
          revokedAt: null,
          createdAt: new Date(),
        };
        invites.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = invites.get(where.id)!;
        Object.assign(row, data);
        return row;
      }),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; clinicId: string }; data: Record<string, unknown> }) => {
        const row = invites.get(where.id);
        if (!row || row.clinicId !== where.clinicId) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }),
    },
    patient: {
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) => {
        const p = patients.get(where.id);
        return p && p.professionalId === where.professionalId ? p : null;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { professionalId_phone?: { professionalId: string; phone: string } } }) => {
        if (where.professionalId_phone) {
          for (const p of patients.values()) {
            if (p.professionalId === where.professionalId_phone.professionalId && p.phone === where.professionalId_phone.phone) return p;
          }
        }
        return null;
      }),
      upsert: vi.fn().mockImplementation(async ({ where, create }: { where: { professionalId_phone: { professionalId: string; phone: string } }; create: Record<string, unknown> }) => {
        for (const p of patients.values()) {
          if (p.professionalId === where.professionalId_phone.professionalId && p.phone === where.professionalId_phone.phone) return p;
        }
        const row = {
          id: nextUuid(),
          professionalId: create.professionalId as string,
          name: (create.name as string) ?? 'Paciente',
          phone: create.phone as string,
          email: (create.email as string | null) ?? null,
          cpf: null,
          customSessionPriceCents: null,
        };
        patients.set(row.id, row);
        return row;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) => {
        return Array.from(patients.values()).filter((p) => p.professionalId === where.professionalId);
      }),
    },
    availabilityRule: {
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; dayOfWeek?: number } }) => {
        const list = availabilityRules.get(where.professionalId) ?? [];
        return list.filter((r) => r.isActive && (where.dayOfWeek === undefined || r.dayOfWeek === where.dayOfWeek));
      }),
    },
    availabilityOverride: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    agendaItem: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    clinicalEvolution: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    issuedDocument: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    appointment: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { roomId?: string; professionalId?: string } }) => {
        return Array.from(appointments.values()).filter(
          (a) =>
            (where.roomId === undefined || a.roomId === where.roomId) &&
            (where.professionalId === undefined || a.professionalId === where.professionalId),
        ).length;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: {
        where: {
          professionalId?: string | { not?: string };
          clinicId?: string;
          roomId?: { not?: null; in?: string[] };
          modality?: AppointmentModality;
          status?: { in?: AppointmentStatus[] } | AppointmentStatus;
          id?: { notIn?: string[] };
          endsAt?: { gt?: Date; gte?: Date };
          startsAt?: { lt?: Date; lte?: Date; gte?: Date };
        };
      }) => {
        return Array.from(appointments.values())
          .filter((a) => {
            if (typeof where.professionalId === 'string' && a.professionalId !== where.professionalId) return false;
            if (typeof where.professionalId === 'object' && where.professionalId?.not && a.professionalId === where.professionalId.not) return false;
            if (where.clinicId && a.clinicId !== where.clinicId) return false;
            if (where.roomId?.not === null && a.roomId === null) return false;
            if (where.roomId?.in && (!a.roomId || !where.roomId.in.includes(a.roomId))) return false;
            if (where.modality && a.modality !== where.modality) return false;
            if (typeof where.status === 'string' && a.status !== where.status) return false;
            if (typeof where.status === 'object' && where.status?.in && !where.status.in.includes(a.status)) return false;
            if (where.id?.notIn && where.id.notIn.includes(a.id)) return false;
            if (where.endsAt?.gt && !(a.endsAt.getTime() > where.endsAt.gt.getTime())) return false;
            if (where.endsAt?.gte && !(a.endsAt.getTime() >= where.endsAt.gte.getTime())) return false;
            if (where.startsAt?.lt && !(a.startsAt.getTime() < where.startsAt.lt.getTime())) return false;
            if (where.startsAt?.lte && !(a.startsAt.getTime() <= where.startsAt.lte.getTime())) return false;
            if (where.startsAt?.gte && !(a.startsAt.getTime() >= where.startsAt.gte.getTime())) return false;
            return true;
          })
          .map((a) => ({
            ...a,
            patient: patients.get(a.patientId)!,
            room: a.roomId ? (rooms.get(a.roomId) ?? null) : null,
            professional: profs.get(a.professionalId) ?? null,
          }));
      }),
      findFirst: vi.fn().mockImplementation(async ({ where }: {
        where: {
          id?: string | { notIn?: string[] };
          professionalId?: string;
          roomId?: string;
          status?: { in?: AppointmentStatus[] };
          endsAt?: { gt?: Date };
          startsAt?: { lt?: Date };
        };
      }) => {
        for (const a of appointments.values()) {
          if (typeof where.id === 'string' && a.id !== where.id) continue;
          if (typeof where.id === 'object' && where.id?.notIn && where.id.notIn.includes(a.id)) continue;
          if (where.professionalId && a.professionalId !== where.professionalId) continue;
          if (where.roomId && a.roomId !== where.roomId) continue;
          if (where.status?.in && !where.status.in.includes(a.status)) continue;
          if (where.endsAt?.gt && !(a.endsAt.getTime() > where.endsAt.gt.getTime())) continue;
          if (where.startsAt?.lt && !(a.startsAt.getTime() < where.startsAt.lt.getTime())) continue;
          return {
            ...a,
            patient: patients.get(a.patientId)!,
            professional: profs.get(a.professionalId)!,
            room: a.roomId ? (rooms.get(a.roomId) ?? null) : null,
          };
        }
        return null;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const roomId = (data.roomId as string | null) ?? null;
        const status = (data.status as AppointmentStatus) ?? AppointmentStatus.CONFIRMED;
        const startsAt = data.startsAt as Date;
        const endsAt = data.endsAt as Date;
        checkRoomExclusion(roomId, status, startsAt, endsAt);
        const row = {
          id: nextUuid(),
          professionalId: data.professionalId as string,
          patientId: data.patientId as string,
          startsAt,
          endsAt,
          status,
          modality: (data.modality as AppointmentModality) ?? AppointmentModality.ONLINE,
          roomId,
          clinicId: (data.clinicId as string | null) ?? null,
          googleEventId: null,
          meetingUrl: null,
          notes: (data.notes as string | null) ?? null,
          rejectionReason: null,
          recurrenceGroupId: (data.recurrenceGroupId as string | null) ?? null,
          priceCents: (data.priceCents as number | null) ?? null,
          paymentStatus: 'PENDING',
          paymentMethod: null,
          paidAt: null,
          paymentNotes: null,
          sessionTranscript: null,
          lgpdConsentAt: (data.lgpdConsentAt as Date | null) ?? null,
          cancelledAt: null,
          reminderSentAt: null,
        };
        appointments.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = appointments.get(where.id)!;
        const nextRoomId = data.roomId !== undefined ? (data.roomId as string | null) : row.roomId;
        const nextStatus = (data.status as AppointmentStatus) ?? row.status;
        const nextStarts = (data.startsAt as Date) ?? row.startsAt;
        const nextEnds = (data.endsAt as Date) ?? row.endsAt;
        checkRoomExclusion(nextRoomId, nextStatus, nextStarts, nextEnds, row.id);
        Object.assign(row, data);
        return {
          ...row,
          patient: patients.get(row.patientId)!,
          room: row.roomId ? (rooms.get(row.roomId) ?? null) : null,
        };
      }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  };

  function seedSession(prof: FakeProf, rawToken: string) {
    profs.set(prof.id, prof);
    sessions.set(hashSessionToken(rawToken), {
      id: nextUuid(),
      tokenHash: hashSessionToken(rawToken),
      professionalId: prof.id,
      lastSeenAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
    });
  }

  function seedSubscription(professionalId: string, planTier: string, overrides: Record<string, unknown> = {}) {
    const id = nextUuid();
    subscriptions.set(id, {
      id,
      professionalId,
      clinicId: null,
      planTier,
      status: 'active',
      billingSource: 'manual',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: null,
      entitlementOverrides: overrides,
    });
    return id;
  }

  function seedPatient(professionalId: string, name: string, phone: string, cpf = '12345678900') {
    const id = nextUuid();
    patients.set(id, {
      id,
      professionalId,
      name,
      phone,
      email: 'sigilo@paciente.test',
      cpf,
      customSessionPriceCents: 25000,
    });
    return id;
  }

  function seedRule(professionalId: string, dayOfWeek: number, startTime = '08:00', endTime = '20:00') {
    const existing = availabilityRules.get(professionalId) ?? [];
    existing.push({ id: nextUuid(), professionalId, dayOfWeek, startTime, endTime, isActive: true });
    availabilityRules.set(professionalId, existing);
  }

  return {
    prisma: prismaMock as unknown as PrismaClient,
    seedSession,
    seedSubscription,
    seedPatient,
    seedRule,
    invites,
    clinics,
    appointments,
    patients,
    subscriptions,
    auditLogs,
  };
}

describe('Etapa 2: Consultório e Salas Compartilhadas', () => {
  it('solo account gets 403 ENTITLEMENT_REQUIRED and sees zero clinic UI in SSR', async () => {
    const db = createClinicFakeDb();
    const solo = makeProf('00000000-0000-4000-8000-000000000101', 'Solo Psi', 'solo-psi', 'solo@vernapsi.test');
    db.seedSession(solo, 'tok-solo');
    db.seedSubscription(solo.id, 'solo');

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });
    const ssr = await app.inject({
      method: 'GET',
      url: '/painel/configuracoes',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-solo` },
    });
    expect(ssr.statusCode).toBe(200);
    expect(ssr.body).not.toContain('id="cfg-nav-clinic"');
    expect(ssr.body).not.toContain('id="layer-shared-rooms"');
    expect(ssr.body).not.toContain('href="/painel/sala"');
    expect(ssr.body).not.toContain('href="/painel/clinica"');
    expect(ssr.body).not.toContain('id="ovw-workspace-card"');
    expect(ssr.body).not.toContain('id="view-rooms-btn"');
    expect(ssr.body).not.toContain('id="fin-scope-toggle"');

    // shared_room sees dedicated /painel/sala hub + Day-1 onboarding without clinic-only controls
    const sr = makeProf('00000000-0000-4000-8000-000000000102', 'Shared Psi', 'shared-psi', 'shared@vernapsi.test');
    db.seedSession(sr, 'tok-sr');
    db.seedSubscription(sr.id, 'shared_room');
    const srSsr = await app.inject({
      method: 'GET',
      url: '/painel/sala',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-sr` },
    });
    expect(srSsr.statusCode).toBe(200);
    expect(srSsr.body).toContain('href="/painel/sala"');
    expect(srSsr.body).toContain('id="tab-shared-room"');
    expect(srSsr.body).toContain('id="shared-room-hub-root"');
    expect(srSsr.body).toContain('id="ovw-workspace-card"');
    expect(srSsr.body).toContain('id="layer-shared-rooms"');
    expect(srSsr.body).not.toContain('href="/painel/clinica"');
    expect(srSsr.body).not.toContain('id="view-rooms-btn"');
    expect(srSsr.body).not.toContain('id="fin-scope-toggle"');

    // clinic sees dedicated /painel/clinica hub + Salas + Consolidado from Day 1 even before creating clinic
    const cl = makeProf('00000000-0000-4000-8000-000000000103', 'Clinic Psi', 'clinic-psi', 'clinic@vernapsi.test');
    db.seedSession(cl, 'tok-cl');
    db.seedSubscription(cl.id, 'clinic');
    const clSsr = await app.inject({
      method: 'GET',
      url: '/painel/clinica',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-cl` },
    });
    expect(clSsr.statusCode).toBe(200);
    expect(clSsr.body).toContain('href="/painel/clinica"');
    expect(clSsr.body).toContain('id="tab-clinic"');
    expect(clSsr.body).toContain('id="clinic-hub-root"');
    expect(clSsr.body).toContain('id="view-rooms-btn"');
    expect(clSsr.body).toContain('id="fin-scope-toggle"');
    expect(clSsr.body).toContain('id="ovw-workspace-card"');
    expect(clSsr.body).toContain('id="cfg-clinic-shortcut-btn"');
    expect(clSsr.body).not.toContain('href="/painel/sala"');

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/clinic',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-solo` },
      payload: { name: 'Consultório Teste' },
    });
    expect(createRes.statusCode).toBe(403);
    expect(createRes.json().code).toBe('ENTITLEMENT_REQUIRED');
  });

  it('runs full lifecycle: create, invite (SHA-256 hash), accept, inherit workspace entitlements, limits, privacy firewall, conflict 409, public booking, and leave', async () => {
    const db = createClinicFakeDb();
    const profA = makeProf('00000000-0000-4000-8000-000000000201', 'Ana Souza', 'ana-souza', 'ana@vernapsi.test');
    const profB = makeProf('00000000-0000-4000-8000-000000000202', 'Beatriz Lima', 'beatriz-lima', 'bia@vernapsi.test');
    db.seedSession(profA, 'tok-a');
    db.seedSession(profB, 'tok-b');
    db.seedSubscription(profA.id, 'shared_room'); // maxMembers: 2, maxRooms: 1
    db.seedSubscription(profB.id, 'solo'); // solo individually!

    const patientA = db.seedPatient(profA.id, 'Paciente Sigiloso A', '42988881111', '11122233344');
    const patientB = db.seedPatient(profB.id, 'Paciente Privado B', '42988882222', '55566677788');

    // Pick a weekday well in the future (Monday)
    const futureDate = '2027-01-11'; // Monday
    db.seedRule(profB.id, 1, '09:00', '18:00');

    const sendEmailMock = vi.fn().mockResolvedValue({ sent: true, messageId: 'msg-1' });
    const emailProvider: EmailProvider = { name: 'resend', sendEmail: sendEmailMock };

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma, emailProvider });

    // 1. A creates clinic with 1 room ("Sala 1")
    const createdClinicRes = await app.inject({
      method: 'POST',
      url: '/api/clinic',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: { name: 'Espaço Verde', firstRoomName: 'Sala 1' },
    });
    expect(createdClinicRes.statusCode).toBe(201);
    const clinicPayload = createdClinicRes.json();
    expect(clinicPayload.rooms).toHaveLength(1);
    expect(clinicPayload.rooms[0].name).toBe('Sala 1');
    const sala1Id = clinicPayload.rooms[0].id as string;

    // 2. Limit check: maxRooms = 1 -> creating 2nd room returns 403 PLAN_LIMIT_REACHED
    const extraRoomRes = await app.inject({
      method: 'POST',
      url: '/api/clinic/rooms',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: { name: 'Sala 2' },
    });
    expect(extraRoomRes.statusCode).toBe(403);
    expect(extraRoomRes.json().code).toBe('PLAN_LIMIT_REACHED');

    // 3. A invites B -> token stored as SHA-256 hash only
    const inviteRes = await app.inject({
      method: 'POST',
      url: '/api/clinic/invites',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: { email: 'bia@vernapsi.test' },
    });
    expect(inviteRes.statusCode).toBe(201);
    const inviteData = inviteRes.json();
    const rawToken = (inviteData.invitePath as string).split('/').pop()!;
    expect(rawToken.length).toBeGreaterThanOrEqual(24);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    const storedInvite = Array.from(db.invites.values())[0]!;
    expect(storedInvite.tokenHash).toBe(hashInviteToken(rawToken));
    expect(storedInvite.tokenHash).not.toBe(rawToken);

    // 4. Limit check: maxMembers = 2 (A active + 1 pending invite) -> 2nd invite blocked
    const extraInvRes = await app.inject({
      method: 'POST',
      url: '/api/clinic/invites',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: { email: 'terceiro@vernapsi.test' },
    });
    expect(extraInvRes.statusCode).toBe(403);
    expect(extraInvRes.json().code).toBe('PLAN_LIMIT_REACHED');

    // 5. Invite SSR page has no emojis, no inline handlers, noindex
    const invitePageRes = await app.inject({
      method: 'GET',
      url: inviteData.invitePath,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
    });
    expect(invitePageRes.statusCode).toBe(200);
    expect(invitePageRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(invitePageRes.headers['cache-control']).toBe('no-store');
    expect(invitePageRes.body).toContain('Espaço Verde');
    expect(invitePageRes.body).toContain('Sigilo clínico 100% separado');
    expect(invitePageRes.body).not.toMatch(/\son[a-z]+\s*=/i);

    // 6. B accepts invite and inherits canShareRooms via workspace_covers_members
    const acceptRes = await app.inject({
      method: 'POST',
      url: `/api/clinic/invites/${rawToken}/accept`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
      payload: {},
    });
    expect(acceptRes.statusCode).toBe(200);

    const bEntRes = await app.inject({
      method: 'GET',
      url: '/api/panel/entitlements',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
    });
    expect(bEntRes.statusCode).toBe(200);
    expect(bEntRes.json().entitlements.canShareRooms).toBe(true);

    // 7. A books IN_PERSON on Sala 1 14:00-14:50 + ONLINE 16:00-16:50
    const aInPersonRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: {
        patientId: patientA,
        date: futureDate,
        time: '14:00',
        endTime: '14:50',
        durationMinutes: 50,
        modality: 'IN_PERSON',
        priceCents: 30000,
        notes: 'Anotação sigilosa A',
      },
    });
    expect(aInPersonRes.statusCode).toBe(201);
    const apptAId = aInPersonRes.json().appointment.id as string;
    expect(aInPersonRes.json().appointment.roomId).toBe(sala1Id);

    const aOnlineRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: {
        patientId: patientA,
        date: futureDate,
        time: '16:00',
        endTime: '16:50',
        durationMinutes: 50,
        modality: 'ONLINE',
      },
    });
    expect(aOnlineRes.statusCode).toBe(201);
    expect(aOnlineRes.json().appointment.roomId).toBeNull();

    // 8. Conflict test: B tries IN_PERSON 14:30-15:20 -> 409
    const bConflictRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
      payload: {
        patientId: patientB,
        date: futureDate,
        time: '14:30',
        endTime: '15:20',
        durationMinutes: 50,
        modality: 'IN_PERSON',
      },
    });
    expect(bConflictRes.statusCode).toBe(409);
    expect(bConflictRes.json().error).toBe(ROOM_CONFLICT_MESSAGE);

    // 9. Adjacent half-open [): B books IN_PERSON 14:50-15:40 (turnaround=0) -> 201
    const bAdjacentRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
      payload: {
        patientId: patientB,
        date: futureDate,
        time: '14:50',
        endTime: '15:40',
        durationMinutes: 50,
        modality: 'IN_PERSON',
      },
    });
    expect(bAdjacentRes.statusCode).toBe(201);

    // 10. Public booking for B (while B is personally free at 14:00 and Sala 1 is occupied by A):
    // hides 14:00 for IN_PERSON but keeps 14:00 available for ONLINE (inPersonAvailable = false)
    const pubInPerson = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/beatriz-lima/slots?date=${futureDate}&modality=IN_PERSON`,
    });
    expect(pubInPerson.statusCode).toBe(200);
    expect(pubInPerson.json().slots.some((s: { time: string }) => s.time === '14:00')).toBe(false);

    const pubOnline = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/beatriz-lima/slots?date=${futureDate}&modality=ONLINE`,
    });
    expect(pubOnline.statusCode).toBe(200);
    expect(pubOnline.json().slots.some((s: { time: string }) => s.time === '14:00')).toBe(true);

    const pubBoth = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/beatriz-lima/slots?date=${futureDate}`,
    });
    expect(pubBoth.statusCode).toBe(200);
    const slot14 = pubBoth.json().slots.find((s: { time: string }) => s.time === '14:00');
    expect(slot14).toBeDefined();
    expect(slot14.inPersonAvailable).toBe(false);

    // 11. Simultaneous ONLINE at 14:00-14:50 -> 201
    const bOnlineRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
      payload: {
        patientId: patientB,
        date: futureDate,
        time: '14:00',
        endTime: '14:50',
        durationMinutes: 50,
        modality: 'ONLINE',
      },
    });
    expect(bOnlineRes.statusCode).toBe(201);

    // 12. CRITICAL PRIVACY FIREWALL: room-occupancy for B exposes ZERO PII and ZERO online sessions
    const occRes = await app.inject({
      method: 'GET',
      url: `/api/clinic/room-occupancy?start=${futureDate}&end=${futureDate}`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
    });
    expect(occRes.statusCode).toBe(200);
    const occBody = occRes.json();
    expect(occBody.occupancy).toHaveLength(1);
    const item = occBody.occupancy[0];
    expect(Object.keys(item).sort()).toEqual([
      'colleagueLabel',
      'endAt',
      'id',
      'roomColor',
      'roomId',
      'roomName',
      'startAt',
    ]);
    expect(item.colleagueLabel).toBeNull(); // default showColleagueNameOnBusy = false
    const rawOccStr = JSON.stringify(occBody);
    expect(rawOccStr).not.toContain('Paciente Sigiloso A');
    expect(rawOccStr).not.toContain('11122233344');
    expect(rawOccStr).not.toContain('42988881111');
    expect(rawOccStr).not.toContain('30000');
    expect(rawOccStr).not.toContain('Anotação sigilosa A');
    expect(rawOccStr).not.toContain(patientA);

    // Toggle showColleagueNameOnBusy = true -> exposes first name ONLY ("Ana")
    await app.inject({
      method: 'PUT',
      url: '/api/clinic',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: { showColleagueNameOnBusy: true },
    });
    const occNamedRes = await app.inject({
      method: 'GET',
      url: `/api/clinic/room-occupancy?start=${futureDate}&end=${futureDate}`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
    });
    expect(occNamedRes.json().occupancy[0].colleagueLabel).toBe('Ana');

    // 13. A switches appointment from IN_PERSON -> ONLINE -> releases Sala 1 immediately
    // Verify on a clean slot (11:00-11:50) where B has no personal appointment conflict
    const a11Res = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: {
        patientId: patientA,
        date: futureDate,
        time: '11:00',
        endTime: '11:50',
        durationMinutes: 50,
        modality: 'IN_PERSON',
      },
    });
    expect(a11Res.statusCode).toBe(201);
    const apptA11Id = a11Res.json().appointment.id as string;
    expect(a11Res.json().appointment.roomId).toBe(sala1Id);

    const b11ConflictRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
      payload: {
        patientId: patientB,
        date: futureDate,
        time: '11:00',
        endTime: '11:50',
        durationMinutes: 50,
        modality: 'IN_PERSON',
      },
    });
    expect(b11ConflictRes.statusCode).toBe(409);
    expect(b11ConflictRes.json().error).toBe(ROOM_CONFLICT_MESSAGE);

    const switchRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptA11Id}/reschedule`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: {
        date: futureDate,
        time: '11:00',
        endTime: '11:50',
        modality: 'ONLINE',
      },
    });
    expect(switchRes.statusCode).toBe(200);
    expect(switchRes.json().appointment.roomId).toBeNull();

    // Now B books IN_PERSON 11:00-11:50 on Sala 1 -> 201!
    const bRetryRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
      payload: {
        patientId: patientB,
        date: futureDate,
        time: '11:00',
        endTime: '11:50',
        durationMinutes: 50,
        modality: 'IN_PERSON',
      },
    });
    expect(bRetryRes.statusCode).toBe(201);
    expect(bRetryRes.json().appointment.roomId).toBe(sala1Id);

    // Also verify switching A's 14:00 appointment to ONLINE clears its roomId
    const switch14Res = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptAId}/reschedule`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-a` },
      payload: {
        date: futureDate,
        time: '14:00',
        endTime: '14:50',
        modality: 'ONLINE',
      },
    });
    expect(switch14Res.statusCode).toBe(200);
    expect(switch14Res.json().appointment.roomId).toBeNull();

    // 14. B leaves clinic -> reverts immediately to individual 'solo' subscription keeping patients intact
    const leaveRes = await app.inject({
      method: 'POST',
      url: '/api/clinic/leave',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
      payload: {},
    });
    expect(leaveRes.statusCode).toBe(200);

    const bAfterLeaveEnt = await app.inject({
      method: 'GET',
      url: '/api/panel/entitlements',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-b` },
    });
    expect(bAfterLeaveEnt.json().entitlements.canShareRooms).toBe(false);
    expect(db.patients.has(patientB)).toBe(true);
  });

  it('sincroniza downgrade no /admin (clinic -> shared_room -> solo) preservando histórico da clínica', async () => {
    const db = createClinicFakeDb();
    const admin = makeProf('00000000-0000-4000-8000-000000000201', 'Admin Plataforma', 'adm-plat', 'admin@vernapsi.test');
    admin.role = 'admin';
    const owner = makeProf('00000000-0000-4000-8000-000000000202', 'Dra. Helena', 'dra-helena', 'helena@vernapsi.test');
    db.seedSession(admin, 'tok-admin');
    db.seedSession(owner, 'tok-owner');
    const ownerSubId = db.seedSubscription(owner.id, 'clinic');

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });

    // Owner creates clinic while on 'clinic' plan -> moves clinic sub to clinicId, creates solo sub for professionalId
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/clinic',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
      payload: { name: 'Clínica Aurora', firstRoomName: 'Sala Norte' },
    });
    expect(createRes.statusCode).toBe(201);
    const clinicId = createRes.json().clinic.id as string;

    // Verify SSR in 'clinic' mode
    const clinicPanel = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
    });
    expect(clinicPanel.statusCode).toBe(200);
    expect(clinicPanel.body).toContain('href="/painel/clinica"');
    expect(clinicPanel.body).toContain('id="sb-workspace-switcher"');
    expect(clinicPanel.body).toContain('Clínica Aurora');
    expect(clinicPanel.body).toContain('Ocupação das salas');
    expect(clinicPanel.body).not.toContain('id="sb-context-pill"');
    expect(clinicPanel.body).toContain('id="view-rooms-btn"');
    expect(clinicPanel.body).toContain('id="fin-scope-toggle"');

    // Admin accounts view MUST show effective 'clinic' plan + workspace name (never dummy 'solo')
    const acctsBefore = await app.inject({
      method: 'GET',
      url: '/api/admin/accounts',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-admin` },
    });
    expect(acctsBefore.statusCode).toBe(200);
    const ownerAcctBefore = acctsBefore.json().accounts.find((a: { id: string }) => a.id === owner.id);
    expect(ownerAcctBefore.subscription.planTier).toBe('clinic');
    expect(ownerAcctBefore.workspace.clinicName).toBe('Clínica Aurora');

    // Admin downgrades owner's professional subscription to 'shared_room'
    const ownerIndividualSub = Array.from(db.subscriptions.values()).find((s) => s.professionalId === owner.id)!;
    const downgradeToSr = await app.inject({
      method: 'PUT',
      url: `/api/admin/subscriptions/${ownerIndividualSub.id}`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-admin`, 'content-type': 'application/json' },
      payload: { planTier: 'shared_room', status: 'active', reason: 'Downgrade para sala compartilhada' },
    });
    expect(downgradeToSr.statusCode).toBe(200);

    // Both professional and clinic subscriptions are now 'shared_room'
    const clinicSubAfterSr = db.subscriptions.get(ownerSubId)!;
    expect(clinicSubAfterSr.planTier).toBe('shared_room');
    expect(ownerIndividualSub.planTier).toBe('shared_room');

    // GET /painel immediately shows Workspace Switcher for 'Clínica Aurora' (shared_room mode)
    const srPanel = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
    });
    expect(srPanel.statusCode).toBe(200);
    expect(srPanel.body).toContain('href="/painel/sala"');
    expect(srPanel.body).toContain('id="sb-workspace-switcher"');
    expect(srPanel.body).toContain('Clínica Aurora');
    expect(srPanel.body).toContain('Sala compartilhada');
    expect(srPanel.body).not.toContain('id="sb-context-pill"');
    expect(srPanel.body).not.toContain('href="/painel/clinica"');
    expect(srPanel.body).not.toContain('id="view-rooms-btn"');
    expect(srPanel.body).not.toContain('id="fin-scope-toggle"');

    // Direct access to /painel/clinica redirects to /painel/sala
    const clinicRedirect = await app.inject({
      method: 'GET',
      url: '/painel/clinica',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
    });
    expect(clinicRedirect.statusCode).toBe(302);
    expect(clinicRedirect.headers.location).toBe('/painel/sala');

    // Admin downgrades to 'solo' (editing clinic subscription directly to test Case B bidirectional sync!)
    const downgradeToSolo = await app.inject({
      method: 'PUT',
      url: `/api/admin/subscriptions/${clinicSubAfterSr.id}`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-admin`, 'content-type': 'application/json' },
      payload: { planTier: 'solo', status: 'active', reason: 'Downgrade para plano autônomo' },
    });
    expect(downgradeToSolo.statusCode).toBe(200);
    expect(db.subscriptions.get(ownerSubId)!.planTier).toBe('solo');
    expect(ownerIndividualSub.planTier).toBe('solo');

    // GET /painel immediately renders clean solo mode with zero workspace/clinic UI
    const soloPanel = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
    });
    expect(soloPanel.statusCode).toBe(200);
    expect(soloPanel.body).not.toContain('href="/painel/sala"');
    expect(soloPanel.body).not.toContain('href="/painel/clinica"');
    expect(soloPanel.body).not.toContain('id="sb-context-pill"');
    expect(soloPanel.body).not.toContain('id="sb-workspace-switcher"');
    expect(soloPanel.body).not.toContain('id="ovw-workspace-card"');
    expect(soloPanel.body).not.toContain('id="layer-shared-rooms"');
    expect(soloPanel.body).not.toContain('id="view-rooms-btn"');
    expect(soloPanel.body).not.toContain('id="fin-scope-toggle"');

    // Direct access to /painel/clinica and /painel/sala redirects to /painel
    const soloClinicaRedir = await app.inject({
      method: 'GET',
      url: '/painel/clinica',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
    });
    const soloSalaRedir = await app.inject({
      method: 'GET',
      url: '/painel/sala',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
    });
    expect(soloClinicaRedir.statusCode).toBe(302);
    expect(soloClinicaRedir.headers.location).toBe('/painel');
    expect(soloSalaRedir.statusCode).toBe(302);
    expect(soloSalaRedir.headers.location).toBe('/painel');

    // Historical clinic records remain preserved in DB
    expect(db.clinics.has(clinicId)).toBe(true);
    expect(db.auditLogs.length).toBeGreaterThanOrEqual(4);

    // /api/admin/accounts reflects effective 'solo'
    const acctsAfter = await app.inject({
      method: 'GET',
      url: '/api/admin/accounts',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-admin` },
    });
    const ownerAcctAfter = acctsAfter.json().accounts.find((a: { id: string }) => a.id === owner.id);
    expect(ownerAcctAfter.subscription.planTier).toBe('solo');

    await app.close();
  });
});
