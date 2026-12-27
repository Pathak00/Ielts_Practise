# Merge the writing batches into content/: python scripts/writing-src/merge.py
import json, sys, importlib.util, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
def load(name):
    spec = importlib.util.spec_from_file_location(name, pathlib.Path(__file__).parent / f"{name}.py")
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m.ITEMS
for fname, batches in [("writing-task2.json", ["t2_batch1", "t2_batch2", "t2_batch3"]), ("writing-task1.json", ["t1_batch1", "t1_batch2", "t1_batch3"])]:
    p = root / "content" / fname
    cur = json.loads(p.read_text(encoding="utf8"))
    ids = {x["id"] for x in cur}
    new = [x for b in batches for x in load(b) if x["id"] not in ids]
    for x in new:
        if "modelAnswer" in x: x["modelAnswer"] = x["modelAnswer"].strip()
    cur += new
    p.write_text(json.dumps(cur, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(fname, "added", len(new), "total", len(cur))
