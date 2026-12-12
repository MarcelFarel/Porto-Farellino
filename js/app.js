/**
 * Main Application Entry — Milestones 1 & 2
 * Orchestrates theme sync, Hero Genie crystal orb scroll stage,
 * Overview word-by-word scroll-scrub reveal, Section 3 3D Selected Work + Modal,
 * active pill nav spy, and scroll-reveal fallback.
 */

import { initTheme, getResolvedTheme } from './theme.js';
import { createDropletHero } from './webgl-droplet.js?v=perf1';
import { initWorkStage } from './work-stage.js?v=proj4';
import { createContactRipple } from './ripple-contact.js?v=motion1';
import { initPreloader } from './preloader.js?v=perf2';
import { initMotionSections } from './motion-sections.js?v=phys2';

function initHeroScrollStage(droplet) {
  const heroStage = document.getElementById('heroStage');
  if (!heroStage) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function updateProgress() {
    if (reducedMotion.matches) {
      heroStage.style.setProperty('--hero-progress', '1');
      heroStage.classList.add('is-revealed');
      droplet.setScrollProgress(1);
      return;
    }

    const rect = heroStage.getBoundingClientRect();
    const scrollable = Math.max(heroStage.offsetHeight - window.innerHeight, 1);
    const raw = Math.min(Math.max(-rect.top / scrollable, 0), 1);

    heroStage.style.setProperty('--hero-progress', raw.toFixed(4));
    heroStage.classList.toggle('is-revealed', raw > 0.25);
    droplet.setScrollProgress(raw);
  }

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          updateProgress();
          ticking = false;
        });
      }
    },
    { passive: true }
  );

  window.addEventListener('resize', updateProgress, { passive: true });
  reducedMotion.addEventListener('change', updateProgress);
  updateProgress();
}

/**
 * Saadullah-Inspired Word-by-Word Scroll Scrub Reveal on Overview Statement
 */
function initWordScrubReveal() {
  const heading = document.getElementById('overviewHeading');
  if (!heading) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Wrap text words inside <span class="scrub-word"> while preserving inline <em>
  const wordSpans = [];
  function wrapNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parts = node.textContent.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const span = document.createElement('span');
          span.className = 'scrub-word';
          span.textContent = part;
          wordSpans.push(span);
          frag.appendChild(span);
        }
      }
      node.replaceWith(frag);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      Array.from(node.childNodes).forEach(wrapNode);
    }
  }
  wrapNode(heading);

  if (wordSpans.length === 0) return;

  function updateWords() {
    if (reducedMotion.matches) {
      wordSpans.forEach((s) => (s.style.opacity = '1'));
      return;
    }

    const rect = heading.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    // Start illuminating as heading enters lower 86% of viewport, finish by upper 32%
    const startY = vh * 0.88;
    const endY = vh * 0.28;
    const progress = Math.min(Math.max((startY - rect.top) / Math.max(startY - endY, 1), 0), 1);

    const total = wordSpans.length;
    for (let i = 0; i < total; i++) {
      const wordStart = (i / total) * 0.82;
      const wordEnd = wordStart + 0.22;
      const local = Math.min(Math.max((progress - wordStart) / (wordEnd - wordStart), 0), 1);
      wordSpans[i].style.opacity = (0.16 + local * 0.84).toFixed(3);
    }
  }

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          updateWords();
          ticking = false;
        });
      }
    },
    { passive: true }
  );

  window.addEventListener('resize', updateWords, { passive: true });
  reducedMotion.addEventListener('change', updateWords);
  updateWords();
}

function initScrollSpy() {
  const navLinks = Array.from(document.querySelectorAll('.pill-nav__link'));
  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute('href')?.replace('#', '');
      return id ? document.getElementById(id) : null;
    })
    .filter(Boolean);

  if (sections.length === 0) return;

  function setActive(activeId) {
    for (const link of navLinks) {
      const isMatch = link.getAttribute('href') === `#${activeId}`;
      link.classList.toggle('is-active', isMatch);
      if (isMatch) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 48) {
        setActive(sections[sections.length - 1].id);
        return;
      }
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible[0]) {
        setActive(visible[0].target.id);
      }
    },
    {
      rootMargin: '-25% 0px -55% 0px',
      threshold: [0.02, 0.15, 0.4],
    }
  );

  window.addEventListener(
    'scroll',
    () => {
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 48) {
        setActive(sections[sections.length - 1].id);
      }
    },
    { passive: true }
  );

  sections.forEach((sec) => observer.observe(sec));
}

function initScrollRevealFallback() {
  const supportsViewTimeline =
    window.CSS?.supports?.('(animation-timeline: view()) and (animation-range: entry)');
  const prefersMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

  if (supportsViewTimeline || !prefersMotion) return;

  const targets = document.querySelectorAll('.reveal-on-scroll');
  if (targets.length === 0) return;

  targets.forEach((el) => el.classList.add('js-reveal-pending'));

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.14 }
  );

  targets.forEach((el) => observer.observe(el));
}

function initCopyEmail(contactRipple) {
  const btn = document.getElementById('copyEmailBtn');
  const label = document.getElementById('copyEmailLabel');
  const status = document.getElementById('copyEmailStatus');
  if (!btn || !label) return;

  const email = btn.dataset.email || 'farellino.audric@binus.ac.id';
  let resetTimer = 0;

  btn.addEventListener('click', async () => {
    const rect = btn.getBoundingClientRect();
    contactRipple?.burst?.(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      ta.remove();
    }

    if (copied) {
      label.textContent = `Copied · ${email}`;
      if (status) status.textContent = `Email address ${email} copied to clipboard.`;
      clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        label.textContent = 'Copy Email';
      }, 2200);
    }
  });
}

function createSharedFrameLoader(urls, priorityIdx = 9) {
  const total = urls.length;
  const images = new Array(total).fill(null);
  const ready = new Array(total).fill(false);
  const listeners = new Set();
  let loadedCount = 0;

  function notify() {
    for (const fn of listeners) fn(loadedCount, total);
  }

  // Load center/default frame first, then fan outward for smooth early interactions
  const order = [];
  if (total > 0) {
    const start = Math.max(0, Math.min(total - 1, priorityIdx));
    order.push(start);
    for (let d = 1; d < total; d++) {
      if (start + d < total) order.push(start + d);
      if (start - d >= 0) order.push(start - d);
    }
  }

  for (const idx of order) {
    const im = new Image();
    im.decoding = 'async';
    if (idx === priorityIdx) im.fetchPriority = 'high';
    images[idx] = im;

    const markReady = () => {
      if (ready[idx]) return;
      ready[idx] = true;
      loadedCount += 1;
      notify();
    };

    im.onload = () => {
      if (typeof im.decode === 'function') {
        im.decode().catch(() => {}).finally(markReady);
      } else {
        markReady();
      }
    };
    im.onerror = markReady;
    im.src = urls[idx];
  }

  return {
    images,
    ready,
    total,
    getLoadedCount: () => loadedCount,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

function bootstrap() {
  initTheme();

  const turntableFrames = Array.from(
    { length: 21 },
    (_, i) => `assets/turntable-frames/turn_${String(i).padStart(2, '0')}.jpg`
  );
  const sharedFrames = createSharedFrameLoader(turntableFrames, 9);

  const forceIntro = new URLSearchParams(window.location.search).get('intro') === '1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let alreadySeen = false;
  try {
    alreadySeen = sessionStorage.getItem('fa_intro_seen') === '1';
  } catch {
    alreadySeen = false;
  }
  const willShowPreloader = !reducedMotion && (!alreadySeen || forceIntro);

  const heroCanvas = document.getElementById('heroDropletCanvas');
  let realDroplet = null;
  let pendingScrollProgress = null;
  let pendingIsDark = null;
  let pendingPaused = willShowPreloader;
  let pendingRipple = false;

  const droplet = {
    setScrollProgress(p) {
      pendingScrollProgress = p;
      realDroplet?.setScrollProgress(p);
    },
    setIsDark(dark) {
      pendingIsDark = dark;
      realDroplet?.setIsDark(dark);
    },
    setPaused(paused) {
      pendingPaused = Boolean(paused);
      realDroplet?.setPaused?.(pendingPaused);
    },
    triggerRipple(...args) {
      if (realDroplet) realDroplet.triggerRipple(...args);
      else pendingRipple = true;
    },
  };

  initPreloader({
    frameUrls: turntableFrames,
    sharedFrames,
    onReveal: () => {
      droplet.setPaused(false);
      droplet.triggerRipple();
    },
  });

  const mountHero = () => {
    realDroplet = createDropletHero({
      canvas: heroCanvas,
      // Drop in 16:9 .mp4/.webm loops alongside your portrait here to activate 4.5s 3-tier liquid transitions:
      // e.g. { type: 'video', src: 'assets/hero-code.webm', poster: 'assets/portrait.png' }
      mediaSources: [{ type: 'image', src: 'assets/turntable-frames/turn_09.jpg' }],
      gazeGrid: {
        rows: 1,
        cols: 21,
        centerX: 9 / 20,
        frames: turntableFrames,
        sharedFrames,
      },
      startPaused: pendingPaused,
      getIsDark: () => getResolvedTheme() === 'dark',
    });
    if (pendingScrollProgress !== null) realDroplet.setScrollProgress(pendingScrollProgress);
    if (pendingIsDark !== null) realDroplet.setIsDark(pendingIsDark);
    realDroplet.setPaused?.(pendingPaused);
    if (pendingRipple) {
      pendingRipple = false;
      realDroplet.triggerRipple();
    }
  };

  if (willShowPreloader) {
    // Let Preloader frame 0 paint first before warming up Hero shaders/caches
    requestAnimationFrame(() => requestAnimationFrame(mountHero));
  } else {
    mountHero();
  }

  const contactRipple = createContactRipple({
    canvas: document.getElementById('contactRippleCanvas'),
    container: document.getElementById('contactCard'),
    getIsDark: () => getResolvedTheme() === 'dark',
  });

  window.addEventListener('theme-change', (event) => {
    const isDark = event.detail.theme === 'dark';
    droplet.setIsDark(isDark);
    droplet.triggerRipple(0.5, 0.56, 0.34);
    contactRipple.setIsDark(isDark);
  });

  initHeroScrollStage(droplet);
  initWordScrubReveal();
  initWorkStage();
  initMotionSections();
  initCopyEmail(contactRipple);
  initScrollSpy();
  initScrollRevealFallback();
}

bootstrap();
