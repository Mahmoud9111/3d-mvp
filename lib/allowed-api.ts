/**
 * The FIXED, allowed API surface for generated scene code.
 *
 * This is the single source of truth that makes generated output "always run":
 *  - The LLM system prompt is built from it (see lib/scene-prompt.ts).
 *  - The server validator rejects any import outside it (see lib/validate-code.ts).
 *  - The preview iframe importmap resolves exactly these modules (see components/Preview.tsx).
 *
 * Keep Phase 1 procedural: no external mesh assets, no network, no random npm imports.
 */

/** Module specifiers the generated code is allowed to import from. */
export const ALLOWED_IMPORTS = [
  "react",
  "react/jsx-runtime",
  "@react-three/fiber",
  "@react-three/drei",
  "three",
] as const;

/**
 * The named exports the LLM may use from @react-three/drei.
 * Chosen for procedural / abstract Phase 1 elements (no loaders, no external assets).
 */
export const ALLOWED_DREI = [
  // Controls & staging
  "OrbitControls",
  "Environment",
  "ContactShadows",
  "Backdrop",
  "Center",
  "Bounds",
  "Grid",
  "Stage",
  // Motion helpers
  "Float",
  "Trail",
  // Particles / atmosphere
  "Sparkles",
  "Stars",
  "Sky",
  "Cloud",
  "Clouds",
  "Points",
  "PointMaterial",
  // Materials
  "MeshDistortMaterial",
  "MeshWobbleMaterial",
  "MeshTransmissionMaterial",
  "MeshReflectorMaterial",
  "GradientTexture",
  // Primitive meshes
  "Sphere",
  "Box",
  "Plane",
  "Cone",
  "Cylinder",
  "Torus",
  "TorusKnot",
  "RoundedBox",
  "Icosahedron",
  "Octahedron",
  "Tetrahedron",
  "Dodecahedron",
  "Ring",
  "Circle",
  // Effects / decoration
  "Edges",
  "Wireframe",
  "Outlines",
  "Text",
  "Text3D",
  "shaderMaterial",
  // Model loading (Phase 2: real GLB objects from Meshy / upload)
  "useGLTF",
  "Clone",
  "Resize",
  "PresentationControls",
] as const;

/** The three React versions used by the preview sandbox CDN (independent of the app's React). */
const REACT_V = "19.0.0";
const THREE_V = "0.171.0";
const FIBER_V = "9.1.4";
const DREI_V = "10.0.6";

/**
 * Import map injected into the preview iframe so bare specifiers resolve to ESM CDN builds.
 * `external` pins ensure a single React / three instance is shared across fiber + drei.
 */
export const PREVIEW_IMPORT_MAP = {
  imports: {
    react: `https://esm.sh/react@${REACT_V}`,
    "react/jsx-runtime": `https://esm.sh/react@${REACT_V}/jsx-runtime`,
    "react-dom": `https://esm.sh/react-dom@${REACT_V}`,
    "react-dom/client": `https://esm.sh/react-dom@${REACT_V}/client`,
    three: `https://esm.sh/three@${THREE_V}`,
    "@react-three/fiber": `https://esm.sh/@react-three/fiber@${FIBER_V}?external=react,react-dom,three`,
    "@react-three/drei": `https://esm.sh/@react-three/drei@${DREI_V}?external=react,react-dom,three,@react-three/fiber`,
  },
} as const;
