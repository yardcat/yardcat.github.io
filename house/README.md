# 檐下 · 雪夜小屋

打开 `house/index.html` 或通过仓库的 HTTP 服务访问 `/house/`。小屋使用原生 JavaScript、Canvas 2D 和 Web Audio，无需构建。第一次交互时启动声音。

## 视角与操作

- 在窗前左右轻拖、横滑触控板或按左右方向键小幅平移。点「回正」或按 Home 回到初始位置。画面高度和倍率由屏幕尺寸决定。
- 横竖屏共用一张原画。竖屏优先保留弯月、雪峰、亮灯的小屋和湖面。转屏时保留相对平移位置。
- 平移时，近处的松枝和岸边比远山移动得快，湖边灯窗和水中倒影一起移动。玻璃上的水珠和笔迹留在原处。系统开启「减少动态效果」时保留水平平移，关闭额外视差。
- 点窗户打开窗边工具，可以换窗景、推窗、拉窗帘、听窗外的声音、呵气或画心。点「雾上画画」后用单指在玻璃上写字，点「停止画画」恢复单指平移。Esc 可关闭面板、退出画画或回到小屋。
- 点木柴添柴，点炉膛设置常燃，点猫抚摸，点茶杯泡茶，点书翻一页。「更多」里也能照看炉火、泡茶、读书、唤猫、打开手账或开启省电模式。猫会去窗边、炉边或床上。
- 「电视」面板可以切换八个频道、放大节目或播放本地视频。「晚安」可以盖毛毯、躺下休息或设置睡眠定时。界面静置后淡出，轻触唤回。右上角眼睛按钮进入纯净模式。
- 森林、海边和云海支持小雨、大雨、雷雨、小雪、暴雪、晴夜和清晨。宇宙使用独立的星空。七路混音与声景预设在「声音」里。

## 场景与资源

| 文件 | 尺寸 | 用途 |
| --- | --- | --- |
| `assets/cabin-wide.webp` | 3344 × 1882 | 小屋主景，包含雪夜窗景 |
| `assets/cat-poses.webp` | 1122 × 1402 | 六幅透明猫咪姿态 |
| `assets/lake-seasons.webp` | 1254 × 1254 | 森林雨夜和清晨沿用旧版手绘窗景，按需加载 |
| `assets/knit.webp` | 2172 × 724 | 盖上毛毯时的前景 |

- `room.js` 按 1672 × 941 的逻辑尺寸标注窗沿、灯光、湖岸、猫咪落点和热区。主图更换时需同步调整坐标。
- `mountLake` 用两道遮罩从现有原画分出林带与远山，遮罩坐标以 902 × 427 的玻璃左上角为原点。冬景和雨夜、清晨图集各有一套轮廓。`lakeShift` 记录相对窗框的最大水平位移，月光和湖面光效共用这组值。
- `createWindowLight` 在首次需要调色时提取窗台、地板与床褥上的月光，切换窗景、天气或窗帘时更新反光颜色。灯火和电视仍独立发光。
- `panorama.js` 计算等比铺满时的水平行程和触点对应的玻璃坐标。画面两端都不会移出原画，拖动不加载其它房间图片。
- `art.js` 按深度和风力计算雨雪轨迹。雨丝与玻璃上的水珠分别运动，水圈和灯光倒影只在湖面内绘制。玻璃仅在主动呵气或画画时起雾。天气、窗帘与画笔共用窗沿轮廓。
- `game.js` 装配场景，处理手势、面板、定时与动画。平移跟随屏幕刷新，粒子默认目标 30 FPS，省电时为 18 FPS。窄屏下跳过屏幕外的炉火和电视绘制，打开电视预览时仍绘制节目。切到后台时暂停渲染。
- `cat.js` 按脚底定位猫咪，`core.js` 与 `audio.js` 负责规则存档和声音。`index.html` 与 `style.css` 提供控件、图标、光影与面板样式。

服务器在 `server/server.mjs` 的 `HOUSE_ASSETS` 中列出可访问的文件。旧版的侧墙、屋顶、床面和竖屏原画保留存档，当前页面不再请求。修改服务端清单后需重启 `garden` 服务。

## 主图生成记录

内置 imagegen 以 `5b4ea62` 中的 `assets/cabin-wide.webp` 为底稿，参考同版 `assets/cabin-bedside-pan.webp` 的光线与织物质感。生成尺寸为 1672 × 941，使用 Lanczos3 放大两倍后导出 WebP，质量为 91。

<details>
<summary>查看这版主图的完整提示词</summary>

```text
Use case: precise-object-edit. Image 1 is the actual wide game background to refine, preserve its framing, lighting, art direction, furniture, large undivided window and every charming detail. Image 2 is only an additional reference for the beautiful winter light, starlight and textile rendering of the SAME cozy cabin. Make ONE seamless full-bleed wide 16:9 high resolution background in the exact gorgeous luminous, richly detailed painterly storybook realism of image 1, at maximum resolution. An intimate, magical, deeply restful snow night. This is a subtle remaster of image 1. Keep the inside as illustrated, with honey-gold and amber light pooling over polished floorboards, plump glowing ivory duvet with lavender shadows, crimson embroidered snowflake pillow, evergreen curtains and tassels, warm twinkling fairy light garland ABOVE the window, arched stone hearth with glowing embers, old books, candles, trailing ivy, cup, red berries, little lamp and switched-off black TV all in the same positions as image 1. Keep the foreground bed and the wooden window seat and cushion intact. Don't make the interior a photograph.
Focus your improvements on the scenery seen THROUGH that window. Make the view absolutely crystal clear, extraordinarily natural and dimensional yet enchanting and consistent with this artwork. Brilliant silvery crescent moon in a velvety deep sapphire night sky with a delicate scattering of pinprick stars, distant majestic alpine peaks rimmed with realistic moonlit snow, layers of exquisitely detailed individual snow laden fir boughs in the near and far ground, peaceful deep blue unfrozen lake with fine ripples and vertical broken golden reflections from the inviting little snowy wooden cottages with light shining through tiny panes on the opposite bank. Keep a lit cottage with a lovely reflection close to the horizontal center of the entire image so it still works cropped on mobile. Preserve the soft shafts of moonlight. Breathtaking clarity from the glass all the way to the peaks, rich contrast and color. Preserve the open sky, trees framing the sides of the lake. No blur, fog, window glare, no window dividers, no floating snowflakes or rain in the air (weather added in code). No people, animals, text, borders, split panels or watermark. Do not change the camera angle or zoom in. Deliver one wide 16:9 scene only.
```

</details>
