"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PREVIEW_IMPORT_MAP } from "@/lib/allowed-api";

export type PreviewStats = { triangles: number | null };

type Props = {
  code: string;
  onError?: (message: string) => void;
  onReady?: () => void;
  onStats?: (stats: PreviewStats) => void;
};

/**
 * Renders generated R3F code in an isolated <iframe sandbox>. The iframe pulls
 * react / three / @react-three/* from an ESM CDN via an import map, transpiles the
 * generated TSX/JSX with Babel standalone in the browser, and imports it as a blob
 * module. Nothing from the generated code can touch the host app.
 */
export default function Preview({ code, onError, onReady, onStats }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  // Bump on every code change to force a clean remount of the iframe.
  const [nonce, setNonce] = useState(0);
  useEffect(() => setNonce((n) => n + 1), [code]);

  const srcDoc = useMemo(() => buildSrcDoc(code), [code]);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== frameRef.current?.contentWindow) return;
      const data = e.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "preview-error") onError?.(String(data.message));
      else if (data.type === "preview-ready") onReady?.();
      else if (data.type === "preview-stats")
        onStats?.({ triangles: data.triangles ?? null });
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onError, onReady, onStats]);

  return (
    <iframe
      key={nonce}
      ref={frameRef}
      title="Live preview"
      srcDoc={srcDoc}
      // allow-scripts only; no same-origin so it can't reach the host.
      sandbox="allow-scripts"
      className="h-full w-full border-0 bg-black"
    />
  );
}

function buildSrcDoc(code: string): string {
  // Embed the user code as a JSON string; escape </ so a stray closing tag can't
  // break out of the surrounding <script>.
  const codeLiteral = JSON.stringify(code).replace(/<\//g, "<\\/");
  const importMap = JSON.stringify(PREVIEW_IMPORT_MAP);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body, #root { margin: 0; height: 100%; width: 100%; background: #0a0a0a; overflow: hidden; }
  #err {
    position: fixed; inset: 0; display: none; padding: 16px; color: #fca5a5;
    font: 12px/1.5 ui-monospace, monospace; white-space: pre-wrap; overflow: auto;
    background: #1a0a0a;
  }
</style>
<script type="importmap">${importMap}</script>
<script src="https://unpkg.com/@babel/standalone@7/babel.min.js"></script>
</head>
<body>
<div id="root"></div>
<pre id="err"></pre>
<script>window.__SCENE_CODE__ = ${codeLiteral};</script>
<script type="module">
  import React from "react";
  import { createRoot } from "react-dom/client";

  const errEl = document.getElementById("err");
  function report(message) {
    errEl.style.display = "block";
    errEl.textContent = String(message);
    parent.postMessage({ type: "preview-error", message: String(message) }, "*");
  }
  window.addEventListener("error", (e) => report(e.message || e.error || "Runtime error"));
  window.addEventListener("unhandledrejection", (e) =>
    report((e.reason && e.reason.message) || e.reason || "Unhandled rejection"));

  class ErrorBoundary extends React.Component {
    constructor(p) { super(p); this.state = { err: null }; }
    static getDerivedStateFromError(err) { return { err }; }
    componentDidCatch(err) { report((err && err.message) || err); }
    render() { return this.state.err ? null : this.props.children; }
  }

  // Best-effort triangle count: read the R3F renderer info off the canvas after a frame.
  function reportStats() {
    try {
      const canvas = document.querySelector("canvas");
      const root = canvas && canvas.__r3f;
      const state = root && root.store && root.store.getState && root.store.getState();
      const tris = state && state.gl && state.gl.info && state.gl.info.render
        ? state.gl.info.render.triangles : null;
      parent.postMessage({ type: "preview-stats", triangles: tris }, "*");
    } catch { /* ignore */ }
  }

  try {
    const transformed = Babel.transform(window.__SCENE_CODE__, {
      presets: [["react", { runtime: "automatic" }], "typescript"],
      filename: "scene.tsx",
    }).code;
    const url = URL.createObjectURL(new Blob([transformed], { type: "text/javascript" }));
    const mod = await import(url);
    const Comp = mod.default;
    if (typeof Comp !== "function") throw new Error("Scene must export a default React component.");

    createRoot(document.getElementById("root")).render(
      React.createElement(ErrorBoundary, null, React.createElement(Comp))
    );
    parent.postMessage({ type: "preview-ready" }, "*");
    setTimeout(reportStats, 1200);
  } catch (e) {
    report((e && e.stack) || (e && e.message) || e);
  }
</script>
</body>
</html>`;
}
