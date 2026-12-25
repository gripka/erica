import { PublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_APP_HEAD_ASSETS,
  VERNAPSI_APP_TOKENS,
  renderSocialMetaTags,
} from '../legal/brand-theme';

export function renderLoginPage(options?: {
  site?: PublicSiteConfig;
}): string {
  const loginMetaTags = renderSocialMetaTags({
    title: 'Entrar · VernaPsi',
    description:
      'Acesse o painel profissional da VernaPsi para gerenciar sua agenda, pacientes, prontuário e financeiro.',
    path: '/login',
    site: options?.site,
    robots: 'noindex',
  });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Entrar · VernaPsi</title>${loginMetaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    @view-transition {
      navigation: auto;
    }

    ::view-transition-old(root),
    ::view-transition-new(root) {
      animation-duration: 200ms;
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }

    :root {
${VERNAPSI_APP_TOKENS}
      --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
      --ease-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
      --ease-exit: cubic-bezier(0.4, 0, 1, 1);
      --hairline: rgba(19, 74, 49, 0.09);
      --danger: #991b1b;
      --danger-bg: #fef2f2;
      --danger-border: #f3c6c6;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }

    html {
      scrollbar-gutter: stable;
      overflow-x: clip;
    }

    ::selection {
      background: #dcebe3;
      color: var(--primary-hover);
    }

    body {
      margin: 0;
      min-height: 100vh;
      overflow-x: clip;
      font-family: var(--font-sans);
      font-variant-numeric: tabular-nums;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    .hidden {
      display: none !important;
    }

    @keyframes loginCardEnter {
      from {
        opacity: 0;
        transform: translateY(16px) scale(0.985);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes loginShake {
      0%, 100% {
        transform: translateX(0);
      }
      20% {
        transform: translateX(-5px);
      }
      45% {
        transform: translateX(4px);
      }
      70% {
        transform: translateX(-3px);
      }
      88% {
        transform: translateX(2px);
      }
    }

    @keyframes loginBtnSpin {
      to {
        transform: rotate(360deg);
      }
    }

    .login-wrap {
      min-height: 100svh;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px 20px;
      background:
        radial-gradient(640px 320px at 50% 0%, rgba(19, 74, 49, 0.045), transparent 72%),
        var(--bg);
    }

    .login-card {
      width: 100%;
      max-width: 420px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 20px;
      padding: 44px 36px 30px;
      text-align: center;
      box-shadow:
        0 20px 44px -16px rgba(18, 35, 27, 0.08),
        0 2px 6px rgba(18, 35, 27, 0.04);
      animation: loginCardEnter 320ms var(--ease-out-expo) both;
    }

    .login-brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin: 0 auto 22px;
      text-decoration: none;
    }

    .login-brand-icon {
      display: block;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .login-brand-wordmark {
      font-size: 1.42rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1;
      color: var(--primary);
    }

    .login-card h1 {
      margin: 0 0 8px;
      font-size: 1.38rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.25;
      color: var(--text);
      text-wrap: balance;
    }

    .login-subtitle {
      margin: 0 0 28px;
      color: var(--muted);
      font-size: 0.92rem;
      line-height: 1.55;
      text-wrap: pretty;
    }

    .alert {
      display: none;
      padding: 12px 14px;
      border-radius: 12px;
      font-size: 0.87rem;
      line-height: 1.45;
      margin-bottom: 18px;
      text-align: left;
    }

    .alert.visible {
      display: block;
      animation: loginShake 240ms var(--ease-out-expo) 180ms both;
    }

    .alert-error {
      background: var(--danger-bg);
      border: 1px solid var(--danger-border);
      color: var(--danger);
    }

    .google-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      min-height: 48px;
      padding: 0 20px;
      border-radius: 12px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      font-size: 0.95rem;
      font-weight: 600;
      letter-spacing: -0.01em;
      text-decoration: none;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      box-shadow: 0 1px 2px rgba(18, 35, 27, 0.04);
      transition:
        background-color 160ms var(--ease-out-expo),
        border-color 160ms var(--ease-out-expo),
        box-shadow 160ms var(--ease-out-expo),
        transform 110ms var(--ease-out-expo);
    }

    .google-btn:active {
      transform: scale(0.98);
    }

    .google-btn[aria-busy="true"] {
      opacity: 0.86;
      pointer-events: none;
      background: var(--surface-muted);
      border-color: var(--primary-border);
    }

    .google-btn-spinner {
      display: none;
      width: 16px;
      height: 16px;
      border-radius: 999px;
      border: 2px solid rgba(19, 74, 49, 0.2);
      border-top-color: var(--primary);
      animation: loginBtnSpin 640ms linear infinite;
      flex-shrink: 0;
    }

    .google-btn[aria-busy="true"] .google-btn-spinner {
      display: inline-block;
    }

    .google-btn[aria-busy="true"] .google-btn-icon {
      display: none;
    }

    .login-footer {
      margin-top: 22px;
      padding-top: 16px;
      border-top: 1px solid var(--hairline);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .login-invite-link {
      display: inline-flex;
      align-items: center;
      min-height: 34px;
      margin-top: 14px;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--primary);
      text-decoration: none;
    }
    .login-pwd-toggle {
      display: inline-block;
      margin-top: 10px;
      background: 0;
      border: 0;
      color: var(--muted);
      font-family: inherit;
      font-size: 0.82rem;
      font-weight: 550;
      cursor: pointer;
    }
    .login-pwd-form {
      margin-top: 12px;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .login-pwd-form input {
      width: 100%;
      min-height: 42px;
      padding: 8px 12px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      font-family: inherit;
      font-size: 16px;
    }
    .login-pwd-submit {
      min-height: 42px;
      border-radius: 10px;
      border: 0;
      background: var(--primary);
      color: #fff;
      font-family: inherit;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
    }

    .login-back-link {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      padding: 0 6px;
      border-radius: 6px;
      font-size: 0.83rem;
      font-weight: 600;
      color: var(--muted);
      text-decoration: none;
      transition: color 150ms var(--ease-out-expo);
    }

    .login-legal-links {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
      font-size: 0.78rem;
      color: var(--muted);
    }

    .login-legal-links a {
      display: inline-flex;
      align-items: center;
      min-height: 28px;
      color: var(--muted);
      text-decoration: none;
      font-weight: 500;
      transition: color 150ms var(--ease-out-expo);
    }

    :focus:not(:focus-visible) {
      outline: none !important;
      box-shadow: none !important;
    }

    :focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      .google-btn:hover {
        background: var(--surface-hover);
        border-color: var(--primary-border);
        transform: translateY(-1px);
        box-shadow:
          0 6px 16px -6px rgba(18, 35, 27, 0.12),
          0 1px 3px rgba(18, 35, 27, 0.05);
      }
      .google-btn:hover:active {
        transform: scale(0.98);
      }
      .login-back-link:hover,
      .login-legal-links a:hover {
        color: var(--primary);
        text-decoration: underline;
        text-underline-offset: 3px;
      }
    }

    @media (max-width: 640px) {
      .login-wrap {
        padding: 24px 16px;
      }
      .login-card {
        padding: 36px 24px 26px;
        border-radius: 18px;
      }
      .login-brand {
        margin-bottom: 18px;
      }
      .login-brand-icon {
        width: 34px;
        height: 34px;
      }
      .login-brand-wordmark {
        font-size: 1.32rem;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      @view-transition {
        navigation: none;
      }
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none !important;
      }
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-delay: 0ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }
      .google-btn:hover,
      .google-btn:active {
        transform: none !important;
      }
    }
  </style>
</head>
<body>
  <section id="login-view" class="login-wrap">
    <main class="login-card">
      <div class="login-brand">
        <img class="login-brand-icon" src="/vernapsiicon.png?v=2" width="38" height="38" decoding="async" alt="" aria-hidden="true" />
        <span class="login-brand-wordmark">VernaPsi</span>
      </div>
      <h1>Acesse seu consultório</h1>
      <p class="login-subtitle">Entre com sua conta Google para abrir sua agenda, prontuários e financeiro.</p>
      <div id="login-error" class="alert alert-error" role="alert"></div>
      <a id="google-login-btn" class="google-btn" href="/auth/google">
        <span class="google-btn-spinner" aria-hidden="true"></span>
        <svg class="google-btn-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
        </svg>
        <span id="google-login-label">Continuar com Google</span>
      </a>
      <div>
        <button id="login-pwd-toggle" class="login-pwd-toggle" type="button">Entrar com e-mail e senha</button>
      </div>
      <form id="login-pwd-form" class="login-pwd-form hidden" novalidate>
        <input id="login-pwd-email" type="email" autocomplete="email" spellcheck="false" placeholder="E-mail profissional" required />
        <input id="login-pwd-pass" type="password" autocomplete="current-password" placeholder="Senha" required />
        <button id="login-pwd-submit" class="login-pwd-submit" type="submit">Entrar</button>
      </form>
      <a class="login-invite-link" href="/acesso">Tenho um código de convite</a>
      <a class="login-invite-link" href="/acesso#pedir-acesso" style="margin-top:4px;opacity:0.85;">Ainda não tenho convite</a>
      <footer class="login-footer">
        <a id="login-home-link" class="login-back-link" href="/">Voltar ao início</a>
        <nav class="login-legal-links" aria-label="Documentos legais">
          <a href="/termos">Termos de Uso</a>
          <span aria-hidden="true">&middot;</span>
          <a href="/privacidade">Política de Privacidade</a>
        </nav>
      </footer>
    </main>
  </section>
  <script>
    (function () {
      var loginBtn = document.getElementById('google-login-btn');
      var loginLabel = document.getElementById('google-login-label');
      var loginError = document.getElementById('login-error');
      var loginHomeLink = document.getElementById('login-home-link');
      var defaultLabel = loginLabel ? loginLabel.textContent : 'Continuar com Google';

      try {
        var isStandalone =
          (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
          window.navigator.standalone === true;
        if (isStandalone && loginHomeLink) {
          loginHomeLink.classList.add('hidden');
        }
      } catch (e) {}

      var params = new URLSearchParams(window.location.search);
      var nextParam = params.get('next');
      if (loginBtn) {
        if (
          nextParam &&
          (nextParam.indexOf('/painel') === 0 ||
            nextParam.indexOf('/convite-consultorio/') === 0 ||
            nextParam.indexOf('/acesso') === 0)
        ) {
          loginBtn.setAttribute('href', '/auth/google?next=' + encodeURIComponent(nextParam));
        } else {
          loginBtn.setAttribute('href', '/auth/google');
        }
        loginBtn.addEventListener('click', function () {
          loginBtn.setAttribute('aria-busy', 'true');
          if (loginLabel) loginLabel.textContent = 'Conectando ao Google...';
        });
      }

      window.addEventListener('pageshow', function (ev) {
        if (ev && ev.persisted && loginBtn) {
          loginBtn.removeAttribute('aria-busy');
          if (loginLabel) loginLabel.textContent = defaultLabel;
        }
      });

      var err = params.get('error');
      var errMap = {
        access_denied: 'Autorização Google cancelada.',
        auth_failed: 'Não foi possível concluir o login com Google. Tente novamente.',
        unverified_email: 'Sua conta Google precisa ter um e-mail verificado para acessar o painel.',
        oauth_not_configured: 'Integração com o Google ainda não configurada no servidor.'
      };
      if (loginError && err && errMap[err]) {
        loginError.textContent = errMap[err];
        loginError.classList.add('visible');
      }

      var pwdToggle = document.getElementById('login-pwd-toggle');
      var pwdForm = document.getElementById('login-pwd-form');
      if (pwdToggle && pwdForm) {
        pwdToggle.addEventListener('click', function () {
          pwdForm.classList.toggle('hidden');
        });
        pwdForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var em = document.getElementById('login-pwd-email');
          var pw = document.getElementById('login-pwd-pass');
          var sb = document.getElementById('login-pwd-submit');
          if (loginError) loginError.classList.remove('visible');
          if (sb) sb.disabled = true;
          fetch('/auth/password-login', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: em ? em.value.trim() : '', password: pw ? pw.value : '' })
          }).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (d) {
              if (!r.ok) throw new Error(d.error || 'E-mail ou senha inválidos.');
              if (d && d.professional && d.professional.accountStatus === 'pending_approval') {
                window.location.href = '/aguardando-ativacao';
                return;
              }
              window.location.href = nextParam && nextParam.indexOf('/') === 0 ? nextParam : '/painel';
            });
          }).catch(function (e) {
            if (loginError) {
              loginError.textContent = (e && e.message) || 'E-mail ou senha inválidos.';
              loginError.classList.add('visible');
            }
          }).finally(function () {
            if (sb) sb.disabled = false;
          });
        });
      }

      if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
      }
    })();
  </script>
</body>
</html>`;
}
