/**
 * Contact Section Interactive Water-Ripple Surface
 * Calm, theme-aware 2D Canvas ripple layer for the recessed Contact CTA card.
 * Emits gentle ambient rings, pointer-move wakes, and concentric click ripples.
 */

export function createContactRipple({ canvas, container, getIsDark }) {
  if (!canvas || !container) {
    return { setIsDark: () => {}, burst: () => {} };
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { setIsDark: () => {}, burst: () => {} };
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isReducedMotion = reducedMotionQuery.matches;
  let isDark = Boolean(getIsDark?.());
  let isVisible = false;
  let width = 0;
  let height = 0;
  let rafId = 0;

  const ripples = [];
  const MAX_RIPPLES = 26;

  let lastMoveTime = 0;
  let lastMoveX = -999;
  let lastMoveY = -999;
  let lastAmbientTime = 0;

  function getAccentRgb() {
    // Optical Ice (#7CC4FF) in Dark Mode, Refractive Cobalt (#1B5FD6) in Light Mode
    return isDark ? '124, 196, 255' : '27, 95, 214';
  }

  function spawnRipple(x, y, maxRadius, alpha, lineWidth, speed) {
    if (isReducedMotion) return;
    if (ripples.length >= MAX_RIPPLES) {
      ripples.shift();
    }
    ripples.push({
      x,
      y,
      radius: 4,
      maxRadius,
      alpha,
      lineWidth,
      speed,
    });
  }

  function drawAmbientHalo(timeSec) {
    const cx = width * 0.78;
    const cy = height * 0.42;
    const pulse = isReducedMotion ? 1 : 0.94 + Math.sin(timeSec * 0.9) * 0.06;
    const outerR = Math.max(width, height) * 0.48 * pulse;
    const rgb = getAccentRgb();

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, outerR);
    grad.addColorStop(0, `rgba(${rgb}, ${isDark ? 0.16 : 0.11})`);
    grad.addColorStop(0.42, `rgba(${rgb}, ${isDark ? 0.06 : 0.04})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function renderStatic() {
    if (width <= 0 || height <= 0) return;
    ctx.clearRect(0, 0, width, height);
    drawAmbientHalo(0);
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));

    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (isReducedMotion) {
      renderStatic();
    }
  }

  function frame(nowMs) {
    rafId = 0;
    if (!isVisible || isReducedMotion) return;

    const nowSec = nowMs * 0.001;
    if (nowSec - lastAmbientTime > 2.8 && width > 0) {
      lastAmbientTime = nowSec;
      const ox = width * (0.76 + Math.sin(nowSec * 0.5) * 0.04);
      const oy = height * (0.42 + Math.cos(nowSec * 0.4) * 0.05);
      spawnRipple(ox, oy, Math.min(width, height) * 0.52, isDark ? 0.24 : 0.18, 1.35, 1.45);
    }

    ctx.clearRect(0, 0, width, height);
    drawAmbientHalo(nowSec);

    const rgb = getAccentRgb();
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.radius += rp.speed;
      const progress = rp.radius / rp.maxRadius;

      if (progress >= 1) {
        ripples.splice(i, 1);
        continue;
      }

      const fade = (1 - progress) * (1 - progress);
      const curAlpha = rp.alpha * fade;

      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rgb}, ${curAlpha.toFixed(4)})`;
      ctx.lineWidth = rp.lineWidth * (1 - progress * 0.35);
      ctx.stroke();

      // Subtle inner secondary harmonic ring on wakes and clicks
      if (rp.radius > 16 && rp.alpha > 0.2) {
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${(curAlpha * 0.45).toFixed(4)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (isReducedMotion || !isVisible || rafId) return;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function toLocalCoords(event) {
    const rect = container.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  container.addEventListener(
    'pointermove',
    (event) => {
      if (isReducedMotion) return;
      const now = performance.now();
      const { x, y } = toLocalCoords(event);
      const dist = Math.hypot(x - lastMoveX, y - lastMoveY);
      if (now - lastMoveTime >= 48 && dist > 26) {
        lastMoveTime = now;
        lastMoveX = x;
        lastMoveY = y;
        spawnRipple(x, y, 165, isDark ? 0.30 : 0.24, 1.35, 1.95);
      }
    },
    { passive: true }
  );

  container.addEventListener('pointerdown', (event) => {
    if (isReducedMotion) return;
    const { x, y } = toLocalCoords(event);
    spawnRipple(x, y, 300, 0.48, 1.85, 2.55);
    spawnRipple(x, y, 220, 0.38, 1.25, 2.05);
  });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  const visObserver = new IntersectionObserver(
    (entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (isVisible) {
        resize();
        if (isReducedMotion) {
          renderStatic();
        } else {
          startLoop();
        }
      } else {
        stopLoop();
      }
    },
    { rootMargin: '120px' }
  );
  visObserver.observe(container);

  reducedMotionQuery.addEventListener('change', (event) => {
    isReducedMotion = event.matches;
    if (isReducedMotion) {
      ripples.length = 0;
      stopLoop();
      renderStatic();
    } else if (isVisible) {
      startLoop();
    }
  });

  resize();

  return {
    setIsDark(dark) {
      isDark = Boolean(dark);
      if (isReducedMotion) {
        renderStatic();
      }
    },
    burst(clientX, clientY) {
      if (isReducedMotion) return;
      const rect = container.getBoundingClientRect();
      const lx = typeof clientX === 'number' ? clientX - rect.left : rect.width * 0.4;
      const ly = typeof clientY === 'number' ? clientY - rect.top : rect.height * 0.65;
      spawnRipple(lx, ly, Math.max(width, height) * 0.56, 0.58, 2.1, 3.2);
      spawnRipple(lx, ly, Math.max(width, height) * 0.40, 0.46, 1.5, 2.55);
      spawnRipple(lx, ly, Math.max(width, height) * 0.24, 0.36, 1.1, 1.95);
    },
  };
}
