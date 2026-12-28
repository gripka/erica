import { DEFENSE_LAYERS } from './briefing.data';

export function renderBriefingCss(): string {
  return `/* VernaPsi — Resumo Técnico de Segurança (Temporário) */
:root {
  color-scheme: light only;
  --bg: #f8f7f3;
  --surface: #ffffff;
  --surface-muted: #f3f1ea;
  --surface-soft: #faf9f5;
  --surface-hover: #f4f7f5;
  --text: #12231b;
  --muted: #4f6157;
  --border: rgba(24, 24, 27, 0.08);
  --border-strip: rgba(24, 24, 27, 0.09);
  --divider: rgba(24, 24, 27, 0.07);
  --border-ctrl: rgba(24, 24, 27, 0.14);
  --border-ctrl-hover: rgba(24, 24, 27, 0.24);
  --primary: #134a31;
  --primary-hover: #0d3623;
  --primary-soft: #e8f1ec;
  --primary-border: #bfd8ca;
  --teal: #0f766e;
  --teal-soft: #e6f4f2;
  --indigo: #335c81;
  --indigo-soft: #edf3f8;
  --amber: #b45309;
  --amber-soft: #fef3c7;
  --coral: #b91c1c;
  --coral-soft: #fee2e2;
  --critical: #991b1b;
  --critical-soft: #fee2e2;
  --tip-bg: #18181b;
  --tip-fg: #f4f4f5;
  --radius-card: 14px;
  --radius-ctrl: 10px;
  --radius-inner: 7px;
  --focus-ring: 0 0 0 3px rgba(19, 74, 49, 0.18);
  --font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --topbar-h: 59px;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  background: var(--bg);
  scrollbar-gutter: stable;
  scroll-behavior: smooth;
}

body {
  margin: 0;
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  overflow-x: clip;
}

::selection {
  background: var(--primary-soft);
  color: var(--primary);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.mono {
  font-family: var(--font-mono);
  font-size: 12px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

/* Topbar full-bleed */
.bf-topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  width: 100%;
  background: rgba(248, 247, 243, 0.96);
  border-bottom: 1px solid var(--border);
}

.bf-topbar-inner {
  max-width: 1560px;
  min-height: 58px;
  margin-inline: auto;
  padding: 10px clamp(16px, 2.5vw, 40px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.bf-brand-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}

.bf-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 15px;
  letter-spacing: -0.02em;
  color: var(--primary);
}

.bf-brand-icon {
  display: block;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  object-fit: contain;
  flex-shrink: 0;
}

.bf-sep {
  color: rgba(24, 24, 27, 0.24);
  user-select: none;
}

.bf-breadcrumb {
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
}

.bf-temp-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  background: var(--surface-muted);
  border: 1px solid var(--border-ctrl);
  color: var(--text);
  white-space: nowrap;
}

.bf-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bf-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--primary-soft);
  border: 1px solid var(--primary-border);
  color: var(--primary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.bf-live-pill.is-error {
  background: var(--coral-soft);
  border-color: rgba(185, 28, 28, 0.25);
  color: var(--coral);
}

.bf-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: currentColor;
  flex-shrink: 0;
}

.bf-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border-radius: var(--radius-ctrl);
  border: 1px solid var(--border-ctrl);
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.bf-btn:hover {
  border-color: var(--border-ctrl-hover);
  background: var(--surface-muted);
}

.bf-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

.bf-btn-primary {
  background: var(--primary);
  border-color: var(--primary);
  color: #f8f7f3;
}

.bf-btn-primary:hover {
  background: var(--primary-hover);
  border-color: var(--primary-hover);
}

.is-refreshing {
  opacity: 0.56;
  transition: opacity 160ms ease;
}

/* Main Container */
.bf-main {
  max-width: 1560px;
  margin-inline: auto;
  padding: 24px clamp(16px, 2.5vw, 40px) 48px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Page header */
.bf-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.bf-head h1 {
  margin: 0;
  font-size: clamp(22px, 2.15vw, 28px);
  font-weight: 700;
  letter-spacing: -0.028em;
  line-height: 1.2;
  color: var(--text);
}

.bf-head p {
  margin: 6px 0 0;
  color: var(--muted);
  font-size: 14px;
  max-width: 74ch;
}

.bf-head-meta {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
}

/* Base Card */
.bf-card {
  background: var(--surface);
  border: 1px solid var(--border-strip);
  border-radius: var(--radius-card);
  padding: 20px 22px;
  min-width: 0;
}

.bf-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.bf-card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--text);
}

.bf-card-sub {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: var(--muted);
}

/* Block 1: Single Horizontal KPI Strip */
.bf-kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  background: var(--surface);
  border: 1px solid var(--border-strip);
  border-radius: var(--radius-card);
}

.bf-kpi-cell {
  padding: 18px 22px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
}

.bf-kpi-cell + .bf-kpi-cell {
  border-left: 1px solid var(--divider);
}

.bf-kpi-label-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.bf-kpi-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--muted);
}

.bf-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--primary);
  flex-shrink: 0;
}

.bf-status-dot.is-error {
  background: var(--coral);
}

.bf-kpi-value {
  font-size: 29px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.08;
  color: var(--text);
}

.bf-kpi-value span {
  font-size: 15px;
  font-weight: 500;
  color: var(--muted);
}

.print-only {
  display: none;
}

.bf-kpi-value .bf-kpi-latency-num {
  font-size: 29px;
  font-weight: 700;
  color: var(--text);
}

.bf-kpi-status-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 22px;
  line-height: 1.2;
}

.bf-kpi-status-text {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text);
}

.bf-print-layers {
  border-top: 1px solid var(--divider);
  padding-top: 10px;
  margin-top: 4px;
}

.bf-print-layer-row {
  display: grid;
  grid-template-columns: 122px minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--divider);
  font-size: 8.2pt;
  line-height: 1.35;
}

.bf-print-layer-row:last-child {
  border-bottom: 0;
}

.bf-print-layer-name {
  font-weight: 700;
  color: var(--primary);
  white-space: nowrap;
}

.bf-print-layer-col {
  color: var(--text);
}

.bf-print-table-label {
  font-size: 8.5pt;
  font-weight: 600;
  color: var(--muted);
  margin: 0 0 6px;
}

.bf-kpi-note {
  font-size: 12px;
  line-height: 1.45;
  color: var(--muted);
}

.bf-coverage-trigger {
  appearance: none;
  align-self: flex-start;
  margin-top: 2px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--primary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.bf-coverage-trigger:hover {
  color: var(--primary-hover);
}

/* Coverage modal */
.bf-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(18, 35, 27, 0.36);
}

.bf-modal-backdrop[hidden] {
  display: none;
}

.bf-modal-card {
  width: 100%;
  max-width: 720px;
  max-height: min(84vh, 760px);
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--border-ctrl);
  border-radius: var(--radius-card);
  box-shadow: 0 18px 40px rgba(18, 35, 27, 0.14);
  overflow: hidden;
}

.bf-modal-head {
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--divider);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.bf-modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text);
}

.bf-modal-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: var(--muted);
}

.bf-modal-close {
  appearance: none;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--border-ctrl);
  background: var(--surface);
  color: var(--muted);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
}

.bf-modal-close:hover {
  background: var(--surface-muted);
  color: var(--text);
}

.bf-cov-layers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid var(--divider);
  background: var(--surface-soft);
}

.bf-cov-layer-box {
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bf-cov-layer-box + .bf-cov-layer-box {
  border-left: 1px solid var(--divider);
}

.bf-cov-layer-k {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--muted);
}

.bf-cov-layer-v {
  font-size: 17px;
  font-weight: 700;
  color: var(--primary);
}

.bf-cov-layer-s {
  font-size: 11.5px;
  color: var(--muted);
}

.bf-cov-list {
  overflow-y: auto;
  padding: 4px 20px 16px;
}

.bf-cov-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--divider);
}

.bf-cov-row:last-child {
  border-bottom: 0;
}

.bf-cov-main {
  min-width: 0;
  flex: 1 1 auto;
}

.bf-cov-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bf-cov-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
}

.bf-cov-desc {
  margin: 3px 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--muted);
}

.bf-cov-nums {
  flex-shrink: 0;
  text-align: right;
  display: flex;
  flex-direction: column;
  gap: 1px;
  white-space: nowrap;
}

.bf-cov-nums strong {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--primary);
}

.bf-cov-nums span {
  font-size: 11.5px;
  color: var(--muted);
}

@media (max-width: 600px) {
  .bf-cov-layers {
    grid-template-columns: 1fr;
  }
  .bf-cov-layer-box + .bf-cov-layer-box {
    border-left: 0;
    border-top: 1px solid var(--divider);
  }
  .bf-cov-row {
    flex-direction: column;
    gap: 6px;
  }
  .bf-cov-nums {
    text-align: left;
    flex-direction: row;
    gap: 8px;
    align-items: baseline;
  }
}

/* Interactive 18-bar vertical meter with pure CSS dark tooltips */
.bf-seg-bar {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  margin-top: 2px;
}

.bf-seg-btn {
  appearance: none;
  position: relative;
  border: 0;
  padding: 0;
  flex: 1 1 0;
  max-width: 7px;
  height: 22px;
  border-radius: 2px;
  background: var(--primary);
  cursor: pointer;
  transition: transform 120ms ease, filter 120ms ease;
}

.bf-seg-btn.is-kept {
  background: var(--amber);
}

.bf-seg-btn:hover,
.bf-seg-btn:focus-visible {
  transform: translateY(-1px);
  filter: brightness(1.08);
  z-index: 20;
}

.bf-tip {
  pointer-events: none;
  position: absolute;
  bottom: calc(100% + 9px);
  left: 50%;
  transform: translateX(-50%) translateY(4px);
  width: max-content;
  max-width: 260px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--tip-bg);
  color: var(--tip-fg);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.38;
  text-align: left;
  opacity: 0;
  visibility: hidden;
  transition: opacity 120ms ease, transform 120ms ease, visibility 120ms ease;
  z-index: 40;
}

.bf-tip strong {
  display: block;
  font-weight: 600;
  color: #ffffff;
  margin-bottom: 2px;
}

.bf-seg-btn:nth-child(-n+4) .bf-tip {
  left: 0;
  transform: translateX(0) translateY(4px);
}

.bf-seg-btn:nth-last-child(-n+4) .bf-tip {
  left: auto;
  right: 0;
  transform: translateX(0) translateY(4px);
}

.bf-seg-btn:hover .bf-tip,
.bf-seg-btn:focus-visible .bf-tip {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0);
}

.bf-seg-btn:nth-child(-n+4):hover .bf-tip,
.bf-seg-btn:nth-child(-n+4):focus-visible .bf-tip,
.bf-seg-btn:nth-last-child(-n+4):hover .bf-tip,
.bf-seg-btn:nth-last-child(-n+4):focus-visible .bf-tip {
  transform: translateX(0) translateY(0);
}

.bf-seg-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  color: var(--muted);
  flex-wrap: wrap;
}

.bf-swatch {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.bf-swatch::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: var(--primary);
}

.bf-swatch.is-kept::before {
  background: var(--amber);
}

/* Live telemetry mini rows */
.bf-tele-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 12px;
}

.bf-tele-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.bf-tele-k {
  font-size: 11px;
  color: var(--muted);
}

.bf-tele-v {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bf-tele-flags {
  margin-top: 2px;
  padding-top: 8px;
  border-top: 1px solid var(--divider);
  font-size: 11px;
  line-height: 1.4;
  color: var(--muted);
}

/* Block 2 & 4 Grids */
.bf-split-wide {
  display: grid;
  grid-template-columns: minmax(0, 1.32fr) minmax(0, 1fr);
  gap: 16px;
  align-items: stretch;
}

.bf-split-even {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

/* 5-step request flow */
.bf-layers-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
  position: relative;
  margin-bottom: 18px;
}

.bf-layer-btn {
  appearance: none;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 4px;
  padding: 12px 13px;
  border-radius: 8px;
  border: 1px solid rgba(24, 24, 27, 0.11);
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  cursor: pointer;
  min-width: 0;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.bf-layer-btn:not(:last-child)::after {
  content: '';
  position: absolute;
  top: 50%;
  right: -16px;
  width: 16px;
  height: 1px;
  background: rgba(24, 24, 27, 0.2);
  pointer-events: none;
}

.bf-layer-btn:not(:last-child)::before {
  content: '';
  position: absolute;
  top: calc(50% - 3px);
  right: -13px;
  width: 6px;
  height: 6px;
  border-top: 1px solid rgba(24, 24, 27, 0.3);
  border-right: 1px solid rgba(24, 24, 27, 0.3);
  transform: rotate(45deg);
  pointer-events: none;
}

.bf-layer-btn:hover {
  border-color: rgba(24, 24, 27, 0.24);
  background: var(--surface-soft);
}

.bf-layer-btn[aria-selected='true'] {
  background: #f3f7f4;
  border: 1px solid var(--primary);
}

.bf-layer-num {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: #6b7a72;
}

.bf-layer-btn[aria-selected='true'] .bf-layer-num {
  color: var(--primary);
  font-weight: 700;
}

.bf-layer-btn[aria-selected='true'] .bf-layer-num::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 1px;
  background: var(--primary);
  flex-shrink: 0;
}

.bf-layer-name {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--text);
}

.bf-layer-sub {
  font-size: 11px;
  line-height: 1.35;
  color: var(--muted);
}

/* Inspector panel */
.bf-inspector {
  border-top: 1px solid var(--divider);
  padding-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.bf-inspector-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.bf-inspector-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--primary);
}

.bf-inspector-summary {
  font-size: 12px;
  color: var(--muted);
}

.bf-inspector-cols {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.bf-insp-col h4 {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
}

.bf-insp-col ul {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  color: var(--muted);
  line-height: 1.45;
}

.bf-insp-col li::marker {
  color: var(--primary);
}

/* Interactive Stacked Chart by Front */
.bf-chart-legend {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 11.5px;
  color: var(--muted);
}

.bf-chart-key {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.bf-chart-key::before {
  content: '';
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: var(--primary);
}

.bf-chart-key.is-kept::before {
  background: var(--amber);
}

.bf-front-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.bf-front-row {
  appearance: none;
  position: relative;
  width: 100%;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 9px;
  padding: 9px 10px;
  display: grid;
  grid-template-columns: 162px minmax(0, 1fr) 48px;
  align-items: center;
  gap: 12px;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.bf-front-row:hover {
  background: var(--surface-hover);
}

.bf-front-row.is-active {
  background: var(--primary-soft);
  border-color: var(--primary-border);
}

.bf-front-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
}

.bf-front-svg {
  display: block;
  width: 100%;
  height: 14px;
  border-radius: 3px;
}

.bf-front-val {
  font-size: 12px;
  font-weight: 700;
  color: var(--primary);
  text-align: right;
  white-space: nowrap;
}

.bf-front-tip {
  pointer-events: none;
  position: absolute;
  bottom: calc(100% + 6px);
  right: 10px;
  width: max-content;
  max-width: 290px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--tip-bg);
  color: var(--tip-fg);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.35;
  opacity: 0;
  visibility: hidden;
  transform: translateY(4px);
  transition: opacity 120ms ease, transform 120ms ease, visibility 120ms ease;
  z-index: 35;
}

.bf-front-row:hover .bf-front-tip,
.bf-front-row:focus-visible .bf-front-tip {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

.bf-chart-axis {
  display: grid;
  grid-template-columns: 162px minmax(0, 1fr) 48px;
  gap: 12px;
  padding: 2px 10px 0;
  font-size: 10.5px;
  color: #6b7a72;
}

.bf-axis-ticks {
  display: flex;
  justify-content: space-between;
}

/* Course applications */
.bf-courses {
  margin-top: 16px;
  border-top: 1px solid var(--divider);
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.bf-courses-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text);
}

.bf-course-row {
  display: grid;
  grid-template-columns: 175px minmax(0, 1fr);
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid rgba(24, 24, 27, 0.05);
  font-size: 12.5px;
  line-height: 1.45;
}

.bf-course-row:first-of-type {
  border-top: 0;
  padding-top: 0;
}

.bf-course-name {
  font-weight: 600;
  color: var(--primary);
}

.bf-course-desc {
  color: var(--muted);
}

/* Block 3: Priority Criteria Toggle & Legend + Filter Bar + Inline Search + Sticky Table */
.bf-criteria-toggle {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid var(--border-ctrl);
  background: var(--surface);
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 120ms ease, color 120ms ease, background-color 120ms ease;
}

.bf-criteria-toggle:hover {
  border-color: var(--border-ctrl-hover);
  color: var(--text);
  background: var(--surface-soft);
}

.bf-criteria-toggle[aria-expanded='true'] {
  background: var(--surface-soft);
  border-color: var(--primary-border);
  color: var(--primary);
}

.bf-criteria-box {
  background: var(--surface-soft);
  border: 1px solid rgba(24, 24, 27, 0.07);
  border-radius: 8px;
  padding: 12px 14px;
  margin-bottom: 14px;
}

.bf-criteria-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--muted);
  margin: 0 0 9px;
}

.bf-criteria-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 16px;
}

.bf-criteria-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--muted);
}

.bf-filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.bf-filters-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.bf-search {
  appearance: none;
  height: 34px;
  width: 240px;
  max-width: 100%;
  padding: 0 12px;
  border-radius: var(--radius-ctrl);
  border: 1px solid var(--border-ctrl);
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 12.5px;
  transition: border-color 140ms ease;
}

.bf-search::placeholder {
  color: #6b7a72;
}

.bf-search:hover {
  border-color: var(--border-ctrl-hover);
}

.bf-tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-bottom: 1px solid rgba(24, 24, 27, 0.09);
  flex-wrap: wrap;
}

.bf-tab-btn {
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: color 120ms ease;
}

.bf-tab-btn:hover {
  color: var(--text);
}

.bf-tab-btn.is-active {
  color: var(--primary);
}

.bf-tab-btn.is-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: var(--primary);
}

.bf-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--surface-muted);
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
}

.bf-tab-btn.is-active .bf-tab-count {
  background: var(--primary-soft);
  color: var(--primary);
}

.bf-chip-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.bf-chip {
  appearance: none;
  border: 1px solid var(--border-ctrl);
  background: var(--surface);
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.bf-chip:hover {
  color: var(--text);
  border-color: var(--border-ctrl-hover);
}

.bf-chip.is-active {
  background: var(--primary-soft);
  border-color: var(--primary-border);
  color: var(--primary);
}

.bf-filter-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  min-height: 24px;
}

.bf-filter-meta-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.bf-filter-status {
  font-size: 12px;
  color: var(--muted);
}

.bf-clear-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--primary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 6px;
  cursor: pointer;
}

.bf-clear-btn:hover {
  background: var(--primary-soft);
}

.bf-table-wrap {
  width: 100%;
  overflow-x: clip;
}

.bf-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  text-align: left;
}

.bf-table thead th {
  position: sticky;
  top: var(--topbar-h);
  z-index: 10;
  background: var(--surface-soft);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--muted);
  padding: 10px 11px;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border-ctrl);
  white-space: nowrap;
}

.bf-table td {
  padding: 11px 11px;
  border-bottom: 1px solid var(--divider);
  border-radius: 0;
  vertical-align: top;
  line-height: 1.45;
  color: var(--text);
  transition: background-color 120ms ease, box-shadow 120ms ease;
}

.bf-table td.bf-col-id {
  white-space: nowrap;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
}

.bf-table tbody tr {
  scroll-margin-top: 120px;
}

.bf-table tbody tr:last-child td {
  border-bottom: 0;
}

.bf-table tbody tr[hidden] {
  display: none;
}

.bf-table tbody tr.bf-finding-row:hover td {
  background: var(--surface-hover);
}

.bf-table tbody tr.bf-finding-row:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--primary);
}

.bf-table tbody tr.bf-finding-row[data-status='kept_as_is']:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--amber);
}

@keyframes bfRowFlash {
  0% { background: #d9ece2; }
  70% { background: #eaf4ee; }
  100% { background: transparent; }
}

.bf-table tbody tr.is-flash td {
  animation: bfRowFlash 1.4s ease;
}

.bf-empty-cell {
  text-align: center;
  padding: 28px 16px !important;
  color: var(--muted) !important;
  font-size: 13px;
}

.bf-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.bf-pill-critical {
  background: var(--critical-soft);
  color: var(--critical);
}

.bf-pill-high {
  background: var(--coral-soft);
  color: var(--coral);
}

.bf-pill-medium {
  background: var(--amber-soft);
  color: var(--amber);
}

.bf-pill-low {
  background: var(--indigo-soft);
  color: var(--indigo);
}

.bf-pill-front {
  background: var(--surface-muted);
  color: var(--text);
  border: 1px solid var(--border);
}

.bf-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid rgba(24, 24, 27, 0.12);
  color: #27272a;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.bf-status-badge::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--primary);
  flex-shrink: 0;
}

.bf-status-badge.is-kept::before {
  background: var(--amber);
}

/* Block 4: Rule tests + Editorial deferred notes (no nested cards) */
.bf-vector-list {
  display: flex;
  flex-direction: column;
}

.bf-vector-item {
  border-bottom: 1px solid var(--divider);
}

.bf-vector-item:last-child {
  border-bottom: 0;
}

.bf-vector-btn {
  appearance: none;
  width: calc(100% + 20px);
  margin-inline: -10px;
  padding: 11px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.bf-vector-btn:hover {
  background: var(--bg);
}

.bf-vector-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.bf-vector-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.bf-vector-chevron {
  color: #a1a1aa;
  transition: transform 160ms ease, color 120ms ease;
  flex-shrink: 0;
}

.bf-vector-btn:hover .bf-vector-chevron {
  color: var(--muted);
}

.bf-vector-btn[aria-expanded='true'] .bf-vector-chevron {
  transform: rotate(90deg);
  color: var(--primary);
}

.bf-vector-idx {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted);
  flex-shrink: 0;
}

.bf-vector-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
}

.bf-vector-detail {
  padding: 0 10px 12px 28px;
  font-size: 13px;
  line-height: 1.55;
  color: #52525b;
}

.bf-vector-detail p {
  margin: 0 0 6px;
}

.bf-vector-detail p:last-child {
  margin-bottom: 0;
}

.bf-vector-detail strong {
  color: #27272a;
  font-weight: 600;
}

.bf-notes-list {
  display: flex;
  flex-direction: column;
}

.bf-note-item {
  padding: 14px 0;
  border-bottom: 1px solid var(--divider);
}

.bf-note-item:first-child {
  padding-top: 2px;
}

.bf-note-item:last-child {
  border-bottom: 0;
  padding-bottom: 2px;
}

.bf-note-inner {
  padding: 0;
}

.bf-note-inner h3 {
  margin: 0 0 4px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text);
}

.bf-note-inner p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.52;
  color: var(--muted);
}

/* Footer */
.bf-footer {
  margin-top: 4px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--muted);
}

/* Responsive */
@media (max-width: 1180px) {
  .bf-kpi-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .bf-criteria-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .bf-kpi-cell:nth-child(3) {
    border-left: 0;
  }
  .bf-kpi-cell:nth-child(n+3) {
    border-top: 1px solid var(--divider);
  }
  .bf-split-wide {
    grid-template-columns: 1fr;
  }
  .bf-layers-row {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .bf-layer-btn:not(:last-child)::after,
  .bf-layer-btn:not(:last-child)::before {
    display: none;
  }
}

@media (max-width: 900px) {
  .bf-split-even {
    grid-template-columns: 1fr;
  }
  .bf-inspector-cols {
    grid-template-columns: 1fr;
  }
  .bf-course-row {
    grid-template-columns: 1fr;
    gap: 2px;
  }
  .bf-table-wrap {
    overflow-x: auto;
  }
  .bf-table thead th {
    position: static;
  }
}

@media (max-width: 768px) {
  .bf-layers-row {
    grid-template-columns: 1fr;
    gap: 8px;
  }
  .bf-search {
    width: 100%;
  }
  .bf-vector-btn {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .bf-vector-detail {
    padding-left: 0;
  }
  .bf-front-row,
  .bf-chart-axis {
    grid-template-columns: 138px minmax(0, 1fr) 44px;
    gap: 8px;
  }

  .bf-table thead {
    display: none;
  }
  .bf-table,
  .bf-table tbody,
  .bf-table tr,
  .bf-table td {
    display: block;
    width: 100%;
  }
  .bf-table tr.bf-finding-row {
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 12px;
    margin-bottom: 10px;
    background: var(--bg);
  }
  .bf-table tr.bf-finding-row:last-child {
    margin-bottom: 0;
  }
  .bf-table td {
    border: 0;
    padding: 3px 0;
  }
  .bf-table tbody tr.bf-finding-row:hover td:first-child {
    box-shadow: none;
  }
  .bf-table td::before {
    content: attr(data-label);
    display: block;
    font-size: 10.5px;
    font-weight: 700;
    color: var(--muted);
    margin-bottom: 1px;
  }
}

@media (max-width: 680px) {
  .bf-kpi-strip {
    grid-template-columns: 1fr;
  }
  .bf-criteria-grid {
    grid-template-columns: 1fr;
  }
  .bf-kpi-cell + .bf-kpi-cell {
    border-left: 0;
    border-top: 1px solid var(--divider);
  }
}

@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}

@media print {
  @page {
    size: A4 portrait;
    margin: 12mm 12mm 15mm 12mm;
    @top-left { content: none; }
    @top-center { content: none; }
    @top-right { content: none; }
    @bottom-left {
      content: "VernaPsi · Resumo técnico de segurança · Gabriel Ripka";
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 8pt;
      color: #52525b;
    }
    @bottom-center { content: none; }
    @bottom-right {
      content: "Página " counter(page) " de " counter(pages);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 8pt;
      color: #52525b;
    }
  }

  html,
  body,
  * {
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }

  html,
  body {
    background: #ffffff;
    font-size: 9pt;
    line-height: 1.38;
  }

  .no-print,
  .bf-top-actions,
  .bf-filters,
  .bf-filter-meta-row,
  .bf-clear-btn,
  .bf-tip,
  .bf-front-tip,
  .bf-footer,
  .bf-modal-backdrop,
  #bf-coverage-modal,
  #bf-btn-coverage,
  #bf-btn-criteria,
  #bf-empty-row {
    display: none !important;
  }

  .print-only {
    display: block !important;
  }

  .bf-topbar {
    position: static;
    background: #ffffff;
    border-bottom: 1px solid #d4d4d8;
  }

  .bf-topbar-inner {
    max-width: none;
    min-height: 0;
    padding: 0 0 8px;
  }

  .bf-main {
    max-width: none;
    padding: 10px 0 0;
    gap: 11px;
  }

  .bf-head {
    gap: 8px;
  }

  .bf-head h1 {
    font-size: 16pt;
  }

  .bf-head p {
    font-size: 9pt;
    margin-top: 3px;
    max-width: none;
  }

  .bf-head-meta {
    font-size: 8pt;
  }

  .bf-kpi-strip {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    break-inside: avoid;
    page-break-inside: avoid;
    background: #ffffff;
  }

  .bf-kpi-cell {
    padding: 10px 12px;
    gap: 5px;
  }

  .bf-kpi-value,
  .bf-kpi-value .bf-kpi-status-text {
    font-size: 16pt;
  }

  .bf-kpi-value span {
    font-size: 10pt;
  }

  .bf-kpi-status-text {
    font-size: 13pt !important;
  }

  .bf-kpi-note,
  .bf-seg-legend,
  .bf-tele-k,
  .bf-tele-v,
  .bf-tele-flags {
    font-size: 7.4pt;
  }

  .bf-seg-btn {
    height: 16px;
    max-width: 6px;
  }

  .bf-card {
    background: #ffffff;
    padding: 12px 14px;
    break-inside: auto;
    page-break-inside: auto;
  }

  .bf-card-head {
    margin-bottom: 8px;
  }

  .bf-card-title {
    font-size: 11pt;
  }

  .bf-card-sub {
    font-size: 8.2pt;
  }

  .bf-split-wide,
  .bf-split-even {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .bf-layers-row {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 10px;
    break-inside: avoid;
  }

  .bf-layer-btn {
    padding: 7px 8px;
    gap: 2px;
  }

  .bf-layer-btn:not(:last-child)::after,
  .bf-layer-btn:not(:last-child)::before {
    display: none;
  }

  .bf-layer-name {
    font-size: 8.5pt;
    overflow-wrap: break-word;
  }

  .bf-layer-sub {
    font-size: 7pt;
    line-height: 1.25;
  }

  .bf-print-layer-row {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .bf-front-row {
    padding: 5px 6px;
    grid-template-columns: 148px minmax(0, 1fr) 44px;
  }

  .bf-chart-axis {
    grid-template-columns: 148px minmax(0, 1fr) 44px;
    padding: 2px 6px 0;
  }

  .bf-courses {
    margin-top: 10px;
    padding-top: 9px;
    gap: 6px;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .bf-course-row {
    grid-template-columns: 155px minmax(0, 1fr);
    font-size: 8.2pt;
    padding-top: 5px;
  }

  #bf-criteria-box {
    display: block !important;
    padding: 8px 10px;
    margin-bottom: 9px;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .bf-criteria-title {
    font-size: 8pt;
    margin-bottom: 5px;
  }

  .bf-criteria-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px 10px;
  }

  .bf-criteria-item {
    font-size: 7.3pt;
    line-height: 1.3;
    gap: 2px;
  }

  .bf-table-wrap {
    overflow: visible;
  }

  .bf-table {
    font-size: 8.2pt;
    width: 100%;
  }

  .bf-table thead {
    display: table-header-group;
  }

  .bf-table thead th {
    position: static;
    padding: 6px 6px;
    font-size: 7.6pt;
    background: #faf9f5;
  }

  .bf-table tbody tr.bf-finding-row {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .bf-table tbody tr.bf-finding-row[hidden] {
    display: table-row !important;
  }

  .bf-table td {
    padding: 6px 6px;
    line-height: 1.34;
    border-radius: 0;
  }

  .bf-table td.bf-col-id,
  .bf-table td:nth-child(2),
  .bf-table td:nth-child(3),
  .bf-table td:nth-child(7),
  .bf-table th:nth-child(1),
  .bf-table th:nth-child(2),
  .bf-table th:nth-child(3),
  .bf-table th:nth-child(7) {
    white-space: nowrap;
    width: 1%;
  }

  .bf-table td.bf-col-id {
    font-size: 7.8pt;
  }

  .bf-pill,
  .bf-status-badge {
    font-size: 7.2pt;
    padding: 1.5px 6px;
  }

  .bf-vector-item {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .bf-vector-btn {
    width: 100%;
    padding: 7px 0;
    margin-inline: 0;
  }

  .bf-vector-detail,
  .bf-vector-chevron {
    display: none !important;
  }

  .bf-vector-title {
    font-size: 8.5pt;
  }

  .bf-note-item {
    padding: 8px 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .bf-note-inner h3 {
    font-size: 9pt;
    margin-bottom: 2px;
  }

  .bf-note-inner p {
    font-size: 8.2pt;
    line-height: 1.38;
  }
}
`;
}

export function renderBriefingJs(): string {
  const serializedLayers = JSON.stringify(DEFENSE_LAYERS).replace(/</g, '\\u003c');
  return `(function () {
  'use strict';

  var LAYERS = ${serializedLayers};

  function getBasePath() {
    return window.location.pathname.replace(/\\/+$/, '');
  }

  function renderList(el, items) {
    if (!el) return;
    while (el.firstChild) el.removeChild(el.firstChild);
    for (var i = 0; i < items.length; i += 1) {
      var li = document.createElement('li');
      li.textContent = items[i];
      el.appendChild(li);
    }
  }

  function initLayers() {
    var btns = Array.prototype.slice.call(document.querySelectorAll('.bf-layer-btn'));
    var titleEl = document.getElementById('bf-insp-title');
    var sumEl = document.getElementById('bf-insp-summary');
    var activeEl = document.getElementById('bf-insp-active');
    var prevEl = document.getElementById('bf-insp-prevents');
    var testEl = document.getElementById('bf-insp-tested');
    if (!btns.length) return;

    function selectLayer(id, focusBtn) {
      var activeIdx = -1;
      var layer = null;
      for (var i = 0; i < LAYERS.length; i += 1) {
        if (LAYERS[i].id === id) {
          layer = LAYERS[i];
          activeIdx = i;
          break;
        }
      }
      if (!layer) return;
      for (var j = 0; j < btns.length; j += 1) {
        var btn = btns[j];
        var isActive = j === activeIdx;
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        btn.setAttribute('tabindex', isActive ? '0' : '-1');
        if (isActive && focusBtn) btn.focus();
      }
      if (titleEl) titleEl.textContent = layer.order + ' · ' + layer.name;
      if (sumEl) sumEl.textContent = layer.summary;
      renderList(activeEl, layer.active);
      renderList(prevEl, layer.prevents);
      renderList(testEl, layer.tested);
    }

    for (var i = 0; i < btns.length; i += 1) {
      (function (btn, idx) {
        btn.addEventListener('click', function () {
          selectLayer(btn.getAttribute('data-layer-id'), false);
        });
        btn.addEventListener('keydown', function (ev) {
          if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            var next = btns[(idx + 1) % btns.length];
            selectLayer(next.getAttribute('data-layer-id'), true);
          } else if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            var prev = btns[(idx - 1 + btns.length) % btns.length];
            selectLayer(prev.getAttribute('data-layer-id'), true);
          }
        });
      })(btns[i], i);
    }
  }

  function initAuditExplorer() {
    var priBtns = Array.prototype.slice.call(document.querySelectorAll('[data-filter-priority]'));
    var frontBtns = Array.prototype.slice.call(document.querySelectorAll('[data-filter-front]'));
    var chartRows = Array.prototype.slice.call(document.querySelectorAll('[data-chart-front]'));
    var segBtns = Array.prototype.slice.call(document.querySelectorAll('.bf-seg-btn[data-finding-id]'));
    var rows = Array.prototype.slice.call(document.querySelectorAll('#bf-audit-body tr.bf-finding-row'));
    var emptyRow = document.getElementById('bf-empty-row');
    var searchInput = document.getElementById('bf-search-input');
    var clearBtn = document.getElementById('bf-btn-clear-filters');
    var statusEl = document.getElementById('bf-filter-status');
    var criteriaBtn = document.getElementById('bf-btn-criteria');
    var criteriaBox = document.getElementById('bf-criteria-box');
    if (!rows.length) return;

    if (criteriaBtn && criteriaBox) {
      criteriaBtn.addEventListener('click', function () {
        var expanded = criteriaBtn.getAttribute('aria-expanded') === 'true';
        var next = !expanded;
        criteriaBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
        criteriaBox.hidden = !next;
        criteriaBtn.textContent = next
          ? 'Ocultar critério de classificação'
          : 'Ver critério de classificação';
      });
    }

    var PRI_LABELS = { high: 'Alta', medium: 'Média', low: 'Baixa' };
    var FRONT_LABELS = {
      edge: 'Rede',
      auth: 'Login/Permissões',
      appsec: 'Aplicação',
      infra: 'Infra',
    };

    var activePri = 'high';
    var activeFront = 'all';
    var searchQuery = '';

    function buildFilterSummary() {
      var parts = [];
      if (activePri !== 'all') parts.push(PRI_LABELS[activePri] || activePri);
      if (activeFront !== 'all') parts.push(FRONT_LABELS[activeFront] || activeFront);
      if (searchQuery.trim()) parts.push('busca "' + searchQuery.trim() + '"');
      return parts.length ? ' — filtro: ' + parts.join(' · ') : '';
    }

    function syncControls() {
      for (var s = 0; s < priBtns.length; s += 1) {
        var isOn = (priBtns[s].getAttribute('data-filter-priority') || 'all') === activePri;
        priBtns[s].classList.toggle('is-active', isOn);
        priBtns[s].setAttribute('aria-pressed', isOn ? 'true' : 'false');
      }
      for (var f = 0; f < frontBtns.length; f += 1) {
        var isFrontOn = (frontBtns[f].getAttribute('data-filter-front') || 'all') === activeFront;
        frontBtns[f].classList.toggle('is-active', isFrontOn);
        frontBtns[f].setAttribute('aria-pressed', isFrontOn ? 'true' : 'false');
      }
      for (var c = 0; c < chartRows.length; c += 1) {
        var isChartOn = activeFront !== 'all' && chartRows[c].getAttribute('data-chart-front') === activeFront;
        chartRows[c].classList.toggle('is-active', isChartOn);
        chartRows[c].setAttribute('aria-pressed', isChartOn ? 'true' : 'false');
      }
      if (clearBtn) {
        clearBtn.hidden = activePri === 'all' && activeFront === 'all' && !searchQuery.trim();
      }
    }

    function applyFilters() {
      var visible = 0;
      var q = searchQuery.trim().toLowerCase();
      for (var i = 0; i < rows.length; i += 1) {
        var r = rows[i];
        var matchPri = activePri === 'all' || r.getAttribute('data-priority') === activePri;
        var matchFront = activeFront === 'all' || r.getAttribute('data-front') === activeFront;
        var matchText = !q || (r.textContent || '').toLowerCase().indexOf(q) !== -1;
        if (matchPri && matchFront && matchText) {
          r.hidden = false;
          visible += 1;
        } else {
          r.hidden = true;
        }
      }
      if (emptyRow) {
        emptyRow.hidden = visible !== 0;
      }
      if (statusEl) {
        statusEl.textContent =
          'Mostrando ' + visible + ' de ' + rows.length + ' itens' + buildFilterSummary();
      }
      syncControls();
    }

    function resetFilters() {
      activePri = 'all';
      activeFront = 'all';
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      applyFilters();
    }

    for (var s = 0; s < priBtns.length; s += 1) {
      (function (btn) {
        btn.addEventListener('click', function () {
          activePri = btn.getAttribute('data-filter-priority') || 'all';
          applyFilters();
        });
      })(priBtns[s]);
    }

    for (var p = 0; p < frontBtns.length; p += 1) {
      (function (btn) {
        btn.addEventListener('click', function () {
          activeFront = btn.getAttribute('data-filter-front') || 'all';
          applyFilters();
        });
      })(frontBtns[p]);
    }

    for (var c = 0; c < chartRows.length; c += 1) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var target = btn.getAttribute('data-chart-front') || 'all';
          if (activeFront === target) {
            activeFront = 'all';
          } else {
            activeFront = target;
            activePri = 'all';
          }
          applyFilters();
          var section = document.getElementById('bf-audit-section');
          if (section && activeFront !== 'all') {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      })(chartRows[c]);
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        searchQuery = searchInput.value || '';
        applyFilters();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', resetFilters);
    }

    for (var b = 0; b < segBtns.length; b += 1) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-finding-id');
          if (!id) return;
          var targetRow = document.getElementById('row-' + id);
          if (!targetRow) return;
          if (targetRow.hidden) {
            resetFilters();
          }
          targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          targetRow.classList.remove('is-flash');
          void targetRow.offsetWidth;
          targetRow.classList.add('is-flash');
          window.setTimeout(function () {
            targetRow.classList.remove('is-flash');
          }, 1450);
        });
      })(segBtns[b]);
    }
  }

  function initTelemetryAndPrint() {
    var printBtn = document.getElementById('bf-btn-print');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        window.print();
      });
    }

    var lockBtn = document.getElementById('bf-btn-lock');
    if (lockBtn) {
      lockBtn.addEventListener('click', function () {
        lockBtn.disabled = true;
        fetch('/briefing/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        })
          .catch(function () {})
          .finally(function () {
            window.location.replace('/briefing');
          });
      });
    }

    var refreshBtn = document.getElementById('bf-btn-refresh');
    var livePill = document.getElementById('bf-live-pill');
    var liveText = document.getElementById('bf-live-text');
    var statusDot = document.getElementById('bf-status-dot');
    var kpiStatus = document.getElementById('bf-kpi-status');
    var teleLat = document.getElementById('bf-tele-latency');
    var teleMemory = document.getElementById('bf-tele-memory');
    var teleEdge = document.getElementById('bf-tele-edge');
    var teleUptime = document.getElementById('bf-tele-uptime');
    var teleFlags = document.getElementById('bf-tele-flags');
    var tempBadge = document.getElementById('bf-temp-badge');
    var teleChecked = document.getElementById('bf-tele-checked');
    var teleCell = document.getElementById('bf-kpi-tele');

    if (!refreshBtn) return;

    refreshBtn.addEventListener('click', function () {
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'Atualizando...';
      if (teleCell) teleCell.classList.add('is-refreshing');

      fetch('/briefing/telemetry', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
        .then(function (res) {
          if (res.status === 401) {
            window.location.replace('/briefing');
            return null;
          }
          if (!res.ok) throw new Error('Falha ao atualizar');
          return res.json();
        })
        .then(function (data) {
          if (!data) return;
          var dbOk = Boolean(data.databaseOk || data.dbOk);
          var latVal = typeof data.databaseLatencyMs === 'number'
            ? data.databaseLatencyMs
            : (typeof data.dbLatencyMs === 'number' ? data.dbLatencyMs : null);
          var latTxt = latVal !== null ? latVal + ' ms' : 'N/D';
          if (livePill) livePill.classList.toggle('is-error', !dbOk);
          if (statusDot) statusDot.classList.toggle('is-error', !dbOk);
          if (liveText) liveText.textContent = dbOk ? 'DB OK · ' + latTxt : 'DB erro';
          if (kpiStatus) kpiStatus.textContent = dbOk ? 'Operacional' : 'Indisponível';
          if (teleLat) teleLat.textContent = dbOk ? latTxt : 'Indisponível';
          if (teleMemory && typeof data.memoryRssMb === 'number') {
            teleMemory.textContent = data.memoryRssMb + ' MB';
          }
          if (teleEdge && data.edgeLabel) teleEdge.textContent = data.edgeLabel;
          if (teleUptime && data.uptimeLabel) teleUptime.textContent = data.uptimeLabel;
          if (teleFlags) {
            var cryptoTxt = data.clinicalKeyLoaded ? 'AES-256-GCM ativa' : 'AES-256-GCM pendente';
            var legacyTxt = data.devAndLegacyRoutesDisabled ? 'Rotas legadas desligadas' : 'Rotas legadas ativas';
            teleFlags.textContent = cryptoTxt + ' · ' + legacyTxt + ' · ' + (data.originAuthMode || 'mTLS ativo');
          }
          if (tempBadge && typeof data.daysRemaining === 'number') {
            var cur = tempBadge.textContent || '';
            var base = cur.replace(/\\s*\\(\\d+\\s+dias?\\)$/, '');
            var dLabel = data.daysRemaining === 1 ? '1 dia' : data.daysRemaining + ' dias';
            tempBadge.textContent = base + ' (' + dLabel + ')';
          }
          if (teleChecked && data.checkedAtLabel) teleChecked.textContent = 'Atualizado às ' + data.checkedAtLabel;
        })
        .catch(function () {
          if (teleChecked) teleChecked.textContent = 'Não foi possível atualizar agora';
        })
        .finally(function () {
          refreshBtn.disabled = false;
          refreshBtn.textContent = 'Atualizar status';
          if (teleCell) teleCell.classList.remove('is-refreshing');
        });
    });
  }

  function initRuleAccordions() {
    var btns = Array.prototype.slice.call(document.querySelectorAll('.bf-vector-btn'));
    if (!btns.length) return;

    for (var i = 0; i < btns.length; i += 1) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var isOpen = btn.getAttribute('aria-expanded') === 'true';
          var targetId = btn.getAttribute('aria-controls');
          var targetPanel = targetId ? document.getElementById(targetId) : null;

          for (var j = 0; j < btns.length; j += 1) {
            var other = btns[j];
            if (other === btn) continue;
            other.setAttribute('aria-expanded', 'false');
            var otherId = other.getAttribute('aria-controls');
            var otherPanel = otherId ? document.getElementById(otherId) : null;
            if (otherPanel) otherPanel.hidden = true;
          }

          var nextOpen = !isOpen;
          btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
          if (targetPanel) targetPanel.hidden = !nextOpen;
        });
      })(btns[i]);
    }
  }

  function initCoverageModal() {
    var openBtn = document.getElementById('bf-btn-coverage');
    var modal = document.getElementById('bf-coverage-modal');
    var closeBtn = document.getElementById('bf-cov-close');
    if (!openBtn || !modal) return;

    function openModal() {
      modal.hidden = false;
      openBtn.setAttribute('aria-expanded', 'true');
      if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      openBtn.setAttribute('aria-expanded', 'false');
      openBtn.focus();
    }

    openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', function (ev) {
      if (ev.target === modal) closeModal();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !modal.hidden) {
        closeModal();
      }
    });
  }

  initLayers();
  initAuditExplorer();
  initRuleAccordions();
  initCoverageModal();
  initTelemetryAndPrint();
})();
`;
}

export function renderBriefingGateCss(): string {
  return `/* VernaPsi Briefing Gate — standalone CSP-strict stylesheet */
:root {
  color-scheme: light only;
  --bg: #f8f7f3;
  --surface: #ffffff;
  --topbar-border: rgba(24, 24, 27, 0.08);
  --card-border: rgba(24, 24, 27, 0.10);
  --divider: rgba(24, 24, 27, 0.07);
  --text: #18181b;
  --muted: #52525b;
  --soft: #71717a;
  --primary: #134a31;
  --primary-hover: #0f3c27;
  --danger-bg: #fef2f2;
  --danger-border: rgba(185, 28, 28, 0.25);
  --danger-text: #991b1b;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Inter", sans-serif;
  -webkit-font-smoothing: antialiased;
}

.bf-gate-topbar {
  height: 56px;
  background: var(--surface);
  border-bottom: 1px solid var(--topbar-border);
  display: flex;
  align-items: center;
}

.bf-gate-topbar-inner {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.bf-gate-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 0.94rem;
  letter-spacing: -0.01em;
  color: var(--primary);
}

.bf-gate-brand img {
  display: block;
  width: 26px;
  height: 26px;
  border-radius: 6px;
}

.bf-gate-sep {
  color: rgba(24, 24, 27, 0.24);
  font-size: 0.9rem;
}

.bf-gate-breadcrumb {
  color: var(--muted);
  font-size: 0.875rem;
}

.bf-gate-wrap {
  min-height: calc(100vh - 56px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 24px 16px;
}

.bf-gate-card {
  width: 100%;
  max-width: 400px;
  background: var(--surface);
  border: 1px solid var(--card-border);
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(24, 24, 27, 0.04);
  overflow: hidden;
}

.bf-gate-card-head {
  padding: 20px 22px 16px;
  border-bottom: 1px solid var(--divider);
}

.bf-gate-title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--text);
}

.bf-gate-sub {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--muted);
}

.bf-gate-form {
  padding: 18px 22px 22px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.bf-gate-label {
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--text);
}

.bf-gate-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.bf-gate-input {
  width: 100%;
  height: 40px;
  padding: 0 74px 0 12px;
  font-size: 13.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--text);
  background: #ffffff;
  border: 1px solid rgba(24, 24, 27, 0.16);
  border-radius: 6px;
  outline: none;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.bf-gate-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(19, 74, 49, 0.10);
}

.bf-gate-toggle {
  position: absolute;
  right: 6px;
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.bf-gate-toggle:hover {
  color: var(--text);
  background: rgba(24, 24, 27, 0.05);
}

.bf-gate-toggle:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 1px;
}

.bf-gate-error {
  padding: 9px 11px;
  border-radius: 6px;
  border: 1px solid var(--danger-border);
  background: var(--danger-bg);
  color: var(--danger-text);
  font-size: 0.82rem;
  line-height: 1.4;
}

.bf-gate-btn {
  margin-top: 4px;
  width: 100%;
  height: 40px;
  border: 1px solid var(--primary);
  border-radius: 6px;
  background: var(--primary);
  color: #f8f7f3;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, opacity 140ms ease;
}

.bf-gate-btn:hover {
  background: var(--primary-hover);
}

.bf-gate-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

.bf-gate-foot {
  margin: 0;
  font-size: 12px;
  color: var(--soft);
  text-align: center;
}

@media (max-width: 480px) {
  .bf-gate-topbar-inner {
    padding: 0 16px;
  }
  .bf-gate-card-head {
    padding: 18px 18px 14px;
  }
  .bf-gate-form {
    padding: 16px 18px 18px;
  }
}
`;
}

export function renderBriefingGateJs(): string {
  return `(function () {
  'use strict';

  var form = document.getElementById('bf-gate-form');
  var input = document.getElementById('bf-gate-code');
  var toggleBtn = document.getElementById('bf-gate-toggle');
  var submitBtn = document.getElementById('bf-gate-submit');
  var errorBox = document.getElementById('bf-gate-error');

  if (!form || !input || !submitBtn) return;

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      var reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      toggleBtn.textContent = reveal ? 'Ocultar' : 'Mostrar';
      toggleBtn.setAttribute('aria-pressed', reveal ? 'true' : 'false');
      input.focus();
    });
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }

  function clearError() {
    if (!errorBox) return;
    errorBox.textContent = '';
    errorBox.hidden = true;
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    clearError();
    var code = (input.value || '').trim();
    if (!code) {
      showError('Informe a chave de acesso.');
      input.focus();
      return;
    }

    input.type = 'password';
    if (toggleBtn) {
      toggleBtn.textContent = 'Mostrar';
      toggleBtn.setAttribute('aria-pressed', 'false');
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verificando...';

    fetch('/briefing/unlock', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ code: code }),
    })
      .then(function (res) {
        if (res.ok) {
          input.value = '';
          window.location.replace('/briefing');
          return null;
        }
        return res
          .json()
          .catch(function () { return {}; })
          .then(function (data) {
            var fallback = res.status === 429
              ? 'Muitas tentativas. Aguarde alguns minutos.'
              : 'Chave inválida ou expirada.';
            showError((data && data.error) || fallback);
            input.value = '';
            input.focus();
            return null;
          });
      })
      .catch(function () {
        showError('Não foi possível verificar a chave agora.');
        input.focus();
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Continuar';
      });
  });
})();
`;
}
