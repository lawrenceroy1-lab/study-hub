"""Lyra from 3 Jan 2027 (Lawrence, 20 Dec): no repeats. Holiday from 10 Dec (last class 9 Dec), so work set 10 Dec on was not done and is planned again. Every chapter she has not had yet is used exactly once, in book order
per subject, subjects interleaved so they move on evenly. Short chapters of the same unit are joined into one module of
about 10 minutes. Class days get 2 modules, homework days 1. Run, then build_quizzes.py. Rerunnable (rebuilds from START)."""
import json, glob, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_quizzes import en_words
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data', 'lyra')
START, DONE_BEFORE = '2027-01-03', '2026-12-10'
SUBJ = [('Maths', '数学', '🧮', r'^M'), ('Science', '科学', '🔬', r'^[CDEF]\d'), ('Geography', '地理', '🗺️', r'^GE')]
WORDS = 450
mb = json.load(open(os.path.join(ROOT, 'mainbook.json'))); chs = {c['code']: c for c in mb['chapters']}
files = sorted(glob.glob(os.path.join(ROOT, '20*.json'))); weeks = [(f, json.load(open(f))) for f in files]
had = set()
for f, w in weeks:
    for d in w.get('days', []):
        if d['date'] < DONE_BEFORE:
            for b in d.get('book', []): had.add(b.split(':')[0])
def unit(c): return re.match(r'[A-Z]+', c)[0]
queues = []
for en, zh, icon, rx in SUBJ:
    q, cur = [], None
    for c in mb['chapters']:
        code = c['code']
        if not re.match(rx, code) or code in had: continue
        wds = en_words(c['slides'])
        if cur and unit(cur[0][-1]) == unit(code) and cur[1] + wds <= WORDS * 1.15: cur[0].append(code); cur[1] += wds
        else:
            if cur: q.append(cur[0])
            cur = [[code], wds]
    if cur: q.append(cur[0])
    queues.append((en, zh, icon, q))
seq, pos = [], [0] * len(queues)
total = sum(len(q[3]) for q in queues)
while len(seq) < total:
    i = min((k for k in range(len(queues)) if pos[k] < len(queues[k][3])), key=lambda k: (pos[k] + 0.5) / len(queues[k][3]))
    seq.append((queues[i], queues[i][3][pos[i]])); pos[i] += 1
k = 0
for f, w in weeks:
    acts = {a['id']: a for a in w.get('activities', [])}; changed = False
    for d in w.get('days', []):
        if d['date'] < START: continue
        old = set(d.get('activities', []))
        cls = d.get('kind') != 'homework'
        n = 2 if cls else 1
        mods, ids = [], []
        for j in range(n):
            if k >= len(seq): break
            (en, zh, icon, _), codes = seq[k]; k += 1
            qid = f"lt-{d['date'].replace('-', '')}-{j + 1}"
            ten = ' + '.join(chs[c]['title']['en'] for c in codes); tzh = '、'.join(chs[c]['title']['zh'] for c in codes)
            a = {'id': qid, 'type': 'hwquiz', 'icon': '📘', 'title': {'en': 'Quiz: ' + ten, 'zh': '小测：' + tzh},
                 'intro': {'en': 'You just read the module pages. Now show what you know. Read every option.', 'zh': '你刚读完这个单元的页面。现在来答题，每个选项都要读。'},
                 'canNow': {'en': 'I can now answer questions on ' + ten + '.', 'zh': '我现在能回答关于' + tzh + '的问题。'}, 'questions': []}
            if qid in acts: w['activities'].remove(acts[qid])
            w['activities'].append(a); acts[qid] = a; ids.append(qid)
            mods.append({'subject': {'en': en + ': ' + ten, 'zh': zh + '：' + tzh}, 'icon': icon, 'book': codes, 'quiz': qid, 'words': True})
        # drop the old homework quizzes of this day (old plan) unless another kept day uses them
        drop = {x for x in old if acts.get(x, {}).get('type') == 'hwquiz'}
        d['activities'] = ids + [x for x in d.get('activities', []) if x not in drop and x not in ids]
        d['modules'] = mods; d['book'] = [c for m in mods for c in m['book']]
        names = []
        for m in mods:
            s = m['subject']['en'].split(':')[0]
            if s not in names: names.append(s)
        zhn = {'Maths': '数学', 'Science': '科学', 'Geography': '地理'}
        d['title'] = {'en': ('Class: ' if cls else '') + (' · '.join(names) or 'Free day'), 'zh': ('上课：' if cls else '') + ('·'.join(zhn[x] for x in names) or '自由日')}
        if not mods: d.pop('modules'); d['kind'] = d.get('kind'); d['message'] = {'en': 'No new work today. Use the time to go back over anything you found hard.', 'zh': '今天没有新内容。用这段时间复习你觉得难的地方。'}
        d.pop('bonusQuiz', None); changed = True
    used = {x for d in w.get('days', []) for x in d.get('activities', [])} | {x for d in w.get('parked', []) for x in d.get('activities', [])}
    w['activities'] = [a for a in w['activities'] if a.get('type') != 'hwquiz' or a['id'] in used]
    if changed: open(f, 'w').write(json.dumps(w, ensure_ascii=False, indent=1))
print(len(seq), 'modules placed;', k, 'used')
for (en, zh, icon, q) in queues: print(en, len(q), q[:6], '...')
# homework days with nothing new are taken off the calendar (parked), so they show as no homework
for f, w in weeks:
    w = json.load(open(f)); free = [d for d in w.get('days', []) if d['date'] >= START and d.get('kind') == 'homework' and not d.get('modules')]
    if not free: continue
    w['days'] = [d for d in w['days'] if d not in free]; w['parked'] = [d for d in w.get('parked', []) if d['date'] not in {x['date'] for x in free}] + free
    open(f, 'w').write(json.dumps(w, ensure_ascii=False, indent=1)); print('free homework days parked', [d['date'] for d in free])
