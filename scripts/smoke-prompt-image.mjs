/**
 * Smoke test for the prompt + reference-image generation path.
 * POSTs a prompt plus a tiny solid-color PNG to /api/scene-code and checks
 * that valid scene code comes back. Run with the dev server up:
 *   node scripts/smoke-prompt-image.mjs [port]
 */

const port = process.argv[2] ?? "3000";

// 1x1 solid red PNG — enough for Claude to "see" an image and read its color.
const TINY_RED_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const res = await fetch(`http://localhost:${port}/api/scene-code`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    mode: "generate",
    prompt:
      "A single floating sphere that uses the exact color of the reference image",
    format: "tsx",
    images: [TINY_RED_PNG],
  }),
});

const data = await res.json();
if (!res.ok) {
  console.error(`FAIL: HTTP ${res.status}:`, data.error, data.details ?? "");
  process.exit(1);
}
const code = String(data.code ?? "");
if (!code.includes("export default") || !code.includes("<Canvas")) {
  console.error("FAIL: response did not contain a Canvas component:\n", code.slice(0, 500));
  process.exit(1);
}
console.log("PASS: got valid scene code", `(${code.length} chars)`);
// The reference image is solid red — the generated code should mention a red-ish color.
const redish = /(red|#?f{2}0{4}|#?e[0-9a-f]1{2}|crimson|#ff0000)/i.test(code);
console.log(redish ? "PASS: code references a red color from the image" : "NOTE: no obvious red color found (model judgement may vary)");
console.log("\n--- first 40 lines ---\n" + code.split("\n").slice(0, 40).join("\n"));
