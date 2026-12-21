import * as T from "three";

// Radius, height and the rotation of each row in fractions of a facet.
// Rows sharing a rotation are step cuts. Staggered rows make a brilliant cut.
type Row = [number, number, number?];
type Cut = {
  sides: number;
  rows: Row[];
  end: number;
  dark: number;
  fire: number;
  flash: number;
};
const cuts: Cut[] = [
  // Ruby, cushion cut
  {
    sides: 6,
    rows: [
      [0.176, -0.16, -0.5],
      [0.32, 0.041],
      [0.318, 0.087],
      [0.221, 0.218, 0.5],
      [0.14, 0.253, 0.5],
    ],
    end: -0.306,
    dark: 0x780031,
    fire: 0xff6149,
    flash: 0xffc7b7,
  },
  // Emerald, chamfered corners and steps
  {
    sides: 8,
    rows: [
      [0.175, -0.205],
      [0.295, -0.082],
      [0.315, -0.043],
      [0.315, 0.114],
      [0.257, 0.207],
      [0.172, 0.265],
    ],
    end: -0.314,
    dark: 0x003941,
    fire: 0x18f780,
    flash: 0xc4ffbb,
  },
  // Sapphire, tall pavilion
  {
    sides: 8,
    rows: [
      [0.195, -0.148, -0.5],
      [0.34, 0.089],
      [0.337, 0.125],
      [0.203, 0.248, 0.5],
      [0.136, 0.278, 0.5],
    ],
    end: -0.387,
    dark: 0x16055a,
    fire: 0x15ceff,
    flash: 0xa4faff,
  },
  // Amethyst, a double-ended point
  {
    sides: 6,
    rows: [
      [0.212, -0.111],
      [0.251, 0.067],
      [0.223, 0.159],
      [0.031, 0.36, 0.5],
    ],
    end: -0.407,
    dark: 0x320264,
    fire: 0xff6dea,
    flash: 0xffc5fa,
  },
  // Sunstone, ten radiating facets
  {
    sides: 10,
    rows: [
      [0.198, -0.242, 0.5],
      [0.345, -0.059],
      [0.345, 0.07],
      [0.259, 0.214, 0.5],
      [0.126, 0.294],
    ],
    end: -0.338,
    dark: 0xa6330b,
    fire: 0xffdc28,
    flash: 0xfffed3,
  },
  // Prismatic crystal, the two halves turn in opposite directions
  {
    sides: 5,
    rows: [
      [0.214, -0.206, -0.5],
      [0.315, -0.005],
      [0.312, 0.045],
      [0.201, 0.228, 0.5],
      [0.041, 0.397],
    ],
    end: -0.415,
    dark: 0x5118a6,
    fire: 0x20eaff,
    flash: 0xffecfe,
  },
];

export const gemBob = 0.113;
export const gemScale = (tier: number) => 0.86 + tier * 0.095;

export function jewel(tier: number) {
  const { sides, rows, end } = cuts[tier];
  const positions: number[] = [],
    facets: number[] = [],
    edges: number[] = [];
  function point(i: number, row: Row) {
    const [r, y, phase = 0] = row;
    const a = ((i + phase + (tier === 1 ? 0.5 : 0)) * Math.PI * 2) / sides;
    const radius = r * (tier === 4 && i % 2 ? 0.88 : 1);
    const x = Math.cos(a),
      z = Math.sin(a);
    const square = tier === 1 ? 1 / Math.max(Math.abs(x), Math.abs(z)) : 1;
    return [x * radius * square, y, z * radius * square];
  }
  function face(a: number[], b: number[], c: number[], facet: number, omit = -1) {
    positions.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) {
      facets.push(facet);
      // Barycentric coordinates for the polished joins. Hide the split
      // between the two triangles of a single rectangular facet.
      for (let j = 0; j < 3; j++) edges.push(j === k || j === omit || (omit === 3 && j !== 0) ? 1 : 0);
    }
  }
  const tip = [0, end, 0],
    table = [0, rows[rows.length - 1][1], 0];
  for (let i = 0; i < sides; i++) {
    face(tip, point(i, rows[0]), point(i + 1, rows[0]), i % 2 ? 0.28 : 0.82);
    for (let j = 0; j < rows.length - 1; j++) {
      const lower = rows[j],
        upper = rows[j + 1];
      const shift = (upper[2] ?? 0) - (lower[2] ?? 0);
      const k = shift < 0 ? i + 1 : i;
      const a = point(i, lower),
        b = point(i + 1, lower),
        c = point(k, upper),
        d = point(k + 1, upper);
      const split = shift !== 0 || tier === 4;
      const tone = (i + j) % 2 ? 0.69 : 0.29;
      const girdle = upper[1] - lower[1] < 0.055 && lower[0] > 0.28;
      face(a, c, b, girdle ? 1.3 : tone, split ? -1 : 0);
      face(c, d, b, girdle ? 1.3 : split ? 1.15 - tone : tone, split ? -1 : 1);
    }
    const row = rows[rows.length - 1];
    face(table, point(i + 1, row), point(i, row), 0.88, 3);
  }
  // A narrow, colour-matched rim keeps small gems visible over clouds and
  // water. Its width grows with distance so the near facets stay clear.
  const count = positions.length / 3;
  for (let i = count - 1; i >= 0; i--) {
    positions.push(positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]);
    facets.push(-1);
    edges.push(1, 1, 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("facet", new T.Float32BufferAttribute(facets, 1));
  geo.setAttribute("joins", new T.Float32BufferAttribute(edges, 3));
  geo.computeVertexNormals();
  return geo;
}

const crystalVertex = `
  attribute float facet;
  attribute vec3 joins;
  varying float tint;
  varying vec3 local;
  varying vec3 glass;
  varying vec3 edge;
  varying vec3 eye;
  varying vec3 faceNormal;
  #include <fog_pars_vertex>
  void main(){
    mat4 m=modelViewMatrix*instanceMatrix;
    float hull=facet<0.?1.006+min(27.,length(m[3].xyz))*.0021:1.;
    vec4 mvPosition=m*vec4(position*hull,1.);
    eye=-mvPosition.xyz;
    vec3 view=normalize(eye*mat3(m));
    glass=refract(-view,normal,.61);
    local=position;
    faceNormal=normalize(normalMatrix*mat3(instanceMatrix)*normal);
    tint=facet;
    edge=joins;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;

// An illustrated reflection of the sky, ground and a strip of white light.
// The reflected and transmitted directions change across every cut. This
// gives the facets depth without a second render or a screen-space blur.
const crystalFragment = `
  uniform vec3 dark,body,fire,flash;
  uniform float opal,steps;
  varying float tint;
  varying vec3 local;
  varying vec3 glass;
  varying vec3 edge;
  varying vec3 eye;
  varying vec3 faceNormal;
  #include <fog_pars_fragment>
  void main(){
    vec3 V=normalize(eye);
    vec3 N=normalize(faceNormal);
    vec3 R=reflect(-V,N);
    vec3 p=local*vec3(2.76,2.36,2.76);
    // Trace a short ray to the far side. A staggered set of pavilion
    // reflections shifts behind the front planes as the gem turns.
    vec3 D=normalize(glass);
    float c=dot(p,D);
    vec3 farSide=p+D*(sqrt(max(.0,1.-dot(p,p)+c*c))-c);
    float az=atan(farSide.z,farSide.x)*steps/(2.*3.14159265);
    float wedge=abs(fract(az+.25)*2.-1.);
    float slant=farSide.y+wedge*.64;
    float outside=smoothstep(.48,.515,slant)+1.-smoothstep(-.26,-.241,slant);
    float lightbox=fract(az*.5+.26);
    float facetValue=step(.5,lightbox);
    float window=step(.5,fract(az+.26));
    float inner=mix(facetValue,1.-facetValue,outside);
    float magnitude=dot(N,V);
    float lit=clamp(.23+N.y*.47-N.x*.45+(tint-.45)*1.05+.13*R.y,0.,1.);
    float value=clamp(lit*.59+inner*.34+window*.12+.16*(1.-magnitude)+.05,0.,1.);
    // Interpolate the palette in a perceptual space to hold the rich
    // colour in the darker facets.
    vec3 rainbow=.49+.49*cos(4.7*R.x+R.y*3.+local.y*6.+farSide.z*1.7+vec3(.6,2.65,4.74));
    vec3 jewel=mix(sqrt(body)*vec3(.96,.89,1.),rainbow,opal);
    vec3 color=mix(sqrt(dark),jewel,smoothstep(.05,.58,value));
    color=mix(color,sqrt(fire),smoothstep(.49,.96,value)*.83);
    float grazing=clamp(1.-magnitude,0.,1.);
    float lower=1.-smoothstep(-.32,-.03,local.y);
    color=mix(color,sqrt(fire),lower*(.52+.38*inner));
    float beam=R.y-.45*R.x+.61*local.y-.59*local.x;
    float reflection=abs(beam-.69);
    float broad=1.-smoothstep(.066,.115,reflection);
    float echo=1.-smoothstep(.007,.024,abs(beam-.88));
    float sheen=pow(max(.0,dot(R,normalize(vec3(-.58,.73,.37)))),11.);
    color+=.37*sqrt(flash)*pow(value,5.);
    color=mix(color,sqrt(flash),.54*broad+.37*echo);
    color+=vec3(1.,1.,.92)*(sheen*.93+max(0.,tint-1.)*.6);
    color=mix(color,sqrt(flash),.8*pow(grazing,2.));
    vec3 w=max(fwidth(edge),vec3(.0001));
    vec3 d=edge/w;
    float edgePx=min(d.x,min(d.y,d.z));
    float seam=(1.-smoothstep(.12,.96,edgePx))*.77;
    color=mix(color,sqrt(flash),seam*(.34+lit*.64));
    gl_FragColor=tint<0.?vec4(mix(dark,body,.29)*.96 + flash*.018,1.):vec4(color*color,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;
export function crystal(tier: number, color: number) {
  const { dark, fire, flash } = cuts[tier];
  return new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      body: { value: new T.Color(color) },
      dark: { value: new T.Color(dark) },
      fire: { value: new T.Color(fire) },
      flash: { value: new T.Color(flash) },
      opal: { value: tier === 5 ? 0.9 : 0 },
      steps: { value: cuts[tier].sides },
    },
    vertexShader: crystalVertex,
    fragmentShader: crystalFragment,
    fog: true,
  });
}

// A single camera-facing pass places a four-point catchlight on the crown.
// Each pickup has its own phase. An emerald can glint without the entire
// line flashing at once. A faint coloured glow survives in the deep water.
export function gemLight(count: number) {
  const uniforms = { clock: { value: 0 }, strength: { value: 1 } };
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float clock, strength;
      attribute float kind;
      varying float styleId;
      varying vec2 spot;
      varying vec3 hue;
      varying float glint,second,fade;
      void main(){
        vec4 center=instanceMatrix[3];
        vec4 mv=modelViewMatrix*center;
        float size=length(instanceMatrix[0].xyz);
        spot=position.xy;
        float phase=dot(center.xyz,vec3(2.37,-1.6,1.1));
        styleId=kind;
        float k=sin(phase+clock*(3.13-.18*kind));
        glint=(.06+smoothstep(.46,1.,k)*.94)*strength;
        second=(.13+smoothstep(.84,1.,-k)*.87)*strength;
        hue=sqrt(instanceColor);
        fade=1.-smoothstep(22.,57.,-mv.z);
        mv.xy+=position.xy*size*.79;
        mv.z+=size*.396;
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      varying vec2 spot;
      varying float styleId;
      varying vec3 hue;
      varying float glint,second,fade;
      float star(vec2 p,float power){
        p=mat2(.98,.19,-.19,.98)*p;
        p=abs(p)*vec2(1.18,.86);
        vec2 root=sqrt(p);
        float radius=.06+.49*power;
        float cut=1.-smoothstep(radius*.87,radius,root.x+root.y);
        return power*(cut*1.33+.5*exp(-9.*dot(p,p)/(radius*radius)));
      }
      void main(){
        vec2 a=spot-vec2(-.223,.232);
        vec2 b=spot-vec2(.29,.04);
        float glare=star(a,glint)+.82*star(b*1.58,second);
        if(styleId>.5 && styleId<1.5) {
          glare+=.77*star((a+vec2(-.135,.017))*1.45,glint);
        }else if(styleId>1.5 && styleId<2.5) {
          glare+=.87*star((spot+vec2(0.,.4))*1.13,second);
        }else if(styleId>2.5 && styleId<3.5) {
          glare=star((spot-vec2(.0,.405))*vec2(1.3,.65),glint)
            +star((spot+vec2(.02,.4))*1.23,second);
        }else if(styleId>3.5){
          glare+=star(mat2(.707,.707,-.707,.707)*a*1.21,glint);
        }
        float halo=.25*exp(-5.6*dot(spot,spot))*smoothstep(.2,.47,length(spot));
        vec3 color=styleId>4.5?.65+.35*cos(vec3(0.,2.1,4.2)+spot.y*19.):hue;
        vec3 light=(vec3(.18)+color)*halo+vec3(1.,.99,.93)*glare;
        gl_FragColor=vec4(light,fade);
      }
    `,
  });
  const glow = new T.InstancedMesh(new T.PlaneGeometry(2, 2), material, count);
  glow.geometry.setAttribute("kind", new T.InstancedBufferAttribute(new Float32Array(count), 1));
  glow.frustumCulled = false;
  glow.setColorAt(0, new T.Color(0xffffff));
  glow.renderOrder = 3;
  return glow;
}

// One instanced pass for the little patches of shade under the jewel trails.
export function gemShadows(count: number) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    vertexShader: `
      varying vec2 spot;
      varying float fade;
      void main(){
        spot=position.xy;
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
        fade=1.-smoothstep(17.,37.,-mv.z);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      varying vec2 spot;
      varying float fade;
      void main() {
        float v=1.-smoothstep(0.,1.,length(spot));
        gl_FragColor=vec4(.05,.09,.17,.34*fade*v*v);
      }
    `,
  });
  const im = new T.InstancedMesh(new T.PlaneGeometry(2, 2), material, count);
  im.frustumCulled = false;
  return im;
}
