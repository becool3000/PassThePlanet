// What shows when the planet comes apart: the painted rock under each land,
// moss hanging over the lip, the sea falling off the edge, and far inside, the
// dark that the Hollow left where the heart used to be.
import * as T from "three";
import { blightUniforms, drainedGLSL, witherGLSL } from "./blight";
import { dabGLSL } from "./cel";
import { beyond, borderAt, breadth, faults, tornGLSL } from "./faults";

const lands = 8;
// Rock and drapery for each land, by rift: headland, highlands, copper,
// bramblebell, bells, caldera, mirrorfrost, starfall.
const rock = [0xb08a5e, 0xa99a7c, 0xb5673c, 0x8a7350, 0xc09a66, 0x6d4a4c, 0x90a9bd, 0x7a659c],
  moss = [0x6fa334, 0x86b04a, 0xa39a3c, 0x4a8a30, 0x86ab3d, 0x8a4a34, 0xe6f2f8, 0x9a7cc8];
// Metres inland and share of the way down for each ring of rock.
const rings: [number, number][] = [
  [1.8, 0],
  [0, 0],
  [-0.5, 0.045],
  [1.2, 0.11],
  [2.6, 0.2],
  [6, 0.32],
  [9, 0.46],
  [16, 0.62],
  [25, 0.8],
  [38, 0.95],
];
// How far below the resting sea a land reaches, and how many rings close it.
const keel = -64,
  close = 5;
const fogGLSL = `
uniform vec3 mist;uniform float thick;
vec3 hazed(vec3 c,float far){return mix(c,mist,1.-exp(-thick*thick*far*far));}
`;

export function underside(R: number, height: (p: T.Vector3) => number, clock: { value: number }, daylight: { value: number }) {
  let air: T.FogExp2 | null = null;
  const group = new T.Group(),
    mist = { value: new T.Color() },
    // The air thins as the lens climbs, after everything else is set.
    thick = {
      get value() {
        return air?.density ?? 0;
      },
    },
    sunward = { value: new T.Vector3(0, 1, 0) },
    // How much of the heart is still missing.
    hurt = { value: 1 };
  const uniforms = () => {
    const u: Record<string, T.IUniform> = { mist, thick, sunward, clock, daylight, hurt };
    blightUniforms({ uniforms: u });
    return u;
  };
  const common = `
    ${drainedGLSL}
    ${tornGLSL}
    attribute vec3 dir,shift;attribute vec4 place;
    varying vec3 rest,world;varying vec4 at;varying float far,apart;
    void seatIt(float pull){
      int own=int(place.x+.5),next=int(place.y+.5);
      apart=smoothstep(0.,14.,max(lands[own].w,lands[next].w));
      vec3 u=normalize(dir+shift*(1.-apart)*pull);
      rest=u*(${R.toFixed(1)}+place.z);
      world=rest+u*(lands[own].w-poise);
      at=place;
      vec4 v=viewMatrix*vec4(world,1.);
      far=-v.z;
      gl_Position=projectionMatrix*v;
    }`;
  const stone = new T.ShaderMaterial({
    uniforms: uniforms(),
    side: T.DoubleSide,
    vertexShader: `${common}
    attribute vec3 hue,drape;attribute vec2 depth;
    varying vec3 body,cover;varying vec2 down;
    void main(){body=hue;cover=drape;down=depth;seatIt(depth.y);}`,
    fragmentShader: `
    ${drainedGLSL}${witherGLSL}${dabGLSL}${fogGLSL}
    uniform vec3 sunward;uniform float clock,daylight;
    varying vec3 rest,world,body,cover;varying vec4 at;varying vec2 down;varying float far,apart;
    float jagged(float x){return abs(fract(x)-.5)*4.-1.;}
    void main(){
      if(apart<.001)discard;
      vec3 up=normalize(world),n=normalize(cross(dFdx(world),dFdy(world)));
      if(dot(n,cameraPosition-world)<0.)n=-n;
      float run=at.w,d=down.x;
      vec2 sheet=vec2(run*.32,d*.14);
      float dab=dabs(sheet)*.6+dabs(sheet*2.7+3.)*.4;
      // Broken rock is cut in tall flat faces, each one shade.
      float lit=smoothstep(.28,.40,dot(n,normalize(sunward+up*.55))*.5+.25+.10*dab);
      float layer=.5+.5*sin(d*.62+1.4*sin(run*.07)+dab*.8);
      vec3 c=body*mix(.78,1.08,layer)*(1.+.13*dab);
      c=mix(c*vec3(.46,.47,.68),c*vec3(1.16,1.06,.88),lit);
      // Long cracks, drawn with the tip of the brush.
      float split1=abs(jagged(run*.085+.12*sin(d*.31)+.05*sin(d*1.3))),split2=abs(jagged(run*.21+.10*sin(d*.23+2.)));
      float near=1.-smoothstep(40.,130.,far);
      c*=1.-.62*near*(1.-smoothstep(.02,.055,split1))*step(1.,d);
      c*=1.-.40*near*(1.-smoothstep(.03,.07,split2))*step(2.5,d);
      // Moss spills over the edge in uneven tongues.
      float tongue=1.5+1.5*sin(run*.33)+1.1*sin(run*.91+1.7)+.8*sin(run*2.3)+.9*dab;
      tongue=max(.55,tongue)+2.6*smoothstep(.72,.95,sin(run*.47+3.*sin(run*.11)));
      float hang=1.-smoothstep(tongue-.12,tongue+.12,d);
      vec3 green=cover*(1.+.22*dabs(vec2(run*1.3,d*1.1)))*mix(vec3(.50,.66,.74),vec3(1.12,1.08,.84),lit);
      green*=mix(.62,1.,smoothstep(0.,.5,tongue-d));
      c=mix(c,green,hang*step(-40.,at.z));
      c*=mix(.42,1.,daylight);
      // Lower down the light gives out and the dark below answers.
      float deep=smoothstep(9.,52.,d);
      c=mix(c,vec3(.050,.026,.105),deep*.86);
      c+=vec3(.40,.13,.86)*smoothstep(22.,64.,d)*(.34+.10*sin(clock*1.3+run*.05));
      c=wither(c,drained(rest)*(1.-deep));
      gl_FragColor=vec4(hazed(c,far),.5);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const water = new T.ShaderMaterial({
    uniforms: uniforms(),
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `${common}
    void main(){seatIt(1.);}`,
    fragmentShader: `
    ${drainedGLSL}${witherGLSL}${fogGLSL}
    uniform float clock,daylight;
    varying vec3 rest,world;varying vec4 at;varying float far,apart;
    void main(){
      if(apart<.02)discard;
      float d=max(0.,-at.z),run=at.w;
      // Long strokes that quicken as they fall, and thin to spray.
      float fall=sqrt(d+.4)*2.3-clock*2.6;
      float a=sin(run*1.7+.5*sin(d*.2+run*.3)),b=sin(run*4.3+2.*sin(run*.7));
      float stroke=smoothstep(.1,.5,a*.6+b*.35+.55*sin(fall+run*.9));
      vec3 c=mix(vec3(.16,.58,.70),vec3(.97,.98,.94),max(stroke*.8,1.-smoothstep(.1,1.3,d)));
      c*=mix(.42,1.,daylight);
      float alpha=(.52+.42*stroke)*(1.-smoothstep(12.,46.,d))*apart;
      c=wither(c,drained(rest));
      gl_FragColor=vec4(hazed(c,far),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const dark = new T.Mesh(
    new T.IcosahedronGeometry(R - 92, 24),
    new T.ShaderMaterial({
      uniforms: uniforms(),
      vertexShader: `
      uniform float poise;varying vec3 u,world;varying float far;
      void main(){
        u=normalize(position);world=position-u*poise;
        vec4 v=viewMatrix*vec4(world,1.);far=-v.z;gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `
      ${dabGLSL}${fogGLSL}
      uniform float clock,hurt;varying vec3 u,world;varying float far;
      void main(){
        vec3 p=u*9.;
        float t=clock*.12;
        vec3 q=p+.9*sin(p.yzx*1.7+t)+.5*sin(p.zxy*3.1-t*1.4);
        float vein=abs(sin(q.x*1.3+q.y*.7)+sin(q.z*1.6-q.x*.4));
        float glow=(1.-smoothstep(.0,.34,vein))*(.55+.45*sin(clock*1.7+q.y));
        vec3 c=vec3(.030,.014,.070)+vec3(.030,.012,.060)*sin(q.z);
        // The heart comes back a piece at a time, and warms the dark.
        vec3 light=mix(vec3(1.25,.72,.22),vec3(.52,.16,1.25),smoothstep(.1,.9,hurt));
        c+=light*glow*1.15+light*.16*pow(1.-abs(dot(u,normalize(cameraPosition-world))),2.);
        gl_FragColor=vec4(c,0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  dark.frustumCulled = false;
  group.add(dark);

  type Column = { lip: T.Vector3; shift: T.Vector3; next: number; reach: number; angle: number };
  const plates: T.Mesh[] = [],
    borders: Set<number>[] = [];
  for (let own = 0; own < lands; own++) {
    const l = faults.lands.value[own],
      centre = new T.Vector3(l.x, l.y, l.z),
      side = new T.Vector3(1, 0, 0);
    if (Math.abs(centre.x) > 0.9) side.set(0, 0, 1);
    side.projectOnPlane(centre).normalize();
    const ahead = new T.Vector3().crossVectors(centre, side),
      way = new T.Vector3();
    const along = (angle: number, metres: number, out: T.Vector3) => {
      way.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(ahead, Math.sin(angle));
      return out.copy(centre).multiplyScalar(Math.cos(metres / R)).addScaledVector(way, Math.sin(metres / R));
    };
    const p = new T.Vector3();
    // Walk out from the rift to the border, then back to the lip.
    const column = (angle: number): Column => {
      let d = 12,
        next = 0;
      for (let i = 0; i < 60; i++) {
        const gap = borderAt(along(angle, d, p));
        if (beyond.here !== own) {
          d -= 3;
          continue;
        }
        next = beyond.land;
        if (gap < 0.04) break;
        d += gap * 0.8;
      }
      const seam = along(angle, d, new T.Vector3());
      for (let i = 0; i < 24; i++) {
        const miss = borderAt(along(angle, d, p)) * (beyond.here === own ? 1 : -1) - breadth(p);
        if (Math.abs(miss) < 0.03) break;
        d += miss * 0.7;
      }
      const lip = along(angle, d, new T.Vector3());
      return { lip, shift: seam.sub(lip), next, reach: d, angle };
    };
    const columns: Column[] = [];
    const fill = (a: Column, b: Column, level: number) => {
      columns.push(a);
      if (level < 5 && a.lip.distanceTo(b.lip) * R > 2.6) {
        columns.pop();
        const mid = column((a.angle + b.angle) / 2);
        fill(a, mid, level + 1);
        fill(mid, b, level + 1);
      }
    };
    const first = Array.from({ length: 180 }, (_, i) => column((i * Math.PI) / 90));
    first.forEach((c, i) => {
      const end = first[(i + 1) % first.length];
      fill(c, i === first.length - 1 ? { ...end, angle: Math.PI * 2 } : end, 0);
    });
    const count = columns.length,
      rows = rings.length + close;
    const dir = new Float32Array((count + 1) * rows * 3),
      shift = new Float32Array(dir.length),
      hue = new Float32Array(dir.length),
      drape = new Float32Array(dir.length),
      place = new Float32Array((count + 1) * rows * 4),
      depth = new Float32Array((count + 1) * rows * 2),
      index: number[] = [];
    const fallDir: number[] = [],
      fallShift: number[] = [],
      fallPlace: number[] = [],
      fallIndex: number[] = [];
    const body = new T.Color(rock[own]),
      cover = new T.Color(moss[own]);
    let run = 0,
      n = 0,
      wasWet = false;
    borders[own] = new Set(columns.map((c) => c.next));
    for (let i = 0; i <= count; i++) {
      const c = columns[i % count];
      if (i) run += c.lip.distanceTo(columns[i - 1].lip) * R;
      const top = height(c.lip) - 0.35;
      for (let r = 0; r < rows; r++, n++) {
        let inland = 0,
          share = 1,
          pull = 1;
        if (r < rings.length) {
          [inland, share] = rings[r];
          // Tall faces that step in and out.
          if (r > 1 && r < rings.length - 1) {
            const q = c.lip.x * R * 0.19 + c.lip.y * R * 0.23 - c.lip.z * R * 0.17;
            inland += 1.9 * Math.sin(q + r * 0.35) + 1.1 * Math.sin(q * 2.7 + r * 1.9) + (((i >> 1) * 7919 + r * 104729) % 17) * 0.07;
            share += 0.02 * Math.sin(q * 1.9 + r * 2.4);
          }
        } else {
          const k = (r - rings.length + 1) / close;
          inland = T.MathUtils.lerp(rings[rings.length - 1][0], c.reach, k);
          pull = 1 - k;
        }
        along(c.angle, Math.max(0, c.reach - Math.max(inland, -1)), p);
        const alt = r === 0 ? height(p) - 0.4 : T.MathUtils.lerp(top, keel, share);
        p.toArray(dir, n * 3);
        c.shift.toArray(shift, n * 3);
        body.toArray(hue, n * 3);
        cover.toArray(drape, n * 3);
        place.set([own, c.next, alt, run], n * 4);
        depth.set([Math.max(0, top - alt), pull], n * 2);
        if (i && r) index.push(n - rows - 1, n - 1, n - rows, n - rows, n - 1, n);
      }
      // Where the lip is under the sea, the sea goes over it.
      const wet = top < -0.25;
      if (wet || wasWet) {
        const from = fallDir.length / 3;
        for (const [inland, alt] of [[2.2, 0.03], [0, 0], [-0.7, -3], [-1.1, -12], [-1.3, -46]]) {
          along(c.angle, c.reach - inland, p);
          fallDir.push(p.x, p.y, p.z);
          fallShift.push(c.shift.x, c.shift.y, c.shift.z);
          fallPlace.push(own, c.next, alt, run);
        }
        if (wasWet)
          for (let r = 1; r < 5; r++)
            fallIndex.push(from - 5 + r - 1, from + r - 1, from - 5 + r, from - 5 + r, from + r - 1, from + r);
      }
      wasWet = wet;
    }
    const add = (arrays: Record<string, [ArrayLike<number>, number]>, list: number[], paint: T.Material) => {
      const geo = new T.BufferGeometry();
      for (const [name, [data, size]] of Object.entries(arrays)) geo.setAttribute(name, new T.Float32BufferAttribute(data as number[], size));
      // The renderer counts vertices by this one.
      geo.setAttribute("position", geo.getAttribute("dir"));
      geo.setIndex(list);
      const mesh = new T.Mesh(geo, paint);
      mesh.frustumCulled = false;
      mesh.userData.own = own;
      group.add(mesh);
      plates.push(mesh);
    };
    add({ dir: [dir, 3], shift: [shift, 3], hue: [hue, 3], drape: [drape, 3], place: [place, 4], depth: [depth, 2] }, index, stone);
    if (fallIndex.length) add({ dir: [fallDir, 3], shift: [fallShift, 3], place: [fallPlace, 4] }, fallIndex, water);
  }
  // One sphere round each land is enough to skip the far side of the planet.
  const edges = Array.from(borders, (b) => [...b]);
  for (const m of [stone, water, dark.material]) m.userData.still = true;
  // @frame-begin
  function frame(fog: T.FogExp2, sun: T.Vector3) {
    group.visible = faults.gape.value > 0.5;
    if (!group.visible) return;
    mist.value.copy(fog.color);
    air = fog;
    sunward.value.copy(sun);
    let left = 0;
    for (let i = 0; i < lands; i++) if (faults.lands.value[i].w > 1) left++;
    hurt.value = left / lands;
    for (let i = 0; i < plates.length; i++) {
      const own = plates[i].userData.own as number,
        next = edges[own];
      let apart = faults.lands.value[own].w;
      for (let j = 0; j < next.length; j++) apart = Math.max(apart, faults.lands.value[next[j]].w);
      plates[i].visible = apart > 0.02;
    }
    dark.visible = left > 0;
  }
  // @frame-end
  return { group, frame };
}
