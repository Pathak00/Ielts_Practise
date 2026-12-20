// Think mode: finds likely weaknesses in ONE sentence and turns each into a question.
// Design rule: the question, clue and directions never contain a corrected version of the student's sentence.
// The one exception is `fixes`: a replacement offered only where the fix is certain, shown only in
// "Suggestions: On" mode, and applied only after the student confirms it. "Questions only" never sees them.
// Pure (no fs, no db) so it is instant, works offline and is easy to test.

export type Crit = "TR" | "CC" | "LR" | "GRA";
export const CRIT_LABEL: Record<Crit, string> = {
  TR: "Ideas & task",
  CC: "Coherence & cohesion",
  LR: "Vocabulary",
  GRA: "Grammar",
};

/** A possible direction. `note` says when it fits, so the student has to choose. */
export interface Direction {
  text: string;
  note: string;
}

/** A replacement the student may choose: exactly the range start–end becomes `text`. */
export interface Fix {
  start: number;
  end: number;
  text: string;
  /** When this option fits, if there is more than one. */
  note?: string;
}

export interface Finding {
  id: string;
  crit: Crit;
  /** Position in the sentence. Whole-sentence findings have start = end = 0. */
  start: number;
  end: number;
  /** Set when a whole-sentence finding was moved to cover one sentence of several (checkText). */
  scope?: "sentence";
  /** Certain replacements. Never shown in "Questions only". */
  fixes?: Fix[];
  /** Why the replacement is right, in one short line of simple English. */
  reason?: string;
  /** Clue 1: a question that makes the student look. */
  question: string;
  /** Clue 2: narrower, names the rule, still no answer. */
  clue: string;
  /** Clue 3: directions to choose between. */
  directions: Direction[];
}

export type Role = "paraphrase" | "position" | "overview" | "figures" | "compare" | "point" | "explain" | "example" | "link" | "conclude" | "free";

export interface CheckContext {
  task: 1 | 2;
  role: Role;
  promptText: string;
  /** Sentences already finished, in order. */
  previous?: string[];
  /** Task 1: what the chart shows. */
  chart?: ChartFacts;
  /** Known words, for the spelling check. */
  lexicon?: Map<string, number>;
}

export interface ChartFacts {
  /** name (lower case) → its values */
  groups: { name: string; values: number[] }[];
  /** How far off a read value may be and still count as fine. */
  tolerance: number;
  /** Numbers that are labels, not data (years, ages, categories). */
  labels: string[];
  /** The chart only covers finished time. */
  past: boolean;
}

interface Pattern {
  id: string;
  crit: Crit;
  re: RegExp;
  task?: 1 | 2;
  /** Return false to ignore this match. */
  ok?: (m: RegExpExecArray, s: string) => boolean;
  question: string | ((hit: string) => string);
  clue: string;
  directions?: Direction[];
  /** A replacement, only where it is certain. Return nothing when unsure: the question alone is shown. */
  fix?: (m: RegExpExecArray, s: string) => Fix[] | undefined;
  reason?: string;
}

const d = (text: string, note: string): Direction => ({ text, note });

/* ---------- building replacements ---------- */

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const caseLike = (orig: string, rep: string) => (/^[A-Z]/.test(orig) && rep ? rep[0].toUpperCase() + rep.slice(1) : rep);
/** Replace one whole word or phrase inside the match (the first, or the last, occurrence). */
function swap(m: RegExpExecArray, find: string, to: string | ((orig: string) => string), note?: string, last = false): Fix[] {
  const hits = [...m[0].matchAll(new RegExp(`(?<![A-Za-z'])${esc(find)}(?![A-Za-z'])`, "gi"))];
  const h = last ? hits.at(-1) : hits[0];
  if (!h) return [];
  const orig = h[0];
  return [{ start: m.index + h.index, end: m.index + h.index + orig.length, text: typeof to === "string" ? caseLike(orig, to) : to(orig), ...(note ? { note } : {}) }];
}
/** Replace the whole match, keeping its leading capital. */
const whole_ = (m: RegExpExecArray, ...opts: [string, string?][]): Fix[] => {
  const lead = m[0].length - m[0].trimStart().length;
  const t = m[0].trim();
  return opts.map(([text, note]) => ({ start: m.index + lead, end: m.index + lead + t.length, text: caseLike(t, text), ...(note ? { note } : {}) }));
};

const PLURAL_VERB: Record<string, string> = { is: "are", was: "were", has: "have", does: "do", goes: "go", studies: "study" };
const toPluralVerb = (v: string) => PLURAL_VERB[v.toLowerCase()] ?? v.replace(/s$/i, "");
const SINGULAR_VERB: Record<string, string> = { show: "shows", have: "has", are: "is", were: "was" };
const toSingularVerb = (v: string) => SINGULAR_VERB[v.toLowerCase()] ?? v + "s";
const PLURAL_SUBJECT = "The subject is plural, so the verb has no -s: they have, they are, they show.";
const UNCOUNT: Record<string, string> = {
  informations: "information", equipments: "equipment", advices: "advice", knowledges: "knowledge", infrastructures: "infrastructure", furnitures: "furniture",
  homeworks: "homework", evidences: "evidence", trafics: "traffic", traffics: "traffic", pollutions: "pollution", accomodations: "accommodation",
  softwares: "software", luggages: "luggage", employments: "employment", garbages: "garbage", consumptions: "consumption",
};
/** Irregular verbs with one right form, or two (past simple / past participle) to choose between. */
const IRREGULAR: Record<string, string | [string, string]> = {
  costed: "cost", putted: "put", cutted: "cut", hitted: "hit", spended: "spent", teached: "taught", buyed: "bought", catched: "caught", thinked: "thought",
  payed: "paid", leaded: "led", maked: "made", bringed: "brought", builded: "built", losed: "lost", choosen: "chosen", grinded: "ground",
  rised: ["rose", "risen"], growed: ["grew", "grown"], falled: ["fell", "fallen"], writed: ["wrote", "written"], breaked: ["broke", "broken"], choosed: ["chose", "chosen"], shrinked: ["shrank", "shrunk"],
};
const PAST_NOTE = "past simple: “it rose in 2010”";
const PART_NOTE = "after has / have / had, or in the passive: “it has risen”";
const COLLOCATION: Record<string, [string, string?][]> = {
  "more number of": [["a larger number of"], ["more"]],
  "in the mid of": [["in the middle of"]],
  "exact half": [["exactly half"]],
  "take a look on": [["take a look at"]],
  "discuss about": [["discuss"]],
  "emphasise on": [["emphasise"]],
  "emphasize on": [["emphasize"]],
  "according to me": [["in my view"]],
  "in my point of view": [["in my view", "shorter"], ["from my point of view", "keeps “point of view”"]],
  "in the other hand": [["on the other hand"]],
  "in contrary": [["on the contrary"]],
  "cope up with": [["cope with"]],
  "comprise of": [["comprise", "without “of”"], ["consist of", "a different verb that does take “of”"]],
  "despite of": [["despite"], ["in spite of"]],
  "reason is because": [["reason is that"]],
  "different of": [["different from"]],
  "married with": [["married to"]],
  "depend of": [["depend on"]],
  "depends of": [["depends on"]],
  "depended of": [["depended on"]],
  "make a research": [["do research"]],
  "did a mistake": [["made a mistake"]],
  "do a mistake": [["make a mistake"]],
  "since many years": [["for many years"]],
  "most of people": [["most people"]],
  "the starting of": [["the start of"]],
  "at the starting": [["at the start"]],
  "reaching at": [["reaching"]],
  "medium of transport": [["mode of transport"]],
  "aged people": [["elderly people"], ["older people"]],
  "all time low": [["all-time low"]],
  "all time high": [["all-time high"]],
  "all time lowest": [["lowest ever"]],
  "all time highest": [["highest ever"]],
};
const INFORMAL: Record<string, [string, string?][]> = {
  "don't": [["do not"]], "doesn't": [["does not"]], "can't": [["cannot"]], "won't": [["will not"]], "isn't": [["is not"]], "aren't": [["are not"]],
  "didn't": [["did not"]], "wasn't": [["was not"]], "couldn't": [["could not"]], "shouldn't": [["should not"]], "wouldn't": [["would not"]],
  "i'm": [["I am"]], "they're": [["they are"]], kids: [["children"]], till: [["until"]], gonna: [["going to"]], wanna: [["want to"]], anyways: [["anyway"]],
  "a bit": [["slightly", "before an adjective or a comparative: “slightly higher”"], ["a little", "also fine: “a little higher”"]],
};
const CONFUSED: Record<string, string> = {
  "affect on": "effect on", "an affect": "an effect", "big affect": "big effect", "went thorough": "went through", "thorough a": "through a",
  "economical growth": "economic growth", "economical crisis": "economic crisis", "economical development": "economic development", childrens: "children",
  "loose their": "lose their", "loose money": "lose money", "loose weight": "lose weight", "loose the": "lose the",
};
const fromMap = (map: Record<string, [string, string?][]>) => (m: RegExpExecArray) => {
  const o = map[m[0].trim().toLowerCase()];
  return o ? whole_(m, ...o) : undefined;
};

const NOT_PLURAL = new Set(
  "this is was has does as its us yes always perhaps sometimes plus less across towards besides thus various previous serious obvious famous numerous enormous continuous news economics politics mathematics physics gymnastics athletics series means business process progress success access illness fitness happiness class glass mass loss cross stress analysis basis crisis emphasis bus gas lens campus status virus focus census bonus consensus themselves ourselves whereas unless regardless overseas afterwards nowadays".split(" "),
);
const isPlural = (w: string) => {
  const x = w.toLowerCase();
  if (/^(people|children|men|women|police|data)$/.test(x)) return true;
  return /[a-z]{2,}s$/.test(x) && !/(ss|us|is|ous)$/.test(x) && !NOT_PLURAL.has(x);
};
/** True when a preposition sits earlier in the same clause ("the number of cars was"), so the noun is not the subject. */
const afterPreposition = (s: string, at: number) =>
  /\b(of|in|on|for|with|by|between|among|from|to|at|about|than|that|which|who)\b[^,;.]*$/i.test(s.slice(0, at).split(/[,;.]/).pop() ?? "");

const AFTER_THERE =
  /^(is|are|was|were|has|have|had|will|would|can|could|may|might|must|should|shall|seems?|seemed|appears?|appeared|exists?|existed|remains?|remained|be|been|being|comes?|came|also|still|never|no|not|often|always|now|then|too|and|but|or|in|on|at|by|for|to|from|with|because|when|while|after|before|since|until|as|if|so|who|that|which|every|each|all|more|than|alone|themselves|goes|lies|stands?|tends?|needs?|used|ought|isn't|aren't|wasn't|weren't|hasn't|won't|[a-z]+ly)\b/i;

const VOWEL_OK = /^(one|once|uni|use|usu|eu|ur[ia]|ut[ie])/i;

const PATTERNS: Pattern[] = [
  /* ---------- grammar ---------- */
  {
    id: "there-their",
    crit: "GRA",
    re: /\bthere\s+([a-z'-]+)/gi,
    ok: (m) => !AFTER_THERE.test(m[1]),
    fix: (m, s) => (/\b(over|out|up|down|in|from|here and|back|get|got|go|went|be|stay|stayed|live|lived|is|are|was|were)\s+$/i.test(s.slice(0, m.index)) ? undefined : swap(m, "there", "their")),
    reason: "“Their” shows that something belongs to people: their own cars. “There” is about place, or says that something exists.",
    question: (h) => `Look at “${h}”. Does this word point to a place, or say that something belongs to someone?`,
    clue: "Three words sound the same here. One is about place or existence, one shows possession and one is a short form of two words. Which job do you need?",
    directions: [d("possession", "a noun follows, and you could ask “whose?”"), d("existence or place", "a form of “be” usually follows, or you could answer “where?”")],
  },
  {
    id: "their-there",
    crit: "GRA",
    re: /\btheir\s+(is|are|was|were|has been|have been|will be)\b/gi,
    fix: (m) => swap(m, "their", "there"),
    reason: "“There is / there are” says that something exists. “Their” needs a noun after it.",
    question: (h) => `Look at “${h}”. What noun does the first word belong to here?`,
    clue: "A possessive needs a noun after it. You have a form of “be” instead.",
  },
  {
    id: "its",
    crit: "GRA",
    re: /\bit's\b/gi,
    question: () => "Read “it's” aloud as “it is”. Does the sentence still make sense?",
    clue: "The apostrophe stands for a missing letter. It never shows possession in this word. And if you do mean “it is”, is a short form right for academic writing?",
  },
  {
    id: "then-than",
    crit: "GRA",
    re: /\b(more|less|fewer|higher|lower|greater|larger|smaller|better|worse|older|younger|rather|[a-z]{3,}ier)\b([^,.;]{0,40}?)\bthen\b/gi,
    fix: (m) => swap(m, "then", "than", undefined, true),
    reason: "After a comparison (more, higher, rather), use “than”. “Then” is about time.",
    question: () => "You are comparing two things here. Is the word joining them about comparison, or about time?",
    clue: "One letter separates the word for “next” from the word that follows a comparative.",
  },
  {
    id: "agreement",
    crit: "GRA",
    re: /\b([a-z]+)\s+(is|was|has|does|shows|illustrates|compares|represents|indicates|depicts|describes|gives|tends|seems|wants|needs|requires|causes|leads|helps|makes|brings)\b/gi,
    // "informations was": the noun is the mistake, not the verb, so no replacement
    fix: (m) => (/^(data|media)$/i.test(m[1]) || UNCOUNT[m[1].toLowerCase()] ? undefined : swap(m, m[2], toPluralVerb(m[2]), undefined, true)),
    reason: PLURAL_SUBJECT,
    ok: (m, s) => isPlural(m[1]) && !afterPreposition(s, m.index) && !/\b(one|each|every|either|neither)\b/i.test(s.slice(0, m.index)) && !/\b([a-z]{2,}ing|whether|to)\b/i.test(s.slice(0, m.index).split(/[,;]/).pop() ?? "") && !/\band\s+$/i.test(s.slice(0, m.index)) && !/-\s*$|\d\s*$/.test(s.slice(0, m.index)),
    question: (h) => `In “${h}”, who or what is doing the verb? How many of them are there?`,
    clue: "Find the head noun of the subject, count it, then test the verb with “it” and with “they”. Which one sounds right?",
  },
  {
    id: "agreement",
    crit: "GRA",
    re: /\b(?:the|this|a|an|each|every|one)\s+(?:given\s+|line\s+|bar\s+|pie\s+|first\s+|second\s+)*(graph|chart|table|map|diagram|picture|percentage|proportion|figure|rate|village|city|town|country|person|student|child|government|company|society|subject|trend)\s+(show|illustrate|compare|represent|have|are|were|indicate|depict|describe|give|tend|seem|want|need|require|cause|lead|help|make|bring)\b/gi,
    fix: (m) => swap(m, m[2], toSingularVerb(m[2]), undefined, true),
    reason: "The subject is one thing, so the verb takes -s: it shows, it has, it is.",
    question: (h) => `In “${h}”, count the subject. Does the verb match that number?`,
    clue: "One thing or many? Say the sentence with “it” in place of the subject and listen to the verb.",
  },
  {
    id: "agreement",
    crit: "GRA",
    re: /\b(people|those|[a-z]{3,}s)\s+(?:who|which|that)\s+(has|is|was|does|tends|wants|needs|uses|lives|works|plays|goes|thinks|studies|spends|makes|takes)\b/gi,
    ok: (m, s) => isPlural(m[1]) || /^(people|those)$/i.test(m[1]) ? !/\b(one|each) of\b/i.test(s.slice(0, m.index + 3)) && !/\bof\s+$/i.test(s.slice(0, m.index)) : false,
    fix: (m) => swap(m, m[2], toPluralVerb(m[2]), undefined, true),
    reason: PLURAL_SUBJECT,
    question: (h) => `In “${h}”, the verb after who/which/that must agree with the noun before it. Does it?`,
    clue: "Cover the word who/which/that and read the noun straight into the verb.",
  },
  {
    id: "every-plural",
    crit: "GRA",
    re: /\b(all the|all|many|several|two|three|four|five|six|eight|both|different|various)\s+(country|city|museum|category|group|method|stage|year|process|region|source|sector|person|student|library|chart|change|reason|advantage|disadvantage|problem|solution|way)\b(?!')/gi,
    ok: (m, s) => !(/^(all|all the)$/i.test(m[1]) && /^(process|year|way)$/i.test(m[2])) && !/^-/.test(s.slice(m.index + m[0].length)) && !/^\s+(group|old|period|olds?)\b/i.test(s.slice(m.index + m[0].length)),
    question: (h) => `“${h}”: how many does the first word tell the reader to expect? Does the noun agree?`,
    clue: "Words of quantity above one need a particular form of a countable noun.",
  },
  {
    id: "verb-form",
    crit: "GRA",
    re: /\b(has|have|had)\s+(?:been\s+|also\s+|then\s+|substantially\s+|gradually\s+|significantly\s+|slightly\s+|sharply\s+)*(rise|rose|increase|decrease|decline|drop|show|showed|took|went|came|fell|fall|grew|grow|underwent|undergo|build|surge|be|began|begin|choosed|choose|transform|remain|accomodate|accommodate|reach|gave|wrote|chose|change|make|create)\b/gi,
    question: (h) => `“${h}” uses two verb parts together. Which of the verb's three forms must follow the first part?`,
    clue: "Say the verb's three forms aloud: base, past simple, past participle. After have/has/had only one of them works. Then ask whether the subject does the action or receives it.",
    directions: [d("finished time in the past", "a past year is given, so one verb part may be enough"), d("a change whose result is visible now", "useful for “today” on a map"), d("the subject receives the action", "you need a third verb part in the middle")],
  },
  {
    id: "verb-form",
    crit: "GRA",
    re: /\b(is|are|was|were|be|been|being)\s+(?:also\s+|then\s+|now\s+|mostly\s+|mainly\s+)*(use|surge|rise|rose|increase|decrease|drop|decline|fall|fell|build|make|took|took place|showed|choosed|grinded|shrinked|depend|depended|convert|transform|replace|locate|consume|produce|send|give|gave)\b(?!\s+(of|in)\b)/gi,
    question: (h) => `Look at “${h}”. Is the subject doing this action, or is it being done to the subject?`,
    clue: "If the subject does it, do you need the form of “be” at all? If it receives the action, which form of the main verb follows “be”?",
    directions: [d("active", "the subject itself rises, falls or changes"), d("passive", "someone or something acts on the subject; check the past participle")],
  },
  {
    id: "irregular",
    crit: "GRA",
    re: /\b(choosed|choosen|grinded|shrinked|overtook by|spended|costed|teached|buyed|growed|falled|rised|leaded|maked|bringed|catched|thinked|payed|breaked|writed|builded|losed|hitted|putted|cutted)\b/gi,
    fix: (m) => {
      const r = IRREGULAR[m[0].toLowerCase()];
      if (!r) return undefined;
      return typeof r === "string" ? whole_(m, [r]) : whole_(m, [r[0], PAST_NOTE], [r[1], PART_NOTE]);
    },
    reason: "This verb is irregular, so it doesn't take -ed.",
    question: (h) => `“${h}” follows the regular pattern. Is this verb regular?`,
    clue: "Recite the three forms of this verb. Two of them change in an unusual way.",
  },
  {
    id: "modal",
    crit: "GRA",
    re: /\b(can|could|should|will|would|must|may|might)\s+(?:not\s+|also\s+)?(to\s+[a-z]+|has|is|are|was|were|does|[a-z]+ed)\b/gi,
    ok: (m) => !/^(need|indeed|feed|speed|succeed|proceed|exceed|embed|breed|bleed|seed|shed|wed|heed)$/i.test(m[2]),
    fix: (m) => {
      const v = m[2].toLowerCase();
      const to = v.startsWith("to ") ? m[2].slice(3) : v === "has" ? "have" : /^(is|are|was|were)$/.test(v) ? "be" : v === "does" ? "do" : undefined;
      return to ? swap(m, m[2], to, undefined, true) : undefined;
    },
    reason: "After can, should or will, use the plain verb: no “to” and no ending.",
    question: (h) => `In “${h}”, what form should a verb take right after a word like can, should or will?`,
    clue: "After a modal verb the next verb has no ending and nothing in front of it.",
  },
  {
    id: "article",
    crit: "GRA",
    re: /\b(a|an)\s+((?:considerable|considerably|lower|higher|significant|huge|big|sharp|different|great|major|substantial|slight|steady|small|large|good|bad|new|several|many)\s+)*([a-z]+)\b(?!')/gi,
    ok: (m) => (isPlural(m[3]) && !/^(few|lot|times|works|needs|loses|wants|lives|makes|takes|spends|means|sports)$/i.test(m[3]) && !/^people$/i.test(m[3]) ) || /\b(several|many)\b/i.test(m[0]) && !/many\s+a/i.test(m[0]),
    question: (h) => `“${h}”: the first word promises the reader exactly one. Is that what follows?`,
    clue: "Check the first word against the last. One of the two has to change, and the choice changes your meaning: one event, or several?",
    directions: [d("one single change", "keep the article, change the noun"), d("more than one change", "drop the article or use a quantity word")],
  },
  {
    id: "a-an",
    crit: "GRA",
    re: /\ba\s+([aeio][a-z]+)/gi,
    ok: (m) => !VOWEL_OK.test(m[1]) && !(m[0][0] === "A" && m.index > 0) && !/^(and|or|at|in|is|are|as|on|of|also)$/i.test(m[1]),
    fix: (m) => swap(m, "a", "an"),
    reason: "Use “an” before a vowel sound: an increase, an hour.",
    question: (h) => `Say “${h}” aloud. Is there a gap that is awkward to pronounce?`,
    clue: "The choice depends on the first sound of the next word, not its spelling.",
  },
  {
    id: "a-an",
    crit: "GRA",
    re: /\ban\s+(uni[a-z]*|eu[a-z]+|use[a-z]*|one|[bcdfgjklmnpqrstvwyz][a-z]+)\b/gi,
    fix: (m) => swap(m, "an", "a"),
    reason: "Use “a” before a consonant sound, even when the spelling starts with a vowel: a university, a one-off.",
    question: (h) => `Say “${h}” aloud. What is the very first sound of the second word?`,
    clue: "The choice depends on sound, not spelling.",
  },
  {
    id: "more-comparative",
    crit: "GRA",
    re: /\b(more|most)\s+(higher|lower|bigger|larger|better|worse|easier|cheaper|faster|number of|highest|lowest|best)\b/gi,
    fix: (m) => (/^number/i.test(m[2]) ? undefined : whole_(m, [m[2]])),
    reason: "“Higher” already means “more high”, so one of them is enough.",
    question: (h) => `“${h}” builds the comparison twice. Which part already carries the meaning?`,
    clue: "Short adjectives change their ending; long ones take an extra word. A noun you can count can be compared directly. Never do both.",
  },
  {
    id: "present-perfect-year",
    crit: "GRA",
    re: /\b(has|have)\s+(?:been\s+)?(?:[a-z]+ly\s+)?[a-z]+(?:ed|en|wn)\b(?=[^.;]*\b(?:in|from|between)\s+(?:the year\s+|year\s+)?(?:1[89]|20[01])\d\d\b)/gi,
    ok: (_m, s) => !/\bsince\b/i.test(s),
    question: (h) => `You give a finished year, but the verb is “${h}”. Is that period still open?`,
    clue: "A named, finished time fixes the event in the past. Which tense does that need?",
  },
  {
    id: "present-for-past",
    crit: "GRA",
    task: 1,
    re: /\b(is|are|has|have)\b/gi,
    ok: (_m, s) => /\b(in|from|by|between|until|till)\s+(the year\s+|year\s+)?(19\d\d|20(0\d|1\d|2[0-5]))\b/i.test(s) && !/\b(was|were|had|[a-z]{3,}ed|rose|fell|grew|stood|became|saw|spent|made|took)\b/i.test(s) && !/\bsince\b/i.test(s),
    question: (h) => `The sentence describes a past year, and the verb is “${h}”. When did this happen?`,
    clue: "Underline the year, then the verb. Do they belong to the same time?",
  },
  {
    id: "although",
    crit: "GRA",
    re: /\b(although|though|whereas)\s*,/gi,
    question: () => "Look at the comma right after the linking word. Is this word introducing a whole clause, or standing alone?",
    clue: "Some contrast words join two clauses inside one sentence. Others start a new sentence and take a comma. Which kind is this?",
    directions: [d("join two clauses", "needs a second, complete clause in the same sentence"), d("start a fresh sentence", "choose a different contrast word")],
  },
  {
    id: "although-but",
    crit: "GRA",
    re: /^\s*(although|though|even though)\b[^.]*,\s*(but|however)\b/gi,
    question: () => "How many words in this sentence signal contrast? How many does it need?",
    clue: "English marks the contrast once per pair of clauses.",
  },
  {
    id: "comma-splice",
    crit: "GRA",
    re: /,\s*(it|they|he|she|we|there|this|these|(?:this|these)\s+[a-z]+)\s+(is|are|was|were|has|have|had|will|can|could|would|should|also|remained|rose|fell|increased|decreased)\b/gi,
    ok: (m, s) => {
      const before = s.slice(0, m.index);
      if (/^\s*(although|though|when|while|if|as|since|because|after|before|once|whereas|unless|until|despite|in|on|at|from|by|for|with|during|between|among|according|compared|unlike|overall|to)\b/i.test(before)) return false;
      if (/\b(when|while|if|because|since|although|once|as|where|instead|given)\b/i.test(before)) return false;
      if (/\b(that|which|who|because|although|while|if|when|and|but|so)\s*$/i.test(before)) return false;
      const clause = before.split(/,/).pop() ?? "";
      return clause.trim().split(/\s+/).length >= 4 && /\b(is|are|was|were|has|have|had|will|can|should|[a-z]{3,}(ed|es)|rose|fell|grew|makes?|leads?|helps?)\b/i.test(clause);
    },
    question: () => "Put a full stop where this comma is. Are there two complete sentences?",
    clue: "A comma alone can't hold two complete sentences together. What is the relationship between them: addition, result, contrast or extra detail?",
    directions: [d("show the relationship", "a joining word such as one of cause, contrast or result"), d("make one idea depend on the other", "a relative clause or an -ing phrase"), d("separate them", "two sentences, if both ideas are equally important")],
  },
  {
    id: "fragment",
    crit: "GRA",
    re: /^\s*(followed by|with|which|because|reducing|increasing|such as|especially|played|having)\b/gi,
    ok: (_m, s) => !/,\s*\w+/.test(s),
    question: () => "Cover everything except this sentence. Who or what is it about, and what does that thing do?",
    clue: "A sentence needs its own subject and its own main verb. Which of the two is missing here?",
    directions: [d("attach it", "make it part of the sentence before"), d("complete it", "give it its own subject and verb")],
  },

  {
    id: "base-verb",
    crit: "GRA",
    task: 1,
    re: /\b(which|it|and then|but then)\s+(?:[a-z]+ly\s+)?(decline|rise|increase|decrease|fall|grow|remain|top|reach|account|drop|stay|show)\b/gi,
    question: (h) => `“${h}”: when did this happen? Does the verb show it?`,
    clue: "The chart covers finished years. Which form of the verb reports something that is over?",
  },
  {
    id: "intro-comma",
    crit: "GRA",
    re: /^\s*(however|moreover|furthermore|in contrast|in addition|similarly|in conclusion|for example|overall|therefore)\s+(?!much\b|many\b|hard\b|well\b|to\b|trend|[a-z]+ly\b)[A-Za-z]/gi,
    fix: (m) => swap(m, m[1], (o) => o + ","),
    reason: "Put a comma after a linking word that starts the sentence.",
    question: () => "Read the opening aloud. Where does your voice pause after the linking word?",
    clue: "A linking word at the front stands outside the main clause. How does punctuation show that?",
  },
  {
    id: "year-word",
    crit: "GRA",
    re: /\b(in|from|by|of|for|between|to)\s+years?\s+(?:19|20)\d\d\b/gi,
    fix: (m) => {
      const y = m[0].match(/\d{4}$/)?.[0];
      return y ? whole_(m, [`${m[1]} ${y}`, "the usual way"], [`${m[1]} the year ${y}`, "also correct, but longer"]) : undefined;
    },
    reason: "The number already names the year, so “year” is not needed. If you keep it, it needs “the”.",
    question: (h) => `In “${h}”, which word could you delete without losing any information?`,
    clue: "The number already names the year. If you want to keep the noun, something small has to stand in front of it.",
  },

  /* ---------- vocabulary: form and collocation ---------- */
  {
    id: "percentage-unit",
    crit: "LR",
    re: /\b\d+(?:\.\d+)?\s*percentages?\b(?!\s*-?\s*points?)/gi,
    fix: (m) => {
      const n = m[0].match(/^\d+(?:\.\d+)?/)?.[0];
      return n ? whole_(m, [`${n}%`, "a share of the whole: “13% of people”"], [`${n} percentage points`, "the gap between two percentages: from 20% to 33% is 13 points"]) : undefined;
    },
    reason: "After a number, write “%” (or “per cent”). “Percentage” is the general word: “the percentage of…”.",
    question: (h) => `Read “${h}” aloud. Which word or symbol comes directly after a number, and which one needs “the” in front and “of” behind?`,
    clue: "One form is a unit attached to a figure. The other is a noun for the idea in general. And if you are giving the gap between two percentages, there is a special unit.",
    directions: [d("a share of the whole", "unit straight after the number"), d("the gap between two shares", "a two-word unit; a 20-unit gap is not the same as 20% growth")],
  },
  {
    id: "account",
    crit: "LR",
    re: /\baccount(?:s|ed|ing)?\s+(to|of|around|about|almost|a|the|\d[\d.,]*%?)(?=\s|$|[.,])/gi,
    ok: (m, s) => !/\b(bank|savings|media|current|of|into|on)\s+$/i.test(s.slice(0, m.index)),
    fix: (m) =>
      /^(to|of)$/i.test(m[1])
        ? swap(m, m[1], "for", undefined, true)
        : [{ start: m.index, end: m.index + m[0].length, text: `${m[0].slice(0, m[0].length - m[1].length)}for ${m[1]}` }],
    reason: "This verb goes with “for” when it means a share: rent accounted for 35%.",
    question: (h) => `“${h}”: which small word always travels with this verb when it means “made up a share”?`,
    clue: "This verb has a fixed partner. Learn the two words as one unit, then put the figure after it.",
  },
  {
    id: "double",
    crit: "LR",
    re: /\b(by\s+(?:almost\s+)?(?:double|triple|thrice|twice)|almost by double|increased? (?:by )?thrice)\b/gi,
    question: (h) => `“${h}”: is there a single verb that already means “become two (or three) times as large”?`,
    clue: "The multiplying word can itself be the verb. If you need “by”, what kind of word has to follow it?",
  },
  {
    id: "collocation",
    crit: "LR",
    re: /\b(more number of|maximum number of people|in the mid of|exact half|least reason|top(?:ped)? the list|in order to break|successful to [a-z]+|role to [a-z]+|second order|all time (?:low|high|lowest|highest)|highest spent|at the (?:lowest|highest) with|respected the rank|medium of transport|aged people|joined a job|get a job posting|take a look on|discuss about|emphasi[sz]e on|according to me|in my point of view|in the other hand|in contrary|as per|day by day|cope up with|comprise of|despite of|reason is because|different of|married with|depend(?:s|ed)? of|increase of knowledge|make a research|did a mistake|do a mistake|since many years|most of people|the starting of|at the starting|reaching at|in the last position)\b/gi,
    fix: fromMap(COLLOCATION),
    reason: "This is not the usual word partnership in English.",
    question: (h) => `Would you find “${h}” in a newspaper article? Which word in it does not fit with its neighbour?`,
    clue: "The grammar may look fine while the word partnership is off. Often a small word is extra, missing or the wrong one. Translate the idea, not the Nepali word order.",
    directions: [d("check the preposition", "some verbs and nouns allow only one, and some take none"), d("check the partner word", "which adjective or verb normally goes with this noun?"), d("cut it", "say the same thing with one precise word")],
  },
  {
    id: "uncountable",
    crit: "LR",
    re: /\b(informations|equipments|advices|knowledges|infrastructures|furnitures|researches|homeworks|evidences|trafics|traffics|pollutions|accomodations|usages|softwares|luggages|employments|garbages|consumptions)\b/gi,
    fix: (m) => {
      const w = UNCOUNT[m[0].toLowerCase()];
      return w ? whole_(m, [w]) : undefined;
    },
    reason: "This noun has no plural form. Check that the verb after it is singular too.",
    question: (h) => `Can you put “one, two, three” in front of “${h}”?`,
    clue: "Some nouns name a mass, not items you can count. How do you show quantity with those?",
    directions: [d("treat it as a mass", "no plural ending, singular verb"), d("count units of it", "“pieces of…”, “types of…”, “levels of…”")],
  },
  {
    id: "confused-word",
    crit: "LR",
    re: /\b(enquires|thorough a|went thorough|affect on|an affect|big affect|loose (?:their|money|weight|the)|sole sports|playing sole|economical (?:growth|crisis|development)|peoples|were (?:turkey|germany|others|the other)|sequencely|deattached|demotivating|childrens)\b/gi,
    fix: (m) => {
      const w = CONFUSED[m[0].toLowerCase()];
      return w ? whole_(m, [w]) : undefined;
    },
    reason: "These two words look alike but mean different things.",
    question: (h) => `Check “${h}” in your head: is this exactly the word you mean, or one that looks or sounds like it?`,
    clue: "Two similar words are being mixed up. Ask what kind of word the gap needs: noun, verb, adjective or linker?",
  },
  {
    id: "vague",
    crit: "LR",
    re: /\b(good|bad|big|nice|huge|things?|stuff|a lot of|lots of|lot of|very|really|get|gets|got|getting|a good figure|many problems|many benefits|many advantages)\b/gi,
    ok: (m, s) => !(/^very$/i.test(m[1]) && (/\bthe\s+$/i.test(s.slice(0, m.index)) || /^\s+(little|few|different|low|high|large)\b/i.test(s.slice(m.index + 4)))) && !(/^good$/i.test(m[1]) && /^\s+(at|reasons?|example|health)\b/i.test(s.slice(m.index + 4))) && !(/^things?$/i.test(m[1]) && /\b(no such)\s+$/i.test(s.slice(0, m.index))) && !(/^goods?$/i.test(m[1]) && /^s\b/.test(s.slice(m.index + m[0].length))),
    question: (h) => `If a friend asked “What exactly do you mean by ‘${h}’?”, how would you answer?`,
    clue: "Your answer to that question is probably the better wording. Say what kind, how much, or good/bad for whom.",
    directions: [d("name the effect", "e.g. does it save money, improve health, waste time?"), d("give the scale", "a figure, or a word for degree such as marginal / considerable / overwhelming"), d("use a stronger single word", "an adjective or verb that contains the “very”")],
  },
  {
    id: "informal",
    crit: "LR",
    re: /\b(don't|doesn't|can't|won't|isn't|aren't|didn't|wasn't|couldn't|shouldn't|wouldn't|I'm|they're|kids|guys|okay|ok|gonna|wanna|plus,|anyways|crack|showed up|super|a bit|sort of|kind of(?= (?:like|boring|hard|bad))|till|etc)\b/gi,
    fix: fromMap(INFORMAL),
    reason: "Academic writing uses the full, neutral form, not the spoken one.",
    question: (h) => `Who would say “${h}”: a friend in a café, or a report on a minister's desk?`,
    clue: "Academic English avoids short forms and spoken phrases. What is the full or neutral version?",
  },
  {
    id: "memorised",
    crit: "LR",
    re: /\b(nowadays|in (?:this|today's) (?:modern|fast-paced|contemporary) (?:era|world|society)|since time immemorial|every coin has two sides|double[- ]edged sword|hot topic|controversial issue|it is an undeniable fact|last but not least|in a nutshell|the pros and cons|a hotly debated)\b/gi,
    question: (h) => `Could “${h}” open an essay on any topic at all? What does it tell the reader about this one?`,
    clue: "Examiners recognise memorised phrases and give them no credit. Delete it and read the sentence again. What is lost?",
    directions: [d("delete it", "start with the real subject"), d("replace it with a fact", "who is affected, where, or since when")],
  },

  /* ---------- ideas ---------- */
  {
    id: "overclaim",
    crit: "TR",
    task: 2,
    re: /\b(always|never|everyone|everybody|nobody|no one|all (?:the )?(?:people|students|children|parents|countries|companies)|definitely|the only)\b/gi,
    ok: (m, s) => !/\bshould\b|\bwhether\b|\?/.test(s) && !/\b(almost|not|nearly|rarely|if|must|have|has|had|who are|may|means they)\s+$/i.test(s.slice(0, m.index)),
    question: (h) => `“${h}”: can you think of one exception? What would a sceptical reader say?`,
    clue: "One counter-example breaks an absolute claim. How sure are you, really, and about whom?",
    directions: [d("limit how many", "a word for most, not all"), d("limit how certain", "a modal verb or “tend to”"), d("limit who or where", "name the group or situation it is true for")],
  },
  {
    id: "t1-opinion",
    crit: "TR",
    task: 1,
    re: /\b(unfortunately|surprisingly|suprisingly|interestingly|I think|I believe|in my opinion|should|must be|need to|love|loved|enjoy|enjoyed|like to|prefer to|compulsion|more into|luckily|sadly|because people|work to be done)\b/gi,
    question: (h) => `Point to the place on the chart that shows “${h}”. Can you?`,
    clue: "Task 1 rewards what the visual shows, not why it happened or how anyone feels about it.",
    directions: [d("describe, don't explain", "what rose, fell, was highest or changed place?"), d("cut it", "use the words for a comparison instead")],
  },
  {
    id: "t1-drama",
    crit: "LR",
    task: 1,
    re: /\b(faced|witnessed|touched|caught|conquered|managed to|holding|adopted|contributed the|stood at the top|controlled to|showed up)\b/gi,
    question: (h) => `“${h}” is something a person does. Is that the natural verb for a figure on a chart?`,
    clue: "Numbers have their own small set of verbs: for change, for position and for share. Which of those three do you mean?",
    directions: [d("change", "verbs of movement, up, down or level"), d("position", "“stand at…”, “reach…”"), d("share", "“account for…”, “make up…”")],
  },
];

/* ---------- helpers ---------- */

const STOP = new Set(
  "the a an and or but so to of in on at for with is are was were be been being it this that these those i you he she they we my your our their his her its them do does did have has had not no can will would could should may might must there here what which who when where how why because if as from by about also more most some any all one than then into over under between while although though however such only other others same very just both each every many much few less least own out up down".split(" "),
);
export const contentWords = (s: string) => (s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));
const stem = (w: string) => w.replace(/(ies)$/, "y").replace(/(ing|ed|es|s|ly)$/, "");

export function splitSentences(text: string): string[] {
  return (text.replace(/\s+/g, " ").trim().match(/[^.!?]+(?:[.!?](?=\d)[^.!?]*)*[.!?]*/g) ?? []).map((x) => x.trim()).filter((x) => /[a-z]/i.test(x));
}

/** Damerau-Levenshtein distance is exactly 1. */
function oneEdit(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const ra = a.slice(i);
  const rb = b.slice(i);
  return ra.slice(1) === rb || ra === rb.slice(1) || ra.slice(1) === rb.slice(1) || (ra.length > 1 && ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
}

const SUFFIX = ["s", "es", "ed", "d", "ing", "ly", "er", "r", "ers", "rs", "ness", "ment", "al", "y"];
const PREFIX = /^(un|re|non|over|under|inter|multi|co|pre|mis|dis)(?=[a-z]{4})/;
export function knownWord(w: string, lex: Map<string, number>): boolean {
  if (lex.has(w)) return true;
  for (const x of SUFFIX)
    if (w.endsWith(x) && w.length - x.length >= 3) {
      const b = w.slice(0, -x.length);
      if (lex.has(b) || lex.has(b + "e") || (b.endsWith("i") && lex.has(b.slice(0, -1) + "y")) || (b.length > 3 && b.at(-1) === b.at(-2) && lex.has(b.slice(0, -1)))) return true;
    }
  return PREFIX.test(w) && knownWord(w.replace(PREFIX, ""), lex);
}

const MISSPELT = /^(begining|occured|refered|prefered|stoped|runing|writting|studing|planing|charateristics|univesity|visotrs|similary|illutrastes?|suprising(ly)?|supris(e|ed)|enviroment(al)?|goverment(s)?|becuase|beleive|recieve[ds]?|seperate(d|ly)?|definately|wich|thier|untill|wheras|fluctution|alot|truely|noticable|acheive[ds]?|arguement|developement)$/;

// Both spellings are accepted in IELTS, and the word list has some words in only one of them.
const US_UK: [RegExp, string][] = [
  [/iz/g, "is"], [/yz/g, "ys"], [/or(?=$|s$|ed$|ing$|al$)/g, "our"], [/er(s?)$/g, "re$1"],
  [/is(?=e$|es$|ed$|ing$|ation|ations$|er$|ers$)/g, "iz"], [/ys(?=e$|es$|ed$|ing$)/g, "yz"], [/our(?=$|s$|ed$|ing$|al$)/g, "or"], [/re(s?)$/g, "er$1"], [/ll(?=ed$|ing$|er$|ers$)/g, "l"],
];
function misspelt(w: string, lex: Map<string, number>): boolean {
  if (MISSPELT.test(w)) return true;
  if (w.length < 5 || knownWord(w, lex)) return false;
  for (const [re, to] of US_UK) if (knownWord(w.replace(re, to), lex)) return false; // American spelling is accepted in IELTS
  for (const [k, n] of lex) if (n >= 2 && k[0] === w[0] && k.length >= 5 && oneEdit(w, k)) return true;
  return false;
}

/** Known words one letter away, most common first: the student picks one, or keeps their own. */
function spellingOptions(word: string, lex: Map<string, number>): string[] {
  const w = word.toLowerCase();
  const out: [string, number][] = [];
  for (const [k, n] of lex) if (n >= 2 && k[0] === w[0] && k.length >= 4 && oneEdit(w, k)) out.push([k, n]);
  return out.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => caseLike(word, k));
}

/** Numbers in a sentence that no chart value, gap or ratio can explain. */
function oddFigures(s: string, c: ChartFacts): { start: number; end: number; text: string }[] {
  const low = s.toLowerCase();
  const named = c.groups.filter((g) => g.name.length > 1 && new RegExp(`\\b${g.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(low));
  const vals = (named.length ? named : c.groups).flatMap((g) => g.values);
  if (!vals.length) return [];
  const all = [...vals];
  const sums = /\b(together|combined|total|altogether|sum|both|accounted|and)\b/i.test(s);
  for (const a of vals) for (const b of vals) {
    if (a > b) all.push(a - b);
    if (sums && a >= b) all.push(a + b);
  }
  const labels = new Set(c.labels.flatMap((l) => l.match(/\d+(?:[.,]\d+)*/g) ?? []));
  const every = c.groups.flatMap((g) => g.values);
  const out: { start: number; end: number; text: string }[] = [];
  for (const m of s.matchAll(/\d{1,3}(?:,\d{3})+(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?/g)) {
    const t = m[0];
    const n = Number(t.replace(/,/g, ""));
    const after = s.slice(m.index + t.length, m.index + t.length + 12);
    const before = s.slice(Math.max(0, m.index - 1), m.index);
    if (labels.has(t) || /^(18|19|20)\d\d$/.test(t) || /[-–A-Za-z]/.test(before) || /^\s*[-–]\s*\d/.test(after)) continue;
    if (/^(st|nd|rd|th)\b|^\s*(times|fold|-fold|per\b|years?\b|decades?\b|countries|cities|categories|groups|stages|steps)/i.test(after)) continue;
    const scales = [1, 1000, 1e6, 0.001, 1e-6];
    // "to 150" or "at 150" is a reading, so only the chart's own values count; "by 65" may be a gap
    const reading = /\b(to|at|from|reach(?:ed|es|ing)?|stood at)\s+(?:(?:only|just|about|around|almost|nearly|roughly|approximately|under|over|some|just under|just over)\s+)*[$€£]?$/i.test(s.slice(0, m.index));
    const pool = reading ? vals : all;
    const fits = (x: number, from = pool) => scales.some((k) => from.some((v) => Math.abs(v - x * k) <= Math.max(c.tolerance, Math.abs(v) * 0.005)));
    if (fits(n) || (t.includes(",") && t.split(",").every((p) => labels.has(p) || fits(Number(p))))) continue; // "450,390,120" is a list
    // it belongs to another group: only question that when the sentence is clearly about one group
    if (named.length && /[,;]|\b(while|whereas|and|but|than|compared|followed)\b/i.test(s) && fits(n, every)) continue;
    out.push({ start: m.index, end: m.index + t.length, text: t });
  }
  return out;
}

/* ---------- the check ---------- */

const whole = (id: string, crit: Crit, question: string, clue: string, directions: Direction[] = []): Finding => ({ id, crit, start: 0, end: 0, question, clue, directions });

export function checkSentence(raw: string, ctx: CheckContext): Finding[] {
  const s = raw.replace(/[’‘]/g, "'");
  const out: Finding[] = [];
  const words = s.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];

  for (const p of PATTERNS) {
    if (p.task && p.task !== ctx.task) continue;
    p.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = p.re.exec(s))) {
      if (m[0] === "") { p.re.lastIndex++; continue; }
      if (p.ok && !p.ok(m, s)) { p.re.lastIndex = m.index + 1; continue; }
      const lead = m[0].length - m[0].trimStart().length;
      const hit = m[0].trim().replace(/^,\s*/, "");
      const start = m.index + lead;
      const end = m.index + m[0].trimEnd().length;
      if (!out.some((f) => f.end > 0 && f.start < end && start < f.end)) {
        const fixes = p.fix?.(m, s)?.filter((x) => x.end > x.start && s.slice(x.start, x.end) !== x.text);
        out.push({ id: p.id, crit: p.crit, start, end, question: typeof p.question === "string" ? p.question : p.question(hit), clue: p.clue, directions: p.directions ?? [], ...(fixes?.length ? { fixes, reason: p.reason } : {}) });
      }
      if (out.filter((f) => f.id === p.id).length >= 2) break;
    }
  }

  // surface
  const cap = /^\s*([a-z])/.exec(s);
  if (cap) out.push({ ...whole("capital", "GRA", "Look at the very first letter. What does every sentence start with?", "Check the first letter, and the first letter of every name."), fixes: [{ start: cap[0].length - 1, end: cap[0].length, text: cap[1].toUpperCase() }], reason: "Every sentence starts with a capital letter." });
  const ip = /(^|\s)i(?=\s|')/.exec(s);
  if (ip) out.push({ ...whole("capital", "GRA", "One pronoun in English is always written the same way, wherever it stands. Is it here?", "Look for the one-letter pronoun."), fixes: [{ start: ip.index + ip[1].length, end: ip.index + ip[1].length + 1, text: "I" }], reason: "“I” is always a capital letter." });
  if (s.trim() && !/[.!?]["')]?\s*$/.test(s)) out.push(whole("full-stop", "GRA", "How will the examiner know this sentence has ended?", "Look at the last character."));
  const sp = /[a-z],(?=[a-z])|\d,(?=[a-z])|\s,/i.exec(s);
  if (sp) out.push({ ...whole("comma-space", "GRA", "Look closely at the space around this comma.", "The space goes on one side only."), start: sp.index, end: sp.index + 2, fixes: [{ start: sp.index, end: sp.index + 2, text: /\s/.test(sp[0][0]) ? "," : `${sp[0][0]}, ` }], reason: "No space before a comma, one space after it." });

  // spelling
  if (ctx.lexicon) {
    let n = 0;
    for (const m of s.matchAll(/(?<![A-Za-z'-])[a-z]{5,}(?![A-Za-z'-])|^[A-Z][a-z]{4,}(?![A-Za-z'-])/g)) {
      if (n >= 3) break;
      if (!misspelt(m[0].toLowerCase(), ctx.lexicon)) continue;
      if (out.some((f) => f.end > 0 && f.start <= m.index && m.index < f.end)) continue;
      n++;
      const options = spellingOptions(m[0], ctx.lexicon);
      out.push({
        id: "spelling", crit: "LR", start: m.index, end: m.index + m[0].length,
        ...(options.length ? { fixes: options.map((text) => ({ start: m.index, end: m.index + m[0].length, text })), reason: options.length > 1 ? "Check the spelling. Which word do you mean?" : "Check the spelling: one letter is missing, extra, swapped or doubled." } : {}),
        question: `Say “${m[0]}” slowly, one syllable at a time. Does every sound have its letters?`,
        clue: "It is one letter away from a word I know: a letter is missing, extra, swapped or doubled.",
        directions: [d("think of its family", "a related word often shows the hidden letter"), d("check the doubles", "are there one or two of a consonant in the middle?")],
      });
    }
  }

  // repetition
  const cw = contentWords(s).map(stem);
  const seen = new Map<string, number>();
  for (const w of cw) if (w.length > 3) seen.set(w, (seen.get(w) ?? 0) + 1);
  const rep = [...seen].find(([, n]) => n >= 3);
  if (rep) out.push(whole("repetition", "LR", `One content word appears ${rep[1]} times in this sentence. Can you find it without help?`, `It begins with “${rep[0].slice(0, 2)}…”. Which of the uses could become a pronoun, or disappear?`, [d("refer back", "it, they, this, the former, those"), d("merge", "two uses often mean two ideas that could share one verb")]));

  const prev = ctx.previous ?? [];
  const first = (x: string) => (x.match(/[A-Za-z']+/)?.[0] ?? "").toLowerCase();
  const last = prev.at(-1);
  if (last && first(last) === first(s) && !/^(the|in|a)$/.test(first(s))) out.push(whole("same-opening", "CC", "Compare the first word of this sentence with the first word of the last one. What does the reader notice?", "Two neighbours open the same way. What else could stand at the front: a time, a condition, a contrast, the result?", [d("open with time or place", "useful in Task 1"), d("open with a dependent clause", "if / while / although / when"), d("open with a reference", "“This trend…”, “Such a policy…”")]));
  const LINK = /^\s*(moreover|furthermore|in addition|additionally|however|therefore|for example|for instance|firstly|secondly|also)\b/i;
  const lk = LINK.exec(s)?.[1].toLowerCase();
  if (lk && prev.some((x) => LINK.exec(x)?.[1].toLowerCase() === lk)) out.push(whole("linker-repeat", "CC", "You have already used this linking word in this answer. What exactly is the relationship here?", "Name the logic first (result, contrast, example, extra reason), then decide if you need a linker at all.", [d("a reference instead of a linker", "“this”, “such”, plus a noun that sums up the last idea"), d("no linker", "if the logic is already obvious")]));
  else if (lk && prev.length >= 2 && prev.slice(-2).every((x) => LINK.test(x))) out.push(whole("linker-heavy", "CC", "Three sentences in a row open with a linking word. Does the reader need a signpost every time?", "Good cohesion is often invisible: a pronoun or a summarising noun does the job."));

  // shape
  if (words.length > 38) out.push(whole("too-long", "CC", `This sentence has ${words.length} words. If you had to pause for breath once, where would it be?`, "Find the point where a second idea begins. Does it deserve its own sentence?"));

  // what this sentence is supposed to do
  out.push(...roleFindings(s, words.length, ctx));

  // figures
  if (ctx.task === 1 && ctx.chart)
    for (const o of oddFigures(s, ctx.chart).slice(0, 2))
      out.push({
        id: "figure", crit: "TR", start: o.start, end: o.end,
        question: `Put your finger on the chart where you read ${o.text}. What is the label on that axis, and which group is it?`,
        clue: "I can't match this number to what you are describing. Check the group, the year and the unit, or the subtraction if you worked it out.",
        directions: [d("re-read the value", "find the group first, then the year, then the axis"), d("recheck the sum", "write both numbers down, then the gap"), d("approximate", "“around”, “just under”, if it can't be read exactly")],
      });

  return dedupe(out);
}

function dedupe(fs: Finding[]): Finding[] {
  const seen = new Set<string>();
  return fs.filter((f) => {
    const k = `${f.id}:${f.start}:${f.end}:${f.question}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const CAUSE = /\b(because|since|as|so|therefore|thus|hence|consequently|result(s|ing|ed)?|lead(s|ing)?|means?|meaning|allow(s|ing)?|enabl(e|es|ing)|caus(e|es|ing)|due to|owing to|which|if|when|by [a-z]+ing|making|thereby|reason|explains?|in order to|so that|without|otherwise|who)\b/i;
const STANCE = /\b(I|my|agree|disagree|believe|argue|opinion|view|outweigh|convinced|essay|examine|should|positive|negative|because|mainly|largely|stem|caused|due to|although|while|despite)\b/i;
const COMPARE = /\b(than|while|whereas|compared|comparison|contrast|unlike|similar(ly)?|same|both|higher|lower|larger|smaller|more|less|fewer|highest|lowest|largest|smallest|most|least|twice|half|double|although|followed|respectively|gap|difference|exceed(ed)?|overtook|overtaken|as [a-z]+ as|before|after|then|once|replaced)\b/i;

function roleFindings(s: string, n: number, ctx: CheckContext): Finding[] {
  const out: Finding[] = [];
  const visualIsNumeric = !!ctx.chart?.groups.length;
  if (ctx.role !== "free" && n > 0 && n < 7)
    out.push(whole("thin", "TR", "If this were the only sentence the examiner read, what would they still want to ask you?", "Who? Where? How? So what? Pick the question that matters most and answer it inside the sentence.", [d("add a reason", "why is it true?"), d("add a condition", "when, or for whom, is it true?"), d("add a result", "what does it lead to?")]));
  switch (ctx.role) {
    case "paraphrase": {
      const p = new Set(contentWords(ctx.promptText).map(stem));
      const mine = contentWords(s).map(stem);
      const same = mine.filter((w) => p.has(w));
      if (mine.length >= 4 && same.length === 0)
        out.push(whole("off-topic", "TR", "Put the question next to your sentence. If I saw only yours, could I guess the question?", "None of your main words come from the question. New words are good, but is the subject still the same?", [d("keep the key term", "repeat the one word the topic can't live without"), d("check each part", "who, what and where in the question: is each one in your sentence?")]));
      if (mine.length >= 5 && same.length / mine.length > 0.65)
        out.push(whole("copied", "LR", "Put the question next to your sentence. Which of your words are really yours?", `${same.length} of your ${mine.length} main words come from the question. Change the grammar first, and the vocabulary will follow.`, [d("change the word type", "turn a noun into a verb, or a verb into a noun"), d("change the subject", "start with the people, or the place, or the time"), d("keep the key term", "technical words don't need a synonym; a wrong synonym costs more")]));
      break;
    }
    case "position":
    case "conclude":
      if (!STANCE.test(s)) out.push(whole("no-position", "TR", "Cover the question. From this sentence alone, could I say what you think?", "Say which side you take and the one reason that decides it.", [d("full agreement or disagreement", "strong, but both paragraphs must support it"), d("partial: “yes, but only if…”", "easier to develop, if the limit is clear"), d("answer plus reason", "position in the main clause, reason in the other")]));
      break;
    case "overview":
      if (visualIsNumeric && /\d+(\.\d+)?\s*(%|percent|million|thousand|\$)/i.test(s)) out.push(whole("overview-figures", "TR", "Imagine looking at the chart from across the room. Could you read that exact number?", "This sentence should give the big picture. Where in the report do exact figures belong?"));
      break;
    case "figures":
      if (visualIsNumeric && !/\d/.test(s)) out.push(whole("no-figures", "TR", "How would a reader who can't see the chart know how much?", "Pick the one or two numbers that prove this point, and attach each to its group and its year."));
      break;
    case "compare":
      if (!COMPARE.test(s)) out.push(whole("no-comparison", "TR", "You describe one thing. What is it big, small, early or late compared with?", "The task says “make comparisons where relevant”. Which other group belongs in this sentence?", [d("contrast inside one sentence", "two groups, one joining word"), d("ranking", "superlative + the runner-up"), d("ratio", "how many times as large?")]));
      break;
    case "explain":
      if (n >= 7 && !CAUSE.test(s)) out.push(whole("no-reason", "TR", "Ask your own sentence “why?” or “how?”. Does it answer?", "You state something. What is the step between this and your main point? A says…, so B happens, so C matters.", [d("give the cause", "what makes it happen?"), d("give the mechanism", "how exactly does one thing lead to the next?"), d("give the consequence", "who gains or loses, and what changes for them?")]));
      break;
    case "example":
      if (n >= 7 && !/\d/.test(s) && !/(?<!^)(?<![.!?]\s)\b(?!I\b)[A-Z][a-z]+/.test(s.trim()) && !/\b(a (?:student|child|worker|family|company|parent|nurse|farmer|teacher|teenager|villager|graduate|patient|young|person))\b/i.test(s))
        out.push(whole("vague-example", "TR", "Could someone picture this? Who is it about, and where?", "An example convinces when it is one case, not a category. Choose one person, place or event you know.", [d("a place you know", "a city, a country, a village in Nepal"), d("a typical person", "“a nurse who…”, “a first-year student who…”"), d("a programme or event", "something real with a visible result")]));
      break;
  }
  return out;
}

/** Plain "there is a problem of this kind" line for the level where the student hunts for it alone. */
export function detectiveLine(fs: Finding[]): string {
  const by = new Map<Crit, number>();
  for (const f of fs) by.set(f.crit, (by.get(f.crit) ?? 0) + 1);
  return [...by].map(([c, n]) => `${n} in ${CRIT_LABEL[c].toLowerCase()}`).join(", ");
}

/** Short names for the rule ids, used in the progress lists. */
export const RULE_NAMES: Record<string, string> = {
  "there-their": "there / their",
  "their-there": "there / their",
  its: "its / it's",
  "then-than": "then / than",
  agreement: "Subject and verb don't agree",
  "every-plural": "Missing plural",
  "verb-form": "Wrong verb form",
  irregular: "Irregular verbs",
  modal: "Verb after can / should / will",
  article: "a / an with a plural",
  "a-an": "a or an",
  "more-comparative": "Double comparatives",
  "present-perfect-year": "Tense with a finished year",
  "present-for-past": "Present tense for past data",
  "base-verb": "Base verb for past data",
  "intro-comma": "Comma after a linking word",
  "year-word": "“in year 2015”",
  although: "although / whereas",
  "although-but": "although … but",
  "comma-splice": "Two sentences joined by a comma",
  fragment: "Incomplete sentences",
  "percentage-unit": "“percentage” after a number",
  account: "account for",
  double: "Saying something doubled",
  collocation: "Unnatural word partners",
  uncountable: "Uncountable nouns",
  "confused-word": "Look-alike words",
  vague: "Vague words",
  informal: "Too informal",
  memorised: "Memorised phrases",
  overclaim: "Claims that are too strong",
  "t1-opinion": "Opinions in Task 1",
  "t1-drama": "Odd verbs for figures",
  capital: "Capital letters",
  "full-stop": "Full stops",
  "comma-space": "Space around commas",
  spelling: "Spelling",
  repetition: "Repeated words",
  "same-opening": "Same sentence opening",
  "linker-repeat": "Repeated linkers",
  "linker-heavy": "Too many linkers",
  "too-long": "Sentence too long",
  thin: "Idea too thin",
  "no-reference": "Sentences not linked",
  copied: "Copying the question",
  "off-topic": "Drifting from the question",
  "no-position": "Unclear position",
  "overview-figures": "Figures in the overview",
  "no-figures": "No figures given",
  "no-comparison": "No comparison",
  "no-reason": "No reason given",
  "vague-example": "Example too general",
  figure: "Misread figures",
};
