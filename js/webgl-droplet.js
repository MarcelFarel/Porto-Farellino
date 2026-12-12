/**
 * WebGL2 Living Water & Genie 4 Optical Liquid-Glass Engine (v7)
 * Guarantees real, wet, refractive liquid optics & curved glass refraction across ALL browsers:
 *   - Primary Path (WebGL2):
 *       • Pass 1: Real-time 2D Shallow-Water Wave Equation PDE Ping-Pong FBO (192x192, fixed 60Hz)
 *       • Pass 2: Genie 4 Single-Pass 19-Tap Hex Mipmap Bokeh + Dual-Zone Ocular Glass Lens +
 *         3-Tier Beveled Multi-Media Liquid-Glass Transition + Glossy 3D Wet Specular Caustics
 *       • Zero pow(0, y) NaN hazards on Windows ANGLE/D3D11
 *   - Optical CPU Fallback (Canvas 2D Pixel Refraction Engine):
 *       • Automatically runs if WebGL2 context creation is blocked/unavailable in embedded webviews
 *       • Runs the exact same 2D Shallow-Water PDE + pixel-level dual-zone Genie glass refraction,
 *         R/B rim dispersion, wet specular glints, and bokeh pond ripples at 60fps
 *   - Supports multi-media video/image (`mediaSources`), `prefers-reduced-motion`, & `?debug=1` tuner
 */

const VERTEX_SHADER = `#version 300 es
  precision highp float;
  out vec2 v_uv;
  void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    v_uv = p;
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }
`;

// --------------------------------------------------------------------------
// PASS 1: Real-Time 2D Shallow-Water Wave Equation PDE (192x192 Ping-Pong FBO)
// --------------------------------------------------------------------------
const SIM_FRAGMENT_SHADER = `#version 300 es
  precision highp float;

  in vec2 v_uv;
  out vec4 fragColor;

  uniform sampler2D u_prevSim;
  uniform vec2 u_simTexel;
  uniform vec2 u_aspectFix;
  uniform float u_damping;
  uniform vec4 u_drop;        // xy = uv, z = radius, w = impulse
  uniform vec4 u_ambientDrop; // xy = uv, z = radius, w = impulse
  uniform vec2 u_scrollSurge; // x = orb norm radius, y = surge impulse
  uniform float u_usePacked;  // 1.0 if RGBA8 16-bit packing, 0.0 if RGBA16F

  vec2 pack16(float v) {
    float u = clamp(v * 0.5 + 0.5, 0.0, 1.0);
    float scaled = u * 255.0;
    float hi = floor(scaled) / 255.0;
    float lo = fract(scaled);
    return vec2(hi, lo);
  }

  float unpack16(vec2 p) {
    return (p.x + p.y / 255.0) * 2.0 - 1.0;
  }

  vec2 readState(vec2 uv) {
    vec4 s = texture(u_prevSim, clamp(uv, u_simTexel, 1.0 - u_simTexel));
    if (u_usePacked > 0.5) {
      return vec2(unpack16(s.rg), unpack16(s.ba));
    }
    return s.rg;
  }

  void main() {
    vec2 curPrev = readState(v_uv);
    float hCur = curPrev.x;
    float hPrev = curPrev.y;

    float hL = readState(v_uv - vec2(u_simTexel.x, 0.0)).x;
    float hR = readState(v_uv + vec2(u_simTexel.x, 0.0)).x;
    float hD = readState(v_uv - vec2(0.0, u_simTexel.y)).x;
    float hU = readState(v_uv + vec2(0.0, u_simTexel.y)).x;

    float hLD = readState(v_uv + vec2(-u_simTexel.x, -u_simTexel.y)).x;
    float hRD = readState(v_uv + vec2( u_simTexel.x, -u_simTexel.y)).x;
    float hLU = readState(v_uv + vec2(-u_simTexel.x,  u_simTexel.y)).x;
    float hRU = readState(v_uv + vec2( u_simTexel.x,  u_simTexel.y)).x;

    // Isotropic 9-point wave propagation (eliminates diamond grid artifacts)
    float avgNeighbors = (hL + hR + hD + hU) * 0.2 + (hLD + hRD + hLU + hRU) * 0.05;
    float hNext = (avgNeighbors * 2.0 - hPrev) * u_damping;

    // Absorbing sponge border
    float edgeDist = min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y));
    float borderDamp = smoothstep(0.0, 0.055, edgeDist);
    hNext *= mix(0.90, 1.0, borderDamp);

    if (abs(u_drop.w) > 0.0001) {
      vec2 d = (v_uv - u_drop.xy) * u_aspectFix;
      float r = length(d);
      if (r < u_drop.z) {
        float t = 1.0 - r / u_drop.z;
        float bell = 0.5 - 0.5 * cos(t * 3.14159265);
        hNext += bell * u_drop.w;
      }
    }

    if (abs(u_ambientDrop.w) > 0.0001) {
      vec2 d = (v_uv - u_ambientDrop.xy) * u_aspectFix;
      float r = length(d);
      if (r < u_ambientDrop.z) {
        float t = 1.0 - r / u_ambientDrop.z;
        float bell = 0.5 - 0.5 * cos(t * 3.14159265);
        hNext += bell * u_ambientDrop.w;
      }
    }

    if (abs(u_scrollSurge.y) > 0.0001) {
      vec2 center = vec2(0.5, 0.56);
      float d = length((v_uv - center) * u_aspectFix);
      float rd = (d - u_scrollSurge.x) / 0.045;
      hNext += exp(-(rd * rd)) * u_scrollSurge.y;
    }

    hNext = clamp(hNext, -0.95, 0.95);

    if (u_usePacked > 0.5) {
      fragColor = vec4(pack16(hNext), pack16(hCur));
    } else {
      fragColor = vec4(hNext, hCur, 0.0, 1.0);
    }
  }
`;

// --------------------------------------------------------------------------
// PASS 2: Genie 4 Optical Glass Lens + 19-Tap Bokeh + Living Shallow-Water Composite
// --------------------------------------------------------------------------
const RENDER_FRAGMENT_SHADER = `#version 300 es
  precision highp float;

  in vec2 v_uv;
  out vec4 fragColor;

  uniform sampler2D u_texA;
  uniform sampler2D u_texB;
  uniform sampler2D u_waterSim;
  uniform vec2 u_simTexel;
  uniform float u_usePacked;
  uniform float u_hasTexA;
  uniform float u_hasTexB;
  uniform vec2 u_texResA;
  uniform vec2 u_texResB;
  uniform vec2 u_res;
  uniform float u_time;

  uniform float u_zoom;
  uniform float u_radiusScale;
  uniform float u_isDark;
  uniform float u_reduced;

  // Tunable optical parameters (exposed via ?debug=1)
  uniform float u_ocularBulge;
  uniform float u_refraction;
  uniform float u_bevelWidth;
  uniform float u_rimFoldWidth;
  uniform float u_edgeRefraction;
  uniform float u_cursorEffect;
  uniform float u_vignetteDarkness;
  uniform float u_bokehStrength;

  // 3-Tier Beveled Liquid-Glass Transition uniforms
  uniform float u_waveMix;
  uniform float u_singleMediaWave;
  uniform vec4 u_waveParamsA; // x = frontPos, y = envFade, z = seedA, w = seedB
  uniform vec2 u_sweepDir;

  const float PI = 3.14159265359;
  const vec2 LIGHT_DIR_A = vec2(-0.6, 0.8);
  const vec2 LIGHT_DIR_B = vec2(0.65493, -0.75569);

  float safePow(float b, float e) {
    return b <= 0.0 ? 0.0 : pow(b, e);
  }

  vec2 mirrorUv(vec2 uv) {
    vec2 t = mod(uv, 2.0);
    t = mix(t, 2.0 - t, step(1.0, t));
    return clamp(t, vec2(0.002), vec2(0.998));
  }

  float sampleWaterHeight(vec2 uv) {
    vec2 cuv = clamp(uv, u_simTexel, 1.0 - u_simTexel);
    if (u_usePacked < 0.5) {
      return texture(u_waterSim, cuv).r;
    }
    vec2 grid = cuv / u_simTexel - 0.5;
    vec2 f = fract(grid);
    vec2 base = (floor(grid) + 0.5) * u_simTexel;
    vec4 s00 = texture(u_waterSim, base);
    vec4 s10 = texture(u_waterSim, base + vec2(u_simTexel.x, 0.0));
    vec4 s01 = texture(u_waterSim, base + vec2(0.0, u_simTexel.y));
    vec4 s11 = texture(u_waterSim, base + u_simTexel);
    float h00 = (s00.r + s00.g / 255.0) * 2.0 - 1.0;
    float h10 = (s10.r + s10.g / 255.0) * 2.0 - 1.0;
    float h01 = (s01.r + s01.g / 255.0) * 2.0 - 1.0;
    float h11 = (s11.r + s11.g / 255.0) * 2.0 - 1.0;
    return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
  }

  vec3 sampleWaterField(vec2 uv) {
    vec2 eps = u_simTexel * 1.5;
    float hC = sampleWaterHeight(uv);
    float hL = sampleWaterHeight(uv - vec2(eps.x, 0.0));
    float hR = sampleWaterHeight(uv + vec2(eps.x, 0.0));
    float hD = sampleWaterHeight(uv - vec2(0.0, eps.y));
    float hU = sampleWaterHeight(uv + vec2(0.0, eps.y));
    return vec3((hR - hL) * 0.5, (hU - hD) * 0.5, hC);
  }

  vec2 toMediaUv(vec2 screenUv, vec2 texRes) {
    float canvasAspect = u_res.x / max(u_res.y, 1.0);
    float texAspect = texRes.x / max(texRes.y, 1.0);

    vec2 puv;
    if (texAspect < 1.1) {
      if (canvasAspect > texAspect) {
        float wRatio = texAspect / canvasAspect;
        puv.x = screenUv.x;
        puv.y = (0.85 - screenUv.y) * wRatio + 0.025;
      } else {
        float xScale = canvasAspect / max(texAspect, 0.001);
        float yZoom = 1.0 / 0.87;
        puv.x = (screenUv.x - 0.5) * (xScale * yZoom) + 0.5;
        puv.y = (0.85 - screenUv.y) * yZoom;
      }
      return mirrorUv(puv);
    } else {
      float scaleX = canvasAspect / max(texAspect, 0.001);
      float invH = 1.0 / 0.96;
      puv.x = (screenUv.x - 0.5) * (scaleX * invH) + 0.5;
      puv.y = (1.0 - screenUv.y - 0.095) * invH;
      return clamp(puv, vec2(0.004), vec2(0.996));
    }
  }

  vec3 sampleSlotALod(vec2 screenUv, float lod) {
    if (u_hasTexA < 0.5) {
      vec3 d = mix(vec3(0.06, 0.07, 0.09), vec3(0.14, 0.18, 0.24), screenUv.y);
      vec3 l = mix(vec3(0.92, 0.91, 0.88), vec3(0.97, 0.96, 0.94), screenUv.y);
      return mix(l, d, u_isDark);
    }
    return textureLod(u_texA, toMediaUv(screenUv, u_texResA), lod).rgb;
  }

  vec3 sampleSlotBLod(vec2 screenUv, float lod) {
    if (u_hasTexB < 0.5) return sampleSlotALod(screenUv, lod);
    return textureLod(u_texB, toMediaUv(screenUv, u_texResB), lod).rgb;
  }

  vec3 applyEditorialGrade(vec3 col) {
    if (u_isDark > 0.5) {
      col = vec3(safePow(col.r, 1.12), safePow(col.g, 1.12), safePow(col.b, 1.12));
      col *= vec3(0.94, 0.96, 0.99);
    }
    return col;
  }

  // Layer 1: 19-Tap 3-Ring Rotated Hexagonal Mipmap Bokeh Pond
  vec3 sampleBlurredBackground(vec2 screenUv, vec2 waterGrad) {
    vec2 baseUv = 0.5 + (screenUv - 0.5) * 0.88 + waterGrad * 0.12;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 aspectScale = vec2(1.0 / aspect, 1.0) * u_bokehStrength;

    vec2 basisU = vec2(0.8746, 0.4848) * aspectScale;
    vec2 basisV = vec2(-0.4848, 0.8746) * aspectScale;
    float lodBoost = clamp((u_bokehStrength - 1.0) * 0.8, -0.5, 0.8);

    vec3 acc = sampleSlotALod(baseUv, 4.0 + lodBoost) * 0.14;
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.04719755;
      vec2 dir = basisU * cos(a) + basisV * sin(a);
      acc += sampleSlotALod(baseUv + dir * 0.011, 4.3 + lodBoost) * 0.075;
    }
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.04719755 + 0.52359878;
      vec2 dir = basisU * cos(a) + basisV * sin(a);
      acc += sampleSlotALod(baseUv + dir * 0.022, 4.7 + lodBoost) * 0.045;
    }
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.04719755;
      vec2 dir = basisU * cos(a) + basisV * sin(a);
      acc += sampleSlotALod(baseUv + dir * 0.035, 5.1 + lodBoost) * 0.0233333;
    }

    acc = applyEditorialGrade(acc);
    vec2 centered = (screenUv - 0.5) * vec2(aspect, 1.0);
    float vigCurve = clamp(dot(centered, centered) * 1.65, 0.0, 1.0);

    if (u_isDark > 0.5) {
      float baseVig = mix(0.54, 0.30, vigCurve);
      float darkScale = mix(0.55, 0.18, clamp((u_vignetteDarkness - 0.2) / 1.4, 0.0, 1.0));
      vec3 obsidian = vec3(0.052, 0.056, 0.070);
      return mix(acc * baseVig * darkScale * 1.85, obsidian, 0.24 + vigCurve * 0.32 * u_vignetteDarkness);
    } else {
      vec3 warmStone = vec3(0.957, 0.953, 0.937);
      return mix(acc, warmStone, mix(0.28, 0.58, vigCurve * clamp(u_vignetteDarkness, 0.4, 1.4)));
    }
  }

  vec2 evalTurbulentCurl(vec2 p, float t) {
    float a = sin(p.x * 1.618 + t * 0.68) * cos(p.y * 2.414 - t * 0.421);
    float b = cos(p.x * 1.414 - t * 0.421 + a * 0.85) * sin(p.y * 1.732 + t * 0.250);
    float c = sin((p.x * 2.236 - p.y * 1.618) + t * 0.55) * 0.38;
    return vec2(a + c, b - c);
  }

  void evalBeveledLiquidWave(vec2 orbP, float waveMix, float t, out vec2 waveDisp, out float waveCaustic, out float waveBlur, out float softBlend) {
    waveDisp = vec2(0.0);
    waveCaustic = 0.0;
    waveBlur = 0.0;
    softBlend = 0.0;

    if (waveMix <= 0.001 || waveMix >= 0.999 || u_reduced > 0.5) return;

    float envFade = u_waveParamsA.y;
    float frontPos = u_waveParamsA.x;
    vec2 orthoVec = vec2(-u_sweepDir.y, u_sweepDir.x);

    vec2 turb = evalTurbulentCurl(orbP * 1.35 + u_waveParamsA.zw, t);
    float proj = dot(orbP, u_sweepDir);
    float ortho = dot(orbP, orthoVec);
    float sCurve = sin(ortho * 2.4 + t * 1.05) * 0.14 + turb.x * 0.11;
    float dReveal = proj + sCurve - frontPos;
    softBlend = 1.0 - smoothstep(-0.14, 0.14, dReveal);

    float mergeMod = sin(ortho * 3.2 - t * 0.9) * 0.06;
    float d1 = dReveal;
    float d2 = d1 + 0.16 + mergeMod;
    float d3 = d1 + 0.31 - mergeMod * 0.7;

    float s1 = exp(-(d1 * d1) * 56.0);
    float s2 = exp(-(d2 * d2) * 72.0) * 0.78;
    float s3 = exp(-(d3 * d3) * 90.0) * 0.58;

    float b1 = -sin(d1 * 18.0) * s1;
    float b2 = -sin(d2 * 20.0) * s2;
    float b3 = -sin(d3 * 22.0) * s3;

    float totalBevel = (b1 + b2 + b3) * envFade;
    float totalCliff = (s1 * 0.8 + s2 * 0.55 + s3 * 0.4) * envFade;
    float coreGuard = mix(1.0, 0.36 + 0.64 * smoothstep(0.18, 0.60, length(orbP)), u_singleMediaWave);

    waveDisp = (u_sweepDir * totalBevel * 0.018 + orthoVec * (turb.y * 0.007 * totalCliff)) * coreGuard;
    waveCaustic = safePow(max(0.0, totalBevel), 1.5) * 0.45 + totalCliff * 0.14;
    waveBlur = totalCliff * 0.36 * coreGuard;
  }

  vec3 sampleBlurredA5Tap(vec2 centerUv, vec2 refractDir, float blurRadius, float chromaAmt) {
    float effLod = clamp(log2(1.0 + max(blurRadius, 0.0) * 65.0), 0.0, 1.5);
    vec2 dir = length(refractDir) > 0.0001 ? normalize(refractDir) : vec2(1.0, 0.0);
    vec2 tanDir = vec2(-dir.y, dir.x);

    vec3 c = sampleSlotALod(centerUv, effLod) * 0.36;
    c += sampleSlotALod(centerUv + dir * (blurRadius * 0.52), effLod) * 0.16;
    c += sampleSlotALod(centerUv - dir * (blurRadius * 0.52), effLod) * 0.16;
    c += sampleSlotALod(centerUv + tanDir * (blurRadius * 0.44), effLod) * 0.16;
    c += sampleSlotALod(centerUv - tanDir * (blurRadius * 0.44), effLod) * 0.16;

    if (chromaAmt > 0.00005) {
      vec2 chromaVec = dir * chromaAmt;
      float rChan = sampleSlotALod(centerUv - chromaVec, effLod).r;
      float bChan = sampleSlotALod(centerUv + chromaVec, effLod).b;
      return vec3(rChan, c.g, bChan);
    }
    return c;
  }

  vec3 sampleBlurredB5Tap(vec2 centerUv, vec2 refractDir, float blurRadius, float chromaAmt) {
    float effLod = clamp(log2(1.0 + max(blurRadius, 0.0) * 65.0), 0.0, 1.5);
    vec2 dir = length(refractDir) > 0.0001 ? normalize(refractDir) : vec2(1.0, 0.0);
    vec2 tanDir = vec2(-dir.y, dir.x);

    vec3 c = sampleSlotBLod(centerUv, effLod) * 0.36;
    c += sampleSlotBLod(centerUv + dir * (blurRadius * 0.52), effLod) * 0.16;
    c += sampleSlotBLod(centerUv - dir * (blurRadius * 0.52), effLod) * 0.16;
    c += sampleSlotBLod(centerUv + tanDir * (blurRadius * 0.44), effLod) * 0.16;
    c += sampleSlotBLod(centerUv - tanDir * (blurRadius * 0.44), effLod) * 0.16;

    if (chromaAmt > 0.00005) {
      vec2 chromaVec = dir * chromaAmt;
      float rChan = sampleSlotBLod(centerUv - chromaVec, effLod).r;
      float bChan = sampleSlotBLod(centerUv + chromaVec, effLod).b;
      return vec3(rChan, c.g, bChan);
    }
    return c;
  }

  void main() {
    float aspect = u_res.x / max(u_res.y, 1.0);
    float motion = 1.0 - u_reduced;
    float t = u_time * motion;

    // 1. Real-Time 2D Shallow-Water Simulation Field
    vec3 waterField = sampleWaterField(v_uv) * motion;
    vec2 waterGrad = waterField.xy;
    float waterHeight = waterField.z;
    float waterSlopeMag = length(waterGrad);

    vec3 waterNormal = normalize(vec3(-waterGrad.x * 6.0, -waterGrad.y * 6.0, 1.0));
    vec3 halfKey = normalize(normalize(vec3(-0.48, 0.65, 0.58)) + vec3(0.0, 0.0, 1.0));
    vec3 halfFill = normalize(normalize(vec3(0.55, -0.52, 0.65)) + vec3(0.0, 0.0, 1.0));

    float wetSpecKey = safePow(max(dot(waterNormal, halfKey), 0.0), 40.0) * smoothstep(0.006, 0.075, waterSlopeMag);
    float wetSpecFill = safePow(max(dot(waterNormal, halfFill), 0.0), 26.0) * smoothstep(0.008, 0.085, waterSlopeMag);
    float waterCaustic = clamp(waterHeight * 1.6, -0.22, 0.36);

    // 2. Virtual 1920x1080 Stage & Living Meniscus Orb Geometry
    vec2 stageSize = aspect >= (16.0 / 9.0)
      ? vec2(1080.0 * aspect, 1080.0)
      : vec2(1920.0, 1920.0 / max(aspect, 0.01));
    float pxSize = stageSize.y / max(u_res.y, 1.0);
    vec2 stagePos = (v_uv - 0.5) * stageSize;

    // Physical water waves gently flex the liquid droplet silhouette without denting it out of round
    vec2 displacedStagePos = stagePos - waterGrad * 78.0;

    vec2 orbCenterStage = vec2(0.0, mix(stageSize.y * 0.065, 0.0, u_zoom));
    float restRadius = min(stageSize.x, stageSize.y) * 0.285 * u_radiusScale;
    float fullRadius = length(stageSize) * 0.56;
    float radius = mix(restRadius, fullRadius, safePow(u_zoom, 0.85));

    vec2 localPos = displacedStagePos - orbCenterStage;
    float ang = atan(localPos.y, localPos.x);

    float idleWobble =
      sin(ang * 2.0 + t * 0.95) * 2.8 +
      cos(ang * 3.0 - t * 0.72) * 2.0 +
      sin(ang * 5.0 + t * 0.58) * 1.0;
    float expandWobble =
      (sin(ang * 3.0 + t * 1.25) * 0.5 + cos(ang * 5.0 - t * 0.9) * 0.35 + sin(ang * 2.0 - t * 0.65) * 0.15) *
      44.0 * sin(u_zoom * PI);
    float organicEdge = (idleWobble * (1.0 - u_zoom * 0.7) + expandWobble) * motion;

    float distPx = length(localPos);
    float dCircle = distPx - (radius + organicEdge);
    float aaSpan = pxSize * (0.95 + waterSlopeMag * 3.5);
    float orbMask = 1.0 - smoothstep(-aaSpan, aaSpan, dCircle);

    // 3. Living 19-Tap Bokeh Pond (with water refraction + wet specular glints)
    vec3 outsideBg = sampleBlurredBackground(v_uv, waterGrad);
    vec3 waterTint = mix(vec3(0.70, 0.84, 1.0), vec3(0.86, 0.94, 1.0), u_isDark);
    outsideBg *= 1.0 + waterCaustic * mix(0.10, 0.22, u_isDark);
    outsideBg += waterTint * (wetSpecKey * 0.65 + wetSpecFill * 0.30) * mix(0.35, 0.65, u_isDark);

    if (orbMask <= 0.001) {
      fragColor = vec4(clamp(outsideBg, 0.0, 1.0), 1.0);
      return;
    }

    // 4. Genie 4 Dual-Zone Ocular Glass Lens + Viewport Edge Refraction
    vec2 orbP = localPos / max(radius, 1.0);
    float rCircle = clamp(length(orbP), 0.0, 1.0);
    vec2 radialDir = rCircle > 0.0001 ? orbP / rCircle : vec2(0.0, 1.0);
    vec2 radialTangent = vec2(-radialDir.y, radialDir.x);

    float dLeft = v_uv.x * stageSize.x;
    float dRight = (1.0 - v_uv.x) * stageSize.x;
    float dBottom = v_uv.y * stageSize.y;
    float dTop = (1.0 - v_uv.y) * stageSize.y;
    float dVpPx = min(min(dLeft, dRight), min(dBottom, dTop));
    float circleInward = clamp((radius - distPx) / max(radius, 1.0), 0.0, 1.0);
    float vpInward = clamp(dVpPx / max(restRadius, 1.0), 0.0, 1.0);

    float hBlend = smoothstep(0.58, 0.92, u_zoom);
    float distort = 1.0 - smoothstep(0.0, 0.96, u_zoom);
    float rimDistort = distort * (1.0 - hBlend);

    float rimT = 1.0 - smoothstep(0.0, max(u_bevelWidth, 0.05), circleInward);
    float domePower = rimT * mix(sqrt(max(rimT, 0.0)), rimT, 0.30);
    float sphereArc = 1.0 - sqrt(max(0.0001, 1.0 - rimT * rimT));
    float dome = mix(domePower, sphereArc, 0.62) * rimDistort;

    float lipT = 1.0 - smoothstep(0.0, max(u_rimFoldWidth, 0.03), circleInward);
    float lipCurve = lipT * lipT;
    float lipArc = 1.0 - sqrt(max(0.0001, 1.0 - lipT * lipT));
    float lip = mix(lipCurve, lipArc, 0.68) * rimDistort;

    float bodySphere = (1.0 - sqrt(max(0.001, 1.0 - rCircle * rCircle * 0.78))) * distort;
    float baseScale = mix(1.0, 1.0 + (0.18 + bodySphere * 0.30) * u_ocularBulge, distort);

    float radialRefractPull = (dome * 0.18 + lip * 0.14) * u_refraction;
    float tangentSwirl = (2.0 * radialDir.x * radialDir.y) * (dome * 0.045 + lip * 0.065) * u_refraction;
    vec2 ocularShift = vec2(0.0, 0.04 * u_ocularBulge * distort);

    float vpBand = (1.0 - smoothstep(0.0, 0.36, vpInward)) * sin(u_zoom * PI) * hBlend;
    float edgeFlutes = (
      sin(v_uv.x * 24.0 + u_time * 1.4) * 0.5 +
      cos(v_uv.y * 18.0 - u_time * 1.1) * 0.5
    ) * vpBand * u_edgeRefraction * 0.032;

    // Strictly monotonic lens curve (never folds or smears eyes/hair)
    float mappedR = rCircle * max(0.72, baseScale - radialRefractPull);
    vec2 mappedP = radialDir * mappedR + radialTangent * tangentSwirl + ocularShift;
    vec2 orbCenterScreen = 0.5 + orbCenterStage / stageSize;
    vec2 orbScreenUv = orbCenterScreen + mappedP * (radius / stageSize);

    // 5. Real Shallow-Water Refraction + 3-Tier Beveled Liquid-Glass Wave
    vec2 waveDisp;
    float waveCaustic;
    float waveBlur;
    float softBlend;
    evalBeveledLiquidWave(orbP, u_waveMix, t, waveDisp, waveCaustic, waveBlur, softBlend);

    float faceDamp = 0.24 + 0.76 * smoothstep(0.22, 0.64, rCircle);
    vec2 liveWaterRefract = waterGrad * 0.125 * faceDamp;
    vec2 ambientCurl = evalTurbulentCurl(orbP * 1.7, t * 0.6) * 0.0028 * faceDamp * motion * (1.0 - u_zoom * 0.7);

    vec2 refractedScreenUv = mix(orbScreenUv, v_uv, smoothstep(0.76, 1.0, u_zoom));
    refractedScreenUv += liveWaterRefract + waveDisp + ambientCurl + vec2(edgeFlutes);

    float totalDome = dome + vpBand * u_edgeRefraction * 0.4;
    float outerRimMask = smoothstep(0.72, 0.94, rCircle) * rimDistort;
    float blurRadius = ((totalDome * 0.65 + lip * 1.15) * u_refraction * 0.0075) * outerRimMask + (vpBand * u_edgeRefraction * 0.003);
    float chromaAmt = ((totalDome * 0.42 + lip * 0.70) * 0.18 * u_refraction * 0.007) * outerRimMask + (length(liveWaterRefract) + length(waveDisp)) * 0.06 * outerRimMask;
    vec2 totalRefractDir = radialDir * (totalDome + lip) + liveWaterRefract * 24.0 + waveDisp * 14.0;

    vec3 orbCol = sampleBlurredA5Tap(refractedScreenUv, totalRefractDir, blurRadius, chromaAmt);
    if (u_singleMediaWave < 0.5 && u_hasTexB > 0.5 && u_waveMix > 0.001 && u_waveMix < 0.999) {
      vec3 colB = sampleBlurredB5Tap(refractedScreenUv - waveDisp * 1.8, totalRefractDir, blurRadius, chromaAmt);
      orbCol = mix(orbCol, colB, softBlend);
    }
    orbCol = applyEditorialGrade(orbCol);
    orbCol *= 1.0 + waterCaustic * 0.11 * faceDamp - waveBlur * 0.05;

    // 6. Dual-Light Fresnel Glass Rim + Living Wet Specular Highlights
    float dA = max(0.0, dot(radialDir, LIGHT_DIR_A));
    float dB = max(0.0, dot(radialDir, LIGHT_DIR_B));
    float lightDirectional = 0.55 + 0.45 * (dA * mix(sqrt(dA), dA, 0.20)) + 0.25 * (dB * dB);
    float sphereFresnel = (sphereArc * sphereArc * 0.085 + lipArc * lipArc * lipArc * 0.14) * lightDirectional * rimDistort;

    orbCol += vec3(0.94, 0.97, 1.0) * sphereFresnel * mix(0.85, 1.28, u_isDark);
    float rimDepth = smoothstep(0.85, 0.985, rCircle) * (1.0 - smoothstep(0.985, 1.0, rCircle)) * rimDistort;
    orbCol *= 1.0 - rimDepth * mix(0.08, 0.22, u_isDark);

    orbCol += vec3(0.93, 0.97, 1.0) * (wetSpecKey * 0.65 + wetSpecFill * 0.30) * (0.45 + 0.55 * faceDamp);
    orbCol += vec3(0.93, 0.97, 1.0) * waveCaustic * mix(0.18, 0.30, u_isDark);
    orbCol += vec3(0.92, 0.96, 1.0) * vpBand * u_edgeRefraction * 0.28;

    vec3 finalCol = mix(outsideBg, orbCol, orbMask);
    fragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
  }
`;

const DEFAULT_CONFIG = {
  ORB_OCULAR_BULGE: 0.38,
  ORB_REFRACTION: 0.48,
  ORB_BEVEL_WIDTH: 0.54,
  ORB_RIM_FOLD_WIDTH: 0.24,
  ORB_EDGE_REFRACTION: 0.30,
  ORB_CURSOR_EFFECT: 0.55,
  vignetteDarkness: 1.0,
  bokehStrength: 1.0,
};

function normalizeMediaList(mediaSources, imageSrc) {
  const raw = Array.isArray(mediaSources) && mediaSources.length > 0
    ? mediaSources
    : imageSrc
      ? [imageSrc]
      : [];

  return raw.map((item) => {
    if (typeof item === 'string') {
      const isVideo = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(item);
      return { type: isVideo ? 'video' : 'image', src: item, poster: null };
    }
    const src = item.src;
    const isVideo = item.type ? item.type === 'video' : /\.(mp4|webm|mov|m4v)(\?|$)/i.test(src);
    return { type: isVideo ? 'video' : 'image', src, poster: item.poster || null };
  });
}

function createGazeGridController(gazeGrid) {
  if (!gazeGrid || !Array.isArray(gazeGrid.frames) || gazeGrid.frames.length === 0) return null;
  const rows = Math.max(1, gazeGrid.rows || 1);
  const cols = Math.max(1, gazeGrid.cols || gazeGrid.frames.length);
  const centerX = typeof gazeGrid.centerX === 'number' ? gazeGrid.centerX : 0.5;
  const shared = gazeGrid.sharedFrames;
  const images = shared ? shared.images : new Array(rows * cols).fill(null);
  const ready = shared ? shared.ready : new Array(rows * cols).fill(false);
  let ownLoadedCount = 0;

  if (!shared) {
    gazeGrid.frames.forEach((src, i) => {
      if (i >= images.length) return;
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        const mark = () => {
          ready[i] = true;
          ownLoadedCount += 1;
        };
        if (typeof im.decode === 'function') im.decode().catch(() => {}).finally(mark);
        else mark();
      };
      im.src = src;
      images[i] = im;
    });
  }

  let targetX = centerX;
  let targetY = 0.5;
  let curX = centerX;
  let curY = 0.5;
  let lastRenderX = -1;
  let lastRenderY = -1;
  let lastFrameSig = '';
  let lastPointerMs = 0;
  let hasPointerEver = false;

  return {
    rows,
    cols,
    setPointer(nx, ny, nowMs) {
      // Smoothly map cursor X across full turntable range (center cursor = centerX front-facing)
      const normX = Math.max(0, Math.min(1, 0.5 + (nx - 0.5) * 1.18));
      targetX = normX <= 0.5
        ? (normX / 0.5) * centerX
        : centerX + ((normX - 0.5) / 0.5) * (1 - centerX);
      targetY = Math.max(0, Math.min(1, 0.5 + (ny - 0.5) * 1.45));
      lastPointerMs = nowMs;
      hasPointerEver = true;
    },
    resetDirty() {
      lastRenderX = -1;
      lastRenderY = -1;
      lastFrameSig = '';
    },
    step(dt, nowMs, elapsedSec, zoomCurrent, isReducedMotion) {
      const loadedCount = shared ? shared.getLoadedCount() : ownLoadedCount;
      if (loadedCount === 0) return null;
      let goalX = centerX;
      let goalY = 0.5;

      if (!isReducedMotion) {
        const idleSec = hasPointerEver ? (nowMs - lastPointerMs) * 0.001 : 99;
        const idleBlend = idleSec < 2.2 ? 0 : Math.min(1, (idleSec - 2.2) / 1.4);
        const autoX = Math.max(0, Math.min(1, centerX + Math.sin(elapsedSec * 0.68) * 0.30));
        const autoY = 0.48 + Math.sin(elapsedSec * 0.55 + 0.6) * 0.32;

        goalX = targetX * (1 - idleBlend) + autoX * idleBlend;
        goalY = targetY * (1 - idleBlend) + autoY * idleBlend;

        const scrollCenterPull = Math.min(0.85, zoomCurrent * 0.95);
        goalX = goalX * (1 - scrollCenterPull) + centerX * scrollCenterPull;
        goalY = goalY * (1 - scrollCenterPull) + 0.46 * scrollCenterPull;
      }

      const ease = Math.min(1, dt * 8.5);
      curX += (goalX - curX) * ease;
      curY += (goalY - curY) * ease;

      const fx = curX * (cols - 1);
      const fy = curY * (rows - 1);
      const c0 = Math.max(0, Math.min(cols - 1, Math.floor(fx)));
      const c1 = Math.max(0, Math.min(cols - 1, Math.ceil(fx)));
      const r0 = Math.max(0, Math.min(rows - 1, Math.floor(fy)));
      const r1 = Math.max(0, Math.min(rows - 1, Math.ceil(fy)));

      const txRaw = fx - c0;
      const tyRaw = fy - r0;
      const tx = txRaw * txRaw * (3 - 2 * txRaw);
      const ty = tyRaw * tyRaw * (3 - 2 * tyRaw);

      const candidates = [
        { idx: r0 * cols + c0, w: (1 - tx) * (1 - ty) },
        { idx: r0 * cols + c1, w: tx * (1 - ty) },
        { idx: r1 * cols + c0, w: (1 - tx) * ty },
        { idx: r1 * cols + c1, w: tx * ty },
      ];

      const merged = new Map();
      let totalW = 0;
      for (const item of candidates) {
        if (item.w <= 0.004 || !ready[item.idx] || !images[item.idx]) continue;
        merged.set(item.idx, (merged.get(item.idx) || 0) + item.w);
        totalW += item.w;
      }
      if (totalW <= 0) return null;

      const layers = [];
      for (const [idx, w] of merged.entries()) {
        layers.push({ idx, img: images[idx], w: w / totalW });
      }
      layers.sort((a, b) => b.w - a.w);

      const sig = layers.map((l) => `${l.idx}:${l.w.toFixed(3)}`).join('|');
      if (sig === lastFrameSig && Math.hypot(curX - lastRenderX, curY - lastRenderY) < 0.003) {
        return null;
      }
      lastRenderX = curX;
      lastRenderY = curY;
      lastFrameSig = sig;
      return layers;
    },
  };
}

export function createDropletHero({ canvas, imageSrc, mediaSources, gazeGrid, startPaused = false, getIsDark }) {
  const noopApi = { setScrollProgress: () => {}, setIsDark: () => {}, setPaused: () => {}, triggerRipple: () => {}, dispose: () => {} };
  if (!canvas) return noopApi;

  let isPaused = Boolean(startPaused);

  const mediaList = normalizeMediaList(mediaSources, imageSrc);
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointerQuery = window.matchMedia('(pointer: coarse)');

  let isReducedMotion = reducedMotionQuery.matches;
  let isCoarsePointer = coarsePointerQuery.matches;
  let isDarkTarget = getIsDark() ? 1.0 : 0.0;
  let isDarkCurrent = isDarkTarget;
  const config = { ...DEFAULT_CONFIG };

  let zoomTarget = isReducedMotion ? 1.0 : 0.0;
  let zoomCurrent = zoomTarget;
  let zoomVel = 0.0;
  let prevZoomForSurge = zoomCurrent;

  let radiusPulse = 0.0;
  let radiusPulseVel = 0.0;

  const AUTO_CYCLE_INTERVAL = 4.5;
  const WAVE_DURATION = 2.5;
  let waveActive = false;
  let waveStart = 0;
  let singleMediaWave = mediaList.length > 1 ? 0.0 : 1.0;
  let lastAutoCycle = performance.now() * 0.001 - (AUTO_CYCLE_INTERVAL - 1.0);
  let waveOriginX = -0.78;
  let waveOriginY = 0.62;
  let waveSeedA = 1.3;
  let waveSeedB = 2.7;

  let gl = null;
  let simProgram = null;
  let renderProgram = null;
  let vao = null;
  let texA = null;
  let texB = null;
  let simRead = null;
  let simWrite = null;
  let usePacked = 0.0;
  let simU = {};
  let renU = {};
  let disposed = false;
  let rafId = 0;

  const SIM_SIZE = 192;
  const slotState = [
    { hasTex: 0.0, w: 1536, h: 1024, kind: 'image', el: null, lastTime: -1, mediaIdx: 0 },
    { hasTex: 0.0, w: 1536, h: 1024, kind: 'image', el: null, lastTime: -1, mediaIdx: 1 % Math.max(mediaList.length, 1) },
  ];
  let activeMediaIdx = 0;

  function initWebGL2() {
    gl =
      canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: 'high-performance',
      }) || canvas.getContext('webgl2');
    if (!gl) return false;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Water WebGL2 compile error: ' + gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const buildProg = (vsSrc, fsSrc) => {
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error('Water WebGL2 link error: ' + gl.getProgramInfoLog(p));
        return null;
      }
      return p;
    };

    simProgram = buildProg(VERTEX_SHADER, SIM_FRAGMENT_SHADER);
    renderProgram = buildProg(VERTEX_SHADER, RENDER_FRAGMENT_SHADER);
    if (!simProgram || !renderProgram) return false;

    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    let canFloat = Boolean(gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear'));
    const createSimBuf = (useFloat) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = useFloat ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);

      if (useFloat) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SIM_SIZE, SIM_SIZE, 0, gl.RGBA, gl.HALF_FLOAT, null);
      } else {
        const init = new Uint8Array(SIM_SIZE * SIM_SIZE * 4);
        for (let i = 0; i < init.length; i += 4) {
          init[i] = 127;
          init[i + 1] = 128;
          init[i + 2] = 127;
          init[i + 3] = 128;
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SIM_SIZE, SIM_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, init);
      }

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      if (useFloat && ok) {
        gl.viewport(0, 0, SIM_SIZE, SIM_SIZE);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, fbo, ok };
    };

    simRead = createSimBuf(canFloat);
    simWrite = createSimBuf(canFloat);
    if (canFloat && (!simRead.ok || !simWrite.ok)) {
      gl.deleteFramebuffer(simRead.fbo);
      gl.deleteTexture(simRead.tex);
      gl.deleteFramebuffer(simWrite.fbo);
      gl.deleteTexture(simWrite.tex);
      canFloat = false;
      simRead = createSimBuf(false);
      simWrite = createSimBuf(false);
    }
    usePacked = canFloat ? 0.0 : 1.0;

    simU = {
      prevSim: gl.getUniformLocation(simProgram, 'u_prevSim'),
      simTexel: gl.getUniformLocation(simProgram, 'u_simTexel'),
      aspectFix: gl.getUniformLocation(simProgram, 'u_aspectFix'),
      damping: gl.getUniformLocation(simProgram, 'u_damping'),
      drop: gl.getUniformLocation(simProgram, 'u_drop'),
      ambientDrop: gl.getUniformLocation(simProgram, 'u_ambientDrop'),
      scrollSurge: gl.getUniformLocation(simProgram, 'u_scrollSurge'),
      usePacked: gl.getUniformLocation(simProgram, 'u_usePacked'),
    };

    renU = {
      texA: gl.getUniformLocation(renderProgram, 'u_texA'),
      texB: gl.getUniformLocation(renderProgram, 'u_texB'),
      waterSim: gl.getUniformLocation(renderProgram, 'u_waterSim'),
      simTexel: gl.getUniformLocation(renderProgram, 'u_simTexel'),
      usePacked: gl.getUniformLocation(renderProgram, 'u_usePacked'),
      hasTexA: gl.getUniformLocation(renderProgram, 'u_hasTexA'),
      hasTexB: gl.getUniformLocation(renderProgram, 'u_hasTexB'),
      texResA: gl.getUniformLocation(renderProgram, 'u_texResA'),
      texResB: gl.getUniformLocation(renderProgram, 'u_texResB'),
      res: gl.getUniformLocation(renderProgram, 'u_res'),
      time: gl.getUniformLocation(renderProgram, 'u_time'),
      zoom: gl.getUniformLocation(renderProgram, 'u_zoom'),
      radiusScale: gl.getUniformLocation(renderProgram, 'u_radiusScale'),
      isDark: gl.getUniformLocation(renderProgram, 'u_isDark'),
      reduced: gl.getUniformLocation(renderProgram, 'u_reduced'),
      ocularBulge: gl.getUniformLocation(renderProgram, 'u_ocularBulge'),
      refraction: gl.getUniformLocation(renderProgram, 'u_refraction'),
      bevelWidth: gl.getUniformLocation(renderProgram, 'u_bevelWidth'),
      rimFoldWidth: gl.getUniformLocation(renderProgram, 'u_rimFoldWidth'),
      edgeRefraction: gl.getUniformLocation(renderProgram, 'u_edgeRefraction'),
      cursorEffect: gl.getUniformLocation(renderProgram, 'u_cursorEffect'),
      vignetteDarkness: gl.getUniformLocation(renderProgram, 'u_vignetteDarkness'),
      bokehStrength: gl.getUniformLocation(renderProgram, 'u_bokehStrength'),
      waveMix: gl.getUniformLocation(renderProgram, 'u_waveMix'),
      singleMediaWave: gl.getUniformLocation(renderProgram, 'u_singleMediaWave'),
      waveParamsA: gl.getUniformLocation(renderProgram, 'u_waveParamsA'),
      sweepDir: gl.getUniformLocation(renderProgram, 'u_sweepDir'),
    };

    const makeMediaTex = (unit) => {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 6);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([17, 18, 22, 255]));
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    };

    texA = makeMediaTex(0);
    texB = makeMediaTex(1);
    return true;
  }

  let pendingDrop = { x: 0.5, y: 0.5, r: 0.048, s: 0.0 };
  let lastPtr = { x: 0.5, y: 0.5, init: false, time: 0 };

  function queueDrop(nx, ny, radius, strength) {
    if (isReducedMotion) return;
    if (Math.abs(strength) >= Math.abs(pendingDrop.s)) {
      pendingDrop = { x: nx, y: ny, r: radius, s: strength };
    }
  }

  function triggerWave(dirX = -0.78, dirY = 0.62, pulseImpulse = 0.45, isSameMedia = mediaList.length <= 1) {
    if (isReducedMotion) return;
    waveActive = true;
    waveStart = performance.now() * 0.001;
    singleMediaWave = isSameMedia ? 1.0 : 0.0;
    const len = Math.hypot(dirX, dirY) || 1;
    waveOriginX = dirX / len;
    waveOriginY = dirY / len;
    waveSeedA = (waveStart * 0.71) % 10.0;
    waveSeedB = (waveStart * 1.13) % 10.0;
    radiusPulseVel += pulseImpulse;
  }

  function uploadSourceToSlot(slotIdx, sourceEl, w, h, isSub = false) {
    if (!gl || disposed) return;
    const tex = slotIdx === 0 ? texA : texB;
    const st = slotState[slotIdx];
    gl.activeTexture(gl.TEXTURE0 + slotIdx);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (!isSub || st.w !== w || st.h !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceEl);
      st.w = w;
      st.h = h;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sourceEl);
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    st.hasTex = 1.0;
    canvas.classList.add('is-ready');
    if (isPaused && slotIdx === 0 && typeof renderFrame === 'function') {
      renderFrame(performance.now());
    }
  }

  function loadMediaIntoSlot(slotIdx, mediaIdx) {
    if (mediaList.length === 0) {
      canvas.classList.add('is-ready');
      return;
    }
    const item = mediaList[mediaIdx % mediaList.length];
    const st = slotState[slotIdx];
    st.mediaIdx = mediaIdx % mediaList.length;
    st.kind = item.type;
    st.lastTime = -1;

    if (st.el && st.el.tagName === 'VIDEO') {
      st.el.pause();
      st.el.removeAttribute('src');
      st.el.load();
    }

    if (item.type === 'video') {
      if (item.poster) {
        const poster = new Image();
        poster.decoding = 'async';
        poster.onload = () => {
          if (st.lastTime < 0) uploadSourceToSlot(slotIdx, poster, poster.naturalWidth, poster.naturalHeight, false);
        };
        poster.src = item.poster;
      }
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = item.src;
      st.el = video;

      const onReady = () => {
        if (disposed || st.el !== video) return;
        uploadSourceToSlot(slotIdx, video, video.videoWidth || 1920, video.videoHeight || 1080, false);
        st.lastTime = video.currentTime;
        if (isHeroVisible) video.play().catch(() => {});
      };
      if (typeof video.requestVideoFrameCallback === 'function') {
        const onFrame = () => {
          if (disposed || st.el !== video) return;
          if (video.readyState >= 2) {
            const vw = video.videoWidth || 1920;
            const vh = video.videoHeight || 1080;
            uploadSourceToSlot(slotIdx, video, vw, vh, st.hasTex > 0.5 && st.w === vw && st.h === vh);
            st.lastTime = video.currentTime;
          }
          video.requestVideoFrameCallback(onFrame);
        };
        video.requestVideoFrameCallback(onFrame);
      }
      video.addEventListener('loadeddata', onReady, { once: true });
      video.load();
    } else {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (disposed) return;
        st.el = img;
        uploadSourceToSlot(slotIdx, img, img.naturalWidth || 1536, img.naturalHeight || 1024, false);
        if (slotIdx === 0) queueDrop(0.36, 0.66, 0.058, 0.28);
      };
      img.onerror = () => canvas.classList.add('is-ready');
      img.src = item.src;
    }
  }

  function swapSlotsAfterTransition() {
    if (mediaList.length <= 1) return;
    const prevA = slotState[0];
    slotState[0] = slotState[1];
    slotState[1] = prevA;
    const tmpTex = texA;
    texA = texB;
    texB = tmpTex;
    activeMediaIdx = slotState[0].mediaIdx;
    loadMediaIntoSlot(1, (activeMediaIdx + 1) % mediaList.length);
  }

  // Fallback gracefully to the REAL-TIME PIXEL-REFRACTION Optical CPU Engine if WebGL2 is unavailable
  if (!initWebGL2()) {
    let fallbackCanvas = canvas;
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      gl = null;
      // A canvas already bound to 'webgl2' cannot return a '2d' context; swap in a clean clone
      const freshCanvas = canvas.cloneNode(false);
      if (canvas.parentNode) {
        canvas.parentNode.replaceChild(freshCanvas, canvas);
        fallbackCanvas = freshCanvas;
      }
    }
    return createOpticalCanvas2DFallback({
      canvas: fallbackCanvas,
      imageSrc: mediaList[0]?.src || imageSrc,
      gazeGrid,
      config,
      startPaused,
      getIsDark,
    });
  }

  const gaze = createGazeGridController(gazeGrid);
  const gazeCanvas = gaze ? document.createElement('canvas') : null;
  const gazeCtx = gazeCanvas ? gazeCanvas.getContext('2d') : null;
  if (gazeCanvas) {
    gazeCanvas.width = 1248;
    gazeCanvas.height = 832;
  }
  let lastGazeUploadMs = 0;

  loadMediaIntoSlot(0, 0);
  if (mediaList.length > 1) loadMediaIntoSlot(1, 1);
  setTimeout(() => canvas.classList.add('is-ready'), 240);

  let isHeroVisible = true;
  const visObs = new IntersectionObserver(
    (entries) => {
      isHeroVisible = entries[0]?.isIntersecting ?? true;
      slotState.forEach((st) => {
        if (st.el && st.el.tagName === 'VIDEO') {
          if (isHeroVisible) st.el.play().catch(() => {});
          else st.el.pause();
        }
      });
    },
    { rootMargin: '150px' }
  );
  visObs.observe(canvas);

  function clientToUv(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (
      rect.width <= 0 ||
      rect.height <= 0 ||
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    return {
      nx: Math.min(Math.max((clientX - rect.left) / rect.width, 0.02), 0.98),
      ny: Math.min(Math.max(1.0 - (clientY - rect.top) / rect.height, 0.02), 0.98),
    };
  }

  const onPointerMove = (e) => {
    if (isReducedMotion || isCoarsePointer || !isHeroVisible) return;
    const uv = clientToUv(e.clientX, e.clientY);
    if (!uv) {
      lastPtr.init = false;
      return;
    }
    const now = performance.now();
    gaze?.setPointer(uv.nx, 1.0 - uv.ny, now);
    if (!lastPtr.init) {
      lastPtr = { x: uv.nx, y: uv.ny, init: true, time: now };
      return;
    }
    const dist = Math.hypot(uv.nx - lastPtr.x, uv.ny - lastPtr.y);
    if (dist > 0.018 && now - lastPtr.time > 24) {
      const imp = Math.min(0.18, dist * 1.65) * config.ORB_CURSOR_EFFECT;
      queueDrop(uv.nx, uv.ny, 0.048, imp);
      lastPtr = { x: uv.nx, y: uv.ny, init: true, time: now };
    }
  };

  const onPointerDown = (e) => {
    if (isReducedMotion) return;
    const uv = clientToUv(e.clientX, e.clientY);
    if (!uv) return;
    queueDrop(uv.nx, uv.ny, 0.072, 0.52);
    const dx = uv.nx - 0.5;
    const dy = uv.ny - 0.56;
    triggerWave(-dx || -0.78, -dy || 0.62, 0.52, true);
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerdown', onPointerDown);

  function resize() {
    if (!gl || disposed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    let h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    const maxPixels = isCoarsePointer ? 1200000 : 2600000;
    if (w * h > maxPixels) {
      const s = Math.sqrt(maxPixels / (w * h));
      w = Math.floor(w * s);
      h = Math.floor(h * s);
    }
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  const resizeObs = new ResizeObserver(resize);
  resizeObs.observe(canvas);
  resize();

  const onContextLost = (e) => {
    e.preventDefault();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
  const onContextRestored = () => {
    if (disposed) return;
    if (initWebGL2()) {
      resize();
      loadMediaIntoSlot(0, activeMediaIdx);
      if (mediaList.length > 1) loadMediaIntoSlot(1, (activeMediaIdx + 1) % mediaList.length);
      rafId = requestAnimationFrame(frame);
    }
  };
  const onPageHide = () => gl?.getExtension('WEBGL_lose_context')?.loseContext();
  window.addEventListener('pagehide', onPageHide);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  const onReducedMotion = (e) => {
    isReducedMotion = e.matches;
    if (isReducedMotion) {
      zoomTarget = 1.0;
      zoomCurrent = 1.0;
      zoomVel = 0.0;
      waveActive = false;
    }
  };
  const onCoarseChange = (e) => {
    isCoarsePointer = e.matches;
    resize();
  };
  reducedMotionQuery.addEventListener('change', onReducedMotion);
  coarsePointerQuery.addEventListener('change', onCoarseChange);

  let debugPanelEl = null;
  if (new URLSearchParams(window.location.search).get('debug') === '1') {
    debugPanelEl = mountDebugTuner({
      engineLabel: 'WEBGL2',
      config,
      onChange: () => {},
      onWave: () => {
        queueDrop(0.38, 0.60, 0.072, 0.52);
        triggerWave(-0.78, 0.62, 0.52, true);
      },
      onReset: () => Object.assign(config, DEFAULT_CONFIG),
    });
  }

  let prevSec = performance.now() * 0.001;
  const startSec = prevSec;
  let lastAmbientDrop = prevSec - 1.0;
  let ambientIdx = 0;
  const SIM_DT = 1 / 60;
  let simAccum = 0;

  function stepSim(ax, ay, ambX, ambY, ambR, ambS, surge) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, simWrite.fbo);
    gl.viewport(0, 0, SIM_SIZE, SIM_SIZE);
    gl.useProgram(simProgram);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, simRead.tex);
    gl.uniform1i(simU.prevSim, 2);
    gl.uniform2f(simU.simTexel, 1.0 / SIM_SIZE, 1.0 / SIM_SIZE);
    gl.uniform2f(simU.aspectFix, ax, ay);
    gl.uniform1f(simU.damping, isReducedMotion ? 0.8 : 0.986);
    gl.uniform4f(simU.drop, pendingDrop.x, pendingDrop.y, pendingDrop.r, pendingDrop.s);
    gl.uniform4f(simU.ambientDrop, ambX, ambY, ambR, ambS);
    gl.uniform2f(simU.scrollSurge, 0.28 + zoomCurrent * 0.48, surge);
    gl.uniform1f(simU.usePacked, usePacked);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    pendingDrop.s = 0.0;
    const tmp = simRead;
    simRead = simWrite;
    simWrite = tmp;
  }

  function renderFrame(nowMs) {
    if (!isHeroVisible || !gl || gl.isContextLost()) return;

    slotState.forEach((st, idx) => {
      if (st.el && st.el.tagName === 'VIDEO' && !st.el.paused && st.el.readyState >= 2) {
        if (typeof st.el.requestVideoFrameCallback !== 'function' && st.el.currentTime !== st.lastTime) {
          st.lastTime = st.el.currentTime;
          uploadSourceToSlot(idx, st.el, st.el.videoWidth || 1920, st.el.videoHeight || 1080, true);
        }
      }
    });

    const nowSec = nowMs * 0.001;
    const dt = Math.min(nowSec - prevSec, 0.05);
    prevSec = nowSec;
    const elapsed = nowSec - startSec;

    if (gaze && gazeCtx && mediaList.length <= 1 && nowMs - lastGazeUploadMs >= 30) {
      const layers = gaze.step(dt, nowMs, elapsed, zoomCurrent, isReducedMotion);
      if (layers) {
        lastGazeUploadMs = nowMs;
        gazeCtx.save();
        gazeCtx.globalCompositeOperation = 'source-over';
        let accW = 0;
        for (let i = 0; i < layers.length; i++) {
          const l = layers[i];
          const alpha = i === 0 ? 1.0 : l.w / (accW + l.w);
          accW += l.w;
          gazeCtx.globalAlpha = alpha;
          gazeCtx.drawImage(l.img, 0, 0, gazeCanvas.width, gazeCanvas.height);
        }
        gazeCtx.restore();
        uploadSourceToSlot(
          0,
          gazeCanvas,
          gazeCanvas.width,
          gazeCanvas.height,
          slotState[0].hasTex > 0.5 && slotState[0].w === gazeCanvas.width && slotState[0].h === gazeCanvas.height
        );
      }
    }

    if (isReducedMotion) {
      zoomCurrent = 1.0;
      zoomVel = 0.0;
    } else {
      const k = zoomTarget > zoomCurrent ? 72.0 : 52.0;
      const c = 2.0 * Math.sqrt(k);
      zoomVel += ((zoomTarget - zoomCurrent) * k - zoomVel * c) * dt;
      zoomCurrent = Math.max(0.0, Math.min(1.0, zoomCurrent + zoomVel * dt));
    }

    const zoomDelta = zoomCurrent - prevZoomForSurge;
    prevZoomForSurge = zoomCurrent;
    const surgeImpulse =
      !isReducedMotion && Math.abs(zoomDelta) > 0.002 ? Math.max(-0.18, Math.min(0.18, zoomDelta * 4.5)) : 0.0;

    let ambX = 0.5;
    let ambY = 0.56;
    const ambR = 0.048;
    let ambS = 0.0;
    if (!isReducedMotion && nowSec - lastAmbientDrop > 1.65) {
      lastAmbientDrop = nowSec;
      ambientIdx += 1;
      const angle = ambientIdx * 2.39996 + elapsed * 0.15;
      const ringDist = 0.21 + (ambientIdx % 3) * 0.095;
      const aspect = canvas.width / Math.max(canvas.height, 1);
      ambX = 0.5 + (Math.cos(angle) * ringDist) / Math.max(aspect, 0.6);
      ambY = 0.56 + Math.sin(angle) * ringDist;
      ambS = 0.21;
    }

    if (mediaList.length > 1 && !isReducedMotion && !waveActive && nowSec - lastAutoCycle >= AUTO_CYCLE_INTERVAL) {
      lastAutoCycle = nowSec;
      const a = elapsed * 0.45;
      triggerWave(Math.cos(a), Math.sin(a), 0.38, false);
    }

    let waveMix = 0.0;
    if (waveActive) {
      const q = (nowSec - waveStart) / WAVE_DURATION;
      if (q >= 1.0) {
        waveActive = false;
        waveMix = 0.0;
        if (singleMediaWave < 0.5 && mediaList.length > 1) swapSlotsAfterTransition();
      } else {
        waveMix = 1.0 - Math.pow(1.0 - q, 3.2);
      }
    }

    radiusPulseVel += (-radiusPulse * 155.0 - radiusPulseVel * 11.5) * dt;
    radiusPulse += radiusPulseVel * dt;
    const wavePulse = waveActive ? Math.sin(waveMix * Math.PI) * Math.cos(waveMix * Math.PI * 1.25) * 0.036 : 0.0;
    const damp = (1.0 - zoomCurrent) * (1.0 - zoomCurrent);
    const radiusScale = 1.0 + 0.055 * Math.tanh((wavePulse + radiusPulse * 0.055) / 0.055) * damp;

    const aspect = canvas.width / Math.max(canvas.height, 1);
    const ax = aspect >= 1.0 ? aspect : 1.0;
    const ay = aspect >= 1.0 ? 1.0 : 1.0 / Math.max(aspect, 0.1);

    simAccum = Math.min(simAccum + dt, SIM_DT * 2.5);
    let steps = 0;
    let curAmb = ambS;
    let curSurge = surgeImpulse;
    while (simAccum >= SIM_DT && steps < 2) {
      stepSim(ax, ay, ambX, ambY, ambR, curAmb, curSurge);
      curAmb = 0.0;
      curSurge = 0.0;
      simAccum -= SIM_DT;
      steps += 1;
    }

    isDarkCurrent += (isDarkTarget - isDarkCurrent) * Math.min(1.0, dt * 9.0);
    const frontPos = -1.45 + 2.9 * waveMix;
    const envFade = Math.sin(waveMix * Math.PI);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(renderProgram);
    gl.bindVertexArray(vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.uniform1i(renU.texA, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.uniform1i(renU.texB, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, simRead.tex);
    gl.uniform1i(renU.waterSim, 2);

    gl.uniform2f(renU.simTexel, 1.0 / SIM_SIZE, 1.0 / SIM_SIZE);
    gl.uniform1f(renU.usePacked, usePacked);
    gl.uniform1f(renU.hasTexA, slotState[0].hasTex);
    gl.uniform1f(renU.hasTexB, slotState[1].hasTex);
    gl.uniform2f(renU.texResA, slotState[0].w, slotState[0].h);
    gl.uniform2f(renU.texResB, slotState[1].w, slotState[1].h);
    gl.uniform2f(renU.res, canvas.width, canvas.height);
    gl.uniform1f(renU.time, elapsed);
    gl.uniform1f(renU.zoom, zoomCurrent);
    gl.uniform1f(renU.radiusScale, radiusScale);
    gl.uniform1f(renU.isDark, isDarkCurrent);
    gl.uniform1f(renU.reduced, isReducedMotion ? 1.0 : 0.0);

    gl.uniform1f(renU.ocularBulge, config.ORB_OCULAR_BULGE);
    gl.uniform1f(renU.refraction, config.ORB_REFRACTION);
    gl.uniform1f(renU.bevelWidth, config.ORB_BEVEL_WIDTH);
    gl.uniform1f(renU.rimFoldWidth, config.ORB_RIM_FOLD_WIDTH);
    gl.uniform1f(renU.edgeRefraction, config.ORB_EDGE_REFRACTION);
    gl.uniform1f(renU.cursorEffect, config.ORB_CURSOR_EFFECT);
    gl.uniform1f(renU.vignetteDarkness, config.vignetteDarkness);
    gl.uniform1f(renU.bokehStrength, config.bokehStrength);

    gl.uniform1f(renU.waveMix, waveMix);
    gl.uniform1f(renU.singleMediaWave, singleMediaWave);
    gl.uniform4f(renU.waveParamsA, frontPos, envFade, waveSeedA, waveSeedB);
    gl.uniform2f(renU.sweepDir, waveOriginX, waveOriginY);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(nowMs) {
    if (disposed || isPaused) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(frame);
    renderFrame(nowMs);
  }

  if (!isPaused) {
    rafId = requestAnimationFrame(frame);
  } else {
    renderFrame(performance.now());
  }

  return {
    setScrollProgress(p) {
      zoomTarget = isReducedMotion ? 1.0 : Math.min(Math.max(p, 0), 1);
    },
    setIsDark(dark) {
      isDarkTarget = dark ? 1.0 : 0.0;
    },
    setPaused(paused) {
      const next = Boolean(paused);
      if (next === isPaused) return;
      isPaused = next;
      if (isPaused) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && !rafId) {
        prevSec = performance.now() * 0.001;
        simAccum = 0;
        rafId = requestAnimationFrame(frame);
      }
    },
    triggerRipple() {
      queueDrop(0.5, 0.56, 0.072, 0.42);
      triggerWave(-0.72, 0.68, 0.45, true);
    },
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      visObs.disconnect();
      resizeObs.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pagehide', onPageHide);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      reducedMotionQuery.removeEventListener('change', onReducedMotion);
      coarsePointerQuery.removeEventListener('change', onCoarseChange);
      debugPanelEl?.remove();
      slotState.forEach((st) => {
        if (st.el && st.el.tagName === 'VIDEO') {
          st.el.pause();
          st.el.removeAttribute('src');
          st.el.load();
        }
      });
      if (gl) {
        [texA, texB, simRead?.tex, simWrite?.tex].forEach((t) => t && gl.deleteTexture(t));
        [simRead?.fbo, simWrite?.fbo].forEach((f) => f && gl.deleteFramebuffer(f));
        if (vao) gl.deleteVertexArray(vao);
        if (simProgram) gl.deleteProgram(simProgram);
        if (renderProgram) gl.deleteProgram(renderProgram);
      }
    },
  };
}

// --------------------------------------------------------------------------
// REAL-TIME OPTICAL PIXEL-REFRACTION ENGINE (Canvas 2D Fallback)
// Delivers genuine Genie 4 dual-zone glass curvature, bending maroon blazer rim,
// shallow-water PDE ripples, and glossy wet specular highlights even when WebGL2 is blocked.
// --------------------------------------------------------------------------
function createOpticalCanvas2DFallback({ canvas, imageSrc, gazeGrid, config, startPaused = false, getIsDark }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    return { setScrollProgress: () => {}, setIsDark: () => {}, setPaused: () => {}, triggerRipple: () => {}, dispose: () => {} };
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isReducedMotion = reducedMotionQuery.matches;
  let isDark = Boolean(getIsDark?.());
  let isPaused = Boolean(startPaused);
  let zoomTarget = isReducedMotion ? 1.0 : 0.0;
  let zoomCurrent = zoomTarget;
  let zoomVel = 0.0;
  let prevZoom = zoomCurrent;
  let radiusPulse = 0.0;
  let radiusPulseVel = 0.0;
  let isVisible = true;
  let disposed = false;
  let rafId = 0;

  // Offscreen optical pixel buffers (willReadFrequently avoids Chrome GPU->CPU stall on getImageData)
  let bufW = 340;
  let bufH = 289;
  const srcCanvas = document.createElement('canvas');
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const bokehCanvas = document.createElement('canvas');
  const bokehCtx = bokehCanvas.getContext('2d', { willReadFrequently: true });
  const outCanvas = document.createElement('canvas');
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  const bgOutCanvas = document.createElement('canvas');
  const bgOutCtx = bgOutCanvas.getContext('2d', { willReadFrequently: true });
  const sharpCanvas = document.createElement('canvas');
  const sharpCtx = sharpCanvas.getContext('2d');
  const sharpCompCanvas = document.createElement('canvas');
  const sharpCompCtx = sharpCompCanvas.getContext('2d');
  const specCanvas = document.createElement('canvas');
  const specCtx = specCanvas.getContext('2d', { willReadFrequently: true });
  let prevSharpBox = null;

  let srcData = null;
  let bokehData = null;
  let outImage = null;
  let outData = null;
  let bgOutImage = null;
  let bgOutData = null;
  let specImage = null;
  let specData = null;

  // Real-time 2D Shallow-Water Wave PDE grids + precomputed gradient buffers
  let simW = 160;
  let simH = 136;
  let simCur = new Float32Array(simW * simH);
  let simPrev = new Float32Array(simW * simH);
  let simNext = new Float32Array(simW * simH);
  let simGx = new Float32Array(simW * simH);
  let simGy = new Float32Array(simW * simH);

  const sharedFrames = gazeGrid?.sharedFrames;
  const img = sharedFrames?.images?.[9] || new Image();
  let imgReady = false;
  let unsubBase = null;
  const gaze = createGazeGridController(gazeGrid);
  let lastGazeDrawMs = 0;

  function drawCoverPortraitImg(targetCtx, sourceImg, w, h) {
    const imgAspect = sourceImg.naturalWidth / Math.max(sourceImg.naturalHeight, 1);
    const drawH = h * 0.96;
    const drawW = drawH * imgAspect;
    const dx = (w - drawW) * 0.5;
    // Shift portrait cleanly downward so eyes/face sit inside distortion-free center & hair clears top rim
    const dy = h * 0.095;
    if (dx > 0) {
      // Extend left & right studio wall seamlessly on widescreen viewports
      targetCtx.drawImage(sourceImg, 0, 0, 16, sourceImg.naturalHeight, 0, dy, dx + 2, drawH);
      targetCtx.drawImage(sourceImg, sourceImg.naturalWidth - 16, 0, 16, sourceImg.naturalHeight, dx + drawW - 2, dy, dx + 2, drawH);
      if (dy > 0) {
        targetCtx.drawImage(sourceImg, 0, 0, 16, 16, 0, 0, dx + 2, dy + 2);
        targetCtx.drawImage(sourceImg, sourceImg.naturalWidth - 16, 0, 16, 16, dx + drawW - 2, 0, dx + 2, dy + 2);
      }
    }
    if (dy > 0) {
      // Extend top cream studio wall seamlessly so dy > 0 never leaves a seam
      targetCtx.drawImage(sourceImg, 0, 0, sourceImg.naturalWidth, 16, dx, 0, drawW, dy + 2);
    }
    targetCtx.drawImage(sourceImg, dx, dy, drawW, drawH);
  }

  function drawCoverPortrait(targetCtx, w, h) {
    if (!imgReady) {
      targetCtx.fillStyle = isDark ? '#14161c' : '#eae8e2';
      targetCtx.fillRect(0, 0, w, h);
      return;
    }
    drawCoverPortraitImg(targetCtx, img, w, h);
  }

  function rebuildPixelCaches() {
    if (bufW <= 0 || bufH <= 0) return;
    srcCanvas.width = bufW;
    srcCanvas.height = bufH;
    bokehCanvas.width = bufW;
    bokehCanvas.height = bufH;
    outCanvas.width = bufW;
    outCanvas.height = bufH;

    // 1. Sharp portrait cache
    srcCtx.save();
    srcCtx.fillStyle = isDark ? '#111216' : '#f4f3ef';
    srcCtx.fillRect(0, 0, bufW, bufH);
    drawCoverPortrait(srcCtx, bufW, bufH);
    if (isDark) {
      srcCtx.fillStyle = 'rgba(8, 10, 16, 0.08)';
      srcCtx.fillRect(0, 0, bufW, bufH);
    }
    srcCtx.restore();
    srcData = srcCtx.getImageData(0, 0, bufW, bufH).data;

    // 2. Heavy creamy bokeh pond cache
    bokehCtx.save();
    bokehCtx.fillStyle = isDark ? '#0b0c10' : '#f4f3ef';
    bokehCtx.fillRect(0, 0, bufW, bufH);
    const blurPx = Math.max(4, Math.round(14 * (config?.bokehStrength ?? 1.0)));
    bokehCtx.filter = `blur(${blurPx}px)`;
    drawCoverPortrait(bokehCtx, bufW, bufH);
    bokehCtx.filter = 'none';

    const vig = bokehCtx.createRadialGradient(
      bufW * 0.5,
      bufH * 0.44,
      Math.min(bufW, bufH) * 0.12,
      bufW * 0.5,
      bufH * 0.5,
      Math.hypot(bufW, bufH) * 0.58
    );
    const vDark = Math.min(0.94, 0.62 + (config?.vignetteDarkness ?? 1.0) * 0.22);
    if (isDark) {
      vig.addColorStop(0, 'rgba(13, 14, 18, 0.50)');
      vig.addColorStop(0.55, `rgba(11, 12, 16, ${vDark.toFixed(2)})`);
      vig.addColorStop(1, 'rgba(7, 8, 11, 0.95)');
    } else {
      vig.addColorStop(0, 'rgba(244, 243, 239, 0.36)');
      vig.addColorStop(1, 'rgba(244, 243, 239, 0.86)');
    }
    bokehCtx.fillStyle = vig;
    bokehCtx.fillRect(0, 0, bufW, bufH);
    bokehCtx.restore();
    bokehData = bokehCtx.getImageData(0, 0, bufW, bufH).data;

    outImage = outCtx.createImageData(bufW, bufH);
    outData = outImage.data;

    bgOutCanvas.width = bufW;
    bgOutCanvas.height = bufH;
    bgOutImage = bgOutCtx.createImageData(bufW, bufH);
    bgOutData = bgOutImage.data;

    specCanvas.width = bufW;
    specCanvas.height = bufH;
    specImage = specCtx.createImageData(bufW, bufH);
    specData = specImage.data;

    if (canvas.width > 0 && canvas.height > 0) {
      sharpCanvas.width = canvas.width;
      sharpCanvas.height = canvas.height;
      sharpCompCanvas.width = canvas.width;
      sharpCompCanvas.height = canvas.height;

      sharpCtx.save();
      sharpCtx.imageSmoothingEnabled = true;
      sharpCtx.imageSmoothingQuality = 'high';
      sharpCtx.fillStyle = isDark ? '#111216' : '#f4f3ef';
      sharpCtx.fillRect(0, 0, canvas.width, canvas.height);
      drawCoverPortrait(sharpCtx, canvas.width, canvas.height);
      if (isDark) {
        sharpCtx.fillStyle = 'rgba(8, 10, 16, 0.08)';
        sharpCtx.fillRect(0, 0, canvas.width, canvas.height);
      }
      sharpCtx.restore();
      gaze?.resetDirty();
    }
  }

  function injectDrop(nx, ny, radiusNorm, strength) {
    if (isReducedMotion) return;
    const cx = nx * simW;
    const cy = ny * simH;
    const rPx = Math.max(2, radiusNorm * Math.min(simW, simH));
    const x0 = Math.max(1, Math.floor(cx - rPx));
    const x1 = Math.min(simW - 2, Math.ceil(cx + rPx));
    const y0 = Math.max(1, Math.floor(cy - rPx));
    const y1 = Math.min(simH - 2, Math.ceil(cy + rPx));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < rPx) {
          const t = 1 - d / rPx;
          const bell = 0.5 - 0.5 * Math.cos(t * Math.PI);
          const idx = y * simW + x;
          simCur[idx] = Math.max(-0.95, Math.min(0.95, simCur[idx] + bell * strength));
        }
      }
    }
  }

  function injectScrollRing(rNorm, strength) {
    if (isReducedMotion) return;
    const cx = simW * 0.5;
    const cy = simH * 0.44;
    const rTarget = rNorm * Math.min(simW, simH);
    const band = Math.max(3, 0.045 * Math.min(simW, simH));
    const maxSpan = rTarget + 2.2 * band;
    const minSpan = Math.max(0, rTarget - 2.2 * band);
    const rMinSq = minSpan * minSpan;
    const rMaxSq = maxSpan * maxSpan;
    const x0 = Math.max(1, Math.floor(cx - maxSpan));
    const x1 = Math.min(simW - 2, Math.ceil(cx + maxSpan));
    const y0 = Math.max(1, Math.floor(cy - maxSpan));
    const y1 = Math.min(simH - 2, Math.ceil(cy + maxSpan));
    const invBand = 1 / band;
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const dySq = dy * dy;
      const row = y * simW;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dSq = dx * dx + dySq;
        if (dSq < rMinSq || dSq > rMaxSq) continue;
        const rd = (Math.sqrt(dSq) - rTarget) * invBand;
        const idx = row + x;
        const val = simCur[idx] + Math.exp(-rd * rd) * strength;
        simCur[idx] = val < -0.95 ? -0.95 : val > 0.95 ? 0.95 : val;
      }
    }
  }

  function stepWaterCPU() {
    const damping = isReducedMotion ? 0.8 : 0.984;
    for (let y = 1; y < simH - 1; y++) {
      const row = y * simW;
      const rowUp = row - simW;
      const rowDn = row + simW;
      for (let x = 1; x < simW - 1; x++) {
        const i = row + x;
        const avg =
          (simCur[i - 1] + simCur[i + 1] + simCur[rowUp + x] + simCur[rowDn + x]) * 0.2 +
          (simCur[rowUp + x - 1] + simCur[rowUp + x + 1] + simCur[rowDn + x - 1] + simCur[rowDn + x + 1]) * 0.05;
        let next = (avg * 2.0 - simPrev[i]) * damping;

        // Sponge edge attenuation
        const edge = Math.min(x, simW - 1 - x, y, simH - 1 - y);
        if (edge < 6) next *= 0.9 + 0.1 * (edge / 6);
        simNext[i] = next < -0.95 ? -0.95 : next > 0.95 ? 0.95 : next;
      }
    }
    const tmp = simPrev;
    simPrev = simCur;
    simCur = simNext;
    simNext = tmp;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;

      const aspect = w / Math.max(h, 1);
      const targetPixels = 66000;
      // Preserve exact canvas aspect ratio so scaleX === scaleY (perfect circle orb & zero bevel/sharp mismatch)
      bufW = Math.max(120, Math.round(Math.sqrt(targetPixels * aspect)));
      bufH = Math.max(120, Math.round(bufW / Math.max(aspect, 0.25)));

      simW = Math.max(80, Math.round(bufW * 0.52));
      simH = Math.max(80, Math.round(bufH * 0.52));
      simCur = new Float32Array(simW * simH);
      simPrev = new Float32Array(simW * simH);
      simNext = new Float32Array(simW * simH);
      simGx = new Float32Array(simW * simH);
      simGy = new Float32Array(simW * simH);

      rebuildPixelCaches();
      if (isPaused && typeof renderFrame === 'function') renderFrame(performance.now());
    }
  }

  const resizeObs = new ResizeObserver(resize);
  resizeObs.observe(canvas);

  const heroStageEl = canvas.closest('.hero-stage') || canvas;
  function checkHeroInView() {
    const rect = heroStageEl.getBoundingClientRect();
    isVisible = rect.bottom > -150 && rect.top < window.innerHeight + 150;
  }

  let lastPtr = { x: 0.5, y: 0.5, init: false, time: 0 };
  const onMove = (e) => {
    if (isReducedMotion || !isVisible) return;
    const rect = canvas.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      lastPtr.init = false;
      return;
    }
    const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
    const now = performance.now();
    gaze?.setPointer(nx, ny, now);
    if (!lastPtr.init) {
      lastPtr = { x: nx, y: ny, init: true, time: now };
      return;
    }
    const dist = Math.hypot(nx - lastPtr.x, ny - lastPtr.y);
    if (dist > 0.018 && now - lastPtr.time > 24) {
      injectDrop(nx, ny, 0.052, Math.min(0.24, dist * 2.2) * (config?.ORB_CURSOR_EFFECT ?? 0.55));
      lastPtr = { x: nx, y: ny, init: true, time: now };
    }
  };

  const onDown = (e) => {
    if (isReducedMotion) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
    injectDrop(nx, ny, 0.082, 0.72);
    radiusPulseVel += 0.58;
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerdown', onDown);

  let debugPanelEl = null;
  if (new URLSearchParams(window.location.search).get('debug') === '1' && config) {
    debugPanelEl = mountDebugTuner({
      engineLabel: 'CPU OPTICS',
      config,
      onChange: () => rebuildPixelCaches(),
      onWave: () => {
        injectDrop(0.38, 0.42, 0.085, 0.75);
        radiusPulseVel += 0.58;
      },
      onReset: () => {
        Object.assign(config, DEFAULT_CONFIG);
        rebuildPixelCaches();
      },
    });
  }

  let prevMs = performance.now();
  let lastAmbientMs = prevMs - 900;
  let ambientIdx = 0;
  let simAccum = 0;
  const SIM_DT = 1 / 60;

  function sampleMirrorNearest(buf, fx, fy) {
    let mx = fx;
    let my = fy;
    if (mx < 0) mx = -mx;
    else if (mx >= bufW) mx = 2 * bufW - 2 - mx;
    if (my < 0) my = -my;
    else if (my >= bufH) my = 2 * bufH - 2 - my;
    const ix = Math.max(0, Math.min(bufW - 1, mx | 0));
    const iy = Math.max(0, Math.min(bufH - 1, my | 0));
    return (iy * bufW + ix) << 2;
  }

  // Zero-allocation bilinear sample on sharp portrait cache
  let _sr = 0;
  let _sg = 0;
  let _sb = 0;
  function sampleBilinearRGB(buf, fx, fy) {
    let mx = fx;
    let my = fy;
    if (mx < 0) mx = -mx;
    else if (mx >= bufW - 1) mx = 2 * (bufW - 1) - mx;
    if (my < 0) my = -my;
    else if (my >= bufH - 1) my = 2 * (bufH - 1) - my;
    mx = Math.max(0, Math.min(bufW - 1.001, mx));
    my = Math.max(0, Math.min(bufH - 1.001, my));

    const x0 = mx | 0;
    const y0 = my | 0;
    const tx = mx - x0;
    const ty = my - y0;
    const i00 = (y0 * bufW + x0) << 2;
    const i10 = i00 + 4;
    const i01 = i00 + (bufW << 2);
    const i11 = i01 + 4;

    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;

    _sr = buf[i00] * w00 + buf[i10] * w10 + buf[i01] * w01 + buf[i11] * w11;
    _sg = buf[i00 + 1] * w00 + buf[i10 + 1] * w10 + buf[i01 + 1] * w01 + buf[i11 + 1] * w11;
    _sb = buf[i00 + 2] * w00 + buf[i10 + 2] * w10 + buf[i01 + 2] * w01 + buf[i11 + 2] * w11;
  }

  // Smooth bilinear sample on 2D shallow-water heightfield (eliminates blocky speculars)
  function sampleSimBilinear(fx, fy) {
    const x0 = Math.max(1, Math.min(simW - 3, fx | 0));
    const y0 = Math.max(1, Math.min(simH - 3, fy | 0));
    const tx = Math.max(0, Math.min(1, fx - x0));
    const ty = Math.max(0, Math.min(1, fy - y0));
    const i00 = y0 * simW + x0;
    const i01 = i00 + simW;
    return (
      (simCur[i00] * (1 - tx) + simCur[i00 + 1] * tx) * (1 - ty) +
      (simCur[i01] * (1 - tx) + simCur[i01 + 1] * tx) * ty
    );
  }

  function renderFrame(nowMs) {
    checkHeroInView();
    if (!isVisible || !srcData || !bokehData || !outData) return;

    const dt = Math.min((nowMs - prevMs) * 0.001, 0.08);
    prevMs = nowMs;
    const t = nowMs * 0.001;

    if (gaze && imgReady && sharpCanvas.width === canvas.width && sharpCanvas.height === canvas.height && nowMs - lastGazeDrawMs >= 30) {
      const layers = gaze.step(dt, nowMs, t, zoomCurrent, isReducedMotion);
      if (layers) {
        lastGazeDrawMs = nowMs;
        sharpCtx.save();
        sharpCtx.imageSmoothingEnabled = true;
        sharpCtx.imageSmoothingQuality = 'high';
        sharpCtx.globalCompositeOperation = 'source-over';
        sharpCtx.globalAlpha = 1.0;
        sharpCtx.fillStyle = isDark ? '#111216' : '#f4f3ef';
        sharpCtx.fillRect(0, 0, sharpCanvas.width, sharpCanvas.height);
        let accW = 0;
        for (let i = 0; i < layers.length; i++) {
          const l = layers[i];
          const alpha = i === 0 ? 1.0 : l.w / (accW + l.w);
          accW += l.w;
          sharpCtx.globalAlpha = alpha;
          drawCoverPortraitImg(sharpCtx, l.img, sharpCanvas.width, sharpCanvas.height);
        }
        sharpCtx.globalAlpha = 1.0;
        if (isDark) {
          sharpCtx.fillStyle = 'rgba(8, 10, 16, 0.08)';
          sharpCtx.fillRect(0, 0, sharpCanvas.width, sharpCanvas.height);
        }
        sharpCtx.restore();

        // Keep outer bevel refraction buffer synced with the rotating body silhouette
        if (bufW > 0 && bufH > 0) {
          srcCtx.save();
          srcCtx.globalCompositeOperation = 'source-over';
          srcCtx.drawImage(sharpCanvas, 0, 0, bufW, bufH);
          srcCtx.restore();
          srcData = srcCtx.getImageData(0, 0, bufW, bufH).data;
        }
      }
    }

    if (isReducedMotion) {
      zoomCurrent = 1.0;
    } else {
      const k = zoomTarget > zoomCurrent ? 140.0 : 110.0;
      const c = 2.0 * Math.sqrt(k);
      zoomVel += ((zoomTarget - zoomCurrent) * k - zoomVel * c) * dt;
      zoomCurrent = Math.max(0.0, Math.min(1.0, zoomCurrent + zoomVel * dt));
    }

    const zDelta = zoomCurrent - prevZoom;
    prevZoom = zoomCurrent;
    if (!isReducedMotion && Math.abs(zDelta) > 0.002) {
      injectScrollRing(0.28 + zoomCurrent * 0.48, Math.max(-0.22, Math.min(0.22, zDelta * 5.2)));
    }

    if (!isReducedMotion && nowMs - lastAmbientMs > 1600) {
      lastAmbientMs = nowMs;
      ambientIdx += 1;
      const a = ambientIdx * 2.39996 + t * 0.15;
      const d = 0.22 + (ambientIdx % 3) * 0.08;
      const aspect = bufW / Math.max(bufH, 1);
      injectDrop(0.5 + (Math.cos(a) * d) / Math.max(aspect, 0.6), 0.44 + Math.sin(a) * d, 0.056, 0.30);
    }

    radiusPulseVel += (-radiusPulse * 155.0 - radiusPulseVel * 11.5) * dt;
    radiusPulse += radiusPulseVel * dt;
    const damp = (1 - zoomCurrent) * (1 - zoomCurrent);
    const rScale = 1 + Math.tanh(radiusPulse * 0.055) * 0.05 * damp;

    simAccum = Math.min(simAccum + dt, SIM_DT * 2.5);
    let steps = 0;
    while (simAccum >= SIM_DT && steps < 2) {
      stepWaterCPU();
      simAccum -= SIM_DT;
      steps += 1;
    }

    // Precompute water slope grid once per frame (~18K cells instead of 330K bilinear calls/frame)
    for (let sy = 1; sy < simH - 1; sy++) {
      const row = sy * simW;
      for (let sx = 1; sx < simW - 1; sx++) {
        const idx = row + sx;
        simGx[idx] = (simCur[idx + 1] - simCur[idx - 1]) * 0.58;
        simGy[idx] = (simCur[idx + simW] - simCur[idx - simW]) * 0.58;
      }
    }

    const cx = bufW * 0.5;
    const cy = bufH * (0.445 + zoomCurrent * 0.055);
    const restR = Math.min(bufW, bufH) * 0.29 * rScale;
    const fullR = Math.hypot(bufW, bufH) * 0.60;
    const radius = restR + (fullR - restR) * Math.pow(zoomCurrent, 0.85);
    const invRadius = 1 / Math.max(radius, 1);

    const distort = 1 - Math.min(1, zoomCurrent / 0.96);
    const bulge = config?.ORB_OCULAR_BULGE ?? 0.38;
    const refractStrength = config?.ORB_REFRACTION ?? 0.48;
    const bevelWidth = Math.max(0.05, config?.ORB_BEVEL_WIDTH ?? 0.54);
    const lipWidth = Math.max(0.03, config?.ORB_RIM_FOLD_WIDTH ?? 0.24);
    const refR = Math.min(bufW, bufH) * 0.29;
    const wobbleAmp = (isReducedMotion ? 0 : refR * (0.012 + 0.085 * Math.sin(zoomCurrent * Math.PI))) * (1 - zoomCurrent * 0.65);
    const rimWaveDisp = refR * 0.13;
    const bgWaveDisp = refR * 0.28;
    const innerWaveDisp = refR * 0.46;

    const simScaleX = (simW - 3) / bufW;
    const simScaleY = (simH - 3) / bufH;
    const faceProtectR = Math.min(bufW, bufH) * 0.14;
    const cosT2 = Math.cos(t * 0.95);
    const sinT2 = Math.sin(t * 0.95);
    const cosT3 = Math.cos(-t * 0.72);
    const sinT3 = Math.sin(-t * 0.72);

    const sharpOpaqueNorm = imgReady ? Math.max(0, 0.69 + zoomCurrent * 0.45) : 0;
    const needOutCanvas = !imgReady || sharpOpaqueNorm < 1.0;
    const needBgCanvas = zoomCurrent < 0.94 && Boolean(bgOutImage);
    const bgCausticScale = isDark ? 0.25 : 0.12;
    const rimDarkScale = (isDark ? 0.20 : 0.10) * distort;
    let hasAnySpec = false;

    for (let y = 0; y < bufH; y++) {
      const fsy = y * simScaleY + 1;
      const sy0 = fsy < 1 ? 1 : fsy > simH - 3 ? simH - 3 : (fsy | 0);
      const sty = fsy - sy0 < 0 ? 0 : fsy - sy0 > 1 ? 1 : fsy - sy0;
      const dyBase = y - cy;
      const faceY = y - cy * 0.88;
      const faceYSq = faceY * faceY;

      for (let x = 0; x < bufW; x++) {
        const fsx = x * simScaleX + 1;
        const sx0 = fsx < 1 ? 1 : fsx > simW - 3 ? simW - 3 : (fsx | 0);
        const stx = fsx - sx0 < 0 ? 0 : fsx - sx0 > 1 ? 1 : fsx - sx0;
        const si00 = sy0 * simW + sx0;
        const si01 = si00 + simW;
        const sw00 = (1 - stx) * (1 - sty);
        const sw10 = stx * (1 - sty);
        const sw01 = (1 - stx) * sty;
        const sw11 = stx * sty;

        const hC = simCur[si00] * sw00 + simCur[si00 + 1] * sw10 + simCur[si01] * sw01 + simCur[si01 + 1] * sw11;
        const gx = simGx[si00] * sw00 + simGx[si00 + 1] * sw10 + simGx[si01] * sw01 + simGx[si01 + 1] * sw11;
        const gy = simGy[si00] * sw00 + simGy[si00 + 1] * sw10 + simGy[si01] * sw01 + simGy[si01 + 1] * sw11;
        const slopeSq = gx * gx + gy * gy;

        let wetSpec = 0;
        if (slopeSq > 0.000018) {
          const invLen = 1 / Math.sqrt(slopeSq * 46 + 1);
          const ndh = (-gx * 6.8 * -0.31 - gy * 6.8 * -0.42 + 0.85) * invLen;
          if (ndh > 0) {
            const p2 = ndh * ndh;
            const p4 = p2 * p2;
            const p8 = p4 * p4;
            const p16 = p8 * p8;
            wetSpec = (p16 * p8 * p4 * p2) * 195 * Math.min(1, Math.sqrt(slopeSq) * 15);
          }
        }

        const px = x - gx * rimWaveDisp - cx;
        const py = dyBase - gy * rimWaveDisp;
        const dist = Math.sqrt(px * px + py * py);
        const ux = dist > 0.001 ? px / dist : 0;
        const uy = dist > 0.001 ? py / dist : 1;

        let orbR = radius;
        if (wobbleAmp > 0.01) {
          const c2 = ux * ux - uy * uy;
          const s2 = 2 * ux * uy;
          const c3 = ux * (4 * ux * ux - 3);
          const s3 = uy * (3 - 4 * uy * uy);
          orbR += wobbleAmp * ((s2 * cosT2 + c2 * sinT2) * 0.55 + (c3 * cosT3 - s3 * sinT3) * 0.35);
        }

        const outIdx = (y * bufW + x) << 2;

        // Write bokeh pond + water ripples everywhere outside (plus 4px safe margin under native vector clip)
        if (needBgCanvas && dist >= orbR - 4.0) {
          const bIdx = sampleMirrorNearest(bokehData, x + gx * bgWaveDisp, y + gy * bgWaveDisp);
          const cBoost = 1 + Math.max(-0.2, Math.min(0.32, hC * 1.4)) * bgCausticScale;
          bgOutData[outIdx] = Math.min(255, bokehData[bIdx] * cBoost + wetSpec * 0.55);
          bgOutData[outIdx + 1] = Math.min(255, bokehData[bIdx + 1] * cBoost + wetSpec * 0.65);
          bgOutData[outIdx + 2] = Math.min(255, bokehData[bIdx + 2] * cBoost + wetSpec * 0.82);
          bgOutData[outIdx + 3] = 255;
        }

        if (dist > orbR + 4.0) {
          if (specData) {
            specData[outIdx] = 0;
            specData[outIdx + 1] = 0;
            specData[outIdx + 2] = 0;
            specData[outIdx + 3] = 0;
          }
          continue;
        }

        const rNorm = Math.min(1, dist * invRadius);

        // Fast-path: inner orb is cleanly covered 100% by sharpCanvas, so skip redundant per-pixel refraction
        if (rNorm < sharpOpaqueNorm) {
          if (specData) {
            if (wetSpec > 0.5) {
              const fdx = x - cx;
              const faceDamp = 0.24 + 0.76 * Math.min(1, Math.sqrt(fdx * fdx + faceYSq) / faceProtectR);
              const coreSpecWeight = rNorm < 0.72 ? 1 : rNorm < 0.88 ? 1 - (rNorm - 0.72) / 0.16 : 0;
              const s = wetSpec * faceDamp * coreSpecWeight;
              if (s > 0.5) {
                hasAnySpec = true;
                const sr = s * 0.70;
                const sg = s * 0.82;
                const sb = s * 0.98;
                specData[outIdx] = sr > 255 ? 255 : sr;
                specData[outIdx + 1] = sg > 255 ? 255 : sg;
                specData[outIdx + 2] = sb > 255 ? 255 : sb;
                specData[outIdx + 3] = 255;
              } else {
                specData[outIdx] = 0;
                specData[outIdx + 1] = 0;
                specData[outIdx + 2] = 0;
                specData[outIdx + 3] = 0;
              }
            } else {
              specData[outIdx] = 0;
              specData[outIdx + 1] = 0;
              specData[outIdx + 2] = 0;
              specData[outIdx + 3] = 0;
            }
          }
          continue;
        }

        const inward = Math.max(0, 1 - rNorm);
        const tanX = -uy;
        const tanY = ux;

        let dome = 0;
        let sphereArc = 0;
        if (inward < bevelWidth) {
          const rimT = 1 - inward / bevelWidth;
          const smoothRim = rimT * rimT * (3 - 2 * rimT);
          const dPow = smoothRim * (Math.sqrt(smoothRim) * 0.7 + smoothRim * 0.3);
          sphereArc = 1 - Math.sqrt(Math.max(0.0001, 1 - smoothRim * smoothRim));
          dome = (dPow * 0.38 + sphereArc * 0.62) * distort;
        }

        let lip = 0;
        let lipArc = 0;
        if (inward < lipWidth) {
          const lipT = 1 - inward / lipWidth;
          const sLip = lipT * lipT * (3 - 2 * lipT);
          lipArc = 1 - Math.sqrt(Math.max(0.0001, 1 - sLip * sLip));
          lip = (sLip * sLip * 0.32 + lipArc * 0.68) * distort;
        }

        const bodySphere = (1 - Math.sqrt(Math.max(0.001, 1 - rNorm * rNorm * 0.78))) * distort;
        const baseScale = 1 + (0.10 + bodySphere * 0.18) * bulge * distort;
        const bevelShrink = (dome * 0.16 + lip * 0.12) * refractStrength;
        const swirl = 2 * ux * uy * (dome * 0.045 + lip * 0.065) * refractStrength;

        const mappedR = rNorm * Math.max(0.74, baseScale - bevelShrink);
        const fdx = x - cx;
        const faceDamp = 0.24 + 0.76 * Math.min(1, Math.sqrt(fdx * fdx + faceYSq) / faceProtectR);

        const srcX = cx + (ux * mappedR + tanX * swirl) * orbR + gx * innerWaveDisp * faceDamp;
        const srcY = cy + (uy * mappedR + tanY * swirl) * orbR + bulge * 0.02 * orbR * distort + gy * innerWaveDisp * faceDamp;

        const chroma = ((dome * 0.32 + lip * 0.50) * refractStrength * 1.9 + Math.sqrt(slopeSq) * 5.5) * faceDamp;
        let rVal;
        let gVal;
        let bVal;

        if (chroma > 0.35) {
          sampleBilinearRGB(srcData, srcX - ux * chroma, srcY - uy * chroma);
          rVal = _sr;
          sampleBilinearRGB(srcData, srcX, srcY);
          gVal = _sg;
          sampleBilinearRGB(srcData, srcX + ux * chroma, srcY + uy * chroma);
          bVal = _sb;
        } else {
          sampleBilinearRGB(srcData, srcX, srcY);
          rVal = _sr;
          gVal = _sg;
          bVal = _sb;
        }

        const dA = Math.max(0, ux * -0.6 + uy * -0.8);
        const dB = Math.max(0, ux * 0.65493 + uy * 0.75569);
        const lightDir = 0.55 + 0.45 * (dA * (Math.sqrt(dA) * 0.8 + dA * 0.2)) + 0.25 * dB * dB;
        const fresnel = (sphereArc * sphereArc * 0.085 + lipArc * lipArc * lipArc * 0.14) * lightDir * distort;
        const rimDark = rNorm > 0.86 ? 1 - Math.sin(((rNorm - 0.86) / 0.14) * Math.PI) * rimDarkScale : 1;
        const waterShade = 1 + Math.max(-0.18, Math.min(0.28, hC * 1.3)) * 0.14 * faceDamp;

        const rr = rVal * rimDark * waterShade + fresnel * 240 + wetSpec * 0.7 * faceDamp;
        const gg = gVal * rimDark * waterShade + fresnel * 248 + wetSpec * 0.82 * faceDamp;
        const bb = bVal * rimDark * waterShade + fresnel * 255 + wetSpec * 0.98 * faceDamp;

        outData[outIdx] = rr > 255 ? 255 : rr < 0 ? 0 : rr;
        outData[outIdx + 1] = gg > 255 ? 255 : gg < 0 ? 0 : gg;
        outData[outIdx + 2] = bb > 255 ? 255 : bb < 0 ? 0 : bb;
        outData[outIdx + 3] = 255;

        if (specData) {
          const coreSpecWeight = rNorm < 0.72 ? 1 : rNorm < 0.88 ? 1 - (rNorm - 0.72) / 0.16 : 0;
          const s = wetSpec * faceDamp * coreSpecWeight;
          if (s > 0.5) {
            hasAnySpec = true;
            const sr = s * 0.70;
            const sg = s * 0.82;
            const sb = s * 0.98;
            specData[outIdx] = sr > 255 ? 255 : sr;
            specData[outIdx + 1] = sg > 255 ? 255 : sg;
            specData[outIdx + 2] = sb > 255 ? 255 : sb;
            specData[outIdx + 3] = 255;
          } else {
            specData[outIdx] = 0;
            specData[outIdx + 1] = 0;
            specData[outIdx + 2] = 0;
            specData[outIdx + 3] = 0;
          }
        }
      }
    }

    const cw = canvas.width;
    const ch = canvas.height;
    const scaleX = cw / bufW;
    const scaleY = ch / bufH;
    const cxFull = cx * scaleX;
    const cyFull = cy * scaleY;
    const orbRFull = radius * Math.min(scaleX, scaleY);
    const isScrolling = Math.abs(zDelta) > 0.0004;

    // 1. Draw living bokeh pond + water ripples background when visible around orb
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = isScrolling ? 'low' : 'high';
    if (needBgCanvas) {
      bgOutCtx.putImageData(bgOutImage, 0, 0);
      ctx.drawImage(bgOutCanvas, 0, 0, cw, ch);
    }

    // 2. Build razor-sharp native-resolution 96-point organic liquid rim path
    let orbRimPath = null;
    if (zoomCurrent < 0.98) {
      const N = 96;
      const pts = new Array(N);
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * Math.PI * 2;
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const c2 = ux * ux - uy * uy;
        const s2 = 2 * ux * uy;
        const c3 = ux * (4 * ux * ux - 3);
        const s3 = uy * (3 - 4 * uy * uy);
        const rBuf = radius + wobbleAmp * ((s2 * cosT2 + c2 * sinT2) * 0.55 + (c3 * cosT3 - s3 * sinT3) * 0.35);
        const bx = cx + ux * rBuf;
        const by = cy + uy * rBuf;
        const fsx = Math.max(1.5, Math.min(simW - 3.5, bx * simScaleX + 1));
        const fsy = Math.max(1.5, Math.min(simH - 3.5, by * simScaleY + 1));
        const gi = (fsy | 0) * simW + (fsx | 0);
        const gx = simGx[gi];
        const gy = simGy[gi];
        pts[i] = {
          x: (bx + gx * rimWaveDisp) * scaleX,
          y: (by + gy * rimWaveDisp) * scaleY,
        };
      }
      orbRimPath = new Path2D();
      for (let i = 0; i < N; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % N];
        const mx = (p0.x + p1.x) * 0.5;
        const my = (p0.y + p1.y) * 0.5;
        if (i === 0) {
          const pPrev = pts[N - 1];
          orbRimPath.moveTo((pPrev.x + p0.x) * 0.5, (pPrev.y + p0.y) * 0.5);
        }
        orbRimPath.quadraticCurveTo(p0.x, p0.y, mx, my);
      }
      orbRimPath.closePath();
    }

    // 3. Composite orb bevel + full-HD portrait center + wet specular glints strictly inside native vector clip
    ctx.save();
    if (orbRimPath) ctx.clip(orbRimPath);
    if (needOutCanvas) {
      outCtx.putImageData(outImage, 0, 0);
      ctx.drawImage(outCanvas, 0, 0, cw, ch);
    }

    if (imgReady && sharpCanvas.width === cw && sharpCanvas.height === ch) {
      const centerScale = 1 + 0.10 * bulge * distort;
      const invCenterScale = 1 / centerScale;
      const shiftYFull = (bulge * 0.02 * orbRFull * distort) * invCenterScale;

      if (zoomCurrent >= 0.62) {
        // Direct single-pass blit once sharp zone covers 100% of the orb (zero sharpCompCanvas overhead!)
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = isScrolling ? 'low' : 'high';
        ctx.translate(cxFull, cyFull);
        ctx.scale(invCenterScale, invCenterScale);
        ctx.drawImage(sharpCanvas, -cxFull, -cyFull - shiftYFull);
        ctx.restore();
      } else {
        const innerSharpR = orbRFull * (0.72 + zoomCurrent * 0.45);
        const outerSharpR = orbRFull * (0.88 + zoomCurrent * 0.45);

        const maskGrad = sharpCompCtx.createRadialGradient(
          cxFull,
          cyFull,
          Math.max(1, innerSharpR),
          cxFull,
          cyFull,
          Math.max(2, outerSharpR)
        );
        maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
        maskGrad.addColorStop(1, 'rgba(0,0,0,0)');

        const padPx = Math.ceil(outerSharpR + 4);
        const bx = Math.max(0, Math.floor(cxFull - padPx));
        const by = Math.max(0, Math.floor(cyFull - padPx));
        const bx2 = Math.min(cw, Math.ceil(cxFull + padPx));
        const by2 = Math.min(ch, Math.ceil(cyFull + padPx));
        const bw = Math.max(1, bx2 - bx);
        const bh = Math.max(1, by2 - by);

        sharpCompCtx.save();
        sharpCompCtx.globalCompositeOperation = 'source-over';
        if (prevSharpBox) {
          sharpCompCtx.clearRect(prevSharpBox.x, prevSharpBox.y, prevSharpBox.w, prevSharpBox.h);
        }
        sharpCompCtx.clearRect(bx, by, bw, bh);
        sharpCompCtx.beginPath();
        sharpCompCtx.rect(bx, by, bw, bh);
        sharpCompCtx.clip();
        sharpCompCtx.imageSmoothingEnabled = true;
        sharpCompCtx.imageSmoothingQuality = isScrolling ? 'low' : 'high';
        sharpCompCtx.translate(cxFull, cyFull);
        sharpCompCtx.scale(invCenterScale, invCenterScale);
        sharpCompCtx.drawImage(sharpCanvas, -cxFull, -cyFull - shiftYFull);
        sharpCompCtx.restore();

        sharpCompCtx.save();
        sharpCompCtx.globalCompositeOperation = 'destination-in';
        sharpCompCtx.fillStyle = maskGrad;
        sharpCompCtx.fillRect(bx, by, bw, bh);
        sharpCompCtx.restore();

        ctx.drawImage(sharpCompCanvas, bx, by, bw, bh, bx, by, bw, bh);
        prevSharpBox = { x: bx, y: by, w: bw, h: bh };
      }

      if (specImage && hasAnySpec) {
        specCtx.putImageData(specImage, 0, 0);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(specCanvas, 0, 0, cw, ch);
        ctx.restore();
      }
    }
    ctx.restore();

    // 4. Crisp native-resolution anti-aliased optical glass meniscus rim highlight
    if (orbRimPath && distort > 0.02) {
      const rimGrad = ctx.createLinearGradient(
        cxFull - orbRFull,
        cyFull - orbRFull,
        cxFull + orbRFull,
        cyFull + orbRFull
      );
      const aStrong = (isDark ? 0.46 : 0.62) * distort;
      const aMid = (isDark ? 0.14 : 0.18) * distort;
      const aFill = (isDark ? 0.28 : 0.36) * distort;
      rimGrad.addColorStop(0, `rgba(245, 250, 255, ${aStrong.toFixed(3)})`);
      rimGrad.addColorStop(0.48, `rgba(148, 210, 255, ${aMid.toFixed(3)})`);
      rimGrad.addColorStop(1, `rgba(230, 245, 255, ${aFill.toFixed(3)})`);

      ctx.save();
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = Math.max(1.4, (cw / Math.max(canvas.clientWidth || cw, 1)) * 1.15);
      ctx.stroke(orbRimPath);
      ctx.restore();
    }
  }

  function frame(nowMs) {
    if (disposed || isPaused) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(frame);
    renderFrame(nowMs);
  }

  const onImgReady = () => {
    if (disposed) return;
    imgReady = true;
    resize();
    rebuildPixelCaches();
    injectDrop(0.36, 0.36, 0.068, 0.42);
    canvas.classList.add('is-ready');
    if (isPaused) renderFrame(performance.now());
  };

  if (sharedFrames) {
    if (sharedFrames.ready[9]) {
      queueMicrotask(onImgReady);
    } else {
      unsubBase = sharedFrames.subscribe(() => {
        if (sharedFrames.ready[9]) {
          unsubBase?.();
          unsubBase = null;
          onImgReady();
        }
      });
    }
  } else {
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(onImgReady);
      } else {
        onImgReady();
      }
    };
    img.src = imageSrc;
  }

  resize();
  setTimeout(() => canvas.classList.add('is-ready'), 240);
  if (!isPaused) {
    rafId = requestAnimationFrame(frame);
  } else {
    renderFrame(performance.now());
  }

  return {
    setScrollProgress(p) {
      zoomTarget = isReducedMotion ? 1.0 : Math.min(Math.max(p, 0), 1);
    },
    setIsDark(dark) {
      isDark = Boolean(dark);
      rebuildPixelCaches();
      if (isPaused) renderFrame(performance.now());
    },
    setPaused(paused) {
      const next = Boolean(paused);
      if (next === isPaused) return;
      isPaused = next;
      if (isPaused) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed) {
        if (imgReady && srcData) renderFrame(performance.now());
        if (!rafId) {
          prevMs = performance.now();
          simAccum = 0;
          rafId = requestAnimationFrame(frame);
        }
      }
    },
    triggerRipple() {
      injectDrop(0.5, 0.44, 0.08, 0.55);
      radiusPulseVel += 0.52;
    },
    dispose() {
      disposed = true;
      unsubBase?.();
      if (rafId) cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      window.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      debugPanelEl?.remove();
    },
  };
}

// --------------------------------------------------------------------------
// Lightweight Dev-Only Optical Tuner Overlay (?debug=1)
// --------------------------------------------------------------------------
function mountDebugTuner({ engineLabel, config, onChange, onWave, onReset }) {
  const wrap = document.createElement('aside');
  wrap.id = 'genieDebugTuner';
  wrap.setAttribute('aria-label', 'Genie Optical Debug Tuner');
  wrap.style.cssText = [
    'position:fixed',
    'right:16px',
    'bottom:16px',
    'z-index:2000',
    'width:284px',
    'max-height:76vh',
    'overflow:auto',
    'padding:14px',
    'border-radius:16px',
    'background:rgba(15,17,22,0.88)',
    'color:#f6f7fa',
    'border:1px solid rgba(124,196,255,0.32)',
    'backdrop-filter:blur(16px)',
    'font:12px/1.4 "JetBrains Mono",monospace',
    'box-shadow:0 18px 48px rgba(0,0,0,0.45)',
  ].join(';');

  const specs = [
    ['ORB_OCULAR_BULGE', 0.0, 1.0, 0.01],
    ['ORB_REFRACTION', 0.0, 1.0, 0.01],
    ['ORB_BEVEL_WIDTH', 0.15, 0.8, 0.01],
    ['ORB_RIM_FOLD_WIDTH', 0.05, 0.45, 0.01],
    ['ORB_EDGE_REFRACTION', 0.0, 0.8, 0.01],
    ['ORB_CURSOR_EFFECT', 0.0, 1.5, 0.02],
    ['vignetteDarkness', 0.2, 1.6, 0.02],
    ['bokehStrength', 0.3, 2.0, 0.02],
  ];

  wrap.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:6px;">
        <strong style="font-size:11px;letter-spacing:0.08em;color:#7cc4ff;">GENIE OPTICS</strong>
        <span style="font-size:9.5px;padding:2px 6px;border-radius:99px;background:rgba(124,196,255,0.16);color:#7cc4ff;">${engineLabel}</span>
      </div>
      <button id="gdtCollapse" type="button" style="background:none;border:1px solid rgba(255,255,255,0.2);color:#fff;border-radius:99px;padding:2px 8px;cursor:pointer;font:inherit;">–</button>
    </div>
    <div id="gdtBody" style="display:grid;gap:8px;"></div>
  `;

  const body = wrap.querySelector('#gdtBody');
  const inputs = {};

  specs.forEach(([key, min, max, step]) => {
    const row = document.createElement('label');
    row.style.cssText = 'display:grid;gap:3px;';
    row.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:10.5px;">
        <span>${key}</span>
        <span data-val style="color:#7cc4ff;">${config[key].toFixed(2)}</span>
      </div>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${config[key]}" style="width:100%;accent-color:#7cc4ff;">
    `;
    const input = row.querySelector('input');
    const valSpan = row.querySelector('[data-val]');
    input.addEventListener('input', () => {
      config[key] = parseFloat(input.value);
      valSpan.textContent = config[key].toFixed(2);
      onChange();
    });
    inputs[key] = { input, valSpan };
    body.appendChild(row);
  });

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;';
  actions.innerHTML = `
    <button id="gdtWave" type="button" style="flex:1;padding:6px 8px;border-radius:8px;border:1px solid rgba(124,196,255,0.4);background:rgba(124,196,255,0.14);color:#fff;cursor:pointer;font:inherit;">Wave</button>
    <button id="gdtCopy" type="button" style="flex:1;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#fff;cursor:pointer;font:inherit;">Copy</button>
    <button id="gdtReset" type="button" style="padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#fff;cursor:pointer;font:inherit;">Reset</button>
  `;
  body.appendChild(actions);

  actions.querySelector('#gdtWave').addEventListener('click', onWave);
  actions.querySelector('#gdtCopy').addEventListener('click', (e) => {
    navigator.clipboard?.writeText(JSON.stringify(config, null, 2)).catch(() => {});
    e.target.textContent = 'Copied!';
    setTimeout(() => (e.target.textContent = 'Copy'), 1400);
  });
  actions.querySelector('#gdtReset').addEventListener('click', () => {
    onReset();
    specs.forEach(([key]) => {
      inputs[key].input.value = config[key];
      inputs[key].valSpan.textContent = config[key].toFixed(2);
    });
  });

  const collapseBtn = wrap.querySelector('#gdtCollapse');
  collapseBtn.addEventListener('click', () => {
    const hidden = body.style.display === 'none';
    body.style.display = hidden ? 'grid' : 'none';
    collapseBtn.textContent = hidden ? '–' : '+';
  });

  document.body.appendChild(wrap);
  return wrap;
}
