# Turn 4 · Caelumbra’s Journey

[SarahDragon](https://github.com/sarahzoolu) built this turn on the [Turn 3 release](https://github.com/becool3000/PassThePlanet/tree/5ad813d). Check the rotation in the Pass The Planet thread in the Jamference Discord before starting another turn. The [public game](https://becool3000.github.io/PassThePlanet/) follows the official main branch. A fork or local build may be ahead of it.

See [development and asset credits](CREDITS.md).

## What changed in Turn 4

- **Caelumbra** replaces Drip as the hero. The backstory, moves, mentors, gems and saves carry over. `src/drip.ts` and the save key `planet.drip.v1` keep their names.
- **The look** is new. Caelumbra is a drawn figure with real arms and legs, eight painted faces, flat colour and an ink line. The same flat light and ink line cover the whole planet, from gloops and animals to houses and gems. Ground and trees are laid in with loose dabs. [DESIGN.md](DESIGN.md) explains how to add to it.
- **The grass** is painted: poppies, buttercups and daisies on Sunrise Headland, and each climate’s own growth over the rest of the planet (`src/wildGrass.ts`). Light graphics hides it.
- **Trees, rocks and lawns** have leafy crowns, tiered evergreens, worn boulders and drawn blades in deeper greens. Buildings and villagers are flat gouache with no shine.
- **A gentle tilt-shift lens** makes the planet look like a miniature. Light graphics leaves it out.
- **The sky** has torn gouache clouds, white by day, amber at dusk and gold over navy at night.
- **Caelumbra’s eyes** are one of frost and one of ember. The last sparks of the opening film light them.
- **A new opening film.** Two dragons, one of ice and one of flame, breathe a sun into being and wind themselves into the planet. Their last breath falls to the headland and becomes Caelumbra. The narration in `public/voice/genesis_01.mp3` to `genesis_11.mp3` is one file for each line. If you record it again, the film fits itself to the new lengths.
- **The Hollow wakes.** Play begins as usual, then the ground shakes, harder and closer together each time. Every tremor throws Caelumbra to her hands and knees. The land she is in loses its colour. The camera climbs until one land fills the page and stops over each of the eight in turn: its colour drains, it tears free and it rises, shaking. Then it holds in high orbit over the dark world, then falls back to Caelumbra, face down in the ash. She gets up and the fight begins.
- **The planet comes apart.** As each rift opens, its land breaks away along ragged borders and floats outward, with bare rock beneath it, the sea falling off its edges and the dark where the heart was showing through the gaps.
- **An empty world.** Every place belongs to the land of one rift. While that rift is open the land has no colour, people, animals, gems or quests.
- **The planet comes back together.** Closing a rift brings Caelumbra to her knees. She stays on her land while the camera lifts high over it and keeps it in the middle of the page. The land sinks home, joins the ones already mended, and its colour and people return. Then the camera drops back to play.
- **Bridges of light.** Each mended land gives a thread of light for every task done in it. When it has given them all, Queen Nymara comes to its edge and raises the bridge to the next land, in a scene with its own title. Her lines are spoken aloud. The headland needs three tasks. Every other land needs three and its lost belonging returned to its owner. A card on the screen shows the threads and the next task, and the arrow leads to it. Whoever falls off is set back on the edge.
- **Voices.** Everyone in the story speaks aloud: Queen Nymara, the Headland Guardian, the Hollow, all seven mentors, the other two stone heads and the people of Aletia, the Wingdian city and Lamp Square. Caelumbra never speaks. The recordings are in `public/voice/` and are listed in `src/spoken.ts`.
- **Nine of the twelve peoples** have names. This turn adds the Rootwardens, Kilnborn, Rimefolk and Lampwings, the peoples of Mossbell, Saffra, Skell and Orra. The Journal’s stories page lists each one once Caelumbra has learned from it. The last three are only rumours, **left for the next players to tell**. See [the story](lore/LORE.md).
- **Eight rifts**, one for the headland and one for each mentor’s country, are closed in one order: Sunrise Headland, Copper Bluffs, Cinder Caldera, Three Bells, Mirrorfrost Sound, Starfall Basin, Bramblebell Wood and Kite Highlands. Flight comes last, so nobody can fly to a land that is still closed. Each earns a shard of the planet’s heart. Thorns hold some hearts out of reach, some hearts circle the rift and some send out waves to jump. The Hollow fears one form in each land, and that form strikes twice as hard there.
- **Black gloops** only live at the rifts and in the core. None wander the planet any more.
- **The core.** A ring of eight tall stones stands on the bare hill above the bay from the start. Each rift that closes lights the rune on one of them. With eight shards and the last land’s tasks done, the pool inside the ring becomes the way down. Under the planet Caelumbra meets an echo of herself, then a giant, and then an empty place that no blade can touch. It wants all eight shards, carried to it one at a time in any order. A mentor whose belonging was returned speaks when their land’s shard is picked up. The ending puts the whole planet in flower.
- **Lost and found.** Each far rift gives back something a mentor lost. Take it home. Every second return adds a heart, up to six. The Journal’s World page lists open rifts, shards and anything Caelumbra is carrying.
- **Walking and running** are new. Her feet plant, her hips and arms answer them, and her dress and hair stream behind (`src/gait.ts`, `src/flow.ts`).
- **On the water** Caelumbra swims a front crawl and treads water at rest.
- **Start from the beginning** on the title screen clears the journey on that device after asking first. Settings stay.
- **Solid scenery.** Walls, rocks, crates, pipes, pillars and tree trunks across the planet now stop Caelumbra and hold her up. They are measured from their own models (`src/solids.ts`).
- **The title screen** is live. Caelumbra stands on a knoll at the edge of the headland with the wind in her dress and hair, looks about and looks back at the player (`src/vista.ts`).
- **The last flight.** Back on the surface, the lens leaves Caelumbra by the ring and travels once round the planet along the road of the story. It circles the Headland Guardian, Mica, Saffra, the three bells, Skell, Orra, Mossbell, Zephyr and Queen Nymara, who wave and say goodbye, then comes home and gives back control before the names roll. It lasts about three and a half minutes, and pressing Jump twice skips it. With Reduce motion the goodbyes are heard by the ring instead (`src/farewell.ts`).
- **The way to the ending never closes.** If the last thread of light is given in the sky city and the game is closed there, the way down opens on the next visit. Leaving the core by the Journal after the last embrace still leads to the last flight, and whoever closed the game before the goodbyes hears them the next time they climb out of the core. Chapter 4 in the save means that the story has been seen to its end.
- **A guide to every puzzle**, with the road through the story, the rifts and the core, is in [lore/PUZZLES.md](lore/PUZZLES.md). Update it when a puzzle changes.
- **Music** plays on the title, through the opening film and in every land, with pieces for night, the caves, the cloud city, drained ground, rift battles, a land coming home and a bridge opening (`src/score.ts`). The Journal has its own Music setting beside Sound.
- **The Wayfinder Blade** has a three-stroke combo on F, left click while the mouse is locked, RB or the Blade touch button. RB no longer runs. RT still does.
- **Story and interface text** now describe Caelumbra as a spark of Jamference. See [the story](lore/LORE.md).

### Look at these first

Start a new game and play. The first tremor comes after about four seconds, the colour goes after about nineteen and the flight begins a few seconds later. Press Jump twice to skip it. Try Reduce motion as well, which fades through the dark instead of flying. Then follow the arrow, clear three waves and strike the dark heart. Try running away in the middle, losing all three hearts and reloading before and after the rift closes. An earlier save starts the story too, because it has no chapter yet. Its finds are kept, but each land has to be won back before its people return.

`?waking` plays the opening on a fresh planet and saves nothing. `?core` stands beside the way down, and `?core=1` to `?core=6` start at the echo, the giant, the shards, the last moment, the planet in flower and the last flight. They save nothing either.

Add `?bridge=1` to the address, up to `?bridge=7`, to see a bridge raised. Add `?rift=2`, up to `?rift=8`, to start beside any rift with the earlier ones closed and every form learned. Nothing is saved in that mode. The numbers follow the order above, so `?rift=2` starts in Copper Bluffs with the bridge from the headland already built. Try walking over a bridge, jumping off it, and swimming or running at the edge of a land that is still closed.

1. Walk the headland by day, then stay for night. The clouds, foam and grass should darken with the sky.
2. Try all eight forms. Check the dress, hat band and hem, the blade gem and the crest in each. Swim under water in all of them.
3. Run, jump, fall, dive, roll and stand still long enough to nap. Watch the dress and hair follow the wind and the turns. Look for a knee through the skirt or an elbow bending the wrong way.
4. Ride the glider, a kite and the dig. The hands should stay near the grips.
5. Wear the crown, Guardian band, wing pins and lantern. They have been moved to suit the new figure.
6. Continue an earlier save and check that its finds, forms and keepsakes are all there.

### Updated artwork

The Journal portraits and icon (`public/solen.png`) show Caelumbra. The title uses the live model. After changing the hero model, run `node checks/render-portraits.mjs` to refresh the portraits.

## First play

On the title screen, choose New game. An existing save offers Continue and Replay intro. Neither clears the collection. **Start from the beginning** does, after asking. The opening lasts about 81 seconds and loads after the title. Test Skip, Escape and gamepad B in space, on the headland and while Caelumbra gets up, then again with Reduce motion. The title settings and Journal share volume, reduced motion and graphics preferences. Press the arrows or use the D-pad to navigate and confirm with Enter or A. Use `?play` for direct gameplay tests. Check the portrait illustration by rotating the device.

Start in a fresh profile. Press M or Start for the Planet Journal. The World page has twelve outdoor destinations plus two villages. Pick a name or a dot on the globe. Close the book to follow the arrow. There’s no required first region.

- **Queen Nymara** waits at the water’s edge. Follow the blue gems, accept Ocean’s Blessing, then hold C or B to dive. Find the striped fish, three hoops, moon clam, wreck and abyss. Take all five Royal Pearls to the palace.
- **Zephyr Quill** waits near the first cloud house after the ride from Kite Highlands. Hold Jump in a rising current, ease off Run and glide onto a pink rooftop. Look for the stars from above. Talk to Wren, try Flight School and race Breeze, Gale and Storm.
- **Mica** waits in the cavern beyond Copper Bluffs. Learn to slam the cracked ground back on the headland. Cross the plank bridges beneath the train. Try Mother Ore’s stall and the rhythm dig before leaving Lamp Square.
- **Mossbell** lives in Bramblebell Wood. Hold Action near a golden bud, release on the way up, then try a mushroom bounce. Look above the treetop houses.
- **Saffra** teaches Cinder Dash beside the caldera. Watch the lava rise and fall. Cross once in Fire, then in another form. Try the steam route.
- **Skell** gives skating lessons at Mirrorfrost Sound. Hold Action on the water. Try turning early through the arches, then look for the lighthouse.
- **Orra** shows Caelumbra how to Orbit in Starfall Basin. Catch a little sun and release on the upswing. Try the telescope once you have the four great relics and all four beacons.

Caelumbra has three hearts. Swing the blade, stomp or roll through black gloops. The first lesson from each mentor is free. Use Tab or LT for the eight-way wheel. Hold, aim and release, or tap and confirm. Arrow keys and the D-pad still select Air, Rock, Water and Base directly. Base changes with the action. Try changing form on the way down from a jump.

There are 821 loose gems and 73 secrets worth 5,000 in total. The four beacon islands share the Far Shores badge, giving eleven regional badges. All 24 lessons and routes together cost 273. Each gem cut has a trail reward. At three quarters of a destination’s loose gems, use **World → Track next gem**. The arrow should stop at the last loose gem in that place. Completing all its secrets as well earns a gold check. **Treasure** retains the combined Far Shores compass. At 250 lifetime value try a return trip to a mentor you’ve learned from or a beacon you’ve lit. At 500 try the Light Bridge above the bay.

The [README](README.md) lists each biome and the controls. [DESIGN.md](DESIGN.md) has the code map. See [the story](lore/LORE.md) and [glossary](lore/GLOSSARY.md) before expanding any of the open peoples.

### Take the long way around

1. Follow the buoys to the four beacon islands. Try the teacup climb, the musical pedals, the sprint through the wind gates and the two clock faces. Leave in the middle of each and come back. Some challenges reset a single attempt. Earned rewards should stay earned.
2. Pick a direction between two main trails. Look for a second line of blue gems. Each of the twelve biomes has its own puzzle off the main road. Try the submerged whale bones in Aletian Waters and the little ship at Whistler’s Rest. The local field notes give clues.
3. Choose Kite Highlands in the Journal, then **Nearest pennant** in its field notes. Approach the red pennant from the side and watch the wind rise. With a missing heart, look for a heart over a ripe berry bush at The Long Picnic. Collect it, take damage again and check that the same bush waits 33 seconds before it can heal you again. The heart and musical notes should stay visible with Light graphics. Reduce Motion should keep them still.
4. Look for a gem in a huge flower. Invite a friend for free on **Treasure → Wild friends**. Try switching animals or leaving one at home. Meet the family at all three flowers for a gold star.
5. With 250 gems in the wallet and at least one sighting, look at that biome on **World**. Cancel a pass purchase, then confirm it. Fly from a discovered flower. Lean left and right, brake with Action and boost with Run. Follow a pink flower or gold star down with C or B. Jump from the kite to carry speed. Ride again and stay aboard to return to where you started. The same pass works for all three flowers.
6. Try a companion and a flight with reduced motion. Open the Journal during a ride, release the stick, close with B and check that Caelumbra is still aboard. Return home from a second flight and check that the kite and sign disappear.

### Revisit the old routes

1. On **World**, try the village game guides. Wren and Mother Ore keep the original inventories and currencies. Finish a race and a full dig, then wear the wing pins and glow lantern from **Treasure**. Reload with a prior Turn 2 time or dig depth and check both awards.
2. At the dig face, look for Caelumbra and the lead digger on opposite sides of the tracks. Try the two hit circles on a small phone, then rotate it. Play through carts, waiters and Brew. Each practice stage and the scored song should start with a fresh score and clear the previous hit message. In the races, cross the final ring with a boost and check the result remains readable.
3. Listen to each gem on **Treasure**. Sprint through a trail of the same colour to hear the rising strikes. Check reduced motion and mute.
4. Learn Tremor from Mica. Follow the Guardian guides from **World**. Send a Rock pulse near each head. Their memories and the three-note reply are on **Stories**. The Guardian band is in **Treasure**. These memories are separate from the 894 finds.

### Check the three seals

Open **World → The three seals** early or examine the closed temple door on the trench floor. Choose a seal for directions. Visit the Wingdian flags, Molepeople drum and underwater current in any order. The [README](README.md) describes each solution. Try three specific interruptions.

1. Touch down after the second winged ring. Check that the run resets and shows a route back to the flags. The blue return circle stays clear of the course.
2. Stand on the Choir Stone with sound muted. Send a Tremor. Jump at the cue, then Ground Pound into the lit part of the bar. Miss twice to widen it. Pause in the Journal and come back. The beat clock should have stopped and prior notes should still be lit.
3. Claim one reward and reload. A seal lights when you take the associated treasure. Earlier finds and seals from existing saves count. At the door, all three lights open the entrance.

Try marking the giant footprint by the first Guardian too. Keep the mark in view and check that nothing moves, then let the whole flag leave the frame for a second. Go back to see what landed.

### Check the return routes

- Start at the first gold hoop in the shallows and look east for the striped coral. Swim slowly against it, then Tidal Dash. Release the stick and hold Jump to reach the skylight. Steer toward the flag. In Base, the Water and Air forms should take turns during one held jump. Also try launching straight from the water beside the shelf.
- Examine the north rim star chart to track a missing light. Watch the chart fill in any order. In a separate save, wake the underwater statue before visiting the sky city. Follow its eyes and take the chest from the carved foot. Both mysteries should be solvable.
- Break a pot and a crate on the eastern route. Return after a reload. Each vessel follows one gem, so the vessel and the gem should both be gone. Try this again with reduced motion.
- Walk away from a Guardian, turn the camera and let it move. Hide the tab and reload. Its most recent ground position should return. In a test profile, an invalid entry in `planet.guardians.v1` should restore the starting position for that head alone.

## Reproduce the checks

Use Node.js 24. Install with `npm ci`. Use `npm run dev` to play, `npm run build` to type-check and build, then `npm run preview` for the production bundle. Keep Vite asset URLs relative so a project page serves correctly.

Run these from the repository root. The fixed-step and geometry checks use the development dependencies only.

```sh
node checks/static-frame.mjs
node --experimental-strip-types checks/dig-logic.ts
node --experimental-strip-types checks/dig-beat.mjs
node checks/field-games.mjs
node checks/cove.mjs
node checks/guardian-paths.mjs
node checks/motion.mjs
node checks/poses.mjs
node checks/elements.mjs
node checks/chase.mjs
node checks/terrain.mjs
node checks/habitats.mjs
node checks/footing.mjs
node checks/outcrops.mjs
node checks/sea-life.mjs
node checks/wildlife.mjs
node checks/flights.mjs
node checks/field-records.mjs
node checks/field-audio.mjs
node checks/progress.mjs
node checks/gloops.mjs
node checks/chimes.mjs
```

The browser checks expect an external Playwright installation and its Chromium browser. A temporary installation keeps the project's dependencies unchanged. For example, on a POSIX shell with the required browser system libraries installed, run the following.

```sh
tools_dir="$(mktemp -d)"
npm install --prefix "$tools_dir" playwright
"$tools_dir/node_modules/.bin/playwright" install chromium
export NODE_PATH="$tools_dir/node_modules"
node checks/opening.mjs
node checks/input.mjs
node checks/bot-drip.mjs
node checks/bot-guardian.mjs
node checks/bot-dig.mjs
node checks/bot-race.mjs
```

Run the browser suites one at a time and leave the production build in place until they exit. A software GPU can take a long time to run the races. These five accept `CHROMIUM_PATH` for a local browser. `checks/preview.mjs` starts and closes Vite for the production suites. Set `PTP_DIST` if you built to a custom directory. The race comparisons fly each path in its own page and sample the pedal after one second on the race clock. This keeps the first bend out of the spin-up measurement. `checks/input.mjs` uses the production build. `checks/bot-drip.mjs` starts a private Vite server with a fixed clock, exercises all six orders of meeting Nymara, Zephyr and Mica and plays a fresh save through to completion. Pass `--expedition --trace` to run just the full route with a detailed log. The driver in `checks/expedition.mjs` and `checks/tour.mjs` uses stick and button input. It reads positions for steering and never awards itself gems. The full route stops at `trail-copper-0`: from the copper return point the pilot steers into a building and onto the miners’ lift. The ground there is open to a player, so this is a fault in its steering.

### Optional one-file playtest

After `npm run build`, run `node tools/standalone.mjs` to create `dist/Play-Drip.html`. Run `node checks/standalone.mjs` with the same Playwright setup to verify that the export boots offline, responds to input and survives a reload. Each command also accepts an explicit HTML output or test path. This export includes the existing recorded music and the licenses for the bundled code. Keep it for local playtesting pending the rights check below. Leave it out of the Pages build.

Use a WebGL 2 browser. If the browser blocks opening local files, serve the directory on localhost. The browser treats file URLs and localhost as separate places to store progress. Export a backup before switching between them.

## Carry forward

- Verify on physical phones, controllers and GPUs. Emulated touch, a scripted standard gamepad and software WebGL check behaviour only. A browser may require a click to reconnect mouse capture or enable sound.
- Progress is per browser and origin. With storage blocked the game stays playable in memory. Save an adventure from Journal → Settings before closing the tab. Try combining a backup in another profile. Confirm the new gem balance and check that the local control settings, race and dig records are unchanged.
- Wren’s four wing sets include matching gem charms. Check that an earlier purchase still grants both, that equipping is free and that buying another set costs plumes. Keep approved dialogue in sync with `lore/villager_lines.json`.
- [The three Turn 2 tracks](CREDITS.md#turn-2-assets) still need confirmation of public redistribution rights from the original contributor. The music added in Turn 4 was written for this project.
- Keep the fork and review workflow in [CONTRIBUTING.md](CONTRIBUTING.md). Only a successful official main push publishes to Pages.
