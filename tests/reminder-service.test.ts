import { ChatState, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import { ReminderService } from '../src/modules/reminders/reminder.service';
import { MockWhatsAppProvider } from '../src/providers/whatsapp/mock-whatsapp.provider';

describe('ReminderService', () => {
  it('sends 24h reminder once and sets AWAITING_REMINDER_RESPONSE session', async () => {
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const startsAt = DateTime.fromISO('2026-12-14T09:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const candidate = {
      id: 'appt-1',
      professionalId: 'prof-1',
      patientId: 'pat-1',
      startsAt,
      endsAt: new Date(startsAt.getTime() + 50 * 60_000),
      status: 'CONFIRMED',
      reminderSentAt: null,
      professional: {
        id: 'prof-1',
        name: 'Dra. Ana Silva',
        slug: 'psicologo-principal',
        timezone: 'America/Sao_Paulo',
        whatsappInstance: 'psicologo-principal',
      },
      patient: {
        id: 'pat-1',
        phone: '5511999998888',
        name: 'Maria Clara',
      },
    };

    const upsertSession = vi.fn().mockResolvedValue({});
    const prismaMock = {
      appointment: {
        findMany: vi.fn().mockResolvedValue([candidate]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      chatSession: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: upsertSession,
      },
    } as unknown as PrismaClient;

    const whatsapp = new MockWhatsAppProvider();
    const service = new ReminderService(prismaMock, whatsapp, {
      hoursBefore: 24,
      logger: { info: vi.fn(), error: vi.fn() },
    });

    const report = await service.runOnce({ now });

    expect(report.checked).toBe(1);
    expect(report.sent).toBe(1);
    expect(report.skipped).toBe(0);
    expect(report.errors).toBe(0);
    expect(report.sentMessages[0]?.message).toContain('1) Confirmar presença');
    expect(report.sentMessages[0]?.message).toContain('2) Cancelar consulta');
    expect(upsertSession).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          state: ChatState.AWAITING_REMINDER_RESPONSE,
        }),
      }),
    );
  });

  it('skips appointment already claimed by another worker (idempotency)', async () => {
    const now = new Date('2026-12-13T13:00:00Z');
    const startsAt = new Date('2026-12-14T12:00:00Z');

    const prismaMock = {
      appointment: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'appt-dup',
            professionalId: 'prof-1',
            patientId: 'pat-1',
            startsAt,
            endsAt: new Date(startsAt.getTime() + 50 * 60_000),
            professional: {
              name: 'Dra. Ana Silva',
              slug: 'psicologo-principal',
              timezone: 'America/Sao_Paulo',
              whatsappInstance: 'psicologo-principal',
            },
            patient: {
              phone: '5511999998888',
              name: 'Carlos',
            },
          },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as PrismaClient;

    const whatsapp = new MockWhatsAppProvider();
    const service = new ReminderService(prismaMock, whatsapp, {
      logger: { info: vi.fn(), error: vi.fn() },
    });

    const report = await service.runOnce({ now });

    expect(report.sent).toBe(0);
    expect(report.skipped).toBe(1);
    expect(whatsapp.getOutbox('5511999998888')).toHaveLength(0);
  });

  it('reverts reminderSentAt claim if WhatsApp delivery fails and does not clobber active sessions', async () => {
    const now = new Date('2026-12-13T13:00:00Z');
    const startsAt = new Date('2026-12-14T12:00:00Z');

    const updateManyMock = vi
      .fn()
      .mockResolvedValueOnce({ count: 1 }) // claim
      .mockResolvedValueOnce({ count: 1 }); // revert

    const prismaMock = {
      appointment: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'appt-err',
            professionalId: 'prof-1',
            patientId: 'pat-1',
            startsAt,
            endsAt: new Date(startsAt.getTime() + 50 * 60_000),
            professional: {
              name: 'Dra. Ana Silva',
              slug: 'psicologo-principal',
              timezone: 'America/Sao_Paulo',
              whatsappInstance: 'psicologo-principal',
            },
            patient: {
              phone: '5511999998888',
              name: 'Carlos',
            },
          },
        ]),
        updateMany: updateManyMock,
      },
    } as unknown as PrismaClient;

    const failingWhatsApp = {
      sendText: vi.fn().mockRejectedValue(new Error('Network timeout')),
      parseWebhook: vi.fn(),
    };

    const service = new ReminderService(prismaMock, failingWhatsApp, {
      logger: { info: vi.fn(), error: vi.fn() },
    });

    const report = await service.runOnce({ now });

    expect(report.sent).toBe(0);
    expect(report.errors).toBe(1);
    expect(updateManyMock).toHaveBeenLastCalledWith({
      where: { id: 'appt-err', reminderSentAt: now },
      data: { reminderSentAt: null },
    });
  });

  it('does not overwrite an active non-expired conversation session', async () => {
    const now = new Date('2026-12-13T13:00:00Z');
    const startsAt = new Date('2026-12-14T12:00:00Z');

    const upsertSession = vi.fn();
    const prismaMock = {
      appointment: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'appt-2',
            professionalId: 'prof-1',
            patientId: 'pat-1',
            startsAt,
            endsAt: new Date(startsAt.getTime() + 50 * 60_000),
            professional: {
              name: 'Dra. Ana Silva',
              slug: 'psicologo-principal',
              timezone: 'America/Sao_Paulo',
              whatsappInstance: 'psicologo-principal',
            },
            patient: {
              phone: '5511999998888',
              name: 'Beatriz',
            },
          },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      chatSession: {
        findUnique: vi.fn().mockResolvedValue({
          state: ChatState.SELECTING_TIME,
          expiresAt: new Date(now.getTime() + 10 * 60_000),
        }),
        upsert: upsertSession,
      },
    } as unknown as PrismaClient;

    const whatsapp = new MockWhatsAppProvider();
    const service = new ReminderService(prismaMock, whatsapp, {
      logger: { info: vi.fn(), error: vi.fn() },
    });

    const report = await service.runOnce({ now });

    expect(report.sent).toBe(1);
    expect(upsertSession).not.toHaveBeenCalled();
  });
});
