"""Merge extra reading slides and new quiz questions into a student's Main Book. Run: python3 tools/add_content.py <student> <dir>
<dir>/<CODE>.json = {"slides": [...], "more": [...]}. Slides marked "added" are replaced on each run, so it is safe to rerun."""
import json, os, sys, glob
st, src = sys.argv[1], sys.argv[2]
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data', st, 'mainbook.json')
mb = json.load(open(p)); chs = {c['code']: c for c in mb['chapters']}
for f in sorted(glob.glob(os.path.join(src, '*.json'))):
    code = os.path.basename(f)[:-5]; x = json.load(open(f)); ch = chs[code]
    ch['slides'] = [s for s in ch['slides'] if not s.get('added')] + x['slides']
    if x.get('more'): ch['more'] = x['more']
    print(code, len(ch['slides']), 'slides', len(ch.get('more', [])), 'new questions')
open(p, 'w').write(json.dumps(mb, ensure_ascii=False, indent=1))
