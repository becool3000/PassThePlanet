import * as T from "three";
import { gems } from "./atlas";
import { shimmerDelay } from "./chime";

// The first glint follows the strike. Satellite sparks follow the notes of
// the individual cut. Keep eight overlapping pickups in a single draw.
const hues = gems.map((g) => new T.Color(g.color));
const spokes = [4, 4, 6, 3, 10, 6];
const tails = [0.22, 0.32, 0.41, 0.45, 0.51, 0.68];
const tau = Math.PI * 2;
export function gemShimmer(scene: T.Scene) {
  const pool = Array.from({ length: 8 }, () => ({ p: new T.Vector3(), tier: 0, start: -10 }));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 point;
      varying vec3 hue;
      varying float alpha;
      void main(){
        vec4 eye=modelViewMatrix*instanceMatrix[3];
        eye.xy+=instanceMatrix[2].xy+mat2(instanceMatrix[0].xy,instanceMatrix[1].xy)*position.xy;
        point=position.xy;
        hue=sqrt(instanceColor);
        alpha=instanceMatrix[2].z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 point;
      varying vec3 hue;
      varying float alpha;
      void main(){
        vec2 p=sqrt(abs(point));
        float d=p.x+p.y;
        float core=1.-smoothstep(.74,1.,d);
        float fringe=1.-smoothstep(.95,1.18,d);
        float glow=exp(-5.*dot(point,point));
        gl_FragColor=vec4(mix(hue,vec3(1.,1.,.94),core),
          alpha*max(.74*fringe+.26*core,.47*glow));
      }`,
  });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(2, 2), mat, pool.length * 11);
  mesh.renderOrder = 6;
  mesh.frustumCulled = false;
  mesh.setColorAt(0, hues[0]);
  mesh.count = 0;
  scene.add(mesh);
  const stamp = new T.Object3D(),
    axis = new T.Vector3();
  let index = 0,
    count = 0;
  // @frame-begin
  function pickup(tier: number, pos: T.Vector3, time: number) {
    const b = pool[index];
    index = (index + 1) % pool.length;
    b.start = time;
    b.tier = tier;
    b.p.copy(pos);
  }
  function star(hue: T.Color, size: number, stretch: number, angle: number, opacity: number) {
    stamp.rotation.z = angle;
    stamp.scale.set(size, size * stretch, opacity);
    stamp.updateMatrix();
    mesh.setMatrixAt(count, stamp.matrix);
    mesh.setColorAt(count++, hue);
  }
  function frame(time: number, eye: T.Vector3, visible: boolean) {
    count = 0;
    if (visible)
      for (const b of pool) {
        const id = b.tier,
          dt = time - b.start,
          duration = tails[id],
          delay = shimmerDelay[id];
        if (dt < 0 || dt > duration || eye.distanceToSquared(b.p) > 400) continue;
        const t = dt / duration,
          fade = 1 - T.MathUtils.smoothstep(t, 0.27, 1);
        const hue = hues[id],
          n = spokes[id];
        const hit = Math.max(0, 1 - Math.abs(dt - delay) / 0.11);
        if (hit > 0) {
          stamp.position.copy(b.p);
          star(hue, 0.15 + 0.42 * hit, 1.18, 0.26 + dt * 2.9, hit);
        }
        axis.copy(b.p).normalize();
        for (let j = 0; j < n; j++) {
          const phase = (j * tau) / n;
          const offset =
            id === 5 ? 0.046 * j : id === 3 ? 0.051 * j : id === 1 ? (j % 2) * delay : (j % 2) * 0.014;
          const u = Math.min(1, (dt - offset) / (0.89 * duration - offset));
          if (u <= 0) continue;
          const arc = 1 - (1 - u) * (1 - u);
          let a = phase + 0.26,
            r = 0.19 + 0.6 * arc,
            ratio = 1.4,
            spin = 0.17 + u;
          let rise = 0.15 * arc;
          if (id === 0) {
            a += u * 0.71;
            r *= 0.87;
          }
          if (id === 1) {
            a += Math.PI * 0.25;
            spin = -0.29;
            ratio = 1.12;
          }
          if (id === 2) {
            r *= 1.08;
            rise += u * 0.32;
            spin = -a;
          }
          if (id === 3) {
            a = 0.5 + j * 0.93;
            r *= 1.24;
            ratio = 2.36;
            spin = -0.42;
          }
          if (id === 4) {
            r *= j % 2 ? 0.79 : 1.22;
            ratio = 2.21;
            spin = a - Math.PI * 0.5;
          }
          if (id === 5) {
            a += arc * 1.19;
            r *= 1.25;
            rise += arc * 0.42;
            spin = a;
          }
          stamp.position.copy(b.p).addScaledVector(axis, rise);
          const radius = (0.07 + 0.17 * Math.sin(Math.PI * Math.sqrt(u))) * (id === 4 ? 0.84 : 1);
          star(id === 5 ? hues[j] : hue, radius, ratio, spin, fade * (1 - u * u));
          // Store the camera-facing displacement in the unused third column.
          const at = (count - 1) * 16;
          mesh.instanceMatrix.array[at + 8] = Math.cos(a) * r;
          mesh.instanceMatrix.array[at + 9] = Math.sin(a) * r;
        }
      }
    mesh.count = count;
    if (count) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }
  // @frame-end
  return {
    pickup,
    frame,
    warmup(on: boolean) {
      mesh.count = on ? 1 : 0;
    },
  };
}
