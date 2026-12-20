// Continuous Euler-Bernoulli elastic beam engine for Qingzhu (bamboo).
// Drives the unified master watercolor painting (assets/bamboo/canopy.png plus
// pixel-aligned rain/snow variants) on a 64x40 WebGL mesh — zero duplicate leaves,
// zero afterimage ghosting, zero mechanical hinge pivots.
// Clamped at the upright right bamboo stalk with 2-mode cantilever inertia,
// traveling tip-whip wave, inextensible arc-length pull-in, and air damping.
const bambooSourceW = 1618, bambooSourceH = 972;

// Exact measured leaf rects [sx, sy, w, h, px, py] from assets/bamboo/atlas.png row 2.
const bambooAtlasLeaves = {
  leafRed:   [66, 909, 282, 294, 347, 916],
  leafGold:  [487, 911, 282, 286, 768, 918],
  leafAmber: [911, 909, 274, 293, 1184, 915],
};

// Beam centerlines traced directly from user_bamboo_master_check.png (1618x972).
const bambooBeamArch = [
  [1475, 405], [1345, 295], [1165, 222], [935, 185],
  [700, 185], [470, 240], [260, 360], [95, 520],
];
const bambooBeamLower = [
  [1455, 435], [1310, 420], [1165, 475], [1055, 625], [965, 860],
];

// Real hanging tip coordinates in the new painting (for raindrops, snow, rare falling leaves).
const bambooRawTips = [
  { px: 98,  py: 530, beam: 'arch',  s: 1.00 },
  { px: 195, py: 615, beam: 'arch',  s: 0.90 },
  { px: 385, py: 535, beam: 'arch',  s: 0.72 },
  { px: 580, py: 505, beam: 'arch',  s: 0.56 },
  { px: 775, py: 445, beam: 'arch',  s: 0.42 },
  { px: 965, py: 855, beam: 'lower', s: 1.00 },
  { px: 915, py: 700, beam: 'lower', s: 0.78 },
  { px: 1090, py: 660, beam: 'lower', s: 0.62 },
  { px: 1180, py: 590, beam: 'lower', s: 0.48 },
];

function buildPolylineMetrics(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    segs.push({ ax, ay, bx, by, dx: bx - ax, dy: by - ay, len, s0: total, tx: (bx - ax) / len, ty: (by - ay) / len });
    total += len;
  }
  return { segs, total };
}

function projectOntoPolyline(px, py, poly) {
  let bestD = Infinity, bestS = 0, bestTx = -1, bestTy = 0;
  for (const seg of poly.segs) {
    const t = clamp(((px - seg.ax) * seg.dx + (py - seg.ay) * seg.dy) / (seg.len * seg.len), 0, 1);
    const cx = seg.ax + t * seg.dx, cy = seg.ay + t * seg.dy;
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestD) {
      bestD = d;
      bestS = (seg.s0 + t * seg.len) / poly.total;
      bestTx = seg.tx;
      bestTy = seg.ty;
    }
  }
  // Normal pointing roughly downward/outward perpendicular to left-going tangent.
  const nx = -bestTy, ny = bestTx;
  // Flip normal so +normal points generally downward (+y) for intuitive gravity/droop.
  const sign = ny >= 0 ? 1 : -1;
  return { dist: bestD, s: bestS, tx: bestTx, ty: bestTy, nx: nx * sign, ny: ny * sign };
}

// Clamped Euler-Bernoulli cantilever mode shapes (zero displacement & zero slope at s=0).
const phi1 = (s) => s * s * (1.35 - 0.35 * s);
const phi2 = (s) => s * s * (s - 0.58) * 2.38;
const localEnv = (s, c) => {
  if (c <= 0.01) return 0;
  const d = (s - c) / 0.24;
  return Math.exp(-d * d) * Math.min(1, s * 2.4);
};

const BAMBOO_BEAM_VS = `
attribute vec2 a_uv;       // [0..1] across 1618x972
attribute vec2 a_beamS;    // x = s_arch, y = s_lower in [0..1]
attribute vec2 a_beamW;    // x = w_arch, y = w_lower (smooth partition, sum=1)
attribute vec4 a_archDir;  // xy = tangent, zw = normal (downward)
attribute vec4 a_lowDir;   // xy = tangent, zw = normal (downward)
attribute float a_trunkS;  // upright right stalk height factor [0..1]

uniform vec4 u_rect;       // x, y, w, h in canvas px
uniform vec2 u_size;       // canvas width, height
uniform vec2 u_srcSize;    // 1618, 972

// State per beam: (q1, q2, qx, windBend)
uniform vec4 u_archState;
uniform vec4 u_lowState;
uniform vec2 u_trunkState; // (leanX, leanY)
// Two localized soft traveling brush dents: (sCenter, amp, weightArch, weightLow)
uniform vec4 u_dent0;
uniform vec4 u_dent1;
uniform float u_time;
uniform float u_rustle;

varying vec2 v_uv;

float phi1f(float s){ return s * s * (1.35 - 0.35 * s); }
float phi2f(float s){ return s * s * (s - 0.58) * 2.38; }
float dentShape(float s, float c){
  float d = (s - c) / 0.24;
  return exp(-d * d) * clamp(s * 2.4, 0.0, 1.0);
}

void main(){
  v_uv = a_uv;
  float sa = a_beamS.x;
  float sl = a_beamS.y;

  // Fundamental bow + 2nd-mode traveling whip + inextensible arc-length pull-in
  float dArchN = u_archState.x * phi1f(sa) + u_archState.y * phi2f(sa) + u_archState.w * phi1f(sa)
               + u_dent0.y * dentShape(sa, u_dent0.x) * u_dent0.z
               + u_dent1.y * dentShape(sa, u_dent1.x) * u_dent1.z;
  float aTot = u_archState.x + u_archState.w;
  float dArchT = u_archState.z * sa * sa - (0.00055 * aTot * aTot + 0.00018 * u_archState.y * u_archState.y) * pow(sa, 1.4);

  float dLowN  = u_lowState.x * phi1f(sl) + u_lowState.y * phi2f(sl) + u_lowState.w * phi1f(sl)
               + u_dent0.y * dentShape(sl, u_dent0.x) * u_dent0.w
               + u_dent1.y * dentShape(sl, u_dent1.x) * u_dent1.w;
  float lTot = u_lowState.x + u_lowState.w;
  float dLowT  = u_lowState.z * sl * sl - (0.00050 * lTot * lTot + 0.00016 * u_lowState.y * u_lowState.y) * pow(sl, 1.4);

  // Subtle tip-only aerodynamic rustle (strictly zero near root & cane core)
  float tipA = pow(sa, 2.2) * u_rustle;
  float tipL = pow(sl, 2.2) * u_rustle;
  dArchN += tipA * (sin(u_time * 2.1 + sa * 4.5 + a_uv.y * 5.0) * 3.8 + sin(u_time * 3.3 - sa * 6.0) * 1.4);
  dLowN  += tipL * (sin(u_time * 2.3 + sl * 4.2 + a_uv.x * 5.0) * 3.2 + sin(u_time * 3.5 - sl * 5.5) * 1.2);

  vec2 dispArch = a_archDir.zw * dArchN + a_archDir.xy * dArchT;
  vec2 dispLow  = a_lowDir.zw  * dLowN  + a_lowDir.xy  * dLowT;
  vec2 dispTrunk = u_trunkState * (a_trunkS * a_trunkS);

  vec2 disp = dispArch * a_beamW.x + dispLow * a_beamW.y + dispTrunk;
  vec2 srcPx = a_uv * u_srcSize + disp;
  vec2 screen = u_rect.xy + (srcPx / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

const BAMBOO_BEAM_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_dryTex;
uniform highp vec2 u_srcSize;
uniform highp float u_time;
uniform float u_rain;
uniform float u_snowMode;
uniform float u_snowCover;
uniform vec3 u_shedInfo;   // x = u, y = v, z = local shed amount [0..1]
uniform vec2 u_beamShed;   // x = arch shed, y = lower shed
uniform float u_dusk;
uniform float u_night;
uniform float u_lightOn;
uniform vec2 u_texelStep;

void main(){
  vec4 col = texture2D(u_tex, v_uv);
  if (col.a < 0.004) discard;
  if (u_snowMode > 0.5) {
    vec4 dryCol = texture2D(u_dryTex, v_uv);
    vec3 coolDry = vec3(dryCol.r * 0.92, dryCol.g * 0.94, min(dryCol.a, dryCol.b * 1.08 + 0.020 * dryCol.a));
    float whiteness = clamp((min(col.r, min(col.g, col.b)) - coolDry.b) * 1.65 + clamp(col.a - dryCol.a, 0.0, 1.0) * 0.75, 0.0, 1.0);
    float dSpot = length((v_uv - u_shedInfo.xy) * vec2(1.66, 1.0));
    float localShed = u_shedInfo.z * (1.0 - smoothstep(0.06, 0.28, dSpot));
    float regionShed = v_uv.y < 0.44 ? u_beamShed.x : u_beamShed.y;
    float effShed = clamp(max(localShed, regionShed * smoothstep(0.88, 0.22, v_uv.x)), 0.0, 0.95);
    float effCover = clamp(u_snowCover * (1.0 - effShed * 0.92), 0.0, 1.0);
    float ridge = smoothstep(0.14, 0.90, whiteness);
    float isSnow = smoothstep(0.08, 0.26, whiteness);
    float snowAmt = smoothstep(0.0, 0.96, effCover * (0.72 + 0.42 * ridge)) * smoothstep(0.0, 0.14, effCover);
    float settle = mix(0.35 + 0.65 * effCover, snowAmt, isSnow);
    col = mix(vec4(coolDry, dryCol.a), col, settle);
  } else if (u_rain > 0.01 && col.a > 0.02) {
    float aboveA = texture2D(u_tex, clamp(v_uv - vec2(0.0, u_texelStep.y * 3.0), 0.0, 1.0)).a;
    float topRim = clamp(col.a - aboveA, 0.0, 1.0);
    float wave = sin(v_uv.x * 13.0 - u_time * 1.3 + v_uv.y * 8.0);
    float tilt = smoothstep(-0.35, 0.85, wave);
    float sheen = u_rain * (topRim * (0.14 + 0.12 * tilt) + 0.022 * tilt);
    col.rgb = min(vec3(col.a), col.rgb + vec3(0.74, 0.86, 0.96) * sheen * col.a);
  } else if (u_dusk > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    float sunAboveA = texture2D(u_tex, clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.0), 0.0, 1.0)).a;
    float sunEdge = clamp(col.a - sunAboveA, 0.0, 1.0);
    float sunExposure = smoothstep(0.95, 0.10, v_uv.x * 0.72 + v_uv.y * 0.28);
    float shimmer = 0.55 + 0.45 * sin(u_time * 1.3 + v_uv.x * 5.0);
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
    float glint = 0.55 + 0.45 * sin(u_time * 1.0 + v_uv.x * 4.5);
    vec3 nightBase = vec3(rgb.r * 0.44 + 0.03, rgb.g * 0.52 + 0.04, rgb.b * 0.68 + 0.09);
    vec3 nightShadow = mix(nightBase, vec3(0.08, 0.14, 0.24), 0.32 * (1.0 - moonExposure));
    vec3 silverRim = vec3(0.76, 0.88, 0.99) * (moonEdge * (0.30 + 0.20 * glint) + 0.055 * glint) * moonExposure;
    vec3 coolSheen = vec3(0.46, 0.68, 0.86) * (0.06 * moonExposure);
    vec3 outRgb = mix(nightShadow, nightShadow + silverRim + coolSheen, u_lightOn);
    col.rgb = clamp(outRgb, 0.0, 1.0) * col.a;
  }
  gl_FragColor = col;
}`;

function createBambooRig(gl) {
  const archPoly = buildPolylineMetrics(bambooBeamArch);
  const lowPoly = buildPolylineMetrics(bambooBeamLower);

  // Beam modal state: calm, weighty Euler-Bernoulli cantilever inertia (zero mechanical rattle!)
  const arch = { q1: 0, v1: 0, q2: 0, v2: 0, qx: 0, vx: 0, windBend: 0, shed: 0 };
  const low  = { q1: 0, v1: 0, q2: 0, v2: 0, qx: 0, vx: 0, windBend: 0, shed: 0 };
  const trunk = { q: 0, v: 0 };
  // Two localized soft traveling brush dents for organic local compliance
  const dents = [
    { s: 0.5, amp: 0, vel: 0, wArch: 0, wLow: 0 },
    { s: 0.5, amp: 0, vel: 0, wArch: 0, wLow: 0 },
  ];
  let nextDent = 0;
  let shedSpot = { u: 0.5, v: 0.3, amount: 0 };

  let active = false;
  let previous = null;
  let lastSnowBurst = -Infinity;
  const snowBursts = [];
  let queuedRelease = null;
  let lastRelease = -Infinity;
  let swipeWork = 0, lastHit = -Infinity, lastBeam = '';
  let lastRustle = 0, lastTime = 0;

  function samplePointField(px, py) {
    const a = projectOntoPolyline(px, py, archPoly);
    const l = projectOntoPolyline(px, py, lowPoly);
    // Smooth softmax partition between upper arch and lower cascade (C-infinity smooth, zero seam!)
    const ka = Math.exp(-a.dist / 135);
    const kl = Math.exp(-l.dist / 135);
    const sum = ka + kl + 1e-6;
    return {
      sa: a.s, sl: l.s,
      wa: ka / sum, wl: kl / sum,
      arch: a, low: l,
      trunkS: clamp((860 - py) / 860, 0, 1),
    };
  }

  function evalDisplacement(px, py) {
    const f = samplePointField(px, py);
    const sa = f.sa, sl = f.sl;
    const dArchN = arch.q1 * phi1(sa) + arch.q2 * phi2(sa) + arch.windBend * phi1(sa)
      + dents[0].amp * localEnv(sa, dents[0].s) * dents[0].wArch
      + dents[1].amp * localEnv(sa, dents[1].s) * dents[1].wArch;
    const aTot = arch.q1 + arch.windBend;
    const dArchT = arch.qx * sa * sa - (0.00055 * aTot * aTot + 0.00018 * arch.q2 * arch.q2) * Math.pow(sa, 1.4);

    const dLowN = low.q1 * phi1(sl) + low.q2 * phi2(sl) + low.windBend * phi1(sl)
      + dents[0].amp * localEnv(sl, dents[0].s) * dents[0].wLow
      + dents[1].amp * localEnv(sl, dents[1].s) * dents[1].wLow;
    const lTot = low.q1 + low.windBend;
    const dLowT = low.qx * sl * sl - (0.00050 * lTot * lTot + 0.00016 * low.q2 * low.q2) * Math.pow(sl, 1.4);

    const ts2 = f.trunkS * f.trunkS;
    const dx = (f.arch.nx * dArchN + f.arch.tx * dArchT) * f.wa
      + (f.low.nx * dLowN + f.low.tx * dLowT) * f.wl
      + trunk.q * ts2;
    const dy = (f.arch.ny * dArchN + f.arch.ty * dArchT) * f.wa
      + (f.low.ny * dLowN + f.low.ty * dLowT) * f.wl
      + Math.abs(trunk.q) * 0.08 * ts2;
    return [dx, dy];
  }

  // Expose live hanging tip objects for raindrops, snow & approved smooth falling leaves.
  const leafKeys = ['leafRed', 'leafGold', 'leafAmber'];
  const tipSites = bambooRawTips.map((t, i) => ({
    ...t, idx: i, layer: 2,
    tipX: t.px, tipY: t.py, tipVx: 0, tipVy: 0, worldAngle: 0,
    phase: i * 1.93,
    leafKey: leafKeys[i % 3],
    sprite: bambooAtlasLeaves[leafKeys[i % 3]],
    sx: 0.165, sy: 0.165,
  }));

  function updateTipSites() {
    for (const site of tipSites) {
      const prevX = site.tipX, prevY = site.tipY;
      const [dx, dy] = evalDisplacement(site.px, site.py);
      site.tipX = site.px + dx;
      site.tipY = site.py + dy;
      site.tipVx = clamp((site.tipX - prevX) * 30, -80, 80);
      site.tipVy = clamp((site.tipY - prevY) * 30, -80, 80);
      const b = site.beam === 'arch' ? arch : low;
      site.worldAngle = clamp((b.q1 + b.windBend) * 0.0022 * site.s, -0.35, 0.35);
    }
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

    // Require proximity to actual painted bamboo alpha (avoids ghost triggers in empty sky).
    let hitFound = false;
    const steps = Math.max(1, Math.ceil(distance / 10));
    let hitU = u, hitV = v;
    for (let i = steps; i >= 1; i--) {
      const tu = mix(ou, u, i / steps), tv = mix(ov, v, i / steps);
      if (!hitFn || hitFn(clamp(tu / bambooSourceW, 0, 1), clamp(tv / bambooSourceH, 0, 1))) {
        hitU = tu; hitV = tv; hitFound = true; break;
      }
    }
    if (!hitFound) return false;

    const f = samplePointField(hitU, hitV);
    const isArch = f.wa >= f.wl;
    const beam = isArch ? arch : low;
    const bData = isArch ? f.arch : f.low;
    const sHit = bData.s;
    if (sHit < 0.08) return false;

    const dux = u - ou, duy = v - ov;
    const dtMs = Math.max(time - old.time, 9);
    const speed = distance / dtMs;
    const swipeGain = clamp(distance / 32, 0.25, 1.0) * (0.55 + 0.65 * smooth(speed / 0.85));

    // True directional projection of cursor momentum onto local elastic beam normal & tangent!
    const normPush = (dux * bData.nx + duy * bData.ny) / Math.max(1, Math.hypot(dux, duy));
    const tangPush = (dux * bData.tx + duy * bData.ty) / Math.max(1, Math.hypot(dux, duy));
    // Gentle side sway even when gliding strictly horizontally along the arch.
    const driveN = (Math.abs(normPush) > 0.15 ? normPush : normPush + (tangPush >= 0 ? -0.35 : 0.35)) * swipeGain;
    const driveT = tangPush * swipeGain;

    // Mode 1 (fundamental bow) + Mode 2 (opposite-signed inertia lag near mid-span -> real whip!)
    const w1 = phi1(sHit);
    const w2 = phi2(sHit);
    const impulse = isArch ? 360 : 295;
    beam.v1 = clamp(beam.v1 + driveN * w1 * impulse, -340, 340);
    beam.v2 = clamp(beam.v2 + driveN * w2 * impulse * 1.15, -260, 260);
    beam.vx = clamp(beam.vx + driveT * sHit * 180, -210, 210);
    // Reaction torque softly leans the clamped upright stalk!
    trunk.v = clamp(trunk.v + dux / Math.max(1, distance) * swipeGain * sHit * 48, -68, 68);

    // Trigger soft localized traveling brush flex right where the hand touched.
    const dent = dents[nextDent];
    nextDent = (nextDent + 1) % dents.length;
    dent.s = clamp(sHit, 0.20, 0.92);
    dent.wArch = isArch ? 1 : 0;
    dent.wLow = isArch ? 0 : 1;
    dent.vel = clamp(dent.vel + driveN * 240, -230, 230);

    // Per-region & spot snow shedding when brushing snowy bamboo.
    if (recordSnow) {
      const shake = clamp(Math.abs(driveN) * 0.65 + swipeGain * 0.28, 0, 0.92);
      if (shake > 0.14) {
        beam.shed = clamp(beam.shed + shake * 0.48, 0, 0.92);
        shedSpot = { u: hitU / bambooSourceW, v: hitV / bambooSourceH, amount: clamp(shedSpot.amount + shake * 0.65, 0, 0.95) };
        if (shake > 0.22 && time - lastSnowBurst > 105) {
          snowBursts.push({
            u: clamp(hitU / bambooSourceW, 0, 1),
            v: clamp(hitV / bambooSourceH, 0, 1),
            vx: clamp(dx / dtMs * 40, -90, 90),
            vy: clamp(dy / dtMs * 30, -45, 78),
            power: shake,
          });
          if (snowBursts.length > 14) snowBursts.shift();
          lastSnowBurst = time;
        }
      }
    }

    const elapsed = time - lastHit;
    const bName = isArch ? 'arch' : 'lower';
    swipeWork = (bName === lastBeam && elapsed < 260 ? swipeWork * Math.exp(-elapsed / 420) : 0) + swipeGain * smooth((speed - 0.36) / 0.8);
    lastHit = time;
    lastBeam = bName;
    if (swipeWork > 1.35 && time - lastRelease > 3600) {
      // Pick closest hanging tip to the brushed spot for a seamless real-tip launch.
      let bestTip = tipSites[0], bestD = Infinity;
      for (const ts of tipSites) {
        const d = Math.hypot(ts.px - hitU, ts.py - hitV);
        if (d < bestD) { bestD = d; bestTip = ts; }
      }
      queuedRelease = { tipIdx: bestTip.idx, direction: dx >= 0 ? 1 : -1, time: time + 65 };
      lastRelease = time;
      swipeWork = 0;
    }
    active = true;
    return true;
  }

  function stepBeam(b, dt, w1, z1, w2, z2, wx, zx, maxQ1, maxQ2, maxQx) {
    b.v1 -= (b.q1 * w1 * w1 + b.v1 * 2 * z1 * w1) * dt;
    b.q1 = clamp(b.q1 + b.v1 * dt, -maxQ1, maxQ1);
    if (Math.abs(b.q1) < 0.04 && Math.abs(b.v1) < 0.25) b.q1 = b.v1 = 0;

    b.v2 -= (b.q2 * w2 * w2 + b.v2 * 2 * z2 * w2) * dt;
    b.q2 = clamp(b.q2 + b.v2 * dt, -maxQ2, maxQ2);
    if (Math.abs(b.q2) < 0.04 && Math.abs(b.v2) < 0.25) b.q2 = b.v2 = 0;

    b.vx -= (b.qx * wx * wx + b.vx * 2 * zx * wx) * dt;
    b.qx = clamp(b.qx + b.vx * dt, -maxQx, maxQx);
    if (Math.abs(b.qx) < 0.04 && Math.abs(b.vx) < 0.25) b.qx = b.vx = 0;

    return Boolean(b.q1 || b.v1 || b.q2 || b.v2 || b.qx || b.vx);
  }

  function step(dt) {
    active = false;
    // Heavy, poised bamboo elasticity: smooth yield + at most 1 gentle settle, zero hinge rattle!
    if (stepBeam(arch, dt, 2.55, 0.68, 5.4, 0.64, 2.8, 0.72, 115, 48, 62)) active = true;
    if (stepBeam(low,  dt, 2.95, 0.70, 5.9, 0.66, 3.1, 0.74, 88, 36, 48)) active = true;

    trunk.v -= (trunk.q * 1.95 * 1.95 + trunk.v * 2 * 0.76 * 1.95) * dt;
    trunk.q = clamp(trunk.q + trunk.v * dt, -26, 26);
    if (Math.abs(trunk.q) < 0.03 && Math.abs(trunk.v) < 0.15) trunk.q = trunk.v = 0;
    if (trunk.q || trunk.v) active = true;

    for (const d of dents) {
      d.vel -= (d.amp * 3.6 * 3.6 + d.vel * 2 * 0.76 * 3.6) * dt;
      d.amp = clamp(d.amp + d.vel * dt, -42, 42);
      // Gently carry elastic dent outward toward the tip as it settles!
      if (Math.abs(d.amp) > 0.2) d.s = Math.min(0.98, d.s + dt * 0.16);
      if (Math.abs(d.amp) < 0.04 && Math.abs(d.vel) < 0.25) d.amp = d.vel = 0;
      if (d.amp || d.vel) active = true;
    }
  }

  function stepSnow(dt, refillRate = 1) {
    let any = false;
    for (const b of [arch, low]) {
      if (b.shed > 0) {
        b.shed = Math.max(0, b.shed - dt * 0.022 * refillRate);
        if (b.shed > 0.002) any = true; else b.shed = 0;
      }
    }
    if (shedSpot.amount > 0) {
      shedSpot.amount = Math.max(0, shedSpot.amount - dt * 0.024 * refillRate);
      if (shedSpot.amount > 0.002) any = true; else shedSpot.amount = 0;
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
    for (const b of [arch, low]) { b.q1 = b.v1 = b.q2 = b.v2 = b.qx = b.vx = b.windBend = b.shed = 0; }
    trunk.q = trunk.v = 0;
    for (const d of dents) { d.amp = d.vel = 0; }
    shedSpot.amount = 0;
    snowBursts.length = 0;
    previous = queuedRelease = null;
    swipeWork = 0;
    lastHit = lastRelease = lastSnowBurst = -Infinity;
    lastBeam = '';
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
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, BAMBOO_BEAM_VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, BAMBOO_BEAM_FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));

    const uniformNames = [
      'u_rect', 'u_size', 'u_srcSize', 'u_archState', 'u_lowState', 'u_trunkState',
      'u_dent0', 'u_dent1', 'u_time', 'u_rustle', 'u_tex', 'u_dryTex', 'u_rain',
      'u_snowMode', 'u_snowCover', 'u_shedInfo', 'u_beamShed', 'u_dusk', 'u_night',
      'u_lightOn', 'u_texelStep',
    ];
    const U = {};
    for (const n of uniformNames) U[n] = gl.getUniformLocation(prog, n);
    const attrs = {
      a_uv: gl.getAttribLocation(prog, 'a_uv'),
      a_beamS: gl.getAttribLocation(prog, 'a_beamS'),
      a_beamW: gl.getAttribLocation(prog, 'a_beamW'),
      a_archDir: gl.getAttribLocation(prog, 'a_archDir'),
      a_lowDir: gl.getAttribLocation(prog, 'a_lowDir'),
      a_trunkS: gl.getAttribLocation(prog, 'a_trunkS'),
    };

    // Build static 64x40 continuous mesh with precomputed Euler-Bernoulli beam fields.
    // Interleaved stride = 15 floats: uv(2), beamS(2), beamW(2), archDir(4), lowDir(4), trunkS(1)
    const nx = 64, ny = 40;
    const verts = [];
    const pushVertex = (u, v) => {
      const f = samplePointField(u * bambooSourceW, v * bambooSourceH);
      verts.push(
        u, v,
        f.sa, f.sl,
        f.wa, f.wl,
        f.arch.tx, f.arch.ty, f.arch.nx, f.arch.ny,
        f.low.tx, f.low.ty, f.low.nx, f.low.ny,
        f.trunkS
      );
    };
    for (let j = 0; j < ny; j++) {
      const v0 = j / ny, v1 = (j + 1) / ny;
      for (let i = 0; i < nx; i++) {
        const u0 = i / nx, u1 = (i + 1) / nx;
        pushVertex(u0, v0); pushVertex(u1, v0); pushVertex(u0, v1);
        pushVertex(u0, v1); pushVertex(u1, v0); pushVertex(u1, v1);
      }
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);

    glState = { prog, U, attrs, buf, count: verts.length / 15, stride: 15 * 4 };
    return glState;
  }

  function renderGL(scene, artwork, dryArtwork, state) {
    const G = ensureGL();
    if (!G || !artwork?.canopyTex || !dryArtwork?.canopyTex) return;
    const { x, y, w, h, dpr } = scene;
    const { bends, press, elapsed, mode, snowCover, rainWet, lightOn, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion } = state;

    const weight = reduceMotion ? 0.29 : 1;
    const wArch = windFn ? windFn(elapsed - 0.04, 2, 0.35) : 0;
    const pArch = pointerWindFn ? pointerWindFn(elapsed - 0.04, 0.35) : 0;
    const wLow  = windFn ? windFn(elapsed - 0.10, 1, 0.72) : 0;
    const pLow  = pointerWindFn ? pointerWindFn(elapsed - 0.10, 0.72) : 0;
    const droop = weatherFn ? clamp(weatherFn(elapsed - 0.06), 0, 1) * 32 * intensity * weight : 0;

    // Gentle wind-driven bow along the clamped elastic beams (positive = downward/outward droop).
    arch.windBend = (bends[2] * 380 + (wArch + pArch) * 26 * intensity) * weight + droop;
    low.windBend  = (bends[1] * 280 + (wLow + pLow) * 18 * intensity) * weight + droop * 0.7;
    lastRustle = clamp(press[2], 0, 1.3) * leafAmt * weight;
    lastTime = elapsed;

    updateTipSites();

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(G.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.buf);
    const bind = (loc, size, offsetFloats) => {
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, G.stride, offsetFloats * 4);
    };
    bind(G.attrs.a_uv, 2, 0);
    bind(G.attrs.a_beamS, 2, 2);
    bind(G.attrs.a_beamW, 2, 4);
    bind(G.attrs.a_archDir, 4, 6);
    bind(G.attrs.a_lowDir, 4, 10);
    bind(G.attrs.a_trunkS, 1, 14);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dryArtwork.canopyTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, artwork.canopyTex);

    const U = G.U;
    gl.uniform1i(U.u_tex, 0);
    gl.uniform1i(U.u_dryTex, 1);
    gl.uniform4f(U.u_rect, x * dpr, (y || 0) * dpr, w * dpr, h * dpr);
    gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
    gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
    gl.uniform2f(U.u_texelStep, 1 / bambooSourceW, 1 / bambooSourceH);
    gl.uniform4f(U.u_archState, arch.q1, arch.q2, arch.qx, arch.windBend);
    gl.uniform4f(U.u_lowState, low.q1, low.q2, low.qx, low.windBend);
    gl.uniform2f(U.u_trunkState, trunk.q - (bends[2] * 28), Math.abs(trunk.q) * 0.08);
    gl.uniform4f(U.u_dent0, dents[0].s, dents[0].amp, dents[0].wArch, dents[0].wLow);
    gl.uniform4f(U.u_dent1, dents[1].s, dents[1].amp, dents[1].wArch, dents[1].wLow);
    gl.uniform1f(U.u_time, elapsed);
    gl.uniform1f(U.u_rustle, lastRustle);
    gl.uniform1f(U.u_rain, rainWet);
    gl.uniform1f(U.u_snowMode, Number(mode === 'snow' && Boolean(artwork.snowTex)));
    gl.uniform1f(U.u_snowCover, snowCover);
    gl.uniform3f(U.u_shedInfo, shedSpot.u, shedSpot.v, shedSpot.amount);
    gl.uniform2f(U.u_beamShed, arch.shed, low.shed);
    gl.uniform1f(U.u_dusk, Number(mode === 'dusk'));
    gl.uniform1f(U.u_night, Number(mode === 'night'));
    gl.uniform1f(U.u_lightOn, Number(lightOn));

    gl.drawArrays(gl.TRIANGLES, 0, G.count);
  }

  function weatherPosition(site, scene) {
    if (!site || !scene) return [0, 0];
    const [dx, dy] = evalDisplacement(site.px, site.py);
    return [scene.x + (site.px + dx) / bambooSourceW * scene.w, (scene.y || 0) + (site.py + dy) / bambooSourceH * scene.h];
  }

  function getLiveSites() {
    return tipSites.map((s) => ({
      ...s,
      sprayIdx: s.idx,
      px: s.tipX, py: s.tipY,
      x: s.tipX / bambooSourceW,
      y: s.tipY / bambooSourceH,
    }));
  }

  return {
    sprays: tipSites,
    tipSites,
    canopySites: tipSites,
    getLiveSites,
    move, step, stepSnow, takeSnowBursts, takeRelease, clear,
    renderGL, weatherPosition, evalDisplacement,
    forgetPointer() { previous = null; },
    get active() { return active || Boolean(queuedRelease); },
    get hasSnowShed() { return arch.shed > 0.002 || low.shed > 0.002 || shedSpot.amount > 0.002; },
  };
}
