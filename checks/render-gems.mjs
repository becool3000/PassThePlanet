// Regenerate the small, transparent Journal strip from the game's own
// crystal geometry and shaders. Runtime costs one image and no extra GL context.
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { createServer } from "vite";
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({
  cacheDir: "node_modules/.vite-cuts",
  server: { host: "127.0.0.1", port: 4198, hmr: false, watch: null },
  plugins: [
    {
      name: "gem-art",
      transformIndexHtml: {
        order: "pre",
        handler() {
          return `<html><link rel="icon" href="data:,"><body><script type="module">
      import * as T from "three";
      import {crystal,jewel} from "./src/gems.ts";
      import {gems} from "./src/atlas.ts";
      const camera=new T.OrthographicCamera(-3,3,.5,-.5,.1,100);
      camera.position.set(0,1.85,7);camera.lookAt(0,0,0);
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
      const scene=new T.Scene(),obj=new T.Object3D();
      renderer.setSize(6*160,160);
      gems.forEach(({color},i)=>{
        const gem=new T.InstancedMesh(jewel(i),crystal(i,color),1);
        obj.position.set(i-2.5,.041,0);
        obj.rotation.y=.434+i*.45;
        obj.scale.setScalar([1.33,1.22,1.275,1.14,1.24,1.075][i]);
        obj.updateMatrix();
        gem.setMatrixAt(0,obj.matrix);
        scene.add(gem);
      });
      renderer.render(scene,camera);
      window.strip=renderer.domElement.toDataURL("image/webp",.982);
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
  await page.goto(server.resolvedUrls.local[0]);
  const b64 = await page.evaluate(() => window.strip);
  if (!b64?.startsWith("data:image/webp;base64,")) throw Error("Cannot export artwork");
  const file = Buffer.from(b64.split(",")[1], "base64");
  if (file.length < 5000) throw Error("Unexpected empty render");
  await writeFile(new URL("../src/gem-cuts.webp", import.meta.url), file);
  console.log("Rendered src/gem-cuts.webp", file.length, "bytes");
} finally {
  await browser.close();
  await server.close();
}
