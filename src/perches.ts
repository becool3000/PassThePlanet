import * as T from "three";
import { Paint } from "./models";
import { anchors, buds, perches, type Perch } from "./excursions";
import { Art, cedar, coral, gold, half, ink, leaf, milk, rosette, sides, sun, tau, teal } from "./fieldPaint";

function bough(a: Art, o: Perch) {
  const p = a.solid,
    f = a.distant,
    r = o.radius;
  p.add("roof", 0x763c36, 0, -0.614, 0, r, 0.944, r, Math.PI)
    .add("column", 0xb96439, 0, -0.348, 0, r, 0.376, r)
    .add("column", 0x93cf39, 0, -0.103, 0, r * 0.989, 0.202, r * 0.989)
    .add("ring", 0xc2eb64, 0, -0.027, 0, r * 0.902, r * 0.902, 0.537, half);
  for (let j = 0; j < 13; j++) {
    const y = (j * tau) / 13;
    f.add(
      "plume",
      j % 3 === 1 ? 0x188753 : 0x34aa52,
      Math.sin(y) * r * 0.931,
      -0.404,
      Math.cos(y) * r * 0.931,
      0.391,
      0.458 + 0.132 * (j % 4),
      0.208,
      2.89,
      y,
      0.16,
    );
    if (j % 3 === 0) f.add("bead", j % 2 ? 0xff5267 : 0xffdb48, Math.sin(y) * r, -0.295, Math.cos(y) * r, 0.184);
  }
  const slot = buds.indexOf(o.centre);
  if (slot >= 0) {
    const bloom = new Paint();
    rosette(bloom, 0, 0.012, 0, 1.15, 0xffda33);
    const glowing = a.place(bloom.bake("glow"), o.centre);
    rosette(p, 0, 0.025, 0, 1.14, 0xff5d90);
    a.animate((s) => {
      glowing.visible = s.game.has("canopy", slot);
    });
  }
}
function lily(p: Paint, r: number) {
  p.add("pebble", 0x159763, 0, -0.309, 0, r * 1.069, 0.34, r)
    .add("column", 0x75d549, 0, -0.112, 0, r, 0.219, r)
    .add("ring", 0xcfe85a, 0, -0.024, 0, r * 0.91, r * 0.91, 0.47, half);
  for (const s of sides) {
    for (let j = 0; j < 3; j++)
      p.rod(
        0xcbf172,
        [0, 0.012, (-0.44 + j * 0.38) * r],
        [s * r * (0.755 - j * 0.085), 0.012, r * (-0.12 + j * 0.34)],
        0.044,
      );
  }
  p.rod(0xcafa5b, [0, 0.014, -r * 0.96], [0, 0.014, r * 0.993], 0.073);
}
function mushroom(a: Art, o: Perch) {
  const cap = new Paint(),
    r = o.radius;
  a.solid.add("barrel", 0xffce8a, 0, -0.565, 0, r * 0.413, 1.32, r * 0.413);
  cap
    .add("cap", milk, 0, -0.357, 0, r, 0.47, r)
    .add("cap", 0xf83361, 0, -0.274, 0, r * 1.034, 0.609, r * 1.034)
    .add("ring", 0xffea80, 0, 0.04, 0, r * 0.297, r * 0.297, 0.794, half);
  for (let i = 0; i < 9; i++) {
    const y = (i * tau) / 9;
    cap.add(
      "pebble",
      milk,
      Math.sin(y) * r * 0.717,
      -0.093,
      Math.cos(y) * r * 0.716,
      0.234,
      0.082,
      0.236,
      0.137,
      y,
    );
  }
  const mesh = a.place(cap.bake("satin"), o.centre);
  let bounce = 0;
  a.animate(({ game, motion }) => {
    if (game.state.pad === o && motion.popped) bounce = 1;
    if (bounce > 0) {
      bounce = Math.max(0, bounce - 0.068);
      mesh.scale.y = 1 + (motion.reduced ? 0.146 : 0.375) * Math.sin(bounce * 12) * bounce;
    }
  });
}
function basalt(a: Art, o: Perch) {
  const p = a.solid,
    r = o.radius,
    h = o.h;
  p.add("roof", 0x44243b, 0, -h * 0.6, 0, r * 0.933, h * 1.25, r * 0.933, Math.PI)
    .add("column", 0x683147, 0, -0.465, 0, r, 0.464, r)
    .add("column", 0x35263d, 0, -0.134, 0, r * 0.992, 0.267, r * 0.992)
    .add("ring", 0xb6604b, 0, -0.097, 0, r * 0.89, r * 0.89, 1.17, half);
  const base = Math.max(0.753, h * 0.86);
  for (let j = 0; j < 9; j++) {
    const y = (j * tau) / 9,
      z = Math.cos(y) * r * 0.812,
      x = Math.sin(y) * r * 0.812;
    a.distant.add(
      "column",
      j % 2 ? 0x542b42 : 0x683447,
      x,
      -base * 0.61 - 0.387,
      z,
      r * 0.28,
      base * (0.77 + (j % 3) * 0.141),
      r * 0.28,
    );
  }
  a.light.add("ring", 0xff5514, 0, -0.304, 0, r * 0.978, r * 0.978, 0.786, half);
}
function quench(a: Art, o: Perch) {
  const p = new Paint(),
    r = o.radius;
  p.add("column", 0x41507a, 0, -o.h * 0.629, 0, r, 1.22 * o.h, r)
    .add("column", 0x87defa, 0, -0.183, 0, r, 0.365, r)
    .add("ring", 0xc6fffa, 0, -0.08, 0, r * 0.868, r * 0.868, 0.91, half);
  const rock = a.place(p.bake("satin"), o.centre);
  const embers = new Paint();
  embers
    .add("column", 0xe95c13, 0, 0.01, 0, r, 0.08, r)
    .add("ring", sun, 0, 0.05, 0, r * 0.866, r * 0.866, 1.3, half);
  for (let i = 0; i < 7; i++) {
    const y = (tau * i) / 7;
    embers.add("leaf", gold, Math.sin(y) * r * 0.72, 0.138, Math.cos(y) * r * 0.72, 0.162, 0.428, 0.143);
  }
  const hot = a.place(embers.bake("glow"), o.centre);
  a.animate(({ game }) => {
    rock.visible = game.solid(o);
    hot.visible = !rock.visible;
    if (hot.visible) hot.position.copy(o.normal).multiplyScalar(o.centre.length() - o.h + game.state.tide + 0.072);
  });
}
function floe(p: Paint, r: number) {
  p.add("column", 0xc9fbff, 0, -0.17, 0, r, 0.336, r).add(
    "roof",
    0x74d9f9,
    0,
    -0.826,
    0,
    r * 0.968,
    1.16,
    r * 0.968,
    Math.PI,
  );
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7;
    p.add(
      "leaf",
      i % 2 ? 0xa1fdff : 0x91bdf8,
      r * 0.777 * Math.sin(a),
      -0.876,
      r * 0.777 * Math.cos(a),
      0.312,
      0.659 + 0.22 * (i % 4),
      0.311,
    );
  }
}
function planetoid(a: Art, o: Perch) {
  const p = o.kind === "night" ? new Paint() : a.solid,
    r = o.radius;
  p.add("column", 0x594995, 0, -0.336, 0, r, 0.268, r)
    .add("column", o.kind === "night" ? 0x57ddff : 0x8970dc, 0, -0.128, 0, r, 0.258, r)
    .add("ring", gold, 0, -0.048, 0, r * 0.894, r * 0.894, 0.82, half)
    .add("pebble", 0x323267, 0, -0.76, 0, r * 0.971, 0.704, r * 0.971)
    .add("leaf", 0xe576f0, 0, -1.276, 0, 0.371, 0.855, 0.371);
  if (o.kind === "night") {
    const platform = a.place(p.bake("satin"), o.centre);
    const target = new Paint().add("ring", 0xa56dff, 0, -0.06, 0, r * 0.974, r * 0.974, 0.47, half);
    const ghost = a.place(target.bake("glow"), o.centre);
    a.animate(({ game, motion }) => {
      platform.visible = game.solid(o);
      const fading = platform.visible && motion.moonlight < 1.47;
      ghost.visible = fading || !platform.visible;
      ghost.position.copy(o.centre).addScaledVector(o.normal, fading ? 0.163 : 0);
      ghost.scale.setScalar(fading ? 1.047 + 0.09 * (1 - motion.moonlight / 1.47) : 1);
    });
  }
}
function kite(a: Art, o: Perch) {
  const p = a.solid,
    r = o.radius;
  p.add("pebble", 0xc0ebff, 0, -0.365, 0, r * 1.081, 0.35, r * 1.068)
    .add("column", milk, 0, -0.129, 0, r, 0.261, r)
    .add("leaf", coral, 0, 0.015, 0, r * 0.841, 0.045, r * 0.913);
  for (let j = 0; j < 7; j++) {
    const y = (j * tau) / 7;
    a.distant.add("bead", 0xb0def3, Math.sin(y) * r * 0.735, -0.461, Math.cos(y) * r * 0.735, 0.79, 0.468, 0.742);
  }
  if (o.order % 2 === 1) {
    for (const s of sides)
      p.rod(gold, [0, 0.039, -r * 0.688], [r * 0.847 * s, 0.039, r * 0.117], 0.043).rod(
        gold,
        [0, 0.039, r * 0.084],
        [r * 0.514 * s, 0.039, r * 0.542],
        0.043,
      );
    const flag = new Paint();
    bannerFlag(flag);
    const pennant = a.place(flag.bake("glow"), o.centre);
    a.animate(({ game }) => {
      pennant.visible = game.has("kite", (o.order - 1) / 2);
    });
  }
}
function bannerFlag(p: Paint) {
  p.add("stick", cedar, 1.669, 1.197, 0, 0.053, 2.4, 0.053)
    .add("leaf", sun, 2.291, 2.044, 0, 0.785, 0.377, 0.094)
    .add("bead", gold, 1.669, 2.402, 0, 0.127);
}
function teacup(a: Art, o: Perch) {
  const p = a.solid,
    r = o.radius,
    t = o.order % 2 ? teal : coral;
  p.add("column", milk, 0, -0.135, 0, r, 0.27, r)
    .add("cap", t, 0, -0.865, 0, r, 1.59, r, Math.PI)
    .add("column", gold, 0, -1.62, 0, r * 0.522, 0.163, r * 0.522)
    .add("band", milk, r * 0.958, -0.771, 0, 0.682, 0.646, 0.753)
    .add("ring", gold, 0, 0.042, 0, r * 0.958, r * 0.958, 0.747, half);
  const tea = a.place(
    new Paint().add("column", 0xb96f31, 0, 0.021, 0, r * 0.853, 0.04, r * 0.853).bake("satin"),
    o.centre,
  );
  a.animate(({ game }) => {
    tea.visible = game.has("tea", o.order);
  });
}

function signals(a: Art) {
  for (const node of anchors) {
    if (
      node.kind === "forest"
        ? a.site !== "forest"
        : node.id === "homeSun"
          ? a.site !== "meadow"
          : a.site !== "star"
    )
      continue;
    const p = new Paint(),
      q = new Paint();
    if (node.kind === "forest") {
      for (let i = 0; i < 5; i++) {
        const y = (tau * i) / 5;
        p.add(
          "plume",
          i % 2 ? leaf : 0x25b865,
          Math.sin(y) * 0.44,
          -0.327,
          Math.cos(y) * 0.44,
          0.273,
          0.611,
          0.167,
          0.862,
          y,
        );
      }
      q.add("plume", gold, 0, 0.077, 0, 0.601, 0.997, 0.62).add("plume", sun, 0, 0.11, -0.208, 0.405, 0.768, 0.43);
    } else {
      q.add("orb", 0xffdf6e, 0, 0, 0, 0.649).add("ring", 0xffae40, 0, 0, 0, 1.117, 1.116, 0.822, half + 0.279);
      for (let j = 0; j < 10; j++) {
        const y = (tau * j) / 10;
        q.add("leaf", gold, 0.827 * Math.sin(y), 0.827 * Math.cos(y), 0, 0.112, 0.244, 0.115, 0, 0, -y);
      }
      p.add("bead", ink, 0.188, 0.022, 0.607, 0.059, 0.111, 0.051)
        .add("bead", ink, -0.188, 0.022, 0.607, 0.059, 0.111, 0.051)
        .add("arch", ink, 0, -0.096, 0.642, 0.076, 0.059, 0.177, 0, 0, Math.PI);
    }
    const obj = a.place(new T.Group(), node.pos);
    obj.add(p.bake("satin"), q.bake("glow"));
    const halo = a.place(new Paint().add("ring", 0xffffaa, 0, 0, 0, 1.276, 1.276, 0.67).bake("glow"), node.pos);
    const base = obj.quaternion.clone();
    a.animate(({ time, motion }) => {
      const focus = motion.tether.range === node || motion.tether.hook === node;
      halo.visible = focus;
      obj.quaternion.copy(base).multiply(turn.setFromAxisAngle(up, time * 0.84));
      obj.scale.setScalar((focus ? 1.102 : 1) + Math.sin(time * 2.72) * 0.056);
      if (focus) {
        halo.scale.setScalar(1.1 + 0.117 * Math.sin(time * 5));
        halo.quaternion.copy(base).multiply(turn.setFromAxisAngle(up, time * 2.06));
      }
    });
  }
}
const up = new T.Vector3(0, 1, 0),
  turn = new T.Quaternion();

export function platforms(a: Art) {
  for (const o of perches) {
    if (o.site !== a.site) continue;
    const p = a.align(o.centre);
    switch (o.kind) {
      case "branch":
        bough(a, o);
        break;
      case "leaf":
        lily(p, o.radius);
        break;
      case "cap":
        mushroom(a, o);
        break;
      case "basalt":
        basalt(a, o);
        break;
      case "cold":
        quench(a, o);
        break;
      case "floe":
        floe(p, o.radius);
        break;
      case "gemstone":
      case "night":
        planetoid(a, o);
        break;
      case "kite":
        kite(a, o);
        break;
      case "cup":
        teacup(a, o);
        break;
    }
  }
  signals(a);
}
