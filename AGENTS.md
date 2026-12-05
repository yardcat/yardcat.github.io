# AGENTS.md

给在这个仓库里干活的 AI / 人类协作者看。这里只讲**云端怎么连、怎么部署、数据库怎么建和改**；前端视觉与交互细节直接读 `tree/` 下的代码。

---

## 1. 架构

```
GitHub Pages（纯静态，无构建）
  ├─ index.html / assets/       站点首页
  └─ tree/                      沙沙的银杏后院
        │  fetch（Origin 白名单校验）
        ▼
CloudBase 云函数 api            CBF 运行时，Nodejs24.11，单函数按路径分发
        │  PostgREST 风格 HTTP + Bearer API Key
        ▼
CloudBase PostgreSQL            garden / garden_chimes / garden_barrage / garden_treasure / comments
```

- 前端没有打包步骤，改完直接 push。
- 后端只有 `cloudbase/functions/api` 一个函数，路由表写在 `index.js`。
- `worker/` 和 `migrations/` 是 Cloudflare Worker + D1 时代的遗留物，**不要再改**，也不要拿 `migrations/*.sql` 去 PG 执行（那是 SQLite 语法）。
- `tests/garden-v3.test.mjs` 测的是遗留 worker，跟 CloudBase 函数无关。

---

## 2. 连接信息（唯一真相）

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

## 3. 首次搭建（从零到能跑）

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
# 期望 200；503 说明 Key 或网关有问题，见第 7 节
```

第 7 步（换环境时才需要）：同步改三处 —— `cloudbaserc.json` 的 `envId`、`tree/shared-garden.js` 的 `CLOUDBASE_ORIGIN`、`cloudbase/.env` 里的 Key。

---

## 4. 日常部署

### 4.1 云函数

```bash
cd cloudbase
tcb deploy --yes              # 函数 + 网关路由，声明式，按 cloudbaserc.json 对齐
tcb deploy --only functions   # 只更新函数体（路由已存在时用，更快）
tcb deploy --dry-run          # 只看部署计划，不动线上
```

- **只有 `tcb deploy` 会按 `gateway.routes` 创建/更新网关路由**。单独 `tcb fn deploy api` 只更新函数代码，新环境上路由不存在 → 所有请求返回网关级 `404 INVALID_PATH`（`server: tcbgw`）。
- 改完函数**必须部署**才生效，本地改文件对线上零影响。

### 4.2 前端

```bash
git push origin main          # GitHub Pages 自动发布
```

CDN 有 **30–60 秒**延迟，刚 push 就验证大概率拿到旧 HTML，别急着判定失败。

### 4.3 版本号（硬规矩）

`tree/` 下任何 `.js` / `.css` 改动，都要把引用处的 `?v=` 一起升：

```bash
# 改完先看现有版本
grep -o 'style\.css?v=[0-9.]*\|garden\.js?v=[0-9.]*' tree/index.html
grep -n "?v=" tree/garden.js
```

规则：`tree/index.html` 里的 `style.css?v=` 和 `garden.js?v=`、以及 `garden.js` 里所有 `import './xxx.js?v='` 必须同版本。漏升 = 浏览器继续吃旧缓存，线上"改了没反应"。

### 4.4 只改数据

不需要部署，直接跑 SQL（见 5.4）。浏览器下次同步（加载页面、开宝箱、切回窗口）即可看到。

---

## 5. 数据库

### 5.1 表结构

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

### 5.2 迁移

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

### 5.3 设计要点（改之前先读）

- **`revision` 是前端轮询的"有没有变化"信号**，由触发器维护（浇水、挂/改/删风铃都会 +1）。不要手工改它去骗前端，除非确实改了数据。
- **风铃挂载**：`garden_chime_placement` 触发器自动分配最小空 slot，满了就归档最旧的；`garden_chime_lock` 用 `pg_advisory_xact_lock` 防并发抢同一 slot。函数侧不要自己算 slot。
- **宝箱乐观锁**：`PATCH /garden_treasure?owner=eq.<key>&revision=eq.<N>`，返回行数为 1 才算成功；否则回 `409` + `code: "conflict"`，前端拿最新状态自动重试一次。
- **RLS**：`garden_treasure` 开了行级安全，云函数用 service_role API Key 绕过。这个 Key 只能待在服务端，**绝不能出现在前端代码里**。
- **`garden` 的 `id = 1` 行不能删**，删了 `toSnapshot()` 直接抛错，整个庭院读不出来。

### 5.4 常用运维 SQL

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

### 5.5 备份与回滚

- 动生产数据前先 `SELECT` 一份存下来（`tcb db execute ... --json > backup.json`）。
- **结构变更一律新增 `0006_xxx.sql`**，不要改已经跑过的老迁移文件 —— 线上库不会重跑，改了只会让新老环境结构分叉。
- 回滚靠新迁移写反向语句（`DROP COLUMN IF EXISTS` 等），不要依赖"重跑旧文件"。

---

## 6. 接口约定

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/garden` | GET / POST | GET 取快照，`?with=barrage` 时同时返回弹幕 + `serverTime`；POST 处理 `hang` / `edit` / `remove` |
| `/api/garden/barrage` | GET / POST | 弹幕列表 / 发一条（按 id 幂等） |
| `/api/garden/treasure` | POST | 宝箱，`action` ∈ `sync` `dig` `sell` `buy` `use` `claim-visitor` |
| `/api/comments` | GET / POST | 留言 |

- 响应固定 `{ statusCode, headers, body: JSON 字符串 }`，`Cache-Control: no-store`。
- CORS：只有 `Origin === PAGES_ORIGIN` 才回 `Access-Control-Allow-Origin`，其它 Origin 直接 403（不是靠浏览器拦，是服务端拒）。
- **CBF 的坑**：Event 函数的 `event` 只是解析后的 JSON body，路径/方法/头都在 `context.httpContext`。`index.js#normalizeEvent` 负责还原成网关风格 event，改路由逻辑前先确认没绕过它。
- 网关路由必须带 `enablePathTransmission: true`，否则函数拿不到完整路径。

---

## 7. 排障

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 所有路径 `404 INVALID_PATH`，响应头 `server: tcbgw` | 网关 `/api` 路由没建 | `cd cloudbase && tcb deploy` |
| `503` + "庭院暂时无法保存或读取" | 函数抛错，多为 `CLOUDBASE_API_KEY` 缺失或 PG 网关不可达 | `tcb logs search -e <envId> --query '*' -t 1h --json` |
| `403` "请从庭院页面访问" | 请求 Origin 不在白名单（`http://localhost:8123` 这类本地调试也会被拒） | 临时把 `PAGES_ORIGIN` 改成调试地址后 deploy，或直接用无头浏览器对线上站点调试 |
| `InvalidParameterValue.EnvironmentSystemProtect` | 环境变量名用了 `TCB_ENV_ID`（平台保留） | 改用 `PG_ENV_ID` |
| `tcb deploy` / `tcb db execute` / `tcb env list` 报 `socket hang up` 或「请求超时」 | CLI 偶发网络问题 | 重试 1–3 次；持续失败再检查代理 |
| 前端改了但线上没变 | `?v=` 没升 / Pages CDN 未刷新 | 升版本号 + 等 60 秒，或带 `?cb=时间戳` 验证 |
| 宝箱数据"不同步" | 历史遗留：曾按设备 UUID 分行存储 | 现为 `owner='garden-shared'` 单行，确认表里没有其它 owner 的行还在被读写 |

日志：

```bash
tcb logs search -e cssly-d1gmi4ctxa813545e --query '*' -t 1h --json
```

---

## 8. 协作者守则

1. **不提交** `cloudbase/.env`、任何 API Key 明文、`.cloudbase/`、`node_modules/`。
2. 改云函数 → 必须 `tcb deploy` 才算完成；只改本地文件等于没做。
3. 改 `tree/` 下模块 → 必须同步升 `?v=`。
4. 数据库结构变更 → 新开 `0006_xxx.sql`，不改历史迁移。
5. 改生产数据 → 先 `SELECT` 备份，只 `jsonb_set` / `||` 必要字段。
6. 不删 `garden` 的 `id = 1` 行。
7. `worker/`、`migrations/`、`tests/` 属遗留体系，除非明确要迁移回去，否则不动。
8. 前端代码里绝不出现 `CLOUDBASE_API_KEY`。
