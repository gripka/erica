import { PublicSiteConfig, resolvePublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_BASE_CSS,
  VERNAPSI_HEAD_ASSETS,
  VERNAPSI_PUBLIC_CHROME_SCRIPT,
  renderSocialMetaTags,
  renderVernaPsiFooter,
  renderVernaPsiHeader,
  serializeSafeJsonLd,
} from './brand-theme';

export type PlanPageTier = 'solo' | 'shared_room' | 'clinic';

interface PlansFaqItem {
  question: string;
  answer: string;
}

const PLANS_FAQ_ITEMS: PlansFaqItem[] = [
  {
    question: 'Se eu dividir sala, o outro psicólogo vê o nome dos meus pacientes?',
    answer:
      'Não. Na agenda do colega aparece apenas um aviso discreto de Sala ocupada naquele horário. Seus pacientes, evoluções, prontuários, documentos e valores ficam sempre separados e visíveis somente para você.',
  },
  {
    question: 'A recepcionista na clínica consegue abrir evoluções ou documentos?',
    answer:
      'Não. O acesso da recepção é bloqueado para qualquer conteúdo clínico. Quando você autoriza, ela organiza horários, salas e cobranças, mas nunca consegue abrir prontuários, anamneses ou documentos emitidos.',
  },
  {
    question: 'Posso começar sozinho e mudar depois sem perder meus dados?',
    answer:
      'Sim. Você pode começar no formato Autônomo e passar para Sala compartilhada ou Clínica quando o consultório crescer. Sua agenda, seus pacientes, seu histórico de sessões e todos os prontuários continuam intactos.',
  },
  {
    question: 'Funciona bem no celular durante o intervalo entre atendimentos?',
    answer:
      'Sim. Você pode consultar a agenda do dia, confirmar horários, registrar evoluções rápidas e conferir pagamentos diretamente pelo celular ou no computador, com o Modo Privacidade para ocultar nomes e valores na tela.',
  },
  {
    question: 'O que acontece com meus prontuários se eu pausar ou encerrar o uso?',
    answer:
      'Seus registros continuam seus. Mesmo em modo leitura ou após encerramento, a consulta e a exportação de prontuários, evoluções e documentos permanecem liberadas para você cumprir com tranquilidade o prazo de guarda profissional.',
  },
  {
    question: 'Como funciona o acesso antecipado enquanto a assinatura online não abre?',
    answer:
      'Liberamos novas contas por lotes com código de convite enviado pela nossa equipe. Se você já recebeu um código, basta acessar a página de convite; se ainda não tem, preencha o formulário abaixo e avisaremos assim que sua vaga abrir.',
  },
];

interface ComparisonRow {
  label: string;
  solo: boolean | string;
  shared: boolean | string;
  clinic: boolean | string;
}

interface ComparisonGroup {
  title: string;
  rows: ComparisonRow[];
}

const COMPARISON_GROUPS: ComparisonGroup[] = [
  {
    title: 'Agenda e horários',
    rows: [
      { label: 'Agenda visual no computador e no celular', solo: true, shared: true, clinic: true },
      { label: 'Ligação com Google Calendar e Google Meet', solo: true, shared: true, clinic: true },
      { label: 'Link de agendamento com aprovação manual', solo: 'Individual', shared: 'Individual', clinic: 'Individual + página da clínica' },
      { label: 'Remarcação arrastando horários na grade', solo: true, shared: true, clinic: true },
      { label: 'Horários online independentes da sala física', solo: true, shared: true, clinic: true },
    ],
  },
  {
    title: 'Prontuário e documentos',
    rows: [
      { label: 'Prontuário e evoluções no padrão do CFP', solo: true, shared: true, clinic: true },
      { label: 'Sigilo individual de prontuário e anamnese', solo: true, shared: true, clinic: true },
      { label: 'Modo Privacidade para ocultar nomes e valores', solo: true, shared: true, clinic: true },
      { label: 'Documentos em PDF com papel timbrado', solo: 'Timbre próprio', shared: 'Timbre próprio', clinic: 'Timbre próprio + logo da clínica' },
      { label: 'Exportação de prontuários e documentos', solo: true, shared: true, clinic: true },
    ],
  },
  {
    title: 'Salas e equipe',
    rows: [
      { label: 'Divisão de sala física com bloqueio automático', solo: false, shared: '1 sala', clinic: 'Múltiplas salas' },
      { label: 'Aviso discreto de Sala ocupada sem nomes', solo: false, shared: true, clinic: true },
      { label: 'Visão por sala na agenda', solo: false, shared: false, clinic: true },
      { label: 'Perfil de recepção sem acesso clínico', solo: false, shared: false, clinic: true },
      { label: 'Histórico de ações operacionais da equipe', solo: false, shared: false, clinic: true },
    ],
  },
  {
    title: 'Financeiro e rotina',
    rows: [
      { label: 'Controle de sessões pagas e em aberto', solo: true, shared: true, clinic: true },
      { label: 'Cobrança por Pix e emissão de recibos', solo: true, shared: true, clinic: true },
      { label: 'Apoio organizado ao Receita Saúde', solo: true, shared: true, clinic: true },
      { label: 'Resumo do dia, caixa e horários livres', solo: true, shared: true, clinic: true },
      { label: 'Fechamento de repasses e uso das salas', solo: false, shared: false, clinic: true },
    ],
  },
];

interface PlanCardDef {
  tier: PlanPageTier;
  name: string;
  badge?: string;
  tagline: string;
  structure: string;
  inherits: string;
  features: string[];
}

const PLAN_CARDS: PlanCardDef[] = [
  {
    tier: 'solo',
    name: 'Autônomo',
    tagline: 'Para quem atende por conta própria com calma.',
    structure: '1 psicólogo · Online e presencial',
    inherits: 'Incluído no plano:',
    features: [
      'Agenda ligada ao Google Calendar e Meet',
      'Link de agendamento com aprovação manual',
      'Prontuário e evoluções no padrão do CFP',
      'Documentos e papel timbrado em PDF com sua logo',
      'Financeiro com Pix, recibos e apoio ao Receita Saúde',
    ],
  },
  {
    tier: 'shared_room',
    name: 'Sala compartilhada',
    tagline: 'Para colegas que dividem uma sala com independência.',
    structure: '2+ psicólogos · 1 sala compartilhada',
    inherits: 'Tudo do Autônomo, mais:',
    features: [
      'Bloqueio automático da sala sem expor pacientes',
      'Aviso discreto de Sala ocupada na grade do colega',
      'Horários online livres para cada profissional',
      'Contas, prontuários, documentos e caixa separados',
      'Intervalo opcional entre sessões presenciais',
    ],
  },
  {
    tier: 'clinic',
    name: 'Clínica',
    tagline: 'Para equipes com várias salas e apoio de recepção.',
    structure: 'Equipe · Múltiplas salas e recepção',
    inherits: 'Tudo de Sala compartilhada, mais:',
    features: [
      'Múltiplas salas com visão por sala na agenda',
      'Recepção organiza horários sem abrir prontuários',
      'Página pública da clínica com os profissionais',
      'Logo da clínica mantendo o CRP individual',
      'Fechamento de repasses e uso das salas',
    ],
  },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderCheckIcon(): string {
  return '<svg class="cmp-check" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-label="Incluído"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>';
}

function renderDashIcon(): string {
  return '<span class="cmp-dash" aria-label="Não incluído">&mdash;</span>';
}

function renderCellValue(val: boolean | string): string {
  if (val === true) return renderCheckIcon();
  if (val === false) return renderDashIcon();
  return `<span class="cmp-text">${escapeHtml(val)}</span>`;
}

export function renderPlansPage(
  site: PublicSiteConfig = resolvePublicSiteConfig(),
  initialPlan: PlanPageTier = 'solo',
  options?: { mostPopularTier?: PlanPageTier },
): string {
  const mostPopularTier: PlanPageTier =
    options?.mostPopularTier === 'shared_room' || options?.mostPopularTier === 'clinic'
      ? options.mostPopularTier
      : 'solo';
  const safeInitialPlan: PlanPageTier =
    initialPlan === 'shared_room' || initialPlan === 'clinic' || initialPlan === 'solo'
      ? initialPlan
      : mostPopularTier;

  const pageTitle = 'Planos · VernaPsi — Autônomo, Sala compartilhada e Clínica';
  const pageDescription =
    'Compare os formatos do VernaPsi para atendimento autônomo, sala compartilhada e clínica. Prontuário sempre individual e acesso antecipado por código de convite.';
  const canonicalUrl = `${site.baseUrl}/planos`;
  const metaTags = renderSocialMetaTags({
    title: pageTitle,
    description: pageDescription,
    path: '/planos',
    site,
    robots: 'index',
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Início',
            item: `${site.baseUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Planos',
            item: canonicalUrl,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: PLANS_FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };

  const faqHtml = PLANS_FAQ_ITEMS.map(
    (item, idx) => `
          <div class="faq-item">
            <button class="faq-trigger" type="button" aria-expanded="false" aria-controls="plans-faq-panel-${idx + 1}" id="plans-faq-btn-${idx + 1}">
              <span>${escapeHtml(item.question)}</span>
              <svg class="faq-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <div class="faq-panel" id="plans-faq-panel-${idx + 1}" role="region" aria-labelledby="plans-faq-btn-${idx + 1}">
              <div class="faq-panel-inner">
                <p>${escapeHtml(item.answer)}</p>
              </div>
            </div>
          </div>`,
  ).join('\n');

  const compareBodyHtml = COMPARISON_GROUPS.map(
    (group) => `
              <tr class="cmp-group-row">
                <th scope="colgroup" colspan="4">${escapeHtml(group.title)}</th>
              </tr>
              ${group.rows
                .map(
                  (row) => `
              <tr class="cmp-data-row">
                <th scope="row" class="cmp-feat">${escapeHtml(row.label)}</th>
                <td class="cmp-val" data-plan-col="solo">${renderCellValue(row.solo)}</td>
                <td class="cmp-val" data-plan-col="shared_room">${renderCellValue(row.shared)}</td>
                <td class="cmp-val" data-plan-col="clinic">${renderCellValue(row.clinic)}</td>
              </tr>`,
                )
                .join('')}`,
  ).join('\n');

  const checkSvg =
    '<svg class="plan-check" width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>';

  const planCardsHtml = PLAN_CARDS.map((card) => {
    const isSelected = card.tier === safeInitialPlan;
    const featuresHtml = card.features
      .map((feat) => `<li>${checkSvg}<span>${escapeHtml(feat)}</span></li>`)
      .join('\n              ');
    const badgeHtml = card.tier === mostPopularTier
      ? '<span class="plan-popular-tag">Mais procurado</span>'
      : '';

    return `
          <article class="plan-card${isSelected ? ' is-selected' : ''}" data-plan-card="${card.tier}" data-plan-tier="${card.tier}" role="radio" tabindex="0" aria-checked="${isSelected ? 'true' : 'false'}" aria-labelledby="plan-name-${card.tier}">
            <div class="plan-card-head">
              <div class="plan-badge-slot">${badgeHtml}</div>
              <h2 id="plan-name-${card.tier}" class="plan-name">${escapeHtml(card.name)}</h2>
              <p class="plan-tagline">${escapeHtml(card.tagline)}</p>
              <div class="plan-meta-strip">
                <span class="plan-structure">${escapeHtml(card.structure)}</span>
                <span class="plan-meta-status">Liberação por convite</span>
              </div>
            </div>
            <p class="plan-inherits">${escapeHtml(card.inherits)}</p>
            <ul class="plan-features">
              ${featuresHtml}
            </ul>
            <div class="plan-actions">
              <a class="plan-cta-primary ${isSelected ? 'btn-primary' : 'btn-secondary'}" href="#pedir-acesso" data-waitlist-plan="${card.tier}">Pedir acesso antecipado</a>
              <div class="plan-secondary-actions">
                <a class="plan-invite-link" href="/acesso">Já tenho um código de convite</a>
                <button class="plan-btn-disabled" type="button" disabled aria-disabled="true">Assinatura online em breve</button>
              </div>
            </div>
          </article>`;
  }).join('\n');

  const headerColumns: Array<{ tier: PlanPageTier; label: string }> = [
    { tier: 'solo', label: 'Autônomo' },
    { tier: 'shared_room', label: 'Sala compartilhada' },
    { tier: 'clinic', label: 'Clínica' },
  ];

  const desktopColsHtml = headerColumns
    .map((col) => {
      const isSelected = col.tier === safeInitialPlan;
      return `<th scope="col" data-plan-col="${col.tier}"><button type="button" class="cmp-col-btn${isSelected ? ' is-active' : ''}" data-select-plan="${col.tier}" aria-pressed="${isSelected ? 'true' : 'false'}">${escapeHtml(col.label)}</button></th>`;
    })
    .join('\n                ');

  const mobileTabsHtml = headerColumns
    .map((col) => {
      const isSelected = col.tier === safeInitialPlan;
      return `<button type="button" role="tab" class="cmp-mobile-tab${isSelected ? ' is-active' : ''}" data-select-plan="${col.tier}" aria-selected="${isSelected ? 'true' : 'false'}">${escapeHtml(col.label)}</button>`;
    })
    .join('\n          ');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(pageTitle)}</title>
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />${metaTags}
  ${VERNAPSI_HEAD_ASSETS}
  <script type="application/ld+json">${serializeSafeJsonLd(jsonLd)}</script>
  <style>
${VERNAPSI_BASE_CSS}

    body {
      overflow-x: clip;
    }

    .plans-main {
      flex: 1;
      overflow-x: clip;
      padding-bottom: clamp(56px, 7vw, 96px);
    }

    /* Compact above-the-fold hero */
    .plans-hero {
      padding: clamp(24px, 2.6vw, 32px) 0 clamp(18px, 2vw, 24px);
      text-align: center;
    }

    .plans-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin: 0 auto 10px;
      padding: 4px 12px;
      border-radius: 999px;
      background: var(--brand-soft);
      border: 1px solid var(--brand-border);
      color: var(--brand-deep);
      font-size: 0.78rem;
      font-weight: 600;
      line-height: 1.3;
    }

    .plans-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--leaf);
      flex-shrink: 0;
    }

    .plans-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(1.75rem, 2.8vw, 2.35rem);
      line-height: 1.12;
      letter-spacing: -0.02em;
      color: var(--ink);
      margin: 0 auto 8px;
      max-width: 780px;
      text-wrap: balance;
    }

    .plans-subtitle {
      font-size: 0.96rem;
      line-height: 1.48;
      color: var(--ink-soft);
      margin: 0 auto;
      max-width: 860px;
      text-wrap: pretty;
    }

    /* Interactive 3-Plan Grid */
    .plans-section {
      padding-top: 6px;
    }

    .plans-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px;
      align-items: stretch;
    }

    .plan-card {
      position: relative;
      height: 100%;
      background: rgba(255, 255, 255, 0.78);
      border: 1px solid rgba(19, 74, 49, 0.14);
      border-radius: 16px;
      padding: 18px 20px 18px;
      display: flex;
      flex-direction: column;
      min-width: 0;
      cursor: pointer;
      box-shadow: 0 1px 2px rgba(18, 35, 27, 0.03);
      transition: border-color 200ms ease, box-shadow 220ms ease, background-color 200ms ease;
    }

    .plan-card:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 3px;
    }

    .plan-card.is-selected {
      background: var(--surface);
      border-color: var(--brand);
      box-shadow: 0 0 0 1.5px var(--brand), 0 14px 32px -18px rgba(19, 74, 49, 0.24);
    }

    .plan-card-head {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .plan-badge-slot {
      min-height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 6px;
    }

    .plan-name {
      margin: 0 0 5px;
      font-family: var(--font-display);
      font-size: 1.48rem;
      font-weight: 600;
      line-height: 1.1;
      letter-spacing: -0.018em;
      color: var(--ink);
      text-align: center;
    }

    .plan-card.is-selected .plan-name {
      color: var(--brand-deep);
    }

    .plan-popular-tag {
      display: inline-flex;
      align-items: center;
      padding: 3px 10px;
      border-radius: 999px;
      background: var(--brand-soft);
      border: 1px solid var(--brand-border);
      color: var(--brand-deep);
      font-size: 0.72rem;
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
    }

    .plan-tagline {
      margin: 0 0 11px;
      font-size: 0.87rem;
      line-height: 1.38;
      color: var(--ink-soft);
      min-height: 2.7em;
      text-align: center;
      max-width: 34ch;
    }

    .plan-meta-strip {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 2px;
      padding: 8px 11px;
      margin-bottom: 12px;
      border-radius: 10px;
      background: var(--paper);
      border: 1px solid var(--rule);
      font-variant-numeric: tabular-nums;
      transition: background-color 180ms ease, border-color 180ms ease;
    }

    .plan-card.is-selected .plan-meta-strip {
      background: #f3f8f5;
      border-color: var(--brand-border);
    }

    .plan-structure {
      font-size: 0.8rem;
      font-weight: 650;
      color: var(--ink);
      line-height: 1.3;
    }

    .plan-meta-status {
      font-size: 0.74rem;
      font-weight: 500;
      color: var(--ink-soft);
      line-height: 1.3;
    }

    .plan-inherits {
      margin: 0 0 9px;
      font-size: 0.8rem;
      font-weight: 650;
      color: var(--brand);
      line-height: 1.3;
      text-align: center;
    }

    .plan-features {
      list-style: none;
      padding: 0;
      margin: 0 0 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1;
      text-align: left;
    }

    .plan-features li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 0.855rem;
      line-height: 1.38;
      color: var(--ink);
    }

    .plan-check {
      flex-shrink: 0;
      margin-top: 2px;
      color: var(--brand);
    }

    .plan-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: auto;
    }

    .plan-cta-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 44px;
      padding: 10px 16px;
      border-radius: 10px;
      font-family: inherit;
      font-size: 0.9rem;
      font-weight: 650;
      text-decoration: none;
      cursor: pointer;
      transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
    }

    .plan-cta-primary.btn-primary {
      background: var(--brand);
      color: var(--paper);
      border: 1px solid var(--brand);
    }

    .plan-cta-primary.btn-secondary {
      background: var(--surface);
      color: var(--brand);
      border: 1px solid var(--brand-border);
    }

    .plan-secondary-actions {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding-top: 2px;
    }

    .plan-invite-link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 28px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--brand);
      text-decoration: underline;
      text-underline-offset: 3px;
      text-decoration-color: rgba(19, 74, 49, 0.32);
      transition: text-decoration-color 160ms ease, color 160ms ease;
    }

    .plan-btn-disabled {
      width: 100%;
      min-height: 32px;
      padding: 4px 12px;
      border-radius: 8px;
      border: 1px dashed var(--rule-strong);
      background: var(--paper);
      color: var(--ink-soft);
      font-family: inherit;
      font-size: 0.76rem;
      font-weight: 500;
      cursor: not-allowed;
      opacity: 0.88;
    }

    /* Comparison table */
    .compare-section {
      padding-top: clamp(48px, 6.5vw, 80px);
    }

    .section-head-center {
      text-align: center;
      max-width: 62ch;
      margin: 0 auto 24px;
    }

    .plans-section-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(1.75rem, 3vw, 2.35rem);
      line-height: 1.12;
      letter-spacing: -0.02em;
      color: var(--ink);
      margin: 0 0 8px;
      text-wrap: balance;
    }

    .plans-section-sub {
      font-size: 0.96rem;
      color: var(--ink-soft);
      margin: 0;
      line-height: 1.56;
      text-wrap: pretty;
    }

    .cmp-mobile-tabs {
      display: none;
    }

    .compare-table-wrap {
      width: 100%;
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: 16px;
      overflow-x: auto;
    }

    .compare-table {
      width: 100%;
      min-width: 660px;
      border-collapse: collapse;
      font-size: 0.9rem;
    }

    .compare-table thead th {
      padding: 0;
      text-align: center;
      font-weight: 700;
      font-size: 0.92rem;
      color: var(--ink);
      border-bottom: 1px solid var(--rule);
      background: var(--paper);
      transition: background-color 200ms ease, color 200ms ease, box-shadow 200ms ease;
    }

    .compare-table thead th:first-child {
      padding: 15px 18px;
      text-align: left;
      width: 42%;
    }

    .cmp-col-btn {
      appearance: none;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 50px;
      padding: 14px 16px;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
      transition: color 180ms ease;
    }

    .cmp-col-btn:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: -3px;
    }

    @media (min-width: 861px) {
      .compare-table-wrap {
        overflow: visible;
      }
      .compare-table thead th {
        position: sticky;
        top: 64px;
        z-index: 4;
      }
      .compare-table thead th:first-child {
        border-top-left-radius: 15px;
      }
      .compare-table thead th:last-child {
        border-top-right-radius: 15px;
      }
    }

    .cmp-group-row th {
      padding: 11px 18px;
      text-align: left;
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.015em;
      color: var(--brand);
      background: var(--paper-subtle);
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
    }

    .cmp-data-row {
      transition: background-color 140ms ease;
    }

    .cmp-feat {
      padding: 12px 18px;
      text-align: left;
      font-weight: 500;
      color: var(--ink);
      border-bottom: 1px solid var(--rule);
    }

    .cmp-val {
      padding: 12px 14px;
      text-align: center;
      border-bottom: 1px solid var(--rule);
      vertical-align: middle;
      transition: background-color 200ms ease, box-shadow 200ms ease;
    }

    .compare-table tbody tr:last-child th,
    .compare-table tbody tr:last-child td {
      border-bottom: 0;
    }

    /* Active column sync driven by data-selected-plan */
    .compare-table-wrap[data-selected-plan="solo"] thead th[data-plan-col="solo"],
    .compare-table-wrap[data-selected-plan="shared_room"] thead th[data-plan-col="shared_room"],
    .compare-table-wrap[data-selected-plan="clinic"] thead th[data-plan-col="clinic"] {
      background: #eaf3ee;
      color: var(--brand);
      font-weight: 700;
      box-shadow: inset 0 2px 0 var(--brand), inset 1px 0 0 rgba(19, 74, 49, 0.16), inset -1px 0 0 rgba(19, 74, 49, 0.16);
    }

    .compare-table-wrap[data-selected-plan="solo"] td[data-plan-col="solo"],
    .compare-table-wrap[data-selected-plan="shared_room"] td[data-plan-col="shared_room"],
    .compare-table-wrap[data-selected-plan="clinic"] td[data-plan-col="clinic"] {
      background: rgba(19, 74, 49, 0.045);
      box-shadow: inset 1px 0 0 rgba(19, 74, 49, 0.12), inset -1px 0 0 rgba(19, 74, 49, 0.12);
    }

    .compare-table-wrap[data-selected-plan="solo"] tbody tr:last-child td[data-plan-col="solo"],
    .compare-table-wrap[data-selected-plan="shared_room"] tbody tr:last-child td[data-plan-col="shared_room"],
    .compare-table-wrap[data-selected-plan="clinic"] tbody tr:last-child td[data-plan-col="clinic"] {
      box-shadow: inset 1px 0 0 rgba(19, 74, 49, 0.12), inset -1px 0 0 rgba(19, 74, 49, 0.12), inset 0 -2px 0 var(--brand);
    }

    .cmp-check {
      display: inline-block;
      color: var(--brand);
      vertical-align: middle;
    }

    .cmp-dash {
      color: var(--ink-soft);
      opacity: 0.5;
      font-weight: 500;
    }

    .cmp-text {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--ink);
      line-height: 1.35;
    }

    /* Trust & Confidentiality Strip */
    .trust-section {
      padding-top: clamp(48px, 6.5vw, 80px);
    }

    .trust-band {
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
      padding: clamp(28px, 4vw, 44px) 0;
    }

    .trust-head {
      max-width: 56ch;
      margin: 0 auto clamp(24px, 3.5vw, 36px);
      text-align: center;
    }

    .trust-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 28px;
    }

    .trust-item {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 0 2px;
    }

    .trust-item + .trust-item {
      border-left: 1px solid var(--rule);
      padding-left: 28px;
    }

    .trust-icon {
      width: 24px;
      height: 24px;
      color: var(--brand);
    }

    .trust-item h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.015em;
    }

    .trust-item p {
      margin: 0;
      font-size: 0.91rem;
      line-height: 1.58;
      color: var(--ink-soft);
      text-wrap: pretty;
    }

    /* FAQ Accordion */
    .plans-faq-section {
      padding-top: clamp(48px, 6.5vw, 80px);
    }

    .faq-list {
      max-width: 780px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .faq-item {
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: 14px;
      overflow: hidden;
      transition: border-color 180ms ease;
    }

    .faq-item.is-open {
      border-color: var(--brand-border);
    }

    .faq-trigger {
      width: 100%;
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--ink);
      font-family: inherit;
      font-size: 0.96rem;
      font-weight: 600;
      line-height: 1.4;
      padding: 17px 22px;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-height: 52px;
    }

    .faq-chevron {
      flex-shrink: 0;
      color: var(--brand);
      transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .faq-item.is-open .faq-chevron {
      transform: rotate(180deg);
    }

    .faq-panel {
      display: grid;
      grid-template-rows: 0fr;
      transition: grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .faq-item.is-open .faq-panel {
      grid-template-rows: 1fr;
    }

    .faq-panel-inner {
      overflow: hidden;
    }

    .faq-panel-inner p {
      margin: 0;
      padding: 0 22px 19px;
      font-size: 0.93rem;
      line-height: 1.62;
      color: var(--ink-soft);
      text-wrap: pretty;
    }

    /* Final early-access waitlist band */
    .waitlist-section {
      padding-top: clamp(48px, 6.5vw, 80px);
      scroll-margin-top: 84px;
    }

    .waitlist-card {
      max-width: 720px;
      margin: 0 auto;
      padding: clamp(26px, 4vw, 40px);
      border-radius: 18px;
      background: #f3f8f5;
      border: 1px solid var(--brand-border);
    }

    .waitlist-head {
      margin-bottom: 0;
    }

    .waitlist-invite-row {
      margin-top: 12px;
      text-align: center;
      font-size: 0.9rem;
      color: var(--ink-soft);
    }

    .waitlist-invite-row a {
      color: var(--brand);
      font-weight: 650;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .waitlist-form {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      margin-top: 22px;
    }

    .waitlist-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .waitlist-field-full {
      grid-column: 1 / -1;
    }

    .waitlist-field label {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--ink);
    }

    .waitlist-field input,
    .waitlist-field select,
    .waitlist-field textarea {
      width: 100%;
      min-height: 46px;
      padding: 10px 14px;
      border-radius: 10px;
      border: 1px solid var(--rule-strong);
      background: var(--surface);
      color: var(--ink);
      font: inherit;
      font-size: 16px;
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }

    .waitlist-field textarea {
      min-height: 82px;
      resize: vertical;
    }

    .waitlist-field input:focus-visible,
    .waitlist-field select:focus-visible,
    .waitlist-field textarea:focus-visible {
      outline: none;
      border-color: var(--brand);
      box-shadow: 0 0 0 3px rgba(19, 74, 49, 0.14);
    }

    .waitlist-submit-btn {
      appearance: none;
      width: 100%;
      min-height: 48px;
      padding: 0 24px;
      border-radius: 11px;
      border: 0;
      background: var(--brand);
      color: var(--paper);
      font: inherit;
      font-size: 0.95rem;
      font-weight: 650;
      cursor: pointer;
      transition: background-color 160ms ease;
    }

    .waitlist-submit-btn:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }

    .waitlist-msg {
      margin-top: 14px;
      padding: 12px 14px;
      border-radius: 10px;
      font-size: 0.9rem;
      line-height: 1.5;
      display: none;
    }

    .waitlist-msg.is-ok {
      display: block;
      background: var(--surface);
      border: 1px solid var(--brand-border);
      color: var(--brand-deep);
    }

    .waitlist-msg.is-error {
      display: block;
      background: #fef2f2;
      border: 1px solid #f3c6c6;
      color: #991b1b;
    }

    @media (hover: hover) and (pointer: fine) {
      .plan-card:not(.is-selected):hover {
        background: var(--surface);
        border-color: rgba(19, 74, 49, 0.34);
        box-shadow: 0 8px 24px -14px rgba(19, 74, 49, 0.16);
      }
      .plan-cta-primary.btn-primary:hover {
        background: var(--brand-deep);
        border-color: var(--brand-deep);
      }
      .plan-cta-primary.btn-secondary:hover {
        background: var(--brand-soft);
        border-color: var(--brand);
      }
      .plan-invite-link:hover {
        text-decoration-color: var(--brand);
        color: var(--brand-deep);
      }
      .cmp-col-btn:not(.is-active):hover {
        background: rgba(19, 74, 49, 0.05);
        color: var(--brand);
      }
      .cmp-data-row:hover {
        background: rgba(19, 74, 49, 0.02);
      }
      .faq-item:hover {
        border-color: var(--brand-border);
      }
      .waitlist-submit-btn:hover:not(:disabled) {
        background: var(--brand-deep);
      }
    }

    @media (max-width: 960px) {
      .plans-grid {
        grid-template-columns: 1fr;
        max-width: 540px;
        margin: 0 auto;
      }
      .plan-tagline {
        min-height: 0;
      }
      .plan-badge-slot:empty {
        display: none;
      }
      .trust-grid {
        grid-template-columns: 1fr;
        gap: 24px;
        max-width: 540px;
        margin: 0 auto;
      }
      .trust-item + .trust-item {
        border-left: 0;
        border-top: 1px solid var(--rule);
        padding-left: 0;
        padding-top: 22px;
      }
    }

    @media (max-width: 768px) {
      .cmp-mobile-tabs {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 4px;
        padding: 4px;
        margin-bottom: 12px;
        border-radius: 12px;
        background: var(--paper-subtle);
        border: 1px solid var(--rule);
      }
      .cmp-mobile-tab {
        appearance: none;
        border: 0;
        background: transparent;
        color: var(--ink-soft);
        font-family: inherit;
        font-size: 0.78rem;
        font-weight: 600;
        line-height: 1.2;
        min-height: 44px;
        padding: 6px 6px;
        border-radius: 9px;
        cursor: pointer;
        transition: background-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
      }
      .cmp-mobile-tab.is-active {
        background: var(--surface);
        color: var(--brand-deep);
        box-shadow: 0 1px 3px rgba(18, 35, 27, 0.1);
      }
      .compare-table-wrap {
        overflow-x: hidden;
      }
      .compare-table {
        min-width: 0;
        width: 100%;
      }
      .compare-table thead th:first-child {
        width: 62%;
      }
      .compare-table thead th[data-plan-col],
      .compare-table tbody td[data-plan-col] {
        display: none;
      }
      .compare-table-wrap[data-selected-plan="solo"] thead th[data-plan-col="solo"],
      .compare-table-wrap[data-selected-plan="solo"] tbody td[data-plan-col="solo"],
      .compare-table-wrap[data-selected-plan="shared_room"] thead th[data-plan-col="shared_room"],
      .compare-table-wrap[data-selected-plan="shared_room"] tbody td[data-plan-col="shared_room"],
      .compare-table-wrap[data-selected-plan="clinic"] thead th[data-plan-col="clinic"],
      .compare-table-wrap[data-selected-plan="clinic"] tbody td[data-plan-col="clinic"] {
        display: table-cell;
      }
      .compare-table-wrap[data-selected-plan="solo"] td[data-plan-col="solo"],
      .compare-table-wrap[data-selected-plan="shared_room"] td[data-plan-col="shared_room"],
      .compare-table-wrap[data-selected-plan="clinic"] td[data-plan-col="clinic"] {
        box-shadow: none;
      }
      .compare-table-wrap[data-selected-plan="solo"] thead th[data-plan-col="solo"],
      .compare-table-wrap[data-selected-plan="shared_room"] thead th[data-plan-col="shared_room"],
      .compare-table-wrap[data-selected-plan="clinic"] thead th[data-plan-col="clinic"] {
        box-shadow: inset 0 2px 0 var(--brand);
      }
      .cmp-col-btn {
        cursor: default;
        padding: 12px 10px;
        font-size: 0.84rem;
      }
      .cmp-feat {
        padding: 11px 12px;
        font-size: 0.85rem;
      }
      .cmp-val {
        padding: 11px 10px;
      }
      .waitlist-form {
        grid-template-columns: 1fr;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .faq-panel,
      .faq-chevron,
      .plan-card,
      .plan-meta-strip,
      .plan-cta-primary,
      .cmp-col-btn,
      .cmp-mobile-tab,
      .cmp-val,
      .compare-table thead th,
      .waitlist-submit-btn {
        transition: none !important;
      }
    }
  </style>
</head>
<body>
  ${renderVernaPsiHeader('plans')}

  <main class="plans-main">
    <section class="plans-hero" aria-labelledby="plans-page-title">
      <div class="wrap">
        <div class="plans-status-pill hero-anim">
          <span class="plans-status-dot" aria-hidden="true"></span>
          <span>Acesso antecipado · Liberação por convite</span>
        </div>
        <h1 id="plans-page-title" class="plans-title hero-anim">Planos pensados para o ritmo do seu consultório.</h1>
        <p class="plans-subtitle hero-anim">Comece atendendo sozinho e evolua para sala compartilhada ou clínica sem migrar prontuários nem perder o sigilo.</p>
      </div>
    </section>

    <section class="plans-section" aria-label="Planos disponíveis">
      <div class="wrap">
        <div id="plans-grid" class="plans-grid hero-anim" role="radiogroup" aria-label="Escolha o plano para comparar">
          ${planCardsHtml}
        </div>
      </div>
    </section>

    <section class="compare-section" aria-labelledby="compare-heading">
      <div class="wrap">
        <div class="section-head-center scroll-reveal">
          <h2 id="compare-heading" class="plans-section-title">Compare ponto a ponto.</h2>
          <p class="plans-section-sub">Clique em qualquer card acima ou no título da coluna para destacar os recursos do plano.</p>
        </div>
        <div class="cmp-mobile-tabs" role="tablist" aria-label="Escolher plano na comparação">
          ${mobileTabsHtml}
        </div>
        <div id="compare-table-wrap" class="compare-table-wrap scroll-reveal" data-selected-plan="${safeInitialPlan}">
          <table class="compare-table">
            <thead>
              <tr>
                <th scope="col">Recurso</th>
                ${desktopColsHtml}
              </tr>
            </thead>
            <tbody>${compareBodyHtml}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="trust-section" aria-labelledby="trust-heading">
      <div class="wrap">
        <div class="trust-band scroll-reveal">
          <div class="trust-head">
            <h2 id="trust-heading" class="plans-section-title">Em qualquer plano, o que nunca muda.</h2>
            <p class="plans-section-sub">O sigilo clínico não depende da faixa de assinatura. Vale desde o primeiro atendimento.</p>
          </div>
          <div class="trust-grid">
            <div class="trust-item">
              <svg class="trust-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
              <h3>Prontuário sempre individual</h3>
              <p>Nem colegas de sala, nem recepção, nem a equipe da clínica têm acesso às suas evoluções, anamneses e documentos.</p>
            </div>
            <div class="trust-item">
              <svg class="trust-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><polyline points="9 15 12 18 15 15"/></svg>
              <h3>Seus dados continuam seus</h3>
              <p>Você pode exportar prontuários, documentos e histórico quando precisar, sem ficar preso ao sistema.</p>
            </div>
            <div class="trust-item">
              <svg class="trust-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
              <h3>Sem treinar IA com seus pacientes</h3>
              <p>Os resumos da rotina usam apenas números de agenda e caixa. Nenhum texto clínico sai do seu prontuário.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="plans-faq-section" aria-labelledby="plans-faq-heading">
      <div class="wrap">
        <div class="section-head-center scroll-reveal">
          <h2 id="plans-faq-heading" class="plans-section-title">Dúvidas frequentes.</h2>
          <p class="plans-section-sub">Respostas diretas sobre sigilo, recepção, troca de formato e acesso antecipado.</p>
        </div>
        <div class="faq-list scroll-reveal" data-gsap-accordion>${faqHtml}
        </div>
      </div>
    </section>

    <section id="pedir-acesso" class="waitlist-section" aria-labelledby="waitlist-heading">
      <div class="wrap">
        <div class="waitlist-card scroll-reveal">
          <div class="section-head-center waitlist-head">
            <h2 id="waitlist-heading" class="plans-section-title">Peça seu acesso antecipado.</h2>
            <p class="plans-section-sub">Enquanto abrimos a assinatura online, liberamos novas contas por convite. Deixe seu contato e avisaremos assim que sua vaga estiver disponível.</p>
          </div>
          <p class="waitlist-invite-row">Já recebeu seu código? <a href="/acesso">Entrar com código de convite</a></p>
          <form id="plans-waitlist-form" class="waitlist-form" data-active-plan="${safeInitialPlan}" novalidate>
            <div class="waitlist-field">
              <label for="wl-name">Nome</label>
              <input id="wl-name" name="name" type="text" maxlength="120" lang="pt-BR" required placeholder="Seu nome completo" />
            </div>
            <div class="waitlist-field">
              <label for="wl-email">E-mail</label>
              <input id="wl-email" name="email" type="email" maxlength="160" spellcheck="false" required placeholder="voce@consultorio.com.br" />
            </div>
            <div class="waitlist-field waitlist-field-full">
              <label for="wl-plan">Formato de interesse</label>
              <select id="wl-plan" name="desiredPlanTier">
                <option value="solo"${safeInitialPlan === 'solo' ? ' selected' : ''}>Autônomo</option>
                <option value="shared_room"${safeInitialPlan === 'shared_room' ? ' selected' : ''}>Sala compartilhada</option>
                <option value="clinic"${safeInitialPlan === 'clinic' ? ' selected' : ''}>Clínica</option>
              </select>
            </div>
            <div class="waitlist-field waitlist-field-full">
              <label for="wl-note">Observação (opcional)</label>
              <textarea id="wl-note" name="note" maxlength="400" lang="pt-BR" placeholder="Conte brevemente como funciona seu consultório hoje"></textarea>
            </div>
            <div class="waitlist-field waitlist-field-full">
              <button id="wl-submit-btn" class="waitlist-submit-btn" type="submit">Pedir acesso antecipado</button>
            </div>
          </form>
          <div id="wl-msg" class="waitlist-msg" role="status" aria-live="polite"></div>
        </div>
      </div>
    </section>
  </main>

  ${renderVernaPsiFooter(site)}

  <script src="/vendor/gsap.min.js?v=1"></script>
  <script src="/vendor/gsap-scrolltrigger.min.js?v=1"></script>
  <script src="/landing-home.js?v=4"></script>
  <script>
    (function () {
      ${VERNAPSI_PUBLIC_CHROME_SCRIPT}
      var wlForm = document.getElementById('plans-waitlist-form');
      var wlBtn = document.getElementById('wl-submit-btn');
      var wlMsg = document.getElementById('wl-msg');
      if (wlForm && wlBtn && wlMsg) {
        wlForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var nameEl = document.getElementById('wl-name');
          var emailEl = document.getElementById('wl-email');
          var planEl = document.getElementById('wl-plan');
          var noteEl = document.getElementById('wl-note');
          var activePlan = (planEl && planEl.value) || wlForm.getAttribute('data-active-plan') || 'shared_room';
          wlMsg.className = 'waitlist-msg';
          wlMsg.textContent = '';
          wlBtn.disabled = true;
          wlBtn.textContent = 'Enviando pedido...';
          fetch('/api/access-requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: nameEl ? nameEl.value.trim() : '',
              email: emailEl ? emailEl.value.trim() : '',
              desiredPlanTier: activePlan,
              note: noteEl ? noteEl.value.trim() : ''
            })
          })
            .then(function (r) {
              return r.json().catch(function () { return {}; }).then(function (d) {
                return { ok: r.ok, data: d };
              });
            })
            .then(function (res) {
              if (!res.ok) {
                wlMsg.className = 'waitlist-msg is-error';
                wlMsg.textContent = (res.data && res.data.error) || 'Não foi possível registrar seu pedido agora.';
                return;
              }
              wlForm.reset();
              if (planEl) {
                planEl.value = activePlan;
              }
              wlMsg.className = 'waitlist-msg is-ok';
              wlMsg.textContent = 'Pedido recebido com carinho. Assim que abrirmos uma vaga, enviaremos seu convite por e-mail.';
            })
            .catch(function () {
              wlMsg.className = 'waitlist-msg is-error';
              wlMsg.textContent = 'Falha de conexão. Tente novamente em instantes.';
            })
            .finally(function () {
              wlBtn.disabled = false;
              wlBtn.textContent = 'Pedir acesso antecipado';
            });
        });
      }
    })();
  </script>
</body>
</html>`;
}
