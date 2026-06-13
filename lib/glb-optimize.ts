/**
 * Server-side GLB optimization with gltf-transform.
 *
 * We run only pure-JS transforms (no native draco/meshopt/sharp encoders, so this
 * stays portable on Windows): dedup, prune, weld, join, resample, flatten. We log
 * before/after triangle count + byte size so the UI can show the win and warn on
 * heavy meshes. Draco/texture compression can be layered on later.
 */

import { WebIO, type Transform } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, join, resample, flatten } from "@gltf-transform/functions";
import { smoothNormals, crispTextures } from "./glb-enhance";

const TRI_WARN = 150_000;

export type OptimizeResult = {
  glb: Uint8Array;
  before: { triangles: number; bytes: number };
  after: { triangles: number; bytes: number };
  warnings: string[];
};

const io = new WebIO().registerExtensions(ALL_EXTENSIONS);

function countTriangles(doc: import("@gltf-transform/core").Document): number {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      const position = prim.getAttribute("POSITION");
      const count = indices ? indices.getCount() : position?.getCount() ?? 0;
      tris += Math.floor(count / 3);
    }
  }
  return tris;
}

export async function optimizeGlb(input: Uint8Array): Promise<OptimizeResult> {
  const doc = await io.readBinary(input);
  const beforeTris = countTriangles(doc);

  const transforms: Transform[] = [
    dedup(),
    flatten(),
    join(),
    weld(),
    // Enhancement pass (post-Meshy, doesn't change the generated shape):
    // bake always-smooth vertex normals + force trilinear texture sampling.
    smoothNormals(),
    crispTextures(),
    resample(),
    prune(), // also drops the old (now-unreferenced) normal accessors
  ];
  await doc.transform(...transforms);

  const glb = await io.writeBinary(doc);
  const afterTris = countTriangles(doc);

  const warnings: string[] = [];
  if (afterTris > TRI_WARN) {
    warnings.push(
      `High poly count: ${afterTris.toLocaleString()} triangles (over ${TRI_WARN.toLocaleString()}).`,
    );
  }

  return {
    glb,
    before: { triangles: beforeTris, bytes: input.byteLength },
    after: { triangles: afterTris, bytes: glb.byteLength },
    warnings,
  };
}
