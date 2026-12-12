/**
 * Opening Preloader — iOS Liquid Glass Optical Droplet × Stepped 5-Column Curtain Sweep
 * Renders a real-time 60fps HiDPI Liquid Glass lens with organic surface-tension morphing,
 * curved chromatic rim dispersion, internal bottom-right caustic focus, specular glass arcs,
 * real 21-frame turntable preload sync, and a stepped 5-column curtain reveal into the Hero Orb.
 */

const STORAGE_KEY = 'fa_intro_seen';

export function initPreloader({ frameUrls = [], sharedFrames = null, onReveal = () => {} } = {}) {
  const root = document.getElementById('siteLoader');
  if (!root) return;

  const forceIntro = new URLSearchParams(window.location.search).get('intro') === '1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let alreadySeen = false;
  try {
    alreadySeen = sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    alreadySeen = false;
  }

  if (reducedMotion || (alreadySeen && !forceIntro)) {
    document.documentElement.classList.remove('is-preloading');
    document.documentElement.classList.add('skip-preloader');
    root.remove();
    return;
  }

  document.documentElement.classList.add('is-preloading');

  const counterEl = document.getElementById('loaderCounter');
  const statusEl = document.getElementById('loaderStatus');
  const glassCanvas = document.getElementById('loaderGlassCanvas');
  const ctx = glassCanvas ? glassCanvas.getContext('2d') : null;

  const CSS_SIZE = 420;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (glassCanvas && ctx) {
    glassCanvas.width = Math.round(CSS_SIZE * dpr);
    glassCanvas.height = Math.round(CSS_SIZE * dpr);
    ctx.scale(dpr, dpr);
  }

  function isDarkMode() {
    const scheme = document.documentElement.style.colorScheme ||
      document.querySelector('meta[name="color-scheme"]')?.content || '';
    if (scheme === 'dark') return true;
    if (scheme === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  const totalFrames = sharedFrames ? sharedFrames.total : frameUrls.length;
  let loadedFrames = sharedFrames ? sharedFrames.getLoadedCount() : 0;
  let fontsReady = false;
  let targetProgress = 0.04;
  let shownProgress = 0;
  let finished = false;
  let burstStartMs = 0;
  let rafId = 0;
  let unsubscribeFrames = null;

  const startMs = performance.now();
  const MIN_MS = 1420;
  const MAX_MS = 2500;

  // Subtle reactive light tilt when pointer moves during preload
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e) => {
    ptr.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    ptr.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  function recomputeTarget() {
    const frameFrac = totalFrames > 0 ? loadedFrames / totalFrames : 1;
    const fontFrac = fontsReady ? 1 : 0;
    targetProgress = Math.min(1, frameFrac * 0.84 + fontFrac * 0.16);
  }

  // Real preload of all 21 turntable frames (shared decoded pool prevents duplicate decodes)
  if (sharedFrames) {
    unsubscribeFrames = sharedFrames.subscribe((loaded) => {
      loadedFrames = loaded;
      recomputeTarget();
    });
    recomputeTarget();
  } else {
    frameUrls.forEach((src) => {
      const im = new Image();
      im.decoding = 'async';
      const done = () => {
        loadedFrames += 1;
        recomputeTarget();
      };
      im.onload = () => {
        if (typeof im.decode === 'function') {
          im.decode().catch(() => {}).finally(done);
        } else {
          done();
        }
      };
      im.onerror = done;
      im.src = src;
    });
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready
      .then(() => {
        fontsReady = true;
        recomputeTarget();
      })
      .catch(() => {
        fontsReady = true;
        recomputeTarget();
      });
  } else {
    fontsReady = true;
    recomputeTarget();
  }

  // Build smooth organic liquid-glass closed contour path around (cx, cy)
  function buildLiquidPath(cx, cy, baseR, t, wobbleScale, tiltX, tiltY) {
    const N = 48;
    const pts = new Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const w =
        Math.sin(a * 2 + t * 1.85) * 2.6 +
        Math.cos(a * 3 - t * 1.45) * 1.9 +
        Math.sin(a * 5 + t * 1.15) * 0.85 +
        (Math.cos(a) * tiltX + Math.sin(a) * tiltY) * 2.2;
      const r = baseR + w * wobbleScale;
      pts[i] = { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    }
    const path = new Path2D();
    for (let i = 0; i < N; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % N];
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (i === 0) {
        const pPrev = pts[N - 1];
        path.moveTo((pPrev.x + p0.x) * 0.5, (pPrev.y + p0.y) * 0.5);
      }
      path.quadraticCurveTo(p0.x, p0.y, mx, my);
    }
    path.closePath();
    return path;
  }

  function renderLiquidGlass(nowMs) {
    if (!ctx) return;
    const t = (nowMs - startMs) * 0.001;
    const dark = isDarkMode();

    ptr.x += (ptr.tx - ptr.x) * 0.1;
    ptr.y += (ptr.ty - ptr.y) * 0.1;

    ctx.clearRect(0, 0, CSS_SIZE, CSS_SIZE);

    const cx = CSS_SIZE * 0.5;
    const cy = CSS_SIZE * 0.5;

    // Burst expansion curve when finished
    let burstP = 0;
    let glassAlpha = 1;
    if (finished && burstStartMs > 0) {
      burstP = Math.min(1, (nowMs - burstStartMs) / 420);
      const easeOut = 1 - Math.pow(1 - burstP, 3);
      glassAlpha = Math.max(0, 1 - Math.pow(burstP, 1.5));
      // Expand outward into a thin refractive wave
      burstP = easeOut;
    }

    const baseR = (66 + shownProgress * 14) * (1 + burstP * 0.55);
    const wobble = (1.0 + Math.sin(t * 2.2) * 0.18) * (1 + burstP * 1.4);
    const lx = cx - baseR * 0.36 + ptr.x * 10;
    const ly = cy - baseR * 0.38 + ptr.y * 10;
    const bx = cx + baseR * 0.34 - ptr.x * 8;
    const by = cy + baseR * 0.38 - ptr.y * 8;

    ctx.save();
    ctx.globalAlpha = glassAlpha;

    // 1. Soft refractive shadow + bottom caustic spill onto the surface underneath
    const spillGrad = ctx.createRadialGradient(bx, by + 10, 4, cx, cy + 14, baseR * 1.55);
    if (dark) {
      spillGrad.addColorStop(0, 'rgba(124, 196, 255, 0.24)');
      spillGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.08)');
      spillGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      spillGrad.addColorStop(0, 'rgba(27, 95, 214, 0.18)');
      spillGrad.addColorStop(0.48, 'rgba(56, 189, 248, 0.07)');
      spillGrad.addColorStop(1, 'rgba(27, 95, 214, 0)');
    }
    ctx.fillStyle = spillGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + 12, baseR * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // 2. Main organic Liquid Glass silhouette
    const glassPath = buildLiquidPath(cx, cy, baseR, t, wobble, ptr.x, ptr.y);

    // Clip interior for refracted caustic ribbons, meniscus depth, and internal bounce
    ctx.save();
    ctx.clip(glassPath);

    // Translucent optical body gradient (iOS Liquid Glass clarity)
    const bodyGrad = ctx.createRadialGradient(lx, ly, baseR * 0.06, cx, cy, baseR * 1.08);
    if (dark) {
      bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
      bodyGrad.addColorStop(0.32, 'rgba(148, 215, 255, 0.10)');
      bodyGrad.addColorStop(0.72, 'rgba(18, 28, 44, 0.42)');
      bodyGrad.addColorStop(1, 'rgba(124, 196, 255, 0.26)');
    } else {
      bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0.84)');
      bodyGrad.addColorStop(0.35, 'rgba(235, 246, 255, 0.42)');
      bodyGrad.addColorStop(0.76, 'rgba(202, 224, 248, 0.30)');
      bodyGrad.addColorStop(1, 'rgba(27, 95, 214, 0.22)');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(cx - baseR - 20, cy - baseR - 20, (baseR + 20) * 2, (baseR + 20) * 2);

    // Magnified & curved refracted light ribbons drifting inside the liquid lens
    const sweep1X = cx + Math.sin(t * 1.15) * baseR * 0.42 + ptr.x * 16;
    const sweep1Y = cy + Math.cos(t * 0.85) * baseR * 0.32 + ptr.y * 16;
    const caustic1 = ctx.createRadialGradient(sweep1X, sweep1Y, 2, sweep1X, sweep1Y, baseR * 0.85);
    caustic1.addColorStop(0, dark ? 'rgba(140, 220, 255, 0.30)' : 'rgba(56, 189, 248, 0.28)');
    caustic1.addColorStop(0.5, dark ? 'rgba(99, 102, 241, 0.14)' : 'rgba(27, 95, 214, 0.10)');
    caustic1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = caustic1;
    ctx.fillRect(cx - baseR - 12, cy - baseR - 12, (baseR + 12) * 2, (baseR + 12) * 2);

    // Opposite-side focused internal caustic bounce (bottom-right bright liquid glow)
    const bounceGrad = ctx.createRadialGradient(bx, by, 2, bx, by, baseR * 0.65);
    bounceGrad.addColorStop(0, dark ? 'rgba(165, 232, 255, 0.48)' : 'rgba(255, 255, 255, 0.88)');
    bounceGrad.addColorStop(0.45, dark ? 'rgba(124, 196, 255, 0.18)' : 'rgba(56, 189, 248, 0.22)');
    bounceGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bounceGrad;
    ctx.fillRect(cx - baseR - 12, cy - baseR - 12, (baseR + 12) * 2, (baseR + 12) * 2);

    // Thick curved meniscus inner rim darkening & Fresnel depth
    const rimGrad = ctx.createRadialGradient(cx, cy, baseR * 0.68, cx, cy, baseR * 1.04);
    rimGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rimGrad.addColorStop(0.72, dark ? 'rgba(5, 10, 18, 0.28)' : 'rgba(15, 35, 72, 0.08)');
    rimGrad.addColorStop(0.92, dark ? 'rgba(168, 224, 255, 0.34)' : 'rgba(255, 255, 255, 0.72)');
    rimGrad.addColorStop(1, dark ? 'rgba(255, 255, 255, 0.65)' : 'rgba(27, 95, 214, 0.32)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(cx - baseR - 12, cy - baseR - 12, (baseR + 12) * 2, (baseR + 12) * 2);

    // Glossy Apple Liquid Glass top-left curved specular crescent
    ctx.save();
    ctx.translate(cx - baseR * 0.31 + ptr.x * 5, cy - baseR * 0.36 + ptr.y * 5);
    ctx.rotate(-0.62);
    const specGrad = ctx.createLinearGradient(0, -14, 0, 14);
    specGrad.addColorStop(0, dark ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.96)');
    specGrad.addColorStop(0.55, dark ? 'rgba(210, 240, 255, 0.28)' : 'rgba(255, 255, 255, 0.45)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, baseR * 0.34, baseR * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp secondary pinpoint reflection
    ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.98)';
    ctx.beginPath();
    ctx.arc(cx - baseR * 0.50 + ptr.x * 4, cy - baseR * 0.16 + ptr.y * 4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end interior clip

    // 3. Signature iOS 26 Prismatic Chromatic Dispersion Glass Rim (Cyan / Indigo / Specular White)
    ctx.save();
    ctx.translate(-1.3, -1.0);
    ctx.strokeStyle = dark ? 'rgba(110, 231, 255, 0.52)' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke(glassPath);
    ctx.restore();

    ctx.save();
    ctx.translate(1.3, 1.1);
    ctx.strokeStyle = dark ? 'rgba(129, 140, 248, 0.45)' : 'rgba(27, 95, 214, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.stroke(glassPath);
    ctx.restore();

    // Razor-sharp Fresnel outer glass rim
    const edgeGrad = ctx.createLinearGradient(cx - baseR, cy - baseR, cx + baseR, cy + baseR);
    edgeGrad.addColorStop(0, dark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.98)');
    edgeGrad.addColorStop(0.45, dark ? 'rgba(124, 196, 255, 0.30)' : 'rgba(27, 95, 214, 0.25)');
    edgeGrad.addColorStop(1, dark ? 'rgba(186, 234, 255, 0.72)' : 'rgba(255, 255, 255, 0.92)');
    ctx.strokeStyle = edgeGrad;
    ctx.lineWidth = 1.8;
    ctx.stroke(glassPath);

    // 4. Precision Liquid Progress Halo around the glass orb (0% -> 100%)
    const ringR = baseR + 18;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = dark ? 'rgba(244, 246, 250, 0.09)' : 'rgba(17, 18, 22, 0.09)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    const startAngle = -Math.PI * 0.5;
    const endAngle = startAngle + Math.PI * 2 * shownProgress;
    if (shownProgress > 0.005) {
      const arcGrad = ctx.createLinearGradient(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
      arcGrad.addColorStop(0, dark ? '#7CC4FF' : '#1B5FD6');
      arcGrad.addColorStop(0.6, dark ? '#C4E7FF' : '#38BDF8');
      arcGrad.addColorStop(1, dark ? '#FFFFFF' : '#1B5FD6');
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, startAngle, endAngle);
      ctx.strokeStyle = arcGrad;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Luminous liquid bead leading the progress arc
      const hx = cx + Math.cos(endAngle) * ringR;
      const hy = cy + Math.sin(endAngle) * ringR;
      const beadGlow = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, 9);
      beadGlow.addColorStop(0, dark ? 'rgba(255, 255, 255, 0.95)' : 'rgba(27, 95, 214, 0.95)');
      beadGlow.addColorStop(0.45, dark ? 'rgba(124, 196, 255, 0.55)' : 'rgba(56, 189, 248, 0.45)');
      beadGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beadGlow;
      ctx.beginPath();
      ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function finishSequence(nowMs) {
    if (finished) return;
    finished = true;
    burstStartMs = nowMs;

    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }

    if (counterEl) counterEl.textContent = '100%';
    if (statusEl) statusEl.textContent = 'SURFACE READY';
    root.setAttribute('aria-valuenow', '100');

    // Stage B: Liquid Glass droplet expands & bursts into prismatic ripple rings
    root.classList.add('is-bursting');

    // Stage C: Stepped 5-Column Curtain Sweep + live Hero water ripple
    window.setTimeout(() => {
      root.classList.add('is-revealing');
      try {
        onReveal();
      } catch {
        // Non-fatal
      }
    }, 340);

    // Clean teardown once all 5 curtain columns finish lifting (scrollbar stays stable)
    window.setTimeout(() => {
      document.documentElement.classList.remove('is-preloading');
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      window.removeEventListener('pointermove', onPointerMove);
      unsubscribeFrames?.();
      root.remove();
    }, 1020);
  }

  function tick(nowMs) {
    if (!finished) {
      const elapsed = nowMs - startMs;
      const timeCap = Math.min(1, elapsed / MIN_MS);
      const forcedComplete = elapsed >= MAX_MS;

      const effectiveGoal = forcedComplete ? 1 : Math.min(targetProgress, timeCap);
      shownProgress += (effectiveGoal - shownProgress) * 0.15;
      if (effectiveGoal >= 0.995 && shownProgress > 0.985) {
        shownProgress = 1;
      }

      const pct = Math.min(100, Math.max(0, Math.round(shownProgress * 100)));
      if (counterEl) counterEl.textContent = `${String(pct).padStart(2, '0')}%`;
      root.setAttribute('aria-valuenow', String(pct));

      if (statusEl) {
        if (pct >= 98) {
          statusEl.textContent = 'SURFACE READY';
        } else if (totalFrames > 0) {
          const shownFrames = Math.min(totalFrames, Math.max(loadedFrames, Math.round(shownProgress * totalFrames)));
          statusEl.textContent = `CALIBRATING OPTICS · ${String(shownFrames).padStart(2, '0')}/${totalFrames}`;
        } else {
          statusEl.textContent = 'CALIBRATING OPTICS';
        }
      }

      if (shownProgress >= 1) {
        finishSequence(nowMs);
      }
    }

    const burstDone = finished && burstStartMs > 0 && nowMs - burstStartMs > 460;
    if (!burstDone) {
      renderLiquidGlass(nowMs);
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  }

  rafId = requestAnimationFrame(tick);
}
