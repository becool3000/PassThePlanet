import * as T from "three";
import { gems } from "./atlas";
import { R } from "./world";
import type { Motion } from "./motion";
import type { Player } from "./sky";

// A completed cut can be worn as a short trail. All colours, including a
// cycling prism, share a single draw. No extra camera or post-process pass.
export function createSparkles(scene: T.Scene) {
  const colors = gems.map((g) => new T.Color(g.color));
  const particles = Array.from({ length: 18 }, () => ({
    position: new T.Vector3(),
    up: new T.Vector3(),
    time: 0,
  }));
  const trail = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 st;
      varying vec3 hue;
      void main(){
        st=position.xy;
        hue=sqrt(instanceColor);
        vec4 mv=modelViewMatrix*instanceMatrix[3];
        mv.xy+=position.xy*length(instanceMatrix[0].xyz);
        gl_Position=projectionMatrix*mv;
      }
    `,
      fragmentShader: `
      varying vec2 st;
      varying vec3 hue;
      void main(){
        vec2 d=sqrt(abs(st*vec2(1.17,1.)));
        float r=d.x+d.y;
        float star=1.-smoothstep(.82,.97,r);
        float core=1.-smoothstep(.38,.77,r);
        gl_FragColor=vec4(mix(.14+.86*hue,vec3(1.,.98,.92),core),star+.36*exp(-6.*dot(st,st)));
      }
    `,
    }),
    particles.length,
  );
  trail.frustumCulled = false;
  trail.renderOrder = 4;
  trail.setColorAt(0, colors[0]);
  scene.add(trail);
  let next = 0,
    distance = 0,
    tier = -1;
  const side = new T.Vector3(),
    obj = new T.Object3D();
  function wear(choice: number) {
    if (tier === choice) return;
    tier = choice;
    for (const node of particles) node.time = 0;
    distance = 0;
  }
  // @frame-begin
  function step(dt: number, m: Motion, p: Player, active: boolean) {
    if (tier < 0) return;
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      if (a.time > 0) {
        a.time -= dt;
        a.position.addScaledVector(a.up, 0.76 * dt);
      }
    }
    if (!active || m.reduced) return;
    const speed = m.horizontal.length();
    if (speed < 1) return;
    distance += dt * speed;
    if (distance < 0.47) return;
    distance -= 0.47;
    const a = particles[next];
    a.time = 0.55;
    a.up.copy(p.up);
    side.crossVectors(p.up, m.horizontal).normalize();
    a.position
      .copy(p.up)
      .multiplyScalar(R + p.altitude + 0.79 + 0.23 * Math.cos(next * 1.78))
      .addScaledVector(side, (next % 2 ? 1 : -1) * (0.46 + 0.25 * Math.sin(next * 2.4)))
      .addScaledVector(m.horizontal, -0.032);
    next = (next + 1) % particles.length;
  }
  function frame(active: boolean) {
    let n = 0;
    if (tier >= 0 && active)
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        if (a.time <= 0) continue;
        obj.position.copy(a.position);
        obj.scale.setScalar((0.18 + 0.064 * Math.sin(i * 2.4)) * Math.sin((Math.PI * a.time) / 0.55));
        obj.updateMatrix();
        trail.setColorAt(n, colors[tier === colors.length - 1 ? i % (colors.length - 1) : tier]);
        trail.setMatrixAt(n++, obj.matrix);
      }
    trail.count = n;
    if (n) {
      trail.instanceMatrix.needsUpdate = true;
      if (trail.instanceColor) trail.instanceColor.needsUpdate = true;
    }
  }
  // @frame-end
  return {
    wear,
    step,
    frame,
    warmup(on: boolean) {
      trail.count = on ? 1 : 0;
    },
  };
}
