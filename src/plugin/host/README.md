# dsh-tree · Host 数据层

插件在 DeepSeek Harness Web Server 中运行的 Node.js 数据层，使用原生 ESM，无第三方依赖。它负责偏好与天气缓存、城市定位与搜索、天气获取、本地日出日落计算、场景解析，以及 JSON API 和插件素材路由。

## 文件

| 文件 | 职责 |
| --- | --- |
| `index.js` | DSH Host 插件入口：注册路由与清理函数 |
| `http.js` | 请求分发、JSON 与静态素材响应、路径校验 |
| `service.js` | 偏好与定位、天气缓存、刷新、搜索及场景解析的业务层 |
| `scene.js` | `resolveScene()` 场景规则 |
| `providers.js` | IP 定位、Open-Meteo、中国天气网的请求与字段映射 |
| `sun.js` | 本地日出日落计算 |
| `time.js` | 时区与本地日期工具 |
| `store.js` | `state.json`、`weather-cache.json` 的读取与原子写入 |
| `errors.js` | 服务错误类型与校验辅助函数 |

## 接入

```js
export const inject = ['webServer']
export function apply(ctx) {
  ctx.effect(() => registerRoutes(ctx), 'dsh-tree: routes')
}
```

路由默认挂载在 `/dsh-tree`，沿用 DSH WebServer 的鉴权。数据目录优先级为显式 `homeDir`、`DSH_HOME`、`~/.dsh`，实际文件位于其中的 `dsh-tree/`。素材目录默认为 `assets/plugin`。

## API

以下路径均相对于挂载前缀。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/state` | 返回完整状态；`?refresh=1` 强制刷新 |
| POST | `/api/preferences` | 更新 `follow`、`scene`、`showTree`、`tree`（`maple` / `bamboo`）、`font`（`default` / `serif` / `kai` / `custom`）、`customFont` 中的任意字段，不联网 |
| GET | `/api/search?q=…` | 搜索城市，最多返回 8 条，结果会补充可用的中国天气网城市代码 |
| POST | `/api/city` | 传入 `{ city }` 选择城市，或传入 `{ auto: true }` 重新自动定位 |
| POST | `/api/location/auto` | 重新按 IP 自动定位 |
| POST | `/api/refresh` | 强制刷新天气；尚无定位时会重试自动定位 |
| GET / HEAD | `/assets/<path>` | 返回插件素材 |

JSON 请求体上限为 16 KiB。参数或 JSON 无效时返回 400；上游天气服务失败时返回对应的错误响应，已有的有效缓存会继续保留。

## 场景规则

开启「跟随实况」时：

1. 天气为雨或雪时，分别显示「下雨」或「下雪」。
2. 晴朗天气下，日出前 25 分钟至日出后 40 分钟、日落前后各 35 分钟显示「晚霞」；当地白昼显示「晴朗」，夜间显示「月夜」。
3. 缺少日出日落数据时，按位置时区的当地时间回退：05:00–08:00 和 17:00–20:00 为晚霞，08:00–17:00 为晴朗，其余为月夜。

关闭「跟随实况」后直接使用用户选择的场景。

## 数据与刷新

- `state.json`：偏好、当前城市与上次定位结果。
- `weather-cache.json`：最近一次天气数据及刷新信息。
- 天气有效期为 15 分钟；请求失败后按退避间隔重试，成功前继续显示上次的有效天气。
- 自动定位优先使用网络 IP，结果会被缓存；手动选择城市时先查 Open-Meteo 地理编码，中国大陆城市优先使用中国天气网实时天气，其余或失败时使用 Open-Meteo。

## 测试

```sh
node --test test/host/*.test.mjs
```

测试全部离线运行，使用注入的 `fetchImpl`、时钟与临时数据目录。
