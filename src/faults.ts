// Where the planet comes apart. Each rift holds the land around it. When the
// Hollow wakes, every land breaks away along its borders and floats outward,
// and when its rift closes it sinks home and joins the lands already mended.
// The same sums run here and in the shaders, so what is drawn, what holds a
// foot and which land a place belongs to always agree.
//
// Every rule of the game keeps the coordinates of the whole planet. Only the
// drawing moves: each land is raised by its own lift, less the lift of the land
// that Caelumbra stands on, so the ground underfoot is always where it always was.
import * as T from "three";

const lands = 8,
  holds = 5,
  radius = 282,
  // How far a held place reaches as it bends the borders round it, in metres.
  spread = 46;
// A land clears its neighbours over this many metres of lift.
const parting = 14;
// How far a torn land floats above its place.
export const adrift = 26;
// The one road round the planet, by rift. Each land's bridge leads to the next.
// The Kite Highlands teach flight, so they wait until there is nowhere left
// that flying could reach too soon.
export const order = [0, 2, 5, 4, 6, 7, 3, 1];
export const after = (land: number) => order[order.indexOf(land) + 1] ?? -1;
export const before = (land: number) => order[order.indexOf(land) - 1] ?? -1;

export const faults = {
  // xyz points at the rift and w is how far its land floats, in metres.
  lands: { value: Array.from({ length: lands }, () => new T.Vector4(0, 1, 0, 0)) },
  // Places that a border has to bend around: a direction, and the land it is in.
  holds: { value: Array.from({ length: holds }, () => new T.Vector4(0, 1, 0, 0)) },
  force: { value: new Float32Array(holds) },
  // Gold along the seams of a land that has just come home.
  seal: { value: new Float32Array(lands) },
  // The lift of the ground that Caelumbra stands on.
  poise: { value: 0 },
  // 0 skips the work while the planet is whole.
  gape: { value: 0 },
  // Whether any land is afloat.
  apart: false,
  // How far anything is drawn from its own place, for culling.
  slack: 0,
};
export function layFaults(dirs: T.Vector3[], places: { dir: T.Vector3; land: number; force: number }[]) {
  dirs.forEach((d, i) => faults.lands.value[i].set(d.x, d.y, d.z, 0));
  places.forEach(({ dir, land, force }, i) => {
    faults.holds.value[i].set(dir.x, dir.y, dir.z, land);
    faults.force.value[i] = force;
  });
}
export function faultUniforms(shader: { uniforms: Record<string, T.IUniform> }) {
  shader.uniforms.lands = faults.lands;
  shader.uniforms.holds = faults.holds;
  shader.uniforms.holdForce = faults.force;
  shader.uniforms.seal = faults.seal;
  shader.uniforms.poise = faults.poise;
  shader.uniforms.gape = faults.gape;
}
// How strongly each land claims a direction.
export const claimGLSL = `
#ifndef CLAIMS
#define CLAIMS
uniform vec4 lands[${lands}],holds[${holds}];
uniform float holdForce[${holds}];
void claims(vec3 u,out float s[${lands}]){
  for(int i=0;i<${lands};i++)s[i]=dot(u,lands[i].xyz);
  for(int j=0;j<${holds};j++){
    vec3 d=(u-holds[j].xyz)*${(radius / spread).toFixed(4)};
    s[int(holds[j].w+.5)]+=holdForce[j]*exp(-dot(d,d));
  }
}
#endif
`;
// The tear nearest to a place: the metres left to its lip, how far it has
// opened, the lift of this land and the gold along the seam. Below zero there
// is no ground.
export const tornGLSL = `
${claimGLSL}
#ifndef RIFT
#define RIFT
uniform float gape,poise,seal[${lands}];
float jag(float x){return abs(fract(x)-.5)*4.-1.;}
float breadth(vec3 u){
  vec3 p=u*${radius.toFixed(1)};
  return 10.2+2.*sin(dot(p,vec3(.061,.043,-.052)))+1.5*jag(dot(p,vec3(.055,-.047,.038)))+.8*jag(dot(p,vec3(-.16,.12,.14)));
}
vec4 rift(vec3 at,out float border){
  vec3 u=normalize(at);
  float s[${lands}];
  claims(u,s);
  int a=0,b=0;
  for(int i=1;i<${lands};i++)if(s[i]>s[a])a=i;
  border=1e5;
  for(int i=0;i<${lands};i++){
    if(i==a)continue;
    float e=${radius.toFixed(1)}*(s[a]-s[i])/distance(lands[a].xyz,lands[i].xyz);
    if(e<border){border=e;b=i;}
  }
  float k=smoothstep(0.,${parting.toFixed(1)},max(lands[a].w,lands[b].w));
  return vec4(border-breadth(u)*k,k,lands[a].w,max(seal[a],seal[b]));
}
#endif
`;
// Paint made for the planet learns to move with its land: each shader finishes
// its own work first and the result is carried outward. A thing with a place of
// its own moves in one piece, and is gone if that place has torn away. Anything
// marked `still`, such as Caelumbra, is drawn where it is.
const raiseGLSL = `
${tornGLSL}
void settled();
void main(){
  settled();
  if(gape<.5)return;
  mat4 seat=modelMatrix;
  #ifdef USE_INSTANCING
    seat=seat*instanceMatrix;
  #endif
  vec3 from=seat[3].xyz;
  bool own=dot(from,from)>3600.;
  if(!own)from=(seat*vec4(position,1.)).xyz;
  if(dot(from,from)<1.)return;
  float border;
  vec4 t=rift(from,border);
  if(own&&t.x<0.)gl_Position=vec4(2.,2.,2.,1.);
  else gl_Position+=projectionMatrix*vec4(mat3(viewMatrix)*normalize(from)*(t.z-poise),0.);
}
`;
const known = new WeakSet<T.Material>();
function teach(m: T.Material) {
  if (known.has(m) || m.userData.still) return;
  known.add(m);
  const compile = m.onBeforeCompile,
    key = m.customProgramCacheKey() + "-adrift" + (m.userData.seat ?? "");
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = function (shader, renderer) {
    compile.call(m, shader, renderer);
    faultUniforms(shader);
    // Some paint keeps the place of each thing in an attribute of its own.
    const seated = m.userData.seat ? raiseGLSL.replace("vec3 from=seat[3].xyz;", `vec3 from=(modelMatrix*vec4(${m.userData.seat},1.)).xyz;`) : raiseGLSL;
    shader.vertexShader = shader.vertexShader.replace(/void\s+main\s*\(\s*\)/, seated + "void settled()");
  };
  m.needsUpdate = true;
}
export function setAdrift(root: T.Object3D, still: T.Object3D[]) {
  for (const s of still)
    s.traverse((o) => {
      if (!("material" in o)) return;
      for (const m of [o.material].flat() as T.Material[]) m.userData.still = true;
    });
  root.traverse((o) => {
    if ("material" in o) for (const m of [o.material].flat() as T.Material[]) teach(m);
  });
}
// A floating land is drawn away from where its bounds say it is.
const meets = T.Frustum.prototype.intersectsSphere,
  wider = new T.Sphere();
T.Frustum.prototype.intersectsSphere = function (sphere) {
  if (faults.slack === 0) return meets.call(this, sphere);
  wider.center.copy(sphere.center);
  wider.radius = sphere.radius + faults.slack;
  return meets.call(this, wider);
};

const score = new Float64Array(lands);
// The nearest border and the land beyond it, from the last lipAt call.
export const beyond = { land: 0, gap: 0, here: 0 };
// @frame-begin
// Call once a frame, after the lands have moved.
export function weigh() {
  let most = 0,
    gold = 0,
    lift = 0;
  for (let i = 0; i < lands; i++) {
    most = Math.max(most, Math.abs(faults.lands.value[i].w - faults.poise.value), Math.abs(faults.lands.value[i].w));
    gold = Math.max(gold, faults.seal.value[i]);
    lift = Math.max(lift, faults.lands.value[i].w);
  }
  faults.apart = lift > 0.01;
  faults.slack = most;
  faults.gape.value = most > 0.01 || gold > 0.01 ? 1 : 0;
}
// How much further over the horizon a floating land can be seen.
export function outlook() {
  return faults.slack === 0 ? 0 : Math.sqrt(2 * radius * faults.slack);
}
function claim(u: T.Vector3) {
  for (let i = 0; i < lands; i++) {
    const l = faults.lands.value[i];
    score[i] = u.x * l.x + u.y * l.y + u.z * l.z;
  }
  for (let j = 0; j < holds; j++) {
    const h = faults.holds.value[j],
      x = u.x - h.x,
      y = u.y - h.y,
      z = u.z - h.z;
    score[h.w] += faults.force.value[j] * Math.exp(-(x * x + y * y + z * z) * (radius / spread) ** 2);
  }
  let best = 0;
  for (let i = 1; i < lands; i++) if (score[i] > score[best]) best = i;
  return best;
}
// The land that a direction belongs to.
export function landAt(u: T.Vector3) {
  return claim(u);
}
// The colour of a land blends into the next over a few metres.
export function shareOf(i: number, best: number) {
  return Math.exp((score[i] - score[best]) * radius * 0.3);
}
function between(a: number, b: number) {
  const p = faults.lands.value[a],
    q = faults.lands.value[b];
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
}
// Metres from a direction to the middle of the border between two lands,
// positive on the side of the first.
export function sideOf(u: T.Vector3, a: number, b: number) {
  claim(u);
  return (radius * (score[a] - score[b])) / between(a, b);
}
function jag(x: number) {
  return Math.abs(x - Math.floor(x) - 0.5) * 4 - 1;
}
// Half the width of a tear that is fully open.
export function breadth(u: T.Vector3) {
  const x = u.x * radius,
    y = u.y * radius,
    z = u.z * radius;
  return (
    10.2 +
    2 * Math.sin(x * 0.061 + y * 0.043 - z * 0.052) +
    1.5 * jag(x * 0.055 - y * 0.047 + z * 0.038) +
    0.8 * jag(-x * 0.16 + y * 0.12 + z * 0.14)
  );
}
// Metres to the nearest border, wherever the lands are.
export function borderAt(u: T.Vector3) {
  const a = claim(u);
  beyond.here = a;
  beyond.gap = Infinity;
  for (let i = 0; i < lands; i++) {
    if (i === a) continue;
    const e = (radius * (score[a] - score[i])) / between(a, i);
    if (e < beyond.gap) {
      beyond.gap = e;
      beyond.land = i;
    }
  }
  return beyond.gap;
}
// Metres to the lip of the nearest tear. Below zero is over the drop.
export function lipAt(u: T.Vector3) {
  const border = borderAt(u),
    apart = Math.max(faults.lands.value[beyond.here].w, faults.lands.value[beyond.land].w);
  return apart > 0 ? border - breadth(u) * T.MathUtils.smoothstep(apart, 0, parting) : border;
}
// @frame-end
