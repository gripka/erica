export const CLAREA_HEAD_ASSETS = `
  <link rel="icon" type="image/png" href="/clarea.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
`;

export const CLAREA_APP_HEAD_ASSETS = `
  <link rel="icon" type="image/png" href="/clarea.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
`;

export const CLAREA_APP_TOKENS = `
      --bg: #f8f7f3;
      --surface: #ffffff;
      --surface-muted: #f4f2ec;
      --text: #12231b;
      --muted: #485b51;
      --border: #e2e4dc;
      --primary: #134a31;
      --primary-hover: #0c3321;
      --primary-soft: #e7f1ec;
      --primary-border: #c4dcd0;
      --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
`;

export const CLAREA_BASE_CSS = `
    :root {
      --paper: #f8f7f3;
      --paper-subtle: #f1efe8;
      --surface: #ffffff;
      --ink: #12231b;
      --ink-soft: #485b51;
      --brand: #134a31;
      --brand-deep: #0c3321;
      --leaf: #238653;
      --rule: rgba(18, 35, 27, 0.12);
      --rule-strong: rgba(18, 35, 27, 0.24);
      --font-display: 'Cormorant Garamond', Georgia, 'Times New Roman', serif;
      --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    *, *::before, *::after { box-sizing: border-box; }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      min-height: 100vh;
      background: var(--paper);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 16px;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
      display: flex;
      flex-direction: column;
    }

    a {
      color: inherit;
    }

    .wrap {
      width: 100%;
      max-width: 1040px;
      margin: 0 auto;
      padding: 0 28px;
    }

    .site-header {
      border-bottom: 1px solid var(--rule);
      background: rgba(248, 247, 243, 0.94);
    }

    .site-header-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      min-height: 76px;
    }

    .brand-link {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      text-decoration: none;
      flex-shrink: 0;
    }

    .brand-logo-img {
      display: block;
      height: 76px;
      margin: -12px 0;
      width: auto;
      object-fit: contain;
      mix-blend-mode: multiply;
    }

    .site-nav {
      display: flex;
      align-items: center;
      gap: 22px;
      flex-wrap: wrap;
    }

    .nav-text-link {
      font-size: 0.92rem;
      font-weight: 500;
      color: var(--ink-soft);
      text-decoration: none;
      padding: 6px 2px;
      border-bottom: 1px solid transparent;
      transition: color 150ms ease, border-color 150ms ease;
    }

    .nav-text-link:hover {
      color: var(--ink);
    }

    .nav-text-link.active {
      color: var(--brand);
      border-bottom-color: var(--brand);
      font-weight: 600;
    }

    .btn-panel {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 10px 18px;
      border-radius: 6px;
      background: var(--brand);
      color: #ffffff;
      font-size: 0.9rem;
      font-weight: 600;
      text-decoration: none;
      border: 1px solid var(--brand);
      transition: background-color 150ms ease, border-color 150ms ease;
      white-space: nowrap;
    }

    .btn-panel:hover {
      background: var(--brand-deep);
      border-color: var(--brand-deep);
    }

    .btn-outline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 10px 18px;
      border-radius: 6px;
      background: transparent;
      color: var(--ink);
      font-size: 0.92rem;
      font-weight: 600;
      text-decoration: none;
      border: 1px solid var(--rule-strong);
      transition: background-color 150ms ease, border-color 150ms ease;
      white-space: nowrap;
    }

    .btn-outline:hover {
      background: var(--paper-subtle);
      border-color: var(--ink);
    }

    .main-content {
      flex: 1;
    }

    .site-footer {
      border-top: 1px solid var(--rule);
      padding: 28px 0 40px;
      margin-top: 64px;
      font-size: 0.86rem;
      color: var(--ink-soft);
    }

    .site-footer-inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px 24px;
    }

    .footer-brand {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }

    .footer-logo-img {
      height: 36px;
      width: auto;
      display: block;
      mix-blend-mode: multiply;
    }

    .footer-meta {
      color: var(--ink-soft);
    }

    .footer-nav {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 18px;
    }

    .footer-nav a {
      color: var(--ink-soft);
      text-decoration: none;
      font-weight: 500;
    }

    .footer-nav a:hover {
      color: var(--brand);
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    @keyframes editorialReveal {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .hero-reveal {
      animation: editorialReveal 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    a:focus-visible,
    button:focus-visible {
      outline: 2px solid var(--leaf);
      outline-offset: 3px;
    }

    @media (max-width: 768px) {
      .wrap {
        padding: 0 20px;
      }
      .site-header-inner {
        min-height: 68px;
        gap: 12px;
      }
      .brand-logo-img {
        height: 44px;
      }
      .site-nav {
        gap: 14px;
      }
      .btn-panel,
      .btn-outline,
      .nav-text-link,
      .footer-nav a {
        min-height: 44px;
        display: inline-flex;
        align-items: center;
      }
      .site-footer {
        margin-top: 44px;
      }
    }

    @media (max-width: 480px) {
      .wrap {
        padding: 0 16px;
      }
      .site-header-inner {
        flex-wrap: wrap;
        padding: 12px 0;
      }
      .site-nav {
        width: 100%;
        justify-content: space-between;
        gap: 8px;
      }
      .btn-panel {
        width: 100%;
        justify-content: center;
      }
      .site-footer-inner {
        flex-direction: column;
        align-items: flex-start;
      }
      .footer-nav {
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      html {
        scroll-behavior: auto;
      }
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }
    }
`;

export function renderClareaHeader(active: 'home' | 'privacy' | 'terms'): string {
  return `
  <header class="site-header">
    <div class="wrap site-header-inner">
      <a class="brand-link" href="/" aria-label="Clarea Psicologia — Página inicial">
        <img class="brand-logo-img" src="/clarea.png" alt="Clarea Psicologia" />
      </a>
      <nav class="site-nav" aria-label="Navegação principal">
        <a class="nav-text-link${active === 'privacy' ? ' active' : ''}" href="/privacidade">Privacidade</a>
        <a class="nav-text-link${active === 'terms' ? ' active' : ''}" href="/termos">Termos</a>
        <a class="btn-panel" href="/painel">Acessar painel</a>
      </nav>
    </div>
  </header>`;
}

export function renderClareaFooter(): string {
  return `
  <footer class="site-footer">
    <div class="wrap site-footer-inner">
      <div class="footer-brand">
        <img class="footer-logo-img" src="/clarea.png" alt="Clarea Psicologia" />
        <span class="footer-meta">agenda.ngtserver.com.br</span>
      </div>
      <nav class="footer-nav" aria-label="Links institucionais">
        <a href="/privacidade">Política de Privacidade</a>
        <a href="/termos">Termos de Serviço</a>
        <a href="mailto:privacidade@ngtserver.com.br">privacidade@ngtserver.com.br</a>
      </nav>
    </div>
  </footer>`;
}
