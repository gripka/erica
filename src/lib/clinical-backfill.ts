import { PrismaClient } from '@prisma/client';
import {
  ClinicalEncryptionKeySet,
  decryptClinicalText,
  encryptClinicalText,
  isEncryptedClinicalText,
  resolveClinicalEncryptionKeys,
} from './crypto';
import { loadEnv } from '../config/env';

export interface ClinicalBackfillStats {
  patientsScanned: number;
  patientsUpdated: number;
  patientFieldsUpdated: number;
  evolutionsScanned: number;
  evolutionsUpdated: number;
  evolutionFieldsUpdated: number;
  documentsScanned: number;
  documentsUpdated: number;
  appointmentsScanned: number;
  appointmentsUpdated: number;
  agendaItemsScanned: number;
  agendaItemsUpdated: number;
}

const PATIENT_ENCRYPTED_FIELDS = [
  'cpf',
  'rg',
  'notes',
  'guardianName',
  'guardianRelationship',
  'guardianPhone',
  'guardianCpf',
  'financialResponsibleCpf',
  'anamnesisNotes',
  'clinicalHistory',
] as const;

type PatientEncryptedField = (typeof PATIENT_ENCRYPTED_FIELDS)[number];

/**
 * Ensures a nullable clinical string is encrypted under the active primaryKey (with tenant AAD),
 * rotating ciphertext if currently protected only by a fallback key.
 */
function ensureFieldEncrypted(
  stored: string | null | undefined,
  professionalId: string,
  keys: ClinicalEncryptionKeySet,
): string | undefined {
  if (stored === null || stored === undefined) {
    return undefined;
  }

  if (isEncryptedClinicalText(stored)) {
    try {
      // Already encrypted under current primaryKey + tenant AAD
      decryptClinicalText(stored, keys.primaryKey, { aad: professionalId });
      return undefined;
    } catch {
      const plaintext = decryptClinicalText(stored, keys.primaryKey, {
        aad: professionalId,
        fallbackKeys: keys.fallbackKeys,
      });
      return encryptClinicalText(plaintext, keys.primaryKey, professionalId);
    }
  }

  const trimmed = stored.trim();
  if (!trimmed) {
    return undefined;
  }
  return encryptClinicalText(trimmed, keys.primaryKey, professionalId);
}

/**
 * Idempotently encrypts plaintext clinical fields and rotates legacy fallback ciphertext
 * across Patient, ClinicalEvolution, IssuedDocument, Appointment transcripts, and AgendaItem notes.
 */
export async function runClinicalEncryptionBackfill(
  prisma: PrismaClient,
  keys: ClinicalEncryptionKeySet,
): Promise<ClinicalBackfillStats> {
  const stats: ClinicalBackfillStats = {
    patientsScanned: 0,
    patientsUpdated: 0,
    patientFieldsUpdated: 0,
    evolutionsScanned: 0,
    evolutionsUpdated: 0,
    evolutionFieldsUpdated: 0,
    documentsScanned: 0,
    documentsUpdated: 0,
    appointmentsScanned: 0,
    appointmentsUpdated: 0,
    agendaItemsScanned: 0,
    agendaItemsUpdated: 0,
  };

  const patients = await prisma.patient.findMany({
    select: {
      id: true,
      professionalId: true,
      cpf: true,
      rg: true,
      notes: true,
      guardianName: true,
      guardianRelationship: true,
      guardianPhone: true,
      guardianCpf: true,
      financialResponsibleCpf: true,
      anamnesisNotes: true,
      clinicalHistory: true,
    },
  });

  for (const patient of patients) {
    stats.patientsScanned += 1;
    const updateData: Partial<Record<PatientEncryptedField, string>> = {};

    for (const field of PATIENT_ENCRYPTED_FIELDS) {
      const encrypted = ensureFieldEncrypted(
        patient[field],
        patient.professionalId,
        keys,
      );
      if (encrypted !== undefined) {
        updateData[field] = encrypted;
        stats.patientFieldsUpdated += 1;
      }
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.patient.update({
        where: { id: patient.id },
        data: updateData,
      });
      stats.patientsUpdated += 1;
    }
  }

  const evolutions = await prisma.clinicalEvolution.findMany({
    select: {
      id: true,
      professionalId: true,
      title: true,
      content: true,
    },
  });

  for (const evo of evolutions) {
    stats.evolutionsScanned += 1;
    const updateData: { title?: string; content?: string } = {};

    const nextTitle = ensureFieldEncrypted(evo.title, evo.professionalId, keys);
    if (nextTitle !== undefined) {
      updateData.title = nextTitle;
      stats.evolutionFieldsUpdated += 1;
    }

    const nextContent = ensureFieldEncrypted(
      evo.content,
      evo.professionalId,
      keys,
    );
    if (nextContent !== undefined) {
      updateData.content = nextContent;
      stats.evolutionFieldsUpdated += 1;
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.clinicalEvolution.update({
        where: { id: evo.id },
        data: updateData,
      });
      stats.evolutionsUpdated += 1;
    }
  }

  const documents = await prisma.issuedDocument.findMany({
    select: {
      id: true,
      professionalId: true,
      content: true,
    },
  });

  for (const doc of documents) {
    stats.documentsScanned += 1;
    const nextContent = ensureFieldEncrypted(
      doc.content,
      doc.professionalId,
      keys,
    );
    if (nextContent !== undefined) {
      await prisma.issuedDocument.update({
        where: { id: doc.id },
        data: { content: nextContent },
      });
      stats.documentsUpdated += 1;
    }
  }

  const appointments = await prisma.appointment.findMany({
    where: {
      sessionTranscript: { not: null },
    },
    select: {
      id: true,
      professionalId: true,
      sessionTranscript: true,
    },
  });

  for (const appt of appointments) {
    stats.appointmentsScanned += 1;
    const nextTranscript = ensureFieldEncrypted(
      appt.sessionTranscript,
      appt.professionalId,
      keys,
    );
    if (nextTranscript !== undefined) {
      await prisma.appointment.update({
        where: { id: appt.id },
        data: { sessionTranscript: nextTranscript },
      });
      stats.appointmentsUpdated += 1;
    }
  }

  const agendaItems = await prisma.agendaItem.findMany({
    where: {
      notes: { not: null },
    },
    select: {
      id: true,
      professionalId: true,
      notes: true,
    },
  });

  for (const item of agendaItems) {
    stats.agendaItemsScanned += 1;
    const nextNotes = ensureFieldEncrypted(
      item.notes,
      item.professionalId,
      keys,
    );
    if (nextNotes !== undefined) {
      await prisma.agendaItem.update({
        where: { id: item.id },
        data: { notes: nextNotes },
      });
      stats.agendaItemsUpdated += 1;
    }
  }

  return stats;
}

async function main(): Promise<void> {
  const env = loadEnv();
  const keys = resolveClinicalEncryptionKeys(env);
  const prisma = new PrismaClient();
  try {
    const stats = await runClinicalEncryptionBackfill(prisma, keys);
    // Log strictly aggregate counts (never keys or PII)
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
