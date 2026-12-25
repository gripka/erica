import { FastifyRequest } from 'fastify';

function normalizeIp(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  return trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
}

/**
 * Returns true only for loopback and RFC1918/ULA private addresses (such as
 * host Nginx -> Docker bridge gateway -> Fastify), preventing arbitrary external
 * peers from spoofing X-Forwarded-For headers.
 */
export function isTrustedProxyAddress(address: string): boolean {
  const ip = normalizeIp(address);
  if (!ip) return false;
  if (ip === '127.0.0.1' || ip === '::1') return true;

  // IPv4 private ranges: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 127.0.0.0/8
  const ipv4Match = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }

  // IPv6 Unique Local Address (fc00::/7)
  if (/^f[cd][0-9a-f]{2}:/.test(ip)) return true;

  return false;
}

/**
 * Unified client IP helper across all routes, rate limiters, and audit logs.
 * Relies strictly on Fastify's trustProxy-sanitized `request.ip` (populated from
 * Nginx real_ip_module + X-Forwarded-For: $remote_addr), never raw CF headers.
 */
export function getClientIp(request: FastifyRequest): string {
  return request.ip;
}
