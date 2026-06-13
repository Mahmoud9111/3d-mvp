"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import InputPanel from "@/components/InputPanel";
import ChatEdit, { type ChatTurn } from "@/components/ChatEdit";
import Preview, { type PreviewStats } from "@/components/Preview";
import { buildModelSceneCode, type OutputFormat } from "@/lib/scene-prompt";

const TRI_WARN = 150_000;

type SceneKind = "procedural" | "model";

/**
 * Parse an API response defensively: error pages (proxy timeouts, dev-server
 * hiccups) come back as plain text, and res.json() on those throws the cryptic
 * "Unexpected token …" — surface the actual body instead.
 */
async function readJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { error: `Server returned ${res.status}: ${text.slice(0, 300) || "(empty response)"}` };
  }
}

export default function Home() {
  const [code, setCode] = useState("");
  const [format, setFormat] = useState<OutputFormat>("tsx");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [stats, setStats] = useState<PreviewStats>({ triangles: null });
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [copied, setCopied] = useState(false);
  // Phase 2 model state: the scene wraps a real GLB loaded from modelUrl.
  const [kind, setKind] = useState<SceneKind>("procedural");
  const [modelUrl, setModelUrl] = useState<string | null>(null);
  const [assetKB, setAssetKB] = useState<number | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const sizeKB = useMemo(() => {
    if (kind === "model" && assetKB != null) return assetKB.toFixed(1);
    return code ? (new TextEncoder().encode(code).length / 1024).toFixed(1) : null;
  }, [code, kind, assetKB]);

  const callApi = useCallback(
    async (body: Record<string, unknown>): Promise<boolean> => {
      setBusy(true);
      setError(null);
      setPreviewError(null);
      try {
        const res = await fetch("/api/scene-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await readJson(res);
        if (!res.ok) {
          setError(
            String(data.error ?? "Request failed.") +
              (Array.isArray(data.details) ? `\n- ${data.details.join("\n- ")}` : ""),
          );
          // 422 still returns code so the user can inspect it.
          if (typeof data.code === "string") setCode(data.code);
          return false;
        }
        setCode(String(data.code ?? ""));
        setStats({ triangles: null });
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Request failed.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  // Prompt-first generation; optional reference images let Claude pull visual
  // details (colors, shapes, materials) from a picture after reading the prompt.
  const handleGenerate = useCallback(
    async (prompt: string, refImages: string[]) => {
      setChat([]);
      setKind("procedural");
      setModelUrl(null);
      setAssetKB(null);
      await callApi({
        mode: "generate",
        prompt,
        format,
        images: refImages.length > 0 ? refImages : undefined,
      });
    },
    [callApi, format],
  );

  // Image(s) → Meshy → optimized GLB → templated R3F scene (the base for chat edits).
  // The optional prompt guides Meshy's texturing pass.
  const handleImages = useCallback(
    async (dataUris: string[], prompt: string) => {
      setBusy(true);
      setError(null);
      setPreviewError(null);
      setChat([]);
      setProgress(
        dataUris.length > 1
          ? `Generating 3D model from ${dataUris.length} views… (Meshy, ~1–2 min)`
          : "Generating 3D model… (Meshy, ~1–2 min)",
      );
      try {
        const res = await fetch("/api/image-to-3d", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            images: dataUris,
            prompt: prompt.trim() || undefined,
          }),
        });
        const data = await readJson(res);
        if (!res.ok) {
          setError(String(data.error ?? "Image-to-3D failed."));
          return;
        }
        const url = `${window.location.origin}/api/model/${String(data.id)}`;
        setKind("model");
        setModelUrl(url);
        setAssetKB(typeof data.sizeKB === "number" ? data.sizeKB : null);
        setStats({ triangles: typeof data.triangles === "number" ? data.triangles : null });
        setCode(buildModelSceneCode(url, format));
        if (Array.isArray(data.warnings) && data.warnings.length) {
          setError(data.warnings.join("\n"));
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Request failed.");
      } finally {
        setBusy(false);
        setProgress(null);
      }
    },
    [format],
  );

  const handleEdit = useCallback(
    async (instruction: string) => {
      if (!code) return;
      setChat((c) => [...c, { role: "user", text: instruction }]);
      const ok = await callApi({
        mode: "edit",
        code,
        instruction,
        format,
        kind,
        modelUrl: modelUrl ?? undefined,
      });
      if (!ok) setChat((c) => [...c, { role: "system", text: "edit failed — see error above" }]);
    },
    [callApi, code, format, kind, modelUrl],
  );

  const handleFormatChange = useCallback(
    async (next: OutputFormat) => {
      if (next === format) return;
      setFormat(next);
      if (code)
        await callApi({
          mode: "convert",
          code,
          format: next,
          kind,
          modelUrl: modelUrl ?? undefined,
        });
    },
    [callApi, code, format, kind, modelUrl],
  );

  const copy = useCallback(async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [code]);

  const triangles = stats.triangles;
  const triWarn = triangles != null && triangles > TRI_WARN;

  return (
    <div className="flex h-screen flex-col bg-zinc-950 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-800 px-5 py-3">
        <div>
          <h1 className="text-sm font-semibold">AI → R3F 3D Element Generator</h1>
          <p className="text-xs text-zinc-500">
            Prompt or image → clean React Three Fiber component you own.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/elementTester/modelViewer"
            className="rounded-md border border-violet-700/60 bg-violet-600/15 px-3 py-1.5 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-600/30 hover:text-violet-200"
          >
            Element Tester ↗
          </Link>
          <span className="rounded-full bg-zinc-800 px-2 py-1 text-[10px] uppercase tracking-wide text-zinc-400">
            MVP
          </span>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[360px_1fr]">
        {/* Left: inputs + chat edit */}
        <div className="flex min-h-0 flex-col gap-4">
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <InputPanel
              onGenerate={handleGenerate}
              onImages={handleImages}
              busy={busy}
              progress={progress}
            />
          </section>
          <section className="min-h-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <ChatEdit
              history={chat}
              onEdit={handleEdit}
              busy={busy}
              disabled={!code}
            />
          </section>
        </div>

        {/* Right: preview + code */}
        <div className="flex min-h-0 flex-col gap-4">
          {error && (
            <div className="whitespace-pre-wrap rounded-lg border border-red-900 bg-red-950/50 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <section className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-zinc-800 bg-black">
            {code ? (
              <Preview
                code={code}
                onError={setPreviewError}
                onReady={() => setPreviewError(null)}
                // Keep the optimizer's triangle count if the renderer reports nothing.
                onStats={(s) =>
                  setStats((prev) => (s.triangles == null ? prev : s))
                }
              />
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-center text-sm text-zinc-600">
                {busy
                  ? progress || "Generating your scene…"
                  : "Your live preview will appear here. Describe a 3D element or upload an image to start."}
              </div>
            )}
            {previewError && (
              <div className="absolute bottom-0 left-0 right-0 max-h-32 overflow-auto border-t border-red-900 bg-red-950/80 p-2 text-[11px] text-red-300">
                Preview error: {previewError}
              </div>
            )}
          </section>

          {/* Code + controls */}
          <section className="flex min-h-0 flex-col rounded-xl border border-zinc-800 bg-zinc-900/40">
            <div className="flex flex-wrap items-center gap-3 border-b border-zinc-800 px-4 py-2 text-xs">
              <div className="flex gap-1 rounded-md bg-zinc-800 p-0.5">
                {(["tsx", "jsx"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => handleFormatChange(f)}
                    disabled={busy}
                    className={[
                      "rounded px-2 py-0.5 font-medium uppercase",
                      format === f ? "bg-zinc-600 text-white" : "text-zinc-400 hover:text-zinc-200",
                    ].join(" ")}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-zinc-500">
                <span>
                  △{" "}
                  <span className={triWarn ? "text-amber-400" : "text-zinc-300"}>
                    {triangles != null ? triangles.toLocaleString() : "—"}
                  </span>{" "}
                  tris
                </span>
                <span>
                  ~<span className="text-zinc-300">{sizeKB ?? "—"}</span> KB
                </span>
                {triWarn && (
                  <span className="text-amber-400">⚠ over {TRI_WARN.toLocaleString()} tris</span>
                )}
              </div>

              <button
                onClick={copy}
                disabled={!code}
                className="ml-auto rounded-md bg-indigo-600 px-3 py-1 font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                {copied ? "Copied!" : "Copy code"}
              </button>
            </div>

            <pre className="max-h-56 min-h-0 flex-1 overflow-auto p-4 text-xs leading-relaxed text-zinc-300">
              <code>{code || "// Generated component will appear here."}</code>
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
