const { chromium } = require("playwright"); const { spawn } = require("child_process");
// Usage: node checks/music-match.cjs <folder with Tiny Throttle index.html>
const TT = process.argv[2];
const s1 = spawn("npx", ["vite","preview","--port","4182","--strictPort"], { stdio:"ignore", cwd:"/tmp/claude-0/ptp/repo" });
const s2 = spawn("python3", ["-m","http.server","4183"], { stdio:"ignore", cwd:TT });
(async () => { await new Promise(r=>setTimeout(r,3000));
 const b = await chromium.launch({ args:["--use-gl=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"] });
 const get = async (url, wait) => { const p = await b.newPage(); p.on("pageerror", e=>{}); await p.goto(url); await p.waitForTimeout(3000);
   await p.mouse.click(200,200); await p.keyboard.press("KeyX"); await p.keyboard.press("Enter");
   const out=[]; for (let k=0;k<4;k++){ const lv=[0,0,0,0]; lv[k]=1; let r=null; for(let i=0;i<120&&!r;i++){ r=await p.evaluate(l=>{try{return window.__game&&__game.musicPcm?__game.musicPcm(l):null}catch(e){return null}}, lv); if(!r) await p.waitForTimeout(500);} out.push(r);} await p.close(); return out; };
 const a = await get("http://localhost:4182/"); const t = await get("http://localhost:4183/index.html");
 const names=["drums","bass","pad","lead"];
 for (let k=0;k<4;k++){ if(!a[k]||!t[k]){console.log(names[k],"missing", !!a[k], !!t[k]); continue;}
  const A=Buffer.from(a[k].b64,"base64"), B=Buffer.from(t[k].b64,"base64");
  const x=new Int16Array(A.buffer,A.byteOffset,A.length/2), y=new Int16Array(B.buffer,B.byteOffset,B.length/2);
  let m=0,n=Math.min(x.length,y.length); for(let i=0;i<n;i++) m=Math.max(m,Math.abs(x[i]-y[i]));
  console.log(names[k], "samples", x.length, y.length, "max diff", m, m<=2&&x.length===y.length?"PASS":"FAIL"); }
 await b.close(); s1.kill(); s2.kill(); })();
