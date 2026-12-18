# 插件素材

本目录保存 dsh-tree（一棵树）插件使用的 WebP 素材，由仓库 `assets/` 中的源 PNG 转换而来。像素尺寸保持不变，保留透明通道。

## 目录

```
assets/plugin/
├── manifest.json
├── back.webp  middle.webp  front.webp  atlas.webp       # 晴天
└── weather/
    ├── rain/   {back,middle,front,atlas,wash}.webp
    ├── snow/   {back,middle,front,atlas}.webp
    ├── dusk/   {back,middle,front,atlas}.webp
    └── night/  {back,middle,front,atlas}.webp
```

`manifest.json` 列出全部素材路径，路径均相对于本目录。`base` 是默认晴天图层；`rain`、`snow`、`dusk`、`night` 分别提供对应天气图层，其中 `rain` 额外包含用于水彩氛围的 `wash`。

## 规格

| 图层 | 尺寸 |
| --- | --- |
| `back`、`middle`、`front` | 1618 × 972 |
| `atlas` | 1261 × 1247 |
| `weather/rain/wash` | 1280 × 720 |

素材采用带透明通道的 WebP。运行 `node scripts/build-plugin.mjs` 时，本目录随客户端、Host 服务与清单一起打包到 `dist/dsh-tree/`。
