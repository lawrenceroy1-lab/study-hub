"""Accuracy and safety checks for the tutoring site. Run before every publish:
    python3 checks/run_checks.py
Uses only built-in Python. Prints PASS or a list of problems."""
import json, re, sys
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DATA = SITE / "data"
problems = []

def bad(where, msg):
    problems.append(f"{where}: {msg}")

# ---------- banned words ----------
# School names, surnames and non-English example names must never appear on the site.
# Real names and school names live in checks/private_words.txt, which never leaves this Mac.
PRIVATE = ["T. Roy"]
_pw = Path(__file__).resolve().parent / "private_words.txt"
if _pw.exists():
    PRIVATE += [l.strip() for l in _pw.read_text().splitlines() if l.strip() and not l.startswith("#")]
else:
    print("WARNING: checks/private_words.txt not found, so real names are NOT being checked.")
NON_ENGLISH_NAMES = ["Somchai", "Somsak", "Ploy", "Pim", "Nong", "Ning", "Ying", "Nam", "Fah", "Mali", "Kanya", "Siriporn",
    "Ming", "Wei", "Li", "Wang", "Zhang", "Chen", "Liu", "Xiao", "Mei", "Jun", "Hui", "Yan", "Ling", "Hao", "Jie", "Lei",
    "Priya", "Raj", "Arjun", "Aarav", "Ananya", "Rahul", "Ravi", "Sanjay", "Deepa", "Kavya", "Rohan", "Aditi", "Vikram"]

def walk_strings(obj, path=""):
    if isinstance(obj, str):
        yield path, obj
    elif isinstance(obj, dict):
        for k, v in obj.items():
            yield from walk_strings(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from walk_strings(v, f"{path}[{i}]")

def text_rules(where, s):
    if "—" in s:
        bad(where, "em dash found. Use a comma, full stop or colon instead.")
    for n in PRIVATE + NON_ENGLISH_NAMES:
        # Viet Nam is the country name, not the standalone example name Nam.
        pattern = r"\b" + re.escape(n) + r"\b"
        if n == "Nam":
            pattern = r"(?<!Viet )" + pattern
        if re.search(pattern, s):
            bad(where, f'banned name or private word "{n}"')
    if re.search(r"\^\d", s):
        bad(where, "use superscript (2³), not ^")
    if not re.search(r"\.(svg|png|jpe?g|webp|pdf)$", s) and re.search(r"\b(mm|cm|m|km)[23]\b", s):
        bad(where, "use cm² / cm³, not cm2 / cm3")

# ---------- maths ----------
TOKEN = re.compile(r"\s*(\d+\s+\d+/\d+|\d+/\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+|\d+|[×÷+\-−()])")

def evaluate(expr):
    """Evaluate a fraction expression like '3/4 × 2/1' or '1 1/2'. Returns Fraction."""
    pos, toks = 0, []
    expr = expr.strip()
    while pos < len(expr):
        m = TOKEN.match(expr, pos)
        if not m:
            raise ValueError(f"cannot read '{expr[pos:]}'")
        toks.append(m.group(1)); pos = m.end()
    def num(t):
        if " " in t:
            w, f = t.split()
            return Fraction(int(w)) + Fraction(f)
        return Fraction(t.replace(",", ""))
    # shunting-yard
    prec = {"×": 2, "÷": 2, "+": 1, "-": 1, "−": 1}
    out, ops = [], []
    for t in toks:
        if t in prec:
            while ops and ops[-1] in prec and prec[ops[-1]] >= prec[t]:
                out.append(ops.pop())
            ops.append(t)
        elif t == "(":
            ops.append(t)
        elif t == ")":
            while ops[-1] != "(":
                out.append(ops.pop())
            ops.pop()
        else:
            out.append(num(t))
    while ops:
        out.append(ops.pop())
    st = []
    for t in out:
        if isinstance(t, Fraction):
            st.append(t); continue
        b, a = st.pop(), st.pop()
        st.append(a * b if t == "×" else a / b if t == "÷" else a + b if t == "+" else a - b)
    if len(st) != 1:
        raise ValueError(f"bad expression '{expr}'")
    return st[0]

def check_chain(where, line):
    """Every part of 'a = b = c' must be equal."""
    parts = [p for p in line.split("=")]
    try:
        vals = [evaluate(p) for p in parts]
    except Exception as e:
        bad(where, f"cannot check maths '{line}': {e}")
        return
    if any(v != vals[0] for v in vals):
        bad(where, f"maths is WRONG: '{line}' -> {[str(v) for v in vals]}")

def simplest(where, s):
    """Final answers: whole number, proper fraction in lowest terms, or mixed number in lowest terms."""
    if re.fullmatch(r"\d{1,3}(?:,\d{3})*\.\d+|\d+\.\d+", s):
        if s.endswith("0"): bad(where, f"decimal answer '{s}' has a trailing zero")
        return
    m = re.fullmatch(r"(\d{1,3}(?:,\d{3})+|\d+)(?: (\d+)/(\d+))?|(\d+)/(\d+)", s)
    if not m:
        bad(where, f"answer '{s}' is not a whole number, fraction or mixed number"); return
    if m.group(4):
        n, d = int(m.group(4)), int(m.group(5))
        if n >= d: bad(where, f"answer '{s}' should be a mixed number or whole number")
        if Fraction(n, d).denominator != d: bad(where, f"answer '{s}' is not simplified")
    elif m.group(2):
        n, d = int(m.group(2)), int(m.group(3))
        if n >= d or Fraction(n, d).denominator != d: bad(where, f"answer '{s}' is not simplified")

def check_guided(where, a):
    for i, it in enumerate(a["items"]):
        w = f"{where} item {i+1}"
        for s in it.get("steps", []):
            for line in ([] if s.get("math") is None else ([s["math"]] if isinstance(s["math"], str) else s["math"])):
                check_chain(w, line)
        ans = it.get("answer", "")
        if not ans:
            bad(w, "missing final answer")
        if not it.get("why"):
            bad(w, "missing WHY line")
        c = it.get("check")
        if c:
            try:
                v = evaluate(c["value"])
                if evaluate(c["expr"]) != v:
                    bad(w, f"answer WRONG: {c['expr']} is {evaluate(c['expr'])}, not {c['value']}")
            except Exception as e:
                bad(w, f"cannot check: {e}")
            # Equations: the answer may be written in final form "letter = number", e.g. "k = 7".
            ans = re.sub(r"^[a-zA-Z] = ", "", ans)
            if not ans.startswith(c["value"]):
                bad(w, f"shown answer '{ans}' does not match checked value '{c['value']}'")
            simplest(w, c["value"])
            unit = ans[len(c["value"]):].strip()
            if re.search(r"[a-zA-Z]", it["q"]) and not unit and not it.get("noUnit"):
                bad(w, "word problem answer needs a unit")
        elif re.search(r"\d", it["q"]):
            bad(w, "maths item has no 'check' block, so it cannot be verified")

# ---------- quizzes ----------
def check_mcq(where, qs, need_why=True):
    for i, q in enumerate(qs):
        w = f"{where} Q{i+1}"
        opts = q.get("options", [])
        if not (2 <= len(opts) <= 4): bad(w, "needs 2 to 4 options")
        if len(set(opts)) != len(opts): bad(w, "two options are the same")
        if not isinstance(q.get("answer"), int) or not (0 <= q["answer"] < len(opts)): bad(w, "answer index is wrong")
        if need_why and not q.get("why"): bad(w, "missing WHY explanation")
        ww = q.get("wrong")
        if ww and isinstance(q.get("answer"), int) and 0 <= q["answer"] < len(opts):
            right = opts[q["answer"]]
            if right in ww: bad(w, "the RIGHT answer has a 'wrong' reason")
            for o in opts:
                if o != right and o not in ww: bad(w, f"wrong option '{o}' has no reason")
            for k in ww:
                if k not in opts: bad(w, f"reason given for '{k}', which is not an option")
        elif need_why and len(opts) > 1:
            bad(w, "no 'wrong' reasons: every wrong option needs a reason")
        # sums written inside reasons must be right, e.g. "180 − 70 − 40 = 70"
        texts = [q.get("why")] + list((ww or {}).values())
        for t in texts:
            for lang in ("en", "zh"):
                txt = t.get(lang, "") if isinstance(t, dict) else (t or "") if lang == "en" else ""
                for m in SUM_RE.finditer(txt):
                    seg = m.group(0).strip(" .,")
                    if re.match(r"\s*(remainder|r\b|余)", txt[m.end():]): continue
                    if re.match(r"[A-Za-z²³]", txt[m.end():m.end() + 1]) or (m.start() and re.match(r"[A-Za-z]", txt[m.start() - 1])): continue
                    if seg.count("(") != seg.count(")"): continue
                    try:
                        vals = [evaluate(x) for x in seg.split("=")]
                    except Exception:
                        continue
                    if len(set(vals)) > 1: bad(w, f"sum in the reason is wrong: {seg}")
            # Chinese must keep the same numbers as the English
            if isinstance(t, dict) and t.get("zh") and t.get("en"):
                ne = sorted(re.findall(r"\d+(?:\.\d+)?", t["en"].replace(",", "")))
                zh_n = re.sub(r"第([一二三四五])幕", lambda m: "第" + str("一二三四五".index(m.group(1)) + 1) + "幕", t["zh"])
                nz = sorted(re.findall(r"\d+(?:\.\d+)?", zh_n.replace(",", "")))
                if set(ne) - set(nz): NUMWARN.append(f"{w}: Chinese is missing number(s) {sorted(set(ne) - set(nz))}")

SUM_RE = re.compile(r"(?<![\w/])\d[\d\s/×÷+\-−().,]*[×÷+\-−][\d\s/×÷+\-−().,]*=\s*[\d\s/×÷+\-−().,]*\d(?:\s*=\s*[\d\s/×÷+\-−().,]*\d)*")
NUMWARN = []

# ---------- spelling ----------
def check_spelling(where, student, week, a):
    src = ROOT / "checks" / "lists" / student / f"{week}-{a['id']}.txt"
    if not src.exists():
        src = ROOT / "checks" / "lists" / student / f"{week}.txt"
    words = [w["word"] for w in a["words"]]
    if not src.exists():
        bad(where, f"no source list at {src.relative_to(ROOT)}. Run extract_spelling_list.py first.")
        return
    source = [l.strip() for l in src.read_text().splitlines() if l.strip()]
    if words != source:
        missing = [w for w in source if w not in words]
        extra = [w for w in words if w not in source]
        bad(where, f"spelling list does not match school list. Missing: {missing} Extra or misspelt: {extra}")
    for w in a["words"]:
        if w.get("sentence") and not re.search(r"\b" + re.escape(w["word"]) + r"\b", w["sentence"], re.I):
            bad(where, f"sentence for '{w['word']}' does not contain the word")

# ---------- bilingual ----------
def check_zh(where, obj):
    for p, s in walk_strings(obj):
        pass
    def visit(o, p):
        if isinstance(o, dict):
            if "en" in o and isinstance(o["en"], str) and ("zh" not in o or not o["zh"]):
                if not p.endswith("groups") and "steps" not in p:
                    bad(where + p, "Chinese (zh) is missing")
            for k, v in o.items():
                visit(v, f"{p}.{k}")
        elif isinstance(o, list):
            for i, v in enumerate(o):
                visit(v, f"{p}[{i}]")
    visit(obj, "")

# ---------- run ----------
for student_dir in sorted(p for p in DATA.iterdir() if p.is_dir()):
    sid = student_dir.name
    st = json.loads((student_dir / "student.json").read_text())
    for f in sorted(student_dir.glob("*.json")):
        try:
            d = json.loads(f.read_text())
        except Exception as e:
            bad(str(f), f"JSON error: {e}"); continue
        for p, s in walk_strings(d):
            text_rules(f"{f.relative_to(ROOT)}{p}", s)
        if f.name == "school.json":
            if st.get("bilingual"): check_zh(str(f.relative_to(ROOT)), d)
            for sh in d.get("sheets", []):
                if sh.get("math"): check_guided(f"{f.relative_to(ROOT)} [{sh['id']}]", sh)
            continue
        if f.name == "mainbook.json":
            if st.get("bilingual"): check_zh(str(f.relative_to(ROOT)), d)
            continue
        if f.name == "ask.json":   # Ask your teacher (16 Dec 2026): sections of items, each EN + ZH
            for sc in d.get("sections", []):
                if not (sc.get("en") and sc.get("zh")): bad(str(f.relative_to(ROOT)), f"section {sc.get('id')} needs en and zh")
                for it in sc.get("items", []):
                    for k in ("title", "say"):
                        if not (it.get(k, {}).get("en") and it.get(k, {}).get("zh")): bad(str(f.relative_to(ROOT)), f"item {it.get('id')} {k} needs en and zh")
            continue
        if f.name == "library.json":
            continue   # checked further down (files exist, dated, bilingual titles)
        if f.name == "drawdays.json":   # drawing of the day (9 Dec 2026): dated prompts, EN + ZH, sample pictures exist
            for day, v in d.items():
                w0 = f"{f.relative_to(ROOT)} [{day}]"
                if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day): bad(w0, "key must be a date")
                for k in ("title", "q"):
                    if not (v.get(k, {}).get("en") and v.get(k, {}).get("zh")): bad(w0, f"{k} needs en and zh")
                    else: text_rules(w0, v[k]["en"])
                if v.get("sample") and not (ROOT / "site" / "assets" / "img" / v["sample"]).exists(): bad(w0, "sample picture missing")
            continue
        if f.name == "songs.json":   # Issie's daily songs (9 Dec 2026): lines match the tune, EN + ZH, each on a homework day
            w0 = str(f.relative_to(ROOT)); tunes = d.get("tunes", {})
            days = {}
            for wf in student_dir.glob("20*.json"):
                for dd in json.loads(wf.read_text(encoding="utf-8")).get("days", []): days[dd["date"]] = dd
            for k, t in tunes.items():
                for ln in t["lines"]:
                    for tok in ln["notes"].split():
                        if not re.fullmatch(r"[A-G][#b]?\d(:\d+(\.\d+)?)?", tok): bad(f"{w0} [{k}]", f"bad note {tok}")
            for sg in d.get("songs", []):
                w1 = f"{w0} [{sg.get('date')}]"
                if sg.get("tune") not in tunes: bad(w1, "unknown tune"); continue
                dd = days.get(sg["date"])
                if sg.get("extra"): pass   # optional holiday song, not tied to a homework day
                elif not dd or dd.get("kind") != "homework": bad(w1, "not a homework day")
                elif not all(c in dd.get("book", []) for c in sg.get("book", "").split()): bad(w1, f"book {sg.get('book')} is not that day's chapter")
                if not (sg["title"].get("en") and sg["title"].get("zh")): bad(w1, "title needs en and zh")
                for v in sg["verses"]:
                    if len(v) != len(tunes[sg["tune"]]["lines"]): bad(w1, "verse has the wrong number of lines for the tune")
                    for ln in v:
                        if not (ln.get("en") and ln.get("zh")): bad(w1, "line needs en and zh")
                        else: text_rules(w1, ln["en"])
            continue
        if f.name == "party.json":   # last class party (party.js, 17 Dec 2026): games, drawing contest, holiday fun. EN + ZH everywhere
            w0 = str(f.relative_to(ROOT))
            for i, q in enumerate(d.get("quiz", [])):
                if not (q.get("q") and q.get("qzh")): bad(f"{w0} quiz {i+1}", "needs q and qzh")
                if len(q.get("options", [])) != len(q.get("ozh", [])): bad(f"{w0} quiz {i+1}", "options and ozh differ in length")
                if not (0 <= q.get("answer", -1) < len(q.get("options", []))): bad(f"{w0} quiz {i+1}", "answer index out of range")
                if not (q.get("why", {}).get("en") and q.get("why", {}).get("zh")): bad(f"{w0} quiz {i+1}", "why needs en and zh")
                for s_ in [q.get("q", "")] + q.get("options", []) + [q.get("why", {}).get("en", "")]: text_rules(f"{w0} quiz {i+1}", s_)
            for k in ("wheel", "prompts", "twists", "categories", "bingo"):
                for i, it in enumerate(d.get(k, [])):
                    if not (it.get("en") and it.get("zh")): bad(f"{w0} {k} {i+1}", "needs en and zh")
                    else: text_rules(f"{w0} {k} {i+1}", it["en"])
            for it in d.get("holiday", []):
                for k in ("title", "text"):
                    if not (it.get(k, {}).get("en") and it.get(k, {}).get("zh")): bad(f"{w0} holiday {it.get('id')}", f"{k} needs en and zh")
                    else: text_rules(f"{w0} holiday {it.get('id')}", it[k]["en"])
            for i, m in enumerate(d.get("memory", [])):
                if len(m) != 3 or not all(m): bad(f"{w0} memory {i+1}", "needs picture, English word and Chinese word")
            continue
        if f.name == "midterm-maths.json":
            w0 = str(f.relative_to(ROOT))
            if st.get("bilingual"): check_zh(w0, d)
            tps = d.get("topics", [])
            chs = [t.get("chapter") for t in tps]
            if (chs.count(7), chs.count(8), chs.count(9)) != (7, 8, 5): bad(w0, f"needs 7/8/5 topics in Ch 7/8/9, has {chs.count(7)}/{chs.count(8)}/{chs.count(9)}")
            if len({t["id"] for t in tps}) != len(tps) or len({t["lesson"] for t in tps}) != len(tps): bad(w0, "duplicate topic id or lesson")
            for t in tps:
                for k in ("lesson", "school", "title", "page", "goal", "example", "guided", "bank"):
                    if not t.get(k): bad(f"{w0} [{t.get('id')}]", f"missing {k}")
                if len(t.get("bank", [])) < 6: bad(f"{w0} [{t['id']}]", "fewer than 6 questions")
                if t.get("img") and not (ROOT / "site" / "assets" / "img" / t["img"]).exists(): bad(f"{w0} [{t['id']}]", "picture missing")
                check_mcq(f"{w0} [{t['id']}]", t.get("bank", []) + [t["guided"]])
                for qq in t.get("bank", []):
                    for s_ in [qq["q"]] + qq["options"]: text_rules(f"{w0} [{qq['id']}]", s_)
            continue
        if f.name == "words.json":   # Word Rain, the falling-word game (31 Dec 2026): [English, Chinese, optional group]
            for pk in d.get("packs", []):
                w0 = f"{f.parent.name}/words.json {pk.get('id')}"
                if not pk.get("en") or not pk.get("zh"): bad(w0, "needs en and zh")
                ws = pk.get("words", [])
                if len(ws) < 8: bad(w0, "fewer than 8 words")
                for k in (0, 1):
                    if len({w[k].lower() for w in ws}) != len(ws): bad(w0, "a word is there twice")
            continue
        if f.name == "games.json":
            units = d.get("units", [])
            ids = set()
            for unit in units:
                uid = unit.get("id")
                if not uid or uid in ids: bad(str(f), "missing or repeated arcade unit ID")
                ids.add(uid)
                for q in unit.get("items", []):
                    opts = q.get("o", [])
                    if not q.get("q") or not q.get("w") or len(opts) < 2 or len(set(map(str, opts))) != len(opts):
                        bad(str(f), f"arcade unit {uid}: invalid question, options or explanation")
            if not units: bad(str(f), "arcade question bank is empty")
            continue
        if f.name == "student.json":
            for wk in d.get("weeks", []):
                if not (student_dir / f"{wk}.json").exists():
                    bad(str(f.relative_to(ROOT)), f"week {wk} listed but file missing")
            continue
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}\.json", f.name):
            bad(str(f), "week file must be named by the Monday date, like 2026-11-23.json")
        else:
            import datetime
            if datetime.date.fromisoformat(f.stem).weekday() != 0:
                bad(str(f), "week file date is not a Monday")
            if f.stem not in st.get("weeks", []):
                bad(str(f), "this week is not listed in student.json")
        if st.get("bilingual"):
            check_zh(str(f.relative_to(ROOT)), d)
        ids = set()
        for a in d.get("activities", []):
            where = f"{f.relative_to(ROOT)} [{a.get('id')}]"
            if a["id"] in ids: bad(where, "duplicate activity id")
            ids.add(a["id"])
            t = a["type"]
            if not a.get("canNow"):
                bad(where, 'missing the "I can now..." line (canNow)')
            shown = len(a.get("questions") or a.get("items") or [])
            if t == "quiz" and a.get("count"):
                shown = min(shown, a["count"])
            cap = 30 if t == "sentences" else 25 if (t == "hwquiz" or (t == "quiz" and a.get("timed") is False)) else 10
            if t == "hwquiz" and a.get("classQuiz"): cap = 35   # big class quiz after the modules (Lawrence, 9 Dec 2026): 25, 30 or 35
            if t == "hwquiz" and a.get("dayQuiz"): cap = 70   # 17 Dec 2026: every module question of the day (10 each) + 5 new ones
            if shown > cap:
                bad(where, f"{shown} questions shown. Keep it to {cap} or fewer (split it, or set count). Untimed quizzes may have 25.")
            if t == "spelling": check_spelling(where, sid, f.stem, a)
            elif t == "quiz": check_mcq(where, a["questions"])
            elif t == "reading": check_mcq(where, a["questions"])
            elif t == "guided": check_guided(where, a)
            elif t == "match":
                if len({p["a"] for p in a["pairs"]}) != len(a["pairs"]): bad(where, "duplicate match terms")
            elif t == "flashcards":
                if st.get("bilingual") and any(not c.get("zh") for c in a["cards"]): bad(where, "flashcard missing Chinese on the back")
            elif t == "lesson":
                if not a.get("slides"): bad(where, "lesson has no slides")
            elif t == "fillblank":
                bank = {w.lower() for w in a.get("bank", [])}
                for i, it in enumerate(a.get("items", [])):
                    if it["text"].count("___") != 1: bad(where, f"item {i+1} needs exactly one ___ blank")
                    if it["answer"].lower() not in bank: bad(where, f"item {i+1} answer '{it['answer']}' is not in the word bank")
        # workbook days and homework reviews must point at real activities and be complete
        for day in d.get("days", []):
            for aid in day.get("activities", []):
                if aid not in ids: bad(f"{f.relative_to(ROOT)} day {day.get('date')}", f"activity '{aid}' does not exist")
        for r in d.get("reviews", []):
            rw = f"{f.relative_to(ROOT)} review {r.get('id')}"
            for aid in r.get("practice", []):
                if aid not in ids: bad(rw, f"practice activity '{aid}' does not exist")
            for pg in r.get("pages", []):
                for it in pg.get("items", []):
                    w2 = f"{rw} {it.get('n')}"
                    if not it.get("q") or not it.get("right"): bad(w2, "needs a question and the right answer")

# every HTML page must have noindex; no em dashes in site code text
for html in SITE.rglob("*.html"):
    s = html.read_text()
    if 'name="robots" content="noindex' not in s:
        bad(str(html.relative_to(ROOT)), "missing <meta name=\"robots\" content=\"noindex\">")
for f in list(SITE.rglob("*.html")) + list(SITE.rglob("*.js")):
    s = f.read_text()
    if "—" in s:
        bad(str(f.relative_to(ROOT)), "em dash found")
    for n in PRIVATE:
        if re.search(r"\b" + re.escape(n) + r"\b", s):
            bad(str(f.relative_to(ROOT)), f'private word "{n}" found')

# Library: every listed file must exist, be small enough for phones, and not be a photo/scan of a school page.
for lib in DATA.glob("*/library.json"):
    import json as _j
    for e in _j.loads(lib.read_text()).get("files", []):
        p = SITE / e["file"]
        where = str(lib.relative_to(ROOT))
        if not p.exists():
            bad(where, f'library file missing: {e["file"]}')
        elif p.stat().st_size > 15 * 1024 * 1024:
            bad(where, f'library file over 15 MB: {e["file"]}')
        if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".heic"):
            bad(where, f'photos of school pages are not allowed in the library: {e["file"]}')
        if not e.get("date") or not (e.get("title") or {}).get("zh"):
            bad(where, "every library file needs a date and an English and Chinese title")

if NUMWARN:
    print(f"NOTE: {len(NUMWARN)} reason(s) where the Chinese lacks a number from the English (please look):")
    for x in NUMWARN[:40]: print("  -", x)
if problems:
    print(f"FAIL: {len(problems)} problem(s)")
    for p in problems:
        print(" -", p)
    sys.exit(1)
print("PASS: all checks OK")
