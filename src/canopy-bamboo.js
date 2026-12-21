// 4-Level Modular Botanical Bamboo Engine for Qingzhu (青竹).
// Zero mask slicing, zero duplicated plates, zero cardboard-block swinging.
//
// Hierarchy rendered in one unified WebGL pipeline on #tree:
//   Level 0: mist.png       (1618×972) — soft distant misty grove parallax wash
//   Level 1: culms.png      (1618×972) — right-edge culms + bare upper arch + lower cane
//   Level 2: sprigs.png     (1161×820) — 11 placed twigs from 6 unique complete sprigs
//            (2-mode clamped Euler-Bernoulli cantilever + lateral leaf-fan drag & flutter)
//   Level 3: leaves.png     (1192×616) — 10 child sub-clusters + 13 detachable hero lance leaves
//            (lighter livelier petiole springs + inertial whip from parent twigs;
//             brisk flick/gust literally detaches an attached hero leaf at t=0!)

const bambooSourceW = 1618, bambooSourceH = 972;
const bambooSprigsW = 1161, bambooSprigsH = 820;
const bambooLeavesW = 1192, bambooLeavesH = 616;

// Exact measured metadata from scratch/bamboo_modular_meta.json
const bambooSprigDefs = [
  { id: 0, rect: [0, 0, 387, 410],     pivot: [349.2, 64.2],   tip: [85.0, 367.0],  stemLen: 401.9, halfW: 132.0, sockets: [[136.6, 10.3], [225.0, 10.4], [305.4, 14.4]] },
  { id: 1, rect: [387, 0, 387, 410],   pivot: [716.5, 57.8],   tip: [464.0, 374.0], stemLen: 404.6, halfW: 141.2, sockets: [[137.6, 12.0], [226.6, 5.8],  [307.5, 8.4]]  },
  { id: 2, rect: [774, 0, 387, 410],   pivot: [1109.0, 42.3],  tip: [898.0, 373.0], stemLen: 392.3, halfW: 159.0, sockets: [[133.4, 24.0], [219.7, 16.4], [298.1, 17.3]] },
  { id: 3, rect: [0, 410, 387, 410],   pivot: [346.1, 446.9],  tip: [98.0, 785.0],  stemLen: 419.4, halfW: 157.5, sockets: [[142.6, 7.6],  [234.8, 14.8], [318.7, 15.2]] },
  { id: 4, rect: [387, 410, 387, 410], pivot: [716.6, 452.2],  tip: [470.0, 782.0], stemLen: 411.8, halfW: 144.6, sockets: [[140.0, 22.2], [230.6, 7.3],  [313.0, 9.7]]  },
  { id: 5, rect: [774, 410, 387, 410], pivot: [1112.5, 439.7], tip: [864.0, 791.0], stemLen: 430.3, halfW: 114.4, sockets: [[146.3, 3.4],  [241.0, 0.5],  [327.0, 6.9]]  },
];

const bambooSubDefs = [
  { id: 0, rect: [0, 0, 298, 308],   pivot: [273.1, 24.3],  tip: [81.0, 287.0],  stemLen: 325.5, halfW: 113.0 },
  { id: 1, rect: [298, 0, 298, 308], pivot: [551.4, 29.8],  tip: [461.0, 280.0], stemLen: 266.1, halfW: 127.9 },
  { id: 2, rect: [596, 0, 298, 308], pivot: [868.5, 27.1],  tip: [668.0, 282.0], stemLen: 324.4, halfW: 105.8 },
  { id: 3, rect: [894, 0, 298, 308], pivot: [1155.7, 30.2], tip: [926.0, 183.0], stemLen: 275.9, halfW: 118.9 },
];

// Row 1 slender lance bamboo leaves (~6:1 ratio) — shared identically with #foreground-layer!
const bambooLeafDefs = [
  { id: 0, rect: [0, 308, 298, 308],   pivot: [249.0, 339.8],  tip: [43.0, 586.0],  stemLen: 321.0, halfW: 33.3 },
  { id: 1, rect: [298, 308, 298, 308], pivot: [550.0, 342.5],  tip: [337.0, 584.0], stemLen: 322.0, halfW: 31.4 },
  { id: 2, rect: [596, 308, 298, 308], pivot: [849.9, 340.0],  tip: [634.0, 588.0], stemLen: 328.9, halfW: 37.3 },
  { id: 3, rect: [894, 308, 298, 308], pivot: [1143.3, 337.3], tip: [937.0, 589.0], stemLen: 325.4, halfW: 30.0 },
];

// 23 orderly, node-anchored interactive twigs (7 midground soft + 16 foreground crisp).
// Every single twig pivot sits squarely on a painted bamboo node of culms.png.
const bambooTwigPlacements = [
  // Midground (behind culms: 7 soft depth twigs bridging cleanly into the hand-painted mist grove)
  { name: 'arch_bg_right',       sprig: 3, parent: 'arch',  attach: [1014, 196], scale: 0.90, angle: -0.06, behind: true,  alpha: 0.50 }, // 0
  { name: 'culm_bg_upper',       sprig: 3, parent: 'culm',  attach: [1315, 118], scale: 0.88, angle:  0.24, behind: true,  alpha: 0.62 }, // 1
  { name: 'lower_bg_soft',       sprig: 3, parent: 'lower', attach: [1304, 378], scale: 0.74, angle: -0.18, behind: true,  alpha: 0.54 }, // 2
  { name: 'arch_bg_mid',         sprig: 3, parent: 'arch',  attach: [646, 198],  scale: 0.84, angle: -0.18, behind: true,  alpha: 0.46 }, // 3
  { name: 'arch_bg_left',        sprig: 3, parent: 'arch',  attach: [410, 294],  scale: 0.74, angle: -0.14, behind: true,  alpha: 0.48 }, // 4
  { name: 'arch_bg_center',      sprig: 5, parent: 'arch',  attach: [840, 182],  scale: 0.86, angle: -0.16, behind: true,  alpha: 0.48 }, // 5
  { name: 'lower_bg_mid',        sprig: 3, parent: 'lower', attach: [1180, 440], scale: 0.78, angle: -0.10, behind: true,  alpha: 0.50 }, // 6
  // Foreground (16 crisp articulated twigs forming a lush, cohesive, orderly bamboo grove)
  { name: 'arch_far_left_tip',   sprig: 0, parent: 'arch',  attach: [298, 376],  scale: 0.64, angle:  0.14, behind: false, alpha: 0.96 }, // 7
  { name: 'arch_left_crown',     sprig: 1, parent: 'arch',  attach: [396, 304],  scale: 0.68, angle:  0.56, behind: false, alpha: 0.94 }, // 8
  { name: 'arch_left_drop',      sprig: 1, parent: 'arch',  attach: [458, 270],  scale: 0.82, angle: -0.12, behind: false, alpha: 1.00 }, // 9
  { name: 'arch_mid_left_fill',  sprig: 0, parent: 'arch',  attach: [542, 232],  scale: 0.74, angle: -0.18, behind: false, alpha: 0.98 }, // 10
  { name: 'arch_crown_up',       sprig: 0, parent: 'arch',  attach: [646, 198],  scale: 0.74, angle:  0.88, behind: false, alpha: 0.96 }, // 11
  { name: 'arch_mid_hang',       sprig: 2, parent: 'arch',  attach: [736, 188],  scale: 0.88, angle: -0.26, behind: false, alpha: 1.00 }, // 12
  { name: 'arch_center_drop',    sprig: 1, parent: 'arch',  attach: [856, 184],  scale: 0.82, angle: -0.20, behind: false, alpha: 0.98 }, // 13
  { name: 'arch_right_crown',    sprig: 5, parent: 'arch',  attach: [996, 186],  scale: 0.84, angle:  0.98, behind: false, alpha: 0.95 }, // 14
  { name: 'arch_right_accent',   sprig: 4, parent: 'arch',  attach: [1014, 196], scale: 0.80, angle: -0.20, behind: false, alpha: 1.00 }, // 15
  { name: 'arch_right_under',    sprig: 5, parent: 'arch',  attach: [1132, 232], scale: 0.82, angle: -0.14, behind: false, alpha: 0.98 }, // 16
  { name: 'arch_shoulder_crown', sprig: 1, parent: 'arch',  attach: [1180, 248], scale: 0.78, angle:  0.86, behind: false, alpha: 0.95 }, // 17
  { name: 'culm_junction_spray', sprig: 2, parent: 'culm',  attach: [1378, 168], scale: 0.86, angle:  0.14, behind: false, alpha: 0.96 }, // 18
  { name: 'lower_mid_fan',       sprig: 1, parent: 'lower', attach: [1212, 412], scale: 0.84, angle:  0.22, behind: false, alpha: 1.00 }, // 19
  { name: 'lower_mid_accent',    sprig: 4, parent: 'lower', attach: [1144, 470], scale: 0.74, angle: -0.22, behind: false, alpha: 0.98 }, // 20
  { name: 'lower_tip_pendant',   sprig: 5, parent: 'lower', attach: [1072, 540], scale: 0.82, angle:  0.06, behind: false, alpha: 1.00 }, // 21
  { name: 'culm_lower_tuft',     sprig: 0, parent: 'culm',  attach: [1458, 558], scale: 0.60, angle:  0.16, behind: false, alpha: 0.88 }, // 22
];

// 21 child sub-clusters distributed across the foreground twig sockets
const bambooSubPlacements = [
  { twig: 7,  socket: 1, sub: 0, scale: 0.54, angle:  0.28, alpha: 0.96 },
  { twig: 7,  socket: 2, sub: 1, scale: 0.50, angle: -0.20, alpha: 0.94 },
  { twig: 8,  socket: 1, sub: 0, scale: 0.50, angle: -0.18, alpha: 0.94 },
  { twig: 9,  socket: 1, sub: 1, scale: 0.58, angle:  0.24, alpha: 1.00 },
  { twig: 9,  socket: 2, sub: 0, scale: 0.52, angle: -0.22, alpha: 0.94 },
  { twig: 10, socket: 1, sub: 0, scale: 0.52, angle:  0.22, alpha: 0.94 },
  { twig: 11, socket: 1, sub: 1, scale: 0.50, angle: -0.18, alpha: 0.94 },
  { twig: 12, socket: 1, sub: 2, scale: 0.58, angle:  0.22, alpha: 0.98 },
  { twig: 12, socket: 2, sub: 3, scale: 0.54, angle: -0.24, alpha: 0.98 },
  { twig: 13, socket: 1, sub: 1, scale: 0.54, angle:  0.20, alpha: 0.96 },
  { twig: 13, socket: 2, sub: 2, scale: 0.50, angle: -0.20, alpha: 0.94 },
  { twig: 14, socket: 1, sub: 0, scale: 0.50, angle: -0.16, alpha: 0.94 },
  { twig: 15, socket: 1, sub: 3, scale: 0.56, angle:  0.26, alpha: 1.00 },
  { twig: 16, socket: 1, sub: 2, scale: 0.54, angle:  0.20, alpha: 0.96 },
  { twig: 16, socket: 2, sub: 1, scale: 0.50, angle: -0.18, alpha: 0.94 },
  { twig: 17, socket: 1, sub: 1, scale: 0.52, angle: -0.18, alpha: 0.94 },
  { twig: 18, socket: 1, sub: 2, scale: 0.52, angle:  0.18, alpha: 0.96 },
  { twig: 19, socket: 1, sub: 0, scale: 0.58, angle:  0.20, alpha: 0.98 },
  { twig: 20, socket: 1, sub: 3, scale: 0.54, angle:  0.20, alpha: 0.96 },
  { twig: 21, socket: 1, sub: 2, scale: 0.56, angle: -0.20, alpha: 0.96 },
  { twig: 21, socket: 2, sub: 1, scale: 0.54, angle:  0.28, alpha: 0.96 },
];

// 18 detachable hero single slender lance leaves
const bambooHeroPlacements = [
  { twig: 7,  la: 0.92, lb:  -6, leaf: 0, scale: 0.36, angle:  0.14 },
  { twig: 7,  la: 0.72, lb:  22, leaf: 1, scale: 0.34, angle: -0.32 },
  { twig: 8,  la: 0.88, lb:   8, leaf: 0, scale: 0.35, angle:  0.12 },
  { twig: 9,  la: 0.94, lb:  -8, leaf: 2, scale: 0.38, angle: -0.10 },
  { twig: 9,  la: 0.76, lb:  28, leaf: 0, scale: 0.35, angle: -0.28 },
  { twig: 10, la: 0.90, lb:   6, leaf: 0, scale: 0.36, angle:  0.10 },
  { twig: 11, la: 0.90, lb:  10, leaf: 0, scale: 0.36, angle:  0.12 },
  { twig: 12, la: 0.95, lb:  -4, leaf: 2, scale: 0.40, angle: -0.06 },
  { twig: 12, la: 0.78, lb:  32, leaf: 1, scale: 0.36, angle: -0.34 },
  { twig: 13, la: 0.92, lb:  -8, leaf: 1, scale: 0.38, angle: -0.10 },
  { twig: 14, la: 0.88, lb: -10, leaf: 1, scale: 0.36, angle:  0.16 },
  { twig: 15, la: 0.80, lb:  -4, leaf: 3, scale: 0.40, angle:  0.08 },
  { twig: 16, la: 0.90, lb:   8, leaf: 2, scale: 0.38, angle: -0.12 },
  { twig: 18, la: 0.88, lb:  -8, leaf: 2, scale: 0.38, angle:  0.14 },
  { twig: 19, la: 0.92, lb: -12, leaf: 0, scale: 0.38, angle:  0.18 },
  { twig: 19, la: 0.76, lb:  26, leaf: 2, scale: 0.36, angle: -0.22 },
  { twig: 21, la: 0.95, lb:  -6, leaf: 1, scale: 0.40, angle:  0.06 },
  { twig: 21, la: 0.74, lb:  24, leaf: 0, scale: 0.36, angle: -0.26 },
];

// Diluted watercolor grove backdrop is now painted directly in assets/bamboo/mist.png
// (3 translucent celadon-sage vertical stalks + orderly arching pale branches) — zero stamp clutter!
const bambooBgSprigPlacements = [];
const bambooBgSubPlacements = [];

// Smooth fishing-rod cantilever kinematics for the bare bamboo canes in culms.png.
// Must match BAMBOO_CULM_VS exactly so twig bases stay 0px locked on flexing bamboo nodes!
function evalCaneDisp(x, y, archBend, lowBend, trunkLean) {
  const freeArch = clamp((1440 - x) / 1180, 0, 1);
  const wLower = smooth((y - 340) / 120) * smooth((1440 - x) / 220);
  const archY = archBend * Math.pow(freeArch, 1.55);
  const archX = -0.00055 * archBend * archBend * Math.pow(freeArch, 1.4);
  const freeLow = clamp((y - 360) / 360, 0, 1);
  const lowX = -lowBend * 0.42 * Math.pow(freeLow, 1.50);
  const lowY = lowBend * 0.62 * Math.pow(freeLow, 1.45);
  const sTrunk = clamp((860 - y) / 860, 0, 1);
  return [
    mix(archX, lowX, wLower) + trunkLean * sTrunk * sTrunk,
    mix(archY, lowY, wLower) + Math.abs(trunkLean) * 0.06 * sTrunk * sTrunk,
  ];
}

// Local cane slope delta so mounted twigs rotate seamlessly with their flexing bamboo cane.
function evalCaneSlope(x, y, parent, archBend, lowBend, trunkLean) {
  if (parent === 'culm') return trunkLean * -0.0022;
  const h = 42;
  const [x0, y0] = evalCaneDisp(x, y, archBend, lowBend, trunkLean);
  const [x1, y1] = evalCaneDisp(x - h, y, archBend, lowBend, trunkLean);
  return clamp(-Math.atan2(y1 - y0, Math.max(8, h + x0 - x1)), -0.35, 0.35);
}

// Unified weather/lighting fragment shader for mist, culms, sprigs, sub-clusters, and hero leaves.
// All shared uniforms with vertex shaders use explicit `highp` to match GLSL ES precision rules.
const BAMBOO_FS = `
precision mediump float;
varying vec2 v_uv;
varying vec2 v_worldUv;
uniform sampler2D u_tex;
uniform sampler2D u_dryTex;
uniform vec4 u_uvBounds;      // minU, minV, maxU, maxV for strict cell clamping (zero atlas bleed!)
uniform vec2 u_texelStep;     // 1/texW, 1/texH
uniform highp float u_time;
uniform float u_alpha;
uniform float u_isMist;
uniform float u_isBg;
uniform float u_isMid;
uniform float u_bgSoft;
uniform float u_dark;
uniform float u_rain;
uniform float u_snowMode;
uniform float u_snowCover;
uniform float u_sprayShed;
uniform float u_dusk;
uniform float u_night;
uniform float u_lightOn;
uniform highp float u_seed;

vec4 sampleSoft(vec2 uv) {
  vec4 c = texture2D(u_tex, uv);
  if (u_bgSoft < 0.05) return c;
  // Wide velvety wet-on-wet blur for far background washes; gentle defocus for midground.
  float spread = u_isBg > 0.5 ? (3.6 * u_bgSoft) : (1.5 * u_bgSoft);
  vec2 stepPx = u_texelStep * spread;
  vec2 u1 = clamp(uv + vec2(stepPx.x, 0.0), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u2 = clamp(uv - vec2(stepPx.x, 0.0), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u3 = clamp(uv + vec2(0.0, stepPx.y), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u4 = clamp(uv - vec2(0.0, stepPx.y), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u5 = clamp(uv + stepPx * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  vec2 u6 = clamp(uv - stepPx * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  vec2 u7 = clamp(uv + vec2(stepPx.x, -stepPx.y) * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  vec2 u8 = clamp(uv + vec2(-stepPx.x, stepPx.y) * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  return c * 0.20 +
    (texture2D(u_tex, u1) + texture2D(u_tex, u2) + texture2D(u_tex, u3) + texture2D(u_tex, u4)) * 0.12 +
    (texture2D(u_tex, u5) + texture2D(u_tex, u6) + texture2D(u_tex, u7) + texture2D(u_tex, u8)) * 0.08;
}

// Monochromatic atmospheric wash color matching each sky & theme so far bamboo
// never reads as muddy gray/dirty stamps (true East-Asian watercolor "远虚无墨").
vec3 skyWashPigment() {
  if (u_dusk > 0.5) {
    return u_dark > 0.5
      ? mix(vec3(0.56, 0.37, 0.28), vec3(0.34, 0.26, 0.30), v_worldUv.x)
      : mix(vec3(0.86, 0.69, 0.58), vec3(0.84, 0.68, 0.58), v_worldUv.x);
  }
  if (u_night > 0.5) {
    return mix(vec3(0.28, 0.40, 0.54), vec3(0.20, 0.30, 0.44), v_worldUv.x);
  }
  if (u_snowMode > 0.5) {
    return u_dark > 0.5 ? vec3(0.36, 0.45, 0.53) : vec3(0.64, 0.72, 0.80);
  }
  if (u_rain > 0.05) {
    return u_dark > 0.5 ? vec3(0.31, 0.40, 0.46) : vec3(0.58, 0.66, 0.72);
  }
  return u_dark > 0.5 ? vec3(0.36, 0.49, 0.42) : vec3(0.60, 0.68, 0.62);
}

void main(){
  vec4 col = sampleSoft(v_uv);
  if (col.a < 0.004) discard;
  // Hand-painted diluted watercolor bamboo grove backdrop (mist.png):
  // Preserve authentic internal watercolor tonal gradation while harmonizing cleanly with each sky!
  if (u_isMist > 0.5) {
    vec3 rgb = col.rgb / col.a;
    vec3 outRgb = rgb;
    float aMul = 1.0;
    if (u_dusk > 0.5) {
      outRgb = u_dark > 0.5
        ? mix(vec3(rgb.r * 0.72 + 0.12, rgb.g * 0.50 + 0.04, rgb.b * 0.42 + 0.05), vec3(0.54, 0.34, 0.26), 0.36)
        : mix(vec3(rgb.r * 0.90 + 0.14, rgb.g * 0.78 + 0.10, rgb.b * 0.68 + 0.08), vec3(0.86, 0.70, 0.58), 0.46);
      aMul = u_dark > 0.5 ? 1.02 : 1.02;
    } else if (u_night > 0.5) {
      outRgb = mix(vec3(rgb.r * 0.42 + 0.08, rgb.g * 0.55 + 0.12, rgb.b * 0.72 + 0.18), vec3(0.28, 0.40, 0.54), 0.36);
      aMul = 1.24;
    } else if (u_snowMode > 0.5) {
      outRgb = mix(rgb, u_dark > 0.5 ? vec3(0.38, 0.48, 0.56) : vec3(0.66, 0.74, 0.82), 0.48);
      aMul = mix(1.06, 0.82, u_snowCover);
    } else if (u_rain > 0.05) {
      outRgb = mix(rgb, u_dark > 0.5 ? vec3(0.32, 0.42, 0.48) : vec3(0.58, 0.67, 0.73), 0.42);
      aMul = u_dark > 0.5 ? 1.12 : 1.02;
    } else {
      outRgb = u_dark > 0.5
        ? mix(rgb * 0.86 + vec3(0.10, 0.17, 0.13), vec3(0.40, 0.54, 0.46), 0.46)
        : mix(rgb, vec3(0.62, 0.72, 0.64), 0.14);
      aMul = u_dark > 0.5 ? 1.38 : 1.16;
    }
    float outA = clamp(col.a * aMul * u_alpha, 0.0, 1.0);
    gl_FragColor = vec4(clamp(outRgb, 0.0, 1.0) * outA, outA);
    return;
  }
  if (u_isBg > 0.5) {
    float washA = pow(clamp(col.a, 0.0, 1.0), 0.76);
    vec3 pigment = skyWashPigment();
    float modeFade = u_snowMode > 0.5 ? mix(0.95, 0.74, u_snowCover) : (u_dusk > 0.5 ? 0.88 : 1.0);
    gl_FragColor = vec4(pigment * washA, washA) * u_alpha * modeFade;
    return;
  }
  // Midground behind-culms twigs: soften internal ink contrast & gently blend toward sky pigment ("中淡柔边")
  if (u_isMid > 0.5) {
    vec3 rgb = col.rgb / col.a;
    vec3 wash = skyWashPigment();
    float midMix = u_dusk > 0.5 ? (u_dark > 0.5 ? 0.46 : 0.54) : (u_night > 0.5 ? 0.48 : (u_dark > 0.5 ? 0.38 : 0.44));
    rgb = mix(rgb, wash, midMix);
    col.rgb = rgb * col.a;
  }
  if (u_snowMode > 0.5) {
    vec4 dryCol = texture2D(u_dryTex, v_uv);
    // Cool spring yellow-green bamboo tips into frosty winter ink-jade / pine-teal under snow!
    vec3 coolDry = vec3(dryCol.r * 0.68, dryCol.g * 0.82, min(dryCol.a, dryCol.b * 1.14 + 0.030 * dryCol.a));
    float dLum = dot(dryCol.rgb, vec3(0.299, 0.587, 0.114));
    float sLum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
    float whiteness = clamp((sLum - dLum) * 2.2 + clamp(col.a - dryCol.a, 0.0, 1.0) * 1.1, 0.0, 1.0);
    float effCover = clamp(u_snowCover * (1.0 - u_sprayShed * 0.92), 0.0, 1.0);
    float ridge = smoothstep(0.10, 0.82, whiteness);
    float isSnow = smoothstep(0.06, 0.24, whiteness);
    float snowAmt = smoothstep(0.0, 0.95, effCover * (0.72 + 0.44 * ridge)) * smoothstep(0.0, 0.14, effCover);
    float settle = mix(0.32 + 0.68 * effCover, snowAmt, isSnow);
    vec4 snowCol = mix(vec4(coolDry, dryCol.a), col, settle);
    if (u_isMid > 0.5) {
      vec3 mRgb = snowCol.rgb / max(snowCol.a, 1e-4);
      snowCol.rgb = mix(mRgb, skyWashPigment(), 0.36) * snowCol.a;
    }
    col = snowCol;
  } else if (u_rain > 0.01 && col.a > 0.015) {
    // Cool wet overcast ink-jade sheen + dynamic sky rim highlights (clamped strictly inside cell!)
    vec3 rgb = col.rgb / col.a;
    vec3 wetRgb = u_dark > 0.5
      ? vec3(rgb.r * 0.78 + 0.04, rgb.g * 0.90 + 0.05, min(1.0, rgb.b * 0.98 + 0.04))
      : vec3(rgb.r * 0.76, rgb.g * 0.86, min(1.0, rgb.b * 0.96 + 0.02));
    rgb = mix(rgb, wetRgb, u_rain * (u_isMid > 0.5 ? 0.30 : 0.42));
    if (u_isMid < 0.5) {
      vec2 upUv = clamp(v_uv - vec2(0.0, u_texelStep.y * 3.0), u_uvBounds.xy, u_uvBounds.zw);
      float aboveA = texture2D(u_tex, upUv).a;
      float topRim = clamp(col.a - aboveA, 0.0, 1.0);
      float wave = sin(v_worldUv.x * 13.0 - u_time * 1.3 + v_worldUv.y * 8.0 + u_seed);
      float tilt = smoothstep(-0.35, 0.85, wave);
      float sheen = u_rain * (topRim * (0.17 + 0.14 * tilt) + 0.026 * tilt);
      rgb = min(vec3(1.0), rgb + vec3(0.74, 0.86, 0.96) * sheen);
    }
    col.rgb = rgb * col.a;
  } else if (u_dusk > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    vec2 sunUv = clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.0), u_uvBounds.xy, u_uvBounds.zw);
    float sunEdge = u_isMid > 0.5 ? 0.0 : clamp(col.a - texture2D(u_tex, sunUv).a, 0.0, 1.0);
    float sunExposure = smoothstep(0.95, 0.08, v_worldUv.x * 0.74 + v_worldUv.y * 0.26);
    float shimmer = 0.55 + 0.45 * sin(u_time * 1.3 + v_worldUv.x * 5.0 + u_seed);
    vec3 shadowTone = vec3(rgb.r * 0.80 + 0.04, rgb.g * 0.72 + 0.01, rgb.b * 0.76 + 0.05);
    vec3 litTone = mix(shadowTone, vec3(min(1.0, rgb.r * 1.18 + 0.06), min(1.0, rgb.g * 0.98 + 0.02), rgb.b * 0.68), sunExposure * 0.78);
    vec3 rimGlow = vec3(1.0, 0.74, 0.40) * (sunEdge * (0.28 + 0.16 * shimmer) + 0.055 * shimmer) * sunExposure;
    vec3 subsurface = vec3(0.94, 0.56, 0.22) * (0.10 * sunExposure * shimmer);
    vec3 sunTone = u_isMid > 0.5
      ? mix(rgb, skyWashPigment(), 0.22 + 0.20 * u_lightOn * sunExposure)
      : mix(shadowTone, litTone + rimGlow + subsurface, u_lightOn);
    col.rgb = clamp(sunTone, 0.0, 1.0) * col.a;
  } else if (u_night > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    vec2 moonUv = clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.5), u_uvBounds.xy, u_uvBounds.zw);
    float moonEdge = u_isMid > 0.5 ? 0.0 : clamp(col.a - texture2D(u_tex, moonUv).a, 0.0, 1.0);
    float moonExposure = smoothstep(1.02, 0.06, v_worldUv.x * 0.54 + v_worldUv.y * 0.36);
    float glint = 0.55 + 0.45 * sin(u_time * 1.0 + v_worldUv.x * 4.5 + u_seed);
    vec3 nightBase = vec3(rgb.r * 0.50 + 0.05, rgb.g * 0.60 + 0.07, rgb.b * 0.76 + 0.11);
    vec3 nightShadow = mix(nightBase, vec3(0.09, 0.15, 0.26), 0.24 * (1.0 - moonExposure));
    vec3 silverRim = vec3(0.78, 0.90, 1.0) * (moonEdge * (0.38 + 0.20 * glint) + 0.065 * glint) * moonExposure;
    vec3 coolSheen = vec3(0.50, 0.72, 0.90) * (0.08 * moonExposure);
    vec3 outRgb = u_isMid > 0.5 ? mix(nightShadow, nightBase * 0.86 + coolSheen * 0.35, u_lightOn) : mix(nightShadow, nightShadow + silverRim + coolSheen, u_lightOn);
    col.rgb = clamp(outRgb, 0.0, 1.0) * col.a;
  } else if (col.a > 0.01) {
    // Subtle canopy-wide sunlit tonal coherence: outer-left tips gently catch warm olive light,
    // right-side culm canopy rests in serene bamboo-jade shadow (one cohesive living plant!).
    vec3 rgb = col.rgb / col.a;
    float sunGrad = smoothstep(0.76, 0.12, v_worldUv.x);
    vec3 warmTip = vec3(min(1.0, rgb.r * 1.07 + 0.025), min(1.0, rgb.g * 1.04 + 0.018), rgb.b * 0.90);
    vec3 coolShade = vec3(rgb.r * 0.94, rgb.g * 0.99, min(1.0, rgb.b * 1.03 + 0.012));
    col.rgb = mix(coolShade, warmTip, sunGrad) * col.a;
  }
  gl_FragColor = col * u_alpha;
}`;

const BAMBOO_MIST_VS = `
attribute vec2 a_uv;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform float u_sway;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  v_uv = a_uv;
  v_worldUv = a_uv;
  float free = clamp(1.0 - a_uv.x, 0.0, 1.0);
  vec2 disp = vec2(u_sway * free * 0.012, u_sway * free * 0.018);
  vec2 screen = u_rect.xy + (a_uv + disp) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

const BAMBOO_CULM_VS = `
attribute vec2 a_uv;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform float u_archBend;
uniform float u_lowBend;
uniform float u_trunkLean;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  v_uv = a_uv;
  vec2 p = a_uv * u_srcSize;
  float freeArch = clamp((1440.0 - p.x) / 1180.0, 0.0, 1.0);
  float wLower = smoothstep(340.0, 460.0, p.y) * smoothstep(1440.0, 1220.0, p.x);
  float archY = u_archBend * pow(freeArch, 1.55);
  float archX = -0.00055 * u_archBend * u_archBend * pow(freeArch, 1.4);
  float freeLow = clamp((p.y - 360.0) / 360.0, 0.0, 1.0);
  float lowX = -u_lowBend * 0.42 * pow(freeLow, 1.50);
  float lowY = u_lowBend * 0.62 * pow(freeLow, 1.45);
  float sTrunk = clamp((860.0 - p.y) / 860.0, 0.0, 1.0);
  vec2 disp = vec2(
    mix(archX, lowX, wLower) + u_trunkLean * sTrunk * sTrunk,
    mix(archY, lowY, wLower) + abs(u_trunkLean) * 0.06 * sTrunk * sTrunk
  );
  vec2 worldSrc = p + disp;
  v_worldUv = clamp(worldSrc / u_srcSize, 0.0, 1.0);
  vec2 screen = u_rect.xy + v_worldUv * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

// Level 2 Twig shader: exact 2-mode clamped Euler-Bernoulli cantilever bending
// PLUS arc-length-preserving lateral aerodynamic leaf-fan drag & tip flutter
// so left/right & proximal/distal leaves trail, fan, and shimmer instead of swinging as a slab!
const BAMBOO_SPRIG_VS = `
attribute vec2 a_local;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform vec4 u_cellPx;        // x, y, w, h in atlas px
uniform vec2 u_atlasSize;
uniform vec2 u_pivot;         // stem base in atlas px
uniform vec2 u_attach;        // live world bamboo node in source px
uniform vec2 u_stemDir;       // unit tangent T in atlas space (pivot -> tip)
uniform float u_stemLen;
uniform float u_halfW;
uniform float u_scale;
uniform float u_flipX;
uniform float u_parentAngle;  // rest angle + cane slope delta (rad)
uniform float u_angle;        // fundamental cantilever tip slope (rad)
uniform float u_angle2;       // 2nd-mode inertia follow-through slope (rad)
uniform float u_vel;          // angular velocity for aerodynamic leaf-fan lag
uniform float u_flutter;      // live flutter amplitude (0..1)
uniform highp float u_time;
uniform float u_seed;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  vec2 px = u_cellPx.xy + a_local * u_cellPx.zw;
  v_uv = px / u_atlasSize;
  vec2 d = px - u_pivot;
  vec2 T = u_stemDir;
  vec2 N = vec2(-T.y, T.x);
  float a = dot(d, T);
  float b = dot(d, N);
  float s = clamp(a / max(u_stemLen, 1.0), 0.0, 1.0);
  // Clamped Euler-Bernoulli beam: y(0)=0, y'(0)=0 (seamless bamboo node joint!)
  float alpha = u_angle * (1.5 * s - 0.5 * s * s) + u_angle2 * s * (s - 0.55);
  float yc = u_stemLen * (u_angle * (0.75 * s * s - 0.16667 * s * s * s) + u_angle2 * (0.33333 * s * s * s - 0.275 * s * s));
  float xc = a - 0.28 * u_stemLen * u_angle * u_angle * pow(s, 2.2);
  // Arc-length-preserving lateral leaf-fan drag + delicate per-leaf tip flutter!
  float r = clamp(abs(b) / max(u_halfW, 1.0), 0.0, 1.0);
  float side = b >= 0.0 ? 1.0 : -1.0;
  float dragLag = -u_vel * 0.052 * pow(r, 1.25) * (0.40 + 0.60 * s);
  float fanWave = u_flutter * (
    0.068 * sin(u_time * 4.6 + s * 5.4 + side * 1.45 + u_seed) +
    0.036 * sin(u_time * 7.4 - s * 6.8 + u_seed * 1.7)
  ) * pow(r, 1.2) * (0.32 + 0.68 * s);
  float localAng = alpha + clamp(dragLag + fanWave, -0.28, 0.28);
  vec2 localOut = (T * (xc - b * sin(localAng)) + N * (yc + b * cos(localAng))) * u_scale;
  if (u_flipX > 0.5) localOut.x = -localOut.x;
  float cp = cos(u_parentAngle), sp = sin(u_parentAngle);
  vec2 worldSrc = u_attach + vec2(cp * localOut.x - sp * localOut.y, sp * localOut.x + cp * localOut.y);
  v_worldUv = clamp(worldSrc / u_srcSize, 0.0, 1.0);
  vec2 screen = u_rect.xy + (worldSrc / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

// Level 3 Child Sub-Cluster & Hero Single Lance Leaf shader:
// Light curved-blade cantilever bending rooted flush at parent twig's live socket.
const BAMBOO_LEAF_VS = `
attribute vec2 a_local;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform vec4 u_cellPx;
uniform vec2 u_atlasSize;
uniform vec2 u_pivot;
uniform vec2 u_attach;
uniform vec2 u_stemDir;
uniform float u_stemLen;
uniform float u_halfW;
uniform float u_scale;
uniform float u_parentAngle;
uniform float u_angle;
uniform float u_flutter;
uniform highp float u_time;
uniform float u_seed;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  vec2 px = u_cellPx.xy + a_local * u_cellPx.zw;
  v_uv = px / u_atlasSize;
  vec2 d = px - u_pivot;
  vec2 T = u_stemDir;
  vec2 N = vec2(-T.y, T.x);
  float a = dot(d, T);
  float b = dot(d, N);
  float s = clamp(a / max(u_stemLen, 1.0), 0.0, 1.0);
  float r = clamp(abs(b) / max(u_halfW, 1.0), 0.0, 1.0);
  float bend = u_angle * (1.35 * s - 0.35 * s * s);
  float flutter = u_flutter * 0.055 * sin(u_time * 6.2 + s * 4.5 + u_seed) * s * (0.4 + 0.6 * r);
  float ang = bend + flutter;
  float yc = u_stemLen * u_angle * (0.675 * s * s - 0.1167 * s * s * s);
  float xc = a - 0.22 * u_stemLen * u_angle * u_angle * s * s;
  vec2 localOut = (T * (xc - b * sin(ang)) + N * (yc + b * cos(ang))) * u_scale;
  float cp = cos(u_parentAngle), sp = sin(u_parentAngle);
  vec2 worldSrc = u_attach + vec2(cp * localOut.x - sp * localOut.y, sp * localOut.x + cp * localOut.y);
  v_worldUv = clamp(worldSrc / u_srcSize, 0.0, 1.0);
  vec2 screen = u_rect.xy + (worldSrc / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

function computeDir(def) {
  const dx = def.tip[0] - def.pivot[0];
  const dy = def.tip[1] - def.pivot[1];
  const len = Math.max(1, Math.hypot(dx, dy));
  const Tx = dx / len, Ty = dy / len;
  return { Tx, Ty, Nx: -Ty, Ny: Tx, len };
}

function createBambooRig(gl) {
  // Non-interactive atmospheric background bamboo items (gentle slow wind sway only)
  const bgSprigs = bambooBgSprigPlacements.map((p, index) => {
    const def = bambooSprigDefs[p.sprig];
    return { ...p, index, def, ...computeDir(def), phase: index * 1.71 + 0.4 };
  });
  const bgSubs = bambooBgSubPlacements.map((p, index) => {
    const def = bambooSubDefs[p.sub];
    return { ...p, index, def, ...computeDir(def), phase: index * 2.13 + 1.1 };
  });

  // Build Level 2 Twig objects
  const twigs = bambooTwigPlacements.map((p, index) => {
    const def = bambooSprigDefs[p.sprig];
    const dir = computeDir(def);
    return {
      ...p,
      index,
      def,
      ...dir,
      freeX: clamp(1 - p.attach[0] / 1440, 0, 1),
      w1: 2.9 + (index % 4) * 0.26,
      z1: 0.65 + (index % 3) * 0.032,
      w2: 5.6 + (index % 4) * 0.36,
      z2: 0.66 + (index % 3) * 0.025,
      phase: index * 1.93,
      angleDyn: 0, vel: 0, prevVel: 0, acc: 0,
      angle2: 0, vel2: 0,
      windAngle: 0,
      parentAngle: p.angle,
      worldAngle: p.angle,
      flutter: 0.14,
      snowShed: 0,
      rainLoad: 0,     // 0..1 gathering droplet load at tip
      snowLoadEq: 0,   // equilibrium downward sag angle from snow + rain droplet load
      liveX: p.attach[0], liveY: p.attach[1],
      tipX: p.attach[0], tipY: p.attach[1],
      tipVx: 0, tipVy: 0,
    };
  });

  // Build Level 3 Child Sub-Clusters
  const subs = bambooSubPlacements.map((p, index) => {
    const def = bambooSubDefs[p.sub];
    const dir = computeDir(def);
    const parent = twigs[p.twig];
    const sock = parent.def.sockets[p.socket];
    return {
      ...p,
      index,
      def,
      ...dir,
      la: sock[0], lb: sock[1],
      w: 4.3 + (index % 4) * 0.34,
      z: 0.56 + (index % 3) * 0.032,
      phase: index * 2.41 + 0.7,
      angleDyn: 0, vel: 0,
      windAngle: 0,
      parentAngle: parent.angle + p.angle,
      flutter: 0.18,
      snowShed: 0,
      snowLoadEq: 0,
      liveX: parent.liveX, liveY: parent.liveY,
      tipX: parent.tipX, tipY: parent.tipY,
    };
  });

  // Build Level 3 Detachable Hero Single Lance Leaves
  const heroLeaves = bambooHeroPlacements.map((p, index) => {
    const def = bambooLeafDefs[p.leaf];
    const dir = computeDir(def);
    const parent = twigs[p.twig];
    return {
      ...p,
      index,
      def,
      ...dir,
      la: p.la * parent.len,
      lb: p.lb,
      w: 5.4 + (index % 4) * 0.42,
      z: 0.50 + (index % 3) * 0.034,
      phase: index * 1.67 + 1.3,
      angleDyn: 0, vel: 0,
      windAngle: 0,
      parentAngle: parent.angle + p.angle,
      worldAngle: parent.angle + p.angle,
      flutter: 0.22,
      snowShed: 0,
      rainLoad: 0,
      snowLoadEq: 0,
      detachedAt: -Infinity, // ms timestamp (performance.now()) when leaf physically detached
      liveX: parent.liveX, liveY: parent.liveY,
      tipX: parent.tipX, tipY: parent.tipY,
      tipVx: 0, tipVy: 0,
    };
  });

  // Cane dynamic reaction springs + live weather load equilibrium (snow sag & elastic shake-off rebound!)
  let reactArch = 0, reactArchV = 0, snowArchEq = 0;
  let reactLow = 0, reactLowV = 0, snowLowEq = 0;
  let reactTrunk = 0, reactTrunkV = 0;
  let curArchBend = 0, curLowBend = 0, curTrunkLean = 0;
  let rainTapDebt = 0;
  let loadModeSnow = 0;

  let active = false;
  let previous = null;
  let lastSnowBurst = -Infinity;
  const snowBursts = [];
  let queuedRelease = null;
  let lastRelease = -Infinity;
  let swipeWork = 0, lastHit = -Infinity, lastTwig = -1;

  // Evaluate any point (a, b) in a twig's local atlas frame -> live source pixel + local tangent angle
  function evalTwigLocal(tw, a, b, includeScale = true) {
    const s = clamp(a / tw.len, 0, 1);
    const totalAng = tw.angleDyn + tw.windAngle;
    const alpha = totalAng * (1.5 * s - 0.5 * s * s) + tw.angle2 * s * (s - 0.55);
    const yc = tw.len * (totalAng * (0.75 * s * s - 0.16667 * s * s * s) + tw.angle2 * (0.33333 * s * s * s - 0.275 * s * s));
    const xc = a - 0.28 * tw.len * totalAng * totalAng * Math.pow(s, 2.2);
    const ca = Math.cos(alpha), sa = Math.sin(alpha);
    const sc = includeScale ? tw.scale : 1;
    const lx = (tw.Tx * (xc - b * sa) + tw.Nx * (yc + b * ca)) * sc;
    const ly = (tw.Ty * (xc - b * sa) + tw.Ny * (yc + b * ca)) * sc;
    const cp = Math.cos(tw.parentAngle), sp = Math.sin(tw.parentAngle);
    return {
      x: tw.liveX + cp * lx - sp * ly,
      y: tw.liveY + sp * lx + cp * ly,
      slope: alpha,
    };
  }

  function evalLeafTip(item) {
    const totalAng = item.angleDyn + item.windAngle;
    const yc = item.len * totalAng * (0.675 - 0.1167);
    const xc = item.len * (1 - 0.22 * totalAng * totalAng);
    const lx = (item.Tx * xc + item.Nx * yc) * item.scale;
    const ly = (item.Ty * xc + item.Ny * yc) * item.scale;
    const cp = Math.cos(item.parentAngle), sp = Math.sin(item.parentAngle);
    return [item.liveX + cp * lx - sp * ly, item.liveY + sp * lx + cp * ly];
  }

  function updateHierarchy(elapsed, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion) {
    const weight = reduceMotion ? 0.29 : 1;
    // Level 2 Twigs
    for (const tw of twigs) {
      const prevTx = tw.tipX, prevTy = tw.tipY;
      const [bdx, bdy] = evalCaneDisp(tw.attach[0], tw.attach[1], curArchBend, curLowBend, curTrunkLean);
      tw.liveX = tw.attach[0] + bdx;
      tw.liveY = tw.attach[1] + bdy;
      const caneSlope = evalCaneSlope(tw.attach[0], tw.attach[1], tw.parent, curArchBend, curLowBend, curTrunkLean);
      tw.parentAngle = tw.angle + caneSlope;

      const lag = tw.parent === 'arch' ? 0.04 + tw.freeX * 0.06 : 0.10;
      const xNorm = tw.attach[0] / bambooSourceW;
      const wForce = windFn ? windFn(elapsed - lag, 2, xNorm) : 0;
      const pForce = pointerWindFn ? pointerWindFn(elapsed - lag, xNorm) : 0;
      const force = wForce + pForce;
      const droop = weatherFn ? clamp(weatherFn(elapsed - lag), 0, 1) * 0.048 * intensity : 0;
      const sign = tw.parent === 'culm' ? 0.45 : (tw.Ny >= 0 ? 1 : -1);
      const rustle = (0.008 + 0.014 * tw.freeX) * Math.sin(elapsed * (2.1 + (tw.index % 4) * 0.4) + tw.phase) * clamp(Math.abs(force) * 2.2, 0, 1) * leafAmt;
      tw.windAngle = ((force * 0.16 * (0.55 + 0.55 * tw.freeX) * intensity + droop) * sign + rustle) * weight;
      tw.worldAngle = tw.parentAngle + tw.angleDyn + tw.windAngle;

      // Live flutter activates purely from real wind force & twig motion so untouched calm stays crisp.
      const motion = Math.abs(tw.vel) * 0.55 + Math.abs(tw.vel2) * 0.45 + Math.abs(force) * 1.6;
      tw.flutter = clamp(motion * 0.72 * leafAmt, 0, 1.35) * weight;

      const tip = evalTwigLocal(tw, tw.len, 0);
      tw.tipX = tip.x;
      tw.tipY = tip.y;
      tw.tipVx = clamp((tw.tipX - prevTx) * 30, -90, 90);
      tw.tipVy = clamp((tw.tipY - prevTy) * 30, -90, 90);
    }

    // Level 3 Child Sub-Clusters
    for (const sb of subs) {
      const tw = twigs[sb.twig];
      const pt = evalTwigLocal(tw, sb.la, sb.lb);
      sb.liveX = pt.x;
      sb.liveY = pt.y;
      sb.parentAngle = tw.parentAngle + pt.slope + sb.angle;
      const lag = 0.08 + sb.index * 0.01;
      const xNorm = sb.liveX / bambooSourceW;
      const wForce = windFn ? windFn(elapsed - lag, 3, xNorm) : 0;
      const pForce = pointerWindFn ? pointerWindFn(elapsed - lag, xNorm) : 0;
      const force = wForce + pForce;
      sb.windAngle = (force * 0.10 * intensity + Math.sin(elapsed * 3.1 + sb.phase) * 0.025 * Math.abs(force) * leafAmt) * weight;
      sb.flutter = clamp((tw.flutter * 1.15 + Math.abs(sb.vel) * 0.50 * leafAmt), 0, 1.45) * weight;
      [sb.tipX, sb.tipY] = evalLeafTip(sb);
    }

    // Level 3 Detachable Hero Single Lance Leaves
    for (const hl of heroLeaves) {
      const tw = twigs[hl.twig];
      const prevX = hl.tipX, prevY = hl.tipY;
      const pt = evalTwigLocal(tw, hl.la, hl.lb);
      hl.liveX = pt.x;
      hl.liveY = pt.y;
      hl.parentAngle = tw.parentAngle + pt.slope + hl.angle;
      const xNorm = hl.liveX / bambooSourceW;
      const wForce = windFn ? windFn(elapsed - 0.10, 3, xNorm) : 0;
      const pForce = pointerWindFn ? pointerWindFn(elapsed - 0.10, xNorm) : 0;
      const force = wForce + pForce;
      hl.windAngle = (force * 0.12 * intensity + Math.sin(elapsed * 3.9 + hl.phase) * 0.038 * Math.abs(force) * leafAmt) * weight;
      hl.worldAngle = hl.parentAngle + hl.angleDyn + hl.windAngle;
      hl.flutter = clamp((tw.flutter * 1.25 + Math.abs(hl.vel) * 0.55 * leafAmt), 0, 1.50) * weight;
      [hl.tipX, hl.tipY] = evalLeafTip(hl);
      hl.tipVx = clamp((hl.tipX - prevX) * 30, -100, 100);
      hl.tipVy = clamp((hl.tipY - prevY) * 30, -100, 100);
    }
  }

  // Initialize exact rest-pose tip positions immediately for drip sites & hit testing
  updateHierarchy(0, null, null, null, 0, 1, false);

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    const s = l2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    return [Math.hypot(px - (x1 + s * dx), py - (y1 + s * dy)), s];
  }

  function isLeafAttached(hl, nowMs) {
    const ageSec = (nowMs - hl.detachedAt) / 1000;
    return !Number.isFinite(ageSec) || ageSec >= 5.15;
  }

  function leafRegrowthScale(hl, nowMs) {
    const ageSec = (nowMs - hl.detachedAt) / 1000;
    if (!Number.isFinite(ageSec) || ageSec >= 5.15 + 2.4) return 1;
    if (ageSec < 5.15) return 0;
    return smooth((ageSec - 5.15) / 2.4);
  }

  function move(clientX, clientY, time, scene, _hitFn, recordSnow = false) {
    const old = previous;
    if (old && time - old.time <= 150 && Math.hypot(clientX - old.x, clientY - old.y) < 1.5) return false;
    previous = { x: clientX, y: clientY, time };
    if (!old || time - old.time > 150 || !scene) return false;
    const dx = clientX - old.x, dy = clientY - old.y;
    const distance = Math.hypot(dx, dy);
    const sy = scene.y || 0;
    if (distance > 180 || Math.min(clientY, old.y) > sy + scene.height + 24) return false;

    const u = (clientX - scene.x) / scene.w * bambooSourceW;
    const v = (clientY - sy) / scene.h * bambooSourceH;
    const ou = (old.x - scene.x) / scene.w * bambooSourceW;
    const ov = (old.y - sy) / scene.h * bambooSourceH;
    if (Math.max(u, ou) < -20 || Math.min(u, ou) > bambooSourceW + 20 || Math.max(v, ov) < -20 || Math.min(v, ov) > bambooSourceH + 20) return false;

    const midX = (u + ou) * 0.5, midY = (v + ov) * 0.5;
    const dux = u - ou, duy = v - ov;
    const duLen = Math.max(1, Math.hypot(dux, duy));
    const dtMs = Math.max(time - old.time, 9);
    const speed = distance / dtMs;
    const swipeGain = clamp(distance / 28, 0.28, 1.0) * (0.60 + 0.65 * smooth(speed / 0.80));

    let anyHit = false;
    const nowMs = performance.now();

    // 1. Direct crisp local brush on Level 3 Hero Tip Leaves
    for (const hl of heroLeaves) {
      if (!isLeafAttached(hl, nowMs)) continue;
      const [dist, sHit] = distToSegment(midX, midY, hl.liveX, hl.liveY, hl.tipX, hl.tipY);
      if (dist > 46) continue;
      const w = (1 - dist / 46) * (0.45 + 0.55 * sHit);
      const nx = -Math.sin(hl.worldAngle), ny = Math.cos(hl.worldAngle);
      const dirDot = (dux * nx + duy * ny) / duLen;
      const imp = clamp((Math.abs(dirDot) > 0.15 ? dirDot : (dux >= 0 ? -0.35 : 0.35)) * swipeGain * 3.8 * w, -3.2, 3.2);
      hl.vel = clamp(hl.vel + imp, -4.5, 4.5);
      anyHit = true;
    }

    // 2. Direct lively brush on Level 3 Child Sub-Clusters
    for (const sb of subs) {
      const [dist, sHit] = distToSegment(midX, midY, sb.liveX, sb.liveY, sb.tipX, sb.tipY);
      if (dist > 64) continue;
      const w = (1 - dist / 64) * (0.40 + 0.60 * sHit);
      const cp = Math.cos(sb.parentAngle), sp = Math.sin(sb.parentAngle);
      const wNx = cp * sb.Nx - sp * sb.Ny;
      const wNy = sp * sb.Nx + cp * sb.Ny;
      const nDot = (dux * wNx + duy * wNy) / duLen;
      const imp = clamp((Math.abs(nDot) > 0.16 ? nDot : (dux >= 0 ? -0.30 : 0.30)) * swipeGain * 3.1 * w, -2.6, 2.6);
      sb.vel = clamp(sb.vel + imp, -3.8, 3.8);
      if (recordSnow && Math.abs(imp) > 0.25) {
        sb.snowShed = clamp(sb.snowShed + Math.abs(imp) * 0.35, 0, 0.94);
      }
      anyHit = true;
    }

    // 3. Lever-arm Euler-Bernoulli brush on Level 2 Twigs (strongest on the closest brushed twig)
    let bestTwig = null, bestScore = 0;
    const twigHits = [];
    for (const tw of twigs) {
      const [dist, sHit] = distToSegment(midX, midY, tw.liveX, tw.liveY, tw.tipX, tw.tipY);
      const radius = 84 + Math.min(28, tw.len * tw.scale * 0.12);
      if (dist > radius) continue;
      const score = (1 - dist / radius) * (0.40 + 0.60 * sHit);
      twigHits.push({ tw, sHit, score });
      if (score > bestScore) { bestScore = score; bestTwig = tw; }
    }
    if (twigHits.length && bestTwig) {
      anyHit = true;
      for (const h of twigHits) {
        const { tw, sHit, score } = h;
        const w = tw === bestTwig ? 1.0 : Math.min(0.45, score / Math.max(0.01, bestScore) * 0.40);
        const cp = Math.cos(tw.parentAngle), sp = Math.sin(tw.parentAngle);
        const wTx = cp * tw.Tx - sp * tw.Ty;
        const wTy = sp * tw.Tx + cp * tw.Ty;
        const wNx = cp * tw.Nx - sp * tw.Ny;
        const wNy = sp * tw.Nx + cp * tw.Ny;
        let driveN = (dux * wNx + duy * wNy) / duLen;
        if (Math.abs(driveN) < 0.22) {
          const side = (midX - tw.liveX) * wTy - (midY - tw.liveY) * wTx;
          driveN += (side >= 0 ? -1 : 1) * (0.22 - Math.abs(driveN)) * 1.15;
        }
        const lever = 0.35 + 0.65 * Math.max(0.18, sHit);
        const imp = clamp(driveN * swipeGain * lever * 2.35 * w, -1.75, 1.75);
        tw.vel = clamp(tw.vel + imp, -2.6, 2.6);
        const mode2Factor = sHit < 0.65 ? -0.62 : 0.36;
        tw.vel2 = clamp(tw.vel2 + imp * mode2Factor, -1.45, 1.45);

        // Proportional fishing-rod cane reaction on parent bamboo cane
        if (tw === bestTwig) {
          if (tw.parent === 'arch') reactArchV = clamp(reactArchV + duy / duLen * swipeGain * 9.5, -24, 24);
          else if (tw.parent === 'lower') reactLowV = clamp(reactLowV + dux / duLen * swipeGain * 7.5, -20, 20);
          reactTrunkV = clamp(reactTrunkV + dux / duLen * swipeGain * 2.5, -6, 6);
        }

        if (recordSnow) {
          const shake = clamp(Math.abs(imp) * 0.62 + swipeGain * 0.26 * w, 0, 0.94);
          if (shake > 0.14) {
            tw.snowShed = clamp(tw.snowShed + shake * 0.65, 0, 0.94);
            if (tw === bestTwig && shake > 0.20 && time - lastSnowBurst > 95) {
              snowBursts.push({
                u: clamp(mix(tw.liveX, tw.tipX, 0.68) / bambooSourceW, 0, 1),
                v: clamp(mix(tw.liveY, tw.tipY, 0.68) / bambooSourceH, 0, 1),
                vx: clamp(dx / dtMs * 42, -95, 95),
                vy: clamp(dy / dtMs * 32, -45, 82),
                power: shake,
              });
              if (snowBursts.length > 16) snowBursts.shift();
              lastSnowBurst = time;
            }
          }
        }
      }

      // Queue real physical leaf detachment from closest attached Hero Tip Leaf on brisk flick
      const dtHit = time - lastHit;
      swipeWork = (bestTwig.index === lastTwig && dtHit < 280 ? swipeWork * Math.exp(-dtHit / 420) : 0) + swipeGain * smooth((speed - 0.30) / 0.72);
      lastHit = time;
      lastTwig = bestTwig.index;
      if (swipeWork > 1.05 && time - lastRelease > 2200) {
        queuedRelease = { twigIdx: bestTwig.index, direction: dx >= 0 ? 1 : -1, time: time + 45 };
        lastRelease = time;
        swipeWork = 0;
      }
    }

    if (anyHit) active = true;
    return anyHit;
  }

  // Raindrop impact micro-taps: light organic tapping scaled by rainfall intensity & density.
  function stepRainImpacts(dt, rainFlow, densityVal) {
    if (dt <= 0 || rainFlow <= 0.05 || densityVal <= 0.02) return;
    // Calm, natural cadence (~0.4–1.0 gentle leaf taps/sec across the whole bamboo canopy)
    const rate = (0.30 + 1.10 * rainFlow) * (0.35 + 0.65 * densityVal);
    rainTapDebt += rate * dt;
    let guard = 0;
    while (rainTapDebt >= 1 && guard++ < 4) {
      rainTapDebt -= 1;
      const frontTwigs = twigs.filter((t) => !t.behind);
      const tw = frontTwigs[Math.floor(Math.random() * frontTwigs.length)];
      if (!tw) continue;
      // Downward normal sign: pushes leaf lightly DOWN like a raindrop landing on it!
      const downSign = tw.Ny >= 0 ? 1 : -1;
      const hitHero = Math.random() < 0.55;
      const power = (0.45 + 0.55 * Math.random()) * (0.55 + 0.65 * rainFlow);
      if (hitHero) {
        const pool = heroLeaves.filter((h) => h.twig === tw.index);
        if (pool.length) {
          const hl = pool[Math.floor(Math.random() * pool.length)];
          const hSign = Math.cos(hl.worldAngle) >= 0 ? 1 : -1;
          hl.vel = clamp(hl.vel + hSign * power * 0.80, -4.5, 4.5);
        }
      }
      // Gentle crisp twig tap + slight 2nd-mode tip quiver
      tw.vel = clamp(tw.vel + downSign * power * 0.15, -2.6, 2.6);
      tw.vel2 = clamp(tw.vel2 - downSign * power * 0.13, -1.45, 1.45);
      active = true;
    }
  }

  // Exact moment a hanging raindrop detaches from a leaf tip -> snap upward cleanly with elastic overshoot!
  function onRainDropRelease(site, power = 1) {
    if (!site) return;
    const p = clamp(power, 0.5, 1.5);
    if (site.kind === 'hero' && heroLeaves[site.idx]) {
      const hl = heroLeaves[site.idx];
      const downSign = Math.cos(hl.worldAngle) >= 0 ? 1 : -1;
      hl.rainLoad = 0;
      hl.vel = clamp(hl.vel - downSign * 1.35 * p, -4.5, 4.5);
      const tw = twigs[hl.twig];
      if (tw) {
        const tSign = tw.Ny >= 0 ? 1 : -1;
        tw.vel = clamp(tw.vel - tSign * 0.36 * p, -2.6, 2.6);
        tw.vel2 = clamp(tw.vel2 + tSign * 0.24 * p, -1.45, 1.45);
      }
      active = true;
    } else if (site.kind === 'twig' && twigs[site.idx]) {
      const tw = twigs[site.idx];
      const tSign = tw.Ny >= 0 ? 1 : -1;
      tw.rainLoad = 0;
      // Crisp elastic snap upward when water drop lets go!
      tw.vel = clamp(tw.vel - tSign * 0.48 * p, -2.6, 2.6);
      tw.vel2 = clamp(tw.vel2 + tSign * 0.28 * p, -1.45, 1.45);
      active = true;
    }
  }

  function setRainTipLoads(loads) {
    for (const tw of twigs) tw.rainLoad = 0;
    for (const hl of heroLeaves) hl.rainLoad = 0;
    if (!loads) return;
    for (const item of loads) {
      if (item.site?.kind === 'twig' && twigs[item.site.idx]) {
        twigs[item.site.idx].rainLoad = clamp(item.load, 0, 1);
      } else if (item.site?.kind === 'hero' && heroLeaves[item.site.idx]) {
        heroLeaves[item.site.idx].rainLoad = clamp(item.load, 0, 1);
      }
    }
  }

  function updateWeatherLoads(snowCover, isRainMode, isSnowMode) {
    loadModeSnow = isSnowMode ? clamp(snowCover, 0, 1) : 0;
    if (isSnowMode) {
      let archLoadSum = 0, archCnt = 0, lowLoadSum = 0, lowCnt = 0;
      for (const tw of twigs) {
        const effLoad = loadModeSnow * (1 - tw.snowShed * 0.92);
        const downSign = tw.Ny >= 0 ? 1 : -1;
        // Gradual realistic bamboo bow under accumulated snow (up to ~14° on outer flexible twigs!)
        tw.snowLoadEq = downSign * effLoad * (0.11 + 0.14 * tw.freeX) * (tw.behind ? 0.65 : 1.0);
        if (tw.parent === 'arch') { archLoadSum += effLoad; archCnt++; }
        else if (tw.parent === 'lower') { lowLoadSum += effLoad; lowCnt++; }
      }
      for (const sb of subs) {
        const tw = twigs[sb.twig];
        const effLoad = loadModeSnow * (1 - Math.max(sb.snowShed, tw.snowShed * 0.85) * 0.92);
        const downSign = Math.cos(sb.parentAngle) >= 0 ? 1 : -1;
        sb.snowLoadEq = downSign * effLoad * 0.14;
      }
      for (const hl of heroLeaves) {
        const tw = twigs[hl.twig];
        const effLoad = loadModeSnow * (1 - tw.snowShed * 0.90);
        const downSign = Math.cos(hl.parentAngle) >= 0 ? 1 : -1;
        hl.snowLoadEq = downSign * effLoad * 0.16;
      }
      // Cane static sag proportional to average snow load (rebounds smoothly when snow is shaken off!)
      snowArchEq = (archCnt ? archLoadSum / archCnt : 0) * 44;
      snowLowEq = (lowCnt ? lowLoadSum / lowCnt : 0) * 32;
    } else if (isRainMode) {
      for (const tw of twigs) {
        const downSign = tw.Ny >= 0 ? 1 : -1;
        // Tiny delicate downward sag as a heavy water drop forms on the leaf tip
        tw.snowLoadEq = downSign * tw.rainLoad * 0.024;
      }
      for (const sb of subs) sb.snowLoadEq = 0;
      for (const hl of heroLeaves) {
        const downSign = Math.cos(hl.parentAngle) >= 0 ? 1 : -1;
        hl.snowLoadEq = downSign * hl.rainLoad * 0.052;
      }
      snowArchEq = 0;
      snowLowEq = 0;
    } else {
      for (const tw of twigs) tw.snowLoadEq = 0;
      for (const sb of subs) sb.snowLoadEq = 0;
      for (const hl of heroLeaves) hl.snowLoadEq = 0;
      snowArchEq = 0;
      snowLowEq = 0;
    }
  }

  function step(dt) {
    active = false;
    // Level 1 Cane reaction springs (Hooke's law equilibrium shifts with snowArchEq / snowLowEq!)
    const archDisp = reactArch - snowArchEq;
    reactArchV -= (archDisp * 2.4 * 2.4 + reactArchV * 2 * 0.72 * 2.4) * dt;
    reactArch = clamp(reactArch + reactArchV * dt, -14.0, 56.0);
    if (Math.abs(archDisp) < 0.03 && Math.abs(reactArchV) < 0.1) { reactArch = snowArchEq; reactArchV = 0; }

    const lowDisp = reactLow - snowLowEq;
    reactLowV -= (lowDisp * 2.6 * 2.6 + reactLowV * 2 * 0.72 * 2.6) * dt;
    reactLow = clamp(reactLow + reactLowV * dt, -10.0, 42.0);
    if (Math.abs(lowDisp) < 0.03 && Math.abs(reactLowV) < 0.1) { reactLow = snowLowEq; reactLowV = 0; }

    reactTrunkV -= (reactTrunk * 2.0 * 2.0 + reactTrunkV * 2 * 0.82 * 2.0) * dt;
    reactTrunk = clamp(reactTrunk + reactTrunkV * dt, -2.5, 2.5);
    if (Math.abs(reactTrunk) < 0.01 && Math.abs(reactTrunkV) < 0.05) reactTrunk = reactTrunkV = 0;
    if (Math.abs(archDisp) > 0.03 || Math.abs(reactArchV) > 0.05 || Math.abs(lowDisp) > 0.03 || Math.abs(reactLowV) > 0.05 || reactTrunk || reactTrunkV) active = true;

    // Level 2 Twigs (shifting equilibrium naturally creates slow snow sag AND elastic shake-off rebound!)
    for (const tw of twigs) {
      tw.prevVel = tw.vel;
      const disp = tw.angleDyn - tw.snowLoadEq;
      tw.vel -= (disp * tw.w1 * tw.w1 + tw.vel * 2 * tw.z1 * tw.w1) * dt;
      tw.acc = (tw.vel - tw.prevVel) / Math.max(dt, 1e-4);
      tw.angleDyn = clamp(tw.angleDyn + tw.vel * dt, -0.44, 0.44);
      if (Math.abs(disp) < 0.0004 && Math.abs(tw.vel) < 0.003) { tw.angleDyn = tw.snowLoadEq; tw.vel = tw.acc = 0; }

      tw.vel2 -= (tw.angle2 * tw.w2 * tw.w2 + tw.vel2 * 2 * tw.z2 * tw.w2) * dt;
      tw.angle2 = clamp(tw.angle2 + tw.vel2 * dt, -0.22, 0.22);
      if (Math.abs(tw.angle2) < 0.0004 && Math.abs(tw.vel2) < 0.003) tw.angle2 = tw.vel2 = 0;

      if (Math.abs(tw.angleDyn - tw.snowLoadEq) > 0.0004 || Math.abs(tw.vel) > 0.003 || tw.angle2 || tw.vel2) active = true;
    }

    // Level 3 Child Sub-Clusters
    for (const sb of subs) {
      const tw = twigs[sb.twig];
      const inertia = -tw.acc * 0.20;
      const disp = sb.angleDyn - sb.snowLoadEq;
      sb.vel += (inertia - (disp * sb.w * sb.w + sb.vel * 2 * sb.z * sb.w)) * dt;
      sb.angleDyn = clamp(sb.angleDyn + sb.vel * dt, -0.50, 0.50);
      if (Math.abs(disp) < 0.0005 && Math.abs(sb.vel) < 0.004) { sb.angleDyn = sb.snowLoadEq; sb.vel = 0; }
      if (Math.abs(sb.angleDyn - sb.snowLoadEq) > 0.0005 || Math.abs(sb.vel) > 0.004) active = true;
    }

    // Level 3 Hero Single Lance Leaves
    const nowMs = performance.now();
    for (const hl of heroLeaves) {
      const tw = twigs[hl.twig];
      const inertia = -tw.acc * 0.24;
      const disp = hl.angleDyn - hl.snowLoadEq;
      hl.vel += (inertia - (disp * hl.w * hl.w + hl.vel * 2 * hl.z * hl.w)) * dt;
      hl.angleDyn = clamp(hl.angleDyn + hl.vel * dt, -0.56, 0.56);
      if (Math.abs(disp) < 0.0005 && Math.abs(hl.vel) < 0.004) { hl.angleDyn = hl.snowLoadEq; hl.vel = 0; }
      if (Math.abs(hl.angleDyn - hl.snowLoadEq) > 0.0005 || Math.abs(hl.vel) > 0.004) active = true;
      if (Number.isFinite(hl.detachedAt)) {
        const ageSec = (nowMs - hl.detachedAt) / 1000;
        if (ageSec >= 5.15 + 2.4) hl.detachedAt = -Infinity;
        else active = true;
      }
    }
  }

  function stepSnow(dt, refillRate = 1) {
    let any = false;
    for (const list of [twigs, subs]) {
      for (const it of list) {
        if (it.snowShed > 0) {
          it.snowShed = Math.max(0, it.snowShed - dt * 0.024 * refillRate);
          if (it.snowShed > 0.002) any = true;
          else it.snowShed = 0;
        }
      }
    }
    return any;
  }

  // Physically detach an attached Hero Single Lance Leaf at t=0 (hides it on #tree immediately
  // and returns its exact live world pose so #foreground-layer continues seamlessly!).
  function detachHeroLeaf(nowMs, preferTwigIdx = -1, preferHeroIdx = -1) {
    let pool = heroLeaves.filter((hl) => isLeafAttached(hl, nowMs));
    if (!pool.length) return null;
    let chosen = null;
    if (preferHeroIdx >= 0) {
      chosen = pool.find((hl) => hl.index === preferHeroIdx) || null;
    }
    if (!chosen && preferTwigIdx >= 0) {
      chosen = pool.find((hl) => hl.twig === preferTwigIdx) || null;
    }
    if (!chosen) {
      chosen = pool[Math.floor(Math.random() * pool.length)];
    }
    chosen.detachedAt = nowMs;
    active = true;
    const def = chosen.def;
    // Note: in leaves.png row 1, blade points bottom-left from top-right pivot.
    // Match exact visual scale & angle on #foreground-layer (artworkWidth=1000).
    const toArt = 1000 / bambooSourceW;
    return {
      heroIdx: chosen.index,
      leafIdx: chosen.leaf,
      sprite: [def.rect[0], def.rect[1], def.rect[2], def.rect[3], def.pivot[0], def.pivot[1]],
      sx: chosen.scale * toArt,
      sy: chosen.scale * toArt,
      x: chosen.liveX * toArt,
      y: chosen.liveY * toArt,
      angle: chosen.worldAngle,
      vx: chosen.tipVx * toArt * 0.45,
      vy: chosen.tipVy * toArt * 0.45,
      phase: chosen.phase,
      attached: true,
    };
  }

  function takeRelease(nowMs) {
    if (!queuedRelease || nowMs < queuedRelease.time) return null;
    const rel = queuedRelease;
    queuedRelease = null;
    const detached = detachHeroLeaf(nowMs, rel.twigIdx);
    return detached ? { ...detached, direction: rel.direction } : null;
  }

  function takeSnowBursts() {
    if (!snowBursts.length) return null;
    return snowBursts.splice(0, snowBursts.length);
  }

  function clear() {
    reactArch = reactArchV = snowArchEq = reactLow = reactLowV = snowLowEq = reactTrunk = reactTrunkV = 0;
    rainTapDebt = 0;
    loadModeSnow = 0;
    for (const tw of twigs) {
      tw.angleDyn = tw.vel = tw.prevVel = tw.acc = tw.angle2 = tw.vel2 = tw.windAngle = tw.snowShed = tw.rainLoad = tw.snowLoadEq = 0;
    }
    for (const sb of subs) { sb.angleDyn = sb.vel = sb.windAngle = sb.snowShed = sb.snowLoadEq = 0; }
    for (const hl of heroLeaves) { hl.angleDyn = hl.vel = hl.windAngle = hl.snowShed = hl.rainLoad = hl.snowLoadEq = 0; hl.detachedAt = -Infinity; }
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
    const fsU = [
      'u_rect', 'u_size', 'u_tex', 'u_dryTex', 'u_uvBounds', 'u_texelStep',
      'u_time', 'u_alpha', 'u_isMist', 'u_isBg', 'u_isMid', 'u_bgSoft', 'u_dark',
      'u_rain', 'u_snowMode', 'u_snowCover',
      'u_sprayShed', 'u_dusk', 'u_night', 'u_lightOn', 'u_seed',
    ];
    const mist = makeProg(BAMBOO_MIST_VS, BAMBOO_FS, 'a_uv', [...fsU, 'u_sway']);
    const culm = makeProg(BAMBOO_CULM_VS, BAMBOO_FS, 'a_uv', [...fsU, 'u_srcSize', 'u_archBend', 'u_lowBend', 'u_trunkLean']);
    const sprig = makeProg(BAMBOO_SPRIG_VS, BAMBOO_FS, 'a_local', [
      ...fsU, 'u_srcSize', 'u_cellPx', 'u_atlasSize', 'u_pivot', 'u_attach',
      'u_stemDir', 'u_stemLen', 'u_halfW', 'u_scale', 'u_flipX', 'u_parentAngle',
      'u_angle', 'u_angle2', 'u_vel', 'u_flutter',
    ]);
    const leaf = makeProg(BAMBOO_LEAF_VS, BAMBOO_FS, 'a_local', [
      ...fsU, 'u_srcSize', 'u_cellPx', 'u_atlasSize', 'u_pivot', 'u_attach',
      'u_stemDir', 'u_stemLen', 'u_halfW', 'u_scale', 'u_parentAngle',
      'u_angle', 'u_flutter',
    ]);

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
      mist, culm, sprig, leaf,
      mistGrid: buildGrid(12, 8),
      culmGrid: buildGrid(28, 16),
      sprigGrid: buildGrid(14, 10),
      leafGrid: buildGrid(6, 4),
    };
    return glState;
  }

  function bindCommonFS(P, U, tex, dryTex, texW, texH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dryTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(U.u_tex, 0);
    gl.uniform1i(U.u_dryTex, 1);
    gl.uniform2f(U.u_texelStep, 1 / texW, 1 / texH);
    gl.uniform1f(U.u_time, elapsed);
    gl.uniform1f(U.u_dark, darkFlag);
    gl.uniform1f(U.u_isBg, 0);
    gl.uniform1f(U.u_isMid, 0);
    gl.uniform1f(U.u_bgSoft, 0);
    gl.uniform1f(U.u_rain, rainWet);
    gl.uniform1f(U.u_snowMode, snowMode);
    gl.uniform1f(U.u_snowCover, snowCover);
    gl.uniform1f(U.u_dusk, duskMode);
    gl.uniform1f(U.u_night, nightMode);
    gl.uniform1f(U.u_lightOn, lightFlag);
  }

  function drawSprigBatch(G, rectArgs, artwork, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, behindFlag) {
    const P = G.sprig, U = P.U;
    gl.useProgram(P.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.sprigGrid.buf);
    gl.enableVertexAttribArray(P.attr);
    gl.vertexAttribPointer(P.attr, 2, gl.FLOAT, false, 0, 0);
    bindCommonFS(P, U, artwork.sprigsTex || dryArtwork.sprigsTex, dryArtwork.sprigsTex, bambooSprigsW, bambooSprigsH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
    gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
    gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
    gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
    gl.uniform2f(U.u_atlasSize, bambooSprigsW, bambooSprigsH);
    gl.uniform1f(U.u_isMist, 0);
    gl.uniform1f(U.u_isMid, behindFlag ? 1 : 0);
    gl.uniform1f(U.u_bgSoft, behindFlag ? 0.65 : 0);
    gl.uniform1f(U.u_flipX, 0);
    for (const tw of twigs) {
      if (tw.behind !== behindFlag) continue;
      const [rx, ry, rw, rh] = tw.def.rect;
      gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
      gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooSprigsW, (ry + 2) / bambooSprigsH, (rx + rw - 2) / bambooSprigsW, (ry + rh - 2) / bambooSprigsH);
      gl.uniform2f(U.u_pivot, tw.def.pivot[0], tw.def.pivot[1]);
      gl.uniform2f(U.u_attach, tw.liveX, tw.liveY);
      gl.uniform2f(U.u_stemDir, tw.Tx, tw.Ty);
      gl.uniform1f(U.u_stemLen, tw.len);
      gl.uniform1f(U.u_halfW, tw.def.halfW);
      gl.uniform1f(U.u_scale, tw.scale);
      gl.uniform1f(U.u_parentAngle, tw.parentAngle);
      gl.uniform1f(U.u_angle, tw.angleDyn + tw.windAngle);
      gl.uniform1f(U.u_angle2, tw.angle2);
      gl.uniform1f(U.u_vel, tw.vel);
      gl.uniform1f(U.u_flutter, tw.flutter);
      gl.uniform1f(U.u_alpha, behindFlag ? tw.alpha * 0.85 : tw.alpha);
      gl.uniform1f(U.u_sprayShed, tw.snowShed);
      gl.uniform1f(U.u_seed, tw.phase);
      gl.drawArrays(gl.TRIANGLES, 0, G.sprigGrid.count);
    }
  }

  function drawBgGrove(G, rectArgs, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, bgSway) {
    // 1. Background bamboo sprigs (non-interactive, soft depth tint, gentle slow breeze)
    {
      const P = G.sprig, U = P.U;
      gl.useProgram(P.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.sprigGrid.buf);
      gl.enableVertexAttribArray(P.attr);
      gl.vertexAttribPointer(P.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(P, U, dryArtwork.sprigsTex, dryArtwork.sprigsTex, bambooSprigsW, bambooSprigsH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(U.u_atlasSize, bambooSprigsW, bambooSprigsH);
      gl.uniform1f(U.u_isMist, 0);
      gl.uniform1f(U.u_isBg, 1);
      gl.uniform1f(U.u_angle2, 0);
      gl.uniform1f(U.u_vel, 0);
      gl.uniform1f(U.u_sprayShed, 0);
      for (const bs of bgSprigs) {
        const [rx, ry, rw, rh] = bs.def.rect;
        const sway = bgSway * (0.45 + 0.55 * bs.depth) + (Math.abs(bgSway) > 0.002 ? Math.sin(elapsed * 0.9 + bs.phase) * 0.012 * bs.depth : 0);
        const alphaScale = darkFlag > 0.5 ? 1.08 : 0.96;
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooSprigsW, (ry + 2) / bambooSprigsH, (rx + rw - 2) / bambooSprigsW, (ry + rh - 2) / bambooSprigsH);
        gl.uniform2f(U.u_pivot, bs.def.pivot[0], bs.def.pivot[1]);
        gl.uniform2f(U.u_attach, bs.attach[0], bs.attach[1]);
        gl.uniform2f(U.u_stemDir, bs.Tx, bs.Ty);
        gl.uniform1f(U.u_stemLen, bs.len);
        gl.uniform1f(U.u_halfW, bs.def.halfW);
        gl.uniform1f(U.u_scale, bs.scale);
        gl.uniform1f(U.u_flipX, bs.flip ? 1 : 0);
        gl.uniform1f(U.u_parentAngle, bs.angle + sway * 0.35);
        gl.uniform1f(U.u_angle, sway * 0.55);
        gl.uniform1f(U.u_flutter, clamp(Math.abs(bgSway) * 1.1, 0, 0.45));
        gl.uniform1f(U.u_bgSoft, bs.soft);
        gl.uniform1f(U.u_alpha, clamp(bs.alpha * alphaScale, 0, 0.85));
        gl.uniform1f(U.u_seed, bs.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.sprigGrid.count);
      }
    }
    // 2. Background bamboo sub-clusters (soft accents peeking between foreground twigs)
    {
      const L = G.leaf, U = L.U;
      gl.useProgram(L.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.leafGrid.buf);
      gl.enableVertexAttribArray(L.attr);
      gl.vertexAttribPointer(L.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(L, U, dryArtwork.leavesTex, dryArtwork.leavesTex, bambooLeavesW, bambooLeavesH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(U.u_atlasSize, bambooLeavesW, bambooLeavesH);
      gl.uniform1f(U.u_isMist, 0);
      gl.uniform1f(U.u_isBg, 1);
      gl.uniform1f(U.u_sprayShed, 0);
      for (const bs of bgSubs) {
        const [rx, ry, rw, rh] = bs.def.rect;
        const sway = bgSway * (0.55 + 0.55 * bs.depth);
        const alphaScale = darkFlag > 0.5 ? 1.06 : 0.94;
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooLeavesW, (ry + 2) / bambooLeavesH, (rx + rw - 2) / bambooLeavesW, (ry + rh - 2) / bambooLeavesH);
        gl.uniform2f(U.u_pivot, bs.def.pivot[0], bs.def.pivot[1]);
        gl.uniform2f(U.u_attach, bs.attach[0], bs.attach[1]);
        gl.uniform2f(U.u_stemDir, bs.Tx, bs.Ty);
        gl.uniform1f(U.u_stemLen, bs.len);
        gl.uniform1f(U.u_halfW, bs.def.halfW);
        gl.uniform1f(U.u_scale, bs.scale);
        gl.uniform1f(U.u_parentAngle, bs.angle + sway * 0.4);
        gl.uniform1f(U.u_angle, sway * 0.65);
        gl.uniform1f(U.u_flutter, clamp(Math.abs(bgSway) * 1.2, 0, 0.50));
        gl.uniform1f(U.u_bgSoft, bs.soft);
        gl.uniform1f(U.u_alpha, clamp(bs.alpha * alphaScale, 0, 0.85));
        gl.uniform1f(U.u_seed, bs.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.leafGrid.count);
      }
    }
  }

  function renderGL(scene, artwork, dryArtwork, state) {
    const G = ensureGL();
    if (!G || !dryArtwork?.culmsTex || !dryArtwork?.sprigsTex || !dryArtwork?.leavesTex) return;
    const { x, y, w, h, dpr } = scene;
    const { bends, elapsed, mode, snowCover, rainWet, lightOn, dark, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion } = state;

    const weight = reduceMotion ? 0.29 : 1;
    const wArch = windFn ? windFn(elapsed - 0.05, 2, 0.45) : 0;
    const pArch = pointerWindFn ? pointerWindFn(elapsed - 0.05, 0.45) : 0;
    const droop = weatherFn ? clamp(weatherFn(elapsed - 0.06), 0, 1) * 22 * intensity : 0;

    curArchBend = (bends[2] * 265 + (wArch + pArch) * 20 * intensity + droop) * weight + reactArch;
    curLowBend = (bends[1] * 205 + (wArch + pArch) * 14 * intensity + droop * 0.65) * weight + reactLow;
    curTrunkLean = (-bends[2] * 18) * weight + reactTrunk;

    const snowMode = Number(mode === 'snow' && Boolean(artwork.snowTex));
    const rainMode = mode === 'rain';
    updateWeatherLoads(snowCover, rainMode, Boolean(snowMode));
    updateHierarchy(elapsed, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const duskMode = Number(mode === 'dusk');
    const nightMode = Number(mode === 'night');
    const lightFlag = Number(lightOn);
    const darkFlag = Number(dark !== false);
    const rectArgs = [x * dpr, (y || 0) * dpr, w * dpr, h * dpr];
    const nowMs = performance.now();
    const bgSway = ((wArch + pArch) * 0.075 * intensity + bends[0] * 0.35) * weight;

    let shedSum = 0;
    for (const tw of twigs) shedSum += tw.snowShed;
    const culmShed = clamp(shedSum / twigs.length * 1.15, 0, 0.72);

    // 0. Level 0: Hand-painted diluted watercolor bamboo grove backdrop (mist.png)
    if (dryArtwork.mistTex) {
      const M = G.mist, U = M.U;
      gl.useProgram(M.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.mistGrid.buf);
      gl.enableVertexAttribArray(M.attr);
      gl.vertexAttribPointer(M.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(M, U, dryArtwork.mistTex, dryArtwork.mistTex, bambooSourceW, bambooSourceH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform4f(U.u_uvBounds, 0, 0, 1, 1);
      gl.uniform1f(U.u_sway, bends[0] * 1.15);
      gl.uniform1f(U.u_alpha, 1.0);
      gl.uniform1f(U.u_isMist, 1);
      gl.uniform1f(U.u_isBg, 0);
      gl.uniform1f(U.u_bgSoft, 0.0);
      gl.uniform1f(U.u_sprayShed, 0);
      gl.uniform1f(U.u_seed, 0);
      gl.drawArrays(gl.TRIANGLES, 0, G.mistGrid.count);
    }

    // 1. Level 2 (behind culms): 4 soft midground twigs bridging into the mist grove
    drawSprigBatch(G, rectArgs, artwork, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, true);

    // 2. Level 1: Structural bare bamboo culms & arching cane
    {
      const C = G.culm, U = C.U;
      gl.useProgram(C.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.culmGrid.buf);
      gl.enableVertexAttribArray(C.attr);
      gl.vertexAttribPointer(C.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(C, U, artwork.culmsTex || dryArtwork.culmsTex, dryArtwork.culmsTex, bambooSourceW, bambooSourceH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform4f(U.u_uvBounds, 0, 0, 1, 1);
      gl.uniform1f(U.u_archBend, curArchBend);
      gl.uniform1f(U.u_lowBend, curLowBend);
      gl.uniform1f(U.u_trunkLean, curTrunkLean);
      gl.uniform1f(U.u_alpha, 1.0);
      gl.uniform1f(U.u_isMist, 0);
      gl.uniform1f(U.u_sprayShed, culmShed);
      gl.uniform1f(U.u_seed, 1.1);
      gl.drawArrays(gl.TRIANGLES, 0, G.culmGrid.count);
    }

    // 3. Level 2 (front): primary articulated bamboo twigs
    drawSprigBatch(G, rectArgs, artwork, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, false);

    // 4. Level 3: child sub-clusters + detachable hero single lance leaves
    {
      const L = G.leaf, U = L.U;
      gl.useProgram(L.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.leafGrid.buf);
      gl.enableVertexAttribArray(L.attr);
      gl.vertexAttribPointer(L.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(L, U, artwork.leavesTex || dryArtwork.leavesTex, dryArtwork.leavesTex, bambooLeavesW, bambooLeavesH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(U.u_atlasSize, bambooLeavesW, bambooLeavesH);
      gl.uniform1f(U.u_isMist, 0);

      for (const sb of subs) {
        const [rx, ry, rw, rh] = sb.def.rect;
        const shed = clamp(Math.max(sb.snowShed, twigs[sb.twig].snowShed * 0.85), 0, 0.94);
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooLeavesW, (ry + 2) / bambooLeavesH, (rx + rw - 2) / bambooLeavesW, (ry + rh - 2) / bambooLeavesH);
        gl.uniform2f(U.u_pivot, sb.def.pivot[0], sb.def.pivot[1]);
        gl.uniform2f(U.u_attach, sb.liveX, sb.liveY);
        gl.uniform2f(U.u_stemDir, sb.Tx, sb.Ty);
        gl.uniform1f(U.u_stemLen, sb.len);
        gl.uniform1f(U.u_halfW, sb.def.halfW);
        gl.uniform1f(U.u_scale, sb.scale);
        gl.uniform1f(U.u_parentAngle, sb.parentAngle);
        gl.uniform1f(U.u_angle, sb.angleDyn + sb.windAngle);
        gl.uniform1f(U.u_flutter, sb.flutter);
        gl.uniform1f(U.u_alpha, sb.alpha);
        gl.uniform1f(U.u_sprayShed, shed);
        gl.uniform1f(U.u_seed, sb.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.leafGrid.count);
      }

      for (const hl of heroLeaves) {
        const grow = leafRegrowthScale(hl, nowMs);
        if (grow <= 0.005) continue;
        const [rx, ry, rw, rh] = hl.def.rect;
        const shed = twigs[hl.twig].snowShed * 0.9;
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooLeavesW, (ry + 2) / bambooLeavesH, (rx + rw - 2) / bambooLeavesW, (ry + rh - 2) / bambooLeavesH);
        gl.uniform2f(U.u_pivot, hl.def.pivot[0], hl.def.pivot[1]);
        gl.uniform2f(U.u_attach, hl.liveX, hl.liveY);
        gl.uniform2f(U.u_stemDir, hl.Tx, hl.Ty);
        gl.uniform1f(U.u_stemLen, hl.len);
        gl.uniform1f(U.u_halfW, hl.def.halfW);
        gl.uniform1f(U.u_scale, hl.scale * (0.72 + 0.28 * grow));
        gl.uniform1f(U.u_parentAngle, hl.parentAngle);
        gl.uniform1f(U.u_angle, hl.angleDyn + hl.windAngle);
        gl.uniform1f(U.u_flutter, hl.flutter);
        gl.uniform1f(U.u_alpha, grow);
        gl.uniform1f(U.u_sprayShed, shed);
        gl.uniform1f(U.u_seed, hl.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.leafGrid.count);
      }
    }
  }

  // Real live drip sites bound directly to 6 well-spaced lowest-hanging foreground twigs & hero tips!
  function getDripSites() {
    const dripTwigs = [7, 12, 16, 21];
    const tips = dripTwigs.map((idx, i) => {
      const tw = twigs[idx];
      return { px: tw.tipX, py: tw.tipY, layer: 2, score: 1.5 - i * 0.05, kind: 'twig', idx };
    });
    [3, 16].forEach((hi, i) => {
      const hl = heroLeaves[hi];
      if (!hl) return;
      tips.push({ px: hl.tipX, py: hl.tipY, layer: 2, score: 1.1 - i * 0.05, kind: 'hero', idx: hi });
    });
    const hit = (u, v) => {
      const x = u * bambooSourceW, y = v * bambooSourceH;
      const [dCulm] = distToSegment(x, y, 1560, 0, 1500, 920);
      if (dCulm < 70) return true;
      const [dArch] = distToSegment(x, y, 1380, 170, 320, 355);
      if (dArch < 70) return true;
      for (const tw of twigs) {
        if (tw.behind) continue;
        const [d] = distToSegment(x, y, tw.liveX, tw.liveY, tw.tipX, tw.tipY);
        if (d < 85) return true;
      }
      return false;
    };
    return { tips, hit };
  }

  function weatherPosition(site, scene) {
    if (!site || !scene) return [0, 0];
    let ox = site.px, oy = site.py;
    if (site.kind === 'twig' && twigs[site.idx]) {
      ox = twigs[site.idx].tipX;
      oy = twigs[site.idx].tipY;
    } else if (site.kind === 'hero' && heroLeaves[site.idx]) {
      ox = heroLeaves[site.idx].tipX;
      oy = heroLeaves[site.idx].tipY;
    } else {
      let best = twigs[3], bestD = Infinity;
      for (const tw of twigs) {
        const [d] = distToSegment(site.px, site.py, tw.attach[0], tw.attach[1], tw.tipX, tw.tipY);
        if (d < bestD) { bestD = d; best = tw; }
      }
      ox = best.tipX;
      oy = best.tipY;
    }
    return [scene.x + ox / bambooSourceW * scene.w, (scene.y || 0) + oy / bambooSourceH * scene.h];
  }

  function getLiveSites() {
    return heroLeaves.map((hl) => ({
      heroIdx: hl.index,
      sprayIdx: hl.twig,
      leafIdx: hl.leaf,
      sprite: [hl.def.rect[0], hl.def.rect[1], hl.def.rect[2], hl.def.rect[3], hl.def.pivot[0], hl.def.pivot[1]],
      sx: hl.scale * 1000 / bambooSourceW,
      sy: hl.scale * 1000 / bambooSourceW,
      phase: hl.phase,
      px: hl.tipX, py: hl.tipY,
      x: hl.tipX / bambooSourceW,
      y: hl.tipY / bambooSourceH,
    }));
  }

  return {
    sprays: twigs,
    subs,
    heroLeaves,
    tipSites: twigs,
    canopySites: heroLeaves,
    leafSprites: bambooLeafDefs,
    getLiveSites,
    getDripSites,
    detachHeroLeaf,
    move, step, stepSnow, stepRainImpacts, setRainTipLoads, onRainDropRelease, updateWeatherLoads,
    takeSnowBursts, takeRelease, clear,
    renderGL, weatherPosition,
    evalTwigLocal,
    forgetPointer() { previous = null; },
    get active() { return active || Boolean(queuedRelease); },
    get hasSnowShed() { return twigs.some((t) => t.snowShed > 0.002) || subs.some((s) => s.snowShed > 0.002); },
  };
}
