// Figures are drawn the way an animator paints them: one flat colour, one
// shadow with a hard edge, and a fine dark line round every shape.
import * as T from "three";
import { smoothNormals } from "./glb";

export const INK = 0x2b2030;

// Replace the smooth falloff of a Lambert surface with two flat planes. The
// cast shadow joins the shaded plane, and shade stays a warm mauve colour.
export const celGLSL = `
  #if NUM_DIR_LIGHTS > 0
  vec3 sunHue=directionalLights[0].color;
  #else
  vec3 sunHue=vec3(1.4);
  #endif
  float celSun=dot(reflectedLight.directDiffuse,vec3(1.))*PI/(dot(diffuseColor.rgb*sunHue,vec3(1.))+1e-4);
  float celEdge=max(fwidth(celSun),.012);
  float celLit=smoothstep(.27-celEdge,.27+celEdge,celSun);
  vec3 celAir=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(1e-3));
  float celGrey=dot(celAir,vec3(.3333));
  outgoingLight=diffuseColor.rgb*(mix(celAir,vec3(celGrey),.55)*mix(vec3(.93,.80,.95),vec3(1.),celLit)
    +sunHue*RECIPROCAL_PI*.86*celLit)+totalEmissiveRadiance;
`;

// Loose dabs of a flat brush. Each covers the ones below it and carries a
// tone from -1 to 1. They melt into one wash before they are too small to see.
export const dabGLSL = `
float dabs(vec2 q){
  vec2 c=floor(q);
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
  vec2 w=fwidth(q);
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
  face?: { sheet: { value: T.Texture | null }; cell: { value: T.Vector2 } },
  drape?: Drape,
) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.customProgramCacheKey = () =>
    "cel" + (dyes ? "-dye" + dyes.value.length : "") + (face ? "-face" : "") + (drape ? "-drape" : "");
  mat.onBeforeCompile = (shader) => {
    if (dyes) shader.uniforms.dyes = dyes;
    if (drape) shader.uniforms.drape = drape;
    if (face) {
      shader.uniforms.faceSheet = face.sheet;
      shader.uniforms.faceCell = face.cell;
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
      (face ? "varying vec3 facePos;uniform sampler2D faceSheet;uniform vec2 faceCell;\n" : "") +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n" +
            (face
              ? `vec2 faceUv=vec2(.5-facePos.x/.46,(facePos.y+.25)/.46);
      vec2 faceAt=vec2((faceUv.x+faceCell.x)*.25,(faceUv.y+1.-faceCell.y)*.5);
      vec4 drawn=texture2D(faceSheet,faceAt);
      float onFace=step(facePos.z,-.05)*step(.06,faceUv.x)*step(faceUv.x,.94)*step(.03,faceUv.y)*step(faceUv.y,.97);
      diffuseColor.rgb=mix(diffuseColor.rgb,drawn.rgb,drawn.a*onFace);`
              : ""),
        )
        .replace("#include <opaque_fragment>", celGLSL + "\n#include <opaque_fragment>");
  };
  return mat;
}

function line(drape?: Drape) {
  const ink = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
  ink.customProgramCacheKey = () => "ink-line" + (drape ? "-drape" : "");
  ink.onBeforeCompile = (shader) => {
    if (drape) shader.uniforms.drape = drape;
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
const plain = line();

// Add the ink line to a finished mesh. It shares the mesh's shape and moves
// with it, and it never casts a shadow of its own.
export function inked<M extends T.Mesh>(mesh: M, drape?: Drape) {
  if (!mesh.geometry.getAttribute("inkNormal")) smoothNormals(mesh.geometry);
  const outline = new T.Mesh(mesh.geometry, drape ? line(drape) : plain);
  outline.name = "ink";
  mesh.add(outline);
  return mesh;
}
