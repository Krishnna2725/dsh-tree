// Articulated Qingzhu (bamboo) canopy rig on the ORIGINAL layered paintings.
// Segments assets/bamboo/{back,middle,front}.png (plus aligned rain/snow layers)
// via the lossless RGB mask image assets/bamboo/rig-masks.png (R=back, G=middle, B=front).
// At rest every piece renders at its exact painted position (100% original artwork);
// under wind or mouse brushing, culms bend as smooth elastic cantilevers while
// each of the 20 leaf clusters pivots crisply around its bamboo node.
const bambooSourceW = 1618, bambooSourceH = 972;

// Exact measured leaf rects [sx, sy, w, h, px, py] from assets/bamboo/atlas.png row 2.
const bambooAtlasLeaves = {
  leafRed:   [66, 909, 282, 294, 347, 916],
  leafGold:  [487, 911, 282, 286, 768, 918],
  leafAmber: [911, 909, 274, 293, 1184, 915],
};

// 20 real, non-repeating bamboo leaf clusters traced from the original artwork.
const bambooClusterDefs = [
  // Layer 0 (back, R channel)
  { layer: 0, id: 1, name: 'B_far_left',       bbox: [147, 137, 665, 486], pivot: [580, 240],  tip: [240, 480] },
  { layer: 0, id: 2, name: 'B_upper_left',     bbox: [359, 27, 366, 199],  pivot: [770, 185],  tip: [440, 120] },
  { layer: 0, id: 3, name: 'B_mid_left',       bbox: [506, 132, 489, 341], pivot: [855, 195],  tip: [695, 385] },
  { layer: 0, id: 4, name: 'B_center',         bbox: [776, 132, 588, 338], pivot: [1095, 175], tip: [965, 380] },
  { layer: 0, id: 5, name: 'B_top_right',      bbox: [942, 1, 464, 265],   pivot: [1270, 165], tip: [1100, 65] },
  { layer: 0, id: 6, name: 'B_lower_right',    bbox: [978, 272, 507, 560], pivot: [1340, 320], tip: [1085, 700] },
  // Layer 1 (middle, G channel)
  { layer: 1, id: 1, name: 'M_far_left',       bbox: [147, 163, 515, 460], pivot: [560, 250],  tip: [255, 480] },
  { layer: 1, id: 2, name: 'M_upper_left',     bbox: [360, 27, 394, 267],  pivot: [750, 192],  tip: [480, 125] },
  { layer: 1, id: 3, name: 'M_mid_left',       bbox: [492, 141, 429, 432], pivot: [835, 192],  tip: [695, 455] },
  { layer: 1, id: 4, name: 'M_upper_mid',      bbox: [685, 3, 329, 214],   pivot: [1045, 168], tip: [850, 75] },
  { layer: 1, id: 5, name: 'M_center_right',   bbox: [817, 140, 491, 329], pivot: [1065, 182], tip: [955, 415] },
  { layer: 1, id: 6, name: 'M_top_right',      bbox: [972, 1, 393, 242],   pivot: [1225, 172], tip: [1100, 65] },
  { layer: 1, id: 7, name: 'M_lower_mid',      bbox: [951, 181, 465, 444], pivot: [1315, 345], tip: [1125, 445] },
  { layer: 1, id: 8, name: 'M_lower_tip',      bbox: [978, 461, 282, 371], pivot: [1225, 455], tip: [1095, 725] },
  // Layer 2 (front, B channel)
  { layer: 2, id: 1, name: 'F_far_upper_left', bbox: [686, 3, 450, 258],   pivot: [960, 174],  tip: [720, 115] },
  { layer: 2, id: 2, name: 'F_far_lower_left', bbox: [559, 188, 486, 385], pivot: [960, 176],  tip: [680, 445] },
  { layer: 2, id: 3, name: 'F_top_right',      bbox: [1078, 0, 492, 200],  pivot: [1340, 136], tip: [1200, 45] },
  { layer: 2, id: 4, name: 'F_mid_drop',       bbox: [809, 165, 508, 339], pivot: [1210, 192], tip: [990, 395] },
  { layer: 2, id: 5, name: 'F_lower_hang',     bbox: [951, 364, 322, 467], pivot: [1285, 365], tip: [1085, 715] },
  { layer: 2, id: 6, name: 'F_right_hang',     bbox: [1096, 98, 443, 564], pivot: [1405, 255], tip: [1345, 555] },
];

// Shared mask + weather lighting fragment shader for both culms and clusters.
const BAMBOO_MASK_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_dryTex;
uniform sampler2D u_mask;
uniform vec3 u_channel;     // (1,0,0) back, (0,1,0) middle, (0,0,1) front
uniform highp vec2 u_srcSize; // 1618, 972 (match vertex shader precision)
uniform float u_pieceId;    // 0 = culm, 1..K = cluster
uniform highp vec2 u_pivot; // source px node pivot (match vertex shader precision)
uniform float u_time;
uniform float u_seed;
uniform float u_rain;
uniform float u_snowMode;
uniform float u_snowCover;
uniform float u_sprayShed;
uniform float u_dusk;
uniform float u_night;
uniform float u_lightOn;
uniform float u_tier;
uniform vec2 u_texelStep;
void main(){
  float pieceId = floor(dot(texture2D(u_mask, v_uv).rgb, u_channel) * 255.0 + 0.5);
  bool keep = abs(pieceId - u_pieceId) < 0.5;
  if (!keep && u_pieceId > 0.5 && pieceId < 0.5) {
    float dNode = length(v_uv * u_srcSize - u_pivot);
    if (dNode < 7.5) keep = true;
  }
  if (!keep) discard;
  vec4 col = texture2D(u_tex, v_uv);
  if (col.a < 0.004) discard;
  if (u_snowMode > 0.5) {
    vec4 dryCol = texture2D(u_dryTex, v_uv);
    vec3 coolDry = vec3(dryCol.r * 0.92, dryCol.g * 0.93, min(dryCol.a, dryCol.b * 1.08 + 0.022 * dryCol.a));
    float whiteness = clamp((min(col.r, min(col.g, col.b)) - coolDry.b) * 1.65 + clamp(col.a - dryCol.a, 0.0, 1.0) * 0.75, 0.0, 1.0);
    float effCover = clamp(u_snowCover * (1.0 - u_sprayShed * 0.92), 0.0, 1.0);
    float ridge = smoothstep(0.14, 0.92, whiteness);
    float isSnow = smoothstep(0.08, 0.28, whiteness);
    float snowAmt = smoothstep(0.0, 0.96, effCover * (0.72 + 0.42 * ridge)) * smoothstep(0.0, 0.14, effCover);
    float settle = mix(0.35 + 0.65 * effCover, snowAmt, isSnow);
    col = mix(vec4(coolDry, dryCol.a), col, settle);
  } else if (u_rain > 0.01 && col.a > 0.02) {
    float aboveA = texture2D(u_tex, clamp(v_uv - vec2(0.0, u_texelStep.y * 3.0), 0.0, 1.0)).a;
    float topRim = clamp(col.a - aboveA, 0.0, 1.0);
    float wave = sin(v_uv.x * 14.0 - u_time * 1.4 + v_uv.y * 9.0 + u_seed);
    float tilt = smoothstep(-0.35, 0.85, wave);
    float depthScale = u_tier < 0.5 ? 0.45 : (u_tier < 1.5 ? 0.78 : 1.0);
    float sheen = u_rain * depthScale * (topRim * (0.13 + 0.12 * tilt) + 0.024 * tilt);
    col.rgb = min(vec3(col.a), col.rgb + vec3(0.74, 0.86, 0.96) * sheen * col.a);
  } else if (u_dusk > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    float sunAboveA = texture2D(u_tex, clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.0), 0.0, 1.0)).a;
    float sunEdge = clamp(col.a - sunAboveA, 0.0, 1.0);
    float sunExposure = smoothstep(0.95, 0.10, u_seed * 0.03 + v_uv.x * 0.35);
    float shimmer = 0.55 + 0.45 * sin(u_time * 1.5 + u_seed * 1.7);
    float depthScale = u_tier < 0.5 ? 0.55 : (u_tier < 1.5 ? 0.82 : 1.0);
    vec3 shadowTone = vec3(rgb.r * 0.80 + 0.04, rgb.g * 0.72 + 0.01, rgb.b * 0.76 + 0.05);
    vec3 litTone = mix(shadowTone, vec3(min(1.0, rgb.r * 1.16 + 0.06), min(1.0, rgb.g * 0.98 + 0.02), rgb.b * 0.70), 0.68);
    vec3 rimGlow = vec3(1.0, 0.74, 0.40) * (sunEdge * (0.24 + 0.16 * shimmer) + 0.05 * shimmer) * depthScale;
    vec3 subsurface = vec3(0.92, 0.58, 0.22) * (0.09 * shimmer * sunExposure);
    vec3 outRgb = mix(shadowTone, litTone + rimGlow + subsurface, u_lightOn);
    col.rgb = clamp(outRgb, 0.0, 1.0) * col.a;
  } else if (u_night > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    float moonAboveA = texture2D(u_tex, clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.5), 0.0, 1.0)).a;
    float moonEdge = clamp(col.a - moonAboveA, 0.0, 1.0);
    float glint = 0.55 + 0.45 * sin(u_time * 1.1 + u_seed * 2.1);
    float depthScale = u_tier < 0.5 ? 0.50 : (u_tier < 1.5 ? 0.80 : 1.0);
    vec3 nightBase = vec3(rgb.r * 0.46 + 0.03, rgb.g * 0.52 + 0.04, rgb.b * 0.68 + 0.09);
    vec3 nightShadow = mix(nightBase, vec3(0.08, 0.14, 0.24), 0.30);
    vec3 silverRim = vec3(0.76, 0.88, 0.99) * (moonEdge * (0.30 + 0.20 * glint) + 0.05 * glint) * depthScale;
    vec3 coolSheen = vec3(0.46, 0.68, 0.86) * (0.055 * depthScale);
    vec3 outRgb = mix(nightShadow, nightShadow + silverRim + coolSheen, u_lightOn);
    col.rgb = clamp(outRgb, 0.0, 1.0) * col.a;
  }
  gl_FragColor = col;
}`;

const BAMBOO_CULM_VS = `
attribute vec2 a_uv;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform float u_bend;
varying vec2 v_uv;
void main(){
  v_uv = a_uv;
  float free = clamp(1.0 - a_uv.x / 0.972, 0.0, 1.0);
  vec2 p = vec2(
    a_uv.x * u_rect.z - u_bend * 0.07 * pow(free, 1.8) * u_rect.z,
    a_uv.y * u_rect.w + u_bend * 0.52 * pow(free, 1.4) * u_rect.w
  );
  vec2 screen = u_rect.xy + p;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

const BAMBOO_CLUSTER_VS = `
attribute vec2 a_local;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;   // 1618, 972
uniform vec4 u_bbox;      // x0, y0, w, h in source px
uniform vec2 u_pivot;     // node pivot in source px
uniform vec2 u_stemDir;   // unit vector pivot->tip
uniform float u_stemLen;  // distance pivot->tip in source px
uniform vec2 u_attach;    // culm-bent pivot in source px
uniform float u_angle;    // rigid rotation around pivot
uniform float u_whip;     // subtle tip-only elastic deflection in source px
varying vec2 v_uv;
void main(){
  vec2 srcPx = u_bbox.xy + a_local * u_bbox.zw;
  v_uv = srcPx / u_srcSize;
  vec2 d = srcPx - u_pivot;
  float s = clamp(dot(d, u_stemDir) / max(u_stemLen, 1.0), 0.0, 1.0);
  vec2 perp = vec2(-u_stemDir.y, u_stemDir.x);
  d += perp * (u_whip * s * s);
  float c = cos(u_angle), sn = sin(u_angle);
  vec2 rot = vec2(c * d.x - sn * d.y, sn * d.x + c * d.y);
  vec2 worldSrc = u_attach + rot;
  vec2 screen = u_rect.xy + (worldSrc / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

function createBambooRig(gl) {
  const sprays = bambooClusterDefs.map((def, index) => {
    const [px, py] = def.pivot;
    const [tx, ty] = def.tip;
    const dx = tx - px, dy = ty - py;
    const len = Math.hypot(dx, dy);
    return {
      ...def,
      index,
      tier: def.layer,
      stemDir: [dx / len, dy / len],
      stemLen: len,
      freeX: clamp(1 - px / 1570, 0, 1),
      freq: 6.6 + (index % 5) * 0.56 + (def.layer === 0 ? 0 : def.layer === 1 ? 0.28 : 0.52),
      damp: 0.42 + (index % 3) * 0.04,
      phase: index * 1.97,
      angle: 0, velocity: 0, whip: 0, whipVel: 0,
      snowShed: 0,
      worldAngle: 0,
      liveX: px, liveY: py,
      tipX: tx, tipY: ty,
      tipVx: 0, tipVy: 0,
    };
  });

  // Subtle elastic culm recoil on brisk spray flicks.
  let culmAngle = 0, culmVel = 0;
  let active = false;
  let previous = null;
  let lastSnowBurst = -Infinity;
  const snowBursts = [];
  let queuedRelease = null;
  let lastRelease = -Infinity;
  let swipeWork = 0, lastHit = -Infinity, lastSpray = -1;

  // Exposed lower cluster tips for raindrop hanging & snow landings.
  const tipSites = [0, 2, 3, 5, 6, 8, 10, 13, 15, 17, 18, 19].map((idx) => ({
    sprayIdx: idx, px: sprays[idx].tipX, py: sprays[idx].tipY, layer: sprays[idx].layer,
  }));

  // Rare leaf release sites linked directly to real moving cluster tips.
  const leafKeys = ['leafRed', 'leafGold', 'leafAmber'];
  const canopySites = [0, 2, 5, 6, 8, 10, 12, 13, 15, 17, 18, 19].map((idx, k) => {
    const s = sprays[idx];
    const leafKey = leafKeys[k % leafKeys.length];
    return {
      sprayIdx: idx, px: s.tipX, py: s.tipY, layer: s.layer,
      leafKey,
      sprite: bambooAtlasLeaves[leafKey],
      sx: 0.165, sy: 0.165,
    };
  });

  function culmDisplace(x, y, bend) {
    const free = clamp(1 - x / 1572, 0, 1);
    const totalBend = bend + culmAngle * 0.55;
    return [
      x - totalBend * 0.07 * Math.pow(free, 1.8) * bambooSourceW,
      y + totalBend * 0.52 * Math.pow(free, 1.4) * bambooSourceH,
    ];
  }

  function updateClusterPose(s, bend, press, time, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion) {
    const prevTx = s.tipX, prevTy = s.tipY;
    const [ax, ay] = culmDisplace(s.pivot[0], s.pivot[1], bend);
    const lag = s.layer === 0 ? 0.15 : s.layer === 1 ? 0.08 : 0.03;
    const xNorm = s.pivot[0] / bambooSourceW;
    const wForce = windFn ? windFn(time - lag, s.layer === 0 ? 1 : 2, xNorm) : 0;
    const pForce = pointerWindFn ? pointerWindFn(time - lag, xNorm) : 0;
    const force = wForce + pForce;
    const droop = weatherFn ? -0.05 * clamp(weatherFn(time - lag), 0, 1) * intensity * (reduceMotion ? 0.29 : 1) : 0;
    const weight = reduceMotion ? 0.29 : 1;
    const windAng = 0.15 * force * (0.45 + 0.65 * s.freeX) * intensity * weight + droop;
    const rustle = (0.012 + 0.022 * s.freeX) * Math.sin(time * (2.3 + (s.index % 4) * 0.45) + s.phase) * clamp(press, 0, 1.3) * leafAmt * weight;
    const worldAngle = windAng + rustle + s.angle;
    s.liveX = ax;
    s.liveY = ay;
    s.worldAngle = worldAngle;
    const c = Math.cos(worldAngle), sn = Math.sin(worldAngle);
    const lx = s.stemDir[0] * s.stemLen;
    const ly = s.stemDir[1] * s.stemLen;
    s.tipX = ax + c * lx - sn * ly;
    s.tipY = ay + sn * lx + c * ly;
    s.tipVx = clamp((s.tipX - prevTx) * 30, -80, 80);
    s.tipVy = clamp((s.tipY - prevTy) * 30, -80, 80);
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    return [Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)), t];
  }

  function move(clientX, clientY, time, scene, recordSnow = false) {
    const old = previous;
    if (old && time - old.time <= 150 && Math.hypot(clientX - old.x, clientY - old.y) < 1.5) return false;
    previous = { x: clientX, y: clientY, time };
    if (!old || time - old.time > 150 || !scene) return false;
    const dx = clientX - old.x, dy = clientY - old.y;
    const distance = Math.hypot(dx, dy);
    const sy = scene.y || 0;
    if (distance > 165 || Math.min(clientY, old.y) > sy + scene.height + 24) return false;

    const u = (clientX - scene.x) / scene.w * bambooSourceW;
    const v = (clientY - sy) / scene.h * bambooSourceH;
    const ou = (old.x - scene.x) / scene.w * bambooSourceW;
    const ov = (old.y - sy) / scene.h * bambooSourceH;
    const dux = u - ou, duy = v - ov;
    const dtMs = Math.max(time - old.time, 9);
    const speed = distance / dtMs;
    const midX = (u + ou) * 0.5, midY = (v + ov) * 0.5;

    let hitAny = false;
    let bestHit = null, bestScore = 0;
    // Traverse front-to-back so overlapping front clusters receive primary impulse.
    for (let i = sprays.length - 1; i >= 0; i--) {
      const s = sprays[i];
      const [dist, t] = distToSegment(midX, midY, s.liveX, s.liveY, s.tipX, s.tipY);
      const radius = 64 + Math.min(20, s.stemLen * 0.06);
      if (dist > radius) continue;
      const armX = midX - s.liveX, armY = midY - s.liveY;
      const leverage = Math.max(26, Math.hypot(armX, armY));
      const cross = (armX * duy - armY * dux) / (leverage * Math.max(1, Math.hypot(dux, duy)));
      let crossEff = cross;
      if (Math.abs(cross) < 0.22) {
        const stemSide = (midX - s.liveX) * s.stemDir[1] - (midY - s.liveY) * s.stemDir[0];
        crossEff = cross + (stemSide >= 0 ? 1 : -1) * (0.22 - Math.abs(cross)) * 1.25;
      }
      const strength = (1 - dist / radius * 0.52) * (0.40 + 0.60 * t) * clamp(distance / 28, 0.25, 1.0) * (0.65 + 0.55 * smooth(speed / 0.9));
      const imp = clamp(crossEff * 6.4 * strength, -4.0, 4.0);
      s.velocity = clamp(s.velocity + imp, -7.0, 7.0);
      s.whipVel = clamp(s.whipVel + imp * 18, -72, 72);
      culmVel = clamp(culmVel + imp * 0.005 * (0.3 + 0.7 * s.freeX), -0.045, 0.045);
      hitAny = true;

      if (recordSnow) {
        const shake = clamp(Math.abs(imp) * 0.45 + strength * 0.25, 0, 0.92);
        if (shake > 0.12) {
          s.snowShed = clamp(s.snowShed + shake * 0.62, 0, 0.94);
          if (shake > 0.20 && time - lastSnowBurst > 105) {
            snowBursts.push({
              u: clamp(mix(s.liveX, s.tipX, 0.62) / bambooSourceW, 0, 1),
              v: clamp(mix(s.liveY, s.tipY, 0.62) / bambooSourceH, 0, 1),
              vx: clamp(dx / dtMs * 40, -90, 90),
              vy: clamp(dy / dtMs * 30, -45, 78),
              power: shake,
            });
            if (snowBursts.length > 14) snowBursts.shift();
            lastSnowBurst = time;
          }
        }
      }

      if (strength > bestScore) { bestScore = strength; bestHit = s; }
    }

    if (hitAny && bestHit) {
      // Subtle 12% sympathetic sway only to neighboring clusters on the same/adjacent layer.
      for (const other of sprays) {
        if (other === bestHit) continue;
        const d = Math.hypot(other.liveX - bestHit.liveX, other.liveY - bestHit.liveY);
        if (d < 130 && Math.abs(other.layer - bestHit.layer) <= 1) {
          const share = (1 - d / 130) * 0.12;
          other.velocity = clamp(other.velocity + bestHit.velocity * share * 0.35, -7.0, 7.0);
        }
      }
      const elapsed = time - lastHit;
      swipeWork = (bestHit.index === lastSpray && elapsed < 260 ? swipeWork * Math.exp(-elapsed / 420) : 0) + bestScore * smooth((speed - 0.38) / 0.8);
      lastHit = time;
      lastSpray = bestHit.index;
      // Release at most 1 single bamboo leaf on a deliberate brisk swipe.
      if (swipeWork > 1.35 && time - lastRelease > 3600) {
        queuedRelease = { clusterIdx: bestHit.index, direction: dx >= 0 ? 1 : -1, time: time + 65 };
        lastRelease = time;
        swipeWork = 0;
      }
      active = true;
    }
    return hitAny;
  }

  function step(dt) {
    active = false;
    culmVel -= (culmAngle * 5.2 * 5.2 + culmVel * 2 * 0.64 * 5.2) * dt;
    culmAngle = clamp(culmAngle + culmVel * dt, -0.022, 0.022);
    if (Math.abs(culmAngle) < 0.0001 && Math.abs(culmVel) < 0.001) culmAngle = culmVel = 0;
    if (culmAngle || culmVel) active = true;

    for (const s of sprays) {
      const f = s.freq;
      s.velocity -= (s.angle * f * f + s.velocity * 2 * s.damp * f) * dt;
      s.angle = clamp(s.angle + s.velocity * dt, -0.45, 0.45);
      if (Math.abs(s.angle) < 0.0005 && Math.abs(s.velocity) < 0.004) s.angle = s.velocity = 0;

      const wf = f * 1.45;
      s.whipVel -= (s.whip * wf * wf + s.whipVel * 2 * 0.56 * wf) * dt;
      s.whip = clamp(s.whip + s.whipVel * dt, -8.5, 8.5);
      if (Math.abs(s.whip) < 0.04 && Math.abs(s.whipVel) < 0.4) s.whip = s.whipVel = 0;

      if (s.angle || s.velocity || s.whip || s.whipVel) active = true;
    }
  }

  function stepSnow(dt, refillRate = 1) {
    let any = false;
    for (const s of sprays) {
      if (s.snowShed > 0) {
        s.snowShed = Math.max(0, s.snowShed - dt * 0.024 * refillRate);
        if (s.snowShed > 0.002) any = true;
        else s.snowShed = 0;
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
    culmAngle = culmVel = 0;
    for (const s of sprays) {
      s.angle = s.velocity = s.whip = s.whipVel = s.snowShed = 0;
    }
    snowBursts.length = 0;
    previous = queuedRelease = null;
    swipeWork = 0;
    lastHit = lastRelease = lastSnowBurst = -Infinity;
    lastSpray = -1;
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
      for (const name of uniforms) U[name] = gl.getUniformLocation(prog, name);
      return { prog, attr: gl.getAttribLocation(prog, attr), U };
    };
    const commonU = ['u_rect', 'u_size', 'u_tex', 'u_dryTex', 'u_mask', 'u_channel', 'u_srcSize',
      'u_pieceId', 'u_pivot', 'u_time', 'u_seed', 'u_rain', 'u_snowMode', 'u_snowCover',
      'u_sprayShed', 'u_dusk', 'u_night', 'u_lightOn', 'u_tier', 'u_texelStep'];
    const culm = makeProg(BAMBOO_CULM_VS, BAMBOO_MASK_FS, 'a_uv', [...commonU, 'u_bend']);
    const cluster = makeProg(BAMBOO_CLUSTER_VS, BAMBOO_MASK_FS, 'a_local',
      [...commonU, 'u_bbox', 'u_stemDir', 'u_stemLen', 'u_attach', 'u_angle', 'u_whip']);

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
      culm, cluster,
      culmGrid: buildGrid(20, 10),
      clusterGrid: buildGrid(6, 4),
    };
    return glState;
  }

  const channels = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  function renderGL(scene, artwork, dryArtwork, maskTex, state) {
    const G = ensureGL();
    if (!G || !artwork?.textures || !dryArtwork?.textures || !maskTex) return;
    const { x, y, w, h, dpr } = scene;
    const { bends, press, elapsed, mode, snowCover, rainWet, lightOn, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion } = state;
    const bend = bends[2] + culmAngle * 0.55;
    const rectY = (y || 0) * dpr;

    for (const s of sprays) {
      updateClusterPose(s, bends[2], press[s.layer], elapsed, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion);
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const snowMode = Number(mode === 'snow' && Boolean(artwork.snowTex));
    const duskMode = Number(mode === 'dusk');
    const nightMode = Number(mode === 'night');
    const lightFlag = Number(lightOn);

    for (let layer = 0; layer < 3; layer++) {
      const ch = channels[layer];
      const tex = artwork.textures[layer];
      const dryTex = dryArtwork.textures[layer];
      if (!tex || !dryTex) continue;

      // Average snow shed across clusters on this layer for the culm beneath them.
      let shedSum = 0, shedCnt = 0;
      for (const s of sprays) {
        if (s.layer === layer) { shedSum += s.snowShed; shedCnt++; }
      }
      const culmShed = shedCnt ? clamp(shedSum / shedCnt * 1.35, 0, 0.88) : 0;

      // 1. Draw layer culm (pieceId = 0) with pure elastic cantilever bend.
      const C = G.culm;
      gl.useProgram(C.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.culmGrid.buf);
      gl.enableVertexAttribArray(C.attr);
      gl.vertexAttribPointer(C.attr, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, dryTex);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(C.U.u_tex, 0);
      gl.uniform1i(C.U.u_dryTex, 1);
      gl.uniform1i(C.U.u_mask, 2);
      gl.uniform3f(C.U.u_channel, ch[0], ch[1], ch[2]);
      gl.uniform2f(C.U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(C.U.u_texelStep, 1 / bambooSourceW, 1 / bambooSourceH);
      gl.uniform4f(C.U.u_rect, x * dpr, rectY, w * dpr, h * dpr);
      gl.uniform2f(C.U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform1f(C.U.u_bend, bend);
      gl.uniform1f(C.U.u_pieceId, 0);
      gl.uniform2f(C.U.u_pivot, 0, 0);
      gl.uniform1f(C.U.u_time, elapsed);
      gl.uniform1f(C.U.u_seed, layer * 2.1);
      gl.uniform1f(C.U.u_rain, rainWet);
      gl.uniform1f(C.U.u_snowMode, snowMode);
      gl.uniform1f(C.U.u_snowCover, snowCover);
      gl.uniform1f(C.U.u_sprayShed, culmShed);
      gl.uniform1f(C.U.u_dusk, duskMode);
      gl.uniform1f(C.U.u_night, nightMode);
      gl.uniform1f(C.U.u_lightOn, lightFlag);
      gl.uniform1f(C.U.u_tier, layer);
      gl.drawArrays(gl.TRIANGLES, 0, G.culmGrid.count);

      // 2. Draw articulated leaf clusters on top of this layer's culm.
      const P = G.cluster;
      gl.useProgram(P.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.clusterGrid.buf);
      gl.enableVertexAttribArray(P.attr);
      gl.vertexAttribPointer(P.attr, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(P.U.u_tex, 0);
      gl.uniform1i(P.U.u_dryTex, 1);
      gl.uniform1i(P.U.u_mask, 2);
      gl.uniform3f(P.U.u_channel, ch[0], ch[1], ch[2]);
      gl.uniform2f(P.U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(P.U.u_texelStep, 1 / bambooSourceW, 1 / bambooSourceH);
      gl.uniform4f(P.U.u_rect, x * dpr, rectY, w * dpr, h * dpr);
      gl.uniform2f(P.U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform1f(P.U.u_time, elapsed);
      gl.uniform1f(P.U.u_rain, rainWet);
      gl.uniform1f(P.U.u_snowMode, snowMode);
      gl.uniform1f(P.U.u_snowCover, snowCover);
      gl.uniform1f(P.U.u_dusk, duskMode);
      gl.uniform1f(P.U.u_night, nightMode);
      gl.uniform1f(P.U.u_lightOn, lightFlag);
      gl.uniform1f(P.U.u_tier, layer);
      for (const s of sprays) {
        if (s.layer !== layer) continue;
        gl.uniform1f(P.U.u_pieceId, s.id);
        gl.uniform2f(P.U.u_pivot, s.pivot[0], s.pivot[1]);
        gl.uniform4f(P.U.u_bbox, s.bbox[0], s.bbox[1], s.bbox[2], s.bbox[3]);
        gl.uniform2f(P.U.u_stemDir, s.stemDir[0], s.stemDir[1]);
        gl.uniform1f(P.U.u_stemLen, s.stemLen);
        gl.uniform2f(P.U.u_attach, s.liveX, s.liveY);
        gl.uniform1f(P.U.u_angle, s.worldAngle);
        gl.uniform1f(P.U.u_whip, s.whip + Math.sin(elapsed * 2.8 + s.phase) * 1.4 * press[layer] * leafAmt);
        gl.uniform1f(P.U.u_seed, s.index * 1.93);
        gl.uniform1f(P.U.u_sprayShed, s.snowShed);
        gl.drawArrays(gl.TRIANGLES, 0, G.clusterGrid.count);
      }
    }
  }

  function weatherPosition(site, scene) {
    if (!site || !scene) return [0, 0];
    let sx = site.px, sy = site.py;
    if (site.sprayIdx != null && sprays[site.sprayIdx]) {
      const s = sprays[site.sprayIdx];
      sx = s.tipX; sy = s.tipY;
    } else if (sx != null && sy != null) {
      let best = null, bestD = 1e9;
      for (const s of sprays) {
        if (site.layer != null && s.layer !== site.layer) continue;
        const [d] = distToSegment(sx, sy, s.pivot[0], s.pivot[1], s.tip[0], s.tip[1]);
        if (d < bestD) { bestD = d; best = s; }
      }
      if (best) {
        const dx = sx - best.pivot[0], dy = sy - best.pivot[1];
        const c = Math.cos(best.worldAngle), sn = Math.sin(best.worldAngle);
        sx = best.liveX + c * dx - sn * dy;
        sy = best.liveY + sn * dx + c * dy;
      }
    }
    return [scene.x + sx / bambooSourceW * scene.w, (scene.y || 0) + sy / bambooSourceH * scene.h];
  }

  function getLiveSites() {
    return canopySites.map((site) => {
      const s = sprays[site.sprayIdx];
      return { ...site, px: s.tipX, py: s.tipY, x: s.tipX / bambooSourceW, y: s.tipY / bambooSourceH };
    });
  }

  return {
    sprays, tipSites, canopySites, getLiveSites,
    move, step, stepSnow, takeSnowBursts, takeRelease, clear,
    renderGL, weatherPosition, culmDisplace,
    forgetPointer() { previous = null; },
    get active() { return active || Boolean(queuedRelease); },
    get hasSnowShed() { return sprays.some((s) => s.snowShed > 0.002); },
  };
}
