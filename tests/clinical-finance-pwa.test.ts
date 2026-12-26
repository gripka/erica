import { AppointmentStatus, PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { isEncryptedClinicalText, signToken } from '../src/lib/crypto';
import { DEFAULT_EVOLUTION_TEMPLATES } from '../src/modules/clinical/evolution-templates';

const TEST_ENC_KEY = randomBytes(32).toString('hex');
const TEST_SESSION_SECRET = randomBytes(32).toString('hex');

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'https://vernapsi.com.br',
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
    pixKey: '11988887777',
    pixKeyType: 'PHONE',
    pixRecipientName: 'Helena Martins',
    pixRecipientCity: 'Sao Paulo',
    chargeNoShowByDefault: false,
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

function createMemoryPrisma(professionals: Professional[]) {
  const patients: any[] = [];
  const appointments: any[] = [];
  const evolutions: any[] = [];
  const evolutionTemplates: any[] = [];
  const intakeTokens: any[] = [];
  const packages: any[] = [];
  const agendaItems: any[] = [];

  const matchValue = (val: unknown, cond: unknown): boolean => {
    if (cond === undefined) return true;
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      const c = cond as Record<string, unknown>;
      if ('not' in c) {
        if (c.not === null) return val !== null && val !== undefined;
        return val !== c.not;
      }
      if ('in' in c && Array.isArray(c.in)) {
        return c.in.includes(val);
      }
      if ('gte' in c && val instanceof Date && c.gte instanceof Date) {
        if (val.getTime() < c.gte.getTime()) return false;
      }
      if ('gt' in c && val instanceof Date && c.gt instanceof Date) {
        if (val.getTime() <= c.gt.getTime()) return false;
      }
      if ('lt' in c && val instanceof Date && c.lt instanceof Date) {
        if (val.getTime() >= c.lt.getTime()) return false;
      }
      return true;
    }
    return val === cond;
  };

  const matchWhere = (row: Record<string, unknown>, where: Record<string, unknown> = {}): boolean => {
    for (const [k, v] of Object.entries(where)) {
      if (v === undefined) continue;
      if (k === 'OR' && Array.isArray(v)) {
        if (!v.some((sub) => matchWhere(row, sub as Record<string, unknown>))) return false;
        continue;
      }
      if (!matchValue(row[k], v)) return false;
    }
    return true;
  };

  const attachPatientInclude = (rows: any[], include?: any) =>
    rows.map((r) => ({
      ...r,
      ...(include?.patient ? { patient: patients.find((p) => p.id === r.patientId) ?? null } : {}),
      ...(include?.professional
        ? { professional: professionals.find((p) => p.id === r.professionalId) ?? null }
        : {}),
    }));

  const prisma: any = {
    $transaction: vi.fn().mockImplementation(async (fn: any) => fn(prisma)),
    professional: {
      findFirst: vi.fn().mockImplementation(async ({ where }: any) =>
        professionals.find((p) => matchWhere(p as any, where)) ?? null,
      ),
      findUnique: vi.fn().mockImplementation(async ({ where }: any) =>
        professionals.find((p) => matchWhere(p as any, where)) ?? null,
      ),
      update: vi.fn().mockImplementation(async ({ where, data }: any) => {
        const idx = professionals.findIndex((p) => matchWhere(p as any, where));
        if (idx === -1) throw new Error('Professional not found');
        const next: Record<string, unknown> = { ...professionals[idx]! };
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) next[k] = v;
        }
        next.updatedAt = new Date();
        professionals[idx] = next as Professional;
        return professionals[idx];
      }),
    },
    availabilityRule: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    availabilityOverride: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    patient: {
      findFirst: vi.fn().mockImplementation(async ({ where, include }: any) => {
        const found = patients.find((p) => matchWhere(p, where)) ?? null;
        if (!found) return null;
        if (include?.appointments) {
          return {
            ...found,
            appointments: appointments.filter((a) => a.patientId === found.id),
          };
        }
        return found;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
        if (where?.professionalId_phone) {
          return (
            patients.find(
              (p) =>
                p.professionalId === where.professionalId_phone.professionalId &&
                p.phone === where.professionalId_phone.phone,
            ) ?? null
          );
        }
        return patients.find((p) => matchWhere(p, where)) ?? null;
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: any) =>
        patients.filter((p) => matchWhere(p, where)),
      ),
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          tags: [],
          status: 'ACTIVE',
          patientGroup: 'ADULT',
          billingPlan: 'PER_SESSION',
          sendReminders: true,
          waitingList: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        patients.push(row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: any) => {
        const idx = patients.findIndex((p) => matchWhere(p, where));
        if (idx === -1) throw new Error('Patient not found');
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) patients[idx][k] = v;
        }
        patients[idx].updatedAt = new Date();
        return patients[idx];
      }),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < patients.length; i += 1) {
          if (matchWhere(patients[i], where)) {
            for (const [k, v] of Object.entries(data)) {
              if (v !== undefined) patients[i][k] = v;
            }
            patients[i].updatedAt = new Date();
            count += 1;
          }
        }
        return { count };
      }),
    },
    appointment: {
      findMany: vi.fn().mockImplementation(async ({ where, include }: any) => {
        const list = appointments
          .filter((a) => matchWhere(a, where))
          .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
        return attachPatientInclude(list, include);
      }),
      findFirst: vi.fn().mockImplementation(async ({ where, include }: any) => {
        const found = appointments.find((a) => matchWhere(a, where)) ?? null;
        if (!found) return null;
        return attachPatientInclude([found], include)[0];
      }),
      count: vi.fn().mockImplementation(async ({ where }: any) =>
        appointments.filter((a) => matchWhere(a, where)).length,
      ),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < appointments.length; i += 1) {
          if (matchWhere(appointments[i], where)) {
            for (const [k, v] of Object.entries(data)) {
              if (v !== undefined) appointments[i][k] = v;
            }
            appointments[i].updatedAt = new Date();
            count += 1;
          }
        }
        return { count };
      }),
      update: vi.fn().mockImplementation(async ({ where, data, include }: any) => {
        const idx = appointments.findIndex((a) => matchWhere(a, where));
        if (idx === -1) throw new Error('Appointment not found');
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) appointments[idx][k] = v;
        }
        appointments[idx].updatedAt = new Date();
        return attachPatientInclude([appointments[idx]], include)[0];
      }),
    },
    clinicalEvolution: {
      findMany: vi.fn().mockImplementation(async ({ where }: any) =>
        evolutions
          .filter((e) => matchWhere(e, where))
          .sort((a, b) => b.sessionDate.getTime() - a.sessionDate.getTime()),
      ),
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        evolutions.push(row);
        return row;
      }),
    },
    evolutionTemplate: {
      count: vi.fn().mockImplementation(async ({ where }: any) =>
        evolutionTemplates.filter((t) => matchWhere(t, where)).length,
      ),
      findMany: vi.fn().mockImplementation(async ({ where }: any) =>
        evolutionTemplates.filter((t) => matchWhere(t, where)),
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }: any) =>
        evolutionTemplates.find((t) => matchWhere(t, where)) ?? null,
      ),
      createMany: vi.fn().mockImplementation(async ({ data }: any) => {
        for (const row of data) {
          evolutionTemplates.push({
            id: randomUUID(),
            createdAt: new Date(),
            updatedAt: new Date(),
            ...row,
          });
        }
        return { count: data.length };
      }),
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        evolutionTemplates.push(row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: any) => {
        const idx = evolutionTemplates.findIndex((t) => matchWhere(t, where));
        if (idx === -1) throw new Error('Template not found');
        evolutionTemplates[idx] = { ...evolutionTemplates[idx], ...data, updatedAt: new Date() };
        return evolutionTemplates[idx];
      }),
      delete: vi.fn().mockImplementation(async ({ where }: any) => {
        const idx = evolutionTemplates.findIndex((t) => matchWhere(t, where));
        if (idx === -1) throw new Error('Template not found');
        const [removed] = evolutionTemplates.splice(idx, 1);
        return removed;
      }),
    },
    patientIntakeToken: {
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          usedAt: null,
          createdAt: new Date(),
          ...data,
        };
        intakeTokens.push(row);
        return row;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where, include }: any) => {
        const found = intakeTokens.find((t) => matchWhere(t, where)) ?? null;
        if (!found) return null;
        return attachPatientInclude([found], include)[0];
      }),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < intakeTokens.length; i += 1) {
          if (matchWhere(intakeTokens[i], where)) {
            Object.assign(intakeTokens[i], data);
            count += 1;
          }
        }
        return { count };
      }),
    },
    patientPackage: {
      findMany: vi.fn().mockImplementation(async ({ where, include }: any) => {
        const list = packages.filter((p) => matchWhere(p, where));
        return attachPatientInclude(list, include);
      }),
      findFirst: vi.fn().mockImplementation(async ({ where }: any) =>
        packages.find((p) => matchWhere(p, where)) ?? null,
      ),
      create: vi.fn().mockImplementation(async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        packages.push(row);
        return row;
      }),
      updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < packages.length; i += 1) {
          if (matchWhere(packages[i], where)) {
            Object.assign(packages[i], data, { updatedAt: new Date() });
            count += 1;
          }
        }
        return { count };
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: any) => {
        const idx = packages.findIndex((p) => matchWhere(p, where));
        if (idx === -1) throw new Error('Package not found');
        Object.assign(packages[idx], data, { updatedAt: new Date() });
        return packages[idx];
      }),
      delete: vi.fn().mockImplementation(async ({ where }: any) => {
        const idx = packages.findIndex((p) => matchWhere(p, where));
        if (idx === -1) throw new Error('Package not found');
        const [removed] = packages.splice(idx, 1);
        return removed;
      }),
    },
    agendaItem: {
      findMany: vi.fn().mockImplementation(async ({ where, include }: any) => {
        const list = agendaItems.filter((item) => matchWhere(item, where));
        return attachPatientInclude(list, include);
      }),
    },
  };

  return {
    prisma: prisma as PrismaClient,
    store: { patients, appointments, evolutions, evolutionTemplates, intakeTokens, packages, agendaItems },
  };
}

describe('Rotina Clínica, Financeiro BR & PWA (VernaPsi)', () => {
  it('seeds default evolution templates (Livre, SOAP, TCC) and isolates CRUD by professional_id', async () => {
    const profA = makeProfessional({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'dr-lucas',
      email: 'lucas@exemplo.com',
    });
    const { prisma } = createMemoryPrisma([profA, profB]);
    const app = await buildApp({ env: makeEnv(), prisma });

    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/panel/evolution-templates',
      headers: { cookie: cookieA },
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json();
    expect(listBody.templates).toHaveLength(DEFAULT_EVOLUTION_TEMPLATES.length);
    expect(listBody.templates.map((t: any) => t.category)).toEqual(['LIVRE', 'SOAP', 'TCC']);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/panel/evolution-templates',
      headers: { cookie: cookieA },
      payload: {
        title: 'Sessão Sistêmica',
        category: 'CUSTOM',
        body: 'Contexto familiar:\nHipótese relacional:',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const createdId = createRes.json().template.id;

    // Cross-tenant update/delete rejected with 404
    const crossPatch = await app.inject({
      method: 'PATCH',
      url: `/api/panel/evolution-templates/${createdId}`,
      headers: { cookie: cookieB },
      payload: { title: 'Invasão' },
    });
    expect(crossPatch.statusCode).toBe(404);

    const crossDel = await app.inject({
      method: 'DELETE',
      url: `/api/panel/evolution-templates/${createdId}`,
      headers: { cookie: cookieB },
    });
    expect(crossDel.statusCode).toBe(404);

    const delOk = await app.inject({
      method: 'DELETE',
      url: `/api/panel/evolution-templates/${createdId}`,
      headers: { cookie: cookieA },
    });
    expect(delOk.statusCode).toBe(200);
  });

  it('creates 7-day intake link (/anamnese/:token), encrypts submission with enc:v1:, and invalidates token on reuse or expiry', async () => {
    const prof = makeProfessional();
    const { prisma, store } = createMemoryPrisma([prof]);
    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const patient = {
      id: randomUUID(),
      professionalId: prof.id,
      phone: '5511999990001',
      name: 'Camila Ferreira',
      socialName: null,
      status: 'ACTIVE',
      patientGroup: 'ADULT',
      cpf: null,
      guardianName: null,
      guardianRelationship: null,
      guardianPhone: null,
      guardianCpf: null,
      financialResponsibleCpf: null,
      anamnesisNotes: null,
      clinicalHistory: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.patients.push(patient);

    const linkRes = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patient.id}/intake-link`,
      headers: { cookie },
    });
    expect(linkRes.statusCode).toBe(201);
    const linkJson = linkRes.json();
    expect(linkJson.url).toMatch(/^https:\/\/vernapsi\.com\.br\/anamnese\/[A-Za-z0-9_-]+$/);
    expect(linkJson.whatsappUrl).toContain('https://wa.me/5511999990001');
    const rawToken = String(linkJson.path).split('/anamnese/')[1]!;
    expect(store.intakeTokens).toHaveLength(1);
    expect(store.intakeTokens[0].tokenHash).toBe(
      createHash('sha256').update(rawToken).digest('hex'),
    );

    const pageRes = await app.inject({ method: 'GET', url: `/anamnese/${rawToken}` });
    expect(pageRes.statusCode).toBe(200);
    expect(pageRes.headers['cache-control']).toBe('no-store');
    expect(pageRes.body).toContain('Pré-cadastro e Anamnese Inicial');

    const infoRes = await app.inject({ method: 'GET', url: `/api/public/intake/${rawToken}` });
    expect(infoRes.statusCode).toBe(200);
    expect(infoRes.json()).toMatchObject({
      valid: true,
      professionalName: prof.name,
      patientFirstName: 'Camila',
    });

    const submitRes = await app.inject({
      method: 'POST',
      url: `/api/public/intake/${rawToken}`,
      payload: {
        cpf: '123.456.789-01',
        birthDate: '1994-05-20',
        zipCode: '01310-100',
        street: 'Av. Paulista',
        addressNumber: '1000',
        city: 'São Paulo',
        state: 'sp',
        emergencyContactName: 'Marcos Ferreira',
        emergencyContactRelationship: 'Irmão',
        emergencyContactPhone: '11988881234',
        initialAnamnesis: 'Ansiedade intensa antes de apresentações no trabalho.',
        lgpdConsent: true,
      },
    });
    expect(submitRes.statusCode).toBe(200);
    expect(submitRes.json().submitted).toBe(true);

    // Stored sensitive fields are encrypted with enc:v1:
    expect(isEncryptedClinicalText(patient.cpf!)).toBe(true);
    expect(isEncryptedClinicalText(patient.guardianName!)).toBe(true);
    expect(isEncryptedClinicalText(patient.guardianPhone!)).toBe(true);
    expect(isEncryptedClinicalText(patient.anamnesisNotes!)).toBe(true);
    expect(patient.anamnesisNotes).not.toContain('Ansiedade intensa');

    // Decrypted transparently in panel detail
    const detailRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${patient.id}`,
      headers: { cookie },
    });
    expect(detailRes.statusCode).toBe(200);
    const pDetail = detailRes.json().patient;
    expect(pDetail.cpf).toBe('12345678901');
    expect(pDetail.guardianName).toBe('Marcos Ferreira');
    expect(pDetail.anamnesisNotes).toContain('Ansiedade intensa antes de apresentações no trabalho.');

    // Reusing consumed token returns 410 Gone
    const reuseRes = await app.inject({
      method: 'POST',
      url: `/api/public/intake/${rawToken}`,
      payload: { lgpdConsent: true },
    });
    expect(reuseRes.statusCode).toBe(410);

    // Expired token returns 410 Gone
    const expiredRaw = 'expired-token-sample-abcdef123456';
    store.intakeTokens.push({
      id: randomUUID(),
      professionalId: prof.id,
      patientId: patient.id,
      tokenHash: createHash('sha256').update(expiredRaw).digest('hex'),
      expiresAt: new Date(Date.now() - 60_000),
      usedAt: null,
      createdAt: new Date(),
    });
    const expRes = await app.inject({
      method: 'GET',
      url: `/api/public/intake/${expiredRaw}`,
    });
    expect(expRes.statusCode).toBe(410);
  });

  it('returns Meu Dia (/api/panel/my-day + /painel/meu-dia) and birthdays in overview', async () => {
    const prof = makeProfessional();
    const { prisma, store } = createMemoryPrisma([prof]);
    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const now = new Date();
    const spNow = DateTime.fromJSDate(now, { zone: 'America/Sao_Paulo' });
    const birthdayToday = new Date(
      `${spNow.year - 30}-${String(spNow.month).padStart(2, '0')}-${String(spNow.day).padStart(2, '0')}T12:00:00.000Z`,
    );

    const patient = {
      id: randomUUID(),
      professionalId: prof.id,
      phone: '5511977776666',
      name: 'Renata Costa',
      socialName: null,
      status: 'ACTIVE',
      patientGroup: 'ADULT',
      birthDate: birthdayToday,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.patients.push(patient);

    const apptStartDt =
      spNow.hour === 0 && spNow.minute < 15
        ? spNow.plus({ minutes: 5 })
        : spNow.minus({ minutes: 10 });
    const apptStart = apptStartDt.toJSDate();
    const apptEnd = apptStartDt.plus({ minutes: 50 }).toJSDate();
    store.appointments.push({
      id: randomUUID(),
      professionalId: prof.id,
      patientId: patient.id,
      startsAt: apptStart,
      endsAt: apptEnd,
      status: AppointmentStatus.CONFIRMED,
      modality: 'ONLINE',
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      googleEventId: null,
      priceCents: 18000,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      lgpdConsentAt: now,
      createdAt: now,
      updatedAt: now,
    });

    const myDayRes = await app.inject({
      method: 'GET',
      url: '/api/panel/my-day',
      headers: { cookie },
    });
    expect(myDayRes.statusCode).toBe(200);
    const myDayBody = myDayRes.json();
    expect(myDayBody.queue).toHaveLength(1);
    expect(myDayBody.featuredAppointment.meetingUrl).toBe('https://meet.google.com/abc-defg-hij');

    const legacyRedirect = await app.inject({ method: 'GET', url: '/painel/meu-dia' });
    expect(legacyRedirect.statusCode).toBe(302);
    expect(legacyRedirect.headers.location).toBe('/painel');

    const authLegacyRedirect = await app.inject({
      method: 'GET',
      url: '/painel/meu-dia',
      headers: { cookie },
    });
    expect(authLegacyRedirect.statusCode).toBe(302);
    expect(authLegacyRedirect.headers.location).toBe('/painel');

    const ovwRes = await app.inject({
      method: 'GET',
      url: '/api/panel/overview',
      headers: { cookie },
    });
    expect(ovwRes.statusCode).toBe(200);
    const ovw = ovwRes.json();
    expect(ovw.birthdays.month.length).toBeGreaterThanOrEqual(1);
    expect(ovw.queue).toHaveLength(1);
    expect(ovw.featuredAppointment.meetingUrl).toBe('https://meet.google.com/abc-defg-hij');
    expect(ovw.birthdays.today[0].name).toBe('Renata Costa');
    expect(ovw.birthdays.today[0].whatsappUrl).toContain('https://wa.me/5511977776666');
  });

  it('deducts PatientPackage credits on COMPLETED (warning at 1 left), applies no-show policy, closes month via Pix, and exports Receita Saúde CSV/PDF', async () => {
    const prof = makeProfessional({ chargeNoShowByDefault: false });
    const { prisma, store } = createMemoryPrisma([prof]);
    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const createPat = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie },
      payload: {
        name: 'Pedro Alves',
        phone: '11988885555',
        cpf: '11122233344',
        financialResponsibleCpf: '55566677788',
      },
    });
    expect(createPat.statusCode).toBe(201);
    const patient = createPat.json().patient;
    expect(isEncryptedClinicalText(store.patients[0].financialResponsibleCpf)).toBe(true);
    expect(patient.financialResponsibleCpf).toBe('55566677788');

    // Create 2-session package
    const pkgRes = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patient.id}/packages`,
      headers: { cookie },
      payload: {
        name: 'Pacote Quinzenal',
        totalSessions: 2,
        totalPriceCents: 30000,
        paymentStatus: 'PAID',
        paymentMethod: 'PIX',
      },
    });
    expect(pkgRes.statusCode).toBe(201);
    const pkgId = pkgRes.json().package.id;

    const a1 = {
      id: randomUUID(),
      professionalId: prof.id,
      patientId: patient.id,
      startsAt: new Date('2026-12-03T13:00:00.000Z'),
      endsAt: new Date('2026-12-03T13:50:00.000Z'),
      status: AppointmentStatus.CONFIRMED,
      modality: 'ONLINE',
      googleEventId: null,
      meetingUrl: null,
      patientPackageId: null,
      priceCents: 18000,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      lgpdConsentAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const a2 = {
      id: randomUUID(),
      professionalId: prof.id,
      patientId: patient.id,
      startsAt: new Date('2026-12-10T13:00:00.000Z'),
      endsAt: new Date('2026-12-10T13:50:00.000Z'),
      status: AppointmentStatus.CONFIRMED,
      modality: 'ONLINE',
      googleEventId: null,
      meetingUrl: null,
      patientPackageId: null,
      priceCents: 18000,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      lgpdConsentAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.appointments.push(a1, a2);

    // 1st COMPLETED -> 1/2 used, remaining=1 triggers lowBalanceWarning
    const comp1 = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${a1.id}/status`,
      headers: { cookie },
      payload: { status: 'COMPLETED' },
    });
    expect(comp1.statusCode).toBe(200);
    expect(comp1.json().packageCredit).toMatchObject({
      packageId: pkgId,
      usedSessions: 1,
      totalSessions: 2,
      remainingSessions: 1,
    });
    expect(comp1.json().packageCredit.lowBalanceWarning).toContain('Resta apenas 1 crédito');

    // Re-marking a1 COMPLETED does not deduct twice
    const comp1Again = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${a1.id}/status`,
      headers: { cookie },
      payload: { status: 'COMPLETED' },
    });
    expect(comp1Again.statusCode).toBe(200);
    expect(comp1Again.json().packageCredit).toBeNull();
    expect(store.packages[0].usedSessions).toBe(1);

    // No-show when chargeNoShowByDefault=false auto-exempts a2
    const nsRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${a2.id}/status`,
      headers: { cookie },
      payload: { status: 'NO_SHOW' },
    });
    expect(nsRes.statusCode).toBe(200);
    expect(nsRes.json().noShowCharged).toBe(false);
    expect(nsRes.json().paymentStatus).toBe('EXEMPT');

    // Switch policy to chargeable no-show & add a3 + a4 for monthly closing
    await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie },
      payload: { chargeNoShowByDefault: true },
    });
    const a3 = {
      ...a2,
      id: randomUUID(),
      startsAt: new Date('2026-12-17T13:00:00.000Z'),
      endsAt: new Date('2026-12-17T13:50:00.000Z'),
      status: AppointmentStatus.COMPLETED,
      paymentStatus: 'PENDING',
    };
    const a4 = {
      ...a2,
      id: randomUUID(),
      startsAt: new Date('2026-12-24T13:00:00.000Z'),
      endsAt: new Date('2026-12-24T13:50:00.000Z'),
      status: AppointmentStatus.NO_SHOW,
      paymentStatus: 'PENDING',
    };
    store.appointments.push(a3, a4);

    const closingRes = await app.inject({
      method: 'POST',
      url: '/api/panel/finance/monthly-closing',
      headers: { cookie },
      payload: {
        patientId: patient.id,
        month: '2026-12',
        includeNoShow: true,
      },
    });
    expect(closingRes.statusCode).toBe(200);
    const closing = closingRes.json();
    expect(closing.totalSessions).toBe(2);
    expect(closing.totalAmountCents).toBe(36000);
    expect(closing.brCode).toContain('br.gov.bcb.pix');
    expect(closing.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);

    const payClosingRes = await app.inject({
      method: 'POST',
      url: '/api/panel/finance/monthly-closing/pay',
      headers: { cookie },
      payload: {
        appointmentIds: closing.appointmentIds,
        paymentMethod: 'PIX',
      },
    });
    expect(payClosingRes.statusCode).toBe(200);
    expect(payClosingRes.json().paidCount).toBe(2);

    // Adjust paidAt of paid entries to Dec 2026 for deterministic Receita Saúde check
    store.packages[0].paidAt = new Date('2026-12-01T12:00:00.000Z');
    a3.paidAt = new Date('2026-12-18T12:00:00.000Z');
    a4.paidAt = new Date('2026-12-26T12:00:00.000Z');

    const jsonReportRes = await app.inject({
      method: 'GET',
      url: '/api/panel/finance/receita-saude?month=2026-12&format=json',
      headers: { cookie },
    });
    expect(jsonReportRes.statusCode).toBe(200);
    const reportJson = jsonReportRes.json();
    // 1 paid package (30000) + 2 paid sessions (36000) = 66000 (a1 paid via PACKAGE skipped to avoid double count)
    expect(reportJson.count).toBe(3);
    expect(reportJson.totalCents).toBe(66000);
    expect(reportJson.entries[0].payerCpfFormatted).toBe('555.666.777-88');

    const csvRes = await app.inject({
      method: 'GET',
      url: '/api/panel/finance/receita-saude?month=2026-12&format=csv',
      headers: { cookie },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.body.charCodeAt(0)).toBe(0xfeff);
    expect(csvRes.body).toContain('Pedro Alves');
    expect(csvRes.body).toContain('555.666.777-88');

    const pdfRes = await app.inject({
      method: 'GET',
      url: '/api/panel/finance/receita-saude?month=2026-12&format=pdf',
      headers: { cookie },
    });
    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.rawPayload.subarray(0, 8).toString('latin1')).toContain('%PDF-1.4');
    expect(pdfRes.rawPayload.toString('latin1')).toContain('%%EOF');
  });

  it('serves PWA manifest.json and lightweight static-only Service Worker sw.js', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });

    const manifestRes = await app.inject({ method: 'GET', url: '/manifest.json' });
    expect(manifestRes.statusCode).toBe(200);
    expect(manifestRes.headers['content-type']).toContain('application/manifest+json');
    const manifest = manifestRes.json();
    expect(manifest.short_name).toBe('VernaPsi');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/painel');
    expect(manifest.background_color).toBe('#ffffff');
    expect(manifest.icons.some((i: any) => String(i.src).includes('pwa-icon-192.png'))).toBe(true);
    expect(manifest.icons.some((i: any) => String(i.src).includes('pwa-icon-512.png'))).toBe(true);
    expect(manifest.icons.some((i: any) => String(i.src).includes('pwa-icon-512-maskable.png') && i.purpose === 'maskable')).toBe(true);

    const swRes = await app.inject({ method: 'GET', url: '/sw.js' });
    expect(swRes.statusCode).toBe(200);
    expect(swRes.headers['content-type']).toContain('application/javascript');
    expect(swRes.headers['cache-control']).toBe('no-cache');
    expect(swRes.headers['service-worker-allowed']).toBe('/');
    expect(swRes.body).toContain("vernapsi-static-v60");
    expect(swRes.body).toContain("/panel-base.css?v=42");
    expect(swRes.body).toContain("/panel-motion.css?v=35");
    expect(swRes.body).toContain("/vendor/gsap.min.js?v=1");
    expect(swRes.body).toContain("/vendor/gsap-flip.min.js?v=1");
    expect(swRes.body).toContain("/vendor/gsap-scrolltrigger.min.js?v=1");
    expect(swRes.body).toContain("/landing-home.js?v=4");
    expect(swRes.body).toContain("/panel-motion.js?v=15");
    expect(swRes.body).toContain("/panel-app.js?v=39");
    expect(swRes.body).toContain("/panel-editor.css?v=1");
    expect(swRes.body).toContain("/panel-editor.js?v=1");
    expect(swRes.body).toContain("path.startsWith('/api/')");
    expect(swRes.body).toContain("path.startsWith('/painel/')");
    expect(swRes.body).toContain("path.startsWith('/anamnese/')");

    const versionedIconRes = await app.inject({ method: 'GET', url: '/pwa-icon-192.png?v=3' });
    expect(versionedIconRes.statusCode).toBe(200);
    expect(versionedIconRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });
});
