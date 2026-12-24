// The way from land to land while the planet is in pieces. Each mended land
// gives a thread of light for every task done, and when it has given them all
// Queen Nymara raises a bridge to the next one adrift: see `src/weaving.ts`.
// This file draws the bridge, holds up whoever walks on it, turns them back
// from lands that are still closed and sets them on the edge again if they fall.
import * as T from "three";
import { faults, landAt, lipAt, sideOf } from "./faults";
import type { Motion } from "./motion";
import type { Progress } from "./progress";
import type { Player } from "./sky";
import { R, crossings, height } from "./world";

const wide = 2.1,
  planks = 58,
  motes = 150,
  abyss = -120;

function light() {
  const uniforms = {
    grown: { value: 0 },
    ghost: { value: 0 },
    // How far along the ghost of the bridge the gathered threads reach.
    thread: { value: 0 },
    time: { value: 0 },
    poise: faults.poise,
    scale: { value: 700 },
  };
  const lift = `
    uniform float grown,ghost,thread,time,poise,scale;
    attribute vec4 seat;attribute vec3 heart;
    varying float lit,edge,along;`;
  const deck = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    side: T.DoubleSide,
    vertexShader: `${lift}
    void main(){
      along=seat.x;edge=seat.y;
      // Every step rises out of the dark and turns into its place.
      float k=clamp((grown-seat.x)*9.+.35,0.,1.);
      k=1.-pow(1.-k,3.);
      lit=k;
      vec3 up=normalize(heart),p=position-heart;
      float s=mix(ghost>.0?.82:0.,1.,k);
      p=p*s+heart-up*(1.-k)*(ghost>0.?0.:5.);
      p-=up*poise;
      p+=up*.03*sin(time*1.6+seat.x*21.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `
    uniform float time,ghost;varying float lit,edge,along;
    void main(){
      float wave=pow(.5+.5*sin(along*34.-time*2.6),6.);
      float rim=smoothstep(.55,.97,abs(edge));
      // Amber glass, lit from within, with the light running up it in waves.
      vec3 c=mix(vec3(1.,.44,.07),vec3(1.6,.98,.32),clamp(rim*.85+wave*.7,0.,1.));
      float a=mix(ghost*(.10+.34*rim)*(.7+.3*sin(time*2.+along*40.)),.66+.30*rim+.2*wave,lit);
      c=mix(vec3(.72,.60,1.2),c,lit);
      if(a<.01)discard;
      gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const glow = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `${lift}
    void main(){
      along=seat.x;edge=seat.z;
      lit=max(smoothstep(0.,.04,grown-seat.x),.8*step(seat.x,thread)*step(.001,thread));
      vec3 up=normalize(heart),p=position;
      float t=fract(seat.w+time*(.05+.06*seat.y));
      p+=up*(t*5.-1.6-poise);
      vec4 v=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      edge=sin(t*3.1416);
      gl_PointSize=clamp((.10+.16*seat.y)*scale/max(1.,-v.z),1.,26.)*step(.01,lit);
    }`,
    fragmentShader: `
    varying float lit,edge,along;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(vec3(1.,.80,.42)*(1.-smoothstep(.1,1.,d))*edge*lit*.9,1.);
    }`,
  });
  deck.userData.still = glow.userData.still = true;
  return { uniforms, deck, glow };
}

export function createCrossings(scene: T.Scene, progress: Progress) {
  const paint = light(),
    p = new T.Vector3(),
    side = new T.Vector3(),
    ahead = new T.Vector3(),
    up = new T.Vector3(),
    corner = new T.Vector3();
  const seat = (c: (typeof crossings)[number], t: number, across: number, out: T.Vector3) => {
    c.at(t, across, out);
    return out.multiplyScalar(R + c.rise(t));
  };
  const spans = crossings.map((c) => {
    const pos: number[] = [],
      hearts: number[] = [],
      seats: number[] = [],
      index: number[] = [];
    for (let i = 0; i < planks; i++) {
      const t = (i + 0.5) / planks,
        turn = 0.07 * Math.sin(i * 2.4),
        long = (c.length / planks) * 0.4,
        half = wide * (0.94 + 0.06 * Math.sin(i * 1.7));
      const heart = seat(c, t, 0, new T.Vector3());
      up.copy(heart).normalize();
      ahead.copy(seat(c, t + 0.01, 0, p)).sub(heart).normalize();
      side.crossVectors(ahead, up).normalize();
      up.crossVectors(side, ahead).normalize();
      // Six points across a slightly dished step, over a lower set of six.
      const from = pos.length / 3;
      for (const drop of [0, -0.16])
        for (const z of [-1, 1])
          for (let x = 0; x <= 5; x++) {
            const u = (x / 5) * 2 - 1;
            corner
              .copy(heart)
              .addScaledVector(side, half * u * (drop ? 0.93 : 1))
              .addScaledVector(ahead, z * long * (1 - 0.35 * u * u) + turn * u)
              .addScaledVector(up, drop + 0.13 * Math.abs(u) ** 3 - 0.02);
            pos.push(corner.x, corner.y, corner.z);
            hearts.push(heart.x, heart.y, heart.z);
            seats.push(t, u, 0, 0);
          }
      for (let x = 0; x < 5; x++)
        for (const [a, b] of [[0, 6], [18, 12], [12, 0], [6, 18]])
          index.push(from + a + x, from + a + x + 1, from + b + x, from + b + x, from + a + x + 1, from + b + x + 1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("heart", new T.Float32BufferAttribute(hearts, 3));
    geo.setAttribute("seat", new T.Float32BufferAttribute(seats, 4));
    geo.setIndex(index);
    const deck = new T.Mesh(geo, paint.deck);
    const spots: number[] = [],
      from: number[] = [],
      rest: number[] = [];
    for (let i = 0; i < motes; i++) {
      const t = (i + 0.5) / motes;
      seat(c, t, Math.sin(i * 12.9) * wide * 1.25, p);
      spots.push(p.x, p.y, p.z);
      from.push(p.x, p.y, p.z);
      rest.push(t, (i * 0.618) % 1, 0, (i * 0.377) % 1);
    }
    const dust = new T.BufferGeometry();
    dust.setAttribute("position", new T.Float32BufferAttribute(spots, 3));
    dust.setAttribute("heart", new T.Float32BufferAttribute(from, 3));
    dust.setAttribute("seat", new T.Float32BufferAttribute(rest, 4));
    const group = new T.Group();
    group.add(deck, new T.Points(dust, paint.glow));
    for (const o of group.children) o.frustumCulled = false;
    group.visible = false;
    scene.add(group);
    return group;
  });

  const last = new T.Vector3(0, 1, 0),
    safe = new T.Vector3(0, 1, 0),
    push = new T.Vector3();
  let here = 0,
    // The bridge at hand, how far along it is lit and where Caelumbra is on it.
    active = -1,
    grown = 0,
    // Where the raising of it has got to, or -1, and whether it is still to come.
    woven = -1,
    held = false,
    t = -1,
    off = 0,
    poise = 0,
    before = 0,
    safeAlt = 0,
    falling = 0,
    fresh = true,
    turned = false;

  // @frame-begin
  function apart() {
    return faults.apart && progress.data.chapter === 1;
  }
  // The deck under a place, above the resting sea, or -Infinity off the bridge.
  function deckAt(u: T.Vector3) {
    t = -1;
    if (active < 0) return -Infinity;
    const c = crossings[active];
    if (c.middle.distanceToSquared(u) > (80 / R) ** 2) return -Infinity;
    t = (Math.atan2(u.dot(c.way), u.dot(c.middle)) * R - c.foot) / c.length;
    off = Math.abs(u.dot(c.beside)) * R;
    if (t < 0 || t > 1 || off > wide + 0.15 || t > grown + 0.012) return -Infinity;
    return c.rise(t);
  }
  function liftAt(u: T.Vector3, land: number) {
    const home = faults.lands.value[land].w;
    if (active < 0 || deckAt(u) === -Infinity) return home;
    const c = crossings[active];
    return T.MathUtils.lerp(faults.lands.value[c.from].w, faults.lands.value[c.to].w, T.MathUtils.clamp((t - c.lip) / (c.shore - c.lip), 0, 1));
  }
  // What the ground is before a step is taken. There is no sea over the drop.
  function terrain(u: T.Vector3, alt: number, ground: number) {
    if (!apart()) return ground;
    const deck = deckAt(u) - poise;
    if (alt > deck - 0.8) return Math.max(ground, deck);
    return lipAt(u) < 0 ? 0 : ground;
  }
  function floor(u: T.Vector3, alt: number, level: number) {
    if (!apart()) return level;
    const deck = deckAt(u) - poise,
      hole = lipAt(u) < 0;
    if (alt > deck - 0.8) return hole ? deck : Math.max(level, deck);
    return hole ? abyss : level;
  }
  // Call after a step and before the floor is found.
  function fence(p: Player, m: Motion) {
    if (!apart()) return;
    const land = landAt(p.up);
    if (fresh || progress.open(land)) here = land;
    for (let i = 0; i < 8; i++) {
      if (i === here || progress.open(i)) continue;
      const gap = sideOf(p.up, here, i) - 1;
      if (gap >= 0) continue;
      const a = faults.lands.value[here],
        b = faults.lands.value[i];
      push.set(a.x - b.x, a.y - b.y, a.z - b.z).projectOnPlane(p.up).normalize();
      p.up.addScaledVector(push, Math.min(3, -gap) / R).normalize();
      const into = m.horizontal.dot(push);
      if (into < 0) m.horizontal.addScaledVector(push, -into * 1.35);
      turned = true;
    }
    // Rock on both sides: whoever has dropped below the lip can't walk out of it.
    if (falling > 0 && lipAt(p.up) >= 0) {
      p.up.copy(last);
      m.horizontal.set(0, 0, 0);
    }
  }
  // Call once a step has settled. Returns true when Caelumbra has to be set back
  // on the edge.
  function settle(dt: number, p: Player, m: Motion) {
    before = poise;
    if (!apart()) {
      poise = faults.poise.value = 0;
      before = 0;
      fresh = true;
      falling = 0;
      return false;
    }
    const jumped = fresh || last.distanceToSquared(p.up) > (4 / R) ** 2,
      lip = lipAt(p.up),
      deck = deckAt(p.up);
    let want = poise;
    if (deck > -Infinity && Math.abs(p.altitude + poise - deck) < 12) want = liftAt(p.up, here);
    else if (lip >= 0) want = faults.lands.value[landAt(p.up)].w;
    if (jumped) {
      // Whoever is carried somewhere arrives on the ground of that land.
      poise = before = lip >= 0 ? faults.lands.value[landAt(p.up)].w : want;
      falling = 0;
    } else if (want !== poise) {
      p.altitude += poise - want;
      m.floor += poise - want;
      poise = want;
    }
    fresh = false;
    last.copy(p.up);
    if (lip > 3 && deck === -Infinity && (m.grounded || m.floating || m.swimming)) {
      safe.copy(p.up);
      safeAlt = m.grounded ? p.altitude : Math.max(-0.8, height(p.up));
    }
    if (lip < 0 && deck === -Infinity && p.altitude < safeAlt - 4) falling += dt;
    else if (lip >= 0) falling = 0;
    return falling > 0.7;
  }
  function frame(dt: number, time: number, shown: boolean) {
    const from = progress.frontier;
    let now = -1;
    for (let i = 0; i < crossings.length; i++) if (crossings[i].from === from) now = i;
    if (now !== active) {
      if (active >= 0) spans[active].visible = false;
      active = now;
      held = false;
      grown = active >= 0 && progress.spanned(from) ? 1.1 : 0;
    }
    if (active < 0) return;
    const share = progress.spans(from) / progress.spansOf(from);
    if (woven >= 0) grown = woven;
    else if (share >= 1 && !held) grown = grown > 0.995 ? 1.1 : grown + dt * 0.16;
    paint.uniforms.thread.value = grown < 1 && woven < 0 ? share : 0;
    spans[active].visible = shown && faults.gape.value > 0.5;
    paint.uniforms.grown.value = grown;
    // While it is being raised, each step comes out of nothing.
    paint.uniforms.ghost.value = grown < 1 && woven < 0 ? 0.55 + 0.45 * share : 0;
    paint.uniforms.time.value = time;
    paint.uniforms.scale.value = innerHeight;
  }
  // The wind has just turned somebody back.
  function halted() {
    const was = turned;
    turned = false;
    return was;
  }
  // @frame-end
  return {
    terrain,
    floor,
    fence,
    settle,
    frame,
    halted,
    // Where to set Caelumbra down after a fall.
    back(out: T.Vector3) {
      falling = 0;
      return out.copy(safe).multiplyScalar(R + safeAlt);
    },
    // Forget the last place, so nothing is carried over from it.
    moved() {
      fresh = true;
      falling = 0;
    },
    get poise() {
      return poise;
    },
    get lastPoise() {
      return before;
    },
    // The threads are all there. The bridge waits for its scene.
    hold() {
      held = true;
    },
    weave(k: number) {
      if (k < 0) held = false;
      woven = k;
    },
    // The foot of the bridge out of a mended land.
    foot(land: number) {
      const c = crossings.find((v) => v.from === land);
      return c ? c.start.clone().multiplyScalar(R + c.low) : null;
    },
    warmup(on: boolean) {
      for (const s of spans) s.visible = on;
    },
  };
}
