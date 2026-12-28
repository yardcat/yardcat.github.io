# 群侠守关录

**群侠守关录 v1.5.0**　[翻阅图文版 PDF](./design.pdf) · [查看战斗界面原图](./battle.webp) · [游戏美术与提示词](./art-prompts.md)

域外朔夜军沿八条山道围住了雁回关。关内百姓正摸黑渡河，船夫只认山巅这一点火光。六派高手放下旧怨，轮流守在火边。你接过盟主令，要让最后一艘渡船也能看见回家的路。

单人武侠肉鸽防御。六派各出一位侠客，最多五人同时上阵，随机秘籍改变本局打法。守过三十波，天亮收兵。目标单局 15–20 分钟，可暂停、加速、续局。

> [图文设计稿](./design.pdf) 保留早期方案，当前实现以本文为准。游戏可通过仓库主服务的 `/legend/` 或本机启动器进入，榜单直接收录客户端结算的分数。

**客户端 v1.5.0** 增加六派逐帧出招和图鉴慢放，内置战斗与计分规则保持 v1.4.0。测试阶段只支持当前数据格式。

## 先体验第 12 波

macOS 可以双击 [start.command](./start.command)。也可以在仓库根目录执行下面的命令。需要 Node.js 18 或更新版本，浏览器会自动打开。

```sh
node legend/start.mjs
```

在大厅点 **「第 12 波演练」**。四名侠客分守四角，盟火剩 820 点。武当的绝学面板已经打开，预选「一剑归元」，尚未扣款。

先点北路的双剑标记。北路共 7 名弯刀兵，开场 5 人，第 9 秒和第 18 秒各来 1 人。关掉军情，点武当面板的「更换阵位」，试着把沈听澜从东北移到正北。北路有了正面火力，北、东两路的合招却都断了。点原位可以撤回试排，关闭换位面板后仍有 80 两和一次换位机会。

1. 选一式绝学并确认，或关掉面板，点队伍中的「招募」补第五人。
2. 点「继续迎战」，观察东北的铁面卫和北路的弯刀兵谁先靠近盟火。
3. 从右上角菜单选「重演本波」，换一种打法。演练固定使用设计稿的阵容与内置规则，不写入续局存档和榜单。

想从第一波进入完整流程，可在大厅选难度，点「开始守关」。第一人免费，点侠客后选北侧阵位再确认。首批只从北路来，适合观察正面火力与两翼合招。回到大厅后可续守。

### 本机配置与战绩

- **配置工坊**从大厅右上角进入，也可用 `node legend/start.mjs --admin` 直接打开。默认选第 12 波。「预览本波」使用正在编辑的草稿，可自选波次、难度、种子、阵容和绝学，以满盟火、无秘籍起步。保存后重新打开游戏，新局读取新配置。
- **共享榜**只显示当前规则下各难度的前 50 名。主服务和本机服务的数据相互独立。**浏览器榜**保存在当前浏览器，离线对局和自定义对局记在这里。两种演练都不计分上榜。
- **数据位置**为本目录下的 `config.json`、`.backups/` 和 `.local/legend-ranking.json`。没有覆盖配置时读 [rules.mjs](./rules.mjs)。存档和演练草稿保留在当前浏览器，续守请用相同地址和端口。
- **启动选项**包括 `--no-open` 与 `--port 8150`。默认游戏地址为 <http://127.0.0.1:8150/>，工坊在 <http://127.0.0.1:8150/admin.html>。端口占用时以终端输出为准。按 Ctrl+C 停止服务。

主服务仅开放游戏和榜单接口，管理工具只在本机服务中提供。若要准备新的正式规则，在「难度与计分」里指定新版本，选择「导出正式规则快照」。将确认后的 `official.json` 放入 `legend/` 随代码交付，服务进程下次启动时读取。没有快照时使用内置规则。

## 第十二波，这 80 两给谁？

![第十二波的雁回关。四派分守斜角，东北铁面卫逼近，武当正在选择三星剑法。](./battle.webp)

**东北只来了一人，北面却来了五个。** 铁面卫能挡掉四成伤害。武当沈听澜正对他，另外三人各守一角。盟火剩 820 点，手里只有 80 两，这一波还有一次换位。

| 此刻的选择 | 立刻得到什么 | 要承担什么 |
| --- | --- | --- |
| 花 80 两学「一剑归元」 | 优先打铁面卫，一剑 135 点，无视护甲 | 北、东两路的小兵要交给队友 |
| 花 80 两学「剑雨千峰」 | 六剑分攻，可同时支援北、东两路 | 同一个铁面卫最多吃两剑，正面只受 30 点伤害 |
| 花 60 两招第五人 | 在北面补一人，武当保留原招和两条路线 | 剩 20 两，至少还要再守三波才能突破 |

**图中只选中了剑法。** 点「确认突破」才扣钱。已飞出的三剑照常结算，下一次出手开始用新招。关掉面板可以改招新人。上面的伤害按二星每剑 25 点计算，未计秘籍和合招。

## 八个阵位，五个人怎么守？

每条山道正对一个阵位。侠客站定后自动迎敌，玩家负责看预告、排阵和临场救险。敌人径直奔向盟火，侠客不会阵亡，也不能靠身体堵路。

### 守正面，也照看左右

- **射界**覆盖正前方和相邻两路。正面打满伤害，邻路打七成。无特殊招式时，优先攻击射界内最先抵达烽台的敌人，同一时刻优先正面。
- **合招**需要一条路左右两侧的侠客，在 1.5 秒内用招式直接命中同一个敌人。两道金线合拢，对该路最靠前的三个敌人各造成 40 点无视护甲的伤害。每路独立冷却 4 秒，持续伤害和合招本身不能触发合招。
- **换位**在波前不限次数。战中每波可免费移动一人，或让两人互换一次，次数不累积。调位不刷新出招计时。点空位预览射界，点已占阵位预览互换，取消不扣次数。
- **试排**时，金色虚框标出即将上阵或移动的侠客，金线连接能夹击同一路的两翼。面板列出防守缺口和合招的变化。确认前可以反复换落点、点旗查看试排后的守军，存档只保留已确认的阵形。

### 一波里的四步

1. **听哨。** 点旗帜查看该路守军、出兵时刻和兵种，点顶部波次可看所有山道。同一时刻出兵算作一批，点兵种可查看气血、护甲和招式。首领招式默认展开。准备不限时。
2. **布阵。** 招人、换位、升星。选中侠客时，实线扇面标正面，虚线标邻路。能合招的山道出现双剑记号。点「迎战」才出兵。
3. **接敌。** 自动出招。途中可暂停招募、突破或换位。暂停时旗上显示余敌，包含在场敌人和待出兵的批次。转向、分身与援兵按实际方位计算，时刻表保留原定批次。普通敌人触火后扣一次耐久并离场。首领停在烽台前持续攻击，必须击败。
4. **收兵。** 最后一批敌人全部解决后发银两，逢指定波次选秘籍。盟火归零立即失败，即使同一刻击败首领也算失守。第 30 波结束且盟火尚存即通关。

**图中阵形**把少林和武当放在西北、东北，两人可以夹击北路。若把武当挪到正北，北路的正面伤害提高，但原来的夹击就断了，东路也只剩峨眉照看。

### 看懂战场上的招式

从大厅或战中菜单打开「门派图鉴」，选一位侠客即可观看出招。点「慢放」重播，点「下一帧」停下来逐帧细看。开启系统「减少动态效果」后，战场使用静态立绘，图鉴可手动播放。

每位侠客有八张独立姿势。第一帧为守势，第二至四帧起手，第五帧挥击或释放暗器，第六至八帧顺势收招。出手前只预判朝向，实际目标以攻击发生时为准。武当、唐门和峨眉的远程招式离手后仍有飞行时间。

- **盯住血条。** 血条旁的金色尖角表示一翼刚刚命中，另一翼还有机会接招。两道金光交成双剑时，金圈标出合招波及的敌人。血条下每个紫点代表一层毒，脚下的青绿圈表示减速。
- **看清援护。** 峨眉的莲花围住盟火时，「莲灯长明」的护盾还在。学「照水流光」后，花瓣沿粉色弧线飘向享受加速的邻位侠客。
- **留意换防。** 逐风使的蓝色虚影标出即将转往的山道。烽镝侯点名时，盯住倒计时圈，把侠客移到那一路的正面，出现「可拦截」后守到火矢落下。

## 六派各有两条绝学

侠客加入时一星。二星把招式的基础伤害提高 25%，三星在两个绝学中选一个，本局锁定。每位侠客保留原有攻击间隔，除非绝学明确改写招式。下表列一星数值。

| 门派与侠客 | 起手武学 | 绝学一 | 绝学二 |
| --- | --- | --- | --- |
| 少林 · 行岳 | **伏虎棍**　每 1.6 秒横扫同路前三人，各 24 点。 | **金钟护关**　每波拦下守区内前两名触火的小兵，免去这两次损失。 | **降魔震地**　每第三棍震击三路，命中者护甲失效 3 秒。 |
| 武当 · 沈听澜 | **三才剑**　每 1.5 秒向同一人发三剑，每剑 20 点。 | **剑雨千峰**　改发六剑，优先分散攻击，每人最多中两剑。 | **一剑归元**　三剑合一，伤害提高 80%，无视护甲，优先精英和首领。 |
| 唐门 · 唐疏影 | **青芒刺**　每 0.8 秒飞镖打 16 点。毒每秒 4 点，持续 4 秒，最多三层。 | **百花瘴**　带毒敌人倒下时，向同路最近三人各传一层毒。 | **断脉针**　第三层毒立即引爆，清空层数并造成 90 点无视护甲的伤害。 |
| 峨眉 · 叶知微 | **拂花指**　每 1.2 秒打 28 点。每波开始给盟火加 25 点护盾。 | **莲灯长明**　护盾增至 60 点。无漏敌过波，再修复 20 点盟火。 | **照水流光**　舍去自身提供的护盾，左右相邻阵位的侠客攻击间隔缩短 20%。 |
| 丐帮 · 陆九 | **拦路杖**　每 1.4 秒打 32 点，使目标减速 30%，持续 2 秒。 | **醉步回风**　每第三杖将该路前三名非首领敌人推回全程的 20%。 | **缠龙索**　减速扩至同路前三人，受影响者受到的直接伤害增加 25%。 |
| 赤霄门 · 燕红缨 | **回马枪**　每 1.8 秒直刺同路最多四人，各 30 点。 | **燎原势**　枪过留火 3 秒，踏入者每秒受 18 点伤害。同路火带只刷新。 | **破阵锋**　只刺最前一人，造成三倍伤害。若击败目标，立刻再刺一次，不能连锁。 |

**配合要靠站位。** 把峨眉放在正北，西北少林和东北武当都能吃到「照水流光」，北路仍能合招。换成丐帮和赤霄门守同一条路，推回去的敌人会再走一遍火带。

## 招募、银两与随机秘籍

### 银两只在本局流通

开局从随机三位侠客中免费选一位，另有 60 两。此后每波随机展示三位未入队的侠客，不足三位时全部展示。关窗再开不重抽。选定空位才扣钱，满五人停止招募。

| 动作 | 银两变化 | 生效时机 |
| --- | ---: | --- |
| 招募一星侠客 | −60 | 放到空位立即参战，不占换位次数 |
| 一星升二星 | −40 | 确认后从下次出招起增伤 |
| 二星突破三星 | −80 | 确认绝学后生效，不能退回重选 |
| 守住一波 | +20 | 准备下一波前到账 |
| 击败首领 | 额外 +30 | 与过波奖励一起发放 |

第 12 波开打前共得 `60 + 11 × 20 + 2 × 30 = 340` 两。加招三人、两人升二星，剩 `340 − 3 × 60 − 2 × 40 = 80` 两。第 30 波开打前最多拿到 790 两，五人全满要 840 两，最后仍得取舍。

### 每五波有两次奇遇

每组五波中的第 2、4 波结束时，从符合条件的秘籍中按权重抽三本不同的书，选一本。全局共选 12 次。每次至少有一本通用秘籍。专属秘籍只在相关侠客上阵后出现。每本最多两层，满层移出候选池。

| 秘籍 | 每层效果 | 适用阵容 |
| --- | --- | --- |
| 八阵图 | 合招冷却缩短 0.5 秒 | 通用，适合夹击 |
| 挑灯诀 | 每波开始时盟火获得 15 点护盾 | 通用，适合保火 |
| 回风步 | 每波第一次换位后，移动者下次直接伤害提高 40% | 通用，适合临场调位 |
| 借力篇 | 邻路伤害系数加 10 个百分点 | 通用，扩大两翼支援 |
| 破军策 | 对精英和首领的直接伤害提高 12% | 通用，适合集火 |
| 雁行谱 | 本波首次合招额外命中同路一人 | 通用，适合密集来敌 |
| 淬毒谱 | 每层毒每秒多造成 2 点伤害 | 唐门在场 |
| 听雨录 | 飞剑向同路另一人弹射一次，造成原伤害的 20% | 武当在场，二层为 40% |
| 燃灯经 | 过波时若护盾未破，修复 10 点盟火 | 峨眉在场 |

护盾先于盟火扣除，波末结算修复后清空，耐久不超过上限。奖励不足三本时用「添薪」补空位，选它立刻修复 30 点。局后清空武学、银两和秘籍，保留门派图鉴、最佳战绩与上局阵容。

**第 12 波的下一手。** 此前拿了八阵图、挑灯诀、回风步、淬毒谱。如果武当已学一剑归元，可以拿听雨录补一点清兵能力，也可以拿破军策继续专攻首领。

## 三十波，从试探到总攻

每五波一章。前三波引入新威胁，第四波让玩家试刚组成的阵形，第五波由首领压阵。左右和斜角都能进兵，预告给出确切方位。首次遇到新兵种时自动暂停一次，点标记可查看克制办法。

| 波次 | 来敌与节奏 | 首领的破阵手段 | 留给玩家的应对 |
| --- | --- | --- | --- |
| 01–05　探关 | 北路先来，再加东北，最后东西分兵 | **断旗校尉**每 6 秒给同路小兵加速 30%，持续 3 秒 | 调一人补另一边，或把两人错开夹击 |
| 06–10　疾袭 | 三路交替，快刀骑在第二批突进 | **逐风使**半血时转到对面山道，提前 3 秒亮旗 | 把唯一一次换位留给转向 |
| 11–15　铁阵 | 四面进兵，斜角夹入铁面卫 | **玄甲将**每 8 秒披甲 4 秒，减伤 60% | 破甲，或趁披甲间隙集火 |
| 16–20　焚关 | 六路轮攻，火弩手停在远端架弩 | **烽镝侯**每 7 秒点名一路，3 秒后射火矢，伤害 100 点 | 把侠客移到被点名的正面阵位便可拦下 |
| 21–25　迷阵 | 八路先后亮旗，鼓手掩护第二批突袭 | **双影客**半血分成两身，各继承四分之一满血，从相对两路逼近 | 两边都得有人守，击败两身才过关 |
| 26–30　破晓 | 八路同时开战，重甲和快刀骑交错 | **朔夜王**剩六成血时召铁面卫，三成血时从两翼召快刀骑 | 把破甲与清兵分给不同侠客，守到最后一艘船靠岸 |

### 先看谁会碰到火

| 兵种 | 基础生命 | 到达用时 | 触火损失与特性 |
| --- | ---: | ---: | --- |
| 弯刀兵 | 30 | 12 秒 | 45 点，成群出现 |
| 快刀骑 | 24 | 7 秒 | 60 点，开跑前有马蹄声和蹄印 |
| 铁面卫 | 180 | 15 秒 | 120 点，精英，护甲减伤 40% |
| 火弩手 | 42 | 14 秒 | 45 点，走到半途架弩 3 秒，射击另扣 40 点，随后继续前进 |
| 战鼓手 | 70 | 14 秒 | 60 点，同路其他敌人移动加快 20%，同类光环不叠加 |

普通波在约 18 秒内分批出兵。非首领生命取 `基础生命 × (1 + 0.04 × 已守波数) × 难度生命倍率`，四舍五入。六位首领的基础生命依次为 420、720、1100、1500、2100、2800，只乘难度倍率。首领走完全程需 22 秒，抵达后每 2 秒扣 100 点，免疫击退，减速效果减半。无人覆盖的山道在开战前标红并提示。

**第 12 波脚本。** 开场四条正路各来四名弯刀兵，北路多一名，东北另有铁面卫。第 9、18 秒四条正路各追加一人。整波共 25 名弯刀兵、1 名精英，清完首批仍显示下次来袭时间。

## 四档难度与英雄榜

四档共用同一套三十波剧本，开局都能选。提高难度会缩短救险时间，但不改变抽到哪派的概率。首次进入默认选「侠客」。

| 难度 | 盟火上限 | 敌方生命 | 移动速度 | 额外规则 |
| --- | ---: | ---: | ---: | --- |
| 初试 | 1200 | ×0.80 | ×0.90 | 每波可换位两次 |
| 侠客 | 1000 | ×1.00 | ×1.00 | 每波一次换位，来敌完整预告 |
| 宗师 | 900 | ×1.20 | ×1.10 | 每章第四波追加一名铁面卫 |
| 绝境 | 800 | ×1.40 | ×1.15 | 沿用宗师增援，首领波禁止战中换位 |

### 谁能上榜

**按难度分榜。** 大厅显示前五，展开看前五十和本局名次。每行显示名次、侠名、守住的波数、分数与剩余盟火，展开可看阵容、绝学和秘籍。统计单位是一局，重复提交同一局不重复上榜。服务端拒绝查询其他版本的榜单或提交其他版本的战绩。

- 每完整守住一波得 **10,000 分**。通关另加 `向下取整(5,000 × 剩余盟火 ÷ 盟火上限)`，不计护盾。
- 中途失守另加 `向下取整(5,000 × 本波已击败的剧本敌人数 ÷ 本波剧本敌人总数)`。漏掉的敌人、召唤物与分身不计击败，分裂首领两身都倒下才记一次。主动放弃不上榜。
- 同分先比有效战斗用时，短者在前。只累计模拟时间，暂停、准备和选择时间不计，倍速不改变排名。仍相同按服务端首次接收时间排序。

| 侠客榜示例 | 战果 | 计分 | 总分 |
| --- | --- | --- | ---: |
| 松间客 | 通关，盟火 820 / 1000 | 300,000 + 4,100 | 304,100 |
| 南渡 | 通关，盟火 640 / 1000 | 300,000 + 3,200 | 303,200 |
| 小满 | 第 12 波失守，击败 13 / 26 | 110,000 + 2,500 | 112,500 |

### 成绩怎么保存

浏览器本地生成局号和随机种子，结算时直接向 `/api/legend/leaderboard` 提交成绩和阵容摘要。服务端保存榜单、排序并按局号去重，不做防作弊，不接收操作日志。

离线开局或自定义配置只记浏览器榜。联网开局后断线，结算先存本机，恢复连接后用原局号补交。大厅一次读取四档难度的前五名，按需查阅详细战绩，不轮询。

## 从大厅到再战

**大厅**展示雁回关全景、难度、开始守关、继续上局、门派图鉴和英雄榜。点难度能看到四项实际差异。若已有存档，新开局前明确提示会覆盖上局。

### 玩家要看到什么

| 时刻 | 战场保留的信息 | 可执行的动作 |
| --- | --- | --- |
| 波前 | 八向兵种与数量、薄弱方向、下一位首领 | 招募、换阵、升星、查看秘籍、迎战 |
| 迎敌 | 盟火、波次、银两、精英血条和技能预警 | 1× / 2×、暂停、换位、开侠客面板 |
| 选人或突破 | 保留全场，突出选中阵位、花费和余额 | 点卡预览，确认后生效，退出不花钱 |
| 战后 | 通关或失守、最后三次受损、最高伤害和合招次数 | 查榜、查看阵容、同难度再战或回大厅 |

**横屏**左侧留四分之三给战场，右边平时展示阵容和下一批敌人。查看侠客时换成武学面板。**竖屏**将战场按方形重新排布，四边均留预告位置。队伍在下方排一行，突破面板从底部展开并暂停战斗。单手点选即可换位，无需拖拽。

**六盏渡灯。** 波次条上的六枚菱形各代表一艘船。每打退一位首领，对岸便响一声铜锣，点亮一盏灯。第 12 波时两盏已亮。最后一盏亮起，镜头越过烽火望向对岸，船夫隔河喊道「人都齐了，诸位也回家吧！」

### 小屏、键盘与中断

- 选中目标用金框和箭头同时标记，敌军用红旗与兵种轮廓识别。金色表示盟火和合招，青绿表示己方，朱红表示威胁。最低触控目标为 44 × 44 CSS 像素。
- 方向键选择阵位，回车确认，空格暂停或继续，Esc 逐层退出。减少动态效果时保留范围线、倒计时和合招标志，关闭震屏和闪烁。静音不影响读预警。
- 切到后台自动暂停。本机保存局号、规则版本和战场状态。大厅只提供当前规则下的续局与上局战报。续局使用当前加载的规则，还原阵容、血量、候选和飞行中的招式。
- 落地时仅游戏页对外开放，页脚沿用仓库备案链接。图中展示战斗视口，非战斗页保留完整导航及页脚。

## 配置工坊

沿用 [survival 的工坊布局](../survival/admin.html)、[引用校验与离线编辑方式](../survival/admin.js) 和 [本地配置服务](../survival/start.mjs)。在本机打开工坊，左栏选数据类别，中间编辑表单，右侧同步显示改动后的阵位、伤害或候选概率。保存前能直接定位引用错误。

### 用第 12 波演示一次改动

1. 选「波次编排」和「第 12 波」。右侧八方图显示北 7、东 6、南 6、西 6、东北 1。点东北可定位到铁面卫这一行。
2. 把铁面卫的出现时间从 0 秒改为 6 秒。右侧开场预览少一人，整波仍有 26 人。顶部标记「未保存」，切换分类不丢改动。
3. 点「预览本波」，选侠客难度、队伍和固定种子。预览读当前草稿，显示「本机演练」，不改正式存档，不参加英雄榜。
4. 确认后点「保存配置」。重新打开游戏后，新局按新时间出兵。工坊按配置内容区分本机存档和战绩，即使版本号相同，改过数值也需要另开新局。需要分享的方案可导出 JSON。

| 左栏分类 | 表单可改内容 | 预览或校验 |
| --- | --- | --- |
| 数值与节奏 | 阵位数、人数、起始银两、招募和升星费、换位次数 | 各波可用预算与满编成本 |
| 门派与侠客 | 名称、头像、基础伤害、间隔、目标、两条绝学 | 展开一至三星，比较单体与多目标伤害 |
| 秘籍池 | 效果、权重、前提、叠加上限 | 选择阵容，列出候选和首次抽取概率 |
| 敌军与首领 | 生命、速度、护甲、触火损失、阶段技能 | 抵达时间和技能时间线 |
| 波次编排 | 出现秒数、方位、兵种、批次、每路人数 | 八方分布、总人数、首领缺失提示 |
| 难度与计分 | 倍率、增援、计分权重、规则版本 | 代入样例战果重新计分，检查规则版本 |

顶部显示连接、改动和校验状态。支持 JSON 编辑、导入导出、保存和预览。导入只改草稿，恢复默认前确认并备份。离线可编辑、校验和导出，禁用保存。

导入和本机读取都直接校验原始 JSON。缺少阶段技能等必填字段时，工坊会提示具体错误。磁盘上的 `config.json` 无效时，可以在工坊点「恢复默认」，也可以保存一份通过校验的配置。两种操作都会先备份原文件。

## 配置样例与交付边界

**第 12 波的默认配置节选。** 每行的数量都按每路计算。方位按北、东北、东、东南、南、西南、西、西北排列。工坊里每一个输入都对应可导出的字段。

```json
{
  "wave": 12,
  "spawns": [
    { "at": 0,  "lanes": ["N","E","S","W"], "enemy": "raider", "each": 4 },
    { "at": 0,  "lanes": ["N"],             "enemy": "raider", "each": 1 },
    { "at": 0,  "lanes": ["NE"],            "enemy": "iron",   "each": 1 },
    { "at": 9,  "lanes": ["N","E","S","W"], "enemy": "raider", "each": 1 },
    { "at": 18, "lanes": ["N","E","S","W"], "enemy": "raider", "each": 1 }
  ]
}
```

### 什么情况会阻止保存

- 同类 ID 重复、引用不存在、进化缺一支、门派没有可用侠客，或招募池无法满足开局三选一。
- 波次断号、首领波缺首领、方位非法、生成数不是正整数、出兵时间为负、生命或攻击间隔不大于零。
- 全部通用秘籍权重为零、费用为负、同一阵位放入两人、规则版本与已保存的计分规则冲突。错误提示指向具体对象和输入框。

### 草稿怎样成为正式规则

| 范围 | 读取与写入约定 |
| --- | --- |
| 本地工坊 | `legend/start.mjs` 仅监听本机，`admin.html` 通过本地 `/api/config` 读取、保存和重置。先校验，再备份已有配置，写临时文件并原子替换 `config.json`。若另一个窗口已改动，保留草稿并提示冲突。 |
| 默认规则 | 缺少覆盖文件则读内置默认值。配置只允许声明已登记的效果及参数。客户端负责战斗和计分，计分或平衡变更产生新版本。 |
| 公开游戏 | 正式版只读经确认的规则快照。管理页、写配置接口、本地草稿和备份不进入公开白名单。单独保存的英雄榜按局号去重，只返回公开战绩。 |

### 首版范围

一座雁回关、六名侠客、十二条绝学、九本秘籍、五类常规敌军、六场首领战、四档难度、分榜和本地工坊。首轮试玩重点观察玩家能否看懂合招、是否愿意为第五名侠客推迟突破，以及哪个方向最容易漏敌。

<details>
<summary>美术附录 · 战场和六派头像的生成提示词</summary>

原画由内置 ImageGen 生成。战斗界面设计图 `legend/battle.webp` 在战场原画上独立排版中文和控件。图文版的门派图鉴按下方头像顺序排列。两份提示词保留于此，便于后续统一美术风格。

#### 雁回关战场

```text
Use case: stylized-concept
Asset type: text-free in-game battle illustration for an original Chinese wuxia roguelite defense game. Wide landscape canvas 3:2, premium finished gameplay scene with readable small units. No UI, titles or writing at all, we will lay out the HUD separately.
View: a very high overhead orthographic 3/4 perspective looking down onto ancient stone tiles of a spectacular mountain pass, no horizon, no sky. At exactly the center is a single small raised octagonal blue-grey carved stone dais inlaid with fine gold Bagua geometry. A beautiful bronze tripod brazier centered on it burns with a tall and brilliant amber-gold flame and little sparks. A thin broken ring of luminous golden circular inlay around the dais, warm firelight on stone. Empty flagstones so the action reads.
Four and only four distinct colorful allied martial artists seen in full figure defending the fire in a loose square, facing OUTWARDS, spaced apart with feet on the stone and clear shadows. Each hero is about 11-13 percent of image height, bold stylized proportions like hand-painted tactical RPG miniatures, long windblown sashes and hair, instantly readable. At 36% x 36% top left a bald muscular Shaolin monk in orange robes with a long bo staff swinging a crescent of golden light towards the northwest. At 64% x 36% top right a black-haired male swordsman wearing flowing white and turquoise robes, high black ponytail, launches THREE luminous flying jade swords towards the upper right with tapered cyan ink trails. At 36% x 65% lower left a female assassin in deep indigo-purple with a high ponytail and violet throwing darts firing down-left. At 64% x 65% lower right a female healer in long pale pink and ivory silk, dark hair bun, unfurls one curling pink petal ribbon towards the southeast. Heroes have NO labels beneath them.
A tense invasion from ALL sides. Groups of 3-5 smaller charcoal-black armored invaders with vermilion red scarves, red pennants and curved sabers, encroaching toward the heroes from the top, left, right, and bottom edges. At upper right one larger dark armored masked invader with a broad crimson cloak and a huge two handed sword. Keep the enemies clearly separated from the four heroes, on outer third. No blood. An open lane through the middle of each edge. At the outer corners only, beautiful tiny curved dark Chinese tiled eaves, windblown red banners with NO writing, lit lanterns, yellow ginkgo foliage, craggy stone walls, atmospheric sea of mist falling away from the mountain pass. Keep lower and upper 10% peripheral.
Art direction: high-end original illustration for a Chinese fantasy strategy game. Hand inked, painterly gouache with bold black line variation, flat cel-shaded graphic shapes, extraordinary fine hand-crafted details, gorgeously sculpted light and shadows, mineral-pigment textures, dark petrol teal and slate jade flagstones at dusk, brilliant gold and vermilion accents, very clear clean and crisp value hierarchy. Bold, readable, charming yet heroic, dynamic. Full bleed. No photorealism or 3D rendering. No text, no letters, no numbers, no logo, no calligraphy, no watermarks, no bars, no menus, no decorative border.
```

#### 六派侠客头像

```text
Use case: stylized-concept
Asset type: a set of six highly polished square character portraits for an original Chinese wuxia tactical RPG. A single full bleed landscape 3:2 canvas divided EXACTLY into a 3 column by 2 row flush regular grid, SIX equal size square tiles, no gutters or borders whatsoever. The six tiles meet edge to edge at exactly one third and two thirds width and at half height. Each tile contains a different head and shoulders character portrait on a dynamic color coordinated, painterly sky of mist and ink streaks. No text.
Art direction: gallery of distinct, original Chinese wuxia heroes painted with traditional ink and rich opaque gouache in a sophisticated contemporary Chinese graphic novel style with clean strong expressive brush outlines, flowing brush marks, cel shaded angular planes, golden rim light, nuanced faces, expressive intense eyes, gorgeous tea-stained rice paper grain, some wispy clouds behind. Heroic young and mature adults. Authentic period hanfu, beautiful hair ornaments, silhouette readable when small, each face at the same scale and in the center of its square. Head and shoulders close up only. Bright colored backgrounds contrast with the dark hair. Avoid: shiny 3D, photorealism, child faces, western cartoon, modern clothing. Absolutely NO LETTERS, calligraphy, seals, captions, text, logos, watermarks, ui, frames or gutters.
TOP LEFT: a handsome mature and strong bald Shaolin monk with tan skin, a short black beard and mustache, thick eyebrows, fierce but warm eyes, orange priest robes, large dark wooden prayer beads, three quarter view looking to the right. Golden amber background.
TOP CENTER: elegant young adult male Wudang swordsman with flowing black hair in a HIGH ponytail and white jade hairpin, white and turquoise Taoist robes, calm, determined and beautiful, angled to the left. Pale mint-jade background, wispy bamboo.
TOP RIGHT: a mysterious female Tang clan assassin in dark indigo and purple light armor, high black ponytail, violet ribbon and a dark purple silk face veil covering only her nose and mouth, bright sharp eyes, angled towards the left. Smoky lavender background, flying dagger motif.
BOTTOM LEFT: kind, poised young adult female Emei healer, black hair in a loose bun, floral ornamental golden jade hairpins, long pink silk sashes and ivory hanfu with delicate gold details, gazing to the right, warm porcelain rose background with peach petals.
BOTTOM CENTER: a cheerful but grizzled middle aged male wanderer, windblown shaggy grey-black hair in messy topknot, beard stubble, big mischievous grin, patchwork moss green robe, bamboo staff over his shoulder. Sage green background with bamboo leaves.
BOTTOM RIGHT: a valiant martial woman spear general with bronze shoulder armor, thick high sweeping dark ponytail, red headband flowing in the wind and crimson scarf, intense gaze left, bright burnt vermilion red backdrop with flickering golden embers.
```

</details>
