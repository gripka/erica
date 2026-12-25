/* VernaPsi Home Interactive & GSAP Motion Script (CSP script-src 'self', zero eval, zero storage, strict prefers-reduced-motion) */
(function () {
  'use strict';

  var gsap = window.gsap || null;
  var ScrollTrigger = window.ScrollTrigger || null;
  if (gsap && ScrollTrigger && typeof gsap.registerPlugin === 'function') {
    try {
      gsap.registerPlugin(ScrollTrigger);
    } catch (_err) {
      ScrollTrigger = null;
    }
  }

  var reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  var canAnimate = Boolean(gsap && !reducedMotion);

  // 1. Serene Hero entrance (default CSS opacity is 1 so content is never hidden if JS lags)
  var heroNodes = document.querySelectorAll('.hero-anim');
  if (canAnimate && heroNodes.length > 0) {
    gsap.from(heroNodes, {
      y: 16,
      opacity: 0,
      duration: 0.55,
      stagger: 0.07,
      ease: 'power3.out',
      clearProps: 'transform,opacity'
    });
  }

  // 2. One-shot ScrollTrigger reveals with IntersectionObserver failsafe fallback
  var revealNodes = Array.prototype.slice.call(document.querySelectorAll('.scroll-reveal'));
  if (revealNodes.length > 0) {
    if (reducedMotion) {
      revealNodes.forEach(function (node) {
        node.classList.add('is-visible');
      });
    } else if (canAnimate && ScrollTrigger) {
      revealNodes.forEach(function (node) {
        gsap.from(node, {
          y: 18,
          opacity: 0,
          duration: 0.55,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: node,
            start: 'top 88%',
            once: true
          }
        });
      });
    } else if (typeof window.IntersectionObserver === 'function') {
      var revealVisibleInViewport = function () {
        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        revealNodes.forEach(function (node) {
          if (node.classList.contains('is-visible')) return;
          var rect = node.getBoundingClientRect();
          if (rect.top < vh * 0.98) {
            node.classList.add('is-visible');
          }
        });
      };

      revealVisibleInViewport();
      document.documentElement.classList.add('has-scroll-reveal');

      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.02, rootMargin: '0px 0px -12px 0px' }
      );

      revealNodes.forEach(function (node) {
        if (!node.classList.contains('is-visible')) {
          observer.observe(node);
        }
      });

      window.addEventListener('scroll', revealVisibleInViewport, { passive: true });
      window.addEventListener('resize', revealVisibleInViewport, { passive: true });
      setTimeout(revealVisibleInViewport, 450);
    } else {
      revealNodes.forEach(function (node) {
        node.classList.add('is-visible');
      });
    }
  }

  // 3. Soft tactile button press/release (matches /painel feel)
  if (canAnimate) {
    var btnSel = '.btn, .compare-pill-btn, .compare-expand-btn, .lh-demo-pill, .lh-demo-swatch, .insight-demo-pill, .insight-demo-chip, .lightbox-privacy-btn, .lightbox-close, .plan-cta-primary, .cmp-col-btn, .cmp-mobile-tab, .waitlist-submit-btn';
    var pressedEl = null;

    var releaseBtn = function () {
      if (!pressedEl) return;
      var target = pressedEl;
      pressedEl = null;
      gsap.to(target, {
        scale: 1,
        duration: 0.36,
        ease: 'back.out(1.5)',
        overwrite: 'auto',
        clearProps: 'transform'
      });
    };

    document.addEventListener('pointerdown', function (ev) {
      if (!ev.target || typeof ev.target.closest !== 'function') return;
      if (ev.button && ev.button !== 0) return;
      var el = ev.target.closest(btnSel);
      if (!el || el.disabled) return;
      if (pressedEl && pressedEl !== el) releaseBtn();
      pressedEl = el;
      gsap.to(el, {
        scale: 0.97,
        duration: 0.12,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    }, { passive: true });

    document.addEventListener('pointerup', releaseBtn, { passive: true });
    document.addEventListener('pointercancel', releaseBtn, { passive: true });
    document.addEventListener('pointerleave', releaseBtn, { passive: true });
    window.addEventListener('blur', releaseBtn);
  }

  // 4. Interactive Papel Timbrado A4 showcase (Classic / Editorial / Minimal + accent colors)
  document.querySelectorAll('[data-lh-demo]').forEach(function (demo) {
    var sheet = demo.querySelector('.lh-demo-sheet');
    var layoutBtns = Array.prototype.slice.call(demo.querySelectorAll('[data-lh-layout]'));
    var colorBtns = Array.prototype.slice.call(demo.querySelectorAll('[data-lh-color]'));
    if (!sheet) return;

    function animateSheetSwap() {
      if (!canAnimate) return;
      gsap.fromTo(
        sheet,
        { opacity: 0.35, scale: 0.985 },
        { opacity: 1, scale: 1, duration: 0.28, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform,opacity' }
      );
    }

    layoutBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var layout = btn.getAttribute('data-lh-layout') || 'classic';
        if (sheet.getAttribute('data-layout') === layout) return;
        sheet.setAttribute('data-layout', layout);
        layoutBtns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        animateSheetSwap();
      });
    });

    colorBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var color = btn.getAttribute('data-lh-color') || 'green';
        if (sheet.getAttribute('data-accent') === color) return;
        sheet.setAttribute('data-accent', color);
        colorBtns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        animateSheetSwap();
      });
    });
  });

  // 5. Interactive Operational Insights showcase (Resumo do dia / Análise do caixa / Ocupação da grade)
  document.querySelectorAll('[data-insight-demo]').forEach(function (demo) {
    var tabBtns = Array.prototype.slice.call(demo.querySelectorAll('[data-insight-tab]'));
    var panels = Array.prototype.slice.call(demo.querySelectorAll('[data-insight-panel]'));
    if (tabBtns.length === 0 || panels.length === 0) return;

    function selectTab(key) {
      tabBtns.forEach(function (b) {
        var active = b.getAttribute('data-insight-tab') === key;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      panels.forEach(function (p) {
        var match = p.getAttribute('data-insight-panel') === key;
        p.hidden = !match;
        if (match && canAnimate) {
          gsap.fromTo(
            p,
            { opacity: 0, y: 6 },
            { opacity: 1, y: 0, duration: 0.26, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform,opacity' }
          );
        }
      });
    }

    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectTab(btn.getAttribute('data-insight-tab') || 'today');
      });
    });
  });

  // 6. Interactive Normal x Privacy Mode curtain comparator (mouse, touch, keyboard, pills, GSAP sweep)
  var compareCards = Array.prototype.slice.call(document.querySelectorAll('.compare-card'));
  compareCards.forEach(function (card) {
    var stage = card.querySelector('.compare-stage');
    var handle = card.querySelector('.compare-handle');
    var pillButtons = Array.prototype.slice.call(card.querySelectorAll('.compare-pill-btn[data-compare-preset]'));
    if (!stage || !handle) return;

    var splitState = { val: 50 };
    var userInteracted = false;
    var demoTimers = [];
    var animTimer = null;

    function clearDemo() {
      userInteracted = true;
      while (demoTimers.length > 0) {
        clearTimeout(demoTimers.pop());
      }
      if (canAnimate) gsap.killTweensOf(splitState);
    }

    function syncPills(val) {
      var presetTarget = val >= 96 ? '100' : (val <= 4 ? '0' : '50');
      pillButtons.forEach(function (btn) {
        var isMatch = btn.getAttribute('data-compare-preset') === presetTarget;
        btn.classList.toggle('is-active', isMatch);
        btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
      });
    }

    function applySplit(val) {
      var clamped = Math.max(0, Math.min(100, Number(val)));
      if (isNaN(clamped)) clamped = 50;
      var rounded = Math.round(clamped * 10) / 10;
      splitState.val = rounded;
      card.style.setProperty('--split', rounded + '%');
      handle.setAttribute('aria-valuenow', String(Math.round(rounded)));
      card.classList.toggle('hide-left-badge', rounded < 16);
      card.classList.toggle('hide-right-badge', rounded > 84);
      card.setAttribute('data-compare-split', String(Math.round(rounded)));
      syncPills(rounded);
    }

    function setSplit(nextVal, animate) {
      var clamped = Math.max(0, Math.min(100, Number(nextVal)));
      if (isNaN(clamped)) clamped = 50;

      if (animTimer) {
        clearTimeout(animTimer);
        animTimer = null;
      }

      if (animate && canAnimate) {
        card.classList.remove('is-animating');
        gsap.to(splitState, {
          val: clamped,
          duration: 0.42,
          ease: 'power3.out',
          overwrite: 'auto',
          onUpdate: function () {
            applySplit(splitState.val);
          },
          onComplete: function () {
            applySplit(clamped);
          }
        });
        return;
      }

      if (animate && !reducedMotion) {
        card.classList.add('is-animating');
        animTimer = setTimeout(function () {
          card.classList.remove('is-animating');
          animTimer = null;
        }, 410);
      } else {
        card.classList.remove('is-animating');
      }
      applySplit(clamped);
    }

    function updateFromClientX(clientX) {
      var rect = stage.getBoundingClientRect();
      if (!rect.width) return;
      var ratio = ((clientX - rect.left) / rect.width) * 100;
      setSplit(ratio, false);
    }

    var activePointerId = null;
    stage.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      clearDemo();
      activePointerId = ev.pointerId;
      card.classList.add('is-dragging');
      if (typeof stage.setPointerCapture === 'function') {
        try {
          stage.setPointerCapture(ev.pointerId);
        } catch (_e) {}
      }
      updateFromClientX(ev.clientX);
    });

    stage.addEventListener('pointermove', function (ev) {
      if (activePointerId === null || ev.pointerId !== activePointerId) return;
      updateFromClientX(ev.clientX);
    });

    function finishPointer(ev) {
      if (activePointerId === null || ev.pointerId !== activePointerId) return;
      activePointerId = null;
      card.classList.remove('is-dragging');
      if (typeof stage.releasePointerCapture === 'function') {
        try {
          stage.releasePointerCapture(ev.pointerId);
        } catch (_e) {}
      }
    }

    stage.addEventListener('pointerup', finishPointer);
    stage.addEventListener('pointercancel', finishPointer);

    handle.addEventListener('keydown', function (ev) {
      var step = ev.shiftKey ? 15 : 5;
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        clearDemo();
        setSplit(splitState.val - step, true);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        clearDemo();
        setSplit(splitState.val + step, true);
      } else if (ev.key === 'Home') {
        ev.preventDefault();
        clearDemo();
        setSplit(0, true);
      } else if (ev.key === 'End') {
        ev.preventDefault();
        clearDemo();
        setSplit(100, true);
      }
    });

    pillButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        clearDemo();
        var target = Number(btn.getAttribute('data-compare-preset'));
        setSplit(target, true);
      });
    });

    setSplit(50, false);

    // One-shot subtle demo sweep when comparator enters viewport
    if (!reducedMotion && typeof window.IntersectionObserver === 'function') {
      var demoObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting || userInteracted) return;
            demoObserver.unobserve(card);
            demoTimers.push(setTimeout(function () {
              if (!userInteracted) setSplit(62, true);
            }, 260));
            demoTimers.push(setTimeout(function () {
              if (!userInteracted) setSplit(38, true);
            }, 780));
            demoTimers.push(setTimeout(function () {
              if (!userInteracted) setSplit(50, true);
            }, 1320));
          });
        },
        { threshold: 0.45 }
      );
      demoObserver.observe(card);
    }
  });

  // 7. Fluid FAQ accordion (GSAP real-height for [data-gsap-accordion], CSS grid fallback elsewhere)
  document.querySelectorAll('.faq-trigger').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      var item = trigger.closest('.faq-item');
      if (!item) return;
      var list = item.closest('[data-gsap-accordion]');
      var panel = item.querySelector('.faq-panel');
      var willOpen = !item.classList.contains('is-open');

      if (list && panel && canAnimate) {
        gsap.killTweensOf(panel);
        if (willOpen) {
          item.classList.add('is-open');
          trigger.setAttribute('aria-expanded', 'true');
          panel.style.overflow = 'hidden';
          panel.style.gridTemplateRows = '1fr';
          var targetH = panel.scrollHeight;
          gsap.fromTo(
            panel,
            { height: 0, opacity: 0.4 },
            {
              height: targetH,
              opacity: 1,
              duration: 0.32,
              ease: 'power3.out',
              overwrite: 'auto',
              onComplete: function () {
                panel.style.height = 'auto';
                panel.style.overflow = '';
                panel.style.opacity = '';
              }
            }
          );
        } else {
          var currentH = panel.scrollHeight;
          trigger.setAttribute('aria-expanded', 'false');
          panel.style.overflow = 'hidden';
          gsap.fromTo(
            panel,
            { height: currentH, opacity: 1 },
            {
              height: 0,
              opacity: 0.3,
              duration: 0.22,
              ease: 'power2.inOut',
              overwrite: 'auto',
              onComplete: function () {
                item.classList.remove('is-open');
                panel.style.height = '';
                panel.style.overflow = '';
                panel.style.opacity = '';
                panel.style.gridTemplateRows = '';
              }
            }
          );
        }
        return;
      }

      item.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  });

  // 9. Interactive Plans Controller (cards, comparison table, mobile tabs & waitlist form sync)
  var plansGrid = document.getElementById('plans-grid');
  var planCards = plansGrid ? Array.prototype.slice.call(plansGrid.querySelectorAll('[data-plan-card]')) : [];
  if (plansGrid && planCards.length > 0) {
    var compareWrap = document.getElementById('compare-table-wrap');
    var selectTriggers = Array.prototype.slice.call(document.querySelectorAll('[data-select-plan]'));
    var wlPlanSelect = document.getElementById('wl-plan');
    var wlFormEl = document.getElementById('plans-waitlist-form');
    var validPlans = { solo: true, shared_room: true, clinic: true };

    var isDesktopCards = function () {
      return !window.matchMedia || window.matchMedia('(min-width: 961px)').matches;
    };

    var resolveInitialPlan = function () {
      try {
        var params = new URLSearchParams(window.location.search || '');
        var fromQuery = params.get('plano');
        if (fromQuery && validPlans[fromQuery]) return fromQuery;
      } catch (_e) {}
      var preselected = plansGrid.querySelector('.plan-card.is-selected');
      var fromDom = preselected ? preselected.getAttribute('data-plan-card') : '';
      return fromDom && validPlans[fromDom] ? fromDom : 'shared_room';
    };

    var selectPlan = function (tier, animate) {
      if (!tier || !validPlans[tier]) return;
      var desktopLift = isDesktopCards();

      if (gsap) {
        gsap.killTweensOf(planCards);
      }

      planCards.forEach(function (card) {
        var cardTier = card.getAttribute('data-plan-card');
        var isActive = cardTier === tier;
        card.classList.toggle('is-selected', isActive);
        card.setAttribute('aria-checked', isActive ? 'true' : 'false');

        var cta = card.querySelector('.plan-cta-primary');
        if (cta) {
          cta.classList.toggle('btn-primary', isActive);
          cta.classList.toggle('btn-secondary', !isActive);
        }

        if (canAnimate) {
          var targetY = isActive && desktopLift ? -3 : 0;
          if (animate) {
            gsap.to(card, {
              y: targetY,
              duration: 0.24,
              ease: 'power2.out',
              overwrite: 'auto'
            });
          } else {
            gsap.set(card, { y: targetY });
          }
        } else if (gsap) {
          gsap.set(card, { y: 0 });
        }
      });

      if (compareWrap) {
        compareWrap.setAttribute('data-selected-plan', tier);
      }

      selectTriggers.forEach(function (btn) {
        var isMatch = btn.getAttribute('data-select-plan') === tier;
        btn.classList.toggle('is-active', isMatch);
        if (btn.getAttribute('role') === 'tab') {
          btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        } else {
          btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
        }
      });

      if (wlPlanSelect) {
        wlPlanSelect.value = tier;
      }
      if (wlFormEl) {
        wlFormEl.setAttribute('data-active-plan', tier);
      }
    };

    planCards.forEach(function (card, idx) {
      card.addEventListener('click', function (ev) {
        if (ev.target && typeof ev.target.closest === 'function' && ev.target.closest('a, button')) {
          return;
        }
        selectPlan(card.getAttribute('data-plan-card') || 'shared_room', true);
      });

      card.addEventListener('keydown', function (ev) {
        if (ev.target && ev.target !== card) return;
        var key = ev.key;
        if (key === 'Enter' || key === ' ') {
          ev.preventDefault();
          selectPlan(card.getAttribute('data-plan-card') || 'shared_room', true);
        } else if (key === 'ArrowRight' || key === 'ArrowDown') {
          ev.preventDefault();
          var next = planCards[(idx + 1) % planCards.length];
          if (next) {
            next.focus();
            selectPlan(next.getAttribute('data-plan-card') || 'shared_room', true);
          }
        } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
          ev.preventDefault();
          var prev = planCards[(idx - 1 + planCards.length) % planCards.length];
          if (prev) {
            prev.focus();
            selectPlan(prev.getAttribute('data-plan-card') || 'shared_room', true);
          }
        }
      });
    });

    selectTriggers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tier = btn.getAttribute('data-select-plan');
        if (tier) selectPlan(tier, true);
      });
    });

    if (wlPlanSelect) {
      wlPlanSelect.addEventListener('change', function () {
        if (validPlans[wlPlanSelect.value]) {
          selectPlan(wlPlanSelect.value, false);
        }
      });
    }

    document.querySelectorAll('[data-waitlist-plan]').forEach(function (link) {
      link.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var tier = link.getAttribute('data-waitlist-plan');
        var section = document.getElementById('pedir-acesso');
        var nameInput = document.getElementById('wl-name');
        if (tier && validPlans[tier]) {
          selectPlan(tier, true);
        }
        if (section) {
          ev.preventDefault();
          section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
          if (nameInput && typeof nameInput.focus === 'function') {
            setTimeout(function () {
              try { nameInput.focus({ preventScroll: true }); } catch (_e) { nameInput.focus(); }
            }, reducedMotion ? 0 : 420);
          }
        }
      });
    });

    window.addEventListener('resize', function () {
      if (!gsap) return;
      var lift = canAnimate && isDesktopCards();
      planCards.forEach(function (card) {
        gsap.set(card, {
          y: card.classList.contains('is-selected') && lift ? -3 : 0
        });
      });
    }, { passive: true });

    selectPlan(resolveInitialPlan(), false);
  }

  // 8. Zero-scroll accessible screenshot lightbox (Esc, backdrop close & Privacy Mode toggle)
  var lightbox = document.getElementById('landing-lightbox');
  var lightboxDialog = lightbox ? lightbox.querySelector('.lightbox-dialog') : null;
  var lightboxImg = document.getElementById('lightbox-img');
  var lightboxCaption = document.getElementById('lightbox-caption');
  var lightboxPrivacyBtn = document.getElementById('lightbox-privacy-btn');
  var lightboxPrivacyLabel = document.getElementById('lightbox-privacy-label');
  var lightboxCloseBtn = document.getElementById('lightbox-close-btn');
  var lastTriggerEl = null;
  var lightboxCloseTimer = null;
  var lightboxState = {
    normalSrc: '',
    normalAlt: '',
    privacySrc: '',
    privacyAlt: '',
    privacyActive: false
  };

  function syncLightboxVisual() {
    if (!lightboxImg) return;
    var hasPair = Boolean(lightboxState.privacySrc);
    var usePrivacy = hasPair && lightboxState.privacyActive;
    lightboxImg.src = usePrivacy ? lightboxState.privacySrc : lightboxState.normalSrc;
    lightboxImg.alt = usePrivacy ? (lightboxState.privacyAlt || lightboxState.normalAlt) : lightboxState.normalAlt;
    if (lightboxCaption) {
      lightboxCaption.textContent = lightboxImg.alt || '';
    }
    if (lightboxPrivacyBtn) {
      lightboxPrivacyBtn.hidden = !hasPair;
      lightboxPrivacyBtn.setAttribute('aria-pressed', usePrivacy ? 'true' : 'false');
      if (lightboxPrivacyLabel) {
        lightboxPrivacyLabel.textContent = usePrivacy ? 'Privacidade ativa' : 'Modo Privacidade';
      }
    }
  }

  function openLightbox(opts, triggerEl) {
    if (!lightbox || !lightboxImg || !opts || !opts.src) return;
    if (lightboxCloseTimer) {
      clearTimeout(lightboxCloseTimer);
      lightboxCloseTimer = null;
    }
    lastTriggerEl = triggerEl || null;
    lightboxState.normalSrc = opts.src;
    lightboxState.normalAlt = opts.alt || '';
    lightboxState.privacySrc = opts.privacySrc || '';
    lightboxState.privacyAlt = opts.privacyAlt || '';
    lightboxState.privacyActive = Boolean(opts.startInPrivacy && opts.privacySrc);
    syncLightboxVisual();

    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';

    if (canAnimate && lightboxDialog) {
      lightbox.classList.add('is-open');
      gsap.fromTo(lightbox, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
      gsap.fromTo(
        lightboxDialog,
        { opacity: 0, y: 12, scale: 0.975 },
        { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
      );
    } else if (reducedMotion) {
      lightbox.classList.add('is-open');
    } else {
      window.requestAnimationFrame(function () {
        lightbox.classList.add('is-open');
      });
    }

    if (lightboxCloseBtn) {
      lightboxCloseBtn.focus();
    }
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    document.body.style.overflow = '';
    var finish = function () {
      lightbox.classList.remove('is-open');
      lightbox.hidden = true;
      if (lightboxImg) {
        lightboxImg.src = '';
        lightboxImg.alt = '';
      }
      if (gsap) {
        gsap.set(lightbox, { clearProps: 'opacity' });
        if (lightboxDialog) gsap.set(lightboxDialog, { clearProps: 'transform,opacity' });
      }
      if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus();
      }
      lastTriggerEl = null;
      lightboxCloseTimer = null;
    };

    if (canAnimate && lightboxDialog) {
      gsap.to(lightboxDialog, { opacity: 0, y: 8, scale: 0.98, duration: 0.18, ease: 'power2.in', overwrite: 'auto' });
      gsap.to(lightbox, { opacity: 0, duration: 0.18, ease: 'power2.in', overwrite: 'auto', onComplete: finish });
    } else if (reducedMotion) {
      finish();
    } else {
      lightbox.classList.remove('is-open');
      lightboxCloseTimer = setTimeout(finish, 210);
    }
  }

  document.querySelectorAll('[data-lightbox-src]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = btn.getAttribute('data-lightbox-src') || '';
      var altText = btn.getAttribute('data-lightbox-alt') || '';
      var privacySrc = btn.getAttribute('data-lightbox-privacy-src') || '';
      var privacyAlt = btn.getAttribute('data-lightbox-privacy-alt') || '';
      var parentCompare = btn.closest ? btn.closest('.compare-card') : null;
      var startInPrivacy = false;
      if (parentCompare && privacySrc) {
        var currentSplit = Number(parentCompare.getAttribute('data-compare-split'));
        if (!isNaN(currentSplit) && currentSplit <= 25) {
          startInPrivacy = true;
        }
      }
      if (src) {
        openLightbox(
          {
            src: src,
            alt: altText,
            privacySrc: privacySrc,
            privacyAlt: privacyAlt,
            startInPrivacy: startInPrivacy
          },
          btn
        );
      }
    });
  });

  if (lightboxPrivacyBtn) {
    lightboxPrivacyBtn.addEventListener('click', function () {
      if (!lightboxState.privacySrc) return;
      lightboxState.privacyActive = !lightboxState.privacyActive;
      syncLightboxVisual();
    });
  }

  if (lightboxCloseBtn) {
    lightboxCloseBtn.addEventListener('click', closeLightbox);
  }
  if (lightbox) {
    lightbox.addEventListener('click', function (ev) {
      if (ev.target === lightbox) {
        closeLightbox();
      }
    });
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && lightbox && !lightbox.hidden) {
      closeLightbox();
    }
  });
})();
