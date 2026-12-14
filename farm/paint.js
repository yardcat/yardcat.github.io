import { createWorld } from './world.js?v=1.2.0';

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// 同一套裁切坐标用于屏幕、细看和导出。偏移按原画宽高计，换比例后仍对准同一处笔触。
export function frame(aspect, imageAspect, view) {
  const w = Math.min(1, aspect / imageAspect) / view.zoom;
  const h = Math.min(1, imageAspect / aspect) / view.zoom;
  return [clamp(view.x, w / 2, 1 - w / 2), clamp(view.y, h / 2, 1 - h / 2), w, h];
}

const screenVertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(2.0 * p - 1.0, 0.0, 1.0);
}`;

const camera = `
uniform float clockTime;
mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}
`;

const palette = `
uniform int finish;
float lightness(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec3 paint(vec3 c, float grain, float edge) {
  float l = lightness(c);
  if (finish == 1) {
    c = floor((c - .5) * 14.0 + 7.7) / 14.0 + edge * .6;
  } else if (finish == 2) {
    c = mix(c, vec3(1., .94, .88), .22) + grain * .14;
  } else if (finish == 3) {
    c = mix(c, vec3(1., .985, .92), .12 + .25 * l) - abs(edge) * .5;
  } else if (finish == 4) {
    c = mix(vec3(l), c, 1.26) * vec3(1.1, .96, .81) + vec3(.03, .01, .06);
  } else if (finish == 5) {
    vec3 ink = mix(vec3(.055, .11, .13), vec3(1., .975, .88), smoothstep(.06, .84, l));
    c = mix(ink, c, .14) - .7 * abs(edge) + grain * .045;
  }
  return c;
}
`;

// 平面观赏与细看使用原画，三维漫游由独立的场景渲染器负责。
const background = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D art;
uniform vec4 crop;
uniform vec2 light;
uniform float shine;
${camera}
${palette}
void main() {
  vec2 p = crop.xy + (uv - .5) * crop.zw;
  vec2 delta = 1. / vec2(textureSize(art, 0));
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5;
  vec2 d = delta * (finish == 1 ? 2.6 : 1.);
  vec3 base = texture(art, p).rgb;
  vec3 a = texture(art, p + d).rgb;
  vec3 b = texture(art, p - d).rgb;
  vec3 c = texture(art, p + vec2(d.x, -d.y)).rgb;
  vec3 e = texture(art, p - vec2(d.x, -d.y)).rgb;
  vec2 slope = vec2(lightness(a - b), lightness(c - e));
  float edge = dot(slope, vec2(.6, .4));
  if (finish == 3 || finish == 1) base = (base * 2. + a + b + c + e) / 6.;
  vec3 col = paint(base, grain, edge);
  vec2 beam = light - uv;
  float glow = exp(-dot(beam, beam) * 12.);
  float relief = dot(slope, vec2(.42, .13) + beam * glow * 3.);
  float ripple = sin(87. * p.y + 3. * sin(20. * p.x + clockTime) + clockTime * 2.);
  float glint = max(0., ripple) * smoothstep(.48, .92, p.y) * .035;
  col += shine * (relief + glow * .08 + glint + .025 * sin(5. * p.x + clockTime));
  outColor = vec4(col, 1.);
}`;

// 每只鸟的两侧翅膀由肩、腕、翼尖组成。向下拍时伸展，上抬时腕部先收拢。
const birdVertex = `#version 300 es
${camera}
uniform vec4 crop;
out float shade;
const int corners[9] = int[9](0, 1, 2, 2, 1, 3, 2, 3, 4);
void main() {
  int index = gl_VertexID / 18;
  float n = float(index);
  int joint = corners[gl_VertexID % 9];
  float side = (gl_VertexID % 18 < 9) ? 1. : -1.;
  float flap = clockTime * (5.3 + n * .17) + n * 4.;
  float wrist = .22 + sin(flap) * .39;
  float extension = .84 - .14 * cos(flap);
  vec2 wing = vec2(0., -.21);
  if (joint == 1) wing = vec2(.02, -.04);
  if (joint == 2) wing = vec2(.36, wrist * .5 - .08);
  if (joint == 3) wing = vec2(.41, wrist * .5 + .06);
  if (joint == 4) wing = vec2(extension, wrist + .28 * sin(flap - .86));
  wing.x *= side;
  wing = turn(.28 * sin(clockTime * .8 + n) - .23) * wing;
  float flight = fract(.19 + clockTime * .021);
  float column = floor((n + 1.) * .5);
  float row = index % 2 == 0 ? -column : column;
  vec2 p = vec2(1.05 - flight * 1.35 + column * .044,
    .28 + row * .033 + .016 * sin(clockTime + n) + .06 * sin(6.28 * flight));
  p += wing * vec2(.008, -.014) * (1. + .25 * sin(n * 3.7));
  p = .5 + (p - crop.xy) / crop.zw;
  shade = .64 + .15 * sin(n + flap * .15);
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}`;

const birdFragment = `#version 300 es
precision highp float;
in float shade;
out vec4 outColor;
void main() { outColor = vec4(.07, .12, .17, shade); }`;

// 麦田里的光尘随风飘动。用顶点编号固定位置，暂停时无需更新粒子缓存。
const fleckVertex = `#version 300 es
uniform float clockTime;
uniform vec2 resolution;
out float opacity;
float hash(float n) { return fract(sin(n * 27.319) * 18321.32); }
void main() {
  float id = float(gl_VertexID) + 1.;
  float z = hash(id + 43.);
  float phase = hash(id + 7.) * 6.28 + clockTime * (.6 + z);
  float y = fract(hash(id + 5.) + clockTime * .017 * (.55 + z));
  float x = hash(id) + sin(phase) * .048 + clockTime * .017;
  vec2 p = vec2(fract(x), y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
  gl_PointSize = max(1., 4. * min(resolution.x, resolution.y) / 850. * (.35 + z));
  opacity = (.52 + .24 * sin(phase)) * smoothstep(0., .12, y) * (1. - smoothstep(.87, 1., y));
}`;

const fleckFragment = `#version 300 es
precision highp float;
in float opacity;
out vec4 outColor;
void main() {
  vec2 p = gl_PointCoord - .5;
  vec3 color = vec3(1., .93, .68);
  outColor = vec4(color, opacity * (1. - smoothstep(.07, .5, length(p))));
}`;

function makeProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return () => {
    gl.useProgram(program);
    return uniforms;
  };
}

function createGL(gl) {
  const useArt = makeProgram(gl, screenVertex, background);
  const drawWorld = createWorld(gl, makeProgram, palette);
  const useBirds = makeProgram(gl, birdVertex, birdFragment);
  const useFlecks = makeProgram(gl, fleckVertex, fleckFragment);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, axis, gl.MIRRORED_REPEAT);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  let source;

  function draw(image, view, width, height) {
    if (source !== image) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      source = image;
    }
    if (view.mode === 'walk') {
      drawWorld(view, width, height);
      return;
    }
    gl.viewport(0, 0, width, height);
    const u = useArt();
    gl.uniform1f(u.clockTime, view.time);
    gl.uniform1i(u.finish, view.style);
    const crop = frame(width / height, image.width / image.height, view);
    gl.uniform4fv(u.crop, crop);
    gl.uniform2fv(u.light, view.light);
    gl.uniform1f(u.shine, view.shine);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    const birds = useBirds();
    gl.uniform1f(birds.clockTime, view.time);
    gl.uniform4fv(birds.crop, crop);
    gl.drawArrays(gl.TRIANGLES, 0, 7 * 18);
    if (view.dust && view.mode !== 'zoom') {
      const f = useFlecks();
      gl.uniform1f(f.clockTime, view.time);
      gl.uniform2f(f.resolution, width, height);
      gl.drawArrays(gl.POINTS, 0, Math.round(view.dust * 190));
    }
    gl.disable(gl.BLEND);
  }
  return draw;
}

function createFlat(canvas) {
  const ctx = canvas.getContext('2d');
  const filters = ['none', 'contrast(1.25)', 'contrast(.84) brightness(1.2)', 'saturate(.75) brightness(1.15)',
    'sepia(.25) saturate(1.5)', 'grayscale(.88) sepia(.16) contrast(1.18)'];
  return (image, view, width, height) => {
    const [x, y, w, h] = frame(width / height, image.width / image.height, view);
    ctx.filter = filters[view.style];
    ctx.drawImage(image, (x - w / 2) * image.width, (y - h / 2) * image.height,
      w * image.width, h * image.height, 0, 0, width, height);
  };
}

export function createPainter(element) {
  let canvas = element;
  let render;
  let gl;
  try {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
    if (gl) render = createGL(gl);
  } catch (error) {
    console.warn('画面切换至二维模式', error);
    canvas = element.cloneNode(false);
    element.replaceWith(canvas);
    gl = null;
  }
  if (!gl) render = createFlat(canvas);

  function draw(image, view, width, height) {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    render(image, view, width, height);
  }

  // 导出和预览只在本帧借用画布，在浏览器合成下一帧之前还原屏幕尺寸。
  function capture(image, view, width, height, output) {
    if (gl && (gl.isContextLost() || Math.max(width, height) > gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))) {
      throw new Error('设备不支持此尺寸');
    }
    const w = canvas.width;
    const h = canvas.height;
    try {
      draw(image, view, width, height);
      if (output) {
        output.width = width;
        output.height = height;
        output.getContext('2d').drawImage(canvas, 0, 0);
      } else {
        return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      }
    } finally {
      draw(image, view, w, h);
    }
  }
  return { canvas, draw, capture, canWalk: !!gl };
}
