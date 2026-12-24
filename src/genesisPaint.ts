// Paint for the opening film: dragons that bend along a line, stars, breath, a
// sun and a small planet. Everything is laid in flat planes with hard edges.
import * as T from "three";

export const joints = 44,
  spacing = 0.72;
const tint = (hex: number) => new T.Color(hex);

const noise = `
float hash(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`;
const finish = "\n#include <colorspace_fragment>\n";

// Light laid over the picture. It clears the ink pass's mark, so a glow or a
// veil is never outlined.
function overlay(add: boolean) {
  return {
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: add ? T.OneFactor : T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
  } as const;
}

export type Coat = {
  // none, hide, fin, mane, horn, eye, mouth, tooth
  colours: number[];
  tip: number;
  belly: number;
  shade: number;
  rim: number;
  hot: number;
};
export const whiteCoat: Coat = {
  colours: [0, 0xf1f5ff, 0x93c4f4, 0xffffff, 0x7fa6dc, 0x5ff2ff, 0x3b62ae, 0xffffff],
  tip: 0x9fe2ff,
  belly: 0xcfe3ff,
  shade: 0x7f97dc,
  rim: 0xffffff,
  hot: 0xb8f6ff,
};
export const blackCoat: Coat = {
  colours: [0, 0x1c1830, 0x9a2440, 0x33203f, 0x8a5a3c, 0xffb52e, 0xd6421f, 0xf6e6cb],
  tip: 0xff5a26,
  belly: 0x47264a,
  shade: 0x7d6cb4,
  rim: 0xff7a3a,
  hot: 0xffc14a,
};

// The model is one straight body along +Y with its back toward +Z. The line of
// joints runs from the neck to the tail, and every point rides on it.
export function dragonPaint(coat: Coat) {
  const points = Array.from({ length: joints }, () => new T.Vector3()),
    backs = Array.from({ length: joints }, () => new T.Vector3(0, 1, 0));
  const uniforms = {
    points: { value: points },
    backs: { value: backs },
    nose: { value: new T.Vector3(0, 0, 1) },
    time: { value: 0 },
    jaw: { value: 0 },
    flow: { value: 1 },
    lamp: { value: new T.Vector3() },
    sunlit: { value: 0 },
    melt: { value: 0 },
    coat: { value: coat.colours.map(tint) },
    tip: { value: tint(coat.tip) },
    belly: { value: tint(coat.belly) },
    shade: { value: tint(coat.shade) },
    rim: { value: tint(coat.rim) },
    hot: { value: tint(coat.hot) },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
    #define LAST ${joints - 1}
    uniform vec3 points[${joints}];uniform vec3 backs[${joints}];
    uniform vec3 nose;uniform float time,jaw,flow;
    attribute float dye,part,sway;
    varying vec3 vBody,vPlain,vNormal2,vWorld;varying float vDye,vSway,vPart;
    void main(){
      vec3 p=position,n=normal;
      if(part>1.5){
        float c=cos(jaw),s=-sin(jaw);
        vec2 q=p.yz-vec2(.3,-.2);
        p.yz=vec2(c*q.x-s*q.y,s*q.x+c*q.y)+vec2(.3,-.2);
        n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);
      }
      if(part>.5)p*=1.35;
      float along=part>.5?p.y:p.y-24.;
      vec3 at,ahead,back;
      if(along>0.){at=points[0]+nose*along;ahead=nose;back=backs[0];}
      else{
        float f=min(-along/${spacing.toFixed(2)},float(LAST)-1.01);
        int i=int(f);float k=f-float(i);
        vec3 a=i>0?points[i-1]:points[0]+nose*${spacing.toFixed(2)},b=points[i],c=points[i+1],d=points[min(i+2,LAST)];
        vec3 q1=c-a,q2=2.*a-5.*b+4.*c-d,q3=3.*b-a-3.*c+d;
        at=.5*(2.*b+k*(q1+k*(q2+k*q3)));
        ahead=-normalize(q1+k*(2.*q2+3.*k*q3));
        back=mix(backs[i],backs[i+1],k);
      }
      vec3 side=normalize(cross(ahead,back));
      back=cross(side,ahead);
      vec3 world=at+side*p.x+back*p.z;
      world+=flow*sway*(side*.34*cos(time*1.9+along*.9+p.z*2.)+back*.46*sin(time*2.3+along*.8+p.x*2.));
      vBody=p;vPlain=n;vDye=dye;vSway=sway;vPart=part;
      vNormal2=side*n.x+ahead*n.y+back*n.z;
      vWorld=world;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader: `
    uniform vec3 coat[8];uniform vec3 tip,belly,shade,rim,hot,lamp;
    uniform float sunlit,melt,jaw;
    varying vec3 vBody,vPlain,vNormal2,vWorld;varying float vDye,vSway,vPart;
    ${noise}
    void main(){
      float dissolve=noise(vBody*1.6+7.)*.7+noise(vBody*4.1)*.3,left=dissolve-melt*1.08;
      if(melt>0.&&left<0.)discard;
      int kind=int(vDye+.5);
      vec3 c=coat[kind];
      vec3 n=normalize(vNormal2)*(gl_FrontFacing?1.:-1.),eye=normalize(cameraPosition-vWorld);
      if(kind==1&&vPart<.5){
        // Pale plates run under the throat and belly. Loose scale marks
        // cover the flanks and melt away before they are too small to read.
        vec2 q=vec2(atan(vBody.x,vBody.z)*2.4,vBody.y*2.5);
        vec2 w=fwidth(q);
        float near=1.-smoothstep(.12,.42,max(w.y,min(w.x,1.)));
        if(vPlain.z<-.52&&abs(vBody.x)<.7){
          c=mix(belly,belly*shade,.6*near*step(.86,fract(vBody.y*1.7)));
        }else{
          float row=floor(q.y);
          vec2 f=vec2(fract(q.x+.5*mod(row,2.))-.5,fract(q.y));
          float mark=1.-smoothstep(.035,.075,abs(length(f*vec2(1.,.92))-.52));
          c=mix(c,mix(c*shade,rim,.24),mark*near*.6);
        }
      }
      if(kind==3)c=mix(c,tip,smoothstep(.3,.95,vSway));
      if(kind==6)c=mix(c,hot,smoothstep(.2,.7,jaw));
      vec3 key=normalize(vec3(-.35,.85,.45));
      vec3 light=normalize(mix(key,normalize(lamp-vWorld),sunlit));
      float face=dot(n,light),lit=smoothstep(.03,.03+max(fwidth(face),.02),face);
      vec3 hue=mix(vec3(.90,.95,1.06),vec3(1.10,1.,.84),sunlit);
      vec3 outC=c*mix(shade,hue,lit);
      float edge=1.-abs(dot(n,eye));
      outC=mix(outC,rim*hue,smoothstep(.70,.76,edge)*(.34+.5*lit));
      if(kind==5)outC=c*1.05;
      if(melt>0.)outC=mix(vec3(1.,.82,.42),outC,smoothstep(.03,.07,left));
      gl_FragColor=vec4(outC,1.);${finish}
    }`,
  });
  return { material, uniforms, points, backs };
}

// Deep blue space in a few flat washes.
export function deepPaint() {
  return new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { warm: { value: 0 } },
    vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
    varying vec3 ray;uniform float warm;
    ${noise}
    float wash(float e,float v){return smoothstep(e-.012,e+.012,v);}
    void main(){
      vec3 r=normalize(ray);
      float loose=.05*noise(r*31.);
      float drift=noise(r*2.1+3.)*.62+noise(r*5.3)*.28+loose*2.;
      float band=drift+.24*(1.-abs(dot(r,normalize(vec3(.3,.86,-.42)))))-.08;
      vec3 c=vec3(.0065,.012,.052);
      c=mix(c,vec3(.010,.023,.093),wash(.50,band));
      c=mix(c,vec3(.017,.040,.145),wash(.64,band));
      c=mix(c,vec3(.040,.050,.190),wash(.77,band));
      c+=warm*vec3(.020,.010,.012);
      vec3 cell=floor(r*170.);
      float star=hash(cell*.37+2.);
      vec3 off=fract(r*170.)-.5;
      c+=step(.9945,star)*smoothstep(.34,.12,length(off))*mix(vec3(.55,.75,1.),vec3(1.,.86,.62),fract(star*917.))*.8;
      gl_FragColor=vec4(c,0.);${finish}
    }`,
  });
}

// Stars shaken from a dragon's back. Each waits at its own place on the path
// and lights once the tail has gone by.
export function trailPaint(pixels: { value: number }) {
  return new T.ShaderMaterial({
    ...overlay(true),
    uniforms: { pixels, tail: { value: 0 }, time: { value: 0 }, power: { value: 1 } },
    vertexShader: `
    attribute float born;attribute vec4 seed;
    uniform float pixels,tail,time,power;
    varying vec3 hue;varying float glow,spike;
    void main(){
      vec4 view=viewMatrix*vec4(position,1.);
      float age=tail-born+seed.y*2.2;
      float on=smoothstep(0.,.5,age);
      float pop=1.+1.7*exp(-max(age,0.)*1.5);
      float twinkle=.72+.28*sin(time*(1.1+seed.z*2.3)+seed.w*40.);
      spike=step(.86,seed.x);
      hue=seed.w<.45?vec3(.74,.87,1.):seed.w<.8?vec3(1.,.95,.84):vec3(1.,.72,.42);
      glow=on*twinkle*power*smoothstep(1.2,5.,-view.z);
      float size=(.05+.09*seed.x*seed.x+spike*.20)*pop*on;
      gl_PointSize=clamp(size*pixels*projectionMatrix[1][1]*.5/max(.1,-view.z),on>0.?1.6:0.,60.);
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader: `
    varying vec3 hue;varying float glow,spike;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float d=length(p);
      float disc=1.-smoothstep(.22,.42,d);
      float cross4=1.-smoothstep(.0,.055,abs(p.x*p.y)*6.+d*.11);
      float a=mix(disc,max(cross4,1.-smoothstep(.07,.13,d)),spike)*glow;
      if(a<.01)discard;
      gl_FragColor=vec4(hue,a);${finish}
    }`,
  });
}

// A dragon's breath: tongues of flat flame, or shards of ice.
export function breathPaint(pixels: { value: number }, fire: boolean) {
  return new T.ShaderMaterial({
    ...overlay(false),
    uniforms: {
      pixels,
      time: { value: 0 },
      mouth: { value: new T.Vector3() },
      aim: { value: new T.Vector3() },
      drift: { value: new T.Vector3() },
      span: { value: new T.Vector2(-1, -1) },
      // How fast the breath circles once it arrives, and what it circles.
      whirl: { value: 0 },
      ball: { value: 0 },
      gold: { value: 0 },
      wide: { value: 1 },
    },
    vertexShader: `
    attribute vec4 seed;
    uniform float pixels,time,whirl,ball,wide;uniform vec3 mouth,aim,drift;uniform vec2 span;
    varying float age,turn,tone;
    void main(){
      bool wound=whirl>0.;
      float period=wound?2.5+.9*seed.z:1.15+.5*seed.z;
      float cycle=(time/period+seed.w),born=time-fract(cycle)*period;
      age=fract(cycle);
      float alive=step(span.x,born)*step(born,span.y);
      vec3 way=aim-mouth,dir=normalize(way);
      vec3 side=normalize(cross(dir,vec3(.02,1.,.03))),top=cross(side,dir);
      float a=seed.x*6.2832+(${fire ? "2.4" : "-1.2"})*age,r=sqrt(seed.y);
      vec3 ring=side*cos(a)+top*sin(a);
      float run=pow(age,.72);
      vec3 p=mouth-drift*(time-born)+way*run*(.92+.1*seed.z);
      p+=ring*r*wide*(.10+run*(.75+.35*sin(time*7.+seed.w*30.)));
      ${fire ? "p+=top*age*age*.5;" : ""}
      float swell=1.;
      if(wound){
        // Each breath flies at the other, hooks past it and is wound in. Both
        // turn the same way, so two streams become one ball.
        float t=time-born,u=min(1.,t/.85),far=length(way);
        float rest=ball*mix(1.12,.84,age)+(.5+.55*seed.y)*(1.-.8*age);
        float reach=mix(rest,far,(1.-u)*(1.-u));
        float past=max(0.,t-.3),wind=whirl*past*past/(past+.45);
        float lean=(seed.x-.5)*2.3+age*(seed.y-.5)*3.4;
        vec3 e1=-dir,e2=normalize(cross(e1,vec3(0.,0.,1.))),e3=cross(e1,e2);
        vec3 bent=e2*cos(lean)+e3*sin(lean);
        p=aim+reach*(e1*cos(wind)+bent*sin(wind));
        p+=ring*r*(.1+.42*u)*(1.-.6*age);
        // It stays bright while it circles, and sinks into the ball at the end.
        swell=smoothstep(0.,.22,age)*(1.-smoothstep(.86,1.,age))*(.75+.22*ball);
        age=.04+.5*age;
      }
      turn=seed.w*6.2832+time*(seed.z-.5)*3.;tone=seed.z;
      vec4 view=viewMatrix*vec4(p,1.);
      float size=alive*wide*${fire ? "mix(.32,1.15,smoothstep(0.,.55,age))*(1.-smoothstep(.62,1.,age))" : "mix(.16,.52,smoothstep(0.,.4,age))*(1.-smoothstep(.7,1.,age))"}*(.55+.7*seed.z);
      if(wound)size=alive*swell*${fire ? "1.05" : ".6"}*(.55+.7*seed.z);
      gl_PointSize=min(size*pixels*projectionMatrix[1][1]*.5/max(.1,-view.z),220.);
      gl_Position=projectionMatrix*view;
      if(size<=.001)gl_Position=vec4(2.,2.,2.,1.);
    }`,
    fragmentShader: `
    varying float age,turn,tone;uniform float gold;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float c=cos(turn),s=sin(turn);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
      ${
        fire
          ? `float a=atan(p.y,p.x),d=length(p)*(1.+.22*sin(a*3.+turn*4.)+.1*sin(a*7.-turn*6.));
      if(d>.42)discard;
      float heat=1.-age*1.05+.22*(tone-.5)-d*.7;
      vec3 col=heat>.62?vec3(1.,.93,.62):heat>.36?vec3(1.,.62,.13):heat>.08?vec3(.92,.21,.05):vec3(.36,.05,.13);
      gl_FragColor=vec4(col,.94);`
          : `float d=abs(p.x)*(tone>.45?2.5:1.25)+abs(p.y);
      if(d>.45)discard;
      float cold=1.-age*.85+.3*(tone-.5)-(p.x>0.?.24:0.);
      vec3 col=cold>.62?vec3(.94,.99,1.):cold>.3?vec3(.48,.83,1.):vec3(.17,.42,.86);
      // The frost catches light, flake by flake, as the ball becomes a sun.
      if(tone<gold*1.15-.1)col=cold>.62?vec3(1.,.95,.7):vec3(1.,.72,.24);
      gl_FragColor=vec4(col,.92);`
      }${finish}
    }`,
  });
}

export function sunPaint() {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, gold: { value: 0 }, spin: { value: 0 } },
    vertexShader: `varying vec3 p,n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
    varying vec3 p,n;uniform float time,gold,spin;
    ${noise}
    void main(){
      float a=time*.5+spin;
      vec3 q=vec3(cos(a)*p.x-sin(a)*p.y,sin(a)*p.x+cos(a)*p.y,p.z);
      float churn=noise(q*2.4+vec3(0.,0.,time*.35))*.65+noise(q*5.6-vec3(time*.4,0.,0.))*.35;
      float rim=1.-max(0.,normalize(n).z);
      vec3 sun=churn+rim*.35>.70?vec3(1.,.60,.10):churn>.38?vec3(1.,.83,.30):vec3(1.,.97,.76);
      if(rim>.80)sun=vec3(1.,.42,.07);
      // Before it is a sun it is half frost and half flame.
      float curl=2.6*(1.-length(q.xy));
      float half1=cos(curl)*q.x-sin(curl)*q.y+.2*sin(q.y*3.1+time)+(churn-.5)*.7;
      vec3 raw=half1>0.?(churn>.5?vec3(.55,.86,1.):vec3(.95,1.,1.)):(churn>.5?vec3(.95,.27,.05):vec3(1.,.72,.2));
      gl_FragColor=vec4(mix(raw,sun,smoothstep(-.08,.08,gold*1.3-.15-churn*.9)),0.);${finish}
    }`,
  });
}
export function haloPaint() {
  return new T.ShaderMaterial({
    ...overlay(true),
    uniforms: { time: { value: 0 }, power: { value: 0 }, core: { value: 0.2 } },
    vertexShader: `varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
    varying vec2 p;uniform float time,power,core;
    void main(){
      float d=length(p),a=atan(p.y,p.x);
      if(d>1.)discard;
      float out1=max(0.,d-core)/(1.-core);
      float soft=pow(1.-out1,3.2)*.62;
      float reach=.46+.16*sin(a*7.+time*.21)+.12*sin(a*13.-time*.33);
      float rays=(1.-smoothstep(reach-.05,reach,out1))*.10+(1.-smoothstep(reach*.55-.04,reach*.55,out1))*.13;
      gl_FragColor=vec4(mix(vec3(1.,.80,.40),vec3(1.,.44,.16),smoothstep(0.,.7,out1)),(soft+rays*(1.-out1))*power);${finish}
    }`,
  });
}

// The planet starts as wound coils of white and black. Sea, land and cloud
// come through them.
export function planetPaint() {
  return new T.ShaderMaterial({
    uniforms: { form: { value: 0 }, time: { value: 0 } },
    vertexShader: `
    attribute vec3 color;
    varying vec3 vLand,vAt,vFacing,vWorld;
    void main(){
      vLand=color;vAt=normalize(position);
      vec4 world=modelMatrix*vec4(position,1.);
      vWorld=world.xyz;vFacing=normalize(mat3(modelMatrix)*position);
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `
    uniform float form,time;
    varying vec3 vLand,vAt,vFacing,vWorld;
    ${noise}
    void main(){
      vec3 p=normalize(vAt),n=normalize(vFacing);
      float warp=noise(p*2.3)*.65+noise(p*5.1)*.35;
      float wind1=p.y*5.4+atan(p.z,p.x)+warp*2.1;
      float coil=sin(wind1);
      vec3 wound=mix(vec3(.013,.010,.030),vec3(.86,.91,1.),smoothstep(-.05,.05,coil));
      wound=mix(wound,vec3(.30,.36,.62),(1.-smoothstep(.05,.12,abs(abs(coil)-.72)))*.55);
      // The dark coils sink into sea first. The white hold on longest, and
      // the last of them are the clouds.
      float turn=form*1.7-warp*.75-(coil>0.?.42:0.);
      vec3 c=mix(wound,vLand,smoothstep(-.012,.012,turn));
      c=mix(c,vec3(1.,.78,.36),(1.-smoothstep(.012,.05,abs(turn)))*(1.-smoothstep(.9,1.,form)));
      float puff=noise(p*vec3(3.4,5.2,3.4)+vec3(time*.03,0.,0.))*.7+noise(p*9.)*.3;
      c=mix(c,vec3(.94,.97,1.),smoothstep(.62,.635,puff)*smoothstep(.7,1.,form));
      vec3 light=normalize(-vWorld);
      float face=dot(n,light),lit=smoothstep(-.02,-.02+max(fwidth(face),.02),face);
      c*=mix(vec3(.20,.20,.47),vec3(1.06,1.,.88),lit);
      float edge=1.-max(0.,dot(n,normalize(cameraPosition-vWorld)));
      c=mix(c,vec3(.45,.80,1.),smoothstep(.66,.70,edge)*(.18+.42*lit)*form);
      gl_FragColor=vec4(c,1.);${finish}
    }`,
  });
}

// Two last drops, one ember and one frost, winding round each other as they
// fall. The same pair is seen from space and from the headland.
export function dropPaint(pixels: { value: number }) {
  return new T.ShaderMaterial({
    ...overlay(true),
    uniforms: {
      pixels,
      from: { value: new T.Vector3() },
      to: { value: new T.Vector3() },
      fall: { value: 0 },
      size: { value: 1 },
      power: { value: 1 },
    },
    vertexShader: `
    attribute vec2 seat;
    uniform vec3 from,to;uniform float pixels,fall,size,power;
    varying float side,glow;
    void main(){
      float u=fall-seat.y*.16;
      vec3 dir=normalize(to-from),a=normalize(cross(dir,vec3(.31,.2,.93))),b=cross(dir,a);
      float turn=u*21.+seat.x*3.14159,r=size*1.1*(1.-smoothstep(.55,1.,u))+size*.16;
      vec3 p=mix(from,to,clamp(u,0.,1.))+(a*cos(turn)+b*sin(turn))*r;
      side=seat.x;
      glow=power*step(0.,u)*step(u,1.)*(seat.y<.001?1.:.55*pow(1.-seat.y,1.6));
      vec4 view=viewMatrix*vec4(p,1.);
      gl_PointSize=min(size*(seat.y<.001?1.9:.62*(1.-seat.y)+.08)*pixels*projectionMatrix[1][1]*.5/max(.1,-view.z),420.);
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader: `
    varying float side,glow;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float a=(pow(max(0.,1.-d),2.4)*.8+(1.-smoothstep(.16,.24,d)))*glow;
      if(a<.004)discard;
      vec3 c=side>.5?vec3(1.,.52,.14):vec3(.45,.82,1.);
      gl_FragColor=vec4(mix(c,vec3(1.,.98,.93),1.-smoothstep(.12,.3,d)),a);${finish}
    }`,
  });
}

// Sparks that gather into the shape of someone lying in the grass. A few stay
// up, and drain into their eyes.
export function motePaint(pixels: { value: number }) {
  return new T.ShaderMaterial({
    ...overlay(true),
    uniforms: {
      pixels,
      time: { value: 0 },
      gather: { value: 0 },
      drain: { value: 0 },
      power: { value: 0 },
      feet: { value: new T.Vector3() },
      along: { value: new T.Vector3() },
      top: { value: new T.Vector3() },
      eyes: { value: [new T.Vector3(), new T.Vector3()] },
    },
    vertexShader: `
    attribute vec4 seed;attribute float last;
    uniform float pixels,time,gather,drain,power;uniform vec3 feet,along,top;uniform vec3 eyes[2];
    varying float side,glow;
    void main(){
      side=step(.5,fract(seed.w*7.));
      vec3 across=cross(along,top);
      float body=seed.x*1.72,wide=body>1.4?.13:body>.75?.24:.17;
      vec3 rest=feet+along*body+across*(seed.y*2.-1.)*wide+top*(.16+.22*seed.z);
      float a=seed.w*6.2832+time*(.5+seed.z);
      vec3 cloud=feet+along*.9+(along*cos(a)+across*sin(a))*(.5+2.6*seed.y)+top*(.15+2.4*seed.z*seed.z);
      float in1=smoothstep(seed.z*.35,.65+seed.z*.35,gather);
      vec3 p=mix(cloud,rest,in1);
      float settled=smoothstep(.75,1.,gather);
      glow=1.-settled*(1.-last);
      // The ones that linger hang low over the chest and turn slowly.
      vec3 hang=feet+along*(1.0+.5*seed.x)+(along*cos(a*.6)+across*sin(a*.6))*(.18+.34*seed.y)+top*(.62+.36*seed.z);
      p=mix(p,hang,settled*last);
      float go=clamp(drain*1.55-seed.x*.55,0.,1.);
      vec3 eye=side>.5?eyes[0]:eyes[1];
      vec3 lift=top*.26*sin(go*3.14159)+across*.12*sin(go*6.2832+seed.w*6.);
      p=mix(p,eye,go*go*(3.-2.*go))+lift*last*step(.001,go);
      glow*=1.-smoothstep(.93,1.,go);
      glow*=power*(.6+.4*sin(time*5.+seed.w*50.));
      vec4 view=viewMatrix*vec4(p,1.);
      gl_PointSize=min((.035+.05*seed.y)*mix(1.,.55,go)*2.*pixels*projectionMatrix[1][1]*.5/max(.1,-view.z),90.);
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader: `
    varying float side,glow;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float a=(pow(max(0.,1.-d),2.)*.7+1.-smoothstep(.2,.32,d))*glow;
      if(a<.005)discard;
      vec3 c=side>.5?vec3(1.,.55,.16):vec3(.5,.85,1.);
      gl_FragColor=vec4(mix(c,vec3(1.),.7*(1.-smoothstep(.1,.3,d))),a);${finish}
    }`,
  });
}

// A light in each eye, and one where the drops land.
export function gleamPaint(pixels: { value: number }) {
  return new T.ShaderMaterial({
    ...overlay(true),
    depthTest: false,
    uniforms: {
      pixels,
      eyes: { value: [new T.Vector3(), new T.Vector3()] },
      land: { value: new T.Vector3() },
      gaze: { value: 0 },
      bloom: { value: 0 },
    },
    vertexShader: `
    attribute float seat;
    uniform float pixels,gaze,bloom;uniform vec3 land;uniform vec3 eyes[2];
    varying float which,glow;
    void main(){
      which=seat;
      vec3 p=seat<.5?eyes[0]:seat<1.5?eyes[1]:land;
      glow=seat<1.5?gaze:bloom;
      vec4 view=viewMatrix*vec4(p,1.);
      float size=seat<1.5?.11+.05*gaze:1.2+4.6*bloom;
      gl_PointSize=glow>0.?min(size*pixels*projectionMatrix[1][1]*.5/max(.1,-view.z),900.):0.;
      gl_Position=projectionMatrix*view;
      if(glow<=0.)gl_Position=vec4(2.,2.,2.,1.);
    }`,
    fragmentShader: `
    varying float which,glow;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      vec3 c=which<.5?vec3(1.,.62,.2):which<1.5?vec3(.5,.88,1.):mix(vec3(1.,.95,.84),vec3(.72,.78,1.),smoothstep(.1,.8,d));
      gl_FragColor=vec4(c,pow(max(0.,1.-d),1.8)*glow);${finish}
    }`,
  });
}

// A flat colour over the whole frame, for a breath of dark or light.
export function veilPaint() {
  return new T.ShaderMaterial({
    ...overlay(false),
    depthTest: false,
    uniforms: { tone: { value: new T.Color(0x03061a) }, cover: { value: 1 } },
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform vec3 tone;uniform float cover;void main(){gl_FragColor=vec4(tone,cover);${finish}}`,
  });
}
