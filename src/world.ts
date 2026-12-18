import * as T from "three";
import { createNoise3D } from "simplex-noise";
export const R = 282;
let seed = 731;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const noise = createNoise3D(random);
export function height(p: T.Vector3) {
  const { x, y, z } = p;
  const n = (s: number) => noise(x * s, y * s, z * s);
  const h = 17 * n(3) + 5 * n(8) + 1.1 * n(21);
  return T.MathUtils.lerp(
    4 + 60 * z + 1.4 * n(9),
    h,
    T.MathUtils.smoothstep(1 - y, 0.002, 0.022),
  );
}
const Y = new T.Vector3(0, 1, 0);
export function place(obj: T.Object3D, p: T.Vector3, offset = 0) {
  obj.position.copy(p).multiplyScalar(R + height(p) + offset);
  obj.quaternion.setFromUnitVectors(Y, p);
}
export function landscape(scene: T.Scene) {
  const terrain = new T.IcosahedronGeometry(R, 100),
    pos = terrain.attributes.position;
  const p = new T.Vector3(),
    colors = [];
  for (let i = 0; i < pos.count; i += 3) {
    let h = 0;
    for (let j = i; j < i + 3; j++) {
      p.fromBufferAttribute(pos, j).normalize();
      const a = height(p);
      h += a / 3;
      p.multiplyScalar(R + a);
      pos.setXYZ(j, p.x, p.y, p.z);
    }
    const c = new T.Color(h < 1 ? "#ffda93" : h > 14 ? "#878884" : "#a5ce56");
    if (h >= 1 && h <= 14) c.lerp(new T.Color("#299663"), h / 15);
    c.multiplyScalar(0.88 + random() * 0.18);
    for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b);
  }
  terrain.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  const ground = new T.Mesh(
    terrain,
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  ground.receiveShadow = true;
  scene.add(
    ground,
    new T.Mesh(
      new T.IcosahedronGeometry(R, 68),
      new T.MeshPhongMaterial({
        color: 0x23bfd1,
        flatShading: true,
        shininess: 28,
        specular: 0x669999,
      }),
    ),
  );
  const trees: T.Object3D[] = [];
  const dummy = new T.Object3D();
  function batch(geo: T.BufferGeometry, color: number, count: number) {
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshLambertMaterial({ color, flatShading: true }),
      count,
    );
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  }
  for (let i = 0; i < 2200; i++) {
    p.setFromSphericalCoords(1, Math.acos(2 * random() - 1), random() * 6.283);
    if (i < 5)
      p.set([-8, 9, -13, 15, 6][i], R, [-3, -6, -13, -10, 3][i]).normalize();
    if (
      height(p) < 1.35 ||
      p.y > 0.99985 ||
      (Math.abs(p.x) < 0.016 && p.y > 0.998)
    )
      continue;
    const tree = new T.Object3D();
    place(tree, p, -0.35);
    tree.scale.setScalar(0.65 + random() * 0.8);
    tree.updateMatrix();
    trees.push(tree);
  }
  function layer(geo: T.BufferGeometry, color: number, y: number) {
    const mesh = batch(geo, color, trees.length);
    trees.forEach((tree, i) => {
      mesh.setMatrixAt(
        i,
        tree.matrix.clone().multiply(new T.Matrix4().makeTranslation(0, y, 0)),
      );
      if (y > 3)
        mesh.setColorAt(
          i,
          new T.Color(i % 7 === 0 ? 0xffae46 : i % 2 ? 0x66bb65 : 0x269974),
        );
    });
  }
  layer(new T.CylinderGeometry(0.16, 0.29, 3, 6), 0x854736, 1.5);
  layer(new T.ConeGeometry(1.65, 3.6, 8), 0xcce6cd, 3.2);
  layer(new T.ConeGeometry(1.21, 3.2, 8), 0xffffff, 4.55);
  const clouds = batch(new T.DodecahedronGeometry(), 0xffffff, 600);
  clouds.castShadow = false;
  for (let i = 0; i < 600; i++) {
    if (i % 5 === 0)
      p.setFromSphericalCoords(1, Math.acos(random() * 2 - 1), random() * 6.28);
    dummy.position
      .copy(p)
      .multiplyScalar(333)
      .addScaledVector(
        new T.Vector3().crossVectors(p, Y).normalize(),
        (i % 5) * 7,
      );
    dummy.quaternion.setFromUnitVectors(Y, p);
    dummy.scale.set(13, 4 + random() * 6, 12);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
}
