// Per-twig clamped Euler-Bernoulli articulated engine for Qingzhu (bamboo).
// Partitions the single non-duplicated master painting (assets/bamboo/canopy.png
// plus aligned rain/snow variants) via assets/bamboo/twig-masks.png into:
//   ID 0    = rock-steady backbone (right stalk, main arch cane, lower stem, dense grove)
//   ID 1..11 = 11 individual bamboo twigs bending with exact clamped cantilever kinematics
// Zero duplicate leaves, zero ghosting, zero whole-tree Play-Doh jelly, zero hinge rattle.
const bambooSourceW = 1618, bambooSourceH = 972;

// Exact measured leaf rects [sx, sy, w, h, px, py] from assets/bamboo/atlas.png row 2.
const bambooAtlasLeaves = {
  leafRed:   [66, 909, 282, 294, 347, 916],
  leafGold:  [487, 911, 282, 286, 768, 918],
  leafAmber: [911, 909, 274, 293, 1184, 915],
};

// 11 individual bamboo twigs traced directly from canopy_twig_map.png / twig_segments_check.png.
const bambooTwigDefs = [
  { id: 1,  name: 'T_far_left_tip',      parent: 'arch',  bbox: [44, 351, 256, 346],   pivot: [345, 315],  tip: [95, 580] },
  { id: 2,  name: 'T_far_left_upper',    parent: 'arch',  bbox: [115, 183, 369, 219],  pivot: [425, 280],  tip: [185, 255] },
  { id: 3,  name: 'T_far_left_drop',     parent: 'arch',  bbox: [206, 259, 270, 412],  pivot: [395, 305],  tip: [320, 560] },
  { id: 4,  name: 'T_upper_left_crown',  parent: 'arch',  bbox: [252, 30, 358, 265],   pivot: [570, 215],  tip: [335, 130] },
  { id: 5,  name: 'T_left_center_hang',  parent: 'arch',  bbox: [401, 181, 346, 460],  pivot: [655, 200],  tip: [555, 540] },
  { id: 6,  name: 'T_top_center_fan',    parent: 'arch',  bbox: [567, 0, 505, 242],    pivot: [850, 180],  tip: [715, 75] },
  { id: 7,  name: 'T_center_arch_hang',  parent: 'arch',  bbox: [672, 0, 423, 543],    pivot: [895, 195],  tip: [815, 450] },
  { id: 8,  name: 'T_lower_left_upper',  parent: 'lower', bbox: [944, 223, 341, 286],  pivot: [1160, 415], tip: [970, 395] },
  { id: 9,  name: 'T_lower_mid_fan',     parent: 'lower', bbox: [820, 438, 299, 264],  pivot: [1085, 500], tip: [880, 625] },
  { id: 10, name: 'T_lower_right_drop',  parent: 'lower', bbox: [1016, 339, 417, 415], pivot: [1185, 435], tip: [1215, 690] },
  { id: 11, name: 'T_lower_bottom_tip',  parent: 'lower', bbox: [852, 590, 323, 340],  pivot: [1020, 650], tip: [965, 905] },
];

// Gentle backbone-only cantilever displacement (stays rock-steady during brushing,
// bows gracefully during wind gusts).
function evalBackboneDisp(x, y, archBend, lowBend, trunkLean) {
  const freeArch = clamp((1460 - x) / 1140, 0, 1);
  const wLower = smooth((y - 315) / 150) * smooth((1430 - x) / 260);
  const archY = archBend * Math.pow(freeArch, 1.55);
  const archX = -0.00055 * archBend * archBend * Math.pow(freeArch, 1.4);
  const freeLow = clamp((y - 380) / 480, 0, 1);
  const lowX = -lowBend * 0.35 * Math.pow(freeLow, 1.55);
  const lowY = lowBend * 0.55 * Math.pow(freeLow, 1.5);
  const sTrunk = clamp((860 - y) / 860, 0, 1);
  return [
    mix(archX, lowX, wLower) + trunkLean * sTrunk * sTrunk,
    mix(archY, lowY, wLower) + Math.abs(trunkLean) * 0.06 * sTrunk * sTrunk,
  ];
}

// Shared weather/mask fragment shader for both backbone (pieceId=0) and twigs (pieceId=1..11).
// All uniforms shared with vertex shaders use explicit `highp` to match GLSL ES precision rules.
const BAMBOO_TWIG_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_dryTex;
uniform sampler2D u_mask;
uniform highp vec2 u_srcSize;
uniform highp vec2 u_pivot;
uniform highp float u_time;
uniform float u_pieceId;
uniform float u_rain;
uniform float u_snowMode;
uniform float u_snowCover;
uniform float u_sprayShed;
uniform float u_dusk;
uniform float u_night;
uniform float u_lightOn;
uniform float u_seed;
uniform vec2 u_texelStep;

void main(){
  float pieceId = floor(texture2D(u_mask, v_uv).r * 255.0 + 0.5);
  bool keep = abs(pieceId - u_pieceId) < 0.5;
  if (!keep && u_pieceId > 0.5 && pieceId < 0.5) {
    float dNode = length(v_uv * u_srcSize - u_pivot);
    if (dNode < 7.0) keep = true;
  }
  if (!keep) discard;
  vec4 col = texture2D(u_tex, v_uv);
  if (col.a < 0.004) discard;
  if (u_snowMode > 0.5) {
    vec4 dryCol = texture2D(u_dryTex, v_uv);
    vec3 coolDry = vec3(dryCol.r * 0.92, dryCol.g * 0.94, min(dryCol.a, dryCol.b * 1.08 + 0.020 * dryCol.a));
    float whiteness = clamp((min(col.r, min(col.g, col.b)) - coolDry.b) * 1.65 + clamp(col.a - dryCol.a, 0.0, 1.0) * 0.75, 0.0, 1.0);
    float effCover = clamp(u_snowCover * (1.0 - u_sprayShed * 0.92), 0.0, 1.0);
    float ridge = smoothstep(0.14, 0.90, whiteness);
    float isSnow = smoothstep(0.08, 0.26, whiteness);
    float snowAmt = smoothstep(0.0, 0.96, effCover * (0.72 + 0.42 * ridge)) * smoothstep(0.0, 0.14, effCover);
    float settle = mix(0.35 + 0.65 * effCover, snowAmt, isSnow);
    col = mix(vec4(coolDry, dryCol.a), col, settle);
  } else if (u_rain > 0.01 && col.a > 0.02) {
    float aboveA = texture2D(u_tex, clamp(v_uv - vec2(0.0, u_texelStep.y * 3.0), 0.0, 1.0)).a;
    float topRim = clamp(col.a - aboveA, 0.0, 1.0);
    float wave = sin(v_uv.x * 13.0 - u_time * 1.3 + v_uv.y * 8.0 + u_seed);
    float tilt = smoothstep(-0.35, 0.85, wave);
    float sheen = u_rain * (topRim * (0.14 + 0.12 * tilt) + 0.022 * tilt);
    col.rgb = min(vec3(col.a), col.rgb + vec3(0.74, 0.86, 0.96) * sheen * col.a);
  } else if (u_dusk > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    float sunAboveA = texture2D(u_tex, clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.0), 0.0, 1.0)).a;
    float sunEdge = clamp(col.a - sunAboveA, 0.0, 1.0);
    float sunExposure = smoothstep(0.95, 0.10, v_uv.x * 0.72 + v_uv.y * 0.28);
    float shimmer = 0.55 + 0.45 * sin(u_time * 1.3 + v_uv.x * 5.0 + u_seed);
    vec3 shadowTone = vec3(rgb.r * 0.80 + 0.04, rgb.g * 0.72 + 0.01, rgb.b * 0.76 + 0.05);
    vec3 litTone = mix(shadowTone, vec3(min(1.0, rgb.r * 1.18 + 0.06), min(1.0, rgb.g * 0.98 + 0.02), rgb.b * 0.68), sunExposure * 0.78);
    vec3 rimGlow = vec3(1.0, 0.74, 0.40) * (sunEdge * (0.26 + 0.16 * shimmer) + 0.055 * shimmer) * sunExposure;
    vec3 subsurface = vec3(0.94, 0.56, 0.22) * (0.10 * sunExposure * shimmer);
    vec3 outRgb = mix(shadowTone, litTone + rimGlow + subsurface, u_lightOn);
    col.rgb = clamp(outRgb, 0.0, 1.0) * col.a;
  } else if (u_night > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    float moonAboveA = texture2D(u_tex, clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.5), 0.0, 1.0)).a;
    float moonEdge = clamp(col.a - moonAboveA, 0.0, 1.0);
    float moonExposure = smoothstep(0.96, 0.08, v_uv.x * 0.68 + v_uv.y * 0.40);
    float glint = 0.55 + 0.45 * sin(u_time * 1.0 + v_uv.x * 4.5 + u_seed);
    vec3 nightBase = vec3(rgb.r * 0.44 + 0.03, rgb.g * 0.52 + 0.04, rgb.b * 0.68 + 0.09);
    vec3 nightShadow = mix(nightBase, vec3(0.08, 0.14, 0.24), 0.32 * (1.0 - moonExposure));
    vec3 silverRim = vec3(0.76, 0.88, 0.99) * (moonEdge * (0.30 + 0.20 * glint) + 0.055 * glint) * moonExposure;
    vec3 coolSheen = vec3(0.46, 0.68, 0.86) * (0.06 * moonExposure);
    vec3 outRgb = mix(nightShadow, nightShadow + silverRim + coolSheen, u_lightOn);
    col.rgb = clamp(outRgb, 0.0, 1.0) * col.a;
  }
  gl_FragColor = col;
}`;

const BAMBOO_BACKBONE_VS = `
attribute vec2 a_uv;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform float u_archBend;
uniform float u_lowBend;
uniform float u_trunkLean;
varying vec2 v_uv;
void main(){
  v_uv = a_uv;
  vec2 p = a_uv * u_srcSize;
  float freeArch = clamp((1460.0 - p.x) / 1140.0, 0.0, 1.0);
  float wLower = smoothstep(315.0, 465.0, p.y) * smoothstep(1430.0, 1170.0, p.x);
  float archY = u_archBend * pow(freeArch, 1.55);
  float archX = -0.00055 * u_archBend * u_archBend * pow(freeArch, 1.4);
  float freeLow = clamp((p.y - 380.0) / 480.0, 0.0, 1.0);
  float lowX = -u_lowBend * 0.35 * pow(freeLow, 1.55);
  float lowY = u_lowBend * 0.55 * pow(freeLow, 1.5);
  float sTrunk = clamp((860.0 - p.y) / 860.0, 0.0, 1.0);
  vec2 disp = vec2(
    mix(archX, lowX, wLower) + u_trunkLean * sTrunk * sTrunk,
    mix(archY, lowY, wLower) + abs(u_trunkLean) * 0.06 * sTrunk * sTrunk
  );
  vec2 screen = u_rect.xy + ((p + disp) / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

// Exact clamped Euler-Bernoulli cantilever kinematics per individual twig:
// alpha(0) = 0, y_c(0) = 0 (C1-smooth node joint, zero hinge crease), and
// cross-section offset `b` rotates rigidly perpendicular to the local twig curve
// (zero Play-Doh blade stretching!).
const BAMBOO_TWIG_VS = `
attribute vec2 a_local;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform vec4 u_bbox;       // x0, y0, w, h in source px
uniform vec2 u_pivot;      // clamped bamboo node in source px
uniform vec2 u_attach;     // displaced bamboo node on parent backbone in source px
uniform vec2 u_stemDir;    // unit tangent T (pivot -> tip)
uniform float u_stemLen;   // length L in source px
uniform float u_angle;     // fundamental clamped cantilever tip slope (rad)
uniform float u_angle2;    // 2nd-mode inertia follow-through slope (rad)
varying vec2 v_uv;
void main(){
  vec2 srcPx = u_bbox.xy + a_local * u_bbox.zw;
  v_uv = srcPx / u_srcSize;
  vec2 d = srcPx - u_pivot;
  vec2 T = u_stemDir;
  vec2 N = vec2(-T.y, T.x);
  float a = dot(d, T);
  float b = dot(d, N);
  float s = clamp(a / max(u_stemLen, 1.0), 0.0, 1.0);
  float alpha = u_angle * (1.5 * s - 0.5 * s * s) + u_angle2 * s * (s - 0.55);
  float yc = u_stemLen * (u_angle * (0.75 * s * s - 0.16667 * s * s * s) + u_angle2 * (0.33333 * s * s * s - 0.275 * s * s));
  float xc = a - 0.28 * u_stemLen * u_angle * u_angle * pow(s, 2.2);
  float ca = cos(alpha), sa = sin(alpha);
  vec2 worldSrc = u_attach + T * (xc - b * sa) + N * (yc + b * ca);
  vec2 screen = u_rect.xy + (worldSrc / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

function createBambooRig(gl) {
  const leafKeys = ['leafRed', 'leafGold', 'leafAmber'];
  const twigs = bambooTwigDefs.map((def, index) => {
    const [px, py] = def.pivot;
    const [tx, ty] = def.tip;
    const dx = tx - px, dy = ty - py;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    return {
      ...def,
      index,
      layer: 2,
      stemDir: [ux, uy],
      stemNorm: [-uy, ux],
      stemLen: len,
      freeX: clamp(1 - px / 1460, 0, 1),
      // Poised air-damped bamboo springs: smooth yield + 1 soft settle, zero mechanical rattle!
      w1: 2.9 + (index % 4) * 0.28,
      z1: 0.68 + (index % 3) * 0.035,
      w2: 5.8 + (index % 4) * 0.35,
      z2: 0.66 + (index % 3) * 0.025,
      phase: index * 1.97,
      angle: 0, vel: 0,
      angle2: 0, vel2: 0,
      windAngle: 0,
      worldAngle: 0,
      snowShed: 0,
      liveX: px, liveY: py,
      tipX: tx, tipY: ty,
      tipVx: 0, tipVy: 0,
      leafKey: leafKeys[index % 3],
      sprite: bambooAtlasLeaves[leafKeys[index % 3]],
      sx: 0.165, sy: 0.165,
    };
  });

  // Whisper-subtle sympathetic backbone reaction (stays rock-steady during mouse brushing).
  let reactArch = 0, reactArchV = 0;
  let reactLow = 0, reactLowV = 0;
  let reactTrunk = 0, reactTrunkV = 0;
  let curArchBend = 0, curLowBend = 0, curTrunkLean = 0;

  let active = false;
  let previous = null;
  let lastSnowBurst = -Infinity;
  const snowBursts = [];
  let queuedRelease = null;
  let lastRelease = -Infinity;
  let swipeWork = 0, lastHit = -Infinity, lastTwig = -1;

  function evalTwigPoint(t, px, py) {
    const dx = px - t.pivot[0], dy = py - t.pivot[1];
    const [Tx, Ty] = t.stemDir;
    const [Nx, Ny] = t.stemNorm;
    const a = dx * Tx + dy * Ty;
    const b = dx * Nx + dy * Ny;
    const L = t.stemLen;
    const s = clamp(a / L, 0, 1);
    const totalAng = t.angle + t.windAngle;
    const alpha = totalAng * (1.5 * s - 0.5 * s * s) + t.angle2 * s * (s - 0.55);
    const yc = L * (totalAng * (0.75 * s * s - 0.16667 * s * s * s) + t.angle2 * (0.33333 * s * s * s - 0.275 * s * s));
    const xc = a - 0.28 * L * totalAng * totalAng * Math.pow(s, 2.2);
    const ca = Math.cos(alpha), sa = Math.sin(alpha);
    return [
      t.liveX + Tx * (xc - b * sa) + Nx * (yc + b * ca),
      t.liveY + Ty * (xc - b * sa) + Ny * (yc + b * ca),
    ];
  }

  function updateTwigPose(t, elapsed, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion) {
    const prevTx = t.tipX, prevTy = t.tipY;
    const [bdx, bdy] = evalBackboneDisp(t.pivot[0], t.pivot[1], curArchBend, curLowBend, curTrunkLean);
    t.liveX = t.pivot[0] + bdx;
    t.liveY = t.pivot[1] + bdy;

    const lag = t.parent === 'arch' ? 0.04 + t.freeX * 0.06 : 0.10;
    const xNorm = t.pivot[0] / bambooSourceW;
    const wForce = windFn ? windFn(elapsed - lag, 2, xNorm) : 0;
    const pForce = pointerWindFn ? pointerWindFn(elapsed - lag, xNorm) : 0;
    const force = wForce + pForce;
    const droop = weatherFn ? clamp(weatherFn(elapsed - lag), 0, 1) * 0.045 * intensity : 0;
    const weight = reduceMotion ? 0.29 : 1;
    // Direct wind onto twig's downward-side normal (+N when pointing left-down).
    const sign = t.stemNorm[1] >= 0 ? 1 : -1;
    const rustle = (0.008 + 0.014 * t.freeX) * Math.sin(elapsed * (2.0 + (t.index % 4) * 0.4) + t.phase) * clamp(Math.abs(force) * 2.2, 0, 1) * leafAmt;
    t.windAngle = ((force * 0.14 * (0.55 + 0.55 * t.freeX) * intensity + droop) * sign + rustle) * weight;
    t.worldAngle = t.angle + t.windAngle;

    const [tx, ty] = evalTwigPoint(t, t.tip[0], t.tip[1]);
    t.tipX = tx;
    t.tipY = ty;
    t.tipVx = clamp((t.tipX - prevTx) * 30, -80, 80);
    t.tipVy = clamp((t.tipY - prevTy) * 30, -80, 80);
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    const s = l2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    return [Math.hypot(px - (x1 + s * dx), py - (y1 + s * dy)), s];
  }

  function move(clientX, clientY, time, scene, hitFn, recordSnow = false) {
    const old = previous;
    if (old && time - old.time <= 150 && Math.hypot(clientX - old.x, clientY - old.y) < 1.5) return false;
    previous = { x: clientX, y: clientY, time };
    if (!old || time - old.time > 150 || !scene) return false;
    const dx = clientX - old.x, dy = clientY - old.y;
    const distance = Math.hypot(dx, dy);
    const sy = scene.y || 0;
    if (distance > 170 || Math.min(clientY, old.y) > sy + scene.height + 24) return false;

    const u = (clientX - scene.x) / scene.w * bambooSourceW;
    const v = (clientY - sy) / scene.h * bambooSourceH;
    const ou = (old.x - scene.x) / scene.w * bambooSourceW;
    const ov = (old.y - sy) / scene.h * bambooSourceH;
    if (Math.max(u, ou) < 0 || Math.min(u, ou) > bambooSourceW || Math.max(v, ov) < 0 || Math.min(v, ov) > bambooSourceH) return false;

    const midX = (u + ou) * 0.5, midY = (v + ov) * 0.5;
    // Check actual painted alpha near the cursor so empty sky never ghosts.
    if (hitFn && !hitFn(clamp(u / bambooSourceW, 0, 1), clamp(v / bambooSourceH, 0, 1)) &&
        !hitFn(clamp(midX / bambooSourceW, 0, 1), clamp(midY / bambooSourceH, 0, 1))) {
      return false;
    }

    const dux = u - ou, duy = v - ov;
    const duLen = Math.max(1, Math.hypot(dux, duy));
    const dtMs = Math.max(time - old.time, 9);
    const speed = distance / dtMs;
    const swipeGain = clamp(distance / 30, 0.25, 1.0) * (0.58 + 0.62 * smooth(speed / 0.85));

    // Find ONLY the specific individual twig(s) under the cursor!
    let bestTwig = null, bestScore = 0;
    const hits = [];
    for (const t of twigs) {
      const [dist, sHit] = distToSegment(midX, midY, t.liveX, t.liveY, t.tipX, t.tipY);
      const radius = 68 + Math.min(26, t.stemLen * 0.10);
      if (dist > radius) continue;
      // Score strongly favors the twig whose live stem is closest to cursor.
      const proximity = 1 - dist / radius;
      const score = proximity * (0.45 + 0.55 * sHit);
      hits.push({ t, dist, sHit, score });
      if (score > bestScore) { bestScore = score; bestTwig = t; }
    }
    if (!hits.length || !bestTwig) return false;

    // Apply primary impulse to the directly brushed twig; secondary twigs only if very close.
    for (const h of hits) {
      const { t, sHit, score } = h;
      const weight = t === bestTwig ? 1.0 : Math.min(0.45, score / Math.max(0.01, bestScore) * 0.40);
      const [Nx, Ny] = t.stemNorm;
      const [Tx, Ty] = t.stemDir;
      const nDot = (dux * Nx + duy * Ny) / duLen;
      const tDot = (dux * Tx + duy * Ty) / duLen;
      // Gentle parting push when gliding almost straight along a twig stem.
      let driveN = nDot;
      if (Math.abs(nDot) < 0.22) {
        const side = (midX - t.liveX) * Ty - (midY - t.liveY) * Tx;
        driveN += (side >= 0 ? -1 : 1) * (0.22 - Math.abs(nDot)) * 1.15;
      }
      const lever = 0.45 + 0.55 * Math.max(0.2, sHit);
      const imp = clamp(driveN * swipeGain * lever * 2.15 * weight, -1.65, 1.65);
      t.vel = clamp(t.vel + imp, -2.5, 2.5);
      // Opposite-signed 2nd-mode impulse at mid-span creates genuine tip inertia lag!
      const mode2Factor = sHit < 0.65 ? -0.58 : 0.35;
      t.vel2 = clamp(t.vel2 + imp * mode2Factor, -1.25, 1.25);

      // Whisper-tiny sympathetic reaction on parent backbone (never whole-tree wobble!).
      if (t === bestTwig) {
        if (t.parent === 'arch') reactArchV = clamp(reactArchV + duy / duLen * swipeGain * 6.5, -18, 18);
        else reactLowV = clamp(reactLowV + dux / duLen * swipeGain * 5.0, -14, 14);
        reactTrunkV = clamp(reactTrunkV + dux / duLen * swipeGain * 2.2, -6, 6);
      }

      if (recordSnow) {
        const shake = clamp(Math.abs(imp) * 0.58 + swipeGain * 0.24 * weight, 0, 0.92);
        if (shake > 0.14) {
          t.snowShed = clamp(t.snowShed + shake * 0.62, 0, 0.94);
          if (t === bestTwig && shake > 0.20 && time - lastSnowBurst > 105) {
            snowBursts.push({
              u: clamp(mix(t.liveX, t.tipX, 0.65) / bambooSourceW, 0, 1),
              v: clamp(mix(t.liveY, t.tipY, 0.65) / bambooSourceH, 0, 1),
              vx: clamp(dx / dtMs * 40, -90, 90),
              vy: clamp(dy / dtMs * 30, -45, 78),
              power: shake,
            });
            if (snowBursts.length > 14) snowBursts.shift();
            lastSnowBurst = time;
          }
        }
      }
    }

    // Subtle 10% sympathetic sway only to immediate neighbor twigs on the same parent cane.
    for (const other of twigs) {
      if (other === bestTwig || other.parent !== bestTwig.parent) continue;
      const d = Math.hypot(other.pivot[0] - bestTwig.pivot[0], other.pivot[1] - bestTwig.pivot[1]);
      if (d < 160) {
        const share = (1 - d / 160) * 0.10;
        other.vel = clamp(other.vel + bestTwig.vel * share, -2.5, 2.5);
      }
    }

    const elapsed = time - lastHit;
    swipeWork = (bestTwig.index === lastTwig && elapsed < 260 ? swipeWork * Math.exp(-elapsed / 420) : 0) + swipeGain * smooth((speed - 0.36) / 0.8);
    lastHit = time;
    lastTwig = bestTwig.index;
    if (swipeWork > 1.35 && time - lastRelease > 3600) {
      queuedRelease = { tipIdx: bestTwig.index, direction: dx >= 0 ? 1 : -1, time: time + 65 };
      lastRelease = time;
      swipeWork = 0;
    }
    active = true;
    return true;
  }

  function step(dt) {
    active = false;
    // Whisper backbone reaction springs
    reactArchV -= (reactArch * 2.5 * 2.5 + reactArchV * 2 * 0.78 * 2.5) * dt;
    reactArch = clamp(reactArch + reactArchV * dt, -5.0, 5.0);
    if (Math.abs(reactArch) < 0.02 && Math.abs(reactArchV) < 0.1) reactArch = reactArchV = 0;

    reactLowV -= (reactLow * 2.8 * 2.8 + reactLowV * 2 * 0.78 * 2.8) * dt;
    reactLow = clamp(reactLow + reactLowV * dt, -4.0, 4.0);
    if (Math.abs(reactLow) < 0.02 && Math.abs(reactLowV) < 0.1) reactLow = reactLowV = 0;

    reactTrunkV -= (reactTrunk * 2.0 * 2.0 + reactTrunkV * 2 * 0.80 * 2.0) * dt;
    reactTrunk = clamp(reactTrunk + reactTrunkV * dt, -2.0, 2.0);
    if (Math.abs(reactTrunk) < 0.01 && Math.abs(reactTrunkV) < 0.05) reactTrunk = reactTrunkV = 0;

    if (reactArch || reactArchV || reactLow || reactLowV || reactTrunk || reactTrunkV) active = true;

    for (const t of twigs) {
      t.vel -= (t.angle * t.w1 * t.w1 + t.vel * 2 * t.z1 * t.w1) * dt;
      t.angle = clamp(t.angle + t.vel * dt, -0.36, 0.36);
      if (Math.abs(t.angle) < 0.0004 && Math.abs(t.vel) < 0.003) t.angle = t.vel = 0;

      t.vel2 -= (t.angle2 * t.w2 * t.w2 + t.vel2 * 2 * t.z2 * t.w2) * dt;
      t.angle2 = clamp(t.angle2 + t.vel2 * dt, -0.18, 0.18);
      if (Math.abs(t.angle2) < 0.0004 && Math.abs(t.vel2) < 0.003) t.angle2 = t.vel2 = 0;

      if (t.angle || t.vel || t.angle2 || t.vel2) active = true;
    }
  }

  function stepSnow(dt, refillRate = 1) {
    let any = false;
    for (const t of twigs) {
      if (t.snowShed > 0) {
        t.snowShed = Math.max(0, t.snowShed - dt * 0.024 * refillRate);
        if (t.snowShed > 0.002) any = true;
        else t.snowShed = 0;
      }
    }
    return any;
  }

  function takeSnowBursts() {
    if (!snowBursts.length) return null;
    return snowBursts.splice(0, snowBursts.length);
  }

  function takeRelease(now) {
    if (!queuedRelease || now < queuedRelease.time) return null;
    const rel = queuedRelease;
    queuedRelease = null;
    return rel;
  }

  function clear() {
    reactArch = reactArchV = reactLow = reactLowV = reactTrunk = reactTrunkV = 0;
    for (const t of twigs) {
      t.angle = t.vel = t.angle2 = t.vel2 = t.windAngle = t.worldAngle = t.snowShed = 0;
    }
    snowBursts.length = 0;
    previous = queuedRelease = null;
    swipeWork = 0;
    lastHit = lastRelease = lastSnowBurst = -Infinity;
    lastTwig = -1;
    active = false;
  }

  let glState = null;
  function ensureGL() {
    if (!gl || glState) return glState;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const makeProg = (vs, fs, attr, uniforms) => {
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      const U = {};
      for (const n of uniforms) U[n] = gl.getUniformLocation(prog, n);
      return { prog, attr: gl.getAttribLocation(prog, attr), U };
    };
    const commonU = [
      'u_rect', 'u_size', 'u_srcSize', 'u_tex', 'u_dryTex', 'u_mask',
      'u_pieceId', 'u_pivot', 'u_time', 'u_rain', 'u_snowMode', 'u_snowCover',
      'u_sprayShed', 'u_dusk', 'u_night', 'u_lightOn', 'u_seed', 'u_texelStep',
    ];
    const backbone = makeProg(BAMBOO_BACKBONE_VS, BAMBOO_TWIG_FS, 'a_uv',
      [...commonU, 'u_archBend', 'u_lowBend', 'u_trunkLean']);
    const twig = makeProg(BAMBOO_TWIG_VS, BAMBOO_TWIG_FS, 'a_local',
      [...commonU, 'u_bbox', 'u_attach', 'u_stemDir', 'u_stemLen', 'u_angle', 'u_angle2']);

    const buildGrid = (nx, ny) => {
      const verts = [];
      for (let j = 0; j < ny; j++) {
        const y0 = j / ny, y1 = (j + 1) / ny;
        for (let i = 0; i < nx; i++) {
          const x0 = i / nx, x1 = (i + 1) / nx;
          verts.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1);
        }
      }
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      return { buf, count: verts.length / 2 };
    };
    glState = {
      backbone, twig,
      backboneGrid: buildGrid(28, 16),
      twigGrid: buildGrid(10, 6),
    };
    return glState;
  }

  function renderGL(scene, artwork, dryArtwork, maskTex, state) {
    const G = ensureGL();
    if (!G || !artwork?.canopyTex || !dryArtwork?.canopyTex || !maskTex) return;
    const { x, y, w, h, dpr } = scene;
    const { bends, elapsed, mode, snowCover, rainWet, lightOn, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion } = state;

    const weight = reduceMotion ? 0.29 : 1;
    const wArch = windFn ? windFn(elapsed - 0.05, 2, 0.45) : 0;
    const pArch = pointerWindFn ? pointerWindFn(elapsed - 0.05, 0.45) : 0;
    const droop = weatherFn ? clamp(weatherFn(elapsed - 0.06), 0, 1) * 20 * intensity : 0;

    curArchBend = (bends[2] * 260 + (wArch + pArch) * 18 * intensity + droop) * weight + reactArch;
    curLowBend = (bends[1] * 200 + (wArch + pArch) * 12 * intensity + droop * 0.6) * weight + reactLow;
    curTrunkLean = (-bends[2] * 18) * weight + reactTrunk;

    for (const t of twigs) {
      updateTwigPose(t, elapsed, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion);
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const snowMode = Number(mode === 'snow' && Boolean(artwork.snowTex));
    const duskMode = Number(mode === 'dusk');
    const nightMode = Number(mode === 'night');
    const lightFlag = Number(lightOn);
    const rectY = (y || 0) * dpr;

    let shedSum = 0;
    for (const t of twigs) shedSum += t.snowShed;
    const backboneShed = clamp(shedSum / twigs.length * 1.1, 0, 0.75);

    // 1. Draw backbone (ID = 0)
    const B = G.backbone;
    gl.useProgram(B.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.backboneGrid.buf);
    gl.enableVertexAttribArray(B.attr);
    gl.vertexAttribPointer(B.attr, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dryArtwork.canopyTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, artwork.canopyTex);
    gl.uniform1i(B.U.u_tex, 0);
    gl.uniform1i(B.U.u_dryTex, 1);
    gl.uniform1i(B.U.u_mask, 2);
    gl.uniform4f(B.U.u_rect, x * dpr, rectY, w * dpr, h * dpr);
    gl.uniform2f(B.U.u_size, gl.canvas.width, gl.canvas.height);
    gl.uniform2f(B.U.u_srcSize, bambooSourceW, bambooSourceH);
    gl.uniform2f(B.U.u_texelStep, 1 / bambooSourceW, 1 / bambooSourceH);
    gl.uniform1f(B.U.u_pieceId, 0);
    gl.uniform2f(B.U.u_pivot, 0, 0);
    gl.uniform1f(B.U.u_time, elapsed);
    gl.uniform1f(B.U.u_archBend, curArchBend);
    gl.uniform1f(B.U.u_lowBend, curLowBend);
    gl.uniform1f(B.U.u_trunkLean, curTrunkLean);
    gl.uniform1f(B.U.u_rain, rainWet);
    gl.uniform1f(B.U.u_snowMode, snowMode);
    gl.uniform1f(B.U.u_snowCover, snowCover);
    gl.uniform1f(B.U.u_sprayShed, backboneShed);
    gl.uniform1f(B.U.u_dusk, duskMode);
    gl.uniform1f(B.U.u_night, nightMode);
    gl.uniform1f(B.U.u_lightOn, lightFlag);
    gl.uniform1f(B.U.u_seed, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, G.backboneGrid.count);

    // 2. Draw all 11 individual bamboo twigs with exact clamped cantilever kinematics
    const P = G.twig;
    gl.useProgram(P.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.twigGrid.buf);
    gl.enableVertexAttribArray(P.attr);
    gl.vertexAttribPointer(P.attr, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(P.U.u_tex, 0);
    gl.uniform1i(P.U.u_dryTex, 1);
    gl.uniform1i(P.U.u_mask, 2);
    gl.uniform4f(P.U.u_rect, x * dpr, rectY, w * dpr, h * dpr);
    gl.uniform2f(P.U.u_size, gl.canvas.width, gl.canvas.height);
    gl.uniform2f(P.U.u_srcSize, bambooSourceW, bambooSourceH);
    gl.uniform2f(P.U.u_texelStep, 1 / bambooSourceW, 1 / bambooSourceH);
    gl.uniform1f(P.U.u_time, elapsed);
    gl.uniform1f(P.U.u_rain, rainWet);
    gl.uniform1f(P.U.u_snowMode, snowMode);
    gl.uniform1f(P.U.u_snowCover, snowCover);
    gl.uniform1f(P.U.u_dusk, duskMode);
    gl.uniform1f(P.U.u_night, nightMode);
    gl.uniform1f(P.U.u_lightOn, lightFlag);

    for (const t of twigs) {
      gl.uniform1f(P.U.u_pieceId, t.id);
      gl.uniform4f(P.U.u_bbox, t.bbox[0], t.bbox[1], t.bbox[2], t.bbox[3]);
      gl.uniform2f(P.U.u_pivot, t.pivot[0], t.pivot[1]);
      gl.uniform2f(P.U.u_attach, t.liveX, t.liveY);
      gl.uniform2f(P.U.u_stemDir, t.stemDir[0], t.stemDir[1]);
      gl.uniform1f(P.U.u_stemLen, t.stemLen);
      gl.uniform1f(P.U.u_angle, t.angle + t.windAngle);
      gl.uniform1f(P.U.u_angle2, t.angle2);
      gl.uniform1f(P.U.u_sprayShed, t.snowShed);
      gl.uniform1f(P.U.u_seed, t.index * 1.93);
      gl.drawArrays(gl.TRIANGLES, 0, G.twigGrid.count);
    }
  }

  function weatherPosition(site, scene) {
    if (!site || !scene) return [0, 0];
    let best = null, bestD = Infinity;
    for (const t of twigs) {
      const [d] = distToSegment(site.px, site.py, t.pivot[0], t.pivot[1], t.tip[0], t.tip[1]);
      if (d < bestD) { bestD = d; best = t; }
    }
    const [ox, oy] = best ? evalTwigPoint(best, site.px, site.py) : [site.px, site.py];
    return [scene.x + ox / bambooSourceW * scene.w, (scene.y || 0) + oy / bambooSourceH * scene.h];
  }

  function getLiveSites() {
    return twigs.map((t) => ({
      ...t,
      sprayIdx: t.index,
      px: t.tipX, py: t.tipY,
      x: t.tipX / bambooSourceW,
      y: t.tipY / bambooSourceH,
    }));
  }

  return {
    sprays: twigs,
    tipSites: twigs,
    canopySites: twigs,
    getLiveSites,
    move, step, stepSnow, takeSnowBursts, takeRelease, clear,
    renderGL, weatherPosition, evalTwigPoint,
    forgetPointer() { previous = null; },
    get active() { return active || Boolean(queuedRelease); },
    get hasSnowShed() { return twigs.some((t) => t.snowShed > 0.002); },
  };
}
