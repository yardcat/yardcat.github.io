import * as T from './vendor/three-r180.js?v=2.0.0';

const vertex = `
  varying vec3 world;
  varying vec3 faceNormal;
  varying vec4 clipPosition;
  void main(){
    world = (modelMatrix * vec4(position,1.)).xyz;
    faceNormal = normal;
    clipPosition = projectionMatrix * viewMatrix * vec4(world,1.);
    gl_Position = clipPosition;
  }
`;

// 水面和池底共用缓慢弯曲的流向，避免正交视角把等距的波峰排成方格。
const current = `
  vec2 current(vec2 p, float t) {
    vec2 phase = vec2(dot(p,vec2(1.43,-1.24)),dot(p,vec2(.89,1.71)));
    return sin(phase + vec2(.39,-.31)*t + .64*sin(phase.yx*1.63 + vec2(.28,.48)*t));
  }
`;

const surface = `
  ${current}
  uniform sampler2D reflectionMap;
  uniform sampler2D transmissionMap;
  uniform float clock;
  uniform float daylight;
  uniform float halfSide;
  uniform float waterDepth;
  uniform vec3 eye;
  uniform vec3 ripple;
  uniform vec2 boat;
  varying vec3 world;
  varying vec3 faceNormal;
  varying vec4 clipPosition;

  vec2 waves(vec2 p, float t) {
    vec2 q = p + .21*current(p,t);
    float swell = dot(q,vec2(3.8,5.1)) - 1.2*t;
    float drift = dot(q,vec2(-8.4,3.2)) + 1.39*t;
    float detail = dot(p,vec2(10.7,6.6)) - 1.57*t + 1.2*sin(drift*.56);
    return vec2(.24,.32)*cos(swell+.53*sin(drift))
         + vec2(-.17,.065)*cos(drift)
         + vec2(.15,.09)*cos(detail)
         + vec2(.03,.08)*sin(dot(q,vec2(6.,17.3))+t*1.83);
  }
  void main(){
    vec2 uv = .5 + .5*clipPosition.xy/clipPosition.w;
    float top = max(0.,faceNormal.y);
    vec2 p = world.xz;
    vec2 offset = waves(p,clock);
    float t = max(clock-ripple.z,0.);
    float r = length(p-ripple.xy);
    float wave = exp(-5.*abs(r-t*.79))*cos(24.*r-19.*t)*exp(-.45*t);
    float wake = length((p-boat)*vec2(.82,1.4));
    float rings = sin(33.*wake-4.*clock)*exp(-3.85*abs(wake-.83));
    offset += (wave*1.4+rings*.35)*(p-ripple.xy)/max(.08,r);
    vec3 n = normalize(vec3(.127*offset.x,1.,.127*offset.y));
    float fresnel = pow(1.-max(dot(n,eye),.0),3.);
    float sun = max(dot(reflect(-eye,n),normalize(vec3(-.58,.57,-.58))),0.);
    float dist = halfSide - max(abs(p.x),abs(p.y));
    vec2 delta = offset*top*.009*smoothstep(0.,.3,dist);
    vec4 under = texture2D(transmissionMap,uv+delta);
    vec4 mirror = texture2D(reflectionMap,vec2(1.-uv.x,uv.y)+delta*1.9);
    vec3 light = mix(vec3(.28,.46,.75),vec3(1.),daylight);
    vec3 blue = mix(vec3(.009,.28,.295),vec3(.055,.54,.49),clamp(-world.y/waterDepth,0.,1.))*light;
    vec3 depthColor = under.rgb + (1.-under.a)*blue;
    vec3 color = mix(depthColor,blue, .13 + .19*top);
    if (top>.5) {
      vec3 sky = vec3(.33,.79,.80)*light;
      vec3 reflected = mirror.rgb + (1.-mirror.a)*sky;
      color = mix(color,reflected,.19+.48*fresnel);
      color += light * (.48*pow(sun,180.)+.09*pow(sun,20.)+.27*max(wave,0.)+.13*max(rings,0.));
      color += .49*light*(1.-smoothstep(.0,.035,dist));
    } else {
      float x = world.x+world.z;
      float beams = sin(6.*x+world.y*3.+clock*.7)+sin(14.*x+world.y*6.7-clock*.26);
      float corner = halfSide - min(abs(p.x),abs(p.y));
      color += vec3(.73,1.,.88)*light*(.055*smoothstep(.8,2.,beams)
               +.21*(1.-smoothstep(0.,.035,corner))+.6*(1.-smoothstep(0.,.034,-world.y)));
    }
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`;

// 只让局部水纹聚光，按像素覆盖范围柔化远处的细线，避免缩小时出现闪烁。
const sand = `
  ${current}
  uniform float clock;
  uniform float daylight;
  uniform float halfSide;
  varying vec3 world;
  vec2 hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
  }
  void main() {
    vec2 flow = current(world.xz,clock);
    vec2 p = world.xz + .24*flow;
    float focus = sin(dot(p,vec2(4.8,-3.3))+clock*.76)
                + .70*sin(dot(p,vec2(3.2,6.7))-clock*.62)
                + .39*cos(dot(p,vec2(10.5,2.4))+clock*.83);
    float width = .19 + .5*fwidth(focus);
    float glint = (1.-smoothstep(0.,width,abs(focus))) * .19/width;
    float glow = 1.-smoothstep(0.,.68,abs(focus));
    float caustic = (.72*glint+.28*glow)*smoothstep(-.62,.85,dot(flow,vec2(.62,.54)));
    float shallows = smoothstep(.5*halfSide,halfSide,max(abs(world.x),abs(world.z)));
    vec3 bed = mix(vec3(.069,.44,.403),vec3(.82,.697,.376),shallows);
    bed += .022*hash(floor(world.xz*120.)).x;
    bed += vec3(.21,.26,.14)*caustic;
    gl_FragColor = vec4(bed*mix(vec3(.19,.32,.49),vec3(1.),daylight),1.);
  }
`;

export function createTide(renderer, shore, below, camera, uniforms) {
  const side = 2 * uniforms.halfSide.value;
  const depth = uniforms.waterDepth.value;
  const mirror = camera.clone();
  const reflection = new T.WebGLRenderTarget(384, 384);
  const transmission = new T.WebGLRenderTarget(512, 512);
  const ripple = new T.Vector3(0, 0, -90);
  const boat = new T.Vector2();
  const glass = new T.Mesh(new T.BoxGeometry(side, depth, side), new T.ShaderMaterial({
    uniforms: {
      ...uniforms, ripple: { value: ripple }, boat: { value: boat },
      transmissionMap: { value: transmission.texture }, reflectionMap: { value: reflection.texture },
    },
    vertexShader: vertex, fragmentShader: surface,
  }));
  glass.position.y = -depth / 2;
  shore.add(glass);
  const bed = new T.Mesh(new T.PlaneGeometry(side, side), new T.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: sand,
  }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = .002 - depth;
  below.add(bed);
  const clip = [new T.Plane(new T.Vector3(0, 1, 0), -.005)];
  const look = new T.Vector3();

  function draw(target, hull) {
    boat.set(hull.position.x, hull.position.z);
    renderer.setRenderTarget(transmission);
    renderer.render(below, camera);
    // 镜像相机只看水面以上。镜头绕池塘转动时，岸边景物也会随视角改变倒影。
    mirror.copy(camera);
    mirror.position.y *= -1;
    mirror.up.set(0, -1, 0);
    look.copy(target);
    look.y *= -1;
    mirror.lookAt(look);
    glass.visible = false;
    renderer.clippingPlanes = clip;
    renderer.setRenderTarget(reflection);
    renderer.render(shore, mirror);
    renderer.setRenderTarget(null);
    renderer.clippingPlanes = [];
    glass.visible = true;
    renderer.render(shore, camera);
  }
  return {
    glass, ripple, draw,
    resize(width, height) {
      const pixels = Math.min(width, 1280);
      const rows = Math.round(pixels * height / width);
      transmission.setSize(pixels, rows);
      reflection.setSize(Math.ceil(pixels / 2), Math.ceil(rows / 2));
    },
  };
}
