import * as T from './vendor/three-r180.js?v=2.0.0';
import { tau, seed, vec, group, mesh, box, oval, pot, pole, tube, ring, bake, modelFish } from './fish-models.js?v=1.0.0';
import { species } from './fishery.mjs?v=1.2.0';

// 镜像相机只画岸上的景物，鱼群和水底直接透过带菲涅耳反射的水面可见。
function createWater(scene, sea) {
  const mirror = new T.PerspectiveCamera();
  const target = new T.WebGLRenderTarget(512, 320);
  const uniforms = {
    reflection: { value: target.texture },
    time: { value: 0 },
    ripple: { value: vec(0, -4, -20) },
    deep: { value: new T.Color(sea ? 0x217695 : 0x237b73) },
    foam: { value: new T.Color(sea ? 0xffd488 : 0xfff6cf) },
  };
  const water = mesh(scene, new T.PlaneGeometry(210, 210, 120, 120), new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 world;
      varying vec4 screen;
      uniform float time;
      void main(){
        world = (modelMatrix * vec4(position, 1.)).xyz;
        world.y += .012 * sin(2.6*world.z + time) + .013 * sin(world.x*1.7 + time*.73);
        screen = projectionMatrix * viewMatrix * vec4(world,1.);
        gl_Position = screen;
      }
    `,
    fragmentShader: `
      varying vec3 world;
      varying vec4 screen;
      uniform sampler2D reflection;
      uniform vec3 ripple, deep, foam;
      uniform float time;
      void main(){
        vec2 p = world.xz;
        vec2 q = p + .23*sin(p.yx*2.1+time*.6);
        float a = sin(4.2*q.y+1.5*q.x+time*1.52);
        float b = sin(q.x*3.7-7.9*q.y+time*1.8+.78*a);
        float c = cos(q.y*17.+p.x*6.7+time*2.+b);
        vec2 d = p-ripple.xy;
        float age = max(0.,time-ripple.z);
        float r = length(d);
        float wake = exp(-2.8*abs(r-1.13*age))*cos(27.*r-22.*age)*exp(-age*.92);
        vec2 wave = vec2(.48*b+.29*c,a+.34*c) + wake*d/max(.01,r)*3.;
        vec3 n = normalize(vec3(wave.x*.13,1.,wave.y*.11));
        vec3 eye = normalize(cameraPosition-world);
        float grazing = pow(1.-max(dot(eye,n),0.),3.);
        vec2 uv = .5+screen.xy/screen.w*vec2(.5,-.5);
        vec3 refl = texture2D(reflection,clamp(uv+wave*vec2(.009,.014),.003,.997)).rgb;
        vec3 halfDir = normalize(eye+normalize(vec3(.32,.23,-1.)));
        float glitter = pow(max(0.,dot(halfDir,n)),310.);
        float lace = smoothstep(2.49,2.94,a+b+c);
        vec3 base = deep*(1.+.12*b)+vec3(.03,.11,.095)*sin(.36*p.x+.2*p.y+time*.3);
        vec3 color = mix(base,refl,.27+.69*grazing);
        color += foam*(1.75*glitter+.29*lace+.71*max(wake,0.));
        gl_FragColor = vec4(color,clamp(.42+.52*grazing+.47*glitter+.027*length(cameraPosition-world),.45,1.));
        #include <colorspace_fragment>
      }
    `,
  }));
  water.rotation.x = -Math.PI / 2;
  const look = vec();
  let previous = -1;
  return {
    splash(x, z, t) { uniforms.ripple.value.set(x, z, t); },
    draw(renderer, camera, time, moving, interior) {
      uniforms.time.value = time;
      if (!moving && time - previous < (interior ? .22 : .082)) return;
      previous = time;
      mirror.copy(camera, false);
      mirror.position.y *= -1;
      camera.getWorldDirection(look);
      look.y *= -1;
      mirror.lookAt(look.add(mirror.position));
      // 反射通道不用重算阴影，也不画栈桥下面、手里的鱼竿和水下的鱼。
      mirror.layers.set(1);
      renderer.shadowMap.autoUpdate = false;
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, mirror);
      } finally {
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = true;
      }
    },
    dispose() { target.dispose(); },
  };
}

function skyDome(scene, sea) {
  const sky = mesh(scene, new T.SphereGeometry(145, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: {
      horizon: { value: scene.background },
      zenith: { value: new T.Color(sea ? 0x657fba : 0x439bcc) },
      sun: { value: vec(.32, sea ? .126 : .29, -1).normalize() },
    },
    vertexShader: `
      varying vec3 p;
      void main() {
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      uniform vec3 zenith,horizon,sun;
      void main() {
        vec3 dir=normalize(p);
        float d=distance(dir,sun);
        vec3 paint=mix(horizon,zenith,smoothstep(-.03,.62,dir.y));
        paint+=vec3(1.,.62,.28)*.38*exp(-7.*d);
        paint=mix(paint,vec3(1.,.97,.72),1.-smoothstep(.049,.052,d));
        gl_FragColor=vec4(paint,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.castShadow = sky.receiveShadow = false;
  sky.renderOrder = -2;
  return sky;
}

function crag(parent, color, x, y, z, w, h, d, tilt = 0) {
  const part = mesh(parent, new T.IcosahedronGeometry(1, 0), color, x, y, z);
  part.scale.set(w, h, d);
  part.rotation.set(tilt, x * 3.7, tilt * .7);
  return part;
}

function pine(parent, x, y, z, size) {
  const tree = group(parent, x, y, z);
  tree.scale.setScalar(size);
  pole(tree, 0x6a4d3c, [0, 0, 0], [.2, 2.4, 0], .13, .055);
  for (let i = 0; i < 3; i++) {
    const dir = i % 2 ? -.35 : .36;
    pole(tree, 0x684d35, [.1, .95+i*.52, 0], [dir, 1.51+i*.5, 0], .082, .032);
    crag(tree, [0x21594b, 0x43744b, 0x7d994a][i], dir, 1.6+i*.48, 0, 1.21-i*.16, .65, .97, .13);
  }
}

function willow(parent, x, z, rng) {
  const tree = group(parent, x, .05, z);
  const side = -Math.sign(x);
  pole(tree, 0x684630, [0, 0, 0], [.78*side, 2.83, 0], .38, .24);
  for (let i = 0; i < 6; i++) {
    const bx = (rng()*3.7+.42)*side, by = 3.58+rng()*1.65, bz = rng()*4-2;
    pole(tree, 0x70452a, [.6*side, 2.24, 0], [bx, by, bz], .19, .06);
    crag(tree, [0x67953d, 0x91b241, 0x508040][i%3], bx, by, bz, 1.86, .8, 1.59);
    for (let j = 0; j < 9; j++) {
      const a = j * tau / 9;
      const dx = bx+Math.sin(a)*1.24, dz = bz+Math.cos(a)*1.24;
      const length = rng()*1.89+.73;
      const tone = [0x94b63c, 0x678c37, 0xbcca56][j%3];
      tube(tree, tone, [[bx, by+.25, bz], [dx, by, dz], [dx+.2, by-length*.57, dz], [dx+.09, by-length, dz]], .025, 7);
      for (let l = 1; l <= 5; l++) {
        crag(tree, tone, dx+.13, by-length*l/5, dz, .075, .26, .078, l%2 ? .34 : -.32);
      }
    }
  }
}

function house(parent, x, y, z, size, turn) {
  const wall = group(parent, x, y, z);
  wall.scale.setScalar(size);
  wall.rotation.y = turn;
  box(wall, 0xffe3b3, 0, 1.2, 0, 4.2, 2.5, 2.76);
  for (const s of [-1, 1]) {
    box(wall, 0x38474d, 0, 2.88, s*.92, 5.38, .19, 2.36).rotation.x = s*.47;
    for (const x of [-2, 0, 2]) box(wall, 0x783c24, x, 1.23, 1.4*s, .18, 2.55, .15);
    box(wall, 0x844731, 0, 1.34, s*1.41, 3.43, 1.58, .06);
    for (let k = -3; k <= 3; k++) box(wall, 0xffb649, k*.45, 1.4, s*1.45, .34, 1.17, .05);
  }
  box(wall, 0x253e43, 0, 3.39, 0, 5.72, .24, .24);
  for (const x of [-1.84, 1.84]) oval(wall, 0xef4720, x, 1.93, 1.93, .24, .36, .24);
}

function bridge(parent) {
  const span = group(parent, -5.7, .04, -20);
  span.rotation.y = -.25;
  const y = x => 1.04 + 2.51*Math.cos(x*.13);
  for (let i = -12; i < 12; i++) {
    const t = i+.5;
    box(span, 0xc5b493, t, y(t)-.42, 0, 1.1, .9, 2.8).rotation.z = Math.atan(y(i+1)-y(i));
    if (i%4 === 0 || i === -1) box(span, 0x968775, t, .4, 0, .87, 2*y(t)-1.31, 2.4);
    for (const s of [-1, 1]) {
      box(span, 0xa33b1f, i, y(i)+.44, s*1.24, .15, 1.13, .15);
      pole(span, 0xb03f23, [i, y(i)+.82, s*1.24], [i+1, y(i+1)+.82, s*1.24], .098);
      oval(span, 0xffbd56, i, y(i)+1.03, s*1.24, .135, .135, .135, 7);
    }
  }
}

function beacon(parent) {
  const tower = group(parent, -10, 1.37, -23);
  for (let i = 0; i < 5; i++) pot(tower, i%2 ? 0xd94d2d : 0xffefd0, 0, .97+i*1.94, 0, 1.91-i*.18, 2.09-i*.18, 1.95);
  pot(tower, 0x264254, 0, 9.77, 0, 1.93, 1.66, .37);
  pot(tower, 0xffcc52, 0, 10.68, 0, 1.19, 1.21, 1.5);
  pot(tower, 0xac3725, 0, 12, 0, .09, 1.65, 1.28);
  for (let i = 0; i < 8; i++) {
    const a = tau*i/8;
    pole(tower, 0x383637, [1.2*Math.sin(a), 9.84, 1.2*Math.cos(a)], [1.2*Math.sin(a), 11.57, 1.2*Math.cos(a)], .065);
  }
}

function boat(parent, sea) {
  const hull = group(parent);
  const timber = sea ? 0x224c73 : 0x944621;
  const base = pot(hull, timber, 0, .2, 0, 1, .67, .63, 10);
  base.scale.set(2.67, 1, .78);
  pot(hull, 0xf1ae54, 0, .54, 0, 1, 1, .082, 10).scale.set(2.68, 1, .78);
  if (sea) {
    pot(hull, 0x744830, 0, 3.4, 0, .055, .076, 6);
    for (const s of [-1, 1]) {
      const sail = new T.BufferGeometry();
      sail.setAttribute('position', new T.Float32BufferAttribute([
        s*.13, .9, 0, s*2.28, .94, 0, s*.13, s < 0 ? 5.97 : 4.94, 0, s*.66, 2.48, .5,
      ], 3));
      sail.setIndex([0, 1, 3, 1, 2, 3, 2, 0, 3]);
      sail.computeVertexNormals();
      mesh(hull, sail, s < 0 ? 0xffedc3 : 0xf78d42);
    }
    box(hull, 0xea542c, .42, 6.17, 0, .86, .35, .029);
  } else {
    for (let i = -3; i <= 3; i++) {
      const a = i*.42;
      box(hull, i%2 ? 0xb77430 : 0xd79a49, 0, .6+.87*Math.cos(a), .83*Math.sin(a), 2.17, .1, .399).rotation.x = a;
    }
    pole(hull, timber, [1.94, .4, 0], [2.28, 1.64, 0], .044);
    oval(hull, 0xee441e, 2.27, 1.42, 0, .154, .258, .154);
    pole(hull, timber, [-1.51, 1.13, .43], [-3.1, 0, 1.15], .06);
  }
  bake(hull, false);
  return hull;
}

function horizon(parent, sea, rng) {
  const land = group(parent);
  for (let i = 0; i < 40; i++) {
    const a = i*tau/40;
    const gap = sea && Math.abs(Math.sin(a)-.3) < .58 && Math.cos(a) > 0;
    if (gap) continue;
    const r = 47 + rng()*23;
    const h = (sea ? 5 : 10) + rng()*12;
    crag(land, i%2 ? 0x4d7985 : 0x62908d, Math.sin(a)*r, 0, -Math.cos(a)*r, 14, h, 14, .25);
  }
  for (let i = 0; i < 18; i++) {
    const x = rng()*100-50, y = 12+rng()*16;
    for (let k = 0; k < 5; k++) crag(land, sea ? 0xffc498 : 0xfff7df, x+k*2, y, -51, 4.1, .4+rng()*1.34, 3);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const z = 10-i*2.22;
      let x = s*(13.8+Math.sin(i*.44)*3.1+rng()*2);
      if (sea) x *= 1.5;
      crag(land, sea ? 0xa16b54 : 0x4d7643, x, -.56, z, 5.26, 2+rng()*3.9, 4.84);
      crag(land, i%2 ? 0x948673 : 0x586b67, x*.74, -.09, z, 2.12, 1.42, 1.69, .11);
      pine(land, x*.95, 1.02, z, .76+rng()*1.37);
      if (!sea && i%4 === 1) house(land, x*.92, 1.58, z, .9+rng()*.49, -s*.7);
    }
  }
  if (sea) {
    for (let j = 0; j < 14; j++) crag(land, j%2 ? 0x8c6352 : 0x5f5962, -11+rng()*7-3, .38, -26+rng()*6, 3.5, 2+rng()*1.57, 3, .26);
    beacon(land);
  } else {
    willow(land, -6.3, -1.74, rng);
    willow(land, 8.39, -6.3, rng);
    bridge(land);
    for (let j = 0; j < 6; j++) house(land, -15+j*6, .66, -32, 1.42, .13);
    for (let j = 0; j < 10; j++) crag(land, 0x69724c, -18+j*4.2, -.28, -31, 5, 1.86, 4);
  }
  bake(land, false);
}

function jetty(scene, sea, rng) {
  const dock = group(scene);
  const timbers = sea ? [0xb76c3a, 0xa3532e, 0xc9834b] : [0xb37338, 0x94542b, 0xc28a4d];
  for (let i = 0; i < 24; i++) {
    const z = i*.271;
    const width = i < 5 ? 4.4 : 10.81;
    const x = width/2 - 2.2;
    box(dock, timbers[i%3], x, .383, z, width, .148, .263);
    for (const x of [-1.97, 1.97]) pot(dock, 0x543b26, x, .459, z, .018, .018, .008, 7);
    for (let j = 0; j < 3; j++) {
      const offset = rng()*3-1.5;
      box(dock, 0x8b512b, offset, .458, z+rng()*.2-.1, .14+rng()*.79, .003, .008);
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [.035, 2.4, 4.8]) {
      pot(dock, 0x714227, s*2.08, .33, z, .119, .137, 1.56);
      for (let j = 0; j < 4; j++) ring(dock, 0xd5a75a, s*2.08, .88+j*.04, z, .126, .023, 12);
      if (z > 0 && s < 0) tube(dock, 0xc89a51, [[-2.08, .96, z-2.4], [-2.08, .69, z-1.2], [-2.08, .96, z]], .033);
    }
  }
  bake(dock);
  const basket = group(scene, -1.58, .47, .39);
  pot(basket, 0xa95e26, 0, .24, 0, .235, .198, .48);
  pot(basket, 0x4e3726, 0, .482, 0, .193, .189, .005);
  for (let i = 0; i < 9; i++) ring(basket, 0xe6ac54, 0, i*.054+.05, 0, .205+.004*i, .019, 18);
  tube(basket, 0x784629, [[-.23, .4, 0], [-.22, .74, 0], [0, .83, 0], [.22, .74, 0], [.23, .4, 0]], .026);
  return bake(basket);
}

export function createCoast(scene, sea) {
  const rng = seed(537);
  scene.background = new T.Color(sea ? 0xffc692 : 0xfff0ce);
  scene.fog = new T.FogExp2(scene.background, sea ? .021 : .026);
  const sun = new T.DirectionalLight(sea ? 0xffc286 : 0xffebc4, sea ? 2.3 : 2.04);
  sun.position.set(-5, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .009;
  sun.shadow.bias = -.00027;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: .1, far: 32 });
  sun.shadow.camera.updateProjectionMatrix();
  const fill = new T.HemisphereLight(0xfff7ef, sea ? 0xe1a786 : 0xa9caba, 1.89);
  scene.add(sun, fill);
  sun.layers.enable(1);
  fill.layers.enable(1);
  const sky = skyDome(scene, sea);
  sky.layers.enable(1);
  const above = group(scene);
  horizon(above, sea, rng);
  const basket = jetty(scene, sea, rng);
  const skiff = boat(above, sea);
  const water = createWater(scene, sea);
  const bed = group(scene);
  box(bed, sea ? 0x3e938d : 0x478674, 0, -1.61, -2, 165, .1, 155);
  for (let i = 0; i < 100; i++) {
    const x = rng()*17-8.5, z = -rng()*11;
    crag(bed, i%2 ? 0x959969 : 0x426957, x, -1.48, z, .22+rng()*.56, .15+rng()*.26, .4);
    if (i%4 === 0) {
      for (let k = -2; k <= 2; k++) pole(bed, 0x608840, [x, -1.44, z], [x+.18*k, -.39-rng()*.6, z+.08*k], .062, .005, 5);
    }
  }
  bake(bed, false);
  if (!sea) {
    const lotus = group(above);
    for (let i = 0; i < 38; i++) {
      const x = (i%2 ? -1 : 1)*(2.48+rng()*3.05), z = -.2-rng()*3.45;
      pot(lotus, i%3 ? 0x639d48 : 0x9aba4e, x, .036+rng()*.017, z, .24, .225, .016, 11);
      if (i%6 === 1) {
        for (let j = 0; j < 7; j++) {
          const a = tau*j/7;
          oval(lotus, 0xff97a1, x+.08*Math.cos(a), .132, z+.08*Math.sin(a), .05, .103, .05, 7).rotation.z = -.72*Math.cos(a);
        }
        oval(lotus, 0xffc74b, x, .15, z, .065, .054, .065, 8);
      }
    }
    bake(lotus);
  }
  const swimmers = Array.from({ length: 6 }, (_, i) => {
    const fish = modelFish(scene, species[(sea ? 8 : 0)+i%3]);
    fish.root.scale.setScalar(.48+i*.039);
    fish.root.traverse(n => { n.castShadow = n.receiveShadow = false; });
    return fish;
  });
  const birds = Array.from({ length: 5 }, () => {
    const bird = group(above);
    const wings = [-1, 1].map(s => {
      const wing = group(bird);
      oval(wing, 0xfff8dc, s*.32, 0, 0, .39, .049, .133, 8).castShadow = false;
      return wing;
    });
    return { bird, wings };
  });
  above.traverse(node => node.layers.enable(1));
  return {
    ...water, basket,
    tick(time, lure, bite) {
      skiff.position.set((sea ? 6.63 : -2.4)+4.5*Math.sin(time*.091), .06*Math.cos(time*1.33), sea ? -18 : -13);
      skiff.rotation.set(.052*Math.cos(time*1.3), -.26+.25*Math.cos(time*.091), .031*Math.sin(time));
      birds.forEach(({ bird, wings }, i) => {
        const a = time*.114+i*.19;
        bird.position.set(18*Math.sin(a), 6+i*.53+.38*Math.sin(a*8), -26+6*Math.cos(a));
        bird.rotation.y = a;
        wings[0].rotation.z = .14+.51*Math.sin(time*3.36+i*1.6);
        wings[1].rotation.z = -wings[0].rotation.z;
      });
      swimmers.forEach(({ root, tail }, i) => {
        const a = time*(.42+i*.034)+i*1.51;
        const x = (i%2 ? -1 : 1)*1.7 + 2.6*Math.cos(a);
        const z = -3.34+1.97*Math.sin(a)+.87*Math.sin(i*4);
        if (i === 0 && lure) {
          const r = bite ? .17 : .56;
          root.position.set(lure.x+r*Math.cos(a*4), -.193, lure.z+r*Math.sin(a*4));
          root.rotation.y = Math.atan2(lure.z-root.position.z, root.position.x-lure.x);
        } else {
          root.position.set(x, -.38-i*.088, z);
          root.rotation.y = Math.atan2(1.97*Math.cos(a), 2.6*Math.sin(a));
        }
        tail.rotation.y = Math.sin(time*6.8+i)*.56;
      });
    },
  };
}
