"""Module rules check (Lawrence, 9 Dec 2026, replaces the 10-question homework rules). Run: python3 checks/homework_rules.py [student ...]
From each student's start date to the end of the module plan, fails (exit 1) when:
 1. a class day does not have the right modules for the student's split
    (Daisy 2 maths + 2 science + 2 English; Issie 3 science + 2 maths + 1 social;
     Lyra 3 science + 2 maths + 1 history + 1 geography, history = geography until history is added);
 2. a module is under 10 or over 15 minutes, or its quiz does not have exactly 5 questions;
 3. a class day's big quiz is not 25, 30 or 35 questions;
 4. a homework (holiday) day is not exactly 1 module + its 5-question quiz, or is over 30 minutes;
 5. the same module pages come twice in one Mon-Sun week (classes and homework together): no repeats in a week, never;
 6. a day between the start and the end is missing (every day has work);
 7. NEVER REPEAT (Lawrence, 10 Dec 2026): a module page that was already on ANY earlier day (old days included) comes back.
    Checked from the start date up to NOREPEAT_UNTIL, which moves forward as each batch of new chapters is written.
Holidays (Lawrence, 10 Dec 2026): LIGHT days for Daisy and Lyra = 1 module of at most 3 pages + a 3-question quiz, 10 minutes or less
(the drawing of the day stays). Issie's REST days (her family break 18 Dec to 3 Jan) have no work at all.
Days before the start date are history only, so finished work and its scores stay as they are."""
import json, glob, os, sys, re, collections, datetime as dt
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
def D(s): return dt.date.fromisoformat(s)
# Start date per student. Before it: Daisy tests 10-11 Dec and school catch-up 12-14 Dec, Issie midterms to 10 Dec,
# Lyra last class 9 Dec. Those days are left as they were on purpose.
START = {'daisy': '2026-12-10', 'issie': '2026-12-11', 'lyra': '2026-12-10'}
# End of the module plan (holiday + first week back). Lyra's days after this are still in the older format.
END = {'daisy': '2027-01-10', 'issie': '2027-01-10', 'lyra': '2027-01-10'}
SPLIT = {'daisy': {'Maths': 2, 'Science': 2, 'English': 2},
         'issie': {'Science': 3, 'Maths': 2, 'Social Studies': 1},
         'lyra': {'Science': 3, 'Maths': 2, 'Geography': 2}}   # 1 history + 1 geography; history = geography until added
LIGHT = {'lyra': ('2026-12-11', '2027-01-02'), 'daisy': ('2026-12-19', '2027-01-02')}
REST = {'issie': ('2026-12-18', '2027-01-03')}
# Rule 7 is checked up to this date (batches of brand-new chapters, nearest days first).
NOREPEAT_UNTIL = {'daisy': '2027-01-10', 'issie': '2027-01-10', 'lyra': '2027-01-03'}
def pages_of(day, pages):
    items = [it for m in day['modules'] for it in m['book']] if day.get('modules') else (day.get('book') or [])
    out = []
    for it in items:
        mm = re.match(r'(\w+):(\d+)-(\d+)$', it); code = mm[1] if mm else it
        out += [(code, p) for p in (range(int(mm[2]), int(mm[3]) + 1) if mm else range(1, pages.get(code, 0) + 1))]
    return out
def norepeat(st, pages):
    if st not in NOREPEAT_UNTIL: return []
    errs, first = [], {}
    alld = sorted((x for f in glob.glob(os.path.join(ROOT, st, '20*.json')) for x in json.load(open(f)).get('days', [])), key=lambda x: x['date'])
    for x in alld:
        for k in pages_of(x, pages):
            if k in first and first[k] != x['date'] and START[st] <= x['date'] <= NOREPEAT_UNTIL[st]:
                errs.append(f"rule 7: {x['date']} repeats {k[0]} page {k[1]} (already on {first[k]})")
            first.setdefault(k, x['date'])
    return errs
def check(st):
    errs = []; first, last = START[st], END[st]
    mb = json.load(open(os.path.join(ROOT, st, 'mainbook.json'))); pages = {c['code']: len(c['slides']) for c in mb['chapters']}
    days = []
    for f in sorted(glob.glob(os.path.join(ROOT, st, '20*.json'))):
        w = json.load(open(f)); A = {a['id']: a for a in w.get('activities', [])}
        for x in w.get('days', []):
            if first <= x['date'] <= last: days.append((x, A))
    days.sort(key=lambda t: t[0]['date'])
    have = {x['date'] for x, A in days}
    d = D(first)
    while d <= D(last):
        rest = st in REST and REST[st][0] <= d.isoformat() <= REST[st][1]
        if rest and d.isoformat() in have: errs.append(f"rest: {d} is in the holiday break but has work")
        if not rest and d.isoformat() not in have: errs.append(f"rule 6: {d} has no work")
        d += dt.timedelta(days=1)
    week = collections.defaultdict(list)
    for x, A in days:
        ds = x['date']; mods = x.get('modules')
        if not mods: errs.append(f"{ds}: not in modules"); continue
        cls = x.get('kind') != 'homework'
        light = st in LIGHT and LIGHT[st][0] <= ds <= LIGHT[st][1]
        if light:
            q = A.get(mods[0]['quiz']) if len(mods) == 1 else None
            if not q or len(q.get('questions', [])) != 3: errs.append(f"light: {ds} needs 1 module with a 3-question quiz")
            if sum(m.get('min', 0) for m in mods) > 10: errs.append(f"light: {ds} is over 10 minutes")
        for m in mods:
            if light: pass
            elif not 10 <= m.get('min', 0) <= 15: errs.append(f"rule 2: {ds} {'+'.join(m['book'])} is {m.get('min')} min")
            q = A.get(m['quiz'])
            if light: pass
            elif not q or len(q.get('questions', [])) != 5: errs.append(f"rule 2: {ds} {m['quiz']} does not have 5 questions")
            npg = 0
            for it in m['book']:
                mm = re.match(r'(\w+):(\d+)-(\d+)$', it)
                code = mm[1] if mm else it
                if code not in pages: errs.append(f"{ds}: {code} is not in the Main Book")
                pg = range(int(mm[2]), int(mm[3]) + 1) if mm else range(1, pages.get(code, 0) + 1)
                mon = (D(ds) - dt.timedelta(days=D(ds).weekday())).isoformat()
                for p in pg: week[(mon, code, p)].append(ds)
                npg += len(pg)
            if light and npg > 3: errs.append(f"light: {ds} has {npg} pages to read (max 3)")
        if cls:
            cnt = collections.Counter(m['subject']['en'].split(':')[0] for m in mods)
            if dict(cnt) != SPLIT[st]: errs.append(f"rule 1: {ds} class has {dict(cnt)}, needs {SPLIT[st]}")
            mq = {m['quiz'] for m in mods}
            big = [A[a] for a in x['activities'] if a in A and A[a].get('classQuiz') and a not in mq]
            if len(big) != 1 or len(big[0]['questions']) not in (25, 30, 35): errs.append(f"rule 3: {ds} big class quiz is not 25, 30 or 35 questions")
        else:
            if len(mods) != 1: errs.append(f"rule 4: {ds} homework has {len(mods)} modules")
            if sum(m.get('min', 0) for m in mods) > 30: errs.append(f"rule 4: {ds} is over 30 minutes")
    errs += norepeat(st, pages)
    for (mon, code, p), ds in sorted(week.items()):
        if len(ds) > 1: errs.append(f"rule 5: {code} page {p} twice in week {mon}: {', '.join(ds)}")
    return errs
students = sys.argv[1:] or ['lyra', 'daisy', 'issie']
bad = 0
for st in students:
    e = check(st)
    print(f"{st}: {'PASS' if not e else 'FAIL (' + str(len(e)) + ')'}")
    for x in e[:40]: print('   ', x)
    bad += len(e)
sys.exit(1 if bad else 0)
