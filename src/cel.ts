// Figures are drawn the way an animator paints them: one flat colour, one
// shadow with a hard edge, and a fine dark line round every shape.
import * as T from "three";
import { smoothNormals } from "./glb";

export const INK = 0x2b2030;

// Solen's light belongs to the whole planet. Every lit material in the game
// ends its lighting with this step: the smooth falloff becomes two flat
// planes, cast shadows join the shaded one, gloss goes, and shade stays a warm
// mauve. Surfaces that paint their own planes can read celSun and celGrey.
const celGLSL = `
#if defined(LAMBERT) || defined(PHONG)
  #if NUM_DIR_LIGHTS > 0
  vec3 sunHue=directionalLights[0].color;
  #else
  vec3 sunHue=vec3(1.);
  #endif
  vec3 celBase=max(diffuseColor.rgb,vec3(1e-3));
  vec3 celAir=reflectedLight.indirectDiffuse/celBase;
  float celGrey=dot(celAir,vec3(.3333));
  float celSun=dot(reflectedLight.directDiffuse,vec3(1.))*PI/(dot(diffuseColor.rgb*sunHue,vec3(1.))+1e-4);
  #if NUM_DIR_LIGHTS > 0
  float celEdge=max(fwidth(celSun),.012);
  float celLit=smoothstep(.27-celEdge,.27+celEdge,celSun);
  // Lamps still add their own glow over the two planes.
  vec3 celLamp=max(reflectedLight.directDiffuse/celBase-sunHue*RECIPROCAL_PI,vec3(0.));
  reflectedLight.directDiffuse=diffuseColor.rgb*(sunHue*RECIPROCAL_PI*.86*celLit+celLamp);
  reflectedLight.indirectDiffuse=diffuseColor.rgb*mix(celAir,vec3(celGrey),.55)*mix(vec3(.96,.85,.90),vec3(1.),celLit);
  reflectedLight.directSpecular=vec3(0.);
  #endif
#endif
`;
if (!T.ShaderChunk.lights_fragment_end.includes("celSun")) T.ShaderChunk.lights_fragment_end += celGLSL;

// Solen carries a line of their own. While the ink pass runs, this is 0 and
// tells it to leave them alone. See src/ink.ts.
export const screenLine = { value: 1 };

// Loose dabs of a flat brush. Each covers the ones below it and carries a
// tone from -1 to 1. They melt into one wash before they are too small to see.
export const dabGLSL = `
float dabs(vec2 q){
  vec2 w=fwidth(q),c=floor(q);
  if(max(w.x,w.y)>.7)return 0.;
  float tone=0.,top=-1.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 at=c+vec2(float(i),float(j));
    vec3 h=fract(sin(vec3(dot(at,vec2(127.1,311.7)),dot(at,vec2(269.5,183.3)),dot(at,vec2(419.2,371.9))))*43758.5453);
    vec2 d=q-at-.5-(h.xy-.5)*.8;
    float a=(h.z-.5)*1.3,s=sin(a),k=cos(a);
    d=vec2(k*d.x-s*d.y,s*d.x+k*d.y)*vec2(.78,1.32);
    d+=.05*sin(d.yx*17.+h.xy*6.);
    float over=fract(h.x*7.+h.z*3.);
    if(dot(d,d)<.44&&over>top){top=over;tone=h.y*2.-1.;}
  }
  return tone*(1.-smoothstep(.16,.7,max(w.x,w.y)));
}
`;

export type Dyes = { value: T.Color[] };
// The skirt of the tunic gives way to a rising knee. The four numbers are the
// push at the hem: front left, front right, back left and back right.
export type Drape = { value: T.Vector4 };
const drapeGLSL = `
  float hang=clamp((.3-position.y)/.3,0.,1.);
  vec2 legs=vec2(smoothstep(.07,-.09,position.x),smoothstep(-.07,.09,position.x));
  transformed.z+=hang*(dot(legs,drape.zw)*smoothstep(0.,.09,position.z)-dot(legs,drape.xy)*smoothstep(0.,.09,-position.z));
`;
// `dyes` recolours marked cloth in play. `face` draws the expression sheet
// across the front of the head: xy is the cell, counted from the top left.
export function cel(
  dyes?: Dyes,
  face?: { sheet: { value: T.Texture | null }; cell: { value: T.Vector2 }; kindled: { value: number } },
  drape?: Drape,
) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.customProgramCacheKey = () =>
    "cel" + (dyes ? "-dye" + dyes.value.length : "") + (face ? "-face" : "") + (drape ? "-drape" : "");
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.screenLine = screenLine;
    if (dyes) shader.uniforms.dyes = dyes;
    if (drape) shader.uniforms.drape = drape;
    if (face) {
      shader.uniforms.faceSheet = face.sheet;
      shader.uniforms.faceCell = face.cell;
      shader.uniforms.kindled = face.kindled;
    }
    shader.vertexShader =
      (dyes ? `attribute float dye;uniform vec3 dyes[${dyes.value.length}];\n` : "") +
      (face ? "varying vec3 facePos;\n" : "") +
      (drape ? "uniform vec4 drape;\n" : "") +
      shader.vertexShader
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (drape ? drapeGLSL : ""))
        .replace(
          "#include <color_vertex>",
          "#include <color_vertex>\n" +
            (dyes ? "int cloth=int(dye+.5);if(cloth>0)vColor.rgb=dyes[cloth-1];\n" : "") +
            (face ? "facePos=position;\n" : ""),
        );
    shader.fragmentShader =
      "uniform float screenLine;\n" +
      (face ? "varying vec3 facePos;uniform sampler2D faceSheet;uniform vec2 faceCell;uniform float kindled;\n" : "") +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n" +
            (face
              ? `vec2 faceUv=vec2(.5-facePos.x/.46,(facePos.y+.25)/.46);
      vec2 faceAt=vec2((faceUv.x+faceCell.x)*.25,(faceUv.y+1.-faceCell.y)*.5);
      vec4 drawn=texture2D(faceSheet,faceAt);
      if(kindled<1.&&faceCell.x+faceCell.y<.5){
        // Before the last sparks reach them both irises are plain brown. The
        // frost and the ember then spread outward from each pupil.
        vec2 spot=vec2(faceUv.x,1.-faceUv.y)*512.,mid=vec2(spot.x<256.?170.:342.,283.);
        float out1=length((spot-mid)/vec2(26.,38.)),front=kindled*1.3-.15;
        if(out1<1.&&spot.y>250.&&length(spot-mid-vec2(10.,-17.))>8.){
          vec3 plain=length((spot-mid+vec2(0.,4.))/vec2(17.,27.))<1.?vec3(.023,.010,.013):vec3(.102,.034,.019);
          vec3 spark=spot.x<256.?vec3(.62,.92,1.):vec3(1.,.42,.06);
          drawn.rgb=mix(drawn.rgb,plain,smoothstep(front-.03,front+.03,out1));
          drawn.rgb=mix(drawn.rgb,spark,1.-smoothstep(.04,.13,abs(out1-front)));
        }
      }
      float onFace=step(facePos.z,-.05)*step(.06,faceUv.x)*step(faceUv.x,.94)*step(.03,faceUv.y)*step(faceUv.y,.97);
      diffuseColor.rgb=mix(diffuseColor.rgb,drawn.rgb,drawn.a*onFace);`
              : ""),
        )
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a=screenLine;");
  };
  return mat;
}

export function inkLine(color = INK, drape?: Drape) {
  const ink = new T.MeshBasicMaterial({ color, side: T.BackSide });
  ink.customProgramCacheKey = () => "ink-line" + (drape ? "-drape" : "");
  ink.onBeforeCompile = (shader) => {
    if (drape) shader.uniforms.drape = drape;
    shader.uniforms.screenLine = screenLine;
    shader.fragmentShader =
      "uniform float screenLine;\n" +
      shader.fragmentShader.replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a=screenLine;");
    // Hold the line near two pixels at play distance and let it thin far away.
    shader.vertexShader =
      "attribute vec3 inkNormal;\n" +
      (drape ? "uniform vec4 drape;\n" : "") +
      shader.vertexShader
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (drape ? drapeGLSL : ""))
        .replace(
          "#include <project_vertex>",
          `vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
      vec3 away=normalize(normalMatrix*inkNormal);
      float reach=projectionMatrix[3][3]>.5?.0085:min(-mvPosition.z,16.)*.0021;
      mvPosition.xyz+=away*reach;
      gl_Position=projectionMatrix*mvPosition;`,
        );
  };
  return ink;
}
const plain = inkLine();

// Add the ink line to a finished mesh. It shares the mesh's shape and moves
// with it, and it never casts a shadow of its own.
export function inked<M extends T.Mesh>(mesh: M, drape?: Drape) {
  if (!mesh.geometry.getAttribute("inkNormal")) smoothNormals(mesh.geometry);
  const outline = new T.Mesh(mesh.geometry, drape ? inkLine(INK, drape) : plain);
  outline.name = "ink";
  mesh.add(outline);
  return mesh;
}
