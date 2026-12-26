import { PrismaClient, Professional } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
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
import { runClinicalEncryptionBackfill } from '../scripts/backfill-clinical-encryption';
import { resolvePublicSiteConfig } from '../src/config/public-url';
import { MemoryRateLimiter } from '../src/lib/rate-limit';
import { GoogleOAuthClient } from '../src/modules/auth/google-oauth.client';
import { renderIntakePage } from '../src/modules/intake/intake.page';
import { renderAccountStatusPage } from '../src/modules/auth/account-status.page';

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
          emailVerified: true,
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

  it('invalidates server-side session record on POST /auth/logout and rejects subsequent reuse', async () => {
    const prof = makeProfessional({
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'dra-sec-rev',
    });
    const sessionRows: Array<{
      id: string;
      professionalId: string;
      tokenHash: string;
      deviceLabel: string;
      ipMasked: string;
      createdAt: Date;
      lastSeenAt: Date;
      expiresAt: Date;
      revokedAt: Date | null;
    }> = [];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
        update: vi.fn().mockResolvedValue(prof),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(2),
      },
      session: {
        create: vi.fn().mockImplementation(async ({ data }: { data: (typeof sessionRows)[number] }) => {
          const row = {
            ...data,
            id: '99999999-9999-4999-8999-999999999999',
            createdAt: new Date(data.lastSeenAt.getTime()),
            revokedAt: null,
          };
          sessionRows.push(row);
          return row;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { tokenHash: string } }) => {
          const row = sessionRows.find((r) => r.tokenHash === where.tokenHash);
          return row ? { ...row, professional: prof } : null;
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { tokenHash?: string; revokedAt?: null }; data: { revokedAt?: Date } }) => {
          let count = 0;
          for (const row of sessionRows) {
            if (where.tokenHash && row.tokenHash !== where.tokenHash) continue;
            if (where.revokedAt === null && row.revokedAt !== null) continue;
            if (data.revokedAt) row.revokedAt = data.revokedAt;
            count += 1;
          }
          return { count };
        }),
      },
    } as unknown as PrismaClient;

    const fakeGoogleOAuth: GoogleOAuthClient = {
      generateAuthUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?state=${state}`,
      exchangeCode: async () => ({
        accessToken: 'ya29.test-access',
        refreshToken: '1//test-refresh',
        expiresAt: new Date(Date.now() + 3600_000),
        user: {
          sub: prof.googleSub!,
          email: prof.email!,
          emailVerified: true,
          name: prof.name,
          avatarUrl: null,
        },
      }),
    };

    const app = await buildApp({
      env: makeEnv({ ENABLE_LEGACY_SCHEDULE_ADMIN: 'true' }),
      prisma,
      googleOAuthClient: fakeGoogleOAuth,
    });

    const authStart = await app.inject({ method: 'GET', url: '/auth/google' });
    const stateParam = new URL(authStart.headers.location!).searchParams.get('state')!;
    const stateCookie = (authStart.headers['set-cookie'] as string).split(';')[0]!;
    const cbRes = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=c&state=${encodeURIComponent(stateParam)}`,
      headers: { cookie: stateCookie },
    });
    const sessionPair = (cbRes.headers['set-cookie'] as string[])
      .find((c) => c.startsWith('agenda_session='))!
      .split(';')[0]!;

    const beforeLogout = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: sessionPair },
    });
    expect(beforeLogout.statusCode).toBe(200);

    await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { cookie: sessionPair },
    });
    expect(sessionRows[0]?.revokedAt).not.toBeNull();

    const afterLogout = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: sessionPair },
    });
    expect(afterLogout.statusCode).toBe(401);
  });

  it('enforces anti-CSRF Origin and Sec-Fetch-Site checks on cookie-authenticated mutations while preserving webhooks', async () => {
    const prof = makeProfessional();
    const capturedIps: string[] = [];
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
      patient: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      patientPackage: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(1),
      },
      session: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv({
        NODE_ENV: 'production',
        APP_BASE_URL: 'https://vernapsi.com.br',
      }),
      prisma,
    });
    app.addHook('onRequest', async (request) => {
      if (request.url === '/api/public/probe-ip') {
        capturedIps.push(request.ip);
      }
    });
    app.get('/api/public/probe-ip', async (request) => ({ ip: request.ip }));

    const cookieA = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // Cookie-authenticated mutation without Origin in production -> 403
    const missingOriginRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie: cookieA },
      payload: { name: 'Teste', phone: '11999990000' },
    });
    expect(missingOriginRes.statusCode).toBe(403);

    // Cross-origin Origin header -> 403
    const evilOriginRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: {
        cookie: cookieA,
        origin: 'https://evil.example',
        'sec-fetch-site': 'same-origin',
      },
      payload: { name: 'Teste', phone: '11999990000' },
    });
    expect(evilOriginRes.statusCode).toBe(403);

    // Cross-site Sec-Fetch-Site even with allowed Origin -> 403
    const crossSiteRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: {
        cookie: cookieA,
        origin: 'https://vernapsi.com.br',
        'sec-fetch-site': 'cross-site',
      },
      payload: { name: 'Teste', phone: '11999990000' },
    });
    expect(crossSiteRes.statusCode).toBe(403);

    // Logout with cookie and untrusted Origin -> 403
    const badLogoutRes = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: {
        cookie: cookieA,
        origin: 'https://evil.example',
      },
    });
    expect(badLogoutRes.statusCode).toBe(403);

    // Allowed Origin + Sec-Fetch-Site: same-origin passes CSRF on GET/POST/logout
    const validLogoutRes = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: {
        cookie: cookieA,
        origin: 'https://vernapsi.com.br',
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(validLogoutRes.statusCode).toBe(200);

    // Cookie-free webhook remains unaffected by browser Origin/CSRF requirements
    const webhookRes = await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: { event: 'ping' },
    });
    expect(webhookRes.statusCode).not.toBe(403);

    // trustProxy: 1 uses right-most trusted proxy hop, ignoring spoofed left-most X-Forwarded-For entry
    const ipRes = await app.inject({
      method: 'GET',
      url: '/api/public/probe-ip',
      headers: {
        'x-forwarded-for': '198.51.100.99, 203.0.113.5',
      },
    });
    expect(ipRes.statusCode).toBe(200);
    expect(ipRes.json().ip).toBe('203.0.113.5');
    expect(capturedIps[0]).toBe('203.0.113.5');
  });

  it('encrypts all sensitive Patient and ClinicalEvolution fields consistently and runs idempotent backfill with key rotation', async () => {
    const profA = makeProfessional();
    const patientsDb: Array<Record<string, unknown>> = [];
    const evolutionsDb: Array<Record<string, unknown>> = [];

    const legacyKeys = resolveClinicalEncryptionKeys(
      makeEnv({ CLINICAL_DATA_ENCRYPTION_KEY: undefined }),
    );
    const rotatedKeys = resolveClinicalEncryptionKeys(makeEnv());

    // Pre-seed a legacy patient with plaintext fields + a legacy evolution encrypted under fallback key
    patientsDb.push({
      id: 'pat-legacy',
      professionalId: profA.id,
      phone: '5511977776666',
      name: 'Paciente Legado',
      socialName: null,
      status: 'ACTIVE',
      patientGroup: 'ADULT',
      secondaryPhone: null,
      email: 'legado@exemplo.com',
      cpf: '11122233344',
      rg: '123456789',
      gender: null,
      birthDate: null,
      tags: [],
      billingPlan: 'PER_SESSION',
      customSessionPriceCents: null,
      sendReminders: true,
      notes: 'Observação sensível em texto puro legado',
      preferredModality: null,
      zipCode: null,
      street: null,
      addressNumber: null,
      addressComplement: null,
      neighborhood: null,
      city: null,
      state: null,
      guardianName: 'Maria Responsável',
      guardianRelationship: 'Mãe',
      guardianPhone: '5511966665555',
      guardianCpf: '99988877766',
      financialResponsibleCpf: null,
      anamnesisNotes: encryptClinicalText('Anamnese antiga', legacyKeys.primaryKey, profA.id),
      clinicalHistory: null,
      waitingList: false,
      waitingListPreference: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      appointments: [],
    });

    evolutionsDb.push({
      id: 'evo-legacy',
      professionalId: profA.id,
      patientId: 'pat-legacy',
      appointmentId: null,
      sessionDate: new Date('2026-04-01T00:00:00Z'),
      title: 'Título legado em texto puro',
      content: encryptClinicalText('Conteúdo cifrado com chave antiga', legacyKeys.primaryKey, profA.id),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(profA),
        findUnique: vi.fn().mockResolvedValue(profA),
      },
      patient: {
        findMany: vi.fn().mockImplementation(async () => patientsDb),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; phone?: string; professionalId: string } }) => {
          return (
            patientsDb.find((p) => {
              if (p.professionalId !== where.professionalId) return false;
              if (where.id && p.id !== where.id) return false;
              if (where.phone && p.phone !== where.phone) return false;
              return true;
            }) ?? null
          );
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { professionalId_phone?: { professionalId: string; phone: string }; id?: string } }) => {
          return (
            patientsDb.find((p) => {
              if (where.id && p.id !== where.id) return false;
              if (
                where.professionalId_phone &&
                (p.professionalId !== where.professionalId_phone.professionalId ||
                  p.phone !== where.professionalId_phone.phone)
              ) {
                return false;
              }
              return true;
            }) ?? null
          );
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: randomUUID(),
            createdAt: new Date(),
            updatedAt: new Date(),
            appointments: [],
            ...data,
          };
          patientsDb.push(row);
          return row;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = patientsDb.findIndex((p) => p.id === where.id);
          const merged = { ...patientsDb[idx], ...data, updatedAt: new Date() };
          patientsDb[idx] = merged;
          return merged;
        }),
      },
      patientPackage: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      clinicalEvolution: {
        findMany: vi.fn().mockImplementation(async () => evolutionsDb),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) =>
          evolutionsDb.find((e) => e.id === where.id && e.professionalId === where.professionalId) ?? null,
        ),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: randomUUID(),
            createdAt: new Date(),
            updatedAt: new Date(),
            ...data,
          };
          evolutionsDb.push(row);
          return row;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = evolutionsDb.findIndex((e) => e.id === where.id);
          const merged = { ...evolutionsDb[idx], ...data, updatedAt: new Date() };
          evolutionsDb[idx] = merged;
          return merged;
        }),
      },
      issuedDocument: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
      },
      agendaItem: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Creating a patient encrypts all sensitive fields in storage while returning decrypted values
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie: cookieA },
      payload: {
        name: 'Clara Paciente',
        phone: '11999990001',
        cpf: '52998224725',
        rg: '44556677',
        notes: 'Nota privada da sessão inicial',
        guardianName: 'Marcos Tutor',
        guardianRelationship: 'Pai',
        guardianPhone: '11988887777',
        guardianCpf: '12345678909',
        financialResponsibleCpf: '98765432100',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const createdPatient = createRes.json().patient;
    expect(createdPatient.cpf).toBe('52998224725');
    expect(createdPatient.rg).toBe('44556677');
    expect(createdPatient.notes).toBe('Nota privada da sessão inicial');
    expect(createdPatient.guardianName).toBe('Marcos Tutor');
    expect(createdPatient.guardianCpf).toBe('12345678909');

    const storedCreated = patientsDb.find((p) => p.id === createdPatient.id)!;
    for (const field of [
      'cpf',
      'rg',
      'notes',
      'guardianName',
      'guardianRelationship',
      'guardianPhone',
      'guardianCpf',
      'financialResponsibleCpf',
    ]) {
      expect(isEncryptedClinicalText(storedCreated[field] as string)).toBe(true);
    }

    // 2. Searching listPatients by encrypted CPF digits succeeds
    const searchCpfRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients?search=529982',
      headers: { cookie: cookieA },
    });
    expect(searchCpfRes.statusCode).toBe(200);
    expect(searchCpfRes.json().patients.map((p: { id: string }) => p.id)).toContain(
      createdPatient.id,
    );

    // 3. Creating evolution encrypts title in storage while returning decrypted title
    const evoRes = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${createdPatient.id}/evolutions`,
      headers: { cookie: cookieA },
      payload: {
        sessionDate: '2026-04-10',
        title: 'Sessão sobre ansiedade',
        content: 'Conteúdo clínico sigiloso.',
      },
    });
    expect(evoRes.statusCode).toBe(201);
    expect(evoRes.json().evolution.title).toBe('Sessão sobre ansiedade');
    const storedEvo = evolutionsDb.find((e) => e.id === evoRes.json().evolution.id)!;
    expect(isEncryptedClinicalText(storedEvo.title as string)).toBe(true);

    // 4. Backfill encrypts legacy plaintext AND rotates fallback-key ciphertexts cleanly, then is idempotent
    const firstBackfill = await runClinicalEncryptionBackfill(prisma, rotatedKeys);
    expect(firstBackfill.patientsUpdated).toBe(1);
    expect(firstBackfill.evolutionsUpdated).toBe(1);

    const legacyPatient = patientsDb[0]!;
    expect(isEncryptedClinicalText(legacyPatient.cpf as string)).toBe(true);
    expect(isEncryptedClinicalText(legacyPatient.rg as string)).toBe(true);
    expect(isEncryptedClinicalText(legacyPatient.notes as string)).toBe(true);
    expect(isEncryptedClinicalText(legacyPatient.guardianCpf as string)).toBe(true);
    // Rotated anamnesisNotes can now decrypt with primaryKey alone (no fallbackKeys needed)
    expect(
      decryptClinicalText(legacyPatient.anamnesisNotes as string, rotatedKeys.primaryKey, {
        aad: profA.id,
      }),
    ).toBe('Anamnese antiga');

    const secondBackfill = await runClinicalEncryptionBackfill(prisma, rotatedKeys);
    expect(secondBackfill.patientsUpdated).toBe(0);
    expect(secondBackfill.evolutionsUpdated).toBe(0);
  });

  it('caps MemoryRateLimiter buckets and applies rate limiting to Google OAuth and /api/admin routes', async () => {
    const limiter = new MemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 5,
      maxEntries: 10,
    });
    for (let i = 0; i < 25; i += 1) {
      limiter.consume(`ip-${i}`);
    }
    expect(limiter.size).toBeLessThanOrEqual(10);

    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const fakeGoogleOAuth: GoogleOAuthClient = {
      generateAuthUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?state=${state}`,
      exchangeCode: async () => {
        throw new Error('unused');
      },
    };

    const app = await buildApp({
      env: makeEnv({ ENABLE_LEGACY_SCHEDULE_ADMIN: 'true' }),
      prisma,
      googleOAuthClient: fakeGoogleOAuth,
    });

    // /auth/google allows 20 requests/min then returns 429
    for (let i = 0; i < 20; i += 1) {
      const okRes = await app.inject({ method: 'GET', url: '/auth/google' });
      expect(okRes.statusCode).toBe(302);
    }
    const blockedAuth = await app.inject({ method: 'GET', url: '/auth/google' });
    expect(blockedAuth.statusCode).toBe(429);
    expect(blockedAuth.headers['retry-after']).toBeDefined();

    // /api/admin/* allows 30 requests/min then returns 429
    for (let i = 0; i < 30; i += 1) {
      await app.inject({
        method: 'GET',
        url: '/api/admin/professionals/inexistente/schedule',
        headers: { 'x-api-key': 'wrong-key' },
      });
    }
    const blockedAdmin = await app.inject({
      method: 'GET',
      url: '/api/admin/professionals/inexistente/schedule',
      headers: { 'x-api-key': TEST_ADMIN_KEY },
    });
    expect(blockedAdmin.statusCode).toBe(429);
    expect(blockedAdmin.headers['retry-after']).toBeDefined();
  });

  it('enforces OAuth PKCE S256 and verified_email=true before linking/signing in', async () => {
    const prof = makeProfessional();
    const { createHash } = await import('node:crypto');
    let capturedChallenge: string | undefined;
    let capturedChallengeMethod: string | undefined;
    let capturedVerifier: string | undefined;
    let returnVerified = true;

    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        update: vi.fn().mockResolvedValue(prof),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(2),
      },
    } as unknown as PrismaClient;

    const oauthMock: GoogleOAuthClient = {
      generateAuthUrl: (state, pkce) => {
        capturedChallenge = pkce?.codeChallenge;
        capturedChallengeMethod = pkce?.codeChallengeMethod;
        return `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}&code_challenge=${encodeURIComponent(pkce?.codeChallenge ?? '')}&code_challenge_method=${pkce?.codeChallengeMethod ?? ''}`;
      },
      exchangeCode: async (_code, opts) => {
        capturedVerifier = opts?.codeVerifier;
        return {
          accessToken: 'ya29.pkce',
          refreshToken: '1//pkce',
          expiresAt: new Date(Date.now() + 3600_000),
          user: {
            sub: prof.googleSub!,
            email: prof.email!,
            emailVerified: returnVerified,
            name: prof.name,
            avatarUrl: null,
          },
        };
      },
    };

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      googleOAuthClient: oauthMock,
    });

    // 1. Start login emits PKCE S256 challenge and stores verifier in signed state cookie
    const startRes = await app.inject({ method: 'GET', url: '/auth/google' });
    expect(startRes.statusCode).toBe(302);
    expect(capturedChallengeMethod).toBe('S256');
    expect(capturedChallenge).toBeTruthy();

    const stateParam = new URL(startRes.headers.location!).searchParams.get('state')!;
    const stateCookie = (startRes.headers['set-cookie'] as string).split(';')[0]!;

    // 2. Callback validates PKCE verifier and passes S256 check
    const okCallback = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=pkce-code&state=${encodeURIComponent(stateParam)}`,
      headers: { cookie: stateCookie },
    });
    expect(okCallback.statusCode).toBe(302);
    expect(okCallback.headers.location).toBe('/painel');
    expect(capturedVerifier).toBeTruthy();
    const expectedChallenge = createHash('sha256')
      .update(capturedVerifier!)
      .digest('base64url');
    expect(expectedChallenge).toBe(capturedChallenge);

    // 3. Reject unverified Google email before linking existing account
    returnVerified = false;
    const unverifiedStart = await app.inject({ method: 'GET', url: '/auth/google' });
    const unverifiedState = new URL(unverifiedStart.headers.location!).searchParams.get('state')!;
    const unverifiedCookie = (unverifiedStart.headers['set-cookie'] as string).split(';')[0]!;
    const unverifiedCb = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=pkce-code&state=${encodeURIComponent(unverifiedState)}`,
      headers: { cookie: unverifiedCookie },
    });
    expect(unverifiedCb.statusCode).toBe(302);
    expect(unverifiedCb.headers.location).toBe('/painel?error=auth_failed');
  });

  it('enforces fail-closed WhatsApp webhook checks and emits per-request CSP nonces on all SSR pages', async () => {
    const prof = makeProfessional({ whatsappInstance: 'inst-1', slug: 'dra-helena' });
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      patient: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    // 1. Fail-closed when WHATSAPP_PROVIDER=disabled
    const disabledApp = await buildApp({
      env: makeEnv({ WHATSAPP_PROVIDER: 'disabled', WEBHOOK_SECRET: 'hook-secret-123' }),
      prisma,
    });
    const disabledRes = await disabledApp.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      headers: { 'x-webhook-secret': 'hook-secret-123' },
      payload: { event: 'messages.upsert' },
    });
    expect(disabledRes.statusCode).toBe(503);

    // 2. Fail-closed when WEBHOOK_SECRET is absent even if provider=evolution
    const noSecretApp = await buildApp({
      env: makeEnv({
        WHATSAPP_PROVIDER: 'evolution',
        WEBHOOK_SECRET: undefined,
        EVOLUTION_API_URL: 'http://localhost:8080',
        EVOLUTION_API_KEY: 'evo-key',
      }),
      prisma,
    });
    const noSecretRes = await noSecretApp.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: { event: 'messages.upsert' },
    });
    expect(noSecretRes.statusCode).toBe(503);

    // 3. Rejects missing/wrong secret (401) and accepts valid secret (200)
    const enabledApp = await buildApp({
      env: makeEnv({
        WHATSAPP_PROVIDER: 'evolution',
        WEBHOOK_SECRET: 'strong-webhook-secret',
        EVOLUTION_API_URL: 'http://localhost:8080',
        EVOLUTION_API_KEY: 'evo-key',
      }),
      prisma,
    });
    const badSecretRes = await enabledApp.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      headers: { 'x-webhook-secret': 'wrong-secret' },
      payload: { event: 'messages.upsert' },
    });
    expect(badSecretRes.statusCode).toBe(401);

    const validSecretRes = await enabledApp.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      headers: { 'x-webhook-secret': 'strong-webhook-secret' },
      payload: { event: 'ping' },
    });
    expect(validSecretRes.statusCode).toBe(200);

    // 4. Per-request CSP nonce across SSR pages
    const cookieA = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const ssrChecks = [
      { url: '/', headers: {} },
      { url: '/login', headers: {} },
      { url: '/', headers: {} },
      { url: '/login', headers: {} },
      { url: '/painel', headers: { cookie: cookieA } },
      { url: '/agendar/dra-helena', headers: {} },
      { url: '/anamnese/sample-token', headers: {} },
      { url: '/privacidade', headers: {} },
      { url: '/termos', headers: {} },
      { url: '/planos', headers: {} },
      { url: '/acesso', headers: {} },
    ];

    const seenNonces = new Set<string>();
    for (const target of ssrChecks) {
      const res = await disabledApp.inject({
        method: 'GET',
        url: target.url,
        headers: target.headers,
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-language']).toBe('pt-BR');
      expect(res.body).toContain('<html lang="pt-BR">');
      const csp = String(res.headers['content-security-policy'] ?? '');
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("connect-src 'self' https://viacep.com.br");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("base-uri 'self'");
      const nonceMatch = csp.match(/'nonce-([^']+)'/);
      expect(nonceMatch?.[1]).toBeTruthy();
      const nonce = nonceMatch![1]!;
      expect(seenNonces.has(nonce)).toBe(false);
      seenNonces.add(nonce);

      const scriptTags = Array.from(res.body.matchAll(/<script\b([^>]*)>/gi));
      for (const tag of scriptTags) {
        expect(tag[1]).toContain(`nonce="${nonce}"`);
      }

      const markupWithoutScripts = res.body.replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/gi,
        '',
      );
      expect(markupWithoutScripts).not.toMatch(/\son[a-z]+\s*=/i);
      expect(res.body).not.toMatch(/\b(onclick|onchange|onsubmit|oninput)\s*=/i);
      expect(res.body).not.toMatch(/javascript\s*:/i);

      if (
        target.url === '/login' ||
        target.url === '/painel' ||
        target.url === '/agendar/dra-helena' ||
        target.url === '/anamnese/sample-token'
      ) {
        expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
        expect(res.body).toContain('<meta name="robots" content="noindex, nofollow" />');
      }

      if (target.url === '/painel') {
        expect(res.headers['cache-control']).toBe('no-store');
        expect(res.body).toContain('<link rel="stylesheet" href="/panel-base.css?v=42" />');
        expect(res.body.indexOf('/panel-base.css?v=42')).toBeLessThan(
          res.body.indexOf('/panel-motion.css?v=35'),
        );
        expect(res.body).not.toContain('<style>');
        expect(res.body).toContain(`nonce="${nonce}"`);
        expect(res.body).toContain("docEl.classList.add('vm-booting')");
        expect(res.body).toMatch(/<script\s+nonce="[^"]+"\s+type="application\/json"\s+id="vernapsi-boot">/);
        expect(res.body).toMatch(/<script\s+nonce="[^"]+"\s+src="\/vendor\/gsap\.min\.js\?v=1"><\/script>/);
        expect(res.body).toMatch(/<script\s+nonce="[^"]+"\s+src="\/vendor\/gsap-flip\.min\.js\?v=1"><\/script>/);
        expect(res.body).toMatch(/<script\s+nonce="[^"]+"\s+src="\/panel-app\.js\?v=42"><\/script>/);
        expect(res.body.indexOf('/vendor/gsap.min.js?v=1')).toBeLessThan(res.body.indexOf('/panel-motion.js?v=15'));
        expect(res.body.indexOf('/vendor/gsap-flip.min.js?v=1')).toBeLessThan(res.body.indexOf('/panel-motion.js?v=15'));
        expect(res.body).not.toMatch(/cdnjs|jsdelivr|unpkg/i);
        const bootTagMatch = res.body.match(
          /<script\s+nonce="[^"]+"\s+type="application\/json"\s+id="vernapsi-boot">([\s\S]*?)<\/script>/,
        );
        expect(bootTagMatch).not.toBeNull();
        expect(bootTagMatch![1]).not.toContain('</script>');
        expect(bootTagMatch![1]).not.toContain('<');
        const parsedPanelBoot = JSON.parse(bootTagMatch![1]!);
        expect(parsedPanelBoot).toMatchObject({
          initialTab: 'overview',
          initialView: 'app',
          isAdmin: false,
          ssrShell: expect.objectContaining({
            greeting: expect.any(String),
            todayDateLabel: expect.any(String),
            currentMonthLabel: expect.any(String),
            pendingRequestsCount: expect.any(Number),
          }),
        });
        const bootJsonMatch = res.body.match(
          /<script\s+nonce="[^"]+"\s+id="vm-ssr-bootstrap"\s+type="application\/json">([\s\S]*?)<\/script>/,
        );
        expect(bootJsonMatch).not.toBeNull();
        const bootPayload = JSON.parse(bootJsonMatch![1]!);
        expect(bootPayload.profile?.id).toBe(prof.id);
        expect(bootPayload.profile?.googleAccessTokenEnc).toBeUndefined();
        expect(bootPayload.profile?.googleRefreshTokenEnc).toBeUndefined();
        expect(bootJsonMatch![1]).not.toContain('</script>');
      } else if (target.url === '/' || target.url === '/planos') {
        expect(res.body).not.toContain('panel-app.js');
        expect(res.body).not.toContain('gsap-flip');
        expect(res.body).toContain('src="/vendor/gsap.min.js?v=1"');
        expect(res.body).toContain('src="/vendor/gsap-scrolltrigger.min.js?v=1"');
        expect(res.body).toContain('src="/landing-home.js?v=4"');
        expect(res.body).not.toMatch(/cdnjs|jsdelivr|unpkg/i);
      } else {
        expect(res.body).not.toContain('panel-app.js');
        expect(res.body).not.toContain('/vendor/gsap');
      }
    }

    // Versioned static assets return immutable long-lived Cache-Control
    const versionedAppJs = await disabledApp.inject({ method: 'GET', url: '/panel-app.js?v=42' });
    expect(versionedAppJs.statusCode).toBe(200);
    expect(versionedAppJs.headers['content-type']).toContain('application/javascript');
    expect(versionedAppJs.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(versionedAppJs.headers['x-content-type-options']).toBe('nosniff');
    expect(String(versionedAppJs.headers['etag'] || '').length).toBeGreaterThan(4);
    expect(() => new Function(versionedAppJs.body)).not.toThrow();
    expect(versionedAppJs.body).toContain('vernapsi-boot');
    expect(versionedAppJs.body).not.toContain('sessionStorage');
    expect(versionedAppJs.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const versionedAppJs304 = await disabledApp.inject({
      method: 'GET',
      url: '/panel-app.js?v=42',
      headers: { 'if-none-match': String(versionedAppJs.headers['etag'] || '') },
    });
    expect(versionedAppJs304.statusCode).toBe(304);

    // Hostile </script> inside bootstrap JSON must be escaped safely (anti-XSS)
    const { renderPanelPage } = await import('../src/modules/panel/panel.page');
    const xssCheckHtml = renderPanelPage({
      initialView: 'app',
      initialTab: 'overview',
      bootstrapProfile: { name: '</script><img src=x onerror=alert(1)>' },
    });
    const xssBootMatch = xssCheckHtml.match(
      /<script\s+id="vm-ssr-bootstrap"\s+type="application\/json">([\s\S]*?)<\/script>/,
    );
    expect(xssBootMatch).not.toBeNull();
    expect(xssBootMatch![1]).toContain('\\u003c/script\\u003e');
    expect(xssBootMatch![1]).not.toContain('<');

    const versionedBaseCss = await disabledApp.inject({ method: 'GET', url: '/panel-base.css?v=42' });
    expect(versionedBaseCss.statusCode).toBe(200);
    expect(versionedBaseCss.headers['content-type']).toContain('text/css');
    expect(versionedBaseCss.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(versionedBaseCss.headers['x-content-type-options']).toBe('nosniff');
    expect(String(versionedBaseCss.headers['etag'] || '').length).toBeGreaterThan(4);
    expect(versionedBaseCss.body.match(/\{/g)?.length).toBe(versionedBaseCss.body.match(/\}/g)?.length);
    expect(versionedBaseCss.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const versionedBaseCss304 = await disabledApp.inject({
      method: 'GET',
      url: '/panel-base.css?v=42',
      headers: { 'if-none-match': String(versionedBaseCss.headers['etag'] || '') },
    });
    expect(versionedBaseCss304.statusCode).toBe(304);

    const versionedCss = await disabledApp.inject({ method: 'GET', url: '/panel-motion.css?v=35' });
    expect(versionedCss.statusCode).toBe(200);
    expect(versionedCss.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(versionedCss.body).toContain('--ease-standard');
    expect(versionedCss.body).toContain('--ease-exit');
    expect(versionedCss.body).not.toContain('cubic-bezier(0.34, 1.4');
    expect(versionedCss.body).not.toContain('linear(');
    expect(versionedCss.body).toContain('scrollbar-gutter: stable');
    expect(versionedBaseCss.body).toContain('--panel-wide-max: 1640px;');
    expect(versionedBaseCss.body).toContain('--panel-reading-max: 1200px;');
    expect(versionedBaseCss.body).toContain('.ai-brief-skeleton-strip');
    expect(versionedAppJs.body).toContain('showTabBootSkeleton');
    expect(versionedAppJs.body).not.toMatch(/localStorage\.setItem\([^)]*insight/i);
    expect(versionedCss.body).not.toMatch(/\.vm-glide-menu\s*\{[^}]*position:\s*relative/);
    expect(versionedCss.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const versionedJs = await disabledApp.inject({ method: 'GET', url: '/panel-motion.js?v=15' });
    expect(versionedJs.statusCode).toBe(200);
    expect(versionedJs.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(() => new Function(versionedJs.body)).not.toThrow();
    expect(versionedJs.body).toContain('registerPlugin');
    expect(versionedJs.body).toContain("overwrite: 'auto'");
    expect(versionedJs.body).toContain('initMobileSwipeDismiss');
    expect(versionedJs.body).toContain('animateDirectionalDrill');
    expect(versionedJs.body).toContain('cancelSectionAnimation');
    expect(versionedJs.body).toContain('guardRouteFirstMount');
    expect(versionedJs.body).toContain('lastAnimateAt');
    expect(versionedJs.body).not.toContain('localStorage');
    expect(versionedJs.body).not.toContain('sessionStorage');
    expect(versionedAppJs.body).toContain('function animateAgendaViewStage(');
    expect(versionedAppJs.body).toContain("clearProps: 'transform,opacity'");
    expect(versionedAppJs.body).toContain('window.gsap.killTweensOf(pane)');
    expect(versionedAppJs.body).not.toMatch(/animateAgendaViewStage[\s\S]{0,800}Flip\.from/);
    expect(versionedAppJs.body).toContain('function renderPanelSkeleton(');
    expect(versionedAppJs.body).toContain('function beginBackgroundRevalidate');
    expect(versionedAppJs.body).toContain('/api/panel/workspace-context');
    expect(versionedAppJs.body).toContain('renderPsychologistMemberPortal');
    expect(versionedAppJs.body).toContain('renderReceptionDayBoard');
    expect(versionedBaseCss.body).toContain('.sb-ws-rail');
    expect(versionedBaseCss.body).toMatch(/#tab-requests #requests-list > \.empty-state\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*none;/);
    expect(versionedJs.body).toContain('active.offsetLeft');
    expect(versionedJs.body).toContain('has-sliding-pill');
    expect(versionedJs.body).toContain("sel: '.type-filter-toggle'");
    expect(versionedJs.body).not.toMatch(/function initSegmentedControl[\s\S]{0,2000}(Flip\.from|scaleX|clipPath)/);
    expect(versionedCss.body).toContain('transition: none !important;');
    expect(versionedJs.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    for (const vendorUrl of [
      '/vendor/gsap.min.js?v=1',
      '/vendor/gsap-flip.min.js?v=1',
      '/vendor/gsap-scrolltrigger.min.js?v=1',
      '/landing-home.js?v=4',
    ]) {
      const vRes = await disabledApp.inject({ method: 'GET', url: vendorUrl });
      expect(vRes.statusCode).toBe(200);
      expect(vRes.headers['content-type']).toContain('application/javascript');
      expect(vRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      expect(vRes.headers['x-content-type-options']).toBe('nosniff');
      expect(String(vRes.headers['etag'] || '').length).toBeGreaterThan(4);
      const v304 = await disabledApp.inject({
        method: 'GET',
        url: vendorUrl,
        headers: { 'if-none-match': String(vRes.headers['etag']) },
      });
      expect(v304.statusCode).toBe(304);
    }

    const editorCss = await disabledApp.inject({ method: 'GET', url: '/panel-editor.css?v=1' });
    expect(editorCss.statusCode).toBe(200);
    expect(editorCss.headers['content-type']).toContain('text/css');
    expect(editorCss.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(String(editorCss.headers['etag'] || '').length).toBeGreaterThan(4);
    expect(editorCss.body).toContain('resize: vertical');
    expect(editorCss.body).toContain('max-height: calc(100dvh - 32px)');
    expect(editorCss.body).toContain('font-size: 16px');
    expect(editorCss.body).toContain('@media print');
    expect(editorCss.body).toContain('@media (prefers-reduced-motion: reduce)');
    expect(editorCss.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const editorJs = await disabledApp.inject({ method: 'GET', url: '/panel-editor.js?v=1' });
    expect(editorJs.statusCode).toBe(200);
    expect(editorJs.headers['content-type']).toContain('application/javascript');
    expect(editorJs.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(String(editorJs.headers['etag'] || '').length).toBeGreaterThan(4);
    expect(() => new Function(editorJs.body)).not.toThrow();
    expect(editorJs.body).toContain('window.VernaEditor');
    expect(editorJs.body).not.toContain('localStorage');
    expect(editorJs.body).not.toContain('sessionStorage');
    expect(editorJs.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const editorJsCached = await disabledApp.inject({
      method: 'GET',
      url: '/panel-editor.js?v=1',
      headers: { 'if-none-match': String(editorJs.headers['etag'] || '') },
    });
    expect(editorJsCached.statusCode).toBe(304);

    // 5. Audit rendered /anamnese/:token HTML for absence of inline handlers, focus-visible ring, motion, and JS integrity
    const intakeHtml = renderIntakePage({
      token: 'sample-token',
      site: resolvePublicSiteConfig('https://vernapsi.com.br'),
    });
    const intakeMarkupWithoutScripts = intakeHtml.replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      '',
    );
    expect(intakeMarkupWithoutScripts).not.toMatch(/\son[a-z]+\s*=/i);
    expect(intakeHtml).not.toMatch(/\b(onclick|onchange|onsubmit|oninput)\s*=/i);
    expect(intakeHtml).not.toMatch(/javascript\s*:/i);
    expect(intakeHtml).toContain('<html lang="pt-BR">');
    expect(intakeHtml).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(intakeHtml).toContain('color-scheme: light only');
    expect(intakeHtml).toContain('max-width: 680px');
    expect(intakeHtml).toContain('line-height: 1.65');
    expect(intakeHtml).toContain('font-variant-numeric: tabular-nums');
    expect(intakeHtml).toContain('id="intake-progress-wrap"');
    expect(intakeHtml).toContain('id="intake-progress-bar"');
    expect(intakeHtml).toContain('updateIntakeProgress');
    expect(intakeHtml).toContain('.section-block:focus-within');
    expect(intakeHtml).toContain('@keyframes intakeFieldShake');
    expect(intakeHtml).toContain('focusInvalidIntakeField');
    expect(intakeHtml).toContain('lang="pt-BR" spellcheck="true"');
    expect(intakeHtml).toContain(':focus-visible');
    expect(intakeHtml).toContain('outline: 2px solid var(--primary)');
    expect(intakeHtml).not.toMatch(/\.field input:focus,\s*\.field textarea:focus\s*\{\s*outline:\s*none/);
    expect(intakeHtml).toContain('@media (hover: hover) and (pointer: fine)');
    expect(intakeHtml).toContain('@media (prefers-reduced-motion: reduce)');
    expect(intakeHtml).toContain('intake-btn-spinner');
    expect(intakeHtml).toContain('@keyframes intakeCheckDraw');
    expect(intakeHtml).not.toContain('localStorage');
    expect(intakeHtml).not.toContain('sessionStorage');
    expect(intakeHtml).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const intakeScriptMatch = intakeHtml.match(/<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/);
    expect(intakeScriptMatch).not.toBeNull();
    expect(() => new Function(intakeScriptMatch![1])).not.toThrow();
    const intakeIds = new Set(Array.from(intakeHtml.matchAll(/\bid=["']([^"']+)["']/g), (m) => m[1]));
    const intakeReferencedIds = Array.from(
      intakeScriptMatch![1].matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g),
      (m) => m[1],
    );
    expect(intakeReferencedIds.filter((id) => !intakeIds.has(id))).toEqual([]);
  });

  it('paginates GET /api/panel/patients with page, pageSize, and metadata', async () => {
    const prof = makeProfessional();
    const patientRows = [1, 2, 3, 4, 5].map((idx) => ({
      id: `pat-${idx}`,
      professionalId: prof.id,
      phone: `551199999000${idx}`,
      name: `Paciente ${idx}`,
      socialName: null,
      status: 'ACTIVE',
      patientGroup: 'ADULT',
      secondaryPhone: null,
      email: `p${idx}@exemplo.com`,
      cpf: null,
      rg: null,
      gender: null,
      birthDate: null,
      tags: [],
      billingPlan: 'PER_SESSION',
      customSessionPriceCents: null,
      sendReminders: true,
      notes: null,
      preferredModality: null,
      waitingList: false,
      waitingListPreference: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      appointments: [],
    }));

    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
      patient: {
        count: vi.fn().mockResolvedValue(patientRows.length),
        findMany: vi.fn().mockImplementation(async ({ skip = 0, take = 50 }: { skip?: number; take?: number }) =>
          patientRows.slice(skip, skip + take),
        ),
      },
      patientPackage: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookieA = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const page2Res = await app.inject({
      method: 'GET',
      url: '/api/panel/patients?page=2&pageSize=2',
      headers: { cookie: cookieA },
    });
    expect(page2Res.statusCode).toBe(200);
    const body = page2Res.json();
    expect(body.patients.map((p: { id: string }) => p.id)).toEqual(['pat-3', 'pat-4']);
    expect(body.pagination).toEqual({
      page: 2,
      pageSize: 2,
      total: 5,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('keeps /admin invisible (HTTP 404 without redirect), hidden from robots/sitemap, and enforces strict CSP on account-status page', async () => {
    const prof = makeProfessional({ role: 'professional', accountStatus: 'active' });
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // Unauthenticated /admin and /api/admin/overview must return stealth 404 (no redirect to /login)
    const anonAdmin = await app.inject({ method: 'GET', url: '/admin' });
    expect(anonAdmin.statusCode).toBe(404);
    expect(anonAdmin.headers.location).toBeUndefined();

    const anonApi = await app.inject({ method: 'GET', url: '/api/admin/overview' });
    expect(anonApi.statusCode).toBe(404);
    expect(anonApi.headers.location).toBeUndefined();

    // Authenticated non-admin must also receive 404
    const profAdmin = await app.inject({
      method: 'GET',
      url: '/admin',
      headers: { cookie },
    });
    expect(profAdmin.statusCode).toBe(404);
    expect(profAdmin.headers.location).toBeUndefined();

    const profApi = await app.inject({
      method: 'GET',
      url: '/api/admin/overview',
      headers: { cookie },
    });
    expect(profApi.statusCode).toBe(404);

    // /admin must NEVER be exposed in robots.txt or sitemap.xml
    const robotsRes = await app.inject({ method: 'GET', url: '/robots.txt' });
    expect(robotsRes.statusCode).toBe(200);
    expect(robotsRes.body.toLowerCase()).not.toContain('/admin');

    const sitemapRes = await app.inject({ method: 'GET', url: '/sitemap.xml' });
    expect(sitemapRes.statusCode).toBe(200);
    expect(sitemapRes.body.toLowerCase()).not.toContain('/admin');

    // Account status page (pending / suspended) must adhere to pt-BR, zero emojis, valid JS, and receive CSP nonce via HTTP
    for (const status of ['pending_approval', 'suspended'] as const) {
      const html = renderAccountStatusPage({
        status,
        name: prof.name,
        email: prof.email,
      });
      expect(html).toContain('<html lang="pt-BR">');
      expect(html).toContain('noindex, nofollow');
      expect(html).not.toMatch(/\son[a-z]+\s*=/i);
      expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
      const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
      expect(scriptMatch).toBeTruthy();
      expect(() => new Function(scriptMatch![1])).not.toThrow();
    }

    const pendingProf = makeProfessional({ role: 'professional', accountStatus: 'pending_approval' });
    const pendingPrisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(pendingProf),
        findUnique: vi.fn().mockResolvedValue(pendingProf),
      },
    } as unknown as PrismaClient;
    const pendingApp = await buildApp({ env: makeEnv(), prisma: pendingPrisma });
    const pendingCookie = `agenda_session=${signToken({ pid: pendingProf.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const pendingPanelRes = await pendingApp.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: pendingCookie },
    });
    expect(pendingPanelRes.statusCode).toBe(302);
    expect(pendingPanelRes.headers.location).toBe('/aguardando-ativacao');

    const awaitingRes = await pendingApp.inject({
      method: 'GET',
      url: '/aguardando-ativacao',
      headers: { cookie: pendingCookie },
    });
    expect(awaitingRes.statusCode).toBe(200);
    expect(awaitingRes.headers['content-security-policy']).toMatch(/'nonce-[^']+'/);
    expect(awaitingRes.body).toMatch(/<script nonce="[^"]+">/);
  });

  it('rejects SVG, oversized (>5 MB), and spoofed-extension avatar uploads via magic bytes and enforces CSRF on /api/profile/avatar', async () => {
    const prof = makeProfessional({ role: 'professional', accountStatus: 'active' });
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
        update: vi.fn().mockResolvedValue(prof),
      },
      professionalAvatar: {
        upsert: vi.fn(),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Raw SVG payload rejected with 400
    const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const svgRes = await app.inject({
      method: 'POST',
      url: '/api/profile/avatar',
      headers: { cookie, 'content-type': 'image/svg+xml' },
      payload: svgPayload,
    });
    expect(svgRes.statusCode).toBe(400);

    // 2. SVG spoofed with .png filename and image/png MIME in multipart rejected with 400
    const boundary = '----SpoofBoundary999';
    const spoofedMultipart = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="evil.png"\r\nContent-Type: image/png\r\n\r\n`,
      ),
      svgPayload,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const spoofRes = await app.inject({
      method: 'POST',
      url: '/api/profile/avatar',
      headers: { cookie, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: spoofedMultipart,
    });
    expect(spoofRes.statusCode).toBe(400);

    // 3. HTML payload disguised as JPEG rejected with 400
    const htmlDisguised = Buffer.from('<!DOCTYPE html><html><body><script>alert(1)</script></body></html>');
    const htmlRes = await app.inject({
      method: 'POST',
      url: '/api/profile/avatar',
      headers: { cookie, 'content-type': 'image/jpeg' },
      payload: htmlDisguised,
    });
    expect(htmlRes.statusCode).toBe(400);

    // 4. Oversized file (> 5 MB) rejected with 413
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 2048, 0x41);
    const oversizedMultipart = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="huge.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
      ),
      oversized,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const bigRes = await app.inject({
      method: 'POST',
      url: '/api/profile/avatar',
      headers: { cookie, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: oversizedMultipart,
    });
    expect(bigRes.statusCode).toBe(413);

    // Never persisted any invalid file
    expect(prisma.professionalAvatar.upsert).not.toHaveBeenCalled();

    // 5. Verify /painel HTML still has zero emojis, zero inline handlers, and intact CSP nonce
    const panelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie },
    });
    expect(panelRes.statusCode).toBe(200);
    expect(panelRes.headers['content-security-policy']).toMatch(/'nonce-[^']+'/);
    const panelMarkupOnly = panelRes.body.replace(/<script[\s\S]*?<\/script>/gi, '');
    expect(panelMarkupOnly).not.toMatch(/\son[a-z]+\s*=/i);
    expect(panelRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });

  it('enforces Ondas 1+2 security hardening: HSTS, CSP form-action, /admin no-store, password-login CSRF, fail-closed clinical key, legacy schedule-admin gate, and OG LRU + safe redirects', async () => {
    // SEC-09: Fail-closed clinical key in production
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
        ADMIN_API_KEY: TEST_ADMIN_KEY,
        WHATSAPP_PROVIDER: 'disabled',
        CALENDAR_PROVIDER: 'local',
        CLINICAL_DATA_ENCRYPTION_KEY: undefined,
      }),
    ).toThrow(/CLINICAL_DATA_ENCRYPTION_KEY/);

    expect(() =>
      resolveClinicalEncryptionKeys({
        NODE_ENV: 'production',
        ADMIN_API_KEY: TEST_ADMIN_KEY,
        CLINICAL_DATA_ENCRYPTION_KEY: undefined,
      }),
    ).toThrow(ClinicalCryptoError);

    // SEC-08 & SEC-14: OG LRU cache + safe manual redirect validation
    const {
      clearOgImageCache,
      fetchSafeGoogleAvatarBuffer,
      getCachedOgImage,
      getOgImageCacheSize,
      setCachedOgImage,
    } = await import('../src/modules/public-booking/booking-og-image');

    clearOgImageCache();
    for (let i = 0; i < 65; i += 1) {
      setCachedOgImage(`k-${i}`, Buffer.from(`png-${i}`));
    }
    expect(getOgImageCacheSize()).toBe(60);
    expect(getCachedOgImage('k-0')).toBeNull();
    expect(getCachedOgImage('k-64')?.toString()).toBe('png-64');
    clearOgImageCache();

    // Redirect to evil external host must be rejected
    const evilRedirectFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data/' },
      }),
    );
    const blockedAvatar = await fetchSafeGoogleAvatarBuffer(
      'https://lh3.googleusercontent.com/a/test-avatar',
      evilRedirectFetch as unknown as typeof fetch,
    );
    expect(blockedAvatar).toBeNull();
    expect(evilRedirectFetch).toHaveBeenCalledTimes(1);
    expect(evilRedirectFetch.mock.calls[0]?.[1]?.redirect).toBe('manual');

    // Redirect staying inside lh[3-6].googleusercontent.com is allowed
    const safeRedirectFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: 'https://lh4.googleusercontent.com/a/final-avatar' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
          status: 200,
          headers: { 'content-type': 'image/png', 'content-length': '4' },
        }),
      );
    const okAvatar = await fetchSafeGoogleAvatarBuffer(
      'https://lh3.googleusercontent.com/a/start-avatar',
      safeRedirectFetch as unknown as typeof fetch,
    );
    expect(okAvatar).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(safeRedirectFetch).toHaveBeenCalledTimes(2);

    // SEC-01, SEC-02, SEC-05, SEC-06, SEC-10, SEC-12 on production app instance
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv({
        NODE_ENV: 'production',
        APP_BASE_URL: 'https://vernapsi.com.br',
      }),
      prisma,
    });

    // HSTS + CSP form-action 'self' on HTML response
    const homeRes = await app.inject({ method: 'GET', url: '/' });
    expect(homeRes.statusCode).toBe(200);
    expect(homeRes.headers['strict-transport-security']).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(homeRes.headers['content-security-policy']).toContain("form-action 'self'");

    // /admin stealth 404 still sends Cache-Control: no-store + Vary: Cookie
    const adminRes = await app.inject({ method: 'GET', url: '/admin' });
    expect(adminRes.statusCode).toBe(404);
    expect(adminRes.headers['cache-control']).toBe('no-store');
    expect(String(adminRes.headers['vary'] ?? '')).toContain('Cookie');

    // Legacy schedule-admin route is disabled by default (404 even with valid x-api-key)
    const legacyAdminRes = await app.inject({
      method: 'GET',
      url: '/api/admin/professionals/inexistente/schedule',
      headers: { 'x-api-key': TEST_ADMIN_KEY },
    });
    expect(legacyAdminRes.statusCode).toBe(404);

    // POST /auth/password-login requires same-origin CSRF check even without session cookie
    const pwdNoOrigin = await app.inject({
      method: 'POST',
      url: '/auth/password-login',
      payload: { email: 'user@exemplo.com', password: 'wrong-password' },
    });
    expect(pwdNoOrigin.statusCode).toBe(403);

    const pwdEvilOrigin = await app.inject({
      method: 'POST',
      url: '/auth/password-login',
      headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      payload: { email: 'user@exemplo.com', password: 'wrong-password' },
    });
    expect(pwdEvilOrigin.statusCode).toBe(403);

    const pwdAllowedOrigin = await app.inject({
      method: 'POST',
      url: '/auth/password-login',
      headers: { origin: 'https://vernapsi.com.br', 'sec-fetch-site': 'same-origin' },
      payload: { email: 'user@exemplo.com', password: 'wrong-password' },
    });
    expect(pwdAllowedOrigin.statusCode).not.toBe(403);

    // Raw spoofed CF-Connecting-IP header is ignored in favor of trustProxy-sanitized request.ip
    const { isTrustedProxyAddress } = await import('../src/lib/client-ip');
    expect(isTrustedProxyAddress('127.0.0.1')).toBe(true);
    expect(isTrustedProxyAddress('::ffff:172.18.0.1')).toBe(true);
    expect(isTrustedProxyAddress('203.0.113.55')).toBe(false);

    await app.close();
  });
});
