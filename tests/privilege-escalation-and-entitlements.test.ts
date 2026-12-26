import { AppointmentModality, AppointmentStatus, AvailabilityOverrideType } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../src/modules/auth/auth.service';
import {
  hashAccessInviteCode,
  hashPasswordScrypt,
  INVALID_ACCESS_CODE_MESSAGE,
} from '../src/modules/invites/access-codes.service';

const ORIGIN = 'http://localhost:3000';

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function buildTestEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    APP_BASE_URL: ORIGIN,
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CLINICAL_DATA_ENCRYPTION_KEY:
      'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    ENABLE_DEV_ROUTES: 'false',
    ENABLE_LEGACY_SCHEDULE_ADMIN: 'false',
    ADMIN_API_KEY: 'test-admin-api-key-super-secret',
  });
}

function createOffensiveHarness() {
  const now = new Date();
  const profs = new Map<string, any>();
  const credentials = new Map<string, any>();
  const sessions = new Map<string, any>();
  const subscriptions = new Map<string, any>();
  const subAudits: any[] = [];
  const adminAudits: any[] = [];
  const codes = new Map<string, any>();
  const redemptions = new Map<string, any>();
  const clinics = new Map<string, any>();
  const rooms = new Map<string, any>();
  const members = new Map<string, any>();
  const invites = new Map<string, any>();
  const clinicAudits: any[] = [];
  const patients = new Map<string, any>();
  const appointments = new Map<string, any>();
  const evolutions = new Map<string, any>();
  const documents = new Map<string, any>();
  const docTemplates = new Map<string, any>();
  const holidays = new Map<string, any>();
  const rules = new Map<string, any>();
  const overrides = new Map<string, any>();
  const letterheads = new Map<string, any>();
  const financeRules = new Map<string, any>();

  const makeProf = (data: Record<string, unknown>) => {
    const id = (data.id as string) ?? randomUUID();
    const row = {
      id,
      name: (data.name as string) ?? 'Dra. Teste',
      displayName: (data.displayName as string) ?? (data.name as string) ?? 'Dra. Teste',
      slug: (data.slug as string) ?? `psi-${id.slice(0, 8)}`,
      email: (data.email as string) ?? `${id.slice(0, 8)}@example.com`,
      googleSub: (data.googleSub as string | null) ?? null,
      avatarUrl: null,
      avatarMode: 'initials',
      avatarVersion: 0,
      profileCustomized: false,
      crp: '06/12345',
      headline: null,
      bio: null,
      publicEmail: null,
      phone: '11999990000',
      timezone: 'America/Sao_Paulo',
      timeFormat: '24h',
      sessionDurationMinutes: 50,
      bufferMinutes: 10,
      minAdvanceHours: 0,
      isBookingOpen: true,
      bookingWindowDays: 30,
      bookingOpenUntil: null,
      offersOnline: true,
      offersInPerson: true,
      clinicAddress: 'Rua Exemplo, 100',
      requireBookingApproval: false,
      calendarProvider: 'LOCAL',
      googleCalendarId: null,
      googleCalendarConnected: false,
      googleCalendarReminders: null,
      googleAccessTokenEnc: null,
      googleRefreshTokenEnc: null,
      googleTokenExpiresAt: null,
      autoCreateGoogleMeet: false,
      invitePatientToGoogleEvent: false,
      defaultSessionPriceCents: 20000,
      pixKey: null,
      pixKeyType: null,
      pixRecipientName: null,
      pixRecipientCity: null,
      chargeNoShowByDefault: true,
      role: (data.role as string) ?? 'professional',
      accountStatus: (data.accountStatus as string) ?? 'active',
      approvedAt: data.approvedAt !== undefined ? data.approvedAt : now,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      createdAt: now,
      updatedAt: now,
      ...data,
    };
    profs.set(id, row);
    return row;
  };

  const makeSub = (data: Record<string, unknown>) => {
    const id = (data.id as string) ?? randomUUID();
    const row = {
      id,
      professionalId: (data.professionalId as string | null) ?? null,
      clinicId: (data.clinicId as string | null) ?? null,
      planTier: (data.planTier as string) ?? 'solo',
      status: (data.status as string) ?? 'active',
      billingSource: (data.billingSource as string) ?? 'manual',
      trialStartedAt: (data.trialStartedAt as Date | null) ?? null,
      currentPeriodEnd: (data.currentPeriodEnd as Date | null) ?? null,
      graceUntil: (data.graceUntil as Date | null) ?? null,
      manualLockUntil: (data.manualLockUntil as Date | null) ?? null,
      entitlementOverrides: (data.entitlementOverrides as Record<string, unknown>) ?? {},
      adminNote: null,
      createdAt: now,
      updatedAt: now,
    };
    subscriptions.set(id, row);
    return row;
  };

  const createSessionCookie = (professionalId: string): string => {
    const rawToken = `tok-${randomUUID()}`;
    const tokenHash = hashSessionToken(rawToken);
    sessions.set(tokenHash, {
      id: randomUUID(),
      professionalId,
      tokenHash,
      deviceLabel: 'Vitest',
      ipMasked: '127.0.0.1',
      lastSeenAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
      createdAt: new Date(),
    });
    return `${SESSION_COOKIE_NAME}=${rawToken}`;
  };

  const cloneMap = (m: Map<string, any>) =>
    new Map(Array.from(m.entries()).map(([k, v]) => [k, { ...v }]));

  const snapshot = () => ({
    profs: cloneMap(profs),
    credentials: cloneMap(credentials),
    sessions: cloneMap(sessions),
    subscriptions: cloneMap(subscriptions),
    codes: cloneMap(codes),
    redemptions: cloneMap(redemptions),
    clinics: cloneMap(clinics),
    rooms: cloneMap(rooms),
    members: cloneMap(members),
    invites: cloneMap(invites),
    patients: cloneMap(patients),
    appointments: cloneMap(appointments),
    evolutions: cloneMap(evolutions),
    documents: cloneMap(documents),
    docTemplates: cloneMap(docTemplates),
    holidays: cloneMap(holidays),
    rules: cloneMap(rules),
    overrides: cloneMap(overrides),
    letterheads: cloneMap(letterheads),
    financeRules: cloneMap(financeRules),
  });

  const restore = (s: ReturnType<typeof snapshot>) => {
    const apply = (target: Map<string, any>, src: Map<string, any>) => {
      target.clear();
      src.forEach((v, k) => target.set(k, v));
    };
    apply(profs, s.profs);
    apply(credentials, s.credentials);
    apply(sessions, s.sessions);
    apply(subscriptions, s.subscriptions);
    apply(codes, s.codes);
    apply(redemptions, s.redemptions);
    apply(clinics, s.clinics);
    apply(rooms, s.rooms);
    apply(members, s.members);
    apply(invites, s.invites);
    apply(patients, s.patients);
    apply(appointments, s.appointments);
    apply(evolutions, s.evolutions);
    apply(documents, s.documents);
    apply(docTemplates, s.docTemplates);
    apply(holidays, s.holidays);
    apply(rules, s.rules);
    apply(overrides, s.overrides);
    apply(letterheads, s.letterheads);
    apply(financeRules, s.financeRules);
  };

  let txQueue: Promise<unknown> = Promise.resolve();
  const prisma: any = {
    $transaction: async <T>(fn: (tx: any) => Promise<T>): Promise<T> => {
      const run = txQueue.then(async () => {
        const snap = snapshot();
        try {
          return await fn(prisma);
        } catch (err) {
          restore(snap);
          throw err;
        }
      });
      txQueue = run.catch(() => {});
      return run;
    },
    $queryRaw: vi.fn(async (strings: TemplateStringsArray, ...values: any[]) => {
      const sql = strings.join(' ').toLowerCase();
      if (sql.includes('from clinics') && sql.includes('for update')) {
        return values[0] ? [{ id: values[0] }] : [];
      }
      if (sql.includes('update access_invite_codes')) {
        const [codeHash, rawNow] = values as [string, Date];
        const ts = rawNow instanceof Date ? rawNow.getTime() : Date.now();
        const row = Array.from(codes.values()).find((c) => c.codeHash === codeHash);
        if (!row) return [];
        if (row.revokedAt !== null) return [];
        if (row.expiresAt && row.expiresAt.getTime() <= ts) return [];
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
      }
      return [];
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
          : { ...found };
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        for (const p of profs.values()) {
          if (where.slug && p.slug !== where.slug) continue;
          if (where.email && p.email !== where.email) continue;
          if (where.isActive !== undefined && p.isActive !== where.isActive) continue;
          if (where.id?.not && p.id === where.id.not) continue;
          return { ...p };
        }
        return null;
      }),
      findMany: vi.fn(async () => Array.from(profs.values())),
      count: vi.fn(async () => profs.size),
      create: vi.fn(async ({ data }: any) => makeProf(data)),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = profs.get(where.id);
        if (!existing) throw new Error('Professional not found');
        for (const [k, v] of Object.entries(data ?? {})) {
          if (v !== undefined) existing[k] = v;
        }
        existing.updatedAt = new Date();
        return { ...existing };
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
    session: {
      findUnique: vi.fn(async ({ where }: any) => {
        const s = sessions.get(where.tokenHash);
        if (!s || s.revokedAt) return null;
        const prof = profs.get(s.professionalId);
        if (!prof) return null;
        return { ...s, professional: { ...prof } };
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(sessions.values()).filter((s) => s.professionalId === where.professionalId && !s.revokedAt),
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: randomUUID(), lastSeenAt: new Date(), revokedAt: null, ...data };
        sessions.set(row.tokenHash, row);
        return row;
      }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    subscription: {
      findUnique: vi.fn(async ({ where }: any) => {
        for (const s of subscriptions.values()) {
          if (where.id && s.id === where.id) return { ...s };
          if (where.professionalId && s.professionalId === where.professionalId) return { ...s };
          if (where.clinicId && s.clinicId === where.clinicId) return { ...s };
        }
        return null;
      }),
      findMany: vi.fn(async () => Array.from(subscriptions.values())),
      count: vi.fn(async () => subscriptions.size),
      create: vi.fn(async ({ data }: any) => makeSub(data)),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = subscriptions.get(where.id);
        if (!existing) throw new Error('Sub not found');
        Object.assign(existing, data, { updatedAt: new Date() });
        return { ...existing };
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const existing = Array.from(subscriptions.values()).find(
          (s) => where.professionalId && s.professionalId === where.professionalId,
        );
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return { ...existing };
        }
        return makeSub(create);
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
      findUnique: vi.fn(async ({ where }: any) => {
        for (const c of codes.values()) {
          if (where.id && c.id === where.id) return { ...c };
          if (where.codeHash && c.codeHash === where.codeHash) return { ...c };
        }
        return null;
      }),
      findMany: vi.fn(async () => Array.from(codes.values())),
      update: vi.fn(async ({ where, data }: any) => {
        const c = codes.get(where.id);
        if (!c) throw new Error('Code not found');
        Object.assign(c, data);
        return { ...c };
      }),
    },
    accessInviteRedemption: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.inviteCodeId_professionalId) {
          const { inviteCodeId, professionalId } = where.inviteCodeId_professionalId;
          return (
            Array.from(redemptions.values()).find(
              (r) => r.inviteCodeId === inviteCodeId && r.professionalId === professionalId,
            ) ?? null
          );
        }
        return where.id ? (redemptions.get(where.id) ?? null) : null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: randomUUID(), createdAt: new Date(), ...data };
        redemptions.set(row.id, row);
        return row;
      }),
    },
    clinic: {
      findUnique: vi.fn(async ({ where, include }: any) => {
        const found = where.id
          ? clinics.get(where.id)
          : Array.from(clinics.values()).find((c) => c.slug === where.slug);
        if (!found) return null;
        const sub =
          Array.from(subscriptions.values()).find((s) => s.clinicId === found.id) ?? null;
        return {
          ...found,
          ...(include?.subscription ? { subscription: sub ? { ...sub } : null } : {}),
          ...(include?.letterheadSettings
            ? { letterheadSettings: letterheads.get(found.id) ?? null }
            : {}),
          ...(include?.members
            ? {
                members: Array.from(members.values())
                  .filter((m) => m.clinicId === found.id && m.status === 'active')
                  .map((m) => ({
                    ...m,
                    professional: profs.get(m.professionalId) ?? null,
                  })),
              }
            : {}),
        };
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          isActive: true,
          billingMode: 'workspace_covers_members',
          showColleagueNameOnBusy: false,
          turnaroundMinutes: 0,
          publicBookingEnabled: false,
          publicDescription: null,
          publicAddress: null,
          publicPhone: null,
          publicWebsite: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        clinics.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const c = clinics.get(where.id);
        if (!c) throw new Error('Clinic not found');
        Object.assign(c, data, { updatedAt: new Date() });
        return { ...c };
      }),
    },
    clinicRoom: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const r of rooms.values()) {
          if (where.id && r.id !== where.id) continue;
          if (where.clinicId && r.clinicId !== where.clinicId) continue;
          if (where.isActive !== undefined && r.isActive !== where.isActive) continue;
          return { ...r };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(rooms.values()).filter(
          (r) => r.clinicId === where.clinicId && (where.isActive === undefined || r.isActive === where.isActive),
        ),
      ),
      count: vi.fn(async ({ where }: any) =>
        Array.from(rooms.values()).filter(
          (r) => r.clinicId === where.clinicId && (where.isActive === undefined || r.isActive === where.isActive),
        ).length,
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: randomUUID(), isActive: true, sortOrder: 0, ...data };
        rooms.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const r = rooms.get(where.id);
        if (!r) throw new Error('Room not found');
        Object.assign(r, data);
        return { ...r };
      }),
      delete: vi.fn(async ({ where }: any) => {
        rooms.delete(where.id);
        return { id: where.id };
      }),
    },
    clinicMember: {
      findFirst: vi.fn(async ({ where, include }: any) => {
        for (const m of members.values()) {
          if (where.id && m.id !== where.id) continue;
          if (where.professionalId && m.professionalId !== where.professionalId) continue;
          if (where.clinicId) {
            if (typeof where.clinicId === 'string' && m.clinicId !== where.clinicId) continue;
            if (typeof where.clinicId === 'object' && where.clinicId.not && m.clinicId === where.clinicId.not) continue;
          }
          if (where.status && m.status !== where.status) continue;
          const clinic = clinics.get(m.clinicId);
          if (where.clinic?.isActive && (!clinic || !clinic.isActive)) continue;
          const sub = clinic
            ? Array.from(subscriptions.values()).find((s) => s.clinicId === clinic.id) ?? null
            : null;
          return {
            ...m,
            ...(include?.clinic
              ? {
                  clinic: clinic
                    ? {
                        ...clinic,
                        ...(include.clinic?.include?.subscription
                          ? { subscription: sub ? { ...sub } : null }
                          : {}),
                      }
                    : null,
                }
              : {}),
          };
        }
        return null;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.clinicId_professionalId) {
          const { clinicId, professionalId } = where.clinicId_professionalId;
          return (
            Array.from(members.values()).find(
              (m) => m.clinicId === clinicId && m.professionalId === professionalId,
            ) ?? null
          );
        }
        return where.id ? (members.get(where.id) ?? null) : null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(members.values())
          .filter((m) => {
            if (where.clinicId && m.clinicId !== where.clinicId) return false;
            if (where.professionalId && m.professionalId !== where.professionalId) return false;
            if (where.status && m.status !== where.status) return false;
            if (where.role?.in && !where.role.in.includes(m.role)) return false;
            return true;
          })
          .map((m) => ({
            ...m,
            professional: profs.get(m.professionalId) ?? null,
            clinic: clinics.get(m.clinicId) ?? null,
          })),
      ),
      count: vi.fn(async ({ where }: any) =>
        Array.from(members.values()).filter((m) => {
          if (where.clinicId && m.clinicId !== where.clinicId) return false;
          if (where.status && m.status !== where.status) return false;
          if (typeof where.role === 'string' && m.role !== where.role) return false;
          if (typeof where.role === 'object' && where.role?.not && m.role === where.role.not) return false;
          if (where.professionalId?.not && m.professionalId === where.professionalId.not) return false;
          return true;
        }).length,
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          canManageFinance: false,
          canManageAllAgendas: false,
          defaultRoomId: null,
          status: 'active',
          joinedAt: new Date(),
          ...data,
        };
        members.set(row.id, row);
        return { ...row };
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const { clinicId, professionalId } = where.clinicId_professionalId;
        const existing = Array.from(members.values()).find(
          (m) => m.clinicId === clinicId && m.professionalId === professionalId,
        );
        if (existing) {
          Object.assign(existing, update);
          return { ...existing };
        }
        const row = { id: randomUUID(), ...create };
        members.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const m = members.get(where.id);
        if (!m) throw new Error('Member not found');
        Object.assign(m, data);
        return { ...m };
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const m of members.values()) {
          if (where.clinicId && m.clinicId !== where.clinicId) continue;
          if (where.defaultRoomId && m.defaultRoomId !== where.defaultRoomId) continue;
          Object.assign(m, data);
          count += 1;
        }
        return { count };
      }),
    },
    clinicInvite: {
      findUnique: vi.fn(async ({ where }: any) => {
        for (const i of invites.values()) {
          if (where.tokenHash && i.tokenHash === where.tokenHash) {
            return {
              ...i,
              clinic: clinics.get(i.clinicId) ?? null,
              invitedBy: profs.get(i.invitedById) ?? null,
            };
          }
          if (where.id && i.id === where.id) return { ...i };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(invites.values()).filter(
          (i) => i.clinicId === where.clinicId && !i.acceptedAt && !i.revokedAt && i.expiresAt.getTime() > Date.now(),
        ),
      ),
      count: vi.fn(async ({ where }: any) =>
        Array.from(invites.values()).filter((i) => {
          if (i.clinicId !== where.clinicId) return false;
          if (where.acceptedAt === null && i.acceptedAt !== null) return false;
          if (where.revokedAt === null && i.revokedAt !== null) return false;
          if (where.expiresAt?.gt && i.expiresAt.getTime() <= where.expiresAt.gt.getTime()) return false;
          if (typeof where.role === 'string' && i.role !== where.role) return false;
          if (typeof where.role === 'object' && where.role?.not && i.role === where.role.not) return false;
          return true;
        }).length,
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          acceptedAt: null,
          revokedAt: null,
          canManageFinance: false,
          canManageAllAgendas: false,
          createdAt: new Date(),
          ...data,
        };
        invites.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const i = invites.get(where.id);
        if (!i) throw new Error('Invite not found');
        Object.assign(i, data);
        return { ...i };
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const i of invites.values()) {
          if (where.id && i.id !== where.id) continue;
          if (where.clinicId && i.clinicId !== where.clinicId) continue;
          if (where.acceptedAt === null && i.acceptedAt !== null) continue;
          if (where.revokedAt === null && i.revokedAt !== null) continue;
          if (where.expiresAt?.gt && i.expiresAt.getTime() <= where.expiresAt.gt.getTime()) continue;
          Object.assign(i, data);
          count += 1;
        }
        return { count };
      }),
    },
    clinicAuditLog: {
      create: vi.fn(async ({ data }: any) => {
        clinicAudits.push(data);
        return data;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        clinicAudits.filter((a) => a.clinicId === where.clinicId),
      ),
    },
    clinicLetterheadSetting: {
      findUnique: vi.fn(async ({ where }: any) => letterheads.get(where.clinicId) ?? null),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const existing = letterheads.get(where.clinicId);
        const row = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : { ...create, logoVersion: 0, logoEtag: null, logoWidth: null, logoHeight: null, updatedAt: new Date() };
        letterheads.set(where.clinicId, row);
        return row;
      }),
    },
    clinicFinanceRule: {
      findMany: vi.fn(async () => Array.from(financeRules.values())),
    },
    patient: {
      findFirst: vi.fn(async ({ where, include }: any) => {
        for (const p of patients.values()) {
          if (where.id && p.id !== where.id) continue;
          if (where.professionalId && p.professionalId !== where.professionalId) continue;
          if (where.phone && p.phone !== where.phone) continue;
          return {
            ...p,
            ...(include?.appointments
              ? {
                  appointments: Array.from(appointments.values()).filter(
                    (a) => a.patientId === p.id && a.professionalId === p.professionalId,
                  ),
                }
              : {}),
          };
        }
        return null;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.id) return patients.get(where.id) ?? null;
        if (where.professionalId_phone) {
          return (
            Array.from(patients.values()).find(
              (p) =>
                p.professionalId === where.professionalId_phone.professionalId &&
                p.phone === where.professionalId_phone.phone,
            ) ?? null
          );
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(patients.values()).filter((p) => p.professionalId === where.professionalId),
      ),
      count: vi.fn(async ({ where }: any) =>
        Array.from(patients.values()).filter((p) => p.professionalId === where.professionalId).length,
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          status: 'ACTIVE',
          notes: null,
          email: null,
          cpf: null,
          anamnesisNotes: null,
          clinicalHistory: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        patients.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const p = patients.get(where.id);
        if (!p || (where.professionalId && p.professionalId !== where.professionalId)) {
          throw new Error('Patient not found');
        }
        Object.assign(p, data, { updatedAt: new Date() });
        return { ...p };
      }),
    },
    appointment: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const a of appointments.values()) {
          if (where.id && a.id !== where.id) continue;
          if (where.professionalId && a.professionalId !== where.professionalId) continue;
          return { ...a, patient: patients.get(a.patientId) ?? null };
        }
        return null;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const a = appointments.get(where.id);
        return a ? { ...a, patient: patients.get(a.patientId) ?? null } : null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(appointments.values())
          .filter((a) => !where.professionalId || a.professionalId === where.professionalId)
          .map((a) => ({ ...a, patient: patients.get(a.patientId) ?? null })),
      ),
      count: vi.fn(async ({ where }: any) =>
        Array.from(appointments.values()).filter(
          (a) =>
            (!where.roomId || a.roomId === where.roomId) &&
            (!where.professionalId || a.professionalId === where.professionalId),
        ).length,
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: randomUUID(), createdAt: now, updatedAt: now, ...data };
        appointments.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const a = appointments.get(where.id);
        if (!a || (where.professionalId && a.professionalId !== where.professionalId)) {
          throw new Error('Appointment not found');
        }
        Object.assign(a, data, { updatedAt: new Date() });
        return { ...a };
      }),
    },
    clinicalEvolution: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const e of evolutions.values()) {
          if (where.id && e.id !== where.id) continue;
          if (where.professionalId && e.professionalId !== where.professionalId) continue;
          return { ...e };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(evolutions.values()).filter(
          (e) => e.professionalId === where.professionalId && (!where.patientId || e.patientId === where.patientId),
        ),
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: randomUUID(), createdAt: now, updatedAt: now, ...data };
        evolutions.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const e = evolutions.get(where.id);
        if (!e || (where.professionalId && e.professionalId !== where.professionalId)) {
          throw new Error('Evolution not found');
        }
        Object.assign(e, data, { updatedAt: new Date() });
        return { ...e };
      }),
      delete: vi.fn(async ({ where }: any) => {
        const e = evolutions.get(where.id);
        if (!e || (where.professionalId && e.professionalId !== where.professionalId)) {
          throw new Error('Evolution not found');
        }
        evolutions.delete(where.id);
        return { id: where.id };
      }),
    },
    clinicalDocument: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const d of documents.values()) {
          if (where.id && d.id !== where.id) continue;
          if (where.professionalId && d.professionalId !== where.professionalId) continue;
          return { ...d };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(documents.values()).filter((d) => d.professionalId === where.professionalId),
      ),
      delete: vi.fn(async ({ where }: any) => {
        const d = documents.get(where.id);
        if (!d || (where.professionalId && d.professionalId !== where.professionalId)) {
          throw new Error('Document not found');
        }
        documents.delete(where.id);
        return { id: where.id };
      }),
    },
    issuedDocument: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const d of documents.values()) {
          if (where.id && d.id !== where.id) continue;
          if (where.professionalId && d.professionalId !== where.professionalId) continue;
          return { ...d };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(documents.values()).filter(
          (d) =>
            d.professionalId === where.professionalId &&
            (!where.patientId || d.patientId === where.patientId),
        ),
      ),
      delete: vi.fn(async ({ where }: any) => {
        const d = documents.get(where.id);
        if (!d || (where.professionalId && d.professionalId !== where.professionalId)) {
          throw new Error('Document not found');
        }
        documents.delete(where.id);
        return { id: where.id };
      }),
    },
    documentTemplate: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const t of docTemplates.values()) {
          if (where.id && t.id !== where.id) continue;
          if (where.professionalId && t.professionalId !== where.professionalId) continue;
          return { ...t };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(docTemplates.values()).filter((t) => t.professionalId === where.professionalId),
      ),
      delete: vi.fn(async ({ where }: any) => {
        const t = docTemplates.get(where.id);
        if (!t || (where.professionalId && t.professionalId !== where.professionalId)) {
          throw new Error('Template not found');
        }
        docTemplates.delete(where.id);
        return { id: where.id };
      }),
    },
    professionalHoliday: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const h of holidays.values()) {
          if (where.id && h.id !== where.id) continue;
          if (where.professionalId && h.professionalId !== where.professionalId) continue;
          return { ...h };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(holidays.values()).filter((h) => h.professionalId === where.professionalId),
      ),
      delete: vi.fn(async ({ where }: any) => {
        const h = holidays.get(where.id);
        if (!h || (where.professionalId && h.professionalId !== where.professionalId)) {
          throw new Error('Holiday not found');
        }
        holidays.delete(where.id);
        return { id: where.id };
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        let count = 0;
        for (const [id, h] of holidays.entries()) {
          if (where.id && h.id !== where.id) continue;
          if (where.professionalId && h.professionalId !== where.professionalId) continue;
          holidays.delete(id);
          count += 1;
        }
        return { count };
      }),
    },
    availabilityRule: {
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(rules.values()).filter((r) => r.professionalId === where.professionalId),
      ),
      createMany: vi.fn(async ({ data }: any) => {
        for (const item of data) {
          const id = randomUUID();
          rules.set(id, { id, ...item });
        }
        return { count: data.length };
      }),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    availabilityOverride: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const o of overrides.values()) {
          if (where.id && o.id !== where.id) continue;
          if (where.professionalId && o.professionalId !== where.professionalId) continue;
          return { ...o };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(overrides.values()).filter((o) => o.professionalId === where.professionalId),
      ),
      delete: vi.fn(async ({ where }: any) => {
        const o = overrides.get(where.id);
        if (!o || (where.professionalId && o.professionalId !== where.professionalId)) {
          throw new Error('Override not found');
        }
        overrides.delete(where.id);
        return { id: where.id };
      }),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
  };

  return {
    prisma,
    profs,
    credentials,
    sessions,
    subscriptions,
    codes,
    clinics,
    rooms,
    members,
    invites,
    patients,
    appointments,
    evolutions,
    documents,
    docTemplates,
    holidays,
    rules,
    overrides,
    makeProf,
    makeSub,
    createSessionCookie,
  };
}

describe('Auditoria ofensiva: privilégio, entitlements, convites e isolamento multi-tenant', () => {
  it('Vetor 1: bloqueia mass assignment e auto-ativação de papel/plano/status/entitlements', async () => {
    const h = createOffensiveHarness();
    const prof = h.makeProf({ role: 'professional', accountStatus: 'active', email: 'solo@example.com' });
    const sub = h.makeSub({ professionalId: prof.id, planTier: 'solo', status: 'active' });
    const cookie = h.createSessionCookie(prof.id);

    const rawCode = 'VPSI-MASS-1111';
    h.codes.set(randomUUID(), {
      id: randomUUID(),
      codeHash: hashAccessInviteCode(rawCode),
      codeHint: 'VPSI-MASS-••••',
      planTier: 'solo',
      boundEmail: null,
      maxUses: 1,
      usedCount: 0,
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
      createdAt: new Date(),
    });

    const app = await buildApp({ env: buildTestEnv(), prisma: h.prisma });
    try {
      const evilPayload = {
        displayName: 'Dra. Atualizada',
        role: 'admin',
        accountStatus: 'active',
        plan: 'clinic',
        planTier: 'clinic',
        trialEndsAt: '2099-01-01T00:00:00.000Z',
        subscriptionStatus: 'active',
        entitlements: { canUseClinicFinance: true, canShareRooms: true },
        isAdmin: true,
      };

      const patchPanel = await app.inject({
        method: 'PATCH',
        url: '/api/panel/me',
        headers: { cookie, origin: ORIGIN },
        payload: evilPayload,
      });
      expect(patchPanel.statusCode).toBe(200);
      expect(h.profs.get(prof.id).role).toBe('professional');

      const patchProfile = await app.inject({
        method: 'PATCH',
        url: '/api/profile',
        headers: { cookie, origin: ORIGIN },
        payload: evilPayload,
      });
      expect(patchProfile.statusCode, patchProfile.body).toBe(200);
      expect(h.profs.get(prof.id).role).toBe('professional');
      expect(h.subscriptions.get(sub.id).planTier).toBe('solo');

      // Redeem solo invite trying to escalate plan/trial/role via body
      const redeemRes = await app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        headers: { cookie, origin: ORIGIN },
        remoteAddress: '10.0.1.1',
        payload: {
          code: rawCode,
          plan: 'clinic',
          planTier: 'clinic',
          trialDays: 365,
          role: 'admin',
        },
      });
      expect(redeemRes.statusCode).toBe(200);
      expect(redeemRes.json().planTier).toBe('solo');
      expect(h.profs.get(prof.id).role).toBe('professional');
      expect(h.subscriptions.get(sub.id).planTier).toBe('solo');

      const entRes = await app.inject({
        method: 'GET',
        url: '/api/panel/entitlements',
        headers: { cookie },
      });
      expect(entRes.statusCode).toBe(200);
      expect(entRes.json().planTier).toBe('solo');
      expect(entRes.json().entitlements.canShareRooms).toBe(false);

      const adminRes = await app.inject({
        method: 'GET',
        url: '/api/admin/overview',
        headers: { cookie },
      });
      expect(adminRes.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('Vetor 2: aplica gating real para pending_approval, suspended e trial expirado (preservando leitura/exportação CFP/LGPD)', async () => {
    const h = createOffensiveHarness();
    const pending = h.makeProf({ slug: 'psi-pending', accountStatus: 'pending_approval', email: 'pending@example.com' });
    const pendingCookie = h.createSessionCookie(pending.id);

    const suspended = h.makeProf({ slug: 'psi-suspended', accountStatus: 'suspended', email: 'suspended@example.com' });
    const suspendedHash = await hashPasswordScrypt('SenhaForte123!');
    h.credentials.set(suspended.id, { professionalId: suspended.id, passwordHash: suspendedHash });
    const suspendedCookie = h.createSessionCookie(suspended.id);

    const expired = h.makeProf({ slug: 'psi-expired', accountStatus: 'active', email: 'expired@example.com' });
    h.makeSub({
      professionalId: expired.id,
      planTier: 'solo',
      status: 'trialing',
      trialStartedAt: new Date(Date.now() - 20 * 86_400_000),
      currentPeriodEnd: new Date(Date.now() - 86_400_000),
    });
    h.rules.set(randomUUID(), {
      id: randomUUID(),
      professionalId: expired.id,
      dayOfWeek: 1,
      startTime: '08:00',
      endTime: '18:00',
      isActive: true,
    });
    const patId = randomUUID();
    h.patients.set(patId, {
      id: patId,
      professionalId: expired.id,
      name: 'Paciente Existente',
      phone: '11988887777',
      email: null,
      cpf: null,
      status: 'ACTIVE',
      notes: null,
      anamnesisNotes: null,
      clinicalHistory: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const expiredCookie = h.createSessionCookie(expired.id);

    const app = await buildApp({ env: buildTestEnv(), prisma: h.prisma });
    try {
      // Pending approval
      expect((await app.inject({ method: 'GET', url: '/api/panel/me', headers: { cookie: pendingCookie } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'GET', url: '/api/panel/patients', headers: { cookie: pendingCookie } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'GET', url: '/api/clinic', headers: { cookie: pendingCookie } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'GET', url: '/agendar/psi-pending' })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: '/api/public/professionals/psi-pending' })).statusCode).toBe(404);

      // Suspended: password-login must NOT create a session
      const sessionsBefore = h.sessions.size;
      const loginSusp = await app.inject({
        method: 'POST',
        url: '/auth/password-login',
        headers: { origin: ORIGIN },
        remoteAddress: '10.0.2.1',
        payload: { email: 'suspended@example.com', password: 'SenhaForte123!' },
      });
      expect(loginSusp.statusCode).toBe(403);
      expect(h.sessions.size).toBe(sessionsBefore);
      expect((await app.inject({ method: 'GET', url: '/api/panel/me', headers: { cookie: suspendedCookie } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'GET', url: '/api/clinic', headers: { cookie: suspendedCookie } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'GET', url: '/agendar/psi-suspended' })).statusCode).toBe(404);

      // Expired trial: operational writes blocked (403 SUBSCRIPTION_RESTRICTED)
      const writeChecks = [
        app.inject({
          method: 'POST',
          url: '/api/panel/patients',
          headers: { cookie: expiredCookie, origin: ORIGIN },
          payload: { name: 'Novo', phone: '11999991111' },
        }),
        app.inject({
          method: 'POST',
          url: '/api/panel/appointments',
          headers: { cookie: expiredCookie, origin: ORIGIN },
          payload: {
            patientId: patId,
            date: '2026-12-28',
            startTime: '10:00',
            endTime: '10:50',
            modality: AppointmentModality.ONLINE,
          },
        }),
        app.inject({
          method: 'PUT',
          url: '/api/panel/availability',
          headers: { cookie: expiredCookie, origin: ORIGIN },
          payload: { rules: [{ dayOfWeek: 1, startTime: '09:00', endTime: '12:00', isActive: true }] },
        }),
        app.inject({
          method: 'POST',
          url: `/api/panel/patients/${patId}/evolutions`,
          headers: { cookie: expiredCookie, origin: ORIGIN },
          payload: { sessionDate: '2026-12-20', content: '<p>Texto de teste</p>' },
        }),
      ];
      for (const req of writeChecks) {
        const res = await req;
        expect(res.statusCode).toBe(403);
        expect(res.json().code).toBe('SUBSCRIPTION_RESTRICTED');
      }

      // Public booking blocked for expired trial
      const pubProf = await app.inject({
        method: 'GET',
        url: '/api/public/professionals/psi-expired',
      });
      expect(pubProf.statusCode).toBe(200);
      expect(pubProf.json().isBookingOpen).toBe(false);
      expect(pubProf.json().availableDays).toEqual([]);

      const pubCreate = await app.inject({
        method: 'POST',
        url: '/api/public/professionals/psi-expired/appointments',
        headers: { origin: ORIGIN },
        payload: {
          date: '2026-12-28',
          time: '10:00',
          name: 'Paciente Novo',
          phone: '11988886666',
          modality: 'ONLINE',
          lgpdConsent: true,
        },
      });
      expect(pubCreate.statusCode).toBe(403);

      // CFP/LGPD invariant: reads & export remain accessible
      expect((await app.inject({ method: 'GET', url: `/api/panel/patients/${patId}`, headers: { cookie: expiredCookie } })).statusCode).toBe(200);
      expect((await app.inject({ method: 'GET', url: `/api/panel/patients/${patId}/export`, headers: { cookie: expiredCookie } })).statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it('Vetor 3: bloqueia recursos de shared_room/clinic no servidor via entitlements (solo e shared_room)', async () => {
    const h = createOffensiveHarness();
    const solo = h.makeProf({ email: 'solo-ent@example.com' });
    h.makeSub({ professionalId: solo.id, planTier: 'solo', status: 'active' });
    const soloCookie = h.createSessionCookie(solo.id);

    const sharedOwner = h.makeProf({ email: 'shared-owner@example.com' });
    const sharedMember = h.makeProf({ email: 'shared-member@example.com' });
    const sharedClinicId = randomUUID();
    h.clinics.set(sharedClinicId, {
      id: sharedClinicId,
      name: 'Sala Compartilhada Teste',
      slug: 'sala-teste-123',
      ownerProfessionalId: sharedOwner.id,
      billingMode: 'workspace_covers_members',
      isActive: true,
      publicBookingEnabled: false,
      showColleagueNameOnBusy: false,
      turnaroundMinutes: 0,
    });
    h.makeSub({ clinicId: sharedClinicId, planTier: 'shared_room', status: 'active' });
    h.members.set(randomUUID(), {
      id: randomUUID(),
      clinicId: sharedClinicId,
      professionalId: sharedOwner.id,
      role: 'owner',
      canManageFinance: true,
      canManageAllAgendas: true,
      status: 'active',
    });
    const sharedMemberRowId = randomUUID();
    h.members.set(sharedMemberRowId, {
      id: sharedMemberRowId,
      clinicId: sharedClinicId,
      professionalId: sharedMember.id,
      role: 'psychologist',
      canManageFinance: false,
      canManageAllAgendas: false,
      status: 'active',
    });
    const sharedOwnerCookie = h.createSessionCookie(sharedOwner.id);

    const app = await buildApp({ env: buildTestEnv(), prisma: h.prisma });
    try {
      // SOLO cannot create clinic or access shared/clinic APIs
      expect((await app.inject({ method: 'POST', url: '/api/clinic', headers: { cookie: soloCookie, origin: ORIGIN }, payload: { name: 'Tentativa' } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'POST', url: '/api/clinic/rooms', headers: { cookie: soloCookie, origin: ORIGIN }, payload: { name: 'Sala X' } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'POST', url: '/api/clinic/invites', headers: { cookie: soloCookie, origin: ORIGIN }, payload: { email: 'a@b.com' } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: '/api/clinic/room-view?date=2026-12-28', headers: { cookie: soloCookie } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: '/api/clinic/finance/summary', headers: { cookie: soloCookie } })).statusCode).toBe(404);

      // SHARED_ROOM cannot access clinic-only capabilities
      const recInvite = await app.inject({
        method: 'POST',
        url: '/api/clinic/invites',
        headers: { cookie: sharedOwnerCookie, origin: ORIGIN },
        payload: { email: 'recepcao@example.com', role: 'receptionist' },
      });
      expect(recInvite.statusCode).toBe(403);
      expect(recInvite.json().code).toBe('ENTITLEMENT_REQUIRED');

      const promoteRec = await app.inject({
        method: 'PATCH',
        url: `/api/clinic/members/${sharedMemberRowId}`,
        headers: { cookie: sharedOwnerCookie, origin: ORIGIN },
        payload: { role: 'receptionist' },
      });
      expect(promoteRec.statusCode).toBe(403);
      expect(promoteRec.json().code).toBe('ENTITLEMENT_REQUIRED');

      for (const req of [
        app.inject({ method: 'GET', url: '/api/clinic/room-view?date=2026-12-28', headers: { cookie: sharedOwnerCookie } }),
        app.inject({ method: 'GET', url: '/api/clinic/audit-logs', headers: { cookie: sharedOwnerCookie } }),
        app.inject({ method: 'GET', url: '/api/clinic/letterhead', headers: { cookie: sharedOwnerCookie } }),
        app.inject({ method: 'PUT', url: '/api/clinic/letterhead', headers: { cookie: sharedOwnerCookie, origin: ORIGIN }, payload: { headerTitle: 'Clínica' } }),
        app.inject({ method: 'GET', url: '/api/clinic/finance/summary', headers: { cookie: sharedOwnerCookie } }),
        app.inject({ method: 'PUT', url: '/api/clinic', headers: { cookie: sharedOwnerCookie, origin: ORIGIN }, payload: { publicBookingEnabled: true } }),
      ]) {
        const res = await req;
        expect(res.statusCode).toBe(403);
        expect(res.json().code).toBe('ENTITLEMENT_REQUIRED');
      }
    } finally {
      await app.close();
    }
  });

  it('Vetor 4: garante atomicidade de convites (/api/access-codes/redeem e /api/clinic/invites/:token/accept), bound_email, revogação e bloqueio de role owner', async () => {
    const h = createOffensiveHarness();
    const userA = h.makeProf({ accountStatus: 'pending_approval', email: 'dra.ana@example.com' });
    const userB = h.makeProf({ accountStatus: 'pending_approval', email: 'outra@example.com' });
    const susp = h.makeProf({ accountStatus: 'suspended', email: 'susp-inv@example.com' });
    const cookieA = h.createSessionCookie(userA.id);
    const cookieB = h.createSessionCookie(userB.id);
    const cookieSusp = h.createSessionCookie(susp.id);

    const addCode = (raw: string, opts: Record<string, unknown> = {}) => {
      const id = randomUUID();
      h.codes.set(id, {
        id,
        codeHash: hashAccessInviteCode(raw),
        codeHint: `${raw.slice(0, 9)}-••••`,
        planTier: 'solo',
        boundEmail: null,
        maxUses: 1,
        usedCount: 0,
        expiresAt: new Date(Date.now() + 86_400_000),
        revokedAt: null,
        createdAt: new Date(),
        ...opts,
      });
    };

    const raceCode = 'VPSI-RACE-9999';
    const boundCode = 'VPSI-BUND-2222';
    const expiredCode = 'VPSI-EXPD-3333';
    const revokedCode = 'VPSI-REVK-4444';
    addCode(raceCode);
    addCode(boundCode, { boundEmail: 'Dra.Ana@Example.com' });
    addCode(expiredCode, { expiresAt: new Date(Date.now() - 10_000) });
    addCode(revokedCode, { revokedAt: new Date() });

    // Clinic invite setup
    const clinicOwner = h.makeProf({ email: 'clinic-owner-inv@example.com' });
    const clinicId = randomUUID();
    h.clinics.set(clinicId, {
      id: clinicId,
      name: 'Clínica Convite',
      slug: 'clinica-convite-1',
      ownerProfessionalId: clinicOwner.id,
      billingMode: 'workspace_covers_members',
      isActive: true,
      publicBookingEnabled: false,
      showColleagueNameOnBusy: false,
      turnaroundMinutes: 0,
    });
    h.makeSub({ clinicId, planTier: 'clinic', status: 'active' });
    h.rooms.set(randomUUID(), { id: randomUUID(), clinicId, name: 'Sala 1', colorHex: '#134a31', isActive: true, sortOrder: 0 });
    h.members.set(randomUUID(), {
      id: randomUUID(),
      clinicId,
      professionalId: clinicOwner.id,
      role: 'owner',
      canManageFinance: true,
      canManageAllAgendas: true,
      status: 'active',
    });
    const clinicOwnerCookie = h.createSessionCookie(clinicOwner.id);

    const invitee1 = h.makeProf({ email: 'invitee1@example.com' });
    const invitee2 = h.makeProf({ email: 'invitee2@example.com' });
    const inv1Cookie = h.createSessionCookie(invitee1.id);
    const inv2Cookie = h.createSessionCookie(invitee2.id);

    const rawClinicToken = `clinic-invite-token-${randomUUID()}`;
    h.invites.set(randomUUID(), {
      id: randomUUID(),
      clinicId,
      email: 'invitee@example.com',
      role: 'psychologist',
      canManageFinance: false,
      canManageAllAgendas: false,
      tokenHash: sha256Hex(rawClinicToken),
      invitedById: clinicOwner.id,
      expiresAt: new Date(Date.now() + 86_400_000),
      acceptedAt: null,
      revokedAt: null,
      createdAt: new Date(),
    });

    const app = await buildApp({ env: buildTestEnv(), prisma: h.prisma });
    try {
      // Concurrent redeem race on max_uses = 1
      const [r1, r2] = await Promise.all([
        app.inject({
          method: 'POST',
          url: '/api/access-codes/redeem',
          headers: { cookie: cookieA, origin: ORIGIN },
          remoteAddress: '10.0.4.1',
          payload: { code: raceCode },
        }),
        app.inject({
          method: 'POST',
          url: '/api/access-codes/redeem',
          headers: { cookie: cookieB, origin: ORIGIN },
          remoteAddress: '10.0.4.2',
          payload: { code: raceCode },
        }),
      ]);
      const statuses = [r1.statusCode, r2.statusCode].sort();
      expect(statuses).toEqual([200, 400]);

      // Suspended account blocked from redeeming
      const suspRes = await app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        headers: { cookie: cookieSusp, origin: ORIGIN },
        remoteAddress: '10.0.4.3',
        payload: { code: boundCode },
      });
      expect(suspRes.statusCode).toBe(403);

      // bound_email mismatch returns generic anti-enumeration message
      const wrongEmail = await app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        headers: { cookie: cookieB, origin: ORIGIN },
        remoteAddress: '10.0.4.4',
        payload: { code: boundCode },
      });
      expect(wrongEmail.statusCode).toBe(400);
      expect(wrongEmail.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);

      // expired / revoked return same generic message
      const expRes = await app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        headers: { cookie: cookieB, origin: ORIGIN },
        remoteAddress: '10.0.4.5',
        payload: { code: expiredCode },
      });
      const revRes = await app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        headers: { cookie: cookieB, origin: ORIGIN },
        remoteAddress: '10.0.4.6',
        payload: { code: revokedCode },
      });
      expect(expRes.statusCode).toBe(400);
      expect(revRes.statusCode).toBe(400);
      expect(expRes.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);
      expect(revRes.json().error).toBe(INVALID_ACCESS_CODE_MESSAGE);

      // bound_email case-insensitive match succeeds for userA
      const okBound = await app.inject({
        method: 'POST',
        url: '/api/access-codes/redeem',
        headers: { cookie: cookieA, origin: ORIGIN },
        remoteAddress: '10.0.4.7',
        payload: { code: boundCode },
      });
      expect(okBound.statusCode).toBe(200);

      // Clinic invite cannot be created with role 'owner'
      const ownerInviteRes = await app.inject({
        method: 'POST',
        url: '/api/clinic/invites',
        headers: { cookie: clinicOwnerCookie, origin: ORIGIN },
        payload: { email: 'evil@example.com', role: 'owner' },
      });
      expect(ownerInviteRes.statusCode).toBe(400);

      // Concurrent clinic invite accept: strictly 1 succeeds (200), 1 fails (409)
      const [c1, c2] = await Promise.all([
        app.inject({
          method: 'POST',
          url: `/api/clinic/invites/${rawClinicToken}/accept`,
          headers: { cookie: inv1Cookie, origin: ORIGIN },
          payload: {},
        }),
        app.inject({
          method: 'POST',
          url: `/api/clinic/invites/${rawClinicToken}/accept`,
          headers: { cookie: inv2Cookie, origin: ORIGIN },
          payload: {},
        }),
      ]);
      expect([c1.statusCode, c2.statusCode].sort()).toEqual([200, 409]);
    } finally {
      await app.close();
    }
  });

  it('Vetor 5: bloqueia escalada de papel na clínica (inclusive admin removendo owner), cross-tenant IDOR e /api/admin/*', async () => {
    const h = createOffensiveHarness();
    const owner = h.makeProf({ email: 'owner-v5@example.com' });
    const adminMember = h.makeProf({ email: 'admin-v5@example.com' });
    const psiMember = h.makeProf({ email: 'psi-v5@example.com' });
    const recep = h.makeProf({ email: 'recep-v5@example.com' });

    const clinicId = randomUUID();
    h.clinics.set(clinicId, {
      id: clinicId,
      name: 'Clínica RBAC',
      slug: 'clinica-rbac-5',
      ownerProfessionalId: owner.id,
      billingMode: 'workspace_covers_members',
      isActive: true,
      publicBookingEnabled: false,
      showColleagueNameOnBusy: false,
      turnaroundMinutes: 0,
    });
    h.makeSub({ clinicId, planTier: 'clinic', status: 'active' });
    const roomId = randomUUID();
    h.rooms.set(roomId, { id: roomId, clinicId, name: 'Sala 1', colorHex: '#134a31', isActive: true, sortOrder: 0 });

    const ownerMemberId = randomUUID();
    const adminMemberId = randomUUID();
    const psiMemberId = randomUUID();
    const recepMemberId = randomUUID();
    h.members.set(ownerMemberId, { id: ownerMemberId, clinicId, professionalId: owner.id, role: 'owner', canManageFinance: true, canManageAllAgendas: true, status: 'active' });
    h.members.set(adminMemberId, { id: adminMemberId, clinicId, professionalId: adminMember.id, role: 'admin', canManageFinance: true, canManageAllAgendas: true, status: 'active' });
    h.members.set(psiMemberId, { id: psiMemberId, clinicId, professionalId: psiMember.id, role: 'psychologist', canManageFinance: false, canManageAllAgendas: false, status: 'active' });
    h.members.set(recepMemberId, { id: recepMemberId, clinicId, professionalId: recep.id, role: 'receptionist', canManageFinance: false, canManageAllAgendas: true, status: 'active' });

    // Cross-tenant IDOR target data belonging to owner
    const victimPatId = randomUUID();
    const victimApptId = randomUUID();
    const victimEvoId = randomUUID();
    const victimTplId = randomUUID();
    const victimHolidayId = randomUUID();
    const victimOverrideId = randomUUID();
    h.patients.set(victimPatId, { id: victimPatId, professionalId: owner.id, name: 'Paciente Sigiloso', phone: '11977776666', status: 'ACTIVE', createdAt: new Date(), updatedAt: new Date() });
    h.appointments.set(victimApptId, { id: victimApptId, professionalId: owner.id, patientId: victimPatId, startsAt: new Date('2026-12-28T13:00:00Z'), endsAt: new Date('2026-12-28T13:50:00Z'), status: AppointmentStatus.CONFIRMED, modality: AppointmentModality.ONLINE, createdAt: new Date(), updatedAt: new Date() });
    h.evolutions.set(victimEvoId, { id: victimEvoId, professionalId: owner.id, patientId: victimPatId, sessionDate: new Date('2026-12-20T00:00:00Z'), title: 'Evolução Sigilosa', content: 'enc-content', createdAt: new Date(), updatedAt: new Date() });
    h.docTemplates.set(victimTplId, { id: victimTplId, professionalId: owner.id, title: 'Modelo Privado', category: 'atestado', body: 'texto', isDefault: false, createdAt: new Date(), updatedAt: new Date() });
    h.holidays.set(victimHolidayId, { id: victimHolidayId, professionalId: owner.id, sourceKey: 'custom:1', date: new Date('2026-12-25T00:00:00Z'), name: 'Feriado Privado', isBlocked: true, scope: 'custom', createdAt: new Date(), updatedAt: new Date() });
    h.overrides.set(victimOverrideId, { id: victimOverrideId, professionalId: owner.id, date: new Date('2026-12-29T00:00:00Z'), type: AvailabilityOverrideType.BLOCKED, startTime: null, endTime: null, reason: 'Bloqueio Privado', createdAt: new Date(), updatedAt: new Date() });

    // Unrelated tenant attacker
    const attacker = h.makeProf({ email: 'attacker@example.com' });
    h.makeSub({ professionalId: attacker.id, planTier: 'solo', status: 'active' });

    const ownerCookie = h.createSessionCookie(owner.id);
    const adminCookie = h.createSessionCookie(adminMember.id);
    const psiCookie = h.createSessionCookie(psiMember.id);
    const recepCookie = h.createSessionCookie(recep.id);
    const attackerCookie = h.createSessionCookie(attacker.id);

    const app = await buildApp({ env: buildTestEnv(), prisma: h.prisma });
    try {
      // Admin CANNOT remove or alter owner
      expect((await app.inject({ method: 'DELETE', url: `/api/clinic/members/${ownerMemberId}`, headers: { cookie: adminCookie, origin: ORIGIN } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'PATCH', url: `/api/clinic/members/${ownerMemberId}`, headers: { cookie: adminCookie, origin: ORIGIN }, payload: { role: 'psychologist' } })).statusCode).toBe(403);
      expect(h.members.get(ownerMemberId).status).toBe('active');
      expect(h.members.get(ownerMemberId).role).toBe('owner');

      // Receptionist and psychologist CANNOT escalate or manage clinic/rooms/invites
      for (const cookie of [psiCookie, recepCookie]) {
        const selfId = cookie === psiCookie ? psiMemberId : recepMemberId;
        expect((await app.inject({ method: 'PATCH', url: `/api/clinic/members/${selfId}`, headers: { cookie, origin: ORIGIN }, payload: { role: 'admin', canManageFinance: true } })).statusCode).toBe(403);
        expect((await app.inject({ method: 'PUT', url: '/api/clinic', headers: { cookie, origin: ORIGIN }, payload: { name: 'Hackeada' } })).statusCode).toBe(403);
        expect((await app.inject({ method: 'POST', url: '/api/clinic/rooms', headers: { cookie, origin: ORIGIN }, payload: { name: 'Sala Hack' } })).statusCode).toBe(403);
        expect((await app.inject({ method: 'DELETE', url: `/api/clinic/rooms/${roomId}`, headers: { cookie, origin: ORIGIN } })).statusCode).toBe(403);
        expect((await app.inject({ method: 'POST', url: '/api/clinic/invites', headers: { cookie, origin: ORIGIN }, payload: { email: 'x@y.com' } })).statusCode).toBe(403);
        expect((await app.inject({ method: 'DELETE', url: `/api/clinic/members/${ownerMemberId}`, headers: { cookie, origin: ORIGIN } })).statusCode).toBe(403);
      }

      // Cross-tenant IDOR: attacker cannot read/modify/delete owner's records
      expect((await app.inject({ method: 'GET', url: `/api/panel/patients/${victimPatId}`, headers: { cookie: attackerCookie } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'PATCH', url: `/api/panel/patients/${victimPatId}`, headers: { cookie: attackerCookie, origin: ORIGIN }, payload: { name: 'Alterado' } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'DELETE', url: `/api/panel/appointments/${victimApptId}`, headers: { cookie: attackerCookie, origin: ORIGIN } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'PATCH', url: `/api/panel/evolutions/${victimEvoId}`, headers: { cookie: attackerCookie, origin: ORIGIN }, payload: { content: 'hack' } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'DELETE', url: `/api/panel/evolutions/${victimEvoId}`, headers: { cookie: attackerCookie, origin: ORIGIN } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'DELETE', url: `/api/panel/document-templates/${victimTplId}`, headers: { cookie: attackerCookie, origin: ORIGIN } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'DELETE', url: `/api/panel/holidays/${victimHolidayId}`, headers: { cookie: attackerCookie, origin: ORIGIN } })).statusCode).toBe(404);
      expect((await app.inject({ method: 'DELETE', url: `/api/panel/availability/overrides/${victimOverrideId}`, headers: { cookie: attackerCookie, origin: ORIGIN } })).statusCode).toBe(404);

      expect(h.patients.get(victimPatId).name).toBe('Paciente Sigiloso');
      expect(h.evolutions.has(victimEvoId)).toBe(true);
      expect(h.docTemplates.has(victimTplId)).toBe(true);
      expect(h.holidays.has(victimHolidayId)).toBe(true);
      expect(h.overrides.has(victimOverrideId)).toBe(true);

      // Stealth 404 on /admin and /api/admin/* for regular user AND clinic owner
      for (const cookie of [attackerCookie, ownerCookie]) {
        for (const url of ['/admin', '/api/admin/overview', '/api/admin/accounts', '/api/admin/subscriptions']) {
          const res = await app.inject({ method: 'GET', url, headers: { cookie } });
          expect(res.statusCode).toBe(404);
        }
      }
    } finally {
      await app.close();
    }
  });

  it('Vetor 6: confirma postgres sem porta exposta no docker-compose.yml e rotas dev/legadas desativadas', async () => {
    const composePath = path.resolve(process.cwd(), 'docker-compose.yml');
    const composeRaw = readFileSync(composePath, 'utf8');
    const postgresMatch = composeRaw.match(/\n  postgres:\n([\s\S]*?)(\n  [a-zA-Z0-9_-]+:|\nvolumes:|\nnetworks:|$)/);
    expect(postgresMatch).toBeTruthy();
    const postgresBlock = postgresMatch![1] ?? '';
    expect(postgresBlock).not.toMatch(/^\s*ports:/m);

    const h = createOffensiveHarness();
    const app = await buildApp({ env: buildTestEnv(), prisma: h.prisma });
    try {
      expect((await app.inject({ method: 'POST', url: '/api/dev/simulate-message', payload: {} })).statusCode).toBe(404);
      expect((await app.inject({ method: 'POST', url: '/api/dev/run-reminders', payload: {} })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: '/api/admin/professionals/teste/schedule', headers: { 'x-api-key': 'test-admin-api-key-super-secret' } })).statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });
});
