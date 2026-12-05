"""Build content/listening/RLxx.json from an authoring file (questions) + the cached VOA transcript.
Usage: python scripts/listening-src/build_real.py scripts/listening-src/RL01.src.json
VOA Learning English recordings are produced by the US government and are in the public domain."""
import json, sys, re, os
HERE = os.path.dirname(os.path.abspath(__file__))
cache = json.load(open(os.path.join(HERE, "voa-cache.json"), encoding="utf8"))
CREDIT = re.compile(r"^((And )?I.m [A-Z].*\.|.*(wrote|adapted|reported) (this|it|the|on this) .*|.*was the editor\.|We want to hear from you.*)$")

def clean(t):
    return t.replace("�", "'").replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').strip()

for src in sys.argv[1:]:
    d = json.load(open(src, encoding="utf8"))
    parts = []
    for i, s in enumerate(d["sections"]):
        a = next(x for x in cache if clean(x["title"]).startswith(s["voa"]))
        flat = []
        for p in a["paras"]:
            for chunk in clean(p).splitlines():
                chunk = chunk.strip()
                if chunk:
                    flat.append(chunk)
        stop = next((k for k, x in enumerate(flat) if x.startswith("____") or x == "Share"), len(flat))
        flat = flat[:stop]
        lines = [{"s": "N", "t": x} for k, x in enumerate(flat) if not (k >= len(flat) - 4 and CREDIT.match(x))]
        parts.append({
            "n": i + 1,
            "title": clean(a["title"]),
            "context": s["context"],
            "audio": {
                "file": f"{d['id']}-{i + 1}.mp3",
                "remote": a["mp3"],
                "sourceName": "VOA Learning English",
                "sourceUrl": "https://learningenglish.voanews.com" + a["path"],
                "license": "Public domain (Voice of America)",
                "speed": s.get("speed", 1.15),
            },
            "speakers": [{"id": "N", "name": s["speaker"], "gender": s.get("gender", "m"), "accent": "US"}],
            "script": [{"pause": s.get("readTime", 30)}] + lines,
            "questionSets": s["questionSets"],
        })
    out = {"id": d["id"], "title": d["title"], "kind": "real", "parts": parts}
    path = os.path.join(HERE, "..", "..", "content", "listening", d["id"] + ".json")
    json.dump(out, open(path, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("wrote", os.path.normpath(path))
