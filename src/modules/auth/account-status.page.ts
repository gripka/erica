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

export function renderAccountStatusPage(options: {
  status: 'pending_approval' | 'suspended';
  name?: string | null;
  email?: string | null;
  site?: PublicSiteConfig;
}): string {
  const isSuspended = options.status === 'suspended';
  const title = isSuspended
    ? 'Conta suspensa · VernaPsi'
    : 'Conta em análise · VernaPsi';
  const badgeText = isSuspended ? 'Conta suspensa' : 'Aguardando aprovação';
  const heading = isSuspended
    ? 'Acesso temporariamente suspenso'
    : 'Sua conta aguarda aprovação';
  const supportEmail = options.site?.supportEmail ?? 'suporte@vernapsi.com.br';
  const description = isSuspended
    ? `O acesso ao painel profissional e ao link público de agendamento foi pausado pela administração da plataforma. Caso precise de suporte, fale com <a href="mailto:${escapeHtml(supportEmail)}" style="color:var(--primary);font-weight:600;text-decoration:none;">${escapeHtml(supportEmail)}</a>.`
    : `Recebemos seu cadastro com sucesso. Assim que sua conta profissional for aprovada, o acesso ao painel e ao seu link público de agendamento será liberado automaticamente. Se precisar de ajuda, escreva para <a href="mailto:${escapeHtml(supportEmail)}" style="color:var(--primary);font-weight:600;text-decoration:none;">${escapeHtml(supportEmail)}</a>.`;

  const safeEmail = options.email ? escapeHtml(options.email) : null;
  const safeName = options.name ? escapeHtml(options.name) : null;
  const metaTags = renderSocialMetaTags({
    title,
    description: heading,
    path: '/painel',
    site: options.site,
    robots: 'noindex',
  });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>${metaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    :root {
${VERNAPSI_APP_TOKENS}
      --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
      --hairline: rgba(19, 74, 49, 0.09);
      --warn-bg: #fffbeb;
      --warn-border: #fde68a;
      --warn-text: #92400e;
      --danger-bg: #fef2f2;
      --danger-border: #f3c6c6;
      --danger-text: #991b1b;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }

    html {
      scrollbar-gutter: stable;
      overflow-x: clip;
    }

    body {
      margin: 0;
      min-height: 100svh;
      min-height: 100vh;
      font-family: var(--font-sans);
      font-variant-numeric: tabular-nums;
      background:
        radial-gradient(640px 320px at 50% 0%, rgba(19, 74, 49, 0.045), transparent 72%),
        var(--bg);
      color: var(--text);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 28px 20px;
    }

    @keyframes statusCardEnter {
      from { opacity: 0; transform: translateY(14px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes statusSpin {
      to { transform: rotate(360deg); }
    }

    .status-card {
      width: 100%;
      max-width: 460px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 20px;
      padding: 40px 34px 32px;
      text-align: center;
      box-shadow:
        0 20px 44px -16px rgba(18, 35, 27, 0.08),
        0 2px 6px rgba(18, 35, 27, 0.04);
      animation: statusCardEnter 320ms var(--ease-out-expo) both;
    }

    .brand-lockup {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin: 0 auto 22px;
    }

    .brand-icon {
      display: block;
      width: 34px;
      height: 34px;
      border-radius: 9px;
      object-fit: contain;
    }

    .brand-wordmark {
      font-size: 1.32rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      color: var(--primary);
      line-height: 1;
    }

    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 650;
      margin-bottom: 14px;
      border: 1px solid ${isSuspended ? 'var(--danger-border)' : 'var(--warn-border)'};
      background: ${isSuspended ? 'var(--danger-bg)' : 'var(--warn-bg)'};
      color: ${isSuspended ? 'var(--danger-text)' : 'var(--warn-text)'};
    }

    .status-card h1 {
      margin: 0 0 10px;
      font-size: 1.38rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.25;
      color: var(--text);
      text-wrap: balance;
    }

    .status-desc {
      margin: 0 0 22px;
      font-size: 0.94rem;
      color: var(--muted);
      line-height: 1.65;
      text-wrap: pretty;
    }

    .account-pill {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px solid var(--hairline);
      background: var(--surface-muted);
      margin-bottom: 22px;
      font-size: 0.86rem;
    }

    .account-pill strong {
      color: var(--text);
      font-weight: 650;
    }

    .account-pill span {
      color: var(--muted);
      overflow-wrap: anywhere;
    }

    .logout-btn {
      appearance: none;
      width: 100%;
      min-height: 46px;
      padding: 0 18px;
      border-radius: 12px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.94rem;
      font-weight: 650;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      transition:
        background-color 160ms var(--ease-out-expo),
        border-color 160ms var(--ease-out-expo),
        transform 110ms var(--ease-out-expo);
    }

    .logout-btn:active {
      transform: scale(0.98);
    }

    .logout-btn:disabled {
      opacity: 0.72;
      cursor: not-allowed;
    }

    .btn-spinner {
      display: none;
      width: 15px;
      height: 15px;
      border-radius: 999px;
      border: 2px solid rgba(19, 74, 49, 0.22);
      border-top-color: var(--primary);
      animation: statusSpin 640ms linear infinite;
    }

    .logout-btn[aria-busy="true"] .btn-spinner {
      display: inline-block;
    }

    :focus:not(:focus-visible) {
      outline: none !important;
    }

    :focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      .logout-btn:hover:not(:disabled) {
        background: var(--surface-hover);
        border-color: var(--primary-border);
      }
    }

    @media (max-width: 640px) {
      .status-card {
        padding: 32px 22px 26px;
        border-radius: 18px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
      }
      .logout-btn:active {
        transform: none !important;
      }
    }
  </style>
</head>
<body>
  <main class="status-card" data-account-status="${options.status}">
    <div class="brand-lockup">
      <img class="brand-icon" src="/vernapsiicon.png?v=2" width="34" height="34" decoding="async" alt="" aria-hidden="true" />
      <span class="brand-wordmark">VernaPsi</span>
    </div>
    <div>
      <span class="status-badge">${badgeText}</span>
    </div>
    <h1>${heading}</h1>
    <p class="status-desc">${description}</p>
    ${
      safeName || safeEmail
        ? `<div class="account-pill">${safeName ? `<strong>${safeName}</strong>` : ''}${safeEmail ? `<span>${safeEmail}</span>` : ''}</div>`
        : ''
    }
    ${
      !isSuspended
        ? `<div style="margin:0 0 14px;"><a href="/acesso" style="color:var(--primary);font-size:0.88rem;font-weight:600;text-decoration:none;">Tenho um código de convite</a></div>`
        : ''
    }
    <button id="status-logout-btn" class="logout-btn" type="button">
      <span class="btn-spinner" aria-hidden="true"></span>
      <span id="status-logout-label">Sair da conta</span>
    </button>
  </main>
  <script>
    (function () {
      var btn = document.getElementById('status-logout-btn');
      var label = document.getElementById('status-logout-label');
      if (!btn) return;
      btn.addEventListener('click', function () {
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        if (label) label.textContent = 'Saindo...';
        fetch('/auth/logout', {
          method: 'POST',
          credentials: 'same-origin'
        })
          .catch(function () {})
          .finally(function () {
            window.location.href = '/login';
          });
      });
    })();
  </script>
</body>
</html>`;
}
