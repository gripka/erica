import { Prisma, PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { maskEmail, parseValidBrazilianPhone } from '../src/lib/phone';
import { DisabledWhatsAppProvider } from '../src/providers/whatsapp/disabled-whatsapp.provider';
import { createWhatsAppProvider } from '../src/providers/whatsapp/whatsapp.factory';
import { computeBrazilNationalHolidaysFallback } from '../src/services/holidays.service';

function skipBrazilHolidays(dt: DateTime): DateTime {
  let cursor = dt.startOf('day');
  while (
    computeBrazilNationalHolidaysFallback(cursor.year).some(
      (h) => h.date === cursor.toISODate(),
    )
  ) {
    cursor = cursor.plus({ days: 1 });
  }
  return cursor;
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'prof-uuid-1',
    name: 'Dra. Ana Silva',
    slug: 'psicologo-principal',
    email: 'ana@exemplo.com',
    googleSub: 'sub-ana',
    avatarUrl: 'https://example.com/ana.jpg',
    crp: '06/123456',
    whatsappInstance: 'psicologo-principal',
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
    googleAccessTokenEnc: 'enc-access',
    googleRefreshTokenEnc: 'enc-refresh',
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: false,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 1000 - Conj. 42',
    defaultSessionPriceCents: null,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: null,
    approvedBy: null,
    displayName: null,
    headline: null,
    bio: null,
    publicEmail: null,
    avatarMode: overrides.avatarUrl === null ? 'initials' : 'google',
    avatarVersion: 0,
    profileCustomized: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function buildTestEnv(overrides: Partial<Record<string, string>> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    ENABLE_DEV_ROUTES: 'false',
    REMINDER_ENABLED: 'true',
    ...overrides,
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

  const tomorrow = skipBrazilHolidays(
    DateTime.now().setZone('America/Sao_Paulo').plus({ days: 2 }),
  );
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
      findUnique: vi.fn().mockImplementation(async (args: { where: { professionalId_phone?: { phone: string } } }) => {
        const phone = args.where.professionalId_phone?.phone;
        const found = upsertedPatients.find((p) => p.phone === phone);
        return found ?? null;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { professionalId_phone?: { phone: string } }; data: Record<string, unknown> }) => {
        const phone = where.professionalId_phone?.phone;
        const existingIdx = upsertedPatients.findIndex((p) => p.phone === phone);
        if (existingIdx < 0) {
          throw new Error('Patient not found');
        }
        const merged = {
          ...upsertedPatients[existingIdx],
          ...data,
          updatedAt: new Date(),
        };
        upsertedPatients[existingIdx] = merged;
        return merged;
      }),
      upsert: vi.fn().mockImplementation(async ({ create, update }: { create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const existingIdx = upsertedPatients.findIndex((p) => p.phone === create.phone);
        if (existingIdx >= 0) {
          const merged = {
            ...upsertedPatients[existingIdx],
            ...update,
            updatedAt: new Date(),
          };
          upsertedPatients[existingIdx] = merged;
          return merged;
        }
        const patient = {
          id: 'patient-uuid-1',
          cpf: null,
          birthDate: null,
          notes: null,
          preferredModality: null,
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
    expect(body.avatarUrl).toBe('https://example.com/ana.jpg');
    expect(body.crp).toBe('06/123456');
    expect(body.sessionDurationMinutes).toBe(50);
    expect(body.timezone).toBe('America/Sao_Paulo');
    expect(Array.isArray(body.availableWeekdays)).toBe(true);
    expect(Array.isArray(body.availableDays)).toBe(true);
    expect(body.availableDays.length).toBeGreaterThan(0);

    // Must not expose internal/sensitive fields
    expect(body.id).toBeUndefined();
    expect(body.phone).toBeUndefined();
    expect(body.email).toBeUndefined();
    expect(body.googleSub).toBeUndefined();
    expect(body.googleAccessTokenEnc).toBeUndefined();
    expect(body.googleRefreshTokenEnc).toBeUndefined();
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
    expect(okHtml.body).toContain('/\\D/g');
    expect(okHtml.body).not.toContain('.replace(/D/g');
    expect(okHtml.body).toContain('@view-transition');
    expect(okHtml.body).toContain('rel="preload" as="style"');
    expect(okHtml.body).not.toContain('vt-active');
    expect(okHtml.body).not.toContain('startViewTransition');
    expect(okHtml.body).toContain('transform: translateY(12px);');
    expect(okHtml.body).toContain('@keyframes bkCardReveal');
    expect(okHtml.body).toContain('animation: bkCardReveal 320ms var(--ease-out-expo) both;');
    expect(okHtml.body).toContain('animateBookingEnter');
    expect(okHtml.body).toContain('slot-stagger');
    expect(okHtml.body).toContain('--stagger-delay');
    expect(okHtml.body).toContain('i < 12');
    expect(okHtml.body).toContain('j * 25');
    expect((okHtml.body.match(/class="bk-cal-sk-cell bk-shimmer"/g) ?? []).length).toBe(35);

    const notFoundHtml = await app.inject({
      method: 'GET',
      url: '/agendar/nao-existe',
    });
    expect(notFoundHtml.statusCode).toBe(404);
    expect(notFoundHtml.headers['content-type']).toContain('text/html');
    expect(notFoundHtml.body).toContain('Agenda não encontrada');
  });

  it('validates BR phone/email helpers, removes patient-hint endpoint, prevents public overwrite, and enforces booking rate limit', async () => {
    expect(maskEmail('ga_gripka@gmail.com')).toBe('g***@gmail.com');
    expect(parseValidBrazilianPhone('+55 (11) 98888-7777')).toBe('5511988887777');
    expect(parseValidBrazilianPhone('12345')).toBeNull();

    const { prisma, targetDateIso, upsertedPatients } = createPrismaStub();
    const app = await buildApp({ env: buildTestEnv(), prisma });

    // Removed patient-hint endpoint returns 404 (prevents phone-based patient enumeration)
    const hintRes = await app.inject({
      method: 'GET',
      url: '/api/public/professionals/psicologo-principal/patient-hint?phone=11999991234',
    });
    expect(hintRes.statusCode).toBe(404);

    // First booking IN_PERSON with email -> saves clinicAddress and email
    const firstBooking = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Gabriel Silva',
        phone: '+55 (11) 98888-7777',
        email: 'ga_gripka@gmail.com',
        modality: 'IN_PERSON',
        lgpdConsent: true,
      },
    });
    expect(firstBooking.statusCode).toBe(201);
    const firstBody = firstBooking.json();
    expect(firstBody.appointment.modality).toBe('IN_PERSON');
    expect(firstBody.appointment.clinicAddress).toBe('Av. Paulista, 1000 - Conj. 42');
    expect(firstBody.appointment.meetingUrl).toBeNull();
    expect(decodeURIComponent(firstBody.whatsappUrl)).toContain('Presencial');
    expect(decodeURIComponent(firstBody.whatsappUrl)).toContain('Av. Paulista, 1000 - Conj. 42');
    expect(firstBody.googleCalendarUrl).toContain('location=Av.+Paulista');

    // Second booking by same phone with different name/email must NEVER overwrite registered patient name/email
    const secondBooking = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '10:00',
        name: 'Nome Alterado Anônimo',
        phone: '(11) 98888-7777',
        email: 'impostor@exemplo.com',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(secondBooking.statusCode).toBe(201);
    expect(upsertedPatients[0]?.name).toBe('Gabriel Silva');
    expect(upsertedPatients[0]?.email).toBe('ga_gripka@gmail.com');

    // Invalid phone rejected with 400
    const badPhone = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '11:00',
        name: 'Teste',
        phone: '11999',
        lgpdConsent: true,
      },
    });
    expect(badPhone.statusCode).toBe(400);

    // Booking creation rate limit (10 per 10 min per IP+slug) returns 429 + retry-after
    for (let i = 0; i < 8; i += 1) {
      await app.inject({
        method: 'POST',
        url: '/api/public/professionals/psicologo-principal/appointments',
        payload: {
          date: targetDateIso,
          time: '09:00',
          name: 'Rate Limit Check',
          phone: '11999998888',
          modality: 'ONLINE',
          lgpdConsent: true,
        },
      });
    }
    const rateLimited = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Rate Limit Blocked',
        phone: '11999998888',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(rateLimited.statusCode).toBe(429);
    expect(rateLimited.headers['retry-after']).toBeDefined();
  });

  it('renders syntactically valid JS, all referenced DOM IDs, proper month casing, and lightweight HTML header load', async () => {
    const { prisma } = createPrismaStub();
    const app = await buildApp({ env: buildTestEnv(), prisma });

    const htmlRes = await app.inject({
      method: 'GET',
      url: '/agendar/psicologo-principal',
    });
    expect(htmlRes.statusCode).toBe(200);
    const html = htmlRes.body;

    // Lightweight HTML load should not query availability rules/overrides redundantly
    expect(prisma.availabilityRule.findMany).not.toHaveBeenCalled();
    expect(prisma.availabilityOverride.findMany).not.toHaveBeenCalled();

    // Month header casing fix ("Dezembro de 2026", not "Dezembro De 2026")
    expect(html).not.toMatch(/\.cal-month\s*\{[^}]*text-transform:\s*capitalize/);
    expect(html).toContain("'Janeiro'");
    expect(html).toContain("'Dezembro'");
    expect(html).toContain("+ ' de ' + year");

    // Clean Brazilian Portuguese UI labels (no leaked English/technical codes or redundant parens)
    expect(html).toContain('Situação');
    expect(html).toContain('id="slots-tz-sub"');
    expect(html).toContain('Horários no fuso do profissional.');
    expect(html).toContain('formatTimezoneLabel');
    expect(html).toContain('Entrar no Google Meet');
    expect(html).toContain('WhatsApp com DDD *');
    expect(html).not.toContain('Horários no fuso de Brasília (America/Sao_Paulo)');
    expect(html).not.toContain('Horário local America/Sao_Paulo');
    expect(html).not.toContain('Entrar na sala (Google Meet)');
    expect(html).not.toContain('WhatsApp (com DDD)');
    expect(html).not.toContain('>Status<');
    expect(html).not.toContain('patient-hint');
    expect(html).toContain('overflow-x: clip');
    expect(html).toContain('@media (max-width: 768px)');
    expect(html).toContain('@media (max-width: 480px)');
    expect(html).toContain('repeat(7, minmax(0, 1fr))');
    expect(html).toContain('min-height: 44px');
    expect(html).toContain('flex-direction: column');

    // Extract and compile all <script> blocks
    const scripts = Array.from(
      html.matchAll(/<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/g),
    ).map((m) => m[1]!);
    expect(scripts.length).toBeGreaterThan(0);
    for (const scriptContent of scripts) {
      expect(() => new Function(scriptContent)).not.toThrow();
    }

    // Verify every document.getElementById('...') exists in the HTML
    const idsInHtml = new Set(
      Array.from(html.matchAll(/\sid="([^"]+)"/g)).map((m) => m[1]!),
    );
    const referencedIds = Array.from(
      html.matchAll(/document\.getElementById\('([^']+)'\)/g),
    ).map((m) => m[1]!);
    expect(referencedIds.length).toBeGreaterThan(0);
    for (const id of referencedIds) {
      expect(idsInHtml.has(id)).toBe(true);
    }
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('color-scheme: light only');
    expect(html).toContain('font-variant-numeric: tabular-nums');
    expect(html).toContain('@media (prefers-reduced-motion: reduce)');
    expect(html).toContain('@media (hover: hover) and (pointer: fine)');
    expect(html).toContain('@keyframes bookingFadeSlide');
    expect(html).toContain('@keyframes bkMonthSlideNext');
    expect(html).toContain('@keyframes bkMonthSlidePrev');
    expect(html).toContain('@keyframes bkStepForward');
    expect(html).toContain('@keyframes bkStepBack');
    expect(html).toContain('@keyframes bkDaySelect');
    expect(html).toContain('@keyframes bkSlotEnter');
    expect(html).toContain('@keyframes bkFieldShake');
    expect(html).toContain('@keyframes bkCheckDraw');
    expect(html).toContain('--ease-spring');
    expect(html).toContain('bk-check-path');
    expect(html).toContain('bk-btn-spinner');
    expect(html).toContain('summary-chip-sticky');
    expect(html).toContain('id="empty-back-to-date"');
    expect(html).toContain('aria-busy');
    expect(html).toContain('month-switching');
    expect(html).not.toContain('localStorage');
    expect(html).not.toContain('sessionStorage');
    const bookingMarkupWithoutScripts = html.replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      '',
    );
    expect(bookingMarkupWithoutScripts).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).toContain('id="booking-review-card"');
    expect(html).toContain('id="rev-prof"');
    expect(html).toContain('id="rev-date"');
    expect(html).toContain('id="rev-time"');
    expect(html).toContain('id="rev-modality"');
    expect(html).toContain('Resumo antes de confirmar');
    expect(html).toContain('updateBookingReview');
    expect(html).toContain('isSubmitting');
    expect(html).toContain(
      '<span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>',
    );
    expect(html).toContain('const leadingBlanks = firstDay.getUTCDay();');
    expect(html).not.toContain('jsWeekday === 0 ? 6');
    expect(html).toMatch(/\.cal-grid\s*\{[^}]*min-height:\s*294px/);
    expect(html).toMatch(/#step-1\s*\{\s*min-height:\s*386px/);
    expect(html).toMatch(/\.bk-cal-skeleton\s*\{[^}]*min-height:\s*386px/);

    // Zero decorative emojis & minimalist inline SVG icons
    expect(html).toContain('stroke-width="1.75"');
    expect(html).not.toContain('⏳');
    expect(html).not.toContain('&#10003;');
    expect(html).not.toContain('&#128197;');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    // SSR Open Graph & Twitter Card metadata 100% focused on the patient (no SaaS pitch)
    expect(html).toContain('<meta name="description" content="');
    expect(html).toContain('<meta property="og:type" content="website" />');
    expect(html).toContain('<meta property="og:site_name" content="Dra. Ana Silva" />');
    expect(html).toContain('<meta property="og:locale" content="pt_BR" />');
    expect(html).toContain('<meta property="og:url" content="https://vernapsi.com.br/agendar/psicologo-principal" />');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).toContain('<meta property="og:title" content="Agendar consulta — Dra. Ana Silva" />');
    expect(html).toContain('<meta property="og:description" content="Escolha o melhor horário para sua consulta com Dra. Ana Silva');
    expect(html).toMatch(/<meta property="og:image" content="https:\/\/vernapsi\.com\.br\/agendar\/psicologo-principal\/og-image\.png\?v=[a-f0-9]{10}" \/>/);
    expect(html).not.toContain('content="https://vernapsi.com.br/og-image.png"');
    expect(html).toContain('<meta property="og:image:type" content="image/png" />');
    expect(html).toContain('<meta property="og:image:width" content="1200" />');
    expect(html).toContain('<meta property="og:image:height" content="630" />');
    expect(html).toContain('<meta property="og:image:alt" content="Agendamento com Dra. Ana Silva" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).not.toContain('ana@exemplo.com');
    expect(html).not.toContain('5511999990000');

    // Non-existent slug uses neutral metadata with no SaaS pitch and no professional leak
    const notFoundRes = await app.inject({
      method: 'GET',
      url: '/agendar/slug-inexistente',
    });
    expect(notFoundRes.statusCode).toBe(404);
    expect(notFoundRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(notFoundRes.body).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(notFoundRes.body).toContain('<meta property="og:title" content="Agenda não encontrada" />');
    expect(notFoundRes.body).toContain('<meta property="og:site_name" content="Agendamento" />');
    expect(notFoundRes.body).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(notFoundRes.body).not.toContain('Dra. Ana Silva');
  });

  it('creates PENDING booking without Meet and reserves slot when requireBookingApproval is true', async () => {
    const prof = makeProfessional({ requireBookingApproval: true });
    const { prisma, targetDateIso, createdAppointments } = createPrismaStub({
      professional: prof,
    });
    const app = await buildApp({ env: buildTestEnv(), prisma });

    const pendingRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Clara Mendes',
        phone: '11988887777',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });

    expect(pendingRes.statusCode).toBe(201);
    const body = pendingRes.json();
    expect(body.requiresApproval).toBe(true);
    expect(body.appointment.status).toBe('PENDING');
    expect(body.appointment.meetingUrl).toBeNull();
    expect(decodeURIComponent(body.whatsappUrl)).toContain('pedido de agendamento');
    expect(createdAppointments[0]?.status).toBe('PENDING');

    // Slot is reserved while PENDING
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

  it('propagates customized displayName, headline, bio, custom avatar, intake header, and publicEmail Reply-To without exposing Google login email', async () => {
    const prof = makeProfessional({
      name: 'Conta Google Pessoal',
      displayName: 'Dra. Camila Duarte',
      headline: 'Psicóloga Clínica • Psicoterapia Breve',
      bio: 'Atendimento humanizado para ansiedade e transições de vida.',
      crp: '06/778899',
      email: 'pessoal.privado@gmail.com',
      publicEmail: 'consultorio@camiladuarte.com.br',
      avatarMode: 'custom',
      avatarVersion: 4,
      profileCustomized: true,
      requireBookingApproval: false,
    });

    const sentEmails: Array<{ to: string; replyTo?: string; fromName?: string; subject: string }> = [];
    const emailProvider = {
      name: 'mock',
      sendEmail: vi.fn().mockImplementation(async (input) => {
        sentEmails.push(input);
        return { sent: true, messageId: 'msg-custom-1' };
      }),
    };

    const { prisma, targetDateIso } = createPrismaStub({ professional: prof });
    (prisma as unknown as Record<string, unknown>).patientIntakeToken = {
      findUnique: vi.fn().mockResolvedValue({
        id: 'tok-1',
        usedAt: null,
        expiresAt: new Date(Date.now() + 86_400_000),
        professional: prof,
        patient: { name: 'João Pedro', socialName: null },
      }),
    };

    const app = await buildApp({
      env: buildTestEnv({ EMAIL_PROVIDER: 'log' }),
      prisma,
      emailProvider,
    });

    // 1. Public booking profile API & SSR page propagate displayName, headline, bio, and custom avatar
    const pubJsonRes = await app.inject({
      method: 'GET',
      url: '/api/public/professionals/psicologo-principal',
    });
    expect(pubJsonRes.statusCode).toBe(200);
    expect(pubJsonRes.json()).toMatchObject({
      name: 'Dra. Camila Duarte',
      displayName: 'Dra. Camila Duarte',
      headline: 'Psicóloga Clínica • Psicoterapia Breve',
      bio: 'Atendimento humanizado para ansiedade e transições de vida.',
      avatarUrl: '/avatars/psicologo-principal?v=4',
      avatarMode: 'custom',
      initials: 'CD',
      crp: '06/778899',
    });

    const pubPageRes = await app.inject({
      method: 'GET',
      url: '/agendar/psicologo-principal',
    });
    expect(pubPageRes.statusCode).toBe(200);
    expect(pubPageRes.body).toContain('Dra. Camila Duarte');
    expect(pubPageRes.body).not.toContain('Conta Google Pessoal');
    const pubMarkupOnly = pubPageRes.body.replace(/<script[\s\S]*?<\/script>/gi, '');
    expect(pubMarkupOnly).not.toMatch(/\son[a-z]+\s*=/i);
    expect(pubPageRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);

    // 2. Online anamnesis (/api/public/intake/:token) propagates displayName, headline, CRP, and avatar
    const intakeRes = await app.inject({
      method: 'GET',
      url: '/api/public/intake/token-valido-1234567890abcdef',
    });
    expect(intakeRes.statusCode).toBe(200);
    expect(intakeRes.json()).toMatchObject({
      professionalName: 'Dra. Camila Duarte',
      professionalCrp: '06/778899',
      professionalHeadline: 'Psicóloga Clínica • Psicoterapia Breve',
      professionalAvatarUrl: '/avatars/psicologo-principal?v=4',
      professionalInitials: 'CD',
    });

    // 3. Confirmed booking email uses publicEmail as Reply-To (for patient) and notifies professional via publicEmail — never leaking Google login email
    const bookRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/psicologo-principal/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Marina Costa',
        phone: '11988887777',
        email: 'marina@exemplo.com',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(bookRes.statusCode).toBe(201);
    expect(bookRes.json().appointment.professionalName).toBe('Dra. Camila Duarte');
    expect(sentEmails).toHaveLength(2);
    const patientEmail = sentEmails.find((e) => e.to === 'marina@exemplo.com');
    const profAlertEmail = sentEmails.find((e) => e.to === 'consultorio@camiladuarte.com.br');
    expect(patientEmail).toBeDefined();
    expect(patientEmail?.replyTo).toBe('consultorio@camiladuarte.com.br');
    expect(patientEmail?.replyTo).not.toBe('pessoal.privado@gmail.com');
    expect(patientEmail?.fromName).toBe('Dra. Camila Duarte');
    expect(profAlertEmail).toBeDefined();
    expect(profAlertEmail?.to).not.toBe('pessoal.privado@gmail.com');
  });

  it('sends pending booking request alerts to professional (fallback to Google login email) and patient (never leaking Google login email in Reply-To)', async () => {
    const profPending = makeProfessional({
      slug: 'dra-pendente',
      requireBookingApproval: true,
      email: 'login.privado@gmail.com',
      publicEmail: null,
      displayName: 'Dra. Helena Rocha',
    });
    const { prisma, targetDateIso } = createPrismaStub({ professional: profPending });
    const sentEmails: Array<{ to: string; replyTo?: string; subject: string; text: string; html?: string }> = [];
    const emailProvider = {
      name: 'mock',
      sendEmail: vi.fn().mockImplementation(async (input: { to: string; replyTo?: string; subject: string; text: string; html?: string }) => {
        sentEmails.push(input);
        return { sent: true, messageId: `req-${sentEmails.length}` };
      }),
    };

    const app = await buildApp({
      env: buildTestEnv({ APP_BASE_URL: 'https://vernapsi.com.br', EMAIL_PROVIDER: 'log' }),
      prisma,
      emailProvider,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/dra-pendente/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Rafael Lima',
        phone: '11977776666',
        email: 'rafael@exemplo.com',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().requiresApproval).toBe(true);
    expect(res.json().appointment.status).toBe('PENDING');

    expect(sentEmails).toHaveLength(2);
    const profMail = sentEmails.find((e) => e.to === 'login.privado@gmail.com');
    const patientMail = sentEmails.find((e) => e.to === 'rafael@exemplo.com');

    expect(profMail).toBeDefined();
    expect(profMail?.subject).toBe('Nova solicitação de agendamento — Rafael Lima');
    expect(profMail?.html).toContain('https://vernapsi.com.br/painel/pedidos');
    expect(profMail?.replyTo).toBe('suporte@vernapsi.com.br');

    expect(patientMail).toBeDefined();
    expect(patientMail?.subject).toBe('Solicitação de agendamento recebida — Dra. Helena Rocha');
    expect(patientMail?.replyTo).toBe('suporte@vernapsi.com.br');
    expect(patientMail?.replyTo).not.toBe('login.privado@gmail.com');
    expect(patientMail?.text).not.toContain('login.privado@gmail.com');
    expect(patientMail?.text).not.toContain('meet.google.com');
  });
});
