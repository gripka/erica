(function () {
  'use strict';

  var BOOT = window.__ADMIN_BOOT__ || {};
  var PLAN_LABELS = {
    solo: 'Autônomo',
    shared_room: 'Sala compartilhada',
    clinic: 'Clínica'
  };
  var PLAN_COLORS = {
    solo: '#134a31',
    shared_room: '#0f766e',
    clinic: '#3b5bdb'
  };
  var PLAN_BADGE_CLASS = {
    solo: 'is-emerald',
    shared_room: 'is-teal',
    clinic: 'is-indigo'
  };
  var SUB_STATUS_LABELS = {
    active: 'Ativa',
    trialing: 'Em teste',
    past_due: 'Pendência',
    paused: 'Pausada',
    canceled: 'Cancelada'
  };
  var ACCOUNT_STATUS_LABELS = {
    active: 'Ativa',
    pending_approval: 'Aguardando aprovação',
    suspended: 'Suspensa'
  };
  var WAITLIST_STATUS_LABELS = {
    pending: 'Pendente',
    invited: 'Convidado',
    dismissed: 'Dispensado'
  };
  var SECTION_META = {
    executive: {
      title: 'Visão executiva',
      sub: 'Indicadores agregados de adoção, licenças e pendências prioritárias'
    },
    approvals: {
      title: 'Aprovações e espera',
      sub: 'Política de entrada, cadastros pendentes e fila da lista de espera'
    },
    accounts: {
      title: 'Contas e licenças',
      sub: 'Gestão de profissionais, planos, períodos de teste e contagens agregadas'
    },
    clinics: {
      title: 'Clínicas e salas',
      sub: 'Espaços compartilhados, salas físicas, equipe e recepção'
    },
    invites: {
      title: 'Códigos de convite',
      sub: 'Emissão e revogação de códigos de acesso antecipado'
    },
    audit: {
      title: 'Auditoria',
      sub: 'Registro cronológico de ações administrativas e alterações de licença'
    },
    health: {
      title: 'Saúde do sistema',
      sub: 'Observabilidade do banco de dados, memória, migrações e serviços'
    }
  };

  var state = {
    section: 'executive',
    range: '30d',
    chartMetric: 'sessions',
    waitlistFilter: 'pending',
    inviteFilter: 'active',
    auditSource: 'all',
    accountSearch: '',
    accountPlanFilter: 'all',
    accountStatusFilter: 'all',
    executive: null,
    overview: null,
    accounts: [],
    clinics: [],
    waitlist: [],
    invites: [],
    auditLogs: [],
    subAuditLogs: [],
    health: null,
    drawerAccountId: null,
    drawerData: null,
    pendingConfirm: null
  };

  var el = {
    sidebar: document.getElementById('adm-sidebar'),
    sidebarBackdrop: document.getElementById('adm-sidebar-backdrop'),
    sidebarCloseBtn: document.getElementById('adm-sidebar-close-btn'),
    mobileMenuBtn: document.getElementById('adm-mobile-menu-btn'),
    quickSearchInput: document.getElementById('adm-quick-search'),
    dbDot: document.getElementById('adm-db-dot'),
    dbStatusText: document.getElementById('adm-db-status-text'),
    dbLatencyText: document.getElementById('adm-db-latency-text'),
    navApprovalsCount: document.getElementById('adm-nav-approvals-count'),
    navAccountsCount: document.getElementById('adm-nav-accounts-count'),
    navClinicsCount: document.getElementById('adm-nav-clinics-count'),
    navInvitesCount: document.getElementById('adm-nav-invites-count'),
    breadcrumbCurrent: document.getElementById('adm-breadcrumb-current'),
    sectionSub: document.getElementById('adm-section-sub'),
    rangeToggle: document.getElementById('adm-range-toggle'),
    exportCsvBtn: document.getElementById('adm-export-csv-btn'),
    refreshBtn: document.getElementById('adm-refresh-btn'),
    kpiGrid: document.getElementById('adm-kpi-grid'),
    cohortGrid: document.getElementById('adm-cohort-grid'),
    activityMetricToggle: document.getElementById('adm-activity-metric-toggle'),
    activityChartWrap: document.getElementById('adm-activity-chart-wrap'),
    funnelList: document.getElementById('adm-funnel-list'),
    attentionList: document.getElementById('adm-attention-list'),
    attentionCountBadge: document.getElementById('adm-attention-count-badge'),
    recentAuditList: document.getElementById('adm-recent-audit-list'),
    seeAllAuditBtn: document.getElementById('adm-see-all-audit-btn'),
    manualApprovalToggle: document.getElementById('adm-manual-approval-toggle'),
    manualApprovalLabel: document.getElementById('adm-manual-approval-label'),
    pendingAccountsBody: document.getElementById('adm-pending-accounts-tbody'),
    waitlistFilterToggle: document.getElementById('adm-waitlist-filter-toggle'),
    waitlistBody: document.getElementById('adm-waitlist-tbody'),
    accountsSearch: document.getElementById('adm-accounts-search'),
    accountsPlanFilter: document.getElementById('adm-accounts-plan-filter'),
    accountsStatusFilter: document.getElementById('adm-accounts-status-filter'),
    accountsExportBtn: document.getElementById('adm-accounts-export-btn'),
    accountsBody: document.getElementById('adm-accounts-tbody'),
    clinicsKpis: document.getElementById('adm-clinics-kpis'),
    clinicsBody: document.getElementById('adm-clinics-tbody'),
    inviteForm: document.getElementById('adm-invite-form'),
    invitePlan: document.getElementById('adm-invite-plan'),
    inviteEmail: document.getElementById('adm-invite-email'),
    inviteMaxUses: document.getElementById('adm-invite-max-uses'),
    inviteExpiresDays: document.getElementById('adm-invite-expires-days'),
    inviteLabel: document.getElementById('adm-invite-label'),
    inviteCreatedBox: document.getElementById('adm-invite-created-box'),
    inviteCreatedCode: document.getElementById('adm-invite-created-code'),
    inviteCopyCodeBtn: document.getElementById('adm-invite-copy-code-btn'),
    inviteCopyLinkBtn: document.getElementById('adm-invite-copy-link-btn'),
    inviteFilterToggle: document.getElementById('adm-invite-filter-toggle'),
    inviteRateBadge: document.getElementById('adm-invite-rate-badge'),
    invitesBody: document.getElementById('adm-invites-tbody'),
    auditSearch: document.getElementById('adm-audit-search'),
    auditSourceFilter: document.getElementById('adm-audit-source-filter'),
    auditExportBtn: document.getElementById('adm-audit-export-btn'),
    auditBody: document.getElementById('adm-audit-tbody'),
    healthGrid: document.getElementById('adm-health-grid'),
    drawerBackdrop: document.getElementById('adm-account-drawer-backdrop'),
    drawerCloseBtn: document.getElementById('adm-drawer-close-btn'),
    drawerTitle: document.getElementById('adm-drawer-title'),
    drawerSub: document.getElementById('adm-drawer-sub'),
    drawerBody: document.getElementById('adm-drawer-body'),
    confirmBackdrop: document.getElementById('adm-confirm-backdrop'),
    confirmTitle: document.getElementById('adm-confirm-title'),
    confirmMessage: document.getElementById('adm-confirm-message'),
    confirmCancelBtn: document.getElementById('adm-confirm-cancel-btn'),
    confirmOkBtn: document.getElementById('adm-confirm-ok-btn'),
    chartTooltip: document.getElementById('adm-chart-tooltip'),
    toastStack: document.getElementById('adm-toast-stack')
  };

  function isReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function showToast(message, type) {
    if (!el.toastStack) return;
    var node = document.createElement('div');
    node.className = 'vm-toast ' + (type === 'error' ? 'is-error' : 'is-ok');
    node.setAttribute('role', 'status');
    node.textContent = message;
    el.toastStack.appendChild(node);
    if (window.gsap && !isReducedMotion()) {
      window.gsap.fromTo(node, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' });
    }
    setTimeout(function () {
      if (window.gsap && !isReducedMotion()) {
        window.gsap.to(node, {
          opacity: 0,
          y: 6,
          duration: 0.16,
          onComplete: function () { if (node.parentNode) node.parentNode.removeChild(node); }
        });
      } else if (node.parentNode) {
        node.parentNode.removeChild(node);
      }
    }, 3400);
  }

  function openConfirm(title, message, okLabel, onConfirm) {
    if (!el.confirmBackdrop) return;
    state.pendingConfirm = onConfirm;
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    el.confirmOkBtn.textContent = okLabel || 'Confirmar';
    el.confirmBackdrop.classList.remove('hidden');
    el.confirmBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeConfirm() {
    if (!el.confirmBackdrop) return;
    state.pendingConfirm = null;
    el.confirmBackdrop.classList.add('hidden');
    el.confirmBackdrop.setAttribute('aria-hidden', 'true');
  }

  async function apiJson(url, opts) {
    var fetchOpts = Object.assign({ credentials: 'same-origin' }, opts || {});
    if (fetchOpts.body && typeof fetchOpts.body === 'object' && !(fetchOpts.body instanceof FormData)) {
      fetchOpts.headers = Object.assign({ 'Content-Type': 'application/json' }, fetchOpts.headers || {});
      fetchOpts.body = JSON.stringify(fetchOpts.body);
    }
    var res = await fetch(url, fetchOpts);
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      throw new Error((data && data.error) || 'Não foi possível concluir a operação.');
    }
    return data;
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(iso));
    } catch (_e) {
      return String(iso).slice(0, 10);
    }
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch (_e) {
      return String(iso).slice(0, 16);
    }
  }

  function formatUptime(sec) {
    var s = Math.max(0, Number(sec) || 0);
    var d = Math.floor(s / 86400);
    var h = Math.floor((s % 86400) / 3600);
    var m = Math.floor((s % 3600) / 60);
    if (d > 0) return d + 'd ' + h + 'h ' + m + 'm';
    if (h > 0) return h + 'h ' + m + 'm';
    return m + 'm ' + (s % 60) + 's';
  }

  function createEl(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function createSvgEl(tag, attrs) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        n.setAttribute(k, String(attrs[k]));
      });
    }
    return n;
  }

  /* ---------- Universal GSAP Sliding Pill for .vm-segmented ---------- */
  function syncPill(container, immediate) {
    if (!container) return;
    var pill = container.querySelector(':scope > .vm-seg-pill');
    if (!pill) {
      pill = createEl('div', 'vm-seg-pill');
      pill.setAttribute('aria-hidden', 'true');
      container.insertBefore(pill, container.firstChild);
    }
    var activeBtn = container.querySelector(':scope > button.active');
    if (!activeBtn || activeBtn.offsetWidth === 0) return;
    container.classList.add('has-sliding-pill');
    var x = activeBtn.offsetLeft;
    var y = activeBtn.offsetTop;
    var w = activeBtn.offsetWidth;
    var h = activeBtn.offsetHeight;
    if (immediate || isReducedMotion() || !window.gsap) {
      if (window.gsap) {
        window.gsap.killTweensOf(pill);
        window.gsap.set(pill, { x: x, y: y, width: w, height: h, opacity: 1 });
      } else {
        pill.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
        pill.style.width = w + 'px';
        pill.style.height = h + 'px';
        pill.style.opacity = '1';
      }
    } else {
      window.gsap.killTweensOf(pill);
      window.gsap.to(pill, {
        x: x,
        y: y,
        width: w,
        height: h,
        opacity: 1,
        duration: 0.2,
        ease: 'power3.out',
        overwrite: 'auto'
      });
    }
  }

  function syncAllPills(immediate) {
    document.querySelectorAll('.vm-segmented').forEach(function (c) {
      syncPill(c, immediate);
    });
  }

  /* ---------- SVG Visualizations (Zero CDN, Accessible, Native Tooltip) ---------- */
  function buildSparklineSvg(values, color) {
    var pts = Array.isArray(values) && values.length > 0 ? values : [0, 0];
    if (pts.length === 1) pts = [pts[0], pts[0]];
    var w = 96;
    var h = 32;
    var padY = 4;
    var maxV = Math.max.apply(null, pts.concat([1]));
    var minV = Math.min.apply(null, pts.concat([0]));
    var span = Math.max(1, maxV - minV);
    var coords = pts.map(function (v, idx) {
      var x = (idx / (pts.length - 1)) * w;
      var y = h - padY - ((v - minV) / span) * (h - padY * 2);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    });

    var svg = createSvgEl('svg', {
      class: 'adm-sparkline-svg',
      viewBox: '0 0 ' + w + ' ' + h,
      'aria-hidden': 'true'
    });
    var lineD = coords.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p[0] + ' ' + p[1]; }).join(' ');
    var areaD = lineD + ' L' + w + ' ' + h + ' L0 ' + h + ' Z';
    svg.appendChild(createSvgEl('path', { d: areaD, fill: color, 'fill-opacity': '0.11' }));
    svg.appendChild(createSvgEl('path', {
      d: lineD,
      fill: 'none',
      stroke: color,
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }));
    var last = coords[coords.length - 1];
    svg.appendChild(createSvgEl('circle', { cx: last[0], cy: last[1], r: '2.5', fill: color }));
    return svg;
  }

  function showChartTooltip(ev, title, valueLabel) {
    if (!el.chartTooltip) return;
    el.chartTooltip.textContent = title + ' — ' + valueLabel;
    el.chartTooltip.classList.remove('hidden');
    var pad = 12;
    var rect = el.chartTooltip.getBoundingClientRect();
    var left = Math.min(window.innerWidth - rect.width - pad, Math.max(pad, ev.clientX + 12));
    var top = Math.max(pad, ev.clientY - rect.height - 12);
    el.chartTooltip.style.left = left + 'px';
    el.chartTooltip.style.top = top + 'px';
  }

  function hideChartTooltip() {
    if (el.chartTooltip) el.chartTooltip.classList.add('hidden');
  }

  function renderActivityChart() {
    if (!el.activityChartWrap || !state.executive) return;
    el.activityChartWrap.textContent = '';
    var series = state.executive.activitySeries || [];
    if (!series.length) {
      el.activityChartWrap.appendChild(createEl('div', 'adm-empty', 'Sem atividade registrada neste período.'));
      return;
    }

    var metric = state.chartMetric;
    var metricColor = metric === 'sessions' ? '#0f766e' : metric === 'signups' ? '#134a31' : '#b45309';
    var metricUnit = metric === 'sessions' ? 'sessões' : metric === 'signups' ? 'cadastros' : 'pedidos';
    var values = series.map(function (b) {
      if (metric === 'signups') return b.signups || 0;
      if (metric === 'waitlist') return b.waitlistRequests || 0;
      return b.sessions || 0;
    });

    var maxVal = Math.max.apply(null, values.concat([4]));
    var step = maxVal <= 4 ? 1 : Math.ceil(maxVal / 4);
    var yMax = step * 4;

    var W = 680;
    var H = 244;
    var padL = 36;
    var padR = 12;
    var padT = 14;
    var padB = 30;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var svg = createSvgEl('svg', {
      class: 'adm-bar-chart-svg',
      viewBox: '0 0 ' + W + ' ' + H,
      role: 'img',
      'aria-label': 'Gráfico de atividade da plataforma (' + metricUnit + ')'
    });

    for (var g = 0; g <= 4; g += 1) {
      var val = step * g;
      var y = padT + plotH - (val / yMax) * plotH;
      svg.appendChild(createSvgEl('line', {
        class: 'adm-chart-gridline',
        x1: padL,
        y1: y,
        x2: W - padR,
        y2: y
      }));
      var yTxt = createSvgEl('text', {
        class: 'adm-chart-axis-text',
        x: padL - 8,
        y: y + 4,
        'text-anchor': 'end'
      });
      yTxt.textContent = String(val);
      svg.appendChild(yTxt);
    }

    var count = series.length;
    var slotW = plotW / count;
    var barW = Math.max(6, Math.min(28, slotW * 0.62));
    var labelEvery = count > 14 ? Math.ceil(count / 7) : count > 8 ? 2 : 1;

    series.forEach(function (bucket, idx) {
      var v = values[idx];
      var barH = v > 0 ? Math.max(4, (v / yMax) * plotH) : 2;
      var x = padL + idx * slotW + (slotW - barW) / 2;
      var y = padT + plotH - barH;

      var group = createSvgEl('g', {
        class: 'adm-chart-bar-hit',
        tabindex: '0',
        role: 'graphics-symbol',
        'aria-label': bucket.label + ': ' + v + ' ' + metricUnit
      });

      group.appendChild(createSvgEl('rect', {
        x: padL + idx * slotW,
        y: padT,
        width: slotW,
        height: plotH,
        fill: 'transparent'
      }));
      group.appendChild(createSvgEl('rect', {
        class: 'adm-chart-bar-rect',
        x: x,
        y: y,
        width: barW,
        height: barH,
        rx: '4',
        fill: v > 0 ? metricColor : '#e4e2da'
      }));

      group.addEventListener('mousemove', function (ev) {
        showChartTooltip(ev, bucket.label, v + ' ' + metricUnit);
      });
      group.addEventListener('mouseleave', hideChartTooltip);
      group.addEventListener('focus', function () {
        var box = group.getBoundingClientRect();
        showChartTooltip({ clientX: box.left + box.width / 2, clientY: box.top }, bucket.label, v + ' ' + metricUnit);
      });
      group.addEventListener('blur', hideChartTooltip);
      svg.appendChild(group);

      if (idx % labelEvery === 0 || idx === count - 1) {
        var xTxt = createSvgEl('text', {
          class: 'adm-chart-axis-text',
          x: padL + idx * slotW + slotW / 2,
          y: H - 8,
          'text-anchor': 'middle'
        });
        xTxt.textContent = bucket.label;
        svg.appendChild(xTxt);
      }
    });

    el.activityChartWrap.appendChild(svg);
  }

  /* ---------- Render Executive Overview ---------- */
  function renderExecutiveView() {
    var data = state.executive;
    if (!data) return;

    // 1. KPI Cards
    if (el.kpiGrid) {
      el.kpiGrid.textContent = '';
      var k = data.kpis;
      var cards = [
        {
          label: 'Contas ativas',
          value: String(k.activeAccounts.current),
          delta: k.activeAccounts.deltaPct,
          spark: k.activeAccounts.sparkline,
          color: '#134a31',
          foot: k.activeAccounts.breakdown.trial + ' em teste · ' + k.activeAccounts.breakdown.expiringSoon + ' vencendo em 7d'
        },
        {
          label: 'Novos cadastros (' + data.range + ')',
          value: String(k.newSignups.current),
          delta: k.newSignups.deltaPct,
          spark: k.newSignups.sparkline,
          color: '#134a31',
          foot: 'Taxa de aprovação: ' + k.newSignups.approvalRatePct + '% · ' + k.activeAccounts.breakdown.pending + ' pendentes'
        },
        {
          label: 'Sessões na plataforma',
          value: String(k.platformSessions.current),
          delta: k.platformSessions.deltaPct,
          spark: k.platformSessions.sparkline,
          color: '#0f766e',
          foot: k.platformSessions.onlineCount + ' online · ' + k.platformSessions.inPersonCount + ' presenciais'
        },
        {
          label: 'Adoção de recursos',
          value: k.featureAdoption.current + '%',
          delta: null,
          spark: k.featureAdoption.sparkline,
          color: '#3b5bdb',
          foot: 'Google ' + k.featureAdoption.googleConnectedPct + '% · Link ' + k.featureAdoption.publicBookingPct + '% · Feriados ' + k.featureAdoption.localHolidaysPct + '%'
        }
      ];

      cards.forEach(function (c) {
        var card = createEl('div', 'adm-kpi-card');
        var top = createEl('div', 'adm-kpi-top');
        top.appendChild(createEl('span', 'adm-kpi-label', c.label));
        if (c.delta !== null && c.delta !== undefined) {
          var dCls = c.delta > 0 ? 'is-emerald' : c.delta < 0 ? 'is-coral' : '';
          var dTxt = c.delta === 0 ? 'Estável' : (c.delta > 0 ? '+' : '') + c.delta + '% vs. anterior';
          top.appendChild(createEl('span', 'adm-badge ' + dCls, dTxt));
        } else {
          top.appendChild(createEl('span', 'adm-badge is-indigo', 'Ativas ' + k.featureAdoption.activeWithSessionsPct + '%'));
        }
        card.appendChild(top);

        var main = createEl('div', 'adm-kpi-main');
        main.appendChild(createEl('div', 'adm-kpi-value', c.value));
        main.appendChild(buildSparklineSvg(c.spark, c.color));
        card.appendChild(main);
        card.appendChild(createEl('div', 'adm-kpi-foot', c.foot));
        el.kpiGrid.appendChild(card);
      });
    }

    // 2. Plan Cohort Cards (24 segmented blocks + 3x2 matrix)
    if (el.cohortGrid) {
      el.cohortGrid.textContent = '';
      (data.planCohorts || []).forEach(function (cohort) {
        var color = PLAN_COLORS[cohort.planTier] || '#134a31';
        var card = createEl('div', 'adm-cohort-card');
        var head = createEl('div', 'adm-cohort-head');
        var titleWrap = createEl('div', 'adm-cohort-title-wrap');
        var dot = createEl('span', 'adm-plan-dot');
        dot.style.background = color;
        titleWrap.appendChild(dot);
        titleWrap.appendChild(createEl('h3', 'adm-cohort-title', cohort.label));
        head.appendChild(titleWrap);
        head.appendChild(createEl('span', 'adm-cohort-share', cohort.sharePct + '%'));
        card.appendChild(head);

        var filledBlocks = Math.round((Math.min(100, Math.max(0, cohort.sharePct)) / 100) * 24);
        if (cohort.accountsCount > 0 && filledBlocks === 0) filledBlocks = 1;
        var blocksRow = createEl('div', 'adm-seg-blocks');
        blocksRow.setAttribute('role', 'img');
        blocksRow.setAttribute('aria-label', cohort.label + ': ' + cohort.sharePct + '% das contas');
        for (var i = 0; i < 24; i += 1) {
          var b = createEl('span', 'adm-seg-block');
          if (i < filledBlocks) b.style.background = color;
          blocksRow.appendChild(b);
        }
        card.appendChild(blocksRow);

        var matrix = createEl('div', 'adm-cohort-matrix');
        var mItems = [
          ['Contas', String(cohort.accountsCount)],
          ['Em teste', String(cohort.trialCount)],
          ['Salas', String(cohort.roomsCount)],
          ['Membros', String(cohort.membersCount)],
          ['Sessões', String(cohort.sessionsInPeriod)],
          ['Google %', cohort.googleConnectedPct + '%']
        ];
        mItems.forEach(function (pair) {
          var m = createEl('div', 'adm-cohort-metric');
          m.appendChild(createEl('span', 'adm-cohort-metric-label', pair[0]));
          m.appendChild(createEl('span', 'adm-cohort-metric-val', pair[1]));
          matrix.appendChild(m);
        });
        card.appendChild(matrix);
        el.cohortGrid.appendChild(card);
      });
    }

    // 3. Activity SVG chart & Activation Funnel
    renderActivityChart();

    if (el.funnelList) {
      el.funnelList.textContent = '';
      var stages = data.activationFunnel || [];
      stages.forEach(function (st, idx) {
        var row = createEl('div', 'adm-funnel-row');
        var top = createEl('div', 'adm-funnel-top');
        top.appendChild(createEl('span', 'adm-funnel-label', (idx + 1) + '. ' + st.label));
        var nums = createEl('span', 'adm-funnel-nums');
        if (st.stepConversionPct !== null && st.stepConversionPct !== undefined) {
          nums.appendChild(createEl('span', 'adm-funnel-step', st.stepConversionPct + '% etapa'));
        }
        nums.appendChild(createEl('span', 'adm-funnel-count', String(st.count)));
        top.appendChild(nums);
        row.appendChild(top);

        var track = createEl('div', 'adm-funnel-track');
        var fill = createEl('div', 'adm-funnel-fill');
        fill.style.width = Math.max(st.count > 0 ? 4 : 0, Math.min(100, st.pctOfTotal)) + '%';
        fill.style.opacity = String(Math.max(0.45, 1 - idx * 0.12));
        track.appendChild(fill);
        row.appendChild(track);
        el.funnelList.appendChild(row);
      });
    }

    // 4. Attention Queue (1-click operational resolution)
    var q = data.attentionQueue || {};
    var urgentTotal = q.totalUrgent || 0;
    if (el.attentionCountBadge) {
      el.attentionCountBadge.textContent = String(urgentTotal);
      el.attentionCountBadge.className = 'adm-badge ' + (urgentTotal > 0 ? 'is-amber' : 'is-emerald');
    }
    if (el.navApprovalsCount) {
      var pendNav = (q.pendingAccountsCount || 0) + (q.pendingWaitlistCount || 0);
      el.navApprovalsCount.textContent = String(pendNav);
      el.navApprovalsCount.classList.toggle('is-alert', pendNav > 0);
      el.navApprovalsCount.classList.toggle('hidden', pendNav === 0);
    }

    if (el.attentionList) {
      el.attentionList.textContent = '';
      var hasAny = false;

      (q.pendingAccounts || []).forEach(function (acc) {
        hasAny = true;
        var item = createEl('div', 'adm-queue-item');
        var info = createEl('div', 'adm-queue-info');
        info.appendChild(createEl('div', 'adm-queue-title', acc.name + ' (Cadastro pendente)'));
        info.appendChild(createEl('div', 'adm-queue-meta', (acc.email || 'Sem e-mail') + ' · ' + formatDateShort(acc.createdAt)));
        item.appendChild(info);
        var acts = createEl('div', 'adm-queue-actions');
        var approveBtn = createEl('button', 'btn btn-primary btn-sm', 'Aprovar');
        approveBtn.type = 'button';
        approveBtn.addEventListener('click', function () {
          quickApproveAccount(acc.id, approveBtn);
        });
        acts.appendChild(approveBtn);
        item.appendChild(acts);
        el.attentionList.appendChild(item);
      });

      (q.expiringTrials || []).forEach(function (tr) {
        hasAny = true;
        var item = createEl('div', 'adm-queue-item');
        var info = createEl('div', 'adm-queue-info');
        info.appendChild(createEl('div', 'adm-queue-title', tr.name + ' · ' + (PLAN_LABELS[tr.planTier] || tr.planTier)));
        var dayTxt = tr.isExpired ? 'Teste expirado' : 'Vence em ' + tr.daysRemaining + 'd';
        info.appendChild(createEl('div', 'adm-queue-meta', (tr.email || '') + ' · ' + dayTxt));
        item.appendChild(info);
        var acts = createEl('div', 'adm-queue-actions');
        var extBtn = createEl('button', 'btn btn-sm', 'Estender +7d');
        extBtn.type = 'button';
        extBtn.addEventListener('click', function () {
          quickExtendTrial(tr.id, 7, extBtn);
        });
        acts.appendChild(extBtn);
        item.appendChild(acts);
        el.attentionList.appendChild(item);
      });

      (q.pendingWaitlist || []).forEach(function (w) {
        hasAny = true;
        var item = createEl('div', 'adm-queue-item');
        var info = createEl('div', 'adm-queue-info');
        info.appendChild(createEl('div', 'adm-queue-title', w.name + ' (Lista de espera)'));
        info.appendChild(createEl('div', 'adm-queue-meta', w.email + ' · ' + (PLAN_LABELS[w.desiredPlan] || w.desiredPlan)));
        item.appendChild(info);
        var acts = createEl('div', 'adm-queue-actions');
        var invBtn = createEl('button', 'btn btn-sm', 'Gerar convite');
        invBtn.type = 'button';
        invBtn.addEventListener('click', function () {
          prefillInviteFromWaitlist(w);
        });
        acts.appendChild(invBtn);
        item.appendChild(acts);
        el.attentionList.appendChild(item);
      });

      if (!hasAny) {
        el.attentionList.appendChild(createEl('div', 'adm-empty', 'Nenhuma pendência urgente no momento.'));
      }
    }

    // 5. Recent Audit
    if (el.recentAuditList) {
      el.recentAuditList.textContent = '';
      var recent = data.recentAudit || [];
      if (!recent.length) {
        el.recentAuditList.appendChild(createEl('div', 'adm-empty', 'Sem eventos de auditoria registrados.'));
      } else {
        recent.forEach(function (log) {
          var item = createEl('div', 'adm-queue-item');
          var info = createEl('div', 'adm-queue-info');
          info.appendChild(createEl('div', 'adm-queue-title', formatAuditAction(log.action)));
          var who = log.targetName || log.targetEmail || log.actorName || 'Sistema';
          info.appendChild(createEl('div', 'adm-queue-meta', who + ' · ' + formatDateTime(log.createdAt)));
          item.appendChild(info);
          el.recentAuditList.appendChild(item);
        });
      }
    }
  }

  function formatAuditAction(action) {
    var map = {
      account_approved: 'Conta aprovada',
      account_suspended: 'Conta suspensa',
      account_reactivated: 'Conta reativada',
      manual_approval_toggled: 'Aprovação manual alterada',
      subscription_updated: 'Licença atualizada',
      trial_extended: 'Período de testes estendido',
      access_code_created: 'Código de convite gerado',
      access_code_revoked: 'Código de convite revogado',
      waitlist_status_updated: 'Status da lista de espera alterado',
      approval_email_resent: 'E-mail de aprovação reenviado'
    };
    return map[action] || String(action || 'Evento').replace(/_/g, ' ');
  }

  /* ---------- Render Other Sections ---------- */
  function renderApprovalsSection() {
    if (el.manualApprovalToggle && state.overview && state.overview.settings) {
      var req = Boolean(state.overview.settings.requireManualApproval);
      el.manualApprovalToggle.checked = req;
      if (el.manualApprovalLabel) {
        el.manualApprovalLabel.textContent = req ? 'Ativada (novas contas aguardam liberação)' : 'Desativada (liberação automática)';
      }
    }

    if (el.pendingAccountsBody) {
      el.pendingAccountsBody.textContent = '';
      var pend = (state.accounts || []).filter(function (a) { return a.accountStatus === 'pending_approval'; });
      if (!pend.length) {
        var tr = createEl('tr');
        var td = createEl('td', 'adm-empty', 'Nenhum cadastro aguardando aprovação.');
        td.colSpan = 4;
        tr.appendChild(td);
        el.pendingAccountsBody.appendChild(tr);
      } else {
        pend.forEach(function (acc) {
          var tr = createEl('tr');
          var td1 = createEl('td');
          var cell = createEl('div', 'adm-cell-main');
          cell.appendChild(createEl('span', 'adm-cell-title', acc.displayName || acc.name));
          cell.appendChild(createEl('span', 'adm-cell-sub', acc.email || '—'));
          td1.appendChild(cell);
          tr.appendChild(td1);
          tr.appendChild(createEl('td', '', acc.crp || 'Não informado'));
          tr.appendChild(createEl('td', '', formatDateShort(acc.createdAt)));
          var tdAct = createEl('td');
          var acts = createEl('div', 'adm-queue-actions');
          var bApp = createEl('button', 'btn btn-primary btn-sm', 'Aprovar');
          bApp.type = 'button';
          bApp.addEventListener('click', function () { quickApproveAccount(acc.id, bApp); });
          var bSus = createEl('button', 'btn btn-danger btn-sm', 'Suspender');
          bSus.type = 'button';
          bSus.addEventListener('click', function () { confirmSuspendAccount(acc); });
          acts.appendChild(bApp);
          acts.appendChild(bSus);
          tdAct.appendChild(acts);
          tr.appendChild(tdAct);
          el.pendingAccountsBody.appendChild(tr);
        });
      }
    }

    if (el.waitlistBody) {
      el.waitlistBody.textContent = '';
      var rows = state.waitlist || [];
      if (!rows.length) {
        var trE = createEl('tr');
        var tdE = createEl('td', 'adm-empty', 'Nenhum pedido encontrado neste filtro.');
        tdE.colSpan = 5;
        trE.appendChild(tdE);
        el.waitlistBody.appendChild(trE);
      } else {
        rows.forEach(function (w) {
          var tr = createEl('tr');
          var td1 = createEl('td');
          var cm = createEl('div', 'adm-cell-main');
          cm.appendChild(createEl('span', 'adm-cell-title', w.name));
          cm.appendChild(createEl('span', 'adm-cell-sub', w.email));
          td1.appendChild(cm);
          tr.appendChild(td1);

          var planTd = createEl('td');
          planTd.appendChild(createEl('span', 'adm-badge ' + (PLAN_BADGE_CLASS[w.desiredPlan] || ''), PLAN_LABELS[w.desiredPlan] || w.desiredPlan));
          tr.appendChild(planTd);

          var stTd = createEl('td');
          var stCls = w.status === 'pending' ? 'is-amber' : w.status === 'invited' ? 'is-emerald' : '';
          stTd.appendChild(createEl('span', 'adm-badge ' + stCls, WAITLIST_STATUS_LABELS[w.status] || w.status));
          tr.appendChild(stTd);

          tr.appendChild(createEl('td', '', formatDateShort(w.createdAt)));

          var actTd = createEl('td');
          var acts = createEl('div', 'adm-queue-actions');
          if (w.status === 'pending') {
            var bInv = createEl('button', 'btn btn-primary btn-sm', 'Gerar convite');
            bInv.type = 'button';
            bInv.addEventListener('click', function () { prefillInviteFromWaitlist(w); });
            var bDis = createEl('button', 'btn btn-sm', 'Dispensar');
            bDis.type = 'button';
            bDis.addEventListener('click', function () { updateWaitlistStatus(w.id, 'dismissed'); });
            acts.appendChild(bInv);
            acts.appendChild(bDis);
          } else {
            var bRe = createEl('button', 'btn btn-sm', 'Reabrir');
            bRe.type = 'button';
            bRe.addEventListener('click', function () { updateWaitlistStatus(w.id, 'pending'); });
            acts.appendChild(bRe);
          }
          actTd.appendChild(acts);
          tr.appendChild(actTd);
          el.waitlistBody.appendChild(tr);
        });
      }
    }
  }

  function renderAccountsTable() {
    if (!el.accountsBody) return;
    el.accountsBody.textContent = '';
    var q = (state.accountSearch || '').trim().toLowerCase();
    var planF = state.accountPlanFilter;
    var statusF = state.accountStatusFilter;

    var filtered = (state.accounts || []).filter(function (acc) {
      var tier = (acc.subscription && acc.subscription.planTier) || 'solo';
      var subSt = (acc.subscription && acc.subscription.status) || 'active';
      if (planF !== 'all' && tier !== planF) return false;
      if (statusF === 'trialing' && subSt !== 'trialing') return false;
      if (statusF !== 'all' && statusF !== 'trialing' && acc.accountStatus !== statusF) return false;
      if (q) {
        var hay = [acc.name, acc.displayName || '', acc.email || '', acc.crp || ''].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (el.navAccountsCount) {
      el.navAccountsCount.textContent = String((state.accounts || []).length);
    }

    if (!filtered.length) {
      var trE = createEl('tr');
      var tdE = createEl('td', 'adm-empty', 'Nenhuma conta corresponde aos filtros selecionados.');
      tdE.colSpan = 6;
      trE.appendChild(tdE);
      el.accountsBody.appendChild(trE);
      return;
    }

    filtered.forEach(function (acc) {
      var tier = (acc.subscription && acc.subscription.planTier) || 'solo';
      var subSt = (acc.subscription && acc.subscription.status) || 'active';
      var tr = createEl('tr', 'is-clickable');
      tr.addEventListener('click', function () { openAccountDrawer(acc.id); });

      var td1 = createEl('td');
      var cm = createEl('div', 'adm-cell-main');
      cm.appendChild(createEl('span', 'adm-cell-title', (acc.displayName || acc.name) + (acc.role === 'admin' ? ' (Admin)' : '')));
      cm.appendChild(createEl('span', 'adm-cell-sub', (acc.email || '—') + (acc.crp ? ' · CRP ' + acc.crp : '')));
      td1.appendChild(cm);
      tr.appendChild(td1);

      var tdPlan = createEl('td');
      tdPlan.appendChild(createEl('span', 'adm-badge ' + (PLAN_BADGE_CLASS[tier] || ''), PLAN_LABELS[tier] || tier));
      tr.appendChild(tdPlan);

      var tdSt = createEl('td');
      var stCls = acc.accountStatus === 'suspended' ? 'is-coral' : acc.accountStatus === 'pending_approval' ? 'is-amber' : subSt === 'trialing' ? 'is-amber' : 'is-emerald';
      var stTxt = acc.accountStatus !== 'active' ? (ACCOUNT_STATUS_LABELS[acc.accountStatus] || acc.accountStatus) : (SUB_STATUS_LABELS[subSt] || subSt);
      if (subSt === 'trialing' && acc.subscription && acc.subscription.trialDaysRemaining !== null && acc.subscription.trialDaysRemaining !== undefined) {
        stTxt += ' (' + acc.subscription.trialDaysRemaining + 'd)';
      }
      tdSt.appendChild(createEl('span', 'adm-badge ' + stCls, stTxt));
      tr.appendChild(tdSt);

      tr.appendChild(createEl('td', '', acc.googleCalendarConnected ? 'Conectado' : 'Desconectado'));
      tr.appendChild(createEl('td', '', acc.appointmentsCount + ' sessões · ' + acc.patientsCount + ' pac.'));
      tr.appendChild(createEl('td', '', acc.lastAccessAt ? formatDateTime(acc.lastAccessAt) : formatDateShort(acc.createdAt)));
      el.accountsBody.appendChild(tr);
    });
  }

  function renderClinicsSection() {
    var list = state.clinics || [];
    if (el.navClinicsCount) el.navClinicsCount.textContent = String(list.length);
    if (el.clinicsKpis) {
      el.clinicsKpis.textContent = '';
      var totalRooms = 0;
      var totalMembers = 0;
      var totalRec = 0;
      list.forEach(function (c) {
        totalRooms += c.activeRoomsCount || 0;
        totalMembers += c.activeClinicalMembersCount || 0;
        totalRec += c.activeReceptionistsCount || 0;
      });
      [
        ['Espaços ativos', String(list.length), 'Salas compartilhadas e clínicas'],
        ['Salas físicas', String(totalRooms), 'Com bloqueio simultâneo no banco'],
        ['Equipe e recepção', String(totalMembers + totalRec), totalMembers + ' psicólogos · ' + totalRec + ' recepção']
      ].forEach(function (item) {
        var card = createEl('div', 'adm-kpi-card');
        card.appendChild(createEl('span', 'adm-kpi-label', item[0]));
        card.appendChild(createEl('div', 'adm-kpi-value', item[1]));
        card.appendChild(createEl('div', 'adm-kpi-foot', item[2]));
        el.clinicsKpis.appendChild(card);
      });
    }

    if (!el.clinicsBody) return;
    el.clinicsBody.textContent = '';
    if (!list.length) {
      var trE = createEl('tr');
      var tdE = createEl('td', 'adm-empty', 'Nenhuma clínica ou sala compartilhada cadastrada ainda.');
      tdE.colSpan = 6;
      trE.appendChild(tdE);
      el.clinicsBody.appendChild(trE);
      return;
    }

    list.forEach(function (c) {
      var tier = (c.subscription && c.subscription.planTier) || 'shared_room';
      var tr = createEl('tr');
      var td1 = createEl('td');
      var cm = createEl('div', 'adm-cell-main');
      cm.appendChild(createEl('span', 'adm-cell-title', c.name));
      cm.appendChild(createEl('span', 'adm-cell-sub', '/agendar/clinica/' + c.slug));
      td1.appendChild(cm);
      tr.appendChild(td1);

      var tdPlan = createEl('td');
      tdPlan.appendChild(createEl('span', 'adm-badge ' + (PLAN_BADGE_CLASS[tier] || ''), PLAN_LABELS[tier] || tier));
      tr.appendChild(tdPlan);

      tr.appendChild(createEl('td', '', c.ownerName + (c.ownerEmail ? ' (' + c.ownerEmail + ')' : '')));
      tr.appendChild(createEl('td', '', c.activeRoomsCount + (c.maxRooms ? ' / ' + c.maxRooms : '')));
      tr.appendChild(createEl('td', '', c.activeClinicalMembersCount + ' psi · ' + c.activeReceptionistsCount + ' rec.'));

      var tdSt = createEl('td');
      tdSt.appendChild(createEl('span', 'adm-badge ' + (c.isActive ? 'is-emerald' : 'is-coral'), c.isActive ? 'Ativo' : 'Inativo'));
      tr.appendChild(tdSt);
      el.clinicsBody.appendChild(tr);
    });
  }

  function renderInvitesSection() {
    var list = state.invites || [];
    var nowMs = Date.now();
    var totalUses = 0;
    var totalMax = 0;
    var activeCount = 0;

    list.forEach(function (c) {
      totalUses += c.usedCount || 0;
      totalMax += c.maxUses || 1;
      var expired = Boolean(c.expiresAt && Date.parse(c.expiresAt) <= nowMs);
      var exhausted = (c.usedCount || 0) >= (c.maxUses || 1);
      if (!c.revokedAt && !expired && !exhausted) activeCount += 1;
    });

    if (el.navInvitesCount) el.navInvitesCount.textContent = String(activeCount);
    if (el.inviteRateBadge) {
      var rate = totalMax > 0 ? Math.round((totalUses / totalMax) * 100) : 0;
      el.inviteRateBadge.textContent = 'Taxa de resgate: ' + rate + '% (' + totalUses + '/' + totalMax + ')';
    }

    if (!el.invitesBody) return;
    el.invitesBody.textContent = '';

    var filtered = list.filter(function (c) {
      var expired = Boolean(c.expiresAt && Date.parse(c.expiresAt) <= nowMs);
      var exhausted = (c.usedCount || 0) >= (c.maxUses || 1);
      var isRevoked = Boolean(c.revokedAt);
      if (state.inviteFilter === 'active') return !isRevoked && !expired && !exhausted;
      if (state.inviteFilter === 'redeemed') return (c.usedCount || 0) > 0;
      if (state.inviteFilter === 'expired') return isRevoked || expired || exhausted;
      return true;
    });

    if (!filtered.length) {
      var trE = createEl('tr');
      var tdE = createEl('td', 'adm-empty', 'Nenhum código de convite neste filtro.');
      tdE.colSpan = 6;
      trE.appendChild(tdE);
      el.invitesBody.appendChild(trE);
      return;
    }

    filtered.forEach(function (c) {
      var expired = Boolean(c.expiresAt && Date.parse(c.expiresAt) <= nowMs);
      var exhausted = (c.usedCount || 0) >= (c.maxUses || 1);
      var isRevoked = Boolean(c.revokedAt);
      var tr = createEl('tr');

      var td1 = createEl('td');
      var cm = createEl('div', 'adm-cell-main');
      cm.appendChild(createEl('span', 'adm-code-mono', c.codeHint || 'VPSI-••••'));
      cm.appendChild(createEl('span', 'adm-cell-sub', c.label || c.boundEmail || 'Sem restrição de e-mail'));
      td1.appendChild(cm);
      tr.appendChild(td1);

      var tdPlan = createEl('td');
      tdPlan.appendChild(createEl('span', 'adm-badge ' + (PLAN_BADGE_CLASS[c.planTier] || ''), PLAN_LABELS[c.planTier] || c.planTier));
      tr.appendChild(tdPlan);

      tr.appendChild(createEl('td', '', (c.usedCount || 0) + ' / ' + (c.maxUses || 1)));
      tr.appendChild(createEl('td', '', c.expiresAt ? formatDateShort(c.expiresAt) : 'Sem prazo'));

      var tdSt = createEl('td');
      var stTxt = isRevoked ? 'Revogado' : exhausted ? 'Esgotado' : expired ? 'Expirado' : 'Ativo';
      var stCls = stTxt === 'Ativo' ? 'is-emerald' : stTxt === 'Revogado' ? 'is-coral' : '';
      tdSt.appendChild(createEl('span', 'adm-badge ' + stCls, stTxt));
      tr.appendChild(tdSt);

      var tdAct = createEl('td');
      if (stTxt === 'Ativo') {
        var revBtn = createEl('button', 'btn btn-danger btn-sm', 'Revogar');
        revBtn.type = 'button';
        revBtn.addEventListener('click', function () {
          openConfirm(
            'Revogar código de convite',
            'O código ' + (c.codeHint || '') + ' deixará de funcionar imediatamente para novos acessos.',
            'Revogar',
            function () { revokeInviteCode(c.id); }
          );
        });
        tdAct.appendChild(revBtn);
      } else {
        tdAct.textContent = '—';
      }
      tr.appendChild(tdAct);
      el.invitesBody.appendChild(tr);
    });
  }

  function renderAuditSection() {
    if (!el.auditBody) return;
    el.auditBody.textContent = '';
    var combined = [];
    (state.auditLogs || []).forEach(function (l) {
      combined.push({
        createdAt: l.createdAt,
        action: formatAuditAction(l.action),
        actor: l.actorName || l.actorEmail || 'Admin',
        target: l.targetName || l.targetEmail || 'Plataforma',
        detail: (l.metadata && l.metadata.reason) ? String(l.metadata.reason) : (l.ipMasked || '—')
      });
    });
    (state.subAuditLogs || []).forEach(function (s) {
      combined.push({
        createdAt: s.createdAt,
        action: 'Licença (' + s.actorSource + ')',
        actor: s.actorName || s.actorEmail || s.actorSource,
        target: s.targetName || s.targetEmail || 'Conta',
        detail: s.reason || '—'
      });
    });
    combined.sort(function (a, b) {
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });

    if (!combined.length) {
      var trE = createEl('tr');
      var tdE = createEl('td', 'adm-empty', 'Nenhum registro de auditoria encontrado.');
      tdE.colSpan = 5;
      trE.appendChild(tdE);
      el.auditBody.appendChild(trE);
      return;
    }

    combined.slice(0, 100).forEach(function (row) {
      var tr = createEl('tr');
      tr.appendChild(createEl('td', '', formatDateTime(row.createdAt)));
      tr.appendChild(createEl('td', 'adm-cell-title', row.action));
      tr.appendChild(createEl('td', '', row.actor));
      tr.appendChild(createEl('td', '', row.target));
      tr.appendChild(createEl('td', 'adm-cell-sub', row.detail));
      el.auditBody.appendChild(tr);
    });
  }

  function renderSystemHealthSection() {
    var h = state.health;
    if (!h) return;

    if (el.dbDot && el.dbStatusText && el.dbLatencyText) {
      var ok = h.database && h.database.status === 'connected';
      el.dbDot.className = 'adm-status-dot ' + (ok ? '' : 'is-err');
      el.dbStatusText.textContent = ok ? 'DB OK' : 'DB Degradado';
      el.dbLatencyText.textContent = (h.database ? h.database.latencyMs : 0) + ' ms';
    }

    if (!el.healthGrid) return;
    el.healthGrid.textContent = '';

    // Card 1: PostgreSQL & Migrations
    var cDb = createEl('div', 'adm-card');
    var hDb = createEl('div', 'adm-card-head');
    hDb.appendChild(createEl('h3', 'adm-card-title', 'Banco de dados PostgreSQL'));
    hDb.appendChild(createEl('span', 'adm-badge ' + (h.database.status === 'connected' ? 'is-emerald' : 'is-coral'), h.database.status === 'connected' ? 'Conectado' : 'Degradado'));
    cDb.appendChild(hDb);
    var kvDb = createEl('div', 'adm-kv-list');
    [
      ['Latência (SELECT 1)', h.database.latencyMs + ' ms'],
      ['Migrações Prisma aplicadas', h.database.migrationsApplied !== null ? String(h.database.migrationsApplied) : 'N/D'],
      ['Sessões autenticadas ativas', String(h.sessions.activeCount)],
      ['Última verificação', formatDateTime(h.checkedAt)]
    ].forEach(function (pair) {
      var r = createEl('div', 'adm-kv-row');
      r.appendChild(createEl('span', '', pair[0]));
      r.appendChild(createEl('strong', '', pair[1]));
      kvDb.appendChild(r);
    });
    cDb.appendChild(kvDb);
    el.healthGrid.appendChild(cDb);

    // Card 2: Runtime & Memory
    var cRun = createEl('div', 'adm-card');
    var hRun = createEl('div', 'adm-card-head');
    hRun.appendChild(createEl('h3', 'adm-card-title', 'Processo Node & Memória'));
    hRun.appendChild(createEl('span', 'adm-badge is-indigo', h.runtime.nodeVersion));
    cRun.appendChild(hRun);
    var kvRun = createEl('div', 'adm-kv-list');
    var heapPct = h.runtime.memory.heapTotalMb > 0
      ? Math.min(100, Math.round((h.runtime.memory.heapUsedMb / h.runtime.memory.heapTotalMb) * 100))
      : 0;
    [
      ['Uptime do servidor', formatUptime(h.runtime.uptimeSeconds)],
      ['Memória RSS', h.runtime.memory.rssMb + ' MB'],
      ['Heap usada / total', h.runtime.memory.heapUsedMb + ' / ' + h.runtime.memory.heapTotalMb + ' MB (' + heapPct + '%)'],
      ['Ambiente / Versão', h.runtime.environment + ' · v' + h.runtime.appVersion]
    ].forEach(function (pair) {
      var r = createEl('div', 'adm-kv-row');
      r.appendChild(createEl('span', '', pair[0]));
      r.appendChild(createEl('strong', '', pair[1]));
      kvRun.appendChild(r);
    });
    cRun.appendChild(kvRun);
    var meter = createEl('div', 'adm-meter-track');
    var fill = createEl('div', 'adm-meter-fill');
    fill.style.width = heapPct + '%';
    meter.appendChild(fill);
    cRun.appendChild(meter);
    el.healthGrid.appendChild(cRun);

    // Card 3: Entities & Services
    var cEnt = createEl('div', 'adm-card');
    var hEnt = createEl('div', 'adm-card-head');
    hEnt.appendChild(createEl('h3', 'adm-card-title', 'Entidades e Serviços'));
    hEnt.appendChild(createEl('span', 'adm-badge is-emerald', 'Zero PII'));
    cEnt.appendChild(hEnt);
    var kvEnt = createEl('div', 'adm-kv-list');
    [
      ['Profissionais ativos', String(h.entities.professionals)],
      ['Clínicas / salas', h.entities.clinics + ' espaços · ' + h.entities.rooms + ' salas'],
      ['Convites / espera', h.entities.inviteCodes + ' códigos · ' + h.entities.waitlistRequests + ' pedidos'],
      ['Registros de auditoria', String(h.entities.auditLogs)]
    ].forEach(function (pair) {
      var r = createEl('div', 'adm-kv-row');
      r.appendChild(createEl('span', '', pair[0]));
      r.appendChild(createEl('strong', '', pair[1]));
      kvEnt.appendChild(r);
    });
    (h.services || []).forEach(function (svc) {
      var r = createEl('div', 'adm-kv-row');
      r.appendChild(createEl('span', '', svc.label));
      var bCls = svc.status === 'ok' ? 'is-emerald' : svc.status === 'warn' ? 'is-amber' : '';
      r.appendChild(createEl('span', 'adm-badge ' + bCls, svc.detail));
      kvEnt.appendChild(r);
    });
    cEnt.appendChild(kvEnt);
    el.healthGrid.appendChild(cEnt);
  }

  /* ---------- Account Side Drawer ---------- */
  async function openAccountDrawer(accountId) {
    if (!el.drawerBackdrop || !el.drawerBody) return;
    state.drawerAccountId = accountId;
    el.drawerTitle.textContent = 'Carregando conta...';
    el.drawerSub.textContent = '';
    el.drawerBody.textContent = '';
    el.drawerBody.appendChild(createEl('div', 'adm-sk-line'));
    el.drawerBackdrop.classList.remove('hidden');
    el.drawerBackdrop.setAttribute('aria-hidden', 'false');

    try {
      var summary = await apiJson('/api/admin/accounts/' + encodeURIComponent(accountId) + '/summary');
      state.drawerData = summary;
      renderAccountDrawer(summary);
    } catch (err) {
      el.drawerBody.textContent = '';
      el.drawerBody.appendChild(createEl('div', 'adm-empty', err.message || 'Erro ao carregar conta.'));
    }
  }

  function closeAccountDrawer() {
    if (!el.drawerBackdrop) return;
    state.drawerAccountId = null;
    el.drawerBackdrop.classList.add('hidden');
    el.drawerBackdrop.setAttribute('aria-hidden', 'true');
  }

  function renderAccountDrawer(acc) {
    el.drawerTitle.textContent = acc.displayName || acc.name;
    el.drawerSub.textContent = (acc.email || 'Sem e-mail') + (acc.crp ? ' · CRP ' + acc.crp : '');
    el.drawerBody.textContent = '';

    // 1. Aggregate Stats (zero clinical data)
    var statsGrid = createEl('div', 'adm-drawer-stats');
    [
      ['Sessões (30d)', String(acc.stats.sessions30d)],
      ['Sessões total', String(acc.stats.sessionsTotal)],
      ['Pacientes (qtd)', String(acc.stats.patientsCount)],
      ['Salas', String(acc.stats.roomsCount)],
      ['Membros', String(acc.stats.membersCount)],
      ['Sessões ativas', String(acc.stats.activeSessionsCount)]
    ].forEach(function (pair) {
      var st = createEl('div', 'adm-drawer-stat');
      st.appendChild(createEl('span', 'adm-drawer-stat-label', pair[0]));
      st.appendChild(createEl('span', 'adm-drawer-stat-val', pair[1]));
      statsGrid.appendChild(st);
    });
    el.drawerBody.appendChild(statsGrid);

    // 2. Plan & License Editor
    var secPlan = createEl('div', 'adm-drawer-section');
    secPlan.appendChild(createEl('h4', 'adm-drawer-section-title', 'Licença e plano'));

    var curTier = (acc.subscription && acc.subscription.planTier) || 'solo';
    var curSubStatus = (acc.subscription && acc.subscription.status) || 'active';

    var fTier = createEl('div', 'adm-field');
    fTier.appendChild(createEl('label', '', 'Plano'));
    var selTier = createEl('select', 'adm-select');
    [['solo', 'Autônomo'], ['shared_room', 'Sala compartilhada'], ['clinic', 'Clínica']].forEach(function (o) {
      var opt = document.createElement('option');
      opt.value = o[0];
      opt.textContent = o[1];
      if (o[0] === curTier) opt.selected = true;
      selTier.appendChild(opt);
    });
    fTier.appendChild(selTier);
    secPlan.appendChild(fTier);

    var fSubSt = createEl('div', 'adm-field');
    fSubSt.appendChild(createEl('label', '', 'Status da licença'));
    var selSt = createEl('select', 'adm-select');
    [
      ['active', 'Ativa'],
      ['trialing', 'Em teste (trial)'],
      ['past_due', 'Pendência'],
      ['paused', 'Pausada (somente leitura)'],
      ['canceled', 'Cancelada']
    ].forEach(function (o) {
      var opt = document.createElement('option');
      opt.value = o[0];
      opt.textContent = o[1];
      if (o[0] === curSubStatus) opt.selected = true;
      selSt.appendChild(opt);
    });
    fSubSt.appendChild(selSt);
    secPlan.appendChild(fSubSt);

    var fReason = createEl('div', 'adm-field');
    fReason.appendChild(createEl('label', '', 'Motivo (obrigatório para auditoria)'));
    var inpReason = createEl('input', 'adm-input');
    inpReason.type = 'text';
    inpReason.placeholder = 'Ex.: Upgrade aprovado para clínica';
    fReason.appendChild(inpReason);
    secPlan.appendChild(fReason);

    var saveSubBtn = createEl('button', 'btn btn-primary', 'Salvar licença');
    saveSubBtn.type = 'button';
    saveSubBtn.addEventListener('click', async function () {
      var reason = (inpReason.value || '').trim();
      if (reason.length < 5) {
        showToast('Informe um motivo com pelo menos 5 caracteres.', 'error');
        inpReason.focus();
        return;
      }
      saveSubBtn.disabled = true;
      try {
        await apiJson('/api/admin/accounts/' + encodeURIComponent(acc.id) + '/subscription', {
          method: 'POST',
          body: { planTier: selTier.value, status: selSt.value, reason: reason }
        });
        showToast('Licença atualizada e auditada com sucesso.', 'ok');
        await Promise.all([openAccountDrawer(acc.id), refreshCurrentData()]);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        saveSubBtn.disabled = false;
      }
    });
    secPlan.appendChild(saveSubBtn);
    el.drawerBody.appendChild(secPlan);

    // 3. Quick Trial Extension (+7 / +15 / +30d)
    var secTrial = createEl('div', 'adm-drawer-section');
    secTrial.appendChild(createEl('h4', 'adm-drawer-section-title', 'Estender período de testes'));
    var trialRow = createEl('div', 'adm-trial-btns');
    [7, 15, 30].forEach(function (days) {
      var b = createEl('button', 'btn btn-sm', '+' + days + ' dias');
      b.type = 'button';
      b.addEventListener('click', function () { quickExtendTrial(acc.id, days, b); });
      trialRow.appendChild(b);
    });
    secTrial.appendChild(trialRow);
    el.drawerBody.appendChild(secTrial);

    // 4. Account Access Controls
    var secAcc = createEl('div', 'adm-drawer-section');
    secAcc.appendChild(createEl('h4', 'adm-drawer-section-title', 'Status de acesso da conta'));
    var actRow = createEl('div', 'adm-queue-actions');
    if (acc.accountStatus === 'pending_approval') {
      var bApp = createEl('button', 'btn btn-primary btn-sm', 'Aprovar conta');
      bApp.type = 'button';
      bApp.addEventListener('click', function () { quickApproveAccount(acc.id, bApp); });
      actRow.appendChild(bApp);
    } else if (acc.accountStatus === 'suspended') {
      var bRea = createEl('button', 'btn btn-primary btn-sm', 'Reativar conta');
      bRea.type = 'button';
      bRea.addEventListener('click', async function () {
        bRea.disabled = true;
        try {
          await apiJson('/api/admin/accounts/' + encodeURIComponent(acc.id) + '/status', {
            method: 'PATCH',
            body: { action: 'reactivate' }
          });
          showToast('Conta reativada com sucesso.', 'ok');
          await Promise.all([openAccountDrawer(acc.id), refreshCurrentData()]);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          bRea.disabled = false;
        }
      });
      actRow.appendChild(bRea);
    } else if (!acc.isSelf) {
      var bSus = createEl('button', 'btn btn-danger btn-sm', 'Suspender conta');
      bSus.type = 'button';
      bSus.addEventListener('click', function () { confirmSuspendAccount(acc); });
      actRow.appendChild(bSus);
    }

    if (acc.accountStatus === 'active' && acc.email) {
      var bMail = createEl('button', 'btn btn-sm', 'Reenviar e-mail de aprovação');
      bMail.type = 'button';
      bMail.addEventListener('click', async function () {
        bMail.disabled = true;
        try {
          await apiJson('/api/admin/accounts/' + encodeURIComponent(acc.id) + '/resend-approval-email', {
            method: 'POST',
            body: {}
          });
          showToast('E-mail de acesso reenviado.', 'ok');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          bMail.disabled = false;
        }
      });
      actRow.appendChild(bMail);
    }
    secAcc.appendChild(actRow);
    el.drawerBody.appendChild(secAcc);

    // 5. Account Audit Trail
    var secHist = createEl('div', 'adm-drawer-section');
    secHist.appendChild(createEl('h4', 'adm-drawer-section-title', 'Auditoria desta conta'));
    if (!acc.auditHistory || !acc.auditHistory.length) {
      secHist.appendChild(createEl('div', 'adm-cell-sub', 'Sem eventos administrativos registrados para esta conta.'));
    } else {
      acc.auditHistory.forEach(function (ev) {
        var r = createEl('div', 'adm-queue-item');
        var inf = createEl('div', 'adm-queue-info');
        inf.appendChild(createEl('div', 'adm-queue-title', formatAuditAction(ev.action)));
        inf.appendChild(createEl('div', 'adm-queue-meta', (ev.actorName || 'Admin') + ' · ' + formatDateTime(ev.createdAt)));
        r.appendChild(inf);
        secHist.appendChild(r);
      });
    }
    el.drawerBody.appendChild(secHist);
  }

  /* ---------- Operational Actions ---------- */
  async function quickApproveAccount(accountId, btnEl) {
    if (btnEl) btnEl.disabled = true;
    try {
      await apiJson('/api/admin/accounts/' + encodeURIComponent(accountId) + '/status', {
        method: 'PATCH',
        body: { action: 'approve' }
      });
      showToast('Conta aprovada com sucesso.', 'ok');
      await refreshCurrentData();
      if (state.drawerAccountId === accountId) openAccountDrawer(accountId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  function confirmSuspendAccount(acc) {
    openConfirm(
      'Suspender conta profissional',
      'As sessões ativas de ' + (acc.displayName || acc.name) + ' serão encerradas imediatamente. Prontuários permanecem preservados.',
      'Suspender',
      async function () {
        try {
          await apiJson('/api/admin/accounts/' + encodeURIComponent(acc.id) + '/status', {
            method: 'PATCH',
            body: { action: 'suspend' }
          });
          showToast('Conta suspensa e sessões revogadas.', 'ok');
          await refreshCurrentData();
          if (state.drawerAccountId === acc.id) openAccountDrawer(acc.id);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    );
  }

  async function quickExtendTrial(accountId, days, btnEl) {
    if (btnEl) btnEl.disabled = true;
    try {
      await apiJson('/api/admin/accounts/' + encodeURIComponent(accountId) + '/extend-trial', {
        method: 'POST',
        body: { days: days }
      });
      showToast('Período de testes estendido em +' + days + ' dias.', 'ok');
      await refreshCurrentData();
      if (state.drawerAccountId === accountId) openAccountDrawer(accountId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  function prefillInviteFromWaitlist(w) {
    switchSection('invites');
    if (el.invitePlan) el.invitePlan.value = w.desiredPlan || 'solo';
    if (el.inviteEmail) el.inviteEmail.value = w.email || '';
    if (el.inviteLabel) el.inviteLabel.value = 'Convite para ' + (w.name || '');
    if (el.inviteForm) el.inviteForm.setAttribute('data-waitlist-id', w.id || '');
    showToast('Dados da lista de espera preenchidos no formulário de convite.', 'ok');
  }

  async function updateWaitlistStatus(id, nextStatus) {
    try {
      await apiJson('/api/admin/access-requests/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: { status: nextStatus }
      });
      showToast('Status da lista de espera atualizado.', 'ok');
      await refreshCurrentData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function revokeInviteCode(id) {
    try {
      await apiJson('/api/admin/access-codes/' + encodeURIComponent(id) + '/revoke', {
        method: 'POST',
        body: {}
      });
      showToast('Código de convite revogado.', 'ok');
      await loadInvites();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function triggerCsvExport(dataset) {
    var ds = dataset || (state.section === 'accounts' ? 'accounts' : state.section === 'approvals' ? 'waitlist' : state.section === 'audit' ? 'audit' : 'executive');
    var url = '/api/admin/export?dataset=' + encodeURIComponent(ds) + '&range=' + encodeURIComponent(state.range);
    window.location.href = url;
    showToast('Exportação CSV iniciada (' + ds + ').', 'ok');
  }

  /* ---------- Data Loaders ---------- */
  async function loadExecutiveAndHealth() {
    var results = await Promise.all([
      apiJson('/api/admin/executive-summary?range=' + encodeURIComponent(state.range)),
      apiJson('/api/admin/system-health'),
      apiJson('/api/admin/overview')
    ]);
    state.executive = results[0];
    state.health = results[1];
    state.overview = results[2];
    renderExecutiveView();
    renderSystemHealthSection();
    if (el.manualApprovalToggle && state.overview && state.overview.settings) {
      el.manualApprovalToggle.checked = Boolean(state.overview.settings.requireManualApproval);
    }
  }

  async function loadAccounts() {
    var data = await apiJson('/api/admin/accounts?status=all');
    state.accounts = data.accounts || [];
    renderAccountsTable();
    renderApprovalsSection();
  }

  async function loadWaitlist() {
    var data = await apiJson('/api/admin/access-requests?status=' + encodeURIComponent(state.waitlistFilter));
    state.waitlist = data.requests || [];
    renderApprovalsSection();
  }

  async function loadClinics() {
    var data = await apiJson('/api/admin/clinics');
    state.clinics = data.clinics || [];
    renderClinicsSection();
  }

  async function loadInvites() {
    var data = await apiJson('/api/admin/access-codes');
    state.invites = data.codes || [];
    renderInvitesSection();
  }

  async function loadAudit() {
    var qs = new URLSearchParams({
      limit: '80',
      actorSource: state.auditSource || 'all',
      search: (el.auditSearch && el.auditSearch.value) ? el.auditSearch.value.trim() : ''
    });
    var data = await apiJson('/api/admin/audit-logs?' + qs.toString());
    state.auditLogs = data.logs || [];
    state.subAuditLogs = data.subscriptionLogs || [];
    renderAuditSection();
  }

  async function refreshCurrentData() {
    if (el.refreshBtn) el.refreshBtn.classList.add('is-refreshing');
    try {
      await loadExecutiveAndHealth();
      if (state.section === 'approvals') {
        await Promise.all([loadAccounts(), loadWaitlist()]);
      } else if (state.section === 'accounts') {
        await loadAccounts();
      } else if (state.section === 'clinics') {
        await loadClinics();
      } else if (state.section === 'invites') {
        await loadInvites();
      } else if (state.section === 'audit') {
        await loadAudit();
      }
    } catch (err) {
      showToast(err.message || 'Erro ao atualizar dados do console.', 'error');
    } finally {
      if (el.refreshBtn) el.refreshBtn.classList.remove('is-refreshing');
    }
  }

  /* ---------- Navigation & Motion ---------- */
  function setMobileSidebarOpen(open) {
    if (el.sidebar) el.sidebar.classList.toggle('open', open);
    if (el.sidebarBackdrop) el.sidebarBackdrop.classList.toggle('open', open);
  }

  function switchSection(sectionName) {
    if (!SECTION_META[sectionName]) sectionName = 'executive';
    state.section = sectionName;
    setMobileSidebarOpen(false);
    hideChartTooltip();

    document.querySelectorAll('.adm-nav-item[data-section]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-section') === sectionName);
    });

    var targetSec = null;
    document.querySelectorAll('.adm-section[data-section-pane]').forEach(function (sec) {
      var isTarget = sec.getAttribute('data-section-pane') === sectionName;
      sec.classList.toggle('hidden', !isTarget);
      if (isTarget) targetSec = sec;
    });

    if (el.breadcrumbCurrent) el.breadcrumbCurrent.textContent = SECTION_META[sectionName].title;
    if (el.sectionSub) el.sectionSub.textContent = SECTION_META[sectionName].sub;

    if (targetSec && window.gsap && !isReducedMotion()) {
      window.gsap.killTweensOf(targetSec);
      window.gsap.fromTo(
        targetSec,
        { opacity: 0 },
        { opacity: 1, duration: 0.18, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }

    requestAnimationFrame(function () { syncAllPills(true); });

    if (sectionName === 'approvals') {
      Promise.all([loadAccounts(), loadWaitlist()]).catch(function () {});
    } else if (sectionName === 'accounts') {
      loadAccounts().catch(function () {});
    } else if (sectionName === 'clinics') {
      loadClinics().catch(function () {});
    } else if (sectionName === 'invites') {
      loadInvites().catch(function () {});
    } else if (sectionName === 'audit') {
      loadAudit().catch(function () {});
    } else if (sectionName === 'health') {
      loadExecutiveAndHealth().catch(function () {});
    }
  }

  /* ---------- Event Listeners ---------- */
  document.querySelectorAll('.adm-nav-item[data-section]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchSection(btn.getAttribute('data-section'));
    });
  });

  if (el.mobileMenuBtn) {
    el.mobileMenuBtn.addEventListener('click', function () { setMobileSidebarOpen(true); });
  }
  if (el.sidebarCloseBtn) {
    el.sidebarCloseBtn.addEventListener('click', function () { setMobileSidebarOpen(false); });
  }
  if (el.sidebarBackdrop) {
    el.sidebarBackdrop.addEventListener('click', function () { setMobileSidebarOpen(false); });
  }

  if (el.quickSearchInput) {
    el.quickSearchInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        state.accountSearch = el.quickSearchInput.value.trim();
        if (el.accountsSearch) el.accountsSearch.value = state.accountSearch;
        switchSection('accounts');
        renderAccountsTable();
      }
    });
  }

  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      if (el.quickSearchInput) el.quickSearchInput.focus();
    } else if (ev.key === 'Escape') {
      closeAccountDrawer();
      closeConfirm();
      setMobileSidebarOpen(false);
    }
  });

  if (el.rangeToggle) {
    el.rangeToggle.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-range]') : null;
      if (!btn) return;
      state.range = btn.getAttribute('data-range') || '30d';
      el.rangeToggle.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      syncPill(el.rangeToggle, false);
      loadExecutiveAndHealth().catch(function (err) { showToast(err.message, 'error'); });
    });
  }

  if (el.activityMetricToggle) {
    el.activityMetricToggle.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-metric]') : null;
      if (!btn) return;
      state.chartMetric = btn.getAttribute('data-metric') || 'sessions';
      el.activityMetricToggle.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      syncPill(el.activityMetricToggle, false);
      renderActivityChart();
    });
  }

  if (el.exportCsvBtn) {
    el.exportCsvBtn.addEventListener('click', function () { triggerCsvExport(); });
  }
  if (el.accountsExportBtn) {
    el.accountsExportBtn.addEventListener('click', function () { triggerCsvExport('accounts'); });
  }
  if (el.auditExportBtn) {
    el.auditExportBtn.addEventListener('click', function () { triggerCsvExport('audit'); });
  }
  if (el.refreshBtn) {
    el.refreshBtn.addEventListener('click', function () { refreshCurrentData(); });
  }
  if (el.seeAllAuditBtn) {
    el.seeAllAuditBtn.addEventListener('click', function () { switchSection('audit'); });
  }

  if (el.manualApprovalToggle) {
    el.manualApprovalToggle.addEventListener('change', async function () {
      var nextVal = Boolean(el.manualApprovalToggle.checked);
      try {
        await apiJson('/api/admin/settings', {
          method: 'PATCH',
          body: { requireManualApproval: nextVal }
        });
        if (state.overview && state.overview.settings) {
          state.overview.settings.requireManualApproval = nextVal;
        }
        renderApprovalsSection();
        showToast(nextVal ? 'Aprovação manual ativada.' : 'Aprovação manual desativada.', 'ok');
      } catch (err) {
        el.manualApprovalToggle.checked = !nextVal;
        showToast(err.message, 'error');
      }
    });
  }

  if (el.waitlistFilterToggle) {
    el.waitlistFilterToggle.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-wl-status]') : null;
      if (!btn) return;
      state.waitlistFilter = btn.getAttribute('data-wl-status') || 'pending';
      el.waitlistFilterToggle.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      syncPill(el.waitlistFilterToggle, false);
      loadWaitlist().catch(function () {});
    });
  }

  if (el.accountsSearch) {
    el.accountsSearch.addEventListener('input', function () {
      state.accountSearch = el.accountsSearch.value;
      renderAccountsTable();
    });
  }
  if (el.accountsPlanFilter) {
    el.accountsPlanFilter.addEventListener('change', function () {
      state.accountPlanFilter = el.accountsPlanFilter.value;
      renderAccountsTable();
    });
  }
  if (el.accountsStatusFilter) {
    el.accountsStatusFilter.addEventListener('change', function () {
      state.accountStatusFilter = el.accountsStatusFilter.value;
      renderAccountsTable();
    });
  }

  if (el.inviteFilterToggle) {
    el.inviteFilterToggle.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-inv-filter]') : null;
      if (!btn) return;
      state.inviteFilter = btn.getAttribute('data-inv-filter') || 'active';
      el.inviteFilterToggle.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      syncPill(el.inviteFilterToggle, false);
      renderInvitesSection();
    });
  }

  if (el.inviteForm) {
    el.inviteForm.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var waitlistId = el.inviteForm.getAttribute('data-waitlist-id') || null;
      var payload = {
        planTier: el.invitePlan ? el.invitePlan.value : 'solo',
        boundEmail: el.inviteEmail && el.inviteEmail.value.trim() ? el.inviteEmail.value.trim() : null,
        maxUses: el.inviteMaxUses ? Number(el.inviteMaxUses.value) || 1 : 1,
        expiresInDays: el.inviteExpiresDays && el.inviteExpiresDays.value ? Number(el.inviteExpiresDays.value) : null,
        label: el.inviteLabel && el.inviteLabel.value.trim() ? el.inviteLabel.value.trim() : null,
        waitlistRequestId: waitlistId
      };
      try {
        var created = await apiJson('/api/admin/access-codes', { method: 'POST', body: payload });
        var rawCode = created.code || created.rawCode || '';
        var baseUrl = (BOOT.baseUrl || window.location.origin).replace(/\/+$/, '');
        var redeemLink = baseUrl + '/acesso?codigo=' + encodeURIComponent(rawCode);
        if (el.inviteCreatedBox && el.inviteCreatedCode) {
          el.inviteCreatedCode.textContent = rawCode;
          el.inviteCreatedBox.setAttribute('data-raw-code', rawCode);
          el.inviteCreatedBox.setAttribute('data-redeem-link', redeemLink);
          el.inviteCreatedBox.classList.remove('hidden');
        }
        el.inviteForm.removeAttribute('data-waitlist-id');
        el.inviteForm.reset();
        showToast('Código de convite gerado com sucesso.', 'ok');
        await Promise.all([loadInvites(), loadExecutiveAndHealth()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  if (el.inviteCopyCodeBtn) {
    el.inviteCopyCodeBtn.addEventListener('click', function () {
      var code = el.inviteCreatedBox ? el.inviteCreatedBox.getAttribute('data-raw-code') : '';
      if (code && navigator.clipboard) {
        navigator.clipboard.writeText(code).then(function () { showToast('Código copiado.', 'ok'); }).catch(function () {});
      }
    });
  }
  if (el.inviteCopyLinkBtn) {
    el.inviteCopyLinkBtn.addEventListener('click', function () {
      var link = el.inviteCreatedBox ? el.inviteCreatedBox.getAttribute('data-redeem-link') : '';
      if (link && navigator.clipboard) {
        navigator.clipboard.writeText(link).then(function () { showToast('Link de acesso copiado.', 'ok'); }).catch(function () {});
      }
    });
  }

  if (el.auditSearch) {
    var auditTimer = null;
    el.auditSearch.addEventListener('input', function () {
      clearTimeout(auditTimer);
      auditTimer = setTimeout(function () { loadAudit().catch(function () {}); }, 220);
    });
  }
  if (el.auditSourceFilter) {
    el.auditSourceFilter.addEventListener('change', function () {
      state.auditSource = el.auditSourceFilter.value;
      loadAudit().catch(function () {});
    });
  }

  if (el.drawerCloseBtn) {
    el.drawerCloseBtn.addEventListener('click', closeAccountDrawer);
  }
  if (el.drawerBackdrop) {
    el.drawerBackdrop.addEventListener('click', function (ev) {
      if (ev.target === el.drawerBackdrop) closeAccountDrawer();
    });
  }

  if (el.confirmCancelBtn) el.confirmCancelBtn.addEventListener('click', closeConfirm);
  if (el.confirmBackdrop) {
    el.confirmBackdrop.addEventListener('click', function (ev) {
      if (ev.target === el.confirmBackdrop) closeConfirm();
    });
  }
  if (el.confirmOkBtn) {
    el.confirmOkBtn.addEventListener('click', async function () {
      var fn = state.pendingConfirm;
      closeConfirm();
      if (typeof fn === 'function') await fn();
    });
  }

  window.addEventListener('resize', function () {
    requestAnimationFrame(function () { syncAllPills(true); });
  });

  /* ---------- Initial Boot ---------- */
  syncAllPills(true);
  Promise.all([
    loadExecutiveAndHealth(),
    loadAccounts(),
    loadClinics(),
    loadInvites()
  ]).catch(function (err) {
    showToast(err.message || 'Erro ao inicializar console administrativo.', 'error');
  });
})();
