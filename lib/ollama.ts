// Local marking through Ollama (http://localhost:11434). No API key, no internet, no cost.
// Not server-only so scripts (scripts/ollama-check.ts) can use it; callers pass the rubric text in.
import { z } from "zod";
import { WritingMark, Transcription, SpeakingMark, FullRewrite, FullRewriteWithModel } from "./marking-schemas";
import {
  writingSystemPrompt,
  writingUserPrompt,
  transcriptionPrompt,
  speakingSystemPrompt,
  speakingUserPrompt,
  rewriteSystemPrompt,
  rewriteUserPrompt,
  type WritingTaskInfo,
  type SpeakingInfo,
} from "./prompts";

export const DEFAULT_OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";

export class OllamaUnavailableError extends Error {
  constructor(url: string) {
    super(`Ollama is not running at ${url}. Start the Ollama app (or run "ollama serve") and try again.`);
  }
}

export interface OllamaModel {
  name: string;
  sizeGB: number;
  vision: boolean;
}

/** Installed models, minus embedding models. Returns null when Ollama is not reachable. */
export async function listOllamaModels(url = DEFAULT_OLLAMA_URL): Promise<OllamaModel[] | null> {
  try {
    const res = await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { models: { name: string; size: number; details?: { families?: string[] } }[] };
    return data.models
      .filter((m) => !/embed/i.test(m.name))
      .map((m) => ({
        name: m.name,
        sizeGB: Math.round((m.size / 1e9) * 10) / 10,
        // gemma3 (4b+), llava, qwen2.5vl, llama3.2-vision, minicpm-v… can read images
        vision: /gemma3(?!:1b)|llava|vl|vision|minicpm-v|moondream/i.test(m.name) || (m.details?.families ?? []).some((f) => /clip|mllama/i.test(f)),
      }));
  } catch {
    return null;
  }
}

export async function chat<T>(
  url: string,
  model: string,
  schema: z.ZodType<T>,
  messages: { role: "system" | "user"; content: string; images?: string[] }[],
  numCtx = 8192,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        format: z.toJSONSchema(schema),
        options: { temperature: 0.2, num_ctx: numCtx },
        keep_alive: "10m",
      }),
      signal: AbortSignal.timeout(15 * 60 * 1000),
    });
  } catch {
    throw new OllamaUnavailableError(url);
  }
  if (!res.ok) {
    const t = await res.text();
    if (/not found/i.test(t)) throw new Error(`The Ollama model "${model}" is not installed. Run: ollama pull ${model}`);
    if (/out of memory|failed to allocate|cudaMalloc/i.test(t))
      throw new Error(
        `Your PC ran out of memory loading the local AI (${model}). Close other apps (browser tabs, VS Code) and try again, or type your answer in instead of uploading photos.`,
      );
    throw new Error(`Ollama error (${res.status}): ${t.slice(0, 300)}`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
  const text = data.message?.content ?? "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("The local model returned invalid JSON. Try again, or choose a bigger model in Settings.");
  }
  const r = schema.safeParse(parsed);
  if (!r.success) throw new Error("The local model's reply was incomplete. Try again, or choose a bigger model in Settings.");
  return r.data;
}

/** Whole bands 1–9, as examiners give per criterion. Small models sometimes return 6.5 or 10. */
function wholeBand(b: number) {
  return Math.max(1, Math.min(9, Math.round(b)));
}

export async function ollamaMarkWriting(
  url: string,
  model: string,
  rubric: string,
  info: WritingTaskInfo,
  answer: string,
  handwritten: boolean,
): Promise<WritingMark> {
  const m = await chat(url, model, WritingMark, [
    { role: "system", content: writingSystemPrompt(rubric) },
    { role: "user", content: writingUserPrompt(info, answer, handwritten) },
  ]);
  for (const k of ["ta", "cc", "lr", "gra"] as const) m.criteria[k].band = wholeBand(m.criteria[k].band);
  // Small models are weak at counting: use the real count, and apply the length rule ourselves.
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  m.wordCount = words;
  const min = info.task === 1 ? 150 : 250;
  if (words < min * 0.8 && m.criteria.ta.band > 5) {
    m.criteria.ta.band = 5;
    m.criteria.ta.reason += ` (Capped at 5: only ${words} words; the minimum is ${min}.)`;
  }
  return m;
}

export async function ollamaRewriteWriting(url: string, model: string, rubric: string, info: WritingTaskInfo, answer: string): Promise<FullRewrite> {
  const messages: { role: "system" | "user"; content: string }[] = [
    { role: "system", content: rewriteSystemPrompt(rubric) },
    { role: "user", content: rewriteUserPrompt(info, answer) },
  ];
  const schema = info.wantModelAnswer ? FullRewriteWithModel : FullRewrite;
  let r: FullRewrite = await chat(url, model, schema, messages);
  // Small models often write too little; a Band 8 model under the minimum would teach the wrong thing. One retry.
  const min = info.task === 1 ? 170 : 270;
  const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
  if (words(r.rewrite) < min) {
    const again = await chat(url, model, schema, [
      ...messages,
      { role: "user", content: `Your rewrite had only ${words(r.rewrite)} words. Write the complete answer again with ${info.task === 1 ? "170–200" : "270–320"} words, developing each paragraph more fully. Keep the same JSON shape.` },
    ]).catch(() => null);
    if (again && words(again.rewrite) > words(r.rewrite)) r = again;
  }
  if (!r.rewrite.trim()) throw new Error("The local model returned an empty rewrite. Try again, or choose a bigger model in Settings.");
  return r;
}

export async function ollamaMarkSpeaking(url: string, model: string, rubric: string, info: SpeakingInfo): Promise<SpeakingMark> {
  const m = await chat(url, model, SpeakingMark, [
    { role: "system", content: speakingSystemPrompt(rubric) },
    { role: "user", content: speakingUserPrompt(info) },
  ]);
  for (const k of ["fc", "lr", "gra", "pron"] as const) m.criteria[k].band = wholeBand(m.criteria[k].band);
  return m;
}

export async function ollamaTranscribe(url: string, model: string, imagesBase64: string[]): Promise<Transcription> {
  return chat(url, model, Transcription, [{ role: "user", content: transcriptionPrompt(), images: imagesBase64 }], 8192);
}
