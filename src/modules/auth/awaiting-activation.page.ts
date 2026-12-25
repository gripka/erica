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

export function renderAwaitingActivationPage(options: {
  name?: string | null;
  email?: string | null;
  site?: PublicSiteConfig;
}): string {
  const safeName = options.name ? escapeHtml(options.name.trim()) : null;
  const safeEmail = options.email ? escapeHtml(options.email.trim()) : null;
  const metaTags = renderSocialMetaTags({
    title: 'Aguardando liberação · VernaPsi',
    description: 'Sua conta foi criada e aguarda liberação para acessar o painel.',
    path: '/aguardando-ativacao',
    site: options.site,
    robots: 'noindex',
  });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Aguardando liberação · VernaPsi</title>${metaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    :root {
${VERNAPSI_APP_TOKENS}
      --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
      --hairline: rgba(19, 74, 49, 0.11);
      --warn-bg: #fffbeb;
      --warn-border: #fde68a;
      --warn-text: #92400e;
      --ok-bg: #f0f9f4;
      --ok-border: rgba(19, 74, 49, 0.24);
      --ok-text: #134a31;
      --danger-bg: #fef2f2;
      --danger-border: #f3c6c6;
      --danger-text: #991b1b;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }

    html {
      color-scheme: light only;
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

    @keyframes aaCardEnter {
      from { opacity: 0; transform: translateY(14px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes aaSpin {
      to { transform: rotate(360deg); }
    }

    .aa-card {
      width: 100%;
      max-width: 480px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 20px;
      padding: 36px 32px 28px;
      box-shadow:
        0 20px 44px -16px rgba(18, 35, 27, 0.08),
        0 2px 6px rgba(18, 35, 27, 0.04);
      animation: aaCardEnter 320ms var(--ease-out-expo) both;
    }

    .aa-head {
      text-align: center;
    }

    .brand-lockup {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin: 0 auto 20px;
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
      font-size: 0.78rem;
      font-weight: 650;
      margin-bottom: 14px;
      border: 1px solid var(--warn-border);
      background: var(--warn-bg);
      color: var(--warn-text);
    }

    .aa-card h1 {
      margin: 0 0 10px;
      font-size: 1.36rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.25;
      color: var(--text);
      text-wrap: balance;
    }

    .aa-desc {
      margin: 0 0 18px;
      font-size: 0.93rem;
      color: var(--muted);
      line-height: 1.62;
      text-wrap: pretty;
    }

    .account-pill {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 11px 14px;
      border-radius: 12px;
      border: 1px solid var(--hairline);
      background: var(--surface-muted);
      margin-bottom: 20px;
      font-size: 0.85rem;
      text-align: center;
    }

    .account-pill strong {
      color: var(--text);
      font-weight: 650;
    }

    .account-pill span {
      color: var(--muted);
      overflow-wrap: anywhere;
    }

    .redeem-box {
      border-top: 1px solid var(--hairline);
      padding-top: 18px;
      margin-top: 4px;
    }

    .redeem-label {
      display: block;
      margin: 0 0 8px;
      font-size: 0.85rem;
      font-weight: 650;
      color: var(--text);
    }

    .redeem-row {
      display: flex;
      gap: 8px;
    }

    .redeem-input {
      flex: 1;
      min-width: 0;
      min-height: 44px;
      padding: 0 12px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      background: #ffffff;
      color: var(--text);
      font: inherit;
      font-size: 16px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .redeem-input::placeholder {
      text-transform: none;
      letter-spacing: 0;
      color: #829189;
      font-size: 0.92rem;
    }

    .btn-primary {
      appearance: none;
      min-height: 44px;
      padding: 0 18px;
      border-radius: 10px;
      border: 1px solid transparent;
      background: var(--primary);
      color: #f8f7f3;
      font: inherit;
      font-size: 0.9rem;
      font-weight: 650;
      cursor: pointer;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: background-color 160ms var(--ease-out-expo), transform 110ms var(--ease-out-expo);
    }

    .btn-primary:active { transform: scale(0.98); }
    .btn-primary:disabled { opacity: 0.7; cursor: not-allowed; }

    .aa-msg {
      display: none;
      margin-top: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 0.85rem;
      line-height: 1.45;
      border: 1px solid transparent;
    }

    .aa-msg.is-error {
      display: block;
      background: var(--danger-bg);
      border-color: var(--danger-border);
      color: var(--danger-text);
    }

    .aa-msg.is-ok {
      display: block;
      background: var(--ok-bg);
      border-color: var(--ok-border);
      color: var(--ok-text);
    }

    .aa-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid var(--hairline);
    }

    .aa-link {
      font-size: 0.88rem;
      font-weight: 600;
      color: var(--primary);
      text-decoration: none;
      padding: 8px 4px;
    }

    .logout-btn {
      appearance: none;
      min-height: 40px;
      padding: 0 14px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      cursor: pointer;
      transition: background-color 160ms var(--ease-out-expo), border-color 160ms var(--ease-out-expo), transform 110ms var(--ease-out-expo);
    }

    .logout-btn:active { transform: scale(0.98); }
    .logout-btn:disabled { opacity: 0.7; cursor: not-allowed; }

    .btn-spinner {
      display: none;
      width: 14px;
      height: 14px;
      border-radius: 999px;
      border: 2px solid currentColor;
      border-top-color: transparent;
      animation: aaSpin 640ms linear infinite;
    }

    [aria-busy="true"] .btn-spinner {
      display: inline-block;
    }

    :focus:not(:focus-visible) { outline: none !important; }
    :focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

    @media (hover: hover) and (pointer: fine) {
      .btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
      .logout-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--primary-border); }
      .aa-link:hover { text-decoration: underline; }
    }

    @media (max-width: 520px) {
      .aa-card { padding: 28px 20px 22px; border-radius: 18px; }
      .redeem-row { flex-direction: column; }
      .btn-primary { width: 100%; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
      }
      .btn-primary:active, .logout-btn:active { transform: none !important; }
    }
  </style>
</head>
<body>
  <main class="aa-card" data-account-status="pending_approval">
    <div class="aa-head">
      <div class="brand-lockup">
        <img class="brand-icon" src="/vernapsiicon.png?v=2" width="34" height="34" decoding="async" alt="" aria-hidden="true" />
        <span class="brand-wordmark">VernaPsi</span>
      </div>
      <div>
        <span class="status-badge">Aguardando liberação</span>
      </div>
      <h1>Sua conta está em fila de ativação</h1>
      <p class="aa-desc">
        Recebemos seu cadastro com sucesso. Assim que liberarmos o seu acesso, enviaremos um aviso por e-mail para você entrar direto no painel.
      </p>
    </div>

    ${
      safeName || safeEmail
        ? `<div class="account-pill">${safeName ? `<strong>${safeName}</strong>` : ''}${safeEmail ? `<span>${safeEmail}</span>` : ''}</div>`
        : ''
    }

    <form id="aa-redeem-form" class="redeem-box" novalidate>
      <label class="redeem-label" for="aa-code-input">Tem um código de convite?</label>
      <div class="redeem-row">
        <input
          id="aa-code-input"
          class="redeem-input"
          type="text"
          name="code"
          maxlength="40"
          autocomplete="off"
          spellcheck="false"
          placeholder="VPSI-XXXX-XXXX-XXXX-XXXX"
          required
        />
        <button id="aa-redeem-btn" class="btn-primary" type="submit">
          <span class="btn-spinner" aria-hidden="true"></span>
          <span id="aa-redeem-label">Ativar agora</span>
        </button>
      </div>
      <div id="aa-redeem-msg" class="aa-msg" role="status" aria-live="polite"></div>
    </form>

    <div class="aa-actions">
      <a class="aa-link" href="/planos">Ver planos</a>
      <button id="aa-logout-btn" class="logout-btn" type="button">
        <span class="btn-spinner" aria-hidden="true"></span>
        <span id="aa-logout-label">Sair</span>
      </button>
    </div>
  </main>

  <script>
    (function () {
      var form = document.getElementById('aa-redeem-form');
      var input = document.getElementById('aa-code-input');
      var submitBtn = document.getElementById('aa-redeem-btn');
      var submitLabel = document.getElementById('aa-redeem-label');
      var msg = document.getElementById('aa-redeem-msg');
      var logoutBtn = document.getElementById('aa-logout-btn');
      var logoutLabel = document.getElementById('aa-logout-label');

      function setMsg(text, kind) {
        if (!msg) return;
        msg.textContent = text || '';
        msg.className = 'aa-msg' + (kind ? ' is-' + kind : '');
      }

      if (form && input && submitBtn) {
        form.addEventListener('submit', function (event) {
          event.preventDefault();
          var code = (input.value || '').trim();
          if (!code) {
            setMsg('Informe o código de convite para ativar sua conta.', 'error');
            input.focus();
            return;
          }
          submitBtn.disabled = true;
          submitBtn.setAttribute('aria-busy', 'true');
          if (submitLabel) submitLabel.textContent = 'Ativando...';
          setMsg('', '');

          fetch('/api/access-codes/redeem', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code })
          })
            .then(function (res) {
              return res.json().catch(function () { return {}; }).then(function (data) {
                return { ok: res.ok, data: data };
              });
            })
            .then(function (result) {
              if (!result.ok) {
                setMsg(
                  (result.data && result.data.error) ||
                    'Código de convite inválido, expirado ou já utilizado.',
                  'error'
                );
                return;
              }
              setMsg('Acesso liberado! Redirecionando para o painel...', 'ok');
              window.location.href = '/painel';
            })
            .catch(function () {
              setMsg('Não foi possível validar o código agora. Tente novamente.', 'error');
            })
            .finally(function () {
              submitBtn.disabled = false;
              submitBtn.removeAttribute('aria-busy');
              if (submitLabel) submitLabel.textContent = 'Ativar agora';
            });
        });
      }

      if (logoutBtn) {
        logoutBtn.addEventListener('click', function () {
          logoutBtn.disabled = true;
          logoutBtn.setAttribute('aria-busy', 'true');
          if (logoutLabel) logoutLabel.textContent = 'Saindo...';
          fetch('/auth/logout', {
            method: 'POST',
            credentials: 'same-origin'
          })
            .catch(function () {})
            .finally(function () {
              window.location.href = '/login';
            });
        });
      }
    })();
  </script>
</body>
</html>`;
}
