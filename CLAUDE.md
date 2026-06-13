# Project Brief — AI → Three.js 3D Web Element Generator (MVP)

## What we are building
A web app where a developer gives an input (a text prompt, an image, or a `.glb` file) and gets back a **clean, ready-to-use React Three Fiber (R3F) component** that they can copy into their own project. They see it rendered live, can tweak it via a chat box, and copy the final code. The output is code the developer OWNS — no proprietary runtime, no lock-in.

This is the MVP. Keep it SMALL. One flow done well beats many flows done badly.

## The MVP scope (build ONLY this)
1. A single page with three input modes: **Prompt**, **Image upload**, **GLB upload**.
2. A pipeline that turns any of those inputs into a clean R3F component (`.jsx`/`.tsx`).
3. A **live preview** of that component rendered in the browser.
4. A **chat box** to request edits ("make it rotate", "add a blue rim light", "slow the animation"); the code regenerates and the preview updates.
5. A **copy button** + a toggle for output format: vanilla Three.js / TSX / JSX.

### Deliberately CUT for v1 (do NOT build these yet)
- User accounts / auth / database
- Billing / payments / usage metering (we add later)
- A library of premade templates
- Multiple scenes per project / saving projects
- Mobile-perfect responsive editor UI

## Two-phase plan (IMPORTANT — read this)
Claude (the LLM) CANNOT generate 3D meshes — it only writes code. Real 3D objects come from Meshy. So split the work:

- **Phase 1 (no Meshy, $0 mesh cost):** Prompt → Claude generates R3F code for *procedural / abstract* elements only — animated blobs, distorted geometry, particle fields, wavy planes, shader backgrounds, floating primitives. These are pure code, no mesh needed. Build and validate the WHOLE product (preview, chat edit, copy) on this first. This is the free tier later.
- **Phase 2 (add Meshy):** When the user wants a real OBJECT ("a 3D sneaker", "a low-poly mountain"), call the Meshy API to get a `.glb`, then run it through the optimize → gltfjsx → scene-code pipeline. GLB upload also belongs here. This is the paid tier later (metered, because each Meshy call costs credits).

Build Phase 1 fully before touching Phase 2.

## Meshy integration details (Phase 2)
- Meshy API requires a **Pro-tier account**; key goes in `.env.local` as `MESHY_API_KEY`. Keep it server-side only.
- Meshy ships an **official Claude Code skill** for calling its API — use it if available rather than hand-writing the client.
- **Text-to-3D is a TWO-STEP async flow:** POST a `preview` task (untextured mesh) → poll until SUCCEEDED → POST a `refine` task with the preview's task_id (adds texture) → poll → get the `.glb` URL. Default model: `meshy-6` / `latest`.
- **Image-to-3D:** one POST with an image URL or base64 data URI → poll task until SUCCEEDED → get `.glb` URL.
- All endpoints are async: POST returns a `task_id`, then GET/poll for status. Read `consumed_credits` on each response and log it (we use it for cost tracking / billing later).
- Wrap every Meshy call in our own server route so the key never reaches the client, and so we can meter usage.

## Tech stack
- **Next.js (App Router)** — already installed in this repo.
- **TypeScript**.
- **React Three Fiber** (`@react-three/fiber`) + **drei** (`@react-three/drei`) for the live preview.
- **three** as the 3D engine.
- **@sandpack/react** (or an `<iframe srcdoc>` sandbox) to render the generated code safely in isolation.
- **Tailwind CSS** for fast, clean UI.
- **Anthropic SDK** (`@anthropic-ai/sdk`) for the LLM that writes the scene code. API key in `.env.local` as `ANTHROPIC_API_KEY`.

## The pipeline (this is the core of the product)

### Input → geometry
- **Prompt input:** send the prompt to a text-to-3D API (start with **Meshy** — `https://docs.meshy.ai`). It returns a `.glb` URL. Put the Meshy key in `.env.local` as `MESHY_API_KEY`. Wrap this in a server route so the key never reaches the client.
- **Image input:** send the image to Meshy's image-to-3D endpoint → returns a `.glb`.
- **GLB input:** user uploads a `.glb` directly → skip generation, go straight to the next step.

> NOTE: We do NOT build our own 3D mesh generator. We only call an external API. If Meshy isn't wired yet, stub this with a local sample `.glb` so the rest of the pipeline can be built and tested first.

### GLB → optimized GLB
- Use **gltf-transform** (`@gltf-transform/core`, `@gltf-transform/functions`) on the server to: Draco-compress, weld, dedup, resize textures, and decimate if poly count is high. Log before/after file size and triangle count.

### Optimized GLB → R3F component code
- Use **gltfjsx** (`@react-three/gltfjsx`) programmatically to convert the `.glb` into a clean R3F component string. This is the base component.

### Base component → full scene code (LLM step)
- Send the base component + the user's intent to Claude via a server route. Claude wraps it in a full scene: `<Canvas>`, lights, camera, environment, and any requested animation/interaction.
- **CRITICAL — constrain the LLM.** In the system prompt, give Claude a FIXED, allowed API surface: only these imports and components are permitted (`@react-three/fiber`, a named list of `@react-three/drei` helpers, `three`). Forbid anything else. This is what makes the output always run. Require it to return ONLY code, no markdown fences, no prose.
- Validate the returned code before showing it: it must parse, and it must only use allowed imports. If validation fails, ask Claude to fix it once automatically.

### Render + edit loop
- Render the final code in the Sandpack/iframe sandbox.
- Chat edits: send (current code + edit request) back to Claude with the same constrained system prompt; replace the code; re-render.

### Output
- Copy button copies the current code. A format toggle (Three.js vanilla / TSX / JSX) asks Claude to convert the same scene to the chosen format.

## Performance rules (a core selling point — enforce them)
- Always show triangle count and estimated bundle size of the generated element.
- Draco/meshopt compress every glb.
- Warn (visibly) if triangles > ~150k or texture > 2k resolution.
- Generated code must lazy-load the model and avoid unnecessary re-renders.

## File / folder layout to create
```
/app
  /page.tsx               -> the single main UI (inputs, preview, chat, copy)
/app/api
  /generate-mesh/route.ts -> calls Meshy, returns glb url (server only)
  /optimize-glb/route.ts  -> gltf-transform optimization
  /glb-to-code/route.ts   -> gltfjsx conversion
  /scene-code/route.ts    -> Claude LLM scene generation + validation
/lib
  /allowed-api.ts         -> the whitelist of allowed imports/components
  /validate-code.ts       -> parses + checks generated code against whitelist
  /meshy.ts               -> Meshy client
/components
  /Preview.tsx            -> Sandpack/iframe live preview
  /ChatEdit.tsx           -> edit chat box
  /InputPanel.tsx         -> prompt / image / glb inputs
```

## Build order (do these in sequence, test each before moving on)
1. Scaffold the UI shell (InputPanel + empty Preview + ChatEdit) with Tailwind. No logic yet.
2. GLB upload → optimize-glb route → glb-to-code route → render a hardcoded scene around it in Preview. (Prove the glb→code→render path with a local sample .glb first.)
3. Add the scene-code route (Claude) with the constrained whitelist + validation. Wrap the base component in lights/camera/animation.
4. Wire the chat edit loop.
5. Add the format toggle + copy button.
6. LAST: wire the Meshy prompt-to-glb and image-to-glb routes. (Build everything else first so you're not burning API credits while debugging.)

## Coding standards
- TypeScript everywhere. Strict mode.
- Keep API keys server-side only. Never expose them to the client.
- Small, readable components. Comment the pipeline steps.
- Handle errors visibly in the UI (generation failed, validation failed, etc.).
- After each build step, run it and confirm it works before continuing.

## What to ask me (the user) if unclear
- If a tool/API needs an account or key I haven't provided, stop and tell me exactly which key to get and where to put it — don't invent fake keys or skip the step silently.
