import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import {
  evaluateSubscriptionAccess,
  assertSubscriptionOperational,
  EntitlementError,
} from '../src/modules/entitlements/entitlements';
import { renderAwaitingActivationPage } from '../src/modules/auth/awaiting-activation.page';
import { renderPlansPage } from '../src/modules/legal/plans.page';
import { renderAccessCodePage } from '../src/modules/invites/access-code.page';
import { renderLoginPage } from '../src/modules/auth/login.page';
import { AdminService } from '../src/modules/admin/admin.service';
import { loadEnv } from '../src/config/env';

const baseEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
  APP_BASE_URL: 'https://vernapsi.com.br',
  ADMIN_API_KEY: 'test-admin-api-key-0123456789abcdef',
  SESSION_SECRET: 'test-session-secret-0123456789abcdef',
  TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  CLINICAL_DATA_ENCRYPTION_KEY: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
});

describe('Stage 22: trial progress, safe expiration, approval email & waitlist UI', () => {
  it('computes emerald / amber / danger tones and progress percentage accurately', () => {
    const start = new Date('2026-12-01T12:00:00Z');
    const end = new Date('2026-12-15T12:00:00Z'); // 14-day trial

    const emerald = evaluateSubscriptionAccess(
      { status: 'trialing', trialStartedAt: start, currentPeriodEnd: end },
      new Date('2026-12-05T12:00:00Z'), // 10 days remaining
    );
    expect(emerald.isOperationalActive).toBe(true);
    expect(emerald.isTrialing).toBe(true);
    expect(emerald.isTrialExpired).toBe(false);
    expect(emerald.trialDaysRemaining).toBe(10);
    expect(emerald.trialTotalDays).toBe(14);
    expect(emerald.trialTone).toBe('emerald');
    expect(emerald.trialProgressPct).toBe(71);

    const amber = evaluateSubscriptionAccess(
      { status: 'trialing', trialStartedAt: start, currentPeriodEnd: end },
      new Date('2026-12-11T12:00:00Z'), // 4 days remaining
    );
    expect(amber.trialDaysRemaining).toBe(4);
    expect(amber.trialTone).toBe('amber');

    const danger = evaluateSubscriptionAccess(
      { status: 'trialing', trialStartedAt: start, currentPeriodEnd: end },
      new Date('2026-12-13T12:00:00Z'), // 2 days remaining
    );
    expect(danger.trialDaysRemaining).toBe(2);
    expect(danger.trialTone).toBe('danger');
  });

  it('transitions expired trial into safe read-only CFP/LGPD mode', () => {
    const expired = evaluateSubscriptionAccess(
      {
        status: 'trialing',
        trialStartedAt: new Date('2026-11-01T00:00:00Z'),
        currentPeriodEnd: new Date('2026-11-15T00:00:00Z'),
      },
      new Date('2026-11-16T00:00:00Z'),
    );
    expect(expired.isOperationalActive).toBe(false);
    expect(expired.isTrialing).toBe(false);
    expect(expired.isTrialExpired).toBe(true);
    expect(expired.isReadOnlyGraceExpired).toBe(true);
    expect(expired.trialDaysRemaining).toBe(0);
    expect(expired.trialProgressPct).toBe(0);
    expect(expired.trialTone).toBe('danger');
    expect(() => assertSubscriptionOperational(expired)).toThrow(EntitlementError);
  });

  it('sends approval email strictly on pending_approval -> active and tolerates email errors', async () => {
    const sendEmail = vi.fn().mockResolvedValue({ sent: true, messageId: 'm1' });
    const warn = vi.fn();
    const prismaMock = {
      professional: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'p1',
          name: 'Ana Silva',
          email: 'ana@example.com',
          role: 'professional',
          accountStatus: 'pending_approval',
          approvedAt: null,
          isActive: true,
        }),
        update: vi.fn().mockResolvedValue({
          id: 'p1',
          accountStatus: 'active',
          approvedAt: new Date('2026-12-22T12:00:00Z'),
        }),
      },
      adminAuditLog: { create: vi.fn().mockResolvedValue({}) },
    } as any;

    const svc = new AdminService(prismaMock, baseEnv, undefined, {
      emailProvider: { name: 'mock', sendEmail },
      logger: { warn, error: vi.fn() },
    });

    const okRes = await svc.updateAccountStatus({
      actorId: 'admin-1',
      targetId: 'p1',
      action: 'approve',
    });
    expect(okRes.emailSent).toBe(true);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0]?.[0]?.subject).toBe('Seu acesso ao VernaPsi foi liberado');
    expect(sendEmail.mock.calls[0]?.[0]?.html).toContain('#134a31');
    expect(sendEmail.mock.calls[0]?.[0]?.html).toContain('#f8f7f3');

    // Fault tolerance: approval must succeed even when email provider throws
    sendEmail.mockRejectedValueOnce(new Error('Resend 503'));
    const failEmailRes = await svc.updateAccountStatus({
      actorId: 'admin-1',
      targetId: 'p1',
      action: 'approve',
    });
    expect(failEmailRes.accountStatus).toBe('active');
    expect(failEmailRes.emailSent).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('renders /aguardando-ativacao, /planos, /acesso and /login cleanly without inline handlers or bloat', () => {
    const aaHtml = renderAwaitingActivationPage({ name: 'Ana', email: 'ana@ex.com' });
    expect(aaHtml).toContain('lang="pt-BR"');
    expect(aaHtml).toContain('aa-redeem-form');
    expect(aaHtml).not.toContain('/panel-app.js');
    expect(aaHtml).not.toMatch(/\son[a-z]+\s*=/i);

    const plansHtml = renderPlansPage();
    expect(plansHtml).toContain('id="pedir-acesso"');
    expect(plansHtml).toContain('id="plans-waitlist-form"');

    const accHtml = renderAccessCodePage({});
    expect(accHtml).toContain('id="pedir-acesso"');
    expect(accHtml).toContain('id="acc-waitlist-form"');

    const loginHtml = renderLoginPage();
    expect(Buffer.byteLength(loginHtml, 'utf8')).toBeLessThan(20_000);
    expect(loginHtml).toContain('/acesso#pedir-acesso');
    expect(loginHtml).toContain('/aguardando-ativacao');
  });

  it('serves awaiting-activation, waitlist API, stealth admin waitlist, and logout alias cleanly', async () => {
    const waitlistRows: any[] = [];
    const prismaMock = {
      accessWaitlistRequest: {
        create: vi.fn(async ({ data }: any) => {
          const row = {
            id: '00000000-0000-4000-8000-000000000099',
            name: data.name,
            email: data.email,
            desiredPlanTier: data.desiredPlanTier,
            note: data.note ?? null,
            status: data.status ?? 'pending',
            createdAt: new Date('2026-12-22T15:00:00Z'),
          };
          waitlistRows.push(row);
          return row;
        }),
        findMany: vi.fn(async () => waitlistRows),
      },
      session: {
        findUnique: vi.fn().mockResolvedValue(null),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    } as any;

    const app = await buildApp({ env: baseEnv, prisma: prismaMock });
    try {
      const aaUnauth = await app.inject({
        method: 'GET',
        url: '/aguardando-ativacao',
      });
      expect(aaUnauth.statusCode).toBe(302);
      expect(aaUnauth.headers.location).toBe('/login');

      const badWaitlist = await app.inject({
        method: 'POST',
        url: '/api/access-requests',
        payload: { name: 'A', email: 'not-an-email' },
      });
      expect(badWaitlist.statusCode).toBe(400);
      expect(badWaitlist.headers['cache-control']).toBe('no-store');

      const okWaitlist = await app.inject({
        method: 'POST',
        url: '/api/access-requests',
        payload: {
          name: 'Dra. Carla Mendes',
          email: 'carla@consultorio.com.br',
          desiredPlanTier: 'shared_room',
          note: 'Quero dividir sala com uma colega.',
        },
      });
      expect(okWaitlist.statusCode).toBe(201);
      expect(okWaitlist.headers['cache-control']).toBe('no-store');
      expect(okWaitlist.json().ok).toBe(true);
      expect(okWaitlist.json().desiredPlanTier).toBe('shared_room');
      expect(waitlistRows).toHaveLength(1);

      const adminStealth = await app.inject({
        method: 'GET',
        url: '/api/admin/access-requests',
      });
      expect(adminStealth.statusCode).toBe(404);

      const logoutAlias = await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
      });
      expect(logoutAlias.statusCode).toBe(200);
      expect(logoutAlias.json()).toEqual({ ok: true });
      const setCookie = String(logoutAlias.headers['set-cookie'] ?? '');
      expect(setCookie).toMatch(/Max-Age=0/i);

      const robotsRes = await app.inject({
        method: 'GET',
        url: '/robots.txt',
      });
      expect(robotsRes.statusCode).toBe(200);
      expect(robotsRes.body).toContain('Disallow: /aguardando-ativacao');
    } finally {
      await app.close();
    }
  });
});
