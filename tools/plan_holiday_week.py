"""Holiday homework plan (Lawrence, 17 Dec): Issie no homework. Daisy and Lyra: each day one module per subject
(Daisy about 5 min, Lyra about 10 min), cut from the chapters in order; a module quiz each; a day quiz of 20
(5 from each module quiz + 5 new) is built by build_quizzes.py. Days written only up to END; later holiday
homework days are parked (moved to "parked", reversible). Run once, then build_quizzes.py."""
import json, glob, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_quizzes import en_words
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
DAYS = ['2026-12-18', '2026-12-19', '2026-12-20']
PARK_FROM, PARK_TO = '2026-12-21', '2027-01-02'
PLAN = {
 'daisy': {'target': 350, 'subjects': [
   (('Maths', '数学'), '🧮', [('M16', 1), 'M18', 'M19', 'M20', 'M21']),
   (('Science', '科学'), '🌍', [('S4', 3), 'S6', 'S7', 'S8', 'S9']),
   (('English', '英语'), '📖', [('R10', 1), 'R11', 'E13', 'E15', 'R12'])]},
 'lyra': {'target': 800, 'subjects': [
   (('Maths', '数学'), '🧮', [('MR2', 1), 'MR3', 'MR4', 'MP1', 'MP2', 'MP3']),
   (('Science', '科学'), '🔬', [('E3', 1), 'E4', 'E5', 'E6', 'F1']),
   (('Geography', '地理'), '🗺️', [('GE3', 1), 'GE4', 'GE5', 'GE6'])]},
}
PFX = {'daisy': 'd', 'lyra': 'l'}

def plan(st):
    mb = json.load(open(os.path.join(ROOT, st, 'mainbook.json'))); chs = {c['code']: c for c in mb['chapters']}
    cfg = PLAN[st]; T = cfg['target']; out = {d: [] for d in DAYS}
    for (sub, icon, queue) in cfg['subjects']:
        q = [(x, 1) if isinstance(x, str) else x for x in queue]
        ci, si = 0, q[0][1]
        for d in DAYS:
            items, words, titles = [], 0, []
            while words < T * 0.85 and ci < len(q):
                code = q[ci][0]; ch = chs[code]; n = len(ch['slides'])
                start = si; ws = [en_words(s) for s in ch['slides']]
                end = start
                while end <= n and words + ws[end - 1] <= T * 1.25 or end == start:
                    words += ws[end - 1]; end += 1
                    if words >= T * 0.85: break
                end -= 1
                # do not leave a tiny tail of the chapter for tomorrow
                if end < n and sum(ws[end:]) < T * 0.35: words += sum(ws[end:]); end = n
                whole = start == 1 and end == n
                items.append(code if whole else f'{code}:{start}-{end}')
                titles.append((ch['title'], start, end, n))
                if end >= n:
                    ci += 1; si = q[ci][1] if ci < len(q) else 0
                    if words >= T * 0.6: break   # a module ends at a chapter end once it is half full
                else: si = end + 1
            out[d].append((sub, icon, items, titles, words))
    return out, chs

def title_of(sub, titles):
    en, zh = [], []
    for (t, a, b, n) in titles:
        e, z = t['en'], t['zh']
        if not (a == 1 and b == n):
            e += f' (pages {a} to {b} of {n})'; z += f'（第 {a} 到 {b} 页，共 {n} 页）'
        en.append(e); zh.append(z)
    return {'en': sub[0] + ': ' + ' + '.join(en), 'zh': sub[1] + '：' + ' + '.join(zh)}

def apply(st):
    out, chs = plan(st)
    for f in sorted(glob.glob(os.path.join(ROOT, st, '20*.json'))):
        w = json.load(open(f)); acts = {a['id']: a for a in w.get('activities', [])}; changed = False
        for d in w.get('days', []):
            if d['date'] not in out: continue
            old_mq = [m.get('quiz') for m in d.get('modules', [])]
            for qid in old_mq:
                if qid in acts: w['activities'].remove(acts.pop(qid))
            mods, ids = [], []
            for i, (sub, icon, items, titles, words) in enumerate(out[d['date']]):
                qid = f"{PFX[st]}h-{d['date'].replace('-', '')}-{i + 1}"
                subj = title_of(sub, titles)
                a = {'id': qid, 'type': 'hwquiz', 'icon': '📘', 'title': {'en': 'Quiz: ' + subj['en'].split(': ', 1)[1], 'zh': '小测：' + subj['zh'].split('：', 1)[1]},
                     'intro': {'en': 'You just read the module pages. Now show what you know. Read every option.', 'zh': '你刚读完这个单元的页面。现在来答题，每个选项都要读。'},
                     'canNow': {'en': 'I can now answer questions on ' + subj['en'].split(': ', 1)[1] + '.', 'zh': '我现在能回答关于' + subj['zh'].split('：', 1)[1] + '的问题。'},
                     'questions': []}
                w['activities'].append(a); acts[qid] = a; ids.append(qid)
                mods.append({'subject': subj, 'icon': icon, 'book': items, 'quiz': qid, 'words': True})
            d['modules'] = mods; d['book'] = [b for m in mods for b in m['book']]
            d['title'] = {'en': ' · '.join(s[0][0] for s in [(x[0],) for x in out[d['date']]]), 'zh': '·'.join(x[0][1] for x in out[d['date']])}
            d['activities'] = ids + [x for x in d.get('activities', []) if x not in old_mq and x not in ids]
            changed = True
        # park later holiday homework days
        keep, park = [], []
        for d in w.get('days', []):
            (park if PARK_FROM <= d['date'] <= PARK_TO else keep).append(d)
        if park:
            used = {x for d in keep for x in d.get('activities', [])}
            pids = {x for d in park for x in d.get('activities', [])} - used
            w['days'] = keep; w['parked'] = w.get('parked', []) + park
            pa = [a for a in w['activities'] if a['id'] in pids and a.get('type') == 'hwquiz']
            w['activities'] = [a for a in w['activities'] if a not in pa]; w['parkedActivities'] = w.get('parkedActivities', []) + pa
            changed = True
        if changed: open(f, 'w').write(json.dumps(w, ensure_ascii=False, indent=1))
    for dd in DAYS:
        for (sub, icon, items, titles, words) in out[dd]: print(st, dd, sub[0], items, words, 'words')

def park_issie():
    for f in sorted(glob.glob(os.path.join(ROOT, 'issie', '20*.json'))):
        w = json.load(open(f)); keep, park = [], []
        for d in w.get('days', []):
            (park if d['date'] >= '2026-12-15' and d.get('kind') == 'homework' else keep).append(d)
        if not park: continue
        used = {x for d in keep for x in d.get('activities', [])}
        pids = {x for d in park for x in d.get('activities', [])} - used
        pa = [a for a in w['activities'] if a['id'] in pids and a.get('type') == 'hwquiz']
        w['days'] = keep; w['parked'] = w.get('parked', []) + park
        w['activities'] = [a for a in w['activities'] if a not in pa]; w['parkedActivities'] = w.get('parkedActivities', []) + pa
        open(f, 'w').write(json.dumps(w, ensure_ascii=False, indent=1)); print('issie parked', [d['date'] for d in park])

if __name__ == '__main__':
    if '--dry' in sys.argv:
        for st in PLAN:
            o, _ = plan(st)
            for dd in DAYS:
                for (sub, icon, items, titles, words) in o[dd]: print(st, dd, sub[0], items, words)
    else:
        for st in PLAN: apply(st)
        park_issie()
