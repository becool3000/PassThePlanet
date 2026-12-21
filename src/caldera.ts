import * as T from "three";
import { Art, gold, half, ink, milk, sides, sun, tau, yAxis } from "./fieldPaint";
import { Paint, randomStream } from "./models";
import { braziers, ventsOfFire } from "./excursions";
import { craterRadius } from "./world";
import { basin } from "./basin";
import { drift } from "./drift";

const soot = 0x37223b,
  ash = 0x543049,
  russet = 0x80384a,
  bronze = 0xc45c39,
  amber = 0xff701d,
  flame = 0xffce32,
  butter = 0xfff2a6;

// Slow convection with a bright seam around each moving plate of crust.
// A second fine band of heat on the beach tracks the same tide as collision.
const molten = `
  vec2 flow=pt+sin(.67*pt.yx+vec2(.63,-.51)*t)*.38+cos(1.17*pt.yx+.81*t)*.15;
  float vein=seam(flow*.513+vec2(t*.09,0.));
  float swell=.5+.5*sin(1.86*flow.x-1.24*flow.y+1.43*t);
  float shimmer=.5+.5*sin(2.71*flow.x+4.09*flow.y-1.86*t);
  vec3 crust=mix(vec3(.59,.019,.023),vec3(1.,.172,.007),swell*.71+shimmer*.29);
  col=mix(vec3(1.,.39,.008),crust,smoothstep(.048,.387,vein));
  col=mix(col,vec3(1.,.84,.147),1.-smoothstep(.003,.062,vein));
  col+=vec3(.15,.1,.023)*fresnel;
  col=mix(col,vec3(1.,.62,.018),rim*.88);
  col=mix(vec3(.39,.008,.017)+.26*vec3(1.,.42,.014)*swell,col,smoothstep(.01,.92,bank));
`;
function vents(a: Art) {
  for (const point of ventsOfFire) {
    const p = new Paint();
    p.add("column", soot, 0, -0.164, 0, 1.81, 0.418, 1.81)
      .add("ring", bronze, 0, 0.052, 0, 1.662, 1.662, 1.814, half)
      .add("column", 0xa43c39, 0, -0.01, 0, 1.455, 0.086, 1.455);
    for (let k = -2; k <= 2; k++) {
      p.add("tile", ash, k * 0.51, 0.078, 0, 0.231, 0.178, 2.811 - Math.abs(k) * 0.32);
    }
    const top = a.place(p.bake("satin"), point);
    const steam = drift(a, point, 0xfffadb, "steam", 1.17, 7.35, 23, 0.553, 0.698);
    const arrows = new Paint();
    for (const s of sides)
      for (let i = 0; i < 2; i++) {
        arrows.add("leaf", 0xfffff3, s * 0.487, 1.42 + i * 0.763, 0, 0.142, 0.779, 0.113, 0, 0, s * 0.878);
      }
    const sign = a.place(arrows.bake("glow"), point);
    const axis = point.clone().normalize();
    const h = point.length() - 0.28;
    a.animate(({ game, time, motion }) => {
      const tide = game.state.tide;
      top.position.copy(axis).multiplyScalar(h + tide);
      const ready = tide < 1.13;
      // The arrow vanishes the exact frame the lift stops.
      sign.visible = steam.visible = ready;
      if (ready) {
        steam.position.copy(top.position);
        sign.position.copy(top.position).addScaledVector(axis, motion.reduced ? 0 : 0.253 * Math.sin(time * 6));
      }
    });
  }
}

function baskets(a: Art) {
  braziers.forEach((v, i) => {
    const p = new Paint(),
      fire = new Paint();
    p.add("column", soot, 0, 0.112, 0, 1.074, 0.235, 1.074)
      .add("roof", bronze, 0, 0.416, 0, 1.122, 0.637, 1.122, Math.PI)
      .add("ring", gold, 0, 0.733, 0, 1.061, 1.061, 1.728, half)
      .add("column", ash, 0, 0.699, 0, 1.027, 0.094, 1.027);
    for (let j = 0; j < 10; j++) {
      const theta = (j * tau) / 10;
      const x = Math.sin(theta),
        z = Math.cos(theta);
      p.add("rock", soot, x * 0.65, 0.769, z * 0.649, 0.316, 0.195, 0.376, 0.034, theta).add(
        "stick",
        ink,
        x * 0.833,
        0.457,
        z * 0.834,
        0.086,
        0.834,
        0.083,
        0.661,
        theta,
      );
      fire.add(
        "plume",
        j % 3 ? amber : 0xff3d13,
        x * 0.562,
        0.821,
        z * 0.552,
        0.42,
        0.854 + 0.46 * (j % 3),
        0.373,
        0.264,
        theta,
        0.166,
      );
    }
    fire
      .add("plume", flame, 0, 1.24, 0, 0.811, 1.71, 0.811, 0, 0, -0.224)
      .add("plume", butter, 0, 0.951, 0.364, 0.474, 1.025, 0.523, 0.221);
    const pad = a.place(p.bake("satin"), v);
    const blaze = a.place(fire.bake("glow"), v);
    const embers = drift(a, v, sun, "ember", 0.843, 4.91, 20, 0.087, 0.57);
    const aim = new Paint();
    for (const s of sides) {
      aim
        .add("stick", gold, s * 1.363, 1.23, 0, 0.073, 2.613, 0.073)
        .add("leaf", flame, s * 1.363, 2.396, 0, 0.407, 0.641, 0.381);
      for (let k = 0; k < 3; k++) aim.add("column", milk, s * 1.363, 0.321 + 0.559 * k, 0, 0.096, 0.232, 0.096);
    }
    const poles = a.place(aim.bake("glow"), v);
    const axis = v.clone().normalize();
    const rotation = poles.quaternion.clone(),
      turn = new T.Quaternion();
    const ground = v.length() - 0.85;
    a.animate(({ time, game }) => {
      const light = game.has("kiln", i);
      const top = ground + Math.max(game.state.tide, 1.011);
      pad.position.copy(axis).multiplyScalar(top);
      blaze.visible = embers.visible = light;
      poles.visible = !light;
      if (light) {
        blaze.position.copy(axis).multiplyScalar(top + 0.587);
        blaze.scale.y = 1 + 0.107 * Math.sin(time * 8.74 + 5 * i);
        embers.position.copy(blaze.position);
      } else {
        poles.position.copy(pad.position);
        poles.quaternion.copy(rotation).multiply(turn.setFromAxisAngle(yAxis, time * 0.56));
      }
    });
  });
}

// The lava falls follow the slope of the mountain. The open side faces the
// player approaching from Saffra’s workshop, like a cutaway kiln.
function ventCone(a: Art, x: number, z: number, scale: number, yaw: number) {
  a.post(x, z, 9.45 * scale, 18.87 * scale, 3.58 * scale);
  a.here(x, z, 0, yaw, scale);
  const p = a.distant,
    l = a.light;
  p.add("roof", ash, 0, 4.8, 0, 10.52, 12.42, 10.52)
    .add("roof", soot, 0, 13.88, 0, 6.14, 9.79, 6.14)
    .add("column", russet, 0, 17.9, 0, 3.667, 1.93, 3.667);
  l.add("column", flame, 0, 18.86, 0, 3.68, 0.263, 3.68).add(
    "ring",
    amber,
    0,
    18.43,
    0,
    3.574,
    3.574,
    3.331,
    half,
  );
  for (let i = 0; i < 24; i++) {
    const beta = (i * tau) / 24;
    const xx = Math.sin(beta),
      zz = Math.cos(beta);
    if (i % 4 === 0) {
      let last = [xx * 3.361, 19.052, zz * 3.361];
      for (let k = 0; k < 8; k++) {
        const r = 3.67 + k * 0.798;
        const b = beta + 0.143 * Math.sin(i + k * 0.91);
        const at = [Math.sin(b) * r, 18.62 - 2.513 * k, Math.cos(b) * r];
        l.rod(i === 0 ? flame : amber, last, at, 0.52).add(
          "stone",
          i === 0 ? flame : amber,
          at[0],
          at[1],
          at[2],
          0.608,
          0.694,
          0.598,
        );
        last = at;
      }
    } else {
      const radius = 7.11 + (i % 2) * 1.81;
      const h = 7 + 0.793 * (i % 5);
      p.add(
        "column",
        i % 2 ? 0x673549 : soot,
        xx * radius,
        h * 0.39,
        zz * radius,
        1.343,
        h * 1.274,
        1.594,
        -0.312,
        beta,
      ).add(
        "column",
        i % 3 ? ash : russet,
        xx * 3.227,
        18.11,
        zz * 3.226,
        0.653,
        2.741 + 0.654 * (i % 3),
        0.733,
        0.114,
        beta,
      );
    }
  }
  for (let i = 0; i < 7; i++)
    l.add(
      "plume",
      i % 2 ? flame : amber,
      Math.sin(i * 3) * 1.7,
      19.3,
      Math.cos(i * 3) * 1.61,
      0.898,
      1.6 + 0.854 * (i % 3),
      0.919,
      0.226,
      i * 3,
    );
  drift(a, a.pos(x, z, 18.91 * scale), 0xffcb40, "ember", 2.98 * scale, 10.44 * scale, 37, 0.261 * scale, 0.391);
  drift(a, a.pos(x, z, 19.41 * scale), 0xb1748a, "steam", 2.12 * scale, 16.11 * scale, 24, 2.724 * scale, 0.205);
}
function forge(a: Art, x: number, z: number, yaw: number, scale: number) {
  a.post(x, z, 3.4 * scale, 5.53 * scale, 2.89 * scale);
  a.post(x, z, 1.382 * scale, 3.2 * scale, 1.36 * scale, 5.2 * scale);
  const p = a.here(x, z, 0, yaw, scale),
    l = a.light;
  p.add("barrel", russet, 0, 1.74, 0, 3.336, 4.19, 3.251)
    .add("column", soot, 0, 0.554, 0, 3.527, 1.17, 3.551)
    .add("cap", 0xce4532, 0, 4.368, 0, 3.712, 2.903, 3.712)
    .add("ring", gold, 0, 3.162, 0, 3.582, 3.582, 2.262, half)
    .add("barrel", soot, 0, 6.499, 0, 1.405, 3.28, 1.404)
    .add("column", bronze, 0, 7.831, 0, 1.626, 0.54, 1.626)
    .add("column", soot, 0, 8.24, 0, 1.694, 0.464, 1.694)
    .add("band", bronze, 0, 1.37, 3.162, 1.336, 1.512, 1.419)
    .add("orb", soot, 0, 1.344, 3.104, 1.393, 1.593, 0.384);
  l.add("orb", amber, 0, 1.134, 3.325, 1.142, 1.36, 0.211)
    .add("orb", flame, 0, 0.84, 3.438, 0.949, 1.122, 0.194)
    .add("column", amber, 0, 6.913, 0, 1.384, 0.268, 1.384);
  for (let i = -2; i <= 2; i++)
    p.add("stick", soot, i * 0.441, 1.128, 3.627, 0.092, 2.46 - Math.abs(i) * 0.219, 0.092);
  for (const s of sides) {
    p.add("barrel", 0xe57c44, s * 2.201, 1.834, 2.487, 0.393, 3.849, 0.388)
      .add("cap", gold, s * 2.253, 3.251, 2.563, 0.529, 0.608, 0.539)
      .add("band", gold, s * 2.968, 1.991, 1.197, 0.62, 0.62, 0.87, 0, s * 1.17);
    l.add("orb", sun, s * 2.981, 1.978, 1.178, 0.573, 0.568, 0.186, 0, s * 1.17);
  }
  drift(a, a.pos(x, z, 8.36 * scale), 0xf3ada2, "steam", 0.686 * scale, 7.24 * scale, 12, 1.626 * scale, 0.231);
}
function surround(a: Art) {
  const rng = randomStream(1679);
  ventCone(a, -19.1, -36.5, 1.074, 0.348);
  ventCone(a, -40, 2, 0.884, 1.7);
  ventCone(a, 37, -17, 0.834, -1.17);
  forge(a, -14.11, 28.441, 1.224, 0.812);
  // Leave a lane between the kilns out to the Three Bells trail.
  forge(a, 9.93, 26.742, -1.174, 0.959);
  forge(a, 17.366, 34.19, -1.354, 0.766);
  for (let i = 0; i < 84; i++) {
    const t = (tau * i) / 84;
    if (Math.cos(t) > 0.84) continue;
    const d = 32 + rng() * 12;
    const x = Math.sin(t) * d,
      z = Math.cos(t) * d;
    if ((x - 9.6) ** 2 + (z + 31.66) ** 2 < 46 || a.onRoad(x, z, 4.3)) continue;
    a.here(x, z, 0, t);
    const f = a.distant;
    const h = 3.14 + rng() * 8.47,
      r = 1.51 + rng() * 1.727;
    const rock = i % 3 === 1 ? soot : i % 3 === 2 ? ash : russet;
    f.add("column", rock, 0, h * 0.388, 0, r, h * 1.28, r, -0.083, t).add(
      "rock",
      ash,
      -r * 0.832,
      0,
      r * 0.164,
      r * 0.79,
      h * 0.437,
      r * 0.845,
    );
    if (i % 4 === 2) a.light.add("ring", amber, 0, h * 0.777, 0, r, r, 0.914, half - 0.083, t);
  }
  for (let i = 0; i < 189; i++) {
    const t = tau * rng(),
      d = 20.32 + 9.693 * rng();
    const x = Math.sin(t) * d,
      z = Math.cos(t) * d;
    if (Math.abs(x) < 3 && z > 0) continue;
    a.here(x, z, 0, t, 0.387 + rng() * 0.628);
    const p = a.distant;
    p.add("rock", i % 2 ? soot : ash, 0, 0.012, 0, 0.38, 0.297, 0.36);
    if (i % 4 === 0) {
      for (let k = -1; k <= 1; k++) {
        p.add(
          "leaf",
          k ? bronze : amber,
          k * 0.291,
          0.421,
          0,
          0.267,
          0.761 - 0.241 * Math.abs(k),
          0.266,
          0,
          0,
          -k * 0.61,
        );
      }
    } else p.add("rock", russet, 0.483, 0.092, 0.155, 0.269, 0.182, 0.244);
  }
  a.here(9.6, -31.66, 0, 0.187);
  a.solid
    .add("column", bronze, 0, 0.036, 0, 3.667, 0.116, 3.667)
    .add("column", 0x3bd1d6, 0, 0.094, 0, 3.342, 0.051, 3.342);
  for (let j = 0; j < 14; j++) {
    const t = (tau * j) / 14;
    if (Math.cos(t) > 0.78) continue;
    a.solid.add(
      "stone",
      j % 3 ? ash : 0x924356,
      Math.sin(t) * 3.59,
      0.221,
      Math.cos(t) * 3.59,
      1.051,
      0.823 + (j % 3) * 0.269,
      0.899,
      0,
      t,
    );
  }
  drift(a, a.pos(9.6, -31.66), milk, "steam", 2.97, 3.775, 16, 0.611, 0.309);
}
export function caldera(a: Art) {
  basin(a, craterRadius, molten);
  baskets(a);
  vents(a);
  surround(a);
  drift(a, a.pos(0, 0, 0.38), 0xffc534, "ember", 21.7, 10.33, 153, 0.092, 0.241);
}
