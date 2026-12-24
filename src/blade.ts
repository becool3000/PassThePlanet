// Caelumbra's three-stroke combo. The simulation decides when a stroke connects,
// Motion carries the pose to the rig and a single arc mesh draws the trail.
import * as T from "three";
import { bladeAngle, strokeEnd, type Motion } from "./motion";
import type { Player } from "./sky";
import { tint } from "./forms";
import { play } from "./audio";

const lengths = [0.32, 0.32, 0.5];
const contact = 0.16;
const spent = strokeEnd;
// Seconds after a stroke in which another press carries the combo on.
const link = 0.34;
const reach = 2.75;

// Whatever the stroke should turn towards, if anything is close.
type Aim = () => T.Vector3 | null;
export type Stroke = { id: number; kind: number; reach: number; from: T.Vector3; facing: T.Vector3 };

export function createBlade(scene: T.Scene) {
  const arc = new T.Mesh(
    new T.RingGeometry(0.62, reach - 0.25, 56, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: {
        head: { value: 0 },
        way: { value: 1 },
        span: { value: 0 },
        fade: { value: 0 },
        glow: { value: new T.Color() },
      },
      vertexShader: `
      varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec2 p;
      uniform float head,way,span,fade;
      uniform vec3 glow;
      void main(){
        float r=(length(p)-.62)/1.88;
        float lag=mod((head-atan(p.x,p.y))*way,6.28318);
        if(lag>span)discard;
        float tail=1.-lag/max(span,.001);
        float edge=smoothstep(.0,.55,r)*(1.-smoothstep(.93,1.,r));
        float core=smoothstep(.74,.92,r)*(1.-smoothstep(.93,1.,r));
        float a=fade*tail*tail*edge;
        gl_FragColor=vec4(mix(glow,vec3(1.),core*.75)*(a*.75+core*a*.9),1.);
      }
    `,
    }),
  );
  arc.frustumCulled = false;
  // Drawn with Caelumbra, not with the land.
  (arc.material as T.Material).userData.still = true;
  arc.renderOrder = 5;
  arc.visible = false;
  scene.add(arc);

  const facing = new T.Vector3(0, 0, -1),
    side = new T.Vector3(),
    basis = new T.Matrix4(),
    tilt = new T.Quaternion(),
    ahead = new T.Vector3(0, 1, 0);
  const stroke: Stroke = { id: 0, kind: 0, reach, from: new T.Vector3(), facing };
  let clock = 0,
    kind = 0,
    wait = 0,
    queued = false,
    swinging = false,
    live = false;

  // @frame-begin
  function begin(m: Motion, p: Player, aim: T.Vector3 | null) {
    kind = wait > 0 ? (kind + 1) % 3 : 0;
    clock = 0;
    queued = false;
    swinging = true;
    stroke.id++;
    stroke.kind = kind;
    stroke.reach = kind === 2 ? reach + 0.35 : reach;
    if (aim) facing.copy(aim).sub(stroke.from).projectOnPlane(p.up).normalize();
    m.aim.copy(facing);
    // Step into the stroke. Steering still belongs to the player.
    m.horizontal.addScaledVector(facing, m.grounded ? 3.4 : 1.5);
    play(kind === 2 ? "bladeSpin" : "bladeSwing");
  }
  // Returns the stroke on every step in which the edge can connect.
  function step(dt: number, m: Motion, p: Player, press: boolean, centre: T.Vector3, target: Aim) {
    stroke.from.copy(centre);
    if (m.horizontal.lengthSq() > 0.12 && !swinging) facing.copy(m.horizontal);
    facing.projectOnPlane(p.up);
    if (facing.lengthSq() < 1e-5) facing.copy(p.forward);
    facing.normalize();
    const able =
      !m.swimming && !m.onKite && !m.roll && !m.dive && !m.slam && !m.burrow && !m.boost && !m.sting && !m.tether.hook;
    wait = Math.max(0, wait - dt);
    if (!able) {
      m.armed = 0;
      swinging = live = queued = false;
      m.slash = 0;
      return null;
    }
    if (press) {
      if (swinging) queued = true;
      else begin(m, p, target());
    }
    live = false;
    if (swinging) {
      const long = lengths[kind];
      clock += dt;
      const k = clock / long;
      live = k >= contact && k <= spent;
      if (k >= 1 || (queued && k > 0.66)) {
        swinging = false;
        wait = link;
        if (queued) begin(m, p, target());
      }
    }
    m.slash = swinging ? Math.max(0.001, clock / lengths[kind]) : 0;
    m.slashKind = kind;
    m.armed = swinging ? 2.6 : Math.max(0, m.armed - dt);
    return live ? stroke : null;
  }
  function frame(m: Motion, up: T.Vector3, origin: T.Vector3, shown: boolean) {
    arc.visible = shown && m.slash > 0.02;
    if (!arc.visible) return;
    const u = arc.material.uniforms;
    const sweep = T.MathUtils.smoothstep(m.slash, 0.04, spent);
    const wide = kind === 2 ? Math.PI * 2 : 3.7;
    u.way.value = kind === 1 ? 1 : -1;
    u.head.value = bladeAngle(kind, m.slash);
    u.span.value = Math.min(sweep * wide, kind === 2 ? 3.4 : 2.5);
    u.fade.value = (1 - T.MathUtils.smoothstep(m.slash, spent, 0.96)) * (m.reduced ? 0.5 : 1);
    u.glow.value.setHex(m.form === "base" ? 0xffcf6b : tint[m.form]);
    side.crossVectors(facing, up).normalize();
    basis.makeBasis(side, facing, up);
    arc.quaternion.setFromRotationMatrix(basis);
    arc.quaternion.multiply(tilt.setFromAxisAngle(ahead, kind === 0 ? 0.3 : kind === 1 ? -0.3 : 0));
    arc.position.copy(origin).addScaledVector(up, 0.84);
  }
  // @frame-end
  return {
    step,
    frame,
    warmup(on: boolean) {
      arc.visible = on;
    },
  };
}
