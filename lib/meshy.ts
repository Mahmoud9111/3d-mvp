/**
 * Minimal Meshy API client (server-side only — needs MESHY_API_KEY).
 *
 * Image-to-3D is a single async task: POST the image(s) → receive a task_id →
 * poll GET until SUCCEEDED → read model_urls.glb. One image uses /image-to-3d;
 * 2–4 images of the same object use /multi-image-to-3d (better mesh coverage).
 * We surface `consumed_credits` on every response for later cost tracking / billing.
 *
 * Docs: https://docs.meshy.ai/
 */

const BASE = "https://api.meshy.ai/openapi/v1";

export type MeshyTaskStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELED"
  | "EXPIRED";

type MeshyTask = {
  id: string;
  status: MeshyTaskStatus;
  progress: number;
  model_urls?: { glb?: string; fbx?: string; obj?: string; usdz?: string };
  task_error?: { message?: string };
  consumed_credits?: number;
};

export type ImageTo3DResult = {
  glbUrl: string;
  consumedCredits: number;
  taskId: string;
};

class MeshyError extends Error {}

function authHeaders(apiKey: string) {
  return { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
}

// Meshy caps texture_prompt at 600 characters.
const MAX_TEXTURE_PROMPT_CHARS = 600;

/**
 * Kick off an image-to-3D task from 1–4 images (http(s) URLs or base64 data URIs).
 * A single image uses /image-to-3d (`image_url`); several use /multi-image-to-3d
 * (`image_urls`). Both return the same task shape. Returns endpoint + task id so
 * polling hits the matching endpoint.
 * `texturePrompt` (optional) guides Meshy's texturing pass with the user's words.
 */
async function createImageTask(
  apiKey: string,
  images: string[],
  texturePrompt?: string,
): Promise<{ endpoint: string; taskId: string }> {
  if (images.length < 1 || images.length > 4) {
    throw new MeshyError("Provide between 1 and 4 images.");
  }
  const endpoint = images.length === 1 ? "image-to-3d" : "multi-image-to-3d";
  const imageField =
    images.length === 1 ? { image_url: images[0] } : { image_urls: images };
  const prompt = texturePrompt?.trim().slice(0, MAX_TEXTURE_PROMPT_CHARS);

  const res = await fetch(`${BASE}/${endpoint}`, {
    method: "POST",
    headers: authHeaders(apiKey),
    body: JSON.stringify({
      ...imageField,
      ...(prompt ? { texture_prompt: prompt } : {}),
      ai_model: "latest",
      enable_pbr: true,
      should_remesh: true,
      should_texture: true,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { result?: string; message?: string };
  if (!res.ok) {
    throw new MeshyError(
      data.message || `Meshy create task failed (${res.status}).`,
    );
  }
  if (!data.result) throw new MeshyError("Meshy did not return a task id.");
  return { endpoint, taskId: data.result };
}

async function getImageTask(
  apiKey: string,
  endpoint: string,
  taskId: string,
): Promise<MeshyTask> {
  const res = await fetch(`${BASE}/${endpoint}/${taskId}`, {
    headers: authHeaders(apiKey),
  });
  const data = (await res.json().catch(() => ({}))) as MeshyTask & { message?: string };
  if (!res.ok) {
    throw new MeshyError(data.message || `Meshy poll failed (${res.status}).`);
  }
  return data;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Full image-to-3D: create a task from 1–4 images and poll to completion.
 * @param onProgress called with 0–100 as the mesh is generated.
 */
export async function imageTo3D(
  apiKey: string,
  images: string | string[],
  onProgress?: (progress: number) => void,
  opts: { intervalMs?: number; timeoutMs?: number; texturePrompt?: string } = {},
): Promise<ImageTo3DResult> {
  const intervalMs = opts.intervalMs ?? 5000;
  const timeoutMs = opts.timeoutMs ?? 5 * 60 * 1000;

  const list = Array.isArray(images) ? images : [images];
  const { endpoint, taskId } = await createImageTask(apiKey, list, opts.texturePrompt);
  const start = Date.now();

  for (;;) {
    const task = await getImageTask(apiKey, endpoint, taskId);
    onProgress?.(task.progress ?? 0);

    if (task.status === "SUCCEEDED") {
      const glbUrl = task.model_urls?.glb;
      if (!glbUrl) throw new MeshyError("Meshy task succeeded but returned no GLB url.");
      return { glbUrl, consumedCredits: task.consumed_credits ?? 0, taskId };
    }
    if (task.status === "FAILED" || task.status === "CANCELED" || task.status === "EXPIRED") {
      throw new MeshyError(
        task.task_error?.message || `Meshy task ${task.status.toLowerCase()}.`,
      );
    }
    if (Date.now() - start > timeoutMs) {
      throw new MeshyError("Meshy task timed out before completing.");
    }
    await sleep(intervalMs);
  }
}

export { MeshyError };
