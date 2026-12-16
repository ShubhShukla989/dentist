/* =========================================================
   Aesthetica — interactions & motion
   ========================================================= */
(() => {
  'use strict';

  const doc = document.documentElement;
  const body = document.body;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasST = typeof window.ScrollTrigger !== 'undefined';
  const motionOK = hasGSAP && !reduceMotion;

  if (hasGSAP && hasST) gsap.registerPlugin(ScrollTrigger);
  if (motionOK) doc.classList.add('motion-ready');

  const pad = (n) => String(n).padStart(2, '0');
  const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

  /* ---------------- Toast ---------------- */
  const toastEl = $('#siteToast');
  const toastText = $('[data-toast-text]', toastEl || document);
  let toastTimer;
  function toast(message) {
    if (!toastEl || !toastText) return;
    toastText.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 4000);
  }

  $$('[data-toast]').forEach((btn) => {
    btn.addEventListener('click', () => toast(btn.dataset.toast));
  });

  /* ---------------- Footer year ---------------- */
  $$('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------------- Lenis smooth scroll ---------------- */
  let lenis = null;
  if (typeof window.Lenis !== 'undefined' && !reduceMotion) {
    try {
      lenis = new Lenis({ duration: 1.12, smoothWheel: true, touchMultiplier: 1.2 });
      if (hasGSAP && hasST) {
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((time) => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
      } else {
        const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
      }
    } catch (err) {
      lenis = null;
    }
  }

  function scrollToTarget(target) {
    if (!target) return;
    if (lenis && typeof lenis.scrollTo === 'function') {
      lenis.scrollTo(target, { offset: -74, duration: 1.15 });
    } else {
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ---------------- Navigation ---------------- */
  const nav = $('#siteNav');
  const navToggle = $('#navToggle');
  const mobileMenu = $('#mobileMenu');
  const menuLinks = $$('a', mobileMenu || document);

  function setMenu(open) {
    if (!mobileMenu || !navToggle) return;
    mobileMenu.classList.toggle('is-open', open);
    navToggle.classList.toggle('is-open', open);
    body.classList.toggle('menu-open', open);
    if (nav) nav.classList.toggle('menu-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileMenu.setAttribute('aria-hidden', String(!open));
    if (open) {
      const first = $('a', mobileMenu);
      if (first) setTimeout(() => first.focus({ preventScroll: true }), 420);
    }
  }

  if (navToggle) navToggle.addEventListener('click', () => setMenu(!mobileMenu.classList.contains('is-open')));
  menuLinks.forEach((link) => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu && mobileMenu.classList.contains('is-open')) {
      setMenu(false);
      if (navToggle) navToggle.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1080 && mobileMenu && mobileMenu.classList.contains('is-open')) setMenu(false);
  });

  /* Anchor scrolling */
  $$('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const hash = link.getAttribute('href');
      if (!hash || hash === '#') return;
      const target = document.querySelector(hash);
      if (!target) return;
      e.preventDefault();
      setMenu(false);
      scrollToTarget(target);
      if (history.pushState) history.pushState(null, '', hash);
    });
  });

  /* Scrolled nav + progress */
  const progress = $('[data-progress]');
  let ticking = false;
  function onScroll() {
    const y = window.scrollY || window.pageYOffset;
    if (nav) nav.classList.toggle('is-scrolled', y > 22);
    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${max > 0 ? clamp((y / max) * 100, 0, 100) : 0}%`;
    }
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  onScroll();

  /* Active nav page / section */
  const navAnchors = $$('.nav-links a');
  const currentPage = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  navAnchors.forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#')) return;
    const page = href.split('#')[0].split('/').pop().toLowerCase();
    const active = page === currentPage;
    a.classList.toggle('is-active', active);
    if (active) a.setAttribute('aria-current', 'page');
  });
  const watched = navAnchors
    .map((a) => {
      const href = a.getAttribute('href') || '';
      return href.startsWith('#') ? document.querySelector(href) : null;
    })
    .filter(Boolean);
  if ('IntersectionObserver' in window && watched.length) {
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navAnchors.forEach((a) => {
          a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`);
        });
      });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    watched.forEach((section) => sectionObserver.observe(section));
  }

  /* ---------------- Reveal on scroll ---------------- */
  const revealEls = $$('.reveal');
  if (revealEls.length && 'IntersectionObserver' in window && !reduceMotion) {
    const delays = new Map();
    revealEls.forEach((el) => {
      const parentKey = el.parentElement;
      const count = delays.get(parentKey) || 0;
      el.style.setProperty('--reveal-delay', `${Math.min(count * 65, 320)}ms`);
      delays.set(parentKey, count + 1);
    });
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------------- Hero motion ---------------- */
  if (motionOK) {
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    intro
      .from('.site-nav', { y: -30, autoAlpha: 0, duration: 0.8 })
      .from('.hero-eyebrow', { y: 16, autoAlpha: 0, duration: 0.65 }, '-=0.45')
      .to('.hero-title .line > span', { y: 0, duration: 1.05, stagger: 0.085, ease: 'power4.out' }, '-=0.5')
      .to('.hero-title .scribble path', { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }, '-=0.5')
      .from('.hero-copy', { y: 18, autoAlpha: 0, duration: 0.8 }, '-=0.58')
      .from('.hero-right', { y: 26, autoAlpha: 0, duration: 0.9 }, '-=0.7')
      .from('.hero-tooth', { y: 40, scale: 0.94, autoAlpha: 0, duration: 1.25, ease: 'power3.out' }, '-=1')
      .from('.hero-seal svg', { scale: 0.7, autoAlpha: 0, duration: 0.9 }, '-=0.8')
      .from('.hero-marquee', { autoAlpha: 0, duration: 0.8 }, '-=0.7');

    gsap.to('.tooth-body', { y: -15, duration: 4.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.1 });
    gsap.to('.tooth-sparkles', { y: -9, rotate: 9, duration: 5.6, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% 55%' });

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const hero = $('#home');
    const tooth = $('.hero-tooth');
    if (finePointer && hero && tooth) {
      let pointerX = 0;
      let pointerY = 0;
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        pointerX = (e.clientX - r.left) / r.width - 0.5;
        pointerY = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(tooth, {
          x: pointerX * 26,
          y: pointerY * 18,
          rotate: pointerX * 2.2,
          duration: 0.9,
          ease: 'power2.out',
          overwrite: 'auto'
        });
        gsap.to('.tooth-sheen', { x: pointerX * 60, duration: 1.2, ease: 'power2.out', overwrite: 'auto' });
      });
      hero.addEventListener('pointerleave', () => {
        gsap.to(tooth, { x: 0, y: 0, rotate: 0, duration: 1.2, ease: 'power3.out' });
      });
    }

    /* About parallax */
    if (hasST && $('.about-img')) {
      gsap.to('.about-img', {
        yPercent: 8,
        ease: 'none',
        scrollTrigger: { trigger: '.about-card', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }

    /* Service card tilt */
    $$('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.classList.add('is-tilting');
        gsap.to(card, {
          rotateY: px * 8,
          rotateX: -py * 8,
          y: -4,
          transformPerspective: 900,
          duration: 0.5,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('is-tilting');
        gsap.to(card, { rotateY: 0, rotateX: 0, y: 0, duration: 0.7, ease: 'power3.out', overwrite: 'auto' });
      });
    });
  }

  window.addEventListener('load', () => {
    if (hasST) ScrollTrigger.refresh();
  });

  /* ---------------- Shared specialist data ---------------- */
  const SPECIALISTS = [
    { name: 'Dr. Unnati Kavita', role: 'Dental surgeon', since: 'Reg. No. A-11126110', img: 'assets/img/specialist-1.jpg' },
    { name: 'Dr. Aarav Mehta', role: 'Orthodontist', since: 'Practising since 2012', img: 'assets/img/specialist-2.jpg' },
    { name: 'Dr. Priya Nair', role: 'Endodontist', since: 'Practising since 2009', img: 'assets/img/specialist-3.jpg' },
    { name: 'Dr. Rohan Deshmukh', role: 'Oral surgeon', since: 'Practising since 2011', img: 'assets/img/specialist-4.jpg' }
  ];
  const specialCards = $$('.specialist-card');
  const specialists = SPECIALISTS;

  /* ---------------- Specialists carousel ---------------- */
  const viewport = $('#specialistViewport');
  const track = $('#specialistTrack');
  const specPrev = $('#specPrev');
  const specNext = $('#specNext');
  const specCurrent = $('#specCurrent');

  if (viewport && track && specialCards.length) {
    let index = 0;
    let drag = null;
    let dragged = false;

    const maxIndex = specialCards.length - 1;
    const gap = () => parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 14;
    const step = () => specialCards[0].getBoundingClientRect().width + gap();
    const maxShift = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
    const shifted = () => Math.min(index * step(), maxShift());

    function apply(animate = true) {
      track.style.transition = animate ? '' : 'none';
      track.style.transform = `translate3d(${-shifted()}px, 0, 0)`;
      if (specCurrent) specCurrent.textContent = pad(index + 1);
      if (specPrev) specPrev.disabled = index === 0;
      if (specNext) specNext.disabled = index === maxIndex;
    }

    function go(next) {
      index = clamp(next, 0, maxIndex);
      apply();
    }

    if (specPrev) specPrev.addEventListener('click', () => go(index - 1));
    if (specNext) specNext.addEventListener('click', () => go(index + 1));

    viewport.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, start: shifted(), moved: false };
      dragged = false;
    });

    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)) {
        drag.moved = true;
        dragged = true;
        viewport.classList.add('is-dragging');
        track.style.transition = 'none';
      }
      if (!drag.moved) return;
      const nextX = clamp(drag.start + dx, -maxShift(), 0);
      track.style.transform = `translate3d(${nextX}px, 0, 0)`;
    });

    function endDrag(e) {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      viewport.classList.remove('is-dragging');
      track.style.transition = '';
      if (drag.moved) {
        if (dx < -46) go(index + 1);
        else if (dx > 46) go(index - 1);
        else apply();
      }
      drag = null;
      if (dragged) setTimeout(() => { dragged = false; }, 0);
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    viewport.addEventListener('click', (e) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    specialCards.forEach((card) => {
      const img = $('img', card);
      if (img) img.setAttribute('draggable', 'false');
    });

    window.addEventListener('resize', () => apply(false));
    apply(false);
  }

  /* ---------------- Team dialog ---------------- */
  const dialog = $('#specialistsDialog');
  const teamGrid = $('[data-dialog-team]');
  const openTeam = $('[data-all-specialists]');
  if (dialog && teamGrid) {
    teamGrid.innerHTML = specialists.map((person) => `
      <article class="team-person">
        <img src="${person.img}" alt="${person.name}, ${person.role}" loading="lazy">
        <div>
          <h3>${person.name}</h3>
          <p>${person.role}</p>
          <span>${person.since}</span>
        </div>
      </article>
    `).join('');

    if (openTeam) {
      openTeam.addEventListener('click', () => {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
          body.classList.add('dialog-open');
        } else {
          dialog.setAttribute('open', '');
        }
      });
    }
    const closeDialog = () => {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    };
    $$('[data-dialog-close]', dialog).forEach((btn) => btn.addEventListener('click', closeDialog));
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) closeDialog();
    });
    dialog.addEventListener('close', () => body.classList.remove('dialog-open'));
  }

  /* ---------------- Treatment calculator ---------------- */
  const GOALS = {
    straighten: {
      complexity: 54, time: 6, cost: [65000, 145000],
      plan: ['3D smile assessment', 'Clear aligner therapy', 'Fixed retainer & aftercare'],
      rec: [0, 1]
    },
    replace: {
      complexity: 68, time: 3, cost: [95000, 195000],
      plan: ['3 implants', '3D-guided implant surgery', 'Custom crowns', 'Whitening & aftercare'],
      rec: [0, 3]
    },
    whiten: {
      complexity: 32, time: 1, cost: [8000, 18000],
      plan: ['In-clinic whitening session', 'Custom take-home trays', 'Enamel care & aftercare'],
      rec: [0, 2]
    },
    makeover: {
      complexity: 82, time: 8, cost: [140000, 280000],
      plan: ['Smile design consultation', 'Veneers & alignment', 'Implant restoration', 'Whitening & aftercare'],
      rec: [0, 1]
    }
  };
  const METHODS = {
    aligners: { complexity: -6, time: 3, cost: 0.92 },
    veneers: { complexity: 4, time: 1, cost: 1.08 },
    implants: { complexity: 0, time: 0, cost: 1 }
  };

  const calcState = { goal: 'replace', method: 'implants', loyalty: 'member', tooth: 'all' };
  const price = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  const COST_MIN = 10000;
  const COST_MAX = 350000;

  function syncChoice(group) {
    if (!group) return;
    $$('label', group).forEach((label) => {
      const input = $('input', label);
      label.classList.toggle('is-selected', Boolean(input && input.checked));
    });
  }

  function updateCalc() {
    const goal = GOALS[calcState.goal] || GOALS.replace;
    const method = METHODS[calcState.method] || METHODS.implants;
    const singleTooth = calcState.tooth !== 'all';
    const member = calcState.loyalty === 'member';

    const complexity = clamp(Math.round(goal.complexity + method.complexity - (singleTooth ? 8 : 0)), 12, 96);
    const weeks = clamp(Math.round(goal.time + method.time - (singleTooth ? 1 : 0)), 1, 14);
    const toothFactor = singleTooth ? 0.62 : 1;
    let low = goal.cost[0] * method.cost * toothFactor;
    let high = goal.cost[1] * method.cost * toothFactor;
    if (!member) { low *= 1.1; high *= 1.1; }
    low = Math.round(low / 500) * 500;
    high = Math.round(high / 500) * 500;

    const complexityEl = $('[data-complexity]');
    if (complexityEl) complexityEl.textContent = `${complexity}%`;

    const gauge = $('[data-gauge]');
    if (gauge) {
      if (hasGSAP && !reduceMotion) {
        gsap.to(gauge, { strokeDashoffset: 100 - complexity, duration: 0.85, ease: 'power2.out', overwrite: true });
      } else {
        gauge.setAttribute('stroke-dashoffset', String(100 - complexity));
      }
    }

    const timeEl = $('[data-time]');
    if (timeEl) timeEl.textContent = `${weeks} week`;

    const bars = $('[data-time-bars]');
    if (bars) {
      const on = clamp(Math.round((weeks / 14) * 14), 1, 10);
      $$('i', bars).forEach((bar, i) => bar.classList.toggle('on', i < on));
    }

    const plan = $('[data-plan]');
    if (plan) plan.innerHTML = goal.plan.map((item) => `<li>${item}</li>`).join('');

    const costEl = $('[data-cost]');
    if (costEl) costEl.textContent = `₹${price.format(low)} – ₹${price.format(high)}`;

    const costFill = $('[data-cost-fill]');
    if (costFill) {
      const mid = (low + high) / 2;
      costFill.style.width = `${clamp(((mid - COST_MIN) / (COST_MAX - COST_MIN)) * 100, 6, 100)}%`;
    }

    const badge = $('[data-member-badge]');
    if (badge) {
      badge.textContent = member ? 'Member · −10%' : 'Non-member';
      badge.classList.toggle('is-off', !member);
    }

    const note = $('[data-cost-note]');
    if (note) note.textContent = member ? '*Member rate applied. Final cost in clinic.' : '*Non-member estimate. Final cost in clinic.';

    const recs = $$('.specialists-rec [data-rec-name]');
    goal.rec.forEach((personIndex, i) => {
      const person = specialists[personIndex];
      const nameEl = recs[i];
      if (!person || !nameEl) return;
      nameEl.textContent = person.name;
      const roleEl = $('[data-rec-role]', nameEl.parentElement);
      if (roleEl) roleEl.textContent = person.role;
      const img = $('[data-rec-photo]', nameEl.closest('.rec-person'));
      if (img) {
        img.src = person.img;
        img.alt = `${person.name}, ${person.role}`;
      }
    });
  }

  const calcGoal = $('[data-calc-goal]');
  const calcMethod = $('[data-calc-method]');
  const calcLoyalty = $('[data-calc-loyalty]');
  if (calcGoal) {
    calcGoal.addEventListener('change', (e) => {
      if (e.target.name === 'goal') {
        calcState.goal = e.target.value;
        syncChoice(calcGoal);
        updateCalc();
      }
    });
  }
  if (calcMethod) {
    calcMethod.addEventListener('change', (e) => {
      if (e.target.name === 'method') {
        calcState.method = e.target.value;
        syncChoice(calcMethod);
        updateCalc();
      }
    });
  }
  if (calcLoyalty) {
    calcLoyalty.addEventListener('change', (e) => {
      if (e.target.name === 'loyalty') {
        calcState.loyalty = e.target.value;
        syncChoice(calcLoyalty);
        updateCalc();
      }
    });
  }

  const jawStage = $('[data-jaw-state]');
  const allToggle = $('[data-tooth-all]');
  const toothButtons = $$('[data-tooth]');
  function setTooth(region) {
    calcState.tooth = region;
    toothButtons.forEach((btn) => {
      const active = btn.dataset.tooth === region;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (jawStage) jawStage.dataset.jawState = region;
    if (allToggle) {
      const all = region === 'all';
      allToggle.classList.toggle('is-on', all);
      allToggle.setAttribute('aria-pressed', String(all));
    }
    updateCalc();
  }
  toothButtons.forEach((btn) => btn.addEventListener('click', () => setTooth(btn.dataset.tooth)));
  if (allToggle) allToggle.addEventListener('click', () => setTooth('all'));
  $$('[data-jaw-part]').forEach((part) => {
    part.addEventListener('click', () => setTooth(part.dataset.jawPart));
  });
  updateCalc();

  /* ---------------- Testimonials ---------------- */
  const TESTIMONIALS = [
    {
      title: "Priya's smile, transformed",
      desc: "Priya felt self-conscious about the gaps and uneven shape of her teeth. She wanted a natural, brighter smile that still felt like her own — just more balanced, natural, and confidently beautiful.",
      list: [
        'Smile design planning with digital preview',
        'Minimal tooth preparation to preserve enamel',
        'Placement of ultra-thin porcelain veneers'
      ],
      caption: "Priya's smile, before and after — confident, complete, and truly hers.",
      photo: 'assets/img/patient-priya.jpg',
      alt: 'Priya, smiling after her veneer treatment'
    },
    {
      title: "Arjun's confidence, aligned",
      desc: "Arjun had lived with crowding for years and wanted a discreet route to a straighter smile. Clear aligners gave him a precise plan he could follow around a busy schedule — with no metal brackets.",
      list: [
        'Digital scan and 3D aligner simulation',
        'Discreet clear aligner therapy',
        'Fixed retainer and finishing whitening'
      ],
      caption: "Arjun's alignment journey — discreet, precise, and complete.",
      photo: 'assets/img/patient-arjun.jpg',
      alt: 'Arjun, smiling after his orthodontic treatment'
    },
    {
      title: "Meera's smile, rebuilt",
      desc: "Meera lost a front tooth and had started hiding her smile in photographs. A 3D-guided implant and a hand-matched crown restored both her bite and her confidence in a single plan.",
      list: [
        '3D-guided implant placement',
        'Custom shade-matched crown',
        'Soft-tissue and bite refinement'
      ],
      caption: "Meera's restoration — secure, natural, and beautifully matched.",
      photo: 'assets/img/patient-meera.jpg',
      alt: 'Meera, smiling after her implant treatment'
    },
    {
      title: "Ananya's glow, uncovered",
      desc: "Ananya wanted her smile brighter for her wedding, without harsh sensitivity or an unnatural shade. A gentle in-clinic session, paired with custom trays, lifted her smile several shades.",
      list: [
        'Enamel-safe in-clinic whitening',
        'Custom take-home maintenance trays',
        'Sensitivity-aware aftercare plan'
      ],
      caption: "Ananya's whitening — luminous, gentle, and completely natural.",
      photo: 'assets/img/patient-ananya.jpg',
      alt: 'Ananya, smiling after her whitening treatment'
    }
  ];

  const tabs = $$('[data-testimonial]');
  const tTitle = $('[data-t-title]');
  const tDesc = $('[data-t-desc]');
  const tList = $('[data-t-list]');
  const tCaption = $('[data-t-caption]');
  const tPhoto = $('[data-t-photo]');
  const tCount = $('[data-t-count]');
  const dots = $$('.testimonial-dots span');
  let currentStory = 0;

  function showStory(next, focusTab = false) {
    if (!TESTIMONIALS.length) return;
    currentStory = (next + TESTIMONIALS.length) % TESTIMONIALS.length;
    const story = TESTIMONIALS[currentStory];

    if (tTitle) tTitle.textContent = story.title;
    if (tDesc) tDesc.textContent = story.desc;
    if (tList) tList.innerHTML = story.list.map((item) => `<li>${item}</li>`).join('');
    if (tCaption) tCaption.textContent = story.caption;
    if (tPhoto) {
      tPhoto.src = story.photo;
      tPhoto.alt = story.alt;
    }
    if (tCount) tCount.textContent = pad(currentStory + 1);
    tabs.forEach((tab) => {
      const active = Number(tab.dataset.testimonial) === currentStory;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && focusTab) tab.focus();
    });
    dots.forEach((dot, i) => dot.classList.toggle('is-active', i === currentStory));

    if (hasGSAP && !reduceMotion) {
      gsap.fromTo('[data-t-title], [data-t-desc], [data-t-list], [data-t-caption]',
        { y: 9, autoAlpha: 0.35 },
        { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.035, ease: 'power2.out', overwrite: true });
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => showStory(Number(tab.dataset.testimonial)));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        showStory(currentStory + dir, true);
      }
    });
  });
  const tPrev = $('[data-t-prev]');
  const tNext = $('[data-t-next]');
  if (tPrev) tPrev.addEventListener('click', () => showStory(currentStory - 1));
  if (tNext) tNext.addEventListener('click', () => showStory(currentStory + 1));

  /* ---------------- Before / after slider ---------------- */
  const ba = $('#beforeAfter');
  const baHandle = $('#baHandle');
  if (ba && baHandle) {
    let pos = 52;
    let dragging = false;

    const setPos = (value) => {
      pos = clamp(value, 5, 95);
      ba.style.setProperty('--pos', `${pos}%`);
      baHandle.setAttribute('aria-valuenow', String(Math.round(pos)));
    };
    const fromPointer = (e) => {
      const r = ba.getBoundingClientRect();
      setPos(((e.clientX - r.left) / r.width) * 100);
    };

    ba.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      ba.classList.add('is-dragging');
      if (ba.setPointerCapture) {
        try { ba.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      }
      fromPointer(e);
      e.preventDefault();
    });
    ba.addEventListener('pointermove', (e) => {
      if (dragging) fromPointer(e);
    });
    const stop = () => {
      dragging = false;
      ba.classList.remove('is-dragging');
    };
    ba.addEventListener('pointerup', stop);
    ba.addEventListener('pointercancel', stop);

    baHandle.addEventListener('keydown', (e) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft') setPos(pos - 2);
      if (e.key === 'ArrowRight') setPos(pos + 2);
      if (e.key === 'Home') setPos(5);
      if (e.key === 'End') setPos(95);
    });

    $$('img', ba).forEach((img) => img.setAttribute('draggable', 'false'));
    setPos(52);
  }

  /* ---------------- Booking ---------------- */
  const form = $('#bookingForm');
  const success = $('#bookingSuccess');
  if (form) {
    const dateInput = $('#date');
    if (dateInput) {
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      dateInput.min = now.toISOString().slice(0, 10);
    }

    const fields = {
      name: { input: $('#name'), message: 'Please enter your full name.' },
      phone: { input: $('#phone'), message: 'Please enter a valid phone number.' },
      service: { input: $('#service'), message: 'Please choose a service.' },
      date: { input: $('#date'), message: 'Please choose a preferred date.' }
    };

    const setError = (key, message) => {
      const field = fields[key];
      if (!field || !field.input) return;
      const wrap = field.input.closest('.field');
      const error = $(`[data-error-for="${key}"]`);
      if (wrap) wrap.classList.toggle('is-invalid', Boolean(message));
      if (error) error.textContent = message || '';
      field.input.setAttribute('aria-invalid', message ? 'true' : 'false');
    };

    Object.entries(fields).forEach(([key, field]) => {
      if (!field.input) return;
      const clear = () => setError(key, '');
      field.input.addEventListener('input', clear);
      field.input.addEventListener('change', clear);
    });

    const queryService = new URLSearchParams(window.location.search).get('service');
    if (queryService && fields.service.input) {
      const match = Array.from(fields.service.input.options).find(
        (opt) => opt.value === queryService || opt.textContent.trim() === queryService
      );
      if (match) {
        fields.service.input.value = match.value;
        fields.service.input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstInvalid = null;

      const name = fields.name.input;
      if (!name.value.trim() || name.value.trim().length < 2) {
        setError('name', fields.name.message);
        firstInvalid = firstInvalid || name;
      } else {
        setError('name', '');
      }

      const phone = fields.phone.input;
      if (!/^[+()\d][\d\s()+-]{6,}$/.test(phone.value.trim())) {
        setError('phone', fields.phone.message);
        firstInvalid = firstInvalid || phone;
      } else {
        setError('phone', '');
      }

      const service = fields.service.input;
      if (!service.value) {
        setError('service', fields.service.message);
        firstInvalid = firstInvalid || service;
      } else {
        setError('service', '');
      }

      const date = fields.date.input;
      if (!date.value) {
        setError('date', fields.date.message);
        firstInvalid = firstInvalid || date;
      } else {
        setError('date', '');
      }

      if (firstInvalid) {
        firstInvalid.focus();
        toast('A few details need your attention before we can send this.');
        return;
      }

      form.hidden = true;
      if (success) {
        success.hidden = false;
        const heading = $('h3', success);
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        }
        success.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }
      toast('Request received — we will confirm within one working day.');
    });

    const again = $('[data-book-again]');
    if (again) {
      again.addEventListener('click', () => {
        form.reset();
        if (dateInput) dateInput.min = dateInput.min;
        form.hidden = false;
        if (success) success.hidden = true;
        Object.keys(fields).forEach((key) => setError(key, ''));
        const name = fields.name.input;
        if (name) name.focus();
      });
    }
  }

  /* ---------------- Service cards ---------------- */
  const SERVICE_OPTION = {
    aesthetic: 'Aesthetic dentistry',
    ortho: 'Orthodontics',
    implant: 'Implantology',
    whitening: 'Whitening',
    surgical: 'Surgical dentistry'
  };

  $$('.service-card').forEach((card) => {
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    const serviceName = $('h3', card) ? $('h3', card).textContent.trim() : 'a treatment';

    const openService = () => {
      const option = SERVICE_OPTION[card.dataset.service];
      const booking = $('#book');
      if (!booking) {
        const service = option || 'General consultation';
        window.location.href = `contact.html?service=${encodeURIComponent(service)}`;
        return;
      }
      const select = $('#service');
      if (select && option) {
        select.value = option;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      toast(`Interested in ${serviceName ? serviceName.toLowerCase() : 'a treatment'}? Choose a date and we will take care of the rest.`);
      scrollToTarget(booking);
    };

    card.addEventListener('click', openService);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openService();
      }
    });
  });

  /* ---------------- Remote consultation ---------------- */
  const remote = $('[data-remote]');
  if (remote) {
    remote.addEventListener('click', () => {
      const booking = $('#book');
      if (!booking) {
        window.location.href = 'contact.html?service=General%20consultation';
        return;
      }
      const select = $('#service');
      if (select && !select.value) {
        select.value = 'General consultation';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      toast('Remote consultations are available — request a visit and we will send a secure video link.');
      scrollToTarget(booking);
    });
  }
})();
