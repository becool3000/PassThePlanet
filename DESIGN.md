# Current design

The 282 m sea sphere covers about 100 hectares. src/world.ts uses seeded 3D simplex noise sampled on unit vectors, with a blended starting headland near +Y. The terrain uses flat triangles colored by elevation. Trees and clouds use instanced meshes.

Call height(direction) for metres above sea level and place(object, direction, offset) to align local +Y outward on the terrain. Supply a normalized direction.

src/main.ts projects camera heading onto the tangent plane as the player moves. Gravity reduces radial velocity by 19 m/s each second. The floor follows continuous terrain height with a lower limit for floating. Sun direction cycles every six minutes. The renderer draws one outdoor scene.
