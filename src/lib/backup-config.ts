export const DEFAULT_BACKUP_DIR = '/var/backups/agenda-psicologia';
export const DEFAULT_RETENTION_DAYS = 14;
export const DEFAULT_POSTGRES_CONTAINER = 'agenda-psicologia-postgres-1';
export const DEFAULT_BACKUP_PREFIX = 'psico_scheduler';

const SAFE_PREFIX_REGEX = /^[a-zA-Z0-9_-]+$/;
const SAFE_PATH_REGEX = /^[a-zA-Z0-9_./-]+$/;
const SAFE_CONTAINER_REGEX = /^[a-zA-Z0-9_.-]+$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function validateRetentionDays(days: number): number {
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    throw new RangeError('Retenção inválida: informe um inteiro entre 1 e 365 dias.');
  }
  return days;
}

export function buildBackupFilename(
  date: Date = new Date(),
  prefix: string = DEFAULT_BACKUP_PREFIX,
): string {
  if (!SAFE_PREFIX_REGEX.test(prefix)) {
    throw new Error('Prefixo de backup inválido.');
  }
  const yyyy = date.getUTCFullYear();
  const mm = pad2(date.getUTCMonth() + 1);
  const dd = pad2(date.getUTCDate());
  const hh = pad2(date.getUTCHours());
  const mi = pad2(date.getUTCMinutes());
  const ss = pad2(date.getUTCSeconds());
  return `${prefix}_${yyyy}${mm}${dd}_${hh}${mi}${ss}.sql.gz`;
}

export function selectExpiredBackupFiles(
  entries: Array<{ name: string; mtimeMs: number }>,
  retentionDays: number = DEFAULT_RETENTION_DAYS,
  nowMs: number = Date.now(),
  prefix: string = DEFAULT_BACKUP_PREFIX,
): string[] {
  if (!SAFE_PREFIX_REGEX.test(prefix)) {
    throw new Error('Prefixo de backup inválido.');
  }
  const validDays = validateRetentionDays(retentionDays);
  const cutoffMs = nowMs - validDays * 86_400_000;
  const filenamePattern = new RegExp(`^${prefix}_\\d{8}_\\d{6}\\.sql\\.gz$`);

  return entries
    .filter((entry) => filenamePattern.test(entry.name) && entry.mtimeMs < cutoffMs)
    .map((entry) => entry.name);
}

export function buildSafeRestoreCommand(
  backupFilePath: string,
  containerName: string = DEFAULT_POSTGRES_CONTAINER,
): string {
  const cleanPath = backupFilePath.trim();
  const cleanContainer = containerName.trim();

  if (!cleanPath || !SAFE_PATH_REGEX.test(cleanPath) || !cleanPath.endsWith('.sql.gz')) {
    throw new Error('Caminho do arquivo de backup inválido.');
  }
  if (!cleanContainer || !SAFE_CONTAINER_REGEX.test(cleanContainer)) {
    throw new Error('Nome do container PostgreSQL inválido.');
  }

  return `gunzip -c '${cleanPath}' | docker exec -i ${cleanContainer} sh -c 'psql -v ON_ERROR_STOP=1 -U "\${POSTGRES_USER:-psico_app}" -d "\${POSTGRES_DB:-psico_scheduler}"'`;
}

export function sanitizeBackupLogMessage(message: string): string {
  return message
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[REDACTED]')
    .replace(/(PGPASSWORD|POSTGRES_PASSWORD|RESEND_API_KEY|SESSION_SECRET|TOKEN_ENCRYPTION_KEY|CLINICAL_DATA_ENCRYPTION_KEY|ADMIN_API_KEY)\s*=\s*[^\s'"]+/gi, '$1=[REDACTED]')
    .replace(/\bre_[A-Za-z0-9_]{12,}\b/g, '[REDACTED]')
    .replace(/\b[0-9a-fA-F]{64}\b/g, '[REDACTED]');
}
