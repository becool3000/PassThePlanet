import * as T from "three";
import type { Motion } from "./motion";

// Keep the face in the same deforming space as the body. Draw it just
// after the water / wind surface so the eyes never show through the back.
export function expression(model: T.Group, ball: T.SphereGeometry) {
  const face = new T.Group();
  face.renderOrder = 2;
  face.position.y = 0.9;
  model.add(face);
  function paint(color: number) {
    return new T.MeshBasicMaterial({ color, transparent: true });
  }
  const ink = paint(0x321d29),
    white = paint(0xfffbf4),
    pink = paint(0xff796e);
  function dot(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parent: T.Object3D = face,
  ) {
    const m = new T.Mesh<T.BufferGeometry, T.Material>(ball, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  function stroke(path: number[][], radius: number, points = 12) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(p[0], p[1], 0)));
    return new T.TubeGeometry(curve, points, radius, 6, false);
  }
  const happy = stroke(
    [
      [-0.1, -0.018],
      [-0.065, 0.032],
      [0, 0.051],
      [0.065, 0.032],
      [0.1, -0.018],
    ],
    0.022,
  );
  const squeeze = stroke(
    [
      [0.082, -0.059],
      [0, -0.035],
      [-0.073, 0],
      [0, 0.037],
      [0.082, 0.059],
    ],
    0.023,
  );
  const sleepy = stroke(
    [
      [-0.09, 0.017],
      [-0.04, -0.012],
      [0.04, -0.012],
      [0.09, 0.017],
    ],
    0.021,
  );
  const swirl = stroke(
    Array.from({ length: 30 }, (_, i) => {
      const a = i * 0.38,
        r = 0.005 + i * 0.004;
      return [r * Math.cos(a), r * Math.sin(a)];
    }),
    0.012,
    38,
  );
  const eyes = [-1, 1].map((s) => {
    const eye = dot(ink, s * 0.259, 0.11, -0.576, 0.094, 0.144, 0.05);
    eye.rotation.y = -s * 0.39;
    eye.rotation.x = 0.16;
    dot(white, -0.19, 0.39, -0.9, 0.32, 0.23, 0.21, eye);
    const lid = new T.Mesh(happy, ink);
    lid.rotation.y = eye.rotation.y;
    lid.scale.x = s;
    lid.position.set(s * 0.259, 0.105, -0.586);
    face.add(lid);
    const cheek = dot(pink, s * 0.425, -0.025, -0.512, 0.078, 0.055, 0.028);
    cheek.rotation.y = -s * 0.69;
    const brow = dot(ink, s * 0.26, 0.263, -0.543, 0.118, 0.026, 0.031);
    brow.rotation.y = -s * 0.4;
    return { s, eye, lid, brow, cheek };
  });
  const mouth = dot(paint(0x611f2b), 0, 0.004, -0.642, 0.115, 0.105, 0.039);
  // A shallow, scooped upper lip keeps the mouth reading as a smile.
  const smile = ball.clone(),
    points = smile.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i),
      x = points.getX(i);
    points.setY(i, Math.min(y, 0.17 * y) + x * x * 0.4);
  }
  const tongue = dot(paint(0xff7663), 0, -0.58, -0.82, 0.6, 0.28, 0.26, mouth);
  const extra = [swirl, squeeze, sleepy, happy, smile].map((g) => new T.Mesh(g, ink));
  // @frame-begin
  function animate(t: number, m: Motion, run: number, step: number, spin: number, wave: number, doze: number) {
    const blink = Math.min((t + 1.4) % 3.7, Math.abs((t % 7.4) - 3.94)) < 0.11;
    const pressed = m.impact > 0.38 || m.anticipation > 0.69 || m.sting > 0.24 || m.shakeDry > 0.12;
    const fall = !m.grounded && !m.swimming && !m.slam && m.vy < -8.4;
    const excited = m.delight > 0.1 || (m.form === "air" && m.idle > 1.7) || wave > 0.37;
    const effort = m.slam || m.skid > 0 || run > 0.91 || m.burrow > 0 || m.form === "rock";
    const dizzy = spin > 0.05 && !m.reduced && run < 0.64;
    const gasp = fall || dizzy || doze > 0.5;
    const wince = m.sting > 0.15 || m.impact > 0.58;
    const wink = wave > 0.32 || (m.idle > 0.29 && m.idle < 0.47 && m.delight > 0);
    for (let i = 0; i < eyes.length; i++) {
      const { s, eye, lid, brow, cheek } = eyes[i];
      const closed = pressed || doze > 0.46 || dizzy || blink || (wink ? s === 1 : excited);
      eye.visible = !closed;
      lid.visible = closed;
      lid.geometry = doze > 0.46 ? sleepy : pressed ? squeeze : dizzy ? swirl : happy;
      lid.rotation.z = dizzy ? t * 5 : 0;
      eye.scale.y = fall ? 0.175 : 0.142;
      brow.visible = (effort || fall) && !closed;
      brow.rotation.z = (fall ? -0.32 : 0.36) * s;
      brow.position.y = fall ? 0.33 : 0.265;
      cheek.position.y = -0.02 + 0.019 * step + (closed ? 0.02 : 0);
    }
    face.position.y = 0.9 + 0.019 * step - 0.023 * m.impact;
    mouth.geometry = gasp ? ball : smile;
    mouth.rotation.z = wince ? Math.PI : 0;
    mouth.scale.set(
      gasp ? 0.079 : 0.135,
      doze > 0.5
        ? 0.05 + 0.018 * Math.sin(t * 2.4)
        : wince
          ? 0.068
          : fall
            ? 0.168
            : gasp
              ? 0.107
              : 0.14 + 0.021 * run + (excited ? 0.028 : 0),
      0.043,
    );
    tongue.visible = !gasp && !wince;
  }
  // @frame-end
  return { animate, extra };
}
