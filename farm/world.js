import { buildScenery } from './scenery.js?v=1.2.0';
import { heightAt } from './land.js?v=1.2.0';

// 两个着色器共享太阳方向和正交投影。将阴影集中在房子和近处的田野。
const lighting = `
const vec3 sun = vec3(-.533, .728, -.431);
vec3 lightSpace(vec3 p) {
  vec3 q = p - vec3(0., 3., 12.);
  vec3 right = normalize(cross(sun, vec3(0., 1., 0.)));
  return vec3(dot(q, right) / 36., dot(q, cross(right, sun)) / 36., -dot(q, sun) / 70.);
}
`;

const vertex = `#version 300 es
precision highp float;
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
  if (kind == 5) {
    float t = clockTime * .135;
    float flap = clockTime * 5.7 + floor(position.x + .5) * 1.7;
    pos.y += detail * (.39 * sin(flap) - detail * .10 * cos(flap));
    pos.xz = turn(t) * (pos.xz + vec2(-23., 0.));
    pos += vec3(0., 12. + sin(t * 3.) * 2., 10.);
  }
  if (kind == 6) {
    float phase = root.x * 1.4 + root.z * .63 - clockTime * 2.1;
    float wind = sin(phase) + .32 * sin(root.x * 3.8 + clockTime * 3.);
    pos.xz = turn(root.w * 5.7) * pos.xz;
    pos.x += detail * pos.y * (wind + .68);
    pos.y *= .85 + .36 * fract(root.w * 17.);
    tint *= .85 + .23 * root.w;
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
uniform sampler2D art;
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

float ridges(vec2 p) {
  vec2 d = 1. / vec2(textureSize(art, 0));
  return dot(texture(art, p + d).rgb - texture(art, p - d).rgb, vec3(.25, .6, .15));
}

vec3 skyColor(vec3 n) {
  vec3 sky = mix(vec3(.99, .86, .71), vec3(.32, .75, .99), smoothstep(-.09, .17, n.y));
  sky = mix(sky, vec3(.035, .21, .67), smoothstep(.06, .91, n.y));
  vec2 p = n.xz * 2.3 + n.y * vec2(.57, .88);
  float curl = sin(4.2 * p.x + 3.2 * noiseAt(p * 2.)) * .45;
  p.y += curl + clockTime * .004;
  float band = noiseAt(p * vec2(2., 5.)) + .34 * noiseAt(p * vec2(6., 21.));
  float cirrus = smoothstep(.7, 1.14, band) * smoothstep(-.05, .35, n.y);
  sky = mix(sky, vec3(1., .96, .87), cirrus * .77);
  float halo = pow(max(dot(n, normalize(vec3(-74., 101., -53.))), 0.), 29.);
  return sky + vec3(.52, .32, .11) * halo + ridges(p * .23) * .12;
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
void main() {
  vec3 normal = normalize(cross(dFdy(anchor), dFdx(anchor)));
  vec3 base = tint;
  vec2 grainPos = anchor.xz + anchor.y * vec2(.41, .83);
  float grain = randomAt(floor(grainPos * 137.)) - .5;
  float highlight = 0.;
  if (kind == 0) {
    base = skyColor(normalize(anchor - vec3(0., 0., 10.)));
  } else if (kind == 7) {
    base = tint;
  } else if (kind == 2) {
    float shade = dot(normal, sun);
    vec3 cream = vec3(1., .966, .887);
    base *= mix(vec3(.63, .69, .87), cream, smoothstep(-.92, .64, shade));
    base += ridges(grainPos * .022) * .13;
    if (anchor.y > 92.) base = vec3(1., .98, .81);
  } else {
    float diffuse = max(0., dot(normal, sun));
    float shadow = kind == 5 ? 1. : visibility(anchor, diffuse);
    if (kind == 1) {
      vec2 q = anchor.xz;
      float wild = noiseAt(q * 3.);
      float track = abs(edge + 1.);
      float rut = smoothstep(.08, .2, abs(track - .54));
      vec3 dirt = mix(vec3(.73, .46, .24), vec3(1., .84, .55), .26 + rut * .36 + wild * .34);
      float apron = max(abs(q.x + 1.2) - 5.35, abs(q.y - 22.) - 4.25);
      float field = smoothstep(-.22, .25, min(apron, edge) + (wild - .5) * .29);
      float grass = noiseAt(q * vec2(3.7, 1.2)) + .44 * noiseAt(q * 24.);
      base *= .82 + .28 * grass;
      base = mix(dirt, base, max(field, smoothstep(47., 62., abs(q.y))));
      if (apron < -1.) base = dirt;
      highlight = ridges(q * .097) * .29;
    } else if (kind == 4) {
      vec2 st = abs(normal.x) > .7 ? anchor.zy : (abs(normal.y) > .7 ? anchor.xz : anchor.xy);
      highlight = ridges(st * .083) * .23 + (noiseAt(st * 6.) - .5) * .08;
    } else if (kind == 6) {
      diffuse = .54 + abs(dot(normal, sun)) * .41;
      highlight = .077 * sin(anchor.x * 3.4 + anchor.z - clockTime * 2.);
    } else {
      highlight = ridges(grainPos * .21) * .16;
    }
    vec3 ambient = vec3(.73, .716, .81);
    vec3 light = mix(ambient, vec3(1.18, 1.12, 1.), diffuse * shadow);
    base *= light;
    float haze = smoothstep(23., 130., distanceToEye);
    base = mix(base, vec3(.49, .61, .95), .64 * haze);
  }
  vec3 col = paint(base + highlight * (.25 + shine), grain, highlight);
  outColor = vec4(col + grain * .025, 1.);
}`;

// 屋檐、百叶窗和树木不动，深度纹理在首次入画时生成一次。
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
  let groups, fields, flowers, hasShadow;
  let near, far;

  function build() {
    const data = buildScenery();
    ({ groups, fields, flowers } = data);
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

  function drawFields(c) {
    let n = 0;
    let f = 0;
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    for (let i = 0; i < fields.length; i += 4) {
      const x = fields[i] - c.x;
      const z = fields[i + 2] - c.z;
      const d2 = x * x + z * z;
      if (d2 > 32 * 32 || x * sin + z * cos < -3) continue;
      if (d2 > 16 * 16 && i % 12 !== 0) continue;
      const close = d2 < 8 * 8;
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
    gl.disableVertexAttribArray(3);
  }

  return function drawWorld(view, width, height) {
    gl.bindVertexArray(vao);
    gl.enable(gl.DEPTH_TEST);
    if (!groups) build();
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = useWorld();
    const c = view.camera;
    const aspect = width / height;
    const fov = Math.max(.48, Math.min(.77, 1.02 / aspect));
    gl.uniform4f(u.eye, c.x, c.z, c.yaw, c.pitch);
    gl.uniform1f(u.altitude, heightAt(c.x, c.z) + 1.62);
    gl.uniform2f(u.span, fov * aspect, fov);
    gl.uniform1f(u.clockTime, view.time);
    gl.uniform1i(u.finish, view.style);
    gl.uniform1f(u.shine, view.shine);
    gl.uniform1i(u.shadeMap, 1);
    gl.uniform1i(u.hasShadow, hasShadow ? 1 : 0);
    function render(kind, range) {
      gl.uniform1i(u.kind, kind);
      gl.drawArrays(gl.TRIANGLES, range.start, range.count);
    }
    render(4, groups.cottage);
    render(1, groups.ground);
    render(3, groups.plants);
    render(5, groups.birds);
    render(2, groups.clouds);
    render(0, groups.sky);
    if (view.dust) {
      gl.uniform1i(u.kind, 7);
      gl.drawArrays(gl.TRIANGLES, groups.dust.start, Math.floor(groups.dust.count / 12 * view.dust) * 12);
    }
    gl.uniform1i(u.kind, 6);
    drawFields(c);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  };
}
