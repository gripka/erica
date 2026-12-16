import { PrismaClient } from '@prisma/client';
import { loadEnv } from '../src/config/env';
import { resolveClinicalEncryptionKeys } from '../src/lib/crypto';
import {
  ClinicalBackfillStats,
  runClinicalEncryptionBackfill,
} from '../src/lib/clinical-backfill';

export { runClinicalEncryptionBackfill, type ClinicalBackfillStats };

async function main(): Promise<void> {
  const env = loadEnv();
  const keys = resolveClinicalEncryptionKeys(env);
  const prisma = new PrismaClient();
  try {
    const stats = await runClinicalEncryptionBackfill(prisma, keys);
    console.log(JSON.stringify({ ok: true, stats }));
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(
      'Backfill falhou:',
      err instanceof Error ? err.message : 'Unknown error',
    );
    process.exit(1);
  });
}
