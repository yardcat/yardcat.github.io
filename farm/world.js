import { buildScenery } from './scenery.js?v=1.4.0';
import { heightAt, house, pathAt, startZ } from './land.js?v=1.4.0';

const eyeHeight = 1.64;
const halfView = aspect => .63 * Math.min(1, (16 / 9) / aspect);

// 将原画裁切后的墙脚位置反投影为视角，横竖屏入场和复位都对准同一个点。
export function openingCamera(aspect, [cx, cy, width, height]) {
  const z = startZ, x = pathAt(z);
  const dx = house.x - x, dz = house.z - house.halfDepth - z;
  const span = halfView(aspect);
  const horizontal = (house.focus[0] - cx) * 2 * span * aspect / width;
  const vertical = (cy - house.focus[1]) * 2 * span / height;
  const shift = Math.atan(horizontal);
  const yaw = Math.atan2(dx, dz) - shift;
  const depth = Math.hypot(dx, dz) * Math.cos(shift);
  const pitch = Math.atan(vertical) - Math.atan2(house.floor - heightAt(x, z) - eyeHeight, depth);
  return { x, z, yaw, pitch };
}

// 两个着色器共享太阳方向和正交投影。将阴影集中在房子和近处的田野。
const lighting = `
const vec3 sun = vec3(-.533, .728, -.431);
vec3 lightSpace(vec3 p) {
  vec3 q = p - vec3(0., 3., 12.);
  vec3 right = normalize(cross(sun, vec3(0., 1., 0.)));
  return vec3(dot(q, right) / 36., dot(q, cross(right, sun)) / 36., -dot(q, sun) / 70.);
}
`;

// 从原画只取云天，到树冠之前过渡到环绕全景。顶点和像素使用同一套天球坐标，
// 亮云向内起伏，沿地面走动时云层与蓝天之间会有视差。
const dome = `
uniform highp sampler2D art;
uniform highp sampler2D panorama;
const vec3 center = vec3(0., 0., 10.);
vec3 skyColor(vec3 n, float level) {
  float angle = atan(n.x, n.z + .000001);
  float h = asin(clamp(n.y, -1., 1.));
  // 接缝放在正面云带背后。天顶单独按球面水平分量取样，避免经线在极点挤成一束。
  float u = fract((angle + .69) / 6.283185);
  float v = max(.015, .985 - h * 1.16);
  vec3 sky = textureLod(panorama, vec2(1. - u, v), level).rgb;
  vec3 blue = textureLod(panorama, vec2(.68 + .19 * sin(angle), v), level).rgb;
  sky = mix(blue, sky, smoothstep(0., .084, min(u, 1. - u)));
  vec2 streaks = vec2(.68 + .225 * sin(angle * 1.5 - .32), v);
  float east = smoothstep(-.35, -.12, angle) * (1. - smoothstep(.85, 1.64, angle));
  sky = mix(sky, textureLod(panorama, streaks, level).rgb, east);
  vec2 pole = vec2(.66, .23) + n.xz * vec2(.27, .25);
  sky = mix(sky, textureLod(panorama, pole, level).rgb, smoothstep(.57, .84, h));
  sky = mix(vec3(.57, .78, .945), sky, smoothstep(-.13, .075, h));
  vec2 front = mat2(.982, -.189, .189, .982) * n.xz;
  vec2 p = vec2(.544, .485) + vec2(front.x, -n.y) * vec2(.418, .721) / max(.32, front.y);
  float mask = smoothstep(.37, .59, front.y) * smoothstep(-.02, .06, p.x)
    * (1. - smoothstep(.605, .665, p.x)) * smoothstep(-.005, .054, p.y)
    * (1. - smoothstep(.388, .45, p.y));
  return mix(sky, textureLod(art, p, level).rgb, mask);
}
`;

const vertex = `#version 300 es
precision highp float;
${dome}
layout(location=0) in vec3 position;
layout(location=1) in vec3 color;
layout(location=2) in float detail;
layout(location=3) in vec4 root;
uniform int kind;
uniform float altitude;
uniform vec4 eye;
uniform vec2 span;
uniform float clockTime;
out vec3 tint;
out vec3 anchor;
out float edge;
out float distanceToEye;
mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}
void main() {
  vec3 pos = position;
  tint = color;
  edge = detail;
  if (kind == 0) {
    vec3 cloud = skyColor(normalize(position - center), 3.);
    pos = center + (position - center) * (1. - .18 * smoothstep(.44, .94, cloud.r));
  }
  if (kind == 5) {
    float t = clockTime * .054 + 2.05;
    float flap = clockTime * 5.7 + floor(position.x + .5) * 1.7;
    pos.y += detail * (.39 * sin(flap) - detail * .10 * cos(flap));
    pos.xz = turn(t) * (pos.xz + vec2(-32., 0.));
    pos += vec3(0., 14.5 + sin(t * 3.) * 1.5, 10.);
  }
  if (kind == 6) {
    float phase = root.x * 1.4 + root.z * .63 - clockTime * 2.1;
    float wind = sin(phase) + .32 * sin(root.x * 3.8 + clockTime * 3.);
    pos.x *= .72 + .54 * fract(root.w * 23.);
    pos.xz = turn((root.w - .5) * 2.34 + .37 * sin(root.z)) * pos.xz;
    pos.x += detail * pos.y * (wind + .48);
    pos.z += detail * pos.y * .35 * sin(phase + .5);
    pos.y *= .73 + .46 * fract(root.w * 17.);
    pos.y += pos.x * (.26 * fract(root.w * 13.) - .13);
    float meadow = smoothstep(-2., 6., root.z) * (1. - smoothstep(16., 23., root.z));
    pos.y *= 1. - meadow * (.52 + .13 * sin(root.x * .68 + root.z * .7));
    tint *= vec3(.93 + .16 * root.w, .76 + .32 * fract(root.w * 7.), .75 + .42 * root.w);
    pos += root.xyz;
  }
  if (kind == 7) {
    float t = clockTime * .58 + detail;
    pos += vec3(.68 * sin(t), .32 * cos(t * 2.), .47 * sin(t * 1.3));
    tint *= 1. + .14 * sin(t * 3.);
  }
  anchor = pos;
  vec3 rel = pos - vec3(eye.x, altitude, eye.y);
  distanceToEye = length(rel);
  rel.xz = turn(-eye.z) * rel.xz;
  rel.yz = turn(eye.w) * rel.yz;
  gl_Position = vec4(rel.xy / span, rel.z * 1.00025 - .10001, rel.z);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
in vec3 anchor;
in vec3 tint;
in float edge;
in float distanceToEye;
${dome}
uniform sampler2D oils;
uniform sampler2D limewash;
uniform sampler2DShadow shadeMap;
uniform bool hasShadow;
uniform float shine;
uniform float clockTime;
uniform int kind;
out vec4 outColor;
${lighting}

float randomAt(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031, .103, .0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}
float noiseAt(vec2 p) {
  vec2 f = fract(p);
  vec2 i = floor(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(randomAt(i), randomAt(i + vec2(1., 0.)), f.x),
             mix(randomAt(i + vec2(0., 1.)), randomAt(i + 1.), f.x), f.y);
}

float visibility(vec3 p, float diffuse) {
  vec3 uv = lightSpace(p) * .5 + .5;
  if (!hasShadow || min(uv.x, uv.y) <= .002 || max(uv.x, uv.y) >= .998) return 1.;
  uv.z -= .00042 + .0006 * (1. - diffuse);
  vec2 d = vec2(.00039, .00039);
  return .25 * (texture(shadeMap, uv + vec3(d, 0.)) + texture(shadeMap, uv - vec3(d, 0.))
    + texture(shadeMap, uv + vec3(d.x, -d.y, 0.)) + texture(shadeMap, uv + vec3(-d.x, d.y, 0.)));
}
`;

const surface = `
// 画材图集按左上、右上、左下、右下存麦浪、土路、灰泥与柏叶。
// 镜像重复时留出边距，避免相邻色块在多级纹理中串色。
vec3 pigment(vec2 tile, vec2 st) {
  st += .064 * sin(st.yx * 4.3 + st * 1.6);
  vec2 f = 1. - abs(fract(st * .5) * 2. - 1.);
  return texture(oils, tile * .5 + .014 + f * .472).rgb;
}

// 正面直接取原画的颜色，走近时叠上石灰墙的细笔触。背面和檐侧独立受光。
vec3 cottagePaint(vec3 normal, out float relief) {
  vec2 st = abs(normal.y) > .7 ? anchor.xz : vec2(abs(normal.x) > .7 ? anchor.z : anchor.x, -anchor.y);
  float diffuse = max(0., dot(normal, sun));
  float shade = visibility(anchor, diffuse);
  if (edge > 1.5) {
    vec3 red = pigment(vec2(0.), st * vec2(.82, 1.5));
    relief = (red.g - .57) * .28;
    return tint * (.51 + .69 * red.g) * (.86 + .35 * shade * diffuse);
  }
  vec2 uv = fract(st * vec2(.31, .46) * .5);
  vec3 coat = texture(limewash, 1. - abs(uv * 2. - 1.)).rgb;
  relief = (lightness(coat) - .73) * .15;
  if (edge < .5) {
    vec3 original = texture(art, tint.xy).rgb;
    float nearWall = 1. - smoothstep(3., 19., distanceToEye);
    vec3 brush = (coat - vec3(.87, .72, .55)) * .33;
    return original * (1. + nearWall * brush) * (.95 + .05 * shade);
  }
  return tint * (.45 + .69 * coat) * (.75 + .42 * shade * diffuse);
}

vec3 terrain(vec3 base, vec2 q) {
  float wild = noiseAt(q * 2.8);
  float apron = max(abs(q.x + 1.2) - 5.35, abs(q.y - 22.) - 4.25);
  float field = smoothstep(-.17, .18, min(apron, edge) + (wild - .5) * .34);
  vec2 flow = q + .17 * vec2(sin(q.y * 2.), sin(q.x * 2. + q.y));
  vec3 gold = pigment(vec2(0.), flow * vec2(.25, -.33));
  vec3 soil = pigment(vec2(1., 0.), vec2(flow.x * .82 - .19 * flow.y, -flow.y * .49 + flow.x * .34));
  float rut = smoothstep(.04, .19, abs(abs(edge + .68) - .39));
  vec3 dirt = soil * vec3(1.09, 1.06, .89) * (.78 + .23 * rut + .16 * wild);
  float verge = smoothstep(-.39, .13, min(apron, edge) + .16 * (wild - .5));
  dirt = mix(dirt, gold * vec3(.54, .55, .66), verge);
  vec3 meadow = mix(base, gold, .64) * (.81 + .28 * wild);
  float radius = length(q - center.xz);
  meadow = mix(meadow, base, smoothstep(26., 52., radius) * .78);
  vec3 rock = pigment(vec2(1.), vec2(q.x + q.y * .3, -anchor.y * 2.) * .087);
  vec3 hills = mix(vec3(.035, .19, .56), vec3(.41, .56, .78), rock.g + wild * .18);
  meadow = mix(meadow, hills, smoothstep(48., 69., radius));
  return mix(dirt, meadow, max(field, smoothstep(43., 59., radius)));
}

void main() {
  vec3 normal = normalize(cross(dFdy(anchor), dFdx(anchor)));
  vec3 base = tint;
  vec2 grainPos = anchor.xz + anchor.y * vec2(.41, .83);
  float grain = randomAt(floor(grainPos * 137.)) - .5;
  float highlight = 0.;
  if (kind == 0) {
    vec3 n = normalize(anchor - center);
    float halo = pow(max(dot(n, normalize(vec3(-74., 101., -53.))), 0.), 26.);
    base = skyColor(n, 0.) + vec3(.58, .36, .18) * halo;
  } else if (kind == 2) {
    base = vec3(1., .98, .81);
  } else if (kind == 4) {
    base = cottagePaint(normal, highlight);
  } else if (kind != 7) {
    float diffuse = max(0., dot(normal, sun));
    float shadow = kind == 5 ? 1. : visibility(anchor, diffuse);
    if (kind == 1) {
      base = terrain(base, anchor.xz);
    } else if (kind == 3) {
      vec2 st = vec2(anchor.x + anchor.z * .67, -anchor.y + anchor.x * .23);
      vec3 leaves = pigment(vec2(1.), st * vec2(.64, .25));
      float foliage = 1. - smoothstep(.05, .18, tint.r - tint.g);
      base = mix(tint, leaves * vec3(.96, 1.09, .72), foliage * .62);
      diffuse = .16 + .71 * diffuse;
      highlight = (leaves.g - .26) * .21 * foliage;
    } else if (kind == 6) {
      vec2 st = vec2(anchor.x + anchor.z * .51, -anchor.y + anchor.z * .25);
      vec3 gold = pigment(vec2(0.), st * vec2(1.22, .87));
      float straw = smoothstep(.3, .61, tint.g);
      base = mix(tint, gold * (.44 + tint.g * .66), .28 * straw);
      base *= 1. + .33 * (gold.g - .61);
      diffuse = .42 + abs(dot(normal, sun)) * .4;
      base *= .98 + .12 * sin(anchor.x * 1.3 + anchor.z * .73 + .4 * sin(clockTime));
      highlight = straw * (.064 * sin(anchor.x * 3.4 + anchor.z - clockTime * 2.) + (gold.g - .6) * .23);
    }
    vec3 ambient = vec3(.73, .716, .81);
    vec3 light = mix(ambient, vec3(1.14, 1.12, 1.05), diffuse * shadow);
    base *= light;
    float haze = smoothstep(24., 128., distanceToEye);
    base = mix(base, vec3(.55, .69, .94), .46 * haze);
  }
  vec3 col = paint(base + highlight * (.25 + shine), grain, highlight);
  outColor = vec4(col + grain * .025, 1.);
}`;

// 房屋和树木不动，深度纹理在首次入画时生成一次。
function shadows(gl, makeProgram, ranges) {
  const useShadow = makeProgram(gl, `#version 300 es
layout(location=0) in vec3 position;
${lighting}
void main() { gl_Position = vec4(lightSpace(position), 1.); }`,
  `#version 300 es
precision highp float;
void main() {}`);
  const fb = gl.createFramebuffer();
  const depth = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, depth);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1536, 1536);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  const ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  if (ready) {
    useShadow();
    gl.viewport(0, 0, 1536, 1536);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const { start, count } of ranges) gl.drawArrays(gl.TRIANGLES, start, count);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fb);
  gl.activeTexture(gl.TEXTURE0);
  return ready;
}

export function createWorld(gl, makeProgram, palette) {
  const useWorld = makeProgram(gl, vertex, fragment + palette + surface);
  const vao = gl.createVertexArray();
  const instances = gl.createBuffer();
  let groups, fields, flowers, tufts, hasShadow;
  let near, far;

  function build(materials) {
    materials.forEach((image, i) => {
      gl.activeTexture(gl.TEXTURE2 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
    gl.activeTexture(gl.TEXTURE0);
    const data = buildScenery();
    ({ groups, fields, flowers, tufts } = data);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.bufferData(gl.ARRAY_BUFFER, fields.byteLength, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(3, 1);
    near = new Float32Array(fields.length);
    far = new Float32Array(fields.length);
    hasShadow = shadows(gl, makeProgram, [groups.plants, groups.cottage]);
  }

  function plant(range, data, n) {
    if (!n) return;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
    gl.drawArraysInstanced(gl.TRIANGLES, range.start, range.count, n / 4);
  }

  function drawFields(c, altitude, spanX) {
    let n = 0;
    let f = 0;
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    const up = Math.sin(c.pitch);
    const flat = Math.cos(c.pitch);
    for (let i = 0; i < fields.length; i += 4) {
      const x = fields[i] - c.x;
      const z = fields[i + 2] - c.z;
      const d2 = x * x + z * z;
      if (d2 > 32 * 32) continue;
      // 按实际视角剔除屏幕左右的麦丛，留足两米给弯曲的麦穗，俯视脚边也不会突然消失。
      const depth = (x * sin + z * cos) * flat + (altitude - fields[i + 1]) * up;
      if (depth < -2 || Math.abs(x * cos - z * sin) > 2 + (depth + 2) * spanX) continue;
      if (d2 > 16 * 16 && i % 12 !== 0) continue;
      const close = d2 < 6 * 6;
      const dst = close ? near : far;
      const offset = close ? n : f;
      for (let j = 0; j < 4; j++) dst[offset + j] = fields[i + j];
      if (close) n += 4;
      else f += 4;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.enableVertexAttribArray(3);
    plant(groups.wheat, near, n);
    plant(groups.farWheat, far, f);
    plant(groups.poppy, flowers, flowers.length);
    plant(groups.tufts, tufts, tufts.length);
    gl.disableVertexAttribArray(3);
  }

  return function drawWorld(view, width, height) {
    gl.bindVertexArray(vao);
    gl.enable(gl.DEPTH_TEST);
    if (!groups) build(view.materials);
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = useWorld();
    const c = view.camera;
    const aspect = width / height;
    const fov = halfView(aspect);
    gl.uniform4f(u.eye, c.x, c.z, c.yaw, c.pitch);
    const altitude = heightAt(c.x, c.z) + eyeHeight;
    gl.uniform1f(u.altitude, altitude);
    gl.uniform2f(u.span, fov * aspect, fov);
    gl.uniform1f(u.clockTime, view.time);
    gl.uniform1i(u.finish, view.style);
    gl.uniform1f(u.shine, view.shine);
    gl.uniform1i(u.shadeMap, 1);
    gl.uniform1i(u.panorama, 2);
    gl.uniform1i(u.oils, 3);
    gl.uniform1i(u.limewash, 4);
    gl.uniform1i(u.hasShadow, hasShadow ? 1 : 0);
    function render(kind, range) {
      gl.uniform1i(u.kind, kind);
      gl.drawArrays(gl.TRIANGLES, range.start, range.count);
    }
    render(4, groups.cottage);
    render(1, groups.ground);
    render(3, groups.plants);
    render(5, groups.birds);
    render(2, groups.sun);
    render(0, groups.sky);
    if (view.dust) {
      gl.uniform1i(u.kind, 7);
      gl.drawArrays(gl.TRIANGLES, groups.dust.start, Math.floor(groups.dust.count / 12 * view.dust) * 12);
    }
    gl.uniform1i(u.kind, 6);
    drawFields(c, altitude, fov * aspect);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  };
}
