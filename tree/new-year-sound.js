const SETTING = 'garden-new-year-sound:v1';
const TRACKS = ['launch', 'burst', 'thunder', 'crackle'];
const rand = (low, high) => low + (high - low) * Math.random();

// 与画面共用本轮抽好的发射时刻和位置。短促的噼啪声从长录音的不同位置截取。
function soundScore({ shells, fountains, greeting }) {
  const cues = [];
  function add(at, name, x, level, rate = 1, span = Infinity, offset = 0) {
    cues.push({ at, name, pan: (x - .5) * 1.5, level, rate, span, offset });
  }
  function crackle(at, x, seconds, volume) {
    // 长金雨分段接续，保留细碎爆响的原始速度，越接近尾声越轻。
    const count = Math.ceil(seconds / 5.25);
    const step = seconds / count;
    for (let i = 0; i < count; i++) {
      const rate = rand(.94, 1.07);
      const span = step + (i + 1 < count ? .09 : 0);
      const gain = volume * (1 - .48 * i / count);
      add(at + step * i, 'crackle', x, gain, rate, span, rand(0, Math.max(0, 6.06 - span * rate)));
    }
  }
  for (const { at, x, shape, size, life, flight } of shells) {
    const power = Math.min(1, size / .26);
    const heavy = shape === 'brocade' || shape === 'crackle' || shape === 'bouquet';
    const volume = shape === 'curtain' ? power * .54 : power;
    add(at - flight, 'launch', x, .19 * volume, rand(.93, 1.06), flight);
    add(at, heavy ? 'thunder' : 'burst', x, .64 * volume, rand(.86, 1.13) + (1 - power) * .42);
    if (shape === 'brocade') crackle(at + .56, x, life - .86, .64 * power);
    else if (shape === 'curtain') crackle(at + .24, x, life - .54, .065);
    else if (shape === 'willow' || shape === 'glitter') crackle(at + .45, x, life - 1.08, .41 * power);
    else if (shape === 'crackle' || shape === 'crossette') crackle(at + .57, x, 1.62, .57 * power);
    else if (shape === 'bouquet') {
      add(at + .78, 'burst', x - .08, .23, 1.36);
      add(at + .99, 'burst', x + .08, .21, 1.51);
    }
  }
  for (const [at, x, flight] of greeting) {
    add(at - flight, 'launch', x, .15, 1.04, flight);
    add(at, 'burst', x, .35, rand(1, 1.28));
    crackle(at + .15, x, 1.27, .25);
  }
  for (const { at, kind, life, pulses } of fountains) {
    if (kind === 'waterfall') {
      crackle(at + .15, .32, life - .63, .29);
      crackle(at + .42, .68, life - .77, .29);
      continue;
    }
    if (kind === 'water') {
      add(at, 'spray', .5, .18, 1, life);
      for (const pulse of pulses) {
        add(at + pulse.at, 'hiss', pulse.x, .135 * pulse.power, rand(.91, 1.1), .64);
      }
      continue;
    }
    if (kind === 'fan') {
      crackle(at, .5, 1.5, .24);
      continue;
    }
    add(at, 'thunder', .5, kind === 'dome' ? .5 : .32, rand(.85, 1.1));
    crackle(at + .14, .5, kind === 'dome' ? 3.7 : 2.58, .42);
  }
  return cues.sort((a, b) => a.at - b.at);
}

// 低频水流叠加细碎的喷雾声，随水柱的起落变化。
function sprayBuffer(ctx) {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 11.5, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let flow = 0, spray = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const noise = Math.random() * 2 - 1;
      flow += .042 * (noise - flow);
      spray += .35 * (noise - spray);
      const pressure = Math.min(1, t * .86, (buffer.duration - t) * .54);
      data[i] = pressure * (.78 + .13 * Math.sin(2.16 * t + channel * 2)) * (flow * 1.36 + spray * .28);
    }
  }
  return buffer;
}

// 高压阀刚打开时有一次急促的嘶声，随雾团散开快速衰减。
function hissBuffer(ctx) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .74), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let high = 0, low = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    const noise = Math.random() * 2 - 1;
    high += .62 * (noise - high);
    low += .14 * (noise - low);
    const pressure = Math.min(1, t * 64) * Math.exp(-t * 4.2);
    data[i] = (high - low) * pressure;
  }
  return buffer;
}

export function createFireworkSound(getAudioContext, button) {
  const buffers = new Map();
  const loading = new Set();
  const voices = new Map();
  const label = button.querySelector('span');
  let ctx, output, cues;
  let wanted = true;
  try { wanted = localStorage.getItem(SETTING) !== 'off'; } catch { /* 仅当前页面 */ }

  function audible() {
    return wanted && ctx?.state === 'running';
  }

  function display() {
    const on = audible();
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? '关闭烟花音效' : '开启烟花音效';
    label.textContent = on ? '音效开' : '开启音效';
  }

  // 只停止本场的声音，天气、风铃与小院其它声音仍共用原来的 AudioContext。
  function pause() {
    for (const [cue, voice] of voices) {
      voice.stop();
      cue.started = false;
    }
    voices.clear();
  }

  async function load(name) {
    if (buffers.has(name) || loading.has(name)) return;
    loading.add(name);
    try {
      const url = new URL('./yard-art/fireworks/' + name + '.mp3?v=1', import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      buffers.set(name, await ctx.decodeAudioData(await response.arrayBuffer()));
    } catch (error) {
      console.warn('烟花音效未能加载', name, error);
    } finally {
      loading.delete(name);
    }
  }

  function prepare(gesture) {
    try {
      if (!ctx) {
        ctx = getAudioContext();
        output = ctx.createDynamicsCompressor();
        output.threshold.value = -12;
        output.ratio.value = 5;
        output.connect(ctx.destination);
        ctx.addEventListener('statechange', () => {
          if (!audible()) pause();
          display();
        });
      }
      if (gesture && ctx.state !== 'running') ctx.resume().catch(display);
      for (const name of TRACKS) load(name);
      if (!buffers.has('spray')) buffers.set('spray', sprayBuffer(ctx));
      if (!buffers.has('hiss')) buffers.set('hiss', hissBuffer(ctx));
    } catch {
      button.hidden = true;
    }
  }

  function schedule(cue, buffer, time) {
    const elapsed = Math.max(0, time - cue.at);
    const length = Math.min(cue.span, (buffer.duration - cue.offset) / cue.rate) - elapsed;
    if (length <= .025) return;
    // 网络慢或中途开声时接入当前的余响，不补放已过去的爆点。
    const start = ctx.currentTime + Math.max(0, cue.at - time);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = cue.rate;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(cue.level, start + Math.min(length * .2, elapsed > .04 ? .022 : .003));
    level.gain.setValueAtTime(cue.level, start + length - Math.min(.14, length * .4));
    level.gain.linearRampToValueAtTime(0, start + length);
    source.connect(level);
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = cue.pan;
      level.connect(pan).connect(output);
    } else level.connect(output);
    source.onended = () => {
      if (voices.get(cue) === source) voices.delete(cue);
      source.disconnect();
      level.disconnect();
    };
    voices.set(cue, source);
    source.start(start, cue.offset + elapsed * cue.rate);
    source.stop(start + length);
  }

  function tick(time) {
    if (!cues || !audible()) return;
    for (const cue of cues) {
      if (cue.at > time + .055) break;
      if (cue.started || !buffers.has(cue.name)) continue;
      cue.started = true;
      schedule(cue, buffers.get(cue.name), time);
    }
  }

  button.addEventListener('click', () => {
    wanted = !audible();
    try { localStorage.setItem(SETTING, wanted ? 'on' : 'off'); } catch { /* 仅当前页面 */ }
    if (wanted) prepare(true);
    else pause();
    display();
  });
  function unlock(event) {
    if (!cues || !wanted || audible() || !event.isTrusted || event.target.closest?.('button, a, input, dialog')) return;
    prepare(true);
  }

  return {
    start(score, replay) {
      cues = soundScore(score);
      button.hidden = false;
      if (wanted) prepare(replay);
      display();
      document.addEventListener('click', unlock);
      document.addEventListener('keydown', unlock);
    },
    tick, pause,
    stop() {
      pause();
      cues = null;
      button.hidden = true;
      document.removeEventListener('click', unlock);
      document.removeEventListener('keydown', unlock);
    },
  };
}
