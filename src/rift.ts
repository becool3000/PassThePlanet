// A tear into the Hollow: glowing cracks laid over the ground, the dark heart
// that holds them open and a column of violet light to find it by.
import * as T from "three";
import { R, height, surfaceNormal } from "./world";

const spread = 4.6;
const glowVertex = `
varying vec2 p;
varying vec3 n,eye;
uniform float time;
void main(){
  p=uv*2.-1.;
  vec3 q=position;
#ifdef HEART
  q*=1.+.07*sin(position.y*7.+time*3.1)+.05*sin(position.x*9.-time*2.3);
#endif
  vec4 v=modelViewMatrix*vec4(q,1.);
  eye=normalize(-v.xyz);
  n=normalize(normalMatrix*normal);
  gl_Position=projectionMatrix*v;
}`;

export function createRift(scene: T.Scene) {
  const clock = { value: 0 },
    open = { value: 0 },
    // Violet while it feeds, gold as it closes.
    healing = { value: 0 },
    flash = { value: 0 },
    bare = { value: 0 };
  const uniforms = { time: clock, open, healing, flash, bare };

  const ground = new T.PlaneGeometry(2, 2, 26, 26);
  const cracks = new T.Mesh(
    ground,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      vertexShader: glowVertex,
      fragmentShader: `
      varying vec2 p;
      uniform float time,open,healing;
      float hash(vec2 v){return fract(sin(dot(v,vec2(41.3,289.1)))*43758.5);}
      // Distance to the border between the two nearest cells: a crazed glaze.
      float crazed(vec2 v){
        vec2 c=floor(v),f=fract(v);
        float a=8.,b=8.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 g=vec2(float(x),float(y));
          vec2 o=vec2(hash(c+g),hash(c+g+17.));
          float d=length(g+o-f);
          if(d<a){b=a;a=d;}else if(d<b)b=d;
        }
        return b-a;
      }
      void main(){
        float r=length(p)/max(open,.001);
        if(r>1.)discard;
        float gap=crazed(p*4.3+3.);
        float wide=mix(.24,.015,smoothstep(.15,1.,r));
        float crack=1.-smoothstep(wide*.45,wide,gap);
        float mouth=1.-smoothstep(.2,.29,r+.05*sin(atan(p.y,p.x)*7.));
        float rim=smoothstep(.13,.25,r)*(1.-smoothstep(.25,.4,r));
        float pulse=.72+.28*sin(time*2.6-r*7.);
        vec3 light=mix(vec3(.55,.28,1.),vec3(1.,.8,.36),healing);
        vec3 c=mix(vec3(.05,.02,.10),light,crack*pulse*(1.-mouth));
        c=mix(c,light*pulse,rim*.75);
        c=mix(c,mix(vec3(.02,.005,.05),vec3(1.,.93,.7),healing),mouth*.92);
        float a=max(max(crack,mouth),rim*.8)*(1.-smoothstep(.62,1.,r));
        gl_FragColor=vec4(c,a);
      }`,
    }),
  );
  cracks.renderOrder = 1;
  const heart = new T.Mesh(
    new T.IcosahedronGeometry(0.82, 4),
    new T.ShaderMaterial({
      defines: { HEART: 1 },
      uniforms,
      vertexShader: glowVertex,
      fragmentShader: `
      varying vec3 n,eye;
      uniform float time,healing,flash,bare;
      void main(){
        float edge=1.-max(0.,dot(normalize(n),normalize(eye)));
        vec3 light=mix(vec3(.62,.34,1.),vec3(1.,.82,.4),max(healing,bare*.55));
        vec3 c=mix(vec3(.045,.02,.10),light,pow(edge,2.2)*(.8+.2*sin(time*5.)));
        c+=vec3(1.,.72,.35)*bare*.35*(.5+.5*sin(time*7.))*(1.-edge);
        gl_FragColor=vec4(mix(c,vec3(1.),flash),1.);
      }`,
    }),
  );
  const column = new T.Mesh(
    new T.CylinderGeometry(1.5, 0.55, 74, 24, 1, true).translate(0, 37, 0),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: glowVertex,
      fragmentShader: `
      varying vec2 p;
      varying vec3 n,eye;
      uniform float time,open,healing;
      void main(){
        float y=p.y*.5+.5;
        float soft=pow(abs(dot(normalize(n),normalize(eye))),1.6);
        float flow=.7+.3*sin(p.x*9.+y*26.-time*1.9);
        vec3 light=mix(vec3(.42,.2,.95),vec3(1.,.76,.3),healing);
        gl_FragColor=vec4(light*soft*flow*pow(1.-y,1.7)*.55*open,1.);
      }`,
    }),
  );
  column.renderOrder = 3;
  const group = new T.Group();
  group.add(cracks, heart, column);
  group.visible = false;
  // The cracks follow the hillside in world space.
  cracks.frustumCulled = column.frustumCulled = false;
  scene.add(group);

  const centre = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3(0, 1, 0),
    side = new T.Vector3(),
    ahead = new T.Vector3(),
    at = new T.Vector3(),
    normal = new T.Vector3();
  const heartPos = new T.Vector3();
  const rest = ground.getAttribute("position").clone();
  let lift = 3.6,
    swing = 0,
    turn = 0;
  // How the bared heart moves: metres from the centre and radians a second.
  const wander = { radius: 0, speed: 0 };

  function place(pos: T.Vector3) {
    centre.copy(pos);
    up.copy(pos).normalize();
    side.set(1, 0, 0);
    if (Math.abs(up.x) > 0.9) side.set(0, 0, 1);
    side.projectOnPlane(up).normalize();
    ahead.crossVectors(up, side);
    const points = ground.getAttribute("position");
    for (let i = 0; i < points.count; i++) {
      at.copy(centre)
        .addScaledVector(side, rest.getX(i) * spread)
        .addScaledVector(ahead, rest.getY(i) * spread)
        .normalize();
      const h = height(at);
      surfaceNormal(at, h, normal);
      at.multiplyScalar(R + h).addScaledVector(normal, 0.07);
      points.setXYZ(i, at.x, at.y, at.z);
    }
    points.needsUpdate = true;
    column.position.copy(centre);
    column.quaternion.setFromUnitVectors(axis, up);
    heart.quaternion.copy(column.quaternion);
  }
  // @frame-begin
  // The heart hangs out of reach until its guards are gone.
  function frame(dt: number, time: number, shown: boolean, width: number, exposed: boolean, reduced: boolean) {
    group.visible = shown && width > 0.01;
    if (!group.visible) return;
    clock.value = reduced ? time * 0.35 : time;
    open.value = width;
    flash.value = Math.max(0, flash.value - dt * 5);
    bare.value += ((exposed ? 1 : 0) - bare.value) * (1 - Math.exp(-dt * 4));
    lift += ((exposed ? 1.15 : 3.7) - lift) * (1 - Math.exp(-dt * 3));
    swing += ((exposed && healing.value === 0 ? wander.radius : 0) - swing) * (1 - Math.exp(-dt * 1.6));
    if (swing > 0.02) {
      turn += dt * wander.speed;
      at.copy(centre)
        .addScaledVector(side, Math.cos(turn) * swing)
        .addScaledVector(ahead, Math.sin(turn) * swing)
        .normalize();
      heartPos.copy(at).multiplyScalar(R + height(at));
    } else heartPos.copy(centre);
    heartPos.addScaledVector(up, lift + (reduced ? 0 : Math.sin(time * 1.7) * 0.14));
    heart.position.copy(heartPos);
    heart.scale.setScalar(Math.max(0.001, width) * (1 + flash.value * 0.22));
  }
  // @frame-end
  return {
    place,
    frame,
    healing,
    flash,
    wander,
    heart: heartPos,
    warmup(on: boolean) {
      group.visible = on;
    },
  };
}
