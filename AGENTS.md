# AGENTS.md

给在这个仓库里干活的 AI / 人类协作者看。先读第 1–2 节搞清楚**这是什么、怎么跑**，再按需跳到前端（3–6）、排障（7）、已知问题（8）、后端（10–11）。

只有我说发布时, 才进行测试

---

## 1. 仓库全貌

这个仓库同时托管了**四套互不相干的静态站点**，外加两套后端（EdgeOne Makers 与自建 Node，后者是默认）。改哪一块，别碰其它块。

| 路径 | 是什么 | 入口 | 有无后端 |
| --- | --- | --- | --- |
| `index.html` + `assets/` | **成都市地方史资源库**，单文件应用（HTML 内联全部 CSS/JS，162 KB），检索数据 8.2 MB | `/index.html` | 无，纯本地检索 |
| `tree/` | **沙沙的后院**，本仓库的主力项目：银杏树、风铃、弹幕、挖宝宝箱、小卖部、动物 | **默认发布到 ECS** `http://8.156.79.45:8080/tree/`（见 11.4.1）；调试实例 8081（见 11.4.2）；`garden.cssly.top` 是 EdgeOne 上的旧镜像，不再跟发 | 有，ECS 为默认（`server/` 复用 edge-functions handler）；EdgeOne 版停在 v3.20.1 |
| `feed/` | **哄沙沙吃饭 · 投喂大作战**，独立小游戏页 | `/feed/index.html` | 无 |
| `fireworks/` | **夜空烟花 · 沙沙我爱你**，独立烟花页 | `/fireworks/index.html` | 无 |
| `edge-functions/` | 后院后端的 **EdgeOne Makers 版**（KV/Blob 存储） | — | `tree/` 的后端（备用，不再跟发） |

补充关系：

- `tree/` 里引用了一张 `../feed/assets/shasha-happy.webp`（沙沙形象），**跨目录依赖**，别随手删 `feed/assets/`。
- 四个页面之间**没有任何链接跳转**，各自独立访问。
- `GitHub-Pages部署说明.md` 是根站（地方史库）的发布说明，与 `tree/` 无关。

---

## 2. 技术栈与运行方式

- **零构建**：静态站没有 `package.json`、没有打包器、没有 lint/format 配置，改完文件就是最终产物。**唯一例外**是 `edge-functions/`，它需要 esbuild 打包（见 10.4）。
- **原生 ESM**：`tree/` 用 `<script type="module">` + 相对路径 `import`，靠 `?v=` 做缓存失效（见 3.2）。
- **零运行时依赖**：`edge-functions` 只依赖 `@edgeone/pages-blob`，且被打进产物；`server/` 只用 Node 内置模块。
- **代码风格**：2 空格缩进、单引号、行尾分号；不引入框架、不用 TypeScript，状态放在工厂闭包里（`createXxx()` 返回一组方法）。
- **浏览器基线**：现代常青浏览器 + 微信内置浏览器（X5）。代码里用了 `overflow: clip`、`color-mix()`、`clamp()`、WebP、Canvas 2D、ESM，不支持 IE / 老安卓。

本地预览：

```bash
# 完整本地（静态 + /api，数据隔离在 data-dev/，默认 8090）
./scripts/dev-backend.sh

# 只验静态，没有接口
python3 -m http.server 8123
# 打开 http://localhost:8123/tree/
```

- 必须走 HTTP，`file://` 下 ESM 与 `fetch` 都跑不起来。
- `dev-backend.sh` 会把 `data/` 复制一份到 `data-dev/` 再启动，挖宝买东西都不会写脏正式数据；`--reset` 重新复制，`--data data` 才用正式数据（会真的落盘）。
- `python3 -m http.server` 没有 `/api`，宝箱/弹幕/风铃都会失败，只能验界面与交互。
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
- 访客与动物台词、宝物和商店描述、表演、四季和页面说明集中在 `tree/garden-copy.mjs`，可按中文或程序 ID 搜索。改文案时保留 ID，并统一更新所有前端引用的 `garden-copy.mjs?v=`。宝箱分组名也由后端读取，发布分组名变更后要重启 ECS 的 `garden` 服务。

### 3.2 版本号与缓存（最容易踩）

**每个模块有自己的版本号，改哪个升哪个**，不是全站统一。

当前实际值（2026-12-06，改动前先 `grep` 确认）：

```
tree/index.html   style.css?v=3.19.0   garden.js?v=3.20.2
garden.js import  tree-art 3.0.0 · leaves 3.1.0 · animals 3.2.0 · sky 3.1.1
                  fx 3.1.0 · fireworks 3.6.0 · shared-garden 3.4.2 · barrage 3.4.3
                  chime-art 2.9.1 · feed 3.3.0 · character-limit 3.0.3
                  treasure 3.15.1 · item-effects 1.7.0 · visitors 1.3.1
                  shasha-performance 1.3.1 · debug 3.4.0 · seasons 1.0.0
```

规矩：

1. 改了 `tree/x.js` → 把**所有 import 它的地方**的 `?v=` 一起升（`grep -rn "x.js?v=" tree/`）。
2. 改了 `style.css` → 升 `tree/index.html` 里的 `style.css?v=`。
3. 改了 `garden.js` → 升 `tree/index.html` 里的 `garden.js?v=`。
4. 一次功能改动通常同时升「发布号」（`style.css` + `garden.js`）和一个模块号，提交信息里写 `(v3.8.0)`。

`shared-garden.js` 被 `garden.js`、`barrage.js`、`treasure.js` 三处 import，**版本号必须一致**（当前都是 3.4.2）——曾经写成三个不同版本，浏览器就把同一个文件下了三份。改它时要三处一起升。

⚠️ `tree/index.html` 的 `#version-badge` 只在调试面板打开时显示，需随发布号手动更新。判断线上版本时以 `index.html` 的 `?v=` 为准。

### 3.3 数据流与同步

- **进入页面只发一个请求**：宝箱的首次同步（`POST /api/garden/treasure`，`action: "sync"` + `withFeed: true`）顺带带回庭院快照 + 最新 50 条弹幕 + `serverTime`。省一次往返，也少一次冷启动。**不轮询**（`feed.js` 顶部的注释写明了原因）。
- 写操作（挂风铃、发弹幕、挖宝、买卖）的响应里**带最新快照**，前端直接拿来更新，不额外请求。
- 重新拉取的时机：`visibilitychange`（切回页面）、`online`（网络恢复）；`feed.js` 内部有 **5 分钟**最小间隔（避免来回切标签就重拉一遍），失败时按 30/60/120/240 秒退避。首屏数据没带回来时（老版本后端、断网）退回 `GET /api/garden?with=barrage` 兜底。
- 宝箱没有定时轮询：显式打开宝箱/道具栏会同步一次；`visibilitychange` / `focus` 只在弹窗开着时同步，且 5 分钟内最多一次；写操作返回最新状态。跨设备改动在「下次打开 / 切回 / 自己操作」时看到。版本冲突（`code: "conflict"`）会自动拿最新状态重试一次。
- 访客按整点排期，前后端共用 `tree/visitor-schedule.mjs`。页面用服务端时间校准本地计时，开场和退场无需请求。切回页面时按当前时段重新计算。
- 服务端在同步、查看记录或领取时补记最近 48 小时的来访，保留近期记录和所有未领取礼物。宝箱快照只带当前来访和待领摘要。访客记录通过宝箱接口的 `visits` 操作按时段游标分页。正式礼物以服务端核验为准，领取与入库使用同一次版本写入，调试访客不走领取接口。
- 宝物套装由宝箱接口返回。每套消耗各成员一件，按单件总价的两倍结算，在同一次版本写入中扣库存、加沙币。
- 麻将馆通过宝箱进入，只在打开牌桌和玩家操作时请求 `/api/garden/mahjong`。牌桌在宝箱存档内与沙币一起原子提交。前后端共用 `tree/mahjong-rules.mjs` 计分；牌堆、凭证和结算账本只存在私有存档。麻将未结算时使用服务器文件备份，走公开接口的导出脚本会提示先结算。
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

### 3.7 请求节奏（别加轮询）

后端是自建的 Node 进程（见 11），没有按调用次数或实例时长计费的问题，但**页面依旧坚持「不轮询、少请求」**——理由换成了省流量、省电、少一次冷启动：

1. **不要新增 `setInterval` 形式的后端请求**。要更新数据就用 `visibilitychange` / `focus` / `online` / 用户主动操作触发，并在 `feed.js` 里节流（当前 5 分钟）与失败退避（30 → 60 → 120 → 240 秒）。
2. **一次拿全**：进页面只发一个 `treasure sync`（带 `withFeed`），把庭院 + 弹幕 + 最新宝箱一起带回来；写操作的响应里也带最新快照，前端直接复用，不额外请求。
3. 本地 UI 刷新（树、剩余次数、火堆状态）只重绘 DOM，不顺手发请求。
4. **POST 用 `Content-Type: text/plain;charset=UTF-8` 提交 JSON**。同源请求本来就不触发预检，这里只是沿用旧约定；后端 `isJson()` 两种 Content-Type 都收。

> 历史：CloudBase 时代云函数按实例存活时长计费，这些限制是硬成本约束（实测 36% 的调用是 CORS 预检，PostgreSQL 每 5 分钟点亮一个计费窗口）。后端迁到 ECS 后成本问题消失，请求节奏作为既有设计保留。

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
6. 静态资源由 `server.mjs` 直出，非 HTML 的 `Cache-Control` 是 `max-age=604800`；改文件必须升 `?v=`，否则老用户拿着旧缓存。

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
4. 后端 `treasure-state.js` 的 `loot` 加 `[id, 单价, 星级]`（决定掉落概率与售价）；前端 `treasure.js` 的 `LOOT` 加 `[id, 星级]`，在 `garden-copy.mjs` 的 `TREASURE_COPY` 同 ID 下填写 `name` 和 `caption`。**两边星级必须一致**。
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

前端回归建议：`--headless=new` 的 Chrome + CDP（`Runtime.evaluate` 量 `getBoundingClientRect`、`Page.captureScreenshot` 截图）。注意本机 sandbox 下必须加 `--no-sandbox --disable-gpu --disable-dev-shm-usage` 才能起来。

---

## 6. Git 约定

- 单分支 `main`，直接提交推送，没有 PR 流程。
- 提交信息前缀：`tree:`（后院功能/样式）、`docs:`（文档）、`chore:`（杂项）；功能类在末尾带版本号 `(v3.8.0)`。
- 版本 tag 只有一个 `tree-v3.0.0`，之后没再打；发版靠提交信息里的版本号。
- `.workbuddy/`、`node_modules/`、`dist/`、`data/`、`.env` 已写进 `.gitignore`；`.DS_Store` 没写进去，只是恰好没被 add，别提交它。

---

## 7. 排障

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `/api/*` 返回 404（HTML 内容） | 用的是 `python3 -m http.server`，它没有接口 | 用 `server/server.mjs` 起的端口访问 |
| `503` + 「庭院暂时无法保存或读取」 | 服务端抛错或进程没起来 | `systemctl status garden` + `journalctl -u garden -n 100 --no-pager` |
| 端口 80 / 443 打不开 | 域名未备案，境内节点的 80/443 被云厂商拦截 | 用 8080，见 11.4 |
| 前端改了但线上没变 | 服务器没拉代码 / 模块 `?v=` 没升 / 浏览器缓存 | 服务器 `git reset --hard FETCH_HEAD`；升版本号；硬刷新 |
| 后端改了但线上没变 | `server.mjs` 是**静态 import** handler，进程里是旧代码 | `systemctl restart garden`（静态文件才免重启） |
| 页面上出现两套样式 / 事件绑两次 | 同一模块被不同 `?v=` 引用，加载了两份 | `grep -rn "模块名.js?v=" tree/` 统一版本 |
| 宝箱数据「不同步」 | 数据文件被手工改坏 / 版本号不一致 | 看 `data/treasure.json` 的 `revision`，乐观锁冲突会回 409 |
| 中文输入到一半被截断 | 没处理输入法 composition | 输入限制一律走 `character-limit.js`，别自己监听 `input` 截断 |

日志：

```bash
journalctl -u garden -f              # 实时
journalctl -u garden -n 200 --no-pager
```

---

## 8. 已知问题

1. `#version-badge` 隐藏，文本随发布号手动更新（现 `v3.20.2`），没有代码自动写它。
2. `shared-garden.js` 被三处 import，版本号必须同步（现统一为 3.4.2）。
3. 宝箱全站共享、**没有鉴权**：任何访客打开页面都能挖、能卖、能花沙币。
4. 根站（地方史库）与 `tree/` 零共享代码，样式与变量各写各的，别互相套用。
5. `tree/` 依赖 `../feed/assets/shasha-happy.webp`，删 `feed/` 会让后院少一张图。

---

## 9. 协作者守则

1. **不提交** `.env`、任何 API Key 明文、`node_modules/`、`dist/`、`data/`（后三者在 `.gitignore` 里）。
2. 改 `tree/` 下模块 → 必须同步升所有引用处的 `?v=`，见 3.2。
3. 改 `edge-functions/` 里的 handler → ECS 上要 `systemctl restart garden` 才生效（`server.mjs` 静态 import）。
4. 改生产数据 → 先 `cp -r data/ data.bak/`，只动需要的 key。
5. 日常发布只发 ECS（见 11.4），不要顺手去发 EdgeOne。
6. 四个站点互不相干，改动前先确认自己在改哪一个。

---

## 10. EdgeOne Makers 部署（备用，不再跟发）

`edge-functions/` 是后院的**备用后端**：EdgeOne 边缘函数，和 ECS 上跑的是同一份代码（`server/` 直接 import 它们），接口路径、请求体、响应体完全一致。

前端**不再按 hostname 挑后端**，一律同源相对路径：

```js
fetch('/api/garden')   // 页面在哪个域名，就打哪个域名的 /api
```

- ECS（默认，见 11.4.1）：静态站与 `/api` 同一个 Node 进程
- EdgeOne（备用）：`garden.cssly.top`，停在 v3.20.1，不再跟发

### 10.1 线上地址与项目

| 项 | 值 |
| --- | --- |
| 访问地址 | `https://garden.cssly.top/tree/`（**旧镜像**，停在 v3.20.1；生产入口是 ECS，见 11.4.1） |
| 临时预览 | `https://shasha-garden-d9ssimkb.edgeone.dev`（3 小时票，见 10.1.1） |
| 项目名 | `shasha-garden` |
| 加速区域 | `overseas`（全球不含中国大陆，**免备案**） |
| Zone | `zone-3y9qjvn7cs4s`（makers-workspace，Free） |
| 账号 | 腾讯云（APPID `1258631190`） |

#### 10.1.1 默认域名不能长期访问（踩过的坑）

**部署成功 ≠ 能访问。** 默认域名 `.edgeone.dev` 只是临时预览通道：

- 必须带 `?eo_token=`，**3 小时过期**，过期后返回 `401 UNAUTHORIZED`
- 本项目选的 `overseas` 区域，官方规则是「非大陆网络可直接打开项目域名，**大陆网络一律 401**」
- 官方明确说**无法通过配置改成长期公开链接**，控制台的「预览」按钮只是重新发一张 3 小时的票

唯一解是**绑定自定义域名**：该区域绑自定义域名**不要求 ICP 备案**，绑完走自己的域名，没有 3 小时令牌，生产环境始终指向最新一次成功部署。

**验证时的注意**：部署后立刻 `curl` 拿到 200 是预览票还没过期，**不能当作「已可长期访问」的证据**。判断标准只有一个——用自己的域名在国内网络打开。

#### 10.1.2 自定义域名已绑定（2026-12-06）

| 项 | 值 |
| --- | --- |
| 访问地址 | `https://garden.cssly.top/tree/`（旧镜像；2026-12-06 起只有 ECS 跟发） |
| 域名注册 | 阿里云 HiChina，NS `dns19/dns20.hichina.com`（云解析） |
| CNAME | `garden` → `garden.cssly.top.pages.dnsoe4.com` |
| 归属权验证 | TXT `edgeonereclaim.garden.cssly.top`（阿里云云解析，**别删**，续期/重绑可能还要用） |
| 证书 | TrustAsia DV 免费证书，自动续签，`2027-03-05` 到期 |
| 强制 HTTPS | 已开启，HTTP 302 → HTTPS |

坑：EdgeOne 的「解析内容」是**相对域名前缀**（`edgeonereclaim.garden`），阿里云云解析的主机记录会自动补 `.cssly.top` 后缀，照着填即可。验证失败时看接口返回能直接定位——`VerifyDomainOwnership` 的 `Message` 里会写 expected / actual 两个值，比肉眼比对 TXT 值可靠（我第一次就是抄错了 3 个字符）。

根域名 `cssly.top` 与 `www` 仍是阿里云停放的 A 记录 `8.156.79.45`，没动。

#### 10.1.3 旧入口 yardcat.github.io/tree/ 已改为跳转

GitHub Pages 不支持 301，所以跳转写在 `tree/index.html` 的 `<head>` 最前面：

```js
if (location.hostname === 'yardcat.github.io') {
  location.replace('https://garden.cssly.top/tree/' + location.search + location.hash);
}
```

**关键坑：`tree/index.html` 同时是 GitHub Pages 的入口和 `scripts/build-edgeone.sh` 的构建源。**
曾经图省事把整个文件换成跳转页，结果下次部署 EdgeOne 会把 `dist/tree/index.html` 也变成跳转页——自己跳自己，正式站直接白屏。
所以跳转必须带 hostname 判断，页面本身要保留完整。

配套改动：删掉过一个指向独立后端域名的 `preconnect`（现在站点与 `/api` 同源，那个握手纯浪费）。
实测旧入口打开后只发跳转，对 `/api` 的请求数为 **0**。

### 10.2 目录与路由约定

`edge-functions/` 下**文件路径即 URL**，`_` 开头的目录不暴露为路由：

| 文件 | 路由 |
| --- | --- |
| `edge-functions/api/garden.js` | `/api/garden` |
| `edge-functions/api/garden/barrage.js` | `/api/garden/barrage` |
| `edge-functions/api/garden/treasure.js` | `/api/garden/treasure` |
| `edge-functions/api/garden/mahjong.js` | `/api/garden/mahjong` |
| `edge-functions/api/comments.js` | `/api/comments` |
| `edge-functions/_shared/*.js` | 不暴露（打包进上面四个） |

函数签名：`export default async function onRequest(context)`，`context` 为 `{ request, env, params }`，`request` 是标准 Web `Request`，返回标准 `Response`。

### 10.3 存储：KV 与 Blob 双通道

`_shared/kv.js` 的 `resolveKv(env)` 优先返回 `env.GARDEN_KV`，没有绑定则退回 `@edgeone/pages-blob`。

| | KV | Blob |
| --- | --- | --- |
| 开通 | 控制台申请 + 人工审批 | `getStore()` 首次调用自动创建 |
| 绑定 | 必须绑定，变量名 `GARDEN_KV` | 无需绑定 |
| 一致性 | 最终一致，跨节点最长 60 秒 | 支持 `consistency: 'strong'` |
| 当前状态 | 申请中（未通过） | **在用** |

**当前实际走 Blob。** 两者对外都只暴露 `get(key)` / `put(key, value)`，上层四个接口不感知底层。KV 审批通过后只需在控制台绑定 `GARDEN_KV` 即可自动切换，不用改代码。

数据只有两个 key：`treasure`（宝箱 revision + state）、`garden`（plantedAt + revision + chimes + archive + barrage）。评论是第三个 key `comments`。

### 10.4 构建与部署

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

### 10.5 已验证与未验证

已验证（**在预览票有效期内**）：静态站与全部静态资源 200、四个接口路由命中、`_shared` 未暴露、宝箱 sync/dig/sell/buy、乐观锁冲突返回 409、风铃挂载与归档、评论读写、12 个单测全通过（`node --test tests/edgeone-kv.test.mjs`）。

**当前状态**：ECS 是生产入口（见 11.4.1）；EdgeOne 这边自定义域名 `https://garden.cssly.top` 仍然可用，但代码停在 v3.20.1，不再跟发。默认域名预览票过期后国内一律 401（见 10.1.1），只剩调试价值。

未验证 / 已知偏差：

- **自定义域名未绑**，国内访问质量因此未测。
- **未备案域名在微信内可能被拦截**，这条没有实测过。
- **Blob 强一致读比静态文件慢约 0.25 秒**（热态 API ~1.05s，静态 ~0.8s，其中网络基线约 0.8s）。
- **数据是两份**：EdgeOne 的 Blob 与 ECS 的 `data/` 各自独立，切域名前必须选定保留哪份，否则两边各走各的。

### 10.6 迁移数据的手法（历史记录）

EdgeOne 的 KV 命名空间创建与写入当时都不能走 CLI（凭证权限被 CAM 限制），做法是临时加一个 `edge-functions/api/admin/seed.js`（带 `x-seed-token` 头），部署后 POST 灌数据，**灌完立刻删除并重新部署**。不要把这个接口留在仓库里。现在数据以 ECS 的 `data/` 为准，这段只作历史参考。


---

## 11. 自建服务器（Node + JSON 文件）

`server/` 是第三种后端形态：一个 Node 进程同时托管静态站和 `/api/*`，**业务逻辑一行没重写**，直接复用 `edge-functions/` 里的四个 handler。

### 11.1 为什么可以复用

四个 handler 的签名是 `onRequest({ request, env, params })`，`request` 是 Web 标准 `Request`，返回 Web 标准 `Response`。Node 18+ 原生支持这两个类，所以 `server/server.mjs` 只做两件事：

1. 把 `http.IncomingMessage` 转成 `Request`（读 body 成 Buffer，最大 8KB，直接一次读完）
2. 把 `Response` 写回 `ServerResponse`

存储靠注入：`env = { GARDEN_KV: createFileKv(DATA_DIR) }`，`resolveKv()` 看到 `env.GARDEN_KV` 就返回它，`@edgeone/pages-blob` 根本不会被 import（`_shared/kv.js` 里是动态 import）。

### 11.2 存储为什么用 JSON 文件而不是数据库

全部状态只有 3 个 key：

| 文件 | 内容 |
| --- | --- |
| `data/treasure.json` | `{revision, state}`，宝箱全部状态 |
| `data/garden.json` | `{plantedAt, revision, chimes, archive, barrage}` |
| `data/comments.json` | 评论数组 |

两个用户、低频写，SQLite 的索引和事务没有收益，反而多一层依赖。`server/file-kv.js` 先写 `.tmp`，再用原子 rename 替换原文件，落盘后才更新内存缓存。读取失败会返回错误，只有文件不存在才初始化。

备份就是 `cp -r data/ data.bak/`。

同一个 key 的读、改、写由 `updateKv` 串行执行。宝箱在这个队列里比较 revision，冲突返回 409。队列覆盖生产 ECS 的单进程，备用 EdgeOne 的不同实例之间仍没有原子比较写入。

### 11.3 静态资源只暴露站点内容

`server.mjs` 里有一份白名单，只有 `/`、`/index.html`、`/tree/`、`/feed/`、`/fireworks/`、`/assets/` 可访问。

`/AGENTS.md`、`/server/`、`/edge-functions/`、`/tests/`、`/data/` 一律 404。**不要为了图省事把白名单放开**，否则接口实现和运维细节会直接暴露在公网。

### 11.4 部署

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

### 11.4.1 已部署实例（阿里云 ECS）

2026-12-06 部署完成，这是目前**唯一一份能跑在境内节点上的后端**。

| 项 | 值 |
| --- | --- |
| 实例 | `cssly` / `i-2vc8m53xcit4cbh809xl` |
| 地域 | 西南1（成都） |
| 公网 IP | `8.156.79.45`（`cssly.top` 与 `www` 的 A 记录也是它，见 10.1.2） |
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

### 11.4.2 调试实例（garden-test）

第二份后端进程，专门给调试用：**独立端口、独立代码目录、独立数据目录**，随便挖宝买东西都不会污染线上存档。

| 项 | 值 |
| --- | --- |
| 端口 | `8081` |
| 代码 | `/opt/garden-test`（独立 `git clone`，可以随便 rsync 本地未提交的改动） |
| 数据 | `/opt/garden-test/data/`（首次从 `/opt/garden/data` 复制，之后各走各的） |
| 服务 | systemd `garden-test`（`server/garden-test.service`，已 enable） |
| 访问 | `ssh -N -L 8081:127.0.0.1:8081 root@8.156.79.45` → 打开 `http://127.0.0.1:8081/tree/` |

**为什么走 SSH 隧道**：安全组只放行了 8080，8081 从公网不可达。这样调试环境天然不对外暴露；要直连也行，控制台给安全组加一条 TCP 8081 即可。

把本地未提交的改动推上去试（这是在真实网络里验的最快路径）：

```bash
rsync -az --delete \
  --exclude .git --exclude data --exclude data-dev \
  --exclude node_modules --exclude dist \
  ./ root@8.156.79.45:/opt/garden-test/

ssh root@8.156.79.45 'systemctl restart garden-test'
```

`--delete` 不会删掉被 `--exclude` 的 `data/`（rsync 的排除项同样免删），测试存档不会丢。

重置测试数据回拷贝时的状态：

```bash
ssh root@8.156.79.45 'rm -rf /opt/garden-test/data && \
  cp -a /opt/garden/data /opt/garden-test/data && systemctl restart garden-test'
```

日志与启停：

```bash
ssh root@8.156.79.45 'journalctl -u garden-test -f'
ssh root@8.156.79.45 'systemctl stop|start|restart garden-test'
```

⚠️ `/etc/cron.d/garden-backup` 只备份 `/opt/garden/data`，不含测试数据——测试存档本来就不需要留。

### 11.5 数据迁移

从任意一份线上部署导出，转成 `data/*.json`：

```bash
node scripts/export-live.mjs                 # 默认拉 https://garden.cssly.top
node scripts/export-live.mjs https://example.com --out data
```

它直接打线上两个接口（`treasure sync` 带 `withFeed` + `comments`），把返回的扁平结构转成 `data/*.json`。**比走存储 SDK 稳**：接口返回的就是服务器启动时要读的结构，不存在字段对不上。

脚本会打印摘要（沙币、挖掘次数、物品数、风铃、弹幕），**迁移前后对一遍**，数字不对就别切。

⚠️ 导出后到切换前，源站上如果还有人玩，数据会变。切之前重新导一次。

⚠️ **现在有两份独立数据**：EdgeOne Blob（`garden.cssly.top`）和 ECS（`/opt/garden/data`）。切域名前必须选定保留哪份，否则两边各走各的。

### 11.6 测试

```bash
node --test tests/server.test.mjs      # 15 个用例，含真实进程 + HTTP 端到端
node --test tests/edgeone-kv.test.mjs  # 12 个用例，测 handler 逻辑
```

`server.test.mjs` 会起真实子进程、用 `fetch` 打 HTTP，覆盖静态文件、gzip、目录穿越、源码不外泄、四个接口读写与乐观锁、数据落盘。

### 11.7 与 EdgeOne 的关系

| | EdgeOne（备用） | 自建（ECS，默认） |
| --- | --- | --- |
| 入口 | `edge-functions/` | `server/` + 复用 edge-functions |
| 存储 | KV / Blob | JSON 文件 |
| 节点 | 新加坡 | 成都 |
| 状态 | 停在 v3.20.1，不再跟发 | **默认发布目标**，等域名/备案 |

前端只有一个事实：请求走同源 `/api`。

```js
fetch('/api/garden')
```

所以**后端换形态不用改前端**：用 IP、自己的域名还是别的域名打开，都自动打当前域名的 `/api`。
