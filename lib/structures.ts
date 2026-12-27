// Essay / report structures (original guidance). Shared by /writing/structures and mirrored in the skill's references.

export interface Structure {
  id: string;
  name: string;
  recognise: string;
  paragraphs: { name: string; content: string }[];
  phrases: string[];
  traps: string[];
}

export const T2_STRUCTURES: Structure[] = [
  {
    id: "opinion",
    name: "Opinion (to what extent do you agree?)",
    recognise: "“To what extent do you agree or disagree?”, “Do you agree?”, “What is your opinion?”",
    paragraphs: [
      { name: "Intro (2 sentences)", content: "Paraphrase the statement → give a clear position (fully agree / disagree / partly agree, and why in one clause)." },
      { name: "Body 1", content: "Main reason for your view → explain → specific example (place, group, data-like detail) → link back." },
      { name: "Body 2", content: "Second reason OR the opposing view and why it is weaker (concession → rebuttal). Partly-agree essays: one side per paragraph, each with its limit." },
      { name: "Conclusion", content: "Restate position in new words + the key reason. No new ideas." },
    ],
    phrases: ["I firmly believe that…", "While I accept that…, I would argue that…", "Admittedly, … However, …", "This is not to say that…"],
    traps: ["Position changes between intro and conclusion (TR cap ~5)", "Discussing both sides equally without saying which you support", "Answering only half of a two-element statement"],
  },
  {
    id: "discussion",
    name: "Discussion (discuss both views and give your opinion)",
    recognise: "“Discuss both these views and give your own opinion.”",
    paragraphs: [
      { name: "Intro", content: "Paraphrase both views → state your opinion (or say you will give it — stating it is safer)." },
      { name: "Body 1", content: "View A: why people hold it → explanation → example. Use reporting language (‘Supporters argue…’)." },
      { name: "Body 2", content: "View B (usually the one you agree with): reasons → example → your evaluation." },
      { name: "Conclusion", content: "Summarise both briefly → clear final opinion." },
    ],
    phrases: ["Those in favour of… argue that…", "On the other side of the debate…", "From my perspective, the latter view is more convincing because…"],
    traps: ["Forgetting your own opinion (TR ≤ 5)", "Opinion only in the last line with no support", "Writing your view as if it were ‘some people’"],
  },
  {
    id: "adv_disadv",
    name: "Advantages / disadvantages",
    recognise: "“What are the advantages and disadvantages?” or “Do the advantages outweigh the disadvantages?” (the second needs an opinion).",
    paragraphs: [
      { name: "Intro", content: "Paraphrase the development. ‘Outweigh’ questions: state which side wins." },
      { name: "Body 1", content: "Advantages (2 well-developed ones, not 4 listed)." },
      { name: "Body 2", content: "Disadvantages (2 developed)." },
      { name: "Conclusion", content: "Balance them; for ‘outweigh’ say clearly which is greater and why." },
    ],
    phrases: ["The main benefit of… is that…", "A further drawback is…", "On balance, the advantages are more significant because…"],
    traps: ["No judgement on an ‘outweigh’ question", "Listing many points with no development (CC/TR)", "Advantages for whom? — say (individuals, society, government)"],
  },
  {
    id: "problem_solution",
    name: "Problem / cause → solution",
    recognise: "“What are the causes/problems… and what measures/solutions…?”",
    paragraphs: [
      { name: "Intro", content: "Paraphrase the issue → say the essay will examine causes (or problems) and solutions." },
      { name: "Body 1", content: "2 causes/problems, each explained with a consequence or example." },
      { name: "Body 2", content: "Solutions that MATCH the causes (who does what, how it helps)." },
      { name: "Conclusion", content: "Summarise main cause + most effective solution." },
    ],
    phrases: ["One of the root causes of… is…", "This can be attributed to…", "An effective way to tackle this would be to…, which would…", "Governments could…, while individuals…"],
    traps: ["Solutions not linked to the causes", "Vague solutions (‘raise awareness’) with no mechanism", "Mixing causes and effects when the question asks for one"],
  },
  {
    id: "two_part",
    name: "Two-part (direct) question",
    recognise: "Two separate questions, e.g. “Why is this happening? Is it positive or negative?”",
    paragraphs: [
      { name: "Intro", content: "Paraphrase the situation → one sentence answering BOTH questions." },
      { name: "Body 1", content: "Answer question 1 fully (2 reasons/points developed)." },
      { name: "Body 2", content: "Answer question 2 fully (your view + support)." },
      { name: "Conclusion", content: "Restate both answers briefly." },
    ],
    phrases: ["There are several reasons for this trend.", "In my view, this is largely a positive development because…", "Turning to the second question,…"],
    traps: ["Spending 80 % of the essay on question 1", "Treating it as a discussion essay", "Not giving a view when question 2 asks for one"],
  },
];

export const T1_STRUCTURE = {
  paragraphs: [
    { name: "Intro (1 sentence)", content: "Paraphrase what the visual shows: what, where, when, unit. Don't copy the prompt." },
    { name: "Overview (2 sentences)", content: "The 2–3 biggest features: main trends, highest/lowest, biggest change. No numbers. Missing overview = Task Achievement capped at 5." },
    { name: "Details 1", content: "Group related data (e.g. rising items together). Specific figures with years. Compare." },
    { name: "Details 2", content: "The remaining group / contrasting items. Compare again." },
  ],
  byType: [
    { type: "Line / bar over time", tip: "Group by trend (risers vs fallers). Use past tense + trend verbs + ‘from X in 2000 to Y in 2020’." },
    { type: "Bar / pie comparison", tip: "Rank and compare; ‘twice as many’, ‘the largest share’, ‘respectively’. Two pies = what changed." },
    { type: "Table", tip: "Pick extremes and notable changes; don't describe every cell." },
    { type: "Process", tip: "Passive voice + sequencers (‘Once…, … is then…’). Overview: number of stages, start and end, natural or man-made, linear or cyclic." },
    { type: "Diagram (how it works)", tip: "Present simple, active and passive mixed (‘The turbine drives a generator’; ‘water is pumped up’). Overview: what the device or system is for, its main parts, and the basic principle. Body 1: the structure (parts and where they are); Body 2: how it operates, step by step, following the arrows." },
    { type: "Map", tip: "Location language (to the north of, adjacent to) + change verbs (was demolished, was replaced by, was extended). Overview: the general transformation." },
    { type: "Mixed", tip: "One overview sentence per chart + one linking idea if there is one. Give each chart a body paragraph." },
  ],
  traps: ["Under 150 words (TA penalty)", "Opinions or causes not in the data", "Listing every number with no comparison", "Wrong tense for past/future data"],
};
