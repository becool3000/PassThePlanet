# Turn 2 · Open planet: races, a sky city, a cavern and the stone heads

Completed by [vendatta77](https://github.com/heavenfort77-cpu) in [PR #4](https://github.com/becool3000/PassThePlanet/pull/4). Record the next accepted turn in the pinned issue.

## Open items for Turn 3

- Guardian positions reset on reload. Wren mentions charms but currently sells only wing colours.
- Complete the Turn 3 entry in [CREDITS.md](CREDITS.md) when updating this handoff.
- The [asset credits](CREDITS.md#turn-2-assets) flag the three music tracks for follow-up. The maintainer should confirm redistribution terms with the contributor and record them there.

## What to explore

[Play the current build](https://becool3000.github.io/PassThePlanet/) and check [the pinned rotation](https://github.com/becool3000/PassThePlanet/issues/1). Turns now use forks and reviewed pull requests. Merges publish automatically.

The planet now has a story and three of its peoples. Read [lore/LORE.md](lore/LORE.md) and [lore/GLOSSARY.md](lore/GLOSSARY.md) first: light and darkness collided (the Jamference) and the races were born. Humans, Wingdian, Guardians, Aletians and Molepeople are written; seven races are left open (???), and everything in the lore is open to change by later turns.

- **Wingdian sky city and Sky Race.** Walk to the glowing circle on the headland and a Wingdian carries you up to a cotton-candy city on the clouds. Talk to the villagers (E / Talk), spend plumes at Wren Quill's stall, and race a borrowed pedal glider through three tracks (Breeze, Gale, Storm) with a commentator, a Flight School practice, gap shortcuts and cloud banks. Code: src/sky.ts, src/skyfx.ts, src/audio.ts, src/config.ts.
- **Molepeople cavern and dig.** A cave mouth on the headland leads to a lantern-lit cavern with rock houses, villagers and Mother Ore's stall, and a note-highway dig game set to "The Old Stone Choir" (Easy/Medium/Hard). Code: src/mole.ts, src/dig.ts, src/moleconfig.ts.
- **Guardians.** Three giant stone heads, their bodies buried, creep one head-length per in-game day, but only while nobody is looking. Rarely, one rises in plain sight to break up a quarrel between villagers of different races. Code: src/guardian.ts, src/guardianconfig.ts.

All three are box-and-shape prototypes in one style taken from the explorer; final art and sound are left to the next turn or the owner. Every tuning value sits in a CONFIG block with a comment above it.

Checks (run after `npm run build`): `node checks/static-frame.mjs` (no allocation in per-frame code), `node --experimental-strip-types checks/dig-logic.ts`, `node checks/bot-dig.mjs`, `node checks/bot-guardian.mjs`, `node checks/bot-race.mjs`. The bot runs use a software GPU (counts and correctness, not fps). Physical phones and a real GPU remain unverified.

Possible next turn: give an open race (???) a home, let the Guardians walk the sea floor in Aletian waters, or replace the boxes with real art.
