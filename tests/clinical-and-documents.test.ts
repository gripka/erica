import { PrismaClient, Professional } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import {
  DEFAULT_CFP_DOCUMENT_TEMPLATES,
  renderDocumentVariables,
} from '../src/modules/clinical/document-templates';

const TEST_ENC_KEY = randomBytes(32).toString('hex');
const TEST_SESSION_SECRET = randomBytes(32).toString('hex');

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'https://agenda.ngtserver.com.br',
    GOOGLE_OAUTH_CLIENT_ID: 'client-id',
    GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_ENC_KEY,
  });
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Dra. Helena Martins',
    slug: 'dra-helena',
    email: 'helena@exemplo.com',
    googleSub: 'google-sub-helena',
    avatarUrl: null,
    crp: '06/987654',
    whatsappInstance: null,
    phone: '5511988887777',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    bookingWindowDays: 30,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Brasil, 500',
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
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('Clinical Records (Anamnesis & Evolutions) and CFP 06/2019 Documents', () => {
  it('provides 5 CFP 06/2019 templates and interpolates patient/professional/date variables', () => {
    expect(DEFAULT_CFP_DOCUMENT_TEMPLATES).toHaveLength(5);
    expect(DEFAULT_CFP_DOCUMENT_TEMPLATES.map((t) => t.category)).toEqual([
      'ATESTADO',
      'DECLARACAO_ACOMPANHAMENTO',
      'DECLARACAO_COMPARECIMENTO',
      'LAUDO',
      'RELATORIO',
    ]);

    const rendered = renderDocumentVariables(
      'Paciente: {{paciente_nome}} | CPF: {{paciente_cpf}} | Idade: {{paciente_idade}} | Prof: {{profissional_nome}} (CRP {{profissional_crp}}) | Data: {{data_hoje}}',
      {
        patientName: 'Lucas Andrade',
        patientCpf: '12345678901',
        patientBirthDate: '1996-03-15',
        professionalName: 'Dra. Helena Martins',
        professionalCrp: '06/987654',
        timezone: 'America/Sao_Paulo',
        now: new Date('2026-12-08T15:00:00.000Z'),
      },
    );

    expect(rendered).toBe(
      'Paciente: Lucas Andrade | CPF: 123.456.789-01 | Idade: 30 anos | Prof: Dra. Helena Martins (CRP 06/987654) | Data: 08/12/2026',
    );
  });

  it('supports anamnesis, evolutions CRUD, idempotent default templates, document issuance and strict multi-tenant isolation', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'outro-prof',
      email: 'outro@exemplo.com',
      googleSub: 'sub-b',
      crp: '06/111111',
    });

    const patientA = {
      id: '11111111-1111-4111-8111-111111111111',
      professionalId: profA.id,
      phone: '5511999991111',
      name: 'Camila Souza',
      socialName: null,
      status: 'ACTIVE',
      patientGroup: 'ADULT',
      secondaryPhone: null,
      email: 'camila@exemplo.com',
      cpf: '98765432100',
      rg: null,
      gender: null,
      birthDate: new Date('1994-06-10T00:00:00.000Z'),
      tags: [],
      billingPlan: 'PER_SESSION',
      customSessionPriceCents: null,
      sendReminders: true,
      notes: null,
      preferredModality: 'ONLINE',
      zipCode: null,
      street: null,
      addressNumber: null,
      addressComplement: null,
      neighborhood: null,
      city: null,
      state: null,
      guardianName: null,
      guardianRelationship: null,
      guardianPhone: null,
      guardianCpf: null,
      anamnesisNotes: null as string | null,
      clinicalHistory: null as string | null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const patientB = {
      ...patientA,
      id: '22222222-2222-4222-8222-222222222222',
      professionalId: profB.id,
      name: 'Paciente Outro Prof',
      phone: '5511999992222',
    };

    const patientsDb = [patientA, patientB];
    const appointmentsDb = [
      {
        id: '33333333-3333-4333-8333-333333333333',
        professionalId: profA.id,
        patientId: patientA.id,
      },
    ];

    const evolutionsDb: Array<{
      id: string;
      professionalId: string;
      patientId: string;
      appointmentId: string | null;
      sessionDate: Date;
      title: string | null;
      content: string;
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    const templatesDb: Array<{
      id: string;
      professionalId: string;
      title: string;
      category: string;
      isDefault: boolean;
      body: string;
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    const docsDb: Array<{
      id: string;
      professionalId: string;
      patientId: string;
      templateId: string | null;
      title: string;
      category: string;
      content: string;
      issuedAt: Date;
      createdAt: Date;
    }> = [];

    let seq = 1;
    const nextUuid = (prefix: string) =>
      `${prefix}-0000-4000-8000-${String(seq++).padStart(12, '0')}`;

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      patient: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string } }) => {
          const found = patientsDb.find(
            (p) =>
              (!where.id || p.id === where.id) &&
              (!where.professionalId || p.professionalId === where.professionalId),
          );
          return found ? { ...found, appointments: [] } : null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = patientsDb.findIndex((p) => p.id === where.id);
          patientsDb[idx] = { ...patientsDb[idx]!, ...data, updatedAt: new Date() };
          return patientsDb[idx]!;
        }),
      },
      appointment: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string; patientId?: string } }) => {
          return (
            appointmentsDb.find(
              (a) =>
                (!where.id || a.id === where.id) &&
                (!where.professionalId || a.professionalId === where.professionalId) &&
                (!where.patientId || a.patientId === where.patientId),
            ) ?? null
          );
        }),
      },
      clinicalEvolution: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; patientId: string } }) => {
          return evolutionsDb.filter(
            (e) =>
              e.professionalId === where.professionalId &&
              e.patientId === where.patientId,
          );
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string } }) => {
          return (
            evolutionsDb.find(
              (e) =>
                (!where.id || e.id === where.id) &&
                (!where.professionalId || e.professionalId === where.professionalId),
            ) ?? null
          );
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: nextUuid('44444444'),
            professionalId: String(data.professionalId),
            patientId: String(data.patientId),
            appointmentId: (data.appointmentId as string | null) ?? null,
            sessionDate: data.sessionDate as Date,
            title: (data.title as string | null) ?? null,
            content: String(data.content),
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          evolutionsDb.push(created);
          return created;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = evolutionsDb.findIndex((e) => e.id === where.id);
          evolutionsDb[idx] = { ...evolutionsDb[idx]!, ...data, updatedAt: new Date() };
          return evolutionsDb[idx]!;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          const idx = evolutionsDb.findIndex((e) => e.id === where.id);
          const removed = evolutionsDb[idx]!;
          evolutionsDb.splice(idx, 1);
          return removed;
        }),
      },
      documentTemplate: {
        count: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) => {
          return templatesDb.filter((t) => t.professionalId === where.professionalId).length;
        }),
        createMany: vi.fn().mockImplementation(async ({ data }: { data: Array<Record<string, unknown>> }) => {
          for (const row of data) {
            templatesDb.push({
              id: nextUuid('55555555'),
              professionalId: String(row.professionalId),
              title: String(row.title),
              category: String(row.category),
              isDefault: Boolean(row.isDefault),
              body: String(row.body),
              createdAt: new Date(),
              updatedAt: new Date(),
            });
          }
          return { count: data.length };
        }),
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) => {
          return templatesDb.filter((t) => t.professionalId === where.professionalId);
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string } }) => {
          return (
            templatesDb.find(
              (t) =>
                (!where.id || t.id === where.id) &&
                (!where.professionalId || t.professionalId === where.professionalId),
            ) ?? null
          );
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: nextUuid('55555555'),
            professionalId: String(data.professionalId),
            title: String(data.title),
            category: String(data.category),
            isDefault: Boolean(data.isDefault),
            body: String(data.body),
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          templatesDb.push(created);
          return created;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = templatesDb.findIndex((t) => t.id === where.id);
          templatesDb[idx] = { ...templatesDb[idx]!, ...data, updatedAt: new Date() };
          return templatesDb[idx]!;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          const idx = templatesDb.findIndex((t) => t.id === where.id);
          const removed = templatesDb[idx]!;
          templatesDb.splice(idx, 1);
          return removed;
        }),
      },
      issuedDocument: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; patientId: string } }) => {
          return docsDb.filter(
            (d) =>
              d.professionalId === where.professionalId &&
              d.patientId === where.patientId,
          );
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string } }) => {
          return (
            docsDb.find(
              (d) =>
                (!where.id || d.id === where.id) &&
                (!where.professionalId || d.professionalId === where.professionalId),
            ) ?? null
          );
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: nextUuid('66666666'),
            professionalId: String(data.professionalId),
            patientId: String(data.patientId),
            templateId: (data.templateId as string | null) ?? null,
            title: String(data.title),
            category: String(data.category),
            content: String(data.content),
            issuedAt: new Date(),
            createdAt: new Date(),
          };
          docsDb.push(created);
          return created;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          const idx = docsDb.findIndex((d) => d.id === where.id);
          const removed = docsDb[idx]!;
          docsDb.splice(idx, 1);
          return removed;
        }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Update patient A anamnesis & clinicalHistory
    const anamRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/patients/${patientA.id}/anamnesis`,
      headers: { cookie: cookieA },
      payload: {
        anamnesisNotes: 'Queixa de ansiedade no trabalho.',
        clinicalHistory: 'Primeiro acompanhamento psicológico.',
      },
    });
    expect(anamRes.statusCode).toBe(200);
    expect(anamRes.json().anamnesisNotes).toBe('Queixa de ansiedade no trabalho.');

    const detailRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patientA.id}`,
      headers: { cookie: cookieA },
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json().patient.clinicalHistory).toBe(
      'Primeiro acompanhamento psicológico.',
    );

    // 2. Evolutions CRUD with linked appointment
    const evoCreateRes = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patientA.id}/evolutions`,
      headers: { cookie: cookieA },
      payload: {
        sessionDate: '2026-12-08',
        appointmentId: appointmentsDb[0]!.id,
        title: 'Sessão inicial',
        content: 'Acolhimento e mapeamento de estressores.',
      },
    });
    expect(evoCreateRes.statusCode).toBe(201);
    const evoId = evoCreateRes.json().evolution.id as string;
    expect(evoCreateRes.json().evolution.appointmentId).toBe(appointmentsDb[0]!.id);

    const evoPatchRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/evolutions/${evoId}`,
      headers: { cookie: cookieA },
      payload: {
        content: 'Acolhimento, contrato terapêutico e plano inicial.',
      },
    });
    expect(evoPatchRes.statusCode).toBe(200);
    expect(evoPatchRes.json().evolution.content).toContain('contrato terapêutico');

    const evoListRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patientA.id}/evolutions`,
      headers: { cookie: cookieA },
    });
    expect(evoListRes.statusCode).toBe(200);
    expect(evoListRes.json().evolutions).toHaveLength(1);

    // Cross-tenant isolation on evolutions
    const crossEvoPatch = await app.inject({
      method: 'PATCH',
      url: `/api/panel/evolutions/${evoId}`,
      headers: { cookie: cookieB },
      payload: { content: 'Invasão' },
    });
    expect(crossEvoPatch.statusCode).toBe(404);

    // 3. Lazy default templates (idempotent) + custom template CRUD
    const tplList1 = await app.inject({
      method: 'GET',
      url: '/api/panel/document-templates',
      headers: { cookie: cookieA },
    });
    expect(tplList1.statusCode).toBe(200);
    expect(tplList1.json().templates).toHaveLength(5);

    const tplList2 = await app.inject({
      method: 'GET',
      url: '/api/panel/document-templates',
      headers: { cookie: cookieA },
    });
    expect(tplList2.json().templates).toHaveLength(5);

    const tplCreateRes = await app.inject({
      method: 'POST',
      url: '/api/panel/document-templates',
      headers: { cookie: cookieA },
      payload: {
        title: 'Parecer personalizado',
        category: 'OUTRO',
        body: 'Parecer para {{paciente_nome}} emitido por {{profissional_nome}}.',
      },
    });
    expect(tplCreateRes.statusCode).toBe(201);
    const customTplId = tplCreateRes.json().template.id as string;

    const tplPatchRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/document-templates/${customTplId}`,
      headers: { cookie: cookieA },
      payload: {
        title: 'Parecer psicológico personalizado',
      },
    });
    expect(tplPatchRes.statusCode).toBe(200);
    expect(tplPatchRes.json().template.title).toBe(
      'Parecer psicológico personalizado',
    );

    // 4. Issue document for patient A (substituting variables) + list + delete + cross-tenant 404
    const firstDefaultTpl = tplList1.json().templates[2]; // Declaração de comparecimento
    const issueRes = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patientA.id}/documents`,
      headers: { cookie: cookieA },
      payload: {
        templateId: firstDefaultTpl.id,
        title: firstDefaultTpl.title,
        category: firstDefaultTpl.category,
        content: firstDefaultTpl.body,
      },
    });
    expect(issueRes.statusCode).toBe(201);
    const doc = issueRes.json().document;
    expect(doc.content).toContain('Camila Souza');
    expect(doc.content).toContain('987.654.321-00');
    expect(doc.content).toContain('Dra. Helena Martins');
    expect(doc.content).toContain('06/987654');

    const docsListRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patientA.id}/documents`,
      headers: { cookie: cookieA },
    });
    expect(docsListRes.statusCode).toBe(200);
    expect(docsListRes.json().documents).toHaveLength(1);

    // Cross-tenant attempts return 404
    const crossAnam = await app.inject({
      method: 'PATCH',
      url: `/api/panel/patients/${patientB.id}/anamnesis`,
      headers: { cookie: cookieA },
      payload: { anamnesisNotes: 'Teste' },
    });
    expect(crossAnam.statusCode).toBe(404);

    const crossDocDel = await app.inject({
      method: 'DELETE',
      url: `/api/panel/documents/${doc.id}`,
      headers: { cookie: cookieB },
    });
    expect(crossDocDel.statusCode).toBe(404);

    const crossTplDel = await app.inject({
      method: 'DELETE',
      url: `/api/panel/document-templates/${customTplId}`,
      headers: { cookie: cookieB },
    });
    expect(crossTplDel.statusCode).toBe(404);

    // Clean deletes by owner A
    const delDocRes = await app.inject({
      method: 'DELETE',
      url: `/api/panel/documents/${doc.id}`,
      headers: { cookie: cookieA },
    });
    expect(delDocRes.statusCode).toBe(200);

    const delEvoRes = await app.inject({
      method: 'DELETE',
      url: `/api/panel/evolutions/${evoId}`,
      headers: { cookie: cookieA },
    });
    expect(delEvoRes.statusCode).toBe(200);

    const delTplRes = await app.inject({
      method: 'DELETE',
      url: `/api/panel/document-templates/${customTplId}`,
      headers: { cookie: cookieA },
    });
    expect(delTplRes.statusCode).toBe(200);
  });
});
