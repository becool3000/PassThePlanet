// The ink line for everything except Solen, who carries a line of their own.
// The world is drawn into a frame that keeps its depth. A second pass finds
// where one shape stands in front of another, or folds sharply, and inks it.
//
// A surface says how much line it takes in the alpha it writes: 1 is every
// outline and fold, 0.5 is outlines only, and 0 is none.
import * as T from "three";
import { INK, screenLine } from "./cel";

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
  screenLine.value = 0;

  function resize(smooth: boolean) {
    renderer.getDrawingBufferSize(size);
    const samples = smooth ? 4 : 0;
    if (frame.samples !== samples) {
      frame.samples = samples;
      frame.dispose();
    }
    frame.setSize(size.x, size.y);
  }
  // @frame-begin
  function render(scene: T.Scene, camera: T.PerspectiveCamera) {
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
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
    renderer.info.autoReset = true;
  }
  // @frame-end
  return { resize, render };
}
