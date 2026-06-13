"use client";

/**
 * Hero test page for AI-generated elements. The active element comes from
 * ../models and is shown dead-center. To swap what renders here, edit ONE line
 * in app/elementTester/models/index.ts.
 *
 * NOTE: import statically, NOT via next/dynamic — lazy-loading the Canvas makes
 * React remount it (StrictMode), R3F force-loses the WebGL context on unmount,
 * and the canvas dies white ("THREE.WebGLRenderer: Context Lost").
 */
import { ActiveElement } from "../models";

export default function Hero() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#070709] text-zinc-100">
      {/* Decorative glow blobs behind everything */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 -left-24 h-[28rem] w-[28rem] rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-24 top-1/3 h-[24rem] w-[24rem] rounded-full bg-fuchsia-500/10 blur-[120px]" />

      {/* Headline */}
      <header className="z-10 flex flex-col items-center gap-4 px-6 pt-16 text-center">
        <span className="rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs font-medium tracking-widest text-zinc-300 uppercase">
          Element Tester
        </span>
        <h1 className="max-w-3xl bg-gradient-to-br from-white via-zinc-200 to-zinc-500 bg-clip-text text-5xl font-semibold tracking-tight text-transparent sm:text-6xl">
          Your 3D element, center stage
        </h1>
        <p className="max-w-xl text-base text-zinc-400">
          A real-page test bench for AI-generated React Three Fiber components —
          exactly how they&apos;ll look in production.
        </p>
      </header>

      {/* The element — middle center of the page */}
      <section className="z-10 my-8 h-[55vh] min-h-[320px] w-full max-w-4xl px-6">
        <div className="h-full w-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.02] shadow-[0_0_80px_-20px_rgba(124,108,255,0.35)]">
          <ActiveElement />
        </div>
      </section>

      {/* How to swap */}
      <footer className="z-10 pb-10 text-center text-xs text-zinc-500">
        Swap the element: edit the export in{" "}
        <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-zinc-400">
          app/elementTester/models/index.ts
        </code>
      </footer>
    </main>
  );
}
