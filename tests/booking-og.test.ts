import { CalendarProviderType, PrismaClient, Professional } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import {
  buildProfessionalBookingDescription,
  escapeSvgXml,
} from '../src/modules/public-booking/booking-og-image';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    APP_BASE_URL: 'https://vernapsi.com.br',
    ADMIN_API_KEY: 'test-admin-api-key-0123456789abcdef',
    SESSION_SECRET: randomBytes(32).toString('hex'),
    TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
    CLINICAL_DATA_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  });
}

function makeProf(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'prof-og-1',
    name: 'Dra. Helena Duarte',
    displayName: 'Dra. Helena Duarte',
    headline: 'Psicologia clínica e terapia cognitivo-comportamental',
    bio: null,
    slug: 'helena-duarte',
    email: 'helena-private@example.com',
    publicEmail: null,
    googleSub: null,
    avatarUrl: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    crp: '08/12345',
    whatsappInstance: null,
    phone: '5542999998888',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: CalendarProviderType.LOCAL,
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
    clinicAddress: 'Rua XV, 100 - Centro',
    defaultSessionPriceCents: 20000,
    pixKey: 'pix-secret',
    pixKeyType: 'RANDOM',
    pixRecipientName: 'Helena',
    pixRecipientCity: 'Curitiba',
    chargeNoShowByDefault: false,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: null,
    approvedBy: null,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

describe('Booking & Clinic patient-facing Open Graph tags and dynamic PNG cards', () => {
  it('renders patient-only OG tags with ?v= cache busting and zero SaaS pitch on /agendar/:slug', async () => {
    let prof = makeProf({ crp: '08/12345', offersOnline: true, offersInPerson: true });
    const prisma = {
      professional: {
        findFirst: vi.fn(async () => prof),
      },
      professionalAvatar: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    try {
      const res1 = await app.inject({ method: 'GET', url: '/agendar/helena-duarte' });
      expect(res1.statusCode).toBe(200);
      expect(res1.body).toContain('<title>Agendar consulta — Dra. Helena Duarte</title>');
      expect(res1.body).toContain('<meta property="og:title" content="Agendar consulta — Dra. Helena Duarte" />');
      expect(res1.body).toContain('<meta property="og:site_name" content="Dra. Helena Duarte" />');
      expect(res1.body).toContain(
        'Escolha o melhor horário para sua consulta com Dra. Helena Duarte (CRP 08/12345). Atendimento online e presencial.',
      );
      expect(res1.body).toContain('<meta property="og:image:type" content="image/png" />');
      expect(res1.body).toContain('<meta property="og:image:width" content="1200" />');
      expect(res1.body).toContain('<meta property="og:image:height" content="630" />');
      expect(res1.body).toContain('<meta property="og:image:alt" content="Agendamento com Dra. Helena Duarte" />');
      expect(res1.body).toContain('<meta name="twitter:card" content="summary_large_image" />');
      expect(res1.body).not.toContain('content="https://vernapsi.com.br/og-image.png"');
      expect(res1.body).not.toContain('sistema para psicólogos');
      expect(res1.body).not.toContain('organize seu consultório');
      expect(res1.body).not.toContain('helena-private@example.com');
      expect(res1.body).not.toContain('5542999998888');

      const hash1 = res1.body.match(/og-image\.png\?v=([a-f0-9]{10})/)?.[1];
      expect(hash1).toMatch(/^[a-f0-9]{10}$/);

      // Updating profile changes the ?v= hash to bust WhatsApp cache automatically
      prof = makeProf({
        displayName: 'Dra. Helena M. Duarte',
        crp: null,
        offersOnline: true,
        offersInPerson: false,
        avatarVersion: 2,
      });
      const res2 = await app.inject({ method: 'GET', url: '/agendar/helena-duarte' });
      expect(res2.statusCode).toBe(200);
      const hash2 = res2.body.match(/og-image\.png\?v=([a-f0-9]{10})/)?.[1];
      expect(hash2).toMatch(/^[a-f0-9]{10}$/);
      expect(hash2).not.toBe(hash1);
      const ogDesc2 =
        res2.body.match(/<meta property="og:description" content="([^"]*)" \/>/)?.[1] ?? '';
      expect(ogDesc2).toBe(
        'Escolha o melhor horário para sua consulta com Dra. Helena M. Duarte. Atendimento online.',
      );
      expect(ogDesc2).not.toContain('CRP');
    } finally {
      await app.close();
    }
  });

  it('serves 1200x630 PNG OG card with ETag/304, custom avatar support, XML safety, and 404 on unknown slug', async () => {
    const customAvatar = await sharp({
      create: { width: 120, height: 120, channels: 4, background: { r: 19, g: 74, b: 49, alpha: 1 } },
    })
      .webp()
      .toBuffer();

    const prof = makeProf({
      displayName: 'Dr. André & Souza <Psi> "Clínico"',
      crp: '06/99999',
      headline: 'Ansiedade, luto & terapia breve <adultos>',
      avatarMode: 'custom',
      avatarVersion: 3,
    });

    const prisma = {
      professional: {
        findFirst: vi.fn(async (args: any) => {
          const slug = args?.where?.slug;
          return slug === 'helena-duarte' ? prof : null;
        }),
      },
      professionalAvatar: {
        findUnique: vi.fn().mockResolvedValue({ imageData: customAvatar }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    try {
      const pngRes = await app.inject({
        method: 'GET',
        url: '/agendar/helena-duarte/og-image.png',
      });
      expect(pngRes.statusCode).toBe(200);
      expect(pngRes.headers['content-type']).toBe('image/png');
      expect(pngRes.headers['x-content-type-options']).toBe('nosniff');
      expect(String(pngRes.headers['cache-control'])).toContain('public, max-age=3600');
      const etag = String(pngRes.headers.etag ?? '');
      expect(etag).toMatch(/^"og-[a-f0-9]{10}"$/);

      const raw = pngRes.rawPayload;
      expect(raw.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
      expect(raw.byteLength).toBeLessThan(200_000);
      const meta = await sharp(raw).metadata();
      expect(meta.width).toBe(1200);
      expect(meta.height).toBe(630);
      expect(meta.format).toBe('png');

      // 304 on matching ETag
      const notModified = await app.inject({
        method: 'GET',
        url: '/agendar/helena-duarte/og-image.png',
        headers: { 'if-none-match': etag },
      });
      expect(notModified.statusCode).toBe(304);

      // Unknown slug returns 404
      const missingRes = await app.inject({
        method: 'GET',
        url: '/agendar/nao-existe/og-image.png',
      });
      expect(missingRes.statusCode).toBe(404);
      expect(missingRes.headers['x-content-type-options']).toBe('nosniff');
    } finally {
      await app.close();
    }
  });

  it('serves clinic patient-facing OG tags and 1200x630 PNG card with logo, ETag/304, and 404 when disabled', async () => {
    const clinicLogo = await sharp({
      create: { width: 160, height: 80, channels: 4, background: { r: 19, g: 74, b: 49, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const clinicRecord = {
      id: 'clinic-og-1',
      slug: 'espaco-calma',
      name: 'Espaço Calma & Escuta',
      publicDescription: 'Psicoterapia para adultos, jovens e casais.',
      publicAddress: 'Av. Paulista, 1000',
      publicPhone: '11999990000',
      publicWebsite: null,
      isActive: true,
      publicBookingEnabled: true,
      letterheadSettings: {
        logoData: clinicLogo,
        logoEtag: '"logo-1"',
        logoVersion: 1,
      },
      members: [],
    };

    const prisma = {
      clinic: {
        findUnique: vi.fn(async (args: any) => {
          if (args?.where?.slug === 'espaco-calma') return clinicRecord;
          if (args?.where?.id === 'clinic-og-1') {
            return {
              id: 'clinic-og-1',
              ownerProfessionalId: 'owner-1',
              billingMode: 'workspace_covers_members',
              isActive: true,
              subscription: {
                id: 'sub-1',
                clinicId: 'clinic-og-1',
                professionalId: null,
                planTier: 'clinic',
                status: 'active',
                billingSource: 'manual',
                currentPeriodEnd: null,
                graceUntil: null,
                manualLockUntil: null,
                entitlementOverrides: {},
              },
            };
          }
          return null;
        }),
      },
      clinicMember: { findFirst: vi.fn().mockResolvedValue(null) },
      clinicRoom: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    try {
      const pageRes = await app.inject({
        method: 'GET',
        url: '/agendar/clinica/espaco-calma',
      });
      expect(pageRes.statusCode).toBe(200);
      expect(pageRes.body).toContain('<meta property="og:title" content="Espaço Calma &amp; Escuta — Agendamento" />');
      expect(pageRes.body).toContain('<meta property="og:site_name" content="Espaço Calma &amp; Escuta" />');
      expect(pageRes.body).toMatch(/\/agendar\/clinica\/espaco-calma\/og-image\.png\?v=[a-f0-9]{10}/);
      expect(pageRes.body).not.toContain('content="https://vernapsi.com.br/og-image.png"');

      const ogRes = await app.inject({
        method: 'GET',
        url: '/agendar/clinica/espaco-calma/og-image.png',
      });
      expect(ogRes.statusCode).toBe(200);
      expect(ogRes.headers['content-type']).toBe('image/png');
      expect(ogRes.rawPayload.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
      expect(ogRes.rawPayload.byteLength).toBeLessThan(200_000);
      const meta = await sharp(ogRes.rawPayload).metadata();
      expect(meta.width).toBe(1200);
      expect(meta.height).toBe(630);

      const etag = String(ogRes.headers.etag ?? '');
      const res304 = await app.inject({
        method: 'GET',
        url: '/agendar/clinica/espaco-calma/og-image.png',
        headers: { 'if-none-match': etag },
      });
      expect(res304.statusCode).toBe(304);

      const missingRes = await app.inject({
        method: 'GET',
        url: '/agendar/clinica/inexistente/og-image.png',
      });
      expect(missingRes.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('escapes XML control/special chars and builds clean description without missing CRP', () => {
    expect(escapeSvgXml('A & B <C> "D" \'E\'\u0007')).toBe(
      'A &amp; B &lt;C&gt; &quot;D&quot; &#39;E&#39;',
    );
    expect(
      buildProfessionalBookingDescription({
        name: 'Maria Clara',
        crp: null,
        offersOnline: false,
        offersInPerson: true,
      }),
    ).toBe('Escolha o melhor horário para sua consulta com Maria Clara. Atendimento presencial.');
  });
});
