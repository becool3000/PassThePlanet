# Current design

## One planet

The sea has radius `R = 282` metres and covers about 100 hectares. In `src/world.ts`, pass a **normalized** direction to `height` for metres above sea level. Use `place` to face local +Y outward. Surface positions are directions times `R + altitude`. Use `direction(x,z)` for metres in the headland chart, `deckPoint` for local sky or cavern coordinates and `routeDistance` for a guide that works on the far side of the sphere.

Seeded simplex noise shapes the planet. The headland lies near +Y. Two basins hold the Aletian city and trench. Four distant camps have locally level ground. `src/terrain.ts` builds indexed patches with extra detail around the headland, coasts and camps. Both neighbours must split their shared edge the same way. The analytic height drives gameplay. `shelfFloor` adds one-way platforms at the bay. Their models and collision planes share coordinates.

## Twelve biomes on one surface

Every unit direction gets one climate. `climateAt` chooses the closest district on the sphere with a coastal adjustment around the original inlet. Colour, fog, light and the underwater palette blend across the boundary. A destination keeps its own identity and puzzle state while the player crosses it.

- The World page has 14 destinations. The twelve climates share the surface. Wingdian Heights and Lamp Square use their own walking rules. Progress has eleven region counters because the four beacon islands share Far Shores. The local compass follows one `Place` at a time. The aggregate Far Shores compass follows its `Region`. Both use the same gem IDs, so a change of guide never changes the collection. `tally` derives check marks from the current finds, independent of any badge earned in an earlier build.
- Districts, fairgrounds and hidden clearings share tangent frames. Use `chartDirection` or `fieldPoint` away from home. The headland chart cannot describe the far hemisphere. Protect the dimensions and order of existing sites. Moving a centre changes terrain, sky colour, routes and any prize whose position comes from a local chart.
- Each named place has a primary activity, a route past its landmarks and a tip in `src/itinerary.ts`. The twelve climates each have one more puzzle beyond the main crossings and three animal sites. The cards in the Journal read the live list of prizes. Stable IDs also preserve earlier discoveries when paths move.
- `src/habitats.ts` instances the hilltop shapes between settlements. `src/outcrops.ts` uses the same transforms to build their collision shapes, jumping surfaces and little suns. Share the generated landscape between the two. The red caps, flat copper drums and flared basalt chimneys are playable from their tops. The underwater columns beneath rocky islands stop at the seabed. Keep water lilies and ice floes open below.
- `src/wildfx.ts` draws a single batch of signals at the actual ledges, coral fans and sun anchors. The visibility radius is 32 metres. Each local guide in the Journal uses `wildTrails.nearest` to pick the closest suitable landing or swing at the time of selection. It uses spherical distance with elevation and skips exhausted berries, coral fans and ice. Light graphics retain the notes and healing signs. Reduce Motion freezes drift while the simulation still tracks berries, coral and ice on their own timers. Use `node checks/outcrops.mjs` after changing the shapes or placement to check those timers and the batch size.
- `Vicinity` caches nearby colliders while moving short distances. Rebuild the local list when the viewing direction changes beyond the margin. The broad phase uses the maximum feature radius and must tolerate dashes and intercontinental travel. Test both ends of a warp on consecutive steps.

## The painted look

`src/main.ts` sets ACES tone mapping at 1.08 exposure and a 2048 shadow map. Keep `PCFShadowMap`, since `PCFSoftShadowMap` ignores `shadow.radius`. The sky dome skips tone mapping because Three.js applies fog after it. The horizon and the fog must stay the same colour.

- `src/world.ts` paints the ground, sea and foreground clouds by extending the built-in materials. `src/skylight.ts` holds the sky, haze and sunlight palette for each climate. `src/orchard.ts` shades the canopies.
- Light added inside a shader ignores the sun. Scale it by the `daylight` uniform, which follows `day` from the frame loop, or it will glow at night.
- `src/meadowGrass.ts` plants up to 9,600 crossed cards within 62 metres of the start: grass, leafy sprigs, coral poppies, buttercups and daisies. They share the painted sheet `src/meadow-cards.webp` and one draw. They have no collision and never affect play. Light graphics hides them and Reduce Motion stops the wind.
- Seat every tuft with `rootTuft` in `src/world.ts`. The ground is drawn in triangles up to three metres wide that cut under the crests, so a tuft set at `height()` hangs in the air there. It also leans the foot of the tuft along the slope.
- `src/wildGrass.ts` carries the same cards over the rest of the planet. It plants patches of about fourteen metres ahead of Caelumbra and lifts them behind, in one draw, and a patch always grows back the same way. `countries` sets how thickly each climate grows, its height, tint and flowers. Worn paths, people, trunks, walls, the crater and the rift grounds stay clear.
- Clouds have torn edges and three flat washes: white over blue by day, amber at dusk and lamplit gold over navy at night. The distant ones are in the sky shader and the near ones in `cloudMat`, both in `src/world.ts`. Keep their colours in step. The sky noise hashes whole numbers: a `sin` hash loses precision here and cuts straight lines through the clouds.
- A tilted lens softens the top and bottom of the finished picture and keeps a band around Caelumbra sharp (`src/ink.ts`). `softest` sets its strength. The opening film, Light graphics and all interface text stay sharp.
- Lawns are deep green washes with single blades drawn over them by `blades` in `src/world.ts`. Sand, snow, clay and paths stay plain.
- Round trees are built from the `crown` part in `src/models.ts`, a mass of leaves that breaks both its outline and the edge of its shade.
- Everything baked in the `paint` style wears loose washes, a broken edge to its shade and no shine. `rock` and `stone` are worn boulders that keep the twelve faces the scenery was built on. Evergreens in `src/orchard.ts` have pointed boughs in tiers.
- Clay and cinders are dragged with a dry brush and crack. The cracks of the caldera glow.
- Give villagers and creatures `outlined` from `src/models.ts`, so their ink dissolves with them in front of the lens. `inked` alone is for Caelumbra, who never dissolves.

## Flat colour, ink and gouache

Figures and scenery are painted in two ways. Caelumbra, the people, animals, gloops, buildings and props are flat colour with one hard-edged shadow and a fine dark line. On the land, sun and shade are two planes that meet along loose dabs of paint, and only the brow of a hill takes a line.

- **Light.** `src/cel.ts` adds one step to the end of Three’s Lambert and Phong lighting, so every lit material in the game gets the same two flat planes and no gloss. New materials need nothing extra. A shader can read `celSun`, `celLit` and `celGrey` to paint its own planes, as the ground and trees do.
- **Ink.** `src/ink.ts` draws the world into a frame that keeps its depth, then inks outlines and sharp folds in a second pass. The HUD is not touched. Lines fade with distance and fog. The alpha a solid surface writes sets its line: 1 is outlines and folds, 0.5 is outlines only (the ground) and 0 is none (the meadow plants, and anything dissolving in front of the camera). Transparent materials that skip the depth buffer get no line.
- **Caelumbra’s own line.** `inked(mesh)` wraps a figure in a line that also works in portraits. The ink pass leaves Caelumbra alone.
- Always draw through `ink.render`. Light graphics keeps the line but drops its smoothing. `dabGLSL` lays the brush dabs for ground and leaves. Shade leans to mauve or teal, never grey.
- Caelumbra has one iris of frost and one of ember, drawn on `src/solen-face.webp`. The opening film lights them with `drip.kindle`, from 0 (both brown) to 1. Leave it at 1 everywhere else.
- Caelumbra’s eight forms are dyes. Add or change one in `wardrobe` in `src/drip.ts`. Materials named `tunic`, `scarf` and `trim` in the model take the dye.
- Caelumbra walks and runs from the feet up. `src/gait.ts` plants each foot, and the knees, hips, chest and arms follow. `src/flow.ts` moves the dress and hair with the wind and her speed, and keeps the cloth behind her hands and off her legs. `drip.gaze(yaw, pitch, weight)` turns her head on top of any pose.
- Caelumbra has real joints. The animation moves the hands and feet, then `settle()` bends the elbows and knees to reach them and pulls back anything too far away. Lengths are in `shoulder` and `hip`. Crown, crests, band and lantern sit in `headwear`, wing pins in `backwear`.

## Caelumbra and the camera

Caelumbra replaced Drip in Turn 4. The file `src/drip.ts`, `createDrip` and the save key `planet.drip.v1` keep their names so existing saves and checks still work. Shared paint materials dissolve when they sit between the camera and the hero. Call `keepSolid` from `src/models.ts` on anything new that Caelumbra wears.

`src/main.ts` owns the browser, renderer and fixed 60 Hz simulation. The actor travels along the tangent plane. Caelumbra’s squash, scarf, ponytail, head and hands move independently inside the actor so the sky glider and hit tests stay stable. `src/motion.ts` advances tangent velocity in `begin`. The active village or Guardians may constrain the position. Resolve the new floor and radial velocity in `finish`.

- Walking tops out at 5.45 m/s and sprinting at 11 m/s. A regular jump starts at 9.65 m/s. Gravity eases at the apex and increases on descent. Releasing early cuts the rise. A fresh jump press can arrive 140 ms before landing or about 105 ms after leaving a ledge.
- The previous impact charges a short rebound window. A held button alone never repeats a jump. Manual form selection survives a warp. The current material can change temporarily during an ability. Switching does not refill an airborne move.
- At sea, `Motion.seaFloor` chooses between the seabed, a floating depth of 0.87 metres and the surface for Water Walking. Sink takes priority over Run. A spout retains its upward momentum as it clears the surface. Release Jump before launching the next one.
- Render between fixed steps except during a warp or authored ride. `src/chase.ts` measures clearance from Caelumbra’s chest and raises the camera when a bank would obscure the player. Keep sight lines open through foreground props with `clearView` in `src/models.ts`.
- The six-minute day drives lighting and clam behaviour. Waiting for the moon advances the light only. Guardian, dig and race clocks run independently.

## What is solid

`Obstacles.add` in `src/world.ts` places a round post by hand. Use it for trunks and towers that need an exact shape. Everything else that stands on the ground and never moves is measured by `src/solids.ts` as the world loads. It cuts the model into half-metre columns, turns each into a post with its true top, and fills in the insides of houses so nobody drops through a roof.

- Anything baked by `Art` in `src/fieldPaint.ts` is included. For a model built elsewhere, call `hard(group, mesh)` from `src/models.ts`. Leave out anything that moves.
- Leaves, plumes, sprigs, buds, blooms, small beads, rings, bands, cords and lights are soft. So is anything lower than half a metre.
- Room is kept round every gem, secret, mentor, villager and activity. Add new activities to `clear`.
- The wall under a perch stops short of its lip, because `src/fieldwork.ts` catches feet on a perch by its own rules.

## The title

`src/vista.ts` stages the title in the real world. It stands Caelumbra on `knoll` (`src/world.ts`), lifts the other lands, hides the cloud city, sets a low evening sun and moves the camera. `close()` puts everything back before the film or play begins. The wind of the headland blows across the view there, so her dress and hair stream to one side. Wide pages keep the left for the logo and menu, and tall pages put her in the middle. `drip.gaze` turns her head.

## The opening film

`src/genesis.ts` plays the opening as a function of one story clock, which stretches to fit the length of each narration clip. `src/genesisPaint.ts` holds its shaders. The dragons are one straight model bent along a flight path. The film borrows Caelumbra, the camera and the lights, and gives them back as they were whenever it ends.

## The story and the blade

`src/story.ts` owns the chapters, captions, tremors and rift fights. `src/hollow.ts` holds the data. Each entry in `sites` is a rift with a place, a radius, waves of guards, closing lines and up to three twists: `thorns`, `surge` and `drift`. The rifts are closed in the order set by `order` in `src/faults.ts`. `beats` follows the number of shards. `chapter` and `rifts` in the save record how far the story has gone and which rifts are closed. The story is off when the page runs a scripted pilot or a changed speed. Captions never take the controls. Only the flight in `src/cataclysm.ts` and the falls into and out of the core do.

- `src/faults.ts` says which land every place belongs to, where the borders tear and how far each land floats. The same sums run in JavaScript and in the shaders. Every rule of the game keeps the coordinates of the whole planet: only the drawing moves. Each land is raised by its own lift, less `poise`, the lift of the ground the hero stands on. `setAdrift` teaches every material to do this. Mark a material `userData.still` if it should be drawn where it is, as the hero is. If a shader places its instances from an attribute of its own, name that attribute in `userData.seat`.
- `src/underside.ts` builds the rock below each land, the falls at its edges and the dark inside. `src/crossings.ts` draws the bridges, holds up whoever walks on them, turns back anyone who runs at a closed land and catches those who fall. `crossing()` in `src/world.ts` picks each bridge’s place on dry, level ground.
- `Progress.tasks`, `spans`, `open` and `frontier` in `src/progress.ts` work out the road from what the save already holds, so older saves need nothing new. `src/tasks.ts` is the card on the screen.
- `src/blight.ts` colours each land from its rift outward and holds eight wounds in one shared uniform. The w of each is how far its land has colour, in metres. The ground, sea, sky, grass and every `clearView` material fade beyond it. Ash keeps a mauve cast. `emptied(pos)` is the same measure for game rules: people, animals, gems, gates and quests all ask it.
- `src/spoken.ts` finds the recording for a line by its words, so a changed line falls silent until it is recorded again. Captions stay up for as long as the voice.
- `src/weaving.ts` is the scene in which Queen Nymara raises a bridge. The story starts it once Caelumbra is on the ground and nobody is speaking. `regent()` in `src/locals.ts` is the Queen with hands that move, and `weave(k)` in `src/crossings.ts` lights the bridge as far as `k`.
- `src/farewell.ts` is the last flight. `plan()` lays the whole way out once, as a circle round each stop and the shortest line between them, picks the side with the clearest view past the obstacle posts and rounds off the corners. Grass, people, sound and shadows gather round the player’s place, so `step()` sends that place along under the lens, while `stand()` keeps Caelumbra drawn by the ring. The sun travels with it. `parade()` in `src/locals.ts` makes everybody face the lens and wave, and brings Mica and Zephyr out onto the ground. The words are `flowering` in `src/hollow.ts`, in the order of the stops.
- `src/cataclysm.ts` is the flight round the planet as it breaks, and the shorter one to orbit each time a land comes home. It borrows the camera after the ordinary one has been placed, starts from that view and ends on it. `src/main.ts` holds the simulation still, lengthens the lens and thins the fog while it runs. The tilt-shift blur is off while the lens is in the sky. `landHeart` in `src/blight.ts` is the middle of each land, which is what the lens looks at. The tremors before it call `motion.topple(seconds)`, which holds the controls and drives the kneeling pose in `src/drip.ts`.
- `src/core.ts` runs the last part of the story and `src/coreArt.ts` builds the place, a hundred metres under the ring of stones. `summit` in `src/world.ts` is the levelled hilltop the ring stands on, and `gateway()` in `src/coreArt.ts` lights its runes and opens its pool. `src/bloom.ts` puts the planet in flower.
- `riftGrounds` in `src/world.ts` levels the seven far sites and keeps trees and rocks off all eight.
- `src/thorns.ts` grows the thorns and ties the heart to them. `src/surge.ts` rolls the waves over the ground and tells the story when one catches Caelumbra.
- `src/errands.ts` handles the lost belongings. `pocket` and `gifts` in the save record which are carried and which are home, and `progress.maxHearts` follows from them.
- `src/rift.ts` draws the cracks and the heart. One set moves to the nearest open rift. `src/pillars.ts` stands a light over every open rift.
- `src/blade.ts` times the strokes and draws the trail. `bladeAngle` in `src/motion.ts` drives both the trail and the hero’s hands. `src/sword.ts` loads the held model.
- `src/gloops.ts` keeps eight hidden guards for the rifts and the core. There are no others. They have a size and a number of blows, and spend a moment reeling after each one.

## Routes and rides

A mentor’s free lesson unlocks that form. The four original D-pad choices are direct. The four diagonals on the paused wheel give Forest, Fire, Ice and Star. Base keeps contextual movement. The selected form and the temporary material are separate. Tethers track a world-space anchor and a hand target. Releasing carries the current tangent velocity.

Collecting a flower gem unlocks the corresponding animal in Treasure. Its optional sky pass costs 250 gems once per biome. Any discovered flower in that biome is a departure point. The flight follows a closed curve through the three flower sites, the hidden landmark and extra bends chosen for each view. `scenicLoop` rounds turns, measures distance again, samples crest clearance ahead and behind and raises the forest section above the canopy. The camera turns separately. At cruising speed the kite eases over each stop. The view tips down unless the player is looking around or has reduced motion on. Keep the takeoff and descent over clear ground.

While riding, `SkyRide.step` owns the player position and velocity. Existing input still opens the wheel or Journal. The level art, daylight, wildlife and camera keep updating. Skip ordinary pickups and puzzle checks until Caelumbra leaves the board. Jump carries a share of forward speed. Drop releases vertically. Both give control back to the usual movement code on the following step.

## Adding a discovery

1. Give the pickup or secret a stable ID in `src/atlas.ts`. The ID is the save key. Keep existing IDs and append to a trail without reordering its old indices. Choose a home region and gem tier, then add a clue from a recognisable landmark.
2. For a new kind of puzzle, update the requirement, hint and interaction in `src/adventure.ts`, the on-site marker in `src/treasure.ts` or `src/routes.ts` and the controller route in `checks/expedition.mjs`.
3. Test the approach in the intended form and from the wrong side. Check the camera, landing surface, day and night views and the nearest interaction. Make sure a new ability is affordable before its own rewards. Keep travel home free.

`src/progress.ts` derives lifetime value, balances and regional totals from IDs. The browser save `planet.drip.v1` contains collected IDs, lessons, sky passes, visits, earned badges, puzzle bits, cosmetic choices and settings. Hearts, position, temporary boosts and timed challenges reset. An existing badge survives later additions. Completion counts the current contents of the atlas. Older turns’ records, plumes and purchases keep their own keys.

The Journal can export the adventure to JSON. `src/backup.ts` handles local file selection and confirmation. `Progress.review` checks the IDs against the atlas and totals the combined collection before committing. If the two saves spent the same gems on different upgrades, the player may need to collect more gems first. Keep device preferences and equipped cosmetics local.

## Joining the earlier turns

`src/activities.ts` reads Wingdian times, school progress, open tracks, wing colour, plumes, Molepeople depths and ore through the original activities’ record accessors. The Journal uses the same gate, stall and dig coordinates as the games. The activity controls the HUD until it hands back movement. A completed race or full dig can award a keepsake once, including on first load with a Turn 2 record. Shop inventories and currencies stay in their original saves.

`src/glider.ts` attaches the canopy and pedals to the actor while `src/gear.ts` animates the tools and keepsakes. Wren’s four sets reuse the saved wing colour index. `src/charm.ts` fits each set with a matching pendant and plays the cut’s chime through the stall. It awards no extra gems. The pedal angle drives Caelumbra’s feet in `src/drip.ts`. The dig camera stages Caelumbra opposite the original lead digger. The world position for gameplay still uses the original dig spot. `src/games.css` styles these screens.

`src/memories.ts` reads a copy of each Guardian’s last drawn centre. The guide follows that centre. Tremor checks for a head within seven metres and records its bit. The last memory makes the Guardian band available. Memories combine across backups and never count toward the regional gem totals. Movement, visibility and peacekeeping remain in `src/guardian.ts`. The path planner checks the clearings in `src/atlas.ts` on each step. On page hide or leaving the tab, ordinary sessions store positions and headings in `planet.guardians.v1`. Restore requires unit directions, tangent headings and walkable ground. Interrupted quarrels and elapsed days stay in that session.

### Three seals and a footprint

`src/trials.ts` advances the puzzles with the exploration clock. `src/fieldGames.ts` connects them to the player, cues and rewards. `src/trialModels.ts` builds the landmarks. The race gates, practice mode, digging lanes and shop purchases keep their own rules. Once a trial is solved, the player can look around before taking its reward. The Journal can guide them to any remaining trial.

- **Sky.** Air Caelumbra flies through the three winged rings in order. Wind Dash has to be used by the last gate. Touching the deck ends an incomplete run. A clear run leaves the Wind Box ready.
- **Cavern.** Tremor starts the drum in Lamp Square. The pulse is two beats of the original song. Only a Ground Pound contact on the pad counts. After two missed strikes the timing tolerance increases from 216 to 330 ms either side. The count cannot advance twice on a beat.
- **Sea.** Nymara’s current leads to a Royal Pearl. The pearl and both village finds together tune the door in the abyss. `Progress.seals` combines those IDs with any earlier seal bits, including after a backup import.
- **Headland.** Marking the print and letting it go entirely out of frame for 750 ms reveals the sandal. This echoes the Guardians’ rule without moving a head ahead of its original clock.

The rhythm dig decodes the recorded song as before. If both attempts fail, `src/digBeat.ts` synthesises the Lamp Square band at the same tempo, first beat and duration. The fallback keeps the original audio clock and judgement windows.

### Off the main routes

- **The blowhole.** `src/world.ts` defines a local frame for the mouth, wall and jet. `src/blowhole.ts` resolves contact with either side of the coral in that frame. A Tidal Dash loses speed on impact so a released stick brings Caelumbra to the shaft. The prize checks the landing only. Players who find another way onto the shelf can keep it. The broken wall persists with the claimed chest.
- **The listening stone.** `src/constellation.ts` uses the light positions in `starSites` for both charts and reverses their vertical coordinates underwater. Stars are permanent. Echo Pulse can wake the votive independently and moves the interaction to the chest between its toes. It stays awake until the session ends or the chest is collected. The saved find restores the carving’s final pose. No moving Guardian is attached to it.
- **The forgotten temple.** The three seal bits light separate carvings in `src/temple.ts`. The door waits for Caelumbra to approach before playing its three-note reply. The player keeps control throughout the reveal.

## Gem feedback

`src/gems.ts` builds six faceted meshes, each with a different cut and glint. A thin rim mixes each cut’s own body, dark colour and flash. The rim grows with camera distance up to 27 m. Run `node checks/render-gems.mjs` after changing the facets or shader to refresh the Journal icons. `src/chime.ts` synthesises a strike and a short resonant voice. The strike climbs through eight steps while a chain lasts. Each gem keeps its own voice. The same delays drive the stars in `src/shimmer.ts` and the flash on the way to the wallet. The game prepares 48 kHz samples before the first input and connects them to Web Audio on a user gesture. Treasure can play any chime without changing a trail or balance. For a breakable vessel, add a pot or crate to a route entry. The gem keeps its ID, value and contact radius. `src/containers.ts` reuses one instanced burst for the debris. `src/crabs.ts` samples short shore paths at load time.

## Code map

| System | Where to start |
| --- | --- |
| Keyboard, touch, gamepad and mouse capture | `src/controls.ts` buffers edges and routes each input by activity. `src/pointer.ts` handles lock, release and drag fallback. |
| Caelumbra | `src/drip.ts` poses the figure in `src/solen.glb`. `src/glb.ts` reads its named parts. `src/expression.ts` picks one of eight drawn faces from `src/solen-face.webp`, and `src/cel.ts` paints the flat colour, the shadow and the ink line. |
| Journal and exploration | `src/hud.ts`, `src/journal.ts`, `src/globe.ts` and `src/style.css`. The Journal pauses play. The sky and cavern activities retain their own controls. |
| Gems and secrets | `src/atlas.ts`, `src/treasure.ts`, `src/gems.ts`, `src/routes.ts` and `src/steps.ts`. Both loose gems and rewards contribute to lifetime value. |
| People, enemies and places | `src/locals.ts`, `src/gloops.ts`, `src/coast.ts`, `src/reef.ts`, `src/aletia.ts` and `src/villages.ts`. The four beacons have distinct landmarks in `src/shores.ts`. |
| Village decks and homes | `src/neighborhoods.ts` shares each house footprint between its mesh, trim and tapered contacts. `src/cloudDeck.ts` lays the paths across the cloud plane. `src/vistas.ts` places the balloons and mine railway. |
| Terrain and visibility | `src/terrain.ts` builds the land and sea meshes. `src/horizon.ts` keeps a copy of the original transforms and colours so trees and clouds reappear correctly after a trip around the planet. |
| Biome progression | `src/excursions.ts` holds perches and quest positions. `src/fieldwork.ts` coordinates the local activities. `src/wonders.ts` covers the remote landmarks. `src/fieldArt.ts` builds the scenery. |
| Long crossings | `src/roads.ts` feeds the globe and waymarkers. `src/wildlife.ts` lists family sites. `src/flights.ts` and `src/kite.ts` handle sky rides. `src/shoals.ts` places open-water fish and updates the nearby schools. |
| Effects and sound | `src/effects.ts` coordinates pooled bursts, splashes and trails. `src/spout.ts` bends the water column from the launch point to Caelumbra. `src/audio.ts` handles synthesis, music and speech. `src/score.ts` chooses the piece for the place and the moment and fades between them. `src/soundscape.ts` generates a daytime loop for each climate and a night layer. The rhythm game keeps its own audio clock. |
| Wingdian city, villagers, shop, Flight School and three glider tracks | `src/sky.ts` handles play, `src/skyfx.ts` handles effects and `src/config.ts` holds tuning values. |
| Molepeople village and rhythm game | `src/mole.ts` manages the cavern and its lighting. `src/dig.ts` scores taps and holds in the Dig and Drink lanes. Tune in `src/moleconfig.ts`. |
| Guardians | `src/guardian.ts` handles collisions, movement while unseen and rare interventions in quarrels. Tune in `src/guardianconfig.ts`. Saved positions are local to this browser. |

See [the lore](lore/LORE.md) for the current story and [HANDOFF.md](HANDOFF.md) for gameplay checks and open questions.
