# 插件素材

本目录保存 dsh-tree（一棵树）插件使用的 WebP 素材，由仓库 `assets/` 中的源 PNG 转换而来。像素尺寸保持不变，保留透明通道。

## 目录

```
assets/plugin/
├── manifest.json
├── back.webp  middle.webp  front.webp  atlas.webp       # 秋枫 · 晴天
├── weather/                                             # 秋枫 · 天气图层
│   ├── rain/   {back,middle,front,atlas,wash}.webp
│   ├── snow/   {back,middle,front,atlas}.webp
│   ├── dusk/   {back,middle,front,atlas}.webp
│   └── night/  {back,middle,front,atlas}.webp
└── bamboo/                                              # 青竹 · 模块化水彩图层
    ├── mist.webp  culms.webp  sprigs.webp  leaves.webp
    └── weather/
        └── snow/  {culms,sprigs,leaves}.webp
```

`manifest.json` 列出全部素材路径，路径均相对于本目录。秋枫的 `base` 是默认晴天图层，`rain`、`snow`、`dusk`、`night` 分别提供对应天气图层，其中 `rain` 额外包含共用的水彩氛围贴图 `wash`。青竹采用 4 层模块化水彩资产，下雨/晚霞/月夜由着色器实时驱动，雪天加载对齐的积雪贴图。

## 规格

| 图层 | 尺寸 |
| --- | --- |
| 秋枫 `back`、`middle`、`front` | 1618 × 972 |
| 秋枫 `atlas` | 1261 × 1247 |
| 共用 `weather/rain/wash` | 1280 × 720 |
| 青竹 `mist`、`culms` | 1618 × 972 |
| 青竹 `sprigs` | 1161 × 820 |
| 青竹 `leaves` | 1192 × 616 |

素材采用带透明通道的 WebP。运行 `node scripts/build-plugin.mjs` 时，本目录随客户端、Host 服务与清单一起打包到 `dist/dsh-tree/`。
