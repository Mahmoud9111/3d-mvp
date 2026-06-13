import Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";
import { validateCode } from "@/lib/validate-code";
import {
  buildSystemPrompt,
  buildModelSystemPrompt,
  buildGenerateMessage,
  buildEditMessage,
  buildConvertMessage,
  stripCodeFences,
  type OutputFormat,
} from "@/lib/scene-prompt";

// This route calls Claude with a secret key — it must run server-side only.
export const runtime = "nodejs";

// `kind: "model"` edits/converts a Phase 2 GLB scene (loaders allowed, model URL
// preserved); otherwise the scene is procedural (Phase 1, no loaders).
// `images` on generate: optional reference images (base64 data URIs) that Claude
// looks at AFTER reading the prompt, to pull visual details into the scene.
type Body =
  | { mode: "generate"; prompt: string; format?: OutputFormat; images?: string[] }
  | { mode: "edit"; code: string; instruction: string; format?: OutputFormat; kind?: "procedural" | "model"; modelUrl?: string }
  | { mode: "convert"; code: string; format: OutputFormat; kind?: "procedural" | "model"; modelUrl?: string };

// Opus 4.8 for top scene quality ($5/M input, $25/M output). Cost is controlled
// by `effort`, not the model: unbounded thinking is what made prompts cost $1+.
// Per-mode effort below keeps deep reasoning where it buys visual quality and
// skips it for mechanical work.
const MODEL = "claude-opus-4-8";
const INPUT_PRICE_PER_MTOK = 5;
const OUTPUT_PRICE_PER_MTOK = 25;

type Effort = "low" | "medium" | "high";
// generate: creative design work — worth real thinking (~$0.15-0.30).
// edit: scoped change to existing code — light thinking (~$0.10-0.15).
// convert: pure syntax transform — minimal thinking (~$0.08-0.12).
const EFFORT_BY_MODE: Record<Body["mode"], Effort> = {
  generate: "medium",
  edit: "low",
  convert: "low",
};
const MAX_REF_IMAGES = 3;
// Anthropic vision accepts up to ~5MB per image; base64 inflates bytes by 4/3.
const MAX_REF_BASE64_CHARS = Math.floor((5 * 1024 * 1024 * 4) / 3);
const ALLOWED_MEDIA_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const);
type AllowedMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

/**
 * Turn `data:image/...;base64,...` URIs into Anthropic image blocks.
 * Returns an error string instead of blocks if any image is unusable, so the
 * client gets a clear message rather than a cryptic API failure.
 */
function parseRefImages(
  images: string[],
): { blocks: Anthropic.ImageBlockParam[] } | { error: string } {
  if (images.length > MAX_REF_IMAGES)
    return { error: `At most ${MAX_REF_IMAGES} reference images are allowed.` };
  const blocks: Anthropic.ImageBlockParam[] = [];
  for (const [i, uri] of images.entries()) {
    const m = /^data:([a-z]+\/[a-z0-9+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
      uri.trim(),
    );
    if (!m) return { error: `Reference image ${i + 1} is not a valid base64 data URI.` };
    const mediaType = m[1].toLowerCase();
    const data = m[2].replace(/\s/g, "");
    if (!ALLOWED_MEDIA_TYPES.has(mediaType as AllowedMediaType))
      return { error: `Reference image ${i + 1}: unsupported type "${mediaType}" (use PNG, JPEG, WebP, or GIF).` };
    if (data.length > MAX_REF_BASE64_CHARS)
      return { error: `Reference image ${i + 1} is too large (max ~5MB).` };
    blocks.push({
      type: "image",
      source: { type: "base64", media_type: mediaType as AllowedMediaType, data },
    });
  }
  return { blocks };
}

/** One Claude turn that returns scene code, with fences stripped. */
async function generateOnce(
  client: Anthropic,
  system: string,
  userMessage: string | Anthropic.ContentBlockParam[],
  effort: Effort,
): Promise<string> {
  // Stream so long generations don't hit request timeouts; we only need the final text.
  // Adaptive thinking gives Opus its design quality; `effort` caps how many
  // thinking tokens (billed as output) it spends doing it.
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort },
    system,
    messages: [{ role: "user", content: userMessage }],
  });
  const final = await stream.finalMessage();
  // Cost visibility: log token usage + estimated $ for every call.
  const { input_tokens, output_tokens } = final.usage;
  const cost =
    (input_tokens * INPUT_PRICE_PER_MTOK + output_tokens * OUTPUT_PRICE_PER_MTOK) /
    1_000_000;
  console.log(
    `[scene-code] ${MODEL} in=${input_tokens} out=${output_tokens} est=$${cost.toFixed(4)}`,
  );
  const text = final.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  return stripCodeFences(text);
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return json(
      {
        error:
          "ANTHROPIC_API_KEY is not set. Copy .env.local.example to .env.local and add your key from https://console.anthropic.com/.",
      },
      500,
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const format: OutputFormat = body.format ?? "tsx";

  let userMessage: string | Anthropic.ContentBlockParam[];
  // Procedural scenes use the strict no-loader prompt; model scenes allow useGLTF
  // and must preserve the model URL.
  let system = buildSystemPrompt(format);
  if (body.mode === "generate") {
    if (!body.prompt?.trim()) return json({ error: "Prompt is required." }, 400);
    const refImages = (body.images ?? []).map((s) => s?.trim()).filter(Boolean);
    if (refImages.length > 0) {
      const parsed = parseRefImages(refImages);
      if ("error" in parsed) return json({ error: parsed.error }, 400);
      // Prompt text first (the intent), then the reference images Claude reads
      // for visual details — matching the order described in the message itself.
      userMessage = [
        { type: "text", text: buildGenerateMessage(body.prompt.trim(), true) },
        ...parsed.blocks,
      ];
    } else {
      userMessage = buildGenerateMessage(body.prompt.trim());
    }
  } else if (body.mode === "edit") {
    if (!body.code || !body.instruction?.trim())
      return json({ error: "code and instruction are required." }, 400);
    if (body.kind === "model" && body.modelUrl)
      system = buildModelSystemPrompt(format, body.modelUrl);
    userMessage = buildEditMessage(body.code, body.instruction.trim());
  } else if (body.mode === "convert") {
    if (!body.code) return json({ error: "code is required." }, 400);
    if (body.kind === "model" && body.modelUrl)
      system = buildModelSystemPrompt(format, body.modelUrl);
    userMessage = buildConvertMessage(body.code, format);
  } else {
    return json({ error: "Unknown mode." }, 400);
  }

  const client = new Anthropic({ apiKey });

  const effort = EFFORT_BY_MODE[body.mode];

  try {
    // First attempt.
    let code = await generateOnce(client, system, userMessage, effort);
    let result = validateCode(code);

    // One automatic fix attempt if validation failed.
    if (!result.ok) {
      const fixMessage = `The previous code failed validation with these errors:\n${result.errors
        .map((e) => `- ${e}`)
        .join(
          "\n",
        )}\n\nReturn a corrected COMPLETE component that fixes them. Same output rules. Here is the code to fix:\n\n${code}`;
      // Fixing validation errors is mechanical — don't pay for deep thinking.
      code = await generateOnce(client, system, fixMessage, "low");
      result = validateCode(code);
    }

    if (!result.ok) {
      return json(
        {
          error: "Generated code failed validation.",
          details: result.errors,
          code, // return it anyway so the user can inspect/edit
        },
        422,
      );
    }

    return json({ code, format });
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      return json(
        { error: `Claude API error (${err.status}): ${err.message}` },
        502,
      );
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return json({ error: `Generation failed: ${message}` }, 500);
  }
}
