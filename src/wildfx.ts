// Show where the wind rises, berries can heal and bells will sing.
// One batch covers everything in reach. Nothing here is a pickup or a light.
import * as T from "three";
import { Vicinity } from "./world";
import { recharge, type outcrops } from "./outcrops";
import type { Progress } from "./progress";

const tau = 2 * Math.PI;
const capacity = 256;
const mote = 0,
  bubble = 1,
  glint = 2,
  note = 3,
  heart = 4,
  ripple = 5;
const inks = {
  sun: new T.Color(0xffe34e),
  cream: new T.Color(0xfff5ae),
  blue: new T.Color(0x82efff),
  snow: new T.Color(0xf5ffff),
  red: new T.Color(0xff564f),
  apricot: new T.Color(0xff973e),
  pink: new T.Color(0xffbaca),
  mint: new T.Color(0xc0ffd1),
};

function layer() {
  const plane = new T.PlaneGeometry(2, 2);
  const geo = new T.InstancedBufferGeometry();
  geo.setIndex(plane.index);
  geo.setAttribute("position", plane.attributes.position);
  function stream(key: string) {
    const attr = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    geo.setAttribute(key, attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const anchor = stream("anchor"),
    shape = stream("shape"),
    tint = stream("tint");
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 anchor, shape, tint;
      varying vec2 p;
      varying vec4 ink;
      flat varying float design;
      void main() {
        p=position.xy;
        ink=tint;
        design=anchor.w;
        vec4 eye=modelViewMatrix*vec4(anchor.xyz,1.);
        vec2 offset=shape.xy*p;
        if(design==5.){
          // Copper and wind ripples sit in the actual tangent plane.
          vec3 up=normalize(anchor.xyz);
          vec3 a=normalize(cross(up,abs(up.x)<.9 ? vec3(1,0,0):vec3(0,1,0)));
          eye.xyz+=mat3(modelViewMatrix)*(a*offset.x+cross(a,up)*offset.y);
        }else{
          eye.xy+=mat2(shape.z,shape.w,-shape.w,shape.z)*offset;
        }
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec4 ink;
      flat varying float design;
      void main(){
        float r=length(p);
        float d=r-.84;
        vec3 col=ink.rgb;
        if(design==0.){
          col=mix(col,vec3(1.,1.,.91),.673*max(0.,1.-1.28*r));
        }else if(design==1.){
          d=abs(r-.72)-.081;
          d=min(d,length(p-vec2(-.37,.39))-.189);
        }else if(design==2.){
          d=dot(sqrt(abs(p)),vec2(1.))-1.;
        }else if(design==3.){
          // One small quaver. Keep the bell readable with sound off.
          d=length((p+vec2(.23,.51))*vec2(.82,1.))-.299;
          d=min(d,max(abs(p.x-.047)-.115,abs(p.y-.12)-.674));
          d=min(d,max(abs(p.x-.322)-.354,abs(p.y+.51*p.x-.692)-.144));
        }else if(design==4.){
          vec2 q=vec2(abs(p.x),p.y);
          d=min(length(q-vec2(.346,.299))-.451,max(q.x-q.y-.82,q.y-.072));
        }else if(design==5.){
          d=abs(r-.924)-.042;
        }
        float aa=clamp(.61*fwidth(d),.012,.52);
        float fill=1.-smoothstep(-aa,aa,d);
        if(design==3.||design==4.){
          col=mix(vec3(.24,.041,.056),col,fill);
          fill=1.-smoothstep(.094-aa,.094+aa,d);
        }
        gl_FragColor=vec4(col,ink.a*fill);
        #include <colorspace_fragment>
      }`,
    side: T.DoubleSide,
  });
  mat.forceSinglePass = true;
  mat.userData.seat = "anchor.xyz";
  const mesh = new T.Mesh(geo, mat);
  mesh.name = "Wild landmark signals";
  mesh.frustumCulled = false;
  return { mesh, anchor, shape, tint };
}

type Terrain = ReturnType<typeof outcrops>;
export function wildEffects(scene: T.Scene, rocks: Terrain, progress: Progress) {
  const { mesh, anchor, shape, tint } = layer();
  scene.add(mesh);
  type Source = Pick<Terrain["features"][number], "kind" | "pos" | "axis" | "radius" | "last" | "scale">;
  const sources: Source[] = rocks.features.filter((v) => v.kind !== "lily");
  for (const sun of rocks.suns) {
    sources.push({
      kind: "star",
      pos: sun.pos,
      axis: sun.pos.clone().normalize(),
      radius: 1,
      scale: 1,
      last: 0,
    });
  }
  const nearby = new Vicinity(sources, 34);
  const along = new T.Vector3(),
    across = new T.Vector3(),
    point = new T.Vector3();
  const y = new T.Vector3(0, 1, 0),
    turn = new T.Quaternion();
  let n = 0,
    fade = 0;
  // @frame-begin
  function put(
    design: number,
    col: T.Color,
    source: Source,
    x: number,
    h: number,
    z: number,
    w: number,
    b: number,
    strength: number,
    rotation = 0,
  ) {
    if (n >= capacity || strength < 0.035) return;
    point.copy(source.pos).addScaledVector(source.axis, h).addScaledVector(along, x).addScaledVector(across, z);
    anchor.setXYZW(n, point.x, point.y, point.z, design);
    shape.setXYZW(n, w, b, Math.cos(rotation), Math.sin(rotation));
    tint.setXYZW(n, col.r, col.g, col.b, fade * strength);
    n++;
  }
  function frame(up: T.Vector3, centre: T.Vector3, clock: number, show: boolean, night: boolean) {
    n = 0;
    mesh.visible = false;
    if (!show) return;
    const { detail, reduced } = progress.data;
    const hurt = progress.hearts < progress.maxHearts;
    const list = nearby.near(up);
    for (let j = 0; j < list.length; j++) {
      const s = list[j];
      if (!detail && s.kind !== "bells" && s.kind !== "picnic") continue;
      const d = s.pos.distanceToSquared(centre);
      if (d >= 32 * 32) continue;
      fade = 1 - T.MathUtils.smoothstep(d, 19 * 19, 32 * 32);
      turn.setFromUnitVectors(y, s.axis);
      along.set(1, 0, 0).applyQuaternion(turn);
      across.set(0, 0, 1).applyQuaternion(turn);
      const r = s.radius;
      // Freeze the animation without freezing the timer for used berries.
      const t = (reduced ? 0 : clock) + Math.abs(s.pos.x + s.pos.z * 0.23);
      const since = clock - s.last;
      switch (s.kind) {
        case "highlands":
        case "copper": {
          const lift = s.kind === "highlands";
          for (let i = 0; i < (lift ? 3 : 2); i++) {
            const u = (t * (lift ? 0.435 : 0.679) + i * (lift ? 1 / 3 : 0.206)) % 1;
            const span = lift ? r + 1.012 + u * 0.921 : r * (0.33 + 0.94 * u);
            put(
              ripple,
              lift ? inks.snow : inks.cream,
              s,
              0,
              lift ? u * 8.7 - 1.61 : 0.071 + 0.38 * u,
              0,
              span,
              span,
              Math.sin(Math.PI * u) * (lift ? 0.63 : 0.84),
            );
            // From the side the updraft is edge-on. The little vertical
            // gusts still give the direction and reach of the wind.
            if (lift) {
              const yaw = t + (tau * i) / 3;
              put(
                mote,
                i === 1 ? inks.blue : inks.snow,
                s,
                span * 0.79 * Math.cos(yaw),
                8.7 * u - 0.94,
                span * 0.79 * Math.sin(yaw),
                0.063,
                0.583,
                Math.sin(u * Math.PI) * 0.851,
                Math.sin(yaw) * 0.24,
              );
            }
          }
          break;
        }
        case "whistle": {
          for (let i = 0; i < 4; i++) {
            const u = (t * 0.783 + i * 0.25) % 1;
            put(
              mote,
              i % 2 ? inks.mint : inks.snow,
              s,
              (u * 4 - 2) * r,
              0.31 + r * (0.33 + 0.52 * (i % 2) + u * u),
              0.42 * r * (i - 1),
              0.763,
              0.067,
              0.92 * Math.sin(Math.PI * u),
              0.066 + 0.31 * u,
            );
          }
          break;
        }
        case "fire":
        case "meadow":
        case "forest":
        case "sea": {
          const fire = s.kind === "fire",
            sea = s.kind === "sea",
            leaf = s.kind === "forest";
          if (sea && since <= recharge.sea) break;
          for (let i = 0; i < (leaf ? 3 : 5); i++) {
            const u = (t * (fire ? 0.607 : sea ? 0.403 : 0.52) + 0.383 * i) % 1;
            const a = t * (leaf ? 2.42 : 1.278) + i * 2.4;
            const spread = r * (0.174 + 0.087 * i + u * (fire ? 0.44 : 0.92));
            const size = sea ? 0.163 : fire ? 0.087 : 0.117;
            const col = sea ? inks.snow : leaf ? inks.mint : fire && i % 2 ? inks.apricot : inks.sun;
            put(
              sea ? bubble : mote,
              col,
              s,
              spread * Math.cos(a),
              0.075 + u * (fire ? 3.96 : sea ? 2.86 : 2.18),
              spread * Math.sin(a),
              size,
              size * (leaf ? 0.59 : fire ? 1.717 : 1),
              Math.sin(u * Math.PI),
              leaf ? a : fire ? 0.19 * Math.cos(a) : 0,
            );
          }
          break;
        }
        case "ice":
        case "star":
        case "morning": {
          const sky = s.kind === "star",
            ice = s.kind === "ice";
          if (ice && since <= recharge.ice) break;
          for (let i = 0; i < (sky ? 4 : 3); i++) {
            const u = (t * 0.72 + 0.263 * i) % 1;
            const a = t * (sky ? 1.86 : 0.762) + i * (sky ? 0.321 : tau / 3);
            const size = sky ? 0.267 - 0.049 * i : 0.246;
            const span = sky ? 1.79 : r * 0.79;
            const h = sky ? 0.832 * Math.cos(a) : ice ? r * (0.32 + 0.46 * i) : r * (2 + 0.521 * Math.sin(a));
            const col = sky ? inks.cream : ice ? inks.blue : night ? inks.pink : inks.sun;
            put(
              glint,
              col,
              s,
              span * Math.sin(a),
              h,
              span * Math.cos(a),
              size,
              size * 1.36,
              sky ? 0.941 : Math.sin(Math.PI * u),
              0.21,
            );
          }
          break;
        }
        case "bells":
        case "picnic": {
          const bell = s.kind === "bells";
          if (!bell && (!hurt || since <= recharge.picnic)) break;
          const u = 0.5 + 0.34 * Math.sin(t * 3.1);
          put(
            bell ? note : heart,
            bell ? inks.cream : inks.red,
            s,
            (bell ? 0.51 : 0.172) * r * Math.sin(t * 2.38),
            // Above the leaf on the tallest bell or the top of the berries.
            bell ? 4.614 * s.scale + 0.18 + 0.827 * u : s.scale * 1.064 + 0.391 + 0.142 * Math.sin(t * 3),
            0,
            0.267,
            0.274,
            bell ? 0.82 + 0.17 * u : 0.951,
            bell ? 0.21 * Math.sin(t * 3) : 0,
          );
          break;
        }
      }
    }
    mesh.visible = n > 0;
    mesh.geometry.instanceCount = n;
    if (n) {
      anchor.needsUpdate = shape.needsUpdate = tint.needsUpdate = true;
    }
  }
  // @frame-end
  return { frame, mesh };
}
