"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Task1, Task2 } from "@/lib/content-schemas";
import { Visual } from "@/components/charts";
import { CopyButton, ErrorBox, postJson } from "@/components/ui";
import { countWords } from "@/lib/prompts";
import { CRIT_LABEL, RULE_NAMES, detectiveLine, type Crit, type Finding } from "@/lib/coach/rules";
import { CHOICES, LEVELS, pickChoice, planQuestions, slotsFor, type Choice, type Level, type Slot } from "@/lib/coach/plan";
import { STEPS, assemble, emptySentence, nextLevel, prioritise, startStep, summarise, type CoachState, type SentenceState } from "@/lib/coach/session";
import { coachCopyPrompt, type CoachAsk, type CoachReply } from "@/lib/coach/prompts";
import { liveFindings, preview, shiftForEdit, stillValid, toSuggestions, type Option, type Suggestion } from "@/lib/coach/suggest";
import { Backdrop, SuggestionCard, SuggestionList } from "./Suggestions";

type Ask = { reply: CoachReply; removed: number; by: string };
const HELP = ["Show me where", "Ask me about it", "Give me a clue", "Show directions"];
const SUGGEST_KEY = "coach.suggestions";
const BOX = "input font-serif text-[17px] leading-7";

export default function ThinkMode({ id, task, initial, attemptId, habits, visual, engine }: { id: number; task: Task1 | Task2; initial: CoachState; attemptId: number | null; habits: Record<string, number>; visual?: string; engine: { kind: string; label: string } }) {
  const router = useRouter();
  const taskNo: 1 | 2 = "data" in task ? 1 : 2;
  const [st, setSt] = useState<CoachState>(initial);
  const slots = useMemo(() => slotsFor(task, st.level), [task, st.level]);
  const firstOpen = slots.findIndex((s) => !initial.sentences[s.key]?.kept);
  const [at, setAt] = useState(firstOpen < 0 ? slots.length : firstOpen);
  const [review, setReview] = useState(firstOpen < 0);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  // "Suggestions: On" (default) or "Questions only", remembered in this browser
  const [suggest, setSuggest] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(SUGGEST_KEY) === "questions") setSuggest(false);
    } catch {}
  }, []);
  const pickSuggest = (on: boolean) => {
    setSuggest(on);
    try {
      localStorage.setItem(SUGGEST_KEY, on ? "on" : "questions");
    } catch {}
  };
  const ref = useRef(st);
  ref.current = st;

  /* save shortly after each change, and when the page closes */
  const dirty = useRef(false);
  const update = useCallback((f: (s: CoachState) => CoachState) => {
    dirty.current = true;
    setSt(f);
  }, []);
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => {
      dirty.current = false;
      postJson("/api/writing/coach", { id, state: ref.current }).then(() => setSaveErr(null)).catch(() => {
        dirty.current = true;
        setSaveErr("Your last change isn't saved yet. Check that the app is still running; I'll try again when you type.");
      });
    }, 700);
    return () => clearTimeout(t);
  }, [st, id]);
  const lastInput = useRef(Date.now());
  useEffect(() => {
    const mark = () => (lastInput.current = Date.now());
    const tick = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastInput.current < 180_000) setSt((s) => ({ ...s, seconds: s.seconds + 10 }));
    }, 10_000);
    const bye = () => navigator.sendBeacon("/api/writing/coach", new Blob([JSON.stringify({ id, state: ref.current, flush: true })], { type: "application/json" }));
    window.addEventListener("keydown", mark);
    window.addEventListener("pointerdown", mark);
    window.addEventListener("pagehide", bye);
    return () => {
      clearInterval(tick);
      window.removeEventListener("keydown", mark);
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("pagehide", bye);
      bye(); // moving to another page of the app
    };
  }, [id]);

  const slot = slots[at] as Slot | undefined;
  const keptCount = slots.filter((s) => st.sentences[s.key]?.kept).length;
  const allKept = keptCount === slots.length;

  function keep(key: string, s: SentenceState, lastFindings: Finding[]) {
    const now = ref.current;
    const sentences = { ...now.sentences, [key]: { ...s, kept: s.text.trim(), open: [...new Set(lastFindings.map((f) => f.id))] } };
    const order = slots.filter((x) => sentences[x.key]?.kept).map((x) => sentences[x.key]);
    const lv = nextLevel(now.level, order.slice(now.levelSince));
    const changed = lv !== now.level;
    update((x) => ({ ...x, sentences, level: lv, levelSince: changed ? order.length : x.levelSince }));
    setNotice(changed ? (lv > now.level ? `Your last three first drafts were clean, so I'm stepping back to level ${lv}: ${LEVELS[lv - 1].short.toLowerCase()}.` : `The last three were hard work. Level ${lv} gives you more to hold on to.`) : null);
    const next = slots.findIndex((x, i) => i > at && !sentences[x.key]?.kept);
    const any = slots.findIndex((x) => !sentences[x.key]?.kept);
    const c = now.level < 4 && order.length % 3 === 1 ? pickChoice(taskNo, slots[at].role, now.choices.map((y) => y.id), lastFindings[0]?.crit) : undefined;
    setChoice(c ?? null);
    if (any < 0) setReview(true);
    else setAt(next >= 0 ? next : any);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/writing/coach" className="text-sm font-medium text-slate-500 hover:text-indigo-700">← Think mode</Link>
          <h1 className="text-xl font-bold tracking-tight">Task {taskNo} · {st.planned ? (review ? "Look back" : slot?.para) : "Plan"}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {st.level < 4 ? (
            <label className="flex items-center gap-2 text-slate-600">Help level
              <select className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value={st.level} onChange={(e) => { const l = Number(e.target.value) as Level; update((x) => ({ ...x, level: l, levelSince: keptCount })); setNotice(null); }}>
                {LEVELS.slice(0, 3).map((l) => <option key={l.level} value={l.level}>{l.level}. {l.name}</option>)}
              </select>
            </label>
          ) : <span className="tag bg-indigo-100 text-indigo-800">Level 4 · Independent</span>}
          {st.level < 4 && (
            <div role="group" aria-label="Suggestions" className="flex items-center gap-1.5 text-slate-600">
              Suggestions:
              <button type="button" aria-pressed={suggest} className={suggest ? "chip-active" : "chip"} onClick={() => pickSuggest(true)}>On</button>
              <button type="button" aria-pressed={!suggest} className={!suggest ? "chip-active" : "chip"} onClick={() => pickSuggest(false)}>Questions only</button>
            </div>
          )}
          {st.planned && keptCount > 0 && !allKept && <button className="btn-secondary" onClick={() => setReview(!review)}>{review ? "Back to writing" : "Look back"}</button>}
        </div>
      </header>
      {st.planned && (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Progress" aria-valuenow={keptCount} aria-valuemin={0} aria-valuemax={slots.length}>
          <div className="h-full bg-indigo-600 transition-all" style={{ width: `${(keptCount / slots.length) * 100}%` }} />
        </div>
      )}
      <ErrorBox error={saveErr} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <aside className="space-y-4">
          <details className="card" open>
            <summary className="text-sm font-semibold">The question</summary>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{task.prompt}</p>
            {"data" in task && <div className="mt-3"><Visual data={task.data} title={task.title} /></div>}
          </details>
          {st.planned && st.plan.some(Boolean) && (
            <details className="card">
              <summary className="text-sm font-semibold">My plan</summary>
              <ul className="mt-2 space-y-2 text-sm">{planQuestions(task).map((p, i) => st.plan[i] && <li key={i}><span className="block text-xs text-slate-500">{p.q}</span>{st.plan[i]}</li>)}</ul>
            </details>
          )}
          {st.planned && !review && keptCount > 0 && (
            <div className="card">
              <div className="flex items-baseline justify-between"><h2 className="text-sm font-semibold">My answer so far</h2><span className="text-xs tabular-nums text-slate-500">{countWords(assemble(slots, st))} words</span></div>
              <div className="mt-2 space-y-3 text-[15px] leading-relaxed">
                {[...new Set(slots.map((s) => s.para))].map((p) => {
                  const own = slots.map((s, i) => ({ s, i })).filter(({ s }) => s.para === p && st.sentences[s.key]?.kept);
                  return own.length > 0 && (
                    <p key={p}>{own.map(({ s, i }) => <span key={s.key} role="button" tabIndex={0} title={`Work on this again: ${s.name}`} onClick={() => { setChoice(null); setAt(i); }} onKeyDown={(e) => { if (e.key === "Enter") { setChoice(null); setAt(i); } }} className={`cursor-pointer rounded hover:bg-indigo-50 ${i === at ? "bg-indigo-100" : ""}`}>{st.sentences[s.key].kept} </span>)}</p>
                  );
                })}
              </div>
              <p className="muted mt-2 text-xs">Click a sentence to work on it again.</p>
            </div>
          )}
        </aside>

        <main className="min-w-0 space-y-4">
          {notice && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">{notice}</p>}
          {!st.planned ? (
            <Plan task={task} plan={st.plan} level={st.level} onChange={(plan) => update((x) => ({ ...x, plan }))} onDone={() => update((x) => ({ ...x, planned: true }))} />
          ) : choice ? (
            <ChoiceCard key={choice.id} c={choice} onDone={(pick, why) => { if (pick) update((x) => ({ ...x, choices: [...x.choices, { id: choice.id, pick, why }] })); setChoice(null); }} />
          ) : review || !slot ? (
            <Review
              slots={slots} st={st} all={allKept} taskNo={taskNo} attemptId={attemptId}
              onMark={async () => {
                const r = await postJson<{ attemptId: number }>("/api/writing/coach", { id, state: ref.current, finish: true });
                router.push(`/writing/attempt/${r.attemptId}`);
              }}
              onOpen={(i) => { setReview(false); setAt(i); }}
            />
          ) : (
            <Sentence
              key={`${slot.key}-${st.level === 4}`} id={id} slot={slot} level={st.level} task={taskNo} habits={habits} engine={engine} suggest={suggest && st.level < 4}
              s={st.sentences[slot.key] ?? emptySentence(st.level)} getState={() => ref.current}
              onChange={(s) => update((x) => ({ ...x, sentences: { ...x.sentences, [slot.key]: s } }))}
              onKeep={(s, f) => keep(slot.key, s, f)}
              ask={(sentence) => ({ task: taskNo, promptText: task.prompt, visualDescription: visual, job: `${slot.para}, “${slot.name}”: ${slot.job}`, sentence, previous: slots.slice(0, at).map((x) => st.sentences[x.key]?.kept ?? "").filter(Boolean), plan: st.plan, level: st.level })}
            />
          )}
        </main>
      </div>
    </div>
  );
}

/* ---------- plan ---------- */

function Plan({ task, plan, level, onChange, onDone }: { task: Task1 | Task2; plan: string[]; level: Level; onChange: (p: string[]) => void; onDone: () => void }) {
  const qs = planQuestions(task);
  const ready = qs.every((_, i) => countWords(plan[i] ?? "") >= 3);
  return (
    <section className="card space-y-5">
      <div>
        <h2 className="h2">Think before you write</h2>
        <p className="muted">Short notes are fine, and Nepali is fine too. Nobody marks this part.</p>
      </div>
      {qs.map((p, i) => {
        const v = plan[i] ?? "";
        return (
          <div key={i}>
            <label className="block text-[15px] font-medium" htmlFor={`plan-${i}`}>{p.q}</label>
            <textarea id={`plan-${i}`} rows={2} className="input mt-1.5" value={v} onChange={(e) => { const n = qs.map((_, k) => plan[k] ?? ""); n[i] = e.target.value; onChange(n); }} />
            {countWords(v) >= 3 && level < 4 && <p className="mt-1 text-sm text-indigo-800">Push it further: {p.push}</p>}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={!ready && level < 4} onClick={onDone}>Start writing</button>
        {!ready && level < 4 && <span className="muted">Write a few words for each question first.</span>}
      </div>
    </section>
  );
}

/* ---------- one sentence ---------- */

function Sentence({ id, slot, level, task, s, habits, engine, suggest, getState, onChange, onKeep, ask }: {
  id: number; slot: Slot; level: Level; task: 1 | 2; s: SentenceState; habits: Record<string, number>; engine: { kind: string; label: string }; suggest: boolean;
  getState: () => CoachState; onChange: (s: SentenceState) => void; onKeep: (s: SentenceState, f: Finding[]) => void; ask: (sentence: string) => CoachAsk;
}) {
  const whole = level === 4;
  const unit = whole ? "paragraph" : "sentence";
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [checked, setChecked] = useState("");
  const [gone, setGone] = useState<string[]>([]);
  const [shown, setShown] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [keeping, setKeeping] = useState(false);
  const [guess, setGuess] = useState<Crit | null>(null);
  const [help, setHelp] = useState(level === 1);
  const [deep, setDeep] = useState<Ask | null>(null);
  const [deepBusy, setDeepBusy] = useState(false);
  const [deepShow, setDeepShow] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLTextAreaElement>(null);
  const sRef = useRef(s);
  sRef.current = s;
  const set = (p: Partial<SentenceState>) => { const n = { ...sRef.current, ...p }; sRef.current = n; onChange(n); };
  const clue = () => set({ clues: sRef.current.clues + 1 });

  /* ---- live suggestions ("Suggestions: On"): checked 600 ms after typing stops, never while typing ---- */
  const [live, setLive] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState<{ key: string; focus: boolean } | null>(null);
  const [liveNote, setLiveNote] = useState<string | null>(null);
  const [scroll, setScroll] = useState(0);
  const seq = useRef(0);
  const inflight = useRef<AbortController | null>(null);
  const visible = suggest ? live.filter((x) => !(s.ignored ?? []).includes(x.ignoreKey)) : [];
  const current = open ? visible.find((x) => x.key === open.key) ?? null : null;

  function typed(text: string) {
    const before = sRef.current.text;
    set({ text });
    if (suggest) setLive((l) => shiftForEdit(before, text, l)); // keep the underlines on their words until the next check
  }

  useEffect(() => {
    if (!suggest) {
      setLive([]);
      setOpen(null);
      return;
    }
    inflight.current?.abort(); // typing again cancels the old request
    const text = s.text;
    if (!text.trim()) {
      setLive([]);
      return;
    }
    const t = setTimeout(async () => {
      const my = ++seq.current;
      const ctl = new AbortController();
      inflight.current = ctl;
      try {
        const r = await fetch("/api/writing/coach/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, key: slot.key, text, state: getState(), fixes: true }), signal: ctl.signal });
        if (!r.ok) return;
        const { findings } = (await r.json()) as { findings: Finding[] };
        const el = box.current;
        if (my !== seq.current || !el || el.value !== text) return; // a late reply for older text
        setLive(toSuggestions(text, liveFindings(text, findings, el.selectionStart ?? text.length)));
      } catch {
        /* cancelled, or the app is not reachable: the underlines simply stay as they were */
      }
    }, 600);
    return () => clearTimeout(t);
  }, [s.text, suggest]);

  // the box grows with the text, so it never scrolls and the underlines always sit under their words
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (!suggest) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [s.text, suggest]);

  function openAt(caret: number, focus: boolean) {
    const hit = visible.find((x) => x.start <= caret && caret <= x.end) ?? (focus ? visible.find((x) => x.start >= caret) ?? visible[0] : undefined);
    setOpen(hit ? { key: hit.key, focus } : null);
  }

  function closeCard() {
    setOpen(null);
    box.current?.focus();
  }

  /** The only place the text changes for a suggestion, and only after "Yes, replace". */
  function replace(sg: Suggestion, o: Option) {
    const el = box.current;
    if (!el) return;
    const text = el.value;
    if (!stillValid(text, sg)) {
      setLive((l) => l.filter((x) => x.key !== sg.key));
      setOpen(null);
      setLiveNote("You changed those words after the suggestion was made, so I dropped it.");
      return;
    }
    const p = preview(text, sg, o);
    el.focus();
    el.setSelectionRange(o.start, o.end);
    // insertText keeps the browser's own undo history, so Ctrl+Z brings the old words back
    let done = false;
    try {
      done = document.execCommand("insertText", false, o.text);
    } catch {}
    if (!done || el.value === text) {
      el.setRangeText(o.text, o.start, o.end, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    set({ clues: sRef.current.clues + 1, accepted: [...(sRef.current.accepted ?? []), { rule: sg.rule, before: p.before, after: p.after, ...(sg.reason ? { reason: sg.reason } : {}), at: new Date().toISOString() }] });
    setOpen(null);
    setLiveNote(null);
  }

  function ignore(sg: Suggestion) {
    set({ ignored: [...new Set([...(sRef.current.ignored ?? []), sg.ignoreKey])] });
    closeCard();
  }

  const stale = findings !== null && s.text.trim() !== checked;
  const keyOf = (f: Finding, list: Finding[]) => `${f.id}#${list.filter((x) => x.id === f.id).indexOf(f)}`;
  const top = findings ? findings.slice(0, 3) : [];

  async function check() {
    const text = s.text.trim();
    if (!text || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await postJson<{ findings: Finding[] }>("/api/writing/coach/check", { id, key: slot.key, text, state: getState() });
      const list = prioritise(r.findings, habits);
      const ids = new Set(list.map((f) => f.id));
      const before = [...new Set((findings ?? []).map((f) => f.id))];
      setGone(before.filter((x) => !ids.has(x)));
      setFindings(list);
      setChecked(text);
      setKeeping(false);
      setDeep(null);
      setDeepShow({});
      setGuess(null);
      const cur = sRef.current;
      set({ ...(cur.drafts.at(-1) === text ? {} : { drafts: [...cur.drafts, text] }), ...(cur.drafts.length === 0 ? { first: list.map((f) => f.id), level } : {}) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function deeper() {
    setDeepBusy(true);
    setErr(null);
    try {
      setDeep(await postJson<Ask>("/api/writing/coach/ask", { id, ...ask(s.text.trim()) }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setDeepBusy(false);
    }
  }

  const waitingGuess = whole && findings !== null && !stale && guess === null;
  const revised = s.drafts.length > 1;
  const noteReady = countWords(s.note ?? "") >= 3;
  const needsNote = revised || (findings?.length ?? 0) > 0;

  return (
    <section className="card space-y-4">
      <div>
        <div className="text-sm font-medium text-indigo-700">{slot.name}</div>
        <h2 className="mt-0.5 text-xl font-semibold leading-snug tracking-tight">{slot.job}</h2>
      </div>

      {help ? (
        <div className="rounded-xl bg-slate-50 p-3 text-sm">
          <ul className="space-y-1.5">{(level === 2 ? slot.think.slice(0, 1) : slot.think).map((q) => <li key={q}>{q}</li>)}</ul>
          {slot.shapes.length > 0 && <Directions title="Ways to build it. Which one fits your idea?" items={slot.shapes} />}
        </div>
      ) : level === 2 ? (
        <p className="rounded-xl bg-slate-50 p-3 text-sm">{slot.think[0]} {slot.shapes.length > 0 && <button className="ml-1 font-semibold text-indigo-700 hover:underline" onClick={() => { setHelp(true); clue(); }}>Show ways to build it</button>}</p>
      ) : (
        <button className="text-sm font-semibold text-indigo-700 hover:underline" onClick={() => { setHelp(true); clue(); }}>I don&apos;t know how to start</button>
      )}

      <div>
        <label className="sr-only" htmlFor="sentence">Your {unit}</label>
        <div className="relative">
          {suggest && <Backdrop text={s.text} marks={visible} active={current?.key ?? null} className={BOX} scrollTop={scroll} />}
          <textarea
            id="sentence" ref={box} rows={whole ? 8 : 3} className={BOX} value={s.text} placeholder={`Write your ${unit} here`}
            style={suggest ? { position: "relative", display: "block", background: "transparent", resize: "none", overflow: "hidden" } : undefined}
            aria-describedby={suggest ? "suggest-hint" : undefined}
            spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" data-gramm="false" autoFocus
            onChange={(e) => typed(e.target.value)}
            onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
            onClick={(e) => { if (suggest && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) openAt(e.currentTarget.selectionStart, false); }}
            onKeyDown={(e) => {
              if (suggest && e.altKey && e.key === "ArrowDown") { e.preventDefault(); openAt(e.currentTarget.selectionStart, true); return; }
              if (e.key === "Escape" && open) { e.preventDefault(); setOpen(null); return; }
              if (e.key === "Enter" && (!whole || e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); }
            }}
          />
        </div>
        {suggest && (
          <div className="mt-2 space-y-2">
            <p id="suggest-hint" className="text-xs text-slate-500">
              Underlines appear as you type: <span className="text-red-700">red</span> grammar or spelling, <span className="text-blue-700">blue</span> word choice, <span className="text-purple-700">purple</span> the whole sentence. Click one, or press Alt+↓. Nothing changes until you say yes.
            </p>
            <SuggestionList list={visible} open={current?.key ?? null} onOpen={(k) => setOpen({ key: k, focus: true })} />
            {current && <SuggestionCard key={current.key} s={current} text={s.text} focus={open?.focus ?? false} onReplace={replace} onIgnore={ignore} onClose={closeCard} />}
            {liveNote && <p className="text-sm text-amber-800" role="status">{liveNote}</p>}
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button className={findings === null || stale ? "btn-primary" : "btn-secondary"} disabled={busy || !s.text.trim() || (findings !== null && !stale)} onClick={check}>{busy ? "Reading…" : findings === null ? `Challenge my ${unit}` : "Check my new version"}</button>
          <span className="text-xs text-slate-500">{countWords(s.text)} words{s.drafts.length > 0 && ` · version ${s.drafts.length}${stale ? ", editing" : ""}`}</span>
        </div>
      </div>
      <ErrorBox error={err} />

      {waitingGuess && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
          <p className="font-medium">You judge first. Which is weakest in this paragraph?</p>
          <div className="mt-2 flex flex-wrap gap-2">{(Object.keys(CRIT_LABEL) as Crit[]).map((c) => <button key={c} className="btn-secondary" onClick={() => setGuess(c)}>{CRIT_LABEL[c]}</button>)}</div>
        </div>
      )}

      {findings !== null && !waitingGuess && (
        <div className={`space-y-3 ${stale ? "opacity-60" : ""}`} aria-live="polite">
          {gone.length > 0 && <p className="text-sm font-medium text-emerald-800">✓ You fixed: {gone.map((g) => RULE_NAMES[g] ?? g).join(", ")}</p>}
          {guess && <p className="text-sm">You said <b>{CRIT_LABEL[guess].toLowerCase()}</b>. {findings.length === 0 ? "I found nothing to question there or anywhere else." : findings.some((f) => f.crit === guess) ? "I see something there too." : "I don't see a problem there, but I do see one somewhere else."}</p>}
          {findings.length > 0 ? (
            <>
              {startStep(level) === 0 && <p className="font-medium">I see {findings.length} {findings.length === 1 ? "thing" : "things"} to look at: {detectiveLine(findings)}. Can you find {findings.length === 1 ? "it" : "them"} before I show you?</p>}
              <Lens text={checked} marks={top.filter((f) => f.end > 0 && (shown[keyOf(f, findings)] ?? startStep(level)) >= 1)} />
              <ol className="space-y-2">
                {top.map((f, i) => {
                  const k = keyOf(f, findings);
                  const step = shown[k] ?? startStep(level);
                  const max = f.directions.length ? 4 : 3;
                  const times = habits[f.id === "their-there" ? "there-their" : f.id] ?? 0;
                  const quote = f.end > 0 ? checked.slice(f.start, f.end) : "";
                  const reveal = () => { setShown((x) => ({ ...x, [k]: step + 1 })); clue(); };
                  if (step === 0) return <li key={k} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm">{CRIT_LABEL[f.crit]}<button className="font-semibold text-indigo-700 hover:underline" onClick={reveal}>{HELP[0]}</button></li>;
                  return (
                    <li key={k} className="rounded-xl border border-slate-200 p-3">
                      <div className="text-xs font-medium text-slate-500">{CRIT_LABEL[f.crit]}{step >= 2 && times >= 3 && <span className="ml-2 text-amber-800">A habit: {times} times in your marked writing</span>}</div>
                      {step === 1 && <p className="mt-1 text-sm">{quote && !whole ? <>Look at “{quote}”. What would you question about it?</> : quote ? <>Look at “{quote.length > 70 ? quote.slice(0, 70) + "…" : quote}”.</> : <>It is about the whole {unit}, not one word.</>}</p>}
                      {step >= 2 && <p className="mt-1 text-[15px] font-medium leading-relaxed">{f.question}</p>}
                      {step >= 3 && <p className="mt-2 text-sm text-slate-700"><b>Clue.</b> {f.clue}</p>}
                      {step >= 4 && <Directions title="Directions. Which one says what you mean?" items={f.directions} />}
                      {step < max && <button className="mt-2 text-sm font-semibold text-indigo-700 hover:underline" onClick={reveal}>{HELP[step]}</button>}
                    </li>
                  );
                })}
              </ol>
              {findings.length > 3 && <p className="muted">{findings.length - 3} more after {top.length === 1 ? "this" : "these"}. Deal with the important ones first.</p>}
            </>
          ) : (
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-sm text-emerald-900">I have nothing left to question. That doesn&apos;t mean it is perfect, so one more from me:</p>
              <p className="mt-1 text-[15px] font-medium">{slot.stretch}</p>
            </div>
          )}

          {!stale && (
            <div className="border-t border-slate-100 pt-3">
              {deep ? (
                <Deep d={deep} show={deepShow} onShow={(k) => { setDeepShow((x) => ({ ...x, [k]: true })); clue(); }} />
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {engine.kind !== "copy" && <button className="btn-secondary" disabled={deepBusy} onClick={deeper}>{deepBusy ? "Thinking of questions…" : `Deeper questions from ${engine.label}`}</button>}
                  <CopyButton label={engine.kind === "copy" ? "Discuss it in claude.ai (copy)" : "Copy for claude.ai"} className="btn-ghost" text={() => coachCopyPrompt(ask(s.text.trim()))} />
                </div>
              )}
            </div>
          )}

          {!stale && (!keeping ? (
            <button className={findings.length ? "btn-ghost" : "btn-primary"} onClick={() => (needsNote ? setKeeping(true) : onKeep(sRef.current, findings))}>{findings.length ? "I'm sure. Let me defend it" : `Keep this ${unit}`}</button>
          ) : (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3">
              {revised && (
                <div className="space-y-1 text-sm">
                  <p><span className="text-slate-500">First:</span> {s.drafts[0]}</p>
                  <p><span className="text-slate-500">Now:</span> <b className="font-semibold">{s.text}</b></p>
                </div>
              )}
              <label className="block text-sm font-medium" htmlFor="note">{findings.length ? "Why is it right as it is? (I can be wrong.)" : "What did you change, and why does it work better?"}</label>
              <input id="note" className="input" value={s.note ?? ""} autoFocus onChange={(e) => set({ note: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && noteReady) onKeep(sRef.current, findings); }} />
              <div className="flex flex-wrap items-center gap-3"><button className="btn-primary" disabled={!noteReady} onClick={() => onKeep(sRef.current, findings)}>Keep it and go on</button>{!noteReady && <span className="muted">A few words are enough.</span>}</div>
            </div>
          ))}
        </div>
      )}
      {task === 1 && findings === null && slot.role === "figures" && <p className="muted">Keep the visual in view. Check each number against its group and its year.</p>}
    </section>
  );
}

function Directions({ title, items }: { title: string; items: { text: string; note: string }[] }) {
  return (
    <div className="mt-3 text-sm">
      <div className="font-medium">{title}</div>
      <ul className="mt-1 space-y-1">{items.map((x) => <li key={x.text}><b className="font-semibold">{x.text}</b><span className="text-slate-600">: {x.note}</span></li>)}</ul>
    </div>
  );
}

/** The checked text with the questioned parts marked. */
function Lens({ text, marks }: { text: string; marks: Finding[] }) {
  if (!marks.length) return null;
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of [...marks].sort((a, b) => a.start - b.start)) {
    if (m.start < at) continue;
    out.push(text.slice(at, m.start), <mark key={m.start} className="rounded bg-amber-200 px-0.5">{text.slice(m.start, m.end)}</mark>);
    at = m.end;
  }
  out.push(text.slice(at));
  return <p className="whitespace-pre-wrap rounded-xl bg-slate-50 px-3 py-2 font-serif text-[16px] leading-7">{out}</p>;
}

function Deep({ d, show, onShow }: { d: Ask; show: Record<string, boolean>; onShow: (k: string) => void }) {
  const r = d.reply;
  const empty = !r.questions.length && !r.challenge;
  return (
    <div className="space-y-3 text-sm">
      <div className="text-xs text-slate-500">Questions from {d.by}. {d.by.startsWith("local") && "A small model can be wrong, so trust your own check."}{d.removed > 0 && " I removed a part that gave the answer away."}</div>
      {r.working && <p className="text-emerald-900">{r.working}</p>}
      {r.questions.map((q, i) => (
        <div key={i}>
          <p className="text-[15px] font-medium">{q.focus && <span className="mr-1 rounded bg-amber-100 px-1 font-serif font-normal">{q.focus}</span>}{q.question}</p>
          {q.clue && (show[`q${i}`] ? <p className="mt-1 text-slate-700"><b>Clue.</b> {q.clue}</p> : <button className="mt-1 font-semibold text-indigo-700 hover:underline" onClick={() => onShow(`q${i}`)}>Give me a clue</button>)}
        </div>
      ))}
      {r.directions.length > 0 && (show.dir ? <Directions title="Directions. Which one says what you mean?" items={r.directions} /> : <button className="font-semibold text-indigo-700 hover:underline" onClick={() => onShow("dir")}>Show directions</button>)}
      {r.challenge && <p className="rounded-xl bg-slate-50 p-3">A sceptical reader asks: <b className="font-medium">{r.challenge}</b></p>}
      {empty && <p>It gave away the answer, so I hid its reply. Use the questions above.</p>}
    </div>
  );
}

/* ---------- which is stronger? ---------- */

function ChoiceCard({ c, onDone }: { c: Choice; onDone: (pick: "a" | "b" | "either" | null, why: string) => void }) {
  const [pick, setPick] = useState<"a" | "b" | "either" | null>(null);
  const [why, setWhy] = useState("");
  const [open, setOpen] = useState(false);
  const opts = [["a", c.a], ["b", c.b], ["either", "It depends on what you mean"]] as const;
  return (
    <section className="card space-y-4">
      <div><div className="text-sm font-medium text-indigo-700">Quick choice · {CRIT_LABEL[c.crit]}</div><h2 className="mt-0.5 text-lg font-semibold">{c.ask}</h2></div>
      <div className="grid gap-2">
        {opts.map(([k, t]) => (
          <button key={k} disabled={open} aria-pressed={pick === k} onClick={() => setPick(k)} className={`rounded-xl border px-4 py-3 text-left text-[15px] ${open && c.best === k ? "border-emerald-600 bg-emerald-50" : pick === k ? "border-indigo-600 bg-indigo-50" : "border-slate-200 bg-white hover:border-indigo-300"} ${k === "either" ? "text-slate-600" : "font-serif"}`}>{t}</button>
        ))}
      </div>
      {pick && !open && (
        <div className="space-y-2">
          <label className="block text-sm font-medium" htmlFor="why">Why? Say it before I do.</label>
          <input id="why" className="input" value={why} autoFocus onChange={(e) => setWhy(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && countWords(why) >= 3) setOpen(true); }} />
          <button className="btn-primary" disabled={countWords(why) < 3} onClick={() => setOpen(true)}>Compare with my reason</button>
        </div>
      )}
      {open && (
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-[15px]">
            <p><span className="text-slate-500">You:</span> {why}</p>
            <p><span className="text-slate-500">{pick === c.best ? "Same choice." : "I'd choose differently."}</span> {c.why}</p>
          </div>
          <button className="btn-primary" onClick={() => onDone(pick, why)}>Next {"→"}</button>
        </div>
      )}
      {!open && <button className="btn-ghost -ml-3" onClick={() => onDone(null, "")}>Skip</button>}
    </section>
  );
}

/* ---------- look back ---------- */

const SELF_CHECK: Record<1 | 2, string[]> = {
  2: ["Read only the first sentence of each paragraph. Do they tell your whole argument?", "Does your conclusion give the same answer as your introduction?", "Pick your weakest sentence. What single question would have made it better?"],
  1: ["Read only your overview. Could someone sketch the visual from it?", "Choose any two numbers and check them against the visual again.", "Pick your weakest sentence. What single question would have made it better?"],
};

function Review({ slots, st, all, taskNo, attemptId, onMark, onOpen }: { slots: Slot[]; st: CoachState; all: boolean; taskNo: 1 | 2; attemptId: number | null; onMark: () => Promise<void>; onOpen: (i: number) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const text = assemble(slots, st);
  const sum = summarise(st);
  const wc = countWords(text);
  const min = taskNo === 1 ? 150 : 250;
  const changed = slots.map((s, i) => ({ s, i, x: st.sentences[s.key] })).filter(({ x }) => x?.kept && x.drafts.length > 1 && x.drafts[0] !== x.kept);
  const accepted = slots.flatMap((s) => (st.sentences[s.key]?.accepted ?? []).map((a, n) => ({ ...a, id: `${s.key}-${n}` })));
  const list = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${RULE_NAMES[k] ?? k}${n > 1 ? ` (${n})` : ""}`).join(", ");
  return (
    <div className="space-y-4">
      <section className="card">
        <div className="flex items-baseline justify-between gap-3"><h2 className="h2">Your answer</h2><span className={`text-sm tabular-nums ${all && wc < min ? "text-amber-800" : "text-slate-500"}`}>{wc} words{all && wc < min ? `, the minimum is ${min}` : ""}</span></div>
        <div className="prose-ielts mt-3 font-serif text-[16px]">{text.split("\n\n").map((p, i) => <p key={i}>{p}</p>)}</div>
        <h3 className="mt-4 text-sm font-semibold">Before anyone marks it, you do</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{SELF_CHECK[taskNo].map((q) => <li key={q}>{q}</li>)}</ul>
        <ErrorBox error={err} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {attemptId ? (
            <Link href={`/writing/attempt/${attemptId}`} className="btn-primary">See the marking</Link>
          ) : all ? (
            <button className="btn-primary" disabled={busy} onClick={async () => { setBusy(true); setErr(null); try { await onMark(); } catch (e) { setErr((e as Error).message); setBusy(false); } }}>{busy ? "Opening…" : "Get it marked"}</button>
          ) : (
            <span className="muted">Finish every part and you can send it for marking.</span>
          )}
          <Link href={`/writing/start?task=${taskNo}`} className="btn-secondary">Now write a new one alone, timed</Link>
        </div>
        {all && !attemptId && <p className="muted mt-2">You had help, so this score stays out of your band charts and your predicted score.</p>}
      </section>

      <section className="card space-y-3">
        <h2 className="h2">What your thinking changed</h2>
        {changed.length === 0 && <p className="muted">You kept every first version.</p>}
        <ol className="divide-y divide-slate-100">
          {changed.map(({ s, i, x }) => (
            <li key={s.key} className="space-y-1 py-3 text-sm first:pt-0">
              <p className="text-slate-500">{x.drafts[0]}</p>
              <p className="font-medium">{x.kept}</p>
              {x.note && <p className="text-indigo-800">Your reason: {x.note}</p>}
              {!attemptId && <button className="text-xs font-semibold text-indigo-700 hover:underline" onClick={() => onOpen(i)}>Work on it again</button>}
            </li>
          ))}
        </ol>
        {list(sum.fixed) && <p className="text-sm"><b>Fixed by you:</b> {list(sum.fixed)}</p>}
        {list(sum.open) && <p className="text-sm"><b>Still open:</b> {list(sum.open)}</p>}
        <p className="text-sm tabular-nums"><b>Per {st.level === 4 ? "paragraph" : "sentence"}:</b> {sum.firstDraft.toFixed(1)} weaknesses in the first draft, {sum.clues.toFixed(1)} clues used.</p>
      </section>

      {accepted.length > 0 && (
        <section className="card space-y-3">
          <div>
            <h2 className="h2">Suggestions you accepted</h2>
            <p className="muted">Read each pair. Next time, could you make the change without help?</p>
          </div>
          <ol className="divide-y divide-slate-100">
            {accepted.map((a) => (
              <li key={a.id} className="space-y-0.5 py-2 text-sm first:pt-0">
                <p><span className="text-slate-500">Before:</span> <span className="font-serif">{a.before}</span></p>
                <p><span className="text-slate-500">After:</span> <span className="font-serif font-medium">{a.after}</span></p>
                {a.reason && <p className="text-xs text-slate-600">{a.reason}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
