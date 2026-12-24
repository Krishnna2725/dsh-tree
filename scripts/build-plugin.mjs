#!/usr/bin/env node
// Build the local DSH bundle in dist/dsh-tree, and refresh the generated
// runtime files beside the source so the GitHub repository is installable too.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'dist', 'dsh-tree')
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
  ...(assetManifest.bamboo ? { bamboo: assetManifest.bamboo } : {}),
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
  read('src/canopy-bamboo.js'),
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
  console.error('[dsh-tree] artwork failed', error);
  env.onError(error);
});
`
let body = [...helpers, retainedTop, foreground, boot].join('\n')
body = body.replace('const trees = __TREES__;', () => `const trees = ${JSON.stringify(trees)};`)
body = body.replace("let currentTree = 'maple';", () => "let currentTree = trees[__initialTree] ? __initialTree : 'maple';")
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
  name: 'dsh-tree',
  version: '0.1.0',
  description: 'A living watercolor tree for DeepSeek Harness: five scenes driven by live weather, local time and your theme.',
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
    - id: dsh-tree
      name: 'dsh-tree'
`
const localeZh = {
  meta: {
    title: '一棵树',
    description: '在主界面种一棵随天气变化的树：支持秋枫与青竹，晴朗、下雨、下雪、晚霞、月夜五种场景，跟随实况天气与本地昼夜，并让 DSH 界面配色一起变化。可在设置或右键菜单中切换树种与场景、快捷切换浅色或深色外观、开关「跟随实况」与显示、搜索城市或定位。',
  },
}
const localeEn = {
  meta: {
    title: 'dsh-tree',
    description: 'A living watercolor tree (maple or bamboo) for DeepSeek Harness. Clear, rain, snow, dusk and moonlit night follow live weather and local daylight while the DSH interface palette changes with them. Switch tree, scene or light/dark appearance from the right-click menu.',
  },
}
const pluginReadme = `# 一棵树 · dsh-tree

为 DeepSeek Harness 打造的水彩树，支持秋枫与青竹。默认位于主会话区右上角，随实况天气与昼夜切换场景，并联动调整界面配色。

## 使用

- 在「设置 → 一棵树」打开完整设置，或右键点击树打开快捷菜单。
- **树种**：可在秋枫与青竹之间切换。
- **字体切换**：界面字体默认优先思源宋体并回退系统宋体，可在设置中切换默认 / 宋体 / 楷体 / 自定义本机字体（代码块保持等宽）。
- **跟随实况**：开启后根据所在城市天气、日出日落与当地时间，自动选择晴朗、下雨、下雪、晚霞或月夜；关闭后可手动选景。
- **显示一棵树**：隐藏树，不改界面配色与偏好设置；停用插件请在 DSH 插件列表中操作。
- **外观模式**：右键菜单可快捷切换浅色 / 深色，沿用 DSH 的主题偏好；月夜固定深色，退出月夜后恢复你原本的浅色或深色设置。
- **位置与大小**：右键树选择「调整位置和大小」，拖动框内移动，拖四角等比缩放。按 Esc、「完成调整」或点击框外结束；可随时恢复默认位置和大小。设置保存在当前浏览器。
- **右键菜单**：选择树种、场景或外观模式后菜单不会自动关闭，点 ×、菜单外或按 Esc 收起。
- **风与落叶**：鼠标划过树会带动枝叶；快速来回滑动会掀起阵风，风越强，落叶越多、飘得越远。雨天叶片湿重更早脱落，雪天叶上的积雪会让下落更迟缓。Agent 的风减弱后会缓息，所有天气下枝叶都保留轻微微风摆动。
- 天气每 15 分钟自动更新，也可手动刷新、搜索城市或按 IP 自动定位。
`

// ---- write -----------------------------------------------------------------
const rootArtifacts = {
  'package.json': JSON.stringify(packageJson, null, 2) + '\n',
  'cordis.patch.yml': patch,
  'lib/client.js': client,
  'locale/zh.json': JSON.stringify(localeZh, null, 2) + '\n',
  'locale/en.json': JSON.stringify(localeEn, null, 2) + '\n',
}

// The source tree supplies src/plugin, assets/plugin, theme.js and icon.svg.
// Only generated files are written here, so a GitHub install needs no build.
for (const [file, contents] of Object.entries(rootArtifacts)) {
  const destination = rel(file)
  fs.mkdirSync(path.dirname(destination), { recursive: true })
  fs.writeFileSync(destination, contents)
}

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
fs.writeFileSync(path.join(outDir, 'package.json'), rootArtifacts['package.json'])
fs.writeFileSync(path.join(outDir, 'cordis.patch.yml'), patch)
fs.writeFileSync(path.join(outDir, 'README.md'), pluginReadme)
fs.writeFileSync(path.join(outDir, 'src', 'plugin', 'host', 'package.json'), JSON.stringify({
  name: 'dsh-tree-host',
  private: true,
  type: 'module',
}, null, 2) + '\n')

const size = (file) => fs.statSync(file).size
const clientSize = size(path.join(outDir, 'lib', 'client.js'))
console.log(`built ${path.relative(root, outDir)}`)
console.log(`  client ${(clientSize / 1024 / 1024).toFixed(2)} MiB`)
console.log(`  locale: zh, en; icon: ${fs.existsSync(path.join(outDir, 'icon.svg')) ? 'yes' : 'no'}`)
console.log(`  scenes: ${Object.keys(weather).join(', ')}`)
