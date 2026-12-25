import { PublicSiteConfig, resolvePublicSiteConfig } from '../../config/public-url';

export const OG_IMAGE_PATH = '/og-image.png';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT =
  'VernaPsi: agenda, prontuário criptografado e financeiro para psicólogos';

export function serializeSafeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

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
  siteName?: string;
  imagePath?: string;
  imageAlt?: string;
  robots?: 'index' | 'noindex';
}): string {
  const baseUrl = resolveOgBaseUrl(options.site);
  const normalizedPath = options.path.startsWith('/')
    ? options.path
    : `/${options.path}`;
  const fullUrl = `${baseUrl}${normalizedPath}`;
  const rawImagePath = options.imagePath?.trim();
  const imageUrl = rawImagePath
    ? /^https?:\/\//i.test(rawImagePath)
      ? rawImagePath
      : `${baseUrl}${rawImagePath.startsWith('/') ? rawImagePath : `/${rawImagePath}`}`
    : `${baseUrl}${OG_IMAGE_PATH}`;
  const siteName = escapeMetaAttr(options.siteName?.trim() || 'VernaPsi');
  const title = escapeMetaAttr(options.title);
  const description = escapeMetaAttr(options.description);
  const imageAlt = escapeMetaAttr(options.imageAlt ?? OG_IMAGE_ALT);
  const robotsTag =
    options.robots === 'index'
      ? '\n  <meta name="robots" content="index, follow, max-image-preview:large" />'
      : options.robots === 'noindex'
        ? '\n  <meta name="robots" content="noindex, nofollow" />'
        : '';

  return `${robotsTag}
  <meta name="description" content="${description}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${siteName}" />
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
      --brand-soft: #e7f1ec;
      --brand-border: #c4dcd0;
      --leaf: #238653;
      --rule: rgba(18, 35, 27, 0.11);
      --rule-strong: rgba(18, 35, 27, 0.22);
      --shadow-card: 0 1px 2px rgba(18, 35, 27, 0.04), 0 8px 24px rgba(18, 35, 27, 0.04);
      --shadow-card-hover: 0 2px 6px rgba(18, 35, 27, 0.06), 0 14px 32px rgba(18, 35, 27, 0.08);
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

    .tabular-nums {
      font-variant-numeric: tabular-nums;
    }

    .wrap,
    .container {
      width: 100%;
      max-width: 1180px;
      margin-inline: auto;
      padding-inline: clamp(20px, 4vw, 32px);
      box-sizing: border-box;
    }

    .site-header > .wrap,
    .site-footer > .wrap {
      max-width: min(1560px, 100%);
      padding-inline: clamp(20px, 3vw, 56px);
    }

    .site-header {
      position: sticky;
      top: 0;
      z-index: 40;
      border-bottom: 1px solid var(--rule);
      background: rgba(248, 247, 243, 0.92);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      transition: border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
    }

    .site-header.is-scrolled {
      border-bottom-color: rgba(18, 35, 27, 0.16);
      background: rgba(248, 247, 243, 0.97);
      box-shadow: 0 4px 20px rgba(18, 35, 27, 0.06);
    }

    .site-header-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: nowrap;
      gap: 20px;
      min-height: 70px;
      padding-block: 8px;
    }

    .brand-link {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      flex-shrink: 0;
      white-space: nowrap;
      padding: 4px 0;
      border-radius: 8px;
    }

    .brand-icon-img {
      display: block;
      width: 34px;
      height: 34px;
      aspect-ratio: 1 / 1;
      object-fit: contain;
      flex-shrink: 0;
    }

    .brand-wordmark {
      display: block;
      font-family: var(--font-sans);
      font-size: 1.24rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1;
      color: var(--brand);
      white-space: nowrap;
    }

    .site-nav {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 22px;
      flex-wrap: nowrap;
      flex-shrink: 0;
    }

    .nav-text-link {
      position: relative;
      display: inline-flex;
      align-items: center;
      font-size: 0.92rem;
      font-weight: 500;
      line-height: 1.2;
      color: var(--ink-soft);
      text-decoration: none;
      padding: 8px 0;
      white-space: nowrap;
      transition: color 150ms ease;
    }

    .nav-text-link::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 2px;
      border-radius: 2px;
      background: transparent;
      transition: background-color 150ms ease;
    }

    .nav-text-link.active {
      color: var(--brand);
    }

    .nav-text-link.active::after {
      background: var(--brand);
    }

    .btn-panel {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 8px;
      background: var(--brand);
      color: #ffffff;
      font-size: 0.92rem;
      font-weight: 600;
      text-decoration: none;
      border: 1px solid var(--brand);
      transition: background-color 160ms ease, border-color 160ms ease, box-shadow 180ms ease, transform 110ms ease;
      white-space: nowrap;
    }

    .btn-panel:active,
    .btn-outline:active {
      transform: scale(0.98);
    }

    .btn-label-mobile {
      display: none;
    }

    .mobile-menu-btn {
      display: none;
      appearance: none;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border-radius: 10px;
      border: 1px solid var(--rule-strong);
      background: var(--surface);
      color: var(--ink);
      cursor: pointer;
      transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 90ms ease;
    }

    .mobile-menu-btn .menu-icon-close {
      display: none;
    }

    .mobile-menu-btn[aria-expanded="true"] {
      background: var(--brand-soft);
      border-color: var(--brand-border);
      color: var(--brand);
    }

    .mobile-menu-btn[aria-expanded="true"] .menu-icon-open {
      display: none;
    }

    .mobile-menu-btn[aria-expanded="true"] .menu-icon-close {
      display: block;
    }

    .mobile-menu-btn:active {
      transform: scale(0.96);
    }

    .site-mobile-subnav {
      display: none;
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      z-index: 49;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule-strong);
      background: rgba(248, 247, 243, 0.98);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 18px 36px rgba(18, 35, 27, 0.11);
    }

    .site-mobile-subnav.is-collapsible {
      opacity: 0;
      transform: translateY(-8px);
      pointer-events: none;
      transition: opacity 180ms ease-out, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
      will-change: opacity, transform;
    }

    .site-mobile-subnav.is-collapsible.is-open {
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    }

    .site-mobile-subnav.is-collapsible.is-hidden {
      display: none !important;
    }

    .site-mobile-subnav-inner {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
      padding-block: 12px 16px;
    }

    .mobile-subnav-link {
      font-size: 0.96rem;
      font-weight: 500;
      color: var(--ink);
      text-decoration: none;
      padding: 10px 12px;
      min-height: 44px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      transition: background-color 140ms ease, color 140ms ease;
    }

    .mobile-subnav-link.active {
      color: var(--brand);
      background: var(--brand-soft);
      font-weight: 600;
    }

    .mobile-subnav-divider {
      height: 1px;
      background: var(--rule);
      margin: 6px 0 10px;
    }

    .mobile-subnav-cta {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 46px;
      padding: 11px 18px;
      border-radius: 10px;
      background: var(--brand);
      border: 1px solid var(--brand);
      color: #ffffff;
      font-size: 0.95rem;
      font-weight: 600;
      text-decoration: none;
      transition: background-color 150ms ease, transform 90ms ease;
    }

    .mobile-subnav-cta:active {
      transform: scale(0.98);
    }

    .btn-outline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 8px;
      background: var(--surface);
      color: var(--ink);
      font-size: 0.92rem;
      font-weight: 600;
      text-decoration: none;
      border: 1px solid var(--rule-strong);
      transition: background-color 160ms ease, border-color 160ms ease, box-shadow 180ms ease, transform 110ms ease;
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
      font-size: 0.94rem;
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
        transform: translateY(-1px);
        box-shadow: 0 6px 16px rgba(12, 51, 33, 0.22);
      }
      .btn-panel:active {
        transform: translateY(0) scale(0.98);
      }
      .btn-outline:hover {
        background: var(--paper-subtle);
        border-color: var(--ink);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(18, 35, 27, 0.07);
      }
      .btn-outline:active {
        transform: translateY(0) scale(0.98);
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
      transform: translateY(18px);
      transition: opacity 420ms cubic-bezier(0.16, 1, 0.3, 1), transform 420ms cubic-bezier(0.16, 1, 0.3, 1);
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
        transform: translateY(12px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .hero-reveal {
      animation: editorialReveal 380ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .reveal-stagger {
      animation: editorialReveal 380ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .reveal-delay-1 { animation-delay: 60ms; }
    .reveal-delay-2 { animation-delay: 120ms; }
    .reveal-delay-3 { animation-delay: 180ms; }
    .reveal-delay-4 { animation-delay: 240ms; }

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
      box-shadow: 0 0 0 3px rgba(19, 74, 49, 0.22);
    }

    @media (max-width: 860px) {
      .site-header-inner {
        flex-wrap: nowrap;
        justify-content: space-between;
        align-items: center;
        min-height: 64px;
        gap: 12px;
      }
      .site-nav {
        gap: 10px;
        flex-wrap: nowrap;
      }
      .site-nav .nav-desktop-only,
      .nav-text-link.nav-desktop-only {
        display: none !important;
      }
      .site-mobile-subnav {
        display: block;
      }
      .has-mobile-menu-toggle .mobile-menu-btn {
        display: inline-flex;
      }
    }

    @media (max-width: 768px) {
      .wrap,
      .container {
        padding-inline: 20px;
      }
      .site-header-inner {
        flex-wrap: nowrap;
        min-height: 62px;
        gap: 12px;
      }
      .brand-icon-img {
        width: 30px;
        height: 30px;
      }
      .brand-wordmark {
        font-size: 1.14rem;
      }
      .btn-panel,
      .btn-outline,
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
      .wrap,
      .container {
        padding-inline: 20px;
      }
      .site-header-inner {
        flex-wrap: nowrap;
        padding-block: 8px;
        min-height: 58px;
        gap: 10px;
      }
      .site-nav {
        width: auto;
        justify-content: flex-end;
        gap: 8px;
      }
      .btn-label-desktop {
        display: none;
      }
      .btn-label-mobile {
        display: inline;
      }
      .site-header .btn-panel {
        width: auto;
        min-height: 44px;
        padding: 8px 14px;
        font-size: 0.88rem;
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
      .btn-panel:hover,
      .btn-panel:active,
      .btn-outline:hover,
      .btn-outline:active,
      .mobile-menu-btn:active {
        transform: none !important;
      }
    }
`;

export function renderVernaPsiHeader(active: 'home' | 'plans' | 'privacy' | 'terms'): string {
  const homeFlowLink =
    active === 'home'
      ? '<a class="nav-text-link nav-desktop-only" href="#fluxo">Como funciona</a>'
      : '<a class="nav-text-link nav-desktop-only" href="/">Início</a>';
  const homeSecLink =
    active === 'home'
      ? '<a class="nav-text-link nav-desktop-only" href="#seguranca">Segurança</a>'
      : '';
  const homeFaqLink =
    active === 'home'
      ? '<a class="nav-text-link nav-desktop-only" href="#faq">Dúvidas</a>'
      : '';
  const legalLinks =
    active === 'home'
      ? ''
      : `<a class="nav-text-link nav-desktop-only${active === 'privacy' ? ' active' : ''}" href="/privacidade">Privacidade</a><a class="nav-text-link nav-desktop-only${active === 'terms' ? ' active' : ''}" href="/termos">Termos</a>`;

  return `
  <header id="site-header" class="site-header">
    <div class="wrap site-header-inner">
      <a class="brand-link" href="/" aria-label="VernaPsi, página inicial">
        <img class="brand-icon-img" src="/vernapsiicon.png?v=2" width="34" height="34" decoding="async" alt="" aria-hidden="true" />
        <span class="brand-wordmark">VernaPsi</span>
      </a>
      <nav class="site-nav" aria-label="Navegação principal">
        ${homeFlowLink}
        <a class="nav-text-link nav-desktop-only${active === 'plans' ? ' active' : ''}" href="/planos">Planos</a>
        ${homeSecLink}
        ${homeFaqLink}
        ${legalLinks}
        <a class="nav-text-link nav-desktop-only" href="/acesso">Tenho um convite</a>
        <a class="btn-panel" href="/painel"><span class="btn-label-desktop">Acessar painel</span><span class="btn-label-mobile">Entrar</span></a>
        <button id="site-mobile-menu-btn" class="mobile-menu-btn" type="button" aria-expanded="false" aria-controls="site-mobile-subnav" aria-label="Abrir menu de navegação">
          <svg class="menu-icon-open" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
          <svg class="menu-icon-close" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
        </button>
      </nav>
    </div>
    <div id="site-mobile-subnav" class="site-mobile-subnav">
      <nav class="wrap site-mobile-subnav-inner" aria-label="Menu de navegação móvel">
        ${
          active === 'home'
            ? '<a class="mobile-subnav-link" href="#fluxo">Como funciona</a><a class="mobile-subnav-link" href="#seguranca">Segurança</a><a class="mobile-subnav-link" href="#faq">Dúvidas</a>'
            : '<a class="mobile-subnav-link" href="/">Início</a>'
        }
        <a class="mobile-subnav-link${active === 'plans' ? ' active' : ''}" href="/planos">Planos</a>
        <a class="mobile-subnav-link" href="/acesso">Tenho um convite</a>
        <a class="mobile-subnav-link${active === 'privacy' ? ' active' : ''}" href="/privacidade">Privacidade</a>
        <a class="mobile-subnav-link${active === 'terms' ? ' active' : ''}" href="/termos">Termos</a>
        <div class="mobile-subnav-divider" aria-hidden="true"></div>
        <a class="mobile-subnav-cta" href="/painel">Acessar painel</a>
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
        <a href="/planos">Planos</a>
        <a href="/acesso">Tenho um convite</a>
        <a href="/privacidade">Política de Privacidade</a>
        <a href="/termos">Termos de Uso</a>
        <a href="mailto:${site.generalContactEmail}">${site.generalContactEmail}</a>
      </nav>
    </div>
  </footer>`;
}

export const VERNAPSI_PUBLIC_CHROME_SCRIPT = `
      (function () {
        var chromeReduceMotion = Boolean(
          window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        );

        var headerEl = document.getElementById('site-header');
        if (headerEl) {
          var headerRaf = false;
          function syncHeaderScroll() {
            headerRaf = false;
            headerEl.classList.toggle('is-scrolled', (window.scrollY || 0) > 8);
          }
          window.addEventListener('scroll', function () {
            if (headerRaf) return;
            headerRaf = true;
            requestAnimationFrame(syncHeaderScroll);
          }, { passive: true });
          syncHeaderScroll();
        }

        var menuBtn = document.getElementById('site-mobile-menu-btn');
        var subnav = document.getElementById('site-mobile-subnav');
        if (menuBtn && subnav) {
          document.documentElement.classList.add('has-mobile-menu-toggle');
          subnav.classList.add('is-collapsible', 'is-hidden');
          var menuCloseTimer = null;

          function setMenuOpen(open) {
            if (menuCloseTimer) {
              clearTimeout(menuCloseTimer);
              menuCloseTimer = null;
            }
            menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            menuBtn.setAttribute('aria-label', open ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
            if (open) {
              subnav.classList.remove('is-hidden');
              if (chromeReduceMotion) {
                subnav.classList.add('is-open');
                return;
              }
              if (window.gsap && typeof window.gsap.fromTo === 'function') {
                window.gsap.killTweensOf(subnav);
                subnav.classList.add('is-open');
                window.gsap.fromTo(
                  subnav,
                  { opacity: 0, y: -10 },
                  { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
                );
                var navItems = subnav.querySelectorAll('.mobile-subnav-link, .mobile-subnav-cta');
                if (navItems && navItems.length > 0) {
                  window.gsap.fromTo(
                    navItems,
                    { opacity: 0, y: -6 },
                    { opacity: 1, y: 0, duration: 0.24, stagger: 0.025, ease: 'power2.out', overwrite: 'auto', clearProps: 'transform,opacity' }
                  );
                }
                return;
              }
              requestAnimationFrame(function () {
                requestAnimationFrame(function () {
                  subnav.classList.add('is-open');
                });
              });
            } else {
              if (chromeReduceMotion) {
                subnav.classList.remove('is-open');
                subnav.classList.add('is-hidden');
                return;
              }
              if (window.gsap && typeof window.gsap.to === 'function') {
                window.gsap.killTweensOf(subnav);
                window.gsap.to(subnav, {
                  opacity: 0,
                  y: -8,
                  duration: 0.18,
                  ease: 'power2.in',
                  overwrite: 'auto',
                  onComplete: function () {
                    subnav.classList.remove('is-open');
                    subnav.classList.add('is-hidden');
                    window.gsap.set(subnav, { clearProps: 'transform,opacity' });
                  }
                });
                return;
              }
              subnav.classList.remove('is-open');
              menuCloseTimer = setTimeout(function () {
                subnav.classList.add('is-hidden');
                menuCloseTimer = null;
              }, 220);
            }
          }

          menuBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            var currentlyOpen = menuBtn.getAttribute('aria-expanded') === 'true';
            setMenuOpen(!currentlyOpen);
          });

          subnav.querySelectorAll('a').forEach(function (navLink) {
            navLink.addEventListener('click', function () {
              setMenuOpen(false);
            });
          });

          document.addEventListener('click', function (ev) {
            if (menuBtn.getAttribute('aria-expanded') !== 'true') return;
            var target = ev.target;
            if (headerEl && target && headerEl.contains(target)) return;
            setMenuOpen(false);
          });

          document.addEventListener('keydown', function (ev) {
            if (ev.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
              setMenuOpen(false);
              menuBtn.focus();
            }
          });

          if (window.matchMedia) {
            var desktopMql = window.matchMedia('(min-width: 861px)');
            var handleViewportChange = function (e) {
              if (e.matches && menuBtn.getAttribute('aria-expanded') === 'true') {
                setMenuOpen(false);
              }
            };
            if (typeof desktopMql.addEventListener === 'function') {
              desktopMql.addEventListener('change', handleViewportChange);
            }
          }
        }
      })();
`;
