import type { NextRequest } from "next/server";
import { imageTo3D, MeshyError } from "@/lib/meshy";
import { optimizeGlb } from "@/lib/glb-optimize";
import { storeGlb } from "@/lib/model-store";

// Calls Meshy with a secret key and runs gltf-transform — server-side only.
export const runtime = "nodejs";
// Meshy is async and can take a few minutes; allow a long-running request.
export const maxDuration = 300;

// `images` carries 1–4 views of the same object; `image` is the legacy single field.
// `prompt` (optional) guides Meshy's texturing pass (texture_prompt).
type Body = { image?: string; images?: string[]; prompt?: string };

const MAX_IMAGES = 4;

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.MESHY_API_KEY;
  if (!apiKey) {
    return json(
      {
        error:
          "MESHY_API_KEY is not set. Add a Meshy Pro key to .env.local (get one at https://www.meshy.ai/).",
      },
      500,
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const images = (body.images ?? (body.image ? [body.image] : []))
    .map((s) => s?.trim())
    .filter(Boolean);
  if (images.length === 0)
    return json({ error: "At least one image (data URI or URL) is required." }, 400);
  if (images.length > MAX_IMAGES)
    return json({ error: `At most ${MAX_IMAGES} images are allowed.` }, 400);

  try {
    // 1. Meshy: image(s) → GLB url (multi-image when >1; polls to completion).
    // The optional prompt steers the texturing pass toward the user's intent.
    const { glbUrl, consumedCredits } = await imageTo3D(apiKey, images, undefined, {
      texturePrompt: body.prompt,
    });

    // 2. Download the GLB.
    const glbRes = await fetch(glbUrl);
    if (!glbRes.ok) {
      return json({ error: `Failed to download generated GLB (${glbRes.status}).` }, 502);
    }
    const raw = new Uint8Array(await glbRes.arrayBuffer());

    // 3. Optimize (dedup/weld/prune/etc) and log before/after.
    const opt = await optimizeGlb(raw);
    console.log(
      `[image-to-3d] images=${images.length} meshy credits=${consumedCredits} | tris ${opt.before.triangles}→${opt.after.triangles} | bytes ${opt.before.bytes}→${opt.after.bytes}`,
    );

    // 4. Persist + return an id the client can turn into a model URL.
    const id = await storeGlb(opt.glb);

    return json({
      id,
      triangles: opt.after.triangles,
      sizeKB: +(opt.after.bytes / 1024).toFixed(1),
      credits: consumedCredits,
      warnings: opt.warnings,
    });
  } catch (err) {
    if (err instanceof MeshyError) return json({ error: err.message }, 502);
    const message = err instanceof Error ? err.message : "Unknown error";
    return json({ error: `Image-to-3D failed: ${message}` }, 500);
  }
}
