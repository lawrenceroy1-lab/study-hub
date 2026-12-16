#!/usr/bin/env python3
"""Site health check for T. Roy's websites.
Run:  python3 tools/site_check.py            (checks this repo)
      python3 tools/site_check.py PATH ...   (checks other site folders)
Looks for: pictures and links that point to missing files, em dashes,
big pictures that load slowly on school wifi, and pages without the app (manifest) tags.
(Fractions are not checked: every site stacks 1/2 and ½ automatically when the page shows them.)
Prints a short report. Changes nothing."""
import json, os, re, sys, html
from urllib.parse import urlsplit, unquote

SKIP_DIRS = {".git", "tools", "node_modules", "apps-script", "checks", "team", "inbox", "archive", "scores", "context"}
FRAC_CHARS = "½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞"
REF = re.compile(r'''(?:src|href)\s*=\s*["']([^"'#?]+)''', re.I)
JSREF = re.compile(r'''["']((?:\.\./|\./)?(?:img|images|assets|content|data|library|css|js)/[^"'\s?#)]+\.(?:png|jpe?g|webp|svg|gif|json|pdf|css|js))''', re.I)
SLANT = re.compile(r'(?<![\w/.:=-])(\d{1,3})\s*/\s*(\d{1,3})(?![\w/.%-])')
DATE_LIKE = re.compile(r'\d{1,2}\s*/\s*\d{1,2}\s*/\s*\d{2,4}')

def text_of(v):
    if isinstance(v, str): yield v
    elif isinstance(v, list):
        for x in v: yield from text_of(x)
    elif isinstance(v, dict):
        for k, x in v.items():
            if k in ("src", "href", "url", "img", "image", "file", "fig", "svg", "path"): continue
            yield from text_of(x)

def strip_tags(s):
    s = re.sub(r"<(script|style)[\s\S]*?</\1>", " ", s, flags=re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    return html.unescape(s)

def check(root):
    root = os.path.abspath(root)
    site = os.path.join(root, "site") if os.path.isdir(os.path.join(root, "site")) else root
    missing, dashes, slants, noapp = [], [], [], []
    for dp, dns, fns in os.walk(site):
        dns[:] = [d for d in dns if d not in SKIP_DIRS and not d.startswith(".")]
        for fn in fns:
            p = os.path.join(dp, fn); rel = os.path.relpath(p, site)
            if fn.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".gif")) and os.path.getsize(p) > 600_000:
                slants.append(f"{rel}: {os.path.getsize(p) // 1024} KB")
            if fn.endswith((".html", ".js", ".css", ".json")):
                try: s = open(p, encoding="utf-8").read()
                except Exception: continue
                refs = set(REF.findall(s)) if fn.endswith(".html") else set()
                if fn.endswith((".js", ".json")): refs |= set(JSREF.findall(s))
                for r in refs:
                    if "${" in r or r.startswith(("http", "//", "data:", "mailto:", "tel:", "javascript:")) or "{" in r: continue
                    u = unquote(urlsplit(r).path)
                    if not u or u.endswith("/"): continue
                    base = site if u.startswith("/") else (dp if fn.endswith(".html") or fn.endswith(".css") else None)
                    cands = [os.path.normpath(os.path.join(site, u.lstrip("/")))] if base == site else []
                    if base and base != site: cands.append(os.path.normpath(os.path.join(base, u)))
                    cands += [os.path.normpath(os.path.join(site, u)), os.path.normpath(os.path.join(dp, u))]
                    for sub in ("", "..", "../.."):
                        cands.append(os.path.normpath(os.path.join(dp, sub, u)))
                    if not any(os.path.exists(c) for c in cands):
                        missing.append(f"{rel}: {r}")
                if fn.endswith(".json"):
                    try: texts = list(text_of(json.loads(s)))
                    except Exception: texts = []
                elif fn.endswith(".html"):
                    texts = [strip_tags(s)]
                else: texts = []
                for t in texts:
                    if "—" in t: dashes.append(f"{rel}: ...{t[max(0, t.find(chr(0x2014)) - 30):t.find(chr(0x2014)) + 30].strip()}...")
                if fn.endswith(".html") and fn not in ("404.html", "print.html") and "<head" in s and 'rel="manifest"' not in s and rel != "index.html" and not rel.startswith("key-") or (fn.endswith(".html") and site == root and 'rel="manifest"' not in s and "<head" in s and fn != "print.html"):
                    noapp.append(rel)
    return missing, dashes, slants, noapp

def show(title, items, limit=15):
    uniq = list(dict.fromkeys(items))
    print(f"\n{title}: {len(uniq)}")
    for x in uniq[:limit]: print("  -", x)
    if len(uniq) > limit: print(f"  ... and {len(uniq) - limit} more")

if __name__ == "__main__":
    roots = sys.argv[1:] or [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")]
    total = 0
    for r in roots:
        m, d, f, a = check(r)
        print(f"\n===== {os.path.basename(os.path.abspath(r))} =====")
        show("Missing pictures or files", m); show("Em dashes in student text", d)
        show("Big pictures over 600 KB (slow on school wifi)", f); show("Pages without app tags", a)
        total += len(set(m)) + len(set(d))
    print("\nRESULT:", "PASS" if total == 0 else f"{total} things to fix (big pictures are only a warning)")
