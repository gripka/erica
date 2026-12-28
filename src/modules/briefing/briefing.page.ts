import {
  AUDIT_FINDINGS,
  BRIEFING_COUNTS,
  BRIEFING_META,
  BRIEFING_TEST_SUMMARY,
  COURSE_APPLICATIONS,
  DEFENSE_LAYERS,
  DEFERRED_DECISIONS,
  FRONT_COUNTS,
  RULE_BREAK_SCENARIOS,
  BriefingPriority,
  BriefingTestLayerKey,
} from './briefing.data';

export interface BriefingTelemetrySnapshot {
  databaseOk: boolean;
  dbOk: boolean;
  databaseLatencyMs: number | null;
  dbLatencyMs: number | null;
  memoryRssMb: number;
  viaCloudflare: boolean;
  edgeLabel: string;
  clinicalKeyLoaded: boolean;
  devAndLegacyRoutesDisabled: boolean;
  daysRemaining: number;
  httpsMode: string;
  originAuthMode: string;
  uptimeSeconds: number;
  uptimeLabel: string;
  checkedAtIso: string;
  checkedAtLabel: string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function priorityLabel(p: BriefingPriority): string {
  if (p === 'high') return 'Alta';
  if (p === 'medium') return 'Média';
  return 'Baixa';
}

function testLayerLabel(layer: BriefingTestLayerKey): string {
  if (layer === 'integrationPg') return 'PostgreSQL real';
  if (layer === 'e2e') return 'Navegador (E2E)';
  return 'Unitários';
}

function formatGeneratedDatePtBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(d);
}

function renderStackedFrontChart(): string {
  const maxCount = Math.max(1, ...FRONT_COUNTS.map((f) => f.total));
  const svgWidth = 240;

  const rows = FRONT_COUNTS.map((f) => {
    const totalW = (f.total / maxCount) * svgWidth;
    const resolvedW = (f.resolved / maxCount) * svgWidth;
    const keptW = (f.kept / maxCount) * svgWidth;
    const detail =
      f.kept > 0
        ? `${f.resolved} resolvidos · ${f.kept} mantidos assim`
        : `${f.resolved} resolvidos de ${f.total}`;
    const tipText = `${f.label}: ${detail} — clique para filtrar`;
    const gridLines = Array.from({ length: maxCount + 1 }, (_, i) => {
      const x = (i / maxCount) * svgWidth;
      return `<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="14" stroke="rgba(24,24,27,0.09)" stroke-width="1" />`;
    }).join('');

    return `<button type="button" class="bf-front-row" data-chart-front="${f.id}" aria-pressed="false" aria-label="${esc(tipText)}">
  <span class="bf-front-name">${esc(f.label)}</span>
  <svg class="bf-front-svg" viewBox="0 0 ${svgWidth} 14" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="bf-hatch-${f.id}" width="6" height="6" patternTransform="rotate(-45)" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" fill="#f7f6f1" />
        <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(24,24,27,0.09)" stroke-width="2" />
      </pattern>
    </defs>
    ${gridLines}
    <rect x="0" y="2" width="${totalW.toFixed(1)}" height="10" rx="3" fill="url(#bf-hatch-${f.id})" />
    ${resolvedW > 0 ? `<rect x="0" y="2" width="${resolvedW.toFixed(1)}" height="10" rx="3" fill="#134a31" />` : ''}
    ${keptW > 0 ? `<rect x="${(resolvedW + 1.5).toFixed(1)}" y="2" width="${Math.max(2, keptW - 1.5).toFixed(1)}" height="10" rx="3" fill="#b45309" />` : ''}
  </svg>
  <span class="bf-front-val tabular-nums">${f.resolved} / ${f.total}</span>
  <span class="bf-front-tip" role="tooltip">${esc(tipText)}</span>
</button>`;
  }).join('\n');

  const ticks = Array.from({ length: maxCount + 1 }, (_, i) => `<span>${i}</span>`).join('');

  return `<div class="bf-front-list" role="group" aria-label="Filtrar tabela por frente">${rows}</div>
<div class="bf-chart-axis tabular-nums" aria-hidden="true"><span></span><span class="bf-axis-ticks">${ticks}</span><span></span></div>`;
}

export function renderBriefingGateHtml(): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <meta name="referrer" content="no-referrer" />
  <link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />
  <title>Acesso ao resumo técnico · VernaPsi</title>
  <link rel="stylesheet" href="/briefing/assets/gate.css" />
  <script src="/briefing/assets/gate.js" defer></script>
</head>
<body>
  <header class="bf-gate-topbar">
    <div class="bf-gate-topbar-inner">
      <span class="bf-gate-brand">
        <img src="/vernapsiicon.png?v=2" width="26" height="26" decoding="async" alt="" aria-hidden="true" />
        <span>VernaPsi</span>
      </span>
      <span class="bf-gate-sep" aria-hidden="true">/</span>
      <span class="bf-gate-breadcrumb">Briefing técnico</span>
    </div>
  </header>
  <main class="bf-gate-wrap">
    <section class="bf-gate-card" aria-labelledby="bf-gate-title">
      <div class="bf-gate-card-head">
        <h1 id="bf-gate-title" class="bf-gate-title">Acesso ao resumo técnico</h1>
        <p class="bf-gate-sub">Informe a chave enviada para visualizar o documento.</p>
      </div>
      <form id="bf-gate-form" class="bf-gate-form" method="post" action="/briefing/unlock" novalidate>
        <label for="bf-gate-code" class="bf-gate-label">Chave de acesso</label>
        <div class="bf-gate-input-wrap">
          <input id="bf-gate-code" name="code" class="bf-gate-input" type="password" autocomplete="off" spellcheck="false" required placeholder="Cole a chave aqui" />
          <button id="bf-gate-toggle" type="button" class="bf-gate-toggle" aria-pressed="false">Mostrar</button>
        </div>
        <div id="bf-gate-error" class="bf-gate-error" role="alert" hidden></div>
        <button id="bf-gate-submit" type="submit" class="bf-gate-btn">Continuar</button>
      </form>
    </section>
  </main>
</body>
</html>`;
}

export function renderBriefingHtml(params: {
  expiresLabel: string;
  telemetry: BriefingTelemetrySnapshot;
}): string {
  const { expiresLabel, telemetry } = params;
  const initialLayer = DEFENSE_LAYERS[0]!;
  const latLabel =
    typeof telemetry.databaseLatencyMs === 'number'
      ? `${telemetry.databaseLatencyMs} ms`
      : 'N/D';
  const daysText =
    telemetry.daysRemaining === 1 ? '1 dia' : `${telemetry.daysRemaining} dias`;
  const tempBadgeText = `Acesso temporário · até ${expiresLabel} (${daysText})`;
  const flagsText = `${telemetry.clinicalKeyLoaded ? 'AES-256-GCM ativa' : 'AES-256-GCM pendente'} · ${telemetry.devAndLegacyRoutesDisabled ? 'Rotas legadas desligadas' : 'Rotas legadas ativas'} · ${telemetry.originAuthMode}`;

  const ts = BRIEFING_TEST_SUMMARY;
  const pctPassed =
    ts.totals.total > 0 && ts.totals.passed === ts.totals.total
      ? '100% aprovados'
      : `${ts.totals.passed} aprovados`;
  const testsSubtext = `${pctPassed} em ${ts.totals.suites} suítes: ${ts.layers.unit.total} unitários, ${ts.layers.integrationPg.total} em PostgreSQL real e ${ts.layers.e2e.total} fluxos E2E no navegador.`;
  const generatedDateLabel = formatGeneratedDatePtBr(ts.generatedAt);

  const coverageDomainRows = ts.domains
    .map(
      (d) => `<div class="bf-cov-row">
  <div class="bf-cov-main">
    <div class="bf-cov-title-row">
      <span class="bf-cov-name">${esc(d.label)}</span>
      <span class="bf-pill bf-pill-front">${esc(testLayerLabel(d.layer))}</span>
    </div>
    <p class="bf-cov-desc">${esc(d.summary)}</p>
  </div>
  <div class="bf-cov-nums tabular-nums">
    <strong>${d.passed} / ${d.total}</strong>
    <span>${d.suites} ${d.suites === 1 ? 'suíte' : 'suítes'}</span>
  </div>
</div>`,
    )
    .join('\n');

  const segButtons = AUDIT_FINDINGS.map((f) => {
    const statusText = f.status === 'resolved' ? 'Resolvido' : 'Mantido assim';
    return `<button type="button" class="bf-seg-btn${f.status === 'kept_as_is' ? ' is-kept' : ''}" data-finding-id="${esc(f.id)}" aria-label="${esc(`${f.id} · ${priorityLabel(f.priority)} · ${statusText} — ${f.shortSummary}`)}"><span class="bf-tip" role="tooltip"><strong>${esc(f.id)} · ${priorityLabel(f.priority)} · ${statusText}</strong>${esc(f.shortSummary)}</span></button>`;
  }).join('');

  const layerButtons = DEFENSE_LAYERS.map(
    (layer, idx) => `<button type="button" class="bf-layer-btn" role="tab" data-layer-id="${esc(layer.id)}" aria-selected="${idx === 0 ? 'true' : 'false'}" tabindex="${idx === 0 ? '0' : '-1'}">
  <span class="bf-layer-num">${esc(layer.order)}</span>
  <span class="bf-layer-name">${esc(layer.name)}</span>
  <span class="bf-layer-sub">${esc(layer.summary)}</span>
</button>`,
  ).join('\n');

  const courseRows = COURSE_APPLICATIONS.map(
    (c) => `<div class="bf-course-row">
  <div class="bf-course-name">${esc(c.course)}</div>
  <div class="bf-course-desc">${esc(c.examples)}</div>
</div>`,
  ).join('\n');

  const auditRows = AUDIT_FINDINGS.map((f) => {
    const isResolved = f.status === 'resolved';
    const hiddenAttr = f.priority !== 'high' ? ' hidden' : '';
    return `<tr id="row-${esc(f.id)}" class="bf-finding-row" data-priority="${f.priority}" data-front="${f.front}" data-status="${f.status}"${hiddenAttr}>
  <td data-label="ID" class="bf-col-id tabular-nums">${esc(f.id)}</td>
  <td data-label="Prioridade"><span class="bf-pill bf-pill-${f.priority}">${priorityLabel(f.priority)}</span></td>
  <td data-label="Frente"><span class="bf-pill bf-pill-front">${esc(f.frontLabel)}</span></td>
  <td data-label="O que estava aberto">${esc(f.openIssue)}</td>
  <td data-label="O que foi feito">${esc(f.actionTaken)}</td>
  <td data-label="Como foi validado">${esc(f.validation)}</td>
  <td data-label="Status"><span class="bf-status-badge${isResolved ? '' : ' is-kept'}">${isResolved ? 'Resolvido' : 'Mantido assim'}</span></td>
</tr>`;
  }).join('\n');

  const ruleRows = RULE_BREAK_SCENARIOS.map(
    (v) => `<div class="bf-vector-item">
  <button type="button" class="bf-vector-btn" aria-expanded="false" aria-controls="bf-rule-detail-${esc(v.index)}">
    <span class="bf-vector-left">
      <span class="bf-vector-idx">${esc(v.index)}</span>
      <span class="bf-vector-title">${esc(v.scenario)}</span>
    </span>
    <span class="bf-vector-right">
      <span class="bf-status-badge">${esc(v.result)}</span>
      <svg class="bf-vector-chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4.5 2.5 8 6 4.5 9.5"/></svg>
    </span>
  </button>
  <div id="bf-rule-detail-${esc(v.index)}" class="bf-vector-detail" hidden>
    <p>${esc(v.detail)}</p>
  </div>
</div>`,
  ).join('\n');

  const deferredItems = DEFERRED_DECISIONS.map(
    (t) => `<article class="bf-note-item">
  <div class="bf-note-inner">
    <h3>${esc(t.title)}</h3>
    <p>${esc(t.body)}</p>
  </div>
</article>`,
  ).join('\n');

  const printLayersHtml = DEFENSE_LAYERS.map(
    (layer) => `<div class="bf-print-layer-row">
  <div class="bf-print-layer-name"><span class="mono">${esc(layer.order)}</span> ${esc(layer.name)}</div>
  <div class="bf-print-layer-col"><strong>Controles ativos:</strong> ${esc(layer.active.join('; '))}.</div>
  <div class="bf-print-layer-col"><strong>Validação:</strong> ${esc(layer.tested.join('; '))}.</div>
</div>`,
  ).join('\n');

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <meta name="referrer" content="no-referrer" />
  <link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />
  <title>Aplicação prática em produção: VernaPsi</title>
  <link rel="stylesheet" href="/briefing/assets/briefing.css" />
  <script src="/briefing/assets/briefing.js" defer></script>
</head>
<body>
  <header class="bf-topbar">
    <div class="bf-topbar-inner">
      <div class="bf-brand-group">
        <span class="bf-brand">
          <img class="bf-brand-icon" src="/vernapsiicon.png?v=2" width="26" height="26" decoding="async" alt="" aria-hidden="true" />
          ${esc(BRIEFING_META.brand)}
        </span>
        <span class="bf-sep" aria-hidden="true">/</span>
        <span class="bf-breadcrumb">${esc(BRIEFING_META.title)} · ${esc(BRIEFING_META.author)}</span>
        <span id="bf-temp-badge" class="bf-temp-badge tabular-nums">${esc(tempBadgeText)}</span>
      </div>
      <div class="bf-top-actions no-print">
        <span id="bf-live-pill" class="bf-live-pill${telemetry.databaseOk ? '' : ' is-error'} tabular-nums">
          <span class="bf-live-dot" aria-hidden="true"></span>
          <span id="bf-live-text">${telemetry.databaseOk ? `DB OK · ${esc(latLabel)}` : 'DB erro'}</span>
        </span>
        <button type="button" id="bf-btn-refresh" class="bf-btn">Atualizar status</button>
        <button type="button" id="bf-btn-lock" class="bf-btn">Bloquear</button>
        <button type="button" id="bf-btn-print" class="bf-btn bf-btn-primary">Imprimir / PDF</button>
      </div>
    </div>
  </header>

  <main class="bf-main">
    <section class="bf-head">
      <div>
        <h1>Aplicação prática em produção: VernaPsi</h1>
        <p>VernaPsi é uma aplicação web para consultórios de psicologia (agenda, prontuário cifrado e financeiro) rodando em produção em servidor Linux próprio. Abaixo está o que apliquei em rede, infraestrutura e código após concluir CompTIA Security+ (SY0-701), CompTIA Network+ (N10-009) e Cybersecurity Foundations.</p>
      </div>
      <div id="bf-tele-checked" class="bf-head-meta tabular-nums">Atualizado às ${esc(telemetry.checkedAtLabel)}</div>
    </section>

    <section class="bf-kpi-strip" aria-label="Indicadores da revisão">
      <div class="bf-kpi-cell">
        <span class="bf-kpi-label">Achados de segurança</span>
        <div class="bf-kpi-value tabular-nums">${BRIEFING_COUNTS.resolved} <span>/ ${BRIEFING_COUNTS.total}</span></div>
        <div class="bf-seg-bar" role="group" aria-label="${BRIEFING_COUNTS.resolved} corrigidos e ${BRIEFING_COUNTS.kept} decisões aceitas">${segButtons}</div>
        <div class="bf-seg-legend tabular-nums">
          <span class="bf-swatch">${BRIEFING_COUNTS.highResolved}/${BRIEFING_COUNTS.high} alta · ${BRIEFING_COUNTS.resolved} corrigidos</span>
          <span class="bf-swatch is-kept">${BRIEFING_COUNTS.kept} decisões aceitas</span>
        </div>
      </div>

      <div class="bf-kpi-cell">
        <span class="bf-kpi-label">Dependências em produção</span>
        <div class="bf-kpi-value tabular-nums">${BRIEFING_META.runtimeAuditIssues} <span>falhas</span></div>
        <div class="bf-kpi-note">Críticas ou moderadas em runtime no npm audit após atualizar sharp, zod, googleapis e node-cron. Restam apenas transitivas de CLI.</div>
      </div>

      <div class="bf-kpi-cell">
        <span class="bf-kpi-label">Testes automatizados</span>
        <div class="bf-kpi-value tabular-nums">${ts.totals.passed} <span>/ ${ts.totals.total}</span></div>
        <div class="bf-kpi-note tabular-nums">${esc(testsSubtext)}</div>
        <button type="button" id="bf-btn-coverage" class="bf-coverage-trigger no-print" aria-haspopup="dialog" aria-controls="bf-coverage-modal" aria-expanded="false">Ver cobertura por área</button>
      </div>

      <div id="bf-kpi-tele" class="bf-kpi-cell">
        <span class="bf-kpi-label">Ambiente ao vivo</span>
        <div class="bf-kpi-value bf-kpi-status-row">
          <span id="bf-status-dot" class="bf-status-dot${telemetry.databaseOk ? '' : ' is-error'}" aria-hidden="true"></span>
          <span id="bf-kpi-status" class="bf-kpi-status-text">${telemetry.databaseOk ? 'Operacional' : 'Indisponível'}</span>
        </div>
        <div class="bf-tele-grid">
          <div class="bf-tele-item">
            <span class="bf-tele-k">Banco</span>
            <span id="bf-tele-latency" class="bf-tele-v tabular-nums">${telemetry.databaseOk ? esc(latLabel) : 'Indisponível'}</span>
          </div>
          <div class="bf-tele-item">
            <span class="bf-tele-k">Memória</span>
            <span id="bf-tele-memory" class="bf-tele-v tabular-nums">${telemetry.memoryRssMb} MB</span>
          </div>
          <div class="bf-tele-item">
            <span class="bf-tele-k">Borda</span>
            <span id="bf-tele-edge" class="bf-tele-v">${esc(telemetry.edgeLabel)}</span>
          </div>
          <div class="bf-tele-item">
            <span class="bf-tele-k">Uptime</span>
            <span id="bf-tele-uptime" class="bf-tele-v tabular-nums">${esc(telemetry.uptimeLabel)}</span>
          </div>
        </div>
        <div id="bf-tele-flags" class="bf-tele-flags">${esc(flagsText)}</div>
      </div>
    </section>

    <section class="bf-split-wide">
      <article class="bf-card">
        <div class="bf-card-head">
          <div>
            <h2 class="bf-card-title">Do acesso do usuário ao banco de dados</h2>
            <p class="bf-card-sub no-print">Trajeto de cada acesso (paciente ou psicólogo) até o PostgreSQL. Selecione uma camada para ver os controles e como foram testados.</p>
          </div>
        </div>

        <div class="bf-layers-row" role="tablist" aria-label="Etapas da requisição">
          ${layerButtons}
        </div>

        <div class="bf-inspector no-print" role="tabpanel" aria-live="polite">
          <div class="bf-inspector-head">
            <h3 id="bf-insp-title" class="bf-inspector-title">${esc(initialLayer.order)} · ${esc(initialLayer.name)}</h3>
            <span id="bf-insp-summary" class="bf-inspector-summary">${esc(initialLayer.summary)}</span>
          </div>
          <div class="bf-inspector-cols">
            <div class="bf-insp-col">
              <h4>O que está ativo</h4>
              <ul id="bf-insp-active">
                ${initialLayer.active.map((c) => `<li>${esc(c)}</li>`).join('')}
              </ul>
            </div>
            <div class="bf-insp-col">
              <h4>O que isso evita</h4>
              <ul id="bf-insp-prevents">
                ${initialLayer.prevents.map((t) => `<li>${esc(t)}</li>`).join('')}
              </ul>
            </div>
            <div class="bf-insp-col">
              <h4>Como foi testado</h4>
              <ul id="bf-insp-tested">
                ${initialLayer.tested.map((e) => `<li>${esc(e)}</li>`).join('')}
              </ul>
            </div>
          </div>
        </div>

        <div class="bf-print-layers print-only" aria-hidden="true">
          ${printLayersHtml}
        </div>
      </article>

      <article class="bf-card">
        <div class="bf-card-head">
          <div>
            <h2 class="bf-card-title">O que foi encontrado e corrigido por frente</h2>
            <p class="bf-card-sub">Distribuição dos 18 itens levantados na revisão.</p>
          </div>
          <div class="bf-chart-legend">
            <span class="bf-chart-key">Resolvido</span>
            <span class="bf-chart-key is-kept">Mantido assim</span>
          </div>
        </div>

        ${renderStackedFrontChart()}

        <div class="bf-courses">
          <h3 class="bf-courses-title">Onde cada curso entrou na prática</h3>
          ${courseRows}
        </div>
      </article>
    </section>

    <section id="bf-audit-section" class="bf-card">
      <div class="bf-card-head">
        <div>
          <h2 class="bf-card-title">Registro da Revisão Técnica</h2>
          <p class="bf-card-sub">Todos os itens verificados em produção, com o ajuste aplicado e a validação correspondente.</p>
        </div>
        <button type="button" id="bf-btn-criteria" class="bf-criteria-toggle no-print" aria-expanded="false" aria-controls="bf-criteria-box">Ver critério de classificação</button>
      </div>

      <div id="bf-criteria-box" class="bf-criteria-box" aria-label="Critério usado na classificação" hidden>
        <div class="bf-criteria-title">Critério usado na classificação</div>
        <div class="bf-criteria-grid">
          <div class="bf-criteria-item">
            <span class="bf-pill bf-pill-critical">Crítica</span>
            <span>acesso direto a dados clínicos, invasão de conta ou controle do servidor sem autenticação.</span>
          </div>
          <div class="bf-criteria-item">
            <span class="bf-pill bf-pill-high">Alta</span>
            <span>permite contornar a borda, enfraquecer conexão/criptografia ou explorar falha em pacote em uso.</span>
          </div>
          <div class="bf-criteria-item">
            <span class="bf-pill bf-pill-medium">Média</span>
            <span>falha de regra de negócio (exige conta ou condição específica) ou reforço de isolamento e cabeçalhos.</span>
          </div>
          <div class="bf-criteria-item">
            <span class="bf-pill bf-pill-low">Baixa</span>
            <span>ajuste preventivo, higiene de e-mail/logs ou melhoria planejada sem risco imediato.</span>
          </div>
        </div>
      </div>

      <div class="bf-filters no-print">
        <div class="bf-filters-left">
          <div class="bf-tabs" role="group" aria-label="Filtrar por prioridade">
            <button type="button" class="bf-tab-btn" data-filter-priority="all" aria-pressed="false">Todos <span class="bf-tab-count tabular-nums">${BRIEFING_COUNTS.total}</span></button>
            <button type="button" class="bf-tab-btn is-active" data-filter-priority="high" aria-pressed="true">Alta <span class="bf-tab-count tabular-nums">${BRIEFING_COUNTS.high}</span></button>
            <button type="button" class="bf-tab-btn" data-filter-priority="medium" aria-pressed="false">Média <span class="bf-tab-count tabular-nums">${BRIEFING_COUNTS.medium}</span></button>
            <button type="button" class="bf-tab-btn" data-filter-priority="low" aria-pressed="false">Baixa <span class="bf-tab-count tabular-nums">${BRIEFING_COUNTS.low}</span></button>
          </div>
          <input type="search" id="bf-search-input" class="bf-search" placeholder="Buscar por ID ou termo..." aria-label="Buscar na tabela de revisão" autocomplete="off" />
        </div>

        <div class="bf-chip-group" role="group" aria-label="Filtrar por frente">
          <button type="button" class="bf-chip is-active" data-filter-front="all" aria-pressed="true">Todas</button>
          <button type="button" class="bf-chip" data-filter-front="edge" aria-pressed="false">Rede</button>
          <button type="button" class="bf-chip" data-filter-front="auth" aria-pressed="false">Login/Permissões</button>
          <button type="button" class="bf-chip" data-filter-front="appsec" aria-pressed="false">Aplicação</button>
          <button type="button" class="bf-chip" data-filter-front="infra" aria-pressed="false">Infra</button>
        </div>
      </div>

      <div class="bf-filter-meta-row no-print">
        <div class="bf-filter-meta-left">
          <div id="bf-filter-status" class="bf-filter-status tabular-nums">Mostrando ${BRIEFING_COUNTS.high} de ${BRIEFING_COUNTS.total} itens — filtro: Alta</div>
          <button type="button" id="bf-btn-clear-filters" class="bf-clear-btn">Ver todos os ${BRIEFING_COUNTS.total}</button>
        </div>
      </div>

      <div class="bf-print-table-label print-only">Listagem completa — ${BRIEFING_COUNTS.total} itens verificados</div>

      <div class="bf-table-wrap">
        <table class="bf-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Prioridade</th>
              <th>Frente</th>
              <th>O que estava aberto</th>
              <th>O que foi feito</th>
              <th>Como foi validado</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="bf-audit-body">
            ${auditRows}
            <tr id="bf-empty-row" hidden>
              <td colspan="7" class="bf-empty-cell">Nenhum item combina com os filtros atuais. Limpe os filtros ou tente outro termo.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="bf-split-even">
      <article class="bf-card">
        <div class="bf-card-head">
          <div>
            <h2 class="bf-card-title">Testes tentando burlar o sistema (6 cenários)</h2>
            <p class="bf-card-sub">Cenários automatizados direto na API. Clique em um item para ver o que é testado.</p>
          </div>
        </div>
        <div class="bf-vector-list">
          ${ruleRows}
        </div>
      </article>

      <article class="bf-card">
        <div class="bf-card-head">
          <div>
            <h2 class="bf-card-title">Decisões tomadas nos ajustes</h2>
            <p class="bf-card-sub">Onde optei por equilibrar segurança sem travar o uso do sistema.</p>
          </div>
        </div>
        <div class="bf-notes-list">
          ${deferredItems}
        </div>
      </article>
    </section>

    <footer class="bf-footer no-print">
      <span>VernaPsi · Resumo técnico</span>
      <span>Válido até ${esc(expiresLabel)}</span>
    </footer>
  </main>

  <div id="bf-coverage-modal" class="bf-modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="bf-cov-title" hidden>
    <div class="bf-modal-card">
      <div class="bf-modal-head">
        <div>
          <h2 id="bf-cov-title" class="bf-modal-title">Cobertura automatizada por área</h2>
          <p class="bf-modal-sub tabular-nums">${ts.totals.passed} de ${ts.totals.total} verificações aprovadas em ${ts.totals.suites} suítes${generatedDateLabel ? ` · última sincronização em ${esc(generatedDateLabel)}` : ''}.</p>
        </div>
        <button type="button" id="bf-cov-close" class="bf-modal-close" aria-label="Fechar detalhamento">&times;</button>
      </div>

      <div class="bf-cov-layers tabular-nums">
        <div class="bf-cov-layer-box">
          <span class="bf-cov-layer-k">Unitários</span>
          <strong class="bf-cov-layer-v">${ts.layers.unit.passed} / ${ts.layers.unit.total}</strong>
          <span class="bf-cov-layer-s">${ts.layers.unit.suites} ${ts.layers.unit.suites === 1 ? 'suíte' : 'suítes'}</span>
        </div>
        <div class="bf-cov-layer-box">
          <span class="bf-cov-layer-k">PostgreSQL real</span>
          <strong class="bf-cov-layer-v">${ts.layers.integrationPg.passed} / ${ts.layers.integrationPg.total}</strong>
          <span class="bf-cov-layer-s">${ts.layers.integrationPg.suites} ${ts.layers.integrationPg.suites === 1 ? 'suíte' : 'suítes'}</span>
        </div>
        <div class="bf-cov-layer-box">
          <span class="bf-cov-layer-k">Fluxos E2E</span>
          <strong class="bf-cov-layer-v">${ts.layers.e2e.passed} / ${ts.layers.e2e.total}</strong>
          <span class="bf-cov-layer-s">${ts.layers.e2e.suites} ${ts.layers.e2e.suites === 1 ? 'suíte' : 'suítes'}</span>
        </div>
      </div>

      <div class="bf-cov-list">
        ${coverageDomainRows}
      </div>
    </div>
  </div>
</body>
</html>`;
}
