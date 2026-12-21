// Wait for the production server itself. Killing an npx parent could leave
// the preview child alive and make a later run silently test an older build.
import { preview } from "vite";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

export async function openBuild(port, extraArgs = []) {
  const server = await preview({
    build: { outDir: process.env.PTP_DIST || "dist" },
    preview: { host: "127.0.0.1", port, strictPort: true, open: false },
  });
  try {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", ...extraArgs],
    });
    const url = server.resolvedUrls.local[0];
    return {
      browser,
      url,
      async close() {
        try {
          await browser.close();
        } finally {
          await server.close();
        }
      },
    };
  } catch (err) {
    await server.close();
    throw err;
  }
}
