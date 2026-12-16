import { PublicSiteConfig, resolvePublicSiteConfig } from '../../config/public-url';

export const OG_IMAGE_PATH = '/og-vernapsi.png';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT =
  'VernaPsi — Agendamento e gestão clínica para psicólogos';

function escapeMetaAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveOgBaseUrl(site?: PublicSiteConfig): string {
  const base = (site?.baseUrl ?? '').trim().replace(/\/+$/, '');
  if (!base) {
    return 'https://vernapsi.com.br';
  }
  try {
    const parsed = new URL(base);
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.includes(':') ||
      host.startsWith('[')
    ) {
      return 'https://vernapsi.com.br';
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return 'https://vernapsi.com.br';
  }
}

export function renderSocialMetaTags(options: {
  title: string;
  description: string;
  path: string;
  site?: PublicSiteConfig;
  imageAlt?: string;
}): string {
  const baseUrl = resolveOgBaseUrl(options.site);
  const normalizedPath = options.path.startsWith('/')
    ? options.path
    : `/${options.path}`;
  const fullUrl = `${baseUrl}${normalizedPath}`;
  const imageUrl = `${baseUrl}${OG_IMAGE_PATH}`;
  const title = escapeMetaAttr(options.title);
  const description = escapeMetaAttr(options.description);
  const imageAlt = escapeMetaAttr(options.imageAlt ?? OG_IMAGE_ALT);

  return `
  <meta name="description" content="${description}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="VernaPsi" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:url" content="${escapeMetaAttr(fullUrl)}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${escapeMetaAttr(imageUrl)}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />
  <meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />
  <meta property="og:image:alt" content="${imageAlt}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${escapeMetaAttr(imageUrl)}" />`;
}

export const VERNAPSI_PWA_HEAD_TAGS = `
  <meta name="color-scheme" content="light only" />
  <link rel="manifest" href="/manifest.json" />
  <meta name="theme-color" content="#134a31" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="VernaPsi" />
`;

export const VERNAPSI_HEAD_ASSETS = `
  <link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />${VERNAPSI_PWA_HEAD_TAGS}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
`;

export const VERNAPSI_APP_HEAD_ASSETS = `
  <link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />${VERNAPSI_PWA_HEAD_TAGS}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
`;

export const VERNAPSI_APP_TOKENS = `
      color-scheme: light only;
      --bg: #f8f7f3;
      --surface: #ffffff;
      --surface-muted: #f4f2ec;
      --surface-hover: #f5f7f4;
      --text: #12231b;
      --muted: #485b51;
      --border: #e2e4dc;
      --border-strong: #d2d7cd;
      --primary: #134a31;
      --primary-hover: #0c3321;
      --primary-soft: #e7f1ec;
      --primary-border: #c4dcd0;
      --shadow-xs: 0 1px 2px rgba(18, 35, 27, 0.04);
      --shadow-sm: 0 2px 6px rgba(18, 35, 27, 0.05), 0 1px 2px rgba(18, 35, 27, 0.03);
      --shadow-md: 0 10px 28px rgba(18, 35, 27, 0.10), 0 2px 6px rgba(18, 35, 27, 0.04);
      --ring-focus: 0 0 0 3px rgba(19, 74, 49, 0.16);
      --ease-ui: cubic-bezier(0.2, 0, 0, 1);
      --skeleton-base: #ecefe9;
      --skeleton-highlight: #f7f8f5;
      --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
`;

export const VERNAPSI_BASE_CSS = `
    @view-transition {
      navigation: auto;
    }

    ::view-transition-old(root),
    ::view-transition-new(root) {
      animation-duration: 200ms;
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }

    :root {
      color-scheme: light only;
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

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }

    html {
      scroll-behavior: smooth;
      scrollbar-gutter: stable;
      overflow-x: clip;
    }

    body {
      margin: 0;
      min-height: 100vh;
      overflow-x: clip;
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

    ::selection {
      background: #dcebe3;
      color: var(--brand-deep);
    }

    input,
    textarea,
    select {
      caret-color: var(--brand);
    }

    .wrap {
      width: 100%;
      max-width: 1040px;
      margin-inline: auto;
      padding-inline: 28px;
    }

    .site-header {
      border-bottom: 1px solid var(--rule);
      background: rgba(248, 247, 243, 0.96);
    }

    .site-header-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      min-height: 76px;
      padding-block: 8px;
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
      height: 68px;
      margin: -4px 0;
      width: auto;
      max-width: 100%;
      aspect-ratio: 121 / 68;
      object-fit: contain;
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
      transition: background-color 160ms cubic-bezier(0.2, 0, 0, 1), border-color 160ms cubic-bezier(0.2, 0, 0, 1), box-shadow 160ms cubic-bezier(0.2, 0, 0, 1), transform 90ms ease;
      white-space: nowrap;
    }

    .btn-panel:active,
    .btn-outline:active {
      transform: scale(0.985);
    }

    .btn-label-mobile {
      display: none;
    }

    .mobile-menu-btn {
      display: none;
      appearance: none;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border-radius: 8px;
      border: 1px solid var(--rule-strong);
      background: var(--surface);
      color: var(--ink);
      cursor: pointer;
      transition: background-color 150ms ease, border-color 150ms ease, transform 90ms ease;
    }

    .mobile-menu-btn:active {
      transform: scale(0.96);
    }

    .site-mobile-subnav {
      display: none;
      border-top: 1px solid var(--rule);
      background: rgba(248, 247, 243, 0.98);
    }

    .site-mobile-subnav.is-collapsible {
      opacity: 0;
      transform: translateY(-6px);
      transition: opacity 180ms ease-out, transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
      will-change: opacity, transform;
    }

    .site-mobile-subnav.is-collapsible.is-open {
      opacity: 1;
      transform: translateY(0);
    }

    .site-mobile-subnav.is-collapsible.is-hidden {
      display: none !important;
    }

    .site-mobile-subnav-inner {
      display: flex;
      align-items: center;
      gap: 18px;
      overflow-x: auto;
    }

    .mobile-subnav-link {
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--ink-soft);
      text-decoration: none;
      padding-block: 9px;
      min-height: 40px;
      display: inline-flex;
      align-items: center;
      border-bottom: 2px solid transparent;
      white-space: nowrap;
    }

    .mobile-subnav-link.active {
      color: var(--brand);
      border-bottom-color: var(--brand);
      font-weight: 600;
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
      transition: background-color 160ms cubic-bezier(0.2, 0, 0, 1), border-color 160ms cubic-bezier(0.2, 0, 0, 1), transform 90ms ease;
      white-space: nowrap;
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
      gap: 10px;
      flex-wrap: wrap;
    }

    .footer-logo-img {
      height: 28px;
      width: 28px;
      aspect-ratio: 1 / 1;
      display: block;
      object-fit: contain;
      flex-shrink: 0;
    }

    .footer-brand-name {
      font-weight: 700;
      color: var(--ink);
      font-size: 0.92rem;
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
      transition: color 150ms ease;
    }

    @media (hover: hover) and (pointer: fine) {
      .nav-text-link:hover {
        color: var(--ink);
      }
      .btn-panel:hover {
        background: var(--brand-deep);
        border-color: var(--brand-deep);
        box-shadow: 0 2px 6px rgba(12, 51, 33, 0.18);
      }
      .btn-outline:hover {
        background: var(--paper-subtle);
        border-color: var(--ink);
      }
      .mobile-menu-btn:hover {
        background: var(--paper-subtle);
        border-color: var(--ink);
      }
      .footer-nav a:hover {
        color: var(--brand);
        text-decoration: underline;
        text-underline-offset: 3px;
      }
    }

    .js-scroll-reveal .scroll-reveal {
      opacity: 0;
      transform: translateY(12px);
      transition: opacity 320ms cubic-bezier(0.16, 1, 0.3, 1), transform 320ms cubic-bezier(0.16, 1, 0.3, 1);
      transition-delay: var(--reveal-delay, 0ms);
      will-change: opacity, transform;
    }

    .js-scroll-reveal .scroll-reveal.is-visible {
      opacity: 1;
      transform: translateY(0);
    }

    @keyframes editorialReveal {
      from {
        opacity: 0;
        transform: translateY(6px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .hero-reveal {
      animation: editorialReveal 300ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .reveal-stagger {
      animation: editorialReveal 300ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .reveal-delay-1 { animation-delay: 45ms; }
    .reveal-delay-2 { animation-delay: 90ms; }
    .reveal-delay-3 { animation-delay: 135ms; }
    .reveal-delay-4 { animation-delay: 180ms; }

    button,
    .btn-panel,
    .btn-outline,
    .nav-text-link,
    .mobile-subnav-link,
    summary {
      user-select: none;
      -webkit-user-select: none;
    }

    :focus:not(:focus-visible) {
      outline: none !important;
      box-shadow: none !important;
    }

    :focus-visible {
      outline: none;
      box-shadow: 0 0 0 2px rgba(19, 74, 49, 0.30);
    }

    @media (max-width: 768px) {
      .wrap {
        padding-inline: 20px;
      }
      .site-header-inner {
        min-height: 66px;
        gap: 12px;
      }
      .brand-logo-img {
        height: 48px;
        margin: 0;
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

    @media (max-width: 640px) {
      .wrap {
        padding-inline: 20px;
      }
      .site-header-inner {
        flex-wrap: nowrap;
        padding-block: 10px;
        min-height: 58px;
        gap: 12px;
      }
      .brand-logo-img {
        height: 38px;
        margin: 0;
      }
      .site-nav {
        width: auto;
        justify-content: flex-end;
        gap: 8px;
      }
      .nav-desktop-only,
      .btn-label-desktop {
        display: none;
      }
      .btn-label-mobile {
        display: inline;
      }
      .site-header .btn-panel {
        width: auto;
        min-height: 40px;
        padding: 8px 14px;
        font-size: 0.86rem;
      }
      .site-mobile-subnav {
        display: block;
      }
      .has-mobile-menu-toggle .mobile-menu-btn {
        display: inline-flex;
      }
    }

    @media (max-width: 480px) {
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
      @view-transition {
        navigation: none;
      }
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none !important;
      }
      html {
        scroll-behavior: auto;
      }
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-delay: 0ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }
      .js-scroll-reveal .scroll-reveal {
        opacity: 1 !important;
        transform: none !important;
        transition: none !important;
      }
      .btn-panel:active,
      .btn-outline:active,
      .mobile-menu-btn:active {
        transform: none !important;
      }
    }
`;

export function renderVernaPsiHeader(active: 'home' | 'privacy' | 'terms'): string {
  return `
  <header class="site-header">
    <div class="wrap site-header-inner">
      <a class="brand-link" href="/" aria-label="VernaPsi — Página inicial">
        <img class="brand-logo-img" src="/vernapsilogo2.png?v=2" width="121" height="68" decoding="async" alt="VernaPsi" />
      </a>
      <nav class="site-nav" aria-label="Navegação principal">
        <a class="nav-text-link nav-desktop-only${active === 'privacy' ? ' active' : ''}" href="/privacidade">Privacidade</a>
        <a class="nav-text-link nav-desktop-only${active === 'terms' ? ' active' : ''}" href="/termos">Termos</a>
        <a class="btn-panel" href="/painel"><span class="btn-label-desktop">Acessar painel</span><span class="btn-label-mobile">Entrar</span></a>
        <button id="site-mobile-menu-btn" class="mobile-menu-btn" type="button" aria-expanded="false" aria-controls="site-mobile-subnav" aria-label="Abrir menu de navegação">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </nav>
    </div>
    <div id="site-mobile-subnav" class="site-mobile-subnav">
      <nav class="wrap site-mobile-subnav-inner" aria-label="Páginas institucionais">
        <a class="mobile-subnav-link${active === 'home' ? ' active' : ''}" href="/">Início</a>
        <a class="mobile-subnav-link${active === 'privacy' ? ' active' : ''}" href="/privacidade">Privacidade</a>
        <a class="mobile-subnav-link${active === 'terms' ? ' active' : ''}" href="/termos">Termos</a>
      </nav>
    </div>
  </header>`;
}

export function renderVernaPsiFooter(
  site: PublicSiteConfig = resolvePublicSiteConfig(),
): string {
  return `
  <footer class="site-footer">
    <div class="wrap site-footer-inner">
      <div class="footer-brand">
        <img class="footer-logo-img" src="/vernapsiicon.png?v=2" width="28" height="28" decoding="async" alt="VernaPsi" />
        <span class="footer-brand-name">VernaPsi</span>
        <span class="footer-meta">&middot; ${site.host}</span>
      </div>
      <nav class="footer-nav" aria-label="Links institucionais">
        <a href="/privacidade">Política de Privacidade</a>
        <a href="/termos">Termos de Serviço</a>
        <a href="mailto:${site.contactEmail}">${site.contactEmail}</a>
      </nav>
    </div>
  </footer>`;
}
