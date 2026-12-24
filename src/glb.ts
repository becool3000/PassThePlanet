// Read a small painted model straight from its inlined bytes. The parts are
// ready at once, so poses, portraits and shader warm-up never wait on a load.
// Every named top-level group becomes one mesh with its colours in the
// vertices, placed about its own origin.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Node = {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: number[];
};
type File = {
  scenes: { nodes: number[] }[];
  nodes: Node[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
  bufferViews: { byteOffset?: number }[];
  materials: { name: string; emissiveFactor?: number[]; pbrMetallicRoughness?: { baseColorFactor?: number[] } }[];
};

// Join the normals of touching corners, so an outline pushed along them
// stays closed round hard edges and seams.
export function smoothNormals(geo: T.BufferGeometry) {
  const pos = geo.getAttribute("position"),
    normal = geo.getAttribute("normal"),
    sums = new Map<string, T.Vector3>(),
    out = new Float32Array(pos.count * 3),
    v = new T.Vector3();
  const key = (i: number) =>
    Math.round(pos.getX(i) * 4000) + "," + Math.round(pos.getY(i) * 4000) + "," + Math.round(pos.getZ(i) * 4000);
  for (let i = 0; i < pos.count; i++) {
    const id = key(i);
    if (!sums.has(id)) sums.set(id, new T.Vector3());
    sums.get(id)!.add(v.fromBufferAttribute(normal, i));
  }
  for (let i = 0; i < pos.count; i++) v.copy(sums.get(key(i))!).normalize().toArray(out, i * 3);
  geo.setAttribute("inkNormal", new T.BufferAttribute(out, 3));
  return geo;
}

// `dyes` lists material names whose colour can change in play. Their place in
// the list, counted from one, is stored in the `dye` attribute.
export function readParts(source: string, turn = 0, dyes: string[] = []) {
  const bytes = Uint8Array.from(atob(source.slice(source.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer),
    length = view.getUint32(12, true),
    file = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) as File,
    data = 28 + length;
  const floats = (id: number, width: number) => {
    const a = file.accessors[id],
      at = data + (file.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new Float32Array(bytes.slice(at, at + a.count * width * 4).buffer);
  };
  const triangles = (id: number) => {
    const a = file.accessors[id],
      at = data + (file.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
    return a.componentType === 5125
      ? new Uint32Array(bytes.slice(at, at + a.count * 4).buffer)
      : new Uint16Array(bytes.slice(at, at + a.count * 2).buffer);
  };
  const spin = new T.Matrix4().makeRotationY(turn);
  function collect(id: number, place: T.Matrix4, list: T.BufferGeometry[]) {
    const node = file.nodes[id];
    if (node.mesh !== undefined)
      for (const piece of file.meshes[node.mesh].primitives) {
        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.BufferAttribute(floats(piece.attributes.POSITION, 3), 3));
        geo.setAttribute("normal", new T.BufferAttribute(floats(piece.attributes.NORMAL, 3), 3));
        const corners = geo.getAttribute("position").count;
        geo.setIndex(
          new T.BufferAttribute(
            piece.indices === undefined
              ? Uint32Array.from({ length: corners }, (_, i) => i)
              : Uint32Array.from(triangles(piece.indices)),
            1,
          ),
        );
        geo.applyMatrix4(place);
        const mat = file.materials[piece.material],
          count = geo.getAttribute("position").count,
          colors = new Float32Array(count * 3),
          dye = new Float32Array(count).fill(dyes.indexOf(mat.name) + 1);
        const tone = new T.Color().fromArray(mat.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1]);
        if (mat.emissiveFactor) tone.add(new T.Color().fromArray(mat.emissiveFactor).multiplyScalar(0.7));
        for (let i = 0; i < count; i++) tone.toArray(colors, i * 3);
        geo.setAttribute("color", new T.BufferAttribute(colors, 3));
        geo.setAttribute("dye", new T.BufferAttribute(dye, 1));
        list.push(geo);
      }
    for (const child of node.children ?? []) {
      const local = new T.Matrix4().fromArray(file.nodes[child].matrix ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      collect(child, local.premultiply(place), list);
    }
  }
  // The exporter wraps every part in one node named after the file.
  const parts: Record<string, T.BufferGeometry> = {};
  for (const id of file.nodes[file.scenes[0].nodes[0]].children ?? []) {
    const list: T.BufferGeometry[] = [];
    collect(id, spin, list);
    parts[file.nodes[id].name!] = smoothNormals(mergeGeometries(list));
  }
  return parts;
}
