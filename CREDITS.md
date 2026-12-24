# PassThePlanet credits

## Founder and Project Producer

**[becool3000](https://github.com/becool3000)** started PassThePlanet, maintains the infrastructure, coordinates handoffs and reviews releases. Each participant helps shape the game's creative direction.

## Development credits

### Turn 1 · In the Beginning

**becool3000** created the spherical world, procedural landscape, planetary gravity, explorer controls and day/night cycle. OpenAI Codex assisted with implementation, procedural artwork and documentation.

### Turn 2 · Above and Below

**[vendatta77](https://github.com/heavenfort77-cpu)** introduced the world's lore, the Wingdian sky city and Sky Race, the Molepeople cavern and rhythm game, and the Guardians. Claude Code assisted with development. [View the contribution](https://github.com/becool3000/PassThePlanet/pull/4).

### Turn 3 · Secrets of the Deep

**[Aaron Annuscheit (@azzaisme)](https://github.com/azzaisme)** led Turn 3 and introduced Drip, eight forms, twelve biomes, Queen Nymara’s underwater kingdom, the Planet Journal and the opening cinematic. Development included AI assistance with programming, artwork and automated playtesting.

### Turn 4 · Caelumbra’s Journey

**[SarahDragon](https://github.com/sarahzoolu)** led Turn 4 and introduced Caelumbra, the new hero, with a matching look for all eight forms. The turn also brings a new opening film, painted lighting, skies, terrain, sea and trees, the meadow grass and wildflowers, a live title screen, music for every land, updates to the story and interface text, the Wayfinder Blade and its combat, and the story of the Hollow: the day the planet loses its colour and comes apart, eight rifts to win it back, the bridges of light between the lands, the mentors’ lost belongings, the battle at the core, the planet in flower and a last flight round it to say goodbye. It makes the scenery solid, adds [a guide to every puzzle](lore/PUZZLES.md), names four more of the twelve peoples and gives nearly everyone in the story a voice.

## Special thanks

Thanks to the Jamference community for sharing ideas, following the devlogs and helping pass the planet along.

## Turn 4 assets

Caelumbra (`src/solen.glb`), the drawn faces (`src/solen-face.webp`) and the meadow plants (`src/meadow-cards.webp`) were modelled and painted for this project. The scabbard, the terrain, sea, sky and cloud shading and the loading emblem are made in code for this project and use its MIT licence. The Journal portraits and the icon in `public/solen.png` are rendered from the game’s own models. The Wayfinder Blade (`src/wayfinder-blade.glb`), the Hollow’s thorns (`src/hollow-thorn.glb`), the lost belongings (`src/lost-things.glb`), the stones of the core (`src/core-stones.glb`), the music for the core and the bloom (`public/music/the_core.mp3` and `public/music/the_bloom.mp3`) and the sounds in `public/sfx/` were modelled, written and synthesised for this project and use the same licence. So were the dragons (`src/dragon-body.glb` and `src/dragon-head.glb`) and the music and sounds of the opening film. Its narration (`public/voice/genesis_*.mp3`) and Queen Nymara’s lines (`public/voice/nymara_*.mp3`) are spoken by the voice Lily from ElevenLabs, and the Headland Guardian’s (`public/voice/guardian_*.mp3`) by the voice George, lowered in pitch. The Hollow (`hollow_*.mp3`, the voice Nicole, doubled by a deeper copy of itself, with an echo), the other six mentors (`mica_*`, `saffra_*`, `skell_*`, `orra_*`, `mossbell_*` and `zephyr_*`), the two other Guardians (`stone_*`) and the people of Aletia, the Wingdian city and Lamp Square (`folk_*`) also speak with ElevenLabs voices. All are used under the ElevenLabs terms. The title, area, night, battle and story music (`public/music/`) was written and synthesised for this project and uses the same licence. The title screen is played live by the game. Its logo (`src/logo.webp`) is the one from Turn 3. This turn adds no other recordings, fonts or runtime libraries.

## Turn 3 assets

Drip, the mentors, black gloops, gems, buildings, terrain refinements, animations, icons and visual effects are original procedural artwork for this turn. The glider, Wren’s pendants, wearable keepsakes, digging tools, gem cuts and pickup effects extend the original activities. The wing gates, Choir Stone, carved foot, star charts and sliding temple doors are new models built in code. New synthesised chimes, movement effects, the Choir Stone and Guardian tones use Web Audio. Lamp Square’s backup instrumental is an original arrangement generated in code in `src/digBeat.ts`. Each pickup is an original sound generated from oscillators and filtered noise. The Turn 3 icon was `public/drop.svg`, since replaced. `src/gem-cuts.webp` is a local rendering of the game's six gem meshes, reproducible with `node checks/render-gems.mjs`. `src/portraits.webp` uses the on-screen models, poses and materials rendered by `node checks/render-portraits.mjs`. The landscapes, local mentors, animal families, flying kites, sea life and original ambient sound loops are also built from code. The portrait script renders `src/animals.webp` for the Journal. The code and new artwork use the project's MIT licence. The sunrise illustrations in `src/sunrise.webp` and `src/sunrise-phone.webp` were generated with OpenAI image generation from the Drip gameplay concept. The in-engine Jamference sequence uses the actual terrain function, Drip rig and original synthesised chords. No additional runtime libraries or recordings were added.

The bundled Nunito Black typeface is copyright 2014 The Nunito Project Authors. [Nunito](https://fonts.google.com/specimen/Nunito) is distributed under the [SIL Open Font License 1.1](public/Nunito-OFL.txt).

## Turn 2 assets

- Music: "Above the Frostline" and "Glass-Top Pole Position" (public/music/, vocals removed) and "The Old Stone Choir" (lyrics written for this project) — by vendatta77, made with Google Gemini. The licence of Gemini output for an MIT repository has not been confirmed.
- Race commentary voice (public/voice/): generated with Qwen3-TTS 0.6B Base (Apache-2.0, Qwen team, Alibaba Cloud), cloned from the "Kid" narrator voice in vendatta77's own Globe Shakers GP prototype. Lines written for this project.
- All shapes, materials and sound effects are made in code for this project.

## Runtime libraries

Runtime libraries include [Three.js](https://github.com/mrdoob/three.js) by three.js authors and [simplex-noise](https://github.com/jwagner/simplex-noise.js) by Jonas Wagner, both MIT licensed. Keep their license notices with redistributed copies.
