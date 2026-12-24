import * as T from "three";
import { height } from "./world";
import { overture, playGem } from "./audio";

const ease = T.MathUtils.smootherstep;

// The two tides share an orbit before they collide. All the particles are
// in world space. The same actor and camera carry through to the headland.
export function jamference(
  render: (scene: T.Scene, camera: T.PerspectiveCamera) => void,
  world: T.Scene,
  camera: T.PerspectiveCamera,
  actor: T.Group,
  reduced: boolean,
  caption: HTMLElement,
) {
  const stars = new T.Scene(),
    lens = new T.PerspectiveCamera(48, 1, 0.1, 70);
  const music = overture();
  const stage = new T.Group();
  // A miniature of the same planet, sampled directly from its terrain.
  const shell = new T.IcosahedronGeometry(1, 28);
  const terrain: number[] = [];
  const unit = new T.Vector3(),
    hue = new T.Color();
  const position = shell.getAttribute("position");
  for (let i = 0; i < position.count; i += 3) {
    const level = height(unit.fromBufferAttribute(position, i).normalize());
    hue.setHex(
      level < -0.65
        ? 0x1972ce
        : level < 0
          ? 0x25deed
          : level < 0.6
            ? 0xffdb88
            : level < 5
              ? 0x62be56
              : level < 10
                ? 0x22897c
                : 0xefffff,
    );
    for (let j = 0; j < 3; j++) terrain.push(hue.r, hue.g, hue.b);
  }
  shell.setAttribute("color", new T.Float32BufferAttribute(terrain, 3));
  const planet = new T.Mesh(
    shell,
    new T.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 15 }),
  );
  planet.position.z = -4;
  stars.add(planet);
  stars.add(stage);
  const skyTone = new T.Color(0x110f39);
  stars.background = skyTone;
  const key = new T.DirectionalLight(0xffeed1, 2.5);
  key.position.set(-4, 6, 4);
  stars.add(key, new T.HemisphereLight(0xfff9fc, 0xcb94ff, 1.8));
  let seed = 321;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const points: number[] = [],
    colours: number[] = [];
  for (let i = 0; i < 2100; i++) {
    const p = new T.Vector3().setFromSphericalCoords(
      13 + rand() * 16,
      Math.acos(rand() * 2 - 1),
      rand() * Math.PI * 2,
    );
    points.push(p.x, p.y, p.z);
    colours.push(...new T.Color([0x9bcfff, 0xffde99, 0xffedfc, 0xa78bff][i % 4]).toArray());
  }
  const dust = new T.BufferGeometry();
  dust.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  dust.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
  const field = new T.Points(dust, new T.PointsMaterial({ vertexColors: true, size: 0.077 }));
  stars.add(field);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext("2d")!,
    glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [i, a] of [1, 0.42, 0.13, 0.03, 0].entries())
    glow.addColorStop(i / 4, "rgba(255,255,255," + a + ")");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 128, 128);
  const texture = new T.CanvasTexture(canvas);
  function halo(colour: number, size: number) {
    const mesh = new T.Sprite(
      new T.SpriteMaterial({ map: texture, color: colour, depthWrite: false, blending: T.AdditiveBlending }),
    );
    mesh.scale.setScalar(size);
    return mesh;
  }
  const tides = [1, -1].map((sign) => {
    const group = new T.Group(),
      light = sign > 0;
    const orb = new T.Mesh(
      new T.SphereGeometry(0.55, 36, 24),
      new T.MeshPhongMaterial({
        color: light ? 0xffbf48 : 0x4227ab,
        emissive: light ? 0xffae27 : 0x1d0d49,
        shininess: 36,
      }),
    );
    const shine = halo(light ? 0xffad3c : 0x985aff, 5);
    group.add(orb, shine);
    const ribbon = new T.InstancedMesh(
      new T.OctahedronGeometry(0.12),
      new T.MeshBasicMaterial({ color: light ? 0xffdf78 : 0xb79bff }),
      90,
    );
    ribbon.frustumCulled = false;
    stage.add(group, ribbon);
    return { group, ribbon, sign };
  });
  const burst = halo(0xffc36e, 7);
  stars.add(burst);
  const mark = new T.Object3D(),
    start = actor.position.clone(),
    end = camera.position.clone(),
    rotation = camera.quaternion.clone();
  const target = start.clone().add(new T.Vector3(0, 1.12, 0));
  const initial = actor.scale.clone();
  stars.add(actor);
  let last = -1;
  const lines = [
    "At first, Light and Darkness drifted alone.",
    "When they met, the world began.",
    "One spark slipped free, carrying both.",
    "Solen.",
    "",
  ];
  function land() {
    world.add(actor);
    actor.position.copy(start);
    actor.scale.copy(initial);
    camera.position.copy(end);
    camera.quaternion.copy(rotation);
  }
  function draw(t: number) {
    const cue = t < 2.9 ? 0 : t < 5.5 ? 1 : t < 8 ? 2 : t < 10 ? 3 : 4;
    if (cue !== last) {
      last = cue;
      caption.textContent = lines[cue];
      music?.chord(cue);
      playGem([2, 4, 1, 5, 0][cue]);
    }
    if (t < 8) {
      lens.aspect = camera.aspect;
      lens.position.z = 8 / Math.min(1, Math.max(0.51, lens.aspect));
      lens.updateProjectionMatrix();
      field.rotation.z = reduced ? 0 : t * 0.052;
      const meet = ease(t, 0.3, 3.4),
        bloom = ease(t, 3.3, 4.7);
      skyTone.setRGB(0.009 + 0.055 * bloom, 0.005 + 0.048 * bloom, 0.042 + 0.19 * bloom);
      for (const { group, ribbon, sign } of tides) {
        const a = reduced ? 0 : t * 1.45,
          r = (1 - meet) * 2.6;
        group.position.set(sign * r * Math.cos(a), sign * r * Math.sin(a) * 0.64, sign * r * 0.25);
        group.scale.setScalar(1 - ease(t, 3.33, 3.85));
        for (let i = 0; i < 90; i++) {
          const u = i / 90,
            b = a - u * 2.7 + sign * bloom * 0.9;
          const radius = r + u * 1.9 + bloom * (reduced ? 1 : 4 + u * 2);
          mark.position.set(
            sign * Math.cos(b) * radius,
            sign * Math.sin(b) * radius * 0.68,
            Math.sin(i * 36) * (0.11 + bloom),
          );
          mark.rotation.set(i, b, a);
          mark.scale.setScalar((1 - u * 0.85) * (0.52 + 0.48 * Math.sin(i * 8) ** 2));
          mark.updateMatrix();
          ribbon.setMatrixAt(i, mark.matrix);
        }
        ribbon.instanceMatrix.needsUpdate = true;
      }
      burst.scale.setScalar(1 + ease(t, 2.65, 3.72) * 10);
      burst.material.opacity = (reduced ? 0.36 : 1) * ease(t, 2.4, 3.5) * (1 - 0.79 * ease(t, 3.6, 4.6));
      planet.scale.setScalar(ease(t, 3.1, 4.33) * 2.65);
      planet.rotation.set(0.6, reduced ? 0 : t * 0.27, 0.3);
      planet.position.y = reduced ? 0 : -2.8 * ease(t, 4.62, 6.49);
      actor.scale.setScalar(ease(t, 4.58, 5.76) * 1.45);
      actor.position.set(0, -1.04 + (reduced ? 0 : 0.18 * Math.sin(3 * t) - ease(t, 7.26, 8) * 5), 0);
      render(stars, lens);
    } else {
      if (actor.parent !== world) land();
      const f = reduced ? 1 : ease(t, 8, 11.75);
      camera.position.copy(end);
      camera.position.y += 15 * (1 - f);
      camera.position.x += 5 * (1 - f);
      camera.lookAt(target);
      camera.quaternion.slerp(rotation, f);
      if (!reduced) {
        const dt = t - 9.38;
        const y = dt < 0 ? 8 * dt * dt : Math.max(0, dt * (6 - 10 * dt));
        actor.position.y = start.y + y;
        const squash = 1 - 0.35 * Math.exp(-110 * dt * dt) + 0.14 * Math.min(1, y);
        actor.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      }
      render(world, camera);
    }
  }
  return {
    draw,
    close() {
      land();
      stars.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.Mesh || o instanceof T.Points) o.geometry.dispose();
        if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite) o.material.dispose();
      });
      music?.end();
      texture.dispose();
    },
  };
}
