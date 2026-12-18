#!/usr/bin/env node
// Build the local DSH bundle in dist/dsh-weather-canopy.
// The generated artifact is self-contained: host routes, artwork, locale,
// metadata, and one browser bundle holding the theme + canopy engine + UI.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'dist', 'dsh-weather-canopy')
const rel = (...parts) => path.join(root, ...parts)

function fail(message) {
  console.error(`build-plugin: ${message}`)
  process.exit(1)
}

function read(file) {
  return fs.readFileSync(rel(file), 'utf8')
}

function copy(relativeSource, relativeTarget = relativeSource) {
  fs.cpSync(rel(relativeSource), path.join(outDir, relativeTarget), { recursive: true })
}

if (!outDir.startsWith(path.join(root, 'dist') + path.sep)) fail('unexpected output directory')
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

// ---- artwork + manifest ----------------------------------------------------
const assetManifest = JSON.parse(read('assets/plugin/manifest.json'))
const treeLayers = {}
for (const row of ['back', 'middle', 'front']) treeLayers[row] = assetManifest.base[row]
const weather = {}
for (const kind of ['rain', 'snow', 'dusk', 'night']) weather[kind] = assetManifest.weather[kind]
const trees = {
  maple: { layers: treeLayers, atlas: assetManifest.base.atlas, weather },
}
const wash = assetManifest.weather.rain.wash

// ---- engine ----------------------------------------------------------------
const windSource = read('src/wind-preview.js')
const topEnd = windSource.indexOf("document.querySelectorAll('[data-tree]').forEach(b=>b.addEventListener")
if (topEnd < 0) fail('cannot find the end of the retained engine top section')
const foregroundStart = windSource.indexOf('const foregroundLayer = (() => {')
const foregroundEnd = windSource.indexOf("$('foreground').onchange=paint;", foregroundStart)
if (foregroundStart < 0 || foregroundEnd < 0) fail('cannot find the foregroundLayer module')
const retainedTop = windSource.slice(0, topEnd).trimEnd()
const foreground = windSource.slice(foregroundStart, foregroundEnd).trimEnd()
const helpers = [
  read('src/canopy-brush.js'),
  read('src/canopy-weather.js'),
  read('src/canopy-light.js'),
]

const boot = `
function setTheme(value){ dark = Boolean(value); }
resize();
loadBaseArtwork(currentTree).then(base => {
  if (disposed) return;
  if (gl && !gpu) throw new Error('树枝绘制初始化失败');
  defaultArtwork = base;
  activeArtwork = base;
  brush.setTree(treeConfigs[currentTree].brushBranches, treeConfigs[currentTree].freqScale);
  foregroundLayer.setTree(treeConfigs[currentTree], trees[currentTree].atlas);
  loaded = true;
  paint();
  updateControls();
  env.onReady();
}).catch(error => {
  if (disposed) return;
  console.error('[weather-canopy] artwork failed', error);
  env.onError(error);
});
`
let body = [...helpers, retainedTop, foreground, boot].join('\n')
body = body.replace('const trees = __TREES__;', () => `const trees = ${JSON.stringify(trees)};`)
body = body.replace('const sharedWashSrc = __SHARED_WASH__;', () => `const sharedWashSrc = ${JSON.stringify(wash)};`)
body = body.replace('sharedWashImage.src = sharedWashSrc;', () => 'sharedWashImage.src = __assetBase + sharedWashSrc;')
body = body.replace('image.src=src;', () => 'image.src=__assetBase + src;')
body = body.replace('art.src=trees[currentTree].atlas;', () => 'art.src=__assetBase + trees[currentTree].atlas;')
body = body.replace('art.src = atlasSrc;', () => 'art.src = __assetBase + atlasSrc;')
if (body.includes('__TREES__') || body.includes('__SHARED_WASH__')) fail('unreplaced source placeholder')

let engine = read('src/plugin/engine.wrapper.txt')
if (!engine.includes('/*__ENGINE_BODY__*/')) fail('engine wrapper is missing its body marker')
engine = engine.replace('/*__ENGINE_BODY__*/', () => body)
if (!engine.includes('const __assetBase = env.assetBase')) fail('wrapper missing asset base binding')

// ---- theme -----------------------------------------------------------------
let theme = read('src/plugin/theme.js')
theme = theme.replace(/^export\s+/gm, '')
const themeBlock = `
  const __theme = (() => {
${theme}
    return { THEME_SOURCE, SCENES, buildThemeOverrides };
  })();
  const { THEME_SOURCE, SCENES, buildThemeOverrides } = __theme;
`

// ---- client + styles -------------------------------------------------------
let client = read('src/plugin/client.js')
const css = read('src/plugin/client.css')
if (!client.includes('/*__THEME__*/') || !client.includes('/*__ENGINE__*/') || !client.includes('/*__CSS__*/')) {
  fail('client placeholders missing')
}
client = client.replace('/*__THEME__*/', () => themeBlock)
client = client.replace('/*__ENGINE__*/', () => engine)
client = client.replace('/*__CSS__*/', () => `const CSS = ${JSON.stringify(css)};`)

const packageJson = {
  name: 'dsh-weather-canopy',
  version: '0.1.0',
  private: true,
  description: 'A living weather canopy for DeepSeek Harness: five maple scenes driven by live weather, local time and your theme.',
  type: 'module',
  main: './src/plugin/host/index.js',
  exports: {
    '.': './src/plugin/host/index.js',
    './client': './lib/client.js',
    './locale/*.json': './locale/*.json',
    './icon': './icon.svg',
    './package.json': './package.json',
  },
  files: [
    'src/plugin',
    'lib',
    'assets/plugin',
    'locale/*.json',
    'icon.svg',
    'cordis.patch.yml',
    'README.md',
  ],
  dsh: {
    bundle: { patch: './cordis.patch.yml' },
    client: {
      platform: 'web',
      immediately: true,
      inject: ['@deepseek-ai/dsh-client-ui-layout', '@deepseek-ai/dsh-client-ui-settings'],
    },
  },
  engines: { dsh: '^0.3.0-rc.1' },
}
const patch = `- insert:
    - id: dsh-weather-canopy
      name: 'dsh-weather-canopy'
`
const localeZh = {
  meta: {
    title: '天气枫树',
    description: '在主界面右上角种一棵随季节座标的枫树：晴朗、下雨、下雪、晚霞、月夜五种场景，跟随实况天气与本地昼夜，并让 DSH 界面配色一起变化。可在设置中开关「跟随实况」、手动选择场景、搜索城市或定位。',
  },
}
const localeEn = {
  meta: {
    title: 'Weather Canopy',
    description: 'A maple canopy in the top-right of the main workspace. Clear, rain, snow, dusk and moonlit night follow live weather and local daylight while the DSH interface palette changes with them.',
  },
}
const pluginReadme = `# 天气枫树 · Weather Canopy

A living watercolor maple canopy for DeepSeek Harness. It sits in the top-right corner of the main workspace, clear of the layout and click-through, and changes the whole interface palette with the weather.

## 使用

- 设置 → 天气枫树，或右键落在树叶上，打开设置/快捷菜单。
- **跟随实况**：开启时每天按本地天气和日出日落自动选择 晴朗 / 下雨 / 下雪 / 晚霞 / 月夜；关闭后可手动选景。
- **显示枫树**：只暂时隐藏画面，不改配色与偏好；彻底停用请去 DSH 插件列表。
- **月夜**会把界面切到深色，退出后回到 DSH 原来的浅/深设置；其余场景跟随 DSH 当前主题。
- 每 15 分钟自动更新天气，也可在设置中手动刷新、搜索城市或使用 IP 自动定位。全部使用免密钥公开接口。
- 旧版雨、旧版雪对照素材不包含在本 bundle 中。
`

// ---- write -----------------------------------------------------------------
const hostDir = path.join(outDir, 'src', 'plugin', 'host')
fs.mkdirSync(hostDir, { recursive: true })
copy('src/plugin/host', 'src/plugin/host')
copy('assets/plugin', 'assets/plugin')
copy('src/plugin/theme.js', 'src/plugin/theme.js')
copy('icon.svg')
fs.mkdirSync(path.join(outDir, 'lib'), { recursive: true })
fs.mkdirSync(path.join(outDir, 'locale'), { recursive: true })
fs.writeFileSync(path.join(outDir, 'lib', 'client.js'), client)
fs.writeFileSync(path.join(outDir, 'locale', 'zh.json'), JSON.stringify(localeZh, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'locale', 'en.json'), JSON.stringify(localeEn, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'package.json'), JSON.stringify(packageJson, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'cordis.patch.yml'), patch)
fs.writeFileSync(path.join(outDir, 'README.md'), pluginReadme)
fs.writeFileSync(path.join(outDir, 'src', 'plugin', 'host', 'package.json'), JSON.stringify({
  name: 'dsh-weather-canopy-host',
  private: true,
  type: 'module',
}, null, 2) + '\n')

const size = (file) => fs.statSync(file).size
const clientSize = size(path.join(outDir, 'lib', 'client.js'))
console.log(`built ${path.relative(root, outDir)}`)
console.log(`  client ${(clientSize / 1024 / 1024).toFixed(2)} MiB`)
console.log(`  locale: zh, en; icon: ${fs.existsSync(path.join(outDir, 'icon.svg')) ? 'yes' : 'no'}`)
console.log(`  scenes: ${Object.keys(weather).join(', ')}; legacy excluded: ${!Object.keys(weather).some(k => /Legacy/i.test(k))}`)
