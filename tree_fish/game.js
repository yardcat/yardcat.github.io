import {
  FISH_BY_ID, FISH_SPECIES, NET_PACKS, NET_PRICE, NET_TIERS, RARITY_LABEL,
} from './rules.mjs?v=1.0.0';
import {
  drawCannon, drawCoin, drawExpandedNet, drawFish, drawFishPortrait, drawNetBullet, drawOceanBackground,
} from './art.js?v=1.0.0';
import { createSound } from './sound.js?v=1.0.0';
import { requestId, requestTreasure } from '../tree/shared-garden.js?v=3.5.5';

const byId = id => document.getElementById(id);
const canvas = byId('ocean');
const ctx = canvas.getContext('2d');
const shopDialog = byId('shop-dialog');
const dexDialog = byId('dex-dialog');
const helpDialog = byId('help-dialog');
const loadingEl = byId('loading');
const loadingText = byId('loading-text');
const bannerEl = byId('banner');
const jackpotEl = byId('jackpot');
const toastEl = byId('toast');
const noNetCta = byId('no-net-cta');
const coinPill = byId('coin-pill');
const netPill = byId('net-pill');

const sound = createSound();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const updates = typeof BroadcastChannel === 'function' ? new BroadcastChannel('garden-treasure') : null;
const syncState = () => requestTreasure({ action: 'sync', withTreeFish: true, visitorHistory: 'paged' });

let width = 960;
let height = 560;
let dpr = 1;
let scale = 1;
let clock = 0;
let lastFrame = 0;
let ready = false;

let wallet = null;
let tf = null;
let tierIndex = 0;
let pendingNetSpend = 0;
let opQueue = Promise.resolve();
let queueDepth = 0;

let aimX = 480;
let aimY = 260;
let aimAngle = -Math.PI / 2;
let pointerDown = false;
let autoFire = false;
let fireCooldown = 0;
let recoil = 0;
let shakeTime = 0;
let shakePower = 0;

let fishUid = 1;
const fishes = [];
const bullets = [];
const nets = [];
const coins = [];
const floatTexts = [];
const particles = [];
const bubbles = [];
const ripples = [];

let tideTimer = 58;
let tideActive = 0;
let bannerTimer = 0;
let jackpotTimer = 0;
let toastTimer = 0;

const totalFishWeight = FISH_SPECIES.reduce((sum, spec) => sum + spec.weight, 0);

function currentTier() {
  return NET_TIERS[tierIndex] ?? NET_TIERS[0];
}

function availableNets() {
  return Math.max(0, (tf?.nets ?? 0) - pendingNetSpend);
}

function cannonPos() {
  const dockLift = width <= 720 ? 112 : 66;
  return { x: width * 0.5, y: height - dockLift };
}

function coinTargetPos() {
  const rect = coinPill.getBoundingClientRect();
  const arena = canvas.getBoundingClientRect();
  return {
    x: rect.left - arena.left + rect.width * 0.35,
    y: rect.top - arena.top + rect.height * 0.5,
  };
}

function notifyGarden(data) {
  try {
    const ownerKey = localStorage.getItem('garden-treasure-owner:v1');
    if (ownerKey) updates?.postMessage({ ownerKey, result: { ...data, treeFish: undefined } });
  } catch { /* 小院下次同步时仍会读到最新沙币。 */ }
}

function showToast(text, duration = 2.4) {
  toastEl.textContent = text;
  toastEl.hidden = false;
  toastTimer = duration;
}

function showBanner(text, duration = 3.2) {
  bannerEl.textContent = text;
  bannerEl.hidden = false;
  bannerTimer = duration;
}

function showJackpot(title, amount) {
  jackpotEl.replaceChildren();
  const strong = document.createElement('strong');
  strong.textContent = title;
  const span = document.createElement('span');
  span.textContent = `+${amount} 沙币`;
  jackpotEl.append(strong, span);
  jackpotEl.hidden = false;
  jackpotTimer = 2.35;
}

function bumpCoins() {
  coinPill.classList.remove('is-bump');
  void coinPill.offsetWidth;
  coinPill.classList.add('is-bump');
}

function renderHud() {
  if (!wallet || !tf) return;
  const netsLeft = availableNets();
  byId('coins-value').textContent = wallet.coins.toLocaleString('zh-CN');
  byId('nets-value').textContent = netsLeft.toLocaleString('zh-CN');
  const tier = currentTier();
  const low = netsLeft < tier.cost;
  netPill.classList.toggle('is-low', low);
  noNetCta.hidden = !low || shopDialog.open || dexDialog.open || helpDialog.open;
  if (low) {
    noNetCta.firstElementChild.textContent = netsLeft === 0
      ? '还没有渔网 · 用沙币买渔网'
      : `${tier.name}需 ${tier.cost} 网（余 ${netsLeft} 网）· 去买渔网`;
  }
  byId('tier-down').disabled = tierIndex <= 0;
  byId('tier-up').disabled = tierIndex >= NET_TIERS.length - 1;
  for (const btn of byId('tier-tabs').children) {
    btn.setAttribute('aria-checked', String(Number(btn.dataset.index) === tierIndex));
  }
  if (shopDialog.open) renderShop();
  if (dexDialog.open) renderDex();
}

function acceptSnapshot(data) {
  if (!data?.treasure) return;
  if (wallet && data.treasure.revision < wallet.revision) return;
  wallet = data.treasure;
  if (data.treeFish) tf = data.treeFish;
  renderHud();
}

function enqueueOp(item, { onDone, onFail } = {}) {
  const opPayload = { ...item, requestId: requestId() };
  queueDepth += 1;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    queueDepth = Math.max(0, queueDepth - 1);
  };
  opQueue = opQueue.then(async () => {
    const request = {
      action: 'tree-fish',
      revision: wallet.revision,
      visitorHistory: 'paged',
      item: opPayload,
    };
    let data;
    try {
      data = await requestTreasure(request);
    } catch (error) {
      if (error.snapshot?.code === 'conflict' && error.snapshot.treasure) {
        acceptSnapshot(error.snapshot);
        request.revision = wallet.revision;
        data = await requestTreasure(request);
      } else if (!error.status) {
        // 网络抖动时复用同一个 requestId 重试一次，后端幂等表会避免重复扣费。
        data = await requestTreasure(request);
      } else {
        throw error;
      }
    }
    release();
    acceptSnapshot(data);
    notifyGarden(data);
    onDone?.(data);
  }).catch(error => {
    release();
    if (error?.snapshot) acceptSnapshot(error.snapshot);
    onFail?.(error);
  }).finally(release);
  return opQueue;
}

// 商店与图鉴 UI
function buildTierTabs() {
  const container = byId('tier-tabs');
  container.replaceChildren();
  NET_TIERS.forEach((tier, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tier-tab';
    btn.setAttribute('role', 'radio');
    btn.dataset.index = String(idx);
    btn.style.setProperty('--tier-rim', tier.rim);
    btn.style.setProperty('--tier-glow', tier.glow);
    const strong = document.createElement('strong');
    strong.textContent = `${tier.cost}网`;
    const small = document.createElement('small');
    small.textContent = tier.name.slice(0, 2);
    btn.append(strong, small);
    btn.title = `${tier.name}：每发消耗 ${tier.cost} 张渔网，${tier.desc}`;
    btn.addEventListener('click', () => selectTier(idx));
    container.append(btn);
  });
}

function selectTier(idx) {
  const clamped = Math.max(0, Math.min(NET_TIERS.length - 1, idx));
  if (clamped === tierIndex) return;
  tierIndex = clamped;
  sound.unlock();
  sound.click();
  const tier = currentTier();
  showToast(`已切换：${tier.name}（${tier.cost} 网/发）`, 1.6);
  renderHud();
}

function renderShop() {
  if (!wallet || !tf) return;
  byId('shop-coins').textContent = `${wallet.coins.toLocaleString('zh-CN')} 沙币`;
  byId('shop-nets').textContent = `${availableNets().toLocaleString('zh-CN')} 张`;

  const grid = byId('pack-grid');
  grid.replaceChildren();
  const packs = [...NET_PACKS];
  // 余额不足最小整包时，贴心提供一个「用现有沙币全买」选项，避免玩家卡在 1~9 沙币。
  if (wallet.coins > 0 && wallet.coins < NET_PACKS[0]) {
    packs.unshift(wallet.coins);
  }
  for (const qty of packs) {
    const cost = qty * NET_PRICE;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pack-btn';
    btn.disabled = wallet.coins < cost;
    const strong = document.createElement('strong');
    strong.textContent = `+${qty} 张渔网`;
    const span = document.createElement('span');
    span.textContent = `${cost} 沙币`;
    const small = document.createElement('small');
    small.textContent = qty === wallet.coins && qty < NET_PACKS[0]
      ? '用完零散沙币'
      : qty >= 300 ? '畅玩大网推荐' : '即时入库';
    btn.append(strong, span, small);
    btn.addEventListener('click', () => buyNets(qty));
    grid.append(btn);
  }

  const guide = byId('shop-tier-guide');
  if (!guide.children.length) {
    for (const tier of NET_TIERS) {
      const row = document.createElement('div');
      row.className = 'shop-tier-row';
      row.style.setProperty('--tier-rim', tier.rim);
      const b = document.createElement('b');
      b.textContent = `Lv.${tier.level} ${tier.name}（${tier.cost} 网/发）`;
      const span = document.createElement('span');
      span.textContent = tier.desc;
      row.append(b, span);
      guide.append(row);
    }
  }

  const refundBtn = byId('refund-nets');
  const netsLeft = availableNets();
  refundBtn.disabled = netsLeft <= 0 || queueDepth > 0;
  refundBtn.textContent = netsLeft > 0 ? `退回 ${netsLeft} 网换沙币` : '暂无闲置渔网';
}

function buyNets(qty) {
  if (!wallet || !tf) return;
  sound.unlock();
  const status = byId('shop-status');
  status.textContent = '正在购买渔网…';
  enqueueOp({ op: 'buy-nets', qty }, {
    onDone(data) {
      sound.buy();
      status.textContent = data.treeFishResult?.message ?? `已购入 ${qty} 张渔网。`;
      showToast(`已购入 ${qty} 张渔网`, 1.8);
      renderShop();
    },
    onFail(error) {
      sound.empty();
      status.textContent = error.message || '购买失败，请重试。';
      renderShop();
    },
  });
}

function refundAllNets() {
  if (!wallet || !tf || availableNets() <= 0) return;
  sound.unlock();
  const status = byId('shop-status');
  status.textContent = '正在退回闲置渔网…';
  enqueueOp({ op: 'refund-nets', qty: 'all' }, {
    onDone(data) {
      sound.buy();
      bumpCoins();
      status.textContent = data.treeFishResult?.message ?? '已退回闲置渔网。';
      renderShop();
    },
    onFail(error) {
      status.textContent = error.message || '退回失败，请重试。';
      renderShop();
    },
  });
}

function renderDex() {
  if (!tf) return;
  const stats = byId('dex-stats');
  stats.replaceChildren();
  const items = [
    ['累计撒网', `${tf.shots} 次`],
    ['累计捕鱼', `${tf.caughtTotal} 条`],
    ['累计赢得', `${tf.earnedCoins} 沙币`],
    ['单网最高', `${tf.bestWin} 沙币`],
  ];
  for (const [label, value] of items) {
    const box = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    box.append(dt, dd);
    stats.append(box);
  }

  const list = byId('dex-grid');
  list.replaceChildren();
  for (const species of FISH_SPECIES) {
    const li = document.createElement('li');
    li.className = 'dex-card';
    li.dataset.rarity = species.rarity;

    const preview = document.createElement('canvas');
    drawFishPortrait(preview, species);

    const head = document.createElement('div');
    head.className = 'dex-card-head';
    const name = document.createElement('strong');
    name.textContent = species.name;
    const mult = document.createElement('span');
    mult.className = 'dex-mult';
    mult.textContent = `${species.mult} 倍`;
    head.append(name, mult);

    const meta = document.createElement('div');
    meta.className = 'dex-meta';
    const rare = document.createElement('span');
    rare.textContent = RARITY_LABEL[species.rarity];
    const count = document.createElement('span');
    count.textContent = `已捕 ${tf.caught?.[species.id] ?? 0} 条`;
    meta.append(rare, count);

    const desc = document.createElement('p');
    desc.className = 'dex-desc';
    desc.textContent = species.desc;

    li.append(preview, head, meta, desc);
    list.append(li);
  }
}

function openModal(dialog) {
  pointerDown = false;
  if (dialog === shopDialog) {
    byId('shop-status').textContent = '';
    renderShop();
  } else if (dialog === dexDialog) {
    renderDex();
  }
  dialog.showModal();
  noNetCta.hidden = true;
}

// 鱼群生成与游动
function pickSpecies() {
  let roll = Math.random() * totalFishWeight;
  for (const spec of FISH_SPECIES) {
    roll -= spec.weight;
    if (roll <= 0) return spec;
  }
  return FISH_SPECIES[0];
}

function spawnFish(spec, opts = {}) {
  const fromLeft = opts.fromLeft ?? (Math.random() < 0.5);
  const pad = spec.length * scale * 0.7 + 44;
  const x = opts.x ?? (fromLeft ? -pad : width + pad);
  const minY = Math.max(76, height * 0.13);
  const maxY = Math.max(minY + 80, height - (width <= 720 ? 180 : 140));
  const y = opts.y ?? (minY + Math.random() * (maxY - minY));
  const dir = fromLeft ? 1 : -1;
  const baseSpeed = (opts.speed ?? spec.speed) * (0.88 + Math.random() * 0.24) * Math.max(0.75, scale);
  const drift = opts.drift ?? ((Math.random() - 0.5) * 0.24);
  const vx = dir * baseSpeed;
  const vy = baseSpeed * drift;

  const fish = {
    uid: fishUid++,
    spec,
    x,
    y,
    vx,
    vy,
    angle: Math.atan2(vy, vx),
    waggle: Math.random() * Math.PI * 2,
    waggleSpeed: spec.id === 'jelly' ? 4.2 : spec.boss ? 5.2 : 8.5,
    waveAmp: opts.waveAmp ?? (spec.boss ? 14 : 18 + Math.random() * 24),
    waveFreq: opts.waveFreq ?? (0.7 + Math.random() * 0.9),
    seed: Math.random() * Math.PI * 2,
    flash: 0,
    struggle: 0,
    caught: false,
    flee: false,
  };
  fishes.push(fish);
  return fish;
}

function spawnAmbientGroup() {
  const spec = pickSpecies();
  if (spec.boss && fishes.some(f => f.spec.boss && !f.caught)) return;
  const fromLeft = Math.random() < 0.5;
  const count = spec.school > 1 ? 2 + Math.floor(Math.random() * spec.school) : 1;
  const minY = Math.max(82, height * 0.14);
  const maxY = Math.max(minY + 80, height - (width <= 720 ? 188 : 148));
  const centerY = minY + Math.random() * (maxY - minY);
  const drift = (Math.random() - 0.5) * 0.22;

  for (let i = 0; i < count; i += 1) {
    const pad = spec.length * scale * 0.75 + 40 + i * spec.length * scale * 0.95;
    const x = fromLeft ? -pad : width + pad;
    const y = Math.max(minY, Math.min(maxY, centerY + (i - (count - 1) / 2) * (24 * scale)));
    spawnFish(spec, { fromLeft, x, y, drift });
  }

  if (spec.boss) {
    showBanner(spec.id === 'dragon'
      ? '🐉 百倍龙宫金龙现身！快换大网拦截！'
      : '⚡ 五十倍霸王金鲨游过海域！', 3.4);
  }
}

function triggerFishTide() {
  tideActive = 17;
  tideTimer = 78;
  for (const fish of fishes) {
    fish.flee = true;
    fish.vx *= 2.35;
  }
  sound.tide();
  showBanner('🌊 鱼潮来袭！鱼群列阵游过，快撒大网！', 3.6);

  const upper = Math.max(96, height * 0.24);
  const mid = height * 0.45;
  const lower = Math.min(height - 175, height * 0.65);

  const leftSpecs = ['clown', 'butterfly', 'angel', 'koi'];
  const rightSpecs = ['sardine', 'puffer', 'lantern', 'turtle'];

  for (let i = 0; i < 9; i += 1) {
    const sL = FISH_BY_ID.get(leftSpecs[i % leftSpecs.length]);
    spawnFish(sL, {
      fromLeft: true,
      x: -70 - i * 86 * scale,
      y: upper + Math.sin(i * 0.8) * 24 * scale,
      speed: 78,
      drift: 0,
      waveAmp: 12,
    });
    const sR = FISH_BY_ID.get(rightSpecs[i % rightSpecs.length]);
    spawnFish(sR, {
      fromLeft: false,
      x: width + 70 + i * 86 * scale,
      y: lower + Math.cos(i * 0.8) * 24 * scale,
      speed: 78,
      drift: 0,
      waveAmp: 12,
    });
  }

  // 中央护卫编队 + 传说海鱼
  const boss = FISH_BY_ID.get(Math.random() < 0.38 ? 'dragon' : 'shark');
  const fromLeft = Math.random() < 0.5;
  spawnFish(boss, {
    fromLeft,
    x: fromLeft ? -260 * scale : width + 260 * scale,
    y: mid,
    speed: 64,
    drift: 0,
    waveAmp: 10,
  });
  for (let j = -1; j <= 1; j += 2) {
    spawnFish(FISH_BY_ID.get('koi'), {
      fromLeft,
      x: fromLeft ? -140 * scale : width + 140 * scale,
      y: mid + j * 64 * scale,
      speed: 68,
      drift: 0,
      waveAmp: 8,
    });
  }
}

function seedInitialOcean() {
  fishes.length = 0;
  for (let i = 0; i < 16; i += 1) {
    const spec = FISH_SPECIES[i % 9];
    const fromLeft = i % 2 === 0;
    const x = width * (0.08 + Math.random() * 0.84);
    spawnFish(spec, { fromLeft, x });
  }
  bubbles.length = 0;
  for (let i = 0; i < 24; i += 1) {
    bubbles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.5 + Math.random() * 3.8,
      speed: 18 + Math.random() * 32,
      sway: Math.random() * Math.PI * 2,
    });
  }
}

// 发射与撒网结算
function updateAim(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  aimX = Math.max(20, Math.min(width - 20, clientX - rect.left));
  const c = cannonPos();
  aimY = Math.max(36, Math.min(c.y - 26, clientY - rect.top));
  aimAngle = Math.atan2(aimY - c.y, aimX - c.x);
}

function spawnParticles(x, y, color, count = 14) {
  if (reduced.matches) return;
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 145;
    particles.push({
      x, y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 2 + Math.random() * 3.5,
      color,
      life: 0.45 + Math.random() * 0.45,
      age: 0,
    });
  }
}

function spawnCoinsBurst(x, y, reward) {
  const target = coinTargetPos();
  const count = Math.min(14, Math.max(2, Math.ceil(Math.sqrt(reward))));
  for (let i = 0; i < count; i += 1) {
    const spreadX = (Math.random() - 0.5) * 44;
    const spreadY = (Math.random() - 0.5) * 32;
    coins.push({
      startX: x + spreadX,
      startY: y + spreadY,
      x: x + spreadX,
      y: y + spreadY,
      ctrlX: (x + target.x) * 0.5 + (Math.random() - 0.5) * 140,
      ctrlY: Math.min(y, target.y) - 60 - Math.random() * 90,
      endX: target.x,
      endY: target.y,
      t: -i * 0.045,
      duration: 0.62 + Math.random() * 0.2,
      seed: Math.random() * Math.PI * 2,
    });
  }
  floatTexts.push({
    x,
    y: y - 10,
    text: `+${reward}`,
    big: reward >= 30,
    age: 0,
    life: reward >= 30 ? 1.45 : 1.05,
  });
}

function fireAt(tx, ty) {
  if (!ready || !wallet || !tf) return;
  if (shopDialog.open || dexDialog.open || helpDialog.open) return;
  if (fireCooldown > 0) return;

  const tier = currentTier();
  if (availableNets() < tier.cost) {
    sound.empty();
    autoFire = false;
    byId('toggle-auto').setAttribute('aria-pressed', 'false');
    if (wallet.coins < NET_PRICE) {
      showToast('渔网与沙币都用完啦，先回小院赚些沙币吧', 2.8);
    } else {
      openModal(shopDialog);
      byId('shop-status').textContent = `${tier.name}需要 ${tier.cost} 张渔网，先用沙币购入渔网吧。`;
    }
    return;
  }

  sound.unlock();
  const c = cannonPos();
  const clampedY = Math.max(36, Math.min(c.y - 26, ty));
  const clampedX = Math.max(20, Math.min(width - 20, tx));
  aimX = clampedX;
  aimY = clampedY;
  aimAngle = Math.atan2(clampedY - c.y, clampedX - c.x);

  pendingNetSpend += tier.cost;
  renderHud();
  fireCooldown = 0.22;
  recoil = 1;
  sound.shoot(tier.level);

  const dist = Math.hypot(clampedX - c.x, clampedY - c.y);
  const speed = 960 * Math.max(0.82, scale);
  const muzzle = (42 + tier.level * 3) * Math.max(0.74, Math.min(1.15, scale));
  const startX = c.x + Math.cos(aimAngle) * muzzle;
  const startY = c.y + Math.sin(aimAngle) * muzzle;
  const travel = Math.max(0.08, Math.min(0.45, dist / speed));

  bullets.push({
    x: startX,
    y: startY,
    startX,
    startY,
    tx: clampedX,
    ty: clampedY,
    angle: aimAngle,
    tier,
    age: 0,
    travel,
  });

  ripples.push({ x: clampedX, y: clampedY, age: 0, life: 0.36, color: tier.rim });
}

function openNetAt(bullet) {
  const { tx, ty, tier } = bullet;
  const radius = tier.radius * scale;
  sound.netOpen(tier.level);

  // 找出落在渔网范围内的鱼，优先按距离中心最近排序，不超过单网命中上限。
  const touched = [];
  for (const fish of fishes) {
    if (fish.caught) continue;
    const hitDist = radius + fish.spec.hitR * scale * 0.85;
    const d = Math.hypot(fish.x - tx, fish.y - ty);
    if (d <= hitDist) touched.push({ fish, d });
  }
  touched.sort((a, b) => a.d - b.d);
  const selected = touched.slice(0, tier.maxTargets).map(entry => entry.fish);

  for (const fish of selected) {
    fish.flash = 1;
    fish.struggle = 0.42;
  }

  const net = {
    x: tx,
    y: ty,
    radius,
    tier,
    age: 0,
    fadeAge: 0,
    spin: Math.random() * Math.PI * 2,
    resolved: false,
    won: false,
  };
  nets.push(net);

  const targetIds = selected.map(fish => fish.spec.id);
  enqueueOp({ op: 'cast', tier: tier.id, targets: targetIds }, {
    onDone(data) {
      pendingNetSpend = Math.max(0, pendingNetSpend - tier.cost);
      const result = data.treeFishResult;
      const hits = result?.hits ?? [];
      net.resolved = true;
      net.won = hits.length > 0;

      if (hits.length > 0) {
        let topFish = null;
        for (const hit of hits) {
          const fish = selected[hit.index];
          const fx = fish && !fish.caught ? fish.x : tx + (Math.random() - 0.5) * 32;
          const fy = fish && !fish.caught ? fish.y : ty + (Math.random() - 0.5) * 24;
          if (fish && !fish.caught) {
            fish.caught = true;
          }
          const spec = FISH_BY_ID.get(hit.id);
          if (!topFish || (spec && spec.mult > topFish.mult)) topFish = spec;
          spawnParticles(fx, fy, tier.rim, spec?.boss ? 34 : 16);
          spawnCoinsBurst(fx, fy, hit.reward);
        }

        const totalReward = result.totalReward ?? 0;
        if (topFish?.boss) {
          sound.catchBoss();
          showJackpot(`捕获${topFish.name}！`, totalReward);
          shakeTime = 0.4;
          shakePower = 8;
        } else if (hits.length >= 3) {
          sound.catchBig();
          showJackpot(`一网打尽 ×${hits.length}！`, totalReward);
          shakeTime = 0.25;
          shakePower = 5;
        } else if (topFish && topFish.mult >= 15) {
          sound.catchBig();
          showJackpot(`捕获${topFish.name}！`, totalReward);
          shakeTime = 0.22;
          shakePower = 4;
        } else {
          sound.catchSmall();
        }
      }
      renderHud();
    },
    onFail(error) {
      pendingNetSpend = Math.max(0, pendingNetSpend - tier.cost);
      net.resolved = true;
      net.won = false;
      if (error?.snapshot?.code === 'no_nets') {
        autoFire = false;
        byId('toggle-auto').setAttribute('aria-pressed', 'false');
      }
      showToast(error?.message || '撒网结算失败，请稍后重试。', 2.4);
      renderHud();
    },
  });
}

// 主循环
function step(dt) {
  clock += dt;
  if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
  if (recoil > 0) recoil = Math.max(0, recoil - dt * 5.8);
  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) bannerEl.hidden = true;
  }
  if (jackpotTimer > 0) {
    jackpotTimer -= dt;
    if (jackpotTimer <= 0) jackpotEl.hidden = true;
  }
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.hidden = true;
  }

  // 自动连发 / 按住扫射
  if ((pointerDown || autoFire) && ready && !shopDialog.open && !dexDialog.open && !helpDialog.open) {
    fireAt(aimX, aimY);
  }

  // 鱼潮计时
  if (tideActive > 0) {
    tideActive = Math.max(0, tideActive - dt);
  } else {
    tideTimer -= dt;
    if (tideTimer <= 0) triggerFishTide();
  }

  // 维持海域鱼群密度
  const desired = Math.max(18, Math.min(28, Math.round((width * height) / 34000)));
  if (tideActive <= 0 && fishes.length < desired && Math.random() < dt * 2.4) {
    spawnAmbientGroup();
  }

  // 更新鱼群
  const margin = 260 * scale;
  for (let i = fishes.length - 1; i >= 0; i -= 1) {
    const f = fishes[i];
    if (f.caught) {
      fishes.splice(i, 1);
      continue;
    }
    const slow = f.struggle > 0 ? 0.35 : 1;
    const waveVy = Math.cos(clock * f.waveFreq + f.seed) * f.waveAmp * (f.flee ? 0.3 : 1);
    const vx = f.vx * slow;
    const vy = (f.vy + waveVy) * slow;
    f.x += vx * dt;
    f.y += vy * dt;
    f.angle = Math.atan2(vy, vx);
    f.waggle += dt * f.waggleSpeed * (f.flee ? 1.8 : 1);
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dt * 2.6);
    if (f.struggle > 0) f.struggle = Math.max(0, f.struggle - dt);

    // 柔和防止游到顶部 HUD 或炮台下方
    const topLimit = 68;
    const botLimit = height - (width <= 720 ? 150 : 112);
    if (f.y < topLimit) { f.y = topLimit; f.vy = Math.abs(f.vy); }
    if (f.y > botLimit) { f.y = botLimit; f.vy = -Math.abs(f.vy); }

    if (f.x < -margin || f.x > width + margin) {
      fishes.splice(i, 1);
    }
  }

  // 更新飞行中的网团
  for (let i = bullets.length - 1; i >= 0; i -= 1) {
    const b = bullets[i];
    b.age += dt;
    const t = Math.min(1, b.age / b.travel);
    b.x = b.startX + (b.tx - b.startX) * t;
    b.y = b.startY + (b.ty - b.startY) * t;
    if (t >= 1) {
      bullets.splice(i, 1);
      openNetAt(b);
    }
  }

  // 更新张开的渔网
  for (let i = nets.length - 1; i >= 0; i -= 1) {
    const n = nets[i];
    n.age += dt;
    if (n.resolved) {
      n.fadeAge += dt;
      if (n.fadeAge >= 0.34) nets.splice(i, 1);
    } else if (n.age > 3.5) {
      nets.splice(i, 1);
    }
  }

  // 更新飞向余额的金币
  for (let i = coins.length - 1; i >= 0; i -= 1) {
    const c = coins[i];
    c.t += dt / c.duration;
    if (c.t < 0) continue;
    if (c.t >= 1) {
      coins.splice(i, 1);
      bumpCoins();
      continue;
    }
    const u = 1 - c.t;
    c.x = u * u * c.startX + 2 * u * c.t * c.ctrlX + c.t * c.t * c.endX;
    c.y = u * u * c.startY + 2 * u * c.t * c.ctrlY + c.t * c.t * c.endY;
  }

  // 更新漂浮得分、粒子、涟漪与环境气泡
  for (let i = floatTexts.length - 1; i >= 0; i -= 1) {
    const ft = floatTexts[i];
    ft.age += dt;
    ft.y -= 36 * dt;
    if (ft.age >= ft.life) floatTexts.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    if (p.age >= p.life) particles.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i -= 1) {
    const r = ripples[i];
    r.age += dt;
    if (r.age >= r.life) ripples.splice(i, 1);
  }
  for (const b of bubbles) {
    b.y -= b.speed * dt;
    b.x += Math.sin(clock * 1.4 + b.sway) * 10 * dt;
    if (b.y < -12) {
      b.y = height + 10;
      b.x = Math.random() * width;
    }
  }
}

function render() {
  ctx.save();
  ctx.scale(dpr, dpr);

  if (shakeTime > 0 && !reduced.matches) {
    const sx = (Math.random() - 0.5) * shakePower * (shakeTime / 0.4);
    const sy = (Math.random() - 0.5) * shakePower * (shakeTime / 0.4);
    ctx.translate(sx, sy);
  }

  drawOceanBackground(ctx, width, height, reduced.matches ? 0 : clock, tideActive > 0 ? Math.min(1, tideActive / 3) : 0);

  // 环境上升气泡
  ctx.fillStyle = 'rgba(204, 246, 255, .28)';
  ctx.strokeStyle = 'rgba(225, 252, 255, .45)';
  ctx.lineWidth = 1;
  for (const b of bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 点击瞄准涟漪
  for (const r of ripples) {
    const p = r.age / r.life;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, (10 + p * 28) * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 按体型从小到大绘鱼，大鱼在视觉层次上更突出
  fishes.sort((a, b) => a.spec.length - b.spec.length);
  for (const fish of fishes) {
    drawFish(ctx, fish, scale, clock);
  }

  // 飞行中的渔网团与张开的渔网
  for (const b of bullets) drawNetBullet(ctx, b, scale, clock);
  for (const n of nets) drawExpandedNet(ctx, n, scale);

  // 捕鱼爆发粒子
  for (const p of particles) {
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.4 + alpha * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 飞向顶部的沙币
  for (const c of coins) {
    if (c.t >= 0) drawCoin(ctx, c, scale, clock);
  }

  // 漂浮收益字样
  for (const ft of floatTexts) {
    const alpha = Math.max(0, 1 - ft.age / ft.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${Math.round((ft.big ? 24 : 17) * Math.max(0.85, scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(26, 16, 4, .82)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.big ? '#ffe77b' : '#fff5c2';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // 瞄准虚线（仅在按住拖动或开启自动连发时淡淡提示）
  const c = cannonPos();
  if ((pointerDown || autoFire) && ready) {
    ctx.save();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = currentTier().glow;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();
    ctx.restore();
  }

  // 底部捕鱼炮台
  drawCannon(ctx, c.x, c.y, aimAngle, currentTier(), recoil, scale, clock);
  ctx.restore();
}

function frame(now) {
  const dt = lastFrame ? Math.min(0.05, Math.max(0, (now - lastFrame) / 1000)) : 0;
  lastFrame = now;
  if (!document.hidden) {
    step(dt);
    render();
  }
  requestAnimationFrame(frame);
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(360, Math.round(rect.height));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  scale = Math.max(0.58, Math.min(1.16, Math.min(width / 780, height / 540)));
}

// 交互绑定
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !ready) return;
  event.preventDefault();
  try { canvas.setPointerCapture(event.pointerId); } catch {}
  pointerDown = true;
  updateAim(event.clientX, event.clientY);
  fireAt(aimX, aimY);
});
canvas.addEventListener('pointermove', event => {
  updateAim(event.clientX, event.clientY);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, () => { pointerDown = false; });
}
canvas.addEventListener('wheel', event => {
  if (!ready) return;
  event.preventDefault();
  selectTier(tierIndex + (event.deltaY < 0 ? 1 : -1));
}, { passive: false });

byId('tier-down').addEventListener('click', () => selectTier(tierIndex - 1));
byId('tier-up').addEventListener('click', () => selectTier(tierIndex + 1));
byId('open-shop').addEventListener('click', () => openModal(shopDialog));
byId('quick-buy').addEventListener('click', () => openModal(shopDialog));
byId('no-net-cta').addEventListener('click', () => openModal(shopDialog));
byId('open-dex').addEventListener('click', () => openModal(dexDialog));
byId('open-help').addEventListener('click', () => openModal(helpDialog));
byId('refund-nets').addEventListener('click', refundAllNets);

byId('toggle-auto').addEventListener('click', event => {
  sound.unlock();
  sound.click();
  autoFire = !autoFire;
  event.currentTarget.setAttribute('aria-pressed', String(autoFire));
  if (autoFire) showToast('已开启自动连发，轻点水面即可调整瞄准方向', 2.2);
});

const soundBtn = byId('toggle-sound');
soundBtn.setAttribute('aria-pressed', String(sound.isEnabled()));
soundBtn.addEventListener('click', () => {
  soundBtn.setAttribute('aria-pressed', String(sound.toggle()));
});

for (const modal of [shopDialog, dexDialog, helpDialog]) {
  modal.querySelector('[data-close]')?.addEventListener('click', () => modal.close());
  modal.addEventListener('close', () => renderHud());
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom) {
      modal.close();
    }
  });
}

window.addEventListener('keydown', event => {
  if (!ready || event.altKey || event.ctrlKey || event.metaKey) return;
  if (shopDialog.open || dexDialog.open || helpDialog.open) return;
  if (event.key >= '1' && event.key <= String(NET_TIERS.length)) {
    selectTier(Number(event.key) - 1);
  } else if (event.code === 'ArrowLeft' || event.key === '-') {
    selectTier(tierIndex - 1);
  } else if (event.code === 'ArrowRight' || event.key === '+' || event.key === '=') {
    selectTier(tierIndex + 1);
  } else if (event.code === 'Space') {
    if (event.target.closest('button, a')) return;
    event.preventDefault();
    fireAt(aimX, aimY);
  } else if (event.code === 'KeyB') {
    openModal(shopDialog);
  }
});

async function refreshQuietly() {
  if (!ready || queueDepth > 0 || pendingNetSpend > 0) return;
  try {
    const data = await syncState();
    if (queueDepth === 0 && pendingNetSpend === 0) acceptSnapshot(data);
  } catch { /* 后台刷新失败不打断当前水域画面。 */ }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pointerDown = false;
    lastFrame = 0;
  } else {
    refreshQuietly();
  }
});
window.addEventListener('pageshow', event => { if (event.persisted) refreshQuietly(); });
updates?.addEventListener('message', ({ data }) => {
  if (queueDepth === 0 && pendingNetSpend === 0 && data?.result?.treasure) {
    acceptSnapshot(data.result);
  }
});

function showLoadError(message) {
  loadingText.textContent = message;
  const spinner = loadingEl.querySelector('.loading-spinner');
  if (spinner) spinner.hidden = true;
  if (!loadingEl.querySelector('button')) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = '重新连接';
    retry.addEventListener('click', () => location.reload());
    loadingEl.querySelector('.loading-card').append(retry);
  }
  loadingEl.hidden = false;
}

async function boot() {
  buildTierTabs();
  resize();
  aimX = width * 0.5;
  aimY = height * 0.42;
  new ResizeObserver(resize).observe(canvas);
  seedInitialOcean();
  requestAnimationFrame(frame);

  try {
    const data = await syncState();
    if (!data?.treasure || !data?.treeFish) throw new Error('捕鱼服务尚未就绪，请稍后重试。');
    acceptSnapshot(data);
    const savedIndex = NET_TIERS.findIndex(t => t.id === tf.tier);
    if (savedIndex >= 0) tierIndex = savedIndex;
    ready = true;
    loadingEl.hidden = true;
    renderHud();
    if (tf.nets === 0) {
      showToast('先点「买渔网」，用小院沙币购买渔网就能开捕啦！', 3.4);
    }
  } catch (error) {
    console.error('捕鱼达人初始化失败', error);
    showLoadError(error.message || '暂时无法连接沙沙的小院，请重试。');
  }
}

boot();
