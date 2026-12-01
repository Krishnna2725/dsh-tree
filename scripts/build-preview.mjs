import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const layers = ['back', 'middle', 'front'];
const read = (path, encoding) => readFile(new URL(path, root), encoding);
const pngUrl = async (name) => `data:image/png;base64,${await read(`assets/${name}`, 'base64')}`;

const [template, source, atlas, ...textures] = await Promise.all([
  read('src/preview.html', 'utf8'),
  read('src/wind-preview.js', 'utf8'),
  pngUrl('maple-sprite-atlas.png'),
  ...layers.map((layer) => pngUrl(`maple-${layer}.png`)),
]);

const canopy = Object.fromEntries(layers.map((layer, index) => [layer, textures[index]]));
const script = source
  .replace('__CANOPY_TEXTURES__', () => JSON.stringify(canopy))
  .replace('__FOREGROUND_ATLAS__', () => JSON.stringify(atlas));
const html = template.replace('__PREVIEW_SCRIPT__', () => `\n${script}`);

await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/weather-canopy.html', root), html, 'utf8');
console.log('Built dist/weather-canopy.html');
