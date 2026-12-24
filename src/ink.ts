// The ink line for everything except Caelumbra, who carries a line of their own.
// The world is drawn into a frame that keeps its depth. A second pass finds
// where one shape stands in front of another, or folds sharply, and inks it.
//
// A surface says how much line it takes in the alpha it writes: 1 is every
// outline and fold, 0.5 is outlines only, and 0 is none.
import * as T from "three";
import { INK, screenLine } from "./cel";

// The strongest blur, at the very top and bottom. 0 turns the lens off.
const softest = 4.2;

export function createInk(renderer: T.WebGLRenderer) {
  const size = new T.Vector2();
  const frame = new T.WebGLRenderTarget(4, 4, { samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
  // Hold finished display colour, exactly as the page would show it. The flag
  // makes Three apply tone mapping here, so blending matches a direct draw.
  frame.texture.colorSpace = T.SRGBColorSpace;
  frame.texture.internalFormat = "RGBA8";
  frame.texture.generateMipmaps = false;
  (frame as T.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  const tone = new T.Color(INK).convertLinearToSRGB();
  const uniforms = {
    picture: { value: frame.texture },
    depths: { value: frame.depthTexture },
    lens: { value: new T.Vector4() },
    ink: { value: new T.Vector3(tone.r, tone.g, tone.b) },
  };
  const sheet = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms,
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `
      uniform sampler2D picture;
      uniform highp sampler2D depths;
      uniform vec4 lens; // near, far, metres across one pixel a metre away, fog
      uniform vec3 ink;
      // One over the distance runs straight across any flat surface, so a
      // bend in it is always a real edge, however steep the view.
      float nearness(ivec2 p){
        return mix(1./lens.x,1./lens.y,texelFetch(depths,clamp(p,ivec2(0),textureSize(depths,0)-1),0).r);
      }
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        vec4 c=texelFetch(picture,p,0);
        gl_FragColor=vec4(c.rgb,1.);
        float here=nearness(p),z=1./here;
        if(c.a<.2||z>240.)return;
        int r=max(1,int(float(textureSize(picture,0).y)/720.+.5));
        vec4 bend=vec4(
          nearness(p+ivec2(r,0))+nearness(p-ivec2(r,0)),
          nearness(p+ivec2(0,r))+nearness(p-ivec2(0,r)),
          nearness(p+ivec2(r,r))+nearness(p-ivec2(r,r)),
          nearness(p+ivec2(r,-r))+nearness(p-ivec2(r,-r)));
        bend=max(vec4(0.),2.-bend/here);
        vec4 outline=smoothstep(vec4(.05),vec4(.13),bend*z)*smoothstep(vec4(.003),vec4(.006),bend);
        vec4 fold=smoothstep(vec4(1.1),vec4(2.3),bend/(lens.z*float(r)));
        float edge=min(1.,dot(outline,vec4(.42)));
        float crease=min(1.,dot(fold,vec4(.36)))*.6*smoothstep(.93,.99,c.a)*(1.-smoothstep(12.,42.,z));
        float haze=lens.w*z;
        float line=max(edge*smoothstep(.25,.48,c.a),crease)*(1.-smoothstep(70.,240.,z))*exp(-haze*haze);
        gl_FragColor.rgb=mix(c.rgb,ink,line*.88);
      }`,
    }),
  );
  sheet.frustumCulled = false;
  const page = new T.Scene(),
    flat = new T.Camera();
  page.add(sheet);
  // A tilted lens over the finished picture. A band around Caelumbra stays sharp
  // and the top and bottom soften, so the planet looks small enough to hold.
  const drawn = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }),
    halfway = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const glass = {
    picture: { value: drawn.texture as T.Texture },
    way: { value: new T.Vector2(1, 0) },
    focus: { value: 0.5 },
    tilt: { value: 0 },
  };
  const pane = new T.Mesh(
    sheet.geometry,
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: glass,
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `
      uniform sampler2D picture;
      uniform vec2 way;
      uniform float focus,tilt;
      void main(){
        vec2 size=vec2(textureSize(picture,0)),at=gl_FragCoord.xy/size;
        // How far one step of the blur reaches, in pixels of a 720 line frame.
        float reach=tilt*${softest.toFixed(2)}*smoothstep(.13,.52,abs(at.y-focus))*size.y/720.;
        if(reach<.3){gl_FragColor=vec4(texelFetch(picture,ivec2(gl_FragCoord.xy),0).rgb,1.);return;}
        vec3 sum=vec3(0.);
        float all=0.;
        for(int i=-6;i<=6;i++){
          float k=float(i),w=exp(-k*k*.125);
          sum+=w*texture2D(picture,at+way*k*.5*reach/size).rgb;
          all+=w;
        }
        gl_FragColor=vec4(sum/all,1.);
      }`,
    }),
  );
  pane.frustumCulled = false;
  const lensPage = new T.Scene();
  lensPage.add(pane);
  screenLine.value = 0;

  function resize(smooth: boolean) {
    renderer.getDrawingBufferSize(size);
    const samples = smooth ? 4 : 0;
    if (frame.samples !== samples) {
      frame.samples = samples;
      frame.dispose();
    }
    frame.setSize(size.x, size.y);
    drawn.setSize(size.x, size.y);
    halfway.setSize(size.x, size.y);
  }
  // @frame-begin
  // `focus` is the height of the sharp band on the page, from 0 at the foot.
  function render(scene: T.Scene, camera: T.PerspectiveCamera, tilt = 0, focus = 0.5) {
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    const tilted = tilt > 0.01;
    renderer.setRenderTarget(tilted ? drawn : null);
    const fog = scene.fog as T.FogExp2 | null;
    uniforms.lens.value.set(
      camera.near,
      camera.far,
      (2 * Math.tan((camera.fov * Math.PI) / 360)) / frame.height,
      fog ? fog.density : 0,
    );
    // Keep the frame's own counts in the diagnostics.
    renderer.info.autoReset = false;
    renderer.render(page, flat);
    if (tilted) {
      glass.tilt.value = tilt;
      glass.focus.value = focus;
      glass.picture.value = drawn.texture;
      glass.way.value.set(1, 0);
      renderer.setRenderTarget(halfway);
      renderer.render(lensPage, flat);
      glass.picture.value = halfway.texture;
      glass.way.value.set(0, 1);
      renderer.setRenderTarget(null);
      renderer.render(lensPage, flat);
    }
    renderer.info.autoReset = true;
  }
  // @frame-end
  return { resize, render };
}
