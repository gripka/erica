#!/usr/bin/env bash
# ==============================================================================
# Backup local leve e seguro do PostgreSQL (agenda-psicologia)
#
# Executa pg_dump diretamente dentro do container Docker do PostgreSQL,
# compacta em fluxo direto com gzip (sem arquivo .sql intermediário),
# garante permissões restritas (umask 077), aplica retenção automática
# e registra log enxuto sem expor credenciais, chaves ou dados clínicos.
#
# Variáveis opcionais:
#   BACKUP_DIR      Diretório de destino (padrão: /var/backups/agenda-psicologia)
#   RETENTION_DAYS  Dias de retenção dos arquivos .sql.gz (padrão: 14)
#   PG_CONTAINER    Nome do container PostgreSQL (padrão: agenda-psicologia-postgres-1)
#   BACKUP_PREFIX   Prefixo dos arquivos gerados (padrão: psico_scheduler)
#   GZIP_LEVEL      Nível de compressão 1..9 (padrão: 6)
#   POSTGRES_USER   Opcional: sobrescreve usuário do container
#   POSTGRES_DB     Opcional: sobrescreve nome do banco do container
#
# Restauração segura (substitua o caminho pelo arquivo desejado):
#   gunzip -c /var/backups/agenda-psicologia/psico_scheduler_YYYYMMDD_HHMMSS.sql.gz | docker exec -i agenda-psicologia-postgres-1 sh -c 'psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-psico_app}" -d "${POSTGRES_DB:-psico_scheduler}"'
# ==============================================================================

set -euo pipefail
umask 077

PG_CONTAINER="${PG_CONTAINER:-agenda-psicologia-postgres-1}"
DEFAULT_BACKUP_DIR="/var/backups/agenda-psicologia"
BACKUP_DIR_EXPLICIT=0
if [ -n "${BACKUP_DIR:-}" ]; then
  BACKUP_DIR_EXPLICIT=1
else
  BACKUP_DIR="$DEFAULT_BACKUP_DIR"
fi

RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_PREFIX="${BACKUP_PREFIX:-psico_scheduler}"
GZIP_LEVEL="${GZIP_LEVEL:-6}"
TARGET_PG_USER="${POSTGRES_USER:-}"
TARGET_PG_DB="${POSTGRES_DB:-}"

if ! [[ "$RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  echo "Erro: RETENTION_DAYS inválido (informe um inteiro positivo)." >&2
  exit 1
fi

if ! [[ "$BACKUP_PREFIX" =~ ^[a-zA-Z0-9_-]+$ ]]; then
  echo "Erro: BACKUP_PREFIX inválido (use apenas letras, números, _ ou -)." >&2
  exit 1
fi

if ! [[ "$GZIP_LEVEL" =~ ^[1-9]$ ]]; then
  echo "Erro: GZIP_LEVEL inválido (informe um dígito entre 1 e 9)." >&2
  exit 1
fi

FALLBACK_USED=0
if ! mkdir -p "$BACKUP_DIR" 2>/dev/null || [ ! -w "$BACKUP_DIR" ]; then
  if [ "$BACKUP_DIR_EXPLICIT" -eq 0 ] && [ "$(id -u)" -ne 0 ] && [ -n "${HOME:-}" ]; then
    BACKUP_DIR="${HOME}/backups/agenda-psicologia"
    mkdir -p "$BACKUP_DIR"
    FALLBACK_USED=1
  else
    echo "Erro: não foi possível criar ou gravar no diretório de backup: $BACKUP_DIR" >&2
    exit 1
  fi
fi

chmod 700 "$BACKUP_DIR" 2>/dev/null || true

BACKUP_LOG_FILE="${BACKUP_LOG_FILE:-${BACKUP_DIR}/backup.log}"
touch "$BACKUP_LOG_FILE"
chmod 600 "$BACKUP_LOG_FILE" 2>/dev/null || true

log() {
  local ts
  ts="$(date '+%Y-%m-%d %H:%M:%S')"
  printf '[%s] %s\n' "$ts" "$*" | tee -a "$BACKUP_LOG_FILE" >/dev/null
  printf '[%s] %s\n' "$ts" "$*"
}

if [ "$FALLBACK_USED" -eq 1 ]; then
  log "Aviso: ${DEFAULT_BACKUP_DIR} sem permissão de escrita para o usuário atual; usando ${BACKUP_DIR}. Para usar o padrão do sistema, crie o diretório via sudo."
fi

LOCK_FILE="${BACKUP_DIR}/.backup.lock"
if command -v flock >/dev/null 2>&1; then
  exec 9>"$LOCK_FILE"
  if ! flock -n 9; then
    log "Outro processo de backup já está em execução; encerrando sem conflito."
    exit 0
  fi
fi

if ! command -v docker >/dev/null 2>&1; then
  log "Erro: comando docker não encontrado."
  exit 1
fi

CONTAINER_RUNNING="$(docker inspect -f '{{.State.Running}}' "$PG_CONTAINER" 2>/dev/null || true)"
if [ "$CONTAINER_RUNNING" != "true" ]; then
  log "Erro: container PostgreSQL (${PG_CONTAINER}) não está em execução."
  exit 1
fi

PRIO_CMD=()
if command -v ionice >/dev/null 2>&1; then
  PRIO_CMD+=(ionice -c 3)
fi
if command -v nice >/dev/null 2>&1; then
  PRIO_CMD+=(nice -n 15)
fi

TIMESTAMP="$(date '+%Y%m%d_%H%M%S')"
OUTPUT_FILE="${BACKUP_DIR}/${BACKUP_PREFIX}_${TIMESTAMP}.sql.gz"
TMP_FILE="${OUTPUT_FILE}.tmp"

cleanup() {
  rm -f "$TMP_FILE"
}
trap cleanup EXIT ERR INT TERM

START_EPOCH="$(date +%s)"
log "Iniciando backup compactado do banco no container ${PG_CONTAINER}..."

"${PRIO_CMD[@]}" docker exec "$PG_CONTAINER" sh -c \
  'pg_dump --no-owner --no-privileges --clean --if-exists -U "${1:-${POSTGRES_USER:-psico_app}}" -d "${2:-${POSTGRES_DB:-psico_scheduler}}"' \
  -- "$TARGET_PG_USER" "$TARGET_PG_DB" \
  | "${PRIO_CMD[@]}" gzip "-${GZIP_LEVEL}" > "$TMP_FILE"

if [ ! -s "$TMP_FILE" ]; then
  log "Erro: o arquivo de backup gerado está vazio."
  exit 1
fi

if ! gzip -t "$TMP_FILE" 2>/dev/null; then
  log "Erro: falha na verificação de integridade gzip do arquivo gerado."
  exit 1
fi

mv "$TMP_FILE" "$OUTPUT_FILE"
chmod 600 "$OUTPUT_FILE"

PRUNED_COUNT=0
while IFS= read -r old_file; do
  [ -n "$old_file" ] || continue
  rm -f "$old_file"
  PRUNED_COUNT=$((PRUNED_COUNT + 1))
done < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name "${BACKUP_PREFIX}_*.sql.gz" -mtime +"${RETENTION_DAYS}" 2>/dev/null || true)

END_EPOCH="$(date +%s)"
ELAPSED_SEC=$((END_EPOCH - START_EPOCH))
FILE_SIZE_BYTES="$(stat -c%s "$OUTPUT_FILE" 2>/dev/null || wc -c < "$OUTPUT_FILE" | tr -d ' ')"

log "Backup concluído com sucesso: arquivo=$(basename "$OUTPUT_FILE") tamanho_bytes=${FILE_SIZE_BYTES} duracao_s=${ELAPSED_SEC} retencao_dias=${RETENTION_DAYS} removidos_antigos=${PRUNED_COUNT}"
