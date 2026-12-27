"""Spread the right answers across A, B, C, D (Lawrence, 25 Dec 2026).
Many homework quizzes had every right answer as option A, so a child could pass by always tapping the first button.

Run: python3 tools/spread_answers.py [--dry] [--report]
  * Every multiple-choice question in a "hwquiz" or "quiz" activity used on a day from FROM onward
    (Daisy, Lyra, Issie) gets its options re-ordered. "answer" is moved to the new place of the same option.
  * "wrong" and "ozh" are keyed by the option TEXT, so they stay right. Nothing else depends on the order.
  * Options with a natural order or that point at each other stay as they are:
    True/False, Yes/No, "Both", "Neither", "None of these", "All of the above", "A and B", first/second/third,
    and single letters (A, B, C). Every rule looks at the option words only, never at their current order,
    so a second run can never treat a shuffled question differently.
  * Stable: the order comes from a hash of the activity id and the question text, starting from the options in
    A to Z order, so running it again gives exactly the same file. A day quiz copy of a module question gets a
    different order from the module quiz.
  * tools/build_quizzes.py calls spread() too, so rebuilding the quizzes keeps the answers spread.
  * Actual writes are future dates only. Append-protected banks never have their existing answer indexes changed.
"""
import json, glob, os, sys, re, hashlib, random, collections
from datetime import datetime, timezone, timedelta

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
FROM = '2026-12-25'
STUDENTS = ['daisy', 'lyra', 'issie']
TYPES = ('hwquiz', 'quiz')

ORD = re.compile(r'^(first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\b', re.I)
POINTS = re.compile(r'^(both|neither|none|all of|all the|all three|all four|all are|any of|not given|only if)\b', re.I)
LETTERS = re.compile(r'^([a-d]|[a-d] and [a-d]|[a-d], [a-d] and [a-d])$', re.I)


def qkey(q): return re.sub(r'\W+', ' ', str(q.get('q', ''))).strip().lower()


def fixed(q):
    """True when the options must keep their order (or the question is not a normal multiple-choice one)."""
    ops = q.get('options')
    if not isinstance(ops, list) or len(ops) < 2 or not isinstance(q.get('answer'), int) or not 0 <= q['answer'] < len(ops):
        return True
    if any(not isinstance(o, str) for o in ops) or len(set(ops)) != len(ops):
        return True
    low = [o.strip().lower().rstrip('.!?') for o in ops]
    if set(low) <= {'true', 'false', 'not given'} or set(low) <= {'yes', 'no', 'not sure', 'maybe'}:
        return True
    if all(re.match(r'(yes|no)\b', o) for o in low):
        return True
    if any(POINTS.match(o) or LETTERS.match(o) for o in low):
        return True
    ords = [ORD.match(o).group(1) for o in low if ORD.match(o)]
    if len(ords) >= 2 and len(set(ords)) == len(ords):          # first, second, third ... (each once)
        return True
    return False


def _rng(sid, q):
    h = hashlib.sha256((sid + '|' + str(q.get('q', ''))).encode('utf-8')).hexdigest()
    return random.Random(int(h[:16], 16))


def spread(questions, sid, avoid=None):
    """Re-order the options of every question in one quiz, in place. sid = the activity id (the seed).
    avoid = {qkey: [options in order]} that a question should NOT copy (its order in the module quiz)."""
    counts = collections.Counter()
    for q in questions:
        if fixed(q):
            if isinstance(q.get('answer'), int): counts[q['answer']] += 1
            continue
        ops, right = q['options'], q['options'][q['answer']]
        n = len(ops)
        rng = _rng(sid, q)
        others = sorted(o for o in ops if o != right)
        rng.shuffle(others)
        cand = list(range(n)); rng.shuffle(cand)
        cand.sort(key=lambda p: counts[p])          # least-used position first; ties broken by the hash
        bad = (avoid or {}).get(qkey(q))
        pick = None
        for p in cand:
            for oth in ([others] + ([others[1:] + others[:1]] if len(others) >= 2 else [])):
                arr = oth[:p] + [right] + oth[p:]
                if arr != bad:
                    pick = (arr, p); break
            if pick: break
        if not pick:
            pick = (others[:cand[0]] + [right] + others[cand[0]:], cand[0])
        q['options'], q['answer'] = pick
        counts[pick[1]] += 1
    return questions


def module_orders(acts, day):
    """{qkey: options} for every question in the module quizzes of one day (used as 'avoid' for its day quiz)."""
    out = {}
    for m in day.get('modules') or []:
        a = acts.get(m.get('quiz'))
        if a:
            for q in a.get('questions', []):
                out.setdefault(qkey(q), list(q.get('options') or []))
    return out


def act_dates(w):
    """activity id -> (first date it is used, the day that uses it)"""
    out = {}
    for d in (w.get('days') or []) + (w.get('parked') or []):
        ids = list(d.get('activities') or []) + [m.get('quiz') for m in d.get('modules') or [] if m.get('quiz')]
        for i in ids:
            if i not in out or d['date'] < out[i][0]: out[i] = (d['date'], d)
    return out


def date_of(a, dates):
    if a['id'] in dates: return dates[a['id']][0]
    m = re.search(r'(20\d{2})(\d{2})(\d{2})', a['id'])
    return f'{m[1]}-{m[2]}-{m[3]}' if m else None


def why_check(q):
    """'ok' when the why names the right option, 'other' when it names only a wrong one, '' when it names none."""
    why = (q.get('why') or {}).get('en', '') if isinstance(q.get('why'), dict) else str(q.get('why') or '')
    w = why.lower()
    def named(o):
        o = str(o).lower().strip().rstrip('.')
        if len(o) < 2: return False
        return re.search(r'(?<![a-z0-9])' + re.escape(o) + r'(?![a-z0-9])', w) is not None
    right = q['options'][q['answer']]
    if named(right): return 'ok'
    if any(named(o) for j, o in enumerate(q['options']) if j != q['answer'] and len(str(o)) > 3): return 'other'
    return ''


def run(dry=False, report=False):
    today = datetime.now(timezone(timedelta(hours=7))).date().isoformat()
    before, after = collections.Counter(), collections.Counter()
    lines, whys, moved, fixed_n, total = [], collections.Counter(), 0, 0, 0
    flagged = []
    for st in STUDENTS:
        for f in sorted(glob.glob(os.path.join(ROOT, st, '20*.json'))):
            raw = open(f).read(); w = json.loads(raw)
            acts = {a['id']: a for a in (w.get('activities') or []) + (w.get('parkedActivities') or []) if isinstance(a, dict) and 'id' in a}
            dates = act_dates(w)
            todo = [a for a in acts.values() if a.get('type') in TYPES and a.get('questions') and not a.get('priorQuestionCount') and (date_of(a, dates) or '') >= FROM and (dry or (date_of(a, dates) or '') > today)]
            todo.sort(key=lambda a: bool(a.get('dayQuiz')))          # module quizzes first, then the day quizzes copy from them
            for a in todo:
                qs = a['questions']
                old = [q['options'][q['answer']] if isinstance(q.get('options'), list) and isinstance(q.get('answer'), int) and 0 <= q['answer'] < len(q['options']) else None for q in qs]
                b = collections.Counter(q.get('answer') for q in qs)
                avoid = module_orders(acts, dates[a['id']][1]) if a.get('dayQuiz') and a['id'] in dates else None
                spread(qs, a['id'], avoid)
                c = collections.Counter(q.get('answer') for q in qs)
                for q, o in zip(qs, old):
                    total += 1
                    if fixed(q): fixed_n += 1
                    if o is not None and q['options'][q['answer']] != o:
                        raise SystemExit(f'answer text changed in {st} {a["id"]}: {q.get("q")}')
                    r = why_check(q); whys[r or 'none'] += 1
                    if r == 'other': flagged.append(f'{st} {a["id"]}: {str(q.get("q"))[:70]}')
                before.update(b); after.update(c)
                fmt = lambda k: ' '.join(f'{"ABCD"[p] if isinstance(p, int) and p < 4 else p}:{k[p]}' for p in sorted(k, key=str))
                lines.append(f'{st:5} {a["id"]:22} {"day " if a.get("dayQuiz") else "    "}{len(qs):3}q  before {fmt(b):24} after {fmt(c)}')
            out = json.dumps(w, ensure_ascii=False, indent=1)
            if out != raw and not dry:
                moved += 1; open(f, 'w').write(out)
    if report:
        print('\n'.join(lines))
    L = lambda k: ', '.join(f'{"ABCD"[p]}: {k[p]}' for p in sorted(k) if isinstance(p, int))
    print(f'{len(lines)} quizzes, {total} questions ({fixed_n} kept in their natural order). Files written: {moved}{" (dry run)" if dry else ""}')
    print('Right answer position BEFORE:', L(before))
    print('Right answer position AFTER: ', L(after))
    print('Why check: names the right option', whys['ok'], '| names no option', whys['none'], '| names only a wrong option', whys['other'])
    for x in flagged: print('  CHECK why:', x)


if __name__ == '__main__':
    run('--dry' in sys.argv, '--report' in sys.argv)
