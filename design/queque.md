# 雀雀高升

[打开牌桌](../queque/index.html) · 单人麻将合成 · 7 列 × 6 层 · 无倒计时

把一张小牌丢进精心留出的缺口，让几副对子一副接一副地碰起来。前半局追求一手碰得尽可能多，后半局要决定是拿飞碰解围，还是攒着它把整桌推上新的一阶。

## 第一手就能听见三次碰牌

开局点正中间的第四列。下面三个对子依次接力，听到的音也一声比一声高。

| 轮次 | 凑齐的牌 | 新牌 | 本轮得分 | 累计羽毛 |
| --- | --- | --- | ---: | ---: |
| 第一碰 | 三张一筒 | 二条 | 10 | 1 |
| 第二碰 | 三张二条 | 三万 | 80 | 3 |
| 第三碰 | 三张三万 | 四筒 | 270 | 6 |

这时有两种走法。再点一次第四列，把新摸的四筒和桌底的两张四筒碰成五条。也可以先发动飞碰，点左上方的四筒，把另外两张吸过去，给后面的落牌换个位置。

## 三个让人想再落一张的选择

- **把牌落在哪里？** 同牌只要横竖连通就算一组，拐角也算。先在新牌落点合成，再向下补空位。点住牌桌左右滑动可以预瞄，松手出牌，移出桌面再松手可取消。两张预告牌都能与当前牌免费交换。
- **要留一手飞碰吗？** 六根羽毛换一次远距离合成。点哪张牌，最近两张同牌就飞到哪里。飞碰不消耗手牌，首碰花掉羽毛，接出的连碰又能攒。只要羽毛已满，满桌时也能用飞碰解围。
- **什么时候突破？** 第一次合出六万时，全桌、手牌和预告里的一筒都变成二条。如果二条因此连成一片，这一手继续计连碰。以后每次突破最高牌，最低阶也跟着升一级，让旧牌重新派上用场。

## 牌谱与计分

| 阶段 | 升阶顺序 |
| --- | --- |
| 起手 | 一筒 → 二条 → 三万 |
| 推高 | 四筒 → 五条 → 六万 |
| 冲顶 | 七筒 → 八条 → 九万 |
| 字牌和金雀 | 红中 → 发财 → 金雀 |

每次凑齐至少三张相连的同牌，整组升成一张。四张及以上算杠，每多一张多一份基础分和一根羽毛。同一轮碰出的几组牌共享得分倍数。牌落稳后又碰出一组，倍数就加一。

- 每组得分为 `10 × 原牌阶数² × 本手连碰轮次 × (组内张数 − 2)`。
- 每组攒下 `本手连碰轮次 + 组内张数 − 3` 根羽毛，最多存六根。飞碰本身不返还羽毛。
- 开局从一筒到四筒摸牌，四阶的基础权重为 3、3、2、2。新高牌带动摸牌范围上移。每逢第 4、8、12……手，如果是落牌，补入预告队尾时会优先挑此刻有机会碰的牌。
- 首次合出金雀即登顶，可以继续冲分。再碰三张金雀就是满贯，收走这些金雀并补满羽毛。满桌且无法飞碰时结算，允许撤回上一步。

## 操作与存档

可直接打开 `queque/index.html`，也可通过仓库服务的 `/queque/` 访问。键盘用左右方向键选列，空格或回车落牌，数字 1 到 7 直接落到指定列。按 F 开关飞碰，Tab 选牌，回车确认。

牌局、上一步、最高分和音效设置保存在当前浏览器。撤回会恢复手牌、桌面、分数、羽毛和后续随机序列。直接打开文件与通过网站访问使用各自的浏览器存储，禁用本地存储时仅保留当次进度。

## 美术素材

背景、麻雀和题字由内置 image_gen 工具生成，转存为 WebP。筒、条、万和字牌随页面绘制，金雀牌使用麻雀插画。

<details>
<summary>山水背景 · queque/mountains.webp · 生成提示词</summary>

```text
Use case: illustration-story
Asset type: wide full-bleed background painting for an original, beautiful Chinese mahjong puzzle game. A very wide, cinematic 16:9 panoramic illustration, no user interface.
Primary request: A sunlit sea of mist and majestic layered blue-green mountains, an enchanting traditional Chinese landscape painted like a luxurious vintage travel poster. A restrained palette of deep peacock jade, cool malachite, pale celadon and warm golden apricot light, with fine gold ink accents. Early morning, luminous buttery parchment sky. A flat round vermilion-orange sunrise in the upper LEFT quarter at x=19%, y=27%, hazy horizontal ribbons of cloud pass the sun. A few tiny dark swifts. On the far RIGHT at x=87%, y=43%, a beautifully drawn Chinese multi-storey pagoda with upswept dark teal eaves, tiny vermilion details and sunlit paper windows, on a steep crag amid pines. Very dark forest green silhouetted ancient pine branches, fine etched pine needles and cliff faces frame the left and lower right borders. At the bottom, the cliffs give way to a dark jade lake and rolling cloud forms threaded with thin gold rippling contour lines. Layered steep karst mountains vanish into pale light in the center.
Composition: edge-to-edge landscape. The sun on the left and the pagoda on the right are the lateral focal points. The entire middle 48 percent will be covered with gameplay, keep that area simple and quiet. Clear, open, soothing. Deep foreground all along lower edge. No border, no frame.
Style: masterfully composed hand-painted mineral pigment and gouache, delicate silk screen print texture, classical Chinese shanshui meets modern graphic illustration, refined silhouettes, atmospheric depth, crisp details on edges. Quiet and welcoming, bright amber and mint contrast.
No text, no lettering, no calligraphy, no seal, no logo, no characters or people, no game board or tiles, no watermark.
```

</details>

<details>
<summary>麻雀 · queque/sparrow.webp · 生成提示词</summary>

```text
Use case: stylized-concept
Asset type: original illustrated mascot cutout for a beautifully crafted Chinese mahjong mobile puzzle game. Genuine transparent alpha background.
Subject: a single irresistibly cute, round, fluffy Eurasian tree sparrow proudly hugging a single chunky ivory and jade Mahjong tile almost half its own size. The face of the tile shows ONLY ONE elegant concentric red and green circle (one dot). It has a visible dark jade green base. The bird wears a tiny tied vermilion red silk scarf with two tips softly trailing left behind him. Round chestnut brown cap and wing, two darker chocolate cheek markings, warm cream belly, a few flicks of feathers on the crown, two tiny orange feet, big friendly gleaming dark eyes with a glint, rosy cheeks, open orange beak with a delighted smile. Its cute little wing curled around the tile. Body faces three quarters to the RIGHT, face looks up slightly to the RIGHT, tail points left. Perched upright as if on the edge of a wooden sign, but do NOT draw the sign or any surface. Feet visible and level.
Style: expressive and refined hand painted gouache, rounded volume, crisp warm dark umber contour lines with line weight variation, soft gold rim light, textured shadows, distinct appealing silhouette, beautifully designed like a collectible enamel pin for a premium cozy game, very readable small.
Composition: one visible full body on transparent, centered, square canvas, fill frame with small safe padding. All feathers, tail, scarf, feet and the tile within frame. No ground, no scenery, no cast shadow, no extra objects, no sparkles, no geometric backing shape, no white sticker outline, no text, no logo.
```

</details>

<details>
<summary>题字 · queque/title.webp · 生成提示词</summary>

```text
Use case: logo-brand
Asset type: transparent Chinese brush-lettering title logo for an original mahjong game. Very wide horizontal canvas 3:1.
Text (verbatim): "雀雀高升"
Primary request: write exactly FOUR large hand-brushed Chinese characters “雀雀高升” confidently in a single horizontal line read left to right, followed at far right by one small vermilion vertical traditional Chinese seal containing two tiny cream characters “麻将” stacked top-to-bottom. The first two main characters are both 雀. The third is 高. The fourth is 升. The seal is half the height of the main lettering. Absolutely no other text.
Style: beautifully legible playful bold brush calligraphy in extremely dark pine-green ink. Compact and vigorous, thick expressive bristle strokes, lively upturned tails with a touch of dry brush texture. Original premium Chinese game title, like the title of a classic hand painted movie poster. Subtle thin warm ivory-gold keyline following the edges of the letters for legibility. Four large characters equal height, very little spacing, the red seal like a signature on the right.
Composition: center the title, maximize lettering size, keep the entire logo inside the frame. Flat 2D. Transparent background. No background brush stroke, no landscape, no panel, no extra flourishes, no objects, no characters or animals, no additional letters or seals.
```

</details>
