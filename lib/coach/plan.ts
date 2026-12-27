// Think mode: what each sentence has to do, the questions that help the student find it,
// and the "which is stronger, and why?" choices. Nothing here answers the exam question.
import type { Task1, Task2 } from "../content-schemas";
import type { Crit, Direction, Role } from "./rules";

export type Level = 1 | 2 | 3 | 4;
export const LEVELS: { level: Level; name: string; short: string; desc: string }[] = [
  { level: 1, name: "Guided", short: "I ask, you answer", desc: "Thinking questions before each sentence. I mark the weak spot and ask about it." },
  { level: 2, name: "Pointed", short: "I only point", desc: "One starting question. I mark the weak spot, but you work out what is wrong." },
  { level: 3, name: "Detective", short: "You find it", desc: "No starting questions. I say how many weaknesses there are, not where." },
  { level: 4, name: "Independent", short: "You run it", desc: "You write whole paragraphs and judge them yourself before I say anything." },
];

export interface Slot {
  key: string;
  para: string;
  name: string;
  role: Role;
  /** The job of this sentence, as a question. */
  job: string;
  think: string[];
  shapes: Direction[];
  /** Asked when no weakness is left. */
  stretch: string;
}

const d = (text: string, note: string): Direction => ({ text, note });

/* ---------- planning questions ---------- */

export interface PlanQuestion {
  q: string;
  push: string;
}

const T2_PLAN: Record<Task2["type"], PlanQuestion[]> = {
  opinion: [
    { q: "What is your honest first reaction to this statement: yes, no, or “it depends”? On what?", push: "What would have to be different for you to change your mind? That limit can become your position." },
    { q: "What is the strongest reason for your view? Who does it affect, and how?", push: "Ask “so what?” twice. Where do you end up?" },
    { q: "What would a clever person who disagrees say? Why is it not enough?", push: "Is the other side wrong, or only right in some cases?" },
    { q: "Which real person, place or event shows your reason is true?", push: "Could you name the place, the job or the year?" },
  ],
  discussion: [
    { q: "Who holds the first view? What do they care about most?", push: "What have they seen or experienced that makes it reasonable?" },
    { q: "Who holds the second view, and what do they fear or want?", push: "Do the two groups disagree about facts, or about what matters?" },
    { q: "Which view is closer to yours, and what is the one reason that decides it?", push: "Would that reason convince someone from the other group?" },
    { q: "Which real example could you use for each side?", push: "Is it one case, or a vague category?" },
  ],
  adv_disadv: [
    { q: "Who gains from this, and what exactly do they gain?", push: "Is it money, time, health, freedom or something else? Name it." },
    { q: "Who loses, and what exactly?", push: "Is the loss temporary or permanent?" },
    { q: "Put one advantage and one disadvantage on a scale. Which is heavier, and why?", push: "Is it heavier because it affects more people, lasts longer, or can't be undone?" },
    { q: "Where have you seen this happen?", push: "What was the visible result?" },
  ],
  problem_solution: [
    { q: "What is the deepest cause? Ask “why?” three times.", push: "Is that a cause, or only another symptom?" },
    { q: "Who could act on that exact cause: government, companies, schools, families?", push: "What would they actually do on Monday morning?" },
    { q: "How would that action break the chain between cause and problem?", push: "What could stop it working?" },
    { q: "Where has something like this been tried?", push: "What changed as a result?" },
  ],
  two_part: [
    { q: "Answer question one in five words.", push: "Is that a reason, or only a description?" },
    { q: "Answer question two in five words.", push: "Good or bad for whom?" },
    { q: "What is the second reason behind your first answer?", push: "Is it really different from the first one?" },
    { q: "Which real example fits each answer?", push: "Could one example do both jobs?" },
  ],
};

const T1_PLAN_NUM: PlanQuestion[] = [
  { q: "What is being measured, in what unit, where and when?", push: "Is it a number of things, a share of a whole, or money? They need different nouns." },
  { q: "Stand back. If you could tell someone only one thing about this visual, what would it be?", push: "Is that true for all the groups? Which one breaks the pattern?" },
  { q: "Which is highest and lowest, at the start and at the end? Does the order change?", push: "Where do two of them cross or come close?" },
  { q: "How will you split the details into two groups? What do the members of each group share?", push: "Same direction, same size, or same period?" },
];
const T1_PLAN_PROCESS: PlanQuestion[] = [
  { q: "Where does it begin, where does it end, and how many stages are there?", push: "Is it a line, or a circle that starts again?" },
  { q: "Who or what does each action: a person, a machine, or nature?", push: "If you don't know who, which kind of verb lets you leave them out?" },
  { q: "Where is the natural break between the first half and the second half?", push: "What has changed about the material at that point?" },
];
const T1_PLAN_DIAGRAM: PlanQuestion[] = [
  { q: "What is this device or system for? What goes in and what comes out?", push: "Can you name its purpose in one short phrase without copying the title?" },
  { q: "What are its main parts, and where are they in relation to each other?", push: "Which part is the heart of it, the one everything else serves?" },
  { q: "Follow the arrows: what moves through it, and what makes it move?", push: "Does it work differently at different times, for example day and night?" },
];
const T1_PLAN_MAP: PlanQuestion[] = [
  { q: "What is the biggest change to the character of this place?", push: "What was it mainly used for before, and what is it used for now?" },
  { q: "What has stayed exactly the same?", push: "Can you use it as a landmark to describe the rest?" },
  { q: "How will you travel across the map: by area, by side, or by type of change?", push: "Which order lets the reader draw it without seeing it?" },
];

export function planQuestions(t: Task1 | Task2): PlanQuestion[] {
  if ("data" in t) return t.type === "process" ? T1_PLAN_PROCESS : t.type === "diagram" ? T1_PLAN_DIAGRAM : t.type === "map" ? T1_PLAN_MAP : T1_PLAN_NUM;
  return T2_PLAN[t.type];
}

/* ---------- sentences ---------- */

const S = (key: string, para: string, name: string, role: Role, job: string, think: string[], shapes: Direction[], stretch: string): Slot => ({ key, para, name, role, job, think, shapes, stretch });

const paraphraseShapes = [d("start from the people", "who is affected, then what is happening"), d("start from the trend", "what is changing, then for whom"), d("start from the debate", "only if the question reports an opinion")];
const explainShapes = [d("cause → effect", "one thing makes another happen"), d("condition → result", "“if…” or “when…”: what follows?"), d("main clause + which…", "adds the consequence to the whole idea"), d("by + -ing", "shows the method")];

const BODY_POINT: Record<Task2["type"], [string, string]> = {
  opinion: ["What is the main reason for your view?", "What is your second reason, or the best argument against you and its limit?"],
  discussion: ["Why do some people hold the first view?", "Why do others hold the second view, and is it yours?"],
  adv_disadv: ["What is the most important advantage?", "What is the most serious disadvantage?"],
  problem_solution: ["What is the main cause (or problem)?", "What is the action that answers that cause, and who takes it?"],
  two_part: ["What is your direct answer to the first question?", "What is your direct answer to the second question?"],
};

function body(n: 1 | 2, type: Task2["type"]): Slot[] {
  const P = `Body ${n}`;
  return [
    S(`b${n}-point`, P, "Main point", "point", BODY_POINT[type][n - 1], ["Say it to a friend in one breath. What did you say first?", "Is it one idea, or two squeezed together?"], [d("claim first", "the idea is the subject of the sentence"), d("contrast with the last paragraph", "useful for Body 2"), d("concede, then claim", "“although…” admits a point before yours")], "If the examiner read only this sentence, could they guess the rest of the paragraph?"),
    S(`b${n}-why`, P, "Why it is true", "explain", "Why, or how, does that happen?", ["What is the step in the middle that the reader can't see?", "Who does what, and what happens to them?"], explainShapes, "Is there a missing step between this and your main point?"),
    S(`b${n}-so`, P, "So what?", "explain", "What does that lead to, and for whom?", ["Who feels the result first? Who feels it ten years later?", "Is the result certain, likely or only possible?"], explainShapes, "Could “this” or “such…” tie it more closely to the sentence before?"),
    S(`b${n}-eg`, P, "Example", "example", "Which one case makes it real?", ["Whom do you picture when you think of this?", "What exactly happened to them?"], [d("a named place or programme", "only if you are sure it is true"), d("a typical person", "a job, an age, one situation"), d("a before-and-after", "what changed, and by how much?")], "Does the example prove your point, or only repeat it?"),
    S(`b${n}-link`, P, "Back to the question", "link", "What does this show about the question you were asked?", ["Reread the question. Which of its words has this paragraph answered?"], [d("a summing-up noun", "“this + noun” gathers the paragraph"), d("a judgement", "how far does it support your view?")], "Would the paragraph be weaker without this sentence? If not, what could it add?"),
  ];
}

function task2Slots(t: Task2): Slot[] {
  const pos: Record<Task2["type"], string> = {
    opinion: "How far do you agree, and what decides it?",
    discussion: "Which view do you find stronger, and why?",
    adv_disadv: "Which side is heavier (or which two things will you examine)?",
    problem_solution: "What is the main cause, and what kind of action would help?",
    two_part: "What are your short answers to both questions?",
  };
  return [
    S("i-para", "Introduction", "Your version of the topic", "paraphrase", "What is this question about, in your own words?", ["Cover the question. How would you explain the issue to your younger cousin?", "Which word in the question must stay because nothing else means the same?"], paraphraseShapes, "Did you change the grammar, or only swap words for synonyms?"),
    S("i-pos", "Introduction", "Your position", "position", pos[t.type], ["What will both body paragraphs prove?", "If someone said “why?”, which single reason would you give?"], [d("contrast + view", "admit one point, then state yours"), d("view + reason", "the reason previews your paragraphs"), d("view + limit", "“provided that…”, “as long as…”")], "Will your two body paragraphs really prove this exact sentence?"),
    ...body(1, t.type),
    ...body(2, t.type),
    S("c-view", "Conclusion", "Your answer, again", "conclude", "After all that, what is your answer?", ["Don't look at your introduction. What do you now believe?"], [d("contrast + view", "weigh the two sides in one sentence"), d("view + main reason", "the strongest reason only")], "Is it the same position as your introduction, in different words?"),
    S("c-last", "Conclusion", "Last thought", "link", "What should the reader do or understand now?", ["What happens if nothing changes?", "Who has to act first?"], [d("a consequence", "what follows if people accept your view"), d("a recommendation", "who should do what")], "Is there any new idea here that belongs in a body paragraph?"),
  ];
}

function task1Slots(t: Task1): Slot[] {
  const intro = S("i-para", "Introduction", "What the visual shows", "paraphrase", "What does it show: what, where, when, in which unit?", ["Is it a number, a share or an amount of money?", "How many visuals are there? How will that change your verb?"], [d("noun phrase", "“the proportion of…”, “the number of…”, “the amount of…”: which one fits the unit?"), d("“how” clause", "“how … changed”, useful for trends and maps")], "Could a reader draw the empty axes from this sentence?");
  if (t.type === "process")
    return [
      intro,
      S("o-main", "Overview", "The whole process", "overview", "How many stages, from what to what?", ["What goes in? What comes out?"], [d("number of stages", "first and last stage named"), d("type of process", "natural or man-made, linear or cyclical")], "Does it cover the end of the process as well as the start?"),
      S("b1-a", "First half", "How it begins", "free", "What happens first, and to what?", ["Is the subject doing this, or is it being done to it?"], [d("passive", "when the actor is unknown or unimportant"), d("active", "when nature or an animal does it")], "Is every countable noun wearing an article or a plural?"),
      S("b1-b", "First half", "What follows", "free", "What happens next, and why is that stage needed?", ["Can two small stages share one sentence?"], [d("after + -ing", "joins two stages"), d("“, which is then…”", "carries the object forward"), d("“before being…”", "looks ahead")], "Have you used “then” more than once so far?"),
      S("b2-a", "Second half", "The turning point", "free", "What has the material become by now, and what happens to it?", ["What name does it have at this stage?"], [d("“Once…,”", "the last stage is finished"), d("“At this point,”", "marks the middle")], "Is it clear what “it” refers to?"),
      S("b2-b", "Second half", "How it ends", "free", "What is the final stage?", ["Does it stop here, or begin again?"], [d("purpose", "“to…”, “so that…”"), d("return", "for a cycle: where does it go back to?")], "Would the reader know that the process is over?"),
    ];
  if (t.type === "diagram")
    return [
      intro,
      S("o-main", "Overview", "What it is and does", "overview", "What is it for, and what is the basic idea of how it works?", ["What goes in, and what useful thing comes out?", "How many main parts are there?"], [d("purpose + main parts", "“consists of … and is used to …”"), d("principle", "“works by …-ing”")], "Could someone who has never seen it understand what it is for?"),
      S("b1-a", "Structure", "The main parts", "free", "What are the main parts, and where are they?", ["Which part is at the top, the bottom, the centre?"], [d("“consists of / is made up of”", "lists the parts"), d("location phrase", "“At the base of…, there is…”")], "Did you name the parts with the words on the diagram?"),
      S("b1-b", "Structure", "How the parts connect", "free", "How are the parts joined, and what passes between them?", ["Pipes, cables, belts, or air?"], [d("“is connected to”", "a fixed link"), d("“, which…”", "adds what that part does")], "Is it clear which part is which?"),
      S("b2-a", "Operation", "How it starts working", "free", "What happens first when it is in use?", ["What starts the movement: the sun, gravity, a pump, the wind?"], [d("active", "when a part does the action: “the pump pushes…”"), d("passive", "when something is done to the material: “water is heated…”")], "Did you follow the arrows in order?"),
      S("b2-b", "Operation", "The result", "free", "What does it produce in the end, and what happens next?", ["Does anything return to the start?"], [d("purpose", "“so that…”, “in order to…”"), d("return", "for a cycle: where does it go back to?")], "Would the reader know what the system finally delivers?"),
    ];
  if (t.type === "map")
    return [
      intro,
      S("o-main", "Overview", "The big change", "overview", "What kind of place was it, and what has it become?", ["More buildings? Less green space? Better access?"], [d("from X to Y", "character before and after"), d("the main gain and the main loss", "two sides in one sentence")], "Does it sum up the change without listing the items?"),
      S("b1-a", "One area", "Biggest change here", "free", "What stood here before, and what is there now?", ["Was it replaced, converted, extended, moved or removed? They mean different things."], [d("present perfect passive", "a change we can see today"), d("“where… used to…”", "ties old and new to one spot")], "Could the reader put a finger on the right spot?"),
      S("b1-b", "One area", "Around it", "compare", "What is next to it, and did that change too?", ["Which direction? Next to what?"], [d("location phrase first", "“To the north of…,”"), d("contrast", "what changed and what did not")], "Did you use a direction and a landmark?"),
      S("b2-a", "The other area", "Biggest change here", "free", "Now the other side: what changed most?", ["Is this change bigger or smaller than the last one?"], [d("“Meanwhile,”", "moves the reader to another place"), d("“A further change…”", "adds to the list without repeating “also”")], "Does the opening tell the reader that you have moved?"),
      S("b2-b", "The other area", "What stayed", "compare", "What has not changed at all?", ["Why might the examiner want to know this?"], [d("“remain + adjective”", "a verb for no change"), d("contrast with the rest", "“the only feature that…”")], "Have you mentioned every major feature by now?"),
    ];
  const fig = (key: string, para: string, name: string, job: string, think: string[]): Slot => S(key, para, name, "figures", job, think, [d("trend + from… to…", "for change over time"), d("group + verb + figure", "for position or share"), d("figure in brackets", "keeps a long sentence light"), d("“…, reaching…”", "adds the end point")], "Does every number have a group, a time and a unit?");
  return [
    intro,
    S("o-main", "Overview", "The main pattern", "overview", "From across the room, what is the main pattern?", ["Up, down, level or mixed? For all the groups, or most?"], [d("most + exception", "the pattern, then what breaks it"), d("overall direction", "for change over time"), d("overall ranking", "for a single moment")], "Is it true for every group you mention?"),
    S("o-second", "Overview", "The biggest contrast", "compare", "Which two things are the most different, or changed places?", ["Who was first at the start? Who was first at the end?"], [d("while / whereas", "two facts of equal weight"), d("although", "one fact is more surprising"), d("superlative", "who is at the top or bottom")], "Could you say this without any numbers?"),
    fig("b1-a", "Details 1", "Most striking group", "Which group proves your main pattern best, and with which numbers?", ["Find the start and the end. Is there a peak between them?"]),
    S("b1-b", "Details 1", "Compare it", "compare", "How does its neighbour compare?", ["How big is the gap? Is it growing or closing?"], [d("twice / half as…", "for clear ratios"), d("compared with", "puts two figures side by side"), d("“a similar pattern…”", "when two groups behave alike")], "Did you compare, or only list two facts?"),
    fig("b2-a", "Details 2", "The other group", "What did the rest do, and by how much?", ["What do these groups have in common?"]),
    S("b2-b", "Details 2", "Last comparison", "compare", "Which small detail would a careful reader notice?", ["Is there a crossing point, a tie, or a group that did not move?"], [d("no change", "which verbs mean “stayed the same”?"), d("ranking", "second, third, lowest"), d("“the only…”", "for an exception")], "Have you covered every group at least once?"),
  ];
}

/** Level 4: one box per paragraph. */
function paragraphSlots(slots: Slot[]): Slot[] {
  return [...new Set(slots.map((s) => s.para))].map((p) => {
    const own = slots.filter((s) => s.para === p);
    return { key: `p-${own[0].key}`, para: p, name: "Whole paragraph", role: "free" as Role, job: "What is this paragraph for, and how will you know it has done its job?", think: own.map((s) => s.job), shapes: [], stretch: "Read it aloud once. Where would you slow down, and why?" };
  });
}

export function slotsFor(t: Task1 | Task2, level: Level): Slot[] {
  const s = "data" in t ? task1Slots(t) : task2Slots(t);
  return level === 4 ? paragraphSlots(s) : s;
}

/* ---------- choices ---------- */

export interface Choice {
  id: string;
  task: 1 | 2 | 0;
  roles: Role[];
  crit: Crit;
  ask: string;
  a: string;
  b: string;
  /** "either": both are right in different situations. */
  best: "a" | "b" | "either";
  why: string;
}

/** The sentences are about everyday topics that are not taken from the student's question. */
export const CHOICES: Choice[] = [
  { id: "c1", task: 2, roles: ["point", "explain"], crit: "LR", ask: "Which tells the reader more?", a: "Noise is a big problem for people in cities.", b: "Constant traffic noise disturbs the sleep of people who live near main roads.", best: "b", why: "B names the kind of noise, the effect and the people. “Big problem” leaves all three for the reader to guess." },
  { id: "c2", task: 2, roles: ["point", "conclude"], crit: "TR", ask: "Which is harder to argue against?", a: "Video games always make teenagers violent.", b: "Violent games may make some teenagers more aggressive.", best: "b", why: "One calm gamer destroys A. B limits the kind of game, the number of people and the certainty, so it survives." },
  { id: "c3", task: 2, roles: ["explain"], crit: "CC", ask: "Which makes the logic easier to follow?", a: "Rents are high. Moreover, young people live with their parents.", b: "Rents are so high that many young people stay with their parents.", best: "b", why: "The second fact is a result, not an extra point. “Moreover” gives the reader the wrong signal." },
  { id: "c4", task: 2, roles: ["explain", "link"], crit: "CC", ask: "What does the reader have to work out in each one?", a: "Many shops close early. This is bad for workers.", b: "Many shops close early. This habit leaves evening workers with nowhere to buy food.", best: "b", why: "“This” alone could mean anything before it. “This habit” points to one idea, and the rest says how it hurts." },
  { id: "c5", task: 2, roles: ["example"], crit: "TR", ask: "Which one proves something?", a: "For example, many people in many countries use libraries.", b: "For example, a student without internet at home can finish assignments in a public library.", best: "b", why: "A repeats the claim with “many”. B shows one person, one need and one result." },
  { id: "c6", task: 2, roles: ["position", "conclude"], crit: "TR", ask: "When would each position be the better choice?", a: "I completely agree that uniforms should be compulsory.", b: "I agree that uniforms are useful, but only where they are affordable.", best: "either", why: "A is clear and easy to organise if you have two strong reasons. B gives you more to develop, if you explain the limit. What costs marks is changing position halfway." },
  { id: "c7", task: 2, roles: ["paraphrase"], crit: "LR", ask: "The topic is “children who eat fast food”. Which paraphrase is safer?", a: "Infants who devour rapid nourishment…", b: "Young people who regularly eat fast food…", best: "b", why: "A swaps every word and loses the meaning: infants are babies, and “rapid nourishment” is not a phrase. Fixed terms can stay. Change the grammar around them." },
  { id: "c8", task: 2, roles: ["explain", "point"], crit: "GRA", ask: "Both are correct. What does each one put first in the reader's mind?", a: "Although trains are slow, they are cheap.", b: "Although trains are cheap, they are slow.", best: "either", why: "The main clause carries your point. A is in favour of trains and B is against them. Choose by what you want to argue." },
  { id: "c9", task: 2, roles: ["explain"], crit: "GRA", ask: "Which grammar matches how likely it is?", a: "If cities plant more trees, streets will be cooler.", b: "If cities planted more trees, streets would be cooler.", best: "either", why: "A presents it as a real possibility. B sounds less likely, or imagined. Both are right; the choice tells the reader what you expect." },
  { id: "c10", task: 0, roles: ["link", "explain", "compare"], crit: "CC", ask: "Which linking is better?", a: "Furthermore, in addition, buses are also cheaper.", b: "Buses are also cheaper.", best: "b", why: "One signal is enough. Stacked linkers look mechanical, and the descriptors mention overuse of linking words." },
  { id: "c11", task: 2, roles: ["link", "conclude"], crit: "TR", ask: "Which last line earns its place?", a: "In conclusion, there are advantages and disadvantages.", b: "In conclusion, the time saved matters more than the cost for most commuters.", best: "b", why: "A could end any essay on any topic. B answers the question and shows how the writer weighed it." },
  { id: "c12", task: 2, roles: ["point", "explain"], crit: "LR", ask: "Which verb does more work?", a: "Exercise is good for old people's health.", b: "Exercise strengthens older people's bones.", best: "b", why: "“Is good for” judges. “Strengthens” explains how. A precise verb often removes the need for an adjective." },
  { id: "t1", task: 1, roles: ["figures"], crit: "LR", ask: "The share went from 20% to 30%. Which is accurate?", a: "It rose by 10%.", b: "It rose by 10 percentage points.", best: "b", why: "The gap between two percentages is measured in percentage points. A rise of 10% from 20% would end at 22%." },
  { id: "t2", task: 1, roles: ["overview", "compare"], crit: "TR", ask: "Which belongs in an overview?", a: "Overall, sales rose in every shop except one.", b: "Overall, sales were 412 in 2010 and 655 in 2020.", best: "a", why: "An overview gives the pattern. Exact figures belong in the detail paragraphs." },
  { id: "t3", task: 1, roles: ["figures", "compare"], crit: "GRA", ask: "The chart covers 1990 to 2010. Which tense fits?", a: "The figure has fallen to 12 in 2010.", b: "The figure fell to 12 in 2010.", best: "b", why: "2010 is finished, so the past simple reports it. The present perfect needs a period that reaches now." },
  { id: "t4", task: 1, roles: ["compare"], crit: "TR", ask: "Which one compares?", a: "Men spent 5 hours. Women spent 10 hours.", b: "Women spent twice as long as men (10 hours against 5).", best: "b", why: "A leaves the reader to do the work. B states the relationship, then proves it with the figures." },
  { id: "t5", task: 1, roles: ["figures", "compare"], crit: "LR", ask: "When would each verb be right?", a: "The figure fluctuated between 30 and 50.", b: "The figure rose steadily from 30 to 50.", best: "either", why: "Fluctuate means up and down repeatedly. If the line only climbs, the word is a data error, not just a vocabulary slip." },
  { id: "t6", task: 1, roles: ["compare", "overview"], crit: "TR", ask: "Which can you prove from a chart of hours spent reading?", a: "Older people loved reading more.", b: "Older people spent more time reading.", best: "b", why: "The chart measures time. It says nothing about love. Stay with what was measured." },
  { id: "t7", task: 1, roles: ["paraphrase"], crit: "LR", ask: "The chart shows percentages of households. Which noun fits?", a: "the number of households", b: "the proportion of households", best: "b", why: "A percentage is a share, not a count. The share can rise while the number falls." },
  { id: "t8", task: 1, roles: ["free"], crit: "GRA", ask: "A machine presses the paper. Which is better in a process report?", a: "They press the paper into sheets.", b: "The paper is pressed into sheets.", best: "b", why: "“They” has no owner. The passive keeps the paper, the thing we are following, as the subject." },
];

export function pickChoice(task: 1 | 2, role: Role, used: string[], prefer?: Crit): Choice | undefined {
  const pool = CHOICES.filter((c) => (c.task === 0 || c.task === task) && c.roles.includes(role) && !used.includes(c.id));
  return pool.find((c) => c.crit === prefer) ?? pool[0];
}
