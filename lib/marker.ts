import "server-only";
import { markWriting as claudeWriting, rewriteWriting as claudeRewrite, markSpeaking as claudeSpeaking, transcribeHandwriting as claudeTranscribe, loadRubric, NoApiKeyError, type ImageInput } from "./anthropic";
import { ollamaMarkWriting, ollamaRewriteWriting, ollamaMarkSpeaking, ollamaTranscribe, listOllamaModels, DEFAULT_OLLAMA_URL, type OllamaModel } from "./ollama";
import { getAiSettings, hasApiKey } from "./settings";
import type { WritingTaskInfo, SpeakingInfo } from "./prompts";
import type { WritingMark, SpeakingMark, Transcription, FullRewrite } from "./marking-schemas";

export { NoApiKeyError };

export interface EngineInfo {
  kind: "claude" | "ollama" | "copy";
  /** Button text: "Claude" or "local AI (gemma3:4b)". */
  label: string;
  /** Can this engine read photos of handwriting? */
  vision: boolean;
  /** Value stored in markedBy. */
  tag: string;
  /** Typical wait shown to the user. */
  wait: string;
  /** Ollama model name, when kind is "ollama". */
  model?: string;
  /** Why we fell back, if we did. */
  note?: string;
  models?: OllamaModel[] | null;
}

/** Decide who marks, from Settings + what is actually available right now. */
export async function resolveEngine(): Promise<EngineInfo> {
  const s = await getAiSettings();
  const copy = (note?: string): EngineInfo => ({ kind: "copy", label: "claude.ai", vision: false, tag: "paste", wait: "", note });
  const claude: EngineInfo = { kind: "claude", label: "Claude", vision: true, tag: "api", wait: "30–90 s" };
  if (s.engine === "copy") return copy();
  if (s.engine === "claude") return hasApiKey() ? claude : copy("Claude is selected but no ANTHROPIC_API_KEY is set.");
  if (s.engine === "auto" && hasApiKey()) return claude;
  const models = await listOllamaModels(DEFAULT_OLLAMA_URL);
  if (!models) return copy(s.engine === "ollama" ? "Ollama is selected but not running. Start the Ollama app." : undefined);
  const m = models.find((x) => x.name === s.ollamaModel) ?? models.find((x) => x.name.startsWith(s.ollamaModel.split(":")[0]));
  if (!m) return copy(`The local model "${s.ollamaModel}" is not installed. Run: ollama pull ${s.ollamaModel}`);
  return { kind: "ollama", label: `local AI (${m.name})`, vision: m.vision, tag: `ollama:${m.name}`, wait: "1–4 min on your PC", model: m.name, models };
}

export async function markWriting(info: WritingTaskInfo, answer: string, handwritten: boolean): Promise<{ mark: WritingMark; tag: string }> {
  const e = await resolveEngine();
  if (e.kind === "claude") return { mark: await claudeWriting(info, answer, handwritten), tag: e.tag };
  if (e.kind === "ollama") {
    const rubric = loadRubric(info.task === 1 ? "writing-task1" : "writing-task2");
    return { mark: await ollamaMarkWriting(DEFAULT_OLLAMA_URL, e.model!, rubric, info, answer, handwritten), tag: e.tag };
  }
  throw new NoApiKeyError();
}

/** Rewrite the whole answer at Band 8 with whichever engine marks. */
export async function rewriteWriting(info: WritingTaskInfo, answer: string): Promise<{ rewrite: FullRewrite; tag: string }> {
  const e = await resolveEngine();
  if (e.kind === "claude") return { rewrite: await claudeRewrite(info, answer), tag: e.tag };
  if (e.kind === "ollama") {
    const rubric = loadRubric(info.task === 1 ? "writing-task1" : "writing-task2");
    return { rewrite: await ollamaRewriteWriting(DEFAULT_OLLAMA_URL, e.model!, rubric, info, answer), tag: e.tag };
  }
  throw new NoApiKeyError();
}

export async function markSpeaking(info: SpeakingInfo): Promise<{ mark: SpeakingMark; tag: string }> {
  const e = await resolveEngine();
  if (e.kind === "claude") return { mark: await claudeSpeaking(info), tag: e.tag };
  if (e.kind === "ollama") return { mark: await ollamaMarkSpeaking(DEFAULT_OLLAMA_URL, e.model!, loadRubric("speaking"), info), tag: e.tag };
  throw new NoApiKeyError();
}

export async function transcribeHandwriting(images: ImageInput[]): Promise<Transcription> {
  const e = await resolveEngine();
  if (e.kind === "claude") return claudeTranscribe(images);
  if (e.kind === "ollama" && e.vision) return ollamaTranscribe(DEFAULT_OLLAMA_URL, e.model!, images.map((i) => i.data));
  throw new NoApiKeyError();
}
