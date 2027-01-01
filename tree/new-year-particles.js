// 一个实例对应一个发光点，四个顶点组成带透明边缘的矩形。横纵半径可以不同。
const vertex = `#version 300 es
layout(location = 0) in vec4 rect;
layout(location = 1) in vec4 tint;
layout(location = 2) in vec2 corner;
uniform vec2 screen;
out vec2 uv;
flat out vec4 paint;
void main() {
  vec2 p = rect.xy + (corner * 2.0 - 1.0) * rect.zw;
  gl_Position = vec4(p * screen + vec2(-1.0, 1.0), 0.0, 1.0);
  uv = corner;
  paint = tint;
}`;

// 用 Canvas 版的黑色光斑作蒙版。红通道给出白芯占比，其余光量乘回烟花原色。
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
flat in vec4 paint;
uniform sampler2D sparkMask;
uniform sampler2D haloMask;
out vec4 result;
void main() {
  vec4 m = paint.a < 0.0 ? texture(haloMask, uv) : texture(sparkMask, uv);
  result = vec4(m.rgb + paint.rgb * (m.a - m.r), m.a) * abs(paint.a);
}`;

function initialize(gl, sprite) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (let i = 0; i < 2; i++) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprite('#000000', i === 1));
    gl.uniform1i(gl.getUniformLocation(program, i ? 'haloMask' : 'sparkMask'), i);
  }
  // 四个角共用静态缓冲区，烟花只需更新实例数据。
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.clearColor(0, 0, 0, 0);
  gl.disable(gl.DITHER);
  return gl.getError() === gl.NO_ERROR ? gl.getUniformLocation(program, 'screen') : null;
}

// 独立的透明画布只覆盖天空。WebGL 不可用时，主画布仍可直接逐粒绘制。
export function createParticleLayer(sprite) {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  let screen = initialize(gl, sprite);
  if (!screen) return null;
  const colors = new Map();
  let data = new Float32Array(8192 * 8);
  let used = 0, allocated = 0;
  let w = 1, h = 1, ready = false;
  function configure() {
    if (!screen) return;
    gl.viewport(0, 0, surface.width, surface.height);
    gl.uniform2f(screen, 2 / w, -2 / h);
    ready = gl.drawingBufferWidth === surface.width && gl.drawingBufferHeight === surface.height;
  }
  surface.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    ready = false;
    screen = null;
  });
  surface.addEventListener('webglcontextrestored', () => {
    allocated = 0;
    screen = initialize(gl, sprite);
    configure();
  });

  function resize(width, height, pixelsWide, pixelsHigh) {
    w = width;
    h = height;
    if (surface.width !== pixelsWide) surface.width = pixelsWide;
    if (surface.height !== pixelsHigh) surface.height = pixelsHigh;
    configure();
  }

  function begin() {
    used = 0;
    return ready && !gl.isContextLost();
  }

  function add(x, y, r, color, alpha, haze, ry) {
    if (y - ry >= h) return;
    if (used === data.length) {
      const larger = new Float32Array(data.length * 2);
      larger.set(data);
      data = larger;
    }
    let rgb = colors.get(color);
    if (!rgb) {
      const hex = parseInt(color.slice(1), 16);
      rgb = [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
      colors.set(color, rgb);
    }
    data[used++] = x;
    data[used++] = y;
    data[used++] = r;
    data[used++] = ry;
    data[used++] = rgb[0];
    data[used++] = rgb[1];
    data[used++] = rgb[2];
    data[used++] = haze ? -alpha : alpha;
  }

  function composite(target) {
    if (!used) return true;
    const growing = allocated < data.byteLength;
    if (growing) {
      allocated = data.byteLength;
      gl.bufferData(gl.ARRAY_BUFFER, allocated, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, used);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used / 8);
    // 只在新建或扩容时检查分配结果，避免正常绘制时逐帧等待显卡。
    if (growing && gl.getError() !== gl.NO_ERROR) {
      ready = false;
      return false;
    }
    target.globalAlpha = 1;
    target.drawImage(surface, 0, 0, w, h);
    return true;
  }

  return { resize, begin, add, composite };
}
