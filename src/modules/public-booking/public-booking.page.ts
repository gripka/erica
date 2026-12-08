function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderPublicBookingPage(options: {
  slug: string;
  professionalName?: string;
  notFound?: boolean;
}): string {
  const safeName = options.professionalName
    ? escapeHtml(options.professionalName)
    : 'Agenda de Psicologia';
  const pageTitle = options.notFound
    ? 'Agenda não encontrada'
    : `Agendar consulta — ${safeName}`;
  const serializedSlug = JSON.stringify(options.slug).replace(/</g, '\\u003c');

  if (options.notFound) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${pageTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: #f5f7f6;
      color: #182420;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #ffffff;
      border: 1px solid #e2e8e5;
      border-radius: 16px;
      padding: 32px 24px;
      text-align: center;
      box-shadow: 0 8px 24px rgba(15, 35, 28, 0.06);
    }
    h1 { margin: 0 0 10px; font-size: 1.35rem; }
    p { margin: 0; color: #52635d; line-height: 1.5; }
  </style>
</head>
<body>
  <main class="card">
    <h1>Agenda não encontrada</h1>
    <p>O link informado não corresponde a um profissional ativo no momento. Verifique o endereço com o consultório.</p>
  </main>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${pageTitle}</title>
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
      --danger-bg: #fef2f2;
      --danger-border: #fecaca;
      --danger-text: #991b1b;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    .container {
      width: 100%;
      max-width: 560px;
      margin: 0 auto;
      padding: 20px 16px 40px;
    }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      box-shadow: 0 10px 30px rgba(17, 36, 29, 0.06);
      overflow: hidden;
    }

    .header {
      padding: 24px 22px 18px;
      border-bottom: 1px solid var(--border);
      background: linear-gradient(180deg, #fafcfb 0%, #ffffff 100%);
    }

    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      font-size: 0.78rem;
      font-weight: 600;
      margin-bottom: 10px;
    }

    .header h1 {
      margin: 0 0 6px;
      font-size: 1.45rem;
      line-height: 1.25;
      letter-spacing: -0.01em;
    }

    .meta {
      margin: 0;
      color: var(--muted);
      font-size: 0.92rem;
    }

    .steps {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      padding: 14px 22px;
      background: var(--surface-muted);
      border-bottom: 1px solid var(--border);
    }

    .step-pill {
      text-align: center;
      padding: 8px 6px;
      border-radius: 10px;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--muted);
      border: 1px solid transparent;
    }

    .step-pill.active {
      background: var(--surface);
      color: var(--primary);
      border-color: var(--border);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }

    .step-pill.done {
      color: var(--primary);
    }

    .content {
      padding: 22px;
    }

    .section-title {
      margin: 0 0 6px;
      font-size: 1.08rem;
      font-weight: 650;
    }

    .section-sub {
      margin: 0 0 16px;
      font-size: 0.9rem;
      color: var(--muted);
    }

    .alert {
      display: none;
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--danger-bg);
      border: 1px solid var(--danger-border);
      color: var(--danger-text);
      font-size: 0.9rem;
      margin-bottom: 16px;
    }

    .alert.visible { display: block; }

    .cal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }

    .cal-month {
      font-weight: 650;
      font-size: 1rem;
      text-transform: capitalize;
    }

    .icon-btn {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      width: 38px;
      height: 38px;
      border-radius: 10px;
      font-size: 1.1rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .icon-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .weekdays, .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
    }

    .weekdays {
      margin-bottom: 6px;
    }

    .weekdays span {
      text-align: center;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--muted);
      padding: 4px 0;
    }

    .cal-day {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      border-radius: 10px;
      height: 42px;
      font-size: 0.92rem;
      font-weight: 500;
      color: #b0bdb7;
      cursor: default;
    }

    .cal-day.available {
      background: var(--primary-soft);
      color: var(--primary);
      font-weight: 650;
      cursor: pointer;
      border-color: #cde6de;
    }

    .cal-day.available:hover {
      background: #d5ece4;
    }

    .cal-day.selected {
      background: var(--primary);
      color: #ffffff;
      border-color: var(--primary);
    }

    .slots-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }

    @media (max-width: 400px) {
      .slots-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    .slot-btn {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      border-radius: 12px;
      padding: 12px 10px;
      font-size: 0.96rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.12s ease;
    }

    .slot-btn:hover {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }

    .slot-btn.selected {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }

    .summary-chip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 14px;
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 12px;
      margin-bottom: 16px;
      font-size: 0.9rem;
    }

    .link-btn {
      appearance: none;
      background: none;
      border: none;
      color: var(--primary);
      font-weight: 600;
      font-size: 0.88rem;
      cursor: pointer;
      padding: 4px 0;
      text-decoration: underline;
    }

    .field {
      margin-bottom: 14px;
    }

    .field label {
      display: block;
      font-size: 0.88rem;
      font-weight: 600;
      margin-bottom: 6px;
    }

    .field input[type="text"],
    .field input[type="tel"],
    .field input[type="email"] {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      font-size: 1rem;
      color: var(--text);
      background: var(--surface);
    }

    .field input:focus {
      outline: 2px solid rgba(31, 111, 91, 0.25);
      border-color: var(--primary);
    }

    .lgpd-box {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-muted);
      margin-bottom: 18px;
      font-size: 0.85rem;
      color: var(--muted);
    }

    .lgpd-box input {
      margin-top: 3px;
      width: 18px;
      height: 18px;
      accent-color: var(--primary);
      flex-shrink: 0;
    }

    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 14px 18px;
      border-radius: 12px;
      font-size: 1rem;
      font-weight: 650;
      text-decoration: none;
      border: 1px solid transparent;
      cursor: pointer;
    }

    .btn-primary {
      background: var(--primary);
      color: #ffffff;
    }

    .btn-primary:hover { background: var(--primary-hover); }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

    .btn-whatsapp {
      background: var(--whatsapp);
      color: #ffffff;
    }

    .btn-whatsapp:hover { background: var(--whatsapp-hover); }

    .btn-secondary {
      background: var(--surface);
      border-color: var(--border);
      color: var(--text);
    }

    .btn-secondary:hover { background: var(--surface-muted); }

    .success-icon {
      width: 52px;
      height: 52px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0 auto 14px;
    }

    .success-title {
      text-align: center;
      margin: 0 0 6px;
      font-size: 1.3rem;
    }

    .success-sub {
      text-align: center;
      margin: 0 0 18px;
      color: var(--muted);
      font-size: 0.92rem;
    }

    .details-list {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 18px;
      background: var(--surface-muted);
    }

    .detail-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      font-size: 0.92rem;
    }

    .detail-row + .detail-row {
      border-top: 1px solid #e7eeea;
    }

    .detail-label { color: var(--muted); }
    .detail-value { font-weight: 600; text-align: right; }

    .hidden { display: none !important; }
    .loading { color: var(--muted); font-size: 0.94rem; padding: 18px 0; text-align: center; }

    .footer-note {
      text-align: center;
      margin-top: 14px;
      color: var(--muted);
      font-size: 0.78rem;
    }
  </style>
</head>
<body>
  <main class="container">
    <div class="card">
      <header class="header">
        <span class="badge">Agendamento Online</span>
        <h1 id="prof-name">${safeName}</h1>
        <p id="prof-meta" class="meta">Carregando disponibilidade...</p>
      </header>

      <nav class="steps" aria-label="Etapas do agendamento">
        <div id="pill-1" class="step-pill active">1. Data</div>
        <div id="pill-2" class="step-pill">2. Horário</div>
        <div id="pill-3" class="step-pill">3. Seus dados</div>
      </nav>

      <div class="content">
        <div id="error-box" class="alert" role="alert"></div>

        <div id="loading-state" class="loading">Carregando horários disponíveis...</div>

        <section id="closed-state" class="hidden">
          <h2 class="section-title">Agenda temporariamente fechada</h2>
          <p class="section-sub">Não há novos horários disponíveis para agendamento online no momento. Tente novamente mais tarde ou entre em contato com o consultório.</p>
        </section>

        <section id="step-1" class="hidden">
          <h2 class="section-title">Escolha uma data</h2>
          <p class="section-sub">As datas destacadas em verde possuem horários livres.</p>
          <div class="cal-header">
            <button id="prev-month" class="icon-btn" type="button" aria-label="Mês anterior">&lsaquo;</button>
            <div id="cal-month-label" class="cal-month"></div>
            <button id="next-month" class="icon-btn" type="button" aria-label="Próximo mês">&rsaquo;</button>
          </div>
          <div class="weekdays">
            <span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span>
          </div>
          <div id="cal-grid" class="cal-grid"></div>
        </section>

        <section id="step-2" class="hidden">
          <div class="summary-chip">
            <span>Data selecionada: <strong id="selected-date-text"></strong></span>
            <button id="back-to-date" class="link-btn" type="button">Alterar data</button>
          </div>
          <h2 class="section-title">Escolha um horário</h2>
          <p class="section-sub">Horários no fuso de Brasília (America/Sao_Paulo).</p>
          <div id="slots-loading" class="loading hidden">Buscando horários livres...</div>
          <div id="slots-empty" class="section-sub hidden">Nenhum horário livre para esta data. Escolha outro dia.</div>
          <div id="slots-grid" class="slots-grid"></div>
        </section>

        <section id="step-3" class="hidden">
          <div class="summary-chip">
            <span><strong id="summary-date-time"></strong></span>
            <button id="back-to-time" class="link-btn" type="button">Alterar horário</button>
          </div>
          <h2 class="section-title">Seus dados para agendamento</h2>
          <p class="section-sub">Preencha os campos abaixo para reservar seu horário.</p>
          <form id="booking-form">
            <div class="field">
              <label for="patient-name">Nome completo *</label>
              <input id="patient-name" name="name" type="text" required minlength="2" maxlength="120" autocomplete="name" placeholder="Seu nome completo" />
            </div>
            <div class="field">
              <label for="patient-phone">WhatsApp (com DDD) *</label>
              <input id="patient-phone" name="phone" type="tel" required autocomplete="tel" placeholder="(11) 99999-8888" />
            </div>
            <div class="field">
              <label for="patient-email">E-mail (opcional)</label>
              <input id="patient-email" name="email" type="email" autocomplete="email" placeholder="voce@exemplo.com" />
            </div>
            <label class="lgpd-box">
              <input id="lgpd-consent" type="checkbox" required />
              <span>Autorizo o uso dos meus dados de contato exclusivamente para o agendamento e confirmação da consulta, conforme a LGPD. Nenhuma informação clínica é solicitada nesta página.</span>
            </label>
            <div class="actions">
              <button id="submit-btn" class="btn btn-primary" type="submit">Confirmar agendamento</button>
            </div>
          </form>
        </section>

        <section id="step-success" class="hidden">
          <div class="success-icon" aria-hidden="true">&#10003;</div>
          <h2 class="success-title">Horário reservado!</h2>
          <p class="success-sub">Clique abaixo para enviar sua confirmação pelo WhatsApp ou salvar na sua agenda.</p>
          <div class="details-list">
            <div class="detail-row">
              <span class="detail-label">Profissional</span>
              <span id="done-prof" class="detail-value"></span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Data e horário</span>
              <span id="done-datetime" class="detail-value"></span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Duração</span>
              <span id="done-duration" class="detail-value"></span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Paciente</span>
              <span id="done-patient" class="detail-value"></span>
            </div>
          </div>
          <div class="actions">
            <a id="wa-cta" class="btn btn-whatsapp" href="#" target="_blank" rel="noopener noreferrer">Confirmar no WhatsApp</a>
            <a id="gcal-cta" class="btn btn-secondary" href="#" target="_blank" rel="noopener noreferrer">Adicionar ao Google Calendar</a>
            <button id="new-booking-btn" class="link-btn" type="button" style="margin-top:6px;">Fazer novo agendamento</button>
          </div>
        </section>
      </div>
    </div>
    <p class="footer-note">Privacidade protegida (LGPD) &bull; Horário local America/Sao_Paulo</p>
  </main>

  <script>
    (function () {
      const SLUG = ${serializedSlug};
      const MONTH_NAMES = [
        'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
        'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
      ];

      const state = {
        professional: null,
        availableMap: new Map(),
        months: [],
        monthIndex: 0,
        selectedDate: null,
        selectedTime: null,
      };

      const el = {
        profName: document.getElementById('prof-name'),
        profMeta: document.getElementById('prof-meta'),
        errorBox: document.getElementById('error-box'),
        loadingState: document.getElementById('loading-state'),
        closedState: document.getElementById('closed-state'),
        step1: document.getElementById('step-1'),
        step2: document.getElementById('step-2'),
        step3: document.getElementById('step-3'),
        stepSuccess: document.getElementById('step-success'),
        pill1: document.getElementById('pill-1'),
        pill2: document.getElementById('pill-2'),
        pill3: document.getElementById('pill-3'),
        prevMonth: document.getElementById('prev-month'),
        nextMonth: document.getElementById('next-month'),
        calMonthLabel: document.getElementById('cal-month-label'),
        calGrid: document.getElementById('cal-grid'),
        selectedDateText: document.getElementById('selected-date-text'),
        backToDate: document.getElementById('back-to-date'),
        slotsLoading: document.getElementById('slots-loading'),
        slotsEmpty: document.getElementById('slots-empty'),
        slotsGrid: document.getElementById('slots-grid'),
        summaryDateTime: document.getElementById('summary-date-time'),
        backToTime: document.getElementById('back-to-time'),
        bookingForm: document.getElementById('booking-form'),
        patientName: document.getElementById('patient-name'),
        patientPhone: document.getElementById('patient-phone'),
        patientEmail: document.getElementById('patient-email'),
        lgpdConsent: document.getElementById('lgpd-consent'),
        submitBtn: document.getElementById('submit-btn'),
        doneProf: document.getElementById('done-prof'),
        doneDatetime: document.getElementById('done-datetime'),
        doneDuration: document.getElementById('done-duration'),
        donePatient: document.getElementById('done-patient'),
        waCta: document.getElementById('wa-cta'),
        gcalCta: document.getElementById('gcal-cta'),
        newBookingBtn: document.getElementById('new-booking-btn'),
      };

      function showError(message) {
        if (!message) {
          el.errorBox.textContent = '';
          el.errorBox.classList.remove('visible');
          return;
        }
        el.errorBox.textContent = message;
        el.errorBox.classList.add('visible');
      }

      function showStep(step) {
        el.loadingState.classList.add('hidden');
        el.closedState.classList.add('hidden');
        el.step1.classList.add('hidden');
        el.step2.classList.add('hidden');
        el.step3.classList.add('hidden');
        el.stepSuccess.classList.add('hidden');

        el.pill1.className = 'step-pill';
        el.pill2.className = 'step-pill';
        el.pill3.className = 'step-pill';

        if (step === 'closed') {
          el.closedState.classList.remove('hidden');
          return;
        }
        if (step === 1) {
          el.step1.classList.remove('hidden');
          el.pill1.classList.add('active');
        } else if (step === 2) {
          el.step2.classList.remove('hidden');
          el.pill1.classList.add('done');
          el.pill2.classList.add('active');
        } else if (step === 3) {
          el.step3.classList.remove('hidden');
          el.pill1.classList.add('done');
          el.pill2.classList.add('done');
          el.pill3.classList.add('active');
        } else if (step === 'success') {
          el.stepSuccess.classList.remove('hidden');
          el.pill1.classList.add('done');
          el.pill2.classList.add('done');
          el.pill3.classList.add('done');
        }
      }

      function renderCalendar() {
        const currentMonth = state.months[state.monthIndex];
        if (!currentMonth) return;

        const [yearStr, monthStr] = currentMonth.split('-');
        const year = Number(yearStr);
        const month = Number(monthStr);
        el.calMonthLabel.textContent = MONTH_NAMES[month - 1] + ' de ' + year;

        el.prevMonth.disabled = state.monthIndex <= 0;
        el.nextMonth.disabled = state.monthIndex >= state.months.length - 1;

        el.calGrid.textContent = '';

        const firstDay = new Date(Date.UTC(year, month - 1, 1));
        const jsWeekday = firstDay.getUTCDay();
        const leadingBlanks = jsWeekday === 0 ? 6 : jsWeekday - 1;
        const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

        for (let i = 0; i < leadingBlanks; i += 1) {
          const spacer = document.createElement('div');
          el.calGrid.appendChild(spacer);
        }

        for (let day = 1; day <= daysInMonth; day += 1) {
          const iso =
            yearStr +
            '-' +
            monthStr +
            '-' +
            String(day).padStart(2, '0');
          const dayInfo = state.availableMap.get(iso);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cal-day';
          btn.textContent = String(day);

          if (dayInfo) {
            btn.classList.add('available');
            if (state.selectedDate === iso) {
              btn.classList.add('selected');
            }
            btn.setAttribute('aria-label', dayInfo.label + ' - ' + dayInfo.slotsCount + ' horários');
            btn.addEventListener('click', function () {
              selectDate(iso);
            });
          } else {
            btn.disabled = true;
          }

          el.calGrid.appendChild(btn);
        }
      }

      async function selectDate(dateIso) {
        showError('');
        state.selectedDate = dateIso;
        state.selectedTime = null;
        const dayInfo = state.availableMap.get(dateIso);
        el.selectedDateText.textContent = dayInfo ? dayInfo.label : dateIso;

        showStep(2);
        el.slotsGrid.textContent = '';
        el.slotsEmpty.classList.add('hidden');
        el.slotsLoading.classList.remove('hidden');

        try {
          const res = await fetch(
            '/api/public/professionals/' + encodeURIComponent(SLUG) + '/slots?date=' + encodeURIComponent(dateIso)
          );
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Erro ao carregar horários.');
          }

          el.slotsLoading.classList.add('hidden');
          if (!data.slots || data.slots.length === 0) {
            el.slotsEmpty.classList.remove('hidden');
            return;
          }

          data.slots.forEach(function (slot) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'slot-btn';
            btn.textContent = slot.time;
            btn.addEventListener('click', function () {
              state.selectedTime = slot.time;
              el.summaryDateTime.textContent = (dayInfo ? dayInfo.label : dateIso) + ' às ' + slot.time;
              showError('');
              showStep(3);
            });
            el.slotsGrid.appendChild(btn);
          });
        } catch (err) {
          el.slotsLoading.classList.add('hidden');
          showError(err && err.message ? err.message : 'Não foi possível carregar os horários.');
        }
      }

      async function loadProfessional() {
        showError('');
        el.loadingState.classList.remove('hidden');

        try {
          const res = await fetch('/api/public/professionals/' + encodeURIComponent(SLUG));
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Não foi possível carregar a agenda.');
          }

          state.professional = data;
          el.profName.textContent = data.name;
          el.profMeta.textContent = 'Sessão de ' + data.sessionDurationMinutes + ' min • ' + data.timezone;

          state.availableMap = new Map();
          const monthSet = new Set();
          (data.availableDays || []).forEach(function (d) {
            state.availableMap.set(d.dateIso, d);
            monthSet.add(d.dateIso.slice(0, 7));
          });

          state.months = Array.from(monthSet).sort();
          state.monthIndex = 0;

          if (!data.isBookingOpen || state.months.length === 0) {
            showStep('closed');
            return;
          }

          renderCalendar();
          showStep(1);
        } catch (err) {
          el.loadingState.classList.add('hidden');
          showError(err && err.message ? err.message : 'Erro ao carregar agenda.');
        }
      }

      el.prevMonth.addEventListener('click', function () {
        if (state.monthIndex > 0) {
          state.monthIndex -= 1;
          renderCalendar();
        }
      });

      el.nextMonth.addEventListener('click', function () {
        if (state.monthIndex < state.months.length - 1) {
          state.monthIndex += 1;
          renderCalendar();
        }
      });

      el.backToDate.addEventListener('click', function () {
        showError('');
        renderCalendar();
        showStep(1);
      });

      el.backToTime.addEventListener('click', function () {
        showError('');
        if (state.selectedDate) {
          selectDate(state.selectedDate);
        } else {
          showStep(1);
        }
      });

      el.patientPhone.addEventListener('input', function () {
        const digits = el.patientPhone.value.replace(/\D/g, '').slice(0, 11);
        if (digits.length <= 2) {
          el.patientPhone.value = digits;
        } else if (digits.length <= 6) {
          el.patientPhone.value = '(' + digits.slice(0, 2) + ') ' + digits.slice(2);
        } else if (digits.length <= 10) {
          el.patientPhone.value = '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 6) + '-' + digits.slice(6);
        } else {
          el.patientPhone.value = '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 7) + '-' + digits.slice(7);
        }
      });

      el.bookingForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        showError('');

        if (!state.selectedDate || !state.selectedTime) {
          showError('Selecione uma data e um horário antes de confirmar.');
          showStep(1);
          return;
        }

        el.submitBtn.disabled = true;
        el.submitBtn.textContent = 'Confirmando...';

        try {
          const payload = {
            date: state.selectedDate,
            time: state.selectedTime,
            name: el.patientName.value.trim(),
            phone: el.patientPhone.value.trim(),
            email: el.patientEmail.value.trim() || undefined,
            lgpdConsent: el.lgpdConsent.checked,
          };

          const res = await fetch(
            '/api/public/professionals/' + encodeURIComponent(SLUG) + '/appointments',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            }
          );

          const data = await res.json();
          if (!res.ok) {
            if (res.status === 409 && state.selectedDate) {
              await selectDate(state.selectedDate);
            }
            throw new Error(data.error || 'Não foi possível confirmar o agendamento.');
          }

          const appt = data.appointment;
          el.doneProf.textContent = appt.professionalName;
          el.doneDatetime.textContent = appt.dateTimeLabel;
          el.doneDuration.textContent = appt.durationMinutes + ' minutos';
          el.donePatient.textContent = appt.patientName;

          if (data.whatsappUrl) {
            el.waCta.href = data.whatsappUrl;
            el.waCta.classList.remove('hidden');
          } else {
            el.waCta.classList.add('hidden');
          }

          el.gcalCta.href = data.googleCalendarUrl;
          showStep('success');
        } catch (err) {
          showError(err && err.message ? err.message : 'Erro ao confirmar agendamento.');
        } finally {
          el.submitBtn.disabled = false;
          el.submitBtn.textContent = 'Confirmar agendamento';
        }
      });

      el.newBookingBtn.addEventListener('click', function () {
        el.bookingForm.reset();
        state.selectedDate = null;
        state.selectedTime = null;
        loadProfessional();
      });

      loadProfessional();
    })();
  </script>
</body>
</html>`;
}
