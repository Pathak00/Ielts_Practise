import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { resolveEngine, NoApiKeyError } from "../marker";
import { chat, DEFAULT_OLLAMA_URL } from "../ollama";
import { getSettings } from "../settings";
import { CoachReply, cleanCoachReply, coachSystemPrompt, coachUserPrompt, type CoachAsk } from "./prompts";

/** Deeper questions about one sentence, from whichever engine marks. Answers are filtered out. */
export async function askCoach(a: CoachAsk): Promise<{ reply: CoachReply; removed: number; by: string }> {
  const e = await resolveEngine();
  if (e.kind === "copy") throw new NoApiKeyError();
  let raw: CoachReply;
  if (e.kind === "claude") {
    const res = await new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }).messages.parse({
      model: getSettings().model,
      max_tokens: 4000,
      thinking: { type: "adaptive" },
      output_config: { effort: "low", format: zodOutputFormat(CoachReply) },
      system: coachSystemPrompt(),
      messages: [{ role: "user", content: coachUserPrompt(a) }],
    });
    if (!res.parsed_output) throw new Error("No usable reply. Try again.");
    raw = res.parsed_output;
  } else {
    raw = await chat(DEFAULT_OLLAMA_URL, e.model!, CoachReply, [
      { role: "system", content: coachSystemPrompt() },
      { role: "user", content: coachUserPrompt(a) },
    ]);
  }
  return { ...cleanCoachReply(raw, a.sentence), by: e.label };
}
