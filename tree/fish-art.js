// 图鉴和缸内共用一张鳞纹图集。按物种取样，鱼池顺序调整时不会串色。
const SPECIES = [
  'crucian', 'minnow', 'loach', 'perch',
  'goldCarp', 'willowBass', 'rainCarp', 'iceSmelt',
  'thunderEel', 'fogTrout', 'ginkgoBream', 'dawnKoi',
  'rainbowKoi', 'starfish', 'frostSpirit', 'goldenDragon',
];
const ROWS = [0, 134, 267, 398, 540];
const frames = new Map(SPECIES.map((id, index) => {
  const row = Math.floor(index / 4);
  return [id, [(index % 4) * 240, ROWS[row], 240, ROWS[row + 1] - ROWS[row]]];
}));

let atlas;
let loading;
let school;

export function loadFishArt() {
  if (!loading) {
    const image = new Image();
    image.src = new URL('./fishing-school.webp?v=1.0.0', import.meta.url).href;
    loading = image.decode().then(() => {
      const sheet = document.createElement('canvas');
      sheet.width = 960;
      sheet.height = 540;
      const ctx = sheet.getContext('2d');
      ctx.drawImage(image, 0, 0, sheet.width, sheet.height);
      // 排除透明区的微弱底色，同时保留胸鳍和尾鳍的半透明鳍膜。
      const pixels = ctx.getImageData(0, 0, sheet.width, sheet.height);
      for (let i = 3; i < pixels.data.length; i += 4) {
        pixels.data[i] = (pixels.data[i] - 68) * 255 / 173;
      }
      ctx.putImageData(pixels, 0, 0);
      atlas = sheet;
    }).catch(() => {
      // 断网时保留本地鱼形，下次进入时可以重新加载。
      loading = null;
    });
  }
  return loading;
}

function profile(ctx, fish, length) {
  const frame = frames.get(fish.id);
  if (atlas && frame) {
    const height = length * frame[3] / frame[2];
    ctx.drawImage(atlas, ...frame, -length / 2, -height / 2, length, height);
    return;
  }
  const height = length * (fish.shape === 'eel' ? .085 : fish.shape === 'slim' ? .12 : .19);
  ctx.save();
  ctx.scale(length, height);
  ctx.fillStyle = fish.fin;
  ctx.fill(new Path2D('M-.21 0Q-.35 -.7 -.47 -.94L-.43 0L-.47 .94Q-.35 .7 -.21 0M-.13 -.6Q0 -1.6 .24 -.6Z'));
  const shade = ctx.createLinearGradient(0, -1, 0, 1);
  shade.addColorStop(0, fish.fin);
  shade.addColorStop(.45, fish.color);
  shade.addColorStop(1, fish.accent);
  ctx.fillStyle = shade;
  ctx.fill(new Path2D('M-.3 0Q.14 -1.94 .48 0Q.14 1.94 -.3 0Z'));
  ctx.restore();
  ctx.fillStyle = '#0a2236';
  ctx.beginPath();
  ctx.arc(length * .34, -height * .09, length * .022, 0, Math.PI * 2);
  ctx.fill();
}

export function fishPortrait(fish, locked = false) {
  const canvas = document.createElement('canvas');
  canvas.className = locked ? 'fish-art is-locked' : 'fish-art';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 240;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  ctx.translate(120, 72);
  function paint() {
    ctx.clearRect(-120, -72, 240, 144);
    profile(ctx, fish, 240);
    if (locked) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#395364';
      ctx.fillRect(-120, -72, 240, 144);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  paint();
  if (!atlas) loadFishArt().then(paint);
  return canvas;
}

// 两侧鳞纹贴在同一个椭圆截面的鱼身上，鳍膜在脊线外收薄。
// 身体波从头传到尾，鳗鱼的躯干也参与摆动，鲤鱼主要靠尾柄推进。
const vertex = `
  attribute vec3 point;
  uniform vec4 frame, pose, body, motion;
  uniform mediump vec2 size, viewSize;
  uniform float thrust;
  varying mediump vec2 uv;
  varying mediump vec3 normal;
  varying mediump vec2 screen;
  void main() {
    uv = frame.xy + frame.zw * point.xy;
    float u = point.x;
    float tail = 1.0 - u;
    float wave = motion.x - tail * motion.y;
    float flex = mix(tail * tail * tail, tail, motion.z) * thrust;
    vec2 section = vec2((u - body.x) / (0.966 - body.x), (point.y - 0.51) / body.y);
    float roundness = sqrt(max(0.0, 1.0 - dot(section, section)));
    float flank = point.z * roundness * body.z;
    float slope = 0.13 * flex * motion.y * cos(wave);
    vec3 p = vec3(u - 0.5 - flank * slope, (point.y - 0.5) * body.w, flank);
    p.z += flex * (0.135 * sin(wave) + motion.w * 0.19);
    p.y += 0.017 * flex * cos(wave) + 0.009 * sin(wave * 1.6) * (1.0 - roundness);
    p.x += 0.04 * flex * sin(wave) * sin(wave);
    vec3 n = normalize(vec3(section.x * 0.42 - slope * point.z, section.y, point.z * (0.14 + roundness)));
    float c = cos(pose.z), s = sin(pose.z);
    mat2 yaw = mat2(c, s, -s, c);
    p.xz = yaw * p.xz;
    n.xz = yaw * n.xz;
    float a = cos(pose.w), b = sin(pose.w);
    mat2 tilt = mat2(a, b, -b, a);
    p.xy = tilt * p.xy;
    n.xy = tilt * n.xy;
    normal = n;
    screen = pose.xy + p.xy * size.x * (1.0 + 0.14 * p.z);
    gl_Position = vec4(screen * vec2(2.0, -2.0) / viewSize + vec2(-1.0, 1.0),
                       size.y * 0.95 - 0.32 * p.z, 1.0);
  }
`;

const fragment = `
  precision mediump float;
  uniform sampler2D scales;
  uniform vec3 light;
  uniform vec2 size, viewSize;
  varying vec2 uv;
  varying vec3 normal;
  varying vec2 screen;
  void main() {
    vec4 pigment = texture2D(scales, uv);
    if (pigment.a < 0.04) discard;
    vec3 n = normalize(normal);
    vec3 sun = normalize(vec3(light.x - screen.x, -screen.y - 65.0, 95.0) * 0.01);
    float lit = max(dot(n, sun), 0.0);
    float axis = light.x + (0.5 - light.x / viewSize.x) * 1.3 * screen.y;
    float beam = 1.0 - smoothstep(24.0, 112.0 + screen.y * 0.42, abs(screen.x - axis));
    float irradiance = light.y * (0.36 + 0.64 * beam);
    float spec = pow(max(0.0, dot(n, normalize(sun + vec3(0.0,0.0,1.0)))), 24.0);
    float wave = sin(screen.x * 0.093 + screen.y * 0.061 + light.z)
               + cos(screen.y * 0.21 - screen.x * 0.046 - light.z * 1.4);
    float flicker = smoothstep(1.1, 1.93, wave);
    vec3 color = pigment.rgb * (0.78 + lit * (0.14 + 0.24 * irradiance));
    color += vec3(1.0, 0.98, 0.81) * (spec * 0.35 + flicker * lit * 0.26) * irradiance;
    color = mix(color, vec3(0.03,0.53,0.59), size.y * 0.19);
    color *= mix(vec3(0.42,0.63,0.81), vec3(1.0), light.y);
    gl_FragColor = vec4(color * pigment.a, pigment.a);
  }
`;

// 所有鱼共用两侧曲面和纹理，换页时不反复申请 WebGL 上下文。
function createSchool() {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const gl = canvas.getContext('webgl', { alpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program, 0, 'point');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('鱼缸切换到平面绘制', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const locations = {};
  for (const name of ['pose', 'motion', 'size', 'frame', 'body', 'light', 'viewSize', 'thrust']) {
    locations[name] = gl.getUniformLocation(program, name);
  }

  const points = [];
  const faces = [];
  const across = 36;
  const down = 20;
  for (const side of [1, -1]) {
    for (let y = 0; y <= down; y++) {
      for (let x = 0; x <= across; x++) {
        const i = points.length / 3;
        points.push(x / across, y / down, side);
        if (x && y) {
          const j = i - across - 1;
          faces.push(j - 1, j, i, j - 1, i, i - 1);
        }
      }
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
  gl.enable(gl.DEPTH_TEST);

  return (ctx, actors, { w: width, h: height, light }, t) => {
    if (gl.isContextLost()) return false;
    if (canvas.width !== ctx.canvas.width || canvas.height !== ctx.canvas.height) {
      canvas.width = ctx.canvas.width;
      canvas.height = ctx.canvas.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(locations.viewSize, width, height);
    gl.uniform3f(locations.light, light.x, light.night ? .24 : .4 + .6 * light.strength, t % 314);
    for (const actor of actors) {
      const { spec, px, py, yaw, pitch, length, depth, tailPhase } = actor;
      const [x, y, w, h] = frames.get(spec.id);
      const eel = spec.shape === 'eel';
      const slim = spec.shape === 'slim' || spec.id === 'goldenDragon';
      const center = spec.id === 'frostSpirit' ? .71 : eel ? .52 : .593;
      gl.uniform4f(locations.frame, (x + 1) / atlas.width, (y + 1) / atlas.height, (w - 2) / atlas.width, (h - 2) / atlas.height);
      gl.uniform4f(locations.body, center, eel ? .12 : slim ? .17 : .285, eel ? .043 : slim ? .061 : .095, h / w);
      gl.uniform4f(locations.motion, tailPhase, eel ? 8.6 : 4.3, eel ? .92 : .08, Math.sin(yaw));
      gl.uniform4f(locations.pose, px, py, yaw, pitch);
      gl.uniform1f(locations.thrust, actor.thrust);
      gl.uniform2f(locations.size, length, depth);
      gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
    }
    ctx.drawImage(canvas, 0, 0, width, height);
    return true;
  };
}

export function drawSchool(ctx, actors, water, t) {
  if (!actors.length) return;
  if (atlas && school === undefined) {
    try {
      school = createSchool();
    } catch {
      school = null;
    }
  }
  if (school && actors.every(actor => frames.has(actor.spec.id)) && school(ctx, actors, water, t)) return;
  // 部分内置浏览器没有 WebGL，沿用相同的物种、位置和游动轨迹。
  for (const actor of actors) {
    ctx.save();
    ctx.translate(actor.px, actor.py);
    ctx.rotate(actor.pitch);
    const facing = Math.cos(actor.yaw);
    ctx.scale(Math.sign(facing) * (.24 + .76 * Math.abs(facing)), 1);
    ctx.globalAlpha = 1 - actor.depth * .18;
    profile(ctx, actor.spec, actor.length);
    ctx.restore();
  }
}
