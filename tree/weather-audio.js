import { isPaused } from './scene-motion.js?v=1.0.0';
import { isRainyWeather } from './season-schedule.mjs?v=1.2.0';

const rand = (min, max) => min + Math.random() * (max - min);
const pick = items => items[Math.floor(Math.random() * items.length)];
const BELLS = [523.25, 587.33, 659.25, 783.99, 880];

// 密集的小雨点预先合成，避免每秒在主线程上创建上百个音源。
function makeNoise(ctx, patter) {
  const rate = Math.min(ctx.sampleRate, 32000);
  const buffer = ctx.createBuffer(1, rate * (patter ? 7 : 5), rate);
  const samples = buffer.getChannelData(0);
  const decay = Math.exp(-1 / (.003 * rate));
  let hit = 0;
  for (let i = 0; i < samples.length; i++) {
    if (patter) {
      hit *= decay;
      if (Math.random() < 125 / rate) hit = Math.random() ** 2;
    }
    samples[i] = (Math.random() * 2 - 1) * (patter ? hit : 1);
  }
  return buffer;
}

function startWeather(ctx, scene, weather, air, patter, tracks) {
  const mix = ctx.createGain();
  const sources = new Set();
  const now = ctx.currentTime;
  mix.gain.setValueAtTime(0, now);
  mix.gain.linearRampToValueAtTime(.8, now + .8);
  mix.connect(ctx.destination);
  let timer;
  let nextAccent = 0;

  function start(source, at, end) {
    sources.add(source);
    source.onended = () => {
      sources.delete(source);
      if (!sources.size) {
        mix.disconnect();
        tracks.delete(track);
      }
    };
    if (source.buffer) source.start(at, Math.random() * source.buffer.duration);
    else source.start(at);
    if (end) source.stop(end);
  }

  function channel(pan) {
    const gain = ctx.createGain();
    if (ctx.createStereoPanner && pan) {
      const position = ctx.createStereoPanner();
      position.pan.value = pan;
      gain.connect(position).connect(mix);
    } else gain.connect(mix);
    return gain;
  }

  function noise(buffer, frequency, q, gain) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rand(.88, 1.08);
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter).connect(gain);
    return { source, filter };
  }

  // 每层风和雨从不同位置开始，起伏周期也错开，避免听到整段录音重播的接缝。
  function bed(hz, q, level, pan, drift, buffer = air) {
    const gain = channel(pan);
    const { source, filter } = noise(buffer, hz, q, gain);
    gain.gain.value = level;
    const wave = ctx.createOscillator();
    wave.frequency.value = drift;
    const volume = ctx.createGain();
    volume.gain.value = level * .32;
    wave.connect(volume).connect(gain.gain);
    const pitch = ctx.createGain();
    pitch.gain.value = 260;
    wave.connect(pitch).connect(filter.detune);
    start(wave, now);
    start(source, now);
  }

  function envelope(gain, at, level, attack, duration) {
    gain.setValueAtTime(0, at);
    gain.linearRampToValueAtTime(level, at + attack);
    gain.exponentialRampToValueAtTime(.00001, at + duration);
  }

  function swell(hz, to, level, pan, delay, attack, duration) {
    const gain = channel(pan);
    const { source, filter } = noise(air, hz, .72, gain);
    const at = ctx.currentTime + delay;
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    envelope(gain.gain, at, level, attack, duration);
    start(source, at, at + duration);
  }

  function tone(hz, to, level, pan, delay, duration, attack = .008) {
    const gain = channel(pan);
    const osc = ctx.createOscillator();
    const at = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + duration * .65);
    envelope(gain.gain, at, level, attack, duration);
    osc.connect(gain);
    start(osc, at, at + duration);
  }

  function bell(hz, level, pan, delay, duration) {
    // 金属管的高音先散，最后留下略有拍频的余响。
    tone(hz, hz, level, pan, delay, duration);
    tone(hz + 2.2, hz + 2.2, level * .34, pan, delay, duration * .85);
    tone(hz * 2.71, hz * 2.71, level * .2, pan, delay, duration * .36);
  }

  function drip(delay, level) {
    const pan = rand(-.72, .72);
    const hz = rand(480, 1280);
    swell(4100, 1200, level * 3, pan, delay, .002, .09);
    tone(hz, hz * 1.85, level, pan, delay + .007, .135, .003);
  }

  function thunder() {
    // 闪电的双闪结束后先到一声闷响，再从不同方向滚来逐渐变低的回声。
    const pan = rand(-.45, .45);
    const delay = rand(.08, .56);
    swell(760, 145, .27, pan, delay, .026, .86);
    swell(195, 64, .84, pan, delay + .04, .13, 3.6);
    for (let i = 0; i < 5; i++) {
      swell(rand(115, 260), 55, .48 / (1 + i * .32), rand(-.6, .6),
        delay + .28 + i * rand(.42, .63), rand(.08, .38), rand(2.5, 4.3));
    }
  }

  function breeze(strength) {
    const pan = rand(-.48, .4);
    swell(550, 240, .16 * strength, pan, 0, .6, 3.8);
    swell(3600, 1400, .055 * strength, -pan, .18, .54, 2.8);
    const note = pick(BELLS);
    bell(note, .038 * strength, pan, .23, 3.6);
    bell(pick(BELLS), .024 * strength, pan + .12, rand(.46, .84), 3);
    if (strength > .85) bell(note * 2, .012, pan, rand(.9, 1.32), 2);
  }

  function wildlife() {
    const pan = rand(-.7, .7);
    if (scene.dataset.period === 'night' || scene.dataset.period === 'dusk') {
      if (scene.dataset.season === 'winter') return;
      const hz = rand(3470, 4110);
      for (let i = 0; i < 4; i++) tone(hz, hz * .98, .006, pan, i * .079, .069, .021);
    } else {
      const hz = rand(1760, 2650);
      tone(hz, hz * 1.46, .022, pan, 0, .19, .043);
      tone(hz * 1.32, hz * .86, .017, pan, rand(.14, .21), .23, .036);
      if (Math.random() < .5) tone(hz * .91, hz * 1.21, .011, pan, .41, .16, .031);
    }
  }

  // 底声连续播放，近处的点缀只保留一个计时器。阵风、闪电和流星优先跟画面同步，
  // 减弱动态或没有动画事件时，仍能按较疏的节奏听到它们。
  function accent(strength = 1) {
    if (ctx.currentTime < nextAccent || isPaused()) return;
    clearTimeout(timer);
    let wait;
    switch (weather) {
      case 'rain':
        drip(0, rand(.023, .048));
        if (Math.random() < .62) drip(rand(.09, .38), .019);
        wait = rand(.55, 1.8);
        break;
      case 'storm':
        thunder();
        nextAccent = ctx.currentTime + 4;
        wait = rand(13, 16);
        break;
      case 'breeze':
        breeze(strength);
        nextAccent = ctx.currentTime + 2.8;
        wait = rand(10, 13);
        break;
      case 'fog':
        drip(0, .018);
        tone(420, 360, .012, -.43, .64, 1.4, .24);
        wait = rand(5, 10);
        break;
      case 'rainbow':
        drip(0, .022);
        for (let i = 0; i < 3; i++) bell(BELLS[i * 2] * 2, .015 - i * .003, i * .3 - .3, .22 + i * .23, 2.2);
        wait = rand(7, 12);
        break;
      case 'meteor': {
        const hz = pick(BELLS) * 2;
        tone(hz, hz * .5, .016, .42, 0, 2.6, .28);
        bell(hz * 1.5, .012, -.35, .38, 3.8);
        nextAccent = ctx.currentTime + rand(4, 7);
        wait = rand(8, 11);
        break;
      }
      case 'snow':
        swell(2100, 580, .024, rand(-.5, .5), 0, 1.1, 4.6);
        bell(pick(BELLS) * 3, .006, rand(-.65, .65), 1.16, 2.8);
        wait = rand(7, 14);
        break;
      case 'sunny':
        wildlife();
        wait = rand(3, 8);
        break;
      default:
        return;
    }
    timer = setTimeout(accent, wait * 1000);
  }

  if (patter) {
    const heavy = weather === 'storm';
    bed(heavy ? 460 : 850, .58, heavy ? .23 : .095, -.2, .072);
    bed(3200, .7, heavy ? .078 : .041, .28, .14);
    bed(4500, .68, heavy ? .32 : .22, -.52, .19, patter);
    bed(1750, .86, heavy ? .43 : .26, .54, .11, patter);
  } else if (weather === 'breeze') {
    bed(350, .62, .14, -.25, .12);
    bed(2360, .76, .044, .4, .21);
  } else if (weather === 'snow') {
    bed(245, .82, .073, .26, .053);
    bed(1460, 1.2, .014, -.4, .083);
  } else if (weather === 'fog') {
    bed(310, .86, .086, -.42, .05);
    bed(730, .75, .038, .35, .078);
  } else if (weather === 'meteor') {
    bed(290, 1.4, .068, -.28, .049);
    bed(1180, 1.7, .017, .37, .106);
  } else {
    bed(670, .72, .052, -.34, .068);
    bed(weather === 'rainbow' ? 1850 : 2800, .88, .021, .46, .16);
  }
  function onSky(event) {
    if (event.animationName === 'season-lightning' && weather === 'storm') accent();
    if (event.animationName === 'season-meteor' && weather === 'meteor' && event.target.closest('.season-sky')) accent();
  }
  if (weather === 'storm' || weather === 'meteor') scene.addEventListener('animationiteration', onSky);
  // 中途开声音或从弹窗回来时，等下一次实际闪电。无动画时独立安排第一声远雷。
  const thunderWait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 2600 : 12000;
  timer = setTimeout(accent, weather === 'storm' ? thunderWait : 960);
  const track = {
    weather,
    accent,
    stop(fade) {
      clearTimeout(timer);
      scene.removeEventListener('animationiteration', onSky);
      const at = ctx.currentTime;
      const level = mix.gain.value;
      mix.gain.cancelScheduledValues(at);
      mix.gain.setValueAtTime(level, at);
      mix.gain.linearRampToValueAtTime(0, at + fade);
      for (const source of sources) source.stop(at + fade);
    },
  };
  tracks.add(track);
  return track;
}

export function createWeatherAudio(scene, ctx) {
  let enabled = false;
  let air, patter, track;
  const tracks = new Set();

  function sync() {
    const weather = enabled && !isPaused() && ctx.state === 'running' ? scene.dataset.weather : null;
    if (!weather) {
      // 关声音时也要截断仍在淡出的旧天气，不能暂停手动敲铃和护卫共用的上下文。
      const fade = document.hidden || ctx.state !== 'running' ? 0 : .06;
      for (const playing of tracks) playing.stop(fade);
      track = null;
      return;
    }
    if (track?.weather === weather) return;
    track?.stop(.65);
    air ??= makeNoise(ctx, false);
    const rainy = isRainyWeather(weather);
    if (rainy) patter ??= makeNoise(ctx, true);
    track = startWeather(ctx, scene, weather, air, rainy ? patter : null, tracks);
  }

  new MutationObserver(sync).observe(scene, { attributes: true, attributeFilter: ['data-weather'] });
  document.addEventListener('garden:pause', sync);
  ctx.addEventListener('statechange', sync);
  return {
    setEnabled(on) {
      enabled = on;
      sync();
    },
    gust(strength) {
      if (track?.weather === 'breeze') track.accent(strength);
    },
  };
}
