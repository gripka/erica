import { createHash } from 'node:crypto';

export const CONSULTA_CSS = `
:root {
  color-scheme: light only;
  --bg: #f8f7f3;
  --surface: #ffffff;
  --ink: #18241d;
  --muted: #52635d;
  --line: rgba(24, 24, 27, 0.11);
  --line-soft: rgba(24, 24, 27, 0.07);
  --accent: #134a31;
  --accent-hover: #0e3a26;
  --accent-soft: #f2f6f3;
  --danger: #991b1b;
  --danger-bg: #fef2f2;
  --danger-line: rgba(153, 27, 27, 0.2);
}

*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.ss-topbar {
  height: 56px;
  background: var(--surface);
  border-bottom: 1px solid var(--line-soft);
  display: flex;
  align-items: center;
  padding: 0 20px;
}

.ss-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 14px;
  color: var(--ink);
}

.ss-brand-sep {
  color: rgba(24, 24, 27, 0.28);
  font-weight: 400;
}

.ss-brand-sub {
  color: var(--muted);
  font-weight: 400;
}

.ss-shell {
  max-width: 540px;
  margin: 0 auto;
  padding: 36px 16px 56px;
}

.ss-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(24, 24, 27, 0.04);
}

.ss-card-head {
  padding: 20px 22px 16px;
  border-bottom: 1px solid var(--line-soft);
}

.ss-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.ss-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
}

.ss-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent);
}

.ss-status-badge.is-cancelled .ss-status-dot {
  background: var(--danger);
}

.ss-status-badge.is-confirmed-presence {
  background: var(--accent-soft);
  border-color: rgba(19, 74, 49, 0.25);
  color: var(--accent);
}

.ss-title {
  margin: 0 0 4px;
  font-size: 20px;
  line-height: 1.3;
  letter-spacing: -0.015em;
  color: var(--ink);
}

.ss-subtitle {
  margin: 0;
  font-size: 14px;
  color: var(--muted);
  line-height: 1.45;
}

.ss-body {
  padding: 18px 22px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ss-details {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  padding: 14px;
  background: #faf9f5;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
}

.ss-detail-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
  line-height: 1.45;
}

.ss-detail-label {
  color: var(--muted);
  flex-shrink: 0;
}

.ss-detail-val {
  color: var(--ink);
  font-weight: 500;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.ss-tz-note {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}

.ss-notice {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #faf9f5;
  font-size: 13px;
  line-height: 1.45;
  color: var(--muted);
}

.ss-feedback {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.45;
}

.ss-feedback.is-ok {
  background: var(--accent-soft);
  border: 1px solid rgba(19, 74, 49, 0.25);
  color: var(--accent);
}

.ss-feedback.is-error {
  background: var(--danger-bg);
  border: 1px solid var(--danger-line);
  color: var(--danger);
}

.ss-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ss-secondary-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.ss-btn {
  appearance: none;
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.ss-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ss-btn-primary {
  background: var(--accent);
  color: #f8f7f3;
}

.ss-btn-primary:hover:not(:disabled) {
  background: var(--accent-hover);
}

.ss-btn-secondary {
  background: var(--surface);
  color: var(--ink);
  border-color: var(--line);
}

.ss-btn-secondary:hover:not(:disabled) {
  background: #faf9f5;
}

.ss-btn-danger {
  background: var(--surface);
  color: var(--danger);
  border-color: var(--danger-line);
}

.ss-btn-danger:hover:not(:disabled) {
  background: var(--danger-bg);
}

.ss-panel {
  border-top: 1px solid var(--line-soft);
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ss-panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.ss-slots-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ss-select {
  width: 100%;
  min-height: 38px;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 14px;
  background: var(--surface);
  color: var(--ink);
}

.ss-slot-btn {
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  border-radius: 8px;
  padding: 8px 6px;
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.ss-slot-btn:hover:not(:disabled) {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}

.ss-slot-btn.is-selected {
  background: var(--accent);
  border-color: var(--accent);
  color: #f8f7f3;
}

.ss-hidden {
  display: none;
}

.ss-footer {
  margin-top: 16px;
  text-align: center;
  font-size: 12px;
  color: var(--muted);
}

@media (max-width: 480px) {
  .ss-secondary-row {
    grid-template-columns: 1fr;
  }
  .ss-slots-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
`.trim();

export const CONSULTA_JS = `
(function () {
  var root = document.getElementById('consulta-root');
  if (!root) return;
  var token = root.getAttribute('data-token') || '';
  if (!token) return;

  var statusBadge = document.getElementById('ss-status-badge');
  var statusText = document.getElementById('ss-status-text');
  var headingEl = document.getElementById('ss-heading');
  var subtitleEl = document.getElementById('ss-subtitle');
  var detailsEl = document.getElementById('ss-details');
  var tzNoteEl = document.getElementById('ss-tz-note');
  var meetRowEl = document.getElementById('ss-meet-wrap');
  var meetLinkEl = document.getElementById('ss-meet-link');
  var noticeEl = document.getElementById('ss-notice');
  var feedbackEl = document.getElementById('ss-feedback');
  var actionsEl = document.getElementById('ss-actions');
  var confirmBtn = document.getElementById('ss-confirm-btn');
  var rescheduleToggleBtn = document.getElementById('ss-reschedule-toggle-btn');
  var cancelToggleBtn = document.getElementById('ss-cancel-toggle-btn');
  var cancelPanel = document.getElementById('ss-cancel-panel');
  var cancelConfirmBtn = document.getElementById('ss-cancel-confirm-btn');
  var cancelAbortBtn = document.getElementById('ss-cancel-abort-btn');
  var reschedulePanel = document.getElementById('ss-reschedule-panel');
  var daySelect = document.getElementById('ss-day-select');
  var slotsGrid = document.getElementById('ss-slots-grid');
  var reschedConfirmBtn = document.getElementById('ss-resched-confirm-btn');
  var reschedAbortBtn = document.getElementById('ss-resched-abort-btn');

  var currentAppt = null;
  var selectedSlot = null;

  function showFeedback(msg, kind) {
    if (!feedbackEl) return;
    if (!msg) {
      feedbackEl.textContent = '';
      feedbackEl.classList.add('ss-hidden');
      feedbackEl.classList.remove('is-ok', 'is-error');
      return;
    }
    feedbackEl.textContent = msg;
    feedbackEl.classList.remove('ss-hidden', 'is-ok', 'is-error');
    feedbackEl.classList.add(kind === 'ok' ? 'is-ok' : 'is-error');
  }

  function addDetailRow(label, value) {
    var row = document.createElement('div');
    row.className = 'ss-detail-row';
    var l = document.createElement('span');
    l.className = 'ss-detail-label';
    l.textContent = label;
    var v = document.createElement('span');
    v.className = 'ss-detail-val';
    v.textContent = value;
    row.appendChild(l);
    row.appendChild(v);
    detailsEl.appendChild(row);
  }

  function formatLocalTzConversion(startsAtIso, profTz) {
    try {
      var browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (!browserTz || browserTz === profTz) return '';
      var dt = new Date(startsAtIso);
      var localStr = dt.toLocaleString('pt-BR', {
        timeZone: browserTz,
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
      return 'No seu fuso (' + browserTz + '): ' + localStr;
    } catch (_e) {
      return '';
    }
  }

  function renderAppointment(data) {
    currentAppt = data;
    var isCancelled = data.status === 'CANCELLED';
    var hasPresence = Boolean(data.presenceConfirmedAt) && !isCancelled;

    if (statusBadge && statusText) {
      statusBadge.classList.remove('is-cancelled', 'is-confirmed-presence');
      if (isCancelled) {
        statusBadge.classList.add('is-cancelled');
        statusText.textContent = 'Cancelado';
      } else if (hasPresence) {
        statusBadge.classList.add('is-confirmed-presence');
        statusText.textContent = 'Presença confirmada';
      } else {
        statusText.textContent = 'Confirmado';
      }
    }

    if (headingEl) {
      headingEl.textContent = isCancelled
        ? 'Atendimento cancelado'
        : hasPresence
          ? 'Presença confirmada'
          : 'Seu atendimento';
    }
    if (subtitleEl) {
      subtitleEl.textContent = 'Olá, ' + (data.patientFirstName || 'Paciente') + '.';
    }

    if (detailsEl) {
      detailsEl.textContent = '';
      var profLine = data.professionalCrp
        ? data.professionalName + ' (CRP ' + data.professionalCrp + ')'
        : data.professionalName;
      addDetailRow('Profissional', profLine);
      addDetailRow('Data', data.dateLabel);
      addDetailRow('Horário', data.timeLabel + ' às ' + data.endTimeLabel);
      addDetailRow('Modalidade', data.modality === 'IN_PERSON' ? 'Presencial' : 'Online');
      if (data.modality === 'IN_PERSON' && data.clinicAddress) {
        addDetailRow('Endereço', data.clinicAddress);
      }
    }

    if (tzNoteEl) {
      var converted = formatLocalTzConversion(data.startsAt, data.professionalTimezone);
      if (converted) {
        tzNoteEl.textContent = converted;
        tzNoteEl.classList.remove('ss-hidden');
      } else {
        tzNoteEl.textContent = '';
        tzNoteEl.classList.add('ss-hidden');
      }
    }

    if (meetRowEl && meetLinkEl) {
      if (data.meetingUrl && !isCancelled) {
        meetLinkEl.setAttribute('href', data.meetingUrl);
        meetRowEl.classList.remove('ss-hidden');
      } else {
        meetRowEl.classList.add('ss-hidden');
      }
    }

    if (noticeEl) {
      if (data.noticeBlockedMessage) {
        noticeEl.textContent = data.noticeBlockedMessage;
        noticeEl.classList.remove('ss-hidden');
      } else if (!isCancelled && data.minNoticeHours) {
        noticeEl.textContent =
          'Alterações online disponíveis até ' + data.minNoticeHours + ' horas antes do horário marcado.';
        noticeEl.classList.remove('ss-hidden');
      } else {
        noticeEl.textContent = '';
        noticeEl.classList.add('ss-hidden');
      }
    }

    if (actionsEl) {
      actionsEl.classList.toggle('ss-hidden', isCancelled);
    }
    if (confirmBtn) {
      confirmBtn.classList.toggle('ss-hidden', isCancelled || hasPresence || !data.canConfirmPresence);
    }
    if (rescheduleToggleBtn) {
      rescheduleToggleBtn.disabled = !data.canCancelOrReschedule;
    }
    if (cancelToggleBtn) {
      cancelToggleBtn.disabled = !data.canCancelOrReschedule;
    }
  }

  function apiJson(url, opts) {
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) {
          throw new Error(body.error || 'Não foi possível concluir esta ação agora.');
        }
        return body;
      });
    });
  }

  if (confirmBtn) {
    confirmBtn.addEventListener('click', function () {
      showFeedback('');
      confirmBtn.disabled = true;
      apiJson('/api/public/appointments/action/' + encodeURIComponent(token) + '/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      })
        .then(function (data) {
          renderAppointment(data);
          showFeedback('Sua presença foi confirmada. Obrigado!', 'ok');
        })
        .catch(function (err) {
          showFeedback(err.message, 'error');
        })
        .finally(function () {
          confirmBtn.disabled = false;
        });
    });
  }

  if (cancelToggleBtn && cancelPanel) {
    cancelToggleBtn.addEventListener('click', function () {
      showFeedback('');
      if (reschedulePanel) reschedulePanel.classList.add('ss-hidden');
      cancelPanel.classList.toggle('ss-hidden');
    });
  }
  if (cancelAbortBtn && cancelPanel) {
    cancelAbortBtn.addEventListener('click', function () {
      cancelPanel.classList.add('ss-hidden');
    });
  }
  if (cancelConfirmBtn) {
    cancelConfirmBtn.addEventListener('click', function () {
      showFeedback('');
      cancelConfirmBtn.disabled = true;
      apiJson('/api/public/appointments/action/' + encodeURIComponent(token) + '/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      })
        .then(function (data) {
          if (cancelPanel) cancelPanel.classList.add('ss-hidden');
          renderAppointment(data);
          showFeedback('Atendimento cancelado com sucesso.', 'ok');
        })
        .catch(function (err) {
          showFeedback(err.message, 'error');
        })
        .finally(function () {
          cancelConfirmBtn.disabled = false;
        });
    });
  }

  function loadSlotsForDate(dateIso) {
    selectedSlot = null;
    if (reschedConfirmBtn) reschedConfirmBtn.disabled = true;
    if (!slotsGrid) return;
    slotsGrid.textContent = 'Carregando horários...';
    apiJson(
      '/api/public/appointments/action/' +
        encodeURIComponent(token) +
        '/slots?date=' +
        encodeURIComponent(dateIso)
    )
      .then(function (data) {
        slotsGrid.textContent = '';
        var slots = (data && data.slots) || [];
        if (slots.length === 0) {
          slotsGrid.textContent = 'Sem horários livres nesta data.';
          return;
        }
        slots.forEach(function (slot) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ss-slot-btn';
          btn.textContent = slot.time;
          btn.addEventListener('click', function () {
            selectedSlot = { date: dateIso, time: slot.time };
            slotsGrid.querySelectorAll('.ss-slot-btn').forEach(function (n) {
              n.classList.remove('is-selected');
            });
            btn.classList.add('is-selected');
            if (reschedConfirmBtn) reschedConfirmBtn.disabled = false;
          });
          slotsGrid.appendChild(btn);
        });
      })
      .catch(function (err) {
        slotsGrid.textContent = err.message;
      });
  }

  if (rescheduleToggleBtn && reschedulePanel) {
    rescheduleToggleBtn.addEventListener('click', function () {
      showFeedback('');
      if (cancelPanel) cancelPanel.classList.add('ss-hidden');
      var opening = reschedulePanel.classList.contains('ss-hidden');
      reschedulePanel.classList.toggle('ss-hidden', !opening);
      if (opening && daySelect) {
        daySelect.textContent = '';
        slotsGrid.textContent = 'Buscando datas disponíveis...';
        apiJson('/api/public/appointments/action/' + encodeURIComponent(token) + '/slots')
          .then(function (data) {
            var days = (data && data.days) || [];
            if (days.length === 0) {
              slotsGrid.textContent = 'Nenhuma data disponível no momento.';
              return;
            }
            days.forEach(function (d) {
              var opt = document.createElement('option');
              opt.value = d.dateIso;
              opt.textContent = d.label;
              daySelect.appendChild(opt);
            });
            loadSlotsForDate(days[0].dateIso);
          })
          .catch(function (err) {
            slotsGrid.textContent = err.message;
          });
      }
    });
  }

  if (daySelect) {
    daySelect.addEventListener('change', function () {
      if (daySelect.value) loadSlotsForDate(daySelect.value);
    });
  }
  if (reschedAbortBtn && reschedulePanel) {
    reschedAbortBtn.addEventListener('click', function () {
      reschedulePanel.classList.add('ss-hidden');
    });
  }
  if (reschedConfirmBtn) {
    reschedConfirmBtn.addEventListener('click', function () {
      if (!selectedSlot) return;
      showFeedback('');
      reschedConfirmBtn.disabled = true;
      apiJson('/api/public/appointments/action/' + encodeURIComponent(token) + '/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectedSlot)
      })
        .then(function (data) {
          if (reschedulePanel) reschedulePanel.classList.add('ss-hidden');
          renderAppointment(data);
          showFeedback('Horário remarcado com sucesso.', 'ok');
        })
        .catch(function (err) {
          showFeedback(err.message, 'error');
        })
        .finally(function () {
          reschedConfirmBtn.disabled = !selectedSlot;
        });
    });
  }

  apiJson('/api/public/appointments/action/' + encodeURIComponent(token))
    .then(renderAppointment)
    .catch(function (err) {
      if (headingEl) headingEl.textContent = 'Link indisponível';
      if (subtitleEl) subtitleEl.textContent = err.message;
      if (actionsEl) actionsEl.classList.add('ss-hidden');
    });
})();
`.trim();

export const CONSULTA_CSS_ETAG = `"consulta-css-${createHash('sha256').update(CONSULTA_CSS).digest('hex').slice(0, 12)}"`;
export const CONSULTA_JS_ETAG = `"consulta-js-${createHash('sha256').update(CONSULTA_JS).digest('hex').slice(0, 12)}"`;
