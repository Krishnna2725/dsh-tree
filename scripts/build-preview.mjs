import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const layers = ['back', 'middle', 'front'];
const read = (path, encoding) => readFile(new URL(path, root), encoding);
const pngUrl = async (name) => `data:image/png;base64,${await read(`assets/${name}`, 'base64')}`;

async function loadSet(prefix, hasAtlas = true) {
  const pieces = hasAtlas ? [...layers, 'atlas'] : [...layers];
  const files = await Promise.all(pieces.map((piece) => pngUrl(`${prefix}/${piece}.png`)));
  return Object.fromEntries(pieces.map((piece, index) => [piece, files[index]]));
}

const [template, source, brush, bamboo, weather, light, sharedWash, mapleLayers, mapleAtlas,
  mapleRain, mapleRainLegacy, mapleSnow, mapleSnowLegacy,
  bambooCanopy, bambooTwigMasks, bambooAtlas, bambooRainCanopy, bambooRainAtlas, bambooSnowCanopy, bambooSnowAtlas] = await Promise.all([
  read('src/preview.html', 'utf8'),
  read('src/wind-preview.js', 'utf8'),
  read('src/canopy-brush.js', 'utf8'),
  read('src/canopy-bamboo.js', 'utf8'),
  read('src/canopy-weather.js', 'utf8'),
  read('src/canopy-light.js', 'utf8'),
  pngUrl('weather/rain/wash.png'),
  Promise.all(layers.map((layer) => pngUrl(`maple-${layer}.png`))),
  pngUrl('maple-sprite-atlas.png'),
  loadSet('weather/rain'),
  loadSet('weather/rain-legacy'),
  loadSet('weather/snow'),
  loadSet('weather/snow-legacy'),
  pngUrl('bamboo/canopy.png'),
  existsSync(new URL('assets/bamboo/twig-masks.png', root))
    ? pngUrl('bamboo/twig-masks.png')
    : Promise.resolve(null),
  pngUrl('bamboo/atlas.png'),
  pngUrl('bamboo/weather/rain/canopy.png'),
  pngUrl('bamboo/weather/rain/atlas.png'),
  existsSync(new URL('assets/bamboo/weather/snow/canopy.png', root))
    ? pngUrl('bamboo/weather/snow/canopy.png')
    : Promise.resolve(null),
  existsSync(new URL('assets/bamboo/weather/snow/atlas.png', root))
    ? pngUrl('bamboo/weather/snow/atlas.png')
    : Promise.resolve(null),
]);

const trees = {
  maple: {
    layers: Object.fromEntries(layers.map((layer, index) => [layer, mapleLayers[index]])),
    atlas: mapleAtlas,
    weather: {
      rain: mapleRain,
      rainLegacy: mapleRainLegacy,
      snow: mapleSnow,
      snowLegacy: mapleSnowLegacy,
    },
  },
  bamboo: {
    canopy: bambooCanopy,
    ...(bambooTwigMasks ? { twigMasks: bambooTwigMasks } : {}),
    atlas: bambooAtlas,
    weather: {
      rain: { canopy: bambooRainCanopy, atlas: bambooRainAtlas },
      ...(bambooSnowCanopy && bambooSnowAtlas ? { snow: { canopy: bambooSnowCanopy, atlas: bambooSnowAtlas } } : {}),
    },
  },
};

const script = source
  .replace('__TREES__', () => JSON.stringify(trees))
  .replace('__SHARED_WASH__', () => JSON.stringify(sharedWash));
const html = template.replace('__PREVIEW_SCRIPT__', () => `\n'use strict';\n${brush}\n${bamboo}\n${weather}\n${light}\n${script}`);

await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/dsh-tree.html', root), html, 'utf8');
console.log('Built dist/dsh-tree.html');
