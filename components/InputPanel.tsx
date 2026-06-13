"use client";

import { useRef, useState } from "react";

type Mode = "prompt" | "image" | "glb";

type Props = {
  /** Prompt-first generation; refImages are optional downscaled data URIs Claude looks at for visual details. */
  onGenerate: (prompt: string, refImages: string[]) => void;
  /** Meshy image-to-3D; prompt (optional) guides the texturing pass. */
  onImages: (dataUris: string[], prompt: string) => void;
  busy: boolean;
  /** Progress message shown while a long Meshy job runs. */
  progress?: string | null;
};

const EXAMPLES = [
  "A slowly rotating wobbly blob with an iridescent material",
  "A field of glowing particles drifting upward in the dark",
  "A wavy distorted plane like an ocean, with soft rim lighting",
  "Three floating low-poly crystals orbiting a point light",
];

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // Meshy accepts up to ~10MB
const MAX_IMAGES = 4; // Meshy multi-image-to-3d takes 1–4 views of the same object
const MAX_REF_IMAGES = 3; // reference images attached to a prompt for Claude vision
const REF_MAX_DIM = 1024; // downscale refs so they stay far under the API's 5MB cap

type UploadedImage = { dataUri: string; name: string };

/**
 * Downscale a reference image to ≤ REF_MAX_DIM px and re-encode as JPEG.
 * Keeps Claude's vision input small (cheap + fast) and guarantees the data URI
 * never exceeds API size limits, regardless of the original file size.
 */
async function downscaleToDataUri(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, REF_MAX_DIM / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is unavailable in this browser.");
    ctx.fillStyle = "#ffffff"; // flatten transparency before JPEG encode
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    bitmap.close();
  }
}

/**
 * Phase 1: Prompt → procedural code (no mesh cost).
 * Phase 2: Image(s) → real 3D object via Meshy → optimized GLB → R3F scene.
 *          Up to 4 photos of the SAME object from different angles improve the mesh.
 * GLB upload remains a Phase 2 stub for now.
 */
export default function InputPanel({ onGenerate, onImages, busy, progress }: Props) {
  const [mode, setMode] = useState<Mode>("prompt");
  const [prompt, setPrompt] = useState("");
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Optional reference images attached to the prompt (Claude vision).
  const [refImages, setRefImages] = useState<UploadedImage[]>([]);
  const [refError, setRefError] = useState<string | null>(null);
  const refFileRef = useRef<HTMLInputElement>(null);
  // Optional texture-guidance prompt for the Meshy image flow.
  const [meshPrompt, setMeshPrompt] = useState("");

  function submitPrompt() {
    const p = prompt.trim();
    if (p && !busy) onGenerate(p, refImages.map((r) => r.dataUri));
  }

  async function addRefFiles(files: FileList | File[] | null | undefined) {
    setRefError(null);
    if (!files || files.length === 0) return;
    const incoming = Array.from(files);

    const room = MAX_REF_IMAGES - refImages.length;
    if (room <= 0) {
      setRefError(`At most ${MAX_REF_IMAGES} reference images — remove one first.`);
      return;
    }
    if (incoming.length > room) {
      setRefError(
        `Only ${room} more reference image${room === 1 ? "" : "s"} allowed (max ${MAX_REF_IMAGES}); extras were skipped.`,
      );
    }

    for (const file of incoming.slice(0, room)) {
      if (!file.type.startsWith("image/")) {
        setRefError("Please choose image files (PNG or JPG).");
        continue;
      }
      try {
        const dataUri = await downscaleToDataUri(file);
        setRefImages((prev) =>
          prev.length < MAX_REF_IMAGES ? [...prev, { dataUri, name: file.name }] : prev,
        );
      } catch {
        setRefError(`Could not read "${file.name}".`);
      }
    }
  }

  function removeRefImage(index: number) {
    setRefImages((prev) => prev.filter((_, i) => i !== index));
    setRefError(null);
  }

  function addFiles(files: FileList | File[] | null | undefined) {
    setImageError(null);
    if (!files || files.length === 0) return;
    const incoming = Array.from(files);

    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      setImageError(`At most ${MAX_IMAGES} images — remove one first.`);
      return;
    }
    if (incoming.length > room) {
      setImageError(`Only ${room} more image${room === 1 ? "" : "s"} allowed (max ${MAX_IMAGES}); extras were skipped.`);
    }

    for (const file of incoming.slice(0, room)) {
      if (!file.type.startsWith("image/")) {
        setImageError("Please choose image files (PNG or JPG).");
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setImageError(`"${file.name}" is too large (max 10MB).`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () =>
        setImages((prev) =>
          prev.length < MAX_IMAGES
            ? [...prev, { dataUri: String(reader.result), name: file.name }]
            : prev,
        );
      reader.onerror = () => setImageError(`Could not read "${file.name}".`);
      reader.readAsDataURL(file);
    }
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImageError(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1 rounded-lg bg-zinc-800 p-1 text-sm">
        <TabButton active={mode === "prompt"} onClick={() => setMode("prompt")}>
          Prompt
        </TabButton>
        <TabButton active={mode === "image"} onClick={() => setMode("image")}>
          Image
        </TabButton>
        <TabButton active={mode === "glb"} onClick={() => setMode("glb")} disabled>
          GLB
        </TabButton>
      </div>

      {mode === "prompt" && (
        <>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submitPrompt();
            }}
            placeholder="Describe a procedural 3D element… (⌘/Ctrl + Enter to generate)"
            rows={4}
            className="w-full resize-none rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-500"
          />
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => setPrompt(ex)}
                className="rounded-full border border-zinc-700 px-3 py-1 text-xs text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
              >
                {ex}
              </button>
            ))}
          </div>

          {/* Optional reference images: Claude reads the prompt first, then mines these for visual details. */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => !busy && refFileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!busy) void addRefFiles(e.dataTransfer.files);
                }}
                disabled={busy || refImages.length >= MAX_REF_IMAGES}
                className="rounded-md border border-dashed border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {refImages.length === 0
                  ? "＋ Reference image (optional)"
                  : `＋ Add reference (${refImages.length}/${MAX_REF_IMAGES})`}
              </button>
              <span className="text-[11px] leading-snug text-zinc-500">
                The AI reads your prompt, then studies the image for colors, shapes &
                materials.
              </span>
            </div>
            <input
              ref={refFileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void addRefFiles(e.target.files);
                e.target.value = ""; // allow re-selecting the same file
              }}
            />
            {refImages.length > 0 && (
              <div className="mt-2 grid grid-cols-5 gap-2">
                {refImages.map((img, i) => (
                  <div key={`${img.name}-${i}`} className="group relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.dataUri}
                      alt={img.name}
                      title={img.name}
                      className="aspect-square w-full rounded-md border border-zinc-700 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeRefImage(i)}
                      disabled={busy}
                      aria-label={`Remove ${img.name}`}
                      className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-zinc-700 text-[10px] text-zinc-200 hover:bg-red-600 group-hover:flex"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
            {refError && <p className="mt-1.5 text-xs text-red-400">{refError}</p>}
          </div>

          <button
            onClick={submitPrompt}
            disabled={busy || !prompt.trim()}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy
              ? "Generating…"
              : refImages.length > 0
                ? "Generate scene from prompt + reference"
                : "Generate scene"}
          </button>
        </>
      )}

      {mode === "image" && (
        <>
          <button
            type="button"
            onClick={() => !busy && fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!busy) addFiles(e.dataTransfer.files);
            }}
            className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-900 p-4 text-center hover:border-zinc-500 disabled:opacity-50"
            disabled={busy || images.length >= MAX_IMAGES}
          >
            <span className="text-sm font-medium text-zinc-300">
              {images.length === 0
                ? "Drop images or click to upload"
                : `Add another view (${images.length}/${MAX_IMAGES})`}
            </span>
            <span className="text-xs text-zinc-500">
              PNG / JPG · up to {MAX_IMAGES} photos of the SAME object from different angles
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = ""; // allow re-selecting the same file
            }}
          />
          {images.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {images.map((img, i) => (
                <div key={`${img.name}-${i}`} className="group relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.dataUri}
                    alt={img.name}
                    title={img.name}
                    className="aspect-square w-full rounded-md border border-zinc-700 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    disabled={busy}
                    aria-label={`Remove ${img.name}`}
                    className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-zinc-700 text-[10px] text-zinc-200 hover:bg-red-600 group-hover:flex"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
          {imageError && <p className="text-xs text-red-400">{imageError}</p>}
          <textarea
            value={meshPrompt}
            onChange={(e) => setMeshPrompt(e.target.value)}
            placeholder="Optional: describe materials, colors & small details to guide texturing… (e.g. “worn brown leather boot, brass eyelets, faded red laces, scuffed toe”)"
            rows={2}
            maxLength={600}
            className="w-full resize-none rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-500"
          />
          <button
            onClick={() =>
              images.length > 0 &&
              !busy &&
              onImages(images.map((i) => i.dataUri), meshPrompt.trim())
            }
            disabled={busy || images.length === 0}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy
              ? progress || "Generating 3D…"
              : images.length > 1
                ? `Generate 3D model from ${images.length} views`
                : "Generate 3D model"}
          </button>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            Uses the Meshy API to build a real textured mesh, then optimizes it and
            wraps it in a clean R3F scene. The description above (if given) guides the
            texturing pass. Multiple angles of the same object give a more accurate
            mesh. This consumes Meshy credits and takes a minute or two.
          </p>
        </>
      )}

      {mode === "glb" && (
        <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-900 p-6 text-center text-sm text-zinc-400">
          <p className="font-medium text-zinc-300">GLB upload comes next</p>
          <p className="mt-1 text-xs text-zinc-500">
            Direct .glb upload skips Meshy and runs straight through the optimize →
            scene pipeline. Wired after the image flow.
          </p>
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={[
        "flex-1 rounded-md px-3 py-1.5 font-medium transition-colors",
        active ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-zinc-200",
        disabled ? "cursor-not-allowed opacity-40" : "",
      ].join(" ")}
    >
      {children}
      {disabled && <span className="ml-1 text-[10px] uppercase">soon</span>}
    </button>
  );
}
