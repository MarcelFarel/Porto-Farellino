/**
 * Sections 4–6 Expressive Motion & Interactive Footer Physics Engine
 * Pure Vanilla JS (zero external dependencies, 60fps, IntersectionObserver-gated,
 * 100% prefers-reduced-motion safe).
 *
 * Powers:
 *  1. Staggered Masked Heading & Card Reveals (Sections 4–6)
 *  2. Section 4 Experience Live Scroll Timeline Spine & Node Glow
 *  3. Section 5 Dual Kinetic Tech Marquee (scroll-velocity + hover slow-down)
 *  4. Section 5 3-Pillar Liquid-Glass Spotlight & 3D Micro-Tilt
 *  5. Section 6 Magnetic CTA Buttons
 *  6. Footer Interactive "Grab & Throw the Stack" 2D Physics Playground
 */

const REDUCED_QUERY = window.matchMedia('(prefers-reduced-motion: reduce)');
const FINE_POINTER = window.matchMedia('(pointer: fine)');

// --------------------------------------------------------------------------
// 1. Staggered Scroll Reveals (Reliable across all browsers)
// --------------------------------------------------------------------------
function initSectionReveals() {
  const items = Array.from(document.querySelectorAll('[data-motion="reveal"]'));
  if (items.length === 0) return;

  if (REDUCED_QUERY.matches) {
    items.forEach((el) => el.classList.add('is-inview'));
    return;
  }

  // Assign clean stagger delays to grouped siblings
  document.querySelectorAll('.exp-row[data-motion="reveal"]').forEach((el, i) => {
    el.style.setProperty('--reveal-delay', `${i * 95}ms`);
  });
  document.querySelectorAll('.skill-pillar[data-motion="reveal"]').forEach((el, i) => {
    el.style.setProperty('--reveal-delay', `${i * 115}ms`);
    el.querySelectorAll('.skill-pillar__chips .tech-tag').forEach((chip, ci) => {
      chip.style.setProperty('--chip-delay', `${180 + i * 90 + ci * 38}ms`);
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-inview');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
  );

  items.forEach((el) => observer.observe(el));
}

// --------------------------------------------------------------------------
// 2. Section 4: Experience Live Scroll Timeline Spine
// --------------------------------------------------------------------------
function initExperienceTimeline() {
  const list = document.getElementById('expList');
  const beam = document.getElementById('expTimelineBeam');
  if (!list || !beam) return;

  const rows = Array.from(list.querySelectorAll('.exp-row'));
  if (REDUCED_QUERY.matches) {
    beam.style.transform = 'scaleY(1)';
    rows.forEach((r) => r.classList.add('is-reached'));
    return;
  }

  let isVisible = false;
  let smoothP = 0;
  let rafId = 0;

  function computeTarget() {
    const rect = list.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const start = vh * 0.78;
    const total = Math.max(rect.height, 1);
    return Math.min(Math.max((start - rect.top) / total, 0), 1);
  }

  function step() {
    rafId = 0;
    if (!isVisible) return;
    const target = computeTarget();
    smoothP += (target - smoothP) * 0.14;
    if (Math.abs(target - smoothP) < 0.001) smoothP = target;

    beam.style.transform = `scaleY(${smoothP.toFixed(4)})`;

    const listRect = list.getBoundingClientRect();
    const beamBottom = listRect.top + listRect.height * smoothP;
    rows.forEach((row) => {
      const rRect = row.getBoundingClientRect();
      const triggerY = rRect.top + 38;
      row.classList.toggle('is-reached', beamBottom >= triggerY);
    });

    if (Math.abs(target - smoothP) >= 0.001) {
      rafId = requestAnimationFrame(step);
    }
  }

  function kick() {
    if (isVisible && !rafId) rafId = requestAnimationFrame(step);
  }

  const visObs = new IntersectionObserver(
    (entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (isVisible) kick();
    },
    { rootMargin: '160px' }
  );
  visObs.observe(list);

  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', kick, { passive: true });
}

// --------------------------------------------------------------------------
// 3. Section 5: Dual Kinetic Tech Marquee (Scroll-Velocity & Hover Reactive)
// --------------------------------------------------------------------------
function initKineticMarquee() {
  const wrap = document.getElementById('skillsMarquee');
  const trackA = document.getElementById('marqueeTrackA');
  const trackB = document.getElementById('marqueeTrackB');
  if (!wrap || !trackA || !trackB || REDUCED_QUERY.matches) return;

  let isVisible = false;
  let isHovered = false;
  let offsetA = 0;
  let offsetB = 0;
  let hoverFactor = 1;
  let scrollBoost = 0;
  let lastScrollY = window.scrollY;
  let prevMs = performance.now();
  let rafId = 0;

  wrap.addEventListener('pointerenter', () => (isHovered = true));
  wrap.addEventListener('pointerleave', () => (isHovered = false));

  window.addEventListener(
    'scroll',
    () => {
      if (!isVisible) return;
      const dy = Math.abs(window.scrollY - lastScrollY);
      lastScrollY = window.scrollY;
      scrollBoost = Math.min(2.6, scrollBoost + dy * 0.018);
    },
    { passive: true }
  );

  function frame(nowMs) {
    rafId = 0;
    if (!isVisible) return;

    const dt = Math.min((nowMs - prevMs) * 0.001, 0.05);
    prevMs = nowMs;

    const targetHover = isHovered ? 0.24 : 1.0;
    hoverFactor += (targetHover - hoverFactor) * Math.min(1, dt * 8);
    scrollBoost *= Math.pow(0.08, dt);

    const speedMult = hoverFactor * (1 + scrollBoost);
    const halfA = trackA.scrollWidth * 0.5 || 1000;
    const halfB = trackB.scrollWidth * 0.5 || 1000;

    offsetA = (offsetA + 52 * speedMult * dt) % halfA;
    offsetB = (offsetB + 44 * speedMult * dt) % halfB;

    trackA.style.transform = `translate3d(${(-offsetA).toFixed(2)}px, 0, 0)`;
    trackB.style.transform = `translate3d(${(offsetB - halfB).toFixed(2)}px, 0, 0)`;

    rafId = requestAnimationFrame(frame);
  }

  const visObs = new IntersectionObserver(
    (entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (isVisible && !rafId) {
        prevMs = performance.now();
        lastScrollY = window.scrollY;
        rafId = requestAnimationFrame(frame);
      } else if (!isVisible && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { rootMargin: '180px' }
  );
  visObs.observe(wrap);
}

// --------------------------------------------------------------------------
// 4. Section 5: 3-Pillar Liquid-Glass Spotlight + 3D Micro-Tilt
// --------------------------------------------------------------------------
function initSkillCardOptics() {
  if (!FINE_POINTER.matches || REDUCED_QUERY.matches) return;
  const cards = document.querySelectorAll('.skill-pillar');
  cards.forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const nx = x / Math.max(rect.width, 1) - 0.5;
      const ny = y / Math.max(rect.height, 1) - 0.5;
      card.style.setProperty('--mx', `${x.toFixed(1)}px`);
      card.style.setProperty('--my', `${y.toFixed(1)}px`);
      card.style.setProperty('--tilt-x', `${(-ny * 5.2).toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${(nx * 5.2).toFixed(2)}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
    });
  });
}

// --------------------------------------------------------------------------
// 5. Section 6: Magnetic CTA Buttons
// --------------------------------------------------------------------------
function initMagneticButtons() {
  if (!FINE_POINTER.matches || REDUCED_QUERY.matches) return;
  const buttons = document.querySelectorAll('[data-magnetic]');
  buttons.forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width * 0.5)) * 0.22;
      const dy = (e.clientY - (rect.top + rect.height * 0.5)) * 0.28;
      const clampedX = Math.max(-9, Math.min(9, dx));
      const clampedY = Math.max(-7, Math.min(7, dy));
      btn.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  });
}

// --------------------------------------------------------------------------
// 6. Interactive Footer Physics Playground ("Grab & Throw the Stack")
// --------------------------------------------------------------------------
function initFooterPhysicsPlayground() {
  const arena = document.getElementById('footerPlayground');
  const shakeBtn = document.getElementById('footerShakeBtn');
  if (!arena) return;

  const itemsSpec = [
    { kind: 'letter', text: 'F', tone: 'ink' },
    { kind: 'letter', text: 'A', tone: 'accent' },
    { kind: 'letter', text: 'R', tone: 'outline' },
    { kind: 'letter', text: 'E', tone: 'ink' },
    { kind: 'letter', text: 'L', tone: 'outline' },
    { kind: 'letter', text: 'L', tone: 'ink' },
    { kind: 'letter', text: 'I', tone: 'accent' },
    { kind: 'letter', text: 'N', tone: 'ink' },
    { kind: 'letter', text: 'O', tone: 'outline' },
    { kind: 'pill', text: 'SQL · OLAP', tone: 'accent' },
    { kind: 'pill', text: 'FLUTTER', tone: 'ink' },
    { kind: 'pill', text: 'OFFLINE-FIRST', tone: 'glass' },
    { kind: 'pill', text: 'SUPABASE', tone: 'glass' },
    { kind: 'pill', text: 'STAR SCHEMA ETL', tone: 'ink' },
    { kind: 'pill', text: 'BINUS ’27', tone: 'accent' },
    { kind: 'pill', text: 'INTERN 2027', tone: 'glass' },
  ];

  // Reduced motion: calm static layout inside the playground
  if (REDUCED_QUERY.matches) {
    arena.classList.add('is-static');
    itemsSpec.forEach((spec) => {
      const el = document.createElement('span');
      el.className = `phys-body phys-body--${spec.kind} phys-tone--${spec.tone}`;
      el.textContent = spec.text;
      arena.appendChild(el);
    });
    if (shakeBtn) shakeBtn.style.display = 'none';
    return;
  }

  let width = 0;
  let height = 0;
  let spawned = false;
  let isVisible = false;
  let rafId = 0;
  let prevMs = performance.now();
  const bodies = [];
  const pad = 10;

  let activeDrag = null;

  function updateOBB(b) {
    const c = Math.cos(b.angle);
    const s = Math.sin(b.angle);
    b.ux = c;
    b.uy = s;
    b.vxAxis = -s;
    b.vyAxis = c;

    const uX = b.ux * b.hw;
    const uY = b.uy * b.hw;
    const vX = b.vxAxis * b.hh;
    const vY = b.vyAxis * b.hh;

    b.verts[0].x = b.x - uX - vX;
    b.verts[0].y = b.y - uY - vY;
    b.verts[1].x = b.x + uX - vX;
    b.verts[1].y = b.y + uY - vY;
    b.verts[2].x = b.x + uX + vX;
    b.verts[2].y = b.y + uY + vY;
    b.verts[3].x = b.x - uX + vX;
    b.verts[3].y = b.y - uY + vY;
  }

  function createBodies() {
    if (spawned) return;
    spawned = true;
    const rect = arena.getBoundingClientRect();
    width = Math.max(320, rect.width);
    height = Math.max(280, rect.height);

    const lettersCount = 9;
    const pillsCount = itemsSpec.length - lettersCount;

    itemsSpec.forEach((spec, i) => {
      const el = document.createElement('div');
      el.className = `phys-body phys-body--${spec.kind} phys-tone--${spec.tone}`;
      el.textContent = spec.text;
      el.setAttribute('role', 'presentation');
      arena.appendChild(el);

      const bw = Math.max(40, el.offsetWidth);
      const bh = Math.max(36, el.offsetHeight);
      const hw = spec.kind === 'letter' ? bw * 0.47 : bw * 0.5;
      const hh = spec.kind === 'letter' ? bh * 0.46 : bh * 0.5;

      const mass = Math.max(0.85, Math.min(3.2, (bw * bh) / 4200));
      const inertia = Math.max(400, (mass * (hw * hw * 4 + hh * hh * 4)) / 12);

      // Spawn in 2 clean non-overlapping waves above the arena
      const isLetter = i < lettersCount;
      const waveIdx = isLetter ? i : i - lettersCount;
      const waveCols = isLetter ? lettersCount : pillsCount;
      const spanW = Math.max(120, width - 90);
      const xPos = 45 + (spanW / waveCols) * (waveIdx + 0.5) + (Math.random() - 0.5) * 14;
      const yPos = isLetter
        ? -55 - (waveIdx % 3) * 28 - Math.random() * 14
        : -185 - (waveIdx % 3) * 32 - Math.random() * 18;

      const body = {
        el,
        drawHW: bw * 0.5,
        drawHH: bh * 0.5,
        hw,
        hh,
        boundR: Math.hypot(hw, hh),
        x: Math.max(hw + pad + 4, Math.min(width - hw - pad - 4, xPos)),
        y: yPos,
        vx: (Math.random() - 0.5) * 90,
        vy: Math.random() * 35,
        angle: (Math.random() - 0.5) * 0.36,
        va: (Math.random() - 0.5) * 1.8,
        mass,
        invMass: 1 / mass,
        inertia,
        invInertia: 1 / inertia,
        restitution: spec.kind === 'pill' ? 0.54 : 0.38,
        friction: 0.44,
        entered: false,
        dragging: false,
        ux: 1,
        uy: 0,
        vxAxis: 0,
        vyAxis: 1,
        verts: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }],
      };

      updateOBB(body);

      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.setPointerCapture(e.pointerId);
        const aRect = arena.getBoundingClientRect();
        const px = e.clientX - aRect.left;
        const py = e.clientY - aRect.top;
        const dx = px - body.x;
        const dy = py - body.y;
        const localX = dx * body.ux + dy * body.uy;
        const localY = dx * body.vxAxis + dy * body.vyAxis;

        body.dragging = true;
        body.entered = true;
        el.classList.add('is-dragging');
        arena.classList.add('is-grabbing');
        activeDrag = {
          body,
          pointerId: e.pointerId,
          localX,
          localY,
          targetX: Math.max(pad, Math.min(width - pad, px)),
          targetY: Math.max(pad, Math.min(height - pad, py)),
        };
      });

      el.addEventListener('pointermove', (e) => {
        if (!activeDrag || activeDrag.body !== body || activeDrag.pointerId !== e.pointerId) return;
        const aRect = arena.getBoundingClientRect();
        const px = e.clientX - aRect.left;
        const py = e.clientY - aRect.top;
        activeDrag.targetX = Math.max(pad, Math.min(width - pad, px));
        activeDrag.targetY = Math.max(pad, Math.min(height - pad, py));
      });

      const release = (e) => {
        if (!activeDrag || activeDrag.body !== body || activeDrag.pointerId !== e.pointerId) return;
        body.dragging = false;
        body.vx = Math.max(-1600, Math.min(1600, body.vx));
        body.vy = Math.max(-1600, Math.min(1600, body.vy));
        body.va = Math.max(-12, Math.min(12, body.va));
        el.classList.remove('is-dragging');
        arena.classList.remove('is-grabbing');
        activeDrag = null;
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);

      bodies.push(body);
    });
  }

  function spawnShockwave(cx, cy) {
    const ring = document.createElement('span');
    ring.className = 'phys-shockwave';
    ring.style.left = `${cx}px`;
    ring.style.top = `${cy}px`;
    arena.appendChild(ring);
    window.setTimeout(() => ring.remove(), 600);

    const blastR = 280;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.dragging) continue;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > blastR) continue;
      const falloff = 1 - dist / blastR;
      const nx = dist > 2 ? dx / dist : 0;
      const ny = dist > 2 ? dy / dist : -1;
      const impulse = (380 + 520 * falloff) * falloff;
      b.vx += nx * impulse;
      b.vy += ny * impulse - 240 * falloff;
      b.va += (nx * -2.6 + (Math.random() - 0.5) * 2.2) * falloff;
    }
  }

  arena.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.phys-body') || e.target.closest('.footer-playground__shake')) return;
    const aRect = arena.getBoundingClientRect();
    spawnShockwave(e.clientX - aRect.left, e.clientY - aRect.top);
  });

  function shakeAll() {
    bodies.forEach((b) => {
      if (b.dragging) return;
      b.vy = -560 - Math.random() * 480;
      b.vx = (Math.random() - 0.5) * 720;
      b.va = (Math.random() - 0.5) * 8.5;
    });
  }

  if (shakeBtn) {
    shakeBtn.addEventListener('click', shakeAll);
  }

  function applyCornerImpulse(b, corners, nx, ny, restitution, mu) {
    const count = corners.length;
    if (count === 0) return;
    const invCount = 1 / count;
    for (let i = 0; i < count; i++) {
      const c = corners[i];
      const rx = c.x - b.x;
      const ry = c.y - b.y;
      const vcx = b.vx - b.va * ry;
      const vcy = b.vy + b.va * rx;
      const vn = vcx * nx + vcy * ny;
      if (vn >= 0) continue;

      const effE = Math.abs(vn) < 52 ? 0 : restitution;
      const rCrossN = rx * ny - ry * nx;
      const denomN = b.invMass + rCrossN * rCrossN * b.invInertia;
      if (denomN <= 1e-6) continue;

      const j = (-(1 + effE) * vn * invCount) / denomN;
      b.vx += j * nx * b.invMass;
      b.vy += j * ny * b.invMass;
      b.va += rCrossN * j * b.invInertia;

      // Tangential Coulomb friction
      const tx = -ny;
      const ty = nx;
      const vcx2 = b.vx - b.va * ry;
      const vcy2 = b.vy + b.va * rx;
      const vt = vcx2 * tx + vcy2 * ty;
      const rCrossT = rx * ty - ry * tx;
      const denomT = b.invMass + rCrossT * rCrossT * b.invInertia;
      if (denomT > 1e-6) {
        let jt = (-vt * invCount) / denomT;
        const maxF = j * mu;
        jt = Math.max(-maxF, Math.min(maxF, jt));
        b.vx += jt * tx * b.invMass;
        b.vy += jt * ty * b.invMass;
        b.va += rCrossT * jt * b.invInertia;
      }
    }
  }

  function resolveWalls(b) {
    const floorY = height - pad;
    const rightX = width - pad;

    if (!b.entered) {
      const minY = Math.min(b.verts[0].y, b.verts[1].y, b.verts[2].y, b.verts[3].y);
      if (minY >= pad) b.entered = true;
    }

    // Floor (0, -1)
    let maxY = b.verts[0].y;
    for (let i = 1; i < 4; i++) {
      if (b.verts[i].y > maxY) maxY = b.verts[i].y;
    }
    if (maxY > floorY) {
      b.y -= maxY - floorY;
      updateOBB(b);
      const hits = [];
      for (let i = 0; i < 4; i++) {
        if (b.verts[i].y >= floorY - 1.5) hits.push(b.verts[i]);
      }
      applyCornerImpulse(b, hits, 0, -1, b.restitution, 0.52);
    }

    // Left wall (1, 0)
    let minX = b.verts[0].x;
    for (let i = 1; i < 4; i++) {
      if (b.verts[i].x < minX) minX = b.verts[i].x;
    }
    if (minX < pad) {
      b.x += pad - minX;
      updateOBB(b);
      const hits = [];
      for (let i = 0; i < 4; i++) {
        if (b.verts[i].x <= pad + 1.5) hits.push(b.verts[i]);
      }
      applyCornerImpulse(b, hits, 1, 0, b.restitution, 0.36);
    }

    // Right wall (-1, 0)
    let maxX = b.verts[0].x;
    for (let i = 1; i < 4; i++) {
      if (b.verts[i].x > maxX) maxX = b.verts[i].x;
    }
    if (maxX > rightX) {
      b.x -= maxX - rightX;
      updateOBB(b);
      const hits = [];
      for (let i = 0; i < 4; i++) {
        if (b.verts[i].x >= rightX - 1.5) hits.push(b.verts[i]);
      }
      applyCornerImpulse(b, hits, -1, 0, b.restitution, 0.36);
    }

    // Ceiling (0, 1) once body has entered
    if (b.entered) {
      let minY = b.verts[0].y;
      for (let i = 1; i < 4; i++) {
        if (b.verts[i].y < minY) minY = b.verts[i].y;
      }
      if (minY < pad) {
        b.y += pad - minY;
        updateOBB(b);
        const hits = [];
        for (let i = 0; i < 4; i++) {
          if (b.verts[i].y <= pad + 1.5) hits.push(b.verts[i]);
        }
        applyCornerImpulse(b, hits, 0, 1, b.restitution, 0.36);
      }
    }
  }

  function detectOBBCollision(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const rSum = a.boundR + b.boundR;
    if (dx * dx + dy * dy > rSum * rSum) return null;

    const axesX = [a.ux, a.vxAxis, b.ux, b.vxAxis];
    const axesY = [a.uy, a.vyAxis, b.uy, b.vyAxis];

    let bestPen = Infinity;
    let bestAxisIdx = -1;
    let nx = 0;
    let ny = 0;

    for (let i = 0; i < 4; i++) {
      const ax = axesX[i];
      const ay = axesY[i];
      const rA = Math.abs(a.ux * ax + a.uy * ay) * a.hw + Math.abs(a.vxAxis * ax + a.vyAxis * ay) * a.hh;
      const rB = Math.abs(b.ux * ax + b.uy * ay) * b.hw + Math.abs(b.vxAxis * ax + b.vyAxis * ay) * b.hh;
      const dist = Math.abs(dx * ax + dy * ay);
      const overlap = rA + rB - dist;
      if (overlap <= 0) return null;
      if (overlap < bestPen) {
        bestPen = overlap;
        bestAxisIdx = i;
        nx = ax;
        ny = ay;
      }
    }

    if (dx * nx + dy * ny < 0) {
      nx = -nx;
      ny = -ny;
    }

    // Build 1- or 2-point clipped contact manifold for realistic tumbling & flat stacking
    const refIsA = bestAxisIdx < 2;
    const refBody = refIsA ? a : b;
    const incBody = refIsA ? b : a;
    const refNX = refIsA ? nx : -nx;
    const refNY = refIsA ? ny : -ny;

    let refDepth;
    let refSpan;
    let refTX;
    let refTY;
    if (bestAxisIdx === 0 || bestAxisIdx === 2) {
      refDepth = refBody.hw;
      refSpan = refBody.hh;
      refTX = refBody.vxAxis;
      refTY = refBody.vyAxis;
    } else {
      refDepth = refBody.hh;
      refSpan = refBody.hw;
      refTX = refBody.ux;
      refTY = refBody.uy;
    }

    const fcX = refBody.x + refNX * refDepth;
    const fcY = refBody.y + refNY * refDepth;

    let minD = Infinity;
    const depths = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const v = incBody.verts[i];
      const d = (v.x - fcX) * refNX + (v.y - fcY) * refNY;
      depths[i] = d;
      if (d < minD) minD = d;
    }

    const rawPts = [];
    for (let i = 0; i < 4; i++) {
      if (depths[i] <= minD + 2.2) {
        rawPts.push(incBody.verts[i]);
      }
    }

    const contacts = [];
    if (rawPts.length >= 2) {
      let p0 = rawPts[0];
      let p1 = rawPts[1];
      let t0 = (p0.x - fcX) * refTX + (p0.y - fcY) * refTY;
      let t1 = (p1.x - fcX) * refTX + (p1.y - fcY) * refTY;
      if (t0 > t1) {
        const tmpT = t0; t0 = t1; t1 = tmpT;
        const tmpP = p0; p0 = p1; p1 = tmpP;
      }
      const span = t1 - t0;
      if (t1 < -refSpan || t0 > refSpan) {
        const tc = Math.max(-refSpan, Math.min(refSpan, (t0 + t1) * 0.5));
        contacts.push({ x: fcX + refTX * tc, y: fcY + refTY * tc });
      } else {
        const u0 = t0 < -refSpan && span > 1e-4 ? (-refSpan - t0) / span : 0;
        const u1 = t1 > refSpan && span > 1e-4 ? (refSpan - t0) / span : 1;
        const edx = p1.x - p0.x;
        const edy = p1.y - p0.y;
        const c0x = p0.x + edx * u0;
        const c0y = p0.y + edy * u0;
        const c1x = p0.x + edx * u1;
        const c1y = p0.y + edy * u1;
        contacts.push({ x: c0x, y: c0y });
        if (Math.hypot(c1x - c0x, c1y - c0y) > 2.0) {
          contacts.push({ x: c1x, y: c1y });
        }
      }
    } else if (rawPts.length === 1) {
      contacts.push({ x: rawPts[0].x, y: rawPts[0].y });
    } else {
      contacts.push({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 });
    }

    return { nx, ny, pen: bestPen, contacts };
  }

  function resolveBodyPair(a, b, col) {
    const invSum = a.invMass + b.invMass;
    if (invSum <= 0) return;

    const slop = 0.22;
    const percent = 0.85;
    const corrMag = (Math.max(col.pen - slop, 0) / invSum) * percent;
    if (corrMag > 0) {
      a.x -= col.nx * corrMag * a.invMass;
      a.y -= col.ny * corrMag * a.invMass;
      b.x += col.nx * corrMag * b.invMass;
      b.y += col.ny * corrMag * b.invMass;
      updateOBB(a);
      updateOBB(b);
    }

    const contacts = col.contacts;
    const invCount = 1 / contacts.length;
    const mu = 0.44;
    const eBase = Math.min(a.restitution, b.restitution);
    const tx = -col.ny;
    const ty = col.nx;

    for (let i = 0; i < contacts.length; i++) {
      const cp = contacts[i];
      const rAx = cp.x - a.x;
      const rAy = cp.y - a.y;
      const rBx = cp.x - b.x;
      const rBy = cp.y - b.y;

      const vAx = a.vx - a.va * rAy;
      const vAy = a.vy + a.va * rAx;
      const vBx = b.vx - b.va * rBy;
      const vBy = b.vy + b.va * rBx;

      const rvx = vBx - vAx;
      const rvy = vBy - vAy;
      const vn = rvx * col.nx + rvy * col.ny;
      if (vn > 0) continue;

      const rACrossN = rAx * col.ny - rAy * col.nx;
      const rBCrossN = rBx * col.ny - rBy * col.nx;
      const denomN = invSum + rACrossN * rACrossN * a.invInertia + rBCrossN * rBCrossN * b.invInertia;
      if (denomN <= 1e-6) continue;

      const effE = Math.abs(vn) < 48 ? 0 : eBase;
      const j = (-(1 + effE) * vn * invCount) / denomN;

      a.vx -= j * col.nx * a.invMass;
      a.vy -= j * col.ny * a.invMass;
      a.va -= rACrossN * j * a.invInertia;
      b.vx += j * col.nx * b.invMass;
      b.vy += j * col.ny * b.invMass;
      b.va += rBCrossN * j * b.invInertia;

      // Tangent friction
      const vAx2 = a.vx - a.va * rAy;
      const vAy2 = a.vy + a.va * rAx;
      const vBx2 = b.vx - b.va * rBy;
      const vBy2 = b.vy + b.va * rBx;
      const vt = (vBx2 - vAx2) * tx + (vBy2 - vAy2) * ty;

      const rACrossT = rAx * ty - rAy * tx;
      const rBCrossT = rBx * ty - rBy * tx;
      const denomT = invSum + rACrossT * rACrossT * a.invInertia + rBCrossT * rBCrossT * b.invInertia;
      if (denomT > 1e-6) {
        let jt = (-vt * invCount) / denomT;
        const maxF = j * mu;
        jt = Math.max(-maxF, Math.min(maxF, jt));
        a.vx -= jt * tx * a.invMass;
        a.vy -= jt * ty * a.invMass;
        a.va -= rACrossT * jt * a.invInertia;
        b.vx += jt * tx * b.invMass;
        b.vy += jt * ty * b.invMass;
        b.va += rBCrossT * jt * b.invInertia;
      }
    }
  }

  function stepPhysics(dt) {
    const GRAVITY = 1520;
    const SUBSTEPS = 4;
    const SOLVER_ITERS = 8;
    const subDt = dt / SUBSTEPS;

    for (let sub = 0; sub < SUBSTEPS; sub++) {
      // 1. Apply gravity + spring-tether pointer drag
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.vy += GRAVITY * subDt;

        if (activeDrag && activeDrag.body === b) {
          const rx = activeDrag.localX * b.ux + activeDrag.localY * b.vxAxis;
          const ry = activeDrag.localX * b.uy + activeDrag.localY * b.vyAxis;
          const gx = b.x + rx;
          const gy = b.y + ry;
          const velX = b.vx - b.va * ry;
          const velY = b.vy + b.va * rx;

          let fx = ((activeDrag.targetX - gx) * 280 - velX * 24) * b.mass;
          let fy = ((activeDrag.targetY - gy) * 280 - velY * 24) * b.mass;
          const fMag = Math.hypot(fx, fy);
          const maxForce = 26000 * b.mass;
          if (fMag > maxForce) {
            const s = maxForce / fMag;
            fx *= s;
            fy *= s;
          }
          b.vx += fx * b.invMass * subDt;
          b.vy += fy * b.invMass * subDt;
          b.va += (rx * fy - ry * fx) * b.invInertia * subDt;
          b.va *= 0.96;
        }

        b.vx *= 0.997;
        b.vy *= 0.997;
        b.va *= 0.993;

        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 2200) {
          const s = 2200 / speed;
          b.vx *= s;
          b.vy *= s;
        }
        b.va = Math.max(-14, Math.min(14, b.va));

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.va * subDt;
        updateOBB(b);
      }

      // 2. Iterative SAT OBB & wall solver
      for (let iter = 0; iter < SOLVER_ITERS; iter++) {
        for (let i = 0; i < bodies.length; i++) {
          resolveWalls(bodies[i]);
        }
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i];
          for (let j = i + 1; j < bodies.length; j++) {
            const col = detectOBBCollision(a, bodies[j]);
            if (col) resolveBodyPair(a, bodies[j], col);
          }
        }
      }

      // 3. Final arena boundary guarantee + micro-sleep damping
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        resolveWalls(b);
        if (!b.dragging && Math.hypot(b.vx, b.vy) < 8 && Math.abs(b.va) < 0.08) {
          b.vx *= 0.85;
          b.vy *= 0.85;
          b.va *= 0.85;
        }
      }
    }
  }

  function frame(nowMs) {
    rafId = 0;
    if (!isVisible) return;
    const dt = Math.min((nowMs - prevMs) * 0.001, 0.032);
    prevMs = nowMs;

    stepPhysics(dt);

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      b.el.style.transform = `translate3d(${(b.x - b.drawHW).toFixed(1)}px, ${(b.y - b.drawHH).toFixed(1)}px, 0) rotate(${b.angle.toFixed(3)}rad)`;
    }

    rafId = requestAnimationFrame(frame);
  }

  const resizeObs = new ResizeObserver(() => {
    const rect = arena.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      width = rect.width;
      height = rect.height;
      bodies.forEach((b) => {
        b.x = Math.max(b.hw + pad, Math.min(width - b.hw - pad, b.x));
        b.y = Math.min(height - b.hh - pad, b.y);
        updateOBB(b);
      });
    }
  });
  resizeObs.observe(arena);

  const visObs = new IntersectionObserver(
    (entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (isVisible) {
        createBodies();
        if (!rafId) {
          prevMs = performance.now();
          rafId = requestAnimationFrame(frame);
        }
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { rootMargin: '120px' }
  );
  visObs.observe(arena);
}

export function initMotionSections() {
  initSectionReveals();
  initExperienceTimeline();
  initKineticMarquee();
  initSkillCardOptics();
  initMagneticButtons();
  initFooterPhysicsPlayground();
}
