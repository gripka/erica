import { VERNAPSI_APP_HEAD_ASSETS, VERNAPSI_APP_TOKENS } from '../legal/brand-theme';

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

export function renderPanelPage(options?: {
  initialTab?: PanelInitialTab;
  initialView?: 'login' | 'app';
}): string {
  const activeTab: PanelInitialTab = options?.initialTab ?? 'overview';
  const initialView = options?.initialView;
  const initialTitle =
    initialView === 'login' ? 'Entrar · VernaPsi' : PANEL_SSR_TITLES[activeTab];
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
  <title>${initialTitle}</title>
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
      --whatsapp: #15803d;
      --whatsapp-hover: #166534;
      --danger: #b91c1c;
      --danger-solid: #dc2626;
      --danger-hover: #b91c1c;
      --danger-bg: #fef2f2;
      --danger-border: #f3c6c6;
      --warn-bg: #fffbeb;
      --warn-border: #fde68a;
      --warn-text: #92400e;
      --warn-solid: #d97706;
      --warn-hover: #b45309;
      --info-bg: #eff6ff;
      --info-text: #1d4ed8;
      --holiday-bg: #f5f3ff;
      --holiday-border: #d8cdf8;
      --holiday-accent: #6d28d9;
      --holiday-pill-bg: #ede9fe;
      --holiday-pill-text: #5b21b6;
      --holiday-open-bg: #eef6f2;
      --holiday-open-border: #9bc4b0;
      --holiday-open-accent: var(--primary);
      --holiday-open-pill-bg: var(--primary-soft);
      --holiday-open-pill-text: var(--primary-hover);
      --appt-grid-cols: 152px minmax(180px, 1fr) 92px 110px 94px 190px;
      --appt-grid-cols-date: 162px minmax(180px, 1fr) 92px 110px 94px 190px;
    }

    * { box-sizing: border-box; }

    html {
      scrollbar-gutter: stable;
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

    .login-wrap {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .login-card {
      width: 100%;
      max-width: 440px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 32px 26px;
      text-align: center;
      box-shadow: var(--shadow-md);
    }

    #login-view:not(.hidden) .login-card {
      animation: panelFadeSlide 280ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    #login-view:not(.hidden) .login-card > * {
      animation: panelFadeSlide 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    #login-view:not(.hidden) .login-card > *:nth-child(2) { animation-delay: 40ms; }
    #login-view:not(.hidden) .login-card > *:nth-child(3) { animation-delay: 80ms; }
    #login-view:not(.hidden) .login-card > *:nth-child(4) { animation-delay: 120ms; }
    #login-view:not(.hidden) .login-card > *:nth-child(5) { animation-delay: 160ms; }
    #login-view:not(.hidden) .login-card > *:nth-child(6) { animation-delay: 200ms; }
    #login-view:not(.hidden) .login-card > *:nth-child(7) { animation-delay: 240ms; }

    .login-logo {
      display: block;
      height: 76px;
      width: 76px;
      aspect-ratio: 1 / 1;
      margin: 0 auto 14px;
      object-fit: contain;
    }

    .login-card h1 { margin: 0 0 8px; font-size: 1.45rem; }
    .login-card p { margin: 0 0 22px; color: var(--muted); font-size: 0.94rem; }

    .google-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      padding: 13px 18px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-size: 0.98rem;
      font-weight: 650;
      text-decoration: none;
      cursor: pointer;
    }

    .google-btn:hover { background: var(--surface-muted); }

    .login-legal-links {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 12px;
      font-size: 0.8rem;
      color: var(--muted);
    }

    .login-legal-links a {
      color: var(--muted);
      text-decoration: none;
      font-weight: 600;
    }

    .login-legal-links a:hover {
      color: var(--primary);
      text-decoration: underline;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 11px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      font-size: 0.78rem;
      font-weight: 650;
      margin: 0;
      line-height: 1.2;
      white-space: nowrap;
    }

    .badge-warn {
      background: var(--warn-bg);
      color: var(--warn-text);
      border: 1px solid var(--warn-border);
    }

    .badge-info {
      background: var(--info-bg);
      color: var(--info-text);
    }

    .badge-danger {
      background: var(--danger-bg);
      color: var(--danger);
      border: 1px solid var(--danger-border);
    }

    .nav-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      background: var(--danger-solid);
      color: #ffffff;
      font-size: 0.72rem;
      font-weight: 800;
      margin-left: auto;
    }

    .shell {
      display: flex;
      min-height: 100vh;
      max-width: 100%;
    }

    .sidebar {
      width: 262px;
      flex-shrink: 0;
      background: var(--surface);
      border-right: 1px solid var(--border);
      padding: 20px 14px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
      scrollbar-gutter: stable;
    }

    .brand {
      position: relative;
      height: 96px;
      padding: 0;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: stretch;
      justify-content: center;
      flex-shrink: 0;
    }

    .brand-home-btn {
      appearance: none;
      background: transparent;
      border: none;
      display: flex;
      width: 100%;
      height: 100%;
      padding: 0;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      text-decoration: none;
      min-width: 0;
      box-sizing: border-box;
    }

    .brand-logo {
      display: block;
      width: 100%;
      height: 100%;
      max-width: 222px;
      max-height: 92px;
      aspect-ratio: 16 / 9;
      object-fit: contain;
      pointer-events: none;
    }

    .nav-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .nav-item {
      appearance: none;
      width: 100%;
      text-align: left;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted);
      font-size: 0.92rem;
      font-weight: 650;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      text-decoration: none;
      box-sizing: border-box;
    }

    .nav-item:hover {
      background: var(--surface-hover);
      color: var(--text);
    }

    .nav-item.active {
      background: var(--primary-soft);
      color: var(--primary);
      border-color: var(--primary-border);
      box-shadow: inset 3px 0 0 var(--primary);
    }

    .sidebar-footer {
      margin-top: auto;
      padding: 12px;
      border-radius: 12px;
      background: var(--surface-muted);
      border: 1px solid var(--border);
      font-size: 0.82rem;
    }

    .sidebar-footer a {
      color: var(--primary);
      font-weight: 650;
      word-break: break-all;
      display: block;
      margin: 4px 0 8px;
    }

    .main-area {
      flex: 1;
      min-width: 0;
      padding: 18px 22px 48px;
    }

    .topbar {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 14px 18px;
      margin-bottom: 18px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .topbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }

    .topbar-left > div {
      min-width: 0;
    }

    .menu-toggle {
      display: none;
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      width: 38px;
      height: 38px;
      border-radius: 10px;
      font-size: 1.2rem;
      cursor: pointer;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .avatar {
      width: 44px;
      height: 44px;
      aspect-ratio: 1 / 1;
      border-radius: 999px;
      object-fit: cover;
      border: 2px solid var(--primary-soft);
      background: var(--primary-soft);
      flex-shrink: 0;
    }

    .avatar.avatar-brand-icon {
      object-fit: contain;
      padding: 4px;
      background: var(--surface-muted);
    }

    .topbar-mobile-icon {
      display: none;
      width: 28px;
      height: 28px;
      aspect-ratio: 1 / 1;
      object-fit: contain;
      flex-shrink: 0;
    }

    .prof-name {
      margin: 0;
      font-size: 1.06rem;
      font-weight: 700;
      line-height: 1.25;
      min-height: 1.25em;
    }

    .prof-sub {
      margin: 2px 0 0;
      font-size: 0.82rem;
      color: var(--muted);
      min-height: 1.4em;
      overflow-wrap: anywhere;
    }

    .topbar-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    #gcal-badge {
      min-width: 196px;
      justify-content: center;
    }

    .sidebar-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 25, 21, 0.45);
      z-index: 40;
    }

    .sidebar-close {
      display: none;
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 2;
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      border-radius: 8px;
      padding: 4px 9px;
      cursor: pointer;
      font-weight: 700;
    }

    .sidebar-mobile-controls {
      display: none;
    }

    .sidebar-mobile-controls-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }

    @media (max-width: 860px) {
      .menu-toggle { display: inline-flex; }
      .topbar-mobile-icon { display: block; }
      .sidebar-close { display: inline-block; }
      .sidebar {
        position: fixed;
        left: 0;
        top: 0;
        bottom: 0;
        z-index: 50;
        transform: translateX(-100%);
        transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .sidebar.open { transform: translateX(0); }
      .sidebar-backdrop.open { display: block; }
      .sidebar-mobile-controls {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-top: 10px;
        border-top: 1px solid var(--border);
      }
      .topbar {
        flex-wrap: nowrap;
        padding: 8px 12px;
        min-height: 56px;
        margin-bottom: 12px;
        gap: 8px;
      }
      .topbar-left {
        flex: 1 1 auto;
        min-width: 0;
        gap: 8px;
      }
      .topbar-left > div {
        min-width: 0;
        flex: 1 1 auto;
      }
      .prof-name {
        font-size: 0.96rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .topbar-secondary,
      #top-avatar,
      #top-sub {
        display: none !important;
      }
      .topbar-actions {
        width: auto !important;
        flex-shrink: 0;
        gap: 6px;
      }
      .topbar-actions .btn {
        min-height: 36px;
        padding: 7px 11px;
        font-size: 0.82rem;
      }
      .main-area { padding: calc(18px + env(safe-area-inset-top, 0px)) 14px 40px; }
    }

    .summary-hero {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }

    .summary-hero h2 { margin: 0; font-size: 1.35rem; font-weight: 800; }
    .summary-hero p { margin: 2px 0 0; color: var(--muted); font-size: 0.9rem; }

    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }

    .metrics-grid-3 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    @media (max-width: 760px) {
      .metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .metrics-grid-3 { grid-template-columns: 1fr; }
    }

    .metric-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px 18px;
      min-width: 0;
      max-width: 100%;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
    }

    .metric-card:hover {
      border-color: var(--border-strong);
      box-shadow: 0 4px 12px rgba(18, 35, 27, 0.06);
    }

    .metric-card.metric-card-alert {
      border-color: var(--warn-border);
      background: var(--warn-bg);
    }

    .metric-card.metric-card-alert .metric-value {
      color: var(--warn-text);
    }

    .metric-card-action {
      margin-top: auto;
      padding-top: 8px;
      min-height: 38px;
    }

    .ovw-hero-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .metric-label {
      font-size: 0.82rem;
      color: var(--muted);
      font-weight: 600;
    }

    .metric-value {
      margin-top: 4px;
      font-size: 1.65rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--primary);
      line-height: 1.2;
      min-height: 1.2em;
    }

    .metric-value.is-metric-loading {
      position: relative;
      display: inline-block;
      width: 96px;
      height: 1.2em;
      min-height: 1.2em;
      border-radius: 7px;
      vertical-align: middle;
      color: transparent !important;
      user-select: none;
      background: linear-gradient(90deg, var(--skeleton-base) 25%, var(--skeleton-highlight) 50%, var(--skeleton-base) 75%);
      background-size: 220% 100%;
      animation: skeletonShimmer 1.5s ease-in-out infinite;
    }

    .metric-sub {
      margin-top: 4px;
      font-size: 0.78rem;
      color: var(--muted);
    }

    .dashboard-grid {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 16px;
      align-items: start;
    }

    @media (max-width: 960px) {
      .dashboard-grid { grid-template-columns: 1fr; }
    }

    .panel-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
      min-width: 0;
      max-width: 100%;
      box-shadow: var(--shadow-sm);
    }

    .section-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 16px;
    }

    .section-title { margin: 0; font-size: 1.1rem; font-weight: 700; }

    .alert {
      display: none;
      padding: 12px 14px;
      border-radius: 12px;
      font-size: 0.9rem;
      margin-bottom: 14px;
    }

    .alert.visible { display: block; }
    #global-alert.visible {
      position: fixed;
      top: 14px;
      right: 20px;
      left: auto;
      max-width: min(460px, calc(100vw - 24px));
      z-index: 95;
      margin: 0;
      box-shadow: var(--shadow-md);
    }

    @media (max-width: 640px) {
      #global-alert.visible {
        left: 12px;
        right: 12px;
        top: 10px;
        max-width: none;
      }
      .login-wrap {
        padding: 16px;
      }
      .login-card {
        padding: 26px 20px;
      }
      .google-btn {
        min-height: 48px;
      }
    }
    .alert-error { background: var(--danger-bg); border: 1px solid var(--danger-border); color: var(--danger); }
    .alert-ok { background: var(--primary-soft); border: 1px solid #bde0d5; color: var(--primary); }
    .alert-warn { background: var(--warn-bg); border: 1px solid var(--warn-border); color: var(--warn-text); }

    .btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 9px 14px;
      border-radius: 10px;
      font-size: 0.88rem;
      font-weight: 650;
      border: 1px solid transparent;
      text-decoration: none;
      cursor: pointer;
      line-height: 1.2;
      white-space: nowrap;
    }

    .btn-primary {
      background: var(--primary);
      color: #ffffff;
      box-shadow: 0 1px 2px rgba(12, 51, 33, 0.18);
    }
    .btn-primary:hover {
      background: var(--primary-hover);
      box-shadow: 0 2px 6px rgba(12, 51, 33, 0.22);
    }
    .btn-whatsapp { background: var(--surface); border-color: #b9dfd4; color: var(--primary); }
    .btn-whatsapp:hover { background: var(--primary-soft); }
    .btn-secondary { background: var(--surface); border-color: var(--border); color: var(--text); }
    .btn-secondary:hover { background: var(--surface-hover); border-color: var(--border-strong); }
    .btn-danger { background: transparent; border-color: var(--danger-border); color: var(--danger); }
    .btn-danger:hover { background: var(--danger-bg); }
    .btn-danger-solid { background: var(--danger-solid); border-color: var(--danger-solid); color: #ffffff; }
    .btn-danger-solid:hover { background: var(--danger-hover); }
    .btn-warn { background: var(--warn-bg); border-color: var(--warn-border); color: var(--warn-text); }
    .btn-warn-solid { background: var(--warn-solid); border-color: var(--warn-solid); color: #ffffff; }
    .btn-warn-solid:hover { background: var(--warn-hover); }
    .btn-sm { padding: 6px 10px; font-size: 0.82rem; border-radius: 8px; }
    .btn:disabled { opacity: 0.6; cursor: not-allowed; }

    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 16px;
      align-items: end;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-width: 0;
    }

    .filters .field {
      min-width: 140px;
    }

    .field label {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--muted);
    }

    input[type="text"],
    input[type="tel"],
    input[type="email"],
    input[type="number"],
    input[type="date"],
    input[type="time"],
    textarea,
    select {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      font-size: 0.94rem;
      color: var(--text);
      background: var(--surface);
      font-family: inherit;
      caret-color: var(--primary);
      transition: border-color 160ms var(--ease-ui), box-shadow 160ms var(--ease-ui), background-color 160ms var(--ease-ui);
    }

    select.is-select-loading {
      color: var(--muted);
      background: linear-gradient(90deg, var(--surface) 25%, var(--skeleton-highlight) 50%, var(--surface) 75%);
      background-size: 220% 100%;
      animation: skeletonShimmer 1.5s ease-in-out infinite;
    }

    .time-control {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    input.time-input,
    .time-control .time-input {
      width: 78px;
      min-width: 74px;
      text-align: center;
      padding: 8px 8px;
      font-variant-numeric: tabular-nums;
    }

    .time-ampm-select {
      width: 68px;
      min-width: 66px;
      padding: 8px 6px;
      font-size: 0.86rem;
      font-weight: 700;
      text-align: center;
    }

    .field-error {
      color: var(--danger);
      font-size: 0.82rem;
      font-weight: 600;
      margin-top: 4px;
    }

    input.is-invalid,
    select.is-invalid {
      border-color: var(--danger) !important;
      background: var(--danger-bg);
    }

    .date-field-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .date-field-wrap input {
      padding-right: 38px;
    }

    .date-cal-btn {
      position: absolute;
      right: 6px;
      appearance: none;
      border: none;
      background: transparent;
      color: var(--muted);
      cursor: pointer;
      font-size: 1rem;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .date-cal-btn:hover { background: var(--primary-soft); color: var(--primary); }

    .ptbr-cal-popover {
      position: fixed;
      z-index: 120;
      width: 282px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 12px;
      box-shadow: 0 18px 40px rgba(15, 25, 21, 0.18);
    }

    .ptbr-cal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 8px;
    }

    .ptbr-cal-selects {
      display: flex;
      align-items: center;
      gap: 4px;
      flex: 1;
      justify-content: center;
      min-width: 0;
    }

    .ptbr-cal-select {
      padding: 4px 6px;
      font-size: 0.82rem;
      font-weight: 700;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--surface);
      color: var(--text);
      width: auto;
      min-width: 0;
      cursor: pointer;
    }

    .ptbr-cal-weekdays,
    .ptbr-cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 3px;
    }

    .ptbr-cal-weekdays span {
      text-align: center;
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--muted);
      padding: 3px 0;
    }

    .ptbr-cal-day {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      border-radius: 8px;
      height: 32px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text);
      cursor: pointer;
    }

    .ptbr-cal-day:hover:not(:disabled) {
      background: var(--primary-soft);
      color: var(--primary);
    }

    .ptbr-cal-day.other { color: #a7b4ae; }
    .ptbr-cal-day.today { border-color: var(--primary); }
    .ptbr-cal-day.holiday-blocked {
      background: var(--holiday-bg);
      border-color: var(--holiday-border);
      color: var(--holiday-pill-text);
    }
    .ptbr-cal-day.holiday-open {
      background: var(--holiday-open-bg);
      border-color: var(--holiday-open-border);
      border-top: 2px solid var(--holiday-accent);
      color: var(--holiday-open-pill-text);
    }
    .ptbr-cal-day.selected,
    .ptbr-cal-day.selected.holiday-blocked,
    .ptbr-cal-day.selected.holiday-open {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }
    .ptbr-cal-day:disabled { opacity: 0.35; cursor: not-allowed; }

    .ptbr-cal-foot {
      display: flex;
      justify-content: space-between;
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid var(--border);
    }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    .doc-var-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }

    .doc-var-btn {
      appearance: none;
      border: 1px dashed var(--border);
      background: var(--surface);
      color: var(--primary);
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 0.76rem;
      font-weight: 650;
      cursor: pointer;
    }

    .doc-var-btn:hover {
      border-color: var(--primary);
      background: var(--primary-soft);
    }

    .evo-content {
      white-space: pre-wrap;
      font-size: 0.88rem;
      color: var(--text);
      margin-top: 6px;
      line-height: 1.5;
    }

    .doc-print-sheet {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 24px;
      background: #ffffff;
    }

    .doc-print-header {
      border-bottom: 2px solid var(--primary);
      padding-bottom: 12px;
      margin-bottom: 16px;
    }

    .doc-print-body {
      white-space: pre-wrap;
      line-height: 1.65;
      font-size: 0.94rem;
      color: var(--text);
      margin-bottom: 24px;
    }

    .doc-print-signature {
      border-top: 1px solid var(--border);
      padding-top: 14px;
      text-align: center;
      font-size: 0.88rem;
      color: var(--muted);
    }

    @media (max-width: 640px) {
      .grid-2 { grid-template-columns: 1fr; }
    }

    .list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .item-card {
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 13px 14px;
      background: var(--surface);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .item-card.clickable { cursor: pointer; }
    .item-card.clickable:hover { border-color: var(--primary); }

    .appt-grid-header {
      display: grid;
      grid-template-columns: var(--appt-grid-cols);
      align-items: center;
      column-gap: 12px;
      padding: 4px 14px 6px;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }

    .appt-grid-header.has-date {
      grid-template-columns: var(--appt-grid-cols-date);
    }

    .appt-row {
      display: grid;
      grid-template-columns: var(--appt-grid-cols);
      align-items: center;
      column-gap: 12px;
      row-gap: 4px;
      padding: 11px 14px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
      transition: background-color 150ms ease, border-color 150ms ease;
    }

    .appt-row.has-date {
      grid-template-columns: var(--appt-grid-cols-date);
    }

    .appt-row.clickable { cursor: pointer; }
    .appt-row.clickable:hover {
      border-color: var(--primary-border);
      background: #f9fbfa;
      box-shadow: var(--shadow-xs);
    }

    .appt-col-time {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      overflow: hidden;
    }

    .appt-row-date {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .appt-col-patient {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .appt-col-badges {
      display: contents;
    }

    .appt-col-mod,
    .appt-col-status,
    .appt-col-pay {
      display: flex;
      align-items: center;
      min-width: 0;
    }

    .appt-pay-empty {
      font-size: 0.78rem;
      color: var(--muted);
    }

    .appt-row-time {
      font-weight: 700;
      color: var(--primary);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      font-size: 0.88rem;
    }

    .appt-row-name {
      font-weight: 650;
      color: var(--text);
      font-size: 0.92rem;
    }

    .appt-row-mod {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--muted);
      white-space: nowrap;
    }

    .appt-row-meta {
      font-size: 0.8rem;
      color: var(--muted);
    }

    .appt-row-actions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      flex-shrink: 0;
      min-width: 0;
    }

    @media (max-width: 1140px) {
      :root {
        --appt-grid-cols: 138px minmax(140px, 1fr) 84px 102px 86px 178px;
        --appt-grid-cols-date: 148px minmax(140px, 1fr) 84px 102px 86px 178px;
      }
      .appt-row {
        min-width: 0;
      }
      .appt-row-actions {
        flex-wrap: wrap;
      }
    }

    #pf-sessions-list {
      min-width: 0;
    }

    #pf-sessions-list .appt-row,
    #pf-sessions-list .appt-row.has-date {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 14px;
      min-width: 0;
      max-width: 100%;
    }

    #pf-sessions-list .appt-col-time {
      flex: 0 0 auto;
      min-width: 132px;
    }

    #pf-sessions-list .appt-col-patient {
      flex: 1 1 170px;
      min-width: 0;
    }

    #pf-sessions-list .appt-col-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
      flex: 0 1 auto;
      min-width: 0;
    }

    #pf-sessions-list .appt-row-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      flex: 0 1 auto;
      margin-left: auto;
      max-width: 100%;
      min-width: 0;
    }

    .ad-summary {
      padding-bottom: 14px;
    }

    .ad-summary-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 8px;
      margin-bottom: 6px;
    }

    .ad-summary-name {
      font-size: 1.04rem;
      font-weight: 700;
      color: var(--text);
    }

    .ad-summary-meta {
      font-size: 0.86rem;
      color: var(--muted);
      line-height: 1.5;
      overflow-wrap: anywhere;
    }

    .ad-sections {
      display: flex;
      flex-direction: column;
    }

    .ad-section {
      padding: 14px 0;
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .ad-section-title {
      font-size: 0.74rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .ad-actions-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .ad-finance-summary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      font-size: 0.88rem;
      color: var(--text);
    }

    .gcal-dedicated-box {
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px;
      background: var(--surface);
      margin-bottom: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .gcal-dedicated-head {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .gcal-dedicated-title {
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--text);
    }

    .color-swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    .color-swatch {
      appearance: none;
      width: 24px;
      height: 24px;
      border-radius: 999px;
      border: 1px solid rgba(15, 25, 21, 0.16);
      cursor: pointer;
      padding: 0;
      transition: transform 150ms ease, box-shadow 150ms ease;
    }

    .color-swatch:hover {
      transform: scale(1.06);
    }

    .color-swatch.active {
      box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px var(--primary);
    }

    .ad-transcript-toggle {
      appearance: none;
      width: 100%;
      background: transparent;
      border: none;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      color: var(--text);
      font-family: inherit;
      font-size: 0.86rem;
      font-weight: 700;
      text-align: left;
    }

    .ad-transcript-chevron {
      transition: transform 150ms ease;
      color: var(--muted);
    }

    .ad-transcript-toggle[aria-expanded="true"] .ad-transcript-chevron {
      transform: rotate(180deg);
    }

    .ad-transcript-panel {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 8px;
    }

    .ad-transcript-tools {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .ad-transcript-textarea {
      width: 100%;
      min-height: 130px;
      resize: vertical;
      font-size: 0.86rem;
      line-height: 1.5;
    }

    .pending-alert-card {
      width: 100%;
      text-align: left;
      appearance: none;
      border: 1px solid var(--warn-border);
      background: var(--warn-bg);
      color: var(--warn-text);
      border-radius: 12px;
      padding: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-family: inherit;
      margin-bottom: 12px;
    }

    .pending-alert-card:hover { filter: brightness(0.98); }

    .item-main {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      flex: 1 1 200px;
      overflow-wrap: anywhere;
    }

    .item-title {
      font-weight: 700;
      font-size: 0.96rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .item-meta { font-size: 0.85rem; color: var(--muted); }

    .item-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }

    .status-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 650;
      background: #f1f5f3;
      color: #42534d;
      border: 1px solid var(--border);
    }

    .status-PENDING { background: var(--warn-bg); color: var(--warn-text); border-color: var(--warn-border); }
    .status-CONFIRMED { background: var(--primary-soft); color: var(--primary); border-color: #cde3db; }
    .status-COMPLETED { background: #eff6ff; color: #1d4ed8; border-color: #dbeafe; }
    .status-CANCELLED { background: var(--danger-bg); color: var(--danger); border-color: var(--danger-border); }
    .status-NO_SHOW { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }

    .view-toggle {
      display: inline-flex;
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      background: var(--surface-muted);
    }

    .view-toggle button {
      appearance: none;
      border: none;
      background: transparent;
      padding: 7px 12px;
      font-size: 0.84rem;
      font-weight: 650;
      color: var(--muted);
      cursor: pointer;
    }

    .view-toggle button.active {
      background: var(--primary);
      color: #ffffff;
    }

    .week-nav {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .month-weekdays {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 6px;
      width: 100%;
      max-width: 100%;
      margin-bottom: 6px;
    }

    .wd-full { display: inline; }
    .wd-compact { display: none; }

    .month-weekdays span {
      text-align: center;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--muted);
      padding: 4px 0;
      min-width: 0;
    }

    .month-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 6px;
      width: 100%;
      max-width: 100%;
    }

    .month-cell {
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
      min-height: 102px;
      min-width: 0;
      overflow: hidden;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      cursor: pointer;
      transition: border-color 0.12s ease, background 0.12s ease, box-shadow 0.12s ease;
    }

    .month-cell:hover {
      border-color: #9bc4b0;
    }

    .month-cell.is-off-day {
      background: #f4f5f4;
    }

    .month-cell.other-month {
      background: var(--bg);
      color: #8c9991;
      opacity: 0.72;
    }

    .month-cell.today {
      border-color: var(--primary);
      background: #f2f7f4;
    }

    .month-cell.selected {
      border-color: var(--primary);
      background: var(--primary-soft);
      box-shadow: 0 0 0 2px rgba(19, 74, 49, 0.22);
    }

    .month-cell.other-month.selected {
      opacity: 1;
      color: var(--text);
    }

    .month-cell.holiday-blocked {
      background-color: #fffbf2;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(217, 119, 6, 0.08) 0px,
        rgba(217, 119, 6, 0.08) 5px,
        rgba(255, 251, 242, 0.55) 5px,
        rgba(255, 251, 242, 0.55) 10px
      );
      border-color: #f3d08a;
    }

    .month-cell.is-day-blocked {
      background-color: #f8fafc;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(100, 116, 139, 0.11) 0px,
        rgba(100, 116, 139, 0.11) 5px,
        rgba(248, 250, 252, 0.6) 5px,
        rgba(248, 250, 252, 0.6) 10px
      );
      border-color: #cbd5e1;
    }

    .month-cell.holiday-open {
      background: #f8fcfa;
      border-color: var(--holiday-open-border);
    }

    .month-cell.selected.holiday-blocked {
      background-color: #fef3c7;
      border-color: #d97706;
      box-shadow: 0 0 0 2px rgba(217, 119, 6, 0.2);
    }

    .month-cell.selected.is-day-blocked {
      background-color: #e2e8f0;
      border-color: #475569;
      box-shadow: 0 0 0 2px rgba(71, 85, 105, 0.2);
    }

    .month-cell.selected.holiday-open {
      background: var(--primary-soft);
      border-color: var(--holiday-open-accent);
      box-shadow: 0 0 0 2px rgba(19, 74, 49, 0.2);
    }

    .month-cell.other-month.holiday-blocked,
    .month-cell.other-month.is-day-blocked,
    .month-cell.other-month.holiday-open {
      opacity: 0.86;
    }

    .month-holiday-tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      width: fit-content;
      max-width: 100%;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 0.68rem;
      font-weight: 700;
      line-height: 1.3;
      overflow: hidden;
    }

    .month-holiday-tag.is-blocked {
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #f3d08a;
    }

    .month-block-chip {
      appearance: none;
      width: 100%;
      text-align: left;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 6px;
      border-radius: 6px;
      font-size: 0.69rem;
      font-weight: 700;
      color: #334155;
      background-color: #f1f5f9;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(100, 116, 139, 0.12) 0px,
        rgba(100, 116, 139, 0.12) 4px,
        rgba(241, 245, 249, 0.7) 4px,
        rgba(241, 245, 249, 0.7) 8px
      );
      border: 1px solid #cbd5e1;
      border-left: 3px solid #475569;
      cursor: pointer;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    .month-block-chip:hover {
      border-color: #64748b;
      background-color: #e2e8f0;
    }

    .month-dot.block-dot {
      background: #475569;
    }

    .legend-swatch.is-day-blocked {
      background: repeating-linear-gradient(-45deg, #cbd5e1 0px, #cbd5e1 3px, #f8fafc 3px, #f8fafc 6px);
      border: 1px solid #64748b;
    }

    .month-holiday-tag.is-open {
      background: #eaf7f2;
      color: var(--holiday-open-pill-text);
      border: 1px solid #c3e6da;
    }

    .month-holiday-tag-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .month-holiday-lock {
      width: 10px;
      height: 10px;
      flex-shrink: 0;
    }

    .month-holiday-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      flex-shrink: 0;
      background: var(--holiday-accent);
    }

    .month-holiday-tag.is-open .month-holiday-dot {
      background: var(--holiday-open-accent);
    }

    .agenda-holiday-legend {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-bottom: 10px;
      font-size: 0.78rem;
      color: var(--muted);
    }

    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }

    .legend-swatch {
      width: 12px;
      height: 12px;
      border-radius: 4px;
      flex-shrink: 0;
    }

    .legend-swatch.is-blocked {
      background: var(--holiday-pill-bg);
      border: 1px solid var(--holiday-accent);
    }

    .legend-swatch.is-open {
      background: var(--holiday-open-pill-bg);
      border: 1px solid var(--holiday-open-accent);
      border-top: 3px solid var(--holiday-accent);
    }

    .month-cell-desktop {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }

    .month-more-btn {
      appearance: none;
      border: none;
      background: transparent;
      padding: 1px 2px;
      text-align: left;
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--primary);
      cursor: pointer;
    }

    .month-mobile-indicators {
      display: none;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 3px;
      margin-top: 2px;
    }

    .month-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: var(--primary);
      flex-shrink: 0;
    }

    .month-dot.status-CONFIRMED { background: var(--primary); }
    .month-dot.status-PENDING { background: var(--warn-solid); }
    .month-dot.status-COMPLETED { background: #1d4ed8; }
    .month-dot.status-CANCELLED { background: var(--danger-solid); }
    .month-dot.status-NO_SHOW { background: #c2410c; }
    .month-dot.holiday-dot-blocked { background: #7c3aed; }
    .month-dot.holiday-dot-open {
      background: var(--primary);
      box-shadow: 0 0 0 1.5px #7c3aed;
    }

    .month-count-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      font-size: 0.68rem;
      font-weight: 800;
      line-height: 1;
    }

    .month-cell.selected .month-count-badge {
      background: var(--primary);
      color: #ffffff;
    }

    .month-day-panel {
      margin-top: 16px;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      background: var(--surface);
    }

    .month-day-empty {
      padding: 10px 2px 4px;
      color: var(--muted);
    }

    .month-day-empty-title {
      font-weight: 700;
      font-size: 0.92rem;
      color: var(--text);
      margin-bottom: 3px;
    }

    .month-day-empty-sub {
      font-size: 0.83rem;
      color: var(--muted);
      margin: 0;
    }

    .month-day-panel-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }

    .month-day-panel-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    .month-day-item-time {
      font-size: 0.88rem;
      font-weight: 800;
      color: var(--primary);
      white-space: nowrap;
    }

    .month-cell-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }

    .month-day-btn {
      appearance: none;
      border: none;
      background: transparent;
      font-size: 0.82rem;
      font-weight: 750;
      color: inherit;
      cursor: pointer;
      padding: 2px 5px;
      border-radius: 6px;
    }

    .month-day-btn:hover { background: var(--primary-soft); color: var(--primary); }

    .month-pill {
      appearance: none;
      width: 100%;
      display: flex;
      align-items: center;
      gap: 4px;
      text-align: left;
      border: 1px solid transparent;
      border-left: 3px solid var(--primary);
      border-radius: 6px;
      padding: 3px 6px;
      font-size: 0.74rem;
      font-weight: 650;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      background: var(--primary-soft);
      color: var(--primary);
    }

    .month-pill.status-PENDING { background: var(--warn-bg); border-color: var(--warn-border); border-left-color: #b45309; color: var(--warn-text); }
    .month-pill.status-COMPLETED { background: #eff6ff; border-color: #bfdbfe; border-left-color: #1d4ed8; color: #1d4ed8; }
    .month-pill.status-CANCELLED { background: var(--danger-bg); border-color: #fecaca; border-left-color: var(--danger); color: var(--danger); opacity: 0.7; }
    .month-pill.status-NO_SHOW { background: #fff7ed; border-color: #fed7aa; border-left-color: #c2410c; color: #9a3412; }

    .month-pill.is-task {
      border: 1px solid #cbd5e1;
      border-left: 3px dashed #475569;
      background: #f8fafc;
      color: #334155;
    }

    .month-pill.is-task.cat-PERSONAL { background: #eef2ff; border-color: #c7d2fe; border-left-color: #4f46e5; color: #3730a3; }
    .month-pill.is-task.cat-ADMIN { background: #f0fdfa; border-color: #99f6e4; border-left-color: #0f766e; color: #115e59; }
    .month-pill.is-task.cat-REMINDER { background: #fffbeb; border-color: #fde68a; border-left-color: #b45309; color: #92400e; }

    .month-pill.is-completed .pill-title,
    .task-title.is-completed {
      text-decoration: line-through;
      opacity: 0.62;
    }

    .task-quick-check {
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 4px;
      border: 1.5px solid currentColor;
      background: #ffffff;
      color: inherit;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      cursor: pointer;
    }

    .task-quick-check.is-checked {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }

    .week-grid {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 100%;
    }

    .week-col {
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-muted);
      min-height: 220px;
      display: flex;
      flex-direction: column;
    }

    .week-col.today {
      border-color: var(--primary);
      background: #f2f9f6;
    }

    .week-col.holiday-blocked {
      background: var(--surface-muted);
      border-color: var(--holiday-border);
    }

    .week-col.holiday-open {
      background: var(--surface-muted);
      border-color: var(--holiday-open-border);
    }

    .holiday-slim-bar {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 32px;
      padding: 4px 10px;
      border-radius: 9px;
      margin-bottom: 10px;
      font-size: 0.74rem;
      line-height: 1.2;
      border: 1px solid var(--holiday-border);
      background: #f5f3ff;
      color: var(--holiday-pill-text);
      overflow: hidden;
      width: 100%;
    }

    .holiday-slim-bar.is-open {
      border-color: #c3e6da;
      background: #eef9f5;
      color: var(--holiday-open-pill-text);
    }

    .holiday-slim-bar.is-past {
      border-color: var(--border);
      background: #f4f6f5;
      color: var(--muted);
    }

    .holiday-slim-bar.week-holiday-chip {
      border-radius: 0;
      border-left: none;
      border-right: none;
      border-top: none;
      margin: 0;
      padding: 4px 8px;
    }

    .holiday-slim-info {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
      overflow: hidden;
    }

    .holiday-slim-info svg {
      flex-shrink: 0;
      display: block;
    }

    .holiday-slim-name {
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }

    .holiday-slim-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      white-space: nowrap;
      padding: 4px 10px;
      margin: 0;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 700;
      line-height: 1;
      cursor: pointer;
      border: 1px solid currentColor;
      background: rgba(255, 255, 255, 0.78);
      color: inherit;
      font-family: inherit;
    }

    .holiday-slim-btn:hover:not(:disabled) {
      background: #ffffff;
    }

    .holiday-slim-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .privacy-toggle-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .privacy-toggle-btn.is-active {
      background: var(--primary-soft);
      color: var(--primary);
      border-color: #9dd4c4;
    }

    .privacy-blur {
      transition: filter 150ms ease;
    }

    body.privacy-mode .privacy-blur {
      filter: blur(5px);
      user-select: none;
    }

    .week-col-head {
      padding: 9px 10px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.84rem;
      font-weight: 700;
    }

    .week-col-body {
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }

    .week-slot-card {
      appearance: none;
      width: 100%;
      text-align: left;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 9px;
      background: var(--surface);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
      transition: background-color 150ms ease, border-color 150ms ease;
    }

    .week-slot-card:hover { border-color: var(--primary); background: #f9fbfa; }
    .week-slot-card.status-PENDING { background: #fdfbf5; border-color: #e6dcc2; }
    .week-slot-card.status-CANCELLED { opacity: 0.6; }
    .week-slot-card.status-COMPLETED { background: #f8fafc; }
    .week-slot-card.status-NO_SHOW { background: #fdf8f5; }

    .week-slot-time { font-size: 0.78rem; font-weight: 700; color: var(--primary); font-variant-numeric: tabular-nums; }
    .week-slot-name { font-size: 0.82rem; font-weight: 650; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .week-slot-mod { font-size: 0.72rem; color: var(--muted); }
    .week-pay-inline {
      margin-top: 3px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.71rem;
      font-weight: 600;
      color: var(--muted);
    }

    .new-appt-grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 18px;
      align-items: start;
    }

    .nc-time-pair {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .nc-time-pair .field {
      min-width: 0;
    }

    .nc-time-pair .time-control {
      display: flex;
      width: 100%;
      gap: 6px;
    }

    .nc-time-pair .time-input {
      flex: 1 1 auto;
      width: 100%;
      min-width: 0;
    }

    @media (max-width: 920px) {
      .new-appt-grid { grid-template-columns: 1fr; }
      .summary-sticky-card { position: static; }
    }

    .dashboard-grid > *,
    .new-appt-grid > *,
    .patient-profile-grid > *,
    .settings-grid > *,
    .grid-2 > * {
      min-width: 0;
      max-width: 100%;
    }

    .form-block {
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      min-width: 0;
      max-width: 100%;
      background: var(--surface-muted);
      margin-bottom: 14px;
    }

    .form-block-title {
      margin: 0 0 12px;
      font-size: 0.96rem;
      font-weight: 750;
      color: var(--primary);
    }

    .dur-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }

    .dur-btn {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      border-radius: 8px;
      padding: 6px 11px;
      font-size: 0.82rem;
      font-weight: 650;
      cursor: pointer;
    }

    .dur-btn.active {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }

    .free-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }

    .free-chip {
      appearance: none;
      border: 1px solid var(--primary-border);
      background: var(--primary-soft);
      color: var(--primary);
      border-radius: 8px;
      padding: 5px 10px;
      font-size: 0.82rem;
      font-weight: 650;
      cursor: pointer;
    }

    .free-chip.active {
      background: var(--primary);
      color: #ffffff;
      border-color: var(--primary);
    }

    .summary-sticky-card {
      position: sticky;
      top: 16px;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px;
      background: var(--surface);
      box-shadow: 0 1px 2px rgba(17, 36, 29, 0.04);
    }

    .sum-row {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px solid #eef2f0;
      font-size: 0.88rem;
    }

    .sum-row strong {
      text-align: right;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .inline-input-row {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }

    .inline-input-row input {
      flex: 1 1 160px;
      min-width: 0;
    }

    #weekly-editor {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px 12px;
      align-items: start;
    }

    @media (max-width: 1023px) {
      #weekly-editor {
        grid-template-columns: 1fr;
      }
    }

    .day-block {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
      margin-bottom: 0;
      background: var(--surface-muted);
    }

    .day-block.inactive { opacity: 0.78; }
    .day-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; flex-wrap: wrap; }
    .day-head-left { display: flex; align-items: center; gap: 10px; }
    .day-toggle { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.84rem; color: var(--muted); font-weight: 600; }
    .day-toggle input { width: 16px; height: 16px; accent-color: var(--primary); margin: 0; }
    .shift-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
    .shift-row input[type="time"],
    .shift-row .time-input { width: 76px; min-width: 72px; padding: 7px 6px; font-size: 0.88rem; }
    .shift-row .time-ampm-select { width: 64px; min-width: 62px; padding: 7px 4px; font-size: 0.84rem; }

    .check-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-muted);
      font-size: 0.92rem;
      font-weight: 600;
    }

    .check-row input { width: 18px; height: 18px; accent-color: var(--primary); }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 25, 21, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 60;
    }

    .modal-backdrop.confirm-layer { z-index: 80; }

    .modal-card {
      width: 100%;
      max-width: 560px;
      max-height: 90vh;
      max-height: 90dvh;
      overflow-y: auto;
      scrollbar-gutter: stable;
      -webkit-overflow-scrolling: touch;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 22px;
      box-shadow: var(--shadow-md);
    }

    .modal-card.compact { max-width: 460px; }
    .modal-card.modal-card-closing { max-width: 560px; }

    .mc-form-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 12px;
    }

    .mc-period-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(110px, 1fr);
      gap: 10px;
    }

    .fin-fiscal-note {
      margin: -4px 0 14px;
      font-size: 0.76rem;
      line-height: 1.45;
      color: var(--muted);
    }

    .modal-actions {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }

    .confirm-summary-box {
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-muted);
      padding: 11px 13px;
      margin-bottom: 12px;
      font-size: 0.9rem;
    }

    .subtabs {
      display: flex;
      gap: 8px;
      margin-bottom: 14px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 10px;
    }

    .autocomplete-box {
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
      max-height: 180px;
      overflow-y: auto;
      margin-top: 4px;
    }

    .autocomplete-item {
      appearance: none;
      width: 100%;
      text-align: left;
      border: none;
      background: transparent;
      padding: 9px 12px;
      cursor: pointer;
      border-bottom: 1px solid #eef2f0;
      font-size: 0.88rem;
    }

    .autocomplete-item:hover { background: var(--primary-soft); }

    .empty { text-align: center; color: var(--muted); padding: 24px 12px; font-size: 0.92rem; }
    .hidden { display: none !important; }

    .patients-toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      margin-bottom: 14px;
    }

    .patients-search-wrap {
      flex: 1 1 240px;
      min-width: 220px;
    }

    #patient-filter-status {
      flex: 0 1 auto;
      width: auto;
      min-width: 204px;
    }

    #patient-filter-group {
      flex: 0 1 auto;
      width: auto;
      min-width: 192px;
    }

    .cols-wrap {
      position: relative;
      margin-left: auto;
    }

    #patient-cols-btn {
      white-space: nowrap;
      min-width: 108px;
    }

    .cols-popover {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      z-index: 45;
      width: 210px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
      box-shadow: 0 12px 30px rgba(15, 25, 21, 0.14);
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .cols-popover label {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
    }

    .cols-popover input { width: 15px; height: 15px; accent-color: var(--primary); margin: 0; }

    .table-scroll-wrap {
      width: 100%;
      max-width: 100%;
      overflow-x: auto;
      scrollbar-gutter: stable;
      -webkit-overflow-scrolling: touch;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
    }

    .patients-table {
      width: 100%;
      border-collapse: collapse;
      min-width: 780px;
      font-size: 0.87rem;
    }

    .finance-table {
      min-width: 680px;
    }

    .patients-table th {
      text-align: left;
      padding: 11px 12px;
      background: var(--surface-muted);
      color: var(--muted);
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      border-bottom: 1px solid var(--border);
      white-space: nowrap;
    }

    .patients-table td {
      padding: 11px 12px;
      border-bottom: 1px solid #eef2f0;
      vertical-align: middle;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    .patients-table td .patient-cell,
    .patients-table td .tag-chips-row {
      white-space: normal;
    }

    .patients-table td .item-actions {
      flex-wrap: nowrap;
    }

    .patients-table tbody tr {
      cursor: pointer;
      transition: background-color 160ms var(--ease-ui);
    }

    .patients-table tbody tr:hover {
      background: #f3f8f5;
    }

    .patients-table tbody tr:last-child td {
      border-bottom: none;
    }

    .patient-cell {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 200px;
    }

    .patient-avatar {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.78rem;
      font-weight: 800;
      flex-shrink: 0;
    }

    .tag-chips-row {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }

    .tag-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      font-size: 0.75rem;
      font-weight: 650;
      white-space: nowrap;
    }

    .tag-chip-rm {
      appearance: none;
      border: none;
      background: transparent;
      color: inherit;
      cursor: pointer;
      font-weight: 800;
      padding: 0 2px;
      line-height: 1;
    }

    .tag-suggest-btn {
      appearance: none;
      border: 1px dashed var(--border);
      background: var(--surface);
      color: var(--muted);
      border-radius: 999px;
      padding: 3px 10px;
      font-size: 0.76rem;
      font-weight: 650;
      cursor: pointer;
    }

    .tag-suggest-btn:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    .patient-profile-grid {
      display: grid;
      grid-template-columns: 220px 1fr;
      gap: 18px;
      align-items: start;
    }

    @media (max-width: 860px) {
      .patient-profile-grid { grid-template-columns: 1fr; }
    }

    .pf-nav {
      display: flex;
      flex-direction: column;
      gap: 5px;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px;
      background: var(--surface-muted);
    }

    @media (max-width: 860px) {
      .pf-nav { flex-direction: row; flex-wrap: wrap; }
    }

    .pf-nav-btn {
      appearance: none;
      text-align: left;
      padding: 9px 12px;
      border-radius: 9px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted);
      font-size: 0.88rem;
      font-weight: 650;
      cursor: pointer;
    }

    .pf-nav-btn:hover { background: var(--surface); color: var(--text); }
    .pf-nav-btn.active { background: var(--surface); color: var(--primary); border-color: var(--primary-border); }

    .settings-grid {
      display: grid;
      grid-template-columns: 230px 1fr;
      gap: 20px;
      align-items: start;
    }

    .settings-nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 10px;
      background: var(--surface-muted);
    }

    .settings-nav-group {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: #7c8f88;
      margin-top: 12px;
      padding: 12px 8px 4px;
      border-top: 1px solid var(--border);
      user-select: none;
      pointer-events: none;
      cursor: default;
    }

    .settings-nav-group:first-child {
      margin-top: 0;
      padding-top: 2px;
      border-top: none;
    }

    .settings-nav-btn {
      appearance: none;
      text-align: left;
      margin-left: 4px;
      padding: 9px 12px;
      border-radius: 9px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text);
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .settings-nav-btn:hover { background: var(--surface); border-color: var(--border); color: var(--primary); }
    .settings-nav-btn.active { background: var(--primary-soft); color: var(--primary); border-color: var(--primary-border); font-weight: 700; }

    .settings-link-preview {
      margin-top: 12px;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .settings-link-url {
      font-size: 0.9rem;
      font-weight: 650;
      color: var(--primary);
      word-break: break-all;
    }

    .settings-footer {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }

    @media (max-width: 860px) {
      .settings-grid { grid-template-columns: 1fr; }
      .settings-nav {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
        padding: 8px;
      }
      .settings-nav-group { display: none; }
      .settings-nav-btn {
        margin-left: 0;
        text-align: center;
        white-space: normal;
        line-height: 1.25;
        font-size: 0.83rem;
        padding: 9px 8px;
      }
    }

    .pix-qr-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-muted);
      margin-bottom: 12px;
    }

    .pix-qr-img {
      width: min(210px, 60vw);
      max-width: 210px;
      height: auto;
      aspect-ratio: 1 / 1;
      border-radius: 10px;
      background: #ffffff;
      padding: 8px;
      border: 1px solid var(--border);
    }

    .pix-code-box {
      width: 100%;
      font-family: monospace;
      font-size: 0.78rem;
      padding: 10px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: #ffffff;
      color: var(--text);
      resize: none;
      word-break: break-all;
    }

    .receipt-sheet {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      background: #ffffff;
    }

    .receipt-header {
      border-bottom: 2px solid var(--primary);
      padding-bottom: 12px;
      margin-bottom: 14px;
    }

    .receipt-brand-logo {
      display: block;
      height: 52px;
      width: auto;
      aspect-ratio: 16 / 9;
      object-fit: contain;
      margin: 0 0 6px;
    }

    .receipt-footer-brand {
      margin-top: 12px;
      padding-top: 8px;
      border-top: 1px solid var(--border);
      font-size: 0.72rem;
      color: var(--muted);
      text-align: right;
    }

    .receipt-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 0;
      border-bottom: 1px solid #eef2f0;
      font-size: 0.92rem;
    }

    .agenda-mobile-more-btn {
      display: none;
    }

    @media (max-width: 768px) {
      .panel-card {
        padding: 16px;
      }
      .metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      #tab-finance .metrics-grid-3 {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      #tab-finance .metrics-grid-3 > .metric-card:last-child {
        grid-column: 1 / -1;
      }
      #tab-finance .metrics-grid-3 .metric-card {
        min-height: 78px;
        padding: 12px 14px;
      }
      #tab-finance .metrics-grid-3 .metric-value {
        font-size: 1.28rem;
      }
      .metrics-grid-3:not(#tab-finance .metrics-grid-3),
      .metrics-grid.metrics-grid-3:not(#tab-finance .metrics-grid-3),
      .grid-2,
      .dashboard-grid,
      .new-appt-grid,
      .patient-profile-grid,
      .settings-grid {
        grid-template-columns: 1fr;
        gap: 12px;
      }
      .filters {
        flex-direction: column;
        align-items: stretch;
      }
      .filters .field {
        min-width: 0 !important;
        width: 100%;
      }
      .filters > .btn {
        width: 100%;
      }
      .patients-toolbar {
        flex-direction: column;
        align-items: stretch;
        gap: 10px;
      }
      .patients-search-wrap,
      #patient-filter-status,
      #patient-filter-group,
      .cols-wrap {
        flex: 0 0 auto;
        min-height: 0;
        height: auto;
      }
      .patients-toolbar > *,
      .patients-toolbar select,
      .patients-toolbar input {
        width: 100% !important;
        min-width: 0 !important;
      }
      .cols-wrap {
        margin-left: 0;
        width: 100%;
      }
      .cols-wrap > .btn {
        width: 100%;
      }
      .cols-popover {
        left: 0;
        right: auto;
        width: 100%;
        max-width: 260px;
      }
      #tab-patients .table-scroll-wrap,
      #tab-finance .table-scroll-wrap {
        border: none;
        border-radius: 0;
        background: transparent;
        overflow: visible;
      }
      #tab-patients .patients-table,
      #tab-finance .finance-table {
        min-width: 0;
        width: 100%;
        display: block;
      }
      #tab-patients .patients-table thead,
      #tab-finance .finance-table thead {
        display: none;
      }
      #tab-patients .patients-table tbody,
      #tab-finance .finance-table tbody {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      #tab-patients .patients-table tbody tr {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 6px 10px;
        padding: 13px 14px;
        border: 1px solid var(--border);
        border-radius: 12px;
        background: var(--surface);
        box-shadow: var(--shadow-xs);
      }
      #tab-patients .patients-table td {
        padding: 0;
        border-bottom: none;
        white-space: normal;
      }
      #tab-patients .patients-table td.pt-cell-main {
        grid-column: 1;
        min-width: 0;
      }
      #tab-patients .patients-table .patient-cell {
        min-width: 0;
      }
      #tab-patients .patients-table td.pt-cell-status {
        grid-column: 2;
        justify-self: end;
      }
      #tab-patients .patients-table td.pt-cell-field {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-top: 6px;
        border-top: 1px solid #eef2f0;
        font-size: 0.84rem;
        text-align: right;
        overflow-wrap: anywhere;
      }
      #tab-patients .patients-table td.pt-cell-field::before {
        content: attr(data-col-label);
        color: var(--muted);
        font-size: 0.78rem;
        font-weight: 600;
        text-align: left;
        flex-shrink: 0;
      }
      #tab-finance .finance-table tbody tr {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: start;
        gap: 8px 10px;
        padding: 13px 14px;
        border: 1px solid var(--border);
        border-radius: 12px;
        background: var(--surface);
        box-shadow: var(--shadow-xs);
      }
      #tab-finance .finance-table td {
        padding: 0;
        border-bottom: none;
        white-space: normal;
      }
      #tab-finance .finance-table td.fin-cell-patient {
        grid-column: 1;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      #tab-finance .finance-table td.fin-cell-status {
        grid-column: 2;
        justify-self: end;
      }
      #tab-finance .finance-table td.fin-cell-date {
        grid-column: 1;
        font-size: 0.82rem;
        color: var(--muted);
      }
      #tab-finance .finance-table td.fin-cell-value {
        grid-column: 2;
        justify-self: end;
        white-space: nowrap;
        font-size: 0.94rem;
      }
      #tab-finance .finance-table td.fin-cell-actions {
        grid-column: 1 / -1;
        border-top: 1px solid #eef2f0;
        padding-top: 9px;
      }
      #tab-finance .finance-table td.fin-cell-actions .item-actions {
        flex-wrap: wrap;
        width: 100%;
      }
      #tab-finance .finance-table td.fin-cell-actions .btn {
        flex: 1 1 auto;
      }
      #tab-patients .patients-table tr.skeleton-table-row,
      #tab-finance .finance-table tr.skeleton-table-row {
        min-height: 86px;
      }
      #tab-patients .patients-table tr.skeleton-table-row td,
      #tab-finance .finance-table tr.skeleton-table-row td {
        height: auto;
      }
      #tab-agenda > .section-header {
        margin-bottom: 6px;
      }
      #tab-agenda .agenda-top-bar {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-items: center;
        gap: 8px;
      }
      #tab-agenda #agenda-cal-nav {
        grid-column: 1 / -1;
        width: 100%;
        min-width: 0;
        justify-content: space-between;
        gap: 6px 8px;
      }
      #tab-agenda .agenda-header-controls {
        display: contents;
      }
      #tab-agenda .view-toggle {
        grid-column: 1 / -1;
        width: 100%;
        display: flex;
        flex-wrap: nowrap;
        gap: 2px;
      }
      #tab-agenda .view-toggle button {
        flex: 1 1 0;
        min-width: 0;
        white-space: nowrap;
        text-align: center;
        padding: 8px 4px;
        font-size: 0.78rem;
      }
      .agenda-mobile-more-btn {
        display: inline-flex;
        grid-column: 1;
        width: 100%;
        justify-content: center;
        white-space: nowrap;
      }
      #tab-agenda .new-menu-wrap {
        grid-column: 2;
        width: 100%;
        justify-self: stretch;
      }
      #tab-agenda #agenda-new-btn {
        width: 100%;
        justify-content: center;
      }
      #tab-agenda:not(.is-mobile-expanded) .type-filter-toggle,
      #tab-agenda:not(.is-mobile-expanded) .agenda-filters-wrap,
      #tab-agenda:not(.is-mobile-expanded) .agenda-subbar {
        display: none;
      }
      #tab-agenda.is-mobile-expanded .type-filter-toggle {
        grid-column: 1 / -1;
        width: 100%;
        justify-content: space-between;
      }
      #tab-agenda.is-mobile-expanded .type-filter-toggle button {
        flex: 1 1 0;
      }
      #tab-agenda.is-mobile-expanded .agenda-filters-wrap {
        grid-column: 1 / -1;
        width: 100%;
      }
      #tab-agenda.is-mobile-expanded #agenda-filters-btn {
        width: 100%;
        justify-content: center;
      }
      #tab-agenda.is-mobile-expanded .agenda-subbar {
        padding: 8px 0 10px;
        margin-bottom: 10px;
      }
      .agenda-holiday-legend {
        font-size: 0.74rem;
        margin-bottom: 8px;
      }
      .month-weekdays,
      .month-grid {
        gap: 4px;
      }
      .month-weekdays span {
        font-size: 0.72rem;
        padding: 3px 0;
      }
      .month-cell {
        min-height: 74px;
        padding: 4px;
        border-radius: 8px;
        gap: 3px;
      }
      .month-day-btn {
        font-size: 0.78rem;
        padding: 2px 4px;
        min-width: 26px;
        min-height: 26px;
      }
      .month-pill {
        font-size: 0.66rem;
        padding: 2px 4px;
        border-radius: 5px;
        line-height: 1.2;
      }
      .btn:not(.btn-sm),
      input[type="text"],
      input[type="tel"],
      input[type="email"],
      input[type="number"],
      input[type="date"],
      input[type="time"],
      select,
      .nav-item,
      .settings-nav-btn,
      .pf-nav-btn,
      .view-toggle button,
      .menu-toggle {
        min-height: 44px;
      }
      .menu-toggle {
        width: 44px;
        height: 44px;
      }
      .btn-sm {
        min-height: 38px;
        padding: 8px 11px;
      }
      .date-cal-btn {
        width: 38px;
        height: 38px;
        right: 4px;
      }
      .date-field-wrap input {
        padding-right: 44px;
      }
      .ptbr-cal-popover {
        max-width: calc(100vw - 16px);
      }
      .modal-backdrop {
        padding: 12px;
      }
      .modal-card {
        max-height: 90dvh;
        padding: 16px;
        border-radius: 14px;
      }
      .modal-card .btn:not(.btn-sm) {
        min-height: 44px;
      }
      .modal-card .section-header .btn-sm {
        min-width: 40px;
        min-height: 40px;
      }
      .pf-nav {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
        padding: 8px;
      }
      .pf-nav-btn {
        text-align: center;
        white-space: normal;
        line-height: 1.25;
        font-size: 0.83rem;
        padding: 9px 8px;
      }
      .shift-row select {
        width: 100% !important;
        min-width: 0;
        flex: 1 1 140px;
      }
    }

    @media (max-width: 480px) {
      .main-area {
        padding: calc(16px + env(safe-area-inset-top, 0px)) 12px 36px;
      }
      #tab-agenda .view-toggle button {
        padding: 8px 2px;
        font-size: 0.74rem;
      }
      .panel-card {
        padding: 14px;
        border-radius: 14px;
      }
      .form-block {
        padding: 12px;
      }
      .metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      #tab-overview .metric-card {
        min-height: 84px;
        padding: 12px;
      }
      #tab-overview .metric-value {
        font-size: 1.32rem;
      }
      .view-toggle {
        width: 100%;
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }
      .view-toggle button {
        padding: 8px 4px;
        font-size: 0.78rem;
      }
      .month-weekdays,
      .month-grid {
        gap: 2px;
      }
      .month-cell {
        min-height: 50px;
        padding: 4px 2px;
        border-radius: 7px;
        gap: 2px;
      }
      .modal-backdrop {
        padding: 8px;
      }
      .modal-card {
        padding: 14px;
        max-height: 90dvh;
      }
      .modal-actions {
        flex-direction: column-reverse;
        width: 100%;
      }
      .modal-actions .btn {
        width: 100%;
      }
      .settings-footer .btn,
      #pf-actions-bar .btn,
      .pf-header-actions .btn {
        width: 100%;
      }
      .pf-header-actions {
        width: 100%;
      }
      .receipt-sheet {
        padding: 14px;
      }
      .receipt-row {
        flex-direction: column;
        gap: 2px;
      }
      .shift-row input[type="time"],
      .shift-row .time-input,
      .time-control:not(.nc-time-pair .time-control) .time-input {
        width: 82px;
        flex: 0 0 auto;
        min-width: 76px;
      }
      .time-control {
        flex-wrap: nowrap;
      }
      .fin-month-controls {
        width: 100%;
        justify-content: space-between;
      }
      #fin-month-label {
        min-width: 0 !important;
        flex: 1;
      }
      .pending-alert-card {
        flex-direction: column;
        align-items: flex-start;
      }
      .item-card > .item-actions {
        width: 100%;
      }
      .appt-grid-header {
        display: none;
      }
      .appt-row,
      .appt-row.has-date,
      #pf-sessions-list .appt-row,
      #pf-sessions-list .appt-row.has-date {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
      }
      .appt-col-badges {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
      }
      .appt-row-actions,
      #pf-sessions-list .appt-row-actions {
        width: 100%;
        justify-content: flex-start;
        flex-wrap: wrap;
        margin-left: 0;
      }
      .appt-row-actions .btn {
        flex: 1 1 auto;
      }
      .ad-actions-row .btn {
        flex: 1 1 auto;
      }
      #requests-wa-link {
        width: 100%;
      }
      .shift-row > .btn-sm {
        width: 100%;
      }
      .inline-input-row .btn,
      .holiday-day-banner:not(.holiday-slim-bar) .holiday-banner-actions .btn,
      .holiday-card .item-actions .btn,
      .waiting-list-item .item-actions .btn {
        width: 100%;
      }
      .waiting-list-item {
        flex-direction: column;
        align-items: stretch;
      }
      .agenda-holiday-legend {
        gap: 8px;
      }
    }

    .doc-var-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }

    .doc-var-btn {
      appearance: none;
      border: 1px dashed var(--border);
      background: var(--surface);
      color: var(--primary);
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 0.76rem;
      font-weight: 650;
      cursor: pointer;
    }

    .doc-var-btn:hover {
      border-color: var(--primary);
      background: var(--primary-soft);
    }

    .evo-content {
      white-space: pre-wrap;
      font-size: 0.88rem;
      color: var(--text);
      margin-top: 6px;
      line-height: 1.5;
    }

    .doc-print-sheet {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 24px;
      background: #ffffff;
    }

    .doc-print-header {
      border-bottom: 2px solid var(--primary);
      padding-bottom: 12px;
      margin-bottom: 16px;
    }

    .doc-print-body {
      white-space: pre-wrap;
      line-height: 1.65;
      font-size: 0.94rem;
      color: var(--text);
      margin-bottom: 24px;
    }

    .doc-print-signature {
      border-top: 1px solid var(--border);
      padding-top: 14px;
      text-align: center;
      font-size: 0.88rem;
      color: var(--muted);
    }

    @media (max-width: 640px) {
      .appt-grid-header {
        display: none;
      }
      .appt-row,
      .appt-row.has-date,
      #pf-sessions-list .appt-row,
      #pf-sessions-list .appt-row.has-date {
        display: flex;
        flex-direction: column;
        align-items: stretch;
      }
      .appt-col-badges {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
      }
      .appt-row-actions,
      #pf-sessions-list .appt-row-actions {
        width: 100%;
        justify-content: flex-start;
        flex-wrap: wrap;
        margin-left: 0;
      }
      .mc-period-grid {
        grid-template-columns: 1fr;
      }
      .holiday-day-banner:not(.holiday-slim-bar) {
        flex-direction: column;
        align-items: stretch;
      }
      .holiday-day-banner:not(.holiday-slim-bar) .holiday-banner-actions {
        justify-content: flex-start;
      }
      .wd-full {
        display: none;
      }
      .wd-compact {
        display: inline;
      }
      .month-weekdays,
      .month-grid {
        gap: 4px;
      }
      .month-weekdays span {
        font-size: 0.74rem;
        padding: 3px 0;
      }
      .month-cell {
        min-height: 54px;
        padding: 5px 2px;
        border-radius: 8px;
        align-items: center;
        justify-content: flex-start;
        gap: 3px;
      }
      .month-cell-head {
        justify-content: center;
        width: 100%;
      }
      .month-add-btn {
        display: none;
      }
      .month-cell-desktop {
        display: none;
      }
      .month-mobile-indicators {
        display: flex;
      }
      .month-day-btn {
        font-size: 0.82rem;
        padding: 2px 6px;
        min-width: 28px;
        min-height: 28px;
      }
      .month-cell.selected .month-day-btn {
        background: var(--primary);
        color: #ffffff;
      }
      .month-day-panel {
        padding: 12px;
        margin-top: 12px;
      }
      .month-day-panel-actions {
        width: 100%;
      }
      .month-day-panel-actions .btn {
        flex: 1 1 130px;
      }
      .doc-print-sheet {
        padding: 14px;
      }
      .ovw-hero-actions {
        width: 100%;
      }
      .ovw-hero-actions .btn {
        flex: 1 1 140px;
      }
      .item-actions {
        gap: 8px;
      }
    }

    @keyframes panelFadeSlide {
      0% {
        opacity: 0;
        transform: translateY(4px);
      }
      100% {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes contentRevealIn {
      0% {
        opacity: 0;
        transform: translateY(5px);
      }
      100% {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .content-reveal {
      animation: contentRevealIn 250ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    @keyframes skeletonPulse {
      0%, 100% {
        opacity: 0.6;
      }
      50% {
        opacity: 0.95;
      }
    }

    @keyframes skeletonShimmer {
      0% {
        background-position: 100% 0;
      }
      100% {
        background-position: -100% 0;
      }
    }

    @keyframes modalBackdropIn {
      0% {
        opacity: 0;
      }
      100% {
        opacity: 1;
      }
    }

    @keyframes modalCardIn {
      0% {
        opacity: 0;
        transform: translateY(6px);
      }
      100% {
        opacity: 1;
        transform: translateY(0);
      }
    }

    section[id^="tab-"]:not(.hidden),
    #agenda-year-pane:not(.hidden),
    #agenda-month-pane:not(.hidden),
    #agenda-week-pane:not(.hidden),
    #agenda-day-pane:not(.hidden),
    #agenda-list-pane:not(.hidden),
    .settings-pane:not(.hidden),
    .pf-pane:not(.hidden),
    .month-day-panel:not(.hidden),
    .alert.visible {
      animation: panelFadeSlide 200ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .metric-card {
      min-height: 108px;
    }

    #ovw-pending-list {
      min-height: 120px;
    }

    #agenda-year-pane {
      min-height: 520px;
    }

    #agenda-month-pane {
      min-height: 480px;
    }

    #agenda-week-pane {
      min-height: 620px;
    }

    #agenda-day-pane {
      min-height: 560px;
    }

    #agenda-list-pane {
      min-height: 260px;
    }

    .table-scroll-wrap.is-loading {
      min-height: 260px;
    }

    #requests-list {
      min-height: 160px;
    }

    .skeleton-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 4px 0;
    }

    .skeleton-shimmer,
    .skeleton-line {
      background: linear-gradient(90deg, var(--skeleton-base) 25%, var(--skeleton-highlight) 50%, var(--skeleton-base) 75%);
      background-size: 220% 100%;
      animation: skeletonShimmer 1.5s ease-in-out infinite;
    }

    .skeleton-line {
      height: 42px;
      border-radius: 10px;
      border: 1px solid var(--border);
    }

    .skeleton-line.is-tall {
      height: 88px;
    }

    .skeleton-line.is-short {
      height: 16px;
      width: 65%;
      border: none;
    }

    .skeleton-table-row td {
      padding: 12px;
      height: 60px;
    }

    .skeleton-cell-bar {
      height: 13px;
      border-radius: 6px;
      width: 96px;
    }

    .skeleton-cell-bar.w-xs { width: 42px; }
    .skeleton-cell-bar.w-sm { width: 76px; }
    .skeleton-cell-bar.w-md { width: 118px; }
    .skeleton-cell-bar.w-lg { width: 158px; }

    .skeleton-pill {
      display: inline-block;
      height: 22px;
      width: 72px;
      border-radius: 999px;
    }

    .skeleton-pill.is-wide {
      width: 98px;
    }

    .skeleton-patient-cell {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 200px;
    }

    .skeleton-avatar {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      flex-shrink: 0;
    }

    .skeleton-lines-col {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
      min-width: 0;
    }

    .skeleton-card-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 13px 14px;
      min-height: 62px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface);
    }

    .skeleton-list-row {
      display: grid;
      grid-template-columns: var(--appt-grid-cols-date);
      align-items: center;
      column-gap: 12px;
      row-gap: 8px;
      padding: 13px 14px;
      min-height: 56px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
    }

    @media (max-width: 768px) {
      .skeleton-list-row {
        grid-template-columns: 1fr;
      }
    }

    .skeleton-year-card {
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      padding: 10px;
      min-height: 204px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .skeleton-month-cell {
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
      min-height: 102px;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    @media (max-width: 768px) {
      .skeleton-month-cell {
        min-height: 74px;
        padding: 4px;
        border-radius: 8px;
      }
    }

    @media (max-width: 640px) {
      .skeleton-month-cell {
        min-height: 54px;
        padding: 5px 2px;
        align-items: center;
      }
    }

    @media (max-width: 480px) {
      .skeleton-month-cell {
        min-height: 50px;
        padding: 4px 2px;
      }
    }

    .skeleton-week-mobile {
      display: none;
      flex-direction: column;
      gap: 10px;
    }

    @media (max-width: 768px) {
      .skeleton-week-mobile {
        display: flex;
      }
    }

    .skeleton-timeline {
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      overflow: hidden;
    }

    .skeleton-timeline-head {
      display: grid;
      grid-template-columns: 56px repeat(7, minmax(0, 1fr));
      gap: 8px;
      padding: 10px 12px;
      border-bottom: 1px solid var(--border);
      background: var(--surface-muted);
    }

    .skeleton-timeline.is-day .skeleton-timeline-head {
      grid-template-columns: 60px minmax(0, 1fr);
    }

    .skeleton-timeline-row {
      display: grid;
      grid-template-columns: 56px minmax(0, 1fr);
      gap: 12px;
      align-items: center;
      height: 60px;
      padding: 0 12px;
      border-top: 1px solid #eef2f0;
    }

    .modal-backdrop:not(.hidden) {
      animation: modalBackdropIn 200ms ease-out;
      backdrop-filter: blur(2px);
    }

    .modal-backdrop:not(.hidden) .modal-card {
      animation: modalCardIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .btn,
    .nav-item,
    .settings-nav-btn,
    .pf-nav-btn,
    .view-toggle button,
    .doc-var-btn,
    .google-btn,
    .month-cell,
    .metric-card,
    .item-card,
    .timeline-event,
    .appt-row {
      transition: background-color 160ms var(--ease-ui), border-color 160ms var(--ease-ui), color 160ms var(--ease-ui), box-shadow 160ms var(--ease-ui), transform 160ms var(--ease-ui);
    }

    .btn:not(:disabled):active,
    .doc-var-btn:active {
      transform: translateY(1px);
    }

    .btn:focus-visible,
    .nav-item:focus-visible,
    .settings-nav-btn:focus-visible,
    .pf-nav-btn:focus-visible,
    .view-toggle button:focus-visible,
    .month-day-btn:focus-visible,
    .doc-var-btn:focus-visible,
    .google-btn:focus-visible {
      outline: 2px solid rgba(19, 74, 49, 0.42);
      outline-offset: 2px;
    }

    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible {
      outline: none;
      border-color: var(--primary);
      box-shadow: var(--ring-focus);
    }

    .btn.is-copied {
      background: var(--primary-soft) !important;
      color: var(--primary) !important;
      border-color: var(--primary-border) !important;
    }

    .table-scroll-wrap {
      scroll-behavior: smooth;
      overscroll-behavior-x: contain;
    }

    .panel-card,
    .metric-card,
    .item-card,
    .topbar-left,
    .topbar-left > div,
    .summary-hero > div,
    .item-card > div {
      min-width: 0;
    }

    .receipt-row {
      align-items: baseline;
      gap: 12px;
    }

    .receipt-row > span:last-child,
    .receipt-row > strong {
      overflow-wrap: anywhere;
    }

    .pf-header-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }

    .pay-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      line-height: 1.25;
      white-space: nowrap;
    }

    .pay-badge-PAID {
      background: var(--primary-soft);
      color: var(--primary);
      border: 1px solid #b9dfd4;
    }

    .pay-badge-PENDING {
      background: var(--warn-bg);
      color: var(--warn-text);
      border: 1px solid var(--warn-border);
    }

    .pay-badge-EXEMPT {
      background: #f1f5f3;
      color: var(--muted);
      border: 1px solid var(--border);
    }

    .pay-dot {
      display: inline-block;
      width: 6px;
      height: 6px;
      border-radius: 999px;
      flex-shrink: 0;
    }

    .pay-dot-PAID { background: var(--primary); }
    .pay-dot-PENDING { background: #d97706; }
    .pay-dot-EXEMPT { background: #94a3b8; }

    .month-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .week-slot-pay {
      margin-top: 4px;
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 28px 20px;
      text-align: center;
      border: 1px dashed var(--border-strong);
      border-radius: 12px;
      background: #fcfcf9;
    }

    .empty-state-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: var(--primary-soft);
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 2px;
    }

    .empty-state-title {
      font-size: 0.94rem;
      font-weight: 700;
      color: var(--text);
    }

    .empty-state-sub {
      font-size: 0.84rem;
      color: var(--muted);
      max-width: 420px;
      line-height: 1.5;
    }

    .price-hint {
      margin-top: 4px;
      font-size: 0.78rem;
      color: var(--primary);
    }

    .holiday-day-banner:not(.holiday-slim-bar) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 14px;
      border-radius: 10px;
      border: 1px solid var(--holiday-border);
      background: var(--holiday-bg);
      margin-bottom: 12px;
      width: 100%;
    }

    .holiday-day-banner:not(.holiday-slim-bar).is-open {
      border-color: var(--holiday-open-border);
      background: var(--holiday-open-bg);
    }

    .holiday-day-banner:not(.holiday-slim-bar).is-past {
      border-color: var(--border);
      background: var(--surface-muted);
    }

    .holiday-banner-main {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
      flex: 1 1 240px;
    }

    .holiday-banner-eyebrow {
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--holiday-pill-text);
    }

    .holiday-day-banner.is-open .holiday-banner-eyebrow {
      color: var(--holiday-open-pill-text);
    }

    .holiday-day-banner.is-past .holiday-banner-eyebrow {
      color: var(--muted);
    }

    .holiday-banner-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .holiday-banner-name {
      font-size: 0.96rem;
      font-weight: 800;
      color: var(--text);
      overflow-wrap: anywhere;
    }

    .holiday-banner-sub {
      font-size: 0.83rem;
      color: var(--muted);
      overflow-wrap: anywhere;
    }

    .holiday-banner-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .holiday-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 800;
      line-height: 1.25;
      white-space: nowrap;
    }

    .holiday-status-pill.is-blocked {
      background: var(--holiday-pill-bg);
      color: var(--holiday-pill-text);
      border: 1px solid var(--holiday-border);
    }

    .holiday-status-pill.is-open {
      background: var(--holiday-open-pill-bg);
      color: var(--holiday-open-pill-text);
      border: 1px solid var(--holiday-open-border);
    }

    .holiday-status-pill.is-past {
      background: #f1f5f3;
      color: var(--muted);
      border: 1px solid var(--border);
    }

    .holidays-summary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 10px;
      font-size: 0.82rem;
      color: var(--muted);
    }

    .holidays-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      align-items: stretch;
    }

    .holidays-grid .holiday-card {
      flex-direction: row;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 12px;
    }

    .holidays-grid .holiday-card .item-main {
      min-width: 0;
      flex: 1 1 auto;
    }

    .holidays-grid .holiday-card .item-title {
      font-size: 0.87rem;
      line-height: 1.3;
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 4px 8px;
    }

    .holidays-grid .holiday-card .item-meta {
      font-size: 0.77rem;
      margin-top: 2px;
    }

    .holidays-grid .holiday-card .item-actions {
      justify-content: flex-end;
      flex-shrink: 0;
    }

    @media (max-width: 960px) {
      .holidays-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 640px) {
      .holidays-grid .holiday-card {
        flex-direction: column;
        align-items: stretch;
      }
      .holidays-grid .holiday-card .item-actions {
        justify-content: flex-start;
      }
    }

    .holiday-card {
      border: 1px solid var(--border);
      background: var(--surface);
    }

    .holiday-card.is-open {
      border-color: var(--primary-border);
      background: #f4f9f6;
    }

    .holiday-card.is-past {
      border-color: var(--border);
      background: var(--surface-muted);
      opacity: 0.74;
    }

    .holiday-day-banner,
    .holiday-card,
    .holiday-slim-bar,
    .week-holiday-chip,
    .presession-box,
    .waiting-list-banner {
      transition: background-color 150ms ease, border-color 150ms ease;
    }

    .nc-recurrence-box {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px dashed var(--border);
    }

    .presession-box {
      border-top: 1px solid var(--border);
      padding: 14px 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .presession-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }

    .presession-title {
      font-size: 0.74rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .presession-fin-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      font-size: 0.84rem;
      color: var(--text);
    }

    .presession-evo-label {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--muted);
    }

    .presession-excerpt {
      white-space: pre-wrap;
      font-size: 0.85rem;
      line-height: 1.45;
      color: var(--text);
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface-muted);
      overflow-wrap: anywhere;
    }

    .waiting-list-banner {
      border: 1px solid #bde0d5;
      border-left: 3px solid var(--primary);
      border-radius: 12px;
      background: #f4fbf8;
      padding: 14px 16px;
      margin-bottom: 14px;
      box-shadow: 0 1px 2px rgba(17, 36, 29, 0.04);
    }

    .waiting-list-banner-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }

    .waiting-list-banner-title {
      margin: 0;
      font-size: 0.96rem;
      font-weight: 800;
      color: var(--primary);
    }

    .waiting-list-banner-sub {
      margin: 2px 0 0;
      font-size: 0.83rem;
      color: var(--muted);
    }

    .waiting-list-items {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .waiting-list-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 11px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface);
    }

    .waiting-list-item-main {
      min-width: 0;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow-wrap: anywhere;
    }

    @media (max-width: 768px) {
      .ovw-hero-actions {
        width: 100%;
      }
      .ovw-hero-actions .btn {
        flex: 1 1 150px;
      }
      .table-scroll-wrap {
        border-radius: 10px;
      }
      .year-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .agenda-filters-popover {
        left: 0;
        right: auto;
        width: min(320px, calc(100vw - 32px));
      }
    }

    /* ---------- Agenda Robusta Stage 2 Styles ---------- */
    .agenda-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px 12px;
      margin-bottom: 10px;
    }

    .agenda-top-bar .week-nav {
      margin: 0;
      gap: 8px;
    }

    .agenda-header-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-left: auto;
    }

    @media (max-width: 768px) {
      .agenda-header-controls {
        margin-left: 0;
      }
    }

    .type-filter-toggle {
      display: inline-flex;
      padding: 3px;
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 9px;
      gap: 2px;
    }

    .type-filter-toggle button {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 0.78rem;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
    }

    .type-filter-toggle button.active {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 1px 2px rgba(17, 36, 29, 0.08);
    }

    .agenda-filters-wrap,
    .new-menu-wrap {
      position: relative;
      display: inline-flex;
    }

    .agenda-filters-popover {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      width: 290px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px;
      box-shadow: 0 10px 24px rgba(17, 36, 29, 0.12);
      z-index: 45;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .agenda-new-menu {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      min-width: 215px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 6px;
      box-shadow: 0 10px 24px rgba(17, 36, 29, 0.12);
      z-index: 46;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .agenda-new-menu button {
      appearance: none;
      width: 100%;
      border: none;
      background: transparent;
      color: var(--text);
      text-align: left;
      font-size: 0.84rem;
      font-weight: 600;
      padding: 8px 10px;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .agenda-new-menu button:hover {
      background: var(--surface-muted);
      color: var(--primary);
    }

    .agenda-subbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 0 12px;
      margin-bottom: 12px;
      border-bottom: 1px solid var(--border);
    }

    .agenda-subbar-group {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }

    .subbar-chip {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 36px;
      box-sizing: border-box;
      line-height: 1;
      white-space: nowrap;
      gap: 6px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface-muted);
      color: var(--text);
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }

    .subbar-chip:hover {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }

    .subbar-chip.btn-warn {
      background: var(--warn-bg);
      border-color: var(--warn-border);
      color: var(--warn-text);
    }

    .agenda-conflicts-banner {
      border: 1px solid var(--warn-border);
      background: var(--warn-bg);
      color: var(--warn-text);
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 12px;
      font-size: 0.83rem;
    }

    .conflicts-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-weight: 700;
      margin-bottom: 6px;
    }

    .conflicts-list {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.8rem;
    }

    /* Annual View (4x4 desktop, 2x mobile, 1x small) */
    .year-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
    }

    .year-month-card {
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: opacity 0.16s ease, border-color 0.16s ease;
    }

    .year-month-card.is-adjacent-year {
      opacity: 0.68;
      background: var(--surface-muted);
    }

    .year-month-card.is-adjacent-year:hover {
      opacity: 0.96;
    }

    .year-month-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .year-month-title-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--text);
      font-size: 0.86rem;
      font-weight: 700;
      padding: 2px 4px;
      border-radius: 6px;
      cursor: pointer;
      text-align: left;
    }

    .year-month-title-btn:hover {
      color: var(--primary);
      background: var(--primary-soft);
    }

    .year-mini-weekdays {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      text-align: center;
      font-size: 0.65rem;
      font-weight: 700;
      color: var(--muted);
    }

    .year-mini-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 2px;
    }

    .year-mini-day {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      border-radius: 6px;
      padding: 3px 1px 2px;
      min-height: 28px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      gap: 2px;
      font-size: 0.7rem;
      font-weight: 600;
      color: var(--text);
      cursor: pointer;
    }

    .year-mini-day:hover {
      background: var(--primary-soft);
      border-color: #c3e6da;
    }

    .year-mini-day.is-empty {
      visibility: hidden;
      pointer-events: none;
    }

    .year-mini-day.is-today {
      background: var(--primary);
      color: #ffffff;
    }

    .year-mini-day.is-day-blocked {
      background: repeating-linear-gradient(
        -45deg,
        rgba(100, 116, 139, 0.16) 0px,
        rgba(100, 116, 139, 0.16) 4px,
        #f1f5f9 4px,
        #f1f5f9 8px
      );
      border-color: #cbd5e1;
      color: #334155;
    }

    .year-mini-day.is-holiday-blocked {
      background: repeating-linear-gradient(
        -45deg,
        rgba(217, 119, 6, 0.14) 0px,
        rgba(217, 119, 6, 0.14) 4px,
        #fef3c7 4px,
        #fef3c7 8px
      );
      border-color: #f3d08a;
      color: #92400e;
    }

    .year-mini-day.is-today.is-day-blocked,
    .year-mini-day.is-today.is-holiday-blocked {
      box-shadow: inset 0 0 0 2px var(--primary);
    }

    .year-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 18px;
      align-items: center;
      margin-bottom: 12px;
      font-size: 0.78rem;
      color: var(--muted);
    }

    .year-mini-dots {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      min-height: 4px;
    }

    .year-mini-dot {
      width: 4px;
      height: 4px;
      border-radius: 50%;
    }

    .year-mini-dot.dot-appt { background: var(--primary); }
    .year-mini-day.is-today .year-mini-dot.dot-appt { background: #ffffff; }
    .year-mini-dot.dot-task { background: #4f46e5; }
    .year-mini-dot.dot-holiday-blocked { background: #d97706; }
    .year-mini-dot.dot-holiday-open { background: #0d9488; }
    .year-mini-dot.dot-block { background: #475569; }

    .year-month-footer {
      border-top: 1px solid var(--border);
      padding-top: 6px;
      font-size: 0.72rem;
      color: var(--muted);
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }

    /* Timeline (Week & Day) */
    .timeline-wrap {
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      overflow: auto;
      max-height: min(72vh, 760px);
      scrollbar-gutter: stable;
      -webkit-overflow-scrolling: touch;
      width: 100%;
      min-width: 0;
    }

    .week-timeline-desktop {
      width: 100%;
    }

    .week-timeline-head {
      display: grid;
      grid-template-columns: 56px repeat(7, minmax(0, 1fr));
      min-width: 760px;
      border-bottom: 1px solid var(--border);
      background: var(--surface-muted);
      position: sticky;
      top: 0;
      z-index: 6;
    }

    .week-head-cell {
      padding: 8px 6px;
      border-left: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }

    .week-head-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      font-size: 0.78rem;
      font-weight: 700;
    }

    .week-head-cell.today .week-head-top {
      color: var(--primary);
    }

    .week-allday-row {
      display: grid;
      grid-template-columns: 56px repeat(7, minmax(0, 1fr));
      min-width: 760px;
      border-bottom: 1px solid var(--border);
      background: #fbfdfc;
    }

    .week-allday-label {
      padding: 6px 4px;
      font-size: 0.68rem;
      font-weight: 600;
      color: var(--muted);
      text-align: right;
    }

    .week-allday-cell {
      border-left: 1px solid var(--border);
      padding: 4px;
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }

    .week-timeline-body {
      display: grid;
      grid-template-columns: 56px repeat(7, minmax(0, 1fr));
      min-width: 760px;
      position: relative;
    }

    .day-timeline-body {
      display: grid;
      grid-template-columns: 60px minmax(0, 1fr);
      position: relative;
    }

    .timeline-gutter {
      background: var(--surface-muted);
    }

    .timeline-hour-label {
      height: 60px;
      padding: 2px 6px 0 0;
      text-align: right;
      font-size: 0.7rem;
      font-weight: 600;
      color: var(--muted);
      border-top: 1px solid #eef2f0;
      box-sizing: border-box;
      white-space: nowrap;
    }

    .timeline-col {
      position: relative;
      border-left: 1px solid var(--border);
      height: 1440px;
      min-width: 0;
    }

    .timeline-offhours-band {
      position: absolute;
      left: 0;
      right: 0;
      background: rgba(15, 23, 42, 0.045);
      pointer-events: none;
      z-index: 0;
    }

    .timeline-col.today {
      background: #f9fcfa;
    }

    .timeline-col.is-holiday-blocked {
      background-color: #fffcf5;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(217, 119, 6, 0.06) 0px,
        rgba(217, 119, 6, 0.06) 6px,
        transparent 6px,
        transparent 12px
      );
    }

    .timeline-col.is-day-blocked {
      background-color: #f8fafc;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(100, 116, 139, 0.09) 0px,
        rgba(100, 116, 139, 0.09) 6px,
        transparent 6px,
        transparent 12px
      );
    }

    .timeline-block-event {
      position: absolute;
      left: 3px;
      right: 3px;
      z-index: 2;
      appearance: none;
      text-align: left;
      border: 1px solid #cbd5e1;
      border-left: 3px solid #475569;
      border-radius: 7px;
      padding: 4px 7px;
      background-color: #f1f5f9;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(100, 116, 139, 0.13) 0px,
        rgba(100, 116, 139, 0.13) 5px,
        rgba(248, 250, 252, 0.72) 5px,
        rgba(248, 250, 252, 0.72) 10px
      );
      color: #334155;
      font-size: 0.72rem;
      line-height: 1.2;
      overflow: hidden;
      cursor: pointer;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 2px;
      opacity: 0.94;
      transition: border-color 140ms ease, opacity 140ms ease;
    }

    .timeline-block-event:hover {
      border-color: #64748b;
      opacity: 1;
      z-index: 2;
    }

    .agenda-block-allday-chip {
      appearance: none;
      width: 100%;
      text-align: left;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      border-radius: 7px;
      font-size: 0.73rem;
      font-weight: 700;
      color: #334155;
      background-color: #f1f5f9;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(100, 116, 139, 0.14) 0px,
        rgba(100, 116, 139, 0.14) 5px,
        rgba(248, 250, 252, 0.78) 5px,
        rgba(248, 250, 252, 0.78) 10px
      );
      border: 1px solid #cbd5e1;
      border-left: 3px solid #475569;
      cursor: pointer;
    }

    .agenda-block-allday-chip:hover {
      border-color: #475569;
      background-color: #e2e8f0;
    }

    .list-block-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 10px 14px;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
      border-left: 3px solid #475569;
      background-color: #f8fafc;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(100, 116, 139, 0.08) 0px,
        rgba(100, 116, 139, 0.08) 6px,
        rgba(255, 255, 255, 0.7) 6px,
        rgba(255, 255, 255, 0.7) 12px
      );
    }

    .list-block-row.is-holiday {
      border-color: #f3d08a;
      border-left-color: #d97706;
      background-color: #fffcf5;
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(217, 119, 6, 0.08) 0px,
        rgba(217, 119, 6, 0.08) 6px,
        rgba(255, 251, 242, 0.75) 6px,
        rgba(255, 251, 242, 0.75) 12px
      );
    }

    .timeline-hour-slot {
      position: relative;
      height: 60px;
      border-top: 1px solid #eef2f0;
      box-sizing: border-box;
      cursor: pointer;
    }

    .timeline-hour-slot::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      border-top: 1px dashed rgba(15, 36, 28, 0.08);
      pointer-events: none;
    }

    .timeline-hour-slot:hover {
      background: rgba(31, 111, 91, 0.05);
    }

    .timeline-event {
      position: absolute;
      appearance: none;
      border: 1px solid var(--border);
      border-left: 3px solid var(--primary);
      border-radius: 7px;
      padding: 4px 7px 7px;
      background: #f2f9f6;
      color: var(--text);
      text-align: left;
      font-size: 0.74rem;
      line-height: 1.22;
      overflow: hidden;
      cursor: pointer;
      z-index: 3;
      display: flex;
      flex-direction: column;
      gap: 2px;
      box-sizing: border-box;
    }

    .timeline-event.timeline-event-short {
      padding: 2px 6px 4px;
      gap: 0;
      justify-content: center;
      line-height: 1.15;
    }

    .timeline-event.timeline-event-medium {
      padding: 3px 7px 6px;
      gap: 2px;
      line-height: 1.2;
    }

    .timeline-event.timeline-event-long {
      padding: 4px 7px 7px;
      gap: 2px;
      line-height: 1.22;
    }

    .timeline-event:hover {
      border-color: var(--primary-border);
      box-shadow: var(--shadow-xs);
      z-index: 3;
    }

    .timeline-event.status-PENDING { background: var(--warn-bg); border-color: var(--warn-border); border-left-color: #b45309; }
    .timeline-event.status-COMPLETED { background: #eff6ff; border-color: #bfdbfe; border-left-color: #1d4ed8; }
    .timeline-event.status-CANCELLED { background: var(--danger-bg); border-color: #fecaca; border-left-color: var(--danger); opacity: 0.72; }
    .timeline-event.status-NO_SHOW { background: #fff7ed; border-color: #fed7aa; border-left-color: #c2410c; }

    .timeline-event.is-task {
      border-left-style: dashed;
      background: #f8fafc;
      border-color: #cbd5e1;
      border-left-color: #475569;
    }

    .timeline-event.is-task.cat-PERSONAL { background: #eef2ff; border-color: #c7d2fe; border-left-color: #4f46e5; }
    .timeline-event.is-task.cat-ADMIN { background: #f0fdfa; border-color: #99f6e4; border-left-color: #0f766e; }
    .timeline-event.is-task.cat-REMINDER { background: #fffbeb; border-color: #fde68a; border-left-color: #b45309; }

    .timeline-event.is-draggable {
      cursor: grab;
      user-select: none;
    }

    .timeline-event.is-dragging-source {
      opacity: 0.35;
      pointer-events: none;
    }

    .timeline-event.is-resizing {
      z-index: 6;
      box-shadow: 0 4px 12px rgba(17, 36, 29, 0.14);
      user-select: none;
    }

    .timeline-resize-handle {
      position: absolute;
      left: 4px;
      right: 4px;
      bottom: 0;
      height: 6px;
      cursor: ns-resize;
      border-radius: 0 0 6px 6px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .timeline-event.timeline-event-short .timeline-resize-handle {
      height: 4px;
    }

    .timeline-resize-handle::after {
      content: '';
      width: 22px;
      height: 2px;
      border-radius: 2px;
      background: currentColor;
      opacity: 0;
      transition: opacity 0.12s ease;
    }

    .timeline-event:hover .timeline-resize-handle::after,
    .timeline-event.is-resizing .timeline-resize-handle::after {
      opacity: 0.5;
    }

    .timeline-drag-ghost {
      position: absolute;
      left: 2px;
      right: 2px;
      border-radius: 7px;
      padding: 4px 6px;
      border: 1.5px dashed var(--primary);
      background: rgba(31, 111, 91, 0.14);
      color: var(--text);
      font-size: 0.74rem;
      font-weight: 700;
      pointer-events: none;
      z-index: 8;
      box-sizing: border-box;
      overflow: hidden;
    }

    .timeline-create-preview {
      position: absolute;
      left: 2px;
      right: 2px;
      border-radius: 7px;
      padding: 4px 6px;
      border: 1.5px solid var(--primary);
      background: rgba(31, 111, 91, 0.16);
      color: var(--primary);
      font-size: 0.74rem;
      font-weight: 700;
      pointer-events: none;
      z-index: 7;
      box-sizing: border-box;
      overflow: hidden;
    }

    .timeline-resize-badge {
      position: absolute;
      right: 4px;
      bottom: 8px;
      background: var(--primary);
      color: #ffffff;
      font-size: 0.66rem;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 4px;
      pointer-events: none;
    }

    .timeline-col.is-drop-target {
      background: rgba(31, 111, 91, 0.05);
    }

    .timeline-ev-short-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      min-width: 0;
      width: 100%;
      line-height: 1.15;
    }

    .timeline-ev-inline {
      flex: 1 1 auto;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 0.7rem;
      line-height: 1.15;
    }

    .timeline-ev-inline-time {
      font-weight: 700;
      color: var(--muted);
      margin-right: 4px;
    }

    .timeline-ev-primary-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 5px;
      min-width: 0;
      width: 100%;
      line-height: 1.2;
      flex-shrink: 0;
    }

    .timeline-ev-primary-row .timeline-ev-title {
      flex: 1 1 auto;
      min-width: 0;
    }

    .timeline-ev-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      font-weight: 700;
      font-size: 0.69rem;
      line-height: 1.2;
      color: var(--muted);
      flex-shrink: 0;
    }

    .timeline-ev-title {
      font-size: 0.74rem;
      font-weight: 700;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex-shrink: 0;
    }

    .timeline-ev-meta {
      font-size: 0.68rem;
      line-height: 1.2;
      color: var(--muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .now-time-line {
      position: absolute;
      left: 0;
      right: 0;
      height: 1.5px;
      background: #dc2626;
      z-index: 5;
      pointer-events: none;
    }

    .now-time-dot {
      position: absolute;
      left: -4px;
      top: -3.25px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #dc2626;
    }

    .now-time-tag {
      position: absolute;
      right: 4px;
      top: -15px;
      font-size: 0.64rem;
      font-weight: 700;
      color: #dc2626;
      background: rgba(255, 255, 255, 0.92);
      padding: 0 4px;
      border-radius: 4px;
    }

    .week-mobile-list {
      display: none;
      flex-direction: column;
      gap: 10px;
    }

    .week-mobile-day {
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .week-mobile-day.today {
      border-color: var(--primary);
      background: #f9fcfa;
    }

    @media (max-width: 768px) {
      .week-timeline-desktop {
        display: none;
      }
      .week-mobile-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: 100%;
      }
    }

    .day-allday-section {
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-muted);
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .agenda-task-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 11px;
      border-radius: 9px;
      border: 1px solid var(--border);
      border-left: 3px dashed #475569;
      background: var(--surface);
    }

    .agenda-task-row.cat-PERSONAL { border-left-color: #4f46e5; }
    .agenda-task-row.cat-ADMIN { border-left-color: #0f766e; }
    .agenda-task-row.cat-REMINDER { border-left-color: #b45309; }

    .evo-pending-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.7rem;
      font-weight: 650;
      padding: 2px 7px;
      border-radius: 999px;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #fde68a;
      white-space: nowrap;
    }

    .slot-quick-menu {
      position: fixed;
      z-index: 80;
      min-width: 210px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 8px;
      box-shadow: 0 12px 26px rgba(17, 36, 29, 0.16);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .slot-quick-menu-title {
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--muted);
      padding: 2px 6px 4px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 2px;
    }

    .slot-quick-menu button {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--text);
      text-align: left;
      font-size: 0.83rem;
      font-weight: 600;
      padding: 7px 8px;
      border-radius: 7px;
      cursor: pointer;
    }

    .slot-quick-menu button:hover {
      background: var(--primary-soft);
      color: var(--primary);
    }

    .slot-quick-menu .sq-cancel-btn {
      color: var(--muted);
      font-weight: 600;
      border-top: 1px solid var(--border);
      border-radius: 0 0 7px 7px;
      margin-top: 2px;
      padding-top: 8px;
    }

    .slot-quick-menu .sq-cancel-btn:hover {
      background: var(--surface-muted);
      color: var(--text);
    }

    .scope-radio-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-muted);
    }

    .impact-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 190px;
      overflow-y: auto;
      margin-top: 8px;
    }

    .impact-item {
      padding: 7px 9px;
      border-radius: 8px;
      border: 1px solid var(--warn-border);
      background: #ffffff;
      font-size: 0.8rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    @media (max-width: 480px) {
      .year-grid {
        grid-template-columns: 1fr;
      }
      .agenda-header-controls {
        gap: 6px;
      }
    }

    /* ---------- Painel Unificado (Visão Geral + Foco Clínico), Aniversariantes e Pacotes ---------- */
    .metrics-grid-compact {
      margin-bottom: 16px;
    }

    .metrics-grid-compact .metric-card {
      padding: 13px 15px;
      min-height: 92px;
    }

    .metrics-grid-compact .metric-value {
      font-size: 1.42rem;
    }

    .metrics-grid-compact .metric-card-action {
      min-height: 30px;
      padding-top: 6px;
    }

    .ovw-unified-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.85fr) minmax(290px, 1fr);
      gap: 18px;
      align-items: start;
    }

    .ovw-col-stack {
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: 0;
    }

    .ovw-focus-eyebrow {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--primary);
      margin-bottom: 4px;
    }

    #ovw-focus-toggle-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    #ovw-focus-toggle-btn.is-active {
      background: var(--primary-soft);
      border-color: var(--primary-border);
      color: var(--primary);
    }

    #tab-overview.is-focus-mode #ovw-kpi-strip,
    #tab-overview.is-focus-mode #ovw-secondary-col {
      display: none;
    }

    #tab-overview.is-focus-mode .ovw-unified-grid {
      grid-template-columns: minmax(0, 1fr);
      max-width: 880px;
    }

    .myday-focus-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px;
      box-shadow: var(--shadow-xs);
      min-height: 280px;
    }

    .myday-queue-strip {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 8px;
      padding-bottom: 16px;
      margin-bottom: 16px;
      border-bottom: 1px solid var(--border);
    }

    @media (max-width: 960px) {
      .ovw-unified-grid {
        grid-template-columns: 1fr;
        gap: 14px;
      }
      .myday-focus-card {
        padding: 15px;
        min-height: 0;
      }
    }

    @media (max-width: 640px) {
      .myday-queue-strip {
        grid-template-columns: 1fr;
      }
    }

    .myday-focus-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 14px;
    }

    .myday-last-evo {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 14px;
    }

    .myday-last-evo-title {
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      margin-bottom: 4px;
    }

    .myday-last-evo-body {
      font-size: 0.86rem;
      color: var(--text);
      white-space: pre-wrap;
      line-height: 1.45;
    }

    .myday-queue-item {
      width: 100%;
      text-align: left;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      font: inherit;
      transition: border-color 150ms var(--ease-ui), background 150ms var(--ease-ui);
    }

    .myday-queue-item:hover {
      background: var(--surface-hover);
      border-color: var(--border-strong);
    }

    .myday-queue-item.is-selected {
      background: var(--primary-soft);
      border-color: var(--primary-border);
    }

    .birthday-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
    }

    .pkg-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
    }

    .pkg-progress {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 700;
      background: var(--primary-soft);
      color: var(--primary);
      border: 1px solid var(--primary-border);
    }

    @media (max-width: 900px) {
      .myday-grid {
        grid-template-columns: 1fr;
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
      .doc-var-btn:active {
        transform: none !important;
      }
      .skeleton-line,
      .skeleton-shimmer,
      .metric-value.is-metric-loading,
      select.is-select-loading {
        animation: none !important;
        background: var(--skeleton-base) !important;
      }
    }

    @media print {
      body { background: #ffffff; }
      #login-view, #app-view, #appt-detail-modal, #confirm-action-modal, #pix-charge-modal, #pay-modal, #doc-template-modal, #ptbr-cal-popover,
      #agenda-item-modal, #reschedule-modal, #block-range-modal, #block-edit-modal, #waitlist-modal, #slot-quick-menu,
      #intake-link-modal, #evo-tpl-modal, #monthly-closing-modal,
      #receipt-modal.hidden, #doc-view-modal.hidden {
        display: none !important;
      }
      #receipt-modal:not(.hidden),
      #doc-view-modal:not(.hidden) {
        position: static !important;
        background: #ffffff !important;
        padding: 0 !important;
        display: block !important;
      }
      #receipt-modal:not(.hidden) .modal-card,
      #doc-view-modal:not(.hidden) .modal-card {
        box-shadow: none !important;
        border: none !important;
        max-width: 100% !important;
        max-height: none !important;
        padding: 0 !important;
      }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <section id="login-view" class="login-wrap${initialView === 'login' ? '' : ' hidden'}">
    <main class="login-card">
      <img class="login-logo" src="/vernapsiicon.png?v=2" width="76" height="76" decoding="async" alt="VernaPsi" />
      <span class="badge" style="margin-bottom:10px;">Área do Profissional</span>
      <h1>Painel VernaPsi</h1>
      <p>Entre com sua conta Google para gerenciar consultas, pacientes, horários e sincronizar automaticamente com o Google Calendar.</p>
      <div id="login-error" class="alert alert-error"></div>
      <a id="google-login-btn" class="google-btn" href="/auth/google">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
        </svg>
        Entrar com Google
      </a>
      <footer class="login-legal-links" aria-label="Documentos legais">
        <a href="/">Início</a>
        <span aria-hidden="true">&middot;</span>
        <a href="/privacidade">Política de Privacidade</a>
        <span aria-hidden="true">&middot;</span>
        <a href="/termos">Termos de Serviço</a>
      </footer>
    </main>
  </section>

  <div id="app-view" class="shell${initialView === 'app' ? '' : ' hidden'}">
    <div id="sidebar-backdrop" class="sidebar-backdrop"></div>
    <aside id="sidebar" class="sidebar">
      <div class="brand">
        <a id="brand-home-btn" class="brand-home-btn brand-title" href="/painel" aria-label="VernaPsi — Ir para Meu Dia">
          <img class="brand-logo" src="/vernapsilogo2.png?v=2" width="222" height="92" decoding="async" alt="VernaPsi" />
        </a>
        <button id="sidebar-close-btn" class="sidebar-close" type="button" aria-label="Fechar menu">&times;</button>
      </div>
      <nav class="nav-list" aria-label="Menu principal">
        <a class="${navCls('overview')}" data-tab="overview" href="/painel">Meu Dia</a>
        <a class="${navCls('new-appointment')}" data-tab="new-appointment" href="/painel/nova-consulta">Nova consulta</a>
        <a class="${navCls('agenda')}" data-tab="agenda" href="/painel/agenda">Agenda</a>
        <a class="${navCls('requests')}" data-tab="requests" href="/painel/pedidos">
          <span>Pedidos de agendamento</span>
          <span id="nav-requests-badge" class="nav-badge hidden">0</span>
        </a>
        <a class="${navCls('patients')}" data-tab="patients" href="/painel/pacientes">Pacientes</a>
        <a class="${navCls('finance')}" data-tab="finance" href="/painel/financeiro">Financeiro</a>
        <a class="${navCls('availability')}" data-tab="availability" href="/painel/horarios">Horários e Bloqueios</a>
        <a class="${navCls('settings')}" data-tab="settings" href="/painel/configuracoes">Configurações</a>
      </nav>
      <div class="sidebar-mobile-controls">
        <span id="mobile-gcal-badge" class="badge">Google Calendar</span>
        <div class="sidebar-mobile-controls-actions">
          <button id="mobile-privacy-toggle-btn" class="btn btn-secondary btn-sm" type="button">Privacidade</button>
          <a class="btn btn-secondary btn-sm" href="/auth/google">Reconectar</a>
        </div>
        <button id="mobile-logout-btn" class="btn btn-secondary btn-sm" style="width:100%;" type="button">Sair</button>
      </div>
      <div class="sidebar-footer">
        <strong>Link público do paciente</strong>
        <a id="public-link" href="#" target="_blank" rel="noopener noreferrer"></a>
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
          <img id="top-avatar" src="/vernapsiicon.png?v=2" class="avatar avatar-brand-icon" width="44" height="44" decoding="async" alt="Foto do profissional" referrerpolicy="no-referrer" />
          <div>
            <h1 id="top-name" class="prof-name">Meu Dia</h1>
            <p id="top-sub" class="prof-sub"></p>
          </div>
        </div>
        <div class="topbar-actions">
          <button id="privacy-toggle-btn" class="btn btn-secondary btn-sm privacy-toggle-btn topbar-secondary" type="button" aria-pressed="false" aria-label="Ativar modo privacidade" title="Modo privacidade">
            <svg id="privacy-icon-open" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg id="privacy-icon-closed" class="hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
            <span id="privacy-toggle-label">Privacidade</span>
          </button>
          <span id="gcal-badge" class="badge topbar-secondary">Google Calendar</span>
          <a class="btn btn-secondary btn-sm topbar-secondary" href="/auth/google">Reconectar</a>
          <button id="new-appt-open-btn" class="btn btn-primary btn-sm" type="button">+ Nova consulta</button>
          <button id="logout-btn" class="btn btn-secondary btn-sm topbar-secondary" type="button">Sair</button>
        </div>
      </header>

      <div id="global-alert" class="alert"></div>
      <div id="waiting-list-banner" class="waiting-list-banner hidden" role="region" aria-label="Sugestões da lista de espera"></div>

      <!-- TAB: PAINEL UNIFICADO (VISÃO GERAL + FOCO CLÍNICO) -->
      <section id="tab-overview"${secCls('overview')}>
        <div class="summary-hero">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 id="ovw-greeting">Olá!</h2>
              <span id="myday-pending-evo-badge" class="badge badge-warn hidden">0 evoluções pendentes</span>
            </div>
            <p id="ovw-date-label">Carregando data...</p>
          </div>
          <div class="ovw-hero-actions">
            <button id="ovw-focus-toggle-btn" class="btn btn-secondary btn-sm" type="button" aria-pressed="false">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>
              <span>Modo Foco</span>
            </button>
            <button id="ovw-refresh-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
            <button id="ovw-copy-link-btn" class="btn btn-secondary btn-sm" type="button">Copiar link público</button>
            <button id="ovw-new-appt-btn" class="btn btn-primary btn-sm" type="button">+ Nova consulta</button>
          </div>
        </div>

        <div id="ovw-kpi-strip" class="metrics-grid metrics-grid-compact">
          <div class="metric-card">
            <div class="metric-label">Sessões hoje</div>
            <div id="ovw-today-count" class="metric-value">0</div>
            <div class="metric-sub">Confirmadas e realizadas</div>
          </div>
          <div id="ovw-pending-card" class="metric-card">
            <div class="metric-label">Pedidos pendentes</div>
            <div id="ovw-pending-count" class="metric-value">0</div>
            <div id="ovw-pending-sub" class="metric-sub">Aguardando aprovação</div>
            <div class="metric-card-action">
              <button id="ovw-pending-action-btn" class="btn btn-secondary btn-sm hidden" type="button">Aprovar pedidos</button>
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
            <div id="ovw-month-overdue" class="metric-sub">Em atraso: R$ 0,00</div>
          </div>
        </div>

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
                <button id="ovw-focus-empty-new-btn" class="btn btn-primary btn-sm" type="button" style="margin-top:12px;">+ Nova consulta</button>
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
                      <input id="myday-evo-title" type="text" maxlength="160" placeholder="Ex.: Sessão de acompanhamento" />
                    </div>
                    <div class="field" style="margin-bottom:10px;">
                      <label for="myday-evo-content">Registro da sessão *</label>
                      <textarea id="myday-evo-content" class="privacy-blur" rows="5" maxlength="10000" placeholder="Anote os pontos principais da sessão..."></textarea>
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
                <input id="nc-patient-search" type="text" placeholder="Digite nome, telefone ou CPF..." autocomplete="off" />
                <div id="nc-autocomplete" class="autocomplete-box hidden"></div>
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
                    <input id="nc-new-phone" type="tel" inputmode="numeric" placeholder="(11) 99999-8888" />
                  </div>
                </div>
                <div class="field" style="margin-top:10px;">
                  <label for="nc-new-email">E-mail (opcional)</label>
                  <input id="nc-new-email" type="email" placeholder="paciente@exemplo.com" />
                </div>
              </div>
            </div>

            <div class="form-block">
              <h3 class="form-block-title">2. Quando</h3>
              <div class="grid-2">
                <div class="field">
                  <label for="nc-date">Data *</label>
                  <div class="date-field-wrap">
                    <input id="nc-date" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" required autocomplete="off" />
                    <button class="date-cal-btn" type="button" data-date-btn="nc-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                  </div>
                </div>
                <div class="nc-time-pair">
                  <div class="field">
                    <label for="nc-start">Início *</label>
                    <div class="time-control">
                      <input id="nc-start" type="text" class="time-input" inputmode="numeric" maxlength="5" placeholder="09:00" autocomplete="off" required />
                      <select id="nc-start-ampm" class="time-ampm-select hidden" aria-label="Período do horário inicial">
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                      </select>
                    </div>
                  </div>
                  <div class="field">
                    <label for="nc-end">Término *</label>
                    <div class="time-control">
                      <input id="nc-end" type="text" class="time-input" inputmode="numeric" maxlength="5" placeholder="09:50" autocomplete="off" required />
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
                  <input id="nc-price" type="text" inputmode="numeric" placeholder="0,00" />
                  <div id="nc-price-hint" class="price-hint"></div>
                </div>
              </div>
              <div class="field" style="margin-top:10px;">
                <label for="nc-notes">Observações da sessão</label>
                <textarea id="nc-notes" rows="3" maxlength="1000" placeholder="Ex.: Primeira entrevista ou lembrete logístico. Evite dados clínicos sensíveis."></textarea>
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
            <div style="display:flex;gap:6px;align-items:center;">
              <button id="cal-today-btn" class="btn btn-secondary btn-sm" type="button">Hoje</button>
              <button id="cal-prev-btn" class="btn btn-secondary btn-sm" type="button" aria-label="Período anterior">&lsaquo;</button>
              <button id="cal-next-btn" class="btn btn-secondary btn-sm" type="button" aria-label="Próximo período">&rsaquo;</button>
            </div>
            <strong id="cal-range-label" style="font-size:0.96rem;"></strong>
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
                <div style="display:flex;gap:8px;justify-content:flex-end;">
                  <button id="af-clear-btn" class="btn btn-secondary btn-sm" type="button">Limpar</button>
                  <button id="af-apply-btn" class="btn btn-primary btn-sm" type="button">Aplicar</button>
                </div>
              </div>
            </div>

            <div class="new-menu-wrap">
              <button id="agenda-new-btn" class="btn btn-primary btn-sm" type="button" aria-expanded="false" aria-controls="agenda-new-menu">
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
              <span id="agenda-requests-badge" class="badge badge-danger hidden">0</span>
            </button>
            <button id="agenda-waitlist-btn" class="subbar-chip" type="button">
              <span>Lista de espera</span>
              <span id="agenda-waitlist-badge" class="badge">0</span>
            </button>
          </div>
          <div class="agenda-subbar-group">
            <button id="agenda-block-range-btn" class="btn btn-secondary btn-sm" type="button">Bloquear período</button>
            <button id="refresh-appts-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
          </div>
        </div>

        <div id="agenda-conflicts-banner" class="agenda-conflicts-banner hidden" role="status"></div>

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
                <input id="filter-from" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" />
                <button class="date-cal-btn" type="button" data-date-btn="filter-from" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
              </div>
            </div>
            <div class="field">
              <label for="filter-to">Até</label>
              <div class="date-field-wrap">
                <input id="filter-to" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" />
                <button class="date-cal-btn" type="button" data-date-btn="filter-to" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
              </div>
            </div>
          </div>
          <div id="appts-list" class="list"></div>
        </div>
      </section>

      <!-- TAB: PEDIDOS DE AGENDAMENTO -->
      <section id="tab-requests"${secCls('requests', 'panel-card')}>
        <div class="section-header">
          <div>
            <h2 class="section-title">Pedidos de agendamento</h2>
            <p class="item-meta" style="margin:2px 0 0;">Horários pré-reservados pelo link público aguardando sua aprovação.</p>
          </div>
          <button id="refresh-requests-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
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
          <button id="new-patient-open-btn" class="btn btn-primary btn-sm" type="button">+ Novo paciente</button>
        </div>

        <div class="patients-toolbar">
          <div class="patients-search-wrap">
            <input id="patient-search" type="text" placeholder="Buscar por nome, e-mail, telefone ou CPF..." />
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
          <div class="fin-month-controls" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button id="fin-prev-month" class="btn btn-secondary btn-sm" type="button" aria-label="Mês anterior">&lsaquo;</button>
            <strong id="fin-month-label" style="min-width:140px;text-align:center;font-size:0.94rem;"></strong>
            <button id="fin-next-month" class="btn btn-secondary btn-sm" type="button" aria-label="Próximo mês">&rsaquo;</button>
            <button id="fin-closing-btn" class="btn btn-primary btn-sm" type="button">Fechamento mensal</button>
            <button id="fin-receita-csv-btn" class="btn btn-secondary btn-sm" type="button">Receita Saúde CSV</button>
            <button id="fin-receita-pdf-btn" class="btn btn-secondary btn-sm" type="button">Receita Saúde PDF</button>
            <button id="refresh-finance-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
          </div>
        </div>
        <p class="fin-fiscal-note">Relatório auxiliar para conferência e lançamento. Não substitui a emissão oficial do recibo no aplicativo Receita Saúde ou Carnê-Leão Web (e-CAC).</p>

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

        <div class="filters">
          <div class="field">
            <label for="fin-filter-status">Situação do pagamento</label>
            <select id="fin-filter-status">
              <option value="ALL">Todas as situações</option>
              <option value="PENDING">Pendentes</option>
              <option value="PAID">Pagas</option>
              <option value="EXEMPT">Isentas</option>
            </select>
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
                <th>Ações</th>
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
            <button id="pf-header-new-appt-btn" class="btn btn-primary btn-sm hidden" type="button">+ Nova consulta</button>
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
                    <input id="pf-email" type="email" placeholder="paciente@exemplo.com" />
                  </div>
                  <div class="field">
                    <label for="pf-phone">Celular / WhatsApp *</label>
                    <input id="pf-phone" type="tel" required inputmode="numeric" placeholder="(11) 99999-8888" />
                  </div>
                  <div class="field">
                    <label for="pf-secondary-phone">Telefone secundário (opcional)</label>
                    <input id="pf-secondary-phone" type="tel" inputmode="numeric" placeholder="(11) 99999-8888" />
                  </div>
                  <div class="field">
                    <label for="pf-cpf">CPF (opcional)</label>
                    <input id="pf-cpf" type="text" inputmode="numeric" placeholder="000.000.000-00" />
                  </div>
                  <div class="field">
                    <label for="pf-rg">RG (opcional)</label>
                    <input id="pf-rg" type="text" maxlength="30" placeholder="00.000.000-0" />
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
                      <input id="pf-birth" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" />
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
                  <textarea id="pf-notes" rows="3" maxlength="2000" placeholder="Preferências de contato ou horário. Evite dados clínicos sensíveis."></textarea>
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
                      <input id="pf-zip" type="text" inputmode="numeric" maxlength="9" placeholder="00000-000" />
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
                    <input id="pf-state" type="text" maxlength="2" placeholder="SP" style="text-transform:uppercase;" />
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
                    <input id="pf-guardian-phone" type="tel" inputmode="numeric" placeholder="(11) 99999-8888" />
                  </div>
                  <div class="field">
                    <label for="pf-guardian-cpf">CPF do responsável / emergência</label>
                    <input id="pf-guardian-cpf" type="text" inputmode="numeric" placeholder="000.000.000-00" />
                  </div>
                  <div class="field" style="grid-column:1 / -1;">
                    <label for="pf-fin-resp-cpf">CPF do responsável financeiro — Receita Saúde / Carnê-Leão (opcional)</label>
                    <input id="pf-fin-resp-cpf" type="text" inputmode="numeric" placeholder="000.000.000-00 (preencher apenas se o pagador for diferente do paciente)" />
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
                    <input id="pf-custom-price" type="text" inputmode="numeric" placeholder="Padrão do consultório" />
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
                      <input id="pf-pkg-price" type="text" inputmode="numeric" placeholder="Ex.: 600,00" />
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
                  <textarea id="rec-anamnesis" rows="4" maxlength="10000" placeholder="Demanda principal, contexto familiar, encaminhamento e objetivos terapêuticos..."></textarea>
                </div>
                <div class="field">
                  <label for="rec-history">Histórico relevante</label>
                  <textarea id="rec-history" rows="3" maxlength="10000" placeholder="Antecedentes clínicos, acompanhamentos anteriores ou observações contínuas..."></textarea>
                </div>
              </div>

              <div class="form-block" style="margin-bottom:0;">
                <div class="section-header" style="margin-bottom:12px;">
                  <div>
                    <h3 class="form-block-title" style="margin:0;">Evoluções das sessões</h3>
                    <p class="item-meta" style="margin:2px 0 0;">Registre a evolução clínica por atendimento.</p>
                  </div>
                  <button id="rec-evo-new-btn" class="btn btn-primary btn-sm" type="button">+ Nova evolução</button>
                </div>

                <div id="rec-evo-form-box" class="hidden" style="padding:14px;border:1px solid var(--border);border-radius:12px;background:var(--surface);margin-bottom:14px;">
                  <h4 id="rec-evo-form-title" style="margin:0 0 10px;font-size:0.95rem;color:var(--primary);">Nova evolução clínica</h4>
                  <div id="rec-evo-error" class="alert alert-error"></div>
                  <div class="grid-2" style="margin-bottom:10px;">
                    <div class="field">
                      <label for="rec-evo-date">Data da sessão *</label>
                      <div class="date-field-wrap">
                        <input id="rec-evo-date" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" />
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
                    <input id="rec-evo-title" type="text" maxlength="160" placeholder="Ex.: Sessão 4 — manejo de ansiedade" />
                  </div>
                  <div class="field" style="margin-bottom:10px;">
                    <label for="rec-evo-template">Aplicar modelo</label>
                    <select id="rec-evo-template">
                      <option value="">Selecionar modelo (Livre, SOAP, TCC)...</option>
                    </select>
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="rec-evo-content">Registro da evolução *</label>
                    <textarea id="rec-evo-content" rows="5" maxlength="10000" placeholder="Descreva os aspectos clínicos observados, intervenções realizadas e encaminhamentos..."></textarea>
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
                  <input id="pdoc-title" type="text" maxlength="160" placeholder="Ex.: Declaração de comparecimento" />
                </div>
                <div class="field" style="margin-bottom:12px;">
                  <label for="pdoc-content">Texto final do documento *</label>
                  <textarea id="pdoc-content" rows="9" maxlength="25000" placeholder="Selecione um modelo acima para preencher automaticamente com os dados do paciente e do profissional..."></textarea>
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
                  <button id="pdoc-issue-btn" class="btn btn-primary" type="button">Emitir e salvar</button>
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
        <div class="section-header">
          <h2 class="section-title">Grade semanal de atendimento</h2>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span id="rules-dirty-badge" class="badge badge-warn hidden">Alterações não salvas</span>
            <button id="save-availability-btn" class="btn btn-primary" type="button">Salvar grade semanal</button>
          </div>
        </div>
        <div id="weekly-editor"></div>
        <div style="display:flex;justify-content:flex-end;margin-top:12px;">
          <button id="save-availability-btn-bottom" class="btn btn-primary" type="button">Salvar grade semanal</button>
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
              <input id="ov-date" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" />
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
          <div class="field">
            <label for="ov-start">Início</label>
            <div class="time-control">
              <input id="ov-start" type="text" class="time-input" inputmode="numeric" maxlength="5" placeholder="08:00" autocomplete="off" />
              <select id="ov-start-ampm" class="time-ampm-select hidden" aria-label="Período inicial AM ou PM">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="ov-end">Fim</label>
            <div class="time-control">
              <input id="ov-end" type="text" class="time-input" inputmode="numeric" maxlength="5" placeholder="12:00" autocomplete="off" />
              <select id="ov-end-ampm" class="time-ampm-select hidden" aria-label="Período final AM ou PM">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field" style="flex:1;min-width:210px;">
            <label for="ov-reason">Motivo (opcional)</label>
            <input id="ov-reason" type="text" maxlength="120" placeholder="Digite o motivo ou escolha um atalho abaixo..." autocomplete="off" />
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
              <button id="holidays-refresh-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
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
          </aside>

          <form id="settings-form" novalidate>
            <div id="cfg-pane-profile" class="form-block" style="margin-bottom:0;">
              <h3 class="form-block-title">Perfil e endereço</h3>
              <div class="grid-2">
                <div class="field">
                  <label for="cfg-name">Nome de exibição *</label>
                  <input id="cfg-name" type="text" required minlength="2" maxlength="120" />
                </div>
                <div class="field">
                  <label for="cfg-crp">CRP (opcional)</label>
                  <input id="cfg-crp" type="text" maxlength="40" placeholder="Ex.: 06/123456" />
                </div>
                <div class="field">
                  <label for="cfg-phone">WhatsApp do consultório</label>
                  <input id="cfg-phone" type="tel" inputmode="numeric" placeholder="(11) 99999-8888" />
                </div>
                <div class="field" style="grid-column:1 / -1;">
                  <label for="cfg-address">Endereço do consultório</label>
                  <input id="cfg-address" type="text" maxlength="255" placeholder="Rua Exemplo, 123 - Sala 45" />
                </div>
              </div>
            </div>

            <div id="cfg-pane-link" class="form-block hidden" style="margin-bottom:0;">
              <h3 class="form-block-title">Link público</h3>
              <p class="item-meta" style="margin:0 0 12px;">Compartilhe este endereço para que pacientes solicitem ou agendem horários diretamente pela internet.</p>
              <div class="field">
                <label for="cfg-slug">Identificador do endereço público</label>
                <input id="cfg-slug" type="text" required minlength="3" maxlength="60" placeholder="ex.: seu-nome" autocomplete="off" />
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
                    <input id="cfg-until" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" />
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
                  <button id="cfg-gcal-refresh-btn" class="btn btn-secondary btn-sm hidden" type="button">Atualizar lista</button>
                </div>
              </div>

              <div id="cfg-gcal-disconnected-note" class="alert alert-warn" style="margin:0;">
                Conecte sua conta Google pelo botão <strong>Conectar conta Google</strong> acima para escolher o calendário de destino, personalizar lembretes e enviar convites por e-mail.
              </div>

              <div id="cfg-gcal-section" class="hidden">
                <div id="cfg-gcal-warning" class="alert alert-warn"></div>

                <div class="field" style="margin-bottom:14px;">
                  <label for="cfg-gcal-id">Calendário de destino</label>
                  <select id="cfg-gcal-id">
                    <option value="primary">Agenda principal</option>
                  </select>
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
                        <button type="button" class="color-swatch active" data-gcal-color="#1f6f5b" aria-label="Verde consultório" aria-pressed="true" style="background:#1f6f5b;"></button>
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
                  <input id="cfg-default-price" type="text" inputmode="numeric" placeholder="Ex.: 150,00" />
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
                  <input id="cfg-pix-key" type="text" maxlength="140" placeholder="Digite sua chave Pix" />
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

            <div id="settings-footer" class="settings-footer">
              <button id="save-settings-btn" class="btn btn-primary" type="submit">Salvar alterações</button>
            </div>
          </form>
        </div>
      </section>
    </div>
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
        <div id="ad-transcript-panel" class="ad-transcript-panel hidden">
          <div class="ad-transcript-tools">
            <span class="item-meta" style="font-size:0.78rem;">Conteúdo salvo de forma criptografada nesta consulta.</span>
            <button id="ad-transcript-upload-btn" class="btn btn-secondary btn-sm" type="button">Carregar .txt / .vtt</button>
            <input id="ad-transcript-file" class="hidden" type="file" accept=".txt,.vtt,text/plain,text/vtt" />
          </div>
          <textarea id="ad-transcript-input" class="ad-transcript-textarea privacy-blur" rows="6" maxlength="120000" placeholder="Cole aqui a transcrição ou notas brutas desta sessão..."></textarea>
          <div id="ad-transcript-msg" class="alert" style="margin-bottom:0;"></div>
          <div class="ad-actions-row">
            <button id="ad-transcript-save-btn" class="btn btn-primary btn-sm" type="button">Salvar transcrição</button>
            <button id="ad-transcript-to-evo-btn" class="btn btn-secondary btn-sm" type="button">Enviar para evolução clínica</button>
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
        <textarea id="cm-reason" rows="2" maxlength="300" placeholder="Ex.: Imprevisto neste horário, escolha outro dia pelo link."></textarea>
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
        <textarea id="px-brcode" class="pix-code-box" rows="3" readonly></textarea>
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
        <textarea id="pay-notes" rows="2" maxlength="300" placeholder="Ex.: Comprovante recebido pelo WhatsApp."></textarea>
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
      <div id="receipt-printable" class="receipt-sheet">
        <div class="receipt-header">
          <img class="receipt-brand-logo" src="/vernapsilogo2.png?v=2" width="92" height="52" decoding="async" alt="VernaPsi" />
          <h3 style="margin:0 0 4px;color:var(--primary);font-size:1.15rem;">Recibo de Sessão de Psicologia</h3>
          <div id="rc-prof-name" style="font-weight:700;"></div>
          <div id="rc-prof-crp" class="item-meta"></div>
        </div>
        <div class="receipt-row"><span>Paciente</span><strong id="rc-patient-name"></strong></div>
        <div class="receipt-row"><span>CPF do paciente</span><strong id="rc-patient-cpf"></strong></div>
        <div class="receipt-row"><span>Data da sessão</span><strong id="rc-session-date"></strong></div>
        <div class="receipt-row"><span>Valor pago</span><strong id="rc-amount" style="color:var(--primary);"></strong></div>
        <div class="receipt-row"><span>Forma de pagamento</span><strong id="rc-method"></strong></div>
        <div class="receipt-row" style="border-bottom:none;"><span>Data do pagamento</span><strong id="rc-paid-at"></strong></div>
        <div class="receipt-footer-brand">Emitido via VernaPsi</div>
      </div>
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
          <input id="dtpl-title" type="text" maxlength="140" placeholder="Ex.: Declaração de comparecimento" />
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
        <textarea id="dtpl-body" rows="10" maxlength="20000" placeholder="Escreva o texto do modelo usando as variáveis abaixo..."></textarea>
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

  <!-- MODAL: VISUALIZAR E IMPRIMIR DOCUMENTO EMITIDO -->
  <div id="doc-view-modal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="section-header no-print" style="margin-bottom:12px;">
        <h2 class="section-title">Documento emitido</h2>
        <button id="dv-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div class="doc-print-sheet">
        <div class="doc-print-header">
          <div id="dv-prof-name" style="font-weight:800;font-size:1.05rem;color:var(--primary);"></div>
          <div id="dv-prof-crp" class="item-meta"></div>
          <h3 id="dv-doc-title" style="margin:12px 0 2px;font-size:1.18rem;"></h3>
          <div id="dv-doc-cat" class="item-meta" style="font-size:0.8rem;"></div>
        </div>
        <div id="dv-doc-body" class="doc-print-body"></div>
        <div class="doc-print-signature">
          <div>Emitido em <span id="dv-issued-date"></span></div>
          <strong id="dv-sign-name" style="display:block;margin-top:16px;color:var(--text);"></strong>
          <div id="dv-sign-crp"></div>
        </div>
      </div>
      <div class="no-print modal-actions" style="margin-top:14px;">
        <button id="dv-print-btn" class="btn btn-primary" type="button">Imprimir / Salvar PDF</button>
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
        <input id="il-url" type="text" readonly />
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
          <textarea id="mc-brcode" class="pix-code-box" rows="3" readonly></textarea>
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
          <input id="etpl-title" type="text" maxlength="140" placeholder="Ex.: SOAP adaptado" />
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
        <textarea id="etpl-body" rows="8" maxlength="15000" placeholder="Escreva os tópicos que deseja reutilizar nas evoluções..."></textarea>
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
          <input id="ai-title" type="text" required maxlength="160" placeholder="Ex.: Supervisão clínica, Almoço, Emitir notas" />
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
              <input id="ai-date" type="text" inputmode="numeric" maxlength="10" required placeholder="dd/mm/aaaa" autocomplete="off" />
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
              <input id="ai-start" class="time-input" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" autocomplete="off" />
              <select id="ai-start-ampm" class="ampm-select hidden" aria-label="Período início">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="ai-end">Término *</label>
            <div class="time-control">
              <input id="ai-end" class="time-input" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" autocomplete="off" />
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
          <textarea id="ai-notes" class="privacy-blur" rows="3" maxlength="10000" placeholder="Notas pessoais ou lembretes deste compromisso..."></textarea>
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
            <input id="rs-date" type="text" inputmode="numeric" maxlength="10" required placeholder="dd/mm/aaaa" autocomplete="off" />
            <button class="date-cal-btn" type="button" data-date-btn="rs-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="rs-start">Novo início *</label>
            <div class="time-control">
              <input id="rs-start" class="time-input" type="text" inputmode="numeric" maxlength="5" required placeholder="HH:MM" autocomplete="off" />
              <select id="rs-start-ampm" class="ampm-select hidden" aria-label="Período início">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="rs-end">Novo término *</label>
            <div class="time-control">
              <input id="rs-end" class="time-input" type="text" inputmode="numeric" maxlength="5" required placeholder="HH:MM" autocomplete="off" />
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
              <input id="br-start-date" type="text" inputmode="numeric" maxlength="10" required placeholder="dd/mm/aaaa" autocomplete="off" />
              <button class="date-cal-btn" type="button" data-date-btn="br-start-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
            </div>
          </div>
          <div class="field">
            <label for="br-end-date">Data final *</label>
            <div class="date-field-wrap">
              <input id="br-end-date" type="text" inputmode="numeric" maxlength="10" required placeholder="dd/mm/aaaa" autocomplete="off" />
              <button class="date-cal-btn" type="button" data-date-btn="br-end-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
            </div>
          </div>
        </div>
        <div class="field">
          <label for="br-reason">Motivo (opcional)</label>
          <input id="br-reason" type="text" maxlength="120" placeholder="Ex.: Férias, Recesso, Congresso" />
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
            <input id="be-date" type="text" inputmode="numeric" maxlength="10" required placeholder="dd/mm/aaaa" autocomplete="off" />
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
              <input id="be-start" class="time-input" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" autocomplete="off" />
              <select id="be-start-ampm" class="ampm-select hidden" aria-label="Período início">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="be-end">Término *</label>
            <div class="time-control">
              <input id="be-end" class="time-input" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" autocomplete="off" />
              <select id="be-end-ampm" class="ampm-select hidden" aria-label="Período término">
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
        </div>
        <div class="field">
          <label for="be-reason">Motivo (opcional)</label>
          <input id="be-reason" type="text" maxlength="120" placeholder="Ex.: Almoço, Supervisão, Reunião" />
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

  <!-- CALENDÁRIO FLUTUANTE PT-BR REUTILIZÁVEL -->
  <div id="ptbr-cal-popover" class="ptbr-cal-popover hidden" role="dialog" aria-label="Calendário">
    <div class="ptbr-cal-head">
      <button id="cal-pop-prev" class="btn btn-secondary btn-sm" type="button" aria-label="Mês anterior">&lsaquo;</button>
      <div class="ptbr-cal-selects">
        <select id="cal-pop-month" class="ptbr-cal-select" aria-label="Mês"></select>
        <select id="cal-pop-year" class="ptbr-cal-select" aria-label="Ano"></select>
      </div>
      <button id="cal-pop-next" class="btn btn-secondary btn-sm" type="button" aria-label="Próximo mês">&rsaquo;</button>
    </div>
    <div class="ptbr-cal-weekdays">
      <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>
    </div>
    <div id="cal-pop-grid" class="ptbr-cal-grid"></div>
    <div class="ptbr-cal-foot">
      <button id="cal-pop-clear" class="btn btn-secondary btn-sm" type="button">Limpar</button>
      <button id="cal-pop-today" class="btn btn-primary btn-sm" type="button">Hoje</button>
    </div>
  </div>

  <script>
    (function () {
      var MONTHS_PT = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];
      var MONTHS_LOWER = [
        'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
        'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
      ];
      var WEEKDAYS = [
        { day: 1, label: 'Segunda-feira' },
        { day: 2, label: 'Terça-feira' },
        { day: 3, label: 'Quarta-feira' },
        { day: 4, label: 'Quinta-feira' },
        { day: 5, label: 'Sexta-feira' },
        { day: 6, label: 'Sábado' },
        { day: 7, label: 'Domingo' }
      ];
      var WEEKDAYS_SHORT_SUN = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      var WEEKDAYS_SHORT_MON = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
      var WEEKDAYS_FULL_SUN = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

      var STATUS_LABELS = {
        PENDING: 'Pendente',
        CONFIRMED: 'Confirmada',
        COMPLETED: 'Realizada',
        CANCELLED: 'Cancelada',
        NO_SHOW: 'Falta'
      };

      var GROUP_LABELS = {
        ADULT: 'Adulto',
        ADOLESCENT: 'Adolescente',
        CHILD: 'Criança',
        COUPLE: 'Casal',
        ELDERLY: 'Idoso'
      };

      var PLAN_LABELS = {
        PER_SESSION: 'Por sessão',
        MONTHLY: 'Mensal',
        INSURANCE: 'Convênio',
        SOCIAL: 'Social'
      };

      var PAYMENT_METHOD_LABELS = {
        PIX: 'Pix',
        CARD: 'Cartão',
        CASH: 'Dinheiro',
        TRANSFER: 'Transferência'
      };

      var PAYMENT_STATUS_LABELS = {
        PAID: 'Pago',
        PENDING: 'Pendente',
        EXEMPT: 'Isento'
      };

      function createPaymentBadge(appt) {
        if (!appt || appt.status === 'CANCELLED') return null;
        var st = appt.paymentStatus || 'PENDING';
        var label = PAYMENT_STATUS_LABELS[st] || 'Pendente';
        var badge = document.createElement('span');
        badge.className = 'pay-badge pay-badge-' + st;
        badge.title = 'Pagamento: ' + label;
        var dot = document.createElement('span');
        dot.className = 'pay-dot pay-dot-' + st;
        dot.setAttribute('aria-hidden', 'true');
        badge.appendChild(dot);
        badge.appendChild(document.createTextNode(label));
        return badge;
      }

      var DOC_CATEGORY_LABELS = {
        ATESTADO: 'Atestado psicológico',
        DECLARACAO_ACOMPANHAMENTO: 'Declaração de acompanhamento',
        DECLARACAO_COMPARECIMENTO: 'Declaração de comparecimento',
        LAUDO: 'Laudo psicológico',
        RELATORIO: 'Relatório multiprofissional',
        OUTRO: 'Outro documento'
      };

      var PATIENT_COLS = [
        { key: 'status', label: 'Situação' },
        { key: 'age', label: 'Idade' },
        { key: 'email', label: 'E-mail' },
        { key: 'phone', label: 'Telefone' },
        { key: 'group', label: 'Grupo' },
        { key: 'tags', label: 'Etiquetas' },
        { key: 'sessions', label: 'Sessões' },
        { key: 'plan', label: 'Plano' }
      ];

      var PATIENT_COLS_STORAGE_KEY = 'agenda_psico_patient_cols_v1';
      var PRIVACY_MODE_STORAGE_KEY = 'agenda_psico_privacy_mode_v1';

      function loadPrivacyMode() {
        try {
          return window.localStorage.getItem(PRIVACY_MODE_STORAGE_KEY) === '1';
        } catch {
          return false;
        }
      }

      function loadVisiblePatientCols() {
        var defaults = {
          status: true,
          age: true,
          email: true,
          phone: true,
          group: true,
          tags: true,
          sessions: true,
          plan: true
        };
        try {
          var raw = window.localStorage.getItem(PATIENT_COLS_STORAGE_KEY);
          if (!raw) return defaults;
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            Object.keys(defaults).forEach(function (k) {
              if (typeof parsed[k] === 'boolean') defaults[k] = parsed[k];
            });
          }
        } catch {
          // ignore storage errors
        }
        return defaults;
      }

      var state = {
        profile: null,
        savedRules: [],
        rules: [],
        savedOverrides: [],
        overrides: [],
        rulesDirty: false,
        availabilitySaving: false,
        holidaysByYear: {},
        holidaysByDate: {},
        holidayAvailableYears: [],
        holidayTogglePending: {},
        patients: [],
        patientCols: loadVisiblePatientCols(),
        pfPane: 'personal',
        pfTags: [],
        requests: [],
        activeTab: 'overview',
        agendaView: 'month',
        agendaCursorIso: '',
        monthSelectedDateIso: '',
        monthByDate: {},
        monthTasksByDate: {},
        weekStartIso: '',
        agendaTypeFilter: 'all',
        agendaFilters: { patientId: '', modality: '', pendingPayment: false, missingEvolution: false },
        agendaItems: [],
        agendaBlockOverrides: [],
        agendaAvailabilityRules: [],
        activeDragSelectionEl: null,
        lastTimelineAutoScrollKey: '',
        editingBlockOverride: null,
        editingAgendaItemId: null,
        rescheduleAppt: null,
        rescheduleOnRefresh: null,
        blockRangePendingConfirm: false,
        slotQuickTarget: null,
        nowLineTimer: null,
        lastAgendaConflicts: [],
        ncNewPatientMode: false,
        ncSelectedPatient: null,
        ncDurationMinutes: 50,
        ncBusyIntervals: [],
        ncBlockOverrides: [],
        currentPatientId: null,
        patientTimer: null,
        confirmHandler: null,
        confirmSubmitting: false,
        apptDetailReqSeq: 0,
        pickerTarget: null,
        pickerMonthIso: '',
        googleCalendars: [],
        selectedDedicatedCalColor: '#1f6f5b',
        remUseDefault: true,
        remOverrides: [],
        settingsPane: 'profile',
        currentDetailAppt: null,
        financeMonth: '',
        financeItems: [],
        pixCurrentApptId: null,
        payCurrentApptId: null,
        docTemplates: [],
        docTemplatesLoaded: false,
        editingTemplateId: null,
        currentPatientDetail: null,
        currentPatientAppointments: [],
        patientEvolutions: [],
        editingEvolutionId: null,
        patientDocuments: [],
        myDayData: null,
        myDaySelectedApptId: null,
        focusMode: false,
        evolutionTemplates: [],
        evolutionTemplatesLoaded: false,
        editingEvoTemplateId: null,
        currentPatientPackages: [],
        closingAppointmentIds: [],
        suppressNextTimelineClickUntil: 0,
        overviewLoadSeq: 0,
        agendaLoadSeq: 0,
        patientsLoadSeq: 0,
        financeLoadSeq: 0,
        requestsLoadSeq: 0,
        availabilityLoadSeq: 0
      };

      function getLocalTodayIso() {
        var now = new Date();
        return (
          now.getFullYear() +
          '-' +
          String(now.getMonth() + 1).padStart(2, '0') +
          '-' +
          String(now.getDate()).padStart(2, '0')
        );
      }

      function addDaysIso(iso, days) {
        var parts = iso.split('-');
        var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
        d.setUTCDate(d.getUTCDate() + days);
        return d.toISOString().slice(0, 10);
      }

      function addMonthsIso(monthIso, delta) {
        var parts = monthIso.split('-');
        var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1 + delta, 1));
        return d.toISOString().slice(0, 7);
      }

      function getSundayIsoFromIso(iso) {
        var parts = iso.split('-');
        var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
        d.setUTCDate(d.getUTCDate() - d.getUTCDay());
        return d.toISOString().slice(0, 10);
      }

      function getMondayIsoFromIso(iso) {
        var parts = iso.split('-');
        var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
        var day = d.getUTCDay();
        var diff = day === 0 ? -6 : 1 - day;
        d.setUTCDate(d.getUTCDate() + diff);
        return d.toISOString().slice(0, 10);
      }

      function formatDayMonth(iso) {
        var parts = iso.split('-');
        return parts[2] + '/' + parts[1];
      }

      function formatDateBr(iso) {
        if (!iso || !/^\\d{4}-\\d{2}-\\d{2}$/.test(iso)) return iso || '';
        var parts = iso.split('-');
        return parts[2] + '/' + parts[1] + '/' + parts[0];
      }

      function formatFullDatePtFromIso(iso) {
        if (!iso || !/^\\d{4}-\\d{2}-\\d{2}$/.test(iso)) return iso || '';
        var parts = iso.split('-');
        var y = Number(parts[0]);
        var m = Number(parts[1]);
        var d = Number(parts[2]);
        var dt = new Date(Date.UTC(y, m - 1, d));
        return WEEKDAYS_FULL_SUN[dt.getUTCDay()] + ', ' + d + ' de ' + MONTHS_LOWER[m - 1] + ' de ' + y;
      }

      function brToIso(brStr) {
        var m = String(brStr || '').trim().match(/^(\\d{2})\\/(\\d{2})\\/(\\d{4})$/);
        if (!m) return '';
        var day = Number(m[1]);
        var month = Number(m[2]);
        var year = Number(m[3]);
        if (month < 1 || month > 12 || day < 1 || day > 31) return '';
        var dt = new Date(Date.UTC(year, month - 1, day));
        if (dt.getUTCFullYear() !== year || dt.getUTCMonth() + 1 !== month || dt.getUTCDate() !== day) {
          return '';
        }
        return m[3] + '-' + m[2] + '-' + m[1];
      }

      function getDateIso(inputEl) {
        if (!inputEl) return '';
        var iso = brToIso(inputEl.value);
        if (iso) {
          inputEl.dataset.iso = iso;
          return iso;
        }
        return inputEl.dataset.iso || '';
      }

      function setDateIso(inputEl, iso, emitChange) {
        if (!inputEl) return;
        if (iso && /^\\d{4}-\\d{2}-\\d{2}$/.test(iso)) {
          inputEl.dataset.iso = iso;
          inputEl.value = formatDateBr(iso);
        } else {
          inputEl.dataset.iso = '';
          inputEl.value = '';
        }
        if (emitChange) {
          inputEl.dispatchEvent(new Event('change'));
        }
      }

      function getTimeFormat() {
        return '24h';
      }

      function normalizeSlugClient(raw) {
        var s = String(raw || '').trim();
        if (typeof s.normalize === 'function') {
          s = s.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
        }
        return s
          .toLowerCase()
          .replace(/[\\s_]+/g, '-')
          .replace(/[^a-z0-9-]/g, '')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '');
      }

      function formatTimeMaskDigits(raw) {
        var digits = String(raw || '').replace(/\\D/g, '').slice(0, 4);
        if (digits.length <= 2) return digits;
        return digits.slice(0, 2) + ':' + digits.slice(2);
      }

      function parseStrictTimeInput(raw, format, meridiem) {
        var cleaned = String(raw || '').trim();
        if (!cleaned) return '';
        if (/[a-zA-Z]/.test(cleaned)) return '';
        if (!/^[0-9:]+$/.test(cleaned)) return '';

        var h = -1;
        var min = 0;
        if (cleaned.includes(':')) {
          var hm = cleaned.match(/^(\\d{1,2}):(\\d{1,2})$/);
          if (!hm) return '';
          h = Number(hm[1]);
          min = Number(hm[2]);
        } else if (cleaned.length === 3) {
          h = Number(cleaned.slice(0, 1));
          min = Number(cleaned.slice(1));
        } else if (cleaned.length === 4) {
          h = Number(cleaned.slice(0, 2));
          min = Number(cleaned.slice(2));
        } else {
          return '';
        }

        if (Number.isNaN(h) || Number.isNaN(min) || min < 0 || min > 59) return '';

        if (format === '12h') {
          if (meridiem !== 'AM' && meridiem !== 'PM') return '';
          if (h < 1 || h > 12) return '';
          if (meridiem === 'AM') {
            if (h === 12) h = 0;
          } else if (h < 12) {
            h += 12;
          }
        } else if (h < 0 || h > 23) {
          return '';
        }

        return String(h).padStart(2, '0') + ':' + String(min).padStart(2, '0');
      }

      function normalizeTime(val) {
        var s = String(val || '').trim();
        if (!s) return '';
        if (/^\\d{2}:\\d{2}:\\d{2}$/.test(s)) return s.slice(0, 5);
        return parseStrictTimeInput(s, '24h');
      }

      function getTimeInput24h(inputEl) {
        if (!inputEl) return '';
        var ampm = inputEl._ampmEl ? inputEl._ampmEl.value : 'AM';
        return parseStrictTimeInput(inputEl.value, getTimeFormat(), ampm);
      }

      function formatTimeDisplay(val) {
        var hhmm = normalizeTime(val);
        if (!hhmm) return String(val || '').trim();
        var parts = hhmm.split(':');
        var h = Number(parts[0]);
        var m = Number(parts[1]);
        try {
          var formatted = new Intl.DateTimeFormat('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            hourCycle: 'h23',
            timeZone: 'UTC'
          }).format(new Date(Date.UTC(2026, 0, 1, h, m)));
          if (formatted.indexOf('24:') === 0) {
            return '00:' + formatted.slice(3);
          }
          return formatted;
        } catch {
          return hhmm;
        }
      }

      function formatTimeRangeDisplay(startVal, endVal, sep) {
        var s = formatTimeDisplay(startVal);
        if (!endVal) return s;
        return s + (sep || ' – ') + formatTimeDisplay(endVal);
      }

      function setTimeInputValue(inputEl, hhmm) {
        if (!inputEl) return;
        var fmt = getTimeFormat();
        var canonical = normalizeTime(hhmm);
        inputEl.dataset.time24 = canonical;
        inputEl.placeholder = fmt === '12h' ? 'hh:mm' : 'HH:MM';
        inputEl.classList.remove('is-invalid');
        if (inputEl._ampmEl) {
          inputEl._ampmEl.classList.toggle('hidden', fmt !== '12h');
        }
        if (!canonical) {
          inputEl.value = '';
          if (inputEl._ampmEl) inputEl._ampmEl.value = 'AM';
          return;
        }
        var parts = canonical.split(':');
        var h = Number(parts[0]);
        var m = parts[1];
        var meridiem = h >= 12 ? 'PM' : 'AM';
        if (inputEl._ampmEl) {
          inputEl._ampmEl.value = meridiem;
        }
        if (fmt === '12h') {
          var h12 = h % 12;
          if (h12 === 0) h12 = 12;
          inputEl.value = String(h12).padStart(2, '0') + ':' + m;
        } else {
          inputEl.value = canonical;
        }
      }

      function attachNumericTimeKeyGuard(inputEl) {
        inputEl.addEventListener('keydown', function (ev) {
          if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
          var allowed = ['Backspace', 'Delete', 'Tab', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
          if (allowed.indexOf(ev.key) !== -1) return;
          if (/^[0-9:]$/.test(ev.key)) return;
          ev.preventDefault();
        });
      }

      function attachFlexibleTimeInput(inputEl, ampmEl, onCanonicalChange) {
        if (!inputEl) return;
        if (ampmEl) {
          inputEl._ampmEl = ampmEl;
          ampmEl.classList.toggle('hidden', getTimeFormat() !== '12h');
        }
        inputEl.placeholder = getTimeFormat() === '12h' ? 'hh:mm' : 'HH:MM';
        attachNumericTimeKeyGuard(inputEl);

        function syncParsed(shouldFormatDisplay) {
          var fmt = getTimeFormat();
          var raw = inputEl.value.trim();
          var ampm = inputEl._ampmEl ? inputEl._ampmEl.value : 'AM';
          if (!raw) {
            inputEl.dataset.time24 = '';
            inputEl.classList.remove('is-invalid');
            if (typeof onCanonicalChange === 'function') onCanonicalChange('');
            return;
          }
          var parsed = parseStrictTimeInput(raw, fmt, ampm);
          if (parsed) {
            inputEl.dataset.time24 = parsed;
            inputEl.classList.remove('is-invalid');
            if (shouldFormatDisplay) {
              setTimeInputValue(inputEl, parsed);
            }
            if (typeof onCanonicalChange === 'function') onCanonicalChange(parsed);
          } else {
            if (shouldFormatDisplay) {
              inputEl.classList.add('is-invalid');
            }
            if (typeof onCanonicalChange === 'function') onCanonicalChange('');
          }
        }

        inputEl.addEventListener('input', function () {
          var val = String(inputEl.value || '').replace(/[^0-9:]/g, '');
          if (val.indexOf(':') === -1) {
            val = formatTimeMaskDigits(val);
          } else {
            var parts = val.split(':');
            val = parts[0].replace(/\\D/g, '').slice(0, 2) + ':' + parts.slice(1).join('').replace(/\\D/g, '').slice(0, 2);
          }
          if (inputEl.value !== val) {
            inputEl.value = val;
          }
          syncParsed(false);
        });

        inputEl.addEventListener('blur', function () {
          syncParsed(true);
        });

        if (inputEl._ampmEl) {
          inputEl._ampmEl.addEventListener('change', function () {
            if (inputEl.value.trim()) {
              syncParsed(true);
            }
          });
        }
      }

      function toMins(val) {
        var parts = normalizeTime(val).split(':');
        if (parts.length !== 2) return null;
        var h = Number(parts[0]);
        var m = Number(parts[1]);
        if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
        return h * 60 + m;
      }

      function minsToTime(total) {
        var clamped = Math.max(0, Math.min(23 * 60 + 59, total));
        var h = Math.floor(clamped / 60);
        var m = clamped % 60;
        return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
      }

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

      function formatCpf(raw) {
        var digits = String(raw || '').replace(/\\D/g, '').slice(0, 11);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return digits.slice(0, 3) + '.' + digits.slice(3);
        if (digits.length <= 9) return digits.slice(0, 3) + '.' + digits.slice(3, 6) + '.' + digits.slice(6);
        return digits.slice(0, 3) + '.' + digits.slice(3, 6) + '.' + digits.slice(6, 9) + '-' + digits.slice(9);
      }

      function isValidEmailOrEmpty(val) {
        if (!val) return true;
        return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(val);
      }

      function bindPhoneMask(input) {
        input.addEventListener('input', function () {
          input.value = formatBrPhone(extractBrPhoneDigits(input.value));
        });
      }

      function bindCpfMask(input) {
        input.addEventListener('input', function () {
          input.value = formatCpf(input.value);
        });
      }

      function formatCentsToInput(cents) {
        if (cents === null || cents === undefined || Number.isNaN(Number(cents))) return '';
        var num = Number(cents);
        return (num / 100).toFixed(2).replace('.', ',');
      }

      function formatBrlFromCents(cents) {
        var val = Number(cents || 0) / 100;
        return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      }

      function parseBrlInputToCents(raw) {
        var cleaned = String(raw || '').trim();
        if (!cleaned) return null;
        var normalized = cleaned.replace(/[^0-9.,]/g, '');
        if (!normalized) return null;
        if (normalized.includes(',')) {
          normalized = normalized.replace(/\\./g, '').replace(',', '.');
        }
        var num = Number(normalized);
        if (Number.isNaN(num) || num < 0) return null;
        return Math.round(num * 100);
      }

      function bindCurrencyMask(input) {
        input.addEventListener('input', function () {
          var digits = String(input.value || '').replace(/\\D/g, '').slice(0, 9);
          if (!digits) {
            input.value = '';
            return;
          }
          var cents = Number(digits);
          input.value = (cents / 100).toFixed(2).replace('.', ',');
        });
      }

      function cloneList(items) {
        return (items || []).map(function (item) {
          return Object.assign({}, item);
        });
      }

      function serializeRules(rules) {
        return (rules || []).map(function (r) {
          return {
            dayOfWeek: r.dayOfWeek,
            startTime: normalizeTime(r.startTime),
            endTime: normalizeTime(r.endTime),
            isActive: r.isActive !== false
          };
        });
      }

      function serializeOverrides(overrides) {
        return (overrides || []).map(function (ov) {
          return {
            date: ov.date,
            type: ov.type,
            startTime: normalizeTime(ov.startTime) || null,
            endTime: normalizeTime(ov.endTime) || null,
            reason: ov.reason || null
          };
        });
      }

      function suggestNextShift(dayRules) {
        var candidates = [
          ['08:00', '12:00'],
          ['14:00', '18:00'],
          ['18:00', '20:00'],
          ['07:00', '08:00'],
          ['12:00', '14:00']
        ];
        for (var i = 0; i < candidates.length; i += 1) {
          var cStart = toMins(candidates[i][0]);
          var cEnd = toMins(candidates[i][1]);
          var overlaps = dayRules.some(function (r) {
            var rStart = toMins(r.startTime);
            var rEnd = toMins(r.endTime);
            if (rStart === null || rEnd === null) return false;
            return cStart < rEnd && cEnd > rStart;
          });
          if (!overlaps) {
            return { startTime: candidates[i][0], endTime: candidates[i][1] };
          }
        }
        return { startTime: '09:00', endTime: '10:00' };
      }

      var el = {
        loginView: document.getElementById('login-view'),
        loginError: document.getElementById('login-error'),
        googleLoginBtn: document.getElementById('google-login-btn'),
        appView: document.getElementById('app-view'),
        sidebar: document.getElementById('sidebar'),
        sidebarBackdrop: document.getElementById('sidebar-backdrop'),
        brandHomeBtn: document.getElementById('brand-home-btn'),
        menuToggleBtn: document.getElementById('menu-toggle-btn'),
        sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
        navRequestsBadge: document.getElementById('nav-requests-badge'),
        globalAlert: document.getElementById('global-alert'),
        waitingListBanner: document.getElementById('waiting-list-banner'),
        topAvatar: document.getElementById('top-avatar'),
        topName: document.getElementById('top-name'),
        topSub: document.getElementById('top-sub'),
        privacyToggleBtn: document.getElementById('privacy-toggle-btn'),
        privacyIconOpen: document.getElementById('privacy-icon-open'),
        privacyIconClosed: document.getElementById('privacy-icon-closed'),
        privacyToggleLabel: document.getElementById('privacy-toggle-label'),
        gcalBadge: document.getElementById('gcal-badge'),
        mobileGcalBadge: document.getElementById('mobile-gcal-badge'),
        mobilePrivacyToggleBtn: document.getElementById('mobile-privacy-toggle-btn'),
        mobileLogoutBtn: document.getElementById('mobile-logout-btn'),
        publicLink: document.getElementById('public-link'),
        copyLinkBtn: document.getElementById('copy-link-btn'),
        logoutBtn: document.getElementById('logout-btn'),
        newApptOpenBtn: document.getElementById('new-appt-open-btn'),
        tabAgenda: document.getElementById('tab-agenda'),
        agendaMobileMoreBtn: document.getElementById('agenda-mobile-more-btn'),
        agendaMobileMoreBadge: document.getElementById('agenda-mobile-more-badge'),
        ovwGreeting: document.getElementById('ovw-greeting'),
        ovwDateLabel: document.getElementById('ovw-date-label'),
        tabOverview: document.getElementById('tab-overview'),
        ovwFocusToggleBtn: document.getElementById('ovw-focus-toggle-btn'),
        ovwRefreshBtn: document.getElementById('ovw-refresh-btn'),
        ovwCopyLinkBtn: document.getElementById('ovw-copy-link-btn'),
        ovwNewApptBtn: document.getElementById('ovw-new-appt-btn'),
        ovwTodayCount: document.getElementById('ovw-today-count'),
        ovwPendingCard: document.getElementById('ovw-pending-card'),
        ovwPendingCount: document.getElementById('ovw-pending-count'),
        ovwPendingSub: document.getElementById('ovw-pending-sub'),
        ovwPendingActionBtn: document.getElementById('ovw-pending-action-btn'),
        ovwMonthReceived: document.getElementById('ovw-month-received'),
        ovwMonthPending: document.getElementById('ovw-month-pending'),
        ovwMonthOverdue: document.getElementById('ovw-month-overdue'),
        ovwSeeAllRequestsBtn: document.getElementById('ovw-see-all-requests-btn'),
        ovwPendingList: document.getElementById('ovw-pending-list'),
        ovwBirthdaysBadge: document.getElementById('ovw-birthdays-badge'),
        ovwBirthdaysList: document.getElementById('ovw-birthdays-list'),
        mydayPendingEvoBadge: document.getElementById('myday-pending-evo-badge'),
        ovwDayCard: document.getElementById('ovw-day-card'),
        mydayFocusSkeleton: document.getElementById('myday-focus-skeleton'),
        mydayFocusEmpty: document.getElementById('myday-focus-empty'),
        ovwFocusEmptyNewBtn: document.getElementById('ovw-focus-empty-new-btn'),
        mydayActiveWrap: document.getElementById('myday-active-wrap'),
        mydayFocusBody: document.getElementById('myday-focus-body'),
        ovwFocusEyebrow: document.getElementById('ovw-focus-eyebrow'),
        mydayPatientName: document.getElementById('myday-patient-name'),
        mydayPkgBadge: document.getElementById('myday-pkg-badge'),
        mydaySessionMeta: document.getElementById('myday-session-meta'),
        mydayStatusPill: document.getElementById('myday-status-pill'),
        mydayFinStatus: document.getElementById('myday-fin-status'),
        mydayMeetBtn: document.getElementById('myday-meet-btn'),
        mydayWaBtn: document.getElementById('myday-wa-btn'),
        mydayDoneBtn: document.getElementById('myday-done-btn'),
        mydayNoshowBtn: document.getElementById('myday-noshow-btn'),
        mydayOpenRecordBtn: document.getElementById('myday-open-record-btn'),
        mydayLastEvoBox: document.getElementById('myday-last-evo-box'),
        mydayLastEvoTitle: document.getElementById('myday-last-evo-title'),
        mydayLastEvoBody: document.getElementById('myday-last-evo-body'),
        mydayEvoTemplate: document.getElementById('myday-evo-template'),
        mydayEvoMsg: document.getElementById('myday-evo-msg'),
        mydayEvoTitle: document.getElementById('myday-evo-title'),
        mydayEvoContent: document.getElementById('myday-evo-content'),
        mydayEvoSaveBtn: document.getElementById('myday-evo-save-btn'),
        ovwQueueCount: document.getElementById('ovw-queue-count'),
        mydayQueueList: document.getElementById('myday-queue-list'),
        mydayTasksWrap: document.getElementById('myday-tasks-wrap'),
        mydayTasksList: document.getElementById('myday-tasks-list'),
        ncForm: document.getElementById('nc-form'),
        ncToggleNewPatient: document.getElementById('nc-toggle-new-patient'),
        ncExistingBox: document.getElementById('nc-existing-box'),
        ncNewBox: document.getElementById('nc-new-box'),
        ncPatientSearch: document.getElementById('nc-patient-search'),
        ncAutocomplete: document.getElementById('nc-autocomplete'),
        ncSelectedPatient: document.getElementById('nc-selected-patient'),
        ncNewName: document.getElementById('nc-new-name'),
        ncNewPhone: document.getElementById('nc-new-phone'),
        ncNewEmail: document.getElementById('nc-new-email'),
        ncDate: document.getElementById('nc-date'),
        ncStart: document.getElementById('nc-start'),
        ncStartAmPm: document.getElementById('nc-start-ampm'),
        ncEnd: document.getElementById('nc-end'),
        ncEndAmPm: document.getElementById('nc-end-ampm'),
        ncFreeSlots: document.getElementById('nc-free-slots'),
        ncModality: document.getElementById('nc-modality'),
        ncPrice: document.getElementById('nc-price'),
        ncPriceHint: document.getElementById('nc-price-hint'),
        ncNotes: document.getElementById('nc-notes'),
        ncRecurrenceFreq: document.getElementById('nc-recurrence-freq'),
        ncRecurrenceOptions: document.getElementById('nc-recurrence-options'),
        ncRecurrenceCount: document.getElementById('nc-recurrence-count'),
        ncSkipHolidaysRow: document.getElementById('nc-skip-holidays-row'),
        ncSkipBlockedHolidays: document.getElementById('nc-skip-blocked-holidays'),
        ncConflictBadge: document.getElementById('nc-conflict-badge'),
        ncSumDate: document.getElementById('nc-sum-date'),
        ncSumTime: document.getElementById('nc-sum-time'),
        ncSumPatient: document.getElementById('nc-sum-patient'),
        ncSumModality: document.getElementById('nc-sum-modality'),
        ncSumRecurrenceRow: document.getElementById('nc-sum-recurrence-row'),
        ncSumRecurrence: document.getElementById('nc-sum-recurrence'),
        ncSumPrice: document.getElementById('nc-sum-price'),
        ncError: document.getElementById('nc-error'),
        ncSubmitBtn: document.getElementById('nc-submit-btn'),
        ncCancelBtn: document.getElementById('nc-cancel-btn'),
        viewYearBtn: document.getElementById('view-year-btn'),
        viewMonthBtn: document.getElementById('view-month-btn'),
        viewWeekBtn: document.getElementById('view-week-btn'),
        viewDayBtn: document.getElementById('view-day-btn'),
        viewListBtn: document.getElementById('view-list-btn'),
        agendaTypeAll: document.getElementById('agenda-type-all'),
        agendaTypeSessions: document.getElementById('agenda-type-sessions'),
        agendaTypeTasks: document.getElementById('agenda-type-tasks'),
        agendaFiltersBtn: document.getElementById('agenda-filters-btn'),
        agendaFiltersBadge: document.getElementById('agenda-filters-badge'),
        agendaFiltersPopover: document.getElementById('agenda-filters-popover'),
        afPatient: document.getElementById('af-patient'),
        afModality: document.getElementById('af-modality'),
        afPayPending: document.getElementById('af-pay-pending'),
        afNoEvolution: document.getElementById('af-no-evolution'),
        afClearBtn: document.getElementById('af-clear-btn'),
        afApplyBtn: document.getElementById('af-apply-btn'),
        agendaNewBtn: document.getElementById('agenda-new-btn'),
        agendaNewMenu: document.getElementById('agenda-new-menu'),
        agendaNewSessionBtn: document.getElementById('agenda-new-session-btn'),
        agendaNewTaskBtn: document.getElementById('agenda-new-task-btn'),
        agendaRequestsBtn: document.getElementById('agenda-requests-btn'),
        agendaRequestsBadge: document.getElementById('agenda-requests-badge'),
        agendaWaitlistBtn: document.getElementById('agenda-waitlist-btn'),
        agendaWaitlistBadge: document.getElementById('agenda-waitlist-badge'),
        agendaBlockRangeBtn: document.getElementById('agenda-block-range-btn'),
        agendaConflictsBanner: document.getElementById('agenda-conflicts-banner'),
        agendaCalNav: document.getElementById('agenda-cal-nav'),
        calTodayBtn: document.getElementById('cal-today-btn'),
        calPrevBtn: document.getElementById('cal-prev-btn'),
        calNextBtn: document.getElementById('cal-next-btn'),
        calRangeLabel: document.getElementById('cal-range-label'),
        agendaYearPane: document.getElementById('agenda-year-pane'),
        yearGrid: document.getElementById('year-grid'),
        agendaMonthPane: document.getElementById('agenda-month-pane'),
        monthGrid: document.getElementById('month-grid'),
        monthSelectedDayPanel: document.getElementById('month-selected-day-panel'),
        monthSelectedDayTitle: document.getElementById('month-selected-day-title'),
        monthSelectedDaySub: document.getElementById('month-selected-day-sub'),
        monthSelectedDayHoliday: document.getElementById('month-selected-day-holiday'),
        monthSelectedDayList: document.getElementById('month-selected-day-list'),
        monthSelectedNewBtn: document.getElementById('month-selected-new-btn'),
        monthSelectedNewTaskBtn: document.getElementById('month-selected-new-task-btn'),
        monthSelectedOpenDayBtn: document.getElementById('month-selected-open-day-btn'),
        agendaWeekPane: document.getElementById('agenda-week-pane'),
        weekGrid: document.getElementById('week-grid'),
        agendaDayPane: document.getElementById('agenda-day-pane'),
        dayApptsList: document.getElementById('day-appts-list'),
        agendaListPane: document.getElementById('agenda-list-pane'),
        filterStatus: document.getElementById('filter-status'),
        filterFrom: document.getElementById('filter-from'),
        filterTo: document.getElementById('filter-to'),
        refreshApptsBtn: document.getElementById('refresh-appts-btn'),
        apptsList: document.getElementById('appts-list'),
        refreshRequestsBtn: document.getElementById('refresh-requests-btn'),
        requestsWaBanner: document.getElementById('requests-wa-banner'),
        requestsWaText: document.getElementById('requests-wa-text'),
        requestsWaLink: document.getElementById('requests-wa-link'),
        requestsList: document.getElementById('requests-list'),
        weeklyEditor: document.getElementById('weekly-editor'),
        overridesList: document.getElementById('overrides-list'),
        holidaysYearSelect: document.getElementById('holidays-year-select'),
        holidaysRefreshBtn: document.getElementById('holidays-refresh-btn'),
        holidaysSummary: document.getElementById('holidays-summary'),
        holidaysList: document.getElementById('holidays-list'),
        ovDate: document.getElementById('ov-date'),
        ovType: document.getElementById('ov-type'),
        ovStart: document.getElementById('ov-start'),
        ovStartAmPm: document.getElementById('ov-start-ampm'),
        ovEnd: document.getElementById('ov-end'),
        ovEndAmPm: document.getElementById('ov-end-ampm'),
        ovReason: document.getElementById('ov-reason'),
        addOverrideBtn: document.getElementById('add-override-btn'),
        rulesDirtyBadge: document.getElementById('rules-dirty-badge'),
        saveAvailabilityBtn: document.getElementById('save-availability-btn'),
        saveAvailabilityBtnBottom: document.getElementById('save-availability-btn-bottom'),
        patientSearch: document.getElementById('patient-search'),
        patientFilterStatus: document.getElementById('patient-filter-status'),
        patientFilterGroup: document.getElementById('patient-filter-group'),
        patientColsBtn: document.getElementById('patient-cols-btn'),
        patientColsPopover: document.getElementById('patient-cols-popover'),
        patientsTotalBadge: document.getElementById('patients-total-badge'),
        patientsThead: document.getElementById('patients-thead'),
        patientsScrollWrap: document.getElementById('patients-scroll-wrap'),
        patientsTbody: document.getElementById('patients-tbody'),
        patientsEmpty: document.getElementById('patients-empty'),
        newPatientOpenBtn: document.getElementById('new-patient-open-btn'),
        pfBackBtn: document.getElementById('pf-back-btn'),
        pfTitle: document.getElementById('pf-title'),
        pfStatusBadge: document.getElementById('pf-status-badge'),
        pfHeaderNewApptBtn: document.getElementById('pf-header-new-appt-btn'),
        pfIntakeLinkBtn: document.getElementById('pf-intake-link-btn'),
        pfExportBtn: document.getElementById('pf-export-btn'),
        pfSaveTopBtn: document.getElementById('pf-save-top-btn'),
        pfError: document.getElementById('pf-error'),
        pfNavPersonal: document.getElementById('pf-nav-personal'),
        pfNavAddress: document.getElementById('pf-nav-address'),
        pfNavGuardian: document.getElementById('pf-nav-guardian'),
        pfNavExtra: document.getElementById('pf-nav-extra'),
        pfNavSessions: document.getElementById('pf-nav-sessions'),
        pfNavRecords: document.getElementById('pf-nav-records'),
        pfNavDocuments: document.getElementById('pf-nav-documents'),
        pfForm: document.getElementById('pf-form'),
        pfPanePersonal: document.getElementById('pf-pane-personal'),
        pfPaneAddress: document.getElementById('pf-pane-address'),
        pfPaneGuardian: document.getElementById('pf-pane-guardian'),
        pfPaneExtra: document.getElementById('pf-pane-extra'),
        pfPaneSessions: document.getElementById('pf-pane-sessions'),
        pfPaneRecords: document.getElementById('pf-pane-records'),
        pfPaneDocuments: document.getElementById('pf-pane-documents'),
        recAnamnesisSaveBtn: document.getElementById('rec-anamnesis-save-btn'),
        recAnamnesisMsg: document.getElementById('rec-anamnesis-msg'),
        recAnamnesis: document.getElementById('rec-anamnesis'),
        recHistory: document.getElementById('rec-history'),
        recEvoNewBtn: document.getElementById('rec-evo-new-btn'),
        recEvoFormBox: document.getElementById('rec-evo-form-box'),
        recEvoFormTitle: document.getElementById('rec-evo-form-title'),
        recEvoError: document.getElementById('rec-evo-error'),
        recEvoDate: document.getElementById('rec-evo-date'),
        recEvoAppt: document.getElementById('rec-evo-appt'),
        recEvoTitle: document.getElementById('rec-evo-title'),
        recEvoTemplate: document.getElementById('rec-evo-template'),
        recEvoContent: document.getElementById('rec-evo-content'),
        recEvoCancelBtn: document.getElementById('rec-evo-cancel-btn'),
        recEvoSaveBtn: document.getElementById('rec-evo-save-btn'),
        recEvoList: document.getElementById('rec-evo-list'),
        pdocError: document.getElementById('pdoc-error'),
        pdocTemplate: document.getElementById('pdoc-template'),
        pdocCategory: document.getElementById('pdoc-category'),
        pdocTitle: document.getElementById('pdoc-title'),
        pdocContent: document.getElementById('pdoc-content'),
        pdocIssueBtn: document.getElementById('pdoc-issue-btn'),
        pdocList: document.getElementById('pdoc-list'),
        pfActionsBar: document.getElementById('pf-actions-bar'),
        pfName: document.getElementById('pf-name'),
        pfGroup: document.getElementById('pf-group'),
        pfStatus: document.getElementById('pf-status'),
        pfHasSocialName: document.getElementById('pf-has-social-name'),
        pfSocialNameWrap: document.getElementById('pf-social-name-wrap'),
        pfSocialName: document.getElementById('pf-social-name'),
        pfEmail: document.getElementById('pf-email'),
        pfPhone: document.getElementById('pf-phone'),
        pfSecondaryPhone: document.getElementById('pf-secondary-phone'),
        pfCpf: document.getElementById('pf-cpf'),
        pfRg: document.getElementById('pf-rg'),
        pfGender: document.getElementById('pf-gender'),
        pfBirth: document.getElementById('pf-birth'),
        pfAge: document.getElementById('pf-age'),
        pfNotes: document.getElementById('pf-notes'),
        pfSendReminders: document.getElementById('pf-send-reminders'),
        pfZip: document.getElementById('pf-zip'),
        pfZipSearchBtn: document.getElementById('pf-zip-search-btn'),
        pfZipHint: document.getElementById('pf-zip-hint'),
        pfStreet: document.getElementById('pf-street'),
        pfNumber: document.getElementById('pf-number'),
        pfComplement: document.getElementById('pf-complement'),
        pfNeighborhood: document.getElementById('pf-neighborhood'),
        pfCity: document.getElementById('pf-city'),
        pfState: document.getElementById('pf-state'),
        pfGuardianName: document.getElementById('pf-guardian-name'),
        pfGuardianRel: document.getElementById('pf-guardian-rel'),
        pfGuardianPhone: document.getElementById('pf-guardian-phone'),
        pfGuardianCpf: document.getElementById('pf-guardian-cpf'),
        pfFinRespCpf: document.getElementById('pf-fin-resp-cpf'),
        pfClosingBtn: document.getElementById('pf-closing-btn'),
        pfPkgError: document.getElementById('pf-pkg-error'),
        pfPkgList: document.getElementById('pf-pkg-list'),
        pfPkgName: document.getElementById('pf-pkg-name'),
        pfPkgSessions: document.getElementById('pf-pkg-sessions'),
        pfPkgPrice: document.getElementById('pf-pkg-price'),
        pfPkgPaid: document.getElementById('pf-pkg-paid'),
        pfPkgAddBtn: document.getElementById('pf-pkg-add-btn'),
        pfMod: document.getElementById('pf-mod'),
        pfPlan: document.getElementById('pf-plan'),
        pfCustomPrice: document.getElementById('pf-custom-price'),
        pfWaitingList: document.getElementById('pf-waiting-list'),
        pfWaitingListPrefWrap: document.getElementById('pf-waiting-list-pref-wrap'),
        pfWaitingListPref: document.getElementById('pf-waiting-list-pref'),
        pfTagInput: document.getElementById('pf-tag-input'),
        pfTagAddBtn: document.getElementById('pf-tag-add-btn'),
        pfTagsList: document.getElementById('pf-tags-list'),
        pfCancelBtn: document.getElementById('pf-cancel-btn'),
        pfSaveBtn: document.getElementById('pf-save-btn'),
        pfNewApptBtn: document.getElementById('pf-new-appt-btn'),
        pfSessionsList: document.getElementById('pf-sessions-list'),
        finPrevMonth: document.getElementById('fin-prev-month'),
        finMonthLabel: document.getElementById('fin-month-label'),
        finNextMonth: document.getElementById('fin-next-month'),
        finClosingBtn: document.getElementById('fin-closing-btn'),
        finReceitaCsvBtn: document.getElementById('fin-receita-csv-btn'),
        finReceitaPdfBtn: document.getElementById('fin-receita-pdf-btn'),
        refreshFinanceBtn: document.getElementById('refresh-finance-btn'),
        finReceived: document.getElementById('fin-received'),
        finPending: document.getElementById('fin-pending'),
        finOverdue: document.getElementById('fin-overdue'),
        finFilterStatus: document.getElementById('fin-filter-status'),
        finScrollWrap: document.getElementById('fin-scroll-wrap'),
        finTbody: document.getElementById('fin-tbody'),
        finEmpty: document.getElementById('fin-empty'),
        settingsForm: document.getElementById('settings-form'),
        cfgNavProfile: document.getElementById('cfg-nav-profile'),
        cfgNavLink: document.getElementById('cfg-nav-link'),
        cfgNavSchedule: document.getElementById('cfg-nav-schedule'),
        cfgNavGcal: document.getElementById('cfg-nav-gcal'),
        cfgNavFinance: document.getElementById('cfg-nav-finance'),
        cfgNavEvoTemplates: document.getElementById('cfg-nav-evo-templates'),
        cfgNavDocuments: document.getElementById('cfg-nav-documents'),
        cfgPaneProfile: document.getElementById('cfg-pane-profile'),
        cfgPaneLink: document.getElementById('cfg-pane-link'),
        cfgPaneSchedule: document.getElementById('cfg-pane-schedule'),
        cfgPaneGcal: document.getElementById('cfg-pane-gcal'),
        cfgPaneFinance: document.getElementById('cfg-pane-finance'),
        cfgPaneEvoTemplates: document.getElementById('cfg-pane-evo-templates'),
        cfgPaneDocuments: document.getElementById('cfg-pane-documents'),
        settingsFooter: document.getElementById('settings-footer'),
        evoTplNewBtn: document.getElementById('evo-tpl-new-btn'),
        evoTplList: document.getElementById('evo-tpl-list'),
        docTplNewBtn: document.getElementById('doc-tpl-new-btn'),
        docTplList: document.getElementById('doc-tpl-list'),
        cfgDefaultPrice: document.getElementById('cfg-default-price'),
        cfgPixKeyType: document.getElementById('cfg-pix-key-type'),
        cfgPixKey: document.getElementById('cfg-pix-key'),
        cfgPixName: document.getElementById('cfg-pix-name'),
        cfgPixCity: document.getElementById('cfg-pix-city'),
        cfgChargeNoShow: document.getElementById('cfg-charge-no-show'),
        cfgPublicUrlPreview: document.getElementById('cfg-public-url-preview'),
        cfgCopyLinkBtn: document.getElementById('cfg-copy-link-btn'),
        cfgOpenLinkBtn: document.getElementById('cfg-open-link-btn'),
        cfgName: document.getElementById('cfg-name'),
        cfgCrp: document.getElementById('cfg-crp'),
        cfgPhone: document.getElementById('cfg-phone'),
        cfgSlug: document.getElementById('cfg-slug'),
        cfgSlugError: document.getElementById('cfg-slug-error'),
        cfgDuration: document.getElementById('cfg-duration'),
        cfgBuffer: document.getElementById('cfg-buffer'),
        cfgAdvance: document.getElementById('cfg-advance'),
        cfgWindow: document.getElementById('cfg-window'),
        cfgUntil: document.getElementById('cfg-until'),
        cfgTimeFormat: document.getElementById('cfg-time-format'),
        cfgAddress: document.getElementById('cfg-address'),
        cfgRequireApproval: document.getElementById('cfg-require-approval'),
        cfgOpen: document.getElementById('cfg-open'),
        cfgOffersOnline: document.getElementById('cfg-offers-online'),
        cfgOffersInperson: document.getElementById('cfg-offers-inperson'),
        cfgGcalStatusBadge: document.getElementById('cfg-gcal-status-badge'),
        cfgGcalConnectBtn: document.getElementById('cfg-gcal-connect-btn'),
        cfgGcalDisconnectedNote: document.getElementById('cfg-gcal-disconnected-note'),
        cfgGcalSection: document.getElementById('cfg-gcal-section'),
        cfgGcalRefreshBtn: document.getElementById('cfg-gcal-refresh-btn'),
        cfgGcalWarning: document.getElementById('cfg-gcal-warning'),
        cfgGcalId: document.getElementById('cfg-gcal-id'),
        cfgGcalDedicatedMsg: document.getElementById('cfg-gcal-dedicated-msg'),
        cfgGcalNewName: document.getElementById('cfg-gcal-new-name'),
        cfgGcalCreateDedicatedBtn: document.getElementById('cfg-gcal-create-dedicated-btn'),
        cfgRemDefault: document.getElementById('cfg-rem-default'),
        cfgRemCustom: document.getElementById('cfg-rem-custom'),
        cfgRemCustomBox: document.getElementById('cfg-rem-custom-box'),
        cfgRemList: document.getElementById('cfg-rem-list'),
        cfgRemAddBtn: document.getElementById('cfg-rem-add-btn'),
        cfgMeet: document.getElementById('cfg-meet'),
        cfgInvitePatient: document.getElementById('cfg-invite-patient'),
        saveSettingsBtn: document.getElementById('save-settings-btn'),
        apptDetailModal: document.getElementById('appt-detail-modal'),
        adClose: document.getElementById('ad-close'),
        adError: document.getElementById('ad-error'),
        adSummary: document.getElementById('ad-summary'),
        adPresession: document.getElementById('ad-presession'),
        adBody: document.getElementById('ad-body'),
        adTranscriptToggle: document.getElementById('ad-transcript-toggle'),
        adTranscriptBadge: document.getElementById('ad-transcript-badge'),
        adTranscriptPanel: document.getElementById('ad-transcript-panel'),
        adTranscriptUploadBtn: document.getElementById('ad-transcript-upload-btn'),
        adTranscriptFile: document.getElementById('ad-transcript-file'),
        adTranscriptInput: document.getElementById('ad-transcript-input'),
        adTranscriptMsg: document.getElementById('ad-transcript-msg'),
        adTranscriptSaveBtn: document.getElementById('ad-transcript-save-btn'),
        adTranscriptToEvoBtn: document.getElementById('ad-transcript-to-evo-btn'),
        agendaItemModal: document.getElementById('agenda-item-modal'),
        aiModalTitle: document.getElementById('ai-modal-title'),
        aiClose: document.getElementById('ai-close'),
        aiError: document.getElementById('ai-error'),
        aiForm: document.getElementById('ai-form'),
        aiTitle: document.getElementById('ai-title'),
        aiCategory: document.getElementById('ai-category'),
        aiDate: document.getElementById('ai-date'),
        aiAllDay: document.getElementById('ai-all-day'),
        aiTimesRow: document.getElementById('ai-times-row'),
        aiStart: document.getElementById('ai-start'),
        aiStartAmPm: document.getElementById('ai-start-ampm'),
        aiEnd: document.getElementById('ai-end'),
        aiEndAmPm: document.getElementById('ai-end-ampm'),
        aiBlocksAvailability: document.getElementById('ai-blocks-availability'),
        aiPatient: document.getElementById('ai-patient'),
        aiNotes: document.getElementById('ai-notes'),
        aiToggleCompleteBtn: document.getElementById('ai-toggle-complete-btn'),
        aiDeleteBtn: document.getElementById('ai-delete-btn'),
        aiCancelBtn: document.getElementById('ai-cancel-btn'),
        aiSaveBtn: document.getElementById('ai-save-btn'),
        rescheduleModal: document.getElementById('reschedule-modal'),
        rsClose: document.getElementById('rs-close'),
        rsError: document.getElementById('rs-error'),
        rsSummary: document.getElementById('rs-summary'),
        rsForm: document.getElementById('rs-form'),
        rsDate: document.getElementById('rs-date'),
        rsStart: document.getElementById('rs-start'),
        rsStartAmPm: document.getElementById('rs-start-ampm'),
        rsEnd: document.getElementById('rs-end'),
        rsEndAmPm: document.getElementById('rs-end-ampm'),
        rsScopeWrap: document.getElementById('rs-scope-wrap'),
        rsScopeSingle: document.getElementById('rs-scope-single'),
        rsScopeFuture: document.getElementById('rs-scope-future'),
        rsCancelBtn: document.getElementById('rs-cancel-btn'),
        rsSaveBtn: document.getElementById('rs-save-btn'),
        blockRangeModal: document.getElementById('block-range-modal'),
        brClose: document.getElementById('br-close'),
        brError: document.getElementById('br-error'),
        brForm: document.getElementById('br-form'),
        brStartDate: document.getElementById('br-start-date'),
        brEndDate: document.getElementById('br-end-date'),
        brReason: document.getElementById('br-reason'),
        brImpactBox: document.getElementById('br-impact-box'),
        brImpactList: document.getElementById('br-impact-list'),
        brCancelBtn: document.getElementById('br-cancel-btn'),
        brSubmitBtn: document.getElementById('br-submit-btn'),
        blockEditModal: document.getElementById('block-edit-modal'),
        beModalTitle: document.getElementById('be-modal-title'),
        beClose: document.getElementById('be-close'),
        beError: document.getElementById('be-error'),
        beForm: document.getElementById('be-form'),
        beDate: document.getElementById('be-date'),
        beAllDay: document.getElementById('be-all-day'),
        beTimeRow: document.getElementById('be-time-row'),
        beStart: document.getElementById('be-start'),
        beStartAmPm: document.getElementById('be-start-ampm'),
        beEnd: document.getElementById('be-end'),
        beEndAmPm: document.getElementById('be-end-ampm'),
        beReason: document.getElementById('be-reason'),
        beFitBtn: document.getElementById('be-fit-btn'),
        beDeleteBtn: document.getElementById('be-delete-btn'),
        beCancelBtn: document.getElementById('be-cancel-btn'),
        beSaveBtn: document.getElementById('be-save-btn'),
        waitlistModal: document.getElementById('waitlist-modal'),
        wlClose: document.getElementById('wl-close'),
        wlBody: document.getElementById('wl-body'),
        slotQuickMenu: document.getElementById('slot-quick-menu'),
        sqLabel: document.getElementById('sq-label'),
        sqSessionBtn: document.getElementById('sq-session-btn'),
        sqTaskBtn: document.getElementById('sq-task-btn'),
        sqBlockBtn: document.getElementById('sq-block-btn'),
        sqCancelBtn: document.getElementById('sq-cancel-btn'),
        confirmActionModal: document.getElementById('confirm-action-modal'),
        cmTitle: document.getElementById('cm-title'),
        cmClose: document.getElementById('cm-close'),
        cmError: document.getElementById('cm-error'),
        cmSummary: document.getElementById('cm-summary'),
        cmDesc: document.getElementById('cm-desc'),
        cmReasonWrap: document.getElementById('cm-reason-wrap'),
        cmReason: document.getElementById('cm-reason'),
        cmCancelBtn: document.getElementById('cm-cancel-btn'),
        cmConfirmBtn: document.getElementById('cm-confirm-btn'),
        pixChargeModal: document.getElementById('pix-charge-modal'),
        pxClose: document.getElementById('px-close'),
        pxError: document.getElementById('px-error'),
        pxSuccess: document.getElementById('px-success'),
        pxSummary: document.getElementById('px-summary'),
        pxQrImg: document.getElementById('px-qr-img'),
        pxBrcode: document.getElementById('px-brcode'),
        pxCopyBtn: document.getElementById('px-copy-btn'),
        pxWaBtn: document.getElementById('px-wa-btn'),
        pxEmailBtn: document.getElementById('px-email-btn'),
        payModal: document.getElementById('pay-modal'),
        payClose: document.getElementById('pay-close'),
        payError: document.getElementById('pay-error'),
        paySummary: document.getElementById('pay-summary'),
        payMethod: document.getElementById('pay-method'),
        payNotes: document.getElementById('pay-notes'),
        payCancelBtn: document.getElementById('pay-cancel-btn'),
        payConfirmBtn: document.getElementById('pay-confirm-btn'),
        receiptModal: document.getElementById('receipt-modal'),
        rcClose: document.getElementById('rc-close'),
        rcProfName: document.getElementById('rc-prof-name'),
        rcProfCrp: document.getElementById('rc-prof-crp'),
        rcPatientName: document.getElementById('rc-patient-name'),
        rcPatientCpf: document.getElementById('rc-patient-cpf'),
        rcSessionDate: document.getElementById('rc-session-date'),
        rcAmount: document.getElementById('rc-amount'),
        rcMethod: document.getElementById('rc-method'),
        rcPaidAt: document.getElementById('rc-paid-at'),
        rcPrintBtn: document.getElementById('rc-print-btn'),
        docTemplateModal: document.getElementById('doc-template-modal'),
        dtplModalTitle: document.getElementById('dtpl-modal-title'),
        dtplClose: document.getElementById('dtpl-close'),
        dtplError: document.getElementById('dtpl-error'),
        dtplTitle: document.getElementById('dtpl-title'),
        dtplCategory: document.getElementById('dtpl-category'),
        dtplBody: document.getElementById('dtpl-body'),
        dtplCancelBtn: document.getElementById('dtpl-cancel-btn'),
        dtplSaveBtn: document.getElementById('dtpl-save-btn'),
        docViewModal: document.getElementById('doc-view-modal'),
        dvClose: document.getElementById('dv-close'),
        dvProfName: document.getElementById('dv-prof-name'),
        dvProfCrp: document.getElementById('dv-prof-crp'),
        dvDocTitle: document.getElementById('dv-doc-title'),
        dvDocCat: document.getElementById('dv-doc-cat'),
        dvDocBody: document.getElementById('dv-doc-body'),
        dvIssuedDate: document.getElementById('dv-issued-date'),
        dvSignName: document.getElementById('dv-sign-name'),
        dvSignCrp: document.getElementById('dv-sign-crp'),
        dvPrintBtn: document.getElementById('dv-print-btn'),
        ptbrCalPopover: document.getElementById('ptbr-cal-popover'),
        calPopPrev: document.getElementById('cal-pop-prev'),
        calPopMonth: document.getElementById('cal-pop-month'),
        calPopYear: document.getElementById('cal-pop-year'),
        calPopNext: document.getElementById('cal-pop-next'),
        calPopGrid: document.getElementById('cal-pop-grid'),
        calPopClear: document.getElementById('cal-pop-clear'),
        calPopToday: document.getElementById('cal-pop-today'),
        intakeLinkModal: document.getElementById('intake-link-modal'),
        ilClose: document.getElementById('il-close'),
        ilError: document.getElementById('il-error'),
        ilExpires: document.getElementById('il-expires'),
        ilUrl: document.getElementById('il-url'),
        ilCopyBtn: document.getElementById('il-copy-btn'),
        ilWaBtn: document.getElementById('il-wa-btn'),
        monthlyClosingModal: document.getElementById('monthly-closing-modal'),
        mcClose: document.getElementById('mc-close'),
        mcError: document.getElementById('mc-error'),
        mcSuccess: document.getElementById('mc-success'),
        mcPatient: document.getElementById('mc-patient'),
        mcMonthSelect: document.getElementById('mc-month-select'),
        mcYearSelect: document.getElementById('mc-year-select'),
        mcIncludeNoshow: document.getElementById('mc-include-noshow'),
        mcGenerateBtn: document.getElementById('mc-generate-btn'),
        mcResult: document.getElementById('mc-result'),
        mcSummary: document.getElementById('mc-summary'),
        mcQrImg: document.getElementById('mc-qr-img'),
        mcBrcode: document.getElementById('mc-brcode'),
        mcCopyBtn: document.getElementById('mc-copy-btn'),
        mcWaBtn: document.getElementById('mc-wa-btn'),
        mcPayAllBtn: document.getElementById('mc-pay-all-btn'),
        evoTplModal: document.getElementById('evo-tpl-modal'),
        etplClose: document.getElementById('etpl-close'),
        etplModalTitle: document.getElementById('etpl-modal-title'),
        etplError: document.getElementById('etpl-error'),
        etplTitle: document.getElementById('etpl-title'),
        etplCategory: document.getElementById('etpl-category'),
        etplBody: document.getElementById('etpl-body'),
        etplCancelBtn: document.getElementById('etpl-cancel-btn'),
        etplSaveBtn: document.getElementById('etpl-save-btn')
      };

      function formatCep(raw) {
        var digits = String(raw || '').replace(/\\D/g, '').slice(0, 8);
        if (digits.length <= 5) return digits;
        return digits.slice(0, 5) + '-' + digits.slice(5);
      }

      bindPhoneMask(el.cfgPhone);
      bindPhoneMask(el.ncNewPhone);
      bindPhoneMask(el.pfPhone);
      bindPhoneMask(el.pfSecondaryPhone);
      bindPhoneMask(el.pfGuardianPhone);
      bindCpfMask(el.pfCpf);
      bindCpfMask(el.pfGuardianCpf);
      bindCpfMask(el.pfFinRespCpf);
      bindCurrencyMask(el.cfgDefaultPrice);
      bindCurrencyMask(el.pfCustomPrice);
      bindCurrencyMask(el.ncPrice);
      bindCurrencyMask(el.pfPkgPrice);
      el.pfZip.addEventListener('input', function () {
        el.pfZip.value = formatCep(el.pfZip.value);
        if (el.pfZip.value.replace(/\\D/g, '').length === 8) {
          lookupViaCep(true);
        }
      });

      /* ---------- Calendário Popover PT-BR ---------- */
      function initPickerSelects() {
        if (el.calPopMonth && el.calPopMonth.options.length === 0) {
          MONTHS_PT.forEach(function (label, idx) {
            var opt = document.createElement('option');
            opt.value = String(idx + 1);
            opt.textContent = label;
            el.calPopMonth.appendChild(opt);
          });
        }
        if (el.calPopYear && el.calPopYear.options.length === 0) {
          var maxYear = new Date().getFullYear() + 10;
          for (var y = maxYear; y >= 1900; y -= 1) {
            var yOpt = document.createElement('option');
            yOpt.value = String(y);
            yOpt.textContent = String(y);
            el.calPopYear.appendChild(yOpt);
          }
        }
      }
      initPickerSelects();

      function renderPickerPopover() {
        if (!state.pickerTarget) return;
        var monthIso = state.pickerMonthIso || getLocalTodayIso().slice(0, 7);
        var parts = monthIso.split('-');
        var year = Number(parts[0]);
        var month = Number(parts[1]);
        if (el.calPopMonth) el.calPopMonth.value = String(month);
        if (el.calPopYear) {
          if (!Array.from(el.calPopYear.options).some(function (o) { return Number(o.value) === year; })) {
            var extraOpt = document.createElement('option');
            extraOpt.value = String(year);
            extraOpt.textContent = String(year);
            el.calPopYear.appendChild(extraOpt);
          }
          el.calPopYear.value = String(year);
        }

        var selectedIso = getDateIso(state.pickerTarget);
        var todayIso = getLocalTodayIso();
        var minIso = state.pickerTarget.dataset.minIso || '';

        var firstDay = new Date(Date.UTC(year, month - 1, 1));
        var startOffset = firstDay.getUTCDay(); // 0=Dom .. 6=Sab
        var gridStart = addDaysIso(monthIso + '-01', -startOffset);

        el.calPopGrid.textContent = '';
        for (var i = 0; i < 42; i += 1) {
          (function (iso) {
            var isOther = iso.slice(0, 7) !== monthIso;
            var holiday = getHolidayForDate(iso);
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ptbr-cal-day' +
              (isOther ? ' other' : '') +
              (iso === todayIso ? ' today' : '') +
              (holiday ? (holiday.isOpen ? ' holiday-open' : ' holiday-blocked') : '') +
              (iso === selectedIso ? ' selected' : '');
            btn.textContent = String(Number(iso.slice(8, 10)));
            if (holiday) {
              btn.title = 'Feriado: ' + holiday.name + ' • ' + (holiday.isOpen ? 'Aberto para atendimento' : 'Bloqueado');
            }
            if (minIso && iso < minIso) {
              btn.disabled = true;
            }
            btn.addEventListener('click', function () {
              setDateIso(state.pickerTarget, iso, true);
              closePickerPopover();
            });
            el.calPopGrid.appendChild(btn);
          })(addDaysIso(gridStart, i));
        }

        if (state.holidaysByYear[year] === undefined) {
          ensureHolidaysLoadedForYears([year], false).then(function () {
            if (!el.ptbrCalPopover.classList.contains('hidden') && state.pickerTarget) {
              renderPickerPopover();
            }
          }).catch(function () {});
        }
      }

      function openPickerPopover(inputEl) {
        state.pickerTarget = inputEl;
        var currentIso = getDateIso(inputEl);
        state.pickerMonthIso = (currentIso || getLocalTodayIso()).slice(0, 7);
        renderPickerPopover();
        el.ptbrCalPopover.classList.remove('hidden');

        var rect = inputEl.getBoundingClientRect();
        var top = rect.bottom + 6;
        var left = rect.left;
        if (left + 290 > window.innerWidth) {
          left = Math.max(8, window.innerWidth - 294);
        }
        if (top + 310 > window.innerHeight) {
          top = Math.max(8, rect.top - 310);
        }
        el.ptbrCalPopover.style.top = top + 'px';
        el.ptbrCalPopover.style.left = left + 'px';
      }

      function closePickerPopover() {
        el.ptbrCalPopover.classList.add('hidden');
        state.pickerTarget = null;
      }

      function attachPtBrDateInput(inputEl, minIso) {
        if (!inputEl) return;
        if (minIso) inputEl.dataset.minIso = minIso;
        inputEl.addEventListener('input', function () {
          var d = String(inputEl.value || '').replace(/\\D/g, '').slice(0, 8);
          if (d.length <= 2) {
            inputEl.value = d;
          } else if (d.length <= 4) {
            inputEl.value = d.slice(0, 2) + '/' + d.slice(2);
          } else {
            inputEl.value = d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4);
          }
          var parsed = brToIso(inputEl.value);
          inputEl.dataset.iso = parsed;
          if (parsed && !el.ptbrCalPopover.classList.contains('hidden') && state.pickerTarget === inputEl) {
            state.pickerMonthIso = parsed.slice(0, 7);
            renderPickerPopover();
          }
          if (parsed || d.length === 0) {
            inputEl.dispatchEvent(new Event('change'));
          }
        });
        inputEl.addEventListener('keydown', function (ev) {
          if (ev.altKey && ev.key === 'ArrowDown') {
            ev.preventDefault();
            openPickerPopover(inputEl);
            return;
          }
          if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
          var allowed = ['Backspace', 'Delete', 'Tab', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
          if (allowed.indexOf(ev.key) !== -1) return;
          if (/^[0-9/]$/.test(ev.key)) return;
          ev.preventDefault();
        });
      }

      [el.ncDate, el.ovDate, el.filterFrom, el.filterTo, el.cfgUntil, el.pfBirth, el.recEvoDate, el.aiDate, el.rsDate, el.brStartDate, el.brEndDate, el.beDate].forEach(function (inp) {
        attachPtBrDateInput(inp);
      });

      if (el.calPopMonth) {
        el.calPopMonth.addEventListener('change', function (ev) {
          ev.stopPropagation();
          var curParts = (state.pickerMonthIso || getLocalTodayIso().slice(0, 7)).split('-');
          var yr = el.calPopYear ? el.calPopYear.value : curParts[0];
          state.pickerMonthIso = yr + '-' + String(Number(el.calPopMonth.value)).padStart(2, '0');
          renderPickerPopover();
        });
      }
      if (el.calPopYear) {
        el.calPopYear.addEventListener('change', function (ev) {
          ev.stopPropagation();
          var curParts = (state.pickerMonthIso || getLocalTodayIso().slice(0, 7)).split('-');
          var mo = el.calPopMonth ? String(Number(el.calPopMonth.value)).padStart(2, '0') : curParts[1];
          state.pickerMonthIso = el.calPopYear.value + '-' + mo;
          renderPickerPopover();
        });
      }

      document.querySelectorAll('[data-date-btn]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var targetId = btn.getAttribute('data-date-btn');
          var targetEl = document.getElementById(targetId);
          if (!targetEl) return;
          if (!el.ptbrCalPopover.classList.contains('hidden') && state.pickerTarget === targetEl) {
            closePickerPopover();
          } else {
            openPickerPopover(targetEl);
          }
        });
      });

      el.calPopPrev.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.pickerMonthIso = addMonthsIso(state.pickerMonthIso, -1);
        renderPickerPopover();
      });
      el.calPopNext.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.pickerMonthIso = addMonthsIso(state.pickerMonthIso, 1);
        renderPickerPopover();
      });
      el.calPopToday.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (state.pickerTarget) {
          setDateIso(state.pickerTarget, getLocalTodayIso(), true);
        }
        closePickerPopover();
      });
      el.calPopClear.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (state.pickerTarget) {
          setDateIso(state.pickerTarget, '', true);
        }
        closePickerPopover();
      });
      document.addEventListener('click', function (ev) {
        if (el.ptbrCalPopover.classList.contains('hidden')) return;
        if (el.ptbrCalPopover.contains(ev.target)) return;
        if (state.pickerTarget && (ev.target === state.pickerTarget || ev.target.closest('.date-field-wrap'))) return;
        closePickerPopover();
      });

      /* ---------- Alertas & API ---------- */
      function showAlert(msg, kind) {
        if (!msg) {
          el.globalAlert.textContent = '';
          el.globalAlert.className = 'alert';
          return;
        }
        el.globalAlert.textContent = msg;
        var cls = kind === 'ok' ? 'alert-ok' : (kind === 'warn' ? 'alert-warn' : 'alert-error');
        el.globalAlert.className = 'alert visible ' + cls;
      }

      function showBoxError(box, msg) {
        if (!msg) {
          box.textContent = '';
          box.classList.remove('visible');
          return;
        }
        box.textContent = msg;
        box.classList.add('visible');
      }

      var PANEL_CACHE_TTL_MS = 45000;
      var PANEL_CACHE_MAX_ENTRIES = 80;
      var SKELETON_DELAY_MS = 140;
      var SKELETON_MIN_SHOW_MS = 220;
      var panelMemoryCache = new Map();
      var panelInFlightGet = new Map();

      function triggerContentReveal(targetEl) {
        if (!targetEl || !targetEl.classList) return;
        targetEl.classList.remove('content-reveal');
        void targetEl.offsetWidth;
        targetEl.classList.add('content-reveal');
        if (targetEl._revealTimer) clearTimeout(targetEl._revealTimer);
        targetEl._revealTimer = setTimeout(function () {
          targetEl.classList.remove('content-reveal');
          targetEl._revealTimer = null;
        }, 300);
      }

      function stableJsonFingerprint(value) {
        var raw = JSON.stringify(value) || '';
        var h = 2166136261;
        for (var i = 0; i < raw.length; i += 1) {
          h ^= raw.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return raw.length + ':' + (h >>> 0).toString(36);
      }

      function clearPanelMemoryCache(prefix) {
        if (!prefix) {
          panelMemoryCache.clear();
          panelInFlightGet.clear();
          return;
        }
        panelMemoryCache.forEach(function (_v, key) {
          if (key.indexOf(prefix) === 0) panelMemoryCache.delete(key);
        });
        panelInFlightGet.forEach(function (_v, key) {
          if (key.indexOf(prefix) === 0) panelInFlightGet.delete(key);
        });
      }

      function getCachedEntry(key) {
        var entry = panelMemoryCache.get(key);
        if (!entry) return null;
        if (Date.now() - entry.updatedAt > PANEL_CACHE_TTL_MS) {
          panelMemoryCache.delete(key);
          return null;
        }
        return entry;
      }

      function setCachedEntry(key, data) {
        if (panelMemoryCache.has(key)) {
          panelMemoryCache.delete(key);
        } else if (panelMemoryCache.size >= PANEL_CACHE_MAX_ENTRIES) {
          var oldestKey = panelMemoryCache.keys().next().value;
          if (oldestKey !== undefined) panelMemoryCache.delete(oldestKey);
        }
        var entry = {
          data: data,
          hash: stableJsonFingerprint(data),
          updatedAt: Date.now()
        };
        panelMemoryCache.set(key, entry);
        return entry;
      }

      function fetchDedupedGet(url) {
        if (panelInFlightGet.has(url)) {
          return panelInFlightGet.get(url);
        }
        var reqPromise = apiFetch(url)
          .then(function (data) {
            setCachedEntry(url, data);
            return data;
          })
          .finally(function () {
            panelInFlightGet.delete(url);
          });
        panelInFlightGet.set(url, reqPromise);
        return reqPromise;
      }

      async function swrFetch(url, onRender, options) {
        var opts = options || {};
        var force = Boolean(opts.force);
        var isStale = typeof opts.isStale === 'function' ? opts.isStale : function () { return false; };
        var cached = !force ? getCachedEntry(url) : null;
        if (cached) {
          onRender(cached.data, true);
          fetchDedupedGet(url)
            .then(function (fresh) {
              if (isStale()) return;
              if (stableJsonFingerprint(fresh) !== cached.hash) {
                onRender(fresh, false);
                if (opts.revealEl) triggerContentReveal(opts.revealEl);
              }
            })
            .catch(function () {});
          return cached.data;
        }
        var skeletonTimer = null;
        var skeletonShownAt = 0;
        if (typeof opts.onLoading === 'function') {
          skeletonTimer = setTimeout(function () {
            skeletonTimer = null;
            if (isStale()) return;
            skeletonShownAt = Date.now();
            opts.onLoading();
          }, SKELETON_DELAY_MS);
        }
        try {
          var fresh = await fetchDedupedGet(url);
          if (skeletonTimer) {
            clearTimeout(skeletonTimer);
            skeletonTimer = null;
          }
          if (skeletonShownAt > 0 && !isStale()) {
            var elapsed = Date.now() - skeletonShownAt;
            var remaining = SKELETON_MIN_SHOW_MS - elapsed;
            if (remaining > 0) {
              await new Promise(function (resolve) { setTimeout(resolve, remaining); });
            }
          }
          if (!isStale()) {
            onRender(fresh, false);
            if (skeletonShownAt > 0 && opts.revealEl) {
              triggerContentReveal(opts.revealEl);
            }
          }
          return fresh;
        } finally {
          if (skeletonTimer) {
            clearTimeout(skeletonTimer);
            skeletonTimer = null;
          }
        }
      }

      async function swrFetchAll(urls, onRender, options) {
        var opts = options || {};
        var force = Boolean(opts.force);
        var isStale = typeof opts.isStale === 'function' ? opts.isStale : function () { return false; };
        var cachedEntries = force ? [] : urls.map(function (u) { return getCachedEntry(u); });
        var allCached = !force && cachedEntries.length === urls.length && cachedEntries.every(Boolean);
        if (allCached) {
          var cachedDatas = cachedEntries.map(function (e) { return e.data; });
          var combinedHash = cachedEntries.map(function (e) { return e.hash; }).join('|');
          onRender(cachedDatas, true);
          Promise.all(urls.map(function (u) { return fetchDedupedGet(u); }))
            .then(function (freshDatas) {
              if (isStale()) return;
              var freshHash = freshDatas.map(function (d) { return stableJsonFingerprint(d); }).join('|');
              if (freshHash !== combinedHash) {
                onRender(freshDatas, false);
                if (opts.revealEl) triggerContentReveal(opts.revealEl);
              }
            })
            .catch(function () {});
          return cachedDatas;
        }
        var skeletonTimer = null;
        var skeletonShownAt = 0;
        if (typeof opts.onLoading === 'function') {
          skeletonTimer = setTimeout(function () {
            skeletonTimer = null;
            if (isStale()) return;
            skeletonShownAt = Date.now();
            opts.onLoading();
          }, SKELETON_DELAY_MS);
        }
        try {
          var freshDatas = await Promise.all(urls.map(function (u) { return fetchDedupedGet(u); }));
          if (skeletonTimer) {
            clearTimeout(skeletonTimer);
            skeletonTimer = null;
          }
          if (skeletonShownAt > 0 && !isStale()) {
            var elapsed = Date.now() - skeletonShownAt;
            var remaining = SKELETON_MIN_SHOW_MS - elapsed;
            if (remaining > 0) {
              await new Promise(function (resolve) { setTimeout(resolve, remaining); });
            }
          }
          if (!isStale()) {
            onRender(freshDatas, false);
            if (skeletonShownAt > 0 && opts.revealEl) {
              triggerContentReveal(opts.revealEl);
            }
          }
          return freshDatas;
        } finally {
          if (skeletonTimer) {
            clearTimeout(skeletonTimer);
            skeletonTimer = null;
          }
        }
      }

      function renderLoadingSkeleton(container, count, variant) {
        if (!container) return;
        container.textContent = '';
        var stack = document.createElement('div');
        stack.className = 'skeleton-stack';
        stack.setAttribute('aria-busy', 'true');
        stack.setAttribute('aria-label', 'Carregando...');
        var total = count || 3;
        for (var i = 0; i < total; i += 1) {
          var line = document.createElement('div');
          line.className = 'skeleton-line' + (variant ? ' ' + variant : '');
          stack.appendChild(line);
        }
        container.appendChild(stack);
      }

      function renderTableLoadingSkeleton(tbody, colSpan, rows) {
        if (!tbody) return;
        tbody.textContent = '';
        var total = rows || 4;
        for (var i = 0; i < total; i += 1) {
          var tr = document.createElement('tr');
          tr.className = 'skeleton-table-row';
          var td = document.createElement('td');
          td.colSpan = colSpan || 5;
          var line = document.createElement('div');
          line.className = 'skeleton-line is-short';
          td.appendChild(line);
          tr.appendChild(td);
          tbody.appendChild(tr);
        }
      }

      function makeSkEl(className) {
        var node = document.createElement('div');
        node.className = className;
        return node;
      }

      function setMetricCardsLoading(els, isLoading) {
        (els || []).forEach(function (node) {
          if (!node) return;
          node.classList.toggle('is-metric-loading', Boolean(isLoading));
          if (isLoading) {
            node.setAttribute('aria-busy', 'true');
          } else {
            node.removeAttribute('aria-busy');
          }
        });
      }

      function renderCardListSkeleton(container, count) {
        if (!container) return;
        container.textContent = '';
        var stack = makeSkEl('skeleton-stack');
        stack.setAttribute('aria-busy', 'true');
        stack.setAttribute('aria-label', 'Carregando...');
        var total = count || 3;
        for (var i = 0; i < total; i += 1) {
          var card = makeSkEl('skeleton-card-row');
          var col = makeSkEl('skeleton-lines-col');
          col.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (i % 2 === 0 ? 'w-lg' : 'w-md')));
          col.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (i % 2 === 0 ? 'w-md' : 'w-sm')));
          card.appendChild(col);
          card.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          stack.appendChild(card);
        }
        container.appendChild(stack);
      }

      function renderPatientsTableSkeleton(rows) {
        var activeCols = getVisiblePatientCols();
        if (el.patientsThead && el.patientsThead.children.length === 0) {
          var headTr = document.createElement('tr');
          var thName = document.createElement('th');
          thName.textContent = 'Paciente';
          headTr.appendChild(thName);
          activeCols.forEach(function (c) {
            var th = document.createElement('th');
            th.textContent = c.label;
            headTr.appendChild(th);
          });
          el.patientsThead.appendChild(headTr);
        }
        if (!el.patientsTbody) return;
        el.patientsTbody.textContent = '';
        var total = rows || 5;
        for (var i = 0; i < total; i += 1) {
          var tr = document.createElement('tr');
          tr.className = 'skeleton-table-row';
          var tdPat = document.createElement('td');
          tdPat.className = 'pt-cell-main';
          var patCell = makeSkEl('skeleton-patient-cell');
          patCell.appendChild(makeSkEl('skeleton-avatar skeleton-shimmer'));
          var patLines = makeSkEl('skeleton-lines-col');
          patLines.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (i % 2 === 0 ? 'w-lg' : 'w-md')));
          patLines.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          patCell.appendChild(patLines);
          tdPat.appendChild(patCell);
          tr.appendChild(tdPat);

          activeCols.forEach(function (c) {
            var td = document.createElement('td');
            td.setAttribute('data-col-label', c.label);
            if (c.key === 'status') {
              td.className = 'pt-cell-status';
              td.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
            } else {
              td.className = 'pt-cell-field';
              if (c.key === 'plan') {
                td.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
              } else if (c.key === 'age' || c.key === 'sessions') {
                td.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
              } else if (c.key === 'email' || c.key === 'tags') {
                td.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-md'));
              } else {
                td.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
              }
            }
            tr.appendChild(td);
          });
          el.patientsTbody.appendChild(tr);
        }
      }

      function renderFinanceTableSkeleton(rows) {
        if (!el.finTbody) return;
        el.finTbody.textContent = '';
        var total = rows || 5;
        for (var i = 0; i < total; i += 1) {
          var tr = document.createElement('tr');
          tr.className = 'skeleton-table-row';

          var td1 = document.createElement('td');
          td1.className = 'fin-cell-patient';
          var col1 = makeSkEl('skeleton-lines-col');
          col1.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-md'));
          col1.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          td1.appendChild(col1);
          tr.appendChild(td1);

          var td2 = document.createElement('td');
          td2.className = 'fin-cell-date';
          td2.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-md'));
          tr.appendChild(td2);

          var td3 = document.createElement('td');
          td3.className = 'fin-cell-value';
          td3.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          tr.appendChild(td3);

          var td4 = document.createElement('td');
          td4.className = 'fin-cell-status';
          td4.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          tr.appendChild(td4);

          var td5 = document.createElement('td');
          td5.className = 'fin-cell-actions';
          td5.appendChild(makeSkEl('skeleton-pill skeleton-shimmer is-wide'));
          tr.appendChild(td5);

          el.finTbody.appendChild(tr);
        }
      }

      function renderAgendaSkeleton(container, view) {
        if (!container) return;
        container.textContent = '';
        container.setAttribute('aria-busy', 'true');
        if (view === 'year') {
          for (var y = 0; y < 12; y += 1) {
            var yCard = makeSkEl('skeleton-year-card');
            yCard.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
            yCard.appendChild(makeSkEl('skeleton-line is-tall'));
            container.appendChild(yCard);
          }
          return;
        }
        if (view === 'month') {
          for (var m = 0; m < 35; m += 1) {
            var mCell = makeSkEl('skeleton-month-cell');
            mCell.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
            if (m % 3 === 0 || m % 5 === 0) {
              mCell.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
            }
            container.appendChild(mCell);
          }
          return;
        }
        if (view === 'week' || view === 'day') {
          var tl = makeSkEl('skeleton-timeline' + (view === 'day' ? ' is-day' : ' week-timeline-desktop'));
          var head = makeSkEl('skeleton-timeline-head');
          var cols = view === 'day' ? 2 : 8;
          for (var c = 0; c < cols; c += 1) {
            head.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (c === 0 ? 'w-xs' : 'w-sm')));
          }
          tl.appendChild(head);
          for (var r = 0; r < 8; r += 1) {
            var row = makeSkEl('skeleton-timeline-row');
            row.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
            row.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (r % 2 === 0 ? 'w-lg' : 'w-md')));
            tl.appendChild(row);
          }
          container.appendChild(tl);
          if (view === 'week') {
            var mWrap = makeSkEl('skeleton-week-mobile');
            for (var mw = 0; mw < 4; mw += 1) {
              var mCard = makeSkEl('skeleton-card-row');
              var mCol = makeSkEl('skeleton-lines-col');
              mCol.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
              mCol.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-lg'));
              mCard.appendChild(mCol);
              mCard.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
              mWrap.appendChild(mCard);
            }
            container.appendChild(mWrap);
          }
          return;
        }
        for (var l = 0; l < 5; l += 1) {
          var lRow = makeSkEl('skeleton-list-row');
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-lg'));
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
          lRow.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          lRow.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          container.appendChild(lRow);
        }
      }

      async function apiFetch(url, options) {
        var method = String((options && options.method) || 'GET').toUpperCase();
        var res = await fetch(url, options);
        var data = await res.json().catch(function () { return {}; });
        if (res.status === 401) {
          clearPanelMemoryCache();
          showLogin();
          throw new Error('Sessão expirada.');
        }
        if (!res.ok) {
          var apiErr = new Error(data.error || 'Erro ao comunicar com o servidor.');
          apiErr.status = res.status;
          apiErr.details = data.details || null;
          throw apiErr;
        }
        if (method !== 'GET' && method !== 'HEAD') {
          clearPanelMemoryCache();
        }
        return data;
      }

      function syncAgendaMobileMoreBadge() {
        if (!el.agendaMobileMoreBadge) return;
        var reqCount = Number((el.agendaRequestsBadge && el.agendaRequestsBadge.textContent) || 0);
        var filterCount = Number((el.agendaFiltersBadge && el.agendaFiltersBadge.textContent) || 0);
        var typeExtra = state.agendaTypeFilter && state.agendaTypeFilter !== 'all' ? 1 : 0;
        var total = reqCount + filterCount + typeExtra;
        el.agendaMobileMoreBadge.textContent = String(total);
        el.agendaMobileMoreBadge.classList.toggle('hidden', total <= 0);
      }

      function updatePendingBadges(count) {
        var n = Number(count || 0);
        el.navRequestsBadge.textContent = String(n);
        el.navRequestsBadge.classList.toggle('hidden', n <= 0);
        el.agendaRequestsBadge.textContent = String(n);
        el.agendaRequestsBadge.classList.toggle('hidden', n <= 0);
        syncAgendaMobileMoreBadge();
        el.ovwPendingCard.classList.toggle('metric-card-alert', n > 0);
        el.ovwPendingActionBtn.classList.toggle('hidden', n <= 0);
        if (n > 0) {
          el.ovwPendingSub.textContent = n === 1 ? '1 pedido aguardando resposta' : n + ' pedidos aguardando resposta';
        } else {
          el.ovwPendingSub.textContent = 'Tudo em dia';
        }
      }

      function showLogin() {
        stopNowTimeLineInterval();
        el.appView.classList.add('hidden');
        el.loginView.classList.remove('hidden');
        document.title = 'Entrar · VernaPsi';
        var params = new URLSearchParams(window.location.search);
        var nextParam = params.get('next');
        if (el.googleLoginBtn) {
          if (nextParam && nextParam.indexOf('/painel') === 0) {
            el.googleLoginBtn.setAttribute('href', '/auth/google?next=' + encodeURIComponent(nextParam));
          } else {
            el.googleLoginBtn.setAttribute('href', '/auth/google');
          }
        }
        var err = params.get('error');
        var errMap = {
          access_denied: 'Autorização Google cancelada.',
          auth_failed: 'Não foi possível concluir o login com Google. Tente novamente.',
          oauth_not_configured: 'Integração com o Google ainda não configurada no servidor.'
        };
        if (err && errMap[err]) {
          el.loginError.textContent = errMap[err];
          el.loginError.classList.add('visible');
        }
      }

      function toggleMobileSidebar(open) {
        el.sidebar.classList.toggle('open', open);
        el.sidebarBackdrop.classList.toggle('open', open);
      }

      function renderProfileHeader() {
        var p = state.profile;
        el.topName.textContent = p.name;
        el.topSub.textContent = (p.email || '') + (p.crp ? ' • CRP ' + p.crp : '');
        if (p.avatarUrl) {
          el.topAvatar.src = p.avatarUrl;
          el.topAvatar.classList.remove('hidden', 'avatar-brand-icon');
          el.topAvatar.onerror = function () {
            el.topAvatar.onerror = null;
            el.topAvatar.src = '/vernapsiicon.png?v=2';
            el.topAvatar.classList.remove('hidden');
            el.topAvatar.classList.add('avatar-brand-icon');
          };
        } else {
          el.topAvatar.src = '/vernapsiicon.png?v=2';
          el.topAvatar.classList.remove('hidden');
          el.topAvatar.classList.add('avatar-brand-icon');
        }

        if (p.googleCalendarConnected) {
          el.gcalBadge.textContent = 'Google Calendar: Conectado';
          el.gcalBadge.className = 'badge topbar-secondary';
          if (el.mobileGcalBadge) {
            el.mobileGcalBadge.textContent = 'Google Calendar: Conectado';
            el.mobileGcalBadge.className = 'badge';
          }
        } else {
          el.gcalBadge.textContent = 'Google Calendar: Desconectado';
          el.gcalBadge.className = 'badge badge-warn topbar-secondary';
          if (el.mobileGcalBadge) {
            el.mobileGcalBadge.textContent = 'Google Calendar: Desconectado';
            el.mobileGcalBadge.className = 'badge badge-warn';
          }
        }

        var fullPublicUrl = window.location.origin + p.publicBookingPath;
        el.publicLink.href = fullPublicUrl;
        el.publicLink.textContent = fullPublicUrl;

        el.cfgName.value = p.name || '';
        el.cfgCrp.value = p.crp || '';
        el.cfgPhone.value = formatBrPhone(extractBrPhoneDigits(p.phone || ''));
        el.cfgSlug.value = p.slug || '';
        el.cfgSlug.classList.remove('is-invalid');
        if (el.cfgSlugError) {
          el.cfgSlugError.textContent = '';
          el.cfgSlugError.classList.add('hidden');
        }
        el.cfgDuration.value = String(p.sessionDurationMinutes);
        el.cfgBuffer.value = String(p.bufferMinutes !== null && p.bufferMinutes !== undefined ? p.bufferMinutes : 0);
        el.cfgAdvance.value = String(p.minAdvanceHours);
        el.cfgWindow.value = String(p.bookingWindowDays);
        setDateIso(el.cfgUntil, p.bookingOpenUntil || '', false);
        if (el.cfgTimeFormat) {
          el.cfgTimeFormat.value = p.timeFormat === '12h' ? '12h' : '24h';
        }
        updateTimeInputPlaceholders();
        el.cfgAddress.value = p.clinicAddress || '';
        el.cfgRequireApproval.checked = p.requireBookingApproval !== false;
        el.cfgOpen.checked = Boolean(p.isBookingOpen);
        el.cfgOffersOnline.checked = p.offersOnline !== false;
        el.cfgOffersInperson.checked = p.offersInPerson !== false;
        el.cfgMeet.checked = Boolean(p.autoCreateGoogleMeet);
        el.cfgInvitePatient.checked = Boolean(p.invitePatientToGoogleEvent);
        el.cfgDefaultPrice.value = formatCentsToInput(p.defaultSessionPriceCents);
        el.cfgPixKeyType.value = p.pixKeyType || '';
        el.cfgPixKey.value = p.pixKey || '';
        el.cfgPixName.value = p.pixRecipientName || '';
        el.cfgPixCity.value = p.pixRecipientCity || '';
        if (el.cfgChargeNoShow) {
          el.cfgChargeNoShow.checked = Boolean(p.chargeNoShowByDefault);
        }

        var rem = p.googleCalendarReminders || { useDefault: true, overrides: [] };
        state.remUseDefault = rem.useDefault !== false;
        state.remOverrides = cloneList(rem.overrides || []);
        el.cfgRemDefault.checked = state.remUseDefault;
        el.cfgRemCustom.checked = !state.remUseDefault;
        renderRemindersEditor();

        var isConnected = Boolean(p.googleCalendarConnected);
        el.cfgGcalStatusBadge.textContent = isConnected ? 'Conectado' : 'Desconectado';
        el.cfgGcalStatusBadge.className = isConnected ? 'badge' : 'badge badge-warn';
        el.cfgGcalConnectBtn.textContent = isConnected ? 'Reconectar' : 'Conectar conta Google';
        el.cfgGcalRefreshBtn.classList.toggle('hidden', !isConnected);
        el.cfgGcalSection.classList.toggle('hidden', !isConnected);
        el.cfgGcalDisconnectedNote.classList.toggle('hidden', isConnected);
        updateSettingsLinkPreview();
        renderGoogleCalendarOptions(p.googleCalendarId || 'primary', state.googleCalendars);
      }

      function switchSettingsPane(pane) {
        var validPane = ['profile', 'link', 'schedule', 'gcal', 'finance', 'evo-templates', 'documents'].includes(pane) ? pane : 'profile';
        state.settingsPane = validPane;
        ['profile', 'link', 'schedule', 'gcal', 'finance', 'evo-templates', 'documents'].forEach(function (name) {
          var paneEl = document.getElementById('cfg-pane-' + name);
          var navEl = document.getElementById('cfg-nav-' + name);
          if (paneEl) paneEl.classList.toggle('hidden', name !== validPane);
          if (navEl) navEl.classList.toggle('active', name === validPane);
        });
        el.settingsFooter.classList.toggle('hidden', validPane === 'documents' || validPane === 'evo-templates');
      }

      function getCurrentSettingsPublicUrl() {
        var rawSlug = normalizeSlugClient(el.cfgSlug.value) || (state.profile && state.profile.slug) || '';
        return window.location.origin + (rawSlug ? '/agendar/' + rawSlug : (state.profile ? state.profile.publicBookingPath : ''));
      }

      function updateTimeInputPlaceholders() {
        var fmt = getTimeFormat();
        var ph = fmt === '12h' ? 'hh:mm' : 'HH:MM';
        [el.ncStart, el.ncEnd, el.ovStart, el.ovEnd, el.aiStart, el.aiEnd, el.rsStart, el.rsEnd, el.beStart, el.beEnd].forEach(function (inp) {
          if (!inp) return;
          inp.placeholder = ph;
          if (inp._ampmEl) {
            inp._ampmEl.classList.toggle('hidden', fmt !== '12h');
          }
        });
      }

      function refreshTimeFormatDisplays() {
        updateTimeInputPlaceholders();
        [el.ncStart, el.ncEnd, el.ovStart, el.ovEnd, el.aiStart, el.aiEnd, el.rsStart, el.rsEnd, el.beStart, el.beEnd].forEach(function (inp) {
          if (!inp) return;
          var stored = inp.dataset.time24 || '';
          if (stored) {
            setTimeInputValue(inp, stored);
          } else {
            inp.value = '';
            inp.classList.remove('is-invalid');
          }
        });
        renderAvailabilityEditor();
        updateNewConsultationSummary();
        if (state.activeTab === 'overview') {
          loadOverview().catch(function () {});
        } else if (state.activeTab === 'agenda') {
          loadAgenda().catch(function () {});
        } else if (state.activeTab === 'requests') {
          loadBookingRequests().catch(function () {});
        } else if (state.activeTab === 'finance') {
          loadFinance().catch(function () {});
        }
      }

      function updateSettingsLinkPreview() {
        var url = getCurrentSettingsPublicUrl();
        el.cfgPublicUrlPreview.textContent = url;
        el.cfgOpenLinkBtn.href = url || '#';
      }

      var REMINDER_MINUTE_OPTIONS = [
        { value: 10, label: '10 minutos antes' },
        { value: 15, label: '15 minutos antes' },
        { value: 30, label: '30 minutos antes' },
        { value: 60, label: '1 hora antes' },
        { value: 120, label: '2 horas antes' },
        { value: 1440, label: '1 dia antes' }
      ];

      function renderGoogleCalendarOptions(selectedId, calendars) {
        var targetId = selectedId || 'primary';
        el.cfgGcalId.textContent = '';

        var list = Array.isArray(calendars) ? calendars : [];
        var hasMatch = false;
        list.forEach(function (cal) {
          var opt = document.createElement('option');
          opt.value = cal.id;
          opt.textContent = cal.summary + (cal.primary ? ' (Principal)' : '');
          if (cal.id === targetId || (targetId === 'primary' && cal.primary)) {
            opt.selected = true;
            hasMatch = true;
          }
          el.cfgGcalId.appendChild(opt);
        });

        if (!hasMatch) {
          var fallbackOpt = document.createElement('option');
          fallbackOpt.value = targetId;
          fallbackOpt.textContent =
            targetId === 'primary'
              ? 'Agenda principal'
              : targetId + ' (Selecionado)';
          fallbackOpt.selected = true;
          el.cfgGcalId.insertBefore(fallbackOpt, el.cfgGcalId.firstChild);
        }
      }

      async function loadGoogleCalendarsSettings(forceRefresh) {
        showBoxError(el.cfgGcalWarning, '');
        if (!state.profile || !state.profile.googleCalendarConnected) {
          return;
        }
        el.cfgGcalRefreshBtn.disabled = true;
        try {
          var data = await swrFetch(
            '/api/panel/google-calendars',
            function (payload) {
              if (el.cfgGcalId) el.cfgGcalId.classList.remove('is-select-loading');
              state.googleCalendars = (payload && payload.calendars) || [];
              renderGoogleCalendarOptions(
                (payload && payload.selectedCalendarId) || (state.profile && state.profile.googleCalendarId) || 'primary',
                state.googleCalendars
              );
              if (payload && payload.warning) {
                showBoxError(el.cfgGcalWarning, payload.warning);
              }
            },
            {
              force: Boolean(forceRefresh),
              onLoading: function () {
                if (el.cfgGcalId) el.cfgGcalId.classList.add('is-select-loading');
              }
            }
          );
          return data;
        } catch (err) {
          showBoxError(
            el.cfgGcalWarning,
            err && err.message ? err.message : 'Não foi possível carregar os calendários do Google agora.'
          );
          renderGoogleCalendarOptions(
            (state.profile && state.profile.googleCalendarId) || 'primary',
            state.googleCalendars
          );
        } finally {
          if (el.cfgGcalId) el.cfgGcalId.classList.remove('is-select-loading');
          el.cfgGcalRefreshBtn.disabled = false;
        }
      }

      function renderRemindersEditor() {
        el.cfgRemCustomBox.classList.toggle('hidden', state.remUseDefault);
        el.cfgRemList.textContent = '';
        el.cfgRemAddBtn.disabled = state.remOverrides.length >= 5;

        if (state.remUseDefault) {
          return;
        }

        if (state.remOverrides.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'item-meta';
          empty.textContent = 'Nenhum lembrete configurado. Os eventos serão criados sem lembrete.';
          el.cfgRemList.appendChild(empty);
          return;
        }

        state.remOverrides.forEach(function (ov, index) {
          var row = document.createElement('div');
          row.className = 'shift-row';
          row.style.marginTop = '0';

          var methodSelect = document.createElement('select');
          methodSelect.style.width = '185px';
          [
            { value: 'popup', label: 'Notificação' },
            { value: 'email', label: 'E-mail' }
          ].forEach(function (m) {
            var opt = document.createElement('option');
            opt.value = m.value;
            opt.textContent = m.label;
            if (ov.method === m.value) opt.selected = true;
            methodSelect.appendChild(opt);
          });
          methodSelect.addEventListener('change', function () {
            ov.method = methodSelect.value;
          });

          var minSelect = document.createElement('select');
          minSelect.style.width = '175px';
          var hasPreset = REMINDER_MINUTE_OPTIONS.some(function (o) { return o.value === Number(ov.minutes); });
          var optionsList = hasPreset
            ? REMINDER_MINUTE_OPTIONS
            : REMINDER_MINUTE_OPTIONS.concat([{ value: Number(ov.minutes), label: String(ov.minutes) + ' min antes' }]);
          optionsList.forEach(function (o) {
            var opt = document.createElement('option');
            opt.value = String(o.value);
            opt.textContent = o.label;
            if (Number(ov.minutes) === o.value) opt.selected = true;
            minSelect.appendChild(opt);
          });
          minSelect.addEventListener('change', function () {
            ov.minutes = Number(minSelect.value);
          });

          var rmBtn = document.createElement('button');
          rmBtn.type = 'button';
          rmBtn.className = 'btn btn-danger btn-sm';
          rmBtn.textContent = 'Remover';
          rmBtn.addEventListener('click', function () {
            state.remOverrides.splice(index, 1);
            renderRemindersEditor();
          });

          row.appendChild(methodSelect);
          row.appendChild(minSelect);
          row.appendChild(rmBtn);
          el.cfgRemList.appendChild(row);
        });
      }

      /* ---------- Modal de Confirmação Estilizado ---------- */
      function closeConfirmModal() {
        if (state.confirmSubmitting) return;
        el.confirmActionModal.classList.add('hidden');
        state.confirmHandler = null;
        showBoxError(el.cmError, '');
        el.cmReason.value = '';
      }

      function openConfirmModal(opts) {
        showBoxError(el.cmError, '');
        el.cmTitle.textContent = opts.title;
        el.cmSummary.textContent =
          (opts.patientName || 'Paciente') +
          ' • ' + (opts.dateTimeLabel || '') +
          (opts.modality ? ' (' + (opts.modality === 'IN_PERSON' ? 'Presencial' : 'Online') + ')' : '');
        el.cmDesc.textContent = opts.description || '';
        el.cmReason.value = '';
        el.cmReasonWrap.classList.toggle('hidden', !opts.showReason);

        el.cmConfirmBtn.textContent = opts.confirmText || 'Confirmar';
        el.cmConfirmBtn.className = 'btn ' + (opts.confirmBtnClass || 'btn-primary');
        el.cmConfirmBtn.disabled = false;
        el.cmCancelBtn.disabled = false;
        state.confirmHandler = opts.onConfirm;
        el.confirmActionModal.classList.remove('hidden');
      }

      el.cmClose.addEventListener('click', closeConfirmModal);
      el.cmCancelBtn.addEventListener('click', closeConfirmModal);
      el.confirmActionModal.addEventListener('click', function (ev) {
        if (ev.target === el.confirmActionModal) closeConfirmModal();
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && !el.confirmActionModal.classList.contains('hidden')) {
          closeConfirmModal();
        }
      });

      el.cmConfirmBtn.addEventListener('click', async function () {
        if (!state.confirmHandler || state.confirmSubmitting) return;
        showBoxError(el.cmError, '');
        state.confirmSubmitting = true;
        var prevLabel = el.cmConfirmBtn.textContent;
        el.cmConfirmBtn.disabled = true;
        el.cmCancelBtn.disabled = true;
        el.cmConfirmBtn.textContent = 'Processando...';
        try {
          await state.confirmHandler(el.cmReason.value.trim() || null);
          state.confirmSubmitting = false;
          el.confirmActionModal.classList.add('hidden');
          state.confirmHandler = null;
        } catch (err) {
          state.confirmSubmitting = false;
          showBoxError(el.cmError, err && err.message ? err.message : 'Erro ao processar ação.');
        } finally {
          el.cmConfirmBtn.disabled = false;
          el.cmCancelBtn.disabled = false;
          el.cmConfirmBtn.textContent = prevLabel;
        }
      });

      function requestStatusChange(appt, nextStatus, onRefresh) {
        if (nextStatus === 'CONFIRMED' && appt.status === 'PENDING') {
          openConfirmModal({
            title: 'Aprovar pedido de agendamento?',
            patientName: appt.patient.name,
            dateTimeLabel: appt.dateTimeLabel,
            modality: appt.modality,
            description: 'Ao aprovar, a consulta será confirmada e sincronizada com o Google Calendar, gerando Google Meet se aplicável.',
            confirmText: 'Aprovar consulta',
            confirmBtnClass: 'btn-primary',
            showReason: false,
            onConfirm: async function () {
              var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/approve', {
                method: 'POST'
              });
              showAlert('Pedido aprovado e consulta confirmada.', 'ok');
              if (onRefresh) await onRefresh(res, 'approve');
            }
          });
          return;
        }

        if (nextStatus === 'COMPLETED') {
          openConfirmModal({
            title: 'Marcar sessão como realizada?',
            patientName: appt.patient.name,
            dateTimeLabel: appt.dateTimeLabel,
            modality: appt.modality,
            description: 'Deseja marcar esta sessão como realizada?',
            confirmText: 'Confirmar realização',
            confirmBtnClass: 'btn-primary',
            showReason: false,
            onConfirm: async function () {
              var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'COMPLETED' })
              });
              if (res && res.packageCredit && res.packageCredit.lowBalanceWarning) {
                showAlert('Sessão realizada! Atenção: ' + res.packageCredit.lowBalanceWarning, 'warn');
              } else if (res && res.packageCredit) {
                showAlert('Sessão realizada • crédito do pacote descontado (' + res.packageCredit.usedSessions + '/' + res.packageCredit.totalSessions + ').', 'ok');
              } else {
                showAlert('Sessão marcada como realizada.', 'ok');
              }
              if (onRefresh) await onRefresh();
            }
          });
          return;
        }

        if (nextStatus === 'NO_SHOW') {
          openConfirmModal({
            title: 'Registrar falta do paciente?',
            patientName: appt.patient.name,
            dateTimeLabel: appt.dateTimeLabel,
            modality: appt.modality,
            description: 'A sessão será registrada como falta do paciente.',
            confirmText: 'Registrar falta',
            confirmBtnClass: 'btn-warn-solid',
            showReason: false,
            onConfirm: async function () {
              var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'NO_SHOW' })
              });
              if (res && res.noShowCharged === false) {
                showAlert('Falta registrada e isenta conforme política do consultório.', 'ok');
              } else {
                showAlert('Falta registrada com sucesso.', 'ok');
              }
              if (onRefresh) await onRefresh();
            }
          });
          return;
        }

        if (nextStatus === 'CANCELLED') {
          openConfirmModal({
            title: 'Cancelar consulta?',
            patientName: appt.patient.name,
            dateTimeLabel: appt.dateTimeLabel,
            modality: appt.modality,
            description: 'Ao cancelar, o horário volta a ficar livre na agenda pública e o evento será removido do Google Calendar.',
            confirmText: 'Sim, cancelar consulta',
            confirmBtnClass: 'btn-danger-solid',
            showReason: false,
            onConfirm: async function () {
              var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'CANCELLED' })
              });
              showAlert('Consulta cancelada e horário liberado.', 'ok');
              if (res && Array.isArray(res.waitingListSuggestions) && res.waitingListSuggestions.length > 0) {
                showWaitingListSuggestions(res.waitingListSuggestions, {
                  dateIso: appt.dateIso,
                  time: appt.time,
                  modality: appt.modality
                });
              }
              if (onRefresh) await onRefresh();
            }
          });
          return;
        }

        openConfirmModal({
          title: 'Reativar consulta como confirmada?',
          patientName: appt.patient.name,
          dateTimeLabel: appt.dateTimeLabel,
          modality: appt.modality,
          description: 'O horário voltará a constar como Confirmada na sua agenda.',
          confirmText: 'Confirmar consulta',
          confirmBtnClass: 'btn-primary',
          showReason: false,
          onConfirm: async function () {
            await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: 'CONFIRMED' })
            });
            showAlert('Consulta confirmada.', 'ok');
            if (onRefresh) await onRefresh();
          }
        });
      }

      function requestRejectBooking(appt, onRefresh) {
        openConfirmModal({
          title: 'Recusar pedido de agendamento?',
          patientName: appt.patient.name,
          dateTimeLabel: appt.dateTimeLabel,
          modality: appt.modality,
          description: 'Ao recusar, o pedido será cancelado e o horário voltará a ficar livre imediatamente no agendamento público.',
          confirmText: 'Recusar pedido',
          confirmBtnClass: 'btn-danger-solid',
          showReason: true,
          onConfirm: async function (reason) {
            var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/reject', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reason: reason })
            });
            showAlert('Pedido recusado e horário liberado.', 'ok');
            if (res && Array.isArray(res.waitingListSuggestions) && res.waitingListSuggestions.length > 0) {
              showWaitingListSuggestions(res.waitingListSuggestions, {
                dateIso: appt.dateIso,
                time: appt.time,
                modality: appt.modality
              });
            }
            if (onRefresh) await onRefresh(res, 'reject');
          }
        });
      }

      var AGENDA_CATEGORY_LABELS = {
        PERSONAL: 'Pessoal',
        ADMIN: 'Administrativo',
        REMINDER: 'Lembrete'
      };

      function createCheckSvg(size) {
        var ns = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('width', String(size || 10));
        svg.setAttribute('height', String(size || 10));
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2.5');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        var poly = document.createElementNS(ns, 'polyline');
        poly.setAttribute('points', '20 6 9 17 4 12');
        svg.appendChild(poly);
        return svg;
      }

      function createEvoPendingBadge() {
        var badge = document.createElement('span');
        badge.className = 'evo-pending-badge';
        badge.textContent = 'Sem evolução';
        badge.title = 'Sessão realizada ainda sem evolução clínica registrada';
        return badge;
      }

      function buildWhatsAppReminderUrl(appt) {
        var rawPhone = appt && appt.patient ? (appt.patient.phone || '') : '';
        var digits = String(rawPhone).replace(/\\D/g, '');
        if (!digits) return null;
        var fullDigits = digits.length <= 11 && !digits.startsWith('55') ? '55' + digits : digits;
        var patientName = (appt.patient && appt.patient.name) ? appt.patient.name.trim() : 'Paciente';
        var dateLabel = formatFullDatePtFromIso(appt.dateIso);
        var timeLabel = formatTimeDisplay(appt.time);
        var msg = 'Olá, ' + patientName + '! Passando para lembrar da nossa sessão agendada para ' + dateLabel + ' às ' + timeLabel + '.';
        if (appt.modality === 'ONLINE' && appt.meetingUrl) {
          msg += ' Link do atendimento no Google Meet: ' + appt.meetingUrl;
        } else if (appt.modality === 'IN_PERSON' && appt.clinicAddress) {
          msg += ' Endereço do consultório: ' + appt.clinicAddress + '.';
        }
        return 'https://wa.me/' + fullDigits + '?text=' + encodeURIComponent(msg);
      }

      function updateAgendaFilterBadge() {
        var count = 0;
        var f = state.agendaFilters || {};
        if (f.patientId) count += 1;
        if (f.modality) count += 1;
        if (f.pendingPayment) count += 1;
        if (f.missingEvolution) count += 1;
        if (el.agendaFiltersBadge) {
          el.agendaFiltersBadge.textContent = String(count);
          el.agendaFiltersBadge.classList.toggle('hidden', count === 0);
        }
        if (el.agendaTypeAll) el.agendaTypeAll.classList.toggle('active', state.agendaTypeFilter === 'all');
        if (el.agendaTypeSessions) el.agendaTypeSessions.classList.toggle('active', state.agendaTypeFilter === 'sessions');
        if (el.agendaTypeTasks) el.agendaTypeTasks.classList.toggle('active', state.agendaTypeFilter === 'tasks');
        syncAgendaMobileMoreBadge();
      }

      function filterAgendaAppointments(appts) {
        if (state.agendaTypeFilter === 'tasks') return [];
        var f = state.agendaFilters || {};
        return (appts || []).filter(function (a) {
          if (f.patientId && (!a.patient || a.patient.id !== f.patientId)) return false;
          if (f.modality && a.modality !== f.modality) return false;
          if (f.pendingPayment && (a.status === 'CANCELLED' || (a.paymentStatus || 'PENDING') !== 'PENDING')) return false;
          if (f.missingEvolution && !(a.status === 'COMPLETED' && a.hasEvolution === false)) return false;
          return true;
        });
      }

      function filterAgendaItems(items) {
        if (state.agendaTypeFilter === 'sessions') return [];
        var f = state.agendaFilters || {};
        if (f.modality || f.pendingPayment || f.missingEvolution) return [];
        return (items || []).filter(function (item) {
          if (f.patientId && item.patientId !== f.patientId) return false;
          return true;
        });
      }

      function populateAgendaPatientSelects(selectedFilterId, selectedTaskId) {
        var pts = state.patients || [];
        if (el.afPatient) {
          var prevFilter = selectedFilterId !== undefined ? selectedFilterId : el.afPatient.value;
          el.afPatient.textContent = '';
          var optAll = document.createElement('option');
          optAll.value = '';
          optAll.textContent = 'Todos os pacientes';
          el.afPatient.appendChild(optAll);
          pts.forEach(function (p) {
            var opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name || 'Paciente';
            el.afPatient.appendChild(opt);
          });
          el.afPatient.value = prevFilter || '';
        }
        if (el.aiPatient) {
          var prevTask = selectedTaskId !== undefined ? selectedTaskId : el.aiPatient.value;
          el.aiPatient.textContent = '';
          var optNone = document.createElement('option');
          optNone.value = '';
          optNone.textContent = 'Nenhum paciente vinculado';
          el.aiPatient.appendChild(optNone);
          pts.forEach(function (p) {
            var opt2 = document.createElement('option');
            opt2.value = p.id;
            opt2.textContent = p.name || 'Paciente';
            el.aiPatient.appendChild(opt2);
          });
          el.aiPatient.value = prevTask || '';
        }
      }

      function hideAgendaConflictsBanner() {
        state.lastAgendaConflicts = [];
        if (!el.agendaConflictsBanner) return;
        el.agendaConflictsBanner.textContent = '';
        el.agendaConflictsBanner.classList.add('hidden');
      }

      function showAgendaConflictsBanner(conflicts, contextLabel) {
        if (!el.agendaConflictsBanner || !Array.isArray(conflicts) || conflicts.length === 0) {
          hideAgendaConflictsBanner();
          return;
        }
        state.lastAgendaConflicts = conflicts;
        el.agendaConflictsBanner.textContent = '';

        var head = document.createElement('div');
        head.className = 'conflicts-head';
        var title = document.createElement('span');
        title.textContent = (contextLabel || 'Série recorrente') + ': ' + conflicts.length + (conflicts.length === 1 ? ' data não pôde ser aplicada por conflito ou feriado' : ' datas não puderam ser aplicadas por conflito ou feriado');
        head.appendChild(title);

        var dismissBtn = document.createElement('button');
        dismissBtn.type = 'button';
        dismissBtn.className = 'btn btn-secondary btn-sm';
        dismissBtn.textContent = 'Dispensar';
        dismissBtn.addEventListener('click', hideAgendaConflictsBanner);
        head.appendChild(dismissBtn);
        el.agendaConflictsBanner.appendChild(head);

        var ul = document.createElement('ul');
        ul.className = 'conflicts-list';
        conflicts.forEach(function (c) {
          var li = document.createElement('li');
          var dateTxt = c.date ? formatDateBr(c.date) : 'Data';
          li.textContent = dateTxt + ' — ' + (c.reason || c.holidayName || 'Horário indisponível');
          ul.appendChild(li);
        });
        el.agendaConflictsBanner.appendChild(ul);
        el.agendaConflictsBanner.classList.remove('hidden');
      }

      function createTaskQuickCheckButton(item, onUpdated) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'task-quick-check' + (item.completed ? ' is-checked' : '');
        btn.setAttribute('aria-pressed', item.completed ? 'true' : 'false');
        btn.setAttribute('aria-label', item.completed ? 'Desmarcar conclusão' : 'Concluir tarefa');
        btn.title = item.completed ? 'Concluída (clique para reabrir)' : 'Marcar como concluída';
        if (item.completed) {
          btn.appendChild(createCheckSvg(10));
        }
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          toggleAgendaItemComplete(item, onUpdated).catch(function (err) {
            showAlert(err.message || 'Não foi possível atualizar a tarefa.', 'error');
          });
        });
        return btn;
      }

      async function toggleAgendaItemComplete(item, onUpdated) {
        await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(item.id) + '/toggle', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ completed: !item.completed })
        });
        if (typeof onUpdated === 'function') {
          await onUpdated();
        } else {
          await loadAgenda();
        }
      }

      async function refreshAgendaCounters(forceRefresh) {
        swrFetch(
          '/api/panel/waiting-list',
          function (wlData) {
            var count = (wlData && Array.isArray(wlData.patients)) ? wlData.patients.length : 0;
            state.waitingListCount = count;
            if (el.agendaWaitlistBadge) {
              el.agendaWaitlistBadge.textContent = String(count);
            }
          },
          { force: Boolean(forceRefresh) }
        ).catch(function () {});

        if (!state.patients || state.patients.length === 0 || forceRefresh) {
          swrFetch(
            '/api/panel/patients',
            function (d) {
              state.patients = (d && d.patients) || [];
              populateAgendaPatientSelects();
            },
            { force: Boolean(forceRefresh) }
          ).catch(function () {});
        } else {
          populateAgendaPatientSelects();
        }
      }

      function layoutTimedEvents(events) {
        var sorted = (events || []).slice().sort(function (a, b) {
          return a.startMin - b.startMin || a.endMin - b.endMin;
        });
        var placed = [];
        var active = [];
        var groupItems = [];
        var groupMaxEnd = -1;

        function finalizeGroup() {
          if (groupItems.length === 0) return;
          var maxCols = 1;
          groupItems.forEach(function (ev) {
            if (ev.colIndex + 1 > maxCols) maxCols = ev.colIndex + 1;
          });
          groupItems.forEach(function (ev) {
            ev.colCount = maxCols;
          });
          groupItems = [];
        }

        sorted.forEach(function (ev) {
          if (groupItems.length > 0 && ev.startMin >= groupMaxEnd) {
            finalizeGroup();
          }
          active = active.filter(function (a) { return a.endMin > ev.startMin; });
          var usedCols = {};
          active.forEach(function (a) { usedCols[a.colIndex] = true; });
          var col = 0;
          while (usedCols[col]) col += 1;
          var item = {
            kind: ev.kind,
            data: ev.data,
            startMin: ev.startMin,
            endMin: Math.max(ev.endMin, ev.startMin + 25),
            colIndex: col,
            colCount: 1
          };
          active.push(item);
          groupItems.push(item);
          if (item.endMin > groupMaxEnd) groupMaxEnd = item.endMin;
          placed.push(item);
        });
        finalizeGroup();
        return placed;
      }

      function buildNowTimeLineElement(startHour, endHour, pxPerHour, showLabel) {
        var now = new Date();
        var mins = now.getHours() * 60 + now.getMinutes();
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        if (mins < minBound || mins > maxBound) return null;
        var topPx = ((mins - minBound) / 60) * pxPerHour;
        var timeLabel = formatTimeDisplay(minsToTime(mins));
        var line = document.createElement('div');
        line.className = 'now-time-line';
        line.style.top = topPx.toFixed(1) + 'px';
        line.title = 'Agora · ' + timeLabel;
        line.setAttribute('data-start-hour', String(startHour));
        line.setAttribute('data-end-hour', String(endHour));
        line.setAttribute('data-px-hour', String(pxPerHour));
        var dot = document.createElement('span');
        dot.className = 'now-time-dot';
        line.appendChild(dot);
        if (showLabel) {
          var tag = document.createElement('span');
          tag.className = 'now-time-tag';
          tag.textContent = timeLabel;
          line.appendChild(tag);
        }
        return line;
      }

      function refreshNowTimeLines() {
        var now = new Date();
        var mins = now.getHours() * 60 + now.getMinutes();
        var timeLabel = formatTimeDisplay(minsToTime(mins));
        document.querySelectorAll('.now-time-line').forEach(function (lineEl) {
          var sh = Number(lineEl.getAttribute('data-start-hour') || 0);
          var eh = Number(lineEl.getAttribute('data-end-hour') || 24);
          var pxH = Number(lineEl.getAttribute('data-px-hour') || 60);
          if (mins < sh * 60 || mins > eh * 60) {
            lineEl.classList.add('hidden');
          } else {
            lineEl.classList.remove('hidden');
            lineEl.style.top = (((mins - sh * 60) / 60) * pxH).toFixed(1) + 'px';
            lineEl.title = 'Agora · ' + timeLabel;
            var tagEl = lineEl.querySelector('.now-time-tag');
            if (tagEl) tagEl.textContent = timeLabel;
          }
        });
      }

      function ensureNowTimeLineInterval() {
        if (state.nowLineTimer) {
          clearInterval(state.nowLineTimer);
          state.nowLineTimer = null;
        }
        state.nowLineTimer = setInterval(refreshNowTimeLines, 60000);
      }

      function stopNowTimeLineInterval() {
        if (state.nowLineTimer) {
          clearInterval(state.nowLineTimer);
          state.nowLineTimer = null;
        }
      }

      function closeSlotQuickMenu() {
        state.slotQuickTarget = null;
        if (state.activeDragSelectionEl && state.activeDragSelectionEl.parentNode) {
          state.activeDragSelectionEl.parentNode.removeChild(state.activeDragSelectionEl);
        }
        state.activeDragSelectionEl = null;
        if (el.slotQuickMenu) el.slotQuickMenu.classList.add('hidden');
      }

      function openSlotQuickMenu(anchorEl, dateIso, timeHHMM, endTimeHHMM, posOverride) {
        if (!el.slotQuickMenu) return;
        state.slotQuickTarget = {
          dateIso: dateIso,
          time: timeHHMM,
          endTime: endTimeHHMM || null
        };
        if (el.sqLabel) {
          el.sqLabel.textContent =
            formatDateBr(dateIso) +
            ' · ' +
            (endTimeHHMM
              ? formatTimeRangeDisplay(timeHHMM, endTimeHHMM, ' – ')
              : formatTimeDisplay(timeHHMM));
        }
        el.slotQuickMenu.classList.remove('hidden');
        var rect = anchorEl.getBoundingClientRect();
        var baseLeft = posOverride && typeof posOverride.clientX === 'number' ? posOverride.clientX + 6 : rect.left + 8;
        var baseTop = posOverride && typeof posOverride.clientY === 'number' ? posOverride.clientY + 6 : rect.top + 8;
        var menuWidth = 225;
        var left = Math.min(window.innerWidth - menuWidth - 10, Math.max(10, baseLeft));
        var top = Math.min(window.innerHeight - 178, Math.max(10, baseTop));
        el.slotQuickMenu.style.left = left + 'px';
        el.slotQuickMenu.style.top = top + 'px';
      }

      function createApptGridHeader(showDate) {
        var head = document.createElement('div');
        head.className = 'appt-grid-header' + (showDate ? ' has-date' : '');
        head.setAttribute('aria-hidden', 'true');
        var cols = [
          showDate ? 'Data / Hora' : 'Horário',
          'Paciente',
          'Modalidade',
          'Situação',
          'Pagamento',
          'Ações'
        ];
        cols.forEach(function (label, idx) {
          var span = document.createElement('span');
          span.textContent = label;
          if (idx === cols.length - 1) span.style.textAlign = 'right';
          head.appendChild(span);
        });
        return head;
      }

      function buildAppointmentRow(appt, options) {
        var opts = options || {};
        var showDate = Boolean(opts.showDate);
        var mode = opts.mode === 'request' ? 'request' : 'default';
        var onRefresh = opts.onRefresh;

        var row = document.createElement('div');
        row.className = 'appt-row clickable' + (showDate ? ' has-date' : '') + (mode === 'request' ? ' is-request' : '');
        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');

        var timeCol = document.createElement('div');
        timeCol.className = 'appt-col-time';
        if (showDate) {
          var dateSpan = document.createElement('span');
          dateSpan.className = 'appt-row-date';
          dateSpan.textContent = formatDateBr(appt.dateIso);
          timeCol.appendChild(dateSpan);
        }
        var timeSpan = document.createElement('span');
        timeSpan.className = 'appt-row-time';
        timeSpan.textContent = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
        timeCol.appendChild(timeSpan);

        var patientCol = document.createElement('div');
        patientCol.className = 'appt-col-patient';
        var nameSpan = document.createElement('span');
        nameSpan.className = 'appt-row-name privacy-blur';
        nameSpan.textContent = appt.patient.name;
        patientCol.appendChild(nameSpan);

        var meta = document.createElement('div');
        meta.className = 'appt-row-meta';
        var phoneSpan = document.createElement('span');
        phoneSpan.className = 'privacy-blur';
        phoneSpan.textContent = formatBrPhone(extractBrPhoneDigits(appt.patient.phone));
        meta.appendChild(phoneSpan);

        if (appt.priceCents !== null && appt.priceCents !== undefined) {
          meta.appendChild(document.createTextNode(' • '));
          var priceSpan = document.createElement('span');
          priceSpan.className = 'privacy-blur';
          priceSpan.textContent = formatBrlFromCents(appt.priceCents);
          meta.appendChild(priceSpan);
        }

        if (appt.notes) {
          meta.appendChild(document.createTextNode(' • Obs.: ' + appt.notes));
        }
        patientCol.appendChild(meta);

        var badgesWrap = document.createElement('div');
        badgesWrap.className = 'appt-col-badges';

        var modCol = document.createElement('div');
        modCol.className = 'appt-col-mod';
        var modSpan = document.createElement('span');
        modSpan.className = 'appt-row-mod';
        modSpan.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
        modCol.appendChild(modSpan);
        badgesWrap.appendChild(modCol);

        var statusCol = document.createElement('div');
        statusCol.className = 'appt-col-status';
        var pill = document.createElement('span');
        pill.className = 'status-pill status-' + appt.status;
        pill.textContent = STATUS_LABELS[appt.status] || appt.status;
        statusCol.appendChild(pill);
        if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
          statusCol.appendChild(createEvoPendingBadge());
        }
        badgesWrap.appendChild(statusCol);

        var payCol = document.createElement('div');
        payCol.className = 'appt-col-pay';
        var payBadge = createPaymentBadge(appt);
        if (payBadge) {
          payCol.appendChild(payBadge);
        } else {
          var noPay = document.createElement('span');
          noPay.className = 'appt-pay-empty';
          noPay.textContent = '—';
          payCol.appendChild(noPay);
        }
        badgesWrap.appendChild(payCol);

        var actions = document.createElement('div');
        actions.className = 'appt-row-actions';

        if (mode === 'request') {
          var approveBtn = document.createElement('button');
          approveBtn.type = 'button';
          approveBtn.className = 'btn btn-primary btn-sm';
          approveBtn.textContent = 'Aprovar';
          approveBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            requestStatusChange(appt, 'CONFIRMED', onRefresh);
          });
          actions.appendChild(approveBtn);

          var rejectBtn = document.createElement('button');
          rejectBtn.type = 'button';
          rejectBtn.className = 'btn btn-danger btn-sm';
          rejectBtn.textContent = 'Recusar';
          rejectBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            requestRejectBooking(appt, onRefresh);
          });
          actions.appendChild(rejectBtn);
        } else {
          if (appt.modality === 'ONLINE' && appt.meetingUrl && appt.status === 'CONFIRMED') {
            var meet = document.createElement('a');
            meet.className = 'btn btn-primary btn-sm';
            meet.href = appt.meetingUrl;
            meet.target = '_blank';
            meet.rel = 'noopener noreferrer';
            meet.textContent = 'Google Meet';
            meet.addEventListener('click', function (ev) {
              ev.stopPropagation();
            });
            actions.appendChild(meet);
          }

          var detailBtn = document.createElement('button');
          detailBtn.type = 'button';
          detailBtn.className = 'btn btn-secondary btn-sm';
          detailBtn.textContent = 'Detalhes';
          detailBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            openApptDetailModal(appt, onRefresh);
          });
          actions.appendChild(detailBtn);
        }

        row.appendChild(timeCol);
        row.appendChild(patientCol);
        row.appendChild(badgesWrap);
        row.appendChild(actions);
        row.addEventListener('click', function () {
          openApptDetailModal(appt, onRefresh);
        });
        row.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            openApptDetailModal(appt, onRefresh);
          }
        });
        return row;
      }

      function renderAppointmentDetailSummary(container, appt) {
        if (!container) return;
        container.textContent = '';

        var head = document.createElement('div');
        head.className = 'ad-summary-head';

        var nameSpan = document.createElement('span');
        nameSpan.className = 'ad-summary-name privacy-blur';
        nameSpan.textContent = appt.patient.name;
        head.appendChild(nameSpan);

        var pill = document.createElement('span');
        pill.className = 'status-pill status-' + appt.status;
        pill.textContent = STATUS_LABELS[appt.status] || appt.status;
        head.appendChild(pill);

        if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
          head.appendChild(createEvoPendingBadge());
        }

        var modSpan = document.createElement('span');
        modSpan.className = 'badge ' + (appt.modality === 'IN_PERSON' ? 'badge-warn' : 'badge-info');
        modSpan.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
        head.appendChild(modSpan);
        container.appendChild(head);

        var timeRange = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
        var metaDate = document.createElement('div');
        metaDate.className = 'ad-summary-meta';
        metaDate.textContent = formatFullDatePtFromIso(appt.dateIso) + ' • ' + timeRange;
        container.appendChild(metaDate);

        var metaContact = document.createElement('div');
        metaContact.className = 'ad-summary-meta';
        var phoneSpan = document.createElement('span');
        phoneSpan.className = 'privacy-blur';
        phoneSpan.textContent = formatBrPhone(extractBrPhoneDigits(appt.patient.phone));
        metaContact.appendChild(phoneSpan);
        if (appt.patient.email) {
          metaContact.appendChild(document.createTextNode(' • '));
          var emailSpan = document.createElement('span');
          emailSpan.className = 'privacy-blur';
          emailSpan.textContent = appt.patient.email;
          metaContact.appendChild(emailSpan);
        }
        container.appendChild(metaContact);

        if (appt.modality === 'IN_PERSON' && appt.clinicAddress) {
          var addrEl = document.createElement('div');
          addrEl.className = 'ad-summary-meta';
          addrEl.textContent = 'Endereço: ' + appt.clinicAddress;
          container.appendChild(addrEl);
        }

        if (appt.notes) {
          var noteEl = document.createElement('div');
          noteEl.className = 'ad-summary-meta';
          noteEl.textContent = 'Obs.: ' + appt.notes;
          container.appendChild(noteEl);
        }
      }

      function buildAppointmentDetailSections(appt, onRefresh) {
        var frag = document.createDocumentFragment();

        var hasMeet = appt.modality === 'ONLINE' && appt.meetingUrl && appt.status === 'CONFIRMED';
        var waReminderUrl = appt.status !== 'CANCELLED' ? buildWhatsAppReminderUrl(appt) : null;
        var hasWa = Boolean(appt.patient && appt.patient.whatsappUrl);
        var needsEvolution = appt.status === 'COMPLETED' && appt.hasEvolution === false;
        if (hasMeet || waReminderUrl || hasWa || needsEvolution) {
          var secCare = document.createElement('div');
          secCare.className = 'ad-section';

          var secCareTitle = document.createElement('div');
          secCareTitle.className = 'ad-section-title';
          secCareTitle.textContent = 'Atendimento';
          secCare.appendChild(secCareTitle);

          var careActions = document.createElement('div');
          careActions.className = 'ad-actions-row';

          if (hasMeet) {
            var meet = document.createElement('a');
            meet.className = 'btn btn-primary btn-sm';
            meet.href = appt.meetingUrl;
            meet.target = '_blank';
            meet.rel = 'noopener noreferrer';
            meet.textContent = 'Google Meet';
            careActions.appendChild(meet);
          }

          if (waReminderUrl) {
            var waRem = document.createElement('a');
            waRem.className = 'btn btn-secondary btn-sm';
            waRem.href = waReminderUrl;
            waRem.target = '_blank';
            waRem.rel = 'noopener noreferrer';
            waRem.textContent = 'Lembrete WhatsApp';
            careActions.appendChild(waRem);
          }

          if (hasWa) {
            var wa = document.createElement('a');
            wa.className = 'btn btn-secondary btn-sm';
            wa.href = appt.patient.whatsappUrl;
            wa.target = '_blank';
            wa.rel = 'noopener noreferrer';
            wa.textContent = 'WhatsApp';
            careActions.appendChild(wa);
          }

          if (needsEvolution && appt.patient && appt.patient.id) {
            var regEvoBtn = document.createElement('button');
            regEvoBtn.type = 'button';
            regEvoBtn.className = 'btn btn-secondary btn-sm';
            regEvoBtn.textContent = 'Registrar evolução';
            regEvoBtn.addEventListener('click', async function () {
              regEvoBtn.disabled = true;
              try {
                el.apptDetailModal.classList.add('hidden');
                await openPatientProfile(appt.patient.id, 'records');
                openEvolutionForm(null, {
                  sessionDate: appt.dateIso,
                  appointmentId: appt.id,
                  title: 'Sessão de ' + formatDateBr(appt.dateIso),
                  content: ''
                });
              } catch (err) {
                showAlert((err && err.message) || 'Não foi possível abrir o prontuário.', 'error');
              } finally {
                regEvoBtn.disabled = false;
              }
            });
            careActions.appendChild(regEvoBtn);
          }

          secCare.appendChild(careActions);
          frag.appendChild(secCare);
        }

        var secStatus = document.createElement('div');
        secStatus.className = 'ad-section';

        var secStatusTitle = document.createElement('div');
        secStatusTitle.className = 'ad-section-title';
        secStatusTitle.textContent = 'Situação da sessão';
        secStatus.appendChild(secStatusTitle);

        var statusActions = document.createElement('div');
        statusActions.className = 'ad-actions-row';

        if (appt.status === 'PENDING') {
          var btnApp = document.createElement('button');
          btnApp.type = 'button';
          btnApp.className = 'btn btn-primary btn-sm';
          btnApp.textContent = 'Aprovar';
          btnApp.addEventListener('click', function () { requestStatusChange(appt, 'CONFIRMED', onRefresh); });
          statusActions.appendChild(btnApp);

          var btnRej = document.createElement('button');
          btnRej.type = 'button';
          btnRej.className = 'btn btn-danger btn-sm';
          btnRej.textContent = 'Recusar';
          btnRej.addEventListener('click', function () { requestRejectBooking(appt, onRefresh); });
          statusActions.appendChild(btnRej);
        } else {
          if (appt.status !== 'CONFIRMED') {
            var btnConf = document.createElement('button');
            btnConf.type = 'button';
            btnConf.className = 'btn btn-secondary btn-sm';
            btnConf.textContent = 'Confirmar';
            btnConf.addEventListener('click', function () { requestStatusChange(appt, 'CONFIRMED', onRefresh); });
            statusActions.appendChild(btnConf);
          }

          if (appt.status === 'CONFIRMED') {
            var btnDone = document.createElement('button');
            btnDone.type = 'button';
            btnDone.className = 'btn btn-secondary btn-sm';
            btnDone.textContent = 'Realizada';
            btnDone.addEventListener('click', function () { requestStatusChange(appt, 'COMPLETED', onRefresh); });
            statusActions.appendChild(btnDone);

            var btnNoShow = document.createElement('button');
            btnNoShow.type = 'button';
            btnNoShow.className = 'btn btn-secondary btn-sm';
            btnNoShow.textContent = 'Falta';
            btnNoShow.addEventListener('click', function () { requestStatusChange(appt, 'NO_SHOW', onRefresh); });
            statusActions.appendChild(btnNoShow);
          }

          if (appt.status === 'PENDING' || appt.status === 'CONFIRMED') {
            var btnReschedule = document.createElement('button');
            btnReschedule.type = 'button';
            btnReschedule.className = 'btn btn-secondary btn-sm';
            btnReschedule.textContent = 'Reagendar';
            btnReschedule.addEventListener('click', function () {
              openRescheduleModal(appt, onRefresh);
            });
            statusActions.appendChild(btnReschedule);
          }

          if (appt.status !== 'CANCELLED') {
            var btnCancel = document.createElement('button');
            btnCancel.type = 'button';
            btnCancel.className = 'btn btn-danger btn-sm';
            btnCancel.textContent = 'Cancelar';
            btnCancel.addEventListener('click', function () { requestStatusChange(appt, 'CANCELLED', onRefresh); });
            statusActions.appendChild(btnCancel);
          }
        }

        secStatus.appendChild(statusActions);
        frag.appendChild(secStatus);

        if (appt.status !== 'CANCELLED') {
          var secFin = document.createElement('div');
          secFin.className = 'ad-section';

          var secFinTitle = document.createElement('div');
          secFinTitle.className = 'ad-section-title';
          secFinTitle.textContent = 'Financeiro';
          secFin.appendChild(secFinTitle);

          var finSummary = document.createElement('div');
          finSummary.className = 'ad-finance-summary';
          var currentPayBadge = createPaymentBadge(appt);
          if (currentPayBadge) finSummary.appendChild(currentPayBadge);

          var priceTextEl = document.createElement('strong');
          priceTextEl.className = 'privacy-blur';
          priceTextEl.textContent = appt.priceCents !== null && appt.priceCents !== undefined
            ? formatBrlFromCents(appt.priceCents)
            : 'Valor não informado';
          finSummary.appendChild(priceTextEl);

          if (appt.paymentMethod) {
            var methodTxt = document.createElement('span');
            methodTxt.className = 'item-meta';
            methodTxt.textContent = '• ' + (PAYMENT_METHOD_LABELS[appt.paymentMethod] || appt.paymentMethod);
            finSummary.appendChild(methodTxt);
          }
          secFin.appendChild(finSummary);

          var finActions = document.createElement('div');
          finActions.className = 'ad-actions-row';
          var currentPayStatus = appt.paymentStatus || 'PENDING';

          if (currentPayStatus === 'PENDING') {
            var payApptBtn = document.createElement('button');
            payApptBtn.type = 'button';
            payApptBtn.className = 'btn btn-secondary btn-sm';
            payApptBtn.textContent = 'Marcar como pago';
            payApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              openPayModal(appt);
            });
            finActions.appendChild(payApptBtn);

            var pixApptBtn = document.createElement('button');
            pixApptBtn.type = 'button';
            pixApptBtn.className = 'btn btn-secondary btn-sm';
            pixApptBtn.textContent = 'Cobrar via Pix';
            pixApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              openPixChargeModal(appt).catch(function (e) { showAlert(e.message, 'error'); });
            });
            finActions.appendChild(pixApptBtn);

            var exemptApptBtn = document.createElement('button');
            exemptApptBtn.type = 'button';
            exemptApptBtn.className = 'btn btn-secondary btn-sm';
            exemptApptBtn.textContent = 'Isentar';
            exemptApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              requestExemptSession(appt);
            });
            finActions.appendChild(exemptApptBtn);
          } else if (currentPayStatus === 'PAID') {
            var receiptApptBtn = document.createElement('button');
            receiptApptBtn.type = 'button';
            receiptApptBtn.className = 'btn btn-secondary btn-sm';
            receiptApptBtn.textContent = 'Recibo';
            receiptApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              openReceiptModal(appt);
            });
            finActions.appendChild(receiptApptBtn);
          }

          if (finActions.childNodes.length > 0) {
            secFin.appendChild(finActions);
          }
          frag.appendChild(secFin);
        }

        return frag;
      }

      /* ---------- Tab: Painel Unificado (Visão Geral + Foco Clínico) ---------- */
      function applyOverviewFocusMode(enabled) {
        state.focusMode = Boolean(enabled);
        if (el.tabOverview) {
          el.tabOverview.classList.toggle('is-focus-mode', state.focusMode);
        }
        if (el.ovwFocusToggleBtn) {
          el.ovwFocusToggleBtn.classList.toggle('is-active', state.focusMode);
          el.ovwFocusToggleBtn.setAttribute('aria-pressed', state.focusMode ? 'true' : 'false');
          var lbl = el.ovwFocusToggleBtn.querySelector('span');
          if (lbl) lbl.textContent = state.focusMode ? 'Sair do foco' : 'Modo Foco';
        }
      }

      function renderOverviewData(data) {
        setMetricCardsLoading(
          [el.ovwTodayCount, el.ovwPendingCount, el.ovwMonthReceived, el.ovwMonthPending],
          false
        );
        if (el.mydayFocusSkeleton) el.mydayFocusSkeleton.classList.add('hidden');
        var firstName = ((state.profile && state.profile.name) || '').split(' ')[0] || 'Profissional';
        el.ovwGreeting.textContent = 'Olá, ' + firstName + '!';
        el.ovwDateLabel.textContent = data.todayFullLabel || formatFullDatePtFromIso(data.todayDateIso || getLocalTodayIso());

        el.ovwTodayCount.textContent = String(data.todayCount || 0);
        el.ovwPendingCount.textContent = String(data.pendingApprovalsCount || 0);
        var monthSummary = data.monthSummary || { receivedCents: 0, pendingCents: 0, overdueCents: 0 };
        el.ovwMonthReceived.textContent = formatBrlFromCents(monthSummary.receivedCents || 0);
        el.ovwMonthPending.textContent = formatBrlFromCents(monthSummary.pendingCents || 0);
        el.ovwMonthOverdue.textContent = '';
        el.ovwMonthOverdue.appendChild(document.createTextNode('Em atraso: '));
        var overdueBlur = document.createElement('span');
        overdueBlur.className = 'privacy-blur';
        overdueBlur.textContent = formatBrlFromCents(monthSummary.overdueCents || 0);
        el.ovwMonthOverdue.appendChild(overdueBlur);

        updatePendingBadges(data.pendingApprovalsCount || 0);

        state.myDayData = data;
        var pendingEvos = Number(data.pendingEvolutionsCount || 0);
        if (el.mydayPendingEvoBadge) {
          el.mydayPendingEvoBadge.textContent = pendingEvos + (pendingEvos === 1 ? ' evolução pendente' : ' evoluções pendentes');
          el.mydayPendingEvoBadge.classList.toggle('hidden', pendingEvos <= 0);
        }

        var queue = Array.isArray(data.queue) ? data.queue : (data.todayAppointments || []);
        if (el.ovwQueueCount) {
          el.ovwQueueCount.textContent = queue.length + (queue.length === 1 ? ' atendimento' : ' atendimentos');
        }
        var selected = (state.myDaySelectedApptId && queue.find(function (q) { return q.id === state.myDaySelectedApptId; })) ||
          data.featuredAppointment ||
          queue[0] ||
          null;

        if (el.mydayQueueList) {
          el.mydayQueueList.textContent = '';
          if (queue.length > 0) {
            queue.forEach(function (item) {
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'myday-queue-item' + (selected && selected.id === item.id ? ' is-selected' : '');

              var left = document.createElement('div');
              var tLine = document.createElement('div');
              tLine.style.fontWeight = '700';
              tLine.style.fontSize = '0.88rem';
              tLine.textContent = formatTimeRangeDisplay(item.time, item.endTime, ' – ');
              var pLine = document.createElement('div');
              pLine.className = 'privacy-blur';
              pLine.style.fontSize = '0.86rem';
              pLine.textContent = (item.patient && item.patient.name) || 'Paciente';
              left.appendChild(tLine);
              left.appendChild(pLine);

              var right = document.createElement('div');
              var pill = document.createElement('span');
              pill.className = 'status-pill status-' + item.status;
              pill.textContent = STATUS_LABELS[item.status] || item.status;
              right.appendChild(pill);

              btn.appendChild(left);
              btn.appendChild(right);
              btn.addEventListener('click', function () {
                renderMyDayFocusAppt(item);
                el.mydayQueueList.querySelectorAll('.myday-queue-item').forEach(function (node) {
                  node.classList.remove('is-selected');
                });
                btn.classList.add('is-selected');
              });
              el.mydayQueueList.appendChild(btn);
            });
          }
        }
        renderMyDayFocusAppt(queue.length > 0 ? selected : null);

        if (el.mydayTasksList && el.mydayTasksWrap) {
          el.mydayTasksList.textContent = '';
          var tasks = data.todayTasks || [];
          el.mydayTasksWrap.classList.toggle('hidden', tasks.length === 0);
          tasks.forEach(function (t) {
            var row = document.createElement('div');
            row.className = 'birthday-row';
            var lbl = document.createElement('span');
            lbl.textContent = (t.allDay ? 'Dia inteiro · ' : formatTimeDisplay(t.startTime) + ' · ') + t.title;
            if (t.completed) lbl.style.textDecoration = 'line-through';
            row.appendChild(lbl);
            el.mydayTasksList.appendChild(row);
          });
        }

        el.ovwPendingList.textContent = '';
        var pendingList = data.pendingAppointments || [];
        if (pendingList.length === 0) {
          el.ovwPendingList.appendChild(
            createEmptyState(
              'Nenhum pedido aguardando aprovação no momento.',
              'Solicitações enviadas pelos pacientes pelo link público aparecerão aqui.',
              null,
              null,
              'inbox'
            )
          );
        } else {
          pendingList.forEach(function (appt) {
            el.ovwPendingList.appendChild(buildAppointmentRow(appt, {
              showDate: true,
              mode: 'request',
              onRefresh: loadOverview
            }));
          });
        }

        if (el.ovwBirthdaysList) {
          el.ovwBirthdaysList.textContent = '';
          var bData = data.birthdays || { today: [], month: [] };
          var bMonth = Array.isArray(bData.month) ? bData.month : [];
          if (el.ovwBirthdaysBadge) {
            el.ovwBirthdaysBadge.textContent = String(bMonth.length);
            el.ovwBirthdaysBadge.classList.toggle('hidden', bMonth.length === 0);
          }
          if (bMonth.length === 0) {
            var noneBday = document.createElement('p');
            noneBday.className = 'item-meta';
            noneBday.style.margin = '0';
            noneBday.textContent = 'Nenhum paciente ativo faz aniversário neste mês.';
            el.ovwBirthdaysList.appendChild(noneBday);
          } else {
            bMonth.forEach(function (b) {
              var bRow = document.createElement('div');
              bRow.className = 'birthday-row';

              var bLeft = document.createElement('div');
              var bTitle = document.createElement('div');
              bTitle.style.display = 'flex';
              bTitle.style.alignItems = 'center';
              bTitle.style.gap = '8px';
              bTitle.style.flexWrap = 'wrap';

              var bName = document.createElement('strong');
              bName.className = 'privacy-blur';
              bName.textContent = b.name;
              bTitle.appendChild(bName);

              if (b.isToday) {
                var todayTag = document.createElement('span');
                todayTag.className = 'badge';
                todayTag.textContent = 'Hoje';
                bTitle.appendChild(todayTag);
              }

              var bMeta = document.createElement('div');
              bMeta.className = 'item-meta';
              bMeta.style.fontSize = '0.8rem';
              bMeta.textContent = b.dayMonthLabel + (b.ageTurning ? ' • ' + b.ageTurning + ' anos' : '');

              bLeft.appendChild(bTitle);
              bLeft.appendChild(bMeta);
              bRow.appendChild(bLeft);

              if (b.whatsappUrl) {
                var bWa = document.createElement('a');
                bWa.className = 'btn btn-secondary btn-sm';
                bWa.href = b.whatsappUrl;
                bWa.target = '_blank';
                bWa.rel = 'noopener noreferrer';
                bWa.textContent = 'WhatsApp';
                bRow.appendChild(bWa);
              }

              el.ovwBirthdaysList.appendChild(bRow);
            });
          }
        }
      }

      async function loadOverview(forceRefresh) {
        var reqSeq = ++state.overviewLoadSeq;
        try {
          await Promise.all([
            loadEvolutionTemplates(false).catch(function () {}),
            swrFetch('/api/panel/overview', renderOverviewData, {
              force: Boolean(forceRefresh),
              revealEl: el.ovwDayCard,
              isStale: function () { return reqSeq !== state.overviewLoadSeq; },
              onLoading: function () {
                setMetricCardsLoading(
                  [el.ovwTodayCount, el.ovwPendingCount, el.ovwMonthReceived, el.ovwMonthPending],
                  true
                );
                if (el.mydayFocusSkeleton && (!el.mydayActiveWrap || el.mydayActiveWrap.classList.contains('hidden'))) {
                  el.mydayFocusSkeleton.classList.remove('hidden');
                  if (el.mydayFocusEmpty) el.mydayFocusEmpty.classList.add('hidden');
                }
                renderCardListSkeleton(el.ovwPendingList, 2);
              }
            })
          ]);
        } finally {
          if (reqSeq === state.overviewLoadSeq) {
            setMetricCardsLoading(
              [el.ovwTodayCount, el.ovwPendingCount, el.ovwMonthReceived, el.ovwMonthPending],
              false
            );
            if (el.mydayFocusSkeleton) el.mydayFocusSkeleton.classList.add('hidden');
          }
        }
      }

      /* ---------- Tab: Nova Consulta (2 colunas) ---------- */
      function updateNewConsultationSummary() {
        var dateIso = getDateIso(el.ncDate);
        var startVal = getTimeInput24h(el.ncStart);
        var endVal = getTimeInput24h(el.ncEnd);
        var sMins = toMins(startVal);
        var eMins = toMins(endVal);
        var dur = sMins !== null && eMins !== null && eMins > sMins ? eMins - sMins : state.ncDurationMinutes;

        el.ncSumDate.textContent = dateIso ? formatFullDatePtFromIso(dateIso) : '—';
        el.ncSumTime.textContent = startVal && endVal ? formatTimeRangeDisplay(startVal, endVal, ' – ') + ' (' + dur + ' min)' : '—';
        el.ncSumModality.textContent = el.ncModality.value === 'IN_PERSON' ? 'Presencial' : 'Online';
        var priceCents = parseBrlInputToCents(el.ncPrice.value);
        el.ncSumPrice.textContent = priceCents !== null ? formatBrlFromCents(priceCents) : 'Não informado';

        if (state.ncNewPatientMode) {
          var n = el.ncNewName.value.trim();
          var ph = formatBrPhone(extractBrPhoneDigits(el.ncNewPhone.value));
          el.ncSumPatient.textContent = n ? n + (ph ? ' (' + ph + ')' : '') : 'Novo paciente';
        } else if (state.ncSelectedPatient) {
          el.ncSumPatient.textContent = state.ncSelectedPatient.name + ' (' + formatBrPhone(extractBrPhoneDigits(state.ncSelectedPatient.phone)) + ')';
        } else {
          el.ncSumPatient.textContent = 'Selecione um paciente';
        }

        var freqVal = el.ncRecurrenceFreq ? el.ncRecurrenceFreq.value : '';
        var recCount = el.ncRecurrenceCount ? Number(el.ncRecurrenceCount.value || 4) : 4;
        var skipHol = el.ncSkipBlockedHolidays ? Boolean(el.ncSkipBlockedHolidays.checked) : true;
        if (el.ncRecurrenceOptions) el.ncRecurrenceOptions.classList.toggle('hidden', !freqVal);
        if (el.ncSkipHolidaysRow) el.ncSkipHolidaysRow.classList.toggle('hidden', !freqVal);
        if (el.ncSumRecurrenceRow && el.ncSumRecurrence) {
          if (!freqVal) {
            el.ncSumRecurrenceRow.classList.add('hidden');
            el.ncSumRecurrence.textContent = 'Sessão única';
            el.ncSubmitBtn.textContent = 'Agendar consulta';
          } else {
            var freqTxt = freqVal === 'BIWEEKLY' ? 'Quinzenal' : 'Semanal';
            el.ncSumRecurrenceRow.classList.remove('hidden');
            el.ncSumRecurrence.textContent = freqTxt + ' • ' + recCount + ' sessões' + (skipHol ? ' • pula feriados' : '');
            el.ncSubmitBtn.textContent = 'Agendar ' + recCount + ' sessões';
          }
        }

        if (sMins === null || eMins === null || eMins <= sMins) {
          el.ncConflictBadge.textContent = 'Horário inválido';
          el.ncConflictBadge.className = 'badge badge-warn';
          return;
        }

        var conflictItem = (state.ncBusyIntervals || []).find(function (b) {
          var bStart = toMins(b.startTime);
          var bEnd = toMins(b.endTime);
          if (bStart === null || bEnd === null) return false;
          return sMins < bEnd && eMins > bStart;
        });

        var bufferConflictItem = !conflictItem && (state.ncBusyIntervals || []).find(function (b) {
          var bStart = toMins(b.startTime);
          var bEffEnd = toMins(b.effectiveEndTime || b.endTime);
          if (bStart === null || bEffEnd === null) return false;
          return sMins < bEffEnd && eMins > bStart;
        });

        var blockOverlapItem = !conflictItem && !bufferConflictItem && (state.ncBlockOverrides || []).find(function (ov) {
          if (!ov || (ov.type && ov.type !== 'BLOCK')) return false;
          if (!ov.startTime || !ov.endTime) return true;
          var bStart = toMins(ov.startTime);
          var bEnd = toMins(ov.endTime);
          if (bStart === null || bEnd === null) return false;
          return sMins < bEnd && eMins > bStart;
        });

        var ncDateIso = getDateIso(el.ncDate);
        var ncHoliday = ncDateIso ? getHolidayForDate(ncDateIso) : null;
        var isBlockedHoliday = Boolean(ncHoliday && !ncHoliday.isOpen);

        if (conflictItem) {
          el.ncConflictBadge.textContent = 'Conflito de horário (' + formatTimeRangeDisplay(conflictItem.startTime, conflictItem.endTime, '–') + ')';
          el.ncConflictBadge.className = 'badge badge-danger';
        } else if (bufferConflictItem) {
          el.ncConflictBadge.textContent = 'Intervalo entre sessões (' + formatTimeRangeDisplay(bufferConflictItem.endTime, bufferConflictItem.effectiveEndTime, '–') + ')';
          el.ncConflictBadge.className = 'badge badge-warn';
        } else if (blockOverlapItem) {
          el.ncConflictBadge.textContent = 'Horário bloqueado no público · encaixe permitido';
          el.ncConflictBadge.className = 'badge badge-warn';
        } else if (isBlockedHoliday) {
          el.ncConflictBadge.textContent = 'Feriado bloqueado no público · encaixe permitido';
          el.ncConflictBadge.className = 'badge badge-warn';
        } else {
          el.ncConflictBadge.textContent = 'Horário livre';
          el.ncConflictBadge.className = 'badge';
        }
      }

      async function loadNewConsultationSlots() {
        var dateIso = getDateIso(el.ncDate);
        if (!dateIso) {
          el.ncFreeSlots.textContent = '';
          state.ncBusyIntervals = [];
          state.ncBlockOverrides = [];
          updateNewConsultationSummary();
          return;
        }
        el.ncFreeSlots.textContent = 'Carregando horários...';
        try {
          var data = await apiFetch('/api/panel/slots-preview?date=' + encodeURIComponent(dateIso));
          state.ncBusyIntervals = data.busyIntervals || [];
          state.ncBlockOverrides = data.blockOverrides || [];
          el.ncFreeSlots.textContent = '';
          if (data.holiday) {
            var previewHoliday = Object.assign({
              isPast: dateIso < getLocalTodayIso(),
              hasWeeklyRule: true
            }, data.holiday);
            var hBanner = buildHolidayBanner(previewHoliday, {
              onAfterToggle: function () {
                return loadNewConsultationSlots();
              }
            });
            hBanner.style.marginBottom = '10px';
            el.ncFreeSlots.appendChild(hBanner);
          }
          if (state.ncBlockOverrides.length > 0) {
            var ncBlockNotice = document.createElement('div');
            ncBlockNotice.className = 'list-block-row';
            ncBlockNotice.style.marginBottom = '10px';
            var nbLeft = document.createElement('div');
            nbLeft.style.display = 'flex';
            nbLeft.style.flexDirection = 'column';
            nbLeft.style.gap = '2px';
            var nbTitle = document.createElement('strong');
            nbTitle.style.fontSize = '0.82rem';
            nbTitle.textContent = 'Bloqueio ativo nesta data (' + state.ncBlockOverrides.map(function (ov) {
              var spanTxt = ov.startTime && ov.endTime ? formatTimeRangeDisplay(ov.startTime, ov.endTime, '–') : 'Dia inteiro';
              return spanTxt + (ov.reason ? ' — ' + ov.reason : '');
            }).join(' · ') + ')';
            var nbDesc = document.createElement('span');
            nbDesc.className = 'item-meta';
            nbDesc.textContent = 'O agendamento público está fechado neste período, mas o encaixe manual por você é permitido.';
            nbLeft.appendChild(nbTitle);
            nbLeft.appendChild(nbDesc);
            var nbBadge = document.createElement('span');
            nbBadge.className = 'badge badge-warn';
            nbBadge.textContent = 'Encaixe manual';
            ncBlockNotice.appendChild(nbLeft);
            ncBlockNotice.appendChild(nbBadge);
            el.ncFreeSlots.appendChild(ncBlockNotice);
          }
          var slots = data.freeSlots || [];
          if (slots.length === 0) {
            var none = document.createElement('span');
            none.className = 'item-meta';
            none.textContent = data.holiday && !data.holiday.isOpen
              ? 'Feriado bloqueado por padrão para o paciente. Libere a data acima ou informe um horário manual ao lado.'
              : 'Sem horários livres na grade padrão. Você ainda pode agendar manualmente se não houver conflito.';
            el.ncFreeSlots.appendChild(none);
          } else {
            var curStart = getTimeInput24h(el.ncStart);
            slots.forEach(function (s) {
              var chip = document.createElement('button');
              chip.type = 'button';
              chip.className = 'free-chip' + (s.time === curStart ? ' active' : '');
              chip.dataset.time24 = s.time;
              chip.textContent = formatTimeDisplay(s.time);
              chip.addEventListener('click', function () {
                setTimeInputValue(el.ncStart, s.time);
                var sm = toMins(s.time);
                if (sm !== null) {
                  setTimeInputValue(el.ncEnd, minsToTime(sm + state.ncDurationMinutes));
                }
                el.ncFreeSlots.querySelectorAll('.free-chip').forEach(function (c) {
                  c.classList.toggle('active', c.dataset.time24 === s.time);
                });
                updateNewConsultationSummary();
              });
              el.ncFreeSlots.appendChild(chip);
            });
          }
        } catch {
          el.ncFreeSlots.textContent = '';
          state.ncBusyIntervals = [];
        }
        updateNewConsultationSummary();
      }

      function createEmptyStateSvg(iconKind) {
        var ns = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('width', '18');
        svg.setAttribute('height', '18');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        function addEl(tag, attrs) {
          var node = document.createElementNS(ns, tag);
          Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
          svg.appendChild(node);
        }
        if (iconKind === 'inbox') {
          addEl('polyline', { points: '22 12 16 12 14 15 10 15 8 12 2 12' });
          addEl('path', { d: 'M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z' });
        } else if (iconKind === 'users') {
          addEl('path', { d: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' });
          addEl('circle', { cx: '9', cy: '7', r: '4' });
          addEl('path', { d: 'M23 21v-2a4 4 0 0 0-3-3.87' });
          addEl('path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' });
        } else if (iconKind === 'file') {
          addEl('path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' });
          addEl('polyline', { points: '14 2 14 8 20 8' });
          addEl('line', { x1: '16', y1: '13', x2: '8', y2: '13' });
          addEl('line', { x1: '16', y1: '17', x2: '8', y2: '17' });
        } else {
          addEl('rect', { x: '3', y: '4', width: '18', height: '18', rx: '2' });
          addEl('line', { x1: '16', y1: '2', x2: '16', y2: '6' });
          addEl('line', { x1: '8', y1: '2', x2: '8', y2: '6' });
          addEl('line', { x1: '3', y1: '10', x2: '21', y2: '10' });
        }
        return svg;
      }

      function createEmptyState(title, subtitle, actionLabel, onAction, iconKind) {
        var wrap = document.createElement('div');
        wrap.className = 'empty-state';
        var iconBox = document.createElement('span');
        iconBox.className = 'empty-state-icon';
        iconBox.setAttribute('aria-hidden', 'true');
        iconBox.appendChild(createEmptyStateSvg(iconKind || 'calendar'));
        wrap.appendChild(iconBox);
        var t = document.createElement('div');
        t.className = 'empty-state-title';
        t.textContent = title;
        wrap.appendChild(t);
        if (subtitle) {
          var sub = document.createElement('div');
          sub.className = 'empty-state-sub';
          sub.textContent = subtitle;
          wrap.appendChild(sub);
        }
        if (actionLabel && typeof onAction === 'function') {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-secondary btn-sm';
          btn.style.marginTop = '4px';
          btn.textContent = actionLabel;
          btn.addEventListener('click', onAction);
          wrap.appendChild(btn);
        }
        return wrap;
      }

      function updateNewAppointmentPriceHint(patient) {
        if (!el.ncPriceHint) return;
        if (patient && patient.customSessionPriceCents !== null && patient.customSessionPriceCents !== undefined) {
          el.ncPriceHint.textContent = 'Valor personalizado deste paciente.';
          return;
        }
        if (state.profile && state.profile.defaultSessionPriceCents !== null && state.profile.defaultSessionPriceCents !== undefined) {
          el.ncPriceHint.textContent = 'Valor padrão do consultório.';
          return;
        }
        el.ncPriceHint.textContent = '';
      }

      function filterNewConsultPatientAutocomplete() {
        var q = el.ncPatientSearch.value.trim().toLowerCase();
        state.ncSelectedPatient = null;
        el.ncSelectedPatient.textContent = '';
        updateNewAppointmentPriceHint(null);
        if (!q) {
          el.ncAutocomplete.classList.add('hidden');
          updateNewConsultationSummary();
          return;
        }
        var digits = q.replace(/\\D/g, '');
        var matches = state.patients.filter(function (p) {
          var pPhone = p.phone || '';
          var pLocal = extractBrPhoneDigits(pPhone);
          return (
            (p.name || '').toLowerCase().includes(q) ||
            (digits && (pPhone.includes(digits) || pLocal.includes(digits))) ||
            (digits && (p.cpf || '').includes(digits))
          );
        }).slice(0, 8);

        el.ncAutocomplete.textContent = '';
        if (matches.length === 0) {
          el.ncAutocomplete.classList.add('hidden');
          updateNewConsultationSummary();
          return;
        }
        matches.forEach(function (p) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'autocomplete-item';
          btn.textContent = p.name + ' (' + formatBrPhone(extractBrPhoneDigits(p.phone)) + ')';
          btn.addEventListener('click', function () {
            state.ncSelectedPatient = p;
            el.ncPatientSearch.value = p.name;
            el.ncAutocomplete.classList.add('hidden');
            el.ncSelectedPatient.textContent =
              'Selecionado: ' + p.name + ' • ' +
              formatBrPhone(extractBrPhoneDigits(p.phone)) +
              (p.email ? ' • ' + p.email : '');
            if (p.preferredModality) {
              el.ncModality.value = p.preferredModality;
            }
            var patPrice = p.customSessionPriceCents !== null && p.customSessionPriceCents !== undefined
              ? p.customSessionPriceCents
              : (state.profile && state.profile.defaultSessionPriceCents);
            el.ncPrice.value = formatCentsToInput(patPrice);
            updateNewAppointmentPriceHint(p);
            updateNewConsultationSummary();
          });
          el.ncAutocomplete.appendChild(btn);
        });
        el.ncAutocomplete.classList.remove('hidden');
        updateNewConsultationSummary();
      }

      function setNcNewPatientMode(isNew) {
        state.ncNewPatientMode = isNew;
        el.ncExistingBox.classList.toggle('hidden', isNew);
        el.ncNewBox.classList.toggle('hidden', !isNew);
        el.ncToggleNewPatient.textContent = isNew ? 'Selecionar existente' : '+ Novo paciente';
        updateNewConsultationSummary();
      }

      async function openNewAppointmentScreen(prefill) {
        showAlert('');
        showBoxError(el.ncError, '');
        el.ncForm.reset();

        var defaultDur = (state.profile && state.profile.sessionDurationMinutes) || 50;
        state.ncDurationMinutes = defaultDur;
        document.querySelectorAll('.dur-btn').forEach(function (b) {
          b.classList.toggle('active', Number(b.getAttribute('data-dur')) === defaultDur);
        });

        var targetDate = (prefill && prefill.date) || getLocalTodayIso();
        setDateIso(el.ncDate, targetDate, false);
        var startTime = (prefill && prefill.time) || '09:00';
        setTimeInputValue(el.ncStart, startTime);
        var sm = toMins(startTime);
        var endTime = (prefill && prefill.endTime) || '';
        var em = toMins(endTime);
        if (sm !== null && em !== null && em > sm && em - sm >= 15 && em - sm <= 240) {
          state.ncDurationMinutes = em - sm;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', Number(b.getAttribute('data-dur')) === state.ncDurationMinutes);
          });
          setTimeInputValue(el.ncEnd, minsToTime(em));
        } else {
          setTimeInputValue(el.ncEnd, sm !== null ? minsToTime(sm + defaultDur) : '09:50');
        }
        el.ncModality.value =
          (prefill && prefill.modality) ||
          (prefill && prefill.patient && prefill.patient.preferredModality) ||
          (state.profile && state.profile.offersOnline === false ? 'IN_PERSON' : 'ONLINE');
        el.ncAutocomplete.classList.add('hidden');
        el.ncAutocomplete.textContent = '';
        if (el.ncRecurrenceFreq) el.ncRecurrenceFreq.value = '';
        if (el.ncRecurrenceCount) el.ncRecurrenceCount.value = '4';
        if (el.ncSkipBlockedHolidays) el.ncSkipBlockedHolidays.checked = true;
        if (el.ncRecurrenceOptions) el.ncRecurrenceOptions.classList.add('hidden');
        if (el.ncSkipHolidaysRow) el.ncSkipHolidaysRow.classList.add('hidden');

        setNcNewPatientMode(false);
        if (prefill && prefill.patient) {
          state.ncSelectedPatient = prefill.patient;
          el.ncPatientSearch.value = prefill.patient.name;
          el.ncSelectedPatient.textContent =
            'Selecionado: ' + prefill.patient.name + ' • ' +
            formatBrPhone(extractBrPhoneDigits(prefill.patient.phone)) +
            (prefill.patient.email ? ' • ' + prefill.patient.email : '');
          var prePrice = prefill.patient.customSessionPriceCents !== null && prefill.patient.customSessionPriceCents !== undefined
            ? prefill.patient.customSessionPriceCents
            : (state.profile && state.profile.defaultSessionPriceCents);
          el.ncPrice.value = formatCentsToInput(prePrice);
          updateNewAppointmentPriceHint(prefill.patient);
        } else {
          state.ncSelectedPatient = null;
          el.ncSelectedPatient.textContent = '';
          el.ncPrice.value = formatCentsToInput(state.profile && state.profile.defaultSessionPriceCents);
          updateNewAppointmentPriceHint(null);
        }

        switchTab('new-appointment', true);
        if (state.patients.length === 0) {
          apiFetch('/api/panel/patients').then(function (d) {
            state.patients = d.patients || [];
            if (el.ncPatientSearch.value.trim() && !state.ncSelectedPatient) {
              filterNewConsultPatientAutocomplete();
            }
          }).catch(function () {});
        }
        await loadNewConsultationSlots();
      }

      /* ---------- Tab: Agenda (Mês | Semana | Dia | Lista) ---------- */
      function rebuildHolidaysDateMap() {
        var byDate = {};
        Object.keys(state.holidaysByYear).forEach(function (yr) {
          var list = state.holidaysByYear[yr] || [];
          list.forEach(function (h) {
            byDate[h.date] = h;
          });
        });
        state.holidaysByDate = byDate;
      }

      async function ensureHolidaysLoadedForYears(years, forceRefresh) {
        var unique = [];
        (years || []).forEach(function (y) {
          var yr = Number(y);
          if (Number.isInteger(yr) && yr >= 2000 && yr <= 2100 && unique.indexOf(yr) === -1) {
            if (forceRefresh || !Array.isArray(state.holidaysByYear[yr])) {
              unique.push(yr);
            }
          }
        });
        if (unique.length === 0) return;

        await Promise.all(unique.map(async function (yr) {
          var data = await apiFetch('/api/panel/holidays?year=' + encodeURIComponent(String(yr)));
          state.holidaysByYear[yr] = data.holidays || [];
          if (Array.isArray(data.availableYears)) {
            state.holidayAvailableYears = data.availableYears.slice();
            syncHolidaysYearOptions(state.holidayAvailableYears);
          }
        }));
        rebuildHolidaysDateMap();
      }

      function getHolidayForDate(dateIso) {
        if (!dateIso) return null;
        return state.holidaysByDate[dateIso] || null;
      }

      function getHolidayStatusLabel(holiday) {
        if (holiday && holiday.isPast) return 'Passado';
        if (holiday && holiday.isOpen) return 'Aberto para atendimento';
        return 'Bloqueado';
      }

      function getHolidayScheduleDescription(holiday) {
        if (!holiday) return '';
        if (holiday.isPast) {
          return holiday.isOpen ? 'Aberto neste dia' : 'Bloqueado';
        }
        if (holiday.isOpen) {
          if (holiday.customStartTime && holiday.customEndTime) {
            return 'Aberto das ' + formatTimeDisplay(holiday.customStartTime) + ' às ' + formatTimeDisplay(holiday.customEndTime);
          }
          return 'Aberto (grade normal)';
        }
        return 'Bloqueado no link público';
      }

      async function toggleHolidayOpenState(holiday, shouldOpen, onAfterToggle) {
        if (!holiday || !holiday.date || state.holidayTogglePending[holiday.date]) return;
        state.holidayTogglePending[holiday.date] = true;
        showAlert('');
        try {
          if (shouldOpen) {
            var body = holiday.hasWeeklyRule === false ? { startTime: '08:00', endTime: '18:00' } : {};
            await apiFetch('/api/panel/holidays/' + encodeURIComponent(holiday.date) + '/open', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
            showAlert('Feriado ' + holiday.name + ' (' + formatDateBr(holiday.date) + ') aberto para atendimento.', 'ok');
          } else {
            await apiFetch('/api/panel/holidays/' + encodeURIComponent(holiday.date) + '/open', {
              method: 'DELETE'
            });
            showAlert('Feriado ' + holiday.name + ' (' + formatDateBr(holiday.date) + ') voltou para bloqueado.', 'ok');
          }
          var yearNum = Number(holiday.date.slice(0, 4));
          await ensureHolidaysLoadedForYears([yearNum], true);
          if (typeof onAfterToggle === 'function') {
            await onAfterToggle();
          }
          if (state.activeTab === 'agenda') {
            await loadAgenda();
          } else if (state.activeTab === 'availability') {
            await loadAvailability();
          } else if (state.activeTab === 'new-appointment' && typeof onAfterToggle !== 'function') {
            await loadNewConsultationSlots();
          }
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Não foi possível atualizar o feriado.', 'error');
        } finally {
          delete state.holidayTogglePending[holiday.date];
        }
      }

      function populateHolidayBannerElement(banner, holiday, options) {
        banner.textContent = '';
        var isPast = Boolean(holiday.isPast);
        var isOpen = Boolean(holiday.isOpen);
        banner.className = 'holiday-day-banner ' + (isPast ? 'is-past' : (isOpen ? 'is-open' : 'is-blocked'));

        var main = document.createElement('div');
        main.className = 'holiday-banner-main';

        var eyebrow = document.createElement('div');
        eyebrow.className = 'holiday-banner-eyebrow';
        eyebrow.textContent = 'Feriado nacional';
        main.appendChild(eyebrow);

        var head = document.createElement('div');
        head.className = 'holiday-banner-head';

        var nameEl = document.createElement('strong');
        nameEl.className = 'holiday-banner-name';
        nameEl.textContent = holiday.name;
        head.appendChild(nameEl);

        var pill = document.createElement('span');
        pill.className = 'holiday-status-pill ' + (isPast ? 'is-past' : (isOpen ? 'is-open' : 'is-blocked'));
        pill.textContent = getHolidayStatusLabel(holiday);
        head.appendChild(pill);

        main.appendChild(head);

        var sub = document.createElement('div');
        sub.className = 'holiday-banner-sub';
        sub.textContent = getHolidayScheduleDescription(holiday);
        main.appendChild(sub);

        banner.appendChild(main);

        if (!isPast) {
          var actions = document.createElement('div');
          actions.className = 'holiday-banner-actions';

          var toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = isOpen ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
          toggleBtn.textContent = isOpen ? 'Voltar para bloqueado' : 'Abrir para atendimento';
          toggleBtn.disabled = Boolean(state.holidayTogglePending[holiday.date]);
          toggleBtn.addEventListener('click', async function () {
            toggleBtn.disabled = true;
            await toggleHolidayOpenState(holiday, !isOpen, options && options.onAfterToggle);
          });
          actions.appendChild(toggleBtn);
          banner.appendChild(actions);
        }

        return banner;
      }

      function createHolidayLockIconSvg(size) {
        var ns = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('width', String(size || 10));
        svg.setAttribute('height', String(size || 10));
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('class', 'month-holiday-lock');
        svg.setAttribute('aria-hidden', 'true');
        var rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('x', '4');
        rect.setAttribute('y', '11');
        rect.setAttribute('width', '16');
        rect.setAttribute('height', '10');
        rect.setAttribute('rx', '2');
        var path = document.createElementNS(ns, 'path');
        path.setAttribute('d', 'M8 11V7a4 4 0 0 1 8 0v4');
        svg.appendChild(rect);
        svg.appendChild(path);
        return svg;
      }

      function populateHolidaySlimBar(bar, holiday, options) {
        bar.textContent = '';
        var isPast = Boolean(holiday.isPast);
        var isOpen = Boolean(holiday.isOpen);
        var extra = options && options.extraClass ? ' ' + options.extraClass : '';
        bar.className = 'holiday-slim-bar' + extra + ' ' + (isPast ? 'is-past' : (isOpen ? 'is-open' : 'is-blocked'));

        var info = document.createElement('div');
        info.className = 'holiday-slim-info';
        info.title = holiday.name + ' • ' + getHolidayStatusLabel(holiday);

        if (!isOpen && !isPast) {
          info.appendChild(createHolidayLockIconSvg(11));
        }

        var nameSpan = document.createElement('span');
        nameSpan.className = 'holiday-slim-name';
        nameSpan.textContent = holiday.name;
        info.appendChild(nameSpan);
        bar.appendChild(info);

        if (!isPast) {
          var toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'holiday-slim-btn';
          toggleBtn.textContent = isOpen ? 'Bloquear dia' : 'Abrir dia';
          toggleBtn.disabled = Boolean(state.holidayTogglePending[holiday.date]);
          toggleBtn.addEventListener('click', async function () {
            toggleBtn.disabled = true;
            await toggleHolidayOpenState(holiday, !isOpen, options && options.onAfterToggle);
          });
          bar.appendChild(toggleBtn);
        }

        return bar;
      }

      function buildHolidaySlimBar(holiday, options) {
        var bar = document.createElement('div');
        return populateHolidaySlimBar(bar, holiday, options);
      }

      function buildHolidayBanner(holiday, options) {
        var elBanner = document.createElement('div');
        return populateHolidayBannerElement(elBanner, holiday, options);
      }

      function buildAgendaTaskRow(item, options) {
        var opts = options || {};
        var row = document.createElement('div');
        row.className = 'agenda-task-row cat-' + (item.category || 'PERSONAL');
        row.style.cursor = 'pointer';

        var left = document.createElement('div');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '10px';
        left.style.minWidth = '0';
        left.style.flex = '1';

        left.appendChild(createTaskQuickCheckButton(item, opts.onUpdated));

        var info = document.createElement('div');
        info.style.minWidth = '0';
        info.style.flex = '1';

        var titleEl = document.createElement('div');
        titleEl.className = 'task-title' + (item.completed ? ' is-completed' : '');
        titleEl.style.fontWeight = '700';
        titleEl.style.fontSize = '0.88rem';
        titleEl.textContent = item.title;
        info.appendChild(titleEl);

        var metaParts = [AGENDA_CATEGORY_LABELS[item.category] || 'Pessoal'];
        metaParts.push(
          item.allDay
            ? 'Dia inteiro'
            : formatTimeRangeDisplay(item.startTime, item.endTime, ' – ')
        );
        if (item.blocksAvailability) metaParts.push('Bloqueia agenda');
        var meta = document.createElement('div');
        meta.className = 'item-meta';
        meta.style.fontSize = '0.77rem';
        meta.appendChild(document.createTextNode(metaParts.join(' • ')));
        if (item.patient && item.patient.name) {
          meta.appendChild(document.createTextNode(' • '));
          var patSpan = document.createElement('span');
          patSpan.className = 'privacy-blur';
          patSpan.textContent = item.patient.name;
          meta.appendChild(patSpan);
        }
        info.appendChild(meta);
        left.appendChild(info);

        var editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = 'Editar';
        editBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          openAgendaItemModal(item, null, opts.onUpdated);
        });

        row.appendChild(left);
        row.appendChild(editBtn);
        row.addEventListener('click', function () {
          openAgendaItemModal(item, null, opts.onUpdated);
        });
        return row;
      }

      function renderMonthSelectedDayPanel() {
        var targetIso = state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso();
        el.monthSelectedDayTitle.textContent = 'Agenda do dia • ' + formatDateBr(targetIso);
        var dayAppts = state.monthByDate[targetIso] || [];
        var dayTasks = state.monthTasksByDate[targetIso] || [];
        var dayBlocks = getBlocksForDate(targetIso);
        var holiday = getHolidayForDate(targetIso);
        var countParts = [];
        if (dayAppts.length > 0) countParts.push(dayAppts.length === 1 ? '1 sessão' : dayAppts.length + ' sessões');
        if (dayTasks.length > 0) countParts.push(dayTasks.length === 1 ? '1 tarefa' : dayTasks.length + ' tarefas');
        if (dayBlocks.all.length > 0) countParts.push(dayBlocks.all.length === 1 ? '1 bloqueio' : dayBlocks.all.length + ' bloqueios');
        var countLabel = countParts.length > 0 ? countParts.join(' · ') : 'Nenhum item agendado';
        var subParts = [formatFullDatePtFromIso(targetIso)];
        if (holiday) {
          subParts.push('Feriado: ' + holiday.name + ' • ' + getHolidayStatusLabel(holiday));
        }
        subParts.push(countLabel);
        el.monthSelectedDaySub.textContent = subParts.join(' • ');

        if (el.monthSelectedDayHoliday) {
          if (holiday) {
            populateHolidaySlimBar(el.monthSelectedDayHoliday, holiday, {
              extraClass: 'holiday-day-banner'
            });
          } else {
            el.monthSelectedDayHoliday.textContent = '';
            el.monthSelectedDayHoliday.className = 'holiday-slim-bar holiday-day-banner hidden';
          }
        }

        el.monthSelectedDayList.textContent = '';
        if (dayAppts.length === 0 && dayTasks.length === 0 && dayBlocks.all.length === 0) {
          var emptyTitle = 'Nada agendado neste dia';
          var emptySub = 'Use os botões acima para registrar uma consulta ou tarefa para esta data.';
          if (holiday && !holiday.isOpen && !holiday.isPast) {
            emptyTitle = 'Feriado bloqueado (' + holiday.name + ')';
            emptySub = 'A data está fechada no agendamento público, mas você pode abrir para atendimento acima ou criar um compromisso manual.';
          }
          var emptyFlat = document.createElement('div');
          emptyFlat.className = 'month-day-empty';
          var emptyTitleEl = document.createElement('div');
          emptyTitleEl.className = 'month-day-empty-title';
          emptyTitleEl.textContent = emptyTitle;
          var emptySubEl = document.createElement('p');
          emptySubEl.className = 'month-day-empty-sub';
          emptySubEl.textContent = emptySub;
          emptyFlat.appendChild(emptyTitleEl);
          emptyFlat.appendChild(emptySubEl);
          el.monthSelectedDayList.appendChild(emptyFlat);
          return;
        }

        dayBlocks.all.forEach(function (ov) {
          el.monthSelectedDayList.appendChild(buildListBlockRow(ov, false));
        });

        if (dayAppts.length > 0) {
          el.monthSelectedDayList.appendChild(createApptGridHeader(false));
          dayAppts.forEach(function (appt) {
            el.monthSelectedDayList.appendChild(buildAppointmentRow(appt, {
              showDate: false,
              onRefresh: loadAgenda
            }));
          });
        }

        dayTasks.forEach(function (task) {
          el.monthSelectedDayList.appendChild(buildAgendaTaskRow(task, {
            onUpdated: loadAgenda
          }));
        });
      }

      function selectMonthDay(cellIso) {
        state.monthSelectedDateIso = cellIso;
        state.agendaCursorIso = cellIso;
        el.monthGrid.querySelectorAll('.month-cell').forEach(function (cellEl) {
          var isSelected = cellEl.getAttribute('data-date-iso') === cellIso;
          cellEl.classList.toggle('selected', isSelected);
          cellEl.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        });
        renderMonthSelectedDayPanel();
      }

      function hideWaitingListSuggestions() {
        if (!el.waitingListBanner) return;
        el.waitingListBanner.textContent = '';
        el.waitingListBanner.classList.add('hidden');
      }

      function showWaitingListSuggestions(suggestions, freedSlot) {
        if (!el.waitingListBanner) return;
        if (!Array.isArray(suggestions) || suggestions.length === 0) {
          hideWaitingListSuggestions();
          return;
        }
        el.waitingListBanner.textContent = '';

        var head = document.createElement('div');
        head.className = 'waiting-list-banner-head';

        var titleBox = document.createElement('div');
        var title = document.createElement('h3');
        title.className = 'waiting-list-banner-title';
        title.textContent = 'Vaga liberada — sugestões da lista de espera';
        var sub = document.createElement('p');
        sub.className = 'waiting-list-banner-sub';
        sub.textContent = 'Horário disponível em ' + formatDateBr(freedSlot.dateIso) + ' às ' + formatTimeDisplay(freedSlot.time) + '. Deseja encaixar alguém da lista de espera?';
        titleBox.appendChild(title);
        titleBox.appendChild(sub);

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn btn-secondary btn-sm';
        closeBtn.textContent = '×';
        closeBtn.setAttribute('aria-label', 'Fechar sugestões da lista de espera');
        closeBtn.addEventListener('click', hideWaitingListSuggestions);

        head.appendChild(titleBox);
        head.appendChild(closeBtn);
        el.waitingListBanner.appendChild(head);

        var list = document.createElement('div');
        list.className = 'waiting-list-items';

        suggestions.slice(0, 6).forEach(function (item) {
          var row = document.createElement('div');
          row.className = 'waiting-list-item';

          var main = document.createElement('div');
          main.className = 'waiting-list-item-main';

          var nameLine = document.createElement('div');
          nameLine.style.fontWeight = '700';
          nameLine.style.fontSize = '0.9rem';
          var nameBlur = document.createElement('span');
          nameBlur.className = 'privacy-blur';
          nameBlur.textContent = item.name;
          nameLine.appendChild(nameBlur);

          var metaLine = document.createElement('div');
          metaLine.className = 'item-meta';
          metaLine.style.fontSize = '0.8rem';
          var phoneBlur = document.createElement('span');
          phoneBlur.className = 'privacy-blur';
          phoneBlur.textContent = formatBrPhone(extractBrPhoneDigits(item.phone));
          metaLine.appendChild(phoneBlur);
          if (item.waitingListPreference) {
            metaLine.appendChild(document.createTextNode(' • Preferência: ' + item.waitingListPreference));
          }
          if (item.preferredModality) {
            metaLine.appendChild(document.createTextNode(' • ' + (item.preferredModality === 'IN_PERSON' ? 'Presencial' : 'Online')));
          }

          main.appendChild(nameLine);
          main.appendChild(metaLine);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          if (item.whatsappUrl) {
            var waBtn = document.createElement('a');
            waBtn.className = 'btn btn-secondary btn-sm';
            waBtn.href = item.whatsappUrl;
            waBtn.target = '_blank';
            waBtn.rel = 'noopener noreferrer';
            waBtn.textContent = 'WhatsApp';
            actions.appendChild(waBtn);
          }

          var fitBtn = document.createElement('button');
          fitBtn.type = 'button';
          fitBtn.className = 'btn btn-primary btn-sm';
          fitBtn.textContent = 'Encaixar neste horário';
          fitBtn.addEventListener('click', function () {
            var fullPatient = (state.patients || []).find(function (pat) {
              return pat.id === item.id;
            }) || item;
            hideWaitingListSuggestions();
            openNewAppointmentScreen({
              date: freedSlot.dateIso,
              time: freedSlot.time,
              modality: item.preferredModality || freedSlot.modality,
              patient: fullPatient
            });
          });
          actions.appendChild(fitBtn);

          row.appendChild(main);
          row.appendChild(actions);
          list.appendChild(row);
        });

        el.waitingListBanner.appendChild(list);
        el.waitingListBanner.classList.remove('hidden');
      }

      function renderPreSessionSummary(container, summary) {
        if (!container) return;
        container.textContent = '';
        if (!summary) {
          container.classList.add('hidden');
          return;
        }

        var head = document.createElement('div');
        head.className = 'presession-head';
        var title = document.createElement('span');
        title.className = 'presession-title';
        title.textContent = 'Resumo pré-sessão';
        head.appendChild(title);
        container.appendChild(head);

        var fin = summary.financial || {};
        var finRow = document.createElement('div');
        finRow.className = 'presession-fin-row';
        var finLabel = document.createElement('span');
        finLabel.className = 'item-meta';
        finLabel.textContent = 'Situação financeira:';
        finRow.appendChild(finLabel);

        var finStatus = fin.paymentStatus || 'PENDING';
        var payBadge = document.createElement('span');
        payBadge.className = 'pay-badge pay-badge-' + finStatus;
        payBadge.textContent = PAYMENT_STATUS_LABELS[finStatus] || 'Pendente';
        finRow.appendChild(payBadge);

        if (fin.paymentMethod) {
          var methodSpan = document.createElement('span');
          methodSpan.className = 'item-meta';
          methodSpan.textContent = PAYMENT_METHOD_LABELS[fin.paymentMethod] || fin.paymentMethod;
          finRow.appendChild(methodSpan);
        }

        if (fin.priceCents !== null && fin.priceCents !== undefined) {
          var priceBlur = document.createElement('strong');
          priceBlur.className = 'privacy-blur';
          priceBlur.textContent = formatBrlFromCents(fin.priceCents);
          finRow.appendChild(priceBlur);
        }
        container.appendChild(finRow);

        var evo = summary.lastEvolution;
        var evoLabel = document.createElement('div');
        evoLabel.className = 'presession-evo-label';
        if (evo) {
          evoLabel.textContent = 'Última evolução (' + formatDateBr(evo.sessionDate) + ')';
          if (evo.title) {
            evoLabel.appendChild(document.createTextNode(' • '));
            var evoTitleBlur = document.createElement('span');
            evoTitleBlur.className = 'privacy-blur';
            evoTitleBlur.textContent = evo.title;
            evoLabel.appendChild(evoTitleBlur);
          }
          container.appendChild(evoLabel);

          var excerptEl = document.createElement('div');
          excerptEl.className = 'presession-excerpt privacy-blur';
          excerptEl.textContent = evo.excerpt || 'Sem texto registrado.';
          container.appendChild(excerptEl);
        } else {
          evoLabel.textContent = 'Última evolução: Nenhuma evolução clínica registrada ainda.';
          container.appendChild(evoLabel);
        }

        container.classList.remove('hidden');
      }

      function parseTranscriptFileContent(rawText, fileName) {
        var text = String(rawText || '').replace(/\\r\\n/g, '\\n').replace(/\\r/g, '\\n');
        var lowerName = String(fileName || '').toLowerCase();
        if (lowerName.endsWith('.vtt') || /^WEBVTT\\b/i.test(text.trim())) {
          var lines = text.split('\\n');
          var cleaned = [];
          var skippingHeader = true;
          for (var i = 0; i < lines.length; i += 1) {
            var ln = lines[i].trim();
            if (skippingHeader) {
              if (ln === '' && i > 0) {
                skippingHeader = false;
              } else if (i === 0 && /^WEBVTT/i.test(ln)) {
                continue;
              }
              continue;
            }
            if (/^NOTE\\b/i.test(ln)) continue;
            if (/^\\d{2}:\\d{2}(?::\\d{2})?\\.\\d{3}\\s*-->/.test(ln)) continue;
            if (!ln) continue;
            cleaned.push(ln);
          }
          return cleaned.join('\\n').trim();
        }
        return text.trim();
      }

      function updateTranscriptBadge(hasText) {
        if (!el.adTranscriptBadge) return;
        el.adTranscriptBadge.textContent = hasText ? 'Salva' : 'Vazia';
        el.adTranscriptBadge.className = hasText ? 'badge' : 'badge badge-warn';
      }

      function showTranscriptMsg(msg, kind) {
        if (!el.adTranscriptMsg) return;
        if (!msg) {
          el.adTranscriptMsg.textContent = '';
          el.adTranscriptMsg.className = 'alert';
          return;
        }
        el.adTranscriptMsg.textContent = msg;
        el.adTranscriptMsg.className = 'alert visible ' + (kind === 'ok' ? 'alert-ok' : 'alert-error');
      }

      function openApptDetailModal(appt, onRefreshOverride) {
        state.currentDetailAppt = appt;
        showBoxError(el.adError, '');
        renderAppointmentDetailSummary(el.adSummary, appt);
        el.adBody.textContent = '';
        el.adBody.appendChild(buildAppointmentDetailSections(appt, async function (actionRes, actionKind) {
          el.apptDetailModal.classList.add('hidden');
          if (typeof onRefreshOverride === 'function') {
            await onRefreshOverride(actionRes, actionKind);
            return;
          }
          if (state.activeTab === 'overview') {
            await loadOverview();
          } else if (state.activeTab === 'requests') {
            await loadBookingRequests();
          } else if (state.activeTab === 'patient-form' && state.currentPatientId) {
            await openPatientProfile(state.currentPatientId, state.pfPane || 'sessions');
          } else {
            await loadAgenda();
          }
        }));
        if (el.adPresession) {
          el.adPresession.textContent = '';
          var loadingMsg = document.createElement('span');
          loadingMsg.className = 'item-meta';
          loadingMsg.textContent = 'Carregando resumo pré-sessão...';
          el.adPresession.appendChild(loadingMsg);
          el.adPresession.classList.remove('hidden');
        }
        if (el.adTranscriptToggle && el.adTranscriptPanel) {
          el.adTranscriptToggle.setAttribute('aria-expanded', 'false');
          el.adTranscriptPanel.classList.add('hidden');
        }
        showTranscriptMsg('');
        if (el.adTranscriptInput) {
          el.adTranscriptInput.value = '';
          el.adTranscriptInput.disabled = true;
          el.adTranscriptInput.placeholder = 'Carregando transcrição...';
        }
        updateTranscriptBadge(Boolean(appt.hasTranscript));
        el.apptDetailModal.classList.remove('hidden');

        var reqId = ++state.apptDetailReqSeq;
        apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id))
          .then(function (data) {
            if (reqId !== state.apptDetailReqSeq || el.apptDetailModal.classList.contains('hidden')) return;
            if (data && data.appointment) {
              var prevEvo = appt.hasEvolution;
              var prevRec = appt.recurrenceGroupId;
              appt.hasEvolution = data.appointment.hasEvolution;
              appt.recurrenceGroupId = data.appointment.recurrenceGroupId;
              state.currentDetailAppt = data.appointment;
              if (prevEvo !== data.appointment.hasEvolution || prevRec !== data.appointment.recurrenceGroupId) {
                renderAppointmentDetailSummary(el.adSummary, data.appointment);
                el.adBody.textContent = '';
                el.adBody.appendChild(buildAppointmentDetailSections(data.appointment, async function (actionRes, actionKind) {
                  el.apptDetailModal.classList.add('hidden');
                  if (typeof onRefreshOverride === 'function') {
                    await onRefreshOverride(actionRes, actionKind);
                    return;
                  }
                  if (state.activeTab === 'overview') {
                    await loadOverview();
                  } else if (state.activeTab === 'requests') {
                    await loadBookingRequests();
                  } else if (state.activeTab === 'patient-form' && state.currentPatientId) {
                    await openPatientProfile(state.currentPatientId, state.pfPane || 'sessions');
                  } else {
                    await loadAgenda();
                  }
                }));
              }
            }
            renderPreSessionSummary(el.adPresession, data && data.preSessionSummary);
            if (el.adTranscriptInput) {
              var loadedTranscript = (data && data.sessionTranscript) || '';
              el.adTranscriptInput.value = loadedTranscript;
              el.adTranscriptInput.disabled = false;
              el.adTranscriptInput.placeholder = 'Cole aqui a transcrição ou notas brutas desta sessão...';
              updateTranscriptBadge(Boolean(loadedTranscript.trim()));
            }
          })
          .catch(function () {
            if (reqId !== state.apptDetailReqSeq) return;
            if (el.adPresession) {
              el.adPresession.textContent = '';
              el.adPresession.classList.add('hidden');
            }
            if (el.adTranscriptInput) {
              el.adTranscriptInput.disabled = false;
              el.adTranscriptInput.placeholder = 'Cole aqui a transcrição ou notas brutas desta sessão...';
            }
          });
      }

      function isDesktopMousePointer(ev) {
        return Boolean(ev && ev.button === 0 && ev.pointerType === 'mouse' && window.innerWidth > 640);
      }

      function snapMinutes(mins, step) {
        var s = step || 15;
        return Math.round(mins / s) * s;
      }

      function snapMinutes15(mins) {
        return snapMinutes(mins, 15);
      }

      function getSnapStep(ev) {
        return (ev && ev.altKey) ? 5 : 15;
      }

      function getClickedSlotTime(slotEl, hourVal, maxEndHour, ev) {
        var rect = slotEl.getBoundingClientRect();
        var relY = rect.height > 0 ? Math.max(0, Math.min(rect.height, ev.clientY - rect.top)) : 0;
        var rawMin = hourVal * 60 + (relY / (rect.height || 60)) * 60;
        var step = getSnapStep(ev);
        var snappedMin = Math.max(hourVal * 60, Math.min(maxEndHour * 60 - 15, snapMinutes(rawMin, step)));
        return minsToTime(snappedMin);
      }

      function attachTimelineEventInteractions(box, evLayout, config) {
        if (!box || !config || !config.colEl) return;
        var kind = evLayout.kind;
        var data = evLayout.data;
        var canInteract = kind === 'task'
          ? !data.allDay
          : (data.status === 'PENDING' || data.status === 'CONFIRMED');
        if (!canInteract) return;

        box.classList.add('is-draggable');
        var minBound = config.startHour * 60;
        var maxBound = config.endHour * 60;
        var pxPerHour = config.pxPerHour;
        var origStartMin = evLayout.startMin;
        var origEndMin = Math.max(origStartMin + 15, evLayout.endMin);
        var durationMin = Math.max(15, origEndMin - origStartMin);

        async function commitMoveOrResize(targetDateIso, newStartMin, newEndMin) {
          var sStr = minsToTime(newStartMin);
          var eStr = minsToTime(newEndMin);
          if (kind === 'task') {
            try {
              await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(data.id), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  date: targetDateIso,
                  startTime: sStr,
                  endTime: eStr
                })
              });
              state.agendaCursorIso = targetDateIso;
              showAlert('Compromisso atualizado para ' + formatDateBr(targetDateIso) + ' · ' + formatTimeRangeDisplay(sStr, eStr, ' – ') + '.', 'ok');
              await config.onRefresh();
            } catch (err) {
              showAlert((err && err.message) || 'Não foi possível mover o compromisso.', 'error');
              await config.onRefresh();
            }
            return;
          }

          if (data.recurrenceGroupId) {
            openRescheduleModal(data, config.onRefresh, {
              date: targetDateIso,
              time: sStr,
              endTime: eStr
            });
            return;
          }

          try {
            await apiFetch('/api/panel/appointments/' + encodeURIComponent(data.id) + '/reschedule', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                date: targetDateIso,
                time: sStr,
                endTime: eStr,
                durationMinutes: newEndMin - newStartMin,
                scope: 'SINGLE'
              })
            });
            state.agendaCursorIso = targetDateIso;
            showAlert('Consulta atualizada para ' + formatDateBr(targetDateIso) + ' · ' + formatTimeRangeDisplay(sStr, eStr, ' – ') + '.', 'ok');
            await config.onRefresh();
          } catch (err) {
            showAlert((err && err.message) || 'Não foi possível atualizar a consulta.', 'error');
            await config.onRefresh();
          }
        }

        // Bottom-edge resize handle (15-min default / 5-min Alt snap, min 15 min)
        var handle = document.createElement('div');
        handle.className = 'timeline-resize-handle';
        handle.title = 'Arraste para ajustar a duração (Alt para 5 min)';
        handle.setAttribute('aria-hidden', 'true');
        handle.addEventListener('click', function (ev) {
          ev.stopPropagation();
        });
        handle.addEventListener('pointerdown', function (ev) {
          if (!isDesktopMousePointer(ev)) return;
          ev.stopPropagation();
          ev.preventDefault();

          var startY = ev.clientY;
          var lastClientY = startY;
          var origHeight = parseFloat(box.style.height) || ((origEndMin - origStartMin) / 60) * pxPerHour;
          var active = false;
          var currentEndMin = origEndMin;
          var badge = null;

          function updateResize(clientY, altKey) {
            var step = altKey ? 5 : 15;
            var rawEndMin = origEndMin + ((clientY - startY) / pxPerHour) * 60;
            var maxEndAllowed = Math.min(maxBound, origStartMin + 240);
            currentEndMin = Math.max(origStartMin + 15, Math.min(maxEndAllowed, snapMinutes(rawEndMin, step)));
            var newHeight = Math.max(16, ((currentEndMin - origStartMin) / 60) * pxPerHour - 2);
            box.style.height = newHeight.toFixed(1) + 'px';
            if (badge) {
              badge.textContent = formatTimeRangeDisplay(minsToTime(origStartMin), minsToTime(currentEndMin), ' – ');
            }
          }

          function onMove(moveEv) {
            lastClientY = moveEv.clientY;
            var dy = moveEv.clientY - startY;
            if (!active && Math.abs(dy) < 4) return;
            if (!active) {
              active = true;
              box.classList.add('is-resizing');
              badge = document.createElement('span');
              badge.className = 'timeline-resize-badge';
              box.appendChild(badge);
            }
            updateResize(moveEv.clientY, moveEv.altKey);
          }

          function onKeyToggle(keyEv) {
            if (!active || keyEv.key !== 'Alt') return;
            updateResize(lastClientY, keyEv.altKey);
          }

          function cleanup() {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('keydown', onKeyToggle);
            window.removeEventListener('keyup', onKeyToggle);
            box.classList.remove('is-resizing');
            if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
          }

          function onCancel() {
            cleanup();
            box.style.height = origHeight.toFixed(1) + 'px';
          }

          function onUp() {
            cleanup();
            if (!active) return;
            state.suppressNextTimelineClickUntil = Date.now() + 260;
            if (currentEndMin === origEndMin) {
              box.style.height = origHeight.toFixed(1) + 'px';
              return;
            }
            commitMoveOrResize(config.dateIso, origStartMin, currentEndMin);
          }

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('keydown', onKeyToggle);
          window.addEventListener('keyup', onKeyToggle);
        });
        box.appendChild(handle);

        // Drag card to move (15-min default / 5-min Alt snap, preserving exact duration)
        box.addEventListener('pointerdown', function (ev) {
          if (!isDesktopMousePointer(ev)) return;
          if (ev.target && ev.target.closest && (ev.target.closest('.timeline-resize-handle') || ev.target.closest('.task-quick-check'))) {
            return;
          }
          var startX = ev.clientX;
          var startY = ev.clientY;
          var lastClientX = startX;
          var lastClientY = startY;
          var active = false;
          var targetDateIso = config.dateIso;
          var targetCol = config.colEl;
          var newStartMin = origStartMin;
          var ghost = null;
          var allCols = (config.allowHorizontal && config.containerEl)
            ? Array.from(config.containerEl.querySelectorAll('.timeline-col[data-date-iso]'))
            : [config.colEl];

          function clearDropTargets() {
            allCols.forEach(function (c) { c.classList.remove('is-drop-target'); });
          }

          function updateGhost(clientX, clientY, altKey) {
            var step = altKey ? 5 : 15;
            var rawStartMin = origStartMin + ((clientY - startY) / pxPerHour) * 60;
            newStartMin = Math.max(minBound, Math.min(maxBound - durationMin, snapMinutes(rawStartMin, step)));
            var newEndMin = newStartMin + durationMin;

            if (config.allowHorizontal) {
              var matchedCol = targetCol;
              for (var ci = 0; ci < allCols.length; ci += 1) {
                var r = allCols[ci].getBoundingClientRect();
                if (clientX >= r.left && clientX <= r.right) {
                  matchedCol = allCols[ci];
                  break;
                }
              }
              if (matchedCol && matchedCol !== targetCol) {
                targetCol = matchedCol;
                targetDateIso = matchedCol.getAttribute('data-date-iso') || config.dateIso;
              }
            }

            clearDropTargets();
            if (targetCol) {
              targetCol.classList.add('is-drop-target');
              if (ghost && ghost.parentNode !== targetCol) {
                targetCol.appendChild(ghost);
              }
            }
            if (ghost) {
              var topPx = ((newStartMin - minBound) / 60) * pxPerHour;
              var hPx = Math.max(24, (durationMin / 60) * pxPerHour - 2);
              ghost.style.top = topPx.toFixed(1) + 'px';
              ghost.style.height = hPx.toFixed(1) + 'px';
              ghost.textContent = '';
              var gTime = document.createElement('div');
              gTime.textContent = formatTimeRangeDisplay(minsToTime(newStartMin), minsToTime(newEndMin), ' – ');
              var gName = document.createElement('div');
              gName.className = 'privacy-blur';
              gName.style.fontWeight = '600';
              gName.style.whiteSpace = 'nowrap';
              gName.style.overflow = 'hidden';
              gName.style.textOverflow = 'ellipsis';
              gName.textContent = kind === 'task' ? data.title : ((data.patient && data.patient.name) || 'Paciente');
              ghost.appendChild(gTime);
              ghost.appendChild(gName);
            }
          }

          function onMove(moveEv) {
            lastClientX = moveEv.clientX;
            lastClientY = moveEv.clientY;
            var dx = moveEv.clientX - startX;
            var dy = moveEv.clientY - startY;
            if (!active && Math.hypot(dx, dy) < 6) return;
            if (!active) {
              active = true;
              box.classList.add('is-dragging-source');
              ghost = document.createElement('div');
              ghost.className = 'timeline-drag-ghost';
            }
            updateGhost(moveEv.clientX, moveEv.clientY, moveEv.altKey);
          }

          function onKeyToggle(keyEv) {
            if (!active || keyEv.key !== 'Alt') return;
            updateGhost(lastClientX, lastClientY, keyEv.altKey);
          }

          function cleanup() {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('keydown', onKeyToggle);
            window.removeEventListener('keyup', onKeyToggle);
            box.classList.remove('is-dragging-source');
            clearDropTargets();
            if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
          }

          function onCancel() {
            cleanup();
          }

          function onUp() {
            cleanup();
            if (!active) return;
            state.suppressNextTimelineClickUntil = Date.now() + 260;
            if (targetDateIso === config.dateIso && newStartMin === origStartMin) {
              return;
            }
            commitMoveOrResize(targetDateIso, newStartMin, newStartMin + durationMin);
          }

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('keydown', onKeyToggle);
          window.addEventListener('keyup', onKeyToggle);
        });
      }

      function attachTimelineColumnDragCreate(colEl, dateIso, startHour, endHour, pxPerHour) {
        if (!colEl) return;
        var minBound = startHour * 60;
        var maxBound = endHour * 60;

        colEl.addEventListener('pointerdown', function (ev) {
          if (!isDesktopMousePointer(ev)) return;
          if (!ev.target || !ev.target.classList || !ev.target.classList.contains('timeline-hour-slot')) {
            return;
          }
          ev.preventDefault();
          closeSlotQuickMenu();
          var startRect = colEl.getBoundingClientRect();
          var startY = ev.clientY;
          var lastClientY = startY;
          var rawAnchor = minBound + ((startY - startRect.top) / pxPerHour) * 60;
          var anchorMin = Math.max(minBound, Math.min(maxBound - 15, snapMinutes(rawAnchor, getSnapStep(ev))));
          var active = false;
          var finished = false;
          var selStart = anchorMin;
          var selEnd = Math.min(maxBound, anchorMin + 60);
          var preview = null;

          function updateSelection(clientY, altKey) {
            var curRect = colEl.getBoundingClientRect();
            var step = altKey ? 5 : 15;
            var effectiveAnchor = Math.max(minBound, Math.min(maxBound - 15, snapMinutes(rawAnchor, step)));
            var curRaw = minBound + ((clientY - curRect.top) / pxPerHour) * 60;
            var curSnap = Math.max(minBound, Math.min(maxBound, snapMinutes(curRaw, step)));
            if (curSnap >= effectiveAnchor) {
              selStart = effectiveAnchor;
              selEnd = Math.max(selStart + 15, Math.min(maxBound, curSnap));
            } else {
              selStart = Math.max(minBound, curSnap);
              selEnd = Math.max(selStart + 15, Math.min(maxBound, effectiveAnchor + 15));
            }
            if (preview) {
              var topPx = ((selStart - minBound) / 60) * pxPerHour;
              var hPx = Math.max(18, ((selEnd - selStart) / 60) * pxPerHour - 2);
              preview.style.top = topPx.toFixed(1) + 'px';
              preview.style.height = hPx.toFixed(1) + 'px';
              preview.textContent = formatTimeRangeDisplay(minsToTime(selStart), minsToTime(selEnd), ' – ');
            }
          }

          function onMove(moveEv) {
            if (finished) return;
            lastClientY = moveEv.clientY;
            if (!active && Math.abs(moveEv.clientY - startY) < 6) return;
            if (!active) {
              active = true;
              preview = document.createElement('div');
              preview.className = 'timeline-create-preview';
              colEl.appendChild(preview);
            }
            updateSelection(moveEv.clientY, moveEv.altKey);
          }

          function removeWindowListeners() {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('mouseup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('keydown', onKeyToggle);
            window.removeEventListener('keyup', onKeyToggle);
          }

          function onKeyToggle(keyEv) {
            if (finished) return;
            if (keyEv.type === 'keydown' && keyEv.key === 'Escape') {
              onCancel();
              return;
            }
            if (!active || keyEv.key !== 'Alt') return;
            updateSelection(lastClientY, keyEv.altKey);
          }

          function onCancel() {
            if (finished) return;
            finished = true;
            removeWindowListeners();
            if (preview && preview.parentNode) preview.parentNode.removeChild(preview);
          }

          function onUp(upEv) {
            if (finished) return;
            finished = true;
            removeWindowListeners();
            if (!active) {
              if (preview && preview.parentNode) preview.parentNode.removeChild(preview);
              return;
            }
            if (preview) state.activeDragSelectionEl = preview;
            state.suppressNextTimelineClickUntil = Date.now() + 300;
            openSlotQuickMenu(colEl, dateIso, minsToTime(selStart), minsToTime(selEnd), {
              clientX: upEv.clientX,
              clientY: upEv.clientY
            });
          }

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('mouseup', onUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('keydown', onKeyToggle);
          window.addEventListener('keyup', onKeyToggle);
        });
      }

      function buildTimelineEventNode(evLayout, startHour, endHour, pxPerHour, onRefresh, interactionOpts) {
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        var durationMin = Math.max(15, evLayout.endMin - evLayout.startMin);
        var clampedStart = Math.max(minBound, Math.min(maxBound - 15, evLayout.startMin));
        var clampedEnd = Math.min(maxBound, Math.max(clampedStart + 15, evLayout.endMin));
        var topPx = ((clampedStart - minBound) / 60) * pxPerHour;
        var heightPx = Math.max(22, ((clampedEnd - clampedStart) / 60) * pxPerHour - 2);
        var density = (durationMin <= 35 || heightPx < 36)
          ? 'short'
          : ((durationMin <= 55 || heightPx < 54) ? 'medium' : 'long');
        var widthPct = 100 / Math.max(1, evLayout.colCount);
        var leftPct = evLayout.colIndex * widthPct;

        var box = document.createElement('button');
        box.type = 'button';
        box.style.top = topPx.toFixed(1) + 'px';
        box.style.height = heightPx.toFixed(1) + 'px';
        box.style.left = 'calc(' + leftPct.toFixed(2) + '% + 2px)';
        box.style.width = 'calc(' + widthPct.toFixed(2) + '% - 4px)';

        if (evLayout.kind === 'session') {
          var appt = evLayout.data;
          var modalityLabel = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
          var statusLabel = STATUS_LABELS[appt.status] || appt.status;
          var timeRangeTxt = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
          var patientNameTxt = (appt.patient && appt.patient.name) ? appt.patient.name : 'Paciente';
          var payLabel = PAYMENT_STATUS_LABELS[appt.paymentStatus || 'PENDING'] || 'Pendente';

          box.className = 'timeline-event timeline-event-' + density + ' status-' + appt.status;
          box.title = timeRangeTxt + ' · ' + patientNameTxt + ' · ' + modalityLabel + ' · ' + statusLabel + (appt.status !== 'CANCELLED' ? ' · ' + payLabel : '');

          if (density === 'short') {
            var sRow = document.createElement('div');
            sRow.className = 'timeline-ev-short-row';
            var sInline = document.createElement('div');
            sInline.className = 'timeline-ev-inline';
            var sTimeSpan = document.createElement('span');
            sTimeSpan.className = 'timeline-ev-inline-time';
            sTimeSpan.textContent = formatTimeDisplay(appt.time);
            var sNameSpan = document.createElement('strong');
            sNameSpan.className = 'privacy-blur';
            sNameSpan.textContent = patientNameTxt;
            sInline.appendChild(sTimeSpan);
            sInline.appendChild(sNameSpan);
            sRow.appendChild(sInline);
            if (appt.status !== 'CANCELLED') {
              var spDot = document.createElement('span');
              spDot.className = 'pay-dot pay-dot-' + (appt.paymentStatus || 'PENDING');
              spDot.setAttribute('aria-hidden', 'true');
              sRow.appendChild(spDot);
            }
            box.appendChild(sRow);
          } else if (density === 'medium') {
            var mTop = document.createElement('div');
            mTop.className = 'timeline-ev-primary-row';
            var mTitle = document.createElement('div');
            mTitle.className = 'timeline-ev-title privacy-blur';
            mTitle.textContent = patientNameTxt;
            mTop.appendChild(mTitle);
            if (appt.status !== 'CANCELLED') {
              var mpDot = document.createElement('span');
              mpDot.className = 'pay-dot pay-dot-' + (appt.paymentStatus || 'PENDING');
              mpDot.setAttribute('aria-hidden', 'true');
              mTop.appendChild(mpDot);
            }
            box.appendChild(mTop);

            var mMeta = document.createElement('div');
            mMeta.className = 'timeline-ev-meta';
            mMeta.appendChild(document.createTextNode(timeRangeTxt + ' · ' + modalityLabel));
            if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
              mMeta.appendChild(createEvoPendingBadge());
            }
            box.appendChild(mMeta);
          } else {
            var head = document.createElement('div');
            head.className = 'timeline-ev-head';
            var timeTxt = document.createElement('span');
            timeTxt.textContent = timeRangeTxt;
            head.appendChild(timeTxt);
            if (appt.status !== 'CANCELLED') {
              var pDot = document.createElement('span');
              pDot.className = 'pay-dot pay-dot-' + (appt.paymentStatus || 'PENDING');
              pDot.setAttribute('aria-hidden', 'true');
              head.appendChild(pDot);
            }
            box.appendChild(head);

            var titleEl = document.createElement('div');
            titleEl.className = 'timeline-ev-title privacy-blur';
            titleEl.textContent = patientNameTxt;
            box.appendChild(titleEl);

            var metaEl = document.createElement('div');
            metaEl.className = 'timeline-ev-meta';
            metaEl.appendChild(document.createTextNode(modalityLabel + ' · ' + statusLabel));
            if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
              metaEl.appendChild(createEvoPendingBadge());
            }
            box.appendChild(metaEl);
          }

          box.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (Date.now() < state.suppressNextTimelineClickUntil) return;
            openApptDetailModal(appt, onRefresh);
          });
        } else {
          var task = evLayout.data;
          var taskTimeTxt = formatTimeRangeDisplay(task.startTime, task.endTime, ' – ');
          var taskCatTxt = (AGENDA_CATEGORY_LABELS[task.category] || 'Pessoal') + (task.blocksAvailability ? ' · Bloqueia' : '');

          box.className = 'timeline-event timeline-event-' + density + ' is-task cat-' + (task.category || 'PERSONAL') + (task.completed ? ' is-completed' : '');
          box.title = taskTimeTxt + ' · ' + task.title + ' · ' + taskCatTxt + (task.completed ? ' · Concluída' : '');

          if (density === 'short') {
            var tsRow = document.createElement('div');
            tsRow.className = 'timeline-ev-short-row';
            var tsInline = document.createElement('div');
            tsInline.className = 'timeline-ev-inline';
            var tsTime = document.createElement('span');
            tsTime.className = 'timeline-ev-inline-time';
            tsTime.textContent = formatTimeDisplay(task.startTime);
            var tsName = document.createElement('strong');
            tsName.className = 'pill-title task-title' + (task.completed ? ' is-completed' : '');
            tsName.textContent = task.title;
            tsInline.appendChild(tsTime);
            tsInline.appendChild(tsName);
            tsRow.appendChild(tsInline);
            tsRow.appendChild(createTaskQuickCheckButton(task, onRefresh));
            box.appendChild(tsRow);
          } else if (density === 'medium') {
            var tmRow = document.createElement('div');
            tmRow.className = 'timeline-ev-primary-row';
            var tmTitle = document.createElement('div');
            tmTitle.className = 'timeline-ev-title pill-title task-title' + (task.completed ? ' is-completed' : '');
            tmTitle.textContent = task.title;
            tmRow.appendChild(tmTitle);
            tmRow.appendChild(createTaskQuickCheckButton(task, onRefresh));
            box.appendChild(tmRow);

            var tmMeta = document.createElement('div');
            tmMeta.className = 'timeline-ev-meta';
            tmMeta.textContent = taskTimeTxt + ' · ' + taskCatTxt;
            box.appendChild(tmMeta);
          } else {
            var tHead = document.createElement('div');
            tHead.className = 'timeline-ev-head';
            var tTime = document.createElement('span');
            tTime.textContent = taskTimeTxt;
            tHead.appendChild(tTime);
            tHead.appendChild(createTaskQuickCheckButton(task, onRefresh));
            box.appendChild(tHead);

            var tTitle = document.createElement('div');
            tTitle.className = 'timeline-ev-title pill-title task-title' + (task.completed ? ' is-completed' : '');
            tTitle.textContent = task.title;
            box.appendChild(tTitle);

            var tMeta = document.createElement('div');
            tMeta.className = 'timeline-ev-meta';
            tMeta.textContent = taskCatTxt;
            box.appendChild(tMeta);
          }

          box.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (Date.now() < state.suppressNextTimelineClickUntil) return;
            openAgendaItemModal(task, null, onRefresh);
          });
        }

        if (interactionOpts && interactionOpts.colEl) {
          attachTimelineEventInteractions(box, evLayout, {
            colEl: interactionOpts.colEl,
            containerEl: interactionOpts.containerEl,
            dateIso: interactionOpts.dateIso,
            startHour: startHour,
            endHour: endHour,
            pxPerHour: pxPerHour,
            allowHorizontal: Boolean(interactionOpts.allowHorizontal),
            onRefresh: onRefresh
          });
        }

        return box;
      }

      function expandAgendaItemsByDate(items, rangeStartIso, rangeEndIso) {
        var map = {};
        (items || []).forEach(function (item) {
          var sIso = item.dateIso;
          var eIso = item.endDateIso || item.dateIso;
          if (!sIso) return;
          var cur = sIso < rangeStartIso ? rangeStartIso : sIso;
          var end = eIso > rangeEndIso ? rangeEndIso : eIso;
          var guard = 0;
          while (cur <= end && guard < 90) {
            if (!map[cur]) map[cur] = [];
            map[cur].push(item);
            cur = addDaysIso(cur, 1);
            guard += 1;
          }
        });
        return map;
      }

      function getBlocksForDate(dateIso) {
        var norm = String(dateIso || '').slice(0, 10);
        var all = (state.agendaBlockOverrides || []).filter(function (ov) {
          return ov && ov.type === 'BLOCK' && String(ov.date || '').slice(0, 10) === norm;
        });
        var fullDay = all.filter(function (ov) { return !ov.startTime || !ov.endTime; });
        var partial = all.filter(function (ov) { return Boolean(ov.startTime && ov.endTime); });
        return { all: all, fullDay: fullDay, partial: partial };
      }

      function formatBlockLabel(ov) {
        return ov && ov.reason ? ('Bloqueado — ' + ov.reason) : 'Bloqueado';
      }

      function createLockSvgIcon() {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '12');
        svg.setAttribute('height', '12');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        var rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', '3');
        rect.setAttribute('y', '11');
        rect.setAttribute('width', '18');
        rect.setAttribute('height', '11');
        rect.setAttribute('rx', '2');
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M7 11V7a5 5 0 0 1 10 0v4');
        svg.appendChild(rect);
        svg.appendChild(path);
        return svg;
      }

      function updateBlockEditTimeVisibility() {
        if (!el.beTimeRow || !el.beAllDay) return;
        el.beTimeRow.classList.toggle('hidden', Boolean(el.beAllDay.checked));
      }

      function getIsoWeekdayFromDateIso(dateIso) {
        var parts = String(dateIso || '').split('-');
        if (parts.length !== 3) return 1;
        var dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
        var jsDay = dt.getUTCDay();
        return jsDay === 0 ? 7 : jsDay;
      }

      function getOpenIntervalsForDate(dateIso, rules, overrides) {
        var norm = String(dateIso || '').slice(0, 10);
        var isoWd = getIsoWeekdayFromDateIso(norm);
        var raw = [];
        (rules || []).forEach(function (r) {
          if (!r || r.isActive === false || Number(r.dayOfWeek) !== isoWd) return;
          var s = toMins(r.startTime);
          var e = toMins(r.endTime);
          if (s !== null && e !== null && e > s) raw.push([s, e]);
        });
        (overrides || []).forEach(function (ov) {
          if (!ov || ov.type !== 'OPEN' || String(ov.date || '').slice(0, 10) !== norm) return;
          if (ov.startTime && ov.endTime) {
            var s = toMins(ov.startTime);
            var e = toMins(ov.endTime);
            if (s !== null && e !== null && e > s) raw.push([s, e]);
          }
        });
        if (raw.length === 0) return [];
        raw.sort(function (a, b) { return a[0] - b[0]; });
        var merged = [raw[0]];
        for (var i = 1; i < raw.length; i += 1) {
          var prev = merged[merged.length - 1];
          var cur = raw[i];
          if (cur[0] <= prev[1]) {
            prev[1] = Math.max(prev[1], cur[1]);
          } else {
            merged.push(cur);
          }
        }
        return merged.map(function (pair) { return { startMin: pair[0], endMin: pair[1] }; });
      }

      function getOffHoursIntervalsForDate(dateIso, rules, overrides) {
        var open = getOpenIntervalsForDate(dateIso, rules, overrides);
        if (open.length === 0) return [{ startMin: 0, endMin: 1440 }];
        var off = [];
        var cursor = 0;
        open.forEach(function (seg) {
          if (seg.startMin > cursor) {
            off.push({ startMin: cursor, endMin: seg.startMin });
          }
          cursor = Math.max(cursor, seg.endMin);
        });
        if (cursor < 1440) {
          off.push({ startMin: cursor, endMin: 1440 });
        }
        return off;
      }

      function isOffWorkDay(dateIso, rules, overrides) {
        var activeRules = (rules || []).filter(function (r) { return r && r.isActive !== false; });
        if (activeRules.length === 0) return false;
        return getOpenIntervalsForDate(dateIso, rules, overrides).length === 0;
      }

      function appendTimelineOffHoursBands(colEl, dateIso, rules, overrides, startHour, endHour, pxPerHour) {
        var activeRules = (rules || []).filter(function (r) { return r && r.isActive !== false; });
        if (activeRules.length === 0) return;
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        var offIntervals = getOffHoursIntervalsForDate(dateIso, rules, overrides);
        offIntervals.forEach(function (seg) {
          var cs = Math.max(minBound, seg.startMin);
          var ce = Math.min(maxBound, seg.endMin);
          if (ce <= cs) return;
          var band = document.createElement('div');
          band.className = 'timeline-offhours-band';
          band.setAttribute('aria-hidden', 'true');
          band.style.top = (((cs - minBound) / 60) * pxPerHour).toFixed(1) + 'px';
          band.style.height = (((ce - cs) / 60) * pxPerHour).toFixed(1) + 'px';
          colEl.appendChild(band);
        });
      }

      function scrollTimelineToSmartPosition(scrollEl, dateIsos, rules, pxPerHour, scrollKey) {
        if (!scrollEl || !scrollKey || state.lastTimelineAutoScrollKey === scrollKey) return;
        state.lastTimelineAutoScrollKey = scrollKey;

        var activeRules = (rules || []).filter(function (r) { return r && r.isActive !== false; });
        var visibleWeekdays = {};
        (dateIsos || []).forEach(function (d) { visibleWeekdays[getIsoWeekdayFromDateIso(d)] = true; });
        var visibleRules = activeRules.filter(function (r) { return visibleWeekdays[Number(r.dayOfWeek)]; });
        var refRules = visibleRules.length > 0 ? visibleRules : activeRules;

        var earliestStart = null;
        var latestEnd = null;
        refRules.forEach(function (r) {
          var s = toMins(r.startTime);
          var e = toMins(r.endTime);
          if (s !== null && (earliestStart === null || s < earliestStart)) earliestStart = s;
          if (e !== null && (latestEnd === null || e > latestEnd)) latestEnd = e;
        });
        if (earliestStart === null) earliestStart = 8 * 60;
        if (latestEnd === null) latestEnd = 18 * 60;

        var todayIso = getLocalTodayIso();
        var now = new Date();
        var nowMins = now.getHours() * 60 + now.getMinutes();
        var isTodayVisible = (dateIsos || []).indexOf(todayIso) >= 0;
        var anchorMin = (isTodayVisible && nowMins >= earliestStart && nowMins <= latestEnd)
          ? nowMins
          : earliestStart;
        var targetMin = Math.max(0, Math.min(20 * 60, anchorMin - 60));

        requestAnimationFrame(function () {
          scrollEl.scrollTop = Math.round((targetMin / 60) * pxPerHour);
        });
      }

      function openBlockEditModal(ov) {
        if (!ov || !el.blockEditModal) return;
        state.editingBlockOverride = ov;
        showBoxError(el.beError, '');
        if (el.beModalTitle) el.beModalTitle.textContent = 'Bloqueio de agenda';
        if (el.beDeleteBtn) el.beDeleteBtn.classList.remove('hidden');
        if (el.beFitBtn) el.beFitBtn.classList.remove('hidden');
        if (el.beSaveBtn) el.beSaveBtn.textContent = 'Salvar alterações';
        var ovDate = String(ov.date || '').slice(0, 10);
        setDateIso(el.beDate, ovDate, false);
        var isAllDay = !ov.startTime || !ov.endTime;
        if (el.beAllDay) el.beAllDay.checked = isAllDay;
        setTimeInputValue(el.beStart, ov.startTime || '12:00');
        setTimeInputValue(el.beEnd, ov.endTime || '13:00');
        if (el.beReason) el.beReason.value = ov.reason || '';
        updateBlockEditTimeVisibility();
        el.blockEditModal.classList.remove('hidden');
      }

      function openBlockCreateModal(dateIso, startTime, endTime) {
        if (!el.blockEditModal) return;
        state.editingBlockOverride = null;
        showBoxError(el.beError, '');
        if (el.beModalTitle) el.beModalTitle.textContent = 'Bloquear período';
        if (el.beDeleteBtn) el.beDeleteBtn.classList.add('hidden');
        if (el.beFitBtn) el.beFitBtn.classList.add('hidden');
        if (el.beSaveBtn) el.beSaveBtn.textContent = 'Salvar bloqueio';
        setDateIso(el.beDate, dateIso || getLocalTodayIso(), false);
        var hasRange = Boolean(startTime && endTime);
        if (el.beAllDay) el.beAllDay.checked = !hasRange;
        setTimeInputValue(el.beStart, startTime || '12:00');
        setTimeInputValue(el.beEnd, endTime || '13:00');
        if (el.beReason) el.beReason.value = '';
        updateBlockEditTimeVisibility();
        el.blockEditModal.classList.remove('hidden');
      }

      function buildTimelineBlockElement(ov, startHour, endHour, pxPerHour) {
        var sMins = toMins(ov.startTime);
        var eMins = toMins(ov.endTime);
        if (sMins === null || eMins === null || eMins <= sMins) return null;
        var minBoundary = startHour * 60;
        var maxBoundary = endHour * 60;
        var clippedStart = Math.max(minBoundary, sMins);
        var clippedEnd = Math.min(maxBoundary, eMins);
        if (clippedEnd <= clippedStart) return null;
        var topPx = ((clippedStart - minBoundary) / 60) * pxPerHour;
        var heightPx = Math.max(22, ((clippedEnd - clippedStart) / 60) * pxPerHour);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'timeline-block-event';
        btn.style.top = topPx.toFixed(1) + 'px';
        btn.style.height = heightPx.toFixed(1) + 'px';
        var timeRange = formatTimeRangeDisplay(ov.startTime, ov.endTime, '–');
        var labelTxt = formatBlockLabel(ov);
        btn.title = labelTxt + ' (' + timeRange + ') · Clique para editar ou encaixar consulta';

        var titleSpan = document.createElement('div');
        titleSpan.style.fontWeight = '700';
        titleSpan.style.whiteSpace = 'nowrap';
        titleSpan.style.overflow = 'hidden';
        titleSpan.style.textOverflow = 'ellipsis';
        titleSpan.style.display = 'flex';
        titleSpan.style.alignItems = 'center';
        titleSpan.style.gap = '4px';
        titleSpan.appendChild(createLockSvgIcon());
        var labelTextNode = document.createElement('span');
        labelTextNode.textContent = labelTxt;
        titleSpan.appendChild(labelTextNode);
        btn.appendChild(titleSpan);

        if (heightPx >= 34) {
          var subSpan = document.createElement('div');
          subSpan.style.fontSize = '0.68rem';
          subSpan.style.opacity = '0.86';
          subSpan.textContent = timeRange;
          btn.appendChild(subSpan);
        }

        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (Date.now() < state.suppressNextTimelineClickUntil) return;
          openBlockEditModal(ov);
        });
        return btn;
      }

      function buildAllDayBlockChip(ov) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'agenda-block-allday-chip';
        var label = formatBlockLabel(ov);
        btn.title = label + ' · Clique para editar ou encaixar consulta';
        btn.appendChild(createLockSvgIcon());
        var span = document.createElement('span');
        span.style.overflow = 'hidden';
        span.style.textOverflow = 'ellipsis';
        span.style.whiteSpace = 'nowrap';
        span.textContent = label;
        btn.appendChild(span);
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          openBlockEditModal(ov);
        });
        return btn;
      }

      function buildListBlockRow(ovOrHoliday, isHoliday) {
        var row = document.createElement('div');
        row.className = 'list-block-row' + (isHoliday ? ' is-holiday' : '');

        var left = document.createElement('div');
        left.style.display = 'flex';
        left.style.flexDirection = 'column';
        left.style.gap = '2px';

        var topLine = document.createElement('div');
        topLine.style.display = 'flex';
        topLine.style.alignItems = 'center';
        topLine.style.gap = '8px';
        topLine.style.flexWrap = 'wrap';

        var badge = document.createElement('span');
        badge.className = isHoliday ? 'badge badge-warn' : 'badge';
        badge.textContent = isHoliday ? 'Feriado bloqueado' : 'Bloqueio';
        topLine.appendChild(badge);

        var title = document.createElement('strong');
        title.style.fontSize = '0.88rem';
        if (isHoliday) {
          title.textContent = ovOrHoliday.name || 'Feriado nacional';
        } else {
          title.textContent = formatBlockLabel(ovOrHoliday);
        }
        topLine.appendChild(title);
        left.appendChild(topLine);

        var meta = document.createElement('span');
        meta.className = 'item-meta';
        var dateIso = isHoliday ? ovOrHoliday.date : String(ovOrHoliday.date || '').slice(0, 10);
        if (isHoliday) {
          meta.textContent = formatDateBr(dateIso) + ' · Bloqueado no link público (encaixe manual permitido)';
        } else {
          var rangeTxt = ovOrHoliday.startTime && ovOrHoliday.endTime
            ? formatTimeRangeDisplay(ovOrHoliday.startTime, ovOrHoliday.endTime, '–')
            : 'Dia inteiro';
          meta.textContent = formatDateBr(dateIso) + ' · ' + rangeTxt + ' · Bloqueado no agendamento público';
        }
        left.appendChild(meta);
        row.appendChild(left);

        var actions = document.createElement('div');
        actions.style.display = 'flex';
        actions.style.gap = '8px';
        actions.style.flexWrap = 'wrap';

        if (isHoliday) {
          if (!ovOrHoliday.isPast) {
            var openHolBtn = document.createElement('button');
            openHolBtn.type = 'button';
            openHolBtn.className = 'btn btn-secondary btn-sm';
            openHolBtn.textContent = 'Abrir dia';
            openHolBtn.addEventListener('click', function () {
              toggleHolidayOpenState(ovOrHoliday, true);
            });
            actions.appendChild(openHolBtn);
          }
        } else {
          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-secondary btn-sm';
          editBtn.textContent = 'Editar bloqueio';
          editBtn.addEventListener('click', function () {
            openBlockEditModal(ovOrHoliday);
          });
          actions.appendChild(editBtn);
        }
        row.appendChild(actions);
        return row;
      }

      async function loadAgenda(forceRefresh) {
        var force = forceRefresh === true;
        var reqSeq = ++state.agendaLoadSeq;
        function isStaleAgenda() {
          return reqSeq !== state.agendaLoadSeq;
        }

        closeSlotQuickMenu();
        updateAgendaFilterBadge();
        if (state.agendaView !== 'week' && state.agendaView !== 'day') {
          state.lastTimelineAutoScrollKey = '';
        }

        if (el.agendaYearPane) el.agendaYearPane.classList.toggle('hidden', state.agendaView !== 'year');
        el.agendaMonthPane.classList.toggle('hidden', state.agendaView !== 'month');
        el.agendaWeekPane.classList.toggle('hidden', state.agendaView !== 'week');
        el.agendaDayPane.classList.toggle('hidden', state.agendaView !== 'day');
        el.agendaListPane.classList.toggle('hidden', state.agendaView !== 'list');
        el.agendaCalNav.classList.toggle('hidden', state.agendaView === 'list');

        if (el.viewYearBtn) el.viewYearBtn.classList.toggle('active', state.agendaView === 'year');
        el.viewMonthBtn.classList.toggle('active', state.agendaView === 'month');
        el.viewWeekBtn.classList.toggle('active', state.agendaView === 'week');
        el.viewDayBtn.classList.toggle('active', state.agendaView === 'day');
        el.viewListBtn.classList.toggle('active', state.agendaView === 'list');

        refreshAgendaCounters(force);
        var todayIso = getLocalTodayIso();

        if (state.agendaView === 'year') {
          var targetYear = Number((state.agendaCursorIso || todayIso).slice(0, 4)) || new Date().getFullYear();
          el.calRangeLabel.textContent = 'Visão anual · ' + targetYear;
          var annualUrl = '/api/panel/calendar/annual?' + new URLSearchParams({ year: String(targetYear) }).toString();
          await swrFetch(
            annualUrl,
            function (annual) {
              var daysMap = (annual && annual.days) || {};
              if (el.yearGrid) {
                el.yearGrid.removeAttribute('aria-busy');
                el.yearGrid.textContent = '';
                ((annual && annual.months) || []).forEach(function (m) {
              var card = document.createElement('div');
              card.className = 'year-month-card' + (!m.isTargetYear ? ' is-adjacent-year' : '');

              var mHead = document.createElement('div');
              mHead.className = 'year-month-head';
              var titleBtn = document.createElement('button');
              titleBtn.type = 'button';
              titleBtn.className = 'year-month-title-btn';
              titleBtn.textContent = (MONTHS_PT[m.monthNumber - 1] || m.label) + ' ' + m.year;
              titleBtn.addEventListener('click', function () {
                state.agendaCursorIso = m.month + '-01';
                state.monthSelectedDateIso = m.month + '-01';
                state.agendaView = 'month';
                loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
              });
              mHead.appendChild(titleBtn);
              if (m.holidaysCount > 0) {
                var hBadge = document.createElement('span');
                hBadge.className = 'badge';
                hBadge.style.fontSize = '0.68rem';
                hBadge.style.padding = '2px 7px';
                hBadge.textContent = m.holidaysCount + (m.holidaysCount === 1 ? ' feriado' : ' feriados');
                mHead.appendChild(hBadge);
              }
              card.appendChild(mHead);

              var wdRow = document.createElement('div');
              wdRow.className = 'year-mini-weekdays';
              ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach(function (ch) {
                var s = document.createElement('span');
                s.textContent = ch;
                wdRow.appendChild(s);
              });
              card.appendChild(wdRow);

              var miniGrid = document.createElement('div');
              miniGrid.className = 'year-mini-grid';
              var firstDt = new Date(Date.UTC(m.year, m.monthNumber - 1, 1));
              var startOffset = firstDt.getUTCDay();
              var daysInMonth = new Date(Date.UTC(m.year, m.monthNumber, 0)).getUTCDate();

              for (var pad = 0; pad < startOffset; pad += 1) {
                var emptyCell = document.createElement('span');
                emptyCell.className = 'year-mini-day is-empty';
                emptyCell.setAttribute('aria-hidden', 'true');
                miniGrid.appendChild(emptyCell);
              }

              for (var dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
                (function (dIso, dNum) {
                  var dayBtn = document.createElement('button');
                  dayBtn.type = 'button';
                  var dayInfo = daysMap[dIso];
                  var yHasBlockedHoliday = Boolean(dayInfo && dayInfo.holidays && dayInfo.holidays.some(function (h) { return !h.isOpen; }));
                  var yHasBlock = Boolean(dayInfo && (dayInfo.hasFullDayBlock || dayInfo.hasPartialBlock));
                  dayBtn.className = 'year-mini-day' +
                    (dIso === todayIso ? ' is-today' : '') +
                    (yHasBlock ? ' is-day-blocked' : '') +
                    (yHasBlockedHoliday ? ' is-holiday-blocked' : '');
                  var numSpan = document.createElement('span');
                  numSpan.textContent = String(dNum);
                  dayBtn.appendChild(numSpan);

                  var dots = document.createElement('span');
                  dots.className = 'year-mini-dots';
                  var tipParts = [formatDateBr(dIso)];
                  if (dayInfo) {
                    if (dayInfo.appointmentsCount > 0) {
                      var da = document.createElement('span');
                      da.className = 'year-mini-dot dot-appt';
                      dots.appendChild(da);
                      tipParts.push(dayInfo.appointmentsCount + (dayInfo.appointmentsCount === 1 ? ' sessão' : ' sessões'));
                    }
                    if (dayInfo.agendaItemsCount > 0) {
                      var dt = document.createElement('span');
                      dt.className = 'year-mini-dot dot-task';
                      dots.appendChild(dt);
                      tipParts.push(dayInfo.agendaItemsCount + (dayInfo.agendaItemsCount === 1 ? ' tarefa' : ' tarefas'));
                    }
                    if (yHasBlock) {
                      var db = document.createElement('span');
                      db.className = 'year-mini-dot dot-block';
                      dots.appendChild(db);
                      var reasons = (dayInfo.blockReasons || []).filter(Boolean);
                      tipParts.push(reasons.length > 0 ? ('Bloqueado: ' + reasons.join(', ')) : 'Bloqueio na agenda');
                    }
                    if (dayInfo.holidays && dayInfo.holidays.length > 0) {
                      var hol = dayInfo.holidays[0];
                      var dh = document.createElement('span');
                      dh.className = 'year-mini-dot ' + (hol.isOpen ? 'dot-holiday-open' : 'dot-holiday-blocked');
                      dots.appendChild(dh);
                      tipParts.push(hol.name + (hol.isOpen ? ' (aberto)' : ' (bloqueado)'));
                    }
                  }
                  dayBtn.appendChild(dots);
                  dayBtn.title = tipParts.join(' · ');
                  dayBtn.addEventListener('click', function () {
                    state.agendaCursorIso = dIso;
                    state.monthSelectedDateIso = dIso;
                    state.agendaView = 'day';
                    loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
                  });
                  miniGrid.appendChild(dayBtn);
                })(m.month + '-' + String(dayNum).padStart(2, '0'), dayNum);
              }
              card.appendChild(miniGrid);

              var footer = document.createElement('div');
              footer.className = 'year-month-footer';
              var apTxt = m.appointmentsCount === 1 ? '1 sessão' : m.appointmentsCount + ' sessões';
              var tkTxt = m.agendaItemsCount === 1 ? '1 tarefa' : m.agendaItemsCount + ' tarefas';
              footer.textContent = apTxt + ' · ' + tkTxt;
              card.appendChild(footer);

              el.yearGrid.appendChild(card);
            });
          }
            },
            {
              force: force,
              revealEl: el.yearGrid,
              isStale: isStaleAgenda,
              onLoading: function () {
                if (el.yearGrid) renderAgendaSkeleton(el.yearGrid, 'year');
              }
            }
          );
          return;
        }

        if (state.agendaView === 'month') {
          var monthIso = state.agendaCursorIso.slice(0, 7);
          var mParts = monthIso.split('-');
          var year = Number(mParts[0]);
          var month = Number(mParts[1]);
          el.calRangeLabel.textContent = MONTHS_PT[month - 1] + ' de ' + year;

          var firstOfMonth = monthIso + '-01';
          var firstDt = new Date(Date.UTC(year, month - 1, 1));
          var startOffset = firstDt.getUTCDay();
          var gridStartIso = addDaysIso(firstOfMonth, -startOffset);
          var daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
          var totalCells = startOffset + daysInMonth > 35 ? 42 : 35;
          var gridEndIso = addDaysIso(gridStartIso, totalCells - 1);
          var gridYears = [Number(gridStartIso.slice(0, 4)), Number(gridEndIso.slice(0, 4))];

          await ensureHolidaysLoadedForYears(gridYears, false).catch(function () {});
          if (isStaleAgenda()) return;

          var monthApptsUrl = '/api/panel/appointments?' + new URLSearchParams({ from: gridStartIso, to: gridEndIso }).toString();
          var monthItemsUrl = '/api/panel/agenda-items?' + new URLSearchParams({ from: gridStartIso, to: gridEndIso }).toString();
          var monthAvailUrl = '/api/panel/availability?' + new URLSearchParams({ from: gridStartIso, to: gridEndIso }).toString();
          await swrFetchAll(
            [monthApptsUrl, monthItemsUrl, monthAvailUrl],
            function (mResults) {
              var filteredAppts = filterAgendaAppointments((mResults[0] && mResults[0].appointments) || []);
          var filteredTasks = filterAgendaItems((mResults[1] && mResults[1].items) || []);
          state.agendaItems = filteredTasks;
          state.agendaBlockOverrides = (mResults[2] && mResults[2].overrides) || [];
          state.agendaAvailabilityRules = (mResults[2] && mResults[2].rules) || [];

          var byDate = {};
          filteredAppts.forEach(function (a) {
            if (!byDate[a.dateIso]) byDate[a.dateIso] = [];
            byDate[a.dateIso].push(a);
          });
          state.monthByDate = byDate;
          var tasksByDate = expandAgendaItemsByDate(filteredTasks, gridStartIso, gridEndIso);
          state.monthTasksByDate = tasksByDate;

          if (!state.monthSelectedDateIso || state.monthSelectedDateIso < gridStartIso || state.monthSelectedDateIso > gridEndIso) {
            if (todayIso.slice(0, 7) === monthIso) {
              state.monthSelectedDateIso = todayIso;
            } else {
              state.monthSelectedDateIso = state.agendaCursorIso || firstOfMonth;
            }
          }

          el.monthGrid.removeAttribute('aria-busy');
          el.monthGrid.textContent = '';
          for (var i = 0; i < totalCells; i += 1) {
            (function (cellIso) {
              var isOther = cellIso.slice(0, 7) !== monthIso;
              var isSelected = cellIso === state.monthSelectedDateIso;
              var holiday = getHolidayForDate(cellIso);
              var dayBlocks = getBlocksForDate(cellIso);
              var hasFullDayBlock = dayBlocks.fullDay.length > 0;
              var isOffWork = isOffWorkDay(cellIso, state.agendaAvailabilityRules, state.agendaBlockOverrides);
              var cell = document.createElement('div');
              cell.className = 'month-cell' +
                (isOffWork && !hasFullDayBlock && !holiday ? ' is-off-day' : '') +
                (isOther ? ' other-month' : '') +
                (cellIso === todayIso ? ' today' : '') +
                (holiday ? (holiday.isOpen ? ' holiday-open' : ' holiday-blocked') : '') +
                (hasFullDayBlock ? ' is-day-blocked' : '') +
                (isSelected ? ' selected' : '');
              cell.setAttribute('data-date-iso', cellIso);
              cell.setAttribute('role', 'button');
              cell.setAttribute('tabindex', '0');
              cell.setAttribute('aria-selected', isSelected ? 'true' : 'false');
              var cellTitleParts = [];
              if (holiday) cellTitleParts.push('Feriado: ' + holiday.name + ' • ' + getHolidayStatusLabel(holiday));
              if (dayBlocks.all.length > 0) {
                cellTitleParts.push(dayBlocks.all.map(function (ov) { return formatBlockLabel(ov); }).join(' · '));
              }
              if (cellTitleParts.length > 0) {
                cell.title = cellTitleParts.join(' · ');
              }
              cell.addEventListener('click', function () {
                selectMonthDay(cellIso);
              });
              cell.addEventListener('keydown', function (ev) {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault();
                  selectMonthDay(cellIso);
                }
              });

              var head = document.createElement('div');
              head.className = 'month-cell-head';

              var dayBtn = document.createElement('button');
              dayBtn.type = 'button';
              dayBtn.className = 'month-day-btn';
              dayBtn.textContent = String(Number(cellIso.slice(8, 10)));
              dayBtn.title = holiday
                ? formatDateBr(cellIso) + ' • Feriado: ' + holiday.name + ' (' + getHolidayStatusLabel(holiday) + ')'
                : 'Selecionar dia ' + formatDateBr(cellIso);
              dayBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                selectMonthDay(cellIso);
              });

              var addBtn = document.createElement('button');
              addBtn.type = 'button';
              addBtn.className = 'btn btn-secondary btn-sm month-add-btn';
              addBtn.style.padding = '1px 6px';
              addBtn.textContent = '+';
              addBtn.title = 'Novo item em ' + formatDateBr(cellIso);
              addBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openSlotQuickMenu(addBtn, cellIso, '09:00');
              });

              head.appendChild(dayBtn);
              head.appendChild(addBtn);
              cell.appendChild(head);

              var dayAppts = byDate[cellIso] || [];
              var dayTasks = tasksByDate[cellIso] || [];
              var combined = [];
              dayAppts.forEach(function (a) { combined.push({ kind: 'session', item: a }); });
              dayTasks.forEach(function (t) { combined.push({ kind: 'task', item: t }); });

              var desktopWrap = document.createElement('div');
              desktopWrap.className = 'month-cell-desktop';
              if (holiday) {
                var hTag = document.createElement('div');
                hTag.className = 'month-holiday-tag ' + (holiday.isOpen ? 'is-open' : 'is-blocked');
                hTag.title = holiday.name + ' • ' + getHolidayStatusLabel(holiday);
                if (!holiday.isOpen) {
                  hTag.appendChild(createHolidayLockIconSvg(10));
                } else {
                  var hDot = document.createElement('span');
                  hDot.className = 'month-holiday-dot';
                  hDot.setAttribute('aria-hidden', 'true');
                  hTag.appendChild(hDot);
                }
                var hText = document.createElement('span');
                hText.className = 'month-holiday-tag-text';
                hText.textContent = holiday.name;
                hTag.appendChild(hText);
                desktopWrap.appendChild(hTag);
              }
              dayBlocks.all.slice(0, 2).forEach(function (ov) {
                var bChip = document.createElement('button');
                bChip.type = 'button';
                bChip.className = 'month-block-chip';
                var ovTimeTxt = ov.startTime && ov.endTime ? formatTimeDisplay(ov.startTime) + ' ' : '';
                var ovLabel = formatBlockLabel(ov);
                bChip.title = (ov.startTime && ov.endTime ? formatTimeRangeDisplay(ov.startTime, ov.endTime, '–') + ' · ' : 'Dia inteiro · ') + ovLabel;
                bChip.appendChild(createLockSvgIcon());
                var bChipTxt = document.createElement('span');
                bChipTxt.style.overflow = 'hidden';
                bChipTxt.style.textOverflow = 'ellipsis';
                bChipTxt.textContent = ovTimeTxt + ovLabel;
                bChip.appendChild(bChipTxt);
                bChip.addEventListener('click', function (ev) {
                  ev.stopPropagation();
                  openBlockEditModal(ov);
                });
                desktopWrap.appendChild(bChip);
              });

              combined.slice(0, 3).forEach(function (entry) {
                if (entry.kind === 'session') {
                  var appt = entry.item;
                  var pill = document.createElement('button');
                  pill.type = 'button';
                  pill.className = 'month-pill status-' + appt.status;
                  if (appt.status !== 'CANCELLED') {
                    var paySt = appt.paymentStatus || 'PENDING';
                    var pDot = document.createElement('span');
                    pDot.className = 'pay-dot pay-dot-' + paySt;
                    pDot.setAttribute('aria-hidden', 'true');
                    pill.appendChild(pDot);
                    var pillTimeLabel = formatTimeDisplay(appt.time);
                    pill.title = pillTimeLabel + ' • ' + appt.patient.name + ' • Pagamento: ' + (PAYMENT_STATUS_LABELS[paySt] || 'Pendente');
                  }
                  var pillTxt = document.createElement('span');
                  pillTxt.className = 'pill-title';
                  pillTxt.style.overflow = 'hidden';
                  pillTxt.style.textOverflow = 'ellipsis';
                  pillTxt.appendChild(document.createTextNode(formatTimeDisplay(appt.time) + ' '));
                  var pillPat = document.createElement('span');
                  pillPat.className = 'privacy-blur';
                  pillPat.textContent = appt.patient.name;
                  pillTxt.appendChild(pillPat);
                  pill.appendChild(pillTxt);
                  pill.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    openApptDetailModal(appt);
                  });
                  desktopWrap.appendChild(pill);
                } else {
                  var task = entry.item;
                  var tPill = document.createElement('div');
                  tPill.className = 'month-pill is-task cat-' + (task.category || 'PERSONAL') + (task.completed ? ' is-completed' : '');
                  tPill.setAttribute('role', 'button');
                  tPill.setAttribute('tabindex', '0');
                  tPill.title = (task.allDay ? 'Dia inteiro' : formatTimeDisplay(task.startTime)) + ' · ' + task.title;
                  tPill.appendChild(createTaskQuickCheckButton(task, loadAgenda));
                  var tTxt = document.createElement('span');
                  tTxt.className = 'pill-title';
                  tTxt.style.overflow = 'hidden';
                  tTxt.style.textOverflow = 'ellipsis';
                  tTxt.textContent = (task.allDay ? '' : formatTimeDisplay(task.startTime) + ' ') + task.title;
                  tPill.appendChild(tTxt);
                  tPill.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    openAgendaItemModal(task, null, loadAgenda);
                  });
                  desktopWrap.appendChild(tPill);
                }
              });

              if (combined.length > 3) {
                var more = document.createElement('button');
                more.type = 'button';
                more.className = 'month-more-btn';
                more.textContent = '+' + (combined.length - 3) + ' mais';
                more.addEventListener('click', function (ev) {
                  ev.stopPropagation();
                  selectMonthDay(cellIso);
                  el.monthSelectedDayPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                });
                desktopWrap.appendChild(more);
              }
              cell.appendChild(desktopWrap);

              var mobileInd = document.createElement('div');
              mobileInd.className = 'month-mobile-indicators';
              if (holiday) {
                var mHolidayDot = document.createElement('span');
                mHolidayDot.className = 'month-dot ' + (holiday.isOpen ? 'holiday-dot-open' : 'holiday-dot-blocked');
                mHolidayDot.title = 'Feriado: ' + holiday.name + ' • ' + getHolidayStatusLabel(holiday);
                mHolidayDot.setAttribute('aria-label', mHolidayDot.title);
                mobileInd.appendChild(mHolidayDot);
              }
              if (dayBlocks.all.length > 0) {
                var mBlockDot = document.createElement('span');
                mBlockDot.className = 'month-dot block-dot';
                mBlockDot.title = dayBlocks.all.map(function (ov) { return formatBlockLabel(ov); }).join(' · ');
                mBlockDot.setAttribute('aria-label', mBlockDot.title);
                mobileInd.appendChild(mBlockDot);
              }
              if (combined.length > 0) {
                dayAppts.slice(0, 3).forEach(function (appt) {
                  var dot = document.createElement('span');
                  dot.className = 'month-dot status-' + appt.status;
                  dot.setAttribute('aria-hidden', 'true');
                  mobileInd.appendChild(dot);
                });
                var countBadge = document.createElement('span');
                countBadge.className = 'month-count-badge';
                countBadge.textContent = String(combined.length);
                countBadge.title = combined.length === 1 ? '1 item' : combined.length + ' itens';
                countBadge.setAttribute('aria-label', countBadge.title);
                mobileInd.appendChild(countBadge);
              }
              cell.appendChild(mobileInd);

              el.monthGrid.appendChild(cell);
            })(addDaysIso(gridStartIso, i));
          }
          renderMonthSelectedDayPanel();
            },
            {
              force: force,
              revealEl: el.monthGrid,
              isStale: isStaleAgenda,
              onLoading: function () {
                renderAgendaSkeleton(el.monthGrid, 'month');
                if (el.monthSelectedDayList) renderCardListSkeleton(el.monthSelectedDayList, 2);
              }
            }
          );
          return;
        }

        if (state.agendaView === 'week') {
          var weekStart = getSundayIsoFromIso(state.agendaCursorIso);
          state.weekStartIso = weekStart;
          var weekEndIso = addDaysIso(weekStart, 6);
          el.calRangeLabel.textContent = formatDayMonth(weekStart) + ' a ' + formatDayMonth(weekEndIso);
          var weekYears = [Number(weekStart.slice(0, 4)), Number(weekEndIso.slice(0, 4))];
          await ensureHolidaysLoadedForYears(weekYears, false).catch(function () {});
          if (isStaleAgenda()) return;

          var weekApptsUrl = '/api/panel/appointments?' + new URLSearchParams({ from: weekStart, to: weekEndIso }).toString();
          var weekItemsUrl = '/api/panel/agenda-items?' + new URLSearchParams({ from: weekStart, to: weekEndIso }).toString();
          var weekAvailUrl = '/api/panel/availability?' + new URLSearchParams({ from: weekStart, to: weekEndIso }).toString();
          await swrFetchAll(
            [weekApptsUrl, weekItemsUrl, weekAvailUrl],
            function (wResults) {
              var wAppts = filterAgendaAppointments((wResults[0] && wResults[0].appointments) || []);
          var wTasks = filterAgendaItems((wResults[1] && wResults[1].items) || []);
          state.agendaBlockOverrides = (wResults[2] && wResults[2].overrides) || [];
          state.agendaAvailabilityRules = (wResults[2] && wResults[2].rules) || [];
          var wTasksByDate = expandAgendaItemsByDate(wTasks, weekStart, weekEndIso);

          var WEEK_START_HOUR = 0;
          var WEEK_END_HOUR = 24;
          var WEEK_PX_PER_HOUR = 60;
          var weekDateIsos = [];
          for (var wdi = 0; wdi < 7; wdi += 1) {
            weekDateIsos.push(addDaysIso(weekStart, wdi));
          }

          el.weekGrid.removeAttribute('aria-busy');
          el.weekGrid.textContent = '';

          var desktopWrap = document.createElement('div');
          desktopWrap.className = 'timeline-wrap week-timeline-desktop';

          var tHead = document.createElement('div');
          tHead.className = 'week-timeline-head';
          var gutterHead = document.createElement('div');
          gutterHead.style.padding = '8px 6px';
          gutterHead.style.fontSize = '0.7rem';
          gutterHead.style.fontWeight = '700';
          gutterHead.style.color = 'var(--muted)';
          gutterHead.textContent = 'Hora';
          tHead.appendChild(gutterHead);

          var allDayRow = document.createElement('div');
          allDayRow.className = 'week-allday-row';
          var allDayLabel = document.createElement('div');
          allDayLabel.className = 'week-allday-label';
          allDayLabel.textContent = 'Dia todo';
          allDayRow.appendChild(allDayLabel);
          var hasAnyWeekAllDay = false;

          var tBody = document.createElement('div');
          tBody.className = 'week-timeline-body';
          var wGutter = document.createElement('div');
          wGutter.className = 'timeline-gutter';
          for (var wh = WEEK_START_HOUR; wh < WEEK_END_HOUR; wh += 1) {
            var hLbl = document.createElement('div');
            hLbl.className = 'timeline-hour-label';
            hLbl.textContent = formatTimeDisplay(String(wh).padStart(2, '0') + ':00');
            wGutter.appendChild(hLbl);
          }
          tBody.appendChild(wGutter);

          for (var d = 0; d < 7; d += 1) {
            (function (dayOffset) {
              var dayIso = addDaysIso(weekStart, dayOffset);
              var holiday = getHolidayForDate(dayIso);
              var dayBlocks = getBlocksForDate(dayIso);
              var isHolidayBlocked = Boolean(holiday && !holiday.isOpen);
              var hasFullDayBlock = dayBlocks.fullDay.length > 0;
              var dayAppts = wAppts.filter(function (a) { return a.dateIso === dayIso; });
              var dayTasks = wTasksByDate[dayIso] || [];
              var allDayTasks = dayTasks.filter(function (t) { return t.allDay; });
              var timedTasks = dayTasks.filter(function (t) { return !t.allDay; });

              var hCell = document.createElement('div');
              hCell.className = 'week-head-cell' + (dayIso === todayIso ? ' today' : '');
              var hTop = document.createElement('div');
              hTop.className = 'week-head-top';
              var lblBtn = document.createElement('button');
              lblBtn.type = 'button';
              lblBtn.className = 'year-month-title-btn';
              lblBtn.style.fontSize = '0.78rem';
              lblBtn.textContent = WEEKDAYS_SHORT_SUN[dayOffset] + ' ' + formatDayMonth(dayIso);
              lblBtn.addEventListener('click', function () {
                state.agendaCursorIso = dayIso;
                state.agendaView = 'day';
                loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
              });
              var addDayBtn = document.createElement('button');
              addDayBtn.type = 'button';
              addDayBtn.className = 'btn btn-secondary btn-sm';
              addDayBtn.style.padding = '1px 7px';
              addDayBtn.textContent = '+';
              addDayBtn.title = 'Novo item em ' + formatDateBr(dayIso);
              addDayBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openSlotQuickMenu(addDayBtn, dayIso, '09:00');
              });
              hTop.appendChild(lblBtn);
              hTop.appendChild(addDayBtn);
              hCell.appendChild(hTop);
              if (holiday) {
                hCell.appendChild(buildHolidaySlimBar(holiday, { extraClass: 'week-holiday-chip' }));
              }
              tHead.appendChild(hCell);

              var adCell = document.createElement('div');
              adCell.className = 'week-allday-cell';
              if (allDayTasks.length > 0 || hasFullDayBlock || isHolidayBlocked) hasAnyWeekAllDay = true;
              if (isHolidayBlocked) {
                var holAd = document.createElement('div');
                holAd.className = 'month-holiday-tag is-blocked';
                holAd.style.maxWidth = '100%';
                holAd.title = holiday.name + ' • Bloqueado no link público';
                holAd.appendChild(createHolidayLockIconSvg(10));
                var holAdTxt = document.createElement('span');
                holAdTxt.className = 'month-holiday-tag-text';
                holAdTxt.textContent = 'Feriado bloqueado';
                holAd.appendChild(holAdTxt);
                adCell.appendChild(holAd);
              }
              dayBlocks.fullDay.forEach(function (ov) {
                adCell.appendChild(buildAllDayBlockChip(ov));
              });
              allDayTasks.forEach(function (t) {
                var adPill = document.createElement('div');
                adPill.className = 'month-pill is-task cat-' + (t.category || 'PERSONAL') + (t.completed ? ' is-completed' : '');
                adPill.appendChild(createTaskQuickCheckButton(t, loadAgenda));
                var adTitle = document.createElement('span');
                adTitle.className = 'pill-title';
                adTitle.textContent = t.title;
                adPill.appendChild(adTitle);
                adPill.addEventListener('click', function () {
                  openAgendaItemModal(t, null, loadAgenda);
                });
                adCell.appendChild(adPill);
              });
              allDayRow.appendChild(adCell);

              var col = document.createElement('div');
              col.className = 'timeline-col' +
                (dayIso === todayIso ? ' today' : '') +
                (hasFullDayBlock ? ' is-day-blocked' : '') +
                (isHolidayBlocked ? ' is-holiday-blocked' : '');
              col.setAttribute('data-date-iso', dayIso);
              for (var hr = WEEK_START_HOUR; hr < WEEK_END_HOUR; hr += 1) {
                (function (hourVal) {
                  var slotDiv = document.createElement('div');
                  slotDiv.className = 'timeline-hour-slot';
                  slotDiv.title = 'Clique ou arraste para agendar em ' + formatDateBr(dayIso);
                  slotDiv.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    if (Date.now() < state.suppressNextTimelineClickUntil) return;
                    var clickedTime = getClickedSlotTime(slotDiv, hourVal, WEEK_END_HOUR, ev);
                    openSlotQuickMenu(slotDiv, dayIso, clickedTime, null, { clientX: ev.clientX, clientY: ev.clientY });
                  });
                  col.appendChild(slotDiv);
                })(hr);
              }
              attachTimelineColumnDragCreate(col, dayIso, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR);
              appendTimelineOffHoursBands(col, dayIso, state.agendaAvailabilityRules, state.agendaBlockOverrides, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR);

              dayBlocks.partial.forEach(function (ov) {
                var blockEl = buildTimelineBlockElement(ov, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR);
                if (blockEl) col.appendChild(blockEl);
              });

              var rawEvents = [];
              dayAppts.forEach(function (a) {
                var sM = toMins(a.time);
                var eM = toMins(a.endTime);
                if (sM !== null) {
                  rawEvents.push({
                    kind: 'session',
                    data: a,
                    startMin: sM,
                    endMin: eM && eM > sM ? eM : sM + 50
                  });
                }
              });
              timedTasks.forEach(function (t) {
                var tsM = toMins(t.startTime);
                var teM = toMins(t.endTime);
                if (tsM !== null) {
                  rawEvents.push({
                    kind: 'task',
                    data: t,
                    startMin: tsM,
                    endMin: teM && teM > tsM ? teM : tsM + 30
                  });
                }
              });
              layoutTimedEvents(rawEvents).forEach(function (placed) {
                col.appendChild(buildTimelineEventNode(placed, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR, loadAgenda, {
                  colEl: col,
                  containerEl: tBody,
                  dateIso: dayIso,
                  allowHorizontal: true
                }));
              });

              if (dayIso === todayIso) {
                var nowLine = buildNowTimeLineElement(WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR, false);
                if (nowLine) col.appendChild(nowLine);
              }

              tBody.appendChild(col);
            })(d);
          }

          desktopWrap.appendChild(tHead);
          if (hasAnyWeekAllDay) desktopWrap.appendChild(allDayRow);
          desktopWrap.appendChild(tBody);
          el.weekGrid.appendChild(desktopWrap);
          ensureNowTimeLineInterval();
          scrollTimelineToSmartPosition(desktopWrap, weekDateIsos, state.agendaAvailabilityRules, WEEK_PX_PER_HOUR, 'week:' + weekStart);

          var mobileList = document.createElement('div');
          mobileList.className = 'week-mobile-list';
          for (var md = 0; md < 7; md += 1) {
            (function (dayOffset) {
              var dayIso = addDaysIso(weekStart, dayOffset);
              var holiday = getHolidayForDate(dayIso);
              var mDayBlocks = getBlocksForDate(dayIso);
              var dayAppts = wAppts.filter(function (a) { return a.dateIso === dayIso; });
              var dayTasks = wTasksByDate[dayIso] || [];

              var card = document.createElement('div');
              card.className = 'week-mobile-day' + (dayIso === todayIso ? ' today' : '');
              var cHead = document.createElement('div');
              cHead.className = 'week-col-head';
              cHead.style.padding = '0';
              cHead.style.borderBottom = 'none';
              var cTitle = document.createElement('strong');
              cTitle.style.fontSize = '0.88rem';
              cTitle.textContent = WEEKDAYS_SHORT_SUN[dayOffset] + ' · ' + formatDateBr(dayIso);
              var cAdd = document.createElement('button');
              cAdd.type = 'button';
              cAdd.className = 'btn btn-secondary btn-sm';
              cAdd.textContent = '+ Novo';
              cAdd.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openSlotQuickMenu(cAdd, dayIso, '09:00');
              });
              cHead.appendChild(cTitle);
              cHead.appendChild(cAdd);
              card.appendChild(cHead);

              if (holiday) {
                card.appendChild(buildHolidaySlimBar(holiday, { extraClass: 'week-holiday-chip' }));
              }
              mDayBlocks.all.forEach(function (ov) {
                var mbChip = buildAllDayBlockChip(ov);
                if (ov.startTime && ov.endTime) {
                  mbChip.lastChild.textContent = formatTimeRangeDisplay(ov.startTime, ov.endTime, '–') + ' · ' + formatBlockLabel(ov);
                }
                card.appendChild(mbChip);
              });

              if (dayAppts.length === 0 && dayTasks.length === 0 && mDayBlocks.all.length === 0) {
                var freeEl = document.createElement('div');
                freeEl.className = 'item-meta';
                freeEl.style.fontSize = '0.8rem';
                freeEl.textContent = holiday && !holiday.isOpen ? 'Feriado bloqueado' : 'Horários livres';
                card.appendChild(freeEl);
              } else {
                dayAppts.forEach(function (appt) {
                  var item = document.createElement('button');
                  item.type = 'button';
                  item.className = 'week-slot-card status-' + appt.status;
                  var t = document.createElement('div');
                  t.className = 'week-slot-time';
                  t.textContent = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
                  var n = document.createElement('div');
                  n.className = 'week-slot-name privacy-blur';
                  n.textContent = appt.patient.name;
                  var m = document.createElement('div');
                  m.className = 'week-slot-mod';
                  m.textContent = (appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online') + ' • ' + (STATUS_LABELS[appt.status] || appt.status);
                  item.appendChild(t);
                  item.appendChild(n);
                  item.appendChild(m);
                  if (appt.status !== 'CANCELLED') {
                    var wPaySt = appt.paymentStatus || 'PENDING';
                    var payInline = document.createElement('div');
                    payInline.className = 'week-pay-inline';
                    var wDot = document.createElement('span');
                    wDot.className = 'pay-dot pay-dot-' + wPaySt;
                    wDot.setAttribute('aria-hidden', 'true');
                    var wLbl = document.createElement('span');
                    wLbl.textContent = PAYMENT_STATUS_LABELS[wPaySt] || 'Pendente';
                    payInline.appendChild(wDot);
                    payInline.appendChild(wLbl);
                    item.appendChild(payInline);
                  }
                  item.addEventListener('click', function () { openApptDetailModal(appt); });
                  card.appendChild(item);
                });
                dayTasks.forEach(function (task) {
                  card.appendChild(buildAgendaTaskRow(task, { onUpdated: loadAgenda }));
                });
              }
              mobileList.appendChild(card);
            })(md);
          }
          el.weekGrid.appendChild(mobileList);
            },
            {
              force: force,
              revealEl: el.weekGrid,
              isStale: isStaleAgenda,
              onLoading: function () {
                renderAgendaSkeleton(el.weekGrid, 'week');
              }
            }
          );
          return;
        }

        if (state.agendaView === 'day') {
          var targetDay = state.agendaCursorIso;
          el.calRangeLabel.textContent = formatFullDatePtFromIso(targetDay);
          await ensureHolidaysLoadedForYears([Number(targetDay.slice(0, 4))], false).catch(function () {});
          if (isStaleAgenda()) return;

          var dayApptsUrl = '/api/panel/appointments?' + new URLSearchParams({ from: targetDay, to: targetDay }).toString();
          var dayItemsUrl = '/api/panel/agenda-items?' + new URLSearchParams({ from: targetDay, to: targetDay }).toString();
          var dayAvailUrl = '/api/panel/availability?' + new URLSearchParams({ from: targetDay, to: targetDay }).toString();
          await swrFetchAll(
            [dayApptsUrl, dayItemsUrl, dayAvailUrl],
            function (dResults) {
              var dAppts = filterAgendaAppointments((dResults[0] && dResults[0].appointments) || []);
          var dTasks = filterAgendaItems((dResults[1] && dResults[1].items) || []);
          state.agendaBlockOverrides = (dResults[2] && dResults[2].overrides) || [];
          state.agendaAvailabilityRules = (dResults[2] && dResults[2].rules) || [];
          var dayBlocks = getBlocksForDate(targetDay);
          var allDayTasks = dTasks.filter(function (t) { return t.allDay; });
          var timedTasks = dTasks.filter(function (t) { return !t.allDay; });

          el.dayApptsList.removeAttribute('aria-busy');
          el.dayApptsList.textContent = '';

          var dayHoliday = getHolidayForDate(targetDay);
          var isDayHolidayBlocked = Boolean(dayHoliday && !dayHoliday.isOpen);
          if (dayHoliday) {
            el.dayApptsList.appendChild(buildHolidaySlimBar(dayHoliday, {
              extraClass: 'holiday-day-banner'
            }));
          }

          if (dayBlocks.fullDay.length > 0) {
            var blockTopSection = document.createElement('div');
            blockTopSection.className = 'day-allday-section';
            dayBlocks.fullDay.forEach(function (ov) {
              blockTopSection.appendChild(buildListBlockRow(ov, false));
            });
            el.dayApptsList.appendChild(blockTopSection);
          }

          var dayHeaderRow = document.createElement('div');
          dayHeaderRow.style.display = 'flex';
          dayHeaderRow.style.justifyContent = 'flex-end';
          dayHeaderRow.style.gap = '8px';
          dayHeaderRow.style.flexWrap = 'wrap';
          var addDayTaskBtn = document.createElement('button');
          addDayTaskBtn.type = 'button';
          addDayTaskBtn.className = 'btn btn-secondary btn-sm';
          addDayTaskBtn.textContent = '+ Nova tarefa';
          addDayTaskBtn.addEventListener('click', function () {
            openAgendaItemModal(null, { dateIso: targetDay }, loadAgenda);
          });
          var addDayConsultBtn = document.createElement('button');
          addDayConsultBtn.type = 'button';
          addDayConsultBtn.className = 'btn btn-secondary btn-sm';
          addDayConsultBtn.textContent = '+ Nova consulta em ' + formatDateBr(targetDay);
          addDayConsultBtn.addEventListener('click', function () {
            openNewAppointmentScreen({ date: targetDay });
          });
          dayHeaderRow.appendChild(addDayTaskBtn);
          dayHeaderRow.appendChild(addDayConsultBtn);
          el.dayApptsList.appendChild(dayHeaderRow);

          if (allDayTasks.length > 0) {
            var adSection = document.createElement('div');
            adSection.className = 'day-allday-section';
            var adTitle = document.createElement('div');
            adTitle.style.fontSize = '0.78rem';
            adTitle.style.fontWeight = '700';
            adTitle.style.color = 'var(--muted)';
            adTitle.textContent = 'Tarefas de dia inteiro';
            adSection.appendChild(adTitle);
            allDayTasks.forEach(function (t) {
              adSection.appendChild(buildAgendaTaskRow(t, { onUpdated: loadAgenda }));
            });
            el.dayApptsList.appendChild(adSection);
          }

          var DAY_START_HOUR = 0;
          var DAY_END_HOUR = 24;
          var DAY_PX_PER_HOUR = 60;

          var dWrap = document.createElement('div');
          dWrap.className = 'timeline-wrap';
          var dBody = document.createElement('div');
          dBody.className = 'day-timeline-body';

          var dGutter = document.createElement('div');
          dGutter.className = 'timeline-gutter';
          for (var dh = DAY_START_HOUR; dh < DAY_END_HOUR; dh += 1) {
            var dl = document.createElement('div');
            dl.className = 'timeline-hour-label';
            dl.textContent = formatTimeDisplay(String(dh).padStart(2, '0') + ':00');
            dGutter.appendChild(dl);
          }
          dBody.appendChild(dGutter);

          var dCol = document.createElement('div');
          dCol.className = 'timeline-col' +
            (targetDay === todayIso ? ' today' : '') +
            (dayBlocks.fullDay.length > 0 ? ' is-day-blocked' : '') +
            (isDayHolidayBlocked ? ' is-holiday-blocked' : '');
          dCol.setAttribute('data-date-iso', targetDay);
          for (var dhr = DAY_START_HOUR; dhr < DAY_END_HOUR; dhr += 1) {
            (function (hourVal) {
              var dSlot = document.createElement('div');
              dSlot.className = 'timeline-hour-slot';
              dSlot.title = 'Clique ou arraste para agendar em ' + formatDateBr(targetDay);
              dSlot.addEventListener('click', function (ev) {
                ev.stopPropagation();
                if (Date.now() < state.suppressNextTimelineClickUntil) return;
                var clickedTime = getClickedSlotTime(dSlot, hourVal, DAY_END_HOUR, ev);
                openSlotQuickMenu(dSlot, targetDay, clickedTime, null, { clientX: ev.clientX, clientY: ev.clientY });
              });
              dCol.appendChild(dSlot);
            })(dhr);
          }
          attachTimelineColumnDragCreate(dCol, targetDay, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR);
          appendTimelineOffHoursBands(dCol, targetDay, state.agendaAvailabilityRules, state.agendaBlockOverrides, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR);

          dayBlocks.partial.forEach(function (ov) {
            var dBlockEl = buildTimelineBlockElement(ov, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR);
            if (dBlockEl) dCol.appendChild(dBlockEl);
          });

          var dayEvents = [];
          dAppts.forEach(function (a) {
            var sM = toMins(a.time);
            var eM = toMins(a.endTime);
            if (sM !== null) {
              dayEvents.push({
                kind: 'session',
                data: a,
                startMin: sM,
                endMin: eM && eM > sM ? eM : sM + 50
              });
            }
          });
          timedTasks.forEach(function (t) {
            var tsM = toMins(t.startTime);
            var teM = toMins(t.endTime);
            if (tsM !== null) {
              dayEvents.push({
                kind: 'task',
                data: t,
                startMin: tsM,
                endMin: teM && teM > tsM ? teM : tsM + 30
              });
            }
          });

          layoutTimedEvents(dayEvents).forEach(function (placed) {
            dCol.appendChild(buildTimelineEventNode(placed, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR, loadAgenda, {
              colEl: dCol,
              containerEl: dBody,
              dateIso: targetDay,
              allowHorizontal: false
            }));
          });

          if (targetDay === todayIso) {
            var dNowLine = buildNowTimeLineElement(DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR, true);
            if (dNowLine) dCol.appendChild(dNowLine);
          }

          dBody.appendChild(dCol);
          dWrap.appendChild(dBody);
          el.dayApptsList.appendChild(dWrap);
          ensureNowTimeLineInterval();
          scrollTimelineToSmartPosition(dWrap, [targetDay], state.agendaAvailabilityRules, DAY_PX_PER_HOUR, 'day:' + targetDay);
            },
            {
              force: force,
              revealEl: el.dayApptsList,
              isStale: isStaleAgenda,
              onLoading: function () {
                renderAgendaSkeleton(el.dayApptsList, 'day');
              }
            }
          );
          return;
        }

        var qs = new URLSearchParams();
        if (el.filterStatus.value) qs.set('status', el.filterStatus.value);
        var fromIso = getDateIso(el.filterFrom);
        var toIso = getDateIso(el.filterTo);
        if (fromIso) qs.set('from', fromIso);
        if (toIso) qs.set('to', toIso);

        var blockFromIso = fromIso || todayIso;
        var blockToIso = toIso || addDaysIso(blockFromIso, 45);
        await ensureHolidaysLoadedForYears([Number(blockFromIso.slice(0, 4)), Number(blockToIso.slice(0, 4))], false).catch(function () {});
        if (isStaleAgenda()) return;

        var listUrl = '/api/panel/appointments?' + qs.toString();
        var listAvailUrl = '/api/panel/availability?' + new URLSearchParams({ from: blockFromIso, to: blockToIso }).toString();
        await swrFetchAll(
          [listUrl, listAvailUrl],
          function (lResults) {
            var listData = lResults[0] || {};
            var listAvail = lResults[1] || {};
            var listFiltered = filterAgendaAppointments((listData && listData.appointments) || []);
            var listOverrides = (listAvail && listAvail.overrides) || [];
            state.agendaBlockOverrides = listOverrides;
            var listBlocks = !el.filterStatus.value
              ? listOverrides.filter(function (ov) { return ov && ov.type === 'BLOCK'; })
              : [];
            var listBlockedHolidays = [];
            if (!el.filterStatus.value) {
              Object.keys(state.holidaysByDate || {}).sort().forEach(function (hIso) {
                if (hIso < blockFromIso || hIso > blockToIso) return;
                var h = state.holidaysByDate[hIso];
                if (h && !h.isOpen) listBlockedHolidays.push(h);
              });
            }

            el.apptsList.removeAttribute('aria-busy');
            el.apptsList.textContent = '';

            if (listFiltered.length === 0 && listBlocks.length === 0 && listBlockedHolidays.length === 0) {
              el.apptsList.appendChild(
                createEmptyState(
                  'Nenhuma consulta encontrada para este filtro.',
                  'Ajuste os filtros ou crie um novo agendamento para este período.',
                  null,
                  null,
                  'calendar'
                )
              );
              return;
            }

            if (listBlocks.length > 0 || listBlockedHolidays.length > 0) {
              var blocksWrap = document.createElement('div');
              blocksWrap.className = 'list';
              blocksWrap.style.marginBottom = listFiltered.length > 0 ? '14px' : '0';
              listBlockedHolidays.forEach(function (h) {
                blocksWrap.appendChild(buildListBlockRow(h, true));
              });
              listBlocks.forEach(function (ov) {
                blocksWrap.appendChild(buildListBlockRow(ov, false));
              });
              el.apptsList.appendChild(blocksWrap);
            }

            if (listFiltered.length > 0) {
              el.apptsList.appendChild(createApptGridHeader(true));
              listFiltered.forEach(function (appt) {
                el.apptsList.appendChild(buildAppointmentRow(appt, {
                  showDate: true,
                  onRefresh: loadAgenda
                }));
              });
            }
          },
          {
            force: force,
            revealEl: el.apptsList,
            isStale: isStaleAgenda,
            onLoading: function () {
              renderAgendaSkeleton(el.apptsList, 'list');
            }
          }
        );
      }

      /* ---------- Tab: Pedidos de Agendamento ---------- */
      async function loadBookingRequests(forceRefresh) {
        var reqSeq = ++state.requestsLoadSeq;
        await swrFetch(
          '/api/panel/booking-requests',
          function (data) {
            state.requests = (data && data.requests) || [];
            updatePendingBadges(state.requests.length);

            el.requestsList.textContent = '';
            if (state.requests.length === 0) {
              el.requestsList.appendChild(
                createEmptyState(
                  'Nenhum pedido de agendamento pendente no momento.',
                  'Quando um paciente solicitar horário pelo link público, o pedido aparecerá aqui.',
                  null,
                  null,
                  'inbox'
                )
              );
              return;
            }

            state.requests.forEach(function (appt) {
              el.requestsList.appendChild(buildAppointmentRow(appt, {
                showDate: true,
                mode: 'request',
                onRefresh: async function (actionRes, actionKind) {
                  if (actionRes && actionRes.whatsappUrl) {
                    el.requestsWaText.textContent =
                      actionKind === 'approve'
                        ? 'Consulta confirmada! Deseja enviar a confirmação pronta pelo WhatsApp para ' + appt.patient.name + '?'
                        : 'Pedido recusado. Deseja avisar ' + appt.patient.name + ' pelo WhatsApp?';
                    el.requestsWaLink.href = actionRes.whatsappUrl;
                    el.requestsWaBanner.classList.add('visible');
                  } else {
                    el.requestsWaBanner.classList.remove('visible');
                  }
                  await loadBookingRequests(true);
                }
              }));
            });
          },
          {
            force: forceRefresh === true,
            revealEl: el.requestsList,
            isStale: function () { return reqSeq !== state.requestsLoadSeq; },
            onLoading: function () {
              renderCardListSkeleton(el.requestsList, 3);
            }
          }
        );
      }

      /* ---------- Tab: Horários e Bloqueios ---------- */
      function updateRulesDirtyBadge() {
        el.rulesDirtyBadge.classList.toggle('hidden', !state.rulesDirty);
      }

      function renderAvailabilityEditor() {
        updateRulesDirtyBadge();
        el.ovDate.dataset.minIso = getLocalTodayIso();
        el.weeklyEditor.textContent = '';

        WEEKDAYS.forEach(function (wd) {
          var dayRules = state.rules.filter(function (r) { return r.dayOfWeek === wd.day; });
          var hasActiveRules = dayRules.some(function (r) { return r.isActive !== false; });
          var box = document.createElement('div');
          box.className = 'day-block' + (!hasActiveRules ? ' inactive' : '');

          var head = document.createElement('div');
          head.className = 'day-head';

          var headLeft = document.createElement('div');
          headLeft.className = 'day-head-left';

          var title = document.createElement('strong');
          title.textContent = wd.label;

          var toggleLabel = document.createElement('label');
          toggleLabel.className = 'day-toggle';
          var toggleInput = document.createElement('input');
          toggleInput.type = 'checkbox';
          toggleInput.checked = hasActiveRules;
          var toggleSpan = document.createElement('span');
          toggleSpan.textContent = hasActiveRules ? 'Ativo' : 'Inativo';
          toggleInput.addEventListener('change', function () {
            if (toggleInput.checked) {
              if (dayRules.length === 0) {
                state.rules.push({ dayOfWeek: wd.day, startTime: '08:00', endTime: '12:00', isActive: true });
                state.rules.push({ dayOfWeek: wd.day, startTime: '14:00', endTime: '18:00', isActive: true });
              } else {
                dayRules.forEach(function (r) { r.isActive = true; });
              }
            } else {
              dayRules.forEach(function (r) { r.isActive = false; });
            }
            state.rulesDirty = true;
            renderAvailabilityEditor();
          });
          toggleLabel.appendChild(toggleInput);
          toggleLabel.appendChild(toggleSpan);

          headLeft.appendChild(title);
          headLeft.appendChild(toggleLabel);

          var addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'btn btn-secondary btn-sm';
          addBtn.textContent = '+ Turno';
          addBtn.addEventListener('click', function () {
            var nextShift = suggestNextShift(dayRules);
            state.rules.push({
              dayOfWeek: wd.day,
              startTime: nextShift.startTime,
              endTime: nextShift.endTime,
              isActive: true
            });
            state.rulesDirty = true;
            renderAvailabilityEditor();
          });

          head.appendChild(headLeft);
          head.appendChild(addBtn);
          box.appendChild(head);

          if (dayRules.length === 0) {
            var note = document.createElement('div');
            note.className = 'item-meta';
            note.textContent = 'Sem atendimento neste dia.';
            box.appendChild(note);
          } else {
            if (!hasActiveRules) {
              var inactiveNote = document.createElement('div');
              inactiveNote.className = 'item-meta';
              inactiveNote.textContent = 'Dia desativado — não aparecerá no agendamento público.';
              box.appendChild(inactiveNote);
            }
            dayRules.forEach(function (rule) {
              var row = document.createElement('div');
              row.className = 'shift-row';

              function createShiftAmPmSelect(ariaLabel) {
                var sel = document.createElement('select');
                sel.className = 'time-ampm-select' + (getTimeFormat() === '12h' ? '' : ' hidden');
                sel.setAttribute('aria-label', ariaLabel);
                var optAm = document.createElement('option');
                optAm.value = 'AM';
                optAm.textContent = 'AM';
                var optPm = document.createElement('option');
                optPm.value = 'PM';
                optPm.textContent = 'PM';
                sel.appendChild(optAm);
                sel.appendChild(optPm);
                return sel;
              }

              var startWrap = document.createElement('div');
              startWrap.className = 'time-control';
              var startInput = document.createElement('input');
              startInput.type = 'text';
              startInput.className = 'time-input';
              startInput.inputMode = 'numeric';
              startInput.maxLength = 5;
              startInput.autocomplete = 'off';
              var startAmPm = createShiftAmPmSelect('Período inicial AM ou PM');
              startWrap.appendChild(startInput);
              startWrap.appendChild(startAmPm);
              attachFlexibleTimeInput(startInput, startAmPm, function (parsedStart) {
                if (parsedStart) {
                  rule.startTime = parsedStart;
                }
                state.rulesDirty = true;
                updateRulesDirtyBadge();
              });
              setTimeInputValue(startInput, rule.startTime);

              var sep = document.createElement('span');
              sep.textContent = 'até';

              var endWrap = document.createElement('div');
              endWrap.className = 'time-control';
              var endInput = document.createElement('input');
              endInput.type = 'text';
              endInput.className = 'time-input';
              endInput.inputMode = 'numeric';
              endInput.maxLength = 5;
              endInput.autocomplete = 'off';
              var endAmPm = createShiftAmPmSelect('Período final AM ou PM');
              endWrap.appendChild(endInput);
              endWrap.appendChild(endAmPm);
              attachFlexibleTimeInput(endInput, endAmPm, function (parsedEnd) {
                if (parsedEnd) {
                  rule.endTime = parsedEnd;
                }
                state.rulesDirty = true;
                updateRulesDirtyBadge();
              });
              setTimeInputValue(endInput, rule.endTime);

              var rmBtn = document.createElement('button');
              rmBtn.type = 'button';
              rmBtn.className = 'btn btn-danger btn-sm';
              rmBtn.textContent = 'Remover';
              rmBtn.addEventListener('click', function () {
                var idx = state.rules.indexOf(rule);
                if (idx >= 0) {
                  state.rules.splice(idx, 1);
                  state.rulesDirty = true;
                  renderAvailabilityEditor();
                }
              });

              row.appendChild(startWrap);
              row.appendChild(sep);
              row.appendChild(endWrap);
              row.appendChild(rmBtn);
              box.appendChild(row);
            });
          }

          el.weeklyEditor.appendChild(box);
        });

        el.overridesList.textContent = '';
        if (state.overrides.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'empty';
          empty.textContent = 'Nenhum bloqueio ou abertura extra futura cadastrada.';
          el.overridesList.appendChild(empty);
          return;
        }

        state.overrides.forEach(function (ov, index) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';
          var title = document.createElement('div');
          title.className = 'item-title';
          title.textContent = formatDateBr(ov.date) + ' • ' + (ov.type === 'BLOCK' ? 'Bloqueio' : 'Abertura extra');

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          var rangeText = ov.startTime && ov.endTime
            ? formatTimeRangeDisplay(ov.startTime, ov.endTime, ' – ')
            : (ov.type === 'OPEN' ? 'Abertura em feriado • grade normal' : 'Dia inteiro');
          meta.textContent = rangeText + (ov.reason ? ' • ' + ov.reason : '');

          main.appendChild(title);
          main.appendChild(meta);

          var rmBtn = document.createElement('button');
          rmBtn.type = 'button';
          rmBtn.className = 'btn btn-danger btn-sm';
          rmBtn.textContent = 'Remover';
          rmBtn.disabled = state.availabilitySaving;
          rmBtn.addEventListener('click', async function () {
            showAlert('');
            var nextOverrides = state.savedOverrides.filter(function (_item, i) { return i !== index; });
            rmBtn.disabled = true;
            try {
              await persistOverrides(nextOverrides, 'Bloqueio/abertura removido com sucesso.');
            } finally {
              rmBtn.disabled = false;
            }
          });

          card.appendChild(main);
          card.appendChild(rmBtn);
          el.overridesList.appendChild(card);
        });
      }

      async function persistOverrides(nextOverrides, successMessage) {
        state.availabilitySaving = true;
        try {
          var data = await apiFetch('/api/panel/availability', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rules: serializeRules(state.savedRules),
              overrides: serializeOverrides(nextOverrides)
            })
          });
          state.savedRules = cloneList(data.rules || []);
          if (!state.rulesDirty) {
            state.rules = cloneList(data.rules || []);
          }
          state.savedOverrides = cloneList(data.overrides || []);
          state.overrides = cloneList(data.overrides || []);
          renderAvailabilityEditor();
          ensureHolidaysLoadedForYears(Object.keys(state.holidaysByYear).map(Number), true).then(function () {
            if (state.activeTab === 'availability') {
              renderHolidaysList(state.holidaysByYear[Number(el.holidaysYearSelect ? el.holidaysYearSelect.value : 0)] || []);
            }
          }).catch(function () {});
          showAlert(successMessage, 'ok');
          return true;
        } catch (err) {
          state.overrides = cloneList(state.savedOverrides);
          renderAvailabilityEditor();
          showAlert(err.message, 'error');
          return false;
        } finally {
          state.availabilitySaving = false;
        }
      }

      function computeDefaultHolidayYears() {
        var baseYear = Number((getLocalTodayIso() || '').slice(0, 4)) || new Date().getFullYear();
        return [baseYear, baseYear + 1];
      }

      function syncHolidaysYearOptions(availableYears, preferredYear) {
        if (!el.holidaysYearSelect) return;
        var defaults = computeDefaultHolidayYears();
        var merged = defaults.concat(state.holidayAvailableYears || []).concat(availableYears || []);
        var unique = [];
        merged.forEach(function (y) {
          var yr = Number(y);
          if (Number.isInteger(yr) && yr >= 2000 && yr <= 2100 && unique.indexOf(yr) === -1) {
            unique.push(yr);
          }
        });
        unique.sort(function (a, b) { return a - b; });

        var currentValues = Array.from(el.holidaysYearSelect.options || []).map(function (o) {
          return Number(o.value);
        });
        var prevVal = Number(el.holidaysYearSelect.value);
        var changed = currentValues.length !== unique.length || currentValues.some(function (v, idx) {
          return v !== unique[idx];
        });

        if (changed) {
          el.holidaysYearSelect.textContent = '';
          unique.forEach(function (y) {
            var opt = document.createElement('option');
            opt.value = String(y);
            opt.textContent = String(y);
            el.holidaysYearSelect.appendChild(opt);
          });
        }

        var desired = Number(preferredYear) || (unique.indexOf(prevVal) !== -1 ? prevVal : defaults[0]);
        if (unique.indexOf(desired) === -1) desired = defaults[0];
        el.holidaysYearSelect.value = String(desired);
      }

      function renderHolidaysSummary(holidays) {
        if (!el.holidaysSummary) return;
        el.holidaysSummary.textContent = '';
        if (!holidays || holidays.length === 0) {
          el.holidaysSummary.classList.add('hidden');
          return;
        }
        var openCount = 0;
        var blockedCount = 0;
        var pastCount = 0;
        holidays.forEach(function (h) {
          if (h.isPast) pastCount += 1;
          else if (h.isOpen) openCount += 1;
          else blockedCount += 1;
        });

        var totalSpan = document.createElement('span');
        totalSpan.className = 'badge';
        totalSpan.textContent = holidays.length + ' feriados no ano';
        el.holidaysSummary.appendChild(totalSpan);

        var blockedSpan = document.createElement('span');
        blockedSpan.className = 'holiday-status-pill is-blocked';
        blockedSpan.textContent = blockedCount + (blockedCount === 1 ? ' bloqueado' : ' bloqueados');
        el.holidaysSummary.appendChild(blockedSpan);

        var openSpan = document.createElement('span');
        openSpan.className = 'holiday-status-pill is-open';
        openSpan.textContent = openCount + (openCount === 1 ? ' aberto para atendimento' : ' abertos para atendimento');
        el.holidaysSummary.appendChild(openSpan);

        if (pastCount > 0) {
          var pastSpan = document.createElement('span');
          pastSpan.className = 'holiday-status-pill is-past';
          pastSpan.textContent = pastCount + (pastCount === 1 ? ' passado' : ' passados');
          el.holidaysSummary.appendChild(pastSpan);
        }

        el.holidaysSummary.classList.remove('hidden');
      }

      function renderHolidaysList(holidays) {
        if (!el.holidaysList) return;
        renderHolidaysSummary(holidays);
        el.holidaysList.textContent = '';
        if (!holidays || holidays.length === 0) {
          el.holidaysList.appendChild(
            createEmptyState('Nenhum feriado encontrado', 'Tente atualizar a lista para este ano.')
          );
          return;
        }

        holidays.forEach(function (h) {
          var card = document.createElement('div');
          card.className = 'item-card holiday-card ' + (h.isPast ? 'is-past' : (h.isOpen ? 'is-open' : 'is-blocked'));

          var main = document.createElement('div');
          main.className = 'item-main';

          var title = document.createElement('div');
          title.className = 'item-title';

          var dateText = document.createElement('strong');
          dateText.textContent = formatDateBr(h.date) + ' — ' + h.name;
          title.appendChild(dateText);

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          var statusText = h.isPast
            ? 'Passado'
            : (h.isOpen
              ? (h.customStartTime && h.customEndTime
                ? 'Aberto (' + formatTimeDisplay(h.customStartTime) + '–' + formatTimeDisplay(h.customEndTime) + ')'
                : 'Aberto para atendimento')
              : 'Bloqueado');
          meta.textContent = (h.weekday ? h.weekday + ' • ' : '') + statusText;

          main.appendChild(title);
          main.appendChild(meta);
          card.appendChild(main);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          if (h.isPast) {
            var pastBadge = document.createElement('span');
            pastBadge.className = 'holiday-status-pill is-past';
            pastBadge.textContent = 'Passado';
            actions.appendChild(pastBadge);
          } else {
            var actionBtn = document.createElement('button');
            actionBtn.type = 'button';
            actionBtn.className = h.isOpen ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
            actionBtn.textContent = h.isOpen ? 'Voltar para bloqueado' : 'Abrir para atendimento';
            actionBtn.disabled = Boolean(state.holidayTogglePending[h.date]);
            actionBtn.addEventListener('click', async function () {
              actionBtn.disabled = true;
              await toggleHolidayOpenState(h, !h.isOpen);
            });
            actions.appendChild(actionBtn);
          }
          card.appendChild(actions);

          el.holidaysList.appendChild(card);
        });
      }

      async function loadHolidays(forceRefresh) {
        syncHolidaysYearOptions(state.holidayAvailableYears);
        var yearVal = el.holidaysYearSelect ? Number(el.holidaysYearSelect.value) : computeDefaultHolidayYears()[0];
        var skTimer = null;
        var skShownAt = 0;
        if (!Array.isArray(state.holidaysByYear[yearVal]) && el.holidaysList) {
          skTimer = setTimeout(function () {
            skTimer = null;
            skShownAt = Date.now();
            renderCardListSkeleton(el.holidaysList, 4);
          }, SKELETON_DELAY_MS);
        }
        try {
          await ensureHolidaysLoadedForYears([yearVal], forceRefresh !== false);
          if (skTimer) {
            clearTimeout(skTimer);
            skTimer = null;
          }
          if (skShownAt > 0) {
            var remaining = SKELETON_MIN_SHOW_MS - (Date.now() - skShownAt);
            if (remaining > 0) {
              await new Promise(function (resolve) { setTimeout(resolve, remaining); });
            }
          }
          syncHolidaysYearOptions(state.holidayAvailableYears, yearVal);
          renderHolidaysList(state.holidaysByYear[yearVal] || []);
          if (skShownAt > 0 && el.holidaysList) {
            triggerContentReveal(el.holidaysList);
          }
        } finally {
          if (skTimer) {
            clearTimeout(skTimer);
            skTimer = null;
          }
        }
      }

      async function loadAvailability(forceRefresh) {
        var reqSeq = ++state.availabilityLoadSeq;
        await swrFetch(
          '/api/panel/availability',
          function (data) {
            state.savedRules = cloneList((data && data.rules) || []);
            state.rules = cloneList((data && data.rules) || []);
            state.savedOverrides = cloneList((data && data.overrides) || []);
            state.overrides = cloneList((data && data.overrides) || []);
            state.rulesDirty = false;
            renderAvailabilityEditor();
          },
          {
            force: forceRefresh === true,
            isStale: function () { return reqSeq !== state.availabilityLoadSeq; },
            onLoading: function () {
              if (el.weeklyEditor) renderCardListSkeleton(el.weeklyEditor, 5);
            }
          }
        );
        await loadHolidays(true).catch(function () {});
      }

      /* ---------- Tab: Pacientes & Ficha Dedicada ---------- */
      var AVATAR_PALETTES = [
        { bg: '#e6f3ef', fg: '#1f6f5b' },
        { bg: '#dbeafe', fg: '#1d4ed8' },
        { bg: '#fef3c7', fg: '#92400e' },
        { bg: '#fce7f3', fg: '#9d174d' },
        { bg: '#ede9fe', fg: '#5b21b6' }
      ];

      function getInitials(name) {
        var parts = String(name || '').trim().split(/\\s+/).filter(Boolean);
        if (parts.length === 0) return '?';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }

      function getAvatarPalette(name) {
        var s = String(name || 'P');
        var sum = 0;
        for (var i = 0; i < s.length; i += 1) sum += s.charCodeAt(i);
        return AVATAR_PALETTES[sum % AVATAR_PALETTES.length];
      }

      function calcAgeYears(birthIso) {
        if (!birthIso || !/^\\d{4}-\\d{2}-\\d{2}$/.test(birthIso)) return null;
        var todayIso = getLocalTodayIso();
        var bParts = birthIso.split('-');
        var tParts = todayIso.split('-');
        var age = Number(tParts[0]) - Number(bParts[0]);
        var mDiff = Number(tParts[1]) - Number(bParts[1]);
        if (mDiff < 0 || (mDiff === 0 && Number(tParts[2]) < Number(bParts[2]))) {
          age -= 1;
        }
        return age >= 0 && age <= 130 ? age : null;
      }

      function formatAgeLabel(birthIso) {
        var age = calcAgeYears(birthIso);
        return age === null ? '—' : age + (age === 1 ? ' ano' : ' anos');
      }

      function syncPatientColsCheckboxes() {
        el.patientColsPopover.querySelectorAll('input[data-col-key]').forEach(function (chk) {
          var key = chk.getAttribute('data-col-key');
          chk.checked = state.patientCols[key] !== false;
        });
      }

      function getVisiblePatientCols() {
        return PATIENT_COLS.filter(function (c) {
          return !state.patientCols || state.patientCols[c.key] !== false;
        });
      }

      function renderPatientsTable(patients) {
        var list = patients || state.patients || [];
        var activeCols = getVisiblePatientCols();

        el.patientsThead.textContent = '';
        var headTr = document.createElement('tr');
        var thName = document.createElement('th');
        thName.textContent = 'Paciente';
        headTr.appendChild(thName);
        activeCols.forEach(function (c) {
          var th = document.createElement('th');
          th.textContent = c.label;
          headTr.appendChild(th);
        });
        el.patientsThead.appendChild(headTr);

        el.patientsTbody.textContent = '';
        if (el.patientsScrollWrap) {
          el.patientsScrollWrap.classList.remove('is-loading');
          el.patientsScrollWrap.classList.toggle('hidden', list.length === 0);
        }
        if (list.length === 0) {
          el.patientsEmpty.classList.remove('hidden');
          return;
        }
        el.patientsEmpty.classList.add('hidden');

        list.forEach(function (p) {
          var tr = document.createElement('tr');
          tr.addEventListener('click', function () {
            openPatientProfile(p.id).catch(function (e) { showAlert(e.message, 'error'); });
          });

          var tdPatient = document.createElement('td');
          tdPatient.className = 'pt-cell-main';
          var cell = document.createElement('div');
          cell.className = 'patient-cell';
          var pal = getAvatarPalette(p.name);
          var av = document.createElement('span');
          av.className = 'patient-avatar';
          av.style.background = pal.bg;
          av.style.color = pal.fg;
          av.textContent = getInitials(p.socialName || p.name);

          var nameWrap = document.createElement('div');
          var nameStrong = document.createElement('div');
          nameStrong.className = 'privacy-blur';
          nameStrong.style.fontWeight = '700';
          nameStrong.textContent = p.name;
          nameWrap.appendChild(nameStrong);
          if (p.socialName) {
            var sn = document.createElement('div');
            sn.className = 'item-meta privacy-blur';
            sn.style.fontSize = '0.76rem';
            sn.textContent = 'Nome social: ' + p.socialName;
            nameWrap.appendChild(sn);
          }
          if (p.activePackage) {
            var pkgSpan = document.createElement('span');
            pkgSpan.className = 'pkg-progress';
            pkgSpan.style.marginTop = '4px';
            pkgSpan.textContent = 'Pacote ' + p.activePackage.usedSessions + '/' + p.activePackage.totalSessions;
            nameWrap.appendChild(pkgSpan);
          }

          cell.appendChild(av);
          cell.appendChild(nameWrap);
          tdPatient.appendChild(cell);
          tr.appendChild(tdPatient);

          activeCols.forEach(function (c) {
            var td = document.createElement('td');
            td.setAttribute('data-col-label', c.label);
            if (c.key === 'status') {
              td.className = 'pt-cell-status';
              var stBadge = document.createElement('span');
              stBadge.className = p.status === 'INACTIVE' ? 'status-pill' : 'status-pill status-CONFIRMED';
              stBadge.textContent = p.status === 'INACTIVE' ? 'Inativo' : 'Ativo';
              td.appendChild(stBadge);
            } else if (c.key === 'age') {
              td.className = 'pt-cell-field';
              td.textContent = formatAgeLabel(p.birthDate);
            } else if (c.key === 'email') {
              td.className = 'pt-cell-field privacy-blur';
              td.textContent = p.email || '—';
            } else if (c.key === 'phone') {
              td.className = 'pt-cell-field privacy-blur';
              td.textContent = formatBrPhone(extractBrPhoneDigits(p.phone));
              td.style.whiteSpace = 'nowrap';
            } else if (c.key === 'group') {
              td.className = 'pt-cell-field';
              td.textContent = GROUP_LABELS[p.patientGroup] || 'Adulto';
            } else if (c.key === 'tags') {
              td.className = 'pt-cell-field';
              var tags = Array.isArray(p.tags) ? p.tags : [];
              if (tags.length === 0) {
                td.textContent = '—';
              } else {
                var row = document.createElement('div');
                row.className = 'tag-chips-row';
                tags.slice(0, 3).forEach(function (t) {
                  var chip = document.createElement('span');
                  chip.className = 'tag-chip';
                  chip.textContent = t;
                  row.appendChild(chip);
                });
                if (tags.length > 3) {
                  var more = document.createElement('span');
                  more.className = 'item-meta';
                  more.textContent = '+' + (tags.length - 3);
                  row.appendChild(more);
                }
                td.appendChild(row);
              }
            } else if (c.key === 'sessions') {
              td.className = 'pt-cell-field';
              var count = typeof p.sessionsCount === 'number' ? p.sessionsCount : (p.appointmentsCount || 0);
              td.textContent = String(count);
              td.style.fontWeight = '700';
            } else if (c.key === 'plan') {
              td.className = 'pt-cell-field';
              td.textContent = PLAN_LABELS[p.billingPlan] || 'Por sessão';
            }
            tr.appendChild(td);
          });

          el.patientsTbody.appendChild(tr);
        });
      }

      async function loadPatients(queryText, forceRefresh) {
        var reqSeq = ++state.patientsLoadSeq;
        var params = new URLSearchParams();
        var q = queryText !== undefined ? queryText : el.patientSearch.value.trim();
        var st = el.patientFilterStatus.value;
        var grp = el.patientFilterGroup.value;
        if (q) params.set('q', q);
        if (st) params.set('status', st);
        if (grp) params.set('group', grp);
        var qs = params.toString();
        try {
          await swrFetch(
            '/api/panel/patients' + (qs ? '?' + qs : ''),
            function (data) {
              state.patients = (data && data.patients) || [];
              var n = state.patients.length;
              el.patientsTotalBadge.textContent = n + (n === 1 ? ' paciente' : ' pacientes');
              syncPatientColsCheckboxes();
              renderPatientsTable(state.patients);
            },
            {
              force: forceRefresh === true,
              revealEl: el.patientsScrollWrap,
              isStale: function () { return reqSeq !== state.patientsLoadSeq; },
              onLoading: function () {
                if (el.patientsEmpty) el.patientsEmpty.classList.add('hidden');
                if (el.patientsScrollWrap) {
                  el.patientsScrollWrap.classList.remove('hidden');
                  el.patientsScrollWrap.classList.add('is-loading');
                }
                renderPatientsTableSkeleton(5);
              }
            }
          );
        } finally {
          if (reqSeq === state.patientsLoadSeq && el.patientsScrollWrap) {
            el.patientsScrollWrap.classList.remove('is-loading');
          }
        }
      }

      function switchPatientProfilePane(pane) {
        state.pfPane = pane;
        var panes = ['personal', 'address', 'guardian', 'extra', 'sessions', 'records', 'documents'];
        panes.forEach(function (name) {
          var paneEl = document.getElementById('pf-pane-' + name);
          var navEl = document.getElementById('pf-nav-' + name);
          if (paneEl) paneEl.classList.toggle('hidden', name !== pane);
          if (navEl) navEl.classList.toggle('active', name === pane);
        });
        var hideFormActions = pane === 'sessions' || pane === 'records' || pane === 'documents';
        el.pfActionsBar.classList.toggle('hidden', hideFormActions);
        el.pfSaveTopBtn.classList.toggle('hidden', hideFormActions);
        if (pane === 'records' && state.currentPatientId) {
          Promise.all([loadPatientEvolutions(), loadEvolutionTemplates()])
            .catch(function (e) { showAlert(e.message, 'error'); });
        }
        if (pane === 'documents' && state.currentPatientId) {
          Promise.all([loadDocumentTemplates(), loadPatientDocuments()])
            .then(function () {
              renderTemplateSelectorForPatient();
            })
            .catch(function (e) { showAlert(e.message, 'error'); });
        }
      }

      function renderProfileTags() {
        el.pfTagsList.textContent = '';
        if (!state.pfTags || state.pfTags.length === 0) {
          var empty = document.createElement('span');
          empty.className = 'item-meta';
          empty.textContent = 'Nenhuma etiqueta adicionada.';
          el.pfTagsList.appendChild(empty);
          return;
        }
        state.pfTags.forEach(function (tag, idx) {
          var chip = document.createElement('span');
          chip.className = 'tag-chip';
          var txt = document.createElement('span');
          txt.textContent = tag;
          var rm = document.createElement('button');
          rm.type = 'button';
          rm.className = 'tag-chip-rm';
          rm.innerHTML = '&times;';
          rm.setAttribute('aria-label', 'Remover etiqueta');
          rm.addEventListener('click', function () {
            state.pfTags.splice(idx, 1);
            renderProfileTags();
          });
          chip.appendChild(txt);
          chip.appendChild(rm);
          el.pfTagsList.appendChild(chip);
        });
      }

      function addPatientTag(raw) {
        var clean = String(raw || '').trim().slice(0, 40);
        if (!clean) return;
        if (state.pfTags.length >= 20) return;
        var exists = state.pfTags.some(function (t) { return t.toLowerCase() === clean.toLowerCase(); });
        if (!exists) {
          state.pfTags.push(clean);
          renderProfileTags();
        }
      }

      function updateProfileStatusBadge() {
        var inactive = el.pfStatus.value === 'INACTIVE';
        el.pfStatusBadge.textContent = inactive ? 'Inativo' : 'Ativo';
        el.pfStatusBadge.className = inactive ? 'badge badge-warn' : 'badge';
      }

      function updateProfileAgeField() {
        var birthIso = getDateIso(el.pfBirth);
        el.pfAge.value = formatAgeLabel(birthIso);
      }

      async function lookupViaCep(silent) {
        var digits = String(el.pfZip.value || '').replace(/\\D/g, '');
        if (digits.length !== 8) {
          if (!silent) el.pfZipHint.textContent = 'Informe um CEP com 8 dígitos.';
          return;
        }
        el.pfZipHint.textContent = 'Buscando endereço...';
        var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 3500) : null;
        try {
          var res = await fetch('https://viacep.com.br/ws/' + digits + '/json/', ctrl ? { signal: ctrl.signal } : undefined);
          if (!res.ok) throw new Error('CEP indisponível');
          var data = await res.json();
          if (data && !data.erro) {
            if (data.logradouro && !el.pfStreet.value.trim()) el.pfStreet.value = data.logradouro;
            if (data.bairro && !el.pfNeighborhood.value.trim()) el.pfNeighborhood.value = data.bairro;
            if (data.localidade) el.pfCity.value = data.localidade;
            if (data.uf) el.pfState.value = String(data.uf).toUpperCase();
            el.pfZipHint.textContent = 'Endereço preenchido pelo CEP.';
          } else {
            el.pfZipHint.textContent = silent ? '' : 'CEP não encontrado; preencha manualmente.';
          }
        } catch {
          el.pfZipHint.textContent = silent ? '' : 'Não foi possível consultar o CEP; preencha manualmente.';
        } finally {
          if (timer) clearTimeout(timer);
        }
      }

      function openNewPatientProfile() {
        showAlert('');
        showBoxError(el.pfError, '');
        state.currentPatientId = null;
        el.pfForm.reset();
        el.pfTitle.textContent = 'Novo paciente';
        el.pfHeaderNewApptBtn.classList.add('hidden');
        if (el.pfIntakeLinkBtn) el.pfIntakeLinkBtn.classList.add('hidden');
        el.pfExportBtn.classList.add('hidden');
        if (el.pfFinRespCpf) el.pfFinRespCpf.value = '';
        state.currentPatientPackages = [];
        renderPatientPackages();
        el.pfSaveTopBtn.textContent = 'Cadastrar paciente';
        el.pfSaveBtn.textContent = 'Cadastrar paciente';
        el.pfStatus.value = 'ACTIVE';
        el.pfGroup.value = 'ADULT';
        el.pfPlan.value = 'PER_SESSION';
        el.pfSendReminders.checked = true;
        if (el.pfWaitingList) el.pfWaitingList.checked = false;
        if (el.pfWaitingListPref) el.pfWaitingListPref.value = '';
        if (el.pfWaitingListPrefWrap) el.pfWaitingListPrefWrap.classList.add('hidden');
        el.pfHasSocialName.checked = false;
        el.pfSocialNameWrap.classList.add('hidden');
        setDateIso(el.pfBirth, '', false);
        el.pfAge.value = '—';
        el.pfZipHint.textContent = '';
        state.pfTags = [];
        renderProfileTags();
        updateProfileStatusBadge();
        el.pfNavSessions.classList.add('hidden');
        el.pfNavRecords.classList.add('hidden');
        el.pfNavDocuments.classList.add('hidden');
        el.pfSessionsList.textContent = '';
        state.currentPatientDetail = null;
        state.currentPatientAppointments = [];
        state.patientEvolutions = [];
        state.patientDocuments = [];
        switchPatientProfilePane('personal');
        switchTab('patient-form', true);
      }

      async function openPatientProfile(patientId, initialPane) {
        showAlert('');
        showBoxError(el.pfError, '');
        var data = await apiFetch('/api/panel/patients/' + encodeURIComponent(patientId));
        var p = data.patient;
        state.currentPatientId = p.id;
        state.currentPatientDetail = p;
        state.currentPatientAppointments = data.appointments || [];
        el.pfTitle.textContent = p.name || 'Ficha do paciente';
        el.pfHeaderNewApptBtn.classList.remove('hidden');
        if (el.pfIntakeLinkBtn) el.pfIntakeLinkBtn.classList.remove('hidden');
        el.pfExportBtn.classList.remove('hidden');
        el.pfSaveTopBtn.textContent = 'Salvar alterações';
        el.pfSaveBtn.textContent = 'Salvar alterações';

        el.pfName.value = p.name || '';
        el.pfGroup.value = p.patientGroup || 'ADULT';
        el.pfStatus.value = p.status || 'ACTIVE';
        el.pfHasSocialName.checked = Boolean(p.socialName);
        el.pfSocialNameWrap.classList.toggle('hidden', !p.socialName);
        el.pfSocialName.value = p.socialName || '';
        el.pfEmail.value = p.email || '';
        el.pfPhone.value = formatBrPhone(extractBrPhoneDigits(p.phone));
        el.pfSecondaryPhone.value = formatBrPhone(extractBrPhoneDigits(p.secondaryPhone || ''));
        el.pfCpf.value = formatCpf(p.cpf || '');
        el.pfRg.value = p.rg || '';
        el.pfGender.value = p.gender || '';
        setDateIso(el.pfBirth, p.birthDate || '', false);
        updateProfileAgeField();
        el.pfNotes.value = p.notes || '';
        el.pfSendReminders.checked = p.sendReminders !== false;

        el.pfZip.value = formatCep(p.zipCode || '');
        el.pfZipHint.textContent = '';
        el.pfStreet.value = p.street || '';
        el.pfNumber.value = p.addressNumber || '';
        el.pfComplement.value = p.addressComplement || '';
        el.pfNeighborhood.value = p.neighborhood || '';
        el.pfCity.value = p.city || '';
        el.pfState.value = p.state || '';

        el.pfGuardianName.value = p.guardianName || '';
        el.pfGuardianRel.value = p.guardianRelationship || '';
        el.pfGuardianPhone.value = formatBrPhone(extractBrPhoneDigits(p.guardianPhone || ''));
        el.pfGuardianCpf.value = formatCpf(p.guardianCpf || '');
        if (el.pfFinRespCpf) el.pfFinRespCpf.value = formatCpf(p.financialResponsibleCpf || '');
        state.currentPatientPackages = Array.isArray(p.packages) ? p.packages : [];
        if (el.pfPkgError) showBoxError(el.pfPkgError, '');
        renderPatientPackages();

        el.pfMod.value = p.preferredModality || '';
        el.pfPlan.value = p.billingPlan || 'PER_SESSION';
        el.pfCustomPrice.value = formatCentsToInput(p.customSessionPriceCents);
        if (el.pfWaitingList) el.pfWaitingList.checked = Boolean(p.waitingList);
        if (el.pfWaitingListPref) el.pfWaitingListPref.value = p.waitingListPreference || '';
        if (el.pfWaitingListPrefWrap) el.pfWaitingListPrefWrap.classList.toggle('hidden', !p.waitingList);
        state.pfTags = Array.isArray(p.tags) ? p.tags.slice() : [];
        el.pfTagInput.value = '';
        renderProfileTags();
        updateProfileStatusBadge();

        el.pfNavSessions.classList.remove('hidden');
        el.pfNavRecords.classList.remove('hidden');
        el.pfNavDocuments.classList.remove('hidden');
        el.recAnamnesis.value = p.anamnesisNotes || '';
        el.recHistory.value = p.clinicalHistory || '';
        el.recAnamnesisMsg.className = 'alert';
        el.recAnamnesisMsg.textContent = '';
        el.recEvoFormBox.classList.add('hidden');
        state.editingEvolutionId = null;
        el.pdocError.className = 'alert alert-error';
        el.pdocError.textContent = '';
        el.pdocTitle.value = '';
        el.pdocContent.value = '';
        el.pfSessionsList.textContent = '';
        if (!data.appointments || data.appointments.length === 0) {
          el.pfSessionsList.appendChild(
            createEmptyState(
              'Nenhuma sessão registrada',
              'Agende a primeira consulta para este paciente com os dados já preenchidos.',
              '+ Nova consulta',
              openNewAppointmentForCurrentPatient
            )
          );
        } else {
          data.appointments.forEach(function (appt) {
            el.pfSessionsList.appendChild(buildAppointmentRow(appt, {
              showDate: true,
              onRefresh: async function () {
                await openPatientProfile(p.id, 'sessions');
              }
            }));
          });
        }
        renderEvolutionAppointmentOptions();

        switchPatientProfilePane(initialPane || 'personal');
        switchTab('patient-form', true);
      }

      /* ---------- Prontuário & Documentos (CFP 06/2019) ---------- */
      function insertTextAtCursor(textareaEl, text) {
        if (!textareaEl) return;
        var start = typeof textareaEl.selectionStart === 'number' ? textareaEl.selectionStart : textareaEl.value.length;
        var end = typeof textareaEl.selectionEnd === 'number' ? textareaEl.selectionEnd : textareaEl.value.length;
        var before = textareaEl.value.slice(0, start);
        var after = textareaEl.value.slice(end);
        textareaEl.value = before + text + after;
        var nextPos = start + text.length;
        textareaEl.focus();
        if (typeof textareaEl.setSelectionRange === 'function') {
          textareaEl.setSelectionRange(nextPos, nextPos);
        }
      }

      function formatCpfDocDisplay(raw) {
        var digits = String(raw || '').replace(/\\D/g, '');
        return digits.length === 11 ? formatCpf(digits) : 'não informado';
      }

      function computeDocVarsPreview(body) {
        var p = state.currentPatientDetail || {};
        var prof = state.profile || {};
        var ageText = 'não informada';
        if (p.birthDate) {
          var ageNum = calcAgeYears(p.birthDate);
          if (ageNum !== null) ageText = ageNum === 1 ? '1 ano' : ageNum + ' anos';
        }
        var map = {
          paciente_nome: p.name || 'Paciente',
          paciente_cpf: formatCpfDocDisplay(p.cpf),
          paciente_idade: ageText,
          profissional_nome: prof.name || 'Profissional',
          profissional_crp: prof.crp || 'não informado',
          data_hoje: formatDateBr(getLocalTodayIso())
        };
        return String(body || '').replace(/\\{\\{\\s*([a-z0-9_]+)\\s*\\}\\}/gi, function (match, key) {
          var k = String(key || '').toLowerCase();
          return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : match;
        });
      }

      function renderEvolutionAppointmentOptions() {
        el.recEvoAppt.textContent = '';
        var noneOpt = document.createElement('option');
        noneOpt.value = '';
        noneOpt.textContent = 'Sem vínculo com consulta';
        el.recEvoAppt.appendChild(noneOpt);
        (state.currentPatientAppointments || []).forEach(function (appt) {
          var opt = document.createElement('option');
          opt.value = appt.id;
          opt.textContent = formatDateBr(appt.dateIso) + ' às ' + formatTimeDisplay(appt.time) + ' • ' + (STATUS_LABELS[appt.status] || appt.status);
          el.recEvoAppt.appendChild(opt);
        });
      }

      async function loadPatientEvolutions() {
        if (!state.currentPatientId) return;
        var data = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/evolutions');
        state.patientEvolutions = data.evolutions || [];
        renderPatientEvolutions();
      }

      function renderPatientEvolutions() {
        el.recEvoList.textContent = '';
        if (!state.patientEvolutions || state.patientEvolutions.length === 0) {
          el.recEvoList.appendChild(
            createEmptyState(
              'Nenhuma evolução clínica registrada',
              'Registre o acompanhamento das sessões neste prontuário.',
              '+ Nova evolução',
              function () { el.recEvoNewBtn.click(); }
            )
          );
          return;
        }
        state.patientEvolutions.forEach(function (evo) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';

          var title = document.createElement('div');
          title.className = 'item-title';
          var dateBadge = document.createElement('span');
          dateBadge.className = 'badge';
          dateBadge.textContent = formatDateBr(evo.sessionDate);
          title.appendChild(dateBadge);
          if (evo.title) {
            var tSpan = document.createElement('span');
            tSpan.textContent = evo.title;
            title.appendChild(tSpan);
          }

          var body = document.createElement('div');
          body.className = 'evo-content';
          body.textContent = evo.content;

          main.appendChild(title);
          main.appendChild(body);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-secondary btn-sm';
          editBtn.textContent = 'Editar';
          editBtn.addEventListener('click', function () {
            openEvolutionForm(evo);
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Excluir';
          delBtn.addEventListener('click', function () {
            requestDeleteEvolution(evo);
          });

          actions.appendChild(editBtn);
          actions.appendChild(delBtn);

          card.appendChild(main);
          card.appendChild(actions);
          el.recEvoList.appendChild(card);
        });
      }

      function openEvolutionForm(evo, prefill) {
        showBoxError(el.recEvoError, '');
        renderEvolutionAppointmentOptions();
        if (evo) {
          state.editingEvolutionId = evo.id;
          el.recEvoFormTitle.textContent = 'Editar evolução clínica';
          setDateIso(el.recEvoDate, evo.sessionDate, false);
          el.recEvoAppt.value = evo.appointmentId || '';
          el.recEvoTitle.value = evo.title || '';
          el.recEvoContent.value = evo.content || '';
        } else {
          state.editingEvolutionId = null;
          el.recEvoFormTitle.textContent = 'Nova evolução clínica';
          setDateIso(el.recEvoDate, (prefill && prefill.sessionDate) || getLocalTodayIso(), false);
          el.recEvoAppt.value = (prefill && prefill.appointmentId) || '';
          el.recEvoTitle.value = (prefill && prefill.title) || '';
          el.recEvoContent.value = (prefill && prefill.content) || '';
        }
        el.recEvoFormBox.classList.remove('hidden');
        el.recEvoContent.focus();
      }

      function requestDeleteEvolution(evo) {
        openConfirmModal({
          title: 'Excluir evolução clínica?',
          patientName: (state.currentPatientDetail && state.currentPatientDetail.name) || 'Paciente',
          dateTimeLabel: formatDateBr(evo.sessionDate) + (evo.title ? ' • ' + evo.title : ''),
          description: 'Este registro clínico será removido permanentemente do prontuário.',
          confirmText: 'Excluir registro',
          confirmBtnClass: 'btn-danger-solid',
          showReason: false,
          onConfirm: async function () {
            await apiFetch('/api/panel/evolutions/' + encodeURIComponent(evo.id), {
              method: 'DELETE'
            });
            showAlert('Evolução removida com sucesso.', 'ok');
            await loadPatientEvolutions();
          }
        });
      }

      async function loadDocumentTemplates(forceReload) {
        await swrFetch(
          '/api/panel/document-templates',
          function (data) {
            state.docTemplates = (data && data.templates) || [];
            state.docTemplatesLoaded = true;
            renderDocumentTemplatesList();
          },
          {
            force: Boolean(forceReload),
            onLoading: function () {
              renderCardListSkeleton(el.docTplList, 3);
            }
          }
        );
      }

      function renderDocumentTemplatesList() {
        el.docTplList.textContent = '';
        if (!state.docTemplates || state.docTemplates.length === 0) {
          el.docTplList.appendChild(
            createEmptyState(
              'Nenhum modelo cadastrado.',
              'Crie um modelo para gerar atestados, declarações e encaminhamentos rapidamente.',
              null,
              null,
              'file'
            )
          );
          return;
        }
        state.docTemplates.forEach(function (tpl) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';
          var title = document.createElement('div');
          title.className = 'item-title';
          var tText = document.createElement('span');
          tText.textContent = tpl.title;
          title.appendChild(tText);

          var catBadge = document.createElement('span');
          catBadge.className = 'badge badge-info';
          catBadge.textContent = DOC_CATEGORY_LABELS[tpl.category] || tpl.category;
          title.appendChild(catBadge);

          if (tpl.isDefault) {
            var defBadge = document.createElement('span');
            defBadge.className = 'badge';
            defBadge.textContent = 'Padrão';
            title.appendChild(defBadge);
          }

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          meta.textContent = (tpl.body || '').replace(/\\s+/g, ' ').slice(0, 140) + ((tpl.body || '').length > 140 ? '...' : '');

          main.appendChild(title);
          main.appendChild(meta);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-secondary btn-sm';
          editBtn.textContent = 'Editar';
          editBtn.addEventListener('click', function () {
            openTemplateEditor(tpl, false);
          });

          var dupBtn = document.createElement('button');
          dupBtn.type = 'button';
          dupBtn.className = 'btn btn-secondary btn-sm';
          dupBtn.textContent = 'Duplicar';
          dupBtn.addEventListener('click', function () {
            openTemplateEditor(tpl, true);
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Excluir';
          delBtn.addEventListener('click', function () {
            requestDeleteTemplate(tpl);
          });

          actions.appendChild(editBtn);
          actions.appendChild(dupBtn);
          actions.appendChild(delBtn);

          card.appendChild(main);
          card.appendChild(actions);
          el.docTplList.appendChild(card);
        });
      }

      function openTemplateEditor(tpl, asDuplicate) {
        showBoxError(el.dtplError, '');
        if (tpl && !asDuplicate) {
          state.editingTemplateId = tpl.id;
          el.dtplModalTitle.textContent = 'Editar modelo de documento';
          el.dtplTitle.value = tpl.title || '';
          el.dtplCategory.value = tpl.category || 'OUTRO';
          el.dtplBody.value = tpl.body || '';
        } else if (tpl && asDuplicate) {
          state.editingTemplateId = null;
          el.dtplModalTitle.textContent = 'Duplicar modelo de documento';
          el.dtplTitle.value = (tpl.title || 'Modelo') + ' (Cópia)';
          el.dtplCategory.value = tpl.category || 'OUTRO';
          el.dtplBody.value = tpl.body || '';
        } else {
          state.editingTemplateId = null;
          el.dtplModalTitle.textContent = 'Novo modelo de documento';
          el.dtplTitle.value = '';
          el.dtplCategory.value = 'ATESTADO';
          el.dtplBody.value = '';
        }
        el.docTemplateModal.classList.remove('hidden');
        el.dtplTitle.focus();
      }

      function requestDeleteTemplate(tpl) {
        openConfirmModal({
          title: 'Excluir modelo de documento?',
          patientName: tpl.title,
          dateTimeLabel: DOC_CATEGORY_LABELS[tpl.category] || tpl.category,
          description: 'Documentos já emitidos anteriormente para pacientes permanecerão preservados no histórico.',
          confirmText: 'Excluir modelo',
          confirmBtnClass: 'btn-danger-solid',
          showReason: false,
          onConfirm: async function () {
            await apiFetch('/api/panel/document-templates/' + encodeURIComponent(tpl.id), {
              method: 'DELETE'
            });
            showAlert('Modelo removido com sucesso.', 'ok');
            await loadDocumentTemplates(true);
            if (state.currentPatientId) {
              renderTemplateSelectorForPatient();
            }
          }
        });
      }

      function renderTemplateSelectorForPatient() {
        var currentVal = el.pdocTemplate.value;
        el.pdocTemplate.textContent = '';
        var blankOpt = document.createElement('option');
        blankOpt.value = '';
        blankOpt.textContent = 'Selecionar modelo ou redigir do zero...';
        el.pdocTemplate.appendChild(blankOpt);
        (state.docTemplates || []).forEach(function (tpl) {
          var opt = document.createElement('option');
          opt.value = tpl.id;
          opt.textContent = tpl.title;
          el.pdocTemplate.appendChild(opt);
        });
        if (currentVal && (state.docTemplates || []).some(function (t) { return t.id === currentVal; })) {
          el.pdocTemplate.value = currentVal;
        }
      }

      async function loadPatientDocuments() {
        if (!state.currentPatientId) return;
        var data = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/documents');
        state.patientDocuments = data.documents || [];
        renderPatientDocuments();
      }

      function openDocumentViewModal(doc) {
        var prof = state.profile || {};
        el.dvProfName.textContent = prof.name || 'Profissional';
        el.dvProfCrp.textContent = prof.crp ? 'CRP: ' + prof.crp : '';
        el.dvDocTitle.textContent = doc.title;
        el.dvDocCat.textContent = DOC_CATEGORY_LABELS[doc.category] || doc.category;
        el.dvDocBody.textContent = doc.content;
        el.dvIssuedDate.textContent = doc.issuedDateBr || formatDateBr((doc.issuedAt || '').slice(0, 10));
        el.dvSignName.textContent = prof.name || 'Profissional';
        el.dvSignCrp.textContent = prof.crp ? 'Psicólogo(a) — CRP ' + prof.crp : 'Psicólogo(a)';
        el.docViewModal.classList.remove('hidden');
      }

      function requestDeleteIssuedDocument(doc) {
        openConfirmModal({
          title: 'Excluir documento emitido?',
          patientName: doc.title,
          dateTimeLabel: doc.issuedDateBr || '',
          description: 'Este documento será removido do histórico do paciente.',
          confirmText: 'Excluir documento',
          confirmBtnClass: 'btn-danger-solid',
          showReason: false,
          onConfirm: async function () {
            await apiFetch('/api/panel/documents/' + encodeURIComponent(doc.id), {
              method: 'DELETE'
            });
            showAlert('Documento removido com sucesso.', 'ok');
            await loadPatientDocuments();
          }
        });
      }

      function renderPatientDocuments() {
        el.pdocList.textContent = '';
        if (!state.patientDocuments || state.patientDocuments.length === 0) {
          el.pdocList.appendChild(
            createEmptyState(
              'Nenhum documento emitido',
              'Selecione um modelo acima ou redija o texto para emitir e imprimir.'
            )
          );
          return;
        }
        state.patientDocuments.forEach(function (doc) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';
          var title = document.createElement('div');
          title.className = 'item-title';
          var tSpan = document.createElement('span');
          tSpan.textContent = doc.title;
          title.appendChild(tSpan);
          var badge = document.createElement('span');
          badge.className = 'badge badge-info';
          badge.textContent = DOC_CATEGORY_LABELS[doc.category] || doc.category;
          title.appendChild(badge);

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          meta.textContent = 'Emitido em ' + (doc.issuedDateBr || formatDateBr((doc.issuedAt || '').slice(0, 10)));

          main.appendChild(title);
          main.appendChild(meta);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          var viewBtn = document.createElement('button');
          viewBtn.type = 'button';
          viewBtn.className = 'btn btn-primary btn-sm';
          viewBtn.textContent = 'Visualizar / Imprimir';
          viewBtn.addEventListener('click', function () {
            openDocumentViewModal(doc);
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Excluir';
          delBtn.addEventListener('click', function () {
            requestDeleteIssuedDocument(doc);
          });

          actions.appendChild(viewBtn);
          actions.appendChild(delBtn);

          card.appendChild(main);
          card.appendChild(actions);
          el.pdocList.appendChild(card);
        });
      }

      /* ---------- Tab: Financeiro, Pix e Recibo ---------- */
      async function loadFinance(forceRefresh) {
        var reqSeq = ++state.financeLoadSeq;
        var monthIso = state.financeMonth || getLocalTodayIso().slice(0, 7);
        state.financeMonth = monthIso;
        var mParts = monthIso.split('-');
        el.finMonthLabel.textContent = MONTHS_PT[Number(mParts[1]) - 1] + ' de ' + mParts[0];

        var qs = new URLSearchParams({
          month: monthIso,
          paymentStatus: el.finFilterStatus.value || 'ALL'
        });
        try {
          await swrFetch(
            '/api/panel/finance?' + qs.toString(),
            function (data) {
              setMetricCardsLoading([el.finReceived, el.finPending, el.finOverdue], false);
              var summary = (data && data.summary) || { receivedCents: 0, pendingCents: 0, overdueCents: 0 };
              el.finReceived.textContent = formatBrlFromCents(summary.receivedCents || 0);
              el.finPending.textContent = formatBrlFromCents(summary.pendingCents || 0);
              el.finOverdue.textContent = formatBrlFromCents(summary.overdueCents || 0);

              state.financeItems = (data && data.items) || [];
              el.finTbody.textContent = '';
              if (el.finScrollWrap) {
                el.finScrollWrap.classList.remove('is-loading');
                el.finScrollWrap.classList.toggle('hidden', state.financeItems.length === 0);
              }
              if (state.financeItems.length === 0) {
                el.finEmpty.classList.remove('hidden');
                return;
              }
              el.finEmpty.classList.add('hidden');

              state.financeItems.forEach(function (item) {
                var tr = document.createElement('tr');
                tr.style.cursor = 'default';

                var tdPat = document.createElement('td');
                tdPat.className = 'fin-cell-patient';
                var patName = document.createElement('div');
                patName.className = 'privacy-blur';
                patName.style.fontWeight = '700';
                patName.textContent = item.patient.name;
                var patMod = document.createElement('div');
                patMod.className = 'item-meta';
                patMod.style.fontSize = '0.76rem';
                patMod.textContent = (item.modality === 'IN_PERSON' ? 'Presencial' : 'Online') + ' • ' + (STATUS_LABELS[item.status] || item.status);
                tdPat.appendChild(patName);
                tdPat.appendChild(patMod);
                tr.appendChild(tdPat);

                var tdDate = document.createElement('td');
                tdDate.className = 'fin-cell-date';
                tdDate.textContent = formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time);
                tdDate.style.whiteSpace = 'nowrap';
                tr.appendChild(tdDate);

                var tdVal = document.createElement('td');
                tdVal.className = 'fin-cell-value privacy-blur';
                tdVal.style.fontWeight = '700';
                tdVal.style.whiteSpace = 'nowrap';
                tdVal.textContent = item.priceCents !== null && item.priceCents !== undefined ? formatBrlFromCents(item.priceCents) : 'Sem valor';
                tr.appendChild(tdVal);

                var tdStatus = document.createElement('td');
                tdStatus.className = 'fin-cell-status';
                var badge = document.createElement('span');
                if (item.paymentStatus === 'PAID') {
                  badge.className = 'status-pill status-CONFIRMED';
                  badge.textContent = 'Pago' + (item.paymentMethod ? ' • ' + (PAYMENT_METHOD_LABELS[item.paymentMethod] || item.paymentMethod) : '');
                } else if (item.paymentStatus === 'EXEMPT') {
                  badge.className = 'status-pill';
                  badge.textContent = 'Isento';
                } else if (item.isOverdue) {
                  badge.className = 'status-pill status-CANCELLED';
                  badge.textContent = 'Em atraso';
                } else {
                  badge.className = 'status-pill status-PENDING';
                  badge.textContent = 'Pendente';
                }
                tdStatus.appendChild(badge);
                tr.appendChild(tdStatus);

                var tdAct = document.createElement('td');
                tdAct.className = 'fin-cell-actions';
                var actWrap = document.createElement('div');
                actWrap.className = 'item-actions';

                if (item.paymentStatus === 'PENDING') {
                  var pixBtn = document.createElement('button');
                  pixBtn.type = 'button';
                  pixBtn.className = 'btn btn-secondary btn-sm';
                  pixBtn.textContent = 'Cobrar via Pix';
                  pixBtn.addEventListener('click', function () {
                    openPixChargeModal(item).catch(function (e) { showAlert(e.message, 'error'); });
                  });
                  actWrap.appendChild(pixBtn);

                  var payBtn = document.createElement('button');
                  payBtn.type = 'button';
                  payBtn.className = 'btn btn-primary btn-sm';
                  payBtn.textContent = 'Marcar como pago';
                  payBtn.addEventListener('click', function () {
                    openPayModal(item);
                  });
                  actWrap.appendChild(payBtn);

                  var exBtn = document.createElement('button');
                  exBtn.type = 'button';
                  exBtn.className = 'btn btn-secondary btn-sm';
                  exBtn.textContent = 'Isentar';
                  exBtn.addEventListener('click', function () {
                    requestExemptSession(item);
                  });
                  actWrap.appendChild(exBtn);
                } else if (item.paymentStatus === 'PAID') {
                  var recBtn = document.createElement('button');
                  recBtn.type = 'button';
                  recBtn.className = 'btn btn-secondary btn-sm';
                  recBtn.textContent = 'Recibo';
                  recBtn.addEventListener('click', function () {
                    openReceiptModal(item);
                  });
                  actWrap.appendChild(recBtn);
                } else {
                  var noneTxt = document.createElement('span');
                  noneTxt.className = 'item-meta';
                  noneTxt.textContent = '—';
                  actWrap.appendChild(noneTxt);
                }

                tdAct.appendChild(actWrap);
                tr.appendChild(tdAct);
                el.finTbody.appendChild(tr);
              });
            },
            {
              force: forceRefresh === true,
              revealEl: el.finScrollWrap,
              isStale: function () { return reqSeq !== state.financeLoadSeq; },
              onLoading: function () {
                if (el.finEmpty) el.finEmpty.classList.add('hidden');
                if (el.finScrollWrap) {
                  el.finScrollWrap.classList.remove('hidden');
                  el.finScrollWrap.classList.add('is-loading');
                }
                setMetricCardsLoading([el.finReceived, el.finPending, el.finOverdue], true);
                renderFinanceTableSkeleton(5);
              }
            }
          );
        } finally {
          if (reqSeq === state.financeLoadSeq) {
            setMetricCardsLoading([el.finReceived, el.finPending, el.finOverdue], false);
            if (el.finScrollWrap) el.finScrollWrap.classList.remove('is-loading');
          }
        }
      }

      async function openPixChargeModal(item) {
        showBoxError(el.pxError, '');
        el.pxSuccess.className = 'alert alert-ok';
        el.pxSuccess.textContent = '';
        var data = await apiFetch('/api/panel/appointments/' + encodeURIComponent(item.id) + '/pix', {
          method: 'POST'
        });
        state.pixCurrentApptId = item.id;
        el.pxSummary.textContent = item.patient.name + ' • ' + formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time) + ' • ' + data.amountFormatted;
        el.pxQrImg.src = data.qrCodeDataUrl;
        el.pxBrcode.value = data.brCode;
        el.pxCopyBtn.textContent = 'Copiar código Pix';

        if (data.whatsappUrl) {
          el.pxWaBtn.href = data.whatsappUrl;
          el.pxWaBtn.classList.remove('hidden');
        } else {
          el.pxWaBtn.classList.add('hidden');
        }

        el.pxEmailBtn.disabled = !data.patientEmail;
        el.pxEmailBtn.textContent = data.patientEmail
          ? 'Enviar cobrança por e-mail'
          : 'Paciente sem e-mail cadastrado';

        el.pixChargeModal.classList.remove('hidden');
      }

      function openPayModal(item) {
        showBoxError(el.payError, '');
        state.payCurrentApptId = item.id;
        var priceText = item.priceCents ? formatBrlFromCents(item.priceCents) : 'Sem valor definido';
        el.paySummary.textContent = item.patient.name + ' • ' + formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time) + ' (' + priceText + ')';
        el.payMethod.value = 'PIX';
        el.payNotes.value = '';
        el.payModal.classList.remove('hidden');
      }

      async function refreshAfterPaymentChange() {
        var jobs = [loadFinance(), loadOverview()];
        if (state.activeTab === 'agenda') {
          jobs.push(loadAgenda());
        } else if (state.activeTab === 'patient-form' && state.currentPatientId) {
          jobs.push(openPatientProfile(state.currentPatientId, state.pfPane || 'sessions'));
        }
        await Promise.all(jobs);
      }

      function requestExemptSession(item) {
        openConfirmModal({
          title: 'Isentar sessão?',
          patientName: item.patient.name,
          dateTimeLabel: formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time),
          modality: item.modality,
          description: 'Esta sessão passará para a situação Isenta e não entrará no saldo a receber.',
          confirmText: 'Confirmar isenção',
          confirmBtnClass: 'btn-warn-solid',
          showReason: false,
          onConfirm: async function () {
            await apiFetch('/api/panel/appointments/' + encodeURIComponent(item.id) + '/exempt', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            showAlert('Sessão marcada como isenta.', 'ok');
            await refreshAfterPaymentChange();
          }
        });
      }

      function openReceiptModal(item) {
        var prof = state.profile || {};
        el.rcProfName.textContent = prof.name || 'Profissional';
        el.rcProfCrp.textContent = prof.crp ? 'CRP: ' + prof.crp : '';
        el.rcPatientName.textContent = item.patient.name || 'Paciente';
        el.rcPatientCpf.textContent = item.patient.cpf ? formatCpf(item.patient.cpf) : 'Não informado';
        el.rcSessionDate.textContent = formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time);
        el.rcAmount.textContent = item.priceCents !== null && item.priceCents !== undefined ? formatBrlFromCents(item.priceCents) : 'R$ 0,00';
        el.rcMethod.textContent = item.paymentMethod ? (PAYMENT_METHOD_LABELS[item.paymentMethod] || item.paymentMethod) : 'Não informado';
        el.rcPaidAt.textContent = item.paidAt ? formatDateBr(item.paidAt.slice(0, 10)) : formatDateBr(getLocalTodayIso());
        el.receiptModal.classList.remove('hidden');
      }

      /* ---------- Navegação de abas & sub-rotas ---------- */
      var TAB_TO_PATH = {
        overview: '/painel',
        'new-appointment': '/painel/nova-consulta',
        agenda: '/painel/agenda',
        requests: '/painel/pedidos',
        patients: '/painel/pacientes',
        'patient-form': '/painel/pacientes',
        finance: '/painel/financeiro',
        availability: '/painel/horarios',
        settings: '/painel/configuracoes'
      };

      var PATH_TO_TAB = {
        '/painel': 'overview',
        '/painel/meu-dia': 'overview',
        '/painel/nova-consulta': 'new-appointment',
        '/painel/agenda': 'agenda',
        '/painel/pedidos': 'requests',
        '/painel/pacientes': 'patients',
        '/painel/financeiro': 'finance',
        '/painel/horarios': 'availability',
        '/painel/configuracoes': 'settings'
      };

      var TAB_TITLES = {
        overview: 'Meu Dia · VernaPsi',
        'new-appointment': 'Nova consulta · VernaPsi',
        agenda: 'Agenda · VernaPsi',
        requests: 'Pedidos de agendamento · VernaPsi',
        patients: 'Pacientes · VernaPsi',
        'patient-form': 'Ficha do paciente · VernaPsi',
        finance: 'Financeiro · VernaPsi',
        availability: 'Horários e Bloqueios · VernaPsi',
        settings: 'Configurações · VernaPsi'
      };

      function normalizePathname(pathname) {
        var clean = String(pathname || '/painel').split('?')[0].split('#')[0];
        if (clean.length > 1) clean = clean.replace(/\\/+$/, '');
        return clean || '/painel';
      }

      function resolveTabFromPathname(pathname) {
        var norm = normalizePathname(pathname);
        if (norm === '/login') {
          var nextParam = new URLSearchParams(window.location.search).get('next');
          if (nextParam) {
            var nextNorm = normalizePathname(nextParam);
            if (PATH_TO_TAB[nextNorm]) return PATH_TO_TAB[nextNorm];
          }
          return 'overview';
        }
        return PATH_TO_TAB[norm] || 'overview';
      }

      function isModifiedNavigationEvent(ev) {
        return Boolean(ev && (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0));
      }

      function syncRouteForTab(tabName, historyMode) {
        var nextTitle = TAB_TITLES[tabName] || 'Meu Dia · VernaPsi';
        if (document.title !== nextTitle) {
          document.title = nextTitle;
        }
        if (historyMode === 'none' || !window.history || typeof window.history.pushState !== 'function') {
          return;
        }
        var targetPath = TAB_TO_PATH[tabName] || '/painel';
        var currentPath = normalizePathname(window.location.pathname);
        if (currentPath === targetPath && !window.location.search) {
          return;
        }
        if (historyMode === 'replace' && typeof window.history.replaceState === 'function') {
          window.history.replaceState({ tab: tabName }, nextTitle, targetPath);
        } else if (currentPath !== targetPath) {
          window.history.pushState({ tab: tabName }, nextTitle, targetPath);
        }
      }

      function applyTabVisibilityDom(tabName) {
        state.activeTab = tabName;
        toggleMobileSidebar(false);
        var activeNavTab = tabName === 'patient-form' ? 'patients' : tabName;
        document.querySelectorAll('.nav-item').forEach(function (linkEl) {
          linkEl.classList.toggle('active', linkEl.getAttribute('data-tab') === activeNavTab);
        });
        ['overview', 'new-appointment', 'agenda', 'requests', 'patients', 'finance', 'patient-form', 'availability', 'settings'].forEach(function (name) {
          document.getElementById('tab-' + name).classList.toggle('hidden', name !== tabName);
        });
      }

      function loadTabData(tabName, skipAutoInit) {
        if (tabName === 'overview') return loadOverview();
        if (tabName === 'new-appointment' && !skipAutoInit) return openNewAppointmentScreen();
        if (tabName === 'agenda') return loadAgenda();
        if (tabName === 'requests') {
          el.requestsWaBanner.classList.remove('visible');
          return loadBookingRequests();
        }
        if (tabName === 'patients') return loadPatients();
        if (tabName === 'finance') return loadFinance();
        if (tabName === 'availability') return loadAvailability();
        if (tabName === 'settings') {
          var jobs = [loadGoogleCalendarsSettings().catch(function () {})];
          if (state.settingsPane === 'documents') {
            jobs.push(loadDocumentTemplates());
          }
          if (state.settingsPane === 'evo-templates') {
            jobs.push(loadEvolutionTemplates());
          }
          return Promise.all(jobs);
        }
        return Promise.resolve();
      }

      function switchTab(tabName, skipAutoInit, historyMode) {
        applyTabVisibilityDom(tabName);
        syncRouteForTab(tabName, historyMode || 'push');

        Promise.resolve(loadTabData(tabName, skipAutoInit)).catch(function (e) {
          if (e && e.message) showAlert(e.message, 'error');
        });
      }

      document.querySelectorAll('.nav-item').forEach(function (linkEl) {
        linkEl.addEventListener('click', function (ev) {
          if (isModifiedNavigationEvent(ev)) return;
          ev.preventDefault();
          showAlert('');
          switchTab(linkEl.getAttribute('data-tab'), false, 'push');
        });
      });

      if (el.brandHomeBtn) {
        el.brandHomeBtn.addEventListener('click', function (ev) {
          if (isModifiedNavigationEvent(ev)) return;
          ev.preventDefault();
          showAlert('');
          switchTab('overview', false, 'push');
          toggleMobileSidebar(false);
          if (typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
      }

      window.addEventListener('popstate', function () {
        if (!state.profile) return;
        showAlert('');
        var tabFromUrl = resolveTabFromPathname(window.location.pathname);
        switchTab(tabFromUrl, false, 'none');
      });
      el.menuToggleBtn.addEventListener('click', function () { toggleMobileSidebar(true); });
      el.sidebarCloseBtn.addEventListener('click', function () { toggleMobileSidebar(false); });
      el.sidebarBackdrop.addEventListener('click', function () { toggleMobileSidebar(false); });

      function flashButtonCopied(btn, copiedText, defaultText) {
        if (!btn) return;
        if (btn._copyTimer) clearTimeout(btn._copyTimer);
        btn.textContent = copiedText;
        btn.classList.add('is-copied');
        btn._copyTimer = setTimeout(function () {
          btn.textContent = defaultText;
          btn.classList.remove('is-copied');
          btn._copyTimer = null;
        }, 1800);
      }

      el.copyLinkBtn.addEventListener('click', async function () {
        if (!state.profile) return;
        var url = window.location.origin + state.profile.publicBookingPath;
        try {
          await navigator.clipboard.writeText(url);
          flashButtonCopied(el.copyLinkBtn, 'Copiado!', 'Copiar link');
        } catch {
          showAlert('Copie manualmente o link: ' + url, 'ok');
        }
      });

      async function performLogout() {
        toggleMobileSidebar(false);
        clearPanelMemoryCache();
        try {
          var res = await fetch('/auth/logout', { method: 'POST' });
          if (!res.ok) throw new Error('Não foi possível encerrar a sessão.');
          window.location.href = '/login';
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Erro ao sair do painel.', 'error');
        }
      }

      el.logoutBtn.addEventListener('click', performLogout);
      if (el.mobileLogoutBtn) {
        el.mobileLogoutBtn.addEventListener('click', performLogout);
      }

      document.querySelectorAll('a[href^="/auth/google"]').forEach(function (gLink) {
        gLink.addEventListener('click', function () {
          clearPanelMemoryCache();
        });
      });

      el.newApptOpenBtn.addEventListener('click', function () { openNewAppointmentScreen(); });
      el.ovwNewApptBtn.addEventListener('click', function () { openNewAppointmentScreen(); });
      el.ovwCopyLinkBtn.addEventListener('click', async function () {
        if (!state.profile) return;
        var url = window.location.origin + state.profile.publicBookingPath;
        try {
          await navigator.clipboard.writeText(url);
          flashButtonCopied(el.ovwCopyLinkBtn, 'Link copiado!', 'Copiar link público');
        } catch {
          showAlert('Copie manualmente o link: ' + url, 'ok');
        }
      });
      el.ovwPendingActionBtn.addEventListener('click', function () { switchTab('requests'); });
      el.ovwSeeAllRequestsBtn.addEventListener('click', function () { switchTab('requests'); });
      el.agendaRequestsBtn.addEventListener('click', function () { switchTab('requests'); });
      if (el.ovwFocusToggleBtn) {
        el.ovwFocusToggleBtn.addEventListener('click', function () {
          applyOverviewFocusMode(!state.focusMode);
        });
      }
      if (el.ovwFocusEmptyNewBtn) {
        el.ovwFocusEmptyNewBtn.addEventListener('click', function () {
          openNewAppointmentScreen({ date: (state.myDayData && state.myDayData.todayDateIso) || getLocalTodayIso() });
        });
      }
      el.ovwRefreshBtn.addEventListener('click', function () { loadOverview(true).catch(function (e) { showAlert(e.message, 'error'); }); });
      el.refreshApptsBtn.addEventListener('click', function () { loadAgenda(true).catch(function (e) { showAlert(e.message, 'error'); }); });
      el.refreshRequestsBtn.addEventListener('click', function () { loadBookingRequests(true).catch(function (e) { showAlert(e.message, 'error'); }); });

      /* ---------- Modais Stage 2: Tarefas, Reagendamento, Bloqueio de Período, Lista de Espera ---------- */
      var agendaItemOnSaveRefresh = null;

      function updateAgendaItemTimesVisibility() {
        if (!el.aiTimesRow || !el.aiAllDay) return;
        el.aiTimesRow.classList.toggle('hidden', el.aiAllDay.checked);
      }

      function openAgendaItemModal(item, prefill, onSaved) {
        if (!el.agendaItemModal) return;
        agendaItemOnSaveRefresh = typeof onSaved === 'function' ? onSaved : loadAgenda;
        showBoxError(el.aiError, '');
        populateAgendaPatientSelects(undefined, item ? (item.patientId || '') : ((prefill && prefill.patientId) || ''));
        if (state.patients.length === 0) {
          apiFetch('/api/panel/patients')
            .then(function (d) {
              state.patients = d.patients || [];
              populateAgendaPatientSelects(undefined, item ? (item.patientId || '') : ((prefill && prefill.patientId) || ''));
            })
            .catch(function () {});
        }

        if (item) {
          state.editingAgendaItemId = item.id;
          el.aiModalTitle.textContent = 'Editar tarefa ou compromisso';
          el.aiTitle.value = item.title || '';
          el.aiCategory.value = item.category || 'PERSONAL';
          setDateIso(el.aiDate, item.dateIso || getLocalTodayIso(), false);
          el.aiAllDay.checked = Boolean(item.allDay);
          setTimeInputValue(el.aiStart, item.startTime || '09:00');
          setTimeInputValue(el.aiEnd, item.endTime || '10:00');
          el.aiBlocksAvailability.checked = Boolean(item.blocksAvailability);
          el.aiPatient.value = item.patientId || '';
          el.aiNotes.value = item.notes || '';
          el.aiToggleCompleteBtn.classList.remove('hidden');
          el.aiToggleCompleteBtn.textContent = item.completed ? 'Reabrir' : 'Concluir';
          el.aiDeleteBtn.classList.remove('hidden');
        } else {
          state.editingAgendaItemId = null;
          el.aiModalTitle.textContent = 'Nova tarefa ou compromisso';
          el.aiTitle.value = (prefill && prefill.title) || '';
          el.aiCategory.value = (prefill && prefill.category) || 'PERSONAL';
          setDateIso(el.aiDate, (prefill && prefill.dateIso) || state.agendaCursorIso || getLocalTodayIso(), false);
          el.aiAllDay.checked = Boolean(prefill && prefill.allDay);
          var defStart = (prefill && prefill.startTime) || '09:00';
          var sm = toMins(defStart);
          var defEnd = (prefill && prefill.endTime) || (sm !== null ? minsToTime(Math.min(23 * 60 + 55, sm + 60)) : '10:00');
          setTimeInputValue(el.aiStart, defStart);
          setTimeInputValue(el.aiEnd, defEnd);
          el.aiBlocksAvailability.checked = Boolean(prefill && prefill.blocksAvailability);
          el.aiPatient.value = (prefill && prefill.patientId) || '';
          el.aiNotes.value = '';
          el.aiToggleCompleteBtn.classList.add('hidden');
          el.aiDeleteBtn.classList.add('hidden');
        }
        updateAgendaItemTimesVisibility();
        updateTimeInputPlaceholders();
        el.agendaItemModal.classList.remove('hidden');
        el.aiTitle.focus();
      }

      function openRescheduleModal(appt, onSaved, prefill) {
        if (!el.rescheduleModal || !appt) return;
        state.rescheduleAppt = appt;
        state.rescheduleOnRefresh = typeof onSaved === 'function' ? onSaved : loadAgenda;
        showBoxError(el.rsError, '');

        el.rsSummary.textContent = '';
        var sTitle = document.createElement('strong');
        sTitle.className = 'privacy-blur';
        sTitle.textContent = (appt.patient && appt.patient.name) || 'Paciente';
        var sSub = document.createElement('div');
        sSub.className = 'item-meta';
        sSub.style.marginTop = '2px';
        sSub.textContent = 'Atual: ' + formatDateBr(appt.dateIso) + ' · ' + formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
        el.rsSummary.appendChild(sTitle);
        el.rsSummary.appendChild(sSub);

        setDateIso(el.rsDate, (prefill && prefill.date) || appt.dateIso || getLocalTodayIso(), false);
        setTimeInputValue(el.rsStart, (prefill && prefill.time) || appt.time || '09:00');
        setTimeInputValue(el.rsEnd, (prefill && prefill.endTime) || appt.endTime || '09:50');
        if (el.rsScopeSingle) el.rsScopeSingle.checked = true;
        if (el.rsScopeWrap) {
          el.rsScopeWrap.classList.toggle('hidden', !appt.recurrenceGroupId);
        }
        updateTimeInputPlaceholders();
        el.rescheduleModal.classList.remove('hidden');
      }

      function resetBlockRangeConfirmation() {
        state.blockRangePendingConfirm = false;
        if (el.brImpactBox) el.brImpactBox.classList.add('hidden');
        if (el.brImpactList) el.brImpactList.textContent = '';
        if (el.brSubmitBtn) el.brSubmitBtn.textContent = 'Bloquear período';
      }

      function openBlockRangeModal() {
        if (!el.blockRangeModal) return;
        showBoxError(el.brError, '');
        var baseIso = state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso();
        setDateIso(el.brStartDate, baseIso, false);
        setDateIso(el.brEndDate, baseIso, false);
        el.brReason.value = '';
        resetBlockRangeConfirmation();
        el.blockRangeModal.classList.remove('hidden');
      }

      async function openWaitlistModal(forceRefresh) {
        if (!el.waitlistModal || !el.wlBody) return;
        el.waitlistModal.classList.remove('hidden');
        try {
          await swrFetch(
            '/api/panel/waiting-list',
            function (res) {
              var patients = (res && res.patients) || [];
              if (el.agendaWaitlistBadge) el.agendaWaitlistBadge.textContent = String(patients.length);
              el.wlBody.textContent = '';
              if (patients.length === 0) {
                el.wlBody.appendChild(
                  createEmptyState(
                    'Nenhum paciente ativo está marcado na lista de espera.',
                    'Marque um paciente na ficha dele para facilitar encaixes quando surgir um horário.',
                    null,
                    null,
                    'users'
                  )
                );
                return;
              }
              patients.forEach(function (pat) {
                var row = document.createElement('div');
                row.className = 'waiting-list-item';

                var main = document.createElement('div');
                main.className = 'waiting-list-item-main';
                var nm = document.createElement('strong');
                nm.className = 'privacy-blur';
                nm.style.fontSize = '0.9rem';
                nm.textContent = pat.name || 'Paciente';
                main.appendChild(nm);

                var meta = document.createElement('div');
                meta.className = 'item-meta';
                meta.style.fontSize = '0.78rem';
                var ph = document.createElement('span');
                ph.className = 'privacy-blur';
                ph.textContent = formatBrPhone(extractBrPhoneDigits(pat.phone));
                meta.appendChild(ph);
                if (pat.waitingListPreference) {
                  meta.appendChild(document.createTextNode(' · ' + pat.waitingListPreference));
                }
                main.appendChild(meta);

                var actions = document.createElement('div');
                actions.className = 'item-actions';
                if (pat.whatsappUrl) {
                  var wa = document.createElement('a');
                  wa.className = 'btn btn-secondary btn-sm';
                  wa.href = pat.whatsappUrl;
                  wa.target = '_blank';
                  wa.rel = 'noopener noreferrer';
                  wa.textContent = 'WhatsApp';
                  actions.appendChild(wa);
                }
                var agBtn = document.createElement('button');
                agBtn.type = 'button';
                agBtn.className = 'btn btn-primary btn-sm';
                agBtn.textContent = 'Agendar';
                agBtn.addEventListener('click', function () {
                  el.waitlistModal.classList.add('hidden');
                  var fullPat = (state.patients || []).find(function (p) { return p.id === pat.id; }) || pat;
                  openNewAppointmentScreen({
                    date: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso(),
                    modality: pat.preferredModality || undefined,
                    patient: fullPat
                  });
                });
                actions.appendChild(agBtn);

                row.appendChild(main);
                row.appendChild(actions);
                el.wlBody.appendChild(row);
              });
            },
            {
              force: forceRefresh === true,
              onLoading: function () {
                renderCardListSkeleton(el.wlBody, 3);
              }
            }
          );
        } catch (err) {
          el.wlBody.textContent = '';
          var errBox = document.createElement('div');
          errBox.className = 'empty';
          errBox.textContent = (err && err.message) || 'Não foi possível carregar a lista de espera.';
          el.wlBody.appendChild(errBox);
        }
      }

      /* ---------- Agenda Views & Nav ---------- */
      if (el.viewYearBtn) el.viewYearBtn.addEventListener('click', function () { state.agendaView = 'year'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewMonthBtn.addEventListener('click', function () { state.agendaView = 'month'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewWeekBtn.addEventListener('click', function () { state.agendaView = 'week'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewDayBtn.addEventListener('click', function () { state.agendaView = 'day'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewListBtn.addEventListener('click', function () { state.agendaView = 'list'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });

      if (el.agendaTypeAll) el.agendaTypeAll.addEventListener('click', function () { state.agendaTypeFilter = 'all'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      if (el.agendaTypeSessions) el.agendaTypeSessions.addEventListener('click', function () { state.agendaTypeFilter = 'sessions'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      if (el.agendaTypeTasks) el.agendaTypeTasks.addEventListener('click', function () { state.agendaTypeFilter = 'tasks'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });

      if (el.agendaMobileMoreBtn && el.tabAgenda) {
        el.agendaMobileMoreBtn.addEventListener('click', function () {
          var expanded = el.tabAgenda.classList.toggle('is-mobile-expanded');
          el.agendaMobileMoreBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        });
      }

      if (el.agendaFiltersBtn && el.agendaFiltersPopover) {
        el.agendaFiltersBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (el.agendaNewMenu) el.agendaNewMenu.classList.add('hidden');
          var opening = el.agendaFiltersPopover.classList.contains('hidden');
          el.agendaFiltersPopover.classList.toggle('hidden', !opening);
          el.agendaFiltersBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        });
        el.agendaFiltersPopover.addEventListener('click', function (ev) { ev.stopPropagation(); });
      }
      if (el.afApplyBtn) {
        el.afApplyBtn.addEventListener('click', function () {
          state.agendaFilters = {
            patientId: el.afPatient ? el.afPatient.value : '',
            modality: el.afModality ? el.afModality.value : '',
            pendingPayment: el.afPayPending ? Boolean(el.afPayPending.checked) : false,
            missingEvolution: el.afNoEvolution ? Boolean(el.afNoEvolution.checked) : false
          };
          if (el.agendaFiltersPopover) el.agendaFiltersPopover.classList.add('hidden');
          if (el.agendaFiltersBtn) el.agendaFiltersBtn.setAttribute('aria-expanded', 'false');
          loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
        });
      }
      if (el.afClearBtn) {
        el.afClearBtn.addEventListener('click', function () {
          state.agendaFilters = { patientId: '', modality: '', pendingPayment: false, missingEvolution: false };
          if (el.afPatient) el.afPatient.value = '';
          if (el.afModality) el.afModality.value = '';
          if (el.afPayPending) el.afPayPending.checked = false;
          if (el.afNoEvolution) el.afNoEvolution.checked = false;
          if (el.agendaFiltersPopover) el.agendaFiltersPopover.classList.add('hidden');
          if (el.agendaFiltersBtn) el.agendaFiltersBtn.setAttribute('aria-expanded', 'false');
          loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
        });
      }

      if (el.agendaNewBtn && el.agendaNewMenu) {
        el.agendaNewBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (el.agendaFiltersPopover) el.agendaFiltersPopover.classList.add('hidden');
          var opening = el.agendaNewMenu.classList.contains('hidden');
          el.agendaNewMenu.classList.toggle('hidden', !opening);
          el.agendaNewBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        });
      }
      if (el.agendaNewSessionBtn) {
        el.agendaNewSessionBtn.addEventListener('click', function () {
          if (el.agendaNewMenu) el.agendaNewMenu.classList.add('hidden');
          openNewAppointmentScreen({ date: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso() });
        });
      }
      if (el.agendaNewTaskBtn) {
        el.agendaNewTaskBtn.addEventListener('click', function () {
          if (el.agendaNewMenu) el.agendaNewMenu.classList.add('hidden');
          openAgendaItemModal(null, { dateIso: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso() }, loadAgenda);
        });
      }
      if (el.agendaWaitlistBtn) {
        el.agendaWaitlistBtn.addEventListener('click', function () {
          openWaitlistModal();
        });
      }
      if (el.agendaBlockRangeBtn) {
        el.agendaBlockRangeBtn.addEventListener('click', function () {
          openBlockRangeModal();
        });
      }
      if (el.monthSelectedNewTaskBtn) {
        el.monthSelectedNewTaskBtn.addEventListener('click', function () {
          openAgendaItemModal(null, { dateIso: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso() }, loadAgenda);
        });
      }

      if (el.sqSessionBtn) {
        el.sqSessionBtn.addEventListener('click', function () {
          var tgt = state.slotQuickTarget;
          closeSlotQuickMenu();
          if (tgt) openNewAppointmentScreen({ date: tgt.dateIso, time: tgt.time, endTime: tgt.endTime || undefined });
        });
      }
      if (el.sqTaskBtn) {
        el.sqTaskBtn.addEventListener('click', function () {
          var tgt = state.slotQuickTarget;
          closeSlotQuickMenu();
          if (tgt) openAgendaItemModal(null, { dateIso: tgt.dateIso, startTime: tgt.time, endTime: tgt.endTime || undefined }, loadAgenda);
        });
      }
      if (el.sqBlockBtn) {
        el.sqBlockBtn.addEventListener('click', function () {
          var tgt = state.slotQuickTarget;
          closeSlotQuickMenu();
          if (tgt) openBlockCreateModal(tgt.dateIso, tgt.time, tgt.endTime || undefined);
        });
      }
      if (el.sqCancelBtn) {
        el.sqCancelBtn.addEventListener('click', function () {
          closeSlotQuickMenu();
        });
      }

      document.addEventListener('click', function (ev) {
        if (el.agendaNewMenu && !el.agendaNewMenu.classList.contains('hidden') && !el.agendaNewMenu.contains(ev.target)) {
          el.agendaNewMenu.classList.add('hidden');
          if (el.agendaNewBtn) el.agendaNewBtn.setAttribute('aria-expanded', 'false');
        }
        if (el.agendaFiltersPopover && !el.agendaFiltersPopover.classList.contains('hidden') && !el.agendaFiltersPopover.contains(ev.target)) {
          el.agendaFiltersPopover.classList.add('hidden');
          if (el.agendaFiltersBtn) el.agendaFiltersBtn.setAttribute('aria-expanded', 'false');
        }
        if (
          el.slotQuickMenu &&
          !el.slotQuickMenu.classList.contains('hidden') &&
          !el.slotQuickMenu.contains(ev.target) &&
          Date.now() >= state.suppressNextTimelineClickUntil
        ) {
          closeSlotQuickMenu();
        }
      });

      document.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape') return;
        closeSlotQuickMenu();
        if (el.agendaNewMenu) el.agendaNewMenu.classList.add('hidden');
        if (el.agendaFiltersPopover) el.agendaFiltersPopover.classList.add('hidden');
        [el.agendaItemModal, el.rescheduleModal, el.blockRangeModal, el.blockEditModal, el.waitlistModal].forEach(function (m) {
          if (m && !m.classList.contains('hidden')) m.classList.add('hidden');
        });
      });

      /* ---------- Listeners Modal Bloqueio ---------- */
      if (el.beAllDay) {
        el.beAllDay.addEventListener('change', updateBlockEditTimeVisibility);
      }
      if (el.beStart) attachFlexibleTimeInput(el.beStart, el.beStartAmPm);
      if (el.beEnd) attachFlexibleTimeInput(el.beEnd, el.beEndAmPm);
      if (el.beClose) el.beClose.addEventListener('click', function () { el.blockEditModal.classList.add('hidden'); });
      if (el.beCancelBtn) el.beCancelBtn.addEventListener('click', function () { el.blockEditModal.classList.add('hidden'); });
      if (el.blockEditModal) {
        el.blockEditModal.addEventListener('click', function (ev) {
          if (ev.target === el.blockEditModal) el.blockEditModal.classList.add('hidden');
        });
      }
      if (el.beFitBtn) {
        el.beFitBtn.addEventListener('click', function () {
          var ov = state.editingBlockOverride;
          if (!ov) return;
          var ovDate = String(ov.date || '').slice(0, 10);
          el.blockEditModal.classList.add('hidden');
          openNewAppointmentScreen({
            date: ovDate,
            time: ov.startTime || '09:00',
            endTime: ov.endTime || ''
          });
          switchTab('new-appointment', true);
        });
      }
      if (el.beDeleteBtn) {
        el.beDeleteBtn.addEventListener('click', async function () {
          var ov = state.editingBlockOverride;
          if (!ov || !ov.id) return;
          el.beDeleteBtn.disabled = true;
          showBoxError(el.beError, '');
          try {
            await apiFetch('/api/panel/availability/overrides/' + encodeURIComponent(ov.id), {
              method: 'DELETE'
            });
            el.blockEditModal.classList.add('hidden');
            state.editingBlockOverride = null;
            showAlert('Bloqueio removido.', 'ok');
            await loadAgenda(true);
          } catch (err) {
            showBoxError(el.beError, (err && err.message) || 'Erro ao remover bloqueio.');
          } finally {
            el.beDeleteBtn.disabled = false;
          }
        });
      }
      if (el.beForm) {
        el.beForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var ov = state.editingBlockOverride;
          showBoxError(el.beError, '');
          var dateIso = getDateIso(el.beDate);
          if (!dateIso) {
            showBoxError(el.beError, 'Informe uma data válida no formato dd/mm/aaaa.');
            return;
          }
          var isAllDay = Boolean(el.beAllDay && el.beAllDay.checked);
          var payload = {
            date: dateIso,
            startTime: null,
            endTime: null,
            reason: el.beReason ? (el.beReason.value.trim() || null) : null
          };
          if (!isAllDay) {
            var sTime = getTimeInput24h(el.beStart);
            var eTime = getTimeInput24h(el.beEnd);
            var sMin = toMins(sTime);
            var eMin = toMins(eTime);
            if (sMin === null || eMin === null || eMin <= sMin) {
              showBoxError(el.beError, 'O horário de término deve ser maior que o de início.');
              return;
            }
            payload.startTime = sTime;
            payload.endTime = eTime;
          }
          el.beSaveBtn.disabled = true;
          try {
            if (ov && ov.id) {
              await apiFetch('/api/panel/availability/overrides/' + encodeURIComponent(ov.id), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Bloqueio atualizado.', 'ok');
            } else {
              await apiFetch('/api/panel/availability/overrides', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  date: payload.date,
                  type: 'BLOCK',
                  startTime: payload.startTime,
                  endTime: payload.endTime,
                  reason: payload.reason
                })
              });
              showAlert('Bloqueio criado.', 'ok');
            }
            el.blockEditModal.classList.add('hidden');
            state.editingBlockOverride = null;
            await loadAgenda(true);
          } catch (err) {
            showBoxError(el.beError, (err && err.message) || 'Erro ao salvar bloqueio.');
          } finally {
            el.beSaveBtn.disabled = false;
          }
        });
      }

      /* ---------- Listeners Modais Stage 2 ---------- */
      if (el.aiAllDay) {
        el.aiAllDay.addEventListener('change', updateAgendaItemTimesVisibility);
      }
      if (el.aiStart) attachFlexibleTimeInput(el.aiStart, el.aiStartAmPm);
      if (el.aiEnd) attachFlexibleTimeInput(el.aiEnd, el.aiEndAmPm);
      if (el.aiClose) el.aiClose.addEventListener('click', function () { el.agendaItemModal.classList.add('hidden'); });
      if (el.aiCancelBtn) el.aiCancelBtn.addEventListener('click', function () { el.agendaItemModal.classList.add('hidden'); });
      if (el.agendaItemModal) {
        el.agendaItemModal.addEventListener('click', function (ev) {
          if (ev.target === el.agendaItemModal) el.agendaItemModal.classList.add('hidden');
        });
      }
      if (el.aiForm) {
        el.aiForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          showBoxError(el.aiError, '');
          var dateIso = getDateIso(el.aiDate);
          if (!dateIso) {
            showBoxError(el.aiError, 'Informe uma data válida no formato dd/mm/aaaa.');
            return;
          }
          var payload = {
            title: el.aiTitle.value.trim(),
            category: el.aiCategory.value,
            date: dateIso,
            allDay: Boolean(el.aiAllDay.checked),
            blocksAvailability: Boolean(el.aiBlocksAvailability.checked),
            patientId: el.aiPatient.value || null,
            notes: el.aiNotes.value.trim() || null
          };
          if (!payload.allDay) {
            var sTime = getTimeInput24h(el.aiStart);
            var eTime = getTimeInput24h(el.aiEnd);
            var sMin = toMins(sTime);
            var eMin = toMins(eTime);
            if (sMin === null || eMin === null || eMin <= sMin) {
              showBoxError(el.aiError, 'O horário de término deve ser maior que o de início.');
              return;
            }
            payload.startTime = sTime;
            payload.endTime = eTime;
          }
          el.aiSaveBtn.disabled = true;
          try {
            if (state.editingAgendaItemId) {
              await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(state.editingAgendaItemId), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Tarefa ou compromisso atualizado.', 'ok');
            } else {
              await apiFetch('/api/panel/agenda-items', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Tarefa ou compromisso criado.', 'ok');
            }
            el.agendaItemModal.classList.add('hidden');
            if (typeof agendaItemOnSaveRefresh === 'function') await agendaItemOnSaveRefresh();
          } catch (err) {
            showBoxError(el.aiError, (err && err.message) || 'Erro ao salvar item.');
          } finally {
            el.aiSaveBtn.disabled = false;
          }
        });
      }
      if (el.aiToggleCompleteBtn) {
        el.aiToggleCompleteBtn.addEventListener('click', async function () {
          if (!state.editingAgendaItemId) return;
          el.aiToggleCompleteBtn.disabled = true;
          try {
            await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(state.editingAgendaItemId) + '/toggle', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            el.agendaItemModal.classList.add('hidden');
            if (typeof agendaItemOnSaveRefresh === 'function') await agendaItemOnSaveRefresh();
          } catch (err) {
            showBoxError(el.aiError, (err && err.message) || 'Erro ao atualizar conclusão.');
          } finally {
            el.aiToggleCompleteBtn.disabled = false;
          }
        });
      }
      if (el.aiDeleteBtn) {
        el.aiDeleteBtn.addEventListener('click', async function () {
          if (!state.editingAgendaItemId) return;
          el.aiDeleteBtn.disabled = true;
          try {
            await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(state.editingAgendaItemId), {
              method: 'DELETE'
            });
            el.agendaItemModal.classList.add('hidden');
            showAlert('Item removido da agenda.', 'ok');
            if (typeof agendaItemOnSaveRefresh === 'function') await agendaItemOnSaveRefresh();
          } catch (err) {
            showBoxError(el.aiError, (err && err.message) || 'Erro ao excluir item.');
          } finally {
            el.aiDeleteBtn.disabled = false;
          }
        });
      }

      if (el.rsStart) {
        attachFlexibleTimeInput(el.rsStart, el.rsStartAmPm, function (smStr) {
          var sm = toMins(smStr);
          var dur = (state.rescheduleAppt && state.rescheduleAppt.durationMinutes) || (state.profile && state.profile.sessionDurationMinutes) || 50;
          if (sm !== null) setTimeInputValue(el.rsEnd, minsToTime(Math.min(23 * 60 + 55, sm + dur)));
        });
      }
      if (el.rsEnd) attachFlexibleTimeInput(el.rsEnd, el.rsEndAmPm);
      if (el.rsClose) el.rsClose.addEventListener('click', function () { el.rescheduleModal.classList.add('hidden'); });
      if (el.rsCancelBtn) el.rsCancelBtn.addEventListener('click', function () { el.rescheduleModal.classList.add('hidden'); });
      if (el.rescheduleModal) {
        el.rescheduleModal.addEventListener('click', function (ev) {
          if (ev.target === el.rescheduleModal) el.rescheduleModal.classList.add('hidden');
        });
      }
      if (el.rsForm) {
        el.rsForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var appt = state.rescheduleAppt;
          if (!appt) return;
          showBoxError(el.rsError, '');
          var dateIso = getDateIso(el.rsDate);
          if (!dateIso) {
            showBoxError(el.rsError, 'Informe uma nova data válida no formato dd/mm/aaaa.');
            return;
          }
          var sTime = getTimeInput24h(el.rsStart);
          var eTime = getTimeInput24h(el.rsEnd);
          var sMin = toMins(sTime);
          var eMin = toMins(eTime);
          if (sMin === null || eMin === null || eMin <= sMin) {
            showBoxError(el.rsError, 'O horário final deve ser maior que o inicial.');
            return;
          }
          var scopeVal = (appt.recurrenceGroupId && el.rsScopeFuture && el.rsScopeFuture.checked) ? 'FUTURE' : 'SINGLE';
          el.rsSaveBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/reschedule', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                date: dateIso,
                time: sTime,
                endTime: eTime,
                durationMinutes: eMin - sMin,
                scope: scopeVal
              })
            });
            el.rescheduleModal.classList.add('hidden');
            el.apptDetailModal.classList.add('hidden');
            if (res && Array.isArray(res.conflicts) && res.conflicts.length > 0) {
              showAgendaConflictsBanner(res.conflicts, 'Reagendamento recorrente');
            } else {
              hideAgendaConflictsBanner();
            }
            var updCount = Number((res && res.updatedCount) || 1);
            showAlert(
              scopeVal === 'FUTURE'
                ? (updCount === 1 ? '1 sessão reagendada.' : updCount + ' sessões reagendadas.')
                : 'Consulta reagendada com sucesso.',
              'ok'
            );
            state.agendaCursorIso = dateIso;
            if (typeof state.rescheduleOnRefresh === 'function') {
              await state.rescheduleOnRefresh();
            } else {
              await loadAgenda();
            }
          } catch (err) {
            showBoxError(el.rsError, (err && err.message) || 'Não foi possível reagendar.');
          } finally {
            el.rsSaveBtn.disabled = false;
          }
        });
      }

      if (el.brClose) el.brClose.addEventListener('click', function () { el.blockRangeModal.classList.add('hidden'); });
      if (el.brCancelBtn) el.brCancelBtn.addEventListener('click', function () { el.blockRangeModal.classList.add('hidden'); });
      if (el.blockRangeModal) {
        el.blockRangeModal.addEventListener('click', function (ev) {
          if (ev.target === el.blockRangeModal) el.blockRangeModal.classList.add('hidden');
        });
      }
      if (el.brStartDate) el.brStartDate.addEventListener('change', resetBlockRangeConfirmation);
      if (el.brEndDate) el.brEndDate.addEventListener('change', resetBlockRangeConfirmation);
      document.querySelectorAll('[data-br-reason]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          if (el.brReason) el.brReason.value = chip.getAttribute('data-br-reason') || '';
        });
      });
      if (el.brForm) {
        el.brForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          showBoxError(el.brError, '');
          var startIso = getDateIso(el.brStartDate);
          var endIso = getDateIso(el.brEndDate);
          if (!startIso || !endIso) {
            showBoxError(el.brError, 'Informe datas válidas no formato dd/mm/aaaa.');
            return;
          }
          el.brSubmitBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/availability/block-range', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                startDate: startIso,
                endDate: endIso,
                reason: el.brReason.value.trim() || null,
                confirmWithAppointments: Boolean(state.blockRangePendingConfirm)
              })
            });
            if (res && res.requiresConfirmation) {
              state.blockRangePendingConfirm = true;
              el.brImpactList.textContent = '';
              (res.impactedAppointments || []).forEach(function (ap) {
                var item = document.createElement('div');
                item.className = 'impact-item';
                var left = document.createElement('span');
                left.className = 'privacy-blur';
                left.textContent = (ap.patient && ap.patient.name) || 'Paciente';
                var right = document.createElement('span');
                right.className = 'item-meta';
                right.textContent = formatDateBr(ap.dateIso) + ' · ' + formatTimeDisplay(ap.time);
                item.appendChild(left);
                item.appendChild(right);
                el.brImpactList.appendChild(item);
              });
              el.brImpactBox.classList.remove('hidden');
              el.brSubmitBtn.textContent = 'Confirmar bloqueio mesmo assim';
              return;
            }
            el.blockRangeModal.classList.add('hidden');
            resetBlockRangeConfirmation();
            var daysCount = Number((res && res.blockedDaysCount) || 0);
            showAlert(
              daysCount === 1 ? '1 dia bloqueado no agendamento.' : daysCount + ' dias bloqueados no agendamento.',
              'ok'
            );
            await loadAgenda();
          } catch (err) {
            showBoxError(el.brError, (err && err.message) || 'Não foi possível bloquear o período.');
          } finally {
            el.brSubmitBtn.disabled = false;
          }
        });
      }

      if (el.wlClose) el.wlClose.addEventListener('click', function () { el.waitlistModal.classList.add('hidden'); });
      if (el.waitlistModal) {
        el.waitlistModal.addEventListener('click', function (ev) {
          if (ev.target === el.waitlistModal) el.waitlistModal.classList.add('hidden');
        });
      }

      el.calTodayBtn.addEventListener('click', function () {
        var today = getLocalTodayIso();
        state.agendaCursorIso = today;
        if (state.agendaView === 'month') {
          state.monthSelectedDateIso = today;
        }
        loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.calPrevBtn.addEventListener('click', function () {
        if (state.agendaView === 'year') {
          var prevY = (Number(state.agendaCursorIso.slice(0, 4)) || new Date().getFullYear()) - 1;
          state.agendaCursorIso = String(prevY) + '-01-01';
        } else if (state.agendaView === 'month') {
          state.agendaCursorIso = addMonthsIso(state.agendaCursorIso.slice(0, 7), -1) + '-01';
          state.monthSelectedDateIso = state.agendaCursorIso;
        } else if (state.agendaView === 'week') {
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, -7);
        } else {
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, -1);
        }
        loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.calNextBtn.addEventListener('click', function () {
        if (state.agendaView === 'year') {
          var nextY = (Number(state.agendaCursorIso.slice(0, 4)) || new Date().getFullYear()) + 1;
          state.agendaCursorIso = String(nextY) + '-01-01';
        } else if (state.agendaView === 'month') {
          state.agendaCursorIso = addMonthsIso(state.agendaCursorIso.slice(0, 7), 1) + '-01';
          state.monthSelectedDateIso = state.agendaCursorIso;
        } else if (state.agendaView === 'week') {
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, 7);
        } else {
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, 1);
        }
        loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.monthSelectedOpenDayBtn.addEventListener('click', function () {
        state.agendaCursorIso = state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso();
        state.agendaView = 'day';
        loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.monthSelectedNewBtn.addEventListener('click', function () {
        openNewAppointmentScreen({
          date: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso()
        });
      });

      el.filterStatus.addEventListener('change', function () { loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.filterFrom.addEventListener('change', function () { loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.filterTo.addEventListener('change', function () { loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });

      /* ---------- Listeners da Tela Nova Consulta ---------- */
      el.ncToggleNewPatient.addEventListener('click', function () {
        setNcNewPatientMode(!state.ncNewPatientMode);
      });
      el.ncPatientSearch.addEventListener('input', filterNewConsultPatientAutocomplete);
      el.ncNewName.addEventListener('input', updateNewConsultationSummary);
      el.ncNewPhone.addEventListener('input', updateNewConsultationSummary);
      el.ncDate.addEventListener('change', loadNewConsultationSlots);
      el.ncModality.addEventListener('change', updateNewConsultationSummary);
      el.ncPrice.addEventListener('input', updateNewConsultationSummary);
      if (el.ncRecurrenceFreq) el.ncRecurrenceFreq.addEventListener('change', updateNewConsultationSummary);
      if (el.ncRecurrenceCount) el.ncRecurrenceCount.addEventListener('input', updateNewConsultationSummary);
      if (el.ncSkipBlockedHolidays) el.ncSkipBlockedHolidays.addEventListener('change', updateNewConsultationSummary);
      attachFlexibleTimeInput(el.ncStart, el.ncStartAmPm, function (smStr) {
        var sm = toMins(smStr);
        if (sm !== null) {
          setTimeInputValue(el.ncEnd, minsToTime(sm + state.ncDurationMinutes));
        }
        updateNewConsultationSummary();
      });
      attachFlexibleTimeInput(el.ncEnd, el.ncEndAmPm, function (emStr) {
        var sm = toMins(getTimeInput24h(el.ncStart));
        var em = toMins(emStr);
        if (sm !== null && em !== null && em > sm) {
          state.ncDurationMinutes = em - sm;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', Number(b.getAttribute('data-dur')) === state.ncDurationMinutes);
          });
        }
        updateNewConsultationSummary();
      });
      attachFlexibleTimeInput(el.ovStart, el.ovStartAmPm);
      attachFlexibleTimeInput(el.ovEnd, el.ovEndAmPm);
      document.querySelectorAll('.dur-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var dur = Number(btn.getAttribute('data-dur'));
          state.ncDurationMinutes = dur;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          var sm = toMins(getTimeInput24h(el.ncStart));
          if (sm !== null) {
            setTimeInputValue(el.ncEnd, minsToTime(sm + dur));
          }
          updateNewConsultationSummary();
        });
      });
      el.ncCancelBtn.addEventListener('click', function () {
        switchTab('agenda');
      });

      el.ncForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        showBoxError(el.ncError, '');

        var dateIso = getDateIso(el.ncDate);
        if (!dateIso) {
          showBoxError(el.ncError, 'Informe uma data válida no formato dd/mm/aaaa.');
          return;
        }
        var startVal = getTimeInput24h(el.ncStart);
        var endVal = getTimeInput24h(el.ncEnd);
        var sMins = toMins(startVal);
        var eMins = toMins(endVal);
        if (sMins === null || eMins === null || eMins <= sMins) {
          showBoxError(el.ncError, 'O horário de término deve ser maior que o início.');
          return;
        }

        var body = {
          date: dateIso,
          time: startVal,
          endTime: endVal,
          durationMinutes: eMins - sMins,
          modality: el.ncModality.value,
          priceCents: parseBrlInputToCents(el.ncPrice.value),
          notes: el.ncNotes.value.trim() || null
        };

        if (!state.ncNewPatientMode) {
          if (!state.ncSelectedPatient) {
            showBoxError(el.ncError, 'Selecione um paciente na busca ou clique em "+ Novo paciente".');
            return;
          }
          body.patientId = state.ncSelectedPatient.id;
        } else {
          var newName = el.ncNewName.value.trim();
          if (newName.length < 2) {
            showBoxError(el.ncError, 'Informe o nome completo do paciente.');
            el.ncNewName.focus();
            return;
          }
          var phoneDigits = extractBrPhoneDigits(el.ncNewPhone.value);
          if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
            showBoxError(el.ncError, 'Informe um WhatsApp válido com DDD e 10 ou 11 dígitos.');
            el.ncNewPhone.focus();
            return;
          }
          var emailVal = el.ncNewEmail.value.trim();
          if (!isValidEmailOrEmpty(emailVal)) {
            showBoxError(el.ncError, 'Informe um e-mail válido ou deixe em branco.');
            el.ncNewEmail.focus();
            return;
          }
          body.newPatient = {
            name: newName,
            phone: phoneDigits,
            email: emailVal || undefined
          };
        }

        var recFreq = el.ncRecurrenceFreq ? el.ncRecurrenceFreq.value : '';
        if (recFreq) {
          var recCount = el.ncRecurrenceCount ? Number(el.ncRecurrenceCount.value) : 0;
          if (!Number.isInteger(recCount) || recCount < 2 || recCount > 52) {
            showBoxError(el.ncError, 'A quantidade de sessões recorrentes deve estar entre 2 e 52.');
            return;
          }
          var skipBlocked = el.ncSkipBlockedHolidays ? Boolean(el.ncSkipBlockedHolidays.checked) : true;
          body.recurrence = {
            frequency: recFreq,
            occurrences: recCount,
            skip_blocked_holidays: skipBlocked
          };
          body.skip_blocked_holidays = skipBlocked;
        }

        el.ncSubmitBtn.disabled = true;
        try {
          var createRes = await apiFetch('/api/panel/appointments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          apiFetch('/api/panel/patients').then(function (d) { state.patients = d.patients || []; }).catch(function () {});
          state.agendaCursorIso = dateIso;
          if (body.recurrence) {
            var createdCount = Number((createRes && createRes.createdCount) || 0);
            var skippedHol = (createRes && createRes.skippedHolidays) ? createRes.skippedHolidays.length : 0;
            var skippedConf = (createRes && createRes.skippedConflicts) ? createRes.skippedConflicts.length : 0;
            var msgParts = [createdCount === 1 ? '1 sessão recorrente agendada' : createdCount + ' sessões recorrentes agendadas'];
            if (skippedHol > 0) msgParts.push(skippedHol + (skippedHol === 1 ? ' feriado bloqueado ignorado' : ' feriados bloqueados ignorados'));
            if (skippedConf > 0) msgParts.push(skippedConf + (skippedConf === 1 ? ' conflito ignorado' : ' conflitos ignorados'));
            showAlert(msgParts.join(' • ') + '.', 'ok');
            if (createRes && Array.isArray(createRes.conflicts) && createRes.conflicts.length > 0) {
              showAgendaConflictsBanner(createRes.conflicts, 'Agendamento recorrente');
            } else {
              hideAgendaConflictsBanner();
            }
          } else {
            hideAgendaConflictsBanner();
            showAlert('Consulta agendada com sucesso.', 'ok');
          }
          switchTab('agenda');
        } catch (err) {
          showBoxError(el.ncError, err.message);
        } finally {
          el.ncSubmitBtn.disabled = false;
        }
      });

      /* ---------- Listeners Pacientes & Ficha Completa ---------- */
      el.patientSearch.addEventListener('input', function () {
        if (state.patientTimer) clearTimeout(state.patientTimer);
        state.patientTimer = setTimeout(function () {
          loadPatients().catch(function (e) { showAlert(e.message, 'error'); });
        }, 250);
      });
      el.patientFilterStatus.addEventListener('change', function () {
        loadPatients().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.patientFilterGroup.addEventListener('change', function () {
        loadPatients().catch(function (e) { showAlert(e.message, 'error'); });
      });

      el.patientColsBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        el.patientColsPopover.classList.toggle('hidden');
      });
      el.patientColsPopover.querySelectorAll('input[data-col-key]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          var key = chk.getAttribute('data-col-key');
          state.patientCols[key] = chk.checked;
          try {
            window.localStorage.setItem(PATIENT_COLS_STORAGE_KEY, JSON.stringify(state.patientCols));
          } catch {
            // ignore storage errors
          }
          renderPatientsTable(state.patients);
        });
      });
      document.addEventListener('click', function (ev) {
        if (el.patientColsPopover.classList.contains('hidden')) return;
        if (el.patientColsPopover.contains(ev.target) || ev.target === el.patientColsBtn) return;
        el.patientColsPopover.classList.add('hidden');
      });

      el.newPatientOpenBtn.addEventListener('click', openNewPatientProfile);
      el.pfBackBtn.addEventListener('click', function () { switchTab('patients'); });
      el.pfCancelBtn.addEventListener('click', function () { switchTab('patients'); });
      el.pfExportBtn.addEventListener('click', async function () {
        if (!state.currentPatientId) return;
        showBoxError(el.pfError, '');
        el.pfExportBtn.disabled = true;
        var prevTxt = el.pfExportBtn.textContent;
        el.pfExportBtn.textContent = 'Exportando...';
        try {
          var data = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/export');
          var rawName = (data && data.patient && data.patient.name) ? String(data.patient.name) : 'paciente';
          var safeSlug = rawName
            .normalize('NFD')
            .replace(/[\\u0300-\\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48) || 'paciente';
          var datePart = (data && data.exportedAt ? String(data.exportedAt) : new Date().toISOString()).slice(0, 10);
          var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
          var dlUrl = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = dlUrl;
          a.download = 'vernapsi-dados-paciente-' + safeSlug + '-' + datePart + '.json';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(dlUrl); }, 1000);
          flashButtonCopied(el.pfExportBtn, 'Dados exportados!', 'Exportar dados');
          showAlert('Dados do paciente exportados com sucesso.', 'ok');
        } catch (err) {
          el.pfExportBtn.textContent = prevTxt || 'Exportar dados';
          showBoxError(el.pfError, err && err.message ? err.message : 'Não foi possível exportar os dados.');
        } finally {
          el.pfExportBtn.disabled = false;
        }
      });

      document.querySelectorAll('.pf-nav-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          switchPatientProfilePane(btn.getAttribute('data-pf-pane'));
        });
      });

      el.pfStatus.addEventListener('change', updateProfileStatusBadge);
      el.pfHasSocialName.addEventListener('change', function () {
        el.pfSocialNameWrap.classList.toggle('hidden', !el.pfHasSocialName.checked);
        if (!el.pfHasSocialName.checked) el.pfSocialName.value = '';
      });
      if (el.pfWaitingList) {
        el.pfWaitingList.addEventListener('change', function () {
          if (el.pfWaitingListPrefWrap) {
            el.pfWaitingListPrefWrap.classList.toggle('hidden', !el.pfWaitingList.checked);
          }
        });
      }
      el.pfBirth.addEventListener('change', updateProfileAgeField);
      el.pfZipSearchBtn.addEventListener('click', function () { lookupViaCep(false); });
      el.pfTagInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          addPatientTag(el.pfTagInput.value);
          el.pfTagInput.value = '';
        }
      });
      el.pfTagAddBtn.addEventListener('click', function () {
        addPatientTag(el.pfTagInput.value);
        el.pfTagInput.value = '';
      });
      document.querySelectorAll('.tag-suggest-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          addPatientTag(btn.getAttribute('data-tag'));
        });
      });

      function openNewAppointmentForCurrentPatient() {
        if (!state.currentPatientId) return;
        var base = state.currentPatientDetail ||
          state.patients.find(function (x) { return x.id === state.currentPatientId; }) ||
          {};
        var formCustomPrice = parseBrlInputToCents(el.pfCustomPrice.value);
        var pat = {
          id: state.currentPatientId,
          name: (el.pfName.value || base.name || '').trim() || 'Paciente',
          phone: extractBrPhoneDigits(el.pfPhone.value || base.phone || ''),
          email: el.pfEmail.value.trim() || base.email || null,
          preferredModality: el.pfMod.value || base.preferredModality || null,
          customSessionPriceCents:
            formCustomPrice !== null
              ? formCustomPrice
              : (base.customSessionPriceCents !== undefined ? base.customSessionPriceCents : null)
        };
        openNewAppointmentScreen({ patient: pat });
      }

      el.pfHeaderNewApptBtn.addEventListener('click', openNewAppointmentForCurrentPatient);
      el.pfNewApptBtn.addEventListener('click', openNewAppointmentForCurrentPatient);

      el.pfForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        showBoxError(el.pfError, '');

        var trimmedName = el.pfName.value.trim();
        if (trimmedName.length < 2) {
          switchPatientProfilePane('personal');
          showBoxError(el.pfError, 'Informe o nome completo do paciente.');
          el.pfName.focus();
          return;
        }
        var phoneDigits = extractBrPhoneDigits(el.pfPhone.value);
        if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
          switchPatientProfilePane('personal');
          showBoxError(el.pfError, 'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.');
          el.pfPhone.focus();
          return;
        }
        var secPhoneDigits = extractBrPhoneDigits(el.pfSecondaryPhone.value);
        if (el.pfSecondaryPhone.value.trim() && secPhoneDigits.length !== 10 && secPhoneDigits.length !== 11) {
          switchPatientProfilePane('personal');
          showBoxError(el.pfError, 'Telefone secundário inválido. Informe DDD e número com 10 ou 11 dígitos.');
          return;
        }
        var emailVal = el.pfEmail.value.trim();
        if (!isValidEmailOrEmpty(emailVal)) {
          switchPatientProfilePane('personal');
          showBoxError(el.pfError, 'E-mail inválido.');
          return;
        }
        var cpfDigits = el.pfCpf.value.replace(/\\D/g, '');
        if (cpfDigits && cpfDigits.length !== 11) {
          switchPatientProfilePane('personal');
          showBoxError(el.pfError, 'CPF deve conter 11 dígitos.');
          return;
        }
        var birthIso = getDateIso(el.pfBirth);
        if (el.pfBirth.value.trim() && !birthIso) {
          switchPatientProfilePane('personal');
          showBoxError(el.pfError, 'Data de nascimento inválida. Use dd/mm/aaaa.');
          return;
        }
        var zipDigits = el.pfZip.value.replace(/\\D/g, '');
        if (zipDigits && zipDigits.length !== 8) {
          switchPatientProfilePane('address');
          showBoxError(el.pfError, 'CEP deve conter 8 dígitos.');
          return;
        }
        var guardianPhoneDigits = extractBrPhoneDigits(el.pfGuardianPhone.value);
        if (el.pfGuardianPhone.value.trim() && guardianPhoneDigits.length !== 10 && guardianPhoneDigits.length !== 11) {
          switchPatientProfilePane('guardian');
          showBoxError(el.pfError, 'Telefone do responsável inválido. Informe DDD e número com 10 ou 11 dígitos.');
          return;
        }
        var guardianCpfDigits = el.pfGuardianCpf.value.replace(/\\D/g, '');
        if (guardianCpfDigits && guardianCpfDigits.length !== 11) {
          switchPatientProfilePane('guardian');
          showBoxError(el.pfError, 'CPF do responsável deve conter 11 dígitos.');
          return;
        }
        var finRespCpfDigits = el.pfFinRespCpf ? el.pfFinRespCpf.value.replace(/\\D/g, '') : '';
        if (finRespCpfDigits && finRespCpfDigits.length !== 11) {
          switchPatientProfilePane('guardian');
          showBoxError(el.pfError, 'CPF do responsável financeiro deve conter 11 dígitos.');
          return;
        }

        var payload = {
          name: trimmedName,
          socialName: el.pfHasSocialName.checked ? (el.pfSocialName.value.trim() || null) : null,
          status: el.pfStatus.value,
          patientGroup: el.pfGroup.value,
          phone: phoneDigits,
          secondaryPhone: secPhoneDigits || null,
          email: emailVal || null,
          cpf: cpfDigits || null,
          rg: el.pfRg.value.trim() || null,
          gender: el.pfGender.value || null,
          birthDate: birthIso || null,
          notes: el.pfNotes.value.trim() || null,
          sendReminders: el.pfSendReminders.checked,
          zipCode: zipDigits || null,
          street: el.pfStreet.value.trim() || null,
          addressNumber: el.pfNumber.value.trim() || null,
          addressComplement: el.pfComplement.value.trim() || null,
          neighborhood: el.pfNeighborhood.value.trim() || null,
          city: el.pfCity.value.trim() || null,
          state: el.pfState.value.trim().toUpperCase() || null,
          guardianName: el.pfGuardianName.value.trim() || null,
          guardianRelationship: el.pfGuardianRel.value.trim() || null,
          guardianPhone: guardianPhoneDigits || null,
          guardianCpf: guardianCpfDigits || null,
          financialResponsibleCpf: finRespCpfDigits || null,
          preferredModality: el.pfMod.value || null,
          billingPlan: el.pfPlan.value,
          customSessionPriceCents: parseBrlInputToCents(el.pfCustomPrice.value),
          waitingList: el.pfWaitingList ? Boolean(el.pfWaitingList.checked) : false,
          waitingListPreference: (el.pfWaitingList && el.pfWaitingList.checked && el.pfWaitingListPref)
            ? (el.pfWaitingListPref.value.trim() || null)
            : null,
          tags: state.pfTags.slice()
        };

        el.pfSaveBtn.disabled = true;
        el.pfSaveTopBtn.disabled = true;
        try {
          if (state.currentPatientId) {
            await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            showAlert('Ficha do paciente atualizada com sucesso.', 'ok');
          } else {
            var createdRes = await apiFetch('/api/panel/patients', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            if (createdRes && createdRes.patient && createdRes.patient.id) {
              state.currentPatientId = createdRes.patient.id;
            }
            showAlert('Paciente cadastrado com sucesso.', 'ok');
          }
          switchTab('patients');
        } catch (err) {
          showBoxError(el.pfError, err.message);
        } finally {
          el.pfSaveBtn.disabled = false;
          el.pfSaveTopBtn.disabled = false;
        }
      });

      el.adClose.addEventListener('click', function () { el.apptDetailModal.classList.add('hidden'); });

      /* ---------- Listeners Financeiro, Pix e Recibo ---------- */
      el.finPrevMonth.addEventListener('click', function () {
        state.financeMonth = addMonthsIso(state.financeMonth || getLocalTodayIso().slice(0, 7), -1);
        loadFinance().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.finNextMonth.addEventListener('click', function () {
        state.financeMonth = addMonthsIso(state.financeMonth || getLocalTodayIso().slice(0, 7), 1);
        loadFinance().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.finFilterStatus.addEventListener('change', function () {
        loadFinance().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.refreshFinanceBtn.addEventListener('click', function () {
        loadFinance(true).catch(function (e) { showAlert(e.message, 'error'); });
      });

      el.pxClose.addEventListener('click', function () { el.pixChargeModal.classList.add('hidden'); });
      el.pxCopyBtn.addEventListener('click', async function () {
        if (!el.pxBrcode.value) return;
        try {
          await navigator.clipboard.writeText(el.pxBrcode.value);
          flashButtonCopied(el.pxCopyBtn, 'Código Pix copiado!', 'Copiar código Pix');
        } catch {
          showBoxError(el.pxError, 'Não foi possível copiar automaticamente; selecione e copie o código acima.');
        }
      });
      el.pxEmailBtn.addEventListener('click', async function () {
        if (!state.pixCurrentApptId) return;
        showBoxError(el.pxError, '');
        el.pxSuccess.className = 'alert alert-ok';
        el.pxSuccess.textContent = '';
        el.pxEmailBtn.disabled = true;
        var prevTxt = el.pxEmailBtn.textContent;
        el.pxEmailBtn.textContent = 'Enviando...';
        try {
          var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(state.pixCurrentApptId) + '/send-pix-email', {
            method: 'POST'
          });
          el.pxSuccess.textContent = 'Cobrança enviada por e-mail para ' + res.to + '.';
          el.pxSuccess.classList.add('visible');
        } catch (err) {
          showBoxError(el.pxError, err.message);
        } finally {
          el.pxEmailBtn.disabled = false;
          el.pxEmailBtn.textContent = prevTxt;
        }
      });

      el.payClose.addEventListener('click', function () { el.payModal.classList.add('hidden'); });
      el.payCancelBtn.addEventListener('click', function () { el.payModal.classList.add('hidden'); });
      el.payConfirmBtn.addEventListener('click', async function () {
        if (!state.payCurrentApptId) return;
        showBoxError(el.payError, '');
        el.payConfirmBtn.disabled = true;
        try {
          await apiFetch('/api/panel/appointments/' + encodeURIComponent(state.payCurrentApptId) + '/pay', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              paymentMethod: el.payMethod.value,
              paymentNotes: el.payNotes.value.trim() || null
            })
          });
          el.payModal.classList.add('hidden');
          showAlert('Pagamento registrado com sucesso.', 'ok');
          await refreshAfterPaymentChange();
        } catch (err) {
          showBoxError(el.payError, err.message);
        } finally {
          el.payConfirmBtn.disabled = false;
        }
      });

      el.rcClose.addEventListener('click', function () { el.receiptModal.classList.add('hidden'); });
      el.rcPrintBtn.addEventListener('click', function () { window.print(); });

      /* ---------- Listeners Horários & Bloqueios ---------- */
      document.querySelectorAll('[data-ov-reason]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          el.ovReason.value = btn.getAttribute('data-ov-reason') || '';
          el.ovReason.focus();
        });
      });

      el.addOverrideBtn.addEventListener('click', async function () {
        showAlert('');
        var dateIso = getDateIso(el.ovDate);
        if (!dateIso) {
          showAlert('Selecione uma data válida para adicionar o bloqueio ou abertura.', 'error');
          return;
        }
        if (dateIso < getLocalTodayIso()) {
          showAlert('Selecione a data de hoje ou uma data futura para o bloqueio/abertura.', 'error');
          return;
        }

        var rawStart = el.ovStart.value.trim();
        var rawEnd = el.ovEnd.value.trim();
        var startTime = getTimeInput24h(el.ovStart) || null;
        var endTime = getTimeInput24h(el.ovEnd) || null;
        if ((rawStart && !startTime) || (rawEnd && !endTime)) {
          showAlert(
            getTimeFormat() === '12h'
              ? 'Formato de horário inválido. Digite hh:mm (de 01:00 a 12:59) e selecione AM ou PM.'
              : 'Formato de horário inválido. Digite HH:MM (de 00:00 a 23:59).',
            'error'
          );
          return;
        }
        if (el.ovType.value === 'OPEN' && (!startTime || !endTime)) {
          showAlert('Aberturas extras exigem horário inicial e final.', 'error');
          return;
        }
        if ((startTime && !endTime) || (!startTime && endTime)) {
          showAlert('Informe início e fim juntos, ou deixe ambos vazios para bloquear o dia inteiro.', 'error');
          return;
        }
        if (startTime && endTime && endTime <= startTime) {
          showAlert('O horário final deve ser maior que o horário inicial.', 'error');
          return;
        }

        var newOverride = {
          date: dateIso,
          type: el.ovType.value,
          startTime: startTime,
          endTime: endTime,
          reason: el.ovReason.value.trim() || null
        };

        el.addOverrideBtn.disabled = true;
        try {
          var ok = await persistOverrides(
            state.savedOverrides.concat([newOverride]),
            'Bloqueio/abertura salvo com sucesso.'
          );
          if (ok) {
            setDateIso(el.ovDate, '', false);
            setTimeInputValue(el.ovStart, '');
            setTimeInputValue(el.ovEnd, '');
            el.ovStart.classList.remove('is-invalid');
            el.ovEnd.classList.remove('is-invalid');
            el.ovReason.value = '';
          }
        } finally {
          el.addOverrideBtn.disabled = false;
        }
      });

      async function saveWeeklyRules() {
        showAlert('');
        if (el.weeklyEditor && el.weeklyEditor.querySelector('.time-input.is-invalid')) {
          showAlert('Há um horário inválido na grade semanal. Use HH:MM (ex.: 14:00) ou hh:MM AM/PM.', 'error');
          return;
        }
        for (var i = 0; i < state.rules.length; i += 1) {
          var r = state.rules[i];
          var st = normalizeTime(r.startTime);
          var et = normalizeTime(r.endTime);
          if (!st || !et || et <= st) {
            showAlert('Verifique os horários da grade semanal: o fim deve ser maior que o início.', 'error');
            return;
          }
        }

        state.availabilitySaving = true;
        el.saveAvailabilityBtn.disabled = true;
        el.saveAvailabilityBtnBottom.disabled = true;
        try {
          var data = await apiFetch('/api/panel/availability', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rules: serializeRules(state.rules),
              overrides: serializeOverrides(state.savedOverrides)
            })
          });
          state.savedRules = cloneList(data.rules || []);
          state.rules = cloneList(data.rules || []);
          state.savedOverrides = cloneList(data.overrides || []);
          state.overrides = cloneList(data.overrides || []);
          state.rulesDirty = false;
          renderAvailabilityEditor();
          ensureHolidaysLoadedForYears(Object.keys(state.holidaysByYear).map(Number), true).then(function () {
            if (state.activeTab === 'availability') {
              renderHolidaysList(state.holidaysByYear[Number(el.holidaysYearSelect ? el.holidaysYearSelect.value : 0)] || []);
            }
          }).catch(function () {});
          showAlert('Grade semanal salva com sucesso.', 'ok');
        } catch (err) {
          showAlert(err.message, 'error');
        } finally {
          state.availabilitySaving = false;
          el.saveAvailabilityBtn.disabled = false;
          el.saveAvailabilityBtnBottom.disabled = false;
        }
      }

      el.saveAvailabilityBtn.addEventListener('click', saveWeeklyRules);
      el.saveAvailabilityBtnBottom.addEventListener('click', saveWeeklyRules);
      if (el.holidaysYearSelect) {
        el.holidaysYearSelect.addEventListener('change', function () {
          loadHolidays().catch(function (e) { showAlert(e.message, 'error'); });
        });
      }
      if (el.holidaysRefreshBtn) {
        el.holidaysRefreshBtn.addEventListener('click', function () {
          loadHolidays(true).catch(function (e) { showAlert(e.message, 'error'); });
        });
      }

      /* ---------- Listeners Configurações ---------- */
      document.querySelectorAll('[data-cfg-pane]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pane = btn.getAttribute('data-cfg-pane');
          switchSettingsPane(pane);
          if (pane === 'gcal' && state.profile && state.profile.googleCalendarConnected && state.googleCalendars.length === 0) {
            loadGoogleCalendarsSettings().catch(function () {});
          }
          if (pane === 'documents') {
            loadDocumentTemplates().catch(function (e) { showAlert(e.message, 'error'); });
          }
          if (pane === 'evo-templates') {
            loadEvolutionTemplates().catch(function (e) { showAlert(e.message, 'error'); });
          }
        });
      });

      /* ---------- Listeners Prontuário & Documentos ---------- */
      el.recAnamnesisSaveBtn.addEventListener('click', async function () {
        if (!state.currentPatientId) return;
        el.recAnamnesisMsg.className = 'alert';
        el.recAnamnesisMsg.textContent = '';
        el.recAnamnesisSaveBtn.disabled = true;
        try {
          var res = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/anamnesis', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              anamnesisNotes: el.recAnamnesis.value.trim() || null,
              clinicalHistory: el.recHistory.value.trim() || null
            })
          });
          if (state.currentPatientDetail) {
            state.currentPatientDetail.anamnesisNotes = res.anamnesisNotes;
            state.currentPatientDetail.clinicalHistory = res.clinicalHistory;
          }
          el.recAnamnesisMsg.className = 'alert alert-ok visible';
          el.recAnamnesisMsg.textContent = 'Anamnese e histórico salvos com sucesso.';
        } catch (err) {
          el.recAnamnesisMsg.className = 'alert alert-error visible';
          el.recAnamnesisMsg.textContent = err.message;
        } finally {
          el.recAnamnesisSaveBtn.disabled = false;
        }
      });

      el.recEvoNewBtn.addEventListener('click', function () {
        openEvolutionForm(null);
      });
      el.recEvoCancelBtn.addEventListener('click', function () {
        el.recEvoFormBox.classList.add('hidden');
        state.editingEvolutionId = null;
        showBoxError(el.recEvoError, '');
      });
      el.recEvoSaveBtn.addEventListener('click', async function () {
        if (!state.currentPatientId) return;
        showBoxError(el.recEvoError, '');
        var sessionDateIso = getDateIso(el.recEvoDate);
        if (!sessionDateIso) {
          showBoxError(el.recEvoError, 'Informe a data da sessão no formato dd/mm/aaaa.');
          el.recEvoDate.focus();
          return;
        }
        var content = el.recEvoContent.value.trim();
        if (!content) {
          showBoxError(el.recEvoError, 'Descreva o conteúdo da evolução clínica.');
          el.recEvoContent.focus();
          return;
        }
        el.recEvoSaveBtn.disabled = true;
        try {
          var payload = {
            sessionDate: sessionDateIso,
            appointmentId: el.recEvoAppt.value || null,
            title: el.recEvoTitle.value.trim() || null,
            content: content
          };
          if (state.editingEvolutionId) {
            await apiFetch('/api/panel/evolutions/' + encodeURIComponent(state.editingEvolutionId), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            showAlert('Evolução atualizada com sucesso.', 'ok');
          } else {
            await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/evolutions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            showAlert('Evolução registrada com sucesso.', 'ok');
          }
          el.recEvoFormBox.classList.add('hidden');
          state.editingEvolutionId = null;
          await loadPatientEvolutions();
        } catch (err) {
          showBoxError(el.recEvoError, err.message);
        } finally {
          el.recEvoSaveBtn.disabled = false;
        }
      });

      el.docTplNewBtn.addEventListener('click', function () {
        openTemplateEditor(null, false);
      });
      el.dtplClose.addEventListener('click', function () {
        el.docTemplateModal.classList.add('hidden');
      });
      el.dtplCancelBtn.addEventListener('click', function () {
        el.docTemplateModal.classList.add('hidden');
      });
      document.querySelectorAll('[data-insert-var]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          insertTextAtCursor(el.dtplBody, btn.getAttribute('data-insert-var') || '');
        });
      });
      el.dtplSaveBtn.addEventListener('click', async function () {
        showBoxError(el.dtplError, '');
        var title = el.dtplTitle.value.trim();
        var body = el.dtplBody.value.trim();
        if (title.length < 2) {
          showBoxError(el.dtplError, 'Informe o título do modelo com pelo menos 2 caracteres.');
          el.dtplTitle.focus();
          return;
        }
        if (!body) {
          showBoxError(el.dtplError, 'Informe o texto-base do modelo.');
          el.dtplBody.focus();
          return;
        }
        el.dtplSaveBtn.disabled = true;
        try {
          var payload = {
            title: title,
            category: el.dtplCategory.value,
            body: body
          };
          if (state.editingTemplateId) {
            await apiFetch('/api/panel/document-templates/' + encodeURIComponent(state.editingTemplateId), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            showAlert('Modelo atualizado com sucesso.', 'ok');
          } else {
            await apiFetch('/api/panel/document-templates', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            showAlert('Modelo criado com sucesso.', 'ok');
          }
          el.docTemplateModal.classList.add('hidden');
          state.editingTemplateId = null;
          await loadDocumentTemplates(true);
          if (state.currentPatientId) {
            renderTemplateSelectorForPatient();
          }
        } catch (err) {
          showBoxError(el.dtplError, err.message);
        } finally {
          el.dtplSaveBtn.disabled = false;
        }
      });

      el.pdocTemplate.addEventListener('change', function () {
        var tplId = el.pdocTemplate.value;
        if (!tplId) return;
        var tpl = (state.docTemplates || []).find(function (t) { return t.id === tplId; });
        if (!tpl) return;
        el.pdocTitle.value = tpl.title || '';
        el.pdocCategory.value = tpl.category || 'OUTRO';
        el.pdocContent.value = computeDocVarsPreview(tpl.body || '');
      });
      document.querySelectorAll('[data-pdoc-var]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var rawToken = btn.getAttribute('data-pdoc-var') || '';
          insertTextAtCursor(el.pdocContent, computeDocVarsPreview(rawToken));
        });
      });
      el.pdocIssueBtn.addEventListener('click', async function () {
        if (!state.currentPatientId) return;
        showBoxError(el.pdocError, '');
        var title = el.pdocTitle.value.trim();
        var content = el.pdocContent.value.trim();
        if (title.length < 2) {
          showBoxError(el.pdocError, 'Informe o título do documento.');
          el.pdocTitle.focus();
          return;
        }
        if (!content) {
          showBoxError(el.pdocError, 'Informe o texto final do documento.');
          el.pdocContent.focus();
          return;
        }
        el.pdocIssueBtn.disabled = true;
        try {
          var res = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/documents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              templateId: el.pdocTemplate.value || null,
              title: title,
              category: el.pdocCategory.value,
              content: content
            })
          });
          showAlert('Documento emitido e salvo com sucesso.', 'ok');
          await loadPatientDocuments();
          if (res && res.document) {
            openDocumentViewModal(res.document);
          }
        } catch (err) {
          showBoxError(el.pdocError, err.message);
        } finally {
          el.pdocIssueBtn.disabled = false;
        }
      });

      el.dvClose.addEventListener('click', function () {
        el.docViewModal.classList.add('hidden');
      });
      el.dvPrintBtn.addEventListener('click', function () {
        window.print();
      });

      el.cfgSlug.addEventListener('input', function () {
        el.cfgSlug.classList.remove('is-invalid');
        if (el.cfgSlugError) {
          el.cfgSlugError.textContent = '';
          el.cfgSlugError.classList.add('hidden');
        }
        updateSettingsLinkPreview();
      });

      el.cfgCopyLinkBtn.addEventListener('click', async function () {
        var url = getCurrentSettingsPublicUrl();
        if (!url) return;
        try {
          await navigator.clipboard.writeText(url);
          flashButtonCopied(el.cfgCopyLinkBtn, 'Copiado!', 'Copiar link');
        } catch {
          showAlert('Copie manualmente o link: ' + url, 'ok');
        }
      });

      el.cfgGcalRefreshBtn.addEventListener('click', function () {
        loadGoogleCalendarsSettings(true);
      });

      document.querySelectorAll('.color-swatch').forEach(function (swatchBtn) {
        swatchBtn.addEventListener('click', function () {
          var chosen = swatchBtn.getAttribute('data-gcal-color') || '#1f6f5b';
          state.selectedDedicatedCalColor = chosen;
          document.querySelectorAll('.color-swatch').forEach(function (b) {
            var active = b === swatchBtn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
        });
      });

      if (el.cfgGcalCreateDedicatedBtn) {
        el.cfgGcalCreateDedicatedBtn.addEventListener('click', async function () {
          if (el.cfgGcalDedicatedMsg) {
            el.cfgGcalDedicatedMsg.className = 'alert';
            el.cfgGcalDedicatedMsg.textContent = '';
          }
          var calName = el.cfgGcalNewName ? el.cfgGcalNewName.value.trim() : '';
          if (calName.length < 2) {
            if (el.cfgGcalDedicatedMsg) {
              el.cfgGcalDedicatedMsg.textContent = 'Informe um nome com pelo menos 2 caracteres para a nova agenda.';
              el.cfgGcalDedicatedMsg.className = 'alert alert-error visible';
            }
            if (el.cfgGcalNewName) el.cfgGcalNewName.focus();
            return;
          }
          el.cfgGcalCreateDedicatedBtn.disabled = true;
          var prevText = el.cfgGcalCreateDedicatedBtn.textContent;
          el.cfgGcalCreateDedicatedBtn.textContent = 'Criando agenda...';
          try {
            var res = await apiFetch('/api/panel/google-calendar/create-dedicated', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: calName,
                backgroundColor: state.selectedDedicatedCalColor || '#1f6f5b'
              })
            });
            if (res && res.calendar) {
              var withoutNew = (state.googleCalendars || []).filter(function (c) {
                return c.id !== res.calendar.id;
              });
              state.googleCalendars = withoutNew.concat([res.calendar]);
            }
            if (res && res.profile) {
              state.profile = res.profile;
              renderProfileHeader();
            }
            if (el.cfgGcalDedicatedMsg) {
              el.cfgGcalDedicatedMsg.textContent = 'Agenda "' + ((res && res.calendar && res.calendar.summary) || calName) + '" criada e definida como destino com lembretes de 30 e 10 min antes.';
              el.cfgGcalDedicatedMsg.className = 'alert alert-ok visible';
            }
            showAlert('Agenda exclusiva criada no Google Calendar e selecionada como destino.', 'ok');
          } catch (err) {
            if (el.cfgGcalDedicatedMsg) {
              el.cfgGcalDedicatedMsg.textContent = (err && err.message) || 'Não foi possível criar a agenda exclusiva.';
              el.cfgGcalDedicatedMsg.className = 'alert alert-error visible';
            }
          } finally {
            el.cfgGcalCreateDedicatedBtn.disabled = false;
            el.cfgGcalCreateDedicatedBtn.textContent = prevText;
          }
        });
      }

      if (el.adTranscriptToggle && el.adTranscriptPanel) {
        el.adTranscriptToggle.addEventListener('click', function () {
          var willOpen = el.adTranscriptPanel.classList.contains('hidden');
          el.adTranscriptPanel.classList.toggle('hidden', !willOpen);
          el.adTranscriptToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
      }

      if (el.adTranscriptUploadBtn && el.adTranscriptFile) {
        el.adTranscriptUploadBtn.addEventListener('click', function () {
          el.adTranscriptFile.value = '';
          el.adTranscriptFile.click();
        });
        el.adTranscriptFile.addEventListener('change', function () {
          var file = el.adTranscriptFile.files && el.adTranscriptFile.files[0];
          if (!file) return;
          if (file.size > 512 * 1024) {
            showTranscriptMsg('Arquivo muito grande. Selecione um arquivo de até 512 KB.', 'error');
            return;
          }
          var reader = new FileReader();
          reader.onload = function () {
            var parsed = parseTranscriptFileContent(reader.result, file.name);
            if (el.adTranscriptInput) {
              el.adTranscriptInput.value = parsed.slice(0, 120000);
            }
            showTranscriptMsg('Arquivo carregado localmente. Clique em "Salvar transcrição" para gravar com criptografia.', 'ok');
          };
          reader.onerror = function () {
            showTranscriptMsg('Não foi possível ler o arquivo selecionado.', 'error');
          };
          reader.readAsText(file, 'utf-8');
        });
      }

      if (el.adTranscriptSaveBtn) {
        el.adTranscriptSaveBtn.addEventListener('click', async function () {
          var appt = state.currentDetailAppt;
          if (!appt) return;
          showTranscriptMsg('');
          var rawVal = el.adTranscriptInput ? el.adTranscriptInput.value.trim() : '';
          el.adTranscriptSaveBtn.disabled = true;
          var prevLabel = el.adTranscriptSaveBtn.textContent;
          el.adTranscriptSaveBtn.textContent = 'Salvando...';
          try {
            var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/transcript', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sessionTranscript: rawVal || null
              })
            });
            appt.hasTranscript = Boolean(res && res.hasTranscript);
            updateTranscriptBadge(appt.hasTranscript);
            showTranscriptMsg(
              appt.hasTranscript
                ? 'Transcrição salva com criptografia ponta a ponta.'
                : 'Transcrição removida desta consulta.',
              'ok'
            );
          } catch (err) {
            showTranscriptMsg((err && err.message) || 'Não foi possível salvar a transcrição.', 'error');
          } finally {
            el.adTranscriptSaveBtn.disabled = false;
            el.adTranscriptSaveBtn.textContent = prevLabel;
          }
        });
      }

      if (el.adTranscriptToEvoBtn) {
        el.adTranscriptToEvoBtn.addEventListener('click', async function () {
          var appt = state.currentDetailAppt;
          if (!appt || !appt.patient || !appt.patient.id) return;
          var rawVal = el.adTranscriptInput ? el.adTranscriptInput.value.trim() : '';
          if (!rawVal) {
            showTranscriptMsg('Cole ou carregue o conteúdo da sessão antes de enviar para o prontuário.', 'error');
            return;
          }
          var truncated = rawVal.length > 10000;
          var evoContent = truncated ? rawVal.slice(0, 10000) : rawVal;
          el.adTranscriptToEvoBtn.disabled = true;
          try {
            el.apptDetailModal.classList.add('hidden');
            await openPatientProfile(appt.patient.id, 'records');
            openEvolutionForm(null, {
              sessionDate: appt.dateIso,
              appointmentId: appt.id,
              title: 'Sessão de ' + formatDateBr(appt.dateIso),
              content: evoContent
            });
            if (truncated) {
              showAlert('Conteúdo ajustado para os primeiros 10.000 caracteres na nova evolução. Revise e salve no prontuário.', 'ok');
            } else {
              showAlert('Conteúdo copiado para uma nova evolução clínica vinculada à consulta. Revise e salve no prontuário.', 'ok');
            }
          } catch (err) {
            showAlert((err && err.message) || 'Não foi possível abrir o prontuário do paciente.', 'error');
          } finally {
            el.adTranscriptToEvoBtn.disabled = false;
          }
        });
      }
      el.cfgRemDefault.addEventListener('change', function () {
        if (el.cfgRemDefault.checked) {
          state.remUseDefault = true;
          renderRemindersEditor();
        }
      });
      el.cfgRemCustom.addEventListener('change', function () {
        if (el.cfgRemCustom.checked) {
          state.remUseDefault = false;
          if (state.remOverrides.length === 0) {
            state.remOverrides.push({ method: 'popup', minutes: 30 });
          }
          renderRemindersEditor();
        }
      });
      el.cfgRemAddBtn.addEventListener('click', function () {
        if (state.remOverrides.length >= 5) return;
        state.remOverrides.push({ method: 'popup', minutes: 15 });
        renderRemindersEditor();
      });

      function focusSettingsValidationError(pane, inputEl, message) {
        switchSettingsPane(pane);
        if (inputEl === el.cfgSlug) {
          el.cfgSlug.classList.add('is-invalid');
          if (el.cfgSlugError) {
            el.cfgSlugError.textContent = message;
            el.cfgSlugError.classList.remove('hidden');
          }
        }
        if (inputEl && typeof inputEl.focus === 'function') {
          inputEl.focus();
        }
        showAlert(message, 'error');
      }

      function resolveServerSettingsErrorTarget(err) {
        var fieldTargetMap = {
          name: { pane: 'profile', inputEl: el.cfgName },
          crp: { pane: 'profile', inputEl: el.cfgCrp },
          phone: { pane: 'profile', inputEl: el.cfgPhone },
          clinicAddress: { pane: 'profile', inputEl: el.cfgAddress },
          slug: { pane: 'link', inputEl: el.cfgSlug },
          publicSlug: { pane: 'link', inputEl: el.cfgSlug },
          timeFormat: { pane: 'schedule', inputEl: el.cfgTimeFormat },
          sessionDurationMinutes: { pane: 'schedule', inputEl: el.cfgDuration },
          bufferMinutes: { pane: 'schedule', inputEl: el.cfgBuffer },
          minAdvanceHours: { pane: 'schedule', inputEl: el.cfgAdvance },
          bookingWindowDays: { pane: 'schedule', inputEl: el.cfgWindow },
          bookingOpenUntil: { pane: 'schedule', inputEl: el.cfgUntil },
          isBookingOpen: { pane: 'schedule', inputEl: el.cfgOpen },
          requireBookingApproval: { pane: 'schedule', inputEl: el.cfgRequireApproval },
          offersOnline: { pane: 'schedule', inputEl: el.cfgOffersOnline },
          offersInPerson: { pane: 'schedule', inputEl: el.cfgOffersInperson },
          googleCalendarId: { pane: 'gcal', inputEl: el.cfgGcalId },
          googleCalendarReminders: { pane: 'gcal', inputEl: el.cfgRemCustom },
          autoCreateGoogleMeet: { pane: 'gcal', inputEl: el.cfgMeet },
          invitePatientToGoogleEvent: { pane: 'gcal', inputEl: el.cfgInvitePatient },
          defaultSessionPriceCents: { pane: 'finance', inputEl: el.cfgDefaultPrice },
          pixKeyType: { pane: 'finance', inputEl: el.cfgPixKeyType },
          pixKey: { pane: 'finance', inputEl: el.cfgPixKey },
          pixRecipientName: { pane: 'finance', inputEl: el.cfgPixName },
          pixRecipientCity: { pane: 'finance', inputEl: el.cfgPixCity }
        };

        var details = err && err.details;
        if (details && typeof details === 'object') {
          var keys = Object.keys(details);
          for (var i = 0; i < keys.length; i += 1) {
            var k = keys[i];
            if (Array.isArray(details[k]) && details[k].length > 0 && fieldTargetMap[k]) {
              return fieldTargetMap[k];
            }
          }
        }

        var msg = String((err && err.message) || '').toLowerCase();
        if (err && err.status === 409) {
          return fieldTargetMap.slug;
        }
        if (msg.includes('slug') || msg.includes('link')) return fieldTargetMap.slug;
        if (msg.includes('nome')) return fieldTargetMap.name;
        if (msg.includes('telefone') || msg.includes('whatsapp')) return fieldTargetMap.phone;
        if (msg.includes('endereço do consultório')) return fieldTargetMap.clinicAddress;
        if (msg.includes('duração')) return fieldTargetMap.sessionDurationMinutes;
        if (msg.includes('intervalo')) return fieldTargetMap.bufferMinutes;
        if (msg.includes('antecedência')) return fieldTargetMap.minAdvanceHours;
        if (msg.includes('janela')) return fieldTargetMap.bookingWindowDays;
        if (msg.includes('data')) return fieldTargetMap.bookingOpenUntil;
        if (msg.includes('modalidade')) return fieldTargetMap.offersOnline;
        if (msg.includes('lembrete') || msg.includes('calendário')) return fieldTargetMap.googleCalendarId;
        if (msg.includes('pix')) return fieldTargetMap.pixKey;
        if (msg.includes('valor')) return fieldTargetMap.defaultSessionPriceCents;
        return null;
      }

      el.settingsForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        showAlert('');
        var trimmedName = el.cfgName.value.trim();
        if (trimmedName.length < 2 || trimmedName.length > 120) {
          focusSettingsValidationError('profile', el.cfgName, 'Informe o nome de exibição com pelo menos 2 caracteres.');
          return;
        }
        var phoneDigits = extractBrPhoneDigits(el.cfgPhone.value);
        if (el.cfgPhone.value.trim() && phoneDigits.length !== 10 && phoneDigits.length !== 11) {
          focusSettingsValidationError('profile', el.cfgPhone, 'Telefone do consultório inválido. Informe DDD e número com 10 ou 11 dígitos.');
          return;
        }
        var slugVal = normalizeSlugClient(el.cfgSlug.value);
        el.cfgSlug.value = slugVal;
        updateSettingsLinkPreview();
        if (slugVal.length < 3 || slugVal.length > 60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugVal)) {
          focusSettingsValidationError('link', el.cfgSlug, 'Endereço do link inválido. Use apenas letras minúsculas, números e hífen, com pelo menos 3 caracteres.');
          return;
        }
        if (!el.cfgOffersOnline.checked && !el.cfgOffersInperson.checked) {
          focusSettingsValidationError('schedule', el.cfgOffersOnline, 'Mantenha ao menos uma modalidade ativa: Online ou Presencial.');
          return;
        }
        var durVal = Number(el.cfgDuration.value);
        if (!Number.isInteger(durVal) || durVal < 15 || durVal > 180) {
          focusSettingsValidationError('schedule', el.cfgDuration, 'Duração padrão da sessão deve ficar entre 15 e 180 minutos.');
          return;
        }
        var bufVal = Number(el.cfgBuffer.value);
        if (!Number.isInteger(bufVal) || bufVal < 0 || bufVal > 120) {
          focusSettingsValidationError('schedule', el.cfgBuffer, 'Intervalo entre sessões deve ficar entre 0 e 120 minutos.');
          return;
        }
        var advVal = Number(el.cfgAdvance.value);
        if (!Number.isInteger(advVal) || advVal < 0 || advVal > 168) {
          focusSettingsValidationError('schedule', el.cfgAdvance, 'Antecedência mínima deve ficar entre 0 e 168 horas.');
          return;
        }
        var winVal = Number(el.cfgWindow.value);
        if (!Number.isInteger(winVal) || winVal < 1 || winVal > 365) {
          focusSettingsValidationError('schedule', el.cfgWindow, 'Janela máxima de agendamento deve ficar entre 1 e 365 dias.');
          return;
        }
        var untilIso = getDateIso(el.cfgUntil);
        if (el.cfgUntil.value.trim() && !untilIso) {
          focusSettingsValidationError('schedule', el.cfgUntil, 'Data limite inválida. Use o formato dd/mm/aaaa.');
          return;
        }

        el.saveSettingsBtn.disabled = true;
        try {
          var updated = await apiFetch('/api/panel/me', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: trimmedName,
              crp: el.cfgCrp.value.trim() || null,
              phone: phoneDigits || null,
              slug: slugVal,
              timeFormat: el.cfgTimeFormat && el.cfgTimeFormat.value === '12h' ? '12h' : '24h',
              sessionDurationMinutes: durVal,
              bufferMinutes: bufVal,
              minAdvanceHours: advVal,
              bookingWindowDays: winVal,
              bookingOpenUntil: untilIso || null,
              clinicAddress: el.cfgAddress.value.trim() || null,
              requireBookingApproval: el.cfgRequireApproval.checked,
              isBookingOpen: el.cfgOpen.checked,
              offersOnline: el.cfgOffersOnline.checked,
              offersInPerson: el.cfgOffersInperson.checked,
              defaultSessionPriceCents: parseBrlInputToCents(el.cfgDefaultPrice.value),
              pixKeyType: el.cfgPixKeyType.value || null,
              pixKey: el.cfgPixKey.value.trim() || null,
              pixRecipientName: el.cfgPixName.value.trim() || null,
              pixRecipientCity: el.cfgPixCity.value.trim() || null,
              chargeNoShowByDefault: el.cfgChargeNoShow ? Boolean(el.cfgChargeNoShow.checked) : false,
              autoCreateGoogleMeet: el.cfgMeet.checked,
              googleCalendarId: state.profile && state.profile.googleCalendarConnected ? (el.cfgGcalId.value || 'primary') : undefined,
              googleCalendarReminders: state.profile && state.profile.googleCalendarConnected
                ? {
                    useDefault: state.remUseDefault,
                    overrides: state.remUseDefault
                      ? []
                      : state.remOverrides.map(function (ov) {
                          return { method: ov.method, minutes: Number(ov.minutes) };
                        })
                  }
                : undefined,
              invitePatientToGoogleEvent: state.profile && state.profile.googleCalendarConnected
                ? el.cfgInvitePatient.checked
                : undefined
            })
          });
          state.profile = updated;
          renderProfileHeader();
          refreshTimeFormatDisplays();
          showAlert('Configurações atualizadas com sucesso.', 'ok');
        } catch (err) {
          var target = resolveServerSettingsErrorTarget(err);
          if (target) {
            focusSettingsValidationError(target.pane, target.inputEl, err.message);
          } else {
            showAlert(err.message, 'error');
          }
        } finally {
          el.saveSettingsBtn.disabled = false;
        }
      });

      function applyPrivacyMode(enabled, persist) {
        var active = Boolean(enabled);
        state.privacyMode = active;
        document.body.classList.toggle('privacy-mode', active);
        if (el.privacyToggleBtn) {
          el.privacyToggleBtn.classList.toggle('is-active', active);
          el.privacyToggleBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
          el.privacyToggleBtn.setAttribute(
            'aria-label',
            active ? 'Desativar modo privacidade' : 'Ativar modo privacidade'
          );
          el.privacyToggleBtn.title = active
            ? 'Modo privacidade ativo'
            : 'Ativar modo privacidade';
        }
        if (el.privacyIconOpen) el.privacyIconOpen.classList.toggle('hidden', active);
        if (el.privacyIconClosed) el.privacyIconClosed.classList.toggle('hidden', !active);
        if (el.privacyToggleLabel) {
          el.privacyToggleLabel.textContent = active ? 'Privacidade ativa' : 'Privacidade';
        }
        if (el.mobilePrivacyToggleBtn) {
          el.mobilePrivacyToggleBtn.classList.toggle('is-active', active);
          el.mobilePrivacyToggleBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
          el.mobilePrivacyToggleBtn.textContent = active ? 'Privacidade ativa' : 'Privacidade';
        }
        if (persist) {
          try {
            window.localStorage.setItem(PRIVACY_MODE_STORAGE_KEY, active ? '1' : '0');
          } catch {
            // ignore storage errors
          }
        }
      }

      if (el.privacyToggleBtn) {
        el.privacyToggleBtn.addEventListener('click', function () {
          applyPrivacyMode(!state.privacyMode, true);
        });
      }
      if (el.mobilePrivacyToggleBtn) {
        el.mobilePrivacyToggleBtn.addEventListener('click', function () {
          applyPrivacyMode(!state.privacyMode, true);
        });
      }

      /* ---------- Rotina Clínica, Pacotes, Receita Saúde & PWA ---------- */
      var EVO_CATEGORY_LABELS = {
        LIVRE: 'Livre',
        SOAP: 'SOAP',
        TCC: 'TCC',
        CUSTOM: 'Personalizado'
      };

      function populateEvolutionTemplateSelect(selectEl) {
        if (!selectEl) return;
        selectEl.textContent = '';
        var baseOpt = document.createElement('option');
        baseOpt.value = '';
        baseOpt.textContent = 'Aplicar modelo...';
        selectEl.appendChild(baseOpt);
        (state.evolutionTemplates || []).forEach(function (tpl) {
          var opt = document.createElement('option');
          opt.value = tpl.id;
          opt.textContent = tpl.title;
          selectEl.appendChild(opt);
        });
      }

      async function loadEvolutionTemplates(forceReload) {
        await swrFetch(
          '/api/panel/evolution-templates',
          function (data) {
            state.evolutionTemplates = (data && data.templates) || [];
            state.evolutionTemplatesLoaded = true;
            populateEvolutionTemplateSelect(el.recEvoTemplate);
            populateEvolutionTemplateSelect(el.mydayEvoTemplate);
            renderEvolutionTemplatesList();
          },
          {
            force: Boolean(forceReload),
            onLoading: function () {
              if (el.evoTplList) renderCardListSkeleton(el.evoTplList, 3);
            }
          }
        );
      }

      function renderEvolutionTemplatesList() {
        if (!el.evoTplList) return;
        el.evoTplList.textContent = '';
        if (!state.evolutionTemplates || state.evolutionTemplates.length === 0) {
          el.evoTplList.appendChild(
            createEmptyState(
              'Nenhum modelo de evolução cadastrado.',
              'Crie estruturas prontas para agilizar seus registros após as sessões.'
            )
          );
          return;
        }
        state.evolutionTemplates.forEach(function (tpl) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';
          var title = document.createElement('div');
          title.className = 'item-title';
          var tSpan = document.createElement('span');
          tSpan.textContent = tpl.title;
          title.appendChild(tSpan);

          var catBadge = document.createElement('span');
          catBadge.className = 'badge badge-info';
          catBadge.textContent = EVO_CATEGORY_LABELS[tpl.category] || tpl.category;
          title.appendChild(catBadge);

          if (tpl.isDefault) {
            var defBadge = document.createElement('span');
            defBadge.className = 'badge';
            defBadge.textContent = 'Padrão';
            title.appendChild(defBadge);
          }

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          meta.textContent = (tpl.body || '').replace(/\\s+/g, ' ').slice(0, 120) + ((tpl.body || '').length > 120 ? '...' : '');
          main.appendChild(title);
          main.appendChild(meta);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-secondary btn-sm';
          editBtn.textContent = 'Editar';
          editBtn.addEventListener('click', function () {
            openEvoTemplateEditor(tpl, false);
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Excluir';
          delBtn.addEventListener('click', function () {
            requestDeleteEvoTemplate(tpl);
          });

          actions.appendChild(editBtn);
          actions.appendChild(delBtn);
          card.appendChild(main);
          card.appendChild(actions);
          el.evoTplList.appendChild(card);
        });
      }

      function openEvoTemplateEditor(tpl, asDuplicate) {
        if (!el.evoTplModal) return;
        showBoxError(el.etplError, '');
        if (tpl && !asDuplicate) {
          state.editingEvoTemplateId = tpl.id;
          el.etplModalTitle.textContent = 'Editar modelo de evolução';
          el.etplTitle.value = tpl.title || '';
          el.etplCategory.value = tpl.category || 'CUSTOM';
          el.etplBody.value = tpl.body || '';
        } else {
          state.editingEvoTemplateId = null;
          el.etplModalTitle.textContent = 'Novo modelo de evolução';
          el.etplTitle.value = '';
          el.etplCategory.value = 'CUSTOM';
          el.etplBody.value = '';
        }
        el.evoTplModal.classList.remove('hidden');
        el.etplTitle.focus();
      }

      function requestDeleteEvoTemplate(tpl) {
        openConfirmModal({
          title: 'Excluir modelo de evolução?',
          patientName: tpl.title,
          dateTimeLabel: EVO_CATEGORY_LABELS[tpl.category] || tpl.category,
          description: 'As evoluções já registradas em prontuários não serão alteradas.',
          confirmText: 'Excluir modelo',
          confirmBtnClass: 'btn-danger-solid',
          showReason: false,
          onConfirm: async function () {
            await apiFetch('/api/panel/evolution-templates/' + encodeURIComponent(tpl.id), {
              method: 'DELETE'
            });
            showAlert('Modelo de evolução removido.', 'ok');
            await loadEvolutionTemplates(true);
          }
        });
      }

      function applyEvolutionTemplateToField(selectEl, textareaEl) {
        if (!selectEl || !textareaEl) return;
        var tplId = selectEl.value;
        if (!tplId) return;
        var tpl = (state.evolutionTemplates || []).find(function (t) { return t.id === tplId; });
        if (!tpl) {
          selectEl.value = '';
          return;
        }
        if (textareaEl.value.trim().length > 0) {
          openConfirmModal({
            title: 'Sobrescrever texto atual?',
            patientName: tpl.title,
            dateTimeLabel: EVO_CATEGORY_LABELS[tpl.category] || tpl.category,
            description: 'Já existe texto digitado no registro. Deseja substituir pelo modelo selecionado?',
            confirmText: 'Aplicar modelo',
            confirmBtnClass: 'btn-primary',
            showReason: false,
            onConfirm: async function () {
              textareaEl.value = tpl.body || '';
              selectEl.value = '';
              textareaEl.focus();
            }
          });
          selectEl.value = '';
          return;
        }
        textareaEl.value = tpl.body || '';
        selectEl.value = '';
        textareaEl.focus();
      }

      if (el.recEvoTemplate) {
        el.recEvoTemplate.addEventListener('change', function () {
          applyEvolutionTemplateToField(el.recEvoTemplate, el.recEvoContent);
        });
      }
      if (el.mydayEvoTemplate) {
        el.mydayEvoTemplate.addEventListener('change', function () {
          applyEvolutionTemplateToField(el.mydayEvoTemplate, el.mydayEvoContent);
        });
      }
      if (el.evoTplNewBtn) {
        el.evoTplNewBtn.addEventListener('click', function () {
          openEvoTemplateEditor(null, false);
        });
      }
      if (el.etplClose) {
        el.etplClose.addEventListener('click', function () { el.evoTplModal.classList.add('hidden'); });
      }
      if (el.etplCancelBtn) {
        el.etplCancelBtn.addEventListener('click', function () { el.evoTplModal.classList.add('hidden'); });
      }
      if (el.etplSaveBtn) {
        el.etplSaveBtn.addEventListener('click', async function () {
          showBoxError(el.etplError, '');
          var title = el.etplTitle.value.trim();
          var body = el.etplBody.value.trim();
          if (title.length < 2) {
            showBoxError(el.etplError, 'Informe o título com pelo menos 2 caracteres.');
            el.etplTitle.focus();
            return;
          }
          if (!body) {
            showBoxError(el.etplError, 'Informe a estrutura do modelo.');
            el.etplBody.focus();
            return;
          }
          el.etplSaveBtn.disabled = true;
          try {
            var payload = {
              title: title,
              category: el.etplCategory.value,
              body: body
            };
            if (state.editingEvoTemplateId) {
              await apiFetch('/api/panel/evolution-templates/' + encodeURIComponent(state.editingEvoTemplateId), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Modelo de evolução atualizado.', 'ok');
            } else {
              await apiFetch('/api/panel/evolution-templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Modelo de evolução criado.', 'ok');
            }
            el.evoTplModal.classList.add('hidden');
            state.editingEvoTemplateId = null;
            await loadEvolutionTemplates(true);
          } catch (err) {
            showBoxError(el.etplError, err.message);
          } finally {
            el.etplSaveBtn.disabled = false;
          }
        });
      }

      /* ---------- Link de Anamnese (/anamnese/:token) ---------- */
      if (el.pfIntakeLinkBtn) {
        el.pfIntakeLinkBtn.addEventListener('click', async function () {
          if (!state.currentPatientId) return;
          el.pfIntakeLinkBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/intake-link', {
              method: 'POST'
            });
            showBoxError(el.ilError, '');
            el.ilUrl.value = res.url || (window.location.origin + res.path);
            el.ilExpires.textContent = res.expiresAt
              ? 'Expira em ' + formatDateBr(String(res.expiresAt).slice(0, 10)) + ' (uso único).'
              : 'Expira em 7 dias (uso único).';
            if (res.whatsappUrl) {
              el.ilWaBtn.href = res.whatsappUrl;
              el.ilWaBtn.classList.remove('hidden');
            } else {
              el.ilWaBtn.classList.add('hidden');
            }
            el.intakeLinkModal.classList.remove('hidden');
          } catch (err) {
            showAlert(err.message, 'error');
          } finally {
            el.pfIntakeLinkBtn.disabled = false;
          }
        });
      }
      if (el.ilClose) {
        el.ilClose.addEventListener('click', function () { el.intakeLinkModal.classList.add('hidden'); });
      }
      if (el.ilCopyBtn) {
        el.ilCopyBtn.addEventListener('click', async function () {
          if (!el.ilUrl.value) return;
          try {
            await navigator.clipboard.writeText(el.ilUrl.value);
            flashButtonCopied(el.ilCopyBtn, 'Link copiado!', 'Copiar link');
          } catch {
            showBoxError(el.ilError, 'Copie manualmente o link acima.');
          }
        });
      }

      /* ---------- Pacotes de Sessões por Paciente ---------- */
      function renderPatientPackages() {
        if (!el.pfPkgList) return;
        el.pfPkgList.textContent = '';
        var list = state.currentPatientPackages || [];
        if (list.length === 0) {
          var none = document.createElement('p');
          none.className = 'item-meta';
          none.style.margin = '0';
          none.textContent = 'Nenhum pacote cadastrado para este paciente.';
          el.pfPkgList.appendChild(none);
          return;
        }
        list.forEach(function (pkg) {
          var card = document.createElement('div');
          card.className = 'pkg-card';

          var left = document.createElement('div');
          var titleRow = document.createElement('div');
          titleRow.style.display = 'flex';
          titleRow.style.alignItems = 'center';
          titleRow.style.gap = '8px';
          titleRow.style.flexWrap = 'wrap';

          var nameEl = document.createElement('strong');
          nameEl.textContent = pkg.name;
          titleRow.appendChild(nameEl);

          var prog = document.createElement('span');
          prog.className = 'pkg-progress';
          prog.textContent = pkg.progressLabel || (pkg.usedSessions + '/' + pkg.totalSessions);
          titleRow.appendChild(prog);

          var paySt = document.createElement('span');
          paySt.className = pkg.paymentStatus === 'PAID' ? 'status-pill status-CONFIRMED' : 'status-pill status-PENDING';
          paySt.textContent = pkg.paymentStatus === 'PAID' ? 'Pago' : 'Pendente';
          titleRow.appendChild(paySt);

          var meta = document.createElement('div');
          meta.className = 'item-meta privacy-blur';
          meta.style.fontSize = '0.8rem';
          meta.textContent = (pkg.totalPriceFormatted || formatBrlFromCents(pkg.totalPriceCents || 0)) +
            ' • ' + (pkg.remainingSessions || 0) + ' restante(s)';
          left.appendChild(titleRow);
          left.appendChild(meta);

          if (pkg.lowBalanceWarning) {
            var warn = document.createElement('div');
            warn.style.fontSize = '0.78rem';
            warn.style.color = '#92400e';
            warn.style.fontWeight = '600';
            warn.textContent = pkg.lowBalanceWarning;
            left.appendChild(warn);
          }

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          if (pkg.paymentStatus !== 'PAID') {
            var markPaidBtn = document.createElement('button');
            markPaidBtn.type = 'button';
            markPaidBtn.className = 'btn btn-secondary btn-sm';
            markPaidBtn.textContent = 'Marcar pago';
            markPaidBtn.addEventListener('click', async function () {
              await apiFetch('/api/panel/packages/' + encodeURIComponent(pkg.id), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentStatus: 'PAID', paymentMethod: 'PIX' })
              });
              showAlert('Pacote marcado como pago.', 'ok');
              await refreshCurrentPatientPackages();
            });
            actions.appendChild(markPaidBtn);
          }

          var rmPkgBtn = document.createElement('button');
          rmPkgBtn.type = 'button';
          rmPkgBtn.className = 'btn btn-danger btn-sm';
          rmPkgBtn.textContent = 'Remover';
          rmPkgBtn.addEventListener('click', function () {
            openConfirmModal({
              title: 'Remover pacote de sessões?',
              patientName: pkg.name,
              dateTimeLabel: pkg.progressLabel || '',
              description: 'As sessões já realizadas continuam no histórico.',
              confirmText: 'Remover pacote',
              confirmBtnClass: 'btn-danger-solid',
              showReason: false,
              onConfirm: async function () {
                await apiFetch('/api/panel/packages/' + encodeURIComponent(pkg.id), {
                  method: 'DELETE'
                });
                showAlert('Pacote removido.', 'ok');
                await refreshCurrentPatientPackages();
              }
            });
          });
          actions.appendChild(rmPkgBtn);

          card.appendChild(left);
          card.appendChild(actions);
          el.pfPkgList.appendChild(card);
        });
      }

      async function refreshCurrentPatientPackages() {
        if (!state.currentPatientId) return;
        var res = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/packages');
        state.currentPatientPackages = (res && res.packages) || [];
        renderPatientPackages();
      }

      if (el.pfPkgAddBtn) {
        el.pfPkgAddBtn.addEventListener('click', async function () {
          if (!state.currentPatientId) return;
          showBoxError(el.pfPkgError, '');
          var sessionsNum = Number(el.pfPkgSessions.value);
          var priceCents = parseBrlInputToCents(el.pfPkgPrice.value);
          if (!Number.isInteger(sessionsNum) || sessionsNum < 1 || sessionsNum > 200) {
            showBoxError(el.pfPkgError, 'Informe entre 1 e 200 sessões no pacote.');
            return;
          }
          if (priceCents === null || priceCents < 0) {
            showBoxError(el.pfPkgError, 'Informe o valor total do pacote.');
            return;
          }
          el.pfPkgAddBtn.disabled = true;
          try {
            await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/packages', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: el.pfPkgName.value.trim() || undefined,
                totalSessions: sessionsNum,
                totalPriceCents: priceCents,
                paymentStatus: el.pfPkgPaid && el.pfPkgPaid.checked ? 'PAID' : 'PENDING',
                paymentMethod: el.pfPkgPaid && el.pfPkgPaid.checked ? 'PIX' : null
              })
            });
            el.pfPkgName.value = '';
            el.pfPkgPrice.value = '';
            if (el.pfPkgPaid) el.pfPkgPaid.checked = false;
            showAlert('Pacote adicionado ao paciente.', 'ok');
            await refreshCurrentPatientPackages();
          } catch (err) {
            showBoxError(el.pfPkgError, err.message);
          } finally {
            el.pfPkgAddBtn.disabled = false;
          }
        });
      }

      /* ---------- Fechamento Mensal & Receita Saúde ---------- */
      async function openMonthlyClosingModal(preselectedPatientId) {
        if (!el.monthlyClosingModal) return;
        showBoxError(el.mcError, '');
        el.mcSuccess.className = 'alert alert-ok';
        el.mcSuccess.textContent = '';
        el.mcResult.classList.add('hidden');
        state.closingAppointmentIds = [];
        var baseYm = state.financeMonth || getLocalTodayIso().slice(0, 7);
        var ymParts = baseYm.split('-');
        var nowYear = new Date().getFullYear();
        var baseYear = parseInt(ymParts[0], 10) || nowYear;
        var baseMonth = ymParts[1] && ymParts[1].length === 2 ? ymParts[1] : '01';
        if (el.mcYearSelect) {
          var minYear = Math.min(nowYear, baseYear) - 2;
          var maxYear = Math.max(nowYear, baseYear) + 1;
          el.mcYearSelect.textContent = '';
          for (var y = maxYear; y >= minYear; y -= 1) {
            var yOpt = document.createElement('option');
            yOpt.value = String(y);
            yOpt.textContent = String(y);
            el.mcYearSelect.appendChild(yOpt);
          }
          el.mcYearSelect.value = String(baseYear);
        }
        if (el.mcMonthSelect) {
          el.mcMonthSelect.value = baseMonth;
        }
        if (el.mcIncludeNoshow && state.profile) {
          el.mcIncludeNoshow.checked = Boolean(state.profile.chargeNoShowByDefault);
        }

        if (!state.patients || state.patients.length === 0) {
          try {
            var patRes = await apiFetch('/api/panel/patients');
            state.patients = (patRes && patRes.patients) || [];
          } catch {
            // ignore
          }
        }
        el.mcPatient.textContent = '';
        var blankOpt = document.createElement('option');
        blankOpt.value = '';
        blankOpt.textContent = 'Selecione o paciente...';
        el.mcPatient.appendChild(blankOpt);
        (state.patients || []).forEach(function (pat) {
          var opt = document.createElement('option');
          opt.value = pat.id;
          opt.textContent = pat.name;
          el.mcPatient.appendChild(opt);
        });
        if (preselectedPatientId) {
          el.mcPatient.value = preselectedPatientId;
        }
        el.monthlyClosingModal.classList.remove('hidden');
      }

      if (el.finClosingBtn) {
        el.finClosingBtn.addEventListener('click', function () {
          openMonthlyClosingModal(null);
        });
      }
      if (el.pfClosingBtn) {
        el.pfClosingBtn.addEventListener('click', function () {
          openMonthlyClosingModal(state.currentPatientId);
        });
      }
      if (el.mcClose) {
        el.mcClose.addEventListener('click', function () { el.monthlyClosingModal.classList.add('hidden'); });
      }
      if (el.mcGenerateBtn) {
        el.mcGenerateBtn.addEventListener('click', async function () {
          showBoxError(el.mcError, '');
          el.mcSuccess.className = 'alert alert-ok';
          el.mcSuccess.textContent = '';
          var pid = el.mcPatient.value;
          var month = (el.mcYearSelect && el.mcMonthSelect && el.mcYearSelect.value && el.mcMonthSelect.value)
            ? (el.mcYearSelect.value + '-' + el.mcMonthSelect.value)
            : '';
          if (!pid) {
            showBoxError(el.mcError, 'Selecione o paciente.');
            return;
          }
          if (!month) {
            showBoxError(el.mcError, 'Selecione o mês de competência.');
            return;
          }
          el.mcGenerateBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/finance/monthly-closing', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                patientId: pid,
                month: month,
                includeNoShow: Boolean(el.mcIncludeNoshow && el.mcIncludeNoshow.checked)
              })
            });
            state.closingAppointmentIds = res.appointmentIds || [];
            el.mcSummary.textContent = '';
            var line1 = document.createElement('strong');
            line1.className = 'privacy-blur';
            line1.textContent = (res.patient && res.patient.name) + ' — ' + res.totalFormatted;
            var line2 = document.createElement('div');
            line2.className = 'item-meta';
            line2.style.marginTop = '4px';
            line2.textContent = res.totalSessions + ' atendimento(s) em ' + res.periodLabel;
            el.mcSummary.appendChild(line1);
            el.mcSummary.appendChild(line2);
            el.mcQrImg.src = res.qrCodeDataUrl;
            el.mcBrcode.value = res.brCode;
            if (res.patient && res.patient.whatsappUrl) {
              el.mcWaBtn.href = res.patient.whatsappUrl;
              el.mcWaBtn.classList.remove('hidden');
            } else {
              el.mcWaBtn.classList.add('hidden');
            }
            el.mcResult.classList.remove('hidden');
          } catch (err) {
            showBoxError(el.mcError, err.message);
          } finally {
            el.mcGenerateBtn.disabled = false;
          }
        });
      }
      if (el.mcCopyBtn) {
        el.mcCopyBtn.addEventListener('click', async function () {
          if (!el.mcBrcode.value) return;
          try {
            await navigator.clipboard.writeText(el.mcBrcode.value);
            flashButtonCopied(el.mcCopyBtn, 'Código Pix copiado!', 'Copiar código Pix');
          } catch {
            showBoxError(el.mcError, 'Copie manualmente o código Pix acima.');
          }
        });
      }
      if (el.mcPayAllBtn) {
        el.mcPayAllBtn.addEventListener('click', async function () {
          if (!state.closingAppointmentIds || state.closingAppointmentIds.length === 0) return;
          el.mcPayAllBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/finance/monthly-closing/pay', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                appointmentIds: state.closingAppointmentIds,
                paymentMethod: 'PIX'
              })
            });
            el.mcSuccess.textContent = (res.paidCount || state.closingAppointmentIds.length) + ' atendimento(s) marcados como pagos.';
            el.mcSuccess.className = 'alert alert-ok visible';
            await loadFinance(true);
            if (state.currentPatientId) {
              await openPatientProfile(state.currentPatientId, state.pfPane);
            }
          } catch (err) {
            showBoxError(el.mcError, err.message);
          } finally {
            el.mcPayAllBtn.disabled = false;
          }
        });
      }

      function triggerReceitaSaudeDownload(format) {
        var month = state.financeMonth || getLocalTodayIso().slice(0, 7);
        var url = '/api/panel/finance/receita-saude?month=' + encodeURIComponent(month) + '&format=' + encodeURIComponent(format);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'receita-saude-' + month + '.' + format;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      if (el.finReceitaCsvBtn) {
        el.finReceitaCsvBtn.addEventListener('click', function () {
          triggerReceitaSaudeDownload('csv');
        });
      }
      if (el.finReceitaPdfBtn) {
        el.finReceitaPdfBtn.addEventListener('click', function () {
          triggerReceitaSaudeDownload('pdf');
        });
      }

      /* ---------- Foco Clínico na Tela Inicial ---------- */
      function renderMyDayFocusAppt(appt) {
        if (!el.mydayFocusEmpty || !el.mydayFocusBody) return;
        if (el.mydayFocusSkeleton) el.mydayFocusSkeleton.classList.add('hidden');
        if (!appt) {
          el.mydayFocusEmpty.classList.remove('hidden');
          if (el.mydayActiveWrap) el.mydayActiveWrap.classList.add('hidden');
          el.mydayFocusBody.classList.add('hidden');
          state.myDaySelectedApptId = null;
          return;
        }
        state.myDaySelectedApptId = appt.id;
        el.mydayFocusEmpty.classList.add('hidden');
        if (el.mydayActiveWrap) el.mydayActiveWrap.classList.remove('hidden');
        el.mydayFocusBody.classList.remove('hidden');

        if (el.ovwFocusEyebrow) {
          if (appt.isCurrent) {
            el.ovwFocusEyebrow.textContent = 'Sessão em andamento';
          } else if (appt.isUpcoming) {
            el.ovwFocusEyebrow.textContent = 'Próxima sessão';
          } else if (appt.status === 'COMPLETED' && !appt.hasEvolution) {
            el.ovwFocusEyebrow.textContent = 'Evolução pendente';
          } else {
            el.ovwFocusEyebrow.textContent = 'Sessão selecionada';
          }
        }

        el.mydayPatientName.textContent = (appt.patient && appt.patient.name) || 'Paciente';
        if (appt.activePackage) {
          el.mydayPkgBadge.textContent = 'Pacote ' + appt.activePackage.usedSessions + '/' + appt.activePackage.totalSessions;
          el.mydayPkgBadge.classList.remove('hidden');
        } else {
          el.mydayPkgBadge.classList.add('hidden');
        }

        el.mydaySessionMeta.textContent = '';
        el.mydaySessionMeta.appendChild(document.createTextNode(
          formatTimeRangeDisplay(appt.time, appt.endTime, ' – ') +
          ' • ' + (appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online')
        ));
        if (appt.priceCents !== null && appt.priceCents !== undefined) {
          el.mydaySessionMeta.appendChild(document.createTextNode(' • '));
          var priceSpan = document.createElement('span');
          priceSpan.className = 'privacy-blur';
          priceSpan.textContent = formatBrlFromCents(appt.priceCents);
          el.mydaySessionMeta.appendChild(priceSpan);
        }

        el.mydayStatusPill.className = 'status-pill status-' + appt.status;
        el.mydayStatusPill.textContent = STATUS_LABELS[appt.status] || appt.status;
        el.mydayFinStatus.textContent = PAYMENT_STATUS_LABELS[appt.paymentStatus] || 'Pendente';

        if (appt.modality === 'ONLINE' && appt.meetingUrl) {
          el.mydayMeetBtn.href = appt.meetingUrl;
          el.mydayMeetBtn.classList.remove('hidden');
        } else {
          el.mydayMeetBtn.classList.add('hidden');
        }
        if (appt.patient && appt.patient.whatsappUrl) {
          el.mydayWaBtn.href = appt.patient.whatsappUrl;
          el.mydayWaBtn.classList.remove('hidden');
        } else {
          el.mydayWaBtn.classList.add('hidden');
        }

        el.mydayDoneBtn.disabled = appt.status === 'COMPLETED';
        el.mydayNoshowBtn.disabled = appt.status === 'NO_SHOW';

        if (appt.lastEvolution && appt.lastEvolution.excerpt) {
          el.mydayLastEvoTitle.textContent = 'Última evolução (' + formatDateBr(appt.lastEvolution.sessionDate) + ')';
          el.mydayLastEvoBody.textContent = appt.lastEvolution.excerpt;
          el.mydayLastEvoBox.classList.remove('hidden');
        } else {
          el.mydayLastEvoBox.classList.add('hidden');
        }

        el.mydayEvoMsg.className = 'alert';
        el.mydayEvoMsg.textContent = '';
        el.mydayEvoTitle.value = 'Sessão de ' + formatDateBr(appt.dateIso);
        el.mydayEvoContent.value = '';
        if (el.mydayEvoTemplate) el.mydayEvoTemplate.value = '';
      }

      function getSelectedMyDayAppt() {
        var queue = (state.myDayData && (state.myDayData.queue || state.myDayData.todayAppointments)) || [];
        return queue.find(function (q) { return q.id === state.myDaySelectedApptId; }) || null;
      }

      if (el.mydayDoneBtn) {
        el.mydayDoneBtn.addEventListener('click', function () {
          var appt = getSelectedMyDayAppt();
          if (appt) requestStatusChange(appt, 'COMPLETED', function () { return loadOverview(true); });
        });
      }
      if (el.mydayNoshowBtn) {
        el.mydayNoshowBtn.addEventListener('click', function () {
          var appt = getSelectedMyDayAppt();
          if (appt) requestStatusChange(appt, 'NO_SHOW', function () { return loadOverview(true); });
        });
      }
      if (el.mydayOpenRecordBtn) {
        el.mydayOpenRecordBtn.addEventListener('click', function () {
          var appt = getSelectedMyDayAppt();
          if (appt && appt.patient && appt.patient.id) {
            openPatientProfile(appt.patient.id, 'records').catch(function (e) { showAlert(e.message, 'error'); });
          }
        });
      }
      if (el.mydayEvoSaveBtn) {
        el.mydayEvoSaveBtn.addEventListener('click', async function () {
          var appt = getSelectedMyDayAppt();
          if (!appt || !appt.patient || !appt.patient.id) return;
          var content = el.mydayEvoContent.value.trim();
          if (!content) {
            el.mydayEvoMsg.className = 'alert alert-error visible';
            el.mydayEvoMsg.textContent = 'Escreva o registro da evolução antes de salvar.';
            el.mydayEvoContent.focus();
            return;
          }
          el.mydayEvoSaveBtn.disabled = true;
          try {
            await apiFetch('/api/panel/patients/' + encodeURIComponent(appt.patient.id) + '/evolutions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sessionDate: appt.dateIso,
                appointmentId: appt.id,
                title: el.mydayEvoTitle.value.trim() || null,
                content: content
              })
            });
            el.mydayEvoMsg.className = 'alert alert-ok visible';
            el.mydayEvoMsg.textContent = 'Evolução salva no prontuário com sigilo.';
            el.mydayEvoContent.value = '';
            await loadOverview(true);
          } catch (err) {
            el.mydayEvoMsg.className = 'alert alert-error visible';
            el.mydayEvoMsg.textContent = err.message;
          } finally {
            el.mydayEvoSaveBtn.disabled = false;
          }
        });
      }

      async function init() {
        applyPrivacyMode(loadPrivacyMode(), false);
        state.agendaCursorIso = getLocalTodayIso();
        state.weekStartIso = getSundayIsoFromIso(state.agendaCursorIso);
        ensureNowTimeLineInterval();

        if (el.loginView && !el.loginView.classList.contains('hidden')) {
          showLogin();
          return;
        }

        var initialTab = resolveTabFromPathname(window.location.pathname);
        applyTabVisibilityDom(initialTab);

        if (el.appView && !el.appView.classList.contains('hidden')) {
          syncRouteForTab(initialTab, 'replace');
          if (initialTab !== 'overview') {
            apiFetch('/api/panel/booking-requests?status=PENDING').then(function (data) {
              updatePendingBadges((data && data.requests ? data.requests.length : 0) || 0);
            }).catch(function () {});
          }
          var settled = await Promise.allSettled([
            apiFetch('/api/panel/me'),
            loadTabData(initialTab, false)
          ]);
          var profRes = settled[0];
          var tabRes = settled[1];
          if (profRes.status === 'fulfilled') {
            state.profile = profRes.value;
            renderProfileHeader();
          } else {
            showLogin();
            return;
          }
          if (tabRes.status === 'rejected') {
            var tabErr = tabRes.reason;
            showAlert(tabErr && tabErr.message ? tabErr.message : 'Erro ao carregar visão geral do painel.', 'error');
          }
          return;
        }

        try {
          var profile = await apiFetch('/api/panel/me');
          state.profile = profile;
          renderProfileHeader();
          el.loginView.classList.add('hidden');
          el.appView.classList.remove('hidden');
        } catch {
          showLogin();
          return;
        }

        try {
          syncRouteForTab(initialTab, 'replace');
          if (initialTab !== 'overview') {
            apiFetch('/api/panel/booking-requests?status=PENDING').then(function (data) {
              updatePendingBadges((data && data.requests ? data.requests.length : 0) || 0);
            }).catch(function () {});
          }
          await loadTabData(initialTab, false);
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Erro ao carregar visão geral do painel.', 'error');
        }
      }

      init();
      if ('serviceWorker' in navigator && typeof navigator.serviceWorker.register === 'function') {
        navigator.serviceWorker.register('/sw.js').catch(function () {});
      }
    })();
  </script>
</body>
</html>`;
}
