import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import fs from "fs";
import path from "path";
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
import { getAiSettings, hasApiKey } from "./settings";

export const RUBRIC_DIR = path.join(process.cwd(), "skills", "ielts-daily", "references", "rubrics");

export function loadRubric(name: "writing-task1" | "writing-task2" | "speaking"): string {
  return fs.readFileSync(path.join(RUBRIC_DIR, `${name}.md`), "utf8");
}

export class NoApiKeyError extends Error {
  constructor() {
    super("No ANTHROPIC_API_KEY configured — use the copy-prompt fallback.");
  }
}

function client(): Anthropic {
  if (!hasApiKey()) throw new NoApiKeyError();
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

function checkStop(stop: string | null) {
  if (stop === "refusal") throw new Error("The model declined this request. Try the copy-prompt fallback.");
  if (stop === "max_tokens") throw new Error("The response was cut off (max_tokens). Try again.");
}

export async function markWriting(info: WritingTaskInfo, answer: string, handwritten: boolean): Promise<WritingMark> {
  const rubric = loadRubric(info.task === 1 ? "writing-task1" : "writing-task2");
  const res = await client().messages.parse({
    model: (await getAiSettings()).model,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: zodOutputFormat(WritingMark) },
    system: writingSystemPrompt(rubric),
    messages: [{ role: "user", content: writingUserPrompt(info, answer, handwritten) }],
  });
  checkStop(res.stop_reason);
  if (!res.parsed_output) throw new Error("Could not parse the marking response.");
  return res.parsed_output;
}

/** The whole answer rewritten at Band 8 (separate call, so marking itself is unchanged). */
export async function rewriteWriting(info: WritingTaskInfo, answer: string): Promise<FullRewrite> {
  const rubric = loadRubric(info.task === 1 ? "writing-task1" : "writing-task2");
  const res = await client().messages.parse({
    model: (await getAiSettings()).model,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: zodOutputFormat(info.wantModelAnswer ? FullRewriteWithModel : FullRewrite) },
    system: rewriteSystemPrompt(rubric),
    messages: [{ role: "user", content: rewriteUserPrompt(info, answer) }],
  });
  checkStop(res.stop_reason);
  if (!res.parsed_output) throw new Error("Could not parse the rewrite.");
  return res.parsed_output;
}

export type ImageInput = { mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; data: string };

export async function transcribeHandwriting(images: ImageInput[]): Promise<Transcription> {
  const res = await client().messages.parse({
    model: (await getAiSettings()).model,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: zodOutputFormat(Transcription) },
    messages: [
      {
        role: "user",
        content: [
          ...images.map((img) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: img.mediaType, data: img.data },
          })),
          { type: "text" as const, text: transcriptionPrompt() },
        ],
      },
    ],
  });
  checkStop(res.stop_reason);
  if (!res.parsed_output) throw new Error("Could not parse the transcription.");
  return res.parsed_output;
}

export async function markSpeaking(info: SpeakingInfo): Promise<SpeakingMark> {
  const res = await client().messages.parse({
    model: (await getAiSettings()).model,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: zodOutputFormat(SpeakingMark) },
    system: speakingSystemPrompt(loadRubric("speaking")),
    messages: [{ role: "user", content: speakingUserPrompt(info) }],
  });
  checkStop(res.stop_reason);
  if (!res.parsed_output) throw new Error("Could not parse the marking response.");
  return res.parsed_output;
}
