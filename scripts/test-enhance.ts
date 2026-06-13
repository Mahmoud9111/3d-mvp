/**
 * Smoke test for the GLB enhancement pass (run: npx tsx scripts/test-enhance.ts).
 * Builds a tiny "tent" mesh — two triangles sharing an edge at an angle, with the
 * shared edge's vertices DUPLICATED (like a UV seam) — plus a textured material.
 * After optimizeGlb, the duplicated-position vertices must share one averaged
 * normal (smooth shading) and the texture sampler must be trilinear.
 */
import zlib from "node:zlib";
import { Accessor, Document, NodeIO, TextureInfo } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { optimizeGlb } from "../lib/glb-optimize";

const doc = new Document();
const buffer = doc.createBuffer();

// Tent: triangle A in the XZ plane, triangle B folded up 90°, sharing edge x∈[0,1], z=0.
// The shared edge is duplicated (verts 1,2 vs 3,4) so only position-keyed smoothing merges it.
const positions = new Float32Array([
  // triangle A (flat on ground, wound for a +Y normal)
  0, 0, 0,   0, 0, 1,   1, 0, 0,
  // triangle B (vertical, normal +Z) — duplicates of the shared edge first
  0, 0, 0,   1, 0, 0,   1, 1, 0,
]);
const uvs = new Float32Array([0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0]);

const position = doc.createAccessor().setType(Accessor.Type.VEC3).setArray(positions).setBuffer(buffer);
const texcoord = doc.createAccessor().setType(Accessor.Type.VEC2).setArray(uvs).setBuffer(buffer);

// 2x2 multi-color png — must NOT be a solid color, or prune() replaces it with a factor.
function makePng(): Buffer {
  const w = 2,
    h = 2;
  const pixels = Buffer.from([
    255, 0, 0, 255,   0, 255, 0, 255,
    0, 0, 255, 255,   255, 255, 0, 255,
  ]);
  const raw = Buffer.alloc((w * 4 + 1) * h); // each scanline prefixed with filter byte 0
  for (let y = 0; y < h; y++) {
    pixels.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const typeBuf = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(Buffer.concat([typeBuf, data])) >>> 0);
    return Buffer.concat([len, typeBuf, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const texture = doc.createTexture().setImage(makePng()).setMimeType("image/png");
const material = doc.createMaterial().setBaseColorTexture(texture);

const prim = doc
  .createPrimitive()
  .setAttribute("POSITION", position)
  .setAttribute("TEXCOORD_0", texcoord)
  .setMaterial(material);
const mesh = doc.createMesh().addPrimitive(prim);
const node = doc.createNode().setMesh(mesh);
doc.createScene().addChild(node);

async function main() {
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const inputGlb = await io.writeBinary(doc);

const result = await optimizeGlb(inputGlb);
const outDoc = await io.readBinary(result.glb);

let failures = 0;
const check = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

// --- Smooth normals: every vertex at a shared position gets the same normal,
// and on the shared edge it must be the average of +Y and +Z → (0, .707, .707).
const outPrim = outDoc.getRoot().listMeshes()[0].listPrimitives()[0];
const outPos = outPrim.getAttribute("POSITION")!;
const outNrm = outPrim.getAttribute("NORMAL");
check("NORMAL attribute exists", !!outNrm);

if (outNrm) {
  const byPos = new Map<string, number[][]>();
  const p: number[] = [];
  const n: number[] = [];
  for (let i = 0; i < outPos.getCount(); i++) {
    outPos.getElement(i, p);
    outNrm.getElement(i, n);
    const key = p.map((v) => v.toFixed(4)).join(",");
    (byPos.get(key) ?? byPos.set(key, []).get(key)!).push([...n]);
  }
  let consistent = true;
  for (const list of byPos.values()) {
    for (const nn of list) {
      if (list[0].some((v, k) => Math.abs(v - nn[k]) > 1e-5)) consistent = false;
    }
  }
  check("duplicated-position vertices share one smooth normal", consistent);

  const edgeNormals = byPos.get("0.0000,0.0000,0.0000");
  const expected = Math.SQRT1_2;
  const e = edgeNormals?.[0];
  check(
    "shared-edge normal is the 45° average (0, .707, .707)",
    !!e && Math.abs(e[0]) < 1e-4 && Math.abs(e[1] - expected) < 1e-4 && Math.abs(e[2] - expected) < 1e-4,
    e ? `got [${e.map((v) => v.toFixed(3)).join(", ")}]` : "edge position not found",
  );
}

// --- Crisp textures: sampler must be LINEAR / LINEAR_MIPMAP_LINEAR.
const outMat = outDoc.getRoot().listMaterials()[0];
const info = outMat.getBaseColorTextureInfo();
check(
  "texture magFilter is LINEAR",
  info?.getMagFilter() === TextureInfo.MagFilter.LINEAR,
  `got ${info?.getMagFilter()}`,
);
check(
  "texture minFilter is LINEAR_MIPMAP_LINEAR",
  info?.getMinFilter() === TextureInfo.MinFilter.LINEAR_MIPMAP_LINEAR,
  `got ${info?.getMinFilter()}`,
);

console.log(
  `\ntris ${result.before.triangles}→${result.after.triangles}, bytes ${result.before.bytes}→${result.after.bytes}`,
);
process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
