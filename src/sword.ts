// The Wayfinder Blade in Solen's hand. The model arrives as several painted
// parts and is merged into one mesh that shares the hero's paint shader.
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import source from "./wayfinder-blade.glb?url&inline";

const paint = new T.MeshPhongMaterial({
  vertexColors: true,
  emissive: 0x171021,
  shininess: 58,
  specular: 0x8c8470,
});

// The grip sits at the origin and the blade runs along +Y.
export function heldSword(scale = 0.8) {
  const hand = new T.Group();
  const bytes = Uint8Array.from(atob(source.slice(source.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  new GLTFLoader().parse(
    bytes.buffer,
    "",
    ({ scene }) => {
      scene.updateMatrixWorld(true);
      const parts: T.BufferGeometry[] = [];
      scene.traverse((part) => {
        if (!(part instanceof T.Mesh)) return;
        const shape = part.geometry as T.BufferGeometry;
        const g = (shape.index ? shape.toNonIndexed() : shape.clone()).applyMatrix4(part.matrixWorld);
        for (const name of Object.keys(g.attributes))
          if (name !== "position" && name !== "normal") g.deleteAttribute(name);
        const mat = part.material as T.MeshStandardMaterial;
        const tone = mat.color.clone().add(mat.emissive.clone().multiplyScalar(0.7));
        const count = g.getAttribute("position").count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) tone.toArray(colors, i * 3);
        g.setAttribute("color", new T.BufferAttribute(colors, 3));
        parts.push(g);
      });
      const mesh = new T.Mesh(mergeGeometries(parts), paint);
      mesh.scale.setScalar(scale);
      mesh.castShadow = true;
      hand.add(mesh);
    },
    (error) => console.warn("The blade could not be drawn", error),
  );
  return hand;
}
