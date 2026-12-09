"""Homework rules check (Lawrence, 9 Dec 2026). Run: python3 checks/homework_rules.py [student ...]
Fails (exit 1) when, from today on:
 1. a full Mon-Sun week has fewer than 3 science or 2 maths homework days
    (a student with no science chapters needs 3 homework days in her other subjects instead);
 2. a chapter code is in two homework / review days less than 15 days apart (no repeats within 14 days);
 4. a homework quiz has fewer than 10 questions.
Rule 3 (do not go back to what a review just covered) is checked by rule 2: review days count as history.
Days before today are history only (never failed), so finished work and its scores stay as they are."""
import json, glob, os, sys, datetime as dt, re
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
TODAY = dt.date.today().isoformat()
def D(s): return dt.date.fromisoformat(s)
# Start date per student: days before it count only as history, and a week that starts before it is skipped for rule 1.
# test week (Daisy maths/grammar tests 10-11 Dec, Issie midterms 8-10 Dec): left as it was on purpose
START = {'daisy': '2026-12-15', 'issie': '2026-12-11'}
def check(st):
    first = max(TODAY, START.get(st, TODAY))
    stu = json.load(open(os.path.join(ROOT, st, 'student.json')))
    mb = json.load(open(os.path.join(ROOT, st, 'mainbook.json')))
    part = {c['code']: c['part'] for c in mb['chapters']}
    subj = {}
    for s in stu.get('subjects', []):
        for p in (s.get('parts') or [s['id']]): subj[p] = s['id']
    def sub(code):
        p = part.get(code, re.sub(r'\d+$', '', code))
        return subj.get(p, p)
    has_sci = any(sub(c) in ('science', 'S') for c in part)
    MATHS = {'maths', 'M'}; SCI = {'science', 'S'}
    days = []
    for f in sorted(glob.glob(os.path.join(ROOT, st, '20*.json'))):
        d = json.load(open(f)); A = {a['id']: a for a in d.get('activities', [])}
        for x in d.get('days', []):
            hw = x.get('kind') == 'homework'
            rev = 'review' in x['title']['en'].lower() and x['date'] < TODAY
            if hw or rev:
                sizes = [(a, len(A[a].get('questions', []))) for a in x['activities'] if a in A and A[a]['type'] in ('hwquiz', 'quiz')]
                days.append({'date': x['date'], 'hw': hw, 'book': x.get('book') or [], 'sizes': sizes})
    days.sort(key=lambda x: x['date'])
    errs = []
    # rule 2 + 4
    for i, x in enumerate(days):
        if x['date'] < first or not x['hw']: continue
        for c in x['book']:
            for y in days[:i]:
                if c in y['book'] and (D(x['date']) - D(y['date'])).days <= 14:
                    errs.append(f"rule 2: {c} on {x['date']} again after {y['date']}"); break
        for a, n in x['sizes']:
            if n < 10: errs.append(f"rule 4: {x['date']} {a} has {n} questions")
        if not x['sizes']: errs.append(f"rule 4: {x['date']} has no homework quiz")
    # rule 1
    hwd = [x for x in days if x['hw']]
    if hwd:
        last = max(x['date'] for x in hwd)
        mon = D(TODAY) - dt.timedelta(days=D(TODAY).weekday())
        while mon.isoformat() < START.get(st, ''): mon += dt.timedelta(days=7)   # skip weeks that start before the start date
        while (mon + dt.timedelta(days=6)).isoformat() <= last:
            wk = [x for x in hwd if mon <= D(x['date']) <= mon + dt.timedelta(days=6)]
            subs = [{sub(c) for c in x['book']} for x in wk]
            nm = sum(1 for s in subs if s & MATHS)
            ns = sum(1 for s in subs if s & SCI)
            no = sum(1 for s in subs if s - MATHS - SCI)
            if nm < 2: errs.append(f"rule 1: week {mon} has {nm} maths homework (needs 2)")
            if has_sci and ns < 3: errs.append(f"rule 1: week {mon} has {ns} science homework (needs 3)")
            if not has_sci and no < 3: errs.append(f"rule 1: week {mon} has {no} homework in other subjects (needs 3, no science book)")
            mon += dt.timedelta(days=7)
    return errs
students = sys.argv[1:] or ['lyra', 'daisy', 'issie']
bad = 0
for st in students:
    e = check(st)
    print(f"{st}: {'PASS' if not e else 'FAIL (' + str(len(e)) + ')'}")
    for x in e[:40]: print('   ', x)
    bad += len(e)
sys.exit(1 if bad else 0)
