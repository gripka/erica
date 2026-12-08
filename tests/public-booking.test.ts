import { Prisma, PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { DisabledWhatsAppProvider } from '../src/providers/whatsapp/disabled-whatsapp.provider';
import { createWhatsAppProvider } from '../src/providers/whatsapp/whatsapp.factory';

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'prof-uuid-1',
    name: 'Dra. Ana Silva',
    slug: 'psicologo-principal',
    whatsappInstance: 'psicologo-principal',
    phone: '5511999990000',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: 'LOCAL',
    googleCalendarId: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function buildTestEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    ENABLE_DEV_ROUTES: 'false',
    REMINDER_ENABLED: 'true',
  });
}

function createPrismaStub(options?: {
  professional?: Professional | null;
  rules?: Array<{ dayOfWeek: number; startTime: string; endTime: string; isActive: boolean }>;
  simulateDoubleBooking?: boolean;
}) {
  const professional =
    options && 'professional' in options
      ? options.professional
      : makeProfessional();

  const tomorrow = DateTime.now()
    .setZone('America/Sao_Paulo')
    .plus({ days: 2 })
    .startOf('day');
  const targetWeekday = tomorrow.weekday;

  const rules = options?.rules ?? [
    { dayOfWeek: targetWeekday, startTime: '09:00', endTime: '12:00', isActive: true },
  ];

  const createdAppointments: Array<Record<string, unknown>> = [];
  const upsertedPatients: Array<Record<string, unknown>> = [];

  const tx = {
    professional: {
      findUnique: vi.fn().mockResolvedValue(professional),
    },
    availabilityRule: {
      findMany: vi.fn().mockImplementation(async (args?: { where?: { dayOfWeek?: number } }) => {
        if (args?.where?.dayOfWeek !== undefined) {
          return rules.filter((r) => r.dayOfWeek === args.where?.dayOfWeek);
        }
        return rules;
      }),
    },
    availabilityOverride: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    appointment: {
      findMany: vi.fn().mockImplementation(async () =>
        createdAppointments.map((a) => ({
          startsAt: a.startsAt,
          endsAt: a.endsAt,
        })),
      ),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        if (options?.simulateDoubleBooking) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: '6.6.0',
          });
        }
        const record = {
          id: `appt-${createdAppointments.length + 1}`,
          googleEventId: null,
          ...data,
        };
        createdAppointments.push(record);
        return record;
      }),
    },
  };

  const prisma = {
    professional: {
      findFirst: vi.fn().mockImplementation(async (args?: { where?: { slug?: string } }) => {
        if (!professional || args?.where?.slug !== professional.slug) {
          return null;
        }
        return professional;
      }),
      findUnique: vi.fn().mockResolvedValue(professional),
    },
    availabilityRule: tx.availabilityRule,
    availabilityOverride: tx.availabilityOverride,
    appointment: tx.appointment,
    patient: {
      upsert: vi.fn().mockImplementation(async ({ create, update }: { create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const patient = {
          id: 'patient-uuid-1',
          ...create,
          ...update,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        upsertedPatients.push(patient);
        return patient;
      }),
    },
    $transaction: vi.fn().mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  } as unknown as PrismaClient;

  return {
    prisma,
    targetDateIso: tomorrow.toISODate()!,
    createdAppointments,
    upsertedPatients,
  };
}

describe('DisabledWhatsAppProvider', () => {
  it('creates disabled provider from env and acts as a safe no-op', async () => {
    const env = buildTestEnv();
    const provider = createWhatsAppProvider(env);
    expect(provider).toBeInstanceOf(DisabledWhatsAppProvider);

    await expect(
      provider.sendText('5511999998888', 'Teste'),
    ).resolves.toBeUndefined();
    expect(provider.parseWebhook({ event: 'MESSAGES_UPSERT' })).toBeNull();
  });
});

describe('Public booking API & web page', () => {
  it('returns only safe public professional fields without leaking internal data or phone', async () => {
    const { prisma } = createPrismaStub();
    const app = await buildApp({ env: buildTestEnv(), prisma });

    const res = await app.inject({
      method: 'GET',
      url: '/api/public/professionals/psicologo-principal',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.name).toBe('Dra. Ana Silva');
    expect(body.slug).toBe('psicologo-principal');
    expect(body.sessionDurationMinutes).toBe(50);
    expect(body.timezone).toBe('America/Sao_Paulo');
    expect(Array.isArray(body.availableWeekdays)).toBe(true);
    expect(Array.isArray(body.availableDays)).toBe(true);
    expect(body.availableDays.length).toBeGreaterThan(0);

    // Must not expose internal/sensitive fields
    expect(body.id).toBeUndefined();
    expect(body.phone).toBeUndefined();
    expect(body.whatsappInstance).toBeUndefined();
    expect(body.googleCalendarId).toBeUndefined();

    const notFoundRes = await app.inject({
      method: 'GET',
      url: '/api/public/professionals/nao-existe',
    });
    expect(notFoundRes.statusCode).toBe(404);
  });

  it('returns only free slots for a date and validates date format', async () => {
    const { prisma, targetDateIso } = createPrismaStub();
    const app = await buildApp({ env: buildTestEnv(), prisma });

    const badRes = await app.inject({
      method: 'GET',
      url: '/api/public/professionals/psicologo-principal/slots?date=invalid',
    });
    expect(badRes.statusCode).toBe(400);

    const okRes = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/psicologo-principal/slots?date=${targetDateIso}`,
    });
    expect(okRes.statusCode).toBe(200);
    const body = okRes.json();
    expect(body.date).toBe(targetDateIso);
    expect(body.slots.map((s: { time: string }) => s.time)).toEqual([
      '09:00',
      '10:00',
      '11:00',
    ]);
  });

  it('requires LGPD consent, books appointment with wa.me & Google Calendar URLs, and returns 409 on conflict', async () => {
    const { prisma, targetDateIso, createdAppointments, upsertedPatients } =
      createPrismaStub();
    const app = await buildApp({ env: buildTestEnv(), prisma });

    // Missing LGPD consent
    const missingLgpd = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Maria Oliveira',
        phone: '11988887777',
        lgpdConsent: false,
      },
    });
    expect(missingLgpd.statusCode).toBe(400);

    // Valid booking
    const createdRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Maria Oliveira',
        phone: '(11) 98888-7777',
        email: 'MARIA@Exemplo.com',
        lgpdConsent: true,
      },
    });

    expect(createdRes.statusCode).toBe(201);
    const createdBody = createdRes.json();
    expect(createdBody.appointment.time).toBe('09:00');
    expect(createdBody.appointment.professionalName).toBe('Dra. Ana Silva');
    expect(createdBody.appointment.patientName).toBe('Maria Oliveira');

    expect(createdBody.whatsappUrl).toMatch(
      /^https:\/\/wa\.me\/5511999990000\?text=/,
    );
    expect(decodeURIComponent(createdBody.whatsappUrl)).toContain(
      'Maria Oliveira',
    );
    expect(createdBody.googleCalendarUrl).toMatch(
      /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/,
    );

    expect(upsertedPatients[0]?.email).toBe('maria@exemplo.com');
    expect(createdAppointments[0]?.lgpdConsentAt).toBeInstanceOf(Date);

    // Booking same slot again returns 409 Conflict
    const conflictRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Outro Paciente',
        phone: '11977776666',
        lgpdConsent: true,
      },
    });
    expect(conflictRes.statusCode).toBe(409);
  });

  it('returns 409 when concurrent transaction triggers unique slot constraint (P2002)', async () => {
    const { prisma, targetDateIso } = createPrismaStub({
      simulateDoubleBooking: true,
    });
    const app = await buildApp({ env: buildTestEnv(), prisma });

    const res = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'João Santos',
        phone: '11966665555',
        lgpdConsent: true,
      },
    });

    expect(res.statusCode).toBe(409);
  });

  it('serves responsive HTML page at GET /agendar/:slug and 404 HTML for unknown slug', async () => {
    const { prisma } = createPrismaStub();
    const app = await buildApp({ env: buildTestEnv(), prisma });

    const okHtml = await app.inject({
      method: 'GET',
      url: '/agendar/psicologo-principal',
    });
    expect(okHtml.statusCode).toBe(200);
    expect(okHtml.headers['content-type']).toContain('text/html');
    expect(okHtml.body).toContain('Dra. Ana Silva');
    expect(okHtml.body).toContain('Confirmar no WhatsApp');
    expect(okHtml.body).toContain('Adicionar ao Google Calendar');

    const notFoundHtml = await app.inject({
      method: 'GET',
      url: '/agendar/nao-existe',
    });
    expect(notFoundHtml.statusCode).toBe(404);
    expect(notFoundHtml.headers['content-type']).toContain('text/html');
    expect(notFoundHtml.body).toContain('Agenda não encontrada');
  });
});
