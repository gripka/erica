import { createHash, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

export function hashAppointmentActionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function generateRawAppointmentActionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function buildPatientSelfServiceUrl(
  appBaseUrl: string,
  rawToken: string,
): string {
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  return `${cleanBase}/consulta/${encodeURIComponent(rawToken)}`;
}

export async function issueAppointmentActionToken(
  prisma: Pick<PrismaClient, 'appointmentActionToken'> | any,
  appointmentId: string,
  expiresAt: Date,
): Promise<{ rawToken: string; tokenId: string } | null> {
  if (typeof prisma?.appointmentActionToken?.create !== 'function') {
    return null;
  }
  const rawToken = generateRawAppointmentActionToken();
  const tokenHash = hashAppointmentActionToken(rawToken);
  const created = await prisma.appointmentActionToken.create({
    data: {
      appointmentId,
      tokenHash,
      expiresAt,
    },
    select: { id: true },
  });
  return { rawToken, tokenId: created.id };
}

export async function revokeAppointmentActionTokens(
  txOrPrisma: any,
  appointmentId: string,
  now = new Date(),
): Promise<void> {
  if (typeof txOrPrisma?.appointmentActionToken?.updateMany !== 'function') {
    return;
  }
  await txOrPrisma.appointmentActionToken.updateMany({
    where: {
      appointmentId,
      revokedAt: null,
    },
    data: {
      revokedAt: now,
    },
  });
}
