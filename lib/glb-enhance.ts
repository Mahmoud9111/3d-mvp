/**
 * Post-Meshy GLB enhancement — runs AFTER generation, so the Meshy output itself
 * is untouched; we only improve how it shades and samples.
 *
 *  - smoothNormals(): recomputes vertex normals by averaging area-weighted face
 *    normals across every vertex that shares a position (even across UV-seam
 *    duplicates and primitive splits). Result: the surface always shades smooth,
 *    with no faceting, regardless of how the mesh was exported.
 *  - crispTextures(): forces every texture sampler to trilinear filtering
 *    (LINEAR + LINEAR_MIPMAP_LINEAR) so textures stay sharp up close and never
 *    shimmer at a distance.
 */

import {
  Accessor,
  Document,
  Primitive,
  TextureInfo,
  type Transform,
} from "@gltf-transform/core";
import { listTextureInfo } from "@gltf-transform/functions";

/** Map key for a vertex position — rounded so float noise still merges. */
function posKey(p: number[]): string {
  return `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
}

export function smoothNormals(): Transform {
  return (doc: Document) => {
    const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();

    for (const mesh of doc.getRoot().listMeshes()) {
      const prims = mesh
        .listPrimitives()
        .filter((p) => p.getMode() === Primitive.Mode.TRIANGLES && p.getAttribute("POSITION"));
      if (prims.length === 0) continue;

      // Pass 1 — accumulate area-weighted face normals per shared position.
      // Keying by position (not vertex index) smooths across UV-seam duplicates.
      const acc = new Map<string, [number, number, number]>();
      const a: number[] = [],
        b: number[] = [],
        c: number[] = [];

      for (const prim of prims) {
        const pos = prim.getAttribute("POSITION")!;
        const idx = prim.getIndices();
        const count = idx ? idx.getCount() : pos.getCount();

        for (let t = 0; t < count - 2; t += 3) {
          const ia = idx ? idx.getScalar(t) : t;
          const ib = idx ? idx.getScalar(t + 1) : t + 1;
          const ic = idx ? idx.getScalar(t + 2) : t + 2;
          pos.getElement(ia, a);
          pos.getElement(ib, b);
          pos.getElement(ic, c);

          // Unnormalized cross product = face normal scaled by area (area weighting).
          const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
          const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          if (nx === 0 && ny === 0 && nz === 0) continue; // degenerate triangle

          for (const v of [a, b, c]) {
            const key = posKey(v);
            const n = acc.get(key);
            if (n) {
              n[0] += nx;
              n[1] += ny;
              n[2] += nz;
            } else {
              acc.set(key, [nx, ny, nz]);
            }
          }
        }
      }

      // Pass 2 — write the normalized average back as a fresh NORMAL attribute.
      for (const prim of prims) {
        const pos = prim.getAttribute("POSITION")!;
        const vertCount = pos.getCount();
        const normals = new Float32Array(vertCount * 3);

        for (let i = 0; i < vertCount; i++) {
          pos.getElement(i, a);
          const n = acc.get(posKey(a));
          if (n) {
            const len = Math.hypot(n[0], n[1], n[2]) || 1;
            normals[i * 3] = n[0] / len;
            normals[i * 3 + 1] = n[1] / len;
            normals[i * 3 + 2] = n[2] / len;
          } else {
            normals[i * 3 + 1] = 1; // isolated vertex — any unit vector is fine
          }
        }

        const normalAcc = doc
          .createAccessor("smooth-normal")
          .setType(Accessor.Type.VEC3)
          .setArray(normals)
          .setBuffer(buffer);
        prim.setAttribute("NORMAL", normalAcc);
      }
    }
  };
}

export function crispTextures(): Transform {
  return (doc: Document) => {
    for (const texture of doc.getRoot().listTextures()) {
      for (const info of listTextureInfo(texture)) {
        info.setMagFilter(TextureInfo.MagFilter.LINEAR);
        info.setMinFilter(TextureInfo.MinFilter.LINEAR_MIPMAP_LINEAR);
      }
    }
  };
}
