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

export function renderAdminPage(options: {
  admin: {
    id: string;
    name: string;
    email: string | null;
  };
  site?: PublicSiteConfig;
}): string {
  const safeAdminName = escapeHtml(options.admin.name);
  const safeAdminEmail = options.admin.email ? escapeHtml(options.admin.email) : '';
  const metaTags = renderSocialMetaTags({
    title: 'Administração · VernaPsi',
    description: 'Central operacional e gestão de contas da plataforma VernaPsi.',
    path: '/admin',
    site: options.site,
    robots: 'noindex',
  });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Administração · VernaPsi</title>${metaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    @view-transition {
      navigation: auto;
    }

    :root {
${VERNAPSI_APP_TOKENS}
      color-scheme: light only;
      --hairline: rgba(19, 74, 49, 0.10);
      --hairline-strong: rgba(19, 74, 49, 0.18);
      --ok-bg: #eef7f2;
      --ok-border: #bfd9cb;
      --ok-text: #134a31;
      --warn-bg: #fffbeb;
      --warn-border: #fde68a;
      --warn-text: #92400e;
      --danger-bg: #fef2f2;
      --danger-border: #fecaca;
      --danger-text: #991b1b;
      --info-bg: #eff6ff;
      --info-border: #bfdbfe;
      --info-text: #1e40af;
      --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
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
      min-height: 100vh;
      font-family: var(--font-sans);
      font-variant-numeric: tabular-nums;
      background: #f8f7f3;
      color: var(--text);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      overflow-x: clip;
    }

    .hidden { display: none !important; }

    /* Topbar */
    .adm-topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: rgba(248, 247, 243, 0.92);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--hairline);
    }

    .adm-topbar-inner {
      max-width: 1320px;
      margin: 0 auto;
      min-height: 62px;
      padding: 8px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .adm-brand-group {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .adm-brand {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      text-decoration: none;
      color: #134a31;
      flex-shrink: 0;
    }

    .adm-brand-icon {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      object-fit: contain;
      display: block;
    }

    .adm-brand-wordmark {
      font-size: 1.12rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: #134a31;
    }

    .adm-role-pill {
      padding: 3px 9px;
      border-radius: 999px;
      background: #e7f1ec;
      border: 1px solid #c4dcd0;
      color: #134a31;
      font-size: 0.72rem;
      font-weight: 700;
      white-space: nowrap;
    }

    .adm-health-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--muted);
      white-space: nowrap;
    }

    .adm-health-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: #16a34a;
      flex-shrink: 0;
    }

    .adm-health-pill.is-degraded {
      background: var(--danger-bg);
      border-color: var(--danger-border);
      color: var(--danger-text);
    }

    .adm-health-pill.is-degraded .adm-health-dot {
      background: #dc2626;
    }

    .adm-topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .adm-actor-meta {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--muted);
      max-width: 180px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Buttons */
    .adm-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 38px;
      padding: 0 14px;
      border-radius: 9px;
      border: 1px solid var(--hairline-strong);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.84rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 100ms ease;
    }

    .adm-btn:active { transform: scale(0.98); }
    .adm-btn:disabled { opacity: 0.6; cursor: not-allowed; }

    .adm-btn-sm {
      min-height: 32px;
      padding: 0 10px;
      font-size: 0.78rem;
      border-radius: 8px;
    }

    .adm-btn-primary {
      background: #134a31;
      border-color: #134a31;
      color: #f8f7f3;
    }

    .adm-btn-danger {
      background: var(--danger-bg);
      border-color: var(--danger-border);
      color: var(--danger-text);
    }

    .adm-btn-ghost {
      background: transparent;
      border-color: transparent;
      color: var(--muted);
    }

    .adm-spin {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
    }

    @keyframes admSpin {
      to { transform: rotate(360deg); }
    }

    .adm-btn.is-loading .adm-spin {
      animation: admSpin 650ms linear infinite;
    }

    /* Shell */
    .adm-shell {
      max-width: 1320px;
      margin: 0 auto;
      padding: 24px 22px 64px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .adm-page-head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
    }

    .adm-page-head h1 {
      margin: 0;
      font-size: clamp(1.38rem, 2.2vw, 1.72rem);
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--text);
    }

    .adm-page-head p {
      margin: 3px 0 0;
      font-size: 0.88rem;
      color: var(--muted);
    }

    .adm-privacy-note {
      display: inline-flex;
      align-items: center;
      padding: 5px 11px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--muted);
      white-space: nowrap;
    }

    /* 5-Card KPI Strip */
    .adm-kpi-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 12px;
    }

    .adm-kpi {
      appearance: none;
      text-align: left;
      font: inherit;
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 13px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      cursor: pointer;
      transition: border-color 150ms ease, background-color 150ms ease, box-shadow 150ms ease;
    }

    .adm-kpi.is-alert {
      background: var(--warn-bg);
      border-color: var(--warn-border);
    }

    .adm-kpi-label {
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--muted);
      line-height: 1.3;
    }

    .adm-kpi.is-alert .adm-kpi-label {
      color: var(--warn-text);
    }

    .adm-kpi-value {
      font-size: 1.56rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--text);
      font-variant-numeric: tabular-nums;
      line-height: 1.15;
    }

    .adm-kpi.is-alert .adm-kpi-value {
      color: var(--warn-text);
    }

    .adm-kpi-sub {
      font-size: 0.72rem;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Primary Tab Bar with GSAP sliding pill */
    .adm-tabs-wrap {
      overflow-x: auto;
      scrollbar-width: none;
    }

    .adm-tabs-wrap::-webkit-scrollbar { display: none; }

    .adm-main-tabs {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      border-radius: 12px;
      background: #efede6;
      border: 1px solid var(--hairline);
      min-width: max-content;
    }

    .adm-tabs-indicator {
      position: absolute;
      top: 0;
      left: 0;
      border-radius: 9px;
      background: var(--surface);
      border: 1px solid rgba(19, 74, 49, 0.14);
      box-shadow: 0 1px 4px rgba(18, 35, 27, 0.08);
      pointer-events: none;
      opacity: 0;
      z-index: 0;
    }

    .adm-tab-btn {
      position: relative;
      z-index: 1;
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--muted);
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
      min-height: 38px;
      padding: 0 14px;
      border-radius: 9px;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      cursor: pointer;
      white-space: nowrap;
      transition: color 140ms ease;
    }

    .adm-tab-btn.active {
      color: #134a31;
    }

    .adm-tab-count {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 19px;
      padding: 0 6px;
      border-radius: 999px;
      background: rgba(18, 35, 27, 0.08);
      color: var(--text);
      font-size: 0.71rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .adm-tab-btn.active .adm-tab-count {
      background: #e7f1ec;
      color: #134a31;
    }

    .adm-tab-count.is-warn {
      background: #f59e0b;
      color: #ffffff;
    }

    /* Tab Panes & Cards */
    .adm-pane {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .adm-card {
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 14px;
      padding: 20px;
      min-width: 0;
    }

    .adm-section-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }

    .adm-section-title {
      margin: 0;
      font-size: 1.02rem;
      font-weight: 700;
      letter-spacing: -0.015em;
      color: var(--text);
    }

    .adm-section-sub {
      margin: 2px 0 0;
      font-size: 0.82rem;
      color: var(--muted);
    }

    /* Policy / Health Bar */
    .adm-policy-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .adm-policy-left {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
      flex: 1;
    }

    .adm-setting-title {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 650;
      color: var(--text);
    }

    .adm-setting-desc {
      margin: 2px 0 0;
      font-size: 0.8rem;
      color: var(--muted);
    }

    .adm-switch {
      appearance: none;
      position: relative;
      width: 44px;
      height: 25px;
      border-radius: 999px;
      border: 1px solid var(--hairline-strong);
      background: #dce1db;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color 180ms ease, border-color 180ms ease;
    }

    .adm-switch[aria-checked="true"] {
      background: #134a31;
      border-color: #134a31;
    }

    .adm-switch-thumb {
      position: absolute;
      top: 2px;
      left: 2px;
      width: 19px;
      height: 19px;
      border-radius: 999px;
      background: #ffffff;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
      transition: transform 200ms var(--ease-out-expo);
    }

    .adm-switch[aria-checked="true"] .adm-switch-thumb {
      transform: translateX(19px);
    }

    .adm-health-details {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--hairline);
    }

    .adm-health-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 10px;
    }

    .adm-health-item {
      background: #f8f7f3;
      border: 1px solid var(--hairline);
      border-radius: 10px;
      padding: 9px 11px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .adm-health-label {
      font-size: 0.71rem;
      font-weight: 600;
      color: var(--muted);
    }

    .adm-health-val {
      font-size: 0.82rem;
      font-weight: 650;
      color: var(--text);
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    /* Toolbars & Filters */
    .adm-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }

    .adm-search-wrap {
      flex: 1 1 240px;
      max-width: 360px;
      min-width: 200px;
    }

    .adm-search, .adm-select, .adm-input {
      width: 100%;
      min-height: 38px;
      padding: 0 12px;
      border-radius: 9px;
      border: 1px solid var(--hairline-strong);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.86rem;
    }

    .adm-filter-tabs {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 3px;
      border-radius: 10px;
      background: #f3f1ea;
      border: 1px solid var(--hairline);
    }

    .adm-filter-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--muted);
      font: inherit;
      font-size: 0.78rem;
      font-weight: 600;
      padding: 6px 10px;
      border-radius: 7px;
      cursor: pointer;
      white-space: nowrap;
    }

    .adm-filter-btn.active {
      background: var(--surface);
      color: #134a31;
      box-shadow: 0 1px 2px rgba(18, 35, 27, 0.08);
    }

    /* Tables */
    .adm-table-wrap {
      width: 100%;
      overflow-x: auto;
      border: 1px solid var(--hairline);
      border-radius: 11px;
    }

    .adm-table {
      width: 100%;
      min-width: 720px;
      border-collapse: collapse;
      font-size: 0.84rem;
    }

    .adm-table thead th {
      text-align: left;
      padding: 10px 12px;
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--muted);
      background: #f8f7f3;
      border-bottom: 1px solid var(--hairline);
      white-space: nowrap;
    }

    .adm-table tbody td {
      padding: 11px 12px;
      border-bottom: 1px solid var(--hairline);
      vertical-align: middle;
    }

    .adm-table tbody tr:last-child td {
      border-bottom: 0;
    }

    .adm-prof-cell {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .adm-initials {
      width: 32px;
      height: 32px;
      border-radius: 999px;
      background: #134a31;
      color: #f8f7f3;
      font-size: 0.72rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .adm-cell-main {
      font-weight: 650;
      color: var(--text);
      line-height: 1.3;
    }

    .adm-cell-sub {
      font-size: 0.76rem;
      color: var(--muted);
      overflow-wrap: anywhere;
    }

    .adm-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 650;
      white-space: nowrap;
      border: 1px solid var(--hairline);
      background: #f3f1ea;
      color: var(--text);
    }

    .adm-pill-ok {
      background: var(--ok-bg);
      border-color: var(--ok-border);
      color: var(--ok-text);
    }

    .adm-pill-warn {
      background: var(--warn-bg);
      border-color: var(--warn-border);
      color: var(--warn-text);
    }

    .adm-pill-danger {
      background: var(--danger-bg);
      border-color: var(--danger-border);
      color: var(--danger-text);
    }

    .adm-pill-info {
      background: var(--info-bg);
      border-color: var(--info-border);
      color: var(--info-text);
    }

    .adm-pill-muted {
      background: #f3f1ea;
      border-color: var(--hairline);
      color: var(--muted);
    }

    .adm-trial-mini {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-top: 5px;
      max-width: 120px;
    }

    .adm-trial-track {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: rgba(18, 35, 27, 0.10);
      overflow: hidden;
    }

    .adm-trial-fill {
      height: 100%;
      border-radius: 999px;
      background: #134a31;
    }

    .adm-trial-fill.is-amber { background: #b45309; }
    .adm-trial-fill.is-danger { background: #b91c1c; }

    .adm-actions-row {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      flex-wrap: wrap;
    }

    .adm-mobile-cards {
      display: none;
      flex-direction: column;
      gap: 10px;
    }

    .adm-mobile-card {
      border: 1px solid var(--hairline);
      border-radius: 12px;
      padding: 13px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: var(--surface);
    }

    /* Invites Form */
    .adm-code-form {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }

    .adm-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .adm-field label {
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--muted);
    }

    .adm-linked-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--warn-bg);
      border: 1px solid var(--warn-border);
      color: var(--warn-text);
      font-size: 0.82rem;
      margin-bottom: 14px;
    }

    .adm-code-reveal {
      margin-bottom: 16px;
      padding: 15px 16px;
      border-radius: 12px;
      background: #f3f8f5;
      border: 1px solid #c4dcd0;
    }

    .adm-code-plain {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 1.12rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--text);
      margin: 4px 0 12px;
      word-break: break-all;
    }

    /* Audit feed */
    .adm-audit-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .adm-audit-item {
      padding: 12px 14px;
      border-radius: 10px;
      border: 1px solid var(--hairline);
      background: #faf9f6;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.82rem;
    }

    .adm-audit-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .adm-audit-diff {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.76rem;
      color: #134a31;
      background: #eef7f2;
      border: 1px solid #d5e8dd;
      border-radius: 6px;
      padding: 3px 8px;
      display: inline-block;
      align-self: flex-start;
    }

    .adm-empty {
      padding: 26px 16px;
      text-align: center;
      color: var(--muted);
      font-size: 0.86rem;
    }

    /* Modals / Drawers */
    .adm-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 80;
      background: rgba(15, 25, 21, 0.46);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
    }

    .adm-modal {
      width: 100%;
      max-width: 480px;
      max-height: calc(100dvh - 36px);
      overflow-y: auto;
      background: var(--surface);
      border: 1px solid var(--hairline-strong);
      border-radius: 16px;
      padding: 22px;
      box-shadow: 0 24px 60px rgba(18, 35, 27, 0.22);
    }

    .adm-modal h2 {
      margin: 0 0 8px;
      font-size: 1.12rem;
      font-weight: 700;
      color: var(--text);
    }

    .adm-modal p {
      margin: 0 0 14px;
      font-size: 0.88rem;
      color: var(--muted);
      line-height: 1.5;
    }

    .adm-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }

    .adm-lic-modal {
      max-width: 720px;
      padding: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .adm-lic-head {
      padding: 18px 22px 14px;
      border-bottom: 1px solid var(--hairline);
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }

    .adm-lic-tabs {
      display: flex;
      gap: 4px;
      padding: 0 22px;
      border-bottom: 1px solid var(--hairline);
      background: #f8f7f3;
    }

    .adm-lic-tab {
      appearance: none;
      border: 0;
      border-bottom: 2px solid transparent;
      background: transparent;
      padding: 10px 12px;
      font: inherit;
      font-size: 0.83rem;
      font-weight: 600;
      color: var(--muted);
      cursor: pointer;
    }

    .adm-lic-tab.active {
      color: #134a31;
      border-bottom-color: #134a31;
    }

    .adm-lic-body {
      padding: 18px 22px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-height: 0;
    }

    .adm-lic-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .adm-lic-grid-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }

    .adm-lic-caps {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .adm-lic-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .adm-lic-field label {
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--muted);
    }

    .adm-lic-field input,
    .adm-lic-field select,
    .adm-lic-field textarea {
      width: 100%;
      min-height: 38px;
      padding: 7px 10px;
      border-radius: 9px;
      border: 1px solid var(--hairline-strong);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.85rem;
    }

    .adm-lic-field textarea {
      min-height: 64px;
      resize: vertical;
    }

    .adm-lic-section-title {
      margin: 0 0 8px;
      font-size: 0.86rem;
      font-weight: 700;
      color: var(--text);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .adm-quick-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 3px;
    }

    .adm-quick-btn {
      appearance: none;
      border: 1px solid var(--hairline);
      background: #f8f7f3;
      color: var(--text);
      font: inherit;
      font-size: 0.71rem;
      font-weight: 600;
      padding: 3px 7px;
      border-radius: 6px;
      cursor: pointer;
    }

    .adm-lic-foot {
      padding: 14px 22px;
      border-top: 1px solid var(--hairline);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: #faf9f6;
    }

    /* Toast */
    .adm-toast {
      position: fixed;
      right: 22px;
      bottom: 22px;
      z-index: 120;
      max-width: 380px;
      padding: 12px 16px;
      border-radius: 11px;
      background: #134a31;
      color: #f8f7f3;
      font-size: 0.86rem;
      font-weight: 600;
      box-shadow: 0 12px 28px rgba(18, 35, 27, 0.24);
    }

    .adm-toast.is-error {
      background: #991b1b;
    }

    @media (hover: hover) and (pointer: fine) {
      .adm-btn:hover:not(:disabled) { background: #f5f7f4; border-color: #c4dcd0; }
      .adm-btn-primary:hover:not(:disabled) { background: #0c3321; border-color: #0c3321; color: #f8f7f3; }
      .adm-btn-danger:hover:not(:disabled) { background: #fee2e2; border-color: #fca5a5; }
      .adm-kpi:hover { border-color: #134a31; box-shadow: 0 4px 12px rgba(18, 35, 27, 0.05); }
      .adm-quick-btn:hover { background: #e7f1ec; border-color: #c4dcd0; color: #134a31; }
    }

    @media (max-width: 1060px) {
      .adm-kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .adm-health-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }

    @media (max-width: 780px) {
      .adm-topbar-inner { padding: 8px 14px; }
      .adm-actor-meta, .adm-role-pill { display: none; }
      .adm-shell { padding: 16px 14px 56px; }
      .adm-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .adm-code-form, .adm-lic-grid, .adm-lic-grid-3, .adm-lic-caps { grid-template-columns: 1fr; }
      .adm-table-wrap.is-accounts-desktop { display: none; }
      .adm-mobile-cards { display: flex; }
      .adm-toast { left: 14px; right: 14px; bottom: 14px; max-width: none; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
      }
      .adm-btn:active { transform: none !important; }
    }
  </style>
</head>
<body>
  <header class="adm-topbar">
    <div class="adm-topbar-inner">
      <div class="adm-brand-group">
        <a class="adm-brand" href="/admin">
          <img class="adm-brand-icon" src="/vernapsiicon.png?v=2" width="30" height="30" decoding="async" alt="" aria-hidden="true" />
          <span class="adm-brand-wordmark">VernaPsi</span>
        </a>
        <span class="adm-role-pill">Administração</span>
        <span id="adm-health-pill" class="adm-health-pill" title="Status operacional">
          <span class="adm-health-dot" aria-hidden="true"></span>
          <span id="adm-health-pill-text">Verificando...</span>
        </span>
      </div>
      <div class="adm-topbar-actions">
        <span class="adm-actor-meta" title="${safeAdminEmail}">${safeAdminName}</span>
        <button id="adm-refresh-btn" class="adm-btn adm-btn-sm" type="button">
          <svg class="adm-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          <span>Atualizar</span>
        </button>
        <a class="adm-btn adm-btn-sm" href="/painel">Voltar ao painel</a>
        <button id="adm-logout-btn" class="adm-btn adm-btn-sm" type="button">Sair</button>
      </div>
    </div>
  </header>

  <main class="adm-shell">
    <section class="adm-page-head">
      <div>
        <h1>Central operacional</h1>
        <p>Aprovações, lista de espera, licenças, convites e auditoria em um só painel.</p>
      </div>
      <span class="adm-privacy-note">Apenas metadados e contagens agregadas (zero dados clínicos)</span>
    </section>

    <section class="adm-kpi-grid" aria-label="Indicadores operacionais">
      <button id="kpi-pending-card" class="adm-kpi" type="button">
        <span class="adm-kpi-label">Aguardando aprovação</span>
        <strong id="kpi-pending" class="adm-kpi-value">—</strong>
        <span class="adm-kpi-sub">Cadastros pendentes</span>
      </button>
      <button id="kpi-waitlist-card" class="adm-kpi" type="button">
        <span class="adm-kpi-label">Lista de espera</span>
        <strong id="kpi-waitlist" class="adm-kpi-value">—</strong>
        <span class="adm-kpi-sub">Pedidos em aberto</span>
      </button>
      <button id="kpi-active-card" class="adm-kpi" type="button">
        <span class="adm-kpi-label">Contas ativas / Em teste</span>
        <strong id="kpi-active" class="adm-kpi-value">—</strong>
        <span id="kpi-trial-sub" class="adm-kpi-sub">Carregando...</span>
      </button>
      <button id="kpi-codes-card" class="adm-kpi" type="button">
        <span class="adm-kpi-label">Convites ativos</span>
        <strong id="kpi-codes" class="adm-kpi-value">—</strong>
        <span class="adm-kpi-sub">Prontos para resgate</span>
      </button>
      <button id="kpi-clinics-card" class="adm-kpi" type="button">
        <span class="adm-kpi-label">Consultórios / Salas</span>
        <strong id="kpi-clinics" class="adm-kpi-value">—</strong>
        <span id="kpi-rooms-sub" class="adm-kpi-sub">Carregando...</span>
      </button>
    </section>

    <div class="adm-tabs-wrap">
      <nav id="adm-main-tabs" class="adm-main-tabs" role="tablist" aria-label="Seções administrativas">
        <span id="adm-tabs-indicator" class="adm-tabs-indicator" aria-hidden="true"></span>
        <button class="adm-tab-btn active" type="button" data-adm-tab="approvals" role="tab" aria-selected="true">
          <span>Aprovações e Espera</span>
          <span id="tab-badge-approvals" class="adm-tab-count">0</span>
        </button>
        <button class="adm-tab-btn" type="button" data-adm-tab="accounts" role="tab" aria-selected="false">
          <span>Contas e Licenças</span>
          <span id="tab-badge-accounts" class="adm-tab-count">0</span>
        </button>
        <button class="adm-tab-btn" type="button" data-adm-tab="invites" role="tab" aria-selected="false">
          <span>Códigos de Convite</span>
          <span id="tab-badge-invites" class="adm-tab-count">0</span>
        </button>
        <button class="adm-tab-btn" type="button" data-adm-tab="clinics" role="tab" aria-selected="false">
          <span>Consultórios e Salas</span>
          <span id="tab-badge-clinics" class="adm-tab-count">0</span>
        </button>
        <button class="adm-tab-btn" type="button" data-adm-tab="audit" role="tab" aria-selected="false">
          <span>Auditoria</span>
        </button>
      </nav>
    </div>

    <!-- ABA 1: APROVAÇÕES E ESPERA -->
    <section id="adm-pane-approvals" class="adm-pane" role="tabpanel">
      <div class="adm-card">
        <div class="adm-policy-bar">
          <div class="adm-policy-left">
            <button
              id="adm-manual-approval-toggle"
              class="adm-switch"
              type="button"
              role="switch"
              aria-checked="false"
              aria-label="Exigir aprovação manual para novas contas"
            >
              <span class="adm-switch-thumb" aria-hidden="true"></span>
            </button>
            <div>
              <p class="adm-setting-title">Exigir aprovação manual para novas contas</p>
              <p id="adm-setting-meta" class="adm-setting-desc">Carregando política atual...</p>
            </div>
          </div>
          <button id="adm-health-toggle-btn" class="adm-btn adm-btn-sm" type="button" aria-expanded="false">Detalhes de infraestrutura</button>
        </div>
        <div id="adm-health-details" class="adm-health-details hidden">
          <div class="adm-health-grid">
            <div class="adm-health-item">
              <span class="adm-health-label">PostgreSQL</span>
              <span id="health-db" class="adm-health-val">—</span>
            </div>
            <div class="adm-health-item">
              <span class="adm-health-label">Uptime</span>
              <span id="health-uptime" class="adm-health-val">—</span>
            </div>
            <div class="adm-health-item">
              <span class="adm-health-label">Memória</span>
              <span id="health-memory" class="adm-health-val">—</span>
            </div>
            <div class="adm-health-item">
              <span class="adm-health-label">Ambiente</span>
              <span id="health-env" class="adm-health-val">—</span>
            </div>
            <div class="adm-health-item">
              <span class="adm-health-label">E-mail</span>
              <span id="health-email" class="adm-health-val">—</span>
            </div>
          </div>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-section-head">
          <div>
            <h2 class="adm-section-title">Cadastros aguardando liberação</h2>
            <p class="adm-section-sub">Aprove escolhendo plano inicial e se a conta entra ativa ou em período de testes.</p>
          </div>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Profissional</th>
                <th>Origem</th>
                <th>Cadastro</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody id="adm-pending-tbody">
              <tr><td colspan="4" class="adm-empty">Carregando cadastros pendentes...</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-section-head">
          <div>
            <h2 class="adm-section-title">Pedidos da lista de espera</h2>
            <p class="adm-section-sub">Gere um convite em um clique já pré-preenchido com e-mail e plano desejado.</p>
          </div>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Plano desejado</th>
                <th>Observação</th>
                <th>Data</th>
                <th>Status</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody id="adm-waitlist-tbody">
              <tr><td colspan="7" class="adm-empty">Carregando lista de espera...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ABA 2: CONTAS E LICENÇAS -->
    <section id="adm-pane-accounts" class="adm-pane hidden" role="tabpanel">
      <div class="adm-card">
        <div class="adm-section-head">
          <div>
            <h2 class="adm-section-title">Contas e licenças</h2>
            <p class="adm-section-sub">Busca instantânea, acompanhamento de período de testes e gestão de emergência.</p>
          </div>
        </div>
        <div class="adm-toolbar">
          <div class="adm-search-wrap">
            <input
              id="adm-search"
              class="adm-search"
              type="search"
              maxlength="100"
              spellcheck="false"
              placeholder="Buscar por nome, e-mail, slug ou CRP..."
              aria-label="Buscar contas profissionais"
            />
          </div>
          <div id="adm-filter-tabs" class="adm-filter-tabs" role="tablist" aria-label="Filtrar contas por situação">
            <button class="adm-filter-btn active" type="button" data-acct-filter="all" role="tab" aria-selected="true">Todos</button>
            <button class="adm-filter-btn" type="button" data-acct-filter="active" role="tab" aria-selected="false">Ativos</button>
            <button class="adm-filter-btn" type="button" data-acct-filter="trialing" role="tab" aria-selected="false">Em teste</button>
            <button class="adm-filter-btn" type="button" data-acct-filter="expiring" role="tab" aria-selected="false">Vencendo</button>
            <button class="adm-filter-btn" type="button" data-acct-filter="pending_approval" role="tab" aria-selected="false">Pendentes</button>
            <button class="adm-filter-btn" type="button" data-acct-filter="restricted" role="tab" aria-selected="false">Pausados/Cancelados</button>
          </div>
          <select id="adm-plan-filter" class="adm-select" style="width:auto;min-width:165px;" aria-label="Filtrar por plano">
            <option value="all">Todos os planos</option>
            <option value="solo">Autônomo</option>
            <option value="shared_room">Sala compartilhada</option>
            <option value="clinic">Clínica</option>
          </select>
        </div>

        <div class="adm-table-wrap is-accounts-desktop">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Profissional</th>
                <th>Plano</th>
                <th>Situação</th>
                <th>Cadastro / Vigência</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody id="adm-accounts-tbody">
              <tr><td colspan="5" class="adm-empty">Carregando contas...</td></tr>
            </tbody>
          </table>
        </div>
        <div id="adm-accounts-mobile" class="adm-mobile-cards"></div>
      </div>
    </section>

    <!-- ABA 3: CÓDIGOS DE CONVITE -->
    <section id="adm-pane-invites" class="adm-pane hidden" role="tabpanel">
      <div class="adm-card">
        <div class="adm-section-head">
          <div>
            <h2 class="adm-section-title">Gerar código de convite</h2>
            <p class="adm-section-sub">O código completo é exibido apenas uma vez na criação. No banco guardamos somente o hash.</p>
          </div>
        </div>

        <div id="adm-code-waitlist-banner" class="adm-linked-banner hidden">
          <span id="adm-code-waitlist-text"></span>
          <button id="adm-code-unlink-btn" class="adm-btn adm-btn-sm" type="button">Desvincular</button>
        </div>

        <form id="adm-code-form" class="adm-code-form">
          <div class="adm-field">
            <label for="adm-code-plan">Plano</label>
            <select id="adm-code-plan" class="adm-select">
              <option value="solo">Autônomo</option>
              <option value="shared_room">Sala compartilhada</option>
              <option value="clinic">Clínica</option>
            </select>
          </div>
          <div class="adm-field">
            <label for="adm-code-email">E-mail restrito (opcional)</label>
            <input id="adm-code-email" class="adm-input" type="email" maxlength="160" spellcheck="false" placeholder="ana@consultorio.com.br" />
          </div>
          <div class="adm-field">
            <label for="adm-code-max">Usos máximos</label>
            <input id="adm-code-max" class="adm-input" type="number" min="1" max="100" value="1" />
          </div>
          <div class="adm-field">
            <label for="adm-code-exp">Validade em dias</label>
            <select id="adm-code-exp" class="adm-select">
              <option value="7">7 dias</option>
              <option value="15">15 dias</option>
              <option value="30" selected>30 dias</option>
              <option value="90">90 dias</option>
              <option value="">Sem expiração</option>
            </select>
          </div>
          <div class="adm-field" style="grid-column: 1 / -1;">
            <label for="adm-code-label">Rótulo interno</label>
            <input id="adm-code-label" class="adm-input" type="text" maxlength="120" lang="pt-BR" placeholder="Ex.: Piloto sala compartilhada — Ana" />
          </div>
          <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end;">
            <button id="adm-code-create-btn" class="adm-btn adm-btn-primary" type="submit">Gerar código de convite</button>
          </div>
        </form>

        <div id="adm-code-reveal" class="adm-code-reveal hidden">
          <div style="font-size:0.78rem;font-weight:700;color:#134a31;">Código gerado (exibido somente agora)</div>
          <div id="adm-code-plain" class="adm-code-plain"></div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button id="adm-code-copy-btn" class="adm-btn adm-btn-sm adm-btn-primary" type="button">Copiar código</button>
            <button id="adm-code-copy-link-btn" class="adm-btn adm-btn-sm" type="button">Copiar link /acesso</button>
            <button id="adm-code-copy-wa-btn" class="adm-btn adm-btn-sm" type="button">Copiar mensagem para WhatsApp</button>
          </div>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-toolbar">
          <h2 class="adm-section-title">Convites gerados</h2>
          <div id="adm-code-filter-tabs" class="adm-filter-tabs" role="tablist" aria-label="Filtrar convites por status">
            <button class="adm-filter-btn active" type="button" data-code-filter="all" role="tab" aria-selected="true">Todos</button>
            <button class="adm-filter-btn" type="button" data-code-filter="ativo" role="tab" aria-selected="false">Ativos</button>
            <button class="adm-filter-btn" type="button" data-code-filter="esgotado" role="tab" aria-selected="false">Esgotados</button>
            <button class="adm-filter-btn" type="button" data-code-filter="expirado" role="tab" aria-selected="false">Expirados</button>
            <button class="adm-filter-btn" type="button" data-code-filter="revogado" role="tab" aria-selected="false">Revogados</button>
          </div>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Rótulo / Restrição</th>
                <th>Plano</th>
                <th>Usos</th>
                <th>Validade</th>
                <th>Status</th>
                <th>Resgatado por</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody id="adm-codes-tbody">
              <tr><td colspan="8" class="adm-empty">Carregando códigos...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ABA 4: CONSULTÓRIOS E SALAS -->
    <section id="adm-pane-clinics" class="adm-pane hidden" role="tabpanel">
      <div class="adm-card">
        <div class="adm-section-head">
          <div>
            <h2 class="adm-section-title">Consultórios e salas</h2>
            <p class="adm-section-sub">Acompanhe ocupação de limites, proprietários e licenças (zero exposição clínica).</p>
          </div>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Espaço</th>
                <th>Proprietário</th>
                <th>Plano</th>
                <th>Uso dos limites</th>
                <th>Página pública</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody id="adm-clinics-tbody">
              <tr><td colspan="6" class="adm-empty">Carregando consultórios...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ABA 5: AUDITORIA -->
    <section id="adm-pane-audit" class="adm-pane hidden" role="tabpanel">
      <div class="adm-card">
        <div class="adm-section-head">
          <div>
            <h2 class="adm-section-title">Alterações de licenças e assinaturas</h2>
            <p class="adm-section-sub">Diagnóstico rápido de mudanças de plano, período de testes, trava manual e overrides.</p>
          </div>
        </div>
        <div class="adm-toolbar">
          <div class="adm-search-wrap">
            <input id="adm-audit-search" class="adm-search" type="search" maxlength="100" spellcheck="false" placeholder="Filtrar por conta, ator ou motivo..." aria-label="Buscar na auditoria" />
          </div>
          <div id="adm-audit-source-tabs" class="adm-filter-tabs" role="tablist" aria-label="Filtrar origem da auditoria">
            <button class="adm-filter-btn active" type="button" data-audit-source="all" role="tab" aria-selected="true">Todos</button>
            <button class="adm-filter-btn" type="button" data-audit-source="admin" role="tab" aria-selected="false">Admin</button>
            <button class="adm-filter-btn" type="button" data-audit-source="gateway" role="tab" aria-selected="false">Gateway</button>
            <button class="adm-filter-btn" type="button" data-audit-source="system" role="tab" aria-selected="false">Sistema</button>
          </div>
        </div>
        <div id="adm-sub-audit-list" class="adm-audit-list">
          <div class="adm-empty">Carregando histórico de licenças...</div>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-section-head">
          <div>
            <h2 class="adm-section-title">Ações administrativas gerais</h2>
            <p class="adm-section-sub">Aprovações, bloqueios, convites gerados e alterações de política.</p>
          </div>
        </div>
        <div id="adm-audit-list" class="adm-audit-list">
          <div class="adm-empty">Carregando ações administrativas...</div>
        </div>
      </div>
    </section>
  </main>

  <!-- MODAL: APROVAÇÃO COM PLANO E TESTE -->
  <div id="adm-approve-backdrop" class="adm-modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="adm-app-title">
    <div class="adm-modal">
      <h2 id="adm-app-title">Aprovar e liberar conta</h2>
      <p id="adm-app-desc"></p>
      <div class="adm-lic-field" style="margin-bottom:12px;">
        <label for="adm-app-plan">Plano inicial</label>
        <select id="adm-app-plan">
          <option value="solo">Autônomo</option>
          <option value="shared_room">Sala compartilhada</option>
          <option value="clinic">Clínica</option>
        </select>
      </div>
      <div class="adm-lic-grid">
        <div class="adm-lic-field">
          <label for="adm-app-status">Como a conta entra</label>
          <select id="adm-app-status">
            <option value="trialing" selected>Período de testes</option>
            <option value="active">Ativa (sem prazo)</option>
          </select>
        </div>
        <div id="adm-app-days-wrap" class="adm-lic-field">
          <label for="adm-app-days">Duração do teste</label>
          <select id="adm-app-days">
            <option value="7">7 dias</option>
            <option value="14" selected>14 dias</option>
            <option value="30">30 dias</option>
          </select>
        </div>
      </div>
      <div class="adm-modal-actions">
        <button id="adm-app-cancel" class="adm-btn" type="button">Cancelar</button>
        <button id="adm-app-confirm" class="adm-btn adm-btn-primary" type="button">Aprovar e enviar e-mail</button>
      </div>
    </div>
  </div>

  <!-- MODAL: CONFIRMAÇÃO GENÉRICA (COM MOTIVO OPCIONAL) -->
  <div id="adm-confirm-backdrop" class="adm-modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="adm-confirm-title">
    <div class="adm-modal">
      <h2 id="adm-confirm-title">Confirmar ação</h2>
      <p id="adm-confirm-desc"></p>
      <div id="adm-confirm-reason-wrap" class="adm-lic-field hidden">
        <label for="adm-confirm-reason">Motivo (opcional)</label>
        <input id="adm-confirm-reason" type="text" maxlength="300" lang="pt-BR" placeholder="Registre um breve motivo interno..." />
      </div>
      <div class="adm-modal-actions">
        <button id="adm-confirm-cancel" class="adm-btn" type="button">Cancelar</button>
        <button id="adm-confirm-ok" class="adm-btn adm-btn-primary" type="button">Confirmar</button>
      </div>
    </div>
  </div>

  <!-- MODAL/DRAWER: GERENCIAR LICENÇA E EMERGÊNCIA -->
  <div id="adm-license-backdrop" class="adm-modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="adm-lic-title">
    <div class="adm-modal adm-lic-modal">
      <div class="adm-lic-head">
        <div>
          <h2 id="adm-lic-title" style="margin:0;">Gerenciar licença e emergência</h2>
          <p id="adm-lic-subtitle" style="margin:2px 0 0;font-size:0.84rem;color:var(--muted);"></p>
        </div>
        <button id="adm-lic-close" class="adm-btn adm-btn-sm" type="button" aria-label="Fechar janela de licença">Fechar</button>
      </div>
      <div class="adm-lic-tabs" role="tablist">
        <button id="adm-lic-tab-config" class="adm-lic-tab active" type="button" role="tab" aria-selected="true">Configuração</button>
        <button id="adm-lic-tab-audit" class="adm-lic-tab" type="button" role="tab" aria-selected="false">Histórico desta conta</button>
      </div>
      <div id="adm-lic-pane-config" class="adm-lic-body">
        <div class="adm-lic-grid">
          <div class="adm-lic-field">
            <label for="adm-lic-plan">Plano</label>
            <select id="adm-lic-plan">
              <option value="solo">Autônomo</option>
              <option value="shared_room">Sala compartilhada</option>
              <option value="clinic">Clínica</option>
            </select>
          </div>
          <div class="adm-lic-field">
            <label for="adm-lic-status">Status da assinatura</label>
            <select id="adm-lic-status">
              <option value="active">Ativa</option>
              <option value="trialing">Em teste</option>
              <option value="past_due">Pendência de pagamento</option>
              <option value="paused">Pausada (modo leitura)</option>
              <option value="canceled">Cancelada (modo leitura)</option>
            </select>
          </div>
        </div>

        <div class="adm-lic-grid-3">
          <div class="adm-lic-field">
            <label for="adm-lic-period">Fim do período / teste</label>
            <input id="adm-lic-period" type="datetime-local" />
            <div class="adm-quick-row">
              <button class="adm-quick-btn" type="button" data-lic-quick="period:7d">+7d</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="period:14d">+14d</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="period:30d">+30d</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="period:clear">Sem vencimento</button>
            </div>
          </div>
          <div class="adm-lic-field">
            <label for="adm-lic-grace">Carência (grace_until)</label>
            <input id="adm-lic-grace" type="datetime-local" />
            <div class="adm-quick-row">
              <button class="adm-quick-btn" type="button" data-lic-quick="grace:72h">+72h</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="grace:7d">+7d</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="grace:clear">Limpar</button>
            </div>
          </div>
          <div class="adm-lic-field">
            <label for="adm-lic-lock">Trava manual contra gateway</label>
            <input id="adm-lic-lock" type="datetime-local" />
            <div class="adm-quick-row">
              <button class="adm-quick-btn" type="button" data-lic-quick="lock:24h">+24h</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="lock:72h">+72h</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="lock:7d">+7d</button>
              <button class="adm-quick-btn" type="button" data-lic-quick="lock:clear">Remover</button>
            </div>
          </div>
        </div>

        <div>
          <h3 class="adm-lic-section-title">
            <span>Overrides granulares</span>
            <button id="adm-lic-restore-btn" class="adm-btn adm-btn-sm" type="button">Restaurar padrão do plano</button>
          </h3>
          <div class="adm-lic-grid-3" style="margin-bottom:10px;">
            <div class="adm-lic-field">
              <label for="adm-ov-maxMembers">Máx. membros</label>
              <input id="adm-ov-maxMembers" type="number" min="1" max="500" placeholder="Padrão" />
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-maxRooms">Máx. salas</label>
              <input id="adm-ov-maxRooms" type="number" min="0" max="200" placeholder="Padrão" />
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-maxReceptionists">Máx. recepção</label>
              <input id="adm-ov-maxReceptionists" type="number" min="0" max="100" placeholder="Padrão" />
            </div>
          </div>
          <div class="adm-lic-caps">
            <div class="adm-lic-field">
              <label for="adm-ov-canShareRooms">Salas compartilhadas</label>
              <select id="adm-ov-canShareRooms" data-cap-key="canShareRooms">
                <option value="default">Padrão do plano</option>
                <option value="true">Forçar ativo</option>
                <option value="false">Forçar desativado</option>
              </select>
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-canUseRoomView">Visão por sala</label>
              <select id="adm-ov-canUseRoomView" data-cap-key="canUseRoomView">
                <option value="default">Padrão do plano</option>
                <option value="true">Forçar ativo</option>
                <option value="false">Forçar desativado</option>
              </select>
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-canUseReception">Acesso de recepção</label>
              <select id="adm-ov-canUseReception" data-cap-key="canUseReception">
                <option value="default">Padrão do plano</option>
                <option value="true">Forçar ativo</option>
                <option value="false">Forçar desativado</option>
              </select>
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-canUseClinicPublicPage">Página pública da clínica</label>
              <select id="adm-ov-canUseClinicPublicPage" data-cap-key="canUseClinicPublicPage">
                <option value="default">Padrão do plano</option>
                <option value="true">Forçar ativo</option>
                <option value="false">Forçar desativado</option>
              </select>
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-canUseClinicLetterhead">Papel timbrado da clínica</label>
              <select id="adm-ov-canUseClinicLetterhead" data-cap-key="canUseClinicLetterhead">
                <option value="default">Padrão do plano</option>
                <option value="true">Forçar ativo</option>
                <option value="false">Forçar desativado</option>
              </select>
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-canUseClinicFinance">Financeiro consolidado</label>
              <select id="adm-ov-canUseClinicFinance" data-cap-key="canUseClinicFinance">
                <option value="default">Padrão do plano</option>
                <option value="true">Forçar ativo</option>
                <option value="false">Forçar desativado</option>
              </select>
            </div>
            <div class="adm-lic-field">
              <label for="adm-ov-canUseAuditLog">Auditoria da clínica</label>
              <select id="adm-ov-canUseAuditLog" data-cap-key="canUseAuditLog">
                <option value="default">Padrão do plano</option>
                <option value="true">Forçar ativo</option>
                <option value="false">Forçar desativado</option>
              </select>
            </div>
          </div>
        </div>

        <div class="adm-lic-field">
          <label for="adm-lic-note">Nota interna (opcional)</label>
          <textarea id="adm-lic-note" maxlength="500" lang="pt-BR" placeholder="Observações internas sobre esta licença..."></textarea>
        </div>

        <div class="adm-lic-field">
          <label for="adm-lic-reason">Motivo da alteração (obrigatório, mín. 5 caracteres)</label>
          <input id="adm-lic-reason" type="text" maxlength="400" lang="pt-BR" placeholder="Ex.: Liberação piloto de sala compartilhada" required />
        </div>
      </div>

      <div id="adm-lic-pane-audit" class="adm-lic-body hidden">
        <div id="adm-lic-audit-list" class="adm-audit-list">
          <div class="adm-empty">Carregando histórico...</div>
        </div>
      </div>

      <div class="adm-lic-foot">
        <span id="adm-lic-error" style="font-size:0.82rem;color:#991b1b;font-weight:600;"></span>
        <div style="display:flex;gap:8px;">
          <button id="adm-lic-cancel" class="adm-btn" type="button">Cancelar</button>
          <button id="adm-lic-save" class="adm-btn adm-btn-primary" type="button">Salvar licença</button>
        </div>
      </div>
    </div>
  </div>

  <div id="adm-toast" class="adm-toast hidden" role="status" aria-live="polite"></div>

  <script src="/vendor/gsap.min.js?v=1"></script>
  <script>
    (function () {
      'use strict';

      var gsap = window.gsap || null;
      var reducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
      var canAnimate = Boolean(gsap && !reducedMotion);

      var PLAN_LABELS = { solo: 'Autônomo', shared_room: 'Sala compartilhada', clinic: 'Clínica' };
      var STATUS_LABELS = {
        trialing: 'Em teste',
        active: 'Ativa',
        past_due: 'Pendência',
        paused: 'Pausada',
        canceled: 'Cancelada'
      };
      var SOURCE_LABELS = { admin: 'Admin', gateway: 'Gateway', system: 'Sistema' };
      var ADMIN_ACTION_LABELS = {
        grant_admin: 'Concedeu acesso admin',
        revoke_admin: 'Removeu acesso admin',
        approve_account: 'Aprovou conta',
        suspend_account: 'Bloqueou/suspendeu conta',
        reactivate_account: 'Reativou conta',
        toggle_manual_approval: 'Alterou aprovação manual',
        create_access_code: 'Gerou código de convite',
        revoke_access_code: 'Revogou código de convite',
        update_waitlist_status: 'Atualizou lista de espera',
        resend_approval_email: 'Reenviou e-mail de acesso'
      };

      var state = {
        activeTab: 'approvals',
        acctFilter: 'all',
        planFilter: 'all',
        acctSearch: '',
        codeFilter: 'all',
        auditSource: 'all',
        auditSearch: '',
        requireManualApproval: false,
        accounts: [],
        subscriptions: [],
        clinics: [],
        waitlist: [],
        codes: [],
        auditLogs: [],
        subAuditLogs: [],
        toastTimer: null,
        confirmHandler: null,
        approveTarget: null,
        activeSubId: null,
        linkedWaitlist: null,
        lastGeneratedCode: '',
        lastGeneratedUrl: '',
        lastGeneratedPlan: 'solo',
        lastGeneratedName: ''
      };

      function byId(id) { return document.getElementById(id); }

      var el = {
        refreshBtn: byId('adm-refresh-btn'),
        logoutBtn: byId('adm-logout-btn'),
        healthPill: byId('adm-health-pill'),
        healthPillText: byId('adm-health-pill-text'),
        healthToggleBtn: byId('adm-health-toggle-btn'),
        healthDetails: byId('adm-health-details'),
        healthDb: byId('health-db'),
        healthUptime: byId('health-uptime'),
        healthMemory: byId('health-memory'),
        healthEnv: byId('health-env'),
        healthEmail: byId('health-email'),
        kpiPendingCard: byId('kpi-pending-card'),
        kpiPending: byId('kpi-pending'),
        kpiWaitlistCard: byId('kpi-waitlist-card'),
        kpiWaitlist: byId('kpi-waitlist'),
        kpiActiveCard: byId('kpi-active-card'),
        kpiActive: byId('kpi-active'),
        kpiTrialSub: byId('kpi-trial-sub'),
        kpiCodesCard: byId('kpi-codes-card'),
        kpiCodes: byId('kpi-codes'),
        kpiClinicsCard: byId('kpi-clinics-card'),
        kpiClinics: byId('kpi-clinics'),
        kpiRoomsSub: byId('kpi-rooms-sub'),
        mainTabs: byId('adm-main-tabs'),
        tabsIndicator: byId('adm-tabs-indicator'),
        badgeApprovals: byId('tab-badge-approvals'),
        badgeAccounts: byId('tab-badge-accounts'),
        badgeInvites: byId('tab-badge-invites'),
        badgeClinics: byId('tab-badge-clinics'),
        approvalToggle: byId('adm-manual-approval-toggle'),
        settingMeta: byId('adm-setting-meta'),
        pendingTbody: byId('adm-pending-tbody'),
        waitlistTbody: byId('adm-waitlist-tbody'),
        search: byId('adm-search'),
        planFilter: byId('adm-plan-filter'),
        accountsTbody: byId('adm-accounts-tbody'),
        accountsMobile: byId('adm-accounts-mobile'),
        codeWaitlistBanner: byId('adm-code-waitlist-banner'),
        codeWaitlistText: byId('adm-code-waitlist-text'),
        codeUnlinkBtn: byId('adm-code-unlink-btn'),
        codeForm: byId('adm-code-form'),
        codePlan: byId('adm-code-plan'),
        codeEmail: byId('adm-code-email'),
        codeMax: byId('adm-code-max'),
        codeExp: byId('adm-code-exp'),
        codeLabel: byId('adm-code-label'),
        codeCreateBtn: byId('adm-code-create-btn'),
        codeReveal: byId('adm-code-reveal'),
        codePlain: byId('adm-code-plain'),
        codeCopyBtn: byId('adm-code-copy-btn'),
        codeCopyLinkBtn: byId('adm-code-copy-link-btn'),
        codeCopyWaBtn: byId('adm-code-copy-wa-btn'),
        codesTbody: byId('adm-codes-tbody'),
        clinicsTbody: byId('adm-clinics-tbody'),
        auditSearch: byId('adm-audit-search'),
        subAuditList: byId('adm-sub-audit-list'),
        auditList: byId('adm-audit-list'),
        approveBackdrop: byId('adm-approve-backdrop'),
        appDesc: byId('adm-app-desc'),
        appPlan: byId('adm-app-plan'),
        appStatus: byId('adm-app-status'),
        appDaysWrap: byId('adm-app-days-wrap'),
        appDays: byId('adm-app-days'),
        appCancel: byId('adm-app-cancel'),
        appConfirm: byId('adm-app-confirm'),
        confirmBackdrop: byId('adm-confirm-backdrop'),
        confirmTitle: byId('adm-confirm-title'),
        confirmDesc: byId('adm-confirm-desc'),
        confirmReasonWrap: byId('adm-confirm-reason-wrap'),
        confirmReason: byId('adm-confirm-reason'),
        confirmCancel: byId('adm-confirm-cancel'),
        confirmOk: byId('adm-confirm-ok'),
        licBackdrop: byId('adm-license-backdrop'),
        licSubtitle: byId('adm-lic-subtitle'),
        licClose: byId('adm-lic-close'),
        licCancel: byId('adm-lic-cancel'),
        licSave: byId('adm-lic-save'),
        licTabConfig: byId('adm-lic-tab-config'),
        licTabAudit: byId('adm-lic-tab-audit'),
        licPaneConfig: byId('adm-lic-pane-config'),
        licPaneAudit: byId('adm-lic-pane-audit'),
        licPlan: byId('adm-lic-plan'),
        licStatus: byId('adm-lic-status'),
        licPeriod: byId('adm-lic-period'),
        licGrace: byId('adm-lic-grace'),
        licLock: byId('adm-lic-lock'),
        licRestoreBtn: byId('adm-lic-restore-btn'),
        licNote: byId('adm-lic-note'),
        licReason: byId('adm-lic-reason'),
        licError: byId('adm-lic-error'),
        licAuditList: byId('adm-lic-audit-list'),
        ovMaxMembers: byId('adm-ov-maxMembers'),
        ovMaxRooms: byId('adm-ov-maxRooms'),
        ovMaxReceptionists: byId('adm-ov-maxReceptionists'),
        toast: byId('adm-toast')
      };

      function showToast(msg, isError) {
        if (!el.toast) return;
        if (state.toastTimer) clearTimeout(state.toastTimer);
        el.toast.textContent = msg;
        el.toast.className = isError ? 'adm-toast is-error' : 'adm-toast';
        state.toastTimer = setTimeout(function () {
          el.toast.classList.add('hidden');
        }, 3800);
      }

      function apiFetch(url, options) {
        return fetch(url, Object.assign({ credentials: 'same-origin' }, options || {})).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) {
              throw new Error(data.error || ('Falha na requisição (' + res.status + ').'));
            }
            return data;
          });
        });
      }

      function formatDate(iso) {
        if (!iso) return '—';
        var d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '—';
        return d.toLocaleDateString('pt-BR');
      }

      function formatDateTime(iso) {
        if (!iso) return '—';
        var d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '—';
        return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
      }

      function formatUptime(sec) {
        var s = Math.max(0, Math.floor(sec || 0));
        var d = Math.floor(s / 86400);
        var h = Math.floor((s % 86400) / 3600);
        var m = Math.floor((s % 3600) / 60);
        if (d > 0) return d + 'd ' + h + 'h';
        if (h > 0) return h + 'h ' + m + 'm';
        return m + 'min';
      }

      function toDatetimeLocalValue(iso) {
        if (!iso) return '';
        var d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        var pad = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
          'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
      }

      function getInitials(name) {
        var parts = String(name || 'VP').trim().split(/\\s+/).filter(Boolean);
        if (parts.length === 0) return 'VP';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }

      function copyText(text, okMsg) {
        if (!text || !navigator.clipboard) {
          showToast('Não foi possível acessar a área de transferência.', true);
          return;
        }
        navigator.clipboard.writeText(text).then(function () {
          showToast(okMsg || 'Copiado.');
        }).catch(function () {
          showToast('Não foi possível copiar automaticamente.', true);
        });
      }

      function makeEl(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
      }

      function buildDiffSummary(before, after) {
        var b = before || {};
        var a = after || {};
        var parts = [];
        if (b.planTier !== a.planTier && (b.planTier || a.planTier)) {
          parts.push((PLAN_LABELS[b.planTier] || b.planTier || '—') + ' -> ' + (PLAN_LABELS[a.planTier] || a.planTier || '—'));
        }
        if (b.status !== a.status && (b.status || a.status)) {
          parts.push((STATUS_LABELS[b.status] || b.status || '—') + ' -> ' + (STATUS_LABELS[a.status] || a.status || '—'));
        }
        if (b.manualLockUntil !== a.manualLockUntil) {
          parts.push(a.manualLockUntil ? ('Trava até ' + formatDate(a.manualLockUntil)) : 'Trava removida');
        }
        if (JSON.stringify(b.entitlementOverrides || {}) !== JSON.stringify(a.entitlementOverrides || {})) {
          var nextCount = Object.keys(a.entitlementOverrides || {}).length;
          parts.push(nextCount > 0 ? (nextCount + ' override(s) ativos') : 'Overrides restaurados');
        }
        if (b.currentPeriodEnd !== a.currentPeriodEnd && a.currentPeriodEnd) {
          parts.push('Vigência até ' + formatDate(a.currentPeriodEnd));
        }
        if (a.gatewayUpdateBlocked) {
          parts.push('Atualização do gateway bloqueada por trava');
        }
        return parts.length > 0 ? parts.join(' · ') : 'Metadados atualizados';
      }

      /* ---------- Tabs + GSAP sliding pill ---------- */
      function moveTabIndicator(animate) {
        var activeBtn = el.mainTabs ? el.mainTabs.querySelector('.adm-tab-btn.active') : null;
        if (!activeBtn || !el.tabsIndicator || !el.mainTabs) return;
        var tabRect = el.mainTabs.getBoundingClientRect();
        var btnRect = activeBtn.getBoundingClientRect();
        if (!btnRect.width) return;
        var x = btnRect.left - tabRect.left;
        var y = btnRect.top - tabRect.top;
        if (animate && canAnimate) {
          gsap.to(el.tabsIndicator, {
            x: x, y: y, width: btnRect.width, height: btnRect.height,
            opacity: 1, duration: 0.28, ease: 'power3.out', overwrite: 'auto'
          });
        } else if (gsap) {
          gsap.set(el.tabsIndicator, {
            x: x, y: y, width: btnRect.width, height: btnRect.height, opacity: 1
          });
        } else {
          el.tabsIndicator.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
          el.tabsIndicator.style.width = btnRect.width + 'px';
          el.tabsIndicator.style.height = btnRect.height + 'px';
          el.tabsIndicator.style.opacity = '1';
        }
      }

      function switchTab(tabName) {
        var allowed = ['approvals', 'accounts', 'invites', 'clinics', 'audit'];
        if (allowed.indexOf(tabName) === -1) tabName = 'approvals';
        state.activeTab = tabName;
        var btns = el.mainTabs ? el.mainTabs.querySelectorAll('.adm-tab-btn') : [];
        btns.forEach(function (b) {
          var isAct = b.getAttribute('data-adm-tab') === tabName;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        allowed.forEach(function (name) {
          var pane = byId('adm-pane-' + name);
          if (!pane) return;
          var show = name === tabName;
          pane.classList.toggle('hidden', !show);
          if (show && canAnimate) {
            gsap.fromTo(pane, { opacity: 0.35, y: 6 }, { opacity: 1, y: 0, duration: 0.24, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform,opacity' });
          }
        });
        moveTabIndicator(true);
      }

      if (el.mainTabs) {
        el.mainTabs.querySelectorAll('.adm-tab-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            switchTab(btn.getAttribute('data-adm-tab'));
          });
        });
      }

      window.addEventListener('resize', function () { moveTabIndicator(false); }, { passive: true });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { moveTabIndicator(false); }).catch(function () {});
      }

      /* ---------- Confirm Modal (zero native alert/confirm) ---------- */
      function openConfirmModal(opts) {
        state.confirmHandler = opts.onConfirm || null;
        el.confirmTitle.textContent = opts.title || 'Confirmar ação';
        el.confirmDesc.textContent = opts.description || '';
        el.confirmOk.textContent = opts.confirmLabel || 'Confirmar';
        el.confirmOk.className = opts.danger ? 'adm-btn adm-btn-danger' : 'adm-btn adm-btn-primary';
        el.confirmReasonWrap.classList.toggle('hidden', !opts.withReason);
        el.confirmReason.value = '';
        el.confirmBackdrop.classList.remove('hidden');
      }

      function closeConfirmModal() {
        el.confirmBackdrop.classList.add('hidden');
        state.confirmHandler = null;
      }

      el.confirmCancel.addEventListener('click', closeConfirmModal);
      el.confirmBackdrop.addEventListener('click', function (ev) {
        if (ev.target === el.confirmBackdrop) closeConfirmModal();
      });
      el.confirmOk.addEventListener('click', function () {
        if (!state.confirmHandler) return;
        var fn = state.confirmHandler;
        var reasonVal = el.confirmReason.value.trim();
        el.confirmOk.disabled = true;
        Promise.resolve(fn(reasonVal))
          .then(function () { closeConfirmModal(); })
          .catch(function (err) {
            showToast((err && err.message) || 'Erro ao executar a ação.', true);
          })
          .finally(function () {
            el.confirmOk.disabled = false;
          });
      });

      /* ---------- Approval Modal (Plan + Active/Trial) ---------- */
      function openApproveModal(acct) {
        state.approveTarget = acct;
        el.appDesc.textContent = 'Liberar acesso para ' + acct.name + (acct.email ? ' (' + acct.email + ')' : '') + '.';
        el.appPlan.value = (acct.subscription && acct.subscription.planTier) || 'solo';
        el.appStatus.value = 'trialing';
        el.appDays.value = '14';
        el.appDaysWrap.classList.remove('hidden');
        el.approveBackdrop.classList.remove('hidden');
      }

      function closeApproveModal() {
        el.approveBackdrop.classList.add('hidden');
        state.approveTarget = null;
      }

      el.appStatus.addEventListener('change', function () {
        el.appDaysWrap.classList.toggle('hidden', el.appStatus.value !== 'trialing');
      });
      el.appCancel.addEventListener('click', closeApproveModal);
      el.approveBackdrop.addEventListener('click', function (ev) {
        if (ev.target === el.approveBackdrop) closeApproveModal();
      });
      el.appConfirm.addEventListener('click', function () {
        if (!state.approveTarget) return;
        var acct = state.approveTarget;
        var isTrial = el.appStatus.value === 'trialing';
        el.appConfirm.disabled = true;
        apiFetch('/api/admin/accounts/' + encodeURIComponent(acct.id) + '/status', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'approve',
            planTier: el.appPlan.value,
            subscriptionStatus: el.appStatus.value,
            trialDays: isTrial ? Number(el.appDays.value || 14) : undefined
          })
        }).then(function (res) {
          closeApproveModal();
          showToast(
            res && res.emailSent === true
              ? 'Conta aprovada e e-mail de liberação enviado.'
              : 'Conta aprovada (aviso por e-mail não enviado).'
          );
          return loadAll();
        }).catch(function (err) {
          showToast((err && err.message) || 'Erro ao aprovar conta.', true);
        }).finally(function () {
          el.appConfirm.disabled = false;
        });
      });

      /* ---------- License Drawer/Modal ---------- */
      function setLicTab(tab) {
        var isCfg = tab === 'config';
        el.licTabConfig.classList.toggle('active', isCfg);
        el.licTabConfig.setAttribute('aria-selected', isCfg ? 'true' : 'false');
        el.licTabAudit.classList.toggle('active', !isCfg);
        el.licTabAudit.setAttribute('aria-selected', !isCfg ? 'true' : 'false');
        el.licPaneConfig.classList.toggle('hidden', !isCfg);
        el.licPaneAudit.classList.toggle('hidden', isCfg);
      }

      el.licTabConfig.addEventListener('click', function () { setLicTab('config'); });
      el.licTabAudit.addEventListener('click', function () {
        setLicTab('audit');
        if (state.activeSubId) loadLicenseAudit(state.activeSubId);
      });

      function loadLicenseAudit(subId) {
        el.licAuditList.textContent = '';
        el.licAuditList.appendChild(makeEl('div', 'adm-empty', 'Carregando histórico...'));
        return apiFetch('/api/admin/subscriptions/' + encodeURIComponent(subId) + '/audit').then(function (data) {
          var logs = data.logs || [];
          el.licAuditList.textContent = '';
          if (logs.length === 0) {
            el.licAuditList.appendChild(makeEl('div', 'adm-empty', 'Nenhuma alteração registrada ainda.'));
            return;
          }
          logs.forEach(function (entry) {
            var item = makeEl('div', 'adm-audit-item');
            var top = makeEl('div', 'adm-audit-top');
            top.appendChild(makeEl('span', 'adm-pill', SOURCE_LABELS[entry.actorSource] || entry.actorSource));
            top.appendChild(makeEl('span', 'adm-cell-sub', formatDateTime(entry.createdAt)));
            item.appendChild(top);
            item.appendChild(makeEl('div', 'adm-audit-diff', buildDiffSummary(entry.beforeJson, entry.afterJson)));
            item.appendChild(makeEl('div', 'adm-cell-sub', (entry.actorName ? entry.actorName + ' · ' : '') + (entry.reason || '')));
            el.licAuditList.appendChild(item);
          });
        }).catch(function () {
          el.licAuditList.textContent = '';
          el.licAuditList.appendChild(makeEl('div', 'adm-empty', 'Não foi possível carregar o histórico.'));
        });
      }

      function openLicenseModal(subObj, titleLabel) {
        if (!subObj || !subObj.id) {
          showToast('Assinatura não encontrada para esta conta.', true);
          return;
        }
        state.activeSubId = subObj.id;
        el.licSubtitle.textContent = titleLabel || subObj.professionalName || '';
        el.licPlan.value = subObj.planTier || 'solo';
        el.licStatus.value = subObj.status || 'active';
        el.licPeriod.value = toDatetimeLocalValue(subObj.currentPeriodEnd);
        el.licGrace.value = toDatetimeLocalValue(subObj.graceUntil);
        el.licLock.value = toDatetimeLocalValue(subObj.manualLockUntil);
        var ov = subObj.entitlementOverrides || {};
        el.ovMaxMembers.value = ov.maxMembers !== undefined ? String(ov.maxMembers) : '';
        el.ovMaxRooms.value = ov.maxRooms !== undefined ? String(ov.maxRooms) : '';
        el.ovMaxReceptionists.value = ov.maxReceptionists !== undefined ? String(ov.maxReceptionists) : '';
        document.querySelectorAll('[data-cap-key]').forEach(function (sel) {
          var key = sel.getAttribute('data-cap-key');
          if (ov[key] === true) sel.value = 'true';
          else if (ov[key] === false) sel.value = 'false';
          else sel.value = 'default';
        });
        el.licNote.value = subObj.adminNote || '';
        el.licReason.value = '';
        el.licError.textContent = '';
        setLicTab('config');
        el.licBackdrop.classList.remove('hidden');
      }

      function closeLicenseModal() {
        el.licBackdrop.classList.add('hidden');
        state.activeSubId = null;
      }

      el.licClose.addEventListener('click', closeLicenseModal);
      el.licCancel.addEventListener('click', closeLicenseModal);
      el.licBackdrop.addEventListener('click', function (ev) {
        if (ev.target === el.licBackdrop) closeLicenseModal();
      });

      document.querySelectorAll('[data-lic-quick]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var parts = (btn.getAttribute('data-lic-quick') || '').split(':');
          var field = parts[0];
          var val = parts[1];
          var inputEl = field === 'grace' ? el.licGrace : field === 'lock' ? el.licLock : el.licPeriod;
          if (!inputEl) return;
          if (val === 'clear') {
            inputEl.value = '';
            return;
          }
          var hours = val === '24h' ? 24 : val === '72h' ? 72 : val === '7d' ? 168 : val === '14d' ? 336 : 720;
          var target = new Date(Date.now() + hours * 3600000);
          inputEl.value = toDatetimeLocalValue(target.toISOString());
        });
      });

      el.licRestoreBtn.addEventListener('click', function () {
        if (!state.activeSubId) return;
        var reason = el.licReason.value.trim();
        if (reason.length < 5) {
          el.licError.textContent = 'Informe o motivo (mínimo 5 caracteres) para restaurar os padrões.';
          el.licReason.focus();
          return;
        }
        el.licRestoreBtn.disabled = true;
        apiFetch('/api/admin/subscriptions/' + encodeURIComponent(state.activeSubId), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ restoreDefaults: true, reason: reason })
        }).then(function () {
          showToast('Padrões do plano restaurados.');
          closeLicenseModal();
          return loadAll();
        }).catch(function (err) {
          el.licError.textContent = (err && err.message) || 'Erro ao restaurar padrões.';
        }).finally(function () {
          el.licRestoreBtn.disabled = false;
        });
      });

      el.licSave.addEventListener('click', function () {
        if (!state.activeSubId) return;
        var reason = el.licReason.value.trim();
        if (reason.length < 5) {
          el.licError.textContent = 'Informe o motivo da alteração (mínimo 5 caracteres).';
          el.licReason.focus();
          return;
        }
        var ov = {};
        if (el.ovMaxMembers.value !== '') ov.maxMembers = Number(el.ovMaxMembers.value);
        if (el.ovMaxRooms.value !== '') ov.maxRooms = Number(el.ovMaxRooms.value);
        if (el.ovMaxReceptionists.value !== '') ov.maxReceptionists = Number(el.ovMaxReceptionists.value);
        document.querySelectorAll('[data-cap-key]').forEach(function (sel) {
          var key = sel.getAttribute('data-cap-key');
          if (sel.value === 'true') ov[key] = true;
          else if (sel.value === 'false') ov[key] = false;
        });
        var toIso = function (val) {
          if (!val) return null;
          var d = new Date(val);
          return Number.isNaN(d.getTime()) ? null : d.toISOString();
        };
        el.licError.textContent = '';
        el.licSave.disabled = true;
        apiFetch('/api/admin/subscriptions/' + encodeURIComponent(state.activeSubId), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            planTier: el.licPlan.value,
            status: el.licStatus.value,
            currentPeriodEnd: toIso(el.licPeriod.value),
            graceUntil: toIso(el.licGrace.value),
            manualLockUntil: toIso(el.licLock.value),
            entitlementOverrides: ov,
            adminNote: el.licNote.value.trim() || null,
            reason: reason
          })
        }).then(function () {
          showToast('Licença atualizada com sucesso.');
          closeLicenseModal();
          return loadAll();
        }).catch(function (err) {
          el.licError.textContent = (err && err.message) || 'Erro ao salvar licença.';
        }).finally(function () {
          el.licSave.disabled = false;
        });
      });

      /* ---------- Renderers ---------- */
      function renderOverview(data) {
        var k = data.kpis || {};
        var h = data.systemHealth || {};
        var s = data.settings || {};

        el.kpiPending.textContent = String(k.pendingApprovalAccounts || 0);
        el.kpiPendingCard.classList.toggle('is-alert', (k.pendingApprovalAccounts || 0) > 0);
        el.kpiWaitlist.textContent = String(k.pendingWaitlistCount || 0);
        el.kpiActive.textContent = String(k.activeAccounts || 0);
        el.kpiTrialSub.textContent = (k.trialingAccountsCount || 0) + ' em teste · ' + (k.trialingExpiringSoonCount || 0) + ' vencendo';
        el.kpiCodes.textContent = String(k.activeInviteCodesCount || 0);
        el.kpiClinics.textContent = String(k.activeClinicsCount || 0);
        el.kpiRoomsSub.textContent = (k.activeRoomsCount || 0) + ' salas ativas';

        var approvalTotal = (k.pendingApprovalAccounts || 0) + (k.pendingWaitlistCount || 0);
        el.badgeApprovals.textContent = String(approvalTotal);
        el.badgeApprovals.classList.toggle('is-warn', approvalTotal > 0);
        el.badgeAccounts.textContent = String(k.totalAccounts || 0);
        el.badgeInvites.textContent = String(k.activeInviteCodesCount || 0);
        el.badgeClinics.textContent = String(k.activeClinicsCount || 0);

        state.requireManualApproval = Boolean(s.requireManualApproval);
        el.approvalToggle.setAttribute('aria-checked', state.requireManualApproval ? 'true' : 'false');
        el.settingMeta.textContent = state.requireManualApproval
          ? 'Ativo: novos cadastros aguardam sua aprovação antes de acessar o painel.'
          : 'Desativado: novos cadastros entram automaticamente.';

        var dbOk = h.database && h.database.status === 'connected';
        el.healthPill.classList.toggle('is-degraded', !dbOk);
        el.healthPillText.textContent = dbOk
          ? ('DB OK · ' + (h.database.latencyMs || 0) + 'ms')
          : 'DB degradado';
        el.healthDb.textContent = dbOk ? ('Conectado (' + h.database.latencyMs + 'ms)') : 'Degradado';
        el.healthUptime.textContent = formatUptime(h.uptimeSeconds);
        el.healthMemory.textContent = h.memory ? (h.memory.rssMb + ' MB RSS') : '—';
        el.healthEnv.textContent = (h.environment || '—') + ' · v' + (h.appVersion || '—');
        el.healthEmail.textContent = h.email
          ? (h.email.provider + (h.email.configured ? ' (configurado)' : ' (não configurado)'))
          : '—';
      }

      function renderPendingAccounts() {
        var pending = state.accounts.filter(function (a) { return a.accountStatus === 'pending_approval'; });
        el.pendingTbody.textContent = '';
        if (pending.length === 0) {
          var trEmpty = makeEl('tr');
          var tdEmpty = makeEl('td', 'adm-empty', 'Nenhum cadastro aguardando liberação no momento.');
          tdEmpty.colSpan = 4;
          trEmpty.appendChild(tdEmpty);
          el.pendingTbody.appendChild(trEmpty);
          return;
        }
        pending.forEach(function (acct) {
          var tr = makeEl('tr');
          var tdProf = makeEl('td');
          tdProf.appendChild(makeEl('div', 'adm-cell-main', acct.name));
          tdProf.appendChild(makeEl('div', 'adm-cell-sub', acct.email || '—'));
          var tdOrig = makeEl('td');
          tdOrig.appendChild(makeEl('span', 'adm-pill adm-pill-info', acct.authOrigin === 'email' ? 'E-mail/convite' : 'Google'));
          var tdDate = makeEl('td', '', formatDateTime(acct.createdAt));
          var tdAct = makeEl('td');
          var row = makeEl('div', 'adm-actions-row');
          var okBtn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-primary', 'Aprovar e liberar');
          okBtn.type = 'button';
          okBtn.addEventListener('click', function () { openApproveModal(acct); });
          var blockBtn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-danger', 'Recusar / Bloquear');
          blockBtn.type = 'button';
          blockBtn.addEventListener('click', function () {
            openConfirmModal({
              title: 'Recusar / bloquear cadastro',
              description: 'Bloquear o acesso de ' + acct.name + (acct.email ? ' (' + acct.email + ')' : '') + '?',
              confirmLabel: 'Bloquear conta',
              danger: true,
              withReason: true,
              onConfirm: function (reason) {
                return apiFetch('/api/admin/accounts/' + encodeURIComponent(acct.id) + '/status', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'suspend', reason: reason || undefined })
                }).then(function () {
                  showToast('Conta bloqueada.');
                  return loadAll();
                });
              }
            });
          });
          row.appendChild(okBtn);
          row.appendChild(blockBtn);
          tdAct.appendChild(row);
          tr.appendChild(tdProf);
          tr.appendChild(tdOrig);
          tr.appendChild(tdDate);
          tr.appendChild(tdAct);
          el.pendingTbody.appendChild(tr);
        });
      }

      function renderWaitlist() {
        el.waitlistTbody.textContent = '';
        if (state.waitlist.length === 0) {
          var trE = makeEl('tr');
          var tdE = makeEl('td', 'adm-empty', 'Nenhum pedido na lista de espera.');
          tdE.colSpan = 7;
          trE.appendChild(tdE);
          el.waitlistTbody.appendChild(trE);
          return;
        }
        var labels = { pending: 'Pendente', invited: 'Convidado', dismissed: 'Dispensado' };
        state.waitlist.forEach(function (item) {
          var tr = makeEl('tr');
          tr.appendChild(makeEl('td', '', item.name || '—'));
          tr.appendChild(makeEl('td', '', item.email || '—'));
          tr.appendChild(makeEl('td', '', item.desiredPlanLabel || PLAN_LABELS[item.desiredPlanTier] || 'Autônomo'));
          var tdNote = makeEl('td', 'adm-cell-sub', item.note || '—');
          tdNote.style.maxWidth = '240px';
          tr.appendChild(tdNote);
          tr.appendChild(makeEl('td', '', formatDate(item.createdAt)));
          var tdSt = makeEl('td');
          var pillCls = item.status === 'invited' ? 'adm-pill adm-pill-ok' : item.status === 'dismissed' ? 'adm-pill adm-pill-muted' : 'adm-pill adm-pill-warn';
          tdSt.appendChild(makeEl('span', pillCls, labels[item.status] || item.status));
          tr.appendChild(tdSt);
          var tdAct = makeEl('td');
          var actRow = makeEl('div', 'adm-actions-row');
          var genBtn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-primary', 'Gerar convite');
          genBtn.type = 'button';
          genBtn.addEventListener('click', function () {
            state.linkedWaitlist = item;
            el.codeEmail.value = item.email || '';
            el.codePlan.value = item.desiredPlanTier || 'solo';
            el.codeLabel.value = item.name ? ('Lista: ' + item.name) : '';
            el.codeWaitlistText.textContent = 'Vinculado ao pedido de ' + (item.name || item.email) + ' — ao gerar, será marcado como convidado.';
            el.codeWaitlistBanner.classList.remove('hidden');
            switchTab('invites');
            el.codeCreateBtn.focus();
          });
          actRow.appendChild(genBtn);
          if (item.status === 'pending') {
            var disBtn = makeEl('button', 'adm-btn adm-btn-sm', 'Dispensar');
            disBtn.type = 'button';
            disBtn.addEventListener('click', function () {
              apiFetch('/api/admin/access-requests/' + encodeURIComponent(item.id), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'dismissed' })
              }).then(function () {
                showToast('Pedido dispensado.');
                return loadAll();
              }).catch(function (err) {
                showToast((err && err.message) || 'Erro ao dispensar pedido.', true);
              });
            });
            actRow.appendChild(disBtn);
          }
          tdAct.appendChild(actRow);
          tr.appendChild(tdAct);
          el.waitlistTbody.appendChild(tr);
        });
      }

      function getFilteredAccounts() {
        var q = state.acctSearch.trim().toLowerCase();
        return state.accounts.filter(function (a) {
          var sub = a.subscription || null;
          if (state.planFilter !== 'all') {
            var pt = sub ? sub.planTier : 'solo';
            if (pt !== state.planFilter) return false;
          }
          if (state.acctFilter === 'active' && a.accountStatus !== 'active') return false;
          if (state.acctFilter === 'pending_approval' && a.accountStatus !== 'pending_approval') return false;
          if (state.acctFilter === 'trialing' && (!sub || !sub.isTrialing)) return false;
          if (state.acctFilter === 'expiring' && (!sub || !sub.isTrialing || typeof sub.trialDaysRemaining !== 'number' || sub.trialDaysRemaining > 5)) return false;
          if (state.acctFilter === 'restricted') {
            var isRes = a.accountStatus === 'suspended' || (sub && (sub.status === 'paused' || sub.status === 'canceled' || sub.isTrialExpired));
            if (!isRes) return false;
          }
          if (q) {
            var hay = [a.name, a.displayName || '', a.email || '', a.slug || '', a.crp || ''].join(' ').toLowerCase();
            if (hay.indexOf(q) === -1) return false;
          }
          return true;
        });
      }

      function findSubscriptionForAccount(acct) {
        if (acct.subscription && acct.subscription.id) {
          for (var k = 0; k < state.subscriptions.length; k += 1) {
            if (state.subscriptions[k].id === acct.subscription.id) {
              return state.subscriptions[k];
            }
          }
        }
        for (var i = 0; i < state.subscriptions.length; i += 1) {
          if (state.subscriptions[i].professionalId === acct.id) {
            return state.subscriptions[i];
          }
        }
        return null;
      }

      function renderAccounts() {
        var list = getFilteredAccounts();
        el.accountsTbody.textContent = '';
        el.accountsMobile.textContent = '';
        if (list.length === 0) {
          var trE = makeEl('tr');
          var tdE = makeEl('td', 'adm-empty', 'Nenhuma conta encontrada para os filtros selecionados.');
          tdE.colSpan = 5;
          trE.appendChild(tdE);
          el.accountsTbody.appendChild(trE);
          el.accountsMobile.appendChild(makeEl('div', 'adm-empty', 'Nenhuma conta encontrada.'));
          return;
        }
        list.forEach(function (acct) {
          var sub = findSubscriptionForAccount(acct);
          var subMeta = acct.subscription || null;
          var planTier = (sub && sub.planTier) || (subMeta && subMeta.planTier) || 'solo';
          var hasOv = Boolean((sub && sub.hasOverrides) || (subMeta && subMeta.hasOverrides));
          var isLocked = Boolean((sub && sub.access && sub.access.isManualLocked) || (subMeta && subMeta.isManualLocked));
          var isTrialing = Boolean((sub && sub.access && sub.access.isTrialing) || (subMeta && subMeta.isTrialing));
          var trialDays = sub && sub.access ? sub.access.trialDaysRemaining : (subMeta ? subMeta.trialDaysRemaining : null);
          var trialPct = sub && sub.access ? sub.access.trialProgressPct : (subMeta ? subMeta.trialProgressPct : 0);
          var trialTone = sub && sub.access ? sub.access.trialTone : (subMeta ? subMeta.trialTone : 'emerald');
          var periodEnd = (sub && sub.currentPeriodEnd) || (subMeta && subMeta.currentPeriodEnd) || null;

          var tr = makeEl('tr');
          var tdProf = makeEl('td');
          var profBox = makeEl('div', 'adm-prof-cell');
          profBox.appendChild(makeEl('span', 'adm-initials', getInitials(acct.displayName || acct.name)));
          var profMeta = makeEl('div');
          profMeta.appendChild(makeEl('div', 'adm-cell-main', acct.name));
          profMeta.appendChild(makeEl('div', 'adm-cell-sub', (acct.email || '—') + (acct.slug ? ' · /' + acct.slug : '')));
          profBox.appendChild(profMeta);
          tdProf.appendChild(profBox);

          var tdPlan = makeEl('td');
          var planWrap = makeEl('div');
          planWrap.style.display = 'flex';
          planWrap.style.flexWrap = 'wrap';
          planWrap.style.gap = '4px';
          planWrap.appendChild(makeEl('span', 'adm-pill adm-pill-ok', PLAN_LABELS[planTier] || planTier));
          if (hasOv) planWrap.appendChild(makeEl('span', 'adm-pill adm-pill-info', 'Override'));
          tdPlan.appendChild(planWrap);
          if (acct.workspace && acct.workspace.clinicName) {
            var wsSub = makeEl('div', 'adm-cell-sub', 'Espaço: ' + acct.workspace.clinicName);
            wsSub.style.marginTop = '3px';
            tdPlan.appendChild(wsSub);
          }

          var tdSit = makeEl('td');
          var stText = acct.accountStatus === 'pending_approval'
            ? 'Pendente'
            : acct.accountStatus === 'suspended'
              ? 'Suspensa'
              : (subMeta ? (STATUS_LABELS[subMeta.status] || subMeta.status) : 'Ativa');
          var stCls = acct.accountStatus === 'suspended' || (subMeta && (subMeta.status === 'paused' || subMeta.status === 'canceled'))
            ? 'adm-pill adm-pill-danger'
            : acct.accountStatus === 'pending_approval' || (subMeta && (subMeta.status === 'past_due' || trialTone === 'amber'))
              ? 'adm-pill adm-pill-warn'
              : 'adm-pill adm-pill-ok';
          tdSit.appendChild(makeEl('span', stCls, stText));
          if (isLocked) {
            var lockTag = makeEl('span', 'adm-pill adm-pill-info', 'Trava manual');
            lockTag.style.marginLeft = '4px';
            tdSit.appendChild(lockTag);
          }
          if (isTrialing && typeof trialDays === 'number') {
            var mini = makeEl('div', 'adm-trial-mini');
            var track = makeEl('div', 'adm-trial-track');
            var fill = makeEl('div', 'adm-trial-fill' + (trialTone === 'amber' ? ' is-amber' : trialTone === 'danger' ? ' is-danger' : ''));
            fill.style.width = Math.max(0, Math.min(100, Number(trialPct) || 0)) + '%';
            track.appendChild(fill);
            mini.appendChild(track);
            mini.appendChild(makeEl('span', 'adm-cell-sub', trialDays + 'd restantes'));
            tdSit.appendChild(mini);
          }

          var tdDates = makeEl('td');
          tdDates.appendChild(makeEl('div', '', formatDate(acct.createdAt)));
          tdDates.appendChild(makeEl('div', 'adm-cell-sub', periodEnd ? ('até ' + formatDate(periodEnd)) : 'Sem vencimento'));

          var tdAct = makeEl('td');
          var actRow = makeEl('div', 'adm-actions-row');
          if (sub) {
            var licBtn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-primary', 'Gerenciar licença');
            licBtn.type = 'button';
            licBtn.addEventListener('click', function () {
              openLicenseModal(sub, acct.name + (acct.email ? ' · ' + acct.email : ''));
            });
            actRow.appendChild(licBtn);
          }
          if (acct.accountStatus === 'active' && acct.email) {
            var mailBtn = makeEl('button', 'adm-btn adm-btn-sm', 'Reenviar acesso');
            mailBtn.type = 'button';
            mailBtn.addEventListener('click', function () {
              mailBtn.disabled = true;
              apiFetch('/api/admin/accounts/' + encodeURIComponent(acct.id) + '/resend-approval-email', {
                method: 'POST'
              }).then(function (res) {
                showToast(res && res.emailSent ? 'E-mail de acesso reenviado.' : 'Não foi possível enviar o e-mail agora.', !(res && res.emailSent));
              }).catch(function (err) {
                showToast((err && err.message) || 'Erro ao reenviar e-mail.', true);
              }).finally(function () {
                mailBtn.disabled = false;
              });
            });
            actRow.appendChild(mailBtn);
          }
          if (acct.accountStatus === 'pending_approval') {
            var apBtn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-primary', 'Aprovar');
            apBtn.type = 'button';
            apBtn.addEventListener('click', function () { openApproveModal(acct); });
            actRow.appendChild(apBtn);
          }
          tdAct.appendChild(actRow);

          tr.appendChild(tdProf);
          tr.appendChild(tdPlan);
          tr.appendChild(tdSit);
          tr.appendChild(tdDates);
          tr.appendChild(tdAct);
          el.accountsTbody.appendChild(tr);

          // Mobile card
          var card = makeEl('div', 'adm-mobile-card');
          var top = makeEl('div', 'adm-prof-cell');
          top.appendChild(makeEl('span', 'adm-initials', getInitials(acct.displayName || acct.name)));
          var mInfo = makeEl('div');
          mInfo.appendChild(makeEl('div', 'adm-cell-main', acct.name));
          mInfo.appendChild(makeEl('div', 'adm-cell-sub', acct.email || '—'));
          top.appendChild(mInfo);
          card.appendChild(top);
          var badges = makeEl('div');
          badges.style.display = 'flex';
          badges.style.flexWrap = 'wrap';
          badges.style.gap = '6px';
          badges.appendChild(makeEl('span', 'adm-pill adm-pill-ok', PLAN_LABELS[planTier] || planTier));
          badges.appendChild(makeEl('span', stCls, stText));
          if (hasOv) badges.appendChild(makeEl('span', 'adm-pill adm-pill-info', 'Override'));
          if (acct.workspace && acct.workspace.clinicName) {
            badges.appendChild(makeEl('span', 'adm-pill adm-pill-muted', 'Espaço: ' + acct.workspace.clinicName));
          }
          card.appendChild(badges);
          if (sub) {
            var mBtn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-primary', 'Gerenciar licença');
            mBtn.type = 'button';
            mBtn.addEventListener('click', function () { openLicenseModal(sub, acct.name); });
            card.appendChild(mBtn);
          }
          el.accountsMobile.appendChild(card);
        });
      }

      function renderCodes() {
        var list = state.codes.filter(function (c) {
          return state.codeFilter === 'all' || c.status === state.codeFilter;
        });
        el.codesTbody.textContent = '';
        if (list.length === 0) {
          var trE = makeEl('tr');
          var tdE = makeEl('td', 'adm-empty', 'Nenhum código encontrado para este filtro.');
          tdE.colSpan = 8;
          trE.appendChild(tdE);
          el.codesTbody.appendChild(trE);
          return;
        }
        list.forEach(function (c) {
          var tr = makeEl('tr');
          var tdHint = makeEl('td');
          var codeSpan = makeEl('span', '', c.codeHint);
          codeSpan.style.fontFamily = 'ui-monospace,SFMono-Regular,Menlo,monospace';
          codeSpan.style.fontWeight = '700';
          tdHint.appendChild(codeSpan);
          var tdLab = makeEl('td');
          tdLab.appendChild(makeEl('div', 'adm-cell-main', c.label || '—'));
          if (c.boundEmail) tdLab.appendChild(makeEl('div', 'adm-cell-sub', c.boundEmail));
          tr.appendChild(tdHint);
          tr.appendChild(tdLab);
          tr.appendChild(makeEl('td', '', c.planLabel || PLAN_LABELS[c.planTier] || c.planTier));
          tr.appendChild(makeEl('td', '', c.usedCount + '/' + c.maxUses));
          tr.appendChild(makeEl('td', '', c.expiresAt ? formatDate(c.expiresAt) : 'Sem prazo'));
          var tdSt = makeEl('td');
          var pCls = c.status === 'ativo' ? 'adm-pill adm-pill-ok' : c.status === 'revogado' ? 'adm-pill adm-pill-danger' : 'adm-pill adm-pill-muted';
          tdSt.appendChild(makeEl('span', pCls, c.status));
          tr.appendChild(tdSt);
          var redeemed = (c.redemptions || []).map(function (r) { return r.redeemedEmail; }).join(', ');
          tr.appendChild(makeEl('td', 'adm-cell-sub', redeemed || '—'));
          var tdAct = makeEl('td');
          var row = makeEl('div', 'adm-actions-row');
          if (c.status === 'ativo') {
            var revBtn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-danger', 'Revogar');
            revBtn.type = 'button';
            revBtn.addEventListener('click', function () {
              openConfirmModal({
                title: 'Revogar código de convite',
                description: 'O código ' + c.codeHint + ' não poderá mais ser utilizado após a revogação.',
                confirmLabel: 'Revogar código',
                danger: true,
                onConfirm: function () {
                  return apiFetch('/api/admin/access-codes/' + encodeURIComponent(c.id), {
                    method: 'DELETE'
                  }).then(function () {
                    showToast('Código revogado.');
                    return loadAll();
                  });
                }
              });
            });
            row.appendChild(revBtn);
          }
          tdAct.appendChild(row);
          tr.appendChild(tdAct);
          el.codesTbody.appendChild(tr);
        });
      }

      function renderClinics() {
        el.clinicsTbody.textContent = '';
        if (state.clinics.length === 0) {
          var trE = makeEl('tr');
          var tdE = makeEl('td', 'adm-empty', 'Nenhum consultório ou clínica cadastrada ainda.');
          tdE.colSpan = 6;
          trE.appendChild(tdE);
          el.clinicsTbody.appendChild(trE);
          return;
        }
        state.clinics.forEach(function (cl) {
          var tr = makeEl('tr');
          var tdName = makeEl('td');
          tdName.appendChild(makeEl('div', 'adm-cell-main', cl.name));
          tdName.appendChild(makeEl('div', 'adm-cell-sub', '/' + cl.slug));
          var tdOwner = makeEl('td');
          tdOwner.appendChild(makeEl('div', '', cl.ownerName || '—'));
          tdOwner.appendChild(makeEl('div', 'adm-cell-sub', cl.ownerEmail || '—'));
          var planLabel = cl.subscription ? (PLAN_LABELS[cl.subscription.planTier] || cl.subscription.planTier) : '—';
          var tdPlan = makeEl('td');
          tdPlan.appendChild(makeEl('span', 'adm-pill adm-pill-ok', planLabel));
          var memTotal = (cl.activeClinicalMembersCount || 0) + (cl.activeReceptionistsCount || 0);
          var limText = memTotal + (cl.maxMembers ? '/' + cl.maxMembers : '') + ' membros · ' +
            (cl.activeRoomsCount || 0) + (cl.maxRooms !== null && cl.maxRooms !== undefined ? '/' + cl.maxRooms : '') + ' salas';
          var tdLim = makeEl('td', '', limText);
          var tdPub = makeEl('td');
          tdPub.appendChild(makeEl('span', cl.publicBookingEnabled ? 'adm-pill adm-pill-ok' : 'adm-pill adm-pill-muted', cl.publicBookingEnabled ? 'Ativa' : 'Oculta'));
          var tdAct = makeEl('td');
          var actRow = makeEl('div', 'adm-actions-row');
          if (cl.subscription) {
            var btn = makeEl('button', 'adm-btn adm-btn-sm adm-btn-primary', 'Gerenciar licença');
            btn.type = 'button';
            btn.addEventListener('click', function () {
              openLicenseModal(cl.subscription, 'Consultório: ' + cl.name);
            });
            actRow.appendChild(btn);
          }
          tdAct.appendChild(actRow);
          tr.appendChild(tdName);
          tr.appendChild(tdOwner);
          tr.appendChild(tdPlan);
          tr.appendChild(tdLim);
          tr.appendChild(tdPub);
          tr.appendChild(tdAct);
          el.clinicsTbody.appendChild(tr);
        });
      }

      function renderAudit() {
        el.subAuditList.textContent = '';
        if (state.subAuditLogs.length === 0) {
          el.subAuditList.appendChild(makeEl('div', 'adm-empty', 'Nenhuma alteração de licença encontrada para este filtro.'));
        } else {
          state.subAuditLogs.forEach(function (entry) {
            var item = makeEl('div', 'adm-audit-item');
            var top = makeEl('div', 'adm-audit-top');
            var left = makeEl('div');
            left.style.display = 'flex';
            left.style.alignItems = 'center';
            left.style.gap = '6px';
            left.style.flexWrap = 'wrap';
            left.appendChild(makeEl('span', 'adm-pill ' + (entry.actorSource === 'admin' ? 'adm-pill-ok' : entry.actorSource === 'gateway' ? 'adm-pill-info' : 'adm-pill-muted'), SOURCE_LABELS[entry.actorSource] || entry.actorSource));
            left.appendChild(makeEl('strong', '', entry.targetName || entry.targetEmail || 'Assinatura'));
            if (entry.targetEmail && entry.targetName) left.appendChild(makeEl('span', 'adm-cell-sub', entry.targetEmail));
            top.appendChild(left);
            top.appendChild(makeEl('span', 'adm-cell-sub', formatDateTime(entry.createdAt)));
            item.appendChild(top);
            item.appendChild(makeEl('div', 'adm-audit-diff', buildDiffSummary(entry.beforeJson, entry.afterJson)));
            item.appendChild(makeEl('div', 'adm-cell-sub', (entry.actorName ? entry.actorName + ' · ' : '') + (entry.reason || '')));
            el.subAuditList.appendChild(item);
          });
        }

        el.auditList.textContent = '';
        if (state.auditLogs.length === 0) {
          el.auditList.appendChild(makeEl('div', 'adm-empty', 'Nenhuma ação administrativa registrada ainda.'));
          return;
        }
        state.auditLogs.forEach(function (entry) {
          var item = makeEl('div', 'adm-audit-item');
          var top = makeEl('div', 'adm-audit-top');
          top.appendChild(makeEl('strong', '', ADMIN_ACTION_LABELS[entry.action] || entry.action));
          top.appendChild(makeEl('span', 'adm-cell-sub', formatDateTime(entry.createdAt)));
          item.appendChild(top);
          var who = (entry.actorName || 'Sistema') + (entry.targetEmail ? (' -> ' + entry.targetEmail) : '');
          item.appendChild(makeEl('div', 'adm-cell-sub', who + (entry.ipMasked ? (' · ' + entry.ipMasked) : '')));
          el.auditList.appendChild(item);
        });
      }

      /* ---------- Data loaders ---------- */
      function loadOverview() {
        return apiFetch('/api/admin/overview').then(renderOverview);
      }

      function loadAccountsAndSubs() {
        return Promise.all([
          apiFetch('/api/admin/subscriptions'),
          apiFetch('/api/admin/accounts')
        ]).then(function (pair) {
          state.subscriptions = (pair[0] && pair[0].subscriptions) || [];
          state.accounts = (pair[1] && pair[1].accounts) || [];
          renderPendingAccounts();
          renderAccounts();
        });
      }

      function loadWaitlist() {
        return apiFetch('/api/admin/access-requests').then(function (data) {
          state.waitlist = data.requests || [];
          renderWaitlist();
        }).catch(function () {});
      }

      function loadCodes() {
        return apiFetch('/api/admin/access-codes').then(function (data) {
          state.codes = data.codes || [];
          renderCodes();
        }).catch(function () {});
      }

      function loadClinics() {
        return apiFetch('/api/admin/clinics').then(function (data) {
          state.clinics = data.clinics || [];
          renderClinics();
        }).catch(function () {});
      }

      function loadAudit() {
        var qs = '?limit=50&actorSource=' + encodeURIComponent(state.auditSource);
        if (state.auditSearch.trim()) qs += '&search=' + encodeURIComponent(state.auditSearch.trim());
        return apiFetch('/api/admin/audit-logs' + qs).then(function (data) {
          state.auditLogs = data.logs || [];
          state.subAuditLogs = data.subscriptionLogs || [];
          renderAudit();
        });
      }

      function loadAll() {
        el.refreshBtn.classList.add('is-loading');
        el.refreshBtn.disabled = true;
        return Promise.all([loadOverview(), loadAccountsAndSubs(), loadWaitlist(), loadCodes(), loadClinics(), loadAudit()])
          .catch(function (err) {
            showToast((err && err.message) || 'Erro ao atualizar dados administrativos.', true);
          })
          .finally(function () {
            el.refreshBtn.classList.remove('is-loading');
            el.refreshBtn.disabled = false;
          });
      }

      /* ---------- Event bindings ---------- */
      el.refreshBtn.addEventListener('click', loadAll);
      el.logoutBtn.addEventListener('click', function () {
        fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' })
          .finally(function () { window.location.href = '/login'; });
      });

      el.healthToggleBtn.addEventListener('click', function () {
        var willOpen = el.healthDetails.classList.contains('hidden');
        el.healthDetails.classList.toggle('hidden', !willOpen);
        el.healthToggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        el.healthToggleBtn.textContent = willOpen ? 'Ocultar infraestrutura' : 'Detalhes de infraestrutura';
      });

      el.kpiPendingCard.addEventListener('click', function () { switchTab('approvals'); });
      el.kpiWaitlistCard.addEventListener('click', function () { switchTab('approvals'); });
      el.kpiActiveCard.addEventListener('click', function () {
        state.acctFilter = 'active';
        syncFilterGroup('[data-acct-filter]', 'data-acct-filter', 'active');
        switchTab('accounts');
        renderAccounts();
      });
      el.kpiCodesCard.addEventListener('click', function () {
        state.codeFilter = 'ativo';
        syncFilterGroup('[data-code-filter]', 'data-code-filter', 'ativo');
        switchTab('invites');
        renderCodes();
      });
      el.kpiClinicsCard.addEventListener('click', function () { switchTab('clinics'); });

      function syncFilterGroup(selector, attr, val) {
        document.querySelectorAll(selector).forEach(function (b) {
          var isAct = b.getAttribute(attr) === val;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
      }

      el.search.addEventListener('input', function () {
        state.acctSearch = el.search.value || '';
        renderAccounts();
      });
      el.planFilter.addEventListener('change', function () {
        state.planFilter = el.planFilter.value || 'all';
        renderAccounts();
      });
      document.querySelectorAll('[data-acct-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.acctFilter = btn.getAttribute('data-acct-filter') || 'all';
          syncFilterGroup('[data-acct-filter]', 'data-acct-filter', state.acctFilter);
          renderAccounts();
        });
      });

      document.querySelectorAll('[data-code-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.codeFilter = btn.getAttribute('data-code-filter') || 'all';
          syncFilterGroup('[data-code-filter]', 'data-code-filter', state.codeFilter);
          renderCodes();
        });
      });

      var auditSearchTimer = null;
      el.auditSearch.addEventListener('input', function () {
        state.auditSearch = el.auditSearch.value || '';
        if (auditSearchTimer) clearTimeout(auditSearchTimer);
        auditSearchTimer = setTimeout(function () { loadAudit().catch(function () {}); }, 220);
      });
      document.querySelectorAll('[data-audit-source]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.auditSource = btn.getAttribute('data-audit-source') || 'all';
          syncFilterGroup('[data-audit-source]', 'data-audit-source', state.auditSource);
          loadAudit().catch(function () {});
        });
      });

      el.approvalToggle.addEventListener('click', function () {
        var nextVal = !state.requireManualApproval;
        openConfirmModal({
          title: nextVal ? 'Ativar aprovação manual?' : 'Desativar aprovação manual?',
          description: nextVal
            ? 'Novos cadastros via Google entrarão como pendentes até você aprovar.'
            : 'Novos cadastros entrarão automaticamente ativos.',
          confirmLabel: nextVal ? 'Ativar política' : 'Desativar política',
          onConfirm: function () {
            return apiFetch('/api/admin/settings', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ requireManualApproval: nextVal })
            }).then(function () {
              showToast('Política de acesso atualizada.');
              return loadAll();
            });
          }
        });
      });

      el.codeUnlinkBtn.addEventListener('click', function () {
        state.linkedWaitlist = null;
        el.codeWaitlistBanner.classList.add('hidden');
      });

      el.codeForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var expRaw = el.codeExp.value;
        var payload = {
          planTier: el.codePlan.value,
          boundEmail: el.codeEmail.value.trim() || null,
          maxUses: Number(el.codeMax.value || 1),
          expiresInDays: expRaw ? Number(expRaw) : null,
          label: el.codeLabel.value.trim() || null,
          waitlistRequestId: state.linkedWaitlist ? state.linkedWaitlist.id : null
        };
        var savedName = state.linkedWaitlist ? (state.linkedWaitlist.name || '') : '';
        el.codeCreateBtn.disabled = true;
        apiFetch('/api/admin/access-codes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (res) {
          state.lastGeneratedCode = res.plainCode || '';
          state.lastGeneratedUrl = res.redeemUrl || '';
          state.lastGeneratedPlan = payload.planTier || 'solo';
          state.lastGeneratedName = savedName;
          el.codePlain.textContent = state.lastGeneratedCode;
          el.codeReveal.classList.remove('hidden');
          el.codeEmail.value = '';
          el.codeLabel.value = '';
          state.linkedWaitlist = null;
          el.codeWaitlistBanner.classList.add('hidden');
          showToast(res.waitlistUpdated ? 'Convite gerado e pedido marcado como convidado.' : 'Código de convite gerado.');
          return loadAll();
        }).catch(function (err) {
          showToast((err && err.message) || 'Erro ao gerar código.', true);
        }).finally(function () {
          el.codeCreateBtn.disabled = false;
        });
      });

      el.codeCopyBtn.addEventListener('click', function () {
        copyText(state.lastGeneratedCode, 'Código copiado.');
      });
      el.codeCopyLinkBtn.addEventListener('click', function () {
        copyText(state.lastGeneratedUrl, 'Link /acesso copiado.');
      });
      el.codeCopyWaBtn.addEventListener('click', function () {
        var greeting = state.lastGeneratedName ? ('Olá, ' + state.lastGeneratedName.split(/\\s+/)[0] + '!') : 'Olá!';
        var planName = PLAN_LABELS[state.lastGeneratedPlan] || 'Autônomo';
        var msg = greeting + '\\n\\nSeu convite de acesso antecipado ao VernaPsi (plano ' + planName + ') está pronto.\\n\\nCódigo: ' + state.lastGeneratedCode + '\\nAtive em: ' + state.lastGeneratedUrl + '\\n\\nQualquer dúvida, estou à disposição.';
        copyText(msg, 'Mensagem para WhatsApp copiada.');
      });

      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
          if (!el.approveBackdrop.classList.contains('hidden')) closeApproveModal();
          else if (!el.confirmBackdrop.classList.contains('hidden')) closeConfirmModal();
          else if (!el.licBackdrop.classList.contains('hidden')) closeLicenseModal();
        }
      });

      moveTabIndicator(false);
      loadAll();
    })();
  </script>
</body>
</html>`;
}
