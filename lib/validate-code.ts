import ts from "typescript";
import { ALLOWED_IMPORTS } from "./allowed-api";

export type ValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

const ALLOWED = new Set<string>(ALLOWED_IMPORTS);

// Matches: import ... from "src"   and bare   import "src"
const IMPORT_RE = /import\s+(?:[^"';]*?\s+from\s+)?["']([^"']+)["']/g;
// Matches: export ... from "src"   and   dynamic import("src")
const REEXPORT_RE = /export\s+[^"';]*?\s+from\s+["']([^"']+)["']/g;
const DYNAMIC_IMPORT_RE = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;

function collect(re: RegExp, code: string): string[] {
  const found: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) found.push(m[1]);
  return found;
}

/**
 * Validates generated scene code against the fixed allowed API surface.
 * Two checks: (1) every import resolves to an allowed module, (2) the code parses
 * as TSX and exposes a default export. This is what keeps the preview from crashing
 * on a bad generation — if it fails, the caller asks Claude to fix it once.
 */
export function validateCode(code: string): ValidationResult {
  const errors: string[] = [];

  // 1. Import whitelist (static imports, re-exports, and dynamic imports).
  const specifiers = [
    ...collect(IMPORT_RE, code),
    ...collect(REEXPORT_RE, code),
    ...collect(DYNAMIC_IMPORT_RE, code),
  ];
  for (const spec of specifiers) {
    if (!ALLOWED.has(spec)) {
      errors.push(
        `Disallowed import "${spec}". Allowed: ${ALLOWED_IMPORTS.join(", ")}.`,
      );
    }
  }

  // 2. Must parse as TSX.
  const out = ts.transpileModule(code, {
    reportDiagnostics: true,
    compilerOptions: {
      jsx: ts.JsxEmit.Preserve,
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      isolatedModules: true,
    },
    fileName: "scene.tsx",
  });
  for (const d of out.diagnostics ?? []) {
    // Only surface real syntax errors (category Error); skip type-only noise.
    if (d.category === ts.DiagnosticCategory.Error) {
      const msg = ts.flattenDiagnosticMessageText(d.messageText, "\n");
      errors.push(`Syntax error: ${msg}`);
    }
  }

  // 3. Must export a default component.
  if (!/export\s+default/.test(code)) {
    errors.push("Code must `export default` the scene component.");
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
