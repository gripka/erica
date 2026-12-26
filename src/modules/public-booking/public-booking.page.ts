import { PublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_APP_HEAD_ASSETS,
  VERNAPSI_APP_TOKENS,
  renderSocialMetaTags,
} from '../legal/brand-theme';
import { buildProfessionalBookingDescription } from './booking-og-image';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderPublicBookingPage(options: {
  slug: string;
  professionalName?: string;
  crp?: string | null;
  headline?: string | null;
  offersOnline?: boolean;
  offersInPerson?: boolean;
  ogVersion?: string;
  notFound?: boolean;
  site?: PublicSiteConfig;
}): string {
  const rawProfName = options.professionalName?.trim() || '';
  const safeName = rawProfName ? escapeHtml(rawProfName) : 'Agendamento';
  const pageTitle = options.notFound
    ? 'Agenda não encontrada'
    : rawProfName
      ? `Agendar consulta — ${safeName}`
      : 'Agendar consulta';
  const encodedSlug = encodeURIComponent(options.slug);
  const ogImagePath = options.ogVersion
    ? `/agendar/${encodedSlug}/og-image.png?v=${encodeURIComponent(options.ogVersion)}`
    : `/agendar/${encodedSlug}/og-image.png`;
  const socialMetaTags = options.notFound
    ? renderSocialMetaTags({
        title: 'Agenda não encontrada',
        description: 'Este link de agendamento não está disponível no momento.',
        siteName: 'Agendamento',
        path: '/agendar',
        site: options.site,
        robots: 'noindex',
      })
    : renderSocialMetaTags({
        title: rawProfName
          ? `Agendar consulta — ${rawProfName}`
          : 'Agendar consulta',
        description: rawProfName
          ? buildProfessionalBookingDescription({
              name: rawProfName,
              crp: options.crp,
              offersOnline: options.offersOnline,
              offersInPerson: options.offersInPerson,
            })
          : 'Escolha o melhor horário para sua consulta.',
        siteName: rawProfName || 'Agendamento',
        path: `/agendar/${encodedSlug}`,
        imagePath: ogImagePath,
        site: options.site,
        robots: 'noindex',
        imageAlt: rawProfName
          ? `Agendamento com ${rawProfName}`
          : 'Agendamento de consulta',
      });
  const serializedSlug = JSON.stringify(options.slug).replace(/</g, '\\u003c');

  if (options.notFound) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${pageTitle}</title>${socialMetaTags}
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

    @media (prefers-reduced-motion: reduce) {
      @view-transition {
        navigation: none;
      }
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none !important;
      }
    }

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }
    body {
      margin: 0;
      min-height: 100svh;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 20px;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-variant-numeric: tabular-nums;
      background:
        radial-gradient(640px 320px at 50% 0%, rgba(19, 74, 49, 0.045), transparent 72%),
        #f8f7f3;
      color: #12231b;
      -webkit-font-smoothing: antialiased;
    }
    @keyframes notFoundEnter {
      from { opacity: 0; transform: translateY(14px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #ffffff;
      border: 1px solid rgba(19, 74, 49, 0.09);
      border-radius: 20px;
      padding: 36px 28px;
      text-align: center;
      box-shadow:
        0 20px 44px -16px rgba(18, 35, 27, 0.08),
        0 2px 6px rgba(18, 35, 27, 0.04);
      animation: notFoundEnter 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .not-found-brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      margin: 0 auto 18px;
    }
    .not-found-icon {
      display: block;
      width: 34px;
      height: 34px;
      border-radius: 9px;
      object-fit: contain;
    }
    .not-found-wordmark {
      font-size: 1.28rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      color: #134a31;
    }
    h1 { margin: 0 0 10px; font-size: 1.32rem; letter-spacing: -0.02em; }
    p { margin: 0; color: #485b51; line-height: 1.6; font-size: 0.94rem; }
    @media (prefers-reduced-motion: reduce) {
      .card { animation: none !important; }
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="not-found-brand">
      <img class="not-found-icon" src="/vernapsiicon.png?v=2" width="34" height="34" decoding="async" alt="" aria-hidden="true" />
      <span class="not-found-wordmark">VernaPsi</span>
    </div>
    <h1>Agenda não encontrada</h1>
    <p>O link informado não corresponde a um profissional ativo no momento. Verifique o endereço com o consultório.</p>
  </main>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${pageTitle}</title>${socialMetaTags}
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
      --whatsapp: #15803d;
      --whatsapp-hover: #166534;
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
      background:
        radial-gradient(720px 360px at 50% 0%, rgba(19, 74, 49, 0.042), transparent 72%),
        var(--bg);
      color: var(--text);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    .container {
      width: 100%;
      max-width: 560px;
      margin: 0 auto;
      padding: 28px 16px 44px;
    }

    .card {
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 20px;
      box-shadow:
        0 20px 44px -16px rgba(18, 35, 27, 0.08),
        0 2px 6px rgba(18, 35, 27, 0.04);
      overflow: hidden;
    }

    .header {
      padding: 22px 24px 18px;
      border-bottom: 1px solid var(--hairline);
      background: var(--surface);
    }

    .booking-header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
    }

    .booking-header-top .badge {
      margin-bottom: 0;
    }

    .booking-header-brand {
      display: inline-flex;
      align-items: center;
      text-decoration: none;
      flex-shrink: 0;
    }

    .booking-header-logo {
      display: block;
      height: 38px;
      width: auto;
      aspect-ratio: 16 / 9;
      object-fit: contain;
    }

    .prof-row {
      display: flex;
      align-items: center;
      gap: 14px;
      min-height: 62px;
    }

    .prof-row > div {
      min-width: 0;
    }

    .prof-avatar {
      width: 64px;
      height: 64px;
      aspect-ratio: 1 / 1;
      border-radius: 999px;
      object-fit: cover;
      border: 1.5px solid rgba(19, 74, 49, 0.16);
      flex-shrink: 0;
      background: #e6efe9;
      box-shadow: 0 2px 8px rgba(18, 35, 27, 0.06);
    }

    .prof-avatar.hidden,
    .prof-avatar-initials.hidden,
    .prof-headline.hidden,
    .prof-bio.hidden {
      display: none;
    }

    .prof-avatar-initials {
      width: 64px;
      height: 64px;
      aspect-ratio: 1 / 1;
      border-radius: 999px;
      background: #e6efe9;
      color: #134a31;
      border: 1px solid rgba(19, 74, 49, 0.18);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.18rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      flex-shrink: 0;
      user-select: none;
    }

    .prof-headline {
      margin: 2px 0 4px;
      color: var(--text);
      font-size: 0.92rem;
      font-weight: 500;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }

    .prof-bio {
      margin: 14px 0 0;
      padding-top: 12px;
      border-top: 1px solid rgba(19, 74, 49, 0.09);
      color: var(--muted);
      font-size: 0.9rem;
      line-height: 1.6;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    .prof-crp {
      margin: 2px 0 4px;
      color: var(--primary);
      font-size: 0.85rem;
      font-weight: 600;
      min-height: 1.35em;
    }

    .prof-crp.is-empty {
      display: none;
    }

    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      font-size: 0.78rem;
      font-weight: 600;
      margin-bottom: 10px;
    }

    .header h1 {
      margin: 0 0 6px;
      font-size: 1.45rem;
      line-height: 1.25;
      letter-spacing: -0.01em;
      overflow-wrap: anywhere;
    }

    .meta {
      margin: 0;
      color: var(--muted);
      font-size: 0.92rem;
      overflow-wrap: anywhere;
    }

    .steps {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      padding: 12px 24px;
      background: var(--surface-muted);
      border-bottom: 1px solid var(--hairline);
    }

    .step-pill {
      text-align: center;
      padding: 8px 6px;
      border-radius: 10px;
      font-size: 0.8rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--muted);
      border: 1px solid transparent;
    }

    .step-pill.active {
      background: var(--surface);
      color: var(--primary);
      border-color: var(--hairline);
      box-shadow: 0 2px 6px -2px rgba(18, 35, 27, 0.08), 0 1px 2px rgba(18, 35, 27, 0.04);
    }

    .step-pill.done {
      color: var(--primary);
    }

    .content {
      padding: 24px;
      min-height: 360px;
      overflow-x: clip;
    }

    .empty-state-box {
      padding: 20px 18px;
      border-radius: 14px;
      border: 1px solid var(--hairline);
      background: var(--surface-muted);
      text-align: center;
      margin-bottom: 12px;
    }

    .empty-state-box p {
      margin: 0 0 12px;
      font-size: 0.9rem;
      color: var(--muted);
      line-height: 1.55;
    }

    .empty-state-box .btn-secondary {
      width: auto;
      padding: 10px 16px;
      min-height: 44px;
      font-size: 0.88rem;
    }

    .section-title {
      margin: 0 0 6px;
      font-size: 1.08rem;
      font-weight: 650;
    }

    .section-sub {
      margin: 0 0 16px;
      font-size: 0.9rem;
      color: var(--muted);
    }

    .alert {
      display: none;
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--danger-bg);
      border: 1px solid var(--danger-border);
      color: var(--danger-text);
      font-size: 0.9rem;
      margin-bottom: 16px;
    }

    .alert.visible { display: block; }

    .cal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }

    .cal-month {
      font-weight: 650;
      font-size: 1rem;
      font-variant-numeric: tabular-nums;
    }

    .icon-btn {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      width: 38px;
      height: 38px;
      border-radius: 10px;
      font-size: 1.1rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .icon-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .weekdays, .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 6px;
      width: 100%;
    }

    .cal-grid {
      min-height: 294px;
      align-content: start;
    }

    #step-1 {
      min-height: 386px;
    }

    @media (max-width: 480px) {
      .cal-grid {
        min-height: 264px;
      }
      #step-1 {
        min-height: 356px;
      }
    }

    .weekdays {
      margin-bottom: 6px;
    }

    .weekdays span {
      text-align: center;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--muted);
      padding: 4px 0;
      min-width: 0;
    }

    .cal-day {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      border-radius: 11px;
      height: 44px;
      min-width: 0;
      font-size: 0.92rem;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: #b0bdb7;
      cursor: default;
      transition:
        background-color 160ms var(--ease-out-expo),
        border-color 160ms var(--ease-out-expo),
        color 160ms var(--ease-out-expo),
        box-shadow 160ms var(--ease-out-expo),
        transform 180ms var(--ease-spring);
    }

    .cal-day.available {
      background: var(--primary-soft);
      color: var(--primary);
      font-weight: 650;
      cursor: pointer;
      border-color: #cde6de;
    }

    .cal-day.selected {
      background: var(--primary);
      color: #ffffff;
      border-color: var(--primary);
      box-shadow: 0 4px 12px -4px rgba(19, 74, 49, 0.36);
      animation: bkDaySelect 240ms var(--ease-spring) both;
    }

    .slots-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 18px;
      min-height: 112px;
      align-content: start;
    }

    @keyframes bookingShimmer {
      0% { background-position: 100% 0; }
      100% { background-position: -100% 0; }
    }

    .bk-shimmer {
      background: linear-gradient(90deg, var(--skeleton-base) 25%, var(--skeleton-highlight) 50%, var(--skeleton-base) 75%);
      background-size: 220% 100%;
      animation: bookingShimmer 1.5s ease-in-out infinite;
    }

    .bk-cal-skeleton {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 386px;
    }

    .bk-cal-sk-bar {
      height: 20px;
      border-radius: 8px;
      width: 55%;
    }

    .bk-cal-sk-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 6px;
    }

    .bk-cal-sk-cell {
      height: 44px;
      border-radius: 10px;
    }

    .bk-slots-skeleton {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 18px;
      min-height: 112px;
    }

    .bk-slot-sk-pill {
      height: 46px;
      border-radius: 12px;
    }

    @media (max-width: 420px) {
      .slots-grid,
      .bk-slots-skeleton {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    .slot-btn {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      border-radius: 12px;
      min-height: 46px;
      padding: 11px 10px;
      font-size: 0.95rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      transition:
        background-color 160ms var(--ease-out-expo),
        border-color 160ms var(--ease-out-expo),
        color 160ms var(--ease-out-expo),
        box-shadow 160ms var(--ease-out-expo),
        transform 140ms var(--ease-spring);
    }

    .slot-btn.selected {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
      box-shadow: 0 4px 12px -4px rgba(19, 74, 49, 0.34);
    }

    .summary-chip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 14px;
      background: var(--surface-muted);
      border: 1px solid var(--hairline);
      border-radius: 12px;
      margin-bottom: 16px;
      font-size: 0.9rem;
      font-variant-numeric: tabular-nums;
    }

    .summary-chip-sticky {
      position: sticky;
      top: 8px;
      z-index: 4;
      background: rgba(244, 242, 236, 0.94);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 4px 14px -8px rgba(18, 35, 27, 0.14);
    }

    .link-btn {
      appearance: none;
      background: none;
      border: none;
      color: var(--primary);
      font-weight: 600;
      font-size: 0.88rem;
      cursor: pointer;
      padding: 4px 0;
      text-decoration: underline;
    }

    .field {
      margin-bottom: 14px;
    }

    .field label {
      display: block;
      font-size: 0.88rem;
      font-weight: 600;
      margin-bottom: 6px;
    }

    .field input[type="text"],
    .field input[type="tel"],
    .field input[type="email"] {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      font-size: 1rem;
      color: var(--text);
      background: var(--surface);
      caret-color: var(--primary);
      transition: border-color 160ms var(--ease-ui), box-shadow 160ms var(--ease-ui);
    }

    .field input:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 1px;
      box-shadow: var(--ring-focus);
      border-color: var(--primary);
    }

    .field input.is-invalid,
    .lgpd-box.is-invalid {
      border-color: var(--danger-border);
      background: #fffafa;
      box-shadow: 0 0 0 3px rgba(153, 27, 27, 0.12);
    }

    .field-shake {
      animation: bkFieldShake 240ms var(--ease-out-expo) both;
    }

    .hint-text {
      margin: 6px 0 0;
      font-size: 0.82rem;
      color: var(--primary);
      background: var(--primary-soft);
      border-radius: 8px;
      padding: 8px 10px;
    }

    .modality-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .modality-opt {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 11px 12px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      font-size: 0.94rem;
      font-weight: 600;
      cursor: pointer;
    }

    .modality-opt input {
      accent-color: var(--primary);
      margin: 0;
    }

    .modality-opt.active {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }

    .address-box {
      margin-top: 8px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-muted);
      font-size: 0.86rem;
      color: var(--muted);
    }

    .lgpd-box {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-muted);
      margin-bottom: 18px;
      font-size: 0.85rem;
      color: var(--muted);
    }

    .lgpd-box input {
      margin-top: 3px;
      width: 18px;
      height: 18px;
      accent-color: var(--primary);
      flex-shrink: 0;
    }

    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 14px 18px;
      border-radius: 12px;
      font-size: 1rem;
      font-weight: 650;
      text-decoration: none;
      border: 1px solid transparent;
      cursor: pointer;
      transition: background-color 160ms var(--ease-ui), border-color 160ms var(--ease-ui), color 160ms var(--ease-ui), box-shadow 160ms var(--ease-ui);
    }

    .btn-primary {
      background: var(--primary);
      color: #ffffff;
      box-shadow: 0 1px 2px rgba(12, 51, 33, 0.18);
    }

    .btn-primary:disabled { opacity: 0.72; cursor: not-allowed; }

    .bk-btn-spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.35);
      border-top-color: #ffffff;
      border-radius: 999px;
      flex-shrink: 0;
      animation: bkSpin 680ms linear infinite;
    }

    .btn-whatsapp {
      background: var(--whatsapp);
      color: #ffffff;
    }

    .btn-secondary {
      background: var(--surface);
      border-color: var(--border);
      color: var(--text);
    }

    .success-icon {
      width: 58px;
      height: 58px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      border: 1px solid var(--primary-border);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0 auto 14px;
    }

    .success-icon.is-animated {
      animation: bkSuccessPop 340ms var(--ease-spring) both;
    }

    .bk-check-path {
      stroke-dasharray: 32;
      stroke-dashoffset: 0;
    }

    .success-icon.is-animated .bk-check-path {
      animation: bkCheckDraw 400ms var(--ease-out-expo) 110ms both;
    }

    .success-icon.pending {
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
    }

    .success-title {
      text-align: center;
      margin: 0 0 6px;
      font-size: 1.3rem;
    }

    .success-sub {
      text-align: center;
      margin: 0 0 18px;
      color: var(--muted);
      font-size: 0.92rem;
    }

    .details-list {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 18px;
      background: var(--surface-muted);
    }

    .detail-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      font-size: 0.92rem;
    }

    .detail-row + .detail-row {
      border-top: 1px solid var(--border);
    }

    .detail-label { color: var(--muted); }
    .detail-value { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
    .detail-sub { font-size: 0.78rem; color: var(--muted); text-align: right; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .slot-local-tz { display: block; font-size: 0.72rem; font-weight: 500; color: var(--muted); margin-top: 2px; font-variant-numeric: tabular-nums; }

    .hidden { display: none !important; }
    .loading { color: var(--muted); font-size: 0.94rem; padding: 18px 0; text-align: center; }

    .footer-note {
      text-align: center;
      margin-top: 16px;
      color: var(--muted);
      font-size: 0.78rem;
      display: flex;
      flex-direction: column;
      gap: 6px;
      align-items: center;
    }

    .footer-brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      margin-bottom: 2px;
      text-decoration: none;
      color: var(--text);
      font-weight: 700;
      font-size: 0.86rem;
      opacity: 0.92;
      transition: opacity 150ms ease;
    }

    .footer-brand-logo {
      display: block;
      height: 22px;
      width: 22px;
      object-fit: contain;
    }

    .footer-links {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 6px 10px;
    }

    .footer-links a {
      color: var(--muted);
      text-decoration: none;
      font-weight: 600;
      transition: color 150ms ease;
    }

    @media (hover: hover) and (pointer: fine) {
      .icon-btn:hover:not(:disabled) {
        background: var(--surface-muted);
        border-color: var(--border-strong);
      }
      .cal-day.available:hover {
        background: #d5ece4;
      }
      .cal-day.available.selected:hover {
        background: var(--primary-hover);
      }
      .slot-btn:hover {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
      }
      .slot-btn.selected:hover {
        background: var(--primary-hover);
        color: #ffffff;
      }
      .btn-primary:hover:not(:disabled) {
        background: var(--primary-hover);
        box-shadow: 0 2px 6px rgba(12, 51, 33, 0.22);
      }
      .btn-whatsapp:hover {
        background: var(--whatsapp-hover);
      }
      .btn-secondary:hover {
        background: var(--surface-muted);
      }
      .footer-brand:hover {
        opacity: 1;
      }
      .footer-links a:hover {
        color: var(--primary);
        text-decoration: underline;
      }
    }

    @media (max-width: 768px) {
      .field input, .field textarea, .field select {
        font-size: 16px;
      }
      .icon-btn {
        width: 44px;
        height: 44px;
      }
      .cal-day {
        height: 44px;
      }
      .slot-btn,
      .modality-opt,
      .field input[type="text"],
      .field input[type="tel"],
      .field input[type="email"] {
        min-height: 44px;
      }
      .btn {
        min-height: 48px;
      }
      .link-btn,
      .footer-links a {
        min-height: 44px;
        display: inline-flex;
        align-items: center;
      }
    }

    @media (max-width: 480px) {
      .booking-header-logo {
        height: 32px;
      }
      .container {
        padding: 14px 12px 32px;
      }
      .header {
        padding: 18px 16px 14px;
      }
      .content {
        padding: 16px;
      }
      .steps {
        padding: 10px 12px;
        gap: 6px;
      }
      .step-pill {
        font-size: 0.75rem;
        padding: 7px 4px;
      }
      .weekdays, .cal-grid {
        gap: 4px;
      }
      .weekdays span {
        font-size: 0.72rem;
      }
      .summary-chip {
        padding: 10px 12px;
      }
      .detail-row {
        flex-direction: column;
        gap: 2px;
      }
      .review-row {
        flex-direction: column;
        gap: 2px;
      }
      .detail-value {
        text-align: left;
        overflow-wrap: anywhere;
      }
    }

    @media (max-width: 400px) {
      .modality-grid {
        grid-template-columns: 1fr;
      }
    }

    @keyframes bookingFadeSlide {
      0% {
        opacity: 0;
        transform: translateY(12px);
      }
      100% {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes bkCardReveal {
      0% {
        opacity: 0;
        transform: translateY(16px) scale(0.988);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes bkMonthSlideNext {
      0% {
        opacity: 0;
        transform: translateX(16px);
      }
      100% {
        opacity: 1;
        transform: translateX(0);
      }
    }

    @keyframes bkMonthSlidePrev {
      0% {
        opacity: 0;
        transform: translateX(-16px);
      }
      100% {
        opacity: 1;
        transform: translateX(0);
      }
    }

    @keyframes bkStepForward {
      0% {
        opacity: 0;
        transform: translateX(16px);
      }
      100% {
        opacity: 1;
        transform: translateX(0);
      }
    }

    @keyframes bkStepBack {
      0% {
        opacity: 0;
        transform: translateX(-16px);
      }
      100% {
        opacity: 1;
        transform: translateX(0);
      }
    }

    @keyframes bkDaySelect {
      0% {
        transform: scale(0.92);
      }
      65% {
        transform: scale(1.05);
      }
      100% {
        transform: scale(1);
      }
    }

    @keyframes bkSlotEnter {
      0% {
        opacity: 0;
        transform: translateY(8px) scale(0.97);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes bkFieldShake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-5px); }
      45% { transform: translateX(4px); }
      70% { transform: translateX(-3px); }
      88% { transform: translateX(2px); }
    }

    @keyframes bkSpin {
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes bkSuccessPop {
      0% {
        opacity: 0;
        transform: scale(0.82);
      }
      100% {
        opacity: 1;
        transform: scale(1);
      }
    }

    @keyframes bkCheckDraw {
      0% {
        stroke-dashoffset: 32;
      }
      100% {
        stroke-dashoffset: 0;
      }
    }

    .cal-grid.month-switching.month-next {
      animation: bkMonthSlideNext 220ms var(--ease-out-expo) both;
    }

    .cal-grid.month-switching.month-prev {
      animation: bkMonthSlidePrev 220ms var(--ease-out-expo) both;
    }

    .booking-reveal {
      animation: bkCardReveal 320ms var(--ease-out-expo) both;
    }

    .booking-delay-1 { animation-delay: 40ms; }
    .booking-delay-2 { animation-delay: 85ms; }
    .booking-delay-3 { animation-delay: 130ms; }

    .step-enter,
    .slots-grid.slots-reveal,
    .hint-text:not(.hidden) {
      animation: bookingFadeSlide 240ms var(--ease-out-expo) both;
    }

    .step-enter-forward {
      animation: bkStepForward 240ms var(--ease-out-expo) both;
    }

    .step-enter-back {
      animation: bkStepBack 240ms var(--ease-out-expo) both;
    }

    .alert.visible {
      animation: bkFieldShake 240ms var(--ease-out-expo) both;
    }

    .slot-stagger {
      animation: bkSlotEnter 220ms var(--ease-out-expo) both;
      animation-delay: var(--stagger-delay, 0ms);
    }

    .step-pill,
    .icon-btn,
    .cal-day,
    .slot-btn,
    .modality-opt,
    .btn,
    .link-btn,
    .field input {
      transition:
        background-color 160ms var(--ease-out-expo),
        border-color 160ms var(--ease-out-expo),
        color 160ms var(--ease-out-expo),
        box-shadow 160ms var(--ease-out-expo),
        transform 120ms var(--ease-out-expo);
    }

    .btn:not(:disabled):active,
    .icon-btn:not(:disabled):active,
    .modality-opt:active {
      transform: scale(0.98);
    }

    .slot-btn:active,
    .cal-day.available:active {
      transform: scale(0.95);
    }

    button,
    .btn,
    .icon-btn,
    .cal-day,
    .slot-btn,
    .link-btn,
    .modality-opt,
    .lgpd-box,
    summary,
    [role="button"] {
      user-select: none;
      -webkit-user-select: none;
    }

    :focus:not(:focus-visible) {
      outline: none !important;
    }

    :focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }

    .modality-opt:has(:focus-visible),
    .lgpd-box:has(:focus-visible) {
      outline: none;
      box-shadow: var(--ring-focus);
      border-color: var(--primary);
    }

    .detail-label {
      flex-shrink: 0;
    }

    .detail-value,
    .summary-chip {
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .review-card {
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-muted);
      padding: 12px 14px;
      margin-bottom: 14px;
    }

    .review-title {
      font-size: 0.84rem;
      font-weight: 700;
      color: var(--primary);
      margin: 0 0 8px;
    }

    .review-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      padding: 4px 0;
      font-size: 0.88rem;
    }

    .review-row + .review-row {
      border-top: 1px solid var(--border);
    }

    @media (prefers-reduced-motion: reduce) {
      @view-transition {
        navigation: none;
      }
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none !important;
      }
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-delay: 0ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
      .btn:not(:disabled):active,
      .icon-btn:not(:disabled):active,
      .modality-opt:active,
      .slot-btn:active,
      .cal-day.available:active {
        transform: none !important;
      }
      .bk-shimmer {
        animation: none !important;
        background: var(--skeleton-base) !important;
      }
      .bk-check-path {
        stroke-dashoffset: 0 !important;
        animation: none !important;
      }
      .bk-btn-spinner,
      .cal-grid.month-switching,
      .cal-day.selected,
      .step-enter,
      .step-enter-forward,
      .step-enter-back,
      .field-shake,
      .alert.visible,
      .success-icon.is-animated {
        animation: none !important;
      }
    }
  </style>
</head>
<body>
  <main class="container">
    <div class="card booking-reveal">
      <header class="header booking-reveal booking-delay-1">
        <div class="booking-header-top">
          <span class="badge">Agendamento Online</span>
          <a class="booking-header-brand" href="/" aria-label="VernaPsi">
            <img class="booking-header-logo" src="/vernapsilogo2.png?v=2" width="68" height="38" decoding="async" alt="VernaPsi" />
          </a>
        </div>
        <div class="prof-row">
          <img id="prof-avatar" class="prof-avatar hidden" src="" width="64" height="64" decoding="async" alt="Foto do profissional" referrerpolicy="no-referrer" />
          <span id="prof-avatar-initials" class="prof-avatar-initials" aria-hidden="true">${safeName.slice(0, 2).toUpperCase()}</span>
          <div style="min-width:0;flex:1;">
            <h1 id="prof-name">${safeName}</h1>
            <p id="prof-headline" class="prof-headline hidden"></p>
            <p id="prof-crp" class="prof-crp is-empty"></p>
            <p id="prof-meta" class="meta">Carregando disponibilidade...</p>
          </div>
        </div>
        <p id="prof-bio" class="prof-bio hidden"></p>
      </header>

      <nav class="steps booking-reveal booking-delay-2" aria-label="Etapas do agendamento">
        <div id="pill-1" class="step-pill active">1. Data</div>
        <div id="pill-2" class="step-pill">2. Horário</div>
        <div id="pill-3" class="step-pill">3. Seus dados</div>
      </nav>

      <div class="content booking-reveal booking-delay-3">
        <div id="error-box" class="alert" role="alert"></div>

        <div id="loading-state" class="bk-cal-skeleton" aria-busy="true" aria-label="Carregando horários disponíveis...">
          <div class="bk-cal-sk-bar bk-shimmer"></div>
          <div class="bk-cal-sk-grid">
            <div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div>
            <div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div>
            <div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div>
            <div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div>
            <div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div><div class="bk-cal-sk-cell bk-shimmer"></div>
          </div>
        </div>

        <section id="closed-state" class="hidden">
          <div class="empty-state-box">
            <h2 class="section-title">Agenda temporariamente fechada</h2>
            <p>Não há novos horários disponíveis para agendamento online no momento. Tente novamente mais tarde ou entre em contato com o consultório.</p>
          </div>
        </section>

        <section id="step-1" class="hidden">
          <h2 class="section-title">Escolha uma data</h2>
          <p class="section-sub">As datas destacadas em verde possuem horários livres.</p>
          <div class="cal-header">
            <button id="prev-month" class="icon-btn" type="button" aria-label="Mês anterior">&lsaquo;</button>
            <div id="cal-month-label" class="cal-month"></div>
            <button id="next-month" class="icon-btn" type="button" aria-label="Próximo mês">&rsaquo;</button>
          </div>
          <div class="weekdays">
            <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>
          </div>
          <div id="cal-grid" class="cal-grid"></div>
        </section>

        <section id="step-2" class="hidden">
          <div class="summary-chip">
            <span>Data selecionada: <strong id="selected-date-text"></strong></span>
            <button id="back-to-date" class="link-btn" type="button">Alterar data</button>
          </div>
          <h2 class="section-title">Escolha um horário</h2>
          <p id="slots-tz-sub" class="section-sub">Horários no fuso do profissional.</p>
          <div id="slots-loading" class="bk-slots-skeleton hidden" aria-busy="true" aria-label="Buscando horários livres...">
            <div class="bk-slot-sk-pill bk-shimmer"></div>
            <div class="bk-slot-sk-pill bk-shimmer"></div>
            <div class="bk-slot-sk-pill bk-shimmer"></div>
            <div class="bk-slot-sk-pill bk-shimmer"></div>
            <div class="bk-slot-sk-pill bk-shimmer"></div>
            <div class="bk-slot-sk-pill bk-shimmer"></div>
          </div>
          <div id="slots-empty" class="empty-state-box hidden">
            <p>Nenhum horário livre para esta data. Escolha outro dia disponível no calendário.</p>
            <button id="empty-back-to-date" class="btn btn-secondary" type="button">Escolher outra data</button>
          </div>
          <div id="slots-grid" class="slots-grid"></div>
        </section>

        <section id="step-3" class="hidden">
          <div class="summary-chip summary-chip-sticky">
            <span><strong id="summary-date-time"></strong></span>
            <button id="back-to-time" class="link-btn" type="button">Alterar horário</button>
          </div>
          <h2 class="section-title">Seus dados para agendamento</h2>
          <p class="section-sub">Preencha os campos abaixo para reservar seu horário.</p>
          <form id="booking-form">
            <div class="field">
              <label for="patient-name">Nome completo *</label>
              <input id="patient-name" name="name" type="text" required minlength="2" maxlength="120" autocomplete="name" lang="pt-BR" spellcheck="false" placeholder="Seu nome completo" />
            </div>
            <div class="field">
              <label for="patient-phone">WhatsApp com DDD *</label>
              <input id="patient-phone" name="phone" type="tel" required inputmode="numeric" autocomplete="tel" spellcheck="false" placeholder="(11) 99999-8888" />
            </div>
            <div class="field">
              <label for="patient-email">E-mail (opcional)</label>
              <input id="patient-email" name="email" type="email" autocomplete="email" spellcheck="false" placeholder="voce@exemplo.com" />
            </div>
            <div id="modality-field" class="field">
              <label>Modalidade do atendimento *</label>
              <div class="modality-grid">
                <label id="mod-online-label" class="modality-opt active">
                  <input id="mod-online" type="radio" name="modality" value="ONLINE" checked />
                  <span>Online</span>
                </label>
                <label id="mod-inperson-label" class="modality-opt">
                  <input id="mod-inperson" type="radio" name="modality" value="IN_PERSON" />
                  <span>Presencial</span>
                </label>
              </div>
              <div id="clinic-address-preview" class="address-box hidden"></div>
            </div>
            <div id="booking-review-card" class="review-card">
              <div class="review-title">Resumo antes de confirmar</div>
              <div class="review-row">
                <span class="detail-label">Profissional</span>
                <span id="rev-prof" class="detail-value"></span>
              </div>
              <div class="review-row">
                <span class="detail-label">Data</span>
                <span id="rev-date" class="detail-value"></span>
              </div>
              <div class="review-row">
                <span class="detail-label">Horário</span>
                <div>
                  <div id="rev-time" class="detail-value"></div>
                  <div id="rev-local-tz" class="detail-sub hidden"></div>
                </div>
              </div>
              <div class="review-row">
                <span class="detail-label">Modalidade</span>
                <span id="rev-modality" class="detail-value"></span>
              </div>
              <div id="rev-address-row" class="review-row hidden">
                <span class="detail-label">Endereço</span>
                <span id="rev-address" class="detail-value"></span>
              </div>
              <div id="rev-approval-row" class="review-row">
                <span class="detail-label">Confirmação</span>
                <span id="rev-approval" class="detail-value"></span>
              </div>
            </div>
            <label class="lgpd-box">
              <input id="lgpd-consent" type="checkbox" required />
              <span>Concordo com o uso dos meus dados de contato para confirmar este agendamento. Nenhuma informação clínica é solicitada aqui.</span>
            </label>
            <div class="actions">
              <button id="submit-btn" class="btn btn-primary" type="submit">Confirmar agendamento</button>
            </div>
          </form>
        </section>

        <section id="step-success" class="hidden">
          <div id="success-icon" class="success-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline class="bk-check-path" points="20 6 9 17 4 12"/></svg>
          </div>
          <h2 id="success-title" class="success-title">Horário reservado!</h2>
          <p id="success-sub" class="success-sub">Clique abaixo para enviar sua confirmação pelo WhatsApp ou salvar na sua agenda.</p>
          <div class="details-list">
            <div id="done-status-row" class="detail-row">
              <span class="detail-label">Situação</span>
              <span id="done-status" class="detail-value">Confirmada</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Profissional</span>
              <span id="done-prof" class="detail-value"></span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Data e horário</span>
              <span id="done-datetime" class="detail-value"></span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Duração</span>
              <span id="done-duration" class="detail-value"></span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Modalidade</span>
              <span id="done-modality" class="detail-value"></span>
            </div>
            <div id="done-address-row" class="detail-row hidden">
              <span class="detail-label">Endereço</span>
              <span id="done-address" class="detail-value"></span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Paciente</span>
              <span id="done-patient" class="detail-value"></span>
            </div>
          </div>
          <div class="actions">
            <a id="wa-cta" class="btn btn-primary" href="#" target="_blank" rel="noopener noreferrer">Confirmar no WhatsApp</a>
            <a id="meet-cta" class="btn btn-secondary hidden" href="#" target="_blank" rel="noopener noreferrer">Entrar no Google Meet</a>
            <a id="gcal-cta" class="btn btn-secondary" href="#" target="_blank" rel="noopener noreferrer">Adicionar ao Google Calendar</a>
            <button id="new-booking-btn" class="link-btn" type="button" style="margin-top:6px;">Fazer novo agendamento</button>
          </div>
        </section>
      </div>
    </div>
    <footer class="footer-note">
      <a class="footer-brand" href="/" aria-label="VernaPsi">
        <img class="footer-brand-logo" src="/vernapsiicon.png?v=2" width="22" height="22" decoding="async" alt="VernaPsi" />
        <span>VernaPsi</span>
      </a>
      <div id="footer-tz"></div>
      <div class="footer-links" aria-label="Documentos legais">
        <a href="/privacidade">Política de Privacidade</a>
        <span aria-hidden="true">&middot;</span>
        <a href="/termos">Termos de Uso</a>
      </div>
    </footer>
  </main>

  <script>
    (function () {
      const SLUG = ${serializedSlug};
      const MONTH_NAMES = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];

      const state = {
        professional: null,
        availableMap: new Map(),
        months: [],
        monthIndex: 0,
        selectedDate: null,
        selectedTime: null,
        selectedSlotStartsAt: null,
        selectedModality: 'ONLINE',
        currentStep: null,
        isSubmitting: false,
        bookingIdempotencyKey: null,
      };

      function createBookingIdempotencyKey() {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
          return crypto.randomUUID();
        }
        return 'bk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
      }

      function getBookingIdempotencyKey() {
        if (!state.bookingIdempotencyKey) {
          state.bookingIdempotencyKey = createBookingIdempotencyKey();
        }
        return state.bookingIdempotencyKey;
      }

      function resetBookingIdempotencyKey() {
        state.bookingIdempotencyKey = null;
      }

      const el = {
        profAvatar: document.getElementById('prof-avatar'),
        profAvatarInitials: document.getElementById('prof-avatar-initials'),
        profName: document.getElementById('prof-name'),
        profHeadline: document.getElementById('prof-headline'),
        profCrp: document.getElementById('prof-crp'),
        profBio: document.getElementById('prof-bio'),
        profMeta: document.getElementById('prof-meta'),
        errorBox: document.getElementById('error-box'),
        loadingState: document.getElementById('loading-state'),
        closedState: document.getElementById('closed-state'),
        step1: document.getElementById('step-1'),
        step2: document.getElementById('step-2'),
        step3: document.getElementById('step-3'),
        stepSuccess: document.getElementById('step-success'),
        pill1: document.getElementById('pill-1'),
        pill2: document.getElementById('pill-2'),
        pill3: document.getElementById('pill-3'),
        prevMonth: document.getElementById('prev-month'),
        nextMonth: document.getElementById('next-month'),
        calMonthLabel: document.getElementById('cal-month-label'),
        calGrid: document.getElementById('cal-grid'),
        selectedDateText: document.getElementById('selected-date-text'),
        slotsTzSub: document.getElementById('slots-tz-sub'),
        footerTz: document.getElementById('footer-tz'),
        backToDate: document.getElementById('back-to-date'),
        emptyBackToDate: document.getElementById('empty-back-to-date'),
        slotsLoading: document.getElementById('slots-loading'),
        slotsEmpty: document.getElementById('slots-empty'),
        slotsGrid: document.getElementById('slots-grid'),
        summaryDateTime: document.getElementById('summary-date-time'),
        backToTime: document.getElementById('back-to-time'),
        bookingForm: document.getElementById('booking-form'),
        patientName: document.getElementById('patient-name'),
        patientPhone: document.getElementById('patient-phone'),
        patientEmail: document.getElementById('patient-email'),
        modalityField: document.getElementById('modality-field'),
        modOnlineLabel: document.getElementById('mod-online-label'),
        modInpersonLabel: document.getElementById('mod-inperson-label'),
        modOnline: document.getElementById('mod-online'),
        modInperson: document.getElementById('mod-inperson'),
        clinicAddressPreview: document.getElementById('clinic-address-preview'),
        bookingReviewCard: document.getElementById('booking-review-card'),
        revProf: document.getElementById('rev-prof'),
        revDate: document.getElementById('rev-date'),
        revTime: document.getElementById('rev-time'),
        revLocalTz: document.getElementById('rev-local-tz'),
        revModality: document.getElementById('rev-modality'),
        revAddressRow: document.getElementById('rev-address-row'),
        revAddress: document.getElementById('rev-address'),
        revApprovalRow: document.getElementById('rev-approval-row'),
        revApproval: document.getElementById('rev-approval'),
        lgpdConsent: document.getElementById('lgpd-consent'),
        submitBtn: document.getElementById('submit-btn'),
        successIcon: document.getElementById('success-icon'),
        successTitle: document.getElementById('success-title'),
        successSub: document.getElementById('success-sub'),
        doneStatusRow: document.getElementById('done-status-row'),
        doneStatus: document.getElementById('done-status'),
        doneProf: document.getElementById('done-prof'),
        doneDatetime: document.getElementById('done-datetime'),
        doneDuration: document.getElementById('done-duration'),
        doneModality: document.getElementById('done-modality'),
        doneAddressRow: document.getElementById('done-address-row'),
        doneAddress: document.getElementById('done-address'),
        donePatient: document.getElementById('done-patient'),
        waCta: document.getElementById('wa-cta'),
        meetCta: document.getElementById('meet-cta'),
        gcalCta: document.getElementById('gcal-cta'),
        newBookingBtn: document.getElementById('new-booking-btn'),
      };

      function prefersReducedMotion() {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }

      function showError(message) {
        if (!message) {
          el.errorBox.textContent = '';
          el.errorBox.classList.remove('visible');
          return;
        }
        el.errorBox.textContent = message;
        el.errorBox.classList.remove('visible');
        void el.errorBox.offsetWidth;
        el.errorBox.classList.add('visible');
      }

      function focusInvalidField(target, shakeContainer) {
        if (!target) return;
        var box = shakeContainer || target;
        if (box && box.classList) {
          box.classList.add('is-invalid');
          if (!prefersReducedMotion()) {
            box.classList.remove('field-shake');
            void box.offsetWidth;
            box.classList.add('field-shake');
            setTimeout(function () { box.classList.remove('field-shake'); }, 280);
          }
        }
        if (typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'center',
          });
        }
        if (typeof target.focus === 'function') {
          target.focus({ preventScroll: true });
        }
      }

      function animateBookingEnter(node, staggerSelector, direction) {
        if (!node || !node.classList) return;
        if (prefersReducedMotion()) return;
        if (node._enterTimer) {
          clearTimeout(node._enterTimer);
          node._enterTimer = null;
        }
        node.classList.remove('step-enter', 'step-enter-forward', 'step-enter-back', 'slots-reveal');
        var targets = [];
        if (staggerSelector && typeof node.querySelectorAll === 'function') {
          var found = node.querySelectorAll(staggerSelector);
          for (var i = 0; i < found.length && i < 12; i += 1) {
            found[i].classList.remove('slot-stagger');
            found[i].style.removeProperty('--stagger-delay');
            targets.push(found[i]);
          }
        }
        void node.offsetWidth;
        var enterClass = direction === 'forward'
          ? 'step-enter-forward'
          : (direction === 'back' ? 'step-enter-back' : 'step-enter');
        var raf = typeof window.requestAnimationFrame === 'function'
          ? window.requestAnimationFrame
          : function (cb) { return setTimeout(cb, 0); };
        raf(function () {
          if (targets.length > 0) {
            for (var j = 0; j < targets.length; j += 1) {
              targets[j].style.setProperty('--stagger-delay', (j * 25) + 'ms');
              targets[j].classList.add('slot-stagger');
            }
          } else {
            node.classList.add(enterClass);
          }
          var cleanupMs = targets.length > 0 ? Math.max(420, targets.length * 25 + 260) : 340;
          node._enterTimer = setTimeout(function () {
            node.classList.remove('step-enter', 'step-enter-forward', 'step-enter-back');
            for (var k = 0; k < targets.length; k += 1) {
              targets[k].classList.remove('slot-stagger');
              targets[k].style.removeProperty('--stagger-delay');
            }
            node._enterTimer = null;
          }, cleanupMs);
        });
      }

      function getStepOrder(step) {
        if (step === 1) return 1;
        if (step === 2) return 2;
        if (step === 3) return 3;
        if (step === 'success') return 4;
        return 0;
      }

      function showStep(step) {
        var prevOrder = state.currentStep === null ? null : getStepOrder(state.currentStep);
        var nextOrder = getStepOrder(step);
        var direction = 'fade';
        if (prevOrder !== null && nextOrder > 0 && prevOrder > 0 && prevOrder !== nextOrder) {
          direction = nextOrder > prevOrder ? 'forward' : 'back';
        }
        state.currentStep = step;

        el.loadingState.classList.add('hidden');
        el.closedState.classList.add('hidden');
        el.step1.classList.add('hidden');
        el.step2.classList.add('hidden');
        el.step3.classList.add('hidden');
        el.stepSuccess.classList.add('hidden');

        el.pill1.className = 'step-pill';
        el.pill2.className = 'step-pill';
        el.pill3.className = 'step-pill';

        var activeEl = null;
        if (step === 'closed') {
          el.closedState.classList.remove('hidden');
          activeEl = el.closedState;
        } else if (step === 1) {
          el.step1.classList.remove('hidden');
          el.pill1.classList.add('active');
          activeEl = el.step1;
        } else if (step === 2) {
          el.step2.classList.remove('hidden');
          el.pill1.classList.add('done');
          el.pill2.classList.add('active');
          activeEl = el.step2;
        } else if (step === 3) {
          el.step3.classList.remove('hidden');
          el.pill1.classList.add('done');
          el.pill2.classList.add('done');
          el.pill3.classList.add('active');
          activeEl = el.step3;
        } else if (step === 'success') {
          el.stepSuccess.classList.remove('hidden');
          el.pill1.classList.add('done');
          el.pill2.classList.add('done');
          el.pill3.classList.add('done');
          activeEl = el.stepSuccess;
        }
        if (activeEl) animateBookingEnter(activeEl, null, direction);
      }

      function renderCalendar(monthDirection) {
        const currentMonth = state.months[state.monthIndex];
        if (!currentMonth) return;

        const [yearStr, monthStr] = currentMonth.split('-');
        const year = Number(yearStr);
        const month = Number(monthStr);
        el.calMonthLabel.textContent = MONTH_NAMES[month - 1] + ' de ' + year;

        el.prevMonth.disabled = state.monthIndex <= 0;
        el.nextMonth.disabled = state.monthIndex >= state.months.length - 1;

        el.calGrid.textContent = '';

        const firstDay = new Date(Date.UTC(year, month - 1, 1));
        const leadingBlanks = firstDay.getUTCDay(); // 0=Dom .. 6=Sáb
        const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

        for (let i = 0; i < leadingBlanks; i += 1) {
          const spacer = document.createElement('div');
          el.calGrid.appendChild(spacer);
        }

        for (let day = 1; day <= daysInMonth; day += 1) {
          const iso =
            yearStr +
            '-' +
            monthStr +
            '-' +
            String(day).padStart(2, '0');
          const dayInfo = state.availableMap.get(iso);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cal-day';
          btn.textContent = String(day);

          if (dayInfo) {
            btn.classList.add('available');
            if (state.selectedDate === iso) {
              btn.classList.add('selected');
            }
            btn.setAttribute('aria-label', dayInfo.label + ' - ' + dayInfo.slotsCount + ' horários');
            btn.addEventListener('click', function () {
              var prevSel = el.calGrid.querySelector('.cal-day.selected');
              if (prevSel && prevSel !== btn) prevSel.classList.remove('selected');
              btn.classList.add('selected');
              selectDate(iso);
            });
          } else {
            btn.disabled = true;
          }

          el.calGrid.appendChild(btn);
        }

        const totalRenderedCells = leadingBlanks + daysInMonth;
        for (let t = totalRenderedCells; t < 42; t += 1) {
          const trail = document.createElement('div');
          trail.setAttribute('aria-hidden', 'true');
          el.calGrid.appendChild(trail);
        }

        if (monthDirection && !prefersReducedMotion()) {
          var dirClass = monthDirection === 'prev' ? 'month-prev' : 'month-next';
          el.calGrid.classList.remove('month-switching', 'month-next', 'month-prev');
          void el.calGrid.offsetWidth;
          el.calGrid.classList.add('month-switching', dirClass);
        }
      }

      async function selectDate(dateIso) {
        showError('');
        state.selectedDate = dateIso;
        state.selectedTime = null;
        const dayInfo = state.availableMap.get(dateIso);
        el.selectedDateText.textContent = dayInfo ? dayInfo.label : dateIso;

        showStep(2);
        el.slotsGrid.textContent = '';
        el.slotsGrid.classList.remove('hidden');
        el.slotsEmpty.classList.add('hidden');
        el.slotsLoading.classList.add('hidden');

        let slotsTimer = setTimeout(function () {
          slotsTimer = null;
          el.slotsGrid.classList.add('hidden');
          el.slotsLoading.classList.remove('hidden');
        }, 140);

        try {
          const res = await fetch(
            '/api/public/professionals/' + encodeURIComponent(SLUG) + '/slots?date=' + encodeURIComponent(dateIso)
          );
          const data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            throw new Error(data.error || 'Erro ao carregar horários.');
          }

          if (slotsTimer) {
            clearTimeout(slotsTimer);
            slotsTimer = null;
          }
          el.slotsLoading.classList.add('hidden');
          const slots = data.slots || [];
          if (slots.length === 0) {
            el.slotsGrid.classList.add('hidden');
            el.slotsEmpty.classList.remove('hidden');
            animateBookingEnter(el.slotsEmpty);
            return 0;
          }

          el.slotsGrid.classList.remove('hidden', 'slots-reveal');
          slots.forEach(function (slot) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'slot-btn';
            btn.textContent = slot.time;
            var profTz = (state.professional && state.professional.timezone) || 'America/Sao_Paulo';
            var tzHint = getViewerLocalHint(slot.startsAt, profTz);
            if (tzHint) {
              var subSpan = document.createElement('span');
              subSpan.className = 'slot-local-tz';
              subSpan.textContent = 'Seu fuso: ' + tzHint.shortTime;
              btn.appendChild(subSpan);
            }
            if (slot.inPersonAvailable === false && state.professional && state.professional.offersOnline && state.professional.offersInPerson) {
              btn.title = 'Disponível apenas Online (sala presencial ocupada)';
            }
            btn.addEventListener('click', function () {
              state.selectedTime = slot.time;
              state.selectedSlotStartsAt = slot.startsAt;
              state.selectedSlotInPersonAvailable = slot.inPersonAvailable !== false;
              var selHint = getViewerLocalHint(slot.startsAt, profTz);
              el.summaryDateTime.textContent =
                (dayInfo ? dayInfo.label : dateIso) +
                ' às ' +
                slot.time +
                (selHint ? ' · ' + selHint.fullText : '');
              if (state.professional) {
                var bothMod = state.professional.offersOnline !== false && state.professional.offersInPerson !== false;
                if (bothMod && slot.inPersonAvailable === false) {
                  state.selectedModality = 'ONLINE';
                  el.modInperson.disabled = true;
                  el.modInpersonLabel.style.opacity = '0.55';
                  el.modInpersonLabel.title = 'Sala presencial ocupada neste horário';
                } else {
                  el.modInperson.disabled = false;
                  el.modInpersonLabel.style.opacity = '';
                  el.modInpersonLabel.title = '';
                }
                updateModalityUI();
              }
              updateBookingReview();
              showError('');
              showStep(3);
            });
            el.slotsGrid.appendChild(btn);
          });
          animateBookingEnter(el.slotsGrid, '.slot-btn');
          return slots.length;
        } catch (err) {
          if (slotsTimer) {
            clearTimeout(slotsTimer);
            slotsTimer = null;
          }
          el.slotsLoading.classList.add('hidden');
          el.slotsGrid.classList.add('hidden');
          showError(err && err.message ? err.message : 'Não foi possível carregar os horários.');
          return null;
        } finally {
          if (slotsTimer) {
            clearTimeout(slotsTimer);
            slotsTimer = null;
          }
        }
      }

      var FRIENDLY_TZ_MAP = {
        'America/Sao_Paulo': 'Horário de Brasília',
        'America/Fortaleza': 'Horário de Brasília',
        'America/Recife': 'Horário de Brasília',
        'America/Bahia': 'Horário de Brasília',
        'America/Belem': 'Horário de Brasília',
        'America/Maceio': 'Horário de Brasília',
        'America/Araguaina': 'Horário de Brasília',
        'America/Santarem': 'Horário de Brasília',
        'America/Manaus': 'Horário de Manaus',
        'America/Porto_Velho': 'Horário de Manaus',
        'America/Boa_Vista': 'Horário de Manaus',
        'America/Cuiaba': 'Horário de Mato Grosso',
        'America/Campo_Grande': 'Horário de Mato Grosso',
        'America/Rio_Branco': 'Horário do Acre',
        'America/Eirunepe': 'Horário do Acre',
        'America/Noronha': 'Horário de Fernando de Noronha'
      };

      function getViewerTimezone() {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        } catch (err) {
          return '';
        }
      }

      function formatInZoneParts(dateObj, tz) {
        var fmt = new Intl.DateTimeFormat('en-GB', {
          timeZone: tz,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        });
        var map = {};
        fmt.formatToParts(dateObj).forEach(function (part) {
          map[part.type] = part.value;
        });
        var hh = map.hour === '24' ? '00' : map.hour;
        return {
          date: map.year + '-' + map.month + '-' + map.day,
          time: hh + ':' + map.minute
        };
      }

      function getViewerLocalHint(startsAtIso, profTz) {
        var viewerTz = getViewerTimezone();
        if (!viewerTz || !startsAtIso || !profTz || viewerTz === profTz) {
          return null;
        }
        try {
          var dt = new Date(startsAtIso);
          if (isNaN(dt.getTime())) return null;
          var profParts = formatInZoneParts(dt, profTz);
          var viewerParts = formatInZoneParts(dt, viewerTz);
          if (profParts.date === viewerParts.date && profParts.time === viewerParts.time) {
            return null;
          }
          var daySuffix = '';
          if (viewerParts.date > profParts.date) daySuffix = ' (+1 dia)';
          else if (viewerParts.date < profParts.date) daySuffix = ' (-1 dia)';
          return {
            shortTime: viewerParts.time + daySuffix,
            fullText: 'No seu fuso (' + viewerTz + '): ' + viewerParts.time + daySuffix
          };
        } catch (err) {
          return null;
        }
      }

      function formatTimezoneLabel(tz) {
        var clean = String(tz || '').trim();
        if (!clean) return 'Horário de Brasília';
        if (FRIENDLY_TZ_MAP[clean]) return FRIENDLY_TZ_MAP[clean];
        try {
          var parts = new Intl.DateTimeFormat('en-US', {
            timeZone: clean,
            timeZoneName: 'shortOffset'
          }).formatToParts(new Date());
          var offsetPart = parts.find(function (p) { return p.type === 'timeZoneName'; });
          if (offsetPart && offsetPart.value) {
            return clean + ' (' + offsetPart.value.replace('GMT', 'UTC') + ')';
          }
        } catch (err) {
          // fallback to IANA name
        }
        return clean;
      }

      async function loadProfessional() {
        showError('');
        el.loadingState.classList.remove('hidden');

        try {
          const res = await fetch('/api/public/professionals/' + encodeURIComponent(SLUG));
          const data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            throw new Error(data.error || 'Não foi possível carregar a agenda.');
          }

          state.professional = data;
          var displayName = (data.displayName || data.name || '').trim();
          el.profName.textContent = displayName;
          var fallbackInitials = (data.initials || displayName.slice(0, 2) || 'VP').toUpperCase();
          if (el.profAvatarInitials) {
            el.profAvatarInitials.textContent = fallbackInitials;
          }
          function showInitialsFallback() {
            el.profAvatar.classList.add('hidden');
            el.profAvatar.removeAttribute('src');
            if (el.profAvatarInitials) {
              el.profAvatarInitials.classList.remove('hidden');
            }
          }
          if (data.avatarUrl) {
            el.profAvatar.onerror = function () {
              el.profAvatar.onerror = null;
              showInitialsFallback();
            };
            el.profAvatar.src = data.avatarUrl;
            el.profAvatar.alt = 'Foto de ' + displayName;
            el.profAvatar.classList.remove('hidden');
            if (el.profAvatarInitials) {
              el.profAvatarInitials.classList.add('hidden');
            }
          } else {
            showInitialsFallback();
          }
          if (el.profHeadline) {
            if (data.headline && String(data.headline).trim()) {
              el.profHeadline.textContent = String(data.headline).trim();
              el.profHeadline.classList.remove('hidden');
            } else {
              el.profHeadline.textContent = '';
              el.profHeadline.classList.add('hidden');
            }
          }
          if (el.profBio) {
            if (data.bio && String(data.bio).trim()) {
              el.profBio.textContent = String(data.bio).trim();
              el.profBio.classList.remove('hidden');
            } else {
              el.profBio.textContent = '';
              el.profBio.classList.add('hidden');
            }
          }
          if (data.crp) {
            el.profCrp.textContent = 'CRP ' + data.crp;
            el.profCrp.classList.remove('is-empty');
          } else {
            el.profCrp.textContent = '';
            el.profCrp.classList.add('is-empty');
          }
          var tzLabel = formatTimezoneLabel(data.timezone);
          el.profMeta.textContent = 'Sessão de ' + data.sessionDurationMinutes + ' min • ' + tzLabel;
          if (el.slotsTzSub) {
            el.slotsTzSub.textContent = 'Horários em ' + tzLabel + '.';
          }
          if (el.footerTz) {
            el.footerTz.textContent = tzLabel;
          }

          configureModalityOptions(data);
          updateBookingReview();

          state.availableMap = new Map();
          const monthSet = new Set();
          (data.availableDays || []).forEach(function (d) {
            state.availableMap.set(d.dateIso, d);
            monthSet.add(d.dateIso.slice(0, 7));
          });

          state.months = Array.from(monthSet).sort();
          state.monthIndex = 0;

          if (!data.isBookingOpen || state.months.length === 0) {
            showStep('closed');
            return;
          }

          renderCalendar();
          showStep(1);
        } catch (err) {
          el.loadingState.classList.add('hidden');
          showError(err && err.message ? err.message : 'Erro ao carregar agenda.');
        }
      }

      el.prevMonth.addEventListener('click', function () {
        if (state.monthIndex > 0) {
          state.monthIndex -= 1;
          renderCalendar('prev');
        }
      });

      el.nextMonth.addEventListener('click', function () {
        if (state.monthIndex < state.months.length - 1) {
          state.monthIndex += 1;
          renderCalendar('next');
        }
      });

      function goBackToDate() {
        showError('');
        renderCalendar();
        showStep(1);
      }

      el.backToDate.addEventListener('click', goBackToDate);
      if (el.emptyBackToDate) {
        el.emptyBackToDate.addEventListener('click', goBackToDate);
      }

      el.backToTime.addEventListener('click', function () {
        showError('');
        if (state.selectedDate) {
          selectDate(state.selectedDate);
        } else {
          showStep(1);
        }
      });

      function extractBrPhoneDigits(raw) {
        var digits = String(raw || '').replace(/\\D/g, '');
        if (digits.startsWith('55') && digits.length >= 12) {
          digits = digits.slice(2);
        }
        return digits.slice(0, 11);
      }

      function formatBrPhone(digits) {
        if (!digits) return '';
        if (digits.length <= 2) return digits;
        if (digits.length <= 6) return '(' + digits.slice(0, 2) + ') ' + digits.slice(2);
        if (digits.length <= 10) return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 6) + '-' + digits.slice(6);
        return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 7) + '-' + digits.slice(7);
      }

      function getSubmitDefaultLabel() {
        return state.professional && state.professional.requireBookingApproval
          ? 'Enviar pedido de agendamento'
          : 'Confirmar agendamento';
      }

      function setSubmitButtonLoading(isLoading) {
        if (isLoading) {
          var rect = el.submitBtn.getBoundingClientRect ? el.submitBtn.getBoundingClientRect() : null;
          if (rect && rect.height > 0) {
            el.submitBtn.style.minHeight = Math.ceil(rect.height) + 'px';
          }
          el.submitBtn.disabled = true;
          el.submitBtn.setAttribute('aria-busy', 'true');
          el.submitBtn.textContent = '';
          var spinner = document.createElement('span');
          spinner.className = 'bk-btn-spinner';
          spinner.setAttribute('aria-hidden', 'true');
          var text = document.createElement('span');
          text.textContent = state.professional && state.professional.requireBookingApproval
            ? 'Enviando pedido...'
            : 'Confirmando agendamento...';
          el.submitBtn.appendChild(spinner);
          el.submitBtn.appendChild(text);
        } else {
          el.submitBtn.disabled = false;
          el.submitBtn.removeAttribute('aria-busy');
          el.submitBtn.style.minHeight = '';
          el.submitBtn.textContent = getSubmitDefaultLabel();
        }
      }

      function updateBookingReview() {
        var prof = state.professional || {};
        el.revProf.textContent = prof.name || el.profName.textContent || 'Profissional';
        var dayInfo = state.selectedDate ? state.availableMap.get(state.selectedDate) : null;
        el.revDate.textContent = dayInfo ? dayInfo.label : (state.selectedDate || '—');
        var durSuffix = prof.sessionDurationMinutes ? ' (' + prof.sessionDurationMinutes + ' min)' : '';
        el.revTime.textContent = state.selectedTime ? state.selectedTime + durSuffix : '—';
        if (el.revLocalTz) {
          var revHint = state.selectedSlotStartsAt
            ? getViewerLocalHint(state.selectedSlotStartsAt, prof.timezone || 'America/Sao_Paulo')
            : null;
          if (revHint) {
            el.revLocalTz.textContent = revHint.fullText;
            el.revLocalTz.classList.remove('hidden');
          } else {
            el.revLocalTz.textContent = '';
            el.revLocalTz.classList.add('hidden');
          }
        }
        el.revModality.textContent = state.selectedModality === 'IN_PERSON' ? 'Presencial' : 'Online';
        if (state.selectedModality === 'IN_PERSON' && prof.clinicAddress) {
          el.revAddress.textContent = prof.clinicAddress;
          el.revAddressRow.classList.remove('hidden');
        } else {
          el.revAddressRow.classList.add('hidden');
        }
        el.revApproval.textContent = prof.requireBookingApproval
          ? 'Sujeito à confirmação do profissional'
          : 'Confirmação imediata';
        if (!state.isSubmitting) {
          el.submitBtn.textContent = getSubmitDefaultLabel();
        }
      }

      function updateModalityUI() {
        el.modOnlineLabel.classList.toggle('active', state.selectedModality === 'ONLINE');
        el.modInpersonLabel.classList.toggle('active', state.selectedModality === 'IN_PERSON');
        el.modOnline.checked = state.selectedModality === 'ONLINE';
        el.modInperson.checked = state.selectedModality === 'IN_PERSON';

        var addr = state.professional && state.professional.clinicAddress;
        if (state.selectedModality === 'IN_PERSON' && addr) {
          el.clinicAddressPreview.textContent = 'Endereço do consultório: ' + addr;
          el.clinicAddressPreview.classList.remove('hidden');
        } else {
          el.clinicAddressPreview.classList.add('hidden');
        }
        updateBookingReview();
      }

      function configureModalityOptions(prof) {
        var online = prof.offersOnline !== false;
        var inPerson = prof.offersInPerson !== false;

        el.modOnlineLabel.classList.toggle('hidden', !online);
        el.modInpersonLabel.classList.toggle('hidden', !inPerson);

        if (!online && !inPerson) {
          el.modalityField.classList.add('hidden');
          return;
        }

        el.modalityField.classList.remove('hidden');
        if (online && !inPerson) {
          state.selectedModality = 'ONLINE';
        } else if (!online && inPerson) {
          state.selectedModality = 'IN_PERSON';
        } else if (state.selectedModality !== 'ONLINE' && state.selectedModality !== 'IN_PERSON') {
          state.selectedModality = 'ONLINE';
        }
        updateModalityUI();
      }

      el.modOnline.addEventListener('change', function () {
        if (el.modOnline.checked) {
          state.selectedModality = 'ONLINE';
          updateModalityUI();
        }
      });

      el.modInperson.addEventListener('change', function () {
        if (el.modInperson.checked) {
          state.selectedModality = 'IN_PERSON';
          updateModalityUI();
        }
      });

      el.patientName.addEventListener('input', function () {
        el.patientName.classList.remove('is-invalid');
      });

      el.patientPhone.addEventListener('input', function () {
        el.patientPhone.classList.remove('is-invalid');
        var digits = extractBrPhoneDigits(el.patientPhone.value);
        el.patientPhone.value = formatBrPhone(digits);
      });

      el.patientEmail.addEventListener('input', function () {
        el.patientEmail.classList.remove('is-invalid');
      });

      el.lgpdConsent.addEventListener('change', function () {
        var box = el.lgpdConsent.closest('.lgpd-box');
        if (box) box.classList.remove('is-invalid');
      });

      el.bookingForm.addEventListener('input', function () {
        resetBookingIdempotencyKey();
      });

      el.bookingForm.addEventListener('change', function () {
        resetBookingIdempotencyKey();
      });

      el.bookingForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (state.isSubmitting) return;
        showError('');

        if (!state.selectedDate || !state.selectedTime) {
          showError('Selecione uma data e um horário antes de confirmar.');
          showStep(1);
          return;
        }

        var trimmedName = el.patientName.value.trim();
        if (trimmedName.length < 2) {
          showError('Informe seu nome completo.');
          focusInvalidField(el.patientName);
          return;
        }

        var phoneDigits = extractBrPhoneDigits(el.patientPhone.value);
        if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
          showError('Informe um número de WhatsApp válido com DDD e 10 ou 11 dígitos.');
          focusInvalidField(el.patientPhone);
          return;
        }

        var emailVal = el.patientEmail.value.trim();
        if (emailVal && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(emailVal)) {
          showError('Informe um endereço de e-mail válido ou deixe o campo em branco.');
          focusInvalidField(el.patientEmail);
          return;
        }

        if (!el.lgpdConsent.checked) {
          showError('Aceite o aviso de privacidade para continuar.');
          focusInvalidField(el.lgpdConsent, el.lgpdConsent.closest('.lgpd-box'));
          return;
        }

        state.isSubmitting = true;
        setSubmitButtonLoading(true);

        try {
          const payload = {
            date: state.selectedDate,
            time: state.selectedTime,
            name: trimmedName,
            phone: phoneDigits,
            email: emailVal || undefined,
            modality: state.selectedModality,
            lgpdConsent: el.lgpdConsent.checked,
          };

          const res = await fetch(
            '/api/public/professionals/' + encodeURIComponent(SLUG) + '/appointments',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': getBookingIdempotencyKey(),
              },
              body: JSON.stringify(payload),
            }
          );

          const data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            if (res.status === 409 && state.selectedDate) {
              var conflictMsg = data.error || 'O horário selecionado não está mais disponível.';
              var remainingCount = await selectDate(state.selectedDate);
              if (remainingCount === 0) {
                state.availableMap.delete(state.selectedDate);
                renderCalendar();
              }
              throw new Error(conflictMsg);
            }
            throw new Error(data.error || 'Não foi possível concluir o agendamento. Tente novamente.');
          }

          const appt = data.appointment;
          const requiresApproval = Boolean(data.requiresApproval);
          function renderSuccessIcon(kind) {
            const ns = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('width', '24');
            svg.setAttribute('height', '24');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('fill', 'none');
            svg.setAttribute('stroke', 'currentColor');
            svg.setAttribute('stroke-width', '1.75');
            svg.setAttribute('stroke-linecap', 'round');
            svg.setAttribute('stroke-linejoin', 'round');
            svg.setAttribute('aria-hidden', 'true');
            if (kind === 'pending') {
              const circle = document.createElementNS(ns, 'circle');
              circle.setAttribute('cx', '12');
              circle.setAttribute('cy', '12');
              circle.setAttribute('r', '9');
              const poly = document.createElementNS(ns, 'polyline');
              poly.setAttribute('points', '12 7 12 12 15 14');
              svg.appendChild(circle);
              svg.appendChild(poly);
            } else {
              const poly = document.createElementNS(ns, 'polyline');
              poly.setAttribute('class', 'bk-check-path');
              poly.setAttribute('points', '20 6 9 17 4 12');
              svg.appendChild(poly);
            }
            el.successIcon.textContent = '';
            el.successIcon.appendChild(svg);
            el.successIcon.classList.remove('is-animated');
            void el.successIcon.offsetWidth;
            el.successIcon.classList.add('is-animated');
          }
          if (requiresApproval) {
            renderSuccessIcon('pending');
            el.successIcon.classList.add('pending');
            el.successTitle.textContent = 'Pedido enviado — aguardando confirmação';
            el.successSub.textContent = 'Seu horário foi pré-reservado. O profissional analisará seu pedido e confirmará o atendimento em breve.';
            el.doneStatus.textContent = 'Aguardando aprovação';
          } else {
            renderSuccessIcon('confirmed');
            el.successIcon.classList.remove('pending');
            el.successTitle.textContent = 'Horário reservado!';
            el.successSub.textContent = 'Clique abaixo para enviar sua confirmação pelo WhatsApp ou salvar na sua agenda.';
            el.doneStatus.textContent = 'Confirmada';
          }

          el.doneProf.textContent = appt.professionalName;
          el.doneDatetime.textContent = appt.dateTimeLabel;
          el.doneDuration.textContent = appt.durationMinutes + ' minutos';
          el.doneModality.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
          if (appt.modality === 'IN_PERSON' && appt.clinicAddress) {
            el.doneAddress.textContent = appt.clinicAddress;
            el.doneAddressRow.classList.remove('hidden');
          } else {
            el.doneAddressRow.classList.add('hidden');
          }
          el.donePatient.textContent = appt.patientName;

          if (data.whatsappUrl) {
            el.waCta.href = data.whatsappUrl;
            el.waCta.textContent = requiresApproval ? 'Enviar aviso no WhatsApp' : 'Confirmar no WhatsApp';
            el.waCta.classList.remove('hidden');
          } else {
            el.waCta.classList.add('hidden');
          }

          if (!requiresApproval && appt.modality === 'ONLINE' && appt.meetingUrl) {
            el.meetCta.href = appt.meetingUrl;
            el.meetCta.classList.remove('hidden');
          } else {
            el.meetCta.classList.add('hidden');
          }

          if (!requiresApproval && data.googleCalendarUrl) {
            el.gcalCta.href = data.googleCalendarUrl;
            el.gcalCta.classList.remove('hidden');
          } else {
            el.gcalCta.classList.add('hidden');
          }

          resetBookingIdempotencyKey();
          showStep('success');
        } catch (err) {
          var fallbackErr = err && err.name === 'TypeError'
            ? 'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.'
            : (err && err.message ? err.message : 'Não foi possível concluir o agendamento.');
          showError(fallbackErr);
        } finally {
          state.isSubmitting = false;
          setSubmitButtonLoading(false);
        }
      });

      el.newBookingBtn.addEventListener('click', function () {
        resetBookingIdempotencyKey();
        el.bookingForm.reset();
        state.selectedDate = null;
        state.selectedTime = null;
        state.selectedModality = 'ONLINE';
        loadProfessional();
      });

      loadProfessional();
    })();
  </script>
</body>
</html>`;
}
