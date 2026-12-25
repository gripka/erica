/* VernaPsi Panel Motion Engine v12 — GSAP + Flip silky tactile controls, GPU-light opacity tab crossfade, window.VernaMotion (CSP script-src 'self', zero inline handlers, zero clinical storage, interruptible motion) */
(function (global) {
  'use strict';

  var gsap = global.gsap || null;
  var Flip = global.Flip || null;
  if (gsap && Flip && typeof gsap.registerPlugin === 'function') {
    try {
      gsap.registerPlugin(Flip);
    } catch (_err) {
      Flip = null;
    }
  }
  if (gsap && global.document && global.document.documentElement) {
    global.document.documentElement.classList.add('vm-gsap-ready');
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var navEpoch = 0;
  var lastNavKey = '';
  var animatedByContainer = new WeakMap();
  var mountedSections = new WeakSet();
  var lastAnimateAt = new WeakMap();
  var activeEnterCleanup = new WeakMap();
  var lastMetricValues = new WeakMap();
  var metricAnimations = new WeakMap();
  var alertHideTimers = new WeakMap();
  var segmentedControllers = new WeakMap();
  var glidingControllers = new WeakMap();
  var autoAnimatedContainers = new WeakMap();
  var busyButtonState = new WeakMap();
  var doneButtonTimers = new WeakMap();
  var refreshButtonState = new WeakMap();
  var copyButtonState = new WeakMap();
  var pulseTimers = new WeakMap();
  var shakeTimers = new WeakMap();
  var badgeBumpTimers = new WeakMap();
  var pendingSkeletonTimers = new WeakMap();
  var fontsReadySubscribed = false;
  var activeToasts = [];
  var toastStackEl = null;
  var sidebarTooltipEl = null;
  var sidebarTooltipTarget = null;
  var sidebarTooltipBound = false;
  var stickyDepthBound = false;
  var mobileNavIndicatorCtrl = null;
  var mobileSwipeBound = false;
  var gsapTactileBound = false;

  function prefersReducedMotion() {
    return Boolean(
      global.matchMedia &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function hasGsap() {
    return Boolean(gsap && typeof gsap.to === 'function');
  }

  function canGsap() {
    if (!hasGsap() || prefersReducedMotion()) return false;
    var rootEl = document.documentElement;
    if (rootEl && rootEl.classList.contains('vm-booting')) return false;
    return true;
  }

  function captureFlipState(targets) {
    if (!Flip || !canGsap() || !targets) return null;
    try {
      return Flip.getState(targets);
    } catch (_err) {
      return null;
    }
  }

  function playFlip(flipState, options) {
    if (!Flip || !canGsap() || !flipState) return null;
    var opts = options || {};
    try {
      return Flip.from(flipState, {
        duration: typeof opts.duration === 'number' ? opts.duration : 0.28,
        ease: opts.ease || 'power3.out',
        absolute: Boolean(opts.absolute),
        simple: opts.simple !== false,
        overwrite: 'auto',
        clearProps: 'transform'
      });
    } catch (_err) {
      return null;
    }
  }

  function animateDayBlockToggle(dayBox) {
    if (!dayBox || !canGsap()) return;
    var targets = dayBox.querySelectorAll('.shift-row, .item-meta');
    if (!targets || targets.length === 0) return;
    gsap.fromTo(
      targets,
      { opacity: 0, y: 6 },
      {
        opacity: 1,
        y: 0,
        duration: 0.28,
        ease: 'power3.out',
        stagger: 0.03,
        overwrite: 'auto',
        clearProps: 'transform,opacity'
      }
    );
  }

  function initGsapTactileControls() {
    if (gsapTactileBound || typeof document.addEventListener !== 'function') return;
    gsapTactileBound = true;

    var btnSelector = '.btn, .ai-brief-chip, .ai-brief-ctrl-btn, .ovw-action-chip, .subbar-chip, .agenda-side-toggle-btn, .sidebar-collapse-btn, .cfg-avatar-pill, .lh-scale-pill, .fin-status-tab-btn, .doc-var-btn, .btn-icon-remove, .mobile-quick-add-btn';
    var navSelector = '.nav-item, [data-cfg-pane], [data-pf-pane], .mbn-item';
    var cardSelector = '.lh-layout-card, .lh-color-btn';
    var pressedBtn = null;

    function releasePressedBtn() {
      if (!pressedBtn) return;
      var target = pressedBtn;
      pressedBtn = null;
      if (!canGsap()) {
        if (target.style) target.style.removeProperty('transform');
        return;
      }
      gsap.to(target, {
        scale: 1,
        duration: 0.38,
        ease: 'back.out(1.6)',
        overwrite: 'auto',
        clearProps: 'transform'
      });
    }

    document.addEventListener('pointerdown', function (ev) {
      if (!canGsap() || !ev.target || typeof ev.target.closest !== 'function') return;
      if (ev.button && ev.button !== 0) return;
      var agendaLayout = document.getElementById('agenda-layout');
      if (agendaLayout && (agendaLayout.classList.contains('is-dragging') || agendaLayout.getAttribute('data-agenda-interacting') === '1')) {
        return;
      }
      var el = ev.target.closest(btnSelector);
      if (!el || el.disabled) return;
      if (pressedBtn && pressedBtn !== el) releasePressedBtn();
      pressedBtn = el;
      gsap.to(el, {
        scale: 0.965,
        duration: 0.14,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    }, { passive: true });

    document.addEventListener('pointerup', releasePressedBtn, { passive: true });
    document.addEventListener('pointercancel', releasePressedBtn, { passive: true });
    document.addEventListener('pointerleave', releasePressedBtn, { passive: true });
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('blur', releasePressedBtn);
    }

    document.addEventListener('click', function (ev) {
      if (!canGsap() || !ev.target || typeof ev.target.closest !== 'function') return;
      var navEl = ev.target.closest(navSelector);
      if (navEl && !navEl.disabled) {
        gsap.fromTo(
          navEl,
          { scale: 0.98 },
          { scale: 1, duration: 0.28, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
        );
        return;
      }
      var cardEl = ev.target.closest(cardSelector);
      if (cardEl && !cardEl.disabled) {
        gsap.fromTo(
          cardEl,
          { scale: 0.975 },
          { scale: 1, duration: 0.3, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
        );
      }
    });

    document.addEventListener('change', function (ev) {
      if (!canGsap() || !ev.target) return;
      var input = ev.target;
      if (input.tagName !== 'INPUT') return;
      if (input.type === 'checkbox') {
        var inSwitch = typeof input.closest === 'function' && Boolean(input.closest('.day-toggle'));
        if (inSwitch) {
          gsap.fromTo(
            input,
            { scale: 0.95 },
            { scale: 1, duration: 0.26, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
          );
        } else if (input.checked) {
          gsap.fromTo(
            input,
            { scale: 0.88 },
            { scale: 1, duration: 0.32, ease: 'back.out(1.7)', overwrite: 'auto', clearProps: 'transform' }
          );
        } else {
          gsap.fromTo(
            input,
            { scale: 0.94 },
            { scale: 1, duration: 0.22, ease: 'power2.out', overwrite: 'auto', clearProps: 'transform' }
          );
        }
      } else if (input.type === 'radio') {
        gsap.fromTo(
          input,
          { scale: 0.88 },
          { scale: 1, duration: 0.3, ease: 'back.out(1.6)', overwrite: 'auto', clearProps: 'transform' }
        );
      }
    });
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
    node.classList.remove('is-closing');
    var innerCard = typeof node.querySelector === 'function' ? node.querySelector('.modal-card') : null;
    if (hasGsap()) {
      gsap.killTweensOf(node);
      if (innerCard) gsap.killTweensOf(innerCard);
    }
    node.style.removeProperty('opacity');

    if (innerCard) {
      innerCard.classList.remove('vm-swipe-dragging', 'vm-swipe-snapback');
      innerCard.style.removeProperty('transform');
      innerCard.style.removeProperty('opacity');
    } else {
      node.classList.remove('vm-swipe-dragging', 'vm-swipe-snapback');
      if (node.classList.contains('ptbr-cal-popover')) {
        node.style.removeProperty('transform');
      }
    }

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

    if (canGsap()) {
      node.classList.add('is-open');
      var isMobile = global.innerWidth <= 768;
      if (innerCard) {
        gsap.fromTo(
          node,
          { opacity: 0 },
          { opacity: 1, duration: isMobile ? 0.22 : 0.24, ease: 'power2.out', overwrite: 'auto' }
        );
        if (isMobile) {
          gsap.fromTo(
            innerCard,
            { opacity: 0.92, y: 36 },
            { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
          );
        } else {
          gsap.fromTo(
            innerCard,
            { opacity: 0, y: 12, scale: 0.975 },
            { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
          );
        }
      } else if (isMobile && node.classList.contains('ptbr-cal-popover')) {
        gsap.fromTo(
          node,
          { opacity: 0.92, y: 36 },
          { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
        );
      } else if (node.classList.contains('ptbr-cal-backdrop') || node.classList.contains('sidebar-backdrop')) {
        gsap.fromTo(
          node,
          { opacity: 0 },
          { opacity: 1, duration: 0.24, ease: 'power2.out', overwrite: 'auto' }
        );
      } else {
        gsap.fromTo(
          node,
          { opacity: 0, scale: 0.95, y: 6 },
          { opacity: 1, scale: 1, y: 0, duration: 0.24, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
        );
      }
      return;
    }

    // Fallback CSS two-frame entrance when GSAP is unavailable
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

    var innerCard = typeof node.querySelector === 'function' ? node.querySelector('.modal-card') : null;
    if (hasGsap()) {
      gsap.killTweensOf(node);
      if (innerCard) gsap.killTweensOf(innerCard);
    }

    function resetOverlayInlineStyles() {
      node.classList.remove('is-closing');
      node.style.removeProperty('opacity');
      node.style.removeProperty('transform');
      if (innerCard) {
        innerCard.classList.remove('vm-swipe-dragging', 'vm-swipe-snapback');
        innerCard.style.removeProperty('transform');
        innerCard.style.removeProperty('opacity');
      } else if (node.classList.contains('ptbr-cal-popover')) {
        node.classList.remove('vm-swipe-dragging', 'vm-swipe-snapback');
        node.style.removeProperty('transform');
      }
    }

    if (node.classList.contains('hidden')) {
      node.classList.remove('is-open');
      resetOverlayInlineStyles();
      node._overlayClosing = false;
      return;
    }

    if (immediate || prefersReducedMotion()) {
      node._overlayClosing = false;
      node.classList.remove('is-open');
      resetOverlayInlineStyles();
      node.classList.add('hidden');
      return;
    }

    node._overlayClosing = true;
    node.classList.remove('is-open');
    node.classList.add('is-closing');

    var finalized = false;
    function finalizeOverlayClose() {
      if (finalized) return;
      finalized = true;
      clearOverlayPending(node);
      if (!node._overlayClosing) return;
      node._overlayClosing = false;
      resetOverlayInlineStyles();
      node.classList.add('hidden');
    }

    if (canGsap()) {
      var isMobile = global.innerWidth <= 768;
      if (innerCard) {
        gsap.to(node, {
          opacity: 0,
          duration: isMobile ? 0.2 : 0.18,
          ease: 'power2.in',
          overwrite: 'auto'
        });
        gsap.to(innerCard, isMobile
          ? { opacity: 0, y: 32, duration: 0.2, ease: 'power2.in', overwrite: 'auto', onComplete: finalizeOverlayClose }
          : { opacity: 0, y: 8, scale: 0.98, duration: 0.18, ease: 'power2.in', overwrite: 'auto', onComplete: finalizeOverlayClose }
        );
      } else if (isMobile && node.classList.contains('ptbr-cal-popover')) {
        gsap.to(node, {
          opacity: 0,
          y: 32,
          duration: 0.2,
          ease: 'power2.in',
          overwrite: 'auto',
          onComplete: finalizeOverlayClose
        });
      } else if (node.classList.contains('ptbr-cal-backdrop') || node.classList.contains('sidebar-backdrop')) {
        gsap.to(node, {
          opacity: 0,
          duration: 0.18,
          ease: 'power2.in',
          overwrite: 'auto',
          onComplete: finalizeOverlayClose
        });
      } else {
        gsap.to(node, {
          opacity: 0,
          scale: 0.96,
          y: 4,
          duration: 0.16,
          ease: 'power2.in',
          overwrite: 'auto',
          onComplete: finalizeOverlayClose
        });
      }
      node._overlayCloseTimer = global.setTimeout(finalizeOverlayClose, 260);
      return;
    }

    node._overlayEndHandler = function (ev) {
      if (!ev) return;
      if (ev.target === node || (innerCard && ev.target === innerCard)) {
        finalizeOverlayClose();
      }
    };
    node.addEventListener('transitionend', node._overlayEndHandler);
    node._overlayCloseTimer = global.setTimeout(finalizeOverlayClose, 175);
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

  function cancelSectionAnimation(container) {
    if (!container || !container.classList) return;
    var existingCleanup = activeEnterCleanup.get(container);
    if (typeof existingCleanup === 'function') {
      existingCleanup();
      return;
    }
    if (container._enterTimer) {
      global.clearTimeout(container._enterTimer);
      container._enterTimer = null;
    }
    if (container._enterRaf) {
      cancelRaf(container._enterRaf);
      container._enterRaf = null;
    }
    if (hasGsap()) {
      gsap.killTweensOf(container);
      gsap.set(container, { clearProps: 'willChange,transform,opacity' });
    }
    container.classList.remove('ui-enter', 'content-enter-active', 'content-reveal');
    if (typeof container.querySelectorAll === 'function') {
      container.querySelectorAll('.ui-enter-item, .stagger-enter-item').forEach(function (prevEl) {
        prevEl.classList.remove('ui-enter-item', 'stagger-enter-item');
        prevEl.style.removeProperty('--stagger-delay');
      });
    }
  }

  function markSectionMounted(container) {
    if (container && typeof container === 'object') {
      mountedSections.add(container);
    }
  }

  function guardRouteFirstMount(sectionEl) {
    if (!sectionEl || !sectionEl.classList) return;
    if (sectionEl._vmMountRaf1) {
      cancelRaf(sectionEl._vmMountRaf1);
      sectionEl._vmMountRaf1 = null;
    }
    if (sectionEl._vmMountRaf2) {
      cancelRaf(sectionEl._vmMountRaf2);
      sectionEl._vmMountRaf2 = null;
    }
    sectionEl.classList.add('vm-route-mounting');
    sectionEl._vmMountRaf1 = scheduleRaf(function () {
      sectionEl._vmMountRaf1 = null;
      sectionEl._vmMountRaf2 = scheduleRaf(function () {
        sectionEl._vmMountRaf2 = null;
        sectionEl.classList.remove('vm-route-mounting');
      });
    });
  }

  function animateSectionEnter(container, staggerSelector, options) {
    if (!container || !container.classList) return;
    if (prefersReducedMotion()) return;

    var opts = options || {};
    var source = opts.source || 'nav';

    if (source === 'swr' || source === 'cache') return;
    if (isAgendaProtected(container)) return;

    var now = Date.now();
    var lastAt = lastAnimateAt.get(container) || 0;
    if (!opts.interrupt && lastAt && (now - lastAt) < 250) {
      return;
    }

    var navKey = String(opts.navKey || ('epoch:' + navEpoch));
    var prevState = animatedByContainer.get(container);
    if (source !== 'skeleton' && !opts.force && !opts.interrupt && prevState && prevState.navKey === navKey) {
      return;
    }

    cancelSectionAnimation(container);
    animatedByContainer.set(container, { navKey: navKey, at: now });
    lastAnimateAt.set(container, now);

    var targetItems = [];
    var isTimelineContainer =
      container.id === 'agenda-week-pane' ||
      container.id === 'agenda-day-pane' ||
      container.id === 'week-grid' ||
      container.id === 'day-appts-list' ||
      container.id === 'tab-new-appointment' ||
      container.id === 'tab-availability' ||
      container.id === 'tab-settings' ||
      container.id === 'weekly-editor';

    // Atomic single-surface crossfade: only allow stagger if explicitly requested by caller
    var allowStagger = opts.allowStagger === true;

    if (staggerSelector && allowStagger && !isTimelineContainer && typeof container.querySelectorAll === 'function') {
      var rawItems = container.querySelectorAll(staggerSelector);
      for (var i = 0; i < rawItems.length && targetItems.length < 4; i += 1) {
        var cand = rawItems[i];
        if (cand && !cand.classList.contains('hidden')) {
          targetItems.push(cand);
        }
      }
    }

    mountedSections.add(container);

    var finalized = false;
    var endTarget = targetItems.length > 0 ? targetItems[targetItems.length - 1] : container;
    var fallbackMs = targetItems.length > 0 ? (150 + targetItems.length * 18 + 60) : 200;

    function cleanup() {
      if (finalized) return;
      finalized = true;
      if (container._enterTimer) {
        global.clearTimeout(container._enterTimer);
        container._enterTimer = null;
      }
      if (endTarget && endTarget.removeEventListener) {
        endTarget.removeEventListener('animationend', onAnimEnd);
      }
      if (activeEnterCleanup.get(container) === cleanup) {
        activeEnterCleanup.delete(container);
      }
      if (container._enterRaf) {
        cancelRaf(container._enterRaf);
        container._enterRaf = null;
      }
      if (hasGsap()) {
        gsap.set(container, { clearProps: 'willChange,transform,opacity' });
      } else if (container.style) {
        container.style.removeProperty('will-change');
      }
      container.classList.remove('ui-enter', 'content-enter-active', 'content-reveal');
      for (var k = 0; k < targetItems.length; k += 1) {
        targetItems[k].classList.remove('ui-enter-item', 'stagger-enter-item');
        targetItems[k].style.removeProperty('--stagger-delay');
      }
    }

    function onAnimEnd(ev) {
      if (ev && ev.target === endTarget) {
        cleanup();
      }
    }

    activeEnterCleanup.set(container, cleanup);

    if (canGsap()) {
      if (targetItems.length > 0) {
        gsap.fromTo(
          targetItems,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            duration: 0.22,
            ease: 'power2.out',
            stagger: 0.03,
            overwrite: 'auto',
            clearProps: 'willChange,transform,opacity',
            onComplete: cleanup
          }
        );
      } else {
        // GPU-light tab crossfade: wait 1 rAF after display/DOM swap, then animate opacity only (zero layout/y repaint lag)
        if (container.style) {
          container.style.opacity = '0';
          container.style.willChange = 'opacity';
        }
        container._enterRaf = scheduleRaf(function () {
          container._enterRaf = null;
          if (finalized) return;
          gsap.fromTo(
            container,
            { opacity: 0 },
            {
              opacity: 1,
              duration: 0.18,
              ease: 'power2.out',
              force3D: true,
              overwrite: 'auto',
              clearProps: 'willChange,transform,opacity',
              onComplete: cleanup
            }
          );
        });
      }
      container._enterTimer = global.setTimeout(cleanup, 340);
      return;
    }

    // Trigger synchronously after reflow to prevent a static flash before entry
    void container.offsetWidth;
    if (targetItems.length > 0) {
      for (var j = 0; j < targetItems.length; j += 1) {
        targetItems[j].style.setProperty('--stagger-delay', (j * 18) + 'ms');
        targetItems[j].classList.add('ui-enter-item');
      }
    } else {
      container.classList.add('ui-enter');
    }

    if (endTarget && endTarget.addEventListener) {
      endTarget.addEventListener('animationend', onAnimEnd);
    }
    container._enterTimer = global.setTimeout(cleanup, fallbackMs);
  }

  /* ---------- Smart Delayed Skeleton (150ms default — never paints on RAM cache or fast responses) ---------- */
  function scheduleSkeleton(container, renderFn, delayMs) {
    var waitMs = typeof delayMs === 'number' && delayMs >= 0 ? delayMs : 150;
    var cancelled = false;
    var shownAt = 0;
    var timer = null;

    if (container && pendingSkeletonTimers.has(container)) {
      var prevHandle = pendingSkeletonTimers.get(container);
      if (prevHandle && typeof prevHandle.cancel === 'function') {
        prevHandle.cancel();
      }
    }

    function cancel() {
      cancelled = true;
      if (timer) {
        global.clearTimeout(timer);
        timer = null;
      }
      if (container && pendingSkeletonTimers.get(container) === handle) {
        pendingSkeletonTimers.delete(container);
      }
    }

    function wasShown() {
      return shownAt > 0;
    }

    function waitMinDisplay(minMs) {
      var floorMs = typeof minMs === 'number' ? minMs : 200;
      if (!shownAt || prefersReducedMotion()) {
        return Promise.resolve();
      }
      var remaining = floorMs - (Date.now() - shownAt);
      if (remaining <= 0) {
        return Promise.resolve();
      }
      return new Promise(function (resolve) {
        global.setTimeout(resolve, remaining);
      });
    }

    var handle = {
      cancel: cancel,
      wasShown: wasShown,
      waitMinDisplay: waitMinDisplay
    };

    if (typeof renderFn === 'function') {
      if (container) {
        pendingSkeletonTimers.set(container, handle);
      }
      timer = global.setTimeout(function () {
        timer = null;
        if (cancelled) return;
        shownAt = Date.now();
        if (container && pendingSkeletonTimers.get(container) === handle) {
          pendingSkeletonTimers.delete(container);
        }
        renderFn();
      }, waitMs);
    }

    return handle;
  }

  /* ---------- Smooth Row/Card Collapse & Insert (animateRemove / animateInsert) ---------- */
  function collapseAndRemove(node, options) {
    if (!node || !node.classList) return Promise.resolve();
    var opts = options || {};
    var keepInDom = Boolean(opts.keepInDom);
    if (prefersReducedMotion()) {
      if (!keepInDom && node.parentNode) node.parentNode.removeChild(node);
      return Promise.resolve();
    }
    var rect = typeof node.getBoundingClientRect === 'function' ? node.getBoundingClientRect() : null;
    var startHeight = rect && rect.height > 0 ? Math.ceil(rect.height) : 0;
    if (canGsap()) {
      node.style.overflow = 'hidden';
      node.style.height = (startHeight > 0 ? startHeight : 80) + 'px';
      return new Promise(function (resolve) {
        gsap.to(node, {
          height: 0,
          opacity: 0,
          y: -4,
          marginTop: 0,
          marginBottom: 0,
          paddingTop: 0,
          paddingBottom: 0,
          borderWidth: 0,
          duration: 0.26,
          ease: 'power2.inOut',
          overwrite: 'auto',
          onComplete: function () {
            if (!keepInDom && node.parentNode) {
              node.parentNode.removeChild(node);
            }
            resolve();
          }
        });
      });
    }
    node.style.maxHeight = (startHeight > 0 ? startHeight : 140) + 'px';
    node.style.opacity = '1';
    node.style.transform = 'translateY(0) scale(1)';
    node.classList.add('vm-row-collapsing');
    void node.offsetHeight;
    return new Promise(function (resolve) {
      scheduleRaf(function () {
        node.style.opacity = '0';
        node.style.transform = 'translateY(-4px) scale(0.985)';
        node.style.maxHeight = '0px';
        node.style.marginTop = '0px';
        node.style.marginBottom = '0px';
        node.style.paddingTop = '0px';
        node.style.paddingBottom = '0px';
        node.style.borderWidth = '0px';
        global.setTimeout(function () {
          if (!keepInDom && node.parentNode) {
            node.parentNode.removeChild(node);
          }
          resolve();
        }, 215);
      });
    });
  }

  function animateRemove(node, options) {
    return collapseAndRemove(node, options);
  }

  function animateInsert(node, options) {
    if (!node || !node.classList) return Promise.resolve();
    if (prefersReducedMotion()) return Promise.resolve();
    var opts = options || {};
    var useHeight = opts.animateHeight !== false;
    var targetH = useHeight && typeof node.scrollHeight === 'number' ? node.scrollHeight : 0;

    if (!useHeight || targetH <= 0) {
      if (canGsap()) {
        return new Promise(function (resolve) {
          gsap.fromTo(
            node,
            { opacity: 0, y: 8 },
            {
              opacity: 1,
              y: 0,
              duration: 0.28,
              ease: 'power3.out',
              overwrite: 'auto',
              clearProps: 'transform,opacity',
              onComplete: resolve
            }
          );
        });
      }
      node.classList.remove('vm-item-enter');
      void node.offsetWidth;
      node.classList.add('vm-item-enter');
      return new Promise(function (resolve) {
        global.setTimeout(function () {
          node.classList.remove('vm-item-enter');
          resolve();
        }, 260);
      });
    }

    if (canGsap()) {
      node.style.overflow = 'hidden';
      return new Promise(function (resolve) {
        gsap.fromTo(
          node,
          { height: 0, opacity: 0, y: -6 },
          {
            height: targetH,
            opacity: 1,
            y: 0,
            duration: 0.28,
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'height,overflow,transform,opacity',
            onComplete: resolve
          }
        );
      });
    }

    node.classList.add('vm-item-inserting');
    node.style.maxHeight = '0px';
    node.style.opacity = '0';
    node.style.transform = 'translateY(-6px) scale(0.985)';
    void node.offsetHeight;

    return new Promise(function (resolve) {
      scheduleRaf(function () {
        node.style.maxHeight = Math.ceil(targetH + 8) + 'px';
        node.style.opacity = '1';
        node.style.transform = 'translateY(0) scale(1)';
        global.setTimeout(function () {
          node.classList.remove('vm-item-inserting');
          node.style.removeProperty('max-height');
          node.style.removeProperty('opacity');
          node.style.removeProperty('transform');
          resolve();
        }, 250);
      });
    });
  }

  /* ---------- Lightweight CSP-safe WAAPI Auto-Animate for Small Dynamic Lists ---------- */
  function autoAnimateList(container, options) {
    if (!container || typeof global.MutationObserver !== 'function') return null;
    if (autoAnimatedContainers.has(container)) return autoAnimatedContainers.get(container);
    var opts = options || {};
    var itemSelector = opts.itemSelector || '';
    var maxBatch = typeof opts.maxBatch === 'number' ? opts.maxBatch : 3;
    var durationMs = typeof opts.durationMs === 'number' ? opts.durationMs : 185;

    var observer = new global.MutationObserver(function (mutations) {
      if (prefersReducedMotion()) return;
      var rootEl = document.documentElement;
      if (rootEl && rootEl.classList.contains('vm-booting')) return;
      if (container.closest && container.closest('.vm-route-mounting')) return;

      var added = [];
      for (var i = 0; i < mutations.length; i += 1) {
        var mut = mutations[i];
        if (!mut || mut.type !== 'childList' || !mut.addedNodes) continue;
        for (var j = 0; j < mut.addedNodes.length; j += 1) {
          var node = mut.addedNodes[j];
          if (!node || node.nodeType !== 1) continue;
          if (itemSelector && node.matches && !node.matches(itemSelector)) continue;
          if (node.classList && (node.classList.contains('vm-item-inserting') || node.classList.contains('vm-item-enter'))) continue;
          added.push(node);
        }
      }

      if (added.length === 0 || added.length > maxBatch) return;
      if (canGsap()) {
        gsap.fromTo(
          added,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            duration: 0.28,
            ease: 'power3.out',
            stagger: 0.03,
            overwrite: 'auto',
            clearProps: 'transform,opacity'
          }
        );
        return;
      }
      added.forEach(function (el) {
        if (typeof el.animate === 'function') {
          try {
            el.animate(
              [
                { opacity: 0, transform: 'translateY(4px)' },
                { opacity: 1, transform: 'translateY(0)' }
              ],
              { duration: durationMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          } catch (_err) {
            // fallback gracefully
          }
        }
      });
    });

    observer.observe(container, { childList: true });
    var ctrl = {
      destroy: function () {
        observer.disconnect();
        autoAnimatedContainers.delete(container);
      }
    };
    autoAnimatedContainers.set(container, ctrl);
    return ctrl;
  }

  /* ---------- Field Validation Shake (240ms horizontal micro-shake) ---------- */
  function shakeField(fieldEl) {
    if (!fieldEl || !fieldEl.classList) return;
    var prev = shakeTimers.get(fieldEl);
    if (prev) {
      global.clearTimeout(prev);
      shakeTimers.delete(fieldEl);
    }
    fieldEl.classList.remove('vm-field-shake');
    if (prefersReducedMotion()) return;
    void fieldEl.offsetWidth;
    fieldEl.classList.add('vm-field-shake');
    var clearShake = function () {
      fieldEl.classList.remove('vm-field-shake');
      var t = shakeTimers.get(fieldEl);
      if (t) {
        global.clearTimeout(t);
        shakeTimers.delete(fieldEl);
      }
      fieldEl.removeEventListener('input', clearShake);
      fieldEl.removeEventListener('change', clearShake);
    };
    fieldEl.addEventListener('input', clearShake, { once: true });
    fieldEl.addEventListener('change', clearShake, { once: true });
    var timer = global.setTimeout(clearShake, 420);
    shakeTimers.set(fieldEl, timer);
  }

  /* ---------- Badge Spring Bump (Pedidos counter update) ---------- */
  function bumpBadge(badgeEl) {
    if (!badgeEl || !badgeEl.classList || prefersReducedMotion()) return;
    if (canGsap()) {
      gsap.killTweensOf(badgeEl);
      gsap.fromTo(
        badgeEl,
        { scale: 0.92 },
        {
          scale: 1.16,
          duration: 0.16,
          ease: 'power2.out',
          overwrite: 'auto',
          onComplete: function () {
            gsap.to(badgeEl, {
              scale: 1,
              duration: 0.22,
              ease: 'back.out(1.8)',
              overwrite: 'auto',
              clearProps: 'transform'
            });
          }
        }
      );
      return;
    }
    var prev = badgeBumpTimers.get(badgeEl);
    if (prev) {
      global.clearTimeout(prev);
      badgeBumpTimers.delete(badgeEl);
    }
    badgeEl.classList.remove('vm-badge-bump');
    void badgeEl.offsetWidth;
    badgeEl.classList.add('vm-badge-bump');
    var timer = global.setTimeout(function () {
      badgeEl.classList.remove('vm-badge-bump');
      badgeBumpTimers.delete(badgeEl);
    }, 320);
    badgeBumpTimers.set(badgeEl, timer);
  }

  /* ---------- Directional Period/Month Swap (Agenda & Datepicker < / >) & Drill (Pacientes Lista <-> Ficha) ---------- */
  function animateDirectionalSwap(container, direction) {
    if (!container || !container.classList) return;
    if (prefersReducedMotion()) return;
    if (isAgendaProtected(container)) return;
    var cls = direction === 'prev' ? 'vm-dir-prev' : 'vm-dir-next';
    if (container._vmDirTimer) {
      global.clearTimeout(container._vmDirTimer);
      container._vmDirTimer = null;
    }
    container.classList.remove('vm-dir-prev', 'vm-dir-next', 'vm-drill-forward', 'vm-drill-back');
    void container.offsetWidth;
    container.classList.add(cls);
    container._vmDirTimer = global.setTimeout(function () {
      container.classList.remove('vm-dir-prev', 'vm-dir-next');
      container._vmDirTimer = null;
    }, 220);
  }

  function animateDirectionalDrill(container, direction) {
    if (!container || !container.classList) return;
    if (prefersReducedMotion()) return;
    var cls = direction === 'back' ? 'vm-drill-back' : 'vm-drill-forward';
    if (container._vmDirTimer) {
      global.clearTimeout(container._vmDirTimer);
      container._vmDirTimer = null;
    }
    container.classList.remove('ui-enter', 'vm-dir-prev', 'vm-dir-next', 'vm-drill-forward', 'vm-drill-back');
    void container.offsetWidth;
    container.classList.add(cls);
    container._vmDirTimer = global.setTimeout(function () {
      container.classList.remove('vm-drill-forward', 'vm-drill-back');
      container._vmDirTimer = null;
    }, 260);
  }

  /* ---------- Animated SVG Icons (Zero Emojis) ---------- */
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

  function createToastStatusIcon(kind) {
    if (kind === 'ok') {
      return createAnimatedCheckSvg();
    }
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '17');
    svg.setAttribute('height', '17');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', kind === 'warn' ? '#fbbf24' : '#f87171');
    svg.setAttribute('stroke-width', '1.85');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.flex = '0 0 17px';

    var circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', '10');
    circle.setAttribute('cy', '10');
    circle.setAttribute('r', '8.25');

    var line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', '10');
    line.setAttribute('y1', '6.2');
    line.setAttribute('x2', '10');
    line.setAttribute('y2', '10.6');

    var dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', '10');
    dot.setAttribute('cy', '13.6');
    dot.setAttribute('r', '0.75');
    dot.setAttribute('fill', kind === 'warn' ? '#fbbf24' : '#f87171');
    dot.setAttribute('stroke', 'none');

    svg.appendChild(circle);
    svg.appendChild(line);
    svg.appendChild(dot);
    return svg;
  }

  function createCloseIconSvg() {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', 'M5 5L15 15M15 5L5 15');
    svg.appendChild(p);
    return svg;
  }

  /* ---------- Stackable Floating Toasts (max 3 visible, pause on hover, zero page shift) ---------- */
  function ensureToastStack() {
    if (toastStackEl && toastStackEl.parentNode) return toastStackEl;
    toastStackEl = document.createElement('div');
    toastStackEl.id = 'vm-toast-stack';
    toastStackEl.className = 'vm-toast-stack';
    toastStackEl.setAttribute('role', 'region');
    toastStackEl.setAttribute('aria-label', 'Notificações');
    toastStackEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastStackEl);
    return toastStackEl;
  }

  function dismissToastEntry(entry, immediate) {
    if (!entry || entry.closed) return;
    entry.closed = true;
    if (entry.timer) {
      global.clearTimeout(entry.timer);
      entry.timer = null;
    }
    var idx = activeToasts.indexOf(entry);
    if (idx !== -1) activeToasts.splice(idx, 1);

    var node = entry.node;
    if (!node || !node.parentNode) return;
    if (immediate || prefersReducedMotion()) {
      node.parentNode.removeChild(node);
      return;
    }
    node.classList.remove('is-open');
    node.classList.add('is-leaving');
    if (canGsap()) {
      gsap.to(node, {
        opacity: 0,
        y: -8,
        scale: 0.97,
        duration: 0.2,
        ease: 'power2.in',
        overwrite: 'auto',
        onComplete: function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }
      });
      return;
    }
    global.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 160);
  }

  function showToast(msg, kind, options) {
    var text = String(msg || '').trim();
    if (!text) return null;
    var stack = ensureToastStack();
    var normalizedKind = kind === 'ok' ? 'ok' : (kind === 'warn' ? 'warn' : 'error');
    var opts = options || {};
    var durationMs = typeof opts.durationMs === 'number'
      ? opts.durationMs
      : (normalizedKind === 'ok' ? 4200 : (normalizedKind === 'warn' ? 5500 : 6500));

    // Cap visible stack at 3 toasts
    while (activeToasts.length >= 3) {
      dismissToastEntry(activeToasts[0], false);
    }

    var toast = document.createElement('div');
    toast.className = 'vm-toast vm-toast-' + normalizedKind;
    toast.setAttribute('role', normalizedKind === 'error' ? 'alert' : 'status');

    toast.appendChild(createToastStatusIcon(normalizedKind));

    var msgSpan = document.createElement('span');
    msgSpan.className = 'vm-toast-msg';
    msgSpan.textContent = text;
    toast.appendChild(msgSpan);

    var actionBtn = null;
    if (opts.actionLabel && typeof opts.onAction === 'function') {
      actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'vm-toast-action';
      actionBtn.textContent = String(opts.actionLabel);
      toast.appendChild(actionBtn);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'vm-toast-close';
    closeBtn.setAttribute('aria-label', 'Fechar notificação');
    closeBtn.appendChild(createCloseIconSvg());
    toast.appendChild(closeBtn);

    var entry = {
      node: toast,
      timer: null,
      remainingMs: durationMs,
      startedAt: 0,
      closed: false
    };

    function startTimer() {
      if (entry.closed || entry.remainingMs <= 0) return;
      entry.startedAt = Date.now();
      entry.timer = global.setTimeout(function () {
        dismissToastEntry(entry, false);
      }, entry.remainingMs);
    }

    function pauseTimer() {
      if (!entry.timer) return;
      global.clearTimeout(entry.timer);
      entry.timer = null;
      var elapsed = Date.now() - entry.startedAt;
      entry.remainingMs = Math.max(800, entry.remainingMs - elapsed);
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', function () {
        dismissToastEntry(entry, false);
        opts.onAction();
      });
    }
    closeBtn.addEventListener('click', function () {
      dismissToastEntry(entry, false);
    });
    toast.addEventListener('mouseenter', pauseTimer);
    toast.addEventListener('mouseleave', startTimer);
    toast.addEventListener('focusin', pauseTimer);
    toast.addEventListener('focusout', function (ev) {
      if (!ev.relatedTarget || !toast.contains(ev.relatedTarget)) {
        startTimer();
      }
    });

    stack.appendChild(toast);
    activeToasts.push(entry);

    if (prefersReducedMotion()) {
      toast.classList.add('is-open');
    } else if (canGsap()) {
      toast.classList.add('is-open');
      gsap.fromTo(
        toast,
        { opacity: 0, y: 12, scale: 0.97 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.28,
          ease: 'power3.out',
          overwrite: 'auto',
          clearProps: 'transform'
        }
      );
    } else {
      scheduleRaf(function () {
        scheduleRaf(function () {
          if (!entry.closed) toast.classList.add('is-open');
        });
      });
    }

    startTimer();
    return entry;
  }

  function showAlert(node, msg, kind) {
    // Keep legacy #global-alert cleanly hidden so layout never shifts; render floating toast instead.
    if (node && node.classList) {
      var prevTimer = alertHideTimers.get(node);
      if (prevTimer) {
        global.clearTimeout(prevTimer);
        alertHideTimers.delete(node);
      }
      node.textContent = '';
      node.className = 'alert';
    }
    if (!msg) return;
    showToast(msg, kind);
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
    box.setAttribute('aria-live', 'polite');
    box.setAttribute('role', kind === 'ok' ? 'status' : 'alert');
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

  /* ---------- Copy Button Checkmark Feedback (1600ms, stable minWidth) ---------- */
  function createCopyCheckSvg() {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'vm-copy-check');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M4.5 10.5L8.2 14.2L15.6 6.4');
    svg.appendChild(path);
    return svg;
  }

  function flashCopied(btn, copiedText, defaultText, durationMs) {
    if (!btn || !btn.classList) return;
    var prev = copyButtonState.get(btn);
    if (prev && prev.timer) {
      global.clearTimeout(prev.timer);
    }

    var stateObj = prev;
    if (!stateObj) {
      var rect = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
      var savedNodes = [];
      for (var i = 0; i < btn.childNodes.length; i += 1) {
        savedNodes.push(btn.childNodes[i].cloneNode(true));
      }
      stateObj = {
        prevMinWidth: btn.style.minWidth || '',
        savedNodes: savedNodes,
        fallbackText: defaultText || btn.textContent || 'Copiar',
        timer: null
      };
      if (rect && rect.width > 0) {
        btn.style.minWidth = Math.ceil(rect.width) + 'px';
      }
      copyButtonState.set(btn, stateObj);
    }

    btn.textContent = '';
    btn.appendChild(createCopyCheckSvg());
    var lbl = document.createElement('span');
    lbl.textContent = String(copiedText || 'Copiado');
    btn.appendChild(lbl);
    btn.classList.add('is-copied');

    stateObj.timer = global.setTimeout(function () {
      btn.classList.remove('is-copied');
      btn.style.minWidth = stateObj.prevMinWidth;
      btn.textContent = '';
      if (stateObj.savedNodes && stateObj.savedNodes.length > 0) {
        stateObj.savedNodes.forEach(function (n) {
          btn.appendChild(n);
        });
      } else {
        btn.textContent = stateObj.fallbackText;
      }
      copyButtonState.delete(btn);
    }, typeof durationMs === 'number' ? durationMs : 1600);
  }

  /* ---------- Targeted Update Pulse (500ms subtle green highlight) ---------- */
  function pulseUpdated(el) {
    if (!el || !el.classList || prefersReducedMotion()) return;
    var prevTimer = pulseTimers.get(el);
    if (prevTimer) {
      global.clearTimeout(prevTimer);
      pulseTimers.delete(el);
    }
    el.classList.remove('vm-pulse-updated');
    void el.offsetWidth;
    el.classList.add('vm-pulse-updated');
    var timer = global.setTimeout(function () {
      el.classList.remove('vm-pulse-updated');
      pulseTimers.delete(el);
    }, 540);
    pulseTimers.set(el, timer);
  }

  /* ---------- Desktop Sidebar Mini Tooltips (fixed layer, never clipped by overflow) ---------- */
  function ensureSidebarTooltip() {
    if (sidebarTooltipEl && sidebarTooltipEl.parentNode) return sidebarTooltipEl;
    sidebarTooltipEl = document.createElement('div');
    sidebarTooltipEl.id = 'vm-sidebar-tooltip';
    sidebarTooltipEl.className = 'vm-sidebar-tooltip';
    sidebarTooltipEl.setAttribute('role', 'tooltip');
    sidebarTooltipEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(sidebarTooltipEl);
    return sidebarTooltipEl;
  }

  function hideSidebarTooltip() {
    sidebarTooltipTarget = null;
    if (!sidebarTooltipEl) return;
    sidebarTooltipEl.classList.remove('is-open');
    sidebarTooltipEl.setAttribute('aria-hidden', 'true');
  }

  function showSidebarTooltip(targetEl) {
    if (!targetEl || global.innerWidth <= 860) {
      hideSidebarTooltip();
      return;
    }
    var shell = document.querySelector('.shell');
    if (!shell || !shell.classList.contains('sidebar-mini')) {
      hideSidebarTooltip();
      return;
    }

    var labelNode = targetEl.querySelector('.nav-label');
    var text = targetEl.getAttribute('data-vm-tooltip') ||
      (labelNode && labelNode.textContent ? labelNode.textContent.trim() : '') ||
      targetEl.getAttribute('aria-label') ||
      targetEl.getAttribute('title') ||
      '';
    if (!text) {
      hideSidebarTooltip();
      return;
    }

    // Suppress native browser title tooltip while mini tooltip is shown
    if (targetEl.hasAttribute('title')) {
      targetEl.setAttribute('data-vm-tooltip', targetEl.getAttribute('title') || text);
      targetEl.removeAttribute('title');
    }

    var tip = ensureSidebarTooltip();
    sidebarTooltipTarget = targetEl;
    tip.textContent = text;
    tip.setAttribute('aria-hidden', 'false');

    var rect = targetEl.getBoundingClientRect();
    var tipH = tip.offsetHeight || 28;
    var tipW = tip.offsetWidth || 100;
    var top = Math.round(Math.max(8, Math.min(global.innerHeight - tipH - 8, rect.top + (rect.height - tipH) / 2)));
    var left = Math.round(Math.min(global.innerWidth - tipW - 12, rect.right + 10));
    tip.style.top = top + 'px';
    tip.style.left = left + 'px';
    tip.classList.add('is-open');
  }

  function initSidebarTooltips() {
    if (sidebarTooltipBound) return;
    var sidebar = document.querySelector('.sidebar');
    if (!sidebar) return;
    sidebarTooltipBound = true;

    function findSidebarTrigger(node) {
      if (!node || typeof node.closest !== 'function') return null;
      var item = node.closest('.nav-item, .sidebar-collapse-btn');
      return item && sidebar.contains(item) ? item : null;
    }

    sidebar.addEventListener('pointerover', function (ev) {
      if (!supportsHoverPointer()) return;
      if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return;
      var trigger = findSidebarTrigger(ev.target);
      if (trigger && trigger !== sidebarTooltipTarget) {
        showSidebarTooltip(trigger);
      }
    });

    sidebar.addEventListener('pointerout', function (ev) {
      if (!sidebarTooltipTarget) return;
      var nextTrigger = findSidebarTrigger(ev.relatedTarget);
      if (nextTrigger !== sidebarTooltipTarget) {
        hideSidebarTooltip();
      }
    });

    sidebar.addEventListener('focusin', function (ev) {
      var trigger = findSidebarTrigger(ev.target);
      if (trigger) showSidebarTooltip(trigger);
    });

    sidebar.addEventListener('focusout', function (ev) {
      if (!ev.relatedTarget || !sidebar.contains(ev.relatedTarget)) {
        hideSidebarTooltip();
      }
    });

    sidebar.addEventListener('click', hideSidebarTooltip);
    sidebar.addEventListener('scroll', hideSidebarTooltip, { passive: true });
    global.addEventListener('resize', hideSidebarTooltip, { passive: true });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') hideSidebarTooltip();
    });
  }

  /* ---------- Sticky Header Scroll Depth ---------- */
  function initStickyDepthObservers() {
    if (stickyDepthBound) return;
    stickyDepthBound = true;

    var rafPending = false;
    function syncWindowSticky() {
      rafPending = false;
      var topbar = document.querySelector('.topbar');
      if (topbar) {
        topbar.classList.toggle('is-stuck', (global.scrollY || 0) > 6);
      }
    }

    global.addEventListener('scroll', function () {
      if (rafPending) return;
      rafPending = true;
      scheduleRaf(syncWindowSticky);
    }, { passive: true });

    document.addEventListener('scroll', function (ev) {
      var target = ev.target;
      if (!target || !target.classList) return;
      if (target.classList.contains('timeline-wrap')) {
        var head = target.querySelector('.timeline-head');
        if (head) head.classList.toggle('is-stuck', target.scrollTop > 4);
      } else if (target.classList.contains('patients-table-wrap')) {
        var thead = target.querySelector('thead');
        if (thead) thead.classList.toggle('is-stuck', target.scrollTop > 4);
      }
    }, { passive: true, capture: true });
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

    var toParsed = parseMetricText(targetStr);
    var prevRecord = lastMetricValues.get(node);
    lastMetricValues.set(node, {
      kind: toParsed ? toParsed.kind : null,
      value: toParsed ? toParsed.value : null,
      text: targetStr
    });

    // Never count up from SSR placeholder 0 on cold load or when the value did not genuinely change
    if (
      !prevRecord ||
      prefersReducedMotion() ||
      !toParsed ||
      prevRecord.kind !== toParsed.kind ||
      prevRecord.value === toParsed.value
    ) {
      node.textContent = targetStr;
      return;
    }

    var duration = 220;
    var startTime = null;
    var startVal = prevRecord.value;
    var delta = toParsed.value - startVal;

    function step(ts) {
      if (startTime === null) startTime = ts;
      var elapsed = ts - startTime;
      var t = Math.min(1, Math.max(0, elapsed / duration));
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

  /* ---------- Button Action Morph (Spinner SVG -> Checkmark SVG -> Clean Return, stable width) ---------- */
  function createBtnSpinnerSvg() {
    var wrap = document.createElement('span');
    wrap.className = 'vm-btn-spinner';
    wrap.setAttribute('aria-hidden', 'true');
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    var track = document.createElementNS(SVG_NS, 'circle');
    track.setAttribute('cx', '10');
    track.setAttribute('cy', '10');
    track.setAttribute('r', '7.2');
    track.setAttribute('stroke', 'currentColor');
    track.setAttribute('stroke-width', '2.1');
    track.setAttribute('opacity', '0.24');
    var arc = document.createElementNS(SVG_NS, 'circle');
    arc.setAttribute('class', 'vm-ring-arc');
    arc.setAttribute('cx', '10');
    arc.setAttribute('cy', '10');
    arc.setAttribute('r', '7.2');
    arc.setAttribute('stroke', 'currentColor');
    arc.setAttribute('stroke-width', '2.2');
    arc.setAttribute('stroke-linecap', 'round');
    svg.appendChild(track);
    svg.appendChild(arc);
    wrap.appendChild(svg);
    return wrap;
  }

  function createBtnDoneCheckSvg() {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'vm-btn-done-check');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M4.5 10.5L8.2 14.2L15.6 6.4');
    svg.appendChild(path);
    return svg;
  }

  function flashButtonSuccess(btn, doneLabel, durationMs) {
    if (!btn || !btn.classList) return;
    var prevDone = doneButtonTimers.get(btn);
    if (prevDone && prevDone.timer) {
      global.clearTimeout(prevDone.timer);
    }
    var savedNodes = prevDone && prevDone.savedNodes ? prevDone.savedNodes : [];
    var prevMinWidth = prevDone ? prevDone.prevMinWidth : (btn.style.minWidth || '');
    if (savedNodes.length === 0) {
      var rect = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
      if (rect && rect.width > 0 && !btn.style.minWidth) {
        btn.style.minWidth = Math.ceil(rect.width) + 'px';
      }
      for (var i = 0; i < btn.childNodes.length; i += 1) {
        savedNodes.push(btn.childNodes[i].cloneNode(true));
      }
    }

    btn.textContent = '';
    btn.appendChild(createBtnDoneCheckSvg());
    var lbl = document.createElement('span');
    lbl.textContent = String(doneLabel || 'Salvo');
    btn.appendChild(lbl);
    btn.classList.add('is-action-done');

    var timer = global.setTimeout(function () {
      btn.classList.remove('is-action-done');
      btn.style.minWidth = prevMinWidth;
      btn.textContent = '';
      savedNodes.forEach(function (n) {
        btn.appendChild(n);
      });
      doneButtonTimers.delete(btn);
    }, typeof durationMs === 'number' ? durationMs : 1150);

    doneButtonTimers.set(btn, {
      timer: timer,
      savedNodes: savedNodes,
      prevMinWidth: prevMinWidth
    });
  }

  function setButtonBusy(btn, busy, loadingLabel, options) {
    if (!btn || !btn.classList) return;
    var opts = options || {};
    var pendingDone = doneButtonTimers.get(btn);
    if (busy && pendingDone) {
      global.clearTimeout(pendingDone.timer);
      btn.classList.remove('is-action-done');
      btn.textContent = '';
      pendingDone.savedNodes.forEach(function (n) { btn.appendChild(n); });
      btn.style.minWidth = pendingDone.prevMinWidth;
      doneButtonTimers.delete(btn);
    }

    if (busy) {
      var rect = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
      if (!busyButtonState.has(btn)) {
        var savedNodes = [];
        for (var i = 0; i < btn.childNodes.length; i += 1) {
          savedNodes.push(btn.childNodes[i].cloneNode(true));
        }
        busyButtonState.set(btn, {
          prevMinWidth: btn.style.minWidth || '',
          prevText: btn.textContent,
          savedNodes: savedNodes,
          replacedText: Boolean(loadingLabel)
        });
        if (rect && rect.width > 0) {
          btn.style.minWidth = Math.ceil(rect.width) + 'px';
        }
      } else if (loadingLabel) {
        busyButtonState.get(btn).replacedText = true;
      }
      btn.setAttribute('aria-busy', 'true');
      btn.disabled = true;
      if (loadingLabel) {
        btn.textContent = '';
        btn.appendChild(createBtnSpinnerSvg());
        var lbl = document.createElement('span');
        lbl.textContent = String(loadingLabel);
        btn.appendChild(lbl);
      } else if (!btn.querySelector('.vm-btn-spinner')) {
        btn.insertBefore(createBtnSpinnerSvg(), btn.firstChild);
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
      btn.textContent = '';
      if (saved.savedNodes && saved.savedNodes.length > 0) {
        saved.savedNodes.forEach(function (n) {
          btn.appendChild(n);
        });
      } else if (saved.prevText != null) {
        btn.textContent = saved.prevText;
      }
      btn.style.minWidth = saved.prevMinWidth;
      busyButtonState.delete(btn);
    }
    if (opts.successLabel) {
      flashButtonSuccess(btn, opts.successLabel, opts.successDurationMs || 1150);
    }
  }

  function subscribeFontsReady() {
    if (fontsReadySubscribed) return;
    if (!document.fonts || !document.fonts.ready || typeof document.fonts.ready.then !== 'function') {
      return;
    }
    fontsReadySubscribed = true;
    document.fonts.ready.then(function () {
      syncSegmentedControls(true);
      syncNavIndicators(true);
    }).catch(function () {});
  }

  /* ---------- Unified Refresh Button Feedback (360deg GSAP + Checkmark + Content Breath) ---------- */
  function runRefreshButtonFeedback(btn, asyncTask, targetContainer) {
    if (typeof asyncTask !== 'function') return Promise.resolve(false);
    if (!btn || !btn.classList) {
      return Promise.resolve().then(asyncTask);
    }

    var existing = refreshButtonState.get(btn);
    if (existing && existing.running) {
      return existing.promise;
    }

    // Cancel any previous done-state restore cleanly so we snapshot original nodes
    if (existing && existing.doneTimer) {
      global.clearTimeout(existing.doneTimer);
      btn.classList.remove('is-refresh-done');
      if (existing.savedNodes && existing.savedNodes.length > 0) {
        btn.textContent = '';
        existing.savedNodes.forEach(function (n) { btn.appendChild(n); });
      }
      btn.style.minWidth = existing.prevMinWidth || '';
      refreshButtonState.delete(btn);
    }

    var rect = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
    var prevMinWidth = btn.style.minWidth || '';
    var savedNodes = [];
    for (var i = 0; i < btn.childNodes.length; i += 1) {
      savedNodes.push(btn.childNodes[i].cloneNode(true));
    }
    var hasTextLabel = String(btn.textContent || '').trim().length > 0;
    if (rect && rect.width > 0 && !btn.style.minWidth) {
      btn.style.minWidth = Math.ceil(rect.width) + 'px';
    }

    var iconEl = btn.querySelector('.vm-refresh-icon, .ai-brief-refresh-icon, svg');
    btn.classList.add('is-vm-refreshing');
    if (iconEl) iconEl.classList.add('is-vm-rotating');

    var stateObj = {
      running: true,
      doneTimer: null,
      savedNodes: savedNodes,
      prevMinWidth: prevMinWidth,
      promise: null
    };
    refreshButtonState.set(btn, stateObj);

    var taskDone = false;
    var taskFailed = false;
    var taskResult = undefined;
    var minSpinDone = false;

    function restoreOriginal() {
      btn.classList.remove('is-vm-refreshing', 'is-refresh-done');
      btn.style.minWidth = prevMinWidth;
      btn.textContent = '';
      savedNodes.forEach(function (n) {
        btn.appendChild(n);
      });
      var restIcon = btn.querySelector('.vm-refresh-icon, .ai-brief-refresh-icon, svg');
      if (restIcon) {
        restIcon.classList.remove('is-vm-rotating');
        if (hasGsap()) gsap.set(restIcon, { clearProps: 'transform' });
      }
      refreshButtonState.delete(btn);
    }

    var spinPromise = new Promise(function (resolveSpin) {
      if (!iconEl || !canGsap()) {
        minSpinDone = true;
        resolveSpin();
        return;
      }
      var currentRot = 0;
      function doOneTurn() {
        currentRot += 360;
        gsap.to(iconEl, {
          rotation: currentRot,
          duration: 0.55,
          ease: 'power2.inOut',
          overwrite: 'auto',
          transformOrigin: '50% 50%',
          onComplete: function () {
            minSpinDone = true;
            if (!taskDone && !taskFailed) {
              doOneTurn();
            } else {
              resolveSpin();
            }
          }
        });
      }
      doOneTurn();
    });

    var taskPromise = Promise.resolve()
      .then(function () { return asyncTask(); })
      .then(function (res) {
        taskResult = res;
        taskDone = true;
        return res;
      })
      .catch(function (err) {
        taskFailed = true;
        throw err;
      });

    stateObj.promise = Promise.allSettled([taskPromise, spinPromise]).then(function (settled) {
      stateObj.running = false;
      btn.classList.remove('is-vm-refreshing');
      if (iconEl) {
        iconEl.classList.remove('is-vm-rotating');
        if (hasGsap()) {
          gsap.killTweensOf(iconEl);
          gsap.set(iconEl, { clearProps: 'transform' });
        }
      }

      if (settled[0].status === 'rejected') {
        restoreOriginal();
        throw settled[0].reason;
      }

      if (taskResult === false) {
        restoreOriginal();
        return false;
      }

      // Show crisp emerald confirmation state
      btn.textContent = '';
      btn.appendChild(createBtnDoneCheckSvg());
      if (hasTextLabel) {
        var doneSpan = document.createElement('span');
        doneSpan.textContent = 'Atualizado';
        btn.appendChild(doneSpan);
      }
      btn.classList.add('is-refresh-done');

      if (targetContainer && canGsap()) {
        gsap.fromTo(
          targetContainer,
          { opacity: 0.78 },
          {
            opacity: 1,
            duration: 0.24,
            ease: 'power2.out',
            overwrite: 'auto',
            clearProps: 'opacity'
          }
        );
      }

      stateObj.doneTimer = global.setTimeout(function () {
        if (refreshButtonState.get(btn) !== stateObj) return;
        restoreOriginal();
      }, 950);

      return taskResult;
    });

    return stateObj.promise;
  }

  /* ---------- Sliding Pill (Segmented Control) ---------- */
  function initSegmentedControl(container, itemSelector, radiusPx) {
    if (!container || !container.classList) return null;
    if (segmentedControllers.has(container)) {
      return segmentedControllers.get(container);
    }

    container.classList.add('vm-segmented');
    var indicator = container.querySelector(':scope > .vm-pill-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'vm-pill-indicator vm-seg-pill';
      indicator.setAttribute('aria-hidden', 'true');
      container.appendChild(indicator);
    } else if (!indicator.classList.contains('vm-seg-pill')) {
      indicator.classList.add('vm-seg-pill');
    }

    var radius = typeof radiusPx === 'number' ? radiusPx : 8;
    indicator.style.borderRadius = radius + 'px';
    var lastActiveEl = null;
    var lastGeomKey = '';

    function isPillInitialized() {
      return Boolean(container.dataset && container.dataset.pillInit === '1');
    }

    function markPillInitialized() {
      if (container.dataset) {
        container.dataset.pillInit = '1';
      }
    }

    function applyInstant(x, y, width, height) {
      if (hasGsap()) {
        gsap.killTweensOf(indicator);
        gsap.set(indicator, { x: x, y: y, width: width, height: height, opacity: 1 });
      } else {
        indicator.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0)';
        indicator.style.width = width + 'px';
        indicator.style.height = height + 'px';
        indicator.style.opacity = '1';
      }
    }

    function update(instant) {
      if (container.offsetWidth === 0 || container.offsetHeight === 0) {
        container.classList.remove('vm-pill-ready');
        container.classList.remove('has-sliding-pill');
        return;
      }
      var active = container.querySelector(itemSelector + '.active:not(.hidden)');
      if (!active || active.offsetWidth === 0 || active.offsetHeight === 0) {
        container.classList.remove('vm-pill-ready');
        container.classList.remove('has-sliding-pill');
        return;
      }

      var x = active.offsetLeft;
      var y = active.offsetTop;
      var width = active.offsetWidth;
      var height = active.offsetHeight;
      var geomKey = x + ':' + y + ':' + width + ':' + height;

      if (
        active === lastActiveEl &&
        geomKey === lastGeomKey &&
        container.classList.contains('vm-pill-ready')
      ) {
        return;
      }

      var activeChanged = Boolean(lastActiveEl !== null && active !== lastActiveEl);
      var shouldSnap = Boolean(instant || !isPillInitialized() || !activeChanged || prefersReducedMotion());
      lastActiveEl = active;
      lastGeomKey = geomKey;

      container.classList.add('has-sliding-pill');
      container.classList.add('vm-pill-ready');

      if (shouldSnap) {
        container.classList.add('vm-pill-instant');
        applyInstant(x, y, width, height);
        markPillInitialized();
        scheduleRaf(function () {
          scheduleRaf(function () {
            container.classList.remove('vm-pill-instant');
          });
        });
      } else if (canGsap()) {
        gsap.killTweensOf(indicator);
        gsap.to(indicator, {
          x: x,
          y: y,
          width: width,
          height: height,
          duration: 0.22,
          ease: 'power3.out',
          overwrite: 'auto'
        });
      } else {
        applyInstant(x, y, width, height);
      }
    }

    container.addEventListener('click', function () {
      scheduleRaf(function () { update(false); });
    });

    if (typeof global.ResizeObserver === 'function') {
      try {
        var ro = new global.ResizeObserver(function () {
          update(true);
        });
        ro.observe(container);
      } catch (_err) {
        // ignore observer errors
      }
    }

    if (typeof global.MutationObserver === 'function') {
      try {
        var moRaf = null;
        var mo = new global.MutationObserver(function (mutations) {
          var relevant = false;
          for (var i = 0; i < mutations.length; i += 1) {
            var mut = mutations[i];
            if (mut && mut.target && mut.target !== indicator && mut.target !== container) {
              relevant = true;
              break;
            }
          }
          if (!relevant) return;
          if (moRaf) cancelRaf(moRaf);
          moRaf = scheduleRaf(function () {
            moRaf = null;
            update(!isPillInitialized() || container.offsetWidth === 0);
          });
        });
        mo.observe(container, { subtree: true, attributes: true, attributeFilter: ['class'] });
      } catch (_err) {
        // ignore observer errors
      }
    }

    var controller = { update: update };
    segmentedControllers.set(container, controller);
    scheduleRaf(function () { update(true); });
    return controller;
  }

  function syncSegmentedControls(instant) {
    var targets = [
      { sel: '.view-toggle', item: 'button', r: 8 },
      { sel: '.type-filter-toggle', item: 'button', r: 6 },
      { sel: '.fin-status-tabs', item: 'button', r: 7 },
      { sel: '.cfg-avatar-pills', item: 'button', r: 999 },
      { sel: '.lh-scale-pills', item: 'button', r: 999 },
      { sel: '.lh-preview-pills', item: 'button', r: 999 }
    ];
    targets.forEach(function (cfg) {
      document.querySelectorAll(cfg.sel).forEach(function (container) {
        var ctrl = initSegmentedControl(container, cfg.item, cfg.r);
        if (ctrl) ctrl.update(Boolean(instant));
      });
    });
    if (instant) {
      scheduleRaf(function () {
        targets.forEach(function (cfg) {
          document.querySelectorAll(cfg.sel).forEach(function (container) {
            var ctrl = segmentedControllers.get(container);
            if (ctrl) ctrl.update(true);
          });
        });
      });
    }
  }

  /* ---------- Continuous Gliding Menu Highlight (preserves fixed/absolute positioning) ---------- */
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

  /* ---------- Mobile Bottom Nav Sliding Active Pill (data-pill-init) ---------- */
  function initMobileBottomNavIndicator() {
    var nav = document.getElementById('mobile-bottom-nav');
    if (!nav) return null;
    if (mobileNavIndicatorCtrl) {
      mobileNavIndicatorCtrl.update(false);
      return mobileNavIndicatorCtrl;
    }

    var pill = nav.querySelector(':scope > .vm-mbn-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'vm-mbn-pill';
      pill.setAttribute('aria-hidden', 'true');
      nav.insertBefore(pill, nav.firstChild);
    }

    function update(instant) {
      if (global.innerWidth > 860 || nav.offsetWidth === 0 || nav.offsetHeight === 0) {
        nav.classList.remove('vm-mbn-ready');
        return;
      }
      var activeWrap = nav.querySelector('.mbn-item.active .mbn-icon-wrap');
      if (!activeWrap || activeWrap.offsetWidth === 0) {
        nav.classList.remove('vm-mbn-ready');
        return;
      }
      var navRect = nav.getBoundingClientRect();
      var wrapRect = activeWrap.getBoundingClientRect();
      if (navRect.width <= 0 || wrapRect.width <= 0) return;

      var x = Math.round(wrapRect.left - navRect.left);
      var y = Math.round(wrapRect.top - navRect.top);
      var initialized = Boolean(nav.dataset && nav.dataset.pillInit === '1');
      var shouldSnap = Boolean(instant || !initialized || prefersReducedMotion());
      if (shouldSnap) {
        nav.classList.add('vm-mbn-instant');
      }
      pill.style.width = Math.round(wrapRect.width) + 'px';
      pill.style.height = Math.round(wrapRect.height) + 'px';
      pill.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0)';
      nav.classList.add('vm-mbn-ready');
      if (shouldSnap) {
        if (nav.dataset) nav.dataset.pillInit = '1';
        scheduleRaf(function () {
          scheduleRaf(function () {
            nav.classList.remove('vm-mbn-instant');
          });
        });
      }
    }

    if (typeof global.ResizeObserver === 'function') {
      try {
        var ro = new global.ResizeObserver(function () {
          update(true);
        });
        ro.observe(nav);
      } catch (_err) {
        // ignore observer errors
      }
    }

    mobileNavIndicatorCtrl = { update: update };
    scheduleRaf(function () { update(true); });
    return mobileNavIndicatorCtrl;
  }

  function syncNavIndicators(instant) {
    if (mobileNavIndicatorCtrl) mobileNavIndicatorCtrl.update(Boolean(instant));
  }

  /* ---------- Native Mobile Swipe-to-Dismiss (Bottom Sheets + Datepicker + Drawer "Mais") ---------- */
  function attachBottomSheetSwipe(backdropEl, sheetEl, dismissFn) {
    if (!sheetEl || sheetEl._vmSwipeBound) return;
    sheetEl._vmSwipeBound = true;

    if (!sheetEl.querySelector(':scope > .vm-sheet-grabber')) {
      var grabber = document.createElement('div');
      grabber.className = 'vm-sheet-grabber';
      grabber.setAttribute('aria-hidden', 'true');
      sheetEl.insertBefore(grabber, sheetEl.firstChild);
    }

    var startY = 0;
    var startX = 0;
    var lastY = 0;
    var lastTs = 0;
    var velocityY = 0;
    var dragging = false;
    var activePointerId = null;

    function getScrollableTop(target) {
      var cur = target;
      while (cur && cur !== sheetEl && cur !== document.body) {
        if (cur.scrollHeight > cur.clientHeight + 2 && cur.scrollTop > 0) {
          return cur.scrollTop;
        }
        cur = cur.parentElement;
      }
      return sheetEl.scrollTop || 0;
    }

    sheetEl.addEventListener('pointerdown', function (ev) {
      if (global.innerWidth > 768) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      var target = ev.target;
      if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) {
        return;
      }
      var fromGrabber = Boolean(target && target.closest && target.closest('.vm-sheet-grabber, .section-header'));
      if (!fromGrabber && getScrollableTop(target) > 0) {
        return;
      }
      activePointerId = ev.pointerId;
      startY = ev.clientY;
      startX = ev.clientX;
      lastY = ev.clientY;
      lastTs = Date.now();
      velocityY = 0;
      dragging = false;
    }, { passive: true });

    sheetEl.addEventListener('pointermove', function (ev) {
      if (activePointerId === null || ev.pointerId !== activePointerId) return;
      var dy = ev.clientY - startY;
      var dx = ev.clientX - startX;
      if (!dragging) {
        if (dy < 8 || Math.abs(dx) > Math.abs(dy) * 1.15) {
          if (dy < -8) activePointerId = null;
          return;
        }
        dragging = true;
        sheetEl.classList.remove('vm-swipe-snapback');
        sheetEl.classList.add('vm-swipe-dragging');
      }
      if (dy < 0) dy = 0;
      var now = Date.now();
      var dt = Math.max(1, now - lastTs);
      velocityY = (ev.clientY - lastY) / dt;
      lastY = ev.clientY;
      lastTs = now;

      sheetEl.style.transform = 'translateY(' + Math.round(dy) + 'px)';
      if (backdropEl) {
        var fade = Math.max(0.25, 1 - dy / 340);
        backdropEl.style.opacity = String(fade);
      }
    }, { passive: true });

    function finishDrag(ev) {
      if (activePointerId === null || (ev && ev.pointerId !== activePointerId)) return;
      var dy = ev ? Math.max(0, ev.clientY - startY) : 0;
      var wasDragging = dragging;
      activePointerId = null;
      dragging = false;
      if (!wasDragging) return;

      sheetEl.classList.remove('vm-swipe-dragging');
      if (dy >= 90 || velocityY > 0.55) {
        if (typeof dismissFn === 'function') {
          dismissFn();
        } else if (backdropEl) {
          closeOverlay(backdropEl, false);
        }
        return;
      }

      sheetEl.classList.add('vm-swipe-snapback');
      sheetEl.style.transform = 'translateY(0)';
      if (backdropEl) {
        backdropEl.style.removeProperty('opacity');
      }
      global.setTimeout(function () {
        sheetEl.classList.remove('vm-swipe-snapback');
        sheetEl.style.removeProperty('transform');
      }, 220);
    }

    sheetEl.addEventListener('pointerup', finishDrag, { passive: true });
    sheetEl.addEventListener('pointercancel', finishDrag, { passive: true });
  }

  function attachMobileDrawerSwipe() {
    var sidebar = document.getElementById('sidebar');
    var backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar || sidebar._vmDrawerSwipeBound) return;
    sidebar._vmDrawerSwipeBound = true;

    if (!sidebar.querySelector(':scope > .vm-drawer-grabber')) {
      var grab = document.createElement('div');
      grab.className = 'vm-drawer-grabber';
      grab.setAttribute('aria-hidden', 'true');
      sidebar.insertBefore(grab, sidebar.firstChild);
    }

    var startX = 0;
    var startY = 0;
    var lastX = 0;
    var lastTs = 0;
    var velocityX = 0;
    var dragging = false;
    var activePointerId = null;

    sidebar.addEventListener('pointerdown', function (ev) {
      if (global.innerWidth > 860 || !sidebar.classList.contains('open')) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      activePointerId = ev.pointerId;
      startX = ev.clientX;
      startY = ev.clientY;
      lastX = ev.clientX;
      lastTs = Date.now();
      velocityX = 0;
      dragging = false;
    }, { passive: true });

    sidebar.addEventListener('pointermove', function (ev) {
      if (activePointerId === null || ev.pointerId !== activePointerId) return;
      var dx = ev.clientX - startX;
      var dy = ev.clientY - startY;
      if (!dragging) {
        if (dx > -10 || Math.abs(dy) > Math.abs(dx) * 1.15) {
          if (Math.abs(dy) > 14) activePointerId = null;
          return;
        }
        dragging = true;
        sidebar.classList.remove('vm-swipe-snapback');
        sidebar.classList.add('vm-swipe-dragging');
      }
      var clampedX = Math.min(0, dx);
      var now = Date.now();
      var dt = Math.max(1, now - lastTs);
      velocityX = (ev.clientX - lastX) / dt;
      lastX = ev.clientX;
      lastTs = now;

      sidebar.style.transform = 'translateX(' + Math.round(clampedX) + 'px)';
      if (backdrop) {
        var fade = Math.max(0.2, 1 - Math.abs(clampedX) / 280);
        backdrop.style.opacity = String(fade);
      }
    }, { passive: true });

    function finishDrawerSwipe(ev) {
      if (activePointerId === null || (ev && ev.pointerId !== activePointerId)) return;
      var dx = ev ? (ev.clientX - startX) : 0;
      var wasDragging = dragging;
      activePointerId = null;
      dragging = false;
      if (!wasDragging) return;

      sidebar.classList.remove('vm-swipe-dragging');
      if (dx <= -85 || velocityX < -0.5) {
        sidebar.style.removeProperty('transform');
        if (backdrop) backdrop.style.removeProperty('opacity');
        var closeBtn = document.getElementById('sidebar-close-btn');
        if (closeBtn && typeof closeBtn.click === 'function') {
          closeBtn.click();
        } else {
          sidebar.classList.remove('open');
          if (backdrop) closeOverlay(backdrop, false);
        }
        return;
      }

      sidebar.classList.add('vm-swipe-snapback');
      sidebar.style.transform = 'translateX(0)';
      if (backdrop) backdrop.style.removeProperty('opacity');
      global.setTimeout(function () {
        sidebar.classList.remove('vm-swipe-snapback');
        sidebar.style.removeProperty('transform');
      }, 220);
    }

    sidebar.addEventListener('pointerup', finishDrawerSwipe, { passive: true });
    sidebar.addEventListener('pointercancel', finishDrawerSwipe, { passive: true });
  }

  function initMobileSwipeDismiss() {
    if (mobileSwipeBound) return;
    mobileSwipeBound = true;

    document.querySelectorAll('.modal-backdrop').forEach(function (backdropEl) {
      var card = backdropEl.querySelector('.modal-card');
      if (!card) return;
      attachBottomSheetSwipe(backdropEl, card, function () {
        // Trigger backdrop click so existing modal cleanup logic runs consistently
        backdropEl.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        if (isOverlayOpen(backdropEl)) {
          closeOverlay(backdropEl, false);
        }
      });
    });

    var calPop = document.getElementById('ptbr-cal-popover');
    var calBackdrop = document.getElementById('ptbr-cal-backdrop');
    if (calPop) {
      attachBottomSheetSwipe(calBackdrop, calPop, function () {
        if (calBackdrop) {
          calBackdrop.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        } else {
          closeOverlay(calPop, false);
        }
      });
    }

    attachMobileDrawerSwipe();
  }

  function initAll() {
    initGsapTactileControls();
    initFinanceStatusTabs();
    syncSegmentedControls(true);
    initGlidingMenus();
    initSidebarTooltips();
    initMobileBottomNavIndicator();
    initMobileSwipeDismiss();
    initStickyDepthObservers();
    subscribeFontsReady();
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('resize', function () {
      syncSegmentedControls(true);
      syncNavIndicators(true);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  global.VernaMotion = {
    version: '13',
    hasGsap: hasGsap,
    captureFlipState: captureFlipState,
    playFlip: playFlip,
    animateDayBlockToggle: animateDayBlockToggle,
    prefersReducedMotion: prefersReducedMotion,
    isOverlayOpen: isOverlayOpen,
    openOverlay: openOverlay,
    closeOverlay: closeOverlay,
    markNavigation: markNavigation,
    markSectionMounted: markSectionMounted,
    cancelSectionAnimation: cancelSectionAnimation,
    guardRouteFirstMount: guardRouteFirstMount,
    animateSectionEnter: animateSectionEnter,
    scheduleSkeleton: scheduleSkeleton,
    collapseAndRemove: collapseAndRemove,
    animateRemove: animateRemove,
    animateInsert: animateInsert,
    autoAnimateList: autoAnimateList,
    animateDirectionalSwap: animateDirectionalSwap,
    animateDirectionalDrill: animateDirectionalDrill,
    shakeField: shakeField,
    bumpBadge: bumpBadge,
    createAnimatedCheckSvg: createAnimatedCheckSvg,
    showToast: showToast,
    showAlert: showAlert,
    showBoxError: showBoxError,
    flashCopied: flashCopied,
    flashButtonSuccess: flashButtonSuccess,
    pulseUpdated: pulseUpdated,
    animateMetricValue: animateMetricValue,
    setButtonBusy: setButtonBusy,
    runRefreshButtonFeedback: runRefreshButtonFeedback,
    initSegmentedControl: initSegmentedControl,
    syncSegmentedControls: syncSegmentedControls,
    initMobileBottomNavIndicator: initMobileBottomNavIndicator,
    syncNavIndicators: syncNavIndicators,
    initMobileSwipeDismiss: initMobileSwipeDismiss,
    initGlidingMenu: initGlidingMenu,
    initGlidingMenus: initGlidingMenus,
    initSidebarTooltips: initSidebarTooltips,
    hideSidebarTooltip: hideSidebarTooltip,
    positionAnchoredPopover: positionAnchoredPopover
  };
})(window);
