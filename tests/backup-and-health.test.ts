import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import {
  buildBackupFilename,
  buildSafeRestoreCommand,
  DEFAULT_BACKUP_DIR,
  DEFAULT_POSTGRES_CONTAINER,
  DEFAULT_RETENTION_DAYS,
  sanitizeBackupLogMessage,
  selectExpiredBackupFiles,
  validateRetentionDays,
} from '../src/lib/backup-config';

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'http://127.0.0.1:3010',
  });
}

describe('PostgreSQL Backup Helpers, Script Contract & Hardened Health Check', () => {
  it('validates retention days, generates deterministic backup filenames, and selects only expired backups', () => {
    expect(DEFAULT_BACKUP_DIR).toBe('/var/backups/agenda-psicologia');
    expect(DEFAULT_RETENTION_DAYS).toBe(14);
    expect(DEFAULT_POSTGRES_CONTAINER).toBe('agenda-psicologia-postgres-1');

    expect(validateRetentionDays(14)).toBe(14);
    expect(() => validateRetentionDays(0)).toThrow(RangeError);
    expect(() => validateRetentionDays(-5)).toThrow(RangeError);
    expect(() => validateRetentionDays(400)).toThrow(RangeError);
    expect(() => validateRetentionDays(1.5)).toThrow(RangeError);

    const filename = buildBackupFilename(new Date('2026-12-08T03:15:09.000Z'));
    expect(filename).toBe('psico_scheduler_20261208_031509.sql.gz');
    expect(() => buildBackupFilename(new Date(), 'bad/prefix')).toThrow();

    const nowMs = Date.UTC(2026, 11, 20, 3, 15, 0);
    const dayMs = 86_400_000;
    const expired = selectExpiredBackupFiles(
      [
        { name: 'psico_scheduler_20261201_031500.sql.gz', mtimeMs: nowMs - 19 * dayMs },
        { name: 'psico_scheduler_20261205_031500.sql.gz', mtimeMs: nowMs - 15 * dayMs },
        { name: 'psico_scheduler_20261215_031500.sql.gz', mtimeMs: nowMs - 5 * dayMs },
        { name: 'backup.log', mtimeMs: nowMs - 90 * dayMs },
        { name: 'other_db_20261101_031500.sql.gz', mtimeMs: nowMs - 49 * dayMs },
      ],
      14,
      nowMs,
    );

    expect(expired).toEqual([
      'psico_scheduler_20261201_031500.sql.gz',
      'psico_scheduler_20261205_031500.sql.gz',
    ]);
  });

  it('builds safe restore commands and redacts sensitive secrets in log strings', () => {
    const cmd = buildSafeRestoreCommand(
      '/var/backups/agenda-psicologia/psico_scheduler_20261208_031500.sql.gz',
    );
    expect(cmd).toContain("gunzip -c '/var/backups/agenda-psicologia/psico_scheduler_20261208_031500.sql.gz'");
    expect(cmd).toContain('docker exec -i agenda-psicologia-postgres-1');
    expect(cmd).toContain('psql -v ON_ERROR_STOP=1');
    expect(cmd).not.toMatch(/PGPASSWORD/i);

    expect(() =>
      buildSafeRestoreCommand('/tmp/backup.sql.gz; rm -rf /'),
    ).toThrow();
    expect(() =>
      buildSafeRestoreCommand('/tmp/not-compressed.sql'),
    ).toThrow();
    expect(() =>
      buildSafeRestoreCommand('/var/backups/ok.sql.gz', 'bad container'),
    ).toThrow();

    const dirtyLog =
      'Falha em postgresql://psico_app:SuperSecretPass@postgres:5432/psico_scheduler PGPASSWORD=secretkey TOKEN_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef re_live_1234567890abcdef';
    const cleanLog = sanitizeBackupLogMessage(dirtyLog);
    expect(cleanLog).not.toContain('SuperSecretPass');
    expect(cleanLog).not.toContain('secretkey');
    expect(cleanLog).not.toContain('0123456789abcdef0123456789abcdef');
    expect(cleanLog).not.toContain('re_live_1234567890abcdef');
    expect(cleanLog).toContain('[REDACTED]');
  });

  it('ships scripts/backup-db.sh with strict safety, low-priority flags, atomic gzip dump, retention, and no hardcoded password', () => {
    const scriptPath = resolve(process.cwd(), 'scripts', 'backup-db.sh');
    const script = readFileSync(scriptPath, 'utf8');

    expect(script).toContain('set -euo pipefail');
    expect(script).toContain('umask 077');
    expect(script).toContain('/var/backups/agenda-psicologia');
    expect(script).toContain('RETENTION_DAYS');
    expect(script).toContain('pg_dump');
    expect(script).toContain('gzip');
    expect(script).toContain('gzip -t');
    expect(script).toContain('ionice -c 3');
    expect(script).toContain('nice -n 15');
    expect(script).toContain('flock');
    expect(script).toContain('gunzip -c');
    expect(script).not.toMatch(/PGPASSWORD\s*=/);
  });

  it('serves /health cleanly with cache-control: no-store and hides sensitive DB details when degraded', async () => {
    const healthyPrisma = {
      $queryRaw: vi.fn().mockResolvedValue([1]),
    } as unknown as PrismaClient;

    const healthyApp = await buildApp({ env: makeEnv(), prisma: healthyPrisma });
    const okRes = await healthyApp.inject({ method: 'GET', url: '/health' });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.headers['cache-control']).toBe('no-store');
    expect(okRes.headers['x-content-type-options']).toBe('nosniff');
    expect(okRes.headers['x-frame-options']).toBe('DENY');
    expect(okRes.json()).toMatchObject({
      status: 'ok',
      database: 'connected',
    });

    const degradedPrisma = {
      $queryRaw: vi
        .fn()
        .mockRejectedValue(
          new Error('connect ECONNREFUSED postgresql://psico_app:topsecret@postgres:5432/psico_scheduler'),
        ),
    } as unknown as PrismaClient;

    const degradedApp = await buildApp({ env: makeEnv(), prisma: degradedPrisma });
    const failRes = await degradedApp.inject({ method: 'GET', url: '/health' });
    expect(failRes.statusCode).toBe(503);
    expect(failRes.headers['cache-control']).toBe('no-store');
    expect(failRes.json()).toMatchObject({
      status: 'degraded',
      database: 'disconnected',
    });
    expect(failRes.body).not.toContain('topsecret');
    expect(failRes.body).not.toContain('postgresql://');
  });
});
