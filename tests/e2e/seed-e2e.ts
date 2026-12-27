import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { hashAppointmentActionToken } from '../../src/modules/self-service/appointment-action-token';
import { hashPasswordScrypt } from '../../src/modules/invites/access-codes.service';

const E2E_SLUG = 'e2e-smoke-psi';
const E2E_EMAIL = 'e2e-smoke@vernapsi-test.local';
const E2E_PASSWORD = process.env.E2E_PASSWORD || 'VernaPsiE2E!2026';
const TIMEZONE = 'America/Sao_Paulo';

function assertSafeTestDatabaseUrl(urlStr: string): string {
  if (!urlStr) {
    throw new Error('DATABASE_URL/TEST_DATABASE_URL é obrigatório para seed E2E.');
  }
  const parsed = new URL(urlStr);
  const dbName = parsed.pathname.replace(/^\/+/, '').toLowerCase();
  if (!dbName.includes('test')) {
    throw new Error(
      `Recusando executar seed E2E contra o banco "${dbName}". O nome deve conter "test".`,
    );
  }
  return urlStr;
}

async function main() {
  const dbUrl = assertSafeTestDatabaseUrl(
    process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '',
  );
  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  await prisma.$connect();

  try {
    // Cleanup any previous run for idempotency
    const existing = await prisma.professional.findFirst({ where: { slug: E2E_SLUG } });
    if (existing) {
      await prisma.clinicalEvolution.deleteMany({ where: { professionalId: existing.id } });
      await prisma.issuedDocument.deleteMany({ where: { professionalId: existing.id } });
      await prisma.appointment.deleteMany({ where: { professionalId: existing.id } });
      await prisma.appointmentSeries.deleteMany({ where: { professionalId: existing.id } });
      await prisma.availabilityRule.deleteMany({ where: { professionalId: existing.id } });
      await prisma.patient.deleteMany({ where: { professionalId: existing.id } });
      await prisma.session.deleteMany({ where: { professionalId: existing.id } });
      await prisma.subscription.deleteMany({ where: { professionalId: existing.id } });
      await prisma.professionalCredential.deleteMany({ where: { professionalId: existing.id } });
      await prisma.professional.delete({ where: { id: existing.id } });
    }

    const prof = await prisma.professional.create({
      data: {
        name: 'Dra. Helena E2E',
        slug: E2E_SLUG,
        email: E2E_EMAIL,
        crp: '06/987654',
        timezone: TIMEZONE,
        sessionDurationMinutes: 50,
        bufferMinutes: 10,
        minAdvanceHours: 0,
        bookingWindowDays: 30,
        isBookingOpen: true,
        offersOnline: true,
        offersInPerson: true,
        requireBookingApproval: false,
        role: 'professional',
        accountStatus: 'active',
        isActive: true,
      },
    });

    await prisma.subscription.create({
      data: {
        professionalId: prof.id,
        planTier: 'solo',
        status: 'active',
        billingSource: 'manual',
      },
    });

    const passwordHash = await hashPasswordScrypt(E2E_PASSWORD);
    await prisma.professionalCredential.create({
      data: {
        professionalId: prof.id,
        passwordHash,
      },
    });

    // Weekly availability Monday-Friday 08:00-19:00
    await prisma.availabilityRule.createMany({
      data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        professionalId: prof.id,
        dayOfWeek,
        startTime: '08:00',
        endTime: '19:00',
        isActive: true,
      })),
    });

    const regularPatient = await prisma.patient.create({
      data: {
        professionalId: prof.id,
        name: 'Mariana Paciente E2E',
        phone: '5511988887777',
        email: 'mariana-e2e@vernapsi-test.local',
      },
    });

    await prisma.patient.create({
      data: {
        professionalId: prof.id,
        name: 'Carlos Espera E2E',
        phone: '5511977776666',
        email: 'carlos-e2e@vernapsi-test.local',
        waitingList: true,
        preferredModality: AppointmentModality.ONLINE,
      },
    });

    // Seed a 2-occurrence weekly series so E2E can cancel it and inspect #waiting-list-banner
    let firstMon = DateTime.now().setZone(TIMEZONE).startOf('day').plus({ weeks: 2 });
    while (firstMon.weekday !== 1) firstMon = firstMon.plus({ days: 1 });
    const start1 = firstMon.set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
    const end1 = start1.plus({ minutes: 50 });
    const start2 = start1.plus({ weeks: 1 });
    const end2 = start2.plus({ minutes: 50 });

    const series = await prisma.appointmentSeries.create({
      data: {
        professionalId: prof.id,
        patientId: regularPatient.id,
        frequency: 'weekly',
        weekday: 1,
        startTime: '10:00',
        durationMinutes: 50,
        modality: 'online',
        totalOccurrences: 2,
        isActive: true,
      },
    });

    await prisma.appointment.createMany({
      data: [
        {
          professionalId: prof.id,
          patientId: regularPatient.id,
          seriesId: series.id,
          startsAt: start1.toUTC().toJSDate(),
          endsAt: end1.toUTC().toJSDate(),
          modality: AppointmentModality.ONLINE,
          status: AppointmentStatus.CONFIRMED,
        },
        {
          professionalId: prof.id,
          patientId: regularPatient.id,
          seriesId: series.id,
          startsAt: start2.toUTC().toJSDate(),
          endsAt: end2.toUTC().toJSDate(),
          modality: AppointmentModality.ONLINE,
          status: AppointmentStatus.CONFIRMED,
        },
      ],
    });

    const confirmApptStart = DateTime.now().setZone(TIMEZONE).startOf('day').plus({ days: 4 }).set({ hour: 11, minute: 0 });
    const cancelApptStart = confirmApptStart.plus({ days: 1 });
    const e2eConfirmAppt = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: regularPatient.id,
        startsAt: confirmApptStart.toUTC().toJSDate(),
        endsAt: confirmApptStart.plus({ minutes: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });
    const e2eCancelAppt = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: regularPatient.id,
        startsAt: cancelApptStart.toUTC().toJSDate(),
        endsAt: cancelApptStart.plus({ minutes: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });
    await prisma.appointmentActionToken.createMany({
      data: [
        {
          appointmentId: e2eConfirmAppt.id,
          tokenHash: hashAppointmentActionToken('e2e-self-service-confirm-token-2026'),
          expiresAt: confirmApptStart.plus({ minutes: 50 }).toUTC().toJSDate(),
        },
        {
          appointmentId: e2eCancelAppt.id,
          tokenHash: hashAppointmentActionToken('e2e-self-service-cancel-token-2026'),
          expiresAt: cancelApptStart.plus({ minutes: 50 }).toUTC().toJSDate(),
        },
      ],
    });

    console.log(JSON.stringify({ ok: true, slug: E2E_SLUG, email: E2E_EMAIL }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
