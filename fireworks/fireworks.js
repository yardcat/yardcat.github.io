const sky = document.querySelector('#sky');
const context = sky.getContext('2d');
const motion = document.querySelector('#motion');
const motionLabel = document.querySelector('#motion-label');
const dialogue = [...document.querySelectorAll('.dialogue')];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const palettes = [
  ['#f782ba', '#ffb4cd', '#fff0e1'],
  ['#ad93ff', '#d0b4ff', '#fff1ff'],
  ['#ffd08c', '#ffb372', '#fff2d4'],
];
const shells = [];
let dialogueAnimations = [];
let width = 0;
let height = 0;
let skyScale = 1;
let playing = !reduceMotion.matches;
let frame = 0;
let previousTime = 0;
let nextShell = 1.05;
let nextSide = 0;

function random(min, max) {
  return min + Math.random() * (max - min);
}

function launch(age = 0) {
  const left = nextSide++ % 2 === 0;
  const mobile = width < 550;
  const x = left ? random(.14, .31) : random(.71, .87);
  const duration = random(1.6, 2.2);
  const palette = palettes[nextSide % palettes.length];
  const sparks = Array.from({ length: 76 }, (_, index) => {
    const angle = (index + random(-.45, .45)) * Math.PI * 2 / 76;
    const speed = random(35, 105) * (index % 4 === 0 ? .58 : 1);
    return {
      x: Math.cos(angle) * speed,
      y: Math.sin(angle) * speed,
      color: palette[index % palette.length],
      glow: random(.45, 1),
      life: duration * random(.67, 1),
    };
  });
  shells.push({ x, y: random(.105, mobile ? .18 : .265), age, duration, sparks, light: palette[0] });
}

function draw() {
  context.clearRect(0, 0, width, height);
  context.globalCompositeOperation = 'lighter';
  for (const shell of shells) {
    const x = shell.x * width;
    const y = shell.y * height;
    if (shell.age < 0) {
      const distance = -shell.age * height * .6;
      context.globalAlpha = .7;
      context.strokeStyle = shell.light;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x, y + distance);
      context.lineTo(x + 3, y + distance + 12);
      context.stroke();
      continue;
    }

    const time = shell.age;
    const spread = (1 - Math.exp(-1.24 * time)) * 1.42;
    const trail = (1 - Math.exp(-1.24 * Math.max(0, time - .16))) * 1.42;
    const gravity = 17 * time * time;
    for (const spark of shell.sparks) {
      if (time > spark.life) continue;
      const opacity = (1 - time / spark.life) ** 1.36 * spark.glow;
      const headX = x + spark.x * spread * skyScale;
      const headY = y + (spark.y * spread + gravity) * skyScale;
      context.globalAlpha = opacity * .67;
      context.strokeStyle = spark.color;
      context.lineWidth = Math.max(.65, skyScale * 1.08);
      context.beginPath();
      context.moveTo(x + spark.x * trail * skyScale, y + (spark.y * trail + gravity - time * 5) * skyScale);
      context.lineTo(headX, headY);
      context.stroke();
      context.globalAlpha = opacity;
      context.fillStyle = spark.color;
      context.beginPath();
      context.arc(headX, headY, Math.max(.65, spark.glow * skyScale * 1.7), 0, Math.PI * 2);
      context.fill();
    }
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
}

function resize() {
  width = sky.clientWidth;
  height = sky.clientHeight;
  skyScale = Math.max(.48, Math.min(1.06, width / 900));
  const density = Math.min(devicePixelRatio || 1, 2);
  sky.width = Math.round(width * density);
  sky.height = Math.round(height * density);
  context.setTransform(density, 0, 0, density, 0, 0);
  draw();
}

function tick(time) {
  const elapsed = previousTime ? Math.min((time - previousTime) / 1000, .05) : 0;
  previousTime = time;
  nextShell -= elapsed;
  if (nextShell <= 0) {
    launch(-.45);
    nextShell = random(.85, 1.52);
  }
  for (const shell of shells) shell.age += elapsed;
  while (shells[0]?.age > shells[0]?.duration) shells.shift();
  draw();
  frame = requestAnimationFrame(tick);
}

function setPlaying(value) {
  playing = value;
  motion.dataset.paused = String(!playing);
  motionLabel.textContent = playing ? '暂停烟花' : '继续烟花';
  cancelAnimationFrame(frame);
  previousTime = 0;
  if (playing) frame = requestAnimationFrame(tick);
}

function replay() {
  dialogueAnimations.forEach(animation => animation.cancel());
  if (reduceMotion.matches) return;
  dialogueAnimations = dialogue.map((bubble, index) => bubble.animate([
    { opacity: 0, transform: 'translateY(8px) scale(.98)' },
    { opacity: 1, transform: 'translateY(0) scale(1)' },
  ], { delay: 100 + index * 460, duration: 360, easing: 'ease-out', fill: 'backwards' }));
}

resize();
launch(.54);
launch(.68);
draw();
new ResizeObserver(resize).observe(sky);
setPlaying(playing);

motion.addEventListener('click', () => setPlaying(!playing));
reduceMotion.addEventListener('change', event => setPlaying(!event.matches));
document.querySelector('#replay').addEventListener('click', replay);
document.querySelector('#launch').addEventListener('click', () => {
  if (!playing) shells.length = 0;
  launch(playing ? .08 : .55);
  draw();
});
