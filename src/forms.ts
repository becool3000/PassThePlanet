import type { Form } from "./drip";

// Clockwise from the right, matching the four original shortcuts.
export const wheelOrder: Form[] = ["base", "fire", "rock", "ice", "water", "forest", "air", "star"];
export const shortcuts: Form[] = ["base", "water", "air", "rock", "forest", "fire", "ice", "star"];
export const welcome: Record<Form, string> = {
  base: "Base",
  water: "Water",
  air: "Air",
  rock: "Rock",
  forest: "Forest",
  fire: "Fire",
  ice: "Ice",
  star: "Star",
};
export const formTips = {
  base: "Contextual abilities",
  water: "In deep water, sink or rise",
  air: "Float as you fall",
  rock: "Jump, then strike the ground",
  forest: "Hold Action by a gold bud",
  fire: "Dash with Action · Walk on lava",
  ice: "Hold Action to skate",
  star: "Hold Action near a little sun",
};
export const tint = {
  base: 0xffeab7,
  water: 0x8cf8ff,
  air: 0xe6fdff,
  rock: 0xc58856,
  forest: 0x9ffc64,
  fire: 0xff7749,
  ice: 0x64ddff,
  star: 0xd1a4ff,
};
export const portraits = { base: 0, water: 1, air: 2, rock: 3, forest: 12, fire: 13, ice: 14, star: 15 };
export const mentorPortrait = { water: 4, air: 5, rock: 6, forest: 16, fire: 17, ice: 18, star: 19 };
export function portrait(i: number) {
  return `<span aria-hidden="true" class="portrait" style="background-position:${((i % 4) * 100) / 3}% ${Math.floor(i / 4) * 25}%"></span>`;
}
