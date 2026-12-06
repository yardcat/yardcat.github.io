# AGENTS.md

给在这个仓库里干活的 AI / 人类协作者看。先读第 1–2 节搞清楚**这是什么、怎么跑**，再按需跳到前端（3–6）、后端（7–11）、排障（12）、已知问题（13）。

---

## 1. 仓库全貌

这个仓库同时托管了**四套互不相干的静态站点**，外加一套云函数。改哪一块，别碰其它块。

| 路径 | 是什么 | 入口 | 有无后端 |
| --- | --- | --- | --- |
| `index.html` + `assets/` | **成都市地方史资源库**，单文件应用（HTML 内联全部 CSS/JS，162 KB），检索数据 8.2 MB | `/index.html` | 无，纯本地检索 |
| `tree/` | **沙沙的后院**，本仓库的主力项目：银杏树、风铃、弹幕、挖宝宝箱、小卖部、动物 | **默认发布到 ECS** `http://8.156.79.45:8080/tree/`（见 16.4.1）；`garden.cssly.top` 是 EdgeOne 上的旧镜像，不再跟发 | 有，ECS 为默认（`server/` 复用 edge-functions handler）；EdgeOne 版停在 v3.20.1 |
| `feed/` | **哄沙沙吃饭 · 投喂大作战**，独立小游戏页 | `/feed/index.html` | 无 |
| `fireworks/` | **夜空烟花 · 沙沙我爱你**，独立烟花页 | `/fireworks/index.html` | 无 |
| `cloudbase/` | 云函数 `api` + PostgreSQL 建表 SQL | — | 就是 tree 的后端（CloudBase 版） |
| `edge-functions/` | 同一套后端的 **EdgeOne Makers 版**（KV/Blob 存储） | — | 就是 tree 的后端（EdgeOne 版） |

补充关系：

- `tree/` 里引用了一张 `../feed/assets/shasha-happy.webp`（沙沙形象），**跨目录依赖**，别随手删 `feed/assets/`。
- 四个页面之间**没有任何链接跳转**，各自独立访问。
- `GitHub-Pages部署说明.md` 是根站（地方史库）的发布说明，与 `tree/` 无关。

---

## 2. 技术栈与运行方式

- **零构建**：静态站没有 `package.json`、没有打包器、没有 lint/format 配置，改完文件就是最终产物。**唯一例外**是 `edge-functions/`，它需要 esbuild 打包（见 15.4）。
- **原生 ESM**：`tree/` 用 `<script type="module">` + 相对路径 `import`，靠 `?v=` 做缓存失效（见 3.2）。
- **零运行时依赖**：`cloudbase/functions/api` 的 `dependencies` 是空的；`edge-functions` 只依赖 `@edgeone/pages-blob`，且被打进产物。
- **代码风格**：2 空格缩进、单引号、行尾分号；不引入框架、不用 TypeScript，状态放在工厂闭包里（`createXxx()` 返回一组方法）。
- **浏览器基线**：现代常青浏览器 + 微信内置浏览器（X5）。代码里用了 `overflow: clip`、`color-mix()`、`clamp()`、WebP、Canvas 2D、ESM，不支持 IE / 老安卓。

本地预览：

```bash
cd /Users/yao/codes/yardcat.github.io
python3 -m http.server 8123
# 打开 http://localhost:8123/tree/
```

- 必须走 HTTP，`file://` 下 ESM 与 `fetch` 都跑不起来。
- 但**本地 origin 会被后端拒绝**（CORS 白名单只有 `https://yardcat.github.io`），所以本地只能验静态与交互，联调请直接对线上站点。
- 调试面板不依赖后端（见 3.6）。

---

## 3. 前端工程约定（tree/）

### 3.1 模块装配

`garden.js` 是唯一入口，负责查 DOM、装配各模块、绑定事件；其它文件都是 `createXxx(...)` 工厂或纯函数，需要 DOM 元素时由入口传进来。

| 模块 | 职责 |
| --- | --- |
| `tree-art.js` | 银杏树绘制（canvas）、树形坐标、叶片配色，导出 `VIEW` / `branchPositions` |
| `leaves.js` | 落叶层：按生长阶段飘落、堆在地面 |
| `animals.js` | 院里的小动物：猫、狗、鸟，含 `cheer(kind)` 逗狗 |
| `sky.js` | 昼夜插值：天空色、日月位置、雾气，支持调试覆盖时段 |
| `fx.js` | 氛围粒子：萤火虫、光尘、点击爱心/星星、流星 |
| `fireworks.js` | 商店烟花的 canvas 动画，按树冠像素求空位 |
| `chime-art.js` | 风铃造型表与 SVG 绘制，导出 `CHIME_STYLES` |
| `barrage.js` | 弹幕层：按最新优先播放、泳道分配、防追尾、速度随机 |
| `shared-garden.js` | 所有 HTTP 请求 + 访客标识（`requestId` / `createChimeIdentity`） |
| `feed.js` | 庭院快照的拉取调度 + `localStorage` 缓存 |
| `character-limit.js` | 输入框字数限制，**正确处理中文输入法 composition** |
| `treasure.js` | 宝箱弹窗、挖掘、售卖、小卖部、道具栏 |
| `item-effects.js` | 道具使用效果（签文、奶茶、锦鲤等） |
| `shasha-performance.js` | 沙沙散步、唱歌和蟠桃舞的逐帧动画 |
| `visitors.js` | 串门客人（悟空、黛玉、关羽…）与礼物 |
| `shop-art.js` | 小卖部道具的 SVG 图标 |
| `debug.js` | 连点标题打开的调试面板 |

约定：

- 注释用中文，解释「为什么」而不是「做了什么」。
- 模块之间不互相 `import` DOM 元素，靠参数传入（`createCritters(scene, layer, stage, bird, { fx, leaves, ripple })`）。
- 新增模块记得在 `garden.js` 顶部 import 时带 `?v=`，并同步更新所有引用它的地方。

### 3.2 版本号与缓存（最容易踩）

**每个模块有自己的版本号，改哪个升哪个**，不是全站统一。

当前实际值（2026-12-05，改动前先 `grep` 确认）：

```
tree/index.html   style.css?v=3.19.0   garden.js?v=3.20.1
garden.js import  tree-art 3.0.0 · leaves 3.1.0 · animals 3.2.0 · sky 3.1.1
                  fx 3.1.0 · fireworks 3.6.0 · shared-garden 3.4.1 · barrage 3.4.2
                  chime-art 2.9.1 · feed 3.3.0 · character-limit 3.0.3
                  treasure 3.15.0 · item-effects 1.7.0 · visitors 1.3.1
                  shasha-performance 1.3.1 · debug 3.4.0 · seasons 1.0.0
```

规矩：

1. 改了 `tree/x.js` → 把**所有 import 它的地方**的 `?v=` 一起升（`grep -rn "x.js?v=" tree/`）。
2. 改了 `style.css` → 升 `tree/index.html` 里的 `style.css?v=`。
3. 改了 `garden.js` → 升 `tree/index.html` 里的 `garden.js?v=`。
4. 一次功能改动通常同时升「发布号」（`style.css` + `garden.js`）和一个模块号，提交信息里写 `(v3.8.0)`。

`shared-garden.js` 被 `garden.js`、`barrage.js`、`treasure.js` 三处 import，**版本号必须一致**（当前都是 3.4.0）——曾经写成三个不同版本，浏览器就把同一个文件下了三份。改它时要三处一起升。

⚠️ `tree/index.html` 的 `#version-badge` 只在调试面板打开时显示，需随发布号手动更新。判断线上版本时以 `index.html` 的 `?v=` 为准。

### 3.3 数据流与同步

- **进入页面只发一个请求**：宝箱的首次同步（`POST /api/garden/treasure`，`action: "sync"` + `withFeed: true`）顺带带回庭院快照 + 最新 50 条弹幕 + `serverTime`。省掉一次云函数调用，也就少一次冷启动。**不轮询**（`feed.js` 顶部的注释写明了原因）。
- 写操作（挂风铃、发弹幕、挖宝、买卖）的响应里**带最新快照**，前端直接拿来更新，不额外请求。
- 重新拉取的时机：`visibilitychange`（切回页面）、`online`（网络恢复）；`feed.js` 内部有 **5 分钟**最小间隔（与 PG 的 5 分钟计费窗口对齐，刷得再勤也只算同一个窗口），失败时按 30/60/120/240 秒退避，防止来回切标签刷请求。首屏数据没带回来时（老版本后端、断网）退回 `GET /api/garden?with=barrage` 兜底。
- 宝箱没有定时轮询：显式打开宝箱/道具栏会同步一次；`visibilitychange` / `focus` 只在弹窗开着时同步，且 5 分钟内最多一次；写操作返回最新状态。跨设备改动在「下次打开 / 切回 / 自己操作」时看到。版本冲突（`code: "conflict"`）会自动拿最新状态重试一次。
- 访客**不再按整点定时请求**：只在打开宝箱 / 道具栏、切回窗口、查看访客记录时同步。整点请求每小时都会点亮一个 PG 计费窗口，而服务端会补记最近 48 小时的来访，晚一点同步数据不会丢，只是访客动画晚一点出现。失败才按 30/60/120/240 秒退避重试。
- 正式访客由宝箱接口按整点排期。页面在开场和收场时核对排期，离线时段的来访在下次读取时补记（最多补最近 48 小时），调试访客不走领取接口。正式来访记在共享宝箱的 `visitorLog`，保留近期记录和所有未领取的礼物。领取与入库使用同一次版本写入。
- 宝物套装由宝箱接口返回。每套消耗各成员一件，按单件总价的两倍结算，在同一次版本写入中扣库存、加沙币。
- 火堆到期时间写入共享宝箱的 `campfireUntil`。消耗一份道具同时点燃一小时，已点燃时不会重复扣库存。火锅只能在火堆燃烧时购买，扣款和架锅同时写入，`hotpotUntil` 与火堆一起到期。
- 宠物衣柜的已购皮肤与当前穿搭保存在共享宝箱的 `wardrobe`，购买扣款与首次穿上在同一次写入中完成。
- 四季按北京时间零点轮换，2026-12-05 为冬天，依次进入春、夏、秋。调试切换只影响当前页面。
- 首帧用 `localStorage` 里的旧快照先画，避免白屏（`garden-feed:v1`，7 天 TTL）。

### 3.4 样式

- 设计变量集中在 `tree/style.css` 顶部 `:root`：米白 `#f4f1ea`、纸色 `--paper`、墨绿 `--ink`、金 `--gold`、衬线 `--serif`。
- 排版以 `clamp()` 做流体字号，不写死 px 断点字号。
- 响应式断点：`500`、`800`（配合 `(pointer: coarse)` 的 `950`）、`480`、`360`。
- `prefers-reduced-motion: reduce` 有两处：关掉眨眼/装饰动画，JS 侧（`fx.js` / `fireworks.js` / `garden.js`）也各自判断。
- 场景元素靠 `z-index` 分层：背景 1–13，动物/道具 7000–7600，粒子层 81000–82000；弹窗用原生 `<dialog>` 顶层，不参与这套数字。新增元素先看邻居再定值，别随手写 9999。

### 3.5 可访问性与移动端

- 所有可交互元素有 `focus-visible` 金色描边（`outline: 2px solid var(--gold)`），键盘可走通。
- 弹窗用原生 `<dialog>`，焦点与 Esc 交给浏览器；标签页用 `tabIndex` 切换（`tabItems` / `tabShop`）。
- 键盘挖宝：拿起铲子后 `#scene` 会被设成 `tabindex="-1"` 并聚焦，Enter / 空格挖一铲。
- 微信双击放大：`viewport` 加 `maximum-scale=1, user-scalable=no`，全局 `touch-action: manipulation`（单指平移、双指缩放仍然保留）。
- 底部留白用 `env(safe-area-inset-bottom)`，刘海屏不压按钮。
- 图标/装饰性元素一律 `aria-hidden="true"`；状态提示用 `role="status"`。

### 3.6 调试面板

- 本地和线上都能连点标题打开。访客、道具和宝物预览只在当前页面生效，不改共享库存。
- 打开方式：连点标题「沙沙的银杏」**5 次**（每次间隔 ≤1.2 秒），面板显示/隐藏；Esc 关闭。标题被换成了按钮，触摸端还额外挡了老 WebView 的双击放大。
- 面板能看：版本、网络状态、快照来源、`revision`、风铃/归档/弹幕数量、天空时段、请求耗时日志；能改树龄、改叶片状态、切时段、强制刷新、重置、打印日志、抽样弹幕。
- 改 `debug.js` 也要升 `garden.js` 里 import 的 `?v=`。

### 3.7 请求成本约束（重要，别再加轮询）

本环境的云函数是 **V2 / CBF**，计费方式和常见 Serverless 不同：

| 规则 | 说明 |
| --- | --- |
| 计费口径 | **按实例存活时长（CU）**，不按调用次数、也不按代码执行了几毫秒 |
| 规格 | CPU:内存 = 1:2，最小档 **0.5 核 1 GB**（`memorySize: 1024`，已是最低） |
| 单价 | 220 资源点 / CU；1 CU = 1 核 2 GB 跑 1 小时；用量明细 3600 核秒 = 1 CU |
| 存活时长 | 从实例启动到**销毁**为止，**包含请求结束后的实例保留时间**；冷启动不计费 |
| 最低消费 | 单个实例不足 1 分钟按 1 分钟计；保留期内新请求复用实例，不重复计费 |
| 出网流量 | 800 点 / GB（实际占比很小） |

```bash
# 看账单构成
cd cloudbase && tcb env usage -e cssly-d1gmi4ctxa813545e --yes
cd cloudbase && tcb env info  -e cssly-d1gmi4ctxa813545e --yes
# 看调用次数（CLS 聚合）
tcb logs search -e cssly-d1gmi4ctxa813545e -q 'function_name:"api" | select count(*) as cnt' -t 1d --json
```

**因此优化目标是「让实例有机会销毁」，不是压缩 SQL 或减少调用次数。** 具体约束：

1. **不要新增任何 `setInterval` 形式的后端请求**。哪怕是 60 秒一次，只要间隔短于实例保留期，实例就一直不销毁，按整个时段计费。
2. 自动触发只在 `visibilitychange` / `focus` / `online` / 用户主动操作，且必须节流（当前 5 分钟，与 PG 的 5 分钟计费窗口对齐）与失败退避（30→240 秒）。**不要再加整点/定时同步**：每小时一次看起来不多，但每个整点都会点亮一个 PG 计费窗口（一天 24 个/标签页）。
3. 请求越集中越便宜：页面加载只发一个 `treasure sync`（带 `withFeed`）把庭院 + 弹幕一起拿回来，不要再拆成间隔几秒的多次调用。
4. 本地 UI 刷新（树、剩余次数、火堆状态）只重绘 DOM，不要顺手发请求。
5. **POST 一律用 `Content-Type: text/plain;charset=UTF-8` 提交 JSON**（见 3.7.1），别改回 `application/json`。
6. 2026-12-03~05 实测：3 天用掉 814.5 / 3000 点，其中 CBF 759 点（`CU 12330 核秒 = 753 点`），出网仅 5.7 点；24 小时 1183 次调用。

**代价**：没有轮询维持实例，冷启动会变多，接口首次响应约 0.9–1.2 秒（实测冷 1.14s / 热 0.22s）。首屏先用 `localStorage` 快照渲染，网络回来再替换。

### 3.7.1 CORS 预检也是云函数调用

`/api/garden/treasure` 是 POST，`application/json` 会触发浏览器发 `OPTIONS` 预检——**预检本身就是一次云函数调用**，按实例存活时长计费，纯属白烧。

2026-12-06 实测 24 小时：`POST 666 / OPTIONS 462 / GET 170`，**36% 的调用是预检**。

修法（v3.19.1 已落地）：

- 前端 `shared-garden.js` 用 `text/plain;charset=UTF-8` 提交 JSON。`text/plain` 属于 CORS 简单请求头，**不触发预检**。
- 后端 `http.js` 的 `isJson()` 同时接受 `application/json` 和 `text/plain`；`index.js` 的 `normalizeEvent()` 要在 `rawEvent` 是字符串时透传 body——**CBF 按 Content-Type 决定解不解析 body，`text/plain` 时 `rawEvent` 就是原始字符串**。
- `OPTIONS` 响应补 `Access-Control-Max-Age: 7200` 兜底（Chrome 上限），老页面或别的客户端也能少发。

验证：无头 Chrome 打开页面，`/api/` 请求应为 `GET /api/garden` + `POST /api/garden/treasure` 两条，`OPTIONS` 0 次。

### 3.7.2 PostgreSQL 才是最大头，且省不掉

2026-12-06 账单构成：**PG 计算 1682 点（65%）** > CBF 838 点（32%）> 环境调用 51 > 日志 18。

PG 是**微型规格**，计费规则见 [官方文档](https://docs.cloudbase.net/database/postgresql/database-management#shared-compute-billing)：

- 以 **5 分钟**为一个计量单位，每个实例按 **0.5 核**计
- **这 5 分钟内只要有任意一次数据库访问**（连接、读写、定时任务、函数、事务），整段就计 `0.5 * 5 / 60 = 0.04167 CU`
- 一小时全有访问 = 0.5 CU

实测 17704 核秒 ÷ 150 = **118 个计费窗口**，反推约 **14.3 点/窗口**。

**关键推论：加大缓存救不了 PG。** 计费单位是「窗口内有没有访问」，不是「访问了几次」。当前流量约 1.3 次/分钟，任何 15–60 秒的缓存都仍会在每个窗口留下至少一次真实查询，窗口照旧计费。要让某个窗口免费，必须让**整个 5 分钟**零数据库访问——那需要 5 分钟以上的缓存，对跨设备共用的宝箱来说太陈旧。

所以 PG 这块只有三条路：

1. **升套餐**（19.9 元/月 40000 点）——最省事，按 2595 点 / 3.4 天估算月耗约 23000 点，够用。
2. **把数据搬出 PG 微型规格**——整个宝箱就是一行 JSONB + 几张几十行的表，存储才 142 MB（几乎全是默认表）。迁到 CloudBase NoSQL 或 KV 能从根上绕开窗口计费。
3. 减少真实访问量——不现实，也不该做。

排查时别只看 CBF：`tcb env usage` 里 PG 那行往往比云函数大。

### 3.8 首屏性能预算

`tree/` 是纯静态站，没有构建步骤，也没有 CDN 之外的优化手段，所以**首屏重量全靠素材尺寸控制**。改动前先跑一遍测量：

```bash
# 本地起服务 + 无头浏览器，4G 模拟（1.6Mbps / 150ms RTT / 4x CPU 降速）
python3 -m http.server 8123
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-sandbox \
  --disable-gpu --disable-dev-shm-usage --remote-debugging-port=9260 --user-data-dir=/tmp/cdp about:blank
# 然后用 CDP 的 Network.emulateNetworkConditions + Page.navigate 抓 performance.getEntriesByType('resource')
```

当前基线（2026-12-06，4G 模拟，线上）：**FCP 1.1s / DCL 2.1s / load 4.1s / 传输 429 KB / 35 个请求**。

约束：

1. **首屏单张图不超过 200 KB**。现在最大的是 `animals.webp` 173 KB，它已经是 3x 屏的最小可用分辨率（每格 250px），只能压质量不能缩尺寸。
2. **非首屏的大图不要写进 `style.css` 的默认规则**。`treasure-atlas.webp` 就是反例：它原本是 `.treasure-icon` 的默认背景，底部两个按钮一渲染就触发 195 KB 下载。现在铲子/宝箱各自用 4–5 KB 的小图，图集只在打开宝箱时才加载。
3. **不要给大图加 `preload`**。实测 `animals.webp`（207 KB）加 `preload` 后，在 1.6Mbps 下会跟 `style.css` 抢带宽，FCP 从 1156 ms 退到 1556 ms。它写在 CSS 里，等样式表下完自然被发现，那时带宽正好空出来。
4. **`preconnect` 可以加**，只建连接不占带宽。后端域名已加，首帧 `/api` 请求省掉 DNS + TLS。
5. **别用 PNG**。同样 320×320 的宝物图，PNG 100 KB、WebP 12 KB。
6. 静态资源走 GitHub Pages，`Cache-Control` 是 `max-age=600`，改不了；只能靠 `?v=` 让新版本立刻生效。

---

## 4. 素材与出图

| 类型 | 规格 | 位置 |
| --- | --- | --- |
| 宝物图标 | 320×320 WebP，透明底，单件 12–16 KB | `tree/treasure-icons/` |
| 宝物图集 | 510×510，3×3 九宫格（每格 170px），用 `background-position` 切 | `tree/treasure-atlas.webp` |
| 按钮小图 | 128×128 WebP，铲子/宝箱各一张，避免首屏为图集付 170KB | `tree/treasure-icons/shovel.webp`、`chest.webp` |
| 动物图集 | 1250×1200，5×6 格（每格 250×200），3x 屏最小可用尺寸 | `tree/animals.webp` |
| 风铃插画 | 160×224 WebP | `tree/chimes/` |
| 原版风铃 | 整图 184×276 WebP，`classic` 造型直接用 `<img>` 铺 | `tree/wind-chime.webp` |
| 场景道具 | SVG，随视口缩放 | `tree/riverbank.svg`、`tree/leaves-pile.svg` |
| 宠物皮肤 | 500×400 WebP，透明底，沿用宠物图集单格的比例和站位 | `tree/pet-skins/` |
| 沙沙形象 | WebP，`feed/assets/` 下 9 张表情 | `feed/assets/shasha-*.webp` |

出图流程（新增宝物图标时照做）：

1. 生成图**必须用纯白底**，不要用「透明背景」——模型会把棋盘格烤进图里。
2. 用 Pillow 泛洪抠白底（阈值约 42）+ 边缘羽化。
3. 缩到 320×320 存 **WebP**（不要留 PNG，320 的 PNG 能到 100 KB，转 WebP 只要 12 KB），单件控制在 16 KB 以内。
4. 后端 `treasure-state.js` 的 `loot` 加 `[id, 单价, 星级]`（决定掉落概率与售价）；前端 `treasure.js` 的 `LOOT` 加 `{ id, name, caption, stars }`（决定展示与文案），**两边星级必须一致**。
5. `style.css` 里加 `.treasure-icon[data-sprite="<id>"]` 的背景图。
6. 单价决定星级：1★ ≤11、2★ 12–19、3★ 20–34、4★ 35–59、5★ ≥60；每星命中率 5/10/15/30/40（5★→1★），同星级平分。

**压缩参数**：`Image.save(..., 'WEBP', quality=82, method=6, alpha_quality=80)` 在观感无损的前提下能省 25–40%。
`alpha_quality` 是体积大头 —— 从 90 降到 80 能省三成，降到 70 再省一成但透明边缘会出现块状，别低于 75。
改完图记得升 `style.css` 或对应模块的 `?v=`，否则浏览器吃旧缓存。

---

## 5. 测试

后端测试集中在 `tests/`，两套，都在 Node 上跑（不需要浏览器、不需要数据库）：

```bash
node --test tests/edgeone-kv.test.mjs   # 12 个用例，测 edge-functions 四个 handler
node --test tests/server.test.mjs       # 15 个用例，起真实进程 + HTTP 端到端
```

- 必须**逐个指定文件路径**：`node --test tests/` 会把 `tests` 当目录模块解析，直接 `MODULE_NOT_FOUND`。
- `edgeone-kv` 用内存假 KV 顶掉 `env.GARDEN_KV`，覆盖风铃挂载与归档、弹幕、宝箱 sync/dig/sell/buy、乐观锁冲突 409、评论读写。
- `server` 起真实子进程、用 `fetch` 打 HTTP，覆盖静态白名单、目录穿越、gzip、四个接口读写与数据落盘。
- `cloudbase/functions/api`（已停用）没有单元测试，验证方式是对线上接口发 `curl`（见 10.4）。

前端回归建议：`--headless=new` 的 Chrome + CDP（`Runtime.evaluate` 量 `getBoundingClientRect`、`Page.captureScreenshot` 截图）。注意本机 sandbox 下必须加 `--no-sandbox --disable-gpu --disable-dev-shm-usage` 才能起来。

---

## 6. Git 约定

- 单分支 `main`，直接提交推送，没有 PR 流程。
- 提交信息前缀：`tree:`（后院功能/样式）、`docs:`（文档）、`chore:`（杂项）；功能类在末尾带版本号 `(v3.8.0)`。
- 版本 tag 只有一个 `tree-v3.0.0`，之后没再打；发版靠提交信息里的版本号。
- `.workbuddy/`、`.cloudbase/`、`node_modules/`、`.env` 已写进 `.gitignore`；`.DS_Store` 没写进去，只是恰好没被 add，别提交它。

---

## 7. 架构与连接（CloudBase）

```
GitHub Pages（纯静态，无构建）
  └─ tree/  沙沙的银杏后院
        │  fetch（Origin 白名单校验）
        ▼
CloudBase 云函数 api            CBF 运行时，Nodejs24.11，单函数按路径分发
        │  PostgREST 风格 HTTP + Bearer API Key
        ▼
CloudBase PostgreSQL            garden / garden_chimes / garden_barrage / garden_treasure / comments
```

| 项 | 值 | 出处 |
| --- | --- | --- |
| 环境 ID | `cssly-d1gmi4ctxa813545e` | `cloudbase/cloudbaserc.json` → `envId` |
| 云函数名 | `api` | `cloudbaserc.json` → `functions[0].name` |
| 前端调用域名 | `https://cssly-d1gmi4ctxa813545e-1258631190.ap-shanghai.app.tcloudbase.com` | `tree/shared-garden.js` → `CLOUDBASE_ORIGIN` |
| 同环境备用域名 | `https://cssly-d1gmi4ctxa813545e.service.tcloudbase.com` | 网关默认域名，可用但前端未用 |
| PG HTTP API | `https://cssly-d1gmi4ctxa813545e.api.tcloudbasegateway.com/v1/rdb/rest` | `cloudbase/functions/api/db.js` → `BASE` |
| 允许的前端 Origin | `https://yardcat.github.io` | `cloudbaserc.json` → `PAGES_ORIGIN` |
| 数据库凭据 | `cloudbase/.env`（已 gitignore） | 模板见 `cloudbase/.env.example` |

云函数运行时环境变量（由 `cloudbaserc.json` 注入）：

| 变量 | 用途 |
| --- | --- |
| `PAGES_ORIGIN` | CORS 白名单，不匹配的 Origin 一律 403 |
| `PG_ENV_ID` | PG HTTP API 的域名前缀 |
| `CLOUDBASE_API_KEY` | 环境级 API Key（service_role），`{{env.CLOUDBASE_API_KEY}}` 从 `.env` 取值 |
| `PG_REST_BASE` / `PG_REST_TIMEOUT_MS` | 可选覆盖，默认值见 `db.js` |

> ⚠️ **不要用 `pg` TCP 客户端**。CBF 跑 TCP 需要自备明文密码 + 绑定 VPC，属例外路径。本项目统一走 PG HTTP API，`functions/api/package.json` 里没有任何依赖，别加 `pg`。

---

## 8. 首次搭建（从零到能跑）

```bash
# 0. 前置
node -v                       # ≥ 20
npm i -g @cloudbase/cli
tcb login                     # 扫码或 API 密钥登录

# 1. 确认环境与数据库实例已存在（控制台开通「SQL 型数据库 / PostgreSQL」）
cd cloudbase && tcb env list

# 2. 生成环境级 API Key（明文只返回一次，立刻存好）
tcb env apikey create yardcat-garden -e cssly-d1gmi4ctxa813545e

# 3. 写入凭据（不要提交）
cp .env.example .env
# 编辑 .env：CLOUDBASE_API_KEY=<上一步的明文>

# 4. 建表（顺序执行 0001 → 0005）
tcb db execute -e cssly-d1gmi4ctxa813545e --sql "$(cat sql/0001_init.sql)"
tcb db execute -e cssly-d1gmi4ctxa813545e --sql "$(cat sql/0002_add_chime_shape.sql)"
tcb db execute -e cssly-d1gmi4ctxa813545e --sql "$(cat sql/0003_garden_v3.sql)"
tcb db execute -e cssly-d1gmi4ctxa813545e --sql "$(cat sql/0004_water_totals_only.sql)"
tcb db execute -e cssly-d1gmi4ctxa813545e --sql "$(cat sql/0005_garden_treasure.sql)"

# 5. 部署函数 + 网关路由
tcb deploy --yes

# 6. 验证
curl -s -o /dev/null -w '%{http_code}\n' \
  -H 'Origin: https://yardcat.github.io' \
  'https://cssly-d1gmi4ctxa813545e-1258631190.ap-shanghai.app.tcloudbase.com/api/garden'
# 期望 200；503 说明 Key 或网关有问题，见第 11 节
```

第 7 步（换环境时才需要）：同步改三处 —— `cloudbaserc.json` 的 `envId`、`tree/shared-garden.js` 的 `CLOUDBASE_ORIGIN`、`cloudbase/.env` 里的 Key。

---

## 9. 日常部署

### 9.1 云函数

```bash
cd cloudbase
tcb deploy --yes              # 函数 + 网关路由，声明式，按 cloudbaserc.json 对齐
tcb deploy --only functions   # 只更新函数体（路由已存在时用，更快）
tcb deploy --dry-run          # 只看部署计划，不动线上
```

- **只有 `tcb deploy` 会按 `gateway.routes` 创建/更新网关路由**。单独 `tcb fn deploy api` 只更新函数代码，新环境上路由不存在 → 所有请求返回网关级 `404 INVALID_PATH`（`server: tcbgw`）。
- 改完函数**必须部署**才生效，本地改文件对线上零影响。

### 9.2 前端

```bash
git push origin main          # GitHub Pages 自动发布
```

CDN 有 **30–60 秒**延迟，刚 push 就验证大概率拿到旧 HTML，别急着判定失败。

### 9.3 只改数据

不需要部署，直接跑 SQL（见 10.4）。浏览器下次同步（加载页面、开宝箱、切回窗口）即可看到。

---

## 10. 数据库

### 10.1 表结构

| 表 | 用途 | 主键 / 要点 |
| --- | --- | --- |
| `garden` | 庭院全局状态，**只有 `id = 1` 一行** | `planted_at` 种树时间(ms)、`waters` 浇水总数、`revision` 版本号 |
| `garden_chimes` | 枝头风铃，最多 6 只 | `slot` 0–5 UNIQUE、`text` 1–6 字、`shape` 造型键、`owner_key` 挂的人（NULL = 公共） |
| `garden_chime_archive` | 被挤掉的旧风铃 | 保留最近若干条，前端取 30 |
| `garden_barrage` | 弹幕，不过期 | 永远只返回最新 50 条 |
| `garden_treasure` | 宝箱，**全院共用一行** `owner = 'garden-shared'` | `state` JSONB、`revision` 乐观锁 |
| `comments` | 留言 | 自增 id，取最新 50 |

`garden_treasure.state` 的形状（`treasure-state.js#readState` 会统一成这个结构）：

```json
{
  "coins": 50,
  "items": { "panties": 2, "jelly": 1 },
  "goods": { "fireworks": 1 },
  "digs": 3,
  "digRefilledAt": 1764924000000,
  "adopted": true
}
```

- `items`：挖到的宝物 id → 数量
- `goods`：小卖部买下的道具 id → 份数
- `digs`：当前可用挖掘次数，每小时 +1（按 `digRefilledAt` 起算，离线多久就补多少次，不设上限）
- `adopted`：首次建共用行时的合并标记，防止重复补次数

### 10.2 迁移

`cloudbase/sql/` 必须按序执行，全部幂等（`IF NOT EXISTS` / `CREATE OR REPLACE`）：

| 文件 | 内容 |
| --- | --- |
| `0001_init.sql` | 建表 + 初始 `garden` 行 + 浇水/风铃触发器 |
| `0002_add_chime_shape.sql` | 风铃 `shape` 列 |
| `0003_garden_v3.sql` | `owner_key`、归档表、slot 自动分配触发器、advisory lock |
| `0004_water_totals_only.sql` | 删掉 `garden_watering`，只留总数 |
| `0005_garden_treasure.sql` | 宝箱表 + 开 RLS |

执行方式二选一：

```bash
# CLI（推荐，可脚本化）
tcb db execute -e cssly-d1gmi4ctxa813545e --sql "$(cat cloudbase/sql/0001_init.sql)"

# 或控制台「SQL 型数据库 → SQL 编辑器」整段粘贴执行
```

### 10.3 设计要点（改之前先读）

- **`revision` 是前端判断「有没有变化」的信号**，由触发器维护（浇水、挂/改/删风铃都会 +1）。不要手工改它去骗前端，除非确实改了数据。
- **风铃挂载**：`garden_chime_placement` 触发器自动分配最小空 slot，满了就归档最旧的；`garden_chime_lock` 用 `pg_advisory_xact_lock` 防并发抢同一 slot。函数侧不要自己算 slot。
- **宝箱乐观锁**：`PATCH /garden_treasure?owner=eq.<key>&revision=eq.<N>`，返回行数为 1 才算成功；否则回 `409` + `code: "conflict"`，前端拿最新状态自动重试一次。
- **RLS**：`garden_treasure` 开了行级安全，云函数用 service_role API Key 绕过。这个 Key 只能待在服务端，**绝不能出现在前端代码里**。
- **`garden` 的 `id = 1` 行不能删**，删了 `toSnapshot()` 直接抛错，整个庭院读不出来。

### 10.4 常用运维 SQL

```bash
E=cssly-d1gmi4ctxa813545e
cd cloudbase

# 看宝箱现状
tcb db execute -e $E --sql "SELECT owner, revision, state FROM garden_treasure WHERE owner = 'garden-shared'"

# 改沙币（只动一个字段，别整行覆盖）
tcb db execute -e $E --sql "UPDATE garden_treasure SET state = jsonb_set(state, '{coins}', '50') WHERE owner = 'garden-shared'"

# 改挖掘次数并重置补次数计时
tcb db execute -e $E --sql "UPDATE garden_treasure SET state = state || jsonb_build_object('digs', 3, 'digRefilledAt', (extract(epoch from now()) * 1000)::bigint) WHERE owner = 'garden-shared'"

# 所有宝物数量归一为 1
tcb db execute -e $E --sql "UPDATE garden_treasure t SET state = t.state || jsonb_build_object('items', (SELECT jsonb_object_agg(key, 1) FROM jsonb_each(t.state->'items'))) WHERE owner = 'garden-shared'"

# 看庭院全局
tcb db execute -e $E --sql "SELECT id, planted_at, waters, revision FROM garden"

# 清空弹幕 / 风铃（谨慎）
tcb db execute -e $E --sql "DELETE FROM garden_barrage"
tcb db execute -e $E --sql "DELETE FROM garden_chimes"
```

- 改 JSONB 用 `jsonb_set` 或 `||` 合并，**不要** `SET state = '{...}'` 整行覆盖，会把没写的字段（`goods`、`adopted`）抹掉。
- 改完可回读验证：`curl -s -X POST <域名>/api/garden/treasure -H 'Content-Type: application/json' -H 'Origin: https://yardcat.github.io' -d '{"action":"sync"}'`

### 10.5 备份与回滚

- 动生产数据前先 `SELECT` 一份存下来（`tcb db execute ... --json > backup.json`）。
- **结构变更一律新增 `0006_xxx.sql`**，不要改已经跑过的老迁移文件 —— 线上库不会重跑，改了只会让新老环境结构分叉。
- 回滚靠新迁移写反向语句（`DROP COLUMN IF EXISTS` 等），不要依赖「重跑旧文件」。

---

## 11. 接口约定

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/garden` | GET / POST | GET 取快照，`?with=barrage` 时同时返回弹幕 + `serverTime`；POST 处理 `hang` / `edit` / `remove` |
| `/api/garden/barrage` | GET / POST | 弹幕列表 / 发一条（按 id 幂等） |
| `/api/garden/treasure` | POST | 宝箱，`action` ∈ `sync` `dig` `sell` `buy` `use` `claim-visitor` |
| `/api/comments` | GET / POST | 留言 |

- 响应固定 `{ statusCode, headers, body: JSON 字符串 }`，`Cache-Control: no-store`。
- CORS：只有 `Origin === PAGES_ORIGIN` 才回 `Access-Control-Allow-Origin`，其它 Origin 直接 403（服务端拒，不是靠浏览器拦）。
- **CBF 的坑**：Event 函数的 `event` 只是解析后的 JSON body，路径/方法/头都在 `context.httpContext`。`index.js#normalizeEvent` 负责还原成网关风格 event，改路由逻辑前先确认没绕过它。
- 网关路由必须带 `enablePathTransmission: true`，否则函数拿不到完整路径。

---

## 12. 排障

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 所有路径 `404 INVALID_PATH`，响应头 `server: tcbgw` | 网关 `/api` 路由没建 | `cd cloudbase && tcb deploy` |
| `503` + 「庭院暂时无法保存或读取」 | 函数抛错，多为 `CLOUDBASE_API_KEY` 缺失或 PG 网关不可达 | `tcb logs search -e <envId> --query '*' -t 1h --json` |
| `403`「请从庭院页面访问」 | 请求 Origin 不在白名单（`http://localhost:8123` 这类本地调试也会被拒） | 临时把 `PAGES_ORIGIN` 改成调试地址后 deploy，或直接用无头浏览器对线上站点调试 |
| `InvalidParameterValue.EnvironmentSystemProtect` | 环境变量名用了 `TCB_ENV_ID`（平台保留） | 改用 `PG_ENV_ID` |
| `tcb deploy` / `tcb db execute` / `tcb env list` 报 `socket hang up` 或「请求超时」 | CLI 偶发网络问题 | 重试 1–3 次；持续失败再检查代理 |
| 前端改了但线上没变 | 对应模块的 `?v=` 没升 / Pages CDN 未刷新 | 升该模块版本号 + 等 60 秒，或带 `?cb=时间戳` 验证 |
| 页面上出现两套样式 / 事件绑两次 | 同一模块被不同 `?v=` 引用，加载了两份 | `grep -rn "模块名.js?v=" tree/` 统一版本 |
| 宝箱数据「不同步」 | 历史遗留：曾按设备 UUID 分行存储 | 现为 `owner='garden-shared'` 单行，确认表里没有其它 owner 的行还在被读写 |
| 中文输入到一半被截断 | 没处理输入法 composition | 输入限制一律走 `character-limit.js`，别自己监听 `input` 截断 |
| 资源点掉得飞快 | CBF 按实例存活时长计费，定时任务让实例一直不销毁 | 见 3.7；用 `tcb env usage` / `env info` 看构成，检查前端有没有新加的轮询 |

日志：

```bash
tcb logs search -e cssly-d1gmi4ctxa813545e --query '*' -t 1h --json
```

---

## 13. 已知问题

1. `#version-badge` 隐藏且文本停在 `v3.6.0`，没有代码更新它。
2. `shared-garden.js` 被三处 import，版本号必须同步（现统一为 3.4.0）。
3. 宝箱全站共享、**没有鉴权**：任何访客打开页面都能挖、能卖、能花沙币。
4. 根站（地方史库）与 `tree/` 零共享代码，样式与变量各写各的，别互相套用。
5. `tree/` 依赖 `../feed/assets/shasha-happy.webp`，删 `feed/` 会让后院少一张图。

---

## 14. 协作者守则

1. **不提交** `cloudbase/.env`、任何 API Key 明文、`.cloudbase/`、`node_modules/`。
2. 改云函数 → 必须 `tcb deploy` 才算完成；只改本地文件等于没做。
3. 改 `tree/` 下模块 → 必须同步升所有引用处的 `?v=`。
4. 数据库结构变更 → 新开 `0006_xxx.sql`，不改历史迁移。
5. 改生产数据 → 先 `SELECT` 备份，只 `jsonb_set` / `||` 必要字段。
6. 不删 `garden` 的 `id = 1` 行。
7. 前端代码里绝不出现 `CLOUDBASE_API_KEY`。
8. 四个站点互不相干，改动前先确认自己在改哪一个。

---

## 15. EdgeOne Makers 部署（免备案备选）

`cloudbase/` 与 `edge-functions/` 是**同一套业务逻辑的两份后端**，接口路径、请求体、响应体完全一致，前端靠 `shared-garden.js` 里的 hostname 判断走哪一份：

```js
const origin = location.hostname === 'yardcat.github.io' ? CLOUDBASE_ORIGIN : '';
```

- 访问 `yardcat.github.io` → 走 CloudBase 绝对地址
- 访问 EdgeOne 域名 / 任何其它域名 → `origin = ''`，走同域 `/api/*`（天然无 CORS）

### 15.1 线上地址与项目

| 项 | 值 |
| --- | --- |
| 访问地址 | `https://garden.cssly.top/tree/`（**生产入口**，见 15.1.2） |
| 临时预览 | `https://shasha-garden-d9ssimkb.edgeone.dev`（3 小时票，见 15.1.1） |
| 项目名 | `shasha-garden` |
| 加速区域 | `overseas`（全球不含中国大陆，**免备案**） |
| Zone | `zone-3y9qjvn7cs4s`（makers-workspace，Free） |
| 账号 | 与 CloudBase 同一个腾讯云账号（APPID `1258631190`） |

#### 15.1.1 默认域名不能长期访问（踩过的坑）

**部署成功 ≠ 能访问。** 默认域名 `.edgeone.dev` 只是临时预览通道：

- 必须带 `?eo_token=`，**3 小时过期**，过期后返回 `401 UNAUTHORIZED`
- 本项目选的 `overseas` 区域，官方规则是「非大陆网络可直接打开项目域名，**大陆网络一律 401**」
- 官方明确说**无法通过配置改成长期公开链接**，控制台的「预览」按钮只是重新发一张 3 小时的票

唯一解是**绑定自定义域名**：该区域绑自定义域名**不要求 ICP 备案**，绑完走自己的域名，没有 3 小时令牌，生产环境始终指向最新一次成功部署。

**验证时的注意**：部署后立刻 `curl` 拿到 200 是预览票还没过期，**不能当作「已可长期访问」的证据**。判断标准只有一个——用自己的域名在国内网络打开。

#### 15.1.2 自定义域名已绑定（2026-12-06）

| 项 | 值 |
| --- | --- |
| 访问地址 | `https://garden.cssly.top/tree/`（**生产入口**） |
| 域名注册 | 阿里云 HiChina，NS `dns19/dns20.hichina.com`（云解析） |
| CNAME | `garden` → `garden.cssly.top.pages.dnsoe4.com` |
| 归属权验证 | TXT `edgeonereclaim.garden.cssly.top`（阿里云云解析，**别删**，续期/重绑可能还要用） |
| 证书 | TrustAsia DV 免费证书，自动续签，`2027-03-05` 到期 |
| 强制 HTTPS | 已开启，HTTP 302 → HTTPS |

坑：EdgeOne 的「解析内容」是**相对域名前缀**（`edgeonereclaim.garden`），阿里云云解析的主机记录会自动补 `.cssly.top` 后缀，照着填即可。验证失败时看接口返回能直接定位——`VerifyDomainOwnership` 的 `Message` 里会写 expected / actual 两个值，比肉眼比对 TXT 值可靠（我第一次就是抄错了 3 个字符）。

根域名 `cssly.top` 与 `www` 仍是阿里云停放的 A 记录 `8.156.79.45`，没动。

#### 15.1.3 旧入口 yardcat.github.io/tree/ 已改为跳转

GitHub Pages 不支持 301，所以跳转写在 `tree/index.html` 的 `<head>` 最前面：

```js
if (location.hostname === 'yardcat.github.io') {
  location.replace('https://garden.cssly.top/tree/' + location.search + location.hash);
}
```

**关键坑：`tree/index.html` 同时是 GitHub Pages 的入口和 `scripts/build-edgeone.sh` 的构建源。**
曾经图省事把整个文件换成跳转页，结果下次部署 EdgeOne 会把 `dist/tree/index.html` 也变成跳转页——自己跳自己，正式站直接白屏。
所以跳转必须带 hostname 判断，页面本身要保留完整。

配套改动：删掉了指向 CloudBase 的 `preconnect`（正式域名走同源 `/api`，那个握手纯浪费）。
实测旧入口打开后对 CloudBase 的请求数为 **0**，只发跳转。

### 15.2 目录与路由约定

`edge-functions/` 下**文件路径即 URL**，`_` 开头的目录不暴露为路由：

| 文件 | 路由 |
| --- | --- |
| `edge-functions/api/garden.js` | `/api/garden` |
| `edge-functions/api/garden/barrage.js` | `/api/garden/barrage` |
| `edge-functions/api/garden/treasure.js` | `/api/garden/treasure` |
| `edge-functions/api/comments.js` | `/api/comments` |
| `edge-functions/_shared/*.js` | 不暴露（打包进上面四个） |

函数签名：`export default async function onRequest(context)`，`context` 为 `{ request, env, params }`，`request` 是标准 Web `Request`，返回标准 `Response`。

### 15.3 存储：KV 与 Blob 双通道

`_shared/kv.js` 的 `resolveKv(env)` 优先返回 `env.GARDEN_KV`，没有绑定则退回 `@edgeone/pages-blob`。

| | KV | Blob |
| --- | --- | --- |
| 开通 | 控制台申请 + 人工审批 | `getStore()` 首次调用自动创建 |
| 绑定 | 必须绑定，变量名 `GARDEN_KV` | 无需绑定 |
| 一致性 | 最终一致，跨节点最长 60 秒 | 支持 `consistency: 'strong'` |
| 当前状态 | 申请中（未通过） | **在用** |

**当前实际走 Blob。** 两者对外都只暴露 `get(key)` / `put(key, value)`，上层四个接口不感知底层。KV 审批通过后只需在控制台绑定 `GARDEN_KV` 即可自动切换，不用改代码。

数据只有两个 key：`treasure`（宝箱 revision + state）、`garden`（plantedAt + revision + chimes + archive + barrage）。评论是第三个 key `comments`。

### 15.4 构建与部署

```bash
# 1. 装依赖（仅首次）
cd edge-functions && npm install

# 2. 构建 dist/（静态站全量拷贝 + 函数用 esbuild 打成自包含单文件）
cd .. && ./scripts/build-edgeone.sh

# 3. 部署
edgeone makers deploy ./dist -n shasha-garden -a overseas
```

**为什么必须用 esbuild 打包**：边缘运行时无法解析 `node_modules`，`@edgeone/pages-blob` 必须内联进每个函数产物。`dist/edge-functions/**` 里看到的每个 `.js` 都是打包后的单文件。

`dist/` 与 `edge-functions/node_modules/` 都在 `.gitignore` 里，不入库。

### 15.5 已验证与未验证

已验证（**在预览票有效期内**）：静态站与全部静态资源 200、四个接口路由命中、`_shared` 未暴露、宝箱 sync/dig/sell/buy、乐观锁冲突返回 409、风铃挂载与归档、评论读写、12 个单测全通过（`node --test tests/edgeone-kv.test.mjs`）。

**当前状态**：默认域名预览票过期后国内访问一律 401（见 15.1.1），但自定义域名 `https://garden.cssly.top` 已绑好（见 15.1.2），**生产入口改为它**，默认域名只剩调试价值。

未验证 / 已知偏差：

- **自定义域名未绑**，国内访问质量因此未测。
- **未备案域名在微信内可能被拦截**，这条没有实测过。
- **Blob 强一致读比静态文件慢约 0.25 秒**（热态 API ~1.05s，静态 ~0.8s，其中网络基线约 0.8s）。
- **数据是两份**：CloudBase 的 PG 与 EdgeOne 的 Blob 各自独立，切域名前必须重新灌一次数据，否则会丢进度。当前 CloudBase 侧是 `coins 197 / revision 127`，EdgeOne 侧是 `coins 197 / revision 126`。

### 15.6 迁移数据的手法（需要时重做）

`tcb` CLI 的凭证是受限密钥，`teo:CreateEdgeKVNamespace` / `EdgeKVPut` 一律被 CAM 拒绝，所以**建命名空间与写数据都不能走 CLI**。当时的做法是临时加一个 `edge-functions/api/admin/seed.js`（带 `x-seed-token` 头），部署后 POST 灌数据，**灌完立刻删除并重新部署**。不要把这个接口留在仓库里。


---

## 16. 自建服务器（Node + JSON 文件）

`server/` 是第三种后端形态：一个 Node 进程同时托管静态站和 `/api/*`，**业务逻辑一行没重写**，直接复用 `edge-functions/` 里的四个 handler。

### 16.1 为什么可以复用

四个 handler 的签名是 `onRequest({ request, env, params })`，`request` 是 Web 标准 `Request`，返回 Web 标准 `Response`。Node 18+ 原生支持这两个类，所以 `server/server.mjs` 只做两件事：

1. 把 `http.IncomingMessage` 转成 `Request`（读 body 成 Buffer，最大 8KB，直接一次读完）
2. 把 `Response` 写回 `ServerResponse`

存储靠注入：`env = { GARDEN_KV: createFileKv(DATA_DIR) }`，`resolveKv()` 看到 `env.GARDEN_KV` 就返回它，`@edgeone/pages-blob` 根本不会被 import（`_shared/kv.js` 里是动态 import）。

### 16.2 存储为什么用 JSON 文件而不是数据库

全部状态只有 3 个 key，加起来不到 10KB：

| 文件 | 内容 |
| --- | --- |
| `data/treasure.json` | `{revision, state}`，宝箱全部状态 |
| `data/garden.json` | `{plantedAt, revision, chimes, archive, barrage}` |
| `data/comments.json` | 评论数组 |

两个用户、低频写，SQLite 的索引和事务没有收益，反而多一层依赖。`server/file-kv.js` 的做法是**内存缓存 + 原子 rename**（先写 `.tmp` 再 rename，进程被杀也不会留下半个 JSON），同一个 key 的写用 promise 链串行化。

备份就是 `cp -r data/ data.bak/`。

**已知取舍**：`read → 改 → put` 之间仍有窗口。宝箱有 `revision` 乐观锁兜底（冲突返回 409），风铃是追加操作，两人同时挂的概率可以忽略。

### 16.3 静态资源只暴露站点内容

`server.mjs` 里有一份白名单，只有 `/`、`/index.html`、`/tree/`、`/feed/`、`/fireworks/`、`/assets/` 可访问。

`/AGENTS.md`、`/server/`、`/edge-functions/`、`/cloudbase/`、`/tests/`、`/data/` 一律 404。**不要为了图省事把白名单放开**，否则接口实现和运维细节会直接暴露在公网。

### 16.4 部署

**日常发布默认只发 ECS**（2026-12-06 用户确定）：`garden.cssly.top` 停在 v3.20.1，不再跟发，
等备案通过、域名切过来再统一。发布走 git，三条命令：

```bash
# 本地：提交并推送（服务器从 GitHub 拉）
git add -A && git commit -m "..." && git push origin main

# 服务器：拉取（免密 SSH 已配好）
ssh root@8.156.79.45 'cd /opt/garden && git fetch --depth 1 origin main && git reset --hard FETCH_HEAD'
```

**不用重启 `garden`**：静态文件每次请求都 `stat` + `readFile`，HTML 走 `no-cache`、JS 靠 `?v=`，
拉完即生效。自检：

```bash
curl -s http://8.156.79.45:8080/tree/ | grep -o 'garden.js?v=[0-9.]*'
```

`data/` 在 `.gitignore` 里，`reset --hard` 不会动宝箱/弹幕数据。

**首次迁移/备用方案**（rsync，会整目录覆盖）：

```bash
rsync -avz --delete \
  --exclude .git --exclude node_modules --exclude dist \
  --exclude .workbuddy --exclude .vscode \
  ./ root@<IP>:/opt/garden/

# 服务器：装依赖、写 systemd、启动
bash /opt/garden/scripts/install-server.sh
```

脚本是幂等的，重复执行只重启服务，不碰 `data/`。

端口默认 **8080**：国内节点未备案时 80/443 会被云厂商拦截。备案通过后把 `server/garden.service` 里的 `PORT` 改成 `80` 再重启。

常用命令：

```bash
journalctl -u garden -f          # 日志
systemctl restart garden         # 重启
systemctl status garden          # 状态
```

### 16.4.1 已部署实例（阿里云 ECS）

2026-12-06 部署完成，这是目前**唯一一份能跑在境内节点上的后端**。

| 项 | 值 |
| --- | --- |
| 实例 | `cssly` / `i-2vc8m53xcit4cbh809xl` |
| 地域 | 西南1（成都） |
| 公网 IP | `8.156.79.45`（`cssly.top` 与 `www` 的 A 记录也是它，见 15.1.2） |
| 系统 | Alibaba Cloud Linux 3.2104 LTS（RHEL 系，用 `dnf`） |
| 规格 | 2 核 2 GiB / 3 Mbps 固定带宽 / 40 GiB ESSD Entry |
| 访问 | `http://8.156.79.45:8080/tree/` |
| 代码 | `/opt/garden`（`git clone --depth 1`，不是 rsync） |
| 数据 | `/opt/garden/data/` |
| 服务 | systemd `garden`，已 enable，Node 20.2.1（`dnf install nodejs`） |
| 安全组 | `sg-2vcchwnn7ouurobcoyrj`，入方向已放行 22 / 3389 / ICMP / **8080** |

**为什么用 8080 而不是 80**：域名未备案，境内节点的 80/443 会被拦截。IP 直连 + 非标端口不受影响，实测首字节 **29ms**（EdgeOne 海外节点是 900–2400ms）。

**首次是怎么部署的**（当时 SSH 密钥没配，走的是网页通道；2026-12-06 16:56 已配好免密，见下）：

> 现在 `ssh root@8.156.79.45` 免密可用。日常发布：本地 commit + push → 服务器
> `cd /opt/garden && git fetch --depth 1 origin main && git reset --hard FETCH_HEAD`。
> 静态文件每次请求都 `stat` + `readFile`，拉完即生效，**不用重启 garden**。

1. 阿里云控制台 → 实例 → 远程连接 → Workbench → 免密登录（会自动创建一个 `AliyunServiceRoleForEcsWorkbench` 服务关联角色）
2. `dnf install -y git tar xz` + `dnf install -y nodejs`
3. `git clone --depth 1 https://github.com/yardcat/yardcat.github.io.git /opt/garden`
4. 数据用 `node scripts/export-live.mjs` 从线上导出 → `tar czf` → base64 分三段贴进终端 → `base64 -d | tar xz -C /opt/garden`
5. `bash /opt/garden/scripts/install-server.sh`

**两个坑**：

- 安全组要在控制台加规则，**实例内改不了**。表单里的下拉是自研组件，`el.click()` 和 `dispatchEvent(new MouseEvent(...))` 都不生效，必须派发 **`mousedown`**（不是 `click`）才会展开；提交按钮则相反，要用真实鼠标事件（CDP `Input.dispatchMouseEvent`）才触发。
- 仓库 `data/` 在 `.gitignore` 里，`git clone` 拿不到数据，必须单独传。8KB 用 base64 贴进终端比折腾 scp 快。

**数据备份**：`/etc/cron.d/garden-backup`，每天 4:00 打一个 `tar.gz` 到 `/opt/garden-backups/`，保留 14 天。数据只有 8KB，压缩后 4KB，不用担心占空间。

⚠️ Workbench 会话会假死：页面还显示「已连接」，但输入完全没反应（`Input.insertText` 和逐字符 `char` 事件都无效）。**判断方法**是发一条 `echo XXX` 看有没有回显；没回显就关掉标签页重开，别怀疑自己的脚本。重开时点「登录」会复用旧会话，要先关掉旧的 workbench 标签。

### 16.5 数据迁移

**从 CloudBase 迁**（旧路径）：

```bash
# 1. 从 CloudBase 导出（需要 tcb 已登录）
python3 scripts/export-cloudbase.py          # 产出 dump.json
# 2. 转成服务器格式
python3 scripts/build-data.py dump.json --out data/
```

**从 EdgeOne 线上迁**（现在推荐，少一步、不依赖 tcb 凭证）：

```bash
node scripts/export-live.mjs                 # 默认拉 https://garden.cssly.top
node scripts/export-live.mjs https://example.com --out data
```

它直接打线上两个接口（`treasure sync` 带 `withFeed` + `comments`），把返回的扁平结构转成 `data/*.json`。**比走 Blob SDK 稳**：接口返回的就是服务器启动时要读的结构，不存在字段对不上。

两个脚本都会打印摘要（沙币、挖掘次数、物品数、风铃、弹幕），**迁移前后对一遍**，数字不对就别切。

⚠️ 导出后到切换前，源站上如果还有人玩，数据会变。切之前重新导一次。

⚠️ **现在有两份独立数据**：EdgeOne Blob（`garden.cssly.top`）和 ECS（`/opt/garden/data`）。切域名前必须选定保留哪份，否则两边各走各的。

### 16.6 测试

```bash
node --test tests/server.test.mjs      # 15 个用例，含真实进程 + HTTP 端到端
node --test tests/edgeone-kv.test.mjs  # 12 个用例，测 handler 逻辑
```

`server.test.mjs` 会起真实子进程、用 `fetch` 打 HTTP，覆盖静态文件、gzip、目录穿越、源码不外泄、四个接口读写与乐观锁、数据落盘。

### 16.7 与另外两套后端的关系

| | CloudBase | EdgeOne | 自建（ECS） |
| --- | --- | --- | --- |
| 入口 | `cloudbase/functions/api/` | `edge-functions/` | `server/` + 复用 edge-functions |
| 存储 | PostgreSQL | KV / Blob | JSON 文件 |
| 节点 | 上海 | 新加坡 | 成都 |
| 状态 | 已停用 | 停在 v3.20.1，不再跟发 | **默认发布目标**，等域名/备案 |
| 前端怎么选 | hostname 是 `yardcat.github.io` | 其它域名同域 | 其它域名同域 |

`shared-garden.js` 只有一行判断：

```js
const origin = location.hostname === 'yardcat.github.io' ? PAGES_API_ORIGIN : '';
```

所以**自建服务器不需要改前端**：用 IP 或自己的域名打开，自动走同域 `/api`。
