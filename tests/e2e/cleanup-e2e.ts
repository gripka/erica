import { PrismaClient } from '@prisma/client';

const E2E_SLUG = 'e2e-smoke-psi';

function assertSafeTestDatabaseUrl(urlStr: string): string {
  if (!urlStr) {
    throw new Error('DATABASE_URL/TEST_DATABASE_URL é obrigatório para cleanup E2E.');
  }
  const parsed = new URL(urlStr);
  const dbName = parsed.pathname.replace(/^\/+/, '').toLowerCase();
  if (!dbName.includes('test')) {
    throw new Error(
      `Recusando executar cleanup E2E contra o banco "${dbName}". O nome deve conter "test".`,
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
    const existing = await prisma.professional.findFirst({ where: { slug: E2E_SLUG } });
    if (existing) {
      await prisma.integrationOutbox.deleteMany({ where: { professionalId: existing.id } });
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
    console.log(JSON.stringify({ ok: true, cleaned: Boolean(existing) }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
