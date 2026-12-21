function scanCanopyWeather(images, width, height, artDepth, flexibility, collectTips = false, maxOutlets = 5) {
  const scale = 3;
  const probe = document.createElement('canvas');
  probe.width = Math.ceil(width / scale);
  probe.height = Math.ceil(height / scale);
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  const { width: w, height: h } = probe;
  const layers = images.map((img) => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  });
  const alpha = (data, x, y) => data[(y * w + x) * 4 + 3];
  const tips = new Map();
  for (let layer = 0; collectTips && layer < layers.length; layer++) {
    const pixels = layers[layer];
    for (let y = 5; y < Math.min(h - 5, artDepth / scale); y++) {
      for (let x = 4; x < w - 4; x++) {
        const index = (y * w + x) * 4;
        const [red, green, blue, opacity] = pixels.subarray(index, index + 4);
        if (opacity < 143 || Math.max(red, green) - blue < 23) continue;
        // Ignore edges buried by a higher layer, but allow painted gaps.
        if (layers.slice(layer + 1).some((front) => alpha(front, x, y) > 75)) continue;
        if (alpha(pixels, x, y + 2) < 48 && flexibility(x / w, y / h, layer) >= .72) {
          const openness = 1 - Math.max(alpha(pixels, x - 2, y + 3), alpha(pixels, x + 2, y + 3)) / 255;
          // Keep release points on the exposed underside of a whole spray.
          // A lobe hidden above the next leaf is not a separate outlet.
          let clearBelow = true;
          for (let fall = 3; fall < 17 && y + fall < h; fall += 3) {
            if (layers.some(data => alpha(data, x, y + fall) > 75)) {
              clearBelow = false;
              break;
            }
          }
          if (!clearBelow) continue;
          const score = openness * 1.35 + opacity / 255 + y / h * .52 + layer * .06;
          const key = Math.floor(x / 50) + ':' + Math.floor(y / 35);
          if (score > (tips.get(key)?.score ?? 0)) {
            tips.set(key, { px: (x + .5) / w * width, py: (y + 1.16) / h * height, layer, score });
          }
        }

      }
    }
  }

  function hit(u, v) {
    const x = Math.round(u * w);
    const y = Math.round(v * h);
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return false;
    return layers.some((data, layer) => alpha(data, x, y) > 85 && flexibility(u, v, layer) > .48);
  }

  const outlets = [];
  const ranked = [...tips.values()].sort((a, b) => b.score - a.score);
  const zones = maxOutlets > 5
    ? [[.08,.19],[.19,.29],[.29,.39],[.39,.48],[.48,.57],[.57,.66],[.66,.75],[.75,.83],[.83,.90],[.90,.97]]
    : [[.08,.29],[.29,.45],[.45,.61],[.61,.84],[.84,.97]];
  const minDist = maxOutlets > 5 ? 92 : 170;
  for (const [left, right] of zones) {
    const site = ranked.find(point => point.px >= left * width && point.px < right * width &&
      outlets.every(other => Math.hypot(other.px - point.px, other.py - point.py) > minDist));
    if (site) outlets.push(site);
  }
  outlets.sort((a, b) => b.score - a.score);
  return { tips: outlets, hit };
}

const rainTestDuration = 13;
const rainSeekWindow = 180;
const snowTestDuration = 21;

// Legacy finite 13s rain envelope (kept for rainLegacy comparison mode).
function rainfallAt(time) {
  return smooth(time / 1.35) * (1 - smooth((time - 8.6) / 2.8));
}

function rainSupply(time) {
  const ramp = 1.35;
  const taper = 2.8;
  const rise = clamp(time / ramp);
  const fall = clamp((time - 8.6) / taper);
  return ramp * (rise ** 3 - .5 * rise ** 4) + clamp(time - ramp, 0, 8.6 - ramp)
    + taper * (fall - fall ** 3 + .5 * fall ** 4);
}

function rainTime(supply) {
  let min = 0;
  let max = rainTestDuration;
  for (let i = 0; i < 16; i++) {
    const middle = (min + max) / 2;
    if (rainSupply(middle) < supply) min = middle;
    else max = middle;
  }
  return (min + max) / 2;
}

// Slow, natural continuous rain evolution (~90–230s organic waves) breathing
// gradually between 微雨 (~0.24), 小雨 (~0.44), 中雨 (~0.62), and 大雨 (~0.94).
// Initial phase starts around pleasant 小雨/中雨 (~0.56) and drifts organically over minutes.
function continuousRainfallAt(time, seed = 0) {
  if (time <= 0) return 0;
  const enter = smooth(time / 2.2);
  const s = (seed % 1) * .9 - .45;
  const wave = .55
    + .21 * Math.sin(time * .044 + s + .15)
    + .15 * Math.sin(time * .027 + s * 1.3 + .42)
    + .08 * Math.sin(time * .068 - s * .8 - .25);
  return enter * clamp(wave, .20, 1);
}

// Exact analytical integral of the slow rain curve so droplet accumulation scales
// naturally with rainfall volume (sparse slow drips in 微雨, steady frequent drips in 大雨).
function continuousRainSupply(time, seed = 0) {
  if (time <= 0) return 0;
  const s = (seed % 1) * .9 - .45;
  const p1 = s + .15;
  const p2 = s * 1.3 + .42;
  const p3 = -s * .8 - .25;
  const integral = .55 * time
    - (.21 / .044) * (Math.cos(time * .044 + p1) - Math.cos(p1))
    - (.15 / .027) * (Math.cos(time * .027 + p2) - Math.cos(p2))
    - (.08 / .068) * (Math.cos(time * .068 + p3) - Math.cos(p3));
  return Math.max(0, integral * (1 - .42 * Math.exp(-time * .75)));
}

function continuousRainTime(targetSupply, seed, hintTime) {
  let lo = Math.max(0, hintTime - 18);
  let hi = hintTime;
  while (lo > 0 && continuousRainSupply(lo, seed) > targetSupply) {
    hi = lo;
    lo = Math.max(0, lo - 18);
  }
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * .5;
    if (continuousRainSupply(mid, seed) < targetSupply) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * .5;
}

const snowSeekWindow = 180;

// Slow, unhurried continuous winter snowfall (~110–250s waves) breathing
// between 小雪 (~0.24), 瑞雪 (~0.56), and 风雪渐紧 (~0.94).
function continuousSnowfallAt(time, seed = 0) {
  if (time <= 0) return 0;
  const enter = smooth(time / 2.6);
  const s = (seed % 1) * .9 - .45;
  const wave = .54
    + .22 * Math.sin(time * .038 + s + .20)
    + .15 * Math.sin(time * .023 + s * 1.3 + .48)
    + .08 * Math.sin(time * .061 - s * .8 - .22);
  return enter * clamp(wave, .20, 1);
}

function continuousSnowSupply(time, seed = 0) {
  if (time <= 0) return 0;
  const s = (seed % 1) * .9 - .45;
  const p1 = s + .20;
  const p2 = s * 1.3 + .48;
  const p3 = -s * .8 - .22;
  const integral = .54 * time
    - (.22 / .038) * (Math.cos(time * .038 + p1) - Math.cos(p1))
    - (.15 / .023) * (Math.cos(time * .023 + p2) - Math.cos(p2))
    - (.08 / .061) * (Math.cos(time * .061 + p3) - Math.cos(p3));
  return Math.max(0, integral * (1 - .45 * Math.exp(-time * .65)));
}

// Physical snow cover accumulating gradually from light early frost (0.16)
// along upper bark ridges to full lush初雪 snow cushions (1.0) over ~55–65s.
function snowCoverAt(time, seed = 0) {
  if (time <= 0) return .16;
  const supply = continuousSnowSupply(time, seed);
  return clamp(.16 + .84 * (1 - Math.exp(-supply * .058)), .16, 1);
}

// Hybrid WebGL watercolor rain-mist renderer:
// Cycles 3 phase-offset, gently UV-warped layers of the hand-painted watercolor wash
// texture (wash.png) with per-cycle randomized pose + subtle diagonal rain-curtain veil
// + wet-foliage warm color bleed + IGN dithering (zero 8-bit banding, zero Perlin curds,
// zero rigid single-plate repetition).
const WASH_VS = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos.x * 2.0 - 1.0, 1.0 - a_pos.y * 2.0, 0.0, 1.0);
}`;

const WASH_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;   // hand-painted watercolor wash plate (wash.png)
uniform float u_hasTex;
uniform vec4 u_canopy;     // x, y, w, h of canopy in normalized wash-canvas UV
uniform float u_rail;      // normalized x of left sidebar edge
uniform float u_aspect;    // wash canvas width / height
uniform float u_time;
uniform float u_seed;      // per-session random layout seed
uniform float u_flow;      // live shower intensity 0..1
uniform float u_wind;      // current rain/winter breeze bend
uniform float u_dark;      // 1.0 dark theme, 0.0 light theme
uniform float u_snow;      // 1.0 winter frost-haze sky, 0.0 rain-mist sky
uniform float u_dusk;      // 1.0 autumn sunset twilight sky wash
uniform float u_night;     // 1.0 moonlit indigo night sky wash
uniform vec4 u_wakes[8];   // (uvX, uvY, strength, radius)
uniform vec2 u_wakeDir[8]; // (dirX, dirY) gentle air draft

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float snoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float lobe(vec2 p, vec2 c, vec2 r, float angle) {
  vec2 d = p - c;
  float cs = cos(angle), sn = sin(angle);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) / r;
  float k = clamp(1.0 - length(q), 0.0, 1.0);
  return k * k * (3.0 - 2.0 * k);
}

// Sample the hand-painted watercolor wash texture with soft optical defocus on dark theme
// so sharp subtractive backrun lines become velvety twilight mist instead of chalky lines.
vec4 sampleWatercolor(vec2 uv, float softness) {
  if (uv.x <= 0.01 || uv.x >= 0.99 || uv.y <= 0.01 || uv.y >= 0.99) return vec4(0.0);
  float edgeFade = smoothstep(0.01, 0.10, uv.x) * smoothstep(0.99, 0.90, uv.x)
    * smoothstep(0.01, 0.10, uv.y) * smoothstep(0.99, 0.90, uv.y);
  vec4 c0 = texture2D(u_tex, uv);
  if (softness < 0.001) return c0 * edgeFade;
  vec2 ox = vec2(softness, softness * 0.6);
  vec2 oy = vec2(-softness * 0.6, softness);
  vec4 acc = c0 * 0.36
    + texture2D(u_tex, clamp(uv + ox, 0.005, 0.995)) * 0.16
    + texture2D(u_tex, clamp(uv - ox, 0.005, 0.995)) * 0.16
    + texture2D(u_tex, clamp(uv + oy, 0.005, 0.995)) * 0.16
    + texture2D(u_tex, clamp(uv - oy, 0.005, 0.995)) * 0.16;
  return acc * edgeFade;
}

// Evaluate one endless cyclic drifting watercolor brush wash layer.
// Returns vec2(alphaCoverage, celadonToIndigoHue).
vec2 evalWashCycle(vec2 c, vec2 warp, float slotOffset, float rate, vec2 anchorCenter, vec2 baseScale, float softness) {
  float rawPhase = u_time * rate + slotOffset + u_seed * 0.37;
  float cycleId = floor(rawPhase);
  float ph = fract(rawPhase);
  // Smooth bell envelope: sin^2(pi * ph) sums to 1.5 across 3 staggered layers (zero flicker!).
  float bell = sin(ph * 3.14159265);
  bell *= bell;

  float r1 = hash(vec2(cycleId, slotOffset * 19.3 + u_seed));
  float r2 = hash(vec2(cycleId + 7.1, slotOffset * 31.7));
  float r3 = hash(vec2(cycleId + 13.7, slotOffset * 47.1));

  // Gentle slow drift along the rain wind across the layer's ~45s life.
  vec2 drift = vec2(-0.22 - u_wind * 0.35, 0.07) * (ph - 0.45);
  vec2 center = anchorCenter + vec2((r1 - 0.5) * 0.28, (r2 - 0.5) * 0.14) + drift;
  float angle = (r3 - 0.5) * 0.34 - 0.06;
  vec2 scale = baseScale * (0.94 + 0.18 * r2) * (0.96 + 0.10 * ph);

  vec2 d = (c - center + warp) / scale;
  float cs = cos(angle), sn = sin(angle);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
  // Flip horizontally on half the cycles for extra brushstroke variety.
  if (r1 > 0.52) q.x = -q.x;
  vec2 tuv = q + vec2(0.52, 0.50);

  vec4 tex = sampleWatercolor(tuv, softness);
  // Recover unpremultiplied blue-vs-red coolness hint from wash.png pigment.
  float hue = tex.a > 0.02 ? clamp((tex.b - tex.r) * 3.2 + 0.45, 0.0, 1.0) : 0.5;
  return vec2(tex.a * bell, hue);
}

void main() {
  float workX = (v_uv.x - u_rail) / max(1.0 - u_rail, 0.001);
  if (workX <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float spanAspect = max(u_aspect * (1.0 - u_rail), 1.4);
  vec2 p = vec2(workX * spanAspect, v_uv.y);
  float t = u_time * 0.024;
  vec2 seedOff = vec2(u_seed * 5.17, u_seed * 3.41);

  // Soft volumetric fog clearing when cursor drifts through the mist (no ripple distortion).
  vec2 fogDraft = vec2(0.0);
  float fogThin = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 wk = u_wakes[i];
    if (wk.z <= 0.004) continue;
    vec2 wPos = vec2((wk.x - u_rail) / max(1.0 - u_rail, 0.001) * spanAspect, wk.y);
    vec2 d = p - wPos;
    float r = max(wk.w, 0.18);
    float dist2 = dot(d, d) / (r * r);
    if (dist2 > 5.0) continue;
    float softG = exp(-dist2 * 0.75) * wk.z;
    fogDraft += u_wakeDir[i] * (0.045 * softG);
    fogThin = clamp(fogThin + softG * 0.54, 0.0, 0.72);
  }

  vec2 pf = p - fogDraft;
  vec2 c = (v_uv - u_canopy.xy) / max(u_canopy.zw, vec2(0.001));
  c -= vec2(fogDraft.x / max(u_canopy.z * spanAspect, 0.2), fogDraft.y / max(u_canopy.w, 0.2)) * 0.65;

  float leftSafety = smoothstep(0.02, 0.24, workX);
  float bottomSafety = smoothstep(0.96, 0.30, v_uv.y);
  float rightSafety = smoothstep(1.02, 0.94, v_uv.x);
  float safety = leftSafety * bottomSafety * rightSafety;
  if (safety < 0.003) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Gentle large-scale fluid breathing so the painted brushstrokes subtly flex in humid air.
  vec2 fluidWarp = vec2(
    snoise(pf * 1.15 + vec2(-t * 0.45, t * 0.18) + seedOff) - 0.5,
    snoise(pf * 1.15 + vec2(3.7, 7.1) + vec2(-t * 0.35, -t * 0.22)) - 0.5
  ) * 0.075;

  // 1. Three staggered, slowly drifting hand-painted watercolor brush layers:
  //    - Layer A cradles the main upper-right / center maple canopy
  //    - Layer B drifts further out across the left-upper sky beyond the gold tips
  //    - Layer C trails softly along the lower-right / mid canopy gaps
  float softness = mix(0.003, 0.011, u_dark);
  float brushSum = 0.0;
  float hueAcc = 0.5;
  if (u_hasTex > 0.5) {
    vec2 wA = evalWashCycle(c, fluidWarp, 0.000, 0.019, vec2(0.56, 0.44), vec2(1.18, 1.06), softness);
    vec2 wB = evalWashCycle(c, fluidWarp * 1.15, 0.333, 0.016, vec2(0.16, 0.38), vec2(1.26, 0.96), softness * 1.2);
    vec2 wC = evalWashCycle(c, -fluidWarp * 0.85, 0.667, 0.022, vec2(0.66, 0.56), vec2(1.04, 0.98), softness);
    brushSum = wA.x * 0.92 + wB.x * 0.72 + wC.x * 0.80;
    float wTot = max(wA.x + wB.x + wC.x, 0.001);
    hueAcc = (wA.y * wA.x + wB.y * wB.x + wC.y * wC.x) / wTot;
  } else {
    brushSum = lobe(c, vec2(0.54, 0.44), vec2(0.68, 0.56), -0.24) * 0.55;
  }
  // On dark theme, compress bright backrun peaks slightly so clouds read as soft rain-vapor.
  float paintedMist = mix(
    clamp(brushSum * 1.15, 0.0, 1.0),
    pow(clamp(brushSum * 1.02, 0.0, 1.0), 0.88) * 0.90,
    u_dark
  );

  // 2. Quiet wet-paper window sky undertone + diagonal slanted rain-curtain veils (rain only).
  float windowBase = lobe(vec2(workX, v_uv.y), vec2(0.76, 0.22), vec2(0.68, 0.68), -0.16);
  float slantX = pf.x + pf.y * 0.11 * spanAspect;
  float curtain = snoise(vec2(slantX * 2.3 + t * 0.85 + u_wind * 0.8, pf.y * 0.42 - t * 1.05) + seedOff * 2.1);
  float rainVeil = (1.0 - u_snow) * (1.0 - u_dusk) * (1.0 - u_night) * smoothstep(0.35, 0.85, curtain) * windowBase * (0.20 + 0.80 * u_flow);

  float showerSwell = 0.74 + 0.36 * u_flow;
  float rawAlpha = safety * (paintedMist * 0.76 + windowBase * mix(0.18, 0.26, u_snow) + rainVeil * 0.18) * showerSwell;
  rawAlpha *= (1.0 - fogThin);

  // 3. Subtle wet-on-wet warm maple pigment bleed right behind the dense foliage core.
  float leafBleed = lobe(c, vec2(0.60, 0.42), vec2(0.40, 0.34), -0.28) * 0.38
    + lobe(c, vec2(0.28, 0.46), vec2(0.26, 0.22), -0.18) * 0.22;

  // Color harmony (Rain vs Winter Frost-Mist):
  vec3 darkCeladon = mix(vec3(0.34, 0.44, 0.53), vec3(0.35, 0.44, 0.57), u_snow);
  vec3 darkIndigo  = mix(vec3(0.38, 0.49, 0.63), vec3(0.43, 0.53, 0.68), u_snow);
  vec3 darkWarm    = mix(vec3(0.47, 0.35, 0.37), vec3(0.44, 0.36, 0.41), u_snow);
  vec3 colDark = mix(darkCeladon, darkIndigo, clamp(hueAcc * 0.75 + rainVeil * 0.35, 0.0, 1.0));
  colDark = mix(colDark, darkWarm, clamp(leafBleed * mix(0.40, 0.26, u_snow), 0.0, 0.22));

  // On Light Winter Paper (#eaf0f5), a cool Kawase-Hasui cerulean-slate winter sky wash
  // in the upper-right window corner lets white snowflakes and snow ridges glow clearly.
  vec3 lightCeladon = mix(vec3(0.46, 0.57, 0.62), vec3(0.50, 0.62, 0.75), u_snow);
  vec3 lightIndigo  = mix(vec3(0.31, 0.42, 0.56), vec3(0.38, 0.51, 0.66), u_snow);
  vec3 lightWarm    = mix(vec3(0.62, 0.45, 0.42), vec3(0.58, 0.48, 0.50), u_snow);
  vec3 colLight = mix(lightCeladon, lightIndigo, clamp(hueAcc * 0.80 + workX * 0.25, 0.0, 1.0));
  colLight = mix(colLight, lightWarm, clamp(leafBleed * mix(0.42, 0.24, u_snow), 0.0, 0.24));

  if (u_dusk > 0.5) {
    // Soft sunset watercolor wash from upper-left (apricot-gold -> rose-tea -> warm twilight)
    float horizon = lobe(vec2(workX, v_uv.y), vec2(0.34, 0.24), vec2(0.56, 0.50), 0.10);
    float duskGrad = clamp(horizon * 1.12 + (1.0 - workX) * 0.24 + (1.0 - v_uv.y) * 0.16, 0.0, 1.0);
    vec3 duskViolet = mix(vec3(0.76, 0.59, 0.54), vec3(0.36, 0.27, 0.44), u_dark);
    vec3 duskRose   = mix(vec3(0.86, 0.58, 0.50), vec3(0.74, 0.42, 0.45), u_dark);
    vec3 duskGold   = mix(vec3(0.96, 0.68, 0.44), vec3(0.96, 0.65, 0.40), u_dark);
    vec3 duskCol = mix(duskViolet, duskRose, smoothstep(0.15, 0.64, duskGrad));
    duskCol = mix(duskCol, duskGold, smoothstep(0.54, 1.0, duskGrad));
    colDark = duskCol;
    colLight = duskCol;
    rawAlpha = safety * (paintedMist * 0.72 + horizon * 0.34 + windowBase * 0.14) * (1.0 - fogThin);
  } else if (u_night > 0.5) {
    // Moonlit halo bloom from upper-left (pale celadon-silver -> Prussian-indigo mist)
    float moonHalo = lobe(vec2(workX, v_uv.y), vec2(0.24, 0.18), vec2(0.60, 0.68), 0.22);
    vec3 nightDeep = vec3(0.18, 0.27, 0.44);
    vec3 nightMid  = vec3(0.30, 0.43, 0.64);
    vec3 nightGlow = vec3(0.58, 0.73, 0.90);
    vec3 nightCol = mix(nightDeep, nightMid, clamp(hueAcc * 0.7 + moonHalo * 0.45, 0.0, 1.0));
    nightCol = mix(nightCol, nightGlow, smoothstep(0.42, 0.95, moonHalo));
    colDark = nightCol;
    colLight = nightCol;
    rawAlpha = safety * (paintedMist * 0.70 + moonHalo * 0.32 + windowBase * 0.14) * (1.0 - fogThin);
  }

  vec3 rgb = mix(colLight, colDark, u_dark);
  float themeGain = mix(mix(0.36, 0.34, u_snow), mix(0.47, 0.38, u_snow), u_dark);
  themeGain = mix(themeGain, mix(0.40, 0.52, u_dark), u_dusk);
  themeGain = mix(themeGain, 0.46, u_night);
  float alpha = clamp(rawAlpha * themeGain, 0.0, 0.50);

  // Interleaved Gradient Noise (IGN) dithering completely eliminates 8-bit concentric banding.
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  alpha = clamp(alpha + ign * (1.8 / 255.0) * step(0.002, alpha), 0.0, 1.0);
  vec3 outRgb = clamp(rgb * alpha + ign * (1.5 / 255.0) * step(0.002, alpha), 0.0, alpha);

  gl_FragColor = vec4(outRgb, alpha);
}`;

function createProceduralWashGL() {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  try {
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, WASH_VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, WASH_FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const U = {};
    for (const name of ['u_tex', 'u_hasTex', 'u_canopy', 'u_rail', 'u_aspect', 'u_time', 'u_seed',
      'u_flow', 'u_wind', 'u_dark', 'u_snow', 'u_dusk', 'u_night', 'u_wakes[0]', 'u_wakeDir[0]']) {
      U[name] = gl.getUniformLocation(prog, name);
    }
    return { surface, gl, prog, tex, uploadedImage: null, U };
  } catch (error) {
    console.warn('Procedural ink wash WebGL unavailable, falling back to plate', error);
    return null;
  }
}

function createRainWash(canvas) {
  const ctx = canvas.getContext('2d');
  const procedural = createProceduralWashGL();
  let previousKey = '';
  const maxWakes = 8;
  const wakes = [];
  const wakeData = new Float32Array(maxWakes * 4);
  const wakeDirData = new Float32Array(maxWakes * 2);
  let lastPointer = null;
  let lastStepTime = 0;

  function washHeightFor(scene) {
    return Math.round(scene.height + Math.min(130, innerHeight * .15));
  }

  function stepWakes(now) {
    if (!wakes.length) { lastStepTime = now; return false; }
    const dt = lastStepTime ? clamp((now - lastStepTime) / 1000, 0, .06) : 1 / 60;
    lastStepTime = now;
    for (let i = wakes.length - 1; i >= 0; i--) {
      const wk = wakes[i];
      wk.age += dt;
      // Gently drift each fog-clearing pocket along the soft breeze as it diffuses closed.
      wk.x += (wk.vx * .09 - .008) * dt * Math.exp(-wk.age * .9);
      wk.y += wk.vy * .09 * dt * Math.exp(-wk.age * .9);
      if (wk.age >= 5.2) wakes.splice(i, 1);
    }
    return wakes.length > 0;
  }

  function pointerMove(clientX, clientY, now, scene) {
    if (!scene || !procedural) return false;
    const wh = washHeightFor(scene);
    if (clientY < 0 || clientY > wh + 24) {
      lastPointer = null;
      return false;
    }
    const prev = lastPointer;
    lastPointer = { x: clientX, y: clientY, t: now };
    if (!prev) return false;
    const dx = clientX - prev.x;
    const dy = clientY - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return false;
    const dt = Math.max(.016, (now - prev.t) / 1000);
    const speed = clamp(dist / dt / 820, .15, 1.0);
    const ux = clientX / Math.max(1, scene.width);
    const uy = clientY / Math.max(1, wh);
    const nx = dx / dist;
    const ny = dy / dist;
    const recent = wakes[wakes.length - 1];
    if (recent && recent.age < .14 && Math.hypot((recent.x - ux) * scene.width, (recent.y - uy) * wh) < 52) {
      recent.x = recent.x * .4 + ux * .6;
      recent.y = recent.y * .4 + uy * .6;
      recent.vx = recent.vx * .65 + nx * speed * .35;
      recent.vy = recent.vy * .65 + ny * speed * .35;
      recent.power = Math.min(.92, Math.max(recent.power, .36 + speed * .44));
      recent.age = Math.min(recent.age, .06);
    } else {
      if (wakes.length >= maxWakes) wakes.shift();
      wakes.push({
        x: ux, y: uy,
        vx: nx * speed, vy: ny * speed,
        power: clamp(.32 + speed * .46, .30, .88),
        age: 0,
      });
    }
    lastStepTime = now;
    return true;
  }

  function clearWakes() {
    wakes.length = 0;
    lastPointer = null;
  }

  function paint(image, scene, dark, opts = {}) {
    const { mode = 'calm', elapsed = 0, active = false, wind = 0, seed = 0, flow = .5 } = opts;
    const isProcedural = (mode === 'rain' || mode === 'snow' || mode === 'dusk' || mode === 'night') && Boolean(procedural);
    const isLegacy = mode === 'rainLegacy' || (mode === 'rain' && !procedural);
    const show = isProcedural || (isLegacy && Boolean(image));
    const now = performance.now();
    const hasWakes = isProcedural ? stepWakes(now) : false;
    const phase = isProcedural
      ? (active || hasWakes ? Math.round((elapsed * 30) + (hasWakes ? now * .06 : 0)) : -1)
      : 0;
    const key = show
      ? `${mode}:${dark ? 1 : 0}:${scene.width}x${scene.height}:${scene.x.toFixed(1)}:${phase}:${seed.toFixed(2)}:${image ? 1 : 0}`
      : 'empty';
    if (key === previousKey) return;
    previousKey = key;

    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!show) return;

    const { width, height, dpr, x, w, depth } = scene;
    const wh = isProcedural ? washHeightFor(scene) : height;
    const cw = Math.round(width * dpr);
    const ch = Math.round(wh * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.style.height = wh + 'px';
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (isProcedural) {
      const { surface, gl, prog, tex, U } = procedural;
      if (image && image.naturalWidth && procedural.uploadedImage !== image) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        procedural.uploadedImage = image;
      }
      const hasTex = Boolean(procedural.uploadedImage);
      const gw = Math.max(420, Math.min(1100, Math.round(width * .82)));
      const gh = Math.max(160, Math.round(gw * wh / Math.max(1, width)));
      if (surface.width !== gw || surface.height !== gh) {
        surface.width = gw;
        surface.height = gh;
      }
      wakeData.fill(0);
      wakeDirData.fill(0);
      for (let i = 0; i < wakes.length; i++) {
        const wk = wakes[i];
        const fade = smooth(wk.age / .22) * (1 - smooth((wk.age - .30) / 4.9));
        const radius = .23 + wk.age * .052;
        wakeData[i * 4] = wk.x;
        wakeData[i * 4 + 1] = wk.y;
        wakeData[i * 4 + 2] = wk.power * fade;
        wakeData[i * 4 + 3] = radius;
        wakeDirData[i * 2] = wk.vx;
        wakeDirData[i * 2 + 1] = wk.vy;
      }
      const rail = document.querySelector('.rail');
      const railEdge = rail ? rail.getBoundingClientRect().right / Math.max(1, width) : 0;

      gl.viewport(0, 0, gw, gh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(U.u_tex, 0);
      gl.uniform1f(U.u_hasTex, hasTex ? 1 : 0);
      gl.uniform4f(U.u_canopy, x / width, 0, w / width, depth / wh);
      gl.uniform1f(U.u_rail, railEdge);
      gl.uniform1f(U.u_aspect, width / Math.max(1, wh));
      gl.uniform1f(U.u_time, 2.5 + elapsed);
      gl.uniform1f(U.u_seed, seed);
      gl.uniform1f(U.u_flow, flow);
      gl.uniform1f(U.u_wind, wind);
      gl.uniform1f(U.u_dark, dark ? 1 : 0);
      gl.uniform1f(U.u_snow, mode === 'snow' ? 1 : 0);
      gl.uniform1f(U.u_dusk, mode === 'dusk' ? 1 : 0);
      gl.uniform1f(U.u_night, mode === 'night' ? 1 : 0);
      gl.uniform4fv(U['u_wakes[0]'], wakeData);
      gl.uniform2fv(U['u_wakeDir[0]'], wakeDirData);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(surface, 0, 0, width, wh);
      return;
    }

    // Legacy static wash plate (and non-WebGL fallback).
    ctx.globalAlpha = dark ? .16 : .19;
    ctx.filter = dark ? 'brightness(1.26)' : 'none';
    ctx.drawImage(image, x - w * .09, 0, w * 1.11, depth * 1.05);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
  }

  return {
    paint,
    pointerMove,
    clearWakes,
    get hasWakes() { return wakes.length > 0; },
  };
}

function createCanopyWeather(canvas, sites, legacy = false, onDripEvent = null, cadenceScale = 1) {
  const ctx = canvas.getContext('2d');
  let drawn = false;
  const pots = sites.tips.map((site, i) => {
    const start = (.45 + (i * 1.15) % 3.60) * cadenceScale;
    // More exposed top-ranked tips fill slightly faster; secondary tips join as rain intensifies.
    const capacity = legacy
      ? (3.55 + (i * .59) % 1.65)
      : (2.35 + (i * .47) % 1.25 + i * .16) * cadenceScale;
    const threshold = legacy ? 0 : Math.max(0, (i - 2) * .095);
    const releases = [];
    if (legacy) {
      for (let supply = start + capacity; supply < rainSupply(rainTestDuration) - .06; supply += capacity) {
        releases.push(rainTime(supply));
      }
    }
    return { site, start, capacity, threshold, releases, lastCycle: -1 };
  });

  // Deterministic near-plane rain threads: each drop has a CONSTANT terminal velocity
  // based purely on its size z (so rain NEVER reverses or warps when rainfall changes).
  // Heavier drops (higher z) fade in smoothly as rain intensifies from 微雨 → 大雨.
  const nearThreads = Array.from({ length: 40 }, (_, i) => {
    const z = ((i * .7548776662) % 1);
    const gate = Math.max(0, z * .78 + (i / 40) * .22 - .12);
    return {
      x: ((i * .6180339887 + .13) % 1),
      y: ((i * .3819660113 + .27) % 1),
      z,
      gate,
    };
  });
  const splashes = [];
  if (!legacy) {
    for (let i = 0; i < 56 && splashes.length < 18; i++) {
      const u = .14 + ((i * .6180339887) % 1) * .80;
      const v = .08 + ((i * .3247179572) % 1) * .72;
      if (!sites.hit(u, v)) continue;
      const layer = u < .38 && v < .44 ? 0 : (i % 3 === 0 ? 1 : 2);
      splashes.push({
        site: { px: u * 1618, py: v * 972, layer },
        offset: (splashes.length * .83 + .45) % 3.2,
        period: 2.30 + (splashes.length % 4) * .55,
        gate: .22 + (splashes.length / 18) * .56,
      });
    }
  }

  function paint(scene, { mode, elapsed, density, dark, reduced, position, seed = 0 }) {
    const active = !reduced && density > 0 && (mode === 'rain' || mode === 'rainLegacy');
    if (!active && !drawn) return;
    const { dpr, width, height } = scene;
    const weatherHeight = Math.ceil(height + Math.min(66, innerHeight * .065));
    const w = Math.round(width * dpr);
    const h = Math.round(weatherHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.style.height = weatherHeight + 'px';
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, weatherHeight);
    drawn = active;
    if (!active) return;
    rain(scene, elapsed, density, dark, height, weatherHeight, position, seed);
    ctx.globalAlpha = 1;
  }

  function rain(scene, time, density, dark, height, limit, position, seed) {
    const supply = legacy ? rainSupply(time) : continuousRainSupply(time, seed);
    const fall = legacy ? rainfallAt(time) : continuousRainfallAt(time, seed);
    const strength = legacy
      ? smooth(time / 1.2) * (1 - .6 * smooth((time - 10.4) / 2.6))
      : smooth(time / 1.8);
    ctx.lineCap = 'round';

    if (!legacy) {
      // 1. Near-plane rain threads: constant per-drop terminal fall speed (strictly downward!).
      // Rain intensity smoothly gates larger/denser drops in and out without accelerating existing drops.
      const { airLeft, airRight } = scene;
      const rail = document.querySelector('.rail');
      const railEdge = rail ? rail.getBoundingClientRect().right : 0;
      const left = Math.min(airLeft, railEdge + 36);
      const span = airRight - left;
      const maxThreads = Math.round(nearThreads.length * density);
      if (fall > .01 && maxThreads > 0) {
        const pigment = dark ? '186,208,234' : '66,88,116';
        for (let i = 0; i < maxThreads; i++) {
          const { x: sx, y: sy, z, gate } = nearThreads[i];
          const presence = smooth((fall - gate) / .22);
          if (presence < .01) continue;
          // Fixed terminal velocity per drop size z: smaller drizzle drops drift gentler, larger drops fall brisker.
          const vy = 235 + 205 * z;
          const spanH = height + 36;
          const yy = ((sy + time * vy / spanH) % 1) * spanH - 24;
          const xx = left + span * (((sx - .11 * yy / Math.max(1, span)) % 1 + 1) % 1);
          const fade = smooth((height - yy) / (height * .34)) * smooth((yy + 12) / (height * .14));
          const spread = smooth((xx - left) / Math.min(span * .20, 64)) *
            smooth((airRight - xx) / Math.min(span * .18, 57));
          const baseVis = dark ? (.20 + z * .26) : (.28 + z * .34);
          const alpha = presence * fade * spread * baseVis;
          if (alpha < .01) continue;
          const length = 12 + 24 * z;
          const endX = xx - length * .11;
          const endY = yy + length;
          const stroke = ctx.createLinearGradient(xx, yy, endX, endY);
          stroke.addColorStop(0, `rgba(${pigment},0)`);
          stroke.addColorStop(.44, `rgba(${pigment},${(alpha * .96).toFixed(3)})`);
          stroke.addColorStop(.78, `rgba(${pigment},${(alpha * .54).toFixed(3)})`);
          stroke.addColorStop(1, `rgba(${pigment},0)`);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = .44 + .48 * z;
          ctx.beginPath();
          ctx.moveTo(xx, yy);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
      }

      // 2. Subtle raindrop-on-leaf micro-mist ripples gated by rainfall intensity.
      if (fall > .24) {
        const mistRgb = dark ? '194,214,238' : '74,98,128';
        for (let i = 0; i < splashes.length; i++) {
          const item = splashes[i];
          const presence = smooth((fall - item.gate) / .20) * density;
          if (presence < .02 || time < item.offset) continue;
          const age = (time - item.offset) % item.period;
          if (age > .32) continue;
          const k = age / .32;
          const [x, y] = position(item.site, time, true);
          const alpha = presence * Math.sin(k * Math.PI) * (1 - k * .45) * (dark ? .26 : .28);
          const r = 1.2 + k * 4.0;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = `rgb(${mistRgb})`;
          ctx.lineWidth = .68 * (1 - k * .45);
          ctx.beginPath();
          ctx.ellipse(x, y, r, r * .58, -.15, 0, Math.PI * 2);
          ctx.stroke();
          if (k < .45) {
            ctx.globalAlpha = alpha * (1 - k / .45) * 1.1;
            ctx.fillStyle = dark ? '#dce9fa' : '#96b0ce';
            ctx.beginPath();
            ctx.arc(x, y - k * 1.3, .70 + (1 - k) * .42, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // 3. Hanging & detaching leaf-tip droplets: active tip count & fullness couple directly to rain volume.
    const count = Math.ceil(pots.length * (.35 + .65 * density));
    const liveLoads = onDripEvent ? [] : null;
    for (let i = 0; i < count; i++) {
      const pot = pots[i];
      const { site, start, capacity, threshold, releases } = pot;
      if (supply <= start) { pot.lastCycle = 0; continue; }
      const tipActive = legacy ? 1 : smooth((fall - threshold) / .22);
      if (tipActive < .02) continue;
      const filled = (supply - start) / capacity;
      const cycle = Math.floor(filled);
      const mass = filled - cycle;
      const dropScale = legacy ? 1 : (.82 + .32 * fall);
      if (onDripEvent) {
        if (pot.lastCycle >= 0 && cycle > pot.lastCycle) {
          onDripEvent({ type: 'release', site, power: dropScale });
        }
        pot.lastCycle = cycle;
        if (mass > .58 && strength > .01) {
          liveLoads.push({ site, load: clamp((mass - .58) / .42, 0, 1) * tipActive });
        }
      }
      let previousRelease = NaN;
      if (legacy) {
        previousRelease = releases.findLast(release => release <= time);
      } else if (cycle >= 1) {
        previousRelease = continuousRainTime(start + cycle * capacity, seed, time);
      }
      if (mass > .44 && strength > .01) {
        const [x, y] = position(site, time, true);
        const radius = Math.cbrt((mass - .44) / .56) * dropScale;
        const stretch = smooth((mass - .65) / .35);
        const rx = (legacy ? .35 : .40) + radius * (legacy ? .59 : .64);
        const ry = (legacy ? .55 : .60) + radius * ((legacy ? 1.05 : 1.10) + stretch * (legacy ? .59 : .64));
        const cy = y + radius * (1.1 + stretch * .5);
        const dropAlpha = smooth((mass - .44) / .35) * ((legacy ? .24 : .32) + mass * (legacy ? .26 : .34)) * strength * tipActive;
        ctx.globalAlpha = dropAlpha;
        ctx.fillStyle = legacy ? (dark ? '#c4cbd7' : '#7489a4') : (dark ? '#b6cae2' : '#4f6b8c');
        ctx.beginPath();
        ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (!legacy) {
          ctx.globalAlpha = dropAlpha * (dark ? .76 : .62);
          ctx.fillStyle = dark ? '#ebf3ff' : '#dce8f6';
          ctx.beginPath();
          ctx.arc(x - rx * .24, cy - ry * .18, Math.max(.30, rx * .35), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const age = time - previousRelease;
      if (!Number.isFinite(age) || age < 0 || age > .76) continue;
      const [fromX, fromY] = position(site, previousRelease, false);
      const [beforeX, beforeY] = position(site, previousRelease - .045, false);
      const vx = clamp((fromX - beforeX) / .045, -19, 19);
      const vy = clamp((fromY - beforeY) / .045, -16, 24);
      const y = fromY + 2 + (9 + vy) * age + 182 * age * age;
      const x = fromX + vx * age - (4.7 + i % 4) * age * age;
      ctx.globalAlpha = (1 - smooth((y - height) / (limit - height))) * (1 - smooth((age - .34) / .42)) * strength * tipActive;
      ctx.strokeStyle = legacy ? (dark ? '#c4cbd7' : '#7489a4') : (dark ? '#c8daf0' : '#4e6a8b');
      ctx.lineWidth = legacy ? .85 : (.78 + .26 * fall);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - vx * .031, y - (2.4 + age * 9.5));
      ctx.stroke();
    }
    if (onDripEvent) onDripEvent({ type: 'loads', loads: liveLoads });
  }

  return { paint };
}

function createCanopySnow(canvas, sites) {
  const ctx = canvas.getContext('2d');
  let drawn = false;
  let lastFrameNow = 0;
  let nextGustPuffAt = 8;
  const puffs = [];

  // Pre-render soft watercolor snow-pearl & frost-puff stamps for silky 60fps Canvas2D blitting.
  function makeFlakeStamp(outerRgb, coreRgb) {
    const s = 32;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s * .5, s * .5, s * .04, s * .5, s * .5, s * .48);
    grad.addColorStop(0, `rgba(${coreRgb},1)`);
    grad.addColorStop(.38, `rgba(${coreRgb},.88)`);
    grad.addColorStop(.72, `rgba(${outerRgb},.34)`);
    grad.addColorStop(1, `rgba(${outerRgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    return c;
  }
  const stampDark  = makeFlakeStamp('198,216,240', '246,250,255');
  const stampLight = makeFlakeStamp('124,148,178', '255,255,255');

  // Near-plane snowflakes with constant per-flake terminal fall speed (strictly downward!).
  const nearFlakes = Array.from({ length: 44 }, (_, i) => {
    const z = ((i * .7548776662) % 1);
    const gate = Math.max(0, z * .68 + (i / 44) * .26 - .14);
    return {
      x: ((i * .6180339887 + .19) % 1),
      y: ((i * .3819660113 + .41) % 1),
      z,
      gate,
      phase: (i * 2.39996) % (Math.PI * 2),
      sway: .65 + ((i * .47) % .75),
    };
  });

  // Upper-canopy landing sites where individual flakes softly alight and melt into the snow ridge.
  const landings = [];
  for (let i = 0; i < 64 && landings.length < 16; i++) {
    const u = .12 + ((i * .6180339887) % 1) * .82;
    const v = .06 + ((i * .3247179572) % 1) * .58;
    if (!sites.hit(u, v)) continue;
    const layer = u < .38 && v < .44 ? 0 : (i % 3 === 0 ? 1 : 2);
    landings.push({
      site: { px: u * 1618, py: v * 972, layer },
      offset: (landings.length * .91 + .35) % 3.8,
      period: 2.9 + (landings.length % 4) * .65,
      gate: .20 + (landings.length / 16) * .52,
    });
  }

  function spawnBurst(originX, originY, vx, vy, power, cover) {
    const strength = power * (.28 + .72 * cover);
    if (strength < .08) return;
    const count = Math.round(8 + 14 * strength);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (12 + Math.random() * 44) * (.5 + .7 * strength);
      const isMist = i < count * .35;
      puffs.push({
        x: originX + (Math.random() - .5) * 28,
        y: originY + (Math.random() - .5) * 16,
        vx: vx * (.35 + Math.random() * .45) + Math.cos(ang) * spd - 8,
        vy: vy * (.25 + Math.random() * .35) + Math.sin(ang) * spd * .65 + (isMist ? 6 : 18),
        r: isMist ? (6.5 + Math.random() * 9.5) : (1.5 + Math.random() * 2.6),
        isMist,
        age: 0,
        life: isMist ? (1.15 + Math.random() * .75) : (1.85 + Math.random() * 1.25),
        phase: Math.random() * Math.PI * 2,
        alpha: isMist ? (.22 + .18 * strength) : (.58 + .34 * strength),
      });
    }
    if (puffs.length > 160) puffs.splice(0, puffs.length - 160);
  }

  function stepPuffs(dt, wind) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.life) { puffs.splice(i, 1); continue; }
      const drag = p.isMist ? 2.6 : 1.65;
      const targetVx = -14 - wind * 90 + Math.sin(p.age * 3.1 + p.phase) * (p.isMist ? 10 : 18);
      const targetVy = p.isMist ? 16 : (34 + p.r * 7);
      p.vx += (targetVx - p.vx) * Math.min(1, drag * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, drag * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.isMist) p.r += dt * 5.2;
    }
  }

  function paint(scene, { mode, elapsed, density, dark, reduced, position, seed = 0, cover = .5, wind = 0, bursts = null, playing = false }) {
    const active = !reduced && mode === 'snow' && (density > 0 || puffs.length > 0 || Boolean(bursts));
    if (!active && !drawn) return;
    const { dpr, width, height, x: cx, w: cw, h: ch } = scene;
    const weatherHeight = Math.ceil(height + Math.min(130, innerHeight * .14));
    const pw = Math.round(width * dpr);
    const ph = Math.round(weatherHeight * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.style.height = weatherHeight + 'px';
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, weatherHeight);
    drawn = active;
    if (!active) return;

    const now = performance.now();
    const dt = lastFrameNow ? clamp((now - lastFrameNow) / 1000, 1 / 120, .06) : 1 / 60;
    lastFrameNow = now;

    if (bursts) {
      for (const b of bursts) {
        spawnBurst(cx + b.u * cw, b.v * ch, b.vx, b.vy, b.power, cover);
      }
    }

    const fall = continuousSnowfallAt(elapsed, seed);
    // Occasional gentle wind-blown snow dust shaking off an outer snow-heavy bough.
    if (playing && cover > .58 && fall > .64 && elapsed > nextGustPuffAt) {
      nextGustPuffAt = elapsed + 7.5 + ((elapsed * 3.7) % 6.5);
      if (landings.length) {
        const pick = landings[Math.floor((elapsed * 7.3) % landings.length)];
        const [gx, gy] = position(pick.site, elapsed, true);
        spawnBurst(gx, gy, -24 - wind * 80, 8, .38, cover);
      }
    }
    if (elapsed < 1) nextGustPuffAt = 8;

    stepPuffs(dt, wind);

    const stamp = dark ? stampDark : stampLight;
    const { airLeft, airRight } = scene;
    const rail = document.querySelector('.rail');
    const railEdge = rail ? rail.getBoundingClientRect().right : 0;
    const left = Math.min(airLeft, railEdge + 32);
    const span = airRight - left;

    // 1. Near-plane drifting watercolor snowflakes (constant terminal fall velocity per flake).
    const maxFlakes = Math.round(nearFlakes.length * density);
    if (fall > .01 && maxFlakes > 0) {
      for (let i = 0; i < maxFlakes; i++) {
        const { x: sx, y: sy, z, gate, phase, sway } = nearFlakes[i];
        const presence = smooth((fall - gate) / .24);
        if (presence < .01) continue;
        const vy = 22 + 32 * z;
        const spanH = weatherHeight + 28;
        const yy = ((sy + elapsed * vy / spanH) % 1) * spanH - 16;
        const drift = -.045 * yy / Math.max(1, span) + Math.sin(elapsed * (1.05 + .55 * sway) + phase) * (.013 + z * .022);
        const xx = left + span * (((sx + drift) % 1 + 1) % 1);
        const fade = smooth((weatherHeight - yy) / (weatherHeight * .28)) * smooth((yy + 10) / (height * .14));
        const spread = smooth((xx - left) / Math.min(span * .20, 64)) *
          smooth((airRight - xx) / Math.min(span * .18, 57));
        const alpha = presence * fade * spread * (dark ? (.46 + z * .44) : (.62 + z * .34));
        if (alpha < .015) continue;
        const r = 1.6 + 3.0 * z;
        const tumble = .82 + .18 * Math.cos(elapsed * 2.3 + phase);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(xx, yy);
        ctx.rotate(Math.sin(elapsed * 1.4 + phase) * .35);
        ctx.scale(1, tumble);
        ctx.drawImage(stamp, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }

    // 2. Snowflakes softly alighting and melting into upper canopy ridges.
    if (fall > .18 && density > 0) {
      for (let i = 0; i < landings.length; i++) {
        const item = landings[i];
        const presence = smooth((fall - item.gate) / .22) * density;
        if (presence < .02 || elapsed < item.offset) continue;
        const age = (elapsed - item.offset) % item.period;
        if (age > .55) continue;
        const k = age / .55;
        const [lx, ly] = position(item.site, elapsed, true);
        const alpha = presence * smooth(k / .18) * (1 - smooth((k - .35) / .65)) * (dark ? .65 : .75);
        const r = (2.1 - k * .65);
        ctx.globalAlpha = alpha;
        ctx.drawImage(stamp, lx - r, ly - r - (1 - smooth(k / .25)) * 3.5, r * 2, r * 2);
      }
    }

    // 3. Interactive brushed-off snow powder & tumbling crystal puffs (拂枝落雪).
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const k = p.age / p.life;
      const env = smooth(k / .08) * (1 - smooth((k - .25) / .75));
      const fadeBottom = 1 - smooth((p.y - height * .92) / Math.max(24, weatherHeight - height * .92));
      const alpha = p.alpha * env * fadeBottom;
      if (alpha < .01) continue;
      ctx.globalAlpha = alpha;
      ctx.drawImage(stamp, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;
  }

  return {
    paint,
    clear() { puffs.length = 0; lastFrameNow = 0; },
    get hasPuffs() { return puffs.length > 0; },
  };
}
