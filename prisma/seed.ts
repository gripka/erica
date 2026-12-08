import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_WEEKLY_RULES = [1, 2, 3, 4, 5].flatMap((dayOfWeek) => [
  { dayOfWeek, startTime: '08:00', endTime: '12:00', isActive: true },
  { dayOfWeek, startTime: '14:00', endTime: '18:00', isActive: true },
]);

async function main() {
  const slug = process.env.SEED_PROFESSIONAL_SLUG?.trim() || 'psicologo-principal';
  const name = process.env.SEED_PROFESSIONAL_NAME?.trim() || 'Dra. Ana Silva';
  const phone = process.env.SEED_PROFESSIONAL_PHONE?.trim() || '5511999990000';
  const whatsappInstance =
    process.env.EVOLUTION_DEFAULT_INSTANCE?.trim() || slug;
  const googleCalendarId =
    process.env.SEED_GOOGLE_CALENDAR_ID?.trim() || null;

  const professional = await prisma.professional.upsert({
    where: { slug },
    update: {
      name,
      phone,
      whatsappInstance,
      ...(googleCalendarId ? { googleCalendarId } : {}),
    },
    create: {
      name,
      slug,
      phone,
      whatsappInstance,
      timezone: 'America/Sao_Paulo',
      sessionDurationMinutes: 50,
      bufferMinutes: 10,
      minAdvanceHours: 2,
      isBookingOpen: true,
      bookingWindowDays: 30,
      calendarProvider: googleCalendarId ? 'GOOGLE' : 'LOCAL',
      googleCalendarId,
      isActive: true,
    },
  });

  const existingRulesCount = await prisma.availabilityRule.count({
    where: { professionalId: professional.id },
  });

  if (existingRulesCount === 0) {
    await prisma.availabilityRule.createMany({
      data: DEFAULT_WEEKLY_RULES.map((rule) => ({
        professionalId: professional.id,
        ...rule,
      })),
    });
    console.log(
      `[seed] Created ${DEFAULT_WEEKLY_RULES.length} default weekly availability rules for "${professional.slug}".`,
    );
  } else {
    console.log(
      `[seed] Preserved ${existingRulesCount} existing availability rules for "${professional.slug}".`,
    );
  }

  console.log(`[seed] Professional ready: ${professional.name} (${professional.slug})`);
}

main()
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
