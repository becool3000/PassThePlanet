// The Wayfinder Blade in Caelumbra's hand, drawn in the same flat colour and ink.
import * as T from "three";
import { cel, inked } from "./cel";
import { readParts } from "./glb";
import source from "./wayfinder-blade.glb?url&inline";

// The grip sits at the origin and the blade runs along +Y.
export function heldSword(scale = 0.8) {
  const hand = new T.Group(),
    paint = cel();
  for (const geo of Object.values(readParts(source))) {
    const mesh = inked(new T.Mesh(geo, paint));
    mesh.scale.setScalar(scale);
    mesh.castShadow = true;
    hand.add(mesh);
  }
  return hand;
}
