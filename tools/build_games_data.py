"""Build site/data/<student>/games.json: questions and match pairs for the shared games (Game Arcade,
class games, Draw Your Hero ? boxes).

Questions come from the student's own module quizzes and class quizzes (quiz, hwquiz, fillblank),
grouped by Main Book subject. Newest weeks first, at most PER_PART per subject.
Questions that need a picture or diagram are left out.
Run:  python3 tools/build_hero_questions.py
"""
import glob
import json
import os
import re

ROOT = os.path.join(os.path.dirname(__file__), '..', 'site', 'data')
PER_PART = 120
SKIP_KEYS = ('img', 'fig', 'clue', 'context')
# These Daisy R17 prompts depend on the full reading passage, absent in Arcade.
DAISY_READING_CONTEXT = {
    'why do they get lost?',
    'what does the map show?',
    'why do the girls feel proud at the end?',
}


def part_of(code):
    m = re.match(r'[A-Za-z]+', str(code))
    return m.group(0) if m else None


def build(sid):
    mb = json.load(open(os.path.join(ROOT, sid, 'mainbook.json')))
    parts = {p['id']: p for p in mb['parts']}
    by_part = {pid: [] for pid in parts}
    pairs_by = {pid: [] for pid in parts}
    seen_pairs = set()
    seen = set()
    weeks = sorted(glob.glob(os.path.join(ROOT, sid, '20*.json')), reverse=True)
    for f in weeks:
        d = json.load(open(f))
        amap = {}
        for day in d.get('days', []):
            for m in day.get('modules', []) or []:
                ps = {part_of(c) for c in m.get('book', [])} - {None}
                if m.get('quiz') and len(ps) == 1:
                    amap[m['quiz']] = ps.pop()
            ps = {part_of(c) for c in day.get('book', []) or []} - {None}
            if len(ps) == 1:
                for aid in day.get('activities', []) or []:
                    amap.setdefault(aid, next(iter(ps)))
        for a in d.get('activities', []):
            t = a.get('type')
            p = a.get('part') or amap.get(a['id'])
            if p not in by_part:
                continue
            if t == 'flashcards':
                for cd in a.get('cards', []):
                    if cd.get('img') or not cd.get('front') or not cd.get('back') or len(cd['back']) > 60:
                        continue
                    k = (cd['front'].lower(), cd['back'].lower())
                    if k in seen_pairs:
                        continue
                    seen_pairs.add(k)
                    pairs_by[p].append({'a': cd['front'], 'az': cd.get('zh', ''), 'b': cd['back'], 'bz': cd.get('zhBack', '')})
                continue
            if t == 'match':
                for pr in a.get('pairs', []):
                    k = (str(pr.get('a', '')).lower(), str(pr.get('b', '')).lower())
                    if k in seen_pairs or not pr.get('a') or not pr.get('b'):
                        continue
                    seen_pairs.add(k)
                    pairs_by[p].append({'a': pr['a'], 'az': pr.get('azh', ''), 'b': pr['b'], 'bz': pr.get('bzh', '')})
                continue
            if t not in ('quiz', 'hwquiz', 'fillblank'):
                continue
            if t == 'fillblank':
                bank = a.get('bank') or []
                for it in a.get('items', []):
                    ans = it.get('answer')
                    if not ans or '___' not in it.get('text', ''):
                        continue
                    key = it['text'].strip().lower()
                    if key in seen:
                        continue
                    seen.add(key)
                    wrong = [w for w in bank if w != ans][:3]
                    if len(wrong) < 2:
                        continue
                    why = it.get('why') or {}
                    by_part[p].append({'q': it['text'], 'qz': it.get('textzh', ''), 'o': [ans] + wrong, 'oz': [],
                                       'w': why.get('en', ''), 'wz': why.get('zh', '')})
                continue
            for q in a.get('questions', []) or []:
                if any(k in q for k in SKIP_KEYS):
                    continue
                opts, ai = q.get('options') or [], q.get('answer')
                if not isinstance(ai, int) or not (0 <= ai < len(opts)) or len(opts) < 2:
                    continue
                key = q['q'].strip().lower()
                if sid == 'daisy' and p == 'R' and key in DAISY_READING_CONTEXT:
                    continue
                if key in seen:
                    continue
                seen.add(key)
                order = [opts[ai]] + [o for i, o in enumerate(opts) if i != ai]
                ozh = q.get('ozh') or {}
                why = q.get('why') or {}
                by_part[p].append({'q': q['q'], 'qz': q.get('qzh', ''), 'o': order,
                                   'oz': [ozh.get(o, '') for o in order] if ozh else [],
                                   'w': why.get('en', ''), 'wz': why.get('zh', '')})
    units = []
    for pid, p in parts.items():
        items = by_part[pid][:PER_PART]
        if items:
            units.append({'id': pid, 'en': p['title']['en'], 'zh': p['title'].get('zh', ''), 'items': items,
                          'pairs': pairs_by[pid][:40]})
    out = os.path.join(ROOT, sid, 'games.json')
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump({'units': units}, fh, ensure_ascii=False, separators=(',', ':'))
    print(sid, [(u['id'], len(u['items']), len(u['pairs'])) for u in units], os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    for s in ('daisy', 'lyra', 'issie'):
        build(s)
