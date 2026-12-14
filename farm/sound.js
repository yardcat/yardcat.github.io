// 每幅画用不同的调和节奏。五声音阶让手指即兴弹出的音也能与伴奏相合。
const scores = [
  ['风车慢转', 50, .47], ['水面来信', 53, .64], ['月亮的船', 45, .72], ['向灯塔', 43, .53],
  ['枫叶落下', 48, .51], ['春水谣', 55, .58], ['蓝调街灯', 46, .61], ['初雪清晨', 52, .76],
];
const notes = [0, 2, 4, 7, 9];
const melody = [0, 3, 5, 7, 8, 5, 3, 5, 4, 6, 8, 9, 6, 4, 3, 1];

export function createSound(refresh, notify) {
  const player = new Audio();
  let context, master, timer, fileUrl, filename;
  let index = 0;
  let active = false;
  let volume = .55;
  let step = 0;
  let lastKey = -1;
  let lastTime = 0;
  let generation = 0;
  player.loop = true;

  function update() {
    refresh(active, filename || '《' + scores[index][0] + '》 · 钟琴与弦音', !!fileUrl);
  }

  function setVolume(value) {
    volume = value;
    player.volume = value;
    if (master) master.gain.setTargetAtTime(value, context.currentTime, .04);
  }

  function init() {
    context = new (window.AudioContext || window.webkitAudioContext)();
    master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
    const delay = context.createDelay();
    const echo = context.createGain();
    delay.delayTime.value = .36;
    echo.gain.value = .24;
    master.connect(delay).connect(echo).connect(context.destination);
    echo.connect(delay);
  }

  function playNote(degree, strength, duration) {
    const midi = scores[index][1] + notes[degree % 5] + Math.floor(degree / 5) * 12;
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const now = context.currentTime;
    for (const [ratio, level] of [[1, 1], [2.002, .23], [3.01, .07]]) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.frequency.value = hz * ratio;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(strength * level, now + .035);
      const end = now + duration / Math.sqrt(ratio);
      envelope.gain.exponentialRampToValueAtTime(.0001, end);
      oscillator.connect(envelope).connect(master);
      oscillator.start(now);
      oscillator.stop(end + .01);
    }
  }

  function phrase() {
    if (!active || fileUrl) return;
    if (step % 4 === 0) playNote([0, 4, 3, 1][(step / 4) % 4], .16, 4);
    if (step % 8 !== 7) playNote(5 + melody[(step + 2 * index) % melody.length], .085, 2.9);
    step++;
    timer = setTimeout(phrase, scores[index][2] * 1000);
  }

  function stop() {
    generation++;
    active = false;
    clearTimeout(timer);
    player.pause();
    if (context) context.suspend();
    update();
  }

  async function toggle() {
    if (active) return stop();
    const token = ++generation;
    try {
      if (fileUrl) await player.play();
      else {
        if (!context) init();
        await context.resume();
      }
      if (token !== generation) return;
      active = true;
      phrase();
      update();
    } catch {
      if (token !== generation) return;
      stop();
      notify('无法播放，请检查浏览器声音权限或换一首音乐');
    }
  }

  function useFile(file) {
    const resume = active;
    stop();
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = file && URL.createObjectURL(file);
    filename = file?.name;
    if (fileUrl) player.src = fileUrl;
    else player.removeAttribute('src');
    update();
    if (file || resume) toggle();
  }

  function strum(x) {
    if (!active || fileUrl) return;
    const key = Math.floor(x * 12);
    if (key === lastKey || context.currentTime - lastTime < .12) return;
    lastTime = context.currentTime;
    lastKey = key;
    playNote(7 + key, .08, 1.7);
  }

  function select(scene) {
    index = scene;
    step = 0;
    update();
  }

  setVolume(volume);
  return { toggle, select, strum, setVolume, useFile };
}
