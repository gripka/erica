import { PublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_APP_HEAD_ASSETS,
  VERNAPSI_APP_TOKENS,
  renderSocialMetaTags,
} from '../legal/brand-theme';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderClinicInvitePage(options: {
  token: string;
  status: 'valid' | 'expired' | 'revoked' | 'accepted' | 'not_found';
  clinicName?: string | null;
  inviterFirstName?: string | null;
  isAuthenticated: boolean;
  authenticatedName?: string | null;
  site?: PublicSiteConfig;
}): string {
  const safeClinicName = options.clinicName ? escapeHtml(options.clinicName) : 'Consultório';
  const safeInviter = options.inviterFirstName ? escapeHtml(options.inviterFirstName) : null;
  const safeAuthName = options.authenticatedName ? escapeHtml(options.authenticatedName) : null;
  const invitePath = `/convite-consultorio/${encodeURIComponent(options.token)}`;
  const loginHref = `/login?next=${encodeURIComponent(invitePath)}`;

  const metaTags = renderSocialMetaTags({
    title: 'Convite para sala compartilhada · VernaPsi',
    description: 'Aceite o convite para compartilhar horários físicos de atendimento com sigilo separado.',
    path: '/convite-consultorio',
    site: options.site,
    robots: 'noindex',
  });

  const bootJson = safeJsonForScript({
    token: options.token,
    status: options.status,
    isAuthenticated: options.isAuthenticated,
  });

  let bodyContent = '';
  if (options.status === 'valid') {
    const invitedByLine = safeInviter
      ? `${safeInviter} convidou você para compartilhar a agenda física de <strong>${safeClinicName}</strong>.`
      : `Você foi convidado(a) para compartilhar a agenda física de <strong>${safeClinicName}</strong>.`;

    const actionsHtml = options.isAuthenticated
      ? `<p class="account-note">Conectado como <strong>${safeAuthName ?? 'Profissional'}</strong>.</p>
         <button id="invite-accept-btn" class="btn-primary" type="button">Aceitar convite e entrar</button>
         <a class="btn-secondary" href="/painel">Voltar ao painel</a>`
      : `<a class="btn-primary" href="${escapeHtml(loginHref)}">Entrar com Google para aceitar</a>
         <a class="btn-secondary" href="/">Conhecer o VernaPsi</a>`;

    bodyContent = `
      <span class="badge">Convite de sala compartilhada</span>
      <h1>Compartilhar sala em ${safeClinicName}</h1>
      <p class="lead">${invitedByLine}</p>
      <div class="privacy-box">
        <strong>Sigilo clínico 100% separado</strong>
        <p>Seus pacientes, prontuários, evoluções, documentos e financeiro continuam visíveis exclusivamente para você. Colegas veem apenas os intervalos presenciais em que a sala física está ocupada.</p>
      </div>
      <div id="invite-error" class="alert-error hidden" role="alert"></div>
      <div id="invite-success" class="alert-ok hidden" role="status"></div>
      <div id="invite-actions" class="actions">${actionsHtml}</div>
    `;
  } else {
    const statusMap: Record<string, { badge: string; title: string; desc: string }> = {
      expired: {
        badge: 'Convite expirado',
        title: 'Este link expirou',
        desc: 'Os convites de sala compartilhada valem por 7 dias. Peça ao responsável pelo consultório para gerar um novo link.',
      },
      revoked: {
        badge: 'Convite encerrado',
        title: 'Este convite foi revogado',
        desc: 'O responsável pelo consultório cancelou este convite antes do uso.',
      },
      accepted: {
        badge: 'Convite utilizado',
        title: 'Este convite já foi aceito',
        desc: 'Este link já foi utilizado anteriormente. Se você já faz parte do consultório, acesse o painel.',
      },
      not_found: {
        badge: 'Link inválido',
        title: 'Convite não encontrado',
        desc: 'Confira se o link foi copiado por completo ou peça um novo convite ao responsável.',
      },
    };
    const info = statusMap[options.status] ?? statusMap.not_found!;
    bodyContent = `
      <span class="badge badge-muted">${info.badge}</span>
      <h1>${info.title}</h1>
      <p class="lead">${info.desc}</p>
      <div class="actions">
        <a class="btn-primary" href="${options.isAuthenticated ? '/painel' : '/login'}">${options.isAuthenticated ? 'Ir para o painel' : 'Entrar no VernaPsi'}</a>
      </div>
    `;
  }

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Convite para sala compartilhada · VernaPsi</title>${metaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    :root {
${VERNAPSI_APP_TOKENS}
      --hairline: rgba(19, 74, 49, 0.12);
    }
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100svh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      font-variant-numeric: tabular-nums;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      width: 100%;
      max-width: 480px;
      background: #ffffff;
      border: 1px solid var(--hairline);
      border-radius: 16px;
      padding: 32px 28px;
      box-shadow: 0 2px 6px rgba(19, 74, 49, 0.04), 0 18px 40px -20px rgba(19, 74, 49, 0.14);
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 24px;
      text-decoration: none;
      color: var(--primary);
      font-weight: 700;
      font-size: 1.05rem;
      letter-spacing: -0.015em;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(19, 74, 49, 0.08);
      color: var(--primary);
      font-size: 0.76rem;
      font-weight: 600;
      margin-bottom: 12px;
    }
    .badge-muted {
      background: rgba(75, 99, 87, 0.10);
      color: var(--muted);
    }
    h1 {
      margin: 0 0 10px;
      font-size: 1.45rem;
      line-height: 1.25;
      letter-spacing: -0.02em;
      color: var(--text);
    }
    .lead {
      margin: 0 0 18px;
      color: var(--muted);
      font-size: 0.96rem;
    }
    .privacy-box {
      padding: 14px 16px;
      border-radius: 12px;
      background: #f3f8f5;
      border: 1px solid rgba(19, 74, 49, 0.12);
      margin-bottom: 20px;
    }
    .privacy-box strong {
      display: block;
      font-size: 0.88rem;
      color: var(--primary);
      margin-bottom: 4px;
    }
    .privacy-box p {
      margin: 0;
      font-size: 0.85rem;
      color: #365044;
    }
    .account-note {
      margin: 0 0 6px;
      font-size: 0.85rem;
      color: var(--muted);
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .btn-primary, .btn-secondary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 44px;
      padding: 10px 16px;
      border-radius: 10px;
      font-family: inherit;
      font-size: 0.94rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      transition: background-color 140ms ease, transform 120ms ease, opacity 140ms ease;
    }
    .btn-primary {
      background: var(--primary);
      color: #ffffff;
      border: 1px solid var(--primary);
    }
    .btn-primary:hover { background: var(--primary-hover); }
    .btn-primary:active { transform: scale(0.985); }
    .btn-primary:disabled { opacity: 0.65; cursor: wait; }
    .btn-secondary {
      background: transparent;
      color: var(--primary);
      border: 1px solid var(--hairline);
    }
    .btn-secondary:hover { background: rgba(19, 74, 49, 0.04); }
    .alert-error, .alert-ok {
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 0.86rem;
      margin-bottom: 14px;
    }
    .alert-error {
      background: #fef2f2;
      border: 1px solid #f3c6c6;
      color: #991b1b;
    }
    .alert-ok {
      background: #eef7f2;
      border: 1px solid rgba(19, 74, 49, 0.22);
      color: #134a31;
    }
    .hidden { display: none !important; }
    @media (prefers-reduced-motion: reduce) {
      .btn-primary, .btn-secondary { transition: none; }
    }
  </style>
</head>
<body>
  <main class="card">
    <a class="brand" href="/">
      <img src="/vernapsiicon.png?v=2" width="28" height="28" alt="VernaPsi" />
      <span>VernaPsi</span>
    </a>
    ${bodyContent}
  </main>
  <script type="application/json" id="clinic-invite-boot">${bootJson}</script>
  <script>
    (function () {
      var bootEl = document.getElementById('clinic-invite-boot');
      var boot = bootEl ? JSON.parse(bootEl.textContent || '{}') : {};
      var acceptBtn = document.getElementById('invite-accept-btn');
      var errEl = document.getElementById('invite-error');
      var okEl = document.getElementById('invite-success');
      if (!acceptBtn || boot.status !== 'valid' || !boot.isAuthenticated) return;

      acceptBtn.addEventListener('click', async function () {
        if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
        acceptBtn.disabled = true;
        acceptBtn.textContent = 'Confirmando...';
        try {
          var res = await fetch('/api/clinic/invites/' + encodeURIComponent(boot.token) + '/accept', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: '{}'
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            throw new Error(data.error || 'Não foi possível aceitar o convite.');
          }
          if (okEl) {
            okEl.textContent = 'Convite aceito. Redirecionando para suas configurações...';
            okEl.classList.remove('hidden');
          }
          acceptBtn.textContent = 'Convite aceito';
          setTimeout(function () {
            window.location.href = '/painel/configuracoes';
          }, 900);
        } catch (err) {
          if (errEl) {
            errEl.textContent = (err && err.message) || 'Erro inesperado ao aceitar o convite.';
            errEl.classList.remove('hidden');
          }
          acceptBtn.disabled = false;
          acceptBtn.textContent = 'Aceitar convite e entrar';
        }
      });
    })();
  </script>
</body>
</html>`;
}
