import { PublicSiteConfig } from '../../config/public-url';
import type { OperationalInsightResult } from '../insights/insights.service';
import {
  VERNAPSI_APP_HEAD_ASSETS,
  renderSocialMetaTags,
} from '../legal/brand-theme';

export interface PanelSsrShellData {
  greeting: string;
  todayDateLabel: string;
  todayDateIso: string;
  currentMonthIso: string;
  currentMonthLabel: string;
  pendingRequestsCount: number;
  publicBookingUrl: string;
  displayName: string;
  topSub: string;
  avatarUrl: string | null;
  initials: string;
  googleCalendarConnected: boolean;
  initialTodayInsight?: OperationalInsightResult | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPublicUrlDisplay(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

function escapeHtmlWithCurrencyPrivacyBlur(value: string): string {
  const currencyRe = /-?R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{2})?/g;
  let out = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = currencyRe.exec(value)) !== null) {
    out += escapeHtml(value.slice(lastIndex, match.index));
    out += `<span class="privacy-blur">${escapeHtml(match[0])}</span>`;
    lastIndex = match.index + match[0].length;
  }
  out += escapeHtml(value.slice(lastIndex));
  return out;
}

function renderAiBriefCardMarkup(params: {
  id: string;
  scope: 'today' | 'finance' | 'occupancy';
  title: string;
  emptyHeadline: string;
  initialInsight?: OperationalInsightResult | null;
  showOccupancyBar?: boolean;
}): string {
  const ins = params.initialInsight ?? null;
  const headlineHtml = ins
    ? escapeHtmlWithCurrencyPrivacyBlur(ins.headline)
    : escapeHtml(params.emptyHeadline);
  const timeText = ins ? `Atualizado às ${escapeHtml(ins.generatedTimeLabel)}` : 'Leitura operacional';
  const highlightsHtml = ins && ins.highlights.length > 0
    ? ins.highlights
        .map(
          (item) =>
            `<li class="ai-brief-highlight-item"><span>${escapeHtmlWithCurrencyPrivacyBlur(item)}</span></li>`,
        )
        .join('')
    : '';
  const actionsHtml = ins && ins.actions.length > 0
    ? ins.actions
        .map((chip) => {
          const attrs = [
            `class="ai-brief-chip"`,
            `type="button"`,
            `data-ai-action="${escapeHtml(chip.action)}"`,
            chip.target ? `data-ai-target="${escapeHtml(chip.target)}"` : '',
            chip.dateIso ? `data-ai-date="${escapeHtml(chip.dateIso)}"` : '',
            chip.time ? `data-ai-time="${escapeHtml(chip.time)}"` : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `<button ${attrs}><span>${escapeHtml(chip.label)}</span><svg class="ai-brief-chip-arrow" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button>`;
        })
        .join('')
    : '';

  const occBarHtml = params.showOccupancyBar
    ? `\n            <div class="ai-brief-occupancy-bar hidden" data-ai-occ-bar>
              <div class="ai-brief-occ-top">
                <span class="ai-brief-occ-pct" data-ai-occ-pct>0%</span>
                <span class="ai-brief-occ-hours" data-ai-occ-hours></span>
                <div class="ai-brief-occ-pills" data-ai-occ-pills></div>
              </div>
              <div class="ai-brief-occ-track" aria-hidden="true"><div class="ai-brief-occ-fill" data-ai-occ-fill></div></div>
            </div>`
    : '';

  return `<aside id="${params.id}" class="ai-brief-card${ins ? ' is-hydrated' : ''}" data-ai-scope="${params.scope}" data-loading="false" aria-label="${escapeHtml(params.title)}">
          <div class="ai-brief-head">
            <div class="ai-brief-title-group">
              <span class="ai-brief-indicator" aria-hidden="true"><svg class="ai-brief-pulse-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle class="ai-brief-pulse-ring ai-brief-pulse-ring-1" cx="12" cy="12" r="4" stroke="#134a31" stroke-width="1.6"/><circle class="ai-brief-pulse-ring ai-brief-pulse-ring-2" cx="12" cy="12" r="4" stroke="#1f7a52" stroke-width="1.4"/><circle class="ai-brief-pulse-core" cx="12" cy="12" r="3.2" fill="#134a31"/></svg></span>
              <span class="ai-brief-kicker">${escapeHtml(params.title)}</span>
              <span class="ai-brief-meta" data-ai-meta><span class="ai-brief-status-dot" aria-hidden="true"></span><span data-ai-time>${timeText}</span></span>
            </div>
            <div class="ai-brief-controls">
              <button class="ai-brief-ctrl-btn" type="button" data-ai-refresh="${params.scope}" aria-label="Atualizar ${escapeHtml(params.title)}" title="Atualizar leitura">
                <svg class="ai-brief-refresh-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                <span>Atualizar</span>
              </button>
              <button class="ai-brief-ctrl-btn ai-brief-collapse-btn" type="button" data-ai-collapse="${params.scope}" aria-expanded="true" aria-label="Recolher ou expandir ${escapeHtml(params.title)}" title="Recolher leitura">
                <svg class="ai-brief-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
              </button>
            </div>
          </div>
          <div class="ai-brief-body">
            <p class="ai-brief-headline" data-ai-headline>${headlineHtml}</p>
            <div class="ai-brief-collapsible">
              <div class="ai-brief-collapsible-inner">${occBarHtml}
                <ul class="ai-brief-highlights${highlightsHtml ? '' : ' hidden'}" data-ai-highlights>${highlightsHtml}</ul>
                <div class="ai-brief-actions${actionsHtml ? '' : ' hidden'}" data-ai-actions>${actionsHtml}</div>
              </div>
            </div>
          </div>
        </aside>`;
}

export type PanelInitialTab =
  | 'overview'
  | 'new-appointment'
  | 'agenda'
  | 'requests'
  | 'patients'
  | 'finance'
  | 'availability'
  | 'settings';

const PANEL_SSR_TITLES: Record<PanelInitialTab, string> = {
  overview: 'Meu Dia · VernaPsi',
  'new-appointment': 'Nova consulta · VernaPsi',
  agenda: 'Agenda · VernaPsi',
  requests: 'Pedidos · VernaPsi',
  patients: 'Pacientes · VernaPsi',
  finance: 'Financeiro · VernaPsi',
  availability: 'Horários e Bloqueios · VernaPsi',
  settings: 'Configurações · VernaPsi',
};

const PANEL_MOBILE_TITLES: Record<PanelInitialTab, string> = {
  overview: 'Meu Dia',
  'new-appointment': 'Nova consulta',
  agenda: 'Agenda',
  requests: 'Pedidos',
  patients: 'Pacientes',
  finance: 'Financeiro',
  availability: 'Horários',
  settings: 'Configurações',
};

function serializeSafeSsrBootstrapJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderPanelPage(options?: {
  initialTab?: PanelInitialTab;
  initialView?: 'login' | 'app';
  site?: PublicSiteConfig;
  bootstrapProfile?: Record<string, unknown>;
  ssrShell?: PanelSsrShellData;
  isAdmin?: boolean;
}): string {
  const activeTab: PanelInitialTab = options?.initialTab ?? 'overview';
  const initialView = options?.initialView;
  const ssrShell = options?.ssrShell;
  const pendingRequestsCount = Math.max(0, ssrShell?.pendingRequestsCount ?? 0);
  const ssrDisplayName = ssrShell?.displayName || 'Meu Dia';
  const ssrTopSub = ssrShell?.topSub || '';
  const ssrAvatarUrl = ssrShell?.avatarUrl ?? null;
  const ssrInitials = ssrShell?.initials || 'VP';
  const hasSsrProfile = Boolean(ssrShell || options?.bootstrapProfile);
  const ssrGcalConnected = ssrShell?.googleCalendarConnected === true;
  const ssrPublicBookingUrl = ssrShell?.publicBookingUrl || '';
  const ssrGreeting = ssrShell?.greeting || 'Olá!';
  const ssrTodayDateLabel = ssrShell?.todayDateLabel || '';
  const ssrCurrentMonthLabel = ssrShell?.currentMonthLabel || '';
  const adminShortcutMarkup =
    initialView === 'app' && options?.isAdmin === true
      ? `\n        <a class="nav-ext-link" href="/admin">\n          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>\n          <span class="nav-label">Administração</span>\n        </a>`
      : '';
  const ssrBootstrapTag =
    initialView === 'app' && options?.bootstrapProfile
      ? `\n  <script id="vm-ssr-bootstrap" type="application/json">${serializeSafeSsrBootstrapJson({
          profile: options.bootstrapProfile,
        })}</script>`
      : '';
  const panelBootTag = `\n  <script type="application/json" id="vernapsi-boot">${serializeSafeSsrBootstrapJson({
    initialTab: activeTab,
    initialView: initialView ?? 'app',
    isAdmin: options?.isAdmin === true,
    ...(ssrShell
      ? {
          ssrShell: {
            greeting: ssrShell.greeting,
            todayDateLabel: ssrShell.todayDateLabel,
            todayDateIso: ssrShell.todayDateIso,
            currentMonthIso: ssrShell.currentMonthIso,
            currentMonthLabel: ssrShell.currentMonthLabel,
            pendingRequestsCount: pendingRequestsCount,
            publicBookingUrl: ssrShell.publicBookingUrl,
            initialTodayInsight: ssrShell.initialTodayInsight ?? null,
          },
        }
      : {}),
  })}</script>`;
  const initialTitle =
    initialView === 'login' ? 'Entrar · VernaPsi' : PANEL_SSR_TITLES[activeTab];
  const initialMobileTitle = PANEL_MOBILE_TITLES[activeTab];
  const mbnMoreTabs: PanelInitialTab[] = ['new-appointment', 'requests', 'availability', 'settings'];
  const mbnCls = (tab: PanelInitialTab): string =>
    activeTab === tab ? 'mbn-item active' : 'mbn-item';
  const mbnMoreCls = mbnMoreTabs.includes(activeTab) ? 'mbn-item active' : 'mbn-item';
  const loginMetaTags =
    initialView === 'login'
      ? renderSocialMetaTags({
          title: 'Entrar · VernaPsi',
          description:
            'Acesse o painel profissional da VernaPsi para gerenciar sua agenda, pacientes, prontuário e financeiro.',
          path: '/login',
          site: options?.site,
        })
      : '';
  const navCls = (tab: PanelInitialTab): string =>
    activeTab === tab ? 'nav-item active' : 'nav-item';
  const secCls = (tab: PanelInitialTab, base?: string): string => {
    const cls = [base, activeTab === tab ? '' : 'hidden'].filter(Boolean).join(' ');
    return cls ? ` class="${cls}"` : '';
  };

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${initialTitle}</title>${loginMetaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <link rel="stylesheet" href="/panel-base.css?v=13" />
  <link rel="stylesheet" href="/panel-motion.css?v=18" />
  <link rel="stylesheet" href="/panel-editor.css?v=1" />
  <script>
    (function () {
      var docEl = document.documentElement;
      if (!docEl || !docEl.classList) return;
      docEl.classList.add('vm-booting');
      var SIDEBAR_MINI_STORAGE_KEY = 'vernapsi_sidebar_mini_v1';
      var PRIVACY_MODE_STORAGE_KEY = 'agenda_psico_privacy_mode_v1';
      var AGENDA_SIDEBAR_STORAGE_KEY = 'vernapsi_agenda_sidebar_open_v1';
      try {
        if (window.localStorage.getItem(SIDEBAR_MINI_STORAGE_KEY) === '1') {
          docEl.classList.add('vm-sidebar-mini');
        }
        if (window.localStorage.getItem(PRIVACY_MODE_STORAGE_KEY) === '1') {
          docEl.classList.add('vm-privacy-mode', 'privacy-mode');
        }
        if (window.localStorage.getItem(AGENDA_SIDEBAR_STORAGE_KEY) === '0') {
          docEl.classList.add('vm-agenda-side-collapsed');
        }
      } catch (_err) {
        // ignore storage errors
      }
      function finishBoot() {
        docEl.classList.remove('vm-booting');
      }
      function scheduleFinishBoot() {
        if (typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(finishBoot);
          });
        } else {
          setTimeout(finishBoot, 0);
        }
      }
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleFinishBoot, { once: true });
      } else {
        scheduleFinishBoot();
      }
    })();
  </script>
</head>
<body>
  <section id="login-view" class="login-wrap${initialView === 'login' ? '' : ' hidden'}">
    <main class="login-card">
      <img class="login-logo" src="/vernapsilogo2.png?v=2" width="184" height="104" decoding="async" alt="VernaPsi" />
      <h1>Acesse seu consultório</h1>
      <p class="login-subtitle">Agenda, prontuários e financeiro em um só lugar.</p>
      <div id="login-error" class="alert alert-error"></div>
      <a id="google-login-btn" class="google-btn" href="/auth/google">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
        </svg>
        Continuar com Google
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

  <div id="app-view" class="shell${initialView === 'app' ? '' : ' hidden'}">
    <div id="sidebar-backdrop" class="sidebar-backdrop hidden"></div>
    <aside id="sidebar" class="sidebar">
      <div class="brand">
        <a id="brand-home-btn" class="brand-home-btn brand-title" href="/painel" aria-label="VernaPsi — Ir para Meu Dia">
          <img class="brand-icon-mini" src="/vernapsiicon.png?v=2" width="32" height="32" decoding="async" alt="" aria-hidden="true" />
          <span class="brand-wordmark">VernaPsi</span>
        </a>
        <button id="sidebar-collapse-btn" class="sidebar-collapse-btn" type="button" aria-label="Recolher menu lateral" aria-pressed="false" title="Recolher menu lateral">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <button id="sidebar-close-btn" class="sidebar-close" type="button" aria-label="Fechar menu">&times;</button>
      </div>
      <nav class="nav-list" aria-label="Menu principal">
        <a class="${navCls('overview')}" data-tab="overview" href="/painel">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
          <span class="nav-label">Meu Dia</span>
        </a>
        <a class="${navCls('new-appointment')}" data-tab="new-appointment" href="/painel/nova-consulta">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
          <span class="nav-label">Nova consulta</span>
        </a>
        <a class="${navCls('agenda')}" data-tab="agenda" href="/painel/agenda">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span class="nav-label">Agenda</span>
        </a>
        <a class="${navCls('requests')}" data-tab="requests" href="/painel/pedidos" data-vm-tooltip="Pedidos de agendamento" title="Pedidos de agendamento">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
          <span class="nav-label">Pedidos</span>
          <span id="nav-requests-badge" class="nav-badge${pendingRequestsCount > 0 ? '' : ' hidden'}" data-last-count="${pendingRequestsCount}">${pendingRequestsCount}</span>
        </a>
        <a class="${navCls('patients')}" data-tab="patients" href="/painel/pacientes">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span class="nav-label">Pacientes</span>
        </a>
        <a class="${navCls('finance')}" data-tab="finance" href="/painel/financeiro">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>
          <span class="nav-label">Financeiro</span>
        </a>
        <a class="${navCls('availability')}" data-tab="availability" href="/painel/horarios">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
          <span class="nav-label">Horários e Bloqueios</span>
        </a>
        <a class="${navCls('settings')}" data-tab="settings" href="/painel/configuracoes">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          <span class="nav-label">Configurações</span>
        </a>${adminShortcutMarkup}
      </nav>
      <div class="sidebar-mobile-controls">
        <span id="mobile-gcal-badge" class="badge${hasSsrProfile && !ssrGcalConnected ? ' badge-warn' : ''}">${hasSsrProfile ? (ssrGcalConnected ? 'Google Calendar: Conectado' : 'Google Calendar: Desconectado') : 'Google Calendar'}</span>
        <div class="sidebar-mobile-controls-actions">
          <button id="mobile-privacy-toggle-btn" class="btn btn-secondary btn-sm" type="button">Privacidade</button>
          <a id="mobile-gcal-reconnect-btn" class="btn btn-secondary btn-sm${hasSsrProfile && ssrGcalConnected ? ' hidden' : ''}" href="/auth/google">Reconectar</a>
        </div>
        <button id="mobile-logout-btn" class="btn btn-secondary btn-sm" style="width:100%;" type="button">Sair</button>
      </div>
      <div class="sidebar-footer">
        <strong>Link público do paciente</strong>
        <a id="public-link" href="${ssrPublicBookingUrl ? escapeHtml(ssrPublicBookingUrl) : '#'}" title="${escapeHtml(ssrPublicBookingUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(formatPublicUrlDisplay(ssrPublicBookingUrl))}</a>
        <button id="copy-link-btn" class="btn btn-secondary btn-sm" style="width:100%;" type="button">Copiar link</button>
      </div>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <div class="topbar-left">
          <button id="menu-toggle-btn" class="menu-toggle" type="button" aria-label="Abrir menu">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
          </button>
          <img class="topbar-mobile-icon" src="/vernapsiicon.png?v=2" width="28" height="28" decoding="async" alt="VernaPsi" />
          <span id="mobile-screen-title" class="mobile-screen-title">${initialMobileTitle}</span>
          <img id="top-avatar" src="${ssrAvatarUrl ? escapeHtml(ssrAvatarUrl) : '/vernapsiicon.png?v=2'}" class="avatar${ssrAvatarUrl ? '' : hasSsrProfile ? ' hidden' : ' avatar-brand-icon'}" width="44" height="44" decoding="async" alt="${escapeHtml(ssrAvatarUrl ? `Foto de ${ssrDisplayName}` : 'Foto do profissional')}" referrerpolicy="no-referrer" />
          <span id="top-avatar-initials" class="avatar-initials${!ssrAvatarUrl && hasSsrProfile ? '' : ' hidden'}" aria-hidden="true">${escapeHtml(ssrInitials)}</span>
          <div>
            <h1 id="top-name" class="prof-name">${escapeHtml(ssrDisplayName)}</h1>
            <p id="top-sub" class="prof-sub">${escapeHtml(ssrTopSub)}</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button id="privacy-toggle-btn" class="btn btn-secondary btn-sm privacy-toggle-btn topbar-secondary" type="button" aria-pressed="false" aria-label="Ativar modo privacidade" title="Modo privacidade">
            <svg id="privacy-icon-open" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg id="privacy-icon-closed" class="hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
            <span id="privacy-toggle-label">Privacidade</span>
          </button>
          <span id="gcal-badge" class="badge${hasSsrProfile && !ssrGcalConnected ? ' badge-warn' : ''} topbar-secondary">${hasSsrProfile ? (ssrGcalConnected ? 'Google Calendar: Conectado' : 'Google Calendar: Desconectado') : 'Google Calendar'}</span>
          <a id="topbar-gcal-reconnect-btn" class="btn btn-secondary btn-sm topbar-secondary${hasSsrProfile && ssrGcalConnected ? ' hidden' : ''}" href="/auth/google">Reconectar</a>
          <button id="new-appt-open-btn" class="btn btn-primary btn-sm${activeTab === 'new-appointment' ? ' hidden' : ''}" type="button">+ Nova consulta</button>
          <button id="mobile-quick-add-btn" class="mobile-quick-add-btn${activeTab === 'new-appointment' ? ' hidden' : ''}" type="button" aria-label="Nova consulta" title="Nova consulta">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
          <button id="logout-btn" class="btn btn-secondary btn-sm topbar-secondary" type="button">Sair</button>
        </div>
      </header>

      <div id="global-alert" class="alert"></div>
      <div id="waiting-list-banner" class="waiting-list-banner vm-banner hidden" role="region" aria-label="Sugestões da lista de espera"></div>

      <!-- TAB: PAINEL UNIFICADO (VISÃO GERAL + FOCO CLÍNICO) -->
      <section id="tab-overview"${secCls('overview')}>
        <div class="summary-hero">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 id="ovw-greeting">${escapeHtml(ssrGreeting)}</h2>
              <span id="myday-pending-evo-badge" class="badge badge-warn hidden">0 evoluções pendentes</span>
            </div>
            <p id="ovw-date-label">${escapeHtml(ssrTodayDateLabel)}</p>
          </div>
          <div class="ovw-hero-actions">
            <button id="ovw-focus-toggle-btn" class="btn btn-secondary btn-sm ovw-action-chip" type="button" aria-pressed="false">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>
              <span>Modo Foco</span>
            </button>
            <button id="ovw-refresh-btn" class="btn btn-secondary btn-sm ovw-action-chip" type="button">
              <svg class="vm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        <div id="ovw-kpi-strip" class="metrics-grid metrics-grid-compact">
          <div class="metric-card">
            <div class="metric-label">Sessões hoje</div>
            <div id="ovw-today-count" class="metric-value">0</div>
            <div class="metric-sub">Confirmadas e realizadas</div>
          </div>
          <div id="ovw-pending-card" class="metric-card${pendingRequestsCount > 0 ? ' metric-card-alert' : ''}">
            <div class="metric-label">Pedidos pendentes</div>
            <div id="ovw-pending-count" class="metric-value">${pendingRequestsCount}</div>
            <div id="ovw-pending-sub" class="metric-sub">${pendingRequestsCount > 0 ? (pendingRequestsCount === 1 ? '1 pedido aguardando resposta' : `${pendingRequestsCount} pedidos aguardando resposta`) : 'Tudo em dia'}</div>
            <div id="ovw-pending-action-wrap" class="metric-card-action${pendingRequestsCount > 0 ? '' : ' hidden'}">
              <button id="ovw-pending-action-btn" class="btn btn-secondary btn-sm${pendingRequestsCount > 0 ? '' : ' hidden'}" type="button">Aprovar pedidos</button>
            </div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Recebido no mês</div>
            <div id="ovw-month-received" class="metric-value privacy-blur">R$ 0,00</div>
            <div class="metric-sub">Sessões pagas neste mês</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">A receber</div>
            <div id="ovw-month-pending" class="metric-value privacy-blur">R$ 0,00</div>
            <div id="ovw-month-overdue" class="metric-sub">Em atraso: <span class="privacy-blur">R$ 0,00</span></div>
          </div>
        </div>

        ${renderAiBriefCardMarkup({
          id: 'ovw-ai-brief',
          scope: 'today',
          title: 'Resumo do dia',
          emptyHeadline: 'Resumo operacional do seu dia pronto para leitura.',
          initialInsight: ssrShell?.initialTodayInsight ?? null,
        })}

        <div class="ovw-unified-grid">
          <div id="ovw-primary-col" class="ovw-col-stack">
            <div id="ovw-day-card" class="myday-focus-card">
              <div class="section-header" style="margin-bottom:14px;">
                <h2 class="section-title">Fila do dia</h2>
                <span id="ovw-queue-count" class="badge">0 atendimentos</span>
              </div>

              <div id="myday-focus-skeleton" class="hidden" aria-busy="true" aria-label="Carregando fila e sessão em foco">
                <div class="skeleton-cell-bar skeleton-shimmer w-sm" style="margin-bottom:8px;"></div>
                <div class="skeleton-cell-bar skeleton-shimmer w-lg" style="height:20px;margin-bottom:8px;"></div>
                <div class="skeleton-cell-bar skeleton-shimmer w-md" style="margin-bottom:18px;"></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
                  <div class="skeleton-pill is-wide skeleton-shimmer" style="height:34px;"></div>
                  <div class="skeleton-pill skeleton-shimmer" style="height:34px;"></div>
                  <div class="skeleton-pill is-wide skeleton-shimmer" style="height:34px;"></div>
                </div>
                <div class="skeleton-line is-tall" style="height:178px;"></div>
              </div>

              <div id="myday-focus-empty" class="empty-state hidden" style="padding:28px 14px;">
                <div class="empty-state-title">Nenhum atendimento programado para hoje</div>
                <div class="empty-state-sub">Quando houver sessões confirmadas hoje, a fila do dia e o foco clínico aparecerão aqui.</div>
                <button id="ovw-focus-empty-new-btn" class="btn btn-secondary btn-sm" type="button" style="margin-top:12px;">+ Nova consulta</button>
              </div>

              <div id="myday-active-wrap" class="hidden">
                <div id="myday-queue-list" class="myday-queue-strip"></div>

                <div id="myday-focus-body">
                  <div class="myday-focus-head">
                    <div>
                      <div id="ovw-focus-eyebrow" class="ovw-focus-eyebrow">Sessão em foco</div>
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <h3 id="myday-patient-name" class="section-title privacy-blur" style="margin:0;">Paciente</h3>
                        <span id="myday-pkg-badge" class="pkg-progress hidden"></span>
                      </div>
                      <div id="myday-session-meta" class="item-meta" style="margin-top:4px;"></div>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                      <span id="myday-status-pill" class="status-pill">Confirmada</span>
                      <span id="myday-fin-status" class="badge">Pendente</span>
                    </div>
                  </div>

                  <div class="ad-actions-row" style="margin-bottom:14px;">
                    <a id="myday-meet-btn" class="btn btn-primary btn-sm hidden" href="#" target="_blank" rel="noopener noreferrer">Abrir Google Meet</a>
                    <a id="myday-wa-btn" class="btn btn-secondary btn-sm hidden" href="#" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    <button id="myday-done-btn" class="btn btn-secondary btn-sm" type="button">Marcar realizada</button>
                    <button id="myday-noshow-btn" class="btn btn-secondary btn-sm" type="button">Registrar falta</button>
                    <button id="myday-open-record-btn" class="btn btn-secondary btn-sm" type="button">Abrir prontuário</button>
                  </div>

                  <div id="myday-last-evo-box" class="myday-last-evo hidden">
                    <div id="myday-last-evo-title" class="myday-last-evo-title">Resumo da última evolução</div>
                    <div id="myday-last-evo-body" class="myday-last-evo-body privacy-blur"></div>
                  </div>

                  <div class="form-block" style="margin-bottom:0;padding:14px;">
                    <div class="section-header" style="margin-bottom:10px;">
                      <h4 style="margin:0;font-size:0.92rem;color:var(--primary);">Anotação rápida pós-sessão</h4>
                      <select id="myday-evo-template" style="width:auto;min-width:190px;max-width:100%;font-size:0.84rem;" aria-label="Aplicar modelo de evolução">
                        <option value="">Aplicar modelo...</option>
                      </select>
                    </div>
                    <div id="myday-evo-msg" class="alert"></div>
                    <div class="field" style="margin-bottom:8px;">
                      <label for="myday-evo-title">Tema ou título (opcional)</label>
                      <input id="myday-evo-title" type="text" maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Sessão de acompanhamento" />
                    </div>
                    <div class="field" style="margin-bottom:10px;">
                      <label for="myday-evo-content">Registro da sessão *</label>
                      <textarea id="myday-evo-content" class="privacy-blur" rows="5" maxlength="10000" lang="pt-BR" spellcheck="true" placeholder="Anote os pontos principais da sessão..."></textarea>
                    </div>
                    <div style="display:flex;justify-content:flex-end;">
                      <button id="myday-evo-save-btn" class="btn btn-primary btn-sm" type="button">Salvar evolução</button>
                    </div>
                  </div>
                </div>
              </div>

              <div id="myday-tasks-wrap" class="hidden" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
                <div class="item-meta" style="font-weight:700;margin-bottom:8px;">Tarefas de hoje</div>
                <div id="myday-tasks-list" class="list"></div>
              </div>
            </div>
          </div>

          <div id="ovw-secondary-col" class="ovw-col-stack">
            <div class="panel-card">
              <div class="section-header">
                <h2 class="section-title">Aguardando aprovação</h2>
                <button id="ovw-see-all-requests-btn" class="btn btn-secondary btn-sm" type="button">Ver todos</button>
              </div>
              <div id="ovw-pending-list" class="list"></div>
            </div>

            <div id="ovw-birthdays-card" class="panel-card">
              <div class="section-header" style="margin-bottom:10px;">
                <div>
                  <h2 class="section-title">Aniversariantes do mês</h2>
                  <p class="item-meta" style="margin:2px 0 0;">Pacientes ativos com aniversário neste mês</p>
                </div>
                <span id="ovw-birthdays-badge" class="badge hidden">0</span>
              </div>
              <div id="ovw-birthdays-list" class="list"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB: NOVA CONSULTA (TELA DEDICADA) -->
      <section id="tab-new-appointment"${secCls('new-appointment')}>
        <div class="new-appt-grid">
          <form id="nc-form">
            <div class="form-block">
              <div class="section-header" style="margin-bottom:10px;">
                <h3 class="form-block-title" style="margin:0;">1. Paciente</h3>
                <button id="nc-toggle-new-patient" class="btn btn-secondary btn-sm" type="button">+ Novo paciente</button>
              </div>
              <div id="nc-existing-box" class="field">
                <label for="nc-patient-search">Buscar paciente cadastrado *</label>
                <div class="nc-search-wrap">
                  <svg class="vm-combobox-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  <input id="nc-patient-search" class="privacy-blur" type="text" spellcheck="false" placeholder="Digite nome, telefone ou CPF..." autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="nc-autocomplete" />
                  <button id="nc-patient-clear-btn" class="vm-combobox-clear hidden" type="button" aria-label="Limpar busca de paciente">&times;</button>
                </div>
                <div id="nc-autocomplete" class="autocomplete-box hidden" role="listbox"></div>
                <div id="nc-selected-patient" class="item-meta" style="margin-top:6px;"></div>
              </div>
              <div id="nc-new-box" class="hidden">
                <div class="grid-2">
                  <div class="field">
                    <label for="nc-new-name">Nome completo *</label>
                    <input id="nc-new-name" type="text" minlength="2" maxlength="120" placeholder="Nome do paciente" />
                  </div>
                  <div class="field">
                    <label for="nc-new-phone">WhatsApp *</label>
                    <input id="nc-new-phone" type="tel" inputmode="numeric" spellcheck="false" placeholder="(11) 99999-8888" />
                  </div>
                </div>
                <div class="field" style="margin-top:10px;">
                  <label for="nc-new-email">E-mail (opcional)</label>
                  <input id="nc-new-email" type="email" spellcheck="false" placeholder="paciente@exemplo.com" />
                </div>
              </div>
            </div>

            <div class="form-block">
              <h3 class="form-block-title">2. Quando</h3>
              <div class="grid-2">
                <div class="field">
                  <label for="nc-date">Data *</label>
                  <div class="date-field-wrap">
                    <input id="nc-date" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" required autocomplete="off" />
                    <button class="date-cal-btn" type="button" data-date-btn="nc-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                  </div>
                </div>
                <div class="nc-time-pair">
                  <div class="field">
                    <label for="nc-start">Início *</label>
                    <div class="time-control">
                      <input id="nc-start" type="text" class="time-input" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="09:00" autocomplete="off" required />
                      <select id="nc-start-ampm" class="time-ampm-select hidden" aria-label="Período do horário inicial">
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                      </select>
                    </div>
                  </div>
                  <div class="field">
                    <label for="nc-end">Término *</label>
                    <div class="time-control">
                      <input id="nc-end" type="text" class="time-input" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="09:50" autocomplete="off" required />
                      <select id="nc-end-ampm" class="time-ampm-select hidden" aria-label="Período do horário final">
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
              <div style="margin-top:10px;">
                <span class="item-meta">Duração rápida:</span>
                <div class="dur-pills">
                  <button class="dur-btn" type="button" data-dur="30">30 min</button>
                  <button class="dur-btn active" type="button" data-dur="50">50 min</button>
                  <button class="dur-btn" type="button" data-dur="60">60 min</button>
                  <button class="dur-btn" type="button" data-dur="90">90 min</button>
                </div>
              </div>
              <div style="margin-top:12px;">
                <span class="item-meta">Horários livres neste dia:</span>
                <div id="nc-free-slots" class="free-chips"></div>
              </div>
              <div class="nc-recurrence-box">
                <div class="grid-2">
                  <div class="field">
                    <label for="nc-recurrence-freq">Repetição</label>
                    <select id="nc-recurrence-freq">
                      <option value="">Sessão única</option>
                      <option value="WEEKLY">Semanal — a cada 7 dias</option>
                      <option value="BIWEEKLY">Quinzenal — a cada 14 dias</option>
                    </select>
                  </div>
                  <div id="nc-recurrence-options" class="hidden">
                    <div class="field">
                      <label for="nc-recurrence-count">Quantidade de sessões</label>
                      <input id="nc-recurrence-count" type="number" min="2" max="52" value="4" />
                    </div>
                  </div>
                </div>
                <label id="nc-skip-holidays-row" class="check-row hidden" style="margin-top:10px;">
                  <input id="nc-skip-blocked-holidays" type="checkbox" checked />
                  <span>Pular feriados bloqueados</span>
                </label>
              </div>
            </div>

            <div class="form-block">
              <h3 class="form-block-title">3. Atendimento e Valor</h3>
              <div class="grid-2">
                <div class="field">
                  <label for="nc-modality">Modalidade *</label>
                  <select id="nc-modality">
                    <option value="ONLINE">Online</option>
                    <option value="IN_PERSON">Presencial</option>
                  </select>
                </div>
                <div class="field">
                  <label for="nc-price">Valor da sessão</label>
                  <input id="nc-price" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                  <div id="nc-price-hint" class="price-hint"></div>
                </div>
              </div>
              <div class="field" style="margin-top:10px;">
                <label for="nc-notes">Observações da sessão</label>
                <textarea id="nc-notes" rows="3" maxlength="1000" lang="pt-BR" spellcheck="true" placeholder="Ex.: Primeira entrevista ou lembrete logístico. Evite dados clínicos sensíveis."></textarea>
              </div>
            </div>
          </form>

          <aside class="summary-sticky-card">
            <h2 class="section-title" style="margin-bottom:10px;">Resumo da consulta</h2>
            <div id="nc-conflict-badge" class="badge" style="margin-bottom:12px;">Horário livre</div>
            <div class="sum-row"><span>Data</span><strong id="nc-sum-date">—</strong></div>
            <div class="sum-row"><span>Horário</span><strong id="nc-sum-time">—</strong></div>
            <div class="sum-row"><span>Paciente</span><strong id="nc-sum-patient">—</strong></div>
            <div class="sum-row"><span>Modalidade</span><strong id="nc-sum-modality">Online</strong></div>
            <div id="nc-sum-recurrence-row" class="sum-row hidden"><span>Repetição</span><strong id="nc-sum-recurrence">Sessão única</strong></div>
            <div class="sum-row" style="border-bottom:none;"><span>Valor</span><strong id="nc-sum-price">Não informado</strong></div>
            <div id="nc-error" class="alert alert-error" style="margin-top:12px;"></div>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
              <button id="nc-submit-btn" class="btn btn-primary" type="submit" form="nc-form">Agendar consulta</button>
              <button id="nc-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
            </div>
          </aside>
        </div>
      </section>

      <!-- TAB: AGENDA -->
      <section id="tab-agenda"${secCls('agenda', 'panel-card')}>
        <div class="section-header" style="margin-bottom:8px;">
          <h2 class="section-title">Agenda</h2>
        </div>

        <div class="agenda-top-bar">
          <div id="agenda-cal-nav" class="week-nav">
            <button id="agenda-side-toggle-btn" class="btn btn-secondary btn-sm agenda-side-toggle-btn" type="button" aria-pressed="true" title="Mostrar ou recolher painel lateral">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
              <span>Painel</span>
            </button>
            <div style="display:flex;gap:6px;align-items:center;">
              <button id="cal-today-btn" class="btn btn-secondary btn-sm" type="button">Hoje</button>
              <button id="cal-prev-btn" class="btn btn-secondary btn-sm" type="button" aria-label="Período anterior">&lsaquo;</button>
              <button id="cal-next-btn" class="btn btn-secondary btn-sm" type="button" aria-label="Próximo período">&rsaquo;</button>
            </div>
            <strong id="cal-range-label" style="font-size:0.96rem;font-variant-numeric:tabular-nums;"></strong>
          </div>

          <div class="agenda-header-controls">
            <div class="type-filter-toggle" role="group" aria-label="Filtro por tipo">
              <button id="agenda-type-all" class="active" type="button">Todos</button>
              <button id="agenda-type-sessions" type="button">Sessões</button>
              <button id="agenda-type-tasks" type="button">Tarefas</button>
            </div>

            <div class="view-toggle" role="group" aria-label="Visão da agenda">
              <button id="view-year-btn" type="button">Ano</button>
              <button id="view-month-btn" class="active" type="button">Mês</button>
              <button id="view-week-btn" type="button">Semana</button>
              <button id="view-day-btn" type="button">Dia</button>
              <button id="view-list-btn" type="button">Lista</button>
            </div>

            <button id="agenda-mobile-more-btn" class="btn btn-secondary btn-sm agenda-mobile-more-btn" type="button" aria-expanded="false">
              <span>Ações</span>
              <span id="agenda-mobile-more-badge" class="badge hidden">0</span>
            </button>

            <div class="agenda-filters-wrap">
              <button id="agenda-filters-btn" class="btn btn-secondary btn-sm" type="button" aria-expanded="false" aria-controls="agenda-filters-popover">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
                <span>Filtros</span>
                <span id="agenda-filters-badge" class="badge hidden">0</span>
              </button>
              <div id="agenda-filters-popover" class="agenda-filters-popover hidden" role="dialog" aria-label="Filtros da agenda">
                <div class="field">
                  <label for="af-patient">Paciente</label>
                  <select id="af-patient" class="privacy-blur">
                    <option value="">Todos os pacientes</option>
                  </select>
                </div>
                <div class="field">
                  <label for="af-modality">Modalidade</label>
                  <select id="af-modality">
                    <option value="">Todas</option>
                    <option value="ONLINE">Online</option>
                    <option value="IN_PERSON">Presencial</option>
                  </select>
                </div>
                <label class="check-row">
                  <input id="af-pay-pending" type="checkbox" />
                  <span>Pagamento pendente</span>
                </label>
                <label class="check-row">
                  <input id="af-no-evolution" type="checkbox" />
                  <span>Sem evolução registrada</span>
                </label>
                <label class="check-row">
                  <input id="af-show-24h" type="checkbox" />
                  <span>Mostrar grade 24h</span>
                </label>
                <div style="display:flex;gap:8px;justify-content:flex-end;">
                  <button id="af-clear-btn" class="btn btn-secondary btn-sm" type="button">Limpar</button>
                  <button id="af-apply-btn" class="btn btn-primary btn-sm" type="button">Aplicar</button>
                </div>
              </div>
            </div>

            <div class="new-menu-wrap">
              <button id="agenda-new-btn" class="btn btn-secondary btn-sm" type="button" aria-expanded="false" aria-controls="agenda-new-menu">
                <span>+ Novo</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div id="agenda-new-menu" class="agenda-new-menu hidden" role="menu">
                <button id="agenda-new-session-btn" type="button" role="menuitem">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  <span>Nova Sessão</span>
                </button>
                <button id="agenda-new-task-btn" type="button" role="menuitem">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                  <span>Nova Tarefa / Compromisso</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="agenda-subbar">
          <div class="agenda-subbar-group">
            <button id="agenda-requests-btn" class="subbar-chip btn-warn" type="button">
              <span>Pedidos de agendamento</span>
              <span id="agenda-requests-badge" class="badge badge-danger${pendingRequestsCount > 0 ? '' : ' hidden'}">${pendingRequestsCount}</span>
            </button>
            <button id="agenda-waitlist-btn" class="subbar-chip" type="button">
              <span>Lista de espera</span>
              <span id="agenda-waitlist-badge" class="badge">0</span>
            </button>
            <div class="agenda-day-opts-wrap hidden">
              <button id="agenda-day-opts-btn" class="btn btn-secondary btn-sm agenda-day-opts-btn" type="button" aria-expanded="false" aria-controls="agenda-day-opts-popover" aria-label="Opções de dias e escala" title="Quantidade de dias e escala de horário">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>
                <span id="agenda-day-opts-label">1 dia · 30 min</span>
              </button>
              <div id="agenda-day-opts-popover" class="agenda-day-opts-popover hidden" role="dialog" aria-label="Opções de dias e escala">
                <div>
                  <div class="day-opts-section-label">Quantidade de dias</div>
                  <div id="agenda-day-count-grid" class="day-opts-grid">
                    <button type="button" data-day-count="1">1 dia</button>
                    <button type="button" data-day-count="2">2 dias</button>
                    <button type="button" data-day-count="3">3 dias</button>
                    <button type="button" data-day-count="4">4 dias</button>
                    <button type="button" data-day-count="5">5 dias</button>
                    <button type="button" data-day-count="6">6 dias</button>
                    <button type="button" data-day-count="7">7 dias</button>
                    <button type="button" class="is-workweek-btn" data-day-mode="workweek">Semana útil (Seg–Sex)</button>
                  </div>
                </div>
                <div>
                  <div class="day-opts-section-label">Escala de horário</div>
                  <div id="agenda-time-scale-row" class="scale-opts-row">
                    <button type="button" data-time-scale="15">15 min</button>
                    <button type="button" data-time-scale="30">30 min</button>
                    <button type="button" data-time-scale="60">60 min</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="agenda-subbar-group">
            <button id="agenda-copy-free-btn" class="btn btn-secondary btn-sm" type="button" title="Copiar horários livres para enviar ao paciente">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              <span>Copiar livres</span>
            </button>
            <button id="agenda-block-range-btn" class="btn btn-secondary btn-sm" type="button">Bloquear período</button>
            <button id="refresh-appts-btn" class="btn btn-secondary btn-sm" type="button">
              <svg class="vm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        <div id="agenda-gcal-missing-banner" class="gcal-missing-banner vm-banner hidden" role="status">
          <div class="gcal-missing-text">
            <strong>Agenda do Google Calendar removida ou inacessível</strong>
            <span>A agenda vinculada foi excluída no Google Calendar. A sincronização está pausada, mas seus agendamentos no VernaPsi continuam salvos normalmente.</span>
          </div>
          <div class="gcal-missing-actions">
            <button id="agenda-gcal-recover-create-btn" class="btn btn-primary btn-sm" type="button">Criar nova agenda dedicada</button>
            <button id="agenda-gcal-recover-pick-btn" class="btn btn-secondary btn-sm" type="button">Escolher outra agenda da lista</button>
          </div>
        </div>

        <div id="agenda-conflicts-banner" class="agenda-conflicts-banner vm-banner hidden" role="status"></div>

        <div id="agenda-layout" class="agenda-layout">
          <aside id="agenda-side-panel" class="agenda-side-panel" aria-label="Painel auxiliar da agenda">
            <div class="agenda-side-inner">
            <div class="agenda-side-section agenda-mini-section">
              <div class="agenda-mini-head">
                <span id="agenda-mini-month-label" class="agenda-mini-month-label"></span>
                <div class="agenda-mini-nav">
                  <button id="agenda-mini-prev" type="button" aria-label="Mês anterior no mini-calendário">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
                  </button>
                  <button id="agenda-mini-next" type="button" aria-label="Próximo mês no mini-calendário">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                  </button>
                </div>
              </div>
              <div class="agenda-mini-weekdays" aria-hidden="true">
                <span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span>
              </div>
              <div id="agenda-mini-grid" class="agenda-mini-grid"></div>
            </div>

            <div class="agenda-side-section">
              <h3 class="agenda-side-title">Camadas da agenda</h3>
              <label class="agenda-layer-item"><input id="layer-sessions" type="checkbox" checked /> <span>Consultas</span></label>
              <label class="agenda-layer-item"><input id="layer-pending" type="checkbox" checked /> <span>Pedidos pendentes</span></label>
              <label class="agenda-layer-item"><input id="layer-tasks" type="checkbox" checked /> <span>Tarefas</span></label>
              <label class="agenda-layer-item"><input id="layer-blocks" type="checkbox" checked /> <span>Bloqueios e feriados</span></label>
              <label class="agenda-layer-item"><input id="layer-gcal" type="checkbox" checked /> <span>Eventos do Google Calendar</span></label>
            </div>

            <div class="agenda-side-section">
              <h3 class="agenda-side-title">Resumo do dia</h3>
              <div class="agenda-day-summary-box">
                <div id="agenda-side-summary-date" class="agenda-side-summary-date">Hoje</div>
                <div class="agenda-side-summary-stats">
                  <div class="agenda-side-stat">
                    <strong id="agenda-side-summary-sessions">0</strong>
                    <span>sessões</span>
                  </div>
                  <div class="agenda-side-stat">
                    <strong id="agenda-side-summary-free">0</strong>
                    <span>horários livres</span>
                  </div>
                </div>
              </div>
            </div>
            </div>
          </aside>

          <div class="agenda-main-col">
            <div id="agenda-year-pane" class="hidden">
          <div class="year-legend" aria-label="Legenda da visão anual">
            <span class="legend-item"><span class="year-mini-dot dot-appt" style="width:7px;height:7px;" aria-hidden="true"></span><span>Sessões</span></span>
            <span class="legend-item"><span class="year-mini-dot dot-task" style="width:7px;height:7px;" aria-hidden="true"></span><span>Tarefas</span></span>
            <span class="legend-item"><span class="legend-swatch is-day-blocked" aria-hidden="true"></span><span>Dia/horário bloqueado</span></span>
            <span class="legend-item"><span class="legend-swatch is-blocked" aria-hidden="true"></span><span>Feriado</span></span>
          </div>
          <div id="year-grid" class="year-grid"></div>
        </div>

        <div id="agenda-month-pane">
          <div class="agenda-holiday-legend" aria-label="Legenda de feriados e bloqueios">
            <span class="legend-item"><span class="legend-swatch is-blocked" aria-hidden="true"></span><span>Feriado bloqueado</span></span>
            <span class="legend-item"><span class="legend-swatch is-open" aria-hidden="true"></span><span>Feriado aberto para atendimento</span></span>
            <span class="legend-item"><span class="legend-swatch is-day-blocked" aria-hidden="true"></span><span>Horário ou dia bloqueado</span></span>
          </div>
          <div class="month-weekdays">
            <span><span class="wd-full">Dom</span><span class="wd-compact" aria-hidden="true">D</span></span>
            <span><span class="wd-full">Seg</span><span class="wd-compact" aria-hidden="true">S</span></span>
            <span><span class="wd-full">Ter</span><span class="wd-compact" aria-hidden="true">T</span></span>
            <span><span class="wd-full">Qua</span><span class="wd-compact" aria-hidden="true">Q</span></span>
            <span><span class="wd-full">Qui</span><span class="wd-compact" aria-hidden="true">Q</span></span>
            <span><span class="wd-full">Sex</span><span class="wd-compact" aria-hidden="true">S</span></span>
            <span><span class="wd-full">Sáb</span><span class="wd-compact" aria-hidden="true">S</span></span>
          </div>
          <div id="month-grid" class="month-grid"></div>
          <div id="month-selected-day-panel" class="month-day-panel">
            <div class="month-day-panel-head">
              <div>
                <h3 id="month-selected-day-title" class="section-title" style="font-size:1rem;">Agenda do dia</h3>
                <p id="month-selected-day-sub" class="item-meta" style="margin:2px 0 0;"></p>
              </div>
              <div class="month-day-panel-actions">
                <button id="month-selected-new-btn" class="btn btn-secondary btn-sm" type="button">+ Nova consulta</button>
                <button id="month-selected-new-task-btn" class="btn btn-secondary btn-sm" type="button">+ Nova tarefa</button>
                <button id="month-selected-open-day-btn" class="btn btn-secondary btn-sm" type="button">Ver visão Dia</button>
              </div>
            </div>
            <div id="month-selected-day-holiday" class="holiday-slim-bar holiday-day-banner hidden"></div>
            <div id="month-selected-day-list" class="list"></div>
          </div>
        </div>

        <div id="agenda-week-pane" class="hidden">
          <div id="week-grid" class="week-grid"></div>
        </div>

        <div id="agenda-day-pane" class="hidden">
          <div id="day-appts-list" class="list"></div>
        </div>

        <div id="agenda-list-pane" class="hidden">
          <div class="filters">
            <div class="field">
              <label for="filter-status">Situação</label>
              <select id="filter-status">
                <option value="">Todos</option>
                <option value="PENDING">Aguardando aprovação</option>
                <option value="CONFIRMED" selected>Confirmadas</option>
                <option value="COMPLETED">Realizadas</option>
                <option value="CANCELLED">Canceladas</option>
                <option value="NO_SHOW">Falta</option>
              </select>
            </div>
            <div class="field">
              <label for="filter-from">De</label>
              <div class="date-field-wrap">
                <input id="filter-from" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                <button class="date-cal-btn" type="button" data-date-btn="filter-from" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
              </div>
            </div>
            <div class="field">
              <label for="filter-to">Até</label>
              <div class="date-field-wrap">
                <input id="filter-to" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                <button class="date-cal-btn" type="button" data-date-btn="filter-to" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
              </div>
            </div>
          </div>
          <div id="appts-list" class="list"></div>
        </div>
          </div>
        </div>
      </section>

      <!-- TAB: PEDIDOS DE AGENDAMENTO -->
      <section id="tab-requests"${secCls('requests', 'panel-card')}>
        <div class="section-header">
          <div>
            <h2 class="section-title">Pedidos de agendamento</h2>
            <p class="item-meta" style="margin:2px 0 0;">Horários pré-reservados pelo link público aguardando sua aprovação.</p>
          </div>
          <button id="refresh-requests-btn" class="btn btn-secondary btn-sm" type="button">
            <svg class="vm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
            <span>Atualizar</span>
          </button>
        </div>
        <div id="requests-wa-banner" class="alert alert-ok">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <span id="requests-wa-text">Ação concluída.</span>
            <a id="requests-wa-link" class="btn btn-secondary btn-sm" href="#" target="_blank" rel="noopener noreferrer">Enviar aviso no WhatsApp</a>
          </div>
        </div>
        <div id="requests-list" class="list"></div>
      </section>

      <!-- TAB: PACIENTES (LISTA DETALHADA) -->
      <section id="tab-patients"${secCls('patients', 'panel-card')}>
        <div class="section-header">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 class="section-title">Pacientes</h2>
              <span id="patients-total-badge" class="badge">0 pacientes</span>
            </div>
            <p class="item-meta" style="margin:2px 0 0;">Cadastre, filtre e acompanhe a ficha completa de todos os seus pacientes.</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button id="refresh-patients-btn" class="btn btn-secondary btn-sm" type="button">
              <svg class="vm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
              <span>Atualizar</span>
            </button>
            <button id="new-patient-open-btn" class="btn btn-primary btn-sm" type="button">+ Novo paciente</button>
          </div>
        </div>

        <div class="patients-toolbar">
          <div class="patients-search-wrap">
            <label for="patient-search" class="sr-only">Buscar pacientes por nome, e-mail, telefone ou CPF</label>
            <input id="patient-search" type="text" spellcheck="false" aria-label="Buscar pacientes por nome, e-mail, telefone ou CPF" placeholder="Buscar por nome, e-mail, telefone ou CPF..." />
          </div>
          <select id="patient-filter-status">
            <option value="">Todas as situações</option>
            <option value="ACTIVE">Ativos</option>
            <option value="INACTIVE">Inativos</option>
          </select>
          <select id="patient-filter-group">
            <option value="">Todos os grupos</option>
            <option value="ADULT">Adulto</option>
            <option value="ADOLESCENT">Adolescente</option>
            <option value="CHILD">Criança</option>
            <option value="COUPLE">Casal</option>
            <option value="ELDERLY">Idoso</option>
          </select>
          <div class="cols-wrap">
            <button id="patient-cols-btn" class="btn btn-secondary btn-sm" type="button">Colunas <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></button>
            <div id="patient-cols-popover" class="cols-popover hidden">
              <label><input type="checkbox" data-col-key="status" checked /> Situação</label>
              <label><input type="checkbox" data-col-key="age" checked /> Idade</label>
              <label><input type="checkbox" data-col-key="email" checked /> E-mail</label>
              <label><input type="checkbox" data-col-key="phone" checked /> Telefone</label>
              <label><input type="checkbox" data-col-key="group" checked /> Grupo</label>
              <label><input type="checkbox" data-col-key="tags" checked /> Etiquetas</label>
              <label><input type="checkbox" data-col-key="sessions" checked /> Sessões</label>
              <label><input type="checkbox" data-col-key="plan" checked /> Plano</label>
            </div>
          </div>
        </div>

        <div id="patients-scroll-wrap" class="table-scroll-wrap">
          <table class="patients-table">
            <thead id="patients-thead"></thead>
            <tbody id="patients-tbody"></tbody>
          </table>
        </div>
        <div id="patients-pagination" class="patients-pagination hidden">
          <span id="patients-page-info">Página 1 de 1</span>
          <div class="patients-page-actions">
            <button id="patients-prev-page" class="btn btn-secondary btn-sm" type="button">Anterior</button>
            <button id="patients-next-page" class="btn btn-secondary btn-sm" type="button">Próxima</button>
          </div>
        </div>
        <div id="patients-empty" class="empty-state hidden">
          <span class="empty-state-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
          <div class="empty-state-title">Nenhum paciente encontrado.</div>
          <div class="empty-state-sub">Ajuste os filtros de busca ou cadastre um novo paciente para iniciar o acompanhamento.</div>
        </div>
      </section>

      <!-- TAB: FINANCEIRO -->
      <section id="tab-finance"${secCls('finance', 'panel-card')}>
        <div class="section-header">
          <div>
            <h2 class="section-title">Financeiro</h2>
            <p class="item-meta" style="margin:2px 0 0;">Acompanhe recebimentos, cobranças via Pix e emissão de recibos.</p>
          </div>
          <div class="fin-month-controls">
            <div class="fin-month-nav">
              <button id="fin-prev-month" class="btn btn-secondary btn-sm" type="button" aria-label="Mês anterior">&lsaquo;</button>
              <strong id="fin-month-label">${escapeHtml(ssrCurrentMonthLabel)}</strong>
              <button id="fin-next-month" class="btn btn-secondary btn-sm" type="button" aria-label="Próximo mês">&rsaquo;</button>
            </div>
            <div class="fin-actions-group">
              <div class="fin-primary-row">
                <button id="fin-closing-btn" class="btn btn-primary btn-sm" type="button">Fechamento mensal</button>
                <button id="refresh-finance-btn" class="btn btn-secondary btn-sm fin-refresh-icon-btn" type="button" aria-label="Atualizar financeiro" title="Atualizar">
                  <svg class="vm-refresh-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                </button>
              </div>
              <div class="fin-export-row">
                <button id="fin-receita-csv-btn" class="btn btn-secondary btn-sm" type="button">Receita Saúde CSV</button>
                <button id="fin-receita-pdf-btn" class="btn btn-secondary btn-sm" type="button">Receita Saúde PDF</button>
              </div>
            </div>
          </div>
        </div>

        <div class="metrics-grid metrics-grid-3">
          <div class="metric-card">
            <div class="metric-label">Recebido no mês</div>
            <div id="fin-received" class="metric-value privacy-blur" style="color:var(--primary);">R$ 0,00</div>
            <div class="metric-sub">Sessões pagas</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">A receber</div>
            <div id="fin-pending" class="metric-value privacy-blur">R$ 0,00</div>
            <div class="metric-sub">Pendentes no mês</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Em atraso</div>
            <div id="fin-overdue" class="metric-value privacy-blur" style="color:var(--danger);">R$ 0,00</div>
            <div class="metric-sub">Sessões já ocorridas sem pagamento</div>
          </div>
        </div>
        ${renderAiBriefCardMarkup({
          id: 'fin-ai-brief',
          scope: 'finance',
          title: 'Análise do caixa',
          emptyHeadline: 'Leitura comparativa de recebimentos e projeção do mês.',
        })}
        <p class="fin-fiscal-note">Relatório auxiliar para conferência e lançamento. Não substitui a emissão oficial do recibo no aplicativo Receita Saúde ou Carnê-Leão Web (e-CAC).</p>

        <div class="filters">
          <div class="field">
            <label for="fin-filter-status">Situação do pagamento</label>
            <div id="fin-status-tabs" class="fin-status-tabs" role="group" aria-label="Filtrar situação do pagamento">
              <button type="button" class="fin-status-tab-btn active" data-fin-status="ALL" aria-pressed="true">Todas</button>
              <button type="button" class="fin-status-tab-btn" data-fin-status="PENDING" aria-pressed="false">Pendentes</button>
              <button type="button" class="fin-status-tab-btn" data-fin-status="PAID" aria-pressed="false">Pagas</button>
              <button type="button" class="fin-status-tab-btn" data-fin-status="EXEMPT" aria-pressed="false">Isentas</button>
            </div>
            <select id="fin-filter-status" class="sr-only">
              <option value="ALL">Todas as situações</option>
              <option value="PENDING">Pendentes</option>
              <option value="PAID">Pagas</option>
              <option value="EXEMPT">Isentas</option>
            </select>
          </div>
          <div id="fin-extra-filter-pill" class="fin-extra-filter-pill hidden" role="status" aria-live="polite">
            <span id="fin-extra-filter-label"></span>
            <button id="fin-extra-filter-clear" type="button" class="fin-extra-filter-clear">Limpar</button>
          </div>
        </div>

        <div id="fin-scroll-wrap" class="table-scroll-wrap">
          <table class="patients-table finance-table">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>Data e horário</th>
                <th>Valor</th>
                <th>Situação</th>
                <th class="fin-th-actions">Ações</th>
              </tr>
            </thead>
            <tbody id="fin-tbody"></tbody>
          </table>
        </div>
        <div id="fin-empty" class="empty-state hidden">
          <span class="empty-state-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
          </span>
          <div class="empty-state-title">Nenhuma cobrança encontrada neste mês para o filtro selecionado.</div>
          <div class="empty-state-sub">Altere o filtro acima ou navegue para outro mês para consultar registros anteriores.</div>
        </div>
      </section>

      <!-- TAB: FICHA DO PACIENTE (CRIAR / EDITAR EM 2 COLUNAS) -->
      <section id="tab-patient-form" class="panel-card hidden">
        <div class="section-header">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button id="pf-back-btn" class="btn btn-secondary btn-sm" type="button">&larr; Voltar para Pacientes</button>
            <h2 id="pf-title" class="section-title">Novo paciente</h2>
            <span id="pf-status-badge" class="badge">Ativo</span>
          </div>
          <div class="pf-header-actions">
            <button id="pf-header-new-appt-btn" class="btn btn-secondary btn-sm hidden" type="button">+ Nova consulta</button>
            <button id="pf-intake-link-btn" class="btn btn-secondary btn-sm hidden" type="button">Link de anamnese</button>
            <button id="pf-export-btn" class="btn btn-secondary btn-sm hidden" type="button">Exportar dados</button>
            <button id="pf-save-top-btn" class="btn btn-primary btn-sm" type="submit" form="pf-form">Salvar alterações</button>
          </div>
        </div>

        <div id="pf-error" class="alert alert-error"></div>

        <div class="patient-profile-grid">
          <aside class="pf-nav" aria-label="Seções da ficha do paciente">
            <button id="pf-nav-personal" class="pf-nav-btn active" data-pf-pane="personal" type="button">Informações pessoais</button>
            <button id="pf-nav-address" class="pf-nav-btn" data-pf-pane="address" type="button">Endereço</button>
            <button id="pf-nav-guardian" class="pf-nav-btn" data-pf-pane="guardian" type="button">Responsável</button>
            <button id="pf-nav-extra" class="pf-nav-btn" data-pf-pane="extra" type="button">Dados adicionais</button>
            <button id="pf-nav-sessions" class="pf-nav-btn hidden" data-pf-pane="sessions" type="button">Sessões</button>
            <button id="pf-nav-records" class="pf-nav-btn hidden" data-pf-pane="records" type="button">Prontuário</button>
            <button id="pf-nav-documents" class="pf-nav-btn hidden" data-pf-pane="documents" type="button">Documentos</button>
          </aside>

          <div>
            <form id="pf-form">
              <div id="pf-pane-personal" class="form-block" style="margin-bottom:0;">
                <h3 class="form-block-title">Informações pessoais</h3>
                <div class="grid-2">
                  <div class="field" style="grid-column:1 / -1;">
                    <label for="pf-name">Nome completo *</label>
                    <input id="pf-name" type="text" required minlength="2" maxlength="120" placeholder="Nome completo do paciente" />
                  </div>
                  <div class="field">
                    <label for="pf-group">Grupo</label>
                    <select id="pf-group">
                      <option value="ADULT">Adulto</option>
                      <option value="ADOLESCENT">Adolescente</option>
                      <option value="CHILD">Criança</option>
                      <option value="COUPLE">Casal</option>
                      <option value="ELDERLY">Idoso</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="pf-status">Situação</label>
                    <select id="pf-status">
                      <option value="ACTIVE">Ativo</option>
                      <option value="INACTIVE">Inativo</option>
                    </select>
                  </div>
                </div>

                <label class="check-row" style="margin:12px 0;">
                  <input id="pf-has-social-name" type="checkbox" />
                  <span>Paciente possui nome social?</span>
                </label>

                <div id="pf-social-name-wrap" class="field hidden" style="margin-bottom:12px;">
                  <label for="pf-social-name">Nome social</label>
                  <input id="pf-social-name" type="text" maxlength="120" placeholder="Como o paciente prefere ser chamado" />
                </div>

                <div class="grid-2">
                  <div class="field">
                    <label for="pf-email">E-mail (opcional)</label>
                    <input id="pf-email" type="email" spellcheck="false" placeholder="paciente@exemplo.com" />
                  </div>
                  <div class="field">
                    <label for="pf-phone">Celular / WhatsApp *</label>
                    <input id="pf-phone" type="tel" required inputmode="numeric" spellcheck="false" placeholder="(11) 99999-8888" />
                  </div>
                  <div class="field">
                    <label for="pf-secondary-phone">Telefone secundário (opcional)</label>
                    <input id="pf-secondary-phone" type="tel" inputmode="numeric" spellcheck="false" placeholder="(11) 99999-8888" />
                  </div>
                  <div class="field">
                    <label for="pf-cpf">CPF (opcional)</label>
                    <input id="pf-cpf" type="text" inputmode="numeric" spellcheck="false" placeholder="000.000.000-00" />
                  </div>
                  <div class="field">
                    <label for="pf-rg">RG (opcional)</label>
                    <input id="pf-rg" type="text" maxlength="30" spellcheck="false" placeholder="00.000.000-0" />
                  </div>
                  <div class="field">
                    <label for="pf-gender">Gênero</label>
                    <select id="pf-gender">
                      <option value="">Não informado</option>
                      <option value="Feminino">Feminino</option>
                      <option value="Masculino">Masculino</option>
                      <option value="Não-binário">Não-binário</option>
                      <option value="Outro">Outro</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="pf-birth">Data de nascimento (opcional)</label>
                    <div class="date-field-wrap">
                      <input id="pf-birth" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                      <button class="date-cal-btn" type="button" data-date-btn="pf-birth" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                    </div>
                  </div>
                  <div class="field">
                    <label for="pf-age">Idade</label>
                    <input id="pf-age" type="text" readonly value="—" style="background:#eef2f0;color:var(--muted);" />
                  </div>
                </div>

                <div class="field" style="margin-top:12px;">
                  <label for="pf-notes">Observações administrativas (opcional)</label>
                  <textarea id="pf-notes" rows="3" maxlength="2000" lang="pt-BR" spellcheck="true" placeholder="Preferências de contato ou horário. Evite dados clínicos sensíveis."></textarea>
                </div>

                <label class="check-row" style="margin-top:12px;">
                  <input id="pf-send-reminders" type="checkbox" checked />
                  <span>Enviar lembretes de sessão ao paciente</span>
                </label>
              </div>

              <div id="pf-pane-address" class="form-block hidden" style="margin-bottom:0;">
                <h3 class="form-block-title">Endereço</h3>
                <div class="grid-2">
                  <div class="field">
                    <label for="pf-zip">CEP (opcional)</label>
                    <div class="inline-input-row">
                      <input id="pf-zip" type="text" inputmode="numeric" maxlength="9" spellcheck="false" placeholder="00000-000" />
                      <button id="pf-zip-search-btn" class="btn btn-secondary btn-sm" type="button">Buscar CEP</button>
                    </div>
                    <div id="pf-zip-hint" class="item-meta" style="font-size:0.78rem;"></div>
                  </div>
                  <div class="field">
                    <label for="pf-street">Rua / Logradouro</label>
                    <input id="pf-street" type="text" maxlength="160" placeholder="Rua Exemplo" />
                  </div>
                  <div class="field">
                    <label for="pf-number">Número</label>
                    <input id="pf-number" type="text" maxlength="30" placeholder="123" />
                  </div>
                  <div class="field">
                    <label for="pf-complement">Complemento</label>
                    <input id="pf-complement" type="text" maxlength="100" placeholder="Apto 45" />
                  </div>
                  <div class="field">
                    <label for="pf-neighborhood">Bairro</label>
                    <input id="pf-neighborhood" type="text" maxlength="100" placeholder="Centro" />
                  </div>
                  <div class="field">
                    <label for="pf-city">Cidade</label>
                    <input id="pf-city" type="text" maxlength="100" placeholder="São Paulo" />
                  </div>
                  <div class="field">
                    <label for="pf-state">Estado</label>
                    <input id="pf-state" type="text" maxlength="2" spellcheck="false" placeholder="SP" style="text-transform:uppercase;" />
                  </div>
                </div>
              </div>

              <div id="pf-pane-guardian" class="form-block hidden" style="margin-bottom:0;">
                <h3 class="form-block-title">Responsável / Contato de emergência</h3>
                <div class="grid-2">
                  <div class="field">
                    <label for="pf-guardian-name">Nome completo</label>
                    <input id="pf-guardian-name" type="text" maxlength="120" placeholder="Nome do responsável" />
                  </div>
                  <div class="field">
                    <label for="pf-guardian-rel">Parentesco / Relação</label>
                    <input id="pf-guardian-rel" type="text" maxlength="60" placeholder="Ex.: Mãe, Cônjuge, Irmão" />
                  </div>
                  <div class="field">
                    <label for="pf-guardian-phone">Telefone</label>
                    <input id="pf-guardian-phone" type="tel" inputmode="numeric" spellcheck="false" placeholder="(11) 99999-8888" />
                  </div>
                  <div class="field">
                    <label for="pf-guardian-cpf">CPF do responsável / emergência</label>
                    <input id="pf-guardian-cpf" type="text" inputmode="numeric" spellcheck="false" placeholder="000.000.000-00" />
                  </div>
                  <div class="field" style="grid-column:1 / -1;">
                    <label for="pf-fin-resp-cpf">CPF do responsável financeiro — Receita Saúde / Carnê-Leão (opcional)</label>
                    <input id="pf-fin-resp-cpf" type="text" inputmode="numeric" spellcheck="false" placeholder="000.000.000-00 (preencher apenas se o pagador for diferente do paciente)" />
                  </div>
                </div>
              </div>

              <div id="pf-pane-extra" class="form-block hidden" style="margin-bottom:0;">
                <h3 class="form-block-title">Dados adicionais</h3>
                <div class="grid-2" style="margin-bottom:14px;">
                  <div class="field">
                    <label for="pf-mod">Modalidade preferida</label>
                    <select id="pf-mod">
                      <option value="">Sem preferência</option>
                      <option value="ONLINE">Online</option>
                      <option value="IN_PERSON">Presencial</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="pf-plan">Plano</label>
                    <select id="pf-plan">
                      <option value="PER_SESSION">Por sessão</option>
                      <option value="MONTHLY">Mensal</option>
                      <option value="INSURANCE">Convênio</option>
                      <option value="SOCIAL">Social</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="pf-custom-price">Valor personalizado em R$ (opcional)</label>
                    <input id="pf-custom-price" type="text" inputmode="numeric" spellcheck="false" placeholder="Padrão do consultório" />
                  </div>
                </div>

                <label class="check-row" style="margin:12px 0 10px;">
                  <input id="pf-waiting-list" type="checkbox" />
                  <span>Incluir na lista de espera para encaixes</span>
                </label>
                <div id="pf-waiting-list-pref-wrap" class="field hidden" style="margin-bottom:14px;">
                  <label for="pf-waiting-list-pref">Preferência de turno ou horário (opcional)</label>
                  <input id="pf-waiting-list-pref" type="text" maxlength="200" placeholder="Ex.: Manhã, Terças após 18h" />
                </div>

                <div class="field">
                  <label for="pf-tag-input">Etiquetas</label>
                  <div class="inline-input-row">
                    <input id="pf-tag-input" type="text" maxlength="40" placeholder="Digite e pressione Enter (ex.: Convênio, Retorno)..." />
                    <button id="pf-tag-add-btn" class="btn btn-secondary btn-sm" type="button">Adicionar</button>
                  </div>
                  <div id="pf-tags-list" class="tag-chips-row" style="margin-top:8px;"></div>
                  <div class="tag-chips-row" style="margin-top:8px;">
                    <span class="item-meta" style="font-size:0.78rem;align-self:center;">Sugestões:</span>
                    <button class="tag-suggest-btn" type="button" data-tag="Online">Online</button>
                    <button class="tag-suggest-btn" type="button" data-tag="Presencial">Presencial</button>
                    <button class="tag-suggest-btn" type="button" data-tag="Retorno">Retorno</button>
                    <button class="tag-suggest-btn" type="button" data-tag="Convênio">Convênio</button>
                    <button class="tag-suggest-btn" type="button" data-tag="Social">Social</button>
                    <button class="tag-suggest-btn" type="button" data-tag="Prioritário">Prioritário</button>
                  </div>
                </div>
              </div>

              <div id="pf-actions-bar" style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px;">
                <button id="pf-cancel-btn" class="btn btn-secondary" type="button">Voltar para Pacientes</button>
                <button id="pf-save-btn" class="btn btn-primary" type="submit">Salvar alterações</button>
              </div>
            </form>

            <div id="pf-pane-sessions" class="form-block hidden" style="margin-bottom:0;">
              <div id="pf-packages-box" style="padding-bottom:16px;margin-bottom:16px;border-bottom:1px solid var(--border);">
                <div class="section-header" style="margin-bottom:10px;">
                  <div>
                    <h3 class="form-block-title" style="margin:0;">Pacotes de sessões</h3>
                    <p class="item-meta" style="margin:2px 0 0;">Controle créditos de sessões pagos antecipadamente e fechamento mensal.</p>
                  </div>
                  <button id="pf-closing-btn" class="btn btn-secondary btn-sm" type="button">Fechamento mensal (Pix)</button>
                </div>
                <div id="pf-pkg-error" class="alert alert-error"></div>
                <div id="pf-pkg-list" class="list" style="margin-bottom:12px;"></div>
                <div id="pf-pkg-form" style="padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-muted);">
                  <div class="grid-3" style="margin-bottom:10px;">
                    <div class="field">
                      <label for="pf-pkg-name">Nome do pacote</label>
                      <input id="pf-pkg-name" type="text" maxlength="120" placeholder="Ex.: Pacote 4 sessões" />
                    </div>
                    <div class="field">
                      <label for="pf-pkg-sessions">Qtd. de sessões</label>
                      <input id="pf-pkg-sessions" type="number" min="1" max="200" value="4" />
                    </div>
                    <div class="field">
                      <label for="pf-pkg-price">Valor total (R$)</label>
                      <input id="pf-pkg-price" type="text" inputmode="numeric" spellcheck="false" placeholder="Ex.: 600,00" />
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                    <label class="check-row" style="margin:0;">
                      <input id="pf-pkg-paid" type="checkbox" />
                      <span>Marcar pacote como já pago</span>
                    </label>
                    <button id="pf-pkg-add-btn" class="btn btn-primary btn-sm" type="button">+ Adicionar pacote</button>
                  </div>
                </div>
              </div>

              <div class="section-header">
                <h3 class="form-block-title" style="margin:0;">Histórico de sessões</h3>
                <button id="pf-new-appt-btn" class="btn btn-primary btn-sm" type="button">+ Agendar consulta</button>
              </div>
              <div id="pf-sessions-list" class="list"></div>
            </div>

            <div id="pf-pane-records" class="hidden">
              <div class="form-block">
                <div class="section-header" style="margin-bottom:10px;">
                  <div>
                    <h3 class="form-block-title" style="margin:0;">Anamnese e histórico clínico</h3>
                    <p class="item-meta" style="margin:2px 0 0;">Registro reservado ao profissional sobre demanda inicial e histórico relevante.</p>
                  </div>
                  <button id="rec-anamnesis-save-btn" class="btn btn-primary btn-sm" type="button">Salvar anamnese</button>
                </div>
                <div id="rec-anamnesis-msg" class="alert"></div>
                <div class="field" style="margin-bottom:12px;">
                  <label for="rec-anamnesis">Anamnese e queixa inicial</label>
                  <textarea id="rec-anamnesis" rows="4" maxlength="25000" lang="pt-BR" spellcheck="true" placeholder="Demanda principal, contexto familiar, encaminhamento e objetivos terapêuticos..."></textarea>
                </div>
                <div class="field">
                  <label for="rec-history">Histórico relevante</label>
                  <textarea id="rec-history" rows="3" maxlength="25000" lang="pt-BR" spellcheck="true" placeholder="Antecedentes clínicos, acompanhamentos anteriores ou observações contínuas..."></textarea>
                </div>
              </div>

              <div class="form-block" style="margin-bottom:0;">
                <div class="section-header" style="margin-bottom:12px;">
                  <div>
                    <h3 class="form-block-title" style="margin:0;">Evoluções das sessões</h3>
                    <p class="item-meta" style="margin:2px 0 0;">Registre a evolução clínica por atendimento.</p>
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                    <button id="rec-evo-print-all-btn" class="btn btn-secondary btn-sm" type="button">Imprimir histórico</button>
                    <button id="rec-evo-new-btn" class="btn btn-primary btn-sm" type="button">+ Nova evolução</button>
                  </div>
                </div>

                <div id="rec-evo-form-box" class="hidden" style="padding:14px;border:1px solid var(--border);border-radius:12px;background:var(--surface);margin-bottom:14px;">
                  <h4 id="rec-evo-form-title" style="margin:0 0 10px;font-size:0.95rem;color:var(--primary);">Nova evolução clínica</h4>
                  <div id="rec-evo-error" class="alert alert-error"></div>
                  <div class="grid-2" style="margin-bottom:10px;">
                    <div class="field">
                      <label for="rec-evo-date">Data da sessão *</label>
                      <div class="date-field-wrap">
                        <input id="rec-evo-date" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                        <button class="date-cal-btn" type="button" data-date-btn="rec-evo-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                      </div>
                    </div>
                    <div class="field">
                      <label for="rec-evo-appt">Vincular a sessão agendada (opcional)</label>
                      <select id="rec-evo-appt">
                        <option value="">Sem vínculo com consulta</option>
                      </select>
                    </div>
                  </div>
                  <div class="field" style="margin-bottom:10px;">
                    <label for="rec-evo-title">Título ou tema (opcional)</label>
                    <input id="rec-evo-title" type="text" maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Sessão 4 — manejo de ansiedade" />
                  </div>
                  <div class="field" style="margin-bottom:10px;">
                    <label for="rec-evo-template">Aplicar modelo</label>
                    <select id="rec-evo-template">
                      <option value="">Selecionar modelo (Livre, SOAP, TCC)...</option>
                    </select>
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="rec-evo-content">Registro da evolução *</label>
                    <textarea id="rec-evo-content" rows="5" maxlength="25000" lang="pt-BR" spellcheck="true" placeholder="Descreva os aspectos clínicos observados, intervenções realizadas e encaminhamentos..."></textarea>
                  </div>
                  <div class="modal-actions">
                    <button id="rec-evo-cancel-btn" class="btn btn-secondary btn-sm" type="button">Cancelar</button>
                    <button id="rec-evo-save-btn" class="btn btn-primary btn-sm" type="button">Salvar evolução</button>
                  </div>
                </div>

                <div id="rec-evo-list" class="list"></div>
              </div>
            </div>

            <div id="pf-pane-documents" class="hidden">
              <div class="form-block">
                <h3 class="form-block-title">Emitir documento (Res. CFP 06/2019)</h3>
                <div id="pdoc-error" class="alert alert-error"></div>
                <div class="grid-2" style="margin-bottom:10px;">
                  <div class="field">
                    <label for="pdoc-template">Modelo de documento</label>
                    <select id="pdoc-template">
                      <option value="">Texto em branco</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="pdoc-category">Categoria</label>
                    <select id="pdoc-category">
                      <option value="ATESTADO">Atestado psicológico</option>
                      <option value="DECLARACAO_ACOMPANHAMENTO">Declaração de acompanhamento</option>
                      <option value="DECLARACAO_COMPARECIMENTO">Declaração de comparecimento</option>
                      <option value="LAUDO">Laudo psicológico</option>
                      <option value="RELATORIO">Relatório multiprofissional</option>
                      <option value="OUTRO">Outro documento</option>
                    </select>
                  </div>
                </div>
                <div class="field" style="margin-bottom:10px;">
                  <label for="pdoc-title">Título do documento *</label>
                  <input id="pdoc-title" type="text" maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Declaração de comparecimento" />
                </div>
                <div class="field" style="margin-bottom:12px;">
                  <label for="pdoc-content">Texto final do documento *</label>
                  <textarea id="pdoc-content" rows="9" maxlength="45000" lang="pt-BR" spellcheck="true" placeholder="Selecione um modelo acima para preencher automaticamente com os dados do paciente e do profissional..."></textarea>
                  <div class="doc-var-chips">
                    <span class="item-meta" style="font-size:0.76rem;align-self:center;">Inserir variável:</span>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{paciente_nome}}">Nome do paciente</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{paciente_cpf}}">CPF</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{paciente_idade}}">Idade</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{profissional_nome}}">Profissional</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{profissional_crp}}">CRP</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{data_hoje}}">Data de hoje</button>
                  </div>
                </div>
                <div class="modal-actions">
                  <button id="pdoc-preview-btn" class="btn btn-secondary" type="button">Pré-visualizar folha A4</button>
                  <button id="pdoc-issue-btn" class="btn btn-primary" type="button">Emitir e salvar documento</button>
                </div>
              </div>

              <div class="form-block" style="margin-bottom:0;">
                <h3 class="form-block-title">Documentos emitidos</h3>
                <div id="pdoc-list" class="list"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB: HORÁRIOS -->
      <section id="tab-availability"${secCls('availability', 'panel-card')}>
        <div class="availability-page-head">
          <h1 class="availability-page-title">Horários e Bloqueios</h1>
          <p class="item-meta" style="margin:2px 0 0;">Configure sua grade semanal, exceções pontuais e liberação de feriados nacionais.</p>
        </div>
        ${renderAiBriefCardMarkup({
          id: 'occ-ai-brief',
          scope: 'occupancy',
          title: 'Ocupação da grade',
          emptyHeadline: 'Leitura de ocupação dos próximos 7 dias e ritmo por turno.',
          showOccupancyBar: true,
        })}
        <div class="section-header">
          <h2 class="section-title">Grade semanal de atendimento</h2>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span id="rules-dirty-badge" class="badge badge-warn hidden">Alterações não salvas</span>
            <button id="save-availability-btn" class="btn btn-primary" type="button">Salvar grade semanal</button>
          </div>
        </div>
        <div id="weekly-editor"></div>
        <div style="display:flex;justify-content:flex-end;margin-top:12px;">
          <button id="save-availability-btn-bottom" class="btn btn-secondary" type="button">Salvar grade semanal</button>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);margin:22px 0;" />

        <div class="section-header" style="margin-bottom:6px;">
          <h2 class="section-title">Bloqueios e aberturas pontuais</h2>
        </div>
        <p class="item-meta" style="margin:0 0 14px;">Bloqueios e aberturas são salvos automaticamente ao adicionar ou remover. Em bloqueios, deixe início e fim vazios para o dia inteiro; em aberturas extras, informe início e fim.</p>
        <div class="filters">
          <div class="field">
            <label for="ov-date">Data</label>
            <div class="date-field-wrap">
              <input id="ov-date" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
              <button class="date-cal-btn" type="button" data-date-btn="ov-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
            </div>
          </div>
          <div class="field">
            <label for="ov-type">Tipo</label>
            <select id="ov-type">
              <option value="BLOCK">Bloqueio</option>
              <option value="OPEN">Abertura extra</option>
            </select>
          </div>
          <div class="ov-time-pair">
            <div class="field">
              <label for="ov-start">Início</label>
              <div class="time-control">
                <input id="ov-start" type="text" class="time-input" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="08:00" autocomplete="off" />
                <select id="ov-start-ampm" class="time-ampm-select hidden" aria-label="Período inicial AM ou PM">
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="ov-end">Fim</label>
              <div class="time-control">
                <input id="ov-end" type="text" class="time-input" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="12:00" autocomplete="off" />
                <select id="ov-end-ampm" class="time-ampm-select hidden" aria-label="Período final AM ou PM">
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>
          </div>
          <div class="field" style="flex:1;min-width:210px;">
            <label for="ov-reason">Motivo (opcional)</label>
            <input id="ov-reason" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Digite o motivo ou escolha um atalho abaixo..." autocomplete="off" />
          </div>
          <button id="add-override-btn" class="btn btn-secondary" type="button">Adicionar</button>
        </div>
        <div class="tag-chips-row" style="margin:-6px 0 14px;">
          <span class="item-meta" style="font-size:0.78rem;align-self:center;">Motivos rápidos:</span>
          <button class="tag-suggest-btn" type="button" data-ov-reason="Feriado">Feriado</button>
          <button class="tag-suggest-btn" type="button" data-ov-reason="Recesso">Recesso</button>
          <button class="tag-suggest-btn" type="button" data-ov-reason="Congresso / Evento">Congresso / Evento</button>
          <button class="tag-suggest-btn" type="button" data-ov-reason="Viagem">Viagem</button>
          <button class="tag-suggest-btn" type="button" data-ov-reason="Compromisso pessoal">Compromisso pessoal</button>
          <button class="tag-suggest-btn" type="button" data-ov-reason="Abertura extra de horário">Abertura extra de horário</button>
        </div>
        <div id="overrides-list" class="list"></div>

        <hr style="border:none;border-top:1px solid var(--border);margin:22px 0;" />

        <div id="holidays-section">
          <div class="section-header" style="margin-bottom:6px;">
            <div>
              <h2 class="section-title">Feriados nacionais</h2>
              <p class="item-meta" style="margin:2px 0 0;">Feriados nacionais ficam bloqueados por padrão para novos agendamentos. Libere apenas as datas em que desejar atender.</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <select id="holidays-year-select" aria-label="Ano dos feriados" style="min-width:96px;"></select>
              <button id="holidays-refresh-btn" class="btn btn-secondary btn-sm" type="button">
                <svg class="vm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                <span>Atualizar</span>
              </button>
            </div>
          </div>
          <div id="holidays-summary" class="holidays-summary hidden"></div>
          <div id="holidays-list" class="holidays-grid" style="margin-top:12px;"></div>
        </div>
      </section>

      <!-- TAB: CONFIGURAÇÕES -->
      <section id="tab-settings"${secCls('settings', 'panel-card')}>
        <div class="section-header" style="margin-bottom:16px;">
          <div>
            <h2 class="section-title">Configurações</h2>
            <p class="item-meta" style="margin:2px 0 0;">Gerencie as configurações do seu consultório</p>
          </div>
        </div>

        <div class="settings-grid">
          <aside class="settings-nav" aria-label="Categorias de configurações">
            <div class="settings-nav-group">Consultório</div>
            <button id="cfg-nav-profile" class="settings-nav-btn active" data-cfg-pane="profile" type="button">Perfil e endereço</button>
            <button id="cfg-nav-link" class="settings-nav-btn" data-cfg-pane="link" type="button">Link público</button>
            <div class="settings-nav-group">Agenda</div>
            <button id="cfg-nav-schedule" class="settings-nav-btn" data-cfg-pane="schedule" type="button">Atendimento e horários</button>
            <button id="cfg-nav-gcal" class="settings-nav-btn" data-cfg-pane="gcal" type="button">Google Calendar</button>
            <div class="settings-nav-group">Financeiro</div>
            <button id="cfg-nav-finance" class="settings-nav-btn" data-cfg-pane="finance" type="button">Valores e Pix</button>
            <div class="settings-nav-group">Prontuário e documentos</div>
            <button id="cfg-nav-evo-templates" class="settings-nav-btn" data-cfg-pane="evo-templates" type="button">Modelos de evolução</button>
            <button id="cfg-nav-documents" class="settings-nav-btn" data-cfg-pane="documents" type="button">Modelos de documento</button>
            <button id="cfg-nav-letterhead" class="settings-nav-btn" data-cfg-pane="letterhead" type="button">Papel timbrado</button>
            <div class="settings-nav-group">Segurança</div>
            <button id="cfg-nav-sessions" class="settings-nav-btn" data-cfg-pane="sessions" type="button">Sessões ativas</button>
          </aside>

          <form id="settings-form" novalidate>
            <div id="cfg-pane-profile" class="form-block" style="margin-bottom:0;">
              <h3 class="form-block-title">Perfil profissional e consultório</h3>
              <p class="item-meta" style="margin:0 0 14px;">Defina como seu nome, foto e apresentação aparecem para pacientes no link público, anamnese, documentos e e-mails — independente da conta Google usada para login.</p>

              <div class="cfg-profile-photo-box">
                <div class="cfg-avatar-frame">
                  <img id="cfg-avatar-img" class="cfg-avatar-img hidden" src="" width="72" height="72" decoding="async" referrerpolicy="no-referrer" alt="Pré-visualização da foto profissional" />
                  <span id="cfg-avatar-initials" class="cfg-avatar-initials" aria-hidden="true">VP</span>
                </div>
                <div class="cfg-avatar-controls">
                  <div class="cfg-avatar-actions-row">
                    <input id="cfg-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" />
                    <button id="cfg-avatar-upload-btn" class="btn btn-secondary btn-sm" type="button">Enviar foto</button>
                    <button id="cfg-avatar-remove-btn" class="btn btn-secondary btn-sm hidden" type="button">Remover foto</button>
                  </div>
                  <div class="cfg-avatar-pills" role="group" aria-label="Origem da foto do perfil">
                    <button id="cfg-avatar-mode-custom" class="cfg-avatar-pill" data-avatar-mode="custom" type="button">Foto própria</button>
                    <button id="cfg-avatar-mode-google" class="cfg-avatar-pill" data-avatar-mode="google" type="button">Foto do Google</button>
                    <button id="cfg-avatar-mode-initials" class="cfg-avatar-pill" data-avatar-mode="initials" type="button">Iniciais</button>
                  </div>
                  <div id="cfg-avatar-status" class="item-meta" style="font-size:0.77rem;">JPEG, PNG ou WebP até 5 MB. Recorte quadrado automático sem metadados EXIF.</div>
                </div>
              </div>

              <div class="grid-2">
                <div class="field">
                  <label for="cfg-name">Nome profissional *</label>
                  <input id="cfg-name" type="text" required minlength="2" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Ex.: Dra. Helena Martins" />
                </div>
                <div class="field">
                  <label for="cfg-crp">CRP (opcional)</label>
                  <input id="cfg-crp" type="text" maxlength="40" spellcheck="false" placeholder="Ex.: 06/123456" />
                </div>
                <div class="field" style="grid-column:1 / -1;">
                  <div class="cfg-field-head">
                    <label for="cfg-headline">Subtítulo / Abordagem (opcional)</label>
                    <span id="cfg-headline-count" class="cfg-char-count">0/120</span>
                  </div>
                  <input id="cfg-headline" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Ex.: Psicóloga Clínica • Terapia Cognitivo-Comportamental" />
                </div>
                <div class="field" style="grid-column:1 / -1;">
                  <div class="cfg-field-head">
                    <label for="cfg-bio">Apresentação curta para pacientes (opcional)</label>
                    <span id="cfg-bio-count" class="cfg-char-count">0/400</span>
                  </div>
                  <textarea id="cfg-bio" rows="3" maxlength="400" lang="pt-BR" spellcheck="true" placeholder="Conte brevemente sua experiência, público atendido ou como funciona o primeiro atendimento..."></textarea>
                </div>
                <div class="field">
                  <label for="cfg-public-email">E-mail profissional para respostas (opcional)</label>
                  <input id="cfg-public-email" type="email" maxlength="160" spellcheck="false" placeholder="contato@seuconsultorio.com.br" />
                  <div id="cfg-public-email-hint" class="item-meta" style="font-size:0.75rem;">Usado no Reply-To dos e-mails enviados aos pacientes sem expor seu e-mail pessoal do Google.</div>
                </div>
                <div class="field">
                  <label for="cfg-phone">WhatsApp do consultório</label>
                  <input id="cfg-phone" type="tel" inputmode="numeric" spellcheck="false" placeholder="(11) 99999-8888" />
                </div>
                <div class="field" style="grid-column:1 / -1;">
                  <label for="cfg-address">Endereço do consultório</label>
                  <input id="cfg-address" type="text" maxlength="255" lang="pt-BR" spellcheck="true" placeholder="Rua Exemplo, 123 - Sala 45" />
                </div>
              </div>

              <div class="cfg-patient-preview-wrap">
                <div class="cfg-patient-preview-label">
                  <span>Como o paciente vê</span>
                  <span style="font-weight:500;text-transform:none;letter-spacing:0;">Prévia do cabeçalho de /agendar</span>
                </div>
                <div class="cfg-patient-preview-card">
                  <div class="cfg-pv-top">
                    <span class="cfg-pv-badge">Agendamento Online</span>
                    <span id="cfg-pv-url" class="cfg-pv-url"></span>
                  </div>
                  <div class="cfg-pv-row">
                    <img id="cfg-pv-avatar" class="cfg-pv-avatar hidden" src="" width="54" height="54" decoding="async" referrerpolicy="no-referrer" alt="Prévia da foto no agendamento" />
                    <span id="cfg-pv-initials" class="cfg-pv-initials" aria-hidden="true">VP</span>
                    <div class="cfg-pv-info">
                      <p id="cfg-pv-name" class="cfg-pv-name">Seu nome profissional</p>
                      <p id="cfg-pv-headline" class="cfg-pv-headline hidden"></p>
                      <p id="cfg-pv-crp" class="cfg-pv-crp hidden"></p>
                      <p id="cfg-pv-meta" class="cfg-pv-meta">Sessão de 50 min • Horário de Brasília</p>
                    </div>
                  </div>
                  <p id="cfg-pv-bio" class="cfg-pv-bio hidden"></p>
                </div>
              </div>
            </div>

            <div id="cfg-pane-link" class="form-block hidden" style="margin-bottom:0;">
              <h3 class="form-block-title">Link público</h3>
              <p class="item-meta" style="margin:0 0 12px;">Compartilhe este endereço para que pacientes solicitem ou agendem horários diretamente pela internet.</p>
              <div class="field">
                <label for="cfg-slug">Identificador do endereço público</label>
                <input id="cfg-slug" type="text" required minlength="3" maxlength="60" spellcheck="false" placeholder="ex.: seu-nome" autocomplete="off" />
                <div id="cfg-slug-error" class="field-error hidden" role="alert"></div>
              </div>
              <div class="settings-link-preview">
                <span class="item-meta" style="font-size:0.8rem;">Endereço completo da sua página:</span>
                <div id="cfg-public-url-preview" class="settings-link-url"></div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;">
                  <button id="cfg-copy-link-btn" class="btn btn-secondary btn-sm" type="button">Copiar link</button>
                  <a id="cfg-open-link-btn" class="btn btn-secondary btn-sm" href="#" target="_blank" rel="noopener noreferrer">Abrir página</a>
                </div>
              </div>
            </div>

            <div id="cfg-pane-schedule" class="form-block hidden" style="margin-bottom:0;">
              <h3 class="form-block-title">Atendimento e horários</h3>
              <div class="list" style="margin-bottom:16px;">
                <label class="check-row">
                  <input id="cfg-open" type="checkbox" />
                  <span>Agenda aberta para novos pedidos e agendamentos online</span>
                </label>
                <label class="check-row">
                  <input id="cfg-require-approval" type="checkbox" />
                  <span>Exigir aprovação manual antes de confirmar pedidos feitos pelo link público</span>
                </label>
                <label class="check-row">
                  <input id="cfg-offers-online" type="checkbox" />
                  <span>Atendimento online ativo</span>
                </label>
                <label class="check-row">
                  <input id="cfg-offers-inperson" type="checkbox" />
                  <span>Atendimento presencial ativo</span>
                </label>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label for="cfg-duration">Duração padrão da sessão em minutos</label>
                  <input id="cfg-duration" type="number" min="15" max="180" required />
                </div>
                <div class="field">
                  <label for="cfg-buffer">Intervalo entre sessões em minutos</label>
                  <input id="cfg-buffer" type="number" min="0" max="120" required />
                  <div class="item-meta" style="font-size:0.76rem;">Tempo de respiro somado após cada sessão (ex.: 0, 5, 10, 15 ou 30 min).</div>
                </div>
                <div class="field">
                  <label for="cfg-advance">Antecedência mínima em horas</label>
                  <input id="cfg-advance" type="number" min="0" max="168" required />
                </div>
                <div class="field">
                  <label for="cfg-window">Janela máxima de agendamento em dias</label>
                  <input id="cfg-window" type="number" min="1" max="365" required />
                </div>
                <div class="field">
                  <label for="cfg-until">Aceitar agendamentos até (opcional)</label>
                  <div class="date-field-wrap">
                    <input id="cfg-until" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                    <button class="date-cal-btn" type="button" data-date-btn="cfg-until" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                  </div>
                </div>
                <div class="field">
                  <label for="cfg-time-format">Formato de hora</label>
                  <select id="cfg-time-format">
                    <option value="24h">24 horas (ex.: 14:00) — Padrão Brasil</option>
                    <option value="12h">12 horas AM/PM (ex.: 02:00 PM)</option>
                  </select>
                </div>
              </div>
            </div>

            <div id="cfg-pane-gcal" class="form-block hidden" style="margin-bottom:0;">
              <div class="section-header" style="margin-bottom:12px;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <h3 class="form-block-title" style="margin:0;">Google Calendar</h3>
                  <span id="cfg-gcal-status-badge" class="badge badge-warn">Desconectado</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <a id="cfg-gcal-connect-btn" class="btn btn-secondary btn-sm" href="/auth/google">Conectar conta Google</a>
                  <button id="cfg-gcal-refresh-btn" class="btn btn-secondary btn-sm hidden" type="button">
                    <svg class="vm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                    <span>Atualizar lista</span>
                  </button>
                </div>
              </div>

              <div id="cfg-gcal-disconnected-note" class="alert alert-warn" style="margin:0;">
                Conecte sua conta Google pelo botão <strong>Conectar conta Google</strong> acima para escolher o calendário de destino, personalizar lembretes e enviar convites por e-mail.
              </div>

              <div id="cfg-gcal-section" class="hidden">
                <div id="cfg-gcal-missing-banner" class="gcal-missing-banner vm-banner hidden" role="status">
                  <div class="gcal-missing-text">
                    <strong>Agenda anterior excluída no Google Calendar</strong>
                    <span>A agenda que estava selecionada foi excluída no Google Calendar e a sincronização está pausada. Crie uma nova agenda dedicada ou selecione outro calendário ativo abaixo.</span>
                  </div>
                  <div class="gcal-missing-actions">
                    <button id="cfg-gcal-recover-create-btn" class="btn btn-primary btn-sm" type="button">Criar nova agenda dedicada</button>
                    <button id="cfg-gcal-recover-pick-btn" class="btn btn-secondary btn-sm" type="button">Escolher outra agenda da lista</button>
                  </div>
                </div>

                <div id="cfg-gcal-warning" class="alert alert-warn"></div>

                <div class="field" style="margin-bottom:14px;">
                  <label for="cfg-gcal-id">Calendário de destino</label>
                  <div class="gcal-select-wrap">
                    <span id="cfg-gcal-current-color-dot" class="gcal-color-dot" aria-hidden="true"></span>
                    <select id="cfg-gcal-id">
                      <option value="primary">Agenda principal</option>
                    </select>
                  </div>
                  <div id="cfg-gcal-color-editor" class="gcal-color-editor">
                    <span class="gcal-color-editor-label">Cor da agenda selecionada:</span>
                    <div id="cfg-gcal-color-swatches" class="color-swatches" role="group" aria-label="Alterar cor da agenda selecionada">
                      <button type="button" class="color-swatch" data-gcal-edit-color="#134a31" aria-label="Verde VernaPsi" aria-pressed="false" style="background:#134a31;"></button>
                      <button type="button" class="color-swatch" data-gcal-edit-color="#1f6f5b" aria-label="Verde consultório" aria-pressed="false" style="background:#1f6f5b;"></button>
                      <button type="button" class="color-swatch" data-gcal-edit-color="#2563eb" aria-label="Azul" aria-pressed="false" style="background:#2563eb;"></button>
                      <button type="button" class="color-swatch" data-gcal-edit-color="#4f46e5" aria-label="Índigo" aria-pressed="false" style="background:#4f46e5;"></button>
                      <button type="button" class="color-swatch" data-gcal-edit-color="#7c3aed" aria-label="Violeta" aria-pressed="false" style="background:#7c3aed;"></button>
                      <button type="button" class="color-swatch" data-gcal-edit-color="#d97706" aria-label="Âmbar" aria-pressed="false" style="background:#d97706;"></button>
                      <button type="button" class="color-swatch" data-gcal-edit-color="#c2410c" aria-label="Terracota" aria-pressed="false" style="background:#c2410c;"></button>
                      <button type="button" class="color-swatch" data-gcal-edit-color="#475569" aria-label="Grafite" aria-pressed="false" style="background:#475569;"></button>
                    </div>
                  </div>
                  <div id="cfg-gcal-color-msg" class="alert" style="margin-top:8px;margin-bottom:0;"></div>
                </div>

                <div class="gcal-dedicated-box">
                  <div class="gcal-dedicated-head">
                    <span class="gcal-dedicated-title">Criar agenda exclusiva para pacientes</span>
                    <span class="item-meta" style="font-size:0.8rem;">Cria uma agenda secundária no Google Calendar separada da sua agenda pessoal, com privacidade privada e lembretes de 30 e 10 min antes.</span>
                  </div>
                  <div id="cfg-gcal-dedicated-msg" class="alert" style="margin-bottom:0;"></div>
                  <div class="grid-2" style="align-items:end;">
                    <div class="field">
                      <label for="cfg-gcal-new-name">Nome da nova agenda</label>
                      <input id="cfg-gcal-new-name" type="text" maxlength="100" value="Atendimentos — Consultório" placeholder="Atendimentos — Consultório" />
                    </div>
                    <div class="field">
                      <label>Cor na lista de agendas</label>
                      <div class="color-swatches" role="group" aria-label="Cor da agenda dedicada">
                        <button type="button" class="color-swatch active" data-gcal-color="#134a31" aria-label="Verde VernaPsi" aria-pressed="true" style="background:#134a31;"></button>
                        <button type="button" class="color-swatch" data-gcal-color="#1f6f5b" aria-label="Verde consultório" aria-pressed="false" style="background:#1f6f5b;"></button>
                        <button type="button" class="color-swatch" data-gcal-color="#2563eb" aria-label="Azul" aria-pressed="false" style="background:#2563eb;"></button>
                        <button type="button" class="color-swatch" data-gcal-color="#4f46e5" aria-label="Índigo" aria-pressed="false" style="background:#4f46e5;"></button>
                        <button type="button" class="color-swatch" data-gcal-color="#7c3aed" aria-label="Violeta" aria-pressed="false" style="background:#7c3aed;"></button>
                        <button type="button" class="color-swatch" data-gcal-color="#d97706" aria-label="Âmbar" aria-pressed="false" style="background:#d97706;"></button>
                        <button type="button" class="color-swatch" data-gcal-color="#c2410c" aria-label="Terracota" aria-pressed="false" style="background:#c2410c;"></button>
                        <button type="button" class="color-swatch" data-gcal-color="#475569" aria-label="Grafite" aria-pressed="false" style="background:#475569;"></button>
                      </div>
                    </div>
                  </div>
                  <div style="display:flex;justify-content:flex-start;">
                    <button id="cfg-gcal-create-dedicated-btn" class="btn btn-secondary btn-sm" type="button">Criar agenda exclusiva</button>
                  </div>
                </div>

                <div style="margin-bottom:14px;">
                  <label style="display:block;font-size:0.82rem;font-weight:600;color:var(--muted);margin-bottom:6px;">Lembretes do evento</label>
                  <div style="display:flex;flex-wrap:wrap;gap:14px;margin-bottom:8px;">
                    <label class="day-toggle">
                      <input id="cfg-rem-default" type="radio" name="cfg-rem-mode" value="default" checked />
                      <span>Usar padrão do calendário</span>
                    </label>
                    <label class="day-toggle">
                      <input id="cfg-rem-custom" type="radio" name="cfg-rem-mode" value="custom" />
                      <span>Personalizar lembretes</span>
                    </label>
                  </div>
                  <div id="cfg-rem-custom-box" class="hidden" style="padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--surface);">
                    <div id="cfg-rem-list" class="list" style="margin-bottom:8px;"></div>
                    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                      <button id="cfg-rem-add-btn" class="btn btn-secondary btn-sm" type="button">+ Adicionar lembrete</button>
                      <span class="item-meta" style="font-size:0.78rem;">Até 5 lembretes. Se a lista ficar vazia, nenhum lembrete será enviado.</span>
                    </div>
                  </div>
                </div>

                <div class="list">
                  <label class="check-row">
                    <input id="cfg-invite-patient" type="checkbox" />
                    <div>
                      <div>Convidar paciente por e-mail no evento do Google Calendar</div>
                      <div class="item-meta" style="font-weight:400;font-size:0.8rem;">Aplica-se apenas quando o paciente tiver um e-mail cadastrado. Se desmarcado, o evento e o link do Google Meet continuam sendo criados normalmente e o paciente recebe apenas a confirmação em português por e-mail.</div>
                    </div>
                  </label>
                  <label class="check-row">
                    <input id="cfg-meet" type="checkbox" />
                    <span>Gerar link do Google Meet automaticamente em consultas online</span>
                  </label>
                </div>
              </div>
            </div>

            <div id="cfg-pane-finance" class="form-block hidden" style="margin-bottom:0;">
              <h3 class="form-block-title">Valores e Pix</h3>
              <p class="item-meta" style="margin:0 0 12px;">Defina o valor padrão da sessão e os dados da sua chave Pix para gerar QR Codes e cobranças sem taxas.</p>
              <div class="grid-2">
                <div class="field">
                  <label for="cfg-default-price">Valor padrão da sessão em R$</label>
                  <input id="cfg-default-price" type="text" inputmode="numeric" spellcheck="false" placeholder="Ex.: 150,00" />
                </div>
                <div class="field">
                  <label for="cfg-pix-key-type">Tipo de chave Pix</label>
                  <select id="cfg-pix-key-type">
                    <option value="">Não informado</option>
                    <option value="CPF">CPF</option>
                    <option value="CNPJ">CNPJ</option>
                    <option value="EMAIL">E-mail</option>
                    <option value="PHONE">Telefone</option>
                    <option value="RANDOM">Chave aleatória</option>
                  </select>
                </div>
                <div class="field">
                  <label for="cfg-pix-key">Chave Pix</label>
                  <input id="cfg-pix-key" type="text" maxlength="140" spellcheck="false" placeholder="Digite sua chave Pix" />
                </div>
                <div class="field">
                  <label for="cfg-pix-name">Nome do recebedor</label>
                  <input id="cfg-pix-name" type="text" maxlength="60" placeholder="Nome exibido no banco" />
                </div>
                <div class="field">
                  <label for="cfg-pix-city">Cidade do recebedor</label>
                  <input id="cfg-pix-city" type="text" maxlength="40" placeholder="Ex.: Sao Paulo" />
                </div>
              </div>
              <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
                <label class="check-row">
                  <input id="cfg-charge-no-show" type="checkbox" />
                  <div>
                    <div>Cobrar faltas (Não compareceu) por padrão</div>
                    <div class="item-meta" style="font-weight:400;font-size:0.8rem;">Quando desmarcado, sessões marcadas como falta são isentas automaticamente no financeiro.</div>
                  </div>
                </label>
              </div>
            </div>

            <div id="cfg-pane-evo-templates" class="form-block hidden" style="margin-bottom:0;">
              <div class="section-header" style="margin-bottom:12px;">
                <div>
                  <h3 class="form-block-title" style="margin:0;">Modelos de evolução clínica</h3>
                  <p class="item-meta" style="margin:2px 0 0;">Estruturas prontas (Livre, SOAP, TCC) e modelos próprios para agilizar o registro das sessões.</p>
                </div>
                <button id="evo-tpl-new-btn" class="btn btn-primary btn-sm" type="button">+ Novo modelo</button>
              </div>
              <div id="evo-tpl-list" class="list"></div>
            </div>

            <div id="cfg-pane-documents" class="form-block hidden" style="margin-bottom:0;">
              <div class="section-header" style="margin-bottom:12px;">
                <div>
                  <h3 class="form-block-title" style="margin:0;">Modelos de documento</h3>
                  <p class="item-meta" style="margin:2px 0 0;">Textos-base de declarações, atestados, relatórios, laudos e pareceres (Res. CFP 06/2019)</p>
                </div>
                <button id="doc-tpl-new-btn" class="btn btn-primary btn-sm" type="button">+ Novo modelo</button>
              </div>
              <div id="doc-tpl-list" class="list"></div>
            </div>

            <div id="cfg-pane-letterhead" class="form-block hidden" style="margin-bottom:0;">
              <div class="section-header" style="margin-bottom:14px;">
                <div>
                  <h3 class="form-block-title" style="margin:0;">Papel timbrado</h3>
                  <p class="item-meta" style="margin:2px 0 0;">Personalize o cabeçalho, logo, assinatura e rodapé aplicados em documentos CFP, evoluções impressas e recibos.</p>
                </div>
              </div>

              <div id="lh-error" class="alert alert-error"></div>
              <div id="lh-ok" class="alert alert-ok"></div>

              <div class="lh-editor-grid">
                <div class="lh-controls-col">
                  <div class="lh-section">
                    <div class="lh-section-label">Modelo de cabeçalho</div>
                    <div class="lh-layout-cards" role="radiogroup" aria-label="Modelo de cabeçalho do papel timbrado">
                      <button id="lh-layout-classic" class="lh-layout-card active" type="button" data-lh-layout="classic" aria-pressed="true">
                        <span class="lh-mini-wire lh-mini-classic" aria-hidden="true">
                          <span class="lh-mw-logo"></span>
                          <span class="lh-mw-line lh-mw-w60"></span>
                          <span class="lh-mw-line lh-mw-w40"></span>
                          <span class="lh-mw-rule"></span>
                        </span>
                        <span class="lh-layout-name">Clássico centralizado</span>
                      </button>
                      <button id="lh-layout-editorial" class="lh-layout-card" type="button" data-lh-layout="editorial" aria-pressed="false">
                        <span class="lh-mini-wire lh-mini-editorial" aria-hidden="true">
                          <span class="lh-mw-row">
                            <span class="lh-mw-logo"></span>
                            <span class="lh-mw-col">
                              <span class="lh-mw-line lh-mw-w80"></span>
                              <span class="lh-mw-line lh-mw-w55"></span>
                            </span>
                          </span>
                          <span class="lh-mw-rule"></span>
                        </span>
                        <span class="lh-layout-name">Editorial lateral</span>
                      </button>
                      <button id="lh-layout-minimal" class="lh-layout-card" type="button" data-lh-layout="minimal" aria-pressed="false">
                        <span class="lh-mini-wire lh-mini-minimal" aria-hidden="true">
                          <span class="lh-mw-line lh-mw-w70"></span>
                          <span class="lh-mw-line lh-mw-w45"></span>
                          <span class="lh-mw-rule lh-mw-rule-short"></span>
                        </span>
                        <span class="lh-layout-name">Minimalista tipográfico</span>
                      </button>
                    </div>
                  </div>

                  <div class="lh-section">
                    <div class="lh-section-label">Cor de destaque na folha</div>
                    <div class="lh-color-swatches" role="radiogroup" aria-label="Cor de destaque do papel timbrado">
                      <button id="lh-color-green" class="lh-color-btn active" type="button" data-lh-color="green" aria-pressed="true">
                        <span class="lh-color-dot" style="background:#134a31;" aria-hidden="true"></span>
                        <span>Verde VernaPsi</span>
                      </button>
                      <button id="lh-color-graphite" class="lh-color-btn" type="button" data-lh-color="graphite" aria-pressed="false">
                        <span class="lh-color-dot" style="background:#27272a;" aria-hidden="true"></span>
                        <span>Grafite neutro</span>
                      </button>
                      <button id="lh-color-navy" class="lh-color-btn" type="button" data-lh-color="navy" aria-pressed="false">
                        <span class="lh-color-dot" style="background:#1e3a5f;" aria-hidden="true"></span>
                        <span>Azul marinho</span>
                      </button>
                    </div>
                  </div>

                  <div class="lh-section">
                    <div class="lh-section-label">Tamanho da fonte do documento</div>
                    <div class="lh-scale-pills" role="radiogroup" aria-label="Tamanho da fonte do documento">
                      <button id="lh-font-10pt" class="lh-scale-pill" type="button" data-lh-font-size="10pt" aria-pressed="false">10pt · Compacta</button>
                      <button id="lh-font-11pt" class="lh-scale-pill active" type="button" data-lh-font-size="11pt" aria-pressed="true">11pt · Padrão</button>
                      <button id="lh-font-12pt" class="lh-scale-pill" type="button" data-lh-font-size="12pt" aria-pressed="false">12pt · Confortável</button>
                      <button id="lh-font-13pt" class="lh-scale-pill" type="button" data-lh-font-size="13pt" aria-pressed="false">13pt · Grande</button>
                    </div>
                  </div>

                  <div class="lh-section">
                    <div class="lh-section-head">
                      <span class="lh-section-label" style="margin:0;">Logo do consultório</span>
                      <label class="day-toggle" for="lh-show-logo">
                        <input id="lh-show-logo" type="checkbox" checked />
                        <span>Exibir logo</span>
                      </label>
                    </div>
                    <div class="lh-asset-row">
                      <div class="lh-checkerboard lh-logo-preview-box">
                        <img id="lh-logo-preview-img" class="hidden" src="" alt="Prévia da logo do consultório" />
                        <span id="lh-logo-empty" class="lh-asset-empty">Sem logo</span>
                      </div>
                      <div class="lh-asset-controls">
                        <div class="lh-asset-actions">
                          <input id="lh-logo-file" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" />
                          <button id="lh-logo-upload-btn" class="btn btn-secondary btn-sm" type="button">Enviar logo</button>
                          <button id="lh-logo-remove-btn" class="btn btn-secondary btn-sm hidden" type="button">Remover</button>
                        </div>
                        <div class="lh-scale-row">
                          <span class="item-meta" style="font-size:0.78rem;">Tamanho:</span>
                          <div class="lh-scale-pills" role="group" aria-label="Tamanho da logo">
                            <button id="lh-scale-sm" class="lh-scale-pill" type="button" data-lh-scale="sm">Pequena</button>
                            <button id="lh-scale-md" class="lh-scale-pill active" type="button" data-lh-scale="md">Média</button>
                            <button id="lh-scale-lg" class="lh-scale-pill" type="button" data-lh-scale="lg">Grande</button>
                          </div>
                        </div>
                        <label class="check-row" style="margin-top:4px;font-size:0.83rem;">
                          <input id="lh-show-watermark" type="checkbox" />
                          <span>Marca d'água sutil no centro da folha</span>
                        </label>
                        <div class="item-meta" style="font-size:0.75rem;">PNG com fundo transparente, JPEG ou WebP até 5 MB.</div>
                      </div>
                    </div>
                  </div>

                  <div class="lh-section">
                    <div class="lh-section-head">
                      <span class="lh-section-label" style="margin:0;">Assinatura digitalizada (opcional)</span>
                      <label class="day-toggle" for="lh-show-signature">
                        <input id="lh-show-signature" type="checkbox" checked />
                        <span>Exibir acima da linha</span>
                      </label>
                    </div>
                    <div class="lh-asset-row">
                      <div class="lh-checkerboard lh-sig-preview-box">
                        <img id="lh-sig-preview-img" class="hidden" src="" alt="Prévia da assinatura digitalizada" />
                        <span id="lh-sig-empty" class="lh-asset-empty">Sem assinatura</span>
                      </div>
                      <div class="lh-asset-controls">
                        <div class="lh-asset-actions">
                          <input id="lh-sig-file" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" />
                          <button id="lh-sig-upload-btn" class="btn btn-secondary btn-sm" type="button">Enviar assinatura</button>
                          <button id="lh-sig-remove-btn" class="btn btn-secondary btn-sm hidden" type="button">Remover</button>
                        </div>
                        <div class="item-meta" style="font-size:0.75rem;line-height:1.45;">Imagem visual para impressão e PDF; não substitui certificado digital ICP-Brasil quando exigido.</div>
                      </div>
                    </div>
                  </div>

                  <div class="lh-section">
                    <div class="lh-section-label">Cabeçalho e rodapé</div>
                    <div class="grid-2" style="gap:12px;">
                      <div class="field">
                        <label for="lh-header-name">Nome profissional no timbre</label>
                        <input id="lh-header-name" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Usa seu nome profissional se vazio" />
                      </div>
                      <div class="field">
                        <label for="lh-header-crp">CRP</label>
                        <input id="lh-header-crp" type="text" maxlength="40" spellcheck="false" placeholder="Ex.: 08/12345" />
                      </div>
                    </div>
                    <div class="field" style="margin-top:10px;">
                      <label for="lh-header-specialty">Especialidade ou abordagem</label>
                      <input id="lh-header-specialty" type="text" maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Psicologia Clínica · Terapia Cognitivo-Comportamental" />
                    </div>
                    <div class="grid-2" style="gap:12px;margin-top:10px;">
                      <div class="field">
                        <label for="lh-header-contact">Contatos no cabeçalho</label>
                        <input id="lh-header-contact" type="text" maxlength="200" spellcheck="false" placeholder="Telefone, e-mail profissional ou site" />
                      </div>
                      <div class="field">
                        <label for="lh-header-address">Endereço / Cidade-UF</label>
                        <input id="lh-header-address" type="text" maxlength="240" lang="pt-BR" spellcheck="true" placeholder="Rua, sala, bairro · Cidade/UF" />
                      </div>
                    </div>
                    <div class="field" style="margin-top:10px;">
                      <div class="cfg-field-head">
                        <label for="lh-footer-text">Texto de rodapé (opcional)</label>
                        <span id="lh-footer-count" class="cfg-char-count">0/240</span>
                      </div>
                      <textarea id="lh-footer-text" rows="2" maxlength="240" lang="pt-BR" spellcheck="true" placeholder="Ex.: Documento confidencial — uso exclusivo para fins psicológicos conforme Res. CFP nº 06/2019."></textarea>
                    </div>
                    <label class="day-toggle" for="lh-apply-receipts" style="margin-top:12px;">
                      <input id="lh-apply-receipts" type="checkbox" checked />
                      <span>Aplicar timbre também nos recibos do Financeiro</span>
                    </label>
                  </div>

                  <div class="lh-actions-bar">
                    <button id="lh-save-btn" class="btn btn-primary" type="button">Salvar papel timbrado</button>
                  </div>
                </div>

                <div class="lh-preview-col">
                  <div class="lh-preview-toolbar">
                    <div class="lh-preview-pills" role="group" aria-label="Tipo de documento na prévia">
                      <button id="lh-prev-mode-doc" class="lh-scale-pill active" type="button" data-lh-preview="doc">Documento CFP</button>
                      <button id="lh-prev-mode-evo" class="lh-scale-pill" type="button" data-lh-preview="evo">Evolução clínica</button>
                    </div>
                    <button id="lh-test-print-btn" class="btn btn-secondary btn-sm" type="button">Testar impressão</button>
                  </div>
                  <div class="lh-a4-stage">
                    <div id="lh-a4-preview" class="lh-a4-frame"></div>
                  </div>
                </div>
              </div>
            </div>

            <div id="cfg-pane-sessions" class="form-block hidden" style="margin-bottom:0;">
              <div class="section-header" style="margin-bottom:10px;">
                <div>
                  <h3 class="form-block-title" style="margin:0;">Sessões ativas</h3>
                  <p class="item-meta" style="margin:2px 0 0;">Dispositivos e navegadores conectados à sua conta neste momento.</p>
                </div>
                <button id="cfg-revoke-other-sessions-btn" class="btn btn-secondary btn-sm" type="button">Encerrar todas as outras sessões</button>
              </div>
              <p class="session-policy-note">Por segurança, sessões sem atividade por 24 horas ou abertas há mais de 7 dias são encerradas automaticamente.</p>
              <div id="cfg-sessions-msg" class="alert"></div>
              <div id="cfg-sessions-list" class="list"></div>
            </div>

            <div id="settings-footer" class="settings-footer">
              <button id="save-settings-btn" class="btn btn-primary" type="submit">Salvar alterações</button>
            </div>
          </form>
        </div>
      </section>
    </div>

    <nav id="mobile-bottom-nav" class="mobile-bottom-nav" aria-label="Navegação principal mobile">
      <a class="${mbnCls('overview')}" data-tab="overview" href="/painel">
        <span class="mbn-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
        </span>
        <span>Meu Dia</span>
      </a>
      <a class="${mbnCls('agenda')}" data-tab="agenda" href="/painel/agenda">
        <span class="mbn-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </span>
        <span>Agenda</span>
      </a>
      <a class="${mbnCls('patients')}" data-tab="patients" href="/painel/pacientes">
        <span class="mbn-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </span>
        <span>Pacientes</span>
      </a>
      <a class="${mbnCls('finance')}" data-tab="finance" href="/painel/financeiro">
        <span class="mbn-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
        </span>
        <span>Financeiro</span>
      </a>
      <button id="mbn-more-btn" class="${mbnMoreCls}" type="button" aria-label="Mais opções">
        <span class="mbn-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
          <span id="mbn-more-badge" class="mbn-dot${pendingRequestsCount > 0 ? '' : ' hidden'}" aria-hidden="true"></span>
        </span>
        <span>Mais</span>
      </button>
    </nav>
  </div>

  <!-- MODAL: DETALHE DA CONSULTA -->
  <div id="appt-detail-modal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Detalhes da consulta</h2>
        <button id="ad-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="ad-error" class="alert alert-error"></div>
      <div id="ad-summary" class="ad-summary"></div>
      <div id="ad-presession" class="presession-box hidden"></div>
      <div id="ad-body" class="ad-sections"></div>
      <div class="ad-section">
        <button id="ad-transcript-toggle" class="ad-transcript-toggle" type="button" aria-expanded="false">
          <span>Transcrição / Conteúdo da sessão</span>
          <span style="display:inline-flex;align-items:center;gap:6px;">
            <span id="ad-transcript-badge" class="badge">Vazia</span>
            <svg class="ad-transcript-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </button>
        <div id="ad-transcript-panel" class="ad-transcript-panel">
          <div class="ad-transcript-inner">
            <div class="ad-transcript-tools">
              <span class="item-meta" style="font-size:0.78rem;">Conteúdo salvo de forma criptografada nesta consulta.</span>
              <button id="ad-transcript-upload-btn" class="btn btn-secondary btn-sm" type="button">Carregar .txt / .vtt</button>
              <input id="ad-transcript-file" class="hidden" type="file" accept=".txt,.vtt,text/plain,text/vtt" />
            </div>
            <label for="ad-transcript-input" class="ad-transcript-label">Transcrição ou notas da sessão</label>
            <textarea id="ad-transcript-input" class="ad-transcript-textarea privacy-blur" rows="6" maxlength="120000" lang="pt-BR" spellcheck="true" placeholder="Cole aqui a transcrição ou notas brutas desta sessão..."></textarea>
            <div id="ad-transcript-msg" class="alert" style="margin-bottom:0;"></div>
            <div class="ad-actions-row">
              <button id="ad-transcript-save-btn" class="btn btn-primary btn-sm" type="button">Salvar transcrição</button>
              <button id="ad-transcript-to-evo-btn" class="btn btn-secondary btn-sm" type="button">Enviar para evolução clínica</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: CONFIRMAÇÃO DE AÇÃO SOBRE CONSULTA -->
  <div id="confirm-action-modal" class="modal-backdrop confirm-layer hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="cm-title" class="section-title">Confirmar ação</h2>
        <button id="cm-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="cm-error" class="alert alert-error"></div>
      <div id="cm-summary" class="confirm-summary-box"></div>
      <p id="cm-desc" class="item-meta" style="margin:0 0 12px;"></p>
      <div id="cm-reason-wrap" class="field hidden" style="margin-bottom:14px;">
        <label for="cm-reason">Motivo da recusa (opcional)</label>
        <textarea id="cm-reason" rows="2" maxlength="300" lang="pt-BR" spellcheck="true" placeholder="Ex.: Imprevisto neste horário, escolha outro dia pelo link."></textarea>
      </div>
      <div class="modal-actions" style="margin-top:14px;">
        <button id="cm-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
        <button id="cm-confirm-btn" class="btn btn-primary" type="button">Confirmar</button>
      </div>
    </div>
  </div>

  <!-- MODAL: COBRANÇA VIA PIX -->
  <div id="pix-charge-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Cobrança via Pix</h2>
        <button id="px-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="px-error" class="alert alert-error"></div>
      <div id="px-success" class="alert alert-ok"></div>
      <div id="px-summary" class="confirm-summary-box"></div>
      <div class="pix-qr-box">
        <img id="px-qr-img" class="pix-qr-img" width="220" height="220" decoding="async" alt="QR Code Pix" />
        <label for="px-brcode" style="font-size:0.82rem;font-weight:700;color:var(--muted);align-self:flex-start;">Código Pix Copia e Cola</label>
        <textarea id="px-brcode" class="pix-code-box" rows="3" spellcheck="false" readonly></textarea>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="px-copy-btn" class="btn btn-primary" type="button">Copiar código Pix</button>
        <a id="px-wa-btn" class="btn btn-secondary" href="#" target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
        <button id="px-email-btn" class="btn btn-secondary" type="button">Enviar cobrança por e-mail</button>
      </div>
    </div>
  </div>

  <!-- MODAL: MARCAR COMO PAGO -->
  <div id="pay-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Registrar pagamento</h2>
        <button id="pay-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="pay-error" class="alert alert-error"></div>
      <div id="pay-summary" class="confirm-summary-box"></div>
      <div class="field" style="margin-bottom:12px;">
        <label for="pay-method">Forma de pagamento</label>
        <select id="pay-method">
          <option value="PIX">Pix</option>
          <option value="CARD">Cartão</option>
          <option value="CASH">Dinheiro</option>
          <option value="TRANSFER">Transferência</option>
        </select>
      </div>
      <div class="field" style="margin-bottom:14px;">
        <label for="pay-notes">Observação (opcional)</label>
        <textarea id="pay-notes" rows="2" maxlength="300" lang="pt-BR" spellcheck="true" placeholder="Ex.: Comprovante recebido pelo WhatsApp."></textarea>
      </div>
      <div class="modal-actions">
        <button id="pay-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
        <button id="pay-confirm-btn" class="btn btn-primary" type="button">Confirmar pagamento</button>
      </div>
    </div>
  </div>

  <!-- MODAL: RECIBO DA SESSÃO -->
  <div id="receipt-modal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="section-header no-print" style="margin-bottom:12px;">
        <h2 class="section-title">Recibo de atendimento</h2>
        <button id="rc-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <table class="lh-print-shell">
        <thead><tr><td><div class="lh-print-spacer-top" aria-hidden="true"></div></td></tr></thead>
        <tbody><tr><td class="lh-print-body-cell">
          <div id="receipt-printable" class="receipt-sheet">
            <div id="rc-lh-header" class="lh-receipt-head-slot"></div>
            <div id="rc-default-header" class="receipt-header">
              <img class="receipt-brand-logo" src="/vernapsilogo2.png?v=2" width="92" height="52" decoding="async" alt="VernaPsi" />
              <h3 style="margin:0 0 4px;color:var(--primary);font-size:1.15rem;">Recibo de Sessão de Psicologia</h3>
              <div id="rc-prof-name" style="font-weight:700;"></div>
              <div id="rc-prof-crp" class="item-meta"></div>
            </div>
            <div id="rc-title-bar" class="lh-doc-title-bar hidden">
              <h3>Recibo de Sessão de Psicologia</h3>
            </div>
            <div class="receipt-row"><span>Paciente</span><strong id="rc-patient-name"></strong></div>
            <div class="receipt-row"><span>CPF do paciente</span><strong id="rc-patient-cpf"></strong></div>
            <div class="receipt-row"><span>Data da sessão</span><strong id="rc-session-date"></strong></div>
            <div class="receipt-row"><span>Valor pago</span><strong id="rc-amount" style="color:var(--primary);"></strong></div>
            <div class="receipt-row"><span>Forma de pagamento</span><strong id="rc-method"></strong></div>
            <div class="receipt-row" style="border-bottom:none;"><span>Data do pagamento</span><strong id="rc-paid-at"></strong></div>
            <div id="rc-lh-signature" class="lh-receipt-sig-slot"></div>
            <div id="rc-lh-footer" class="receipt-footer-brand">Emitido via VernaPsi</div>
          </div>
        </td></tr></tbody>
        <tfoot><tr><td><div class="lh-print-spacer-bottom" aria-hidden="true"></div></td></tr></tfoot>
      </table>
      <div class="no-print modal-actions" style="margin-top:14px;">
        <button id="rc-print-btn" class="btn btn-primary" type="button">Imprimir / Salvar PDF</button>
      </div>
    </div>
  </div>

  <!-- MODAL: EDITOR DE MODELO DE DOCUMENTO -->
  <div id="doc-template-modal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="dtpl-modal-title" class="section-title">Novo modelo de documento</h2>
        <button id="dtpl-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="dtpl-error" class="alert alert-error"></div>
      <div class="grid-2" style="margin-bottom:12px;">
        <div class="field">
          <label for="dtpl-title">Título do modelo *</label>
          <input id="dtpl-title" type="text" maxlength="140" lang="pt-BR" spellcheck="true" placeholder="Ex.: Declaração de comparecimento" />
        </div>
        <div class="field">
          <label for="dtpl-category">Categoria</label>
          <select id="dtpl-category">
            <option value="ATESTADO">Atestado psicológico</option>
            <option value="DECLARACAO_ACOMPANHAMENTO">Declaração de acompanhamento</option>
            <option value="DECLARACAO_COMPARECIMENTO">Declaração de comparecimento</option>
            <option value="LAUDO">Laudo psicológico</option>
            <option value="RELATORIO">Relatório multiprofissional</option>
            <option value="OUTRO">Outro documento</option>
          </select>
        </div>
      </div>
      <div class="field" style="margin-bottom:12px;">
        <label for="dtpl-body">Texto-base do documento *</label>
        <textarea id="dtpl-body" rows="10" maxlength="30000" lang="pt-BR" spellcheck="true" placeholder="Escreva o texto do modelo usando as variáveis abaixo..."></textarea>
        <div class="doc-var-chips">
          <span class="item-meta" style="font-size:0.76rem;align-self:center;">Inserir variável:</span>
          <button class="doc-var-btn" type="button" data-insert-var="{{paciente_nome}}">Nome do paciente</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{paciente_cpf}}">CPF</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{paciente_idade}}">Idade</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{profissional_nome}}">Profissional</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{profissional_crp}}">CRP</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{data_hoje}}">Data de hoje</button>
        </div>
      </div>
      <div class="modal-actions">
        <button id="dtpl-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
        <button id="dtpl-save-btn" class="btn btn-primary" type="button">Salvar modelo</button>
      </div>
    </div>
  </div>

  <!-- MODAL: VISUALIZAR E IMPRIMIR DOCUMENTO (FOLHA A4 REAL — RASCUNHO OU EMITIDO) -->
  <div id="doc-view-modal" class="modal-backdrop hidden">
    <div class="modal-card modal-card-a4">
      <div class="section-header no-print dv-modal-topbar">
        <div>
          <h2 id="dv-modal-heading" class="section-title">Visualização A4 do documento</h2>
          <p id="dv-modal-sub" class="item-meta" style="margin:2px 0 0;font-size:0.78rem;">Prévia fiel do papel timbrado pronto para impressão ou PDF.</p>
        </div>
        <div class="dv-topbar-controls">
          <div class="lh-scale-pills" role="group" aria-label="Ajustar tamanho da fonte na folha">
            <button class="lh-scale-pill" type="button" data-dv-font-size="10pt">10pt</button>
            <button class="lh-scale-pill active" type="button" data-dv-font-size="11pt">11pt</button>
            <button class="lh-scale-pill" type="button" data-dv-font-size="12pt">12pt</button>
            <button class="lh-scale-pill" type="button" data-dv-font-size="13pt">13pt</button>
          </div>
          <button id="dv-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
        </div>
      </div>
      <div id="dv-warnings-bar" class="dv-warnings-bar no-print hidden" role="note"></div>
      <div class="lh-a4-modal-stage">
        <table class="lh-print-shell">
          <thead><tr><td><div class="lh-print-spacer-top" aria-hidden="true"></div></td></tr></thead>
          <tbody><tr><td class="lh-print-body-cell">
            <div id="dv-sheet" class="doc-print-sheet lh-sheet">
              <div id="dv-lh-watermark" class="lh-watermark hidden" aria-hidden="true"></div>
              <div id="dv-lh-header" class="lh-header-slot"></div>
              <div class="doc-print-title-block">
                <div id="dv-prof-name" class="hidden"></div>
                <div id="dv-prof-crp" class="hidden"></div>
                <h3 id="dv-doc-title" class="lh-doc-title"></h3>
                <div id="dv-doc-cat" class="lh-doc-subtitle hidden"></div>
              </div>
              <div id="dv-doc-body" class="doc-print-body"></div>
              <div class="doc-print-signature lh-signature-block">
                <div id="dv-sign-img-wrap" class="lh-sig-img-wrap hidden">
                  <img id="dv-sign-img" class="lh-sig-img" src="" alt="Assinatura profissional" />
                </div>
                <div id="dv-sign-space" class="lh-sig-space" aria-hidden="true"></div>
                <div class="lh-sig-rule" aria-hidden="true"></div>
                <strong id="dv-sign-name" class="lh-sig-name"></strong>
                <div id="dv-sign-crp" class="lh-sig-crp"></div>
              </div>
              <div id="dv-lh-footer-wrap" class="lh-sheet-footer-block">
                <div class="lh-footer-issued">Emitido em <span id="dv-issued-date"></span></div>
                <div id="dv-lh-footer" class="lh-footer-custom hidden"></div>
              </div>
            </div>
          </td></tr></tbody>
          <tfoot><tr><td><div class="lh-print-spacer-bottom" aria-hidden="true"></div></td></tr></tfoot>
        </table>
      </div>
      <div class="no-print modal-actions" style="margin-top:14px;">
        <button id="dv-print-btn" class="btn btn-primary" type="button">Imprimir / Salvar PDF</button>
        <button id="dv-issue-save-btn" class="btn btn-primary hidden" type="button">Emitir e salvar</button>
      </div>
    </div>
  </div>

  <!-- MODAL: IMPRESSÃO TIMBRADA (EVOLUÇÕES / PRÉVIA A4) -->
  <div id="letterhead-print-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="lpm-title">
    <div class="modal-card modal-card-wide">
      <div class="section-header no-print" style="margin-bottom:12px;">
        <h2 id="lpm-title" class="section-title">Pré-visualização de impressão</h2>
        <button id="lpm-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <div id="lpm-sheet-host"></div>
      <div class="no-print modal-actions" style="margin-top:14px;">
        <button id="lpm-cancel-btn" class="btn btn-secondary" type="button">Fechar</button>
        <button id="lpm-print-btn" class="btn btn-primary" type="button">Imprimir / Salvar PDF</button>
      </div>
    </div>
  </div>

  <!-- MODAL: LINK DE PRÉ-CADASTRO / ANAMNESE -->
  <div id="intake-link-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Link de pré-cadastro e anamnese</h2>
        <button id="il-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="il-error" class="alert alert-error"></div>
      <p class="item-meta" style="margin:0 0 12px;">Envie este link único ao paciente para preenchimento seguro de CPF, endereço, contato de emergência e anamnese inicial. <span id="il-expires">Expira em 7 dias.</span></p>
      <div class="field" style="margin-bottom:12px;">
        <label for="il-url">Link exclusivo</label>
        <input id="il-url" type="text" spellcheck="false" readonly />
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="il-copy-btn" class="btn btn-primary" type="button">Copiar link</button>
        <a id="il-wa-btn" class="btn btn-secondary" href="#" target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
      </div>
    </div>
  </div>

  <!-- MODAL: FECHAMENTO MENSAL AGRUPADO (PIX) -->
  <div id="monthly-closing-modal" class="modal-backdrop hidden">
    <div class="modal-card modal-card-closing">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Fechamento mensal (Pix)</h2>
        <button id="mc-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="mc-error" class="alert alert-error"></div>
      <div id="mc-success" class="alert alert-ok"></div>
      <div class="mc-form-stack">
        <div class="field">
          <label for="mc-patient">Paciente *</label>
          <select id="mc-patient">
            <option value="">Selecione...</option>
          </select>
        </div>
        <div class="field">
          <label for="mc-month-select">Competência *</label>
          <div class="mc-period-grid">
            <select id="mc-month-select" aria-label="Mês de competência">
              <option value="01">Janeiro</option>
              <option value="02">Fevereiro</option>
              <option value="03">Março</option>
              <option value="04">Abril</option>
              <option value="05">Maio</option>
              <option value="06">Junho</option>
              <option value="07">Julho</option>
              <option value="08">Agosto</option>
              <option value="09">Setembro</option>
              <option value="10">Outubro</option>
              <option value="11">Novembro</option>
              <option value="12">Dezembro</option>
            </select>
            <select id="mc-year-select" aria-label="Ano de competência"></select>
          </div>
        </div>
      </div>
      <label class="check-row" style="margin-bottom:12px;">
        <input id="mc-include-noshow" type="checkbox" />
        <span>Incluir faltas pendentes no fechamento</span>
      </label>
      <button id="mc-generate-btn" class="btn btn-primary" style="width:100%;margin-bottom:12px;" type="button">Gerar cobrança consolidada</button>

      <div id="mc-result" class="hidden" style="border-top:1px solid var(--border);padding-top:12px;">
        <div id="mc-summary" class="confirm-summary-box"></div>
        <div class="pix-qr-box">
          <img id="mc-qr-img" class="pix-qr-img" width="200" height="200" decoding="async" alt="QR Code Pix Consolidado" />
          <label for="mc-brcode" style="font-size:0.82rem;font-weight:700;color:var(--muted);align-self:flex-start;">Pix Copia e Cola</label>
          <textarea id="mc-brcode" class="pix-code-box" rows="3" spellcheck="false" readonly></textarea>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button id="mc-copy-btn" class="btn btn-secondary" type="button">Copiar código Pix</button>
          <a id="mc-wa-btn" class="btn btn-secondary" href="#" target="_blank" rel="noopener noreferrer">Enviar resumo no WhatsApp</a>
          <button id="mc-pay-all-btn" class="btn btn-primary" type="button">Dar baixa em todas como pagas</button>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: EDITOR DE MODELO DE EVOLUÇÃO -->
  <div id="evo-tpl-modal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="etpl-modal-title" class="section-title">Novo modelo de evolução</h2>
        <button id="etpl-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="etpl-error" class="alert alert-error"></div>
      <div class="grid-2" style="margin-bottom:12px;">
        <div class="field">
          <label for="etpl-title">Título do modelo *</label>
          <input id="etpl-title" type="text" maxlength="140" lang="pt-BR" spellcheck="true" placeholder="Ex.: SOAP adaptado" />
        </div>
        <div class="field">
          <label for="etpl-category">Categoria</label>
          <select id="etpl-category">
            <option value="LIVRE">Livre</option>
            <option value="SOAP">SOAP</option>
            <option value="TCC">TCC</option>
            <option value="CUSTOM">Personalizado</option>
          </select>
        </div>
      </div>
      <div class="field" style="margin-bottom:12px;">
        <label for="etpl-body">Estrutura do modelo *</label>
        <textarea id="etpl-body" rows="8" maxlength="15000" lang="pt-BR" spellcheck="true" placeholder="Escreva os tópicos que deseja reutilizar nas evoluções..."></textarea>
      </div>
      <div class="modal-actions">
        <button id="etpl-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
        <button id="etpl-save-btn" class="btn btn-primary" type="button">Salvar modelo</button>
      </div>
    </div>
  </div>

  <!-- MODAL: CRIAR / EDITAR TAREFA OU COMPROMISSO -->
  <div id="agenda-item-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="ai-modal-title" class="section-title">Nova tarefa ou compromisso</h2>
        <button id="ai-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="ai-error" class="alert alert-error"></div>
      <form id="ai-form" class="list">
        <div class="field">
          <label for="ai-title">Título *</label>
          <input id="ai-title" type="text" required maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Supervisão clínica, Almoço, Emitir notas" />
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="ai-category">Categoria</label>
            <select id="ai-category">
              <option value="PERSONAL">Pessoal</option>
              <option value="ADMIN">Administrativo</option>
              <option value="REMINDER">Lembrete</option>
            </select>
          </div>
          <div class="field">
            <label for="ai-date">Data *</label>
            <div class="date-field-wrap">
              <input id="ai-date" type="text" inputmode="numeric" maxlength="10" required spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
              <button class="date-cal-btn" type="button" data-date-btn="ai-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
            </div>
          </div>
        </div>
        <label class="check-row">
          <input id="ai-all-day" type="checkbox" />
          <span>Compromisso de dia inteiro</span>
        </label>
        <div id="ai-times-row" class="grid-2">
          <div class="field">
            <label for="ai-start">Início *</label>
            <div class="time-control">
              <input id="ai-start" class="time-input" type="text" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="HH:MM" autocomplete="off" />
              <select id="ai-start-ampm" class="ampm-select hidden" aria-label="Período início">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="ai-end">Término *</label>
            <div class="time-control">
              <input id="ai-end" class="time-input" type="text" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="HH:MM" autocomplete="off" />
              <select id="ai-end-ampm" class="ampm-select hidden" aria-label="Período término">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
        </div>
        <label class="check-row">
          <input id="ai-blocks-availability" type="checkbox" />
          <div>
            <div>Bloquear horários para pacientes</div>
            <div class="item-meta" style="font-weight:400;font-size:0.78rem;">Impede agendamentos online ou recorrentes neste intervalo.</div>
          </div>
        </label>
        <div class="field">
          <label for="ai-patient">Vincular a paciente (opcional)</label>
          <select id="ai-patient" class="privacy-blur">
            <option value="">Nenhum paciente vinculado</option>
          </select>
        </div>
        <div class="field">
          <label for="ai-notes">Anotações (criptografadas)</label>
          <textarea id="ai-notes" class="privacy-blur" rows="3" maxlength="10000" lang="pt-BR" spellcheck="true" placeholder="Notas pessoais ou lembretes deste compromisso..."></textarea>
        </div>
        <div class="modal-actions" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:6px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button id="ai-toggle-complete-btn" class="btn btn-secondary btn-sm hidden" type="button">Concluir</button>
            <button id="ai-delete-btn" class="btn btn-danger btn-sm hidden" type="button">Excluir</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button id="ai-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
            <button id="ai-save-btn" class="btn btn-primary" type="submit">Salvar</button>
          </div>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: REAGENDAR CONSULTA -->
  <div id="reschedule-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Reagendar consulta</h2>
        <button id="rs-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="rs-error" class="alert alert-error"></div>
      <div id="rs-summary" class="confirm-summary-box"></div>
      <form id="rs-form" class="list">
        <div class="field">
          <label for="rs-date">Nova data *</label>
          <div class="date-field-wrap">
            <input id="rs-date" type="text" inputmode="numeric" maxlength="10" required spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
            <button class="date-cal-btn" type="button" data-date-btn="rs-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="rs-start">Novo início *</label>
            <div class="time-control">
              <input id="rs-start" class="time-input" type="text" inputmode="numeric" maxlength="5" required spellcheck="false" placeholder="HH:MM" autocomplete="off" />
              <select id="rs-start-ampm" class="ampm-select hidden" aria-label="Período início">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="rs-end">Novo término *</label>
            <div class="time-control">
              <input id="rs-end" class="time-input" type="text" inputmode="numeric" maxlength="5" required spellcheck="false" placeholder="HH:MM" autocomplete="off" />
              <select id="rs-end-ampm" class="ampm-select hidden" aria-label="Período término">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
        </div>
        <div id="rs-scope-wrap" class="scope-radio-group hidden">
          <span style="font-size:0.8rem;font-weight:700;color:var(--muted);">Aplicar alteração na série recorrente:</span>
          <label class="day-toggle">
            <input id="rs-scope-single" type="radio" name="rs-scope" value="SINGLE" checked />
            <span>Só esta sessão</span>
          </label>
          <label class="day-toggle">
            <input id="rs-scope-future" type="radio" name="rs-scope" value="FUTURE" />
            <span>Esta e as próximas</span>
          </label>
        </div>
        <div class="modal-actions" style="margin-top:8px;">
          <button id="rs-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
          <button id="rs-save-btn" class="btn btn-primary" type="submit">Confirmar reagendamento</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: BLOQUEAR PERÍODO (FÉRIAS / RECESSO) -->
  <div id="block-range-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Bloquear período</h2>
        <button id="br-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="br-error" class="alert alert-error"></div>
      <p class="item-meta" style="margin:0 0 10px;">Feche vários dias seguidos para férias, recesso ou congresso no agendamento online.</p>
      <form id="br-form" class="list">
        <div class="grid-2">
          <div class="field">
            <label for="br-start-date">Data inicial *</label>
            <div class="date-field-wrap">
              <input id="br-start-date" type="text" inputmode="numeric" maxlength="10" required spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
              <button class="date-cal-btn" type="button" data-date-btn="br-start-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
            </div>
          </div>
          <div class="field">
            <label for="br-end-date">Data final *</label>
            <div class="date-field-wrap">
              <input id="br-end-date" type="text" inputmode="numeric" maxlength="10" required spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
              <button class="date-cal-btn" type="button" data-date-btn="br-end-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
            </div>
          </div>
        </div>
        <div class="field">
          <label for="br-reason">Motivo (opcional)</label>
          <input id="br-reason" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Ex.: Férias, Recesso, Congresso" />
          <div class="doc-var-chips" style="margin-top:6px;">
            <button class="doc-var-btn" type="button" data-br-reason="Férias">Férias</button>
            <button class="doc-var-btn" type="button" data-br-reason="Recesso">Recesso</button>
            <button class="doc-var-btn" type="button" data-br-reason="Congresso">Congresso</button>
          </div>
        </div>
        <div id="br-impact-box" class="confirm-summary-box hidden" style="background:var(--warn-bg);border-color:var(--warn-border);color:var(--warn-text);">
          <div style="font-weight:700;">Existem consultas agendadas neste período:</div>
          <div class="item-meta" style="margin-top:2px;color:var(--warn-text);">As consultas abaixo serão mantidas, mas novas reservas ficarão bloqueadas. Confirma o bloqueio mesmo assim?</div>
          <div id="br-impact-list" class="impact-list"></div>
        </div>
        <div class="modal-actions" style="margin-top:8px;">
          <button id="br-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
          <button id="br-submit-btn" class="btn btn-primary" type="submit">Bloquear período</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: EDITAR / REMOVER BLOQUEIO DA AGENDA -->
  <div id="block-edit-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="be-modal-title" class="section-title">Bloqueio de agenda</h2>
        <button id="be-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="be-error" class="alert alert-error"></div>
      <p class="item-meta" style="margin:0 0 10px;">Impede novos pedidos no agendamento público, mas permite encaixe manual por você.</p>
      <form id="be-form" class="list">
        <div class="field">
          <label for="be-date">Data *</label>
          <div class="date-field-wrap">
            <input id="be-date" type="text" inputmode="numeric" maxlength="10" required spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
            <button class="date-cal-btn" type="button" data-date-btn="be-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
          </div>
        </div>
        <label class="check-row">
          <input id="be-all-day" type="checkbox" />
          <span>Dia inteiro bloqueado</span>
        </label>
        <div id="be-time-row" class="grid-2">
          <div class="field">
            <label for="be-start">Início *</label>
            <div class="time-control">
              <input id="be-start" class="time-input" type="text" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="HH:MM" autocomplete="off" />
              <select id="be-start-ampm" class="ampm-select hidden" aria-label="Período início">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="be-end">Término *</label>
            <div class="time-control">
              <input id="be-end" class="time-input" type="text" inputmode="numeric" maxlength="5" spellcheck="false" placeholder="HH:MM" autocomplete="off" />
              <select id="be-end-ampm" class="ampm-select hidden" aria-label="Período término">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
        </div>
        <div class="field">
          <label for="be-reason">Motivo (opcional)</label>
          <input id="be-reason" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Ex.: Almoço, Supervisão, Reunião" />
        </div>
        <div class="modal-actions" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:6px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button id="be-fit-btn" class="btn btn-secondary btn-sm" type="button">Encaixar consulta aqui</button>
            <button id="be-delete-btn" class="btn btn-danger btn-sm" type="button">Remover bloqueio</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button id="be-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
            <button id="be-save-btn" class="btn btn-primary" type="submit">Salvar alterações</button>
          </div>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: LISTA DE ESPERA -->
  <div id="waitlist-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Lista de espera</h2>
        <button id="wl-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <p class="item-meta" style="margin:0 0 10px;">Pacientes ativos disponíveis para encaixe quando surgir vaga.</p>
      <div id="wl-body" class="list"></div>
    </div>
  </div>

  <!-- MENU FLUTUANTE AO CLICAR OU ARRASTAR NA GRADE -->
  <div id="slot-quick-menu" class="slot-quick-menu hidden" role="menu">
    <div id="sq-label" class="slot-quick-menu-title"></div>
    <button id="sq-session-btn" type="button" role="menuitem">Nova consulta</button>
    <button id="sq-task-btn" type="button" role="menuitem">Nova tarefa</button>
    <button id="sq-block-btn" type="button" role="menuitem">Bloquear período</button>
    <button id="sq-cancel-btn" class="sq-cancel-btn" type="button" role="menuitem">Cancelar</button>
  </div>

  <!-- MODAL: CONFIRMAR REMARCAÇÃO / ALTERAÇÃO NA AGENDA -->
  <div id="avatar-crop-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="avatar-crop-title">
    <div class="modal-card" style="max-width:420px;">
      <div class="modal-head">
        <h3 id="avatar-crop-title">Ajustar foto de perfil</h3>
        <button id="avatar-crop-close" class="btn btn-secondary btn-sm" type="button">Fechar</button>
      </div>
      <div class="modal-body">
        <div id="avatar-crop-error" class="alert alert-error"></div>
        <div class="avatar-crop-stage-wrap">
          <p class="item-meta" style="margin:0;text-align:center;">Arraste a foto para centralizar o rosto e ajuste o zoom se desejar.</p>
          <div id="avatar-crop-stage" class="avatar-crop-stage">
            <img id="avatar-crop-img" class="avatar-crop-img" src="" alt="Prévia para recorte" />
            <div class="avatar-crop-circle" aria-hidden="true"></div>
          </div>
          <label class="avatar-crop-zoom-row" for="avatar-crop-zoom">
            <span>Zoom</span>
            <input id="avatar-crop-zoom" type="range" min="1" max="3" step="0.05" value="1" />
            <span id="avatar-crop-zoom-val" class="avatar-crop-zoom-val">1.0x</span>
          </label>
        </div>
        <div class="form-actions" style="justify-content:flex-end;margin-top:16px;">
          <button id="avatar-crop-cancel" class="btn btn-secondary" type="button">Cancelar</button>
          <button id="avatar-crop-save" class="btn btn-primary" type="button">Salvar foto</button>
        </div>
      </div>
    </div>
  </div>

  <div id="agenda-move-confirm-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="amc-modal-title">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="amc-modal-title" class="section-title">Confirmar remarcação</h2>
        <button id="amc-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <div id="amc-error" class="alert alert-error"></div>
      <div id="amc-item-title" class="privacy-blur" style="font-weight:700;font-size:0.95rem;margin-bottom:10px;"></div>
      <div class="amc-diff-box">
        <div class="amc-diff-row">
          <span class="amc-diff-tag">De</span>
          <span id="amc-from-label"></span>
        </div>
        <div class="amc-diff-row">
          <span class="amc-diff-tag">Para</span>
          <strong id="amc-to-label" style="color:var(--primary);"></strong>
        </div>
      </div>
      <div id="amc-gcal-note" class="amc-gcal-note hidden">Sincronizada com o Google Calendar: o evento será atualizado automaticamente.</div>
      <div class="modal-actions">
        <button id="amc-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
        <button id="amc-confirm-btn" class="btn btn-primary" type="button">Confirmar troca</button>
      </div>
    </div>
  </div>

  <!-- MENU DE CONTEXTO (BOTÃO DIREITO) -->
  <div id="agenda-context-menu" class="agenda-context-menu hidden" role="menu" aria-label="Ações rápidas do agendamento"></div>

  <!-- CALENDÁRIO FLUTUANTE PT-BR REUTILIZÁVEL -->
  <div id="ptbr-cal-backdrop" class="ptbr-cal-backdrop hidden" aria-hidden="true"></div>
  <div id="ptbr-cal-popover" class="ptbr-cal-popover hidden" role="dialog" aria-label="Calendário">
    <div class="ptbr-cal-handle" aria-hidden="true"></div>
    <div class="ptbr-cal-head">
      <button id="cal-pop-prev" class="btn btn-secondary btn-sm ptbr-cal-nav-btn" type="button" aria-label="Mês anterior">&lsaquo;</button>
      <div class="ptbr-cal-selects">
        <select id="cal-pop-month" class="ptbr-cal-select" aria-label="Mês"></select>
        <select id="cal-pop-year" class="ptbr-cal-select" aria-label="Ano"></select>
      </div>
      <button id="cal-pop-next" class="btn btn-secondary btn-sm ptbr-cal-nav-btn" type="button" aria-label="Próximo mês">&rsaquo;</button>
    </div>
    <div class="ptbr-cal-weekdays">
      <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>
    </div>
    <div id="cal-pop-grid" class="ptbr-cal-grid"></div>
    <div class="ptbr-cal-foot">
      <button id="cal-pop-clear" class="btn btn-secondary btn-sm" type="button">Limpar</button>
      <div class="ptbr-cal-foot-actions">
        <button id="cal-pop-today" class="btn btn-primary btn-sm" type="button">Hoje</button>
        <button id="cal-pop-close" class="btn btn-secondary btn-sm" type="button">Fechar</button>
      </div>
    </div>
  </div>${ssrBootstrapTag}

  <script src="/vendor/gsap.min.js?v=1"></script>
  <script src="/vendor/gsap-flip.min.js?v=1"></script>
  <script src="/panel-motion.js?v=13"></script>
  <script src="/panel-editor.js?v=1"></script>
  ${panelBootTag.trimStart()}
  <script src="/panel-app.js?v=12"></script>
</body>
</html>`;
}
