import * as T from "three";
import { hard, Paint } from "./models";
import { at, type Site } from "./excursions";
import { connections, roadEnds } from "./roads";
import { fields, Obstacles, type Field } from "./world";
import type { Fieldwork } from "./fieldwork";
import type { Progress } from "./progress";
import type { Motion } from "./motion";

export const gold = 0xffb633,
  sun = 0xffee91,
  milk = 0xfff4ce,
  ink = 0x272849,
  coral = 0xf84c53,
  cedar = 0x884536,
  leaf = 0x76c947,
  teal = 0x13c9bc,
  half = Math.PI / 2;
export const yAxis = new T.Vector3(0, 1, 0),
  zAxis = new T.Vector3(0, 0, 1);
export const sides = [-1, 1];
export const tau = Math.PI * 2;
export type ViewState = {
  game: Fieldwork;
  progress: Progress;
  motion: Motion;
  time: number;
  lite: boolean;
  night: boolean;
};
export type Animate = (s: ViewState) => void;
export function orient(site: Site, pos: T.Vector3, angle = 0) {
  const axis = pos.clone().normalize();
  const start = site === "meadow" ? yAxis : fields[site].dir;
  const q = new T.Quaternion().setFromUnitVectors(start, axis);
  if (site !== "meadow") q.multiply(fields[site].q);
  if (angle) q.multiply(new T.Quaternion().setFromAxisAngle(yAxis, angle));
  return q;
}
const sizes = new T.Vector3();
export function locate(p: Paint, site: Site, pos: T.Vector3, yaw = 0, scale = 1) {
  p.base.compose(pos, orient(site, pos, yaw), sizes.setScalar(scale));
  return p;
}

export class Art {
  group = new T.Group();
  near = new T.Group();
  obstacles = new Obstacles();
  landmarks = new T.Group();
  private shapes = new Paint();
  skyline: T.Mesh | null = null;
  solid = new Paint(false, this.shapes);
  light = new Paint(false, this.shapes);
  distant = new Paint(true, this.shapes);
  paint = new Paint(false, this.shapes);
  animations: Animate[] = [];
  private roads: [number, number][] = [[0, 1]];
  constructor(public site: Site) {
    if (site !== "meadow") {
      const f = fields[site];
      for (const [from, to] of connections) {
        if (site !== from && site !== to) continue;
        const heading = roadEnds[site === from ? to : from].clone().projectOnPlane(f.dir).normalize();
        this.roads.push([heading.dot(f.right), heading.dot(f.back)]);
      }
    }
    this.group.name = site + " field";
  }
  // Keep a clear walk from each great-circle crossing to the local path.
  onRoad(x: number, z: number, r: number) {
    return this.roads.some(([dx, dz]) => x * dx + z * dz >= 0 && Math.abs(x * dz - z * dx) < r + 1.81);
  }
  pos(x: number, z: number, h = 0) {
    return at(this.site, x, z, h);
  }
  post(x: number, z: number, radius: number, height: number, tip = radius, lift = 0) {
    this.obstacles.add(this.pos(x, z, lift), radius, height, tip);
  }
  here(x: number, z: number, h = 0, yaw = 0, scale = 1) {
    const pos = this.pos(x, z, h);
    return this.align(pos, yaw, scale);
  }
  align(pos: T.Vector3, yaw = 0, scale = 1) {
    locate(this.solid, this.site, pos, yaw, scale);
    this.paint.base.copy(this.solid.base);
    this.light.base.copy(this.solid.base);
    this.distant.base.copy(this.solid.base);
    return this.solid;
  }
  place<O extends T.Object3D>(obj: O, pos: T.Vector3, yaw = 0) {
    obj.position.copy(pos);
    obj.quaternion.copy(orient(this.site, pos, yaw));
    this.group.add(obj);
    return obj;
  }
  animate(cb: Animate) {
    this.animations.push(cb);
  }
  // Flush a cluster without splitting its skyline or moving any actors.
  // Three can reject the whole cluster when its bounds leave the view.
  section() {
    for (const obj of [this.solid.bake("satin"), this.distant.bake("soft")]) {
      if (obj.geometry.getAttribute("position").count) this.group.add(this.hard(obj));
    }
  }
  // Scenery that never moves stops whoever walks into it. See `src/solids.ts`.
  private hard(mesh: T.Mesh) {
    return mesh.userData.firm.length ? hard(this.group, mesh) : mesh;
  }
  bake() {
    this.section();
    // Small lights share one unlit batch across all sections.
    const light = this.light.bake("glow"),
      paint = this.paint.bake("paint");
    if (light.geometry.getAttribute("position").count) this.group.add(light);
    if (paint.geometry.getAttribute("position").count) this.group.add(this.hard(paint));
    this.near.add(...this.group.children.slice());
    this.group.add(this.near, this.landmarks);
    const view = this.shapes.bake("soft");
    if (view.geometry.attributes.position.count) {
      this.skyline = view;
      this.skyline.visible = false;
      this.group.add(view);
    }
    return this.group;
  }
}

export function flareStar(p: Paint, x: number, y: number, z: number, s: number, col = gold) {
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5;
    p.add(
      "leaf",
      col,
      x + 0.445 * s * Math.sin(a),
      y + 0.445 * s * Math.cos(a),
      z,
      0.33 * s,
      0.63 * s,
      0.192 * s,
      0,
      0,
      -a,
    );
  }
  p.add("pebble", col, x, y, z, 0.542 * s, 0.542 * s, 0.3 * s);
  return p;
}
export function rosette(p: Paint, x: number, y: number, z: number, s: number, col: number) {
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    p.add(
      "bud",
      col,
      x + s * 0.511 * Math.sin(a),
      y,
      z + s * 0.511 * Math.cos(a),
      s * 0.29,
      s * 0.5,
      s * 0.156,
      half,
      a,
    );
  }
  return p.add("pebble", sun, x, y + 0.09 * s, z, 0.357 * s, 0.203 * s, 0.357 * s);
}
export function banner(p: Paint, s: number, col: number) {
  p.add("stick", cedar, 0, 1.52, 0, 0.066, 3.12, 0.066)
    .add("bead", gold, 0, 3.133, 0, 0.161)
    .add("leaf", col, s * 0.611, 2.62, 0, 0.955, 0.451, 0.095, 0, 0, -0.16 * s)
    .add("leaf", milk, s * 0.455, 2.65, 0, 0.246, 0.246, 0.111);
  for (let i = 0; i < 3; i++) p.add("column", i === 1 ? col : milk, 0, 0.363 + i * 0.31, 0, 0.103, 0.31, 0.103);
}
export function lantern(p: Paint, l: Paint, x: number, y: number, z: number, s = 1) {
  p.add("dome", cedar, x, y + 0.363 * s, z, 0.397 * s, 0.246 * s, 0.397 * s)
    .add("column", gold, x, y - 0.338 * s, z, 0.28 * s, 0.156 * s, 0.28 * s)
    .add("bloom", gold, x, y + 0.509 * s, z, 0.105 * s)
    .add("sprig", coral, x, y - 0.598 * s, z, 0.082 * s, 0.238 * s, 0.082 * s, Math.PI);
  l.add("bead", sun, x, y, z, 0.337 * s, 0.386 * s, 0.337 * s);
}
export function shadowDisc(p: Paint, r: number, h: number, col = ink) {
  p.add("column", col, 0, h, 0, r, 0.043, r);
}
export const localHeight = (k: Field) => fields[k].floor;
