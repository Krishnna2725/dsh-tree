# 青竹树冠素材记录

以 [原版枫枝视觉参考](../../docs/references/原版枫枝视觉参考.png) 的顶边入画构图与扁平舒展弧线为边界基准，结合用户提供的水墨水彩竹枝笔触参考图，由 **Nano Banana 3** 生成母图并直接拆分三层底图与 3×3 前景图集。

## 1. 晴天母图（`bamboo_mother`）

> Paint a weeping green bamboo branch for a desktop UI top canopy in the exact watercolor brushwork, jointed green culms, and translucent layered jade-to-emerald leaf style of the first reference image, following the exact framing and shallow diagonal sweeping silhouette of the second reference image. The main jointed bamboo culms enter cleanly from the top-right edge (y=0, around x=82%–92%) and arch gracefully leftward and slightly downward across the upper 75% of the frame, reaching x=8% on the far left, with airy gaps between leaf fans and clean open space below y=80% and in the very top-right 8% corner. Three natural depth tiers: pale misty celadon-jade leaves in the back, fresh emerald leaves in the middle, and crisp dark emerald leaves with clear jointed culms in front. Isolated cleanly on a pure solid white (#ffffff) background with crisp edges and no paper wash or background haze.

母图按右上 `1618×972` 区域对齐、左侧补白至 `1728×972` 后送入分层提取，再做白底反混色去背导出：
- `back.png`（1618×972）：远景淡青碧细枝与左梢疏叶
- `middle.png`（1618×972）：中景横斜分枝与翠绿叶团
- `front.png`（1618×972）：前景主竹竿、竹节与深翠锋锐叶簇
- `atlas.png`（1261×1247）：3×3 裸竹枝、竹叶簇与单叶透明图集

## 2. 雨景（`assets/bamboo/weather/rain/`）

基于晴天四张分层图做 100% 像素配准的阴雨墨翠水彩调色与上沿冷天光湿润微反光处理（`IoU = 1.000`），运行时共用 `assets/weather/rain/wash.png` 的动态天光水洗。

## 3. 雪景（`assets/bamboo/weather/snow/`）

将晴天四张分层图右对齐垫入 `#222832` 深灰蓝底（`1728×972` / `1261×1261`），由 **Nano Banana 3** 直接绘制枝背、竹节与叶簇上方的水彩白/冰蓝积雪，再以原图透明通道与空间包络做去背反混色导出（四张均 `base_cov = 1.0000`，`extra_snow = 0.11–0.20`，深浅主题无脏边）：

- `back`（1618×972）：远景竹梢与细枝上缘轻积薄雪，淡青碧叶底略转冷灰绿。
- `middle`（1618×972）：中景横斜竹竿脊线与叶簇顶面积雪，下方翠绿竹叶清晰探出。
- `front`（1618×972）：前景主竹竿、竹节与近景叶簇积起饱满雪丘，保留深翠暗部与叶背。
- `atlas`（1261×1247）：3×3 裸枝上沿积雪、叶簇顶积雪、单叶覆微霜。
