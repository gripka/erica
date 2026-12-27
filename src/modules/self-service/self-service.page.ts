import { PublicAppointmentActionView } from './self-service.service';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderTopbar(): string {
  return `<header class="ss-topbar">
    <div class="ss-brand">
      <img src="/vernapsiicon.png?v=2" width="24" height="24" decoding="async" alt="" aria-hidden="true" />
      <span>VernaPsi</span>
      <span class="ss-brand-sep">/</span>
      <span class="ss-brand-sub">Gerenciar atendimento</span>
    </div>
  </header>`;
}

export function renderSelfServicePage(params: {
  token: string;
  initial: PublicAppointmentActionView;
}): string {
  const { token, initial } = params;
  const isCancelled = initial.status === 'CANCELLED';
  const hasPresence = Boolean(initial.presenceConfirmedAt) && !isCancelled;
  const badgeClass = isCancelled
    ? 'ss-status-badge is-cancelled'
    : hasPresence
      ? 'ss-status-badge is-confirmed-presence'
      : 'ss-status-badge';
  const badgeLabel = isCancelled
    ? 'Cancelado'
    : hasPresence
      ? 'Presença confirmada'
      : 'Confirmado';
  const heading = isCancelled
    ? 'Atendimento cancelado'
    : hasPresence
      ? 'Presença confirmada'
      : 'Seu atendimento';
  const profLine = initial.professionalCrp
    ? `${initial.professionalName} (CRP ${initial.professionalCrp})`
    : initial.professionalName;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="referrer" content="no-referrer" />
  <title>Gerenciar atendimento · VernaPsi</title>
  <link rel="stylesheet" href="/consulta/assets/consulta.css" />
</head>
<body>
  ${renderTopbar()}
  <main id="consulta-root" class="ss-shell" data-token="${esc(token)}">
    <section class="ss-card">
      <div class="ss-card-head">
        <div class="ss-status-row">
          <span id="ss-status-badge" class="${badgeClass}">
            <span class="ss-status-dot" aria-hidden="true"></span>
            <span id="ss-status-text">${esc(badgeLabel)}</span>
          </span>
        </div>
        <h1 id="ss-heading" class="ss-title">${esc(heading)}</h1>
        <p id="ss-subtitle" class="ss-subtitle">Olá, ${esc(initial.patientFirstName)}.</p>
      </div>
      <div class="ss-body">
        <div id="ss-details" class="ss-details">
          <div class="ss-detail-row"><span class="ss-detail-label">Profissional</span><span class="ss-detail-val">${esc(profLine)}</span></div>
          <div class="ss-detail-row"><span class="ss-detail-label">Data</span><span class="ss-detail-val">${esc(initial.dateLabel)}</span></div>
          <div class="ss-detail-row"><span class="ss-detail-label">Horário</span><span class="ss-detail-val">${esc(initial.timeLabel)} às ${esc(initial.endTimeLabel)}</span></div>
          <div class="ss-detail-row"><span class="ss-detail-label">Modalidade</span><span class="ss-detail-val">${initial.modality === 'IN_PERSON' ? 'Presencial' : 'Online'}</span></div>
          ${initial.modality === 'IN_PERSON' && initial.clinicAddress ? `<div class="ss-detail-row"><span class="ss-detail-label">Endereço</span><span class="ss-detail-val">${esc(initial.clinicAddress)}</span></div>` : ''}
        </div>
        <p id="ss-tz-note" class="ss-tz-note ss-hidden"></p>
        <div id="ss-meet-wrap" class="${initial.meetingUrl && !isCancelled ? '' : 'ss-hidden'}">
          <a id="ss-meet-link" class="ss-btn ss-btn-secondary" href="${esc(initial.meetingUrl ?? '#')}" target="_blank" rel="noopener noreferrer">Abrir sala online (Google Meet)</a>
        </div>
        <p id="ss-notice" class="ss-notice${!isCancelled ? '' : ' ss-hidden'}">${esc(initial.noticeBlockedMessage ?? `Alterações online disponíveis até ${initial.minNoticeHours} horas antes do horário marcado.`)}</p>
        <p id="ss-feedback" class="ss-feedback ss-hidden" role="status"></p>
        <div id="ss-actions" class="ss-actions${isCancelled ? ' ss-hidden' : ''}">
          <button id="ss-confirm-btn" class="ss-btn ss-btn-primary${isCancelled || hasPresence || !initial.canConfirmPresence ? ' ss-hidden' : ''}" type="button">Confirmar presença</button>
          <div class="ss-secondary-row">
            <button id="ss-reschedule-toggle-btn" class="ss-btn ss-btn-secondary" type="button"${initial.canCancelOrReschedule ? '' : ' disabled'}>Remarcar</button>
            <button id="ss-cancel-toggle-btn" class="ss-btn ss-btn-danger" type="button"${initial.canCancelOrReschedule ? '' : ' disabled'}>Cancelar horário</button>
          </div>
        </div>
        <div id="ss-cancel-panel" class="ss-panel ss-hidden">
          <p class="ss-panel-title">Confirmar cancelamento?</p>
          <p class="ss-subtitle">O horário será liberado na agenda do profissional.</p>
          <div class="ss-secondary-row">
            <button id="ss-cancel-abort-btn" class="ss-btn ss-btn-secondary" type="button">Voltar</button>
            <button id="ss-cancel-confirm-btn" class="ss-btn ss-btn-danger" type="button">Sim, cancelar</button>
          </div>
        </div>
        <div id="ss-reschedule-panel" class="ss-panel ss-hidden">
          <p class="ss-panel-title">Escolher novo horário</p>
          <select id="ss-day-select" class="ss-select" aria-label="Escolher nova data"></select>
          <div id="ss-slots-grid" class="ss-slots-grid"></div>
          <div class="ss-secondary-row">
            <button id="ss-resched-abort-btn" class="ss-btn ss-btn-secondary" type="button">Voltar</button>
            <button id="ss-resched-confirm-btn" class="ss-btn ss-btn-primary" type="button" disabled>Confirmar novo horário</button>
          </div>
        </div>
      </div>
    </section>
    <p class="ss-footer">Link pessoal e intransferível. Nenhum dado clínico é exibido nesta página.</p>
  </main>
  <script src="/consulta/assets/consulta.js"></script>
</body>
</html>`;
}

export function renderSelfServiceErrorPage(params: {
  title: string;
  message: string;
}): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="referrer" content="no-referrer" />
  <title>${esc(params.title)} · VernaPsi</title>
  <link rel="stylesheet" href="/consulta/assets/consulta.css" />
</head>
<body>
  ${renderTopbar()}
  <main class="ss-shell">
    <section class="ss-card">
      <div class="ss-card-head">
        <h1 class="ss-title">${esc(params.title)}</h1>
        <p class="ss-subtitle">${esc(params.message)}</p>
      </div>
      <div class="ss-body">
        <p class="ss-notice">Se precisar confirmar, remarcar ou cancelar seu atendimento, entre em contato diretamente com o profissional.</p>
      </div>
    </section>
  </main>
</body>
</html>`;
}
