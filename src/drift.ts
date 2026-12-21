import * as T from "three";
import { Art, tau } from "./fieldPaint";
import { randomStream } from "./models";

// A handful of drifting, locally lit specks around a landmark. Each group
// shares one mesh and the positions are evaluated on the GPU.
export function drift(
  a: Art,
  pos: T.Vector3,
  colour: number,
  kind: "snow" | "ember" | "steam" | "twinkle" | "petal",
  width: number,
  height: number,
  count: number,
  size: number,
  rate = 1,
) {
  const seed = randomStream(count * 153);
  const snow = kind === "snow",
    petal = kind === "petal",
    steam = kind === "steam",
    star = kind === "twinkle";
  const geo = steam ? new T.IcosahedronGeometry(1) : new T.OctahedronGeometry(1);
  const phases: number[] = [];
  for (let i = 0; i < count; i++) {
    const f = Math.sqrt(seed()) * width;
    const t = tau * seed();
    phases.push(f * Math.sin(t), seed(), f * Math.cos(t), 0.5 + seed() * 0.88);
  }
  const start = new T.InstancedBufferAttribute(new Float32Array(phases), 4);
  geo.setAttribute("phase", start);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: 0 }, tint: { value: new T.Color(colour) } },
    vertexShader: `
    uniform float t;
    attribute vec4 phase;
    varying float alpha;
    void main(){
      float progress=fract(phase.y+t*phase.w);
      float swell=sin(progress*3.141593);
      vec3 s=vec3(${size.toFixed(4)})*phase.w;
      ${petal ? "s*=vec3(1.4,.36,.72);" : star ? "s*=vec3(.66,1.56,.66);" : steam ? "s*=.47+.87*progress;" : "s.y*=1.28;"}
      float f=progress*7.+phase.y*28.;
      vec3 p=position*s*sqrt(swell);
      ${petal ? "p.xy=mat2(cos(f),sin(f),-sin(f),cos(f))*p.xy;" : ""}
      p.xz+=phase.xz+vec2(cos(f),sin(f*1.2))*swell*${steam ? ".28" : star ? ".21" : snow ? "1.58" : petal ? "2.14" : ".51"};
      p.y+=${height.toFixed(3)}*${snow || petal ? "(1.-progress)" : "progress"};
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      alpha=swell*${steam ? ".64" : ".97"};
    }`,
    fragmentShader: `
    uniform vec3 tint;
    varying float alpha;
    void main(){
      gl_FragColor=vec4(tint,alpha);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = a.place(new T.InstancedMesh(geo, mat, count), pos);
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, height * 0.5, 0), width + height * 0.5 + 1);
  a.animate(({ time, lite }) => {
    mat.uniforms.t.value = time * rate;
    mesh.count = lite ? Math.ceil(count * 0.31) : count;
  });
  return mesh;
}
