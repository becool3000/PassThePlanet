// Where the Hollow has torn the planet open, colour drains out of the ground
// and everything growing on it. Up to eight wounds share one uniform, so the
// terrain, grass, trees and props all fade and heal together.
import * as T from "three";

export const maxWounds = 8;
export const blight = {
  // xyz is the centre on the surface and w the radius in metres.
  wounds: { value: Array.from({ length: maxWounds }, () => new T.Vector4()) },
  // The rim glows violet while a wound spreads and gold while it heals.
  rim: { value: new T.Color(0x3a1466) },
};
export function blightUniforms(shader: { uniforms: Record<string, T.IUniform> }) {
  shader.uniforms.wounds = blight.wounds;
  shader.uniforms.woundRim = blight.rim;
}
export const drainedGLSL = `
uniform vec4 wounds[${maxWounds}];
float drained(vec3 p){
  float d=0.;
  for(int i=0;i<${maxWounds};i++){
    float r=wounds[i].w;
    if(r<.05)continue;
    float edge=(sin(p.x*.9+p.z*.6)*1.1+sin(p.z*1.3-p.y*.8)*.8)*min(1.,r*.1);
    d=max(d,1.-smoothstep(r-2.8,r,distance(p,wounds[i].xyz)+edge));
  }
  return d;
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
