export function renderPanelPage(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Painel do Psicólogo — Agenda</title>
  <style>
    :root {
      --bg: #f4f7f5;
      --surface: #ffffff;
      --surface-muted: #f8faf9;
      --text: #16221e;
      --muted: #566862;
      --border: #dce5e0;
      --primary: #1f6f5b;
      --primary-hover: #185948;
      --primary-soft: #e6f3ef;
      --whatsapp: #16a34a;
      --whatsapp-hover: #15803d;
      --danger: #b91c1c;
      --danger-solid: #dc2626;
      --danger-hover: #b91c1c;
      --danger-bg: #fef2f2;
      --danger-border: #fecaca;
      --warn-bg: #fffbeb;
      --warn-border: #fde68a;
      --warn-text: #92400e;
      --warn-solid: #d97706;
      --warn-hover: #b45309;
      --info-bg: #eff6ff;
      --info-text: #1d4ed8;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      min-height: 100vh;
      overflow-x: clip;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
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
      border-radius: 18px;
      padding: 32px 26px;
      text-align: center;
      box-shadow: 0 10px 30px rgba(17, 36, 29, 0.06);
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
    }

    .brand {
      padding: 4px 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .brand-title {
      font-size: 1.05rem;
      font-weight: 800;
      color: var(--primary);
      letter-spacing: -0.01em;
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
    }

    .nav-item:hover {
      background: var(--surface-muted);
      color: var(--text);
    }

    .nav-item.active {
      background: var(--primary-soft);
      color: var(--primary);
      border-color: #cbe3db;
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
      border-radius: 16px;
      padding: 14px 18px;
      margin-bottom: 18px;
      box-shadow: 0 6px 20px rgba(17, 36, 29, 0.04);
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
      border-radius: 999px;
      object-fit: cover;
      border: 2px solid var(--primary-soft);
      background: var(--primary-soft);
      flex-shrink: 0;
    }

    .prof-name {
      margin: 0;
      font-size: 1.06rem;
      font-weight: 700;
      line-height: 1.25;
    }

    .prof-sub {
      margin: 2px 0 0;
      font-size: 0.82rem;
      color: var(--muted);
      overflow-wrap: anywhere;
    }

    .topbar-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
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
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      border-radius: 8px;
      padding: 4px 9px;
      cursor: pointer;
      font-weight: 700;
    }

    @media (max-width: 860px) {
      .menu-toggle { display: inline-flex; }
      .sidebar-close { display: inline-block; }
      .sidebar {
        position: fixed;
        left: 0;
        top: 0;
        bottom: 0;
        z-index: 50;
        transform: translateX(-100%);
        transition: transform 0.2s ease;
      }
      .sidebar.open { transform: translateX(0); }
      .sidebar-backdrop.open { display: block; }
      .main-area { padding: 14px 12px 40px; }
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
      border-radius: 14px;
      padding: 16px;
      min-width: 0;
      max-width: 100%;
      box-shadow: 0 4px 14px rgba(17, 36, 29, 0.03);
    }

    .metric-card.metric-card-alert {
      border-color: var(--warn-border);
      background: var(--warn-bg);
    }

    .metric-card.metric-card-alert .metric-value {
      color: var(--warn-text);
    }

    .metric-card-action {
      margin-top: 8px;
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
      color: var(--primary);
      line-height: 1.2;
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
      border-radius: 16px;
      padding: 20px;
      min-width: 0;
      max-width: 100%;
      box-shadow: 0 6px 20px rgba(17, 36, 29, 0.04);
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
      position: sticky;
      top: 10px;
      z-index: 35;
      box-shadow: 0 6px 18px rgba(17, 36, 29, 0.12);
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

    .btn-primary { background: var(--primary); color: #ffffff; }
    .btn-primary:hover { background: var(--primary-hover); }
    .btn-whatsapp { background: var(--whatsapp); color: #ffffff; }
    .btn-whatsapp:hover { background: var(--whatsapp-hover); }
    .btn-secondary { background: var(--surface); border-color: var(--border); color: var(--text); }
    .btn-secondary:hover { background: var(--surface-muted); }
    .btn-danger { background: var(--danger-bg); border-color: var(--danger-border); color: var(--danger); }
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
      margin-bottom: 8px;
    }

    .ptbr-cal-title {
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--text);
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
    .ptbr-cal-day.selected { background: var(--primary); color: #ffffff; }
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
      border-radius: 12px;
      padding: 14px;
      background: var(--surface-muted);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .item-card.clickable { cursor: pointer; }
    .item-card.clickable:hover { border-color: var(--primary); }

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
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 700;
      background: #e5e7eb;
      color: #374151;
    }

    .status-PENDING { background: var(--warn-bg); color: var(--warn-text); border: 1px solid var(--warn-border); }
    .status-CONFIRMED { background: var(--primary-soft); color: var(--primary); }
    .status-COMPLETED { background: #dbeafe; color: #1d4ed8; }
    .status-CANCELLED { background: var(--danger-bg); color: var(--danger); }
    .status-NO_SHOW { background: #ffedd5; color: #9a3412; }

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
      border-color: #9dc8ba;
    }

    .month-cell.other-month {
      background: #f6f8f7;
      color: #96a49e;
      opacity: 0.72;
    }

    .month-cell.today {
      border-color: var(--primary);
      background: #f2f9f6;
    }

    .month-cell.selected {
      border-color: var(--primary);
      background: #eaf6f1;
      box-shadow: 0 0 0 2px rgba(31, 111, 91, 0.22);
    }

    .month-cell.other-month.selected {
      opacity: 1;
      color: var(--text);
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
      background: var(--surface-muted);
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
      text-align: left;
      border: 1px solid transparent;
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

    .month-pill.status-PENDING { background: var(--warn-bg); border-color: var(--warn-border); color: var(--warn-text); }
    .month-pill.status-COMPLETED { background: #dbeafe; color: #1d4ed8; }
    .month-pill.status-CANCELLED { background: var(--danger-bg); color: var(--danger); opacity: 0.7; }
    .month-pill.status-NO_SHOW { background: #ffedd5; color: #9a3412; }

    .week-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(125px, 1fr));
      gap: 8px;
      max-width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      padding-bottom: 4px;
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
      border-left: 3px solid var(--primary);
      border-radius: 8px;
      padding: 7px 8px;
      background: var(--surface);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .week-slot-card:hover { border-color: var(--primary); }
    .week-slot-card.status-PENDING { border-left-color: var(--warn-solid); background: #fffdf5; }
    .week-slot-card.status-CANCELLED { opacity: 0.58; border-left-color: var(--danger); }
    .week-slot-card.status-COMPLETED { border-left-color: #1d4ed8; }
    .week-slot-card.status-NO_SHOW { border-left-color: #c2410c; }

    .week-slot-time { font-size: 0.78rem; font-weight: 800; color: var(--primary); }
    .week-slot-name { font-size: 0.82rem; font-weight: 650; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .week-slot-mod { font-size: 0.72rem; color: var(--muted); }

    .new-appt-grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 18px;
      align-items: start;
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
      border: 1px solid #cbe3db;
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
      border-radius: 16px;
      padding: 18px;
      background: var(--surface);
      box-shadow: 0 6px 20px rgba(17, 36, 29, 0.04);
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

    .day-block {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 10px;
      background: var(--surface-muted);
    }

    .day-block.inactive { opacity: 0.78; }
    .day-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
    .day-head-left { display: flex; align-items: center; gap: 10px; }
    .day-toggle { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.84rem; color: var(--muted); font-weight: 600; }
    .day-toggle input { width: 16px; height: 16px; accent-color: var(--primary); margin: 0; }
    .shift-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; }
    .shift-row input[type="time"] { width: 125px; }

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
      -webkit-overflow-scrolling: touch;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 22px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
    }

    .modal-card.compact { max-width: 460px; }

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

    .cols-wrap {
      position: relative;
      margin-left: auto;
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
      transition: background 0.12s ease;
    }

    .patients-table tbody tr:hover {
      background: #f3faf7;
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
    .pf-nav-btn.active { background: var(--surface); color: var(--primary); border-color: #cbe3db; }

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
    .settings-nav-btn.active { background: var(--primary-soft); color: var(--primary); border-color: #cbe3db; font-weight: 700; }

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

    .receipt-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 0;
      border-bottom: 1px solid #eef2f0;
      font-size: 0.92rem;
    }

    @media (max-width: 768px) {
      .metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      .metrics-grid-3,
      .metrics-grid.metrics-grid-3,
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
      .patients-table th,
      .patients-table td {
        padding: 10px;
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
        padding: 10px 10px 36px;
      }
      .topbar {
        padding: 12px;
        gap: 10px;
      }
      .topbar-actions {
        width: 100%;
      }
      .topbar-actions .btn {
        flex: 1 1 auto;
      }
      .panel-card {
        padding: 14px;
        border-radius: 14px;
      }
      .form-block {
        padding: 12px;
      }
      .metrics-grid {
        grid-template-columns: 1fr;
      }
      .view-toggle {
        width: 100%;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
      .view-toggle button {
        padding: 8px 4px;
        font-size: 0.8rem;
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
      .shift-row input[type="time"] {
        width: 100%;
        flex: 1 1 110px;
      }
      .agenda-header-controls {
        width: 100%;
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
      #requests-wa-link {
        width: 100%;
      }
      .shift-row > .btn-sm {
        width: 100%;
      }
      .inline-input-row .btn {
        width: 100%;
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
        transform: translateY(6px) scale(0.99);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    section[id^="tab-"]:not(.hidden),
    .settings-pane:not(.hidden),
    .pf-pane:not(.hidden),
    .month-day-panel:not(.hidden),
    .alert.visible {
      animation: panelFadeSlide 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .modal-backdrop:not(.hidden) {
      animation: modalBackdropIn 150ms ease-out;
      backdrop-filter: blur(2px);
    }

    .modal-backdrop:not(.hidden) .modal-card {
      animation: modalCardIn 170ms cubic-bezier(0.2, 0.8, 0.2, 1);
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
    .item-card {
      transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, box-shadow 150ms ease, transform 150ms ease;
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
    .google-btn:focus-visible,
    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible {
      outline: 2px solid rgba(31, 111, 91, 0.35);
      outline-offset: 2px;
    }

    .btn.is-copied {
      background: var(--primary-soft) !important;
      color: var(--primary) !important;
      border-color: #9dd4c4 !important;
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

    .pay-dot-PAID { background: #1f6f5b; }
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
      gap: 6px;
      padding: 24px 16px;
      text-align: center;
      border: 1px dashed var(--border);
      border-radius: 12px;
      background: var(--surface-muted);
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
      line-height: 1.45;
    }

    .price-hint {
      margin-top: 4px;
      font-size: 0.78rem;
      color: var(--primary);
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
    }

    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
      .btn:not(:disabled):active,
      .doc-var-btn:active {
        transform: none !important;
      }
    }

    @media print {
      body { background: #ffffff; }
      #login-view, #app-view, #appt-detail-modal, #confirm-action-modal, #pix-charge-modal, #pay-modal, #doc-template-modal, #ptbr-cal-popover,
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
  <section id="login-view" class="login-wrap hidden">
    <main class="login-card">
      <span class="badge" style="margin-bottom:10px;">Área do Profissional</span>
      <h1>Painel da Agenda</h1>
      <p>Entre com sua conta Google para gerenciar consultas, pacientes, horários e sincronizar automaticamente com o Google Calendar.</p>
      <div id="login-error" class="alert alert-error"></div>
      <a class="google-btn" href="/auth/google">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
        </svg>
        Entrar com Google
      </a>
    </main>
  </section>

  <div id="app-view" class="shell hidden">
    <div id="sidebar-backdrop" class="sidebar-backdrop"></div>
    <aside id="sidebar" class="sidebar">
      <div class="brand">
        <span class="brand-title">Agenda Psico</span>
        <button id="sidebar-close-btn" class="sidebar-close" type="button" aria-label="Fechar menu">&times;</button>
      </div>
      <nav class="nav-list" aria-label="Menu principal">
        <button class="nav-item active" data-tab="overview" type="button">Painel</button>
        <button class="nav-item" data-tab="new-appointment" type="button">Nova consulta</button>
        <button class="nav-item" data-tab="agenda" type="button">Agenda</button>
        <button class="nav-item" data-tab="requests" type="button">
          <span>Pedidos de agendamento</span>
          <span id="nav-requests-badge" class="nav-badge hidden">0</span>
        </button>
        <button class="nav-item" data-tab="patients" type="button">Pacientes</button>
        <button class="nav-item" data-tab="finance" type="button">Financeiro</button>
        <button class="nav-item" data-tab="availability" type="button">Horários e Bloqueios</button>
        <button class="nav-item" data-tab="settings" type="button">Configurações</button>
      </nav>
      <div class="sidebar-footer">
        <strong>Link público do paciente</strong>
        <a id="public-link" href="#" target="_blank" rel="noopener noreferrer"></a>
        <button id="copy-link-btn" class="btn btn-primary btn-sm" style="width:100%;" type="button">Copiar link</button>
      </div>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <div class="topbar-left">
          <button id="menu-toggle-btn" class="menu-toggle" type="button" aria-label="Abrir menu">&#9776;</button>
          <img id="top-avatar" class="avatar hidden" alt="Foto do profissional" referrerpolicy="no-referrer" />
          <div>
            <h1 id="top-name" class="prof-name">Painel</h1>
            <p id="top-sub" class="prof-sub"></p>
          </div>
        </div>
        <div class="topbar-actions">
          <span id="gcal-badge" class="badge">Google Calendar</span>
          <a class="btn btn-secondary btn-sm" href="/auth/google">Reconectar</a>
          <button id="new-appt-open-btn" class="btn btn-primary btn-sm" type="button">+ Nova consulta</button>
          <button id="logout-btn" class="btn btn-secondary btn-sm" type="button">Sair</button>
        </div>
      </header>

      <div id="global-alert" class="alert"></div>

      <!-- TAB: PAINEL (VISÃO GERAL) -->
      <section id="tab-overview">
        <div class="summary-hero">
          <div>
            <h2 id="ovw-greeting">Olá!</h2>
            <p id="ovw-date-label">Carregando data...</p>
          </div>
          <div class="ovw-hero-actions">
            <button id="ovw-refresh-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
            <button id="ovw-copy-link-btn" class="btn btn-secondary btn-sm" type="button">Copiar link público</button>
            <button id="ovw-new-appt-btn" class="btn btn-primary btn-sm" type="button">+ Nova consulta</button>
          </div>
        </div>

        <div class="metrics-grid">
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
              <button id="ovw-pending-action-btn" class="btn btn-warn-solid btn-sm hidden" type="button">Aprovar pedidos</button>
            </div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Recebido no mês</div>
            <div id="ovw-month-received" class="metric-value">R$ 0,00</div>
            <div class="metric-sub">Sessões pagas neste mês</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">A receber</div>
            <div id="ovw-month-pending" class="metric-value">R$ 0,00</div>
            <div id="ovw-month-overdue" class="metric-sub">Em atraso: R$ 0,00</div>
          </div>
        </div>

        <div class="dashboard-grid">
          <div class="panel-card">
            <div class="section-header">
              <h2 class="section-title">Agenda de hoje</h2>
            </div>
            <div id="ovw-today-list" class="list"></div>
          </div>

          <div class="panel-card">
            <div class="section-header">
              <h2 class="section-title">Aguardando aprovação</h2>
              <button id="ovw-see-all-requests-btn" class="btn btn-secondary btn-sm" type="button">Ver todos</button>
            </div>
            <div id="ovw-pending-list" class="list"></div>
          </div>
        </div>
      </section>

      <!-- TAB: NOVA CONSULTA (TELA DEDICADA) -->
      <section id="tab-new-appointment" class="hidden">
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
                    <button class="date-cal-btn" type="button" data-date-btn="nc-date" aria-label="Abrir calendário">&#128197;</button>
                  </div>
                </div>
                <div class="grid-2" style="gap:8px;">
                  <div class="field" style="min-width:90px;">
                    <label for="nc-start">Início *</label>
                    <input id="nc-start" type="time" required />
                  </div>
                  <div class="field" style="min-width:90px;">
                    <label for="nc-end">Término *</label>
                    <input id="nc-end" type="time" required />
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
      <section id="tab-agenda" class="panel-card hidden">
        <div class="section-header">
          <h2 class="section-title">Agenda</h2>
          <div class="agenda-header-controls" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <div class="view-toggle">
              <button id="view-month-btn" class="active" type="button">Mês</button>
              <button id="view-week-btn" type="button">Semana</button>
              <button id="view-day-btn" type="button">Dia</button>
              <button id="view-list-btn" type="button">Lista</button>
            </div>
            <button id="agenda-requests-btn" class="btn btn-warn btn-sm" type="button">
              <span>Pedidos de agendamento</span>
              <span id="agenda-requests-badge" class="badge badge-danger hidden">0</span>
            </button>
            <button id="refresh-appts-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
          </div>
        </div>

        <div id="agenda-cal-nav" class="week-nav">
          <div style="display:flex;gap:6px;align-items:center;">
            <button id="cal-today-btn" class="btn btn-secondary btn-sm" type="button">Hoje</button>
            <button id="cal-prev-btn" class="btn btn-secondary btn-sm" type="button">&lsaquo;</button>
            <button id="cal-next-btn" class="btn btn-secondary btn-sm" type="button">&rsaquo;</button>
          </div>
          <strong id="cal-range-label" style="font-size:0.96rem;"></strong>
        </div>

        <div id="agenda-month-pane">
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
                <button id="month-selected-new-btn" class="btn btn-primary btn-sm" type="button">+ Nova consulta</button>
                <button id="month-selected-open-day-btn" class="btn btn-secondary btn-sm" type="button">Ver visão Dia</button>
              </div>
            </div>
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
                <button class="date-cal-btn" type="button" data-date-btn="filter-from" aria-label="Abrir calendário">&#128197;</button>
              </div>
            </div>
            <div class="field">
              <label for="filter-to">Até</label>
              <div class="date-field-wrap">
                <input id="filter-to" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="off" />
                <button class="date-cal-btn" type="button" data-date-btn="filter-to" aria-label="Abrir calendário">&#128197;</button>
              </div>
            </div>
          </div>
          <div id="appts-list" class="list"></div>
        </div>
      </section>

      <!-- TAB: PEDIDOS DE AGENDAMENTO -->
      <section id="tab-requests" class="panel-card hidden">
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
            <a id="requests-wa-link" class="btn btn-whatsapp btn-sm" href="#" target="_blank" rel="noopener noreferrer">Enviar aviso no WhatsApp</a>
          </div>
        </div>
        <div id="requests-list" class="list"></div>
      </section>

      <!-- TAB: PACIENTES (LISTA DETALHADA) -->
      <section id="tab-patients" class="panel-card hidden">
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
          <div style="flex:1;min-width:220px;">
            <input id="patient-search" type="text" placeholder="Buscar por nome, e-mail, telefone ou CPF..." />
          </div>
          <select id="patient-filter-status" style="width:160px;">
            <option value="">Todas as situações</option>
            <option value="ACTIVE">Ativos</option>
            <option value="INACTIVE">Inativos</option>
          </select>
          <select id="patient-filter-group" style="width:170px;">
            <option value="">Todos os grupos</option>
            <option value="ADULT">Adulto</option>
            <option value="ADOLESCENT">Adolescente</option>
            <option value="CHILD">Criança</option>
            <option value="COUPLE">Casal</option>
            <option value="ELDERLY">Idoso</option>
          </select>
          <div class="cols-wrap">
            <button id="patient-cols-btn" class="btn btn-secondary btn-sm" type="button">Colunas &#9662;</button>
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

        <div class="table-scroll-wrap">
          <table class="patients-table">
            <thead id="patients-thead"></thead>
            <tbody id="patients-tbody"></tbody>
          </table>
        </div>
        <div id="patients-empty" class="empty hidden">Nenhum paciente encontrado.</div>
      </section>

      <!-- TAB: FINANCEIRO -->
      <section id="tab-finance" class="panel-card hidden">
        <div class="section-header">
          <div>
            <h2 class="section-title">Financeiro</h2>
            <p class="item-meta" style="margin:2px 0 0;">Acompanhe recebimentos, cobranças via Pix e emissão de recibos.</p>
          </div>
          <div class="fin-month-controls" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button id="fin-prev-month" class="btn btn-secondary btn-sm" type="button" aria-label="Mês anterior">&lsaquo;</button>
            <strong id="fin-month-label" style="min-width:140px;text-align:center;font-size:0.94rem;"></strong>
            <button id="fin-next-month" class="btn btn-secondary btn-sm" type="button" aria-label="Próximo mês">&rsaquo;</button>
            <button id="refresh-finance-btn" class="btn btn-secondary btn-sm" type="button">Atualizar</button>
          </div>
        </div>

        <div class="metrics-grid metrics-grid-3">
          <div class="metric-card">
            <div class="metric-label">Recebido no mês</div>
            <div id="fin-received" class="metric-value" style="color:var(--primary);">R$ 0,00</div>
            <div class="metric-sub">Sessões pagas</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">A receber</div>
            <div id="fin-pending" class="metric-value">R$ 0,00</div>
            <div class="metric-sub">Pendentes no mês</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Em atraso</div>
            <div id="fin-overdue" class="metric-value" style="color:var(--danger);">R$ 0,00</div>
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

        <div class="table-scroll-wrap">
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
        <div id="fin-empty" class="empty hidden">Nenhuma cobrança encontrada neste mês para o filtro selecionado.</div>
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
                      <button class="date-cal-btn" type="button" data-date-btn="pf-birth" aria-label="Abrir calendário">&#128197;</button>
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
                    <label for="pf-guardian-cpf">CPF</label>
                    <input id="pf-guardian-cpf" type="text" inputmode="numeric" placeholder="000.000.000-00" />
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
                        <button class="date-cal-btn" type="button" data-date-btn="rec-evo-date" aria-label="Abrir calendário">&#128197;</button>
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
      <section id="tab-availability" class="panel-card hidden">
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
              <button class="date-cal-btn" type="button" data-date-btn="ov-date" aria-label="Abrir calendário">&#128197;</button>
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
            <input id="ov-start" type="time" />
          </div>
          <div class="field">
            <label for="ov-end">Fim</label>
            <input id="ov-end" type="time" />
          </div>
          <div class="field" style="flex:1;min-width:210px;">
            <label for="ov-reason">Motivo (opcional)</label>
            <input id="ov-reason" type="text" list="ov-reason-options" maxlength="120" placeholder="Selecione ou digite o motivo..." autocomplete="off" />
            <datalist id="ov-reason-options">
              <option value="Feriado"></option>
              <option value="Recesso"></option>
              <option value="Congresso / Evento"></option>
              <option value="Viagem"></option>
              <option value="Compromisso pessoal"></option>
              <option value="Abertura extra de horário"></option>
            </datalist>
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
          <div id="holidays-list" class="list" style="margin-top:12px;"></div>
        </div>
      </section>

      <!-- TAB: CONFIGURAÇÕES -->
      <section id="tab-settings" class="panel-card hidden">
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
            <div class="settings-nav-group">Documentos</div>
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
                <input id="cfg-slug" type="text" required minlength="3" maxlength="60" placeholder="ex.: seu-nome" />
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
                    <button class="date-cal-btn" type="button" data-date-btn="cfg-until" aria-label="Abrir calendário">&#128197;</button>
                  </div>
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
      <div class="section-header">
        <h2 class="section-title">Detalhes da consulta</h2>
        <button id="ad-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="ad-error" class="alert alert-error"></div>
      <div id="ad-body" class="list"></div>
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
        <img id="px-qr-img" class="pix-qr-img" alt="QR Code Pix" />
        <label for="px-brcode" style="font-size:0.82rem;font-weight:700;color:var(--muted);align-self:flex-start;">Código Pix Copia e Cola</label>
        <textarea id="px-brcode" class="pix-code-box" rows="3" readonly></textarea>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="px-copy-btn" class="btn btn-primary" type="button">Copiar código Pix</button>
        <a id="px-wa-btn" class="btn btn-whatsapp" href="#" target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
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

  <!-- CALENDÁRIO FLUTUANTE PT-BR REUTILIZÁVEL -->
  <div id="ptbr-cal-popover" class="ptbr-cal-popover hidden" role="dialog" aria-label="Calendário">
    <div class="ptbr-cal-head">
      <button id="cal-pop-prev" class="btn btn-secondary btn-sm" type="button">&lsaquo;</button>
      <span id="cal-pop-title" class="ptbr-cal-title"></span>
      <button id="cal-pop-next" class="btn btn-secondary btn-sm" type="button">&rsaquo;</button>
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
        weekStartIso: '',
        ncNewPatientMode: false,
        ncSelectedPatient: null,
        ncDurationMinutes: 50,
        ncBusyIntervals: [],
        currentPatientId: null,
        patientTimer: null,
        confirmHandler: null,
        confirmSubmitting: false,
        pickerTarget: null,
        pickerMonthIso: '',
        googleCalendars: [],
        remUseDefault: true,
        remOverrides: [],
        settingsPane: 'profile',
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
        patientDocuments: []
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

      function normalizeTime(val) {
        var s = String(val || '').trim();
        return s ? s.slice(0, 5) : '';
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
        appView: document.getElementById('app-view'),
        sidebar: document.getElementById('sidebar'),
        sidebarBackdrop: document.getElementById('sidebar-backdrop'),
        menuToggleBtn: document.getElementById('menu-toggle-btn'),
        sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
        navRequestsBadge: document.getElementById('nav-requests-badge'),
        globalAlert: document.getElementById('global-alert'),
        topAvatar: document.getElementById('top-avatar'),
        topName: document.getElementById('top-name'),
        topSub: document.getElementById('top-sub'),
        gcalBadge: document.getElementById('gcal-badge'),
        publicLink: document.getElementById('public-link'),
        copyLinkBtn: document.getElementById('copy-link-btn'),
        logoutBtn: document.getElementById('logout-btn'),
        newApptOpenBtn: document.getElementById('new-appt-open-btn'),
        ovwGreeting: document.getElementById('ovw-greeting'),
        ovwDateLabel: document.getElementById('ovw-date-label'),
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
        ovwTodayList: document.getElementById('ovw-today-list'),
        ovwSeeAllRequestsBtn: document.getElementById('ovw-see-all-requests-btn'),
        ovwPendingList: document.getElementById('ovw-pending-list'),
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
        ncEnd: document.getElementById('nc-end'),
        ncFreeSlots: document.getElementById('nc-free-slots'),
        ncModality: document.getElementById('nc-modality'),
        ncPrice: document.getElementById('nc-price'),
        ncPriceHint: document.getElementById('nc-price-hint'),
        ncNotes: document.getElementById('nc-notes'),
        ncConflictBadge: document.getElementById('nc-conflict-badge'),
        ncSumDate: document.getElementById('nc-sum-date'),
        ncSumTime: document.getElementById('nc-sum-time'),
        ncSumPatient: document.getElementById('nc-sum-patient'),
        ncSumModality: document.getElementById('nc-sum-modality'),
        ncSumPrice: document.getElementById('nc-sum-price'),
        ncError: document.getElementById('nc-error'),
        ncSubmitBtn: document.getElementById('nc-submit-btn'),
        ncCancelBtn: document.getElementById('nc-cancel-btn'),
        viewMonthBtn: document.getElementById('view-month-btn'),
        viewWeekBtn: document.getElementById('view-week-btn'),
        viewDayBtn: document.getElementById('view-day-btn'),
        viewListBtn: document.getElementById('view-list-btn'),
        agendaRequestsBtn: document.getElementById('agenda-requests-btn'),
        agendaRequestsBadge: document.getElementById('agenda-requests-badge'),
        agendaCalNav: document.getElementById('agenda-cal-nav'),
        calTodayBtn: document.getElementById('cal-today-btn'),
        calPrevBtn: document.getElementById('cal-prev-btn'),
        calNextBtn: document.getElementById('cal-next-btn'),
        calRangeLabel: document.getElementById('cal-range-label'),
        agendaMonthPane: document.getElementById('agenda-month-pane'),
        monthGrid: document.getElementById('month-grid'),
        monthSelectedDayPanel: document.getElementById('month-selected-day-panel'),
        monthSelectedDayTitle: document.getElementById('month-selected-day-title'),
        monthSelectedDaySub: document.getElementById('month-selected-day-sub'),
        monthSelectedDayList: document.getElementById('month-selected-day-list'),
        monthSelectedNewBtn: document.getElementById('month-selected-new-btn'),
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
        holidaysList: document.getElementById('holidays-list'),
        ovDate: document.getElementById('ov-date'),
        ovType: document.getElementById('ov-type'),
        ovStart: document.getElementById('ov-start'),
        ovEnd: document.getElementById('ov-end'),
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
        patientsTbody: document.getElementById('patients-tbody'),
        patientsEmpty: document.getElementById('patients-empty'),
        newPatientOpenBtn: document.getElementById('new-patient-open-btn'),
        pfBackBtn: document.getElementById('pf-back-btn'),
        pfTitle: document.getElementById('pf-title'),
        pfStatusBadge: document.getElementById('pf-status-badge'),
        pfHeaderNewApptBtn: document.getElementById('pf-header-new-appt-btn'),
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
        pfMod: document.getElementById('pf-mod'),
        pfPlan: document.getElementById('pf-plan'),
        pfCustomPrice: document.getElementById('pf-custom-price'),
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
        refreshFinanceBtn: document.getElementById('refresh-finance-btn'),
        finReceived: document.getElementById('fin-received'),
        finPending: document.getElementById('fin-pending'),
        finOverdue: document.getElementById('fin-overdue'),
        finFilterStatus: document.getElementById('fin-filter-status'),
        finTbody: document.getElementById('fin-tbody'),
        finEmpty: document.getElementById('fin-empty'),
        settingsForm: document.getElementById('settings-form'),
        cfgNavProfile: document.getElementById('cfg-nav-profile'),
        cfgNavLink: document.getElementById('cfg-nav-link'),
        cfgNavSchedule: document.getElementById('cfg-nav-schedule'),
        cfgNavGcal: document.getElementById('cfg-nav-gcal'),
        cfgNavFinance: document.getElementById('cfg-nav-finance'),
        cfgNavDocuments: document.getElementById('cfg-nav-documents'),
        cfgPaneProfile: document.getElementById('cfg-pane-profile'),
        cfgPaneLink: document.getElementById('cfg-pane-link'),
        cfgPaneSchedule: document.getElementById('cfg-pane-schedule'),
        cfgPaneGcal: document.getElementById('cfg-pane-gcal'),
        cfgPaneFinance: document.getElementById('cfg-pane-finance'),
        cfgPaneDocuments: document.getElementById('cfg-pane-documents'),
        settingsFooter: document.getElementById('settings-footer'),
        docTplNewBtn: document.getElementById('doc-tpl-new-btn'),
        docTplList: document.getElementById('doc-tpl-list'),
        cfgDefaultPrice: document.getElementById('cfg-default-price'),
        cfgPixKeyType: document.getElementById('cfg-pix-key-type'),
        cfgPixKey: document.getElementById('cfg-pix-key'),
        cfgPixName: document.getElementById('cfg-pix-name'),
        cfgPixCity: document.getElementById('cfg-pix-city'),
        cfgPublicUrlPreview: document.getElementById('cfg-public-url-preview'),
        cfgCopyLinkBtn: document.getElementById('cfg-copy-link-btn'),
        cfgOpenLinkBtn: document.getElementById('cfg-open-link-btn'),
        cfgName: document.getElementById('cfg-name'),
        cfgCrp: document.getElementById('cfg-crp'),
        cfgPhone: document.getElementById('cfg-phone'),
        cfgSlug: document.getElementById('cfg-slug'),
        cfgDuration: document.getElementById('cfg-duration'),
        cfgBuffer: document.getElementById('cfg-buffer'),
        cfgAdvance: document.getElementById('cfg-advance'),
        cfgWindow: document.getElementById('cfg-window'),
        cfgUntil: document.getElementById('cfg-until'),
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
        adBody: document.getElementById('ad-body'),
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
        calPopTitle: document.getElementById('cal-pop-title'),
        calPopNext: document.getElementById('cal-pop-next'),
        calPopGrid: document.getElementById('cal-pop-grid'),
        calPopClear: document.getElementById('cal-pop-clear'),
        calPopToday: document.getElementById('cal-pop-today')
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
      bindCurrencyMask(el.cfgDefaultPrice);
      bindCurrencyMask(el.pfCustomPrice);
      bindCurrencyMask(el.ncPrice);
      el.pfZip.addEventListener('input', function () {
        el.pfZip.value = formatCep(el.pfZip.value);
        if (el.pfZip.value.replace(/\\D/g, '').length === 8) {
          lookupViaCep(true);
        }
      });

      /* ---------- Calendário Popover PT-BR ---------- */
      function renderPickerPopover() {
        if (!state.pickerTarget) return;
        var monthIso = state.pickerMonthIso || getLocalTodayIso().slice(0, 7);
        var parts = monthIso.split('-');
        var year = Number(parts[0]);
        var month = Number(parts[1]);
        el.calPopTitle.textContent = MONTHS_PT[month - 1] + ' de ' + year;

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
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ptbr-cal-day' +
              (isOther ? ' other' : '') +
              (iso === todayIso ? ' today' : '') +
              (iso === selectedIso ? ' selected' : '');
            btn.textContent = String(Number(iso.slice(8, 10)));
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
          if (parsed || d.length === 0) {
            inputEl.dispatchEvent(new Event('change'));
          }
        });
        inputEl.addEventListener('click', function () {
          openPickerPopover(inputEl);
        });
      }

      [el.ncDate, el.ovDate, el.filterFrom, el.filterTo, el.cfgUntil, el.pfBirth, el.recEvoDate].forEach(function (inp) {
        attachPtBrDateInput(inp);
      });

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
        el.globalAlert.className = 'alert visible ' + (kind === 'ok' ? 'alert-ok' : 'alert-error');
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

      async function apiFetch(url, options) {
        var res = await fetch(url, options);
        var data = await res.json().catch(function () { return {}; });
        if (res.status === 401) {
          showLogin();
          throw new Error('Sessão expirada.');
        }
        if (!res.ok) {
          var apiErr = new Error(data.error || 'Erro ao comunicar com o servidor.');
          apiErr.status = res.status;
          apiErr.details = data.details || null;
          throw apiErr;
        }
        return data;
      }

      function updatePendingBadges(count) {
        var n = Number(count || 0);
        el.navRequestsBadge.textContent = String(n);
        el.navRequestsBadge.classList.toggle('hidden', n <= 0);
        el.agendaRequestsBadge.textContent = String(n);
        el.agendaRequestsBadge.classList.toggle('hidden', n <= 0);
        el.ovwPendingCard.classList.toggle('metric-card-alert', n > 0);
        el.ovwPendingActionBtn.classList.toggle('hidden', n <= 0);
        if (n > 0) {
          el.ovwPendingSub.textContent = n === 1 ? '1 pedido aguardando resposta' : n + ' pedidos aguardando resposta';
        } else {
          el.ovwPendingSub.textContent = 'Tudo em dia';
        }
      }

      function showLogin() {
        el.appView.classList.add('hidden');
        el.loginView.classList.remove('hidden');
        var params = new URLSearchParams(window.location.search);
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
          el.topAvatar.classList.remove('hidden');
          el.topAvatar.onerror = function () { el.topAvatar.classList.add('hidden'); };
        } else {
          el.topAvatar.classList.add('hidden');
        }

        if (p.googleCalendarConnected) {
          el.gcalBadge.textContent = 'Google Calendar: Conectado';
          el.gcalBadge.className = 'badge';
        } else {
          el.gcalBadge.textContent = 'Google Calendar: Desconectado';
          el.gcalBadge.className = 'badge badge-warn';
        }

        var fullPublicUrl = window.location.origin + p.publicBookingPath;
        el.publicLink.href = fullPublicUrl;
        el.publicLink.textContent = fullPublicUrl;

        el.cfgName.value = p.name || '';
        el.cfgCrp.value = p.crp || '';
        el.cfgPhone.value = formatBrPhone(extractBrPhoneDigits(p.phone || ''));
        el.cfgSlug.value = p.slug || '';
        el.cfgDuration.value = String(p.sessionDurationMinutes);
        el.cfgBuffer.value = String(p.bufferMinutes);
        el.cfgAdvance.value = String(p.minAdvanceHours);
        el.cfgWindow.value = String(p.bookingWindowDays);
        setDateIso(el.cfgUntil, p.bookingOpenUntil || '', false);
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
        var validPane = ['profile', 'link', 'schedule', 'gcal', 'finance', 'documents'].includes(pane) ? pane : 'profile';
        state.settingsPane = validPane;
        ['profile', 'link', 'schedule', 'gcal', 'finance', 'documents'].forEach(function (name) {
          var paneEl = document.getElementById('cfg-pane-' + name);
          var navEl = document.getElementById('cfg-nav-' + name);
          if (paneEl) paneEl.classList.toggle('hidden', name !== validPane);
          if (navEl) navEl.classList.toggle('active', name === validPane);
        });
        el.settingsFooter.classList.toggle('hidden', validPane === 'documents');
      }

      function getCurrentSettingsPublicUrl() {
        var rawSlug = el.cfgSlug.value.trim().toLowerCase() || (state.profile && state.profile.slug) || '';
        return window.location.origin + (rawSlug ? '/agendar/' + rawSlug : (state.profile ? state.profile.publicBookingPath : ''));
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

      async function loadGoogleCalendarsSettings() {
        showBoxError(el.cfgGcalWarning, '');
        if (!state.profile || !state.profile.googleCalendarConnected) {
          return;
        }
        el.cfgGcalRefreshBtn.disabled = true;
        try {
          var data = await apiFetch('/api/panel/google-calendars');
          state.googleCalendars = data.calendars || [];
          renderGoogleCalendarOptions(
            data.selectedCalendarId || (state.profile && state.profile.googleCalendarId) || 'primary',
            state.googleCalendars
          );
          if (data.warning) {
            showBoxError(el.cfgGcalWarning, data.warning);
          }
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
              await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'COMPLETED' })
              });
              showAlert('Sessão marcada como realizada.', 'ok');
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
              await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'NO_SHOW' })
              });
              showAlert('Falta registrada com sucesso.', 'ok');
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
              await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'CANCELLED' })
              });
              showAlert('Consulta cancelada e horário liberado.', 'ok');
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
            if (onRefresh) await onRefresh(res, 'reject');
          }
        });
      }

      function buildAppointmentCard(appt, onRefresh) {
        var card = document.createElement('div');
        card.className = 'item-card';

        var main = document.createElement('div');
        main.className = 'item-main';

        var title = document.createElement('div');
        title.className = 'item-title';

        var nameSpan = document.createElement('span');
        nameSpan.textContent = appt.patient.name;
        title.appendChild(nameSpan);

        var pill = document.createElement('span');
        pill.className = 'status-pill status-' + appt.status;
        pill.textContent = STATUS_LABELS[appt.status] || appt.status;
        title.appendChild(pill);

        var modBadge = document.createElement('span');
        modBadge.className = appt.modality === 'IN_PERSON' ? 'badge badge-warn' : 'badge badge-info';
        modBadge.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
        title.appendChild(modBadge);

        var payBadge = createPaymentBadge(appt);
        if (payBadge) {
          title.appendChild(payBadge);
        }

        var timeRange = appt.time + (appt.endTime ? ' – ' + appt.endTime : '');
        var meta = document.createElement('div');
        meta.className = 'item-meta';
        meta.textContent =
          formatDateBr(appt.dateIso) + ' (' + timeRange + ') • ' +
          formatBrPhone(extractBrPhoneDigits(appt.patient.phone)) +
          (appt.patient.email ? ' • ' + appt.patient.email : '') +
          (appt.priceCents !== null && appt.priceCents !== undefined ? ' • ' + formatBrlFromCents(appt.priceCents) : '');

        main.appendChild(title);
        main.appendChild(meta);

        if (appt.modality === 'IN_PERSON' && appt.clinicAddress) {
          var addr = document.createElement('div');
          addr.className = 'item-meta';
          addr.textContent = 'Endereço: ' + appt.clinicAddress;
          main.appendChild(addr);
        }

        if (appt.notes) {
          var noteEl = document.createElement('div');
          noteEl.className = 'item-meta';
          noteEl.textContent = 'Obs.: ' + appt.notes;
          main.appendChild(noteEl);
        }

        var actions = document.createElement('div');
        actions.className = 'item-actions';

        if (appt.modality === 'ONLINE' && appt.meetingUrl && appt.status === 'CONFIRMED') {
          var meet = document.createElement('a');
          meet.className = 'btn btn-primary btn-sm';
          meet.href = appt.meetingUrl;
          meet.target = '_blank';
          meet.rel = 'noopener noreferrer';
          meet.textContent = 'Google Meet';
          actions.appendChild(meet);
        }

        if (appt.patient.whatsappUrl) {
          var wa = document.createElement('a');
          wa.className = 'btn btn-whatsapp btn-sm';
          wa.href = appt.patient.whatsappUrl;
          wa.target = '_blank';
          wa.rel = 'noopener noreferrer';
          wa.textContent = 'WhatsApp';
          actions.appendChild(wa);
        }

        if (appt.status === 'PENDING') {
          var btnApp = document.createElement('button');
          btnApp.type = 'button';
          btnApp.className = 'btn btn-primary btn-sm';
          btnApp.textContent = 'Aprovar';
          btnApp.addEventListener('click', function () { requestStatusChange(appt, 'CONFIRMED', onRefresh); });
          actions.appendChild(btnApp);

          var btnRej = document.createElement('button');
          btnRej.type = 'button';
          btnRej.className = 'btn btn-danger btn-sm';
          btnRej.textContent = 'Recusar';
          btnRej.addEventListener('click', function () { requestRejectBooking(appt, onRefresh); });
          actions.appendChild(btnRej);
        } else {
          if (appt.status !== 'CONFIRMED') {
            var btnConf = document.createElement('button');
            btnConf.type = 'button';
            btnConf.className = 'btn btn-secondary btn-sm';
            btnConf.textContent = 'Confirmar';
            btnConf.addEventListener('click', function () { requestStatusChange(appt, 'CONFIRMED', onRefresh); });
            actions.appendChild(btnConf);
          }

          if (appt.status === 'CONFIRMED') {
            var btnDone = document.createElement('button');
            btnDone.type = 'button';
            btnDone.className = 'btn btn-secondary btn-sm';
            btnDone.textContent = 'Realizada';
            btnDone.addEventListener('click', function () { requestStatusChange(appt, 'COMPLETED', onRefresh); });
            actions.appendChild(btnDone);

            var btnNoShow = document.createElement('button');
            btnNoShow.type = 'button';
            btnNoShow.className = 'btn btn-warn btn-sm';
            btnNoShow.textContent = 'Falta';
            btnNoShow.addEventListener('click', function () { requestStatusChange(appt, 'NO_SHOW', onRefresh); });
            actions.appendChild(btnNoShow);
          }

          if (appt.status !== 'CANCELLED') {
            var btnCancel = document.createElement('button');
            btnCancel.type = 'button';
            btnCancel.className = 'btn btn-danger btn-sm';
            btnCancel.textContent = 'Cancelar';
            btnCancel.addEventListener('click', function () { requestStatusChange(appt, 'CANCELLED', onRefresh); });
            actions.appendChild(btnCancel);
          }
        }

        if (appt.status !== 'CANCELLED') {
          var currentPayStatus = appt.paymentStatus || 'PENDING';
          if (currentPayStatus === 'PENDING') {
            var pixApptBtn = document.createElement('button');
            pixApptBtn.type = 'button';
            pixApptBtn.className = 'btn btn-secondary btn-sm';
            pixApptBtn.textContent = 'Cobrar via Pix';
            pixApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              openPixChargeModal(appt).catch(function (e) { showAlert(e.message, 'error'); });
            });
            actions.appendChild(pixApptBtn);

            var payApptBtn = document.createElement('button');
            payApptBtn.type = 'button';
            payApptBtn.className = 'btn btn-primary btn-sm';
            payApptBtn.textContent = 'Marcar como pago';
            payApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              openPayModal(appt);
            });
            actions.appendChild(payApptBtn);

            var exemptApptBtn = document.createElement('button');
            exemptApptBtn.type = 'button';
            exemptApptBtn.className = 'btn btn-secondary btn-sm';
            exemptApptBtn.textContent = 'Isentar';
            exemptApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              requestExemptSession(appt);
            });
            actions.appendChild(exemptApptBtn);
          } else if (currentPayStatus === 'PAID') {
            var receiptApptBtn = document.createElement('button');
            receiptApptBtn.type = 'button';
            receiptApptBtn.className = 'btn btn-secondary btn-sm';
            receiptApptBtn.textContent = 'Recibo';
            receiptApptBtn.addEventListener('click', function () {
              el.apptDetailModal.classList.add('hidden');
              openReceiptModal(appt);
            });
            actions.appendChild(receiptApptBtn);
          }
        }

        card.appendChild(main);
        card.appendChild(actions);
        return card;
      }

      /* ---------- Tab: Painel (Visão geral) ---------- */
      async function loadOverview() {
        var data = await apiFetch('/api/panel/overview');
        var firstName = ((state.profile && state.profile.name) || '').split(' ')[0] || 'Profissional';
        el.ovwGreeting.textContent = 'Olá, ' + firstName + '!';
        el.ovwDateLabel.textContent = data.todayFullLabel || formatFullDatePtFromIso(data.todayDateIso || getLocalTodayIso());

        el.ovwTodayCount.textContent = String(data.todayCount || 0);
        el.ovwPendingCount.textContent = String(data.pendingApprovalsCount || 0);
        var monthSummary = data.monthSummary || { receivedCents: 0, pendingCents: 0, overdueCents: 0 };
        el.ovwMonthReceived.textContent = formatBrlFromCents(monthSummary.receivedCents || 0);
        el.ovwMonthPending.textContent = formatBrlFromCents(monthSummary.pendingCents || 0);
        el.ovwMonthOverdue.textContent = 'Em atraso: ' + formatBrlFromCents(monthSummary.overdueCents || 0);

        updatePendingBadges(data.pendingApprovalsCount || 0);

        el.ovwTodayList.textContent = '';
        var todayList = data.todayAppointments || [];
        if (todayList.length === 0) {
          var emptyBox = document.createElement('div');
          emptyBox.className = 'empty';
          var msg = document.createElement('p');
          msg.style.margin = '0 0 12px';
          msg.textContent = 'Nenhuma consulta agendada para hoje.';
          var addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'btn btn-primary btn-sm';
          addBtn.textContent = '+ Nova consulta';
          addBtn.addEventListener('click', function () {
            openNewAppointmentScreen({ date: data.todayDateIso || getLocalTodayIso() });
          });
          emptyBox.appendChild(msg);
          emptyBox.appendChild(addBtn);
          el.ovwTodayList.appendChild(emptyBox);
        } else {
          todayList.forEach(function (appt) {
            var card = document.createElement('div');
            card.className = 'item-card clickable';
            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');

            var main = document.createElement('div');
            main.className = 'item-main';
            var title = document.createElement('div');
            title.className = 'item-title';

            var timeEl = document.createElement('span');
            timeEl.className = 'month-day-item-time';
            timeEl.textContent = appt.time + (appt.endTime ? ' – ' + appt.endTime : '');
            title.appendChild(timeEl);

            var nameEl = document.createElement('span');
            nameEl.textContent = appt.patient.name;
            title.appendChild(nameEl);

            var modBadge = document.createElement('span');
            modBadge.className = appt.modality === 'IN_PERSON' ? 'badge badge-warn' : 'badge badge-info';
            modBadge.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
            title.appendChild(modBadge);

            var pill = document.createElement('span');
            pill.className = 'status-pill status-' + appt.status;
            pill.textContent = STATUS_LABELS[appt.status] || appt.status;
            title.appendChild(pill);

            var ovwPayBadge = createPaymentBadge(appt);
            if (ovwPayBadge) {
              title.appendChild(ovwPayBadge);
            }

            var meta = document.createElement('div');
            meta.className = 'item-meta';
            meta.textContent = formatBrPhone(extractBrPhoneDigits(appt.patient.phone)) +
              (appt.priceCents !== null && appt.priceCents !== undefined ? ' • ' + formatBrlFromCents(appt.priceCents) : '');

            main.appendChild(title);
            main.appendChild(meta);

            var actions = document.createElement('div');
            actions.className = 'item-actions';
            var detailBtn = document.createElement('button');
            detailBtn.type = 'button';
            detailBtn.className = 'btn btn-secondary btn-sm';
            detailBtn.textContent = 'Detalhes';
            detailBtn.addEventListener('click', function (ev) {
              ev.stopPropagation();
              openApptDetailModal(appt);
            });
            actions.appendChild(detailBtn);

            card.appendChild(main);
            card.appendChild(actions);
            card.addEventListener('click', function () {
              openApptDetailModal(appt);
            });
            card.addEventListener('keydown', function (ev) {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                openApptDetailModal(appt);
              }
            });
            el.ovwTodayList.appendChild(card);
          });
        }

        el.ovwPendingList.textContent = '';
        var pendingList = data.pendingAppointments || [];
        if (pendingList.length === 0) {
          var emptyPending = document.createElement('div');
          emptyPending.className = 'empty';
          emptyPending.textContent = 'Nenhum pedido aguardando aprovação no momento.';
          el.ovwPendingList.appendChild(emptyPending);
        } else {
          pendingList.forEach(function (appt) {
            var card = document.createElement('div');
            card.className = 'item-card';

            var main = document.createElement('div');
            main.className = 'item-main';
            var title = document.createElement('div');
            title.className = 'item-title';
            var nameEl = document.createElement('span');
            nameEl.textContent = appt.patient.name;
            title.appendChild(nameEl);

            var modBadge = document.createElement('span');
            modBadge.className = appt.modality === 'IN_PERSON' ? 'badge badge-warn' : 'badge badge-info';
            modBadge.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
            title.appendChild(modBadge);

            var meta = document.createElement('div');
            meta.className = 'item-meta';
            meta.textContent = formatDateBr(appt.dateIso) + ' às ' + appt.time + ' • ' + formatBrPhone(extractBrPhoneDigits(appt.patient.phone));

            main.appendChild(title);
            main.appendChild(meta);

            var actions = document.createElement('div');
            actions.className = 'item-actions';

            var approveBtn = document.createElement('button');
            approveBtn.type = 'button';
            approveBtn.className = 'btn btn-primary btn-sm';
            approveBtn.textContent = 'Aprovar';
            approveBtn.addEventListener('click', function () {
              requestStatusChange(appt, 'CONFIRMED', loadOverview);
            });
            actions.appendChild(approveBtn);

            var rejectBtn = document.createElement('button');
            rejectBtn.type = 'button';
            rejectBtn.className = 'btn btn-danger btn-sm';
            rejectBtn.textContent = 'Recusar';
            rejectBtn.addEventListener('click', function () {
              requestRejectBooking(appt, loadOverview);
            });
            actions.appendChild(rejectBtn);

            card.appendChild(main);
            card.appendChild(actions);
            el.ovwPendingList.appendChild(card);
          });
        }
      }

      /* ---------- Tab: Nova Consulta (2 colunas) ---------- */
      function updateNewConsultationSummary() {
        var dateIso = getDateIso(el.ncDate);
        var startVal = normalizeTime(el.ncStart.value);
        var endVal = normalizeTime(el.ncEnd.value);
        var sMins = toMins(startVal);
        var eMins = toMins(endVal);
        var dur = sMins !== null && eMins !== null && eMins > sMins ? eMins - sMins : state.ncDurationMinutes;

        el.ncSumDate.textContent = dateIso ? formatFullDatePtFromIso(dateIso) : '—';
        el.ncSumTime.textContent = startVal && endVal ? startVal + ' – ' + endVal + ' (' + dur + ' min)' : '—';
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

        if (conflictItem) {
          el.ncConflictBadge.textContent = 'Conflito de horário (' + conflictItem.startTime + '–' + conflictItem.endTime + ')';
          el.ncConflictBadge.className = 'badge badge-danger';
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
          updateNewConsultationSummary();
          return;
        }
        el.ncFreeSlots.textContent = 'Carregando horários...';
        try {
          var data = await apiFetch('/api/panel/slots-preview?date=' + encodeURIComponent(dateIso));
          state.ncBusyIntervals = data.busyIntervals || [];
          el.ncFreeSlots.textContent = '';
          var slots = data.freeSlots || [];
          if (slots.length === 0) {
            var none = document.createElement('span');
            none.className = 'item-meta';
            none.textContent = 'Sem horários livres na grade padrão. Você ainda pode agendar manualmente se não houver conflito.';
            el.ncFreeSlots.appendChild(none);
          } else {
            var curStart = normalizeTime(el.ncStart.value);
            slots.forEach(function (s) {
              var chip = document.createElement('button');
              chip.type = 'button';
              chip.className = 'free-chip' + (s.time === curStart ? ' active' : '');
              chip.textContent = s.time;
              chip.addEventListener('click', function () {
                el.ncStart.value = s.time;
                var sm = toMins(s.time);
                if (sm !== null) {
                  el.ncEnd.value = minsToTime(sm + state.ncDurationMinutes);
                }
                el.ncFreeSlots.querySelectorAll('.free-chip').forEach(function (c) {
                  c.classList.toggle('active', c.textContent === s.time);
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

      function createEmptyState(title, subtitle, actionLabel, onAction) {
        var wrap = document.createElement('div');
        wrap.className = 'empty-state';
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
        el.ncStart.value = startTime;
        var sm = toMins(startTime);
        el.ncEnd.value = sm !== null ? minsToTime(sm + defaultDur) : '09:50';
        el.ncModality.value =
          (prefill && prefill.modality) ||
          (prefill && prefill.patient && prefill.patient.preferredModality) ||
          (state.profile && state.profile.offersOnline === false ? 'IN_PERSON' : 'ONLINE');
        el.ncAutocomplete.classList.add('hidden');
        el.ncAutocomplete.textContent = '';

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
      function renderMonthSelectedDayPanel() {
        var targetIso = state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso();
        el.monthSelectedDayTitle.textContent = 'Agenda do dia • ' + formatDateBr(targetIso);
        var dayAppts = state.monthByDate[targetIso] || [];
        var countLabel = dayAppts.length === 0
          ? 'Nenhuma sessão agendada'
          : (dayAppts.length === 1 ? '1 sessão' : dayAppts.length + ' sessões');
        el.monthSelectedDaySub.textContent = formatFullDatePtFromIso(targetIso) + ' • ' + countLabel;

        el.monthSelectedDayList.textContent = '';
        if (dayAppts.length === 0) {
          el.monthSelectedDayList.appendChild(
            createEmptyState(
              'Nenhuma sessão neste dia',
              'Agende um novo horário diretamente para esta data.',
              '+ Nova consulta',
              function () { openNewAppointmentScreen({ date: targetIso }); }
            )
          );
          return;
        }

        dayAppts.forEach(function (appt) {
          var card = document.createElement('div');
          card.className = 'item-card clickable';
          card.setAttribute('role', 'button');
          card.setAttribute('tabindex', '0');

          var main = document.createElement('div');
          main.className = 'item-main';

          var title = document.createElement('div');
          title.className = 'item-title';

          var timeSpan = document.createElement('span');
          timeSpan.className = 'month-day-item-time';
          timeSpan.textContent = appt.time + (appt.endTime ? ' – ' + appt.endTime : '');
          title.appendChild(timeSpan);

          var nameSpan = document.createElement('span');
          nameSpan.textContent = appt.patient.name;
          title.appendChild(nameSpan);

          var statusPill = document.createElement('span');
          statusPill.className = 'status-pill status-' + appt.status;
          statusPill.textContent = STATUS_LABELS[appt.status] || appt.status;
          title.appendChild(statusPill);

          var modBadge = document.createElement('span');
          modBadge.className = appt.modality === 'IN_PERSON' ? 'badge badge-warn' : 'badge badge-info';
          modBadge.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
          title.appendChild(modBadge);

          var dayPayBadge = createPaymentBadge(appt);
          if (dayPayBadge) {
            title.appendChild(dayPayBadge);
          }

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          var metaParts = [appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online'];
          if (appt.priceCents !== null && appt.priceCents !== undefined) {
            metaParts.push(formatBrlFromCents(appt.priceCents));
          }
          meta.textContent = metaParts.join(' • ');

          main.appendChild(title);
          main.appendChild(meta);

          var actions = document.createElement('div');
          actions.className = 'item-actions';
          var detailBtn = document.createElement('button');
          detailBtn.type = 'button';
          detailBtn.className = 'btn btn-secondary btn-sm';
          detailBtn.textContent = 'Detalhes';
          detailBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            openApptDetailModal(appt);
          });
          actions.appendChild(detailBtn);

          card.appendChild(main);
          card.appendChild(actions);
          card.addEventListener('click', function () {
            openApptDetailModal(appt);
          });
          card.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              openApptDetailModal(appt);
            }
          });
          el.monthSelectedDayList.appendChild(card);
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

      function openApptDetailModal(appt) {
        showBoxError(el.adError, '');
        el.adBody.textContent = '';
        el.adBody.appendChild(buildAppointmentCard(appt, async function () {
          el.apptDetailModal.classList.add('hidden');
          if (state.activeTab === 'overview') {
            await loadOverview();
          } else {
            await loadAgenda();
          }
        }));
        el.apptDetailModal.classList.remove('hidden');
      }

      async function loadAgenda() {
        el.agendaMonthPane.classList.toggle('hidden', state.agendaView !== 'month');
        el.agendaWeekPane.classList.toggle('hidden', state.agendaView !== 'week');
        el.agendaDayPane.classList.toggle('hidden', state.agendaView !== 'day');
        el.agendaListPane.classList.toggle('hidden', state.agendaView !== 'list');
        el.agendaCalNav.classList.toggle('hidden', state.agendaView === 'list');

        el.viewMonthBtn.classList.toggle('active', state.agendaView === 'month');
        el.viewWeekBtn.classList.toggle('active', state.agendaView === 'week');
        el.viewDayBtn.classList.toggle('active', state.agendaView === 'day');
        el.viewListBtn.classList.toggle('active', state.agendaView === 'list');

        var todayIso = getLocalTodayIso();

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

          var mData = await apiFetch('/api/panel/appointments?' + new URLSearchParams({ from: gridStartIso, to: gridEndIso }).toString());
          var byDate = {};
          (mData.appointments || []).forEach(function (a) {
            if (!byDate[a.dateIso]) byDate[a.dateIso] = [];
            byDate[a.dateIso].push(a);
          });
          state.monthByDate = byDate;

          if (!state.monthSelectedDateIso || state.monthSelectedDateIso < gridStartIso || state.monthSelectedDateIso > gridEndIso) {
            if (todayIso.slice(0, 7) === monthIso) {
              state.monthSelectedDateIso = todayIso;
            } else {
              state.monthSelectedDateIso = state.agendaCursorIso || firstOfMonth;
            }
          }

          el.monthGrid.textContent = '';
          for (var i = 0; i < totalCells; i += 1) {
            (function (cellIso) {
              var isOther = cellIso.slice(0, 7) !== monthIso;
              var isSelected = cellIso === state.monthSelectedDateIso;
              var cell = document.createElement('div');
              cell.className = 'month-cell' +
                (isOther ? ' other-month' : '') +
                (cellIso === todayIso ? ' today' : '') +
                (isSelected ? ' selected' : '');
              cell.setAttribute('data-date-iso', cellIso);
              cell.setAttribute('role', 'button');
              cell.setAttribute('tabindex', '0');
              cell.setAttribute('aria-selected', isSelected ? 'true' : 'false');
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
              dayBtn.title = 'Selecionar dia ' + formatDateBr(cellIso);
              dayBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                selectMonthDay(cellIso);
              });

              var addBtn = document.createElement('button');
              addBtn.type = 'button';
              addBtn.className = 'btn btn-secondary btn-sm month-add-btn';
              addBtn.style.padding = '1px 6px';
              addBtn.textContent = '+';
              addBtn.title = 'Nova consulta em ' + formatDateBr(cellIso);
              addBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openNewAppointmentScreen({ date: cellIso });
              });

              head.appendChild(dayBtn);
              head.appendChild(addBtn);
              cell.appendChild(head);

              var dayAppts = byDate[cellIso] || [];

              var desktopWrap = document.createElement('div');
              desktopWrap.className = 'month-cell-desktop';
              dayAppts.slice(0, 3).forEach(function (appt) {
                var pill = document.createElement('button');
                pill.type = 'button';
                pill.className = 'month-pill status-' + appt.status;
                if (appt.status !== 'CANCELLED') {
                  var paySt = appt.paymentStatus || 'PENDING';
                  var pDot = document.createElement('span');
                  pDot.className = 'pay-dot pay-dot-' + paySt;
                  pDot.setAttribute('aria-hidden', 'true');
                  pill.appendChild(pDot);
                  pill.title = appt.time + ' • ' + appt.patient.name + ' • Pagamento: ' + (PAYMENT_STATUS_LABELS[paySt] || 'Pendente');
                }
                var pillTxt = document.createElement('span');
                pillTxt.style.overflow = 'hidden';
                pillTxt.style.textOverflow = 'ellipsis';
                pillTxt.textContent = appt.time + ' ' + appt.patient.name;
                pill.appendChild(pillTxt);
                pill.addEventListener('click', function (ev) {
                  ev.stopPropagation();
                  openApptDetailModal(appt);
                });
                desktopWrap.appendChild(pill);
              });

              if (dayAppts.length > 3) {
                var more = document.createElement('button');
                more.type = 'button';
                more.className = 'month-more-btn';
                more.textContent = '+' + (dayAppts.length - 3) + ' mais';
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
              if (dayAppts.length > 0) {
                dayAppts.slice(0, 3).forEach(function (appt) {
                  var dot = document.createElement('span');
                  dot.className = 'month-dot status-' + appt.status;
                  dot.setAttribute('aria-hidden', 'true');
                  mobileInd.appendChild(dot);
                });
                var countBadge = document.createElement('span');
                countBadge.className = 'month-count-badge';
                countBadge.textContent = String(dayAppts.length);
                countBadge.title = dayAppts.length === 1 ? '1 sessão' : dayAppts.length + ' sessões';
                countBadge.setAttribute('aria-label', countBadge.title);
                mobileInd.appendChild(countBadge);
              }
              cell.appendChild(mobileInd);

              el.monthGrid.appendChild(cell);
            })(addDaysIso(gridStartIso, i));
          }
          renderMonthSelectedDayPanel();
          return;
        }

        if (state.agendaView === 'week') {
          var weekStart = getMondayIsoFromIso(state.agendaCursorIso);
          state.weekStartIso = weekStart;
          var weekEndIso = addDaysIso(weekStart, 6);
          el.calRangeLabel.textContent = formatDayMonth(weekStart) + ' a ' + formatDayMonth(weekEndIso);
          var wData = await apiFetch('/api/panel/appointments?' + new URLSearchParams({ from: weekStart, to: weekEndIso }).toString());

          el.weekGrid.textContent = '';
          for (var d = 0; d < 7; d += 1) {
            (function (dayOffset) {
              var dayIso = addDaysIso(weekStart, dayOffset);
              var col = document.createElement('div');
              col.className = 'week-col' + (dayIso === todayIso ? ' today' : '');

              var head = document.createElement('div');
              head.className = 'week-col-head';
              var lbl = document.createElement('span');
              lbl.textContent = WEEKDAYS_SHORT_MON[dayOffset] + ' ' + formatDayMonth(dayIso);
              var addDayBtn = document.createElement('button');
              addDayBtn.type = 'button';
              addDayBtn.className = 'btn btn-secondary btn-sm';
              addDayBtn.style.padding = '2px 7px';
              addDayBtn.textContent = '+';
              addDayBtn.title = 'Nova consulta em ' + formatDateBr(dayIso);
              addDayBtn.addEventListener('click', function () {
                openNewAppointmentScreen({ date: dayIso });
              });
              head.appendChild(lbl);
              head.appendChild(addDayBtn);
              col.appendChild(head);

              var body = document.createElement('div');
              body.className = 'week-col-body';
              var dayAppts = (wData.appointments || []).filter(function (a) { return a.dateIso === dayIso; });

              if (dayAppts.length === 0) {
                var none = document.createElement('div');
                none.className = 'item-meta';
                none.style.fontSize = '0.78rem';
                none.textContent = 'Livre';
                body.appendChild(none);
              } else {
                dayAppts.forEach(function (appt) {
                  var item = document.createElement('button');
                  item.type = 'button';
                  item.className = 'week-slot-card status-' + appt.status;
                  var t = document.createElement('div');
                  t.className = 'week-slot-time';
                  t.textContent = appt.time + (appt.endTime ? ' – ' + appt.endTime : '');
                  var n = document.createElement('div');
                  n.className = 'week-slot-name';
                  n.textContent = appt.patient.name;
                  var m = document.createElement('div');
                  m.className = 'week-slot-mod';
                  m.textContent = (appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online') + ' • ' + (STATUS_LABELS[appt.status] || appt.status);
                  item.appendChild(t);
                  item.appendChild(n);
                  item.appendChild(m);
                  var weekPayBadge = createPaymentBadge(appt);
                  if (weekPayBadge) {
                    var payRow = document.createElement('div');
                    payRow.className = 'week-slot-pay';
                    payRow.appendChild(weekPayBadge);
                    item.appendChild(payRow);
                  }
                  item.addEventListener('click', function () { openApptDetailModal(appt); });
                  body.appendChild(item);
                });
              }

              col.appendChild(body);
              el.weekGrid.appendChild(col);
            })(d);
          }
          return;
        }

        if (state.agendaView === 'day') {
          var targetDay = state.agendaCursorIso;
          el.calRangeLabel.textContent = formatFullDatePtFromIso(targetDay);
          var dData = await apiFetch('/api/panel/appointments?' + new URLSearchParams({ from: targetDay, to: targetDay }).toString());
          el.dayApptsList.textContent = '';

          var dayHeaderRow = document.createElement('div');
          dayHeaderRow.style.display = 'flex';
          dayHeaderRow.style.justifyContent = 'flex-end';
          var addDayConsultBtn = document.createElement('button');
          addDayConsultBtn.type = 'button';
          addDayConsultBtn.className = 'btn btn-primary btn-sm';
          addDayConsultBtn.textContent = '+ Nova consulta em ' + formatDateBr(targetDay);
          addDayConsultBtn.addEventListener('click', function () {
            openNewAppointmentScreen({ date: targetDay });
          });
          dayHeaderRow.appendChild(addDayConsultBtn);
          el.dayApptsList.appendChild(dayHeaderRow);

          if (!dData.appointments || dData.appointments.length === 0) {
            var emptyDay = document.createElement('div');
            emptyDay.className = 'empty';
            emptyDay.textContent = 'Nenhuma consulta agendada para este dia.';
            el.dayApptsList.appendChild(emptyDay);
            return;
          }
          dData.appointments.forEach(function (appt) {
            el.dayApptsList.appendChild(buildAppointmentCard(appt, loadAgenda));
          });
          return;
        }

        var qs = new URLSearchParams();
        if (el.filterStatus.value) qs.set('status', el.filterStatus.value);
        var fromIso = getDateIso(el.filterFrom);
        var toIso = getDateIso(el.filterTo);
        if (fromIso) qs.set('from', fromIso);
        if (toIso) qs.set('to', toIso);

        var listData = await apiFetch('/api/panel/appointments?' + qs.toString());
        el.apptsList.textContent = '';

        if (!listData.appointments || listData.appointments.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'empty';
          empty.textContent = 'Nenhuma consulta encontrada para este filtro.';
          el.apptsList.appendChild(empty);
          return;
        }

        listData.appointments.forEach(function (appt) {
          el.apptsList.appendChild(buildAppointmentCard(appt, loadAgenda));
        });
      }

      /* ---------- Tab: Pedidos de Agendamento ---------- */
      async function loadBookingRequests() {
        var data = await apiFetch('/api/panel/booking-requests');
        state.requests = data.requests || [];
        updatePendingBadges(state.requests.length);

        el.requestsList.textContent = '';
        if (state.requests.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'empty';
          empty.textContent = 'Nenhum pedido de agendamento pendente no momento.';
          el.requestsList.appendChild(empty);
          return;
        }

        state.requests.forEach(function (appt) {
          el.requestsList.appendChild(buildAppointmentCard(appt, async function (actionRes, actionKind) {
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
            await loadBookingRequests();
          }));
        });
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

              var startInput = document.createElement('input');
              startInput.type = 'time';
              startInput.value = normalizeTime(rule.startTime);
              function onStartChange() {
                rule.startTime = normalizeTime(startInput.value);
                state.rulesDirty = true;
                updateRulesDirtyBadge();
              }
              startInput.addEventListener('input', onStartChange);
              startInput.addEventListener('change', onStartChange);

              var sep = document.createElement('span');
              sep.textContent = 'até';

              var endInput = document.createElement('input');
              endInput.type = 'time';
              endInput.value = normalizeTime(rule.endTime);
              function onEndChange() {
                rule.endTime = normalizeTime(endInput.value);
                state.rulesDirty = true;
                updateRulesDirtyBadge();
              }
              endInput.addEventListener('input', onEndChange);
              endInput.addEventListener('change', onEndChange);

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

              row.appendChild(startInput);
              row.appendChild(sep);
              row.appendChild(endInput);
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
            ? ov.startTime + ' - ' + ov.endTime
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
          loadHolidays().catch(function () {});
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

      function initHolidaysYearOptions() {
        if (!el.holidaysYearSelect || el.holidaysYearSelect.options.length > 0) return;
        var baseYear = Number((getLocalTodayIso() || '').slice(0, 4)) || new Date().getFullYear();
        [baseYear, baseYear + 1].forEach(function (y) {
          var opt = document.createElement('option');
          opt.value = String(y);
          opt.textContent = String(y);
          el.holidaysYearSelect.appendChild(opt);
        });
        el.holidaysYearSelect.value = String(baseYear);
      }

      function renderHolidaysList(holidays) {
        if (!el.holidaysList) return;
        el.holidaysList.textContent = '';
        if (!holidays || holidays.length === 0) {
          el.holidaysList.appendChild(
            createEmptyState('Nenhum feriado encontrado', 'Tente atualizar a lista para este ano.')
          );
          return;
        }

        holidays.forEach(function (h) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';

          var title = document.createElement('div');
          title.className = 'item-title';

          var dateText = document.createElement('span');
          dateText.textContent = formatDateBr(h.date) + ' — ' + h.name;
          title.appendChild(dateText);

          var badge = document.createElement('span');
          if (h.isPast) {
            badge.className = 'pay-badge pay-badge-EXEMPT';
            badge.textContent = 'Passado';
          } else if (h.isOpen) {
            badge.className = 'badge';
            badge.textContent = 'Liberado';
          } else {
            badge.className = 'badge badge-warn';
            badge.textContent = 'Bloqueado por padrão';
          }
          title.appendChild(badge);

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          var metaParts = [];
          if (h.weekday) metaParts.push(h.weekday);
          if (h.isOpen) {
            if (h.customStartTime && h.customEndTime) {
              metaParts.push('Horário liberado: ' + h.customStartTime + ' às ' + h.customEndTime);
            } else {
              metaParts.push('Seguindo grade semanal normal');
            }
          } else if (!h.isPast) {
            metaParts.push('Sem agendamentos enquanto não for liberado');
          }
          meta.textContent = metaParts.join(' • ');

          main.appendChild(title);
          main.appendChild(meta);
          card.appendChild(main);

          if (!h.isPast) {
            var actions = document.createElement('div');
            actions.className = 'item-actions';

            if (h.isOpen) {
              var closeBtn = document.createElement('button');
              closeBtn.type = 'button';
              closeBtn.className = 'btn btn-secondary btn-sm';
              closeBtn.textContent = 'Voltar ao bloqueio';
              closeBtn.addEventListener('click', async function () {
                closeBtn.disabled = true;
                try {
                  await apiFetch('/api/panel/holidays/' + encodeURIComponent(h.date) + '/open', {
                    method: 'DELETE'
                  });
                  showAlert('Feriado ' + formatDateBr(h.date) + ' voltou ao bloqueio padrão.', 'ok');
                  await Promise.all([loadAvailability(), loadHolidays()]);
                } catch (err) {
                  showAlert(err.message, 'error');
                } finally {
                  closeBtn.disabled = false;
                }
              });
              actions.appendChild(closeBtn);
            } else {
              var openBtn = document.createElement('button');
              openBtn.type = 'button';
              openBtn.className = 'btn btn-primary btn-sm';
              openBtn.textContent = 'Liberar data';
              openBtn.addEventListener('click', async function () {
                openBtn.disabled = true;
                try {
                  var body = h.hasWeeklyRule ? {} : { startTime: '08:00', endTime: '18:00' };
                  await apiFetch('/api/panel/holidays/' + encodeURIComponent(h.date) + '/open', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                  });
                  showAlert('Data ' + formatDateBr(h.date) + ' liberada para agendamentos.', 'ok');
                  await Promise.all([loadAvailability(), loadHolidays()]);
                } catch (err) {
                  showAlert(err.message, 'error');
                } finally {
                  openBtn.disabled = false;
                }
              });
              actions.appendChild(openBtn);
            }

            card.appendChild(actions);
          }

          el.holidaysList.appendChild(card);
        });
      }

      async function loadHolidays() {
        initHolidaysYearOptions();
        var yearVal = el.holidaysYearSelect ? Number(el.holidaysYearSelect.value) : new Date().getFullYear();
        var data = await apiFetch('/api/panel/holidays?year=' + encodeURIComponent(String(yearVal)));
        renderHolidaysList(data.holidays || []);
      }

      async function loadAvailability() {
        var data = await apiFetch('/api/panel/availability');
        state.savedRules = cloneList(data.rules || []);
        state.rules = cloneList(data.rules || []);
        state.savedOverrides = cloneList(data.overrides || []);
        state.overrides = cloneList(data.overrides || []);
        state.rulesDirty = false;
        renderAvailabilityEditor();
        await loadHolidays().catch(function () {});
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

      function renderPatientsTable(patients) {
        var list = patients || state.patients || [];
        var activeCols = PATIENT_COLS.filter(function (c) {
          return state.patientCols[c.key] !== false;
        });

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
          nameStrong.style.fontWeight = '700';
          nameStrong.textContent = p.name;
          nameWrap.appendChild(nameStrong);
          if (p.socialName) {
            var sn = document.createElement('div');
            sn.className = 'item-meta';
            sn.style.fontSize = '0.76rem';
            sn.textContent = 'Nome social: ' + p.socialName;
            nameWrap.appendChild(sn);
          }

          cell.appendChild(av);
          cell.appendChild(nameWrap);
          tdPatient.appendChild(cell);
          tr.appendChild(tdPatient);

          activeCols.forEach(function (c) {
            var td = document.createElement('td');
            if (c.key === 'status') {
              var stBadge = document.createElement('span');
              stBadge.className = p.status === 'INACTIVE' ? 'status-pill' : 'status-pill status-CONFIRMED';
              stBadge.textContent = p.status === 'INACTIVE' ? 'Inativo' : 'Ativo';
              td.appendChild(stBadge);
            } else if (c.key === 'age') {
              td.textContent = formatAgeLabel(p.birthDate);
            } else if (c.key === 'email') {
              td.textContent = p.email || '—';
            } else if (c.key === 'phone') {
              td.textContent = formatBrPhone(extractBrPhoneDigits(p.phone));
              td.style.whiteSpace = 'nowrap';
            } else if (c.key === 'group') {
              td.textContent = GROUP_LABELS[p.patientGroup] || 'Adulto';
            } else if (c.key === 'tags') {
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
              var count = typeof p.sessionsCount === 'number' ? p.sessionsCount : (p.appointmentsCount || 0);
              td.textContent = String(count);
              td.style.fontWeight = '700';
            } else if (c.key === 'plan') {
              td.textContent = PLAN_LABELS[p.billingPlan] || 'Por sessão';
            }
            tr.appendChild(td);
          });

          el.patientsTbody.appendChild(tr);
        });
      }

      async function loadPatients(queryText) {
        var params = new URLSearchParams();
        var q = queryText !== undefined ? queryText : el.patientSearch.value.trim();
        var st = el.patientFilterStatus.value;
        var grp = el.patientFilterGroup.value;
        if (q) params.set('q', q);
        if (st) params.set('status', st);
        if (grp) params.set('group', grp);
        var qs = params.toString();
        var data = await apiFetch('/api/panel/patients' + (qs ? '?' + qs : ''));
        state.patients = data.patients || [];
        var n = state.patients.length;
        el.patientsTotalBadge.textContent = n + (n === 1 ? ' paciente' : ' pacientes');
        syncPatientColsCheckboxes();
        renderPatientsTable(state.patients);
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
          loadPatientEvolutions().catch(function (e) { showAlert(e.message, 'error'); });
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
        el.pfExportBtn.classList.add('hidden');
        el.pfSaveTopBtn.textContent = 'Cadastrar paciente';
        el.pfSaveBtn.textContent = 'Cadastrar paciente';
        el.pfStatus.value = 'ACTIVE';
        el.pfGroup.value = 'ADULT';
        el.pfPlan.value = 'PER_SESSION';
        el.pfSendReminders.checked = true;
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

        el.pfMod.value = p.preferredModality || '';
        el.pfPlan.value = p.billingPlan || 'PER_SESSION';
        el.pfCustomPrice.value = formatCentsToInput(p.customSessionPriceCents);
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
            el.pfSessionsList.appendChild(buildAppointmentCard(appt, async function () {
              await openPatientProfile(p.id, 'sessions');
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
          var ageNum = calculateAgeFromIso(p.birthDate);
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
          opt.textContent = formatDateBr(appt.dateIso) + ' às ' + appt.time + ' • ' + (STATUS_LABELS[appt.status] || appt.status);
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

      function openEvolutionForm(evo) {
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
          setDateIso(el.recEvoDate, getLocalTodayIso(), false);
          el.recEvoAppt.value = '';
          el.recEvoTitle.value = '';
          el.recEvoContent.value = '';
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
        if (state.docTemplatesLoaded && !forceReload) {
          renderDocumentTemplatesList();
          return;
        }
        var data = await apiFetch('/api/panel/document-templates');
        state.docTemplates = data.templates || [];
        state.docTemplatesLoaded = true;
        renderDocumentTemplatesList();
      }

      function renderDocumentTemplatesList() {
        el.docTplList.textContent = '';
        if (!state.docTemplates || state.docTemplates.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'empty';
          empty.textContent = 'Nenhum modelo cadastrado.';
          el.docTplList.appendChild(empty);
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
      async function loadFinance() {
        var monthIso = state.financeMonth || getLocalTodayIso().slice(0, 7);
        state.financeMonth = monthIso;
        var mParts = monthIso.split('-');
        el.finMonthLabel.textContent = MONTHS_PT[Number(mParts[1]) - 1] + ' de ' + mParts[0];

        var qs = new URLSearchParams({
          month: monthIso,
          paymentStatus: el.finFilterStatus.value || 'ALL'
        });
        var data = await apiFetch('/api/panel/finance?' + qs.toString());
        el.finReceived.textContent = formatBrlFromCents(data.summary.receivedCents);
        el.finPending.textContent = formatBrlFromCents(data.summary.pendingCents);
        el.finOverdue.textContent = formatBrlFromCents(data.summary.overdueCents);

        state.financeItems = data.items || [];
        el.finTbody.textContent = '';
        if (state.financeItems.length === 0) {
          el.finEmpty.classList.remove('hidden');
          return;
        }
        el.finEmpty.classList.add('hidden');

        state.financeItems.forEach(function (item) {
          var tr = document.createElement('tr');
          tr.style.cursor = 'default';

          var tdPat = document.createElement('td');
          var patName = document.createElement('div');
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
          tdDate.textContent = formatDateBr(item.dateIso) + ' às ' + item.time;
          tdDate.style.whiteSpace = 'nowrap';
          tr.appendChild(tdDate);

          var tdVal = document.createElement('td');
          tdVal.style.fontWeight = '700';
          tdVal.style.whiteSpace = 'nowrap';
          tdVal.textContent = item.priceCents !== null && item.priceCents !== undefined ? formatBrlFromCents(item.priceCents) : 'Sem valor';
          tr.appendChild(tdVal);

          var tdStatus = document.createElement('td');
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
            exBtn.className = 'btn btn-warn btn-sm';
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
      }

      async function openPixChargeModal(item) {
        showBoxError(el.pxError, '');
        el.pxSuccess.className = 'alert alert-ok';
        el.pxSuccess.textContent = '';
        var data = await apiFetch('/api/panel/appointments/' + encodeURIComponent(item.id) + '/pix', {
          method: 'POST'
        });
        state.pixCurrentApptId = item.id;
        el.pxSummary.textContent = item.patient.name + ' • ' + formatDateBr(item.dateIso) + ' às ' + item.time + ' • ' + data.amountFormatted;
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
        el.paySummary.textContent = item.patient.name + ' • ' + formatDateBr(item.dateIso) + ' às ' + item.time + ' (' + priceText + ')';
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
          dateTimeLabel: formatDateBr(item.dateIso) + ' às ' + item.time,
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
        el.rcSessionDate.textContent = formatDateBr(item.dateIso) + ' às ' + item.time;
        el.rcAmount.textContent = item.priceCents !== null && item.priceCents !== undefined ? formatBrlFromCents(item.priceCents) : 'R$ 0,00';
        el.rcMethod.textContent = item.paymentMethod ? (PAYMENT_METHOD_LABELS[item.paymentMethod] || item.paymentMethod) : 'Não informado';
        el.rcPaidAt.textContent = item.paidAt ? formatDateBr(item.paidAt.slice(0, 10)) : formatDateBr(getLocalTodayIso());
        el.receiptModal.classList.remove('hidden');
      }

      /* ---------- Navegação de abas ---------- */
      function switchTab(tabName, skipAutoInit) {
        state.activeTab = tabName;
        toggleMobileSidebar(false);
        var activeNavTab = tabName === 'patient-form' ? 'patients' : tabName;
        document.querySelectorAll('.nav-item').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-tab') === activeNavTab);
        });
        ['overview', 'new-appointment', 'agenda', 'requests', 'patients', 'finance', 'patient-form', 'availability', 'settings'].forEach(function (name) {
          document.getElementById('tab-' + name).classList.toggle('hidden', name !== tabName);
        });

        if (tabName === 'overview') loadOverview().catch(function (e) { showAlert(e.message, 'error'); });
        if (tabName === 'new-appointment' && !skipAutoInit) openNewAppointmentScreen();
        if (tabName === 'agenda') loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
        if (tabName === 'requests') {
          el.requestsWaBanner.classList.remove('visible');
          loadBookingRequests().catch(function (e) { showAlert(e.message, 'error'); });
        }
        if (tabName === 'patients') loadPatients().catch(function (e) { showAlert(e.message, 'error'); });
        if (tabName === 'finance') loadFinance().catch(function (e) { showAlert(e.message, 'error'); });
        if (tabName === 'availability') loadAvailability().catch(function (e) { showAlert(e.message, 'error'); });
        if (tabName === 'settings') {
          loadGoogleCalendarsSettings().catch(function () {});
          if (state.settingsPane === 'documents') {
            loadDocumentTemplates().catch(function (e) { showAlert(e.message, 'error'); });
          }
        }
      }

      document.querySelectorAll('.nav-item').forEach(function (btn) {
        btn.addEventListener('click', function () {
          showAlert('');
          switchTab(btn.getAttribute('data-tab'));
        });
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

      el.logoutBtn.addEventListener('click', async function () {
        try {
          var res = await fetch('/auth/logout', { method: 'POST' });
          if (!res.ok) throw new Error('Não foi possível encerrar a sessão.');
          window.location.href = '/painel';
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Erro ao sair do painel.', 'error');
        }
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
      el.ovwRefreshBtn.addEventListener('click', function () { loadOverview().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.refreshApptsBtn.addEventListener('click', function () { loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.refreshRequestsBtn.addEventListener('click', function () { loadBookingRequests().catch(function (e) { showAlert(e.message, 'error'); }); });

      /* ---------- Agenda Views & Nav ---------- */
      el.viewMonthBtn.addEventListener('click', function () { state.agendaView = 'month'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewWeekBtn.addEventListener('click', function () { state.agendaView = 'week'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewDayBtn.addEventListener('click', function () { state.agendaView = 'day'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewListBtn.addEventListener('click', function () { state.agendaView = 'list'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });

      el.calTodayBtn.addEventListener('click', function () {
        var today = getLocalTodayIso();
        state.agendaCursorIso = today;
        if (state.agendaView === 'month') {
          state.monthSelectedDateIso = today;
        }
        loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.calPrevBtn.addEventListener('click', function () {
        if (state.agendaView === 'month') {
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
        if (state.agendaView === 'month') {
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
      el.ncStart.addEventListener('input', function () {
        var sm = toMins(el.ncStart.value);
        if (sm !== null) {
          el.ncEnd.value = minsToTime(sm + state.ncDurationMinutes);
        }
        updateNewConsultationSummary();
      });
      el.ncEnd.addEventListener('input', function () {
        var sm = toMins(el.ncStart.value);
        var em = toMins(el.ncEnd.value);
        if (sm !== null && em !== null && em > sm) {
          state.ncDurationMinutes = em - sm;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', Number(b.getAttribute('data-dur')) === state.ncDurationMinutes);
          });
        }
        updateNewConsultationSummary();
      });
      document.querySelectorAll('.dur-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var dur = Number(btn.getAttribute('data-dur'));
          state.ncDurationMinutes = dur;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          var sm = toMins(el.ncStart.value);
          if (sm !== null) {
            el.ncEnd.value = minsToTime(sm + dur);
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
        var startVal = normalizeTime(el.ncStart.value);
        var endVal = normalizeTime(el.ncEnd.value);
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

        el.ncSubmitBtn.disabled = true;
        try {
          await apiFetch('/api/panel/appointments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          apiFetch('/api/panel/patients').then(function (d) { state.patients = d.patients || []; }).catch(function () {});
          state.agendaCursorIso = dateIso;
          showAlert('Consulta agendada com sucesso.', 'ok');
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
          a.download = 'dados-paciente-' + safeSlug + '-' + datePart + '.json';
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
          preferredModality: el.pfMod.value || null,
          billingPlan: el.pfPlan.value,
          customSessionPriceCents: parseBrlInputToCents(el.pfCustomPrice.value),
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
        loadFinance().catch(function (e) { showAlert(e.message, 'error'); });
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

        var startTime = normalizeTime(el.ovStart.value) || null;
        var endTime = normalizeTime(el.ovEnd.value) || null;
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
            el.ovStart.value = '';
            el.ovEnd.value = '';
            el.ovReason.value = '';
          }
        } finally {
          el.addOverrideBtn.disabled = false;
        }
      });

      async function saveWeeklyRules() {
        showAlert('');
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
          loadHolidays().catch(function (e) { showAlert(e.message, 'error'); });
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

      el.cfgSlug.addEventListener('input', updateSettingsLinkPreview);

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
        loadGoogleCalendarsSettings();
      });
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
        var slugVal = el.cfgSlug.value.trim().toLowerCase();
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

      async function init() {
        state.agendaCursorIso = getLocalTodayIso();
        state.weekStartIso = getMondayIsoFromIso(state.agendaCursorIso);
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
          await loadOverview();
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Erro ao carregar visão geral do painel.', 'error');
        }
      }

      init();
    })();
  </script>
</body>
</html>`;
}
