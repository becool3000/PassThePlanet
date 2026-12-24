// When the Hollow wakes, colour drains out of the whole planet and everyone
// goes with it. Every place belongs to the land of one rift. Closing that rift
// sends the colour of its land rolling out again, and its people come home.
// One set of uniforms is shared, so the ground, sea, sky, plants and houses
// all fade and heal together.
import * as T from "three";
import { claimGLSL, faultUniforms, landAt, shareOf } from "./faults";

const rifts = 8,
  radius = 282;
// Beyond the far side of the planet.
export const everywhere = 1000;
export const blight = {
  // xyz is the rift and w is how far its land has healed, in metres.
  wounds: { value: Array.from({ length: rifts }, () => new T.Vector4(0, 0, 0, everywhere)) },
  // 0 while the whole planet has its colour, which skips the work.
  torn: { value: 0 },
  // How many metres the edge of the dark is spread over.
  soft: { value: 5 },
  // The front glows violet as it spreads and gold while a land heals.
  rim: { value: new T.Color(0x3a1466) },
};
export function blightUniforms(shader: { uniforms: Record<string, T.IUniform> }) {
  shader.uniforms.wounds = blight.wounds;
  shader.uniforms.torn = blight.torn;
  shader.uniforms.woundSoft = blight.soft;
  shader.uniforms.woundRim = blight.rim;
  faultUniforms(shader);
}
export const drainedGLSL = `
${claimGLSL}
uniform vec4 wounds[${rifts}];
uniform float torn,woundSoft;
float drained(vec3 p){
  if(torn<.5)return 0.;
  float wave=sin(p.x*.31+p.z*.22)*1.6+sin(p.z*.9-p.y*.7)*.7;
  vec3 u=normalize(p);
  float s[${rifts}],best=-9.;
  claims(u,s);
  for(int i=0;i<${rifts};i++)best=max(best,s[i]);
  float sum=0.,held=0.;
  for(int i=0;i<${rifts};i++){
    float d=distance(u*${radius.toFixed(1)},wounds[i].xyz);
    float k=exp((s[i]-best)*${(radius * 0.3).toFixed(2)});
    sum+=k;
    held+=k*smoothstep(wounds[i].w-woundSoft,wounds[i].w,d+wave);
  }
  return held/sum;
}
`;
// Ash keeps a mauve cast. The style never falls back to a plain grey.
export const witherGLSL = `
uniform vec3 woundRim;
vec3 wither(vec3 c,float d){
  float l=dot(c,vec3(.3,.55,.15));
  vec3 ash=l*vec3(.60,.55,.80)+vec3(.012,.006,.035);
  return mix(c,ash,d)+woundRim*d*(1.-d)*4.;
}
`;

// The distance from each rift to the furthest corner of its own land.
export const landReach = new Float32Array(rifts);
// The middle of each land, which is where the lens looks for it.
export const landHeart = Array.from({ length: rifts }, () => new T.Vector3());
export function survey() {
  const p = new T.Vector3(),
    probe = new T.Vector3(),
    count = 2400;
  for (let n = 0; n < count; n++) {
    const y = 1 - (2 * n + 1) / count,
      r = Math.sqrt(1 - y * y);
    p.set(Math.cos(n * 2.39996) * r, y, Math.sin(n * 2.39996) * r).multiplyScalar(radius);
    const best = landAt(probe.copy(p).normalize()),
      w = blight.wounds.value[best];
    landHeart[best].add(p);
    landReach[best] = Math.max(landReach[best], Math.hypot(p.x - w.x, p.y - w.y, p.z - w.z));
  }
  for (const h of landHeart) h.normalize();
}

const at = new T.Vector3();
// @frame-begin
// The same measure for the game's own rules, from 0 to 1. Height is ignored,
// so the cloud city and the caves belong to the land they are over or under.
export function drainAt(pos: T.Vector3) {
  if (blight.torn.value < 0.5) return 0;
  const soft = blight.soft.value;
  const best = landAt(at.copy(pos).normalize());
  at.multiplyScalar(radius);
  let sum = 0,
    held = 0;
  for (let i = 0; i < rifts; i++) {
    const k = shareOf(i, best),
      w = blight.wounds.value[i];
    sum += k;
    held += k * T.MathUtils.smoothstep(Math.hypot(at.x - w.x, at.y - w.y, at.z - w.z), w.w - soft, w.w);
  }
  return held / sum;
}
// Call once a frame, after the wounds have moved.
export function measure() {
  let torn = 0;
  for (let i = 0; i < rifts; i++) if (blight.wounds.value[i].w < everywhere) torn = 1;
  blight.torn.value = torn;
}
// Nobody is here until the rift that holds this land is closed.
export function emptied(pos: T.Vector3) {
  return drainAt(pos) > 0.5;
}
export function witherTone(c: T.Color, d: number) {
  if (d <= 0) return;
  const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
  c.r += (l * 0.6 + 0.012 - c.r) * d;
  c.g += (l * 0.55 + 0.006 - c.g) * d;
  c.b += (l * 0.8 + 0.035 - c.b) * d;
}
// @frame-end
