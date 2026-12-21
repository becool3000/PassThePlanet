import * as T from "three";
import { Art, tau } from "./fieldPaint";

// Bind a local, metre-scale shader to the planet. Each vertex keeps the
// direction of the ground beneath it, even when the tide covers the steps.
// The last ring is the skirt so a high tide also looks right from the beach.
export function basin(a: Art, radius: number, paint: string, level = 0.055) {
  const geometry = new T.BufferGeometry();
  const coords: number[] = [],
    positions: number[] = [],
    rings: number[] = [],
    indices: number[] = [];
  const floor = a.pos(0, 0).length();
  const sides = 88,
    bands = 14;
  for (let b = 0; b <= bands + 1; b++) {
    const r = radius * Math.min(b / bands, 1);
    for (let i = 0; i < sides; i++) {
      const theta = (i * tau) / sides,
        x = r * Math.sin(theta),
        z = r * Math.cos(theta);
      const v = a.pos(x, z, b > bands ? -0.27 : 0);
      v.setLength(floor + (b > bands ? -0.3 : 0));
      positions.push(v.x, v.y, v.z);
      coords.push(x, z);
      rings.push(b > bands ? 0 : 1);
      if (!b) continue;
      const j = (b - 1) * sides + i,
        k = (b - 1) * sides + ((i + 1) % sides);
      indices.push(j, j + sides, k + sides);
      if (b > 1) indices.push(j, k + sides, k);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
  geometry.setAttribute("surface", new T.Float32BufferAttribute(rings, 1));
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += 3;
  const uniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    radius: { value: radius },
    clock: { value: 0 },
    rise: { value: level },
    night: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    fog: true,
    uniforms,
    vertexShader: `
    #include <fog_pars_vertex>
    attribute float surface;
    uniform float rise;
    varying vec2 pt;
    varying float bank;
    varying vec3 toEye;
    varying vec3 radial;
    void main() {
      pt=uv;
      bank=surface;
      radial=normalize(position);
      vec3 pos=position+radial*rise*surface;
      vec4 mvPosition=modelViewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*mvPosition;
      toEye=cameraPosition-pos;
      #include <fog_vertex>
    }`,
    fragmentShader: `
    #include <common>
    #include <fog_pars_fragment>
    varying vec2 pt;
    varying float bank;
    varying vec3 toEye;
    varying vec3 radial;
    uniform float radius, clock, rise, night;
    float hash(vec2 p) {
      vec3 t=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      t+=dot(t,t.yzx+33.33);
      return fract((t.x+t.y)*t.z);
    }
    float seam(vec2 p){
      vec2 f=fract(p), id=floor(p);
      float m=10., n=10.;
      for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
        vec2 cell=vec2(float(x),float(y));
        vec2 c=vec2(hash(id+cell),hash(id+cell+vec2(2.315,1.743)));
        vec2 d=cell+.17+c*.66-f;
        float g=dot(d,d);
        n=min(n,max(m,g)); m=min(g,m);
      }
      return n-m;
    }
    void main(){
      float r=length(pt);
      float t=clock;
      float rim=smoothstep(radius-1.,radius-.11,r);
      float fresnel=pow(1.-clamp(dot(normalize(toEye),normalize(radial)),0.,1.),3.);
      vec3 col;
      ${paint}
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }
    `,
  });
  const pool = new T.Mesh(geometry, mat);
  pool.name = a.site + " basin";
  a.group.add(pool);
  a.animate(({ time, night, game }) => {
    uniforms.night.value = Number(night);
    uniforms.clock.value = time;
    if (a.site === "fire") uniforms.rise.value = game.state.tide;
  });
  return pool;
}
