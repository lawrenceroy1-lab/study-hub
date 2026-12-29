"""Make the game pages in each student's folder (Dec 2026).

Every tutoring student gets the same five pages as every class site, running the shared games in
/p6-maths/games/ (one copy of the games for all 7 sites):
  arcade.html, team.html, hero.html, thailand.html
Questions come from site/data/<student>/games.json (run tools/build_games_data.py first).
Run:  python3 tools/build_game_pages.py
"""
from pathlib import Path

V = "20261225moon"
ENGINE_V = "20261227qa1"
G = "/p6-maths/games/"
SITE = Path(__file__).resolve().parent.parent / "site"
STUDENTS = {"daisy": "daisy-rx4f9u", "lyra": "lyra-7uap6l", "issie": "issie-15xqz5"}

STYLE = """<style>
body{background:var(--bg,#f6f7fb);margin:0}
h1,h2,h3{font-family:'Plus Jakarta Sans',system-ui,sans-serif}
.gp-top{display:flex;align-items:center;justify-content:space-between;gap:10px;max-width:1100px;margin:0 auto;padding:12px 14px 0;flex-wrap:wrap}
.gp-top a{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 16px;border-radius:999px;background:#fff;border:1px solid #dfe3ec;color:#1d2b5a;font-weight:800;text-decoration:none}
.th{display:block;color:#0f766e;font-weight:600}
.backbar{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
.backbtn{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 16px;border-radius:999px;background:#fff;border:1px solid #dfe3ec;color:#1d2b5a;font-weight:800;text-decoration:none}
.footer{color:#667085;font-size:.9em;text-align:center;margin-top:20px}
.ar-units{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}
</style>"""


def head(sid, title):
    gold = sid == "daisy"
    icon = "icon-gold" if gold else "icon"
    color = "#d4a017" if gold else "#0ea5e9"
    return f"""<!doctype html>
<html lang="en" class="t-{sid}{' gold' if gold else ''}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="{color}">
<link rel="icon" type="image/png" href="../assets/img/app/{icon}-192.png">
<link rel="apple-touch-icon" href="../assets/img/app/{icon}-180.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Study">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>{title}</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="../assets/app.css?v=20261227qa1">
<link rel="stylesheet" href="../assets/theme.css?v=20261227qa1">
{'<link rel="stylesheet" href="../assets/theme-gold.css?v=20261227qa1">' if gold else ''}
<link rel="stylesheet" href="{G}games.css?v={V}">
{STYLE}
<link rel="stylesheet" href="../assets/winter.css?v=2026122502">
</head>
<body>
<div class="gp-top"><a href="index.html#/practice">← Back to my page<span class="th" lang="zh">回到我的页面</span></a></div>"""


def scripts(sid, files, init):
    s = [f'<script>window.STUDENT_ID = \'{sid}\';</script>', '<script src="../config.js?v=2026120910"></script>',
         '<script src="../assets/games-site.js?v=20261222fp4"></script>'] + \
        [f'<script src="{G}{f}?v={ENGINE_V if f in ("arcade.js", "team.js", "hero.js", "thmap.js", "answer-check.js") else "20261222fp4" if f in ("lang.js", "thmap-data.js", "thmap-zh.js") else "20261229janprize1" if f == "fair.js" else V}"></script>' for f in ["lang.js", "fair.js", "answer-check.js"] + files]
    return "\n".join(s) + f"""
<script>
document.addEventListener("DOMContentLoaded", () => {{ {init} }});
</script>
</body>
</html>
"""


BACK = '<div class="backbar"><a class="backbtn" href="arcade.html">⬅ <span>Back to the Arcade</span><span class="th" lang="zh">回到游戏厅</span></a></div>'


def h1(emoji, en, zh):
    return f'<div class="ar-head"><h1>{emoji} {en}<span class="th" lang="zh">{zh}</span></h1><button class="ar-th" id="arTh" type="button">中文</button></div>'


def z(en, zh, tag="span"):
    return f'<{tag} class="th" lang="zh">{zh}</{tag}>'


def build(sid, folder):
    d = SITE / folder
    w = lambda name, html: (d / name).write_text(html)
    w("arcade.html", head(sid, "Game Arcade") + f"""
<main class="ar-page">
  {h1("🎮", "Game Arcade", "游戏厅")}
  <div id="gmMenu"></div>
  <nav class="ar-units" id="arUnits" aria-label="Modules"></nav>
  <section id="view"></section>
  <p class="footer">Made by Roy · Games use the questions from your own modules. Points are saved for Roy.</p>
</main>
""" + scripts(sid, ["arcade.js", "menu.js"], "GamesSite.ready.then(site => Arcade.start(site));"))
    w("team.html", head(sid, "Play with your teacher") + f"""
<main class="ar-page">
  {BACK}
  <div class="ar-head"><h1 id="tgTitle">👩‍🏫</h1><button class="ar-th" id="arTh" type="button">中文</button></div>
  <nav class="tm-bars" id="tgGames" aria-label="Games with Roy"></nav>
  <div id="tgCup"></div>
  <nav class="ar-units" id="tgUnits" aria-label="Modules"></nav>
  <section id="tgView"></section>
  <p class="footer">Made by Roy · Games to play together with Roy. Scores stay on this device.</p>
</main>
""" + scripts(sid, ["arcade.js", "team.js"], "GamesSite.ready.then(site => TeamGames.start(site));"))
    w("hero.html", head(sid, "Draw Your Hero") + f"""
<main class="ar-page">
  {BACK}
  {h1("🦸", "Draw Your Hero", "画出你的英雄")}
  <section id="view"></section>
  <p class="footer">Made by Roy · Your drawings stay on this device. Points are saved for Roy.</p>
</main>
""" + scripts(sid, ["arcade.js", "hero.js"], "GamesSite.ready.then(site => Hero.start(site));"))
    w("thailand.html", head(sid, "Thailand Map Game") + f"""
<main class="ar-page">
  {BACK}
  {h1("🗺️", "Thailand Map Game", "泰国地图游戏")}
  <div class="tm-bars" id="tmModes"></div>
  <div class="tm-bars" id="tmRegions"></div>
  <div class="ar-hud" id="tmHud"></div>
  <div class="tm-wrap"><div class="tm-map" id="tmMap"></div><div class="tm-side ar-box" id="tmPanel" aria-live="polite"></div></div>
  <p class="footer">Made by Roy · 77 provinces, a fact for each one. Points are saved for Roy.</p>
</main>
""" + scripts(sid, ["arcade.js", "thmap-data.js", "thmap-zh.js", "thmap.js"], ""))
    print("built", folder)


if __name__ == "__main__":
    for sid, folder in STUDENTS.items():
        build(sid, folder)
