// 使用 Web Audio 合成轻快的水下捕鱼与金币音效，无需额外加载音频文件。

const STORAGE_KEY = 'tree-fish-sound:v1';

export function createSound() {
  let ctx = null;
  let enabled = true;
  try {
    enabled = localStorage.getItem(STORAGE_KEY) !== '0';
  } catch { /* 隐私模式下沿用默认开启。 */ }

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, start, duration, { type = 'sine', gain = 0.08, endFreq = freq } = {}) {
    const audio = ensure();
    if (!audio) return;
    const osc = audio.createOscillator();
    const env = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.02, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env);
    env.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  return {
    isEnabled: () => enabled,
    unlock() { ensure(); },
    toggle() {
      enabled = !enabled;
      try { localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0'); } catch {}
      if (enabled) this.click();
      return enabled;
    },
    click() {
      const audio = ensure();
      if (!audio) return;
      tone(660, audio.currentTime, 0.06, { type: 'triangle', gain: 0.05, endFreq: 840 });
    },
    shoot(level = 1) {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      const base = 240 + level * 24;
      tone(base, now, 0.11, { type: 'triangle', gain: 0.075, endFreq: base * 2.1 });
      tone(base * 1.5, now + 0.02, 0.07, { type: 'sine', gain: 0.045, endFreq: base * 0.85 });
    },
    netOpen(level = 1) {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      tone(420 + level * 30, now, 0.14, { type: 'sine', gain: 0.04, endFreq: 190 });
    },
    catchSmall() {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      tone(880, now, 0.11, { type: 'sine', gain: 0.065 });
      tone(1174, now + 0.055, 0.14, { type: 'sine', gain: 0.065 });
    },
    catchBig() {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      [659, 784, 988, 1318].forEach((freq, i) => {
        tone(freq, now + i * 0.055, 0.18, { type: 'triangle', gain: 0.07 });
      });
    },
    catchBoss() {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      [523, 659, 784, 1046, 1318, 1568].forEach((freq, i) => {
        tone(freq, now + i * 0.06, 0.24, { type: 'triangle', gain: 0.08 });
      });
    },
    buy() {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      tone(740, now, 0.09, { type: 'sine', gain: 0.06 });
      tone(1108, now + 0.07, 0.16, { type: 'sine', gain: 0.07 });
    },
    tide() {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      tone(392, now, 0.34, { type: 'sine', gain: 0.06, endFreq: 523 });
      tone(587, now + 0.16, 0.38, { type: 'triangle', gain: 0.055, endFreq: 784 });
    },
    empty() {
      const audio = ensure();
      if (!audio) return;
      const now = audio.currentTime;
      tone(220, now, 0.12, { type: 'sawtooth', gain: 0.035, endFreq: 145 });
    },
  };
}
