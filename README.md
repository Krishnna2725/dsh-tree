# 天气枫树 · DeepSeek Harness 美化插件

一棵从窗口右上角伸进来的水彩秋枫。它不占布局、不拦截左键点击：平时安静挂着，鼠标轻拂叶片会带动枝条和叶簇回弹；下雨、下雪、晚霞和月夜会按实时天气与当地昼夜自动切换，整张 DSH 界面的颜色也跟着变。树冠是覆盖在页面顶层的装饰，正文若恰好落在画面下方会被树叶图案盖住，这是当前版本的已知取舍。

当前版本已封装为可安装的本地 DSH bundle。插件只出现在主工作区，设置页、插件页等次级页面不显示。

## 功能

- **五个场景**：晴朗、下雨、下雪、晚霞、月夜。下雨/下雪使用独立天气图层；晴天的晚霞与月夜用 WebGL 在原画上实时打光、加色。夜雨、夜雪直接由暗色模式承载，不再单独绘制素材。
- **一个总开关「跟随实况」**：开启时，由天气、当地日出日落和当前时间决定场景；关闭后，五个场景变为可点选。默认开启，开关旁有一句说明。
- **月夜自动深色**：只有月夜会强制界面切到深色；退出月夜后回到 DSH 当前的浅/深设置，不改你的偏好。其余四个场景跟随 DSH 当前主题。
- **界面配色**：每个场景覆盖 DSH 已公开的语义 token（背景、文字、边框、交互态等），不替换任何页面结构；菜单、弹窗、代码块等仍按 DSH 自己的组件规范显示。
- **右键菜单**：只有右键落在树叶/树冠上才打开（或已打开的菜单会关闭）；左键始终穿透。菜单里有「跟随实况」、五个场景和「显示枫树」。完整设置也能从「设置 → 天气枫树」进入。
- **显示枫树**：只暂时隐藏画面，不改界面配色和偏好；重新打开开关即可恢复。彻底停用插件请去 DSH 插件列表操作。
- **天气与定位**：每 15 分钟自动更新，也可手动刷新；IP 自动定位或搜索城市。中国城市优先走中国天气网，其余/失败回退到 Open-Meteo；全部免 API key。
- **无手动造风控件**：风按画面自身的阵风调度演，预报风速不参与。旧的「旧版雨 / 旧版雪」对照素材不打包进插件。

## 安装

仓库只保留源码与素材，构建产物不提交。先构建，再把 `dist/dsh-weather-canopy/` 作为本地 bundle 安装：

```sh
node scripts/build-plugin.mjs
```

然后在 DSH 的「设置 → 插件」里选择从本地 bundle 安装，指向 `dist/dsh-weather-canopy/`，按 DSH 的提示重新载入插件。要求 DSH `^0.3.0-rc.1`（当前 0.3.0-rc.1）与 Node 22+。

插件自包含：Web 客户端（`lib/client.js`）、Host 路由与数据服务（`src/plugin/host/`）、五个场景的 WebP 素材、locale、图标都已打进 bundle。

## 已知限制

- 挂载点是 DSH 的 `shell.overlay`，它在所有内容列之上，没有位于内容列下方的背景槽。因此枫树会覆盖它所在位置的正文或控件；左键点击仍能穿透。要做到“只在留白上作画”需要 DSH 提供真正的背景槽位，纯插件无法可靠实现。
- 右键菜单只对树冠热点生效。当右键落在树冠覆盖的普通正文上时，原生文本菜单会被插件菜单替换；其它位置的右键不受影响。设置页始终提供完整等价的操作。
- 系统「减少动态效果」设置不会让枫树停止动画（按产品要求保留持续动效）；动画只在标签页隐藏时暂停，不提供全局停用开关，彻底停用请禁用插件。
- 天气来自免 key 公开接口，可能被网络环境拦截或限流；中国城市优先中国天气网，其余回退 Open-Meteo。IP 自动定位是城市级精度。

## 使用

1. 打开 DSH 主界面，右上角出现枫树（如果没出现：设置 → 插件 → 天气枫树 已启用，并且「显示枫树」为开）。
2. 右键树冠打开快捷菜单；或在设置里打开完整面板。
3. 关闭「跟随实况」后可手动选五个场景；重新开启即恢复天气驱动。
4. 要更新天气：设置面板顶部的「刷新」，或等着下一次 15 分钟自动刷新。
5. 设置面板里可搜索城市并确认，也可用「自动定位」。自动定位是 IP 级精度，可能偏；需要精确就搜索城市。

## 数据与隐私

- 状态只保存在本机 `~/.dsh/dsh-weather-canopy/`：`state.json`（偏好、定位选择、定位缓存）与 `weather-cache.json`（最近一次天气、失败重试信息）。
- Host 端直接访问公开接口：IP 定位（ipwho.is / api.ip.sb / ipinfo.io，任一成功即用）、中国天气网（城市搜索、实时天气）、Open-Meteo（地理编码与天气预报）。没有账号、没有 API key、没有遥测。
- 浏览器客户端只与本机 DSH 的 `/dsh-weather-canopy/api/*` 通信，不跨域直连第三方天气服务。

## 开发

- [src/wind-preview.js](src/wind-preview.js)：树冠 WebGL 着色、雨雪、晚霞/月夜、前景层、风场与落叶调度。`src/canopy-brush.js`、`src/canopy-weather.js`、`src/canopy-light.js` 给它提供物理、天气与光照助手；插件构建会把它们与 `engine.wrapper.txt` 一起编进 client bundle。
- [src/plugin/client.js](src/plugin/client.js) / [client.css](src/plugin/client.css)：浮层、设置页、右键菜单、主题与状态同步。`theme.js` 定义五个场景的 DSH token 映射。
- [src/plugin/host/](src/plugin/host/)：纯 Node 的天气服务与路由；不仅负责网络数据，也负责把偏好落盘和算出 `resolvedScene`。`providers.js` 可在离线测试中注入 fetch。
- [scripts/build-plugin.mjs](scripts/build-plugin.mjs)：生成 `dist/dsh-weather-canopy` 本地 bundle。
- [scripts/build-preview.mjs](scripts/build-preview.mjs)：生成独立调试台 `dist/weather-canopy.html`（内嵌素材，可离线打开；保留旧版雨/雪对照，不随插件发布）。

回归检查：

```sh
node --test test/theme.test.mjs test/host/*.test.mjs
```

`src/wind-preview.js` 仍然保持预览台可直接运行。若只想看原画和交互调试台：

```sh
node scripts/build-preview.mjs
```

然后打开 `dist/weather-canopy.html`。完整底图变形、体积光和水洗依赖 WebGL。

## 文档

- [美术与风动工作流程](docs/美术与风动工作流程.md)
- [秋枫天气素材规范](docs/秋枫天气素材规范.md)
- [参考资料](docs/references/)
