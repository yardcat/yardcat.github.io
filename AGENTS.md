# AGENTS.md

给在这个仓库里干活的 AI / 人类协作者看。先读第 1–2 节搞清楚**这是什么、怎么跑**，再按需跳到前端（3–6）、排障（7）、已知问题（8）、后端（10–11）。

只有我说发布时, 才进行测试
每次修改过后，都要说明改动点

阿里云skill ： https://skills.aliyun.com/skills/alibabacloud-workbench-cli

---

## 1. 仓库全貌

这个仓库同时托管了**四套互不相干的静态站点**，后院后端由自建 Node 服务提供。改哪一块，别碰其它块。

| 路径 | 是什么 | 入口 | 有无后端 |
| --- | --- | --- | --- |
| `index.html` + `assets/` | **成都市地方史资源库**，单文件应用（HTML 内联全部 CSS/JS，162 KB），检索数据 8.2 MB | `/index.html` | 无，纯本地检索 |
| `tree/` | **沙沙的后院**，本仓库的主力项目：银杏树、风铃、弹幕、挖宝宝箱、小卖部、动物 | **发布到 ECS** `http://8.156.79.45:8080/tree/`（见 11.4.1）；调试实例 8081（见 11.4.2） | 有，见 `server/` |
| `feed/` | **哄沙沙吃饭 · 投喂大作战**，独立小游戏页 | `/feed/index.html` | 无 |
| `fireworks/` | **夜空烟花 · 沙沙我爱你**，独立烟花页 | `/fireworks/index.html` | 无 |

补充关系：

- `tree/` 里引用了一张 `../feed/assets/shasha-happy.webp`（沙沙形象），**跨目录依赖**，别随手删 `feed/assets/`。
- 四个页面之间**没有任何链接跳转**，各自独立访问。
- `GitHub-Pages部署说明.md` 是根站（地方史库）的发布说明，与 `tree/` 无关。

---

## 2. 技术栈与运行方式

- **零构建**：静态站没有 `package.json`、没有打包器、没有 lint/format 配置，改完文件就是最终产物。
- **原生 ESM**：`tree/` 用 `<script type="module">` + 相对路径 `import`，靠 `?v=` 做缓存失效（见 3.2）。
- **零运行时依赖**：`server/` 只用 Node 内置模块。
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

### 服务器数据管理

随发布安装新版 `server/garden.service` 并重启后，Windows 双击 `scripts/open-garden-admin.cmd`，macOS / Linux 在终端运行 `./scripts/open-garden-admin.sh`。启动器用现有 OpenSSH 密钥连接 ECS，在本机回环地址建立临时隧道，确认目标使用 `/opt/garden/data` 后打开浏览器。关闭启动窗口或按 Ctrl+C 断开。启动器沿用已记录的 SSH 主机密钥。

ECS 的管理页面和接口由 `garden` 进程通过私有 Unix 套接字 `/run/garden-admin/admin.sock` 提供，目录只允许服务用户访问。管理入口沿用 SSH 端口，游戏的 HTTP 端口不提供管理路由。

可编辑弹幕、评论留言、已结算麻将记录、榜单、风铃文字和沙币余额。后院和独立麻将的对局一起显示，进行中的牌局只读。结算记录和对应榜单的分数及留言在一次写入中同步。每次修改前会在数据目录的 `.admin-backups/` 保留原始 JSON。

「小院展示」可编辑日常横幅、圣诞横幅、浏览器标题、风铃和宝箱的空状态提示、小卖部说明。留空保存可恢复该项默认文案。设置随庭院快照返回，保存后刷新小院即可看到，离线时沿用最近缓存或页面默认值。

---

## 3. 前端工程约定（tree/）

### 3.1 模块装配

`garden.js` 是唯一入口，负责查 DOM、装配各模块、绑定事件；其它文件都是 `createXxx(...)` 工厂或纯函数，需要 DOM 元素时由入口传进来。

| 模块 | 职责 |
| --- | --- |
| `tree-art.js` | 银杏树绘制（canvas）、树形坐标、叶片配色，导出 `VIEW` / `branchPositions` |
| `leaves.js` | 落叶层：按生长阶段飘落、堆在地面 |
| `animals.js` | 院里的小动物：猫、狗、鸟，含 `cheer(kind)` 逗狗 |
| `ground-depth.js` | 用小院内的落地 Y 坐标统一排列地面物件和角色 |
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
| `shasha-art.js` | 沙沙原造型与换装素材的路径和装扮 ID 映射 |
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

当前仓库版本（改动前用 `rg "\?v=" tree/index.html tree/garden.js` 确认）：

```
tree/index.html   style.css?v=3.35.1   garden.js?v=3.35.3
garden.js import  tree-art 3.1.0 · leaves 3.1.2 · animals 3.2.9 · sky 3.1.2
                  fx 3.1.1 · fireworks 3.6.0 · shared-garden 3.5.1 · barrage 3.4.6
                  chime-art 2.9.3 · feed 3.3.0 · character-limit 3.0.3
                  treasure 3.22.2 · item-effects 1.9.1 · visitors 1.7.2
                  shasha-performance 1.3.10 · debug 3.4.1 · seasons 1.0.4
                  garden-copy 1.3.0 · river 1.0.1 · railway 1.0.0 · mahjong 3.6.3
```

规矩：

1. 改了 `tree/x.js` → 把**所有 import 它的地方**的 `?v=` 一起升（`grep -rn "x.js?v=" tree/ majiang/`）。
2. 改了 `style.css` → 升 `tree/index.html` 和 `majiang/index.html` 里的 `style.css?v=`。
3. 改了 `garden.js` → 升 `tree/index.html` 里的 `garden.js?v=`。
4. 改了麻将相关模块（`style.css`、`mahjong.js`、`mahjong-view.js`）或发布时，必须同步更新 `majiang/index.html` 的 `?v=`，确保 `/majiang` 与 `/tree/` 一致生效。
5. 一次功能改动通常同时升「发布号」（`style.css` + `garden.js`）和一个模块号，提交信息里写 `(v3.8.0)`。

`shared-garden.js` 被 `garden.js`、`barrage.js`、`treasure.js`、`mahjong.js` 引用，**版本号必须一致**（当前都是 3.5.1），避免浏览器重复加载同一模块。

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
- 宠物和沙沙衣柜的已购皮肤与当前穿搭保存在共享宝箱的 `wardrobe`，购买扣款与首次穿上在同一次写入中完成。沙沙换装同时用于散步、互动、表演、火锅、消消乐和柳随风告别画面。
- 菜圃水果按品种永久解锁，旧存档已种下的草莓和已有库存不受影响。`tree/farm-rules.mjs` 统一定义种植、出售与食用数值。沙沙饭店用沙沙采集的树果、农场作物和牧场的蛋、奶、松露及鲜肉做菜，成品、评价、结算进度与近期结账记录存于 `growth.kitchen`。`tree/kitchen-rules.mjs` 按服务端校准的北京时间推算来客，00:00、02:00、04:00、06:00 各来一桌，08:00 至 23:30 每半小时来一桌。上菜记好评，等满 12 小时未上齐菜记一次差评并离店。初始 5 星，评分按好评率乘 5 计算。宝箱同步或操作时补结差评，每条扣 30 沙币，最低扣到 0，不轮询、不定时写档。烹饪扣料、整桌结账沿用宝箱 `farm` 操作和版本锁。
- 牧场最多养 8 只动物。新领养和每次收取后都需喂食，一餐产一份。优先用小麦，每缺一份花 12 沙币。单只喂食和一键喂食共用 `farm-rules.mjs` 的 `feedCost`，服务端核对用量。待喂时 `fed: false`、`readyAt: null`，旧档未喂食的倒计时首次同步时冻结为 `remainingMs`，已完成的产物可直接收取。投喂机一次购买，`farm.feeder.wheat` 单独存放装入的小麦。补粮、领养、收取时随原操作投喂，粮尽不自动花钱。动物出栏时先收取已完成产物，再按 `MEAT_YIELD` 入库鲜肉并移除个体。旧牦牛、羊驼及对应库存、解锁进度分别转为白鹅、小猪及其产物。
- 四季按北京时间零点轮换，2026-12-05 为冬天，依次进入春、夏、秋。调试切换只影响当前页面。
- 首帧用 `localStorage` 里的旧快照先画，避免白屏（`garden-feed:v1`，7 天 TTL）。

### 3.4 样式

- 设计变量集中在 `tree/style.css` 顶部 `:root`：米白 `#f4f1ea`、纸色 `--paper`、墨绿 `--ink`、金 `--gold`、衬线 `--serif`。
- 排版以 `clamp()` 做流体字号，不写死 px 断点字号。
- 响应式断点：`500`、`800`（配合 `(pointer: coarse)` 的 `950`）、`480`、`360`。
- `prefers-reduced-motion: reduce` 有两处：关掉眨眼/装饰动画，JS 侧（`fx.js` / `fireworks.js` / `garden.js`）也各自判断。
- 地面物件统一放在 `#scene-depth` 下，新增静物加 `.garden-prop`，默认按底边 Y 坐标自动排序，越靠下越靠前。图片底部有留白时用 `data-ground="0.94"` 标出落点占图高的比例。有名牌等附属内容时，可在实际立绘上加 `data-foot`。移动角色在更新位置时调用 `groundDepth.place`，传入相对小院顶部的落地 Y 像素值。不要给地面物件写固定 `z-index`，也不要用独立层级的容器隔开需要相互遮挡的物件。风铃、飞鸟、提示和弹窗独立分层。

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
| 沙沙换装 | 每套按动作分别存 WebP，走路、唱歌和跳舞使用六帧横向图集 | `tree/shasha-outfits/` |
| 沙沙形象 | WebP，`feed/assets/` 下 9 张表情 | `feed/assets/shasha-*.webp` |
| 菜品图集 | 每张 512×256，4×2 格，按 `KITCHEN_RECIPES` 顺序每 8 道一张 | `tree/kitchen-dishes.webp`、`tree/kitchen-extra.svg`、`tree/kitchen-ranch.svg` |
| 来客图集 | 672×480 WebP，7×4 格（每格 96×120），顺序对应 `GUESTS` | `tree/kitchen-guests.webp` |

新增沙沙装扮时，同时在 `server/_shared/treasure-state.js` 的 `skinShop` 和 `tree/shasha-art.js` 的装扮 ID 映射中登记；对应目录需提供 `walk`、`dance`、`sing`、`pet`、`mirror`、`idle`、`eating`、`happy`、`kiss` 和 `preview` 这十张 WebP。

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

后端测试集中在 `tests/`，都在 Node 上跑（不需要浏览器、不需要数据库）：

```bash
node --test tests/garden-api.test.mjs   # 内存 KV 下的 API 行为
node --test tests/server.test.mjs       # 真实进程与 HTTP 端到端
node --test tests/mahjong.test.mjs      # 麻将规则和接口
```

- 必须**逐个指定文件路径**：`node --test tests/` 会把 `tests` 当目录模块解析，直接 `MODULE_NOT_FOUND`。
- `garden-api` 将内存 KV 传给 API 处理函数，覆盖风铃挂载与归档、弹幕、宝箱 sync/dig/sell/buy、乐观锁冲突 409、评论读写。
- `server` 起真实子进程、用 `fetch` 打 HTTP，覆盖静态白名单、目录穿越、gzip、接口读写与数据落盘。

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

1. `#version-badge` 隐藏，文本随发布号手动更新（当前仓库为 `v3.35.3`），没有代码自动写它。
2. `shared-garden.js` 的四处引用须同步版本号（见 3.2）。
3. 宝箱全站共享、**没有鉴权**：任何访客打开页面都能挖、能卖、能花沙币。
4. 根站（地方史库）与 `tree/` 零共享代码，样式与变量各写各的，别互相套用。
5. `tree/` 依赖 `../feed/assets/shasha-happy.webp`，删 `feed/` 会让后院少一张图。

---

## 9. 协作者守则

1. **不提交** `.env`、任何 API Key 明文、`node_modules/`、`dist/`、`data/`（后三者在 `.gitignore` 里）。
2. 改 `tree/` 下模块 → 必须同步升所有引用处的 `?v=`，见 3.2。
3. 改 `server/` 下的后端模块 → ECS 上要 `systemctl restart garden` 才生效（`server.mjs` 静态 import）。
4. 改生产数据 → 先 `cp -r data/ data.bak/`，只动需要的 key。
5. 后院发布到 ECS（见 11.4）。
6. 四个站点互不相干，改动前先确认自己在改哪一个。

---

## 10. 后院入口与 API

生产入口为 `http://8.156.79.45:8080/tree/`。GitHub Pages 的旧入口 `yardcat.github.io/tree/` 按主机名跳转到生产入口，并保留查询参数和片段。页面请求同源的 `/api`。

| URL | 处理模块 |
| --- | --- |
| `/api/garden` | `server/api/garden.js` |
| `/api/garden/barrage` | `server/api/garden/barrage.js` |
| `/api/garden/treasure` | `server/api/garden/treasure.js` |
| `/api/garden/mahjong` | `server/api/garden/mahjong.js` |
| `/api/comments` | `server/api/comments.js` |

---

## 11. 自建服务器（Node + JSON 文件）

`server/` 用一个 Node 进程托管静态站和同源的 `/api/*`。

### 11.1 请求处理

API 处理函数的签名是 `onRequest({ request, kv })`，`request` 是 Web 标准 `Request`，返回 Web 标准 `Response`。Node 18+ 原生支持这两个类。`server/server.mjs` 负责转换 HTTP 请求和响应：

1. 把 `http.IncomingMessage` 转成 `Request`（读 body 成 Buffer，最大 8KB，直接一次读完）
2. 把 `Response` 写回 `ServerResponse`

`server.mjs` 用 `createFileKv(DATA_DIR)` 创建文件存储实例，并传给各 API 处理函数。

### 11.2 存储为什么用 JSON 文件而不是数据库

后院的主要存档如下：

| 文件 | 内容 |
| --- | --- |
| `data/treasure.json` | `{revision, state}`，宝箱全部状态 |
| `data/garden.json` | `{plantedAt, revision, chimes, archive, barrage}` |
| `data/garden-display.json` | 后台自定义的展示文案，缺省字段沿用页面默认文案 |
| `data/comments.json` | 评论数组 |

两个用户、低频写，SQLite 的索引和事务没有收益，反而多一层依赖。`server/file-kv.js` 先写 `.tmp`，再用原子 rename 替换原文件，落盘后才更新内存缓存。读取失败会返回错误，只有文件不存在才初始化。

备份就是 `cp -r data/ data.bak/`。

同一个 key 的读、改、写由 `updateKv` 串行执行。宝箱在这个队列里比较 revision，冲突返回 409。生产 ECS 的单进程共用这一个队列。

### 11.3 静态资源只暴露站点内容

`server.mjs` 里有一份白名单，只有 `/`、`/index.html`、`/tree/`、`/feed/`、`/fireworks/`、`/assets/` 可访问。

`/AGENTS.md`、`/server/`、`/tests/`、`/data/` 一律 404。**不要为了图省事把白名单放开**，否则接口实现和运维细节会直接暴露在公网。

### 11.4 部署

后院发布到 ECS，服务器从 GitHub 拉取代码：

```bash
# 本地：提交并推送（服务器从 GitHub 拉）
git add -A && git commit -m "..." && git push origin main

# 服务器：拉取（免密 SSH 已配好）
ssh root@8.156.79.45 'cd /opt/garden && git fetch --depth 1 origin main && git reset --hard FETCH_HEAD'
```

静态文件更新后立即生效。以下改动拉取后**必须** `systemctl restart garden`，否则进程内存里还是旧模块：

- 任何 `server/` 下的文件；
- `tree/mahjong-rules.mjs`、`tree/mahjong-engine.mjs` —— 它们被 `server/_shared/mahjong-state.js` 静态 import，结算重放用的是进程里的那一份。

2026-12-10 的事故就是漏了这一步：服务端还按旧的目标分/锦囊上限重放，浏览器已用新规则打完，结算与放弃全部返回「牌局记录有误，无法结算」。静态资源改了不用重启，**被后端 import 的 `tree/*.mjs` 改了必须重启**。

发布后自检：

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
| 备案 | `沪ICP备2026070595号-1`（2026-12-18 备案通过）；所有对外页面底部展示备案号并链接 `https://beian.miit.gov.cn/`，新增页面时照抄该页脚 |

**为什么用 8080 而不是 80**：域名未备案，境内节点的 80/443 会被拦截。IP 直连 + 非标端口不受影响，实测首字节 **29ms**。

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
node scripts/export-live.mjs                 # 默认从生产 ECS 导出
node scripts/export-live.mjs https://example.com --out data
```

它直接打线上两个接口（`treasure sync` 带 `withFeed` + `comments`），把返回的扁平结构转成 `data/*.json`。**比走存储 SDK 稳**：接口返回的就是服务器启动时要读的结构，不存在字段对不上。

脚本会打印摘要（沙币、挖掘次数、物品数、风铃、弹幕），**迁移前后对一遍**，数字不对就别切。

⚠️ 导出后到切换前，源站上如果还有人玩，数据会变。切之前重新导一次。

### 11.6 测试

```bash
node --test tests/server.test.mjs
node --test tests/garden-api.test.mjs
node --test tests/mahjong.test.mjs
```

`server.test.mjs` 会起真实子进程、用 `fetch` 打 HTTP，覆盖静态文件、gzip、目录穿越、源码不外泄、接口读写与乐观锁、数据落盘。
