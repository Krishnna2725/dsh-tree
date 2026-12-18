# dsh-weather-canopy · Host 数据层

天气枫叶插件在 DeepSeek Harness（DSH）Web Server 内运行的主机端（Node ESM，无第三方依赖）。
它负责：偏好与天气缓存持久化、自动 IP 定位、城市搜索与手动选择、中国天气网 / Open-Meteo
天气、本地日出日落计算、场景推导，以及 HTTP 路由（JSON API + 插件静态素材）。

所有文件位于 `src/plugin/host/`；对应离线测试位于 `test/host/`。不发网络请求于模块导入阶段；
第一次异步调用（`getState` 等）才会读盘、按需定位和刷新天气。

## 文件

| 文件 | 职责 |
| --- | --- |
| `index.js` | DSH Host 插件入口：`inject = ['webServer']`、`apply(ctx)`、`registerRoutes(ctx, options)`、`resolveHomeDir(env)` |
| `http.js` | `createRequestHandler({service, base, assetsDir, logger})`；API 分发、请求体上限、静态素材与穿越防护；`DEFAULT_BASE_PATH`、`MAX_BODY_BYTES`、`ASSET_CACHE_CONTROL`、`DEFAULT_ASSETS_DIR`、`ASSET_CONTENT_TYPES`、`normalizeBase` |
| `service.js` | `createWeatherService({homeDir, fetchImpl, now, logger})` 及可测的纯辅助（`resolveScene` 由 `scene.js` 提供；`validatePreferencesPatch`、`normalizePreferences`、`retryDelayMs`、`locationKey`、`STATE_VERSION`、`WEATHER_CACHE_VERSION`、`WEATHER_REFRESH_MS`、`RETRY_BACKOFF_MS` 等） |
| `scene.js` | 纯场景推导 `resolveScene({preferences, weather, sun, now, timezone})`、`DEFAULT_PREFERENCES`、`SCENES`、`WEATHER_KINDS`、窗口常量 |
| `providers.js` | 上游解析/抓取与映射（IP、Open-Meteo、中国天气网），全部接收显式 `fetchImpl` |
| `sun.js` | `getSolarTimes(date, latitude, longitude)`、`computeSunTimes(location, nowMs)`；本地天文计算，无网络 |
| `time.js` | `Intl` 时区工具：`isValidTimeZone`、`getLocalDateParts`、`getLocalMinutesOfDay`、`getTimeZoneOffsetMs`、`zonedDateTimeToEpoch` |
| `store.js` | `createStore({homeDir, logger})`、`readJsonFile`、`writeJsonAtomic`、文件名常量 |
| `errors.js` | `WeatherServiceError(message, {status, code, cause})`、`isPlainObject` |
| `package.json` | 仅 `{"private":true,"type":"module"}`：仓库根暂无 `package.json` 时保证 `.js` 仍按 ESM 加载；若根以后声明 `"type":"module"` 也不冲突 |

## DSH Host 插件集成

参考：`/tmp/dsh-weather-ref/dsh-agent-preset/skills/dsh-doc/references/host-plugin.md`
（Host 插件：`export function apply(ctx, config)`，可选 `export const inject = [...]`，在 `apply` 内用
`ctx.effect` / `ctx.on` 注册并在清理函数中释放）与 `dsh-host-webserver` 的 `WebRoute` 约定。

```js
// src/plugin/host/index.js
export const inject = ['webServer']
export function apply(ctx) {
  ctx.effect(() => registerRoutes(ctx), 'dsh-weather-canopy: routes')
}
```

- `registerRoutes(ctx, { base = '/dsh-weather-canopy', homeDir, assetsDir, service, fetchImpl, now, logger })`
  返回 `ctx.webServer.register({ kind: 'prefix', path: mount, handler })` 的 disposer。
- 仅注册**一个** `prefix` 路由，`path` 为 `/dsh-weather-canopy`（不带尾斜杠）。`prefix` 匹配
  `/dsh-weather-canopy` 与 `/dsh-weather-canopy/...`；其它路径不会进入本 handler。
- 路由对象**不带 `auth` 字段**，沿用 DSH WebServer 的默认鉴权（不覆盖、不绕过）。浏览器同源携带
  现有会话调用即可；Server 端测试可直接挂载 `createRequestHandler`。
- `homeDir` 解析顺序：显式传入的非空 `homeDir` → 环境变量 `DSH_HOME`（去空白）→ `~/.dsh`。
  数据写到 `<homeDir>/dsh-weather-canopy/`，**不使用** DSH profile 目录。
- `apply` 内不同步联网；`createWeatherService` 不在构造时读盘或抓取。
- 默认素材目录 `assetsDir = <repo>/assets/plugin`（由 `http.js` 位置解析并 `path.resolve`），
  `registerRoutes` / `createRequestHandler` 均可覆盖，便于测试或宿主换目录。

## HTTP API

挂载前缀默认 `/dsh-weather-canopy`。下表路径均相对于挂载前缀：浏览器用
`/dsh-weather-canopy/api/state` 等。自定义 `base`（如 `/x/`）会规范化为 `/x`（去掉尾斜杠；拒绝
`/`、空串、非 `/` 开头、相对路径，抛 `TypeError`）。

所有 `/api/*` JSON 响应带：`Content-Type: application/json; charset=utf-8`、`Content-Length`、
`Cache-Control: no-store`、`X-Content-Type-Options: nosniff`。`HEAD` 只对静态素材开放；对 API
用 `HEAD` 得到 405（空 body）。

| 方法 | 路径 | 请求 | 成功响应 |
| --- | --- | --- | --- |
| GET | `/api/state` | 无；`?refresh=1` 或 `?refresh=true` 强制刷新（先重试自动定位） | `200` 完整 State |
| POST | `/api/preferences` | JSON 对象，`{follow?, scene?, showTree?}` 的任意子集；未知字段/类型错误 → 400 `invalid_preferences`；不联网 | `200` 完整 State |
| GET | `/api/search?q=…` | `q` 必填（缺失 → 400 `missing_query`）；空/纯空白 → 空结果；长度 > 80 → 400 `invalid_query` | `200` `{ "results": [City, …] }`（最多 8 条） |
| POST | `/api/city` | `{ "city": City }` 或 `{ "auto": true }`；其余形状 → 400 `invalid_body`；`city` 校验失败 → 400 `invalid_city` | `200` 完整 State |
| POST | `/api/location/auto` | 任意/空 body（忽略内容）；等价于 `{ "auto": true }` | `200` 完整 State |
| POST | `/api/refresh` | 任意/空 body（忽略内容）；强制刷新天气（未定位成功时也强制重试自动定位） | `200` 完整 State |
| GET/HEAD | `/assets/<relative>` | 插件素材，见下 | `200` 图片字节或空 body（HEAD） |

其它路径 → `404` JSON；已知路径方法不符 → `405` JSON 且带 `Allow`（如 `GET`、`POST`、
`GET, HEAD`）。路径大小写敏感。查询串对 `/api/state` 只认 `refresh=1|true`。

### 请求体规则

- 有 body 的 JSON 路由使用同一读取器：上限 **16 KiB（16384 字节）**，同时检查
  `Content-Length` 与流式累计字节（chunked / 无长度同样受限）；超过 → `413` `payload_too_large`
  （并带 `Connection: close`）。恰好 16384 字节仍被接受。
- 空 body / 纯空白 → 400 `invalid_json`；JSON 语法错误（含客户端中止上传导致的截断）→ 400
  `invalid_json`；合法 JSON 但非对象（数组、字符串、数字、`null`）→ 400 `invalid_body`。
  不强制检查 `Content-Type`。
- 客户端上传中途断开不会导致进程崩溃，也不会把残缺 body 交给 service。
- 错误统一信封：`{ "error": { "code": "…", "message": "…" } }`（message 为中文可读文案）。
  常见 `code`：`method_not_allowed`(405)、`missing_query`(400)、`invalid_json`(400)、
  `invalid_body`(400)、`invalid_preferences`(400)、`invalid_city`(400)、`invalid_query`(400)、
  `payload_too_large`(413)、`not_found`(404)、`bad_request`(400)、`search_unavailable`(502)、
  `internal_error`(500)。

### 上游失败与异常

- 天气抓取失败**不会**让 `/api/state` 或 `/api/refresh` 变成 5xx：有旧缓存则保留并标
  `stale: true`、`dataStatus: "stale"`、`notice`；从未成功则 `weather: null`、`dataStatus: "unavailable"`、
  可带 `notice`。响应始终是 200 完整 State。
- 自动 IP 定位全部失败也不抛：`location: null`、`weather: null`、`resolvedScene` 用主机本地时钟回退，
  后续调用按退避重试，`notice` 提示“自动定位失败”。
- 唯一会把上游失败暴露为 HTTP 错误的是城市搜索：Open-Meteo 地理编码不可用 →
  `502 { "error": { "code": "search_unavailable", … } }`；中国天气网代码补全失败总是静默降级。
- `createRequestHandler` 捕获所有 service 异常：`WeatherServiceError` 按其 `status`/`code` 序列化
  （非法 status 归 400）；其它异常记录日志（`logger.error`，回退 `warn`）并返回通用 500
  `internal_error`，不泄露内部错误详情。响应在 socket 已断开时安全丢弃，不抛给进程。
- 日志通过注入的 `logger`（`warn`/`error`），损坏持久化文件、上游失败会记一条警告；`logger` 自身抛错不影响流程。

### 静态素材 `/assets/<path>`

- 仅 `GET`/`HEAD`，其它方法 405 `Allow: GET, HEAD`。只允许普通文件，扩展名白名单（大小写无关）：
  `.webp → image/webp`、`.png → image/png`、`.jpg/.jpeg → image/jpeg`、`.avif → image/avif`、
  `.gif → image/gif`、`.svg → image/svg+xml`。
- 成功：`Cache-Control: public, max-age=3600, must-revalidate`、`X-Content-Type-Options: nosniff`、
  `Content-Length`；HEAD 无 body。路径可含嵌套子目录。
- 防护：相对路径按 `/` 分段后拒绝空段、`.`、`..`、反斜杠、`\0` 与非法百分号编码；解码后再校验，
  解析后的绝对路径必须仍在 `assetsDir` 内，`realpath` 后再次确认（指向目录外的符号链接 → 404）。
  目录、隐藏文件、非白名单扩展名、缺失根目录或文件 → 一律 `404 not_found` JSON，不泄露文件是否存在。
  浏览器 URL 解析阶段被规范化掉的 `./` 等价于正常路径（如 `/assets/./a.webp` 即 `/assets/a.webp`），
  不构成穿越。素材目录缺失不影响 API。

## State 契约（冻结）

`GET /api/state`、`POST /api/preferences`、`POST /api/city`、`POST /api/location/auto`、
`POST /api/refresh` 全部返回同一完整 State 视图，可 JSON 序列化（下列数值为字段示意，非真实抓取）：

```json
{
  "preferences": { "follow": true, "scene": "clear", "showTree": true },
  "location": {
    "source": "auto",
    "name": "香港",
    "region": "香港",
    "country": "中国香港",
    "countryCode": "HK",
    "latitude": 22.278322,
    "longitude": 114.1746884,
    "timezone": "Asia/Hong_Kong"
  },
  "weather": {
    "kind": "rain",
    "label": "小毛毛雨",
    "temperature": 19.9,
    "observedAt": 1797530400000,
    "fetchedAt": 1797530560000,
    "provider": "openmeteo",
    "stale": false
  },
  "sun": { "sunrise": 1797531466572, "sunset": 1797575648926 },
  "resolvedScene": "rain",
  "now": 1797530560000,
  "nextRefreshAt": 1797531460000,
  "refreshedAt": 1797530560000,
  "dataStatus": "live"
}
```

| 字段 | 说明 |
| --- | --- |
| `preferences` | 始终完整三项：`follow` 布尔；`scene` ∈ `clear \| rain \| snow \| dusk \| night`；`showTree` 布尔。默认 `{follow:true, scene:'clear', showTree:true}`。未知键在更新时被拒绝；持久化文件中非法/缺失字段逐个回退默认值。`showTree` 只是视觉开关：`false` 不暂停天气/定位/时间，也不改变 `resolvedScene` 与 `nextRefreshAt`。 |
| `location` | `null` 或对象。`source` ∈ `auto \| manual`；`name`、`latitude`、`longitude`、`timezone` 必填；`region`/`country`/`countryCode` 可能缺省。对外**不包含**内部 `cnCode`。手动选择 `source: 'manual'`；自动 IP 为 `'auto'`。 |
| `weather` | `null` 或最近一次**成功**抓取的记录：`kind` ∈ `clear \| rain \| snow`；`label` 为上游文案（如 晴/多云/阴/小雨/小毛毛雨/雪）；`temperature` 数字或 `null`（摄氏）；`observedAt` 上游观测时间（epoch ms）或 `null`；`fetchedAt` 本机成功抓取时刻；`provider` ∈ `cn \| openmeteo`（该记录实际来源）；`stale` 在记录之后有失败重试且尚未恢复时为 `true`。 |
| `sun` | 位置所在时区**当地日历日**的日出/日落（epoch ms），本地计算；无 `location`、无有效时区、无法计算或极昼极夜（无日出日落）时为 `null`。 |
| `resolvedScene` | 见下节。 |
| `now` | 生成响应时的服务端毫秒时间戳（注入的 `now()`）。 |
| `nextRefreshAt` | 下次自动刷新/重试的毫秒时间；不小于 `now`。有位置且天气新鲜成功时为 `fetchedAt + 15min`；失败退避中为 `nextAttemptAt`；无有效天气记录且无失败为 `now`；无位置时若为自动定位退避中为 `autoLocationNextAttemptAt`，否则 `now`。 |
| `refreshedAt` | 扩展字段：`weather?.fetchedAt ?? null`，即最近一次成功刷新的时间，便于客户端判断新鲜度。 |
| `dataStatus` | 扩展字段：`weather === null` → `"unavailable"`；`weather.stale` → `"stale"`；否则 `"live"`。无位置时为 `"unavailable"`。 |
| `notice` | 可选、仅在非致命问题时出现的提示文案（无问题时**没有该键**）：有旧天气但最新刷新失败 → `天气更新失败，正在显示上次缓存的数据`；仍自动定位且从未成功 → `自动定位失败，稍后会自动重试`；已有位置、从未成功取到天气且失败过 → `天气暂时无法获取，稍后会自动重试`。 |

State 的额外字段（`refreshedAt`、`dataStatus`、`notice`）是冻结契约之外的**可选补充**；其余字段语义不变。
`searchCities` 返回的候选额外带 `cnCode`（仅中国天气网代码，供客户端原样回传 `city`；不回显到
`state.location`）。

### `resolvedScene` 规则

纯函数 `resolveScene`（`scene.js`），优先级如下：

1. `preferences.follow === false` → 恰好返回 `preferences.scene`（手动覆盖；忽略天气与光照；非法值容错为 `clear`，但 API 校验不会写入非法值）。
2. 跟随模式且 `weather.kind === 'rain'` → `rain`；`weather.kind === 'snow'` → `snow`（雨雪优先于日出日落与时钟）。
3. 有合法 `sun`（`sunrise`/`sunset` 有限且 `sunset > sunrise`），以当前 `now` 判定**半开区间**
   `[start, end)`——起点包含，终点不包含：
   - `dusk` 窗口：`[sunset − 35 分钟, sunset + 35 分钟)`（黄金时刻）
   - `dusk` 窗口：`[sunrise − 25 分钟, sunrise + 40 分钟)`（清晨暖光）
   - `clear`：`[sunrise, sunset)`
   - 其余：`night`
   - 两个 `dusk` 窗口重叠（极短白昼）时仍为 `dusk`；`sunrise − 25m` 之前（即使已过午夜）为 `night`。
4. 无可用 `sun` 时回退到位置时区的本地时钟（分钟，半开区间；时区无效或无位置时用主机本地时钟）：
   `[05:00, 08:00)` → `dusk`；`[08:00, 17:00)` → `clear`；`[17:00, 20:00)` → `dusk`；
   其余（20:00–05:00）→ `night`。

注意：如果先前按某地手动选过城市、现在仍为 `manual`，`follow` 为 `true` 时也用该地点的天气与
日出日落推导，而非自动定位地点。

## Service JS API

```js
import { createWeatherService } from './service.js'

const service = createWeatherService({
  homeDir,                 // 必填非空字符串；数据写到 <homeDir>/dsh-weather-canopy/
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
  logger = console,        // 仅用 warn/error；可传空实现
})
```

所有方法均为 `async`。并发安全：首次加载只读一次盘；自动定位与天气刷新分别去重 in-flight；
持久化写按队列串行（`state` 与 `weather-cache` 各一条队列），不会出现旧快照覆盖新快照。
切换位置会递增 generation：切换前开始、切换后才返回的旧抓取结果被丢弃，不会写入新位置的缓存。

| 方法 | 行为 |
| --- | --- |
| `getState()` | 加载持久化（一次）；如为自动模式且尚无自动位置，则按需/按退避调用 IP 定位（成功后持久化）；如天气缺失/过期/退避到点则刷新；返回 State。不会因为刷新失败而抛错。 |
| `updatePreferences(patch)` | 严格校验 `{follow?, scene?, showTree?}` 子集（未知键、类型错、非法 scene → `WeatherServiceError` 400 `invalid_preferences`）；校验失败时不改动内存/磁盘。**从不访问网络**，不改变位置/天气/退避；立即持久化并返回 State（由于不联网，刚改完若天气缺失/到期，`nextRefreshAt` 会是 `now`，等待下一次 `getState` 再刷新）。 |
| `searchCities(query)` | 非字符串/超 80 字符 → `WeatherServiceError` 400 `invalid_query`；空或纯空白 → `{results: []}` 且不请求上游。否则请求 Open-Meteo 地理编码（`count=8`），返回 `{ results: City[] }`。对前 5 个 `countryCode === 'CN'` 且暂无 `cnCode` 的候选，尝试中国天气网搜索并匹配-best effort 补 `cnCode`；失败静默。地理编码失败 → `WeatherServiceError` 502 `search_unavailable`。 |
| `chooseCity(city)` | 校验 City（对象、`name`、合法经纬度、有效 IANA `timezone` → 否则 400 `invalid_city`）；规范化字段并接受合法 `id`/`cnCode`/多余键（只取 `name, region, country, countryCode, latitude, longitude, timezone, cnCode`）。若 `countryCode === 'CN'` 且未带合法 `cnCode`，先查一次中国天气网代码（best effort，约 4s 超时）。随后清空自动位置及失败计数、置 `selection = 'manual'`、保存 `manualLocation`、清空天气缓存、持久化，并立即刷新天气（失败只影响 `stale`/`dataStatus`/`notice`，不抛）。IP 定位不被调用。 |
| `useAutoLocation()` | 清空手动选择与自动位置缓存、失败计数/退避；`selection = 'auto'`；清空天气缓存；持久化；强制重新 IP 定位并刷新天气；返回 State。定位/天气失败不抛，按退避安排下次重试。注：手动选择时自动位置缓存已被清空，因此 `chooseCity` 之后旧的 IP 结果不会残留。 |
| `refresh()` | 强制立即刷新：若自动模式还没有位置，强制 IP 定位；随后强制天气抓取（忽略 15 分钟周期与失败退避）。已有位置时不会重新做 IP 定位。失败不抛；成功会清零失败计数与退避。 |

城市候选 `City`（`searchCities` 结果元素；`chooseCity` 接受同形状并忽略多余键）：

```json
{
  "id": "om:1796236",
  "name": "上海",
  "region": "上海市",
  "country": "中国",
  "countryCode": "CN",
  "latitude": 31.22222,
  "longitude": 121.45806,
  "timezone": "Asia/Shanghai",
  "cnCode": "101020100"
}
```

`id` 为 `om:<Open-Meteo geocoding id>` 字符串（如 `om:2643743`）；`region` 来自 `admin1`；
`countryCode` 为两位大写 ISO 代码（可缺省）；`cnCode` 仅搜索/候选附带（不在 `state.location` 出现）。
提供 `cnCode` 的目的：大陆城市的中国天气网代码无法由坐标反推，客户端把候选原样回传给
`POST /api/city` 可避免再查一次；没有 `cnCode` 的 CN 城市由 `chooseCity` 再按名称尝试补查。

`WeatherServiceError` 带 `status`、`code`，可选 `cause`；HTTP 层据此序列化。

## 刷新策略、退避与并发

- 刷新周期 `WEATHER_REFRESH_MS = 15 分钟`，以 host `now()` 的 `fetchedAt` 为基准
  （`now >= fetchedAt + 15min` 即到期）。`getState` 仅在到期/缺失/退避到点时抓取。
- 失败（网络、超时、HTTP 非 2xx、响应不可解析、字段缺失）时：保留**同一位置**的上次成功天气记录，
  失败计数 +1，`nextAttemptAt = now + retryDelayMs(failures)`；下次成功后清零并覆盖记录。
  记录与当前位置不匹配（或从未成功）时 `weather: null`。
- `retryDelayMs(failures) = [1, 5, 15, 30, 30, …] 分钟`（`RETRY_BACKOFF_MS`），失败期间即使有旧天气
  也不按 15 分钟周期提前重抓，而是等 `nextAttemptAt`；旧天气标 `stale: true`。
- 显式 `refresh()` / `GET /api/state?refresh=1` / `POST /api/refresh` / 切城市 / 回自动定位会强制尝试，
  忽略周期与退避。失败后的重试与成功都写入 `weather-cache.json`。
- 自动 IP 定位失败同样使用 `1→5→15→30 分钟` 退避（`autoLocationFailures` /
  `autoLocationNextAttemptAt` 存在 `state.json`），期间 `getState` 直接返回 `location: null` 的 State，
  到点或显式强制后再试。`useAutoLocation` / `chooseCity` 重置定位退避。
- 并发去重：同一代同一位置/同一自动模式的并发 `getState`/`refresh` 共享同一个进行中的 Promise；
  位置在请求中途被切换时，旧结果被丢弃，当前调用会等待旧请求结束再针对新状态判断（不并行重复抓取）。
  两处写入分别排队并快照当时的对象。
- 超时：每次上游 `fetch` 使用 `AbortSignal.timeout` 并支持外部 `signal`；IP 单个提供方 4s、中国天气网
  城市搜索 4s、Open-Meteo 地理编码 8s、天气抓取 8s。某个 IP 提供方失败/超时/字段非法则尝试下一个，
  不会无限等待。`now()` 由调用方注入，测试用假时钟；定时器均为请求内局部资源，无后台轮询。
- 缓存按位置键（`纬度,经度` 各保留 4 位小数，约 11 m）与当前选择绑定；位置不匹配的持久化缓存
  在加载时丢弃。

## 持久化

目录：`<homeDir>/dsh-weather-canopy/`（`DATA_DIR_NAME`；`homeDir` 通常 `DSH_HOME` 或 `~/.dsh`）。
文件名稳定，均为 UTF-8 JSON（2 空格缩进 + 末尾换行）：

### `state.json`（`STATE_FILE_NAME`）

```json
{
  "version": 1,
  "preferences": { "follow": true, "scene": "clear", "showTree": true },
  "selection": "auto",
  "autoLocation": null,
  "manualLocation": null,
  "autoLocationFailures": 0,
  "autoLocationNextAttemptAt": null
}
```

- `selection`: `'auto' | 'manual'`。`currentLocation()` = 手动选 `manualLocation`，否则 `autoLocation`。
- 位置记录内部含 `source` 与可选 `cnCode`（以及 `name/region/country/countryCode/latitude/longitude/timezone`）。
- `manualLocation` 仅在手动选择时有效；`useAutoLocation()` 会清空它（连同自动位置、失败计数与退避）。
  读取持久化文件时若 `selection === 'manual'` 但 `manualLocation` 无效，回退 `selection: 'auto'`。
- 自动定位成功立即写 `state.json`（`autoLocation` 填充、`autoLocationFailures: 0`、`autoLocationNextAttemptAt: null`）；
  失败写入递增的 `autoLocationFailures` 与 `autoLocationNextAttemptAt`。

### `weather-cache.json`（`WEATHER_CACHE_FILE_NAME`）

```json
{
  "version": 1,
  "locationKey": "31.2222,121.4581",
  "weather": {
    "kind": "clear",
    "label": "阴",
    "temperature": 5.8,
    "observedAt": 1797529500000,
    "fetchedAt": 1797529530000,
    "provider": "cn"
  },
  "failures": 0,
  "lastAttemptAt": 1797529530000,
  "nextAttemptAt": null,
  "lastError": null
}
```

- `weather` 仅存最后一次**成功**记录（无 `stale` 字段，`stale` 由 `failures > 0` 推导）。
- `failures` 失败计数；`lastAttemptAt`/`nextAttemptAt` 最近尝试与下次退避时刻；`lastError` 最近错误
  摘要（截断 500 字符，仅内部/日志用，不返回客户端）。
- 缓存只有在 `locationKey` 与当前位置匹配时生效；版本不认识/文件损坏/缺失/不可读一律安全回退为空。

### 写入与容错

- `writeJsonAtomic`：`mkdir -p` 父目录 → 写同目录唯一临时文件（`<file>.<pid>.<time36>.<随机>.tmp`，
  模式 `0o600`）→ `rename` 原子替换。失败清理临时文件并返回 `false`（记警告），不抛出；序列化失败
  （循环引用等）同样返回 `false` 且不破坏旧文件。临时文件不会残留为正式文件。
- `readJsonFile` 返回 `{value, status, error?}`，`status` ∈ `ok | missing | corrupt | unreadable`；
  缺失返回 `null`，损坏/不可读与日志异常都被吞掉。
- State 版本 `STATE_VERSION = 1`、缓存版本 `WEATHER_CACHE_VERSION = 1`。`version` 缺失按当前版本宽松读取；
  `version` 为不认识的数字 → 整体回退默认值/空缓存。`state.json` 内偏好字段逐项容错（非法值回退默认），
  非法位置记录被忽略。写入失败不影响请求响应（内存状态仍有效）。
- 不写 DSH profile，不写任何 scope 之外的文件；测试全部使用临时目录。

## 上游提供方

全部无 API key，只通过 Host 端 `fetchImpl` 调用（浏览器无需也无法设置 Referer/UA）。

### 自动 IP 定位（一次性，持久缓存）

按顺序：
1. `https://ipwho.is/`（`IP_PROVIDERS[0]`）
2. `https://api.ip.sb/geoip`
3. `https://ipinfo.io/json`

每个解析器把字段归一为 `{source: 'auto', name, region?, country?, countryCode?, latitude, longitude, timezone}`。
`buildLocation` 要求非空名称（≤120 字符）、有限且在范围内的经纬度、合法 IANA 时区（≤80 字符）；可选字段缺失
不致命，`countryCode` 统一两位大写；不满足即该提供方视为失败。逐提供方字段：
- ipwho.is：`success === false` 直接拒绝（缺失 `success` 不单独拒绝，仍按字段校验）；名称
  `city ?? region ?? country`；`region`、`country`、`country_code → countryCode`、`latitude`、`longitude`；
  `timezone` 可为对象（取 `.id`）或字符串。
- api.ip.sb：名称 `city ?? region ?? country`；`region`、`country`、`country_code → countryCode`、`latitude`、
  `longitude`、`timezone`（字符串）。
- ipinfo.io：名称 `city ?? region`；`region`；`country`（此处是两位代码，如 `HK`）→ `countryCode`；坐标优先由
  `loc: "lat,lon"` 拆分（无 `loc` 时才用 `latitude`/`longitude` 字段）；`timezone`。

每个提供方 4 秒超时；非 2xx、超时、非 JSON、字段非法都跳到下一个。定位成功后：
- 若 `countryCode === 'CN'`，尝试用城市名/地区查中国天气网搜索补 `cnCode`（best effort，4s），失败保留无码定位；
- 以 `source: 'auto'` 持久化到 `state.json`，之后 `getState` 不再请求 IP，直到调用 `useAutoLocation()`
  （手动选城也会清掉自动缓存）或缓存文件缺失/损坏。
- 全部失败：`location` 保持 `null`，记录失败计数/退避；不抛错、不阻塞下个刷新。

### 城市搜索（Open-Meteo Geocoding + 中国天气网代码）

`GET https://geocoding-api.open-meteo.com/v1/search?name=<encoded>&count=8&language=zh&format=json`
（`count` 默认 8；服务固定 `language=zh`；请求带 `Accept: application/json`）。逐条映射 `results[]`：
`id → "om:"+id`（`id` 缺失/空白时回退 `"om:<lat4>,<lon4>"`；按 `id` 去重）、`name`、`region → admin1`、
`country`、`countryCode → country_code`（大写两位）、`latitude`、`longitude`、`timezone`。缺有效名称/坐标/时区的
条目丢弃；响应非法 JSON → 抛错（`upstream response is not valid JSON`，HTTP 层为 502 `search_unavailable`）；
合法 JSON 但不是对象、或 `results` 缺失/不是数组/全被丢弃 → 空数组（`/api/search` 返回 200
`{"results":[]}`）。非 CN 结果只用 Open-Meteo。

对中国大陆候选（`countryCode === 'CN'`）额外请求中国天气网联想搜索：
`https://toy1.weather.com.cn/search?cityname=<encodeURIComponent(查询词)>`
带请求头 `Referer: http://www.weather.com.cn/` 与浏览器式 `User-Agent`（`CHINA_WEATHER_HEADERS`）。
实测响应是 JS 风格的数组文本，如 `([{"ref":"101020100~shanghai~上海~Shanghai~上海~Shanghai~21~200000~SH~上海"},…])`
或 `([])`；字段以 `~` 分隔：
`[0]` 九位城市码（也见过 `401110101` 这类、以及境外条目的 `null`）→ 只接受 `^\d{6,12}$`；
`[1]` 拼音；`[2]`/`[4]` 中文名；`[3]`/`[5]` 英文名；`[6]` 省码（可能 `null`）；`[7]` 邮编；
`[8]` 缩写；`[9]` 省份中文名。解析器取 `trim()` 后首个 `[` 到末个 `]` 的切片做 `JSON.parse`（因此能容忍外层
`(...)` 包裹与首尾空白）；实际只读取 `[0]`（code）、`[1]`（pinyin）、`[2]`（name 中文）、`[3]`（nameEn 英文）、
`[9]`（province 中文）；条目必须是对象、`ref` 为字符串且代码合法，否则跳过；非字符串/空/无括号/非法 JSON → 空数组。

匹配策略（`matchChinaEntry`）：按规范化名称（去空白与常见行政后缀 `特别行政区/自治区/自治州/自治县/市/省/区/县`，
忽略大小写）比较候选 `name`、`nameEn`、`pinyin`；单一命中直接用；多个同名时优先省份/地区与
`city.region` 一致者，否则取第一个。**注意**该匹配是宽容的最佳努力：Open-Meteo 对“上海”会返回多个
同名村庄（浙江、云南、四川等），它们都会被赋予上海的城市码 `101020100`，从而使用上海天气。这是已知
折衷（见“已知限制”）；不阻塞选择，也不影响无 `cnCode` 时回退 Open-Meteo 天气。

### 天气提供方选择

- `usesChinaProvider(location)`：`countryCode === 'CN'` **且** 有合法的 `cnCode` → 中国天气网优先，
  **失败时回退 Open-Meteo**（回退成功记录 `provider: 'openmeteo'`）；中国天气网失败的错误会包含
  Open-Meteo 错误作为 `cause` 抛给 service 记录 `lastError`。
- 其它所有情况（非 CN、CN 但无码）→ 仅 Open-Meteo。

#### 中国天气网（大陆 `cnCode`）

- 当前天气：`GET https://d1.weather.com.cn/sk_2d/<code>.html`，同样带
  `Referer: http://www.weather.com.cn/` 与浏览器 UA。实测响应是
  `var dataSK = {"nameen":"shanghai","cityname":"上海","city":"101020100","temp":"5.7","tempf":"42.3",
  "WD":"东北风",…,"time":"01:00",…,"weather":"晴","weathere":"Sunny","weathercode":"d00",…, "date":"12月18日(星期五)"}`。
  解析（`parseChinaCurrent`）：取响应中首个 `{` 到末个 `}` 的切片做 `JSON.parse`（因此可容忍 `var dataSK = …;`
  外层文本，也接受纯 JSON）。`weatherText = textOf(data.weather)`，`weatherCode = textOf(data.weathercode)`；
  `kind = mapChinaWeatherKind(weatherText ?? '', weatherCode)`；`label = cleanText(weatherText, 40) ??
  cleanText(textOf(data.weathere), 60) ?? '天气'`（`textOf` 也接受数字）；`temperature = toFiniteNumber(data.temp)`
  （数字或数字字符串，否则 `null`）。**解析器完全不使用 `date`、`cityname`、`name` 字段。**
  `observedAt` 只由 `data.time`（`HH:MM` 或 `HH:MM:SS`）推导：取注入的 `nowMs` 在位置时区（无效时回退
  `Asia/Shanghai`）的当地日历日，拼上该时分秒；若拼出的时刻晚于 `nowMs + 5 分钟`（刚过午夜而站点仍报昨天
  23:xx），改用前一个当地日；`time` 缺失/非法 → `null`。
  当响应文本不是字符串、没有可截取的对象（无 `{`/`}`）、JSON 非法或顶层不是对象时抛错（service 据此回退
  Open-Meteo）。**合法 JSON 对象但缺字段（如 `{}`）不会抛错**：返回
  `{kind:'clear', label:'天气', temperature:null, observedAt:null, provider:'cn'}`；它会被当成一次成功并覆盖
  缓存（已知上游宽容怪癖）。上游 HTML 错误页/非 2xx → 抛错。返回对象还带 `provider: 'cn'`。
- `kind` 映射（`mapChinaWeatherKind(text, code)`）：**`weather` 文案非空时只按文本判断**——包含 `雪` → `snow`；
  包含 `雨` 或 `雷` → `rain`；其余 → `clear`。**只有**当文本缺失/空白时才看 `weathercode` 的数字后缀
  （`^[a-zA-Z]*?(\d{1,3})$`，如 `d00` → 0）：雪代码 `{13,14,15,16,17,26,27,28}` → `snow`，雨代码
  `{3,4,5,6,7,8,9,10,11,12,19,21,22,23,24,25}` → `rain`，其余（含 `d00`/0）→ `clear`。

#### Open-Meteo（其它地区及 CN 回退）

`GET https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&current=weather_code,temperature_2m,is_day&timezone=auto`
（经纬度直接来自位置）。`parseOpenMeteoCurrent` 要求顶层与 `current` 为普通对象，且 `weather_code` 可经
`toFiniteNumber` 成有限数（数字或数字字符串），否则抛错；`temperature_2m` 可为数字或 `null`（经 `toFiniteNumber`）。
`time` 须匹配当地墙钟时间 `YYYY-MM-DDTHH:MM[:SS]`（无时区后缀，月/日/时/分/秒范围校验）；`observedAt` 优先
按响应 `utc_offset_seconds`（`Date.UTC(wallClock) − utc_offset_seconds×1000`）换算成 epoch ms；没有有效
`utc_offset_seconds`（缺失/null/非数字）时回退用响应中的合法 IANA `data.timezone` 换算；`time` 非法或两种
偏移都不可用 → `null`。`provider: 'openmeteo'`。
WMO 代码映射（`mapWmoCode`）：雪 `{71,73,75,77,85,86}` → `snow`；雨
`{51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99}` → `rain`（毛毛雨/冻雨/阵雨/雷暴）；非法/非数字 → `clear`；
其余 → `clear`。`labelForWmoCode` 的完整中文标签表：
0 晴、1 晴间多云、2 多云、3 阴、45 雾、48 雾凇、51 小毛毛雨、53 毛毛雨、55 密毛毛雨、56 冻毛毛雨、
57 强冻毛毛雨、61 小雨、63 中雨、65 大雨、66 冻雨、67 强冻雨、71 小雪、73 中雪、75 大雪、77 米雪、
80 小阵雨、81 中阵雨、82 强阵雨、85 小阵雪、86 强阵雪、95 雷阵雨、96 雷阵雨伴冰雹、99 强雷阵雨伴冰雹；
未列出的代码/非法值为 `未知`。`is_day` 不参与 `kind`（光照由日出日落与时钟决定）。

上游请求解包（`fetchText`）：默认请求头 `User-Agent: GENERIC_USER_AGENT`、`Accept: application/json, text/plain, */*`；
中国天气网请求通过 `CHINA_WEATHER_HEADERS` 覆盖为 `Referer: http://www.weather.com.cn/`、Chrome 式桌面 UA、
`Accept: */*`。`redirect: 'follow'`；使用 `AbortSignal.timeout(ms)`（各提供方 4s/8s），并与已有外部
`signal` 经 `AbortSignal.any` 合并。非 2xx 抛 `Error("<host> responded with HTTP <status>")`；网络/超时异常包装为
`Error("<host> request failed: <原因>")`；响应体用 `res.text()` 后按提供方各自解包（`JSON.parse` 或上述文本切片）。

## 日出日落（本地计算）

`sun.js` 是 SunCalc 风格的低精度太阳位置算法（约 0.01°；以 `py = radians(90 − 纬度)` 投影、太阳赤纬与
时角解算），纯函数、零依赖、无网络：
- `getSolarTimes(date: Date, latitude, longitude)` → `{sunrise: Date, sunset: Date, solarNoon: Date}`；
  采用太阳中心高度 −0.833°（大气折射 + 日面半径）求时角，`Jset` 为下降穿越时刻、`Jrise = Jnoon − (Jset − Jnoon)`，
  不做整分钟舍入；极昼/极夜等无解时 `sunrise`/`sunset` 为 `Invalid Date`。
- `computeSunTimes(location, nowMs)` → `null` 或 `{sunrise, sunset}`（epoch ms）。先用 `Intl` 取位置时区的
  当地日历日（`getLocalDateParts`），把该日当地 12:00 以 `Date.UTC(y, m−1, d, 12) − offset` 转成 UTC 时刻
  （`offset` 用候选时刻评估两次，以跟随当日 DST 切换），再以该时刻为 `getSolarTimes` 的日期；要求
  `sunrise`/`sunset` 有限且 `sunset > sunrise`、两者与 `nowMs` 相差不超过 2 天，否则返回 `null`。
  无有效坐标/时区/无法计算返回 `null`。

验证（`sunrise-sunset.org` 公开 API 对照值，UTC；计算值来自本模块；差值为“计算 − API”，均为正数秒）：

| 地点 / 当地日期 | 计算日出 | 参考日出 | Δ日出 | 计算日落 | 参考日落 | Δ日落 |
| --- | --- | --- | --- | --- | --- | --- |
| 上海 2026-12-18（31.22222, 121.45806） | 2026-12-17T22:48:10.589Z | 2026-12-17T22:46:51Z | +79.6s | 2026-12-18T08:55:27.739Z | 2026-12-18T08:54:18Z | +69.7s |
| 北京 2026-12-18（39.9042, 116.4074） | 2026-12-17T23:31:43.232Z | 2026-12-17T23:30:23Z | +80.2s | 2026-12-18T08:52:20.212Z | 2026-12-18T08:51:11Z | +69.2s |
| 伦敦 2026-12-18（51.50853, −0.12574） | 2026-12-18T08:03:11.135Z | 2026-12-18T08:01:50Z | +81.1s | 2026-12-18T15:53:26.683Z | 2026-12-18T15:52:20Z | +66.7s |
| 悉尼 2026-12-18（−33.86785, 151.20732） | 2026-12-17T18:40:46.046Z | 2026-12-17T18:39:22Z | +84.0s | 2026-12-18T09:04:47.928Z | 2026-12-18T09:03:42Z | +65.9s |
| 上海 2026-06-21 | 2026-06-20T20:51:44.420Z | 2026-06-20T20:50:30Z | +74.4s | 2026-06-21T11:02:26.986Z | 2026-06-21T11:01:20Z | +67.0s |
| 伦敦 2026-06-21 | 2026-06-21T03:44:18.533Z | 2026-06-21T03:43:04Z | +74.5s | 2026-06-21T20:22:41.342Z | 2026-06-21T20:21:36Z | +65.3s |

最大偏差约 1.4 分钟，满足“几分钟内”。极地检验：斯瓦尔巴（78.2232, 15.6267）2026-12-18 与 2026-06-21
均无日出日落（`Invalid Date`）→ `computeSunTimes` 返回 `null`，`state.sun: null`，场景回退时钟。
单元测试使用 `node --test` 内置断言与固定时刻/时区，不依赖系统时区。

## 测试

```bash
# 在仓库根执行（Node v22.23.1 实测通过：121 tests / 121 pass / 0 fail，约 0.4 s）
node --test 'test/host/*.test.mjs'

# 单文件
node --test test/host/service.test.mjs
```

> Node 22 的测试运行器不接受**目录**参数：`node --test test/host/` 会报
> `Cannot find module '…/test/host'`。请使用上面的带引号 glob（shell 展开亦可：
> `node --test test/host/*.test.mjs`）。Node 24 若支持目录/默认 glob 也兼容同一批文件。

测试全部离线：每个用例用 `test/host/fakes.mjs` 的假 `fetchImpl`、假时钟（`now`）、临时 `homeDir`
（`mkdtemp`）与静默 logger；不会访问互联网、不写 `~/.dsh`、不需要 npm 安装。覆盖：

| 文件 | 用例数 | 覆盖要点 |
| --- | --- | --- |
| `scene.test.mjs` | 11 | 默认偏好与场景词表契约、手动覆盖、雨雪优先、`dusk` 窗口半开边界（−35m/ +35m、−25m/ +40m 的起点/终点、重叠）、`clear`/`night` 边界、无 `sun` 时钟回退（05/08/17/20 点边界、其它时区、无效时区→主机时钟）、`showTree` 不影响场景 |
| `sun.test.mjs` | 10 | 上海/北京/伦敦/悉尼冬夏至与 `sunrise-sunset.org` 参考值比对（5 分钟内）、`getSolarTimes` 核心返回值、位置时区当地日而非 UTC 日、极昼极夜/坏输入 `null`、时区工具（合法性、当地日期时间、标准/DST/半小时偏移、`zonedDateTimeToEpoch` 往返与 DST 重叠/缺口） |
| `providers.test.mjs` | 38 | 三个 IP 提供方解析（含 `success:false`、字段别名、`loc` 拆分、非法值）、提供方顺序/回退/超时/预中止、Open-Meteo 地理编码映射与错误、中国天气网搜索文本解析（括号/纯数组/空结果/包装/坏行）、名称匹配（中文名/英文名/拼音与同省份消歧）、`mapChinaWeatherKind`、`parseChinaCurrent`（`var dataSK`、数字字符串、缺字段、坏 JSON、时区换算观测时间与跨午夜回退）、`mapWmoCode` 全区间、`labelForWmoCode`、`parseOpenMeteoCurrent`、`fetchWeather` 的 CN 优先与失败回退、非 CN 仅 Open-Meteo、错误汇总 |
| `service.test.mjs` | 38 | 默认值/首次持久化、IP 只查一次并持久化、跨实例复用、定位失败与 1/5/15/30 分钟退避、CN IP 自动补码、手动城市清除自动缓存并立即刷新、CN 优先+Open-Meteo 回退、`provider` 记录、15 分钟到期判断、`?refresh`/`refresh()` 强制、失败保留旧天气并 stale、退避不提前重试、成功清零、并发刷新去重、切换位置丢弃旧 in-flight、偏好校验与持久化、损坏/版本不兼容/缺失文件回退、写入失败不致命、`showTree:false` 不影响场景与刷新、`searchCities` 补码与 502、`chooseCity` 校验/无网络失败不抛、`useAutoLocation`/`refresh` 语义、`now`/`fetchedAt`/`nextRefreshAt`/`dataStatus`/`notice` 契约 |
| `store.test.mjs` | 8 | 路径/目录创建、缺失/损坏/不可读 JSON 处理、原子写内容/0600/覆盖/并发 24 写、循环引用不破坏旧文件、重命名失败清理临时文件、只读目录降级、store 门面 |
| `http.test.mjs` | 16 | 真实 `node:http` 回环服务上验证全部路由与 State 契约、`?refresh`、偏好严格校验、搜索/补码/上游失败 502、城市/自动/强制刷新、未知路由与 405/Allow、16 KiB 上限（Content-Length 与 chunked；恰好 16384 接受）与 413、service 异常映射与不泄露内部信息、上传中止不崩、素材 GET/HEAD/类型/缓存头/嵌套路径、路径穿越（`..`、编码、null 字节、反斜杠、非法转义、符号链接外泄）、缺素材目录、`registerRoutes` 单 prefix 路由/默认鉴权/自定义 base/disposer、`apply` 的 `inject` 与 `ctx.effect` 清理、`resolveHomeDir` |

`fakes.mjs`（非测试文件）：可编程假上游（按 URL 前缀路由、记录请求、可挂起/拒绝/超时）、可控时钟、
临时目录、等待条件工具与静默 logger，供各测试共享。

## 真实网络冒烟（实测记录）

不在测试套件内；手动在 shell 用临时 `homeDir` 跑真实 `createWeatherService` + 回环 `createRequestHandler`
（2026-12-18 约 02:02 +08，Node v22.23.1，本机直连；脚本临时放在 `/tmp`，未写入仓库）：

1. 首次 `getState()`：自动定位 `ipwho.is` → 香港（`countryCode: HK`，lat 22.278322，lon 114.1746884，
   `Asia/Hong_Kong`）；Open-Meteo 当前 WMO 51 → `kind: 'rain'`、`label: '小毛毛雨'`、`temperature: 19.9`、
   `provider: 'openmeteo'`、`stale: false`、`dataStatus: 'live'`；`sun` 为
   2026-12-17T22:57:46.572Z / 2026-12-18T09:44:08.926Z；`resolvedScene: 'rain'`；`nextRefreshAt = fetchedAt + 15min`；
   IP 定位 + 首次天气总耗时约 1.2 s；无 `notice`。
2. `searchCities('上海')`：第一条 `{id:'om:1796236', name:'上海', region:'上海市', country:'中国',
   countryCode:'CN', latitude:31.22222, longitude:121.45806, timezone:'Asia/Shanghai', cnCode:'101020100'}`；
   后续若干同名村庄条目（浙江/云南/四川）也被附上 `101020100`（见已知限制）。
3. `chooseCity(上海第一条)`：中国天气网 `d1.weather.com.cn/sk_2d/101020100.html` 成功 → `provider: 'cn'`、
   `label: '阴'`、`temperature: 5.8`、`observedAt: 1797529500000`；此时当地 02:0x → `resolvedScene: 'night'`；
   `sun` = 2026-12-17T22:48:10.589Z / 2026-12-18T08:55:27.739Z；`refresh()` 再次 `provider: 'cn'` 成功。
4. `searchCities('London')`：第一条 GB 结果为 `om:2643743`，但中文语言下 `name: '倫敦'`（繁体）、
   `region: '英格兰'`、`country: '英国'`、lat 51.50853、lon −0.12574、`Europe/London`；按 `name === 'London'`
   过滤不到（客户端应按 `countryCode`/`region` 或让用户选择，而非硬编码英文名）。
   `chooseCity` 该条 → Open-Meteo `provider: 'openmeteo'`，`label: '阴'`、`temperature: 9.5`；
   `sun` 2026-12-17T08:02:28.612Z / 2026-12-17T15:53:12.264Z；`resolvedScene: 'night'`。
5. `useAutoLocation()` → 清手动选择、重新 IP（同香港）并刷新成功（`openmeteo`，小毛毛雨 19.9）。
   `updatePreferences({follow:false, scene:'dusk', showTree:false})` → `resolvedScene: 'dusk'`，天气/位置不变，
   不发网络；随后 `refresh()` 仍刷新天气，但 `resolvedScene` 保持 `dusk`（`showTree:false` 不影响刷新与场景）。
   `state.json`、`weather-cache.json` 均落盘；日志无警告。
6. 用默认 `assetsDir` 经回环 HTTP 取 `/dsh-weather-canopy/assets/atlas.webp` → `200 image/webp`、
   423658 字节、`RIFF/WEBP` 头、`Cache-Control: public, max-age=3600, must-revalidate`；
   `/api/state` → `200`、`no-store`、`dataStatus: 'live'`。

外部网络为第三方实时服务，结果随时间/出口 IP/代理变化；测试套件不依赖它。若直连不可用，仅影响真实天气
数据的新鲜度（会保留缓存并标记 stale），不影响部署与离线测试。

## 已知限制与注意事项

- **中国天气网同名匹配**：`101020100`（上海）被赋予搜索 `上海` 返回的所有同名 CN 行（包括浙江/云南/
  四川的同名村庄，见实测）。同样，`chaoyang` 会返回北京朝阳区与辽宁朝阳市等。这是按名称补码的固有限制；
  `matchChinaEntry` 只在省份/地区能明确区分时消歧。选择具体小地方时若天气显示为大城市天气，属已知行为；
  可改用 Open-Meteo 天气的数据路径（当前仅 CN 有码时优先中国天气网，失败自动回退 Open-Meteo 天气）。
- **Open-Meteo 中文名**：`language=zh` 返回本地化/繁体名称（London → 倫敦/伦敦），客户端不要按英文
  字面过滤；`id`（`om:…`）才是稳定标识。
- **ipinfo.io 的 `country` 是两位代码**；`ipwho.is`/`api.ip.sb` 的 `country` 是名称。解析器分别处理。
  本机实测出口 IP 解析为香港（`ipwho.is` 与 `api.ip.sb`、`ipinfo.io` 一致）；若启用代理，出口可能变为
  代理节点所在地。中国天气网请求带固定浏览器 UA 与 `Referer: http://www.weather.com.cn/`（实测在
  无 Referer 的某些探测中也能返回，但始终携带以保持兼容）；上游可能调整格式或限流。
- **中国天气网 `dataSK` 无年份**：`observedAt` 只用 `time`（`HH:MM[:SS]`）与位置时区的**当前当地日期**
  （注入的 `now()`）拼接；若拼出时刻比 `now` 晚 5 分钟以上（刚过午夜站点仍报昨日 23:xx），回退到前一个
  当地日；`time` 缺失/格式异常时为 `null`。响应里的 `date` 字段不参与计算。`temp` 为字符串，已转数字。
- **IP 定位与天气只走服务器网络**；Host 未联网或全部上游失败时，`/api/state` 仍返回 200 State
  （`location: null` 或 `weather: null`/`stale` 加 `notice`），`/api/search` 返回 502 JSON。
- **状态持久化无跨进程锁**：并发安全针对同一 service 实例（单进程 Node/DSh WebServer）；同机多个进程
  同时写同一 `homeDir` 时靠原子 rename 保证文件不损坏，但后写覆盖前写。`writeJsonAtomic` 使用随机临时
  文件名避免互相踩踏。
- **不覆盖 DSH 鉴权**：路由不设 `auth`，由宿主 WebServer 默认策略决定；本模块不包含任何认证逻辑。
- `src/plugin/host/package.json` 仅声明 `type: module` 与 `private: true`；无依赖、无构建、无脚本。
- 除 `src/plugin/host/**` 与 `test/host/**` 外，本轮未修改仓库任何已有文件。
