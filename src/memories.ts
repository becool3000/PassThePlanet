import * as T from "three";
import type { Guardians } from "./guardian";
import type { Progress } from "./progress";
import type { createEffects } from "./effects";
import type { createHud } from "./hud";
import { play } from "./audio";
import { voiced } from "./spoken";

// The three original moving Guardians each remember part of Nymara’s
// story. None of these visits is required for a region's gem collection.
export const memories = [
  {
    name: "Headland Guardian",
    voice: "ridge",
    line: "The last bell rang under the water. I put my hand out to catch the city.",
  },
  {
    name: "Picnic Guardian",
    voice: "kettle",
    line: "The Queen took a light from her crown and set it on the waves. The boats followed it home.",
  },
  {
    name: "Three Bells Guardian",
    voice: "bells",
    line: "One tiny drop stayed behind. It sang until the very last boat was safe. I know that voice.",
  },
];
export function stoneVoices(
  guardians: Guardians | null,
  progress: Progress,
  hud: ReturnType<typeof createHud>,
  effects: ReturnType<typeof createEffects>,
) {
  const centres = memories.map(() => new T.Vector3());
  const hints = ["Rock · Q Tremor", "Rock · LB Tremor", "Rock · Tap Pulse"];
  let last = -1;
  function heard(i: number) {
    return (progress.data.memories & (1 << i)) !== 0;
  }
  function chord() {
    for (const stone of memories) play(stone.voice);
  }
  function route(i: number) {
    return guardians && centres[i] ? centres[i] : null;
  }
  // @frame-begin
  function frame() {
    if (!guardians) return;
    for (let i = 0; i < centres.length; i++) guardians.centre(i, centres[i]);
  }
  function listen(pos: T.Vector3, rockPulse: boolean, input: string) {
    if (!guardians) return null;
    let near = -1;
    for (let i = 0; i < centres.length; i++) {
      if (centres[i].distanceToSquared(pos) < 49) {
        near = i;
        break;
      }
    }
    const entered = near !== last;
    last = near;
    if (near < 0) return null;
    const stone = memories[near];
    if (!rockPulse) {
      if (entered && !heard(near)) {
        hud.toast(
          stone.name,
          progress.owned.sense
            ? hints[input === "keys" ? 0 : input === "pad" ? 1 : 2]
            : "Mica teaches a Tremor that lets you hear the stone.",
          3.7,
          2,
        );
      }
      return null;
    }
    const got = progress.remember(near);
    const chorus = got && progress.hasAccessory("band");
    if (chorus) chord();
    else play(stone.voice);
    hud.toast(chorus ? "Guardian band earned!" : stone.name, stone.line, Math.max(6, voiced(stone.line)), 4);
    effects.burst(centres[near], 0xffc044, progress.data.reduced ? 3 : 24);
    return centres[near];
  }
  // @frame-end
  return { available: !!guardians, heard, frame, listen, route, chord };
}
