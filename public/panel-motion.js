/* VernaPsi Panel Motion Engine — window.VernaMotion (CSP script-src 'self', zero inline handlers, zero clinical storage) */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var navEpoch = 0;
  var lastNavKey = '';
  var animatedByContainer = new WeakMap();
  var metricAnimations = new WeakMap();
  var alertHideTimers = new WeakMap();
  var segmentedControllers = new WeakMap();
  var glidingControllers = new WeakMap();
  var busyButtonState = new WeakMap();

  function prefersReducedMotion() {
    return Boolean(
      global.matchMedia &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function supportsHoverPointer() {
    return Boolean(
      global.matchMedia &&
      global.matchMedia('(hover: hover) and (pointer: fine)').matches
    );
  }

  function scheduleRaf(cb) {
    if (typeof global.requestAnimationFrame === 'function') {
      return global.requestAnimationFrame(cb);
    }
    return global.setTimeout(cb, 0);
  }

  function cancelRaf(handle) {
    if (!handle) return;
    if (typeof global.cancelAnimationFrame === 'function') {
      global.cancelAnimationFrame(handle);
    } else {
      global.clearTimeout(handle);
    }
  }

  function clearOverlayPending(node) {
    if (!node) return;
    if (node._vmRaf1) {
      cancelRaf(node._vmRaf1);
      node._vmRaf1 = null;
    }
    if (node._vmRaf2) {
      cancelRaf(node._vmRaf2);
      node._vmRaf2 = null;
    }
    if (node._overlayCloseTimer) {
      global.clearTimeout(node._overlayCloseTimer);
      node._overlayCloseTimer = null;
    }
    if (node._overlayEndHandler) {
      node.removeEventListener('transitionend', node._overlayEndHandler);
      node._overlayEndHandler = null;
    }
  }

  function isOverlayOpen(node) {
    return Boolean(
      node &&
      node.classList &&
      !node.classList.contains('hidden') &&
      !node._overlayClosing
    );
  }

  function openOverlay(node) {
    if (!node || !node.classList) return;
    clearOverlayPending(node);
    node._overlayClosing = false;

    if (!node.classList.contains('hidden') && node.classList.contains('is-open')) {
      syncGlidingMenuIfNeeded(node);
      return;
    }

    node.classList.remove('hidden');
    syncGlidingMenuIfNeeded(node);

    if (prefersReducedMotion()) {
      node.classList.add('is-open');
      return;
    }

    // Two animation frames guarantee the browser paints the initial closed state
    // before transitioning into .is-open (prevents skipped/flashing entrances).
    node._vmRaf1 = scheduleRaf(function () {
      node._vmRaf1 = null;
      if (node._overlayClosing || node.classList.contains('hidden')) return;
      node._vmRaf2 = scheduleRaf(function () {
        node._vmRaf2 = null;
        if (node._overlayClosing || node.classList.contains('hidden')) return;
        node.classList.add('is-open');
      });
    });
  }

  function closeOverlay(node, immediate) {
    if (!node || !node.classList) return;
    clearOverlayPending(node);

    if (node.classList.contains('hidden')) {
      node.classList.remove('is-open');
      node._overlayClosing = false;
      return;
    }

    if (immediate || prefersReducedMotion()) {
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
      clearOverlayPending(node);
      if (!node._overlayClosing) return;
      node._overlayClosing = false;
      node.classList.add('hidden');
    }

    var modalCard = typeof node.querySelector === 'function' ? node.querySelector('.modal-card') : null;
    node._overlayEndHandler = function (ev) {
      if (!ev) return;
      if (ev.target === node || (modalCard && ev.target === modalCard)) {
        finalizeOverlayClose();
      }
    };
    node.addEventListener('transitionend', node._overlayEndHandler);
    node._overlayCloseTimer = global.setTimeout(finalizeOverlayClose, 260);
  }

  function markNavigation(key) {
    var nextKey = String(key || '');
    if (nextKey && nextKey === lastNavKey) {
      return false;
    }
    lastNavKey = nextKey;
    navEpoch += 1;
    return true;
  }

  function isAgendaProtected(container) {
    if (!container || typeof container.closest !== 'function') return false;
    var agendaLayout = document.getElementById('agenda-layout');
    if (!agendaLayout) return false;
    var inAgenda = container === agendaLayout || Boolean(container.closest('#agenda-layout'));
    if (!inAgenda) return false;
    if (
      agendaLayout.classList.contains('is-dragging') ||
      agendaLayout.getAttribute('data-agenda-interacting') === '1' ||
      document.querySelector('.timeline-event.is-dragging')
    ) {
      return true;
    }
    return false;
  }

  function animateSectionEnter(container, staggerSelector, options) {
    if (!container || !container.classList) return;
    if (prefersReducedMotion()) return;

    var opts = options || {};
    var source = opts.source || 'nav';

    // Anti-flicker guard: silent background SWR revalidations must never replay entrance animations.
    if (source === 'swr') return;

    // Protect Agenda timeline during drag-and-drop, scale switches, or layer toggles.
    if (isAgendaProtected(container)) return;

    // Ensure at most one entrance animation per navigation epoch (unless coming from a real skeleton -> content swap).
    var navKey = String(opts.navKey || ('epoch:' + navEpoch));
    var prevState = animatedByContainer.get(container);
    if (source !== 'skeleton' && prevState && prevState.navKey === navKey) {
      return;
    }
    animatedByContainer.set(container, { navKey: navKey, at: Date.now() });

    if (container._enterTimer) {
      global.clearTimeout(container._enterTimer);
      container._enterTimer = null;
    }
    if (container._enterRaf) {
      cancelRaf(container._enterRaf);
      container._enterRaf = null;
    }

    container.classList.remove('ui-enter', 'content-enter-active', 'content-reveal');
    if (typeof container.querySelectorAll === 'function') {
      container.querySelectorAll('.ui-enter-item, .stagger-enter-item').forEach(function (prevEl) {
        prevEl.classList.remove('ui-enter-item', 'stagger-enter-item');
        prevEl.style.removeProperty('--stagger-delay');
      });
    }

    var targetItems = [];
    // Never stagger inside active agenda timeline grid to preserve 60fps fluidity.
    var isTimelineContainer =
      container.id === 'agenda-week-pane' ||
      container.id === 'agenda-day-pane' ||
      container.id === 'week-grid' ||
      container.id === 'day-appts-list';

    if (staggerSelector && !isTimelineContainer && typeof container.querySelectorAll === 'function') {
      var rawItems = container.querySelectorAll(staggerSelector);
      for (var i = 0; i < rawItems.length && targetItems.length < 5; i += 1) {
        var cand = rawItems[i];
        if (cand && !cand.classList.contains('hidden')) {
          targetItems.push(cand);
        }
      }
    }

    container._enterRaf = scheduleRaf(function () {
      container._enterRaf = null;
      if (targetItems.length > 0) {
        for (var j = 0; j < targetItems.length; j += 1) {
          targetItems[j].style.setProperty('--stagger-delay', (j * 28) + 'ms');
          targetItems[j].classList.add('ui-enter-item');
        }
      } else {
        container.classList.add('ui-enter');
      }
      container._enterTimer = global.setTimeout(function () {
        container.classList.remove('ui-enter', 'content-enter-active');
        for (var k = 0; k < targetItems.length; k += 1) {
          targetItems[k].classList.remove('ui-enter-item', 'stagger-enter-item');
          targetItems[k].style.removeProperty('--stagger-delay');
        }
        container._enterTimer = null;
      }, 420);
    });
  }

  /* ---------- Animated SVG Checkmark (260ms stroke-dashoffset, zero emojis) ---------- */
  function createAnimatedCheckSvg() {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'vm-alert-check');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    var circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('class', 'vm-alert-check-circle');
    circle.setAttribute('cx', '10');
    circle.setAttribute('cy', '10');
    circle.setAttribute('r', '8.25');

    var path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', 'vm-alert-check-path');
    path.setAttribute('d', 'M6.2 10.3L8.8 12.9L14.1 7.4');

    svg.appendChild(circle);
    svg.appendChild(path);
    return svg;
  }

  function showAlert(node, msg, kind) {
    if (!node || !node.classList) return;
    var prevTimer = alertHideTimers.get(node);
    if (prevTimer) {
      global.clearTimeout(prevTimer);
      alertHideTimers.delete(node);
    }

    if (!msg) {
      if (!node.classList.contains('visible')) {
        node.textContent = '';
        node.className = 'alert';
        return;
      }
      if (prefersReducedMotion()) {
        node.textContent = '';
        node.className = 'alert';
        return;
      }
      node.classList.remove('visible');
      node.classList.add('is-leaving');
      var hideTimer = global.setTimeout(function () {
        alertHideTimers.delete(node);
        node.textContent = '';
        node.className = 'alert';
      }, 170);
      alertHideTimers.set(node, hideTimer);
      return;
    }

    var cls = kind === 'ok' ? 'alert-ok' : (kind === 'warn' ? 'alert-warn' : 'alert-error');
    node.textContent = '';
    if (kind === 'ok') {
      node.appendChild(createAnimatedCheckSvg());
    }
    var txt = document.createElement('span');
    txt.textContent = String(msg);
    node.appendChild(txt);

    node.className = 'alert ' + cls;
    if (prefersReducedMotion()) {
      node.classList.add('visible');
      return;
    }
    scheduleRaf(function () {
      node.classList.add('visible');
    });
  }

  function showBoxError(box, msg, kind) {
    if (!box || !box.classList) return;
    var prevTimer = alertHideTimers.get(box);
    if (prevTimer) {
      global.clearTimeout(prevTimer);
      alertHideTimers.delete(box);
    }
    if (!msg) {
      if (!box.classList.contains('visible')) {
        box.textContent = '';
        box.classList.remove('is-leaving');
        return;
      }
      if (prefersReducedMotion()) {
        box.textContent = '';
        box.classList.remove('visible', 'is-leaving');
        return;
      }
      box.classList.remove('visible');
      box.classList.add('is-leaving');
      var timer = global.setTimeout(function () {
        alertHideTimers.delete(box);
        box.textContent = '';
        box.classList.remove('is-leaving');
      }, 165);
      alertHideTimers.set(box, timer);
      return;
    }
    box.classList.remove('is-leaving');
    box.textContent = '';
    if (kind === 'ok' || box.classList.contains('alert-ok')) {
      box.appendChild(createAnimatedCheckSvg());
    }
    var span = document.createElement('span');
    span.textContent = String(msg);
    box.appendChild(span);
    if (prefersReducedMotion()) {
      box.classList.add('visible');
      return;
    }
    scheduleRaf(function () {
      box.classList.add('visible');
    });
  }

  /* ---------- Smooth Numeric Interpolation (220ms rAF, preserves R$, tabular-nums & privacy-blur) ---------- */
  function parseMetricText(str) {
    var raw = String(str || '').trim();
    if (!raw) return null;
    var isBrl = raw.indexOf('R$') !== -1;
    if (isBrl) {
      var negative = raw.indexOf('-') !== -1;
      var cleaned = raw.replace(/[^0-9,]/g, '').replace(',', '.');
      var num = Number(cleaned);
      if (!isFinite(num)) return null;
      return { kind: 'brl', value: Math.round((negative ? -num : num) * 100) };
    }
    if (/^-?\d+$/.test(raw)) {
      return { kind: 'int', value: parseInt(raw, 10) };
    }
    return null;
  }

  function formatBrlCents(cents) {
    var rounded = Math.round(cents);
    var sign = rounded < 0 ? '-' : '';
    var abs = Math.abs(rounded) / 100;
    return sign + 'R$ ' + abs.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function animateMetricValue(node, nextText) {
    if (!node) return;
    var targetStr = String(nextText == null ? '' : nextText);
    var prevAnim = metricAnimations.get(node);
    if (prevAnim) {
      cancelRaf(prevAnim);
      metricAnimations.delete(node);
    }

    var currentStr = String(node.textContent || '').trim();
    if (prefersReducedMotion() || !currentStr || currentStr === targetStr) {
      node.textContent = targetStr;
      return;
    }

    var fromParsed = parseMetricText(currentStr);
    var toParsed = parseMetricText(targetStr);
    if (!fromParsed || !toParsed || fromParsed.kind !== toParsed.kind || fromParsed.value === toParsed.value) {
      node.textContent = targetStr;
      return;
    }

    var duration = 220;
    var startTime = null;
    var startVal = fromParsed.value;
    var delta = toParsed.value - startVal;

    function step(ts) {
      if (startTime === null) startTime = ts;
      var elapsed = ts - startTime;
      var t = Math.min(1, Math.max(0, elapsed / duration));
      // Smooth ease-out cubic
      var eased = 1 - Math.pow(1 - t, 3);
      var currentVal = startVal + delta * eased;
      if (t >= 1) {
        node.textContent = targetStr;
        metricAnimations.delete(node);
        return;
      }
      node.textContent = toParsed.kind === 'brl'
        ? formatBrlCents(currentVal)
        : String(Math.round(currentVal));
      var handle = scheduleRaf(step);
      metricAnimations.set(node, handle);
    }

    var firstHandle = scheduleRaf(step);
    metricAnimations.set(node, firstHandle);
  }

  /* ---------- Button Loading State (aria-busy="true", stable width, discreet spinner) ---------- */
  function setButtonBusy(btn, busy, loadingLabel) {
    if (!btn || !btn.classList) return;
    if (busy) {
      var rect = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
      if (rect && rect.width > 0 && !busyButtonState.has(btn)) {
        busyButtonState.set(btn, {
          prevMinWidth: btn.style.minWidth || '',
          prevText: btn.textContent,
          replacedText: Boolean(loadingLabel)
        });
        btn.style.minWidth = Math.ceil(rect.width) + 'px';
      } else if (busyButtonState.has(btn) && loadingLabel) {
        busyButtonState.get(btn).replacedText = true;
      }
      btn.setAttribute('aria-busy', 'true');
      btn.disabled = true;
      if (loadingLabel) {
        btn.textContent = '';
        var sp = document.createElement('span');
        sp.className = 'vm-btn-spinner';
        sp.setAttribute('aria-hidden', 'true');
        btn.appendChild(sp);
        var lbl = document.createElement('span');
        lbl.textContent = String(loadingLabel);
        btn.appendChild(lbl);
      } else if (!btn.querySelector('.vm-btn-spinner')) {
        var spinner = document.createElement('span');
        spinner.className = 'vm-btn-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        btn.insertBefore(spinner, btn.firstChild);
      }
      return;
    }

    btn.removeAttribute('aria-busy');
    btn.disabled = false;
    var existingSpinner = btn.querySelector('.vm-btn-spinner');
    if (existingSpinner && existingSpinner.parentNode === btn) {
      btn.removeChild(existingSpinner);
    }
    var saved = busyButtonState.get(btn);
    if (saved) {
      btn.style.minWidth = saved.prevMinWidth;
      if ((loadingLabel || saved.replacedText) && saved.prevText != null) {
        btn.textContent = saved.prevText;
      }
      busyButtonState.delete(btn);
    }
  }

  /* ---------- Sliding Pill (Segmented Control) ---------- */
  function initSegmentedControl(container, itemSelector, radiusPx) {
    if (!container || !container.classList) return null;
    if (segmentedControllers.has(container)) {
      var existing = segmentedControllers.get(container);
      existing.update(false);
      return existing;
    }

    container.classList.add('vm-segmented');
    var indicator = container.querySelector(':scope > .vm-pill-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'vm-pill-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      container.appendChild(indicator);
    }

    var radius = typeof radiusPx === 'number' ? radiusPx : 8;
    var hasInitialized = false;

    function update(instant) {
      var active = container.querySelector(itemSelector + '.active:not(.hidden)');
      if (!active || active.offsetWidth === 0 || active.offsetHeight === 0) {
        container.classList.remove('vm-pill-ready');
        return;
      }

      var fullW = Math.max(container.scrollWidth, container.clientWidth);
      var fullH = Math.max(container.scrollHeight, container.clientHeight);
      indicator.style.width = fullW + 'px';
      indicator.style.height = fullH + 'px';

      var top = active.offsetTop;
      var left = active.offsetLeft;
      var right = Math.max(0, fullW - (left + active.offsetWidth));
      var bottom = Math.max(0, fullH - (top + active.offsetHeight));

      if (instant || !hasInitialized || prefersReducedMotion()) {
        container.classList.add('vm-pill-instant');
      }

      indicator.style.clipPath =
        'inset(' + top + 'px ' + right + 'px ' + bottom + 'px ' + left + 'px round ' + radius + 'px)';
      container.classList.add('vm-pill-ready');

      if (instant || !hasInitialized || prefersReducedMotion()) {
        hasInitialized = true;
        scheduleRaf(function () {
          container.classList.remove('vm-pill-instant');
        });
      }
    }

    container.addEventListener('click', function () {
      scheduleRaf(function () { update(false); });
    });

    var controller = { update: update };
    segmentedControllers.set(container, controller);
    scheduleRaf(function () { update(true); });
    return controller;
  }

  function syncSegmentedControls(instant) {
    var targets = [
      { sel: '.view-toggle', item: 'button', r: 8 },
      { sel: '.fin-status-tabs', item: 'button', r: 7 },
      { sel: '.pf-nav', item: '.pf-nav-btn', r: 9 },
      { sel: '.settings-nav', item: '.settings-nav-btn', r: 9 }
    ];
    targets.forEach(function (cfg) {
      document.querySelectorAll(cfg.sel).forEach(function (container) {
        var ctrl = initSegmentedControl(container, cfg.item, cfg.r);
        if (ctrl) ctrl.update(Boolean(instant));
      });
    });
  }

  /* ---------- Continuous Gliding Menu Highlight ---------- */
  function initGlidingMenu(menuEl, itemSelector) {
    if (!menuEl || !menuEl.classList) return null;
    if (glidingControllers.has(menuEl)) {
      return glidingControllers.get(menuEl);
    }

    menuEl.classList.add('vm-glide-menu');
    var bg = menuEl.querySelector(':scope > .vm-glide-bg');
    if (!bg) {
      bg = document.createElement('div');
      bg.className = 'vm-glide-bg';
      bg.setAttribute('aria-hidden', 'true');
      menuEl.appendChild(bg);
    }

    function ensureBgAttached() {
      if (bg.parentNode !== menuEl) {
        menuEl.appendChild(bg);
      }
    }

    function moveToItem(item) {
      if (!supportsHoverPointer() || prefersReducedMotion()) return;
      ensureBgAttached();
      if (!item || !menuEl.contains(item) || item.disabled) {
        bg.classList.remove('is-active');
        return;
      }
      var menuRect = menuEl.getBoundingClientRect();
      var itemRect = item.getBoundingClientRect();
      if (menuRect.width <= 0 || itemRect.width <= 0) return;

      var fullW = Math.max(menuEl.scrollWidth, menuEl.clientWidth);
      var fullH = Math.max(menuEl.scrollHeight, menuEl.clientHeight);
      bg.style.width = fullW + 'px';
      bg.style.height = fullH + 'px';

      var top = Math.round(itemRect.top - menuRect.top + menuEl.scrollTop);
      var left = Math.round(itemRect.left - menuRect.left + menuEl.scrollLeft);
      var right = Math.max(0, Math.round(fullW - (left + itemRect.width)));
      var bottom = Math.max(0, Math.round(fullH - (top + itemRect.height)));

      bg.style.clipPath =
        'inset(' + top + 'px ' + right + 'px ' + bottom + 'px ' + left + 'px round 8px)';
      bg.classList.toggle('is-danger', item.classList.contains('is-danger'));
      menuEl.classList.add('vm-glide-ready');
      bg.classList.add('is-active');
    }

    function hide() {
      bg.classList.remove('is-active');
      bg.style.width = '0px';
      bg.style.height = '0px';
    }

    function findTargetItem(target) {
      if (!target || typeof target.closest !== 'function') return null;
      var match = target.closest(itemSelector);
      if (match && menuEl.contains(match)) return match;
      return null;
    }

    menuEl.addEventListener('pointermove', function (ev) {
      if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return;
      var item = findTargetItem(ev.target);
      if (item) {
        moveToItem(item);
      }
    });

    menuEl.addEventListener('focusin', function (ev) {
      var item = findTargetItem(ev.target);
      if (item) moveToItem(item);
    });

    menuEl.addEventListener('pointerleave', hide);
    menuEl.addEventListener('focusout', function (ev) {
      if (!ev.relatedTarget || !menuEl.contains(ev.relatedTarget)) {
        hide();
      }
    });

    var ctrl = { ensureBgAttached: ensureBgAttached, hide: hide };
    glidingControllers.set(menuEl, ctrl);
    return ctrl;
  }

  function syncGlidingMenuIfNeeded(node) {
    if (!node) return;
    var ctrl = glidingControllers.get(node);
    if (ctrl) {
      ctrl.ensureBgAttached();
      ctrl.hide();
    }
  }

  function initGlidingMenus() {
    var configs = [
      { sel: '#agenda-context-menu', item: '.agenda-ctx-item' },
      { sel: '.cols-popover', item: 'label' },
      { sel: '.slot-quick-menu', item: 'button' }
    ];
    configs.forEach(function (cfg) {
      document.querySelectorAll(cfg.sel).forEach(function (menuEl) {
        initGlidingMenu(menuEl, cfg.item);
      });
    });
  }

  /* ---------- Financeiro Status Segmented Tabs Bridge ---------- */
  function initFinanceStatusTabs() {
    var tabs = document.getElementById('fin-status-tabs');
    var selectEl = document.getElementById('fin-filter-status');
    if (!tabs || !selectEl) return;

    function syncActiveFromSelect(instant) {
      var val = selectEl.value || 'ALL';
      tabs.querySelectorAll('.fin-status-tab-btn').forEach(function (btn) {
        var isActive = btn.getAttribute('data-fin-status') === val;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
      var ctrl = initSegmentedControl(tabs, 'button', 7);
      if (ctrl) ctrl.update(Boolean(instant));
    }

    tabs.querySelectorAll('.fin-status-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextVal = btn.getAttribute('data-fin-status') || 'ALL';
        if (selectEl.value !== nextVal) {
          selectEl.value = nextVal;
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        syncActiveFromSelect(false);
      });
    });

    selectEl.addEventListener('change', function () {
      syncActiveFromSelect(false);
    });

    syncActiveFromSelect(true);
  }

  /* ---------- Anchored Popover Positioning Helper ---------- */
  function positionAnchoredPopover(popover, anchor, options) {
    if (!popover || !anchor) return false;
    var opts = options || {};
    var margin = typeof opts.margin === 'number' ? opts.margin : 12;
    var gap = typeof opts.gap === 'number' ? opts.gap : 6;
    var rect = anchor.getBoundingClientRect();
    if (
      rect.bottom < 0 ||
      rect.top > global.innerHeight ||
      rect.right < 0 ||
      rect.left > global.innerWidth
    ) {
      return false;
    }

    var popW = popover.offsetWidth || opts.fallbackWidth || 296;
    var popH = popover.offsetHeight || opts.fallbackHeight || 340;
    var spaceBelow = global.innerHeight - rect.bottom - margin;
    var spaceAbove = rect.top - margin;
    var flipVertical = spaceBelow < popH + gap && spaceAbove > spaceBelow;
    var rawTop = flipVertical ? rect.top - popH - gap : rect.bottom + gap;
    var maxTop = Math.max(margin, global.innerHeight - popH - margin);
    var clampedTop = Math.round(Math.min(maxTop, Math.max(margin, rawTop)));
    var maxLeft = Math.max(margin, global.innerWidth - popW - margin);
    var clampedLeft = Math.round(Math.min(maxLeft, Math.max(margin, rect.left)));

    popover.classList.toggle('is-flipped', flipVertical);
    var originX = rect.left > maxLeft ? 'right' : 'left';
    popover.style.transformOrigin = (flipVertical ? 'bottom ' : 'top ') + originX;
    popover.style.top = clampedTop + 'px';
    popover.style.left = clampedLeft + 'px';
    return true;
  }

  function initAll() {
    initFinanceStatusTabs();
    syncSegmentedControls(true);
    initGlidingMenus();
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('resize', function () {
      syncSegmentedControls(true);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  global.VernaMotion = {
    version: '1',
    prefersReducedMotion: prefersReducedMotion,
    isOverlayOpen: isOverlayOpen,
    openOverlay: openOverlay,
    closeOverlay: closeOverlay,
    markNavigation: markNavigation,
    animateSectionEnter: animateSectionEnter,
    createAnimatedCheckSvg: createAnimatedCheckSvg,
    showAlert: showAlert,
    showBoxError: showBoxError,
    animateMetricValue: animateMetricValue,
    setButtonBusy: setButtonBusy,
    initSegmentedControl: initSegmentedControl,
    syncSegmentedControls: syncSegmentedControls,
    initGlidingMenu: initGlidingMenu,
    initGlidingMenus: initGlidingMenus,
    positionAnchoredPopover: positionAnchoredPopover
  };
})(window);
