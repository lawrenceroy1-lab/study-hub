/* Game pages on the tutoring sites (Dec 2026): the shared games from /p6-maths/games/ (the same games every
   class site has) running on Daisy's, Lyra's and Issie's pages.
   This file gives those games what the class sites give them: who is playing, where points go, and the
   questions (data/<student>/games.json, made by tools/build_games_data.py from her own modules).
   Load order on a game page: window.STUDENT_ID, this file, then /p6-maths/games/lang.js and the game files.
   Language: Chinese, using the same 中文 on/off setting as the rest of her page. */
window.GAME_LANG = 'zh';
var store = {
  get: function (k, f) { try { var v = localStorage.getItem(k); return v === null ? f : JSON.parse(v); } catch (e) { return f; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
var GamesSite = (function () {
  var ID = window.STUDENT_ID || 'guest';
  var NAME = ID.charAt(0).toUpperCase() + ID.slice(1);
  function isRoy() { return store.get('tut_' + ID + '_who', '') === 'roy'; }
  function key(k) { return 'tut_' + ID + (isRoy() ? '_roy' : '') + '_' + k; }

  /* ---------- points go to the score sheet, the same way as every other activity on her page ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localTime() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var flushing = false;
  function flush() {
    var form = window.SCORE_FORM;
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
    if (!form || !form.url || !form.entry || flushing || navigator.onLine === false) return;
    var q = store.get(key('scoreQueue'), []);
    if (!q.length) return;
    flushing = true;
    Promise.all(q.map(function (r) {
      var line = [r.time, r.student, r.week, r.activity, r.score, r.total, r.seconds, r.missed, r.id]
        .map(function (v) { return String(v == null ? '' : v).replace(/[\t\n\r]+/g, ' '); }).join('\t');
      var body = new URLSearchParams(); body.append(form.entry, line);
      return fetch(form.url, { method: 'POST', mode: 'no-cors', body: body, keepalive: true });
    })).then(function () {
      var sent = {}; q.forEach(function (r) { sent[r.id] = 1; });
      store.set(key('scoreQueue'), store.get(key('scoreQueue'), []).filter(function (r) { return !sent[r.id]; }));
    }).catch(function () { }).then(function () { flushing = false; });
  }
  window.addEventListener('online', flush);
  /* the games call saveScore({ unit, activity, score: points, total: answers, time: seconds }) */
  window.saveScore = function (row) {
    var q = store.get(key('scoreQueue'), []);
    q.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), time: localTime(),
      student: isRoy() ? 'LAWRENCE (on ' + NAME + "'s page)" : NAME, week: 'games',
      activity: row.activity + (row.unit && row.unit !== 'Map' ? ' · ' + row.unit : ''), score: row.score, total: row.total, seconds: row.time || 0, missed: '' });
    store.set(key('scoreQueue'), q);
    flush();
  };
  window.getStudent = function () { return { name: isRoy() ? 'Roy' : NAME, cls: 'tutoring-' + ID }; };
  window.logEvent = function () { };

  /* ---------- questions from her own modules ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  /* fractions always stacked, like on paper (2 1/2 too); dates like 12/25/2026 are left alone */
  function frac(h) {
    return String(h).replace(/(^|[^\d\/.])(\d+)\s*\/\s*(\d+)(?![\d\/])/g, function (m, pre, a, b) {
      return pre + '<span class="frac" role="math" aria-label="' + a + ' over ' + b + '"><span>' + a + '</span><span>' + b + '</span></span>';
    });
  }
  function txt(s) { return frac(esc(s)).replace(/\n/g, '<br>'); }
  function two(en, zh) { return txt(en) + (zh && zh !== en ? '<span class="th" lang="zh">' + txt(zh) + '</span>' : ''); }
  function item(x) {
    var a = String(x.o[0]);
    return { q: two(x.q, x.qz), fig: '', opts: x.o.map(function (o, i) { return two(o, (x.oz || [])[i]); }), a: a, aShow: two(a, (x.oz || [])[0]),
      alts: [], why: x.w ? two(x.w, x.wz) : '', typeable: AnswerCheck.typeable(x.q, a) };
  }
  var DATA = null;
  var ICONS = [[/maths/i, '🧮'], [/reading/i, '📖'], [/english/i, '✍️'], [/social|geograph/i, '🌏'], [/weather/i, '⛅'], [/health/i, '🩺'], [/food|digest|plant|living/i, '🌱'], [/light|sound|force|energy|electric/i, '⚡']];
  function icon(u) { for (var i = 0; i < ICONS.length; i++) if (ICONS[i][0].test(u.en)) return ICONS[i][1]; return '🔬'; }
  function load(uid) {
    var list = uid === '*' ? DATA.units : DATA.units.filter(function (u) { return u.id === uid; });
    var items = [], pairs = [];
    list.forEach(function (u) {
      u.items.forEach(function (x) { items.push(item(x)); });
      (u.pairs || []).forEach(function (p) { pairs.push([two(p.a, p.az), two(p.b, p.bz)]); });
    });
    if (pairs.length < 8) items.forEach(function (i) {
      if (AnswerCheck.plain(i.a).length <= 24 && AnswerCheck.plain(i.q).length <= 60) pairs.push([i.q, i.aShow]);
    });
    var u = list.length === 1 ? list[0] : null;
    return Promise.resolve({ title: u ? icon(u) + ' ' + u.en : '🌈 All my modules', items: items, pairs: pairs.slice(0, 80) });
  }
  var ready = fetch('../data/' + ID + '/games.json?v=20261220', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    DATA = d;
    window.ARCADE_SITE = {
      name: NAME, tag: 'Tutoring', strict: false,
      units: [{ id: '*', label: 'All my modules', icon: '🌈' }].concat(d.units.map(function (u) { return { id: u.id, label: u.en.replace(/\s*\(.*\)$/, ''), icon: icon(u) }; })),
      unitNo: function (uid) { return uid === '*' ? 'All' : uid; },
      load: load
    };
    fetch('../data/' + ID + '/student.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (s) { if (s && s.name) NAME = s.name; }).catch(function () { });
    return window.ARCADE_SITE;
  });
  return { ready: ready, id: ID };
})();
