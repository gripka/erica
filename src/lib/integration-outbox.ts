import { PrismaClient } from '@prisma/client';

export type OutboxKind = 'EMAIL_SEND' | 'GOOGLE_SYNC';
export type OutboxStatus = 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';

export const OUTBOX_BACKOFF_MS = [30_000, 120_000, 600_000] as const;

const FORBIDDEN_PAYLOAD_KEYS = new Set([
  'content',
  'anamnesisNotes',
  'clinicalHistory',
  'sessionTranscript',
  'quickDraft',
  'quickDraftCiphertext',
  'accessToken',
  'refreshToken',
  'googleAccessTokenEnc',
  'googleRefreshTokenEnc',
  'authorization',
  'cookie',
  'password',
  'rawToken',
  'actionToken',
  'cpf',
  'beneficiaryCpf',
  'payerCpf',
  'cid',
  'cidCode',
  'pdf',
  'pdfBase64',
  'attachments',
]);

export interface OutboxJobRow {
  id: string;
  kind: string;
  action: string;
  professionalId: string | null;
  appointmentId: string | null;
  dedupeKey: string | null;
  payload: Record<string, unknown>;
  status: string;
  attempts: number;
  maxAttempts: number;
  nextRunAt: Date;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OutboxEnqueueInput {
  kind: OutboxKind;
  action: string;
  professionalId?: string | null;
  appointmentId?: string | null;
  dedupeKey?: string | null;
  payload: Record<string, unknown>;
  maxAttempts?: number;
  nextRunAt?: Date;
}

export interface OutboxLogger {
  info?(obj: Record<string, unknown>, msg: string): void;
  warn?(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

export class PermanentOutboxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermanentOutboxError';
  }
}

export function sanitizeOutboxError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? 'unknown_error');
  const redacted = raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/ya29\.[A-Za-z0-9._-]+/gi, '[REDACTED_TOKEN]')
    .replace(/1\/\/[A-Za-z0-9._-]+/gi, '[REDACTED_TOKEN]')
    .replace(/\s+/g, ' ')
    .trim();
  return (redacted || 'unknown_error').slice(0, 200);
}

export function isPermanentOutboxError(error: unknown): boolean {
  if (error instanceof PermanentOutboxError) {
    return true;
  }
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  if (
    msg.includes('invalid_grant') ||
    msg.includes('insufficient_scope') ||
    msg.includes('insufficientpermissions') ||
    msg.includes('calendar_not_found') ||
    msg.includes('patient_without_email')
  ) {
    return true;
  }
  const httpMatch = /\b(?:resend\s+)?http\s+(\d{3})\b/i.exec(msg);
  if (httpMatch) {
    const code = Number(httpMatch[1]);
    if (code >= 400 && code < 500 && code !== 408 && code !== 429) {
      return true;
    }
  }
  if (error && typeof error === 'object') {
    const err = error as {
      status?: unknown;
      statusCode?: unknown;
      code?: unknown;
      response?: { status?: unknown };
    };
    const numericStatus = [err.status, err.statusCode, err.code, err.response?.status].find(
      (v): v is number => typeof v === 'number',
    );
    if (
      numericStatus !== undefined &&
      numericStatus >= 400 &&
      numericStatus < 500 &&
      numericStatus !== 408 &&
      numericStatus !== 429
    ) {
      return true;
    }
  }
  return false;
}

export function computeOutboxBackoffMs(attempts: number): number {
  const idx = Math.max(0, Math.min(OUTBOX_BACKOFF_MS.length - 1, attempts - 1));
  return OUTBOX_BACKOFF_MS[idx]!;
}

function sanitizeOutboxPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (FORBIDDEN_PAYLOAD_KEYS.has(k)) {
      continue;
    }
    if (v === undefined) continue;
    clean[k] = v;
  }
  return clean;
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; meta?: { code?: unknown } };
  return err.code === 'P2002' || err.code === '23505' || err.meta?.code === '23505';
}

export type OutboxJobHandler = (job: OutboxJobRow) => Promise<void>;

export class IntegrationOutboxService {
  private readonly handlers = new Map<string, OutboxJobHandler>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private isProcessing = false;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly logger?: OutboxLogger,
  ) {}

  registerHandler(kind: OutboxKind, handler: OutboxJobHandler): void {
    this.handlers.set(kind, handler);
  }

  isAvailable(): boolean {
    const delegate = (
      this.prisma as unknown as {
        integrationOutbox?: {
          create?: unknown;
          findMany?: unknown;
          update?: unknown;
        };
      }
    )?.integrationOutbox;
    return Boolean(
      delegate &&
        typeof delegate.create === 'function' &&
        typeof delegate.findMany === 'function' &&
        typeof delegate.update === 'function',
    );
  }

  async enqueue(input: OutboxEnqueueInput): Promise<OutboxJobRow | null> {
    if (!this.isAvailable()) {
      return null;
    }
    const cleanPayload = sanitizeOutboxPayload(input.payload);
    try {
      const created = await this.prisma.integrationOutbox.create({
        data: {
          kind: input.kind,
          action: input.action.slice(0, 64),
          professionalId: input.professionalId ?? null,
          appointmentId: input.appointmentId ?? null,
          dedupeKey: input.dedupeKey ? input.dedupeKey.slice(0, 160) : null,
          payload: cleanPayload as object,
          status: 'PENDING',
          attempts: 0,
          maxAttempts: Math.max(1, Math.min(10, input.maxAttempts ?? 4)),
          nextRunAt: input.nextRunAt ?? new Date(),
        },
      });
      return created as unknown as OutboxJobRow;
    } catch (error) {
      if (isUniqueViolation(error) && input.dedupeKey) {
        const existing = await this.prisma.integrationOutbox.findFirst({
          where: { dedupeKey: input.dedupeKey.slice(0, 160) },
        });
        return (existing as unknown as OutboxJobRow) ?? null;
      }
      this.logger?.error(
        { kind: input.kind, action: input.action, err: sanitizeOutboxError(error) },
        'Falha ao enfileirar job no integration_outbox',
      );
      return null;
    }
  }

  async enqueueAndAttemptOnce(
    input: OutboxEnqueueInput,
  ): Promise<{ queued: boolean; succeeded: boolean; error?: string; jobId?: string }> {
    const handler = this.handlers.get(input.kind);
    const cleanPayload = sanitizeOutboxPayload(input.payload);

    if (!this.isAvailable()) {
      if (!handler) {
        return { queued: false, succeeded: false, error: 'handler_missing' };
      }
      try {
        await handler({
          id: 'direct',
          kind: input.kind,
          action: input.action,
          professionalId: input.professionalId ?? null,
          appointmentId: input.appointmentId ?? null,
          dedupeKey: input.dedupeKey ?? null,
          payload: cleanPayload,
          status: 'PROCESSING',
          attempts: 1,
          maxAttempts: input.maxAttempts ?? 4,
          nextRunAt: new Date(),
          lastError: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        return { queued: false, succeeded: true };
      } catch (err) {
        return { queued: false, succeeded: false, error: sanitizeOutboxError(err) };
      }
    }

    const now = new Date();
    let job: OutboxJobRow | null = null;
    try {
      job = (await this.prisma.integrationOutbox.create({
        data: {
          kind: input.kind,
          action: input.action.slice(0, 64),
          professionalId: input.professionalId ?? null,
          appointmentId: input.appointmentId ?? null,
          dedupeKey: input.dedupeKey ? input.dedupeKey.slice(0, 160) : null,
          payload: cleanPayload as object,
          status: 'PROCESSING',
          attempts: 1,
          maxAttempts: Math.max(1, Math.min(10, input.maxAttempts ?? 4)),
          nextRunAt: now,
        },
      })) as unknown as OutboxJobRow;
    } catch (error) {
      if (isUniqueViolation(error) && input.dedupeKey) {
        return { queued: true, succeeded: true };
      }
      this.logger?.error(
        { kind: input.kind, action: input.action, err: sanitizeOutboxError(error) },
        'Falha ao criar item imediato no integration_outbox',
      );
      return { queued: false, succeeded: false, error: sanitizeOutboxError(error) };
    }

    if (!handler) {
      await this.prisma.integrationOutbox.update({
        where: { id: job.id },
        data: {
          status: 'PENDING',
          attempts: 0,
          nextRunAt: new Date(now.getTime() + OUTBOX_BACKOFF_MS[0]),
          lastError: 'handler_missing',
        },
      });
      return { queued: true, succeeded: false, error: 'handler_missing', jobId: job.id };
    }

    try {
      await handler(job);
      await this.prisma.integrationOutbox.update({
        where: { id: job.id },
        data: {
          status: 'DONE',
          lastError: null,
        },
      });
      return { queued: true, succeeded: true, jobId: job.id };
    } catch (error) {
      const sanitized = sanitizeOutboxError(error);
      const permanent = isPermanentOutboxError(error) || job.attempts >= job.maxAttempts;
      await this.prisma.integrationOutbox.update({
        where: { id: job.id },
        data: permanent
          ? {
              status: 'FAILED',
              lastError: sanitized,
            }
          : {
              status: 'PENDING',
              nextRunAt: new Date(now.getTime() + computeOutboxBackoffMs(job.attempts)),
              lastError: sanitized,
            },
      });
      this.logger?.warn?.(
        {
          jobId: job.id,
          kind: job.kind,
          action: job.action,
          permanent,
          err: sanitized,
        },
        permanent
          ? 'Job do outbox falhou permanentemente'
          : 'Job do outbox agendado para retentativa automática',
      );
      return { queued: true, succeeded: false, error: sanitized, jobId: job.id };
    }
  }

  async processPendingOutboxBatch(
    limit = 10,
    now = new Date(),
  ): Promise<{ claimed: number; succeeded: number; retried: number; failed: number }> {
    if (!this.isAvailable()) {
      return { claimed: 0, succeeded: 0, retried: 0, failed: 0 };
    }

    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
    const claimJobs = async (tx: any): Promise<OutboxJobRow[]> => {
      if (typeof tx.$queryRaw === 'function') {
        const rows = (await tx.$queryRaw`
          SELECT id
          FROM integration_outbox
          WHERE status = 'PENDING'
            AND next_run_at <= ${now}
          ORDER BY next_run_at ASC, created_at ASC
          LIMIT ${safeLimit}
          FOR UPDATE SKIP LOCKED
        `) as Array<{ id: string }>;

        if (!Array.isArray(rows) || rows.length === 0) {
          return [];
        }
        const ids = rows.map((r) => r.id);
        await tx.$queryRaw`
          UPDATE integration_outbox
          SET status = 'PROCESSING',
              attempts = attempts + 1,
              updated_at = ${now}
          WHERE id = ANY(${ids}::uuid[])
        `;
        const claimed = await tx.integrationOutbox.findMany({
          where: { id: { in: ids } },
          orderBy: [{ nextRunAt: 'asc' }, { createdAt: 'asc' }],
        });
        return claimed as unknown as OutboxJobRow[];
      }

      const candidates = await tx.integrationOutbox.findMany({
        where: {
          status: 'PENDING',
          nextRunAt: { lte: now },
        },
        orderBy: [{ nextRunAt: 'asc' }, { createdAt: 'asc' }],
        take: safeLimit,
      });
      const claimed: OutboxJobRow[] = [];
      for (const c of candidates) {
        const nextAttempts = Number(c.attempts ?? 0) + 1;
        const upd = await tx.integrationOutbox.update({
          where: { id: c.id },
          data: {
            status: 'PROCESSING',
            attempts: nextAttempts,
          },
        });
        claimed.push(upd as unknown as OutboxJobRow);
      }
      return claimed;
    };

    const claimedJobs =
      typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction === 'function'
        ? await (this.prisma as any).$transaction(claimJobs)
        : await claimJobs(this.prisma);

    let succeeded = 0;
    let retried = 0;
    let failed = 0;

    for (const job of claimedJobs) {
      const handler = this.handlers.get(job.kind);
      if (!handler) {
        await this.prisma.integrationOutbox.update({
          where: { id: job.id },
          data: {
            status: 'FAILED',
            lastError: `handler_not_registered:${job.kind}`,
          },
        });
        failed += 1;
        continue;
      }

      try {
        await handler(job);
        await this.prisma.integrationOutbox.update({
          where: { id: job.id },
          data: {
            status: 'DONE',
            lastError: null,
          },
        });
        succeeded += 1;
      } catch (error) {
        const sanitized = sanitizeOutboxError(error);
        const permanent = isPermanentOutboxError(error) || job.attempts >= job.maxAttempts;
        await this.prisma.integrationOutbox.update({
          where: { id: job.id },
          data: permanent
            ? {
                status: 'FAILED',
                lastError: sanitized,
              }
            : {
                status: 'PENDING',
                nextRunAt: new Date(now.getTime() + computeOutboxBackoffMs(job.attempts)),
                lastError: sanitized,
              },
        });
        if (permanent) {
          failed += 1;
        } else {
          retried += 1;
        }
      }
    }

    return {
      claimed: claimedJobs.length,
      succeeded,
      retried,
      failed,
    };
  }

  start(intervalMs = 20_000): void {
    if (this.timer) {
      return;
    }
    this.timer = setInterval(() => {
      if (this.isProcessing) return;
      this.isProcessing = true;
      void this.processPendingOutboxBatch(10)
        .catch((err) => {
          this.logger?.error(
            { err: sanitizeOutboxError(err) },
            'Erro no worker do integration_outbox',
          );
        })
        .finally(() => {
          this.isProcessing = false;
        });
    }, intervalMs);
    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
    this.logger?.info?.({ intervalMs }, 'IntegrationOutbox worker iniciado');
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.logger?.info?.({}, 'IntegrationOutbox worker encerrado');
    }
  }
}
