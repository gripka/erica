import { AppointmentModality, AppointmentStatus, PrismaClient, Professional } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv } from '../src/config/env';
import {
  decryptClinicalEnvelope,
  encryptClinicalEnvelope,
  encryptClinicalText,
  resolveClinicalEncryptionKeys,
  signToken,
} from '../src/lib/crypto';
import {
  DEFAULT_ANAMNESIS_TEMPLATES,
  extractEvolutionStructure,
} from '../src/modules/clinical/anamnesis-templates';
import { ClinicalRoutineService } from '../src/modules/clinical/clinical-routine.service';
import { PackagesService } from '../src/modules/packages/packages.service';
import { renderPanelPage } from '../src/modules/panel/panel.page';

const TEST_SESSION_SECRET = 'test-session-secret-stage24-32chars!!';
const CLINICAL_KEY = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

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
    CLINICAL_DATA_ENCRYPTION_KEY: CLINICAL_KEY,
    ADMIN_API_KEY: 'test-admin-key',
    PRIVACY_CONTACT_EMAIL: 'contato@vernapsi.com.br',
  } as AppEnv;
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: overrides.id ?? randomUUID(),
    name: overrides.name ?? 'Dra. Clara Mendes',
    displayName: overrides.displayName ?? 'Dra. Clara Mendes',
    headline: null,
    bio: null,
    slug: overrides.slug ?? `clara-${Math.random().toString(36).slice(2, 7)}`,
    email: overrides.email ?? `clara-${Math.random().toString(36).slice(2, 7)}@exemplo.com`,
    publicEmail: null,
    googleSub: overrides.googleSub ?? `sub-${Math.random().toString(36).slice(2, 7)}`,
    avatarUrl: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    crp: overrides.crp ?? '08/12345',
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
    clinicAddress: 'Rua das Flores, 50 - Curitiba/PR',
    defaultSessionPriceCents: overrides.defaultSessionPriceCents ?? 20000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    chargeNoShowByDefault: false,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: new Date(),
    approvedBy: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Professional;
}

function makeAuthCookie(professionalId: string, sessionId = randomUUID()): string {
  const token = signToken(
    { sid: sessionId, pid: professionalId, iat: Date.now() },
    TEST_SESSION_SECRET,
  );
  return `agenda_session=${token}`;
}

describe('Rotina clínica e sessões (Stage 24)', () => {
  it('extracts only heading lines from clinical evolutions without leaking narrative prose', () => {
    const raw = `
      <h3>Demanda e queixa</h3>
      <p>Paciente relatou crise de ansiedade grave durante reunião com o chefe.</p>
      <h2>Intervenções realizadas</h2>
      <p>Aplicada técnica de respiração diafragmática e reestruturação cognitiva.</p>
      <h3>Plano terapêutico:</h3>
      <p>Manter diário de pensamentos até próxima quinta-feira.</p>
      Encaminhamentos:
      Avaliar retorno psiquiátrico.
    `;
    const structure = extractEvolutionStructure(raw);
    expect(structure).toContain('Demanda e queixa');
    expect(structure).toContain('Intervenções realizadas');
    expect(structure).toContain('Plano terapêutico');
    expect(structure).toContain('Encaminhamentos');
    expect(structure).not.toContain('ansiedade grave');
    expect(structure).not.toContain('respiração diafragmática');
    expect(structure).not.toContain('diário de pensamentos');
    expect(structure).not.toContain('psiquiátrico');
  });

  it('encrypts clinical envelopes with AES-256-GCM and enforces AAD isolation', () => {
    const env = makeEnv();
    const keys = resolveClinicalEncryptionKeys(env);
    const secret = 'Anotação sensível da sessão de Maria — sigilo CFP';
    const sealed = encryptClinicalEnvelope(secret, keys.primaryKey, 'prof-owner');
    expect(sealed.ciphertext).not.toContain('Maria');
    expect(sealed.iv.length).toBeGreaterThan(8);
    expect(sealed.tag.length).toBeGreaterThan(8);

    const opened = decryptClinicalEnvelope(sealed, keys.primaryKey, {
      aad: 'prof-owner',
      fallbackKeys: keys.fallbackKeys,
    });
    expect(opened).toBe(secret);

    expect(() =>
      decryptClinicalEnvelope(sealed, keys.primaryKey, {
        aad: 'other-prof',
        fallbackKeys: keys.fallbackKeys,
      }),
    ).toThrow();
  });

  it('consumes package sessions on COMPLETED/billed NO_SHOW and grants +1 replacement credit on excused NO_SHOW idempotently', async () => {
    const pkgId = randomUUID();
    const profId = randomUUID();
    const patId = randomUUID();
    const appt1 = randomUUID();
    const appt2 = randomUUID();
    const appt3 = randomUUID();

    const pkgState: any = {
      id: pkgId,
      professionalId: profId,
      patientId: patId,
      name: 'Pacote Mensal 2 sessões',
      totalSessions: 2,
      usedSessions: 0,
      replacementCredits: 0,
      validUntil: new Date('2027-01-31T00:00:00Z'),
      totalPriceCents: 40000,
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      paidAt: new Date(),
      status: 'ACTIVE',
      notes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const events: any[] = [];

    const prismaMock: any = {
      patientPackage: {
        findFirst: vi.fn(async ({ where }: any) =>
          where.id === pkgId || (where.patientId === patId && where.status === 'ACTIVE')
            ? { ...pkgState }
            : null,
        ),
        findMany: vi.fn(async () => [{ ...pkgState }]),
        update: vi.fn(async ({ data }: any) => {
          Object.assign(pkgState, data);
          return { ...pkgState };
        }),
        updateMany: vi.fn(async ({ data }: any) => {
          Object.assign(pkgState, data);
          return { count: 1 };
        }),
      },
      patientPackageEvent: {
        findFirst: vi.fn(async ({ where }: any) => {
          const allowedTypes =
            typeof where.eventType === 'string'
              ? [where.eventType]
              : Array.isArray(where.eventType?.in)
                ? where.eventType.in
                : [];
          return (
            events.find(
              (e) =>
                e.packageId === where.packageId &&
                e.appointmentId === where.appointmentId &&
                allowedTypes.includes(e.eventType),
            ) ?? null
          );
        }),
        create: vi.fn(async ({ data }: any) => {
          const ev = { id: randomUUID(), ...data, createdAt: new Date() };
          events.push(ev);
          return ev;
        }),
      },
    };

    const service = new PackagesService(prismaMock as PrismaClient);

    // 1. Excused NO_SHOW grants +1 replacement credit
    const g1 = await service.grantReplacementCredit(prismaMock, {
      professionalId: profId,
      appointmentId: appt1,
      packageId: pkgId,
    });
    expect(g1).toEqual({
      packageId: pkgId,
      replacementCredits: 1,
    });
    expect(pkgState.usedSessions).toBe(0);
    expect(pkgState.replacementCredits).toBe(1);

    // Idempotent retry on same appointment
    const g1Repeat = await service.grantReplacementCredit(prismaMock, {
      professionalId: profId,
      appointmentId: appt1,
      packageId: pkgId,
    });
    expect(g1Repeat?.replacementCredits).toBe(1);
    expect(pkgState.replacementCredits).toBe(1);

    // 2. First COMPLETED consumes 1 session
    const c1 = await service.consumeForAppointment(prismaMock, {
      professionalId: profId,
      patientId: patId,
      appointmentId: appt2,
      preferredPackageId: pkgId,
      note: 'Sessão realizada',
    });
    expect(c1?.usedSessions).toBe(1);
    expect(pkgState.status).toBe('ACTIVE');

    // Idempotent retry does not double-consume
    const c1Repeat = await service.consumeForAppointment(prismaMock, {
      professionalId: profId,
      patientId: patId,
      appointmentId: appt2,
      preferredPackageId: pkgId,
    });
    expect(c1Repeat).toBeNull();
    expect(pkgState.usedSessions).toBe(1);

    // 3. Second session (NO_SHOW billed) consumes regular slot 2/2 (replacement credit still keeps package ACTIVE)
    const c2 = await service.consumeForAppointment(prismaMock, {
      professionalId: profId,
      patientId: patId,
      appointmentId: appt3,
      preferredPackageId: pkgId,
      note: 'Falta cobrada',
    });
    expect(c2?.usedSessions).toBe(2);
    expect(pkgState.status).toBe('ACTIVE');

    // 4. Third session uses the replacement credit and completes the package
    const appt4 = randomUUID();
    const c3 = await service.consumeForAppointment(prismaMock, {
      professionalId: profId,
      patientId: patId,
      appointmentId: appt4,
      preferredPackageId: pkgId,
      note: 'Sessão de reposição',
    });
    expect(c3?.usedReplacementCredit).toBe(true);
    expect(c3?.replacementCredits).toBe(0);
    expect(pkgState.status).toBe('COMPLETED');
    expect(events.length).toBe(4);
  });

  it('encrypts quick drafts, promotes to evolution, seeds default anamnesis templates, and returns headings-only structure', async () => {
    const env = makeEnv();
    const keys = resolveClinicalEncryptionKeys(env);
    const profId = randomUUID();
    const patId = randomUUID();
    const apptId = randomUUID();

    let apptRow: any = {
      id: apptId,
      professionalId: profId,
      patientId: patId,
      startsAt: new Date('2026-12-22T14:00:00Z'),
      professional: { timezone: 'America/Sao_Paulo' },
      quickDraftCiphertext: null,
      quickDraftIv: null,
      quickDraftTag: null,
      quickDraftUpdatedAt: null,
    };
    const templates: any[] = [];
    const anamneses: any[] = [];
    const evolutions: any[] = [];

    const prismaMock: any = {
      appointment: {
        findFirst: vi.fn(async ({ where }: any) =>
          where.id === apptId && where.professionalId === profId ? { ...apptRow } : null,
        ),
        updateMany: vi.fn(async ({ data }: any) => {
          Object.assign(apptRow, data);
          return { count: 1 };
        }),
      },
      clinicalEvolution: {
        create: vi.fn(async ({ data }: any) => {
          const row = { id: randomUUID(), ...data, createdAt: new Date() };
          evolutions.push(row);
          return row;
        }),
        findFirst: vi.fn(async () => evolutions[evolutions.length - 1] ?? null),
      },
      anamnesisTemplate: {
        findMany: vi.fn(async ({ where }: any) => {
          if (where?.professionalId === null) {
            return templates.filter((t) => t.professionalId === null);
          }
          return templates.filter(
            (t) => t.isActive && (t.professionalId === null || t.professionalId === profId),
          );
        }),
        create: vi.fn(async ({ data }: any) => {
          const row = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() };
          templates.push(row);
          return row;
        }),
        findFirst: vi.fn(async ({ where }: any) =>
          templates.find(
            (t) => t.id === where.id && t.professionalId === where.professionalId,
          ) ?? null,
        ),
        update: vi.fn(async ({ where, data }: any) => {
          const found = templates.find((t) => t.id === where.id);
          Object.assign(found, data);
          return found;
        }),
        delete: vi.fn(async ({ where }: any) => {
          const idx = templates.findIndex((t) => t.id === where.id);
          if (idx >= 0) templates.splice(idx, 1);
          return { id: where.id };
        }),
      },
      patient: {
        findFirst: vi.fn(async ({ where }: any) =>
          where.id === patId && where.professionalId === profId ? { id: patId } : null,
        ),
      },
      patientAnamnesis: {
        findMany: vi.fn(async () => [...anamneses]),
        create: vi.fn(async ({ data }: any) => {
          const row = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() };
          anamneses.push(row);
          return row;
        }),
        findFirst: vi.fn(async ({ where }: any) =>
          anamneses.find(
            (a) =>
              a.id === where.id &&
              a.patientId === where.patientId &&
              a.professionalId === where.professionalId,
          ) ?? null,
        ),
        update: vi.fn(async ({ where, data }: any) => {
          const found = anamneses.find((a) => a.id === where.id);
          Object.assign(found, data);
          return found;
        }),
        delete: vi.fn(async ({ where }: any) => {
          const idx = anamneses.findIndex((a) => a.id === where.id);
          if (idx >= 0) anamneses.splice(idx, 1);
          return { id: where.id };
        }),
      },
    };

    const routine = new ClinicalRoutineService(prismaMock as PrismaClient, keys);

    // Quick draft encrypted at rest
    await routine.saveAppointmentQuickDraft(profId, apptId, 'Nota confidencial de sessão');
    expect(apptRow.quickDraftCiphertext).toBeTruthy();
    expect(apptRow.quickDraftCiphertext).not.toContain('confidencial');
    const draft = await routine.getAppointmentQuickDraft(profId, apptId);
    expect(draft.text).toBe('Nota confidencial de sessão');

    // Promote clears draft and saves encrypted ClinicalEvolution
    const promoted = await routine.promoteAppointmentQuickDraft(profId, apptId, {
      title: 'Sessão 1',
    });
    expect(promoted.draftCleared).toBe(true);
    expect(apptRow.quickDraftCiphertext).toBeNull();
    expect(evolutions.length).toBe(1);
    expect(evolutions[0].content).not.toContain('confidencial');

    // Seed 3 default templates idempotently
    const list1 = await routine.listAnamnesisTemplates(profId);
    const list2 = await routine.listAnamnesisTemplates(profId);
    expect(list1.templates.length).toBe(DEFAULT_ANAMNESIS_TEMPLATES.length);
    expect(list2.templates.length).toBe(DEFAULT_ANAMNESIS_TEMPLATES.length);
    expect(list1.templates.map((t) => t.category)).toEqual(['adult', 'child', 'couple']);

    // Custom template CRUD
    const createdTpl = await routine.createAnamnesisTemplate(profId, {
      title: 'Triagem Adolescente',
      fields: [{ key: 'queixa', label: 'Queixa principal', kind: 'textarea', placeholder: '' }],
    });
    expect(createdTpl.template.isSystem).toBe(false);
    await routine.updateAnamnesisTemplate(profId, createdTpl.template.id, {
      title: 'Triagem Jovem',
    });
    await routine.deleteAnamnesisTemplate(profId, createdTpl.template.id);

    // Patient anamnesis encrypted at rest
    const createdAnam = await routine.createPatientAnamnesis(profId, patId, {
      title: 'Anamnese Adulto',
      fields: [{ key: 'queixa', label: 'Queixa principal', value: 'Insônia crônica e luto' }],
    });
    expect(anamneses[0].contentCiphertext).not.toContain('Insônia');
    expect(createdAnam.anamnesis.answers.queixa).toBe('Insônia crônica e luto');

    // Headings-only structure from last evolution
    evolutions.push({
      id: randomUUID(),
      professionalId: profId,
      patientId: patId,
      sessionDate: new Date('2026-12-23T00:00:00Z'),
      content: encryptClinicalText(
        '<h3>Tema central</h3><p>Segredo íntimo do paciente</p><h3>Plano</h3><p>Respiração</p>',
        keys.primaryKey,
        profId,
      ),
      createdAt: new Date(),
    });
    const lastStruct = await routine.getLastEvolutionStructure(profId, patId);
    expect(lastStruct.hasPrevious).toBe(true);
    expect(lastStruct.structure).toContain('Tema central');
    expect(lastStruct.structure).toContain('Plano');
    expect(lastStruct.structure).not.toContain('Segredo íntimo');
  });

  it('blocks receptionist and clinic colleagues with 403 CLINICAL_FIREWALL on all clinical routine routes', async () => {
    const owner = makeProfessional({ name: 'Dra. Titular' });
    const receptionist = makeProfessional({ name: 'Recepção Clínica' });
    const clinicId = randomUUID();
    const patId = randomUUID();
    const apptId = randomUUID();
    const sessionId = randomUUID();

    const prismaMock: any = {
      professional: {
        findUnique: vi.fn(async ({ where }: any) =>
          where.id === receptionist.id ? receptionist : where.id === owner.id ? owner : null,
        ),
        findFirst: vi.fn(async ({ where }: any) =>
          where.id === receptionist.id ? receptionist : where.id === owner.id ? owner : null,
        ),
      },
      session: {
        findUnique: vi.fn(async ({ where }: any) =>
          where.id === sessionId
            ? {
                id: sessionId,
                professionalId: receptionist.id,
                expiresAt: new Date(Date.now() + 3600_000),
                revokedAt: null,
                professional: receptionist,
              }
            : null,
        ),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      clinicMember: {
        findFirst: vi.fn(async ({ where }: any) => {
          if (where.professionalId === receptionist.id) {
            return {
              id: randomUUID(),
              clinicId,
              professionalId: receptionist.id,
              role: 'receptionist',
              canManageFinance: true,
              canManageAllAgendas: true,
              clinic: { isActive: true },
            };
          }
          if (where.professionalId === owner.id) {
            return { id: randomUUID(), role: 'owner', clinicId };
          }
          return null;
        }),
      },
      patient: {
        findUnique: vi.fn(async () => ({ professionalId: owner.id })),
      },
      appointment: {
        findUnique: vi.fn(async () => ({ professionalId: owner.id })),
      },
      subscription: {
        findFirst: vi.fn(async () => null),
      },
    };

    const app = await buildApp({ env: makeEnv(), prisma: prismaMock as PrismaClient });
    const cookie = makeAuthCookie(receptionist.id, sessionId);
    const headers = { cookie };

    const checks = [
      { method: 'GET' as const, url: `/api/appointments/${apptId}/quick-draft` },
      {
        method: 'PUT' as const,
        url: `/api/appointments/${apptId}/quick-draft`,
        payload: { text: 'Tentativa' },
      },
      {
        method: 'POST' as const,
        url: `/api/appointments/${apptId}/quick-draft/promote`,
        payload: {},
      },
      { method: 'GET' as const, url: '/api/anamnesis-templates' },
      {
        method: 'POST' as const,
        url: '/api/anamnesis-templates',
        payload: { title: 'Teste', fields: [{ key: 'a', label: 'Campo A', type: 'textarea' }] },
      },
      { method: 'GET' as const, url: `/api/patients/${patId}/anamneses` },
      { method: 'GET' as const, url: `/api/patients/${patId}/evolutions/last-structure` },
    ];

    for (const c of checks) {
      const res = await app.inject({
        method: c.method,
        url: c.url,
        headers,
        ...(c.payload ? { payload: c.payload } : {}),
      });
      expect(res.statusCode).toBe(403);
      expect(res.json().code).toBe('CLINICAL_FIREWALL');
    }

    await app.close();
  });

  it('requires authentication on Stage 24 routes and renders all required UI controls without clinical browser storage', async () => {
    const app = await buildApp({ env: makeEnv(), prisma: {} as PrismaClient });

    const unauthSeries = await app.inject({
      method: 'POST',
      url: '/api/appointments/series',
      payload: {},
    });
    expect(unauthSeries.statusCode).toBe(401);

    const unauthTemplates = await app.inject({
      method: 'GET',
      url: '/api/anamnesis-templates',
    });
    expect(unauthTemplates.statusCode).toBe(401);

    const html = renderPanelPage({
      initialTab: 'overview',
      csrfToken: 'csrf',
      professional: {
        id: 'p1',
        name: 'Dra. Clara',
        displayName: 'Dra. Clara',
        email: 'clara@exemplo.com',
        slug: 'clara',
        avatarUrl: null,
        avatarMode: 'initials',
        avatarVersion: 0,
        role: 'professional',
        timeFormat: '24h',
      },
    } as any);

    for (const domId of [
      'id="myday-timer-pill"',
      'id="myday-draft-promote-btn"',
      'id="nc-repeat-toggle"',
      'id="nc-recurrence-until"',
      'id="nc-package-banner"',
      'id="pf-nav-anamnesis"',
      'id="pf-pane-anamnesis"',
      'id="rec-evo-last-struct-btn"',
      'id="series-scope-modal"',
      'id="anam-tpl-modal"',
      'href="/panel-base.css?v=42"',
      'src="/panel-app.js?v=39"',
    ]) {
      expect(html).toContain(domId);
    }

    const panelAppJs = readFileSync(resolve('public/panel-app.js'), 'utf8');
    expect(panelAppJs).not.toMatch(/localStorage\.setItem\([^)]*(draft|anamnes)/i);
    expect(panelAppJs).not.toMatch(/sessionStorage\.setItem\([^)]*(draft|anamnes)/i);

    await app.close();
  });
});
