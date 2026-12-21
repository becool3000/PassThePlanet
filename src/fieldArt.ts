import * as T from "three";
import { Art, type ViewState } from "./fieldPaint";
import type { Fieldwork } from "./fieldwork";
import type { Progress } from "./progress";
import type { Motion } from "./motion";
import { sites, homeSun, type Site } from "./excursions";
import { fields, Obstacles } from "./world";
import { platforms } from "./perches";
import { highlands } from "./windwork";
import { copperworks } from "./pressure";
import { fair } from "./fairgrounds";
import { starfall } from "./starfall";
import { mirrorfrost } from "./mirrorfrost";
import { caldera } from "./caldera";
import { canopy } from "./canopy";
import { wonders } from "./wonders";
import { buildWonder } from "./wonderArt";

export function buildDistrict(site: Site) {
  const a = new Art(site);
  platforms(a);
  if (site === "forest") canopy(a);
  if (site === "fire") caldera(a);
  if (site === "ice") mirrorfrost(a);
  if (site === "star") starfall(a);
  if (site === "highlands") highlands(a);
  if (site === "copper") copperworks(a);
  fair(a);
  a.bake();
  return a;
}
export function fieldArt(scene: T.Scene, game: Fieldwork, progress: Progress, motion: Motion) {
  const state: ViewState = { game, progress, motion, time: 0, lite: false, night: false };
  const all: Site[] = ["meadow", ...sites];
  const obstacles = new Obstacles();
  const groups = all.map((k) => {
    const a = buildDistrict(k);
    scene.add(a.group);
    obstacles.join(a.obstacles);
    return { a, pos: k === "meadow" ? homeSun.pos : fields[k].anchor };
  });
  for (const w of wonders) {
    const a = buildWonder(w);
    scene.add(a.group);
    obstacles.join(a.obstacles);
    groups.push({ a, pos: w.pos });
  }
  // @frame-begin
  function frame(t: number, day: number, active: boolean, pos: T.Vector3) {
    state.time = motion.reduced ? t * 0.34 : t;
    state.lite = !progress.data.detail;
    state.night = day < 0.38;
    for (let i = 0; i < groups.length; i++) {
      const { a, pos: centre } = groups[i];
      const d = centre.distanceToSquared(pos);
      a.group.visible = active && d < (state.lite ? 150 : 209) ** 2;
      if (!a.group.visible) continue;
      a.near.visible = !a.skyline || d < (state.lite ? 79 : 108) ** 2;
      if (a.skyline) a.skyline.visible = !a.near.visible;
      if (!a.near.visible && !a.landmarks.children.length) continue;
      for (let j = 0; j < a.animations.length; j++) a.animations[j](state);
    }
  }
  // @frame-end
  return {
    frame,
    obstacles,
    warmup(on: boolean) {
      for (const { a } of groups) a.group.visible = on;
    },
  };
}
