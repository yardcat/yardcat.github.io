// 只在用户第一次操作后建立音频上下文，静音或切到后台时停掉电机声。
export function createSound() {
  let audio, master, motor;
  let enabled = true;

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!enabled || !Audio) return;
    try {
      if (!audio) {
        audio = new Audio();
        master = audio.createGain();
        master.gain.value = .33;
        master.connect(audio.destination);
      }
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch {
      enabled = false;
    }
  }

  function tone(hz, duration, delay = 0, end = hz, volume = .28, type = 'sine') {
    const at = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + duration + .01);
  }

  function play(name) {
    if (!enabled || !audio) return;
    if (name === 'win') {
      [523, 659, 784, 1047, 1319, 1568].forEach((hz, i) => {
        tone(hz, .48, i * .086);
        tone(hz * 2, .23, i * .086, hz * 2, .061);
      });
    } else if (name === 'close' || name === 'drop') {
      tone(530, .11, 0, 122, .45, 'triangle');
      tone(845, .083, .055, 280, .2, 'triangle');
    } else if (name === 'slip' || name === 'miss') {
      tone(493, .18);
      tone(329, .29, .115, 279);
    } else if (name === 'carry') {
      tone(659, .19);
      tone(988, .23, .11);
    } else if (name === 'lower') {
      tone(880, .16, 0, 441);
    } else if (name === 'tick') {
      tone(988, .11, 0, 988, .16);
    } else if (name === 'click') {
      tone(620, .1, 0, 820, .18);
    }
  }

  function running(active) {
    const wanted = enabled && audio && active;
    if (wanted && !motor) {
      const at = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(85, at);
      osc.frequency.exponentialRampToValueAtTime(163, at + .12);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(.087, at + .07);
      osc.connect(gain).connect(master);
      osc.start(at);
      motor = { osc, gain };
    } else if (!wanted && motor) {
      const at = audio.currentTime;
      motor.gain.gain.cancelScheduledValues(at);
      motor.gain.gain.setTargetAtTime(0, at, .025);
      motor.osc.stop(at + .14);
      motor = null;
    }
  }

  function toggle() {
    enabled = !enabled;
    unlock();
    if (master) master.gain.value = enabled ? .33 : 0;
    if (!enabled) running(false);
    play('click');
    return enabled;
  }
  return { unlock, running, play, toggle };
}
