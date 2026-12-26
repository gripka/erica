import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const POLL_INTERVAL_MS = 60;
const MAX_WAIT_MS = 3000;
const KEY_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

let lastCleanupAtMs = 0;

export class IdempotencyValidationError extends Error {
  readonly statusCode = 400;

  constructor(message = 'Cabeçalho Idempotency-Key inválido.') {
    super(message);
    this.name = 'IdempotencyValidationError';
  }
}

export class IdempotencyConflictError extends Error {
  readonly statusCode = 409;

  constructor(message = 'Chave Idempotency-Key já utilizada com dados diferentes.') {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export function extractIdempotencyKey(
  headers: Record<string, string | string[] | undefined>,
): string | null {
  const rawHeader = headers['idempotency-key'] ?? headers['Idempotency-Key'];
  const raw = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (raw === undefined || raw === null) {
    return null;
  }
  const trimmed = String(raw).trim();
  if (!trimmed) {
    return null;
  }
  if (!KEY_PATTERN.test(trimmed)) {
    throw new IdempotencyValidationError(
      'Cabeçalho Idempotency-Key inválido. Use apenas letras, números, ponto, hífen, dois-pontos ou sublinhado (até 128 caracteres).',
    );
  }
  return trimmed;
}

function canonicalizeValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value === undefined ? null : null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      const val = obj[key];
      if (val === undefined) continue;
      sorted[key] = canonicalizeValue(val);
    }
    return sorted;
  }
  return value;
}

export function hashIdempotencyPayload(payload: unknown): string {
  const canonicalJson = JSON.stringify(canonicalizeValue(payload ?? null));
  return createHash('sha256').update(canonicalJson, 'utf8').digest('hex');
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as {
    code?: unknown;
    meta?: { code?: unknown };
    cause?: { code?: unknown };
  };
  return (
    err.code === 'P2002' ||
    err.code === '23505' ||
    err.meta?.code === '23505' ||
    err.cause?.code === '23505'
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface IdempotencyRecord {
  id: string;
  requestHash: string;
  status: string;
  statusCode: number | null;
  responseBody: unknown;
  expiresAt: Date;
}

interface IdempotencyDelegate {
  create: (args: {
    data: {
      scope: string;
      actorKey: string;
      idempotencyKey: string;
      requestHash: string;
      status: string;
      expiresAt: Date;
    };
  }) => Promise<IdempotencyRecord>;
  findUnique: (args: {
    where: {
      scope_actorKey_idempotencyKey: {
        scope: string;
        actorKey: string;
        idempotencyKey: string;
      };
    };
  }) => Promise<IdempotencyRecord | null>;
  update: (args: {
    where: { id: string };
    data: {
      status: string;
      statusCode: number;
      responseBody: unknown;
    };
  }) => Promise<IdempotencyRecord>;
  delete: (args: { where: { id: string } }) => Promise<unknown>;
  deleteMany: (args: { where: Record<string, unknown> }) => Promise<unknown>;
}

function getIdempotencyDelegate(prisma?: PrismaClient | null): IdempotencyDelegate | null {
  if (!prisma) return null;
  const delegate = (prisma as unknown as { idempotencyKey?: Partial<IdempotencyDelegate> })
    .idempotencyKey;
  if (
    delegate &&
    typeof delegate.create === 'function' &&
    typeof delegate.findUnique === 'function' &&
    typeof delegate.update === 'function' &&
    typeof delegate.delete === 'function' &&
    typeof delegate.deleteMany === 'function'
  ) {
    return delegate as IdempotencyDelegate;
  }
  return null;
}

function maybeTriggerCleanup(delegate: IdempotencyDelegate, now: Date): void {
  const nowMs = now.getTime();
  if (nowMs - lastCleanupAtMs < CLEANUP_INTERVAL_MS) {
    return;
  }
  lastCleanupAtMs = nowMs;
  void delegate.deleteMany({ where: { expiresAt: { lte: now } } }).catch(() => undefined);
}

export async function executeWithIdempotency<T>(params: {
  prisma?: PrismaClient | null;
  scope: string;
  actorKey: string;
  idempotencyKey: string | null;
  requestPayload: unknown;
  execute: () => Promise<{ statusCode: number; body: T }>;
}): Promise<{ statusCode: number; body: T; replayed: boolean }> {
  const { prisma, scope, actorKey, idempotencyKey, requestPayload, execute } = params;
  const delegate = getIdempotencyDelegate(prisma);

  if (!idempotencyKey || !delegate) {
    const res = await execute();
    return { ...res, replayed: false };
  }

  const now = new Date();
  maybeTriggerCleanup(delegate, now);

  const requestHash = hashIdempotencyPayload(requestPayload);
  const compositeWhere = {
    scope_actorKey_idempotencyKey: {
      scope,
      actorKey,
      idempotencyKey,
    },
  };

  // Clear expired entry for this exact key if present
  await delegate
    .deleteMany({
      where: {
        scope,
        actorKey,
        idempotencyKey,
        expiresAt: { lte: now },
      },
    })
    .catch(() => undefined);

  let record: IdempotencyRecord | null = null;
  try {
    record = await delegate.create({
      data: {
        scope,
        actorKey,
        idempotencyKey,
        requestHash,
        status: 'IN_PROGRESS',
        expiresAt: new Date(now.getTime() + IDEMPOTENCY_TTL_MS),
      },
    });
  } catch (err) {
    if (!isUniqueConstraintError(err)) {
      throw err;
    }

    const existing = await delegate.findUnique({ where: compositeWhere });
    if (!existing) {
      throw new IdempotencyConflictError(
        'Esta requisição já está em processamento. Aguarde um instante.',
      );
    }

    if (existing.requestHash !== requestHash) {
      throw new IdempotencyConflictError(
        'Chave Idempotency-Key já utilizada com dados diferentes.',
      );
    }

    if (existing.status === 'COMPLETED') {
      return {
        statusCode: existing.statusCode ?? 200,
        body: existing.responseBody as T,
        replayed: true,
      };
    }

    const deadlineMs = Date.now() + MAX_WAIT_MS;
    while (Date.now() < deadlineMs) {
      await sleep(POLL_INTERVAL_MS);
      const polled = await delegate.findUnique({ where: compositeWhere });
      if (!polled) {
        throw new IdempotencyConflictError(
          'Esta requisição já está em processamento. Tente novamente em instantes.',
        );
      }
      if (polled.requestHash !== requestHash) {
        throw new IdempotencyConflictError(
          'Chave Idempotency-Key já utilizada com dados diferentes.',
        );
      }
      if (polled.status === 'COMPLETED') {
        return {
          statusCode: polled.statusCode ?? 200,
          body: polled.responseBody as T,
          replayed: true,
        };
      }
    }

    throw new IdempotencyConflictError(
      'Esta requisição já está em processamento. Aguarde um instante.',
    );
  }

  try {
    const result = await execute();
    const jsonSafeBody = JSON.parse(JSON.stringify(result.body ?? null)) as unknown;
    await delegate.update({
      where: { id: record.id },
      data: {
        status: 'COMPLETED',
        statusCode: result.statusCode,
        responseBody: jsonSafeBody,
      },
    });
    return { ...result, replayed: false };
  } catch (err) {
    await delegate.delete({ where: { id: record.id } }).catch(() => undefined);
    throw err;
  }
}
