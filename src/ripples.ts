import * as T from "three";

// Rim-lit bubbles in one camera-facing draw, with a hollow centre so a
// plume of bubbles can pass in front of a clue without hiding its shape.
export function spray(count: number) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main(){
        vec4 mv=modelViewMatrix*instanceMatrix[3];
        st=position.xy;
        mv.xy+=st*length(instanceMatrix[0].xyz);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      varying vec2 st;
      void main(){
        float d=length(st);
        float rim=smoothstep(.62,.93,d);
        float glint=1.-smoothstep(.09,.23,length(st-vec2(-.39,.39)));
        float fade=1.-smoothstep(.9,1.,d);
        vec3 col=mix(vec3(.26,.81,1.),vec3(.92,1.,1.),max(glint,rim));
        gl_FragColor=vec4(col,fade*(.15+.72*rim+.8*glint));
      }
    `,
  });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(2, 2), mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

export function sonar() {
  const wave = new T.Mesh(
    new T.SphereGeometry(1, 36, 18),
    new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { strength: { value: 0 } },
      vertexShader: `
      varying vec3 eye,axis;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=-mv.xyz;
        axis=normalMatrix*normal;
        gl_Position=projectionMatrix*mv;
      }
    `,
      fragmentShader: `
      varying vec3 eye,axis;
      uniform float strength;
      void main(){
        float rim=1.-abs(dot(normalize(eye),normalize(axis)));
        float gleam=.066+.78*pow(rim,4.)+.37*pow(rim,32.);
        gl_FragColor=vec4(.38,.91,1.,strength*gleam*(gl_FrontFacing?1.:.45));
      }
    `,
    }),
  );
  return wave;
}

// Expanding amber fractures read differently from a spherical echo pulse.
export function tremor() {
  const geo = new T.RingGeometry(0.74, 1, 80, 1);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const k = (i % 81) / 80;
    const scale = 0.98 + 0.026 * Math.sin(k * 44 * Math.PI) + 0.04 * Math.sin(k * 24 * Math.PI);
    pos.setXY(i, pos.getX(i) * scale, pos.getY(i) * scale);
  }
  return new T.Mesh(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { strength: { value: 0 } },
      vertexShader: `
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 p;
      uniform float strength;
      void main(){
        float r=length(p);
        float a=(1.-smoothstep(.0,.046,abs(r-.94)))+.65*(1.-smoothstep(.0,.022,abs(r-.79)));
        gl_FragColor=vec4(1.,.72,.27,a*strength);
      }
    `,
    }),
  );
}

// Sits on the surface even when Drip is treading water with the root below it.
export function foam() {
  return new T.Mesh(
    new T.PlaneGeometry(3.3, 3.3),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      uniforms: { phase: { value: 0 }, speed: { value: 0 } },
      vertexShader: `
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 p;
      uniform float phase,speed;
      void main(){
        float a=atan(p.y,p.x);
        float run=phase*3.8;
        float d=length(p)+.017*sin(7.*a+run)+.026*sin(a*5.-run*.68);
        float ring=.45+.063*sin(phase*3.);
        float rim=1.-smoothstep(.016,.045+.05*speed,abs(d-ring));
        float edge=1.-smoothstep(.008,.027,abs(d-.74-.055*cos(phase*3.)));
        float lace=.54+.45*sin(9.*a-2.*run+sin(5.*a+run));
        float glow=1.-smoothstep(.3,.86,d);
        gl_FragColor=vec4(.79,.99,1.,glow*.24+rim*(.45+.39*lace)+edge*(.34+speed*.5)*lace);
      }
    `,
    }),
  );
}
