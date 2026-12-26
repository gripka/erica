import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppointmentModality, AppointmentStatus } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import { ClinicalRoutineService } from '../src/modules/clinical/clinical-routine.service';
import { PanelService } from '../src/modules/panel/panel.service';
import { renderPanelPage } from '../src/modules/panel/panel.page';
import { OAuthGoogleCalendarProvider } from '../src/providers/calendar/oauth-google-calendar.provider';
import { LocalCalendarProvider } from '../src/providers/calendar/local-calendar.provider';

const PROF_ID = '11111111-1111-4111-8111-111111111111';
const PAT_ID = '22222222-2222-4222-8222-222222222222';
const SERIES_ID = '33333333-3333-4333-8333-333333333333';
const ROOM_ID = '44444444-4444-4444-8444-444444444444';

function makeProfessional(overrides: Record<string, unknown> = {}) {
  return {
    id: PROF_ID,
    name: 'Dra. Clara Teste',
    slug: 'dra-clara-wave2b',
    email: 'clara@vernapsi-test.local',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 0,
    minAdvanceHours: 0,
    isBookingOpen: true,
    bookingWindowDays: 30,
    offersOnline: true,
    offersInPerson: true,
    googleCalendarConnected: true,
    googleCalendarId: 'cal-dedicada',
    googleNeedsReconnect: false,
    autoCreateGoogleMeet: true,
    invitePatientToGoogleEvent: false,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
    clinicAddress: 'Rua Exemplo, 100',
    ...overrides,
  } as any;
}

function makeAppointment(overrides: Record<string, unknown> = {}) {
  const base = DateTime.now().setZone('America/Sao_Paulo').plus({ days: 2 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
  return {
    id: 'aaaa1111-1111-4111-8111-111111111111',
    professionalId: PROF_ID,
    patientId: PAT_ID,
    startsAt: base.toUTC().toJSDate(),
    endsAt: base.plus({ minutes: 50 }).toUTC().toJSDate(),
    status: AppointmentStatus.CONFIRMED,
    modality: AppointmentModality.IN_PERSON,
    googleEventId: 'gev-1',
    googleSyncStatus: 'SYNCED',
    googleSyncError: null,
    googleConflictType: null,
    googleConflictStartsAt: null,
    googleConflictEndsAt: null,
    googleConflictDetectedAt: null,
    meetingUrl: null,
    notes: null,
    seriesId: SERIES_ID,
    recurrenceGroupId: null,
    roomId: ROOM_ID,
    clinicId: '55555555-5555-4555-8555-555555555555',
    priceCents: 20000,
    paymentStatus: 'PENDING',
    paymentMethod: null,
    paidAt: null,
    paymentNotes: null,
    absenceBillingMode: null,
    lgpdConsentAt: null,
    patient: {
      id: PAT_ID,
      name: 'Paciente Série Teste',
      phone: '5511999990000',
      email: 'pat@example.com',
    },
    ...overrides,
  } as any;
}

describe('Onda 2B — Edição em lote de séries, reconciliação Google e UI', () => {
  it('FUNC-15: edição em lote preserva preço de sessões já pagas, atualiza série e enfileira GOOGLE_SYNC', async () => {
    const prof = makeProfessional();
    const a1 = makeAppointment({
      id: 'aaaa1111-1111-4111-8111-111111111111',
      paymentStatus: 'PENDING',
      priceCents: 20000,
      googleEventId: 'gev-1',
    });
    const a2Start = DateTime.fromJSDate(a1.startsAt).plus({ days: 7 }).toJSDate();
    const a2 = makeAppointment({
      id: 'aaaa2222-2222-4222-8222-222222222222',
      startsAt: a2Start,
      endsAt: new Date(a2Start.getTime() + 50 * 60_000),
      paymentStatus: 'PAID',
      priceCents: 18000,
      googleEventId: 'gev-2',
    });
    const a3Start = DateTime.fromJSDate(a1.startsAt).plus({ days: 14 }).toJSDate();
    const a3 = makeAppointment({
      id: 'aaaa3333-3333-4333-8333-333333333333',
      startsAt: a3Start,
      endsAt: new Date(a3Start.getTime() + 50 * 60_000),
      paymentStatus: 'PENDING',
      priceCents: 20000,
      googleEventId: null,
    });

    const updatedRows: Array<{ id: string; data: Record<string, unknown> }> = [];
    const seriesUpdates: Array<Record<string, unknown>> = [];
    const enqueuedSyncs: Array<Record<string, unknown>> = [];

    const prismaMock: any = {
      professional: { findUnique: vi.fn().mockResolvedValue(prof) },
      appointment: {
        findFirst: vi.fn().mockResolvedValue(a1),
        findMany: vi.fn().mockResolvedValue([a1, a2, a3]),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => {
          updatedRows.push({ id: where.id, data });
          const base = [a1, a2, a3].find((r) => r.id === where.id)!;
          return { ...base, ...data };
        }),
      },
      appointmentSeries: {
        updateMany: vi.fn().mockImplementation(async ({ data }: any) => {
          seriesUpdates.push(data);
          return { count: 1 };
        }),
      },
      clinicalEvolution: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $queryRaw: vi.fn().mockResolvedValue([]),
      $transaction: async (cb: any) => cb(prismaMock),
    };

    const schedulingMock: any = {
      enqueueGoogleSyncForAppointment: vi.fn().mockImplementation(async (params: any) => {
        enqueuedSyncs.push(params);
        return true;
      }),
      updateAppointmentEvent: vi.fn(),
    };

    const panelService = new PanelService(prismaMock, schedulingMock);
    const res = await panelService.rescheduleAppointment(PROF_ID, a1.id, {
      scope: 'FUTURE',
      modality: AppointmentModality.ONLINE,
      priceCents: 25000,
    });

    expect(res.updatedCount).toBe(3);
    expect(res.skippedPaidPriceCount).toBe(1);

    const u1 = updatedRows.find((r) => r.id === a1.id)!;
    const u2 = updatedRows.find((r) => r.id === a2.id)!;
    const u3 = updatedRows.find((r) => r.id === a3.id)!;
    expect(u1.data.priceCents).toBe(25000);
    expect(u1.data.modality).toBe(AppointmentModality.ONLINE);
    expect(u1.data.roomId).toBeNull();
    expect(u2.data.priceCents).toBeUndefined(); // PAID preserved!
    expect(u2.data.modality).toBe(AppointmentModality.ONLINE);
    expect(u3.data.priceCents).toBe(25000);

    expect(seriesUpdates).toHaveLength(1);
    expect(seriesUpdates[0]).toMatchObject({
      modality: 'online',
      roomId: null,
      priceCents: 25000,
    });

    expect(enqueuedSyncs).toHaveLength(3);
    expect(enqueuedSyncs.map((s) => s.action)).toEqual([
      'google_update',
      'google_update',
      'google_create',
    ]);
  });

  it('FUNC-08: reconciliação detecta EXTERNAL_MOVED / EXTERNAL_CANCELLED, aplica cooldown e trata invalid_grant', async () => {
    const prof = makeProfessional();
    const now = new Date('2026-12-31T12:00:00.000Z');
    const a1 = makeAppointment({
      id: 'bbbb1111-1111-4111-8111-111111111111',
      startsAt: new Date('2026-12-31T15:00:00.000Z'),
      endsAt: new Date('2026-12-31T15:50:00.000Z'),
      googleEventId: 'ev-moved',
    });
    const a2 = makeAppointment({
      id: 'bbbb2222-2222-4222-8222-222222222222',
      startsAt: new Date('2027-01-01T15:00:00.000Z'),
      endsAt: new Date('2027-01-01T15:50:00.000Z'),
      googleEventId: 'ev-cancelled',
    });

    const updates: Array<{ id: string; data: Record<string, unknown> }> = [];
    const prismaMock: any = {
      professional: {
        findUnique: vi.fn().mockResolvedValue(prof),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([a1, a2]),
        count: vi.fn().mockResolvedValue(2),
        updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
          updates.push({ id: where.id, data });
          return { count: 1 };
        }),
      },
    };

    const listEvents = vi.fn().mockResolvedValue([
      {
        id: 'ev-moved',
        status: 'confirmed',
        startsAt: new Date('2026-12-31T16:00:00.000Z'),
        endsAt: new Date('2026-12-31T16:50:00.000Z'),
      },
      {
        id: 'ev-cancelled',
        status: 'cancelled',
        startsAt: null,
        endsAt: null,
      },
    ]);

    const provider = new OAuthGoogleCalendarProvider(
      prismaMock,
      new LocalCalendarProvider(prismaMock),
      async () => ({
        queryFreeBusy: async () => [],
        insertEvent: async () => ({ eventId: 'x', meetingUrl: null }),
        deleteEvent: async () => undefined,
        listEvents,
      }),
    );

    const first = await provider.reconcileUpcomingGoogleEvents(PROF_ID, { now });
    expect(first.checked).toBe(2);
    expect(first.conflictsFound).toBe(2);
    expect(first.skippedCooldown).toBe(false);
    expect(updates.find((u) => u.id === a1.id)?.data.googleConflictType).toBe('EXTERNAL_MOVED');
    expect(updates.find((u) => u.id === a2.id)?.data.googleConflictType).toBe('EXTERNAL_CANCELLED');

    // Second call within 2 minutes respects cooldown without calling Google API again
    const second = await provider.reconcileUpcomingGoogleEvents(PROF_ID, {
      now: new Date(now.getTime() + 30_000),
    });
    expect(second.skippedCooldown).toBe(true);
    expect(second.conflictsFound).toBe(2);
    expect(listEvents).toHaveBeenCalledTimes(1);

    // invalid_grant marks googleNeedsReconnect
    const revokedProvider = new OAuthGoogleCalendarProvider(
      prismaMock,
      new LocalCalendarProvider(prismaMock),
      async () => ({
        queryFreeBusy: async () => [],
        insertEvent: async () => ({ eventId: 'x', meetingUrl: null }),
        deleteEvent: async () => undefined,
        listEvents: async () => {
          throw new Error('invalid_grant: Token has been expired or revoked.');
        },
      }),
    );
    const revRes = await revokedProvider.reconcileUpcomingGoogleEvents(PROF_ID, {
      now: new Date(now.getTime() + 300_000),
      force: true,
    });
    expect(revRes.needsReconnect).toBe(true);
    expect(revRes.error).toBe('invalid_grant');
    expect(prismaMock.professional.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ googleNeedsReconnect: true }),
      }),
    );
  });

  it('FUNC-08: resolveGoogleConflict trata apply_google (409 conflito / cancelamento) e keep_local (outbox)', async () => {
    const prof = makeProfessional();
    const conflictAppt = makeAppointment({
      id: 'cccc1111-1111-4111-8111-111111111111',
      googleConflictType: 'EXTERNAL_MOVED',
      googleConflictStartsAt: new Date('2026-12-31T16:00:00.000Z'),
      googleConflictEndsAt: new Date('2026-12-31T16:50:00.000Z'),
      googleConflictDetectedAt: new Date('2026-12-31T12:00:00.000Z'),
      roomId: null,
    });

    const prismaConflict: any = {
      professional: { findUnique: vi.fn().mockResolvedValue(prof) },
      appointment: {
        findFirst: vi.fn()
          .mockResolvedValueOnce(conflictAppt)
          .mockResolvedValueOnce({ id: 'other-appt' }),
      },
      $queryRaw: vi.fn().mockResolvedValue([]),
      $transaction: async (cb: any) => cb(prismaConflict),
    };
    const panelConflict = new PanelService(prismaConflict, {} as any);
    await expect(
      panelConflict.resolveGoogleConflict(PROF_ID, conflictAppt.id, 'apply_google'),
    ).rejects.toMatchObject({ statusCode: 409 });

    // keep_local clears conflict and enqueues google_update
    const enqueueFn = vi.fn().mockResolvedValue(true);
    const prismaKeep: any = {
      professional: { findUnique: vi.fn().mockResolvedValue(prof) },
      appointment: {
        findFirst: vi.fn().mockResolvedValue(conflictAppt),
        update: vi.fn().mockImplementation(async ({ data }: any) => ({ ...conflictAppt, ...data })),
      },
    };
    const panelKeep = new PanelService(prismaKeep, { enqueueGoogleSyncForAppointment: enqueueFn } as any);
    const keepRes = await panelKeep.resolveGoogleConflict(PROF_ID, conflictAppt.id, 'keep_local');
    expect(keepRes.outcome).toBe('queued_sync');
    expect(enqueueFn).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: conflictAppt.id,
        action: 'google_update',
      }),
    );
  });

  it('promoteAppointmentQuickDraft retorna 409 quando rascunho já foi promovido e evolução já existe', async () => {
    const prismaMock: any = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      appointment: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'dddd1111-1111-4111-8111-111111111111',
          professionalId: PROF_ID,
          patientId: PAT_ID,
          startsAt: new Date('2026-12-31T14:00:00.000Z'),
          quickDraftCiphertext: null,
          quickDraftIv: null,
          quickDraftTag: null,
          professional: { timezone: 'America/Sao_Paulo' },
        }),
      },
      clinicalEvolution: {
        findFirst: vi.fn().mockResolvedValue({ id: 'evo-existing-1' }),
      },
      $transaction: async (cb: any) => cb(prismaMock),
    };
    const service = new ClinicalRoutineService(prismaMock);
    await expect(
      service.promoteAppointmentQuickDraft(PROF_ID, 'dddd1111-1111-4111-8111-111111111111'),
    ).rejects.toMatchObject({ statusCode: 409 });

    // When no draft and no existing evolution -> 400
    prismaMock.clinicalEvolution.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.promoteAppointmentQuickDraft(PROF_ID, 'dddd1111-1111-4111-8111-111111111111'),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('HTML/JS/CSS do painel incluem controles da Onda 2B e preservam IDs e rótulos de falta', () => {
    const html = renderPanelPage({
      isAuthenticated: true,
      professional: {
        name: 'Dra. Teste',
        slug: 'dra-teste',
        email: 'teste@vernapsi.com.br',
        role: 'professional',
        googleCalendarConnected: true,
      },
    });
    expect(html).toContain('id="rs-modality"');
    expect(html).toContain('id="rs-price"');
    expect(html).toContain('id="agenda-gcal-sync-btn"');
    expect(html).toContain('id="agenda-gcal-conflicts-banner"');
    expect(html).toContain('Falta cobrável');
    expect(html).toContain('Falta justificada');
    expect(html).toContain('id="abs-billed-btn"');
    expect(html).toContain('id="abs-excused-btn"');

    const panelJs = readFileSync(join(process.cwd(), 'public/panel-app.js'), 'utf8');
    expect(panelJs).toContain('/api/panel/integrations/google/reconcile');
    expect(panelJs).toContain('/google-reconcile');
    expect(panelJs).toContain('Aplicar do Google');
    expect(panelJs).toContain('Manter do VernaPsi');
  });
});
