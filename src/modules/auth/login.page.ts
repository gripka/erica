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
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    .hidden {
      display: none !important;
    }

    @keyframes loginFadeSlide {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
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
      padding: 24px 20px;
      background: var(--bg);
    }

    .login-card {
      width: 100%;
      max-width: 420px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 40px 32px 28px;
      text-align: center;
      box-shadow: 0 12px 32px rgba(24, 34, 28, 0.05), 0 1px 2px rgba(24, 34, 28, 0.04);
      animation: loginFadeSlide 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .login-logo {
      display: block;
      width: 184px;
      height: auto;
      max-width: 100%;
      aspect-ratio: 16 / 9;
      margin: 0 auto 14px;
      object-fit: contain;
    }

    .login-card h1 {
      margin: 0 0 8px;
      font-size: 1.4rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.25;
      color: var(--text);
    }

    .login-subtitle {
      margin: 0 0 26px;
      color: var(--muted);
      font-size: 0.92rem;
      line-height: 1.5;
    }

    .alert {
      display: none;
      padding: 11px 14px;
      border-radius: 12px;
      font-size: 0.88rem;
      margin-bottom: 16px;
      text-align: left;
    }

    .alert.visible {
      display: block;
      animation: loginFadeSlide 200ms cubic-bezier(0.16, 1, 0.3, 1) both;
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
      text-decoration: none;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      transition: background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease, transform 90ms ease;
    }

    .google-btn:active {
      transform: scale(0.985);
    }

    .google-btn[aria-busy="true"] {
      opacity: 0.8;
      pointer-events: none;
    }

    .google-btn-spinner {
      display: none;
      width: 15px;
      height: 15px;
      border-radius: 999px;
      border: 2px solid var(--primary);
      border-right-color: transparent;
      animation: loginBtnSpin 620ms linear infinite;
      flex-shrink: 0;
    }

    .google-btn[aria-busy="true"] .google-btn-spinner {
      display: inline-block;
    }

    .google-btn[aria-busy="true"] .google-btn-icon {
      display: none;
    }

    .login-footer {
      margin-top: 24px;
      padding-top: 18px;
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }

    .login-back-link {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--muted);
      text-decoration: none;
      transition: color 140ms ease;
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
      color: var(--muted);
      text-decoration: none;
      font-weight: 500;
      transition: color 140ms ease;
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
        background: var(--surface-muted);
        border-color: #c8c4b8;
        box-shadow: 0 2px 8px rgba(24, 34, 28, 0.06);
      }
      .login-back-link:hover,
      .login-legal-links a:hover {
        color: var(--primary);
        text-decoration: underline;
      }
    }

    @media (max-width: 640px) {
      .login-wrap {
        padding: 20px 16px;
      }
      .login-card {
        padding: 32px 22px 24px;
        border-radius: 18px;
      }
      .login-logo {
        width: 164px;
        margin-bottom: 12px;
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
      .google-btn:active {
        transform: none !important;
      }
    }
  </style>
</head>
<body>
  <section id="login-view" class="login-wrap">
    <main class="login-card">
      <img class="login-logo" src="/vernapsilogo2.png?v=2" width="184" height="104" decoding="async" alt="VernaPsi" />
      <h1>Acesse seu consultório</h1>
      <p class="login-subtitle">Agenda, prontuários e financeiro em um só lugar.</p>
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
        if (nextParam && nextParam.indexOf('/painel') === 0) {
          loginBtn.setAttribute('href', '/auth/google?next=' + encodeURIComponent(nextParam));
        } else {
          loginBtn.setAttribute('href', '/auth/google');
        }
        loginBtn.addEventListener('click', function () {
          loginBtn.setAttribute('aria-busy', 'true');
          if (loginLabel) loginLabel.textContent = 'Conectando ao Google...';
        });
      }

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

      if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
      }
    })();
  </script>
</body>
</html>`;
}
