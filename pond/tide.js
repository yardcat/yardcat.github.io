import * as T from './vendor/three-r180.js';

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

const surface = `
  uniform sampler2D reflectionMap;
  uniform sampler2D transmissionMap;
  uniform float clock;
  uniform float daylight;
  uniform vec3 eye;
  uniform vec3 ripple;
  uniform vec2 boat;
  varying vec3 world;
  varying vec3 faceNormal;
  varying vec4 clipPosition;

  vec2 waves(vec2 p, float t) {
    vec2 a = p*vec2(6.1,9.8) + .73*sin(p.yx*4.1+t);
    return .44*cos(a+t*1.4) + .28*sin(a.yx*1.87-t*1.3) + .2*cos(p*31.+t*.8);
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
    float dist = min(4.-abs(p.x),4.-abs(p.y));
    vec2 delta = offset*top*.009*smoothstep(0.,.3,dist);
    vec4 under = texture2D(transmissionMap,uv+delta);
    vec4 mirror = texture2D(reflectionMap,vec2(1.-uv.x,uv.y)+delta*1.9);
    vec3 light = mix(vec3(.28,.46,.75),vec3(1.),daylight);
    vec3 blue = mix(vec3(.009,.28,.295),vec3(.055,.54,.49),clamp(-world.y*.33,0.,1.))*light;
    vec3 depthColor = under.rgb + (1.-under.a)*blue;
    vec3 color = mix(depthColor,blue, .13 + .19*top);
    if (top>.5) {
      vec3 sky = vec3(.33,.79,.80)*light;
      vec3 reflected = mirror.rgb + (1.-mirror.a)*sky;
      color = mix(color,reflected,.19+.48*fresnel);
      color += light * (.88*pow(sun,180.)+.16*pow(sun,20.)+.27*max(wave,0.)+.13*max(rings,0.));
      color += .49*light*(1.-smoothstep(.0,.035,dist));
    } else {
      float x = world.x+world.z;
      float beams = sin(6.*x+world.y*3.+clock*.7)+sin(14.*x+world.y*6.7-clock*.26);
      float corner = 4.-min(abs(p.x),abs(p.y));
      color += vec3(.73,1.,.88)*light*(.055*smoothstep(.8,2.,beams)
               +.21*(1.-smoothstep(0.,.035,corner))+.6*(1.-smoothstep(0.,.034,-world.y)));
    }
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`;

// 以相邻折射光线的交界绘制焦散。花纹绑定池底坐标，旋转相机时不会跟着屏幕走。
const sand = `
  uniform float clock;
  uniform float daylight;
  varying vec3 world;
  vec2 hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
  }
  void main() {
    vec2 p = world.xz*2.5 + .21*sin(world.zx*3.6+clock*.63);
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float d1=5., d2=5.;
    for (int x=-1;x<=1;x++) {
      for(int y=-1;y<=1;y++) {
        vec2 b = vec2(float(x),float(y));
        vec2 pt = .5+.375*sin(6.283*hash(cell+b)+clock*.68);
        float d = length(b+pt-f);
        d2 = min(d2,max(d1,d));
        d1 = min(d1,d);
      }
    }
    float edge = 1.-smoothstep(0.,.081,d2-d1);
    float shallows = smoothstep(2.,4.,max(abs(world.x),abs(world.z)));
    vec3 bed = mix(vec3(.069,.44,.403),vec3(.82,.697,.376),shallows);
    bed += .045*hash(floor(world.xz*120.)).x;
    bed += vec3(.46,.51,.22)*edge*(.65+.27*sin(p.x*3.+clock));
    gl_FragColor = vec4(bed*mix(vec3(.19,.32,.49),vec3(1.),daylight),1.);
  }
`;

export function createTide(renderer, shore, below, camera, uniforms) {
  const mirror = camera.clone();
  const reflection = new T.WebGLRenderTarget(384, 384);
  const transmission = new T.WebGLRenderTarget(512, 512);
  const ripple = new T.Vector3(0, 0, -90);
  const boat = new T.Vector2();
  const glass = new T.Mesh(new T.BoxGeometry(8, 3, 8), new T.ShaderMaterial({
    uniforms: {
      ...uniforms, ripple: { value: ripple }, boat: { value: boat },
      transmissionMap: { value: transmission.texture }, reflectionMap: { value: reflection.texture },
    },
    vertexShader: vertex, fragmentShader: surface,
  }));
  glass.position.y = -1.5;
  shore.add(glass);
  const bed = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: sand,
  }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -2.998;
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
