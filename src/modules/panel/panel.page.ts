import { PublicSiteConfig } from '../../config/public-url';
import type { OperationalInsightResult } from '../insights/insights.service';
import type { ClinicSummaryForBoot } from '../clinic/clinic.service';
import type {
  Entitlements,
  PlanTier,
  SubscriptionAccessState,
  SubscriptionStatus,
} from '../entitlements/entitlements';
import {
  VERNAPSI_APP_HEAD_ASSETS,
  renderSocialMetaTags,
} from '../legal/brand-theme';

export interface PanelSsrShellData {
  greeting: string;
  todayDateLabel: string;
  todayDateIso: string;
  timezone?: string;
  currentMonthIso: string;
  currentMonthLabel: string;
  pendingRequestsCount: number;
  publicBookingUrl: string;
  publicSlug?: string;
  email?: string | null;
  crp?: string | null;
  displayName: string;
  topSub: string;
  avatarUrl: string | null;
  initials: string;
  googleCalendarConnected: boolean;
  initialTodayInsight?: OperationalInsightResult | null;
  planTier?: PlanTier;
  subscriptionStatus?: SubscriptionStatus;
  entitlements?: Entitlements;
  subscriptionAccess?: SubscriptionAccessState;
  clinicSummary?: ClinicSummaryForBoot;
  workspaceContext?: { mode: 'personal' | 'clinic'; clinicId: string | null };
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
  hideRefreshButton?: boolean;
}): string {
  const ins = params.initialInsight ?? null;
  const headlineHtml = ins
    ? escapeHtmlWithCurrencyPrivacyBlur(ins.headline)
    : escapeHtml(params.emptyHeadline);
  const timeText = ins ? `Atualizado às ${escapeHtml(ins.generatedTimeLabel)}` : 'Leitura operacional';
  const isCompactToday =
    params.scope === 'today' && Boolean(ins && ins.actions.length > 0);
  const highlightsHtml =
    !isCompactToday && ins && ins.highlights.length > 0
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
            `class="${params.scope === 'today' ? 'ai-brief-today-alert-btn' : 'ai-brief-chip'}"`,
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
  const refreshBtnHtml = params.hideRefreshButton
    ? ''
    : `<button class="ai-brief-ctrl-btn" type="button" data-ai-refresh="${params.scope}" aria-label="Atualizar ${escapeHtml(params.title)}" title="Atualizar leitura">
                <svg class="ai-brief-refresh-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                <span>Atualizar</span>
              </button>`;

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
  const skeletonStripHtml = !ins
    ? `\n                <div class="ai-brief-skeleton-strip" aria-hidden="true"><span class="ai-brief-skeleton-bar is-wide skeleton-shimmer"></span><span class="ai-brief-skeleton-bar is-short skeleton-shimmer"></span></div>`
    : '';

  return `<aside id="${params.id}" class="ai-brief-card${ins ? ' is-hydrated' : ''}" data-ai-scope="${params.scope}" data-loading="false" aria-label="${escapeHtml(params.title)}">
          <div class="ai-brief-head">
            <div class="ai-brief-title-group">
              <span class="ai-brief-indicator" aria-hidden="true"><svg class="ai-brief-pulse-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle class="ai-brief-pulse-ring ai-brief-pulse-ring-1" cx="12" cy="12" r="4" stroke="#134a31" stroke-width="1.6"/><circle class="ai-brief-pulse-ring ai-brief-pulse-ring-2" cx="12" cy="12" r="4" stroke="#1f7a52" stroke-width="1.4"/><circle class="ai-brief-pulse-core" cx="12" cy="12" r="3.2" fill="#134a31"/></svg></span>
              <span class="ai-brief-kicker">${escapeHtml(params.title)}</span>
              <span class="ai-brief-meta" data-ai-meta><span class="ai-brief-status-dot" aria-hidden="true"></span><span data-ai-time>${timeText}</span></span>
            </div>
            <div class="ai-brief-controls">
              ${refreshBtnHtml}
              <button class="ai-brief-ctrl-btn ai-brief-collapse-btn" type="button" data-ai-collapse="${params.scope}" aria-expanded="true" aria-label="Recolher ou expandir ${escapeHtml(params.title)}" title="Recolher leitura">
                <svg class="ai-brief-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
              </button>
            </div>
          </div>
          <div class="ai-brief-body">
            <p class="ai-brief-headline" data-ai-headline>${headlineHtml}</p>
            <div class="ai-brief-collapsible">
              <div class="ai-brief-collapsible-inner">${occBarHtml}${skeletonStripHtml}
                <ul class="ai-brief-highlights${highlightsHtml ? '' : ' hidden'}" data-ai-highlights>${highlightsHtml}</ul>
                <div class="${params.scope === 'today' ? 'ai-brief-today-alerts' : 'ai-brief-actions'}${actionsHtml ? '' : ' hidden'}" data-ai-actions>${actionsHtml}</div>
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
  | 'patient-form'
  | 'finance'
  | 'availability'
  | 'shared-room'
  | 'clinic'
  | 'settings';

const PANEL_SSR_TITLES: Record<PanelInitialTab, string> = {
  overview: 'Meu Dia · VernaPsi',
  'new-appointment': 'Nova consulta · VernaPsi',
  agenda: 'Agenda · VernaPsi',
  requests: 'Pedidos · VernaPsi',
  patients: 'Pacientes · VernaPsi',
  'patient-form': 'Ficha do paciente · VernaPsi',
  finance: 'Financeiro · VernaPsi',
  availability: 'Horários e Bloqueios · VernaPsi',
  'shared-room': 'Sala compartilhada · VernaPsi',
  clinic: 'Clínica · VernaPsi',
  settings: 'Configurações · VernaPsi',
};

const PANEL_MOBILE_TITLES: Record<PanelInitialTab, string> = {
  overview: 'Meu Dia',
  'new-appointment': 'Nova consulta',
  agenda: 'Agenda',
  requests: 'Pedidos',
  patients: 'Pacientes',
  'patient-form': 'Paciente',
  finance: 'Financeiro',
  availability: 'Horários',
  'shared-room': 'Sala',
  clinic: 'Clínica',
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
  const rawEnt = ssrShell?.entitlements ?? null;
  const canShareRoomsCap = rawEnt
    ? Boolean(rawEnt.canShareRooms)
    : Boolean(ssrShell?.clinicSummary?.hasActiveClinic);
  const canUseRoomView = rawEnt
    ? Boolean(rawEnt.canUseRoomView)
    : Boolean(ssrShell?.clinicSummary?.canUseRoomView);
  const canUseReception = rawEnt
    ? Boolean(rawEnt.canUseReception)
    : Boolean(ssrShell?.clinicSummary?.canUseReception);
  const canUseClinicFinanceCap = rawEnt
    ? Boolean(rawEnt.canUseClinicFinance)
    : Boolean(ssrShell?.clinicSummary?.canUseClinicFinance);
  const canUseClinicPublicPageCap = rawEnt
    ? Boolean(rawEnt.canUseClinicPublicPage)
    : Boolean(ssrShell?.clinicSummary?.canUseClinicPublicPage);
  const canUseClinicLetterheadCap = rawEnt
    ? Boolean(rawEnt.canUseClinicLetterhead)
    : Boolean(ssrShell?.clinicSummary?.canUseClinicLetterhead);
  const hasActiveClinic = Boolean(canShareRoomsCap && ssrShell?.clinicSummary?.hasActiveClinic);
  const clinicRole = hasActiveClinic ? (ssrShell?.clinicSummary?.role ?? null) : null;
  const isReceptionist = clinicRole === 'receptionist';
  const clinicCanManageFinance = isReceptionist
    ? Boolean(ssrShell?.clinicSummary?.canManageFinance)
    : true;
  const hasFullClinicCaps = Boolean(
    canUseRoomView || canUseReception || canUseClinicFinanceCap,
  );
  const isSharedRoomHub = Boolean(canShareRoomsCap && !hasFullClinicCaps);
  const isClinicHub = hasFullClinicCaps;
  const canManageAllAgendas = Boolean(
    hasActiveClinic &&
      hasFullClinicCaps &&
      (clinicRole === 'owner' ||
        clinicRole === 'admin' ||
        (isReceptionist && ssrShell?.clinicSummary?.canManageAllAgendas)),
  );
  const canShowClinicUi = Boolean(isSharedRoomHub || isClinicHub);
  const clinicNavLabel = isClinicHub ? 'Clínica' : 'Sala compartilhada';
  const clinicHubTabName: 'clinic' | 'shared-room' = isClinicHub ? 'clinic' : 'shared-room';
  const clinicHubHref = isClinicHub ? '/painel/clinica' : '/painel/sala';
  const clinicSettingsNavMarkup = canShowClinicUi
    ? `\n            <button id="cfg-nav-clinic" class="settings-nav-btn" data-cfg-pane="clinic" type="button">${escapeHtml(clinicNavLabel)}</button>`
    : '';
  const clinicSettingsPaneMarkup = canShowClinicUi
    ? `\n            <div id="cfg-pane-clinic" class="form-block hidden" style="margin-bottom:0;">\n              <div id="cfg-clinic-shortcut-card" class="cfg-clinic-shortcut-card">\n                <h3 class="form-block-title" style="margin:0 0 6px;">${escapeHtml(clinicNavLabel)}</h3>\n                <p class="item-meta" style="margin:0 0 14px;">A gestão de ${isClinicHub ? 'salas, equipe, recepção, vitrine e timbre da clínica' : 'sala compartilhada, colegas e convites'} fica na tela dedicada no menu lateral, deixando suas Configurações focadas nas suas preferências pessoais.</p>\n                <button id="cfg-clinic-shortcut-btn" class="btn btn-primary btn-sm" type="button" data-open-tab="${clinicHubTabName}">Abrir ${escapeHtml(clinicNavLabel)}</button>\n              </div>\n            </div>`
    : '';
  const clinicAgendaLayerMarkup = canShareRoomsCap
    ? `\n                  <label id="layer-shared-rooms-wrap" class="check-row agenda-layer-item"><input id="layer-shared-rooms" type="checkbox" checked /> <span>${canUseRoomView ? 'Ocupação das salas' : 'Sala compartilhada'}</span></label>`
    : '';
  const viewRoomsBtnMarkup = canUseRoomView
    ? `\n              <button id="view-rooms-btn" type="button">Salas</button>`
    : '';
  const agendaRoomsPaneMarkup = canUseRoomView
    ? `\n        <div id="agenda-rooms-pane" class="hidden">\n          <div id="rooms-grid" class="rooms-grid"></div>\n        </div>`
    : '';
  const clinicProfSwitcherMarkup = canManageAllAgendas
    ? `\n        <div id="clinic-prof-switcher-bar" class="clinic-prof-switcher hidden"></div>`
    : '';
  const canUseClinicLetterhead = Boolean(
    hasActiveClinic && canUseClinicLetterheadCap,
  );
  const canUseClinicFinanceManager = Boolean(
    canUseClinicFinanceCap &&
      (!hasActiveClinic || clinicRole === 'owner' || clinicRole === 'admin'),
  );
  const clinicFinanceScopeToggleMarkup = canUseClinicFinanceManager
    ? `\n        <div id="fin-scope-toggle" class="fin-scope-toggle vm-segmented" role="group" aria-label="Visão financeira">\n          <button type="button" class="fin-scope-btn active" data-fin-scope="personal" aria-pressed="true">Meu caixa</button>\n          <button type="button" class="fin-scope-btn" data-fin-scope="clinic" aria-pressed="false">Consolidado da clínica</button>\n        </div>`
    : '';
  const clinicFinancePaneMarkup = canUseClinicFinanceManager
    ? `\n        <div id="fin-clinic-pane" class="fin-clinic-pane hidden"></div>`
    : '';
  const clinicLetterheadInheritMarkup = canUseClinicLetterhead
    ? `\n              <div id="lh-clinic-inherit-wrap" class="lh-clinic-inherit-box">\n                <label class="day-toggle" for="lh-use-clinic">\n                  <input id="lh-use-clinic" type="checkbox" />\n                  <span>Usar timbre da clínica</span>\n                </label>\n                <p class="item-meta" style="margin:4px 0 0;font-size:0.8rem;">Quando ativo, aplica logo, título, endereço e rodapé da clínica preservando seu nome, CRP e assinatura individual.</p>\n              </div>`
    : '';
  const overviewNavLabel = isReceptionist ? 'Dia da Clínica' : 'Meu Dia';
  const patientsNavLabel = isReceptionist ? 'Pacientes (Cadastro)' : 'Pacientes';
  const clinicalSettingsNavMarkup = isReceptionist
    ? ''
    : `\n            <div class="settings-nav-group">Agenda</div>\n            <button id="cfg-nav-schedule" class="settings-nav-btn" data-cfg-pane="schedule" type="button">Atendimento e horários</button>\n            <button id="cfg-nav-gcal" class="settings-nav-btn" data-cfg-pane="gcal" type="button">Google Calendar</button>\n            <div class="settings-nav-group">Financeiro</div>\n            <button id="cfg-nav-finance" class="settings-nav-btn" data-cfg-pane="finance" type="button">Valores e Pix</button>\n            <div class="settings-nav-group">Prontuário e documentos</div>\n            <button id="cfg-nav-evo-templates" class="settings-nav-btn" data-cfg-pane="evo-templates" type="button">Modelos de evolução</button>\n            <button id="cfg-nav-anamnesis" class="settings-nav-btn" data-cfg-pane="anamnesis" type="button">Modelos de anamnese</button>\n            <button id="cfg-nav-documents" class="settings-nav-btn" data-cfg-pane="documents" type="button">Modelos de documento</button>\n            <button id="cfg-nav-letterhead" class="settings-nav-btn" data-cfg-pane="letterhead" type="button">Papel timbrado</button>`;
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
  const ssrAccess = ssrShell?.subscriptionAccess ?? null;
  const ssrShowTrialWidget = Boolean(
    ssrAccess && (ssrAccess.isTrialing || ssrAccess.isTrialExpired),
  );
  const ssrTrialTone = ssrAccess?.trialTone ?? 'emerald';
  const ssrTrialPct = ssrAccess
    ? Math.max(0, Math.min(100, Number(ssrAccess.trialProgressPct) || 0))
    : 0;
  const ssrTrialLabel = ssrAccess?.isTrialExpired
    ? 'Teste encerrado'
    : typeof ssrAccess?.trialDaysRemaining === 'number'
      ? ssrAccess.trialDaysRemaining === 0
        ? 'Último dia de teste'
        : ssrAccess.trialDaysRemaining === 1
          ? '1 dia restante'
          : `${ssrAccess.trialDaysRemaining} dias restantes`
      : 'Período de testes';
  const ssrTrialEndsShort = ssrAccess?.trialEndsAt
    ? new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        timeZone: 'America/Sao_Paulo',
      }).format(new Date(ssrAccess.trialEndsAt))
    : '';
  const ssrTrialTooltip = ssrTrialEndsShort
    ? `${ssrTrialLabel} · até ${ssrTrialEndsShort}`
    : ssrTrialLabel;
  const ssrPublicSlug =
    ssrShell?.publicSlug || options?.bootstrapProfile?.slug || '';
  const ssrShortSlugLabel = ssrPublicSlug
    ? `/${ssrPublicSlug}`
    : ssrPublicBookingUrl
      ? formatPublicUrlDisplay(ssrPublicBookingUrl)
      : 'Link público';
  const ssrClinicPublicSlug =
    hasActiveClinic &&
    isClinicHub &&
    canUseClinicPublicPageCap &&
    ssrShell?.clinicSummary?.publicBookingEnabled &&
    ssrShell?.clinicSummary?.clinicSlug
      ? ssrShell.clinicSummary.clinicSlug
      : '';
  const ssrSiteBaseUrl = (options?.site?.baseUrl || 'https://vernapsi.com.br').replace(
    /\/+$/,
    '',
  );
  const ssrClinicPublicUrl = ssrClinicPublicSlug
    ? `${ssrSiteBaseUrl}/agendar/clinica/${ssrClinicPublicSlug}`
    : '';
  const ssrProfileSubtitle = String(
    ssrShell?.crp
      ? `CRP ${ssrShell.crp}`
      : ssrShell?.email ||
          options?.bootstrapProfile?.publicEmail ||
          options?.bootstrapProfile?.email ||
          ssrTopSub ||
          '',
  );
  const ssrPlanTier = ssrShell?.planTier ?? 'solo';
  const ssrPlanLabel =
    ssrPlanTier === 'clinic'
      ? 'Clínica'
      : ssrPlanTier === 'shared_room'
        ? 'Sala compartilhada'
        : 'Autônomo';
  const ssrSubStatus = ssrShell?.subscriptionStatus ?? 'active';
  const ssrSubStatusLabel = ssrAccess?.isTrialExpired
    ? 'Teste encerrado'
    : ssrSubStatus === 'trialing'
      ? 'Período de testes'
      : ssrSubStatus === 'past_due'
        ? 'Pendência'
        : ssrSubStatus === 'paused'
          ? 'Pausada'
          : ssrSubStatus === 'canceled'
            ? 'Cancelada'
            : 'Ativa';
  const ssrEnt = ssrShell?.entitlements ?? null;
  const workspaceContext = ssrShell?.workspaceContext ??
    (hasActiveClinic && ssrShell?.clinicSummary?.clinicId
      ? { mode: 'clinic' as const, clinicId: ssrShell.clinicSummary.clinicId }
      : { mode: 'personal' as const, clinicId: null });
  const effectiveWsMode: 'personal' | 'clinic' =
    isReceptionist && hasActiveClinic
      ? 'clinic'
      : hasActiveClinic
        ? workspaceContext.mode
        : 'personal';
  const showWorkspaceSwitcher = Boolean(canShowClinicUi && hasActiveClinic);
  const wsMemberships = (ssrShell?.clinicSummary?.memberships ?? []).length > 0
    ? ssrShell!.clinicSummary!.memberships!
    : hasActiveClinic && ssrShell?.clinicSummary?.clinicId
      ? [
          {
            clinicId: ssrShell.clinicSummary.clinicId,
            clinicName: ssrShell.clinicSummary.clinicName || 'Clínica',
            clinicSlug: ssrShell.clinicSummary.clinicSlug || '',
            role: clinicRole || 'psychologist',
            hasLogo: Boolean(ssrShell.clinicSummary.hasLogo),
            logoVersion: Number(ssrShell.clinicSummary.logoVersion ?? 0),
            publicBookingEnabled: Boolean(ssrShell.clinicSummary.publicBookingEnabled),
          },
        ]
      : [];
  const activeWsClinic =
    wsMemberships.find((m) => m.clinicId === workspaceContext.clinicId) ??
    wsMemberships[0] ??
    null;
  const initialMobileContext =
    showWorkspaceSwitcher &&
    effectiveWsMode === 'clinic' &&
    activeWsClinic?.clinicName
      ? activeWsClinic.clinicName
      : '';
  const clinicRoleLabel = (r: string | null | undefined): string =>
    r === 'owner' || r === 'admin'
      ? 'Gestão'
      : r === 'receptionist'
        ? 'Recepção'
        : 'Psicólogo';
  const wsInitials = (name: string): string => {
    const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
    return String(parts[0] || 'CL').slice(0, 2).toUpperCase();
  };
  const wsActiveName =
    effectiveWsMode === 'clinic' && activeWsClinic
      ? activeWsClinic.clinicName
      : 'Meu consultório';
  const wsActiveRoleLabel =
    effectiveWsMode === 'clinic' && activeWsClinic
      ? clinicRoleLabel(activeWsClinic.role)
      : 'Atendimento individual';
  const wsActiveBadgeInner =
    effectiveWsMode === 'clinic' && activeWsClinic
      ? activeWsClinic.hasLogo && activeWsClinic.logoVersion > 0
        ? `<img src="/api/clinic/letterhead/logo?v=${activeWsClinic.logoVersion}" width="28" height="28" decoding="async" alt="" />`
        : escapeHtml(wsInitials(activeWsClinic.clinicName))
      : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9 20v-6h6v6"/></svg>`;
  const wsPopoverOptionsMarkup = showWorkspaceSwitcher
    ? [
        ...wsMemberships.map((m) => {
          const isAct = effectiveWsMode === 'clinic' && activeWsClinic?.clinicId === m.clinicId;
          const badge = m.hasLogo && m.logoVersion > 0
            ? `<img src="/api/clinic/letterhead/logo?v=${m.logoVersion}" width="28" height="28" decoding="async" alt="" />`
            : escapeHtml(wsInitials(m.clinicName));
          return `<button type="button" class="sb-ws-opt${isAct ? ' is-active' : ''}" role="option" aria-selected="${isAct ? 'true' : 'false'}" data-ws-mode="clinic" data-ws-clinic-id="${escapeHtml(m.clinicId)}"><span class="sb-ws-badge">${badge}</span><span class="sb-ws-opt-meta"><span class="sb-ws-opt-name">${escapeHtml(m.clinicName)}</span><span class="sb-ws-opt-role">${escapeHtml(clinicRoleLabel(m.role))}</span></span>${isAct ? '<span class="sb-ws-opt-check" aria-hidden="true">✓</span>' : ''}</button>`;
        }),
        ...(!isReceptionist
          ? (() => {
              const isAct = effectiveWsMode === 'personal';
              return [
                `<button type="button" class="sb-ws-opt${isAct ? ' is-active' : ''}" role="option" aria-selected="${isAct ? 'true' : 'false'}" data-ws-mode="personal"><span class="sb-ws-badge is-personal"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9 20v-6h6v6"/></svg></span><span class="sb-ws-opt-meta"><span class="sb-ws-opt-name">Meu consultório</span><span class="sb-ws-opt-role">Atendimento individual</span></span>${isAct ? '<span class="sb-ws-opt-check" aria-hidden="true">✓</span>' : ''}</button>`,
              ];
            })()
          : []),
      ].join('')
    : '';
  const workspaceSwitcherMarkup = showWorkspaceSwitcher
    ? `\n      <div id="sb-workspace-switcher-wrap" class="sb-ws-wrap">\n        <button id="sb-workspace-switcher" class="sb-ws-btn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="sb-workspace-popover" title="${escapeHtml(wsActiveName)}">\n          <span class="sb-ws-rail"><span id="sb-ws-badge" class="sb-ws-badge${effectiveWsMode === 'personal' ? ' is-personal' : ''}">${wsActiveBadgeInner}</span></span>\n          <span class="sb-ws-meta">\n            <span id="sb-ws-name" class="sb-ws-name">${escapeHtml(wsActiveName)}</span>\n            <span id="sb-ws-role" class="sb-ws-role">${escapeHtml(wsActiveRoleLabel)}</span>\n          </span>\n          <svg class="sb-ws-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>\n        </button>\n        <div id="sb-workspace-popover" class="sb-workspace-popover hidden" role="listbox" aria-label="Selecionar espaço de trabalho">${wsPopoverOptionsMarkup}</div>\n      </div>`
    : '';
  const panelBootTag = `\n  <script type="application/json" id="vernapsi-boot">${serializeSafeSsrBootstrapJson({
    initialTab: activeTab,
    initialView: initialView ?? 'app',
    isAdmin: options?.isAdmin === true,
    workspaceContext: { mode: effectiveWsMode, clinicId: workspaceContext.clinicId },
    ...(ssrShell
      ? {
          ssrShell: {
            greeting: ssrShell.greeting,
            todayDateLabel: ssrShell.todayDateLabel,
            todayDateIso: ssrShell.todayDateIso,
            timezone: ssrShell.timezone || 'America/Sao_Paulo',
            currentMonthIso: ssrShell.currentMonthIso,
            currentMonthLabel: ssrShell.currentMonthLabel,
            pendingRequestsCount: pendingRequestsCount,
            publicBookingUrl: ssrShell.publicBookingUrl,
            publicSlug: ssrPublicSlug,
            email: ssrShell.email ?? null,
            crp: ssrShell.crp ?? null,
            initialTodayInsight: ssrShell.initialTodayInsight ?? null,
          },
          ...(ssrShell.clinicSummary
            ? { clinicSummary: ssrShell.clinicSummary }
            : {}),
          ...(ssrShell.entitlements && ssrShell.subscriptionAccess
            ? {
                planTier: ssrShell.planTier ?? 'solo',
                subscriptionStatus: ssrShell.subscriptionStatus ?? 'active',
                entitlements: ssrShell.entitlements,
                subscriptionAccess: ssrShell.subscriptionAccess,
              }
            : {}),
        }
      : {}),
  })}</script>`;
  const initialTitle =
    initialView === 'login' ? 'Entrar · VernaPsi' : PANEL_SSR_TITLES[activeTab];
  const initialMobileTitle = PANEL_MOBILE_TITLES[activeTab];
  const mbnMoreTabs: PanelInitialTab[] = ['new-appointment', 'requests', 'availability', 'settings'];
  const mbnCls = (tab: PanelInitialTab): string =>
    activeTab === tab || (tab === 'patients' && activeTab === 'patient-form')
      ? 'mbn-item active'
      : 'mbn-item';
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
    activeTab === tab || (tab === 'patients' && activeTab === 'patient-form')
      ? 'nav-item active'
      : 'nav-item';
  const financeNavItemMarkup = clinicCanManageFinance
    ? `\n        <a class="${navCls('finance')}" data-tab="finance" href="/painel/financeiro">\n          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>\n          <span class="nav-label">Financeiro</span>\n        </a>`
    : '';
  const availabilityNavItemMarkup = isReceptionist
    ? ''
    : `\n        <a class="${navCls('availability')}" data-tab="availability" href="/painel/horarios">\n          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>\n          <span class="nav-label">Horários e Bloqueios</span>\n        </a>`;
  const workspaceNavItemMarkup = isClinicHub
    ? `\n        <a class="${navCls('clinic')}" data-tab="clinic" href="/painel/clinica">\n          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-4h6v4"/><path d="M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01"/></svg>\n          <span class="nav-label">Clínica</span>\n        </a>`
    : isSharedRoomHub
      ? `\n        <a class="${navCls('shared-room')}" data-tab="shared-room" href="/painel/sala">\n          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/><path d="M10 12h.01"/></svg>\n          <span class="nav-label">Sala compartilhada</span>\n        </a>`
      : '';
  const sbContextPillLabel = isClinicHub
    ? (hasActiveClinic && ssrShell?.clinicSummary?.clinicName
        ? `Clínica · ${ssrShell.clinicSummary.clinicName}`
        : 'Clínica')
    : isSharedRoomHub
      ? (hasActiveClinic && ssrShell?.clinicSummary?.clinicName
          ? `Sala compartilhada · ${ssrShell.clinicSummary.clinicName}`
          : 'Sala compartilhada')
      : '';
  const sbContextPillMarkup =
    !showWorkspaceSwitcher && sbContextPillLabel
      ? `\n            <span id="sb-context-pill" class="sb-context-pill" data-hub-tab="${clinicHubTabName}" title="Abrir ${escapeHtml(clinicNavLabel)}">${escapeHtml(sbContextPillLabel)}</span>`
      : '';
  const clinicNameForSsr = ssrShell?.clinicSummary?.clinicName || '';
  const shouldShowOvwWorkspaceCard = Boolean(
    canShowClinicUi &&
      !isReceptionist &&
      (!hasActiveClinic || effectiveWsMode === 'clinic'),
  );
  const overviewWorkspaceCardMarkup = canShowClinicUi
    ? !shouldShowOvwWorkspaceCard
      ? `\n        <div id="ovw-workspace-card" class="ovw-workspace-card hidden" data-hub-kind="${clinicHubTabName}"></div>`
      : hasActiveClinic && clinicRole === 'psychologist' && isClinicHub
        ? `\n        <div id="ovw-workspace-card" class="ovw-workspace-card is-loading-pulse" data-hub-kind="${clinicHubTabName}">
          <div class="ovw-workspace-main">
            <h3 class="ovw-workspace-title">Clínica · ${escapeHtml(clinicNameForSsr || 'Clínica')}</h3>
            <div class="ovw-workspace-metrics" aria-hidden="true"><span class="ovw-pulse-skel skeleton-shimmer"></span><span class="ovw-pulse-skel skeleton-shimmer"></span></div>
          </div>
          <div class="ovw-workspace-actions">
            <button type="button" class="btn btn-secondary btn-sm" disabled>Abrir meu portal</button>
          </div>
        </div>`
      : hasActiveClinic
        ? `\n        <div id="ovw-workspace-card" class="ovw-workspace-card is-loading-pulse" data-hub-kind="${clinicHubTabName}">
          <div class="ovw-workspace-main">
            <h3 class="ovw-workspace-title">${clinicHubTabName === 'shared-room' ? `Sala hoje · ${escapeHtml(clinicNameForSsr || 'Sala compartilhada')}` : `Pulso da clínica hoje · ${escapeHtml(clinicNameForSsr || 'Clínica')}`}</h3>
            <div class="ovw-workspace-metrics" aria-hidden="true"><span class="ovw-pulse-skel skeleton-shimmer"></span><span class="ovw-pulse-skel skeleton-shimmer"></span><span class="ovw-pulse-skel skeleton-shimmer"></span></div>
          </div>
          <div class="ovw-workspace-actions">
            <button type="button" class="btn btn-secondary btn-sm" disabled>${clinicHubTabName === 'shared-room' ? 'Abrir agenda com sala' : 'Abrir visão por sala'}</button>
          </div>
        </div>`
        : `\n        <div id="ovw-workspace-card" class="ovw-workspace-card is-loading-pulse is-onboarding" data-hub-kind="${clinicHubTabName}">
          <div class="ovw-workspace-main">
            <h3 class="ovw-workspace-title">${clinicHubTabName === 'shared-room' ? 'Configure sua sala compartilhada em 2 passos' : 'Configure sua clínica'}</h3>
            <p class="ovw-workspace-desc">${clinicHubTabName === 'shared-room' ? 'Crie o nome da sala e convide sua colega para bloquear horários presenciais automaticamente.' : 'Ative salas, equipe, recepção sem acesso clínico, vitrine pública e consolidado financeiro.'}</p>
          </div>
          <div class="ovw-workspace-actions">
            <button type="button" class="btn btn-primary btn-sm" disabled>${clinicHubTabName === 'shared-room' ? 'Ativar sala compartilhada' : 'Começar configuração'}</button>
          </div>
        </div>`
    : '';
  const secCls = (tab: PanelInitialTab, base?: string): string => {
    const cls = [base, activeTab === tab ? '' : 'hidden'].filter(Boolean).join(' ');
    return cls ? ` class="${cls}"` : '';
  };
  const sharedRoomSectionMarkup = isSharedRoomHub
    ? `\n      <!-- TAB: SALA COMPARTILHADA -->\n      <section id="tab-shared-room"${secCls('shared-room')}>\n        <div id="shared-room-hub-root" class="hub-root"></div>\n      </section>`
    : '';
  const clinicSectionMarkup = isClinicHub
    ? `\n      <!-- TAB: CLÍNICA -->\n      <section id="tab-clinic"${secCls('clinic')}>\n        <div id="clinic-hub-root" class="hub-root"></div>\n      </section>`
    : '';
  const defaultClinicLinkActive = Boolean(
    effectiveWsMode === 'clinic' && ssrClinicPublicUrl,
  );
  const sbLinkSwitchMarkup = ssrClinicPublicUrl
    ? `\n          <div id="sb-link-switch" class="sb-link-switch" role="tablist" aria-label="Alternar link público">\n            <button type="button" class="sb-link-switch-btn${defaultClinicLinkActive ? '' : ' active'}" data-link-view="personal" role="tab" aria-selected="${defaultClinicLinkActive ? 'false' : 'true'}">/meu-link</button>\n            <button type="button" class="sb-link-switch-btn${defaultClinicLinkActive ? ' active' : ''}" data-link-view="clinic" role="tab" aria-selected="${defaultClinicLinkActive ? 'true' : 'false'}">/clinica</button>\n          </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${initialTitle}</title>${loginMetaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <link rel="stylesheet" href="/panel-base.css?v=53" />
  <link rel="stylesheet" href="/panel-motion.css?v=35" />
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
        <button id="sidebar-close-btn" class="sidebar-close" type="button" aria-label="Fechar menu">&times;</button>
      </div>${workspaceSwitcherMarkup}
      <button id="sidebar-collapse-btn" class="sidebar-collapse-btn" type="button" aria-label="Recolher menu lateral" aria-pressed="false" title="Recolher menu lateral">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <nav class="nav-list" aria-label="Menu principal">
        <a class="${navCls('overview')}" data-tab="overview" href="/painel">
          <svg class="nav-item-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
          <span class="nav-label">${overviewNavLabel}</span>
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
          <span class="nav-label">${patientsNavLabel}</span>
        </a>${financeNavItemMarkup}${availabilityNavItemMarkup}${workspaceNavItemMarkup}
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
        <div class="sb-profile-row">
          <button id="sb-profile-card" class="sb-profile-card" type="button" title="${escapeHtml(ssrDisplayName)}" aria-label="Abrir perfil profissional">
            <img id="sb-avatar" src="${ssrAvatarUrl ? escapeHtml(ssrAvatarUrl) : '/vernapsiicon.png?v=2'}" class="sb-avatar${ssrAvatarUrl ? '' : ' hidden'}" width="34" height="34" decoding="async" alt="" referrerpolicy="no-referrer" />
            <span id="sb-avatar-initials" class="sb-avatar-initials${ssrAvatarUrl ? ' hidden' : ''}" aria-hidden="true">${escapeHtml(ssrInitials)}</span>
            <span class="sb-profile-meta">
              <span id="sb-profile-name" class="sb-profile-name">${escapeHtml(ssrDisplayName)}</span>
              <span id="sb-profile-sub" class="sb-profile-sub">${escapeHtml(ssrProfileSubtitle)}</span>${sbContextPillMarkup}
            </span>
          </button>
          <button id="logout-btn" class="sb-logout-btn" type="button" title="Sair da conta" aria-label="Sair">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            <span class="sb-logout-label">Sair</span>
          </button>
        </div>

        <div id="sb-trial-widget" class="sb-trial-widget is-${ssrTrialTone}${ssrShowTrialWidget ? '' : ' hidden'}" data-trial-tone="${ssrTrialTone}" title="${escapeHtml(ssrTrialTooltip)}">
          <div class="sb-trial-top">
            <span id="sb-trial-dot" class="sb-trial-dot" aria-hidden="true"></span>
            <span id="sb-trial-days" class="sb-trial-days">${escapeHtml(ssrTrialLabel)}</span>
            <button id="sb-trial-plan-btn" class="sb-trial-plan-link" type="button">Meu plano</button>
          </div>
          <div class="sb-trial-track" aria-hidden="true">
            <div id="sb-trial-fill" class="sb-trial-fill" style="width:${ssrTrialPct}%;"></div>
          </div>
          <div id="sb-trial-end" class="sb-trial-end${ssrTrialEndsShort ? '' : ' hidden'}">${ssrTrialEndsShort ? `até ${escapeHtml(ssrTrialEndsShort)}` : ''}</div>
        </div>

        <div id="sb-link-card" class="sb-link-card">${sbLinkSwitchMarkup}
          <div id="sb-personal-link-row" class="sb-link-row${defaultClinicLinkActive ? ' hidden' : ''}">
            <a id="public-link" class="sb-link-anchor" href="${ssrPublicBookingUrl ? escapeHtml(ssrPublicBookingUrl) : '#'}" title="${escapeHtml(ssrPublicBookingUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(ssrShortSlugLabel)}</a>
            <div class="sb-link-actions">
              <button id="copy-link-btn" class="sb-copy-btn" type="button" title="Copiar link público" aria-label="Copiar link público">
                <span class="copy-btn-icon" aria-hidden="true"><svg class="sb-copy-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span>
                <span class="sb-copy-label copy-btn-label">Copiar</span>
              </button>
              <a id="open-public-link-btn" class="sb-ext-btn" href="${ssrPublicBookingUrl ? escapeHtml(ssrPublicBookingUrl) : '#'}" target="_blank" rel="noopener noreferrer" aria-label="Abrir página de agendamento" title="Abrir página de agendamento">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </a>
            </div>
          </div>
          <div id="sb-clinic-link-row" class="sb-link-row sb-link-row-clinic${defaultClinicLinkActive ? '' : ' hidden'}">
            <a id="sb-clinic-link" class="sb-link-anchor" href="${ssrClinicPublicUrl ? escapeHtml(ssrClinicPublicUrl) : '#'}" title="${escapeHtml(ssrClinicPublicUrl)}" target="_blank" rel="noopener noreferrer">${ssrClinicPublicSlug ? `/clinica/${escapeHtml(ssrClinicPublicSlug)}` : ''}</a>
            <div class="sb-link-actions">
              <button id="sb-copy-clinic-link-btn" class="sb-copy-btn" type="button" title="Copiar link da clínica" aria-label="Copiar link da clínica">
                <span class="copy-btn-icon" aria-hidden="true"><svg class="sb-copy-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span>
                <span class="sb-copy-label copy-btn-label">Clínica</span>
              </button>
              <a id="sb-open-clinic-link-btn" class="sb-ext-btn" href="${ssrClinicPublicUrl ? escapeHtml(ssrClinicPublicUrl) : '#'}" target="_blank" rel="noopener noreferrer" aria-label="Abrir página da clínica" title="Abrir página da clínica">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </a>
            </div>
          </div>
        </div>
      </div>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <div class="topbar-left">
          <button id="menu-toggle-btn" class="menu-toggle" type="button" aria-label="Abrir menu">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
          </button>
          <img class="topbar-mobile-icon" src="/vernapsiicon.png?v=2" width="28" height="28" decoding="async" alt="VernaPsi" />
          <span class="mobile-title-stack">
            <span id="mobile-screen-title" class="mobile-screen-title">${initialMobileTitle}</span>
            <span id="mobile-screen-context" class="mobile-screen-context${initialMobileContext ? '' : ' hidden'}">${escapeHtml(initialMobileContext)}</span>
          </span>
          <img id="top-avatar" src="${ssrAvatarUrl ? escapeHtml(ssrAvatarUrl) : '/vernapsiicon.png?v=2'}" class="avatar topbar-identity${ssrAvatarUrl ? '' : hasSsrProfile ? ' hidden' : ' avatar-brand-icon'}" width="44" height="44" decoding="async" alt="${escapeHtml(ssrAvatarUrl ? `Foto de ${ssrDisplayName}` : 'Foto do profissional')}" referrerpolicy="no-referrer" />
          <span id="top-avatar-initials" class="avatar-initials topbar-identity${!ssrAvatarUrl && hasSsrProfile ? '' : ' hidden'}" aria-hidden="true">${escapeHtml(ssrInitials)}</span>
          <div class="topbar-identity">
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
          <button id="new-appt-open-btn" class="btn btn-primary btn-sm${activeTab === 'new-appointment' ? ' hidden' : ''}" type="button">+ Nova consulta</button>
          <button id="mobile-quick-add-btn" class="mobile-quick-add-btn${activeTab === 'new-appointment' ? ' hidden' : ''}" type="button" aria-label="Nova consulta" title="Nova consulta">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
        </div>
      </header>
      <div id="vm-top-progress" class="vm-top-progress" aria-hidden="true"></div>

      <div id="global-alert" class="alert"></div>
      <div id="subscription-status-banner" class="subscription-status-banner${ssrShell?.subscriptionAccess?.isReadOnlyGraceExpired || ssrShell?.subscriptionAccess?.isTrialExpired ? ' is-readonly' : ''}${ssrShell?.subscriptionAccess?.showPastDueBanner || ssrShell?.subscriptionAccess?.isReadOnlyGraceExpired || ssrShell?.subscriptionAccess?.isTrialExpired ? '' : ' hidden'}" role="status">${
        ssrShell?.subscriptionAccess?.isTrialExpired
          ? '<span><strong>Período de testes encerrado:</strong> sua conta está em modo leitura segura. A consulta e a exportação de prontuários, evoluções e documentos CFP seguem liberadas. Insira um código de convite em <em>Configurações &rarr; Meu plano</em> para continuar agendando.</span>'
          : ssrShell?.subscriptionAccess?.isReadOnlyGraceExpired
            ? '<span><strong>Modo leitura segura:</strong> sua licença está suspensa para novas gravações operacionais. A consulta e a exportação de prontuários, evoluções e documentos CFP permanecem totalmente liberadas.</span>'
            : ssrShell?.subscriptionAccess?.showPastDueBanner
              ? '<span><strong>Pendência de pagamento:</strong> há uma pendência financeira em aberto na sua assinatura. Seus atendimentos seguem funcionando normalmente durante o período de carência.</span>'
              : ''
      }</div>
      <div id="gcal-reconnect-banner" class="subscription-status-banner hidden" role="status" style="flex-wrap:wrap;justify-content:space-between;"></div>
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
          </div>
        </div>${overviewWorkspaceCardMarkup}${isReceptionist ? `\n        <div id="ovw-reception-board" class="ovw-reception-board" aria-label="Dia da Clínica"></div>` : ''}

        <div id="ovw-kpi-strip" class="metrics-grid metrics-grid-compact">
          <div class="metric-card">
            <div class="metric-label">Sessões hoje</div>
            <div id="ovw-today-count" class="metric-value">0</div>
            <div class="metric-sub">Confirmadas e realizadas</div>
          </div>
          <div id="ovw-pending-card" class="metric-card metric-card-interactive${pendingRequestsCount > 0 ? ' metric-card-alert' : ''}" role="button" tabindex="0" aria-label="Abrir pedidos de agendamento pendentes">
            <div class="metric-label">Pedidos pendentes</div>
            <div id="ovw-pending-count" class="metric-value">${pendingRequestsCount}</div>
            <div id="ovw-pending-sub" class="metric-sub">${pendingRequestsCount > 0 ? (pendingRequestsCount === 1 ? '1 pedido aguardando resposta' : `${pendingRequestsCount} pedidos aguardando resposta`) : 'Tudo em dia'}</div>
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
          hideRefreshButton: true,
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

              <div id="myday-focus-empty" class="myday-empty-box hidden">
                <div class="myday-empty-head">
                  <div>
                    <div class="empty-state-title">Nenhum atendimento programado para hoje</div>
                    <div class="empty-state-sub">Quando houver sessões confirmadas hoje, a fila do dia e o foco clínico aparecerão aqui.</div>
                  </div>
                  <button id="ovw-focus-empty-new-btn" class="btn btn-secondary btn-sm" type="button">+ Nova consulta</button>
                </div>
                <div id="myday-upcoming-week-wrap" class="myday-upcoming-wrap hidden">
                  <div class="myday-upcoming-title">Próximas sessões da semana</div>
                  <div id="myday-upcoming-week-list" class="myday-upcoming-list"></div>
                </div>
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
                    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:flex-end;">
                      <div id="myday-timer-pill" class="myday-timer-pill" aria-label="Cronômetro da sessão">
                        <span id="myday-timer-display" class="myday-timer-display tabular-nums">00:00 / 50 min</span>
                        <button id="myday-timer-toggle" class="myday-timer-btn" type="button" aria-label="Iniciar cronômetro" title="Iniciar ou pausar cronômetro">Iniciar</button>
                        <button id="myday-timer-reset" class="myday-timer-btn" type="button" aria-label="Zerar cronômetro" title="Zerar cronômetro">Zerar</button>
                      </div>
                      <span id="myday-status-pill" class="status-pill">Confirmada</span>
                      <span id="myday-fin-status" class="badge">Pendente</span>
                    </div>
                  </div>

                  <div class="ad-actions-row" style="margin-bottom:14px;">
                    <a id="myday-meet-btn" class="btn btn-primary btn-sm hidden" href="#" target="_blank" rel="noopener noreferrer">Abrir Google Meet</a>
                    <a id="myday-wa-btn" class="btn btn-secondary btn-sm hidden" href="#" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    <button id="myday-done-btn" class="btn btn-secondary btn-sm" type="button">Marcar realizada</button>
                    <button id="myday-noshow-btn" class="btn btn-secondary btn-sm" type="button">Registrar falta</button>
                    <button id="myday-reschedule-btn" class="btn btn-secondary btn-sm" type="button">Reagendar</button>
                    <button id="myday-open-record-btn" class="btn btn-secondary btn-sm" type="button">Abrir prontuário</button>
                    <button id="myday-open-anamnesis-btn" class="btn btn-secondary btn-sm" type="button">Anamnese</button>
                  </div>

                  <div id="myday-briefing-box" class="presession-box hidden"></div>

                  <div id="myday-last-evo-box" class="myday-last-evo hidden">
                    <div id="myday-last-evo-title" class="myday-last-evo-title">Resumo da última evolução</div>
                    <div id="myday-last-evo-body" class="myday-last-evo-body privacy-blur"></div>
                  </div>

                  <div id="myday-evo-card" class="form-block" style="margin-bottom:0;padding:14px;">
                    <div class="section-header" style="margin-bottom:10px;">
                      <h4 style="margin:0;font-size:0.92rem;color:var(--primary);">Anotação rápida pós-sessão</h4>
                      <select id="myday-evo-template" style="width:auto;min-width:190px;max-width:100%;font-size:0.84rem;" aria-label="Aplicar modelo de evolução">
                        <option value="">Aplicar modelo...</option>
                      </select>
                    </div>
                    <div id="myday-evo-msg" class="alert" aria-live="polite"></div>
                    <div class="field" style="margin-bottom:8px;">
                      <label for="myday-evo-title">Tema ou título (opcional)</label>
                      <input id="myday-evo-title" type="text" maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Sessão de acompanhamento" />
                    </div>
                    <div class="field" style="margin-bottom:10px;">
                      <label for="myday-evo-content">Registro da sessão *</label>
                      <textarea id="myday-evo-content" class="privacy-blur" rows="5" maxlength="10000" lang="pt-BR" spellcheck="true" placeholder="Anote os pontos principais da sessão..."></textarea>
                    </div>
                    <div class="field" style="margin-bottom:10px;">
                      <label for="myday-evo-next-focus">Retomar na próxima sessão (opcional)</label>
                      <input id="myday-evo-next-focus" class="privacy-blur" type="text" maxlength="500" lang="pt-BR" spellcheck="true" placeholder="Ponto curto para retomar no próximo encontro..." />
                    </div>
                    <div class="myday-draft-footer">
                      <span id="myday-draft-status" class="item-meta myday-draft-status" role="status" aria-live="polite">Rascunho salvo com sigilo no servidor.</span>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
                        <button id="myday-draft-promote-btn" class="btn btn-secondary btn-sm hidden" type="button">Transformar em evolução</button>
                        <button id="myday-evo-save-btn" class="btn btn-primary btn-sm" type="button">Salvar evolução</button>
                      </div>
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
                  <p id="ovw-birthdays-subtitle" class="item-meta" style="margin:2px 0 0;">Pacientes ativos com aniversário neste mês</p>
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
        <div class="section-header panel-page-head">
          <div>
            <h1 class="section-title">Nova consulta</h1>
            <p class="item-meta panel-page-sub">Agende uma sessão avulsa ou série recorrente consultando a disponibilidade do dia.</p>
          </div>
        </div>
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
              <div class="nc-when-row nc-when-row-compact">
                <div class="field">
                  <label for="nc-date">Data *</label>
                  <div class="date-field-wrap">
                    <input id="nc-date" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" required autocomplete="off" />
                    <button class="date-cal-btn" type="button" data-date-btn="nc-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                  </div>
                </div>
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
                <div class="field nc-dur-field">
                  <label>Duração</label>
                  <div class="dur-pills vm-segmented vm-segmented--primary">
                    <button class="dur-btn" type="button" data-dur="30">30m</button>
                    <button class="dur-btn active" type="button" data-dur="50">50m</button>
                    <button class="dur-btn" type="button" data-dur="60">60m</button>
                    <button class="dur-btn" type="button" data-dur="90">90m</button>
                  </div>
                </div>
              </div>
              <div class="nc-end-readout-row">
                <span class="nc-end-readout-label">Término previsto:</span>
                <strong id="nc-end-preview" class="nc-end-readout-val tabular-nums">09:50</strong>
                <input id="nc-end" type="hidden" value="09:50" />
                <select id="nc-end-ampm" class="hidden" aria-hidden="true" tabindex="-1">
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
              <div id="nc-slots-zone" class="nc-slots-zone nc-slots-zone-mobile">
                <span class="item-meta">Horários livres neste dia:</span>
                <div id="nc-free-slots" class="free-chips"></div>
              </div>
            </div>

            <div class="form-block">
              <h3 class="form-block-title">3. Atendimento e Valor</h3>
              <div class="nc-details-row">
                <div class="field">
                  <label for="nc-modality">Modalidade *</label>
                  <select id="nc-modality">
                    <option value="ONLINE">Online</option>
                    <option value="IN_PERSON">Presencial</option>
                  </select>
                </div>
                <div id="nc-room-wrap" class="field hidden"></div>
                <div class="field">
                  <label for="nc-price">Valor (R$)</label>
                  <input id="nc-price" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                  <div id="nc-price-hint" class="price-hint"></div>
                </div>
              </div>

              <div id="nc-mobile-status" class="new-appt-mobile-status is-free" role="status" aria-live="polite">
                <div class="nc-mobile-status-row">
                  <span class="nc-mobile-status-main">
                    <span id="nc-mobile-status-dot" class="nc-mobile-status-dot" aria-hidden="true"></span>
                    <span id="nc-mobile-status-text">Horário livre</span>
                  </span>
                  <button id="nc-mobile-busy-toggle" class="nc-mobile-busy-toggle" type="button" aria-expanded="false" aria-controls="nc-mobile-busy-drawer">Ver horários do dia</button>
                </div>
                <div id="nc-mobile-busy-drawer" class="nc-mobile-busy-drawer hidden"></div>
              </div>

              <div class="nc-recurrence-box">
                <label class="check-row" style="margin:0;">
                  <input id="nc-repeat-toggle" type="checkbox" />
                  <span><strong>Repetir sessão</strong> (série recorrente)</span>
                </label>
                <div id="nc-recurrence-fields" class="nc-recurrence-fields hidden">
                  <div class="grid-2" style="margin-top:10px;">
                    <div class="field">
                      <label for="nc-recurrence-freq">Frequência</label>
                      <select id="nc-recurrence-freq">
                        <option value="">Sessão única</option>
                        <option value="WEEKLY">Semanal — a cada 7 dias</option>
                        <option value="BIWEEKLY">Quinzenal — a cada 14 dias</option>
                      </select>
                    </div>
                    <div id="nc-recurrence-options" class="hidden">
                      <div class="grid-2" style="gap:8px;">
                        <div class="field">
                          <label for="nc-recurrence-count">Quantidade</label>
                          <input id="nc-recurrence-count" type="number" min="2" max="52" value="4" class="tabular-nums" />
                        </div>
                        <div class="field">
                          <label for="nc-recurrence-until">Ou até a data</label>
                          <div class="date-field-wrap">
                            <input id="nc-recurrence-until" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                            <button class="date-cal-btn" type="button" data-date-btn="nc-recurrence-until" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                          </div>
                        </div>
                      </div>
                      <div class="nc-preset-row" style="margin-top:8px;">
                        <button type="button" class="btn btn-secondary btn-sm nc-series-preset" data-nc-preset="4">4 sessões</button>
                        <button type="button" class="btn btn-secondary btn-sm nc-series-preset" data-nc-preset="8">8 sessões</button>
                        <button type="button" class="btn btn-secondary btn-sm nc-series-preset" data-nc-preset="12">12 sessões</button>
                      </div>
                    </div>
                  </div>
                  <label id="nc-skip-holidays-row" class="check-row hidden" style="margin-top:10px;">
                    <input id="nc-skip-blocked-holidays" type="checkbox" checked />
                    <span>Pular feriados bloqueados</span>
                  </label>
                  <div id="nc-series-preview" class="nc-series-preview hidden item-meta"></div>
                </div>
              </div>

              <div id="nc-package-banner" class="nc-package-banner hidden">
                <label class="check-row" style="margin:0;">
                  <input id="nc-use-package" type="checkbox" checked />
                  <span id="nc-package-banner-text">Vincular ao pacote ativo do paciente</span>
                </label>
              </div>

              <div id="nc-waitlist-banner" class="nc-package-banner hidden">
                <label class="check-row" style="margin:0;">
                  <input id="nc-remove-waitlist" type="checkbox" checked />
                  <span id="nc-waitlist-banner-text">Dar baixa da lista de espera ao agendar</span>
                </label>
              </div>

              <div class="field" style="margin-top:10px;">
                <label for="nc-notes">Observações da sessão</label>
                <textarea id="nc-notes" rows="3" maxlength="1000" lang="pt-BR" spellcheck="true" placeholder="Ex.: Primeira entrevista ou lembrete logístico. Evite dados clínicos sensíveis."></textarea>
              </div>
            </div>

            <div class="nc-form-footer">
              <div class="nc-footer-summary" aria-label="Resumo da consulta">
                <div id="nc-conflict-badge" class="badge">Horário livre</div>
                <span class="nc-sum-chip"><span>Data:</span> <strong id="nc-sum-date">—</strong></span>
                <span class="nc-sum-chip"><span>Hora:</span> <strong id="nc-sum-time">—</strong></span>
                <span class="nc-sum-chip"><span>Paciente:</span> <strong id="nc-sum-patient">—</strong></span>
                <span class="nc-sum-chip"><span>Modalidade:</span> <strong id="nc-sum-modality">Online</strong></span>
                <span id="nc-sum-recurrence-row" class="nc-sum-chip hidden"><span>Repetição:</span> <strong id="nc-sum-recurrence">Sessão única</strong></span>
                <span class="nc-sum-chip"><span>Valor:</span> <strong id="nc-sum-price">Não informado</strong></span>
              </div>
              <div id="nc-error" class="alert alert-error" aria-live="polite" style="margin-top:10px;"></div>
              <div class="nc-footer-actions">
                <button id="nc-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
                <button id="nc-submit-btn" class="btn btn-primary" type="submit" form="nc-form">Agendar consulta</button>
              </div>
            </div>
          </form>

          <aside id="nc-visual-planner" class="nc-side-panel nc-planner-card desktop-only-planner" aria-label="Calendário e contexto do agendamento">
            <div id="nc-mini-cal" class="nc-mini-cal">
              <div class="agenda-mini-head">
                <span id="nc-mini-month-label" class="agenda-mini-month-label"></span>
                <div class="agenda-mini-nav">
                  <button id="nc-mini-prev" type="button" aria-label="Mês anterior">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
                  </button>
                  <button id="nc-mini-next" type="button" aria-label="Próximo mês">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                  </button>
                </div>
              </div>
              <div class="agenda-mini-weekdays" aria-hidden="true">
                <span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span>
              </div>
              <div id="nc-mini-grid" class="agenda-mini-grid nc-mini-grid" aria-busy="true">${'<span class="nc-mini-sk-cell skeleton-shimmer" aria-hidden="true"></span>'.repeat(35)}</div>
            </div>
            <div id="nc-quick-slots-box" class="nc-side-block">
              <div class="nc-side-block-head">
                <h3 id="nc-day-title" class="nc-side-block-title">Horários livres do dia</h3>
              </div>
              <div id="nc-quick-slots-list" class="free-chips nc-quick-slots-list" aria-busy="true">${'<span class="skeleton-pill skeleton-shimmer" aria-hidden="true"></span>'.repeat(6)}</div>
              <div id="nc-day-legend" class="nc-day-legend">Clique em um horário livre para preencher o início</div>
            </div>
            <div id="nc-context-box" class="nc-side-block">
              <div class="nc-side-block-head">
                <h3 id="nc-context-title" class="nc-side-block-title">Resumo do dia</h3>
              </div>
              <div id="nc-context-body" class="nc-context-body">
                <div class="nc-context-sk-lines" aria-hidden="true">
                  <span class="skeleton-cell-bar skeleton-shimmer w-lg"></span>
                  <span class="skeleton-cell-bar skeleton-shimmer w-md"></span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <!-- TAB: AGENDA -->
      <section id="tab-agenda"${secCls('agenda', 'panel-card')}>
        <div class="section-header agenda-header">
          <h1 class="section-title">Agenda</h1>
          <div id="agenda-quick-filters-bar" class="agenda-quick-filters-bar agenda-header-filters">${clinicProfSwitcherMarkup}
            <div id="agenda-patient-filter-group" class="agenda-qf-group agenda-qf-patient">
              <label for="agenda-patient-filter">Paciente</label>
              <select id="agenda-patient-filter" class="privacy-blur">
                <option value="">Todos os pacientes</option>
              </select>
            </div>
          </div>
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
            <div id="type-filter-toggle" class="type-filter-toggle vm-segmented" role="group" aria-label="Filtro por tipo">
              <button id="agenda-type-all" class="active" type="button">Todos</button>
              <button id="agenda-type-sessions" type="button">Sessões</button>
              <button id="agenda-type-tasks" type="button">Tarefas</button>
            </div>

            <div id="agenda-view-toggle" class="view-toggle vm-segmented vm-segmented--primary" role="group" aria-label="Visão da agenda">
              <button id="view-year-btn" type="button">Ano</button>
              <button id="view-month-btn" class="active" type="button">Mês</button>
              <button id="view-week-btn" type="button">Semana</button>
              <button id="view-day-btn" type="button">Dia</button>${viewRoomsBtnMarkup}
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
                <div class="af-layers-divider">
                  <div class="af-layers-title">Camadas da agenda</div>
                  <label class="check-row agenda-layer-item"><input id="layer-sessions" type="checkbox" checked /> <span>Consultas</span></label>
                  <label class="check-row agenda-layer-item"><input id="layer-pending" type="checkbox" checked /> <span>Pedidos pendentes</span></label>
                  <label class="check-row agenda-layer-item"><input id="layer-tasks" type="checkbox" checked /> <span>Tarefas</span></label>
                  <label class="check-row agenda-layer-item"><input id="layer-blocks" type="checkbox" checked /> <span>Bloqueios e feriados</span></label>
                  <label class="check-row agenda-layer-item"><input id="layer-gcal" type="checkbox" checked /> <span>Eventos do Google Calendar</span></label>${clinicAgendaLayerMarkup}
                </div>
                <div class="af-actions-row">
                  <button id="af-clear-btn" class="btn btn-secondary btn-sm" type="button">Limpar</button>
                  <button id="af-apply-btn" class="btn btn-primary btn-sm" type="button">Aplicar</button>
                </div>
              </div>
            </div>

            <div class="agenda-day-opts-wrap hidden">
              <button id="agenda-day-opts-btn" class="btn btn-secondary btn-sm agenda-day-opts-btn" type="button" aria-expanded="false" aria-controls="agenda-day-opts-popover" aria-label="Opções de dias e escala" title="Quantidade de dias e escala de horário">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>
                <span id="agenda-day-opts-label">1 dia · 30m</span>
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

            <span id="agenda-gcal-status-pill" class="${hasSsrProfile && !ssrGcalConnected ? 'badge badge-warn' : 'agenda-gcal-status-quiet'}${hasSsrProfile ? '' : ' hidden'}" title="${hasSsrProfile && ssrGcalConnected ? 'Google Calendar conectado' : 'Google Calendar desconectado'}">${hasSsrProfile ? (ssrGcalConnected ? 'Google conectado' : 'Google desconectado') : ''}</span>
            <a id="agenda-gcal-reconnect-btn" class="btn btn-secondary btn-sm${hasSsrProfile && ssrGcalConnected ? ' hidden' : ''}" href="/auth/google">Reconectar Google</a>

            <button id="agenda-gcal-sync-btn" class="btn btn-secondary btn-sm hidden" type="button" title="Verificar alterações feitas no Google Calendar">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
              <span>Sincronizar Google</span>
            </button>

            <div class="agenda-utils-wrap">
              <button id="agenda-utils-btn" class="btn btn-secondary btn-sm" type="button" aria-expanded="false" aria-haspopup="menu" aria-controls="agenda-utils-menu">
                <span>Ações</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div id="agenda-utils-menu" class="agenda-new-menu agenda-utils-menu hidden" role="menu" aria-label="Ações da agenda">
                <button id="agenda-new-task-btn" type="button" role="menuitem">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                  <span>Nova tarefa</span>
                </button>
                <button id="agenda-block-range-btn" type="button" role="menuitem">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                  <span>Bloquear período</span>
                </button>
                <button id="agenda-copy-free-btn" type="button" role="menuitem" title="Copiar horários livres para enviar ao paciente">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  <span>Copiar livres</span>
                </button>
                <button id="agenda-waitlist-btn" type="button" role="menuitem">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  <span>Lista de espera</span>
                  <span id="agenda-waitlist-badge" class="badge">0</span>
                </button>
              </div>
            </div>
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
        <div id="agenda-gcal-conflicts-banner" class="agenda-gcal-conflicts-banner hidden" role="status"></div>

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

            <div class="agenda-side-section agenda-side-day-section">
              <div class="agenda-side-day-head">
                <h3 id="agenda-side-summary-date" class="agenda-side-title">Hoje</h3>
                <span class="agenda-side-day-counts tabular-nums"><span id="agenda-side-summary-sessions">0</span> sessões · <span id="agenda-side-summary-free">0</span> livres</span>
              </div>
              <div id="agenda-side-day-list" class="agenda-side-day-list"></div>
              <div id="agenda-side-day-empty" class="agenda-side-day-empty hidden">
                <p id="agenda-side-day-empty-text" class="agenda-side-empty-copy">Dia livre.</p>
                <button id="agenda-side-day-add-btn" class="btn btn-secondary btn-sm agenda-side-add-btn" type="button">+ Agendar neste dia</button>
                <div id="agenda-side-upcoming-wrap" class="agenda-side-upcoming-wrap hidden">
                  <div class="agenda-side-subhead">Próximos atendimentos</div>
                  <div id="agenda-side-upcoming-list" class="agenda-side-day-list"></div>
                </div>
              </div>
            </div>

            <div class="agenda-side-section agenda-side-radar-section">
              <h3 class="agenda-side-title">Radar clínico</h3>
              <div id="agenda-side-radar-list" class="agenda-side-radar-list">
                <div class="agenda-side-radar-ok">Tudo em dia</div>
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
          <div class="agenda-legend-mobile-wrap">
            <button id="agenda-legend-mobile-btn" class="btn btn-ghost btn-sm agenda-legend-mobile-btn" type="button" aria-expanded="false" aria-controls="agenda-legend-mobile-popover" aria-label="Ver legenda de feriados e bloqueios">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
              <span>Legenda</span>
            </button>
            <div id="agenda-legend-mobile-popover" class="agenda-legend-mobile-popover hidden" role="dialog" aria-label="Legenda de feriados e bloqueios">
              <span class="legend-item"><span class="legend-swatch is-blocked" aria-hidden="true"></span><span>Feriado bloqueado</span></span>
              <span class="legend-item"><span class="legend-swatch is-open" aria-hidden="true"></span><span>Feriado aberto para atendimento</span></span>
              <span class="legend-item"><span class="legend-swatch is-day-blocked" aria-hidden="true"></span><span>Horário ou dia bloqueado</span></span>
            </div>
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
        </div>${agendaRoomsPaneMarkup}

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
        <div class="section-header req-section-header">
          <div class="req-header-left">
            <h2 class="section-title">Pedidos de agendamento</h2>
            <div id="req-view-tabs" class="req-view-tabs vm-segmented" role="tablist" aria-label="Filtro de pedidos de agendamento">
              <button id="req-tab-pending" class="req-view-tab-btn active" type="button" role="tab" aria-selected="true" data-req-view="pending">Pendentes</button>
              <button id="req-tab-history" class="req-view-tab-btn" type="button" role="tab" aria-selected="false" data-req-view="history">Histórico</button>
            </div>
          </div>
        </div>
        <div id="requests-wa-banner" class="alert alert-ok">
          <div class="req-wa-banner-row">
            <span id="requests-wa-text">Ação concluída.</span>
            <a id="requests-wa-link" class="btn btn-secondary btn-sm" href="#" target="_blank" rel="noopener noreferrer">Enviar aviso no WhatsApp</a>
          </div>
        </div>
        <div id="req-split-grid" class="req-split-grid">
          <div id="requests-list" class="list req-list-col"></div>
          <aside id="req-context-panel" class="req-context-panel" aria-label="Contexto do pedido selecionado">
            <div class="req-context-empty">Selecione um pedido para ver os atendimentos do dia e possíveis correspondências de cadastro.</div>
          </aside>
        </div>
      </section>

      <!-- TAB: PACIENTES (LISTA DETALHADA) -->
      <section id="tab-patients"${secCls('patients', 'panel-card')}>
        <div class="section-header">
          <div>
            <div class="patients-title-row">
              <h2 class="section-title">Pacientes</h2>
              <span id="patients-total-badge" class="badge">0 pacientes</span>
            </div>
          </div>
          <div class="patients-header-actions">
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
          <select id="patient-filter-review" aria-label="Filtrar cadastros para revisão">
            <option value="">Todos os cadastros</option>
            <option value="true">Revisar cadastro</option>
          </select>
          <div class="cols-wrap">
            <button id="patient-cols-btn" class="btn btn-secondary btn-sm" type="button">Colunas <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></button>
            <div id="patient-cols-popover" class="cols-popover hidden">
              <label><input type="checkbox" data-col-key="contact" checked /> Contato</label>
              <label><input type="checkbox" data-col-key="nextSession" checked /> Próxima sessão</label>
              <label><input type="checkbox" data-col-key="sessions" checked /> Sessões</label>
              <label><input type="checkbox" data-col-key="finance" checked /> Financeiro / Plano</label>
              <label><input type="checkbox" data-col-key="status" checked /> Situação</label>
              <div class="cols-popover-divider" aria-hidden="true"></div>
              <label><input type="checkbox" data-col-key="age" /> Idade</label>
              <label><input type="checkbox" data-col-key="group" /> Grupo</label>
              <label><input type="checkbox" data-col-key="tags" /> Etiquetas</label>
              <label><input type="checkbox" data-col-key="email" /> E-mail separado</label>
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
          </div>
          <div class="fin-month-controls">
            <div class="fin-month-nav">
              <button id="fin-prev-month" class="btn btn-secondary btn-sm" type="button" aria-label="Mês anterior">&lsaquo;</button>
              <strong id="fin-month-label">${escapeHtml(ssrCurrentMonthLabel)}</strong>
              <button id="fin-next-month" class="btn btn-secondary btn-sm" type="button" aria-label="Próximo mês">&rsaquo;</button>
            </div>
            <div class="fin-actions-group">
              <div class="fin-primary-row">
                <button id="fin-closing-btn" class="btn btn-secondary btn-sm" type="button">Fechamento mensal</button>
                <div class="fin-export-wrap">
                  <button id="fin-export-btn" class="btn btn-secondary btn-sm" type="button" aria-expanded="false" aria-haspopup="menu" aria-controls="fin-export-menu">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    <span>Exportar</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                  </button>
                  <div id="fin-export-menu" class="agenda-new-menu fin-export-menu hidden" role="menu" aria-label="Exportações do financeiro">
                    <button id="fin-consolidated-receipt-btn" type="button" role="menuitem">Recibo mensal (convênio)</button>
                    <button id="fin-receita-csv-btn" type="button" role="menuitem">Receita Saúde CSV</button>
                    <button id="fin-receita-pdf-btn" type="button" role="menuitem">Receita Saúde PDF</button>
                  </div>
                </div>
              </div>
              <div id="fin-mobile-actions-wrap" class="fin-mobile-actions-wrap">
                <button id="fin-mobile-actions-btn" class="btn btn-secondary btn-sm fin-mobile-actions-btn" type="button" aria-expanded="false" aria-haspopup="menu" aria-controls="fin-mobile-actions-menu">
                  <span>Exportar / Fechamento</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
                <div id="fin-mobile-actions-menu" class="fin-mobile-actions-menu hidden" role="menu" aria-label="Ações e exportações do financeiro">
                  <button type="button" role="menuitem" data-fin-mobile-proxy="fin-closing-btn">Fechamento mensal</button>
                  <button type="button" role="menuitem" data-fin-mobile-proxy="fin-consolidated-receipt-btn">Recibo mensal (convênio)</button>
                  <button type="button" role="menuitem" data-fin-mobile-proxy="fin-receita-csv-btn">Receita Saúde CSV</button>
                  <button type="button" role="menuitem" data-fin-mobile-proxy="fin-receita-pdf-btn">Receita Saúde PDF</button>
                </div>
              </div>
            </div>
          </div>
        </div>
        ${clinicFinanceScopeToggleMarkup}
        <div id="fin-personal-pane">
        <div id="fin-subtabs" class="fin-subtabs vm-segmented" role="tablist" aria-label="Seções do financeiro">
          <button id="fin-subtab-cashflow" class="fin-subtab-btn active" type="button" role="tab" aria-selected="true" aria-controls="fin-subpane-cashflow" data-fin-subtab="cashflow">Lançamentos e Caixa</button>
          <button id="fin-subtab-pricing" class="fin-subtab-btn" type="button" role="tab" aria-selected="false" aria-controls="fin-subpane-pricing" data-fin-subtab="pricing">Precificação e Reajuste</button>
          <button id="fin-subtab-history" class="fin-subtab-btn" type="button" role="tab" aria-selected="false" aria-controls="fin-subpane-history" data-fin-subtab="history">Histórico de Reajustes</button>
        </div>

        <div id="fin-subpane-cashflow" role="tabpanel" aria-labelledby="fin-subtab-cashflow">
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

        <div class="filters fin-filters-bar">
          <div class="field">
            <label for="fin-filter-status">Situação do pagamento</label>
            <div class="fin-filter-controls-row">
              <div id="fin-status-tabs" class="fin-status-tabs vm-segmented" role="group" aria-label="Filtrar situação do pagamento">
                <button type="button" class="fin-status-tab-btn active" data-fin-status="ALL" aria-pressed="true">Todas</button>
                <button type="button" class="fin-status-tab-btn" data-fin-status="PENDING" aria-pressed="false">Pendentes</button>
                <button type="button" class="fin-status-tab-btn" data-fin-status="PAID" aria-pressed="false">Pagas</button>
                <button type="button" class="fin-status-tab-btn" data-fin-status="EXEMPT" aria-pressed="false">Isentas</button>
              </div>
              <button id="fin-rs-pending-chip" type="button" class="fin-rs-filter-chip" aria-pressed="false">Falta no Receita Saúde</button>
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

        <div id="fin-batch-bar" class="fin-batch-bar hidden" role="region" aria-label="Ações em lote do paciente selecionado">
          <div class="fin-batch-info">
            <strong id="fin-batch-summary" class="privacy-blur tabular-nums"></strong>
            <span id="fin-batch-recipient" class="item-meta privacy-blur"></span>
          </div>
          <div class="fin-batch-actions">
            <button id="fin-batch-pix-btn" type="button" class="btn btn-secondary btn-sm">Cobrar Pix agrupado</button>
            <button id="fin-batch-pay-btn" type="button" class="btn btn-primary btn-sm">Quitar e emitir recibo consolidado</button>
            <button id="fin-batch-clear-btn" type="button" class="btn btn-secondary btn-sm">Limpar seleção</button>
          </div>
        </div>

        <div id="fin-scroll-wrap" class="table-scroll-wrap">
          <table class="patients-table finance-table">
            <thead>
              <tr>
                <th class="fin-th-select"><span class="sr-only">Selecionar</span></th>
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
        <div id="fin-month-packages-card" class="fin-month-packages-card hidden">
          <div class="fin-month-packages-head">
            <h3 class="fin-month-packages-title">Pacotes do mês</h3>
            <span class="item-meta">Marque o lançamento no Receita Saúde no pagamento do pacote para evitar dupla contagem.</span>
          </div>
          <div id="fin-month-packages-list" class="fin-month-packages-list"></div>
        </div>
        <div id="fin-empty" class="empty-state hidden">
          <span class="empty-state-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
          </span>
          <div class="empty-state-title">Nenhuma cobrança encontrada neste mês para o filtro selecionado.</div>
          <div class="empty-state-sub">Altere o filtro acima ou navegue para outro mês para consultar registros anteriores.</div>
        </div>
        <div id="fin-annual-section" class="fin-annual-card">
          <div class="fin-annual-head">
            <div>
              <h3 class="fin-annual-title">Consolidado anual (IRPF / Receita Saúde)</h3>
              <p class="item-meta fin-annual-sub">Resumo de Janeiro a Dezembro com conferência de CPF de pacientes e responsáveis financeiros.</p>
            </div>
            <div class="fin-annual-controls">
              <label class="sr-only" for="fin-rs-year">Ano do consolidado</label>
              <select id="fin-rs-year" class="fin-annual-year-select tabular-nums"></select>
              <button id="fin-rs-annual-load-btn" class="btn btn-secondary btn-sm" type="button">Anual (IRPF)</button>
              <button id="fin-rs-annual-csv-btn" class="btn btn-secondary btn-sm" type="button">Exportar CSV Anual</button>
              <button id="fin-rs-annual-pdf-btn" class="btn btn-secondary btn-sm" type="button">PDF Anual</button>
            </div>
          </div>
          <div id="fin-rs-annual-summary" class="fin-annual-body hidden"></div>
          <div id="fin-rs-missing-cpf" class="fin-missing-cpf-box hidden"></div>
        </div>
        <p class="fin-fiscal-note">Relatório auxiliar para conferência e lançamento. Não substitui a emissão oficial do recibo no aplicativo Receita Saúde ou Carnê-Leão Web (e-CAC).</p>
        </div>

        <div id="fin-subpane-pricing" class="prc-pane hidden" role="tabpanel" aria-labelledby="fin-subtab-pricing">
          <div class="prc-gov-grid" aria-label="Indicadores de governança de preços">
            <div class="metric-card">
              <div class="metric-label">Último reajuste da tabela</div>
              <div id="prc-gov-last-global" class="metric-value tabular-nums">—</div>
              <div id="prc-gov-last-global-sub" class="metric-sub">Nenhum registro formal ainda</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Pacientes elegíveis (12m+)</div>
              <div id="prc-gov-eligible" class="metric-value tabular-nums">0</div>
              <div id="prc-gov-eligible-sub" class="metric-sub">Sem reajuste há 12 meses ou mais</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Reajustes agendados</div>
              <div id="prc-gov-scheduled" class="metric-value tabular-nums">0</div>
              <div id="prc-gov-scheduled-sub" class="metric-sub">Com vigência futura ativa</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Ocupação real (60d)</div>
              <div id="prc-gov-occupancy" class="metric-value tabular-nums">0%</div>
              <div id="prc-gov-occupancy-sub" class="metric-sub">Calculada a partir da sua grade</div>
            </div>
          </div>

          <div class="prc-sim-grid">
            <div class="prc-params-col">
              <div class="prc-card">
                <div class="prc-card-head">
                  <h3 class="prc-card-title">1. Custos e sustentabilidade</h3>
                  <span class="prc-card-tag">Pilar A</span>
                </div>
                <div class="prc-fields-grid">
                  <div class="field">
                    <label for="prc-fixed-costs">Custos fixos mensais (R$)</label>
                    <input id="prc-fixed-costs" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="1.800,00" />
                  </div>
                  <div class="field">
                    <label for="prc-desired-net">Meta de renda líquida (R$/mês)</label>
                    <input id="prc-desired-net" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="6.000,00" />
                  </div>
                </div>
                <details class="prc-breakdown-details">
                  <summary>Detalhar composição dos custos fixos</summary>
                  <div class="prc-breakdown-grid">
                    <div class="field">
                      <label for="prc-bd-room">Sala / sublocação (R$)</label>
                      <input id="prc-bd-room" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                    </div>
                    <div class="field">
                      <label for="prc-bd-crp">Anuidade CRP mensalizada (R$)</label>
                      <input id="prc-bd-crp" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                    </div>
                    <div class="field">
                      <label for="prc-bd-supervision">Supervisão clínica (R$)</label>
                      <input id="prc-bd-supervision" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                    </div>
                    <div class="field">
                      <label for="prc-bd-therapy">Terapia pessoal (R$)</label>
                      <input id="prc-bd-therapy" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                    </div>
                    <div class="field">
                      <label for="prc-bd-systems">Sistemas e internet (R$)</label>
                      <input id="prc-bd-systems" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                    </div>
                    <div class="field">
                      <label for="prc-bd-other">Outros custos fixos (R$)</label>
                      <input id="prc-bd-other" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" />
                    </div>
                  </div>
                </details>
                <div class="prc-fields-grid prc-fields-grid-3">
                  <div class="field">
                    <label for="prc-tax-rate">Imposto efetivo (%)</label>
                    <input id="prc-tax-rate" class="tabular-nums" type="text" inputmode="decimal" spellcheck="false" placeholder="15,0" />
                  </div>
                  <div class="field">
                    <label for="prc-weekly-hours">Horas clínicas/sem</label>
                    <input id="prc-weekly-hours" class="tabular-nums" type="number" min="1" max="70" value="25" />
                  </div>
                  <div class="field">
                    <label for="prc-session-dur">Sessão (min)</label>
                    <input id="prc-session-dur" class="tabular-nums" type="number" min="15" max="180" value="50" />
                  </div>
                  <div class="field">
                    <label for="prc-non-clinical-mins">Prontuário/sessão (min)</label>
                    <input id="prc-non-clinical-mins" class="tabular-nums" type="number" min="0" max="120" value="15" />
                  </div>
                  <div class="field">
                    <label for="prc-working-months">Meses úteis/ano</label>
                    <input id="prc-working-months" class="tabular-nums" type="number" min="1" max="12" value="11" />
                  </div>
                  <div class="field">
                    <label for="prc-paid-months">Meses remunerados</label>
                    <input id="prc-paid-months" class="tabular-nums" type="number" min="1" max="16" value="13" />
                  </div>
                </div>
                <div class="prc-inline-toggle-row">
                  <label class="check-row prc-compact-check" for="prc-use-real-loss">
                    <input id="prc-use-real-loss" type="checkbox" checked />
                    <span id="prc-real-loss-hint">Usar taxa real de faltas e cancelamentos (90d)</span>
                  </label>
                  <div id="prc-custom-loss-wrap" class="prc-inline-num-field hidden">
                    <label for="prc-custom-loss">Perda (%)</label>
                    <input id="prc-custom-loss" class="tabular-nums" type="text" inputmode="decimal" spellcheck="false" placeholder="10,0" />
                  </div>
                </div>
              </div>

              <div class="prc-card">
                <div class="prc-card-head">
                  <h3 class="prc-card-title">2. Praça local e poder de compra</h3>
                  <span class="prc-card-tag">Pilar B</span>
                </div>
                <div class="field">
                  <label for="prc-region-select">Região de referência</label>
                  <select id="prc-region-select"></select>
                  <div id="prc-region-source" class="item-meta prc-source-note"></div>
                </div>
                <div class="prc-fields-grid">
                  <div class="field">
                    <label for="prc-region-label">Cidade ou praça atendida</label>
                    <input id="prc-region-label" type="text" maxlength="120" lang="pt-BR" placeholder="Ex.: Interior SP" />
                  </div>
                  <div class="field">
                    <label for="prc-local-salary">Média salarial local (R$)</label>
                    <input id="prc-local-salary" class="tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="3.225,00" />
                  </div>
                </div>
                <div class="prc-fields-grid prc-fields-grid-3">
                  <div class="field">
                    <label for="prc-audience-mult">Renda do público</label>
                    <select id="prc-audience-mult">
                      <option value="10000">1,0x média local</option>
                      <option value="12500">1,25x média local</option>
                      <option value="15000" selected>1,5x média local</option>
                      <option value="20000">2,0x média local</option>
                      <option value="25000">2,5x média local</option>
                      <option value="30000">3,0x média local</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="prc-therapy-share">Comprometimento (%)</label>
                    <input id="prc-therapy-share" class="tabular-nums" type="text" inputmode="decimal" spellcheck="false" placeholder="10,0" />
                  </div>
                  <div class="field">
                    <label for="prc-social-slots">Vagas sociais</label>
                    <input id="prc-social-slots" class="tabular-nums" type="number" min="0" max="40" value="2" />
                  </div>
                </div>
                <div class="prc-inline-toggle-row">
                  <label class="check-row prc-compact-check" for="prc-use-real-online">
                    <input id="prc-use-real-online" type="checkbox" checked />
                    <span id="prc-real-online-hint">Usar proporção real Online x Presencial (90d)</span>
                  </label>
                  <div id="prc-manual-online-wrap" class="prc-inline-num-field hidden">
                    <label for="prc-manual-online-pct">Online (%)</label>
                    <input id="prc-manual-online-pct" class="tabular-nums" type="number" min="0" max="100" value="50" />
                  </div>
                </div>
              </div>

              <div class="prc-card">
                <div class="prc-card-head">
                  <h3 class="prc-card-title">3. Índice de reajuste e arredondamento</h3>
                  <span class="prc-card-tag">Pilar D</span>
                </div>
                <div class="prc-fields-grid prc-fields-grid-3">
                  <div class="field">
                    <label for="prc-inflation-index">Índice base</label>
                    <select id="prc-inflation-index">
                      <option value="IPCA_12M">IPCA 12m (4,80%)</option>
                      <option value="INPC_12M">INPC 12m (4,70%)</option>
                      <option value="CUSTOM">Personalizado</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="prc-custom-inflation">Taxa anual (%)</label>
                    <input id="prc-custom-inflation" class="tabular-nums" type="text" inputmode="decimal" spellcheck="false" placeholder="4,8" />
                  </div>
                  <div class="field">
                    <label for="prc-rounding-step">Arredondar em</label>
                    <select id="prc-rounding-step">
                      <option value="100">R$ 1</option>
                      <option value="500" selected>R$ 5</option>
                      <option value="1000">R$ 10</option>
                    </select>
                  </div>
                </div>
                <div class="prc-params-footer">
                  <span id="prc-profile-status" class="item-meta" role="status" aria-live="polite"></span>
                  <button id="prc-save-profile-btn" class="btn btn-secondary btn-sm" type="button">Salvar parâmetros</button>
                </div>
              </div>
            </div>

            <div class="prc-xray-col">
              <div class="prc-card prc-hero-card">
                <div class="prc-hero-top">
                  <div>
                    <div class="prc-hero-kicker">Valor recomendado por sessão</div>
                    <div class="prc-hero-price-row">
                      <strong id="prc-recommended-value" class="prc-hero-price privacy-blur tabular-nums">R$ 0,00</strong>
                      <span id="prc-primary-driver-badge" class="badge">Referência local</span>
                    </div>
                  </div>
                  <button id="prc-apply-global-btn" class="btn btn-primary btn-sm" type="button">Aplicar como novo valor padrão</button>
                </div>

                <div class="prc-tiers-grid">
                  <div class="prc-tier-box">
                    <span class="prc-tier-label">Cota social</span>
                    <strong id="prc-tier-social" class="prc-tier-val privacy-blur tabular-nums">R$ 0,00</strong>
                    <span class="prc-tier-sub">Referência acessível</span>
                  </div>
                  <div class="prc-tier-box is-highlight">
                    <span class="prc-tier-label">Particular praça</span>
                    <strong id="prc-tier-local" class="prc-tier-val privacy-blur tabular-nums">R$ 0,00</strong>
                    <span class="prc-tier-sub">Aderente ao público</span>
                  </div>
                  <div class="prc-tier-box">
                    <span class="prc-tier-label">Especialista</span>
                    <strong id="prc-tier-specialist" class="prc-tier-val privacy-blur tabular-nums">R$ 0,00</strong>
                    <span class="prc-tier-sub">Alta demanda / nicho</span>
                  </div>
                </div>

                <div class="prc-ruler-block">
                  <div class="prc-subhead">Régua comparativa</div>
                  <div id="prc-ruler-host" class="prc-ruler-host" aria-label="Comparativo entre piso, ticket atual, praça e recomendado"></div>
                </div>
              </div>

              <div class="prc-card">
                <div class="prc-card-head">
                  <h3 class="prc-card-title">Decomposição de cada sessão</h3>
                  <span id="prc-demand-pill" class="badge">Demanda equilibrada</span>
                </div>
                <div id="prc-decomp-svg-host" class="prc-decomp-svg-host" aria-hidden="true"></div>
                <div class="prc-decomp-grid">
                  <div class="prc-decomp-item">
                    <span class="prc-decomp-label"><span class="prc-dot is-fixed" aria-hidden="true"></span>Custos fixos</span>
                    <strong id="prc-decomp-fixed" class="prc-decomp-val privacy-blur tabular-nums">R$ 0,00</strong>
                  </div>
                  <div class="prc-decomp-item">
                    <span class="prc-decomp-label"><span class="prc-dot is-tax" aria-hidden="true"></span>Impostos</span>
                    <strong id="prc-decomp-tax" class="prc-decomp-val privacy-blur tabular-nums">R$ 0,00</strong>
                  </div>
                  <div class="prc-decomp-item">
                    <span class="prc-decomp-label"><span class="prc-dot is-prov" aria-hidden="true"></span>Férias e 13º</span>
                    <strong id="prc-decomp-provision" class="prc-decomp-val privacy-blur tabular-nums">R$ 0,00</strong>
                  </div>
                  <div class="prc-decomp-item">
                    <span class="prc-decomp-label"><span class="prc-dot is-net" aria-hidden="true"></span>Líquido por sessão</span>
                    <strong id="prc-decomp-net" class="prc-decomp-val privacy-blur tabular-nums">R$ 0,00</strong>
                  </div>
                </div>
                <div class="prc-decomp-foot">
                  <div class="prc-decomp-foot-stat">
                    <span>Ganho líquido real por hora total trabalhada</span>
                    <strong id="prc-decomp-hourly" class="privacy-blur tabular-nums">R$ 0,00/h</strong>
                  </div>
                  <div class="prc-decomp-foot-stat">
                    <span>Capacidade sustentável de vagas sociais</span>
                    <strong id="prc-decomp-social-cap" class="tabular-nums">0 vagas</strong>
                  </div>
                </div>
              </div>

              <div class="prc-card">
                <div class="prc-card-head">
                  <h3 class="prc-card-title">Diagnóstico objetivo</h3>
                </div>
                <div id="prc-diagnostics-list" class="prc-diagnostics-list"></div>
                <p class="prc-ethics-note">Este simulador é uma ferramenta de apoio à sua decisão financeira e autonomia profissional. Não substitui seu critério ético nem representa tabela obrigatória.</p>
              </div>
            </div>
          </div>

          <div class="prc-card prc-portfolio-card">
            <div class="prc-portfolio-head">
              <div>
                <h3 class="prc-card-title">Simulação de reajuste da carteira ativa</h3>
                <p class="item-meta prc-portfolio-sub">Pacientes com reajuste há menos de 12 meses vêm desmarcados por padrão para evitar sobrecarga.</p>
              </div>
              <div class="prc-portfolio-controls">
                <div class="field prc-ctrl-inline">
                  <label for="prc-eff-date">Data de vigência</label>
                  <div class="date-field-wrap">
                    <input id="prc-eff-date" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                    <button class="date-cal-btn" type="button" data-date-btn="prc-eff-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                  </div>
                </div>
                <div class="field prc-ctrl-inline">
                  <label for="prc-basis-select">Base do reajuste</label>
                  <select id="prc-basis-select">
                    <option value="INFLATION">Reposição inflacionária</option>
                    <option value="COST_FLOOR">Sustentabilidade de custos</option>
                    <option value="LOCAL_BENCHMARK">Referência da praça</option>
                    <option value="SOCIAL_AGREEMENT">Acordo social</option>
                    <option value="MANUAL">Ajuste manual</option>
                  </select>
                </div>
                <label class="check-row prc-compact-check" for="prc-update-future-chk">
                  <input id="prc-update-future-chk" type="checkbox" checked />
                  <span>Atualizar sessões futuras não pagas a partir da vigência</span>
                </label>
              </div>
            </div>

            <div id="prc-portfolio-scroll" class="table-scroll-wrap">
              <table class="patients-table prc-portfolio-table">
                <thead>
                  <tr>
                    <th class="prc-th-chk"><input id="prc-select-all-chk" type="checkbox" aria-label="Selecionar todos os pacientes" /></th>
                    <th>Paciente</th>
                    <th>Valor atual</th>
                    <th>Tempo no valor</th>
                    <th>Novo valor (R$)</th>
                    <th>Variação</th>
                    <th>Observação</th>
                  </tr>
                </thead>
                <tbody id="prc-portfolio-tbody"></tbody>
              </table>
            </div>
            <div id="prc-portfolio-empty" class="empty-state hidden">
              <div class="empty-state-title">Nenhum paciente ativo encontrado para simulação.</div>
              <div class="empty-state-sub">Cadastre pacientes ativos para simular reajustes e evasão tolerável.</div>
            </div>

            <div class="prc-summary-bar">
              <div class="prc-summary-stats">
                <div class="prc-summary-stat">
                  <span class="prc-summary-label">Aumento projetado no mês</span>
                  <strong id="prc-sum-gain" class="prc-summary-val privacy-blur tabular-nums">R$ 0,00</strong>
                </div>
                <div class="prc-summary-stat">
                  <span class="prc-summary-label">Evasão tolerável</span>
                  <strong id="prc-sum-churn" class="prc-summary-val tabular-nums">0% (até 0 pacientes)</strong>
                </div>
              </div>
              <div class="prc-summary-actions">
                <button id="prc-open-notice-btn" class="btn btn-secondary btn-sm" type="button">Gerar aviso (30 dias)</button>
                <button id="prc-apply-portfolio-btn" class="btn btn-primary btn-sm" type="button">Aplicar / Agendar reajuste</button>
              </div>
            </div>
          </div>
        </div>

        <div id="fin-subpane-history" class="prc-pane hidden" role="tabpanel" aria-labelledby="fin-subtab-history">
          <div class="prc-hist-toolbar">
            <div class="field">
              <label for="prc-hist-year">Ano</label>
              <select id="prc-hist-year" class="tabular-nums"></select>
            </div>
            <div class="field">
              <label for="prc-hist-scope">Escopo</label>
              <select id="prc-hist-scope">
                <option value="ALL">Todos</option>
                <option value="GLOBAL">Tabela padrão</option>
                <option value="PATIENT">Por paciente</option>
              </select>
            </div>
            <div class="field">
              <label for="prc-hist-patient">Paciente</label>
              <select id="prc-hist-patient" class="privacy-blur">
                <option value="">Todos os pacientes</option>
              </select>
            </div>
          </div>
          <div id="prc-hist-scroll" class="table-scroll-wrap">
            <table class="patients-table prc-hist-table">
              <thead>
                <tr>
                  <th>Decisão</th>
                  <th>Escopo / Paciente</th>
                  <th>Valor</th>
                  <th>Base</th>
                  <th>Vigência</th>
                  <th>Situação</th>
                  <th class="fin-th-actions">Ações</th>
                </tr>
              </thead>
              <tbody id="prc-hist-tbody"></tbody>
            </table>
          </div>
          <div id="prc-hist-empty" class="empty-state hidden">
            <div class="empty-state-title">Nenhum reajuste registrado para este filtro.</div>
            <div class="empty-state-sub">Alterações no valor padrão e reajustes agendados ou aplicados aparecerão aqui.</div>
          </div>
        </div>
        </div>
        ${clinicFinancePaneMarkup}
      </section>

      <!-- TAB: FICHA DO PACIENTE (CRIAR / EDITAR EM 2 COLUNAS) -->
      <section id="tab-patient-form"${secCls('patient-form', 'panel-card')}>
        <div class="section-header pf-page-header">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button id="pf-back-btn" class="btn btn-secondary btn-sm" type="button">&larr; Voltar para Pacientes</button>
            <h2 id="pf-title" class="section-title">Novo paciente</h2>
            <span id="pf-status-badge" class="badge">Ativo</span>
            <span id="pf-needs-review-badge" class="badge badge-review-needed hidden">Revisar cadastro</span>
          </div>
          <div class="pf-header-actions">
            <button id="pf-mark-reviewed-btn" class="btn btn-secondary btn-sm hidden" type="button">Marcar como revisado</button>
            <button id="pf-header-new-appt-btn" class="btn btn-secondary btn-sm hidden" type="button">+ Nova consulta</button>
            <button id="pf-intake-link-btn" class="btn btn-secondary btn-sm hidden" type="button">Link de anamnese</button>
            <button id="pf-export-btn" class="btn btn-secondary btn-sm hidden" type="button">Exportar dados</button>
            <button id="pf-save-top-btn" class="btn btn-primary btn-sm" type="submit" form="pf-form">Salvar alterações</button>
          </div>
        </div>

        <div id="pf-error" class="alert alert-error"></div>

        <div class="patient-profile-grid">
          <aside class="pf-nav" aria-label="Seções da ficha do paciente">
            <div class="pf-nav-group">Cadastro</div>
            <button id="pf-nav-personal" class="pf-nav-btn active" data-pf-pane="personal" type="button">Informações pessoais</button>
            <button id="pf-nav-address" class="pf-nav-btn" data-pf-pane="address" type="button">Endereço</button>
            <button id="pf-nav-guardian" class="pf-nav-btn" data-pf-pane="guardian" type="button">Responsável</button>
            <button id="pf-nav-extra" class="pf-nav-btn" data-pf-pane="extra" type="button">Dados adicionais</button>
            <div id="pf-nav-group-care" class="pf-nav-group hidden">Atendimento</div>
            <button id="pf-nav-sessions" class="pf-nav-btn hidden" data-pf-pane="sessions" type="button">Sessões</button>${isReceptionist ? '' : `\n            <button id="pf-nav-records" class="pf-nav-btn hidden" data-pf-pane="records" type="button">Prontuário</button>\n            <button id="pf-nav-anamnesis" class="pf-nav-btn hidden" data-pf-pane="anamnesis" type="button">Anamnese</button>\n            <button id="pf-nav-documents" class="pf-nav-btn hidden" data-pf-pane="documents" type="button">Documentos</button>`}
          </aside>

          <div class="pf-content-col">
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
                <div class="pf-fin-guardian-box">
                  <div class="pf-fin-guardian-head">
                    <div>
                      <h4 class="form-block-title" style="margin:0;">Responsável financeiro (Receita Saúde)</h4>
                      <p class="item-meta" style="margin:2px 0 0;font-size:0.8rem;">Identifica o pagador nos recibos mensais e no relatório Receita Saúde quando diferente do paciente.</p>
                    </div>
                  </div>
                  <label class="pf-switch-row" for="pf-has-fin-guardian">
                    <input id="pf-has-fin-guardian" type="checkbox" />
                    <span class="pf-switch-track" aria-hidden="true"><span class="pf-switch-thumb"></span></span>
                    <span class="pf-switch-label">Outro pagador (ex.: pai, mãe ou responsável)</span>
                  </label>
                  <div id="pf-fin-guardian-fields" class="grid-2 hidden" style="margin-top:12px;">
                    <div class="field" style="grid-column:1 / -1;">
                      <label for="pf-fin-guardian-name">Nome completo do pagador *</label>
                      <input id="pf-fin-guardian-name" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Nome do responsável financeiro" />
                    </div>
                    <div class="field">
                      <label for="pf-fin-guardian-cpf">CPF do pagador *</label>
                      <input id="pf-fin-guardian-cpf" type="text" inputmode="numeric" spellcheck="false" placeholder="000.000.000-00" />
                    </div>
                    <div class="field">
                      <label for="pf-fin-guardian-rel">Grau de parentesco</label>
                      <input id="pf-fin-guardian-rel" type="text" maxlength="60" lang="pt-BR" spellcheck="true" placeholder="Ex.: Mãe, Pai, Cônjuge, Responsável legal" />
                    </div>
                    <div class="field pf-fin-guardian-email-field">
                      <label for="pf-fin-guardian-email">E-mail do pagador (opcional)</label>
                      <input id="pf-fin-guardian-email" type="email" maxlength="160" spellcheck="false" placeholder="Usado para cobranças Pix e recibos em PDF" />
                    </div>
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
                  <div class="field pf-fee-field">
                    <label for="pf-custom-price">Honorário combinado em R$ (opcional)</label>
                    <input id="pf-custom-price" class="privacy-blur" type="text" inputmode="numeric" spellcheck="false" placeholder="Padrão do consultório" style="font-variant-numeric:tabular-nums;" />
                    <div id="pf-fee-meta-hint" class="item-meta" style="margin-top:4px;font-size:0.78rem;"></div>
                  </div>
                </div>

                <div id="pf-fee-due-banner" class="pf-fee-due-banner hidden" role="status">
                  <div>
                    <strong>Valor sem reajuste há mais de 12 meses</strong>
                    <div class="item-meta" style="font-size:0.78rem;margin-top:2px;">Se desejar atualizar o valor para próximas sessões, agende uma data de vigência.</div>
                  </div>
                  <button id="pf-fee-due-action" class="btn btn-secondary btn-sm" type="button">Agendar novo valor</button>
                </div>

                <div class="pf-schedule-fee-box">
                  <button id="pf-schedule-fee-toggle" class="btn btn-secondary btn-sm" type="button" aria-expanded="false" aria-controls="pf-schedule-fee-fields">Agendar reajuste</button>
                  <div id="pf-schedule-fee-fields" class="grid-2 hidden" style="margin-top:10px;">
                    <div class="field">
                      <label for="pf-scheduled-fee">Novo valor em R$</label>
                      <input id="pf-scheduled-fee" class="privacy-blur" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" style="font-variant-numeric:tabular-nums;" />
                    </div>
                    <div class="field">
                      <label for="pf-scheduled-fee-date">Data de vigência</label>
                      <div class="date-field-wrap">
                        <input id="pf-scheduled-fee-date" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                        <button class="date-cal-btn" type="button" data-date-btn="pf-scheduled-fee-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                      </div>
                    </div>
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
              <div id="pf-price-history-box" class="pf-price-history-box hidden">
                <div class="section-header pf-ph-head">
                  <div>
                    <h3 class="form-block-title pf-ph-title">Evolução do valor da sessão</h3>
                    <p class="item-meta pf-ph-sub">Controle de vigência e histórico formal de reajustes deste paciente.</p>
                  </div>
                </div>
                <div class="pf-ph-metrics">
                  <div class="pf-ph-metric">
                    <span class="pf-ph-label">Valor vigente</span>
                    <strong id="pf-ph-current" class="pf-ph-val privacy-blur tabular-nums">—</strong>
                  </div>
                  <div class="pf-ph-metric">
                    <span class="pf-ph-label">Último reajuste</span>
                    <strong id="pf-ph-last" class="pf-ph-val tabular-nums">—</strong>
                  </div>
                  <div class="pf-ph-metric">
                    <span class="pf-ph-label">Próxima janela (12m)</span>
                    <strong id="pf-ph-next" class="pf-ph-val tabular-nums">—</strong>
                  </div>
                </div>
                <div id="pf-ph-scheduled-bar" class="pf-ph-scheduled-bar hidden">
                  <span id="pf-ph-scheduled-text" class="privacy-blur"></span>
                  <button id="pf-ph-mark-notified-btn" class="btn btn-secondary btn-sm" type="button">Marcar aviso enviado</button>
                </div>
                <div id="pf-ph-list" class="pf-ph-list"></div>
              </div>

              <div id="pf-receipts-box" class="pf-receipts-box hidden">
                <div class="section-header pf-rc-head">
                  <div>
                    <h3 class="form-block-title pf-rc-title">Recibos emitidos</h3>
                    <p class="item-meta pf-rc-sub">Histórico numerado de recibos avulsos, mensais consolidados e de pacotes.</p>
                  </div>
                </div>
                <div id="pf-receipts-list" class="pf-receipts-list"></div>
              </div>

              <div id="pf-packages-box" style="padding-bottom:16px;margin-bottom:16px;border-bottom:1px solid var(--border);">
                <div class="section-header" style="margin-bottom:10px;">
                  <div>
                    <h3 class="form-block-title" style="margin:0;">Pacotes de sessões</h3>
                    <p class="item-meta" style="margin:2px 0 0;">Controle créditos de sessões pagos antecipadamente e fechamento mensal.</p>
                  </div>
                  <div class="pf-pkg-head-actions">
                    <div class="pf-irpf-inline">
                      <label class="sr-only" for="pf-irpf-year">Ano do extrato IRPF</label>
                      <select id="pf-irpf-year" class="pf-irpf-year-select tabular-nums"></select>
                      <button id="pf-irpf-btn" class="btn btn-secondary btn-sm" type="button">Extrato Anual IRPF (PDF)</button>
                    </div>
                    <button id="pf-consolidated-receipt-btn" class="btn btn-secondary btn-sm" type="button">Recibo mensal (convênio)</button>
                    <button id="pf-closing-btn" class="btn btn-secondary btn-sm" type="button">Fechamento mensal (Pix)</button>
                  </div>
                </div>
                <div id="pf-pkg-error" class="alert alert-error"></div>
                <div id="pf-pkg-list" class="list" style="margin-bottom:12px;"></div>
                <div id="pf-pkg-form" style="padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-muted);">
                  <div class="grid-4" style="margin-bottom:10px;">
                    <div class="field">
                      <label for="pf-pkg-name">Nome do pacote</label>
                      <input id="pf-pkg-name" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Ex.: Pacote 4 sessões" />
                    </div>
                    <div class="field">
                      <label for="pf-pkg-sessions">Qtd. de sessões</label>
                      <input id="pf-pkg-sessions" type="number" min="1" max="50" value="4" class="tabular-nums" />
                    </div>
                    <div class="field">
                      <label for="pf-pkg-price">Valor total (R$)</label>
                      <input id="pf-pkg-price" type="text" inputmode="numeric" spellcheck="false" class="tabular-nums" placeholder="Ex.: 600,00" />
                    </div>
                    <div class="field">
                      <label for="pf-pkg-valid-until">Validade (opcional)</label>
                      <div class="date-field-wrap">
                        <input id="pf-pkg-valid-until" type="text" inputmode="numeric" maxlength="10" spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
                        <button class="date-cal-btn" type="button" data-date-btn="pf-pkg-valid-until" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                      </div>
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
            </div>${isReceptionist ? '' : `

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
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                      <label for="rec-evo-template" style="margin:0;">Aplicar modelo</label>
                      <button id="rec-evo-last-struct-btn" class="btn btn-secondary btn-sm" type="button">Usar estrutura da última evolução</button>
                    </div>
                    <select id="rec-evo-template">
                      <option value="">Selecionar modelo (Livre, SOAP, TCC)...</option>
                    </select>
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="rec-evo-content">Registro da evolução *</label>
                    <textarea id="rec-evo-content" rows="5" maxlength="25000" lang="pt-BR" spellcheck="true" placeholder="Descreva os aspectos clínicos observados, intervenções realizadas e encaminhamentos..."></textarea>
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="rec-evo-next-focus">Retomar na próxima sessão (opcional)</label>
                    <textarea id="rec-evo-next-focus" class="privacy-blur" rows="2" maxlength="500" lang="pt-BR" spellcheck="true" placeholder="Ex.: Revisar combinados, tema pendente ou ponto de atenção..."></textarea>
                  </div>
                  <div class="modal-actions">
                    <button id="rec-evo-cancel-btn" class="btn btn-secondary btn-sm" type="button">Cancelar</button>
                    <button id="rec-evo-save-btn" class="btn btn-primary btn-sm" type="button">Salvar evolução</button>
                  </div>
                </div>

                <div id="rec-evo-list" class="list"></div>
              </div>
            </div>

            <div id="pf-pane-anamnesis" class="hidden">
              <div class="form-block" style="margin-bottom:0;">
                <div class="section-header" style="margin-bottom:12px;">
                  <div>
                    <h3 class="form-block-title" style="margin:0;">Anamnese estruturada</h3>
                    <p class="item-meta" style="margin:2px 0 0;">Fichas organizadas por modelo (Adulto, Infantil, Casal ou personalizados), armazenadas com sigilo.</p>
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                    <select id="anam-tpl-select" style="width:auto;min-width:190px;font-size:0.86rem;" aria-label="Modelo de anamnese">
                      <option value="">Carregando modelos...</option>
                    </select>
                    <button id="anam-tpl-new-btn" class="btn btn-secondary btn-sm" type="button">+ Modelo</button>
                    <button id="anam-new-btn" class="btn btn-primary btn-sm" type="button">+ Nova ficha</button>
                  </div>
                </div>
                <div id="anam-msg" class="alert"></div>
                <div id="anam-editor-box" class="anam-editor-box hidden">
                  <div class="section-header" style="margin-bottom:10px;">
                    <h4 id="anam-editor-title" style="margin:0;font-size:0.95rem;color:var(--primary);">Nova ficha de anamnese</h4>
                    <button id="anam-cancel-btn" class="btn btn-secondary btn-sm" type="button">Fechar</button>
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="anam-title">Título da ficha *</label>
                    <input id="anam-title" type="text" maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Anamnese Inicial — Adulto" />
                  </div>
                  <div id="anam-fields-host" class="anam-fields-host"></div>
                  <div class="modal-actions" style="margin-top:12px;">
                    <button id="anam-editor-cancel-btn" class="btn btn-secondary btn-sm" type="button">Cancelar</button>
                    <button id="anam-save-btn" class="btn btn-primary btn-sm" type="button">Salvar ficha</button>
                  </div>
                </div>
                <div id="anam-list" class="list"></div>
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
                      <option value="PARECER_PSICOLOGICO">Parecer psicológico</option>
                      <option value="RELATORIO">Relatório multiprofissional</option>
                      <option value="OUTRO">Outro documento</option>
                    </select>
                  </div>
                </div>
                <div class="grid-2" style="margin-bottom:10px;">
                  <div class="field">
                    <label for="pdoc-title">Título do documento *</label>
                    <input id="pdoc-title" type="text" maxlength="160" lang="pt-BR" spellcheck="true" placeholder="Ex.: Declaração de comparecimento" />
                  </div>
                  <div class="field">
                    <label for="pdoc-appointment">Sessão de referência (opcional)</label>
                    <select id="pdoc-appointment">
                      <option value="">Nenhuma sessão específica</option>
                    </select>
                  </div>
                </div>
                <div class="field" style="margin-bottom:12px;">
                  <label for="pdoc-content">Texto final do documento *</label>
                  <textarea id="pdoc-content" rows="9" maxlength="45000" lang="pt-BR" spellcheck="true" placeholder="Selecione um modelo acima para preencher automaticamente com os dados do paciente e do profissional..."></textarea>
                  <div class="doc-var-chips">
                    <span class="item-meta" style="font-size:0.76rem;align-self:center;">Inserir variável:</span>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{paciente_nome}}">Nome do paciente</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{paciente_cpf}}">CPF</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{paciente_idade}}">Idade</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{paciente_data_nascimento}}">Nascimento</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{sessao_data}}">Data da sessão</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{sessao_horario}}">Horário da sessão</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{profissional_nome}}">Profissional</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{profissional_crp}}">CRP</button>
                    <button class="doc-var-btn" type="button" data-pdoc-var="{{profissional_endereco}}">Endereço</button>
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
            </div>`}
          </div>
        </div>
      </section>

      <!-- TAB: HORÁRIOS -->
      <section id="tab-availability"${secCls('availability', 'panel-card')}>
        <div class="availability-page-head">
          <h1 class="availability-page-title">Horários e Bloqueios</h1>
          <aside id="occ-ai-brief" class="avail-occ-line" data-ai-scope="occupancy" data-loading="false" aria-label="Ocupação da grade">
            <span id="avail-occ-line-text" class="avail-occ-line-text tabular-nums" data-ai-headline>Carregando resumo semanal da grade...</span>
          </aside>
        </div>
        <div id="availability-subtabs" class="availability-subtabs vm-segmented" role="tablist" aria-label="Seções de horários e bloqueios">
          <button id="avail-tab-weekly" class="avail-subtab-btn active" type="button" role="tab" aria-selected="true" aria-controls="avail-pane-weekly" data-avail-pane="weekly">Grade semanal</button>
          <button id="avail-tab-overrides" class="avail-subtab-btn" type="button" role="tab" aria-selected="false" aria-controls="avail-pane-overrides" data-avail-pane="overrides">Bloqueios e aberturas</button>
          <button id="avail-tab-holidays" class="avail-subtab-btn" type="button" role="tab" aria-selected="false" aria-controls="avail-pane-holidays" data-avail-pane="holidays">Feriados</button>
        </div>

        <div id="avail-pane-weekly" class="avail-pane" role="tabpanel" aria-labelledby="avail-tab-weekly">
          <div class="avail-weekly-split">
            <div class="avail-weekly-main">
              <div class="section-header">
                <h2 class="section-title">Grade semanal de atendimento</h2>
                <div class="avail-weekly-actions">
                  <span id="rules-dirty-badge" class="badge badge-warn hidden">Alterações não salvas</span>
                  <button id="copy-monday-weekdays-btn" class="btn btn-secondary btn-sm" type="button">Copiar segunda para seg–sex</button>
                  <button id="save-availability-btn" class="btn btn-primary" type="button">Salvar grade semanal</button>
                </div>
              </div>
              <div id="weekly-editor"></div>
            </div>
            <aside id="avail-side-summary" class="avail-side-summary" aria-label="Resumo da grade e próximos bloqueios">
              <div class="avail-side-card">
                <h3 class="avail-side-title">Resumo da semana</h3>
                <div id="avail-side-hours-body" class="avail-side-hours-body tabular-nums"></div>
              </div>
              <div class="avail-side-card">
                <div class="avail-side-card-head">
                  <h3 class="avail-side-title">Próximos bloqueios</h3>
                  <button id="avail-side-go-overrides" class="btn btn-ghost btn-sm" type="button">Gerenciar</button>
                </div>
                <div id="avail-side-overrides-list" class="avail-side-list"></div>
              </div>
              <div class="avail-side-card">
                <div class="avail-side-card-head">
                  <h3 class="avail-side-title">Próximos feriados</h3>
                  <button id="avail-side-go-holidays" class="btn btn-ghost btn-sm" type="button">Ver todos</button>
                </div>
                <div id="avail-side-holidays-list" class="avail-side-list"></div>
              </div>
            </aside>
          </div>
        </div>

        <div id="avail-pane-overrides" class="avail-pane hidden" role="tabpanel" aria-labelledby="avail-tab-overrides">
          <div class="availability-desktop-grid availability-overrides-grid">
            <div class="availability-side-card">
              <div class="section-header" style="margin-bottom:6px;">
                <h2 class="section-title">Novo bloqueio ou abertura</h2>
              </div>
              <p class="item-meta" style="margin:0 0 14px;">Salvos automaticamente ao adicionar ou remover. Deixe início e fim vazios para bloquear o dia inteiro.</p>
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
                <div class="field">
                  <label for="ov-reason">Motivo (opcional)</label>
                  <input id="ov-reason" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Digite ou use um atalho..." autocomplete="off" />
                </div>
                <div class="field availability-add-wrap">
                  <button id="add-override-btn" class="btn btn-primary" type="button">Adicionar</button>
                </div>
              </div>
              <div class="tag-chips-row" style="margin:0;">
                <span class="item-meta" style="font-size:0.76rem;align-self:center;">Atalhos:</span>
                <button class="tag-suggest-btn" type="button" data-ov-reason="Feriado">Feriado</button>
                <button class="tag-suggest-btn" type="button" data-ov-reason="Recesso">Recesso</button>
                <button class="tag-suggest-btn" type="button" data-ov-reason="Congresso / Evento">Congresso / Evento</button>
                <button class="tag-suggest-btn" type="button" data-ov-reason="Viagem">Viagem</button>
                <button class="tag-suggest-btn" type="button" data-ov-reason="Compromisso pessoal">Compromisso pessoal</button>
                <button class="tag-suggest-btn" type="button" data-ov-reason="Abertura extra de horário">Abertura extra de horário</button>
              </div>
            </div>

            <div class="availability-side-card">
              <div class="section-header" style="margin-bottom:10px;">
                <h2 class="section-title">Bloqueios e aberturas cadastrados</h2>
              </div>
              <div id="overrides-list" class="list"></div>
            </div>
          </div>
        </div>

        <div id="avail-pane-holidays" class="avail-pane hidden" role="tabpanel" aria-labelledby="avail-tab-holidays">
          <div id="holidays-section">
            <div class="section-header holidays-section-header" style="margin-bottom:8px;">
              <div>
                <h2 class="section-title">Feriados</h2>
                <p class="item-meta" style="margin:2px 0 0;">
                  Bloqueados por padrão para novos agendamentos. Libere apenas quando desejar atender.
                  <span id="holidays-active-location" class="holidays-active-location hidden"></span>
                </p>
              </div>
              <div class="holidays-header-actions">
                <button id="holidays-import-open-btn" class="btn btn-secondary btn-sm" type="button">Importar localidades</button>
                <button id="holidays-custom-open-btn" class="btn btn-primary btn-sm" type="button">+ Novo feriado</button>
              </div>
            </div>
            <div id="holidays-locations-bar" class="holidays-locations-bar hidden" aria-label="Localidades importadas"></div>
            <div class="holidays-toolbar holidays-subbar">
              <div class="holidays-subbar-left">
                <label class="holidays-past-toggle" for="holidays-show-past">
                  <input id="holidays-show-past" type="checkbox" />
                  <span>Mostrar passados</span>
                </label>
                <span id="holidays-summary" class="holidays-summary-plain hidden"></span>
                <div id="holidays-scope-filter" class="holidays-scope-filter vm-segmented hidden" role="group" aria-label="Filtrar feriados por origem"></div>
              </div>
              <div class="holidays-subbar-right">
                <select id="holidays-year-select" class="holidays-year-select" aria-label="Ano dos feriados"></select>
                <button id="holidays-refresh-btn" class="btn btn-secondary btn-sm" type="button">
                  <svg class="vm-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                  <span>Atualizar</span>
                </button>
              </div>
            </div>
            <div id="holidays-hidden-bar" class="holidays-hidden-bar hidden"></div>
            <div id="holidays-list" class="holidays-rows"></div>
          </div>
        </div>
      </section>${sharedRoomSectionMarkup}${clinicSectionMarkup}

      <!-- TAB: CONFIGURAÇÕES -->
      <section id="tab-settings"${secCls('settings', 'panel-card')}>
        <div class="section-header panel-page-head" style="margin-bottom:18px;">
          <div>
            <h1 class="section-title">Configurações</h1>
            <p class="item-meta panel-page-sub">Gerencie seu perfil público, atendimento, integrações e segurança da conta.</p>
          </div>
        </div>

        <div class="settings-grid">
          <div id="cfg-mobile-picker-wrap" class="cfg-mobile-picker-wrap">
            <button id="cfg-mobile-picker-btn" class="cfg-mobile-picker-btn" type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="cfg-mobile-picker-sheet">
              <span class="cfg-mobile-picker-text">
                <span id="cfg-mobile-picker-group" class="cfg-mobile-picker-group">Consultório</span>
                <span class="cfg-mobile-picker-sep" aria-hidden="true">&middot;</span>
                <strong id="cfg-mobile-picker-label" class="cfg-mobile-picker-label">Perfil e endereço</strong>
              </span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <div id="cfg-mobile-picker-backdrop" class="modal-backdrop cfg-mobile-picker-backdrop hidden" aria-hidden="true">
              <div id="cfg-mobile-picker-sheet" class="modal-card cfg-mobile-picker-sheet" role="dialog" aria-modal="true" aria-label="Selecionar seção de configurações">
                <div class="section-header cfg-mobile-picker-head">
                  <h3 class="section-title" style="font-size:1rem;">Configurações</h3>
                  <button id="cfg-mobile-picker-close" class="btn btn-secondary btn-sm modal-close-btn" type="button" aria-label="Fechar seletor de configurações">&times;</button>
                </div>
                <div id="cfg-mobile-picker-list" class="cfg-mobile-picker-list"></div>
              </div>
            </div>
          </div>

          <aside class="settings-nav" aria-label="Categorias de configurações">
            <div class="settings-nav-group">Consultório</div>
            <button id="cfg-nav-profile" class="settings-nav-btn active" data-cfg-pane="profile" type="button">Perfil e endereço</button>
            <button id="cfg-nav-link" class="settings-nav-btn" data-cfg-pane="link" type="button">Link público</button>${clinicSettingsNavMarkup}${clinicalSettingsNavMarkup}
            <div class="settings-nav-group">Segurança e conta</div>
            <button id="cfg-nav-plan" class="settings-nav-btn" data-cfg-pane="plan" type="button">Meu plano</button>
            <button id="cfg-nav-sessions" class="settings-nav-btn" data-cfg-pane="sessions" type="button">Sessões ativas</button>
          </aside>

          <form id="settings-form" novalidate>
            <div id="cfg-pane-profile" class="form-block cfg-has-preview" style="margin-bottom:0;">
              <div class="cfg-split-main">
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
                  <div class="cfg-avatar-pills vm-segmented" role="group" aria-label="Origem da foto do perfil">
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
                <div class="field">
                  <label for="cfg-tax-document">CPF ou CNPJ para recibos (opcional)</label>
                  <input id="cfg-tax-document" class="tabular-nums" type="text" inputmode="numeric" maxlength="18" spellcheck="false" placeholder="000.000.000-00 ou 00.000.000/0000-00" />
                  <div class="field-hint">Exibido nos recibos em PDF para pacientes e reembolso de convênios.</div>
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

            <div id="cfg-pane-link" class="form-block cfg-has-preview hidden" style="margin-bottom:0;">
              <div class="cfg-split-main">
              <h3 class="form-block-title">Link público</h3>
              <p class="item-meta" style="margin:0 0 12px;">Compartilhe este endereço para que pacientes solicitem ou agendem horários diretamente pela internet.</p>
              <div class="field">
                <label for="cfg-slug">Identificador do endereço público</label>
                <input id="cfg-slug" type="text" required minlength="3" maxlength="60" spellcheck="false" placeholder="ex.: seu-nome" autocomplete="off" />
                <div id="cfg-slug-error" class="field-error hidden" role="alert"></div>
              </div>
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

            <div id="cfg-pane-anamnesis" class="form-block cfg-is-last-block hidden">
              <div class="section-header cfg-pane-head-tight">
                <div>
                  <h3 class="form-block-title cfg-pane-title-reset">Modelos de anamnese</h3>
                  <p class="item-meta cfg-pane-sub-reset">Gerencie seus roteiros personalizados de anamnese. Os modelos padrão do sistema ficam disponíveis para consulta e duplicação.</p>
                </div>
                <button id="cfg-anam-tpl-new-btn" class="btn btn-primary btn-sm" type="button">+ Novo modelo</button>
              </div>
              <div id="cfg-anam-tpl-list" class="list"></div>
            </div>

            <div id="cfg-pane-letterhead" class="form-block cfg-is-wide-pane hidden" style="margin-bottom:0;">
              <div class="section-header" style="margin-bottom:14px;">
                <div>
                  <h3 class="form-block-title" style="margin:0;">Papel timbrado</h3>
                  <p class="item-meta" style="margin:2px 0 0;">Personalize o cabeçalho, logo, assinatura e rodapé aplicados em documentos CFP, evoluções impressas e recibos.</p>
                </div>
              </div>

              <div id="lh-error" class="alert alert-error"></div>
              <div id="lh-ok" class="alert alert-ok"></div>
              ${clinicLetterheadInheritMarkup}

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
                        <img id="lh-logo-preview-img" class="hidden" src="" width="140" height="56" decoding="async" alt="Prévia da logo do consultório" />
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
                        <img id="lh-sig-preview-img" class="hidden" src="" width="160" height="56" decoding="async" alt="Prévia da assinatura digitalizada" />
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

            <div id="cfg-pane-plan" class="form-block hidden" style="margin-bottom:0;">
              <div class="section-header" style="margin-bottom:12px;">
                <div>
                  <h3 class="form-block-title" style="margin:0;">Meu plano</h3>
                  <p class="item-meta" style="margin:2px 0 0;">Resumo da licença atual, período de uso e ativação por código de convite.</p>
                </div>
                <span id="cfg-plan-status-badge" class="badge${ssrAccess?.isTrialExpired || ssrAccess?.isReadOnlyGraceExpired ? ' badge-danger' : ssrAccess?.isTrialing || ssrAccess?.showPastDueBanner ? ' badge-warn' : ''}">${escapeHtml(ssrSubStatusLabel)}</span>
              </div>

              <div class="cfg-plan-summary">
                <div class="cfg-plan-headline">
                  <div>
                    <div class="cfg-plan-kicker">Plano atual</div>
                    <div id="cfg-plan-name" class="cfg-plan-name">${escapeHtml(ssrPlanLabel)}</div>
                  </div>
                  <a class="btn btn-secondary btn-sm" href="/planos" target="_blank" rel="noopener noreferrer">Comparar planos</a>
                </div>
                <div id="cfg-plan-trial-box" class="cfg-plan-trial-box is-${ssrTrialTone}${ssrShowTrialWidget ? '' : ' hidden'}">
                  <div class="cfg-plan-trial-row">
                    <span id="cfg-plan-trial-label">${escapeHtml(ssrTrialLabel)}</span>
                    <span id="cfg-plan-trial-end" class="tabular-nums">${ssrTrialEndsShort ? `até ${escapeHtml(ssrTrialEndsShort)}` : ''}</span>
                  </div>
                  <div class="sb-trial-track" aria-hidden="true">
                    <div id="cfg-plan-trial-fill" class="sb-trial-fill" style="width:${ssrTrialPct}%;"></div>
                  </div>
                </div>
                <div class="cfg-plan-limits">
                  <div class="cfg-plan-limit-item">
                    <span class="cfg-plan-limit-label">Profissionais</span>
                    <strong id="cfg-plan-limit-members" class="tabular-nums">${ssrEnt ? ssrEnt.maxMembers : 1}</strong>
                  </div>
                  <div class="cfg-plan-limit-item">
                    <span class="cfg-plan-limit-label">Salas físicas</span>
                    <strong id="cfg-plan-limit-rooms" class="tabular-nums">${ssrEnt ? ssrEnt.maxRooms : 0}</strong>
                  </div>
                  <div class="cfg-plan-limit-item">
                    <span class="cfg-plan-limit-label">Recepção</span>
                    <strong id="cfg-plan-limit-receptionists" class="tabular-nums">${ssrEnt ? ssrEnt.maxReceptionists : 0}</strong>
                  </div>
                </div>
              </div>

              <div class="cfg-plan-redeem">
                <h4 class="cfg-plan-redeem-title">Inserir código de convite</h4>
                <p class="item-meta" style="margin:0 0 10px;">Se você recebeu um código de acesso antecipado ou de mudança de plano, ative abaixo.</p>
                <div class="cfg-plan-redeem-row">
                  <input id="cfg-plan-code-input" type="text" maxlength="40" autocomplete="off" spellcheck="false" placeholder="VPSI-XXXX-XXXX-XXXX-XXXX" />
                  <button id="cfg-plan-code-btn" class="btn btn-primary btn-sm" type="button">Ativar código</button>
                </div>
                <div id="cfg-plan-code-msg" class="alert" style="margin-top:10px;"></div>
              </div>
            </div>${clinicSettingsPaneMarkup}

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
      </a>${clinicCanManageFinance ? `\n      <a class="${mbnCls('finance')}" data-tab="finance" href="/painel/financeiro">\n        <span class="mbn-icon-wrap">\n          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>\n        </span>\n        <span>Financeiro</span>\n      </a>` : ''}
      <button id="mbn-more-btn" class="${mbnMoreCls}" type="button" aria-label="Mais opções">
        <span class="mbn-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
          <span id="mbn-more-badge" class="mbn-dot${pendingRequestsCount > 0 ? '' : ' hidden'}" aria-hidden="true"></span>
        </span>
        <span>Mais</span>
      </button>
    </nav>
  </div>

  <!-- MODAL: DETALHE DA CONSULTA (v52 redesign por abas) -->
  <div id="appt-detail-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="ad-modal-title">
    <div class="modal-card ad-modal-card">
      <div class="ad-modal-topbar">
        <div class="ad-modal-head-main">
          <h2 id="ad-modal-title" class="sr-only">Detalhes da consulta</h2>
          <div id="ad-summary" class="ad-summary-compact"></div>
        </div>
        <div class="ad-modal-head-actions">
          <a id="ad-head-meet-btn" class="btn btn-primary btn-sm hidden" href="#" target="_blank" rel="noopener noreferrer">Abrir Meet</a>
          <button id="ad-close" class="btn btn-secondary btn-sm modal-close-btn" type="button" aria-label="Fechar detalhes da consulta">&times;</button>
        </div>
      </div>

      <div id="ad-error" class="alert alert-error"></div>
      <div id="ad-gcal-conflict" class="ad-gcal-conflict-slot hidden"></div>

      <div id="ad-tabs" class="ad-tabs vm-segmented" role="tablist" aria-label="Seções da consulta">
        <button id="ad-tab-session" class="ad-tab-btn active" type="button" role="tab" aria-selected="true" aria-controls="ad-pane-session" data-ad-tab="session">Sessão</button>
        <button id="ad-tab-finance" class="ad-tab-btn" type="button" role="tab" aria-selected="false" aria-controls="ad-pane-finance" data-ad-tab="finance">Financeiro</button>
        <button id="ad-tab-clinical" class="ad-tab-btn" type="button" role="tab" aria-selected="false" aria-controls="ad-pane-clinical" data-ad-tab="clinical">Clínico</button>
      </div>

      <div id="ad-body" class="ad-tab-body">
        <div id="ad-pane-session" class="ad-pane" role="tabpanel" aria-labelledby="ad-tab-session">
          <div id="ad-session-notes" class="ad-info-line hidden"></div>
          <div id="ad-session-contact" class="ad-info-line hidden"></div>
          <div id="ad-reminder-row" class="ad-reminder-strip hidden"></div>
          <div id="ad-finance-strip" class="ad-finance-strip hidden"></div>
          <div id="ad-session-footer" class="ad-session-footer"></div>
        </div>

        <div id="ad-pane-finance" class="ad-pane hidden" role="tabpanel" aria-labelledby="ad-tab-finance">
          <div id="ad-fin-content" class="ad-fin-content"></div>
        </div>

        <div id="ad-pane-clinical" class="ad-pane hidden" role="tabpanel" aria-labelledby="ad-tab-clinical">
          <div id="ad-presession" class="presession-box hidden"></div>
          <div id="ad-clinical-shortcuts" class="ad-actions-row ad-clinical-shortcuts"></div>
          <div class="ad-section ad-transcript-block">
            <button id="ad-transcript-toggle" class="ad-transcript-toggle" type="button" aria-expanded="false">
              <span>Transcrição / Conteúdo da sessão</span>
              <span class="ad-transcript-toggle-meta">
                <span id="ad-transcript-badge" class="badge">Vazia</span>
                <svg class="ad-transcript-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
              </span>
            </button>
            <div id="ad-transcript-panel" class="ad-transcript-panel">
              <div class="ad-transcript-inner">
                <div class="ad-transcript-tools">
                  <span class="item-meta">Conteúdo salvo de forma criptografada nesta consulta.</span>
                  <button id="ad-transcript-upload-btn" class="btn btn-secondary btn-sm" type="button">Carregar .txt / .vtt</button>
                  <input id="ad-transcript-file" class="hidden" type="file" accept=".txt,.vtt,text/plain,text/vtt" />
                </div>
                <label for="ad-transcript-input" class="ad-transcript-label">Transcrição ou notas da sessão</label>
                <textarea id="ad-transcript-input" class="ad-transcript-textarea privacy-blur" rows="5" maxlength="120000" lang="pt-BR" spellcheck="true" placeholder="Cole aqui a transcrição ou notas brutas desta sessão..."></textarea>
                <div id="ad-transcript-msg" class="alert"></div>
                <div class="ad-actions-row">
                  <button id="ad-transcript-save-btn" class="btn btn-primary btn-sm" type="button">Salvar transcrição</button>
                  <button id="ad-transcript-to-evo-btn" class="btn btn-secondary btn-sm" type="button">Enviar para evolução clínica</button>
                </div>
              </div>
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

  <!-- MODAL: REVISAR E APROVAR PEDIDO DE AGENDAMENTO -->
  <div id="approve-request-modal" class="modal-backdrop confirm-layer hidden" role="dialog" aria-modal="true" aria-labelledby="arm-title">
    <div class="modal-card compact arm-modal-card">
      <div class="section-header arm-modal-head">
        <h2 id="arm-title" class="section-title">Revisar e aprovar pedido</h2>
        <button id="arm-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <div id="arm-error" class="alert alert-error"></div>
      <div id="arm-summary" class="confirm-summary-box"></div>

      <div id="arm-match-banner" class="arm-match-banner hidden" role="status">
        <span id="arm-match-banner-text">Encontramos possível paciente já cadastrado com o mesmo telefone ou e-mail.</span>
        <button id="arm-switch-link-btn" class="btn btn-secondary btn-sm" type="button">Ver correspondência</button>
      </div>

      <div id="arm-mode-bar" class="vm-segmented arm-mode-bar" role="group" aria-label="Como vincular o paciente">
        <button id="arm-mode-create" class="arm-mode-btn active" type="button" aria-pressed="true">Criar novo paciente</button>
        <button id="arm-mode-link" class="arm-mode-btn" type="button" aria-pressed="false">Vincular a paciente existente</button>
      </div>

      <div id="arm-pane-create" class="arm-pane">
        <div class="arm-fields-grid">
          <div class="field arm-field-full">
            <label for="arm-name">Nome completo *</label>
            <input id="arm-name" type="text" maxlength="120" lang="pt-BR" spellcheck="true" placeholder="Nome completo do paciente" />
          </div>
          <div class="field">
            <label for="arm-phone">WhatsApp *</label>
            <input id="arm-phone" type="tel" inputmode="numeric" spellcheck="false" placeholder="(11) 99999-8888" />
          </div>
          <div class="field">
            <label for="arm-email">E-mail (opcional)</label>
            <input id="arm-email" type="email" spellcheck="false" placeholder="paciente@exemplo.com" />
          </div>
          <div class="field arm-field-full">
            <label for="arm-notes">Observações iniciais (opcional)</label>
            <textarea id="arm-notes" rows="2" maxlength="2000" lang="pt-BR" spellcheck="true" placeholder="Notas administrativas ou do pedido..."></textarea>
          </div>
        </div>
        <label class="check-row arm-check-row" for="arm-send-reminders">
          <input id="arm-send-reminders" type="checkbox" checked />
          <span>Ativar lembretes automáticos para este paciente</span>
        </label>
      </div>

      <div id="arm-pane-link" class="arm-pane hidden">
        <div id="arm-matches-wrap" class="arm-matches-wrap hidden">
          <div class="arm-matches-label">Correspondências sugeridas</div>
          <div id="arm-matches-list" class="arm-match-list"></div>
        </div>
        <div class="field">
          <label for="arm-existing-patient">Selecionar paciente já cadastrado</label>
          <select id="arm-existing-patient">
            <option value="">Selecione um paciente...</option>
          </select>
        </div>
        <label class="check-row arm-check-row" for="arm-update-contact">
          <input id="arm-update-contact" type="checkbox" />
          <span>Atualizar telefone e e-mail do paciente com os dados enviados no pedido</span>
        </label>
      </div>

      <div class="field arm-price-field">
        <label for="arm-price">Valor da sessão (R$)</label>
        <input id="arm-price" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="0,00" autocomplete="off" />
        <div id="arm-price-hint" class="price-hint"></div>
      </div>

      <div class="modal-actions arm-modal-actions">
        <button id="arm-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
        <button id="arm-confirm-btn" class="btn btn-primary" type="button">Confirmar e aprovar</button>
      </div>
    </div>
  </div>

  <!-- MODAL: COBRANÇA VIA PIX -->
  <div id="pix-charge-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="px-modal-title" class="section-title">Cobrança via Pix</h2>
        <button id="px-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="px-error" class="alert alert-error"></div>
      <div id="px-success" class="alert alert-ok"></div>
      <div id="px-summary" class="confirm-summary-box"></div>
      <div id="px-recipient-line" class="px-recipient-line hidden privacy-blur"></div>
      <ul id="px-dates-list" class="px-dates-list hidden"></ul>
      <div class="pix-qr-box">
        <img id="px-qr-img" class="pix-qr-img" width="220" height="220" decoding="async" alt="QR Code Pix" />
        <label for="px-brcode" class="px-brcode-label">Código Pix Copia e Cola</label>
        <textarea id="px-brcode" class="pix-code-box" rows="3" spellcheck="false" readonly></textarea>
      </div>
      <div class="px-modal-actions">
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
        <h2 id="pay-modal-title" class="section-title">Registrar pagamento</h2>
        <button id="pay-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="pay-error" class="alert alert-error"></div>
      <div id="pay-summary" class="confirm-summary-box"></div>
      <div id="pay-recipient-line" class="pay-recipient-line hidden privacy-blur"></div>
      <div class="field" style="margin-bottom:12px;">
        <label for="pay-method">Forma de pagamento</label>
        <select id="pay-method">
          <option value="PIX">Pix</option>
          <option value="CARD">Cartão</option>
          <option value="CASH">Dinheiro</option>
          <option value="TRANSFER">Transferência</option>
        </select>
      </div>
      <label id="pay-issue-consolidated-wrap" class="check-row pay-check-row hidden" for="pay-issue-consolidated">
        <input id="pay-issue-consolidated" type="checkbox" checked />
        <span>Emitir recibo mensal consolidado numerado</span>
      </label>
      <label class="check-row pay-check-row" for="pay-send-receipt">
        <input id="pay-send-receipt" type="checkbox" />
        <span id="pay-send-receipt-label">Enviar recibo em PDF por e-mail ao quitar</span>
      </label>
      <div class="field pay-cid-field">
        <label for="pay-cid-code">CID no recibo (opcional)</label>
        <input id="pay-cid-code" type="text" maxlength="16" spellcheck="false" placeholder="Ex.: F41.1" autocomplete="off" />
        <div class="field-hint">Opcional. Informe o CID apenas mediante solicitação expressa do paciente (sigilo profissional, Código de Ética do CFP).</div>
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

  <!-- MODAL: DEFINIR / EDITAR VALOR DA SESSÃO -->
  <div id="quick-price-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="qp-title">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="qp-title" class="section-title">Definir valor da sessão</h2>
        <button id="qp-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <div id="qp-error" class="alert alert-error"></div>
      <div id="qp-summary" class="confirm-summary-box"></div>
      <form id="qp-form" class="list" novalidate>
        <div class="field">
          <label for="qp-price">Valor da sessão (R$) *</label>
          <input id="qp-price" class="privacy-blur tabular-nums" type="text" inputmode="numeric" spellcheck="false" placeholder="Ex.: 180,00" autocomplete="off" required />
        </div>
        <div class="modal-actions">
          <button id="qp-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
          <button id="qp-save-btn" class="btn btn-primary" type="submit">Salvar valor</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: RECIBO UNIFICADO (SESSÃO / MENSAL / PACOTE) -->
  <div id="receipt-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="rc-modal-title">
    <div class="modal-card">
      <div class="section-header no-print rc-modal-head">
        <div>
          <h2 id="rc-modal-title" class="section-title">Recibo de atendimento</h2>
          <div id="rc-modal-recipient" class="item-meta privacy-blur rc-modal-recipient hidden"></div>
        </div>
        <button id="rc-close" class="btn btn-secondary btn-sm modal-close-btn" type="button" aria-label="Fechar recibo">&times;</button>
      </div>
      <div id="rc-feedback" class="alert no-print"></div>
      <div id="rc-cpf-guard" class="rc-cpf-guard no-print hidden" role="region" aria-label="CPF faltante para emissão do recibo">
        <div class="rc-cpf-guard-head">
          <strong id="rc-cpf-guard-title">CPF pendente para emissão fiscal</strong>
          <p id="rc-cpf-guard-desc" class="item-meta"></p>
        </div>
        <div class="rc-cpf-guard-controls">
          <input id="rc-cpf-inline-input" class="tabular-nums" type="text" inputmode="numeric" maxlength="14" spellcheck="false" placeholder="000.000.000-00" aria-label="Informar CPF" />
          <button id="rc-cpf-inline-save-btn" class="btn btn-primary btn-sm" type="button">Salvar CPF</button>
          <button id="rc-cpf-intake-btn" class="btn btn-secondary btn-sm" type="button">Enviar link de cadastro</button>
        </div>
        <div id="rc-cpf-guard-error" class="rc-cpf-guard-error hidden"></div>
      </div>
      <div id="rc-cid-bar" class="rc-cid-bar no-print">
        <label for="rc-cid-input" class="rc-cid-label">CID no recibo (opcional)</label>
        <div class="rc-cid-controls">
          <input id="rc-cid-input" type="text" maxlength="16" spellcheck="false" placeholder="Ex.: F41.1" autocomplete="off" />
          <button id="rc-cid-apply-btn" class="btn btn-secondary btn-sm" type="button">Aplicar CID</button>
        </div>
        <div class="field-hint">Opcional. Informe o CID apenas mediante solicitação expressa do paciente (sigilo profissional, Código de Ética do CFP).</div>
      </div>
      <table class="lh-print-shell">
        <thead><tr><td><div class="lh-print-spacer-top" aria-hidden="true"></div></td></tr></thead>
        <tbody><tr><td class="lh-print-body-cell">
          <div id="receipt-printable" class="receipt-sheet">
            <div id="rc-lh-header" class="lh-receipt-head-slot"></div>
            <div id="rc-default-header" class="receipt-header">
              <img class="receipt-brand-logo" src="/vernapsilogo2.png?v=2" width="92" height="52" decoding="async" alt="VernaPsi" />
              <h3 id="rc-sheet-heading" class="rc-sheet-heading">Recibo de Sessão de Psicologia</h3>
              <div id="rc-prof-name" class="rc-prof-name"></div>
              <div id="rc-prof-crp" class="item-meta"></div>
              <div id="rc-prof-tax-doc" class="item-meta tabular-nums hidden"></div>
              <div id="rc-prof-address" class="item-meta hidden"></div>
            </div>
            <div id="rc-title-bar" class="lh-doc-title-bar hidden">
              <h3 id="rc-title-bar-text">Recibo de Sessão de Psicologia</h3>
            </div>
            <div id="rc-number-row" class="receipt-row hidden"><span>Número do recibo</span><strong id="rc-number" class="tabular-nums"></strong></div>
            <div class="receipt-row"><span id="rc-patient-label">Paciente</span><strong id="rc-patient-name" class="privacy-blur"></strong></div>
            <div class="receipt-row"><span id="rc-patient-cpf-label">CPF do paciente</span><strong id="rc-patient-cpf" class="privacy-blur tabular-nums"></strong></div>
            <div id="rc-payer-row" class="receipt-row hidden"><span>Pagador (Responsável financeiro)</span><strong id="rc-payer-name" class="privacy-blur"></strong></div>
            <div id="rc-payer-cpf-row" class="receipt-row hidden"><span>CPF do pagador</span><strong id="rc-payer-cpf" class="privacy-blur tabular-nums"></strong></div>
            <div id="rc-session-date-row" class="receipt-row"><span id="rc-session-date-label">Data da sessão</span><strong id="rc-session-date" class="tabular-nums"></strong></div>
            <div id="rc-cid-row" class="receipt-row hidden"><span>CID informado (a pedido)</span><strong id="rc-cid-val"></strong></div>
            <div class="receipt-row"><span>Valor pago</span><strong id="rc-amount" class="rc-amount-val privacy-blur tabular-nums"></strong></div>
            <div class="receipt-row"><span>Forma de pagamento</span><strong id="rc-method"></strong></div>
            <div class="receipt-row rc-row-last"><span>Data do pagamento</span><strong id="rc-paid-at" class="tabular-nums"></strong></div>
            <div id="rc-covered-box" class="rc-covered-box hidden">
              <div id="rc-covered-title" class="rc-covered-title"></div>
              <ul id="rc-covered-list" class="rc-covered-list tabular-nums"></ul>
            </div>
            <div id="rc-lh-signature" class="lh-receipt-sig-slot"></div>
            <div id="rc-fiscal-notice" class="rc-fiscal-notice">Comprovante de quitação e discriminação de sessões. Para dedução no IRPF (Pessoa Física), não substitui o recibo oficial emitido no aplicativo Receita Saúde; para Pessoa Jurídica, não substitui a NFS-e.</div>
            <div id="rc-lh-footer" class="receipt-footer-brand">Emitido via VernaPsi</div>
          </div>
        </td></tr></tbody>
        <tfoot><tr><td><div class="lh-print-spacer-bottom" aria-hidden="true"></div></td></tr></tfoot>
      </table>
      <div class="no-print modal-actions rc-modal-actions">
        <button id="rc-download-pdf-btn" class="btn btn-secondary" type="button">Baixar PDF</button>
        <button id="rc-send-email-btn" class="btn btn-secondary" type="button">Enviar por e-mail</button>
        <button id="rc-print-btn" class="btn btn-primary" type="button">Imprimir</button>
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
            <option value="PARECER_PSICOLOGICO">Parecer psicológico</option>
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
          <button class="doc-var-btn" type="button" data-insert-var="{{paciente_data_nascimento}}">Nascimento</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{sessao_data}}">Data da sessão</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{sessao_horario}}">Horário da sessão</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{profissional_nome}}">Profissional</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{profissional_crp}}">CRP</button>
          <button class="doc-var-btn" type="button" data-insert-var="{{profissional_endereco}}">Endereço</button>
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
                  <img id="dv-sign-img" class="lh-sig-img" src="" width="160" height="56" decoding="async" alt="Assinatura profissional" />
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

  <!-- MODAL: REGISTRAR FALTA (COBRADA VS ISENTA) -->
  <div id="absence-mode-modal" class="modal-backdrop confirm-layer hidden" role="dialog" aria-modal="true" aria-labelledby="abs-modal-title">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="abs-modal-title" class="section-title">Registrar falta</h2>
        <button id="abs-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <div id="abs-error" class="alert alert-error"></div>
      <div id="abs-summary" class="confirm-summary-box"></div>
      <p class="item-meta" style="margin:0 0 14px;">Escolha como esta ausência deve refletir no Financeiro:</p>
      <div class="abs-choice-stack">
        <button id="abs-billed-btn" class="abs-choice-btn" type="button">
          <strong>Falta cobrável</strong>
          <span>Mantém o valor ativo no Financeiro e no saldo pendente até o pagamento.</span>
        </button>
        <button id="abs-excused-btn" class="abs-choice-btn abs-choice-excused" type="button">
          <strong>Falta justificada</strong>
          <span>Isenta de cobrança e excluída do saldo pendente no briefing e no Financeiro.</span>
        </button>
      </div>
      <div class="modal-actions" style="margin-top:12px;">
        <button id="abs-cancel-btn" class="btn btn-secondary btn-sm" type="button">Cancelar</button>
      </div>
    </div>
  </div>

  <!-- MODAL: RECIBO MENSAL CONSOLIDADO (CONVÊNIO / REEMBOLSO) -->
  <div id="consolidated-receipt-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="cr-modal-title">
    <div class="modal-card modal-card-a4">
      <div class="section-header no-print" style="margin-bottom:10px;">
        <div>
          <h2 id="cr-modal-title" class="section-title">Recibo mensal consolidado (convênio)</h2>
          <p class="item-meta" style="margin:2px 0 0;font-size:0.78rem;">Emitido no seu Papel Timbrado A4 com datas individuais e total do mês.</p>
        </div>
        <button id="cr-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <div id="cr-error" class="alert alert-error no-print"></div>
      <div class="cr-controls no-print">
        <div class="grid-2">
          <div class="field">
            <label for="cr-patient">Paciente *</label>
            <select id="cr-patient">
              <option value="">Selecione...</option>
            </select>
          </div>
          <div class="field">
            <label for="cr-month-select">Competência *</label>
            <div class="mc-period-grid">
              <select id="cr-month-select" aria-label="Mês de competência">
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
              <select id="cr-year-select" aria-label="Ano de competência"></select>
            </div>
          </div>
        </div>
        <div class="cr-options-row">
          <label class="check-row" for="cr-only-paid">
            <input id="cr-only-paid" type="checkbox" checked />
            <span>Apenas sessões pagas</span>
          </label>
          <label class="check-row" for="cr-include-cid">
            <input id="cr-include-cid" type="checkbox" />
            <span>Incluir código CID (quando solicitado para reembolso)</span>
          </label>
        </div>
        <div id="cr-cid-wrap" class="field hidden" style="max-width:340px;margin-top:8px;">
          <label for="cr-cid-code">Código CID-10 ou CID-11 (opcional)</label>
          <input id="cr-cid-code" type="text" maxlength="16" spellcheck="false" placeholder="Ex.: F41.1" />
          <div class="field-hint">Opcional. Informe o CID apenas mediante solicitação expressa do paciente (sigilo profissional, Código de Ética do CFP).</div>
        </div>
        <div class="cr-generate-row">
          <button id="cr-generate-btn" class="btn btn-primary btn-sm" type="button">Gerar recibo A4</button>
          <span class="item-meta" style="font-size:0.76rem;">O código CID não fica salvo no cadastro; entra apenas nesta emissão.</span>
        </div>
      </div>

      <div id="cr-preview-wrap" class="lh-a4-modal-stage hidden" style="margin-top:14px;">
        <table class="lh-print-shell">
          <thead><tr><td><div class="lh-print-spacer-top" aria-hidden="true"></div></td></tr></thead>
          <tbody><tr><td class="lh-print-body-cell">
            <div id="cr-sheet-host"></div>
          </td></tr></tbody>
          <tfoot><tr><td><div class="lh-print-spacer-bottom" aria-hidden="true"></div></td></tr></tfoot>
        </table>
      </div>

      <div class="no-print modal-actions" style="margin-top:14px;">
        <button id="cr-cancel-btn" class="btn btn-secondary" type="button">Fechar</button>
        <button id="cr-print-btn" class="btn btn-primary" type="button" disabled>Imprimir / Salvar PDF</button>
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
        <div class="grid-2">
          <div class="field">
            <label for="rs-modality">Modalidade</label>
            <select id="rs-modality">
              <option value="ONLINE">Online</option>
              <option value="IN_PERSON">Presencial</option>
            </select>
          </div>
          <div class="field">
            <label for="rs-price">Valor da sessão (R$)</label>
            <input id="rs-price" type="text" inputmode="decimal" maxlength="16" placeholder="Ex.: 200,00" autocomplete="off" />
          </div>
        </div>
        <p id="rs-price-hint" class="item-meta hidden" style="margin:-4px 0 2px;font-size:0.78rem;"></p>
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
        <div id="rs-room-wrap" class="field hidden"></div>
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
            <img id="avatar-crop-img" class="avatar-crop-img" src="" width="280" height="280" decoding="async" alt="Prévia para recorte" />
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

  <!-- MODAL: REGRA DE REPASSE DA CLÍNICA -->
  <div id="clinic-finance-rule-modal" class="modal-backdrop hidden" style="z-index:120;" role="dialog" aria-modal="true" aria-labelledby="cfr-modal-title">
    <div class="modal-card compact" style="max-width:460px;">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="cfr-modal-title" class="section-title">Regra de repasse</h2>
        <button id="cfr-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <div id="cfr-error" class="alert alert-error"></div>
      <p id="cfr-prof-name" class="item-meta" style="margin:0 0 12px;"></p>
      <form id="cfr-form" novalidate>
        <div class="field">
          <label for="cfr-model">Modelo de cobrança / repasse</label>
          <select id="cfr-model">
            <option value="none">Sem repasse</option>
            <option value="percentage">Percentual sobre a sessão (%)</option>
            <option value="fixed_per_session">Valor fixo por sessão (R$)</option>
            <option value="room_hourly">Sublocação por hora de sala (R$/h)</option>
          </select>
        </div>
        <div id="cfr-value-field" class="field hidden" style="margin-top:10px;">
          <label id="cfr-value-label" for="cfr-value-input">Percentual da clínica (%)</label>
          <input id="cfr-value-input" type="number" step="0.01" min="0" spellcheck="false" />
        </div>
        <label id="cfr-online-wrap" class="check-row hidden" for="cfr-apply-online" style="margin-top:10px;">
          <input id="cfr-apply-online" type="checkbox" />
          <span>Aplicar também em sessões online</span>
        </label>
        <div class="modal-actions" style="margin-top:16px;">
          <button id="cfr-cancel-btn" class="btn btn-secondary" type="button">Cancelar</button>
          <button id="cfr-save-btn" class="btn btn-primary" type="submit">Salvar regra</button>
        </div>
      </form>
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

  <!-- MODAL: ESCOPO DE CANCELAMENTO DA SÉRIE -->
  <div id="series-scope-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 class="section-title">Cancelar sessão recorrente</h2>
        <button id="ss-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <p id="ss-summary" class="item-meta" style="margin:0 0 14px;">Esta sessão faz parte de uma série recorrente. Escolha como deseja cancelar.</p>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="ss-single-btn" class="btn btn-secondary" type="button">Apenas esta sessão</button>
        <button id="ss-future-btn" class="btn btn-danger" type="button">Esta e as próximas sessões</button>
        <button id="ss-cancel-btn" class="btn btn-secondary btn-sm" type="button" style="margin-top:4px;">Voltar</button>
      </div>
    </div>
  </div>

  <!-- MODAL: NOVO MODELO DE ANAMNESE -->
  <div id="anam-tpl-modal" class="modal-backdrop hidden">
    <div class="modal-card compact">
      <div class="section-header" style="margin-bottom:10px;">
        <h2 id="anam-tpl-modal-title" class="section-title">Novo modelo de anamnese</h2>
        <button id="anam-tpl-close" class="btn btn-secondary btn-sm" type="button">&times;</button>
      </div>
      <div id="anam-tpl-error" class="alert alert-error"></div>
      <form id="anam-tpl-form" class="list">
        <div class="field">
          <label for="anam-tpl-title">Nome do modelo *</label>
          <input id="anam-tpl-title" type="text" maxlength="140" required lang="pt-BR" spellcheck="true" placeholder="Ex.: Triagem Adolescente" />
        </div>
        <div class="field">
          <label for="anam-tpl-fields">Campos do modelo (um por linha) *</label>
          <textarea id="anam-tpl-fields" rows="7" required lang="pt-BR" spellcheck="true" placeholder="Queixa principal&#10;Contexto escolar e familiar&#10;Rede de apoio&#10;Objetivos iniciais"></textarea>
        </div>
        <div class="modal-actions">
          <button id="anam-tpl-cancel" class="btn btn-secondary btn-sm" type="button">Cancelar</button>
          <button id="anam-tpl-save" class="btn btn-primary btn-sm" type="submit">Criar modelo</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: IMPORTAR LOCALIDADES DE FERIADOS -->
  <div id="holidays-import-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="him-title">
    <div class="modal-card compact" style="max-width:560px;">
      <div class="section-header" style="margin-bottom:8px;">
        <h2 id="him-title" class="section-title">Importar localidades</h2>
        <button id="him-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <p class="item-meta" style="margin:0 0 14px;">Os feriados nacionais já vêm incluídos automaticamente. Adicione aqui feriados estaduais e municipais de quantas cidades quiser.</p>
      <div id="him-error" class="alert alert-error"></div>
      <div class="him-location-row">
        <div class="field">
          <label for="him-uf">Estado</label>
          <select id="him-uf" autocomplete="off">
            <option value="">Selecione...</option>
          </select>
        </div>
        <div class="field him-city-wrap">
          <label for="him-city-input">Cidade (opcional)</label>
          <input id="him-city-input" type="text" maxlength="120" lang="pt-BR" spellcheck="false" autocomplete="off" placeholder="Deixe vazio para só estaduais ou digite a cidade..." />
          <div id="him-city-results" class="him-city-dropdown hidden" role="listbox" aria-label="Sugestões de cidades"></div>
        </div>
      </div>
      <div id="him-preview-wrap" class="him-preview-wrap hidden">
        <div id="him-state-section" class="him-preview-section">
          <div class="him-preview-heading">Feriados do Estado</div>
          <div id="him-state-list" class="him-preview-list"></div>
        </div>
        <div id="him-municipal-section" class="him-preview-section">
          <div class="him-preview-heading">Feriados do Município</div>
          <div id="him-municipal-list" class="him-preview-list"></div>
        </div>
      </div>
      <div id="him-preview-empty" class="him-preview-empty hidden"></div>
      <label id="him-replace-wrap" class="check-row him-replace-row hidden" for="him-replace-checkbox">
        <input id="him-replace-checkbox" type="checkbox" />
        <span id="him-replace-label">Substituir localidades anteriores</span>
      </label>
      <div class="modal-actions" style="margin-top:16px;">
        <button id="him-cancel-btn" class="btn btn-secondary btn-sm" type="button">Fechar</button>
        <button id="him-submit-btn" class="btn btn-primary btn-sm" type="button" disabled>Adicionar selecionados (0)</button>
      </div>
    </div>
  </div>

  <!-- MODAL: NOVO FERIADO MANUAL -->
  <div id="holidays-custom-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="hcm-title">
    <div class="modal-card compact" style="max-width:440px;">
      <div class="section-header" style="margin-bottom:8px;">
        <h2 id="hcm-title" class="section-title">Novo feriado</h2>
        <button id="hcm-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <p class="item-meta" style="margin:0 0 14px;">Adicione um feriado local, recesso da clínica ou data comemorativa personalizada.</p>
      <div id="hcm-error" class="alert alert-error"></div>
      <form id="hcm-form" class="list" novalidate>
        <div class="field">
          <label for="hcm-name">Nome do feriado *</label>
          <input id="hcm-name" type="text" maxlength="120" required lang="pt-BR" spellcheck="true" placeholder="Ex.: Aniversário da cidade" autocomplete="off" />
        </div>
        <div class="field">
          <label for="hcm-date">Data *</label>
          <div class="date-field-wrap">
            <input id="hcm-date" type="text" inputmode="numeric" maxlength="10" required spellcheck="false" placeholder="dd/mm/aaaa" autocomplete="off" />
            <button id="hcm-date-btn" class="date-cal-btn" type="button" data-date-btn="hcm-date" aria-label="Abrir calendário"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
          </div>
        </div>
        <label class="check-row" for="hcm-recurring">
          <input id="hcm-recurring" type="checkbox" checked />
          <span>Repetir todos os anos</span>
        </label>
        <label class="check-row" for="hcm-blocked">
          <input id="hcm-blocked" type="checkbox" checked />
          <span>Bloquear agenda pública por padrão</span>
        </label>
        <div class="modal-actions" style="margin-top:8px;">
          <button id="hcm-cancel-btn" class="btn btn-secondary btn-sm" type="button">Cancelar</button>
          <button id="hcm-submit-btn" class="btn btn-primary btn-sm" type="submit">Salvar feriado</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: CONFIRMAR NOVO VALOR PADRÃO GLOBAL -->
  <div id="prc-global-confirm-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="prc-gc-title">
    <div class="modal-card compact prc-modal-narrow">
      <div class="section-header prc-modal-head">
        <h2 id="prc-gc-title" class="section-title">Atualizar valor padrão</h2>
        <button id="prc-gc-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <p id="prc-gc-summary" class="item-meta prc-modal-copy"></p>
      <div class="field">
        <label for="prc-gc-note">Observação interna (opcional, sem dados clínicos)</label>
        <input id="prc-gc-note" type="text" maxlength="200" lang="pt-BR" placeholder="Ex.: Revisão anual baseada em custos e praça local" />
      </div>
      <div class="modal-actions prc-modal-actions">
        <button id="prc-gc-cancel" class="btn btn-secondary btn-sm" type="button">Cancelar</button>
        <button id="prc-gc-confirm" class="btn btn-primary btn-sm" type="button">Confirmar novo valor padrão</button>
      </div>
    </div>
  </div>

  <!-- MODAL: GERADOR DE AVISO ÉTICO (30 DIAS) -->
  <div id="prc-notice-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="prc-notice-title">
    <div class="modal-card compact prc-modal-wide">
      <div class="section-header prc-modal-head">
        <h2 id="prc-notice-title" class="section-title">Modelo de aviso de reajuste</h2>
        <button id="prc-notice-close" class="btn btn-secondary btn-sm" type="button" aria-label="Fechar">&times;</button>
      </div>
      <p class="item-meta prc-modal-copy">Texto neutro e respeitoso com antecedência recomendada, livre de informações clínicas. Personalize o nome e o valor antes de enviar.</p>
      <div class="field">
        <label for="prc-notice-text">Mensagem pronta para copiar</label>
        <textarea id="prc-notice-text" rows="8" lang="pt-BR" spellcheck="true"></textarea>
      </div>
      <div class="modal-actions prc-modal-actions">
        <button id="prc-notice-close-btn" class="btn btn-secondary btn-sm" type="button">Fechar</button>
        <button id="prc-notice-copy-btn" class="btn btn-primary btn-sm" type="button">Copiar mensagem</button>
      </div>
    </div>
  </div>

  <script src="/vendor/gsap.min.js?v=1"></script>
  <script src="/vendor/gsap-flip.min.js?v=1"></script>
  <script src="/panel-motion.js?v=15"></script>
  <script src="/panel-editor.js?v=1"></script>
  ${panelBootTag.trimStart()}
  <script src="/panel-app.js?v=53"></script>
</body>
</html>`;
}
