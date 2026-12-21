// Paving on Wingdian Heights. Cirrus bands, a loop and three spokes are
// baked into the floor's vertex colours. The top still lies on one plane
// and the whole cloud fades with the city during a race.
import * as T from "three";
import { Paint } from "./models";
import { nests } from "./neighborhoods";
import { CONFIG } from "./config";

const smooth = T.MathUtils.smoothstep;
export function cloudDeck() {
  const city = CONFIG.city,
    radius = city.deckRadius;
  const points: number[] = [],
    rgb: number[] = [],
    indices: number[] = [];
  const snow = new T.Color(city.deckColor),
    blue = new T.Color(0x8dcfef),
    shade = new T.Color(0x867abb),
    sunny = new T.Color(0xffe2be),
    ice = new T.Color(0xa7b5f6),
    rose = new T.Color(0xe7c9f3),
    colour = new T.Color();
  const row = 112;
  const rings = 44;
  function tone(a: number, r: number, x: number, z: number) {
    const curl = r + 0.51 * Math.sin(a * 7 + r * 0.67) + 0.3 * Math.cos(12 * a - r * 0.71);
    const tufts = 0.5 + 0.25 * (Math.sin(curl * 0.84) + Math.cos(0.8 * z + 0.6 * x));
    colour.copy(snow).lerp(blue, 0.16 + 0.41 * tufts);
    colour.lerp(rose, 0.35 + 0.34 * Math.sin(x * 0.244 + z * 0.107));
    colour.lerp(ice, 0.54 * smooth(curl, 21, 26));
    colour.lerp(snow, smooth(curl, 27, 30));
    // A ring around the tower. The striped route east of it forks for
    // the three races. West leads back to the Wingdian's blue circle.
    let path = Math.min(Math.abs(r - 6.74), Math.abs(r - 23.81));
    if (x < 0) path = Math.min(path, Math.hypot(Math.min(0, x - city.home[0]), z));
    if (x >= 0)
      for (const [gx, gz] of city.gates) {
        const t = T.MathUtils.clamp((gx * x + gz * z) / (gx * gx + gz * gz), 0, 1);
        path = Math.min(path, Math.hypot(x - gx * t, z - gz * t));
      }
    colour.lerp(blue, 0.64 * (1 - smooth(path, 0.96, 2.52)));
    colour.lerp(snow, 0.924 * (1 - smooth(path, 0.58, 1.41)));
    colour.lerp(sunny, 0.39 * (1 - smooth(path, 0.1, 0.8)));
    let contact = 1 - smooth(r, 1.8, 3.4);
    for (const n of nests) {
      const d = Math.hypot(x - n.cx, z - n.cz);
      contact = Math.max(contact, 1 - smooth(d, n.h * 0.673, n.h * 1.185));
    }
    colour.lerp(shade, 0.71 * contact);
  }
  function layer(y: number, r: number, under = false) {
    const index = points.length / 3;
    for (let i = 0; i < row; i++) {
      const a = (i * 2 * Math.PI) / row;
      const x = r * Math.sin(a),
        z = r * Math.cos(a);
      points.push(x, y, z);
      if (under) colour.copy(ice).lerp(snow, smooth(y, -1.5, 1.5));
      else tone(a, r, x, z);
      rgb.push(colour.r, colour.g, colour.b);
    }
    return index;
  }
  function seam(inner: number, outer: number) {
    for (let i = 0; i < row; i++) {
      const next = (i + 1) % row;
      indices.push(inner + i, outer + i, outer + next, inner + i, outer + next, inner + next);
    }
  }
  function centre(y: number, edge: number, reverse = false) {
    const top = points.length / 3;
    points.push(0, y, 0);
    rgb.push(shade.r, shade.g, shade.b);
    for (let i = 0; i < row; i++) {
      const f = edge + i,
        s = edge + ((i + 1) % row);
      if (reverse) indices.push(top, s, f);
      else indices.push(top, f, s);
    }
  }
  const top = layer(1.5, radius / rings);
  centre(1.5, top);
  for (let j = 2; j <= rings; j++) {
    const edge = layer(1.5, (radius * j) / rings);
    seam(edge - row, edge);
  }
  const lip = layer(1.5, radius, true),
    foot = layer(-1.5, radius * 0.8, true);
  seam(lip, foot);
  centre(-1.5, layer(-1.5, radius * 0.8, true), true);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}

// The rising skyline seen on the long approach to Kite Peak. Copy the
// actual house and puff transforms before warm-up touches their counts.
// At this distance the deck hides the paving, gates and doors from below.
export function cloudProfile(puffs: T.InstancedMesh, houses: T.InstancedMesh, roofs: T.InstancedMesh) {
  const p = new Paint();
  const c = CONFIG.city;
  const tint = new T.Color();
  for (const part of [puffs, houses, roofs]) {
    for (let i = 0; i < part.count; i++) {
      part.getMatrixAt(i, p.base);
      if (part.instanceColor) part.getColorAt(i, tint);
      const colour = part.instanceColor ? tint.getHex() : c.deckColor;
      if (part === roofs) p.add("dome", colour, 0, 0, 0, 0.977, 1, 0.977);
      else p.add("bead", colour, 0, 0, 0, 1.039);
    }
  }
  p.base.identity();
  p.add("roof", c.spireColor, 0, 11, 0, 2.2, 22, 2.2)
    .add("column", c.deckColor, 0, -1.5, 0, c.deckRadius, 3, c.deckRadius);
  const mesh = p.bake("soft");
  mesh.name = "Wingdian skyline";
  return mesh;
}
