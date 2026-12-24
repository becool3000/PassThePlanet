import * as T from "three";
import type { Field } from "./world";

// A worn route joins the landing path to the ring walk at each settlement.
// Computing the distance in the local tangent frame keeps the width of the
// trail in metres even when it crosses the far pole.
type Soil = [number, number, number, number, number];
const colours: Record<Field, Soil> = {
  highlands: [0x9fbd4c, 0xf6cb60, 0xffde91, 16.1, 2.46],
  copper: [0xa33f3c, 0xf28543, 0xffbd6a, 16.63, 2.246],
  forest: [0x166748, 0x56bb4c, 0xdda354, 23.71, 2.15],
  fire: [0x492640, 0x8f3d47, 0xc15043, 24.48, 1.789],
  ice: [0xaad2fa, 0xfcfbff, 0x7dbadf, 30.244, 1.657],
  star: [0x291955, 0x7750b2, 0xaa6fcc, 21.333, 1.811],
  picnic: [0x6fa542, 0xc3e95d, 0xf8d48a, 12.491, 1.487],
  bells: [0xb87538, 0xdcb336, 0xfad472, 10.162, 1.451],
  whistle: [0x318b76, 0x87d368, 0xcfe68b, 10.809, 2.278],
  morning: [0xa4407b, 0xf6a288, 0xffd795, 11.921, 1.76],
};
type Clearing = { dir: T.Vector3; right: T.Vector3; back: T.Vector3; flat: number; fade: number };
const blend = T.MathUtils.smoothstep;
export function soil(fields: Record<Field, Clearing>, R: number) {
  const areas = (Object.keys(fields) as Field[]).map((id) => {
    const [dark, bright, clay, radius, width] = colours[id];
    const f = fields[id];
    return {
      ...f,
      id,
      dark: new T.Color(dark),
      bright: new T.Color(bright),
      clay: new T.Color(clay),
      radius,
      width,
      limit: Math.cos((f.flat + 6.5) / R),
    };
  });
  const hue = new T.Color();
  // Paints the soil, and says how much of it is a worn path, from 0 to 1.
  return (out: T.Color, p: T.Vector3) => {
    for (let i = 0; i < areas.length; i++) {
      const s = areas[i];
      if (p.dot(s.dir) < s.limit) continue;
      const x = R * p.dot(s.right),
        z = R * p.dot(s.back);
      const d = Math.hypot(x, z);
      const granule = Math.sin(0.45 * x - 0.258 * z) * Math.sin(0.343 * z + 0.299 * x);
      const wash = Math.sin(0.16 * x + 0.115 * z) + Math.cos(0.224 * z - 0.156 * x);
      const rough = granule * 0.63 + Math.sin(1.39 * x + 1.177 * z) * 0.17;
      hue.copy(s.dark).lerp(s.bright, blend(wash + rough, -2.41, 2.02) * 0.816 + 0.087);
      const ring = Math.abs(d - s.radius + 1.23 * Math.sin(0.319 * z + 0.093 * x) + rough);
      const trail = Math.abs(x - Math.sin(0.391 * z) * 0.768 - 0.326 * rough);
      let distance = z > 0 && z > s.radius - 3 ? Math.min(trail, ring) : ring;
      if (s.id === "highlands" || s.id === "copper") {
        // Split the access path before it reaches an automatic entrance.
        const fork = 5.323 * (1 - blend(z, 3, 12));
        if (z > -3) distance = Math.min(distance, Math.abs(trail - fork));
        if (z < 0 && s.id === "highlands")
          distance = Math.min(distance, Math.abs(x + 0.634 * Math.abs(z) + 4.517) + 0.461);
        if (z < 0 && s.id === "copper")
          distance = Math.min(distance, Math.abs(trail - 5 * (1 - blend(-z, 4, 15))) + 0.57);
        distance = Math.min(distance, Math.abs(Math.hypot(x, z) - 4.1) + 0.75);
      }
      if (s.id === "forest" && z > 13) distance = Math.min(distance, trail);
      if (s.id === "forest" || s.id === "copper")
        distance = Math.min(distance, Math.abs(0.61 * x + z + 1.51 * wash) + 0.591);
      const path = 1 - blend(distance + rough * 0.441, s.width * 0.25, s.width * 1.328);
      hue.lerp(s.clay, 0.68 * path);
      if (s.id === "fire" && d < 23) hue.lerp(s.dark, 0.68 * (1 - blend(d, 19.2, 23)));
      const strength = 1 - blend(d, s.flat - 1, s.flat + 6);
      out.lerp(hue, 0.976 * strength);
      return path * strength;
    }
    return 0;
  };
}
