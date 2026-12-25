import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv } from '../src/config/env';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../src/modules/auth/auth.service';
import { ROOM_CONFLICT_MESSAGE } from '../src/modules/clinic/clinic.service';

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

function makeProf(id: string, name: string, slug: string, email: string) {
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
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Rua Clínica, 100',
    defaultSessionPriceCents: 20000,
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

function createRbacFakeDb() {
  const profs = new Map<string, ReturnType<typeof makeProf>>();
  const sessions = new Map<string, { id: string; tokenHash: string; professionalId: string; lastSeenAt: Date; expiresAt: Date; revokedAt: Date | null }>();
  const subscriptions = new Map<string, { id: string; professionalId: string | null; clinicId: string | null; planTier: string; status: string; billingSource: string; currentPeriodEnd: Date | null; graceUntil: Date | null; manualLockUntil: Date | null; entitlementOverrides: Record<string, unknown> }>();
  const clinics = new Map<string, { id: string; name: string; slug: string; ownerProfessionalId: string; billingMode: string; showColleagueNameOnBusy: boolean; turnaroundMinutes: number; isActive: boolean; createdAt: Date; updatedAt: Date }>();
  const rooms = new Map<string, { id: string; clinicId: string; name: string; colorHex: string; description: string | null; isActive: boolean; sortOrder: number; createdAt: Date; updatedAt: Date }>();
  const members = new Map<string, { id: string; clinicId: string; professionalId: string; role: string; canManageFinance: boolean; canManageAllAgendas: boolean; defaultRoomId: string | null; status: string; joinedAt: Date }>();
  const invites = new Map<string, { id: string; clinicId: string; email: string; role: string; canManageFinance: boolean; canManageAllAgendas: boolean; tokenHash: string; invitedById: string; expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null; createdAt: Date }>();
  const auditLogs: Array<{ id: string; clinicId: string; actorUserId: string | null; targetProfessionalId: string | null; entityType: string; entityId: string; action: string; metadataJson: Record<string, unknown>; createdAt: Date }> = [];
  const patients = new Map<string, { id: string; professionalId: string; name: string; phone: string; email: string | null; cpf: string | null; status: string; notes: string | null; anamnesisNotes: string | null; clinicalHistory: string | null; customSessionPriceCents: number | null; waitingList: boolean }>();
  const appointments = new Map<string, { id: string; professionalId: string; patientId: string; startsAt: Date; endsAt: Date; status: AppointmentStatus; modality: AppointmentModality; roomId: string | null; clinicId: string | null; googleEventId: string | null; meetingUrl: string | null; notes: string | null; rejectionReason: string | null; recurrenceGroupId: string | null; priceCents: number | null; paymentStatus: string; paymentMethod: string | null; paidAt: Date | null; paymentNotes: string | null; sessionTranscript: string | null; lgpdConsentAt: Date | null; cancelledAt: Date | null; reminderSentAt: Date | null }>();
  const evolutions = new Map<string, { id: string; professionalId: string; patientId: string; sessionDate: Date; title: string | null; content: string; createdAt: Date; updatedAt: Date }>();
  const documents = new Map<string, { id: string; professionalId: string; patientId: string; title: string; category: string; content: string; issuedAt: Date }>();

  let seq = 0;
  const uuid = () => {
    seq += 1;
    return `00000000-0000-4000-9000-${String(seq).padStart(12, '0')}`;
  };

  function checkRoomExclusion(roomId: string | null, status: AppointmentStatus, startsAt: Date, endsAt: Date, ignoreId?: string) {
    if (!roomId || !['PENDING', 'CONFIRMED', 'COMPLETED'].includes(status)) return;
    for (const a of appointments.values()) {
      if (a.id === ignoreId || a.roomId !== roomId || !['PENDING', 'CONFIRMED', 'COMPLETED'].includes(a.status)) continue;
      if (startsAt.getTime() < a.endsAt.getTime() && endsAt.getTime() > a.startsAt.getTime()) {
        const err = new Error('exclusion constraint appointments_room_time_excl');
        (err as { code?: string }).code = '23P01';
        throw err;
      }
    }
  }

  function hydrateMember(m: typeof members extends Map<string, infer V> ? V : never) {
    const clinic = clinics.get(m.clinicId)!;
    const sub = Array.from(subscriptions.values()).find((s) => s.clinicId === clinic.id) ?? null;
    return { ...m, clinic: { ...clinic, subscription: sub }, professional: profs.get(m.professionalId) ?? null };
  }

  const prisma = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma),
    session: {
      create: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { tokenHash: string } }) => {
        const s = sessions.get(where.tokenHash);
        if (!s || s.revokedAt || s.expiresAt.getTime() <= Date.now()) return null;
        return { ...s, professional: profs.get(s.professionalId) ?? null };
      }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    professional: {
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => (where.id ? (profs.get(where.id) ?? null) : null)),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => (where.id ? (profs.get(where.id) ?? null) : null)),
    },
    subscription: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { professionalId?: string; clinicId?: string } }) => {
        for (const s of subscriptions.values()) {
          if (where.professionalId && s.professionalId === where.professionalId) return s;
          if (where.clinicId && s.clinicId === where.clinicId) return s;
        }
        return null;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: uuid(), professionalId: (data.professionalId as string | null) ?? null, clinicId: (data.clinicId as string | null) ?? null, planTier: (data.planTier as string) ?? 'solo', status: (data.status as string) ?? 'active', billingSource: (data.billingSource as string) ?? 'manual', currentPeriodEnd: null, graceUntil: null, manualLockUntil: null, entitlementOverrides: (data.entitlementOverrides as Record<string, unknown>) ?? {} };
        subscriptions.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = subscriptions.get(where.id)!;
        Object.assign(row, data);
        return row;
      }),
    },
    subscriptionAuditLog: { create: vi.fn().mockResolvedValue({}) },
    clinicAuditLog: {
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: uuid(), clinicId: data.clinicId as string, actorUserId: (data.actorUserId as string | null) ?? null, targetProfessionalId: (data.targetProfessionalId as string | null) ?? null, entityType: data.entityType as string, entityId: data.entityId as string, action: data.action as string, metadataJson: (data.metadataJson as Record<string, unknown>) ?? {}, createdAt: new Date() };
        auditLogs.unshift(row);
        return row;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string } }) =>
        auditLogs.filter((l) => l.clinicId === where.clinicId).map((l) => ({
          ...l,
          actor: l.actorUserId ? (profs.get(l.actorUserId) ?? null) : null,
          targetProfessional: l.targetProfessionalId ? (profs.get(l.targetProfessionalId) ?? null) : null,
        })),
      ),
    },
    clinic: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        const c = clinics.get(where.id);
        if (!c) return null;
        const sub = Array.from(subscriptions.values()).find((s) => s.clinicId === c.id) ?? null;
        return { ...c, subscription: sub };
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const row = { id: uuid(), name: data.name as string, slug: data.slug as string, ownerProfessionalId: data.ownerProfessionalId as string, billingMode: 'workspace_covers_members', showColleagueNameOnBusy: false, turnaroundMinutes: 0, isActive: true, createdAt: now, updatedAt: now };
        clinics.set(row.id, row);
        return row;
      }),
    },
    clinicRoom: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string; isActive?: boolean } }) =>
        Array.from(rooms.values()).filter((r) => r.clinicId === where.clinicId && (where.isActive === undefined || r.isActive === where.isActive)).length,
      ),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { clinicId?: string; isActive?: boolean; id?: { in: string[] } } }) =>
        Array.from(rooms.values()).filter((r) => (!where.clinicId || r.clinicId === where.clinicId) && (where.isActive === undefined || r.isActive === where.isActive) && (!where.id?.in || where.id.in.includes(r.id))).sort((a, b) => a.sortOrder - b.sortOrder),
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; clinicId: string; isActive?: boolean } }) =>
        Array.from(rooms.values()).find((r) => r.clinicId === where.clinicId && (!where.id || r.id === where.id) && (where.isActive === undefined || r.isActive === where.isActive)) ?? null,
      ),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const row = { id: uuid(), clinicId: data.clinicId as string, name: data.name as string, colorHex: (data.colorHex as string) ?? '#134a31', description: null, isActive: true, sortOrder: Number(data.sortOrder ?? 0), createdAt: now, updatedAt: now };
        rooms.set(row.id, row);
        return row;
      }),
    },
    clinicMember: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string; status?: string; role?: string | { not?: string } } }) =>
        Array.from(members.values()).filter((m) => {
          if (m.clinicId !== where.clinicId) return false;
          if (where.status && m.status !== where.status) return false;
          if (typeof where.role === 'string' && m.role !== where.role) return false;
          if (typeof where.role === 'object' && where.role?.not && m.role === where.role.not) return false;
          return true;
        }).length,
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; clinicId?: string; professionalId?: string; status?: string; clinic?: { isActive?: boolean } } }) => {
        for (const m of members.values()) {
          if (where.id && m.id !== where.id) continue;
          if (where.clinicId && m.clinicId !== where.clinicId) continue;
          if (where.professionalId && m.professionalId !== where.professionalId) continue;
          if (where.status && m.status !== where.status) continue;
          const c = clinics.get(m.clinicId);
          if (where.clinic?.isActive !== undefined && (!c || c.isActive !== where.clinic.isActive)) continue;
          return hydrateMember(m);
        }
        return null;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string; status?: string; role?: { in?: string[] } } }) =>
        Array.from(members.values()).filter((m) => m.clinicId === where.clinicId && (!where.status || m.status === where.status) && (!where.role?.in || where.role.in.includes(m.role))).map(hydrateMember),
      ),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = members.get(where.id)!;
        Object.assign(row, data);
        return row;
      }),
    },
    clinicInvite: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { clinicId: string; role?: string | { not?: string }; acceptedAt: null; revokedAt: null; expiresAt: { gt: Date } } }) =>
        Array.from(invites.values()).filter((i) => {
          if (i.clinicId !== where.clinicId || i.acceptedAt || i.revokedAt || i.expiresAt.getTime() <= where.expiresAt.gt.getTime()) return false;
          if (typeof where.role === 'string' && i.role !== where.role) return false;
          if (typeof where.role === 'object' && where.role?.not && i.role === where.role.not) return false;
          return true;
        }).length,
      ),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: uuid(), clinicId: data.clinicId as string, email: data.email as string, role: (data.role as string) ?? 'psychologist', canManageFinance: Boolean(data.canManageFinance), canManageAllAgendas: Boolean(data.canManageAllAgendas), tokenHash: data.tokenHash as string, invitedById: data.invitedById as string, expiresAt: data.expiresAt as Date, acceptedAt: null, revokedAt: null, createdAt: new Date() };
        invites.set(row.id, row);
        return row;
      }),
    },
    patient: {
      count: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) =>
        Array.from(patients.values()).filter((p) => p.professionalId === where.professionalId).length,
      ),
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) =>
        Array.from(patients.values()).filter((p) => p.professionalId === where.professionalId).map((p) => ({ ...p, appointments: [] })),
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) => {
        const p = patients.get(where.id);
        return p && p.professionalId === where.professionalId ? p : null;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId_phone?: { professionalId: string; phone: string } } }) => {
        if (where.id) return patients.get(where.id) ?? null;
        if (where.professionalId_phone) {
          for (const p of patients.values()) {
            if (p.professionalId === where.professionalId_phone.professionalId && p.phone === where.professionalId_phone.phone) return p;
          }
        }
        return null;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: uuid(), professionalId: data.professionalId as string, name: (data.name as string) ?? 'Paciente', phone: (data.phone as string) ?? '', email: (data.email as string | null) ?? null, cpf: null, status: 'ACTIVE', notes: null, anamnesisNotes: null, clinicalHistory: null, customSessionPriceCents: null, waitingList: false };
        patients.set(row.id, row);
        return row;
      }),
    },
    appointment: {
      findMany: vi.fn().mockImplementation(async ({ where }: { where: { id?: { notIn?: string[] }; professionalId?: string | { in?: string[] }; clinicId?: string; roomId?: { not?: null }; modality?: AppointmentModality; status?: { in?: AppointmentStatus[]; not?: AppointmentStatus } | AppointmentStatus } }) =>
        Array.from(appointments.values()).filter((a) => {
          if (where.id?.notIn && where.id.notIn.includes(a.id)) return false;
          if (typeof where.professionalId === 'string' && a.professionalId !== where.professionalId) return false;
          if (typeof where.professionalId === 'object' && where.professionalId?.in && !where.professionalId.in.includes(a.professionalId)) return false;
          if (where.clinicId && a.clinicId !== where.clinicId) return false;
          if (where.roomId?.not === null && a.roomId === null) return false;
          if (where.modality && a.modality !== where.modality) return false;
          if (typeof where.status === 'string' && a.status !== where.status) return false;
          if (typeof where.status === 'object' && where.status?.in && !where.status.in.includes(a.status)) return false;
          if (typeof where.status === 'object' && where.status?.not && a.status === where.status.not) return false;
          return true;
        }).map((a) => ({ ...a, patient: patients.get(a.patientId)!, room: a.roomId ? (rooms.get(a.roomId) ?? null) : null, professional: profs.get(a.professionalId) ?? null })),
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string | { notIn?: string[] }; professionalId?: string; roomId?: string; status?: { in?: AppointmentStatus[] }; endsAt?: { gt?: Date }; startsAt?: { lt?: Date } } }) => {
        for (const a of appointments.values()) {
          if (typeof where.id === 'string' && a.id !== where.id) continue;
          if (typeof where.id === 'object' && where.id?.notIn && where.id.notIn.includes(a.id)) continue;
          if (where.professionalId && a.professionalId !== where.professionalId) continue;
          if (where.roomId && a.roomId !== where.roomId) continue;
          if (where.status?.in && !where.status.in.includes(a.status)) continue;
          if (where.endsAt?.gt && !(a.endsAt.getTime() > where.endsAt.gt.getTime())) continue;
          if (where.startsAt?.lt && !(a.startsAt.getTime() < where.startsAt.lt.getTime())) continue;
          return { ...a, patient: patients.get(a.patientId)!, professional: profs.get(a.professionalId)!, room: a.roomId ? (rooms.get(a.roomId) ?? null) : null };
        }
        return null;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => appointments.get(where.id) ?? null),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const roomId = (data.roomId as string | null) ?? null;
        const status = (data.status as AppointmentStatus) ?? AppointmentStatus.CONFIRMED;
        const startsAt = data.startsAt as Date;
        const endsAt = data.endsAt as Date;
        checkRoomExclusion(roomId, status, startsAt, endsAt);
        const row = { id: uuid(), professionalId: data.professionalId as string, patientId: data.patientId as string, startsAt, endsAt, status, modality: (data.modality as AppointmentModality) ?? AppointmentModality.ONLINE, roomId, clinicId: (data.clinicId as string | null) ?? null, googleEventId: null, meetingUrl: null, notes: (data.notes as string | null) ?? null, rejectionReason: null, recurrenceGroupId: null, priceCents: (data.priceCents as number | null) ?? null, paymentStatus: 'PENDING', paymentMethod: null, paidAt: null, paymentNotes: null, sessionTranscript: null, lgpdConsentAt: null, cancelledAt: null, reminderSentAt: null };
        appointments.set(row.id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = appointments.get(where.id)!;
        const nextRoomId = data.roomId !== undefined ? (data.roomId as string | null) : row.roomId;
        const nextStarts = (data.startsAt as Date) ?? row.startsAt;
        const nextEnds = (data.endsAt as Date) ?? row.endsAt;
        checkRoomExclusion(nextRoomId, row.status, nextStarts, nextEnds, row.id);
        Object.assign(row, data);
        return { ...row, patient: patients.get(row.patientId)!, room: row.roomId ? (rooms.get(row.roomId) ?? null) : null };
      }),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = appointments.get(where.id);
        if (!row) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }),
    },
    clinicalEvolution: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => evolutions.get(where.id) ?? null),
      findMany: vi.fn().mockResolvedValue([]),
    },
    issuedDocument: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => documents.get(where.id) ?? null),
      findMany: vi.fn().mockResolvedValue([]),
    },
    availabilityRule: { findMany: vi.fn().mockResolvedValue([]) },
    availabilityOverride: { findMany: vi.fn().mockResolvedValue([]) },
    agendaItem: { findMany: vi.fn().mockResolvedValue([]) },
    patientPackage: { findMany: vi.fn().mockResolvedValue([]) },
    professionalLetterheadAsset: { findUnique: vi.fn().mockResolvedValue(null) },
  };

  function seedSession(prof: ReturnType<typeof makeProf>, rawToken: string) {
    profs.set(prof.id, prof);
    sessions.set(hashSessionToken(rawToken), { id: uuid(), tokenHash: hashSessionToken(rawToken), professionalId: prof.id, lastSeenAt: new Date(), expiresAt: new Date(Date.now() + 86_400_000), revokedAt: null });
  }

  function seedClinic(ownerId: string, name: string, planTier: string, overrides: Record<string, unknown> = {}) {
    const now = new Date();
    const clinicId = uuid();
    clinics.set(clinicId, { id: clinicId, name, slug: `${name.toLowerCase().replace(/\W+/g, '-')}-${uuid().slice(-4)}`, ownerProfessionalId: ownerId, billingMode: 'workspace_covers_members', showColleagueNameOnBusy: false, turnaroundMinutes: 0, isActive: true, createdAt: now, updatedAt: now });
    subscriptions.set(uuid(), { id: uuid(), professionalId: null, clinicId, planTier, status: 'active', billingSource: 'manual', currentPeriodEnd: null, graceUntil: null, manualLockUntil: null, entitlementOverrides: overrides });
    const room1 = uuid();
    rooms.set(room1, { id: room1, clinicId, name: 'Sala 1', colorHex: '#134a31', description: null, isActive: true, sortOrder: 0, createdAt: now, updatedAt: now });
    members.set(uuid(), { id: uuid(), clinicId, professionalId: ownerId, role: 'owner', canManageFinance: true, canManageAllAgendas: true, defaultRoomId: room1, status: 'active', joinedAt: now });
    return { clinicId, room1 };
  }

  function addRoom(clinicId: string, name: string, sortOrder = 1) {
    const now = new Date();
    const id = uuid();
    rooms.set(id, { id, clinicId, name, colorHex: '#1f6f5b', description: null, isActive: true, sortOrder, createdAt: now, updatedAt: now });
    return id;
  }

  function addMember(clinicId: string, professionalId: string, role: string, flags: { canManageFinance?: boolean; canManageAllAgendas?: boolean } = {}) {
    const id = uuid();
    members.set(id, { id, clinicId, professionalId, role, canManageFinance: Boolean(flags.canManageFinance), canManageAllAgendas: Boolean(flags.canManageAllAgendas), defaultRoomId: null, status: 'active', joinedAt: new Date() });
    return id;
  }

  function seedPatient(professionalId: string, name: string, phone: string) {
    const id = uuid();
    patients.set(id, { id, professionalId, name, phone, email: 'p@test.com', cpf: null, status: 'ACTIVE', notes: 'SIGILO CLINICO', anamnesisNotes: 'ANAMNESE SECRETA', clinicalHistory: 'HISTORIA SECRETA', customSessionPriceCents: 20000, waitingList: false });
    return id;
  }

  function seedEvolution(professionalId: string, patientId: string) {
    const id = uuid();
    evolutions.set(id, { id, professionalId, patientId, sessionDate: new Date(), title: 'Evolução secreta', content: 'Texto confidencial', createdAt: new Date(), updatedAt: new Date() });
    return id;
  }

  function seedDocument(professionalId: string, patientId: string) {
    const id = uuid();
    documents.set(id, { id, professionalId, patientId, title: 'Laudo CFP', category: 'LAUDO', content: 'Conteúdo restrito', issuedAt: new Date() });
    return id;
  }

  return { prisma: prisma as unknown as PrismaClient, seedSession, seedClinic, addRoom, addMember, seedPatient, seedEvolution, seedDocument, auditLogs, members, appointments };
}

describe('Etapa 3: Gestor, Recepção, Firewall Clínico, Auditoria e Visão Por Sala', () => {
  it('blocks shared_room from inviting receptionist, using room-view, or reading audit-logs (403 ENTITLEMENT_REQUIRED)', async () => {
    const db = createRbacFakeDb();
    const owner = makeProf('00000000-0000-4000-9000-000000001001', 'Owner Shared', 'owner-shared', 'owner-s@test.com');
    db.seedSession(owner, 'tok-shared');
    db.seedClinic(owner.id, 'Espaço Shared', 'shared_room');

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });

    const invRes = await app.inject({
      method: 'POST',
      url: '/api/clinic/invites',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-shared` },
      payload: { email: 'rec@test.com', role: 'receptionist' },
    });
    expect(invRes.statusCode).toBe(403);
    expect(invRes.json().code).toBe('ENTITLEMENT_REQUIRED');

    const roomViewRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/room-view?date=2027-01-11',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-shared` },
    });
    expect(roomViewRes.statusCode).toBe(403);
    expect(roomViewRes.json().code).toBe('ENTITLEMENT_REQUIRED');

    const auditRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/audit-logs',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-shared` },
    });
    expect(auditRes.statusCode).toBe(403);
    expect(auditRes.json().code).toBe('ENTITLEMENT_REQUIRED');

    const ssr = await app.inject({
      method: 'GET',
      url: '/painel/agenda',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-shared` },
    });
    expect(ssr.statusCode).toBe(200);
    expect(ssr.body).not.toContain('id="view-rooms-btn"');
  });

  it('enforces hard Clinical Firewall (403), receptionist delegation, room drag move, finance flag, cross-clinic isolation, and SSR role UI', async () => {
    const db = createRbacFakeDb();
    const owner = makeProf('00000000-0000-4000-9000-000000002001', 'Owner Clínica', 'owner-c1', 'owner@c1.com');
    const psyA = makeProf('00000000-0000-4000-9000-000000002002', 'Psicóloga Ana', 'psy-a', 'ana@c1.com');
    const rec = makeProf('00000000-0000-4000-9000-000000002003', 'Recepção Bia', 'rec-bia', 'bia@c1.com');
    const otherClinicOwner = makeProf('00000000-0000-4000-9000-000000002099', 'Owner Clínica 2', 'owner-c2', 'owner@c2.com');

    db.seedSession(owner, 'tok-owner');
    db.seedSession(psyA, 'tok-psya');
    db.seedSession(rec, 'tok-rec');
    db.seedSession(otherClinicOwner, 'tok-c2');

    const { clinicId: c1, room1 } = db.seedClinic(owner.id, 'Clínica Um', 'clinic');
    const room2 = db.addRoom(c1, 'Sala 2');
    db.addMember(c1, psyA.id, 'psychologist');
    const recMemberId = db.addMember(c1, rec.id, 'receptionist', { canManageFinance: false, canManageAllAgendas: true });

    db.seedClinic(otherClinicOwner.id, 'Clínica Dois', 'clinic');

    const patientA = db.seedPatient(psyA.id, 'Paciente Ana', '42988881111');
    const evoA = db.seedEvolution(psyA.id, patientA);
    const docA = db.seedDocument(psyA.id, patientA);

    const app = await buildApp({ env: makeEnv(), prisma: db.prisma });

    // SSR: receptionist sees Dia da Clínica, Ocupação das salas & Salas, NO clinical tabs/nav items
    const recSsr = await app.inject({
      method: 'GET',
      url: '/painel/agenda',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec` },
    });
    expect(recSsr.statusCode).toBe(200);
    expect(recSsr.body).toContain('Dia da Clínica');
    expect(recSsr.body).toContain('Ocupação das salas');
    expect(recSsr.body).toContain('id="ovw-reception-board"');
    expect(recSsr.body).toContain('id="view-rooms-btn"');
    expect(recSsr.body).not.toContain('id="pf-nav-records"');
    expect(recSsr.body).not.toContain('id="pf-nav-anamnesis"');
    expect(recSsr.body).not.toContain('id="pf-nav-documents"');
    expect(recSsr.body).not.toContain('href="/painel/horarios"');
    expect(recSsr.body).not.toContain('href="/painel/financeiro"');
    expect(recSsr.body).not.toContain('id="cfg-nav-letterhead"');
    expect(recSsr.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Receptionist is locked to clinic mode and cannot switch to personal
    const recSwitchRes = await app.inject({
      method: 'POST',
      url: '/api/panel/workspace-context',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec`, 'content-type': 'application/json' },
      payload: { mode: 'personal' },
    });
    expect(recSwitchRes.statusCode).toBe(403);
    expect(recSwitchRes.json().code).toBe('RECEPTIONIST_CLINIC_ONLY');

    // HARD CLINICAL FIREWALL: receptionist AND owner get 403 CLINICAL_FIREWALL on PsyA's clinical resources
    for (const tok of ['tok-rec', 'tok-owner']) {
      const checks = [
        app.inject({ method: 'GET', url: `/api/panel/patients/${patientA}/evolutions`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` } }),
        app.inject({ method: 'PATCH', url: `/api/panel/patients/${patientA}/anamnesis`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` }, payload: { anamnesisNotes: 'hack' } }),
        app.inject({ method: 'PATCH', url: `/api/panel/evolutions/${evoA}`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` }, payload: { content: 'hack' } }),
        app.inject({ method: 'GET', url: `/api/panel/patients/${patientA}/documents`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` } }),
        app.inject({ method: 'DELETE', url: `/api/panel/documents/${docA}`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` } }),
        app.inject({ method: 'GET', url: `/api/panel/patients/${patientA}/export`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` } }),
        app.inject({ method: 'POST', url: `/api/panel/patients/${patientA}/intake-link`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` } }),
        app.inject({ method: 'GET', url: `/api/letterhead/assets/signature?professionalId=${psyA.id}`, headers: { cookie: `${SESSION_COOKIE_NAME}=${tok}` } }),
      ];
      const results = await Promise.all(checks);
      for (const r of results) {
        expect(r.statusCode).toBe(403);
        expect(r.json().code).toBe('CLINICAL_FIREWALL');
      }
    }

    // Receptionist blocked from clinical templates too
    const tplRes = await app.inject({
      method: 'GET',
      url: '/api/panel/evolution-templates',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec` },
    });
    expect(tplRes.statusCode).toBe(403);
    expect(tplRes.json().code).toBe('CLINICAL_FIREWALL');

    // Receptionist blocked from Finance when canManageFinance = false
    const finBlocked = await app.inject({
      method: 'GET',
      url: '/api/panel/finance',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec`, 'x-acting-professional-id': psyA.id },
    });
    expect(finBlocked.statusCode).toBe(403);

    // Owner grants finance permission -> receptionist gets 200 on Finance
    const permUpd = await app.inject({
      method: 'PATCH',
      url: `/api/clinic/members/${recMemberId}`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
      payload: { canManageFinance: true },
    });
    expect(permUpd.statusCode).toBe(200);
    const finAllowed = await app.inject({
      method: 'GET',
      url: '/api/panel/finance',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec`, 'x-acting-professional-id': psyA.id },
    });
    expect(finAllowed.statusCode).toBe(200);

    // Receptionist creates appointment on behalf of PsyA in Sala 1
    const dateIso = '2027-01-12';
    const bookRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec`, 'x-acting-professional-id': psyA.id },
      payload: { patientId: patientA, date: dateIso, time: '10:00', endTime: '10:50', durationMinutes: 50, modality: 'IN_PERSON', roomId: room1 },
    });
    expect(bookRes.statusCode).toBe(201);
    const apptId = bookRes.json().appointment.id as string;
    expect(bookRes.json().appointment.roomId).toBe(room1);

    // Receptionist marks patient check-in -> 200 with checkedInAt
    const checkInRes = await app.inject({
      method: 'POST',
      url: `/api/clinic/appointments/${apptId}/check-in`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec`, 'content-type': 'application/json' },
      payload: {},
    });
    expect(checkInRes.statusCode).toBe(200);
    expect(checkInRes.json().checkedInAt).toBeTruthy();

    // Receptionist day-board returns checked-in appointment with ZERO clinical fields
    const dayBoardRes = await app.inject({
      method: 'GET',
      url: `/api/clinic/day-board?date=${dateIso}`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec` },
    });
    expect(dayBoardRes.statusCode).toBe(200);
    const boardItem = dayBoardRes.json().items.find((it: { id: string }) => it.id === apptId);
    expect(boardItem).toBeDefined();
    expect(boardItem.checkedInAt).toBeTruthy();
    expect(boardItem.notes).toBeUndefined();
    expect(boardItem.evolutions).toBeUndefined();

    // Other clinic owner CANNOT check-in Clinic 1's appointment -> 403
    const crossCheckInRes = await app.inject({
      method: 'POST',
      url: `/api/clinic/appointments/${apptId}/check-in`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-c2`, 'content-type': 'application/json' },
      payload: {},
    });
    expect(crossCheckInRes.statusCode).toBe(403);

    // Move appointment from Sala 1 -> Sala 2 via reschedule
    const moveRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptId}/reschedule`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec` },
      payload: { date: dateIso, time: '10:00', endTime: '10:50', roomId: room2 },
    });
    expect(moveRes.statusCode).toBe(200);
    expect(moveRes.json().appointment.roomId).toBe(room2);

    // Owner books Sala 2 at same time -> 409 ROOM_CONFLICT
    const pOwner = db.seedPatient(owner.id, 'Paciente Owner', '42977770000');
    const conflictRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
      payload: { patientId: pOwner, date: dateIso, time: '10:00', endTime: '10:50', durationMinutes: 50, modality: 'IN_PERSON', roomId: room2 },
    });
    expect(conflictRes.statusCode).toBe(409);
    expect(conflictRes.json().error).toBe(ROOM_CONFLICT_MESSAGE);

    // Sanitized patient list for receptionist (ZERO clinical fields)
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec`, 'x-acting-professional-id': psyA.id },
    });
    expect(listRes.statusCode).toBe(200);
    const serializedPatients = JSON.stringify(listRes.json());
    expect(serializedPatients).not.toContain('ANAMNESE SECRETA');
    expect(serializedPatients).not.toContain('HISTORIA SECRETA');
    expect(serializedPatients).not.toContain('SIGILO CLINICO');

    // Cross-clinic isolation: Clinic 1 receptionist CANNOT act as Clinic 2 owner
    const crossRes = await app.inject({
      method: 'GET',
      url: '/api/panel/appointments',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-rec`, 'x-acting-professional-id': otherClinicOwner.id },
    });
    expect(crossRes.statusCode).toBe(403);

    // Operational audit log recorded without PII or clinical text
    const logsRes = await app.inject({
      method: 'GET',
      url: '/api/clinic/audit-logs',
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-owner` },
    });
    expect(logsRes.statusCode).toBe(200);
    const logsJson = logsRes.json();
    expect(logsJson.logs.length).toBeGreaterThanOrEqual(3);
    const rawLogs = JSON.stringify(logsJson);
    expect(rawLogs).not.toContain('Paciente Ana');
    expect(rawLogs).not.toContain('ANAMNESE SECRETA');
    expect(rawLogs).not.toContain('SIGILO CLINICO');

    // Room view for PsyA keeps owner's bookings neutral if any, and shows own appointment
    const rvPsy = await app.inject({
      method: 'GET',
      url: `/api/clinic/room-view?date=${dateIso}`,
      headers: { cookie: `${SESSION_COOKIE_NAME}=tok-psya` },
    });
    expect(rvPsy.statusCode).toBe(200);
    expect(rvPsy.json().appointments).toHaveLength(1);
    expect(rvPsy.json().appointments[0].roomId).toBe(room2);
  });
});
