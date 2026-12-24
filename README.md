# 一棵树 · dsh-tree

`dsh-tree`（一棵树）是为 DeepSeek Harness（DSH）打造的水彩树。它默认停在主会话区右上角，随所在城市的实况天气与当地昼夜切换场景，并联动调整界面配色。

树是悬浮装饰，不占用页面布局，左键操作可穿透到下方内容；右键点击树可打开快捷菜单。

## 截图

| 秋枫 · 晴朗 | 秋枫 · 下雨 | 秋枫 · 下雪 |
| --- | --- | --- |
| ![秋枫在晴朗界面中飘落红叶](assets/screenshots/01-maple-clear.png) | ![秋枫与雨天界面](assets/screenshots/02-maple-rain.png) | ![秋枫枝头覆雪](assets/screenshots/03-maple-snow.png) |
| **青竹 · 日间** | **青竹 · 月夜** | **青竹 · 雪夜** |
| ![日间的青竹与浅色界面](assets/screenshots/04-bamboo-day.png) | ![金色圆月下的青竹与深色界面](assets/screenshots/05-bamboo-moon.png) | ![飘雪夜色中的青竹与深色界面](assets/screenshots/06-bamboo-snow.png) |

## 功能

- **树种与天气**：支持**秋枫**与**青竹**，提供晴朗、下雨、下雪、晚霞、月夜五套场景。开启「跟随实况」后，雨雪优先，其余天气按当地日出日落与时间选择晴朗、晚霞或月夜；关闭后可在菜单或设置中手动选景。
- **界面配色与字体**：随场景调整 DSH 的语义配色（月夜固定使用深色界面，退出后恢复 DSH 原有的主题设置）；也可在右键菜单的「外观模式」中快捷切换浅色 / 深色。支持切换界面字体（默认优先思源宋体并回退系统宋体，可选默认 / 宋体 / 楷体 / 自定义本机字体，代码块保持等宽）。
- **位置与大小**：默认贴齐主会话区右上角，左右侧栏展开或收起时自动适应。右键选择「调整位置和大小」后，拖动框内移动、拖四角等比缩放；按 Esc、「完成调整」或点击框外结束。也可「恢复默认位置和大小」。
- **风与落叶**：鼠标划过树会带动枝叶回弹，快速来回滑动会掀起阵风，风越强，落叶越多、飘得越远。雨天叶片湿重更早脱落，雪天叶片覆雪后下落更迟缓。即使无风，枝叶也会保留轻微的余风摆动。
- **风随 Agent 而动**：每轮运行开始时先起一阵适中的风；思考过程中，风随思考字数逐渐增强，停下后放缓并渐息，退回持续的微风。它与鼠标带起的风共用同一套风场，弯枝、落叶随风变化。
- **城市与天气**：每 15 分钟自动更新，也可手动刷新；支持搜索城市或按 IP 自动定位。可在「设置 → 一棵树」或右键菜单中切换树种、场景、浅色 / 深色外观，开关「跟随实况」与「显示一棵树」。在右键菜单内选择树种或天气后菜单会保持打开，点 ×、菜单外或按 Esc 关闭。

## 安装

需要 DSH `^0.3.0-rc.1` 与 Node.js 22 及以上版本。仓库本身可直接作为插件安装：在 DSH 插件设置中添加 `github:Krishnna2725/dsh-tree`，或选择本地目录安装。

修改源码后重新生成运行时文件与本地 bundle：

```sh
node scripts/build-plugin.mjs
```

也可以在 DSH 的「设置 → 插件」中选择从本地 bundle 安装，指向 `dist/dsh-tree/`。构建会同时更新仓库根目录的 `package.json`、`cordis.patch.yml`、`lib/` 和 `locale/`，提交源码时请一并提交这些文件。

## 数据与隐私

- 天气与偏好设置保存在本机 `$DSH_HOME/dsh-tree/`（默认 `~/.dsh/dsh-tree/`）；树的位置与大小保存在当前浏览器的本地存储中。
- 服务端直接访问公开接口：IP 定位（ipwho.is、api.ip.sb、ipinfo.io）、中国天气网与 Open-Meteo。无需账号或 API key，不收集遥测数据。
- 浏览器客户端只与当前 DSH 的本地 `/dsh-tree/api/*` 路由通信。
- 天气接口不可用时，界面会继续显示最近一次缓存的数据并给出提示；网络恢复后自动重试。

## 开发

- `src/wind-preview.js`：树的渲染、风场、雨雪与落叶动画；`src/canopy-brush.js`、`src/canopy-bamboo.js`、`src/canopy-weather.js`、`src/canopy-light.js` 提供枝叶受力、青竹模块化渲染、天气与光照逻辑。
- `src/plugin/client.js`、`src/plugin/client.css`、`src/plugin/theme.js`：浮层、设置、右键菜单、位置与大小调整及界面配色。
- `src/plugin/host/`：Node.js 天气服务、场景解析、数据存储与 HTTP 路由，细节见 [Host 说明](src/plugin/host/README.md)。
- `scripts/build-plugin.mjs`：构建可安装的插件 bundle。
- `scripts/build-preview.mjs`：构建可离线打开的独立预览台 `dist/dsh-tree.html`。

运行测试：

```sh
node --test test/theme.test.mjs test/agent-wind.test.mjs test/host/*.test.mjs
```
