import { PrismaClient, Professional } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import {
  CLINICAL_CIPHER_PREFIX,
  ClinicalCryptoError,
  decryptClinicalText,
  encryptClinicalText,
  isEncryptedClinicalText,
  resolveClinicalEncryptionKeys,
  signToken,
} from '../src/lib/crypto';
import { GoogleOAuthClient } from '../src/modules/auth/google-oauth.client';

const TEST_TOKEN_KEY = randomBytes(32).toString('hex');
const TEST_CLINICAL_KEY = randomBytes(32).toString('hex');
const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_ADMIN_KEY = 'admin-secret-key-for-tests-1234';

function makeEnv(overrides: Record<string, string | undefined> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: TEST_ADMIN_KEY,
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'https://agenda.ngtserver.com.br',
    GOOGLE_OAUTH_CLIENT_ID: 'client-id',
    GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
    CLINICAL_DATA_ENCRYPTION_KEY: TEST_CLINICAL_KEY,
    ...overrides,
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
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    bookingWindowDays: 30,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Brasil, 500',
    defaultSessionPriceCents: 18000,
    pixKey: 'helena@exemplo.com',
    pixKeyType: 'EMAIL',
    pixRecipientName: 'Helena Martins',
    pixRecipientCity: 'Sao Paulo',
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

describe('Security Hardening: AES-256-GCM Clinical Encryption, Multi-Tenant Isolation & HTTP Security', () => {
  it('encrypts with random IV + AAD, supports key rotation/fallback and legacy plaintext, and rejects tampering', () => {
    const plaintext = 'Paciente relata melhora gradual dos episódios de ansiedade.';
    const aadA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const aadB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const cipher1 = encryptClinicalText(plaintext, TEST_CLINICAL_KEY, aadA);
    const cipher2 = encryptClinicalText(plaintext, TEST_CLINICAL_KEY, aadA);

    expect(isEncryptedClinicalText(cipher1)).toBe(true);
    expect(cipher1.startsWith(CLINICAL_CIPHER_PREFIX)).toBe(true);
    expect(cipher1).not.toBe(cipher2);
    expect(cipher1).not.toContain('ansiedade');

    expect(decryptClinicalText(cipher1, TEST_CLINICAL_KEY, { aad: aadA })).toBe(
      plaintext,
    );
    expect(decryptClinicalText(cipher2, TEST_CLINICAL_KEY, { aad: aadA })).toBe(
      plaintext,
    );

    // Wrong tenant AAD must fail authentication
    expect(() =>
      decryptClinicalText(cipher1, TEST_CLINICAL_KEY, { aad: aadB }),
    ).toThrow(ClinicalCryptoError);

    // Tampered ciphertext must fail authentication
    const rawParts = cipher1.slice(CLINICAL_CIPHER_PREFIX.length).split('.');
    const tampered = `${CLINICAL_CIPHER_PREFIX}${rawParts[0]}.${rawParts[1]}.${rawParts[2]!.slice(0, -2)}AA`;
    expect(() =>
      decryptClinicalText(tampered, TEST_CLINICAL_KEY, { aad: aadA }),
    ).toThrow(ClinicalCryptoError);

    // Wrong key must fail authentication
    const wrongKey = randomBytes(32).toString('hex');
    expect(() =>
      decryptClinicalText(cipher1, wrongKey, { aad: aadA }),
    ).toThrow(ClinicalCryptoError);

    // Legacy plaintext without prefix remains readable
    const legacyPlain = 'Anotação antiga em texto simples sem prefixo.';
    expect(
      decryptClinicalText(legacyPlain, TEST_CLINICAL_KEY, { aad: aadA }),
    ).toBe(legacyPlain);

    // Fallback derivation when CLINICAL_DATA_ENCRYPTION_KEY is absent, then rotation to dedicated key
    const derivedSet = resolveClinicalEncryptionKeys({
      TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
      SESSION_SECRET: TEST_SESSION_SECRET,
      ADMIN_API_KEY: TEST_ADMIN_KEY,
    });
    const encryptedWithDerived = encryptClinicalText(
      plaintext,
      derivedSet.primaryKey,
      aadA,
    );

    const rotatedSet = resolveClinicalEncryptionKeys({
      CLINICAL_DATA_ENCRYPTION_KEY: TEST_CLINICAL_KEY,
      TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
      SESSION_SECRET: TEST_SESSION_SECRET,
      ADMIN_API_KEY: TEST_ADMIN_KEY,
    });
    expect(rotatedSet.primaryKey).toBe(TEST_CLINICAL_KEY);
    expect(
      decryptClinicalText(encryptedWithDerived, rotatedSet.primaryKey, {
        aad: aadA,
        fallbackKeys: rotatedSet.fallbackKeys,
      }),
    ).toBe(plaintext);
  });

  it('stores clinical fields encrypted at rest, stays backward-compatible with legacy plaintext rows, and blocks cross-tenant access across all resources', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'dra-bruna',
      email: 'bruna@exemplo.com',
      googleSub: 'google-sub-bruna',
      crp: '06/111111',
    });

    const patientA = {
      id: '11111111-1111-4111-8111-111111111111',
      professionalId: profA.id,
      phone: '5511999991111',
      name: 'Paciente Sigilosa A',
      socialName: null,
      status: 'ACTIVE',
      patientGroup: 'ADULT',
      secondaryPhone: null,
      email: 'sigilosa@exemplo.com',
      cpf: '98765432100',
      rg: null,
      gender: null,
      birthDate: new Date('1992-05-10T00:00:00.000Z'),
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
      phone: '5511999992222',
      name: 'Paciente B',
    };

    const patientsDb = [patientA, patientB];

    const appointmentA = {
      id: '33333333-3333-4333-8333-333333333333',
      professionalId: profA.id,
      patientId: patientA.id,
      startsAt: new Date('2026-12-15T14:00:00.000Z'),
      endsAt: new Date('2026-12-15T14:50:00.000Z'),
      status: 'PENDING' as const,
      modality: 'ONLINE' as const,
      googleEventId: null,
      meetingUrl: null,
      notes: null,
      rejectionReason: null,
      priceCents: 18000,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null as Date | null,
      paymentNotes: null as string | null,
      lgpdConsentAt: null,
      cancelledAt: null as Date | null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const appointmentsDb = [appointmentA];

    // Pre-seed one legacy plaintext evolution to prove backward compatibility
    const legacyEvolutionId = '44444444-0000-4000-8000-000000000099';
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
    }> = [
      {
        id: legacyEvolutionId,
        professionalId: profA.id,
        patientId: patientA.id,
        appointmentId: null,
        sessionDate: new Date('2026-11-01T00:00:00.000Z'),
        title: 'Sessão legada',
        content: 'Registro legado anterior à criptografia.',
        createdAt: new Date('2026-11-01T10:00:00.000Z'),
        updatedAt: new Date('2026-11-01T10:00:00.000Z'),
      },
    ];

    const templatesDb = [
      {
        id: '55555555-0000-4000-8000-000000000001',
        professionalId: profA.id,
        title: 'Modelo Privado A',
        category: 'ATESTADO',
        isDefault: false,
        body: 'Documento confidencial para {{paciente_nome}}.',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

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
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; professionalId?: string }; data: Record<string, unknown> }) => {
          const idx = patientsDb.findIndex(
            (p) =>
              p.id === where.id &&
              (!where.professionalId || p.professionalId === where.professionalId),
          );
          patientsDb[idx] = { ...patientsDb[idx]!, ...data, updatedAt: new Date() };
          return patientsDb[idx]!;
        }),
      },
      appointment: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string; patientId?: string } }) => {
          const found = appointmentsDb.find(
            (a) =>
              (!where.id || a.id === where.id) &&
              (!where.professionalId || a.professionalId === where.professionalId) &&
              (!where.patientId || a.patientId === where.patientId),
          );
          if (!found) return null;
          const prof = found.professionalId === profA.id ? profA : profB;
          const pat = patientsDb.find((p) => p.id === found.patientId)!;
          return { ...found, professional: prof, patient: pat };
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; professionalId?: string }; data: Record<string, unknown> }) => {
          const idx = appointmentsDb.findIndex(
            (a) =>
              a.id === where.id &&
              (!where.professionalId || a.professionalId === where.professionalId),
          );
          appointmentsDb[idx] = { ...appointmentsDb[idx]!, ...data, updatedAt: new Date() };
          const pat = patientsDb.find((p) => p.id === appointmentsDb[idx]!.patientId)!;
          return { ...appointmentsDb[idx]!, patient: pat };
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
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
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; professionalId?: string }; data: Record<string, unknown> }) => {
          const idx = evolutionsDb.findIndex(
            (e) =>
              e.id === where.id &&
              (!where.professionalId || e.professionalId === where.professionalId),
          );
          evolutionsDb[idx] = { ...evolutionsDb[idx]!, ...data, updatedAt: new Date() };
          return evolutionsDb[idx]!;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId?: string } }) => {
          const idx = evolutionsDb.findIndex(
            (e) =>
              e.id === where.id &&
              (!where.professionalId || e.professionalId === where.professionalId),
          );
          const removed = evolutionsDb[idx]!;
          evolutionsDb.splice(idx, 1);
          return removed;
        }),
      },
      documentTemplate: {
        count: vi.fn().mockResolvedValue(templatesDb.length),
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
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; professionalId?: string }; data: Record<string, unknown> }) => {
          const idx = templatesDb.findIndex(
            (t) =>
              t.id === where.id &&
              (!where.professionalId || t.professionalId === where.professionalId),
          );
          templatesDb[idx] = { ...templatesDb[idx]!, ...data, updatedAt: new Date() };
          return templatesDb[idx]!;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId?: string } }) => {
          const idx = templatesDb.findIndex(
            (t) =>
              t.id === where.id &&
              (!where.professionalId || t.professionalId === where.professionalId),
          );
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
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId?: string } }) => {
          const idx = docsDb.findIndex(
            (d) =>
              d.id === where.id &&
              (!where.professionalId || d.professionalId === where.professionalId),
          );
          const removed = docsDb[idx]!;
          docsDb.splice(idx, 1);
          return removed;
        }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Save anamnesis & clinicalHistory -> stored encrypted at rest, returned decrypted
    const secretAnamnesis = 'Segredo clínico: luto familiar recente.';
    const secretHistory = 'Histórico confidencial: psicoterapia prévia em 2022.';

    const anamRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/patients/${patientA.id}/anamnesis`,
      headers: { cookie: cookieA },
      payload: {
        anamnesisNotes: secretAnamnesis,
        clinicalHistory: secretHistory,
      },
    });
    expect(anamRes.statusCode).toBe(200);
    expect(anamRes.json().anamnesisNotes).toBe(secretAnamnesis);
    expect(anamRes.json().clinicalHistory).toBe(secretHistory);

    // Raw DB must hold ciphertext, never plaintext
    const storedPatientA = patientsDb[0]!;
    expect(isEncryptedClinicalText(storedPatientA.anamnesisNotes!)).toBe(true);
    expect(isEncryptedClinicalText(storedPatientA.clinicalHistory!)).toBe(true);
    expect(storedPatientA.anamnesisNotes).not.toContain('luto familiar');
    expect(storedPatientA.clinicalHistory).not.toContain('2022');

    const detailRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patientA.id}`,
      headers: { cookie: cookieA },
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json().patient.anamnesisNotes).toBe(secretAnamnesis);
    expect(detailRes.json().patient.clinicalHistory).toBe(secretHistory);

    // 2. Evolutions encrypted at rest + legacy plaintext evolution coexists cleanly
    const secretEvo = 'Evolução privada: paciente elaborou conflito laboral.';
    const evoCreate = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patientA.id}/evolutions`,
      headers: { cookie: cookieA },
      payload: {
        sessionDate: '2026-12-08',
        title: 'Sessão sigilosa',
        content: secretEvo,
      },
    });
    expect(evoCreate.statusCode).toBe(201);
    const createdEvoId = evoCreate.json().evolution.id as string;
    expect(evoCreate.json().evolution.content).toBe(secretEvo);

    const rawCreatedEvo = evolutionsDb.find((e) => e.id === createdEvoId)!;
    expect(isEncryptedClinicalText(rawCreatedEvo.content)).toBe(true);
    expect(rawCreatedEvo.content).not.toContain('conflito laboral');

    const evoList = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patientA.id}/evolutions`,
      headers: { cookie: cookieA },
    });
    expect(evoList.statusCode).toBe(200);
    const contents = (evoList.json().evolutions as Array<{ content: string }>).map(
      (e) => e.content,
    );
    expect(contents).toContain(secretEvo);
    expect(contents).toContain('Registro legado anterior à criptografia.');

    // 3. Issued document encrypted at rest and decrypted on read
    const docCreate = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patientA.id}/documents`,
      headers: { cookie: cookieA },
      payload: {
        templateId: templatesDb[0]!.id,
      },
    });
    expect(docCreate.statusCode).toBe(201);
    const docId = docCreate.json().document.id as string;
    expect(docCreate.json().document.content).toBe(
      'Documento confidencial para Paciente Sigilosa A.',
    );
    expect(isEncryptedClinicalText(docsDb[0]!.content)).toBe(true);
    expect(docsDb[0]!.content).not.toContain('Paciente Sigilosa A');

    const docsList = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patientA.id}/documents`,
      headers: { cookie: cookieA },
    });
    expect(docsList.statusCode).toBe(200);
    expect(docsList.json().documents[0].content).toBe(
      'Documento confidencial para Paciente Sigilosa A.',
    );

    // 4. Exhaustive cross-tenant probes by Professional B against Professional A resources -> 404
    const crossChecks = await Promise.all([
      app.inject({
        method: 'GET',
        url: `/api/panel/patients/${patientA.id}`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'PATCH',
        url: `/api/panel/patients/${patientA.id}`,
        headers: { cookie: cookieB },
        payload: { name: 'Alterado' },
      }),
      app.inject({
        method: 'PATCH',
        url: `/api/panel/patients/${patientA.id}/anamnesis`,
        headers: { cookie: cookieB },
        payload: { anamnesisNotes: 'Invasão' },
      }),
      app.inject({
        method: 'GET',
        url: `/api/panel/patients/${patientA.id}/evolutions`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/patients/${patientA.id}/evolutions`,
        headers: { cookie: cookieB },
        payload: { sessionDate: '2026-12-08', content: 'Invasão' },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/patients/${patientB.id}/evolutions`,
        headers: { cookie: cookieB },
        payload: {
          sessionDate: '2026-12-08',
          appointmentId: appointmentA.id,
          content: 'Tentativa de vincular consulta de outro profissional',
        },
      }),
      app.inject({
        method: 'PATCH',
        url: `/api/panel/evolutions/${createdEvoId}`,
        headers: { cookie: cookieB },
        payload: { content: 'Invasão' },
      }),
      app.inject({
        method: 'DELETE',
        url: `/api/panel/evolutions/${createdEvoId}`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'PATCH',
        url: `/api/panel/document-templates/${templatesDb[0]!.id}`,
        headers: { cookie: cookieB },
        payload: { title: 'Invasão' },
      }),
      app.inject({
        method: 'DELETE',
        url: `/api/panel/document-templates/${templatesDb[0]!.id}`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'GET',
        url: `/api/panel/patients/${patientA.id}/documents`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/patients/${patientA.id}/documents`,
        headers: { cookie: cookieB },
        payload: { title: 'Atestado falso', category: 'ATESTADO', content: 'Falso' },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/patients/${patientB.id}/documents`,
        headers: { cookie: cookieB },
        payload: { templateId: templatesDb[0]!.id },
      }),
      app.inject({
        method: 'DELETE',
        url: `/api/panel/documents/${docId}`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'POST',
        url: '/api/panel/appointments',
        headers: { cookie: cookieB },
        payload: {
          patientId: patientA.id,
          date: '2026-12-20',
          time: '10:00',
          modality: 'ONLINE',
        },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/appointments/${appointmentA.id}/approve`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/appointments/${appointmentA.id}/reject`,
        headers: { cookie: cookieB },
        payload: { reason: 'Tentativa' },
      }),
      app.inject({
        method: 'PATCH',
        url: `/api/panel/appointments/${appointmentA.id}/status`,
        headers: { cookie: cookieB },
        payload: { status: 'CANCELLED' },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/appointments/${appointmentA.id}/pix`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/appointments/${appointmentA.id}/send-pix-email`,
        headers: { cookie: cookieB },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/appointments/${appointmentA.id}/pay`,
        headers: { cookie: cookieB },
        payload: { paymentMethod: 'PIX' },
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/appointments/${appointmentA.id}/exempt`,
        headers: { cookie: cookieB },
        payload: { paymentNotes: 'Tentativa' },
      }),
    ]);

    for (const res of crossChecks) {
      expect(res.statusCode).toBe(404);
    }

    // Ensure target records remained untouched
    expect(appointmentA.status).toBe('PENDING');
    expect(appointmentA.paymentStatus).toBe('PENDING');
    expect(evolutionsDb).toHaveLength(2);
    expect(docsDb).toHaveLength(1);
    expect(templatesDb).toHaveLength(1);
  });

  it('sets HTTP security headers, Cache-Control: no-store on panel/auth routes, HttpOnly+SameSite+Secure cookies, and sanitized 500 responses', async () => {
    const profA = makeProfessional();
    const internalSecretMessage = 'SQL_DETAIL_SECRET_CLINICAL_TEXT_DO_NOT_LEAK';

    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(profA),
        findUnique: vi.fn().mockResolvedValue(profA),
        update: vi.fn().mockResolvedValue(profA),
      },
      patient: {
        findFirst: vi.fn().mockRejectedValue(new Error(internalSecretMessage)),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaClient;

    const fakeGoogleOAuth: GoogleOAuthClient = {
      generateAuthUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?state=${state}`,
      exchangeCode: async () => ({
        accessToken: 'ya29.test-access',
        refreshToken: '1//test-refresh',
        expiresAt: new Date(Date.now() + 3600_000),
        user: {
          sub: profA.googleSub!,
          email: profA.email!,
          name: profA.name,
          avatarUrl: null,
        },
      }),
    };

    const app = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'https://agenda.ngtserver.com.br' }),
      prisma,
      googleOAuthClient: fakeGoogleOAuth,
    });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // Unauthenticated panel redirects 302 to /login
    const unauthPanelRes = await app.inject({ method: 'GET', url: '/painel' });
    expect(unauthPanelRes.statusCode).toBe(302);
    expect(unauthPanelRes.headers.location).toBe('/login');

    // Authenticated panel HTML security headers
    const panelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: cookieA },
    });
    expect(panelRes.statusCode).toBe(200);
    expect(panelRes.headers['x-content-type-options']).toBe('nosniff');
    expect(panelRes.headers['x-frame-options']).toBe('DENY');
    expect(panelRes.headers['referrer-policy']).toBe(
      'strict-origin-when-cross-origin',
    );
    expect(panelRes.headers['permissions-policy']).toContain('camera=()');
    expect(panelRes.headers['cache-control']).toBe('no-store');
    expect(panelRes.headers['pragma']).toBe('no-cache');
    expect(panelRes.headers['vary']).toBe('Cookie');

    // Unauthenticated API panel route (401)
    const unauthRes = await app.inject({ method: 'GET', url: '/api/panel/me' });
    expect(unauthRes.statusCode).toBe(401);
    expect(unauthRes.headers['cache-control']).toBe('no-store');
    expect(unauthRes.headers['x-content-type-options']).toBe('nosniff');
    expect(unauthRes.headers['x-frame-options']).toBe('DENY');

    // Authenticated API panel route (200)
    const meRes = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: cookieA },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.headers['cache-control']).toBe('no-store');
    expect(meRes.headers['pragma']).toBe('no-cache');
    expect(meRes.headers['x-content-type-options']).toBe('nosniff');
    expect(meRes.headers['x-frame-options']).toBe('DENY');

    // Sanitized 500 error does not leak internal error details or clinical text
    const errorRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients/11111111-1111-4111-8111-111111111111',
      headers: { cookie: cookieA },
    });
    expect(errorRes.statusCode).toBe(500);
    expect(errorRes.json()).toEqual({ error: 'Erro interno do servidor.' });
    expect(errorRes.body).not.toContain(internalSecretMessage);
    expect(errorRes.headers['cache-control']).toBe('no-store');

    // Cookies: HttpOnly + SameSite=Lax + Secure
    const authStart = await app.inject({ method: 'GET', url: '/auth/google' });
    expect(authStart.statusCode).toBe(302);
    expect(authStart.headers['cache-control']).toBe('no-store');
    const stateSetCookie = authStart.headers['set-cookie'] as string;
    expect(stateSetCookie).toContain('HttpOnly');
    expect(stateSetCookie).toContain('SameSite=Lax');
    expect(stateSetCookie).toContain('Secure');

    const redirectUrl = new URL(authStart.headers.location!);
    const stateParam = redirectUrl.searchParams.get('state')!;
    const statePair = stateSetCookie.split(';')[0]!;

    const callbackRes = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=fake-code&state=${encodeURIComponent(stateParam)}`,
      headers: { cookie: statePair },
    });
    expect(callbackRes.statusCode).toBe(302);
    expect(callbackRes.headers['cache-control']).toBe('no-store');
    const callbackCookies = callbackRes.headers['set-cookie'] as string[];
    const sessionCookie = callbackCookies.find((c) =>
      c.startsWith('agenda_session='),
    );
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');
    expect(sessionCookie).toContain('Secure');

    // Also verify Secure cookie when behind TLS reverse proxy (x-forwarded-proto: https)
    const httpBaseApp = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'http://127.0.0.1:3010' }),
      prisma,
      googleOAuthClient: fakeGoogleOAuth,
    });
    const proxyLogout = await httpBaseApp.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { 'x-forwarded-proto': 'https' },
    });
    expect(proxyLogout.statusCode).toBe(200);
    const logoutCookie = proxyLogout.headers['set-cookie'] as string;
    expect(logoutCookie).toContain('HttpOnly');
    expect(logoutCookie).toContain('SameSite=Lax');
    expect(logoutCookie).toContain('Secure');
  });
});
