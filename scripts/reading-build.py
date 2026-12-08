"""Helper used to author Reading passages compactly. Each passage module calls build(...) which writes
content/reading/<id>.json with numbered questions and standard IELTS instructions. Authoring only —
the app reads the JSON. Run: python scripts/reading-build.py <module.py> [...]"""
import json, os, sys, string, runpy

LET = string.ascii_uppercase
INSTR = {
    "tfng": "Do the following statements agree with the information given in the passage? Write TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, NOT GIVEN if there is no information on this.",
    "ynng": "Do the following statements agree with the claims of the writer? Write YES if the statement agrees with the claims of the writer, NO if the statement contradicts the claims of the writer, NOT GIVEN if it is impossible to say what the writer thinks about this.",
    "mcq_single": "Choose the correct letter, A, B, C or D.",
    "mcq_multi": "Choose TWO letters, A–E, for each question.",
}
LIMIT_TEXT = {
    1: "ONE WORD ONLY", 2: "NO MORE THAN TWO WORDS", 3: "NO MORE THAN THREE WORDS",
    "1n": "ONE WORD AND/OR A NUMBER", "2n": "NO MORE THAN TWO WORDS AND/OR A NUMBER", "3n": "NO MORE THAN THREE WORDS AND/OR A NUMBER",
}


def build(pid, title, topic, paras, sets, out="content/reading"):
    labels = LET[: len(paras)]
    n = 1
    qsets = []
    for si, s in enumerate(sets):
        t = s["type"]
        qs_out = []
        set_out = {"id": f"{pid}-S{si+1}", "type": t}
        start = n
        for q in s["qs"]:
            prompt, ans, ev = q[0], q[1], q[2]
            ans = ans if isinstance(ans, list) else [ans]
            item = {"n": n, "prompt": prompt, "answer": ans, "evidence": ev}
            if len(q) > 3 and q[3]:
                item["explanation"] = q[3]
            if t == "mcq_single":
                item["options"] = [{"key": LET[i], "text": o} for i, o in enumerate(s["opts"][len(qs_out)])]
            if t == "mcq_multi":
                item["options"] = [{"key": LET[i], "text": o} for i, o in enumerate(s["opts"][len(qs_out)])]
                n += len(ans) - 1
            if t in ("summary_completion", "diagram_label") and not prompt:
                item["prompt"] = f"Gap {n}" if t == "summary_completion" else f"Label {n}"
            qs_out.append(item)
            n += 1
        end = n - 1
        lim = s.get("limit")
        if lim:
            set_out["wordLimit"] = LIMIT_TEXT[lim]
        if t in INSTR:
            set_out["instructions"] = INSTR[t]
        elif t == "matching_information":
            set_out["instructions"] = f"The passage has {len(paras)} paragraphs, A–{labels[-1]}. Which paragraph contains the following information? Write the correct letter, A–{labels[-1]}. You may use any letter more than once."
        elif t == "matching_headings":
            set_out["instructions"] = f"The passage has {len(paras)} paragraphs, A–{labels[-1]}. Choose the correct heading for each paragraph from the list of headings below. Write the correct number, i–{['i','ii','iii','iv','v','vi','vii','viii','ix','x'][len(s['opts'])-1]}."
        elif t == "matching_features":
            set_out["instructions"] = f"Look at the following {s.get('items','statements')} and the list of {s.get('what','people')} below. Match each {s.get('item','statement')} with the correct {s.get('one','person')}, {', '.join(LET[:len(s['opts'])-1])} or {LET[len(s['opts'])-1]}. You may use any letter more than once."
        elif t == "matching_sentence_endings":
            set_out["instructions"] = f"Complete each sentence with the correct ending, A–{LET[len(s['opts'])-1]}, below."
        elif t == "sentence_completion":
            set_out["instructions"] = f"Complete the sentences below. Choose {LIMIT_TEXT[lim]} from the passage for each answer."
        elif t == "summary_completion" and s.get("bank"):
            set_out["instructions"] = f"Complete the {s.get('kind','summary')} using the list of words, A–{LET[len(s['bank'])-1]}, below."
        elif t == "summary_completion":
            set_out["instructions"] = f"Complete the {s.get('kind','summary')} below. Choose {LIMIT_TEXT[lim]} from the passage for each answer."
        elif t == "diagram_label":
            set_out["instructions"] = f"Label the diagram below. Choose {LIMIT_TEXT[lim]} from the passage for each answer."
        elif t == "short_answer":
            set_out["instructions"] = f"Answer the questions below. Choose {LIMIT_TEXT[lim]} from the passage for each answer."
        if t == "matching_headings":
            roman = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"]
            set_out["options"] = [{"key": roman[i], "text": o} for i, o in enumerate(s["opts"])]
        elif t == "summary_completion" and s.get("bank"):
            set_out["options"] = [{"key": LET[i], "text": o} for i, o in enumerate(s["bank"])]
        elif t in ("matching_features", "matching_sentence_endings"):
            set_out["options"] = [{"key": LET[i], "text": o} for i, o in enumerate(s["opts"])]
        if t == "summary_completion":
            text = s["text"]
            for i in range(len(qs_out)):
                text = text.replace(f"{{{i+1}}}", f"{{@{start+i}}}")
            set_out["summary"] = {"title": s.get("title", ""), "text": text.replace("{@", "{")}
        if t == "diagram_label":
            nodes = []
            for x, y, lab in s["nodes"]:
                for i in range(len(qs_out)):
                    lab = lab.replace(f"{{{i+1}}}", f"{{@{start+i}}}")
                nodes.append({"x": x, "y": y, "label": lab.replace("{@", "{")})
            set_out["diagram"] = {"title": s["title"], "nodes": nodes, "edges": s.get("edges") or [[i, i + 1] for i in range(len(nodes) - 1)]}
        set_out["questions"] = qs_out
        qsets.append(set_out)
    doc = {"id": pid, "title": title, "topic": topic, "paragraphs": [{"label": labels[i], "text": p.strip()} for i, p in enumerate(paras)], "questionSets": qsets}
    json.dump(doc, open(os.path.join(out, f"{pid}.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    words = sum(len(p.split()) for p in paras)
    print(pid, words, "words,", n - 1, "questions")


if __name__ == "__main__":
    for f in sys.argv[1:]:
        runpy.run_path(f, init_globals={"build": build})
