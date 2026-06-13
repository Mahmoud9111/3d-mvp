/**
 * Tiny on-disk store for generated/optimized GLBs.
 *
 * Meshy's hosted URLs are temporary and (being cross-origin) awkward to load from
 * the sandboxed preview iframe. So we persist the optimized GLB to the OS temp dir
 * under a random id and serve it from our own origin (/api/model/[id]) with CORS,
 * which both the preview and the user's copied code can fetch.
 */

import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const DIR = path.join(os.tmpdir(), "3d-ai-mvp-models");

async function ensureDir() {
  await mkdir(DIR, { recursive: true });
}

function fileFor(id: string) {
  // Guard against path traversal: ids are uuids, but be strict anyway.
  if (!/^[a-f0-9-]{36}$/.test(id)) return null;
  return path.join(DIR, `${id}.glb`);
}

/** Persist a GLB and return its id. */
export async function storeGlb(glb: Uint8Array): Promise<string> {
  await ensureDir();
  const id = randomUUID();
  await writeFile(path.join(DIR, `${id}.glb`), glb);
  return id;
}

/** Read a stored GLB, or null if the id is invalid / missing. */
export async function loadGlb(id: string): Promise<Buffer | null> {
  const file = fileFor(id);
  if (!file) return null;
  try {
    return await readFile(file);
  } catch {
    return null;
  }
}
