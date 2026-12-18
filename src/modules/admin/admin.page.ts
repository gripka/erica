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
    description: 'Monitoramento operacional e gestão de contas da plataforma VernaPsi.',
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

    ::view-transition-old(root),
    ::view-transition-new(root) {
      animation-duration: 200ms;
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }

    :root {
${VERNAPSI_APP_TOKENS}
      --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
      --ease-spring: cubic-bezier(0.22, 1, 0.36, 1);
      --ease-exit: cubic-bezier(0.4, 0, 1, 1);
      --hairline: rgba(19, 74, 49, 0.09);
      --ok-bg: #e7f1ec;
      --ok-border: #c4dcd0;
      --ok-text: #134a31;
      --warn-bg: #fffbeb;
      --warn-border: #fde68a;
      --warn-text: #92400e;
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
        radial-gradient(760px 340px at 50% 0%, rgba(19, 74, 49, 0.04), transparent 72%),
        var(--bg);
      color: var(--text);
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }

    .hidden {
      display: none !important;
    }

    @keyframes admEnter {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes admModalEnter {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.985);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes admToastEnter {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.97);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes admSpin {
      to {
        transform: rotate(360deg);
      }
    }

    .adm-topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(248, 247, 243, 0.92);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--hairline);
    }

    .adm-topbar-inner {
      max-width: 1180px;
      margin: 0 auto;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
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
      flex-shrink: 0;
    }

    .adm-brand-icon {
      display: block;
      width: 30px;
      height: 30px;
      border-radius: 8px;
      object-fit: contain;
    }

    .adm-brand-wordmark {
      font-size: 1.15rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      color: var(--primary);
      line-height: 1;
    }

    .adm-role-pill {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--primary-soft);
      border: 1px solid var(--primary-border);
      color: var(--primary);
      font-size: 0.76rem;
      font-weight: 650;
      letter-spacing: -0.01em;
    }

    .adm-topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .adm-actor-meta {
      font-size: 0.82rem;
      color: var(--muted);
      margin-right: 4px;
      max-width: 240px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .adm-shell {
      max-width: 1180px;
      margin: 0 auto;
      padding: 26px 24px 56px;
      display: flex;
      flex-direction: column;
      gap: 22px;
    }

    .adm-page-head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      animation: admEnter 260ms var(--ease-out-expo) both;
    }

    .adm-page-head h1 {
      margin: 0 0 4px;
      font-size: 1.48rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.2;
    }

    .adm-page-head p {
      margin: 0;
      color: var(--muted);
      font-size: 0.9rem;
    }

    .adm-privacy-note {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      color: var(--muted);
      font-size: 0.78rem;
      font-weight: 600;
    }

    .adm-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      min-height: 38px;
      padding: 0 14px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.85rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      transition:
        background-color 150ms var(--ease-out-expo),
        border-color 150ms var(--ease-out-expo),
        color 150ms var(--ease-out-expo),
        transform 110ms var(--ease-out-expo);
    }

    .adm-btn:active:not(:disabled) {
      transform: scale(0.98);
    }

    .adm-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .adm-btn-primary {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }

    .adm-btn-danger {
      background: var(--danger-bg);
      border-color: var(--danger-border);
      color: var(--danger-text);
    }

    .adm-btn-sm {
      min-height: 32px;
      padding: 0 11px;
      font-size: 0.8rem;
      border-radius: 8px;
    }

    .adm-kpi-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 12px;
      animation: admEnter 280ms var(--ease-out-expo) 40ms both;
    }

    .adm-kpi {
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 14px;
      padding: 15px 16px;
      box-shadow: 0 1px 2px rgba(18, 35, 27, 0.03);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .adm-kpi.is-highlight {
      border-color: var(--warn-border);
      background: #fffdf5;
    }

    .adm-kpi-label {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--muted);
      line-height: 1.3;
    }

    .adm-kpi-value {
      font-size: 1.62rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1.1;
      color: var(--text);
      font-variant-numeric: tabular-nums;
    }

    .adm-kpi.is-highlight .adm-kpi-value {
      color: var(--warn-text);
    }

    .adm-two-col {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: 16px;
      animation: admEnter 300ms var(--ease-out-expo) 80ms both;
    }

    .adm-card {
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 16px;
      padding: 20px 22px;
      box-shadow:
        0 10px 28px -18px rgba(18, 35, 27, 0.08),
        0 1px 2px rgba(18, 35, 27, 0.03);
    }

    .adm-section-head {
      display: flex;
      align-items: center;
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
    }

    .adm-section-sub {
      margin: 3px 0 0;
      font-size: 0.84rem;
      color: var(--muted);
    }

    .adm-health-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .adm-health-item {
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px solid var(--hairline);
      background: var(--surface-muted);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .adm-health-label {
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--muted);
    }

    .adm-health-val {
      font-size: 0.9rem;
      font-weight: 650;
      color: var(--text);
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .adm-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      flex-shrink: 0;
      background: var(--primary);
    }

    .adm-dot.is-warn {
      background: #d97706;
    }

    .adm-dot.is-danger {
      background: #b91c1c;
    }

    .adm-setting-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding: 16px;
      border-radius: 12px;
      border: 1px solid var(--hairline);
      background: var(--surface-muted);
    }

    .adm-setting-title {
      margin: 0 0 4px;
      font-size: 0.92rem;
      font-weight: 650;
      color: var(--text);
    }

    .adm-setting-desc {
      margin: 0;
      font-size: 0.82rem;
      color: var(--muted);
      line-height: 1.55;
    }

    .adm-setting-meta {
      margin-top: 10px;
      font-size: 0.78rem;
      color: var(--muted);
    }

    .adm-switch {
      appearance: none;
      position: relative;
      width: 48px;
      height: 28px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: #dde0d8;
      cursor: pointer;
      flex-shrink: 0;
      padding: 0;
      transition:
        background-color 180ms var(--ease-out-expo),
        border-color 180ms var(--ease-out-expo);
    }

    .adm-switch-thumb {
      position: absolute;
      top: 3px;
      left: 3px;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(18, 35, 27, 0.22);
      transition: transform 220ms var(--ease-spring);
    }

    .adm-switch[aria-checked="true"] {
      background: var(--primary);
      border-color: var(--primary);
    }

    .adm-switch[aria-checked="true"] .adm-switch-thumb {
      transform: translateX(20px);
    }

    .adm-switch:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .adm-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }

    .adm-search-wrap {
      flex: 1 1 260px;
      max-width: 380px;
    }

    .adm-search {
      width: 100%;
      min-height: 40px;
      padding: 8px 13px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.88rem;
      caret-color: var(--primary);
      transition: border-color 150ms var(--ease-out-expo), box-shadow 150ms var(--ease-out-expo);
    }

    .adm-search:focus {
      border-color: var(--primary);
      box-shadow: var(--ring-focus);
    }

    .adm-filter-tabs {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      border-radius: 11px;
      background: var(--surface-muted);
      border: 1px solid var(--hairline);
      flex-wrap: wrap;
    }

    .adm-filter-btn {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted);
      padding: 6px 12px;
      min-height: 32px;
      border-radius: 8px;
      font: inherit;
      font-size: 0.81rem;
      font-weight: 600;
      cursor: pointer;
      transition:
        background-color 150ms var(--ease-out-expo),
        color 150ms var(--ease-out-expo),
        box-shadow 150ms var(--ease-out-expo);
    }

    .adm-filter-btn.active {
      background: var(--surface);
      color: var(--primary);
      border-color: var(--hairline);
      box-shadow: 0 1px 3px rgba(18, 35, 27, 0.06);
    }

    .adm-table-wrap {
      width: 100%;
      overflow-x: auto;
    }

    .adm-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.85rem;
    }

    .adm-table th {
      text-align: left;
      font-size: 0.75rem;
      font-weight: 650;
      color: var(--muted);
      padding: 10px 12px;
      border-bottom: 1px solid var(--hairline);
      white-space: nowrap;
    }

    .adm-table td {
      padding: 13px 12px;
      border-bottom: 1px solid var(--hairline);
      vertical-align: middle;
    }

    .adm-table tbody tr:last-child td {
      border-bottom: 0;
    }

    .adm-prof-name {
      font-weight: 650;
      color: var(--text);
      display: block;
    }

    .adm-prof-sub {
      font-size: 0.78rem;
      color: var(--muted);
      display: block;
      overflow-wrap: anywhere;
    }

    .adm-badge {
      display: inline-flex;
      align-items: center;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 650;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .adm-badge-active {
      background: var(--ok-bg);
      border-color: var(--ok-border);
      color: var(--ok-text);
    }

    .adm-badge-pending {
      background: var(--warn-bg);
      border-color: var(--warn-border);
      color: var(--warn-text);
    }

    .adm-badge-suspended {
      background: var(--danger-bg);
      border-color: var(--danger-border);
      color: var(--danger-text);
    }

    .adm-badge-neutral {
      background: var(--surface-muted);
      border-color: var(--border);
      color: var(--muted);
    }

    .adm-actions-cell {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      flex-wrap: wrap;
    }

    .adm-self-tag {
      font-size: 0.76rem;
      color: var(--muted);
      font-weight: 600;
    }

    .adm-mobile-cards {
      display: none;
      flex-direction: column;
      gap: 10px;
    }

    .adm-acct-card {
      padding: 14px;
      border-radius: 13px;
      border: 1px solid var(--hairline);
      background: #fcfcf9;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .adm-acct-card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .adm-acct-card-meta {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 12px;
      font-size: 0.8rem;
      color: var(--muted);
      padding-top: 8px;
      border-top: 1px solid var(--hairline);
    }

    .adm-acct-card-meta strong {
      display: block;
      color: var(--text);
      font-weight: 600;
    }

    .adm-empty {
      text-align: center;
      padding: 28px 16px;
      color: var(--muted);
      font-size: 0.88rem;
      border: 1px dashed var(--border-strong);
      border-radius: 12px;
      background: var(--surface-muted);
    }

    .adm-audit-list {
      display: flex;
      flex-direction: column;
    }

    .adm-audit-row {
      display: grid;
      grid-template-columns: 148px 180px minmax(0, 1fr) 150px;
      gap: 12px;
      align-items: baseline;
      padding: 11px 4px;
      border-bottom: 1px solid var(--hairline);
      font-size: 0.83rem;
    }

    .adm-audit-row:last-child {
      border-bottom: 0;
    }

    .adm-audit-time {
      color: var(--muted);
      font-size: 0.78rem;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .adm-audit-action {
      font-weight: 650;
      color: var(--text);
    }

    .adm-audit-detail {
      color: var(--muted);
      overflow-wrap: anywhere;
    }

    .adm-audit-meta {
      color: var(--muted);
      font-size: 0.76rem;
      text-align: right;
      overflow-wrap: anywhere;
    }

    .adm-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(18, 35, 27, 0.36);
      backdrop-filter: blur(3px);
      -webkit-backdrop-filter: blur(3px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .adm-modal {
      width: 100%;
      max-width: 440px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 18px;
      padding: 24px;
      box-shadow:
        0 24px 48px -18px rgba(18, 35, 27, 0.24),
        0 2px 6px rgba(18, 35, 27, 0.08);
      animation: admModalEnter 220ms var(--ease-out-expo) both;
    }

    .adm-modal h2 {
      margin: 0 0 8px;
      font-size: 1.14rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }

    .adm-modal p {
      margin: 0 0 20px;
      font-size: 0.9rem;
      color: var(--muted);
      line-height: 1.6;
    }

    .adm-modal-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
    }

    .adm-toast {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 70;
      max-width: 380px;
      padding: 12px 16px;
      border-radius: 12px;
      border: 1px solid var(--primary-border);
      background: var(--surface);
      color: var(--text);
      font-size: 0.86rem;
      font-weight: 600;
      box-shadow:
        0 16px 36px -12px rgba(18, 35, 27, 0.2),
        0 2px 6px rgba(18, 35, 27, 0.06);
      animation: admToastEnter 220ms var(--ease-out-expo) both;
    }

    .adm-toast.is-error {
      border-color: var(--danger-border);
      background: var(--danger-bg);
      color: var(--danger-text);
    }

    .adm-spinner {
      width: 14px;
      height: 14px;
      border-radius: 999px;
      border: 2px solid rgba(19, 74, 49, 0.2);
      border-top-color: var(--primary);
      animation: admSpin 640ms linear infinite;
      display: inline-block;
    }

    :focus:not(:focus-visible) {
      outline: none !important;
    }

    :focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      .adm-btn:hover:not(:disabled) {
        background: var(--surface-hover);
        border-color: var(--primary-border);
      }
      .adm-btn-primary:hover:not(:disabled) {
        background: var(--primary-hover);
        border-color: var(--primary-hover);
      }
      .adm-btn-danger:hover:not(:disabled) {
        background: #fee2e2;
        border-color: #ef9a9a;
      }
      .adm-filter-btn:hover:not(.active) {
        color: var(--text);
      }
      .adm-table tbody tr:hover {
        background: #fafaf6;
      }
    }

    @media (max-width: 1024px) {
      .adm-kpi-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      .adm-two-col {
        grid-template-columns: 1fr;
      }
      .adm-audit-row {
        grid-template-columns: 140px 1fr;
        gap: 4px 12px;
      }
      .adm-audit-meta {
        text-align: left;
      }
    }

    @media (max-width: 860px) {
      .adm-table-wrap {
        display: none;
      }
      .adm-mobile-cards {
        display: flex;
      }
    }

    @media (max-width: 640px) {
      .adm-topbar-inner {
        padding: 10px 14px;
      }
      .adm-actor-meta {
        display: none;
      }
      .adm-shell {
        padding: 18px 14px 40px;
        gap: 16px;
      }
      .adm-card {
        padding: 16px;
      }
      .adm-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .adm-health-grid {
        grid-template-columns: 1fr;
      }
      .adm-search {
        font-size: 16px;
        min-height: 44px;
      }
      .adm-btn,
      .adm-filter-btn {
        min-height: 42px;
      }
      .adm-audit-row {
        grid-template-columns: 1fr;
        gap: 2px;
      }
      .adm-toast {
        left: 14px;
        right: 14px;
        bottom: 14px;
        max-width: none;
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
      .adm-btn:active {
        transform: none !important;
      }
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
      </div>
      <div class="adm-topbar-actions">
        <span class="adm-actor-meta" title="${safeAdminEmail}">${safeAdminName}</span>
        <button id="adm-refresh-btn" class="adm-btn adm-btn-sm" type="button">Atualizar</button>
        <a class="adm-btn adm-btn-sm" href="/painel">Voltar ao painel</a>
        <button id="adm-logout-btn" class="adm-btn adm-btn-sm" type="button">Sair</button>
      </div>
    </div>
  </header>

  <main class="adm-shell">
    <section class="adm-page-head">
      <div>
        <h1>Monitoramento operacional</h1>
        <p>Gestão de contas profissionais, controle de acesso e saúde da infraestrutura.</p>
      </div>
      <span class="adm-privacy-note">Apenas metadados e contagens agregadas (zero dados clínicos)</span>
    </section>

    <section class="adm-kpi-grid" aria-label="Indicadores da plataforma">
      <article class="adm-kpi">
        <span class="adm-kpi-label">Total de contas</span>
        <strong id="kpi-total" class="adm-kpi-value">—</strong>
      </article>
      <article class="adm-kpi">
        <span class="adm-kpi-label">Contas ativas</span>
        <strong id="kpi-active" class="adm-kpi-value">—</strong>
      </article>
      <article id="kpi-pending-card" class="adm-kpi">
        <span class="adm-kpi-label">Pendentes</span>
        <strong id="kpi-pending" class="adm-kpi-value">—</strong>
      </article>
      <article class="adm-kpi">
        <span class="adm-kpi-label">Suspensas</span>
        <strong id="kpi-suspended" class="adm-kpi-value">—</strong>
      </article>
      <article class="adm-kpi">
        <span class="adm-kpi-label">Consultas no mês</span>
        <strong id="kpi-monthly" class="adm-kpi-value">—</strong>
      </article>
      <article class="adm-kpi">
        <span class="adm-kpi-label">Google conectado</span>
        <strong id="kpi-gcal" class="adm-kpi-value">—</strong>
      </article>
    </section>

    <div class="adm-two-col">
      <section class="adm-card" aria-labelledby="health-title">
        <div class="adm-section-head">
          <div>
            <h2 id="health-title" class="adm-section-title">Saúde do sistema</h2>
            <p class="adm-section-sub">Leitura em tempo real do banco, processo e integrações.</p>
          </div>
        </div>
        <div class="adm-health-grid">
          <div class="adm-health-item">
            <span class="adm-health-label">PostgreSQL</span>
            <span id="health-db" class="adm-health-val">Carregando...</span>
          </div>
          <div class="adm-health-item">
            <span class="adm-health-label">Uptime do processo</span>
            <span id="health-uptime" class="adm-health-val">—</span>
          </div>
          <div class="adm-health-item">
            <span class="adm-health-label">Memória do container</span>
            <span id="health-memory" class="adm-health-val">—</span>
          </div>
          <div class="adm-health-item">
            <span class="adm-health-label">Ambiente e versão</span>
            <span id="health-env" class="adm-health-val">—</span>
          </div>
          <div class="adm-health-item" style="grid-column: 1 / -1;">
            <span class="adm-health-label">E-mail transacional</span>
            <span id="health-email" class="adm-health-val">—</span>
          </div>
        </div>
      </section>

      <section class="adm-card" aria-labelledby="access-title">
        <div class="adm-section-head">
          <div>
            <h2 id="access-title" class="adm-section-title">Controle de acesso</h2>
            <p class="adm-section-sub">Política global para novos cadastros profissionais.</p>
          </div>
        </div>
        <div class="adm-setting-row">
          <div>
            <p class="adm-setting-title">Exigir aprovação manual para novas contas</p>
            <p class="adm-setting-desc">Quando ativado, novos cadastros via Google entram como pendentes e ficam bloqueados do painel e do link público até aprovação. Contas já ativas não são afetadas.</p>
          </div>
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
        </div>
        <div id="adm-setting-meta" class="adm-setting-meta">Carregando estado atual...</div>
      </section>
    </div>

    <section class="adm-card" aria-labelledby="accounts-title">
      <div class="adm-section-head">
        <div>
          <h2 id="accounts-title" class="adm-section-title">Contas profissionais</h2>
          <p class="adm-section-sub">Acompanhe cadastros, conexão com o Google e status de acesso.</p>
        </div>
      </div>

      <div class="adm-toolbar">
        <div class="adm-search-wrap">
          <input
            id="adm-search"
            class="adm-search"
            type="search"
            maxlength="100"
            lang="pt-BR"
            placeholder="Buscar por nome, e-mail ou CRP..."
            aria-label="Buscar contas profissionais"
          />
        </div>
        <div id="adm-filter-tabs" class="adm-filter-tabs" role="tablist" aria-label="Filtrar contas por status">
          <button class="adm-filter-btn active" type="button" data-status="all" role="tab" aria-selected="true">Todas</button>
          <button class="adm-filter-btn" type="button" data-status="pending_approval" role="tab" aria-selected="false">Pendentes</button>
          <button class="adm-filter-btn" type="button" data-status="active" role="tab" aria-selected="false">Ativas</button>
          <button class="adm-filter-btn" type="button" data-status="suspended" role="tab" aria-selected="false">Suspensas</button>
        </div>
      </div>

      <div class="adm-table-wrap">
        <table class="adm-table">
          <thead>
            <tr>
              <th>Profissional</th>
              <th>Papel</th>
              <th>Status</th>
              <th>Cadastro</th>
              <th>Último acesso</th>
              <th>Google Calendar</th>
              <th>Volume agregado</th>
              <th style="text-align:right;">Ações</th>
            </tr>
          </thead>
          <tbody id="adm-accounts-tbody">
            <tr><td colspan="8" style="text-align:center;color:var(--muted);padding:24px;">Carregando contas...</td></tr>
          </tbody>
        </table>
      </div>
      <div id="adm-accounts-mobile" class="adm-mobile-cards"></div>
    </section>

    <section class="adm-card" aria-labelledby="audit-title">
      <div class="adm-section-head">
        <div>
          <h2 id="audit-title" class="adm-section-title">Auditoria administrativa</h2>
          <p class="adm-section-sub">Registro recente de aprovações, suspensões e alterações de política.</p>
        </div>
      </div>
      <div id="adm-audit-list" class="adm-audit-list">
        <div class="adm-empty">Carregando histórico de auditoria...</div>
      </div>
    </section>
  </main>

  <div id="adm-confirm-backdrop" class="adm-modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="adm-confirm-title">
    <div class="adm-modal">
      <h2 id="adm-confirm-title">Confirmar ação</h2>
      <p id="adm-confirm-desc"></p>
      <div class="adm-modal-actions">
        <button id="adm-confirm-cancel" class="adm-btn" type="button">Cancelar</button>
        <button id="adm-confirm-ok" class="adm-btn adm-btn-primary" type="button">Confirmar</button>
      </div>
    </div>
  </div>

  <div id="adm-toast" class="adm-toast hidden" role="status" aria-live="polite"></div>

  <script>
    (function () {
      var state = {
        statusFilter: 'all',
        search: '',
        requireManualApproval: false,
        pendingConfirm: null,
        toastTimer: null,
        searchTimer: null
      };

      var el = {
        refreshBtn: document.getElementById('adm-refresh-btn'),
        logoutBtn: document.getElementById('adm-logout-btn'),
        kpiTotal: document.getElementById('kpi-total'),
        kpiActive: document.getElementById('kpi-active'),
        kpiPending: document.getElementById('kpi-pending'),
        kpiPendingCard: document.getElementById('kpi-pending-card'),
        kpiSuspended: document.getElementById('kpi-suspended'),
        kpiMonthly: document.getElementById('kpi-monthly'),
        kpiGcal: document.getElementById('kpi-gcal'),
        healthDb: document.getElementById('health-db'),
        healthUptime: document.getElementById('health-uptime'),
        healthMemory: document.getElementById('health-memory'),
        healthEnv: document.getElementById('health-env'),
        healthEmail: document.getElementById('health-email'),
        approvalToggle: document.getElementById('adm-manual-approval-toggle'),
        settingMeta: document.getElementById('adm-setting-meta'),
        searchInput: document.getElementById('adm-search'),
        filterTabs: document.getElementById('adm-filter-tabs'),
        tbody: document.getElementById('adm-accounts-tbody'),
        mobileCards: document.getElementById('adm-accounts-mobile'),
        auditList: document.getElementById('adm-audit-list'),
        confirmBackdrop: document.getElementById('adm-confirm-backdrop'),
        confirmTitle: document.getElementById('adm-confirm-title'),
        confirmDesc: document.getElementById('adm-confirm-desc'),
        confirmCancel: document.getElementById('adm-confirm-cancel'),
        confirmOk: document.getElementById('adm-confirm-ok'),
        toast: document.getElementById('adm-toast')
      };

      function showToast(msg, isError) {
        if (!el.toast) return;
        if (state.toastTimer) clearTimeout(state.toastTimer);
        el.toast.textContent = msg;
        el.toast.className = isError ? 'adm-toast is-error' : 'adm-toast';
        state.toastTimer = setTimeout(function () {
          el.toast.classList.add('hidden');
        }, 3600);
      }

      function formatDate(iso) {
        if (!iso) return '—';
        try {
          var d = new Date(iso);
          return d.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
          });
        } catch (e) {
          return '—';
        }
      }

      function formatDateTime(iso) {
        if (!iso) return 'Nunca acessou';
        try {
          var d = new Date(iso);
          return d.toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
        } catch (e) {
          return '—';
        }
      }

      function formatUptime(totalSeconds) {
        var secs = Math.max(0, Number(totalSeconds || 0));
        var days = Math.floor(secs / 86400);
        var hours = Math.floor((secs % 86400) / 3600);
        var mins = Math.floor((secs % 3600) / 60);
        if (days > 0) return days + 'd ' + hours + 'h ' + mins + 'm';
        if (hours > 0) return hours + 'h ' + mins + 'm';
        return mins + 'm ' + (secs % 60) + 's';
      }

      function statusBadgeInfo(status) {
        if (status === 'pending_approval') {
          return { label: 'Pendente', cls: 'adm-badge adm-badge-pending' };
        }
        if (status === 'suspended') {
          return { label: 'Suspensa', cls: 'adm-badge adm-badge-suspended' };
        }
        return { label: 'Ativa', cls: 'adm-badge adm-badge-active' };
      }

      function auditActionLabel(action) {
        var map = {
          grant_admin: 'Concedeu permissão admin',
          revoke_admin: 'Revogou permissão admin',
          approve_account: 'Aprovou conta',
          suspend_account: 'Suspendeu conta',
          reactivate_account: 'Reativou conta',
          toggle_manual_approval: 'Alterou aprovação manual'
        };
        return map[action] || action;
      }

      function apiFetch(url, options) {
        var opts = Object.assign({ credentials: 'same-origin' }, options || {});
        return fetch(url, opts).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) {
              var err = new Error((data && data.error) || 'Não foi possível concluir a operação.');
              err.status = res.status;
              throw err;
            }
            return data;
          });
        });
      }

      function openConfirmModal(opts) {
        state.pendingConfirm = opts.onConfirm;
        el.confirmTitle.textContent = opts.title;
        el.confirmDesc.textContent = opts.description;
        el.confirmOk.textContent = opts.confirmLabel || 'Confirmar';
        el.confirmOk.className = opts.danger ? 'adm-btn adm-btn-danger' : 'adm-btn adm-btn-primary';
        el.confirmOk.disabled = false;
        el.confirmBackdrop.classList.remove('hidden');
        el.confirmCancel.focus();
      }

      function closeConfirmModal() {
        state.pendingConfirm = null;
        el.confirmBackdrop.classList.add('hidden');
      }

      function setHealthNode(node, text, dotState) {
        node.textContent = '';
        if (dotState) {
          var dot = document.createElement('span');
          dot.className = dotState === 'ok' ? 'adm-dot' : (dotState === 'warn' ? 'adm-dot is-warn' : 'adm-dot is-danger');
          dot.setAttribute('aria-hidden', 'true');
          node.appendChild(dot);
        }
        node.appendChild(document.createTextNode(text));
      }

      function loadOverview() {
        return apiFetch('/api/admin/overview').then(function (data) {
          var k = data.kpis || {};
          el.kpiTotal.textContent = String(k.totalAccounts ?? 0);
          el.kpiActive.textContent = String(k.activeAccounts ?? 0);
          el.kpiPending.textContent = String(k.pendingApprovalAccounts ?? 0);
          el.kpiSuspended.textContent = String(k.suspendedAccounts ?? 0);
          el.kpiMonthly.textContent = String(k.monthlyAppointmentsCount ?? 0);
          el.kpiGcal.textContent = String(k.googleConnectedAccounts ?? 0);
          if (el.kpiPendingCard) {
            el.kpiPendingCard.classList.toggle('is-highlight', Number(k.pendingApprovalAccounts || 0) > 0);
          }

          var h = data.systemHealth || {};
          var dbOk = h.database && h.database.status === 'connected';
          setHealthNode(
            el.healthDb,
            (dbOk ? 'Conectado' : 'Degradado') + ' · ' + (h.database ? h.database.latencyMs : 0) + ' ms',
            dbOk ? 'ok' : 'danger'
          );
          el.healthUptime.textContent = formatUptime(h.uptimeSeconds);
          if (h.memory) {
            el.healthMemory.textContent =
              'RSS ' + h.memory.rssMb + ' MB · Heap ' + h.memory.heapUsedMb + ' / ' + h.memory.heapTotalMb + ' MB';
          }
          el.healthEnv.textContent = (h.environment || '—') + ' · v' + (h.appVersion || '0.1.0') + ' · ' + (h.nodeVersion || '');
          var emailConfigured = h.email && h.email.configured;
          setHealthNode(
            el.healthEmail,
            'Provedor: ' + (h.email ? h.email.provider : 'disabled') + (emailConfigured ? ' (configurado)' : ' (inativo)'),
            emailConfigured ? 'ok' : 'warn'
          );

          var settings = data.settings || {};
          state.requireManualApproval = Boolean(settings.requireManualApproval);
          el.approvalToggle.setAttribute('aria-checked', state.requireManualApproval ? 'true' : 'false');
          el.settingMeta.textContent = state.requireManualApproval
            ? 'Ativo: novas contas entram como pendentes de aprovação.'
            : 'Desligado (padrão): novas contas são liberadas automaticamente.';
        });
      }

      function createAccountActionButtons(acct) {
        var wrap = document.createElement('div');
        wrap.className = 'adm-actions-cell';

        if (acct.isSelf) {
          var selfTag = document.createElement('span');
          selfTag.className = 'adm-self-tag';
          selfTag.textContent = 'Sua conta';
          wrap.appendChild(selfTag);
          return wrap;
        }

        if (acct.accountStatus === 'pending_approval') {
          var approveBtn = document.createElement('button');
          approveBtn.type = 'button';
          approveBtn.className = 'adm-btn adm-btn-primary adm-btn-sm';
          approveBtn.textContent = 'Aprovar';
          approveBtn.addEventListener('click', function () {
            confirmAccountAction(acct, 'approve');
          });
          wrap.appendChild(approveBtn);
        }

        if (acct.accountStatus !== 'suspended') {
          var suspendBtn = document.createElement('button');
          suspendBtn.type = 'button';
          suspendBtn.className = 'adm-btn adm-btn-danger adm-btn-sm';
          suspendBtn.textContent = 'Suspender';
          suspendBtn.addEventListener('click', function () {
            confirmAccountAction(acct, 'suspend');
          });
          wrap.appendChild(suspendBtn);
        }

        if (acct.accountStatus === 'suspended') {
          var reactivateBtn = document.createElement('button');
          reactivateBtn.type = 'button';
          reactivateBtn.className = 'adm-btn adm-btn-primary adm-btn-sm';
          reactivateBtn.textContent = 'Reativar';
          reactivateBtn.addEventListener('click', function () {
            confirmAccountAction(acct, 'reactivate');
          });
          wrap.appendChild(reactivateBtn);
        }

        return wrap;
      }

      function confirmAccountAction(acct, action) {
        var label = acct.name + (acct.email ? ' (' + acct.email + ')' : '');
        var config = {
          approve: {
            title: 'Aprovar conta profissional',
            description: 'Deseja aprovar ' + label + '? O profissional terá acesso imediato ao painel e ao link público de agendamento.',
            confirmLabel: 'Aprovar conta',
            danger: false,
            successToast: 'Conta aprovada com sucesso.'
          },
          suspend: {
            title: 'Suspender conta profissional',
            description: 'Deseja suspender ' + label + '? As sessões ativas serão encerradas e o acesso ao painel e ao agendamento público será bloqueado.',
            confirmLabel: 'Suspender conta',
            danger: true,
            successToast: 'Conta suspensa com sucesso.'
          },
          reactivate: {
            title: 'Reativar conta profissional',
            description: 'Deseja reativar ' + label + '? O profissional poderá voltar a acessar o painel e receber agendamentos.',
            confirmLabel: 'Reativar conta',
            danger: false,
            successToast: 'Conta reativada com sucesso.'
          }
        }[action];

        openConfirmModal({
          title: config.title,
          description: config.description,
          confirmLabel: config.confirmLabel,
          danger: config.danger,
          onConfirm: function () {
            return apiFetch('/api/admin/accounts/' + encodeURIComponent(acct.id) + '/status', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: action })
            }).then(function () {
              showToast(config.successToast, false);
              return loadAll();
            });
          }
        });
      }

      function renderAccounts(accounts) {
        el.tbody.textContent = '';
        el.mobileCards.textContent = '';

        if (!accounts || accounts.length === 0) {
          var trEmpty = document.createElement('tr');
          var tdEmpty = document.createElement('td');
          tdEmpty.colSpan = 8;
          tdEmpty.style.textAlign = 'center';
          tdEmpty.style.color = 'var(--muted)';
          tdEmpty.style.padding = '24px';
          tdEmpty.textContent = 'Nenhuma conta encontrada para este filtro.';
          trEmpty.appendChild(tdEmpty);
          el.tbody.appendChild(trEmpty);

          var mEmpty = document.createElement('div');
          mEmpty.className = 'adm-empty';
          mEmpty.textContent = 'Nenhuma conta encontrada para este filtro.';
          el.mobileCards.appendChild(mEmpty);
          return;
        }

        accounts.forEach(function (acct) {
          var statusInfo = statusBadgeInfo(acct.accountStatus);
          var roleText = acct.role === 'admin' ? 'Admin' : 'Profissional';
          var gcalText = acct.googleCalendarConnected ? 'Conectado' : 'Não conectado';
          var volumeText = acct.patientsCount + ' pac. · ' + acct.appointmentsCount + ' sessões';

          // Desktop row
          var tr = document.createElement('tr');

          var tdProf = document.createElement('td');
          var nameSpan = document.createElement('span');
          nameSpan.className = 'adm-prof-name';
          nameSpan.textContent = acct.name;
          tdProf.appendChild(nameSpan);
          var subSpan = document.createElement('span');
          subSpan.className = 'adm-prof-sub';
          subSpan.textContent = (acct.email || 'Sem e-mail') + (acct.crp ? ' · CRP ' + acct.crp : '');
          tdProf.appendChild(subSpan);
          tr.appendChild(tdProf);

          var tdRole = document.createElement('td');
          var roleBadge = document.createElement('span');
          roleBadge.className = acct.role === 'admin' ? 'adm-badge adm-badge-active' : 'adm-badge adm-badge-neutral';
          roleBadge.textContent = roleText;
          tdRole.appendChild(roleBadge);
          tr.appendChild(tdRole);

          var tdStatus = document.createElement('td');
          var stBadge = document.createElement('span');
          stBadge.className = statusInfo.cls;
          stBadge.textContent = statusInfo.label;
          tdStatus.appendChild(stBadge);
          tr.appendChild(tdStatus);

          var tdCreated = document.createElement('td');
          tdCreated.textContent = formatDate(acct.createdAt);
          tr.appendChild(tdCreated);

          var tdLast = document.createElement('td');
          tdLast.textContent = formatDateTime(acct.lastAccessAt);
          tr.appendChild(tdLast);

          var tdGcal = document.createElement('td');
          var gBadge = document.createElement('span');
          gBadge.className = acct.googleCalendarConnected ? 'adm-badge adm-badge-active' : 'adm-badge adm-badge-neutral';
          gBadge.textContent = gcalText;
          tdGcal.appendChild(gBadge);
          tr.appendChild(tdGcal);

          var tdVol = document.createElement('td');
          tdVol.textContent = volumeText;
          tr.appendChild(tdVol);

          var tdAct = document.createElement('td');
          tdAct.appendChild(createAccountActionButtons(acct));
          tr.appendChild(tdAct);

          el.tbody.appendChild(tr);

          // Mobile card
          var card = document.createElement('article');
          card.className = 'adm-acct-card';

          var cardTop = document.createElement('div');
          cardTop.className = 'adm-acct-card-top';
          var cardLeft = document.createElement('div');
          var cName = document.createElement('span');
          cName.className = 'adm-prof-name';
          cName.textContent = acct.name;
          var cSub = document.createElement('span');
          cSub.className = 'adm-prof-sub';
          cSub.textContent = (acct.email || 'Sem e-mail') + (acct.crp ? ' · CRP ' + acct.crp : '');
          cardLeft.appendChild(cName);
          cardLeft.appendChild(cSub);

          var cBadge = document.createElement('span');
          cBadge.className = statusInfo.cls;
          cBadge.textContent = statusInfo.label;

          cardTop.appendChild(cardLeft);
          cardTop.appendChild(cBadge);
          card.appendChild(cardTop);

          var cardMeta = document.createElement('div');
          cardMeta.className = 'adm-acct-card-meta';
          var metaItems = [
            ['Papel', roleText],
            ['Google Calendar', gcalText],
            ['Cadastro', formatDate(acct.createdAt)],
            ['Último acesso', formatDateTime(acct.lastAccessAt)],
            ['Volume agregado', volumeText]
          ];
          metaItems.forEach(function (pair) {
            var box = document.createElement('div');
            box.appendChild(document.createTextNode(pair[0]));
            var strong = document.createElement('strong');
            strong.textContent = pair[1];
            box.appendChild(strong);
            cardMeta.appendChild(box);
          });
          card.appendChild(cardMeta);
          card.appendChild(createAccountActionButtons(acct));
          el.mobileCards.appendChild(card);
        });
      }

      function loadAccounts() {
        var qs = new URLSearchParams();
        qs.set('status', state.statusFilter);
        if (state.search.trim()) qs.set('search', state.search.trim());
        return apiFetch('/api/admin/accounts?' + qs.toString()).then(function (data) {
          renderAccounts(data.accounts || []);
        });
      }

      function loadAuditLogs() {
        return apiFetch('/api/admin/audit-logs?limit=40').then(function (data) {
          var logs = data.logs || [];
          el.auditList.textContent = '';
          if (logs.length === 0) {
            var empty = document.createElement('div');
            empty.className = 'adm-empty';
            empty.textContent = 'Nenhuma ação administrativa registrada até o momento.';
            el.auditList.appendChild(empty);
            return;
          }
          logs.forEach(function (log) {
            var row = document.createElement('div');
            row.className = 'adm-audit-row';

            var timeEl = document.createElement('span');
            timeEl.className = 'adm-audit-time';
            timeEl.textContent = formatDateTime(log.createdAt);

            var actEl = document.createElement('span');
            actEl.className = 'adm-audit-action';
            actEl.textContent = auditActionLabel(log.action);

            var detailEl = document.createElement('span');
            detailEl.className = 'adm-audit-detail';
            var actorLabel = log.actorName || log.actorEmail || 'CLI operacional';
            var targetLabel = '';
            if (log.targetName || log.targetEmail) {
              targetLabel = ' · Alvo: ' + (log.targetName ? log.targetName + (log.targetEmail ? ' (' + log.targetEmail + ')' : '') : log.targetEmail);
            } else if (log.action === 'toggle_manual_approval' && log.metadata) {
              targetLabel = ' · Novo valor: ' + (log.metadata.requireManualApproval ? 'Ativado' : 'Desligado');
            }
            detailEl.textContent = 'Por: ' + actorLabel + targetLabel;

            var metaEl = document.createElement('span');
            metaEl.className = 'adm-audit-meta';
            metaEl.textContent = [log.ipMasked, log.userAgentSummary].filter(Boolean).join(' · ') || '—';

            row.appendChild(timeEl);
            row.appendChild(actEl);
            row.appendChild(detailEl);
            row.appendChild(metaEl);
            el.auditList.appendChild(row);
          });
        });
      }

      function loadAll() {
        return Promise.all([loadOverview(), loadAccounts(), loadAuditLogs()]).catch(function (err) {
          showToast(err && err.message ? err.message : 'Erro ao atualizar os dados administrativos.', true);
        });
      }

      el.approvalToggle.addEventListener('click', function () {
        var nextVal = !state.requireManualApproval;
        openConfirmModal({
          title: nextVal
            ? 'Ativar aprovação manual para novas contas?'
            : 'Desativar aprovação manual para novas contas?',
          description: nextVal
            ? 'A partir de agora, qualquer novo cadastro feito pelo Google entrará como pendente de aprovação e ficará bloqueado até liberação manual neste painel.'
            : 'A partir de agora, novos cadastros pelo Google voltarão a ser ativados automaticamente no momento do login.',
          confirmLabel: nextVal ? 'Ativar aprovação manual' : 'Desativar aprovação manual',
          danger: false,
          onConfirm: function () {
            return apiFetch('/api/admin/settings', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ requireManualApproval: nextVal })
            }).then(function () {
              showToast(
                nextVal
                  ? 'Aprovação manual ativada para novos cadastros.'
                  : 'Aprovação manual desativada.',
                false
              );
              return loadAll();
            });
          }
        });
      });

      el.confirmCancel.addEventListener('click', closeConfirmModal);
      el.confirmBackdrop.addEventListener('click', function (ev) {
        if (ev.target === el.confirmBackdrop) closeConfirmModal();
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && !el.confirmBackdrop.classList.contains('hidden')) {
          closeConfirmModal();
        }
      });

      el.confirmOk.addEventListener('click', function () {
        if (typeof state.pendingConfirm !== 'function') return;
        var fn = state.pendingConfirm;
        el.confirmOk.disabled = true;
        Promise.resolve()
          .then(fn)
          .then(function () {
            closeConfirmModal();
          })
          .catch(function (err) {
            el.confirmOk.disabled = false;
            showToast(err && err.message ? err.message : 'Erro ao executar ação.', true);
          });
      });

      el.filterTabs.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('.adm-filter-btn') : null;
        if (!btn) return;
        state.statusFilter = btn.getAttribute('data-status') || 'all';
        var allBtns = el.filterTabs.querySelectorAll('.adm-filter-btn');
        for (var i = 0; i < allBtns.length; i += 1) {
          var isAct = allBtns[i] === btn;
          allBtns[i].classList.toggle('active', isAct);
          allBtns[i].setAttribute('aria-selected', isAct ? 'true' : 'false');
        }
        loadAccounts().catch(function (err) {
          showToast(err && err.message ? err.message : 'Erro ao filtrar contas.', true);
        });
      });

      el.searchInput.addEventListener('input', function () {
        state.search = el.searchInput.value;
        if (state.searchTimer) clearTimeout(state.searchTimer);
        state.searchTimer = setTimeout(function () {
          loadAccounts().catch(function (err) {
            showToast(err && err.message ? err.message : 'Erro ao buscar contas.', true);
          });
        }, 220);
      });

      el.refreshBtn.addEventListener('click', function () {
        el.refreshBtn.disabled = true;
        loadAll().finally(function () {
          el.refreshBtn.disabled = false;
        });
      });

      el.logoutBtn.addEventListener('click', function () {
        el.logoutBtn.disabled = true;
        fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' })
          .catch(function () {})
          .finally(function () {
            window.location.href = '/login';
          });
      });

      loadAll();
    })();
  </script>
</body>
</html>`;
}
