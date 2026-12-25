import {
  AvailabilityOverrideType,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { brHolidaysCatalogService } from '../src/services/br-holidays-catalog.service';
import { HolidaysService } from '../src/services/holidays.service';

const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_TOKEN_KEY = randomBytes(32).toString('hex');

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'http://127.0.0.1:3010',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
  });
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Dra. Helena Martins',
    slug: 'prof-a',
    email: 'helena@exemplo.com',
    googleSub: 'sub-a',
    avatarUrl: null,
    crp: '06/12345',
    whatsappInstance: null,
    phone: '5511999990001',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 0,
    bookingWindowDays: 400,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 100',
    defaultSessionPriceCents: 18000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    isBookingOpen: true,
    requireBookingApproval: false,
    calendarProvider: 'LOCAL',
    googleCalendarId: 'primary',
    googleCalendarConnected: false,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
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
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

interface StoredHolidayRow {
  id: string;
  professionalId: string;
  name: string;
  scope: string;
  uf: string | null;
  cityName: string | null;
  date: string | null;
  monthDay: string | null;
  isRecurringAnnual: boolean;
  isBlocked: boolean;
  isHidden: boolean;
  sourceKey: string;
  createdAt: Date;
  updatedAt: Date;
}

describe('Offline BR Holidays Catalog, Custom Holidays & Multi-tenant Isolation', () => {
  it('loads 27 UFs, searches cities accent-insensitively and previews state+municipal without national duplication', () => {
    const ufs = brHolidaysCatalogService.listUfs();
    expect(ufs).toHaveLength(27);
    expect(ufs.some((u) => u.uf === 'SP' && u.name === 'São Paulo')).toBe(true);

    const spCities = brHolidaysCatalogService.searchCities('SP', 'sao paulo');
    expect(spCities.length).toBeGreaterThan(0);
    expect(spCities[0]?.name).toBe('São Paulo');

    const campinasList = brHolidaysCatalogService.searchCities('SP', 'campinas');
    expect(campinasList[0]?.name).toBe('Campinas');

    const campinasPreview = brHolidaysCatalogService.getCatalogPreview('SP', 'Campinas', 2026);
    expect(campinasPreview).not.toBeNull();
    expect(campinasPreview!.stateHolidays.some((h) => h.monthDay === '07-09')).toBe(true);
    expect(campinasPreview!.municipalHolidays.some((h) => h.monthDay === '12-08')).toBe(true);
    // Consciência Negra (11-20), Sexta-feira Santa (04-03) and Corpus Christi (06-04) are handled by national engine
    const allPreviewDates = [
      ...campinasPreview!.stateHolidays,
      ...campinasPreview!.municipalHolidays,
    ].map((h) => h.date);
    expect(allPreviewDates).not.toContain('2026-11-20');
    expect(allPreviewDates).not.toContain('2026-04-03');
    expect(allPreviewDates).not.toContain('2026-06-04');

    const spPreview = brHolidaysCatalogService.getCatalogPreview('SP', 'São Paulo', 2026);
    expect(spPreview!.municipalHolidays.some((h) => h.monthDay === '01-25')).toBe(true);
  });

  it('supports idempotent import, replacement of previous locality, custom recurring/one-off holidays, hide/restore national, and strict tenant isolation', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-b',
    });

    const nextYear = new Date().getUTCFullYear() + 1;
    const spStateIso = `${nextYear}-07-09`;
    const spWeekday = new Date(`${spStateIso}T12:00:00.000Z`).getUTCDay() || 7;
    const campinasIso = `${nextYear}-12-08`;
    const campinasWeekday = new Date(`${campinasIso}T12:00:00.000Z`).getUTCDay() || 7;
    const nationalIso = `${nextYear}-11-20`;
    const nationalWeekday = new Date(`${nationalIso}T12:00:00.000Z`).getUTCDay() || 7;

    const storedHolidays: StoredHolidayRow[] = [];
    const overridesDb: Array<{
      id: string;
      professionalId: string;
      date: Date;
      type: AvailabilityOverrideType;
      startTime: string | null;
      endTime: string | null;
      reason: string | null;
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    const uniqueWeekdays = Array.from(new Set([spWeekday, campinasWeekday, nationalWeekday]));
    const rulesDb = [profA.id, profB.id].flatMap((pid) =>
      uniqueWeekdays.map((dayOfWeek) => ({
        id: `rule-${pid}-${dayOfWeek}`,
        professionalId: pid,
        dayOfWeek,
        startTime: '09:00',
        endTime: '11:00',
        isActive: true,
      })),
    );

    const matchWhere = (row: StoredHolidayRow, where: Record<string, unknown> = {}) => {
      if (where.id && row.id !== where.id) return false;
      if (where.professionalId && row.professionalId !== where.professionalId) return false;
      if (where.sourceKey) {
        if (typeof where.sourceKey === 'string' && row.sourceKey !== where.sourceKey) return false;
        if (
          typeof where.sourceKey === 'object' &&
          where.sourceKey !== null &&
          Array.isArray((where.sourceKey as { in?: string[] }).in) &&
          !(where.sourceKey as { in: string[] }).in.includes(row.sourceKey)
        ) {
          return false;
        }
      }
      if (where.scope) {
        if (typeof where.scope === 'string' && row.scope !== where.scope) return false;
        if (
          typeof where.scope === 'object' &&
          where.scope !== null &&
          Array.isArray((where.scope as { in?: string[] }).in) &&
          !(where.scope as { in: string[] }).in.includes(row.scope)
        ) {
          return false;
        }
      }
      if (where.isHidden !== undefined && row.isHidden !== where.isHidden) return false;
      return true;
    };

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          if (where.id === profA.id || where.slug === profA.slug) return profA;
          if (where.id === profB.id || where.slug === profB.slug) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      professionalHoliday: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> }) => {
          return storedHolidays.filter((r) => matchWhere(r, where));
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> }) => {
          return storedHolidays.find((r) => matchWhere(r, where)) ?? null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Omit<StoredHolidayRow, 'id' | 'createdAt' | 'updatedAt'> }) => {
          const row: StoredHolidayRow = {
            id: randomUUID(),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          storedHolidays.push(row);
          return row;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Partial<StoredHolidayRow> }) => {
          const row = storedHolidays.find((r) => r.id === where.id);
          if (!row) throw new Error('Not found');
          Object.assign(row, data, { updatedAt: new Date() });
          return row;
        }),
        upsert: vi.fn().mockImplementation(async ({
          where,
          create,
          update,
        }: {
          where: { professionalId_sourceKey: { professionalId: string; sourceKey: string } };
          create: Omit<StoredHolidayRow, 'id' | 'createdAt' | 'updatedAt'>;
          update: Partial<StoredHolidayRow>;
        }) => {
          const { professionalId, sourceKey } = where.professionalId_sourceKey;
          const existing = storedHolidays.find(
            (r) => r.professionalId === professionalId && r.sourceKey === sourceKey,
          );
          if (existing) {
            Object.assign(existing, update, { updatedAt: new Date() });
            return existing;
          }
          const created: StoredHolidayRow = {
            id: randomUUID(),
            ...create,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          storedHolidays.push(created);
          return created;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          const idx = storedHolidays.findIndex((r) => r.id === where.id);
          if (idx === -1) throw new Error('Not found');
          const [removed] = storedHolidays.splice(idx, 1);
          return removed;
        }),
        deleteMany: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> }) => {
          let count = 0;
          for (let i = storedHolidays.length - 1; i >= 0; i -= 1) {
            if (matchWhere(storedHolidays[i]!, where)) {
              storedHolidays.splice(i, 1);
              count += 1;
            }
          }
          return { count };
        }),
      },
      availabilityRule: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; dayOfWeek?: number } }) => {
          return rulesDb.filter(
            (r) =>
              r.professionalId === where.professionalId &&
              (where.dayOfWeek === undefined || r.dayOfWeek === where.dayOfWeek),
          );
        }),
      },
      availabilityOverride: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; type?: AvailabilityOverrideType; date?: Date } }) => {
          return overridesDb.filter((o) => {
            if (o.professionalId !== where.professionalId) return false;
            if (where.type && o.type !== where.type) return false;
            if (where.date instanceof Date) return o.date.getTime() === where.date.getTime();
            return true;
          });
        }),
        deleteMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; type?: AvailabilityOverrideType; date?: Date } }) => {
          let count = 0;
          for (let i = overridesDb.length - 1; i >= 0; i -= 1) {
            const o = overridesDb[i]!;
            if (o.professionalId !== where.professionalId) continue;
            if (where.type && o.type !== where.type) continue;
            if (where.date instanceof Date && o.date.getTime() !== where.date.getTime()) continue;
            overridesDb.splice(i, 1);
            count += 1;
          }
          return { count };
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: randomUUID(),
            professionalId: String(data.professionalId),
            date: data.date as Date,
            type: data.type as AvailabilityOverrideType,
            startTime: (data.startTime as string | null) ?? null,
            endTime: (data.endTime as string | null) ?? null,
            reason: (data.reason as string | null) ?? null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          overridesDb.push(created);
          return created;
        }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn().mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    } as unknown as PrismaClient;

    const holidaysService = new HolidaysService({
      prisma,
      disableExternalFetch: true,
    });
    const app = await buildApp({ env: makeEnv(), prisma, holidaysService });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Catalog endpoints
    const ufsRes = await app.inject({
      method: 'GET',
      url: '/api/panel/holidays/catalog/ufs',
      headers: { cookie: cookieA },
    });
    expect(ufsRes.statusCode).toBe(200);
    expect(ufsRes.json().ufs).toHaveLength(27);

    const citiesRes = await app.inject({
      method: 'GET',
      url: '/api/panel/holidays/catalog/cities?uf=SP&q=campinas',
      headers: { cookie: cookieA },
    });
    expect(citiesRes.statusCode).toBe(200);
    expect(citiesRes.json().cities[0]?.name).toBe('Campinas');

    // 2. Import SP / Campinas twice -> idempotent (no duplicates)
    const importPayload = {
      uf: 'SP',
      cityName: 'Campinas',
      items: [
        { scope: 'state', name: 'Revolução Constitucionalista', monthDay: '07-09', isRecurringAnnual: true },
        { scope: 'municipal', name: 'Nossa Senhora da Conceição', monthDay: '12-08', isRecurringAnnual: true },
      ],
    };
    const imp1 = await app.inject({
      method: 'POST',
      url: '/api/panel/holidays/import',
      headers: { cookie: cookieA },
      payload: importPayload,
    });
    expect(imp1.statusCode).toBe(200);
    expect(imp1.json().importedCount).toBe(2);

    const imp2 = await app.inject({
      method: 'POST',
      url: '/api/panel/holidays/import',
      headers: { cookie: cookieA },
      payload: importPayload,
    });
    expect(imp2.statusCode).toBe(200);
    expect(imp2.json().importedCount).toBe(0);
    expect(imp2.json().skippedCount).toBe(2);

    // 3. Prof A public booking blocks 07-09 and 12-08; Prof B stays open on both!
    const slotsASp = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${spStateIso}`,
    });
    expect(slotsASp.json().slots).toEqual([]);

    const slotsACampinas = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${campinasIso}`,
    });
    expect(slotsACampinas.json().slots).toEqual([]);

    const slotsBSp = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-b/slots?date=${spStateIso}`,
    });
    expect(slotsBSp.json().slots.map((s: { time: string }) => s.time)).toEqual(['09:00', '10:00']);

    // 4. Add custom recurring holiday for Prof A & replace locality (custom must be preserved!)
    const customRes = await app.inject({
      method: 'POST',
      url: '/api/panel/holidays/custom',
      headers: { cookie: cookieA },
      payload: {
        name: 'Recesso do consultório',
        date: `${nextYear}-03-18`,
        isRecurringAnnual: true,
        isBlocked: true,
      },
    });
    expect(customRes.statusCode).toBe(201);
    const customId = customRes.json().holiday.id as string;

    // Prof B cannot toggle or delete Prof A's custom holiday (404 isolation)
    const crossToggle = await app.inject({
      method: 'PATCH',
      url: `/api/panel/holidays/${customId}/toggle`,
      headers: { cookie: cookieB },
      payload: { isBlocked: false },
    });
    expect(crossToggle.statusCode).toBe(404);

    const crossDelete = await app.inject({
      method: 'DELETE',
      url: `/api/panel/holidays/${customId}`,
      headers: { cookie: cookieB },
    });
    expect(crossDelete.statusCode).toBe(404);

    // Replace Campinas with Rio de Janeiro -> state/municipal swapped, custom preserved
    const replaceRes = await app.inject({
      method: 'POST',
      url: '/api/panel/holidays/import',
      headers: { cookie: cookieA },
      payload: {
        uf: 'RJ',
        cityName: 'Rio de Janeiro',
        replacePreviousLocation: true,
        items: [
          { scope: 'municipal', name: 'Dia de São Sebastião', monthDay: '01-20', isRecurringAnnual: true },
        ],
      },
    });
    expect(replaceRes.statusCode).toBe(200);

    const listAAfterReplace = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear + 1}`,
      headers: { cookie: cookieA },
    });
    const listNames = (listAAfterReplace.json().holidays as Array<{ name: string }>).map((h) => h.name);
    expect(listNames).toContain('Dia de São Sebastião');
    expect(listNames).toContain('Recesso do consultório');
    expect(listNames).not.toContain('Nossa Senhora da Conceição');
    expect(listAAfterReplace.json().activeLocation).toEqual({ uf: 'RJ', cityName: 'Rio de Janeiro' });

    // 5. Toggle custom holiday open -> isOpen = true
    const toggleOpenRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/holidays/${customId}/toggle`,
      headers: { cookie: cookieA },
      payload: { isBlocked: false },
    });
    expect(toggleOpenRes.statusCode).toBe(200);
    expect(toggleOpenRes.json().isOpen).toBe(true);

    // 6. Hide & restore national holiday for Prof A only
    const hideRes = await app.inject({
      method: 'DELETE',
      url: `/api/panel/holidays/national:${nationalIso}`,
      headers: { cookie: cookieA },
    });
    expect(hideRes.statusCode).toBe(200);
    expect(hideRes.json().hidden).toBe(true);

    const slotsANatAfterHide = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${nationalIso}`,
    });
    expect(slotsANatAfterHide.json().slots.map((s: { time: string }) => s.time)).toEqual(['09:00', '10:00']);

    const slotsBNatStillBlocked = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-b/slots?date=${nationalIso}`,
    });
    expect(slotsBNatStillBlocked.json().slots).toEqual([]);

    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/panel/holidays/national:${nationalIso}/restore`,
      headers: { cookie: cookieA },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json().restored).toBe(true);

    const slotsANatAfterRestore = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${nationalIso}`,
    });
    expect(slotsANatAfterRestore.json().slots).toEqual([]);
  });

  it('supports multi-locality additive import, state deduplication, same-day municipals, selective removal, and state-only preview', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-b',
    });

    const nextYear = new Date().getUTCFullYear() + 1;
    const storedHolidays: StoredHolidayRow[] = [];

    const matchWhere = (row: StoredHolidayRow, where: Record<string, unknown> = {}) => {
      if (where.id) {
        if (typeof where.id === 'string' && row.id !== where.id) return false;
        if (
          typeof where.id === 'object' &&
          where.id !== null &&
          Array.isArray((where.id as { in?: string[] }).in) &&
          !(where.id as { in: string[] }).in.includes(row.id)
        ) {
          return false;
        }
      }
      if (where.professionalId && row.professionalId !== where.professionalId) return false;
      if (where.uf && row.uf !== where.uf) return false;
      if (where.sourceKey) {
        if (typeof where.sourceKey === 'string' && row.sourceKey !== where.sourceKey) return false;
        if (
          typeof where.sourceKey === 'object' &&
          where.sourceKey !== null &&
          Array.isArray((where.sourceKey as { in?: string[] }).in) &&
          !(where.sourceKey as { in: string[] }).in.includes(row.sourceKey)
        ) {
          return false;
        }
      }
      if (where.scope) {
        if (typeof where.scope === 'string' && row.scope !== where.scope) return false;
        if (
          typeof where.scope === 'object' &&
          where.scope !== null &&
          Array.isArray((where.scope as { in?: string[] }).in) &&
          !(where.scope as { in: string[] }).in.includes(row.scope)
        ) {
          return false;
        }
      }
      if (where.isHidden !== undefined && row.isHidden !== where.isHidden) return false;
      return true;
    };

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          if (where.id === profA.id || where.slug === profA.slug) return profA;
          if (where.id === profB.id || where.slug === profB.slug) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      professionalHoliday: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> }) =>
          storedHolidays.filter((r) => matchWhere(r, where)),
        ),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> }) =>
          storedHolidays.find((r) => matchWhere(r, where)) ?? null,
        ),
        create: vi.fn().mockImplementation(async ({ data }: { data: Omit<StoredHolidayRow, 'id' | 'createdAt' | 'updatedAt'> }) => {
          const row: StoredHolidayRow = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() };
          storedHolidays.push(row);
          return row;
        }),
        deleteMany: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> }) => {
          let count = 0;
          for (let i = storedHolidays.length - 1; i >= 0; i -= 1) {
            if (matchWhere(storedHolidays[i]!, where)) {
              storedHolidays.splice(i, 1);
              count += 1;
            }
          }
          return { count };
        }),
      },
      availabilityRule: { findMany: vi.fn().mockResolvedValue([]) },
      availabilityOverride: { findMany: vi.fn().mockResolvedValue([]) },
      appointment: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn().mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    } as unknown as PrismaClient;

    const holidaysService = new HolidaysService({ prisma, disableExternalFetch: true });
    const app = await buildApp({ env: makeEnv(), prisma, holidaysService });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. State-only preview without city
    const statePreview = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays/catalog/preview?uf=SP&year=${nextYear}`,
      headers: { cookie: cookieA },
    });
    expect(statePreview.statusCode).toBe(200);
    expect(statePreview.json().city).toBeNull();
    expect(statePreview.json().stateHolidays.some((h: { monthDay: string }) => h.monthDay === '07-09')).toBe(true);
    expect(statePreview.json().municipalHolidays).toEqual([]);

    // 2. Import Catanduva/SP (adds SP 07-09 + Catanduva municipals)
    const impCatanduva = await app.inject({
      method: 'POST',
      url: '/api/panel/holidays/import',
      headers: { cookie: cookieA },
      payload: {
        uf: 'SP',
        cityName: 'Catanduva',
        items: [
          { scope: 'state', name: 'Revolução Constitucionalista', monthDay: '07-09', isRecurringAnnual: true },
          { scope: 'municipal', name: 'Aniversário do município', monthDay: '04-14', isRecurringAnnual: true },
          { scope: 'municipal', name: 'São Domingos', monthDay: '08-08', isRecurringAnnual: true },
        ],
      },
    });
    expect(impCatanduva.statusCode).toBe(200);
    expect(impCatanduva.json().importedCount).toBe(3);

    // 3. Import Campinas/SP additively (SP 07-09 MUST be deduplicated -> skippedCount = 1!)
    const impCampinas = await app.inject({
      method: 'POST',
      url: '/api/panel/holidays/import',
      headers: { cookie: cookieA },
      payload: {
        uf: 'SP',
        cityName: 'Campinas',
        items: [
          { scope: 'state', name: 'Revolução Constitucionalista', monthDay: '07-09', isRecurringAnnual: true },
          { scope: 'municipal', name: 'Nossa Senhora da Conceição', monthDay: '12-08', isRecurringAnnual: true },
          // Same date and same name as Catanduva to prove two cities NEVER collide
          { scope: 'municipal', name: 'Aniversário do município', monthDay: '04-14', isRecurringAnnual: true },
        ],
      },
    });
    expect(impCampinas.statusCode).toBe(200);
    expect(impCampinas.json().importedCount).toBe(2);
    expect(impCampinas.json().skippedCount).toBe(1);

    // 4. Add a custom holiday & verify list has 1 SP state, 1 Natal, and BOTH 04-14 municipals
    await app.inject({
      method: 'POST',
      url: '/api/panel/holidays/custom',
      headers: { cookie: cookieA },
      payload: { name: 'Folga interna', date: `${nextYear}-05-19`, isRecurringAnnual: true, isBlocked: true },
    });

    const listRes = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieA },
    });
    const listBody = listRes.json();
    const listHolidays = listBody.holidays as Array<{ date: string; name: string; scope: string; cityName: string | null }>;
    expect(listHolidays.filter((h) => h.date === `${nextYear}-07-09`)).toHaveLength(1);
    expect(listHolidays.filter((h) => h.date === `${nextYear}-12-25`)).toHaveLength(1);
    const sameDayMunicipals = listHolidays.filter((h) => h.date === `${nextYear}-04-14` && h.scope === 'municipal');
    expect(sameDayMunicipals).toHaveLength(2);
    expect(sameDayMunicipals.map((h) => h.cityName).sort()).toEqual(['Campinas', 'Catanduva']);
    expect(listBody.activeLocations).toEqual([
      { scope: 'state', uf: 'SP', cityName: null, count: 1 },
      { scope: 'municipal', uf: 'SP', cityName: 'Campinas', count: 2 },
      { scope: 'municipal', uf: 'SP', cityName: 'Catanduva', count: 2 },
    ]);

    // Combined single-date helper preserves both names cleanly
    const combined = await holidaysService.getEffectiveHolidayByDate(profA.id, `${nextYear}-04-14`, prisma);
    expect(combined).not.toBeNull();
    expect(combined!.isBlocked).toBe(true);

    // 5. Selective location removal: tenant B cannot remove tenant A's locality
    const crossRemove = await app.inject({
      method: 'DELETE',
      url: '/api/panel/holidays/location',
      headers: { cookie: cookieB },
      payload: { scope: 'municipal', uf: 'SP', cityName: 'Catanduva' },
    });
    expect(crossRemove.statusCode).toBe(200);
    expect(crossRemove.json().removedCount).toBe(0);

    // Tenant A removes ONLY Catanduva/SP -> Campinas, SP state, national and custom survive!
    const removeCatanduva = await app.inject({
      method: 'DELETE',
      url: '/api/panel/holidays/location',
      headers: { cookie: cookieA },
      payload: { scope: 'municipal', uf: 'SP', cityName: 'Catanduva' },
    });
    expect(removeCatanduva.statusCode).toBe(200);
    expect(removeCatanduva.json().removedCount).toBe(2);

    const listAfterCatanduva = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieA },
    });
    const afterNames = (listAfterCatanduva.json().holidays as Array<{ name: string; cityName: string | null }>).map((h) => h.name);
    expect(afterNames).not.toContain('São Domingos');
    expect(afterNames).toContain('Nossa Senhora da Conceição');
    expect(afterNames).toContain('Revolução Constitucionalista');
    expect(afterNames).toContain('Folga interna');
    expect(afterNames).toContain('Natal');

    // Remove state SP -> Campinas municipal survives
    const removeSpState = await app.inject({
      method: 'DELETE',
      url: '/api/panel/holidays/location',
      headers: { cookie: cookieA },
      payload: { scope: 'state', uf: 'SP' },
    });
    expect(removeSpState.statusCode).toBe(200);
    expect(removeSpState.json().removedCount).toBe(1);
    const listAfterSp = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieA },
    });
    const afterSpNames = (listAfterSp.json().holidays as Array<{ name: string }>).map((h) => h.name);
    expect(afterSpNames).not.toContain('Revolução Constitucionalista');
    expect(afterSpNames).toContain('Nossa Senhora da Conceição');
  });

  it('renders clean Feriados subtab, openOverlay modal wiring, 2-column desktop grid, and inline toolbar without emojis', async () => {
    const prof = makeProfessional();
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const [htmlRes, appJsRes, baseCssRes] = await Promise.all([
      app.inject({ method: 'GET', url: '/painel', headers: { cookie } }),
      app.inject({ method: 'GET', url: '/panel-app.js?v=37' }),
      app.inject({ method: 'GET', url: '/panel-base.css?v=40' }),
    ]);

    expect(htmlRes.statusCode).toBe(200);
    expect(htmlRes.body).toContain('data-avail-pane="holidays">Feriados</button>');
    expect(htmlRes.body).toContain('id="holidays-import-open-btn"');
    expect(htmlRes.body).toContain('Importar localidades');
    expect(htmlRes.body).toContain('id="holidays-custom-open-btn"');
    expect(htmlRes.body).toContain('id="holidays-locations-bar"');
    expect(htmlRes.body).toContain('id="holidays-scope-filter"');
    expect(htmlRes.body).toContain('id="holidays-import-modal"');
    expect(htmlRes.body).toContain('id="holidays-custom-modal"');
    expect(htmlRes.body).toContain('id="him-replace-checkbox"');
    expect(htmlRes.body).toContain('id="hcm-recurring"');
    expect(htmlRes.body).toContain('id="hcm-blocked"');
    expect(htmlRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    expect(appJsRes.statusCode).toBe(200);
    expect(appJsRes.body).toContain('openOverlay(el.holidaysImportModal)');
    expect(appJsRes.body).toContain('closeOverlay(el.holidaysImportModal)');
    expect(appJsRes.body).toContain('attachModalBackdropClose(el.holidaysImportModal)');
    expect(appJsRes.body).toContain('openOverlay(el.holidaysCustomModal)');
    expect(appJsRes.body).toContain('closeOverlay(el.holidaysCustomModal)');
    expect(appJsRes.body).toContain('attachModalBackdropClose(el.holidaysCustomModal)');
    expect(appJsRes.body).toContain('/api/panel/holidays/location');

    expect(baseCssRes.statusCode).toBe(200);
    expect(baseCssRes.body).toMatch(/#holidays-list\.holidays-rows\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);[^}]*min-height:\s*0;/);
    expect(baseCssRes.body).toMatch(/\.holidays-subbar-right\s*\{[^}]*flex-wrap:\s*nowrap;/);
    expect(baseCssRes.body).toMatch(/#holidays-year-select,\s*\.holidays-year-select\s*\{[^}]*width:\s*auto;/);
  });
});
