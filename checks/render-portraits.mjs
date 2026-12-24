// Bake Journal portraits from the same models and materials seen in play.
// This happens offline so the menu needs no second WebGL context on a phone.
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { createServer } from "vite";
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({
  cacheDir: "node_modules/.vite-portraits",
  server: { host: "127.0.0.1", port: 4197, hmr: false, watch: null },
  plugins: [
    {
      name: "portrait-art",
      transformIndexHtml: {
        order: "pre",
        handler() {
          return `<html><link rel="icon" href="data:,"><body><script type="module">
      import * as T from "three";
      import {createDrip} from "./src/drip.ts";
      import {faceReady} from "./src/expression.ts";
      import {inked} from "./src/cel.ts";
      import {Motion} from "./src/motion.ts";
      import {teacher,local} from "./src/locals.ts";
      import {gloop} from "./src/gloops.ts";
      import {critter,flap} from "./src/critters.ts";
      import {species} from "./src/wildlife.ts";
      await faceReady;
      let rows=5;
      const size=256;
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
      const scene=new T.Scene();
      renderer.setSize(4*size,rows*size);
      renderer.setScissorTest(true);
      const sun=new T.DirectionalLight(0xffefd2,2.2);
      sun.position.set(-7.2,9.2,7.2);
      const fill=new T.HemisphereLight(0xfffbff,0xf2cfba,1.72);
      scene.add(sun,fill);
      // In play the ink pass outlines these. A portrait has no such pass.
      function outlined(obj){
        const shapes=[];
        obj.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.transparent)shapes.push(o)});
        for(const o of shapes)inked(o);
        return obj;
      }
      function portrait(obj,tile,scale,y,angle){
        const camera=new T.OrthographicCamera(-scale,scale,scale,-scale,.1,64);
        camera.position.set(0,y+2,14);
        camera.lookAt(0,y,0);
        const x=tile%4*size,b=(rows-1-Math.floor(tile/4))*size;
        renderer.setViewport(x,b,size,size);
        renderer.setScissor(x,b,size,size);
        obj.rotation.y=angle;
        scene.add(obj);
        renderer.render(scene,camera);
        scene.remove(obj);
      }
      const right=new T.Vector3(1,0,0),forward=new T.Vector3(0,0,-1);
      for(const [id,name] of ["base","water","air","rock","base","forest","fire","ice","star"].entries()){
        const obj=new T.Group(),model=createDrip(obj),m=new Motion();
        m.skills={dive:true,pound:true,glide:true,vine:true,kindle:true,skate:true,orbit:true};
        m.choose(name);
        m.crown=id===4;
        for(let j=0;j<65;j++)model.animate(1+j/60,1/60,m,right,forward,true);
        model.warmup(false);
        model.animate(2.1,1/60,m,right,forward,true);
        portrait(obj,id===4?11:id>4?id+7:id,id>=4?.74:.62,id>=4?1.5:1.38,id===2?-.28:.31);
      }
      for(const [id,f] of ["water","air","rock"].entries()){
        const actor=teacher(f);
        portrait(actor.body,4+id,[2.21,2.19,1.59][id],[1.99,1.395,1.28][id],.19);
        const person=local(id).body;
        person.children.find(c=>c.isSprite).visible=false;
        portrait(person,8+id,1.33,.72,id===1?-.33:.21);
      }
      for(const [i,f] of ["forest","fire","ice","star"].entries()){
        portrait(teacher(f).body,16+i,[1.69,1.67,1.53,2.01][i],[1.38,1.24,1.21,1.46][i],.19);
      }
      portrait(outlined(gloop()),7,.71,.515,-.25);
      window.strip=renderer.domElement.toDataURL("image/webp",.925);
      // A separate sheet keeps the original order for Drip and the mentors.
      rows=3;
      renderer.setSize(4*size,rows*size);
      const half=[1.102,1.381,1.07,1.14,1.148,1.01,.806,.838,.897,1.1,1.173,1.092];
      for(const [i,key] of species.entries()){
        const obj=critter(key);
        flap(obj,key,1.143,.16,true);
        outlined(obj);
        portrait(obj,i,half[i],key==="star"?-.138:.057,.33);
      }
      window.animals=renderer.domElement.toDataURL("image/webp",.92);
      renderer.dispose();
    </script></body></html>`;
        },
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (e) => {
    if (e.type() === "error") console.error(e.text());
  });
  await page.goto(server.resolvedUrls.local[0], { timeout: 120000 });
  await page.waitForFunction("window.animals");
  for (const [name, b64] of Object.entries(
    await page.evaluate(() => ({ portraits: window.strip, animals: window.animals })),
  )) {
    if (!b64?.startsWith("data:image/webp;base64,")) throw Error("Cannot export artwork");
    const file = Buffer.from(b64.split(",")[1], "base64");
    if (file.length < 5000) throw Error("Unexpected empty render");
    await writeFile(new URL("../src/" + name + ".webp", import.meta.url), file);
    console.log("Rendered", name + ".webp", file.length, "bytes");
  }
} finally {
  await browser.close();
  await server.close();
}
