// Cross-sections use the parallel-transport frame of the bough. A continuous
// grain runs along each strip, including through forks and root arches.
import * as T from "three";
import { clearView, hard } from "./models";
import { type Art, tau } from "./fieldPaint";

type Knot = [number, number, number, number]; // x, z, height, radius
export class Arbour {
  private points: number[] = [];
  private colour: number[] = [];
  private indices: number[] = [];
  constructor(private a: Art) {}
  limb(knots: Knot[], fine = false) {
    const curve = new T.CatmullRomCurve3(knots.map(([x, z, y]) => this.a.pos(x, z, y)));
    const count = (knots.length - 1) * (fine ? 7 : 3),
      sides = fine ? 21 : 10;
    const t = curve.computeFrenetFrames(count, false),
      samples = curve.getSpacedPoints(count);
    const lengths = knots.map((_, i) => curve.getPoint(i / (knots.length - 1)));
    const travel = [0];
    for (let j = 1; j < lengths.length; j++) travel.push(travel[j - 1] + lengths[j - 1].distanceTo(lengths[j]));
    const foot = this.points.length / 3,
      point = new T.Vector3();
    const col = new T.Color(0x984d39),
      moss = new T.Color(0x658e38),
      warm = new T.Color(0xd78748);
    let segment = 0;
    for (let j = 0; j <= count; j++) {
      const d = (travel[travel.length - 1] * j) / count;
      while (segment + 1 < travel.length - 1 && travel[segment + 1] < d) segment++;
      const r = T.MathUtils.lerp(
        knots[segment][3],
        knots[segment + 1][3],
        (d - travel[segment]) / (travel[segment + 1] - travel[segment]),
      );
      for (let i = 0; i < sides; i++) {
        const a = (i * tau) / sides + 0.109 * Math.sin(j * 0.41) + (0.6 * j) / count;
        const lobe = Math.cos(4 * a - 0.058 * j);
        const rad = r * (1 + 0.064 * lobe + 0.041 * Math.sin(i * 3.14 + 0.39 * j));
        point
          .copy(samples[j])
          .addScaledVector(t.normals[j], Math.cos(a) * rad)
          .addScaledVector(t.binormals[j], Math.sin(a) * rad);
        this.points.push(point.x, point.y, point.z);
        const v = 0.17 + 0.18 * Math.cos(5 * a + j * 0.04);
        col.setHex(0x8f4739).lerp(warm, v + 0.061 * Math.sin(j * 0.64));
        col.lerp(moss, T.MathUtils.smoothstep(lobe + Math.sin(j * 0.33), 1.21, 2) * 0.76);
        col.multiplyScalar(i % 4 === 1 ? 0.59 : i % 4 === 2 ? 1.21 : 0.94);
        this.colour.push(col.r, col.g, col.b);
        if (j > 0) {
          const a = foot + (j - 1) * sides + i,
            b = foot + (j - 1) * sides + ((i + 1) % sides);
          this.indices.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
    }
    return this;
  }
  finish() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.points, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colour, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g, clearView(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
    mesh.name = "The living trunk";
    mesh.castShadow = mesh.receiveShadow = true;
    this.a.landmarks.add(hard(this.a.group, mesh));
  }
}
