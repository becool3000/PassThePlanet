// On a sphere, a tangent from one point to the horizon has length
// sqrt(distanceToCentre² - radius²). Two points farther apart than the
// sum of their horizon distances are separated by the planet itself.
import * as T from "three";
import { faults, outlook } from "./faults";

export function horizon(altRadius: number, solid: number) {
  return Math.sqrt(Math.max(0, altRadius * altRadius - solid * solid));
}

// All layers of a tree must pick the same subset. Keep the originals for
// the whole trip, and compact into the existing GPU arrays when needed.
export function silhouettes(layers: T.InstancedMesh[], solid: number, extent: number, limitRange=Infinity) {
  const originals = layers.map((mesh) => {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
    return { mesh, poses: mesh.instanceMatrix.array.slice(), colours: mesh.instanceColor?.array.slice() };
  });
  const count = layers[0].count,
    centres = originals[0].poses;
  const bounds = new Float32Array(count);
  const last = new T.Vector3(Infinity, 0, 0);
  for (let i = 0; i < count; i++) {
    const j = i * 16 + 12;
    const far = Math.hypot(centres[j], centres[j + 1], centres[j + 2]) + extent;
    bounds[i] = horizon(far, solid) + extent + 12;
  }
  const lastAngle = new T.Quaternion(0, 0, 0, 0);
  const view = new T.Frustum(),
    matrix = new T.Matrix4(),
    sphere = new T.Sphere();
  let deep = false,
    slack = 0,
    xScale = 0,
    yScale = 0;
  // @frame-begin
  function update(camera: T.Camera, underwater: boolean) {
    const eye = camera.position,
      projection = camera.projectionMatrix;
    const sx = projection.elements[0],
      sy = projection.elements[5];
    // A four-metre margin and an extra cone of view cover the camera's
    // movement between refreshes. Recheck on a resize or a zoom out.
    if (
      deep === underwater &&
      Math.abs(slack - faults.slack) < 1 &&
      last.distanceToSquared(eye) < 16 &&
      Math.abs(lastAngle.dot(camera.quaternion)) > 0.9991 &&
      sx >= xScale * 0.977 &&
      sy >= yScale * 0.977
    )
      return;
    deep = underwater;
    slack = faults.slack;
    last.copy(eye);
    lastAngle.copy(camera.quaternion);
    xScale = sx;
    yScale = sy;
    view.setFromProjectionMatrix(matrix.multiplyMatrices(projection, camera.matrixWorldInverse));
    const reach = horizon(eye.length() + 4, solid) + outlook();
    let n = 0;
    for (let i = 0; i < count; i++) {
      const j = 16 * i + 12;
      const x = centres[j] - eye.x,
        y = centres[j + 1] - eye.y,
        z = centres[j + 2] - eye.z;
      const limit = Math.min(limitRange,deep ? 110 + extent : reach + bounds[i]);
      const distanceSq = x * x + y * y + z * z;
      if (distanceSq > limit * limit) continue;
      // Nearby trees can cast shadows into view even behind the lens.
      if (distanceSq > 54 * 54) {
        sphere.center.set(centres[j], centres[j + 1], centres[j + 2]);
        sphere.radius = extent + 5 + Math.sqrt(distanceSq) * 0.113;
        if (!view.intersectsSphere(sphere)) continue;
      }
      for (let k = 0; k < originals.length; k++) {
        const { mesh, poses, colours } = originals[k];
        const matrices = mesh.instanceMatrix.array;
        for (let l = 0; l < 16; l++) matrices[n * 16 + l] = poses[i * 16 + l];
        if (colours && mesh.instanceColor) {
          const rgb = mesh.instanceColor.array;
          for (let l = 0; l < 3; l++) rgb[n * 3 + l] = colours[i * 3 + l];
        }
      }
      n++;
    }
    for (let i = 0; i < layers.length; i++) {
      const mesh = layers[i];
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  // @frame-end
  return update;
}
