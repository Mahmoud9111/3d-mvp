import type { NextRequest } from "next/server";
import { loadGlb } from "@/lib/model-store";

export const runtime = "nodejs";

/**
 * Serves a stored optimized GLB. CORS is wide open so the sandboxed preview iframe
 * (which runs on an opaque "null" origin) can fetch the model with GLTFLoader.
 */
export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const glb = await loadGlb(id);
  if (!glb) {
    return new Response("Model not found.", { status: 404 });
  }
  return new Response(new Uint8Array(glb), {
    headers: {
      "Content-Type": "model/gltf-binary",
      "Content-Length": String(glb.byteLength),
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
