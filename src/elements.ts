import * as T from "three";
import type { Form } from "./drip";

// The shader uses local coordinates, so a vein in the rock stays in the
// same place as Drip rolls. Hands and shoes use their own part of the pattern.
const air = `
  float a=atan(p.z,p.x);
  float eddy=p.y*8.1 + 1.15*sin(2.*a+dripTime*1.8+p.y*3.)
             + 1.17*sin(a+dripTime*2.3+p.y*3.8);
  float haze=.5+.5*sin(eddy);
  float silk=pow(.5+.5*sin(eddy*2.0+p.x*6.+dripTime*2.),5.);
  float thread=pow(.5+.5*sin(eddy*3.-p.z*.7+dripTime*1.38),9.);
  float fold=clamp(haze*.55+silk*.21+thread*.14+rim*.68+.12,0.,1.);
  outgoingLight=mix(vec3(.30,.44,.72),vec3(1.03,1.20,1.32),fold);
  outgoingLight+=vec3(.15,.07,.2)*normal.y;
  outgoingLight+=rim*vec3(.21,.17,.22);
  outgoingLight=mix(outgoingLight,vec3(.13,.32,.58),smoothstep(.69,.99,rim)*.72);
  diffuseColor.a=solid>0.5?1.:clamp(.58+fold*.43+rim*.25,.58,1.);
`;

const rock = `
  // Three long seams meet around the side. Break up their edges using
  // the distance along the surface, leaving room for Drip's expressions.
  float v=p.x+.15*p.z;
  float h=p.y+.07*p.z;
  float grit=fract(52.982*fract(dot(floor(p*104.),vec3(.06711,.00584,.0813))));
  float j=.8-abs(fract(h*8.-v*4.+p.z*3.)-.5)*2.;
  float split=.015*j+.008*sin(v*47.+h*49.);
  float upper=h-1.46+.43*abs(v-.27)+.17*p.z+.035*abs(sin(9.*v+7.*h))+split;
  float lower=h-.48+.12*abs(v-.11)-.34*abs(v+.27)-.075*sin(5.*h+9.*p.z)+split;
  float sideCrack=abs(v+.13*abs(h-1.)+.05*j+.14*p.z)-.535;
  float branch=max(abs(sideCrack),min(-lower,upper));
  float curl=max(abs(v+.21-abs(h-1.6)*1.18+split),-upper);
  float dist=min(min(abs(upper),abs(lower)),min(branch,curl));
  dist+=smoothstep(.36,.53,-p.z)*(1.-smoothstep(.34,.47,length(vec2(p.x,p.y-.98))))*.28;
  float px=max(fwidth(dist),.001);
  float line=1.-smoothstep(.004,.012+px*.54,dist);
  float warm=exp(-dist*25.);
  float chipped=.93+.08*sin(floor(h*14.-v*24.))+.15*grit;
  outgoingLight*=chipped*vec3(.88,.93,1.16);
  outgoingLight+=vec3(.79,.19,.006)*warm*(.53+.2*sin(dripTime*2.4))+vec3(1.6,.74,.08)*line;
  outgoingLight+=rim*vec3(.24,.095,.079);
`;

const water = `
  // A tinted core, a reflected horizon and a caustic along the underside.
  float a=atan(p.z,p.x);
  float wave=sin(p.y*8.+a*3.+dripTime*1.9)+.4*sin(13.*p.z-3.*dripTime);
  vec3 r=reflect(-eyeDir,normal);
  float horizon=abs(r.y+.22+wave*.083);
  float sash=(1.-smoothstep(.018,.147,horizon))*.72;
  float glint=pow(max(dot(normal,normalize(vec3(-.48,.56,.65))),0.),82.);
  float spot=pow(max(dot(normal,normalize(vec3(-.23,.74,.64))),0.),320.);
  float caustic=pow(max(0.,1.-abs(sin(25.*p.y+p.z*3.+wave)*.92+cos(14.*p.z+11.*p.x+dripTime*2.1)*.82)*.92),4.);
  float foam=smoothstep(.18,.82,-normal.y)+smoothstep(.35,.84,rim);
  float gleam=max(0.,normal.x)*smoothstep(.18,.71,normal.y);
  outgoingLight=vec3(.002,.057,.212)+outgoingLight*vec3(.04,.36,.38);
  outgoingLight+=vec3(.0,.44,.52)*(1.-rim)*(.5-normal.y*.4+gleam*.34);
  outgoingLight+=vec3(.09,.73,.98)*(rim*.91+sash*.32+foam*(caustic*.74+.15));
  outgoingLight+=vec3(.82,1.,1.)*(glint*1.18+spot+.28*rim+smoothstep(.64,.94,rim));
  // Tiny air pockets drift up inside the turquoise, away from the eyes.
  vec2 cell=vec2(a*1.59155,p.y*2.82-dripTime*.39);
  float col=floor(cell.x);
  cell.y+=4.*sin(col*2.83);
  float pick=fract(sin(dot(floor(cell),vec2(21.34,6.83)))*2455.9);
  vec2 center=fract(cell)-.5+vec2(.23*sin(3.71*pick+dripTime+col),.1*cos(col));
  float size=.061+.137*pick;
  float d=length(center);
  float edge=clamp(fwidth(d),.018,.068);
  float airPockets=(1.-smoothstep(size-edge,size+edge,d))*smoothstep(.25,.78,pick)
                   *smoothstep(.3,.49,p.y)*(1.-smoothstep(1.57,1.81,p.y));
  airPockets*=max(smoothstep(-.52,-.31,p.z),smoothstep(.32,.46,length(vec2(p.x,p.y-.99))));
  vec3 under=outgoingLight*vec3(.47,.54,.72);
  under+=vec3(.41,.83,1.)*(smoothstep(.49*size,size,d)*.95+max(-center.y,0.)*3.);
  under+=1.-smoothstep(.03,.081,length(center+size*vec2(.33,-.38)));
  outgoingLight=mix(outgoingLight,under,airPockets);
  diffuseColor.a=solid>.5?1.:clamp(.91+rim*.36+glint+spot,.0,1.);
`;

const tunic = `
  // Zelda/Ghibli emerald-teal wanderer tunic with warm sunlit gold rim.
  vec3 deepSage=vec3(.07,.32,.29);
  vec3 litTeal=vec3(.18,.58,.46);
  vec3 hemGold=vec3(.92,.69,.24);
  float band=smoothstep(.28,.96,p.y);
  float trim=1.-smoothstep(.022,.058,abs(p.y-.34));
  vec3 fabric=mix(deepSage,litTeal,band);
  fabric=mix(fabric,hemGold,trim*.92);
  float lum=dot(outgoingLight,vec3(.299,.587,.114));
  float cel=smoothstep(.16,.58,lum);
  outgoingLight=mix(fabric*vec3(.52,.72,.92),fabric*(1.12+.24*cel),clamp(.28+.72*cel,0.,1.));
  outgoingLight+=rim*vec3(.55,.78,.42);
  float sun=pow(max(dot(normal,normalize(vec3(-.58,.63,.46))),0.),16.);
  outgoingLight+=vec3(.22,.20,.11)*sun;
`;

// A leaf mantle with overlapping scallops. The gold vein follows each lobe
// around the body, disappearing beneath the warm apple-green face.
const forest = `
  float a=atan(p.z,p.x);
  float head=smoothstep(.24,.51,-p.z)*(1.-smoothstep(.33,.62,length(vec2(p.x,p.y-.98))));
  float u=fract(a*1.27324+.66+.045*sin(dripTime*1.9+p.y*6.))-.5;
  float hem=p.y+.26*abs(u)-.65+.024*sin(4.*a+dripTime*2.);
  float leaf=smoothstep(-.014,.018,hem);
  float mid=1.-smoothstep(.009,.04,abs(u));
  float ribs=1.-smoothstep(.015,.077,abs(fract(hem*3.6+abs(u)*.98)-.5));
  float line=(mid*.87+ribs*.36)*smoothstep(.08,.19,hem)*(1.-smoothstep(.62,1.05,hem));
  vec3 moss=mix(vec3(.012,.19,.092),vec3(.43,.86,.033),smoothstep(.12,1.86,p.y));
  vec3 lime=vec3(.74,1.,.18);
  moss=mix(moss,vec3(.05,.5,.12),leaf*.55);
  moss+=vec3(.21,.36,.027)*line+vec3(.11,.24,.023)*exp(-abs(hem)*26.);
  moss=mix(moss,lime,head*.86);
  outgoingLight=moss*(.59+.57*outgoingLight.r+.2*normal.y);
  outgoingLight+=rim*vec3(.29,.5,.1)+vec3(.16,.12,.013)*smoothstep(1.2,1.86,p.y);
`;
const fire = `
  float a=atan(p.z,p.x);
  float t=dripTime*3.8;
  float finger=sin(a*6.+p.y*2.1-t*.39)*.16+sin(a*9.-p.y*3.4+t*.58)*.09;
  float flame=p.y+finger+.081*sin(p.y*5.-t+a*3.);
  float cheek=length(vec2(p.x,p.y-.92));
  float heart=smoothstep(.24,.5,-p.z)*(1.-smoothstep(.29,.64,cheek));
  vec3 hot=mix(vec3(.91,.025,.013),vec3(1.6,.17,.008),smoothstep(.12,.7,flame));
  hot=mix(hot,vec3(1.8,.56,.006),smoothstep(.7,.79,flame));
  hot=mix(hot,vec3(2.2,1.12,.18),smoothstep(1.29,1.58,flame));
  hot=mix(hot,vec3(1.59,.63,.09),heart*.95);
  outgoingLight=hot*(.79+.25*outgoingLight.r+.11*normal.y);
  outgoingLight+=vec3(.31,.34,.024)*rim+vec3(.3,.084,.003)*pow(.5+.5*sin(21.*flame-t*1.2),4.);
`;
const ice = `
  vec3 prism=reflect(-eyeDir,normal);
  float facet=abs(fract(p.y*1.93+p.x*1.57-p.z*.78)-.5);
  float facetB=abs(fract(p.y*1.03-p.x*1.71+p.z*1.45)-.5);
  float streak=1.-smoothstep(.016,.045,min(facet,facetB));
  float glint=pow(max(0.,dot(prism,normalize(vec3(-.45,.8,.6)))),16.);
  float cheek=length(vec2(p.x,p.y-.95));
  float face=smoothstep(.25,.5,-p.z)*(1.-smoothstep(.27,.6,cheek));
  vec3 glacier=mix(vec3(.097,.27,.87),vec3(.44,1.,1.27),smoothstep(.12,1.69,p.y+normal.x*.41));
  glacier+=vec3(.17,.29,.32)*(streak+step(.24,facet)*.43+step(.33,facetB)*.67)*(1.-face);
  outgoingLight=glacier*(.69+.24*normal.y+.24*outgoingLight.r);
  outgoingLight+=rim*vec3(.37,.98,1.05)+vec3(.94,.98,1.)*glint;
  outgoingLight=mix(outgoingLight,vec3(.58,.98,1.35),face*.76);
`;
const star = `
  float a=atan(p.z,p.x);
  float wave=p.y+sin(a*2.+dripTime*.8)*.27+p.x*.47;
  float cloud=pow(.5+.5*cos(wave*6.1+dripTime*.72),2.);
  float twilight=1.-smoothstep(.13,.55,abs(wave-1.36));
  vec3 space=vec3(.021,.01,.124)+vec3(.116,.019,.31)*cloud+twilight*vec3(.018,.12,.35);
  vec2 cell=vec2(a*2.387324,p.y*4.85);
  float pick=fract(sin(dot(floor(cell),vec2(12.34,74.811)))*225.14);
  vec2 delta=abs(fract(cell)-.5+.25*sin(pick*vec2(42.,27.)));
  float blink=.52+.48*sin(pick*52.+dripTime*3.1);
  float diamond=pow(sqrt(delta.x)+sqrt(delta.y),2.);
  float spark=(1.-smoothstep(.016,.15+.23*blink,diamond))*smoothstep(.18,.89,pick);
  space+=vec3(1.66,1.4,1.12)*spark+vec3(.21,.12,.11)*exp(-length(delta)*13.)*blink;
  float mask=smoothstep(.29,.52,-p.z)*(1.-smoothstep(.265,.552,length(vec2(p.x,p.y-.97))));
  space=mix(space,vec3(.41,.25,.89),mask*.91);
  outgoingLight=space+vec3(.32,.17,.76)*rim+.021*outgoingLight;
`;
const surfaces = {base:tunic, water, air, rock, forest, fire, ice, star};

// One surface pass per piece, with an opaque option on the lighter preset.
export function elementalSkin(kind: Form, limb = false) {
  const base = kind === "base",
    waterSkin = kind === "water",
    stone = kind === "rock";
  const material = new T.MeshPhongMaterial({
    vertexColors: base,
    flatShading: stone || kind === "ice",
    color: base ? 0xffffff : stone ? 0x765345 : waterSkin ? 0x0181b7 : 0xc8edf7,
    emissive: base ? 0x331906 : stone ? 0x341e1c : waterSkin ? 0x003961 : 0x436393,
    specular: stone ? 0x261e14 : waterSkin ? 0x2c929e : 0x442c22,
    shininess: waterSkin ? 75 : 20,
    transparent: waterSkin || kind === "air",
  });
  const clock = { value: 0 },
    solid = { value: 0 };
  material.customProgramCacheKey = () => "drip-" + kind + (limb ? "-limb" : "");
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dripTime = clock;
    shader.uniforms.solid = solid;
    shader.vertexShader =
      "varying vec3 dropPos;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n dropPos=position;");
    shader.fragmentShader =
      "varying vec3 dropPos; uniform float dripTime, solid;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    vec3 eyeDir=normalize(vViewPosition);
    float rim=pow(1.-clamp(dot(normal,eyeDir),0.,1.),2.15);
    vec3 p= ${limb ? "dropPos*.265+vec3(.07,.73,.16)" : "dropPos"};
    ${surfaces[kind]}
    #include <opaque_fragment>`,
      );
  };
  return { mat: material, clock, solid };
}

export function windRibbons(parent: T.Group) {
  const rings = new T.Group();
  // Taper each wisp at both ends and keep the fastest bands below eye level.
  const trail = new T.BufferGeometry();
  const pos: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i <= 48; i++) {
    const k = i / 48,
      a = k * 4.7,
      w = Math.sin(k * Math.PI);
    const r = 0.84 + 0.28 * w;
    for (let j = 0; j < 2; j++) {
      pos.push(Math.cos(a) * r, (j - 0.5) * 0.079 * w + k * 0.39 + 0.05 * Math.sin(6 * k), Math.sin(a) * r);
      colors.push(0.59 + k * 0.41, 0.82 + k * 0.28, 1);
    }
    const n = i * 2;
    if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
  }
  trail.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  trail.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  trail.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const leaf = new T.OctahedronGeometry(1),
    lime = new T.MeshPhongMaterial({ color: 0xb8ed4a, flatShading: true, emissive: 0x4e7208 });
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(trail, material);
    m.rotation.y = i * 2.32;
    m.position.y = i === 2 ? 1.34 : 0.09 + 0.41 * i;
    m.scale.setScalar(i === 2 ? 0.77 : 1);
    m.renderOrder = 3;
    const bud = new T.Mesh(leaf, lime);
    bud.position.set(0.89, 0.32, 0.32);
    bud.scale.set(0.072, 0.04, 0.145);
    bud.rotation.set(0.54, -0.41, 0.68);
    m.add(bud);
    rings.add(m);
  }
  parent.add(rings);
  return rings;
}
