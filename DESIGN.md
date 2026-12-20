# Current design

The 282 m sea sphere covers about 100 hectares. src/world.ts uses seeded 3D simplex noise sampled on unit vectors, with a blended starting headland near +Y. The terrain uses flat triangles colored by elevation. Trees and clouds use instanced meshes.

Call height(direction) for metres above sea level and place(object, direction, offset) to align local +Y outward on the terrain. Supply a normalized direction.

src/main.ts projects camera heading onto the tangent plane as the player moves. Gravity reduces radial velocity by 19 m/s each second. The floor follows continuous terrain height with a lower limit for floating. Sun direction cycles every six minutes.

## Turn 2 systems

The surface, sky city and cavern share one Three.js scene and explorer. `src/main.ts` routes input and movement each frame. The active area can supply its own floor, movement limits and camera.

| System | Where to start |
| --- | --- |
| Wingdian city, villagers, shop, Flight School and three glider tracks | `src/sky.ts` handles play, `src/skyfx.ts` handles effects and `src/config.ts` holds tuning values. |
| Molepeople village and rhythm game | `src/mole.ts` manages the cavern and its lighting. `src/dig.ts` scores taps and holds in the Dig and Drink lanes. Tune in `src/moleconfig.ts`. |
| Guardians | `src/guardian.ts` handles collisions, movement while unseen and rare interventions in quarrels. Tune in `src/guardianconfig.ts`. Positions reset on reload. |

See [the lore](lore/LORE.md) for the current story and [HANDOFF.md](HANDOFF.md) for gameplay checks and open questions.
