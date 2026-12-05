/* npm run ollama-check [model ...]
   Calibration check for local marking: marks three Task 2 essays of known level and prints the bands,
   so you can see whether a model separates strong from weak writing before you trust it. */
import fs from "node:fs";
import path from "node:path";
import { ollamaMarkWriting, listOllamaModels, DEFAULT_OLLAMA_URL } from "../lib/ollama";
import { taskBand } from "../lib/scoring";

const t2 = JSON.parse(fs.readFileSync(path.join("content", "writing-task2.json"), "utf8")) as { id: string; prompt: string; modelAnswer: string }[];
const task = t2.find((t) => t.id === "T2-01")!;
const rubric = fs.readFileSync(path.join("skills", "ielts-daily", "references", "rubrics", "writing-task2.md"), "utf8");

const MID = `Nowadays, many people think that university education should be free for every student, no matter how rich their family is. In my opinion, I partly agree with this idea, because free education has many benefits, but there are also some problems.

On the one hand, free university education gives equal chance to all students. For example, in my country many talented students from poor families cannot go to university because the fees are too high, so they have to start working early. If the government pay for their study, these students can develop their skills and later they will contribute to the economy. Moreover, a more educated population usually means less unemployment and less crime, which is good for whole society.

On the other hand, making university free is very expensive for the government. The money must come from taxes, and this means that people who never go to university also have to pay for others. In addition, when something is free, some students do not take it seriously and they waste time without studying hard. This can reduce the quality of universities because there are too many students and not enough teachers.

In conclusion, although free university education has clear advantages for poor students and for the society, I believe it should not be completely free for everyone. A better solution is that the government gives scholarships and loans to students who really need it, while rich families pay the fees.`;

const WEAK = `In this days, university is very important for the people. Some people says it must be free for all student. I am agree with this opinion.

First, education is right of every person. If the university is not free, poor people can not study and they will be poor all the life. My friend he want to study engineering but his family have not money so he is working in shop now. This is very sad and not fair.

Second, if all people study the country will be develop. Country need doctor, engineer, teacher and many other job. So government must to pay the money for university, it is good investment for future.

But some people say government have not enough money. I think government can take money from other things like the army. Also rich people can pay more tax.

In conclusion, university must be free for all students because it is right and it is good for the country.`;

const essays = [
  { label: "Model answer (expected ≈ 8)", text: task.modelAnswer },
  { label: "Mid essay (expected ≈ 6–6.5)", text: MID },
  { label: "Weak essay (expected ≈ 4.5–5)", text: WEAK },
];

async function main() {
  const installed = await listOllamaModels();
  if (!installed) throw new Error(`Ollama is not reachable at ${DEFAULT_OLLAMA_URL}`);
  const models = process.argv.slice(2).length ? process.argv.slice(2) : installed.map((m) => m.name);
  for (const model of models) {
    console.log(`\n=== ${model} ===`);
    for (const e of essays) {
      const t0 = Date.now();
      try {
        const m = await ollamaMarkWriting(DEFAULT_OLLAMA_URL, model, rubric, { task: 2, promptText: task.prompt }, e.text, false);
        const c = m.criteria;
        const band = taskBand({ ta: c.ta.band, cc: c.cc.band, lr: c.lr.band, gra: c.gra.band });
        console.log(`${e.label.padEnd(32)} → ${band}  (TR ${c.ta.band} CC ${c.cc.band} LR ${c.lr.band} GRA ${c.gra.band}) · ${m.errors.length} errors · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      } catch (err) {
        console.log(`${e.label.padEnd(32)} → FAILED: ${(err as Error).message} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      }
    }
  }
}
main();
