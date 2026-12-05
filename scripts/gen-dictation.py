"""Builds content/dictation.json (200 Part-1-style items) from hand-written lists. Deterministic (seeded).
Run: python scripts/gen-dictation.py"""
import json, random

random.seed(29122026)
items = []

def add(cat, say, answer, acceptable=None):
    d = {"id": f"D{len(items)+1:03d}", "category": cat, "say": say, "answer": answer}
    if acceptable:
        d["acceptable"] = acceptable
    items.append(d)

def spell(word):
    out = []
    i = 0
    w = word.upper()
    while i < len(w):
        if i + 1 < len(w) and w[i] == w[i + 1] and w[i].isalpha():
            out.append(f"double {w[i]}")
            i += 2
        else:
            out.append(w[i] if w[i] != " " else "space")
            i += 1
    return ", ".join(out)

# --- 40 names (surname spelled, as in Part 1 forms) ---
surnames = ["Harrington", "Fitzgerald", "Whitmore", "Pemberton", "Castellano", "Okonkwo", "Lindqvist", "Thornbury", "Abernathy", "Rossiter",
            "MacAllister", "Delacroix", "Ferreira", "Kowalczyk", "Ashworth", "Greenhalgh", "Vaughan", "Sutcliffe", "Brennan", "Hutchinson",
            "Montague", "Gallagher", "Waverley", "Chamberlain", "Pettigrew", "Blackwood", "Llewellyn", "Fairbanks", "Holloway", "Prendergast",
            "Shrestha", "Tamang", "Gurung", "Nakamura", "Johansson", "Callaghan", "Ellsworth", "Radcliffe", "Merriweather", "Quigley"]
firsts = ["Sarah", "James", "Emily", "Daniel", "Grace", "Thomas", "Hannah", "Oliver", "Rachel", "Michael"]
for s in surnames:
    f = random.choice(firsts)
    add("name", f"My name is {f} {s}. That's {spell(s)}.", s)

# --- 40 numbers: phones, prices, percentages, quantities, reference codes ---
for _ in range(10):
    num = "0" + "".join(random.choice("0123456789") for _ in range(10))
    spoken = ", ".join(num[:5]) + " ... " + ", ".join(num[5:])
    spoken = spoken.replace("0", "oh")
    add("number", f"The phone number is {spoken}.", num, [num[:5] + " " + num[5:]])
prices = [12.50, 7.95, 249, 18.75, 3.40, 1250, 65, 89.99, 420, 16.20]
for p in prices:
    s = f"{p:.2f}" if isinstance(p, float) else str(p)
    if isinstance(p, float):
        pounds, pence = s.split(".")
        say = f"It costs {pounds} pounds {pence} pence."
    else:
        say = f"The fee is {p} pounds."
    add("number", say, "£" + s, [s, s + " pounds"])
for n in [15, 34, 72, 8, 150, 1500, 2300, 45000, 13, 30]:
    add("number", f"There were {n} people on the waiting list." if n < 1000 else f"The total was {n:,}.", str(n), [f"{n:,}"])
codes = ["BX4927", "TR803K", "HN55L2", "QZ71-09", "MK2040", "PL3R88", "ZT0613", "KW91B4", "DF2276", "VS7703"]
for c in codes:
    spoken = ", ".join(("double " + ch) if False else ch for ch in c.replace("-", " dash "))
    add("number", f"Your booking reference is {spell(c.replace('-', ' '))}.".replace("space", "dash"), c, [c.replace("-", ""), c.replace("-", " ")])

# --- 30 dates & times ---
months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
ordinal = lambda d: f"{d}{'th' if 11 <= d <= 13 else {1: 'st', 2: 'nd', 3: 'rd'}.get(d % 10, 'th')}"
for _ in range(15):
    m = random.choice(months); d = random.randint(1, 28)
    add("date", f"The course starts on the {ordinal(d)} of {m}.", f"{d} {m}", [f"{ordinal(d)} {m}", f"{m} {d}", f"{m} {ordinal(d)}"])
times = [("9.30", "half past nine"), ("10.45", "quarter to eleven"), ("2.15", "quarter past two"), ("7.40", "seven forty"), ("11.00", "eleven o'clock"),
         ("6.20", "twenty past six"), ("8.50", "ten to nine"), ("4.30", "four thirty"), ("12.15", "a quarter past twelve"), ("5.45", "a quarter to six")]
for t, s in times:
    add("date", f"The tour leaves at {s}.", t, [t.replace(".", ":"), t + " am", t + " pm", s])
for y, s in [("1987", "nineteen eighty-seven"), ("2004", "two thousand and four"), ("1999", "nineteen ninety-nine"), ("2015", "twenty fifteen"), ("1850", "eighteen fifty")]:
    add("date", f"The building was opened in {s}.", y)

# --- 30 addresses & postcodes ---
streets = ["Kingsley Road", "Elmfield Avenue", "Marston Lane", "Harbour Street", "Westbury Close", "Ashgrove Crescent", "Belmont Drive", "Fernhill Way",
           "Quarry Road", "Victoria Terrace", "Larkspur Gardens", "Chesterfield Place", "Oakridge Lane", "Riverside Walk", "Thistle Grove"]
for st in streets:
    n = random.randint(2, 240)
    word = st.split()[0]
    add("address", f"I live at {n} {st}. That's {spell(word)}.", f"{n} {st}")
postcodes = ["BS7 4QT", "CB2 1EZ", "LS6 3HN", "M14 6PL", "OX4 2DW", "NE1 7RU", "SW9 8JG", "EH3 5LA", "G12 8QQ", "BT9 6AX", "CF10 3NB", "YO31 7EP", "RG1 5AQ", "PL4 8AA", "DE22 1GB"]
for pc in postcodes:
    add("address", f"And the postcode is {spell(pc)}.", pc, [pc.replace(" ", "")])

# --- 30 commonly misspelled words (spelled letter by letter) ---
spelled = ["accommodation", "necessary", "environment", "government", "questionnaire", "occasionally", "recommend", "beginning", "definitely", "maintenance",
           "receipt", "library", "February", "Wednesday", "temperature", "restaurant", "colleague", "neighbour", "separate", "guarantee",
           "committee", "conscious", "embarrass", "rhythm", "pharmacy", "sandwich", "equipment", "dormitory", "insurance", "itinerary"]
for w in spelled:
    add("spelling", f"The word is {w}. {spell(w)}.", w)

# --- 30 Part 1 vocabulary words (said once, no spelling) ---
vocab = ["deposit", "registration", "brochure", "certificate", "parking", "luggage", "lecture", "seminar", "tutorial", "volunteer",
         "membership", "discount", "appointment", "reception", "facilities", "workshop", "headphones", "timetable", "laboratory", "canteen",
         "passport", "souvenir", "harbour", "museum", "allergy", "vegetarian", "cottage", "ferry", "insurance policy", "application form"]
for w in vocab:
    add("vocab", f"Please bring your {w}." if " " not in w else f"You need to fill in the {w}.", w)

assert len(items) == 200, len(items)
json.dump(items, open("content/dictation.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
print("wrote", len(items))
