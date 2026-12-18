import { PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import {
  resolveGoogleCalendarForegroundColor,
} from '../src/providers/calendar/calendar.provider';
import {
  GoogleApisCalendarClient,
  GoogleCalendarClient,
  GoogleCalendarNotFoundError,
} from '../src/providers/calendar/google-calendar.client';
import { GoogleCalendarProvider } from '../src/providers/calendar/google-calendar.provider';
import {
  LocalCalendarProvider,
  SlotUnavailableError,
} from '../src/providers/calendar/local-calendar.provider';

function createFakeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'prof-1',
    name: 'Dra. Ana Silva',
    slug: 'psicologo-principal',
    email: null,
    googleSub: null,
    avatarUrl: null,
    crp: null,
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
    calendarProvider: 'GOOGLE',
    googleCalendarId: 'ana@group.calendar.google.com',
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: false,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: null,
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
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('GoogleCalendarProvider', () => {
  it('filters out slots occupied in Google freebusy', async () => {
    const professional = createFakeProfessional();
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const prismaMock = {
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue([
          { dayOfWeek: 1, startTime: '08:00', endTime: '12:00', isActive: true },
        ]),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    const googleClient: GoogleCalendarClient = {
      queryFreeBusy: vi.fn().mockResolvedValue([
        {
          start: DateTime.fromISO('2026-12-14T09:00:00', {
            zone: 'America/Sao_Paulo',
          }).toJSDate(),
          end: DateTime.fromISO('2026-12-14T10:00:00', {
            zone: 'America/Sao_Paulo',
          }).toJSDate(),
        },
      ]),
      insertEvent: vi.fn(),
      deleteEvent: vi.fn(),
    };

    const provider = new GoogleCalendarProvider(
      prismaMock,
      new LocalCalendarProvider(prismaMock),
      googleClient,
    );

    const slots = await provider.getAvailableSlots(professional, '2026-12-14', now);
    expect(slots.map((s) => s.label)).toEqual(['08:00', '10:00', '11:00']);
  });

  it('creates Google Calendar event and persists googleEventId', async () => {
    const professional = createFakeProfessional();
    const startsAt = DateTime.fromISO('2026-12-14T09:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const endsAt = DateTime.fromISO('2026-12-14T09:50:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const updateMock = vi.fn().mockResolvedValue({});
    const deleteMock = vi.fn().mockResolvedValue({});
    const prismaMock = {
      professional: {
        findUnique: vi.fn().mockResolvedValue(professional),
      },
      appointment: {
        update: updateMock,
        delete: deleteMock,
      },
    } as unknown as PrismaClient;

    const localProviderMock = {
      createEvent: vi.fn().mockResolvedValue({
        appointmentId: 'appt-123',
        googleEventId: null,
        startsAt,
        endsAt,
      }),
    } as unknown as LocalCalendarProvider;

    const googleClient: GoogleCalendarClient = {
      queryFreeBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn().mockResolvedValue({ eventId: 'gcal-evt-999' }),
      deleteEvent: vi.fn(),
    };

    const provider = new GoogleCalendarProvider(
      prismaMock,
      localProviderMock,
      googleClient,
    );

    const created = await provider.createEvent({
      professionalId: professional.id,
      patientId: 'pat-1',
      patientName: 'Maria Clara',
      startsAt,
      endsAt,
    });

    expect(created.googleEventId).toBe('gcal-evt-999');
    expect(googleClient.insertEvent).toHaveBeenCalledWith({
      calendarId: professional.googleCalendarId,
      summary: 'Consulta - Maria Clara',
      startsAt,
      endsAt,
      timeZone: professional.timezone,
    });
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: 'appt-123' },
      data: { googleEventId: 'gcal-evt-999' },
    });
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('rejects booking when Google freebusy reports conflict', async () => {
    const professional = createFakeProfessional();
    const startsAt = DateTime.fromISO('2026-12-14T09:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const endsAt = DateTime.fromISO('2026-12-14T09:50:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const prismaMock = {
      professional: {
        findUnique: vi.fn().mockResolvedValue(professional),
      },
    } as unknown as PrismaClient;

    const localProviderMock = {
      createEvent: vi.fn(),
    } as unknown as LocalCalendarProvider;

    const googleClient: GoogleCalendarClient = {
      queryFreeBusy: vi.fn().mockResolvedValue([{ start: startsAt, end: endsAt }]),
      insertEvent: vi.fn(),
      deleteEvent: vi.fn(),
    };

    const provider = new GoogleCalendarProvider(
      prismaMock,
      localProviderMock,
      googleClient,
    );

    await expect(
      provider.createEvent({
        professionalId: professional.id,
        patientId: 'pat-1',
        patientName: 'Maria Clara',
        startsAt,
        endsAt,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
    expect(localProviderMock.createEvent).not.toHaveBeenCalled();
  });

  it('compensates local booking if Google insertEvent fails', async () => {
    const professional = createFakeProfessional();
    const startsAt = DateTime.fromISO('2026-12-14T09:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const endsAt = DateTime.fromISO('2026-12-14T09:50:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const deleteMock = vi.fn().mockResolvedValue({});
    const prismaMock = {
      professional: {
        findUnique: vi.fn().mockResolvedValue(professional),
      },
      appointment: {
        delete: deleteMock,
      },
    } as unknown as PrismaClient;

    const localProviderMock = {
      createEvent: vi.fn().mockResolvedValue({
        appointmentId: 'appt-rollback-1',
        googleEventId: null,
        startsAt,
        endsAt,
      }),
    } as unknown as LocalCalendarProvider;

    const googleClient: GoogleCalendarClient = {
      queryFreeBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn().mockRejectedValue(new Error('Google API 500')),
      deleteEvent: vi.fn(),
    };

    const provider = new GoogleCalendarProvider(
      prismaMock,
      localProviderMock,
      googleClient,
    );

    await expect(
      provider.createEvent({
        professionalId: professional.id,
        patientId: 'pat-1',
        patientName: 'Maria Clara',
        startsAt,
        endsAt,
      }),
    ).rejects.toThrow('Google API 500');

    expect(deleteMock).toHaveBeenCalledWith({
      where: { id: 'appt-rollback-1' },
    });
  });

  it('deletes Google Calendar event when cancelling an appointment', async () => {
    const professional = createFakeProfessional();

    const prismaMock = {
      appointment: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'appt-1',
          googleEventId: 'gcal-evt-555',
          professional: { googleCalendarId: professional.googleCalendarId },
        }),
      },
    } as unknown as PrismaClient;

    const localProviderMock = {
      cancelEvent: vi.fn().mockResolvedValue(undefined),
    } as unknown as LocalCalendarProvider;

    const googleClient: GoogleCalendarClient = {
      queryFreeBusy: vi.fn(),
      insertEvent: vi.fn(),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    };

    const provider = new GoogleCalendarProvider(
      prismaMock,
      localProviderMock,
      googleClient,
    );

    await provider.cancelEvent({
      professionalId: professional.id,
      appointmentId: 'appt-1',
    });

    expect(localProviderMock.cancelEvent).toHaveBeenCalledTimes(1);
    expect(googleClient.deleteEvent).toHaveBeenCalledWith({
      calendarId: professional.googleCalendarId,
      eventId: 'gcal-evt-555',
    });
  });

  it('computes high-contrast foregroundColor for calendar palette and exposes GoogleCalendarNotFoundError', () => {
    expect(resolveGoogleCalendarForegroundColor('#134a31')).toBe('#ffffff');
    expect(resolveGoogleCalendarForegroundColor('#2563eb')).toBe('#ffffff');
    expect(resolveGoogleCalendarForegroundColor('#f3f4f6')).toBe('#111827');
    const err = new GoogleCalendarNotFoundError('gone@group.calendar.google.com');
    expect(err.name).toBe('GoogleCalendarNotFoundError');
    expect(err.calendarId).toBe('gone@group.calendar.google.com');
    expect(typeof GoogleApisCalendarClient.prototype.updateCalendarColor).toBe('function');
  });
});
