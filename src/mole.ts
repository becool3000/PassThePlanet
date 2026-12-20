// Molepeople deep dig (box-and-shape prototype): cave mouth, descent, cavern of rock houses on
// narrow paths, and the two-lane note-highway dig game to The Old Stone Choir.
// Art follows the human explorer (src/main.ts): flat-shaded round blobs in the explorer palette.
import * as T from "three";
import { height, R } from "./world";
import { MOLE } from "./moleconfig";
import { autoChart, createDig, HOLDING, PENDING, J_PERFECT, J_GOOD, J_MISS, J_STUMBLE } from "./dig";
import type { Player } from "./sky";

type Mode =
  | "surface"
  | "descend"
  | "cavern"
  | "fall"
  | "ready"
  | "loading"
  | "dig"
  | "result"
  | "ascend"
  | "talk"
  | "shop";
const MODES: Mode[] = ["surface", "descend", "cavern", "fall", "ready", "loading", "dig", "result", "ascend", "talk", "shop"];

export interface MoleLights {
  sun: T.DirectionalLight;
  fill: T.HemisphereLight;
  bg: T.Color;
  fog: T.FogExp2;
}

const CV = MOLE.cavern,
  CO = MOLE.colors,
  HW = MOLE.highway,
  SG = MOLE.song,
  TX = MOLE.TEXT,
  Y = new T.Vector3(0, 1, 0);

// Scratch objects reused every step and frame so per-frame code allocates nothing.
const v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  v3 = new T.Vector3(),
  m4 = new T.Matrix4(),
  q1 = new T.Quaternion(),
  s1 = new T.Vector3(),
  e1 = new T.Euler();

// One HUD text element: writes only when the text changes.
class Text {
  last = "\u0000";
  constructor(public el: HTMLElement) {}
  set(s: string) {
    if (s === this.last) return;
    this.last = s;
    this.el.textContent = s;
  }
}
// One HUD bar: writes its width only when the rounded percentage changes.
class Bar {
  last = -1;
  constructor(public el: HTMLElement) {}
  set(f: number) {
    const p = Math.round(Math.max(0, Math.min(1, f)) * 100);
    if (p === this.last) return;
    this.last = p;
    this.el.style.width = p + "%";
  }
}
// Show or hide an element only on change.
class Show {
  last = -1;
  constructor(public el: HTMLElement) {}
  set(on: boolean) {
    const v = on ? 1 : 0;
    if (v === this.last) return;
    this.last = v;
    this.el.style.display = on ? "" : "none";
  }
}
// Toggle one CSS class only on change.
class Flag {
  last = -1;
  constructor(public el: HTMLElement, public cls: string) {}
  set(on: boolean) {
    const v = on ? 1 : 0;
    if (v === this.last) return;
    this.last = v;
    this.el.classList.toggle(this.cls, on);
  }
}
// Screen fade: writes opacity only when the rounded value changes.
class Fade {
  last = -1;
  constructor(public el: HTMLElement) {}
  set(a: number) {
    const q = Math.round(Math.max(0, Math.min(1, a)) * 20);
    if (q === this.last) return;
    this.last = q;
    this.el.style.opacity = String(q / 20);
  }
}

const CSS = `
#mole{position:absolute;inset:0;pointer-events:none;text-align:center}
#molehint{margin-top:calc(4% + clamp(60px,8vw,84px));font-size:clamp(13px,1.6vw,17px)}
#molebig{position:absolute;top:24%;left:22%;width:56%;font-size:clamp(16px,2.3vw,28px);line-height:1.25}
#molejudge{position:absolute;top:44%;width:100%;font-size:clamp(22px,3.4vw,38px)}
#molecard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#0d0b12cc;border:1px solid #ffb34766;border-radius:18px;padding:22px 30px;min-width:min(78vw,420px);line-height:1.6}
#molecard{pointer-events:auto}
#molecard b{font-size:clamp(22px,3vw,30px);display:block;margin-bottom:6px;color:#ffbb38}
#molehud{position:absolute;left:3%;top:16%;text-align:left;font-size:clamp(13px,1.5vw,17px);line-height:1.7}
.molebar{width:150px;height:9px;background:#ffffff22;border-radius:6px;overflow:hidden}
.molebar i{display:block;height:100%;width:0;background:#ffbb38}
#molefade{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none}
#molefadetxt{position:absolute;top:47%;width:100%;font-size:clamp(16px,2vw,22px);color:#ffdca8}
#molepads{position:absolute;inset:0;pointer-events:none}
#molepads div{position:absolute;pointer-events:auto;display:grid;place-items:center;border-radius:22px;background:#14364499;border:2px solid #ffffff66;font-size:18px;touch-action:none}
#molepads .dig{left:3%;bottom:4%;width:42%;height:22%}
#molepads .drink{right:3%;bottom:4%;width:42%;height:22%;border-color:#ffbb38aa}
#molepads .brew{right:3%;top:3%;width:96px;height:56px}
#molepads .leave{left:3%;top:3%;width:96px;height:56px}
#molebig.brew{color:#ffbb38;font-weight:700;text-shadow:0 0 18px #ff5622}
#moletalk{position:absolute;left:50%;bottom:4%;transform:translateX(-50%);width:min(92vw,640px);background:#0d0b12e6;border:2px solid #ffbb38aa;border-radius:14px;padding:14px 20px;text-align:left;line-height:1.5;pointer-events:auto;font-size:clamp(15px,1.8vw,19px)}
#moletalk b{color:#ffbb38;display:block;margin-bottom:4px}
#moletalk small,#moleshop small{display:block;margin-top:8px;opacity:.7;font-size:13px}
#moleshop{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,520px);background:#0d0b12ee;border:2px solid #ffbb38aa;border-radius:14px;padding:16px 20px;text-align:left;line-height:1.5;pointer-events:auto}
#moleshop b{color:#ffbb38;font-size:clamp(20px,2.6vw,26px);display:block}
#moleshop .row{padding:8px 10px;border-radius:8px;min-height:44px;box-sizing:border-box;border:1px solid transparent}
#moleshop .row.sel{background:#ffbb3826;border-color:#ffbb38}
#moleshop .row i{float:right;font-style:normal;color:#ffbb38}
#moletalkpad{position:absolute;right:3%;bottom:4%;width:110px;height:64px;display:grid;place-items:center;border-radius:22px;background:#14364499;border:2px solid #ffbb38aa;pointer-events:auto;font-size:18px;touch-action:none}
.mole-on #skyhint{display:none}
.mole-dig footer,.mole-dig #pad,.mole-dig>button,.mole-talk footer,.mole-talk #pad,.mole-talk>button{display:none!important}
`;

export function createMole(
  scene: T.Scene,
  actor: T.Object3D,
  P: Player,
  camera: T.PerspectiveCamera,
  L: MoleLights,
) {
  const params = new URLSearchParams(location.search);
  const touch = matchMedia("(pointer: coarse)").matches;
  const virtualClock = params.get("clock") === "virtual";
  const mutate = params.has("molemutate");

  // ---------- shared geometry and materials (explorer style) ----------
  const blob = new T.DodecahedronGeometry(0.55, 1);
  const box = new T.BoxGeometry(1, 1, 1);
  let mugGeo: T.BufferGeometry | null = null;
  const mugGeo0 = () => (mugGeo = mugGeo || new T.CylinderGeometry(0.34, 0.3, 0.6, 10));
  const mats = new Map<number, T.MeshLambertMaterial>();
  const mat = (c: number) => {
    let m = mats.get(c);
    if (!m) {
      m = new T.MeshLambertMaterial({ color: c, flatShading: true });
      mats.set(c, m);
    }
    return m;
  };
  const glow = (c: number) => new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, flatShading: true });
  const lampMat = glow(CO.lamp);
  const edgeMat = glow(CO.edge);

  function part(parent: T.Object3D, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.castShadow = true;
    parent.add(o);
    return o;
  }
  // A Moleperson in the explorer's build: round fur body, cream belly, ink visor band over the eyes,
  // pink snout, gold helmet lamp, ink feet. The right arm (pivot at the shoulder) holds a pick.
  function molePerson(withPick: boolean) {
    const g = new T.Group();
    part(g, blob, mat(CO.fur), 0, 0.85, 0, 0.75, 0.82, 0.62);
    part(g, blob, mat(CO.cream), 0, 0.8, 0.2, 0.5, 0.55, 0.3);
    part(g, blob, mat(CO.fur), 0, 1.5, 0, 0.92, 0.8, 0.9);
    part(g, blob, mat(CO.ink), 0, 1.58, 0.12, 0.86, 0.22, 0.72);
    part(g, blob, mat(CO.snout), 0, 1.38, 0.45, 0.3, 0.24, 0.36);
    part(g, blob, lampMat, 0, 1.98, 0.08, 0.26, 0.2, 0.26);
    for (const s of [-1, 1]) part(g, blob, mat(CO.ink), 0.2 * s, 0.25, 0.05, 0.28, 0.42, 0.36);
    part(g, blob, mat(CO.fur), -0.44, 1.0, 0.05, 0.2, 0.5, 0.24);
    const arm = new T.Group();
    arm.position.set(0.44, 1.25, 0.05);
    part(arm, blob, mat(CO.fur), 0, -0.22, 0, 0.2, 0.5, 0.24);
    part(arm, blob, mat(CO.cream), 0, -0.5, 0.05, 0.16, 0.14, 0.16);
    if (withPick) {
      part(arm, box, mat(CO.ink), 0, -0.5, 0.35, 0.07, 0.07, 0.8);
      part(arm, box, mat(CO.cream), 0, -0.4, 0.74, 0.1, 0.5, 0.1);
    }
    g.add(arm);
    return { g, arm };
  }
  // Instanced static blobs or boxes from [x, y, z, sx, sy, sz, rotY] rows.
  function inst(geo: T.BufferGeometry, m: T.Material, rows: number[][], parent: T.Object3D, shadow = true) {
    const im = new T.InstancedMesh(geo, m, rows.length);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      e1.set(0, r[6] || 0, 0);
      q1.setFromEuler(e1);
      m4.compose(v1.set(r[0], r[1], r[2]), q1, s1.set(r[3], r[4], r[5]));
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = shadow;
    im.receiveShadow = true;
    parent.add(im);
    return im;
  }

  // ---------- surface: cave mouth and the waiting Moleperson ----------
  const M = new T.Vector3(...MOLE.cave.dir).normalize();
  const mouthH = height(M);
  const mouth = new T.Group();
  mouth.position.copy(M).multiplyScalar(R + mouthH - 0.2);
  // Face the opening toward spawn (0, 1, 0).
  v1.copy(Y).projectOnPlane(M).normalize();
  v2.crossVectors(M, v1).normalize();
  m4.makeBasis(v2, M, v1);
  mouth.quaternion.setFromRotationMatrix(m4);
  scene.add(mouth);
  const archRows: number[][] = [];
  for (let k = 0; k <= 8; k++) {
    const a = (k / 8) * Math.PI;
    archRows.push([Math.cos(a) * 2.1, Math.sin(a) * 2.4 + 0.2, -0.6, 1.3, 1.3, 1.2, a]);
  }
  archRows.push([0, 3.4, -1.6, 4.2, 2.2, 3]);
  inst(blob, mat(CO.rock), archRows, mouth);
  part(mouth, new T.CircleGeometry(1.75, 18), new T.MeshBasicMaterial({ color: 0x050407 }), 0, 1.45, -0.75, 1, 1.25, 1).castShadow = false;
  const mark = new T.Mesh(
    new T.RingGeometry(MOLE.cave.radius - 0.3, MOLE.cave.radius, 32),
    new T.MeshBasicMaterial({ color: MOLE.cave.markColor, transparent: true, opacity: 0.75, depthWrite: false }),
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, 0.25, 1.2);
  mouth.add(mark);
  const guide = molePerson(false);
  guide.g.position.set(2.4, 0.15, 1);
  guide.g.rotation.y = -0.4;
  mouth.add(guide.g);
  part(mouth, box, mat(CO.ink), -2.6, 0.9, 0.6, 0.12, 1.8, 0.12);
  part(mouth, blob, lampMat, -2.6, 1.95, 0.6, 0.45, 0.45, 0.45);
  mouth.updateMatrixWorld(true);
  mouth.traverse((o) => (o.matrixAutoUpdate = false));
  guide.g.matrixAutoUpdate = true;
  // Trigger point (world, unit direction) just in front of the opening, and the exit point.
  const mouthUp = new T.Vector3(0, 0, 1.2).applyMatrix4(mouth.matrixWorld).normalize();
  const exitUp = new T.Vector3(0, 0, 5.7).applyMatrix4(mouth.matrixWorld).normalize();

  // ---------- cavern (built once; detached from the scene while you are on the surface) ----------
  const C = new T.Vector3(...CV.dir).normalize();
  const cavQ = new T.Quaternion().setFromUnitVectors(Y, C);
  const E1 = new T.Vector3(1, 0, 0).applyQuaternion(cavQ),
    E2 = new T.Vector3(0, 0, 1).applyQuaternion(cavQ);
  const planeR = R + CV.floorAlt,
    pitR = R + CV.pitAlt;
  const cavern = new T.Group();
  cavern.position.copy(C).multiplyScalar(planeR);
  cavern.quaternion.copy(cavQ);
  const dome = new T.Mesh(
    new T.SphereGeometry(CV.domeRadius, 28, 16),
    new T.MeshLambertMaterial({ color: CO.dome, side: T.BackSide, flatShading: true }),
  );
  dome.scale.y = CV.domeSquash;
  dome.position.y = 7;
  cavern.add(dome);
  const pit = new T.Mesh(new T.CircleGeometry(CV.domeRadius, 28), mat(0x15121c));
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = CV.pitAlt - CV.floorAlt;
  cavern.add(pit);
  // Ledges (stone pillars rising from the pit), paths, glowing edge strips.
  const ledgeRows: number[][] = [];
  const pillarH = CV.floorAlt - CV.pitAlt + 1;
  for (const [x, z, r] of CV.ledges) ledgeRows.push([x, -pillarH / 2, z, r, pillarH, r]);
  inst(new T.CylinderGeometry(1, 0.85, 1, 14), mat(CO.rockDark), ledgeRows, cavern, false);
  const pathRows: number[][] = [],
    edgeRows: number[][] = [];
  for (const [a, b] of CV.paths) {
    const [ax, az] = CV.ledges[a],
      [bx, bz] = CV.ledges[b];
    const len = Math.hypot(bx - ax, bz - az),
      ang = Math.atan2(bx - ax, bz - az);
    pathRows.push([(ax + bx) / 2, -0.25, (az + bz) / 2, CV.pathWidth, 0.5, len, ang]);
    for (const s of [-1, 1]) {
      const ox = Math.cos(ang) * s * (CV.pathWidth / 2),
        oz = -Math.sin(ang) * s * (CV.pathWidth / 2);
      edgeRows.push([(ax + bx) / 2 + ox, 0.02, (az + bz) / 2 + oz, 0.08, 0.06, len, ang]);
    }
  }
  inst(box, mat(CO.rock), pathRows, cavern, false);
  inst(box, edgeMat, edgeRows, cavern, false);
  // Rock houses: domed rock, ink door, glowing round window, chimney.
  const hDome: number[][] = [],
    hDoor: number[][] = [],
    hWin: number[][] = [],
    hChim: number[][] = [];
  for (const li of CV.houseLedges) {
    const [x, z] = CV.ledges[li];
    const ang = Math.atan2(-x, -z);
    const fx = Math.sin(ang),
      fz = Math.cos(ang);
    hDome.push([x - fx * 0.8, 1.3, z - fz * 0.8, 5.4, 4.6, 5.4, ang]);
    hDoor.push([x + fx * 0.75, 0.75, z + fz * 0.75, 0.9, 1.5, 0.2, ang]);
    hWin.push([x + fx * 0.55 + fz * 1.1, 1.8, z + fz * 0.55 - fx * 1.1, 0.55, 0.55, 0.3, ang]);
    hChim.push([x - fx * 1.6, 3.6, z - fz * 1.6, 0.9, 1.4, 0.9, ang]);
  }
  inst(blob, mat(CO.rock), hDome, cavern);
  inst(box, mat(CO.ink), hDoor, cavern, false);
  inst(blob, lampMat, hWin, cavern, false);
  inst(blob, mat(CO.rockDark), hChim, cavern);
  // Lamp posts on every ledge, and stalactites hanging from the dome.
  const postRows: number[][] = [],
    lampRows: number[][] = [];
  CV.ledges.forEach(([x, z, r], i) => {
    const a = i * 1.7;
    postRows.push([x + Math.cos(a) * (r - 0.6), 0.9, z + Math.sin(a) * (r - 0.6), 0.1, 1.8, 0.1]);
    lampRows.push([x + Math.cos(a) * (r - 0.6), 1.95, z + Math.sin(a) * (r - 0.6), 0.42, 0.42, 0.42]);
  });
  inst(box, mat(CO.ink), postRows, cavern, false);
  inst(blob, lampMat, lampRows, cavern, false);
  const stal: number[][] = [];
  for (let k = 0; k < 34; k++) {
    const a = k * 2.399,
      r = 6 + ((k * 7) % 26);
    stal.push([Math.cos(a) * r, 13 + ((k * 3) % 5), Math.sin(a) * r, 1.1, 3 + (k % 4), 1.1, a]);
  }
  inst(blob, mat(CO.rockDark), stal, cavern, false);
  // Lift on Lamp Square.
  const liftMark = new T.Mesh(
    new T.RingGeometry(CV.liftRadius - 0.25, CV.liftRadius, 28),
    new T.MeshBasicMaterial({ color: 0x7fe7ff, transparent: true, opacity: 0.8, depthWrite: false }),
  );
  liftMark.rotation.x = -Math.PI / 2;
  liftMark.position.set(CV.lift[0], 0.04, CV.lift[1]);
  cavern.add(liftMark);
  part(cavern, box, mat(CO.ink), CV.lift[0] - 1, 1.6, CV.lift[1], 0.12, 3.2, 0.12);
  part(cavern, box, mat(CO.ink), CV.lift[0] + 1, 1.6, CV.lift[1], 0.12, 3.2, 0.12);
  // Dig spot marker.
  const digMark = new T.Mesh(
    new T.RingGeometry(CV.digRadius - 0.25, CV.digRadius, 28),
    new T.MeshBasicMaterial({ color: MOLE.cave.markColor, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  digMark.rotation.x = -Math.PI / 2;
  digMark.position.set(CV.digSpot[0], 0.04, CV.digSpot[1]);
  cavern.add(digMark);
  // Mother Ore's stall on Lamp Square: wood counter, ink and gold awning, ore piles and gear on show.
  // The villagers and the shopkeeper themselves stand in the instanced crowd (see below).
  const VI = MOLE.village;
  if (VI.enabled) {
    const [sx, sz] = VI.shop.stall,
      sw = VI.shop.width,
      sd = VI.shop.depth;
    inst(box, mat(MOLE.festival.wood), [[sx, 0.5, sz, sw, 1, sd]], cavern, false);
    inst(box, mat(CO.cream), [[sx, 1.03, sz, sw + 0.2, 0.08, sd + 0.2]], cavern, false);
    inst(box, mat(CO.ink), [
      [sx - sw / 2, 1.3, sz - sd / 2, 0.12, 2.6, 0.12],
      [sx + sw / 2, 1.3, sz - sd / 2, 0.12, 2.6, 0.12],
      [sx - sw / 2, 1.3, sz + sd / 2 + 0.9, 0.12, 2.6, 0.12],
      [sx + sw / 2, 1.3, sz + sd / 2 + 0.9, 0.12, 2.6, 0.12],
    ], cavern, false);
    const awnA: number[][] = [],
      awnB: number[][] = [];
    for (let k = 0; k < 5; k++) (k % 2 ? awnB : awnA).push([sx - sw / 2 + (k + 0.5) * (sw / 5), 2.65, sz + 0.45, sw / 5, 0.12, sd + 1.5]);
    inst(box, mat(CO.ink), awnA, cavern, false);
    inst(box, mat(CO.gold), awnB, cavern, false);
    // Ore on the counter: dark rock with gold flecks; a pick and a lamp helmet for sale.
    inst(blob, mat(CO.rockDark), [
      [sx - 0.85, 1.22, sz, 0.55, 0.4, 0.5],
      [sx - 0.5, 1.18, sz + 0.1, 0.4, 0.3, 0.4],
    ], cavern, false);
    inst(blob, glow(CO.gold), [
      [sx - 0.8, 1.38, sz - 0.12, 0.14, 0.14, 0.14],
      [sx - 0.55, 1.3, sz - 0.05, 0.12, 0.12, 0.12],
      [sx + 0.85, 1.32, sz, 0.3, 0.22, 0.3],
    ], cavern, false);
    const pickShow = new T.Group();
    pickShow.position.set(sx + 0.15, 1.2, sz);
    pickShow.rotation.set(0, 0.3, Math.PI / 2);
    part(pickShow, box, mat(CO.ink), 0, 0, 0, 0.07, 0.07, 0.8);
    part(pickShow, box, mat(CO.cream), 0, 0.1, 0.39, 0.1, 0.5, 0.1);
    cavern.add(pickShow);
  }
  // ---------- dig face: rock wall, rail lanes, hit pads, crew ----------
  const wall = new T.Group();
  wall.position.z = CV.wallZ;
  const wallRows: number[][] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 15) * Math.PI;
    wallRows.push([Math.cos(a) * 5.5, Math.sin(a) * 4.5 - 0.5, -1 - (k % 3) * 0.4, 2.8, 2.6, 2.2, k]);
  }
  wallRows.push([0, 1.6, -1.2, 6.5, 4.8, 2.4]);
  inst(blob, mat(CO.rock), wallRows, wall);
  cavern.add(wall);
  const laneX = [-HW.laneGap / 2, HW.laneGap / 2];
  const railLen = HW.length;
  const railZ = CV.hitZ - railLen / 2;
  for (let l = 0; l < 2; l++) {
    const strip = part(cavern, box, mat(l ? CO.drinkLane : CO.digLane), laneX[l], 0.03, railZ, HW.laneWidth, 0.04, railLen);
    strip.castShadow = false;
    strip.receiveShadow = true;
  }
  const rails: number[][] = [];
  for (const x of [-HW.laneGap - 0.05, 0, HW.laneGap + 0.05]) rails.push([x, 0.08, railZ, 0.08, 0.1, railLen]);
  for (let k = 0; k < 12; k++) rails.push([0, 0.06, CV.hitZ - (k + 0.5) * (railLen / 12), HW.laneGap * 2 + 0.3, 0.06, 0.22]);
  inst(box, mat(CO.ink), rails, cavern, false);
  const pads: T.Mesh[] = [];
  const padMat = [glow(CO.digLane), glow(CO.drinkLane)];
  for (let l = 0; l < 2; l++) {
    const pd = new T.Mesh(new T.TorusGeometry(0.48, 0.09, 8, 24), padMat[l]);
    pd.rotation.x = -Math.PI / 2;
    pd.position.set(laneX[l], 0.12, CV.hitZ);
    cavern.add(pd);
    pads.push(pd);
  }
  // Brew glow: one gold sheet over both lanes, shown only while Brew is poured.
  const BF = MOLE.brewFx;
  const brewGlowMat = new T.MeshBasicMaterial({ color: BF.glowColor, transparent: true, opacity: BF.glowOpacity, depthWrite: false, blending: T.AdditiveBlending });
  const brewGlow = new T.Mesh(box, brewGlowMat);
  brewGlow.position.set(0, 0.09, railZ);
  brewGlow.scale.set(HW.laneGap * 2 + 0.3, 0.02, railLen);
  brewGlow.visible = false;
  cavern.add(brewGlow);
  // Lead digger: the player's Moleperson at the hit line. F swings the pick, J lifts the mug.
  const lead = molePerson(true);
  lead.g.position.set(CV.playSpot[0], 0, CV.playSpot[1]);
  lead.g.rotation.y = Math.PI;
  const mugArm = new T.Group();
  mugArm.position.set(-0.44, 1.25, 0.05);
  part(mugArm, blob, mat(CO.fur), 0, -0.22, 0, 0.2, 0.5, 0.24);
  part(mugArm, mugGeo0(), glow(CO.drinkLane), 0, -0.5, 0.18, 0.7, 0.7, 0.7);
  lead.g.add(mugArm);
  cavern.add(lead.g);
  // Seconds left of the lead digger's dig swing and drink lift.
  const act = [0, 0];
  // ---------- festival crowd: one instanced mesh per body-part material ----------
  const FE = MOLE.festival;
  const blobLow = new T.DodecahedronGeometry(0.55, 0);
  // Crowd spots: [x, z, facing, role, size, tone, scarf, tool]. Roles: 0 digger, 1 drinker, 2 dancer,
  // 3 rail digger, 4 villager (idle sway, talks). Tool: 0 none, 1 pick, 2 mug.
  const spots: number[][] = [];
  if (FE.enabled) {
    const D = CV.ledges[6];
    let k = 0;
    for (const z of FE.digLedgeZ)
      for (const ax of FE.digLedgeX)
        for (const sgn of [-1, 1]) {
          const x = ax * sgn;
          if (Math.hypot(x - D[0], z - D[1]) > D[2] - FE.edgeMargin || z < CV.wallZ + FE.wallMargin) continue;
          if (x > FE.boothClearX && z < FE.boothClearZ) continue;
          const role = Math.abs(x) < FE.railX ? 3 : FE.roleCycle[k % FE.roleCycle.length];
          const face = role === 0 || role === 3 ? Math.PI + sgn * 0.25 : Math.atan2(-x * 0.6, CV.playSpot[1] - z + 4);
          spots.push([x, z, face, role, 0, 0, 0]);
          k++;
        }
    for (const li of FE.sideLedges) {
      const [lx0, lz0, lr] = CV.ledges[li];
      for (let j = 0; j < FE.perSideLedge; j++) {
        // The side ledge centres belong to the dig crew villagers when the village is on.
        if (j === 0 && VI.enabled) continue;
        const a = (j / FE.perSideLedge) * Math.PI * 2 + li;
        const r = j === 0 ? 0 : (lr - FE.edgeMargin - 0.4) * (j % 2 ? 0.55 : 0.95);
        const x = lx0 + Math.cos(a) * r,
          z = lz0 + Math.sin(a) * r;
        spots.push([x, z, Math.atan2(-x, CV.playSpot[1] - z), FE.roleCycle[k % FE.roleCycle.length], 0, 0, 0]);
        k++;
      }
    }
    let seed = 99;
    const rr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const sp of spots) {
      sp[4] = FE.sizeMin + (FE.sizeMax - FE.sizeMin) * rr();
      sp[5] = Math.floor(rr() * FE.furTones.length);
      sp[6] = Math.floor(rr() * FE.scarfColors.length);
      sp[7] = sp[3] === 0 || sp[3] === 3 ? 1 : sp[3] === 1 ? 2 : 0;
    }
  }
  // Villagers and the shopkeeper join the crowd as role 4. talkX/talkZ: where each one is talked to.
  const NFEST = spots.length;
  const NV = VI.enabled ? VI.npcs.length : 0;
  const talkX = new Float32Array(NV + 1),
    talkZ = new Float32Array(NV + 1);
  if (VI.enabled) {
    VI.npcs.forEach((n, k) => {
      spots.push([n.at[0], n.at[1], Math.atan2(-n.at[0], -n.at[1]), 4, n.size, n.fur, n.scarf, n.tool]);
      talkX[k] = n.at[0];
      talkZ[k] = n.at[1];
    });
    const S = VI.shop;
    spots.push([S.keeper[0], S.keeper[1], Math.PI, 4, 1.05, S.fur, S.scarf, 0]);
    talkX[NV] = S.customer[0];
    talkZ[NV] = S.customer[1];
  }
  const NC = spots.length;
  const crowdRole = new Int8Array(NC),
    crowdX = new Float32Array(NC),
    crowdZ = new Float32Array(NC),
    crowdFace = new Float32Array(NC),
    crowdSize = new Float32Array(NC),
    crowdFace0 = new Float32Array(NC),
    crowdTool = new Int8Array(NC),
    crowdPhase = new Float32Array(NC);
  spots.forEach((sp, i) => {
    crowdX[i] = sp[0];
    crowdZ[i] = sp[1];
    crowdFace[i] = crowdFace0[i] = sp[2];
    crowdTool[i] = sp[7];
    crowdRole[i] = sp[3];
    crowdSize[i] = sp[4];
    crowdPhase[i] = (i * 0.37) % 1;
  });
  // Body parts: [mesh number, frame (0 body, 1 pick arm, 2 mug arm), x, y, z, sx, sy, sz, tool (0 all, 1 pick, 2 mug)].
  const PARTS: number[][] = [
    [0, 0, 0, 0.85, 0, 0.75, 0.82, 0.62, 0],
    [0, 0, 0, 1.5, 0, 0.92, 0.8, 0.9, 0],
    [0, 1, 0, -0.22, 0, 0.2, 0.5, 0.24, 0],
    [0, 2, 0, -0.22, 0, 0.2, 0.5, 0.24, 0],
    [1, 0, 0, 0.8, 0.2, 0.5, 0.55, 0.3, 0],
    [1, 1, 0, -0.5, 0.05, 0.16, 0.14, 0.16, 0],
    [1, 2, 0, -0.5, 0.05, 0.16, 0.14, 0.16, 0],
    [2, 0, 0, 1.58, 0.12, 0.86, 0.22, 0.72, 0],
    [2, 0, -0.2, 0.25, 0.05, 0.28, 0.42, 0.36, 0],
    [2, 0, 0.2, 0.25, 0.05, 0.28, 0.42, 0.36, 0],
    [3, 0, 0, 1.38, 0.45, 0.3, 0.24, 0.36, 0],
    [4, 0, 0, 1.98, 0.08, 0.26, 0.2, 0.26, 0],
    [5, 0, 0, 1.17, 0, 0.82, 0.2, 0.74, 0],
    [6, 1, 0, -0.5, 0.35, 0.07, 0.07, 0.8, 1],
    [7, 1, 0, -0.4, 0.74, 0.1, 0.5, 0.1, 1],
    [8, 2, 0, -0.5, 0.18, 0.7, 0.7, 0.7, 2],
  ];
  const white = () => new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const crowdGeo = [blobLow, blobLow, blobLow, blobLow, blobLow, blobLow, box, box, mugGeo0()];
  const crowdMat: T.Material[] = [white(), mat(CO.cream), mat(CO.ink), mat(CO.snout), lampMat, white(), mat(CO.ink), mat(CO.cream), glow(CO.drinkLane)];
  // Slots: which instance of which mesh each (figure, part) writes; -1 = this figure has no such tool.
  const slot = new Int32Array(NC * PARTS.length).fill(-1);
  const used = new Int32Array(crowdGeo.length);
  for (let i = 0; i < NC; i++)
    for (let p = 0; p < PARTS.length; p++) {
      const tool = PARTS[p][8];
      if (tool !== 0 && tool !== crowdTool[i]) continue;
      slot[i * PARTS.length + p] = used[PARTS[p][0]]++;
    }
  const crowdMesh = crowdGeo.map((g, m) => {
    const im = new T.InstancedMesh(g, crowdMat[m], Math.max(1, used[m]));
    im.count = used[m];
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Covers the whole cavern floor: villagers stand from the dig face to the far house.
    im.boundingSphere = new T.Sphere(new T.Vector3(0, 2, -5), 38);
    im.castShadow = false;
    im.receiveShadow = true;
    cavern.add(im);
    return im;
  });
  // Fur tones and scarf colours per Moleperson (instance colours on the white materials).
  const tint = new T.Color();
  for (let i = 0; i < NC; i++)
    for (let p = 0; p < PARTS.length; p++) {
      const m = PARTS[p][0],
        sl = slot[i * PARTS.length + p];
      if (sl < 0 || (m !== 0 && m !== 5)) continue;
      tint.setHex(m === 0 ? FE.furTones[spots[i][5]] : FE.scarfColors[spots[i][6]]);
      crowdMesh[m].setColorAt(sl, tint);
    }
  for (const im of crowdMesh) if (im.instanceColor) im.instanceColor.needsUpdate = true;
  const partM = PARTS.map((r) => new T.Matrix4().makeScale(r[5], r[6], r[7]).setPosition(r[2], r[3], r[4]));
  const pickPivot = new T.Vector3(0.44, 1.25, 0.05),
    mugPivot = new T.Vector3(-0.44, 1.25, 0.05);
  const figM = new T.Matrix4(),
    armM = [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()],
    rotM = new T.Matrix4(),
    outM = new T.Matrix4();
  // Festival dressing: lantern strings, flags between lanterns, barrels with a mug on top.
  if (FE.enabled) {
    const gold: number[][] = [],
      orange: number[][] = [],
      flagsA: number[][] = [],
      flagsB: number[][] = [];
    for (const [z, y0, sag] of FE.lanternRows)
      for (let j = 0; j < FE.lanternsPerRow; j++) {
        const u = j / (FE.lanternsPerRow - 1);
        const x = -FE.lanternSpan + 2 * FE.lanternSpan * u;
        const y = y0 - sag * 4 * u * (1 - u);
        (j % 2 ? orange : gold).push([x, y, z, 0.42, 0.5, 0.42]);
        if (j < FE.lanternsPerRow - 1) {
          const xm = x + FE.lanternSpan / (FE.lanternsPerRow - 1);
          (j % 2 ? flagsA : flagsB).push([xm, y - 0.35, z, 0.42, 0.5, 0.05]);
        }
      }
    inst(blob, lampMat, gold, cavern, false);
    inst(blob, glow(CO.orange), orange, cavern, false);
    inst(box, mat(CO.orange), flagsA, cavern, false);
    inst(box, mat(CO.cream), flagsB, cavern, false);
    const barrels: number[][] = [],
      tops: number[][] = [];
    for (const [x, z] of FE.barrels) {
      barrels.push([x, 0.55, z, 1, 1, 1]);
      tops.push([x, 1.35, z, 0.55, 0.55, 0.55]);
    }
    inst(new T.CylinderGeometry(0.55, 0.5, 1.1, 10), mat(FE.wood), barrels, cavern, false);
    inst(mugGeo0(), glow(CO.drinkLane), tops, cavern, false);
  }
  // Wall digger at the far end of the DIG lane, and the beer booth with its bartender on the right.
  const wallDigger = molePerson(true);
  wallDigger.g.position.set(FE.wallDigger[0], 0, FE.wallDigger[1]);
  wallDigger.g.rotation.y = Math.PI;
  cavern.add(wallDigger.g);
  {
    const [bx, bz] = FE.booth,
      bw = FE.boothWidth,
      bd = FE.boothDepth;
    inst(box, mat(FE.wood), [[bx, 0.55, bz, bw, 1.1, bd]], cavern, false);
    inst(box, mat(CO.cream), [[bx, 1.13, bz, bw + 0.2, 0.08, bd + 0.2]], cavern, false);
    inst(box, mat(CO.ink), [
      [bx - bw / 2, 1.4, bz - bd / 2 - 0.2, 0.12, 2.8, 0.12],
      [bx + bw / 2, 1.4, bz - bd / 2 - 0.2, 0.12, 2.8, 0.12],
      [bx - bw / 2, 1.4, bz + bd / 2, 0.12, 2.8, 0.12],
      [bx + bw / 2, 1.4, bz + bd / 2, 0.12, 2.8, 0.12],
    ], cavern, false);
    const stripes: number[][] = [],
      stripes2: number[][] = [];
    for (let k = 0; k < 6; k++) (k % 2 ? stripes2 : stripes).push([bx - bw / 2 + (k + 0.5) * (bw / 6), 2.85, bz - 0.1, bw / 6, 0.12, bd + 0.8]);
    inst(box, mat(CO.orange), stripes, cavern, false);
    inst(box, mat(CO.cream), stripes2, cavern, false);
    inst(mugGeo0(), glow(CO.drinkLane), [
      [bx - 0.8, 1.4, bz + 0.2, 0.6, 0.6, 0.6],
      [bx, 1.4, bz + 0.25, 0.6, 0.6, 0.6],
      [bx + 0.8, 1.4, bz + 0.2, 0.6, 0.6, 0.6],
    ], cavern, false);
    const barman = molePerson(false);
    barman.g.position.set(bx, 0, bz - bd / 2 - 0.6);
    cavern.add(barman.g);
  }
  let cheerT = 0,
    lastMult = 1;

  // Notes: instanced pools (one draw call each). DIG = rock blob, DRINK = gold mug. Word cards on top.
  // Notes (owner design): DIG = a cart loaded with rock rolling in from the wall digger;
  // DRINK = a Moleperson waiter walking a beer over from the booth on the right.
  const digNotes = new T.InstancedMesh(box, mat(CO.digLane), HW.pool);
  const rockLoads = new T.InstancedMesh(blob, mat(CO.rock), HW.pool);
  const wheels = new T.InstancedMesh(box, mat(CO.ink), HW.pool);
  const wFur = new T.InstancedMesh(blobLow, mat(CO.fur), HW.pool * 2);
  const wInk = new T.InstancedMesh(blobLow, mat(CO.ink), HW.pool);
  const wApron = new T.InstancedMesh(blobLow, mat(CO.cream), HW.pool);
  const wSnout = new T.InstancedMesh(blobLow, mat(CO.snout), HW.pool);
  const drinkNotes = new T.InstancedMesh(mugGeo0(), glow(CO.drinkLane), HW.pool);
  // Waiter part matrices in waiter space (snout toward +z, toward you): body, head, visor, apron, snout, raised mug.
  const WP = [
    new T.Matrix4().makeScale(0.75, 0.82, 0.62).setPosition(0, 0.85, 0),
    new T.Matrix4().makeScale(0.92, 0.8, 0.9).setPosition(0, 1.5, 0),
    new T.Matrix4().makeScale(0.86, 0.22, 0.72).setPosition(0, 1.58, 0.12),
    new T.Matrix4().makeScale(0.55, 0.62, 0.3).setPosition(0, 0.78, 0.22),
    new T.Matrix4().makeScale(0.3, 0.24, 0.36).setPosition(0, 1.38, 0.45),
    new T.Matrix4().makeScale(0.75, 0.75, 0.75).setPosition(0.45, 1.95, 0.25),
  ];
  const wM = new T.Matrix4();
  // Gold carts: a glowing gold load in place of the rock (few per song, small pool).
  const goldLoads = new T.InstancedMesh(blob, glow(CO.gold), 6);
  const tails = new T.InstancedMesh(box, glow(CO.edge), HW.tailPool);
  const chips = new T.InstancedMesh(blob, mat(CO.rock), HW.chips);
  const noteSphere = new T.Sphere(new T.Vector3(0, 1, railZ), railLen);
  for (const im of [digNotes, rockLoads, wheels, wFur, wInk, wApron, wSnout, drinkNotes, tails, goldLoads]) {
    im.boundingSphere = noteSphere.clone();
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    im.count = 0;
    im.castShadow = false;
    cavern.add(im);
  }
  chips.boundingSphere = new T.Sphere(new T.Vector3(0, 2, CV.wallZ), 8);
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chips.count = 0;
  cavern.add(chips);
  const chipPos = new Float32Array(HW.chips * 3),
    chipVel = new Float32Array(HW.chips * 3),
    chipAge = new Float32Array(HW.chips).fill(99);
  let chipNext = 0;

  cavern.updateMatrixWorld(true);
  cavern.traverse((o) => (o.matrixAutoUpdate = false));
  lead.g.matrixAutoUpdate = true;
  lead.arm.matrixAutoUpdate = true;
  wallDigger.arm.matrixAutoUpdate = true;
  mugArm.matrixAutoUpdate = true;
  for (const pd of pads) pd.matrixAutoUpdate = true;
  wall.matrixAutoUpdate = true;
  let cavernIn = false;
  function attachCavern(on: boolean) {
    if (on === cavernIn) return;
    cavernIn = on;
    if (on) scene.add(cavern);
    else scene.remove(cavern);
  }

  // Cavern-plane helpers: a unit direction from cavern (x, z), and (x, z) from a direction.
  function upAt(x: number, z: number, out: T.Vector3) {
    return out.copy(C).multiplyScalar(planeR).addScaledVector(E1, x).addScaledVector(E2, z).normalize();
  }
  const lx = { x: 0, z: 0 };
  function toLocal(up: T.Vector3) {
    const s = planeR / Math.max(0.5, up.dot(C));
    lx.x = up.dot(E1) * s;
    lx.z = up.dot(E2) * s;
    return lx;
  }
  // Walkable: inside a ledge, or within half a path width of a path's centre line.
  let onLedge = -1;
  function walkable(x: number, z: number) {
    onLedge = -1;
    for (let i = 0; i < CV.ledges.length; i++) {
      const L0 = CV.ledges[i];
      const dx = x - L0[0],
        dz = z - L0[1];
      if (dx * dx + dz * dz <= L0[2] * L0[2]) {
        onLedge = i;
        return true;
      }
    }
    for (let i = 0; i < CV.paths.length; i++) {
      const A = CV.ledges[CV.paths[i][0]],
        B = CV.ledges[CV.paths[i][1]];
      const bx = B[0] - A[0],
        bz = B[1] - A[1];
      const t = Math.max(0, Math.min(1, ((x - A[0]) * bx + (z - A[1]) * bz) / (bx * bx + bz * bz)));
      const dx = x - A[0] - bx * t,
        dz = z - A[1] - bz * t;
      if (dx * dx + dz * dz <= (CV.pathWidth / 2) * (CV.pathWidth / 2)) return true;
    }
    return false;
  }
  const ledgeAlt = (up: T.Vector3) => planeR / Math.max(0.5, up.dot(C)) - R;
  function floor(up: T.Vector3) {
    const p = toLocal(up);
    if (walkable(p.x, p.z)) return ledgeAlt(up);
    return pitR / Math.max(0.5, up.dot(C)) - R;
  }
  function clampWalk(up: T.Vector3) {
    const p = toLocal(up);
    const r = Math.hypot(p.x, p.z),
      max = CV.domeRadius - 3;
    if (r > max) {
      upAt((p.x * max) / r, (p.z * max) / r, up);
      return;
    }
    if (!VI.enabled) return;
    // Villagers are solid: step around them. The stall counter is solid too.
    const rr = VI.bodyRadius;
    for (let i = NFEST; i < NC; i++) {
      const dx = p.x - crowdX[i],
        dz = p.z - crowdZ[i],
        d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        upAt(crowdX[i] + (dx / d) * rr, crowdZ[i] + (dz / d) * rr, up);
        return;
      }
    }
    const S = VI.shop,
      hx = S.width / 2 + 0.3,
      hz = S.depth / 2 + 0.3,
      ox = p.x - S.stall[0],
      oz = p.z - S.stall[1];
    if (Math.abs(ox) < hx && Math.abs(oz) < hz) {
      if (hx - Math.abs(ox) < hz - Math.abs(oz)) upAt(S.stall[0] + Math.sign(ox) * hx, p.z, up);
      else upAt(p.x, S.stall[1] + Math.sign(oz) * hz, up);
    }
  }
  function faceLocal(dx: number, dz: number) {
    v1.copy(E1).multiplyScalar(dx).addScaledVector(E2, dz);
    P.forward.copy(v1).projectOnPlane(P.up).normalize();
  }
  function placeLocal(x: number, z: number) {
    upAt(x, z, P.up);
    P.altitude = ledgeAlt(P.up);
    P.velocity = 0;
  }

  // ---------- HUD ----------
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);
  const hud = document.createElement("div");
  hud.id = "mole";
  hud.innerHTML =
    '<div id="molehint"></div><div id="molebig"></div><div id="molejudge"></div>' +
    '<div id="molehud"><div id="molescore"></div><div id="molestreak"></div><div id="moledepth"></div>' +
    '<div id="molestl"></div><div class="molebar"><i id="molesta"></i></div>' +
    '<div id="molebrl"></div><div class="molebar"><i id="molebrew"></i></div></div>' +
    '<div id="molecard"><b id="molecardt"></b><div id="molecard1"></div><div id="molecard2"></div><div id="molecard3"></div><div id="molecard4"></div></div>' +
    '<div id="moletalk"><b id="moletalkn"></b><div id="moletalkl"></div><small id="moletalkk"></small></div>' +
    '<div id="moleshop"><b id="moleshopt"></b><div id="moleshopo"></div><div class="row" id="moleshop0"></div><div class="row" id="moleshop1"></div><div class="row" id="moleshop2"></div><div id="moleshopm"></div><small id="moleshopk"></small></div>' +
    '<div id="moletalkpad"></div>' +
    '<div id="molefade"><div id="molefadetxt"></div></div>';
  document.body.append(hud);
  const pads2 = document.createElement("div");
  pads2.id = "molepads";
  pads2.innerHTML = `<div class="dig">${TX.laneDig}</div><div class="drink">${TX.laneDrink}</div><div class="brew">${TX.brewButton}</div><div class="leave">${TX.leaveButton}</div>`;
  document.body.append(pads2);
  const q = (id: string) => hud.querySelector("#" + id) as HTMLElement;
  const H = {
    hint: new Text(q("molehint")),
    big: new Text(q("molebig")),
    judge: new Text(q("molejudge")),
    score: new Text(q("molescore")),
    streak: new Text(q("molestreak")),
    depth: new Text(q("moledepth")),
    staL: new Text(q("molestl")),
    brewL: new Text(q("molebrl")),
    sta: new Bar(q("molesta")),
    brew: new Bar(q("molebrew")),
    cardT: new Text(q("molecardt")),
    card1: new Text(q("molecard1")),
    card2: new Text(q("molecard2")),
    card3: new Text(q("molecard3")),
    card4: new Text(q("molecard4")),
    fadeTxt: new Text(q("molefadetxt")),
    fade: new Fade(q("molefade")),
    showHud: new Show(q("molehud")),
    showCard: new Show(q("molecard")),
    showPads: new Show(pads2),
    bigBrew: new Flag(q("molebig"), "brew"),
    talkN: new Text(q("moletalkn")),
    talkL: new Text(q("moletalkl")),
    talkK: new Text(q("moletalkk")),
    showTalk: new Show(q("moletalk")),
    shopO: new Text(q("moleshopo")),
    shopM: new Text(q("moleshopm")),
    shopRow: [0, 1, 2].map((k) => new Text(q("moleshop" + k))),
    shopSel: [0, 1, 2].map((k) => new Flag(q("moleshop" + k), "sel")),
    showShop: new Show(q("moleshop")),
    showTalkPad: new Show(q("moletalkpad")),
  };
  q("moletalkpad").textContent = TX.talkButton;
  q("moleshopt").textContent = TX.shopTitle;
  q("moleshopk").textContent = touch ? TX.shopTouch : TX.shopKeys;
  H.talkK.set(touch ? TX.talkNextTouch : TX.talkNext);
  H.showTalk.set(false);
  H.showShop.set(false);
  H.showTalkPad.set(false);
  H.staL.set(TX.stamina);
  H.brewL.set(touch ? TX.brewTouch : TX.brew);
  H.showHud.set(false);
  H.showCard.set(false);
  H.showPads.set(false);

  // ---------- audio: one context of its own, the song decoded during the descent ----------
  let ctx: AudioContext | null = null,
    master: GainNode | null = null,
    sfxGain: GainNode | null = null,
    songBuf: AudioBuffer | null = null,
    songSrc: AudioBufferSourceNode | null = null,
    songState = "none",
    songFailed = false,
    startAt = 0,
    syncCtx = 0,
    syncPerf = 0,
    syncAt = -1e9;
  const sfx: Record<string, AudioBuffer> = {};
  function synth(c: AudioContext, len: number, f: (t: number) => number) {
    const b = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = f(i / c.sampleRate);
    return b;
  }
  function unlock() {
    if (virtualClock) return;
    if (ctx) {
      if (ctx.state === "suspended" && !document.hidden) ctx.resume().catch(() => {});
      return;
    }
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = MOLE.sfx.volume;
      master.connect(ctx.destination);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = MOLE.sfx.sfxVolume;
      sfxGain.connect(master);
      const X = MOLE.sfx;
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
      // Each sound has a 1-4 kHz layer so it reads on laptop speakers.
      sfx.dig = synth(ctx, 0.18, (t) => Math.exp(-t * 28) * (0.7 * Math.sin(2 * Math.PI * X.digHz * t) + 0.35 * rnd()) + 0.25 * Math.exp(-t * 60) * Math.sin(2 * Math.PI * X.digLayerHz * t));
      sfx.drink = synth(ctx, 0.2, (t) => Math.exp(-t * 14) * 0.6 * Math.sin(2 * Math.PI * X.drinkHz * (1 + 0.6 * t) * t) + 0.2 * Math.exp(-t * 30) * Math.sin(2 * Math.PI * X.drinkLayerHz * t));
      sfx.stumble = synth(ctx, 0.16, (t) => Math.exp(-t * 18) * 0.4 * Math.sign(Math.sin(2 * Math.PI * X.stumbleHz * t)) + 0.15 * Math.exp(-t * 25) * Math.sin(2 * Math.PI * X.stumbleLayerHz * t));
      // Brew pour: a low glug under a rising chime; Brew end: a short falling tone.
      sfx.pour = synth(ctx, 0.6, (t) => 0.45 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * X.pourHz * t * (1 + 0.3 * Math.sin(t * 40))) + 0.22 * Math.exp(-t * 3) * Math.sin(2 * Math.PI * (X.pourChimeFrom + (X.pourChimeTo - X.pourChimeFrom) * Math.min(1, t * 2)) * t));
      // Gold cart hit: a bright two-note chime (2.4 then 3.2 kHz). Practice beat tick: short 1.6 kHz click.
      sfx.gold = synth(ctx, 0.4, (t) => 0.3 * Math.exp(-t * 7) * Math.sin(2 * Math.PI * (t < 0.1 ? 2400 : 3200) * t));
      sfx.tick = synth(ctx, 0.05, (t) => 0.3 * Math.exp(-t * 90) * Math.sin(2 * Math.PI * 1600 * t));
      sfx.brewEnd = synth(ctx, 0.35, (t) => 0.25 * Math.exp(-t * 8) * Math.sin(2 * Math.PI * X.brewEndHz * (1 - 0.6 * t) * t));
    } catch {
      ctx = null;
    }
  }
  addEventListener("keydown", unlock);
  addEventListener("pointerdown", unlock);
  function playSfx(name: string) {
    if (!ctx || !sfxGain || ctx.state !== "running" || !sfx[name]) return;
    const s = ctx.createBufferSource();
    s.buffer = sfx[name];
    s.connect(sfxGain);
    s.start();
  }
  // Click track fallback (never a blank game if the song file fails).
  function clickTrack(c: AudioContext) {
    const beat = 60 / SG.bpm;
    return synth(c, SG.length, (t) => {
      const k = (t - SG.firstBeat) / beat;
      const f = k - Math.floor(k);
      return k >= 0 && f * beat < 0.05 ? Math.exp(-f * beat * 90) * 0.5 * Math.sin(2 * Math.PI * (Math.floor(k) % 4 ? 1200 : 1800) * t) : 0;
    });
  }
  async function loadSong() {
    if (songState === "loading" || songState === "ready") return;
    songState = "loading";
    if (virtualClock) {
      songState = "ready";
      return;
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(SG.url);
        if (!res.ok) throw new Error("song " + res.status);
        const data = await res.arrayBuffer();
        if (!ctx) unlockNoGesture();
        if (!ctx) throw new Error("no audio context");
        songBuf = await ctx.decodeAudioData(data);
        songState = "ready";
        return;
      } catch (err) {
        console.warn("song load failed", attempt, err);
      }
    }
    songFailed = true;
    if (!ctx) unlockNoGesture();
    if (ctx) songBuf = clickTrack(ctx);
    songState = "ready";
  }
  // Decoding needs a context even before a gesture; it stays suspended until one arrives.
  function unlockNoGesture() {
    try {
      unlock();
    } catch {
      ctx = null;
    }
  }
  function startSong() {
    if (virtualClock) {
      vSong = -0.6;
      return;
    }
    if (!ctx || !songBuf || !master) {
      vSong = -0.6;
      return;
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    stopSong();
    songSrc = ctx.createBufferSource();
    songSrc.buffer = songBuf;
    songSrc.connect(master);
    startAt = ctx.currentTime + 0.6;
    songSrc.start(startAt);
    syncAt = -1e9;
  }
  function stopSong() {
    if (songSrc) {
      try {
        songSrc.stop();
      } catch {
        /* already stopped */
      }
      songSrc.disconnect();
      songSrc = null;
    }
  }
  // Context time heard at a performance-clock time (ms). Synced from getOutputTimestamp every 0.5 s.
  function heardAt(perfMs: number) {
    if (!ctx) return 0;
    if (perfMs - syncAt > 500 || perfMs < syncAt) {
      syncAt = perfMs;
      const ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null;
      if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.performanceTime > 0) {
        syncCtx = ts.contextTime;
        syncPerf = ts.performanceTime;
      } else {
        syncCtx = ctx.currentTime - (ctx.baseLatency || 0);
        syncPerf = perfMs;
      }
    }
    return syncCtx + (perfMs - syncPerf) / 1000;
  }
  let vSong = 0;
  // Song time (seconds into the file) of an input time stamp, or of "now".
  function songAt(perfMs: number) {
    if (virtualClock || !ctx || !songSrc) return vSong;
    return heardAt(perfMs) - startAt - MOLE.judge.inputOffset;
  }

  // ---------- rules ----------
  // Score rules the dig reads live: the config values with the owned shop gear applied at each start.
  const liveScore = { ...MOLE.score };
  const dig = createDig({
    bpm: SG.bpm,
    firstBeat: SG.firstBeat,
    perfect: MOLE.levels[0].perfect,
    good: MOLE.levels[0].good,
    holdLeeway: MOLE.judge.holdLeeway,
    score: liveScore,
  });
  const beatLen = 60 / SG.bpm;
  let level = MOLE.defaultLevel;
  try {
    const s = localStorage.getItem(MOLE.levelKey);
    if (s !== null && MOLE.levels[Number(s)]) level = Number(s);
  } catch {
    /* storage blocked */
  }
  if (params.has("level")) level = Math.max(0, Math.min(2, Number(params.get("level")) || 0));
  const charts = [0, 1, 2].map((lv) => autoChart(lv, MOLE.chart));
  function setLevel(lv: number) {
    level = (lv + 3) % 3;
    try {
      localStorage.setItem(MOLE.levelKey, String(level));
    } catch {
      /* storage blocked */
    }
  }
  function loadBest() {
    try {
      return JSON.parse(localStorage.getItem(MOLE.bestKey) || "{}") as Record<string, number>;
    } catch {
      return {} as Record<string, number>;
    }
  }
  let best = loadBest();
  // Shop save: ore and owned item ids.
  const shop = { ore: 0, owned: [] as string[] };
  try {
    const raw = JSON.parse(localStorage.getItem(VI.shopKey) || "{}") as { ore?: number; owned?: string[] };
    if (typeof raw.ore === "number" && raw.ore >= 0) shop.ore = Math.floor(raw.ore);
    if (Array.isArray(raw.owned)) shop.owned = raw.owned.filter((id) => VI.items.some((it) => it.id === id));
  } catch {
    /* storage blocked or bad save */
  }
  function saveShop() {
    try {
      localStorage.setItem(VI.shopKey, JSON.stringify(shop));
    } catch {
      /* storage blocked */
    }
  }
  function applyGear() {
    liveScore.depthPerDig = MOLE.score.depthPerDig;
    liveScore.brewPerPerfect = MOLE.score.brewPerPerfect;
    liveScore.staminaDig = MOLE.score.staminaDig;
    for (const it of VI.items) if (shop.owned.includes(it.id)) liveScore[it.stat] *= it.factor;
  }

  // ---------- state ----------
  let mode: Mode = "surface",
    timer = 0,
    armedMouth = true,
    armedDig = true,
    armedLift = true,
    falls = 0,
    descents = 0,
    ascents = 0,
    digsDone = 0,
    lastSafeX = 0,
    lastSafeZ = 0,
    invariantFails = 0,
    firstFail = "",
    lastEvents = 0,
    judgeT = 0,
    lastScore = 0,
    lastDepth = 0,
    lastJudged = 0,
    newBest = false,
    resultTxt = "",
    talkNear = -1,
    talkWho = -1,
    talkLine = 0,
    shopSel = 0,
    lastOre = 0,
    brewWas = false,
    talks = 0,
    buys = 0,
    pours = 0,
    fullPours = 0,
    tips = 0,
    skips = 0;
  // Talk prompts per villager (and the shop last), built once.
  const talkPrompt = VI.npcs.map((n) => (touch ? TX.talkPromptTouch : TX.talkPrompt) + n.name);
  talkPrompt.push((touch ? TX.talkPromptTouch : TX.talkPrompt) + VI.shop.name);
  // Brew banner text per whole beat left (x2 and full-bar x3), and judge words per multiplier, built once.
  const brewTxt2: string[] = [];
  for (let k = 0; k <= MOLE.score.brewBeats + 1; k++) brewTxt2.push(TX.brewOn2 + k);
  const brewFullTxt = MOLE.levels.map((l) => (touch ? TX.brewFullTouch : TX.brewFull) + l.brewFull);
  const brewTxtF = MOLE.levels.map((l) => {
    const a: string[] = [];
    for (let k = 0; k <= MOLE.score.brewBeats + 1; k++) a.push(TX.brewOnFull.replace("{x}", String(l.brewFull)) + k);
    return a;
  });
  const perfX2 = TX.perfectX + 2,
    goodX2 = TX.goodX + 2,
    perfXF = MOLE.levels.map((l) => TX.perfectX + l.brewFull),
    goodXF = MOLE.levels.map((l) => TX.goodX + l.brewFull);
  const goldTxt = TX.goldHit + MOLE.score.goldOre + " " + TX.shopOre.toLowerCase();
  // ---------- coaching: practice steps, tired tip, deep vein bet ----------
  const CC = MOLE.coach;
  let practicing = false,
    pStage = 0,
    pDone = false,
    pRuns = 0,
    pPoured = false,
    lastTick = -1e9,
    tiredShown = false,
    tiredT = 0,
    betI = 0,
    betStake = 0,
    betWin = 0,
    lastGolds = 0,
    lastGoldMisses = 0,
    lastSpills = 0,
    depthSuffix = " m";
  try {
    pDone = localStorage.getItem(CC.practiceKey) === "1";
  } catch {
    /* storage blocked */
  }
  if (params.has("molebet")) betI = Math.max(0, CC.betStakes.indexOf(Number(params.get("molebet"))));
  // Practice text per hits left, built once.
  const pText: string[][] = [
    [0, 1, 2, 3, 4, 5].map((k) => (touch ? TX.practiceDigTouch : TX.practiceDig) + k + TX.practiceLeft),
    [0, 1, 2, 3, 4, 5].map((k) => (touch ? TX.practiceDrinkTouch : TX.practiceDrink) + k + TX.practiceLeft),
  ];
  // Practice charts: carts only, waiters only, then a short mixed run for the Brew pour.
  const pCharts = [0, 1, 2].map((stage) => {
    const notes: [number, number, number][] = [];
    for (let k = 0; k < 16; k++) {
      const b = 4 + k * CC.practiceGap;
      notes.push([b, stage === 2 ? (k % 3 === 2 ? 0 : 1) : stage, 0]);
    }
    return { title: "practice" + stage, notes };
  });
  function savePractice() {
    pDone = true;
    try {
      localStorage.setItem(CC.practiceKey, "1");
    } catch {
      /* storage blocked */
    }
  }
  function betLine() {
    const stake = CC.betStakes[betI];
    if (!stake) return TX.betNone;
    return TX.betOn.replace("{stake}", String(stake)).replace("{target}", CC.betTarget[level].toFixed(1)).replace("{win}", String(stake * 2));
  }
  function cycleBet() {
    for (let k = 1; k <= CC.betStakes.length; k++) {
      const n = (betI + k) % CC.betStakes.length;
      if (CC.betStakes[n] <= shop.ore) {
        betI = n;
        break;
      }
    }
    setMode("ready");
  }
  const held = [false, false];
  const padFlash = [0, 0];
  let lastResult: Record<string, number | string> | null = null;

  function setMode(m: Mode) {
    mode = m;
    timer = 0;
    document.body.classList.toggle("mole-on", m !== "surface");
    const digging = m === "dig" || m === "ready" || m === "result" || m === "loading";
    actor.visible = !digging;
    document.body.classList.toggle("mole-dig", digging);
    document.body.classList.toggle("mole-talk", m === "talk" || m === "shop");
    H.showTalk.set(m === "talk");
    H.showShop.set(m === "shop");
    H.showTalkPad.set(touch && (m === "ready" || (m === "dig" && practicing)));
    if (m === "ready") q("moletalkpad").textContent = TX.practiceButton;
    else if (m === "dig") q("moletalkpad").textContent = TX.skipButton;
    else q("moletalkpad").textContent = TX.talkButton;
    H.bigBrew.set(false);
    H.showHud.set(m === "dig");
    H.showCard.set(m === "ready" || m === "result" || m === "loading");
    H.showPads.set(touch && (m === "dig" || m === "ready" || m === "result"));
    H.judge.set("");
    H.big.set("");
    if (m === "ready") {
      H.cardT.set(TX.ready);
      if (CC.betStakes[betI] > shop.ore) betI = 0;
      H.card1.set(TX.levelLabel + ": " + MOLE.levels[level].name + " · " + betLine());
      H.card2.set(TX.cartHow);
      H.card3.set(touch ? TX.brewHowTouch : TX.brewHow);
      H.card4.set(touch ? TX.readyTouch : TX.readyKeys);
    } else if (m === "loading") {
      H.cardT.set(TX.loading);
      H.card1.set("");
      H.card2.set("");
      H.card3.set("");
      H.card4.set("");
    } else if (m === "talk") renderTalk();
    else if (m === "shop") renderShop();
    else if (m === "result") {
      H.cardT.set(TX.resultTitle);
      H.card1.set(resultTxt);
      H.card2.set(newBest ? TX.newBest : "");
      H.card3.set(touch ? TX.resultTouch : TX.resultKeys);
      H.card4.set("");
    }
  }
  // ---------- village: talking and Mother Ore's stall ----------
  function renderTalk() {
    const n = VI.npcs[talkWho];
    H.talkN.set(n.name);
    // On touch the Brew pour is the BREW pad, so the control name is swapped at display time.
    const line = n.lines[talkLine];
    H.talkL.set(touch ? line.split("Space").join(TX.brewButton) : line);
  }
  function openTalk(k: number) {
    talks++;
    if (k === NV) {
      shopSel = 0;
      H.shopM.set(VI.shop.greet);
      setMode("shop");
      return;
    }
    talkWho = k;
    talkLine = 0;
    // The villager turns to face you while you talk.
    const c = NFEST + k;
    const p = toLocal(P.up);
    crowdFace[c] = Math.atan2(p.x - crowdX[c], p.z - crowdZ[c]);
    setMode("talk");
  }
  function closeTalk() {
    if (talkWho >= 0) crowdFace[NFEST + talkWho] = crowdFace0[NFEST + talkWho];
    talkWho = -1;
    setMode("cavern");
  }
  function nextLine() {
    talkLine++;
    if (talkLine >= VI.npcs[talkWho].lines.length) closeTalk();
    else renderTalk();
  }
  function renderShop() {
    H.shopO.set(TX.shopOre + ": " + shop.ore);
    VI.items.forEach((it, k) => {
      H.shopRow[k].set(it.name + " · " + it.desc + "  " + (shop.owned.includes(it.id) ? "(" + TX.shopOwned + ")" : it.price + " " + TX.shopOre.toLowerCase()));
      H.shopSel[k].set(k === shopSel);
    });
  }
  function buy(k: number) {
    const it = VI.items[k];
    shopSel = k;
    if (shop.owned.includes(it.id)) H.shopM.set(TX.shopHave);
    else if (shop.ore < it.price) H.shopM.set(TX.shopShort);
    else {
      shop.ore -= it.price;
      shop.owned.push(it.id);
      buys++;
      saveShop();
      H.shopM.set(TX.shopBought + it.name);
    }
    renderShop();
  }
  function underground(on: boolean) {
    attachCavern(on);
    if (on) {
      L.fill.color.setHex(MOLE.light.skyColor);
      L.fill.groundColor.setHex(MOLE.light.groundColor);
      L.fog.density = MOLE.light.fog;
    } else {
      L.fill.color.setHex(0xfffaff);
      L.fill.groundColor.setHex(0xb6afd0);
      L.fog.density = 0.006;
    }
  }
  const isUnder = () => mode !== "surface" && !((mode === "descend" && timer < MOLE.cave.fadeTime) || (mode === "ascend" && timer >= MOLE.cave.fadeTime));

  // practice: true runs the three practice steps on a beat tick (no song) before the real dig.
  function startDig(practice = false) {
    if (!practice && songState !== "ready") {
      setMode("loading");
      loadSong();
      return;
    }
    const lv = MOLE.levels[level];
    const extra = touch ? MOLE.judge.touchExtra : 0;
    dig.setWindows(lv.perfect + extra, lv.good + extra);
    applyGear();
    liveScore.brewGoodShare = lv.brewGood;
    liveScore.brewFullMult = lv.brewFull;
    brewWas = false;
    practicing = practice;
    pStage = 0;
    pPoured = false;
    lastTick = -1e9;
    if (practice) {
      pRuns++;
      stopSong();
      // Practice uses Easy windows so the first hits are forgiving.
      dig.setWindows(MOLE.levels[0].perfect + extra, MOLE.levels[0].good + extra);
      dig.load(pCharts[0]);
      vSong = -0.6;
    } else {
      dig.load(charts[level]);
      // The deep vein bet is paid when the dig starts; leaving early loses it.
      betStake = Math.min(CC.betStakes[betI], shop.ore);
      betWin = 0;
      if (betStake > 0) {
        shop.ore -= betStake;
        saveShop();
      }
      depthSuffix = betStake > 0 ? " m" + TX.depthTarget + CC.betTarget[level].toFixed(1) + " m" : " m";
    }
    held[0] = held[1] = false;
    lastEvents = 0;
    lastScore = lastDepth = lastJudged = 0;
    lastGolds = lastGoldMisses = lastSpills = 0;
    tiredShown = false;
    tiredT = 0;
    wall.position.z = CV.wallZ;
    placeLocal(CV.playSpot[0], CV.playSpot[1]);
    faceLocal(0, -1);
    botPlan();
    if (!practice) startSong();
    setMode("dig");
  }
  // Practice steps: 3 cart hits, 3 waiter hits, then pour a half-full Brew and play until it runs out.
  function practiceStep(t: number) {
    const st = dig.stats;
    if (Math.floor((t - SG.firstBeat) / beatLen) !== lastTick && t > 0) {
      lastTick = Math.floor((t - SG.firstBeat) / beatLen);
      playSfx("tick");
    }
    let next = false;
    if (pStage === 0) next = st.digHits >= CC.practiceHits;
    else if (pStage === 1) next = st.drinkHits >= CC.practiceHits;
    else if (st.brewOn) pPoured = true;
    else if (pPoured) {
      // Brew poured and run out: practice done, the song starts.
      savePractice();
      practicing = false;
      startDig(false);
      return;
    }
    const last = dig.noteTime(dig.count() - 1);
    if (next || t > last + 1) {
      if (next) pStage++;
      dig.load(pCharts[pStage]);
      vSong = -0.6;
      lastEvents = 0;
      if (pStage === 2) dig.stats.brew = MOLE.score.brewMin;
      botPlan();
    }
  }
  function endDig() {
    stopSong();
    const st = dig.stats;
    const acc = dig.accuracy();
    let grade = "D";
    for (const [min, g] of MOLE.score.grades)
      if (acc >= min) {
        grade = g;
        break;
      }
    const key = MOLE.levels[level].name;
    newBest = st.depth > (best[key] || 0);
    if (newBest) {
      best[key] = Math.round(st.depth * 100) / 100;
      try {
        localStorage.setItem(MOLE.bestKey, JSON.stringify(best));
      } catch {
        /* storage blocked */
      }
    }
    lastOre = Math.round(st.depth * VI.orePerMetre) + st.goldOre;
    shop.ore += lastOre;
    let betTxt = "";
    if (betStake > 0) {
      const won = st.depth >= CC.betTarget[level];
      betWin = won ? betStake * 2 : -betStake;
      if (won) shop.ore += betStake * 2;
      betTxt = won ? TX.betWon + betStake * 2 : TX.betLost + betStake;
      betStake = 0;
    }
    saveShop();
    resultTxt =
      `${TX.depth} ${st.depth.toFixed(1)} m · ${TX.score} ${st.score} · ${TX.accuracy} ${Math.round(acc * 100)}% · ` +
      `${TX.grade} ${grade} · ${TX.oreEarned}${lastOre}${betTxt ? " · " + betTxt : ""} · ${TX.best} (${key}) ${(best[key] || 0).toFixed(1)} m`;
    lastResult = {
      level: key,
      notes: dig.count(),
      perfects: st.perfects,
      goods: st.goods,
      misses: st.misses,
      stumbles: st.stumbles,
      holdsDone: st.holdsDone,
      holdsBroken: st.holdsBroken,
      score: st.score,
      depth: st.depth,
      accuracy: acc,
      grade,
      bestStreak: st.bestStreak,
      ore: lastOre,
      golds: st.golds,
      goldMisses: st.goldMisses,
      spills: st.spills,
      bet: betWin,
    };
    digsDone++;
    setMode("result");
  }
  function skipPractice() {
    savePractice();
    practicing = false;
    skips++;
    startDig(false);
  }
  function leaveDig() {
    stopSong();
    practicing = false;
    betStake = 0;
    armedDig = false;
    placeLocal(CV.digSpot[0], CV.digSpot[1] + CV.digRadius + 1.2);
    faceLocal(0, 1);
    if (botOn) {
      wp = toLift;
      wpI = 0;
    }
    setMode("cavern");
  }

  // ---------- input ----------
  function laneKey(code: string) {
    if (code === "KeyF" || code === "ArrowLeft" || code === "KeyD") return 0;
    if (code === "KeyJ" || code === "ArrowRight" || code === "KeyK") return 1;
    return -1;
  }
  function hit(l: number, stamp: number) {
    if (mode !== "dig" || held[l]) return;
    held[l] = true;
    padFlash[l] = 0.12;
    act[l] = 0.3;
    const j = dig.press(l, songAt(stamp));
    if (j === J_PERFECT || j === J_GOOD) playSfx(l ? "drink" : "dig");
    else playSfx("stumble");
  }
  function lift(l: number, stamp: number) {
    if (!held[l]) return;
    held[l] = false;
    if (mode === "dig") dig.release(l, songAt(stamp));
  }
  function menuLane(l: number) {
    if (mode === "ready") begin();
    else if (mode === "result") {
      if (l === 0) setMode("ready");
      else leaveDig();
    }
  }
  addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const l = laneKey(e.code);
    if (mode === "dig") {
      if (l >= 0) hit(l, e.timeStamp);
      else if (e.code === "Space") dig.pour(songAt(e.timeStamp));
      else if (e.code === "Escape") leaveDig();
      else if (e.code === "Enter" && practicing) skipPractice();
    } else if (mode === "ready") {
      if (e.code === "KeyF" || e.code === "KeyJ" || e.code === "Enter") begin();
      else if (e.code === "KeyP") startDig(true);
      else if (e.code === "KeyB") cycleBet();
      else if (e.code === "ArrowUp" || e.code === "ArrowDown") {
        setLevel(level + (e.code === "ArrowUp" ? 1 : -1));
        setMode("ready");
      } else if (e.code === "Escape") leaveDig();
    } else if (mode === "result") {
      if (e.code === "Enter") setMode("ready");
      else if (e.code === "Escape") leaveDig();
    } else if (mode === "cavern") {
      if (e.code === "KeyE" && talkNear >= 0) openTalk(talkNear);
    } else if (mode === "talk") {
      if (e.code === "KeyE" || e.code === "Enter") nextLine();
      else if (e.code === "Escape") closeTalk();
    } else if (mode === "shop") {
      if (e.code === "ArrowUp" || e.code === "ArrowDown" || e.code === "KeyW" || e.code === "KeyS") {
        const d = e.code === "ArrowUp" || e.code === "KeyW" ? -1 : 1;
        shopSel = (shopSel + d + VI.items.length) % VI.items.length;
        renderShop();
      } else if (e.code === "KeyE" || e.code === "Enter") buy(shopSel);
      else if (e.code === "Escape") setMode("cavern");
    }
  });
  // Touch: TALK pad, tap the dialogue box for the next line, tap an item to buy, tap the panel edge to leave.
  q("moletalkpad").addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    unlock();
    if (mode === "cavern" && talkNear >= 0) openTalk(talkNear);
    else if (mode === "ready") startDig(true);
    else if (mode === "dig" && practicing) skipPractice();
  });
  q("molecard").addEventListener("pointerdown", (e) => {
    if (mode !== "ready") return;
    e.stopPropagation();
    e.preventDefault();
    cycleBet();
  });
  q("moletalk").addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (mode === "talk") nextLine();
  });
  q("moleshop").addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (mode !== "shop") return;
    const row = (e.target as HTMLElement).closest(".row");
    if (row) buy(Number(row.id.slice(-1)));
    else setMode("cavern");
  });
  addEventListener("keyup", (e) => {
    const l = laneKey(e.code);
    if (l >= 0) lift(l, e.timeStamp);
  });
  function releaseAll() {
    const now = performance.now();
    lift(0, now);
    lift(1, now);
  }
  addEventListener("blur", releaseAll);
  const padEls = pads2.querySelectorAll("div");
  padEls.forEach((el, i) => {
    el.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      unlock();
      if (i < 2) {
        if (mode === "dig") hit(i, e.timeStamp);
        else menuLane(i);
      } else if (i === 2) {
        if (mode === "dig") dig.pour(songAt(e.timeStamp));
        else if (mode === "ready") {
          setLevel(level + 1);
          setMode("ready");
        }
      } else leaveDig();
    });
    const up = (e: PointerEvent) => {
      if (i < 2) lift(i, e.timeStamp);
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  });

  // ---------- test bot (?molebot&profile=expert|average|thumbs|newbie) ----------
  // Human reaction from Tiny Throttle's FAIR profiles: timing spread, a chance to notice a note late,
  // a chance to press the wrong lane, a chance to stumble on an empty beat.
  const PROFILES: Record<string, [number, number, number, number]> = {
    expert: [0.015, 0, 0, 0],
    average: [0.045, 0.03, 0.01, 0.01],
    thumbs: [0.07, 0.08, 0.04, 0.03],
    newbie: [0.1, 0.2, 0.08, 0.06],
  };
  const botOn = params.has("molebot");
  const prof = PROFILES[params.get("profile") || "average"] || PROFILES.average;
  const botPourAt = prof === PROFILES.expert || prof === PROFILES.average ? 1 - 1e-9 : MOLE.score.brewMin;
  // First dig shows the practice unless it was done or skipped before (bots only with ?molepractice).
  const begin = () => startDig(botOn ? params.has("molepractice") && !pDone : !pDone);
  const planT = new Float64Array(256),
    planLane = new Int8Array(256),
    planRel = new Float64Array(256);
  let planN = 0,
    planI = 0,
    relI = 0,
    rs = 12345;
  const rand = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const gauss = () => {
    let s = 0;
    for (let k = 0; k < 6; k++) s += rand();
    return (s - 3) / 0.7071;
  };
  function botPlan() {
    planN = planI = relI = 0;
    rs = 12345 + level * 101;
    for (let i = 0; i < dig.count() && planN < 250; i++) {
      let t = dig.noteTime(i) + gauss() * prof[0];
      if (rand() < prof[1]) t += 0.18 + rand() * 0.15;
      let l: number = dig.noteLane(i);
      if (rand() < prof[2]) l = 1 - l;
      planT[planN] = t;
      planLane[planN] = l;
      const holdEnd = dig.noteEnd(i);
      planRel[planN] = holdEnd > dig.noteTime(i) ? holdEnd + gauss() * prof[0] : t + 0.08;
      planN++;
      if (rand() < prof[3]) {
        planT[planN] = t + beatLen * 0.5;
        planLane[planN] = rand() < 0.5 ? 0 : 1;
        planRel[planN] = planT[planN] + 0.08;
        planN++;
      }
    }
  }
  // Journey waypoints in cavern metres: to the dig face, and back to the lift.
  const toDig: [number, number][] = [
    [0, 0],
    [0, -10],
    [CV.digSpot[0], CV.digSpot[1]],
  ];
  const toDigFall: [number, number][] = [
    [0, 0],
    [0, -10],
    [2.6, -10],
  ];
  const toLift: [number, number][] = [
    [0, -14],
    [0, -3],
    [CV.lift[0], CV.lift[1]],
  ];
  // ?molego=shop|v0..v9: walk to that villager (or the shop counter) and stand there, for talk/shop checks.
  const goTo = params.get("molego");
  const goK = goTo === "shop" ? NV : VI.npcs.findIndex((n) => n.id === goTo);
  const toGo: [number, number][] = goK >= 0 ? [[-1.2, 1.2], [talkX[goK] + (goK === NV ? 0 : 1.0), talkZ[goK] + (goK === NV ? 0 : 1.0)]] : toDig;
  let wp: [number, number][] = toDig,
    wpI = 0,
    botFallDone = !params.has("molefall"),
    botDigs = 0,
    botDone = false;
  // Full trips the bot makes (?trips=2 checks a second visit in the same page).
  const botTrips = Math.max(1, Number(params.get("trips")) || 1);
  const botIn = { x: 0, y: 0, beat: false };
  function steerTo(target: T.Vector3) {
    v1.copy(target).sub(v2.copy(P.up).multiplyScalar(target.dot(P.up)));
    v3.crossVectors(P.forward, P.up);
    const d = v1.length() * R;
    if (d < 1e-6) {
      botIn.x = botIn.y = 0;
      return 0;
    }
    v1.normalize();
    const k = Math.min(1, d / 1.5);
    botIn.x = v1.dot(v3) * k;
    botIn.y = v1.dot(P.forward) * k;
    return d;
  }
  // @frame-begin
  function bot() {
    botIn.x = botIn.y = 0;
    botIn.beat = false;
    if (mode === "surface") {
      if (ascents < botTrips) steerTo(mouthUp);
      else botDone = true;
    } else if (mode === "cavern") {
      const p = wp[wpI];
      upAt(p[0], p[1], v2);
      const d = steerTo(upAt(p[0], p[1], v2));
      if (d < 0.5 && wpI < wp.length - 1) wpI++;
    }
    return botIn;
  }
  function botStep(t: number) {
    while (planI < planN && planT[planI] <= t) {
      if (planLane[planI] >= 0) {
        const l = planLane[planI];
        if (held[l]) {
          held[l] = false;
          dig.release(l, planT[planI]);
        }
        held[l] = true;
        act[l] = 0.3;
        dig.press(l, planT[planI]);
      }
      planI++;
    }
    for (let l = 0; l < 2; l++) {
      if (!held[l]) continue;
      let rel = 1e9;
      for (let k = Math.max(0, planI - 3); k < planI; k++) if (planLane[k] === l) rel = planRel[k];
      if (t >= rel) {
        held[l] = false;
        dig.release(l, rel);
      }
    }
  }

  // ---------- fixed-step logic ----------
  function step(dt: number) {
    timer += dt;
    if (mode === "surface") {
      const d = P.up.distanceTo(mouthUp) * R;
      if (d > MOLE.cave.radius + 1) armedMouth = true;
      if (armedMouth && d < MOLE.cave.radius && P.altitude < height(P.up) + 1.5) {
        armedMouth = false;
        descents++;
        setMode("descend");
        loadSong();
      }
    } else if (mode === "descend") {
      if (timer >= MOLE.cave.fadeTime && !cavernIn) {
        underground(true);
        placeLocal(CV.arrive[0], CV.arrive[1]);
        faceLocal(0, -1);
        lastSafeX = CV.arrive[0];
        lastSafeZ = CV.arrive[1];
        wp = goK >= 0 ? toGo : botFallDone ? toDig : toDigFall;
        wpI = 0;
      }
      if (timer >= MOLE.cave.descentTime) setMode("cavern");
    } else if (mode === "ascend") {
      if (timer >= MOLE.cave.fadeTime && cavernIn) {
        underground(false);
        P.up.copy(exitUp);
        P.altitude = height(P.up);
        P.velocity = 0;
        v1.copy(Y).projectOnPlane(P.up).normalize();
        P.forward.copy(v1);
        armedMouth = false;
      }
      if (timer >= MOLE.cave.ascentTime) {
        ascents++;
        setMode("surface");
      }
    } else if (mode === "cavern") {
      const p = toLocal(P.up);
      const ledgeA = ledgeAlt(P.up);
      if (walkable(p.x, p.z) && onLedge >= 0 && P.altitude > ledgeA - 0.1) {
        lastSafeX = p.x;
        lastSafeZ = p.z;
      }
      if (P.altitude < ledgeA - CV.fallDrop) {
        falls++;
        setMode("fall");
      } else {
        const dd = Math.hypot(p.x - CV.digSpot[0], p.z - CV.digSpot[1]);
        if (dd > CV.digRadius + 0.6) armedDig = true;
        const dl = Math.hypot(p.x - CV.lift[0], p.z - CV.lift[1]);
        if (dl > CV.liftRadius + 0.6) armedLift = true;
        if (armedDig && dd < CV.digRadius) {
          armedDig = false;
          setMode("ready");
          if (botOn) begin();
        } else if (armedLift && dl < CV.liftRadius) {
          armedLift = false;
          setMode("ascend");
        }
      }
      // Nearest villager (or the shop counter) within talking range.
      talkNear = -1;
      let bestD = VI.talkRadius * VI.talkRadius;
      for (let k = 0; k <= NV && VI.enabled; k++) {
        const dx = p.x - talkX[k],
          dz = p.z - talkZ[k];
        if (dx * dx + dz * dz < bestD) {
          bestD = dx * dx + dz * dz;
          talkNear = k;
        }
      }
    } else if (mode === "fall") {
      if (timer >= CV.fallTell) {
        placeLocal(lastSafeX, lastSafeZ);
        if (!botFallDone) {
          botFallDone = true;
          wp = toDig;
          wpI = 0;
        }
        setMode("cavern");
      }
    } else if (mode === "loading") {
      if (songState === "ready") startDig(false);
    } else if (mode === "ready") {
      if (botOn) begin();
    } else if (mode === "dig") {
      if (virtualClock || !songSrc) vSong += dt;
      const t = songAt(performance.now());
      if (botOn) {
        botStep(t);
        // Bot Brew choice: steady profiles hold out for a full bar (x3), shaky ones pour at half (x2).
        if (dig.stats.brew >= (practicing ? MOLE.score.brewMin : botPourAt) && !dig.stats.brewOn) dig.pour(t);
      }
      dig.update(t);
      if (dig.stats.brewOn !== brewWas) {
        brewWas = dig.stats.brewOn;
        playSfx(brewWas ? "pour" : "brewEnd");
        if (brewWas) {
          pours++;
          if (dig.stats.brewX > 2) fullPours++;
        }
      }
      if (mutate && timer > 1) dig.stats.stamina = 1.5;
      if (practicing) practiceStep(t);
      else {
        if (!tiredShown && dig.stats.stamina < CC.tiredBelow) {
          tiredShown = true;
          tiredT = CC.tiredTime;
          tips++;
        }
        if (tiredT > 0) tiredT -= dt;
        if (t > SG.length + SG.tail || (botOn && virtualClock && t > dig.noteEnd(dig.count() - 1) + 1.5)) endDig();
      }
    } else if (mode === "result") {
      if (botOn && timer > 1) {
        botDigs++;
        leaveDig();
      }
    }
  }
  // Always-true rules, checked every step in bot runs.
  function fail(why: string) {
    invariantFails++;
    if (!firstFail) firstFail = why;
  }
  function check() {
    const st = dig.stats;
    if (st.stamina < 0 || st.stamina > 1) fail("stamina out of range");
    if (st.brew < 0 || st.brew > 1) fail("brew out of range");
    if (st.score < lastScore) fail("score went down");
    if (st.depth < lastDepth - 1e-9) fail("depth went down");
    if (st.judged < lastJudged) fail("judged count went down");
    if (st.judged > dig.count()) fail("more judgements than notes");
    if (st.perfects + st.goods + st.misses !== st.judged) fail("judgement totals disagree");
    if (st.mult < 1 || st.mult > MOLE.score.maxMult) fail("multiplier out of range");
    if (mode === "dig" || mode === "result") {
      lastScore = st.score;
      lastDepth = st.depth;
      lastJudged = st.judged;
    }
    if (cavernIn && mode === "cavern" && P.altitude < CV.pitAlt - 1) fail("fell through the pit floor");
    if (mode === "surface" && cavernIn) fail("cavern attached on the surface");
  }

  // ---------- drawing ----------
  function frame(time: number, dt: number) {
    guide.g.rotation.y = -0.4 + Math.sin(time * 1.3) * 0.25;
    // Fades: descent, ascent and the fall tell.
    let fade = 0;
    if (mode === "descend" || mode === "ascend") {
      const total = mode === "descend" ? MOLE.cave.descentTime : MOLE.cave.ascentTime;
      const f = MOLE.cave.fadeTime;
      fade = timer < f ? timer / f : timer > total - f ? (total - timer) / f : 1;
      H.fadeTxt.set(mode === "descend" ? TX.descending : TX.ascending);
    } else if (mode === "fall") {
      fade = Math.min(0.7, timer / CV.fallTell);
      H.fadeTxt.set(TX.fell);
    } else H.fadeTxt.set("");
    H.fade.set(fade);
    if (mode === "cavern") H.showTalkPad.set(touch && talkNear >= 0);
    if (mode === "surface") H.hint.set(TX.hintSurface);
    else if (mode === "cavern") H.hint.set(talkNear >= 0 ? talkPrompt[talkNear] : TX.hintCavern);
    else if (mode === "dig") H.hint.set(practicing ? TX.practiceSkip : touch ? TX.keysTouch : TX.keys);
    else H.hint.set("");
    if (!cavernIn) return;
    // Underground light: warm lamps, a faint sun, dark fog.
    L.sun.intensity = MOLE.light.sun;
    const brewing = mode === "dig" && dig.stats.brewOn;
    L.fill.intensity = MOLE.light.fill * (brewing ? BF.lightBoost : 1);
    L.bg.setHex(MOLE.light.background);
    const t = mode === "dig" ? songAt(performance.now()) : -10;
    const beatF = (t - SG.firstBeat) / beatLen;
    brewGlow.visible = brewing;
    if (brewing) brewGlowMat.opacity = BF.glowOpacity + BF.glowPulse * (1 - (beatF - Math.floor(beatF)));
    // Crew: swing on beats that carry a DIG note, raise the arm on DRINK, dance otherwise.
    let near = -1;
    for (let i = dig.head(); i < dig.count(); i++) {
      if (dig.noteTime(i) > t + beatLen * 0.6) break;
      if (Math.abs(dig.noteTime(i) - t) < beatLen * 0.6) {
        near = dig.noteLane(i);
        break;
      }
    }
    const ph = beatF - Math.floor(beatF);
    // Lead digger: the pick swings down on DIG, the mug rises to the snout on DRINK, else idles to the beat.
    act[0] = Math.max(0, act[0] - dt);
    act[1] = Math.max(0, act[1] - dt);
    lead.arm.rotation.x = act[0] > 0 ? -2.4 + (1 - act[0] / 0.3) * 2.9 : -0.4 + Math.sin(beatF * Math.PI) * 0.12;
    mugArm.rotation.x = act[1] > 0 ? -2.1 * Math.sin((act[1] / 0.3) * Math.PI) : -0.2;
    wallDigger.arm.rotation.x = -2.3 + Math.min(1, (mode === "dig" ? ph : (time * 1.4) % 1) * 3) * 2.7;
    // Cheer when the multiplier goes up.
    if (mode === "dig" && dig.stats.mult > lastMult) cheerT = MOLE.festival.cheerTime;
    lastMult = mode === "dig" ? dig.stats.mult : 1;
    if (cheerT > 0) cheerT -= dt;
    else if (brewing) cheerT = MOLE.festival.cheerTime;
    drawCrowd(time, mode === "dig" ? beatF : time * 1.4, near);
    // Hit pads flash on press.
    for (let l = 0; l < 2; l++) {
      if (padFlash[l] > 0) padFlash[l] -= dt;
      const s = padFlash[l] > 0 ? 1.35 : held[l] ? 1.15 : 1;
      pads[l].scale.set(s, s, s);
    }
    drawNotes(t);
    drawChips(dt);
    if (mode === "dig") drawHud(t, dt);
  }
  // Crowd pose per Moleperson: diggers swing every beat, drinkers lift the mug every other beat,
  // dancers bounce and turn, rail diggers swing on DIG notes; everyone jumps on a cheer.
  function drawCrowd(time: number, beatF: number, near: number) {
    const cheer = cheerT > 0 ? Math.sin((cheerT / MOLE.festival.cheerTime) * Math.PI) : 0;
    for (let i = 0; i < NC; i++) {
      const b = beatF + crowdPhase[i] * 0.5;
      const ph = b - Math.floor(b);
      const r = crowdRole[i];
      let bob = 0,
        turn = 0,
        pick = -0.3,
        mug = -0.2;
      if (r === 0) pick = -2.3 + Math.min(1, ph * 3) * 2.7;
      else if (r === 3) pick = near === 0 ? -2.3 + Math.min(1, ph * 3) * 2.7 : -0.5 + Math.sin(b * Math.PI) * 0.2;
      else if (r === 1) {
        mug = Math.floor(b) % 2 ? -2.1 * Math.sin(ph * Math.PI) : -0.25;
        turn = Math.sin(b * Math.PI * 0.5) * 0.15;
      } else if (r === 4) {
        // Villagers: slow idle sway, arms down; they hold still while you talk to them.
        turn = i - NFEST === talkWho ? 0 : Math.sin(time * VI.swaySpeed * Math.PI * 2 + i) * VI.sway;
        pick = mug = -0.25;
      } else {
        bob = Math.abs(Math.sin(b * Math.PI)) * MOLE.festival.danceBounce;
        turn = Math.sin(b * Math.PI * 0.5) * 0.5;
        pick = mug = -2.6 + Math.sin(b * Math.PI * 2) * 0.3;
      }
      if (cheer > 0 && r !== 0 && r !== 3 && r !== 4) {
        bob += cheer * MOLE.festival.cheerJump;
        pick = mug = -2.9;
      }
      e1.set(0, crowdFace[i] + turn, 0);
      q1.setFromEuler(e1);
      const sz = crowdSize[i];
      figM.compose(v1.set(crowdX[i], bob, crowdZ[i]), q1, s1.set(sz, sz, sz));
      armM[0].copy(figM);
      rotM.makeRotationX(pick).setPosition(pickPivot);
      armM[1].multiplyMatrices(figM, rotM);
      rotM.makeRotationX(mug).setPosition(mugPivot);
      armM[2].multiplyMatrices(figM, rotM);
      for (let p = 0; p < PARTS.length; p++) {
        const sl = slot[i * PARTS.length + p];
        if (sl < 0) continue;
        outM.multiplyMatrices(armM[PARTS[p][1]], partM[p]);
        crowdMesh[PARTS[p][0]].setMatrixAt(sl, outM);
      }
    }
    for (let m = 0; m < crowdMesh.length; m++) crowdMesh[m].instanceMatrix.needsUpdate = true;
  }
  function drawNotes(t: number) {
    let nd = 0,
      nk = 0,
      nt = 0,
      ng = 0;
    if (mode === "dig") {
      const approach = MOLE.levels[level].approachBeats * beatLen;
      for (let i = dig.head(); i < dig.count(); i++) {
        const nt0 = dig.noteTime(i);
        if (nt0 > t + approach) break;
        const s = dig.noteState(i);
        const holding = s === HOLDING;
        if (s !== PENDING && !holding) continue;
        const l = dig.noteLane(i);
        const ahead = holding ? 0 : Math.max(-0.25, (nt0 - t) / approach);
        const z = CV.hitZ - ahead * railLen;
        const endT = dig.noteEnd(i);
        if (endT > nt0 && nt < HW.tailPool) {
          const zEnd = CV.hitZ - Math.min(1, (endT - t) / approach) * railLen;
          const len = Math.max(0.05, z - zEnd);
          m4.makeScale(0.22, 0.08, len);
          m4.setPosition(laneX[l], 0.14, z - len / 2);
          tails.setMatrixAt(nt++, m4);
        }
        if (holding) continue;
        if ((l === 0 && nd >= HW.pool) || (l === 1 && nk >= HW.pool)) continue;
        if (l === 0) {
          m4.makeScale(1.05, 0.2, 0.75);
          m4.setPosition(laneX[0], 0.2, z);
          wheels.setMatrixAt(nd, m4);
          m4.makeScale(0.95, 0.55, 1.1);
          m4.setPosition(laneX[0], 0.55, z);
          digNotes.setMatrixAt(nd, m4);
          const isGold = dig.noteGold(i) === 1;
          if (isGold && ng < 6) {
            m4.makeScale(1.25, 0.95, 1.3);
            m4.setPosition(laneX[0], 1.05, z);
            goldLoads.setMatrixAt(ng++, m4);
          }
          m4.makeScale(isGold ? 0.001 : 1.1, isGold ? 0.001 : 0.8, isGold ? 0.001 : 1.2);
          m4.setPosition(laneX[0], 1.0, z);
          rockLoads.setMatrixAt(nd++, m4);
        } else {
          const out = Math.max(0, (ahead - (1 - MOLE.festival.waiterStepOut)) / MOLE.festival.waiterStepOut);
          const bob = Math.abs(Math.sin((t + i * 0.13) * Math.PI * MOLE.festival.waiterSteps)) * MOLE.festival.waiterBob;
          wM.makeTranslation(laneX[1] + out * (MOLE.festival.booth[0] - laneX[1]), bob, z);
          m4.multiplyMatrices(wM, WP[0]);
          wFur.setMatrixAt(nk * 2, m4);
          m4.multiplyMatrices(wM, WP[1]);
          wFur.setMatrixAt(nk * 2 + 1, m4);
          m4.multiplyMatrices(wM, WP[2]);
          wInk.setMatrixAt(nk, m4);
          m4.multiplyMatrices(wM, WP[3]);
          wApron.setMatrixAt(nk, m4);
          m4.multiplyMatrices(wM, WP[4]);
          wSnout.setMatrixAt(nk, m4);
          m4.multiplyMatrices(wM, WP[5]);
          drinkNotes.setMatrixAt(nk++, m4);
        }
      }
    }
    digNotes.count = rockLoads.count = wheels.count = nd;
    drinkNotes.count = wInk.count = wApron.count = wSnout.count = nk;
    wFur.count = nk * 2;
    tails.count = nt;
    goldLoads.count = ng;
    goldLoads.instanceMatrix.needsUpdate = ng > 0;
    digNotes.instanceMatrix.needsUpdate = nd > 0;
    drinkNotes.instanceMatrix.needsUpdate = nk > 0;
    rockLoads.instanceMatrix.needsUpdate = nd > 0;
    wheels.instanceMatrix.needsUpdate = nd > 0;
    wFur.instanceMatrix.needsUpdate = nk > 0;
    wInk.instanceMatrix.needsUpdate = nk > 0;
    wApron.instanceMatrix.needsUpdate = nk > 0;
    wSnout.instanceMatrix.needsUpdate = nk > 0;
    tails.instanceMatrix.needsUpdate = nt > 0;
  }
  function throwChips(n: number) {
    for (let k = 0; k < n; k++) {
      const i = chipNext;
      chipNext = (chipNext + 1) % HW.chips;
      chipAge[i] = 0;
      chipPos[i * 3] = (rand() - 0.5) * 2;
      chipPos[i * 3 + 1] = 1 + rand() * 1.5;
      chipPos[i * 3 + 2] = wall.position.z + 0.5;
      chipVel[i * 3] = (rand() - 0.5) * 5;
      chipVel[i * 3 + 1] = 2 + rand() * 3;
      chipVel[i * 3 + 2] = 1.5 + rand() * 3;
    }
  }
  function drawChips(dt: number) {
    let n = 0;
    for (let i = 0; i < HW.chips; i++) {
      if (chipAge[i] > MOLE.highway.chipLife) continue;
      chipAge[i] += dt;
      chipVel[i * 3 + 1] -= 14 * dt;
      chipPos[i * 3] += chipVel[i * 3] * dt;
      chipPos[i * 3 + 1] = Math.max(0.1, chipPos[i * 3 + 1] + chipVel[i * 3 + 1] * dt);
      chipPos[i * 3 + 2] += chipVel[i * 3 + 2] * dt;
      m4.makeScale(0.3, 0.3, 0.3);
      m4.setPosition(chipPos[i * 3], chipPos[i * 3 + 1], chipPos[i * 3 + 2]);
      chips.setMatrixAt(n++, m4);
    }
    chips.count = n;
    chips.instanceMatrix.needsUpdate = n > 0;
  }
  function drawHud(t: number, dt: number) {
    const st = dig.stats;
    if (st.events !== lastEvents) {
      lastEvents = st.events;
      judgeT = 0.5;
      const j = st.lastJ;
      const x2 = st.brewOn;
      H.judge.set(j === J_PERFECT ? (x2 ? (st.brewX > 2 ? perfXF[level] : perfX2) : TX.perfect) : j === J_GOOD ? (x2 ? (st.brewX > 2 ? goodXF[level] : goodX2) : TX.good) : j === J_MISS ? TX.miss : j === J_STUMBLE ? TX.stumble : "");
      if ((j === J_PERFECT || j === J_GOOD) && st.lastLane === 0) throwChips(x2 ? BF.chips : 4);
      // Gold carts and spilled Brew get their own call-outs.
      if (st.golds !== lastGolds) {
        lastGolds = st.golds;
        H.judge.set(goldTxt);
        playSfx("gold");
        throwChips(BF.chips);
        judgeT = 0.9;
      } else if (st.goldMisses !== lastGoldMisses) {
        lastGoldMisses = st.goldMisses;
        H.judge.set(TX.goldMiss);
        judgeT = 0.9;
      } else if (st.spills !== lastSpills) {
        lastSpills = st.spills;
        H.judge.set(TX.miss + " · " + TX.spilled);
      }
    }
    if (judgeT > 0) {
      judgeT -= dt;
      if (judgeT <= 0) H.judge.set("");
    }
    H.score.set(TX.score + " " + st.score);
    H.streak.set(TX.streak + " " + st.streak + "  x" + st.mult);
    H.depth.set(TX.depth + " " + st.depth.toFixed(1) + depthSuffix);
    H.sta.set(st.stamina);
    H.brew.set(st.brew);
    H.bigBrew.set(st.brewOn);
    const bt = st.brewX > 2 ? brewTxtF[level] : brewTxt2;
    H.big.set(
      practicing && !st.brewOn
        ? pStage < 2
          ? pText[pStage][Math.max(0, CC.practiceHits - (pStage ? st.drinkHits : st.digHits))]
          : touch
            ? TX.practiceBrewTouch
            : TX.practiceBrew
        : st.brewOn
          ? bt[Math.max(0, Math.min(bt.length - 1, Math.ceil((st.brewUntil - t) / beatLen)))]
          : st.brew >= 1 - 1e-9
            ? brewFullTxt[level]
            : st.brew >= MOLE.score.brewMin
              ? touch
                ? TX.brewReadyTouch
                : TX.brewReady
              : tiredT > 0
                ? touch
                  ? TX.tiredTouch
                  : TX.tired
                : t < SG.firstBeat
                  ? MOLE.levels[level].name
                  : "",
    );
    wall.position.z = CV.wallZ - Math.min(2.5, st.depth * 0.25);
  }
  // Camera: behind the explorer while walking underground; fixed over the rail while digging.
  function cameraFor(cam: T.PerspectiveCamera, pos: T.Vector3) {
    if (!cavernIn) return false;
    if (mode === "dig" || mode === "ready" || mode === "result" || mode === "loading") {
      cam.position.copy(digCamW);
      cam.up.copy(C);
      cam.lookAt(digLookW);
      return true;
    }
    v1.copy(pos).addScaledVector(P.up, 1.3);
    cam.position
      .copy(v1)
      .addScaledVector(P.forward, -CV.camDist * Math.cos(CV.camPitch))
      .addScaledVector(P.up, CV.camDist * Math.sin(CV.camPitch));
    cam.up.copy(P.up);
    cam.lookAt(v1);
    return true;
  }
  // @frame-end
  const digCamW = new T.Vector3(...CV.digCam).applyMatrix4(cavern.matrixWorld);
  const digLookW = new T.Vector3(...CV.digLook).applyMatrix4(cavern.matrixWorld);
  void camera;

  // Pause: the song's clock stops with the game (hidden tab, lost graphics context).
  function pause(on: boolean) {
    if (!ctx) return;
    if (on && ctx.state === "running") ctx.suspend().catch(() => {});
    else if (!on && ctx.state === "suspended") ctx.resume().catch(() => {});
    syncAt = -1e9;
  }
  setMode("surface");

  return {
    active: () => mode !== "surface",
    walking: () => mode === "surface" || mode === "cavern",
    underground: () => cavernIn,
    floor,
    clampWalk,
    cameraFor,
    step,
    frame,
    check,
    pause,
    release: releaseAll,
    bot: botOn ? bot : null,
    // Show hidden pieces for the load-time warm-up draw, then hide them again.
    warmup(on: boolean) {
      if (on) {
        attachCavern(true);
        for (const im of [digNotes, rockLoads, wheels, wFur, wInk, wApron, wSnout, drinkNotes, tails, chips, goldLoads]) {
          m4.makeTranslation(0, 1, CV.hitZ - 3);
          im.setMatrixAt(0, m4);
          im.count = 1;
          im.instanceMatrix.needsUpdate = true;
        }
      } else {
        for (const im of [digNotes, rockLoads, wheels, wFur, wInk, wApron, wSnout, drinkNotes, tails, chips, goldLoads]) im.count = 0;
        attachCavern(mode !== "surface");
      }
    },
    stats: () => ({
      mode,
      modes: MODES.length,
      level: MOLE.levels[level].name,
      falls,
      descents,
      ascents,
      digsDone,
      botDigs,
      botDone,
      songState,
      songFailed,
      audio: ctx ? ctx.state : "none",
      song: mode === "dig" ? songAt(performance.now()) : null,
      notes: dig.count(),
      crowd: NC,
      crowdRoles: [0, 1, 2, 3, 4].map((r) => Array.from(crowdRole).filter((x) => x === r).length),
      villagers: NV,
      talkNear,
      talkWho,
      talkLine,
      talks,
      buys,
      pours,
      ore: shop.ore,
      owned: shop.owned.slice(),
      gear: [liveScore.depthPerDig, liveScore.brewPerPerfect, liveScore.staminaDig],
      brewOn: dig.stats.brewOn,
      brewX: dig.stats.brewX,
      fullPours,
      practicing,
      pStage,
      pDone,
      pRuns,
      skips,
      tips,
      big: H.big.last,
      glow: brewGlow.visible,
      judged: dig.stats.judged,
      score: dig.stats.score,
      depth: dig.stats.depth,
      stamina: dig.stats.stamina,
      brew: dig.stats.brew,
      cavernIn,
      altitude: P.altitude,
      invariantFails,
      firstFail,
      charts: charts.map((c) => c.notes.length),
      last: lastResult,
    }),
  };
}
