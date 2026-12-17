import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const layers = ['back', 'middle', 'front'];
const weatherDirs = [
  ['rain', 'rain', true],
  ['rainLegacy', 'rain-legacy', true],
  ['snow', 'snow', false],
  ['snowLegacy', 'snow-legacy', false],
];
const read = (path, encoding) => readFile(new URL(path, root), encoding);
const pngUrl = async (name) => `data:image/png;base64,${await read(`assets/${name}`, 'base64')}`;

const [template, source, brush, weather, light, atlas, ...textures] = await Promise.all([
  read('src/preview.html', 'utf8'),
  read('src/wind-preview.js', 'utf8'),
  read('src/canopy-brush.js', 'utf8'),
  read('src/canopy-weather.js', 'utf8'),
  read('src/canopy-light.js', 'utf8'),
  pngUrl('maple-sprite-atlas.png'),
  ...layers.map((layer) => pngUrl(`maple-${layer}.png`)),
]);

const canopy = Object.fromEntries(layers.map((layer, index) => [layer, textures[index]]));
const weatherArt = Object.fromEntries(await Promise.all(weatherDirs.map(async ([mode, dir, hasWash]) => {
  const pieces = [...layers, 'atlas', ...(hasWash ? ['wash'] : [])];
  const files = await Promise.all(pieces.map((piece) => pngUrl(`weather/${dir}/${piece}.png`)));
  return [mode, Object.fromEntries(pieces.map((piece, index) => [piece, files[index]]))];
})));
const script = source
  .replace('__CANOPY_TEXTURES__', () => JSON.stringify(canopy))
  .replace('__WEATHER_ART__', () => JSON.stringify(weatherArt))
  .replace('__FOREGROUND_ATLAS__', () => JSON.stringify(atlas));
const html = template.replace('__PREVIEW_SCRIPT__', () => `\n'use strict';\n${brush}\n${weather}\n${light}\n${script}`);

await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/weather-canopy.html', root), html, 'utf8');
console.log('Built dist/weather-canopy.html');
