window.addEventListener('DOMContentLoaded', () => {
  'use strict';

  /* ------------------------------------------------------------------
     Feature detection
  ------------------------------------------------------------------ */
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const hasLenis = !!(window.Lenis);
  const finePointer = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  const motionEnabled = hasGsap && !reducedMotion;
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);

  /* ------------------------------------------------------------------
     Smooth scroll (Lenis) wired into ScrollTrigger
  ------------------------------------------------------------------ */
  let lenis = null;
  if (hasLenis && !reducedMotion && finePointer) {
    try {
      lenis = new Lenis({ duration: 1.05, easing: (t) => 1 - Math.pow(1 - t, 3), smoothWheel: true });
      document.documentElement.classList.add('has-lenis');
      lenis.on('scroll', () => { if (hasGsap) ScrollTrigger.update(); });
      const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
      if (hasGsap) gsap.ticker.lagSmoothing(0);
    } catch (e) { lenis = null; }
  }
  const smoothScrollTo = (target, offset = -18) => {
    if (lenis) { lenis.scrollTo(target, { offset }); return; }
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el) el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  /* ------------------------------------------------------------------
     Header: scroll progress, hide-on-scroll-down, light/dark theming
  ------------------------------------------------------------------ */
  const header = document.querySelector('.site-header');
  const progress = document.querySelector('.scroll-progress span');
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileNav = document.querySelector('#mobile-nav');
  const themedSections = [...document.querySelectorAll('[data-theme="dark"]')];

  let lastY = window.scrollY;
  let scrollQueued = false;

  // scrollHeight / innerHeight fuerzan un reflow al leerse. Antes se leían en
  // CADA evento de scroll (y Lenis dispara ~60/s), así que el navegador
  // recalculaba el layout en cada frame. Ahora se cachean y sólo se
  // recalculan cuando algo puede haberlos cambiado.
  let maxScroll = 0;
  const measure = () => {
    maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  };
  measure();
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('load', measure);

  const currentThemeAtHeader = () => {
    const y = (header.offsetHeight || 83) * 0.6;
    for (const section of themedSections) {
      const r = section.getBoundingClientRect();
      if (r.top <= y && r.bottom >= y) return 'dark';
    }
    return 'light';
  };

  const glowEl = document.querySelector('.cursor-glow');

  // Todo el trabajo de scroll ocurre una vez por frame, no una vez por evento.
  const refreshScrollUi = () => {
    scrollQueued = false;
    const y = window.scrollY;
    const percentage = maxScroll > 0 ? (y / maxScroll) * 100 : 0;
    if (progress) progress.style.width = `${percentage}%`;
    header.classList.toggle('is-scrolled', y > 30);

    const goingDown = y > lastY && y > 140;
    header.classList.toggle('hide-up', goingDown && !mobileNav.classList.contains('open'));
    lastY = y;

    const theme = currentThemeAtHeader();
    header.classList.toggle('on-light', theme === 'light');
    glowEl?.classList.toggle('on-light', theme === 'light');
    glowEl?.classList.toggle('on-dark', theme === 'dark');
  };
  const queueScrollUi = () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(refreshScrollUi);
  };
  window.addEventListener('scroll', queueScrollUi, { passive: true });
  refreshScrollUi();

  /* ------------------------------------------------------------------
     Mobile navigation
  ------------------------------------------------------------------ */
  // .mobile-nav sigue en visibility:hidden durante los .45s de la transición,
  // y un elemento invisible no acepta foco: llamar a focus() de inmediato no
  // hace nada. Se espera a que termine, con un plazo de seguridad por si el
  // transitionend no llega (reduced-motion, pestaña en segundo plano).
  const focusFirstNavLink = () => {
    const first = mobileNav.querySelector('a');
    if (!first) return;
    let done = false;
    const apply = () => {
      if (done || !mobileNav.classList.contains('open')) return;
      done = true;
      first.focus();
    };
    if (getComputedStyle(mobileNav).visibility === 'visible') { apply(); return; }
    mobileNav.addEventListener('transitionend', apply, { once: true });
    window.setTimeout(apply, 550);
  };

  const closeMobileNav = () => {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Abrir navegación');
    mobileNav.classList.remove('open');
    mobileNav.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('nav-open');
  };
  menuToggle.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') === 'true';
    if (open) { closeMobileNav(); return; }
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', 'Cerrar navegación');
    mobileNav.classList.add('open');
    mobileNav.setAttribute('aria-hidden', 'false');
    document.body.classList.add('nav-open');
    focusFirstNavLink();
  });
  mobileNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMobileNav));

  // Escape cierra el menú y devuelve el foco al botón que lo abrió — sin esto
  // el foco quedaba suelto detrás de una capa a pantalla completa.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
    closeMobileNav();
    menuToggle.focus();
  });

  /* ------------------------------------------------------------------
     Anchor links -> smooth scroll (Lenis-aware), closes mobile nav
  ------------------------------------------------------------------ */
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      event.preventDefault();
      closeMobileNav();
      smoothScrollTo(target, -18);
      history.pushState(null, '', id);
    });
  });

  /* ------------------------------------------------------------------
     Cursor-light signature: soft glow that trails the pointer,
     brighter over dark sections. Desktop / fine-pointer only.
  ------------------------------------------------------------------ */
  const glow = document.querySelector('.cursor-glow');
  if (glow && finePointer && !reducedMotion) {
    let gx = window.innerWidth / 2, gy = window.innerHeight / 2, tx = gx, ty = gy;
    let active = false;
    let running = false;

    // El bucle se apaga solo cuando el brillo ya alcanzó al puntero. Antes
    // corría indefinidamente aunque el ratón llevara minutos quieto.
    const loop = () => {
      gx += (tx - gx) * 0.14;
      gy += (ty - gy) * 0.14;
      glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      if (Math.abs(tx - gx) < 0.5 && Math.abs(ty - gy) < 0.5) { running = false; return; }
      requestAnimationFrame(loop);
    };
    const start = () => {
      if (running) return;
      running = true;
      requestAnimationFrame(loop);
    };

    window.addEventListener('mousemove', (e) => {
      tx = e.clientX; ty = e.clientY;
      if (!active) { active = true; glow.classList.add('is-active'); gx = tx; gy = ty; }
      start();
    }, { passive: true });
    window.addEventListener('mouseleave', () => { active = false; glow.classList.remove('is-active'); });
  }

  /* ------------------------------------------------------------------
     Magnetic buttons
  ------------------------------------------------------------------ */
  if (finePointer && !reducedMotion) {
    document.querySelectorAll('.magnetic').forEach((el) => {
      const strength = el.classList.contains('round-link') ? 0.35 : 0.28;
      const maxMove = el.classList.contains('round-link') ? 16 : 10;
      const moveX = hasGsap ? gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' }) : null;
      const moveY = hasGsap ? gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' }) : null;
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = Math.max(Math.min((e.clientX - (r.left + r.width / 2)) * strength, maxMove), -maxMove);
        const dy = Math.max(Math.min((e.clientY - (r.top + r.height / 2)) * strength, maxMove), -maxMove);
        if (moveX && moveY) { moveX(dx); moveY(dy); }
        else { el.style.transform = `translate(${dx}px, ${dy}px)`; }
      });
      el.addEventListener('mouseleave', () => {
        if (moveX && moveY) { moveX(0); moveY(0); }
        else { el.style.transform = 'translate(0,0)'; }
      });
    });
  }

  /* ------------------------------------------------------------------
     Subtle 3D tilt on project cards
  ------------------------------------------------------------------ */
  if (finePointer && !reducedMotion) {
    document.querySelectorAll('.project-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------------
     Hero video: graceful fallback if it can't play
  ------------------------------------------------------------------ */
  // Conexión limitada o ahorro de datos activo: no se pide vídeo ninguno.
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = !!(connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType || '')));
  const skipVideo = reducedMotion || saveData;

  const heroMedia = document.querySelector('[data-hero-media]');
  const heroVideo = heroMedia?.querySelector('.hero-video');
  if (heroVideo) {
    if (skipVideo) {
      // El póster cuenta la misma historia por 30 KB en vez de 1.2 MB, y bajo
      // prefers-reduced-motion un bucle de vídeo es justo lo que no se quiere.
      heroMedia.classList.add('poster-only');
    } else {
      heroVideo.addEventListener('error', () => heroMedia.classList.add('video-failed'));
      const tryPlay = () => {
        const playPromise = heroVideo.play();
        if (playPromise && playPromise.catch) playPromise.catch(() => heroMedia.classList.add('video-failed'));
      };

      // El <video> viene con preload="none": hasta acá no ha tocado la red.
      // Arranca después de load para no competir con el CSS, las fuentes y
      // el póster, que son lo que decide el LCP.
      let heroStarted = false;
      const startHeroVideo = () => {
        if (heroStarted) return;
        heroStarted = true;
        heroVideo.preload = 'auto';
        tryPlay();
        // Ya descargándose, se pausa fuera de pantalla para no gastar batería.
        if ('IntersectionObserver' in window) {
          new IntersectionObserver((entries) => entries.forEach((entry) => {
            if (entry.isIntersecting) tryPlay();
            else heroVideo.pause();
          }), { threshold: 0.05 }).observe(heroVideo);
        }
      };
      if (document.readyState === 'complete') startHeroVideo();
      else window.addEventListener('load', startHeroVideo, { once: true });
    }
  }

  /* ------------------------------------------------------------------
     Case-feature window video: lazy-loaded only when it scrolls near
  ------------------------------------------------------------------ */
  const lazyVideo = skipVideo ? null : document.querySelector('[data-lazy-video]');
  if (lazyVideo && 'IntersectionObserver' in window) {
    const src = lazyVideo.dataset.lazyVideo;
    const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) {
        if (!lazyVideo.src) {
          const source = document.createElement('source');
          source.src = src; source.type = 'video/mp4';
          lazyVideo.appendChild(source);
          lazyVideo.load();
        }
        lazyVideo.play().catch(() => {});
      } else { lazyVideo.pause(); }
    }), { rootMargin: '250px 0px' });
    io.observe(lazyVideo);
  }

  /* ------------------------------------------------------------------
     Animated counters (stats row)
  ------------------------------------------------------------------ */
  document.querySelectorAll('[data-counter]').forEach((el) => {
    const target = parseFloat(el.dataset.counter) || 0;
    const suffix = el.dataset.suffix || '';
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      if (reducedMotion) { el.textContent = target + suffix; return; }
      const obj = { v: 0 };
      const render = () => { el.textContent = Math.round(obj.v) + suffix; };
      if (hasGsap) {
        gsap.to(obj, { v: target, duration: 1.5, ease: 'power2.out', onUpdate: render });
      } else {
        const start = performance.now();
        const dur = 1200;
        const step = (now) => {
          const p = Math.min(1, (now - start) / dur);
          obj.v = target * (1 - Math.pow(1 - p, 3));
          render();
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries, obs) => entries.forEach((entry) => {
        if (entry.isIntersecting) { run(); obs.disconnect(); }
      }), { threshold: 0.6 }).observe(el);
    } else { run(); }
  });

  /* ------------------------------------------------------------------
     GSAP scroll storytelling
  ------------------------------------------------------------------ */
  if (motionEnabled) {
    // Hero: line-mask reveal + eyebrow/scroll-cue/bottom fade
    const heroTimeline = gsap.timeline({ delay: 0.15 });
    heroTimeline
      .set('.split-line', { yPercent: 115 })
      .set('.hero-reveal', { y: 16, opacity: 0 })
      .to('.split-line', { yPercent: 0, duration: 1.05, stagger: 0.12, ease: 'power4.out' }, 0.1)
      .to('.hero-reveal', { y: 0, opacity: 1, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 0.35);

    gsap.to('.hero-grid-overlay', { opacity: 0.18, duration: 2.2, ease: 'power1.out' });

    // ----------------------------------------------------------------
    // Unified scroll-reveal system. Every meaningful block on the page
    // carries either data-reveal (animates itself in) or data-reveal-group
    // (animates its direct children in, staggered) — one shared config,
    // one trigger per element, and toggleActions locked to play-once so
    // things appear as you scroll down and simply stay put (no flicker
    // if the visitor scrolls back up past something already shown).
    // ----------------------------------------------------------------
    const REVEAL = { y: 38, duration: 0.9, ease: 'power3.out' };
    const revealOnce = { toggleActions: 'play none none none' };

    gsap.utils.toArray('[data-reveal]').forEach((el) => {
      const fadeOnly = el.hasAttribute('data-reveal-fade');
      gsap.from(el, {
        opacity: 0,
        y: fadeOnly ? 0 : REVEAL.y,
        duration: REVEAL.duration,
        ease: REVEAL.ease,
        clearProps: 'all',
        scrollTrigger: { trigger: el, start: 'top 88%', ...revealOnce }
      });
    });

    gsap.utils.toArray('[data-reveal-group]').forEach((group) => {
      const items = [...group.children];
      if (!items.length) return;
      gsap.from(items, {
        opacity: 0,
        y: REVEAL.y,
        duration: REVEAL.duration,
        stagger: 0.1,
        ease: REVEAL.ease,
        clearProps: 'all',
        scrollTrigger: { trigger: group, start: 'top 87%', ...revealOnce }
      });
    });

    // Process: pinned exploded-device story
    const layerTimeline = gsap.timeline({ scrollTrigger: { trigger: '.process', start: 'top top', end: '+=140%', scrub: 1.1, pin: '.process-sticky', anticipatePin: 1 } });
    layerTimeline
      .from('.process-copy .eyebrow, .process-copy h2, .process-copy > p:last-child', { y: 40, opacity: 0, stagger: 0.16, duration: 0.55 })
      .to('.layer-design', { x: 90, y: -70, rotate: 10, duration: 1 }, 0.2)
      .to('.layer-code', { x: 45, y: -25, rotate: 5, duration: 1 }, 0.2)
      .to('.layer-seo', { x: -45, y: 30, rotate: -5, duration: 1 }, 0.2)
      .to('.layer-result', { x: -88, y: 72, rotate: -10, duration: 1 }, 0.2)
      .to('.layer-index', { opacity: 0, duration: 0.4 }, 0.25)
      .to('.device-layer', { scale: 0.93, duration: 0.8 }, 1.2)
      .to('.device-layer', { scale: 1, duration: 0.6 }, 2.1);

    // Case feature window: gentle parallax on the embedded clip
    gsap.to('.window-media', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.case-feature', start: 'top bottom', end: 'bottom top', scrub: true } });
  } else {
    // No-motion fallback: make sure everything is simply visible.
    document.querySelectorAll('.split-line, .hero-reveal, [data-reveal]').forEach((el) => { el.style.transform = 'none'; el.style.opacity = '1'; });
    document.querySelectorAll('[data-reveal-group]').forEach((group) => {
      [...group.children].forEach((child) => { child.style.transform = 'none'; child.style.opacity = '1'; });
    });
  }

  /* ------------------------------------------------------------------
     Active nav link tracking
  ------------------------------------------------------------------ */
  const navLinks = [...document.querySelectorAll('#site-nav a')];
  const navSections = navLinks.map((link) => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const navObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navLinks.forEach((link) => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
    }), { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    navSections.forEach((section) => navObserver.observe(section));
  }

  /* ------------------------------------------------------------------
     Narrative sticky story steps
  ------------------------------------------------------------------ */
  const storySteps = [...document.querySelectorAll('.story-step')];
  const storyProgress = document.querySelector('.story-progress span');
  if (storySteps.length && 'IntersectionObserver' in window) {
    const storyObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      storySteps.forEach((step) => step.classList.toggle('is-active', step === entry.target));
      const index = storySteps.indexOf(entry.target) + 1;
      if (storyProgress) storyProgress.style.width = `${(index / storySteps.length) * 100}%`;
    }), { rootMargin: '-30% 0px -45% 0px', threshold: 0.25 });
    storySteps.forEach((step) => storyObserver.observe(step));
  }

  /* ------------------------------------------------------------------
     FAQ accordion (grid-rows based — no max-height guessing)
  ------------------------------------------------------------------ */
  document.querySelectorAll('.faq-item button').forEach((button) => button.addEventListener('click', () => {
    const item = button.closest('.faq-item');
    const shouldOpen = !item.classList.contains('open');
    document.querySelectorAll('.faq-item').forEach((faq) => {
      faq.classList.remove('open');
      faq.querySelector('button').setAttribute('aria-expanded', 'false');
    });
    item.classList.toggle('open', shouldOpen);
    button.setAttribute('aria-expanded', String(shouldOpen));
  }));

  /* ------------------------------------------------------------------
     Demo toast
  ------------------------------------------------------------------ */
  const demoToast = document.createElement('div');
  demoToast.className = 'demo-toast';
  demoToast.setAttribute('role', 'status');
  document.body.append(demoToast);
  document.querySelectorAll('[data-demo-toast]').forEach((button) => button.addEventListener('click', () => {
    demoToast.textContent = button.dataset.demoToast;
    demoToast.classList.add('show');
    window.setTimeout(() => demoToast.classList.remove('show'), 2800);
  }));

  /* ------------------------------------------------------------------
     Contact form — inline AJAX submit (fixes full-page redirect),
     inline validation, accessible status messaging.
  ------------------------------------------------------------------ */
  const form = document.querySelector('.contact-form');
  if (form) {
    const statusBox = form.querySelector('.form-status');
    const sendButton = form.querySelector('.send-button');
    const sendLabel = sendButton?.querySelector('span');

    const showFieldError = (name, show) => {
      const err = form.querySelector(`[data-error-for="${name}"]`);
      if (err) err.classList.toggle('show', show);
    };

    const validate = () => {
      let ok = true;
      const nombre = form.nombre.value.trim();
      const email = form.email.value.trim();
      const mensaje = form.mensaje.value.trim();
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      showFieldError('nombre', nombre.length === 0); if (!nombre) ok = false;
      showFieldError('email', !emailOk); if (!emailOk) ok = false;
      showFieldError('mensaje', mensaje.length === 0); if (!mensaje) ok = false;
      return ok;
    };

    ['nombre', 'email', 'mensaje'].forEach((name) => {
      form[name]?.addEventListener('input', () => showFieldError(name, false));
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      statusBox.classList.remove('show', 'ok', 'err');
      if (!validate()) return;

      sendButton.disabled = true;
      if (sendLabel) sendLabel.textContent = 'Enviando…';

      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' }
        });
        if (response.ok) {
          statusBox.textContent = 'Mensaje enviado. Te responderemos muy pronto — gracias por escribir.';
          statusBox.classList.add('show', 'ok');
          form.reset();
        } else {
          throw new Error('bad-response');
        }
      } catch (err) {
        statusBox.innerHTML = 'No pudimos enviar el mensaje. Escríbenos directo por <a href="mailto:ingeniero.sanchez.06@gmail.com" style="text-decoration:underline">email</a> o <a href="https://wa.me/573052624583" target="_blank" rel="noopener" style="text-decoration:underline">WhatsApp</a>.';
        statusBox.classList.add('show', 'err');
      } finally {
        sendButton.disabled = false;
        if (sendLabel) sendLabel.textContent = 'Enviar mensaje';
      }
    });
  }

  /* ------------------------------------------------------------------
     Done — recalc ScrollTrigger once everything (fonts, video) settles
  ------------------------------------------------------------------ */
  window.addEventListener('load', () => { if (hasGsap) ScrollTrigger.refresh(); });
});
