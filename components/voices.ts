"use client";
// Picks a different browser voice for each speaker (by accent and gender) and speaks text sentence by sentence.
// Best in Microsoft Edge (natural "Online" voices for UK, Australia, US, Canada, NZ, Ireland, India…) or Chrome.

export interface SpeakerDef {
  id: string;
  name: string;
  gender: "f" | "m";
  accent: string;
}
export interface VoiceChoice {
  voice: SpeechSynthesisVoice | null;
  pitch: number;
}

const FEMALE = /female|sonia|libby|maisie|hollie|bella|abbi|natasha|annette|carly|elsie|freya|joanne|kim\b|tina|jenny|aria|ana\b|michelle|emma|ava|clara|molly|emily|neerja|leah|luna|zira|hazel|susan|catherine|linda|heera|karen|moira|tessa|samantha|fiona|victoria|serena|kate|olivia|sara|nancy|jane|amber|ashley|cora|elizabeth|monica|yan|rosa|imogen/i;
const MALE = /\bmale|ryan|thomas|alfie|elliot|ethan|noah|oliver|ollie|william|darren|duncan|ken\b|neil|tim\b|guy|davis|tony|jason|christopher|eric|brian|andrew|liam|mitchell|connor|prabhat|luke|david|mark|george|james|daniel|arthur|rishi|aaron|fred|gordon|lee\b|roger|steffan|jacob|brandon|kai|ravi|sean|chilemba/i;

export function genderOf(v: SpeechSynthesisVoice): "f" | "m" | null {
  const n = v.name.replace(/microsoft|google|online|natural|english|\(.*?\)/gi, " ");
  if (/female/i.test(v.name)) return "f";
  if (/\bmale/i.test(v.name)) return "m";
  if (FEMALE.test(n)) return "f";
  if (MALE.test(n)) return "m";
  return null;
}

export function englishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
}

/** Voices load asynchronously in Chrome/Edge. */
export function loadVoices(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return resolve([]);
    const now = englishVoices();
    if (now.length) return resolve(now);
    const done = () => resolve(englishVoices());
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

function score(v: SpeechSynthesisVoice, sp: { gender: "f" | "m"; accent: string }, used: Set<string>) {
  let s = 0;
  const lang = v.lang.replace("_", "-").toUpperCase();
  if (lang.endsWith(`-${sp.accent}`)) s += 6;
  else if (lang.endsWith("-GB")) s += 3; // IELTS default
  const g = genderOf(v);
  if (g === sp.gender) s += 5;
  else if (g) s -= 4;
  if (/natural|online|neural/i.test(v.name)) s += 2;
  if (/google/i.test(v.name)) s += 1;
  if (used.has(v.voiceURI)) s -= 7;
  return s;
}

/** One voice per speaker; if two speakers must share a voice, the pitch is changed so they still sound different. */
export function assignVoices(speakers: SpeakerDef[], voices: SpeechSynthesisVoice[]): Record<string, VoiceChoice> {
  const used = new Set<string>();
  const out: Record<string, VoiceChoice> = {};
  for (const sp of speakers) {
    let best: SpeechSynthesisVoice | null = null;
    let bestS = -Infinity;
    for (const v of voices) {
      const s = score(v, sp, used);
      if (s > bestS) {
        bestS = s;
        best = v;
      }
    }
    const shared = best ? used.has(best.voiceURI) : false;
    const g = best ? genderOf(best) : null;
    let pitch = 1;
    if (!best || g !== sp.gender) pitch = sp.gender === "f" ? 1.25 : 0.8;
    if (shared) pitch = sp.gender === "f" ? 1.3 : 0.75;
    if (best) used.add(best.voiceURI);
    out[sp.id] = { voice: best, pitch };
  }
  return out;
}

export function narratorVoice(voices: SpeechSynthesisVoice[]): VoiceChoice {
  return assignVoices([{ id: "_n", name: "Narrator", gender: "m", accent: "GB" }], voices)._n;
}

/** Split into sentence-sized chunks: Chrome stops long utterances after ~15 seconds. */
export function chunks(text: string): string[] {
  const parts = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  for (const p of parts) {
    const t = p.trim();
    if (!t) continue;
    if (out.length && out[out.length - 1].length + t.length < 120) out[out.length - 1] += " " + t;
    else out.push(t);
  }
  return out;
}

/** Speak text; resolves when finished or when `cancelled()` turns true. */
export async function speakLine(text: string, choice: VoiceChoice, rate: number, cancelled: () => boolean): Promise<void> {
  const synth = window.speechSynthesis;
  for (const c of chunks(text)) {
    if (cancelled()) return;
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(c);
      if (choice.voice) {
        u.voice = choice.voice;
        u.lang = choice.voice.lang;
      } else u.lang = "en-GB";
      u.pitch = choice.pitch;
      u.rate = rate;
      let finished = false;
      const end = () => {
        if (finished) return;
        finished = true;
        clearInterval(watch);
        clearTimeout(safety);
        resolve();
      };
      u.onend = end;
      u.onerror = end;
      // safety net if the browser never fires onend
      const safety = setTimeout(end, (c.split(/\s+/).length / (2.6 * rate)) * 1000 + 4000);
      const watch = setInterval(() => {
        if (cancelled()) {
          synth.cancel();
          end();
        }
      }, 150);
      synth.speak(u);
    });
  }
}
