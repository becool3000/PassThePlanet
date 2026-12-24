// Tall light standing over a place, to find it by: violet over every open
// rift, gold over the way down to the core.
import * as T from "three";
import { sites } from "./hollow";

export function lightShaft(tall: number, wide: number, hue = 0xffd68a) {
  const strength = { value: 1 },
    time = { value: 0 },
    light = { value: new T.Color(hue) },
    girth = { value: 1 };
  const mesh = new T.Mesh(
    new T.CylinderGeometry(wide * 1.25, wide, tall, 28, 1, true).translate(0, tall / 2, 0),
    new T.ShaderMaterial({
      uniforms: { strength, time, light, girth },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 p;varying vec3 n,eye;uniform float girth;
      void main(){p=uv;vec4 v=modelViewMatrix*vec4(position*vec3(girth,1.,girth),1.);eye=normalize(-v.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*v;}`,
      fragmentShader: `
      varying vec2 p;varying vec3 n,eye;uniform float strength,time;uniform vec3 light;
      void main(){
        float soft=pow(abs(dot(normalize(n),normalize(eye))),1.5);
        float flow=.75+.25*sin(p.x*37.7+p.y*14.-time*1.4);
        gl_FragColor=vec4(light*soft*flow*pow(1.-p.y,1.5)*.5*strength,1.);
      }`,
    }),
  );
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  return { mesh, strength, time, light, girth };
}

export function createPillars(scene: T.Scene) {
  const axis = new T.Vector3(0, 1, 0),
    violet = new T.Color(0x9a5cff),
    gold = new T.Color(0xffc766);
  const list = sites.map((s) => {
    const shaft = lightShaft(190, 3.4);
    shaft.light.value.copy(violet);
    shaft.strength.value = 0;
    shaft.mesh.position.copy(s.pos);
    shaft.mesh.quaternion.setFromUnitVectors(axis, s.pos.clone().normalize());
    shaft.mesh.visible = false;
    scene.add(shaft.mesh);
    return shaft;
  });
  return {
    // @frame-begin
    // Rises when a rift opens, turns gold while it heals and then goes out.
    frame(i: number, dt: number, time: number, shown: boolean, on: boolean, mending: boolean, wide = 1) {
      const s = list[i],
        aim = on ? 1.5 : 0;
      s.strength.value += (aim - s.strength.value) * (1 - Math.exp(-dt * (on ? 2.4 : 1.2)));
      s.mesh.visible = shown && s.strength.value > 0.01;
      s.light.value.lerp(mending ? gold : violet, 1 - Math.exp(-dt * 5));
      s.girth.value = wide;
      s.time.value = time;
    },
    // @frame-end
    warmup(on: boolean) {
      for (const s of list) s.mesh.visible = on;
    },
  };
}
