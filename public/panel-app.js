/* VernaPsi Panel App v1 — extracted from panel.page.ts */
    (function () {
      var __BOOT = (function () {
        try {
          var bootEl = document.getElementById('vernapsi-boot');
          return bootEl && bootEl.textContent ? JSON.parse(bootEl.textContent) : {};
        } catch (_bootErr) {
          return {};
        }
      })();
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
      var WEEKDAYS_SHORT_SUN = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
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
      var PRIVACY_MODE_STORAGE_KEY = 'agenda_psico_privacy_mode_v1';
      var SIDEBAR_MINI_STORAGE_KEY = 'vernapsi_sidebar_mini_v1';
      var AGENDA_SIDEBAR_STORAGE_KEY = 'vernapsi_agenda_sidebar_open_v1';
      var AGENDA_LAYERS_STORAGE_KEY = 'vernapsi_agenda_layers_v1';
      var AGENDA_DAY_COUNT_STORAGE_KEY = 'vernapsi_agenda_day_count_v1';
      var AGENDA_TIME_SCALE_STORAGE_KEY = 'vernapsi_agenda_time_scale_v1';
      var AI_BRIEF_COLLAPSED_STORAGE_KEY = 'vernapsi_ai_brief_collapsed_v1';

      function loadPrivacyMode() {
        try {
          return window.localStorage.getItem(PRIVACY_MODE_STORAGE_KEY) === '1';
        } catch {
          return false;
        }
      }

      function loadSidebarMini() {
        try {
          return window.localStorage.getItem(SIDEBAR_MINI_STORAGE_KEY) === '1';
        } catch {
          return false;
        }
      }

      function loadAgendaSidebarOpen() {
        try {
          var raw = window.localStorage.getItem(AGENDA_SIDEBAR_STORAGE_KEY);
          return raw === null ? true : raw === '1';
        } catch {
          return true;
        }
      }

      function loadAgendaLayers() {
        var defaults = { sessions: true, pending: true, tasks: true, blocks: true, gcal: true };
        try {
          var raw = window.localStorage.getItem(AGENDA_LAYERS_STORAGE_KEY);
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

      function loadAgendaDayPref() {
        try {
          var raw = window.localStorage.getItem(AGENDA_DAY_COUNT_STORAGE_KEY);
          if (raw === 'workweek') return { mode: 'workweek', count: 5 };
          var num = Number(raw);
          if (Number.isInteger(num) && num >= 1 && num <= 7) {
            return { mode: 'days', count: num };
          }
        } catch {
          // ignore storage errors
        }
        return { mode: 'days', count: 1 };
      }

      function loadAgendaTimeScale() {
        try {
          var raw = Number(window.localStorage.getItem(AGENDA_TIME_SCALE_STORAGE_KEY));
          if (raw === 15 || raw === 30 || raw === 60) return raw;
        } catch {
          // ignore storage errors
        }
        return 30;
      }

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
        holidaysByYear: {},
        holidaysByDate: {},
        holidayAvailableYears: [],
        holidayTogglePending: {},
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
        monthTasksByDate: {},
        weekStartIso: '',
        agendaTypeFilter: 'all',
        agendaFilters: { patientId: '', modality: '', pendingPayment: false, missingEvolution: false },
        agendaItems: [],
        agendaBlockOverrides: [],
        agendaAvailabilityRules: [],
        activeDragSelectionEl: null,
        lastTimelineAutoScrollKey: '',
        editingBlockOverride: null,
        editingAgendaItemId: null,
        rescheduleAppt: null,
        rescheduleOnRefresh: null,
        blockRangePendingConfirm: false,
        slotQuickTarget: null,
        nowLineTimer: null,
        lastAgendaConflicts: [],
        lastAgendaAnimKey: '',
        ncNewPatientMode: false,
        ncSelectedPatient: null,
        ncDurationMinutes: 50,
        ncBusyIntervals: [],
        ncBlockOverrides: [],
        currentPatientId: null,
        patientTimer: null,
        confirmHandler: null,
        confirmSubmitting: false,
        apptDetailReqSeq: 0,
        pickerTarget: null,
        pickerMonthIso: '',
        googleCalendars: [],
        selectedDedicatedCalColor: '#134a31',
        gcalSelectedCalendarMissing: false,
        gcalMissingCalendarId: null,
        gcalMissingChecked: false,
        agendaDragInProgress: false,
        pendingAgendaMove: null,
        agendaContextTarget: null,
        remUseDefault: true,
        remOverrides: [],
        settingsPane: 'profile',
        currentDetailAppt: null,
        financeMonth: '',
        financeItems: [],
        financeExtraFilter: null,
        pixCurrentApptId: null,
        payCurrentApptId: null,
        docTemplates: [],
        docTemplatesLoaded: false,
        editingTemplateId: null,
        currentPatientDetail: null,
        currentPatientAppointments: [],
        patientEvolutions: [],
        editingEvolutionId: null,
        patientDocuments: [],
        myDayData: null,
        myDaySelectedApptId: null,
        focusMode: false,
        evolutionTemplates: [],
        evolutionTemplatesLoaded: false,
        editingEvoTemplateId: null,
        currentPatientPackages: [],
        closingAppointmentIds: [],
        suppressNextTimelineClickUntil: 0,
        overviewLoadSeq: 0,
        agendaLoadSeq: 0,
        agendaSidebarOpen: loadAgendaSidebarOpen(),
        agendaMiniMonthIso: '',
        agendaLayers: loadAgendaLayers(),
        agendaDayMode: loadAgendaDayPref().mode,
        agendaDayCount: loadAgendaDayPref().count,
        agendaTimeScale: loadAgendaTimeScale(),
        agendaShow24h: false,
        agendaLastSummaryData: null,
        lastAgendaView: '',
        pendingAgendaScrollTop: null,
        patientsLoadSeq: 0,
        patientsPage: 1,
        patientsPageSize: 50,
        patientsPagination: null,
        financeLoadSeq: 0,
        requestsLoadSeq: 0,
        availabilityLoadSeq: 0,
        pendingPollTimer: null,
        pendingPollInFlight: false,
        lastPendingPollAt: 0,
        lastKnownPendingCount: -1,
        lastKnownPendingLatestAt: null,
        ncAutocompleteHighlightIdx: -1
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

      function getSundayIsoFromIso(iso) {
        var parts = iso.split('-');
        var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
        d.setUTCDate(d.getUTCDate() - d.getUTCDay());
        return d.toISOString().slice(0, 10);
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
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
        var parts = iso.split('-');
        return parts[2] + '/' + parts[1] + '/' + parts[0];
      }

      function formatFullDatePtFromIso(iso) {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
        var parts = iso.split('-');
        var y = Number(parts[0]);
        var m = Number(parts[1]);
        var d = Number(parts[2]);
        var dt = new Date(Date.UTC(y, m - 1, d));
        return WEEKDAYS_FULL_SUN[dt.getUTCDay()] + ', ' + d + ' de ' + MONTHS_LOWER[m - 1] + ' de ' + y;
      }

      function brToIso(brStr) {
        var m = String(brStr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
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
        if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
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

      function getTimeFormat() {
        return '24h';
      }

      function normalizeSlugClient(raw) {
        var s = String(raw || '').trim();
        if (typeof s.normalize === 'function') {
          s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        }
        return s
          .toLowerCase()
          .replace(/[\s_]+/g, '-')
          .replace(/[^a-z0-9-]/g, '')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '');
      }

      function formatTimeMaskDigits(raw) {
        var digits = String(raw || '').replace(/\D/g, '').slice(0, 4);
        if (digits.length <= 2) return digits;
        return digits.slice(0, 2) + ':' + digits.slice(2);
      }

      function parseStrictTimeInput(raw, format, meridiem) {
        var cleaned = String(raw || '').trim();
        if (!cleaned) return '';
        if (/[a-zA-Z]/.test(cleaned)) return '';
        if (!/^[0-9:]+$/.test(cleaned)) return '';

        var h = -1;
        var min = 0;
        if (cleaned.includes(':')) {
          var hm = cleaned.match(/^(\d{1,2}):(\d{1,2})$/);
          if (!hm) return '';
          h = Number(hm[1]);
          min = Number(hm[2]);
        } else if (cleaned.length === 3) {
          h = Number(cleaned.slice(0, 1));
          min = Number(cleaned.slice(1));
        } else if (cleaned.length === 4) {
          h = Number(cleaned.slice(0, 2));
          min = Number(cleaned.slice(2));
        } else {
          return '';
        }

        if (Number.isNaN(h) || Number.isNaN(min) || min < 0 || min > 59) return '';

        if (format === '12h') {
          if (meridiem !== 'AM' && meridiem !== 'PM') return '';
          if (h < 1 || h > 12) return '';
          if (meridiem === 'AM') {
            if (h === 12) h = 0;
          } else if (h < 12) {
            h += 12;
          }
        } else if (h < 0 || h > 23) {
          return '';
        }

        return String(h).padStart(2, '0') + ':' + String(min).padStart(2, '0');
      }

      function normalizeTime(val) {
        var s = String(val || '').trim();
        if (!s) return '';
        if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s.slice(0, 5);
        return parseStrictTimeInput(s, '24h');
      }

      function getTimeInput24h(inputEl) {
        if (!inputEl) return '';
        var ampm = inputEl._ampmEl ? inputEl._ampmEl.value : 'AM';
        return parseStrictTimeInput(inputEl.value, getTimeFormat(), ampm);
      }

      function formatTimeDisplay(val) {
        var hhmm = normalizeTime(val);
        if (!hhmm) return String(val || '').trim();
        var parts = hhmm.split(':');
        var h = Number(parts[0]);
        var m = Number(parts[1]);
        try {
          var formatted = new Intl.DateTimeFormat('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            hourCycle: 'h23',
            timeZone: 'UTC'
          }).format(new Date(Date.UTC(2026, 0, 1, h, m)));
          if (formatted.indexOf('24:') === 0) {
            return '00:' + formatted.slice(3);
          }
          return formatted;
        } catch {
          return hhmm;
        }
      }

      function formatTimeRangeDisplay(startVal, endVal, sep) {
        var s = formatTimeDisplay(startVal);
        if (!endVal) return s;
        return s + (sep || ' – ') + formatTimeDisplay(endVal);
      }

      function setTimeInputValue(inputEl, hhmm) {
        if (!inputEl) return;
        var fmt = getTimeFormat();
        var canonical = normalizeTime(hhmm);
        inputEl.dataset.time24 = canonical;
        inputEl.placeholder = fmt === '12h' ? 'hh:mm' : 'HH:MM';
        inputEl.classList.remove('is-invalid');
        if (inputEl._ampmEl) {
          inputEl._ampmEl.classList.toggle('hidden', fmt !== '12h');
        }
        if (!canonical) {
          inputEl.value = '';
          if (inputEl._ampmEl) inputEl._ampmEl.value = 'AM';
          return;
        }
        var parts = canonical.split(':');
        var h = Number(parts[0]);
        var m = parts[1];
        var meridiem = h >= 12 ? 'PM' : 'AM';
        if (inputEl._ampmEl) {
          inputEl._ampmEl.value = meridiem;
        }
        if (fmt === '12h') {
          var h12 = h % 12;
          if (h12 === 0) h12 = 12;
          inputEl.value = String(h12).padStart(2, '0') + ':' + m;
        } else {
          inputEl.value = canonical;
        }
      }

      function attachNumericTimeKeyGuard(inputEl) {
        inputEl.addEventListener('keydown', function (ev) {
          if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
          var allowed = ['Backspace', 'Delete', 'Tab', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
          if (allowed.indexOf(ev.key) !== -1) return;
          if (/^[0-9:]$/.test(ev.key)) return;
          ev.preventDefault();
        });
      }

      function attachFlexibleTimeInput(inputEl, ampmEl, onCanonicalChange) {
        if (!inputEl) return;
        if (ampmEl) {
          inputEl._ampmEl = ampmEl;
          ampmEl.classList.toggle('hidden', getTimeFormat() !== '12h');
        }
        inputEl.placeholder = getTimeFormat() === '12h' ? 'hh:mm' : 'HH:MM';
        attachNumericTimeKeyGuard(inputEl);

        function syncParsed(shouldFormatDisplay) {
          var fmt = getTimeFormat();
          var raw = inputEl.value.trim();
          var ampm = inputEl._ampmEl ? inputEl._ampmEl.value : 'AM';
          if (!raw) {
            inputEl.dataset.time24 = '';
            inputEl.classList.remove('is-invalid');
            if (typeof onCanonicalChange === 'function') onCanonicalChange('');
            return;
          }
          var parsed = parseStrictTimeInput(raw, fmt, ampm);
          if (parsed) {
            inputEl.dataset.time24 = parsed;
            inputEl.classList.remove('is-invalid');
            if (shouldFormatDisplay) {
              setTimeInputValue(inputEl, parsed);
            }
            if (typeof onCanonicalChange === 'function') onCanonicalChange(parsed);
          } else {
            if (shouldFormatDisplay) {
              inputEl.classList.add('is-invalid');
            }
            if (typeof onCanonicalChange === 'function') onCanonicalChange('');
          }
        }

        inputEl.addEventListener('input', function () {
          var val = String(inputEl.value || '').replace(/[^0-9:]/g, '');
          if (val.indexOf(':') === -1) {
            val = formatTimeMaskDigits(val);
          } else {
            var parts = val.split(':');
            val = parts[0].replace(/\D/g, '').slice(0, 2) + ':' + parts.slice(1).join('').replace(/\D/g, '').slice(0, 2);
          }
          if (inputEl.value !== val) {
            inputEl.value = val;
          }
          syncParsed(false);
        });

        inputEl.addEventListener('blur', function () {
          syncParsed(true);
        });

        if (inputEl._ampmEl) {
          inputEl._ampmEl.addEventListener('change', function () {
            if (inputEl.value.trim()) {
              syncParsed(true);
            }
          });
        }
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
        var digits = String(raw || '').replace(/\D/g, '');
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
        var digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return digits.slice(0, 3) + '.' + digits.slice(3);
        if (digits.length <= 9) return digits.slice(0, 3) + '.' + digits.slice(3, 6) + '.' + digits.slice(6);
        return digits.slice(0, 3) + '.' + digits.slice(3, 6) + '.' + digits.slice(6, 9) + '-' + digits.slice(9);
      }

      function isValidEmailOrEmpty(val) {
        if (!val) return true;
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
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
          normalized = normalized.replace(/\./g, '').replace(',', '.');
        }
        var num = Number(normalized);
        if (Number.isNaN(num) || num < 0) return null;
        return Math.round(num * 100);
      }

      function bindCurrencyMask(input) {
        input.addEventListener('input', function () {
          var digits = String(input.value || '').replace(/\D/g, '').slice(0, 9);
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
        googleLoginBtn: document.getElementById('google-login-btn'),
        appView: document.getElementById('app-view'),
        sidebar: document.getElementById('sidebar'),
        sidebarBackdrop: document.getElementById('sidebar-backdrop'),
        brandHomeBtn: document.getElementById('brand-home-btn'),
        sidebarCollapseBtn: document.getElementById('sidebar-collapse-btn'),
        menuToggleBtn: document.getElementById('menu-toggle-btn'),
        sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
        navRequestsBadge: document.getElementById('nav-requests-badge'),
        globalAlert: document.getElementById('global-alert'),
        waitingListBanner: document.getElementById('waiting-list-banner'),
        topAvatar: document.getElementById('top-avatar'),
        topAvatarInitials: document.getElementById('top-avatar-initials'),
        mobileScreenTitle: document.getElementById('mobile-screen-title'),
        mobileQuickAddBtn: document.getElementById('mobile-quick-add-btn'),
        mobileBottomNav: document.getElementById('mobile-bottom-nav'),
        mbnMoreBtn: document.getElementById('mbn-more-btn'),
        mbnMoreBadge: document.getElementById('mbn-more-badge'),
        topName: document.getElementById('top-name'),
        topSub: document.getElementById('top-sub'),
        privacyToggleBtn: document.getElementById('privacy-toggle-btn'),
        privacyIconOpen: document.getElementById('privacy-icon-open'),
        privacyIconClosed: document.getElementById('privacy-icon-closed'),
        privacyToggleLabel: document.getElementById('privacy-toggle-label'),
        gcalBadge: document.getElementById('gcal-badge'),
        topbarGcalReconnectBtn: document.getElementById('topbar-gcal-reconnect-btn'),
        mobileGcalBadge: document.getElementById('mobile-gcal-badge'),
        mobileGcalReconnectBtn: document.getElementById('mobile-gcal-reconnect-btn'),
        mobilePrivacyToggleBtn: document.getElementById('mobile-privacy-toggle-btn'),
        mobileLogoutBtn: document.getElementById('mobile-logout-btn'),
        publicLink: document.getElementById('public-link'),
        copyLinkBtn: document.getElementById('copy-link-btn'),
        logoutBtn: document.getElementById('logout-btn'),
        newApptOpenBtn: document.getElementById('new-appt-open-btn'),
        tabAgenda: document.getElementById('tab-agenda'),
        agendaMobileMoreBtn: document.getElementById('agenda-mobile-more-btn'),
        agendaMobileMoreBadge: document.getElementById('agenda-mobile-more-badge'),
        ovwGreeting: document.getElementById('ovw-greeting'),
        ovwDateLabel: document.getElementById('ovw-date-label'),
        ovwAiBrief: document.getElementById('ovw-ai-brief'),
        finAiBrief: document.getElementById('fin-ai-brief'),
        occAiBrief: document.getElementById('occ-ai-brief'),
        tabOverview: document.getElementById('tab-overview'),
        ovwFocusToggleBtn: document.getElementById('ovw-focus-toggle-btn'),
        ovwRefreshBtn: document.getElementById('ovw-refresh-btn'),
        ovwTodayCount: document.getElementById('ovw-today-count'),
        ovwPendingCard: document.getElementById('ovw-pending-card'),
        ovwPendingCount: document.getElementById('ovw-pending-count'),
        ovwPendingSub: document.getElementById('ovw-pending-sub'),
        ovwPendingActionWrap: document.getElementById('ovw-pending-action-wrap'),
        ovwPendingActionBtn: document.getElementById('ovw-pending-action-btn'),
        ovwMonthReceived: document.getElementById('ovw-month-received'),
        ovwMonthPending: document.getElementById('ovw-month-pending'),
        ovwMonthOverdue: document.getElementById('ovw-month-overdue'),
        ovwSeeAllRequestsBtn: document.getElementById('ovw-see-all-requests-btn'),
        ovwPendingList: document.getElementById('ovw-pending-list'),
        ovwBirthdaysBadge: document.getElementById('ovw-birthdays-badge'),
        ovwBirthdaysList: document.getElementById('ovw-birthdays-list'),
        mydayPendingEvoBadge: document.getElementById('myday-pending-evo-badge'),
        ovwDayCard: document.getElementById('ovw-day-card'),
        mydayFocusSkeleton: document.getElementById('myday-focus-skeleton'),
        mydayFocusEmpty: document.getElementById('myday-focus-empty'),
        ovwFocusEmptyNewBtn: document.getElementById('ovw-focus-empty-new-btn'),
        mydayActiveWrap: document.getElementById('myday-active-wrap'),
        mydayFocusBody: document.getElementById('myday-focus-body'),
        ovwFocusEyebrow: document.getElementById('ovw-focus-eyebrow'),
        mydayPatientName: document.getElementById('myday-patient-name'),
        mydayPkgBadge: document.getElementById('myday-pkg-badge'),
        mydaySessionMeta: document.getElementById('myday-session-meta'),
        mydayStatusPill: document.getElementById('myday-status-pill'),
        mydayFinStatus: document.getElementById('myday-fin-status'),
        mydayMeetBtn: document.getElementById('myday-meet-btn'),
        mydayWaBtn: document.getElementById('myday-wa-btn'),
        mydayDoneBtn: document.getElementById('myday-done-btn'),
        mydayNoshowBtn: document.getElementById('myday-noshow-btn'),
        mydayOpenRecordBtn: document.getElementById('myday-open-record-btn'),
        mydayLastEvoBox: document.getElementById('myday-last-evo-box'),
        mydayLastEvoTitle: document.getElementById('myday-last-evo-title'),
        mydayLastEvoBody: document.getElementById('myday-last-evo-body'),
        mydayEvoTemplate: document.getElementById('myday-evo-template'),
        mydayEvoMsg: document.getElementById('myday-evo-msg'),
        mydayEvoTitle: document.getElementById('myday-evo-title'),
        mydayEvoContent: document.getElementById('myday-evo-content'),
        mydayEvoSaveBtn: document.getElementById('myday-evo-save-btn'),
        ovwQueueCount: document.getElementById('ovw-queue-count'),
        mydayQueueList: document.getElementById('myday-queue-list'),
        mydayTasksWrap: document.getElementById('myday-tasks-wrap'),
        mydayTasksList: document.getElementById('myday-tasks-list'),
        ncForm: document.getElementById('nc-form'),
        ncToggleNewPatient: document.getElementById('nc-toggle-new-patient'),
        ncExistingBox: document.getElementById('nc-existing-box'),
        ncNewBox: document.getElementById('nc-new-box'),
        ncPatientSearch: document.getElementById('nc-patient-search'),
        ncPatientClearBtn: document.getElementById('nc-patient-clear-btn'),
        ncAutocomplete: document.getElementById('nc-autocomplete'),
        ncSelectedPatient: document.getElementById('nc-selected-patient'),
        ncNewName: document.getElementById('nc-new-name'),
        ncNewPhone: document.getElementById('nc-new-phone'),
        ncNewEmail: document.getElementById('nc-new-email'),
        ncDate: document.getElementById('nc-date'),
        ncStart: document.getElementById('nc-start'),
        ncStartAmPm: document.getElementById('nc-start-ampm'),
        ncEnd: document.getElementById('nc-end'),
        ncEndAmPm: document.getElementById('nc-end-ampm'),
        ncFreeSlots: document.getElementById('nc-free-slots'),
        ncModality: document.getElementById('nc-modality'),
        ncPrice: document.getElementById('nc-price'),
        ncPriceHint: document.getElementById('nc-price-hint'),
        ncNotes: document.getElementById('nc-notes'),
        ncRecurrenceFreq: document.getElementById('nc-recurrence-freq'),
        ncRecurrenceOptions: document.getElementById('nc-recurrence-options'),
        ncRecurrenceCount: document.getElementById('nc-recurrence-count'),
        ncSkipHolidaysRow: document.getElementById('nc-skip-holidays-row'),
        ncSkipBlockedHolidays: document.getElementById('nc-skip-blocked-holidays'),
        ncConflictBadge: document.getElementById('nc-conflict-badge'),
        ncSumDate: document.getElementById('nc-sum-date'),
        ncSumTime: document.getElementById('nc-sum-time'),
        ncSumPatient: document.getElementById('nc-sum-patient'),
        ncSumModality: document.getElementById('nc-sum-modality'),
        ncSumRecurrenceRow: document.getElementById('nc-sum-recurrence-row'),
        ncSumRecurrence: document.getElementById('nc-sum-recurrence'),
        ncSumPrice: document.getElementById('nc-sum-price'),
        ncError: document.getElementById('nc-error'),
        ncSubmitBtn: document.getElementById('nc-submit-btn'),
        ncCancelBtn: document.getElementById('nc-cancel-btn'),
        viewYearBtn: document.getElementById('view-year-btn'),
        viewMonthBtn: document.getElementById('view-month-btn'),
        viewWeekBtn: document.getElementById('view-week-btn'),
        viewDayBtn: document.getElementById('view-day-btn'),
        viewListBtn: document.getElementById('view-list-btn'),
        agendaSideToggleBtn: document.getElementById('agenda-side-toggle-btn'),
        agendaLayout: document.getElementById('agenda-layout'),
        agendaSidePanel: document.getElementById('agenda-side-panel'),
        agendaMiniMonthLabel: document.getElementById('agenda-mini-month-label'),
        agendaMiniPrev: document.getElementById('agenda-mini-prev'),
        agendaMiniNext: document.getElementById('agenda-mini-next'),
        agendaMiniGrid: document.getElementById('agenda-mini-grid'),
        layerSessions: document.getElementById('layer-sessions'),
        layerPending: document.getElementById('layer-pending'),
        layerTasks: document.getElementById('layer-tasks'),
        layerBlocks: document.getElementById('layer-blocks'),
        layerGcal: document.getElementById('layer-gcal'),
        agendaSideSummaryDate: document.getElementById('agenda-side-summary-date'),
        agendaSideSummarySessions: document.getElementById('agenda-side-summary-sessions'),
        agendaSideSummaryFree: document.getElementById('agenda-side-summary-free'),
        agendaDayOptsBtn: document.getElementById('agenda-day-opts-btn'),
        agendaDayOptsLabel: document.getElementById('agenda-day-opts-label'),
        agendaDayOptsWrap: document.querySelector('.agenda-day-opts-wrap'),
        agendaDayOptsPopover: document.getElementById('agenda-day-opts-popover'),
        agendaDayCountGrid: document.getElementById('agenda-day-count-grid'),
        agendaTimeScaleRow: document.getElementById('agenda-time-scale-row'),
        agendaTypeAll: document.getElementById('agenda-type-all'),
        agendaTypeSessions: document.getElementById('agenda-type-sessions'),
        agendaTypeTasks: document.getElementById('agenda-type-tasks'),
        agendaFiltersBtn: document.getElementById('agenda-filters-btn'),
        agendaFiltersBadge: document.getElementById('agenda-filters-badge'),
        agendaFiltersPopover: document.getElementById('agenda-filters-popover'),
        afPatient: document.getElementById('af-patient'),
        afModality: document.getElementById('af-modality'),
        afPayPending: document.getElementById('af-pay-pending'),
        afNoEvolution: document.getElementById('af-no-evolution'),
        afShow24h: document.getElementById('af-show-24h'),
        afClearBtn: document.getElementById('af-clear-btn'),
        afApplyBtn: document.getElementById('af-apply-btn'),
        agendaCopyFreeBtn: document.getElementById('agenda-copy-free-btn'),
        agendaNewBtn: document.getElementById('agenda-new-btn'),
        agendaNewMenu: document.getElementById('agenda-new-menu'),
        agendaNewSessionBtn: document.getElementById('agenda-new-session-btn'),
        agendaNewTaskBtn: document.getElementById('agenda-new-task-btn'),
        agendaRequestsBtn: document.getElementById('agenda-requests-btn'),
        agendaRequestsBadge: document.getElementById('agenda-requests-badge'),
        agendaWaitlistBtn: document.getElementById('agenda-waitlist-btn'),
        agendaWaitlistBadge: document.getElementById('agenda-waitlist-badge'),
        agendaBlockRangeBtn: document.getElementById('agenda-block-range-btn'),
        agendaGcalMissingBanner: document.getElementById('agenda-gcal-missing-banner'),
        agendaGcalRecoverCreateBtn: document.getElementById('agenda-gcal-recover-create-btn'),
        agendaGcalRecoverPickBtn: document.getElementById('agenda-gcal-recover-pick-btn'),
        agendaConflictsBanner: document.getElementById('agenda-conflicts-banner'),
        agendaCalNav: document.getElementById('agenda-cal-nav'),
        calTodayBtn: document.getElementById('cal-today-btn'),
        calPrevBtn: document.getElementById('cal-prev-btn'),
        calNextBtn: document.getElementById('cal-next-btn'),
        calRangeLabel: document.getElementById('cal-range-label'),
        agendaYearPane: document.getElementById('agenda-year-pane'),
        yearGrid: document.getElementById('year-grid'),
        agendaMonthPane: document.getElementById('agenda-month-pane'),
        monthGrid: document.getElementById('month-grid'),
        monthSelectedDayPanel: document.getElementById('month-selected-day-panel'),
        monthSelectedDayTitle: document.getElementById('month-selected-day-title'),
        monthSelectedDaySub: document.getElementById('month-selected-day-sub'),
        monthSelectedDayHoliday: document.getElementById('month-selected-day-holiday'),
        monthSelectedDayList: document.getElementById('month-selected-day-list'),
        monthSelectedNewBtn: document.getElementById('month-selected-new-btn'),
        monthSelectedNewTaskBtn: document.getElementById('month-selected-new-task-btn'),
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
        refreshPatientsBtn: document.getElementById('refresh-patients-btn'),
        requestsWaBanner: document.getElementById('requests-wa-banner'),
        requestsWaText: document.getElementById('requests-wa-text'),
        requestsWaLink: document.getElementById('requests-wa-link'),
        requestsList: document.getElementById('requests-list'),
        weeklyEditor: document.getElementById('weekly-editor'),
        overridesList: document.getElementById('overrides-list'),
        holidaysYearSelect: document.getElementById('holidays-year-select'),
        holidaysRefreshBtn: document.getElementById('holidays-refresh-btn'),
        holidaysSummary: document.getElementById('holidays-summary'),
        holidaysList: document.getElementById('holidays-list'),
        ovDate: document.getElementById('ov-date'),
        ovType: document.getElementById('ov-type'),
        ovStart: document.getElementById('ov-start'),
        ovStartAmPm: document.getElementById('ov-start-ampm'),
        ovEnd: document.getElementById('ov-end'),
        ovEndAmPm: document.getElementById('ov-end-ampm'),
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
        patientsScrollWrap: document.getElementById('patients-scroll-wrap'),
        patientsTbody: document.getElementById('patients-tbody'),
        patientsPagination: document.getElementById('patients-pagination'),
        patientsPageInfo: document.getElementById('patients-page-info'),
        patientsPrevPage: document.getElementById('patients-prev-page'),
        patientsNextPage: document.getElementById('patients-next-page'),
        patientsEmpty: document.getElementById('patients-empty'),
        newPatientOpenBtn: document.getElementById('new-patient-open-btn'),
        pfBackBtn: document.getElementById('pf-back-btn'),
        pfTitle: document.getElementById('pf-title'),
        pfStatusBadge: document.getElementById('pf-status-badge'),
        pfHeaderNewApptBtn: document.getElementById('pf-header-new-appt-btn'),
        pfIntakeLinkBtn: document.getElementById('pf-intake-link-btn'),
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
        recEvoTemplate: document.getElementById('rec-evo-template'),
        recEvoContent: document.getElementById('rec-evo-content'),
        recEvoCancelBtn: document.getElementById('rec-evo-cancel-btn'),
        recEvoSaveBtn: document.getElementById('rec-evo-save-btn'),
        recEvoList: document.getElementById('rec-evo-list'),
        pdocError: document.getElementById('pdoc-error'),
        pdocTemplate: document.getElementById('pdoc-template'),
        pdocCategory: document.getElementById('pdoc-category'),
        pdocTitle: document.getElementById('pdoc-title'),
        pdocContent: document.getElementById('pdoc-content'),
        pdocPreviewBtn: document.getElementById('pdoc-preview-btn'),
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
        pfFinRespCpf: document.getElementById('pf-fin-resp-cpf'),
        pfClosingBtn: document.getElementById('pf-closing-btn'),
        pfPkgError: document.getElementById('pf-pkg-error'),
        pfPkgList: document.getElementById('pf-pkg-list'),
        pfPkgName: document.getElementById('pf-pkg-name'),
        pfPkgSessions: document.getElementById('pf-pkg-sessions'),
        pfPkgPrice: document.getElementById('pf-pkg-price'),
        pfPkgPaid: document.getElementById('pf-pkg-paid'),
        pfPkgAddBtn: document.getElementById('pf-pkg-add-btn'),
        pfMod: document.getElementById('pf-mod'),
        pfPlan: document.getElementById('pf-plan'),
        pfCustomPrice: document.getElementById('pf-custom-price'),
        pfWaitingList: document.getElementById('pf-waiting-list'),
        pfWaitingListPrefWrap: document.getElementById('pf-waiting-list-pref-wrap'),
        pfWaitingListPref: document.getElementById('pf-waiting-list-pref'),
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
        finClosingBtn: document.getElementById('fin-closing-btn'),
        finReceitaCsvBtn: document.getElementById('fin-receita-csv-btn'),
        finReceitaPdfBtn: document.getElementById('fin-receita-pdf-btn'),
        refreshFinanceBtn: document.getElementById('refresh-finance-btn'),
        finReceived: document.getElementById('fin-received'),
        finPending: document.getElementById('fin-pending'),
        finOverdue: document.getElementById('fin-overdue'),
        finFilterStatus: document.getElementById('fin-filter-status'),
        finExtraFilterPill: document.getElementById('fin-extra-filter-pill'),
        finExtraFilterLabel: document.getElementById('fin-extra-filter-label'),
        finExtraFilterClear: document.getElementById('fin-extra-filter-clear'),
        finScrollWrap: document.getElementById('fin-scroll-wrap'),
        finTbody: document.getElementById('fin-tbody'),
        finEmpty: document.getElementById('fin-empty'),
        settingsForm: document.getElementById('settings-form'),
        cfgNavProfile: document.getElementById('cfg-nav-profile'),
        cfgNavLink: document.getElementById('cfg-nav-link'),
        cfgNavSchedule: document.getElementById('cfg-nav-schedule'),
        cfgNavGcal: document.getElementById('cfg-nav-gcal'),
        cfgNavFinance: document.getElementById('cfg-nav-finance'),
        cfgNavEvoTemplates: document.getElementById('cfg-nav-evo-templates'),
        cfgNavDocuments: document.getElementById('cfg-nav-documents'),
        cfgNavSessions: document.getElementById('cfg-nav-sessions'),
        cfgPaneProfile: document.getElementById('cfg-pane-profile'),
        cfgPaneLink: document.getElementById('cfg-pane-link'),
        cfgPaneSchedule: document.getElementById('cfg-pane-schedule'),
        cfgPaneGcal: document.getElementById('cfg-pane-gcal'),
        cfgPaneFinance: document.getElementById('cfg-pane-finance'),
        cfgPaneEvoTemplates: document.getElementById('cfg-pane-evo-templates'),
        cfgPaneDocuments: document.getElementById('cfg-pane-documents'),
        cfgPaneSessions: document.getElementById('cfg-pane-sessions'),
        settingsFooter: document.getElementById('settings-footer'),
        cfgRevokeOtherSessionsBtn: document.getElementById('cfg-revoke-other-sessions-btn'),
        cfgSessionsMsg: document.getElementById('cfg-sessions-msg'),
        cfgSessionsList: document.getElementById('cfg-sessions-list'),
        evoTplNewBtn: document.getElementById('evo-tpl-new-btn'),
        evoTplList: document.getElementById('evo-tpl-list'),
        docTplNewBtn: document.getElementById('doc-tpl-new-btn'),
        docTplList: document.getElementById('doc-tpl-list'),
        cfgDefaultPrice: document.getElementById('cfg-default-price'),
        cfgPixKeyType: document.getElementById('cfg-pix-key-type'),
        cfgPixKey: document.getElementById('cfg-pix-key'),
        cfgPixName: document.getElementById('cfg-pix-name'),
        cfgPixCity: document.getElementById('cfg-pix-city'),
        cfgChargeNoShow: document.getElementById('cfg-charge-no-show'),
        cfgPublicUrlPreview: document.getElementById('cfg-public-url-preview'),
        cfgCopyLinkBtn: document.getElementById('cfg-copy-link-btn'),
        cfgOpenLinkBtn: document.getElementById('cfg-open-link-btn'),
        cfgName: document.getElementById('cfg-name'),
        cfgCrp: document.getElementById('cfg-crp'),
        cfgHeadline: document.getElementById('cfg-headline'),
        cfgHeadlineCount: document.getElementById('cfg-headline-count'),
        cfgBio: document.getElementById('cfg-bio'),
        cfgBioCount: document.getElementById('cfg-bio-count'),
        cfgPublicEmail: document.getElementById('cfg-public-email'),
        cfgPublicEmailHint: document.getElementById('cfg-public-email-hint'),
        cfgAvatarImg: document.getElementById('cfg-avatar-img'),
        cfgAvatarInitials: document.getElementById('cfg-avatar-initials'),
        cfgAvatarFile: document.getElementById('cfg-avatar-file'),
        cfgAvatarUploadBtn: document.getElementById('cfg-avatar-upload-btn'),
        cfgAvatarRemoveBtn: document.getElementById('cfg-avatar-remove-btn'),
        cfgAvatarModeCustom: document.getElementById('cfg-avatar-mode-custom'),
        cfgAvatarModeGoogle: document.getElementById('cfg-avatar-mode-google'),
        cfgAvatarModeInitials: document.getElementById('cfg-avatar-mode-initials'),
        cfgAvatarStatus: document.getElementById('cfg-avatar-status'),
        cfgPvUrl: document.getElementById('cfg-pv-url'),
        cfgPvAvatar: document.getElementById('cfg-pv-avatar'),
        cfgPvInitials: document.getElementById('cfg-pv-initials'),
        cfgPvName: document.getElementById('cfg-pv-name'),
        cfgPvHeadline: document.getElementById('cfg-pv-headline'),
        cfgPvCrp: document.getElementById('cfg-pv-crp'),
        cfgPvMeta: document.getElementById('cfg-pv-meta'),
        cfgPvBio: document.getElementById('cfg-pv-bio'),
        avatarCropModal: document.getElementById('avatar-crop-modal'),
        avatarCropClose: document.getElementById('avatar-crop-close'),
        avatarCropCancel: document.getElementById('avatar-crop-cancel'),
        avatarCropSave: document.getElementById('avatar-crop-save'),
        avatarCropError: document.getElementById('avatar-crop-error'),
        avatarCropStage: document.getElementById('avatar-crop-stage'),
        avatarCropImg: document.getElementById('avatar-crop-img'),
        avatarCropZoom: document.getElementById('avatar-crop-zoom'),
        avatarCropZoomVal: document.getElementById('avatar-crop-zoom-val'),
        cfgPhone: document.getElementById('cfg-phone'),
        cfgSlug: document.getElementById('cfg-slug'),
        cfgSlugError: document.getElementById('cfg-slug-error'),
        cfgDuration: document.getElementById('cfg-duration'),
        cfgBuffer: document.getElementById('cfg-buffer'),
        cfgAdvance: document.getElementById('cfg-advance'),
        cfgWindow: document.getElementById('cfg-window'),
        cfgUntil: document.getElementById('cfg-until'),
        cfgTimeFormat: document.getElementById('cfg-time-format'),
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
        cfgGcalMissingBanner: document.getElementById('cfg-gcal-missing-banner'),
        cfgGcalRecoverCreateBtn: document.getElementById('cfg-gcal-recover-create-btn'),
        cfgGcalRecoverPickBtn: document.getElementById('cfg-gcal-recover-pick-btn'),
        cfgGcalCurrentColorDot: document.getElementById('cfg-gcal-current-color-dot'),
        cfgGcalId: document.getElementById('cfg-gcal-id'),
        cfgGcalColorEditor: document.getElementById('cfg-gcal-color-editor'),
        cfgGcalColorMsg: document.getElementById('cfg-gcal-color-msg'),
        cfgGcalDedicatedMsg: document.getElementById('cfg-gcal-dedicated-msg'),
        cfgGcalNewName: document.getElementById('cfg-gcal-new-name'),
        cfgGcalCreateDedicatedBtn: document.getElementById('cfg-gcal-create-dedicated-btn'),
        agendaMoveConfirmModal: document.getElementById('agenda-move-confirm-modal'),
        amcModalTitle: document.getElementById('amc-modal-title'),
        amcClose: document.getElementById('amc-close'),
        amcError: document.getElementById('amc-error'),
        amcItemTitle: document.getElementById('amc-item-title'),
        amcFromLabel: document.getElementById('amc-from-label'),
        amcToLabel: document.getElementById('amc-to-label'),
        amcGcalNote: document.getElementById('amc-gcal-note'),
        amcCancelBtn: document.getElementById('amc-cancel-btn'),
        amcConfirmBtn: document.getElementById('amc-confirm-btn'),
        agendaContextMenu: document.getElementById('agenda-context-menu'),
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
        adSummary: document.getElementById('ad-summary'),
        adPresession: document.getElementById('ad-presession'),
        adBody: document.getElementById('ad-body'),
        adTranscriptToggle: document.getElementById('ad-transcript-toggle'),
        adTranscriptBadge: document.getElementById('ad-transcript-badge'),
        adTranscriptPanel: document.getElementById('ad-transcript-panel'),
        adTranscriptUploadBtn: document.getElementById('ad-transcript-upload-btn'),
        adTranscriptFile: document.getElementById('ad-transcript-file'),
        adTranscriptInput: document.getElementById('ad-transcript-input'),
        adTranscriptMsg: document.getElementById('ad-transcript-msg'),
        adTranscriptSaveBtn: document.getElementById('ad-transcript-save-btn'),
        adTranscriptToEvoBtn: document.getElementById('ad-transcript-to-evo-btn'),
        agendaItemModal: document.getElementById('agenda-item-modal'),
        aiModalTitle: document.getElementById('ai-modal-title'),
        aiClose: document.getElementById('ai-close'),
        aiError: document.getElementById('ai-error'),
        aiForm: document.getElementById('ai-form'),
        aiTitle: document.getElementById('ai-title'),
        aiCategory: document.getElementById('ai-category'),
        aiDate: document.getElementById('ai-date'),
        aiAllDay: document.getElementById('ai-all-day'),
        aiTimesRow: document.getElementById('ai-times-row'),
        aiStart: document.getElementById('ai-start'),
        aiStartAmPm: document.getElementById('ai-start-ampm'),
        aiEnd: document.getElementById('ai-end'),
        aiEndAmPm: document.getElementById('ai-end-ampm'),
        aiBlocksAvailability: document.getElementById('ai-blocks-availability'),
        aiPatient: document.getElementById('ai-patient'),
        aiNotes: document.getElementById('ai-notes'),
        aiToggleCompleteBtn: document.getElementById('ai-toggle-complete-btn'),
        aiDeleteBtn: document.getElementById('ai-delete-btn'),
        aiCancelBtn: document.getElementById('ai-cancel-btn'),
        aiSaveBtn: document.getElementById('ai-save-btn'),
        rescheduleModal: document.getElementById('reschedule-modal'),
        rsClose: document.getElementById('rs-close'),
        rsError: document.getElementById('rs-error'),
        rsSummary: document.getElementById('rs-summary'),
        rsForm: document.getElementById('rs-form'),
        rsDate: document.getElementById('rs-date'),
        rsStart: document.getElementById('rs-start'),
        rsStartAmPm: document.getElementById('rs-start-ampm'),
        rsEnd: document.getElementById('rs-end'),
        rsEndAmPm: document.getElementById('rs-end-ampm'),
        rsScopeWrap: document.getElementById('rs-scope-wrap'),
        rsScopeSingle: document.getElementById('rs-scope-single'),
        rsScopeFuture: document.getElementById('rs-scope-future'),
        rsCancelBtn: document.getElementById('rs-cancel-btn'),
        rsSaveBtn: document.getElementById('rs-save-btn'),
        blockRangeModal: document.getElementById('block-range-modal'),
        brClose: document.getElementById('br-close'),
        brError: document.getElementById('br-error'),
        brForm: document.getElementById('br-form'),
        brStartDate: document.getElementById('br-start-date'),
        brEndDate: document.getElementById('br-end-date'),
        brReason: document.getElementById('br-reason'),
        brImpactBox: document.getElementById('br-impact-box'),
        brImpactList: document.getElementById('br-impact-list'),
        brCancelBtn: document.getElementById('br-cancel-btn'),
        brSubmitBtn: document.getElementById('br-submit-btn'),
        blockEditModal: document.getElementById('block-edit-modal'),
        beModalTitle: document.getElementById('be-modal-title'),
        beClose: document.getElementById('be-close'),
        beError: document.getElementById('be-error'),
        beForm: document.getElementById('be-form'),
        beDate: document.getElementById('be-date'),
        beAllDay: document.getElementById('be-all-day'),
        beTimeRow: document.getElementById('be-time-row'),
        beStart: document.getElementById('be-start'),
        beStartAmPm: document.getElementById('be-start-ampm'),
        beEnd: document.getElementById('be-end'),
        beEndAmPm: document.getElementById('be-end-ampm'),
        beReason: document.getElementById('be-reason'),
        beFitBtn: document.getElementById('be-fit-btn'),
        beDeleteBtn: document.getElementById('be-delete-btn'),
        beCancelBtn: document.getElementById('be-cancel-btn'),
        beSaveBtn: document.getElementById('be-save-btn'),
        waitlistModal: document.getElementById('waitlist-modal'),
        wlClose: document.getElementById('wl-close'),
        wlBody: document.getElementById('wl-body'),
        slotQuickMenu: document.getElementById('slot-quick-menu'),
        sqLabel: document.getElementById('sq-label'),
        sqSessionBtn: document.getElementById('sq-session-btn'),
        sqTaskBtn: document.getElementById('sq-task-btn'),
        sqBlockBtn: document.getElementById('sq-block-btn'),
        sqCancelBtn: document.getElementById('sq-cancel-btn'),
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
        receiptPrintable: document.getElementById('receipt-printable'),
        rcLhHeader: document.getElementById('rc-lh-header'),
        rcDefaultHeader: document.getElementById('rc-default-header'),
        rcTitleBar: document.getElementById('rc-title-bar'),
        rcLhSignature: document.getElementById('rc-lh-signature'),
        rcLhFooter: document.getElementById('rc-lh-footer'),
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
        dvModalHeading: document.getElementById('dv-modal-heading'),
        dvModalSub: document.getElementById('dv-modal-sub'),
        dvWarningsBar: document.getElementById('dv-warnings-bar'),
        dvClose: document.getElementById('dv-close'),
        dvSheet: document.getElementById('dv-sheet'),
        dvLhWatermark: document.getElementById('dv-lh-watermark'),
        dvLhHeader: document.getElementById('dv-lh-header'),
        dvProfName: document.getElementById('dv-prof-name'),
        dvProfCrp: document.getElementById('dv-prof-crp'),
        dvDocTitle: document.getElementById('dv-doc-title'),
        dvDocCat: document.getElementById('dv-doc-cat'),
        dvDocBody: document.getElementById('dv-doc-body'),
        dvIssuedDate: document.getElementById('dv-issued-date'),
        dvSignImgWrap: document.getElementById('dv-sign-img-wrap'),
        dvSignImg: document.getElementById('dv-sign-img'),
        dvSignSpace: document.getElementById('dv-sign-space'),
        dvSignName: document.getElementById('dv-sign-name'),
        dvSignCrp: document.getElementById('dv-sign-crp'),
        dvLhFooterWrap: document.getElementById('dv-lh-footer-wrap'),
        dvLhFooter: document.getElementById('dv-lh-footer'),
        dvPrintBtn: document.getElementById('dv-print-btn'),
        dvIssueSaveBtn: document.getElementById('dv-issue-save-btn'),
        letterheadPrintModal: document.getElementById('letterhead-print-modal'),
        lpmTitle: document.getElementById('lpm-title'),
        lpmClose: document.getElementById('lpm-close'),
        lpmCancelBtn: document.getElementById('lpm-cancel-btn'),
        lpmPrintBtn: document.getElementById('lpm-print-btn'),
        lpmSheetHost: document.getElementById('lpm-sheet-host'),
        recEvoPrintAllBtn: document.getElementById('rec-evo-print-all-btn'),
        lhError: document.getElementById('lh-error'),
        lhOk: document.getElementById('lh-ok'),
        lhShowLogo: document.getElementById('lh-show-logo'),
        lhShowWatermark: document.getElementById('lh-show-watermark'),
        lhShowSignature: document.getElementById('lh-show-signature'),
        lhApplyReceipts: document.getElementById('lh-apply-receipts'),
        lhLogoPreviewImg: document.getElementById('lh-logo-preview-img'),
        lhLogoEmpty: document.getElementById('lh-logo-empty'),
        lhLogoFile: document.getElementById('lh-logo-file'),
        lhLogoUploadBtn: document.getElementById('lh-logo-upload-btn'),
        lhLogoRemoveBtn: document.getElementById('lh-logo-remove-btn'),
        lhSigPreviewImg: document.getElementById('lh-sig-preview-img'),
        lhSigEmpty: document.getElementById('lh-sig-empty'),
        lhSigFile: document.getElementById('lh-sig-file'),
        lhSigUploadBtn: document.getElementById('lh-sig-upload-btn'),
        lhSigRemoveBtn: document.getElementById('lh-sig-remove-btn'),
        lhHeaderName: document.getElementById('lh-header-name'),
        lhHeaderCrp: document.getElementById('lh-header-crp'),
        lhHeaderSpecialty: document.getElementById('lh-header-specialty'),
        lhHeaderContact: document.getElementById('lh-header-contact'),
        lhHeaderAddress: document.getElementById('lh-header-address'),
        lhFooterText: document.getElementById('lh-footer-text'),
        lhFooterCount: document.getElementById('lh-footer-count'),
        lhSaveBtn: document.getElementById('lh-save-btn'),
        lhTestPrintBtn: document.getElementById('lh-test-print-btn'),
        lhA4Preview: document.getElementById('lh-a4-preview'),
        ptbrCalBackdrop: document.getElementById('ptbr-cal-backdrop'),
        ptbrCalPopover: document.getElementById('ptbr-cal-popover'),
        calPopPrev: document.getElementById('cal-pop-prev'),
        calPopMonth: document.getElementById('cal-pop-month'),
        calPopYear: document.getElementById('cal-pop-year'),
        calPopNext: document.getElementById('cal-pop-next'),
        calPopGrid: document.getElementById('cal-pop-grid'),
        calPopClear: document.getElementById('cal-pop-clear'),
        calPopToday: document.getElementById('cal-pop-today'),
        calPopClose: document.getElementById('cal-pop-close'),
        intakeLinkModal: document.getElementById('intake-link-modal'),
        ilClose: document.getElementById('il-close'),
        ilError: document.getElementById('il-error'),
        ilExpires: document.getElementById('il-expires'),
        ilUrl: document.getElementById('il-url'),
        ilCopyBtn: document.getElementById('il-copy-btn'),
        ilWaBtn: document.getElementById('il-wa-btn'),
        monthlyClosingModal: document.getElementById('monthly-closing-modal'),
        mcClose: document.getElementById('mc-close'),
        mcError: document.getElementById('mc-error'),
        mcSuccess: document.getElementById('mc-success'),
        mcPatient: document.getElementById('mc-patient'),
        mcMonthSelect: document.getElementById('mc-month-select'),
        mcYearSelect: document.getElementById('mc-year-select'),
        mcIncludeNoshow: document.getElementById('mc-include-noshow'),
        mcGenerateBtn: document.getElementById('mc-generate-btn'),
        mcResult: document.getElementById('mc-result'),
        mcSummary: document.getElementById('mc-summary'),
        mcQrImg: document.getElementById('mc-qr-img'),
        mcBrcode: document.getElementById('mc-brcode'),
        mcCopyBtn: document.getElementById('mc-copy-btn'),
        mcWaBtn: document.getElementById('mc-wa-btn'),
        mcPayAllBtn: document.getElementById('mc-pay-all-btn'),
        evoTplModal: document.getElementById('evo-tpl-modal'),
        etplClose: document.getElementById('etpl-close'),
        etplModalTitle: document.getElementById('etpl-modal-title'),
        etplError: document.getElementById('etpl-error'),
        etplTitle: document.getElementById('etpl-title'),
        etplCategory: document.getElementById('etpl-category'),
        etplBody: document.getElementById('etpl-body'),
        etplCancelBtn: document.getElementById('etpl-cancel-btn'),
        etplSaveBtn: document.getElementById('etpl-save-btn')
      };

      function formatCep(raw) {
        var digits = String(raw || '').replace(/\D/g, '').slice(0, 8);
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
      bindCpfMask(el.pfFinRespCpf);
      bindCurrencyMask(el.cfgDefaultPrice);
      bindCurrencyMask(el.pfCustomPrice);
      bindCurrencyMask(el.ncPrice);
      bindCurrencyMask(el.pfPkgPrice);
      el.pfZip.addEventListener('input', function () {
        el.pfZip.value = formatCep(el.pfZip.value);
        if (el.pfZip.value.replace(/\D/g, '').length === 8) {
          lookupViaCep(true);
        }
      });

      /* ---------- Calendário Popover PT-BR ---------- */
      function initPickerSelects() {
        if (el.calPopMonth && el.calPopMonth.options.length === 0) {
          MONTHS_PT.forEach(function (label, idx) {
            var opt = document.createElement('option');
            opt.value = String(idx + 1);
            opt.textContent = label;
            el.calPopMonth.appendChild(opt);
          });
        }
        if (el.calPopYear && el.calPopYear.options.length === 0) {
          var maxYear = new Date().getFullYear() + 10;
          for (var y = maxYear; y >= 1900; y -= 1) {
            var yOpt = document.createElement('option');
            yOpt.value = String(y);
            yOpt.textContent = String(y);
            el.calPopYear.appendChild(yOpt);
          }
        }
      }
      initPickerSelects();

      function isMobilePickerViewport() {
        return window.innerWidth <= 768;
      }

      function ensureBodyOverlayMount(node) {
        if (node && document.body && node.parentNode !== document.body) {
          document.body.appendChild(node);
        }
      }

      function renderPickerPopover(animateMonth) {
        if (!state.pickerTarget) return;
        var monthIso = state.pickerMonthIso || getLocalTodayIso().slice(0, 7);
        var parts = monthIso.split('-');
        var year = Number(parts[0]);
        var month = Number(parts[1]);
        if (el.calPopMonth) el.calPopMonth.value = String(month);
        if (el.calPopYear) {
          if (!Array.from(el.calPopYear.options).some(function (o) { return Number(o.value) === year; })) {
            var extraOpt = document.createElement('option');
            extraOpt.value = String(year);
            extraOpt.textContent = String(year);
            el.calPopYear.appendChild(extraOpt);
          }
          el.calPopYear.value = String(year);
        }

        var selectedIso = getDateIso(state.pickerTarget);
        var todayIso = getLocalTodayIso();
        var minIso = state.pickerTarget.dataset.minIso || '';

        var firstDay = new Date(Date.UTC(year, month - 1, 1));
        var startOffset = firstDay.getUTCDay(); // 0=Dom .. 6=Sab
        var gridStart = addDaysIso(monthIso + '-01', -startOffset);

        if (animateMonth && el.calPopGrid && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          el.calPopGrid.classList.remove('is-month-fade');
          void el.calPopGrid.offsetWidth;
          el.calPopGrid.classList.add('is-month-fade');
        }

        el.calPopGrid.textContent = '';
        for (var i = 0; i < 42; i += 1) {
          (function (iso) {
            var isOther = iso.slice(0, 7) !== monthIso;
            var holiday = getHolidayForDate(iso);
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ptbr-cal-day' +
              (isOther ? ' other' : '') +
              (iso === todayIso ? ' today' : '') +
              (holiday ? (holiday.isOpen ? ' holiday-open' : ' holiday-blocked') : '') +
              (iso === selectedIso ? ' selected' : '');
            btn.textContent = String(Number(iso.slice(8, 10)));
            if (holiday) {
              btn.title = 'Feriado: ' + holiday.name + ' • ' + (holiday.isOpen ? 'Aberto para atendimento' : 'Bloqueado');
            }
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

        if (state.holidaysByYear[year] === undefined) {
          ensureHolidaysLoadedForYears([year], false).then(function () {
            if (isOverlayOpen(el.ptbrCalPopover) && state.pickerTarget) {
              renderPickerPopover(false);
            }
          }).catch(function () {});
        }
      }

      function positionPickerPopover() {
        if (!el.ptbrCalPopover || !state.pickerTarget) return false;
        ensureBodyOverlayMount(el.ptbrCalBackdrop);
        ensureBodyOverlayMount(el.ptbrCalPopover);

        if (isMobilePickerViewport()) {
          el.ptbrCalPopover.classList.remove('is-flipped');
          el.ptbrCalPopover.style.top = '';
          el.ptbrCalPopover.style.left = '';
          el.ptbrCalPopover.style.transformOrigin = 'bottom center';
          if (el.ptbrCalBackdrop) openOverlay(el.ptbrCalBackdrop);
          return true;
        }

        if (el.ptbrCalBackdrop) closeOverlay(el.ptbrCalBackdrop, true);
        var anchor = state.pickerTarget.closest('.date-field-wrap') || state.pickerTarget;
        if (window.VernaMotion && typeof window.VernaMotion.positionAnchoredPopover === 'function') {
          return window.VernaMotion.positionAnchoredPopover(el.ptbrCalPopover, anchor, {
            margin: 12,
            gap: 6,
            fallbackWidth: 296,
            fallbackHeight: 340
          });
        }
        var rect = anchor.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) {
          return false;
        }
        var popW = el.ptbrCalPopover.offsetWidth || 296;
        var popH = el.ptbrCalPopover.offsetHeight || 340;
        var margin = 12;
        var gap = 6;
        var spaceBelow = window.innerHeight - rect.bottom - margin;
        var spaceAbove = rect.top - margin;
        var flipVertical = spaceBelow < popH + gap && spaceAbove > spaceBelow;
        var rawTop = flipVertical ? rect.top - popH - gap : rect.bottom + gap;
        var maxTop = Math.max(margin, window.innerHeight - popH - margin);
        var clampedTop = Math.round(Math.min(maxTop, Math.max(margin, rawTop)));
        var maxLeft = Math.max(margin, window.innerWidth - popW - margin);
        var clampedLeft = Math.round(Math.min(maxLeft, Math.max(margin, rect.left)));

        el.ptbrCalPopover.classList.toggle('is-flipped', flipVertical);
        var originX = rect.left > maxLeft ? 'right' : 'left';
        el.ptbrCalPopover.style.transformOrigin = (flipVertical ? 'bottom ' : 'top ') + originX;
        el.ptbrCalPopover.style.top = clampedTop + 'px';
        el.ptbrCalPopover.style.left = clampedLeft + 'px';
        return true;
      }

      function openPickerPopover(inputEl) {
        if (!inputEl) return;
        state.pickerTarget = inputEl;
        if (isMobilePickerViewport()) {
          if (typeof inputEl.blur === 'function') inputEl.blur();
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
        }
        var currentIso = getDateIso(inputEl);
        state.pickerMonthIso = (currentIso || getLocalTodayIso()).slice(0, 7);
        renderPickerPopover(false);
        openOverlay(el.ptbrCalPopover);
        positionPickerPopover();
        if (typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(function () {
            if (isOverlayOpen(el.ptbrCalPopover) && state.pickerTarget === inputEl) {
              positionPickerPopover();
            }
          });
        }
      }

      function closePickerPopover() {
        closeOverlay(el.ptbrCalPopover);
        if (el.ptbrCalBackdrop) closeOverlay(el.ptbrCalBackdrop);
        state.pickerTarget = null;
      }

      function attachPtBrDateInput(inputEl, minIso) {
        if (!inputEl) return;
        if (minIso) inputEl.dataset.minIso = minIso;
        inputEl.addEventListener('input', function () {
          var d = String(inputEl.value || '').replace(/\D/g, '').slice(0, 8);
          if (d.length <= 2) {
            inputEl.value = d;
          } else if (d.length <= 4) {
            inputEl.value = d.slice(0, 2) + '/' + d.slice(2);
          } else {
            inputEl.value = d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4);
          }
          var parsed = brToIso(inputEl.value);
          inputEl.dataset.iso = parsed;
          if (parsed && isOverlayOpen(el.ptbrCalPopover) && state.pickerTarget === inputEl) {
            state.pickerMonthIso = parsed.slice(0, 7);
            renderPickerPopover(false);
          }
          if (parsed || d.length === 0) {
            inputEl.dispatchEvent(new Event('change'));
          }
        });
        inputEl.addEventListener('keydown', function (ev) {
          if (ev.altKey && ev.key === 'ArrowDown') {
            ev.preventDefault();
            openPickerPopover(inputEl);
            return;
          }
          if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
          var allowed = ['Backspace', 'Delete', 'Tab', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
          if (allowed.indexOf(ev.key) !== -1) return;
          if (/^[0-9/]$/.test(ev.key)) return;
          ev.preventDefault();
        });
      }

      [el.ncDate, el.ovDate, el.filterFrom, el.filterTo, el.cfgUntil, el.pfBirth, el.recEvoDate, el.aiDate, el.rsDate, el.brStartDate, el.brEndDate, el.beDate].forEach(function (inp) {
        attachPtBrDateInput(inp);
      });

      if (el.calPopMonth) {
        el.calPopMonth.addEventListener('change', function (ev) {
          ev.stopPropagation();
          var curParts = (state.pickerMonthIso || getLocalTodayIso().slice(0, 7)).split('-');
          var yr = el.calPopYear ? el.calPopYear.value : curParts[0];
          state.pickerMonthIso = yr + '-' + String(Number(el.calPopMonth.value)).padStart(2, '0');
          renderPickerPopover(true);
        });
      }
      if (el.calPopYear) {
        el.calPopYear.addEventListener('change', function (ev) {
          ev.stopPropagation();
          var curParts = (state.pickerMonthIso || getLocalTodayIso().slice(0, 7)).split('-');
          var mo = el.calPopMonth ? String(Number(el.calPopMonth.value)).padStart(2, '0') : curParts[1];
          state.pickerMonthIso = el.calPopYear.value + '-' + mo;
          renderPickerPopover(true);
        });
      }

      document.querySelectorAll('[data-date-btn]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var targetId = btn.getAttribute('data-date-btn');
          var targetEl = document.getElementById(targetId);
          if (!targetEl) return;
          if (isOverlayOpen(el.ptbrCalPopover) && state.pickerTarget === targetEl) {
            closePickerPopover();
          } else {
            openPickerPopover(targetEl);
          }
        });
      });

      el.calPopPrev.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.pickerMonthIso = addMonthsIso(state.pickerMonthIso, -1);
        renderPickerPopover(true);
        if (window.VernaMotion && typeof window.VernaMotion.animateDirectionalSwap === 'function') {
          window.VernaMotion.animateDirectionalSwap(el.calPopGrid, 'prev');
        }
      });
      el.calPopNext.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.pickerMonthIso = addMonthsIso(state.pickerMonthIso, 1);
        renderPickerPopover(true);
        if (window.VernaMotion && typeof window.VernaMotion.animateDirectionalSwap === 'function') {
          window.VernaMotion.animateDirectionalSwap(el.calPopGrid, 'next');
        }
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
      if (el.calPopClose) {
        el.calPopClose.addEventListener('click', function (ev) {
          ev.stopPropagation();
          closePickerPopover();
        });
      }
      if (el.ptbrCalBackdrop) {
        el.ptbrCalBackdrop.addEventListener('click', function (ev) {
          ev.stopPropagation();
          closePickerPopover();
        });
      }
      document.addEventListener('click', function (ev) {
        if (!isOverlayOpen(el.ptbrCalPopover)) return;
        if (el.ptbrCalPopover.contains(ev.target)) return;
        if (state.pickerTarget && (ev.target === state.pickerTarget || ev.target.closest('.date-field-wrap'))) return;
        closePickerPopover();
      });
      window.addEventListener('resize', function () {
        closeAgendaContextMenu();
        if (isOverlayOpen(el.ptbrCalPopover) && state.pickerTarget) {
          positionPickerPopover();
        }
        if (isOverlayOpen(el.agendaFiltersPopover)) {
          positionAgendaFiltersPopover();
        }
        if (isOverlayOpen(el.agendaDayOptsPopover)) {
          positionAgendaDayOptsPopover();
        }
      });
      window.addEventListener('scroll', function (ev) {
        if (isOverlayOpen(el.agendaContextMenu) && (!ev || !ev.target || !el.agendaContextMenu.contains(ev.target))) {
          closeAgendaContextMenu();
        }
        if (!isOverlayOpen(el.ptbrCalPopover) || isMobilePickerViewport()) return;
        if (ev && ev.target && el.ptbrCalPopover.contains(ev.target)) return;
        if (!positionPickerPopover()) {
          closePickerPopover();
        }
      }, true);

      /* ---------- Alertas & API ---------- */
      function showAlert(msg, kind) {
        if (window.VernaMotion && typeof window.VernaMotion.showAlert === 'function') {
          window.VernaMotion.showAlert(el.globalAlert, msg, kind);
          return;
        }
        if (!msg) {
          el.globalAlert.textContent = '';
          el.globalAlert.className = 'alert';
          return;
        }
        el.globalAlert.textContent = msg;
        var cls = kind === 'ok' ? 'alert-ok' : (kind === 'warn' ? 'alert-warn' : 'alert-error');
        el.globalAlert.className = 'alert visible ' + cls;
      }

      function showBoxError(box, msg) {
        if (window.VernaMotion && typeof window.VernaMotion.showBoxError === 'function') {
          window.VernaMotion.showBoxError(box, msg);
          return;
        }
        if (!msg) {
          box.textContent = '';
          box.classList.remove('visible');
          return;
        }
        box.textContent = msg;
        box.classList.add('visible');
      }

      function setMetricDisplay(node, valueText) {
        if (!node) return;
        if (window.VernaMotion && typeof window.VernaMotion.animateMetricValue === 'function') {
          window.VernaMotion.animateMetricValue(node, valueText);
          return;
        }
        node.textContent = String(valueText == null ? '' : valueText);
      }

      function setActionButtonBusy(btn, busy, loadingLabel, options) {
        if (!btn) return;
        if (window.VernaMotion && typeof window.VernaMotion.setButtonBusy === 'function') {
          window.VernaMotion.setButtonBusy(btn, busy, loadingLabel, options);
          return;
        }
        btn.disabled = Boolean(busy);
        if (busy) {
          btn.setAttribute('aria-busy', 'true');
          if (loadingLabel) btn.textContent = loadingLabel;
        } else {
          btn.removeAttribute('aria-busy');
        }
      }

      var PANEL_CACHE_TTL_MS = 45000;
      var PANEL_CACHE_MAX_ENTRIES = 80;
      var AGENDA_WINDOW_CACHE_PREFIX = 'agenda-window:';
      var AGENDA_WINDOW_STALE_MS = 60000;
      var AGENDA_WINDOW_MAX_MS = 300000;
      var SKELETON_DELAY_MS = 150;
      var SKELETON_MIN_SHOW_MS = 220;

      function scheduleSmartSkeleton(container, renderFn, delayMs) {
        var waitMs = typeof delayMs === 'number' ? delayMs : SKELETON_DELAY_MS;
        if (window.VernaMotion && typeof window.VernaMotion.scheduleSkeleton === 'function') {
          return window.VernaMotion.scheduleSkeleton(container, renderFn, waitMs);
        }
        var shownAt = 0;
        var cancelled = false;
        var timer = typeof renderFn === 'function'
          ? setTimeout(function () {
              timer = null;
              if (cancelled) return;
              shownAt = Date.now();
              renderFn();
            }, waitMs)
          : null;
        return {
          cancel: function () {
            cancelled = true;
            if (timer) {
              clearTimeout(timer);
              timer = null;
            }
          },
          wasShown: function () { return shownAt > 0; },
          waitMinDisplay: function (minMs) {
            if (!shownAt) return Promise.resolve();
            var remaining = (typeof minMs === 'number' ? minMs : SKELETON_MIN_SHOW_MS) - (Date.now() - shownAt);
            if (remaining <= 0) return Promise.resolve();
            return new Promise(function (resolve) { setTimeout(resolve, remaining); });
          }
        };
      }
      var panelMemoryCache = new Map();
      var panelInFlightGet = new Map();

      function isOverlayOpen(node) {
        if (window.VernaMotion && typeof window.VernaMotion.isOverlayOpen === 'function') {
          return window.VernaMotion.isOverlayOpen(node);
        }
        return Boolean(node && node.classList && !node.classList.contains('hidden') && !node._overlayClosing);
      }

      function openOverlay(node) {
        if (window.VernaMotion && typeof window.VernaMotion.openOverlay === 'function') {
          window.VernaMotion.openOverlay(node);
          return;
        }
        if (!node || !node.classList) return;
        if (node._overlayCloseTimer) {
          clearTimeout(node._overlayCloseTimer);
          node._overlayCloseTimer = null;
        }
        if (node._overlayEndHandler) {
          node.removeEventListener('transitionend', node._overlayEndHandler);
          node._overlayEndHandler = null;
        }
        node._overlayClosing = false;
        if (!node.classList.contains('hidden') && node.classList.contains('is-open')) return;
        node.classList.remove('hidden');
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          node.classList.add('is-open');
          return;
        }
        void node.offsetWidth;
        var raf = typeof window.requestAnimationFrame === 'function'
          ? window.requestAnimationFrame
          : function (cb) { return setTimeout(cb, 0); };
        raf(function () {
          if (node._overlayClosing || node.classList.contains('hidden')) return;
          raf(function () {
            if (node._overlayClosing || node.classList.contains('hidden')) return;
            node.classList.add('is-open');
          });
        });
      }

      function closeOverlay(node, immediate) {
        if (window.VernaMotion && typeof window.VernaMotion.closeOverlay === 'function') {
          window.VernaMotion.closeOverlay(node, immediate);
          return;
        }
        if (!node || !node.classList) return;
        if (node._overlayCloseTimer) {
          clearTimeout(node._overlayCloseTimer);
          node._overlayCloseTimer = null;
        }
        if (node._overlayEndHandler) {
          node.removeEventListener('transitionend', node._overlayEndHandler);
          node._overlayEndHandler = null;
        }
        if (node.classList.contains('hidden')) {
          node.classList.remove('is-open');
          node._overlayClosing = false;
          return;
        }
        if (immediate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          node._overlayClosing = false;
          node.classList.remove('is-open');
          node.classList.add('hidden');
          return;
        }
        node._overlayClosing = true;
        node.classList.remove('is-open');
        var finalized = false;
        function finalizeOverlayClose() {
          if (finalized) return;
          finalized = true;
          if (node._overlayCloseTimer) {
            clearTimeout(node._overlayCloseTimer);
            node._overlayCloseTimer = null;
          }
          if (node._overlayEndHandler) {
            node.removeEventListener('transitionend', node._overlayEndHandler);
            node._overlayEndHandler = null;
          }
          if (!node._overlayClosing) return;
          node._overlayClosing = false;
          node.classList.add('hidden');
        }
        node._overlayEndHandler = function (ev) {
          if (ev && ev.target !== node) return;
          finalizeOverlayClose();
        };
        node.addEventListener('transitionend', node._overlayEndHandler);
        node._overlayCloseTimer = setTimeout(finalizeOverlayClose, 260);
      }

      function animateSectionEnter(container, staggerSelector) {
        var extraOpts = arguments.length > 2 ? arguments[2] : null;
        if (!container || !container.classList) return;
        if (extraOpts && extraOpts.source === 'swr') return;
        if (state.agendaDragInProgress && el.agendaLayout && (container === el.agendaLayout || (typeof container.closest === 'function' && container.closest('#agenda-layout')))) {
          return;
        }
        if (window.VernaMotion && typeof window.VernaMotion.animateSectionEnter === 'function') {
          window.VernaMotion.animateSectionEnter(container, staggerSelector, extraOpts || undefined);
          return;
        }
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (container._enterTimer) {
          clearTimeout(container._enterTimer);
          container._enterTimer = null;
        }
        container.classList.remove('ui-enter', 'content-enter-active', 'content-reveal');
        if (typeof container.querySelectorAll === 'function') {
          container.querySelectorAll('.ui-enter-item, .stagger-enter-item').forEach(function (prevEl) {
            prevEl.classList.remove('ui-enter-item', 'stagger-enter-item');
            prevEl.style.removeProperty('--stagger-delay');
          });
        }
        var targetItems = [];
        if (staggerSelector && typeof container.querySelectorAll === 'function') {
          var rawItems = container.querySelectorAll(staggerSelector);
          for (var i = 0; i < rawItems.length && targetItems.length < 5; i += 1) {
            var cand = rawItems[i];
            if (cand && !cand.classList.contains('hidden')) {
              targetItems.push(cand);
            }
          }
        }
        void container.offsetWidth;
        var raf = typeof window.requestAnimationFrame === 'function'
          ? window.requestAnimationFrame
          : function (cb) { return setTimeout(cb, 0); };
        raf(function () {
          if (targetItems.length > 0) {
            for (var j = 0; j < targetItems.length; j += 1) {
              targetItems[j].style.setProperty('--stagger-delay', (j * 30) + 'ms');
              targetItems[j].classList.add('ui-enter-item');
            }
          } else {
            container.classList.add('ui-enter');
          }
          container._enterTimer = setTimeout(function () {
            container.classList.remove('ui-enter', 'content-enter-active');
            for (var k = 0; k < targetItems.length; k += 1) {
              targetItems[k].classList.remove('ui-enter-item', 'stagger-enter-item');
              targetItems[k].style.removeProperty('--stagger-delay');
            }
            container._enterTimer = null;
          }, 430);
        });
      }

      function animateContentEnter(container, staggerSelector) {
        return animateSectionEnter(container, staggerSelector);
      }

      function triggerContentReveal(targetEl, staggerSelector, revealOpts) {
        animateSectionEnter(targetEl, staggerSelector, revealOpts || { source: 'skeleton' });
      }

      function stableJsonFingerprint(value) {
        var raw = JSON.stringify(value) || '';
        var h = 2166136261;
        for (var i = 0; i < raw.length; i += 1) {
          h ^= raw.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return raw.length + ':' + (h >>> 0).toString(36);
      }

      function clearPanelMemoryCache(prefix) {
        if (!prefix) {
          panelMemoryCache.clear();
          panelInFlightGet.clear();
          return;
        }
        panelMemoryCache.forEach(function (_v, key) {
          if (key.indexOf(prefix) === 0) panelMemoryCache.delete(key);
        });
        panelInFlightGet.forEach(function (_v, key) {
          if (key.indexOf(prefix) === 0) panelInFlightGet.delete(key);
        });
      }

      function getCachedEntry(key, customTtlMs) {
        var entry = panelMemoryCache.get(key);
        if (!entry) return null;
        var ttl = typeof customTtlMs === 'number' ? customTtlMs : PANEL_CACHE_TTL_MS;
        if (Date.now() - entry.updatedAt > ttl) {
          panelMemoryCache.delete(key);
          return null;
        }
        return entry;
      }

      function computeAgendaWindowRange(fromIso, toIso) {
        var normFrom = String(fromIso || getLocalTodayIso()).slice(0, 10);
        var normTo = String(toIso || normFrom).slice(0, 10);
        if (normTo < normFrom) normTo = normFrom;
        var monthStart = normFrom.slice(0, 7) + '-01';
        var toParts = normTo.split('-');
        var endYear = Number(toParts[0]);
        var endMonth = Number(toParts[1]);
        var lastDayNum = new Date(Date.UTC(endYear, endMonth, 0)).getUTCDate();
        var monthEnd = normTo.slice(0, 7) + '-' + String(lastDayNum).padStart(2, '0');
        return {
          from: addDaysIso(monthStart, -7),
          to: addDaysIso(monthEnd, 7)
        };
      }

      function findCoveringAgendaWindowEntry(fromIso, toIso) {
        var normFrom = String(fromIso || '').slice(0, 10);
        var normTo = String(toIso || normFrom).slice(0, 10);
        var now = Date.now();
        var best = null;
        panelMemoryCache.forEach(function (entry, key) {
          if (key.indexOf(AGENDA_WINDOW_CACHE_PREFIX) !== 0) return;
          if (!entry || !entry.data) return;
          if (now - entry.updatedAt > AGENDA_WINDOW_MAX_MS) {
            panelMemoryCache.delete(key);
            return;
          }
          if (entry.data.from <= normFrom && entry.data.to >= normTo) {
            if (!best || entry.updatedAt > best.entry.updatedAt) {
              best = {
                key: key,
                entry: entry,
                isStale: (now - entry.updatedAt) > AGENDA_WINDOW_STALE_MS
              };
            }
          }
        });
        return best;
      }

      function sliceAgendaWindowPayload(payload, fromIso, toIso) {
        var normFrom = String(fromIso || '').slice(0, 10);
        var normTo = String(toIso || normFrom).slice(0, 10);
        var data = payload || {};
        return {
          appointments: (data.appointments || []).filter(function (a) {
            return a && a.dateIso >= normFrom && a.dateIso <= normTo;
          }),
          items: (data.items || []).filter(function (it) {
            if (!it || !it.dateIso) return false;
            var endD = it.endDateIso || it.dateIso;
            return endD >= normFrom && it.dateIso <= normTo;
          }),
          overrides: (data.overrides || []).filter(function (ov) {
            var d = String((ov && ov.date) || '').slice(0, 10);
            return d >= normFrom && d <= normTo;
          }),
          rules: data.rules || []
        };
      }

      function fetchAgendaWindowData(winFrom, winTo) {
        var cacheKey = AGENDA_WINDOW_CACHE_PREFIX + winFrom + ':' + winTo;
        if (panelInFlightGet.has(cacheKey)) {
          return panelInFlightGet.get(cacheKey);
        }
        var apptsUrl = '/api/panel/appointments?' + new URLSearchParams({ from: winFrom, to: winTo }).toString();
        var itemsUrl = '/api/panel/agenda-items?' + new URLSearchParams({ from: winFrom, to: winTo }).toString();
        var availUrl = '/api/panel/availability?' + new URLSearchParams({ from: winFrom, to: winTo }).toString();
        var reqPromise = Promise.all([apiFetch(apptsUrl), apiFetch(itemsUrl), apiFetch(availUrl)])
          .then(function (results) {
            var payload = {
              from: winFrom,
              to: winTo,
              appointments: (results[0] && results[0].appointments) || [],
              items: (results[1] && results[1].items) || [],
              overrides: (results[2] && results[2].overrides) || [],
              rules: (results[2] && results[2].rules) || []
            };
            setCachedEntry(cacheKey, payload);
            return payload;
          })
          .finally(function () {
            panelInFlightGet.delete(cacheKey);
          });
        panelInFlightGet.set(cacheKey, reqPromise);
        return reqPromise;
      }

      async function loadAgendaWindowRange(fromIso, toIso, onRender, options) {
        var opts = options || {};
        var force = Boolean(opts.force);
        var isStaleCheck = typeof opts.isStale === 'function' ? opts.isStale : function () { return false; };
        var covering = !force ? findCoveringAgendaWindowEntry(fromIso, toIso) : null;
        if (covering) {
          var initialSlice = sliceAgendaWindowPayload(covering.entry.data, fromIso, toIso);
          var initialHash = stableJsonFingerprint(initialSlice);
          onRender(initialSlice, true);
          if (covering.isStale) {
            fetchAgendaWindowData(covering.entry.data.from, covering.entry.data.to)
              .then(function (freshPayload) {
                if (isStaleCheck() || state.agendaDragInProgress) return;
                var freshSlice = sliceAgendaWindowPayload(freshPayload, fromIso, toIso);
                if (stableJsonFingerprint(freshSlice) !== initialHash) {
                  onRender(freshSlice, false);
                }
              })
              .catch(function () {});
          }
          return initialSlice;
        }

        var win = computeAgendaWindowRange(fromIso, toIso);
        var skHandle = typeof opts.onLoading === 'function'
          ? scheduleSmartSkeleton(opts.revealEl || el.agendaLayout, function () {
              if (isStaleCheck()) return;
              opts.onLoading();
            }, SKELETON_DELAY_MS)
          : null;
        try {
          var payload = await fetchAgendaWindowData(win.from, win.to);
          if (skHandle) skHandle.cancel();
          if (skHandle && skHandle.wasShown() && !isStaleCheck()) {
            await skHandle.waitMinDisplay(SKELETON_MIN_SHOW_MS);
          }
          var slice = sliceAgendaWindowPayload(payload, fromIso, toIso);
          if (!isStaleCheck()) {
            onRender(slice, false);
            if (skHandle && skHandle.wasShown() && opts.revealEl) {
              triggerContentReveal(opts.revealEl, opts.revealStagger);
            }
          }
          return slice;
        } finally {
          if (skHandle) skHandle.cancel();
        }
      }

      function snapshotAgendaWindowCaches() {
        var snap = [];
        panelMemoryCache.forEach(function (entry, key) {
          if (key.indexOf(AGENDA_WINDOW_CACHE_PREFIX) !== 0 || !entry || !entry.data) return;
          snap.push({
            key: key,
            updatedAt: entry.updatedAt,
            appointments: (entry.data.appointments || []).map(function (a) { return Object.assign({}, a); }),
            items: (entry.data.items || []).map(function (it) { return Object.assign({}, it); })
          });
        });
        return snap;
      }

      function restoreAgendaWindowCaches(snap) {
        if (!Array.isArray(snap)) return;
        snap.forEach(function (item) {
          var entry = panelMemoryCache.get(item.key);
          if (!entry || !entry.data) return;
          entry.data.appointments = item.appointments;
          entry.data.items = item.items;
          entry.hash = stableJsonFingerprint(entry.data);
          entry.updatedAt = item.updatedAt;
        });
      }

      function applyOptimisticAgendaMove(kind, id, patch) {
        panelMemoryCache.forEach(function (entry, key) {
          if (key.indexOf(AGENDA_WINDOW_CACHE_PREFIX) !== 0 || !entry || !entry.data) return;
          if (kind === 'task') {
            (entry.data.items || []).forEach(function (it) {
              if (!it || it.id !== id) return;
              if (patch.dateIso) {
                it.dateIso = patch.dateIso;
                it.endDateIso = patch.dateIso;
              }
              if (patch.time) it.startTime = patch.time;
              if (patch.endTime) it.endTime = patch.endTime;
            });
          } else {
            (entry.data.appointments || []).forEach(function (a) {
              if (!a || a.id !== id) return;
              if (patch.dateIso) a.dateIso = patch.dateIso;
              if (patch.time) a.time = patch.time;
              if (patch.endTime) a.endTime = patch.endTime;
              if (patch.durationMinutes) a.durationMinutes = patch.durationMinutes;
            });
          }
          entry.hash = stableJsonFingerprint(entry.data);
        });
      }

      function invalidatePanelCachesForMutation(url) {
        var u = String(url || '');
        if (
          u.indexOf('/appointments') !== -1 ||
          u.indexOf('/agenda-items') !== -1 ||
          u.indexOf('/availability') !== -1 ||
          u.indexOf('/holidays') !== -1 ||
          u.indexOf('/booking-requests') !== -1
        ) {
          clearPanelMemoryCache(AGENDA_WINDOW_CACHE_PREFIX);
          clearPanelMemoryCache('/api/panel/appointments');
          clearPanelMemoryCache('/api/panel/agenda-items');
          clearPanelMemoryCache('/api/panel/availability');
          clearPanelMemoryCache('/api/panel/calendar/');
          clearPanelMemoryCache('/api/panel/overview');
          clearPanelMemoryCache('/api/panel/booking-requests');
          clearPanelMemoryCache('/api/panel/finance');
          clearPanelMemoryCache('/api/panel/waiting-list');
          return;
        }
        if (u.indexOf('/patients') !== -1) {
          clearPanelMemoryCache('/api/panel/patients');
          clearPanelMemoryCache('/api/panel/waiting-list');
          clearPanelMemoryCache('/api/panel/overview');
          clearPanelMemoryCache(AGENDA_WINDOW_CACHE_PREFIX);
          return;
        }
        if (u.indexOf('/sessions') !== -1) {
          clearPanelMemoryCache('/api/panel/sessions');
          return;
        }
        clearPanelMemoryCache();
      }

      function setCachedEntry(key, data) {
        if (panelMemoryCache.has(key)) {
          panelMemoryCache.delete(key);
        } else if (panelMemoryCache.size >= PANEL_CACHE_MAX_ENTRIES) {
          var oldestKey = panelMemoryCache.keys().next().value;
          if (oldestKey !== undefined) panelMemoryCache.delete(oldestKey);
        }
        var entry = {
          data: data,
          hash: stableJsonFingerprint(data),
          updatedAt: Date.now()
        };
        panelMemoryCache.set(key, entry);
        return entry;
      }

      function fetchDedupedGet(url) {
        if (panelInFlightGet.has(url)) {
          return panelInFlightGet.get(url);
        }
        var reqPromise = apiFetch(url)
          .then(function (data) {
            setCachedEntry(url, data);
            return data;
          })
          .finally(function () {
            panelInFlightGet.delete(url);
          });
        panelInFlightGet.set(url, reqPromise);
        return reqPromise;
      }

      async function swrFetch(url, onRender, options) {
        var opts = options || {};
        var force = Boolean(opts.force);
        var isStale = typeof opts.isStale === 'function' ? opts.isStale : function () { return false; };
        var cached = !force ? getCachedEntry(url) : null;
        if (cached) {
          onRender(cached.data, true);
          fetchDedupedGet(url)
            .then(function (fresh) {
              if (isStale()) return;
              if (stableJsonFingerprint(fresh) !== cached.hash) {
                onRender(fresh, false);
              }
            })
            .catch(function () {});
          return cached.data;
        }
        var skHandle = typeof opts.onLoading === 'function'
          ? scheduleSmartSkeleton(opts.revealEl || null, function () {
              if (isStale()) return;
              opts.onLoading();
            }, SKELETON_DELAY_MS)
          : null;
        try {
          var fresh = await fetchDedupedGet(url);
          if (skHandle) skHandle.cancel();
          if (skHandle && skHandle.wasShown() && !isStale()) {
            await skHandle.waitMinDisplay(SKELETON_MIN_SHOW_MS);
          }
          if (!isStale()) {
            onRender(fresh, false);
            if (skHandle && skHandle.wasShown() && opts.revealEl) {
              triggerContentReveal(opts.revealEl, null, {
                source: 'skeleton',
                allowStagger: false
              });
            }
          }
          return fresh;
        } finally {
          if (skHandle) skHandle.cancel();
        }
      }

      async function swrFetchAll(urls, onRender, options) {
        var opts = options || {};
        var force = Boolean(opts.force);
        var isStale = typeof opts.isStale === 'function' ? opts.isStale : function () { return false; };
        var cachedEntries = force ? [] : urls.map(function (u) { return getCachedEntry(u); });
        var allCached = !force && cachedEntries.length === urls.length && cachedEntries.every(Boolean);
        if (allCached) {
          var cachedDatas = cachedEntries.map(function (e) { return e.data; });
          var combinedHash = cachedEntries.map(function (e) { return e.hash; }).join('|');
          onRender(cachedDatas, true);
          Promise.all(urls.map(function (u) { return fetchDedupedGet(u); }))
            .then(function (freshDatas) {
              if (isStale()) return;
              var freshHash = freshDatas.map(function (d) { return stableJsonFingerprint(d); }).join('|');
              if (freshHash !== combinedHash) {
                onRender(freshDatas, false);
              }
            })
            .catch(function () {});
          return cachedDatas;
        }
        var skHandle = typeof opts.onLoading === 'function'
          ? scheduleSmartSkeleton(opts.revealEl || null, function () {
              if (isStale()) return;
              opts.onLoading();
            }, SKELETON_DELAY_MS)
          : null;
        try {
          var freshDatas = await Promise.all(urls.map(function (u) { return fetchDedupedGet(u); }));
          if (skHandle) skHandle.cancel();
          if (skHandle && skHandle.wasShown() && !isStale()) {
            await skHandle.waitMinDisplay(SKELETON_MIN_SHOW_MS);
          }
          if (!isStale()) {
            onRender(freshDatas, false);
            if (skHandle && skHandle.wasShown() && opts.revealEl) {
              triggerContentReveal(opts.revealEl, null, {
                source: 'skeleton',
                allowStagger: false
              });
            }
          }
          return freshDatas;
        } finally {
          if (skHandle) skHandle.cancel();
        }
      }

      function renderLoadingSkeleton(container, count, variant) {
        if (!container) return;
        container.textContent = '';
        var stack = document.createElement('div');
        stack.className = 'skeleton-stack';
        stack.setAttribute('aria-busy', 'true');
        stack.setAttribute('aria-label', 'Carregando...');
        var total = count || 3;
        for (var i = 0; i < total; i += 1) {
          var line = document.createElement('div');
          line.className = 'skeleton-line' + (variant ? ' ' + variant : '');
          stack.appendChild(line);
        }
        container.appendChild(stack);
      }

      function renderTableLoadingSkeleton(tbody, colSpan, rows) {
        if (!tbody) return;
        tbody.textContent = '';
        var total = rows || 4;
        for (var i = 0; i < total; i += 1) {
          var tr = document.createElement('tr');
          tr.className = 'skeleton-table-row';
          var td = document.createElement('td');
          td.colSpan = colSpan || 5;
          var line = document.createElement('div');
          line.className = 'skeleton-line is-short';
          td.appendChild(line);
          tr.appendChild(td);
          tbody.appendChild(tr);
        }
      }

      function makeSkEl(className) {
        var node = document.createElement('div');
        node.className = className;
        return node;
      }

      function setMetricCardsLoading(els, isLoading) {
        (els || []).forEach(function (node) {
          if (!node) return;
          node.classList.toggle('is-metric-loading', Boolean(isLoading));
          if (isLoading) {
            node.setAttribute('aria-busy', 'true');
          } else {
            node.removeAttribute('aria-busy');
          }
        });
      }

      function renderCardListSkeleton(container, count) {
        if (!container) return;
        container.textContent = '';
        var stack = makeSkEl('skeleton-stack');
        stack.setAttribute('aria-busy', 'true');
        stack.setAttribute('aria-label', 'Carregando...');
        var total = count || 3;
        for (var i = 0; i < total; i += 1) {
          var card = makeSkEl('skeleton-card-row');
          var col = makeSkEl('skeleton-lines-col');
          col.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (i % 2 === 0 ? 'w-lg' : 'w-md')));
          col.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (i % 2 === 0 ? 'w-md' : 'w-sm')));
          card.appendChild(col);
          card.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          stack.appendChild(card);
        }
        container.appendChild(stack);
      }

      function renderPatientsTableSkeleton(rows) {
        var activeCols = getVisiblePatientCols();
        if (el.patientsThead && el.patientsThead.children.length === 0) {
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
        }
        if (!el.patientsTbody) return;
        el.patientsTbody.textContent = '';
        var total = rows || 5;
        for (var i = 0; i < total; i += 1) {
          var tr = document.createElement('tr');
          tr.className = 'skeleton-table-row';
          var tdPat = document.createElement('td');
          tdPat.className = 'pt-cell-main';
          var patCell = makeSkEl('skeleton-patient-cell');
          patCell.appendChild(makeSkEl('skeleton-avatar skeleton-shimmer'));
          var patLines = makeSkEl('skeleton-lines-col');
          patLines.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (i % 2 === 0 ? 'w-lg' : 'w-md')));
          patLines.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          patCell.appendChild(patLines);
          tdPat.appendChild(patCell);
          tr.appendChild(tdPat);

          activeCols.forEach(function (c) {
            var td = document.createElement('td');
            td.setAttribute('data-col-label', c.label);
            if (c.key === 'status') {
              td.className = 'pt-cell-status';
              td.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
            } else {
              td.className = 'pt-cell-field';
              if (c.key === 'plan') {
                td.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
              } else if (c.key === 'age' || c.key === 'sessions') {
                td.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
              } else if (c.key === 'email' || c.key === 'tags') {
                td.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-md'));
              } else {
                td.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
              }
            }
            tr.appendChild(td);
          });
          el.patientsTbody.appendChild(tr);
        }
      }

      function renderFinanceTableSkeleton(rows) {
        if (!el.finTbody) return;
        el.finTbody.textContent = '';
        var total = rows || 5;
        for (var i = 0; i < total; i += 1) {
          var tr = document.createElement('tr');
          tr.className = 'skeleton-table-row';

          var td1 = document.createElement('td');
          td1.className = 'fin-cell-patient';
          var col1 = makeSkEl('skeleton-lines-col');
          col1.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-md'));
          col1.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          td1.appendChild(col1);
          tr.appendChild(td1);

          var td2 = document.createElement('td');
          td2.className = 'fin-cell-date';
          td2.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-md'));
          tr.appendChild(td2);

          var td3 = document.createElement('td');
          td3.className = 'fin-cell-value';
          td3.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          tr.appendChild(td3);

          var td4 = document.createElement('td');
          td4.className = 'fin-cell-status';
          td4.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          tr.appendChild(td4);

          var td5 = document.createElement('td');
          td5.className = 'fin-cell-actions';
          td5.appendChild(makeSkEl('skeleton-pill skeleton-shimmer is-wide'));
          tr.appendChild(td5);

          el.finTbody.appendChild(tr);
        }
      }

      function renderAgendaSkeleton(container, view) {
        if (!container) return;
        container.textContent = '';
        container.setAttribute('aria-busy', 'true');
        if (view === 'year') {
          for (var y = 0; y < 12; y += 1) {
            var yCard = makeSkEl('skeleton-year-card');
            yCard.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
            yCard.appendChild(makeSkEl('skeleton-line is-tall'));
            container.appendChild(yCard);
          }
          return;
        }
        if (view === 'month') {
          for (var m = 0; m < 35; m += 1) {
            var mCell = makeSkEl('skeleton-month-cell');
            mCell.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
            if (m % 3 === 0 || m % 5 === 0) {
              mCell.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
            }
            container.appendChild(mCell);
          }
          return;
        }
        if (view === 'week' || view === 'day') {
          var tl = makeSkEl('skeleton-timeline' + (view === 'day' ? ' is-day' : ' week-timeline-desktop'));
          var head = makeSkEl('skeleton-timeline-head');
          var cols = view === 'day' ? 2 : 8;
          for (var c = 0; c < cols; c += 1) {
            head.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (c === 0 ? 'w-xs' : 'w-sm')));
          }
          tl.appendChild(head);
          for (var r = 0; r < 8; r += 1) {
            var row = makeSkEl('skeleton-timeline-row');
            row.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
            row.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer ' + (r % 2 === 0 ? 'w-lg' : 'w-md')));
            tl.appendChild(row);
          }
          container.appendChild(tl);
          if (view === 'week') {
            var mWrap = makeSkEl('skeleton-week-mobile');
            for (var mw = 0; mw < 4; mw += 1) {
              var mCard = makeSkEl('skeleton-card-row');
              var mCol = makeSkEl('skeleton-lines-col');
              mCol.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
              mCol.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-lg'));
              mCard.appendChild(mCol);
              mCard.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
              mWrap.appendChild(mCard);
            }
            container.appendChild(mWrap);
          }
          return;
        }
        for (var l = 0; l < 5; l += 1) {
          var lRow = makeSkEl('skeleton-list-row');
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-lg'));
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-xs'));
          lRow.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          lRow.appendChild(makeSkEl('skeleton-pill skeleton-shimmer'));
          lRow.appendChild(makeSkEl('skeleton-cell-bar skeleton-shimmer w-sm'));
          container.appendChild(lRow);
        }
      }

      async function apiFetch(url, options) {
        var method = String((options && options.method) || 'GET').toUpperCase();
        var res = await fetch(url, options);
        var data = await res.json().catch(function () { return {}; });
        if (res.status === 401) {
          clearPanelMemoryCache();
          showLogin();
          throw new Error('Sessão expirada.');
        }
        if (!res.ok) {
          var apiErr = new Error(data.error || 'Erro ao comunicar com o servidor.');
          apiErr.status = res.status;
          apiErr.details = data.details || null;
          apiErr.retryAfter = Number(res.headers && typeof res.headers.get === 'function' ? res.headers.get('retry-after') : 0) || 0;
          throw apiErr;
        }
        if (method !== 'GET' && method !== 'HEAD' && !(options && options.skipCacheInvalidation)) {
          invalidatePanelCachesForMutation(url);
        }
        return data;
      }

      function syncAgendaMobileMoreBadge() {
        if (!el.agendaMobileMoreBadge) return;
        var reqCount = Number((el.agendaRequestsBadge && el.agendaRequestsBadge.textContent) || 0);
        var filterCount = Number((el.agendaFiltersBadge && el.agendaFiltersBadge.textContent) || 0);
        var typeExtra = state.agendaTypeFilter && state.agendaTypeFilter !== 'all' ? 1 : 0;
        var total = reqCount + filterCount + typeExtra;
        el.agendaMobileMoreBadge.textContent = String(total);
        el.agendaMobileMoreBadge.classList.toggle('hidden', total <= 0);
      }

      function updatePendingBadges(count) {
        var n = Number(count || 0);
        var prevCount = Number(el.navRequestsBadge.dataset.lastCount || -1);
        el.navRequestsBadge.dataset.lastCount = String(n);
        el.navRequestsBadge.textContent = String(n);
        el.navRequestsBadge.classList.toggle('hidden', n <= 0);
        el.agendaRequestsBadge.textContent = String(n);
        el.agendaRequestsBadge.classList.toggle('hidden', n <= 0);
        if (el.mbnMoreBadge) {
          el.mbnMoreBadge.textContent = n > 9 ? '9+' : String(n);
          el.mbnMoreBadge.classList.toggle('hidden', n <= 0);
        }
        if (prevCount >= 0 && n > prevCount && n > 0 && window.VernaMotion && typeof window.VernaMotion.bumpBadge === 'function') {
          window.VernaMotion.bumpBadge(el.navRequestsBadge);
          window.VernaMotion.bumpBadge(el.agendaRequestsBadge);
          if (el.mbnMoreBadge) window.VernaMotion.bumpBadge(el.mbnMoreBadge);
        }
        state.lastKnownPendingCount = n;
        syncAgendaMobileMoreBadge();
        el.ovwPendingCard.classList.toggle('metric-card-alert', n > 0);
        if (el.ovwPendingActionWrap) {
          el.ovwPendingActionWrap.classList.toggle('hidden', n <= 0);
        }
        el.ovwPendingActionBtn.classList.toggle('hidden', n <= 0);
        if (n > 0) {
          el.ovwPendingSub.textContent = n === 1 ? '1 pedido aguardando resposta' : n + ' pedidos aguardando resposta';
        } else {
          el.ovwPendingSub.textContent = 'Tudo em dia';
        }
      }

      async function pollPendingRequestsSummary() {
        if (state.pendingPollInFlight) return;
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        if (!el.appView || el.appView.classList.contains('hidden')) return;
        state.pendingPollInFlight = true;
        state.lastPendingPollAt = Date.now();
        try {
          var summary = await apiFetch('/api/panel/pending-summary');
          if (!summary) return;
          var nextCount = Math.max(0, Number(summary.pendingCount || 0));
          var nextLatest = summary.latestCreatedAt ? String(summary.latestCreatedAt) : null;
          var prevCount = state.lastKnownPendingCount >= 0
            ? state.lastKnownPendingCount
            : Number((el.navRequestsBadge && el.navRequestsBadge.dataset.lastCount) || 0);
          var prevLatest = state.lastKnownPendingLatestAt;
          var hasNewRequest = (nextCount > prevCount) ||
            (nextCount > 0 && nextLatest && prevLatest && nextLatest > prevLatest);

          state.lastKnownPendingLatestAt = nextLatest;
          updatePendingBadges(nextCount);

          if (hasNewRequest) {
            if (window.VernaMotion && typeof window.VernaMotion.showToast === 'function') {
              window.VernaMotion.showToast('Novo pedido de agendamento recebido', 'warn', {
                actionLabel: 'Ver pedidos',
                onAction: function () { switchTab('requests'); }
              });
            } else {
              showAlert('Novo pedido de agendamento recebido.', 'warn');
            }
            if (state.activeTab === 'requests') {
              loadBookingRequests(true, { silent: true }).catch(function () {});
            } else if (state.activeTab === 'overview') {
              loadOverview(true).catch(function () {});
            }
          }
        } catch (_err) {
          // Silencioso em polling de fundo
        } finally {
          state.pendingPollInFlight = false;
        }
      }

      var pendingVisibilityBound = false;
      function startPendingRequestsPolling() {
        stopPendingRequestsPolling();
        state.pendingPollTimer = setInterval(function () {
          pollPendingRequestsSummary();
        }, 45000);
        if (!pendingVisibilityBound && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          pendingVisibilityBound = true;
          document.addEventListener('visibilitychange', function () {
            if (document.visibilityState !== 'visible') return;
            if (!state.lastPendingPollAt || (Date.now() - state.lastPendingPollAt) >= 15000) {
              pollPendingRequestsSummary();
            }
          });
        }
      }

      function stopPendingRequestsPolling() {
        if (state.pendingPollTimer) {
          clearInterval(state.pendingPollTimer);
          state.pendingPollTimer = null;
        }
      }

      function showLogin() {
        stopNowTimeLineInterval();
        stopPendingRequestsPolling();
        el.appView.classList.add('hidden');
        el.loginView.classList.remove('hidden');
        document.title = 'Entrar · VernaPsi';
        var params = new URLSearchParams(window.location.search);
        var nextParam = params.get('next');
        if (el.googleLoginBtn) {
          if (nextParam && nextParam.indexOf('/painel') === 0) {
            el.googleLoginBtn.setAttribute('href', '/auth/google?next=' + encodeURIComponent(nextParam));
          } else {
            el.googleLoginBtn.setAttribute('href', '/auth/google');
          }
        }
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
        if (open) {
          openOverlay(el.sidebarBackdrop);
        } else {
          closeOverlay(el.sidebarBackdrop);
        }
      }

      function computeProfileInitials(name) {
        var raw = String(name || '').trim();
        if (!raw) return 'VP';
        var honorifics = { 'dr': 1, 'dr.': 1, 'dra': 1, 'dra.': 1, 'psi': 1, 'psi.': 1, 'prof': 1, 'prof.': 1, 'profa': 1, 'profa.': 1 };
        var parts = raw.split(/s+/).filter(Boolean);
        if (parts.length > 1 && honorifics[parts[0].toLowerCase()]) {
          parts = parts.slice(1);
        }
        var clean = function (w) { return String(w || '').replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '').toUpperCase(); };
        if (parts.length >= 2) {
          var a = clean(parts[0]).charAt(0);
          var b = clean(parts[parts.length - 1]).charAt(0);
          if (a && b) return a + b;
        }
        var single = clean(parts[0] || raw);
        return single.slice(0, 2) || 'VP';
      }

      function applyAvatarSlot(imgEl, initialsEl, url, initials, altText) {
        if (initialsEl) {
          initialsEl.textContent = initials || 'VP';
        }
        if (!imgEl) {
          if (initialsEl) initialsEl.classList.remove('hidden');
          return;
        }
        if (url) {
          imgEl.onerror = function () {
            imgEl.onerror = null;
            imgEl.classList.add('hidden');
            imgEl.removeAttribute('src');
            if (initialsEl) initialsEl.classList.remove('hidden');
          };
          imgEl.src = url;
          imgEl.alt = altText || 'Foto do profissional';
          imgEl.classList.remove('hidden', 'avatar-brand-icon');
          if (initialsEl) initialsEl.classList.add('hidden');
        } else {
          imgEl.onerror = null;
          imgEl.classList.add('hidden');
          imgEl.removeAttribute('src');
          if (initialsEl) initialsEl.classList.remove('hidden');
        }
      }

      function updateProfileCharCounters() {
        if (el.cfgHeadline && el.cfgHeadlineCount) {
          var hlLen = el.cfgHeadline.value.length;
          el.cfgHeadlineCount.textContent = hlLen + '/120';
          el.cfgHeadlineCount.classList.toggle('is-near-limit', hlLen >= 100);
        }
        if (el.cfgBio && el.cfgBioCount) {
          var bioLen = el.cfgBio.value.length;
          el.cfgBioCount.textContent = bioLen + '/400';
          el.cfgBioCount.classList.toggle('is-near-limit', bioLen >= 340);
        }
      }

      function updateProfilePatientPreview() {
        var p = state.profile || {};
        var nameVal = (el.cfgName && el.cfgName.value.trim()) || p.displayName || p.name || 'Seu nome profissional';
        var crpVal = (el.cfgCrp && el.cfgCrp.value.trim()) || '';
        var headlineVal = (el.cfgHeadline && el.cfgHeadline.value.trim()) || '';
        var bioVal = (el.cfgBio && el.cfgBio.value.trim()) || '';
        var slugVal = (el.cfgSlug && normalizeSlugClient(el.cfgSlug.value)) || p.slug || 'seu-link';
        var initials = computeProfileInitials(nameVal);

        applyAvatarSlot(el.cfgAvatarImg, el.cfgAvatarInitials, p.avatarUrl || null, initials, 'Foto de ' + nameVal);
        applyAvatarSlot(el.cfgPvAvatar, el.cfgPvInitials, p.avatarUrl || null, initials, 'Foto de ' + nameVal);

        if (el.cfgPvName) el.cfgPvName.textContent = nameVal;
        if (el.cfgPvHeadline) {
          el.cfgPvHeadline.textContent = headlineVal;
          el.cfgPvHeadline.classList.toggle('hidden', !headlineVal);
        }
        if (el.cfgPvCrp) {
          el.cfgPvCrp.textContent = crpVal ? ('CRP ' + crpVal) : '';
          el.cfgPvCrp.classList.toggle('hidden', !crpVal);
        }
        if (el.cfgPvBio) {
          el.cfgPvBio.textContent = bioVal;
          el.cfgPvBio.classList.toggle('hidden', !bioVal);
        }
        if (el.cfgPvMeta) {
          var dur = (el.cfgDuration && Number(el.cfgDuration.value)) || p.sessionDurationMinutes || 50;
          var tzLabel = (!p.timezone || p.timezone === 'America/Sao_Paulo') ? 'Horário de Brasília' : p.timezone;
          el.cfgPvMeta.textContent = 'Sessão de ' + dur + ' min • ' + tzLabel;
        }
        if (el.cfgPvUrl) {
          el.cfgPvUrl.textContent = '/agendar/' + slugVal;
        }
      }

      function renderAvatarModeControls() {
        var p = state.profile || {};
        var mode = p.avatarMode || (p.avatarUrl ? 'google' : 'initials');
        var hasGoogle = Boolean(p.googleAvatarUrl);
        var hasCustom = Boolean(p.hasCustomAvatar || mode === 'custom');

        if (el.cfgAvatarModeCustom) {
          el.cfgAvatarModeCustom.classList.toggle('active', mode === 'custom');
          el.cfgAvatarModeCustom.setAttribute('aria-pressed', mode === 'custom' ? 'true' : 'false');
        }
        if (el.cfgAvatarModeGoogle) {
          el.cfgAvatarModeGoogle.classList.toggle('active', mode === 'google');
          el.cfgAvatarModeGoogle.setAttribute('aria-pressed', mode === 'google' ? 'true' : 'false');
          el.cfgAvatarModeGoogle.disabled = !hasGoogle;
          el.cfgAvatarModeGoogle.title = hasGoogle ? 'Usar foto da conta Google' : 'Sua conta Google não possui foto disponível';
        }
        if (el.cfgAvatarModeInitials) {
          el.cfgAvatarModeInitials.classList.toggle('active', mode === 'initials');
          el.cfgAvatarModeInitials.setAttribute('aria-pressed', mode === 'initials' ? 'true' : 'false');
        }
        if (el.cfgAvatarRemoveBtn) {
          el.cfgAvatarRemoveBtn.classList.toggle('hidden', !hasCustom);
        }
        if (el.cfgAvatarStatus) {
          if (mode === 'custom') {
            el.cfgAvatarStatus.textContent = 'Usando foto própria otimizada (WebP 320×320, sem metadados EXIF).';
          } else if (mode === 'google' && hasGoogle) {
            el.cfgAvatarStatus.textContent = 'Usando foto da conta Google. Você pode enviar uma foto própria ou usar iniciais.';
          } else {
            el.cfgAvatarStatus.textContent = 'Exibindo monograma tipográfico com suas iniciais no painel e nas páginas públicas.';
          }
        }
      }

      function getGreetingPrefixByHour(hour) {
        if (hour < 12) return 'Bom dia';
        if (hour < 18) return 'Boa tarde';
        return 'Boa noite';
      }

      function updateOverviewGreeting() {
        if (!el.ovwGreeting) return;
        var rawName = (state.profile && (state.profile.displayName || state.profile.name))
          ? String(state.profile.displayName || state.profile.name).trim()
          : '';
        var tokens = rawName ? rawName.split(/\s+/).filter(Boolean) : [];
        var isTitlePrefix = tokens.length >= 2 && /^(?:dr\.?|dra\.?|prof\.?|profa\.?|psic\.?|psi\.?)$/i.test(tokens[0]);
        var greetingName = isTitlePrefix ? (tokens[0] + ' ' + tokens[1]) : (tokens[0] || '');
        var prefix = getGreetingPrefixByHour(new Date().getHours());
        var nextGreeting = greetingName ? (prefix + ', ' + greetingName + '!') : (prefix + '!');
        if (el.ovwGreeting.textContent !== nextGreeting) {
          el.ovwGreeting.textContent = nextGreeting;
        }
      }

      function renderProfileHeader() {
        var p = state.profile;
        var displayName = (p.displayName || p.name || 'Profissional').trim();
        var initials = p.initials || computeProfileInitials(displayName);
        el.topName.textContent = displayName;
        updateOverviewGreeting();
        var topSubPrimary = p.headline || p.publicEmail || p.email || '';
        el.topSub.textContent = topSubPrimary + (p.crp ? (topSubPrimary ? ' • ' : '') + 'CRP ' + p.crp : '');
        applyAvatarSlot(el.topAvatar, el.topAvatarInitials, p.avatarUrl || null, initials, 'Foto de ' + displayName);

        if (p.googleCalendarConnected) {
          el.gcalBadge.textContent = 'Google Calendar: Conectado';
          el.gcalBadge.className = 'badge topbar-secondary';
          if (el.topbarGcalReconnectBtn) el.topbarGcalReconnectBtn.classList.add('hidden');
          if (el.mobileGcalBadge) {
            el.mobileGcalBadge.textContent = 'Google Calendar: Conectado';
            el.mobileGcalBadge.className = 'badge';
          }
          if (el.mobileGcalReconnectBtn) el.mobileGcalReconnectBtn.classList.add('hidden');
        } else {
          el.gcalBadge.textContent = 'Google Calendar: Desconectado';
          el.gcalBadge.className = 'badge badge-warn topbar-secondary';
          if (el.topbarGcalReconnectBtn) el.topbarGcalReconnectBtn.classList.remove('hidden');
          if (el.mobileGcalBadge) {
            el.mobileGcalBadge.textContent = 'Google Calendar: Desconectado';
            el.mobileGcalBadge.className = 'badge badge-warn';
          }
          if (el.mobileGcalReconnectBtn) el.mobileGcalReconnectBtn.classList.remove('hidden');
        }

        var fullPublicUrl = window.location.origin + p.publicBookingPath;
        el.publicLink.href = fullPublicUrl;
        el.publicLink.title = fullPublicUrl;
        el.publicLink.textContent = fullPublicUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '');

        el.cfgName.value = displayName;
        el.cfgCrp.value = p.crp || '';
        if (el.cfgHeadline) el.cfgHeadline.value = p.headline || '';
        if (el.cfgBio) el.cfgBio.value = p.bio || '';
        if (el.cfgPublicEmail) el.cfgPublicEmail.value = p.publicEmail || '';
        if (el.cfgPublicEmailHint) {
          el.cfgPublicEmailHint.textContent = p.publicEmail
            ? 'Pacientes responderão para este e-mail profissional. Sua conta Google (' + (p.email || 'login') + ') permanece privada.'
            : 'Usado no Reply-To dos e-mails enviados aos pacientes sem expor seu e-mail pessoal do Google.';
        }
        el.cfgPhone.value = formatBrPhone(extractBrPhoneDigits(p.phone || ''));
        el.cfgSlug.value = p.slug || '';
        el.cfgSlug.classList.remove('is-invalid');
        if (el.cfgSlugError) {
          el.cfgSlugError.textContent = '';
          el.cfgSlugError.classList.add('hidden');
        }
        el.cfgDuration.value = String(p.sessionDurationMinutes);
        el.cfgBuffer.value = String(p.bufferMinutes !== null && p.bufferMinutes !== undefined ? p.bufferMinutes : 0);
        el.cfgAdvance.value = String(p.minAdvanceHours);
        el.cfgWindow.value = String(p.bookingWindowDays);
        setDateIso(el.cfgUntil, p.bookingOpenUntil || '', false);
        if (el.cfgTimeFormat) {
          el.cfgTimeFormat.value = p.timeFormat === '12h' ? '12h' : '24h';
        }
        updateTimeInputPlaceholders();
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
        if (el.cfgChargeNoShow) {
          el.cfgChargeNoShow.checked = Boolean(p.chargeNoShowByDefault);
        }

        updateProfileCharCounters();
        renderAvatarModeControls();
        updateProfilePatientPreview();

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
        if (p.googleCalendarMissing) {
          state.gcalSelectedCalendarMissing = true;
          state.gcalMissingCalendarId = p.missingGoogleCalendarId || p.googleCalendarId || null;
        } else if (!isConnected || (p.googleCalendarId && p.googleCalendarId === 'primary')) {
          state.gcalSelectedCalendarMissing = false;
          state.gcalMissingCalendarId = null;
        }
        syncGoogleCalendarMissingBanners();
        renderGoogleCalendarOptions(
          p.googleCalendarId || 'primary',
          state.googleCalendars,
          state.gcalSelectedCalendarMissing
        );
      }

      function switchSettingsPane(pane) {
        var validPane = ['profile', 'link', 'schedule', 'gcal', 'finance', 'evo-templates', 'documents', 'letterhead', 'sessions'].includes(pane) ? pane : 'profile';
        var prevPane = state.settingsPane;
        state.settingsPane = validPane;
        var paneNames = ['profile', 'link', 'schedule', 'gcal', 'finance', 'evo-templates', 'documents', 'letterhead', 'sessions'];
        // Pass 1: immediately hide every inactive settings pane & cancel pending animations
        paneNames.forEach(function (name) {
          var paneEl = document.getElementById('cfg-pane-' + name);
          var navEl = document.getElementById('cfg-nav-' + name);
          if (paneEl && name !== validPane) {
            if (paneEl._enterTimer) {
              clearTimeout(paneEl._enterTimer);
              paneEl._enterTimer = null;
            }
            paneEl.classList.remove('ui-enter', 'content-enter-active', 'content-reveal');
            paneEl.classList.add('hidden');
            paneEl.setAttribute('aria-hidden', 'true');
          }
          if (navEl) {
            navEl.classList.toggle('active', name === validPane);
            if (name === validPane && typeof navEl.scrollIntoView === 'function') {
              navEl.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
            }
          }
        });
        // Pass 2: show target settings pane
        var activePaneEl = document.getElementById('cfg-pane-' + validPane);
        if (activePaneEl) {
          activePaneEl.classList.remove('hidden');
          activePaneEl.setAttribute('aria-hidden', 'false');
        }
        el.settingsFooter.classList.toggle('hidden', validPane === 'documents' || validPane === 'evo-templates' || validPane === 'letterhead' || validPane === 'sessions');
        if (prevPane !== validPane) {
          if (window.VernaMotion && typeof window.VernaMotion.markNavigation === 'function') {
            window.VernaMotion.markNavigation('cfg:' + validPane);
          }
          if (activePaneEl) animateSectionEnter(activePaneEl, null, { interrupt: true });
        }
        if (window.VernaMotion && typeof window.VernaMotion.syncSegmentedControls === 'function') {
          window.VernaMotion.syncSegmentedControls(true);
        }
      }

      function getCurrentSettingsPublicUrl() {
        var rawSlug = normalizeSlugClient(el.cfgSlug.value) || (state.profile && state.profile.slug) || '';
        return window.location.origin + (rawSlug ? '/agendar/' + rawSlug : (state.profile ? state.profile.publicBookingPath : ''));
      }

      function updateTimeInputPlaceholders() {
        var fmt = getTimeFormat();
        var ph = fmt === '12h' ? 'hh:mm' : 'HH:MM';
        [el.ncStart, el.ncEnd, el.ovStart, el.ovEnd, el.aiStart, el.aiEnd, el.rsStart, el.rsEnd, el.beStart, el.beEnd].forEach(function (inp) {
          if (!inp) return;
          inp.placeholder = ph;
          if (inp._ampmEl) {
            inp._ampmEl.classList.toggle('hidden', fmt !== '12h');
          }
        });
      }

      function refreshTimeFormatDisplays() {
        updateTimeInputPlaceholders();
        [el.ncStart, el.ncEnd, el.ovStart, el.ovEnd, el.aiStart, el.aiEnd, el.rsStart, el.rsEnd, el.beStart, el.beEnd].forEach(function (inp) {
          if (!inp) return;
          var stored = inp.dataset.time24 || '';
          if (stored) {
            setTimeInputValue(inp, stored);
          } else {
            inp.value = '';
            inp.classList.remove('is-invalid');
          }
        });
        renderAvailabilityEditor();
        updateNewConsultationSummary();
        if (state.activeTab === 'overview') {
          loadOverview().catch(function () {});
        } else if (state.activeTab === 'agenda') {
          loadAgenda().catch(function () {});
        } else if (state.activeTab === 'requests') {
          loadBookingRequests().catch(function () {});
        } else if (state.activeTab === 'finance') {
          loadFinance().catch(function () {});
        }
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

      function syncGoogleCalendarMissingBanners() {
        var connected = Boolean(state.profile && state.profile.googleCalendarConnected);
        var showMissing = Boolean(connected && state.gcalSelectedCalendarMissing);
        if (el.cfgGcalMissingBanner) {
          if (showMissing) openOverlay(el.cfgGcalMissingBanner);
          else closeOverlay(el.cfgGcalMissingBanner);
        }
        if (el.agendaGcalMissingBanner) {
          if (showMissing) openOverlay(el.agendaGcalMissingBanner);
          else closeOverlay(el.agendaGcalMissingBanner);
        }
      }

      function getSelectedGoogleCalendarMeta() {
        var targetId = (el.cfgGcalId && el.cfgGcalId.value) || '';
        if (!targetId) return null;
        var list = Array.isArray(state.googleCalendars) ? state.googleCalendars : [];
        for (var i = 0; i < list.length; i += 1) {
          var cal = list[i];
          if (cal && (cal.id === targetId || (targetId === 'primary' && cal.primary))) {
            return cal;
          }
        }
        return null;
      }

      function syncSelectedGoogleCalendarColorUI() {
        var targetId = (el.cfgGcalId && el.cfgGcalId.value) || '';
        var meta = getSelectedGoogleCalendarMeta();
        var activeColor = (meta && meta.backgroundColor) ? String(meta.backgroundColor).toLowerCase() : '#134a31';
        if (el.cfgGcalCurrentColorDot) {
          el.cfgGcalCurrentColorDot.style.background = activeColor;
          el.cfgGcalCurrentColorDot.style.opacity = targetId ? '1' : '0.35';
        }
        if (el.cfgGcalColorEditor) {
          el.cfgGcalColorEditor.classList.toggle('hidden', !targetId);
        }
        document.querySelectorAll('[data-gcal-edit-color]').forEach(function (swatchBtn) {
          var hex = String(swatchBtn.getAttribute('data-gcal-edit-color') || '').toLowerCase();
          var isMatch = Boolean(meta && meta.backgroundColor && hex === activeColor);
          swatchBtn.classList.toggle('active', isMatch);
          swatchBtn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
        });
      }

      function renderGoogleCalendarOptions(selectedId, calendars, isMissing) {
        var targetId = selectedId || 'primary';
        el.cfgGcalId.textContent = '';

        var list = Array.isArray(calendars) ? calendars : [];
        var missingFlag = Boolean(isMissing && targetId !== 'primary');
        var hasMatch = false;
        list.forEach(function (cal) {
          if (missingFlag && cal.id === targetId) return;
          var opt = document.createElement('option');
          opt.value = cal.id;
          opt.textContent = cal.summary + (cal.primary ? ' (Principal)' : '');
          if (!missingFlag && (cal.id === targetId || (targetId === 'primary' && cal.primary))) {
            opt.selected = true;
            hasMatch = true;
          }
          el.cfgGcalId.appendChild(opt);
        });

        if (missingFlag) {
          var missingOpt = document.createElement('option');
          missingOpt.value = '';
          missingOpt.textContent = 'Agenda anterior excluída — selecione outra';
          missingOpt.disabled = true;
          missingOpt.selected = true;
          el.cfgGcalId.insertBefore(missingOpt, el.cfgGcalId.firstChild);
        } else if (!hasMatch) {
          var fallbackOpt = document.createElement('option');
          fallbackOpt.value = targetId;
          fallbackOpt.textContent =
            targetId === 'primary'
              ? 'Agenda principal'
              : targetId + ' (Selecionado)';
          fallbackOpt.selected = true;
          el.cfgGcalId.insertBefore(fallbackOpt, el.cfgGcalId.firstChild);
        }
        syncSelectedGoogleCalendarColorUI();
      }

      async function loadGoogleCalendarsSettings(forceRefresh) {
        showBoxError(el.cfgGcalWarning, '');
        if (!state.profile || !state.profile.googleCalendarConnected) {
          state.gcalSelectedCalendarMissing = false;
          state.gcalMissingCalendarId = null;
          syncGoogleCalendarMissingBanners();
          return;
        }
        el.cfgGcalRefreshBtn.disabled = true;
        try {
          var data = await swrFetch(
            '/api/panel/google-calendars',
            function (payload) {
              if (el.cfgGcalId) el.cfgGcalId.classList.remove('is-select-loading');
              state.googleCalendars = (payload && payload.calendars) || [];
              state.gcalMissingChecked = true;
              state.gcalSelectedCalendarMissing = Boolean(payload && payload.selectedCalendarMissing);
              state.gcalMissingCalendarId = (payload && payload.missingCalendarId) || null;
              syncGoogleCalendarMissingBanners();
              renderGoogleCalendarOptions(
                (payload && payload.selectedCalendarId) || (state.profile && state.profile.googleCalendarId) || 'primary',
                state.googleCalendars,
                state.gcalSelectedCalendarMissing
              );
              if (payload && payload.warning) {
                showBoxError(el.cfgGcalWarning, payload.warning);
              }
            },
            {
              force: Boolean(forceRefresh),
              onLoading: function () {
                if (el.cfgGcalId) el.cfgGcalId.classList.add('is-select-loading');
              }
            }
          );
          return data;
        } catch (err) {
          showBoxError(
            el.cfgGcalWarning,
            err && err.message ? err.message : 'Não foi possível carregar os calendários do Google agora.'
          );
          syncGoogleCalendarMissingBanners();
          renderGoogleCalendarOptions(
            (state.profile && state.profile.googleCalendarId) || 'primary',
            state.googleCalendars,
            state.gcalSelectedCalendarMissing
          );
        } finally {
          if (el.cfgGcalId) el.cfgGcalId.classList.remove('is-select-loading');
          el.cfgGcalRefreshBtn.disabled = false;
        }
      }

      function createIconRemoveButton(label) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-icon-remove';
        btn.setAttribute('aria-label', label);
        btn.title = label;
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '15');
        svg.setAttribute('height', '15');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        var p1 = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        p1.setAttribute('points', '3 6 5 6 21 6');
        var p2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p2.setAttribute('d', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2');
        var l1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        l1.setAttribute('x1', '10');
        l1.setAttribute('y1', '11');
        l1.setAttribute('x2', '10');
        l1.setAttribute('y2', '17');
        var l2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        l2.setAttribute('x1', '14');
        l2.setAttribute('y1', '11');
        l2.setAttribute('x2', '14');
        l2.setAttribute('y2', '17');
        svg.appendChild(p1);
        svg.appendChild(p2);
        svg.appendChild(l1);
        svg.appendChild(l2);
        btn.appendChild(svg);
        return btn;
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

          var rmBtn = createIconRemoveButton('Remover lembrete');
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
        closeOverlay(el.confirmActionModal);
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
        openOverlay(el.confirmActionModal);
      }

      el.cmClose.addEventListener('click', closeConfirmModal);
      el.cmCancelBtn.addEventListener('click', closeConfirmModal);
      el.confirmActionModal.addEventListener('click', function (ev) {
        if (ev.target === el.confirmActionModal) closeConfirmModal();
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && isOverlayOpen(el.confirmActionModal)) {
          closeConfirmModal();
        }
      });

      el.cmConfirmBtn.addEventListener('click', async function () {
        if (!state.confirmHandler || state.confirmSubmitting) return;
        showBoxError(el.cmError, '');
        state.confirmSubmitting = true;
        var prevLabel = el.cmConfirmBtn.textContent;
        setActionButtonBusy(el.cmConfirmBtn, true, 'Processando...');
        el.cmCancelBtn.disabled = true;
        try {
          await state.confirmHandler(el.cmReason.value.trim() || null);
          state.confirmSubmitting = false;
          closeOverlay(el.confirmActionModal);
          state.confirmHandler = null;
        } catch (err) {
          state.confirmSubmitting = false;
          showBoxError(el.cmError, err && err.message ? err.message : 'Erro ao processar ação.');
        } finally {
          setActionButtonBusy(el.cmConfirmBtn, false);
          el.cmCancelBtn.disabled = false;
          el.cmConfirmBtn.textContent = prevLabel;
        }
      });

      function pulseEntityById(entityId) {
        if (!entityId || !window.VernaMotion || typeof window.VernaMotion.pulseUpdated !== 'function') return;
        var targetId = String(entityId);
        var nodes = document.querySelectorAll('[data-entity-id]');
        for (var i = 0; i < nodes.length; i++) {
          if (nodes[i].getAttribute('data-entity-id') === targetId) {
            window.VernaMotion.pulseUpdated(nodes[i]);
          }
        }
      }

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
              pulseEntityById(appt.id);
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
              var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'COMPLETED' })
              });
              if (res && res.packageCredit && res.packageCredit.lowBalanceWarning) {
                showAlert('Sessão realizada! Atenção: ' + res.packageCredit.lowBalanceWarning, 'warn');
              } else if (res && res.packageCredit) {
                showAlert('Sessão realizada • crédito do pacote descontado (' + res.packageCredit.usedSessions + '/' + res.packageCredit.totalSessions + ').', 'ok');
              } else {
                showAlert('Sessão marcada como realizada.', 'ok');
              }
              if (onRefresh) await onRefresh();
              pulseEntityById(appt.id);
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
              var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'NO_SHOW' })
              });
              if (res && res.noShowCharged === false) {
                showAlert('Falta registrada e isenta conforme política do consultório.', 'ok');
              } else {
                showAlert('Falta registrada com sucesso.', 'ok');
              }
              if (onRefresh) await onRefresh();
              pulseEntityById(appt.id);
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
              var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'CANCELLED' })
              });
              showAlert('Consulta cancelada e horário liberado.', 'ok');
              if (res && Array.isArray(res.waitingListSuggestions) && res.waitingListSuggestions.length > 0) {
                showWaitingListSuggestions(res.waitingListSuggestions, {
                  dateIso: appt.dateIso,
                  time: appt.time,
                  modality: appt.modality
                });
              }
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
            pulseEntityById(appt.id);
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
            if (res && Array.isArray(res.waitingListSuggestions) && res.waitingListSuggestions.length > 0) {
              showWaitingListSuggestions(res.waitingListSuggestions, {
                dateIso: appt.dateIso,
                time: appt.time,
                modality: appt.modality
              });
            }
            if (onRefresh) await onRefresh(res, 'reject');
          }
        });
      }

      var AGENDA_CATEGORY_LABELS = {
        PERSONAL: 'Pessoal',
        ADMIN: 'Administrativo',
        REMINDER: 'Lembrete'
      };

      function createCheckSvg(size) {
        var ns = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('width', String(size || 10));
        svg.setAttribute('height', String(size || 10));
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2.5');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        var poly = document.createElementNS(ns, 'polyline');
        poly.setAttribute('points', '20 6 9 17 4 12');
        svg.appendChild(poly);
        return svg;
      }

      function createEvoPendingBadge(options) {
        var compact = Boolean(options && options.compact);
        var badge = document.createElement('span');
        badge.className = 'evo-pending-badge' + (compact ? ' is-compact' : '');
        badge.title = 'Evolução pendente · Sessão realizada ainda sem evolução clínica registrada';
        if (compact) {
          badge.setAttribute('aria-label', 'Evolução pendente');
          var ns = 'http://www.w3.org/2000/svg';
          var svg = document.createElementNS(ns, 'svg');
          svg.setAttribute('width', '10');
          svg.setAttribute('height', '10');
          svg.setAttribute('viewBox', '0 0 24 24');
          svg.setAttribute('fill', 'none');
          svg.setAttribute('stroke', 'currentColor');
          svg.setAttribute('stroke-width', '2.3');
          svg.setAttribute('stroke-linecap', 'round');
          svg.setAttribute('stroke-linejoin', 'round');
          svg.setAttribute('aria-hidden', 'true');
          var p1 = document.createElementNS(ns, 'path');
          p1.setAttribute('d', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z');
          var p2 = document.createElementNS(ns, 'polyline');
          p2.setAttribute('points', '14 2 14 8 20 8');
          var l1 = document.createElementNS(ns, 'line');
          l1.setAttribute('x1', '12');
          l1.setAttribute('y1', '12');
          l1.setAttribute('x2', '12');
          l1.setAttribute('y2', '15');
          var l2 = document.createElementNS(ns, 'line');
          l2.setAttribute('x1', '12');
          l2.setAttribute('y1', '18');
          l2.setAttribute('x2', '12.01');
          l2.setAttribute('y2', '18');
          svg.appendChild(p1);
          svg.appendChild(p2);
          svg.appendChild(l1);
          svg.appendChild(l2);
          badge.appendChild(svg);
        } else {
          badge.textContent = 'Evolução pendente';
        }
        return badge;
      }

      function buildWhatsAppReminderUrl(appt) {
        var rawPhone = appt && appt.patient ? (appt.patient.phone || '') : '';
        var digits = String(rawPhone).replace(/\D/g, '');
        if (!digits) return null;
        var fullDigits = digits.length <= 11 && !digits.startsWith('55') ? '55' + digits : digits;
        var patientName = (appt.patient && appt.patient.name) ? appt.patient.name.trim() : 'Paciente';
        var dateLabel = formatFullDatePtFromIso(appt.dateIso);
        var timeLabel = formatTimeDisplay(appt.time);
        var msg = 'Olá, ' + patientName + '! Passando para lembrar da nossa sessão agendada para ' + dateLabel + ' às ' + timeLabel + '.';
        if (appt.modality === 'ONLINE' && appt.meetingUrl) {
          msg += ' Link do atendimento no Google Meet: ' + appt.meetingUrl;
        } else if (appt.modality === 'IN_PERSON' && appt.clinicAddress) {
          msg += ' Endereço do consultório: ' + appt.clinicAddress + '.';
        }
        return 'https://wa.me/' + fullDigits + '?text=' + encodeURIComponent(msg);
      }

      function updateAgendaFilterBadge() {
        var count = 0;
        var f = state.agendaFilters || {};
        if (f.patientId) count += 1;
        if (f.modality) count += 1;
        if (f.pendingPayment) count += 1;
        if (f.missingEvolution) count += 1;
        if (el.agendaFiltersBadge) {
          el.agendaFiltersBadge.textContent = String(count);
          el.agendaFiltersBadge.classList.toggle('hidden', count === 0);
        }
        if (el.agendaTypeAll) el.agendaTypeAll.classList.toggle('active', state.agendaTypeFilter === 'all');
        if (el.agendaTypeSessions) el.agendaTypeSessions.classList.toggle('active', state.agendaTypeFilter === 'sessions');
        if (el.agendaTypeTasks) el.agendaTypeTasks.classList.toggle('active', state.agendaTypeFilter === 'tasks');
        syncAgendaMobileMoreBadge();
      }

      function saveAgendaSidebarOpen(open) {
        try {
          window.localStorage.setItem(AGENDA_SIDEBAR_STORAGE_KEY, open ? '1' : '0');
        } catch {
          // ignore storage errors
        }
      }

      function applyAgendaSidebarOpen(open, persist) {
        state.agendaSidebarOpen = Boolean(open);
        if (persist) saveAgendaSidebarOpen(state.agendaSidebarOpen);
        document.documentElement.classList.toggle('vm-agenda-side-collapsed', !state.agendaSidebarOpen);
        if (el.agendaLayout) {
          el.agendaLayout.classList.toggle('is-side-collapsed', !state.agendaSidebarOpen);
        }
        if (el.agendaSideToggleBtn) {
          el.agendaSideToggleBtn.setAttribute('aria-expanded', state.agendaSidebarOpen ? 'true' : 'false');
        }
      }

      function saveAgendaLayers(layers) {
        try {
          window.localStorage.setItem(AGENDA_LAYERS_STORAGE_KEY, JSON.stringify(layers || {}));
        } catch {
          // ignore storage errors
        }
      }

      function syncAgendaLayerCheckboxes() {
        var l = state.agendaLayers || {};
        if (el.layerSessions) el.layerSessions.checked = l.sessions !== false;
        if (el.layerPending) el.layerPending.checked = l.pending !== false;
        if (el.layerTasks) el.layerTasks.checked = l.tasks !== false;
        if (el.layerBlocks) el.layerBlocks.checked = l.blocks !== false;
        if (el.layerGcal) el.layerGcal.checked = l.gcal !== false;
      }

      function saveAgendaDayPref(mode, count) {
        try {
          window.localStorage.setItem(
            AGENDA_DAY_COUNT_STORAGE_KEY,
            mode === 'workweek' ? 'workweek' : String(count || 1)
          );
        } catch {
          // ignore storage errors
        }
      }

      function saveAgendaTimeScale(scale) {
        try {
          window.localStorage.setItem(AGENDA_TIME_SCALE_STORAGE_KEY, String(scale || 30));
        } catch {
          // ignore storage errors
        }
      }

      function isBlocksLayerEnabled() {
        return !state.agendaLayers || state.agendaLayers.blocks !== false;
      }

      function getEffectiveDayTimeScale() {
        if (typeof window !== 'undefined' && window.innerWidth <= 768) return 30;
        var sc = Number(state.agendaTimeScale || 30);
        return (sc === 15 || sc === 30 || sc === 60) ? sc : 30;
      }

      function getAgendaDayRangeDates() {
        var cursor = state.agendaCursorIso || getLocalTodayIso();
        if (typeof window !== 'undefined' && window.innerWidth <= 768) {
          return [cursor];
        }
        if (state.agendaDayMode === 'workweek') {
          var mon = getMondayIsoFromIso(cursor);
          return [0, 1, 2, 3, 4].map(function (off) { return addDaysIso(mon, off); });
        }
        var count = Math.max(1, Math.min(7, Number(state.agendaDayCount || 1)));
        var list = [];
        for (var i = 0; i < count; i += 1) {
          list.push(addDaysIso(cursor, i));
        }
        return list;
      }

      function formatAgendaDayRangeLabel(dates) {
        if (!dates || dates.length === 0) return '';
        if (dates.length === 1) return formatFullDatePtFromIso(dates[0]);
        var first = dates[0];
        var last = dates[dates.length - 1];
        if (first.slice(0, 7) === last.slice(0, 7)) {
          var y = Number(first.slice(0, 4));
          var m = Number(first.slice(5, 7));
          var d1 = Number(first.slice(8, 10));
          var d2 = Number(last.slice(8, 10));
          return d1 + '–' + d2 + ' de ' + (MONTHS_LOWER[m - 1] || '') + ' de ' + y;
        }
        return formatDayMonth(first) + ' a ' + formatDayMonth(last) + ' · ' + last.slice(0, 4);
      }

      function syncAgendaDayOptsUI() {
        var isDay = state.agendaView === 'day';
        if (el.agendaDayOptsWrap) {
          el.agendaDayOptsWrap.classList.toggle('hidden', !isDay);
        }
        if (el.agendaDayOptsBtn) {
          el.agendaDayOptsBtn.classList.toggle('hidden', !isDay);
        }
        if (el.agendaDayOptsLabel) {
          var scaleTxt = String(Number(state.agendaTimeScale || 30)) + 'm';
          var rangeTxt = state.agendaDayMode === 'workweek'
            ? 'Seg–Sex'
            : (Number(state.agendaDayCount || 1) === 1 ? '1 dia' : (Number(state.agendaDayCount) + ' dias'));
          el.agendaDayOptsLabel.textContent = rangeTxt + ' · ' + scaleTxt;
        }
        if (!isDay && el.agendaDayOptsPopover && isOverlayOpen(el.agendaDayOptsPopover)) {
          closeAgendaDayOptsPopover();
        }
        if (el.agendaDayCountGrid) {
          el.agendaDayCountGrid.querySelectorAll('button').forEach(function (btn) {
            var modeAttr = btn.getAttribute('data-day-mode');
            var countAttr = btn.getAttribute('data-day-count');
            var active = modeAttr === 'workweek'
              ? state.agendaDayMode === 'workweek'
              : (state.agendaDayMode !== 'workweek' && Number(countAttr) === Number(state.agendaDayCount || 1));
            btn.classList.toggle('active', active);
          });
        }
        if (el.agendaTimeScaleRow) {
          el.agendaTimeScaleRow.querySelectorAll('button').forEach(function (btn) {
            var scAttr = Number(btn.getAttribute('data-time-scale'));
            btn.classList.toggle('active', scAttr === Number(state.agendaTimeScale || 30));
          });
        }
      }

      function closeAgendaDayOptsPopover() {
        if (el.agendaDayOptsPopover && isOverlayOpen(el.agendaDayOptsPopover)) {
          closeOverlay(el.agendaDayOptsPopover);
        }
        if (el.agendaDayOptsBtn) {
          el.agendaDayOptsBtn.setAttribute('aria-expanded', 'false');
        }
      }

      function positionAgendaDayOptsPopover() {
        if (!el.agendaDayOptsPopover || !el.agendaDayOptsBtn) return;
        ensureBodyOverlayMount(el.agendaDayOptsPopover);
        var btnRect = el.agendaDayOptsBtn.getBoundingClientRect();
        var popW = Math.min(window.innerWidth - 24, el.agendaDayOptsPopover.offsetWidth || 268);
        var popH = el.agendaDayOptsPopover.offsetHeight || 220;
        var margin = 12;
        var maxLeft = Math.max(margin, window.innerWidth - popW - margin);
        var rawLeft = btnRect.right - popW;
        var left = Math.round(Math.min(maxLeft, Math.max(margin, rawLeft)));
        var spaceBelow = window.innerHeight - btnRect.bottom - margin;
        var spaceAbove = btnRect.top - margin;
        var flipVertical = spaceBelow < popH + 6 && spaceAbove > spaceBelow;
        var rawTop = flipVertical ? btnRect.top - popH - 6 : btnRect.bottom + 6;
        var maxTop = Math.max(margin, window.innerHeight - popH - margin);
        var top = Math.round(Math.min(maxTop, Math.max(margin, rawTop)));
        el.agendaDayOptsPopover.style.left = left + 'px';
        el.agendaDayOptsPopover.style.top = top + 'px';
        el.agendaDayOptsPopover.style.transformOrigin = (flipVertical ? 'bottom ' : 'top ') + 'right';
      }

      function getNowMinutesSaoPaulo() {
        try {
          var parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'America/Sao_Paulo',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
          }).formatToParts(new Date());
          var hh = 0;
          var mm = 0;
          parts.forEach(function (part) {
            if (part.type === 'hour') hh = Number(part.value) % 24;
            if (part.type === 'minute') mm = Number(part.value);
          });
          if (Number.isFinite(hh) && Number.isFinite(mm)) {
            return hh * 60 + mm;
          }
        } catch {
          // fallback below
        }
        var d = new Date();
        return d.getHours() * 60 + d.getMinutes();
      }

      function computeFreeSlotsForDay(dateIso, appts, tasks, overrides, rules, opts) {
        var norm = String(dateIso || '').slice(0, 10);
        var excludePast = !opts || opts.excludePast !== false;
        var todayIso = getLocalTodayIso();
        if (excludePast && norm < todayIso) return [];

        var holiday = getHolidayForDate(norm);
        if (holiday && !holiday.isOpen) return [];
        var fullDayBlocks = (overrides || []).filter(function (ov) {
          return ov && ov.type === 'BLOCK' && String(ov.date || '').slice(0, 10) === norm && (!ov.startTime || !ov.endTime);
        });
        if (fullDayBlocks.length > 0) return [];

        var openIntervals = getOpenIntervalsForDate(norm, rules || [], overrides || []);
        if (openIntervals.length === 0) return [];

        var durationMin = Math.max(15, Number((state.profile && state.profile.sessionDurationMinutes) || 50));
        var bufferMin = Math.max(0, Number((state.profile && state.profile.bufferMinutes) || 0));
        var stepMin = durationMin + bufferMin;
        var minStartMin = (excludePast && norm === todayIso) ? getNowMinutesSaoPaulo() : 0;

        var busy = [];
        (appts || []).forEach(function (a) {
          if (!a || a.dateIso !== norm || a.status === 'CANCELLED') return;
          var s = toMins(a.time);
          var e = toMins(a.endTime);
          if (s !== null) {
            busy.push([s, (e && e > s ? e : s + durationMin) + bufferMin]);
          }
        });
        (tasks || []).forEach(function (t) {
          if (!t || !t.blocksAvailability) return;
          if (t.allDay) {
            busy.push([0, 24 * 60]);
            return;
          }
          var s = toMins(t.startTime);
          var e = toMins(t.endTime);
          if (s !== null) busy.push([s, e && e > s ? e : s + 30]);
        });
        (overrides || []).forEach(function (ov) {
          if (!ov || ov.type !== 'BLOCK' || String(ov.date || '').slice(0, 10) !== norm) return;
          if (!ov.startTime || !ov.endTime) return;
          var s = toMins(ov.startTime);
          var e = toMins(ov.endTime);
          if (s !== null && e !== null && e > s) busy.push([s, e]);
        });

        var slots = [];
        openIntervals.forEach(function (win) {
          var winStart = typeof win === 'object' && win !== null && typeof win.startMin === 'number'
            ? win.startMin
            : Number(win[0]);
          var winEnd = typeof win === 'object' && win !== null && typeof win.endMin === 'number'
            ? win.endMin
            : Number(win[1]);
          if (!Number.isFinite(winStart) || !Number.isFinite(winEnd) || winEnd <= winStart) return;
          for (var cur = winStart; cur + durationMin <= winEnd; cur += stepMin) {
            if (cur < minStartMin) continue;
            var endSlot = cur + durationMin;
            var blocked = busy.some(function (b) { return cur < b[1] && endSlot > b[0]; });
            if (!blocked) slots.push(minsToTime(cur));
          }
        });
        return slots;
      }

      function computeFreeSlotsCountForDay(dateIso, appts, tasks, overrides, rules) {
        return computeFreeSlotsForDay(dateIso, appts, tasks, overrides, rules, { excludePast: true }).length;
      }

      function formatFreeSlotsForWhatsApp(daySlotsList) {
        var lines = ['Horários disponíveis:'];
        (daySlotsList || []).forEach(function (entry) {
          if (!entry || !entry.dateIso || !Array.isArray(entry.slots) || entry.slots.length === 0) return;
          var parts = entry.dateIso.split('-');
          var dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
          var wd = WEEKDAYS_SHORT_SUN[dt.getUTCDay()] || '';
          var dm = parts[2] + '/' + parts[1];
          lines.push('• ' + wd + ' (' + dm + '): ' + entry.slots.join(', '));
        });
        return lines.length > 1 ? lines.join('\n') : '';
      }

      function renderAgendaSideSummary(dateIso, appts, tasks, overrides, rules) {
        if (!el.agendaSideSummaryDate || !el.agendaSideSummarySessions || !el.agendaSideSummaryFree) return;
        var norm = String(dateIso || getLocalTodayIso()).slice(0, 10);
        var todayIso = getLocalTodayIso();
        el.agendaSideSummaryDate.textContent = norm === todayIso
          ? ('Hoje · ' + formatDayMonth(norm))
          : formatDateBr(norm);

        var activeAppts = (appts || []).filter(function (a) {
          return a && a.dateIso === norm && a.status !== 'CANCELLED';
        });
        el.agendaSideSummarySessions.textContent = String(activeAppts.length);
        var freeCount = computeFreeSlotsCountForDay(
          norm,
          activeAppts,
          tasks || [],
          overrides !== undefined ? overrides : state.agendaBlockOverrides,
          rules !== undefined ? rules : state.agendaAvailabilityRules
        );
        el.agendaSideSummaryFree.textContent = String(freeCount);
      }

      function renderAgendaMiniCalendar() {
        if (!el.agendaMiniGrid || !el.agendaMiniMonthLabel) return;
        var todayIso = getLocalTodayIso();
        var cursorIso = state.agendaCursorIso || todayIso;
        if (!state.agendaMiniMonthIso || !/^\d{4}-\d{2}$/.test(state.agendaMiniMonthIso)) {
          state.agendaMiniMonthIso = cursorIso.slice(0, 7);
        }
        var parts = state.agendaMiniMonthIso.split('-');
        var y = Number(parts[0]);
        var m = Number(parts[1]);
        el.agendaMiniMonthLabel.textContent = (MONTHS_PT[m - 1] || '') + ' ' + y;

        var rangeDates = [];
        if (state.agendaView === 'day') {
          rangeDates = getAgendaDayRangeDates();
        } else if (state.agendaView === 'week') {
          var wStart = getSundayIsoFromIso(cursorIso);
          for (var wi = 0; wi < 7; wi += 1) rangeDates.push(addDaysIso(wStart, wi));
        } else {
          rangeDates = [state.monthSelectedDateIso || cursorIso];
        }
        var rangeLookup = {};
        rangeDates.forEach(function (d) { rangeLookup[d] = true; });
        var primarySelectedIso = state.agendaView === 'month'
          ? (state.monthSelectedDateIso || cursorIso)
          : cursorIso;

        if (el.agendaMiniGrid.dataset.renderedMonth === state.agendaMiniMonthIso) {
          var existingBtns = el.agendaMiniGrid.querySelectorAll('.agenda-mini-day[data-date]');
          if (existingBtns.length === 42) {
            existingBtns.forEach(function (btn) {
              var cellIso = btn.getAttribute('data-date') || '';
              btn.classList.toggle('is-today', cellIso === todayIso);
              btn.classList.toggle('is-in-range', Boolean(rangeLookup[cellIso]));
              btn.classList.toggle('is-selected', cellIso === primarySelectedIso);
            });
            return;
          }
        }

        var firstOfMonth = state.agendaMiniMonthIso + '-01';
        var firstDt = new Date(Date.UTC(y, m - 1, 1));
        var startOffset = firstDt.getUTCDay();
        var gridStartIso = addDaysIso(firstOfMonth, -startOffset);

        el.agendaMiniGrid.textContent = '';
        el.agendaMiniGrid.dataset.renderedMonth = state.agendaMiniMonthIso;
        for (var i = 0; i < 42; i += 1) {
          (function (cellIso) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('data-date', cellIso);
            btn.className = 'agenda-mini-day' +
              (cellIso.slice(0, 7) !== state.agendaMiniMonthIso ? ' is-other' : '') +
              (cellIso === todayIso ? ' is-today' : '') +
              (rangeLookup[cellIso] ? ' is-in-range' : '') +
              (cellIso === primarySelectedIso ? ' is-selected' : '');
            btn.textContent = String(Number(cellIso.slice(8, 10)));
            btn.title = formatDateBr(cellIso);
            btn.addEventListener('click', function () {
              state.agendaCursorIso = cellIso;
              state.monthSelectedDateIso = cellIso;
              state.agendaMiniMonthIso = cellIso.slice(0, 7);
              loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
            });
            el.agendaMiniGrid.appendChild(btn);
          })(addDaysIso(gridStartIso, i));
        }
      }

      function applyAgendaLayerAttributes() {
        if (!el.agendaLayout) return;
        var l = state.agendaLayers || {};
        el.agendaLayout.setAttribute('data-hide-sessions', l.sessions === false ? '1' : '0');
        el.agendaLayout.setAttribute('data-hide-pending', l.pending === false ? '1' : '0');
        el.agendaLayout.setAttribute('data-hide-tasks', l.tasks === false ? '1' : '0');
        el.agendaLayout.setAttribute('data-hide-blocks', l.blocks === false ? '1' : '0');
        el.agendaLayout.setAttribute('data-hide-gcal', l.gcal === false ? '1' : '0');
      }

      function tagApptLayerElement(node, appt) {
        if (!node || !appt) return node;
        node.setAttribute('data-agenda-layer', appt.status === 'PENDING' ? 'pending' : 'session');
        node.setAttribute('data-gcal', appt.googleEventId ? '1' : '0');
        if (appt.id) node.setAttribute('data-entity-id', String(appt.id));
        return node;
      }

      function filterAgendaAppointments(appts) {
        if (state.agendaTypeFilter === 'tasks') return [];
        var f = state.agendaFilters || {};
        return (appts || []).filter(function (a) {
          if (f.patientId && (!a.patient || a.patient.id !== f.patientId)) return false;
          if (f.modality && a.modality !== f.modality) return false;
          if (f.pendingPayment && (a.status === 'CANCELLED' || (a.paymentStatus || 'PENDING') !== 'PENDING')) return false;
          if (f.missingEvolution && !(a.status === 'COMPLETED' && a.hasEvolution === false)) return false;
          return true;
        });
      }

      function filterAgendaItems(items) {
        if (state.agendaTypeFilter === 'sessions') return [];
        var f = state.agendaFilters || {};
        if (f.modality || f.pendingPayment || f.missingEvolution) return [];
        return (items || []).filter(function (item) {
          if (f.patientId && item.patientId !== f.patientId) return false;
          return true;
        });
      }

      function normalizeSearchText(str) {
        return String(str || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .trim();
      }

      function attachPatientSearchCombobox(selectEl, opts) {
        if (!selectEl || selectEl._vmComboboxAttached) return selectEl && selectEl._vmComboboxApi ? selectEl._vmComboboxApi : null;
        selectEl._vmComboboxAttached = true;
        var cfg = opts || {};
        var allowAll = cfg.allowAll !== false;
        var placeholder = cfg.placeholder || 'Buscar paciente...';
        var emptyLabel = cfg.emptyLabel || (allowAll ? 'Todos os pacientes' : 'Selecione um paciente');

        var wrap = document.createElement('div');
        wrap.className = 'vm-patient-combobox';
        var ctrl = document.createElement('div');
        ctrl.className = 'vm-combobox-control';

        var ns = 'http://www.w3.org/2000/svg';
        var icon = document.createElementNS(ns, 'svg');
        icon.setAttribute('class', 'vm-combobox-icon');
        icon.setAttribute('width', '14');
        icon.setAttribute('height', '14');
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('fill', 'none');
        icon.setAttribute('stroke', 'currentColor');
        icon.setAttribute('stroke-width', '2');
        icon.setAttribute('stroke-linecap', 'round');
        icon.setAttribute('stroke-linejoin', 'round');
        icon.setAttribute('aria-hidden', 'true');
        var circle = document.createElementNS(ns, 'circle');
        circle.setAttribute('cx', '11');
        circle.setAttribute('cy', '11');
        circle.setAttribute('r', '8');
        var line = document.createElementNS(ns, 'line');
        line.setAttribute('x1', '21');
        line.setAttribute('y1', '21');
        line.setAttribute('x2', '16.65');
        line.setAttribute('y2', '16.65');
        icon.appendChild(circle);
        icon.appendChild(line);

        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'vm-combobox-input';
        input.autocomplete = 'off';
        input.setAttribute('spellcheck', 'false');
        input.setAttribute('role', 'combobox');
        input.setAttribute('aria-autocomplete', 'list');
        input.setAttribute('aria-expanded', 'false');
        input.placeholder = placeholder;

        var clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'vm-combobox-clear hidden';
        clearBtn.setAttribute('aria-label', 'Limpar seleção de paciente');
        clearBtn.textContent = '\u00d7';

        var menu = document.createElement('div');
        menu.className = 'vm-combobox-menu hidden';
        menu.setAttribute('role', 'listbox');
        var menuId = (selectEl.id || 'patient-cb') + '-listbox';
        menu.id = menuId;
        input.setAttribute('aria-controls', menuId);

        ctrl.appendChild(icon);
        ctrl.appendChild(input);
        ctrl.appendChild(clearBtn);
        wrap.appendChild(ctrl);
        wrap.appendChild(menu);

        if (selectEl.parentNode) {
          selectEl.parentNode.insertBefore(wrap, selectEl);
        }
        selectEl.classList.add('vm-combobox-native-select');
        selectEl.setAttribute('tabindex', '-1');
        selectEl.setAttribute('aria-hidden', 'true');

        var isOpen = false;
        var highlightedIdx = -1;
        var currentMatches = [];

        function getOptionItems() {
          var list = [];
          var ptsById = {};
          (state.patients || []).forEach(function (p) {
            if (p && p.id) ptsById[p.id] = p;
          });
          Array.prototype.forEach.call(selectEl.options || [], function (opt) {
            var val = opt.value || '';
            var label = opt.textContent || '';
            var pat = val ? ptsById[val] : null;
            var rawPhone = pat && pat.phone ? extractBrPhoneDigits(pat.phone) : '';
            var formattedPhone = rawPhone ? formatBrPhone(rawPhone) : '';
            var rawCpf = pat && pat.cpf ? String(pat.cpf).replace(/\D/g, '') : '';
            var subParts = [];
            if (formattedPhone) subParts.push(formattedPhone);
            if (rawCpf) subParts.push('CPF ' + rawCpf.slice(0, 3) + '.***');
            list.push({
              value: val,
              label: label,
              isPlaceholder: !val,
              searchNorm: normalizeSearchText(label + ' ' + (opt.dataset && opt.dataset.searchMeta ? opt.dataset.searchMeta : '')),
              searchDigits: (rawPhone + ' ' + rawCpf + ' ' + (pat && pat.phone ? pat.phone.replace(/\D/g, '') : '')).trim(),
              subLabel: subParts.join(' · ')
            });
          });
          return list;
        }

        function syncInputFromSelect() {
          var val = selectEl.value || '';
          var selectedOpt = selectEl.options && selectEl.selectedIndex >= 0
            ? selectEl.options[selectEl.selectedIndex]
            : null;
          if (val && selectedOpt) {
            input.value = selectedOpt.textContent || '';
            input.classList.add('privacy-blur');
            clearBtn.classList.remove('hidden');
          } else {
            input.value = '';
            input.placeholder = val ? placeholder : (allowAll ? emptyLabel : placeholder);
            input.classList.remove('privacy-blur');
            clearBtn.classList.add('hidden');
          }
        }

        function closeMenu() {
          if (!isOpen) return;
          isOpen = false;
          highlightedIdx = -1;
          input.setAttribute('aria-expanded', 'false');
          if (window.gsap && typeof window.gsap.killTweensOf === 'function') {
            window.gsap.killTweensOf(menu);
          }
          menu.classList.add('hidden');
        }

        function renderOptions(filterQuery) {
          var qNorm = normalizeSearchText(filterQuery);
          var qDigits = String(filterQuery || '').replace(/\D/g, '');
          var items = getOptionItems();
          currentMatches = items.filter(function (it) {
            if (!qNorm && !qDigits) {
              return allowAll || !it.isPlaceholder;
            }
            if (it.isPlaceholder) return allowAll && qNorm && it.searchNorm.indexOf(qNorm) !== -1;
            var nameHit = qNorm ? it.searchNorm.indexOf(qNorm) !== -1 : false;
            var digitHit = qDigits ? it.searchDigits.indexOf(qDigits) !== -1 : false;
            return nameHit || digitHit;
          });
          menu.textContent = '';
          if (currentMatches.length === 0) {
            var emptyDiv = document.createElement('div');
            emptyDiv.className = 'vm-combobox-empty';
            emptyDiv.textContent = 'Nenhum paciente encontrado.';
            menu.appendChild(emptyDiv);
            highlightedIdx = -1;
            return;
          }
          highlightedIdx = Math.min(Math.max(highlightedIdx, 0), currentMatches.length - 1);
          var curVal = selectEl.value || '';
          currentMatches.forEach(function (it, idx) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'option');
            btn.setAttribute('aria-selected', it.value === curVal ? 'true' : 'false');
            btn.className = 'vm-combobox-option' +
              (it.value === curVal ? ' is-selected' : '') +
              (idx === highlightedIdx ? ' is-highlighted' : '');
            var title = document.createElement('span');
            if (!it.isPlaceholder) title.className = 'privacy-blur';
            title.textContent = it.label;
            btn.appendChild(title);
            if (it.subLabel && !it.isPlaceholder) {
              var sub = document.createElement('span');
              sub.className = 'vm-combobox-option-sub privacy-blur';
              sub.textContent = it.subLabel;
              btn.appendChild(sub);
            }
            btn.addEventListener('pointerdown', function (ev) {
              ev.preventDefault();
              selectValue(it.value);
            });
            menu.appendChild(btn);
          });
        }

        function openMenu(filterQuery) {
          renderOptions(filterQuery);
          var wasHidden = menu.classList.contains('hidden');
          menu.classList.remove('hidden');
          isOpen = true;
          input.setAttribute('aria-expanded', 'true');
          if (wasHidden && window.gsap && typeof window.gsap.fromTo === 'function' &&
            (!window.VernaMotion || !window.VernaMotion.prefersReducedMotion || !window.VernaMotion.prefersReducedMotion())) {
            window.gsap.fromTo(
              menu,
              { opacity: 0, y: -4 },
              { opacity: 1, y: 0, duration: 0.18, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform,opacity' }
            );
          }
        }

        function selectValue(nextVal) {
          selectEl.value = nextVal || '';
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          syncInputFromSelect();
          closeMenu();
        }

        function updateHighlight() {
          var btns = menu.querySelectorAll('.vm-combobox-option');
          btns.forEach(function (b, idx) {
            var active = idx === highlightedIdx;
            b.classList.toggle('is-highlighted', active);
            if (active && typeof b.scrollIntoView === 'function') {
              b.scrollIntoView({ block: 'nearest' });
            }
          });
        }

        input.addEventListener('focus', function () {
          openMenu('');
        });
        input.addEventListener('input', function () {
          clearBtn.classList.toggle('hidden', !input.value && !selectEl.value);
          highlightedIdx = 0;
          openMenu(input.value);
        });
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            if (!isOpen) {
              openMenu(input.value);
              return;
            }
            if (currentMatches.length > 0) {
              highlightedIdx = (highlightedIdx + 1) % currentMatches.length;
              updateHighlight();
            }
          } else if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            if (!isOpen) {
              openMenu(input.value);
              return;
            }
            if (currentMatches.length > 0) {
              highlightedIdx = (highlightedIdx - 1 + currentMatches.length) % currentMatches.length;
              updateHighlight();
            }
          } else if (ev.key === 'Enter' && isOpen) {
            if (highlightedIdx >= 0 && currentMatches[highlightedIdx]) {
              ev.preventDefault();
              selectValue(currentMatches[highlightedIdx].value);
            }
          } else if (ev.key === 'Escape' && isOpen) {
            ev.preventDefault();
            ev.stopPropagation();
            syncInputFromSelect();
            closeMenu();
          }
        });
        input.addEventListener('blur', function () {
          setTimeout(function () {
            if (!wrap.contains(document.activeElement)) {
              syncInputFromSelect();
              closeMenu();
            }
          }, 120);
        });
        clearBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          input.value = '';
          selectValue('');
          input.focus();
          openMenu('');
        });
        document.addEventListener('click', function (ev) {
          if (isOpen && !wrap.contains(ev.target)) {
            syncInputFromSelect();
            closeMenu();
          }
        });

        var api = { sync: syncInputFromSelect, close: closeMenu };
        selectEl._vmComboboxApi = api;
        selectEl._syncCombobox = syncInputFromSelect;
        syncInputFromSelect();
        return api;
      }

      function populateAgendaPatientSelects(selectedFilterId, selectedTaskId) {
        var pts = state.patients || [];
        if (el.afPatient) {
          var prevFilter = selectedFilterId !== undefined ? selectedFilterId : el.afPatient.value;
          el.afPatient.textContent = '';
          var optAll = document.createElement('option');
          optAll.value = '';
          optAll.textContent = 'Todos os pacientes';
          el.afPatient.appendChild(optAll);
          pts.forEach(function (p) {
            var opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name || 'Paciente';
            el.afPatient.appendChild(opt);
          });
          el.afPatient.value = prevFilter || '';
          attachPatientSearchCombobox(el.afPatient, {
            allowAll: true,
            emptyLabel: 'Todos os pacientes',
            placeholder: 'Buscar paciente...'
          });
          if (typeof el.afPatient._syncCombobox === 'function') el.afPatient._syncCombobox();
        }
        if (el.aiPatient) {
          var prevTask = selectedTaskId !== undefined ? selectedTaskId : el.aiPatient.value;
          el.aiPatient.textContent = '';
          var optNone = document.createElement('option');
          optNone.value = '';
          optNone.textContent = 'Nenhum paciente vinculado';
          el.aiPatient.appendChild(optNone);
          pts.forEach(function (p) {
            var opt2 = document.createElement('option');
            opt2.value = p.id;
            opt2.textContent = p.name || 'Paciente';
            el.aiPatient.appendChild(opt2);
          });
          el.aiPatient.value = prevTask || '';
          attachPatientSearchCombobox(el.aiPatient, {
            allowAll: true,
            emptyLabel: 'Nenhum paciente vinculado',
            placeholder: 'Buscar paciente...'
          });
          if (typeof el.aiPatient._syncCombobox === 'function') el.aiPatient._syncCombobox();
        }
      }

      function hideAgendaConflictsBanner() {
        state.lastAgendaConflicts = [];
        if (!el.agendaConflictsBanner) return;
        closeOverlay(el.agendaConflictsBanner);
      }

      function showAgendaConflictsBanner(conflicts, contextLabel) {
        if (!el.agendaConflictsBanner || !Array.isArray(conflicts) || conflicts.length === 0) {
          hideAgendaConflictsBanner();
          return;
        }
        state.lastAgendaConflicts = conflicts;
        el.agendaConflictsBanner.textContent = '';

        var head = document.createElement('div');
        head.className = 'conflicts-head';
        var title = document.createElement('span');
        title.textContent = (contextLabel || 'Série recorrente') + ': ' + conflicts.length + (conflicts.length === 1 ? ' data não pôde ser aplicada por conflito ou feriado' : ' datas não puderam ser aplicadas por conflito ou feriado');
        head.appendChild(title);

        var dismissBtn = document.createElement('button');
        dismissBtn.type = 'button';
        dismissBtn.className = 'btn btn-secondary btn-sm';
        dismissBtn.textContent = 'Dispensar';
        dismissBtn.addEventListener('click', hideAgendaConflictsBanner);
        head.appendChild(dismissBtn);
        el.agendaConflictsBanner.appendChild(head);

        var ul = document.createElement('ul');
        ul.className = 'conflicts-list';
        conflicts.forEach(function (c) {
          var li = document.createElement('li');
          var dateTxt = c.date ? formatDateBr(c.date) : 'Data';
          li.textContent = dateTxt + ' — ' + (c.reason || c.holidayName || 'Horário indisponível');
          ul.appendChild(li);
        });
        el.agendaConflictsBanner.appendChild(ul);
        openOverlay(el.agendaConflictsBanner);
      }

      function createTaskQuickCheckButton(item, onUpdated) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'task-quick-check' + (item.completed ? ' is-checked' : '');
        btn.setAttribute('aria-pressed', item.completed ? 'true' : 'false');
        btn.setAttribute('aria-label', item.completed ? 'Desmarcar conclusão' : 'Concluir tarefa');
        btn.title = item.completed ? 'Concluída (clique para reabrir)' : 'Marcar como concluída';
        if (item.completed) {
          btn.appendChild(createCheckSvg(10));
        }
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          toggleAgendaItemComplete(item, onUpdated).catch(function (err) {
            showAlert(err.message || 'Não foi possível atualizar a tarefa.', 'error');
          });
        });
        return btn;
      }

      async function toggleAgendaItemComplete(item, onUpdated) {
        await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(item.id) + '/toggle', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ completed: !item.completed })
        });
        if (typeof onUpdated === 'function') {
          await onUpdated();
        } else {
          await loadAgenda();
        }
        pulseEntityById(item && item.id);
      }

      async function refreshAgendaCounters(forceRefresh) {
        if (!forceRefresh) {
          var cachedWl = getCachedEntry('/api/panel/waiting-list', AGENDA_WINDOW_STALE_MS);
          if (cachedWl && cachedWl.data) {
            var cCount = Array.isArray(cachedWl.data.patients) ? cachedWl.data.patients.length : 0;
            state.waitingListCount = cCount;
            if (el.agendaWaitlistBadge) {
              el.agendaWaitlistBadge.textContent = String(cCount);
            }
          } else {
            swrFetch(
              '/api/panel/waiting-list',
              function (wlData) {
                var count = (wlData && Array.isArray(wlData.patients)) ? wlData.patients.length : 0;
                state.waitingListCount = count;
                if (el.agendaWaitlistBadge) {
                  el.agendaWaitlistBadge.textContent = String(count);
                }
              },
              { force: false }
            ).catch(function () {});
          }
        } else {
          swrFetch(
            '/api/panel/waiting-list',
            function (wlData) {
              var count = (wlData && Array.isArray(wlData.patients)) ? wlData.patients.length : 0;
              state.waitingListCount = count;
              if (el.agendaWaitlistBadge) {
                el.agendaWaitlistBadge.textContent = String(count);
              }
            },
            { force: true }
          ).catch(function () {});
        }

        if (!state.patients || state.patients.length === 0 || forceRefresh) {
          swrFetch(
            '/api/panel/patients',
            function (d) {
              state.patients = (d && d.patients) || [];
              populateAgendaPatientSelects();
            },
            { force: Boolean(forceRefresh) }
          ).catch(function () {});
        } else {
          populateAgendaPatientSelects();
        }
      }

      function layoutTimedEvents(events) {
        var sorted = (events || []).slice().sort(function (a, b) {
          return a.startMin - b.startMin || a.endMin - b.endMin;
        });
        var placed = [];
        var active = [];
        var groupItems = [];
        var groupMaxEnd = -1;

        function finalizeGroup() {
          if (groupItems.length === 0) return;
          var maxCols = 1;
          groupItems.forEach(function (ev) {
            if (ev.colIndex + 1 > maxCols) maxCols = ev.colIndex + 1;
          });
          groupItems.forEach(function (ev) {
            ev.colCount = maxCols;
          });
          groupItems = [];
        }

        sorted.forEach(function (ev) {
          if (groupItems.length > 0 && ev.startMin >= groupMaxEnd) {
            finalizeGroup();
          }
          active = active.filter(function (a) { return a.endMin > ev.startMin; });
          var usedCols = {};
          active.forEach(function (a) { usedCols[a.colIndex] = true; });
          var col = 0;
          while (usedCols[col]) col += 1;
          var item = {
            kind: ev.kind,
            data: ev.data,
            startMin: ev.startMin,
            endMin: Math.max(ev.endMin, ev.startMin + 25),
            colIndex: col,
            colCount: 1
          };
          active.push(item);
          groupItems.push(item);
          if (item.endMin > groupMaxEnd) groupMaxEnd = item.endMin;
          placed.push(item);
        });
        finalizeGroup();
        return placed;
      }

      function buildNowTimeLineElement(startHour, endHour, pxPerHour, showLabel) {
        var now = new Date();
        var mins = now.getHours() * 60 + now.getMinutes();
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        if (mins < minBound || mins > maxBound) return null;
        var topPx = ((mins - minBound) / 60) * pxPerHour;
        var timeLabel = formatTimeDisplay(minsToTime(mins));
        var line = document.createElement('div');
        line.className = 'now-time-line';
        line.style.top = topPx.toFixed(1) + 'px';
        line.title = 'Agora · ' + timeLabel;
        line.setAttribute('data-start-hour', String(startHour));
        line.setAttribute('data-end-hour', String(endHour));
        line.setAttribute('data-px-hour', String(pxPerHour));
        var dot = document.createElement('span');
        dot.className = 'now-time-dot';
        line.appendChild(dot);
        if (showLabel) {
          var tag = document.createElement('span');
          tag.className = 'now-time-tag';
          tag.textContent = timeLabel;
          line.appendChild(tag);
        }
        return line;
      }

      function refreshNowTimeLines() {
        var now = new Date();
        var mins = now.getHours() * 60 + now.getMinutes();
        var timeLabel = formatTimeDisplay(minsToTime(mins));
        document.querySelectorAll('.now-time-line').forEach(function (lineEl) {
          var sh = Number(lineEl.getAttribute('data-start-hour') || 0);
          var eh = Number(lineEl.getAttribute('data-end-hour') || 24);
          var pxH = Number(lineEl.getAttribute('data-px-hour') || 60);
          if (mins < sh * 60 || mins > eh * 60) {
            lineEl.classList.add('hidden');
          } else {
            lineEl.classList.remove('hidden');
            lineEl.style.top = (((mins - sh * 60) / 60) * pxH).toFixed(1) + 'px';
            lineEl.title = 'Agora · ' + timeLabel;
            var tagEl = lineEl.querySelector('.now-time-tag');
            if (tagEl) tagEl.textContent = timeLabel;
          }
        });
      }

      function ensureNowTimeLineInterval() {
        if (state.nowLineTimer) {
          clearInterval(state.nowLineTimer);
          state.nowLineTimer = null;
        }
        state.nowLineTimer = setInterval(refreshNowTimeLines, 60000);
      }

      function stopNowTimeLineInterval() {
        if (state.nowLineTimer) {
          clearInterval(state.nowLineTimer);
          state.nowLineTimer = null;
        }
      }

      function closeSlotQuickMenu() {
        state.slotQuickTarget = null;
        if (state.activeDragSelectionEl && state.activeDragSelectionEl.parentNode) {
          state.activeDragSelectionEl.parentNode.removeChild(state.activeDragSelectionEl);
        }
        state.activeDragSelectionEl = null;
        if (el.slotQuickMenu) closeOverlay(el.slotQuickMenu);
      }

      function openSlotQuickMenu(anchorEl, dateIso, timeHHMM, endTimeHHMM, posOverride) {
        if (!el.slotQuickMenu) return;
        closeAgendaContextMenu();
        if (el.agendaFiltersPopover) closeOverlay(el.agendaFiltersPopover);
        if (el.agendaNewMenu) closeOverlay(el.agendaNewMenu);
        closeAgendaDayOptsPopover();
        ensureBodyOverlayMount(el.slotQuickMenu);
        state.slotQuickTarget = {
          dateIso: dateIso,
          time: timeHHMM,
          endTime: endTimeHHMM || null
        };
        if (el.sqLabel) {
          el.sqLabel.textContent =
            formatDateBr(dateIso) +
            ' · ' +
            (endTimeHHMM
              ? formatTimeRangeDisplay(timeHHMM, endTimeHHMM, ' – ')
              : formatTimeDisplay(timeHHMM));
        }
        openOverlay(el.slotQuickMenu);
        var rect = anchorEl.getBoundingClientRect();
        var baseLeft = posOverride && typeof posOverride.clientX === 'number' ? posOverride.clientX + 6 : rect.left + 8;
        var baseTop = posOverride && typeof posOverride.clientY === 'number' ? posOverride.clientY + 6 : rect.top + 8;
        var margin = 12;
        var menuW = Math.min(window.innerWidth - margin * 2, el.slotQuickMenu.offsetWidth || 225);
        var menuH = el.slotQuickMenu.offsetHeight || 178;
        var maxLeft = Math.max(margin, window.innerWidth - menuW - margin);
        var maxTop = Math.max(margin, window.innerHeight - menuH - margin);
        var left = Math.round(Math.min(maxLeft, Math.max(margin, baseLeft)));
        var top = Math.round(Math.min(maxTop, Math.max(margin, baseTop)));
        el.slotQuickMenu.style.left = left + 'px';
        el.slotQuickMenu.style.top = top + 'px';
      }

      function createApptGridHeader(showDate) {
        var head = document.createElement('div');
        head.className = 'appt-grid-header' + (showDate ? ' has-date' : '');
        head.setAttribute('aria-hidden', 'true');
        var cols = [
          showDate ? 'Data / Hora' : 'Horário',
          'Paciente',
          'Modalidade',
          'Situação',
          'Pagamento',
          'Ações'
        ];
        cols.forEach(function (label, idx) {
          var span = document.createElement('span');
          span.textContent = label;
          if (idx === cols.length - 1) span.style.textAlign = 'right';
          head.appendChild(span);
        });
        return head;
      }

      function buildAppointmentRow(appt, options) {
        var opts = options || {};
        var showDate = Boolean(opts.showDate);
        var mode = opts.mode === 'request' ? 'request' : 'default';
        var onRefresh = opts.onRefresh;

        var row = document.createElement('div');
        row.className = 'appt-row clickable' + (showDate ? ' has-date' : '') + (mode === 'request' ? ' is-request' : '');
        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');
        tagApptLayerElement(row, appt);

        var timeCol = document.createElement('div');
        timeCol.className = 'appt-col-time';
        if (showDate) {
          var dateSpan = document.createElement('span');
          dateSpan.className = 'appt-row-date';
          dateSpan.textContent = formatDateBr(appt.dateIso);
          timeCol.appendChild(dateSpan);
        }
        var timeSpan = document.createElement('span');
        timeSpan.className = 'appt-row-time';
        timeSpan.textContent = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
        timeCol.appendChild(timeSpan);

        var patientCol = document.createElement('div');
        patientCol.className = 'appt-col-patient';
        var nameSpan = document.createElement('span');
        nameSpan.className = 'appt-row-name privacy-blur';
        nameSpan.textContent = appt.patient.name;
        patientCol.appendChild(nameSpan);

        var meta = document.createElement('div');
        meta.className = 'appt-row-meta';
        var phoneSpan = document.createElement('span');
        phoneSpan.className = 'privacy-blur';
        phoneSpan.textContent = formatBrPhone(extractBrPhoneDigits(appt.patient.phone));
        meta.appendChild(phoneSpan);

        if (appt.priceCents !== null && appt.priceCents !== undefined) {
          meta.appendChild(document.createTextNode(' • '));
          var priceSpan = document.createElement('span');
          priceSpan.className = 'privacy-blur';
          priceSpan.textContent = formatBrlFromCents(appt.priceCents);
          meta.appendChild(priceSpan);
        }

        if (appt.notes) {
          meta.appendChild(document.createTextNode(' • Obs.: '));
          var notesSpan = document.createElement('span');
          notesSpan.className = 'privacy-blur';
          notesSpan.setAttribute('data-privacy-sensitive', 'true');
          notesSpan.textContent = appt.notes;
          meta.appendChild(notesSpan);
        }
        patientCol.appendChild(meta);

        var badgesWrap = document.createElement('div');
        badgesWrap.className = 'appt-col-badges';

        var modCol = document.createElement('div');
        modCol.className = 'appt-col-mod';
        var modSpan = document.createElement('span');
        modSpan.className = 'appt-row-mod';
        modSpan.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
        modCol.appendChild(modSpan);
        badgesWrap.appendChild(modCol);

        var statusCol = document.createElement('div');
        statusCol.className = 'appt-col-status';
        var pill = document.createElement('span');
        pill.className = 'status-pill status-' + appt.status;
        pill.textContent = STATUS_LABELS[appt.status] || appt.status;
        statusCol.appendChild(pill);
        if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
          statusCol.appendChild(createEvoPendingBadge());
        }
        badgesWrap.appendChild(statusCol);

        var payCol = document.createElement('div');
        payCol.className = 'appt-col-pay';
        var payBadge = createPaymentBadge(appt);
        if (payBadge) {
          payCol.appendChild(payBadge);
        } else {
          var noPay = document.createElement('span');
          noPay.className = 'appt-pay-empty';
          noPay.textContent = '—';
          payCol.appendChild(noPay);
        }
        badgesWrap.appendChild(payCol);

        var actions = document.createElement('div');
        actions.className = 'appt-row-actions';

        if (mode === 'request') {
          var approveBtn = document.createElement('button');
          approveBtn.type = 'button';
          approveBtn.className = 'btn btn-primary btn-sm';
          approveBtn.textContent = 'Aprovar';
          approveBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            requestStatusChange(appt, 'CONFIRMED', onRefresh);
          });
          actions.appendChild(approveBtn);

          var rejectBtn = document.createElement('button');
          rejectBtn.type = 'button';
          rejectBtn.className = 'btn btn-danger btn-sm';
          rejectBtn.textContent = 'Recusar';
          rejectBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            requestRejectBooking(appt, onRefresh);
          });
          actions.appendChild(rejectBtn);
        } else {
          if (appt.modality === 'ONLINE' && appt.meetingUrl && appt.status === 'CONFIRMED') {
            var meet = document.createElement('a');
            meet.className = 'btn btn-primary btn-sm';
            meet.href = appt.meetingUrl;
            meet.target = '_blank';
            meet.rel = 'noopener noreferrer';
            meet.textContent = 'Google Meet';
            meet.addEventListener('click', function (ev) {
              ev.stopPropagation();
            });
            actions.appendChild(meet);
          }

          var detailBtn = document.createElement('button');
          detailBtn.type = 'button';
          detailBtn.className = 'btn btn-secondary btn-sm';
          detailBtn.textContent = 'Detalhes';
          detailBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            openApptDetailModal(appt, onRefresh);
          });
          actions.appendChild(detailBtn);
        }

        row.appendChild(timeCol);
        row.appendChild(patientCol);
        row.appendChild(badgesWrap);
        row.appendChild(actions);
        row.addEventListener('click', function () {
          openApptDetailModal(appt, onRefresh);
        });
        row.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            openApptDetailModal(appt, onRefresh);
          }
        });
        if (opts.enableContextMenu) {
          row.addEventListener('contextmenu', function (ev) {
            openAgendaContextMenu(ev, { kind: 'session', data: appt, onRefresh: onRefresh });
          });
        }
        return row;
      }

      function renderAppointmentDetailSummary(container, appt) {
        if (!container) return;
        container.textContent = '';

        var head = document.createElement('div');
        head.className = 'ad-summary-head';

        var nameSpan = document.createElement('span');
        nameSpan.className = 'ad-summary-name privacy-blur';
        nameSpan.textContent = appt.patient.name;
        head.appendChild(nameSpan);

        var pill = document.createElement('span');
        pill.className = 'status-pill status-' + appt.status;
        pill.textContent = STATUS_LABELS[appt.status] || appt.status;
        head.appendChild(pill);

        if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
          head.appendChild(createEvoPendingBadge());
        }

        var modSpan = document.createElement('span');
        modSpan.className = 'badge ' + (appt.modality === 'IN_PERSON' ? 'badge-warn' : 'badge-info');
        modSpan.textContent = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
        head.appendChild(modSpan);
        container.appendChild(head);

        var timeRange = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
        var metaDate = document.createElement('div');
        metaDate.className = 'ad-summary-meta';
        metaDate.textContent = formatFullDatePtFromIso(appt.dateIso) + ' • ' + timeRange;
        container.appendChild(metaDate);

        var metaContact = document.createElement('div');
        metaContact.className = 'ad-summary-meta';
        var phoneSpan = document.createElement('span');
        phoneSpan.className = 'privacy-blur';
        phoneSpan.textContent = formatBrPhone(extractBrPhoneDigits(appt.patient.phone));
        metaContact.appendChild(phoneSpan);
        if (appt.patient.email) {
          metaContact.appendChild(document.createTextNode(' • '));
          var emailSpan = document.createElement('span');
          emailSpan.className = 'privacy-blur';
          emailSpan.textContent = appt.patient.email;
          metaContact.appendChild(emailSpan);
        }
        container.appendChild(metaContact);

        if (appt.modality === 'IN_PERSON' && appt.clinicAddress) {
          var addrEl = document.createElement('div');
          addrEl.className = 'ad-summary-meta';
          addrEl.textContent = 'Endereço: ' + appt.clinicAddress;
          container.appendChild(addrEl);
        }

        if (appt.notes) {
          var noteEl = document.createElement('div');
          noteEl.className = 'ad-summary-meta';
          noteEl.appendChild(document.createTextNode('Obs.: '));
          var noteVal = document.createElement('span');
          noteVal.className = 'privacy-blur';
          noteVal.setAttribute('data-privacy-sensitive', 'true');
          noteVal.textContent = appt.notes;
          noteEl.appendChild(noteVal);
          container.appendChild(noteEl);
        }
      }

      function buildAppointmentDetailSections(appt, onRefresh) {
        var frag = document.createDocumentFragment();

        var hasMeet = appt.modality === 'ONLINE' && appt.meetingUrl && appt.status === 'CONFIRMED';
        var waReminderUrl = appt.status !== 'CANCELLED' ? buildWhatsAppReminderUrl(appt) : null;
        var hasWa = Boolean(appt.patient && appt.patient.whatsappUrl);
        var needsEvolution = appt.status === 'COMPLETED' && appt.hasEvolution === false;
        if (hasMeet || waReminderUrl || hasWa || needsEvolution) {
          var secCare = document.createElement('div');
          secCare.className = 'ad-section';

          var secCareTitle = document.createElement('div');
          secCareTitle.className = 'ad-section-title';
          secCareTitle.textContent = 'Atendimento';
          secCare.appendChild(secCareTitle);

          var careActions = document.createElement('div');
          careActions.className = 'ad-actions-row';

          if (hasMeet) {
            var meet = document.createElement('a');
            meet.className = 'btn btn-primary btn-sm';
            meet.href = appt.meetingUrl;
            meet.target = '_blank';
            meet.rel = 'noopener noreferrer';
            meet.textContent = 'Google Meet';
            careActions.appendChild(meet);
          }

          if (waReminderUrl) {
            var waRem = document.createElement('a');
            waRem.className = 'btn btn-secondary btn-sm';
            waRem.href = waReminderUrl;
            waRem.target = '_blank';
            waRem.rel = 'noopener noreferrer';
            waRem.textContent = 'Lembrete WhatsApp';
            careActions.appendChild(waRem);
          }

          if (hasWa) {
            var wa = document.createElement('a');
            wa.className = 'btn btn-secondary btn-sm';
            wa.href = appt.patient.whatsappUrl;
            wa.target = '_blank';
            wa.rel = 'noopener noreferrer';
            wa.textContent = 'WhatsApp';
            careActions.appendChild(wa);
          }

          if (needsEvolution && appt.patient && appt.patient.id) {
            var regEvoBtn = document.createElement('button');
            regEvoBtn.type = 'button';
            regEvoBtn.className = 'btn btn-secondary btn-sm';
            regEvoBtn.textContent = 'Registrar evolução';
            regEvoBtn.addEventListener('click', async function () {
              regEvoBtn.disabled = true;
              try {
                closeOverlay(el.apptDetailModal);
                await openPatientProfile(appt.patient.id, 'records');
                openEvolutionForm(null, {
                  sessionDate: appt.dateIso,
                  appointmentId: appt.id,
                  title: 'Sessão de ' + formatDateBr(appt.dateIso),
                  content: ''
                });
              } catch (err) {
                showAlert((err && err.message) || 'Não foi possível abrir o prontuário.', 'error');
              } finally {
                regEvoBtn.disabled = false;
              }
            });
            careActions.appendChild(regEvoBtn);
          }

          secCare.appendChild(careActions);
          frag.appendChild(secCare);
        }

        var secStatus = document.createElement('div');
        secStatus.className = 'ad-section';

        var secStatusTitle = document.createElement('div');
        secStatusTitle.className = 'ad-section-title';
        secStatusTitle.textContent = 'Situação da sessão';
        secStatus.appendChild(secStatusTitle);

        var statusActions = document.createElement('div');
        statusActions.className = 'ad-actions-row';

        if (appt.status === 'PENDING') {
          var btnApp = document.createElement('button');
          btnApp.type = 'button';
          btnApp.className = 'btn btn-primary btn-sm';
          btnApp.textContent = 'Aprovar';
          btnApp.addEventListener('click', function () { requestStatusChange(appt, 'CONFIRMED', onRefresh); });
          statusActions.appendChild(btnApp);

          var btnRej = document.createElement('button');
          btnRej.type = 'button';
          btnRej.className = 'btn btn-danger btn-sm';
          btnRej.textContent = 'Recusar';
          btnRej.addEventListener('click', function () { requestRejectBooking(appt, onRefresh); });
          statusActions.appendChild(btnRej);
        } else {
          if (appt.status !== 'CONFIRMED') {
            var btnConf = document.createElement('button');
            btnConf.type = 'button';
            btnConf.className = 'btn btn-secondary btn-sm';
            btnConf.textContent = 'Confirmar';
            btnConf.addEventListener('click', function () { requestStatusChange(appt, 'CONFIRMED', onRefresh); });
            statusActions.appendChild(btnConf);
          }

          if (appt.status === 'CONFIRMED') {
            var btnDone = document.createElement('button');
            btnDone.type = 'button';
            btnDone.className = 'btn btn-secondary btn-sm';
            btnDone.textContent = 'Realizada';
            btnDone.addEventListener('click', function () { requestStatusChange(appt, 'COMPLETED', onRefresh); });
            statusActions.appendChild(btnDone);

            var btnNoShow = document.createElement('button');
            btnNoShow.type = 'button';
            btnNoShow.className = 'btn btn-secondary btn-sm';
            btnNoShow.textContent = 'Falta';
            btnNoShow.addEventListener('click', function () { requestStatusChange(appt, 'NO_SHOW', onRefresh); });
            statusActions.appendChild(btnNoShow);
          }

          if (appt.status === 'PENDING' || appt.status === 'CONFIRMED') {
            var btnReschedule = document.createElement('button');
            btnReschedule.type = 'button';
            btnReschedule.className = 'btn btn-secondary btn-sm';
            btnReschedule.textContent = 'Reagendar';
            btnReschedule.addEventListener('click', function () {
              openRescheduleModal(appt, onRefresh);
            });
            statusActions.appendChild(btnReschedule);
          }

          if (appt.status !== 'CANCELLED') {
            var btnCancel = document.createElement('button');
            btnCancel.type = 'button';
            btnCancel.className = 'btn btn-danger btn-sm';
            btnCancel.textContent = 'Cancelar';
            btnCancel.addEventListener('click', function () { requestStatusChange(appt, 'CANCELLED', onRefresh); });
            statusActions.appendChild(btnCancel);
          }
        }

        secStatus.appendChild(statusActions);
        frag.appendChild(secStatus);

        if (appt.status !== 'CANCELLED') {
          var secFin = document.createElement('div');
          secFin.className = 'ad-section';

          var secFinTitle = document.createElement('div');
          secFinTitle.className = 'ad-section-title';
          secFinTitle.textContent = 'Financeiro';
          secFin.appendChild(secFinTitle);

          var finSummary = document.createElement('div');
          finSummary.className = 'ad-finance-summary';
          var currentPayBadge = createPaymentBadge(appt);
          if (currentPayBadge) finSummary.appendChild(currentPayBadge);

          var priceTextEl = document.createElement('strong');
          priceTextEl.className = 'privacy-blur';
          priceTextEl.textContent = appt.priceCents !== null && appt.priceCents !== undefined
            ? formatBrlFromCents(appt.priceCents)
            : 'Valor não informado';
          finSummary.appendChild(priceTextEl);

          if (appt.paymentMethod) {
            var methodTxt = document.createElement('span');
            methodTxt.className = 'item-meta';
            methodTxt.textContent = '• ' + (PAYMENT_METHOD_LABELS[appt.paymentMethod] || appt.paymentMethod);
            finSummary.appendChild(methodTxt);
          }
          secFin.appendChild(finSummary);

          var finActions = document.createElement('div');
          finActions.className = 'ad-actions-row';
          var currentPayStatus = appt.paymentStatus || 'PENDING';

          if (currentPayStatus === 'PENDING') {
            var payApptBtn = document.createElement('button');
            payApptBtn.type = 'button';
            payApptBtn.className = 'btn btn-secondary btn-sm';
            payApptBtn.textContent = 'Marcar como pago';
            payApptBtn.addEventListener('click', function () {
              closeOverlay(el.apptDetailModal);
              openPayModal(appt);
            });
            finActions.appendChild(payApptBtn);

            var pixApptBtn = document.createElement('button');
            pixApptBtn.type = 'button';
            pixApptBtn.className = 'btn btn-secondary btn-sm';
            pixApptBtn.textContent = 'Cobrar via Pix';
            pixApptBtn.addEventListener('click', function () {
              closeOverlay(el.apptDetailModal);
              openPixChargeModal(appt).catch(function (e) { showAlert(e.message, 'error'); });
            });
            finActions.appendChild(pixApptBtn);

            var exemptApptBtn = document.createElement('button');
            exemptApptBtn.type = 'button';
            exemptApptBtn.className = 'btn btn-secondary btn-sm';
            exemptApptBtn.textContent = 'Isentar';
            exemptApptBtn.addEventListener('click', function () {
              closeOverlay(el.apptDetailModal);
              requestExemptSession(appt);
            });
            finActions.appendChild(exemptApptBtn);
          } else if (currentPayStatus === 'PAID') {
            var receiptApptBtn = document.createElement('button');
            receiptApptBtn.type = 'button';
            receiptApptBtn.className = 'btn btn-secondary btn-sm';
            receiptApptBtn.textContent = 'Recibo';
            receiptApptBtn.addEventListener('click', function () {
              closeOverlay(el.apptDetailModal);
              openReceiptModal(appt);
            });
            finActions.appendChild(receiptApptBtn);
          }

          if (finActions.childNodes.length > 0) {
            secFin.appendChild(finActions);
          }
          frag.appendChild(secFin);
        }

        return frag;
      }

      /* ---------- Tab: Painel Unificado (Visão Geral + Foco Clínico) ---------- */
      function applyOverviewFocusMode(enabled) {
        state.focusMode = Boolean(enabled);
        if (el.tabOverview) {
          el.tabOverview.classList.toggle('is-focus-mode', state.focusMode);
        }
        if (el.ovwFocusToggleBtn) {
          el.ovwFocusToggleBtn.classList.toggle('is-active', state.focusMode);
          el.ovwFocusToggleBtn.setAttribute('aria-pressed', state.focusMode ? 'true' : 'false');
          var lbl = el.ovwFocusToggleBtn.querySelector('span');
          if (lbl) lbl.textContent = state.focusMode ? 'Sair do foco' : 'Modo Foco';
        }
      }

      /* ---------- Análises Operacionais Inteligentes (.ai-brief-card) ---------- */
      var AI_BRIEF_CURRENCY_RE = /-?R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{2})?/g;
      var aiInsightSeq = { today: 0, finance: 0, occupancy: 0 };

      function getAiBriefCardEl(scope) {
        if (scope === 'today') return el.ovwAiBrief;
        if (scope === 'finance') return el.finAiBrief;
        if (scope === 'occupancy') return el.occAiBrief;
        return null;
      }

      function getAiInsightUrl(scope) {
        if (scope === 'finance') {
          var monthIso = state.financeMonth || (__BOOT && __BOOT.ssrShell && __BOOT.ssrShell.currentMonthIso) || getLocalTodayIso().slice(0, 7);
          return '/api/insights/finance?month=' + encodeURIComponent(monthIso);
        }
        return '/api/insights/' + encodeURIComponent(scope);
      }

      function appendTextWithCurrencyPrivacyBlur(container, text) {
        var str = String(text || '');
        AI_BRIEF_CURRENCY_RE.lastIndex = 0;
        var lastIdx = 0;
        var match;
        while ((match = AI_BRIEF_CURRENCY_RE.exec(str)) !== null) {
          if (match.index > lastIdx) {
            container.appendChild(document.createTextNode(str.slice(lastIdx, match.index)));
          }
          var span = document.createElement('span');
          span.className = 'privacy-blur';
          span.textContent = match[0];
          container.appendChild(span);
          lastIdx = match.index + match[0].length;
        }
        if (lastIdx < str.length) {
          container.appendChild(document.createTextNode(str.slice(lastIdx)));
        }
      }

      var aiInsightCooldownTimers = { today: null, finance: null, occupancy: null };

      function applyAiBriefCooldownState(scope, retryAfterSeconds) {
        var card = getAiBriefCardEl(scope);
        if (!card) return;
        var refreshBtn = card.querySelector('[data-ai-refresh]');
        var timeNode = card.querySelector('[data-ai-time]');
        if (refreshBtn) {
          refreshBtn.disabled = true;
          refreshBtn.setAttribute('data-ai-cooldown', '1');
          refreshBtn.title = 'Atualização automática ativa';
        }
        if (timeNode) {
          timeNode.textContent = 'Atualização automática ativa';
        }
        if (aiInsightCooldownTimers[scope]) {
          clearTimeout(aiInsightCooldownTimers[scope]);
        }
        var waitMs = Math.max(15, Math.min(Number(retryAfterSeconds) || 60, 300)) * 1000;
        aiInsightCooldownTimers[scope] = setTimeout(function () {
          aiInsightCooldownTimers[scope] = null;
          if (refreshBtn) {
            refreshBtn.removeAttribute('data-ai-cooldown');
            refreshBtn.disabled = false;
            refreshBtn.title = 'Atualizar leitura';
          }
        }, waitMs);
      }

      function setAiBriefLoading(scope, isLoading) {
        var card = getAiBriefCardEl(scope);
        if (!card) return;
        var active = Boolean(isLoading);
        card.classList.toggle('is-loading', active);
        card.setAttribute('data-loading', active ? 'true' : 'false');
        var refreshBtn = card.querySelector('[data-ai-refresh]');
        if (refreshBtn) {
          var inCooldown = refreshBtn.getAttribute('data-ai-cooldown') === '1';
          refreshBtn.disabled = active || inCooldown;
        }
      }

      function formatAiHoursPt(hours) {
        var n = Number(hours || 0);
        if (!Number.isFinite(n)) return '0h';
        var rounded = Math.round(n * 10) / 10;
        return (Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',')) + 'h';
      }

      function capitalizePt(str) {
        var s = String(str || '');
        return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
      }

      function createAiArrowSvg() {
        var svgNs = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(svgNs, 'svg');
        svg.setAttribute('class', 'ai-brief-chip-arrow');
        svg.setAttribute('width', '13');
        svg.setAttribute('height', '13');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        var line = document.createElementNS(svgNs, 'line');
        line.setAttribute('x1', '5');
        line.setAttribute('y1', '12');
        line.setAttribute('x2', '19');
        line.setAttribute('y2', '12');
        var poly = document.createElementNS(svgNs, 'polyline');
        poly.setAttribute('points', '12 5 19 12 12 19');
        svg.appendChild(line);
        svg.appendChild(poly);
        return svg;
      }

      function renderAiBriefCard(scope, data) {
        var card = getAiBriefCardEl(scope);
        if (!card || !data) return;
        card.classList.add('is-hydrated');

        var timeNode = card.querySelector('[data-ai-time]');
        if (timeNode && data.generatedTimeLabel) {
          timeNode.textContent = 'Atualizado às ' + data.generatedTimeLabel;
        }

        var headlineNode = card.querySelector('[data-ai-headline]');
        if (headlineNode) {
          headlineNode.textContent = '';
          appendTextWithCurrencyPrivacyBlur(headlineNode, data.headline || '');
        }

        var occBar = card.querySelector('[data-ai-occ-bar]');
        if (occBar) {
          var occ = data.occupancySummary || null;
          if (occ && typeof occ.occupancyPct === 'number') {
            occBar.classList.remove('hidden');
            var pctNode = occBar.querySelector('[data-ai-occ-pct]');
            var hoursNode = occBar.querySelector('[data-ai-occ-hours]');
            var pillsNode = occBar.querySelector('[data-ai-occ-pills]');
            var fillNode = occBar.querySelector('[data-ai-occ-fill]');
            var safePct = Math.max(0, Math.min(100, Math.round(occ.occupancyPct)));
            if (pctNode) pctNode.textContent = safePct + '%';
            if (hoursNode) {
              hoursNode.textContent = formatAiHoursPt(occ.bookedHours) + ' agendadas de ' + formatAiHoursPt(occ.configuredHours);
            }
            if (fillNode) fillNode.style.width = safePct + '%';
            if (pillsNode) {
              pillsNode.textContent = '';
              if (occ.busiestWeekday) {
                var p1 = document.createElement('span');
                p1.className = 'ai-brief-occ-pill';
                p1.textContent = 'Mais cheio: ' + capitalizePt(occ.busiestWeekday) + ' (' + occ.busiestWeekdayPct + '%)';
                pillsNode.appendChild(p1);
              }
              if (occ.quietestWeekday && occ.quietestWeekday !== occ.busiestWeekday) {
                var p2 = document.createElement('span');
                p2.className = 'ai-brief-occ-pill';
                p2.textContent = 'Mais ocioso: ' + capitalizePt(occ.quietestWeekday) + ' (' + occ.quietestWeekdayPct + '%)';
                pillsNode.appendChild(p2);
              }
            }
          } else {
            occBar.classList.add('hidden');
          }
        }

        var hlList = card.querySelector('[data-ai-highlights]');
        if (hlList) {
          var items = Array.isArray(data.highlights) ? data.highlights : [];
          hlList.textContent = '';
          items.forEach(function (text) {
            var li = document.createElement('li');
            li.className = 'ai-brief-highlight-item';
            var span = document.createElement('span');
            appendTextWithCurrencyPrivacyBlur(span, text);
            li.appendChild(span);
            hlList.appendChild(li);
          });
          hlList.classList.toggle('hidden', items.length === 0);
        }

        var actWrap = card.querySelector('[data-ai-actions]');
        if (actWrap) {
          var actions = Array.isArray(data.actions) ? data.actions : [];
          actWrap.textContent = '';
          actions.forEach(function (chip) {
            if (!chip || !chip.label || !chip.action) return;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ai-brief-chip';
            btn.setAttribute('data-ai-action', String(chip.action));
            if (chip.target) btn.setAttribute('data-ai-target', String(chip.target));
            if (chip.dateIso) btn.setAttribute('data-ai-date', String(chip.dateIso));
            if (chip.time) btn.setAttribute('data-ai-time', String(chip.time));
            var lbl = document.createElement('span');
            lbl.textContent = String(chip.label);
            btn.appendChild(lbl);
            btn.appendChild(createAiArrowSvg());
            actWrap.appendChild(btn);
          });
          actWrap.classList.toggle('hidden', actions.length === 0);
        }
      }

      async function loadInsightForScope(scope, options) {
        var opts = options || {};
        var card = getAiBriefCardEl(scope);
        if (!card) return;
        var reqSeq = ++aiInsightSeq[scope];
        var url = getAiInsightUrl(scope);
        var silent = Boolean(opts.silent);
        var cached = getCachedEntry(url);
        var needsSsrUpgrade = Boolean(cached && cached.data && cached.data._ssrLocalSeed === true);
        if (cached && cached.data && !opts.force) {
          renderAiBriefCard(scope, cached.data);
          if (!cached.isStale && !needsSsrUpgrade) return;
        }
        if (!silent && !cached) {
          setAiBriefLoading(scope, true);
        }
        try {
          var data = await fetchDedupedGet(url);
          if (reqSeq !== aiInsightSeq[scope]) return;
          if (data) {
            panelMemoryCache.set(url, {
              data: data,
              hash: stableJsonFingerprint(data),
              updatedAt: Date.now()
            });
            renderAiBriefCard(scope, data);
          }
        } catch (_err) {
          // Mantém última leitura ou texto calmo sem quebrar a tela
        } finally {
          if (reqSeq === aiInsightSeq[scope]) {
            setAiBriefLoading(scope, false);
          }
        }
      }

      async function refreshInsightForScope(scope) {
        var card = getAiBriefCardEl(scope);
        if (!card) return;
        var reqSeq = ++aiInsightSeq[scope];
        setAiBriefLoading(scope, true);
        try {
          var bodyObj = {};
          if (scope === 'finance') {
            bodyObj.month = state.financeMonth || getLocalTodayIso().slice(0, 7);
          }
          var data = await apiFetch('/api/insights/' + encodeURIComponent(scope) + '/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyObj)
          });
          if (reqSeq !== aiInsightSeq[scope]) return;
          var url = getAiInsightUrl(scope);
          panelMemoryCache.set(url, {
            data: data,
            hash: stableJsonFingerprint(data),
            updatedAt: Date.now()
          });
          renderAiBriefCard(scope, data);
        } catch (err) {
          var isRateLimited = Boolean(err && err.status === 429);
          var msg = (err && err.message) ? err.message : 'Não foi possível atualizar a leitura agora.';
          if (isRateLimited) {
            applyAiBriefCooldownState(scope, err.retryAfter);
          }
          if (window.VernaMotion && typeof window.VernaMotion.showToast === 'function') {
            window.VernaMotion.showToast(msg, isRateLimited ? 'warn' : 'error');
          } else {
            showAlert(msg, isRateLimited ? 'warn' : 'error');
          }
          return false;
        } finally {
          if (reqSeq === aiInsightSeq[scope]) {
            setAiBriefLoading(scope, false);
          }
        }
      }

      function handleAiBriefActionClick(btn) {
        var action = btn.getAttribute('data-ai-action') || '';
        var target = btn.getAttribute('data-ai-target') || '';
        var dateIso = btn.getAttribute('data-ai-date') || '';
        var timeVal = btn.getAttribute('data-ai-time') || '';

        if (action === 'open-tab' && target) {
          switchTab(target);
          return;
        }
        if (action === 'open-new-appointment') {
          openNewAppointmentScreen({
            date: dateIso || getLocalTodayIso(),
            time: timeVal || '09:00'
          });
          return;
        }
        if (action === 'finance-filter' && target) {
          var wasNotFinance = state.activeTab !== 'finance';
          if (wasNotFinance) {
            switchTab('finance');
          }
          setFinanceFilter(target, {
            scrollToFirst: target === 'UNPRICED' || target === 'OVERDUE',
            instantPill: wasNotFinance
          });
          return;
        }
        if (action === 'open-settings-pane') {
          var targetPane = target || 'finance';
          switchTab('settings');
          switchSettingsPane(targetPane);
          if (targetPane === 'finance') {
            window.requestAnimationFrame(function () {
              var priceInput = document.getElementById('cfg-default-price');
              if (priceInput) {
                if (typeof priceInput.scrollIntoView === 'function') {
                  priceInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                if (typeof priceInput.focus === 'function') {
                  try { priceInput.focus({ preventScroll: true }); } catch (_e) { priceInput.focus(); }
                }
              }
            });
          }
          return;
        }
        if (action === 'focus-weekday' && target) {
          var dayBox = document.querySelector('#weekly-editor .day-block[data-weekday="' + String(target) + '"]');
          if (dayBox) {
            if (typeof dayBox.scrollIntoView === 'function') {
              dayBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            if (window.VernaMotion && typeof window.VernaMotion.pulseUpdated === 'function') {
              window.VernaMotion.pulseUpdated(dayBox);
            }
          }
          return;
        }
        if (action === 'scroll-section' && target) {
          var secEl = document.getElementById(target);
          if (secEl) {
            if (typeof secEl.scrollIntoView === 'function') {
              secEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            if (window.VernaMotion && typeof window.VernaMotion.pulseUpdated === 'function') {
              window.VernaMotion.pulseUpdated(secEl);
            }
          }
          return;
        }
        if (action === 'focus-unconfirmed') {
          var queue = (state.myDayData && Array.isArray(state.myDayData.queue)) ? state.myDayData.queue : [];
          var unconfirmed = queue.find(function (item) {
            return (item.isUpcoming || item.isCurrent) && !item.presenceConfirmedAt && item.status === 'CONFIRMED';
          }) || queue[0];
          if (unconfirmed) {
            renderMyDayFocusAppt(unconfirmed);
            if (el.mydayQueueList) {
              var idx = queue.indexOf(unconfirmed);
              el.mydayQueueList.querySelectorAll('.myday-queue-item').forEach(function (node, i) {
                node.classList.toggle('is-selected', i === idx);
              });
            }
          }
          if (el.ovwDayCard && typeof el.ovwDayCard.scrollIntoView === 'function') {
            el.ovwDayCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          return;
        }
        if (action === 'open-pending-evolutions') {
          var q = (state.myDayData && Array.isArray(state.myDayData.queue)) ? state.myDayData.queue : [];
          var pendingEvoToday = q.find(function (item) {
            return item.status === 'COMPLETED' && !item.hasEvolution;
          });
          if (pendingEvoToday) {
            renderMyDayFocusAppt(pendingEvoToday);
            if (el.ovwDayCard && typeof el.ovwDayCard.scrollIntoView === 'function') {
              el.ovwDayCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            return;
          }
          switchTab('patients');
        }
      }

      function readAiBriefCollapsedMap() {
        try {
          var raw = window.localStorage.getItem(AI_BRIEF_COLLAPSED_STORAGE_KEY);
          var parsed = raw ? JSON.parse(raw) : null;
          return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (_e) {
          return {};
        }
      }

      function writeAiBriefCollapsedMap(map) {
        try {
          window.localStorage.setItem(AI_BRIEF_COLLAPSED_STORAGE_KEY, JSON.stringify(map || {}));
        } catch (_err) {
          // ignore storage errors
        }
      }

      function initAiBriefCards() {
        var collapsedMap = readAiBriefCollapsedMap();
        ['today', 'finance', 'occupancy'].forEach(function (scope) {
          var card = getAiBriefCardEl(scope);
          if (!card) return;
          if (collapsedMap[scope] === true) {
            card.classList.add('is-collapsed');
            var colBtn = card.querySelector('[data-ai-collapse]');
            if (colBtn) {
              colBtn.setAttribute('aria-expanded', 'false');
              colBtn.title = 'Expandir leitura';
            }
          }

          card.addEventListener('click', function (ev) {
            var refreshBtn = ev.target && ev.target.closest ? ev.target.closest('[data-ai-refresh]') : null;
            if (refreshBtn) {
              ev.preventDefault();
              var bodyEl = card.querySelector('.ai-brief-body');
              if (window.VernaMotion && typeof window.VernaMotion.runRefreshButtonFeedback === 'function') {
                window.VernaMotion.runRefreshButtonFeedback(refreshBtn, function () {
                  return refreshInsightForScope(scope);
                }, bodyEl).catch(function () {});
              } else {
                refreshInsightForScope(scope);
              }
              return;
            }
            var collapseBtn = ev.target && ev.target.closest ? ev.target.closest('[data-ai-collapse]') : null;
            if (collapseBtn) {
              ev.preventDefault();
              var nextCollapsed = !card.classList.contains('is-collapsed');
              card.classList.toggle('is-collapsed', nextCollapsed);
              collapseBtn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
              collapseBtn.title = nextCollapsed ? 'Expandir leitura' : 'Recolher leitura';
              var nextMap = readAiBriefCollapsedMap();
              nextMap[scope] = nextCollapsed;
              writeAiBriefCollapsedMap(nextMap);
              return;
            }
            var chipBtn = ev.target && ev.target.closest ? ev.target.closest('[data-ai-action]') : null;
            if (chipBtn) {
              ev.preventDefault();
              handleAiBriefActionClick(chipBtn);
            }
          });
        });
      }

      function renderOverviewData(data) {
        setMetricCardsLoading(
          [el.ovwTodayCount, el.ovwPendingCount, el.ovwMonthReceived, el.ovwMonthPending],
          false
        );
        if (el.mydayFocusSkeleton) el.mydayFocusSkeleton.classList.add('hidden');
        updateOverviewGreeting();
        var ssrTodayLabel = __BOOT && __BOOT.ssrShell && __BOOT.ssrShell.todayDateIso === data.todayDateIso
          ? __BOOT.ssrShell.todayDateLabel
          : '';
        var nextDateLabel = ssrTodayLabel || formatFullDatePtFromIso(data.todayDateIso || getLocalTodayIso()) || data.todayFullLabel || '';
        if (el.ovwDateLabel && nextDateLabel && el.ovwDateLabel.textContent !== nextDateLabel) {
          el.ovwDateLabel.textContent = nextDateLabel;
        }

        setMetricDisplay(el.ovwTodayCount, String(data.todayCount || 0));
        setMetricDisplay(el.ovwPendingCount, String(data.pendingApprovalsCount || 0));
        var monthSummary = data.monthSummary || { receivedCents: 0, pendingCents: 0, overdueCents: 0 };
        setMetricDisplay(el.ovwMonthReceived, formatBrlFromCents(monthSummary.receivedCents || 0));
        setMetricDisplay(el.ovwMonthPending, formatBrlFromCents(monthSummary.pendingCents || 0));
        el.ovwMonthOverdue.textContent = '';
        el.ovwMonthOverdue.appendChild(document.createTextNode('Em atraso: '));
        var overdueBlur = document.createElement('span');
        overdueBlur.className = 'privacy-blur';
        overdueBlur.textContent = formatBrlFromCents(monthSummary.overdueCents || 0);
        el.ovwMonthOverdue.appendChild(overdueBlur);

        updatePendingBadges(data.pendingApprovalsCount || 0);

        state.myDayData = data;
        var pendingEvos = Number(data.pendingEvolutionsCount || 0);
        if (el.mydayPendingEvoBadge) {
          el.mydayPendingEvoBadge.textContent = pendingEvos + (pendingEvos === 1 ? ' evolução pendente' : ' evoluções pendentes');
          el.mydayPendingEvoBadge.classList.toggle('hidden', pendingEvos <= 0);
        }

        var queue = Array.isArray(data.queue) ? data.queue : (data.todayAppointments || []);
        if (el.ovwQueueCount) {
          el.ovwQueueCount.textContent = queue.length + (queue.length === 1 ? ' atendimento' : ' atendimentos');
        }
        var selected = (state.myDaySelectedApptId && queue.find(function (q) { return q.id === state.myDaySelectedApptId; })) ||
          data.featuredAppointment ||
          queue[0] ||
          null;

        if (el.mydayQueueList) {
          el.mydayQueueList.textContent = '';
          if (queue.length > 0) {
            queue.forEach(function (item) {
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'myday-queue-item' + (selected && selected.id === item.id ? ' is-selected' : '');

              var left = document.createElement('div');
              var tLine = document.createElement('div');
              tLine.style.fontWeight = '700';
              tLine.style.fontSize = '0.88rem';
              tLine.textContent = formatTimeRangeDisplay(item.time, item.endTime, ' – ');
              var pLine = document.createElement('div');
              pLine.className = 'privacy-blur';
              pLine.style.fontSize = '0.86rem';
              pLine.textContent = (item.patient && item.patient.name) || 'Paciente';
              left.appendChild(tLine);
              left.appendChild(pLine);

              var right = document.createElement('div');
              var pill = document.createElement('span');
              pill.className = 'status-pill status-' + item.status;
              pill.textContent = STATUS_LABELS[item.status] || item.status;
              right.appendChild(pill);

              btn.appendChild(left);
              btn.appendChild(right);
              btn.addEventListener('click', function () {
                renderMyDayFocusAppt(item);
                el.mydayQueueList.querySelectorAll('.myday-queue-item').forEach(function (node) {
                  node.classList.remove('is-selected');
                });
                btn.classList.add('is-selected');
              });
              el.mydayQueueList.appendChild(btn);
            });
          }
        }
        renderMyDayFocusAppt(queue.length > 0 ? selected : null);

        if (el.mydayTasksList && el.mydayTasksWrap) {
          el.mydayTasksList.textContent = '';
          var tasks = data.todayTasks || [];
          el.mydayTasksWrap.classList.toggle('hidden', tasks.length === 0);
          tasks.forEach(function (t) {
            var row = document.createElement('div');
            row.className = 'birthday-row';
            var lbl = document.createElement('span');
            lbl.textContent = (t.allDay ? 'Dia inteiro · ' : formatTimeDisplay(t.startTime) + ' · ') + t.title;
            if (t.completed) lbl.style.textDecoration = 'line-through';
            row.appendChild(lbl);
            el.mydayTasksList.appendChild(row);
          });
        }

        el.ovwPendingList.textContent = '';
        var pendingList = data.pendingAppointments || [];
        if (pendingList.length === 0) {
          el.ovwPendingList.appendChild(
            createEmptyState(
              'Nenhum pedido aguardando aprovação no momento.',
              'Solicitações enviadas pelos pacientes pelo link público aparecerão aqui.',
              null,
              null,
              'inbox'
            )
          );
        } else {
          pendingList.forEach(function (appt) {
            el.ovwPendingList.appendChild(buildAppointmentRow(appt, {
              showDate: true,
              mode: 'request',
              onRefresh: loadOverview
            }));
          });
        }

        if (el.ovwBirthdaysList) {
          el.ovwBirthdaysList.textContent = '';
          var bData = data.birthdays || { today: [], month: [] };
          var bMonth = Array.isArray(bData.month) ? bData.month : [];
          if (el.ovwBirthdaysBadge) {
            el.ovwBirthdaysBadge.textContent = String(bMonth.length);
            el.ovwBirthdaysBadge.classList.toggle('hidden', bMonth.length === 0);
          }
          if (bMonth.length === 0) {
            var noneBday = document.createElement('p');
            noneBday.className = 'item-meta';
            noneBday.style.margin = '0';
            noneBday.textContent = 'Nenhum paciente ativo faz aniversário neste mês.';
            el.ovwBirthdaysList.appendChild(noneBday);
          } else {
            bMonth.forEach(function (b) {
              var bRow = document.createElement('div');
              bRow.className = 'birthday-row';

              var bLeft = document.createElement('div');
              var bTitle = document.createElement('div');
              bTitle.style.display = 'flex';
              bTitle.style.alignItems = 'center';
              bTitle.style.gap = '8px';
              bTitle.style.flexWrap = 'wrap';

              var bName = document.createElement('strong');
              bName.className = 'privacy-blur';
              bName.textContent = b.name;
              bTitle.appendChild(bName);

              if (b.isToday) {
                var todayTag = document.createElement('span');
                todayTag.className = 'badge';
                todayTag.textContent = 'Hoje';
                bTitle.appendChild(todayTag);
              }

              var bMeta = document.createElement('div');
              bMeta.className = 'item-meta';
              bMeta.style.fontSize = '0.8rem';
              bMeta.textContent = b.dayMonthLabel + (b.ageTurning ? ' • ' + b.ageTurning + ' anos' : '');

              bLeft.appendChild(bTitle);
              bLeft.appendChild(bMeta);
              bRow.appendChild(bLeft);

              if (b.whatsappUrl) {
                var bWa = document.createElement('a');
                bWa.className = 'btn btn-secondary btn-sm';
                bWa.href = b.whatsappUrl;
                bWa.target = '_blank';
                bWa.rel = 'noopener noreferrer';
                bWa.textContent = 'WhatsApp';
                bRow.appendChild(bWa);
              }

              el.ovwBirthdaysList.appendChild(bRow);
            });
          }
        }
      }

      async function loadOverview(forceRefresh) {
        var reqSeq = ++state.overviewLoadSeq;
        try {
          await Promise.all([
            loadEvolutionTemplates(false).catch(function () {}),
            loadInsightForScope('today', { force: Boolean(forceRefresh), silent: !forceRefresh }).catch(function () {}),
            swrFetch('/api/panel/overview', renderOverviewData, {
              force: Boolean(forceRefresh),
              revealEl: el.ovwDayCard,
              revealStagger: null,
              isStale: function () { return reqSeq !== state.overviewLoadSeq; },
              onLoading: function () {
                setMetricCardsLoading(
                  [el.ovwTodayCount, el.ovwPendingCount, el.ovwMonthReceived, el.ovwMonthPending],
                  true
                );
                if (el.mydayFocusSkeleton && (!el.mydayActiveWrap || el.mydayActiveWrap.classList.contains('hidden'))) {
                  el.mydayFocusSkeleton.classList.remove('hidden');
                  if (el.mydayFocusEmpty) el.mydayFocusEmpty.classList.add('hidden');
                }
                if (el.ovwPendingList && !el.ovwPendingList.children.length) {
                  renderCardListSkeleton(el.ovwPendingList, 2);
                }
              }
            })
          ]);
        } finally {
          if (reqSeq === state.overviewLoadSeq) {
            setMetricCardsLoading(
              [el.ovwTodayCount, el.ovwPendingCount, el.ovwMonthReceived, el.ovwMonthPending],
              false
            );
            if (el.mydayFocusSkeleton) el.mydayFocusSkeleton.classList.add('hidden');
          }
        }
      }

      /* ---------- Tab: Nova Consulta (2 colunas) ---------- */
      function updateNewConsultationSummary() {
        var dateIso = getDateIso(el.ncDate);
        var startVal = getTimeInput24h(el.ncStart);
        var endVal = getTimeInput24h(el.ncEnd);
        var sMins = toMins(startVal);
        var eMins = toMins(endVal);
        var dur = sMins !== null && eMins !== null && eMins > sMins ? eMins - sMins : state.ncDurationMinutes;

        el.ncSumDate.textContent = dateIso ? formatFullDatePtFromIso(dateIso) : '—';
        el.ncSumTime.textContent = startVal && endVal ? formatTimeRangeDisplay(startVal, endVal, ' – ') + ' (' + dur + ' min)' : '—';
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

        var freqVal = el.ncRecurrenceFreq ? el.ncRecurrenceFreq.value : '';
        var recCount = el.ncRecurrenceCount ? Number(el.ncRecurrenceCount.value || 4) : 4;
        var skipHol = el.ncSkipBlockedHolidays ? Boolean(el.ncSkipBlockedHolidays.checked) : true;
        if (el.ncRecurrenceOptions) el.ncRecurrenceOptions.classList.toggle('hidden', !freqVal);
        if (el.ncSkipHolidaysRow) el.ncSkipHolidaysRow.classList.toggle('hidden', !freqVal);
        if (el.ncSumRecurrenceRow && el.ncSumRecurrence) {
          if (!freqVal) {
            el.ncSumRecurrenceRow.classList.add('hidden');
            el.ncSumRecurrence.textContent = 'Sessão única';
            el.ncSubmitBtn.textContent = 'Agendar consulta';
          } else {
            var freqTxt = freqVal === 'BIWEEKLY' ? 'Quinzenal' : 'Semanal';
            el.ncSumRecurrenceRow.classList.remove('hidden');
            el.ncSumRecurrence.textContent = freqTxt + ' • ' + recCount + ' sessões' + (skipHol ? ' • pula feriados' : '');
            el.ncSubmitBtn.textContent = 'Agendar ' + recCount + ' sessões';
          }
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

        var bufferConflictItem = !conflictItem && (state.ncBusyIntervals || []).find(function (b) {
          var bStart = toMins(b.startTime);
          var bEffEnd = toMins(b.effectiveEndTime || b.endTime);
          if (bStart === null || bEffEnd === null) return false;
          return sMins < bEffEnd && eMins > bStart;
        });

        var blockOverlapItem = !conflictItem && !bufferConflictItem && (state.ncBlockOverrides || []).find(function (ov) {
          if (!ov || (ov.type && ov.type !== 'BLOCK')) return false;
          if (!ov.startTime || !ov.endTime) return true;
          var bStart = toMins(ov.startTime);
          var bEnd = toMins(ov.endTime);
          if (bStart === null || bEnd === null) return false;
          return sMins < bEnd && eMins > bStart;
        });

        var ncDateIso = getDateIso(el.ncDate);
        var ncHoliday = ncDateIso ? getHolidayForDate(ncDateIso) : null;
        var isBlockedHoliday = Boolean(ncHoliday && !ncHoliday.isOpen);

        if (conflictItem) {
          el.ncConflictBadge.textContent = 'Conflito de horário (' + formatTimeRangeDisplay(conflictItem.startTime, conflictItem.endTime, '–') + ')';
          el.ncConflictBadge.className = 'badge badge-danger';
        } else if (bufferConflictItem) {
          el.ncConflictBadge.textContent = 'Intervalo entre sessões (' + formatTimeRangeDisplay(bufferConflictItem.endTime, bufferConflictItem.effectiveEndTime, '–') + ')';
          el.ncConflictBadge.className = 'badge badge-warn';
        } else if (blockOverlapItem) {
          el.ncConflictBadge.textContent = 'Horário bloqueado no público · encaixe permitido';
          el.ncConflictBadge.className = 'badge badge-warn';
        } else if (isBlockedHoliday) {
          el.ncConflictBadge.textContent = 'Feriado bloqueado no público · encaixe permitido';
          el.ncConflictBadge.className = 'badge badge-warn';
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
          state.ncBlockOverrides = [];
          updateNewConsultationSummary();
          return;
        }
        el.ncFreeSlots.textContent = '';
        var slotSkWrap = document.createElement('div');
        slotSkWrap.style.display = 'flex';
        slotSkWrap.style.gap = '6px';
        slotSkWrap.setAttribute('aria-busy', 'true');
        slotSkWrap.setAttribute('aria-label', 'Buscando horários livres');
        for (var skI = 0; skI < 4; skI += 1) {
          var skP = document.createElement('div');
          skP.className = 'skeleton-pill skeleton-shimmer';
          skP.style.width = '58px';
          skP.style.height = '32px';
          slotSkWrap.appendChild(skP);
        }
        el.ncFreeSlots.appendChild(slotSkWrap);
        try {
          var data = await apiFetch('/api/panel/slots-preview?date=' + encodeURIComponent(dateIso));
          state.ncBusyIntervals = data.busyIntervals || [];
          state.ncBlockOverrides = data.blockOverrides || [];
          el.ncFreeSlots.textContent = '';
          if (data.holiday) {
            var previewHoliday = Object.assign({
              isPast: dateIso < getLocalTodayIso(),
              hasWeeklyRule: true
            }, data.holiday);
            var hBanner = buildHolidayBanner(previewHoliday, {
              onAfterToggle: function () {
                return loadNewConsultationSlots();
              }
            });
            hBanner.style.marginBottom = '10px';
            el.ncFreeSlots.appendChild(hBanner);
          }
          if (state.ncBlockOverrides.length > 0) {
            var ncBlockNotice = document.createElement('div');
            ncBlockNotice.className = 'list-block-row';
            ncBlockNotice.style.marginBottom = '10px';
            var nbLeft = document.createElement('div');
            nbLeft.style.display = 'flex';
            nbLeft.style.flexDirection = 'column';
            nbLeft.style.gap = '2px';
            var nbTitle = document.createElement('strong');
            nbTitle.style.fontSize = '0.82rem';
            nbTitle.textContent = 'Bloqueio ativo nesta data (' + state.ncBlockOverrides.map(function (ov) {
              var spanTxt = ov.startTime && ov.endTime ? formatTimeRangeDisplay(ov.startTime, ov.endTime, '–') : 'Dia inteiro';
              return spanTxt + (ov.reason ? ' — ' + ov.reason : '');
            }).join(' · ') + ')';
            var nbDesc = document.createElement('span');
            nbDesc.className = 'item-meta';
            nbDesc.textContent = 'O agendamento público está fechado neste período, mas o encaixe manual por você é permitido.';
            nbLeft.appendChild(nbTitle);
            nbLeft.appendChild(nbDesc);
            var nbBadge = document.createElement('span');
            nbBadge.className = 'badge badge-warn';
            nbBadge.textContent = 'Encaixe manual';
            ncBlockNotice.appendChild(nbLeft);
            ncBlockNotice.appendChild(nbBadge);
            el.ncFreeSlots.appendChild(ncBlockNotice);
          }
          var slots = data.freeSlots || [];
          if (slots.length === 0) {
            var none = document.createElement('span');
            none.className = 'item-meta';
            none.textContent = data.holiday && !data.holiday.isOpen
              ? 'Feriado bloqueado por padrão para o paciente. Libere a data acima ou informe um horário manual ao lado.'
              : 'Sem horários livres na grade padrão. Você ainda pode agendar manualmente se não houver conflito.';
            el.ncFreeSlots.appendChild(none);
          } else {
            var curStart = getTimeInput24h(el.ncStart);
            slots.forEach(function (s) {
              var chip = document.createElement('button');
              chip.type = 'button';
              chip.className = 'free-chip' + (s.time === curStart ? ' active' : '');
              chip.dataset.time24 = s.time;
              chip.textContent = formatTimeDisplay(s.time);
              chip.addEventListener('click', function () {
                setTimeInputValue(el.ncStart, s.time);
                var sm = toMins(s.time);
                if (sm !== null) {
                  setTimeInputValue(el.ncEnd, minsToTime(sm + state.ncDurationMinutes));
                }
                el.ncFreeSlots.querySelectorAll('.free-chip').forEach(function (c) {
                  c.classList.toggle('active', c.dataset.time24 === s.time);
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

      function createEmptyStateSvg(iconKind) {
        var ns = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('width', '18');
        svg.setAttribute('height', '18');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        function addEl(tag, attrs) {
          var node = document.createElementNS(ns, tag);
          Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
          svg.appendChild(node);
        }
        if (iconKind === 'inbox') {
          addEl('polyline', { points: '22 12 16 12 14 15 10 15 8 12 2 12' });
          addEl('path', { d: 'M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z' });
        } else if (iconKind === 'users') {
          addEl('path', { d: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' });
          addEl('circle', { cx: '9', cy: '7', r: '4' });
          addEl('path', { d: 'M23 21v-2a4 4 0 0 0-3-3.87' });
          addEl('path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' });
        } else if (iconKind === 'file') {
          addEl('path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' });
          addEl('polyline', { points: '14 2 14 8 20 8' });
          addEl('line', { x1: '16', y1: '13', x2: '8', y2: '13' });
          addEl('line', { x1: '16', y1: '17', x2: '8', y2: '17' });
        } else {
          addEl('rect', { x: '3', y: '4', width: '18', height: '18', rx: '2' });
          addEl('line', { x1: '16', y1: '2', x2: '16', y2: '6' });
          addEl('line', { x1: '8', y1: '2', x2: '8', y2: '6' });
          addEl('line', { x1: '3', y1: '10', x2: '21', y2: '10' });
        }
        return svg;
      }

      function createEmptyState(title, subtitle, actionLabel, onAction, iconKind) {
        var wrap = document.createElement('div');
        wrap.className = 'empty-state';
        var iconBox = document.createElement('span');
        iconBox.className = 'empty-state-icon';
        iconBox.setAttribute('aria-hidden', 'true');
        iconBox.appendChild(createEmptyStateSvg(iconKind || 'calendar'));
        wrap.appendChild(iconBox);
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

      function selectNewConsultPatient(p) {
        state.ncSelectedPatient = p;
        el.ncPatientSearch.value = p.name;
        if (el.ncPatientClearBtn) el.ncPatientClearBtn.classList.remove('hidden');
        el.ncAutocomplete.classList.add('hidden');
        el.ncPatientSearch.setAttribute('aria-expanded', 'false');
        state.ncAutocompleteHighlightIdx = -1;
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
      }

      function filterNewConsultPatientAutocomplete() {
        var raw = el.ncPatientSearch.value.trim();
        var q = normalizeSearchText(raw);
        state.ncSelectedPatient = null;
        el.ncSelectedPatient.textContent = '';
        if (el.ncPatientClearBtn) el.ncPatientClearBtn.classList.toggle('hidden', !raw);
        updateNewAppointmentPriceHint(null);
        if (!q) {
          el.ncAutocomplete.classList.add('hidden');
          el.ncPatientSearch.setAttribute('aria-expanded', 'false');
          state.ncAutocompleteHighlightIdx = -1;
          updateNewConsultationSummary();
          return;
        }
        var digits = raw.replace(/\D/g, '');
        var matches = state.patients.filter(function (p) {
          var pPhone = p.phone || '';
          var pLocal = extractBrPhoneDigits(pPhone);
          return (
            normalizeSearchText(p.name || '').includes(q) ||
            (digits && (pPhone.includes(digits) || pLocal.includes(digits))) ||
            (digits && (p.cpf || '').includes(digits))
          );
        }).slice(0, 8);

        el.ncAutocomplete.textContent = '';
        if (matches.length === 0) {
          el.ncAutocomplete.classList.add('hidden');
          el.ncPatientSearch.setAttribute('aria-expanded', 'false');
          state.ncAutocompleteHighlightIdx = -1;
          updateNewConsultationSummary();
          return;
        }
        state.ncAutocompleteHighlightIdx = 0;
        var wasHidden = el.ncAutocomplete.classList.contains('hidden');
        matches.forEach(function (p, idx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.setAttribute('role', 'option');
          btn.className = 'autocomplete-item privacy-blur' + (idx === 0 ? ' is-highlighted' : '');
          btn.textContent = p.name + ' (' + formatBrPhone(extractBrPhoneDigits(p.phone)) + ')';
          btn.addEventListener('pointerdown', function (ev) {
            ev.preventDefault();
            selectNewConsultPatient(p);
          });
          el.ncAutocomplete.appendChild(btn);
        });
        el.ncAutocomplete.classList.remove('hidden');
        el.ncPatientSearch.setAttribute('aria-expanded', 'true');
        if (wasHidden && window.gsap && typeof window.gsap.fromTo === 'function' &&
          (!window.VernaMotion || !window.VernaMotion.prefersReducedMotion || !window.VernaMotion.prefersReducedMotion())) {
          window.gsap.fromTo(
            el.ncAutocomplete,
            { opacity: 0, y: -4 },
            { opacity: 1, y: 0, duration: 0.18, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform,opacity' }
          );
        }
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
        setTimeInputValue(el.ncStart, startTime);
        var sm = toMins(startTime);
        var endTime = (prefill && prefill.endTime) || '';
        var em = toMins(endTime);
        if (sm !== null && em !== null && em > sm && em - sm >= 15 && em - sm <= 240) {
          state.ncDurationMinutes = em - sm;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', Number(b.getAttribute('data-dur')) === state.ncDurationMinutes);
          });
          setTimeInputValue(el.ncEnd, minsToTime(em));
        } else {
          setTimeInputValue(el.ncEnd, sm !== null ? minsToTime(sm + defaultDur) : '09:50');
        }
        el.ncModality.value =
          (prefill && prefill.modality) ||
          (prefill && prefill.patient && prefill.patient.preferredModality) ||
          (state.profile && state.profile.offersOnline === false ? 'IN_PERSON' : 'ONLINE');
        el.ncAutocomplete.classList.add('hidden');
        el.ncAutocomplete.textContent = '';
        if (el.ncRecurrenceFreq) el.ncRecurrenceFreq.value = '';
        if (el.ncRecurrenceCount) el.ncRecurrenceCount.value = '4';
        if (el.ncSkipBlockedHolidays) el.ncSkipBlockedHolidays.checked = true;
        if (el.ncRecurrenceOptions) el.ncRecurrenceOptions.classList.add('hidden');
        if (el.ncSkipHolidaysRow) el.ncSkipHolidaysRow.classList.add('hidden');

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
      function rebuildHolidaysDateMap() {
        var byDate = {};
        Object.keys(state.holidaysByYear).forEach(function (yr) {
          var list = state.holidaysByYear[yr] || [];
          list.forEach(function (h) {
            byDate[h.date] = h;
          });
        });
        state.holidaysByDate = byDate;
      }

      async function ensureHolidaysLoadedForYears(years, forceRefresh) {
        var unique = [];
        (years || []).forEach(function (y) {
          var yr = Number(y);
          if (Number.isInteger(yr) && yr >= 2000 && yr <= 2100 && unique.indexOf(yr) === -1) {
            if (forceRefresh || !Array.isArray(state.holidaysByYear[yr])) {
              unique.push(yr);
            }
          }
        });
        if (unique.length === 0) return;

        await Promise.all(unique.map(async function (yr) {
          var data = await apiFetch('/api/panel/holidays?year=' + encodeURIComponent(String(yr)));
          state.holidaysByYear[yr] = data.holidays || [];
          if (Array.isArray(data.availableYears)) {
            state.holidayAvailableYears = data.availableYears.slice();
            syncHolidaysYearOptions(state.holidayAvailableYears);
          }
        }));
        rebuildHolidaysDateMap();
      }

      function getHolidayForDate(dateIso) {
        if (!dateIso) return null;
        return state.holidaysByDate[dateIso] || null;
      }

      function getHolidayStatusLabel(holiday) {
        if (holiday && holiday.isPast) return 'Passado';
        if (holiday && holiday.isOpen) return 'Aberto para atendimento';
        return 'Bloqueado';
      }

      function getHolidayScheduleDescription(holiday) {
        if (!holiday) return '';
        if (holiday.isPast) {
          return holiday.isOpen ? 'Aberto neste dia' : 'Bloqueado';
        }
        if (holiday.isOpen) {
          if (holiday.customStartTime && holiday.customEndTime) {
            return 'Aberto das ' + formatTimeDisplay(holiday.customStartTime) + ' às ' + formatTimeDisplay(holiday.customEndTime);
          }
          return 'Aberto (grade normal)';
        }
        return 'Bloqueado no link público';
      }

      async function toggleHolidayOpenState(holiday, shouldOpen, onAfterToggle) {
        if (!holiday || !holiday.date || state.holidayTogglePending[holiday.date]) return;
        state.holidayTogglePending[holiday.date] = true;
        showAlert('');
        try {
          if (shouldOpen) {
            var body = holiday.hasWeeklyRule === false ? { startTime: '08:00', endTime: '18:00' } : {};
            await apiFetch('/api/panel/holidays/' + encodeURIComponent(holiday.date) + '/open', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
            showAlert('Feriado ' + holiday.name + ' (' + formatDateBr(holiday.date) + ') aberto para atendimento.', 'ok');
          } else {
            await apiFetch('/api/panel/holidays/' + encodeURIComponent(holiday.date) + '/open', {
              method: 'DELETE'
            });
            showAlert('Feriado ' + holiday.name + ' (' + formatDateBr(holiday.date) + ') voltou para bloqueado.', 'ok');
          }
          var yearNum = Number(holiday.date.slice(0, 4));
          await ensureHolidaysLoadedForYears([yearNum], true);
          if (typeof onAfterToggle === 'function') {
            await onAfterToggle();
          }
          if (state.activeTab === 'agenda') {
            await loadAgenda();
          } else if (state.activeTab === 'availability') {
            await loadAvailability();
          } else if (state.activeTab === 'new-appointment' && typeof onAfterToggle !== 'function') {
            await loadNewConsultationSlots();
          }
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Não foi possível atualizar o feriado.', 'error');
        } finally {
          delete state.holidayTogglePending[holiday.date];
        }
      }

      function populateHolidayBannerElement(banner, holiday, options) {
        banner.textContent = '';
        var isPast = Boolean(holiday.isPast);
        var isOpen = Boolean(holiday.isOpen);
        banner.className = 'holiday-day-banner ' + (isPast ? 'is-past' : (isOpen ? 'is-open' : 'is-blocked'));

        var main = document.createElement('div');
        main.className = 'holiday-banner-main';

        var eyebrow = document.createElement('div');
        eyebrow.className = 'holiday-banner-eyebrow';
        eyebrow.textContent = 'Feriado nacional';
        main.appendChild(eyebrow);

        var head = document.createElement('div');
        head.className = 'holiday-banner-head';

        var nameEl = document.createElement('strong');
        nameEl.className = 'holiday-banner-name';
        nameEl.textContent = holiday.name;
        head.appendChild(nameEl);

        var pill = document.createElement('span');
        pill.className = 'holiday-status-pill ' + (isPast ? 'is-past' : (isOpen ? 'is-open' : 'is-blocked'));
        pill.textContent = getHolidayStatusLabel(holiday);
        head.appendChild(pill);

        main.appendChild(head);

        var sub = document.createElement('div');
        sub.className = 'holiday-banner-sub';
        sub.textContent = getHolidayScheduleDescription(holiday);
        main.appendChild(sub);

        banner.appendChild(main);

        if (!isPast) {
          var actions = document.createElement('div');
          actions.className = 'holiday-banner-actions';

          var toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = isOpen ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
          toggleBtn.textContent = isOpen ? 'Voltar para bloqueado' : 'Abrir para atendimento';
          toggleBtn.disabled = Boolean(state.holidayTogglePending[holiday.date]);
          toggleBtn.addEventListener('click', async function () {
            toggleBtn.disabled = true;
            await toggleHolidayOpenState(holiday, !isOpen, options && options.onAfterToggle);
          });
          actions.appendChild(toggleBtn);
          banner.appendChild(actions);
        }

        return banner;
      }

      function createHolidayLockIconSvg(size) {
        var ns = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('width', String(size || 10));
        svg.setAttribute('height', String(size || 10));
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('class', 'month-holiday-lock');
        svg.setAttribute('aria-hidden', 'true');
        var rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('x', '4');
        rect.setAttribute('y', '11');
        rect.setAttribute('width', '16');
        rect.setAttribute('height', '10');
        rect.setAttribute('rx', '2');
        var path = document.createElementNS(ns, 'path');
        path.setAttribute('d', 'M8 11V7a4 4 0 0 1 8 0v4');
        svg.appendChild(rect);
        svg.appendChild(path);
        return svg;
      }

      function populateHolidaySlimBar(bar, holiday, options) {
        bar.textContent = '';
        var isPast = Boolean(holiday.isPast);
        var isOpen = Boolean(holiday.isOpen);
        var extra = options && options.extraClass ? ' ' + options.extraClass : '';
        bar.className = 'holiday-slim-bar' + extra + ' ' + (isPast ? 'is-past' : (isOpen ? 'is-open' : 'is-blocked'));

        var info = document.createElement('div');
        info.className = 'holiday-slim-info';
        info.title = holiday.name + ' • ' + getHolidayStatusLabel(holiday);

        if (!isOpen && !isPast) {
          info.appendChild(createHolidayLockIconSvg(11));
        }

        var nameSpan = document.createElement('span');
        nameSpan.className = 'holiday-slim-name';
        nameSpan.textContent = holiday.name;
        info.appendChild(nameSpan);
        bar.appendChild(info);

        if (!isPast) {
          var toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'holiday-slim-btn';
          toggleBtn.textContent = isOpen ? 'Bloquear dia' : 'Abrir dia';
          toggleBtn.disabled = Boolean(state.holidayTogglePending[holiday.date]);
          toggleBtn.addEventListener('click', async function () {
            toggleBtn.disabled = true;
            await toggleHolidayOpenState(holiday, !isOpen, options && options.onAfterToggle);
          });
          bar.appendChild(toggleBtn);
        }

        return bar;
      }

      function buildHolidaySlimBar(holiday, options) {
        var bar = document.createElement('div');
        bar.setAttribute('data-agenda-layer', 'block');
        return populateHolidaySlimBar(bar, holiday, options);
      }

      function buildHolidayBanner(holiday, options) {
        var elBanner = document.createElement('div');
        return populateHolidayBannerElement(elBanner, holiday, options);
      }

      function buildAgendaTaskRow(item, options) {
        var opts = options || {};
        var row = document.createElement('div');
        row.className = 'agenda-task-row cat-' + (item.category || 'PERSONAL');
        row.setAttribute('data-agenda-layer', 'task');
        if (item && item.id) row.setAttribute('data-entity-id', String(item.id));
        row.style.cursor = 'pointer';
        row.addEventListener('contextmenu', function (ev) {
          openAgendaContextMenu(ev, { kind: 'task', data: item, onRefresh: opts.onUpdated || loadAgenda });
        });

        var left = document.createElement('div');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '10px';
        left.style.minWidth = '0';
        left.style.flex = '1';

        left.appendChild(createTaskQuickCheckButton(item, opts.onUpdated));

        var info = document.createElement('div');
        info.style.minWidth = '0';
        info.style.flex = '1';

        var titleEl = document.createElement('div');
        titleEl.className = 'task-title' + (item.completed ? ' is-completed' : '');
        titleEl.style.fontWeight = '700';
        titleEl.style.fontSize = '0.88rem';
        titleEl.textContent = item.title;
        info.appendChild(titleEl);

        var metaParts = [AGENDA_CATEGORY_LABELS[item.category] || 'Pessoal'];
        metaParts.push(
          item.allDay
            ? 'Dia inteiro'
            : formatTimeRangeDisplay(item.startTime, item.endTime, ' – ')
        );
        if (item.blocksAvailability) metaParts.push('Bloqueia agenda');
        var meta = document.createElement('div');
        meta.className = 'item-meta';
        meta.style.fontSize = '0.77rem';
        meta.appendChild(document.createTextNode(metaParts.join(' • ')));
        if (item.patient && item.patient.name) {
          meta.appendChild(document.createTextNode(' • '));
          var patSpan = document.createElement('span');
          patSpan.className = 'privacy-blur';
          patSpan.textContent = item.patient.name;
          meta.appendChild(patSpan);
        }
        info.appendChild(meta);
        left.appendChild(info);

        var editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = 'Editar';
        editBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          openAgendaItemModal(item, null, opts.onUpdated);
        });

        row.appendChild(left);
        row.appendChild(editBtn);
        row.addEventListener('click', function () {
          openAgendaItemModal(item, null, opts.onUpdated);
        });
        return row;
      }

      function renderMonthSelectedDayPanel() {
        var targetIso = state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso();
        el.monthSelectedDayTitle.textContent = 'Agenda do dia • ' + formatDateBr(targetIso);
        var dayAppts = state.monthByDate[targetIso] || [];
        var dayTasks = state.monthTasksByDate[targetIso] || [];
        var dayBlocks = getBlocksForDate(targetIso);
        var holiday = getHolidayForDate(targetIso);
        var countParts = [];
        if (dayAppts.length > 0) countParts.push(dayAppts.length === 1 ? '1 sessão' : dayAppts.length + ' sessões');
        if (dayTasks.length > 0) countParts.push(dayTasks.length === 1 ? '1 tarefa' : dayTasks.length + ' tarefas');
        if (dayBlocks.all.length > 0) countParts.push(dayBlocks.all.length === 1 ? '1 bloqueio' : dayBlocks.all.length + ' bloqueios');
        var countLabel = countParts.length > 0 ? countParts.join(' · ') : 'Nenhum item agendado';
        var subParts = [formatFullDatePtFromIso(targetIso)];
        if (holiday) {
          subParts.push('Feriado: ' + holiday.name + ' • ' + getHolidayStatusLabel(holiday));
        }
        subParts.push(countLabel);
        el.monthSelectedDaySub.textContent = subParts.join(' • ');

        if (el.monthSelectedDayHoliday) {
          if (holiday) {
            populateHolidaySlimBar(el.monthSelectedDayHoliday, holiday, {
              extraClass: 'holiday-day-banner'
            });
          } else {
            el.monthSelectedDayHoliday.textContent = '';
            el.monthSelectedDayHoliday.className = 'holiday-slim-bar holiday-day-banner hidden';
          }
        }

        el.monthSelectedDayList.textContent = '';
        if (dayAppts.length === 0 && dayTasks.length === 0 && dayBlocks.all.length === 0) {
          var emptyTitle = 'Nada agendado neste dia';
          var emptySub = 'Use os botões acima para registrar uma consulta ou tarefa para esta data.';
          if (holiday && !holiday.isOpen && !holiday.isPast) {
            emptyTitle = 'Feriado bloqueado (' + holiday.name + ')';
            emptySub = 'A data está fechada no agendamento público, mas você pode abrir para atendimento acima ou criar um compromisso manual.';
          }
          var emptyFlat = document.createElement('div');
          emptyFlat.className = 'month-day-empty';
          var emptyTitleEl = document.createElement('div');
          emptyTitleEl.className = 'month-day-empty-title';
          emptyTitleEl.textContent = emptyTitle;
          var emptySubEl = document.createElement('p');
          emptySubEl.className = 'month-day-empty-sub';
          emptySubEl.textContent = emptySub;
          emptyFlat.appendChild(emptyTitleEl);
          emptyFlat.appendChild(emptySubEl);
          el.monthSelectedDayList.appendChild(emptyFlat);
          return;
        }

        dayBlocks.all.forEach(function (ov) {
          el.monthSelectedDayList.appendChild(buildListBlockRow(ov, false));
        });

        if (dayAppts.length > 0) {
          el.monthSelectedDayList.appendChild(createApptGridHeader(false));
          dayAppts.forEach(function (appt) {
            el.monthSelectedDayList.appendChild(buildAppointmentRow(appt, {
              showDate: false,
              enableContextMenu: true,
              onRefresh: loadAgenda
            }));
          });
        }

        dayTasks.forEach(function (task) {
          el.monthSelectedDayList.appendChild(buildAgendaTaskRow(task, {
            onUpdated: loadAgenda
          }));
        });
      }

      function selectMonthDay(cellIso) {
        state.monthSelectedDateIso = cellIso;
        state.agendaCursorIso = cellIso;
        state.agendaMiniMonthIso = cellIso.slice(0, 7);
        el.monthGrid.querySelectorAll('.month-cell').forEach(function (cellEl) {
          var isSelected = cellEl.getAttribute('data-date-iso') === cellIso;
          cellEl.classList.toggle('selected', isSelected);
          cellEl.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        });
        renderMonthSelectedDayPanel();
        renderAgendaMiniCalendar();
        renderAgendaSideSummary(
          cellIso,
          (state.monthByDate && state.monthByDate[cellIso]) || [],
          (state.monthTasksByDate && state.monthTasksByDate[cellIso]) || [],
          state.agendaBlockOverrides,
          state.agendaAvailabilityRules
        );
      }

      function hideWaitingListSuggestions() {
        if (!el.waitingListBanner) return;
        closeOverlay(el.waitingListBanner);
      }

      function showWaitingListSuggestions(suggestions, freedSlot) {
        if (!el.waitingListBanner) return;
        if (!Array.isArray(suggestions) || suggestions.length === 0) {
          hideWaitingListSuggestions();
          return;
        }
        el.waitingListBanner.textContent = '';

        var head = document.createElement('div');
        head.className = 'waiting-list-banner-head';

        var titleBox = document.createElement('div');
        var title = document.createElement('h3');
        title.className = 'waiting-list-banner-title';
        title.textContent = 'Vaga liberada — sugestões da lista de espera';
        var sub = document.createElement('p');
        sub.className = 'waiting-list-banner-sub';
        sub.textContent = 'Horário disponível em ' + formatDateBr(freedSlot.dateIso) + ' às ' + formatTimeDisplay(freedSlot.time) + '. Deseja encaixar alguém da lista de espera?';
        titleBox.appendChild(title);
        titleBox.appendChild(sub);

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn btn-secondary btn-sm';
        closeBtn.textContent = '×';
        closeBtn.setAttribute('aria-label', 'Fechar sugestões da lista de espera');
        closeBtn.addEventListener('click', hideWaitingListSuggestions);

        head.appendChild(titleBox);
        head.appendChild(closeBtn);
        el.waitingListBanner.appendChild(head);

        var list = document.createElement('div');
        list.className = 'waiting-list-items';

        suggestions.slice(0, 6).forEach(function (item) {
          var row = document.createElement('div');
          row.className = 'waiting-list-item';

          var main = document.createElement('div');
          main.className = 'waiting-list-item-main';

          var nameLine = document.createElement('div');
          nameLine.style.fontWeight = '700';
          nameLine.style.fontSize = '0.9rem';
          var nameBlur = document.createElement('span');
          nameBlur.className = 'privacy-blur';
          nameBlur.textContent = item.name;
          nameLine.appendChild(nameBlur);

          var metaLine = document.createElement('div');
          metaLine.className = 'item-meta';
          metaLine.style.fontSize = '0.8rem';
          var phoneBlur = document.createElement('span');
          phoneBlur.className = 'privacy-blur';
          phoneBlur.textContent = formatBrPhone(extractBrPhoneDigits(item.phone));
          metaLine.appendChild(phoneBlur);
          if (item.waitingListPreference) {
            metaLine.appendChild(document.createTextNode(' • Preferência: ' + item.waitingListPreference));
          }
          if (item.preferredModality) {
            metaLine.appendChild(document.createTextNode(' • ' + (item.preferredModality === 'IN_PERSON' ? 'Presencial' : 'Online')));
          }

          main.appendChild(nameLine);
          main.appendChild(metaLine);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          if (item.whatsappUrl) {
            var waBtn = document.createElement('a');
            waBtn.className = 'btn btn-secondary btn-sm';
            waBtn.href = item.whatsappUrl;
            waBtn.target = '_blank';
            waBtn.rel = 'noopener noreferrer';
            waBtn.textContent = 'WhatsApp';
            actions.appendChild(waBtn);
          }

          var fitBtn = document.createElement('button');
          fitBtn.type = 'button';
          fitBtn.className = 'btn btn-primary btn-sm';
          fitBtn.textContent = 'Encaixar neste horário';
          fitBtn.addEventListener('click', function () {
            var fullPatient = (state.patients || []).find(function (pat) {
              return pat.id === item.id;
            }) || item;
            hideWaitingListSuggestions();
            openNewAppointmentScreen({
              date: freedSlot.dateIso,
              time: freedSlot.time,
              modality: item.preferredModality || freedSlot.modality,
              patient: fullPatient
            });
          });
          actions.appendChild(fitBtn);

          row.appendChild(main);
          row.appendChild(actions);
          list.appendChild(row);
        });

        el.waitingListBanner.appendChild(list);
        openOverlay(el.waitingListBanner);
      }

      function renderPreSessionSummary(container, summary) {
        if (!container) return;
        container.textContent = '';
        if (!summary) {
          container.classList.add('hidden');
          return;
        }

        var head = document.createElement('div');
        head.className = 'presession-head';
        var title = document.createElement('span');
        title.className = 'presession-title';
        title.textContent = 'Resumo pré-sessão';
        head.appendChild(title);
        container.appendChild(head);

        var fin = summary.financial || {};
        var finRow = document.createElement('div');
        finRow.className = 'presession-fin-row';
        var finLabel = document.createElement('span');
        finLabel.className = 'item-meta';
        finLabel.textContent = 'Situação financeira:';
        finRow.appendChild(finLabel);

        var finStatus = fin.paymentStatus || 'PENDING';
        var payBadge = document.createElement('span');
        payBadge.className = 'pay-badge pay-badge-' + finStatus;
        payBadge.textContent = PAYMENT_STATUS_LABELS[finStatus] || 'Pendente';
        finRow.appendChild(payBadge);

        if (fin.paymentMethod) {
          var methodSpan = document.createElement('span');
          methodSpan.className = 'item-meta';
          methodSpan.textContent = PAYMENT_METHOD_LABELS[fin.paymentMethod] || fin.paymentMethod;
          finRow.appendChild(methodSpan);
        }

        if (fin.priceCents !== null && fin.priceCents !== undefined) {
          var priceBlur = document.createElement('strong');
          priceBlur.className = 'privacy-blur';
          priceBlur.textContent = formatBrlFromCents(fin.priceCents);
          finRow.appendChild(priceBlur);
        }
        container.appendChild(finRow);

        var evo = summary.lastEvolution;
        var evoLabel = document.createElement('div');
        evoLabel.className = 'presession-evo-label';
        if (evo) {
          evoLabel.textContent = 'Última evolução (' + formatDateBr(evo.sessionDate) + ')';
          if (evo.title) {
            evoLabel.appendChild(document.createTextNode(' • '));
            var evoTitleBlur = document.createElement('span');
            evoTitleBlur.className = 'privacy-blur';
            evoTitleBlur.textContent = evo.title;
            evoLabel.appendChild(evoTitleBlur);
          }
          container.appendChild(evoLabel);

          var excerptEl = document.createElement('div');
          excerptEl.className = 'presession-excerpt privacy-blur';
          excerptEl.textContent = evo.excerpt || 'Sem texto registrado.';
          container.appendChild(excerptEl);
        } else {
          evoLabel.textContent = 'Última evolução: Nenhuma evolução clínica registrada ainda.';
          container.appendChild(evoLabel);
        }

        container.classList.remove('hidden');
      }

      function parseTranscriptFileContent(rawText, fileName) {
        var text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        var lowerName = String(fileName || '').toLowerCase();
        if (lowerName.endsWith('.vtt') || /^WEBVTT\b/i.test(text.trim())) {
          var lines = text.split('\n');
          var cleaned = [];
          var skippingHeader = true;
          for (var i = 0; i < lines.length; i += 1) {
            var ln = lines[i].trim();
            if (skippingHeader) {
              if (ln === '' && i > 0) {
                skippingHeader = false;
              } else if (i === 0 && /^WEBVTT/i.test(ln)) {
                continue;
              }
              continue;
            }
            if (/^NOTE\b/i.test(ln)) continue;
            if (/^\d{2}:\d{2}(?::\d{2})?\.\d{3}\s*-->/.test(ln)) continue;
            if (!ln) continue;
            cleaned.push(ln);
          }
          return cleaned.join('\n').trim();
        }
        return text.trim();
      }

      function updateTranscriptBadge(hasText) {
        if (!el.adTranscriptBadge) return;
        el.adTranscriptBadge.textContent = hasText ? 'Salva' : 'Vazia';
        el.adTranscriptBadge.className = hasText ? 'badge' : 'badge badge-warn';
      }

      function showTranscriptMsg(msg, kind) {
        if (!el.adTranscriptMsg) return;
        if (!msg) {
          el.adTranscriptMsg.textContent = '';
          el.adTranscriptMsg.className = 'alert';
          return;
        }
        el.adTranscriptMsg.textContent = msg;
        el.adTranscriptMsg.className = 'alert visible ' + (kind === 'ok' ? 'alert-ok' : 'alert-error');
      }

      function openApptDetailModal(appt, onRefreshOverride) {
        state.currentDetailAppt = appt;
        showBoxError(el.adError, '');
        renderAppointmentDetailSummary(el.adSummary, appt);
        el.adBody.textContent = '';
        el.adBody.appendChild(buildAppointmentDetailSections(appt, async function (actionRes, actionKind) {
          closeOverlay(el.apptDetailModal);
          if (typeof onRefreshOverride === 'function') {
            await onRefreshOverride(actionRes, actionKind);
            return;
          }
          if (state.activeTab === 'overview') {
            await loadOverview();
          } else if (state.activeTab === 'requests') {
            await loadBookingRequests();
          } else if (state.activeTab === 'patient-form' && state.currentPatientId) {
            await openPatientProfile(state.currentPatientId, state.pfPane || 'sessions');
          } else {
            await loadAgenda();
          }
        }));
        if (el.adPresession) {
          el.adPresession.textContent = '';
          var preSk = document.createElement('div');
          preSk.className = 'skeleton-cell-bar skeleton-shimmer w-md';
          preSk.style.height = '14px';
          preSk.setAttribute('aria-hidden', 'true');
          el.adPresession.appendChild(preSk);
          el.adPresession.classList.remove('hidden');
        }
        if (el.adTranscriptToggle && el.adTranscriptPanel) {
          el.adTranscriptToggle.setAttribute('aria-expanded', 'false');
          el.adTranscriptPanel.classList.remove('is-open');
        }
        showTranscriptMsg('');
        if (el.adTranscriptInput) {
          el.adTranscriptInput.value = '';
          el.adTranscriptInput.disabled = true;
          el.adTranscriptInput.placeholder = 'Transcrição da sessão (se houver)...';
        }
        updateTranscriptBadge(Boolean(appt.hasTranscript));
        openOverlay(el.apptDetailModal);

        var reqId = ++state.apptDetailReqSeq;
        apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id))
          .then(function (data) {
            if (reqId !== state.apptDetailReqSeq || !isOverlayOpen(el.apptDetailModal)) return;
            if (data && data.appointment) {
              var prevEvo = appt.hasEvolution;
              var prevRec = appt.recurrenceGroupId;
              appt.hasEvolution = data.appointment.hasEvolution;
              appt.recurrenceGroupId = data.appointment.recurrenceGroupId;
              state.currentDetailAppt = data.appointment;
              if (prevEvo !== data.appointment.hasEvolution || prevRec !== data.appointment.recurrenceGroupId) {
                renderAppointmentDetailSummary(el.adSummary, data.appointment);
                el.adBody.textContent = '';
                el.adBody.appendChild(buildAppointmentDetailSections(data.appointment, async function (actionRes, actionKind) {
                  closeOverlay(el.apptDetailModal);
                  if (typeof onRefreshOverride === 'function') {
                    await onRefreshOverride(actionRes, actionKind);
                    return;
                  }
                  if (state.activeTab === 'overview') {
                    await loadOverview();
                  } else if (state.activeTab === 'requests') {
                    await loadBookingRequests();
                  } else if (state.activeTab === 'patient-form' && state.currentPatientId) {
                    await openPatientProfile(state.currentPatientId, state.pfPane || 'sessions');
                  } else {
                    await loadAgenda();
                  }
                }));
              }
            }
            renderPreSessionSummary(el.adPresession, data && data.preSessionSummary);
            if (el.adTranscriptInput) {
              var loadedTranscript = (data && data.sessionTranscript) || '';
              el.adTranscriptInput.value = loadedTranscript;
              el.adTranscriptInput.disabled = false;
              el.adTranscriptInput.placeholder = 'Cole aqui a transcrição ou notas brutas desta sessão...';
              updateTranscriptBadge(Boolean(loadedTranscript.trim()));
            }
          })
          .catch(function () {
            if (reqId !== state.apptDetailReqSeq) return;
            if (el.adPresession) {
              el.adPresession.textContent = '';
              el.adPresession.classList.add('hidden');
            }
            if (el.adTranscriptInput) {
              el.adTranscriptInput.disabled = false;
              el.adTranscriptInput.placeholder = 'Cole aqui a transcrição ou notas brutas desta sessão...';
            }
          });
      }

      function isDesktopMousePointer(ev) {
        return Boolean(ev && ev.button === 0 && ev.pointerType === 'mouse' && window.innerWidth > 640);
      }

      function snapMinutes(mins, step) {
        var s = step || 15;
        return Math.round(mins / s) * s;
      }

      function snapMinutes15(mins) {
        return snapMinutes(mins, 15);
      }

      function getSnapStep(ev, baseStep) {
        return (ev && ev.altKey) ? 5 : (baseStep || 15);
      }

      function getClickedSlotTime(slotEl, hourVal, maxEndHour, ev, baseStep) {
        var rect = slotEl.getBoundingClientRect();
        var relY = rect.height > 0 ? Math.max(0, Math.min(rect.height, ev.clientY - rect.top)) : 0;
        var rawMin = hourVal * 60 + (relY / (rect.height || 60)) * 60;
        var step = getSnapStep(ev, baseStep);
        var snappedMin = Math.floor(rawMin / step) * step;
        snappedMin = Math.max(hourVal * 60, Math.min(maxEndHour * 60 - Math.min(15, step), snappedMin));
        return minsToTime(snappedMin);
      }

      function closeAgendaContextMenu() {
        state.agendaContextTarget = null;
        if (el.agendaContextMenu) {
          closeOverlay(el.agendaContextMenu);
        }
      }

      function addContextMenuItem(menuEl, label, handler, extraClass) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'agenda-ctx-item' + (extraClass ? ' ' + extraClass : '');
        btn.setAttribute('role', 'menuitem');
        btn.textContent = label;
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          closeAgendaContextMenu();
          if (typeof handler === 'function') handler();
        });
        menuEl.appendChild(btn);
        return btn;
      }

      function openAgendaContextMenu(ev, target) {
        if (!el.agendaContextMenu || !target || !target.data) return;
        ev.preventDefault();
        ev.stopPropagation();
        closeSlotQuickMenu();
        if (el.agendaFiltersPopover) closeOverlay(el.agendaFiltersPopover);
        if (el.agendaNewMenu) closeOverlay(el.agendaNewMenu);
        closeAgendaDayOptsPopover();

        state.agendaContextTarget = target;
        ensureBodyOverlayMount(el.agendaContextMenu);
        el.agendaContextMenu.textContent = '';

        var kind = target.kind;
        var data = target.data;
        var onRefresh = typeof target.onRefresh === 'function' ? target.onRefresh : loadAgenda;

        var head = document.createElement('div');
        head.className = 'agenda-ctx-head';
        var hTime = document.createElement('div');
        hTime.className = 'agenda-ctx-head-time';
        var hTitle = document.createElement('div');
        hTitle.className = 'agenda-ctx-head-title';

        if (kind === 'session') {
          hTime.textContent = formatDateBr(data.dateIso) + ' · ' + formatTimeRangeDisplay(data.time, data.endTime, ' – ');
          hTitle.classList.add('privacy-blur');
          hTitle.textContent = (data.patient && data.patient.name) || 'Paciente';
          head.appendChild(hTime);
          head.appendChild(hTitle);
          el.agendaContextMenu.appendChild(head);

          addContextMenuItem(el.agendaContextMenu, 'Abrir detalhes', function () {
            openApptDetailModal(data, onRefresh);
          });
          if (data.patient && data.patient.id) {
            addContextMenuItem(el.agendaContextMenu, 'Ficha do paciente', function () {
              openPatientProfile(data.patient.id, 'personal').catch(function (e) { showAlert(e.message, 'error'); });
            });
          }
          if (data.meetingUrl) {
            var meetLink = document.createElement('a');
            meetLink.className = 'agenda-ctx-item';
            meetLink.setAttribute('role', 'menuitem');
            meetLink.href = data.meetingUrl;
            meetLink.target = '_blank';
            meetLink.rel = 'noopener noreferrer';
            meetLink.textContent = 'Abrir Google Meet';
            meetLink.addEventListener('click', function (clickEv) {
              clickEv.stopPropagation();
              closeAgendaContextMenu();
            });
            el.agendaContextMenu.appendChild(meetLink);
          }
          if (data.patient && data.patient.id) {
            addContextMenuItem(el.agendaContextMenu, 'Anotação rápida', function () {
              openPatientProfile(data.patient.id, 'records').catch(function (e) { showAlert(e.message, 'error'); });
            });
          }

          var isActionable = data.status === 'PENDING' || data.status === 'CONFIRMED';
          var canMarkPaid = data.status !== 'CANCELLED' && (data.paymentStatus || 'PENDING') !== 'PAID';
          if (isActionable || canMarkPaid) {
            var sep = document.createElement('div');
            sep.className = 'agenda-ctx-sep';
            sep.setAttribute('role', 'separator');
            el.agendaContextMenu.appendChild(sep);
          }

          if (isActionable) {
            addContextMenuItem(el.agendaContextMenu, 'Marcar como realizada', function () {
              requestStatusChange(data, 'COMPLETED', onRefresh);
            });
            addContextMenuItem(el.agendaContextMenu, 'Marcar falta', function () {
              requestStatusChange(data, 'NO_SHOW', onRefresh);
            });
          }
          if (canMarkPaid) {
            addContextMenuItem(el.agendaContextMenu, 'Marcar como paga', function () {
              openPayModal(data);
            });
          }
          if (isActionable) {
            addContextMenuItem(el.agendaContextMenu, 'Remarcar', function () {
              openRescheduleModal(data, onRefresh);
            });
            addContextMenuItem(el.agendaContextMenu, 'Cancelar consulta', function () {
              requestStatusChange(data, 'CANCELLED', onRefresh);
            }, 'is-danger');
          }
        } else if (kind === 'task') {
          hTime.textContent = formatDateBr(data.dateIso) + ' · ' + (data.allDay ? 'Dia inteiro' : formatTimeRangeDisplay(data.startTime, data.endTime, ' – '));
          hTitle.textContent = data.title || 'Tarefa';
          head.appendChild(hTime);
          head.appendChild(hTitle);
          el.agendaContextMenu.appendChild(head);

          addContextMenuItem(el.agendaContextMenu, data.completed ? 'Reabrir' : 'Concluir', function () {
            toggleAgendaItemComplete(data, function () { return onRefresh({ skipAnim: true }); }).catch(function (e) { showAlert(e.message, 'error'); });
          });
          addContextMenuItem(el.agendaContextMenu, 'Editar', function () {
            openAgendaItemModal(data, null, onRefresh);
          });
          var tSep = document.createElement('div');
          tSep.className = 'agenda-ctx-sep';
          tSep.setAttribute('role', 'separator');
          el.agendaContextMenu.appendChild(tSep);
          addContextMenuItem(el.agendaContextMenu, 'Excluir', function () {
            openConfirmModal({
              title: 'Excluir compromisso?',
              patientName: data.title || 'Compromisso',
              dateTimeLabel: hTime.textContent,
              description: 'Este compromisso será removido permanentemente da sua agenda.',
              confirmText: 'Excluir compromisso',
              confirmBtnClass: 'btn-danger-solid',
              showReason: false,
              onConfirm: async function () {
                await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(data.id), { method: 'DELETE' });
                showAlert('Compromisso excluído.', 'ok');
                await onRefresh({ skipAnim: true });
              }
            });
          }, 'is-danger');
        } else if (kind === 'block') {
          var ovDate = String(data.date || '').slice(0, 10);
          hTime.textContent = formatDateBr(ovDate) + ' · ' + (data.startTime && data.endTime ? formatTimeRangeDisplay(data.startTime, data.endTime, ' – ') : 'Dia inteiro');
          hTitle.textContent = formatBlockLabel(data);
          head.appendChild(hTime);
          head.appendChild(hTitle);
          el.agendaContextMenu.appendChild(head);

          addContextMenuItem(el.agendaContextMenu, 'Editar', function () {
            openBlockEditModal(data);
          });
          var bSep = document.createElement('div');
          bSep.className = 'agenda-ctx-sep';
          bSep.setAttribute('role', 'separator');
          el.agendaContextMenu.appendChild(bSep);
          addContextMenuItem(el.agendaContextMenu, 'Excluir', function () {
            openConfirmModal({
              title: 'Remover bloqueio?',
              patientName: formatBlockLabel(data),
              dateTimeLabel: hTime.textContent,
              description: 'O horário voltará a seguir a regra normal de disponibilidade.',
              confirmText: 'Remover bloqueio',
              confirmBtnClass: 'btn-danger-solid',
              showReason: false,
              onConfirm: async function () {
                await apiFetch('/api/panel/availability/overrides/' + encodeURIComponent(data.id), { method: 'DELETE' });
                showAlert('Bloqueio removido.', 'ok');
                await onRefresh({ skipAnim: true });
              }
            });
          }, 'is-danger');
        }

        openOverlay(el.agendaContextMenu);
        var menuW = Math.min(280, el.agendaContextMenu.offsetWidth || 236);
        var menuH = el.agendaContextMenu.offsetHeight || 260;
        var margin = 12;
        var left = Math.round(Math.max(margin, Math.min(window.innerWidth - menuW - margin, ev.clientX)));
        var top = Math.round(Math.max(margin, Math.min(window.innerHeight - menuH - margin, ev.clientY)));
        var originX = ev.clientX + menuW + margin > window.innerWidth ? 'right' : 'left';
        var originY = ev.clientY + menuH + margin > window.innerHeight ? 'bottom' : 'top';
        el.agendaContextMenu.style.left = left + 'px';
        el.agendaContextMenu.style.top = top + 'px';
        el.agendaContextMenu.style.transformOrigin = originY + ' ' + originX;
      }

      async function closeAgendaMoveConfirmModal(cancelRevert) {
        var pending = state.pendingAgendaMove;
        state.pendingAgendaMove = null;
        state.agendaDragInProgress = false;
        if (el.amcConfirmBtn) {
          setActionButtonBusy(el.amcConfirmBtn, false);
          el.amcConfirmBtn.classList.remove('hidden');
          el.amcConfirmBtn.textContent = 'Confirmar troca';
        }
        if (el.amcCancelBtn) {
          el.amcCancelBtn.disabled = false;
          el.amcCancelBtn.textContent = 'Cancelar';
        }
        if (el.amcError) showBoxError(el.amcError, '');
        if (el.agendaMoveConfirmModal) closeOverlay(el.agendaMoveConfirmModal);
        if (cancelRevert && pending && !pending.reverted && pending.cacheSnapshot) {
          restoreAgendaWindowCaches(pending.cacheSnapshot);
          if (typeof pending.savedScrollTop === 'number') {
            state.pendingAgendaScrollTop = pending.savedScrollTop;
          }
          if (typeof pending.onRefresh === 'function') {
            await pending.onRefresh({ skipAnim: true }).catch(function () {});
          }
        }
      }

      function openAgendaMoveConfirmModal(movePayload) {
        if (!el.agendaMoveConfirmModal || !movePayload) return;
        state.agendaDragInProgress = true;
        state.pendingAgendaMove = movePayload;
        if (el.amcError) showBoxError(el.amcError, '');
        if (el.amcConfirmBtn) {
          setActionButtonBusy(el.amcConfirmBtn, false);
          el.amcConfirmBtn.classList.remove('hidden');
          el.amcConfirmBtn.textContent = 'Confirmar troca';
        }
        if (el.amcCancelBtn) {
          el.amcCancelBtn.disabled = false;
          el.amcCancelBtn.textContent = 'Cancelar';
        }
        if (el.amcModalTitle) {
          el.amcModalTitle.textContent = movePayload.isResize ? 'Confirmar ajuste de duração' : 'Confirmar remarcação';
        }
        if (el.amcItemTitle) {
          el.amcItemTitle.textContent = movePayload.title || 'Agendamento';
          el.amcItemTitle.classList.toggle('privacy-blur', movePayload.kind === 'session');
        }
        if (el.amcFromLabel) {
          el.amcFromLabel.textContent = formatDateBr(movePayload.origDateIso) + ' · ' + formatTimeRangeDisplay(movePayload.origStartStr, movePayload.origEndStr, ' – ');
        }
        if (el.amcToLabel) {
          el.amcToLabel.textContent = formatDateBr(movePayload.targetDateIso) + ' · ' + formatTimeRangeDisplay(movePayload.newStartStr, movePayload.newEndStr, ' – ');
        }
        if (el.amcGcalNote) {
          el.amcGcalNote.classList.toggle('hidden', !(movePayload.kind === 'session' && movePayload.hasGoogleEvent));
        }
        openOverlay(el.agendaMoveConfirmModal);
      }

      function attachTimelineEventInteractions(box, evLayout, config) {
        if (!box || !config || !config.colEl) return;
        var kind = evLayout.kind;
        var data = evLayout.data;
        var canInteract = kind === 'task'
          ? !data.allDay
          : (data.status === 'PENDING' || data.status === 'CONFIRMED');
        if (!canInteract) return;

        box.classList.add('is-draggable');
        var minBound = config.startHour * 60;
        var maxBound = config.endHour * 60;
        var pxPerHour = config.pxPerHour;
        var baseSnapStep = config.snapStep || 15;
        var origStartMin = evLayout.startMin;
        var origEndMin = Math.max(origStartMin + 15, evLayout.endMin);
        var durationMin = Math.max(15, origEndMin - origStartMin);

        async function commitMoveOrResize(targetDateIso, newStartMin, newEndMin, isResizeAction) {
          var sStr = minsToTime(newStartMin);
          var eStr = minsToTime(newEndMin);
          if (kind !== 'task' && data.recurrenceGroupId) {
            state.agendaDragInProgress = false;
            openRescheduleModal(data, config.onRefresh, {
              date: targetDateIso,
              time: sStr,
              endTime: eStr
            });
            return;
          }

          var timelineWrap = config.containerEl && config.containerEl.closest
            ? config.containerEl.closest('.timeline-wrap')
            : null;
          var savedScrollTop = timelineWrap ? timelineWrap.scrollTop : null;
          if (typeof savedScrollTop === 'number') {
            state.pendingAgendaScrollTop = savedScrollTop;
          }

          var cacheSnapshot = snapshotAgendaWindowCaches();
          applyOptimisticAgendaMove(kind, data.id, {
            dateIso: targetDateIso,
            time: sStr,
            endTime: eStr,
            durationMinutes: newEndMin - newStartMin
          });
          if (typeof config.onRefresh === 'function') {
            await config.onRefresh({ skipAnim: true });
          }

          openAgendaMoveConfirmModal({
            kind: kind,
            data: data,
            title: kind === 'task' ? (data.title || 'Compromisso') : ((data.patient && data.patient.name) || 'Paciente'),
            hasGoogleEvent: Boolean(data.googleEventId),
            isResize: Boolean(isResizeAction),
            origDateIso: config.dateIso,
            origStartStr: minsToTime(origStartMin),
            origEndStr: minsToTime(origEndMin),
            targetDateIso: targetDateIso,
            newStartStr: sStr,
            newEndStr: eStr,
            durationMinutes: newEndMin - newStartMin,
            savedScrollTop: savedScrollTop,
            cacheSnapshot: cacheSnapshot,
            reverted: false,
            onRefresh: config.onRefresh
          });
        }

        // Bottom-edge resize handle (active scale default / 5-min Alt snap, min 15 min)
        var handle = document.createElement('div');
        handle.className = 'timeline-resize-handle';
        handle.title = 'Arraste para ajustar a duração (Alt para 5 min)';
        handle.setAttribute('aria-hidden', 'true');
        handle.addEventListener('click', function (ev) {
          ev.stopPropagation();
        });
        handle.addEventListener('pointerdown', function (ev) {
          if (!isDesktopMousePointer(ev)) return;
          ev.stopPropagation();
          ev.preventDefault();

          var timelineWrap = config.containerEl && config.containerEl.closest
            ? config.containerEl.closest('.timeline-wrap')
            : null;
          var startScrollTop = timelineWrap ? timelineWrap.scrollTop : 0;
          var startY = ev.clientY;
          var lastClientY = startY;
          var origHeight = parseFloat(box.style.height) || ((origEndMin - origStartMin) / 60) * pxPerHour;
          var active = false;
          var finished = false;
          var currentEndMin = origEndMin;
          var badge = null;

          function updateResize(clientY, altKey) {
            var scrollDelta = (timelineWrap ? timelineWrap.scrollTop : 0) - startScrollTop;
            var step = altKey ? 5 : baseSnapStep;
            var rawEndMin = origEndMin + ((clientY - startY + scrollDelta) / pxPerHour) * 60;
            var maxEndAllowed = Math.min(maxBound, origStartMin + 240);
            currentEndMin = Math.max(origStartMin + 15, Math.min(maxEndAllowed, snapMinutes(rawEndMin, step)));
            var newHeight = Math.max(16, ((currentEndMin - origStartMin) / 60) * pxPerHour - 2);
            box.style.height = newHeight.toFixed(1) + 'px';
            if (badge) {
              badge.textContent = formatTimeRangeDisplay(minsToTime(origStartMin), minsToTime(currentEndMin), ' – ');
            }
          }

          function onMove(moveEv) {
            if (finished) return;
            lastClientY = moveEv.clientY;
            var dy = moveEv.clientY - startY;
            if (!active && Math.abs(dy) < 5) return;
            if (!active) {
              active = true;
              state.agendaDragInProgress = true;
              box.classList.add('is-resizing');
              badge = document.createElement('span');
              badge.className = 'timeline-resize-badge';
              box.appendChild(badge);
            }
            updateResize(moveEv.clientY, moveEv.altKey);
          }

          function onKeyToggle(keyEv) {
            if (finished) return;
            if (keyEv.type === 'keydown' && keyEv.key === 'Escape') {
              onCancel();
              return;
            }
            if (!active || keyEv.key !== 'Alt') return;
            updateResize(lastClientY, keyEv.altKey);
          }

          function cleanup() {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('keydown', onKeyToggle);
            window.removeEventListener('keyup', onKeyToggle);
            box.classList.remove('is-resizing');
            if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
          }

          function onCancel() {
            if (finished) return;
            finished = true;
            state.agendaDragInProgress = false;
            cleanup();
            box.style.height = origHeight.toFixed(1) + 'px';
          }

          function onUp() {
            if (finished) return;
            finished = true;
            cleanup();
            if (!active) return;
            state.suppressNextTimelineClickUntil = Date.now() + 260;
            if (currentEndMin === origEndMin) {
              state.agendaDragInProgress = false;
              box.style.height = origHeight.toFixed(1) + 'px';
              return;
            }
            commitMoveOrResize(config.dateIso, origStartMin, currentEndMin, true);
          }

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('keydown', onKeyToggle);
          window.addEventListener('keyup', onKeyToggle);
        });
        box.appendChild(handle);

        // Drag card horizontally across days / mini-calendar or vertically across time slots
        box.addEventListener('pointerdown', function (ev) {
          if (!isDesktopMousePointer(ev)) return;
          if (ev.target && ev.target.closest && ev.target.closest('.timeline-resize-handle, .task-quick-check, a.timeline-ev-action-pill')) {
            return;
          }
          var timelineWrap = config.containerEl && config.containerEl.closest
            ? config.containerEl.closest('.timeline-wrap')
            : null;
          var startScrollTop = timelineWrap ? timelineWrap.scrollTop : 0;
          var startX = ev.clientX;
          var startY = ev.clientY;
          var lastClientX = startX;
          var lastClientY = startY;
          var active = false;
          var finished = false;
          var targetDateIso = config.dateIso;
          var targetCol = config.colEl;
          var hoveringMiniDay = null;
          var newStartMin = origStartMin;
          var ghost = null;
          var floatingGhost = null;
          var allCols = (config.allowHorizontal && config.containerEl)
            ? Array.from(config.containerEl.querySelectorAll('.timeline-col[data-date]'))
            : [config.colEl];
          var miniDays = (el.agendaMiniGrid && config.allowMiniCalDrop !== false)
            ? Array.from(el.agendaMiniGrid.querySelectorAll('.agenda-mini-day[data-date]'))
            : [];
          var labelTitle = kind === 'task' ? data.title : ((data.patient && data.patient.name) || 'Paciente');

          function clearDropTargets() {
            allCols.forEach(function (c) { c.classList.remove('is-drop-target'); });
            miniDays.forEach(function (b) { b.classList.remove('is-drop-target'); });
          }

          function findMiniDayAtPoint(x, y) {
            for (var mi = 0; mi < miniDays.length; mi += 1) {
              var mr = miniDays[mi].getBoundingClientRect();
              if (mr.width > 0 && mr.height > 0 && x >= mr.left && x <= mr.right && y >= mr.top && y <= mr.bottom) {
                return miniDays[mi];
              }
            }
            return null;
          }

          function findHorizontalColAtX(x) {
            if (!allCols.length) return targetCol;
            var bestCol = null;
            var bestDist = Infinity;
            for (var ci = 0; ci < allCols.length; ci += 1) {
              var r = allCols[ci].getBoundingClientRect();
              if (x >= r.left && x <= r.right) return allCols[ci];
              var dist = x < r.left ? (r.left - x) : (x - r.right);
              if (dist < bestDist) {
                bestDist = dist;
                bestCol = allCols[ci];
              }
            }
            return bestDist <= 18 && bestCol ? bestCol : targetCol;
          }

          function updateGhost(clientX, clientY, altKey) {
            var matchedMini = findMiniDayAtPoint(clientX, clientY);
            clearDropTargets();

            if (matchedMini) {
              hoveringMiniDay = matchedMini;
              targetDateIso = matchedMini.getAttribute('data-date') || config.dateIso;
              newStartMin = origStartMin;
              matchedMini.classList.add('is-drop-target');
              if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);

              if (!floatingGhost) {
                floatingGhost = document.createElement('div');
                floatingGhost.className = 'timeline-drag-floating-ghost';
                document.body.appendChild(floatingGhost);
              }
              floatingGhost.style.left = Math.min(window.innerWidth - 230, clientX + 14) + 'px';
              floatingGhost.style.top = Math.min(window.innerHeight - 64, clientY + 14) + 'px';
              floatingGhost.textContent = '';
              var fgHead = document.createElement('div');
              fgHead.textContent = formatDateBr(targetDateIso) + ' · ' + formatTimeRangeDisplay(minsToTime(newStartMin), minsToTime(newStartMin + durationMin), ' – ');
              var fgName = document.createElement('div');
              fgName.className = 'privacy-blur';
              fgName.style.fontWeight = '600';
              fgName.style.whiteSpace = 'nowrap';
              fgName.style.overflow = 'hidden';
              fgName.style.textOverflow = 'ellipsis';
              fgName.textContent = labelTitle;
              floatingGhost.appendChild(fgHead);
              floatingGhost.appendChild(fgName);
              return;
            }

            hoveringMiniDay = null;
            if (floatingGhost && floatingGhost.parentNode) {
              floatingGhost.parentNode.removeChild(floatingGhost);
              floatingGhost = null;
            }

            var scrollDelta = (timelineWrap ? timelineWrap.scrollTop : 0) - startScrollTop;
            var step = altKey ? 5 : baseSnapStep;
            var rawStartMin = origStartMin + ((clientY - startY + scrollDelta) / pxPerHour) * 60;
            newStartMin = Math.max(minBound, Math.min(maxBound - durationMin, snapMinutes(rawStartMin, step)));
            var newEndMin = newStartMin + durationMin;

            if (config.allowHorizontal) {
              var matchedCol = findHorizontalColAtX(clientX);
              if (matchedCol) {
                targetCol = matchedCol;
                targetDateIso = matchedCol.getAttribute('data-date') || matchedCol.getAttribute('data-date-iso') || config.dateIso;
              }
            }

            if (targetCol) {
              targetCol.classList.add('is-drop-target');
              if (ghost && ghost.parentNode !== targetCol) {
                targetCol.appendChild(ghost);
              }
            }
            if (ghost) {
              var topPx = ((newStartMin - minBound) / 60) * pxPerHour;
              var hPx = Math.max(24, (durationMin / 60) * pxPerHour - 2);
              ghost.style.top = topPx.toFixed(1) + 'px';
              ghost.style.height = hPx.toFixed(1) + 'px';
              ghost.textContent = '';
              var gTime = document.createElement('div');
              gTime.textContent = (targetDateIso !== config.dateIso ? formatDayMonth(targetDateIso) + ' · ' : '') +
                formatTimeRangeDisplay(minsToTime(newStartMin), minsToTime(newEndMin), ' – ');
              var gName = document.createElement('div');
              gName.className = 'privacy-blur';
              gName.style.fontWeight = '600';
              gName.style.whiteSpace = 'nowrap';
              gName.style.overflow = 'hidden';
              gName.style.textOverflow = 'ellipsis';
              gName.textContent = labelTitle;
              ghost.appendChild(gTime);
              ghost.appendChild(gName);
            }
          }

          function onMove(moveEv) {
            if (finished) return;
            lastClientX = moveEv.clientX;
            lastClientY = moveEv.clientY;
            var dx = moveEv.clientX - startX;
            var dy = moveEv.clientY - startY;
            if (!active && Math.hypot(dx, dy) < 5) return;
            if (!active) {
              active = true;
              state.agendaDragInProgress = true;
              box.classList.add('is-dragging-source');
              ghost = document.createElement('div');
              ghost.className = 'timeline-drag-ghost';
            }
            updateGhost(moveEv.clientX, moveEv.clientY, moveEv.altKey);
          }

          function onKeyToggle(keyEv) {
            if (finished) return;
            if (keyEv.type === 'keydown' && keyEv.key === 'Escape') {
              onCancel();
              return;
            }
            if (!active || keyEv.key !== 'Alt') return;
            updateGhost(lastClientX, lastClientY, keyEv.altKey);
          }

          function cleanup() {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('keydown', onKeyToggle);
            window.removeEventListener('keyup', onKeyToggle);
            box.classList.remove('is-dragging-source');
            clearDropTargets();
            if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
            if (floatingGhost && floatingGhost.parentNode) floatingGhost.parentNode.removeChild(floatingGhost);
          }

          function onCancel() {
            if (finished) return;
            finished = true;
            state.agendaDragInProgress = false;
            cleanup();
          }

          function onUp() {
            if (finished) return;
            finished = true;
            var finalHoverMini = hoveringMiniDay;
            cleanup();
            if (!active) return;
            state.suppressNextTimelineClickUntil = Date.now() + 260;
            var finalStartMin = finalHoverMini ? origStartMin : newStartMin;
            if (targetDateIso === config.dateIso && finalStartMin === origStartMin) {
              state.agendaDragInProgress = false;
              return;
            }
            commitMoveOrResize(targetDateIso, finalStartMin, finalStartMin + durationMin, false);
          }

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('keydown', onKeyToggle);
          window.addEventListener('keyup', onKeyToggle);
        });
      }

      function attachTimelineColumnDragCreate(colEl, dateIso, startHour, endHour, pxPerHour, defaultStep) {
        if (!colEl) return;
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        var colDefaultStep = defaultStep || 15;

        colEl.addEventListener('pointerdown', function (ev) {
          if (!isDesktopMousePointer(ev)) return;
          if (!ev.target || !ev.target.classList || !ev.target.classList.contains('timeline-hour-slot')) {
            return;
          }
          ev.preventDefault();
          closeSlotQuickMenu();
          var startRect = colEl.getBoundingClientRect();
          var startY = ev.clientY;
          var lastClientY = startY;
          var rawAnchor = minBound + ((startY - startRect.top) / pxPerHour) * 60;
          var anchorMin = Math.max(minBound, Math.min(maxBound - 15, snapMinutes(rawAnchor, getSnapStep(ev, colDefaultStep))));
          var active = false;
          var finished = false;
          var selStart = anchorMin;
          var selEnd = Math.min(maxBound, anchorMin + 60);
          var preview = null;

          function updateSelection(clientY, altKey) {
            var curRect = colEl.getBoundingClientRect();
            var step = altKey ? 5 : colDefaultStep;
            var effectiveAnchor = Math.max(minBound, Math.min(maxBound - 15, snapMinutes(rawAnchor, step)));
            var curRaw = minBound + ((clientY - curRect.top) / pxPerHour) * 60;
            var curSnap = Math.max(minBound, Math.min(maxBound, snapMinutes(curRaw, step)));
            if (curSnap >= effectiveAnchor) {
              selStart = effectiveAnchor;
              selEnd = Math.max(selStart + 15, Math.min(maxBound, curSnap));
            } else {
              selStart = Math.max(minBound, curSnap);
              selEnd = Math.max(selStart + 15, Math.min(maxBound, effectiveAnchor + 15));
            }
            if (preview) {
              var topPx = ((selStart - minBound) / 60) * pxPerHour;
              var hPx = Math.max(18, ((selEnd - selStart) / 60) * pxPerHour - 2);
              preview.style.top = topPx.toFixed(1) + 'px';
              preview.style.height = hPx.toFixed(1) + 'px';
              preview.textContent = formatTimeRangeDisplay(minsToTime(selStart), minsToTime(selEnd), ' – ');
            }
          }

          function onMove(moveEv) {
            if (finished) return;
            lastClientY = moveEv.clientY;
            if (!active && Math.abs(moveEv.clientY - startY) < 6) return;
            if (!active) {
              active = true;
              preview = document.createElement('div');
              preview.className = 'timeline-create-preview';
              colEl.appendChild(preview);
            }
            updateSelection(moveEv.clientY, moveEv.altKey);
          }

          function removeWindowListeners() {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('mouseup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('keydown', onKeyToggle);
            window.removeEventListener('keyup', onKeyToggle);
          }

          function onKeyToggle(keyEv) {
            if (finished) return;
            if (keyEv.type === 'keydown' && keyEv.key === 'Escape') {
              onCancel();
              return;
            }
            if (!active || keyEv.key !== 'Alt') return;
            updateSelection(lastClientY, keyEv.altKey);
          }

          function onCancel() {
            if (finished) return;
            finished = true;
            removeWindowListeners();
            if (preview && preview.parentNode) preview.parentNode.removeChild(preview);
          }

          function onUp(upEv) {
            if (finished) return;
            finished = true;
            removeWindowListeners();
            if (!active) {
              if (preview && preview.parentNode) preview.parentNode.removeChild(preview);
              return;
            }
            if (preview) state.activeDragSelectionEl = preview;
            state.suppressNextTimelineClickUntil = Date.now() + 300;
            openSlotQuickMenu(colEl, dateIso, minsToTime(selStart), minsToTime(selEnd), {
              clientX: upEv.clientX,
              clientY: upEv.clientY
            });
          }

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('mouseup', onUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('keydown', onKeyToggle);
          window.addEventListener('keyup', onKeyToggle);
        });
      }

      function buildTimelineEventNode(evLayout, startHour, endHour, pxPerHour, onRefresh, interactionOpts) {
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        var durationMin = Math.max(15, evLayout.endMin - evLayout.startMin);
        var clampedStart = Math.max(minBound, Math.min(maxBound - 15, evLayout.startMin));
        var clampedEnd = Math.min(maxBound, Math.max(clampedStart + 15, evLayout.endMin));
        var topPx = ((clampedStart - minBound) / 60) * pxPerHour;
        var heightPx = Math.max(22, ((clampedEnd - clampedStart) / 60) * pxPerHour - 2);
        var density = (durationMin <= 35 || heightPx < 36)
          ? 'short'
          : ((durationMin <= 55 || heightPx < 54) ? 'medium' : 'long');
        var widthPct = 100 / Math.max(1, evLayout.colCount);
        var leftPct = evLayout.colIndex * widthPct;

        var box = document.createElement('div');
        box.setAttribute('role', 'button');
        box.setAttribute('tabindex', '0');
        box.addEventListener('keydown', function (ev) {
          if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === box) {
            ev.preventDefault();
            box.click();
          }
        });
        box.style.top = topPx.toFixed(1) + 'px';
        box.style.height = heightPx.toFixed(1) + 'px';
        box.style.left = 'calc(' + leftPct.toFixed(2) + '% + 2px)';
        box.style.width = 'calc(' + widthPct.toFixed(2) + '% - 4px)';

        if (evLayout.kind === 'session') {
          var appt = evLayout.data;
          var modalityLabel = appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online';
          var statusLabel = STATUS_LABELS[appt.status] || appt.status;
          var timeRangeTxt = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
          var patientNameTxt = (appt.patient && appt.patient.name) ? appt.patient.name : 'Paciente';
          var payStatusCode = appt.paymentStatus || 'PENDING';
          var payLabel = PAYMENT_STATUS_LABELS[payStatusCode] || 'Pendente';
          var isRichCard = Boolean(interactionOpts && interactionOpts.richMode && heightPx >= 44);

          box.className = 'timeline-event timeline-event-' + density + (isRichCard ? ' timeline-event-rich' : '') + ' status-' + appt.status;
          tagApptLayerElement(box, appt);
          setPrivacySafeTitle(
            box,
            timeRangeTxt + ' · ' + patientNameTxt + ' · ' + modalityLabel + ' · ' + statusLabel + (appt.status !== 'CANCELLED' ? ' · ' + payLabel : ''),
            timeRangeTxt + ' · ' + modalityLabel + ' · ' + statusLabel + (appt.status !== 'CANCELLED' ? ' · ' + payLabel : '')
          );

          if (isRichCard) {
            var richTop = document.createElement('div');
            richTop.className = 'timeline-ev-rich-top';
            var rTime = document.createElement('span');
            rTime.textContent = timeRangeTxt;
            richTop.appendChild(rTime);

            var rBadges = document.createElement('div');
            rBadges.className = 'timeline-ev-badges';
            if (appt.status !== 'CANCELLED') {
              var rPay = document.createElement('span');
              rPay.className = 'timeline-ev-badge ' + (payStatusCode === 'PAID' ? 'is-paid' : (payStatusCode === 'PENDING' ? 'is-pending' : ''));
              rPay.textContent = payLabel;
              rBadges.appendChild(rPay);
            }
            var rMod = document.createElement('span');
            rMod.className = 'timeline-ev-badge';
            rMod.textContent = modalityLabel;
            rBadges.appendChild(rMod);
            richTop.appendChild(rBadges);
            box.appendChild(richTop);

            var rTitle = document.createElement('div');
            rTitle.className = 'timeline-ev-title privacy-blur';
            rTitle.textContent = patientNameTxt;
            box.appendChild(rTitle);

            if (heightPx >= 64) {
              var rAct = document.createElement('div');
              rAct.className = 'timeline-ev-actions-row';
              var detailPill = document.createElement('span');
              detailPill.className = 'timeline-ev-action-pill';
              detailPill.textContent = 'Detalhes';
              rAct.appendChild(detailPill);
              if (appt.meetingUrl) {
                var meetPill = document.createElement('a');
                meetPill.className = 'timeline-ev-action-pill';
                meetPill.href = appt.meetingUrl;
                meetPill.target = '_blank';
                meetPill.rel = 'noopener noreferrer';
                meetPill.textContent = 'Google Meet';
                meetPill.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
                meetPill.addEventListener('click', function (ev) { ev.stopPropagation(); });
                rAct.appendChild(meetPill);
              }
              if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
                rAct.appendChild(createEvoPendingBadge({ compact: !(interactionOpts && interactionOpts.showFullEvoLabel) }));
              }
              box.appendChild(rAct);
            } else if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
              rBadges.appendChild(createEvoPendingBadge({ compact: true }));
            }
          } else if (density === 'short') {
            var sRow = document.createElement('div');
            sRow.className = 'timeline-ev-short-row';
            var sInline = document.createElement('div');
            sInline.className = 'timeline-ev-inline';
            var sTimeSpan = document.createElement('span');
            sTimeSpan.className = 'timeline-ev-inline-time';
            sTimeSpan.textContent = formatTimeDisplay(appt.time);
            var sNameSpan = document.createElement('strong');
            sNameSpan.className = 'privacy-blur';
            sNameSpan.textContent = patientNameTxt;
            sInline.appendChild(sTimeSpan);
            sInline.appendChild(sNameSpan);
            sRow.appendChild(sInline);
            if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
              sRow.appendChild(createEvoPendingBadge({ compact: true }));
            }
            if (appt.status !== 'CANCELLED') {
              var spDot = document.createElement('span');
              spDot.className = 'pay-dot pay-dot-' + (appt.paymentStatus || 'PENDING');
              spDot.setAttribute('aria-hidden', 'true');
              sRow.appendChild(spDot);
            }
            box.appendChild(sRow);
          } else if (density === 'medium') {
            var mTop = document.createElement('div');
            mTop.className = 'timeline-ev-primary-row';
            var mTitle = document.createElement('div');
            mTitle.className = 'timeline-ev-title privacy-blur';
            mTitle.textContent = patientNameTxt;
            mTop.appendChild(mTitle);
            if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
              mTop.appendChild(createEvoPendingBadge({ compact: true }));
            }
            if (appt.status !== 'CANCELLED') {
              var mpDot = document.createElement('span');
              mpDot.className = 'pay-dot pay-dot-' + (appt.paymentStatus || 'PENDING');
              mpDot.setAttribute('aria-hidden', 'true');
              mTop.appendChild(mpDot);
            }
            box.appendChild(mTop);

            var mMeta = document.createElement('div');
            mMeta.className = 'timeline-ev-meta';
            mMeta.appendChild(document.createTextNode(timeRangeTxt + ' · ' + modalityLabel));
            box.appendChild(mMeta);
          } else {
            var head = document.createElement('div');
            head.className = 'timeline-ev-head';
            var timeTxt = document.createElement('span');
            timeTxt.textContent = timeRangeTxt;
            head.appendChild(timeTxt);
            var hIcons = document.createElement('span');
            hIcons.style.display = 'inline-flex';
            hIcons.style.alignItems = 'center';
            hIcons.style.gap = '4px';
            if (appt.status === 'COMPLETED' && appt.hasEvolution === false) {
              hIcons.appendChild(createEvoPendingBadge({ compact: true }));
            }
            if (appt.status !== 'CANCELLED') {
              var pDot = document.createElement('span');
              pDot.className = 'pay-dot pay-dot-' + (appt.paymentStatus || 'PENDING');
              pDot.setAttribute('aria-hidden', 'true');
              hIcons.appendChild(pDot);
            }
            head.appendChild(hIcons);
            box.appendChild(head);

            var titleEl = document.createElement('div');
            titleEl.className = 'timeline-ev-title privacy-blur';
            titleEl.textContent = patientNameTxt;
            box.appendChild(titleEl);

            var metaEl = document.createElement('div');
            metaEl.className = 'timeline-ev-meta';
            metaEl.appendChild(document.createTextNode(modalityLabel + ' · ' + statusLabel));
            box.appendChild(metaEl);
          }

          box.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (Date.now() < state.suppressNextTimelineClickUntil) return;
            openApptDetailModal(appt, onRefresh);
          });
        } else {
          var task = evLayout.data;
          var taskTimeTxt = formatTimeRangeDisplay(task.startTime, task.endTime, ' – ');
          var taskCatTxt = (AGENDA_CATEGORY_LABELS[task.category] || 'Pessoal') + (task.blocksAvailability ? ' · Bloqueia' : '');

          box.className = 'timeline-event timeline-event-' + density + ' is-task cat-' + (task.category || 'PERSONAL') + (task.completed ? ' is-completed' : '');
          box.setAttribute('data-agenda-layer', 'task');
          if (task && task.id) box.setAttribute('data-entity-id', String(task.id));
          setPrivacySafeTitle(
            box,
            taskTimeTxt + ' · ' + task.title + ' · ' + taskCatTxt + (task.completed ? ' · Concluída' : ''),
            taskTimeTxt + ' · ' + taskCatTxt + (task.completed ? ' · Concluída' : '')
          );

          if (density === 'short') {
            var tsRow = document.createElement('div');
            tsRow.className = 'timeline-ev-short-row';
            var tsInline = document.createElement('div');
            tsInline.className = 'timeline-ev-inline';
            var tsTime = document.createElement('span');
            tsTime.className = 'timeline-ev-inline-time';
            tsTime.textContent = formatTimeDisplay(task.startTime);
            var tsName = document.createElement('strong');
            tsName.className = 'pill-title task-title' + (task.completed ? ' is-completed' : '');
            tsName.textContent = task.title;
            tsInline.appendChild(tsTime);
            tsInline.appendChild(tsName);
            tsRow.appendChild(tsInline);
            tsRow.appendChild(createTaskQuickCheckButton(task, onRefresh));
            box.appendChild(tsRow);
          } else if (density === 'medium') {
            var tmRow = document.createElement('div');
            tmRow.className = 'timeline-ev-primary-row';
            var tmTitle = document.createElement('div');
            tmTitle.className = 'timeline-ev-title pill-title task-title' + (task.completed ? ' is-completed' : '');
            tmTitle.textContent = task.title;
            tmRow.appendChild(tmTitle);
            tmRow.appendChild(createTaskQuickCheckButton(task, onRefresh));
            box.appendChild(tmRow);

            var tmMeta = document.createElement('div');
            tmMeta.className = 'timeline-ev-meta';
            tmMeta.textContent = taskTimeTxt + ' · ' + taskCatTxt;
            box.appendChild(tmMeta);
          } else {
            var tHead = document.createElement('div');
            tHead.className = 'timeline-ev-head';
            var tTime = document.createElement('span');
            tTime.textContent = taskTimeTxt;
            tHead.appendChild(tTime);
            tHead.appendChild(createTaskQuickCheckButton(task, onRefresh));
            box.appendChild(tHead);

            var tTitle = document.createElement('div');
            tTitle.className = 'timeline-ev-title pill-title task-title' + (task.completed ? ' is-completed' : '');
            tTitle.textContent = task.title;
            box.appendChild(tTitle);

            var tMeta = document.createElement('div');
            tMeta.className = 'timeline-ev-meta';
            tMeta.textContent = taskCatTxt;
            box.appendChild(tMeta);
          }

          box.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (Date.now() < state.suppressNextTimelineClickUntil) return;
            openAgendaItemModal(task, null, onRefresh);
          });
        }

        box.addEventListener('contextmenu', function (ev) {
          openAgendaContextMenu(ev, {
            kind: evLayout.kind,
            data: evLayout.data,
            onRefresh: onRefresh || loadAgenda
          });
        });

        if (interactionOpts && interactionOpts.colEl) {
          attachTimelineEventInteractions(box, evLayout, {
            colEl: interactionOpts.colEl,
            containerEl: interactionOpts.containerEl,
            dateIso: interactionOpts.dateIso,
            startHour: startHour,
            endHour: endHour,
            pxPerHour: pxPerHour,
            snapStep: interactionOpts.snapStep || 15,
            allowHorizontal: Boolean(interactionOpts.allowHorizontal),
            allowMiniCalDrop: interactionOpts.allowMiniCalDrop !== false,
            onRefresh: onRefresh
          });
        }

        return box;
      }

      function expandAgendaItemsByDate(items, rangeStartIso, rangeEndIso) {
        var map = {};
        (items || []).forEach(function (item) {
          var sIso = item.dateIso;
          var eIso = item.endDateIso || item.dateIso;
          if (!sIso) return;
          var cur = sIso < rangeStartIso ? rangeStartIso : sIso;
          var end = eIso > rangeEndIso ? rangeEndIso : eIso;
          var guard = 0;
          while (cur <= end && guard < 90) {
            if (!map[cur]) map[cur] = [];
            map[cur].push(item);
            cur = addDaysIso(cur, 1);
            guard += 1;
          }
        });
        return map;
      }

      function getBlocksForDate(dateIso) {
        var norm = String(dateIso || '').slice(0, 10);
        var all = (state.agendaBlockOverrides || []).filter(function (ov) {
          return ov && ov.type === 'BLOCK' && String(ov.date || '').slice(0, 10) === norm;
        });
        var fullDay = all.filter(function (ov) { return !ov.startTime || !ov.endTime; });
        var partial = all.filter(function (ov) { return Boolean(ov.startTime && ov.endTime); });
        return { all: all, fullDay: fullDay, partial: partial };
      }

      function formatBlockLabel(ov) {
        return ov && ov.reason ? ('Bloqueado — ' + ov.reason) : 'Bloqueado';
      }

      function createLockSvgIcon() {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '12');
        svg.setAttribute('height', '12');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        var rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', '3');
        rect.setAttribute('y', '11');
        rect.setAttribute('width', '18');
        rect.setAttribute('height', '11');
        rect.setAttribute('rx', '2');
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M7 11V7a5 5 0 0 1 10 0v4');
        svg.appendChild(rect);
        svg.appendChild(path);
        return svg;
      }

      function updateBlockEditTimeVisibility() {
        if (!el.beTimeRow || !el.beAllDay) return;
        el.beTimeRow.classList.toggle('hidden', Boolean(el.beAllDay.checked));
      }

      function getIsoWeekdayFromDateIso(dateIso) {
        var parts = String(dateIso || '').split('-');
        if (parts.length !== 3) return 1;
        var dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
        var jsDay = dt.getUTCDay();
        return jsDay === 0 ? 7 : jsDay;
      }

      function getOpenIntervalsForDate(dateIso, rules, overrides) {
        var norm = String(dateIso || '').slice(0, 10);
        var isoWd = getIsoWeekdayFromDateIso(norm);
        var raw = [];
        (rules || []).forEach(function (r) {
          if (!r || r.isActive === false || Number(r.dayOfWeek) !== isoWd) return;
          var s = toMins(r.startTime);
          var e = toMins(r.endTime);
          if (s !== null && e !== null && e > s) raw.push([s, e]);
        });
        (overrides || []).forEach(function (ov) {
          if (!ov || ov.type !== 'OPEN' || String(ov.date || '').slice(0, 10) !== norm) return;
          if (ov.startTime && ov.endTime) {
            var s = toMins(ov.startTime);
            var e = toMins(ov.endTime);
            if (s !== null && e !== null && e > s) raw.push([s, e]);
          }
        });
        if (raw.length === 0) return [];
        raw.sort(function (a, b) { return a[0] - b[0]; });
        var merged = [raw[0]];
        for (var i = 1; i < raw.length; i += 1) {
          var prev = merged[merged.length - 1];
          var cur = raw[i];
          if (cur[0] <= prev[1]) {
            prev[1] = Math.max(prev[1], cur[1]);
          } else {
            merged.push(cur);
          }
        }
        return merged.map(function (pair) { return { startMin: pair[0], endMin: pair[1] }; });
      }

      function getOffHoursIntervalsForDate(dateIso, rules, overrides) {
        var open = getOpenIntervalsForDate(dateIso, rules, overrides);
        if (open.length === 0) return [{ startMin: 0, endMin: 1440 }];
        var off = [];
        var cursor = 0;
        open.forEach(function (seg) {
          if (seg.startMin > cursor) {
            off.push({ startMin: cursor, endMin: seg.startMin });
          }
          cursor = Math.max(cursor, seg.endMin);
        });
        if (cursor < 1440) {
          off.push({ startMin: cursor, endMin: 1440 });
        }
        return off;
      }

      function isOffWorkDay(dateIso, rules, overrides) {
        var activeRules = (rules || []).filter(function (r) { return r && r.isActive !== false; });
        if (activeRules.length === 0) return false;
        return getOpenIntervalsForDate(dateIso, rules, overrides).length === 0;
      }

      function appendTimelineOffHoursBands(colEl, dateIso, rules, overrides, startHour, endHour, pxPerHour) {
        var activeRules = (rules || []).filter(function (r) { return r && r.isActive !== false; });
        if (activeRules.length === 0) return;
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        var offIntervals = getOffHoursIntervalsForDate(dateIso, rules, overrides);
        offIntervals.forEach(function (seg) {
          var cs = Math.max(minBound, seg.startMin);
          var ce = Math.min(maxBound, seg.endMin);
          if (ce <= cs) return;
          var band = document.createElement('div');
          band.className = 'timeline-offhours-band';
          band.setAttribute('aria-hidden', 'true');
          band.style.top = (((cs - minBound) / 60) * pxPerHour).toFixed(1) + 'px';
          band.style.height = (((ce - cs) / 60) * pxPerHour).toFixed(1) + 'px';
          colEl.appendChild(band);
        });
      }

      function computeTimelineHourBounds(dateIsos, appts, tasks, overrides, rules) {
        if (state.agendaShow24h) {
          return { startHour: 0, endHour: 24 };
        }
        var dateLookup = {};
        var visibleWeekdays = {};
        (dateIsos || []).forEach(function (d) {
          var norm = String(d || '').slice(0, 10);
          dateLookup[norm] = true;
          visibleWeekdays[getIsoWeekdayFromDateIso(norm)] = true;
        });

        var activeRules = (rules || []).filter(function (r) { return r && r.isActive !== false; });
        var visibleRules = activeRules.filter(function (r) { return visibleWeekdays[Number(r.dayOfWeek)]; });
        var refRules = visibleRules.length > 0 ? visibleRules : activeRules;

        var earliestMin = null;
        var latestMin = null;
        function includeRange(sMin, eMin) {
          if (sMin !== null && Number.isFinite(sMin)) {
            if (earliestMin === null || sMin < earliestMin) earliestMin = sMin;
          }
          if (eMin !== null && Number.isFinite(eMin)) {
            if (latestMin === null || eMin > latestMin) latestMin = eMin;
          }
        }

        refRules.forEach(function (r) {
          includeRange(toMins(r.startTime), toMins(r.endTime));
        });
        if (earliestMin === null) earliestMin = 8 * 60;
        if (latestMin === null) latestMin = 19 * 60;

        // Add ±1h breathing room around working hours
        earliestMin = Math.max(0, Math.floor(earliestMin / 60) * 60 - 60);
        latestMin = Math.min(24 * 60, Math.ceil(latestMin / 60) * 60 + 60);

        // Auto-expand to cover any visible event/task/partial block outside range
        (appts || []).forEach(function (a) {
          if (!a || !dateLookup[a.dateIso]) return;
          var s = toMins(a.time);
          var e = toMins(a.endTime);
          if (s !== null) includeRange(s, e && e > s ? e : s + 50);
        });
        (tasks || []).forEach(function (t) {
          if (!t || t.allDay) return;
          var s = toMins(t.startTime);
          var e = toMins(t.endTime);
          if (s !== null) includeRange(s, e && e > s ? e : s + 30);
        });
        (overrides || []).forEach(function (ov) {
          if (!ov || !dateLookup[String(ov.date || '').slice(0, 10)]) return;
          if (!ov.startTime || !ov.endTime) return;
          var s = toMins(ov.startTime);
          var e = toMins(ov.endTime);
          if (s !== null && e !== null && e > s) includeRange(s, e);
        });

        var startHour = Math.max(0, Math.floor(earliestMin / 60));
        var endHour = Math.min(24, Math.ceil(latestMin / 60));
        if (endHour - startHour < 8) {
          endHour = Math.min(24, startHour + 8);
          if (endHour - startHour < 8) {
            startHour = Math.max(0, endHour - 8);
          }
        }
        return { startHour: startHour, endHour: endHour };
      }

      function createTimelineHoursToggleButton() {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cal-hours-toggle-btn' + (state.agendaShow24h ? ' is-active' : '');
        btn.textContent = state.agendaShow24h ? 'Foco' : '24h';
        btn.title = state.agendaShow24h
          ? 'Voltar ao horário focado de atendimento'
          : 'Expandir grade completa de 24 horas';
        btn.setAttribute('aria-pressed', state.agendaShow24h ? 'true' : 'false');
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          state.agendaShow24h = !state.agendaShow24h;
          if (el.afShow24h) el.afShow24h.checked = state.agendaShow24h;
          loadAgenda({ skipAnim: true }).catch(function (e) { showAlert(e.message, 'error'); });
        });
        return btn;
      }

      function attachTimelineHoverPreview(colEl, startHour, endHour, pxPerHour, snapStep) {
        if (!colEl) return;
        if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
          return;
        }
        var minBound = startHour * 60;
        var maxBound = endHour * 60;
        var step = snapStep || 15;
        var ghost = document.createElement('div');
        ghost.className = 'timeline-hover-ghost';
        ghost.setAttribute('aria-hidden', 'true');
        colEl.appendChild(ghost);
        var defaultDuration = Math.max(15, Number((state.profile && state.profile.sessionDurationMinutes) || 50));

        function hideGhost() {
          ghost.classList.remove('is-visible');
        }

        colEl.addEventListener('pointermove', function (ev) {
          if (state.agendaDragInProgress || ev.buttons > 0) {
            hideGhost();
            return;
          }
          if (!ev.target || !ev.target.classList || !ev.target.classList.contains('timeline-hour-slot')) {
            hideGhost();
            return;
          }
          var rect = colEl.getBoundingClientRect();
          var rawMin = minBound + ((ev.clientY - rect.top) / pxPerHour) * 60;
          var snapped = Math.max(minBound, Math.min(maxBound - 15, Math.floor(rawMin / step) * step));
          var endMin = Math.min(maxBound, snapped + defaultDuration);
          var topPx = ((snapped - minBound) / 60) * pxPerHour;
          var heightPx = Math.max(20, ((endMin - snapped) / 60) * pxPerHour - 2);
          ghost.style.top = topPx.toFixed(1) + 'px';
          ghost.style.height = heightPx.toFixed(1) + 'px';
          ghost.textContent = formatTimeRangeDisplay(minsToTime(snapped), minsToTime(endMin), ' – ');
          ghost.classList.add('is-visible');
        });
        colEl.addEventListener('pointerleave', hideGhost);
        colEl.addEventListener('pointerdown', hideGhost);
      }

      function populateAllDayCell(adCell, holiday, fullDayBlocks, allDayTasks, allDayGcalEvents) {
        var nodes = [];
        if (holiday) {
          nodes.push(buildHolidaySlimBar(holiday, { extraClass: 'week-holiday-chip allday-holiday-chip' }));
        }
        (fullDayBlocks || []).forEach(function (ov) {
          nodes.push(buildAllDayBlockChip(ov));
        });
        (allDayGcalEvents || []).forEach(function (ge) {
          var gePill = document.createElement('div');
          gePill.className = 'month-pill';
          gePill.setAttribute('data-agenda-layer', 'gcal');
          var geTitle = document.createElement('span');
          geTitle.className = 'pill-title';
          geTitle.textContent = ge.title || ge.summary || 'Google Calendar';
          gePill.appendChild(geTitle);
          nodes.push(gePill);
        });
        (allDayTasks || []).forEach(function (t) {
          var adPill = document.createElement('div');
          adPill.className = 'month-pill is-task cat-' + (t.category || 'PERSONAL') + (t.completed ? ' is-completed' : '');
          adPill.setAttribute('data-agenda-layer', 'task');
          adPill.setAttribute('role', 'button');
          adPill.setAttribute('tabindex', '0');
          adPill.appendChild(createTaskQuickCheckButton(t, loadAgenda));
          var adTitle = document.createElement('span');
          adTitle.className = 'pill-title';
          adTitle.textContent = t.title;
          adPill.appendChild(adTitle);
          adPill.addEventListener('click', function () {
            openAgendaItemModal(t, null, loadAgenda);
          });
          adPill.addEventListener('contextmenu', function (ev) {
            openAgendaContextMenu(ev, { kind: 'task', data: t, onRefresh: loadAgenda });
          });
          nodes.push(adPill);
        });

        var cap = 2;
        var hasOverflow = nodes.length >= 3;
        nodes.forEach(function (node, idx) {
          if (hasOverflow && idx >= cap) {
            node.classList.add('allday-extra-item');
          }
          adCell.appendChild(node);
        });

        if (hasOverflow) {
          var extraCount = nodes.length - cap;
          var moreBtn = document.createElement('button');
          moreBtn.type = 'button';
          moreBtn.className = 'allday-more-btn';
          moreBtn.setAttribute('aria-expanded', 'false');
          moreBtn.textContent = '+' + extraCount + ' mais';
          moreBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            var expanded = adCell.classList.toggle('is-allday-expanded');
            moreBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
            moreBtn.textContent = expanded ? 'Recolher' : ('+' + extraCount + ' mais');
          });
          adCell.appendChild(moreBtn);
        }
        return nodes.length > 0;
      }

      function scrollTimelineToSmartPosition(scrollEl, dateIsos, rules, pxPerHour, scrollKey, preservedScrollTop, startHour) {
        if (!scrollEl || !scrollKey) return;
        if (typeof state.pendingAgendaScrollTop === 'number') {
          var forcedPx = Math.max(0, state.pendingAgendaScrollTop);
          state.pendingAgendaScrollTop = null;
          state.lastTimelineAutoScrollKey = scrollKey;
          scrollEl.scrollTop = forcedPx;
          requestAnimationFrame(function () {
            scrollEl.scrollTop = forcedPx;
          });
          return;
        }
        if (typeof preservedScrollTop === 'number' && preservedScrollTop > 0 && state.lastTimelineAutoScrollKey === scrollKey) {
          scrollEl.scrollTop = preservedScrollTop;
          requestAnimationFrame(function () {
            scrollEl.scrollTop = preservedScrollTop;
          });
          return;
        }
        state.lastTimelineAutoScrollKey = scrollKey;

        var activeRules = (rules || []).filter(function (r) { return r && r.isActive !== false; });
        var visibleWeekdays = {};
        (dateIsos || []).forEach(function (d) { visibleWeekdays[getIsoWeekdayFromDateIso(d)] = true; });
        var visibleRules = activeRules.filter(function (r) { return visibleWeekdays[Number(r.dayOfWeek)]; });
        var refRules = visibleRules.length > 0 ? visibleRules : activeRules;

        var earliestStart = null;
        var latestEnd = null;
        refRules.forEach(function (r) {
          var s = toMins(r.startTime);
          var e = toMins(r.endTime);
          if (s !== null && (earliestStart === null || s < earliestStart)) earliestStart = s;
          if (e !== null && (latestEnd === null || e > latestEnd)) latestEnd = e;
        });
        if (earliestStart === null) earliestStart = 8 * 60;
        if (latestEnd === null) latestEnd = 18 * 60;

        var todayIso = getLocalTodayIso();
        var nowMins = getNowMinutesSaoPaulo();
        var isTodayVisible = (dateIsos || []).indexOf(todayIso) >= 0;
        var anchorMin = (isTodayVisible && nowMins >= earliestStart && nowMins <= latestEnd)
          ? nowMins
          : earliestStart;
        var baseStartMin = Math.max(0, Number(startHour || 0) * 60);
        var targetMin = Math.max(baseStartMin, Math.min(20 * 60, anchorMin - 60));
        var targetPx = Math.round(((targetMin - baseStartMin) / 60) * pxPerHour);

        scrollEl.scrollTop = targetPx;
        requestAnimationFrame(function () {
          scrollEl.scrollTop = targetPx;
          requestAnimationFrame(function () {
            if (scrollEl.scrollTop === 0 && targetPx > 0) {
              scrollEl.scrollTop = targetPx;
            }
          });
        });
      }

      function openBlockEditModal(ov) {
        if (!ov || !el.blockEditModal) return;
        state.editingBlockOverride = ov;
        showBoxError(el.beError, '');
        if (el.beModalTitle) el.beModalTitle.textContent = 'Bloqueio de agenda';
        if (el.beDeleteBtn) el.beDeleteBtn.classList.remove('hidden');
        if (el.beFitBtn) el.beFitBtn.classList.remove('hidden');
        if (el.beSaveBtn) el.beSaveBtn.textContent = 'Salvar alterações';
        var ovDate = String(ov.date || '').slice(0, 10);
        setDateIso(el.beDate, ovDate, false);
        var isAllDay = !ov.startTime || !ov.endTime;
        if (el.beAllDay) el.beAllDay.checked = isAllDay;
        setTimeInputValue(el.beStart, ov.startTime || '12:00');
        setTimeInputValue(el.beEnd, ov.endTime || '13:00');
        if (el.beReason) el.beReason.value = ov.reason || '';
        updateBlockEditTimeVisibility();
        openOverlay(el.blockEditModal);
      }

      function openBlockCreateModal(dateIso, startTime, endTime) {
        if (!el.blockEditModal) return;
        state.editingBlockOverride = null;
        showBoxError(el.beError, '');
        if (el.beModalTitle) el.beModalTitle.textContent = 'Bloquear período';
        if (el.beDeleteBtn) el.beDeleteBtn.classList.add('hidden');
        if (el.beFitBtn) el.beFitBtn.classList.add('hidden');
        if (el.beSaveBtn) el.beSaveBtn.textContent = 'Salvar bloqueio';
        setDateIso(el.beDate, dateIso || getLocalTodayIso(), false);
        var hasRange = Boolean(startTime && endTime);
        if (el.beAllDay) el.beAllDay.checked = !hasRange;
        setTimeInputValue(el.beStart, startTime || '12:00');
        setTimeInputValue(el.beEnd, endTime || '13:00');
        if (el.beReason) el.beReason.value = '';
        updateBlockEditTimeVisibility();
        openOverlay(el.blockEditModal);
      }

      function buildTimelineBlockElement(ov, startHour, endHour, pxPerHour) {
        var sMins = toMins(ov.startTime);
        var eMins = toMins(ov.endTime);
        if (sMins === null || eMins === null || eMins <= sMins) return null;
        var minBoundary = startHour * 60;
        var maxBoundary = endHour * 60;
        var clippedStart = Math.max(minBoundary, sMins);
        var clippedEnd = Math.min(maxBoundary, eMins);
        if (clippedEnd <= clippedStart) return null;
        var topPx = ((clippedStart - minBoundary) / 60) * pxPerHour;
        var heightPx = Math.max(22, ((clippedEnd - clippedStart) / 60) * pxPerHour);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'timeline-block-event';
        btn.setAttribute('data-agenda-layer', 'block');
        btn.style.top = topPx.toFixed(1) + 'px';
        btn.style.height = heightPx.toFixed(1) + 'px';
        var timeRange = formatTimeRangeDisplay(ov.startTime, ov.endTime, '–');
        var labelTxt = formatBlockLabel(ov);
        btn.title = labelTxt + ' (' + timeRange + ') · Clique para editar ou encaixar consulta';

        var titleSpan = document.createElement('div');
        titleSpan.style.fontWeight = '700';
        titleSpan.style.whiteSpace = 'nowrap';
        titleSpan.style.overflow = 'hidden';
        titleSpan.style.textOverflow = 'ellipsis';
        titleSpan.style.display = 'flex';
        titleSpan.style.alignItems = 'center';
        titleSpan.style.gap = '4px';
        titleSpan.appendChild(createLockSvgIcon());
        var labelTextNode = document.createElement('span');
        labelTextNode.textContent = labelTxt;
        titleSpan.appendChild(labelTextNode);
        btn.appendChild(titleSpan);

        if (heightPx >= 34) {
          var subSpan = document.createElement('div');
          subSpan.style.fontSize = '0.68rem';
          subSpan.style.opacity = '0.86';
          subSpan.textContent = timeRange;
          btn.appendChild(subSpan);
        }

        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (Date.now() < state.suppressNextTimelineClickUntil) return;
          openBlockEditModal(ov);
        });
        btn.addEventListener('contextmenu', function (ev) {
          openAgendaContextMenu(ev, { kind: 'block', data: ov, onRefresh: loadAgenda });
        });
        return btn;
      }

      function buildAllDayBlockChip(ov) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'agenda-block-allday-chip';
        btn.setAttribute('data-agenda-layer', 'block');
        var label = formatBlockLabel(ov);
        btn.title = label + ' · Clique para editar ou encaixar consulta';
        btn.appendChild(createLockSvgIcon());
        var span = document.createElement('span');
        span.style.overflow = 'hidden';
        span.style.textOverflow = 'ellipsis';
        span.style.whiteSpace = 'nowrap';
        span.textContent = label;
        btn.appendChild(span);
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          openBlockEditModal(ov);
        });
        btn.addEventListener('contextmenu', function (ev) {
          openAgendaContextMenu(ev, { kind: 'block', data: ov, onRefresh: loadAgenda });
        });
        return btn;
      }

      function buildListBlockRow(ovOrHoliday, isHoliday) {
        var row = document.createElement('div');
        row.className = 'list-block-row' + (isHoliday ? ' is-holiday' : '');
        row.setAttribute('data-agenda-layer', 'block');
        if (!isHoliday) {
          row.addEventListener('contextmenu', function (ev) {
            openAgendaContextMenu(ev, { kind: 'block', data: ovOrHoliday, onRefresh: loadAgenda });
          });
        }

        var left = document.createElement('div');
        left.style.display = 'flex';
        left.style.flexDirection = 'column';
        left.style.gap = '2px';

        var topLine = document.createElement('div');
        topLine.style.display = 'flex';
        topLine.style.alignItems = 'center';
        topLine.style.gap = '8px';
        topLine.style.flexWrap = 'wrap';

        var badge = document.createElement('span');
        badge.className = isHoliday ? 'badge badge-warn' : 'badge';
        badge.textContent = isHoliday ? 'Feriado bloqueado' : 'Bloqueio';
        topLine.appendChild(badge);

        var title = document.createElement('strong');
        title.style.fontSize = '0.88rem';
        if (isHoliday) {
          title.textContent = ovOrHoliday.name || 'Feriado nacional';
        } else {
          title.textContent = formatBlockLabel(ovOrHoliday);
        }
        topLine.appendChild(title);
        left.appendChild(topLine);

        var meta = document.createElement('span');
        meta.className = 'item-meta';
        var dateIso = isHoliday ? ovOrHoliday.date : String(ovOrHoliday.date || '').slice(0, 10);
        if (isHoliday) {
          meta.textContent = formatDateBr(dateIso) + ' · Bloqueado no link público (encaixe manual permitido)';
        } else {
          var rangeTxt = ovOrHoliday.startTime && ovOrHoliday.endTime
            ? formatTimeRangeDisplay(ovOrHoliday.startTime, ovOrHoliday.endTime, '–')
            : 'Dia inteiro';
          meta.textContent = formatDateBr(dateIso) + ' · ' + rangeTxt + ' · Bloqueado no agendamento público';
        }
        left.appendChild(meta);
        row.appendChild(left);

        var actions = document.createElement('div');
        actions.style.display = 'flex';
        actions.style.gap = '8px';
        actions.style.flexWrap = 'wrap';

        if (isHoliday) {
          if (!ovOrHoliday.isPast) {
            var openHolBtn = document.createElement('button');
            openHolBtn.type = 'button';
            openHolBtn.className = 'btn btn-secondary btn-sm';
            openHolBtn.textContent = 'Abrir dia';
            openHolBtn.addEventListener('click', function () {
              toggleHolidayOpenState(ovOrHoliday, true);
            });
            actions.appendChild(openHolBtn);
          }
        } else {
          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-secondary btn-sm';
          editBtn.textContent = 'Editar bloqueio';
          editBtn.addEventListener('click', function () {
            openBlockEditModal(ovOrHoliday);
          });
          actions.appendChild(editBtn);
        }
        row.appendChild(actions);
        return row;
      }

      async function loadAgenda(optionsOrForce) {
        var force = optionsOrForce === true || Boolean(optionsOrForce && optionsOrForce.force);
        var skipAnim = Boolean(optionsOrForce && optionsOrForce.skipAnim);
        var reqSeq = ++state.agendaLoadSeq;
        function isStaleAgenda() {
          return reqSeq !== state.agendaLoadSeq;
        }

        closeSlotQuickMenu();
        updateAgendaFilterBadge();
        syncAgendaDayOptsUI();
        applyAgendaLayerAttributes();
        renderAgendaMiniCalendar();
        if (state.agendaView !== 'week' && state.agendaView !== 'day') {
          state.lastTimelineAutoScrollKey = '';
        }

        if (el.agendaYearPane) el.agendaYearPane.classList.toggle('hidden', state.agendaView !== 'year');
        el.agendaMonthPane.classList.toggle('hidden', state.agendaView !== 'month');
        el.agendaWeekPane.classList.toggle('hidden', state.agendaView !== 'week');
        el.agendaDayPane.classList.toggle('hidden', state.agendaView !== 'day');
        el.agendaListPane.classList.toggle('hidden', state.agendaView !== 'list');
        el.agendaCalNav.classList.toggle('hidden', state.agendaView === 'list');

        if (el.agendaLayout) {
          el.agendaLayout.setAttribute('data-agenda-view', state.agendaView);
        }
        var viewChanged = Boolean(state.lastAgendaView && state.lastAgendaView !== state.agendaView);
        var viewBtnPairs = [
          [el.viewYearBtn, 'year'],
          [el.viewMonthBtn, 'month'],
          [el.viewWeekBtn, 'week'],
          [el.viewDayBtn, 'day'],
          [el.viewListBtn, 'list']
        ];
        viewBtnPairs.forEach(function (pair) {
          var vBtn = pair[0];
          if (!vBtn) return;
          var shouldBeActive = state.agendaView === pair[1];
          if (vBtn.classList.contains('active') !== shouldBeActive) {
            vBtn.classList.toggle('active', shouldBeActive);
          }
        });
        if (window.VernaMotion && typeof window.VernaMotion.syncSegmentedControls === 'function') {
          window.VernaMotion.syncSegmentedControls(!viewChanged);
        }

        var activeAgendaPane =
          state.agendaView === 'year' ? el.agendaYearPane
            : state.agendaView === 'month' ? el.agendaMonthPane
              : state.agendaView === 'week' ? el.agendaWeekPane
                : state.agendaView === 'day' ? el.agendaDayPane
                  : el.agendaListPane;
        if (state.lastAgendaView && state.lastAgendaView !== state.agendaView && !skipAnim && activeAgendaPane) {
          if (window.VernaMotion && typeof window.VernaMotion.markNavigation === 'function') {
            window.VernaMotion.markNavigation('agenda:' + state.agendaView);
          }
          var agendaStagger = null;
          animateSectionEnter(activeAgendaPane, agendaStagger, { interrupt: true });
        }
        state.lastAgendaView = state.agendaView;
        state.lastAgendaAnimKey = state.agendaView;

        refreshAgendaCounters(force);
        if (
          state.profile &&
          state.profile.googleCalendarConnected &&
          state.profile.googleCalendarId &&
          state.profile.googleCalendarId !== 'primary' &&
          !state.gcalMissingChecked
        ) {
          state.gcalMissingChecked = true;
          loadGoogleCalendarsSettings(false).catch(function () {});
        } else {
          syncGoogleCalendarMissingBanners();
        }
        var todayIso = getLocalTodayIso();

        if (state.agendaView === 'year') {
          var targetYear = Number((state.agendaCursorIso || todayIso).slice(0, 4)) || new Date().getFullYear();
          el.calRangeLabel.textContent = 'Visão anual · ' + targetYear;
          var annualUrl = '/api/panel/calendar/annual?' + new URLSearchParams({ year: String(targetYear) }).toString();
          await swrFetch(
            annualUrl,
            function (annual) {
              var daysMap = (annual && annual.days) || {};
              if (el.yearGrid) {
                el.yearGrid.removeAttribute('aria-busy');
                el.yearGrid.textContent = '';
                ((annual && annual.months) || [])
                  .filter(function (m) {
                    return m && (m.isTargetYear === true || Number(m.year) === targetYear);
                  })
                  .sort(function (a, b) {
                    return Number(a.monthNumber || 0) - Number(b.monthNumber || 0);
                  })
                  .forEach(function (m) {
              var card = document.createElement('div');
              card.className = 'year-month-card' + (!m.isTargetYear ? ' is-adjacent-year' : '');

              var mHead = document.createElement('div');
              mHead.className = 'year-month-head';
              var titleBtn = document.createElement('button');
              titleBtn.type = 'button';
              titleBtn.className = 'year-month-title-btn';
              titleBtn.textContent = (MONTHS_PT[m.monthNumber - 1] || m.label) + ' ' + m.year;
              titleBtn.addEventListener('click', function () {
                state.agendaCursorIso = m.month + '-01';
                state.monthSelectedDateIso = m.month + '-01';
                state.agendaView = 'month';
                loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
              });
              mHead.appendChild(titleBtn);
              if (m.holidaysCount > 0) {
                var hBadge = document.createElement('span');
                hBadge.className = 'badge';
                hBadge.style.fontSize = '0.68rem';
                hBadge.style.padding = '2px 7px';
                hBadge.textContent = m.holidaysCount + (m.holidaysCount === 1 ? ' feriado' : ' feriados');
                mHead.appendChild(hBadge);
              }
              card.appendChild(mHead);

              var wdRow = document.createElement('div');
              wdRow.className = 'year-mini-weekdays';
              ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach(function (ch) {
                var s = document.createElement('span');
                s.textContent = ch;
                wdRow.appendChild(s);
              });
              card.appendChild(wdRow);

              var miniGrid = document.createElement('div');
              miniGrid.className = 'year-mini-grid';
              var firstDt = new Date(Date.UTC(m.year, m.monthNumber - 1, 1));
              var startOffset = firstDt.getUTCDay();
              var daysInMonth = new Date(Date.UTC(m.year, m.monthNumber, 0)).getUTCDate();

              for (var pad = 0; pad < startOffset; pad += 1) {
                var emptyCell = document.createElement('span');
                emptyCell.className = 'year-mini-day is-empty';
                emptyCell.setAttribute('aria-hidden', 'true');
                miniGrid.appendChild(emptyCell);
              }

              for (var dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
                (function (dIso, dNum) {
                  var dayBtn = document.createElement('button');
                  dayBtn.type = 'button';
                  var dayInfo = daysMap[dIso];
                  var yHasBlockedHoliday = Boolean(dayInfo && dayInfo.holidays && dayInfo.holidays.some(function (h) { return !h.isOpen; }));
                  var yHasBlock = Boolean(dayInfo && (dayInfo.hasFullDayBlock || dayInfo.hasPartialBlock));
                  dayBtn.className = 'year-mini-day' +
                    (dIso === todayIso ? ' is-today' : '') +
                    (yHasBlock ? ' is-day-blocked' : '') +
                    (yHasBlockedHoliday ? ' is-holiday-blocked' : '');
                  var numSpan = document.createElement('span');
                  numSpan.textContent = String(dNum);
                  dayBtn.appendChild(numSpan);

                  var dots = document.createElement('span');
                  dots.className = 'year-mini-dots';
                  var tipParts = [formatDateBr(dIso)];
                  if (dayInfo) {
                    if (dayInfo.appointmentsCount > 0) {
                      var da = document.createElement('span');
                      da.className = 'year-mini-dot dot-appt';
                      dots.appendChild(da);
                      tipParts.push(dayInfo.appointmentsCount + (dayInfo.appointmentsCount === 1 ? ' sessão' : ' sessões'));
                    }
                    if (dayInfo.agendaItemsCount > 0) {
                      var dt = document.createElement('span');
                      dt.className = 'year-mini-dot dot-task';
                      dots.appendChild(dt);
                      tipParts.push(dayInfo.agendaItemsCount + (dayInfo.agendaItemsCount === 1 ? ' tarefa' : ' tarefas'));
                    }
                    if (yHasBlock) {
                      var db = document.createElement('span');
                      db.className = 'year-mini-dot dot-block';
                      dots.appendChild(db);
                      var reasons = (dayInfo.blockReasons || []).filter(Boolean);
                      tipParts.push(reasons.length > 0 ? ('Bloqueado: ' + reasons.join(', ')) : 'Bloqueio na agenda');
                    }
                    if (dayInfo.holidays && dayInfo.holidays.length > 0) {
                      var hol = dayInfo.holidays[0];
                      var dh = document.createElement('span');
                      dh.className = 'year-mini-dot ' + (hol.isOpen ? 'dot-holiday-open' : 'dot-holiday-blocked');
                      dots.appendChild(dh);
                      tipParts.push(hol.name + (hol.isOpen ? ' (aberto)' : ' (bloqueado)'));
                    }
                  }
                  dayBtn.appendChild(dots);
                  dayBtn.title = tipParts.join(' · ');
                  dayBtn.addEventListener('click', function () {
                    state.agendaCursorIso = dIso;
                    state.monthSelectedDateIso = dIso;
                    state.agendaView = 'day';
                    loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
                  });
                  miniGrid.appendChild(dayBtn);
                })(m.month + '-' + String(dayNum).padStart(2, '0'), dayNum);
              }
              card.appendChild(miniGrid);

              var footer = document.createElement('div');
              footer.className = 'year-month-footer';
              var apTxt = m.appointmentsCount === 1 ? '1 sessão' : m.appointmentsCount + ' sessões';
              var tkTxt = m.agendaItemsCount === 1 ? '1 tarefa' : m.agendaItemsCount + ' tarefas';
              footer.textContent = apTxt + ' · ' + tkTxt;
              card.appendChild(footer);

              el.yearGrid.appendChild(card);
            });
          }
          renderAgendaMiniCalendar();
          renderAgendaSideSummary(state.agendaCursorIso || todayIso, [], []);
            },
            {
              force: force,
              revealEl: el.yearGrid,
              isStale: isStaleAgenda,
              onLoading: function () {
                if (el.yearGrid) renderAgendaSkeleton(el.yearGrid, 'year');
              }
            }
          );
          return;
        }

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
          var gridYears = [Number(gridStartIso.slice(0, 4)), Number(gridEndIso.slice(0, 4))];
          if (gridYears.some(function (yr) { return !Array.isArray(state.holidaysByYear[yr]); })) {
            await ensureHolidaysLoadedForYears(gridYears, false).catch(function () {});
            if (isStaleAgenda()) return;
          }

          await loadAgendaWindowRange(
            gridStartIso,
            gridEndIso,
            function (winData) {
              var filteredAppts = filterAgendaAppointments((winData && winData.appointments) || []);
          var filteredTasks = filterAgendaItems((winData && winData.items) || []);
          state.agendaItems = filteredTasks;
          state.agendaBlockOverrides = (winData && winData.overrides) || [];
          state.agendaAvailabilityRules = (winData && winData.rules) || [];

          var byDate = {};
          filteredAppts.forEach(function (a) {
            if (!byDate[a.dateIso]) byDate[a.dateIso] = [];
            byDate[a.dateIso].push(a);
          });
          state.monthByDate = byDate;
          var tasksByDate = expandAgendaItemsByDate(filteredTasks, gridStartIso, gridEndIso);
          state.monthTasksByDate = tasksByDate;

          if (!state.monthSelectedDateIso || state.monthSelectedDateIso < gridStartIso || state.monthSelectedDateIso > gridEndIso) {
            if (todayIso.slice(0, 7) === monthIso) {
              state.monthSelectedDateIso = todayIso;
            } else {
              state.monthSelectedDateIso = state.agendaCursorIso || firstOfMonth;
            }
          }

          el.monthGrid.removeAttribute('aria-busy');
          el.monthGrid.textContent = '';
          for (var i = 0; i < totalCells; i += 1) {
            (function (cellIso) {
              var isOther = cellIso.slice(0, 7) !== monthIso;
              var isSelected = cellIso === state.monthSelectedDateIso;
              var holiday = getHolidayForDate(cellIso);
              var dayBlocks = getBlocksForDate(cellIso);
              var hasFullDayBlock = dayBlocks.fullDay.length > 0;
              var isOffWork = isOffWorkDay(cellIso, state.agendaAvailabilityRules, state.agendaBlockOverrides);
              var cell = document.createElement('div');
              cell.className = 'month-cell' +
                (isOffWork && !hasFullDayBlock && !holiday ? ' is-off-day' : '') +
                (isOther ? ' other-month' : '') +
                (cellIso === todayIso ? ' today' : '') +
                (holiday ? (holiday.isOpen ? ' holiday-open' : ' holiday-blocked') : '') +
                (hasFullDayBlock ? ' is-day-blocked' : '') +
                (isSelected ? ' selected' : '');
              cell.setAttribute('data-date-iso', cellIso);
              cell.setAttribute('role', 'button');
              cell.setAttribute('tabindex', '0');
              cell.setAttribute('aria-selected', isSelected ? 'true' : 'false');
              var cellTitleParts = [];
              if (holiday) cellTitleParts.push('Feriado: ' + holiday.name + ' • ' + getHolidayStatusLabel(holiday));
              if (dayBlocks.all.length > 0) {
                cellTitleParts.push(dayBlocks.all.map(function (ov) { return formatBlockLabel(ov); }).join(' · '));
              }
              if (cellTitleParts.length > 0) {
                cell.title = cellTitleParts.join(' · ');
              }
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
              dayBtn.title = holiday
                ? formatDateBr(cellIso) + ' • Feriado: ' + holiday.name + ' (' + getHolidayStatusLabel(holiday) + ')'
                : 'Selecionar dia ' + formatDateBr(cellIso);
              dayBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                selectMonthDay(cellIso);
              });

              var addBtn = document.createElement('button');
              addBtn.type = 'button';
              addBtn.className = 'btn btn-secondary btn-sm month-add-btn';
              addBtn.style.padding = '1px 6px';
              addBtn.textContent = '+';
              addBtn.title = 'Novo item em ' + formatDateBr(cellIso);
              addBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openSlotQuickMenu(addBtn, cellIso, '09:00');
              });

              head.appendChild(dayBtn);
              head.appendChild(addBtn);
              cell.appendChild(head);

              var dayAppts = byDate[cellIso] || [];
              var dayTasks = tasksByDate[cellIso] || [];
              var combined = [];
              dayAppts.forEach(function (a) { combined.push({ kind: 'session', item: a }); });
              dayTasks.forEach(function (t) { combined.push({ kind: 'task', item: t }); });

              var desktopWrap = document.createElement('div');
              desktopWrap.className = 'month-cell-desktop';
              if (holiday) {
                var hTag = document.createElement('div');
                hTag.className = 'month-holiday-tag ' + (holiday.isOpen ? 'is-open' : 'is-blocked');
                hTag.setAttribute('data-agenda-layer', 'block');
                hTag.title = holiday.name + ' • ' + getHolidayStatusLabel(holiday);
                if (!holiday.isOpen) {
                  hTag.appendChild(createHolidayLockIconSvg(10));
                } else {
                  var hDot = document.createElement('span');
                  hDot.className = 'month-holiday-dot';
                  hDot.setAttribute('aria-hidden', 'true');
                  hTag.appendChild(hDot);
                }
                var hText = document.createElement('span');
                hText.className = 'month-holiday-tag-text';
                hText.textContent = holiday.name;
                hTag.appendChild(hText);
                desktopWrap.appendChild(hTag);
              }
              dayBlocks.all.slice(0, 2).forEach(function (ov) {
                var bChip = document.createElement('button');
                bChip.type = 'button';
                bChip.className = 'month-block-chip';
                var ovTimeTxt = ov.startTime && ov.endTime ? formatTimeDisplay(ov.startTime) + ' ' : '';
                var ovLabel = formatBlockLabel(ov);
                bChip.title = (ov.startTime && ov.endTime ? formatTimeRangeDisplay(ov.startTime, ov.endTime, '–') + ' · ' : 'Dia inteiro · ') + ovLabel;
                bChip.appendChild(createLockSvgIcon());
                var bChipTxt = document.createElement('span');
                bChipTxt.style.overflow = 'hidden';
                bChipTxt.style.textOverflow = 'ellipsis';
                bChipTxt.textContent = ovTimeTxt + ovLabel;
                bChip.appendChild(bChipTxt);
                bChip.addEventListener('click', function (ev) {
                  ev.stopPropagation();
                  openBlockEditModal(ov);
                });
                bChip.addEventListener('contextmenu', function (ev) {
                  openAgendaContextMenu(ev, { kind: 'block', data: ov, onRefresh: loadAgenda });
                });
                desktopWrap.appendChild(bChip);
              });

              combined.slice(0, 3).forEach(function (entry) {
                if (entry.kind === 'session') {
                  var appt = entry.item;
                  var pill = document.createElement('button');
                  pill.type = 'button';
                  pill.className = 'month-pill status-' + appt.status;
                  tagApptLayerElement(pill, appt);
                  if (appt.status !== 'CANCELLED') {
                    var paySt = appt.paymentStatus || 'PENDING';
                    var pDot = document.createElement('span');
                    pDot.className = 'pay-dot pay-dot-' + paySt;
                    pDot.setAttribute('aria-hidden', 'true');
                    pill.appendChild(pDot);
                    var pillTimeLabel = formatTimeDisplay(appt.time);
                    setPrivacySafeTitle(
                      pill,
                      pillTimeLabel + ' • ' + appt.patient.name + ' • Pagamento: ' + (PAYMENT_STATUS_LABELS[paySt] || 'Pendente'),
                      pillTimeLabel + ' • Sessão • Pagamento: ' + (PAYMENT_STATUS_LABELS[paySt] || 'Pendente')
                    );
                  }
                  var pillTxt = document.createElement('span');
                  pillTxt.className = 'pill-title';
                  pillTxt.style.overflow = 'hidden';
                  pillTxt.style.textOverflow = 'ellipsis';
                  pillTxt.appendChild(document.createTextNode(formatTimeDisplay(appt.time) + ' '));
                  var pillPat = document.createElement('span');
                  pillPat.className = 'privacy-blur';
                  pillPat.textContent = appt.patient.name;
                  pillTxt.appendChild(pillPat);
                  pill.appendChild(pillTxt);
                  pill.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    openApptDetailModal(appt);
                  });
                  pill.addEventListener('contextmenu', function (ev) {
                    openAgendaContextMenu(ev, { kind: 'session', data: appt, onRefresh: loadAgenda });
                  });
                  desktopWrap.appendChild(pill);
                } else {
                  var task = entry.item;
                  var tPill = document.createElement('div');
                  tPill.className = 'month-pill is-task cat-' + (task.category || 'PERSONAL') + (task.completed ? ' is-completed' : '');
                  tPill.setAttribute('data-agenda-layer', 'task');
                  tPill.setAttribute('role', 'button');
                  tPill.setAttribute('tabindex', '0');
                  setPrivacySafeTitle(
                    tPill,
                    (task.allDay ? 'Dia inteiro' : formatTimeDisplay(task.startTime)) + ' · ' + task.title,
                    task.allDay ? 'Dia inteiro · Tarefa' : formatTimeDisplay(task.startTime) + ' · Tarefa'
                  );
                  tPill.appendChild(createTaskQuickCheckButton(task, loadAgenda));
                  var tTxt = document.createElement('span');
                  tTxt.className = 'pill-title';
                  tTxt.style.overflow = 'hidden';
                  tTxt.style.textOverflow = 'ellipsis';
                  tTxt.textContent = (task.allDay ? '' : formatTimeDisplay(task.startTime) + ' ') + task.title;
                  tPill.appendChild(tTxt);
                  tPill.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    openAgendaItemModal(task, null, loadAgenda);
                  });
                  tPill.addEventListener('contextmenu', function (ev) {
                    openAgendaContextMenu(ev, { kind: 'task', data: task, onRefresh: loadAgenda });
                  });
                  desktopWrap.appendChild(tPill);
                }
              });

              if (combined.length > 3) {
                var more = document.createElement('button');
                more.type = 'button';
                more.className = 'month-more-btn';
                more.textContent = '+' + (combined.length - 3) + ' mais';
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
              if (holiday) {
                var mHolidayDot = document.createElement('span');
                mHolidayDot.className = 'month-dot ' + (holiday.isOpen ? 'holiday-dot-open' : 'holiday-dot-blocked');
                mHolidayDot.title = 'Feriado: ' + holiday.name + ' • ' + getHolidayStatusLabel(holiday);
                mHolidayDot.setAttribute('aria-label', mHolidayDot.title);
                mobileInd.appendChild(mHolidayDot);
              }
              if (dayBlocks.all.length > 0) {
                var mBlockDot = document.createElement('span');
                mBlockDot.className = 'month-dot block-dot';
                mBlockDot.title = dayBlocks.all.map(function (ov) { return formatBlockLabel(ov); }).join(' · ');
                mBlockDot.setAttribute('aria-label', mBlockDot.title);
                mobileInd.appendChild(mBlockDot);
              }
              if (combined.length > 0) {
                dayAppts.slice(0, 3).forEach(function (appt) {
                  var dot = document.createElement('span');
                  dot.className = 'month-dot status-' + appt.status;
                  dot.setAttribute('aria-hidden', 'true');
                  mobileInd.appendChild(dot);
                });
                var countBadge = document.createElement('span');
                countBadge.className = 'month-count-badge';
                countBadge.textContent = String(combined.length);
                countBadge.title = combined.length === 1 ? '1 item' : combined.length + ' itens';
                countBadge.setAttribute('aria-label', countBadge.title);
                mobileInd.appendChild(countBadge);
              }
              cell.appendChild(mobileInd);

              el.monthGrid.appendChild(cell);
            })(addDaysIso(gridStartIso, i));
          }
          renderMonthSelectedDayPanel();
          var sumDayIso = state.monthSelectedDateIso || state.agendaCursorIso || todayIso;
          renderAgendaMiniCalendar();
          renderAgendaSideSummary(
            sumDayIso,
            byDate[sumDayIso] || [],
            tasksByDate[sumDayIso] || [],
            state.agendaBlockOverrides,
            state.agendaAvailabilityRules
          );
            },
            {
              force: force,
              revealEl: el.monthGrid,
              isStale: isStaleAgenda,
              onLoading: function () {
                renderAgendaSkeleton(el.monthGrid, 'month');
                if (el.monthSelectedDayList) renderCardListSkeleton(el.monthSelectedDayList, 2);
              }
            }
          );
          return;
        }

        if (state.agendaView === 'week') {
          var weekStart = getSundayIsoFromIso(state.agendaCursorIso);
          state.weekStartIso = weekStart;
          var weekEndIso = addDaysIso(weekStart, 6);
          el.calRangeLabel.textContent = formatDayMonth(weekStart) + ' a ' + formatDayMonth(weekEndIso);
          var weekYears = [Number(weekStart.slice(0, 4)), Number(weekEndIso.slice(0, 4))];
          if (weekYears.some(function (yr) { return !Array.isArray(state.holidaysByYear[yr]); })) {
            await ensureHolidaysLoadedForYears(weekYears, false).catch(function () {});
            if (isStaleAgenda()) return;
          }

          await loadAgendaWindowRange(
            weekStart,
            weekEndIso,
            function (winData) {
              var wAppts = filterAgendaAppointments((winData && winData.appointments) || []);
          var wTasks = filterAgendaItems((winData && winData.items) || []);
          state.agendaBlockOverrides = (winData && winData.overrides) || [];
          state.agendaAvailabilityRules = (winData && winData.rules) || [];
          var wTasksByDate = expandAgendaItemsByDate(wTasks, weekStart, weekEndIso);

          var weekDateIsos = [];
          for (var wdi = 0; wdi < 7; wdi += 1) {
            weekDateIsos.push(addDaysIso(weekStart, wdi));
          }
          var weekBounds = computeTimelineHourBounds(weekDateIsos, wAppts, wTasks, state.agendaBlockOverrides, state.agendaAvailabilityRules);
          var WEEK_START_HOUR = weekBounds.startHour;
          var WEEK_END_HOUR = weekBounds.endHour;
          var WEEK_PX_PER_HOUR = 60;

          var existingWeekWrap = el.weekGrid.querySelector('.week-timeline-desktop');
          var prevWeekScroll = existingWeekWrap ? existingWeekWrap.scrollTop : 0;

          el.weekGrid.removeAttribute('aria-busy');
          el.weekGrid.textContent = '';

          var desktopWrap = document.createElement('div');
          desktopWrap.className = 'timeline-wrap week-timeline-desktop';
          desktopWrap.style.setProperty('--hour-count', String(WEEK_END_HOUR - WEEK_START_HOUR));

          var weekStickyTop = document.createElement('div');
          weekStickyTop.className = 'cal-sticky-top is-week';

          var tHead = document.createElement('div');
          tHead.className = 'week-timeline-head';
          var gutterHead = document.createElement('div');
          gutterHead.className = 'cal-gutter-head';
          var gutterLbl = document.createElement('span');
          gutterLbl.textContent = 'Hora';
          gutterHead.appendChild(gutterLbl);
          gutterHead.appendChild(createTimelineHoursToggleButton());
          tHead.appendChild(gutterHead);

          var allDayRow = document.createElement('div');
          allDayRow.className = 'week-allday-row';
          var allDayLabel = document.createElement('div');
          allDayLabel.className = 'week-allday-label';
          allDayLabel.textContent = 'Dia todo';
          allDayRow.appendChild(allDayLabel);
          var hasAnyWeekAllDay = false;

          var tBody = document.createElement('div');
          tBody.className = 'week-timeline-body';
          var wGutter = document.createElement('div');
          wGutter.className = 'timeline-gutter';
          for (var wh = WEEK_START_HOUR; wh < WEEK_END_HOUR; wh += 1) {
            var hLbl = document.createElement('div');
            hLbl.className = 'timeline-hour-label';
            hLbl.textContent = formatTimeDisplay(String(wh).padStart(2, '0') + ':00');
            wGutter.appendChild(hLbl);
          }
          tBody.appendChild(wGutter);

          for (var d = 0; d < 7; d += 1) {
            (function (dayOffset) {
              var dayIso = addDaysIso(weekStart, dayOffset);
              var holiday = getHolidayForDate(dayIso);
              var dayBlocks = getBlocksForDate(dayIso);
              var isHolidayBlocked = Boolean(holiday && !holiday.isOpen);
              var hasFullDayBlock = dayBlocks.fullDay.length > 0;
              var dayAppts = wAppts.filter(function (a) { return a.dateIso === dayIso; });
              var dayTasks = wTasksByDate[dayIso] || [];
              var allDayTasks = dayTasks.filter(function (t) { return t.allDay; });
              var timedTasks = dayTasks.filter(function (t) { return !t.allDay; });

              var hCell = document.createElement('div');
              hCell.className = 'week-head-cell' + (dayIso === todayIso ? ' today' : '');
              var hTop = document.createElement('div');
              hTop.className = 'week-head-top';
              var lblBtn = document.createElement('button');
              lblBtn.type = 'button';
              lblBtn.className = 'year-month-title-btn week-head-date-wrap';
              var wWd = document.createElement('span');
              wWd.className = 'week-head-weekday';
              wWd.textContent = WEEKDAYS_SHORT_SUN[dayOffset];
              var wNum = document.createElement('span');
              wNum.className = 'week-head-day-num';
              wNum.textContent = String(Number(dayIso.slice(8, 10)));
              lblBtn.title = formatDateBr(dayIso);
              lblBtn.appendChild(wWd);
              lblBtn.appendChild(wNum);
              lblBtn.addEventListener('click', function () {
                state.agendaCursorIso = dayIso;
                state.agendaView = 'day';
                loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
              });
              var addDayBtn = document.createElement('button');
              addDayBtn.type = 'button';
              addDayBtn.className = 'btn btn-secondary btn-sm';
              addDayBtn.style.padding = '1px 7px';
              addDayBtn.textContent = '+';
              addDayBtn.title = 'Novo item em ' + formatDateBr(dayIso);
              addDayBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openSlotQuickMenu(addDayBtn, dayIso, '09:00');
              });
              hTop.appendChild(lblBtn);
              hTop.appendChild(addDayBtn);
              hCell.appendChild(hTop);
              tHead.appendChild(hCell);

              var adCell = document.createElement('div');
              adCell.className = 'week-allday-cell';
              var dayHasAllDay = populateAllDayCell(adCell, holiday, dayBlocks.fullDay, allDayTasks, []);
              if (dayHasAllDay) hasAnyWeekAllDay = true;
              allDayRow.appendChild(adCell);

              var col = document.createElement('div');
              col.className = 'timeline-col' +
                (dayIso === todayIso ? ' today' : '') +
                (hasFullDayBlock ? ' is-day-blocked' : '') +
                (isHolidayBlocked ? ' is-holiday-blocked' : '');
              col.setAttribute('data-date', dayIso);
              col.setAttribute('data-date-iso', dayIso);
              for (var hr = WEEK_START_HOUR; hr < WEEK_END_HOUR; hr += 1) {
                (function (hourVal) {
                  var slotDiv = document.createElement('div');
                  slotDiv.className = 'timeline-hour-slot';
                  slotDiv.title = 'Clique ou arraste para agendar em ' + formatDateBr(dayIso);
                  slotDiv.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    if (Date.now() < state.suppressNextTimelineClickUntil) return;
                    var clickedTime = getClickedSlotTime(slotDiv, hourVal, WEEK_END_HOUR, ev);
                    openSlotQuickMenu(slotDiv, dayIso, clickedTime, null, { clientX: ev.clientX, clientY: ev.clientY });
                  });
                  slotDiv.addEventListener('contextmenu', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    var clickedTime = getClickedSlotTime(slotDiv, hourVal, WEEK_END_HOUR, ev);
                    openSlotQuickMenu(slotDiv, dayIso, clickedTime, null, { clientX: ev.clientX, clientY: ev.clientY });
                  });
                  col.appendChild(slotDiv);
                })(hr);
              }
              attachTimelineColumnDragCreate(col, dayIso, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR);
              attachTimelineHoverPreview(col, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR, 15);
              appendTimelineOffHoursBands(col, dayIso, state.agendaAvailabilityRules, state.agendaBlockOverrides, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR);

              dayBlocks.partial.forEach(function (ov) {
                var blockEl = buildTimelineBlockElement(ov, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR);
                if (blockEl) col.appendChild(blockEl);
              });

              var rawEvents = [];
              dayAppts.forEach(function (a) {
                var sM = toMins(a.time);
                var eM = toMins(a.endTime);
                if (sM !== null) {
                  rawEvents.push({
                    kind: 'session',
                    data: a,
                    startMin: sM,
                    endMin: eM && eM > sM ? eM : sM + 50
                  });
                }
              });
              timedTasks.forEach(function (t) {
                var tsM = toMins(t.startTime);
                var teM = toMins(t.endTime);
                if (tsM !== null) {
                  rawEvents.push({
                    kind: 'task',
                    data: t,
                    startMin: tsM,
                    endMin: teM && teM > tsM ? teM : tsM + 30
                  });
                }
              });
              layoutTimedEvents(rawEvents).forEach(function (placed) {
                col.appendChild(buildTimelineEventNode(placed, WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR, loadAgenda, {
                  colEl: col,
                  containerEl: tBody,
                  dateIso: dayIso,
                  snapStep: 15,
                  allowHorizontal: true,
                  allowMiniCalDrop: true,
                  showFullEvoLabel: false
                }));
              });

              if (dayIso === todayIso) {
                var nowLine = buildNowTimeLineElement(WEEK_START_HOUR, WEEK_END_HOUR, WEEK_PX_PER_HOUR, true);
                if (nowLine) col.appendChild(nowLine);
              }

              tBody.appendChild(col);
            })(d);
          }

          weekStickyTop.appendChild(tHead);
          if (hasAnyWeekAllDay) weekStickyTop.appendChild(allDayRow);
          desktopWrap.appendChild(weekStickyTop);
          desktopWrap.appendChild(tBody);
          el.weekGrid.appendChild(desktopWrap);
          ensureNowTimeLineInterval();
          scrollTimelineToSmartPosition(desktopWrap, weekDateIsos, state.agendaAvailabilityRules, WEEK_PX_PER_HOUR, 'week:' + weekStart + ':' + WEEK_START_HOUR, prevWeekScroll, WEEK_START_HOUR);

          var mobileList = document.createElement('div');
          mobileList.className = 'week-mobile-list';
          for (var md = 0; md < 7; md += 1) {
            (function (dayOffset) {
              var dayIso = addDaysIso(weekStart, dayOffset);
              var holiday = getHolidayForDate(dayIso);
              var mDayBlocks = getBlocksForDate(dayIso);
              var dayAppts = wAppts.filter(function (a) { return a.dateIso === dayIso; });
              var dayTasks = wTasksByDate[dayIso] || [];

              var card = document.createElement('div');
              card.className = 'week-mobile-day' + (dayIso === todayIso ? ' today' : '');
              var cHead = document.createElement('div');
              cHead.className = 'week-col-head';
              cHead.style.padding = '0';
              cHead.style.borderBottom = 'none';
              var cTitle = document.createElement('strong');
              cTitle.style.fontSize = '0.88rem';
              cTitle.textContent = WEEKDAYS_SHORT_SUN[dayOffset] + ' · ' + formatDateBr(dayIso);
              var cAdd = document.createElement('button');
              cAdd.type = 'button';
              cAdd.className = 'btn btn-secondary btn-sm';
              cAdd.textContent = '+ Novo';
              cAdd.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openSlotQuickMenu(cAdd, dayIso, '09:00');
              });
              cHead.appendChild(cTitle);
              cHead.appendChild(cAdd);
              card.appendChild(cHead);

              if (holiday) {
                card.appendChild(buildHolidaySlimBar(holiday, { extraClass: 'week-holiday-chip' }));
              }
              mDayBlocks.all.forEach(function (ov) {
                var mbChip = buildAllDayBlockChip(ov);
                if (ov.startTime && ov.endTime) {
                  mbChip.lastChild.textContent = formatTimeRangeDisplay(ov.startTime, ov.endTime, '–') + ' · ' + formatBlockLabel(ov);
                }
                card.appendChild(mbChip);
              });

              if (dayAppts.length === 0 && dayTasks.length === 0 && mDayBlocks.all.length === 0) {
                var freeEl = document.createElement('div');
                freeEl.className = 'item-meta';
                freeEl.style.fontSize = '0.8rem';
                freeEl.textContent = holiday && !holiday.isOpen ? 'Feriado bloqueado' : 'Horários livres';
                card.appendChild(freeEl);
              } else {
                dayAppts.forEach(function (appt) {
                  var item = document.createElement('button');
                  item.type = 'button';
                  item.className = 'week-slot-card status-' + appt.status;
                  tagApptLayerElement(item, appt);
                  var t = document.createElement('div');
                  t.className = 'week-slot-time';
                  t.textContent = formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
                  var n = document.createElement('div');
                  n.className = 'week-slot-name privacy-blur';
                  n.textContent = appt.patient.name;
                  var m = document.createElement('div');
                  m.className = 'week-slot-mod';
                  m.textContent = (appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online') + ' • ' + (STATUS_LABELS[appt.status] || appt.status);
                  item.appendChild(t);
                  item.appendChild(n);
                  item.appendChild(m);
                  if (appt.status !== 'CANCELLED') {
                    var wPaySt = appt.paymentStatus || 'PENDING';
                    var payInline = document.createElement('div');
                    payInline.className = 'week-pay-inline';
                    var wDot = document.createElement('span');
                    wDot.className = 'pay-dot pay-dot-' + wPaySt;
                    wDot.setAttribute('aria-hidden', 'true');
                    var wLbl = document.createElement('span');
                    wLbl.textContent = PAYMENT_STATUS_LABELS[wPaySt] || 'Pendente';
                    payInline.appendChild(wDot);
                    payInline.appendChild(wLbl);
                    item.appendChild(payInline);
                  }
                  item.addEventListener('click', function () { openApptDetailModal(appt); });
                  item.addEventListener('contextmenu', function (ev) {
                    openAgendaContextMenu(ev, { kind: 'session', data: appt, onRefresh: loadAgenda });
                  });
                  card.appendChild(item);
                });
                dayTasks.forEach(function (task) {
                  card.appendChild(buildAgendaTaskRow(task, { onUpdated: loadAgenda }));
                });
              }
              mobileList.appendChild(card);
            })(md);
          }
          el.weekGrid.appendChild(mobileList);
          var wCursorIso = state.agendaCursorIso || weekStart;
          renderAgendaMiniCalendar();
          renderAgendaSideSummary(
            wCursorIso,
            wAppts.filter(function (a) { return a.dateIso === wCursorIso; }),
            wTasksByDate[wCursorIso] || [],
            state.agendaBlockOverrides,
            state.agendaAvailabilityRules
          );
            },
            {
              force: force,
              revealEl: el.weekGrid,
              isStale: isStaleAgenda,
              onLoading: function () {
                renderAgendaSkeleton(el.weekGrid, 'week');
              }
            }
          );
          return;
        }

        if (state.agendaView === 'day') {
          var dayDates = getAgendaDayRangeDates();
          var firstDayIso = dayDates[0];
          var lastDayIso = dayDates[dayDates.length - 1];
          el.calRangeLabel.textContent = formatAgendaDayRangeLabel(dayDates);
          var dayYears = [Number(firstDayIso.slice(0, 4)), Number(lastDayIso.slice(0, 4))];
          if (dayYears.some(function (yr) { return !Array.isArray(state.holidaysByYear[yr]); })) {
            await ensureHolidaysLoadedForYears(dayYears, false).catch(function () {});
            if (isStaleAgenda()) return;
          }

          await loadAgendaWindowRange(
            firstDayIso,
            lastDayIso,
            function (winData) {
              var dAppts = filterAgendaAppointments((winData && winData.appointments) || []);
              var dTasks = filterAgendaItems((winData && winData.items) || []);
              state.agendaBlockOverrides = (winData && winData.overrides) || [];
              state.agendaAvailabilityRules = (winData && winData.rules) || [];
              var dTasksByDate = expandAgendaItemsByDate(dTasks, firstDayIso, lastDayIso);

              var existingDayWrap = el.dayApptsList.querySelector('.timeline-wrap');
              var prevDayScroll = existingDayWrap ? existingDayWrap.scrollTop : 0;

              el.dayApptsList.removeAttribute('aria-busy');
              el.dayApptsList.textContent = '';

              var dayBounds = computeTimelineHourBounds(dayDates, dAppts, dTasks, state.agendaBlockOverrides, state.agendaAvailabilityRules);
              var DAY_START_HOUR = dayBounds.startHour;
              var DAY_END_HOUR = dayBounds.endHour;
              var timeScale = getEffectiveDayTimeScale();
              var DAY_PX_PER_HOUR = timeScale === 15 ? 120 : (timeScale === 60 ? 48 : 60);
              var isRichDayCards = (typeof window === 'undefined' || window.innerWidth > 768) && dayDates.length <= 2;
              var isWideSingleDay = (typeof window === 'undefined' || window.innerWidth > 768) && dayDates.length === 1;

              var dWrap = document.createElement('div');
              dWrap.className = 'timeline-wrap is-scale-' + timeScale;
              dWrap.style.setProperty('--day-cols', String(dayDates.length));
              dWrap.style.setProperty('--hour-h', DAY_PX_PER_HOUR + 'px');
              dWrap.style.setProperty('--hour-count', String(DAY_END_HOUR - DAY_START_HOUR));

              var dayStickyTop = document.createElement('div');
              dayStickyTop.className = 'cal-sticky-top is-day';

              var dHead = document.createElement('div');
              dHead.className = 'day-multi-head';
              var dHeadGutter = document.createElement('div');
              dHeadGutter.className = 'day-multi-head-gutter cal-gutter-head';
              var dGutterLbl = document.createElement('span');
              dGutterLbl.textContent = 'Hora';
              dHeadGutter.appendChild(dGutterLbl);
              dHeadGutter.appendChild(createTimelineHoursToggleButton());
              dHead.appendChild(dHeadGutter);

              var dAllDayRow = document.createElement('div');
              dAllDayRow.className = 'day-multi-allday';
              var dAllDayGutter = document.createElement('div');
              dAllDayGutter.className = 'day-multi-head-gutter';
              dAllDayGutter.textContent = 'Dia todo';
              dAllDayRow.appendChild(dAllDayGutter);
              var hasAnyDayAllDay = false;

              var dBody = document.createElement('div');
              dBody.className = 'day-multi-body';
              var dGutter = document.createElement('div');
              dGutter.className = 'timeline-gutter';
              for (var dh = DAY_START_HOUR; dh < DAY_END_HOUR; dh += 1) {
                var dl = document.createElement('div');
                dl.className = 'timeline-hour-label';
                dl.textContent = formatTimeDisplay(String(dh).padStart(2, '0') + ':00');
                dGutter.appendChild(dl);
              }
              dBody.appendChild(dGutter);

              dayDates.forEach(function (colDateIso) {
                var dayHoliday = getHolidayForDate(colDateIso);
                var colBlocks = getBlocksForDate(colDateIso);
                var isColHolidayBlocked = Boolean(dayHoliday && !dayHoliday.isOpen);
                var hasColFullBlock = colBlocks.fullDay.length > 0;
                var colAppts = dAppts.filter(function (a) { return a.dateIso === colDateIso; });
                var colTasks = dTasksByDate[colDateIso] || [];
                var colAllDayTasks = colTasks.filter(function (t) { return t.allDay; });
                var colTimedTasks = colTasks.filter(function (t) { return !t.allDay; });

                var hCell = document.createElement('div');
                hCell.className = 'day-col-head-cell' + (colDateIso === todayIso ? ' today' : '');
                var hTop = document.createElement('div');
                hTop.className = 'day-col-head-top';

                var titleWrap = document.createElement('div');
                titleWrap.className = 'day-col-title-wrap';
                var numBadge = document.createElement('span');
                numBadge.className = 'day-col-num';
                numBadge.textContent = String(Number(colDateIso.slice(8, 10)));
                var wdSpan = document.createElement('span');
                wdSpan.className = 'day-col-weekday';
                var dtParts = colDateIso.split('-');
                var wdIdx = new Date(Date.UTC(Number(dtParts[0]), Number(dtParts[1]) - 1, Number(dtParts[2]))).getUTCDay();
                wdSpan.textContent = dayDates.length <= 2
                  ? WEEKDAYS_FULL_SUN[wdIdx]
                  : (WEEKDAYS_SHORT_SUN[wdIdx] + ' · ' + formatDayMonth(colDateIso));
                titleWrap.appendChild(numBadge);
                titleWrap.appendChild(wdSpan);

                var addColBtn = document.createElement('button');
                addColBtn.type = 'button';
                addColBtn.className = 'day-col-add-btn';
                addColBtn.textContent = '+';
                addColBtn.title = 'Novo item em ' + formatDateBr(colDateIso);
                addColBtn.setAttribute('aria-label', 'Novo item em ' + formatDateBr(colDateIso));
                addColBtn.addEventListener('click', function (ev) {
                  ev.stopPropagation();
                  openSlotQuickMenu(addColBtn, colDateIso, '09:00');
                });

                hTop.appendChild(titleWrap);
                hTop.appendChild(addColBtn);
                hCell.appendChild(hTop);
                dHead.appendChild(hCell);

                var adCell = document.createElement('div');
                adCell.className = 'day-multi-allday-cell';
                var colHasAllDay = populateAllDayCell(adCell, dayHoliday, colBlocks.fullDay, colAllDayTasks, []);
                if (colHasAllDay) hasAnyDayAllDay = true;
                dAllDayRow.appendChild(adCell);

                var dCol = document.createElement('div');
                dCol.className = 'timeline-col' +
                  (colDateIso === todayIso ? ' today' : '') +
                  (hasColFullBlock ? ' is-day-blocked' : '') +
                  (isColHolidayBlocked ? ' is-holiday-blocked' : '');
                dCol.setAttribute('data-date', colDateIso);
                dCol.setAttribute('data-date-iso', colDateIso);
                for (var dhr = DAY_START_HOUR; dhr < DAY_END_HOUR; dhr += 1) {
                  (function (hourVal) {
                    var dSlot = document.createElement('div');
                    dSlot.className = 'timeline-hour-slot';
                    dSlot.title = 'Clique ou arraste para agendar em ' + formatDateBr(colDateIso);
                    dSlot.addEventListener('click', function (ev) {
                      ev.stopPropagation();
                      if (Date.now() < state.suppressNextTimelineClickUntil) return;
                      var clickedTime = getClickedSlotTime(dSlot, hourVal, DAY_END_HOUR, ev, timeScale);
                      openSlotQuickMenu(dSlot, colDateIso, clickedTime, null, { clientX: ev.clientX, clientY: ev.clientY });
                    });
                    dSlot.addEventListener('contextmenu', function (ev) {
                      ev.preventDefault();
                      ev.stopPropagation();
                      var clickedTime = getClickedSlotTime(dSlot, hourVal, DAY_END_HOUR, ev, timeScale);
                      openSlotQuickMenu(dSlot, colDateIso, clickedTime, null, { clientX: ev.clientX, clientY: ev.clientY });
                    });
                    dCol.appendChild(dSlot);
                  })(dhr);
                }
                attachTimelineColumnDragCreate(dCol, colDateIso, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR, timeScale);
                attachTimelineHoverPreview(dCol, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR, timeScale);
                appendTimelineOffHoursBands(dCol, colDateIso, state.agendaAvailabilityRules, state.agendaBlockOverrides, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR);
                colBlocks.partial.forEach(function (ov) {
                  var dBlockEl = buildTimelineBlockElement(ov, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR);
                  if (dBlockEl) dCol.appendChild(dBlockEl);
                });

                var colEvents = [];
                colAppts.forEach(function (a) {
                  var sM = toMins(a.time);
                  var eM = toMins(a.endTime);
                  if (sM !== null) {
                    colEvents.push({
                      kind: 'session',
                      data: a,
                      startMin: sM,
                      endMin: eM && eM > sM ? eM : sM + 50
                    });
                  }
                });
                colTimedTasks.forEach(function (t) {
                  var tsM = toMins(t.startTime);
                  var teM = toMins(t.endTime);
                  if (tsM !== null) {
                    colEvents.push({
                      kind: 'task',
                      data: t,
                      startMin: tsM,
                      endMin: teM && teM > tsM ? teM : tsM + 30
                    });
                  }
                });

                layoutTimedEvents(colEvents).forEach(function (placed) {
                  dCol.appendChild(buildTimelineEventNode(placed, DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR, loadAgenda, {
                    colEl: dCol,
                    containerEl: dBody,
                    dateIso: colDateIso,
                    snapStep: timeScale,
                    allowHorizontal: dayDates.length > 1,
                    allowMiniCalDrop: true,
                    richMode: isRichDayCards,
                    showFullEvoLabel: isWideSingleDay
                  }));
                });

                if (colDateIso === todayIso) {
                  var dNowLine = buildNowTimeLineElement(DAY_START_HOUR, DAY_END_HOUR, DAY_PX_PER_HOUR, true);
                  if (dNowLine) dCol.appendChild(dNowLine);
                }

                dBody.appendChild(dCol);
              });

              dayStickyTop.appendChild(dHead);
              if (hasAnyDayAllDay) dayStickyTop.appendChild(dAllDayRow);
              dWrap.appendChild(dayStickyTop);
              dWrap.appendChild(dBody);
              el.dayApptsList.appendChild(dWrap);
              ensureNowTimeLineInterval();
              scrollTimelineToSmartPosition(
                dWrap,
                dayDates,
                state.agendaAvailabilityRules,
                DAY_PX_PER_HOUR,
                'day:' + firstDayIso + ':' + dayDates.length + ':' + timeScale + ':' + DAY_START_HOUR,
                prevDayScroll,
                DAY_START_HOUR
              );
              renderAgendaMiniCalendar();
              var activeSummaryIso = state.agendaCursorIso || firstDayIso;
              renderAgendaSideSummary(
                activeSummaryIso,
                dAppts.filter(function (a) { return a.dateIso === activeSummaryIso; }),
                dTasksByDate[activeSummaryIso] || [],
                state.agendaBlockOverrides,
                state.agendaAvailabilityRules
              );
            },
            {
              force: force,
              revealEl: el.dayApptsList,
              isStale: isStaleAgenda,
              onLoading: function () {
                renderAgendaSkeleton(el.dayApptsList, 'day');
              }
            }
          );
          return;
        }

        var qs = new URLSearchParams();
        if (el.filterStatus.value) qs.set('status', el.filterStatus.value);
        var fromIso = getDateIso(el.filterFrom);
        var toIso = getDateIso(el.filterTo);
        if (fromIso) qs.set('from', fromIso);
        if (toIso) qs.set('to', toIso);

        var blockFromIso = fromIso || todayIso;
        var blockToIso = toIso || addDaysIso(blockFromIso, 45);
        var listYears = [Number(blockFromIso.slice(0, 4)), Number(blockToIso.slice(0, 4))];
        if (listYears.some(function (yr) { return !Array.isArray(state.holidaysByYear[yr]); })) {
          await ensureHolidaysLoadedForYears(listYears, false).catch(function () {});
          if (isStaleAgenda()) return;
        }

        function renderListAgendaResults(rawAppts, listOverrides, listRules) {
          var statusFilterVal = el.filterStatus ? el.filterStatus.value : '';
          var filteredByStatus = statusFilterVal
            ? (rawAppts || []).filter(function (a) { return a && a.status === statusFilterVal; })
            : (rawAppts || []);
          var listFiltered = filterAgendaAppointments(filteredByStatus);
          state.agendaBlockOverrides = listOverrides || [];
          var showListBlocks = !statusFilterVal;
          var listBlocks = showListBlocks
            ? state.agendaBlockOverrides.filter(function (ov) { return ov && ov.type === 'BLOCK'; })
            : [];
          var listBlockedHolidays = [];
          if (showListBlocks) {
            Object.keys(state.holidaysByDate || {}).sort().forEach(function (hIso) {
              if (hIso < blockFromIso || hIso > blockToIso) return;
              var h = state.holidaysByDate[hIso];
              if (h && !h.isOpen) listBlockedHolidays.push(h);
            });
          }

          el.apptsList.removeAttribute('aria-busy');
          el.apptsList.textContent = '';

          if (listFiltered.length === 0 && listBlocks.length === 0 && listBlockedHolidays.length === 0) {
            el.apptsList.appendChild(
              createEmptyState(
                'Nenhuma consulta encontrada para este filtro.',
                'Ajuste os filtros ou crie um novo agendamento para este período.',
                null,
                null,
                'calendar'
              )
            );
            renderAgendaMiniCalendar();
            return;
          }

          if (listBlocks.length > 0 || listBlockedHolidays.length > 0) {
            var blocksWrap = document.createElement('div');
            blocksWrap.className = 'list';
            blocksWrap.setAttribute('data-agenda-layer', 'block');
            blocksWrap.style.marginBottom = listFiltered.length > 0 ? '14px' : '0';
            listBlockedHolidays.forEach(function (h) {
              blocksWrap.appendChild(buildListBlockRow(h, true));
            });
            listBlocks.forEach(function (ov) {
              blocksWrap.appendChild(buildListBlockRow(ov, false));
            });
            el.apptsList.appendChild(blocksWrap);
          }

          if (listFiltered.length > 0) {
            el.apptsList.appendChild(createApptGridHeader(true));
            listFiltered.forEach(function (appt) {
              el.apptsList.appendChild(buildAppointmentRow(appt, {
                showDate: true,
                enableContextMenu: true,
                onRefresh: loadAgenda
              }));
            });
          }
          renderAgendaMiniCalendar();
          var listSummaryIso = state.agendaCursorIso || todayIso;
          renderAgendaSideSummary(
            listSummaryIso,
            listFiltered.filter(function (a) { return a.dateIso === listSummaryIso; }),
            [],
            state.agendaBlockOverrides,
            listRules || state.agendaAvailabilityRules
          );
        }

        if (fromIso && toIso) {
          await loadAgendaWindowRange(
            fromIso,
            toIso,
            function (winData) {
              renderListAgendaResults((winData && winData.appointments) || [], (winData && winData.overrides) || [], (winData && winData.rules) || []);
            },
            {
              force: force,
              revealEl: el.apptsList,
              revealStagger: '.item-card',
              isStale: isStaleAgenda,
              onLoading: function () {
                renderAgendaSkeleton(el.apptsList, 'list');
              }
            }
          );
          return;
        }

        var listUrl = '/api/panel/appointments?' + qs.toString();
        var listAvailUrl = '/api/panel/availability?' + new URLSearchParams({ from: blockFromIso, to: blockToIso }).toString();
        await swrFetchAll(
          [listUrl, listAvailUrl],
          function (lResults) {
            var listData = lResults[0] || {};
            var listAvail = lResults[1] || {};
            renderListAgendaResults((listData && listData.appointments) || [], (listAvail && listAvail.overrides) || [], (listAvail && listAvail.rules) || []);
          },
          {
            force: force,
            revealEl: el.apptsList,
            revealStagger: '.item-card',
            isStale: isStaleAgenda,
            onLoading: function () {
              renderAgendaSkeleton(el.apptsList, 'list');
            }
          }
        );
      }

      /* ---------- Tab: Pedidos de Agendamento ---------- */
      async function loadBookingRequests(forceRefresh, opts) {
        var isSilent = Boolean(opts && opts.silent);
        var reqSeq = ++state.requestsLoadSeq;
        await swrFetch(
          '/api/panel/booking-requests',
          function (data) {
            state.requests = (data && data.requests) || [];
            updatePendingBadges(state.requests.length);

            var prevScrollTop = isSilent && el.requestsList ? el.requestsList.scrollTop : 0;
            el.requestsList.textContent = '';
            if (state.requests.length === 0) {
              el.requestsList.appendChild(
                createEmptyState(
                  'Nenhum pedido de agendamento pendente no momento.',
                  'Quando um paciente solicitar horário pelo link público, o pedido aparecerá aqui.',
                  null,
                  null,
                  'inbox'
                )
              );
              return;
            }

            var reqFrag = document.createDocumentFragment();
            state.requests.forEach(function (appt) {
              var reqRow = buildAppointmentRow(appt, {
                showDate: true,
                mode: 'request',
                onRefresh: async function (actionRes, actionKind) {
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
                  if (window.VernaMotion && typeof window.VernaMotion.collapseAndRemove === 'function' && reqRow) {
                    await window.VernaMotion.collapseAndRemove(reqRow, { keepInDom: true });
                  }
                  await loadBookingRequests(true);
                }
              });
              reqFrag.appendChild(reqRow);
            });
            el.requestsList.textContent = '';
            el.requestsList.appendChild(reqFrag);
            if (isSilent && prevScrollTop > 0) el.requestsList.scrollTop = prevScrollTop;
          },
          {
            force: forceRefresh === true,
            alwaysReveal: forceRefresh === true && !isSilent,
            revealEl: isSilent ? null : el.requestsList,
            revealStagger: null,
            isStale: function () { return reqSeq !== state.requestsLoadSeq; },
            onLoading: function () {
              if (!isSilent && el.requestsList && !el.requestsList.querySelector('.appt-row, .item-card')) {
                renderCardListSkeleton(el.requestsList, 3);
              }
            }
          }
        );
      }

      /* ---------- Tab: Horários e Bloqueios ---------- */
      function updateRulesDirtyBadge() {
        el.rulesDirtyBadge.classList.toggle('hidden', !state.rulesDirty);
      }

      function renderAvailabilityEditor(opts) {
        var animOpts = opts || {};
        updateRulesDirtyBadge();
        el.ovDate.dataset.minIso = getLocalTodayIso();
        el.weeklyEditor.textContent = '';

        var animatedDayBox = null;
        WEEKDAYS.forEach(function (wd) {
          var dayRules = state.rules.filter(function (r) { return r.dayOfWeek === wd.day; });
          var hasActiveRules = dayRules.some(function (r) { return r.isActive !== false; });
          var box = document.createElement('div');
          box.className = 'day-block' + (!hasActiveRules ? ' inactive' : '');
          box.setAttribute('data-weekday', String(wd.day));
          if (animOpts.animateDay === wd.day) {
            animatedDayBox = box;
          }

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
            renderAvailabilityEditor({ animateDay: wd.day });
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
            renderAvailabilityEditor({ animateDay: wd.day, insertedShiftDay: wd.day });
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

              function createShiftAmPmSelect(ariaLabel) {
                var sel = document.createElement('select');
                sel.className = 'time-ampm-select' + (getTimeFormat() === '12h' ? '' : ' hidden');
                sel.setAttribute('aria-label', ariaLabel);
                var optAm = document.createElement('option');
                optAm.value = 'AM';
                optAm.textContent = 'AM';
                var optPm = document.createElement('option');
                optPm.value = 'PM';
                optPm.textContent = 'PM';
                sel.appendChild(optAm);
                sel.appendChild(optPm);
                return sel;
              }

              var startWrap = document.createElement('div');
              startWrap.className = 'time-control';
              var startInput = document.createElement('input');
              startInput.type = 'text';
              startInput.className = 'time-input';
              startInput.inputMode = 'numeric';
              startInput.maxLength = 5;
              startInput.autocomplete = 'off';
              var startAmPm = createShiftAmPmSelect('Período inicial AM ou PM');
              startWrap.appendChild(startInput);
              startWrap.appendChild(startAmPm);
              attachFlexibleTimeInput(startInput, startAmPm, function (parsedStart) {
                if (parsedStart) {
                  rule.startTime = parsedStart;
                }
                state.rulesDirty = true;
                updateRulesDirtyBadge();
              });
              setTimeInputValue(startInput, rule.startTime);

              var sep = document.createElement('span');
              sep.textContent = 'até';

              var endWrap = document.createElement('div');
              endWrap.className = 'time-control';
              var endInput = document.createElement('input');
              endInput.type = 'text';
              endInput.className = 'time-input';
              endInput.inputMode = 'numeric';
              endInput.maxLength = 5;
              endInput.autocomplete = 'off';
              var endAmPm = createShiftAmPmSelect('Período final AM ou PM');
              endWrap.appendChild(endInput);
              endWrap.appendChild(endAmPm);
              attachFlexibleTimeInput(endInput, endAmPm, function (parsedEnd) {
                if (parsedEnd) {
                  rule.endTime = parsedEnd;
                }
                state.rulesDirty = true;
                updateRulesDirtyBadge();
              });
              setTimeInputValue(endInput, rule.endTime);

              var rmBtn = createIconRemoveButton('Remover turno');
              rmBtn.addEventListener('click', async function () {
                var idx = state.rules.indexOf(rule);
                if (idx >= 0) {
                  rmBtn.disabled = true;
                  if (window.VernaMotion && typeof window.VernaMotion.collapseAndRemove === 'function') {
                    await window.VernaMotion.collapseAndRemove(row, { keepInDom: true });
                  }
                  state.rules.splice(idx, 1);
                  state.rulesDirty = true;
                  renderAvailabilityEditor({ animateDay: wd.day });
                }
              });

              row.appendChild(startWrap);
              row.appendChild(sep);
              row.appendChild(endWrap);
              row.appendChild(rmBtn);
              box.appendChild(row);
            });
          }

          el.weeklyEditor.appendChild(box);
          if (window.VernaMotion && typeof window.VernaMotion.autoAnimateList === 'function') {
            window.VernaMotion.autoAnimateList(box, { itemSelector: '.shift-row', maxBatch: 2 });
          }
        });

        if (animatedDayBox) {
          if (animOpts.insertedShiftDay != null && window.VernaMotion && typeof window.VernaMotion.animateInsert === 'function') {
            var shiftRows = animatedDayBox.querySelectorAll('.shift-row');
            var newestShift = shiftRows.length > 0 ? shiftRows[shiftRows.length - 1] : null;
            if (newestShift) {
              window.VernaMotion.animateInsert(newestShift);
            }
          } else if (window.VernaMotion && typeof window.VernaMotion.animateDayBlockToggle === 'function') {
            window.VernaMotion.animateDayBlockToggle(animatedDayBox);
          }
        }

        el.overridesList.textContent = '';
        if (window.VernaMotion && typeof window.VernaMotion.autoAnimateList === 'function') {
          window.VernaMotion.autoAnimateList(el.overridesList, { itemSelector: '.item-card', maxBatch: 3 });
        }
        if (state.overrides.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'empty';
          empty.textContent = 'Nenhum bloqueio ou abertura extra futura cadastrada.';
          el.overridesList.appendChild(empty);
          if (animOpts.animateOverrides) {
            animateSectionEnter(el.overridesList, null, { force: true });
          }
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
            ? formatTimeRangeDisplay(ov.startTime, ov.endTime, ' – ')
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
              await persistOverrides(nextOverrides, 'Bloqueio/abertura removido com sucesso.', card);
            } finally {
              rmBtn.disabled = false;
            }
          });

          card.appendChild(main);
          card.appendChild(rmBtn);
          el.overridesList.appendChild(card);
        });
        if (animOpts.animateOverrides) {
          if (animOpts.insertedOverride && window.VernaMotion && typeof window.VernaMotion.animateInsert === 'function' && el.overridesList.lastElementChild) {
            window.VernaMotion.animateInsert(el.overridesList.lastElementChild);
          } else {
            animateSectionEnter(el.overridesList, '.item-card', { force: true });
          }
        }
      }

      async function persistOverrides(nextOverrides, successMessage, removingCardEl) {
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
          if (removingCardEl && window.VernaMotion && typeof window.VernaMotion.collapseAndRemove === 'function') {
            await window.VernaMotion.collapseAndRemove(removingCardEl, { keepInDom: true });
          }
          state.savedRules = cloneList(data.rules || []);
          if (!state.rulesDirty) {
            state.rules = cloneList(data.rules || []);
          }
          state.savedOverrides = cloneList(data.overrides || []);
          state.overrides = cloneList(data.overrides || []);
          renderAvailabilityEditor({ animateOverrides: true, insertedOverride: !removingCardEl });
          ensureHolidaysLoadedForYears(Object.keys(state.holidaysByYear).map(Number), true).then(function () {
            if (state.activeTab === 'availability') {
              renderHolidaysList(state.holidaysByYear[Number(el.holidaysYearSelect ? el.holidaysYearSelect.value : 0)] || []);
            }
          }).catch(function () {});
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

      function computeDefaultHolidayYears() {
        var baseYear = Number((getLocalTodayIso() || '').slice(0, 4)) || new Date().getFullYear();
        return [baseYear, baseYear + 1];
      }

      function syncHolidaysYearOptions(availableYears, preferredYear) {
        if (!el.holidaysYearSelect) return;
        var defaults = computeDefaultHolidayYears();
        var merged = defaults.concat(state.holidayAvailableYears || []).concat(availableYears || []);
        var unique = [];
        merged.forEach(function (y) {
          var yr = Number(y);
          if (Number.isInteger(yr) && yr >= 2000 && yr <= 2100 && unique.indexOf(yr) === -1) {
            unique.push(yr);
          }
        });
        unique.sort(function (a, b) { return a - b; });

        var currentValues = Array.from(el.holidaysYearSelect.options || []).map(function (o) {
          return Number(o.value);
        });
        var prevVal = Number(el.holidaysYearSelect.value);
        var changed = currentValues.length !== unique.length || currentValues.some(function (v, idx) {
          return v !== unique[idx];
        });

        if (changed) {
          el.holidaysYearSelect.textContent = '';
          unique.forEach(function (y) {
            var opt = document.createElement('option');
            opt.value = String(y);
            opt.textContent = String(y);
            el.holidaysYearSelect.appendChild(opt);
          });
        }

        var desired = Number(preferredYear) || (unique.indexOf(prevVal) !== -1 ? prevVal : defaults[0]);
        if (unique.indexOf(desired) === -1) desired = defaults[0];
        el.holidaysYearSelect.value = String(desired);
      }

      function renderHolidaysSummary(holidays) {
        if (!el.holidaysSummary) return;
        el.holidaysSummary.textContent = '';
        if (!holidays || holidays.length === 0) {
          el.holidaysSummary.classList.add('hidden');
          return;
        }
        var openCount = 0;
        var blockedCount = 0;
        var pastCount = 0;
        holidays.forEach(function (h) {
          if (h.isPast) pastCount += 1;
          else if (h.isOpen) openCount += 1;
          else blockedCount += 1;
        });

        var totalSpan = document.createElement('span');
        totalSpan.className = 'badge';
        totalSpan.textContent = holidays.length + ' feriados no ano';
        el.holidaysSummary.appendChild(totalSpan);

        var blockedSpan = document.createElement('span');
        blockedSpan.className = 'holiday-status-pill is-blocked';
        blockedSpan.textContent = blockedCount + (blockedCount === 1 ? ' bloqueado' : ' bloqueados');
        el.holidaysSummary.appendChild(blockedSpan);

        var openSpan = document.createElement('span');
        openSpan.className = 'holiday-status-pill is-open';
        openSpan.textContent = openCount + (openCount === 1 ? ' aberto para atendimento' : ' abertos para atendimento');
        el.holidaysSummary.appendChild(openSpan);

        if (pastCount > 0) {
          var pastSpan = document.createElement('span');
          pastSpan.className = 'holiday-status-pill is-past';
          pastSpan.textContent = pastCount + (pastCount === 1 ? ' passado' : ' passados');
          el.holidaysSummary.appendChild(pastSpan);
        }

        el.holidaysSummary.classList.remove('hidden');
      }

      function renderHolidaysList(holidays) {
        if (!el.holidaysList) return;
        renderHolidaysSummary(holidays);
        el.holidaysList.textContent = '';
        if (!holidays || holidays.length === 0) {
          el.holidaysList.appendChild(
            createEmptyState('Nenhum feriado encontrado', 'Tente atualizar a lista para este ano.')
          );
          return;
        }

        holidays.forEach(function (h) {
          var card = document.createElement('div');
          card.className = 'item-card holiday-card ' + (h.isPast ? 'is-past' : (h.isOpen ? 'is-open' : 'is-blocked'));

          var main = document.createElement('div');
          main.className = 'item-main';

          var title = document.createElement('div');
          title.className = 'item-title';

          var dateText = document.createElement('strong');
          dateText.textContent = formatDateBr(h.date) + ' — ' + h.name;
          title.appendChild(dateText);

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          var statusText = h.isPast
            ? 'Passado'
            : (h.isOpen
              ? (h.customStartTime && h.customEndTime
                ? 'Aberto (' + formatTimeDisplay(h.customStartTime) + '–' + formatTimeDisplay(h.customEndTime) + ')'
                : 'Aberto para atendimento')
              : 'Bloqueado');
          meta.textContent = (h.weekday ? h.weekday + ' • ' : '') + statusText;

          main.appendChild(title);
          main.appendChild(meta);
          card.appendChild(main);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          if (h.isPast) {
            var pastBadge = document.createElement('span');
            pastBadge.className = 'holiday-status-pill is-past';
            pastBadge.textContent = 'Passado';
            actions.appendChild(pastBadge);
          } else {
            var actionBtn = document.createElement('button');
            actionBtn.type = 'button';
            actionBtn.className = h.isOpen ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
            actionBtn.textContent = h.isOpen ? 'Voltar para bloqueado' : 'Abrir para atendimento';
            actionBtn.disabled = Boolean(state.holidayTogglePending[h.date]);
            actionBtn.addEventListener('click', async function () {
              actionBtn.disabled = true;
              await toggleHolidayOpenState(h, !h.isOpen);
            });
            actions.appendChild(actionBtn);
          }
          card.appendChild(actions);

          el.holidaysList.appendChild(card);
        });
      }

      async function loadHolidays(forceRefresh) {
        syncHolidaysYearOptions(state.holidayAvailableYears);
        var yearVal = el.holidaysYearSelect ? Number(el.holidaysYearSelect.value) : computeDefaultHolidayYears()[0];
        var skHandle = (!Array.isArray(state.holidaysByYear[yearVal]) && el.holidaysList)
          ? scheduleSmartSkeleton(el.holidaysList, function () {
              renderCardListSkeleton(el.holidaysList, 4);
            }, SKELETON_DELAY_MS)
          : null;
        try {
          await ensureHolidaysLoadedForYears([yearVal], forceRefresh !== false);
          if (skHandle) skHandle.cancel();
          if (skHandle && skHandle.wasShown()) {
            await skHandle.waitMinDisplay(SKELETON_MIN_SHOW_MS);
          }
          syncHolidaysYearOptions(state.holidayAvailableYears, yearVal);
          renderHolidaysList(state.holidaysByYear[yearVal] || []);
          if (skHandle && skHandle.wasShown() && el.holidaysList) {
            triggerContentReveal(el.holidaysList, '.holiday-card, .item-card');
          }
        } finally {
          if (skHandle) skHandle.cancel();
        }
      }

      async function loadAvailability(forceRefresh) {
        var reqSeq = ++state.availabilityLoadSeq;
        loadInsightForScope('occupancy', { force: forceRefresh === true, silent: !forceRefresh }).catch(function () {});
        await swrFetch(
          '/api/panel/availability',
          function (data) {
            state.savedRules = cloneList((data && data.rules) || []);
            state.rules = cloneList((data && data.rules) || []);
            state.savedOverrides = cloneList((data && data.overrides) || []);
            state.overrides = cloneList((data && data.overrides) || []);
            state.rulesDirty = false;
            renderAvailabilityEditor();
          },
          {
            force: forceRefresh === true,
            revealEl: el.weeklyEditor,
            revealStagger: null,
            isStale: function () { return reqSeq !== state.availabilityLoadSeq; },
            onLoading: function () {
              if (el.weeklyEditor) renderCardListSkeleton(el.weeklyEditor, 5);
            }
          }
        );
        await loadHolidays(true).catch(function () {});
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
        var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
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
        if (!birthIso || !/^\d{4}-\d{2}-\d{2}$/.test(birthIso)) return null;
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

      function getVisiblePatientCols() {
        return PATIENT_COLS.filter(function (c) {
          return !state.patientCols || state.patientCols[c.key] !== false;
        });
      }

      function renderPatientsTable(patients) {
        var list = patients || state.patients || [];
        var activeCols = getVisiblePatientCols();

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

        if (el.patientsScrollWrap) {
          el.patientsScrollWrap.classList.remove('is-loading');
          el.patientsScrollWrap.classList.toggle('hidden', list.length === 0);
        }
        if (list.length === 0) {
          el.patientsTbody.textContent = '';
          el.patientsEmpty.classList.remove('hidden');
          return;
        }
        el.patientsEmpty.classList.add('hidden');
        var patientsFrag = document.createDocumentFragment();

        list.forEach(function (p) {
          var tr = document.createElement('tr');
          tr.setAttribute('aria-expanded', 'false');
          tr.addEventListener('click', function () {
            if (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) {
              var nextExpanded = !tr.classList.contains('is-expanded');
              tr.classList.toggle('is-expanded', nextExpanded);
              tr.setAttribute('aria-expanded', nextExpanded ? 'true' : 'false');
              return;
            }
            openPatientProfile(p.id).catch(function (e) { showAlert(e.message, 'error'); });
          });

          var tdPatient = document.createElement('td');
          tdPatient.className = 'pt-cell-main';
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
          nameStrong.className = 'privacy-blur';
          nameStrong.style.fontWeight = '700';
          nameStrong.textContent = p.name;
          nameWrap.appendChild(nameStrong);
          if (p.socialName) {
            var sn = document.createElement('div');
            sn.className = 'item-meta privacy-blur';
            sn.style.fontSize = '0.76rem';
            sn.textContent = 'Nome social: ' + p.socialName;
            nameWrap.appendChild(sn);
          }
          if (p.activePackage) {
            var pkgSpan = document.createElement('span');
            pkgSpan.className = 'pkg-progress';
            pkgSpan.style.marginTop = '4px';
            pkgSpan.textContent = 'Pacote ' + p.activePackage.usedSessions + '/' + p.activePackage.totalSessions;
            nameWrap.appendChild(pkgSpan);
          }

          var mobileHeadRight = document.createElement('div');
          mobileHeadRight.className = 'pt-mobile-head-right';
          var mStatusBadge = document.createElement('span');
          mStatusBadge.className = p.status === 'INACTIVE' ? 'status-pill' : 'status-pill status-CONFIRMED';
          mStatusBadge.textContent = p.status === 'INACTIVE' ? 'Inativo' : 'Ativo';
          var chevSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          chevSvg.setAttribute('class', 'pt-accordion-chevron');
          chevSvg.setAttribute('width', '16');
          chevSvg.setAttribute('height', '16');
          chevSvg.setAttribute('viewBox', '0 0 24 24');
          chevSvg.setAttribute('fill', 'none');
          chevSvg.setAttribute('stroke', 'currentColor');
          chevSvg.setAttribute('stroke-width', '1.75');
          chevSvg.setAttribute('stroke-linecap', 'round');
          chevSvg.setAttribute('stroke-linejoin', 'round');
          chevSvg.setAttribute('aria-hidden', 'true');
          var chevPoly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
          chevPoly.setAttribute('points', '6 9 12 15 18 9');
          chevSvg.appendChild(chevPoly);
          mobileHeadRight.appendChild(mStatusBadge);
          mobileHeadRight.appendChild(chevSvg);

          cell.appendChild(av);
          cell.appendChild(nameWrap);
          cell.appendChild(mobileHeadRight);
          tdPatient.appendChild(cell);
          tr.appendChild(tdPatient);

          var accMobileRows = [];
          activeCols.forEach(function (c) {
            var td = document.createElement('td');
            td.setAttribute('data-col-label', c.label);
            if (c.key === 'status') {
              td.className = 'pt-cell-status';
              var stBadge = document.createElement('span');
              stBadge.className = p.status === 'INACTIVE' ? 'status-pill' : 'status-pill status-CONFIRMED';
              stBadge.textContent = p.status === 'INACTIVE' ? 'Inativo' : 'Ativo';
              td.appendChild(stBadge);
            } else if (c.key === 'age') {
              td.className = 'pt-cell-field';
              td.textContent = formatAgeLabel(p.birthDate);
            } else if (c.key === 'email') {
              td.className = 'pt-cell-field privacy-blur';
              td.textContent = p.email || '—';
            } else if (c.key === 'phone') {
              td.className = 'pt-cell-field privacy-blur';
              td.textContent = formatBrPhone(extractBrPhoneDigits(p.phone));
              td.style.whiteSpace = 'nowrap';
            } else if (c.key === 'group') {
              td.className = 'pt-cell-field';
              td.textContent = GROUP_LABELS[p.patientGroup] || 'Adulto';
            } else if (c.key === 'tags') {
              td.className = 'pt-cell-field';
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
              td.className = 'pt-cell-field';
              var count = typeof p.sessionsCount === 'number' ? p.sessionsCount : (p.appointmentsCount || 0);
              td.textContent = String(count);
              td.style.fontWeight = '700';
            } else if (c.key === 'plan') {
              td.className = 'pt-cell-field';
              td.textContent = PLAN_LABELS[p.billingPlan] || 'Por sessão';
            }
            tr.appendChild(td);

            if (c.key !== 'status') {
              var accRow = document.createElement('div');
              accRow.className = 'pt-acc-row';
              var accLbl = document.createElement('span');
              accLbl.className = 'pt-acc-label';
              accLbl.textContent = c.label;
              var accVal = document.createElement('span');
              accVal.className = (c.key === 'email' || c.key === 'phone') ? 'privacy-blur' : '';
              if (c.key === 'tags') {
                var accTags = Array.isArray(p.tags) ? p.tags : [];
                if (accTags.length === 0) {
                  accVal.textContent = '—';
                } else {
                  var accTagRow = document.createElement('div');
                  accTagRow.className = 'tag-chips-row';
                  accTagRow.style.justifyContent = 'flex-end';
                  accTags.slice(0, 3).forEach(function (t) {
                    var aChip = document.createElement('span');
                    aChip.className = 'tag-chip';
                    aChip.textContent = t;
                    accTagRow.appendChild(aChip);
                  });
                  if (accTags.length > 3) {
                    var aMore = document.createElement('span');
                    aMore.className = 'item-meta';
                    aMore.textContent = '+' + (accTags.length - 3);
                    accTagRow.appendChild(aMore);
                  }
                  accVal.appendChild(accTagRow);
                }
              } else {
                accVal.textContent = td.textContent;
                if (c.key === 'phone') accVal.style.whiteSpace = 'nowrap';
                if (c.key === 'sessions') accVal.style.fontWeight = '700';
              }
              accRow.appendChild(accLbl);
              accRow.appendChild(accVal);
              accMobileRows.push(accRow);
            }
          });

          var tdMobileAcc = document.createElement('td');
          tdMobileAcc.className = 'pt-mobile-accordion-cell';
          var accInner = document.createElement('div');
          accInner.className = 'pt-accordion-inner';
          if (accMobileRows.length > 0) {
            var accDetails = document.createElement('div');
            accDetails.className = 'pt-acc-details';
            accMobileRows.forEach(function (rNode) { accDetails.appendChild(rNode); });
            accInner.appendChild(accDetails);
          }
          var mobileActionWrap = document.createElement('div');
          mobileActionWrap.className = 'pt-cell-mobile-action';
          var openProfileBtn = document.createElement('button');
          openProfileBtn.type = 'button';
          openProfileBtn.className = 'btn btn-primary btn-sm pt-open-profile-btn';
          openProfileBtn.textContent = 'Abrir ficha';
          openProfileBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            openPatientProfile(p.id).catch(function (e) { showAlert(e.message, 'error'); });
          });
          mobileActionWrap.appendChild(openProfileBtn);
          accInner.appendChild(mobileActionWrap);
          tdMobileAcc.appendChild(accInner);
          tr.appendChild(tdMobileAcc);

          patientsFrag.appendChild(tr);
        });
        el.patientsTbody.textContent = '';
        el.patientsTbody.appendChild(patientsFrag);
      }

      function renderPatientsPagination(pagination) {
        if (!el.patientsPagination) return;
        if (!pagination || pagination.totalPages <= 1) {
          el.patientsPagination.classList.add('hidden');
          return;
        }
        el.patientsPagination.classList.remove('hidden');
        if (el.patientsPageInfo) {
          el.patientsPageInfo.textContent =
            'Página ' + pagination.page + ' de ' + pagination.totalPages + ' (' + pagination.total + ' no total)';
        }
        if (el.patientsPrevPage) el.patientsPrevPage.disabled = !pagination.hasPrevPage;
        if (el.patientsNextPage) el.patientsNextPage.disabled = !pagination.hasNextPage;
      }

      async function loadPatients(queryText, forceRefresh, animateChange) {
        var reqSeq = ++state.patientsLoadSeq;
        var params = new URLSearchParams();
        var q = queryText !== undefined ? queryText : el.patientSearch.value.trim();
        var st = el.patientFilterStatus.value;
        var grp = el.patientFilterGroup.value;
        if (q) params.set('q', q);
        if (st) params.set('status', st);
        if (grp) params.set('group', grp);
        params.set('page', String(state.patientsPage || 1));
        params.set('pageSize', String(state.patientsPageSize || 50));
        var qs = params.toString();
        try {
          await swrFetch(
            '/api/panel/patients' + (qs ? '?' + qs : ''),
            function (data) {
              state.patients = (data && data.patients) || [];
              state.patientsPagination = (data && data.pagination) || null;
              var totalCount =
                state.patientsPagination && typeof state.patientsPagination.total === 'number'
                  ? state.patientsPagination.total
                  : state.patients.length;
              el.patientsTotalBadge.textContent = totalCount + (totalCount === 1 ? ' paciente' : ' pacientes');
              syncPatientColsCheckboxes();
              renderPatientsTable(state.patients);
              renderPatientsPagination(state.patientsPagination);
            },
            {
              force: forceRefresh === true,
              alwaysReveal: Boolean(animateChange),
              revealEl: el.patientsScrollWrap,
              revealStagger: null,
              isStale: function () { return reqSeq !== state.patientsLoadSeq; },
              onLoading: function () {
                if (el.patientsTbody && el.patientsTbody.querySelector('tr:not(.skeleton-table-row)')) {
                  return;
                }
                if (el.patientsEmpty) el.patientsEmpty.classList.add('hidden');
                if (el.patientsPagination) el.patientsPagination.classList.add('hidden');
                if (el.patientsScrollWrap) {
                  el.patientsScrollWrap.classList.remove('hidden');
                  el.patientsScrollWrap.classList.add('is-loading');
                }
                renderPatientsTableSkeleton(5);
              }
            }
          );
        } finally {
          if (reqSeq === state.patientsLoadSeq && el.patientsScrollWrap) {
            el.patientsScrollWrap.classList.remove('is-loading');
          }
        }
      }

      function switchPatientProfilePane(pane) {
        var prevPane = state.pfPane;
        state.pfPane = pane;
        var panes = ['personal', 'address', 'guardian', 'extra', 'sessions', 'records', 'documents'];
        // Pass 1: immediately hide every inactive patient pane & cancel pending animations
        panes.forEach(function (name) {
          var paneEl = document.getElementById('pf-pane-' + name);
          var navEl = document.getElementById('pf-nav-' + name);
          if (paneEl && name !== pane) {
            if (paneEl._enterTimer) {
              clearTimeout(paneEl._enterTimer);
              paneEl._enterTimer = null;
            }
            paneEl.classList.remove('ui-enter', 'content-enter-active', 'content-reveal');
            paneEl.classList.add('hidden');
            paneEl.setAttribute('aria-hidden', 'true');
          }
          if (navEl) navEl.classList.toggle('active', name === pane);
        });
        // Pass 2: reveal exclusively the target patient pane
        var activePfPaneEl = document.getElementById('pf-pane-' + pane);
        if (activePfPaneEl) {
          activePfPaneEl.classList.remove('hidden');
          activePfPaneEl.setAttribute('aria-hidden', 'false');
        }
        var hideFormActions = pane === 'sessions' || pane === 'records' || pane === 'documents';
        el.pfActionsBar.classList.toggle('hidden', hideFormActions);
        el.pfSaveTopBtn.classList.toggle('hidden', hideFormActions);
        if (prevPane !== pane) {
          if (window.VernaMotion && typeof window.VernaMotion.markNavigation === 'function') {
            window.VernaMotion.markNavigation('pf:' + pane);
          }
          if (activePfPaneEl) animateSectionEnter(activePfPaneEl, null, { interrupt: true });
        }
        if (window.VernaMotion && typeof window.VernaMotion.syncSegmentedControls === 'function') {
          window.VernaMotion.syncSegmentedControls(false);
        }
        if (pane === 'records' && state.currentPatientId) {
          Promise.all([loadPatientEvolutions(), loadEvolutionTemplates()])
            .catch(function (e) { showAlert(e.message, 'error'); });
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
        var digits = String(el.pfZip.value || '').replace(/\D/g, '');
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
        if (el.pfIntakeLinkBtn) el.pfIntakeLinkBtn.classList.add('hidden');
        el.pfExportBtn.classList.add('hidden');
        if (el.pfFinRespCpf) el.pfFinRespCpf.value = '';
        state.currentPatientPackages = [];
        renderPatientPackages();
        el.pfSaveTopBtn.textContent = 'Cadastrar paciente';
        el.pfSaveBtn.textContent = 'Cadastrar paciente';
        el.pfStatus.value = 'ACTIVE';
        el.pfGroup.value = 'ADULT';
        el.pfPlan.value = 'PER_SESSION';
        el.pfSendReminders.checked = true;
        if (el.pfWaitingList) el.pfWaitingList.checked = false;
        if (el.pfWaitingListPref) el.pfWaitingListPref.value = '';
        if (el.pfWaitingListPrefWrap) el.pfWaitingListPrefWrap.classList.add('hidden');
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
        if (el.pfIntakeLinkBtn) el.pfIntakeLinkBtn.classList.remove('hidden');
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
        if (el.pfFinRespCpf) el.pfFinRespCpf.value = formatCpf(p.financialResponsibleCpf || '');
        state.currentPatientPackages = Array.isArray(p.packages) ? p.packages : [];
        if (el.pfPkgError) showBoxError(el.pfPkgError, '');
        renderPatientPackages();

        el.pfMod.value = p.preferredModality || '';
        el.pfPlan.value = p.billingPlan || 'PER_SESSION';
        el.pfCustomPrice.value = formatCentsToInput(p.customSessionPriceCents);
        if (el.pfWaitingList) el.pfWaitingList.checked = Boolean(p.waitingList);
        if (el.pfWaitingListPref) el.pfWaitingListPref.value = p.waitingListPreference || '';
        if (el.pfWaitingListPrefWrap) el.pfWaitingListPrefWrap.classList.toggle('hidden', !p.waitingList);
        state.pfTags = Array.isArray(p.tags) ? p.tags.slice() : [];
        el.pfTagInput.value = '';
        renderProfileTags();
        updateProfileStatusBadge();

        el.pfNavSessions.classList.remove('hidden');
        el.pfNavRecords.classList.remove('hidden');
        el.pfNavDocuments.classList.remove('hidden');
        setRichFieldValue(el.recAnamnesis, p.anamnesisNotes || '');
        setRichFieldValue(el.recHistory, p.clinicalHistory || '');
        el.recAnamnesisMsg.className = 'alert';
        el.recAnamnesisMsg.textContent = '';
        el.recEvoFormBox.classList.add('hidden');
        state.editingEvolutionId = null;
        el.pdocError.className = 'alert alert-error';
        el.pdocError.textContent = '';
        el.pdocTitle.value = '';
        setRichFieldValue(el.pdocContent, '');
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
            el.pfSessionsList.appendChild(buildAppointmentRow(appt, {
              showDate: true,
              onRefresh: async function () {
                await openPatientProfile(p.id, 'sessions');
              }
            }));
          });
        }
        renderEvolutionAppointmentOptions();

        switchPatientProfilePane(initialPane || 'personal');
        switchTab('patient-form', true);
      }

      /* ---------- Prontuário & Documentos (CFP 06/2019) ---------- */
      function setRichFieldValue(textareaEl, rawValue) {
        if (!textareaEl) return;
        if (window.VernaEditor && typeof window.VernaEditor.setValue === 'function') {
          window.VernaEditor.setValue(textareaEl, rawValue || '');
        } else {
          textareaEl.value = rawValue || '';
        }
      }

      function getRichFieldValue(textareaEl) {
        if (!textareaEl) return '';
        if (window.VernaEditor && typeof window.VernaEditor.getValue === 'function') {
          return window.VernaEditor.getValue(textareaEl);
        }
        return (textareaEl.value || '').trim();
      }

      function focusRichField(textareaEl) {
        if (!textareaEl) return;
        if (window.VernaEditor && typeof window.VernaEditor.focus === 'function') {
          window.VernaEditor.focus(textareaEl);
        } else {
          textareaEl.focus();
        }
      }

      function renderRichContent(targetEl, rawValue) {
        if (!targetEl) return;
        targetEl.classList.add('rich-clinical-body');
        if (window.VernaEditor && typeof window.VernaEditor.setSafeHtml === 'function') {
          window.VernaEditor.setSafeHtml(targetEl, rawValue || '');
        } else {
          targetEl.textContent = rawValue || '';
        }
      }

      function insertTextAtCursor(textareaEl, text) {
        if (!textareaEl) return;
        if (window.VernaEditor && typeof window.VernaEditor.insertText === 'function' && window.VernaEditor.insertText(textareaEl, text)) {
          return;
        }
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
        var digits = String(raw || '').replace(/\D/g, '');
        return digits.length === 11 ? formatCpf(digits) : 'não informado';
      }

      function computeDocVarsPreview(body) {
        var p = state.currentPatientDetail || {};
        var prof = state.profile || {};
        var ageText = 'não informada';
        if (p.birthDate) {
          var ageNum = calcAgeYears(p.birthDate);
          if (ageNum !== null) ageText = ageNum === 1 ? '1 ano' : ageNum + ' anos';
        }
        var cleanCrp = (prof.crp || '').trim();
        var map = {
          paciente_nome: p.name || 'Paciente',
          paciente_cpf: formatCpfDocDisplay(p.cpf),
          paciente_idade: ageText,
          profissional_nome: prof.displayName || prof.name || 'Profissional',
          profissional_crp: cleanCrp,
          data_hoje: formatDateBr(getLocalTodayIso())
        };
        var out = String(body || '');
        if (!cleanCrp) {
          out = out
            .replace(/\s*\(\s*CRP\s*\{\{\s*profissional_crp\s*\}\}\s*\)/gi, '')
            .replace(/\s*[—–\-·|]\s*CRP\s*\{\{\s*profissional_crp\s*\}\}/gi, '')
            .replace(/\bCRP\s*:?\s*\{\{\s*profissional_crp\s*\}\}/gi, '');
        }
        return out.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, function (match, key) {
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
          opt.textContent = formatDateBr(appt.dateIso) + ' às ' + formatTimeDisplay(appt.time) + ' • ' + (STATUS_LABELS[appt.status] || appt.status);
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
          body.className = 'evo-content rich-clinical-body';
          renderRichContent(body, evo.content || '');

          main.appendChild(title);
          main.appendChild(body);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          var printEvoBtn = document.createElement('button');
          printEvoBtn.type = 'button';
          printEvoBtn.className = 'btn btn-secondary btn-sm';
          printEvoBtn.textContent = 'Imprimir';
          printEvoBtn.addEventListener('click', function () {
            openEvolutionPrintModal([evo], 'Evolução clínica');
          });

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

          actions.appendChild(printEvoBtn);
          actions.appendChild(editBtn);
          actions.appendChild(delBtn);

          card.appendChild(main);
          card.appendChild(actions);
          el.recEvoList.appendChild(card);
        });
      }

      function openEvolutionForm(evo, prefill) {
        showBoxError(el.recEvoError, '');
        renderEvolutionAppointmentOptions();
        if (evo) {
          state.editingEvolutionId = evo.id;
          el.recEvoFormTitle.textContent = 'Editar evolução clínica';
          setDateIso(el.recEvoDate, evo.sessionDate, false);
          el.recEvoAppt.value = evo.appointmentId || '';
          el.recEvoTitle.value = evo.title || '';
          setRichFieldValue(el.recEvoContent, evo.content || '');
        } else {
          state.editingEvolutionId = null;
          el.recEvoFormTitle.textContent = 'Nova evolução clínica';
          setDateIso(el.recEvoDate, (prefill && prefill.sessionDate) || getLocalTodayIso(), false);
          el.recEvoAppt.value = (prefill && prefill.appointmentId) || '';
          el.recEvoTitle.value = (prefill && prefill.title) || '';
          setRichFieldValue(el.recEvoContent, (prefill && prefill.content) || '');
        }
        el.recEvoFormBox.classList.remove('hidden');
        focusRichField(el.recEvoContent);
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
        await swrFetch(
          '/api/panel/document-templates',
          function (data) {
            state.docTemplates = (data && data.templates) || [];
            state.docTemplatesLoaded = true;
            renderDocumentTemplatesList();
          },
          {
            force: Boolean(forceReload),
            onLoading: function () {
              renderCardListSkeleton(el.docTplList, 3);
            }
          }
        );
      }

      function renderDocumentTemplatesList() {
        el.docTplList.textContent = '';
        if (!state.docTemplates || state.docTemplates.length === 0) {
          el.docTplList.appendChild(
            createEmptyState(
              'Nenhum modelo cadastrado.',
              'Crie um modelo para gerar atestados, declarações e encaminhamentos rapidamente.',
              null,
              null,
              'file'
            )
          );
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
          meta.textContent = (tpl.body || '').replace(/\s+/g, ' ').slice(0, 140) + ((tpl.body || '').length > 140 ? '...' : '');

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
          setRichFieldValue(el.dtplBody, tpl.body || '');
        } else if (tpl && asDuplicate) {
          state.editingTemplateId = null;
          el.dtplModalTitle.textContent = 'Duplicar modelo de documento';
          el.dtplTitle.value = (tpl.title || 'Modelo') + ' (Cópia)';
          el.dtplCategory.value = tpl.category || 'OUTRO';
          setRichFieldValue(el.dtplBody, tpl.body || '');
        } else {
          state.editingTemplateId = null;
          el.dtplModalTitle.textContent = 'Novo modelo de documento';
          el.dtplTitle.value = '';
          el.dtplCategory.value = 'ATESTADO';
          setRichFieldValue(el.dtplBody, '');
        }
        openOverlay(el.docTemplateModal);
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

      /* ---------- Papel Timbrado Personalizável & Impressão A4 Unificada ---------- */
      var LETTERHEAD_ACCENT_MAP = {
        green: '#134a31',
        graphite: '#27272a',
        navy: '#1e3a5f'
      };
      state.letterhead = state.letterhead || null;
      state.lhFormLayout = 'classic';
      state.lhFormColor = 'green';
      state.lhFormFontSize = '11pt';
      state.lhFormScale = 'md';
      state.lhPreviewMode = 'doc';
      state.dvFontSizeOverride = null;
      state.dvCurrentDoc = null;
      state.dvIsDraft = false;

      function formatLetterheadPhoneContact(raw) {
        var input = String(raw || '').trim();
        if (!input) return '';
        function fmtSeg(seg) {
          var t = seg.trim();
          if (!t) return '';
          if (/[@/]/.test(t) || /[a-zA-Z]/.test(t)) {
            return t.replace(/(?:^|[\s(:])(?:\+?55)?(\d{10,11})(?!\d)/g, function (m, d) {
              var prefix = m.slice(0, m.length - d.length).replace(/\+?55$/, '');
              var formatted = d.length === 11
                ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7)
                : '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
              return prefix + formatted;
            });
          }
          var digits = t.replace(/\D/g, '');
          if ((digits.length === 12 || digits.length === 13) && digits.indexOf('55') === 0) {
            digits = digits.slice(2);
          }
          if (digits.length === 11) {
            return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 7) + '-' + digits.slice(7);
          }
          if (digits.length === 10) {
            return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 6) + '-' + digits.slice(6);
          }
          return t;
        }
        if (/[·|]/.test(input)) {
          var sep = input.indexOf('·') !== -1 ? ' · ' : ' | ';
          return input.split(/\s*[·|]\s*/).map(fmtSeg).filter(Boolean).join(sep);
        }
        return fmtSeg(input);
      }

      function normalizeDocFontSize(raw) {
        if (raw === '10pt' || raw === '12pt' || raw === '13pt') return raw;
        return '11pt';
      }

      function slugifyPdfBaseName(label) {
        var cleaned = String(label || 'Documento-CFP')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 48);
        return cleaned || 'Documento-CFP';
      }

      function cleanDocumentBodyForPrint(rawContent, profName) {
        var text = String(rawContent || '');
        if (!text) return '';
        // Never print literal "CRP não informado"
        text = text
          .replace(/\s*\(\s*CRP\s*:?\s*n[aã]o\s+informado\s*\)/gi, '')
          .replace(/\s*[—–\-·|]\s*CRP\s*:?\s*n[aã]o\s+informado\b/gi, '')
          .replace(/\bCRP\s*:?\s*n[aã]o\s+informado\b/gi, '');

        var escapedProf = String(profName || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var isHtml = /<(p|br|div|ul|ol|li|h3|blockquote|strong|em|u)\b/i.test(text);
        if (isHtml) {
          // Strip redundant legacy trailing signature paragraphs (<p>Psicólogo(a)...</p> + <p>Prof Name</p> + <p>Local e data: ...</p>)
          var sigTailRe = /<p>\s*Psic[oó]logo\(a\)[^<]{0,80}<\/p>\s*$/i;
          if (sigTailRe.test(text)) {
            text = text.replace(sigTailRe, '').trim();
            if (escapedProf) {
              text = text.replace(new RegExp('<p>\\s*(?:<strong>)?' + escapedProf + '(?:<\\/strong>)?\\s*<\\/p>\\s*$', 'i'), '').trim();
            }
            text = text.replace(/<p>\s*Local\s+e\s+data\s*:[^<]{0,80}<\/p>\s*$/i, '').trim();
          }
          return text;
        }
        var lines = text.replace(/\r\n?/g, '\n').split('\n');
        while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
        if (lines.length > 0 && /^Psic[oó]logo\(a\)\b/i.test(lines[lines.length - 1].trim())) {
          lines.pop();
          while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
          if (lines.length > 0 && escapedProf && new RegExp('^' + escapedProf + '$', 'i').test(lines[lines.length - 1].trim())) {
            lines.pop();
            while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
          }
          if (lines.length > 0 && /^Local\s+e\s+data\s*:/i.test(lines[lines.length - 1].trim())) {
            lines.pop();
            while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
          }
        }
        return lines.join('\n');
      }

      function buildFallbackLetterheadConfig() {
        var prof = state.profile || {};
        var contactParts = [];
        if (prof.phone) contactParts.push(formatLetterheadPhoneContact(prof.phone));
        if (prof.publicEmail) contactParts.push(prof.publicEmail);
        var headerName = prof.displayName || prof.name || 'Profissional';
        return {
          layout: 'classic',
          accentColor: 'green',
          accentHex: '#134a31',
          fontSize: '11pt',
          showLogo: true,
          logoScale: 'md',
          showWatermark: false,
          showSignature: true,
          applyToReceipts: true,
          headerName: null,
          headerCrp: null,
          headerSpecialty: null,
          headerContact: null,
          headerAddress: null,
          footerText: null,
          resolved: {
            headerName: headerName,
            headerCrp: prof.crp || '',
            headerSpecialty: prof.headline || '',
            headerContact: contactParts.join(' · '),
            headerAddress: prof.clinicAddress || '',
            footerText: '',
            accentHex: '#134a31'
          },
          hasLogo: false,
          logoVersion: 0,
          logoUrl: null,
          hasSignature: false,
          signatureVersion: 0,
          signatureUrl: null
        };
      }

      function getEffectiveLetterheadConfig(fromForm) {
        var base = state.letterhead || buildFallbackLetterheadConfig();
        var prof = state.profile || {};
        var fallback = buildFallbackLetterheadConfig().resolved;
        if (!fromForm) {
          var colorKey = base.accentColor || 'green';
          var hex = LETTERHEAD_ACCENT_MAP[colorKey] || '#134a31';
          var r = base.resolved || {};
          return {
            layout: base.layout || 'classic',
            accentColor: colorKey,
            accentHex: hex,
            fontSize: normalizeDocFontSize(base.fontSize),
            showLogo: base.showLogo !== false,
            logoScale: base.logoScale || 'md',
            showWatermark: Boolean(base.showWatermark),
            showSignature: base.showSignature !== false,
            applyToReceipts: base.applyToReceipts !== false,
            headerName: r.headerName || base.headerName || fallback.headerName,
            headerCrp: r.headerCrp || base.headerCrp || fallback.headerCrp,
            headerSpecialty: r.headerSpecialty || base.headerSpecialty || fallback.headerSpecialty,
            headerContact: formatLetterheadPhoneContact(r.headerContact || base.headerContact || fallback.headerContact),
            headerAddress: r.headerAddress || base.headerAddress || fallback.headerAddress,
            footerText: (r.footerText !== undefined ? r.footerText : (base.footerText || '')) || '',
            hasLogo: Boolean(base.hasLogo && base.logoUrl),
            logoUrl: base.logoUrl || null,
            hasSignature: Boolean(base.hasSignature && base.signatureUrl),
            signatureUrl: base.signatureUrl || null
          };
        }
        var formColor = state.lhFormColor || 'green';
        var formHex = LETTERHEAD_ACCENT_MAP[formColor] || '#134a31';
        var hName = el.lhHeaderName ? el.lhHeaderName.value.trim() : '';
        var hCrp = el.lhHeaderCrp ? el.lhHeaderCrp.value.trim() : '';
        var hSpec = el.lhHeaderSpecialty ? el.lhHeaderSpecialty.value.trim() : '';
        var hContact = el.lhHeaderContact ? el.lhHeaderContact.value.trim() : '';
        var hAddr = el.lhHeaderAddress ? el.lhHeaderAddress.value.trim() : '';
        var fText = el.lhFooterText ? el.lhFooterText.value.trim() : '';
        return {
          layout: state.lhFormLayout || 'classic',
          accentColor: formColor,
          accentHex: formHex,
          fontSize: normalizeDocFontSize(state.lhFormFontSize),
          showLogo: el.lhShowLogo ? Boolean(el.lhShowLogo.checked) : true,
          logoScale: state.lhFormScale || 'md',
          showWatermark: el.lhShowWatermark ? Boolean(el.lhShowWatermark.checked) : false,
          showSignature: el.lhShowSignature ? Boolean(el.lhShowSignature.checked) : true,
          applyToReceipts: el.lhApplyReceipts ? Boolean(el.lhApplyReceipts.checked) : true,
          headerName: hName || prof.displayName || prof.name || 'Profissional',
          headerCrp: hCrp || prof.crp || '',
          headerSpecialty: hSpec || prof.headline || '',
          headerContact: formatLetterheadPhoneContact(hContact || fallback.headerContact),
          headerAddress: hAddr || prof.clinicAddress || '',
          footerText: fText,
          hasLogo: Boolean(base.hasLogo && base.logoUrl),
          logoUrl: base.logoUrl || null,
          hasSignature: Boolean(base.hasSignature && base.signatureUrl),
          signatureUrl: base.signatureUrl || null
        };
      }

      function buildLetterheadHeaderEl(cfg) {
        var layout = cfg.layout || 'classic';
        var header = document.createElement('div');
        header.className = 'lh-header lh-header-' + layout;

        var shouldShowLogo = layout !== 'minimal' && cfg.showLogo && cfg.hasLogo && cfg.logoUrl;
        if (shouldShowLogo) {
          var img = document.createElement('img');
          img.className = 'lh-header-logo lh-logo-' + (cfg.logoScale || 'md');
          img.src = cfg.logoUrl;
          img.alt = 'Logo do consultório';
          img.decoding = 'async';
          header.appendChild(img);
        }

        var metaHost = layout === 'editorial' ? document.createElement('div') : header;
        if (layout === 'editorial') {
          metaHost.className = 'lh-header-meta-col';
        }

        // Professional Name + CRP side-by-side cleanly (omits CRP completely if empty)
        var headingRow = document.createElement('div');
        headingRow.className = 'lh-prof-heading';
        var nameEl = document.createElement('span');
        nameEl.className = 'lh-prof-name';
        nameEl.textContent = cfg.headerName || 'Profissional';
        headingRow.appendChild(nameEl);

        if (cfg.headerCrp && cfg.headerCrp.trim()) {
          var crpEl = document.createElement('span');
          crpEl.className = 'lh-prof-crp-inline';
          var crpTxt = cfg.headerCrp.trim();
          crpEl.textContent = /^crp/i.test(crpTxt) ? crpTxt : 'CRP ' + crpTxt;
          headingRow.appendChild(crpEl);
        }
        metaHost.appendChild(headingRow);

        if (cfg.headerSpecialty) {
          var specEl = document.createElement('div');
          specEl.className = 'lh-prof-spec';
          specEl.textContent = cfg.headerSpecialty;
          metaHost.appendChild(specEl);
        }
        if (cfg.headerContact) {
          var contEl = document.createElement('div');
          contEl.className = 'lh-prof-contact';
          contEl.textContent = cfg.headerContact;
          metaHost.appendChild(contEl);
        }
        if (cfg.headerAddress) {
          var addrEl = document.createElement('div');
          addrEl.className = 'lh-prof-contact';
          addrEl.textContent = cfg.headerAddress;
          metaHost.appendChild(addrEl);
        }

        if (layout === 'editorial') {
          header.appendChild(metaHost);
        }
        return header;
      }

      function buildLetterheadWatermarkEl(cfg) {
        if (!cfg.showWatermark || !cfg.hasLogo || !cfg.logoUrl) return null;
        var wm = document.createElement('div');
        wm.className = 'lh-watermark';
        wm.setAttribute('aria-hidden', 'true');
        var img = document.createElement('img');
        img.src = cfg.logoUrl;
        img.alt = '';
        img.decoding = 'async';
        wm.appendChild(img);
        return wm;
      }

      function buildLetterheadSignatureEl(cfg) {
        var sig = document.createElement('div');
        sig.className = 'lh-signature-block';
        if (cfg.showSignature && cfg.hasSignature && cfg.signatureUrl) {
          var imgWrap = document.createElement('div');
          imgWrap.className = 'lh-sig-img-wrap';
          var sigImg = document.createElement('img');
          sigImg.className = 'lh-sig-img';
          sigImg.src = cfg.signatureUrl;
          sigImg.alt = 'Assinatura profissional';
          sigImg.decoding = 'async';
          imgWrap.appendChild(sigImg);
          sig.appendChild(imgWrap);
        } else {
          var spaceEl = document.createElement('div');
          spaceEl.className = 'lh-sig-space';
          spaceEl.setAttribute('aria-hidden', 'true');
          sig.appendChild(spaceEl);
        }
        var rule = document.createElement('div');
        rule.className = 'lh-sig-rule';
        rule.setAttribute('aria-hidden', 'true');
        sig.appendChild(rule);

        var nameStrong = document.createElement('strong');
        nameStrong.className = 'lh-sig-name';
        nameStrong.textContent = cfg.headerName || 'Profissional';
        sig.appendChild(nameStrong);

        var crpLine = document.createElement('div');
        crpLine.className = 'lh-sig-crp';
        var crpVal = (cfg.headerCrp || '').trim();
        crpLine.textContent = crpVal
          ? 'Psicólogo(a) · ' + (/^crp/i.test(crpVal) ? crpVal : 'CRP ' + crpVal)
          : 'Psicólogo(a)';
        sig.appendChild(crpLine);
        return sig;
      }

      function buildLetterheadFooterEl(cfg, issuedDateBr) {
        if (!issuedDateBr && !cfg.footerText) return null;
        var wrap = document.createElement('div');
        wrap.className = 'lh-sheet-footer-block';
        if (issuedDateBr) {
          var issuedEl = document.createElement('div');
          issuedEl.className = 'lh-footer-issued';
          issuedEl.textContent = 'Emitido em ' + issuedDateBr;
          wrap.appendChild(issuedEl);
        }
        if (cfg.footerText) {
          var customEl = document.createElement('div');
          customEl.className = 'lh-footer-custom';
          customEl.textContent = cfg.footerText;
          wrap.appendChild(customEl);
        }
        return wrap;
      }

      function waitForImagesInContainer(rootEl) {
        if (!rootEl) return Promise.resolve();
        var imgs = Array.prototype.slice.call(rootEl.querySelectorAll('img')).filter(function (img) {
          var src = img.getAttribute('src');
          return Boolean(src && src.trim().length > 0 && !img.closest('.hidden'));
        });
        if (imgs.length === 0) return Promise.resolve();
        var tasks = imgs.map(function (img) {
          if (img.complete && img.naturalWidth > 0) {
            return typeof img.decode === 'function' ? img.decode().catch(function () {}) : Promise.resolve();
          }
          return new Promise(function (resolve) {
            var done = function () {
              img.removeEventListener('load', done);
              img.removeEventListener('error', done);
              if (typeof img.decode === 'function') {
                img.decode().catch(function () {}).finally(resolve);
              } else {
                resolve();
              }
            };
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
          });
        });
        return Promise.race([
          Promise.all(tasks),
          new Promise(function (resolve) { setTimeout(resolve, 1800); })
        ]);
      }

      function wrapInPrintShell(sheetEl) {
        var table = document.createElement('table');
        table.className = 'lh-print-shell';

        var thead = document.createElement('thead');
        var thr = document.createElement('tr');
        var thd = document.createElement('td');
        var topSpacer = document.createElement('div');
        topSpacer.className = 'lh-print-spacer-top';
        topSpacer.setAttribute('aria-hidden', 'true');
        thd.appendChild(topSpacer);
        thr.appendChild(thd);
        thead.appendChild(thr);

        var tbody = document.createElement('tbody');
        var tbr = document.createElement('tr');
        var tbd = document.createElement('td');
        tbd.className = 'lh-print-body-cell';
        tbd.appendChild(sheetEl);
        tbr.appendChild(tbd);
        tbody.appendChild(tbr);

        var tfoot = document.createElement('tfoot');
        var tfr = document.createElement('tr');
        var tfd = document.createElement('td');
        var botSpacer = document.createElement('div');
        botSpacer.className = 'lh-print-spacer-bottom';
        botSpacer.setAttribute('aria-hidden', 'true');
        tfd.appendChild(botSpacer);
        tfr.appendChild(tfd);
        tfoot.appendChild(tfr);

        table.appendChild(thead);
        table.appendChild(tbody);
        table.appendChild(tfoot);
        return table;
      }

      async function printSheetWhenImagesReady(rootEl, suggestedTitle) {
        await waitForImagesInContainer(rootEl);
        var cleanTitle = typeof suggestedTitle === 'string' ? suggestedTitle.trim() : '';
        if (!cleanTitle) {
          window.print();
          return;
        }
        var originalTitle = document.title;
        var restored = false;
        var fallbackTimer = null;
        function restoreTitle() {
          if (restored) return;
          restored = true;
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          window.removeEventListener('afterprint', restoreTitle);
          document.title = originalTitle;
        }
        document.title = cleanTitle;
        window.addEventListener('afterprint', restoreTitle, { once: true });
        try {
          window.print();
        } finally {
          fallbackTimer = setTimeout(restoreTitle, 3000);
        }
      }

      function buildLetterheadSampleSheet(cfg, mode, isCompactPreview) {
        var sheet = document.createElement('div');
        sheet.className = 'lh-sheet' + (isCompactPreview ? ' lh-sheet-preview' : '');
        sheet.style.setProperty('--lh-accent', cfg.accentHex || '#134a31');
        sheet.style.setProperty('--doc-font-size', normalizeDocFontSize(cfg.fontSize));

        var wm = buildLetterheadWatermarkEl(cfg);
        if (wm) sheet.appendChild(wm);
        sheet.appendChild(buildLetterheadHeaderEl(cfg));

        var titleEl = document.createElement('h3');
        titleEl.className = 'lh-doc-title';
        var subEl = document.createElement('div');
        subEl.className = 'lh-doc-subtitle';
        var bodyWrap = document.createElement('div');
        bodyWrap.className = 'doc-print-body rich-clinical-body';

        if (mode === 'evo') {
          titleEl.textContent = 'Registro de Evolução Clínica';
          subEl.textContent = 'Prontuário Psicológico · Res. CFP nº 01/2009';
          sheet.appendChild(titleEl);
          sheet.appendChild(subEl);

          var patBar = document.createElement('div');
          patBar.className = 'lh-patient-meta';
          var p1 = document.createElement('span');
          p1.textContent = 'Paciente: Mariana Costa (exemplo)';
          var p2 = document.createElement('span');
          p2.textContent = 'Data: ' + formatDateBr(getLocalTodayIso());
          patBar.appendChild(p1);
          patBar.appendChild(p2);
          sheet.appendChild(patBar);

          var entry = document.createElement('div');
          entry.className = 'lh-evo-entry';
          var pA = document.createElement('p');
          pA.textContent = 'Paciente compareceu pontualmente à sessão, relatando melhora progressiva na rotina de sono e redução de episódios ansiosos ao longo da semana.';
          var pB = document.createElement('p');
          pB.textContent = 'Foram trabalhadas estratégias cognitivas de regulação emocional e definido plano prático para a próxima semana.';
          entry.appendChild(pA);
          entry.appendChild(pB);
          bodyWrap.appendChild(entry);
          sheet.appendChild(bodyWrap);
        } else {
          titleEl.textContent = 'Declaração de Acompanhamento Psicológico';
          subEl.textContent = 'Documento Psicológico · Res. CFP nº 06/2019';
          sheet.appendChild(titleEl);
          sheet.appendChild(subEl);

          var pDoc1 = document.createElement('p');
          pDoc1.textContent = 'Declaro, para os devidos fins, que Mariana Costa encontra-se em acompanhamento psicológico regular neste consultório, com frequência semanal.';
          var pDoc2 = document.createElement('p');
          pDoc2.textContent = 'Este documento possui validade exclusiva para a finalidade solicitada pela pessoa atendida.';
          bodyWrap.appendChild(pDoc1);
          bodyWrap.appendChild(pDoc2);
          sheet.appendChild(bodyWrap);
        }

        sheet.appendChild(buildLetterheadSignatureEl(cfg));

        var sampleFoot = buildLetterheadFooterEl(cfg, formatDateBr(getLocalTodayIso()));
        if (sampleFoot) {
          sheet.appendChild(sampleFoot);
        }
        return sheet;
      }

      function renderLetterheadLivePreview() {
        if (!el.lhA4Preview) return;
        var cfg = getEffectiveLetterheadConfig(true);
        el.lhA4Preview.textContent = '';
        el.lhA4Preview.appendChild(buildLetterheadSampleSheet(cfg, state.lhPreviewMode || 'doc', true));
      }

      function updateLetterheadFooterCounter() {
        if (!el.lhFooterText || !el.lhFooterCount) return;
        var len = el.lhFooterText.value.length;
        el.lhFooterCount.textContent = len + '/240';
        el.lhFooterCount.classList.toggle('is-near-limit', len >= 210);
      }

      function hydrateLetterheadForm(data) {
        if (!data) return;
        state.lhFormLayout = data.layout || 'classic';
        state.lhFormColor = data.accentColor || 'green';
        state.lhFormFontSize = normalizeDocFontSize(data.fontSize);
        state.lhFormScale = data.logoScale || 'md';

        document.querySelectorAll('[data-lh-layout]').forEach(function (btn) {
          var active = btn.getAttribute('data-lh-layout') === state.lhFormLayout;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-lh-color]').forEach(function (btn) {
          var active = btn.getAttribute('data-lh-color') === state.lhFormColor;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-lh-font-size]').forEach(function (btn) {
          var active = btn.getAttribute('data-lh-font-size') === state.lhFormFontSize;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-lh-scale]').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-lh-scale') === state.lhFormScale);
        });

        if (el.lhShowLogo) el.lhShowLogo.checked = data.showLogo !== false;
        if (el.lhShowWatermark) el.lhShowWatermark.checked = Boolean(data.showWatermark);
        if (el.lhShowSignature) el.lhShowSignature.checked = data.showSignature !== false;
        if (el.lhApplyReceipts) el.lhApplyReceipts.checked = data.applyToReceipts !== false;

        if (el.lhHeaderName) el.lhHeaderName.value = data.headerName || '';
        if (el.lhHeaderCrp) el.lhHeaderCrp.value = data.headerCrp || '';
        if (el.lhHeaderSpecialty) el.lhHeaderSpecialty.value = data.headerSpecialty || '';
        if (el.lhHeaderContact) el.lhHeaderContact.value = data.headerContact || '';
        if (el.lhHeaderAddress) el.lhHeaderAddress.value = data.headerAddress || '';
        if (el.lhFooterText) el.lhFooterText.value = data.footerText || '';
        updateLetterheadFooterCounter();

        if (el.lhLogoPreviewImg && el.lhLogoEmpty && el.lhLogoRemoveBtn) {
          if (data.hasLogo && data.logoUrl) {
            el.lhLogoPreviewImg.src = data.logoUrl;
            el.lhLogoPreviewImg.classList.remove('hidden');
            el.lhLogoEmpty.classList.add('hidden');
            el.lhLogoRemoveBtn.classList.remove('hidden');
          } else {
            el.lhLogoPreviewImg.src = '';
            el.lhLogoPreviewImg.classList.add('hidden');
            el.lhLogoEmpty.classList.remove('hidden');
            el.lhLogoRemoveBtn.classList.add('hidden');
          }
        }
        if (el.lhSigPreviewImg && el.lhSigEmpty && el.lhSigRemoveBtn) {
          if (data.hasSignature && data.signatureUrl) {
            el.lhSigPreviewImg.src = data.signatureUrl;
            el.lhSigPreviewImg.classList.remove('hidden');
            el.lhSigEmpty.classList.add('hidden');
            el.lhSigRemoveBtn.classList.remove('hidden');
          } else {
            el.lhSigPreviewImg.src = '';
            el.lhSigPreviewImg.classList.add('hidden');
            el.lhSigEmpty.classList.remove('hidden');
            el.lhSigRemoveBtn.classList.add('hidden');
          }
        }
        renderLetterheadLivePreview();
      }

      async function loadLetterheadSettings(forceRefresh) {
        return swrFetch(
          '/api/letterhead',
          function (data) {
            state.letterhead = data || buildFallbackLetterheadConfig();
            hydrateLetterheadForm(state.letterhead);
          },
          { force: forceRefresh === true }
        );
      }

      async function ensureLetterheadLoaded() {
        if (state.letterhead) return state.letterhead;
        try {
          var data = await fetchDedupedGet('/api/letterhead');
          state.letterhead = data || buildFallbackLetterheadConfig();
          return state.letterhead;
        } catch (_err) {
          return buildFallbackLetterheadConfig();
        }
      }

      async function uploadLetterheadAsset(assetType, file) {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
          showBoxError(el.lhError, 'A imagem excede o limite máximo de 5 MB.');
          return;
        }
        showBoxError(el.lhError, '');
        if (el.lhOk) {
          el.lhOk.textContent = '';
          el.lhOk.className = 'alert alert-ok';
        }
        var btn = assetType === 'logo' ? el.lhLogoUploadBtn : el.lhSigUploadBtn;
        setActionButtonBusy(btn, true, 'Enviando...');
        var ok = false;
        try {
          var fd = new FormData();
          fd.append('file', file);
          var res = await fetch('/api/letterhead/' + assetType, {
            method: 'POST',
            credentials: 'same-origin',
            body: fd
          });
          var body = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            throw new Error(body.error || 'Não foi possível enviar a imagem.');
          }
          state.letterhead = body;
          panelMemoryCache.delete('/api/letterhead');
          setCachedEntry('/api/letterhead', body);
          hydrateLetterheadForm(body);
          ok = true;
          showAlert(assetType === 'logo' ? 'Logo atualizada no papel timbrado.' : 'Assinatura atualizada no papel timbrado.', 'ok');
        } catch (err) {
          showBoxError(el.lhError, err.message || 'Erro ao enviar imagem.');
        } finally {
          var fileInput = assetType === 'logo' ? el.lhLogoFile : el.lhSigFile;
          if (fileInput) fileInput.value = '';
          setActionButtonBusy(btn, false, null, ok ? { successLabel: 'Enviado' } : undefined);
        }
      }

      async function removeLetterheadAsset(assetType) {
        showBoxError(el.lhError, '');
        var btn = assetType === 'logo' ? el.lhLogoRemoveBtn : el.lhSigRemoveBtn;
        setActionButtonBusy(btn, true, 'Removendo...');
        try {
          var updated = await apiFetch('/api/letterhead/' + assetType, {
            method: 'DELETE',
            credentials: 'same-origin'
          });
          state.letterhead = updated;
          setCachedEntry('/api/letterhead', updated);
          hydrateLetterheadForm(updated);
          showAlert(assetType === 'logo' ? 'Logo removida do papel timbrado.' : 'Assinatura removida do papel timbrado.', 'ok');
        } catch (err) {
          showBoxError(el.lhError, err.message || 'Não foi possível remover a imagem.');
        } finally {
          setActionButtonBusy(btn, false);
        }
      }

      async function saveLetterheadSettings() {
        showBoxError(el.lhError, '');
        setActionButtonBusy(el.lhSaveBtn, true, 'Salvando...');
        var ok = false;
        try {
          var payload = {
            layout: state.lhFormLayout || 'classic',
            accentColor: state.lhFormColor || 'green',
            fontSize: normalizeDocFontSize(state.lhFormFontSize),
            showLogo: el.lhShowLogo ? Boolean(el.lhShowLogo.checked) : true,
            logoScale: state.lhFormScale || 'md',
            showWatermark: el.lhShowWatermark ? Boolean(el.lhShowWatermark.checked) : false,
            showSignature: el.lhShowSignature ? Boolean(el.lhShowSignature.checked) : true,
            applyToReceipts: el.lhApplyReceipts ? Boolean(el.lhApplyReceipts.checked) : true,
            headerName: el.lhHeaderName ? (el.lhHeaderName.value.trim() || null) : null,
            headerCrp: el.lhHeaderCrp ? (el.lhHeaderCrp.value.trim() || null) : null,
            headerSpecialty: el.lhHeaderSpecialty ? (el.lhHeaderSpecialty.value.trim() || null) : null,
            headerContact: el.lhHeaderContact ? (el.lhHeaderContact.value.trim() || null) : null,
            headerAddress: el.lhHeaderAddress ? (el.lhHeaderAddress.value.trim() || null) : null,
            footerText: el.lhFooterText ? (el.lhFooterText.value.trim() || null) : null
          };
          var updated = await apiFetch('/api/letterhead', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          state.letterhead = updated;
          setCachedEntry('/api/letterhead', updated);
          hydrateLetterheadForm(updated);
          ok = true;
          showAlert('Papel timbrado salvo com sucesso.', 'ok');
        } catch (err) {
          showBoxError(el.lhError, err.message || 'Não foi possível salvar o papel timbrado.');
        } finally {
          setActionButtonBusy(el.lhSaveBtn, false, null, ok ? { successLabel: 'Salvo' } : undefined);
        }
      }

      async function openEvolutionPrintModal(evolutions, headingTitle) {
        if (!el.letterheadPrintModal || !el.lpmSheetHost) return;
        var list = Array.isArray(evolutions) ? evolutions : [];
        if (list.length === 0) {
          showAlert('Nenhuma evolução clínica registrada para imprimir.', 'error');
          return;
        }
        await ensureLetterheadLoaded();
        var cfg = getEffectiveLetterheadConfig(false);
        var patName = (el.pfName && el.pfName.value.trim()) || (el.pfTitle && el.pfTitle.textContent) || 'Paciente';
        var patCpf = (el.pfCpf && el.pfCpf.value.trim()) || '';

        if (el.lpmTitle) el.lpmTitle.textContent = headingTitle || 'Impressão de Evoluções';
        el.lpmSheetHost.textContent = '';

        var sheet = document.createElement('div');
        sheet.className = 'lh-sheet';
        sheet.style.setProperty('--lh-accent', cfg.accentHex || '#134a31');
        sheet.style.setProperty('--doc-font-size', normalizeDocFontSize(cfg.fontSize));

        var wm = buildLetterheadWatermarkEl(cfg);
        if (wm) sheet.appendChild(wm);
        sheet.appendChild(buildLetterheadHeaderEl(cfg));

        var docTitle = document.createElement('h3');
        docTitle.className = 'lh-doc-title';
        docTitle.textContent = list.length > 1 ? 'Histórico de Evoluções Clínicas' : 'Evolução Clínica';
        var docSub = document.createElement('div');
        docSub.className = 'lh-doc-subtitle';
        docSub.textContent = 'Prontuário Psicológico · Res. CFP nº 01/2009';
        sheet.appendChild(docTitle);
        sheet.appendChild(docSub);

        var patMeta = document.createElement('div');
        patMeta.className = 'lh-patient-meta';
        var pNameSpan = document.createElement('span');
        pNameSpan.textContent = 'Paciente: ' + patName;
        patMeta.appendChild(pNameSpan);
        if (patCpf) {
          var pCpfSpan = document.createElement('span');
          pCpfSpan.textContent = 'CPF: ' + patCpf;
          patMeta.appendChild(pCpfSpan);
        }
        var pCountSpan = document.createElement('span');
        pCountSpan.textContent = list.length === 1 ? '1 registro' : list.length + ' registros';
        patMeta.appendChild(pCountSpan);
        sheet.appendChild(patMeta);

        var bodyWrap = document.createElement('div');
        bodyWrap.className = 'doc-print-body lh-privacy-body';
        list.forEach(function (evo) {
          var entry = document.createElement('div');
          entry.className = 'lh-evo-entry';
          var head = document.createElement('div');
          head.className = 'lh-evo-entry-head';
          var dTag = document.createElement('span');
          dTag.className = 'lh-evo-date-tag';
          dTag.textContent = formatDateBr(evo.sessionDate);
          head.appendChild(dTag);
          if (evo.title) {
            var tStrong = document.createElement('strong');
            tStrong.textContent = evo.title;
            head.appendChild(tStrong);
          }
          var evoBody = document.createElement('div');
          evoBody.className = 'rich-clinical-body';
          renderRichContent(evoBody, evo.content || '');
          entry.appendChild(head);
          entry.appendChild(evoBody);
          bodyWrap.appendChild(entry);
        });
        sheet.appendChild(bodyWrap);

        sheet.appendChild(buildLetterheadSignatureEl(cfg));
        var evoFoot = buildLetterheadFooterEl(cfg, formatDateBr(getLocalTodayIso()));
        if (evoFoot) {
          sheet.appendChild(evoFoot);
        }

        var evoDateIso = list.length === 1 && list[0] && list[0].sessionDate
          ? String(list[0].sessionDate).slice(0, 10)
          : getLocalTodayIso();
        state.lpmSuggestedTitle = list.length > 1
          ? 'Historico-Evolucoes-' + getLocalTodayIso()
          : 'Evolucao-Clinica-' + evoDateIso;

        el.lpmSheetHost.appendChild(wrapInPrintShell(sheet));
        openOverlay(el.letterheadPrintModal);
      }

      function syncDocViewFontButtons(size) {
        var norm = normalizeDocFontSize(size);
        document.querySelectorAll('[data-dv-font-size]').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-dv-font-size') === norm);
        });
        if (el.dvSheet) {
          el.dvSheet.style.setProperty('--doc-font-size', norm);
        }
      }

      function applyDocumentLetterheadDom(doc, isDraft) {
        var cfg = getEffectiveLetterheadConfig(false);
        var activeFontSize = normalizeDocFontSize(state.dvFontSizeOverride || cfg.fontSize || '11pt');
        if (el.dvSheet) {
          el.dvSheet.style.setProperty('--lh-accent', cfg.accentHex || '#134a31');
          el.dvSheet.style.setProperty('--doc-font-size', activeFontSize);
        }
        syncDocViewFontButtons(activeFontSize);

        if (el.dvModalHeading) {
          el.dvModalHeading.textContent = isDraft ? 'Pré-visualização A4 (rascunho)' : 'Visualização A4 do documento';
        }
        if (el.dvModalSub) {
          el.dvModalSub.textContent = isDraft
            ? 'Revise o papel timbrado, fonte e assinatura antes de emitir e salvar no prontuário.'
            : 'Prévia fiel do papel timbrado pronto para impressão ou PDF.';
        }

        // Warnings outside the printed paper (unfilled brackets or missing CRP)
        if (el.dvWarningsBar) {
          var warnings = [];
          var plainCheck = String(doc.content || '').replace(/<[^>]+>/g, ' ');
          if (/\[[^\]\n]{2,140}\]/.test(plainCheck)) {
            warnings.push('Existem trechos entre colchetes ([...]) ainda não preenchidos no texto.');
          }
          if (!cfg.headerCrp || !cfg.headerCrp.trim()) {
            warnings.push('Seu CRP ainda não está preenchido em Configurações (será omitido da folha impressa).');
          }
          if (warnings.length > 0) {
            el.dvWarningsBar.textContent = warnings.join(' ');
            el.dvWarningsBar.classList.remove('hidden');
          } else {
            el.dvWarningsBar.textContent = '';
            el.dvWarningsBar.classList.add('hidden');
          }
        }

        if (el.dvIssueSaveBtn && el.dvPrintBtn) {
          el.dvIssueSaveBtn.classList.toggle('hidden', !isDraft);
          el.dvPrintBtn.className = isDraft ? 'btn btn-secondary' : 'btn btn-primary';
        }

        if (el.dvLhWatermark) {
          el.dvLhWatermark.textContent = '';
          if (cfg.showWatermark && cfg.hasLogo && cfg.logoUrl) {
            var wImg = document.createElement('img');
            wImg.src = cfg.logoUrl;
            wImg.alt = '';
            wImg.decoding = 'async';
            el.dvLhWatermark.appendChild(wImg);
            el.dvLhWatermark.classList.remove('hidden');
          } else {
            el.dvLhWatermark.classList.add('hidden');
          }
        }
        if (el.dvLhHeader) {
          el.dvLhHeader.textContent = '';
          el.dvLhHeader.appendChild(buildLetterheadHeaderEl(cfg));
        }
        el.dvProfName.textContent = cfg.headerName;
        el.dvProfCrp.textContent = cfg.headerCrp ? 'CRP: ' + cfg.headerCrp : '';
        el.dvDocTitle.textContent = doc.title;

        // Single title: hide category subtitle when it repeats the document title
        var catLabel = DOC_CATEGORY_LABELS[doc.category] || '';
        var normTitle = String(doc.title || '').trim().toLowerCase();
        var normCat = String(catLabel || '').trim().toLowerCase();
        if (catLabel && normCat && normCat !== normTitle) {
          el.dvDocCat.textContent = catLabel;
          el.dvDocCat.classList.remove('hidden');
        } else {
          el.dvDocCat.textContent = '';
          el.dvDocCat.classList.add('hidden');
        }

        el.dvDocBody.className = 'doc-print-body rich-clinical-body';
        var cleanedBody = cleanDocumentBodyForPrint(doc.content || '', cfg.headerName);
        renderRichContent(el.dvDocBody, cleanedBody);

        var hasDigitalSig = Boolean(cfg.showSignature && cfg.hasSignature && cfg.signatureUrl);
        if (el.dvSignImgWrap && el.dvSignImg) {
          if (hasDigitalSig) {
            el.dvSignImg.src = cfg.signatureUrl;
            el.dvSignImgWrap.classList.remove('hidden');
          } else {
            el.dvSignImg.src = '';
            el.dvSignImgWrap.classList.add('hidden');
          }
        }
        if (el.dvSignSpace) {
          el.dvSignSpace.classList.toggle('hidden', hasDigitalSig);
        }
        el.dvSignName.textContent = cfg.headerName;
        var crpClean = (cfg.headerCrp || '').trim();
        el.dvSignCrp.textContent = crpClean
          ? 'Psicólogo(a) · ' + (/^crp/i.test(crpClean) ? crpClean : 'CRP ' + crpClean)
          : 'Psicólogo(a)';

        el.dvIssuedDate.textContent = doc.issuedDateBr || formatDateBr((doc.issuedAt || '').slice(0, 10) || getLocalTodayIso());
        if (el.dvLhFooter) {
          if (cfg.footerText) {
            el.dvLhFooter.textContent = cfg.footerText;
            el.dvLhFooter.classList.remove('hidden');
          } else {
            el.dvLhFooter.textContent = '';
            el.dvLhFooter.classList.add('hidden');
          }
        }
      }

      function openDocumentViewModal(doc, options) {
        var opts = options || {};
        var isDraft = Boolean(opts.isDraft);
        state.dvCurrentDoc = doc;
        state.dvIsDraft = isDraft;
        state.dvFontSizeOverride = null;
        var docIso = (doc && doc.issuedAt ? String(doc.issuedAt).slice(0, 10) : '') || getLocalTodayIso();
        var titleSlug = slugifyPdfBaseName(doc && (doc.title || DOC_CATEGORY_LABELS[doc.category]));
        state.dvSuggestedTitle = titleSlug + '-' + docIso;
        applyDocumentLetterheadDom(doc, isDraft);
        openOverlay(el.docViewModal);
        var readyPromise = state.letterhead
          ? Promise.resolve(state.letterhead)
          : ensureLetterheadLoaded().then(function () {
              if (isOverlayOpen(el.docViewModal) && state.dvCurrentDoc === doc) {
                applyDocumentLetterheadDom(doc, isDraft);
              }
            });
        if (opts.autoPrint) {
          readyPromise.then(function () {
            printSheetWhenImagesReady(el.dvSheet, state.dvSuggestedTitle).catch(function () { window.print(); });
          });
        }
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
          viewBtn.className = 'btn btn-secondary btn-sm';
          viewBtn.textContent = 'Visualizar A4';
          viewBtn.addEventListener('click', function () {
            openDocumentViewModal(doc, { isDraft: false });
          });

          var printDocBtn = document.createElement('button');
          printDocBtn.type = 'button';
          printDocBtn.className = 'btn btn-primary btn-sm';
          printDocBtn.textContent = 'Imprimir / PDF';
          printDocBtn.addEventListener('click', function () {
            openDocumentViewModal(doc, { isDraft: false, autoPrint: true });
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Excluir';
          delBtn.addEventListener('click', function () {
            requestDeleteIssuedDocument(doc);
          });

          actions.appendChild(viewBtn);
          actions.appendChild(printDocBtn);
          actions.appendChild(delBtn);

          card.appendChild(main);
          card.appendChild(actions);
          el.pdocList.appendChild(card);
        });
      }

      /* ---------- Tab: Financeiro, Pix e Recibo ---------- */
      function syncFinanceExtraFilterPill() {
        if (!el.finExtraFilterPill || !el.finExtraFilterLabel) return;
        var extra = state.financeExtraFilter || null;
        if (extra === 'UNPRICED') {
          el.finExtraFilterLabel.textContent = 'Mostrando sessões sem valor';
          el.finExtraFilterPill.classList.remove('hidden');
        } else if (extra === 'OVERDUE') {
          el.finExtraFilterLabel.textContent = 'Mostrando sessões em atraso';
          el.finExtraFilterPill.classList.remove('hidden');
        } else {
          el.finExtraFilterLabel.textContent = '';
          el.finExtraFilterPill.classList.add('hidden');
        }
      }

      function setFinanceFilter(status, opts) {
        var options = opts || {};
        var rawStatus = String(status || 'ALL').toUpperCase();
        var apiStatus = rawStatus;
        var nextExtra = Object.prototype.hasOwnProperty.call(options, 'extraFilter')
          ? (options.extraFilter || null)
          : null;

        if (rawStatus === 'UNPRICED') {
          apiStatus = 'ALL';
          nextExtra = 'UNPRICED';
        } else if (rawStatus === 'OVERDUE') {
          apiStatus = 'PENDING';
          nextExtra = 'OVERDUE';
        } else if (['ALL', 'PENDING', 'PAID', 'EXEMPT'].indexOf(apiStatus) === -1) {
          apiStatus = 'ALL';
        }

        state.financeExtraFilter = nextExtra;
        if (el.finFilterStatus) {
          el.finFilterStatus.value = apiStatus;
        }
        document.querySelectorAll('.fin-status-tab-btn').forEach(function (tabBtn) {
          var isActive = tabBtn.getAttribute('data-fin-status') === apiStatus;
          tabBtn.classList.toggle('active', isActive);
          tabBtn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
        syncFinanceExtraFilterPill();

        var tabsWrap = document.getElementById('fin-status-tabs');
        var isFinVisible = Boolean(tabsWrap && tabsWrap.offsetWidth > 0);
        if (window.VernaMotion && typeof window.VernaMotion.syncSegmentedControls === 'function') {
          window.VernaMotion.syncSegmentedControls(Boolean(options.instantPill || !isFinVisible));
        }
        if (options.reload !== false) {
          loadFinance(false, true, { scrollToFirstHighlight: Boolean(options.scrollToFirst) }).catch(function (e) {
            showAlert(e.message, 'error');
          });
        }
      }

      async function loadFinance(forceRefresh, animateChange, loadOpts) {
        var opts = loadOpts || {};
        var reqSeq = ++state.financeLoadSeq;
        var shouldAnimate = Boolean(animateChange);
        var monthIso = state.financeMonth || getLocalTodayIso().slice(0, 7);
        state.financeMonth = monthIso;
        var mParts = monthIso.split('-');
        var nextFinLabel = MONTHS_PT[Number(mParts[1]) - 1] + ' de ' + mParts[0];
        if (el.finMonthLabel && el.finMonthLabel.textContent !== nextFinLabel) {
          el.finMonthLabel.textContent = nextFinLabel;
        }
        syncFinanceExtraFilterPill();
        loadInsightForScope('finance', { force: forceRefresh === true, silent: !forceRefresh }).catch(function () {});

        var qs = new URLSearchParams({
          month: monthIso,
          paymentStatus: el.finFilterStatus.value || 'ALL'
        });
        try {
          await swrFetch(
            '/api/panel/finance?' + qs.toString(),
            function (data) {
              setMetricCardsLoading([el.finReceived, el.finPending, el.finOverdue], false);
              var summary = (data && data.summary) || { receivedCents: 0, pendingCents: 0, overdueCents: 0 };
              setMetricDisplay(el.finReceived, formatBrlFromCents(summary.receivedCents || 0));
              setMetricDisplay(el.finPending, formatBrlFromCents(summary.pendingCents || 0));
              setMetricDisplay(el.finOverdue, formatBrlFromCents(summary.overdueCents || 0));

              state.financeItems = (data && data.items) || [];
              var extraFilter = state.financeExtraFilter || null;
              var visibleItems = extraFilter === 'UNPRICED'
                ? state.financeItems.filter(function (it) { return it.priceCents === null || it.priceCents === undefined || it.priceCents <= 0; })
                : (extraFilter === 'OVERDUE'
                  ? state.financeItems.filter(function (it) { return Boolean(it.isOverdue); })
                  : state.financeItems);
              if (el.finScrollWrap) {
                el.finScrollWrap.classList.remove('is-loading');
                el.finScrollWrap.classList.toggle('hidden', visibleItems.length === 0);
              }
              if (visibleItems.length === 0) {
                el.finTbody.textContent = '';
                el.finEmpty.classList.remove('hidden');
                return;
              }
              el.finEmpty.classList.add('hidden');
              var finFrag = document.createDocumentFragment();
              var firstHighlightedRow = null;

              visibleItems.forEach(function (item) {
                var tr = document.createElement('tr');
                tr.style.cursor = 'default';
                if (item && item.id) tr.setAttribute('data-entity-id', String(item.id));
                if (extraFilter === 'UNPRICED' || extraFilter === 'OVERDUE') {
                  tr.classList.add('fin-row-highlight');
                  if (!firstHighlightedRow) firstHighlightedRow = tr;
                }

                var tdPat = document.createElement('td');
                tdPat.className = 'fin-cell-patient';
                var patName = document.createElement('div');
                patName.className = 'privacy-blur';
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
                tdDate.className = 'fin-cell-date';
                tdDate.textContent = formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time);
                tdDate.style.whiteSpace = 'nowrap';
                tr.appendChild(tdDate);

                var tdVal = document.createElement('td');
                tdVal.className = 'fin-cell-value privacy-blur';
                tdVal.style.fontWeight = '700';
                tdVal.style.whiteSpace = 'nowrap';
                tdVal.textContent = item.priceCents !== null && item.priceCents !== undefined ? formatBrlFromCents(item.priceCents) : 'Sem valor';
                tr.appendChild(tdVal);

                var tdStatus = document.createElement('td');
                tdStatus.className = 'fin-cell-status';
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
                tdAct.className = 'fin-cell-actions';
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
                  exBtn.className = 'btn btn-secondary btn-sm';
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
                finFrag.appendChild(tr);
              });
              el.finTbody.textContent = '';
              el.finTbody.appendChild(finFrag);
              if (shouldAnimate && window.VernaMotion && typeof window.VernaMotion.animateSectionEnter === 'function') {
                window.VernaMotion.animateSectionEnter(el.finTbody, null, { force: true, interrupt: true });
              }
              if (opts.scrollToFirstHighlight && firstHighlightedRow) {
                window.requestAnimationFrame(function () {
                  if (typeof firstHighlightedRow.scrollIntoView === 'function') {
                    firstHighlightedRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                  if (window.VernaMotion && typeof window.VernaMotion.pulseUpdated === 'function') {
                    window.VernaMotion.pulseUpdated(firstHighlightedRow);
                  }
                });
              }
            },
            {
              force: forceRefresh === true,
              alwaysReveal: shouldAnimate,
              revealEl: el.finScrollWrap,
              revealStagger: null,
              isStale: function () { return reqSeq !== state.financeLoadSeq; },
              onLoading: function () {
                if (el.finTbody && el.finTbody.querySelector('tr:not(.skeleton-table-row)')) {
                  return;
                }
                if (el.finEmpty) el.finEmpty.classList.add('hidden');
                if (el.finScrollWrap) {
                  el.finScrollWrap.classList.remove('hidden');
                  el.finScrollWrap.classList.add('is-loading');
                }
                setMetricCardsLoading([el.finReceived, el.finPending, el.finOverdue], true);
                renderFinanceTableSkeleton(5);
              }
            }
          );
        } finally {
          if (reqSeq === state.financeLoadSeq) {
            setMetricCardsLoading([el.finReceived, el.finPending, el.finOverdue], false);
            if (el.finScrollWrap) el.finScrollWrap.classList.remove('is-loading');
          }
        }
      }

      async function openPixChargeModal(item) {
        showBoxError(el.pxError, '');
        el.pxSuccess.className = 'alert alert-ok';
        el.pxSuccess.textContent = '';
        var data = await apiFetch('/api/panel/appointments/' + encodeURIComponent(item.id) + '/pix', {
          method: 'POST'
        });
        state.pixCurrentApptId = item.id;
        el.pxSummary.textContent = item.patient.name + ' • ' + formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time) + ' • ' + data.amountFormatted;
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

        openOverlay(el.pixChargeModal);
      }

      function openPayModal(item) {
        showBoxError(el.payError, '');
        state.payCurrentApptId = item.id;
        var priceText = item.priceCents ? formatBrlFromCents(item.priceCents) : 'Sem valor definido';
        el.paySummary.textContent = item.patient.name + ' • ' + formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time) + ' (' + priceText + ')';
        el.payMethod.value = 'PIX';
        el.payNotes.value = '';
        openOverlay(el.payModal);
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
          dateTimeLabel: formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time),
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

      function applyReceiptLetterheadDom(item) {
        var prof = state.profile || {};
        var cfg = getEffectiveLetterheadConfig(false);
        var useLetterhead = Boolean(cfg.applyToReceipts);

        if (el.receiptPrintable) {
          el.receiptPrintable.style.setProperty('--lh-accent', cfg.accentHex || '#134a31');
        }
        if (el.rcLhHeader && el.rcDefaultHeader && el.rcTitleBar) {
          if (useLetterhead) {
            el.rcLhHeader.textContent = '';
            el.rcLhHeader.appendChild(buildLetterheadHeaderEl(cfg));
            el.rcLhHeader.classList.remove('hidden');
            el.rcDefaultHeader.classList.add('hidden');
            el.rcTitleBar.classList.remove('hidden');
          } else {
            el.rcLhHeader.textContent = '';
            el.rcLhHeader.classList.add('hidden');
            el.rcDefaultHeader.classList.remove('hidden');
            el.rcTitleBar.classList.add('hidden');
          }
        }
        el.rcProfName.textContent = cfg.headerName || prof.displayName || prof.name || 'Profissional';
        el.rcProfCrp.textContent = (cfg.headerCrp || prof.crp) ? 'CRP: ' + (cfg.headerCrp || prof.crp) : '';
        el.rcPatientName.textContent = item.patient.name || 'Paciente';
        el.rcPatientCpf.textContent = item.patient.cpf ? formatCpf(item.patient.cpf) : 'Não informado';
        el.rcSessionDate.textContent = formatDateBr(item.dateIso) + ' às ' + formatTimeDisplay(item.time);
        el.rcAmount.textContent = item.priceCents !== null && item.priceCents !== undefined ? formatBrlFromCents(item.priceCents) : 'R$ 0,00';
        el.rcMethod.textContent = item.paymentMethod ? (PAYMENT_METHOD_LABELS[item.paymentMethod] || item.paymentMethod) : 'Não informado';
        el.rcPaidAt.textContent = item.paidAt ? formatDateBr(item.paidAt.slice(0, 10)) : formatDateBr(getLocalTodayIso());

        if (el.rcLhSignature) {
          el.rcLhSignature.textContent = '';
          if (useLetterhead && cfg.showSignature && cfg.hasSignature && cfg.signatureUrl) {
            el.rcLhSignature.appendChild(buildLetterheadSignatureEl(cfg));
          }
        }
        if (el.rcLhFooter) {
          el.rcLhFooter.textContent = (useLetterhead && cfg.footerText) ? cfg.footerText : 'Emitido via VernaPsi';
        }
      }

      function openReceiptModal(item) {
        var rcIso = (item && item.dateIso ? String(item.dateIso).slice(0, 10) : '') || getLocalTodayIso();
        state.rcSuggestedTitle = 'Recibo-' + rcIso;
        applyReceiptLetterheadDom(item);
        openOverlay(el.receiptModal);
        if (!state.letterhead) {
          ensureLetterheadLoaded().then(function () {
            if (isOverlayOpen(el.receiptModal)) {
              applyReceiptLetterheadDom(item);
            }
          });
        }
      }

      /* ---------- Navegação de abas & sub-rotas ---------- */
      var TAB_TO_PATH = {
        overview: '/painel',
        'new-appointment': '/painel/nova-consulta',
        agenda: '/painel/agenda',
        requests: '/painel/pedidos',
        patients: '/painel/pacientes',
        'patient-form': '/painel/pacientes',
        finance: '/painel/financeiro',
        availability: '/painel/horarios',
        settings: '/painel/configuracoes'
      };

      var PATH_TO_TAB = {
        '/painel': 'overview',
        '/painel/meu-dia': 'overview',
        '/painel/nova-consulta': 'new-appointment',
        '/painel/agenda': 'agenda',
        '/painel/pedidos': 'requests',
        '/painel/pacientes': 'patients',
        '/painel/financeiro': 'finance',
        '/painel/horarios': 'availability',
        '/painel/configuracoes': 'settings'
      };

      var TAB_TITLES = {
        overview: 'Meu Dia · VernaPsi',
        'new-appointment': 'Nova consulta · VernaPsi',
        agenda: 'Agenda · VernaPsi',
        requests: 'Pedidos de agendamento · VernaPsi',
        patients: 'Pacientes · VernaPsi',
        'patient-form': 'Ficha do paciente · VernaPsi',
        finance: 'Financeiro · VernaPsi',
        availability: 'Horários e Bloqueios · VernaPsi',
        settings: 'Configurações · VernaPsi'
      };

      var TAB_MOBILE_TITLES = {
        overview: 'Meu Dia',
        'new-appointment': 'Nova consulta',
        agenda: 'Agenda',
        requests: 'Pedidos',
        patients: 'Pacientes',
        'patient-form': 'Ficha do paciente',
        finance: 'Financeiro',
        availability: 'Horários',
        settings: 'Configurações'
      };

      function normalizePathname(pathname) {
        var clean = String(pathname || '/painel').split('?')[0].split('#')[0];
        if (clean.length > 1) clean = clean.replace(/\/+$/, '');
        return clean || '/painel';
      }

      function resolveTabFromPathname(pathname) {
        var norm = normalizePathname(pathname);
        if (norm === '/login') {
          var nextParam = new URLSearchParams(window.location.search).get('next');
          if (nextParam) {
            var nextNorm = normalizePathname(nextParam);
            if (PATH_TO_TAB[nextNorm]) return PATH_TO_TAB[nextNorm];
          }
          return 'overview';
        }
        return PATH_TO_TAB[norm] || 'overview';
      }

      function isModifiedNavigationEvent(ev) {
        return Boolean(ev && (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0));
      }

      function syncRouteForTab(tabName, historyMode) {
        var nextTitle = TAB_TITLES[tabName] || 'Meu Dia · VernaPsi';
        if (document.title !== nextTitle) {
          document.title = nextTitle;
        }
        if (historyMode === 'none' || !window.history || typeof window.history.pushState !== 'function') {
          return;
        }
        var targetPath = TAB_TO_PATH[tabName] || '/painel';
        var currentPath = normalizePathname(window.location.pathname);
        if (currentPath === targetPath && !window.location.search) {
          return;
        }
        if (historyMode === 'replace' && typeof window.history.replaceState === 'function') {
          window.history.replaceState({ tab: tabName }, nextTitle, targetPath);
        } else if (currentPath !== targetPath) {
          window.history.pushState({ tab: tabName }, nextTitle, targetPath);
        }
      }

      var TAB_ATOMIC_HOLD_MS = 100;
      var INTENT_PREFETCH_DEBOUNCE_MS = 60;
      var intentPrefetchTimers = new Map();

      function shouldAllowIntentPrefetch() {
        if (!state.profile) return false;
        try {
          if (typeof navigator !== 'undefined' && navigator.connection && navigator.connection.saveData) {
            return false;
          }
        } catch (_err) {
          // ignore connection API errors
        }
        return true;
      }

      function getCurrentPatientsCacheUrl() {
        var params = new URLSearchParams();
        var q = el.patientSearch ? el.patientSearch.value.trim() : '';
        var st = el.patientFilterStatus ? el.patientFilterStatus.value : '';
        var grp = el.patientFilterGroup ? el.patientFilterGroup.value : '';
        if (q) params.set('q', q);
        if (st) params.set('status', st);
        if (grp) params.set('group', grp);
        params.set('page', String(state.patientsPage || 1));
        params.set('pageSize', String(state.patientsPageSize || 50));
        var qs = params.toString();
        return '/api/panel/patients' + (qs ? '?' + qs : '');
      }

      function getCurrentFinanceCacheUrl() {
        var monthIso = state.financeMonth || getLocalTodayIso().slice(0, 7);
        var qs = new URLSearchParams({
          month: monthIso,
          paymentStatus: (el.finFilterStatus && el.finFilterStatus.value) || 'ALL'
        });
        return '/api/panel/finance?' + qs.toString();
      }

      function getTabPrefetchPlan(tabName) {
        if (tabName === 'overview') {
          return { urls: ['/api/panel/overview', '/api/insights/today'], agendaWindow: null };
        }
        if (tabName === 'requests') {
          return { urls: ['/api/panel/booking-requests'], agendaWindow: null };
        }
        if (tabName === 'patients') {
          return { urls: [getCurrentPatientsCacheUrl()], agendaWindow: null };
        }
        if (tabName === 'finance') {
          return { urls: [getCurrentFinanceCacheUrl(), getAiInsightUrl('finance')], agendaWindow: null };
        }
        if (tabName === 'availability') {
          return { urls: ['/api/panel/availability', '/api/insights/occupancy'], agendaWindow: null };
        }
        if (tabName === 'agenda') {
          var cursorIso = state.agendaCursorIso || getLocalTodayIso();
          if (state.agendaView === 'year') {
            var targetYear = Number(cursorIso.slice(0, 4)) || new Date().getFullYear();
            return {
              urls: ['/api/panel/calendar/annual?' + new URLSearchParams({ year: String(targetYear) }).toString()],
              agendaWindow: null
            };
          }
          return {
            urls: [],
            agendaWindow: computeAgendaWindowRange(cursorIso, cursorIso)
          };
        }
        if (tabName === 'settings') {
          var settingsUrls = [];
          if (state.settingsPane === 'documents') settingsUrls.push('/api/panel/document-templates');
          if (state.settingsPane === 'evo-templates') settingsUrls.push('/api/panel/evolution-templates');
          if (state.settingsPane === 'letterhead') settingsUrls.push('/api/letterhead');
          if (state.settingsPane === 'sessions') settingsUrls.push('/api/panel/sessions');
          return { urls: settingsUrls, agendaWindow: null };
        }
        return { urls: [], agendaWindow: null };
      }

      function isTabPrimaryDataCached(tabName) {
        if (tabName === 'new-appointment' || tabName === 'patient-form' || tabName === 'settings') {
          return true;
        }
        var plan = getTabPrefetchPlan(tabName);
        if (plan.agendaWindow) {
          return Boolean(findCoveringAgendaWindowEntry(plan.agendaWindow.from, plan.agendaWindow.to));
        }
        if (plan.urls.length === 0) return true;
        return plan.urls.every(function (url) {
          return Boolean(getCachedEntry(url));
        });
      }

      function prefetchTabData(tabName) {
        if (!shouldAllowIntentPrefetch()) return;
        if (!tabName || tabName === state.activeTab) return;
        var plan = getTabPrefetchPlan(tabName);
        if (plan.agendaWindow) {
          var win = plan.agendaWindow;
          var covering = findCoveringAgendaWindowEntry(win.from, win.to);
          if (!covering || covering.isStale) {
            fetchAgendaWindowData(win.from, win.to).catch(function () {});
          }
        }
        plan.urls.forEach(function (url) {
          if (getCachedEntry(url) || panelInFlightGet.has(url)) return;
          fetchDedupedGet(url).catch(function () {});
        });
      }

      function cancelIntentPrefetch(tabName) {
        if (!tabName || !intentPrefetchTimers.has(tabName)) return;
        clearTimeout(intentPrefetchTimers.get(tabName));
        intentPrefetchTimers.delete(tabName);
      }

      function scheduleIntentPrefetch(tabName) {
        if (!shouldAllowIntentPrefetch()) return;
        if (!tabName || tabName === state.activeTab) return;
        cancelIntentPrefetch(tabName);
        var timer = setTimeout(function () {
          intentPrefetchTimers.delete(tabName);
          prefetchTabData(tabName);
        }, INTENT_PREFETCH_DEBOUNCE_MS);
        intentPrefetchTimers.set(tabName, timer);
      }

      function syncNavChromeForTab(tabName) {
        state.activeTab = tabName;
        if (tabName === 'agenda') {
          state.lastTimelineAutoScrollKey = '';
        }
        toggleMobileSidebar(false);
        if (window.VernaMotion && typeof window.VernaMotion.hideSidebarTooltip === 'function') {
          window.VernaMotion.hideSidebarTooltip();
        }
        [
          el.ptbrCalPopover,
          el.ptbrCalBackdrop,
          el.agendaContextMenu,
          el.slotQuickMenu,
          el.agendaFiltersPopover,
          el.agendaDayOptsPopover,
          el.agendaNewMenu
        ].forEach(function (ovNode) {
          if (ovNode && !ovNode.classList.contains('hidden')) {
            closeOverlay(ovNode, true);
          }
        });
        document.querySelectorAll('.cols-popover.is-open, .cols-popover:not(.hidden)').forEach(function (popEl) {
          closeOverlay(popEl, true);
        });
        var activeNavTab = tabName === 'patient-form' ? 'patients' : tabName;
        document.querySelectorAll('.nav-item').forEach(function (linkEl) {
          linkEl.classList.toggle('active', linkEl.getAttribute('data-tab') === activeNavTab);
        });
        document.querySelectorAll('.mbn-item[data-tab]').forEach(function (mbnEl) {
          mbnEl.classList.toggle('active', mbnEl.getAttribute('data-tab') === activeNavTab);
        });
        if (el.mbnMoreBtn) {
          var isMoreTab = activeNavTab === 'new-appointment' || activeNavTab === 'requests' || activeNavTab === 'availability' || activeNavTab === 'settings';
          el.mbnMoreBtn.classList.toggle('active', isMoreTab);
        }
        if (window.VernaMotion && typeof window.VernaMotion.syncNavIndicators === 'function') {
          window.VernaMotion.syncNavIndicators(false);
        }
        if (el.mobileScreenTitle) {
          el.mobileScreenTitle.textContent = TAB_MOBILE_TITLES[tabName] || 'Meu Dia';
        }
        if (el.newApptOpenBtn) {
          el.newApptOpenBtn.classList.toggle('hidden', tabName === 'new-appointment');
        }
        if (el.mobileQuickAddBtn) {
          el.mobileQuickAddBtn.classList.toggle('hidden', tabName === 'new-appointment');
        }
      }

      function revealTabSectionDom(tabName, prevTab) {
        // Pass 1: immediately hide every inactive tab panel & cancel any in-flight entrance before showing the target tab
        state.mountedTabs = state.mountedTabs || {};
        var targetId = 'tab-' + tabName;
        var allTabSections = document.querySelectorAll('.main-area > section[id^="tab-"]');
        for (var i = 0; i < allTabSections.length; i += 1) {
          var sec = allTabSections[i];
          if (sec.id !== targetId) {
            if (window.VernaMotion && typeof window.VernaMotion.cancelSectionAnimation === 'function') {
              window.VernaMotion.cancelSectionAnimation(sec);
            }
            if (sec._enterTimer) {
              clearTimeout(sec._enterTimer);
              sec._enterTimer = null;
            }
            sec.classList.remove('ui-enter', 'content-enter-active', 'content-reveal', 'vm-dir-prev', 'vm-dir-next', 'vm-drill-forward', 'vm-drill-back', 'vm-route-mounting');
            sec.classList.add('hidden');
            sec.setAttribute('aria-hidden', 'true');
          }
        }
        // Pass 2: reveal exclusively the active tab (suppress mount transitions on cold first open)
        var nextSec = document.getElementById(targetId);
        var isFirstTabMount = Boolean(nextSec && !state.mountedTabs[tabName]);
        if (nextSec) {
          if (isFirstTabMount) {
            state.mountedTabs[tabName] = true;
            if (window.VernaMotion && typeof window.VernaMotion.guardRouteFirstMount === 'function') {
              window.VernaMotion.guardRouteFirstMount(nextSec);
            }
          }
          nextSec.classList.remove('hidden');
          nextSec.setAttribute('aria-hidden', 'false');
        }
        if (prevTab && prevTab !== tabName && typeof window.scrollTo === 'function') {
          window.scrollTo(0, 0);
        }
      }

      function applyTabVisibilityDom(tabName) {
        var prevTab = state.activeTab;
        syncNavChromeForTab(tabName);
        revealTabSectionDom(tabName, prevTab);
      }

      function loadTabData(tabName, skipAutoInit) {
        if (tabName === 'overview') return loadOverview();
        if (tabName === 'new-appointment' && !skipAutoInit) return openNewAppointmentScreen();
        if (tabName === 'agenda') return loadAgenda();
        if (tabName === 'requests') {
          el.requestsWaBanner.classList.remove('visible');
          return loadBookingRequests();
        }
        if (tabName === 'patients') return loadPatients();
        if (tabName === 'finance') return loadFinance();
        if (tabName === 'availability') return loadAvailability();
        if (tabName === 'settings') {
          var jobs = [loadGoogleCalendarsSettings().catch(function () {})];
          if (state.settingsPane === 'documents') {
            jobs.push(loadDocumentTemplates());
          }
          if (state.settingsPane === 'evo-templates') {
            jobs.push(loadEvolutionTemplates());
          }
          if (state.settingsPane === 'letterhead') {
            jobs.push(loadLetterheadSettings());
          }
          if (state.settingsPane === 'sessions') {
            jobs.push(loadActiveSessions());
          }
          return Promise.all(jobs);
        }
        return Promise.resolve();
      }

      function switchTab(tabName, skipAutoInit, historyMode) {
        var prevTab = state.activeTab;
        var switchSeq = (state.tabSwitchSeq || 0) + 1;
        state.tabSwitchSeq = switchSeq;
        cancelIntentPrefetch(tabName);

        var wasCached = prevTab === tabName || isTabPrimaryDataCached(tabName);
        syncNavChromeForTab(tabName);
        syncRouteForTab(tabName, historyMode || 'push');

        var revealed = false;
        var holdTimer = null;
        var rafFn = typeof window.requestAnimationFrame === 'function'
          ? window.requestAnimationFrame
          : function (cb) { return setTimeout(cb, 0); };

        function commitReveal() {
          if (revealed || switchSeq !== state.tabSwitchSeq) return;
          revealed = true;
          if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
          }
          rafFn(function () {
            if (switchSeq !== state.tabSwitchSeq) return;
            revealTabSectionDom(tabName, prevTab);
            var activeSection = document.getElementById('tab-' + tabName);
            if (activeSection && prevTab !== tabName) {
              if (window.VernaMotion && typeof window.VernaMotion.markNavigation === 'function') {
                window.VernaMotion.markNavigation('tab:' + tabName);
              }
              if (
                prevTab === 'patients' &&
                tabName === 'patient-form' &&
                window.VernaMotion &&
                typeof window.VernaMotion.animateDirectionalDrill === 'function'
              ) {
                window.VernaMotion.animateDirectionalDrill(activeSection, 'forward');
              } else if (
                prevTab === 'patient-form' &&
                tabName === 'patients' &&
                window.VernaMotion &&
                typeof window.VernaMotion.animateDirectionalDrill === 'function'
              ) {
                window.VernaMotion.animateDirectionalDrill(activeSection, 'back');
              } else {
                animateSectionEnter(activeSection, null, { interrupt: true });
              }
            }
            if (window.VernaMotion && typeof window.VernaMotion.syncSegmentedControls === 'function') {
              window.VernaMotion.syncSegmentedControls(true);
            }
          });
        }

        var loadPromise = Promise.resolve(loadTabData(tabName, skipAutoInit)).catch(function (e) {
          if (e && e.message) showAlert(e.message, 'error');
        });

        if (wasCached) {
          commitReveal();
        } else {
          holdTimer = setTimeout(commitReveal, TAB_ATOMIC_HOLD_MS);
          loadPromise.finally(commitReveal);
        }
      }

      document.querySelectorAll('.nav-item, .mbn-item[data-tab]').forEach(function (linkEl) {
        var targetTab = linkEl.getAttribute('data-tab');
        if (targetTab) {
          if (linkEl.classList.contains('nav-item')) {
            linkEl.addEventListener('pointerenter', function () {
              scheduleIntentPrefetch(targetTab);
            });
            linkEl.addEventListener('focusin', function () {
              scheduleIntentPrefetch(targetTab);
            });
            linkEl.addEventListener('pointerleave', function () {
              cancelIntentPrefetch(targetTab);
            });
          } else {
            linkEl.addEventListener('touchstart', function () {
              scheduleIntentPrefetch(targetTab);
            }, { passive: true });
          }
        }
        linkEl.addEventListener('click', function (ev) {
          if (isModifiedNavigationEvent(ev)) return;
          ev.preventDefault();
          showAlert('');
          switchTab(targetTab, false, 'push');
        });
      });

      if (el.mbnMoreBtn) {
        el.mbnMoreBtn.addEventListener('click', function () {
          toggleMobileSidebar(true);
        });
      }

      if (el.brandHomeBtn) {
        el.brandHomeBtn.addEventListener('click', function (ev) {
          if (isModifiedNavigationEvent(ev)) return;
          ev.preventDefault();
          showAlert('');
          switchTab('overview', false, 'push');
          toggleMobileSidebar(false);
          if (typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
      }

      window.addEventListener('popstate', function () {
        if (!state.profile) return;
        showAlert('');
        var tabFromUrl = resolveTabFromPathname(window.location.pathname);
        switchTab(tabFromUrl, false, 'none');
      });
      el.menuToggleBtn.addEventListener('click', function () { toggleMobileSidebar(true); });
      el.sidebarCloseBtn.addEventListener('click', function () { toggleMobileSidebar(false); });
      el.sidebarBackdrop.addEventListener('click', function () { toggleMobileSidebar(false); });

      function flashButtonCopied(btn, copiedText, defaultText) {
        if (!btn) return;
        if (window.VernaMotion && typeof window.VernaMotion.flashCopied === 'function') {
          window.VernaMotion.flashCopied(btn, copiedText, defaultText, 1600);
          return;
        }
        if (btn._copyTimer) clearTimeout(btn._copyTimer);
        var labelTarget = btn.querySelector('span') || btn;
        labelTarget.textContent = copiedText;
        btn.classList.add('is-copied');
        btn._copyTimer = setTimeout(function () {
          labelTarget.textContent = defaultText;
          btn.classList.remove('is-copied');
          btn._copyTimer = null;
        }, 1600);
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

      async function performLogout() {
        toggleMobileSidebar(false);
        clearPanelMemoryCache();
        try {
          var res = await fetch('/auth/logout', { method: 'POST' });
          if (!res.ok) throw new Error('Não foi possível encerrar a sessão.');
          window.location.href = '/login';
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Erro ao sair do painel.', 'error');
        }
      }

      el.logoutBtn.addEventListener('click', performLogout);
      if (el.mobileLogoutBtn) {
        el.mobileLogoutBtn.addEventListener('click', performLogout);
      }

      document.querySelectorAll('a[href^="/auth/google"]').forEach(function (gLink) {
        gLink.addEventListener('click', function () {
          clearPanelMemoryCache();
        });
      });

      el.newApptOpenBtn.addEventListener('click', function () { openNewAppointmentScreen(); });
      if (el.mobileQuickAddBtn) {
        el.mobileQuickAddBtn.addEventListener('click', function () { openNewAppointmentScreen(); });
      }
      el.ovwPendingActionBtn.addEventListener('click', function () { switchTab('requests'); });
      el.ovwSeeAllRequestsBtn.addEventListener('click', function () { switchTab('requests'); });
      el.agendaRequestsBtn.addEventListener('click', function () { switchTab('requests'); });
      if (el.ovwFocusToggleBtn) {
        el.ovwFocusToggleBtn.addEventListener('click', function () {
          applyOverviewFocusMode(!state.focusMode);
        });
      }
      if (el.ovwFocusEmptyNewBtn) {
        el.ovwFocusEmptyNewBtn.addEventListener('click', function () {
          openNewAppointmentScreen({ date: (state.myDayData && state.myDayData.todayDateIso) || getLocalTodayIso() });
        });
      }
      function runRefreshWithFeedback(btn, taskFn, targetContainer) {
        if (window.VernaMotion && typeof window.VernaMotion.runRefreshButtonFeedback === 'function') {
          return window.VernaMotion.runRefreshButtonFeedback(btn, taskFn, targetContainer).catch(function (e) {
            if (e && e.message) showAlert(e.message, 'error');
          });
        }
        return Promise.resolve().then(taskFn).catch(function (e) {
          if (e && e.message) showAlert(e.message, 'error');
        });
      }

      el.ovwRefreshBtn.addEventListener('click', function () {
        runRefreshWithFeedback(el.ovwRefreshBtn, function () { return loadOverview(true); }, el.tabOverview);
      });
      el.refreshApptsBtn.addEventListener('click', function () {
        runRefreshWithFeedback(el.refreshApptsBtn, function () { return loadAgenda(true); }, el.agendaLayout);
      });
      el.refreshRequestsBtn.addEventListener('click', function () {
        runRefreshWithFeedback(el.refreshRequestsBtn, function () { return loadBookingRequests(true); }, el.requestsList);
      });
      if (el.refreshPatientsBtn) {
        el.refreshPatientsBtn.addEventListener('click', function () {
          runRefreshWithFeedback(el.refreshPatientsBtn, function () { return loadPatients(undefined, true, false); }, el.patientsTbody);
        });
      }

      /* ---------- Modais Stage 2: Tarefas, Reagendamento, Bloqueio de Período, Lista de Espera ---------- */
      var agendaItemOnSaveRefresh = null;

      function updateAgendaItemTimesVisibility() {
        if (!el.aiTimesRow || !el.aiAllDay) return;
        el.aiTimesRow.classList.toggle('hidden', el.aiAllDay.checked);
      }

      function openAgendaItemModal(item, prefill, onSaved) {
        if (!el.agendaItemModal) return;
        agendaItemOnSaveRefresh = typeof onSaved === 'function' ? onSaved : loadAgenda;
        showBoxError(el.aiError, '');
        populateAgendaPatientSelects(undefined, item ? (item.patientId || '') : ((prefill && prefill.patientId) || ''));
        if (state.patients.length === 0) {
          apiFetch('/api/panel/patients')
            .then(function (d) {
              state.patients = d.patients || [];
              populateAgendaPatientSelects(undefined, item ? (item.patientId || '') : ((prefill && prefill.patientId) || ''));
            })
            .catch(function () {});
        }

        if (item) {
          state.editingAgendaItemId = item.id;
          el.aiModalTitle.textContent = 'Editar tarefa ou compromisso';
          el.aiTitle.value = item.title || '';
          el.aiCategory.value = item.category || 'PERSONAL';
          setDateIso(el.aiDate, item.dateIso || getLocalTodayIso(), false);
          el.aiAllDay.checked = Boolean(item.allDay);
          setTimeInputValue(el.aiStart, item.startTime || '09:00');
          setTimeInputValue(el.aiEnd, item.endTime || '10:00');
          el.aiBlocksAvailability.checked = Boolean(item.blocksAvailability);
          el.aiPatient.value = item.patientId || '';
          el.aiNotes.value = item.notes || '';
          el.aiToggleCompleteBtn.classList.remove('hidden');
          el.aiToggleCompleteBtn.textContent = item.completed ? 'Reabrir' : 'Concluir';
          el.aiDeleteBtn.classList.remove('hidden');
        } else {
          state.editingAgendaItemId = null;
          el.aiModalTitle.textContent = 'Nova tarefa ou compromisso';
          el.aiTitle.value = (prefill && prefill.title) || '';
          el.aiCategory.value = (prefill && prefill.category) || 'PERSONAL';
          setDateIso(el.aiDate, (prefill && prefill.dateIso) || state.agendaCursorIso || getLocalTodayIso(), false);
          el.aiAllDay.checked = Boolean(prefill && prefill.allDay);
          var defStart = (prefill && prefill.startTime) || '09:00';
          var sm = toMins(defStart);
          var defEnd = (prefill && prefill.endTime) || (sm !== null ? minsToTime(Math.min(23 * 60 + 55, sm + 60)) : '10:00');
          setTimeInputValue(el.aiStart, defStart);
          setTimeInputValue(el.aiEnd, defEnd);
          el.aiBlocksAvailability.checked = Boolean(prefill && prefill.blocksAvailability);
          el.aiPatient.value = (prefill && prefill.patientId) || '';
          el.aiNotes.value = '';
          el.aiToggleCompleteBtn.classList.add('hidden');
          el.aiDeleteBtn.classList.add('hidden');
        }
        updateAgendaItemTimesVisibility();
        updateTimeInputPlaceholders();
        openOverlay(el.agendaItemModal);
        el.aiTitle.focus();
      }

      function openRescheduleModal(appt, onSaved, prefill) {
        if (!el.rescheduleModal || !appt) return;
        state.rescheduleAppt = appt;
        state.rescheduleOnRefresh = typeof onSaved === 'function' ? onSaved : loadAgenda;
        showBoxError(el.rsError, '');

        el.rsSummary.textContent = '';
        var sTitle = document.createElement('strong');
        sTitle.className = 'privacy-blur';
        sTitle.textContent = (appt.patient && appt.patient.name) || 'Paciente';
        var sSub = document.createElement('div');
        sSub.className = 'item-meta';
        sSub.style.marginTop = '2px';
        sSub.textContent = 'Atual: ' + formatDateBr(appt.dateIso) + ' · ' + formatTimeRangeDisplay(appt.time, appt.endTime, ' – ');
        el.rsSummary.appendChild(sTitle);
        el.rsSummary.appendChild(sSub);

        setDateIso(el.rsDate, (prefill && prefill.date) || appt.dateIso || getLocalTodayIso(), false);
        setTimeInputValue(el.rsStart, (prefill && prefill.time) || appt.time || '09:00');
        setTimeInputValue(el.rsEnd, (prefill && prefill.endTime) || appt.endTime || '09:50');
        if (el.rsScopeSingle) el.rsScopeSingle.checked = true;
        if (el.rsScopeWrap) {
          el.rsScopeWrap.classList.toggle('hidden', !appt.recurrenceGroupId);
        }
        updateTimeInputPlaceholders();
        openOverlay(el.rescheduleModal);
      }

      function resetBlockRangeConfirmation() {
        state.blockRangePendingConfirm = false;
        if (el.brImpactBox) el.brImpactBox.classList.add('hidden');
        if (el.brImpactList) el.brImpactList.textContent = '';
        if (el.brSubmitBtn) el.brSubmitBtn.textContent = 'Bloquear período';
      }

      function openBlockRangeModal() {
        if (!el.blockRangeModal) return;
        showBoxError(el.brError, '');
        var baseIso = state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso();
        setDateIso(el.brStartDate, baseIso, false);
        setDateIso(el.brEndDate, baseIso, false);
        el.brReason.value = '';
        resetBlockRangeConfirmation();
        openOverlay(el.blockRangeModal);
      }

      async function openWaitlistModal(forceRefresh) {
        if (!el.waitlistModal || !el.wlBody) return;
        openOverlay(el.waitlistModal);
        try {
          await swrFetch(
            '/api/panel/waiting-list',
            function (res) {
              var patients = (res && res.patients) || [];
              if (el.agendaWaitlistBadge) el.agendaWaitlistBadge.textContent = String(patients.length);
              el.wlBody.textContent = '';
              if (patients.length === 0) {
                el.wlBody.appendChild(
                  createEmptyState(
                    'Nenhum paciente ativo está marcado na lista de espera.',
                    'Marque um paciente na ficha dele para facilitar encaixes quando surgir um horário.',
                    null,
                    null,
                    'users'
                  )
                );
                return;
              }
              patients.forEach(function (pat) {
                var row = document.createElement('div');
                row.className = 'waiting-list-item';

                var main = document.createElement('div');
                main.className = 'waiting-list-item-main';
                var nm = document.createElement('strong');
                nm.className = 'privacy-blur';
                nm.style.fontSize = '0.9rem';
                nm.textContent = pat.name || 'Paciente';
                main.appendChild(nm);

                var meta = document.createElement('div');
                meta.className = 'item-meta';
                meta.style.fontSize = '0.78rem';
                var ph = document.createElement('span');
                ph.className = 'privacy-blur';
                ph.textContent = formatBrPhone(extractBrPhoneDigits(pat.phone));
                meta.appendChild(ph);
                if (pat.waitingListPreference) {
                  meta.appendChild(document.createTextNode(' · ' + pat.waitingListPreference));
                }
                main.appendChild(meta);

                var actions = document.createElement('div');
                actions.className = 'item-actions';
                if (pat.whatsappUrl) {
                  var wa = document.createElement('a');
                  wa.className = 'btn btn-secondary btn-sm';
                  wa.href = pat.whatsappUrl;
                  wa.target = '_blank';
                  wa.rel = 'noopener noreferrer';
                  wa.textContent = 'WhatsApp';
                  actions.appendChild(wa);
                }
                var agBtn = document.createElement('button');
                agBtn.type = 'button';
                agBtn.className = 'btn btn-primary btn-sm';
                agBtn.textContent = 'Agendar';
                agBtn.addEventListener('click', function () {
                  closeOverlay(el.waitlistModal);
                  var fullPat = (state.patients || []).find(function (p) { return p.id === pat.id; }) || pat;
                  openNewAppointmentScreen({
                    date: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso(),
                    modality: pat.preferredModality || undefined,
                    patient: fullPat
                  });
                });
                actions.appendChild(agBtn);

                row.appendChild(main);
                row.appendChild(actions);
                el.wlBody.appendChild(row);
              });
            },
            {
              force: forceRefresh === true,
              onLoading: function () {
                renderCardListSkeleton(el.wlBody, 3);
              }
            }
          );
        } catch (err) {
          el.wlBody.textContent = '';
          var errBox = document.createElement('div');
          errBox.className = 'empty';
          errBox.textContent = (err && err.message) || 'Não foi possível carregar a lista de espera.';
          el.wlBody.appendChild(errBox);
        }
      }

      /* ---------- Agenda Views & Nav ---------- */
      if (el.viewYearBtn) el.viewYearBtn.addEventListener('click', function () { state.agendaView = 'year'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewMonthBtn.addEventListener('click', function () { state.agendaView = 'month'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewWeekBtn.addEventListener('click', function () { state.agendaView = 'week'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewDayBtn.addEventListener('click', function () { state.agendaView = 'day'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      el.viewListBtn.addEventListener('click', function () { state.agendaView = 'list'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });

      if (el.agendaTypeAll) el.agendaTypeAll.addEventListener('click', function () { state.agendaTypeFilter = 'all'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      if (el.agendaTypeSessions) el.agendaTypeSessions.addEventListener('click', function () { state.agendaTypeFilter = 'sessions'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });
      if (el.agendaTypeTasks) el.agendaTypeTasks.addEventListener('click', function () { state.agendaTypeFilter = 'tasks'; loadAgenda().catch(function (e) { showAlert(e.message, 'error'); }); });

      if (el.agendaSideToggleBtn) {
        el.agendaSideToggleBtn.addEventListener('click', function () {
          applyAgendaSidebarOpen(!state.agendaSidebarOpen, true);
        });
      }
      if (el.agendaMiniPrev) {
        el.agendaMiniPrev.addEventListener('click', function () {
          var baseMonth = state.agendaMiniMonthIso || (state.agendaCursorIso || getLocalTodayIso()).slice(0, 7);
          state.agendaMiniMonthIso = addMonthsIso(baseMonth, -1);
          renderAgendaMiniCalendar();
          if (window.VernaMotion && typeof window.VernaMotion.animateDirectionalSwap === 'function') {
            window.VernaMotion.animateDirectionalSwap(el.agendaMiniGrid, 'prev');
          }
        });
      }
      if (el.agendaMiniNext) {
        el.agendaMiniNext.addEventListener('click', function () {
          var baseMonth = state.agendaMiniMonthIso || (state.agendaCursorIso || getLocalTodayIso()).slice(0, 7);
          state.agendaMiniMonthIso = addMonthsIso(baseMonth, 1);
          renderAgendaMiniCalendar();
          if (window.VernaMotion && typeof window.VernaMotion.animateDirectionalSwap === 'function') {
            window.VernaMotion.animateDirectionalSwap(el.agendaMiniGrid, 'next');
          }
        });
      }
      [
        [el.layerSessions, 'sessions'],
        [el.layerPending, 'pending'],
        [el.layerTasks, 'tasks'],
        [el.layerBlocks, 'blocks'],
        [el.layerGcal, 'gcal']
      ].forEach(function (pair) {
        var boxEl = pair[0];
        var keyName = pair[1];
        if (!boxEl) return;
        boxEl.addEventListener('change', function () {
          if (!state.agendaLayers) state.agendaLayers = loadAgendaLayers();
          state.agendaLayers[keyName] = Boolean(boxEl.checked);
          saveAgendaLayers(state.agendaLayers);
          applyAgendaLayerAttributes();
        });
      });

      if (el.agendaDayOptsBtn && el.agendaDayOptsPopover) {
        el.agendaDayOptsBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (el.agendaNewMenu) closeOverlay(el.agendaNewMenu);
          if (el.agendaFiltersPopover) closeOverlay(el.agendaFiltersPopover);
          var opening = !isOverlayOpen(el.agendaDayOptsPopover);
          if (opening) {
            syncAgendaDayOptsUI();
            openOverlay(el.agendaDayOptsPopover);
            positionAgendaDayOptsPopover();
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(function () {
                if (isOverlayOpen(el.agendaDayOptsPopover)) positionAgendaDayOptsPopover();
              });
            }
          } else {
            closeOverlay(el.agendaDayOptsPopover);
          }
          el.agendaDayOptsBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        });
        el.agendaDayOptsPopover.addEventListener('click', function (ev) { ev.stopPropagation(); });
      }
      if (el.agendaDayCountGrid) {
        el.agendaDayCountGrid.addEventListener('click', function (ev) {
          var btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
          if (!btn) return;
          var modeAttr = btn.getAttribute('data-day-mode');
          var countAttr = btn.getAttribute('data-day-count');
          if (modeAttr === 'workweek') {
            state.agendaDayMode = 'workweek';
            state.agendaDayCount = 5;
          } else if (countAttr) {
            state.agendaDayMode = 'days';
            state.agendaDayCount = Math.max(1, Math.min(7, Number(countAttr) || 1));
          } else {
            return;
          }
          saveAgendaDayPref(state.agendaDayMode, state.agendaDayCount);
          state.agendaView = 'day';
          syncAgendaDayOptsUI();
          closeAgendaDayOptsPopover();
          loadAgenda({ skipAnim: true }).catch(function (e) { showAlert(e.message, 'error'); });
        });
      }
      if (el.agendaTimeScaleRow) {
        el.agendaTimeScaleRow.addEventListener('click', function (ev) {
          var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-time-scale]') : null;
          if (!btn) return;
          var sc = Number(btn.getAttribute('data-time-scale'));
          if (sc !== 15 && sc !== 30 && sc !== 60) return;
          var prevScale = getEffectiveDayTimeScale();
          var prevPx = prevScale === 15 ? 120 : (prevScale === 60 ? 48 : 60);
          var newPx = sc === 15 ? 120 : (sc === 60 ? 48 : 60);
          var currentWrap = el.dayApptsList ? el.dayApptsList.querySelector('.timeline-wrap') : null;
          if (currentWrap) {
            state.pendingAgendaScrollTop = Math.round((currentWrap.scrollTop / prevPx) * newPx);
          }
          state.agendaTimeScale = sc;
          saveAgendaTimeScale(sc);
          state.agendaView = 'day';
          syncAgendaDayOptsUI();
          closeAgendaDayOptsPopover();
          loadAgenda({ skipAnim: true }).catch(function (e) { showAlert(e.message, 'error'); });
        });
      }

      if (el.agendaMobileMoreBtn && el.tabAgenda) {
        el.agendaMobileMoreBtn.addEventListener('click', function () {
          var expanded = el.tabAgenda.classList.toggle('is-mobile-expanded');
          el.agendaMobileMoreBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        });
      }

      function positionAgendaFiltersPopover() {
        if (!el.agendaFiltersPopover || !el.agendaFiltersBtn) return;
        ensureBodyOverlayMount(el.agendaFiltersPopover);
        var btnRect = el.agendaFiltersBtn.getBoundingClientRect();
        var popW = Math.min(window.innerWidth - 24, el.agendaFiltersPopover.offsetWidth || 296);
        var popH = el.agendaFiltersPopover.offsetHeight || 260;
        var margin = 12;
        var maxLeft = Math.max(margin, window.innerWidth - popW - margin);
        var rawLeft = btnRect.right - popW;
        var left = Math.round(Math.min(maxLeft, Math.max(margin, rawLeft)));
        var spaceBelow = window.innerHeight - btnRect.bottom - margin;
        var spaceAbove = btnRect.top - margin;
        var flipVertical = spaceBelow < popH + 6 && spaceAbove > spaceBelow;
        var rawTop = flipVertical ? btnRect.top - popH - 6 : btnRect.bottom + 6;
        var maxTop = Math.max(margin, window.innerHeight - popH - margin);
        var top = Math.round(Math.min(maxTop, Math.max(margin, rawTop)));
        el.agendaFiltersPopover.style.left = left + 'px';
        el.agendaFiltersPopover.style.top = top + 'px';
        el.agendaFiltersPopover.style.transformOrigin = (flipVertical ? 'bottom ' : 'top ') + 'right';
      }

      if (el.agendaFiltersBtn && el.agendaFiltersPopover) {
        el.agendaFiltersBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (el.agendaNewMenu) closeOverlay(el.agendaNewMenu);
          closeAgendaDayOptsPopover();
          var opening = !isOverlayOpen(el.agendaFiltersPopover);
          if (opening) {
            openOverlay(el.agendaFiltersPopover);
            positionAgendaFiltersPopover();
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(function () {
                if (isOverlayOpen(el.agendaFiltersPopover)) positionAgendaFiltersPopover();
              });
            }
          } else {
            closeOverlay(el.agendaFiltersPopover);
          }
          el.agendaFiltersBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        });
        el.agendaFiltersPopover.addEventListener('click', function (ev) { ev.stopPropagation(); });
      }
      if (el.afShow24h) {
        el.afShow24h.addEventListener('change', function () {
          state.agendaShow24h = Boolean(el.afShow24h.checked);
          loadAgenda({ skipAnim: true }).catch(function (e) { showAlert(e.message, 'error'); });
        });
      }
      if (el.afApplyBtn) {
        el.afApplyBtn.addEventListener('click', function () {
          state.agendaFilters = {
            patientId: el.afPatient ? el.afPatient.value : '',
            modality: el.afModality ? el.afModality.value : '',
            pendingPayment: el.afPayPending ? Boolean(el.afPayPending.checked) : false,
            missingEvolution: el.afNoEvolution ? Boolean(el.afNoEvolution.checked) : false
          };
          if (el.afShow24h) state.agendaShow24h = Boolean(el.afShow24h.checked);
          if (el.agendaFiltersPopover) closeOverlay(el.agendaFiltersPopover);
          if (el.agendaFiltersBtn) el.agendaFiltersBtn.setAttribute('aria-expanded', 'false');
          loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
        });
      }
      if (el.afClearBtn) {
        el.afClearBtn.addEventListener('click', function () {
          state.agendaFilters = { patientId: '', modality: '', pendingPayment: false, missingEvolution: false };
          state.agendaShow24h = false;
          if (el.afPatient) {
            el.afPatient.value = '';
            if (typeof el.afPatient._syncCombobox === 'function') el.afPatient._syncCombobox();
          }
          if (el.afModality) el.afModality.value = '';
          if (el.afPayPending) el.afPayPending.checked = false;
          if (el.afNoEvolution) el.afNoEvolution.checked = false;
          if (el.afShow24h) el.afShow24h.checked = false;
          if (el.agendaFiltersPopover) closeOverlay(el.agendaFiltersPopover);
          if (el.agendaFiltersBtn) el.agendaFiltersBtn.setAttribute('aria-expanded', 'false');
          loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
        });
      }
      if (el.agendaCopyFreeBtn) {
        el.agendaCopyFreeBtn.addEventListener('click', async function () {
          var btn = el.agendaCopyFreeBtn;
          if (btn.disabled) return;
          btn.disabled = true;
          try {
            var todayIso = getLocalTodayIso();
            var targetDates = [];
            if (state.agendaView === 'week') {
              var wStart = getSundayIsoFromIso(state.agendaCursorIso || todayIso);
              for (var wi = 0; wi < 7; wi += 1) {
                var wd = addDaysIso(wStart, wi);
                if (wd >= todayIso) targetDates.push(wd);
              }
            } else if (state.agendaView === 'day') {
              targetDates = getAgendaDayRangeDates().filter(function (d) { return d >= todayIso; });
            }
            if (targetDates.length === 0) {
              var cursor = todayIso;
              while (targetDates.length < 5) {
                var isoWd = getIsoWeekdayFromDateIso(cursor);
                if (isoWd >= 1 && isoWd <= 5) targetDates.push(cursor);
                cursor = addDaysIso(cursor, 1);
              }
            }
            var fromIso = targetDates[0];
            var toIso = targetDates[targetDates.length - 1];
            var years = [Number(fromIso.slice(0, 4)), Number(toIso.slice(0, 4))];
            await ensureHolidaysLoadedForYears(years, false).catch(function () {});
            var winPayload = await fetchAgendaWindowData(fromIso, toIso);
            var slice = sliceAgendaWindowPayload(winPayload, fromIso, toIso);
            var tasksByDate = expandAgendaItemsByDate(slice.items || [], fromIso, toIso);
            var daySlotsList = targetDates.map(function (dIso) {
              return {
                dateIso: dIso,
                slots: computeFreeSlotsForDay(
                  dIso,
                  (slice.appointments || []).filter(function (a) { return a.dateIso === dIso; }),
                  tasksByDate[dIso] || [],
                  slice.overrides || [],
                  slice.rules || [],
                  { excludePast: true }
                )
              };
            });
            var text = formatFreeSlotsForWhatsApp(daySlotsList);
            if (!text) {
              showAlert('Nenhum horário livre encontrado no período selecionado.', 'warn');
              return;
            }
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              await navigator.clipboard.writeText(text);
            } else {
              var tmp = document.createElement('textarea');
              tmp.value = text;
              tmp.setAttribute('readonly', 'true');
              tmp.style.position = 'fixed';
              tmp.style.opacity = '0';
              document.body.appendChild(tmp);
              tmp.select();
              document.execCommand('copy');
              document.body.removeChild(tmp);
            }
            showAlert('Horários livres copiados para enviar ao paciente.', 'ok');
          } catch (err) {
            showAlert((err && err.message) || 'Não foi possível copiar os horários livres.', 'error');
          } finally {
            btn.disabled = false;
          }
        });
      }

      if (el.agendaNewBtn && el.agendaNewMenu) {
        el.agendaNewBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (el.agendaFiltersPopover) closeOverlay(el.agendaFiltersPopover);
          closeAgendaDayOptsPopover();
          var opening = !isOverlayOpen(el.agendaNewMenu);
          if (opening) openOverlay(el.agendaNewMenu);
          else closeOverlay(el.agendaNewMenu);
          el.agendaNewBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        });
      }
      if (el.agendaNewSessionBtn) {
        el.agendaNewSessionBtn.addEventListener('click', function () {
          if (el.agendaNewMenu) closeOverlay(el.agendaNewMenu);
          openNewAppointmentScreen({ date: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso() });
        });
      }
      if (el.agendaNewTaskBtn) {
        el.agendaNewTaskBtn.addEventListener('click', function () {
          if (el.agendaNewMenu) closeOverlay(el.agendaNewMenu);
          openAgendaItemModal(null, { dateIso: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso() }, loadAgenda);
        });
      }
      if (el.agendaWaitlistBtn) {
        el.agendaWaitlistBtn.addEventListener('click', function () {
          openWaitlistModal();
        });
      }
      if (el.agendaBlockRangeBtn) {
        el.agendaBlockRangeBtn.addEventListener('click', function () {
          openBlockRangeModal();
        });
      }
      if (el.monthSelectedNewTaskBtn) {
        el.monthSelectedNewTaskBtn.addEventListener('click', function () {
          openAgendaItemModal(null, { dateIso: state.monthSelectedDateIso || state.agendaCursorIso || getLocalTodayIso() }, loadAgenda);
        });
      }

      if (el.sqSessionBtn) {
        el.sqSessionBtn.addEventListener('click', function () {
          var tgt = state.slotQuickTarget;
          closeSlotQuickMenu();
          if (tgt) openNewAppointmentScreen({ date: tgt.dateIso, time: tgt.time, endTime: tgt.endTime || undefined });
        });
      }
      if (el.sqTaskBtn) {
        el.sqTaskBtn.addEventListener('click', function () {
          var tgt = state.slotQuickTarget;
          closeSlotQuickMenu();
          if (tgt) openAgendaItemModal(null, { dateIso: tgt.dateIso, startTime: tgt.time, endTime: tgt.endTime || undefined }, loadAgenda);
        });
      }
      if (el.sqBlockBtn) {
        el.sqBlockBtn.addEventListener('click', function () {
          var tgt = state.slotQuickTarget;
          closeSlotQuickMenu();
          if (tgt) openBlockCreateModal(tgt.dateIso, tgt.time, tgt.endTime || undefined);
        });
      }
      if (el.sqCancelBtn) {
        el.sqCancelBtn.addEventListener('click', function () {
          closeSlotQuickMenu();
        });
      }

      if (el.amcCancelBtn) {
        el.amcCancelBtn.addEventListener('click', function () {
          closeAgendaMoveConfirmModal(true);
        });
      }
      if (el.amcClose) {
        el.amcClose.addEventListener('click', function () {
          closeAgendaMoveConfirmModal(true);
        });
      }
      if (el.agendaMoveConfirmModal) {
        el.agendaMoveConfirmModal.addEventListener('click', function (ev) {
          if (ev.target === el.agendaMoveConfirmModal) {
            closeAgendaMoveConfirmModal(true);
          }
        });
      }
      if (el.amcConfirmBtn) {
        el.amcConfirmBtn.addEventListener('click', async function () {
          var pending = state.pendingAgendaMove;
          if (!pending || pending.reverted) return;
          setActionButtonBusy(el.amcConfirmBtn, true, 'Salvando...');
          if (el.amcCancelBtn) el.amcCancelBtn.disabled = true;
          showBoxError(el.amcError, '');

          try {
            if (pending.kind === 'task') {
              await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(pending.data.id), {
                method: 'PATCH',
                skipCacheInvalidation: true,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  date: pending.targetDateIso,
                  startTime: pending.newStartStr,
                  endTime: pending.newEndStr
                })
              });
              state.agendaCursorIso = pending.targetDateIso;
              clearPanelMemoryCache('/api/panel/overview');
              clearPanelMemoryCache('/api/panel/calendar/');
              pending.reverted = true;
              await closeAgendaMoveConfirmModal(false);
              showAlert('Compromisso movido para ' + formatDateBr(pending.targetDateIso) + ' · ' + formatTimeRangeDisplay(pending.newStartStr, pending.newEndStr, ' – ') + '.', 'ok');
              return;
            }

            await apiFetch('/api/panel/appointments/' + encodeURIComponent(pending.data.id) + '/reschedule', {
              method: 'PATCH',
              skipCacheInvalidation: true,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                date: pending.targetDateIso,
                time: pending.newStartStr,
                endTime: pending.newEndStr,
                durationMinutes: pending.durationMinutes,
                scope: 'SINGLE'
              })
            });
            state.agendaCursorIso = pending.targetDateIso;
            clearPanelMemoryCache('/api/panel/overview');
            clearPanelMemoryCache('/api/panel/calendar/');
            clearPanelMemoryCache('/api/panel/finance');
            pending.reverted = true;
            await closeAgendaMoveConfirmModal(false);
            showAlert('Consulta remarcada para ' + formatDateBr(pending.targetDateIso) + ' · ' + formatTimeRangeDisplay(pending.newStartStr, pending.newEndStr, ' – ') + '.', 'ok');
          } catch (err) {
            var errMsg = (err && err.message) || 'Não foi possível concluir a alteração.';
            if (pending.cacheSnapshot && !pending.reverted) {
              pending.reverted = true;
              restoreAgendaWindowCaches(pending.cacheSnapshot);
              if (typeof pending.savedScrollTop === 'number') {
                state.pendingAgendaScrollTop = pending.savedScrollTop;
              }
              if (typeof pending.onRefresh === 'function') {
                await pending.onRefresh({ skipAnim: true }).catch(function () {});
              }
            }
            showBoxError(el.amcError, errMsg);
            showAlert(errMsg, 'error');
            setActionButtonBusy(el.amcConfirmBtn, false);
            el.amcConfirmBtn.classList.add('hidden');
            if (el.amcCancelBtn) {
              el.amcCancelBtn.disabled = false;
              el.amcCancelBtn.textContent = 'Fechar';
            }
            state.agendaDragInProgress = false;
          }
        });
      }

      document.addEventListener('click', function (ev) {
        if (isOverlayOpen(el.agendaContextMenu) && !el.agendaContextMenu.contains(ev.target)) {
          closeAgendaContextMenu();
        }
        if (isOverlayOpen(el.agendaNewMenu) && !el.agendaNewMenu.contains(ev.target)) {
          closeOverlay(el.agendaNewMenu);
          if (el.agendaNewBtn) el.agendaNewBtn.setAttribute('aria-expanded', 'false');
        }
        if (isOverlayOpen(el.agendaFiltersPopover) && !el.agendaFiltersPopover.contains(ev.target)) {
          closeOverlay(el.agendaFiltersPopover);
          if (el.agendaFiltersBtn) el.agendaFiltersBtn.setAttribute('aria-expanded', 'false');
        }
        if (isOverlayOpen(el.agendaDayOptsPopover) && !el.agendaDayOptsPopover.contains(ev.target)) {
          closeAgendaDayOptsPopover();
        }
        if (
          isOverlayOpen(el.slotQuickMenu) &&
          !el.slotQuickMenu.contains(ev.target) &&
          Date.now() >= state.suppressNextTimelineClickUntil
        ) {
          closeSlotQuickMenu();
        }
      });

      document.addEventListener('contextmenu', function (ev) {
        if (isOverlayOpen(el.agendaContextMenu) && !el.agendaContextMenu.contains(ev.target)) {
          closeAgendaContextMenu();
        }
      });

      document.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape') return;
        closeSlotQuickMenu();
        closeAgendaContextMenu();
        if (el.agendaNewMenu) closeOverlay(el.agendaNewMenu);
        if (el.agendaFiltersPopover) closeOverlay(el.agendaFiltersPopover);
        closeAgendaDayOptsPopover();
        if (isOverlayOpen(el.agendaMoveConfirmModal)) {
          closeAgendaMoveConfirmModal(true);
        }
        if (el.patientColsPopover) closeOverlay(el.patientColsPopover);
        if (isOverlayOpen(el.ptbrCalPopover)) closePickerPopover();
        [
          el.agendaItemModal, el.rescheduleModal, el.blockRangeModal, el.blockEditModal, el.waitlistModal,
          el.apptDetailModal, el.pixChargeModal, el.payModal, el.receiptModal, el.docTemplateModal,
          el.docViewModal, el.letterheadPrintModal, el.evoTplModal, el.intakeLinkModal, el.monthlyClosingModal
        ].forEach(function (m) {
          if (isOverlayOpen(m)) closeOverlay(m);
        });
      });

      /* ---------- Listeners Modal Bloqueio ---------- */
      if (el.beAllDay) {
        el.beAllDay.addEventListener('change', updateBlockEditTimeVisibility);
      }
      if (el.beStart) attachFlexibleTimeInput(el.beStart, el.beStartAmPm);
      if (el.beEnd) attachFlexibleTimeInput(el.beEnd, el.beEndAmPm);
      if (el.beClose) el.beClose.addEventListener('click', function () { closeOverlay(el.blockEditModal); });
      if (el.beCancelBtn) el.beCancelBtn.addEventListener('click', function () { closeOverlay(el.blockEditModal); });
      if (el.blockEditModal) {
        el.blockEditModal.addEventListener('click', function (ev) {
          if (ev.target === el.blockEditModal) closeOverlay(el.blockEditModal);
        });
      }
      if (el.beFitBtn) {
        el.beFitBtn.addEventListener('click', function () {
          var ov = state.editingBlockOverride;
          if (!ov) return;
          var ovDate = String(ov.date || '').slice(0, 10);
          closeOverlay(el.blockEditModal);
          openNewAppointmentScreen({
            date: ovDate,
            time: ov.startTime || '09:00',
            endTime: ov.endTime || ''
          });
          switchTab('new-appointment', true);
        });
      }
      if (el.beDeleteBtn) {
        el.beDeleteBtn.addEventListener('click', async function () {
          var ov = state.editingBlockOverride;
          if (!ov || !ov.id) return;
          el.beDeleteBtn.disabled = true;
          showBoxError(el.beError, '');
          try {
            await apiFetch('/api/panel/availability/overrides/' + encodeURIComponent(ov.id), {
              method: 'DELETE'
            });
            closeOverlay(el.blockEditModal);
            state.editingBlockOverride = null;
            showAlert('Bloqueio removido.', 'ok');
            await loadAgenda(true);
          } catch (err) {
            showBoxError(el.beError, (err && err.message) || 'Erro ao remover bloqueio.');
          } finally {
            el.beDeleteBtn.disabled = false;
          }
        });
      }
      if (el.beForm) {
        el.beForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var ov = state.editingBlockOverride;
          showBoxError(el.beError, '');
          var dateIso = getDateIso(el.beDate);
          if (!dateIso) {
            showBoxError(el.beError, 'Informe uma data válida no formato dd/mm/aaaa.');
            return;
          }
          var isAllDay = Boolean(el.beAllDay && el.beAllDay.checked);
          var payload = {
            date: dateIso,
            startTime: null,
            endTime: null,
            reason: el.beReason ? (el.beReason.value.trim() || null) : null
          };
          if (!isAllDay) {
            var sTime = getTimeInput24h(el.beStart);
            var eTime = getTimeInput24h(el.beEnd);
            var sMin = toMins(sTime);
            var eMin = toMins(eTime);
            if (sMin === null || eMin === null || eMin <= sMin) {
              showBoxError(el.beError, 'O horário de término deve ser maior que o de início.');
              return;
            }
            payload.startTime = sTime;
            payload.endTime = eTime;
          }
          el.beSaveBtn.disabled = true;
          try {
            if (ov && ov.id) {
              await apiFetch('/api/panel/availability/overrides/' + encodeURIComponent(ov.id), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Bloqueio atualizado.', 'ok');
            } else {
              await apiFetch('/api/panel/availability/overrides', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  date: payload.date,
                  type: 'BLOCK',
                  startTime: payload.startTime,
                  endTime: payload.endTime,
                  reason: payload.reason
                })
              });
              showAlert('Bloqueio criado.', 'ok');
            }
            closeOverlay(el.blockEditModal);
            state.editingBlockOverride = null;
            await loadAgenda(true);
          } catch (err) {
            showBoxError(el.beError, (err && err.message) || 'Erro ao salvar bloqueio.');
          } finally {
            el.beSaveBtn.disabled = false;
          }
        });
      }

      /* ---------- Listeners Modais Stage 2 ---------- */
      if (el.aiAllDay) {
        el.aiAllDay.addEventListener('change', updateAgendaItemTimesVisibility);
      }
      if (el.aiStart) attachFlexibleTimeInput(el.aiStart, el.aiStartAmPm);
      if (el.aiEnd) attachFlexibleTimeInput(el.aiEnd, el.aiEndAmPm);
      if (el.aiClose) el.aiClose.addEventListener('click', function () { closeOverlay(el.agendaItemModal); });
      if (el.aiCancelBtn) el.aiCancelBtn.addEventListener('click', function () { closeOverlay(el.agendaItemModal); });
      if (el.agendaItemModal) {
        el.agendaItemModal.addEventListener('click', function (ev) {
          if (ev.target === el.agendaItemModal) closeOverlay(el.agendaItemModal);
        });
      }
      if (el.aiForm) {
        el.aiForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          showBoxError(el.aiError, '');
          var dateIso = getDateIso(el.aiDate);
          if (!dateIso) {
            showBoxError(el.aiError, 'Informe uma data válida no formato dd/mm/aaaa.');
            return;
          }
          var payload = {
            title: el.aiTitle.value.trim(),
            category: el.aiCategory.value,
            date: dateIso,
            allDay: Boolean(el.aiAllDay.checked),
            blocksAvailability: Boolean(el.aiBlocksAvailability.checked),
            patientId: el.aiPatient.value || null,
            notes: el.aiNotes.value.trim() || null
          };
          if (!payload.allDay) {
            var sTime = getTimeInput24h(el.aiStart);
            var eTime = getTimeInput24h(el.aiEnd);
            var sMin = toMins(sTime);
            var eMin = toMins(eTime);
            if (sMin === null || eMin === null || eMin <= sMin) {
              showBoxError(el.aiError, 'O horário de término deve ser maior que o de início.');
              return;
            }
            payload.startTime = sTime;
            payload.endTime = eTime;
          }
          el.aiSaveBtn.disabled = true;
          try {
            if (state.editingAgendaItemId) {
              await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(state.editingAgendaItemId), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Tarefa ou compromisso atualizado.', 'ok');
            } else {
              await apiFetch('/api/panel/agenda-items', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Tarefa ou compromisso criado.', 'ok');
            }
            closeOverlay(el.agendaItemModal);
            if (typeof agendaItemOnSaveRefresh === 'function') await agendaItemOnSaveRefresh();
          } catch (err) {
            showBoxError(el.aiError, (err && err.message) || 'Erro ao salvar item.');
          } finally {
            el.aiSaveBtn.disabled = false;
          }
        });
      }
      if (el.aiToggleCompleteBtn) {
        el.aiToggleCompleteBtn.addEventListener('click', async function () {
          if (!state.editingAgendaItemId) return;
          el.aiToggleCompleteBtn.disabled = true;
          try {
            await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(state.editingAgendaItemId) + '/toggle', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            closeOverlay(el.agendaItemModal);
            if (typeof agendaItemOnSaveRefresh === 'function') await agendaItemOnSaveRefresh();
          } catch (err) {
            showBoxError(el.aiError, (err && err.message) || 'Erro ao atualizar conclusão.');
          } finally {
            el.aiToggleCompleteBtn.disabled = false;
          }
        });
      }
      if (el.aiDeleteBtn) {
        el.aiDeleteBtn.addEventListener('click', async function () {
          if (!state.editingAgendaItemId) return;
          el.aiDeleteBtn.disabled = true;
          try {
            await apiFetch('/api/panel/agenda-items/' + encodeURIComponent(state.editingAgendaItemId), {
              method: 'DELETE'
            });
            closeOverlay(el.agendaItemModal);
            showAlert('Item removido da agenda.', 'ok');
            if (typeof agendaItemOnSaveRefresh === 'function') await agendaItemOnSaveRefresh();
          } catch (err) {
            showBoxError(el.aiError, (err && err.message) || 'Erro ao excluir item.');
          } finally {
            el.aiDeleteBtn.disabled = false;
          }
        });
      }

      if (el.rsStart) {
        attachFlexibleTimeInput(el.rsStart, el.rsStartAmPm, function (smStr) {
          var sm = toMins(smStr);
          var dur = (state.rescheduleAppt && state.rescheduleAppt.durationMinutes) || (state.profile && state.profile.sessionDurationMinutes) || 50;
          if (sm !== null) setTimeInputValue(el.rsEnd, minsToTime(Math.min(23 * 60 + 55, sm + dur)));
        });
      }
      if (el.rsEnd) attachFlexibleTimeInput(el.rsEnd, el.rsEndAmPm);
      if (el.rsClose) el.rsClose.addEventListener('click', function () { closeOverlay(el.rescheduleModal); });
      if (el.rsCancelBtn) el.rsCancelBtn.addEventListener('click', function () { closeOverlay(el.rescheduleModal); });
      if (el.rescheduleModal) {
        el.rescheduleModal.addEventListener('click', function (ev) {
          if (ev.target === el.rescheduleModal) closeOverlay(el.rescheduleModal);
        });
      }
      if (el.rsForm) {
        el.rsForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var appt = state.rescheduleAppt;
          if (!appt) return;
          showBoxError(el.rsError, '');
          var dateIso = getDateIso(el.rsDate);
          if (!dateIso) {
            showBoxError(el.rsError, 'Informe uma nova data válida no formato dd/mm/aaaa.');
            return;
          }
          var sTime = getTimeInput24h(el.rsStart);
          var eTime = getTimeInput24h(el.rsEnd);
          var sMin = toMins(sTime);
          var eMin = toMins(eTime);
          if (sMin === null || eMin === null || eMin <= sMin) {
            showBoxError(el.rsError, 'O horário final deve ser maior que o inicial.');
            return;
          }
          var scopeVal = (appt.recurrenceGroupId && el.rsScopeFuture && el.rsScopeFuture.checked) ? 'FUTURE' : 'SINGLE';
          el.rsSaveBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/reschedule', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                date: dateIso,
                time: sTime,
                endTime: eTime,
                durationMinutes: eMin - sMin,
                scope: scopeVal
              })
            });
            closeOverlay(el.rescheduleModal);
            closeOverlay(el.apptDetailModal);
            if (res && Array.isArray(res.conflicts) && res.conflicts.length > 0) {
              showAgendaConflictsBanner(res.conflicts, 'Reagendamento recorrente');
            } else {
              hideAgendaConflictsBanner();
            }
            var updCount = Number((res && res.updatedCount) || 1);
            showAlert(
              scopeVal === 'FUTURE'
                ? (updCount === 1 ? '1 sessão reagendada.' : updCount + ' sessões reagendadas.')
                : 'Consulta reagendada com sucesso.',
              'ok'
            );
            state.agendaCursorIso = dateIso;
            if (typeof state.rescheduleOnRefresh === 'function') {
              await state.rescheduleOnRefresh();
            } else {
              await loadAgenda();
            }
          } catch (err) {
            showBoxError(el.rsError, (err && err.message) || 'Não foi possível reagendar.');
          } finally {
            el.rsSaveBtn.disabled = false;
          }
        });
      }

      if (el.brClose) el.brClose.addEventListener('click', function () { closeOverlay(el.blockRangeModal); });
      if (el.brCancelBtn) el.brCancelBtn.addEventListener('click', function () { closeOverlay(el.blockRangeModal); });
      if (el.blockRangeModal) {
        el.blockRangeModal.addEventListener('click', function (ev) {
          if (ev.target === el.blockRangeModal) closeOverlay(el.blockRangeModal);
        });
      }
      if (el.brStartDate) el.brStartDate.addEventListener('change', resetBlockRangeConfirmation);
      if (el.brEndDate) el.brEndDate.addEventListener('change', resetBlockRangeConfirmation);
      document.querySelectorAll('[data-br-reason]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          if (el.brReason) el.brReason.value = chip.getAttribute('data-br-reason') || '';
        });
      });
      if (el.brForm) {
        el.brForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          showBoxError(el.brError, '');
          var startIso = getDateIso(el.brStartDate);
          var endIso = getDateIso(el.brEndDate);
          if (!startIso || !endIso) {
            showBoxError(el.brError, 'Informe datas válidas no formato dd/mm/aaaa.');
            return;
          }
          el.brSubmitBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/availability/block-range', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                startDate: startIso,
                endDate: endIso,
                reason: el.brReason.value.trim() || null,
                confirmWithAppointments: Boolean(state.blockRangePendingConfirm)
              })
            });
            if (res && res.requiresConfirmation) {
              state.blockRangePendingConfirm = true;
              el.brImpactList.textContent = '';
              (res.impactedAppointments || []).forEach(function (ap) {
                var item = document.createElement('div');
                item.className = 'impact-item';
                var left = document.createElement('span');
                left.className = 'privacy-blur';
                left.textContent = (ap.patient && ap.patient.name) || 'Paciente';
                var right = document.createElement('span');
                right.className = 'item-meta';
                right.textContent = formatDateBr(ap.dateIso) + ' · ' + formatTimeDisplay(ap.time);
                item.appendChild(left);
                item.appendChild(right);
                el.brImpactList.appendChild(item);
              });
              el.brImpactBox.classList.remove('hidden');
              el.brSubmitBtn.textContent = 'Confirmar bloqueio mesmo assim';
              return;
            }
            closeOverlay(el.blockRangeModal);
            resetBlockRangeConfirmation();
            var daysCount = Number((res && res.blockedDaysCount) || 0);
            showAlert(
              daysCount === 1 ? '1 dia bloqueado no agendamento.' : daysCount + ' dias bloqueados no agendamento.',
              'ok'
            );
            await loadAgenda();
          } catch (err) {
            showBoxError(el.brError, (err && err.message) || 'Não foi possível bloquear o período.');
          } finally {
            el.brSubmitBtn.disabled = false;
          }
        });
      }

      if (el.wlClose) el.wlClose.addEventListener('click', function () { closeOverlay(el.waitlistModal); });
      if (el.waitlistModal) {
        el.waitlistModal.addEventListener('click', function (ev) {
          if (ev.target === el.waitlistModal) closeOverlay(el.waitlistModal);
        });
      }

      el.calTodayBtn.addEventListener('click', function () {
        var today = getLocalTodayIso();
        state.agendaCursorIso = today;
        state.agendaMiniMonthIso = today.slice(0, 7);
        if (state.agendaView === 'month') {
          state.monthSelectedDateIso = today;
        }
        state.lastAgendaAnimKey = '__refresh__';
        loadAgenda().catch(function (e) { showAlert(e.message, 'error'); });
      });

      document.addEventListener('keydown', function (ev) {
        if (state.activeTab !== 'agenda') return;
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (state.agendaDragInProgress) return;
        if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
        var tgt = ev.target;
        if (tgt && tgt.tagName) {
          var tag = String(tgt.tagName).toUpperCase();
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
          if (tgt.isContentEditable || (tgt.closest && tgt.closest('[contenteditable="true"], .verna-editor-content'))) return;
        }
        var key = String(ev.key || '');
        var lower = key.toLowerCase();
        if (lower === 't' && el.calTodayBtn) {
          ev.preventDefault();
          el.calTodayBtn.click();
        } else if (key === 'ArrowLeft' && el.calPrevBtn && state.agendaView !== 'list') {
          ev.preventDefault();
          el.calPrevBtn.click();
        } else if (key === 'ArrowRight' && el.calNextBtn && state.agendaView !== 'list') {
          ev.preventDefault();
          el.calNextBtn.click();
        } else if (lower === 'd' && el.viewDayBtn) {
          ev.preventDefault();
          el.viewDayBtn.click();
        } else if (lower === 'w' && el.viewWeekBtn) {
          ev.preventDefault();
          el.viewWeekBtn.click();
        } else if (lower === 'm' && el.viewMonthBtn) {
          ev.preventDefault();
          el.viewMonthBtn.click();
        } else if (lower === 'y' && el.viewYearBtn) {
          ev.preventDefault();
          el.viewYearBtn.click();
        } else if (lower === 'l' && el.viewListBtn) {
          ev.preventDefault();
          el.viewListBtn.click();
        } else if (lower === 'n') {
          ev.preventDefault();
          openNewAppointmentScreen({ date: state.agendaCursorIso || getLocalTodayIso() });
        }
      });

      el.calPrevBtn.addEventListener('click', function () {
        if (state.agendaView === 'year') {
          var prevY = (Number(state.agendaCursorIso.slice(0, 4)) || new Date().getFullYear()) - 1;
          state.agendaCursorIso = String(prevY) + '-01-01';
        } else if (state.agendaView === 'month') {
          state.agendaCursorIso = addMonthsIso(state.agendaCursorIso.slice(0, 7), -1) + '-01';
          state.monthSelectedDateIso = state.agendaCursorIso;
        } else if (state.agendaView === 'week') {
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, -7);
        } else {
          var stepPrev = (typeof window !== 'undefined' && window.innerWidth <= 768)
            ? 1
            : (state.agendaDayMode === 'workweek' ? 7 : Math.max(1, Number(state.agendaDayCount || 1)));
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, -stepPrev);
        }
        state.agendaMiniMonthIso = state.agendaCursorIso.slice(0, 7);
        loadAgenda({ skipAnim: true }).then(function () {
          if (window.VernaMotion && typeof window.VernaMotion.animateDirectionalSwap === 'function') {
            var dirPane = state.agendaView === 'year' ? el.agendaYearPane : (state.agendaView === 'month' ? el.agendaMonthPane : (state.agendaView === 'week' ? el.agendaWeekPane : el.agendaDayPane));
            window.VernaMotion.animateDirectionalSwap(dirPane, 'prev');
          }
        }).catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.calNextBtn.addEventListener('click', function () {
        if (state.agendaView === 'year') {
          var nextY = (Number(state.agendaCursorIso.slice(0, 4)) || new Date().getFullYear()) + 1;
          state.agendaCursorIso = String(nextY) + '-01-01';
        } else if (state.agendaView === 'month') {
          state.agendaCursorIso = addMonthsIso(state.agendaCursorIso.slice(0, 7), 1) + '-01';
          state.monthSelectedDateIso = state.agendaCursorIso;
        } else if (state.agendaView === 'week') {
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, 7);
        } else {
          var stepNext = (typeof window !== 'undefined' && window.innerWidth <= 768)
            ? 1
            : (state.agendaDayMode === 'workweek' ? 7 : Math.max(1, Number(state.agendaDayCount || 1)));
          state.agendaCursorIso = addDaysIso(state.agendaCursorIso, stepNext);
        }
        state.agendaMiniMonthIso = state.agendaCursorIso.slice(0, 7);
        loadAgenda({ skipAnim: true }).then(function () {
          if (window.VernaMotion && typeof window.VernaMotion.animateDirectionalSwap === 'function') {
            var dirPane = state.agendaView === 'year' ? el.agendaYearPane : (state.agendaView === 'month' ? el.agendaMonthPane : (state.agendaView === 'week' ? el.agendaWeekPane : el.agendaDayPane));
            window.VernaMotion.animateDirectionalSwap(dirPane, 'next');
          }
        }).catch(function (e) { showAlert(e.message, 'error'); });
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
      el.ncPatientSearch.addEventListener('keydown', function (ev) {
        var items = el.ncAutocomplete.querySelectorAll('.autocomplete-item');
        var isOpen = !el.ncAutocomplete.classList.contains('hidden') && items.length > 0;
        if (ev.key === 'ArrowDown' && isOpen) {
          ev.preventDefault();
          state.ncAutocompleteHighlightIdx = (state.ncAutocompleteHighlightIdx + 1) % items.length;
          items.forEach(function (it, idx) { it.classList.toggle('is-highlighted', idx === state.ncAutocompleteHighlightIdx); });
        } else if (ev.key === 'ArrowUp' && isOpen) {
          ev.preventDefault();
          state.ncAutocompleteHighlightIdx = (state.ncAutocompleteHighlightIdx - 1 + items.length) % items.length;
          items.forEach(function (it, idx) { it.classList.toggle('is-highlighted', idx === state.ncAutocompleteHighlightIdx); });
        } else if (ev.key === 'Enter' && isOpen && state.ncAutocompleteHighlightIdx >= 0) {
          ev.preventDefault();
          var targetBtn = items[state.ncAutocompleteHighlightIdx];
          if (targetBtn) targetBtn.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        } else if (ev.key === 'Escape' && !el.ncAutocomplete.classList.contains('hidden')) {
          ev.preventDefault();
          el.ncAutocomplete.classList.add('hidden');
          el.ncPatientSearch.setAttribute('aria-expanded', 'false');
        }
      });
      if (el.ncPatientClearBtn) {
        el.ncPatientClearBtn.addEventListener('click', function () {
          el.ncPatientSearch.value = '';
          el.ncPatientClearBtn.classList.add('hidden');
          state.ncSelectedPatient = null;
          el.ncSelectedPatient.textContent = '';
          el.ncAutocomplete.classList.add('hidden');
          el.ncPatientSearch.setAttribute('aria-expanded', 'false');
          updateNewAppointmentPriceHint(null);
          updateNewConsultationSummary();
          el.ncPatientSearch.focus();
        });
      }
      document.addEventListener('click', function (ev) {
        if (el.ncExistingBox && !el.ncExistingBox.contains(ev.target)) {
          el.ncAutocomplete.classList.add('hidden');
          el.ncPatientSearch.setAttribute('aria-expanded', 'false');
        }
      });
      el.ncNewName.addEventListener('input', updateNewConsultationSummary);
      el.ncNewPhone.addEventListener('input', updateNewConsultationSummary);
      el.ncDate.addEventListener('change', loadNewConsultationSlots);
      el.ncModality.addEventListener('change', updateNewConsultationSummary);
      el.ncPrice.addEventListener('input', updateNewConsultationSummary);
      if (el.ncRecurrenceFreq) el.ncRecurrenceFreq.addEventListener('change', updateNewConsultationSummary);
      if (el.ncRecurrenceCount) el.ncRecurrenceCount.addEventListener('input', updateNewConsultationSummary);
      if (el.ncSkipBlockedHolidays) el.ncSkipBlockedHolidays.addEventListener('change', updateNewConsultationSummary);
      attachFlexibleTimeInput(el.ncStart, el.ncStartAmPm, function (smStr) {
        var sm = toMins(smStr);
        if (sm !== null) {
          setTimeInputValue(el.ncEnd, minsToTime(sm + state.ncDurationMinutes));
        }
        updateNewConsultationSummary();
      });
      attachFlexibleTimeInput(el.ncEnd, el.ncEndAmPm, function (emStr) {
        var sm = toMins(getTimeInput24h(el.ncStart));
        var em = toMins(emStr);
        if (sm !== null && em !== null && em > sm) {
          state.ncDurationMinutes = em - sm;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', Number(b.getAttribute('data-dur')) === state.ncDurationMinutes);
          });
        }
        updateNewConsultationSummary();
      });
      attachFlexibleTimeInput(el.ovStart, el.ovStartAmPm);
      attachFlexibleTimeInput(el.ovEnd, el.ovEndAmPm);
      document.querySelectorAll('.dur-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var dur = Number(btn.getAttribute('data-dur'));
          state.ncDurationMinutes = dur;
          document.querySelectorAll('.dur-btn').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          var sm = toMins(getTimeInput24h(el.ncStart));
          if (sm !== null) {
            setTimeInputValue(el.ncEnd, minsToTime(sm + dur));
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
          if (window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') window.VernaMotion.shakeField(el.ncDate);
          el.ncDate.focus();
          return;
        }
        var startVal = getTimeInput24h(el.ncStart);
        var endVal = getTimeInput24h(el.ncEnd);
        var sMins = toMins(startVal);
        var eMins = toMins(endVal);
        if (sMins === null || eMins === null || eMins <= sMins) {
          showBoxError(el.ncError, 'O horário de término deve ser maior que o início.');
          if (window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') window.VernaMotion.shakeField(el.ncEnd);
          el.ncEnd.focus();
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
            if (window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') window.VernaMotion.shakeField(el.ncPatientSearch);
            el.ncPatientSearch.focus();
            return;
          }
          body.patientId = state.ncSelectedPatient.id;
        } else {
          var newName = el.ncNewName.value.trim();
          if (newName.length < 2) {
            showBoxError(el.ncError, 'Informe o nome completo do paciente.');
            if (window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') window.VernaMotion.shakeField(el.ncNewName);
            el.ncNewName.focus();
            return;
          }
          var phoneDigits = extractBrPhoneDigits(el.ncNewPhone.value);
          if (phoneDigits.length !== 10 && phoneDigits.length !== 11) {
            showBoxError(el.ncError, 'Informe um WhatsApp válido com DDD e 10 ou 11 dígitos.');
            if (window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') window.VernaMotion.shakeField(el.ncNewPhone);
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

        var recFreq = el.ncRecurrenceFreq ? el.ncRecurrenceFreq.value : '';
        if (recFreq) {
          var recCount = el.ncRecurrenceCount ? Number(el.ncRecurrenceCount.value) : 0;
          if (!Number.isInteger(recCount) || recCount < 2 || recCount > 52) {
            showBoxError(el.ncError, 'A quantidade de sessões recorrentes deve estar entre 2 e 52.');
            return;
          }
          var skipBlocked = el.ncSkipBlockedHolidays ? Boolean(el.ncSkipBlockedHolidays.checked) : true;
          body.recurrence = {
            frequency: recFreq,
            occurrences: recCount,
            skip_blocked_holidays: skipBlocked
          };
          body.skip_blocked_holidays = skipBlocked;
        }

        setActionButtonBusy(el.ncSubmitBtn, true);
        try {
          var createRes = await apiFetch('/api/panel/appointments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          apiFetch('/api/panel/patients').then(function (d) { state.patients = d.patients || []; }).catch(function () {});
          state.agendaCursorIso = dateIso;
          if (body.recurrence) {
            var createdCount = Number((createRes && createRes.createdCount) || 0);
            var skippedHol = (createRes && createRes.skippedHolidays) ? createRes.skippedHolidays.length : 0;
            var skippedConf = (createRes && createRes.skippedConflicts) ? createRes.skippedConflicts.length : 0;
            var msgParts = [createdCount === 1 ? '1 sessão recorrente agendada' : createdCount + ' sessões recorrentes agendadas'];
            if (skippedHol > 0) msgParts.push(skippedHol + (skippedHol === 1 ? ' feriado bloqueado ignorado' : ' feriados bloqueados ignorados'));
            if (skippedConf > 0) msgParts.push(skippedConf + (skippedConf === 1 ? ' conflito ignorado' : ' conflitos ignorados'));
            showAlert(msgParts.join(' • ') + '.', 'ok');
            if (createRes && Array.isArray(createRes.conflicts) && createRes.conflicts.length > 0) {
              showAgendaConflictsBanner(createRes.conflicts, 'Agendamento recorrente');
            } else {
              hideAgendaConflictsBanner();
            }
          } else {
            hideAgendaConflictsBanner();
            showAlert('Consulta agendada com sucesso.', 'ok');
          }
          switchTab('agenda');
        } catch (err) {
          showBoxError(el.ncError, err.message);
        } finally {
          setActionButtonBusy(el.ncSubmitBtn, false);
        }
      });

      /* ---------- Listeners Pacientes & Ficha Completa ---------- */
      el.patientSearch.addEventListener('input', function () {
        if (state.patientTimer) clearTimeout(state.patientTimer);
        state.patientTimer = setTimeout(function () {
          state.patientsPage = 1;
          loadPatients(undefined, false, true).catch(function (e) { showAlert(e.message, 'error'); });
        }, 250);
      });
      el.patientFilterStatus.addEventListener('change', function () {
        state.patientsPage = 1;
        loadPatients(undefined, false, true).catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.patientFilterGroup.addEventListener('change', function () {
        state.patientsPage = 1;
        loadPatients(undefined, false, true).catch(function (e) { showAlert(e.message, 'error'); });
      });
      if (el.patientsPrevPage) {
        el.patientsPrevPage.addEventListener('click', function () {
          if (!state.patientsPagination || !state.patientsPagination.hasPrevPage) return;
          state.patientsPage = Math.max(1, (state.patientsPagination.page || 1) - 1);
          loadPatients(undefined, false, true).catch(function (e) { showAlert(e.message, 'error'); });
        });
      }
      if (el.patientsNextPage) {
        el.patientsNextPage.addEventListener('click', function () {
          if (!state.patientsPagination || !state.patientsPagination.hasNextPage) return;
          state.patientsPage = (state.patientsPagination.page || 1) + 1;
          loadPatients(undefined, false, true).catch(function (e) { showAlert(e.message, 'error'); });
        });
      }

      el.patientColsBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (isOverlayOpen(el.patientColsPopover)) closeOverlay(el.patientColsPopover);
        else openOverlay(el.patientColsPopover);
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
        if (!isOverlayOpen(el.patientColsPopover)) return;
        if (el.patientColsPopover.contains(ev.target) || ev.target === el.patientColsBtn) return;
        closeOverlay(el.patientColsPopover);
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
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48) || 'paciente';
          var datePart = (data && data.exportedAt ? String(data.exportedAt) : new Date().toISOString()).slice(0, 10);
          var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
          var dlUrl = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = dlUrl;
          a.download = 'vernapsi-dados-paciente-' + safeSlug + '-' + datePart + '.json';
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
      if (el.pfWaitingList) {
        el.pfWaitingList.addEventListener('change', function () {
          if (el.pfWaitingListPrefWrap) {
            el.pfWaitingListPrefWrap.classList.toggle('hidden', !el.pfWaitingList.checked);
          }
        });
      }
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
        var cpfDigits = el.pfCpf.value.replace(/\D/g, '');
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
        var zipDigits = el.pfZip.value.replace(/\D/g, '');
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
        var guardianCpfDigits = el.pfGuardianCpf.value.replace(/\D/g, '');
        if (guardianCpfDigits && guardianCpfDigits.length !== 11) {
          switchPatientProfilePane('guardian');
          showBoxError(el.pfError, 'CPF do responsável deve conter 11 dígitos.');
          return;
        }
        var finRespCpfDigits = el.pfFinRespCpf ? el.pfFinRespCpf.value.replace(/\D/g, '') : '';
        if (finRespCpfDigits && finRespCpfDigits.length !== 11) {
          switchPatientProfilePane('guardian');
          showBoxError(el.pfError, 'CPF do responsável financeiro deve conter 11 dígitos.');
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
          financialResponsibleCpf: finRespCpfDigits || null,
          preferredModality: el.pfMod.value || null,
          billingPlan: el.pfPlan.value,
          customSessionPriceCents: parseBrlInputToCents(el.pfCustomPrice.value),
          waitingList: el.pfWaitingList ? Boolean(el.pfWaitingList.checked) : false,
          waitingListPreference: (el.pfWaitingList && el.pfWaitingList.checked && el.pfWaitingListPref)
            ? (el.pfWaitingListPref.value.trim() || null)
            : null,
          tags: state.pfTags.slice()
        };

        setActionButtonBusy(el.pfSaveBtn, true);
        setActionButtonBusy(el.pfSaveTopBtn, true);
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
          setActionButtonBusy(el.pfSaveBtn, false);
          setActionButtonBusy(el.pfSaveTopBtn, false);
        }
      });

      function attachModalBackdropClose(modalEl) {
        if (!modalEl) return;
        var startedOnBackdrop = false;
        modalEl.addEventListener('pointerdown', function (ev) {
          startedOnBackdrop = ev.target === modalEl;
        });
        modalEl.addEventListener('click', function (ev) {
          if (startedOnBackdrop && ev.target === modalEl) {
            closeOverlay(modalEl);
          }
          startedOnBackdrop = false;
        });
      }

      [
        el.apptDetailModal,
        el.pixChargeModal,
        el.payModal,
        el.receiptModal,
        el.docTemplateModal,
        el.docViewModal,
        el.letterheadPrintModal,
        el.intakeLinkModal,
        el.monthlyClosingModal,
        el.evoTplModal
      ].forEach(attachModalBackdropClose);

      el.adClose.addEventListener('click', function () { closeOverlay(el.apptDetailModal); });

      /* ---------- Listeners Financeiro, Pix e Recibo ---------- */
      el.finPrevMonth.addEventListener('click', function () {
        state.financeMonth = addMonthsIso(state.financeMonth || getLocalTodayIso().slice(0, 7), -1);
        loadFinance(false, true).catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.finNextMonth.addEventListener('click', function () {
        state.financeMonth = addMonthsIso(state.financeMonth || getLocalTodayIso().slice(0, 7), 1);
        loadFinance(false, true).catch(function (e) { showAlert(e.message, 'error'); });
      });
      el.finFilterStatus.addEventListener('change', function () {
        setFinanceFilter(el.finFilterStatus.value || 'ALL', { extraFilter: null });
      });
      if (el.finExtraFilterClear) {
        el.finExtraFilterClear.addEventListener('click', function () {
          setFinanceFilter('ALL', { extraFilter: null });
        });
      }
      el.refreshFinanceBtn.addEventListener('click', function () {
        runRefreshWithFeedback(el.refreshFinanceBtn, function () { return loadFinance(true, false); }, el.finTbody);
      });

      el.pxClose.addEventListener('click', function () { closeOverlay(el.pixChargeModal); });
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

      el.payClose.addEventListener('click', function () { closeOverlay(el.payModal); });
      el.payCancelBtn.addEventListener('click', function () { closeOverlay(el.payModal); });
      el.payConfirmBtn.addEventListener('click', async function () {
        if (!state.payCurrentApptId) return;
        showBoxError(el.payError, '');
        var paySavedOk = false;
        setActionButtonBusy(el.payConfirmBtn, true, 'Confirmando...');
        try {
          await apiFetch('/api/panel/appointments/' + encodeURIComponent(state.payCurrentApptId) + '/pay', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              paymentMethod: el.payMethod.value,
              paymentNotes: el.payNotes.value.trim() || null
            })
          });
          paySavedOk = true;
          var paidApptId = state.payCurrentApptId;
          closeOverlay(el.payModal);
          showAlert('Pagamento registrado com sucesso.', 'ok');
          await refreshAfterPaymentChange();
          pulseEntityById(paidApptId);
        } catch (err) {
          showBoxError(el.payError, err.message);
        } finally {
          setActionButtonBusy(el.payConfirmBtn, false, null, paySavedOk ? { successLabel: 'Pago' } : undefined);
        }
      });

      el.rcClose.addEventListener('click', function () { closeOverlay(el.receiptModal); });
      el.rcPrintBtn.addEventListener('click', function () {
        printSheetWhenImagesReady(el.receiptPrintable, state.rcSuggestedTitle || ('Recibo-' + getLocalTodayIso())).catch(function () { window.print(); });
      });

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

        var rawStart = el.ovStart.value.trim();
        var rawEnd = el.ovEnd.value.trim();
        var startTime = getTimeInput24h(el.ovStart) || null;
        var endTime = getTimeInput24h(el.ovEnd) || null;
        if ((rawStart && !startTime) || (rawEnd && !endTime)) {
          showAlert(
            getTimeFormat() === '12h'
              ? 'Formato de horário inválido. Digite hh:mm (de 01:00 a 12:59) e selecione AM ou PM.'
              : 'Formato de horário inválido. Digite HH:MM (de 00:00 a 23:59).',
            'error'
          );
          return;
        }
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
            setTimeInputValue(el.ovStart, '');
            setTimeInputValue(el.ovEnd, '');
            el.ovStart.classList.remove('is-invalid');
            el.ovEnd.classList.remove('is-invalid');
            el.ovReason.value = '';
          }
        } finally {
          el.addOverrideBtn.disabled = false;
        }
      });

      async function saveWeeklyRules() {
        showAlert('');
        if (el.weeklyEditor && el.weeklyEditor.querySelector('.time-input.is-invalid')) {
          showAlert('Há um horário inválido na grade semanal. Use HH:MM (ex.: 14:00) ou hh:MM AM/PM.', 'error');
          return;
        }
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
          renderAvailabilityEditor({ animateOverrides: true });
          ensureHolidaysLoadedForYears(Object.keys(state.holidaysByYear).map(Number), true).then(function () {
            if (state.activeTab === 'availability') {
              renderHolidaysList(state.holidaysByYear[Number(el.holidaysYearSelect ? el.holidaysYearSelect.value : 0)] || []);
            }
          }).catch(function () {});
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
          runRefreshWithFeedback(el.holidaysRefreshBtn, function () { return loadHolidays(true); }, el.holidaysList);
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
          if (pane === 'evo-templates') {
            loadEvolutionTemplates().catch(function (e) { showAlert(e.message, 'error'); });
          }
          if (pane === 'letterhead') {
            loadLetterheadSettings().catch(function (e) { showAlert(e.message, 'error'); });
          }
          if (pane === 'sessions') {
            loadActiveSessions().catch(function (e) { showAlert(e.message, 'error'); });
          }
        });
      });

      function formatSessionDateTime(iso) {
        if (!iso) return '—';
        try {
          var d = new Date(iso);
          if (Number.isNaN(d.getTime())) return '—';
          return d.toLocaleString('pt-BR', {
            dateStyle: 'short',
            timeStyle: 'short',
            hour12: false
          });
        } catch {
          return '—';
        }
      }

      function renderActiveSessions(data) {
        if (!el.cfgSessionsList) return;
        var sessions = (data && Array.isArray(data.sessions)) ? data.sessions : [];
        var otherCount = sessions.filter(function (s) { return !s.isCurrent; }).length;
        if (el.cfgRevokeOtherSessionsBtn) {
          el.cfgRevokeOtherSessionsBtn.disabled = otherCount === 0;
        }
        el.cfgSessionsList.textContent = '';
        if (sessions.length === 0) {
          el.cfgSessionsList.appendChild(
            createEmptyState(
              'Nenhuma sessão ativa encontrada.',
              'Suas sessões autenticadas aparecerão aqui com dispositivo, IP mascarado e último acesso.'
            )
          );
          return;
        }
        sessions.forEach(function (sess) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';

          var title = document.createElement('div');
          title.className = 'item-title';

          var iconSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          iconSvg.setAttribute('width', '16');
          iconSvg.setAttribute('height', '16');
          iconSvg.setAttribute('viewBox', '0 0 24 24');
          iconSvg.setAttribute('fill', 'none');
          iconSvg.setAttribute('stroke', 'currentColor');
          iconSvg.setAttribute('stroke-width', '1.75');
          iconSvg.setAttribute('stroke-linecap', 'round');
          iconSvg.setAttribute('stroke-linejoin', 'round');
          iconSvg.setAttribute('aria-hidden', 'true');
          var isMobileLabel = /iPhone|iPad|Android/i.test(sess.deviceLabel || '');
          if (isMobileLabel) {
            var r1 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            r1.setAttribute('x', '6');
            r1.setAttribute('y', '2');
            r1.setAttribute('width', '12');
            r1.setAttribute('height', '20');
            r1.setAttribute('rx', '2');
            var l1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            l1.setAttribute('x1', '12');
            l1.setAttribute('y1', '18');
            l1.setAttribute('x2', '12.01');
            l1.setAttribute('y2', '18');
            iconSvg.appendChild(r1);
            iconSvg.appendChild(l1);
          } else {
            var r2 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            r2.setAttribute('x', '2');
            r2.setAttribute('y', '4');
            r2.setAttribute('width', '20');
            r2.setAttribute('height', '14');
            r2.setAttribute('rx', '2');
            var l2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            l2.setAttribute('x1', '8');
            l2.setAttribute('y1', '21');
            l2.setAttribute('x2', '16');
            l2.setAttribute('y2', '21');
            iconSvg.appendChild(r2);
            iconSvg.appendChild(l2);
          }
          title.appendChild(iconSvg);

          var labelSpan = document.createElement('span');
          labelSpan.textContent = sess.deviceLabel || 'Navegador desconhecido';
          title.appendChild(labelSpan);

          if (sess.isCurrent) {
            var curBadge = document.createElement('span');
            curBadge.className = 'badge badge-ok';
            curBadge.textContent = 'Este dispositivo';
            title.appendChild(curBadge);
          }
          main.appendChild(title);

          var meta = document.createElement('div');
          meta.className = 'session-row-meta';
          var ipSpan = document.createElement('span');
          ipSpan.textContent = 'IP: ' + (sess.ipMasked || 'IP indisponível');
          var seenSpan = document.createElement('span');
          seenSpan.textContent = 'Último acesso: ' + formatSessionDateTime(sess.lastSeenAt);
          meta.appendChild(ipSpan);
          meta.appendChild(seenSpan);
          main.appendChild(meta);

          card.appendChild(main);

          var actions = document.createElement('div');
          actions.className = 'item-actions';
          var revokeBtn = document.createElement('button');
          revokeBtn.type = 'button';
          revokeBtn.className = sess.isCurrent ? 'btn btn-secondary btn-sm' : 'btn btn-danger btn-sm';
          revokeBtn.textContent = 'Encerrar sessão';
          revokeBtn.addEventListener('click', function () {
            revokePanelSession(sess);
          });
          actions.appendChild(revokeBtn);
          card.appendChild(actions);

          el.cfgSessionsList.appendChild(card);
        });
      }

      async function loadActiveSessions(forceReload) {
        if (!el.cfgSessionsList) return;
        await swrFetch(
          '/api/panel/sessions',
          function (data) {
            renderActiveSessions(data);
          },
          {
            force: Boolean(forceReload),
            revealEl: el.cfgSessionsList,
            revealStagger: '.item-card',
            onLoading: function () {
              renderCardListSkeleton(el.cfgSessionsList, 2);
            }
          }
        );
      }

      function revokePanelSession(sess) {
        if (!sess || !sess.id) return;
        openConfirmModal({
          title: sess.isCurrent ? 'Encerrar a sessão atual?' : 'Encerrar esta sessão?',
          patientName: sess.deviceLabel || 'Sessão ativa',
          dateTimeLabel: 'IP ' + (sess.ipMasked || 'indisponível'),
          description: sess.isCurrent
            ? 'Você será desconectado deste navegador e precisará entrar novamente com sua conta Google.'
            : 'O dispositivo conectado perderá o acesso imediatamente.',
          confirmText: 'Encerrar sessão',
          confirmBtnClass: 'btn-danger-solid',
          showReason: false,
          onConfirm: async function () {
            var res = await apiFetch('/api/panel/sessions/' + encodeURIComponent(sess.id), {
              method: 'DELETE'
            });
            clearPanelMemoryCache('/api/panel/sessions');
            if (res && res.revokedCurrent) {
              clearPanelMemoryCache();
              showLogin('Sessão encerrada neste dispositivo.');
              return;
            }
            if (el.cfgSessionsMsg) {
              el.cfgSessionsMsg.className = 'alert alert-ok visible';
              el.cfgSessionsMsg.textContent = 'Sessão encerrada com sucesso.';
            }
            await loadActiveSessions(true);
          }
        });
      }

      function revokeOtherPanelSessions() {
        openConfirmModal({
          title: 'Encerrar todas as outras sessões?',
          patientName: 'Todos os outros dispositivos',
          dateTimeLabel: 'Mantém apenas este acesso atual',
          description: 'Qualquer outro navegador ou aparelho conectado será desconectado imediatamente.',
          confirmText: 'Encerrar outras sessões',
          confirmBtnClass: 'btn-danger-solid',
          showReason: false,
          onConfirm: async function () {
            var res = await apiFetch('/api/panel/sessions/others', {
              method: 'DELETE'
            });
            clearPanelMemoryCache('/api/panel/sessions');
            var count = Number((res && res.revokedCount) || 0);
            if (el.cfgSessionsMsg) {
              el.cfgSessionsMsg.className = 'alert alert-ok visible';
              el.cfgSessionsMsg.textContent =
                count === 1
                  ? '1 outra sessão foi encerrada.'
                  : count + ' outras sessões foram encerradas.';
            }
            await loadActiveSessions(true);
          }
        });
      }

      if (el.cfgRevokeOtherSessionsBtn) {
        el.cfgRevokeOtherSessionsBtn.addEventListener('click', revokeOtherPanelSessions);
      }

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
              anamnesisNotes: getRichFieldValue(el.recAnamnesis) || null,
              clinicalHistory: getRichFieldValue(el.recHistory) || null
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
          if (window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') window.VernaMotion.shakeField(el.recEvoDate);
          el.recEvoDate.focus();
          return;
        }
        var content = getRichFieldValue(el.recEvoContent);
        if (!content) {
          showBoxError(el.recEvoError, 'Descreva o conteúdo da evolução clínica.');
          if (window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') window.VernaMotion.shakeField(el.recEvoContent);
          focusRichField(el.recEvoContent);
          return;
        }
        var wasNewEvolution = !state.editingEvolutionId;
        var evoSavedOk = false;
        setActionButtonBusy(el.recEvoSaveBtn, true, 'Salvando...');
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
          evoSavedOk = true;
          el.recEvoFormBox.classList.add('hidden');
          state.editingEvolutionId = null;
          await loadPatientEvolutions();
          if (wasNewEvolution && el.recEvoList && el.recEvoList.firstElementChild && window.VernaMotion && typeof window.VernaMotion.animateInsert === 'function') {
            window.VernaMotion.animateInsert(el.recEvoList.firstElementChild);
          }
        } catch (err) {
          showBoxError(el.recEvoError, err.message);
        } finally {
          setActionButtonBusy(el.recEvoSaveBtn, false, null, evoSavedOk ? { successLabel: 'Salva' } : undefined);
        }
      });

      el.docTplNewBtn.addEventListener('click', function () {
        openTemplateEditor(null, false);
      });
      el.dtplClose.addEventListener('click', function () {
        closeOverlay(el.docTemplateModal);
      });
      el.dtplCancelBtn.addEventListener('click', function () {
        closeOverlay(el.docTemplateModal);
      });
      document.querySelectorAll('[data-insert-var]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          insertTextAtCursor(el.dtplBody, btn.getAttribute('data-insert-var') || '');
        });
      });
      el.dtplSaveBtn.addEventListener('click', async function () {
        showBoxError(el.dtplError, '');
        var title = el.dtplTitle.value.trim();
        var body = getRichFieldValue(el.dtplBody);
        if (title.length < 2) {
          showBoxError(el.dtplError, 'Informe o título do modelo com pelo menos 2 caracteres.');
          el.dtplTitle.focus();
          return;
        }
        if (!body) {
          showBoxError(el.dtplError, 'Informe o texto-base do modelo.');
          focusRichField(el.dtplBody);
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
          closeOverlay(el.docTemplateModal);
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
        setRichFieldValue(el.pdocContent, computeDocVarsPreview(tpl.body || ''));
      });
      document.querySelectorAll('[data-pdoc-var]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var rawToken = btn.getAttribute('data-pdoc-var') || '';
          insertTextAtCursor(el.pdocContent, computeDocVarsPreview(rawToken));
        });
      });
      async function issueAndSaveCurrentDocument() {
        if (!state.currentPatientId) return;
        showBoxError(el.pdocError, '');
        var title = el.pdocTitle.value.trim();
        var content = getRichFieldValue(el.pdocContent);
        if (title.length < 2) {
          showBoxError(el.pdocError, 'Informe o título do documento.');
          el.pdocTitle.focus();
          return;
        }
        if (!content) {
          showBoxError(el.pdocError, 'Informe o texto final do documento.');
          focusRichField(el.pdocContent);
          return;
        }
        el.pdocIssueBtn.disabled = true;
        if (el.dvIssueSaveBtn) el.dvIssueSaveBtn.disabled = true;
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
            openDocumentViewModal(res.document, { isDraft: false });
          }
        } catch (err) {
          showBoxError(el.pdocError, err.message);
        } finally {
          el.pdocIssueBtn.disabled = false;
          if (el.dvIssueSaveBtn) el.dvIssueSaveBtn.disabled = false;
        }
      }

      if (el.pdocPreviewBtn) {
        el.pdocPreviewBtn.addEventListener('click', function () {
          showBoxError(el.pdocError, '');
          var title = el.pdocTitle.value.trim() || (DOC_CATEGORY_LABELS[el.pdocCategory.value] || 'Documento psicológico');
          var content = getRichFieldValue(el.pdocContent);
          if (!content) {
            showBoxError(el.pdocError, 'Informe o texto do documento para pré-visualizar a folha A4.');
            focusRichField(el.pdocContent);
            return;
          }
          openDocumentViewModal({
            title: title,
            category: el.pdocCategory.value,
            content: content,
            issuedAt: getLocalTodayIso(),
            issuedDateBr: formatDateBr(getLocalTodayIso())
          }, { isDraft: true });
        });
      }

      el.pdocIssueBtn.addEventListener('click', issueAndSaveCurrentDocument);

      if (el.dvIssueSaveBtn) {
        el.dvIssueSaveBtn.addEventListener('click', issueAndSaveCurrentDocument);
      }

      document.querySelectorAll('[data-dv-font-size]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.dvFontSizeOverride = normalizeDocFontSize(btn.getAttribute('data-dv-font-size'));
          syncDocViewFontButtons(state.dvFontSizeOverride);
        });
      });

      el.dvClose.addEventListener('click', function () {
        closeOverlay(el.docViewModal);
      });
      el.dvPrintBtn.addEventListener('click', function () {
        printSheetWhenImagesReady(el.dvSheet, state.dvSuggestedTitle || ('Documento-CFP-' + getLocalTodayIso())).catch(function () { window.print(); });
      });

      if (el.lpmClose) {
        el.lpmClose.addEventListener('click', function () { closeOverlay(el.letterheadPrintModal); });
      }
      if (el.lpmCancelBtn) {
        el.lpmCancelBtn.addEventListener('click', function () { closeOverlay(el.letterheadPrintModal); });
      }
      if (el.lpmPrintBtn) {
        el.lpmPrintBtn.addEventListener('click', function () {
          printSheetWhenImagesReady(el.lpmSheetHost, state.lpmSuggestedTitle || 'Papel-Timbrado-VernaPsi').catch(function () { window.print(); });
        });
      }
      if (el.recEvoPrintAllBtn) {
        el.recEvoPrintAllBtn.addEventListener('click', function () {
          openEvolutionPrintModal(state.patientEvolutions || [], 'Histórico de Evoluções').catch(function (e) {
            if (e && e.message) showAlert(e.message, 'error');
          });
        });
      }

      /* ---------- Listeners Papel Timbrado (Configurações) ---------- */
      document.querySelectorAll('[data-lh-layout]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.lhFormLayout = btn.getAttribute('data-lh-layout') || 'classic';
          document.querySelectorAll('[data-lh-layout]').forEach(function (b) {
            var active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderLetterheadLivePreview();
        });
      });
      document.querySelectorAll('[data-lh-color]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.lhFormColor = btn.getAttribute('data-lh-color') || 'green';
          document.querySelectorAll('[data-lh-color]').forEach(function (b) {
            var active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderLetterheadLivePreview();
        });
      });
      document.querySelectorAll('[data-lh-font-size]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.lhFormFontSize = normalizeDocFontSize(btn.getAttribute('data-lh-font-size'));
          document.querySelectorAll('[data-lh-font-size]').forEach(function (b) {
            var active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderLetterheadLivePreview();
        });
      });
      document.querySelectorAll('[data-lh-scale]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.lhFormScale = btn.getAttribute('data-lh-scale') || 'md';
          document.querySelectorAll('[data-lh-scale]').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          renderLetterheadLivePreview();
        });
      });
      document.querySelectorAll('[data-lh-preview]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.lhPreviewMode = btn.getAttribute('data-lh-preview') || 'doc';
          document.querySelectorAll('[data-lh-preview]').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          renderLetterheadLivePreview();
        });
      });
      [
        el.lhShowLogo,
        el.lhShowWatermark,
        el.lhShowSignature,
        el.lhApplyReceipts
      ].forEach(function (chk) {
        if (chk) chk.addEventListener('change', renderLetterheadLivePreview);
      });
      [
        el.lhHeaderName,
        el.lhHeaderCrp,
        el.lhHeaderSpecialty,
        el.lhHeaderContact,
        el.lhHeaderAddress
      ].forEach(function (inp) {
        if (inp) inp.addEventListener('input', renderLetterheadLivePreview);
      });
      if (el.lhFooterText) {
        el.lhFooterText.addEventListener('input', function () {
          updateLetterheadFooterCounter();
          renderLetterheadLivePreview();
        });
      }
      if (el.lhLogoUploadBtn && el.lhLogoFile) {
        el.lhLogoUploadBtn.addEventListener('click', function () {
          el.lhLogoFile.value = '';
          el.lhLogoFile.click();
        });
        el.lhLogoFile.addEventListener('change', function () {
          var file = el.lhLogoFile.files && el.lhLogoFile.files[0];
          if (file) uploadLetterheadAsset('logo', file);
        });
      }
      if (el.lhLogoRemoveBtn) {
        el.lhLogoRemoveBtn.addEventListener('click', function () {
          removeLetterheadAsset('logo');
        });
      }
      if (el.lhSigUploadBtn && el.lhSigFile) {
        el.lhSigUploadBtn.addEventListener('click', function () {
          el.lhSigFile.value = '';
          el.lhSigFile.click();
        });
        el.lhSigFile.addEventListener('change', function () {
          var file = el.lhSigFile.files && el.lhSigFile.files[0];
          if (file) uploadLetterheadAsset('signature', file);
        });
      }
      if (el.lhSigRemoveBtn) {
        el.lhSigRemoveBtn.addEventListener('click', function () {
          removeLetterheadAsset('signature');
        });
      }
      if (el.lhSaveBtn) {
        el.lhSaveBtn.addEventListener('click', function () {
          saveLetterheadSettings();
        });
      }
      if (el.lhTestPrintBtn) {
        el.lhTestPrintBtn.addEventListener('click', function () {
          if (!el.letterheadPrintModal || !el.lpmSheetHost) return;
          var cfg = getEffectiveLetterheadConfig(true);
          state.lpmSuggestedTitle = 'Papel-Timbrado-VernaPsi';
          if (el.lpmTitle) el.lpmTitle.textContent = 'Prévia de impressão A4';
          el.lpmSheetHost.textContent = '';
          el.lpmSheetHost.appendChild(wrapInPrintShell(buildLetterheadSampleSheet(cfg, state.lhPreviewMode || 'doc', false)));
          openOverlay(el.letterheadPrintModal);
        });
      }

      el.cfgSlug.addEventListener('input', function () {
        el.cfgSlug.classList.remove('is-invalid');
        if (el.cfgSlugError) {
          el.cfgSlugError.textContent = '';
          el.cfgSlugError.classList.add('hidden');
        }
        updateSettingsLinkPreview();
      });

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
        runRefreshWithFeedback(el.cfgGcalRefreshBtn, function () { return loadGoogleCalendarsSettings(true); }, el.cfgGcalSection);
      });

      document.querySelectorAll('[data-gcal-color]').forEach(function (swatchBtn) {
        swatchBtn.addEventListener('click', function () {
          var chosen = swatchBtn.getAttribute('data-gcal-color') || '#134a31';
          state.selectedDedicatedCalColor = chosen;
          document.querySelectorAll('[data-gcal-color]').forEach(function (b) {
            var active = b === swatchBtn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
        });
      });

      if (el.cfgGcalId) {
        el.cfgGcalId.addEventListener('change', function () {
          syncSelectedGoogleCalendarColorUI();
        });
      }

      document.querySelectorAll('[data-gcal-edit-color]').forEach(function (swatchBtn) {
        swatchBtn.addEventListener('click', async function () {
          var chosenHex = swatchBtn.getAttribute('data-gcal-edit-color');
          var calId = el.cfgGcalId ? el.cfgGcalId.value : '';
          if (!chosenHex || !calId) return;
          if (el.cfgGcalColorMsg) {
            el.cfgGcalColorMsg.className = 'alert';
            el.cfgGcalColorMsg.textContent = '';
          }
          swatchBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/google-calendar/color', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                calendarId: calId,
                backgroundColor: chosenHex
              })
            });
            var updatedCal = res && res.calendar;
            if (updatedCal) {
              var replaced = false;
              state.googleCalendars = (state.googleCalendars || []).map(function (c) {
                if (c.id === updatedCal.id || (calId === 'primary' && c.primary)) {
                  replaced = true;
                  return Object.assign({}, c, { backgroundColor: updatedCal.backgroundColor || chosenHex });
                }
                return c;
              });
              if (!replaced) {
                state.googleCalendars.push(updatedCal);
              }
            }
            syncSelectedGoogleCalendarColorUI();
            if (el.cfgGcalColorMsg) {
              el.cfgGcalColorMsg.textContent = 'Cor da agenda atualizada no Google Calendar.';
              el.cfgGcalColorMsg.className = 'alert alert-ok visible';
            }
          } catch (err) {
            if (err && err.status === 404) {
              state.gcalSelectedCalendarMissing = true;
              state.gcalMissingCalendarId = calId;
              syncGoogleCalendarMissingBanners();
              renderGoogleCalendarOptions(calId, state.googleCalendars, true);
            }
            if (el.cfgGcalColorMsg) {
              el.cfgGcalColorMsg.textContent = (err && err.message) || 'Não foi possível atualizar a cor da agenda.';
              el.cfgGcalColorMsg.className = 'alert alert-error visible';
            }
          } finally {
            swatchBtn.disabled = false;
          }
        });
      });

      function openSettingsGcalRecovery(action) {
        switchTab('settings', true);
        switchSettingsPane('gcal');
        loadGoogleCalendarsSettings(true).catch(function () {});
        setTimeout(function () {
          if (action === 'create' && el.cfgGcalNewName) {
            el.cfgGcalNewName.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.cfgGcalNewName.focus();
          } else if (el.cfgGcalId) {
            el.cfgGcalId.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.cfgGcalId.focus();
          }
        }, 120);
      }

      if (el.cfgGcalRecoverCreateBtn && el.cfgGcalNewName) {
        el.cfgGcalRecoverCreateBtn.addEventListener('click', function () {
          el.cfgGcalNewName.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.cfgGcalNewName.focus();
        });
      }
      if (el.cfgGcalRecoverPickBtn && el.cfgGcalId) {
        el.cfgGcalRecoverPickBtn.addEventListener('click', function () {
          el.cfgGcalId.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.cfgGcalId.focus();
        });
      }
      if (el.agendaGcalRecoverCreateBtn) {
        el.agendaGcalRecoverCreateBtn.addEventListener('click', function () {
          openSettingsGcalRecovery('create');
        });
      }
      if (el.agendaGcalRecoverPickBtn) {
        el.agendaGcalRecoverPickBtn.addEventListener('click', function () {
          openSettingsGcalRecovery('pick');
        });
      }

      if (el.cfgGcalCreateDedicatedBtn) {
        el.cfgGcalCreateDedicatedBtn.addEventListener('click', async function () {
          if (el.cfgGcalDedicatedMsg) {
            el.cfgGcalDedicatedMsg.className = 'alert';
            el.cfgGcalDedicatedMsg.textContent = '';
          }
          var calName = el.cfgGcalNewName ? el.cfgGcalNewName.value.trim() : '';
          if (calName.length < 2) {
            if (el.cfgGcalDedicatedMsg) {
              el.cfgGcalDedicatedMsg.textContent = 'Informe um nome com pelo menos 2 caracteres para a nova agenda.';
              el.cfgGcalDedicatedMsg.className = 'alert alert-error visible';
            }
            if (el.cfgGcalNewName) el.cfgGcalNewName.focus();
            return;
          }
          el.cfgGcalCreateDedicatedBtn.disabled = true;
          var prevText = el.cfgGcalCreateDedicatedBtn.textContent;
          el.cfgGcalCreateDedicatedBtn.textContent = 'Criando agenda...';
          try {
            var res = await apiFetch('/api/panel/google-calendar/create-dedicated', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: calName,
                backgroundColor: state.selectedDedicatedCalColor || '#134a31'
              })
            });
            state.gcalSelectedCalendarMissing = false;
            state.gcalMissingCalendarId = null;
            if (res && res.calendar) {
              var withoutNew = (state.googleCalendars || []).filter(function (c) {
                return c.id !== res.calendar.id;
              });
              state.googleCalendars = withoutNew.concat([res.calendar]);
            }
            if (res && res.profile) {
              state.profile = res.profile;
              renderProfileHeader();
            }
            if (el.cfgGcalDedicatedMsg) {
              el.cfgGcalDedicatedMsg.textContent = 'Agenda "' + ((res && res.calendar && res.calendar.summary) || calName) + '" criada e definida como destino com lembretes de 30 e 10 min antes.';
              el.cfgGcalDedicatedMsg.className = 'alert alert-ok visible';
            }
            showAlert('Agenda exclusiva criada no Google Calendar e selecionada como destino.', 'ok');
          } catch (err) {
            if (el.cfgGcalDedicatedMsg) {
              el.cfgGcalDedicatedMsg.textContent = (err && err.message) || 'Não foi possível criar a agenda exclusiva.';
              el.cfgGcalDedicatedMsg.className = 'alert alert-error visible';
            }
          } finally {
            el.cfgGcalCreateDedicatedBtn.disabled = false;
            el.cfgGcalCreateDedicatedBtn.textContent = prevText;
          }
        });
      }

      if (el.adTranscriptToggle && el.adTranscriptPanel) {
        el.adTranscriptToggle.addEventListener('click', function () {
          var willOpen = !el.adTranscriptPanel.classList.contains('is-open');
          el.adTranscriptPanel.classList.toggle('is-open', willOpen);
          el.adTranscriptToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
      }

      if (el.adTranscriptUploadBtn && el.adTranscriptFile) {
        el.adTranscriptUploadBtn.addEventListener('click', function () {
          el.adTranscriptFile.value = '';
          el.adTranscriptFile.click();
        });
        el.adTranscriptFile.addEventListener('change', function () {
          var file = el.adTranscriptFile.files && el.adTranscriptFile.files[0];
          if (!file) return;
          if (file.size > 512 * 1024) {
            showTranscriptMsg('Arquivo muito grande. Selecione um arquivo de até 512 KB.', 'error');
            return;
          }
          var reader = new FileReader();
          reader.onload = function () {
            var parsed = parseTranscriptFileContent(reader.result, file.name);
            if (el.adTranscriptInput) {
              el.adTranscriptInput.value = parsed.slice(0, 120000);
            }
            showTranscriptMsg('Arquivo carregado localmente. Clique em "Salvar transcrição" para gravar com criptografia.', 'ok');
          };
          reader.onerror = function () {
            showTranscriptMsg('Não foi possível ler o arquivo selecionado.', 'error');
          };
          reader.readAsText(file, 'utf-8');
        });
      }

      if (el.adTranscriptSaveBtn) {
        el.adTranscriptSaveBtn.addEventListener('click', async function () {
          var appt = state.currentDetailAppt;
          if (!appt) return;
          showTranscriptMsg('');
          var rawVal = el.adTranscriptInput ? el.adTranscriptInput.value.trim() : '';
          el.adTranscriptSaveBtn.disabled = true;
          var prevLabel = el.adTranscriptSaveBtn.textContent;
          el.adTranscriptSaveBtn.textContent = 'Salvando...';
          try {
            var res = await apiFetch('/api/panel/appointments/' + encodeURIComponent(appt.id) + '/transcript', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sessionTranscript: rawVal || null
              })
            });
            appt.hasTranscript = Boolean(res && res.hasTranscript);
            updateTranscriptBadge(appt.hasTranscript);
            showTranscriptMsg(
              appt.hasTranscript
                ? 'Transcrição salva com criptografia ponta a ponta.'
                : 'Transcrição removida desta consulta.',
              'ok'
            );
          } catch (err) {
            showTranscriptMsg((err && err.message) || 'Não foi possível salvar a transcrição.', 'error');
          } finally {
            el.adTranscriptSaveBtn.disabled = false;
            el.adTranscriptSaveBtn.textContent = prevLabel;
          }
        });
      }

      if (el.adTranscriptToEvoBtn) {
        el.adTranscriptToEvoBtn.addEventListener('click', async function () {
          var appt = state.currentDetailAppt;
          if (!appt || !appt.patient || !appt.patient.id) return;
          var rawVal = el.adTranscriptInput ? el.adTranscriptInput.value.trim() : '';
          if (!rawVal) {
            showTranscriptMsg('Cole ou carregue o conteúdo da sessão antes de enviar para o prontuário.', 'error');
            return;
          }
          var truncated = rawVal.length > 10000;
          var evoContent = truncated ? rawVal.slice(0, 10000) : rawVal;
          el.adTranscriptToEvoBtn.disabled = true;
          try {
            closeOverlay(el.apptDetailModal);
            await openPatientProfile(appt.patient.id, 'records');
            openEvolutionForm(null, {
              sessionDate: appt.dateIso,
              appointmentId: appt.id,
              title: 'Sessão de ' + formatDateBr(appt.dateIso),
              content: evoContent
            });
            if (truncated) {
              showAlert('Conteúdo ajustado para os primeiros 10.000 caracteres na nova evolução. Revise e salve no prontuário.', 'ok');
            } else {
              showAlert('Conteúdo copiado para uma nova evolução clínica vinculada à consulta. Revise e salve no prontuário.', 'ok');
            }
          } catch (err) {
            showAlert((err && err.message) || 'Não foi possível abrir o prontuário do paciente.', 'error');
          } finally {
            el.adTranscriptToEvoBtn.disabled = false;
          }
        });
      }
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
        if (inputEl === el.cfgSlug) {
          el.cfgSlug.classList.add('is-invalid');
          if (el.cfgSlugError) {
            el.cfgSlugError.textContent = message;
            el.cfgSlugError.classList.remove('hidden');
          }
        }
        if (inputEl && typeof inputEl.focus === 'function') {
          inputEl.focus();
        }
        if (inputEl && window.VernaMotion && typeof window.VernaMotion.shakeField === 'function') {
          window.VernaMotion.shakeField(inputEl);
        }
        showAlert(message, 'error');
      }

      function resolveServerSettingsErrorTarget(err) {
        var fieldTargetMap = {
          name: { pane: 'profile', inputEl: el.cfgName },
          displayName: { pane: 'profile', inputEl: el.cfgName },
          headline: { pane: 'profile', inputEl: el.cfgHeadline },
          bio: { pane: 'profile', inputEl: el.cfgBio },
          publicEmail: { pane: 'profile', inputEl: el.cfgPublicEmail },
          crp: { pane: 'profile', inputEl: el.cfgCrp },
          phone: { pane: 'profile', inputEl: el.cfgPhone },
          clinicAddress: { pane: 'profile', inputEl: el.cfgAddress },
          slug: { pane: 'link', inputEl: el.cfgSlug },
          publicSlug: { pane: 'link', inputEl: el.cfgSlug },
          timeFormat: { pane: 'schedule', inputEl: el.cfgTimeFormat },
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
        if (msg.includes('e-mail') || msg.includes('email')) return fieldTargetMap.publicEmail;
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
        var publicEmailVal = el.cfgPublicEmail ? el.cfgPublicEmail.value.trim() : '';
        if (publicEmailVal && !/^[^s@]+@[^s@]+.[^s@]+$/.test(publicEmailVal)) {
          focusSettingsValidationError('profile', el.cfgPublicEmail, 'Informe um e-mail profissional válido ou deixe o campo em branco.');
          return;
        }
        var phoneDigits = extractBrPhoneDigits(el.cfgPhone.value);
        if (el.cfgPhone.value.trim() && phoneDigits.length !== 10 && phoneDigits.length !== 11) {
          focusSettingsValidationError('profile', el.cfgPhone, 'Telefone do consultório inválido. Informe DDD e número com 10 ou 11 dígitos.');
          return;
        }
        var slugVal = normalizeSlugClient(el.cfgSlug.value);
        el.cfgSlug.value = slugVal;
        updateSettingsLinkPreview();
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

        var settingsSavedOk = false;
        setActionButtonBusy(el.saveSettingsBtn, true, 'Salvando...');
        try {
          var updated = await apiFetch('/api/panel/me', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: trimmedName,
              displayName: trimmedName,
              headline: el.cfgHeadline ? (el.cfgHeadline.value.trim() || null) : undefined,
              bio: el.cfgBio ? (el.cfgBio.value.trim() || null) : undefined,
              publicEmail: el.cfgPublicEmail ? (publicEmailVal || null) : undefined,
              crp: el.cfgCrp.value.trim() || null,
              phone: phoneDigits || null,
              slug: slugVal,
              timeFormat: el.cfgTimeFormat && el.cfgTimeFormat.value === '12h' ? '12h' : '24h',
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
              chargeNoShowByDefault: el.cfgChargeNoShow ? Boolean(el.cfgChargeNoShow.checked) : false,
              autoCreateGoogleMeet: el.cfgMeet.checked,
              googleCalendarId: state.profile && state.profile.googleCalendarConnected && el.cfgGcalId.value ? el.cfgGcalId.value : undefined,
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
          if (el.cfgGcalId && el.cfgGcalId.value) {
            state.gcalSelectedCalendarMissing = false;
            state.gcalMissingCalendarId = null;
          }
          renderProfileHeader();
          refreshTimeFormatDisplays();
          settingsSavedOk = true;
          showAlert('Configurações atualizadas com sucesso.', 'ok');
        } catch (err) {
          var target = resolveServerSettingsErrorTarget(err);
          if (target) {
            focusSettingsValidationError(target.pane, target.inputEl, err.message);
          } else {
            showAlert(err.message, 'error');
          }
        } finally {
          setActionButtonBusy(el.saveSettingsBtn, false, null, settingsSavedOk ? { successLabel: 'Salvo' } : undefined);
        }
      });

      // Live profile preview, avatar mode switching, upload cropper & removal
      ['cfgName', 'cfgCrp', 'cfgHeadline', 'cfgBio', 'cfgSlug', 'cfgDuration'].forEach(function (key) {
        var inputNode = el[key];
        if (!inputNode) return;
        inputNode.addEventListener('input', function () {
          updateProfileCharCounters();
          updateProfilePatientPreview();
        });
      });

      var avatarCropState = {
        file: null,
        natW: 0,
        natH: 0,
        stageSize: 260,
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        dragging: false,
        startX: 0,
        startY: 0,
        origX: 0,
        origY: 0
      };

      function showAvatarCropError(msg) {
        if (!el.avatarCropError) return;
        el.avatarCropError.textContent = msg || '';
        el.avatarCropError.classList.toggle('show', Boolean(msg));
      }

      function clampAndApplyAvatarCrop() {
        if (!el.avatarCropImg || !avatarCropState.natW || !avatarCropState.natH) return;
        var stage = avatarCropState.stageSize || 260;
        var baseScale = stage / Math.min(avatarCropState.natW, avatarCropState.natH);
        var scale = baseScale * avatarCropState.zoom;
        var dispW = avatarCropState.natW * scale;
        var dispH = avatarCropState.natH * scale;
        var minX = Math.min(0, stage - dispW);
        var minY = Math.min(0, stage - dispH);
        avatarCropState.offsetX = Math.max(minX, Math.min(0, avatarCropState.offsetX));
        avatarCropState.offsetY = Math.max(minY, Math.min(0, avatarCropState.offsetY));
        el.avatarCropImg.style.width = dispW + 'px';
        el.avatarCropImg.style.height = dispH + 'px';
        el.avatarCropImg.style.transform = 'translate3d(' + avatarCropState.offsetX + 'px,' + avatarCropState.offsetY + 'px,0)';
        if (el.avatarCropZoomVal) {
          el.avatarCropZoomVal.textContent = avatarCropState.zoom.toFixed(1) + 'x';
        }
      }

      function closeAvatarCropModal() {
        if (!el.avatarCropModal) return;
        el.avatarCropModal.classList.add('hidden');
        avatarCropState.file = null;
        avatarCropState.dragging = false;
        if (el.cfgAvatarFile) el.cfgAvatarFile.value = '';
        showAvatarCropError('');
      }

      function openAvatarCropModal(file) {
        if (!file) return;
        var allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (file.type && allowedTypes.indexOf(file.type.toLowerCase()) === -1) {
          showAlert('Formato inválido. Escolha uma imagem JPEG, PNG ou WebP.', 'error');
          if (el.cfgAvatarFile) el.cfgAvatarFile.value = '';
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          showAlert('A imagem selecionada excede o limite de 5 MB.', 'error');
          if (el.cfgAvatarFile) el.cfgAvatarFile.value = '';
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          var dataUrl = String(reader.result || '');
          if (!dataUrl || !el.avatarCropImg || !el.avatarCropModal) return;
          avatarCropState.file = file;
          avatarCropState.zoom = 1;
          if (el.avatarCropZoom) el.avatarCropZoom.value = '1';
          showAvatarCropError('');
          el.avatarCropImg.onload = function () {
            avatarCropState.natW = el.avatarCropImg.naturalWidth || 320;
            avatarCropState.natH = el.avatarCropImg.naturalHeight || 320;
            var stageRect = el.avatarCropStage ? el.avatarCropStage.getBoundingClientRect() : null;
            var stage = (stageRect && stageRect.width > 100) ? stageRect.width : 260;
            avatarCropState.stageSize = stage;
            var baseScale = stage / Math.min(avatarCropState.natW, avatarCropState.natH);
            avatarCropState.offsetX = (stage - avatarCropState.natW * baseScale) / 2;
            avatarCropState.offsetY = (stage - avatarCropState.natH * baseScale) / 2;
            clampAndApplyAvatarCrop();
          };
          el.avatarCropImg.src = dataUrl;
          el.avatarCropModal.classList.remove('hidden');
          if (el.avatarCropStage) {
            var r = el.avatarCropStage.getBoundingClientRect();
            if (r.width > 100) avatarCropState.stageSize = r.width;
          }
        };
        reader.readAsDataURL(file);
      }

      if (el.cfgAvatarUploadBtn && el.cfgAvatarFile) {
        el.cfgAvatarUploadBtn.addEventListener('click', function () {
          el.cfgAvatarFile.click();
        });
        el.cfgAvatarFile.addEventListener('change', function () {
          var f = el.cfgAvatarFile.files && el.cfgAvatarFile.files[0];
          if (f) openAvatarCropModal(f);
        });
      }

      if (el.avatarCropClose) el.avatarCropClose.addEventListener('click', closeAvatarCropModal);
      if (el.avatarCropCancel) el.avatarCropCancel.addEventListener('click', closeAvatarCropModal);
      if (el.avatarCropModal) {
        el.avatarCropModal.addEventListener('click', function (ev) {
          if (ev.target === el.avatarCropModal) closeAvatarCropModal();
        });
      }

      if (el.avatarCropZoom) {
        el.avatarCropZoom.addEventListener('input', function () {
          var prevZoom = avatarCropState.zoom || 1;
          var nextZoom = Math.max(1, Math.min(3, Number(el.avatarCropZoom.value) || 1));
          var stage = avatarCropState.stageSize || 260;
          var centerX = (stage / 2 - avatarCropState.offsetX) / prevZoom;
          var centerY = (stage / 2 - avatarCropState.offsetY) / prevZoom;
          avatarCropState.zoom = nextZoom;
          avatarCropState.offsetX = stage / 2 - centerX * nextZoom;
          avatarCropState.offsetY = stage / 2 - centerY * nextZoom;
          clampAndApplyAvatarCrop();
        });
      }

      if (el.avatarCropStage) {
        el.avatarCropStage.addEventListener('pointerdown', function (ev) {
          avatarCropState.dragging = true;
          avatarCropState.startX = ev.clientX;
          avatarCropState.startY = ev.clientY;
          avatarCropState.origX = avatarCropState.offsetX;
          avatarCropState.origY = avatarCropState.offsetY;
          el.avatarCropStage.classList.add('is-dragging');
          if (el.avatarCropStage.setPointerCapture) {
            try { el.avatarCropStage.setPointerCapture(ev.pointerId); } catch (_e) {}
          }
        });
        el.avatarCropStage.addEventListener('pointermove', function (ev) {
          if (!avatarCropState.dragging) return;
          avatarCropState.offsetX = avatarCropState.origX + (ev.clientX - avatarCropState.startX);
          avatarCropState.offsetY = avatarCropState.origY + (ev.clientY - avatarCropState.startY);
          clampAndApplyAvatarCrop();
        });
        var stopCropDrag = function () {
          avatarCropState.dragging = false;
          el.avatarCropStage.classList.remove('is-dragging');
        };
        el.avatarCropStage.addEventListener('pointerup', stopCropDrag);
        el.avatarCropStage.addEventListener('pointercancel', stopCropDrag);
      }

      if (el.avatarCropSave) {
        el.avatarCropSave.addEventListener('click', async function () {
          if (!avatarCropState.file) return;
          showAvatarCropError('');
          var stage = avatarCropState.stageSize || 260;
          var baseScale = stage / Math.min(avatarCropState.natW || 320, avatarCropState.natH || 320);
          var scale = baseScale * (avatarCropState.zoom || 1);
          var dispW = (avatarCropState.natW || 320) * scale;
          var dispH = (avatarCropState.natH || 320) * scale;
          var cropX = Math.max(0, Math.min(1, (-avatarCropState.offsetX) / dispW));
          var cropY = Math.max(0, Math.min(1, (-avatarCropState.offsetY) / dispH));
          var cropSize = Math.max(0.05, Math.min(1, 1 / (avatarCropState.zoom || 1)));

          var formData = new FormData();
          formData.append('file', avatarCropState.file);
          formData.append('cropX', cropX.toFixed(6));
          formData.append('cropY', cropY.toFixed(6));
          formData.append('cropSize', cropSize.toFixed(6));

          var savedOk = false;
          setActionButtonBusy(el.avatarCropSave, true, 'Enviando...');
          try {
            var res = await fetch('/api/profile/avatar', {
              method: 'POST',
              credentials: 'same-origin',
              body: formData
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) {
              throw new Error(data.error || 'Não foi possível enviar a foto.');
            }
            state.profile = data;
            renderProfileHeader();
            savedOk = true;
            closeAvatarCropModal();
            showAlert('Foto profissional atualizada com sucesso.', 'ok');
          } catch (err) {
            showAvatarCropError(err && err.message ? err.message : 'Erro ao enviar foto.');
          } finally {
            setActionButtonBusy(el.avatarCropSave, false, null, savedOk ? { successLabel: 'Salvo' } : undefined);
          }
        });
      }

      [el.cfgAvatarModeCustom, el.cfgAvatarModeGoogle, el.cfgAvatarModeInitials].forEach(function (pillBtn) {
        if (!pillBtn) return;
        pillBtn.addEventListener('click', async function () {
          var targetMode = pillBtn.getAttribute('data-avatar-mode');
          if (!targetMode || !state.profile) return;
          if (targetMode === 'custom' && !state.profile.hasCustomAvatar && state.profile.avatarMode !== 'custom') {
            if (el.cfgAvatarFile) el.cfgAvatarFile.click();
            return;
          }
          if (state.profile.avatarMode === targetMode) return;
          pillBtn.disabled = true;
          try {
            var updated = await apiFetch('/api/profile', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ avatarMode: targetMode })
            });
            state.profile = updated;
            renderProfileHeader();
            showAlert('Modo da foto de perfil atualizado.', 'ok');
          } catch (err) {
            showAlert(err.message || 'Não foi possível alterar o modo da foto.', 'error');
          } finally {
            pillBtn.disabled = false;
            renderAvatarModeControls();
          }
        });
      });

      if (el.cfgAvatarRemoveBtn) {
        el.cfgAvatarRemoveBtn.addEventListener('click', async function () {
          if (!state.profile) return;
          setActionButtonBusy(el.cfgAvatarRemoveBtn, true, 'Removendo...');
          try {
            var res = await fetch('/api/profile/avatar', {
              method: 'DELETE',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ fallbackMode: state.profile.googleAvatarUrl ? 'google' : 'initials' })
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) {
              throw new Error(data.error || 'Não foi possível remover a foto.');
            }
            state.profile = data;
            renderProfileHeader();
            showAlert('Foto própria removida.', 'ok');
          } catch (err) {
            showAlert(err && err.message ? err.message : 'Erro ao remover a foto.', 'error');
          } finally {
            setActionButtonBusy(el.cfgAvatarRemoveBtn, false);
          }
        });
      }

      function setPrivacySafeTitle(node, fullTitle, safeTitle) {
        if (!node) return;
        node.setAttribute('data-privacy-full-title', String(fullTitle || ''));
        node.setAttribute('data-privacy-safe-title', String(safeTitle || ''));
        if (state.privacyMode) {
          if (safeTitle) {
            node.setAttribute('title', String(safeTitle));
          } else {
            node.removeAttribute('title');
          }
        } else if (fullTitle) {
          node.setAttribute('title', String(fullTitle));
        } else {
          node.removeAttribute('title');
        }
      }

      function syncPrivacyTooltips(active) {
        var nodes = document.querySelectorAll('[data-privacy-full-title]');
        for (var i = 0; i < nodes.length; i++) {
          var node = nodes[i];
          if (active) {
            var safe = node.getAttribute('data-privacy-safe-title') || '';
            if (safe) {
              node.setAttribute('title', safe);
            } else {
              node.removeAttribute('title');
            }
          } else {
            var full = node.getAttribute('data-privacy-full-title') || '';
            if (full) {
              node.setAttribute('title', full);
            } else {
              node.removeAttribute('title');
            }
          }
        }
      }

      function applyPrivacyMode(enabled, persist) {
        var active = Boolean(enabled);
        state.privacyMode = active;
        document.documentElement.classList.toggle('vm-privacy-mode', active);
        document.documentElement.classList.toggle('privacy-mode', active);
        document.body.classList.toggle('privacy-mode', active);
        syncPrivacyTooltips(active);
        if (el.privacyToggleBtn) {
          el.privacyToggleBtn.classList.toggle('is-active', active);
          el.privacyToggleBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
          el.privacyToggleBtn.setAttribute(
            'aria-label',
            active ? 'Desativar modo privacidade' : 'Ativar modo privacidade'
          );
          el.privacyToggleBtn.title = active
            ? 'Modo privacidade ativo'
            : 'Ativar modo privacidade';
        }
        if (el.privacyIconOpen) el.privacyIconOpen.classList.toggle('hidden', active);
        if (el.privacyIconClosed) el.privacyIconClosed.classList.toggle('hidden', !active);
        if (el.privacyToggleLabel) {
          el.privacyToggleLabel.textContent = active ? 'Privacidade ativa' : 'Privacidade';
        }
        if (el.mobilePrivacyToggleBtn) {
          el.mobilePrivacyToggleBtn.classList.toggle('is-active', active);
          el.mobilePrivacyToggleBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
          el.mobilePrivacyToggleBtn.textContent = active ? 'Privacidade ativa' : 'Privacidade';
        }
        if (persist) {
          try {
            window.localStorage.setItem(PRIVACY_MODE_STORAGE_KEY, active ? '1' : '0');
          } catch {
            // ignore storage errors
          }
        }
      }

      if (el.privacyToggleBtn) {
        el.privacyToggleBtn.addEventListener('click', function () {
          applyPrivacyMode(!state.privacyMode, true);
        });
      }
      if (el.mobilePrivacyToggleBtn) {
        el.mobilePrivacyToggleBtn.addEventListener('click', function () {
          applyPrivacyMode(!state.privacyMode, true);
        });
      }

      function applySidebarMini(mini, persist) {
        var isMini = Boolean(mini);
        document.documentElement.classList.toggle('vm-sidebar-mini', isMini);
        if (el.appView) el.appView.classList.toggle('sidebar-mini', isMini);
        if (el.sidebar) el.sidebar.classList.toggle('sidebar-mini', isMini);
        if (el.sidebarCollapseBtn) {
          el.sidebarCollapseBtn.setAttribute('aria-pressed', isMini ? 'true' : 'false');
          el.sidebarCollapseBtn.setAttribute('aria-label', isMini ? 'Expandir menu lateral' : 'Recolher menu lateral');
          el.sidebarCollapseBtn.setAttribute('title', isMini ? 'Expandir menu lateral' : 'Recolher menu lateral');
        }
        document.querySelectorAll('.nav-item').forEach(function (linkEl) {
          var labelEl = linkEl.querySelector('.nav-label');
          var fallbackText = labelEl ? labelEl.textContent.trim() : '';
          var tipText = linkEl.getAttribute('data-vm-tooltip') || fallbackText;
          if (isMini && tipText) {
            linkEl.setAttribute('title', tipText);
          } else if (!linkEl.getAttribute('data-vm-tooltip')) {
            linkEl.removeAttribute('title');
          }
        });
        if (persist) {
          try {
            window.localStorage.setItem(SIDEBAR_MINI_STORAGE_KEY, isMini ? '1' : '0');
          } catch {
            // ignore storage errors
          }
        }
      }

      if (el.sidebarCollapseBtn) {
        el.sidebarCollapseBtn.addEventListener('click', function () {
          var nextMini = !(el.appView && el.appView.classList.contains('sidebar-mini'));
          applySidebarMini(nextMini, true);
        });
      }

      /* ---------- Rotina Clínica, Pacotes, Receita Saúde & PWA ---------- */
      var EVO_CATEGORY_LABELS = {
        LIVRE: 'Livre',
        SOAP: 'SOAP',
        TCC: 'TCC',
        CUSTOM: 'Personalizado'
      };

      function populateEvolutionTemplateSelect(selectEl) {
        if (!selectEl) return;
        selectEl.textContent = '';
        var baseOpt = document.createElement('option');
        baseOpt.value = '';
        baseOpt.textContent = 'Aplicar modelo...';
        selectEl.appendChild(baseOpt);
        (state.evolutionTemplates || []).forEach(function (tpl) {
          var opt = document.createElement('option');
          opt.value = tpl.id;
          opt.textContent = tpl.title;
          selectEl.appendChild(opt);
        });
      }

      async function loadEvolutionTemplates(forceReload) {
        await swrFetch(
          '/api/panel/evolution-templates',
          function (data) {
            state.evolutionTemplates = (data && data.templates) || [];
            state.evolutionTemplatesLoaded = true;
            populateEvolutionTemplateSelect(el.recEvoTemplate);
            populateEvolutionTemplateSelect(el.mydayEvoTemplate);
            renderEvolutionTemplatesList();
          },
          {
            force: Boolean(forceReload),
            onLoading: function () {
              if (el.evoTplList) renderCardListSkeleton(el.evoTplList, 3);
            }
          }
        );
      }

      function renderEvolutionTemplatesList() {
        if (!el.evoTplList) return;
        el.evoTplList.textContent = '';
        if (!state.evolutionTemplates || state.evolutionTemplates.length === 0) {
          el.evoTplList.appendChild(
            createEmptyState(
              'Nenhum modelo de evolução cadastrado.',
              'Crie estruturas prontas para agilizar seus registros após as sessões.'
            )
          );
          return;
        }
        state.evolutionTemplates.forEach(function (tpl) {
          var card = document.createElement('div');
          card.className = 'item-card';

          var main = document.createElement('div');
          main.className = 'item-main';
          var title = document.createElement('div');
          title.className = 'item-title';
          var tSpan = document.createElement('span');
          tSpan.textContent = tpl.title;
          title.appendChild(tSpan);

          var catBadge = document.createElement('span');
          catBadge.className = 'badge badge-info';
          catBadge.textContent = EVO_CATEGORY_LABELS[tpl.category] || tpl.category;
          title.appendChild(catBadge);

          if (tpl.isDefault) {
            var defBadge = document.createElement('span');
            defBadge.className = 'badge';
            defBadge.textContent = 'Padrão';
            title.appendChild(defBadge);
          }

          var meta = document.createElement('div');
          meta.className = 'item-meta';
          meta.textContent = (tpl.body || '').replace(/\s+/g, ' ').slice(0, 120) + ((tpl.body || '').length > 120 ? '...' : '');
          main.appendChild(title);
          main.appendChild(meta);

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-secondary btn-sm';
          editBtn.textContent = 'Editar';
          editBtn.addEventListener('click', function () {
            openEvoTemplateEditor(tpl, false);
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Excluir';
          delBtn.addEventListener('click', function () {
            requestDeleteEvoTemplate(tpl);
          });

          actions.appendChild(editBtn);
          actions.appendChild(delBtn);
          card.appendChild(main);
          card.appendChild(actions);
          el.evoTplList.appendChild(card);
        });
      }

      function openEvoTemplateEditor(tpl, asDuplicate) {
        if (!el.evoTplModal) return;
        showBoxError(el.etplError, '');
        if (tpl && !asDuplicate) {
          state.editingEvoTemplateId = tpl.id;
          el.etplModalTitle.textContent = 'Editar modelo de evolução';
          el.etplTitle.value = tpl.title || '';
          el.etplCategory.value = tpl.category || 'CUSTOM';
          el.etplBody.value = tpl.body || '';
        } else {
          state.editingEvoTemplateId = null;
          el.etplModalTitle.textContent = 'Novo modelo de evolução';
          el.etplTitle.value = '';
          el.etplCategory.value = 'CUSTOM';
          el.etplBody.value = '';
        }
        openOverlay(el.evoTplModal);
        el.etplTitle.focus();
      }

      function requestDeleteEvoTemplate(tpl) {
        openConfirmModal({
          title: 'Excluir modelo de evolução?',
          patientName: tpl.title,
          dateTimeLabel: EVO_CATEGORY_LABELS[tpl.category] || tpl.category,
          description: 'As evoluções já registradas em prontuários não serão alteradas.',
          confirmText: 'Excluir modelo',
          confirmBtnClass: 'btn-danger-solid',
          showReason: false,
          onConfirm: async function () {
            await apiFetch('/api/panel/evolution-templates/' + encodeURIComponent(tpl.id), {
              method: 'DELETE'
            });
            showAlert('Modelo de evolução removido.', 'ok');
            await loadEvolutionTemplates(true);
          }
        });
      }

      function applyEvolutionTemplateToField(selectEl, textareaEl) {
        if (!selectEl || !textareaEl) return;
        var tplId = selectEl.value;
        if (!tplId) return;
        var tpl = (state.evolutionTemplates || []).find(function (t) { return t.id === tplId; });
        if (!tpl) {
          selectEl.value = '';
          return;
        }
        if (getRichFieldValue(textareaEl).length > 0) {
          openConfirmModal({
            title: 'Sobrescrever texto atual?',
            patientName: tpl.title,
            dateTimeLabel: EVO_CATEGORY_LABELS[tpl.category] || tpl.category,
            description: 'Já existe texto digitado no registro. Deseja substituir pelo modelo selecionado?',
            confirmText: 'Aplicar modelo',
            confirmBtnClass: 'btn-primary',
            showReason: false,
            onConfirm: async function () {
              setRichFieldValue(textareaEl, tpl.body || '');
              selectEl.value = '';
              focusRichField(textareaEl);
            }
          });
          selectEl.value = '';
          return;
        }
        setRichFieldValue(textareaEl, tpl.body || '');
        selectEl.value = '';
        focusRichField(textareaEl);
      }

      if (el.recEvoTemplate) {
        el.recEvoTemplate.addEventListener('change', function () {
          applyEvolutionTemplateToField(el.recEvoTemplate, el.recEvoContent);
        });
      }
      if (el.mydayEvoTemplate) {
        el.mydayEvoTemplate.addEventListener('change', function () {
          applyEvolutionTemplateToField(el.mydayEvoTemplate, el.mydayEvoContent);
        });
      }
      if (el.evoTplNewBtn) {
        el.evoTplNewBtn.addEventListener('click', function () {
          openEvoTemplateEditor(null, false);
        });
      }
      if (el.etplClose) {
        el.etplClose.addEventListener('click', function () { closeOverlay(el.evoTplModal); });
      }
      if (el.etplCancelBtn) {
        el.etplCancelBtn.addEventListener('click', function () { closeOverlay(el.evoTplModal); });
      }
      if (el.etplSaveBtn) {
        el.etplSaveBtn.addEventListener('click', async function () {
          showBoxError(el.etplError, '');
          var title = el.etplTitle.value.trim();
          var body = el.etplBody.value.trim();
          if (title.length < 2) {
            showBoxError(el.etplError, 'Informe o título com pelo menos 2 caracteres.');
            el.etplTitle.focus();
            return;
          }
          if (!body) {
            showBoxError(el.etplError, 'Informe a estrutura do modelo.');
            el.etplBody.focus();
            return;
          }
          el.etplSaveBtn.disabled = true;
          try {
            var payload = {
              title: title,
              category: el.etplCategory.value,
              body: body
            };
            if (state.editingEvoTemplateId) {
              await apiFetch('/api/panel/evolution-templates/' + encodeURIComponent(state.editingEvoTemplateId), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Modelo de evolução atualizado.', 'ok');
            } else {
              await apiFetch('/api/panel/evolution-templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              showAlert('Modelo de evolução criado.', 'ok');
            }
            closeOverlay(el.evoTplModal);
            state.editingEvoTemplateId = null;
            await loadEvolutionTemplates(true);
          } catch (err) {
            showBoxError(el.etplError, err.message);
          } finally {
            el.etplSaveBtn.disabled = false;
          }
        });
      }

      /* ---------- Link de Anamnese (/anamnese/:token) ---------- */
      if (el.pfIntakeLinkBtn) {
        el.pfIntakeLinkBtn.addEventListener('click', async function () {
          if (!state.currentPatientId) return;
          el.pfIntakeLinkBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/intake-link', {
              method: 'POST'
            });
            showBoxError(el.ilError, '');
            el.ilUrl.value = res.url || (window.location.origin + res.path);
            el.ilExpires.textContent = res.expiresAt
              ? 'Expira em ' + formatDateBr(String(res.expiresAt).slice(0, 10)) + ' (uso único).'
              : 'Expira em 7 dias (uso único).';
            if (res.whatsappUrl) {
              el.ilWaBtn.href = res.whatsappUrl;
              el.ilWaBtn.classList.remove('hidden');
            } else {
              el.ilWaBtn.classList.add('hidden');
            }
            openOverlay(el.intakeLinkModal);
          } catch (err) {
            showAlert(err.message, 'error');
          } finally {
            el.pfIntakeLinkBtn.disabled = false;
          }
        });
      }
      if (el.ilClose) {
        el.ilClose.addEventListener('click', function () { closeOverlay(el.intakeLinkModal); });
      }
      if (el.ilCopyBtn) {
        el.ilCopyBtn.addEventListener('click', async function () {
          if (!el.ilUrl.value) return;
          try {
            await navigator.clipboard.writeText(el.ilUrl.value);
            flashButtonCopied(el.ilCopyBtn, 'Link copiado!', 'Copiar link');
          } catch {
            showBoxError(el.ilError, 'Copie manualmente o link acima.');
          }
        });
      }

      /* ---------- Pacotes de Sessões por Paciente ---------- */
      function renderPatientPackages() {
        if (!el.pfPkgList) return;
        el.pfPkgList.textContent = '';
        var list = state.currentPatientPackages || [];
        if (list.length === 0) {
          var none = document.createElement('p');
          none.className = 'item-meta';
          none.style.margin = '0';
          none.textContent = 'Nenhum pacote cadastrado para este paciente.';
          el.pfPkgList.appendChild(none);
          return;
        }
        list.forEach(function (pkg) {
          var card = document.createElement('div');
          card.className = 'pkg-card';
          if (pkg && pkg.id) card.setAttribute('data-entity-id', String(pkg.id));

          var left = document.createElement('div');
          var titleRow = document.createElement('div');
          titleRow.style.display = 'flex';
          titleRow.style.alignItems = 'center';
          titleRow.style.gap = '8px';
          titleRow.style.flexWrap = 'wrap';

          var nameEl = document.createElement('strong');
          nameEl.textContent = pkg.name;
          titleRow.appendChild(nameEl);

          var prog = document.createElement('span');
          prog.className = 'pkg-progress';
          prog.textContent = pkg.progressLabel || (pkg.usedSessions + '/' + pkg.totalSessions);
          titleRow.appendChild(prog);

          var paySt = document.createElement('span');
          paySt.className = pkg.paymentStatus === 'PAID' ? 'status-pill status-CONFIRMED' : 'status-pill status-PENDING';
          paySt.textContent = pkg.paymentStatus === 'PAID' ? 'Pago' : 'Pendente';
          titleRow.appendChild(paySt);

          var meta = document.createElement('div');
          meta.className = 'item-meta privacy-blur';
          meta.style.fontSize = '0.8rem';
          meta.textContent = (pkg.totalPriceFormatted || formatBrlFromCents(pkg.totalPriceCents || 0)) +
            ' • ' + (pkg.remainingSessions || 0) + ' restante(s)';
          left.appendChild(titleRow);
          left.appendChild(meta);

          if (pkg.lowBalanceWarning) {
            var warn = document.createElement('div');
            warn.style.fontSize = '0.78rem';
            warn.style.color = '#92400e';
            warn.style.fontWeight = '600';
            warn.textContent = pkg.lowBalanceWarning;
            left.appendChild(warn);
          }

          var actions = document.createElement('div');
          actions.className = 'item-actions';

          if (pkg.paymentStatus !== 'PAID') {
            var markPaidBtn = document.createElement('button');
            markPaidBtn.type = 'button';
            markPaidBtn.className = 'btn btn-secondary btn-sm';
            markPaidBtn.textContent = 'Marcar pago';
            markPaidBtn.addEventListener('click', async function () {
              await apiFetch('/api/panel/packages/' + encodeURIComponent(pkg.id), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentStatus: 'PAID', paymentMethod: 'PIX' })
              });
              showAlert('Pacote marcado como pago.', 'ok');
              await refreshCurrentPatientPackages();
              pulseEntityById(pkg.id);
            });
            actions.appendChild(markPaidBtn);
          }

          var rmPkgBtn = document.createElement('button');
          rmPkgBtn.type = 'button';
          rmPkgBtn.className = 'btn btn-danger btn-sm';
          rmPkgBtn.textContent = 'Remover';
          rmPkgBtn.addEventListener('click', function () {
            openConfirmModal({
              title: 'Remover pacote de sessões?',
              patientName: pkg.name,
              dateTimeLabel: pkg.progressLabel || '',
              description: 'As sessões já realizadas continuam no histórico.',
              confirmText: 'Remover pacote',
              confirmBtnClass: 'btn-danger-solid',
              showReason: false,
              onConfirm: async function () {
                await apiFetch('/api/panel/packages/' + encodeURIComponent(pkg.id), {
                  method: 'DELETE'
                });
                showAlert('Pacote removido.', 'ok');
                await refreshCurrentPatientPackages();
              }
            });
          });
          actions.appendChild(rmPkgBtn);

          card.appendChild(left);
          card.appendChild(actions);
          el.pfPkgList.appendChild(card);
        });
      }

      async function refreshCurrentPatientPackages() {
        if (!state.currentPatientId) return;
        var res = await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/packages');
        state.currentPatientPackages = (res && res.packages) || [];
        renderPatientPackages();
      }

      if (el.pfPkgAddBtn) {
        el.pfPkgAddBtn.addEventListener('click', async function () {
          if (!state.currentPatientId) return;
          showBoxError(el.pfPkgError, '');
          var sessionsNum = Number(el.pfPkgSessions.value);
          var priceCents = parseBrlInputToCents(el.pfPkgPrice.value);
          if (!Number.isInteger(sessionsNum) || sessionsNum < 1 || sessionsNum > 200) {
            showBoxError(el.pfPkgError, 'Informe entre 1 e 200 sessões no pacote.');
            return;
          }
          if (priceCents === null || priceCents < 0) {
            showBoxError(el.pfPkgError, 'Informe o valor total do pacote.');
            return;
          }
          el.pfPkgAddBtn.disabled = true;
          try {
            await apiFetch('/api/panel/patients/' + encodeURIComponent(state.currentPatientId) + '/packages', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: el.pfPkgName.value.trim() || undefined,
                totalSessions: sessionsNum,
                totalPriceCents: priceCents,
                paymentStatus: el.pfPkgPaid && el.pfPkgPaid.checked ? 'PAID' : 'PENDING',
                paymentMethod: el.pfPkgPaid && el.pfPkgPaid.checked ? 'PIX' : null
              })
            });
            el.pfPkgName.value = '';
            el.pfPkgPrice.value = '';
            if (el.pfPkgPaid) el.pfPkgPaid.checked = false;
            showAlert('Pacote adicionado ao paciente.', 'ok');
            await refreshCurrentPatientPackages();
          } catch (err) {
            showBoxError(el.pfPkgError, err.message);
          } finally {
            el.pfPkgAddBtn.disabled = false;
          }
        });
      }

      /* ---------- Fechamento Mensal & Receita Saúde ---------- */
      async function openMonthlyClosingModal(preselectedPatientId) {
        if (!el.monthlyClosingModal) return;
        showBoxError(el.mcError, '');
        el.mcSuccess.className = 'alert alert-ok';
        el.mcSuccess.textContent = '';
        el.mcResult.classList.add('hidden');
        state.closingAppointmentIds = [];
        var baseYm = state.financeMonth || getLocalTodayIso().slice(0, 7);
        var ymParts = baseYm.split('-');
        var nowYear = new Date().getFullYear();
        var baseYear = parseInt(ymParts[0], 10) || nowYear;
        var baseMonth = ymParts[1] && ymParts[1].length === 2 ? ymParts[1] : '01';
        if (el.mcYearSelect) {
          var minYear = Math.min(nowYear, baseYear) - 2;
          var maxYear = Math.max(nowYear, baseYear) + 1;
          el.mcYearSelect.textContent = '';
          for (var y = maxYear; y >= minYear; y -= 1) {
            var yOpt = document.createElement('option');
            yOpt.value = String(y);
            yOpt.textContent = String(y);
            el.mcYearSelect.appendChild(yOpt);
          }
          el.mcYearSelect.value = String(baseYear);
        }
        if (el.mcMonthSelect) {
          el.mcMonthSelect.value = baseMonth;
        }
        if (el.mcIncludeNoshow && state.profile) {
          el.mcIncludeNoshow.checked = Boolean(state.profile.chargeNoShowByDefault);
        }

        if (!state.patients || state.patients.length === 0) {
          try {
            var patRes = await apiFetch('/api/panel/patients');
            state.patients = (patRes && patRes.patients) || [];
          } catch {
            // ignore
          }
        }
        el.mcPatient.textContent = '';
        var blankOpt = document.createElement('option');
        blankOpt.value = '';
        blankOpt.textContent = 'Selecione o paciente...';
        el.mcPatient.appendChild(blankOpt);
        (state.patients || []).forEach(function (pat) {
          var opt = document.createElement('option');
          opt.value = pat.id;
          opt.textContent = pat.name;
          el.mcPatient.appendChild(opt);
        });
        if (preselectedPatientId) {
          el.mcPatient.value = preselectedPatientId;
        }
        attachPatientSearchCombobox(el.mcPatient, {
          allowAll: false,
          placeholder: 'Buscar paciente por nome, telefone ou CPF...'
        });
        if (typeof el.mcPatient._syncCombobox === 'function') el.mcPatient._syncCombobox();
        openOverlay(el.monthlyClosingModal);
      }

      if (el.finClosingBtn) {
        el.finClosingBtn.addEventListener('click', function () {
          openMonthlyClosingModal(null);
        });
      }
      if (el.pfClosingBtn) {
        el.pfClosingBtn.addEventListener('click', function () {
          openMonthlyClosingModal(state.currentPatientId);
        });
      }
      if (el.mcClose) {
        el.mcClose.addEventListener('click', function () { closeOverlay(el.monthlyClosingModal); });
      }
      if (el.mcGenerateBtn) {
        el.mcGenerateBtn.addEventListener('click', async function () {
          showBoxError(el.mcError, '');
          el.mcSuccess.className = 'alert alert-ok';
          el.mcSuccess.textContent = '';
          var pid = el.mcPatient.value;
          var month = (el.mcYearSelect && el.mcMonthSelect && el.mcYearSelect.value && el.mcMonthSelect.value)
            ? (el.mcYearSelect.value + '-' + el.mcMonthSelect.value)
            : '';
          if (!pid) {
            showBoxError(el.mcError, 'Selecione o paciente.');
            return;
          }
          if (!month) {
            showBoxError(el.mcError, 'Selecione o mês de competência.');
            return;
          }
          el.mcGenerateBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/finance/monthly-closing', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                patientId: pid,
                month: month,
                includeNoShow: Boolean(el.mcIncludeNoshow && el.mcIncludeNoshow.checked)
              })
            });
            state.closingAppointmentIds = res.appointmentIds || [];
            el.mcSummary.textContent = '';
            var line1 = document.createElement('strong');
            line1.className = 'privacy-blur';
            line1.textContent = (res.patient && res.patient.name) + ' — ' + res.totalFormatted;
            var line2 = document.createElement('div');
            line2.className = 'item-meta';
            line2.style.marginTop = '4px';
            line2.textContent = res.totalSessions + ' atendimento(s) em ' + res.periodLabel;
            el.mcSummary.appendChild(line1);
            el.mcSummary.appendChild(line2);
            el.mcQrImg.src = res.qrCodeDataUrl;
            el.mcBrcode.value = res.brCode;
            if (res.patient && res.patient.whatsappUrl) {
              el.mcWaBtn.href = res.patient.whatsappUrl;
              el.mcWaBtn.classList.remove('hidden');
            } else {
              el.mcWaBtn.classList.add('hidden');
            }
            el.mcResult.classList.remove('hidden');
          } catch (err) {
            showBoxError(el.mcError, err.message);
          } finally {
            el.mcGenerateBtn.disabled = false;
          }
        });
      }
      if (el.mcCopyBtn) {
        el.mcCopyBtn.addEventListener('click', async function () {
          if (!el.mcBrcode.value) return;
          try {
            await navigator.clipboard.writeText(el.mcBrcode.value);
            flashButtonCopied(el.mcCopyBtn, 'Código Pix copiado!', 'Copiar código Pix');
          } catch {
            showBoxError(el.mcError, 'Copie manualmente o código Pix acima.');
          }
        });
      }
      if (el.mcPayAllBtn) {
        el.mcPayAllBtn.addEventListener('click', async function () {
          if (!state.closingAppointmentIds || state.closingAppointmentIds.length === 0) return;
          el.mcPayAllBtn.disabled = true;
          try {
            var res = await apiFetch('/api/panel/finance/monthly-closing/pay', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                appointmentIds: state.closingAppointmentIds,
                paymentMethod: 'PIX'
              })
            });
            el.mcSuccess.textContent = (res.paidCount || state.closingAppointmentIds.length) + ' atendimento(s) marcados como pagos.';
            el.mcSuccess.className = 'alert alert-ok visible';
            await loadFinance(true);
            if (state.currentPatientId) {
              await openPatientProfile(state.currentPatientId, state.pfPane);
            }
          } catch (err) {
            showBoxError(el.mcError, err.message);
          } finally {
            el.mcPayAllBtn.disabled = false;
          }
        });
      }

      function triggerReceitaSaudeDownload(format) {
        var month = state.financeMonth || getLocalTodayIso().slice(0, 7);
        var url = '/api/panel/finance/receita-saude?month=' + encodeURIComponent(month) + '&format=' + encodeURIComponent(format);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'receita-saude-' + month + '.' + format;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      if (el.finReceitaCsvBtn) {
        el.finReceitaCsvBtn.addEventListener('click', function () {
          triggerReceitaSaudeDownload('csv');
        });
      }
      if (el.finReceitaPdfBtn) {
        el.finReceitaPdfBtn.addEventListener('click', function () {
          triggerReceitaSaudeDownload('pdf');
        });
      }

      /* ---------- Foco Clínico na Tela Inicial ---------- */
      function renderMyDayFocusAppt(appt) {
        if (!el.mydayFocusEmpty || !el.mydayFocusBody) return;
        if (el.mydayFocusSkeleton) el.mydayFocusSkeleton.classList.add('hidden');
        if (!appt) {
          el.mydayFocusEmpty.classList.remove('hidden');
          if (el.mydayActiveWrap) el.mydayActiveWrap.classList.add('hidden');
          el.mydayFocusBody.classList.add('hidden');
          state.myDaySelectedApptId = null;
          return;
        }
        state.myDaySelectedApptId = appt.id;
        el.mydayFocusEmpty.classList.add('hidden');
        if (el.mydayActiveWrap) el.mydayActiveWrap.classList.remove('hidden');
        el.mydayFocusBody.classList.remove('hidden');

        if (el.ovwFocusEyebrow) {
          if (appt.isCurrent) {
            el.ovwFocusEyebrow.textContent = 'Sessão em andamento';
          } else if (appt.isUpcoming) {
            el.ovwFocusEyebrow.textContent = 'Próxima sessão';
          } else if (appt.status === 'COMPLETED' && !appt.hasEvolution) {
            el.ovwFocusEyebrow.textContent = 'Evolução pendente';
          } else {
            el.ovwFocusEyebrow.textContent = 'Sessão selecionada';
          }
        }

        el.mydayPatientName.textContent = (appt.patient && appt.patient.name) || 'Paciente';
        if (appt.activePackage) {
          el.mydayPkgBadge.textContent = 'Pacote ' + appt.activePackage.usedSessions + '/' + appt.activePackage.totalSessions;
          el.mydayPkgBadge.classList.remove('hidden');
        } else {
          el.mydayPkgBadge.classList.add('hidden');
        }

        el.mydaySessionMeta.textContent = '';
        el.mydaySessionMeta.appendChild(document.createTextNode(
          formatTimeRangeDisplay(appt.time, appt.endTime, ' – ') +
          ' • ' + (appt.modality === 'IN_PERSON' ? 'Presencial' : 'Online')
        ));
        if (appt.priceCents !== null && appt.priceCents !== undefined) {
          el.mydaySessionMeta.appendChild(document.createTextNode(' • '));
          var priceSpan = document.createElement('span');
          priceSpan.className = 'privacy-blur';
          priceSpan.textContent = formatBrlFromCents(appt.priceCents);
          el.mydaySessionMeta.appendChild(priceSpan);
        }

        el.mydayStatusPill.className = 'status-pill status-' + appt.status;
        el.mydayStatusPill.textContent = STATUS_LABELS[appt.status] || appt.status;
        el.mydayFinStatus.textContent = PAYMENT_STATUS_LABELS[appt.paymentStatus] || 'Pendente';

        if (appt.modality === 'ONLINE' && appt.meetingUrl) {
          el.mydayMeetBtn.href = appt.meetingUrl;
          el.mydayMeetBtn.classList.remove('hidden');
        } else {
          el.mydayMeetBtn.classList.add('hidden');
        }
        if (appt.patient && appt.patient.whatsappUrl) {
          el.mydayWaBtn.href = appt.patient.whatsappUrl;
          el.mydayWaBtn.classList.remove('hidden');
        } else {
          el.mydayWaBtn.classList.add('hidden');
        }

        el.mydayDoneBtn.disabled = appt.status === 'COMPLETED';
        el.mydayNoshowBtn.disabled = appt.status === 'NO_SHOW';

        if (appt.lastEvolution && appt.lastEvolution.excerpt) {
          el.mydayLastEvoTitle.textContent = 'Última evolução (' + formatDateBr(appt.lastEvolution.sessionDate) + ')';
          el.mydayLastEvoBody.textContent = appt.lastEvolution.excerpt;
          el.mydayLastEvoBox.classList.remove('hidden');
        } else {
          el.mydayLastEvoBox.classList.add('hidden');
        }

        el.mydayEvoMsg.className = 'alert';
        el.mydayEvoMsg.textContent = '';
        el.mydayEvoTitle.value = 'Sessão de ' + formatDateBr(appt.dateIso);
        setRichFieldValue(el.mydayEvoContent, '');
        if (el.mydayEvoTemplate) el.mydayEvoTemplate.value = '';
      }

      function getSelectedMyDayAppt() {
        var queue = (state.myDayData && (state.myDayData.queue || state.myDayData.todayAppointments)) || [];
        return queue.find(function (q) { return q.id === state.myDaySelectedApptId; }) || null;
      }

      if (el.mydayDoneBtn) {
        el.mydayDoneBtn.addEventListener('click', function () {
          var appt = getSelectedMyDayAppt();
          if (appt) {
            requestStatusChange(appt, 'COMPLETED', async function () {
              await loadOverview(true);
              if (el.ovwDayCard && window.VernaMotion && typeof window.VernaMotion.pulseUpdated === 'function') {
                window.VernaMotion.pulseUpdated(el.ovwDayCard);
              }
            });
          }
        });
      }
      if (el.mydayNoshowBtn) {
        el.mydayNoshowBtn.addEventListener('click', function () {
          var appt = getSelectedMyDayAppt();
          if (appt) requestStatusChange(appt, 'NO_SHOW', function () { return loadOverview(true); });
        });
      }
      if (el.mydayOpenRecordBtn) {
        el.mydayOpenRecordBtn.addEventListener('click', function () {
          var appt = getSelectedMyDayAppt();
          if (appt && appt.patient && appt.patient.id) {
            openPatientProfile(appt.patient.id, 'records').catch(function (e) { showAlert(e.message, 'error'); });
          }
        });
      }
      if (el.mydayEvoSaveBtn) {
        el.mydayEvoSaveBtn.addEventListener('click', async function () {
          var appt = getSelectedMyDayAppt();
          if (!appt || !appt.patient || !appt.patient.id) return;
          var content = getRichFieldValue(el.mydayEvoContent);
          if (!content) {
            el.mydayEvoMsg.className = 'alert alert-error visible';
            el.mydayEvoMsg.textContent = 'Escreva o registro da evolução antes de salvar.';
            focusRichField(el.mydayEvoContent);
            return;
          }
          var mydayEvoSavedOk = false;
          setActionButtonBusy(el.mydayEvoSaveBtn, true, 'Salvando...');
          try {
            await apiFetch('/api/panel/patients/' + encodeURIComponent(appt.patient.id) + '/evolutions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sessionDate: appt.dateIso,
                appointmentId: appt.id,
                title: el.mydayEvoTitle.value.trim() || null,
                content: content
              })
            });
            mydayEvoSavedOk = true;
            el.mydayEvoMsg.className = 'alert alert-ok visible';
            el.mydayEvoMsg.textContent = 'Evolução salva no prontuário com sigilo.';
            setRichFieldValue(el.mydayEvoContent, '');
            await loadOverview(true);
            if (el.ovwDayCard && window.VernaMotion && typeof window.VernaMotion.pulseUpdated === 'function') {
              window.VernaMotion.pulseUpdated(el.ovwDayCard);
            }
          } catch (err) {
            el.mydayEvoMsg.className = 'alert alert-error visible';
            el.mydayEvoMsg.textContent = err.message;
          } finally {
            setActionButtonBusy(el.mydayEvoSaveBtn, false, null, mydayEvoSavedOk ? { successLabel: 'Salva' } : undefined);
          }
        });
      }

      function isStandalonePwa() {
        return Boolean(
          (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
          window.navigator.standalone === true
        );
      }

      function enforcePwaStandaloneNav() {
        if (!isStandalonePwa()) return;
        var loginHomeLink = document.getElementById('login-home-link');
        if (loginHomeLink) loginHomeLink.classList.add('hidden');
        document.querySelectorAll('a[href="/"]').forEach(function (rootLink) {
          rootLink.addEventListener('click', function (ev) {
            ev.preventDefault();
            if (el.appView && !el.appView.classList.contains('hidden')) {
              switchTab('overview', false, 'push');
            }
          });
        });
      }

      function consumeSsrBootstrap() {
        var bootNode = document.getElementById('vm-ssr-bootstrap');
        if (!bootNode) return null;
        var parsed = null;
        try {
          var raw = bootNode.textContent || '';
          if (raw.trim()) {
            parsed = JSON.parse(raw);
          }
        } catch (_err) {
          parsed = null;
        }
        if (bootNode.parentNode) {
          bootNode.parentNode.removeChild(bootNode);
        }
        if (parsed && parsed.profile && typeof parsed.profile === 'object') {
          panelMemoryCache.set('/api/panel/me', {
            data: parsed.profile,
            hash: stableJsonFingerprint(parsed.profile),
            updatedAt: Date.now()
          });
        }
        return parsed;
      }

      async function init() {
        enforcePwaStandaloneNav();
        initAiBriefCards();
        applyPrivacyMode(loadPrivacyMode(), false);
        applySidebarMini(loadSidebarMini(), false);
        applyAgendaSidebarOpen(state.agendaSidebarOpen, false);
        syncAgendaLayerCheckboxes();
        applyAgendaLayerAttributes();
        syncAgendaDayOptsUI();
        if (__BOOT && __BOOT.ssrShell) {
          if (__BOOT.ssrShell.currentMonthIso && !state.financeMonth) {
            state.financeMonth = __BOOT.ssrShell.currentMonthIso;
          }
          if (typeof __BOOT.ssrShell.pendingRequestsCount === 'number') {
            state.lastKnownPendingCount = Math.max(0, __BOOT.ssrShell.pendingRequestsCount);
          }
          if (__BOOT.ssrShell.initialTodayInsight) {
            var seededTodayInsight = Object.assign({}, __BOOT.ssrShell.initialTodayInsight);
            if (seededTodayInsight.source === 'local') {
              seededTodayInsight._ssrLocalSeed = true;
            }
            panelMemoryCache.set('/api/insights/today', {
              data: seededTodayInsight,
              hash: stableJsonFingerprint(seededTodayInsight),
              updatedAt: Date.now()
            });
          }
        }
        state.agendaCursorIso = getLocalTodayIso();
        state.agendaMiniMonthIso = state.agendaCursorIso.slice(0, 7);
        state.weekStartIso = getSundayIsoFromIso(state.agendaCursorIso);
        ensureNowTimeLineInterval();

        if (el.loginView && !el.loginView.classList.contains('hidden')) {
          showLogin();
          return;
        }

        var initialTab = resolveTabFromPathname(window.location.pathname) || (__BOOT && __BOOT.initialTab) || 'overview';
        applyTabVisibilityDom(initialTab);

        if (el.appView && !el.appView.classList.contains('hidden')) {
          syncRouteForTab(initialTab, 'replace');
          var ssrBoot = consumeSsrBootstrap();
          if (initialTab !== 'overview') {
            pollPendingRequestsSummary();
          }
          startPendingRequestsPolling();
          if (ssrBoot && ssrBoot.profile) {
            state.profile = ssrBoot.profile;
            renderProfileHeader();
            try {
              await loadTabData(initialTab, false);
            } catch (bootTabErr) {
              showAlert(bootTabErr && bootTabErr.message ? bootTabErr.message : 'Erro ao carregar visão geral do painel.', 'error');
            }
            return;
          }
          var settled = await Promise.allSettled([
            apiFetch('/api/panel/me'),
            loadTabData(initialTab, false)
          ]);
          var profRes = settled[0];
          var tabRes = settled[1];
          if (profRes.status === 'fulfilled') {
            state.profile = profRes.value;
            renderProfileHeader();
          } else {
            showLogin();
            return;
          }
          if (tabRes.status === 'rejected') {
            var tabErr = tabRes.reason;
            showAlert(tabErr && tabErr.message ? tabErr.message : 'Erro ao carregar visão geral do painel.', 'error');
          }
          return;
        }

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
          syncRouteForTab(initialTab, 'replace');
          if (initialTab !== 'overview') {
            pollPendingRequestsSummary();
          }
          startPendingRequestsPolling();
          await loadTabData(initialTab, false);
        } catch (err) {
          showAlert(err && err.message ? err.message : 'Erro ao carregar visão geral do painel.', 'error');
        }
      }

      init();
      if ('serviceWorker' in navigator && typeof navigator.serviceWorker.register === 'function') {
        navigator.serviceWorker.register('/sw.js').catch(function () {});
      }
    })();
