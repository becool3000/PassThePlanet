import * as T from "three";
import type { Motion } from "./motion";
import drawing from "./solen-face.webp?url&inline";

// Caelumbra's face is drawn, not modelled. One sheet holds eight expressions in
// two rows of four, and the head's shader shows a single cell at a time.
const calm = 0,
  blinking = 1,
  happy = 2,
  startled = 3,
  wincing = 4,
  determined = 5,
  sleeping = 6,
  dizzied = 7;

// The sheet is shared, and geometry checks without a page need no picture.
export const sheet = { value: null as T.Texture | null };
export const faceReady =
  typeof document === "undefined"
    ? Promise.resolve()
    : new T.TextureLoader().loadAsync(drawing).then((art) => {
        art.colorSpace = T.SRGBColorSpace;
        art.anisotropy = 4;
        sheet.value = art;
      });

export function expression() {
  const cell = { value: new T.Vector2() };
  // One iris holds the frost and the other the ember. The opening film lights
  // them, from 0 to 1. Everywhere else they are lit.
  const kindled = { value: 1 };
  // @frame-begin
  function animate(t: number, m: Motion, run: number, spin: number, wave: number, doze: number) {
    const blink = Math.min((t + 1.4) % 3.7, Math.abs((t % 7.4) - 3.94)) < 0.11;
    const hurt = m.impact > 0.5 || m.sting > 0.15 || m.shakeDry > 0.12;
    const fall = !m.grounded && !m.swimming && !m.slam && m.vy < -8.4;
    const excited = m.delight > 0.1 || wave > 0.37;
    const effort =
      m.slam || m.skid > 0 || m.burrow > 0 || m.slash > 0 || m.armed > 0 || m.dash || m.anticipation > 0.69 || run > 0.97;
    const look =
      spin > 0.05 && !m.reduced && run < 0.64
        ? dizzied
        : doze > 0.46
          ? sleeping
          : hurt
            ? wincing
            : fall
              ? startled
              : excited
                ? happy
                : blink
                  ? blinking
                  : effort
                    ? determined
                    : calm;
    cell.value.set(look % 4, look >> 2);
  }
  // @frame-end
  return { sheet, cell, kindled, animate };
}
