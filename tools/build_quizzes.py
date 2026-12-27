"""Quiz and reading-time builder (Lawrence, 17 Dec 2026). Run: python3 tools/build_quizzes.py [--dry]
Rules, from START onward, for every day that has modules:
 1. Reading time of a module = English words the student reads (points, examples, remember, quick checks,
    "You be the teacher") / WPM. Holiday plan (17 Dec): Daisy about 5 min, Lyra about 10 min per module.
 2. Module quiz length follows study time: 5 questions if reading is under 10 minutes, 10 questions if 10 minutes or more.
    Short quizzes are topped up from the chapter's own new questions ("more"), then its check quiz, then its page checks.
 3. Every day (class AND homework days) ends with a day quiz: 5 questions from each module quiz + 5 NEW questions that
    were not in any module quiz (3 modules = 20 questions). Questions come from the pages actually read first. Wrong ones come back at the end (classQuiz).
Future dates only: today and all earlier dates stay untouched so existing score indexes cannot be rewritten.
Rerunnable: questions added by this script carry "auto": true and are rebuilt each run. Day quizzes are rebuilt each run.
 4. (25 Dec 2026) Last step: the options of every module quiz and day quiz on days from SPREAD_FROM onward are re-ordered
    with spread() from tools/spread_answers.py, so the right answers sit in A, B, C and D, not always A. It is stable
    (same order every run), and a day quiz copy of a module question gets a different order from the module quiz."""
import json, glob, os, sys, math, re, copy
from datetime import datetime, timezone, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spread_answers import spread, module_orders, FROM as SPREAD_FROM
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
START = {'lyra': '2026-12-17', 'daisy': '2026-12-18', 'issie': '2026-12-17'}
SKIP = {('daisy', '2026-12-17')}          # tonight's party class: left exactly as it is
WPM = {'lyra': 80, 'daisy': 70, 'issie': 70}
PREFIX = {'lyra': 'l', 'daisy': 'd', 'issie': 'i'}
DRY = '--dry' in sys.argv
# The score sheet stores question and answer indexes; never rebuild a quiz pupils could already have attempted.
TODAY = datetime.now(timezone(timedelta(hours=7))).date().isoformat()

def en_words(o):
    n = 0
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ('img', 'canva', 'draw', 'zh', 'qzh', 'ozh', 'src', 'alt', 'alts', 'wrong', 'qs'): continue
            if k == 'en' and isinstance(v, str): n += len(v.split())
            elif k == 'q' and isinstance(v, str): n += len(v.split())
            elif k == 'options' and isinstance(v, list): n += sum(len(str(x).split()) for x in v)
            elif k == 'items' and isinstance(v, list): n += en_words(v)
            else: n += en_words(v)
    elif isinstance(o, list):
        for v in o: n += en_words(v)
    return n

def slides_of(ch, item):
    m = re.match(r'(\w+):(\d+)-(\d+)$', item)
    if m: return ch['slides'][int(m[2]) - 1:int(m[3])]
    return ch['slides']

def qkey(q): return re.sub(r'\W+', ' ', str(q.get('q', ''))).strip().lower()

def pool(chs, items=None):
    """Questions for the pages actually read. items = book entries like 'M16:1-3'. Page checks of the pages read come
    first when a chapter is cut into parts; chapter-wide questions only once the part reaches the chapter's end."""
    out = []
    if items:
        cm = {c['code']: c for c in chs}; ends, parts = [], []
        for it in items:
            code = it.split(':')[0]; ch = cm.get(code)
            if not ch: continue
            m = re.match(r'(\w+):(\d+)-(\d+)$', it)
            if m and int(m[3]) < len(ch['slides']): parts.append(ch)
            else: ends.append(ch)
            for s in slides_of(ch, it):
                if s.get('quick'): out.append(s['quick'])
                out += s.get('qs', [])
        for ch in ends:
            for q in ch.get('more', []): out.append(q)
            for q in ch.get('check', []): out.append(q)
        return out
    for ch in chs:
        for q in ch.get('more', []): out.append(q)
    for ch in chs:
        for q in ch.get('check', []): out.append(q)
    for ch in chs:
        for s in ch['slides']:
            if s.get('quick'): out.append(s['quick'])
    return out

def good(q):
    return isinstance(q.get('options'), list) and len(q['options']) >= 2 and isinstance(q.get('answer'), int) and 0 <= q['answer'] < len(q['options']) and q.get('why')

def run(st):
    mb = json.load(open(os.path.join(ROOT, st, 'mainbook.json')))
    chs = {c['code']: c for c in mb['chapters']}
    report = []
    for f in sorted(glob.glob(os.path.join(ROOT, st, '20*.json'))):
        w = json.load(open(f)); changed = False
        acts = {a['id']: a for a in w.get('activities', [])}
        for d in w.get('days', []):
            if any(acts.get(i, {}).get('priorQuestionCount') for i in d.get('activities', [])): continue
            if d['date'] <= TODAY or d['date'] < START[st] or not d.get('modules') or (st, d['date']) in SKIP: continue
            used = set(); day_qs = []; mins = 0
            # module quizzes
            for m in d['modules']:
                q = acts.get(m.get('quiz'))
                if not q: continue
                q['questions'] = [x for x in q['questions'] if not x.get('auto')]
                for x in q['questions']: used.add(qkey(x))
            for m in d['modules']:
                q = acts.get(m.get('quiz'))
                codes = [b.split(':')[0] for b in m.get('book', [])]
                mc = [chs[c] for c in codes if c in chs]
                words = sum(en_words(slides_of(chs[b.split(':')[0]], b)) for b in m.get('book', []) if b.split(':')[0] in chs)
                read = max(1, round(words / WPM[st]))
                need = 10 if read >= 10 else 5
                if q:
                    own = pool(mc, m.get('book'))
                    for x in own + pool(mc):
                        if len(q['questions']) >= need: break
                        k = qkey(x)
                        if k in used or not good(x): continue
                        if not any(x is o for o in own): report.append(f"{st} {d['date']} {'+'.join(codes)}: quiz uses a question from outside the pages read")
                        y = copy.deepcopy(x); y['auto'] = True; q['questions'].append(y); used.add(k)
                    n = len(q['questions'])
                    q['subtitle'] = {'en': f'{n} questions, try as often as you like', 'zh': f'{n} 道题，可以做很多次'}
                    q.pop('light', None)
                    if n < need: report.append(f"{st} {d['date']} {'+'.join(codes)}: quiz {n}/{need}")
                    day_qs += [copy.deepcopy(x) for x in q['questions'][:5]]   # 5 from each module quiz
                else: n = 0
                qmin = math.ceil(n * 0.6)
                m['read'] = read; m['min'] = read + qmin; mins += read + qmin
                if False: report.append(f"{st} {d['date']} {'+'.join(codes)}: reading {read} min ({words} words)")
            # 5 new questions for the day quiz
            extra = []
            allch = [chs[b.split(':')[0]] for m in d['modules'] for b in m.get('book', []) if b.split(':')[0] in chs]
            allit = [b for m in d['modules'] for b in m.get('book', [])]
            own = pool(allch, allit)
            for x in own + pool(allch):
                if len(extra) >= 5: break
                k = qkey(x)
                if k in used or not good(x): continue
                if not any(x is o for o in own): report.append(f"{st} {d['date']}: day quiz new question from outside the pages read")
                used.add(k); extra.append(copy.deepcopy(x))
            if len(extra) < 5: report.append(f"{st} {d['date']}: day quiz has {len(extra)}/5 new questions")
            for x in day_qs + extra: x.pop('auto', None)
            cls = d.get('kind') != 'homework'
            mq = [m.get('quiz') for m in d['modules']]
            old = [a for a in d.get('activities', []) if a not in mq and acts.get(a, {}).get('type') == 'hwquiz' and acts[a].get('classQuiz')]
            did = old[0] if old else f"{PREFIX[st]}-{d['date'].replace('-', '')}-day"
            nq = len(day_qs) + len(extra)
            dq = acts.get(did) or {'id': did, 'type': 'hwquiz'}
            dq.update({
                'icon': '🏁', 'classQuiz': True, 'dayQuiz': True, 'newQs': len(extra),
                'title': {'en': ("Class quiz" if cls else "Day quiz") + ": 5 from each module" + (f" + {len(extra)} new question" + ("" if len(extra) == 1 else "s") if extra else ""),
                          'zh': ("课堂小测" if cls else "今日小测") + "：每个单元 5 道" + (f" + {len(extra)} 道新题" if extra else "")},
                'subtitle': {'en': f'{nq} questions. The ones you get wrong come back at the end.', 'zh': f'{nq} 道题。做错的题最后会再出现。'},
                'intro': {'en': "5 questions from each module you studied today" + (f", plus {len(extra)} new question" + ("" if len(extra) == 1 else "s") + f" you have not seen in the module quizzes" if extra else "") + ". Answer on your own first. The ones you get wrong come back at the end.",
                          'zh': "今天学过的每个单元各 5 道题" + (f"，再加 {len(extra)} 道单元小测里没有的新题" if extra else "") + "。先自己作答。做错的题最后会再出现。"},
                'canNow': {'en': "I can now answer questions on everything I studied today.", 'zh': "我现在能回答今天学过的所有内容。"},
                'questions': day_qs + extra})
            if did not in acts: w['activities'].append(dq); acts[did] = dq
            if d['date'] >= SPREAD_FROM:     # 4. right answers spread over A to D (module quizzes first, then the day quiz)
                for m in d['modules']:
                    if acts.get(m.get('quiz')): spread(acts[m['quiz']]['questions'], m['quiz'])
                spread(dq['questions'], did, module_orders(acts, d))
            if did not in d['activities']: d['activities'].append(did)
            if cls: d.pop('bonusQuiz', None)
            total = mins + math.ceil(nq * 0.5)
            old_en = d.get('message', {}).get('en', '')
            en = [f'⏱ About {total} minutes.']; zh = [f'⏱ 大约 {total} 分钟。']
            for i, m in enumerate(d['modules']):
                q = acts.get(m.get('quiz')); n = len(q['questions']) if q else 0
                subj = m.get('subject', {})
                en.append(f"{i + 1}) {subj.get('en', 'Module')}: read the pages (about {m['read']} min), then the {n}-question quiz.")
                zh.append(f"{i + 1}）{subj.get('zh', '单元')}：读页面（大约 {m['read']} 分钟），然后做 {n} 道题的小测。")
            k = len(d['modules']) + 1
            en.append(f"{k}) {'Class quiz' if cls else 'Day quiz'}: {nq} questions, 5 from each module" + (f" plus {len(extra)} new ones." if extra else "."))
            zh.append(f"{k}）{'课堂小测' if cls else '今日小测'}：{nq} 道题，每个单元 5 道" + (f"再加 {len(extra)} 道新题。" if extra else "。"))
            if 'Words and games' in old_en: en.append('Tap 🔤 Words and games for more practice.'); zh.append('想多练就点 🔤 单词和游戏。')
            if 'drawing' in old_en: en.append('Then have fun with your drawing.'); zh.append('然后开心地画画吧。')
            d['message'] = {'en': ' '.join(en), 'zh': ''.join(zh)}
            changed = True
        if changed and not DRY:
            open(f, 'w').write(json.dumps(w, ensure_ascii=False, indent=1))
    return report

if __name__ == '__main__':
    for st in ['lyra', 'daisy', 'issie']:
        r = run(st)
        print(st, len(r), 'notes'); [print('  ' + x) for x in r]
