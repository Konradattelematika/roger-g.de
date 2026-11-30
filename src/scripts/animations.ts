// Animations-Setup: Lenis (Smooth Scroll) + GSAP.
// Hero-Intro mit SplitText-Buchstaben-Pop, Parallax, Float-/Wiggle-Loops,
// orchestrierte Termin-Sequenz, Windrad (Abgeblasen-Kopf: dreht nur im Viewport,
// Scrollen „pustet“ es an), generische Scroll-Reveals.
// Respektiert prefers-reduced-motion vollständig (dann: alles statisch).

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

const prefersReducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches;

if (!prefersReducedMotion) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const isDesktop = window.matchMedia('(min-width: 900px)').matches;

  // ── Smooth Scroll ──────────────────────────────────────────────
  const lenis = new Lenis({ lerp: 0.12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Anker-Links über Lenis scrollen (statt hartem Sprung)
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = document.querySelector<HTMLElement>(
        a.getAttribute('href') ?? ''
      );
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -12 });
    });
  });

  // ── Hero-Intro ─────────────────────────────────────────────────
  // "ROGER G." poppt Buchstabe für Buchstabe rein wie aufgeklebte Sticker.
  // A11y: statt SplitTexts aria-label (auf <span> verboten) bekommt der
  // Screenreader eine sr-only-Kopie, die Buchstaben-Spans werden versteckt.
  const nameEl = document.querySelector<HTMLElement>('[data-hero="name"]');
  const split = new SplitText(nameEl, { type: 'chars', aria: 'none' });
  if (nameEl) {
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = nameEl.textContent;
    nameEl.setAttribute('aria-hidden', 'true');
    nameEl.before(sr);
  }

  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .from('[data-hero="kicker"]', { y: -22, autoAlpha: 0, duration: 0.45 })
    .from(
      split.chars,
      {
        yPercent: 55,
        scale: 0.3,
        rotation: () => gsap.utils.random(-22, 22),
        autoAlpha: 0,
        duration: 0.65,
        ease: 'back.out(1.9)',
        stagger: 0.055,
      },
      '-=0.15'
    )
    .from('[data-hero="line"]', { y: 26, autoAlpha: 0, duration: 0.5 }, '-=0.3')
    .from('[data-hero="sub"]', { y: 20, autoAlpha: 0, duration: 0.45 }, '-=0.25')
    .from(
      '[data-hero="cta"] > a',
      // clearProps: .btn hat eine CSS-Transition auf transform – sonst bleibt der Button
      // mit verfälschtem Endwert (translateY 18px) stehen und der Hover-Effekt greift nicht
      { y: 18, autoAlpha: 0, duration: 0.4, stagger: 0.08, clearProps: 'transform' },
      '-=0.25'
    );
  // „Nächste Show" fehlt, wenn keine Show mehr bevorsteht (Hero.astro) –
  // ohne diese Prüfung meldet GSAP „target not found" in der Konsole.
  if (document.querySelector('[data-hero="next"]')) {
    intro.from('[data-hero="next"]', { autoAlpha: 0, duration: 0.4 }, '-=0.15');
  }
  intro
    // Sticker knallt wie ein Stempel drauf
    .from(
      '[data-hero="sticker"]',
      {
        scale: 2.4,
        rotation: 45,
        autoAlpha: 0,
        duration: 0.4,
        ease: 'back.in(1.7)',
      },
      '-=0.2'
    )
    .from(
      '.hero-star',
      { scale: 0, autoAlpha: 0, duration: 0.4, ease: 'back.out(2.5)', stagger: 0.08 },
      '<'
    );

  // Plakatmotiv: Desktop schwebt rein, mobil sanfter Ken-Burns-Zoom.
  // Bewusst OHNE Alpha, damit das LCP-Bild nie versteckt wird.
  if (isDesktop) {
    intro.from(
      '[data-hero="stage"]',
      { y: 54, rotate: 7, duration: 0.8, ease: 'back.out(1.2)' },
      0.3
    );
  } else {
    intro.from(
      '[data-hero="media"] img',
      { scale: 1.14, duration: 1.6, ease: 'power2.out' },
      0
    );
  }

  // ── Dauer-Loops (dezent, nach dem Intro) ───────────────────────
  if (isDesktop) {
    gsap.to('[data-hero="stage"]', {
      y: 12,
      duration: 2.6,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: 1.4,
    });
  }
  gsap.to('[data-hero="sticker"]', {
    rotation: '+=5',
    duration: 1.9,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
    delay: 1.6,
  });
  gsap.utils.toArray<HTMLElement>('.hero-star').forEach((el, i) => {
    gsap.to(el, {
      scale: 0.7,
      opacity: 0.55,
      duration: 1.2 + i * 0.3,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: 1.2 + i * 0.4,
    });
  });

  // ── Hero-Parallax beim Wegscrollen ─────────────────────────────
  const heroScrub = gsap.timeline({
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom top',
      scrub: true,
    },
  });
  heroScrub.to('.hero-inner, .hero-abg-inner', { yPercent: -12, autoAlpha: 0.25 }, 0);
  if (isDesktop) {
    heroScrub.to('[data-hero="stage"]', { yPercent: 10, rotate: 4.5 }, 0);
  } else if (!document.querySelector('.hero-abg')) {
    // nur beim Vollbild-Plakat; im Abgeblasen-Hero sitzt das Foto im Rahmen
    heroScrub.to('[data-hero="media"] img', { yPercent: -6 }, 0);
  }

  // ── Termin-Sektionen: je EINE orchestrierte Scroll-Sequenz ─────
  // Headline zieht auf, Reihen kaskadieren, die Bubble-Daten "stempeln" nach.
  // Gilt für jede .dates-section (Try Out Tour + So Freunde).
  gsap.utils.toArray<HTMLElement>('.dates-section').forEach((section) => {
    const q = gsap.utils.selector(section);
    const datesTl = gsap.timeline({
      defaults: { ease: 'power2.out' },
      scrollTrigger: { trigger: section, start: 'top 75%' },
    });
    if (q('.abg-head').length) {
      // Abgeblasen-Kopf: Foto fällt wie ein Sticker rein, Windrad und Schriftzug poppen nach
      // Kompakter Kopf (Hero zeigt die Tour schon groß) hat kein Foto/Windrad
      if (q('.abg-photo').length) {
        datesTl
          .from(q('.abg-photo'), { y: 46, rotation: -7, autoAlpha: 0, duration: 0.6, ease: 'back.out(1.4)' })
          .from(q('.abg-pinwheel'), { scale: 0, rotation: -120, transformOrigin: '50% 32%', duration: 0.5, ease: 'back.out(2)' }, '-=0.25')
          .from(q('.abg-kicker'), { scale: 0, autoAlpha: 0, duration: 0.35, ease: 'back.out(2.2)' }, '<0.1');
      }
      datesTl
        .from(q('.abg-wordmark'), { scale: 0.7, y: 24, autoAlpha: 0, duration: 0.5, ease: 'back.out(1.8)' }, q('.abg-photo').length ? '-=0.3' : 0)
        .from(q('.abg-intro'), { y: 18, autoAlpha: 0, duration: 0.4 }, '-=0.2');
    } else {
      datesTl
        .from(q('.section-title'), { y: 40, autoAlpha: 0, duration: 0.5 })
        .from(q('.annotation'), { x: -18, autoAlpha: 0, duration: 0.4 }, '-=0.25');
    }
    // Karten + Jahreszahlen erscheinen, wenn SIE ins Bild kommen (ScrollTrigger.batch) – vorher lief
    // eine einzige Kette über alle Karten der Sektion, bei 42 Abgeblasen-Terminen kamen die letzten
    // erst ~4 s später (30.11.2026).
    // Nur opacity, NICHT autoAlpha: visibility:hidden nähme die Ticketlinks noch nicht gescrollter
    // Karten aus der Tab-Reihenfolge (Review 30.11.2026). Fokus macht die Karte sofort sichtbar.
    const rows = q('.date-row, .dates-year');
    gsap.set(rows, { y: 36, opacity: 0 });
    section.addEventListener('focusin', (e) => {
      const row = (e.target as Element).closest('.date-row');
      if (row && Number(gsap.getProperty(row, 'opacity')) < 1) {
        gsap.to(row, { y: 0, opacity: 1, duration: 0.2, overwrite: true });
      }
    });
    ScrollTrigger.batch(rows, {
      start: 'top 92%',
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, { y: 0, opacity: 1, duration: 0.55, ease: 'power2.out', stagger: 0.08, overwrite: true });
        const bigs = batch.flatMap((el) => [...el.querySelectorAll('.date-big')]);
        if (bigs.length) {
          gsap.from(bigs, {
            scale: 0.55,
            rotate: -6,
            transformOrigin: 'left center',
            ease: 'back.out(2)',
            duration: 0.45,
            stagger: 0.08,
            delay: 0.12,
          });
        }
      },
    });

    // Watermark wandert langsam mit dem Scroll
    const watermark = q('.dates-watermark');
    if (watermark.length) {
      gsap.to(watermark, {
        yPercent: 24,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    }
  });

  // ── Windrad (Abgeblasen): dreht nur im Viewport, Scrollen „pustet“ es an ──
  gsap.utils.toArray<SVGGElement>('.abg-pinwheel-blades').forEach((blades) => {
    const spin = gsap.to(blades, { rotation: 360, svgOrigin: '0 0', duration: 6, ease: 'none', repeat: -1, paused: true });
    // Im Hero erst nach dem Intro drehen – sonst kostet das Dauerdrehen beim Laden
    // ~300 ms Main-Thread (Lighthouse-TBT, gemessen 26.11.2026)
    let ready = !blades.closest('header');
    const st = ScrollTrigger.create({
      trigger: blades.closest('section, header'),
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive && ready ? spin.play() : spin.pause()),
      onUpdate: (self) => {
        if (!ready) return;
        const boost = gsap.utils.clamp(1, 9, 1 + Math.abs(self.getVelocity()) / 250);
        gsap.to(spin, { timeScale: boost, duration: 0.2, overwrite: true });
        gsap.to(spin, { timeScale: 1, duration: 1.8, delay: 0.25, ease: 'power2.out' });
      },
    });
    if (!ready) {
      intro.eventCallback('onComplete', () => {
        ready = true;
        if (st.isActive) spin.play();
      });
    }
  });

  // ── Generische Scroll-Reveals ──────────────────────────────────
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 40,
      autoAlpha: 0,
      duration: 0.7,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
}
