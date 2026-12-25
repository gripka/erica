#!/usr/bin/env bash
set -euo pipefail

# Hardening idempotente do vhost Nginx do VernaPsi (/etc/nginx/conf.d/vernapsi.conf)
# Escopado EXCLUSIVAMENTE ao VernaPsi (nao altera firewall global nem outros vhosts).
# Uso: sudo bash /home/gripka/agenda-psicologia/scripts/apply-nginx-cloudflare-hardening.sh

if [[ "${EUID}" -ne 0 ]]; then
  echo "Erro: execute como root usando sudo." >&2
  exit 1
fi

VHOST_PATH="/etc/nginx/conf.d/vernapsi.conf"
ORIGIN_CERT="/etc/ssl/cloudflare/vernapsi.pem"
ORIGIN_KEY="/etc/ssl/cloudflare/vernapsi.key"
AOP_CA_PATH="/etc/ssl/cloudflare/origin-pull-ca.pem"
SNIPPET_DIR="/etc/nginx/snippets"
REAL_IP_SNIPPET="${SNIPPET_DIR}/cloudflare-real-ip.conf"

AOP_CA_URL="https://developers.cloudflare.com/ssl/static/authenticated_origin_pull_ca.pem"
CF_IPV4_URL="https://www.cloudflare.com/ips-v4"
CF_IPV6_URL="https://www.cloudflare.com/ips-v6"

if [[ ! -f "${VHOST_PATH}" ]]; then
  echo "Erro: vhost nao encontrado em ${VHOST_PATH}." >&2
  exit 1
fi

if [[ ! -f "${ORIGIN_CERT}" || ! -f "${ORIGIN_KEY}" ]]; then
  echo "Erro: certificado Cloudflare Origin nao encontrado em /etc/ssl/cloudflare/." >&2
  exit 1
fi

BACKUP_PATH="${VHOST_PATH}.bak-pre-sec"
if [[ -f "${BACKUP_PATH}" ]]; then
  BACKUP_PATH="${VHOST_PATH}.bak-$(date +%Y%m%d%H%M%S)"
fi

echo "[1/7] Criando backup de ${VHOST_PATH} em ${BACKUP_PATH}..."
cp -a "${VHOST_PATH}" "${BACKUP_PATH}"

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

rollback() {
  echo "[ROLLBACK] Restaurando backup ${BACKUP_PATH}..." >&2
  cp -a "${BACKUP_PATH}" "${VHOST_PATH}"
  if nginx -t >/dev/null 2>&1; then
    systemctl reload nginx || true
  fi
}

echo "[2/7] Baixando e validando CA oficial de Authenticated Origin Pulls da Cloudflare..."
curl -fsSL --max-time 15 "${AOP_CA_URL}" -o "${TMP_DIR}/origin-pull-ca.pem"
openssl x509 -in "${TMP_DIR}/origin-pull-ca.pem" -noout -subject -dates
install -m 0644 -o root -g root "${TMP_DIR}/origin-pull-ca.pem" "${AOP_CA_PATH}"

echo "[3/7] Gerando ${REAL_IP_SNIPPET} com faixas oficiais IPv4/IPv6 da Cloudflare..."
curl -fsSL --max-time 15 "${CF_IPV4_URL}" -o "${TMP_DIR}/ips-v4"
curl -fsSL --max-time 15 "${CF_IPV6_URL}" -o "${TMP_DIR}/ips-v6"

IPV4_COUNT="$(grep -cE '^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$' "${TMP_DIR}/ips-v4" || true)"
IPV6_COUNT="$(grep -cE '^[0-9a-fA-F:]+/[0-9]{1,3}$' "${TMP_DIR}/ips-v6" || true)"

if [[ "${IPV4_COUNT}" -lt 5 || "${IPV6_COUNT}" -lt 3 ]]; then
  echo "Erro: lista de IPs da Cloudflare inesperada (v4=${IPV4_COUNT}, v6=${IPV6_COUNT}). Abortando sem alterar Nginx." >&2
  exit 1
fi

mkdir -p "${SNIPPET_DIR}"
{
  echo "# Gerado automaticamente por scripts/apply-nginx-cloudflare-hardening.sh"
  echo "# Faixas oficiais Cloudflare para restauracao segura de IP real via CF-Connecting-IP"
  while IFS= read -r cidr; do
    [[ -n "${cidr}" ]] && echo "set_real_ip_from ${cidr};"
  done < <(grep -E '^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$' "${TMP_DIR}/ips-v4")
  while IFS= read -r cidr; do
    [[ -n "${cidr}" ]] && echo "set_real_ip_from ${cidr};"
  done < <(grep -E '^[0-9a-fA-F:]+/[0-9]{1,3}$' "${TMP_DIR}/ips-v6")
  echo ""
  echo "real_ip_header CF-Connecting-IP;"
  echo "real_ip_recursive on;"
} > "${TMP_DIR}/cloudflare-real-ip.conf"

install -m 0644 -o root -g root "${TMP_DIR}/cloudflare-real-ip.conf" "${REAL_IP_SNIPPET}"

echo "[4/7] Atualizando ${VHOST_PATH} (somente vhost vernapsi.com.br)..."
cat > "${TMP_DIR}/vernapsi.conf" <<'EOF'
map $http_upgrade $vernapsi_connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    listen [::]:80;
    server_name vernapsi.com.br www.vernapsi.com.br;
    return 301 https://vernapsi.com.br$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name www.vernapsi.com.br;

    ssl_certificate     /etc/ssl/cloudflare/vernapsi.pem;
    ssl_certificate_key /etc/ssl/cloudflare/vernapsi.key;
    ssl_protocols       TLSv1.2 TLSv1.3;

    ssl_client_certificate /etc/ssl/cloudflare/origin-pull-ca.pem;
    ssl_verify_client      on;

    include /etc/nginx/snippets/cloudflare-real-ip.conf;

    return 301 https://vernapsi.com.br$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name vernapsi.com.br;

    ssl_certificate     /etc/ssl/cloudflare/vernapsi.pem;
    ssl_certificate_key /etc/ssl/cloudflare/vernapsi.key;
    ssl_protocols       TLSv1.2 TLSv1.3;

    ssl_client_certificate /etc/ssl/cloudflare/origin-pull-ca.pem;
    ssl_verify_client      on;

    include /etc/nginx/snippets/cloudflare-real-ip.conf;

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:3010;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $vernapsi_connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
EOF

install -m 0644 -o root -g root "${TMP_DIR}/vernapsi.conf" "${VHOST_PATH}"

echo "[5/7] Testando configuracao do Nginx (nginx -t)..."
if ! nginx -t; then
  rollback
  exit 1
fi

echo "[6/7] Recarregando Nginx (zero downtime)..."
if ! systemctl reload nginx; then
  rollback
  exit 1
fi

sleep 1

echo "[7/7] Validando saude via Cloudflare e bloqueio mTLS direto na origem..."
PUBLIC_CODE="$(curl -sS -o /dev/null -w "%{http_code}" --max-time 10 https://vernapsi.com.br/health || echo "000")"
DIRECT_CODE="$(curl -sk -o /dev/null -w "%{http_code}" --max-time 10 --resolve vernapsi.com.br:443:127.0.0.1 https://vernapsi.com.br/health || echo "000")"

echo "  -> https://vernapsi.com.br/health (via Cloudflare): HTTP ${PUBLIC_CODE}"
echo "  -> https://127.0.0.1 Host:vernapsi.com.br (sem cert cliente): HTTP ${DIRECT_CODE}"

if [[ "${PUBLIC_CODE}" != "200" ]]; then
  echo "Erro: health publico retornou HTTP ${PUBLIC_CODE} (esperado 200)." >&2
  rollback
  exit 1
fi

if [[ "${DIRECT_CODE}" != "400" && "${DIRECT_CODE}" != "496" ]]; then
  echo "Aviso: acesso direto sem cert cliente retornou HTTP ${DIRECT_CODE} (esperado 400/496)." >&2
fi

echo "Hardening Nginx concluido com sucesso. Backup preservado em: ${BACKUP_PATH}"
