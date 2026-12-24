import * as T from "three";
import { R, surfaceNormal } from "./world";
import { point } from "./atlas";
import { createSparkles } from "./sparkles";
import { createTrails } from "./trails";
import { waterSpout } from "./spout";
import { spray, sonar, tremor } from "./ripples";
import type { Player } from "./sky";
import type { Motion } from "./motion";
import type { Form } from "./drip";
import { play } from "./audio";

import { tint } from "./forms";
import { formFX } from "./formfx";
const up = new T.Vector3(0, 1, 0);

// A shared, fixed-size pool. Particles retain their own up direction after the
// player has moved on, so spray and dust stay on their side of the globe.
export function createEffects(scene: T.Scene) {
  const count = 144;
  const sparkles = createSparkles(scene);
  const trails = createTrails(scene),
    powers = formFX(scene);
  const spout = waterSpout(scene);
  const skyAxis = point("sky", 0, 0).normalize(),
    caveAxis = point("cave", 0, 0).normalize();
  const normal = new T.Vector3();
  function slope(m: Motion, dir: T.Vector3) {
    if (m.area === "sky") return skyAxis;
    if (m.area === "cave") return caveAxis;
    if (m.floating || m.swimming || m.skimming || m.floor <= -0.86) return dir;
    return surfaceNormal(dir, m.floor, normal);
  }
  const sparks = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.89, depthWrite: false }),
    count,
  );
  sparks.frustumCulled = false;
  sparks.renderOrder = 4;
  const pool = Array.from({ length: count }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    up: new T.Vector3(),
    color: new T.Color(),
    r: 0,
    life: 0,
    max: 0,
    g: 0,
  }));
  let next = 0,
    distance = 0,
    beat = 0,
    oldForm: Form = "base",
    oldSkid = 0,
    oldDive = 0;
  let oldDash = false,
    oldDig = 0,
    oldDry = 0,
    oldSwim = false;
  const dummy = new T.Object3D(),
    here = new T.Vector3(),
    side = new T.Vector3(),
    temp = new T.Vector3();
  const bubbles = spray(count),
    pulse = sonar(),
    shock = tremor();
  const impactRing = new T.Mesh(
    new T.RingGeometry(0.89, 1, 40),
    new T.MeshBasicMaterial({ color: 0xffe7b6, side: T.DoubleSide, transparent: true, depthWrite: false }),
  );
  // A delayed inner ripple on heavy impacts. Both rings stay anchored
  // to the contact plane, even on a steep landing or an immediate rebound.
  const aftershock = new T.Mesh(
    new T.RingGeometry(0.938, 1, 48),
    new T.MeshBasicMaterial({ color: 0xfff3cc, side: T.DoubleSide, transparent: true, depthWrite: false }),
  );
  const shade = new T.Mesh(
    new T.PlaneGeometry(2.4, 2.4),
    new T.ShaderMaterial({
      uniforms: { density: { value: 0.46 } },
      vertexShader: `
      varying vec2 pt;
      void main(){pt=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      uniform float density;
      varying vec2 pt;
      void main(){gl_FragColor=vec4(.065,.095,.14,density*(1.-smoothstep(.0,.96,length(pt))));}
    `,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  // These belong to whoever stands on them, on a bridge as well as on a land.
  for (const m of [shade, impactRing, aftershock]) m.material.userData.still = true;
  scene.add(shade, sparks, pulse, impactRing, aftershock, bubbles, shock);
  let ringT = 0,
    radius = 0,
    heavy = false,
    wasPulsing = false;
  const yFacing = new T.Vector3(0, 0, 1);
  function burst(at: T.Vector3, color: number, n = 12, force = 1, bubbles = false) {
    side.crossVectors(at, Math.abs(at.y) > Math.abs(at.x) ? yFacing : up);
    if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
    side.normalize();
    temp.crossVectors(at, side).normalize();
    for (let i = 0; i < n; i++) {
      const v = pool[next];
      next = (next + 1) % count;
      const angle = Math.random() * 6.283;
      v.p.copy(at);
      v.up.copy(at).normalize();
      v.v
        .copy(side)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(temp, Math.sin(angle))
        .multiplyScalar(force * (1 + Math.random() * 2.4))
        .addScaledVector(v.up, force * (0.4 + Math.random() * 2));
      v.g = bubbles ? -1.3 : 6.8;
      v.r = (0.045 + Math.random() * 0.075) * Math.min(1.4, force + 0.3);
      v.max = v.life = 0.18 + Math.random() * (bubbles ? 0.77 : 0.27);
      v.color.setHex(color);
    }
  }

  // @frame-begin
  function step(dt: number, m: Motion, p: Player, active: boolean) {
    sparkles.step(dt, m, p, active);
    trails.step(dt, m, p, active);
    powers.step(dt, m, p, active);
    spout.step(dt, m, p, active);
    for (let i = 0; i < count; i++) {
      const v = pool[i];
      if (v.life <= 0) continue;
      v.life -= dt;
      v.v.addScaledVector(v.up, -v.g * dt);
      v.p.addScaledVector(v.v, dt);
    }
    ringT = Math.max(0, ringT - dt);
    if (!active) {
      ringT = 0;
      return;
    }
    const wet = m.floating || m.swimming || m.skimming;
    const color = wet ? tint.water : m.form === "base" && m.area === "cave" ? 0xc28053 : tint[m.form];
    here.copy(p.up).multiplyScalar(R + (m.floating || m.skimming || m.spouted ? 0 : p.altitude) + 0.14);
    const speed = m.horizontal.length();
    if (m.jumped || m.justLanded > 4.2 || m.splash) {
      const f = m.splash ? 1.5 : m.jumped ? 0.8 : Math.min(1.9, m.justLanded / 10);
      ringT = 0.29;
      radius = f;
      heavy = !m.splash && !m.jumped && m.justLanded > 13;
      impactRing.position.copy(here);
      impactRing.quaternion.setFromUnitVectors(yFacing, slope(m, p.up));
      impactRing.material.color.setHex(color);
      if (heavy) {
        aftershock.position.copy(here).addScaledVector(p.up, 0.016);
        aftershock.quaternion.copy(impactRing.quaternion);
        aftershock.material.color.setHex(m.form === "rock" ? 0xffda87 : 0xfff4ce);
      }
      if (!m.reduced) burst(here, color, Math.floor(14 * f), f, m.swimming);
      play(m.splash ? "splash" : m.popped ? "spring" : m.jumped ? "hop" : m.justLanded > 13 ? "thump" : "land");
    }
    if (m.felled) {
      if (!m.reduced) burst(here, 0xd9c7a2, 18, 1.3);
      play("thump");
    }
    if (m.dive > oldDive) play("whoosh");
    if (m.dash && !oldDash) play(m.form === "water" ? "jet" : m.form === "fire" ? "blaze" : "flit");
    if (m.burrow > oldDig) play("rumble");
    if (m.spouted) {
      play("spout");
      if (!m.reduced) burst(here, 0xaafcff, 24, 2.6);
    }
    if (m.shakeDry > oldDry) {
      play("drain");
      if (!m.reduced) burst(here.addScaledVector(p.up, 0.73), 0x97eeff, 18, 1.6);
    }
    if (m.swimming !== oldSwim && !m.spouted) play(m.swimming ? "dunk" : "drain");
    oldDash = m.dash;
    oldDig = m.burrow;
    oldDry = m.shakeDry;
    oldSwim = m.swimming;
    if (m.skid > oldSkid) play("scuff");
    oldDive = m.dive;
    oldSkid = m.skid;
    if (oldForm !== m.form) {
      oldForm = m.form;
      play("change");
      burst(here.addScaledVector(p.up, 0.65), tint[m.form], m.reduced ? 4 : 21, 1.5, m.swimming);
    }
    if (m.pulse > 0 && !wasPulsing) {
      pulse.position.copy(p.up).multiplyScalar(R + p.altitude + 0.78);
      shock.position.copy(p.up).multiplyScalar(R + m.floor + 0.16);
      shock.quaternion.setFromUnitVectors(yFacing, slope(m, p.up));
      if (m.pulseKind === "rock" || m.pulseKind === "water") play(m.pulseKind === "rock" ? "rumble" : "echo");
      else if (!m.reduced) burst(pulse.position, tint[m.pulseKind], 22, 2.1);
    }
    wasPulsing = m.pulse > 0;
    if (speed > 1.1 && (m.grounded || wet || m.boost || m.dive || m.roll)) {
      distance += speed * dt;
      if (distance > (wet || m.dive || m.roll || m.boost || m.burrow ? 0.46 : 1.45)) {
        distance = 0;
        beat = 1 - beat;
        if (!m.reduced) {
          here
            .copy(p.up)
            .multiplyScalar(R + (m.floating || m.skimming ? 0.07 : p.altitude + 0.13))
            .addScaledVector(m.horizontal, -0.028);
          if (!m.grounded) here.addScaledVector(p.up, 0.65);
          burst(here, color, m.burrow ? 6 : m.roll || wet || m.boost ? 4 : 2, m.burrow ? 1.3 : 0.67, m.swimming);
        }
        if (m.grounded && !m.roll && !wet && !m.boost && !m.burrow && !m.skating) {
          if (m.form === "rock" || m.area === "cave") play(beat ? "stone1" : "stone2");
          else if (m.form === "water") play(beat ? "drop1" : "drop2");
          else if (m.form === "air") play(beat ? "wisp1" : "wisp2");
          else play(beat ? "step1" : "step2");
        }
      }
    }
  }
  function frame(m: Motion, dir: T.Vector3, alt: number, active: boolean, grip: T.Object3D) {
    sparkles.frame(active && !m.reduced);
    trails.frame(m, dir, alt, active);
    powers.frame(m, dir, alt, active, grip);
    spout.frame(dir, alt);
    shade.visible = active && !m.swimming && !m.floating;
    if (shade.visible) {
      shade.position.copy(dir).multiplyScalar(R + m.floor + 0.084);
      shade.quaternion.setFromUnitVectors(yFacing, slope(m, dir));
      shade.scale.setScalar(0.84 + Math.max(0, m.impact) * 0.65);
      shade.material.uniforms.density.value = 0.49 / (1 + Math.max(0, alt - m.floor) * 0.71);
    }
    impactRing.visible = active && ringT > 0 && !m.reduced;
    const decay = ringT / 0.29;
    impactRing.scale.setScalar((0.393 + (1 - decay * decay) * (heavy ? 1.52 : 1.217)) * radius);
    impactRing.material.opacity = decay * decay * (heavy ? 0.82 : 0.59);
    aftershock.visible = heavy && impactRing.visible && ringT < 0.227;
    if (aftershock.visible) {
      const echo = ringT / 0.227;
      aftershock.scale.setScalar((1.39 - 0.86 * echo * echo) * radius);
      aftershock.material.opacity = (1 - T.MathUtils.smoothstep(echo, 0.79, 1)) * echo * 0.66;
    }
    pulse.visible = active && m.pulse > 0 && m.pulseKind === "water";
    shock.visible = active && m.pulse > 0 && m.pulseKind === "rock";
    const energy = m.pulse * (m.reduced ? 0.185 : 0.62);
    pulse.scale.setScalar(0.2 + (1.45 - m.pulse) * 13);
    shock.scale.setScalar(0.6 + (1.45 - m.pulse) * 11);
    shock.material.uniforms.strength.value = pulse.material.uniforms.strength.value = energy;
    let j = 0,
      b = 0;
    if (active)
      for (let i = 0; i < count; i++) {
        const v = pool[i];
        if (v.life <= 0) continue;
        dummy.position.copy(v.p);
        dummy.scale.setScalar(v.r * Math.sqrt(v.life / v.max));
        dummy.updateMatrix();
        if (v.g < 0) {
          bubbles.setMatrixAt(b++, dummy.matrix);
          continue;
        }
        sparks.setColorAt(j, v.color);
        sparks.setMatrixAt(j++, dummy.matrix);
      }
    bubbles.count = b;
    if (b) bubbles.instanceMatrix.needsUpdate = true;
    sparks.count = j;
    if (j > 0) {
      sparks.instanceMatrix.needsUpdate = true;
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
    }
  }
  // @frame-end
  sparks.setColorAt(0, new T.Color(0xffffff));
  function warmup(on: boolean) {
    sparkles.warmup(on);
    trails.warmup(on);
    powers.warmup(on);
    spout.warmup(on);
    shade.visible = shock.visible = pulse.visible = impactRing.visible = on;
    bubbles.count = sparks.count = on ? 1 : 0;
  }
  return { step, frame, burst, warmup, wear: sparkles.wear };
}
