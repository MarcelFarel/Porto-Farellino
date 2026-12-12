/**
 * Section 3: Selected Work — Pinned 3D Depth Stage + Clean Grid Toggle + Native <dialog> Modal
 * Combines Saadullah's 3D fly-through showcase & hollow-title swap with Genie's optical water-ripple modal.
 * Follows Modern Web Guidance for `<dialog closedby="any">`, `@starting-style`, and top-layer exit fallback.
 */

import { PROJECTS, renderProjectVisual } from './projects-data.js?v=clean1';

// --------------------------------------------------------------------------
// Modern Web Guidance: Top-Layer Discrete Display Transition Detection
// --------------------------------------------------------------------------
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayer(dialog) {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

// --------------------------------------------------------------------------
// Radial Water-Ripple Ring Transition Helper
// --------------------------------------------------------------------------
function triggerRippleRing(x, y) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ring = document.getElementById('modalRippleRing');
  if (!ring) return;

  ring.style.setProperty('--rx', `${x}px`);
  ring.style.setProperty('--ry', `${y}px`);
  ring.classList.remove('is-pulsing');
  void ring.offsetWidth; // restart keyframe
  ring.classList.add('is-pulsing');
}

// --------------------------------------------------------------------------
// Main Work Stage Controller
// --------------------------------------------------------------------------
export function initWorkStage() {
  const section = document.getElementById('projects');
  const stagePin = document.getElementById('workPinWrap');
  const tunnel = document.getElementById('work3dTunnel');
  const gridContainer = document.getElementById('workCleanGrid');
  const backdropTitle = document.getElementById('workBackdropTitle');
  const countLabel = document.getElementById('workCountLabel');
  const activeStepLabel = document.getElementById('workActiveStep');
  const filterButtons = Array.from(document.querySelectorAll('[data-work-filter]'));
  const viewButtons = Array.from(document.querySelectorAll('[data-work-view]'));

  const modal = document.getElementById('projectModal');
  if (!section || !tunnel || !gridContainer || !modal) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia('(max-width: 820px)');

  let activeFilter = 'all';
  let activeView = reducedMotion.matches || mobileQuery.matches ? 'grid' : '3d';
  let filteredProjects = [...PROJECTS];
  let currentModalIdx = 0;

  // 3D Stage smooth physics state
  let scrollProgress = 0;
  let smoothProgress = 0;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  let hoveredCard = null;
  const cardHoverState = new WeakMap();
  const stageStartMs = performance.now();

  // Saadullah-style floating "OPEN ↗" cursor pop-up badge (fine pointers only)
  const finePointer = window.matchMedia('(pointer: fine)');
  let cursorPill = null;
  const cursorPos = { x: -200, y: -200, tx: -200, ty: -200, active: false, down: false };

  if (finePointer.matches) {
    cursorPill = document.createElement('div');
    cursorPill.className = 'work-cursor-pill';
    cursorPill.setAttribute('aria-hidden', 'true');
    cursorPill.innerHTML = '<span>OPEN</span><span class="work-cursor-pill__arrow">↗</span>';
    document.body.appendChild(cursorPill);

    window.addEventListener(
      'pointermove',
      (e) => {
        cursorPos.tx = e.clientX + 18;
        cursorPos.ty = e.clientY + 18;
        if (!cursorPos.active) {
          cursorPos.x = cursorPos.tx;
          cursorPos.y = cursorPos.ty;
        }
      },
      { passive: true }
    );

    window.addEventListener('pointerdown', () => {
      cursorPos.down = true;
      cursorPill?.classList.add('is-down');
    });
    window.addEventListener('pointerup', () => {
      cursorPos.down = false;
      cursorPill?.classList.remove('is-down');
    });
    window.addEventListener('blur', () => hideCursorPill());
  }

  function showCursorPill(e) {
    if (!cursorPill || !finePointer.matches) return;
    if (e && typeof e.clientX === 'number') {
      cursorPos.tx = e.clientX + 18;
      cursorPos.ty = e.clientY + 18;
      if (!cursorPos.active) {
        cursorPos.x = cursorPos.tx;
        cursorPos.y = cursorPos.ty;
      }
    }
    cursorPos.active = true;
    cursorPill.classList.add('is-visible');
  }

  function hideCursorPill() {
    cursorPos.active = false;
    cursorPill?.classList.remove('is-visible', 'is-down');
  }

  function getFiltered() {
    if (activeFilter === 'all') return [...PROJECTS];
    return PROJECTS.filter((p) => p.categories.includes(activeFilter));
  }

  function setBackdropHeading(customTitle = null) {
    if (!backdropTitle) return;
    if (customTitle) {
      backdropTitle.innerHTML = `<span class="work-backdrop__swap">${customTitle}</span>`;
      backdropTitle.classList.add('is-swapped');
    } else {
      backdropTitle.innerHTML = `SELECTED <span class="work-backdrop__accent">WORK.</span>`;
      backdropTitle.classList.remove('is-swapped');
    }
  }

  function createCardElement(project, idx, mode) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = mode === '3d' ? 'work-card work-card--3d' : 'work-card work-card--grid';
    btn.dataset.projectId = project.id;
    btn.dataset.cardIdx = String(idx);
    btn.setAttribute('aria-label', `Inspect ${project.title} project details`);

    const stackPreview = project.stack
      .slice(0, 3)
      .map((tech) => `<span class="tech-tag">${tech}</span>`)
      .join('');

    btn.innerHTML = `
      <div class="work-card__media">
        ${renderProjectVisual(project, `${mode}-${idx}`)}
        <span class="work-card__badge">${project.badge}</span>
        <span class="work-card__index">${project.index}</span>
      </div>
      <div class="work-card__body">
        <div class="work-card__top">
          <span class="work-card__cat">${project.category}</span>
        </div>
        <h3 class="work-card__title">${project.title}</h3>
        <p class="work-card__desc">${project.summary}</p>
        <div class="work-card__tags">${stackPreview}</div>
      </div>
    `;

    // Hover & keyboard focus -> Saadullah-style hollow backdrop title swap + floating "OPEN ↗" cursor pop-up
    btn.addEventListener('pointerenter', (e) => {
      showCursorPill(e);
      if (mode === '3d') {
        hoveredCard = btn;
        setBackdropHeading(project.shortTitle);
      }
    });
    btn.addEventListener('pointerleave', () => {
      hideCursorPill();
      if (mode === '3d') {
        if (hoveredCard === btn) hoveredCard = null;
        setBackdropHeading(null);
      }
    });

    if (mode === '3d') {
      btn.addEventListener('focus', () => {
        hoveredCard = btn;
        setBackdropHeading(project.shortTitle);
      });
      btn.addEventListener('blur', () => {
        if (hoveredCard === btn) hoveredCard = null;
        setBackdropHeading(null);
      });
    }

    btn.addEventListener('click', (event) => {
      hideCursorPill();
      const rect = btn.getBoundingClientRect();
      const cx = event.clientX || rect.left + rect.width / 2;
      const cy = event.clientY || rect.top + rect.height / 2;
      openProjectModal(idx, cx, cy);
    });

    return btn;
  }

  function renderCards() {
    hoveredCard = null;
    hideCursorPill();
    filteredProjects = getFiltered();
    tunnel.innerHTML = '';
    gridContainer.innerHTML = '';

    filteredProjects.forEach((project, idx) => {
      tunnel.appendChild(createCardElement(project, idx, '3d'));
      gridContainer.appendChild(createCardElement(project, idx, 'grid'));
    });

    if (countLabel) {
      const n = String(filteredProjects.length).padStart(2, '0');
      countLabel.textContent = `${n} PROJECT${filteredProjects.length === 1 ? '' : 'S'}`;
    }

    // Scale 3D scroll runway cleanly to the number of active projects
    if (stagePin) {
      const runwayVh = Math.max(195, filteredProjects.length * 78 + 90);
      stagePin.style.setProperty('--work-runway', `${runwayVh}svh`);
    }

    update3DPositions(true);
  }

  function applyViewMode(mode) {
    hoveredCard = null;
    hideCursorPill();
    activeView = mode;
    section.dataset.view = mode;
    viewButtons.forEach((btn) => {
      const isMatch = btn.dataset.workView === mode;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });
    if (mode === '3d') {
      update3DPositions(true);
    }
  }

  // ------------------------------------------------------------------------
  // 3D Z-Axis Fly-Through Choreography (tuned for 1–4 deep engineering projects)
  // ------------------------------------------------------------------------
  const CARD_OFFSETS = [
    { x: -21, y: -4, ry: 11, rz: -1.4 },
    { x: 21, y: 4, ry: -11, rz: 1.3 },
    { x: -19, y: 3, ry: 10, rz: -1.1 },
    { x: 19, y: -3, ry: -10, rz: 1.2 },
  ];

  function computeScrollProgress() {
    if (!stagePin || activeView !== '3d') return;
    const rect = stagePin.getBoundingClientRect();
    const scrollable = Math.max(stagePin.offsetHeight - window.innerHeight, 1);
    scrollProgress = Math.min(Math.max(-rect.top / scrollable, 0), 1);
  }

  function update3DPositions(immediate = false, nowMs = performance.now()) {
    if (activeView !== '3d') return;
    const cards = Array.from(tunnel.children);
    const total = cards.length;
    if (total === 0) return;

    const elapsed = (nowMs - stageStartMs) * 0.001;
    const allowFloat = !reducedMotion.matches;

    if (immediate) {
      smoothProgress = scrollProgress;
    } else {
      smoothProgress += (scrollProgress - smoothProgress) * 0.14;
    }

    // Subtle organic stage breathing even while stationary
    const ambTiltX = allowFloat ? Math.sin(elapsed * 0.48) * 1.45 : 0;
    const ambTiltY = allowFloat ? Math.cos(elapsed * 0.38 + 0.5) * 0.95 : 0;
    tilt.x += (tilt.tx + ambTiltX - tilt.x) * 0.08;
    tilt.y += (tilt.ty + ambTiltY - tilt.y) * 0.08;
    tunnel.style.transform = `rotateX(${tilt.y.toFixed(2)}deg) rotateY(${tilt.x.toFixed(2)}deg)`;

    // Map smoothProgress [0..1] across project focal slots [0 .. total - 1]
    const activeFloat = smoothProgress * Math.max(total - 1, 0);
    const nearestIdx = Math.min(total - 1, Math.max(0, Math.round(activeFloat)));

    if (activeStepLabel) {
      const cur = String(nearestIdx + 1).padStart(2, '0');
      const max = String(total).padStart(2, '0');
      activeStepLabel.textContent = `${cur} / ${max}`;
    }

    cards.forEach((card, i) => {
      // delta = 0 means card is right in the primary focal plane
      // delta > 0 means card is deeper in the tunnel (upcoming)
      // delta < 0 means card is flying past the camera
      const delta = i - activeFloat;
      const lane = CARD_OFFSETS[i % CARD_OFFSETS.length];

      // Smooth per-card hover lift (0 -> 1)
      const isHovered = card === hoveredCard;
      const prevLift = cardHoverState.get(card) || 0;
      const hoverLift = immediate ? (isHovered ? 1 : 0) : prevLift + ((isHovered ? 1 : 0) - prevLift) * 0.14;
      cardHoverState.set(card, hoverLift);

      // Weightless, staggered ambient floating motion (dampens cleanly when hovered so reading/clicking is steady)
      const phase = i * 1.68 + 0.35;
      const floatAmp = allowFloat ? 1 - hoverLift * 0.78 : 0;
      const floatX = (Math.cos(elapsed * 0.76 + phase * 0.9) * 0.82) * floatAmp;
      const floatY = (Math.sin(elapsed * 1.18 + phase) * 1.45 + Math.cos(elapsed * 0.64 + phase * 1.4) * 0.55) * floatAmp;
      const floatZ = (Math.sin(elapsed * 0.94 + phase * 1.2) * 26) * floatAmp;
      const floatRy = (Math.sin(elapsed * 0.72 + phase) * 3.4) * floatAmp;
      const floatRx = (Math.cos(elapsed * 0.88 + phase * 1.1) * 2.3) * floatAmp;
      const floatRz = (Math.sin(elapsed * 0.62 + phase * 1.3) * 1.25) * floatAmp;

      // Subtle centered spotlight when delta approaches 0, wider offset deeper/closer
      const spread = 0.58 + Math.min(Math.abs(delta), 1.5) * 0.55;
      const tx = lane.x * spread + floatX; // vw
      const ty = lane.y * spread - delta * 4.5 + floatY - hoverLift * 0.65; // vh
      const tz = -delta * 420 + (1 - Math.min(Math.abs(delta), 1)) * 70 + floatZ + hoverLift * 58; // px

      // Fade gracefully when far behind or flying past camera
      let opacity = 1;
      if (delta < -0.55) {
        opacity = Math.max(0, 1 - (-delta - 0.55) * 1.65);
      } else if (delta > 1.75) {
        opacity = Math.max(0, 1 - (delta - 1.75) * 0.72);
      } else if (delta > 0.45) {
        opacity = Math.max(0.32, 1 - (delta - 0.45) * 0.42);
      }

      const baseRy = lane.ry * (0.45 + Math.min(Math.abs(delta), 1) * 0.55);
      const baseRz = lane.rz * (1 - Math.max(0, 1 - Math.abs(delta)) * 0.55);
      const ry = baseRy * (1 - hoverLift * 0.45) + floatRy;
      const rx = floatRx;
      const rz = baseRz * (1 - hoverLift * 0.65) + floatRz;
      const scale = Math.max(0.76, 1 - Math.abs(delta) * 0.08) + hoverLift * 0.068;
      const zIdx = Math.round(100 - Math.abs(delta) * 20) + (isHovered ? 40 : 0);

      card.style.transform = `translate3d(${tx.toFixed(2)}vw, ${ty.toFixed(2)}vh, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      card.style.opacity = opacity.toFixed(3);
      card.style.zIndex = String(zIdx);
      card.style.pointerEvents = opacity > 0.28 && delta > -0.85 ? 'auto' : 'none';
      card.classList.toggle('is-focal', Math.abs(delta) < 0.42);
    });
  }

  // Smooth RAF loop (active only when Projects section is near viewport)
  let isWorkVisible = false;
  const visObs = new IntersectionObserver(
    (entries) => {
      isWorkVisible = entries[0]?.isIntersecting ?? false;
      if (!isWorkVisible) hideCursorPill();
    },
    { rootMargin: '250px' }
  );
  visObs.observe(section);

  function tick(nowMs) {
    requestAnimationFrame(tick);
    if (cursorPill && cursorPos.active) {
      cursorPos.x += (cursorPos.tx - cursorPos.x) * 0.22;
      cursorPos.y += (cursorPos.ty - cursorPos.y) * 0.22;
      cursorPill.style.transform = `translate3d(${cursorPos.x.toFixed(1)}px, ${cursorPos.y.toFixed(1)}px, 0)`;
    }
    if (!isWorkVisible || activeView !== '3d') return;
    computeScrollProgress();
    update3DPositions(false, nowMs);
  }
  requestAnimationFrame(tick);

  window.addEventListener(
    'scroll',
    () => {
      if (isWorkVisible && activeView === '3d') {
        computeScrollProgress();
      }
    },
    { passive: true }
  );

  // Subtle mouse 3D tilt inside sticky stage
  if (stagePin) {
    stagePin.addEventListener(
      'pointermove',
      (e) => {
        if (activeView !== '3d' || reducedMotion.matches) return;
        const nx = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
        const ny = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
        tilt.tx = nx * 6.5;
        tilt.ty = -ny * 5.0;
      },
      { passive: true }
    );
    stagePin.addEventListener('pointerleave', () => {
      tilt.tx = 0;
      tilt.ty = 0;
    });
  }

  // Filter Pills (synced across both 3D Stage and Clean Grid controls)
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.workFilter || 'all';
      filterButtons.forEach((b) => {
        const active = (b.dataset.workFilter || 'all') === activeFilter;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      setBackdropHeading(null);
      renderCards();
    });
  });

  // View Mode Toggle (3D Stage vs Clean Grid)
  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyViewMode(btn.dataset.workView || '3d');
    });
  });

  // ------------------------------------------------------------------------
  // Native <dialog> Project Detail Modal
  // ------------------------------------------------------------------------
  const pmVisual = document.getElementById('pmVisual');
  const pmMetrics = document.getElementById('pmMetrics');
  const pmCategory = document.getElementById('pmCategory');
  const pmBadge = document.getElementById('pmBadge');
  const pmTitle = document.getElementById('pmTitle');
  const pmSummary = document.getElementById('pmSummary');
  const pmProblem = document.getElementById('pmProblem');
  const pmArchitecture = document.getElementById('pmArchitecture');
  const pmHighlights = document.getElementById('pmHighlights');
  const pmStack = document.getElementById('pmStack');
  const pmCounter = document.getElementById('pmCounter');
  const pmGithub = document.getElementById('pmGithub');
  const pmPrev = document.getElementById('pmPrev');
  const pmNext = document.getElementById('pmNext');
  const pmClose = document.getElementById('pmClose');

  function populateModal(idx) {
    if (filteredProjects.length === 0) return;
    currentModalIdx = (idx + filteredProjects.length) % filteredProjects.length;
    const p = filteredProjects[currentModalIdx];

    if (pmVisual) pmVisual.innerHTML = renderProjectVisual(p, 'modal');
    if (pmCategory) pmCategory.textContent = `${p.category} · ${p.year}`;
    if (pmBadge) pmBadge.textContent = p.badge;
    if (pmTitle) pmTitle.textContent = p.title;
    if (pmSummary) pmSummary.textContent = p.summary;
    if (pmProblem) pmProblem.textContent = p.problem;
    if (pmArchitecture) pmArchitecture.textContent = p.architecture;

    if (pmMetrics) {
      pmMetrics.innerHTML = p.metrics
        .map(
          (m) => `
          <div class="pm-metric">
            <span class="pm-metric__label">${m.label}</span>
            <span class="pm-metric__val">${m.value}</span>
          </div>`
        )
        .join('');
    }

    if (pmHighlights) {
      pmHighlights.innerHTML = p.highlights.map((item) => `<li>${item}</li>`).join('');
    }

    if (pmStack) {
      pmStack.innerHTML = p.stack.map((tech) => `<span class="tech-tag">${tech}</span>`).join('');
    }

    if (pmCounter) {
      const cur = String(currentModalIdx + 1).padStart(2, '0');
      const tot = String(filteredProjects.length).padStart(2, '0');
      pmCounter.textContent = `${cur} / ${tot}`;
    }

    if (pmGithub) {
      const span = pmGithub.querySelector('span');
      if (span) span.textContent = p.repoLabel || 'View on GitHub';
      if (p.links?.github) {
        pmGithub.href = p.links.github;
        pmGithub.removeAttribute('aria-disabled');
        pmGithub.classList.remove('is-disabled');
      } else {
        pmGithub.removeAttribute('href');
        pmGithub.setAttribute('aria-disabled', 'true');
        pmGithub.classList.add('is-disabled');
      }
    }
  }

  function openProjectModal(idx, rx, ry) {
    populateModal(idx);
    triggerRippleRing(rx, ry);
    modal.removeAttribute('data-closing');
    if (!modal.open) {
      modal.showModal();
    }
  }

  pmPrev?.addEventListener('click', () => populateModal(currentModalIdx - 1));
  pmNext?.addEventListener('click', () => populateModal(currentModalIdx + 1));
  pmClose?.addEventListener('click', () => closeTopLayer(modal));

  // Route native cancel (Esc / closedby light-dismiss) cleanly through exit transition helper
  modal.addEventListener('cancel', (event) => {
    if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeTopLayer(modal);
    }
  });

  // Fallback light-dismiss for browsers without native `closedby="any"` (Safari)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    modal.addEventListener('click', (event) => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        closeTopLayer(modal);
      }
    });
  }

  // Keyboard arrow navigation inside open project modal
  modal.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      populateModal(currentModalIdx + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      populateModal(currentModalIdx - 1);
    }
  });

  // Initial render
  renderCards();
  applyViewMode(activeView);
}
