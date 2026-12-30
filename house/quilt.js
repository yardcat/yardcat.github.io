/* 檐下 · 在同一张近景布面上取样，四个墙面只提供遮挡轮廓。 */
(function (global) {
  'use strict';

  // 沿原画中的被沿裁掉旧布纹，轮廓保留家具、墙板和地板。
  // 相接的端点使用同一高度，避免布纹连上以后被沿仍在墙角跳动。
  var bedside = {
    front: [[0, 965], [135, 944], [271, 917], [407, 884], [543, 852], [680, 834], [790, 854], [895, 890], [1086, 902]],
    reading: [[0, 902], [65, 944], [176, 962], [321, 953], [438, 968], [548, 980], [655, 978], [789, 1009], [941, 989], [1086, 976]],
    door: [[0, 976], [105, 969], [261, 952], [391, 964], [534, 979], [662, 980], [813, 1015], [946, 996], [1086, 981]],
    music: [[0, 981], [123, 970], [247, 981], [400, 961], [539, 982], [663, 978], [803, 1001], [944, 994], [1086, 965]]
  };
  var wide = {
    front: [[0, 941], [908, 941], [850, 871], [807, 799], [795, 742], [831, 658], [899, 607],
      [1000, 578], [1150, 574], [1285, 553], [1370, 534], [1431, 530], [1466, 563], [1518, 600], [1672, 615]],
    reading: [[0, 615], [95, 662], [205, 675], [405, 670], [590, 714], [752, 780], [935, 838], [1070, 863],
      [1215, 932], [1435, 941], [1530, 903], [1672, 856]],
    door: [[0, 856], [127, 855], [244, 879], [370, 850], [522, 874], [678, 855], [861, 886], [1055, 893],
      [1226, 869], [1408, 864], [1520, 880], [1672, 800]],
    music: [[0, 800], [146, 805], [314, 848], [445, 823], [560, 847], [734, 894], [885, 909], [1034, 941], [1672, 941]]
  };

  var vertexSource = [
    'attribute vec2 corner;',
    'varying vec2 screen;',
    'void main() {',
    '  screen = corner;',
    '  gl_Position = vec4(corner, 0.0, 1.0);',
    '}'
  ].join('\n');
  var fragmentSource = [
    'precision mediump float;',
    'varying vec2 screen;',
    'uniform sampler2D cloth;',
    'uniform vec2 field;',
    'uniform vec4 angles;',
    'uniform vec3 eye;',
    'void main() {',
    '  vec2 p = vec2(screen.x, -screen.y) * field;',
    '  float z = -p.y * angles.z - angles.w;',
    '  vec3 ray = normalize(vec3(p.x * angles.y - z * angles.x,',
    '    p.y * angles.w - angles.z, p.x * angles.x + z * angles.y));',
    // 接近视平线时逐渐压缩取样距离，避免纹理在远处挤成细线。
    '  float down = max(0.0, ray.y);',
    '  float distanceToCloth = eye.y / (down + 0.29 * exp(-3.8 * down));',
    '  vec2 uv = vec2(0.49, 0.54) + eye.xz + ray.xz * distanceToCloth;',
    '  vec3 fabric = texture2D(cloth, uv).rgb;',
    '  gl_FragColor = vec4(fabric, smoothstep(-0.28, -0.15, ray.y));',
    '}'
  ].join('\n');

  function mask(wall, room, excludeGlass) {
    var points = (room.tv ? wide : bedside)[wall];
    if (!points) return '';
    var boundary = [[0, 0], [room.width, 0]].concat(points.slice().reverse());
    if (excludeGlass) boundary = boundary.concat([[0, 0]], room.edge, [room.edge[0]]);
    return 'polygon(' + (excludeGlass ? 'evenodd, ' : '') + boundary.map(function (p) {
      return p[0] + 'px ' + p[1] + 'px';
    }).join(', ') + ')';
  }

  function makeProgram(gl) {
    var program = gl.createProgram();
    var sources = [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]];
    var shaders = sources.map(function (entry) {
      var shader = gl.createShader(entry[0]);
      gl.shaderSource(shader, entry[1]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    });
    gl.linkProgram(program);
    shaders.forEach(function (shader) { gl.deleteShader(shader); });
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  }

  function create(camera, invalidate) {
    var canvas = document.createElement('canvas');
    var gl = canvas.getContext('webgl', {
      alpha: true, premultipliedAlpha: false, depth: false, stencil: false, antialias: false,
      preserveDrawingBuffer: true, powerPreference: 'low-power'
    });
    if (!gl) return null;
    canvas.className = 'quilt-foreground';
    canvas.setAttribute('aria-hidden', 'true');
    camera.prepend(canvas);

    var image = new Image();
    var program, field, angles, eye, texture;
    var ready = false;

    function initialise() {
      program = makeProgram(gl);
      if (!program) return;
      gl.useProgram(program);
      var corners = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var corner = gl.getAttribLocation(program, 'corner');
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      field = gl.getUniformLocation(program, 'field');
      angles = gl.getUniformLocation(program, 'angles');
      eye = gl.getUniformLocation(program, 'eye');
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }

    function loadTexture() {
      if (!program || gl.isContextLost()) return;
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
        return;
      }
      gl.generateMipmap(gl.TEXTURE_2D);
      ready = gl.getError() === gl.NO_ERROR;
      if (ready) invalidate();
    }

    canvas.addEventListener('webglcontextlost', function (event) {
      event.preventDefault();
      ready = false;
      camera.classList.remove('has-quilt');
    });
    canvas.addEventListener('webglcontextrestored', function () {
      initialise();
      if (image.naturalWidth) loadTexture();
    });

    initialise();
    image.fetchPriority = 'low';
    image.onload = loadTexture;
    image.src = 'assets/cabin-quilt.webp?v=1';

    function render(view, width, height, focal, room) {
      if (!ready) return;
      // 只在相机移动、转屏或素材加载时绘制，静止时沿用上一帧。
      var scale = Math.min(1.25, 1350 / Math.max(width, height), global.devicePixelRatio || 1);
      var w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      var size = room.width * (room.tv ? 1.20 : 1.32);
      gl.uniform2f(field, width / (2 * focal), height / (2 * focal));
      gl.uniform4f(angles, Math.sin(view.yaw), Math.cos(view.yaw), Math.sin(view.pitch), Math.cos(view.pitch));
      gl.uniform3f(eye, view.x / size, (room.height / 2 - view.y) / size, view.z / size);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      camera.classList.add('has-quilt');
    }
    return { render: render };
  }

  global.CozyQuilt = { create: create, mask: mask };
})(window);
