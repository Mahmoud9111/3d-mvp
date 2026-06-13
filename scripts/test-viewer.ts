/**
 * Reproduce the element-viewer crash: load /elementTester/modelViewer in real
 * Chrome (system install, GPU enabled), watch console + WebGL context events
 * for 25s, and screenshot the result. Run: npx tsx scripts/test-viewer.ts
 */
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-gpu", "--use-angle=d3d11", "--window-size=1400,1000"],
  });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });

  page.on("console", (msg) => console.log(`[console.${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => console.log(`[pageerror] ${err.message}`));

  const url = process.argv[2] ?? "http://localhost:3000/elementTester/modelViewer";
  await page.goto(url, { waitUntil: "networkidle", timeout: 60_000 });

  // Instrument the canvas for context-lost events + report GPU info.
  await page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    if (!canvas) {
      console.log("NO CANVAS FOUND");
      return;
    }
    canvas.addEventListener("webglcontextlost", (e) =>
      console.log(`CONTEXT-LOST EVENT (statusMessage: ${(e as { statusMessage?: string }).statusMessage ?? "n/a"})`),
    );
    const gl =
      (canvas.getContext("webgl2") as WebGL2RenderingContext | null) ??
      (canvas.getContext("webgl") as WebGLRenderingContext | null);
    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        console.log(`GPU: ${gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)}`);
      }
    }
  });

  for (let i = 1; i <= 5; i++) {
    await page.waitForTimeout(5_000);
    const state = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return "no canvas";
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      return `canvas ${canvas.width}x${canvas.height}, contextLost=${gl ? (gl as WebGLRenderingContext).isContextLost() : "no-gl"}`;
    });
    console.log(`[${i * 5}s] ${state}`);
  }

  await page.screenshot({ path: "scripts/viewer-after-25s.png" });
  console.log("screenshot: scripts/viewer-after-25s.png");
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
