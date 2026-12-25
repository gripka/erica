import { PublicSiteConfig } from '../../config/public-url';
import { VERNAPSI_APP_HEAD_ASSETS } from '../legal/brand-theme';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeSafeBootJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderAdminPage(options: {
  admin: {
    id: string;
    name: string;
    email: string | null;
  };
  site?: PublicSiteConfig;
}): string {
  const safeName = escapeHtml(options.admin.name);
  const safeEmail = escapeHtml(options.admin.email || '');
  const bootPayload = serializeSafeBootJson({
    adminId: options.admin.id,
    adminName: options.admin.name,
    adminEmail: options.admin.email,
    baseUrl: options.site?.baseUrl ?? 'https://vernapsi.com.br',
  });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Administração · VernaPsi</title>
  <meta name="robots" content="noindex, nofollow" />
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    :root {
      color-scheme: light only;
      --bg: #f8f7f3;
      --primary: #134a31;
    }
    html, body {
      background: #f8f7f3;
      color: #12231b;
    }
  </style>
  <link rel="stylesheet" href="/admin-base.css?v=1" />
</head>
<body>
  <div class="adm-shell">
    <div id="adm-sidebar-backdrop" class="adm-sidebar-backdrop" aria-hidden="true"></div>
    <aside id="adm-sidebar" class="adm-sidebar" aria-label="Navegação administrativa">
      <div class="adm-brand-row">
        <a class="adm-brand-link" href="/admin">
          <img src="/vernapsiicon.png?v=2" width="26" height="26" decoding="async" alt="" aria-hidden="true" />
          <span>VernaPsi</span>
          <span class="adm-brand-badge">Admin</span>
        </a>
        <button id="adm-sidebar-close-btn" class="adm-sidebar-close" type="button" aria-label="Fechar menu">&times;</button>
      </div>

      <div class="adm-quick-search-wrap">
        <svg class="adm-quick-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="adm-quick-search" class="adm-quick-search-input" type="search" spellcheck="false" placeholder="Buscar conta ou e-mail..." aria-label="Busca rápida de contas ou e-mails" />
        <span class="adm-quick-kbd" aria-hidden="true">Ctrl K</span>
      </div>

      <nav class="adm-nav" aria-label="Seções do console administrativo">
        <div class="adm-nav-group">
          <div class="adm-nav-group-label">Operacional</div>
          <button class="adm-nav-item active" type="button" data-section="executive">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>
            <span class="adm-nav-item-label">Visão executiva</span>
          </button>
          <button class="adm-nav-item" type="button" data-section="approvals">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            <span class="adm-nav-item-label">Aprovações e espera</span>
            <span id="adm-nav-approvals-count" class="adm-nav-count hidden">0</span>
          </button>
          <button class="adm-nav-item" type="button" data-section="accounts">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span class="adm-nav-item-label">Contas e licenças</span>
            <span id="adm-nav-accounts-count" class="adm-nav-count">0</span>
          </button>
          <button class="adm-nav-item" type="button" data-section="clinics">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/></svg>
            <span class="adm-nav-item-label">Clínicas e salas</span>
            <span id="adm-nav-clinics-count" class="adm-nav-count">0</span>
          </button>
          <button class="adm-nav-item" type="button" data-section="invites">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>
            <span class="adm-nav-item-label">Códigos de convite</span>
            <span id="adm-nav-invites-count" class="adm-nav-count">0</span>
          </button>
        </div>

        <div class="adm-nav-group">
          <div class="adm-nav-group-label">Governança</div>
          <button class="adm-nav-item" type="button" data-section="audit">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            <span class="adm-nav-item-label">Auditoria</span>
          </button>
          <button class="adm-nav-item" type="button" data-section="health">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            <span class="adm-nav-item-label">Saúde do sistema</span>
          </button>
        </div>
      </nav>

      <div class="adm-sidebar-footer">
        <div class="adm-db-pill" aria-live="polite">
          <span class="adm-db-status">
            <span id="adm-db-dot" class="adm-status-dot" aria-hidden="true"></span>
            <span id="adm-db-status-text">DB OK</span>
          </span>
          <span id="adm-db-latency-text">—</span>
        </div>
        <a class="adm-back-link" href="/painel">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
          <span>Voltar ao painel</span>
        </a>
        <div class="adm-admin-meta">
          <span class="adm-admin-name">${safeName}</span>
          <span class="adm-admin-email">${safeEmail}</span>
        </div>
      </div>
    </aside>

    <div class="adm-main">
      <header class="adm-topbar">
        <div class="adm-topbar-left">
          <button id="adm-mobile-menu-btn" class="adm-mobile-menu-btn" type="button" aria-label="Abrir menu administrativo">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
          </button>
          <div class="adm-title-group">
            <div class="adm-breadcrumb">
              <span class="adm-breadcrumb-root">Administração</span>
              <span class="adm-breadcrumb-sep" aria-hidden="true">&rsaquo;</span>
              <span id="adm-breadcrumb-current">Visão executiva</span>
            </div>
            <div id="adm-section-sub" class="adm-section-sub">Indicadores agregados de adoção, licenças e pendências prioritárias</div>
          </div>
        </div>

        <div class="adm-topbar-right">
          <div id="adm-range-toggle" class="vm-segmented is-compact" role="group" aria-label="Período de análise">
            <button type="button" data-range="7d">7d</button>
            <button type="button" class="active" data-range="30d">30d</button>
            <button type="button" data-range="90d">90d</button>
            <button type="button" data-range="12m">12m</button>
          </div>
          <button id="adm-export-csv-btn" class="btn btn-sm" type="button">Exportar CSV</button>
          <button id="adm-refresh-btn" class="btn btn-sm" type="button">
            <svg class="adm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
            <span>Atualizar</span>
          </button>
          <span class="adm-firewall-pill" title="Firewall Clínico CFP/LGPD ativo: somente metadados e agregados">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <span>Zero dados clínicos</span>
          </span>
        </div>
      </header>

      <main class="adm-workspace">
        <!-- SECTION 1: VISÃO EXECUTIVA -->
        <section class="adm-section adm-stack" data-section-pane="executive">
          <div id="adm-kpi-grid" class="adm-kpi-grid">
            <div class="adm-kpi-card"><div class="adm-sk-line" style="width:60%;"></div><div class="adm-sk-line" style="height:28px;width:45%;"></div></div>
            <div class="adm-kpi-card"><div class="adm-sk-line" style="width:60%;"></div><div class="adm-sk-line" style="height:28px;width:45%;"></div></div>
            <div class="adm-kpi-card"><div class="adm-sk-line" style="width:60%;"></div><div class="adm-sk-line" style="height:28px;width:45%;"></div></div>
            <div class="adm-kpi-card"><div class="adm-sk-line" style="width:60%;"></div><div class="adm-sk-line" style="height:28px;width:45%;"></div></div>
          </div>

          <div id="adm-cohort-grid" class="adm-cohort-grid"></div>

          <div class="adm-charts-grid">
            <div class="adm-card">
              <div class="adm-card-head">
                <div>
                  <h2 class="adm-card-title">Atividade da plataforma</h2>
                  <p class="adm-card-sub">Evolução temporal de volume operacional (somente contagens)</p>
                </div>
                <div id="adm-activity-metric-toggle" class="vm-segmented is-compact" role="group" aria-label="Métrica do gráfico">
                  <button type="button" class="active" data-metric="sessions">Sessões</button>
                  <button type="button" data-metric="signups">Cadastros</button>
                  <button type="button" data-metric="waitlist">Lista de espera</button>
                </div>
              </div>
              <div id="adm-activity-chart-wrap" class="adm-chart-stage"></div>
            </div>

            <div class="adm-card">
              <div class="adm-card-head">
                <div>
                  <h2 class="adm-card-title">Funil de ativação</h2>
                  <p class="adm-card-sub">Conversão entre etapas de entrada e uso real</p>
                </div>
              </div>
              <div id="adm-funnel-list" class="adm-funnel-list"></div>
            </div>
          </div>

          <div class="adm-bottom-grid">
            <div class="adm-card">
              <div class="adm-card-head">
                <div>
                  <h2 class="adm-card-title">Requer atenção agora</h2>
                  <p class="adm-card-sub">Aprovações pendentes, fila de espera e testes vencendo em até 7 dias</p>
                </div>
                <span id="adm-attention-count-badge" class="adm-badge">0</span>
              </div>
              <div id="adm-attention-list" class="adm-queue-list"></div>
            </div>

            <div class="adm-card">
              <div class="adm-card-head">
                <div>
                  <h2 class="adm-card-title">Atividade recente da auditoria</h2>
                  <p class="adm-card-sub">Últimas ações administrativas registradas</p>
                </div>
                <button id="adm-see-all-audit-btn" class="btn btn-ghost btn-sm" type="button">Ver auditoria completa</button>
              </div>
              <div id="adm-recent-audit-list" class="adm-queue-list"></div>
            </div>
          </div>
        </section>

        <!-- SECTION 2: APROVAÇÕES E ESPERA -->
        <section class="adm-section adm-stack hidden" data-section-pane="approvals">
          <div class="adm-card adm-toggle-card">
            <div>
              <h2 class="adm-card-title">Exigir aprovação manual para novas contas</h2>
              <p id="adm-manual-approval-label" class="adm-card-sub">Carregando política atual...</p>
            </div>
            <label class="adm-switch">
              <input id="adm-manual-approval-toggle" type="checkbox" />
              <span class="adm-switch-track"><span class="adm-switch-thumb"></span></span>
            </label>
          </div>

          <div class="adm-card">
            <div class="adm-card-head">
              <div>
                <h2 class="adm-card-title">Cadastros aguardando aprovação</h2>
                <p class="adm-card-sub">Profissionais que concluíram login e aguardam liberação administrativa</p>
              </div>
            </div>
            <div class="table-scroll-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Profissional</th>
                    <th>CRP</th>
                    <th>Cadastro</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody id="adm-pending-accounts-tbody"></tbody>
              </table>
            </div>
          </div>

          <div class="adm-card">
            <div class="adm-card-head">
              <div>
                <h2 class="adm-card-title">Lista de espera e pedidos de acesso</h2>
                <p class="adm-card-sub">Solicitações enviadas pela página de planos</p>
              </div>
              <div id="adm-waitlist-filter-toggle" class="vm-segmented is-compact" role="group" aria-label="Filtrar lista de espera">
                <button type="button" class="active" data-wl-status="pending">Pendentes</button>
                <button type="button" data-wl-status="invited">Convidados</button>
                <button type="button" data-wl-status="dismissed">Dispensados</button>
                <button type="button" data-wl-status="all">Todos</button>
              </div>
            </div>
            <div class="table-scroll-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Solicitante</th>
                    <th>Plano desejado</th>
                    <th>Status</th>
                    <th>Data</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody id="adm-waitlist-tbody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- SECTION 3: CONTAS E LICENÇAS -->
        <section class="adm-section adm-stack hidden" data-section-pane="accounts">
          <div class="adm-card">
            <div class="adm-toolbar">
              <div class="adm-toolbar-left">
                <input id="adm-accounts-search" class="adm-input adm-search-input" type="search" spellcheck="false" placeholder="Buscar por nome, e-mail ou CRP..." aria-label="Buscar contas" />
                <select id="adm-accounts-plan-filter" class="adm-select" aria-label="Filtrar por plano">
                  <option value="all">Todos os planos</option>
                  <option value="solo">Autônomo</option>
                  <option value="shared_room">Sala compartilhada</option>
                  <option value="clinic">Clínica</option>
                </select>
                <select id="adm-accounts-status-filter" class="adm-select" aria-label="Filtrar por status">
                  <option value="all">Todos os status</option>
                  <option value="active">Ativas</option>
                  <option value="trialing">Em teste (trial)</option>
                  <option value="pending_approval">Aguardando aprovação</option>
                  <option value="suspended">Suspensas</option>
                </select>
              </div>
              <div class="adm-toolbar-right">
                <button id="adm-accounts-export-btn" class="btn btn-sm" type="button">Exportar CSV</button>
              </div>
            </div>
            <div class="table-scroll-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Profissional</th>
                    <th>Plano</th>
                    <th>Status</th>
                    <th>Google Calendar</th>
                    <th>Uso agregado</th>
                    <th>Último acesso</th>
                  </tr>
                </thead>
                <tbody id="adm-accounts-tbody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- SECTION 4: CLÍNICAS E SALAS -->
        <section class="adm-section adm-stack hidden" data-section-pane="clinics">
          <div id="adm-clinics-kpis" class="adm-cohort-grid"></div>
          <div class="adm-card">
            <div class="adm-card-head">
              <div>
                <h2 class="adm-card-title">Espaços compartilhados e clínicas</h2>
                <p class="adm-card-sub">Metadados de organização, salas físicas e equipe</p>
              </div>
            </div>
            <div class="table-scroll-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Espaço</th>
                    <th>Plano</th>
                    <th>Titular</th>
                    <th>Salas</th>
                    <th>Equipe</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody id="adm-clinics-tbody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- SECTION 5: CÓDIGOS DE CONVITE -->
        <section class="adm-section adm-stack hidden" data-section-pane="invites">
          <div class="adm-card">
            <div class="adm-card-head">
              <div>
                <h2 class="adm-card-title">Gerar novo código de convite</h2>
                <p class="adm-card-sub">O token em texto claro aparece uma única vez; no banco fica apenas o hash SHA-256</p>
              </div>
            </div>
            <form id="adm-invite-form" class="adm-form-grid">
              <div class="adm-field">
                <label for="adm-invite-plan">Plano</label>
                <select id="adm-invite-plan" class="adm-select">
                  <option value="solo">Autônomo</option>
                  <option value="shared_room">Sala compartilhada</option>
                  <option value="clinic">Clínica</option>
                </select>
              </div>
              <div class="adm-field">
                <label for="adm-invite-email">Restringir a e-mail (opcional)</label>
                <input id="adm-invite-email" class="adm-input" type="email" spellcheck="false" placeholder="profissional@exemplo.com" />
              </div>
              <div class="adm-field">
                <label for="adm-invite-max-uses">Usos máx.</label>
                <input id="adm-invite-max-uses" class="adm-input tabular-nums" type="number" min="1" max="100" value="1" />
              </div>
              <div class="adm-field">
                <label for="adm-invite-expires-days">Validade (dias)</label>
                <input id="adm-invite-expires-days" class="adm-input tabular-nums" type="number" min="1" max="365" value="14" />
              </div>
              <div class="adm-field">
                <label for="adm-invite-label">Etiqueta interna</label>
                <input id="adm-invite-label" class="adm-input" type="text" maxlength="120" placeholder="Ex.: Turma dezembro" />
              </div>
              <div>
                <button class="btn btn-primary" type="submit">Gerar código</button>
              </div>
            </form>
            <div id="adm-invite-created-box" class="adm-created-code-box hidden">
              <div>
                <div class="adm-cell-sub">Código gerado (copie agora):</div>
                <div id="adm-invite-created-code" class="adm-code-mono"></div>
              </div>
              <div class="adm-queue-actions">
                <button id="adm-invite-copy-code-btn" class="btn btn-sm" type="button">Copiar código</button>
                <button id="adm-invite-copy-link-btn" class="btn btn-primary btn-sm" type="button">Copiar link</button>
              </div>
            </div>
          </div>

          <div class="adm-card">
            <div class="adm-card-head">
              <div>
                <h2 class="adm-card-title">Códigos emitidos</h2>
                <span id="adm-invite-rate-badge" class="adm-badge">Taxa de resgate: 0%</span>
              </div>
              <div id="adm-invite-filter-toggle" class="vm-segmented is-compact" role="group" aria-label="Filtrar códigos">
                <button type="button" class="active" data-inv-filter="active">Ativos</button>
                <button type="button" data-inv-filter="redeemed">Resgatados</button>
                <button type="button" data-inv-filter="expired">Expirados</button>
                <button type="button" data-inv-filter="all">Todos</button>
              </div>
            </div>
            <div class="table-scroll-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Prefixo / Etiqueta</th>
                    <th>Plano</th>
                    <th>Usos</th>
                    <th>Validade</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody id="adm-invites-tbody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- SECTION 6: AUDITORIA -->
        <section class="adm-section adm-stack hidden" data-section-pane="audit">
          <div class="adm-card">
            <div class="adm-toolbar">
              <div class="adm-toolbar-left">
                <input id="adm-audit-search" class="adm-input adm-search-input" type="search" spellcheck="false" placeholder="Buscar por ação, e-mail ou motivo..." aria-label="Buscar auditoria" />
                <select id="adm-audit-source-filter" class="adm-select" aria-label="Filtrar origem">
                  <option value="all">Todas as origens</option>
                  <option value="admin">Admin</option>
                  <option value="system">Sistema</option>
                  <option value="gateway">Gateway</option>
                </select>
              </div>
              <div class="adm-toolbar-right">
                <button id="adm-audit-export-btn" class="btn btn-sm" type="button">Exportar CSV</button>
              </div>
            </div>
            <div class="table-scroll-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Data/Hora</th>
                    <th>Ação</th>
                    <th>Responsável</th>
                    <th>Alvo</th>
                    <th>Detalhe / Motivo</th>
                  </tr>
                </thead>
                <tbody id="adm-audit-tbody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- SECTION 7: SAÚDE DO SISTEMA -->
        <section class="adm-section adm-stack hidden" data-section-pane="health">
          <div id="adm-health-grid" class="adm-health-grid"></div>
        </section>
      </main>
    </div>
  </div>

  <!-- RIGHT ACCOUNT DRAWER -->
  <div id="adm-account-drawer-backdrop" class="adm-drawer-backdrop hidden" aria-hidden="true">
    <aside class="adm-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="adm-drawer-title">
      <div class="adm-drawer-head">
        <div>
          <h3 id="adm-drawer-title" class="adm-card-title">Detalhes da conta</h3>
          <p id="adm-drawer-sub" class="adm-card-sub"></p>
        </div>
        <button id="adm-drawer-close-btn" class="btn btn-sm" type="button" aria-label="Fechar painel">&times;</button>
      </div>
      <div id="adm-drawer-body" class="adm-drawer-body"></div>
    </aside>
  </div>

  <!-- CONFIRMATION MODAL -->
  <div id="adm-confirm-backdrop" class="adm-modal-backdrop hidden" aria-hidden="true">
    <div class="adm-modal-card" role="dialog" aria-modal="true" aria-labelledby="adm-confirm-title">
      <h3 id="adm-confirm-title" class="adm-card-title">Confirmar ação</h3>
      <p id="adm-confirm-message" class="adm-card-sub" style="font-size:0.86rem;line-height:1.5;"></p>
      <div class="adm-modal-actions">
        <button id="adm-confirm-cancel-btn" class="btn btn-sm" type="button">Cancelar</button>
        <button id="adm-confirm-ok-btn" class="btn btn-danger btn-sm" type="button">Confirmar</button>
      </div>
    </div>
  </div>

  <div id="adm-chart-tooltip" class="adm-chart-tooltip hidden" role="tooltip"></div>
  <div id="adm-toast-stack" class="vm-toast-stack" aria-live="polite"></div>

  <script>
    window.__ADMIN_BOOT__ = ${bootPayload};
  </script>
  <script src="/vendor/gsap.min.js?v=1"></script>
  <script src="/admin-app.js?v=1"></script>
</body>
</html>`;
}
