// Coordinates are measured in canopy widths so the lighting follows the artwork
// at every preview scale. Positive x points away from the light source.
const canopyLighting = {
  dusk: {
    origin: [-.22, .06], slope: .16,
    color: [255, 194, 118], farColor: [238, 134, 108],
    surfaceColor: [255, 206, 128],
    air: .36, leaves: .52,
    shafts: [
      [-.04, .054, .68, .02, 1.04],
      [.05, .078, .94, -.04, 1.16],
      [.14, .092, 1.05, .02, 1.24],
      [.24, .068, .78, .08, 1.05],
      [.34, .052, .52, .14, .90],
    ],
  },
  night: {
    origin: [-.16, -.08], slope: .42,
    color: [192, 220, 252], farColor: [122, 156, 218], surfaceColor: [196, 224, 255],
    air: .28, leaves: .44,
    shafts: [
      [-.14, .055, .58, .06, 1.04],
      [-.06, .084, .88, -.03, 1.16],
      [.02, .095, .96, .02, 1.20],
      [.10, .068, .72, .07, .98],
      [.19, .050, .48, .12, .82],
    ],
  },
};

function createCanopyLight(airCanvas, leafCanvas, treeCanvas, foregroundCanvas) {
  const air = airCanvas.getContext('2d');
  const leaves = leafCanvas.getContext('2d');
  const mask = document.createElement('canvas');
  const airMap = document.createElement('canvas');
  const leafMap = document.createElement('canvas');
  const maskContext = mask.getContext('2d', { willReadFrequently: true });
  const airContext = airMap.getContext('2d');
  const leafContext = leafMap.getContext('2d');
  let lastScene, lastMode, lastDark, lastForeground;
  let lastDraw = 0;
  let wasMoving = false;

  function paint(scene, mode, dark, foreground, moving, elapsed = 0) {
    const light = canopyLighting[mode];
    if (!light) {
      if (lastMode) {
        air.clearRect(0, 0, airCanvas.width, airCanvas.height);
        leaves.clearRect(0, 0, leafCanvas.width, leafCanvas.height);
        lastMode = undefined;
      }
      return;
    }

    const now = performance.now();
    const same = scene === lastScene && mode === lastMode && dark === lastDark && foreground === lastForeground;
    if (same && (moving ? now - lastDraw < 33 : !wasMoving)) return;
    lastScene = scene;
    lastMode = mode;
    lastDark = dark;
    lastForeground = foreground;
    lastDraw = now;
    wasMoving = moving;

    const { width, height, w, x, y, dpr } = scene;
    const controls = width > 740 ? 120 : 85;
    const from = Math.max(0, Math.floor(x - w * .37));
    const to = Math.min(width - controls, Math.ceil(x + w * 1.04));
    const span = to - from;
    if (span <= 0 || height <= 0) return;
    const columns = Math.min(350, Math.ceil(span));
    const rows = Math.ceil(columns * height / span);
    const pxW = columns / span;
    const pxH = rows / height;

    for (const canvas of [airCanvas, leafCanvas]) {
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
    }
    for (const bitmap of [mask, airMap, leafMap]) {
      if (bitmap.width !== columns || bitmap.height !== rows) {
        bitmap.width = columns;
        bitmap.height = rows;
      }
    }

    // Measure the composed moving tree, including the independently rigged foreground.
    // Keeping the capture local and low resolution makes the soft shadows cheap to update.
    maskContext.clearRect(0, 0, columns, rows);
    maskContext.drawImage(treeCanvas, from * dpr, 0, span * dpr, height * dpr, 0, 0, columns, rows);
    if (foreground) {
      maskContext.drawImage(foregroundCanvas, from * dpr, 0, span * dpr, height * dpr, 0, 0, columns, rows);
    }
    const coverage = maskContext.getImageData(0, 0, columns, rows).data;
    const airData = airContext.createImageData(columns, rows);
    const leafData = leafContext.createImageData(columns, rows);
    renderCanopyLight(light, dark, coverage, airData, leafData, {
      columns, rows, stepX: 1 / (pxW * w), stepY: 1 / (pxH * w), offsetX: (from - x) / w, offsetY: -y / w,
    }, elapsed);
    airContext.putImageData(airData, 0, 0);
    leafContext.putImageData(leafData, 0, 0);
    for (const [context, bitmap] of [[air, airMap], [leaves, leafMap]]) {
      context.clearRect(0, 0, context.canvas.width, context.canvas.height);
      context.drawImage(bitmap, from * dpr, 0, span * dpr, height * dpr);
    }
  }

  return { paint };
}

function renderCanopyLight(light, dark, coverage, air, leaves, area, elapsed = 0) {
  const { columns, rows, stepX, stepY, offsetX, offsetY = 0 } = area;
  const [ox, oy] = light.origin;
  const { slope } = light;
  const color = light.color;
  const farColor = light.farColor || color;
  const leafColor = light.surfaceColor;
  const smoothed = new Float32Array(columns * rows);
  const airStrength = light.air * (dark ? 1 : .46);
  const leafStrength = light.leaves * (dark ? 1 : .77);
  const distances = [.019, .042, .076, .119, .177, .25];
  const offsets = distances.map(distance => [Math.round(distance / stepX), Math.round(distance * slope / stepY)]);
  const airPixels = air.data;
  const leafPixels = leaves.data;

  function alpha(col, row) {
    return col < 0 || col >= columns || row < 0 || row >= rows ? 0 : coverage[(row * columns + col) * 4 + 3] / 255;
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      smoothed[row * columns + col] = (alpha(col, row) * 2 + alpha(col - 1, row) + alpha(col + 1, row) +
        alpha(col, row - 1) + alpha(col, row + 1)) / 6;
    }
  }

  function opacity(col, row) {
    return col < 0 || col >= columns || row < 0 || row >= rows ? 0 : smoothed[row * columns + col];
  }

  for (let row = 0; row < rows; row++) {
    const y = (row + .5) * stepY + offsetY;
    const bottomFade = 1 - smooth((row / rows - .77) / .22);
    for (let col = 0; col < columns; col++) {
      const x = (col + .5) * stepX + offsetX;
      const travel = x - ox;
      const along = smooth((travel + .14) / .32) * (1 - .68 * smooth((travel - .28) / .94));
      const border = smooth((x - offsetX) / .13) * (1 - smooth((col / columns - .94) / .06));
      if (along * border < .003) continue;

      const across = y - oy - travel * slope;
      const spread = .86 + Math.max(0, travel) * .36;
      let ray = 0;
      for (let idx = 0; idx < light.shafts.length; idx++) {
        const [baseCenter, width, baseStrength, start, end] = light.shafts[idx];
        const center = baseCenter + Math.sin(elapsed * .28 + idx * 1.9) * .012;
        const strength = baseStrength * (.82 + .18 * Math.sin(elapsed * .42 + idx * 2.3));
        const distance = (across - center) / (width * spread);
        if (Math.abs(distance) >= 2.7) continue;
        const fade = smooth((travel - start) / .24) * (1 - smooth((travel - end + .22) / .34));
        ray += Math.exp(-distance * distance * 1.15) * strength * fade;
      }
      const haze = .24 * Math.exp(-Math.pow(across / .30, 2));
      const incident = along * border * (haze + ray * .72);
      if (incident < .003) continue;

      let obstruction = 0;
      for (const [dx, dy] of offsets) obstruction += opacity(col - dx, row - dy);
      const transmission = Math.exp(-obstruction * .62);
      const i = (row * columns + col) * 4;
      const paint = coverage[i + 3] / 255;
      const near = opacity(col - offsets[0][0], row - offsets[0][1]);
      const relief = Math.max(0, paint - near);
      const bounce = .18 + .82 * transmission;
      const illumination = incident * bounce * paint * (.36 + relief * .82) * leafStrength;
      const scattering = incident * (.20 + transmission * .80) * bottomFade *
        (.80 + .20 * (1 - paint)) * airStrength;
      const tCol = clamp(travel / 1.05);
      airPixels[i] = Math.round(mix(color[0], farColor[0], tCol));
      airPixels[i + 1] = Math.round(mix(color[1], farColor[1], tCol));
      airPixels[i + 2] = Math.round(mix(color[2], farColor[2], tCol));
      airPixels[i + 3] = Math.round(255 * clamp(scattering, 0, 1));
      leafPixels[i] = leafColor[0]; leafPixels[i + 1] = leafColor[1]; leafPixels[i + 2] = leafColor[2];
      leafPixels[i + 3] = Math.round(255 * clamp(illumination, 0, 1));
    }
  }
}
