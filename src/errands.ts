// Things the rifts swallowed. Each waits where its rift has closed until Caelumbra
// picks it up, then goes home to whoever lost it.
import * as T from "three";
import { areaOf, mentors, teachers } from "./atlas";
import { play } from "./audio";
import { cel, inked } from "./cel";
import type { createEffects } from "./effects";
import { readParts } from "./glb";
import { belongings, sites, type Line } from "./hollow";
import type { createHud } from "./hud";
import type { Area, Motion } from "./motion";
import type { Progress } from "./progress";
import source from "./lost-things.glb?url&inline";

const total = belongings.length - 1;

export function createErrands(
  scene: T.Scene,
  progress: Progress,
  m: Motion,
  hud: ReturnType<typeof createHud>,
  effects: ReturnType<typeof createEffects>,
  say: (lines: Line[]) => void,
) {
  const shapes = readParts(source),
    paint = cel(),
    axis = new T.Vector3(0, 1, 0);
  const things = belongings.map((lost, i) => {
    if (!lost) return null;
    const pos = sites[i].pos,
      up = pos.clone().normalize(),
      obj = inked(new T.Mesh(shapes[lost.part], paint));
    obj.scale.setScalar(1.55);
    obj.castShadow = true;
    obj.visible = false;
    scene.add(obj);
    return {
      obj,
      up,
      pos: pos.clone().addScaledVector(up, 1.25),
      home: mentors[lost.owner],
      area: areaOf(teachers[lost.owner].region),
    };
  });

  function take(i: number) {
    const lost = belongings[i]!;
    progress.pocket(i);
    play("treasure");
    effects.burst(things[i]!.pos, 0xffd36b, 18);
    m.delight = 0.7;
    hud.toast(lost.name, "It belongs to " + teachers[lost.owner].name + ". Your Journal knows the way.", 5, 3);
  }
  function give(i: number, centre: T.Vector3) {
    const lost = belongings[i]!,
      before = progress.maxHearts;
    progress.giveBack(i);
    play("treasure");
    play("pearl");
    effects.burst(centre, 0xffd36b, m.reduced ? 6 : 30, 1.4);
    m.delight = 0.9;
    say([[teachers[lost.owner].name, lost.thanks]]);
    if (progress.maxHearts > before)
      hud.toast("A new heart", "Someone else is holding on to you now.", 5, 4);
    else hud.toast("Returned", progress.returned + " / " + total + " belongings are home.", 4, 3);
  }
  // @frame-begin
  function step(area: Area, centre: T.Vector3) {
    for (let i = 1; i < things.length; i++) {
      const t = things[i];
      if (!t) continue;
      if (progress.carrying(i)) {
        if (t.area === area && t.home.distanceToSquared(centre) < 22) give(i, centre);
      } else if (area === "meadow" && progress.lost(i) && t.pos.distanceToSquared(centre) < 3.6) take(i);
    }
  }
  function frame(time: number, shown: boolean, centre: T.Vector3) {
    for (let i = 1; i < things.length; i++) {
      const t = things[i];
      if (!t) continue;
      t.obj.visible = shown && progress.lost(i) && t.pos.distanceToSquared(centre) < 90 * 90;
      if (!t.obj.visible) continue;
      t.obj.position.copy(t.pos).addScaledVector(t.up, m.reduced ? 0 : Math.sin(time * 2.1 + i) * 0.13);
      t.obj.quaternion.setFromUnitVectors(axis, t.up);
      t.obj.rotateY(time * 1.1);
    }
  }
  // @frame-end
  return {
    step,
    frame,
    warmup(on: boolean) {
      for (const t of things) if (t) t.obj.visible = on;
    },
  };
}
