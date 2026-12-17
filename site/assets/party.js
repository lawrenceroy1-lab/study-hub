/* Last class party (Daisy, 17 Dec 2026, Lawrence's ask).
   Her last class before the holiday: about 30 minutes of learning, then fun with Roy:
     #/party            the party page (tonight's plan + the party cup scores)
     #/party/buzz       Buzzer Quiz Battle: two buzzers on one screen, first to tap answers
     #/party/memory     Memory Match: picture and word pairs, take turns
     #/party/wheel      Spin the Wheel: a fun challenge for each player
     #/party/draw       Drawing Contest: two drawing pads side by side, a timer, then vote
     #/party/holiday    Holiday fun: beach bingo, small holiday activities, a postcard to Roy
   Content lives in data/<student>/party.json. Turned on by "party": {from, until} in student.json.
   Scores stay on this device (it is a game, not a quiz). Only the postcard goes to the score sheet.
   Uses the helpers that app.js shares in window.TUT. */
(function () {
  'use strict';
  function T() { return window.TUT; }
  var DATA = null, WAIT = [];
  fetch('../data/' + window.STUDENT_ID + '/party.json?v=2026121701', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { DATA = d; WAIT.splice(0).forEach(function (f) { f(); }); })
    .catch(function () { DATA = false; WAIT.splice(0).forEach(function (f) { f(); }); });
  function ready(f) { if (DATA !== null) f(); else WAIT.push(f); }

  function h() { return T().h.apply(null, arguments); }
  function E(en, zh) { return T().E(en, zh); }
  function L(en, zh) { return T().L(en, zh); }
  function bi(v) { return v ? E(v.en, v.zh) : ''; }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function cfg() { return (T() && T().S.student && T().S.student.party) || null; }
  function on() { var c = cfg(); return !!c && todayISO() <= c.until; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function stu() { return T().S.student.name; }
  function names() { return [stu(), 'Roy']; }

  /* ---------------- the party cup (total points from every game) ---------------- */
  function cupKey() { return T().key('party_cup'); }
  function cup() { try { var c = JSON.parse(localStorage.getItem(cupKey())); if (c && c.p) return c; } catch (e) {} return { p: [0, 0] }; }
  function addCup(pl, n) { var c = cup(); c.p[pl] += n; try { localStorage.setItem(cupKey(), JSON.stringify(c)); } catch (e) {} }
  function cupBar() {
    var c = cup(), n = names();
    return h('div', { class: 'pt-cup' },
      h('div', { class: 'pt-side p0' }, h('span', { class: 'pt-name' }, '🐱 ' + n[0]), h('b', null, String(c.p[0]))),
      h('div', { class: 'pt-trophy' }, '🏆', h('small', null, E('Party cup', '派对奖杯'))),
      h('div', { class: 'pt-side p1' }, h('b', null, String(c.p[1])), h('span', { class: 'pt-name' }, n[1] + ' 🦁')));
  }

  function teacherCup() {
    if (T().S.who !== 'roy') return null;
    var n = names(), last = null;
    var board = h('div', null, cupBar());
    function refresh() { T().clear(board); T().add(board, cupBar()); }
    var fields = n.map(function (name) {
      return h('input', { type: 'number', min: '0', max: '99', step: '1', inputmode: 'numeric', placeholder: '0' });
    });
    var msg = h('p', { role: 'status', class: 'muted small' });
    function storeCup(c) {
      try { localStorage.setItem(cupKey(), JSON.stringify(c)); return true; }
      catch (_) { msg.textContent = L('Could not save points on this device.', '无法在此设备保存分数。'); return false; }
    }
    var undo = h('button', { class: 'btn ghost', type: 'button', disabled: true, onclick: function () {
      if (T().S.who !== 'roy' || !last) return;
      var c = cup();
      c.p = c.p.map(function (v, i) { return Math.max(0, v - last[i]); });
      if (!storeCup(c)) return;
      last = null; undo.disabled = true; refresh();
      msg.textContent = L('Last manual entry undone.', '已撤销上一次手动加分。');
    } }, E('Undo last entry', '撤销上次加分'));
    var form = h('form', { onsubmit: function (e) {
      e.preventDefault();
      if (T().S.who !== 'roy') return;
      var pts = fields.map(function (f) { return f.value === '' ? 0 : Number(f.value); });
      if (!pts.some(Boolean) || pts.some(function (v) { return !Number.isInteger(v) || v < 0 || v > 99; })) {
        msg.textContent = L('Enter whole points from 1 to 99 for at least one player.', '请至少为一人输入 1 到 99 的整数分。'); return;
      }
      var c = cup(); c.p = c.p.map(function (v, i) { return v + pts[i]; });
      if (!storeCup(c)) return;
      last = pts; undo.disabled = false;
      fields.forEach(function (f) { f.value = ''; }); refresh();
      msg.textContent = L('Points added to this device’s Party Cup.', '分数已加入此设备的派对奖杯。');
    } },
      h('p', { class: 'muted small' }, E('For a round played on separate devices, enter both results here. This is the Party Cup on this device, not school scores.', '如果在不同设备上比赛，在这里输入双方得分。只修改此设备的派对奖杯，不影响学校成绩。')),
      h('div', { class: 'pt-chips pt-manual-fields' }, n.map(function (name, i) {
        return h('label', null, name + ' ', fields[i]);
      })),
      h('p', { class: 'pt-chips' }, h('button', { class: 'btn', type: 'submit' }, E('Add points', '加分')), undo),
      msg);
    return h('div', null, board, h('details', { class: 'card pt-manual' },
      h('summary', null, E('Teacher: add Party Cup points', '老师：为派对奖杯加分')), form));
  }

  /* ---------------- little helpers ---------------- */
  var AC = null;
  function beep(f, ms, type) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine'; o.frequency.value = f; o.connect(g); g.connect(AC.destination);
      g.gain.setValueAtTime(0.18, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + ms / 1000);
      o.start(); o.stop(AC.currentTime + ms / 1000);
    } catch (e) {}
  }
  function cheer() { beep(660, 150); setTimeout(function () { beep(880, 150); }, 140); setTimeout(function () { beep(1320, 260); }, 280); }
  function confetti() {
    var box = h('div', { class: 'pt-confetti', 'aria-hidden': 'true' }), cols = ['#f2c94c', '#e03131', '#1c7ed6', '#2f9e44', '#ae3ec9', '#fd7e14'];
    for (var i = 0; i < 60; i++) {
      var p = h('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % cols.length];
      p.style.animationDelay = (Math.random() * 0.8) + 's'; p.style.animationDuration = (2 + Math.random() * 1.5) + 's';
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 4200);
  }
  function backBtn() { return h('a', { class: 'back', href: '#/party' }, '← ', E('Back to the party', '回到派对')); }
  function head(icon, en, zh, suben, subzh) {
    return h('div', { class: 'pt-head' }, h('div', { class: 'pt-icon' }, icon), h('div', null, h('h1', null, E(en, zh)), suben ? h('p', { class: 'muted' }, E(suben, subzh)) : null));
  }
  function winnerBox(sc, unit) {
    var n = names(), w = sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1;
    confetti(); cheer();
    return h('div', { class: 'card pt-win' },
      h('div', { class: 'pt-big' }, w < 0 ? '🤝' : '🏆'),
      h('h2', null, w < 0 ? E('It\'s a tie! Great game!', '平局！玩得真好！') : E(n[w] + ' wins!', n[w] + ' 赢了！')),
      h('p', { class: 'pt-score' }, n[0] + ' ' + sc[0] + ' : ' + sc[1] + ' ' + n[1]),
      h('p', { class: 'muted' }, E('These points went into the party cup.', '这些分数已经加进派对奖杯。')));
  }

  /* ================= the party page ================= */
  function renderHub() {
    var c = cfg(), d = DATA, today = todayISO(), party = today <= c.from;
    var tiles = [
      ['buzz', '🔔', 'Buzzer Quiz Battle', '抢答大战', 'Two buzzers on one screen. Tap first, then answer!', '一个屏幕两个抢答键。先按的人回答！'],
      ['memory', '🃏', 'Memory Match', '记忆配对', 'Find the picture and its English word. Take turns.', '找到图片和它的英语单词。轮流翻牌。'],
      ['wheel', '🎡', 'Spin the Wheel', '转盘挑战', 'Spin and do the fun challenge.', '转一转，完成有趣的挑战。'],
      ['draw', '🎨', 'Drawing Contest', '画画比赛', 'Daisy vs Roy! Same idea, a timer, then we vote.', 'Daisy 对 Roy！同一个题目，计时，然后投票。']
    ];
    T().show(
      h('div', { class: 'pt-hero' },
        h('div', { class: 'pt-hero-t' }, h('div', { class: 'pt-hero-icon' }, '🎉'),
          h('div', null, h('h1', null, party ? bi(d.title) : E('Party games', '派对游戏')),
            h('p', null, party ? E('Our last class before your holiday. Learn a little, then games and a drawing contest with Roy!', '放假前的最后一节课。先学一点，然后和 Roy 玩游戏、比赛画画！')
              : E('Play again any time, and try the holiday fun!', '随时可以再玩，也来试试假期活动！'))))),
      teacherCup() || cupBar(),
      party ? h('div', { class: 'card pt-plan' },
        h('h2', null, E('Tonight', '今晚')),
        h('ol', { class: 'pt-steps' },
          h('li', null, h('b', null, E('Learn: about 30 minutes', '学习：约 30 分钟')), h('br'),
            h('span', { class: 'muted' }, E('Modules 1, 2 and 3 on today\'s class page (Maths, Science, English).', '今天上课页面里的第 1、2、3 单元（数学、科学、英语）。')), h('br'),
            h('a', { class: 'step-link go', href: '#/w/' + c.week + '/day/' + c.from }, '📘 ' + L('Open today\'s modules', '打开今天的单元'))),
          h('li', null, h('b', null, E('Games: play together', '游戏：一起玩')), h('br'), h('span', { class: 'muted' }, E('Pick any game below. Every win adds to the party cup.', '选下面任何一个游戏。每次赢都加进派对奖杯。'))),
          h('li', null, h('b', null, E('Drawing contest: Daisy vs Roy', '画画比赛：Daisy 对 Roy')), h('br'), h('a', { class: 'step-link go', href: '#/party/draw' }, '🎨 ' + L('Start the drawing contest', '开始画画比赛'))),
          h('li', null, h('b', null, E('Holiday fun for your trip', '旅行假期活动')), h('br'), h('a', { class: 'step-link', href: '#/party/holiday' }, '🏖️ ' + L('See the holiday fun', '看看假期活动'))))) : null,
      h('h2', { class: 'sec' }, E('Games', '游戏')),
      h('div', { class: 'pt-tiles' }, tiles.map(function (t) {
        return h('a', { class: 'pt-tile pt-' + t[0], href: '#/party/' + t[0] },
          h('span', { class: 'pt-tile-i' }, t[1]), h('b', null, E(t[2], t[3])), h('span', { class: 'small muted' }, E(t[4], t[5])));
      })),
      h('a', { class: 'card pt-holiday-link', href: '#/party/holiday' }, h('span', { class: 'pt-tile-i' }, '🏖️'),
        h('div', null, h('b', null, E('Holiday fun', '假期活动')), h('div', { class: 'small muted' }, E('Beach bingo, a holiday sketchbook and a postcard to Roy. All optional!', '海滩宾果、假期画本，还有给 Roy 的明信片。都是自选的！')))),
      h('p', { class: 'center' }, h('button', { class: 'btn ghost', onclick: function () {
        if (!confirm(L('Start the party cup again from 0 : 0?', '派对奖杯从 0 : 0 重新开始？'))) return;
        try { localStorage.removeItem(cupKey()); } catch (e) {} renderHub();
      } }, '🔄 ' + L('Reset the party cup', '奖杯重新开始'))));
  }

  /* ================= Buzzer Quiz Battle ================= */
  function renderBuzz() {
    var n = names(), qs = shuffle(DATA.quiz).slice(0, 10), st = { i: 0, sc: [0, 0], who: -1, out: [], wrong: [], colour: null, locked: false, result: null };
    var area = h('div');
    function keys(e) {
      if (st.who >= 0 || st.locked) return;
      var k = (e.key || '').toLowerCase();
      if (k === 'a') buzz(0); else if (k === 'l') buzz(1);
    }
    document.addEventListener('keydown', keys);
    T().S.cleanup = function () { document.removeEventListener('keydown', keys); };
    function buzz(p) {
      if (st.who >= 0 || st.locked || st.out.indexOf(p) >= 0) return;
      st.who = p; beep(p ? 520 : 780, 220, 'square'); paint();
    }
    function paint() {
      T().clear(area);
      if (st.i >= qs.length) {
        addCup(0, st.sc[0]); addCup(1, st.sc[1]);
        T().add(area, winnerBox(st.sc), h('p', { class: 'center' }, h('button', { class: 'btn big', onclick: function () { renderBuzz(); } }, '🔁 ' + L('Play again', '再玩一次')), ' ', h('a', { class: 'btn ghost', href: '#/party' }, L('Party page', '派对页面'))));
        return;
      }
      var q = qs[st.i], fresh = st.who < 0;
      var opts = h('div', { class: 'pt-opts' }), shapes = ['▲', '◆', '●', '■'];
      q.options.forEach(function (o, k) {
        var b = h('button', { class: 'pt-opt c' + k + (st.colour ? ' ' + st.colour : '') + (!st.colour && st.wrong.indexOf(k) >= 0 ? ' gone' : ''), disabled: fresh || st.locked || st.wrong.indexOf(k) >= 0 ? true : null, onclick: function () { pick(k); } },
          h('span', { class: 'pt-shape' }, shapes[k]), E(o, q.ozh[k] !== o ? q.ozh[k] : null));
        opts.appendChild(b);
      });
      var msg = fresh ? (st.out.length ? E(n[1 - st.out[0]] + ', you can steal it! Tap your buzzer.', n[1 - st.out[0]] + '，你可以抢答！按你的抢答键。') : E('Ready? First to tap their buzzer answers!', '准备好了吗？先按抢答键的人回答！'))
        : E(n[st.who] + ', pick your answer!', n[st.who] + '，选你的答案！');
      T().add(area,
        h('div', { class: 'pt-buzzbar' }, h('span', null, '❓ ' + (st.i + 1) + ' / ' + qs.length), h('span', { class: 'pt-mini' }, n[0] + ' ' + st.sc[0] + ' : ' + st.sc[1] + ' ' + n[1])),
        h('div', { class: 'box q pt-q' }, E(q.q, q.qzh)),
        h('p', { class: 'pt-msg' + (fresh ? '' : ' p' + st.who) }, msg),
        opts,
        st.result || null,
        h('div', { class: 'pt-buzzers' }, [0, 1].map(function (p) {
          var off = !fresh || st.locked || st.out.indexOf(p) >= 0;
          return h('button', { class: 'pt-buzzer p' + p + (st.who === p ? ' hit' : ''), disabled: off ? true : null, onclick: function () { buzz(p); } },
            h('span', { class: 'pt-bz-dot' }), h('b', null, n[p]), h('small', null, p ? L('or key L', '或按 L') : L('or key A', '或按 A')));
        })));
    }
    function pick(k) {
      var q = qs[st.i], p = st.who, right = k === q.answer;
      st.locked = true;
      if (right) {
        st.sc[p]++; cheer(); st.colour = 'right';
        st.result = h('div', { class: 'box ans' }, h('b', null, '✅ ' + L(n[p] + ' gets the point!', n[p] + ' 得一分！')), h('br'), bi(q.why),
          h('p', null, h('button', { class: 'btn green', onclick: next }, L('Next question', '下一题') + ' →')));
        paint();
      } else {
        beep(180, 350, 'sawtooth');
        st.out.push(p); st.wrong.push(k); st.colour = 'wrong'; paint();
        setTimeout(function () {
          st.who = -1;
          if (st.out.length >= 2) {
            st.result = h('div', { class: 'box bad' }, h('b', null, '❌ ' + L('Nobody got it. The answer is: ', '都没答对。答案是：') + q.options[q.answer]), h('br'), bi(q.why),
              h('p', null, h('button', { class: 'btn', onclick: next }, L('Next question', '下一题') + ' →')));
          } else { st.colour = null; st.locked = false; }
          paint();
        }, 900);
      }
    }
    function next() { st.i++; st.who = -1; st.out = []; st.wrong = []; st.colour = null; st.locked = false; st.result = null; paint(); }
    T().show(backBtn(), head('🔔', 'Buzzer Quiz Battle', '抢答大战', 'Read the question. First to tap their buzzer answers. Wrong? The other player can steal it!', '读题。先按抢答键的人回答。答错了？对方可以抢答！'), area);
    paint();
  }

  /* ================= Memory Match ================= */
  function renderMemory() {
    var n = names(), pairs = shuffle(DATA.memory).slice(0, 8), cards = [];
    pairs.forEach(function (p, k) { cards.push({ k: k, pic: true, p: p }, { k: k, pic: false, p: p }); });
    cards = shuffle(cards);
    var st = { turn: 0, sc: [0, 0], open: [], done: 0, busy: false }, area = h('div');
    function paint() {
      T().clear(area);
      var grid = h('div', { class: 'pt-mem' });
      cards.forEach(function (c, i) {
        var face = c.open || c.got;
        grid.appendChild(h('button', { class: 'pt-card' + (face ? ' up' : '') + (c.got ? ' got p' + c.by : ''), 'aria-label': face ? (c.pic ? c.p[1] : c.p[1]) : L('Card ' + (i + 1), '第 ' + (i + 1) + ' 张牌'), onclick: function () { flip(i); } },
          face ? (c.pic ? h('span', { class: 'pt-card-pic' }, c.p[0]) : h('span', { class: 'pt-card-word' }, c.p[1], h('small', { lang: 'zh' }, c.p[2]))) : h('span', { class: 'pt-card-back' }, '⭐')));
      });
      T().add(area,
        h('div', { class: 'pt-turns' }, [0, 1].map(function (p) { return h('div', { class: 'pt-turn p' + p + (st.turn === p ? ' on' : '') }, h('b', null, n[p]), h('span', null, String(st.sc[p]))); })),
        h('p', { class: 'pt-msg p' + st.turn }, st.done < pairs.length ? E(n[st.turn] + '\'s turn: flip two cards.', '轮到 ' + n[st.turn] + '：翻两张牌。') : ''),
        grid);
      if (st.done >= pairs.length) {
        addCup(0, st.sc[0]); addCup(1, st.sc[1]);
        area.appendChild(winnerBox(st.sc));
        area.appendChild(h('p', { class: 'center' }, h('button', { class: 'btn big', onclick: renderMemory }, '🔁 ' + L('Play again', '再玩一次')), ' ', h('a', { class: 'btn ghost', href: '#/party' }, L('Party page', '派对页面'))));
      }
    }
    function flip(i) {
      var c = cards[i];
      if (st.busy || c.open || c.got) return;
      c.open = true; st.open.push(c); beep(600, 80);
      if (st.open.length === 2) {
        var a = st.open[0], b = st.open[1];
        if (a.k === b.k && a.pic !== b.pic) {
          a.got = b.got = true; a.by = b.by = st.turn; st.sc[st.turn]++; st.done++; st.open = []; cheer();
        } else {
          st.busy = true;
          setTimeout(function () { a.open = b.open = false; st.open = []; st.turn = 1 - st.turn; st.busy = false; paint(); }, 1300);
        }
      }
      paint();
    }
    T().show(backBtn(), head('🃏', 'Memory Match', '记忆配对', 'Find a picture and its English word. A match gives you a point and another go!', '找到图片和它的英语单词。配对成功得一分，还可以再翻一次！'), area);
    paint();
  }

  /* ================= Spin the Wheel ================= */
  function renderWheel() {
    var n = names(), segs = DATA.wheel, N = segs.length, st = { turn: 0, sc: [0, 0], rot: 0, spinning: false, cur: null };
    var cols = ['#f2c94c', '#ffe8a3', '#e7b93f', '#fff4d6'];
    var svgNS = 'http://www.w3.org/2000/svg';
    function el(tag, a) { var e = document.createElementNS(svgNS, tag); for (var k in a) e.setAttribute(k, a[k]); return e; }
    var svg = el('svg', { viewBox: '-110 -110 220 220', class: 'pt-wheel-svg', role: 'img', 'aria-label': L('Challenge wheel', '挑战转盘') });
    var g = el('g', {});
    for (var i = 0; i < N; i++) {
      var a0 = (i / N) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / N) * 2 * Math.PI - Math.PI / 2;
      var x0 = 100 * Math.cos(a0), y0 = 100 * Math.sin(a0), x1 = 100 * Math.cos(a1), y1 = 100 * Math.sin(a1);
      g.appendChild(el('path', { d: 'M0 0 L' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A100 100 0 0 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' Z', fill: cols[i % 4], stroke: '#a8760a', 'stroke-width': 1 }));
      var am = (a0 + a1) / 2, t = el('text', { x: (70 * Math.cos(am)).toFixed(1), y: (70 * Math.sin(am)).toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 18 });
      t.textContent = segs[i].icon; g.appendChild(t);
    }
    g.appendChild(el('circle', { r: 16, fill: '#fff6c8', stroke: '#a8760a', 'stroke-width': 3 }));
    svg.appendChild(g);
    var wheelBox = h('div', { class: 'pt-wheel' }, h('div', { class: 'pt-pointer' }, '▼'), svg);
    var area = h('div');
    function paint() {
      T().clear(area);
      T().add(area,
        h('div', { class: 'pt-turns' }, [0, 1].map(function (p) { return h('div', { class: 'pt-turn p' + p + (st.turn === p ? ' on' : '') }, h('b', null, n[p]), h('span', null, String(st.sc[p]))); })),
        h('p', { class: 'pt-msg p' + st.turn }, E(n[st.turn] + ', spin the wheel!', n[st.turn] + '，转转盘！')),
        st.cur ? h('div', { class: 'box q pt-chal' }, h('span', { class: 'pt-chal-i' }, st.cur.icon), E(st.cur.en, st.cur.zh)) : null,
        st.cur ? h('div', { class: 'pt-row' },
          h('button', { class: 'btn green big', onclick: function () { st.sc[st.turn]++; addCup(st.turn, 1); cheer(); st.cur = null; st.turn = 1 - st.turn; paint(); } }, '✅ ' + L('Done! +1 point', '完成！+1 分')),
          h('button', { class: 'btn ghost', onclick: function () { st.cur = null; st.turn = 1 - st.turn; paint(); } }, L('Skip', '跳过')))
          : h('p', { class: 'center' }, h('button', { class: 'btn big', disabled: st.spinning ? true : null, onclick: spin }, '🎡 ' + L('Spin!', '转！'))));
    }
    function spin() {
      if (st.spinning) return;
      st.spinning = true; paint();
      var k = Math.floor(Math.random() * N), segDeg = 360 / N;
      var target = 360 - (k + 0.5) * segDeg;   /* puts the middle of segment k under the pointer at the top */
      var base = st.rot - (st.rot % 360);
      st.rot = base + 360 * 5 + target;
      g.style.transform = 'rotate(' + st.rot + 'deg)';
      var tick = setInterval(function () { beep(900, 30); }, 160);
      setTimeout(function () { clearInterval(tick); st.spinning = false; st.cur = segs[k]; beep(700, 200); paint(); }, 3200);
    }
    T().show(backBtn(), head('🎡', 'Spin the Wheel', '转盘挑战', 'Take turns. Spin, then do the challenge. Did it? +1 point!', '轮流转。转完就做挑战。做到了？+1 分！'), wheelBox, area);
    paint();
  }

  /* ================= Drawing Contest ================= */
  var COLS = ['#212529', '#e03131', '#f06595', '#fd7e14', '#fcc419', '#d4a017', '#2f9e44', '#12b886', '#1c7ed6', '#7048e8', '#8d5524', '#ffffff'];
  function downloadDrawing(src, filename) {
    var a = document.createElement('a'); a.href = src; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function pad(name, p) {
    var W = 900, H = 675, cv = h('canvas', { width: W, height: H, class: 'pt-canvas' }), ctx = cv.getContext('2d');
    var st = { col: COLS[0], size: 8, erase: false, ops: [], cur: null, pid: null, locked: false };
    function blank() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
    function stroke(op) {
      var pts = op.p; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = op.c; ctx.lineWidth = op.s;
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
      if (pts.length === 2) ctx.lineTo(pts[0] + 0.1, pts[1] + 0.1);
      for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.stroke(); ctx.restore();
    }
    function redraw() { blank(); st.ops.forEach(stroke); }
    function at(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
    cv.addEventListener('pointerdown', function (e) {
      if (st.locked || st.pid !== null) return;
      e.preventDefault(); st.pid = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      var q = at(e); st.cur = { c: st.erase ? '#ffffff' : st.col, s: st.erase ? st.size * 3 : st.size, p: [q[0], q[1]] }; stroke(st.cur);
    });
    cv.addEventListener('pointermove', function (e) {
      if (e.pointerId !== st.pid || !st.cur) return;
      e.preventDefault(); var q = at(e), pts = st.cur.p, lx = pts[pts.length - 2], ly = pts[pts.length - 1];
      ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = st.cur.c; ctx.lineWidth = st.cur.s; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore();
      pts.push(q[0], q[1]);
    });
    function end(e) { if (e.pointerId !== st.pid) return; if (st.cur) st.ops.push(st.cur); st.cur = null; st.pid = null; }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    blank();
    var sw = COLS.map(function (c) {
      var b = h('button', { class: 'pt-sw' + (c === st.col ? ' on' : ''), style: 'background:' + c, 'aria-label': c, onclick: function () { st.col = c; st.erase = false; mark(); } });
      b._c = c; return b;
    });
    var sizes = [4, 8, 16, 28].map(function (s) { var b = h('button', { class: 'pt-size' + (s === st.size ? ' on' : ''), onclick: function () { st.size = s; mark(); } }, h('i', { style: 'width:' + Math.max(4, s / 1.4) + 'px;height:' + Math.max(4, s / 1.4) + 'px' })); b._s = s; return b; });
    var er = h('button', { class: 'pt-tool', onclick: function () { st.erase = !st.erase; mark(); } }, '🧽 ' + L('Eraser', '橡皮'));
    function mark() {
      sw.forEach(function (b) { b.classList.toggle('on', !st.erase && b._c === st.col); });
      sizes.forEach(function (b) { b.classList.toggle('on', b._s === st.size); });
      er.classList.toggle('on', st.erase);
    }
    var download = h('a', { class: 'pt-tool', 'aria-disabled': 'true', onclick: function (e) {
      if ((!st.ops.length && !st.cur) || st.pid !== null) { e.preventDefault(); return; }
      download.href = cv.toDataURL('image/png');
    }, download: 'drawing-' + (p ? 'roy' : 'daisy') + '-' + todayISO() + '.png' },
      '💾 ' + L('Save drawing (PNG)', '保存画作（PNG）'));
    // Keep the anchor available after the timer locks drawing controls.
    function downloadState() {
      if (st.ops.length) {
        download.setAttribute('href', '#/party/draw');
        download.removeAttribute('aria-disabled');
      } else {
        download.removeAttribute('href');
        download.setAttribute('aria-disabled', 'true');
      }
    }
    cv.addEventListener('pointerup', downloadState);
    cv.addEventListener('pointercancel', downloadState);
    var box = h('div', { class: 'pt-pad p' + p },
      h('div', { class: 'pt-pad-name' }, (p ? '🦁 ' : '🐱 ') + name),
      cv,
      h('div', { class: 'pt-tools' }, h('div', { class: 'pt-sws' }, sw), h('div', { class: 'pt-sizes' }, sizes),
        er,
        h('button', { class: 'pt-tool', onclick: function () { if (st.locked) return; st.ops.pop(); redraw(); downloadState(); } }, '↩️ ' + L('Undo', '撤销')),
        h('button', { class: 'pt-tool', onclick: function () { if (st.locked || !st.ops.length) return; if (confirm(L('Clear your whole picture?', '清除整张画？'))) { st.ops = []; redraw(); downloadState(); } } }, '🗑️ ' + L('Clear', '清除'))), download);
    return { el: box, cv: cv, lock: function () { st.locked = true; box.classList.add('locked'); }, empty: function () { return !st.ops.length; } };
  }
  function renderDraw(readyPics, readyPrompt, beforeScore) {
    var n = names(), d = DATA, st = { prompt: null, twist: d.twists[0], mins: 3, paper: false };
    var key = T().key('party_draw'), saved = (function () { try { return JSON.parse(localStorage.getItem(key)) || { sc: [0, 0], round: 0 }; } catch (e) { return { sc: [0, 0], round: 0 }; } })();
    function save() { try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {} }
    function setup() {
      var area = h('div');
      function paint() {
        T().clear(area);
        T().add(area,
          h('div', { class: 'pt-turns' }, [0, 1].map(function (p) { return h('div', { class: 'pt-turn p' + p }, h('b', null, n[p]), h('span', null, String(saved.sc[p]))); })),
          h('p', { class: 'muted center' }, E('Rounds played: ' + saved.round, '已玩轮数：' + saved.round)),
          h('div', { class: 'card' },
            h('h2', null, E('Drawing on two devices?', '用两台设备画画？')),
            h('p', null, E('Pick the same prompt on both devices. Each of you draws in your own pad and taps Save drawing (PNG). Share one PNG, then choose both pictures on one device to compare and vote.', '两台设备选同一个题目。各自在自己的画板画，点「保存画作（PNG）」。分享其中一张图片，再在同一台设备选择两张图片，一起比较和投票。')),
            h('button', { class: 'btn', onclick: function () { vote(null, true); } }, '🖼️ ' + L('Compare saved drawings', '比较已保存的画作'))),
          h('div', { class: 'card' },
            h('h2', null, '1. ', E('What do we draw?', '我们画什么？')),
            h('p', null, h('button', { class: 'btn', onclick: function () { st.prompt = d.prompts[Math.floor(Math.random() * d.prompts.length)]; paint(); } }, '🎲 ' + L('Surprise me!', '给我一个惊喜！'))),
            h('div', { class: 'pt-prompts' }, d.prompts.map(function (pr) {
              return h('button', { class: 'pt-prompt' + (st.prompt === pr ? ' on' : ''), onclick: function () { st.prompt = pr; paint(); } }, h('span', { class: 'pt-tile-i' }, pr.icon), E(pr.en, pr.zh));
            }))),
          h('div', { class: 'card' },
            h('h2', null, '2. ', E('A twist? (optional)', '加一个特别规则？（自选）')),
            h('div', { class: 'pt-chips' }, d.twists.map(function (tw) {
              return h('button', { class: 'pt-chipb' + (st.twist === tw ? ' on' : ''), onclick: function () { st.twist = tw; paint(); } }, E(tw.en, tw.zh));
            }), h('button', { class: 'pt-chipb', onclick: function () { st.twist = d.twists[1 + Math.floor(Math.random() * (d.twists.length - 1))]; paint(); } }, '🎲 ' + L('Random twist', '随机规则')))),
          h('div', { class: 'card' },
            h('h2', null, '3. ', E('How long?', '画多久？')),
            h('div', { class: 'pt-chips' }, [1, 2, 3, 5].map(function (m) {
              return h('button', { class: 'pt-chipb' + (st.mins === m ? ' on' : ''), onclick: function () { st.mins = m; paint(); } }, L(m + ' min', m + ' 分钟'));
            })),
            h('h2', null, '4. ', E('Where do we draw?', '在哪里画？')),
            h('div', { class: 'pt-chips' },
              h('button', { class: 'pt-chipb' + (!st.paper ? ' on' : ''), onclick: function () { st.paper = false; paint(); } }, '📱 ' + L('Here: two drawing pads', '这里：两个画板')),
              h('button', { class: 'pt-chipb' + (st.paper ? ' on' : ''), onclick: function () { st.paper = true; paint(); } }, '📝 ' + L('On paper (just the timer)', '在纸上（只用计时器）')))),
          h('p', { class: 'center' }, h('button', { class: 'btn big', disabled: st.prompt ? null : true, onclick: function () { drawRound(); } }, st.prompt ? '🎨 ' + L('Ready, set, draw!', '预备，开始画！') : L('Pick what to draw first', '先选画什么'))),
          T().S.who === 'roy' ? h('p', { class: 'center pt-chips' },
            h('button', { class: 'btn big', disabled: st.prompt ? null : true, onclick: function () {
              window.PartyPair.start(d.prompts.indexOf(st.prompt), d.twists.indexOf(st.twist), st.mins, DATA);
            } }, E('Start iPad + Mac round', '开始 iPad + Mac 比赛')),
            window.PartyPair.active() ? h('a', { class: 'step-link', href: '#/party/judge' }, E('Open judging on this Mac', '在此电脑上打开评审')) : null) : null,
          saved.round ? h('p', { class: 'center' }, h('button', { class: 'btn ghost', onclick: function () { if (confirm(L('Start the contest score again from 0 : 0?', '画画比赛从 0 : 0 重新开始？'))) { saved = { sc: [0, 0], round: 0 }; save(); paint(); } } }, '🔄 ' + L('New contest', '新比赛'))) : null);
      }
      T().show(backBtn(), head('🎨', 'Drawing Contest', '画画比赛', n[0] + ' vs ' + n[1] + '. Same idea, same time. Then we vote!', n[0] + ' 对 ' + n[1] + '。同一个题目，同样的时间。然后投票！'), area);
      paint();
    }
    function drawRound() {
      var pads = st.paper ? null : [pad(n[0], 0), pad(n[1], 1)], left = st.mins * 60, timerEl = h('div', { class: 'pt-timer' }), iv = null, over = false;
      function fmt(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
      function tick() {
        timerEl.textContent = '⏱ ' + fmt(left);
        timerEl.classList.toggle('hurry', left <= 10);
        if (left <= 10 && left > 0) beep(880, 90);
        if (left <= 0) return finish();
        left--;
      }
      function finish() {
        if (over) return; over = true; clearInterval(iv);
        beep(440, 300); setTimeout(function () { beep(330, 500); }, 300);
        timerEl.textContent = '⏰ ' + L('Pens down!', '停笔！');
        if (pads) pads.forEach(function (x) { x.lock(); });
        T().clear(doneWrap);
        T().add(doneWrap, h('button', { class: 'btn big', onclick: function () { vote(pads); } }, '🗳️ ' + L('Time to vote', '开始投票')), pads ? h('button', { class: 'btn ghost', onclick: function () { vote(pads, true); } }, '🖼️ ' + L('Compare across devices', '比较不同设备的画作')) : null);
      }
      var doneBtn = h('button', { class: 'btn', onclick: function () { if (confirm(L('Finished early? Stop the timer now?', '提前画完了？现在停止计时？'))) finish(); } }, '🏁 ' + L('We finished', '我们画完了'));
      var doneWrap = h('p', { class: 'center' }, doneBtn);
      T().show(
        h('div', { class: 'pt-drawtop' },
          h('div', { class: 'pt-drawprompt' }, h('span', { class: 'pt-tile-i' }, st.prompt.icon), h('div', null, h('b', null, E(st.prompt.en, st.prompt.zh)),
            st.twist !== d.twists[0] ? h('div', { class: 'small' }, '✨ ', E(st.twist.en, st.twist.zh)) : null)),
          timerEl),
        pads ? h('div', { class: 'pt-pads' }, pads[0].el, pads[1].el) : h('div', { class: 'card center pt-paper' }, h('div', { class: 'pt-big' }, '📝'), h('p', null, E('Draw on your paper. When the time is up, hold your pictures up and vote!', '在纸上画。时间到了，举起你们的画，然后投票！'))),
        doneWrap);
      T().S.cleanup = function () { clearInterval(iv); };
      tick(); iv = setInterval(tick, 1000);
    }
    function vote(pads, imports, paired, beforeScore) {
      var cats = d.categories, pick = cats.map(function () { return null; }), area = h('div');
      var pics = paired || (pads ? pads.map(function (x) { return x.empty() ? null : x.cv.toDataURL('image/png'); }) : imports ? [null, null] : null);
      var busy = [false, false], errors = ['', ''];
      function canVote() { return (!imports || (pics.every(Boolean) && !busy.some(Boolean))) && pick.indexOf(null) === -1; }
      function loadPicture(p, file) {
        if (!file) return;
        if (!/[.](png|jpe?g|webp)$/i.test(file.name) || file.size > 12 * 1024 * 1024) {
          errors[p] = L('Choose a PNG, JPEG or WebP below 12 MB.', '请选择小于 12 MB 的 PNG、JPEG 或 WebP 图片。');
          paint(); return;
        }
        busy[p] = true; errors[p] = ''; paint();
        var url = URL.createObjectURL(file), im = new Image();
        function failed() {
          URL.revokeObjectURL(url); busy[p] = false;
          errors[p] = L('That picture could not open. Try a PNG or a screenshot.', '打不开这张图片。请尝试 PNG 或屏幕截图。');
          paint();
        }
        im.onerror = failed;
        im.onload = function () {
          try {
            var c = document.createElement('canvas'); c.width = 900; c.height = 675;
            var x = c.getContext('2d'), r = Math.min(c.width / im.naturalWidth, c.height / im.naturalHeight);
            var w = im.naturalWidth * r, hh = im.naturalHeight * r;
            x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
            x.drawImage(im, (c.width - w) / 2, (c.height - hh) / 2, w, hh);
            pics[p] = c.toDataURL('image/jpeg', 0.92);
          } catch (_) { failed(); return; }
          URL.revokeObjectURL(url); busy[p] = false; paint();
        };
        im.src = url;
      }
      function pictureCards(withPickers) {
        return pics ? h('div', { class: 'pt-pads view' }, [0, 1].map(function (p) {
          return h('figure', { class: 'pt-pad p' + p },
            h('div', { class: 'pt-pad-name' }, (p ? '🦁 ' : '🐱 ') + n[p]),
            pics[p] ? h('img', { src: pics[p], alt: L(n[p] + "'s drawing", n[p] + ' 的画') }) :
              h('p', { class: 'muted' }, E('No drawing on this device yet.', '这台设备还没有这张画。')),
            withPickers && imports ? h('label', { class: 'step-link' }, E('Choose picture', '选择图片'), ': ' + n[p], ' ',
              h('input', { type: 'file', accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp', disabled: busy[p] ? true : null,
                onchange: function (e) { loadPicture(p, e.target.files[0]); } })) : null,
            withPickers && errors[p] ? h('p', { role: 'alert', class: 'muted' }, errors[p]) : null);
        })) : null;
      }
      function paint() {
        T().clear(area);
        T().add(area,
          pictureCards(true),
          imports ? h('p', { class: 'muted' }, E('Pictures stay on this device. You can also choose screenshots of a round you already drew.', '图片只留在这台设备上。也可以选已画完那一轮的截图。')) : null,
          h('div', { class: 'card' }, h('h2', null, E('Vote! Who wins each one?', '投票！每一项谁赢？')),
            cats.map(function (c, i) {
              return h('div', { class: 'pt-vote' }, h('div', { class: 'pt-vote-t' }, c.icon + ' ', E(c.en, c.zh)),
                h('div', { class: 'pt-vote-b' }, [0, 2, 1].map(function (v) {
                  var lab = v === 2 ? L('Tie', '平手') : n[v];
                  return h('button', { class: 'pt-chipb' + (v < 2 ? ' p' + v : '') + (pick[i] === v ? ' on' : ''), onclick: function () { pick[i] = v; paint(); } }, lab);
                })));
            })),
          h('p', { class: 'center' }, h('button', { class: 'btn big', disabled: canVote() ? null : true, onclick: result }, pick.indexOf(null) >= 0 ? L('Vote on all ' + cats.length + ' first', '先投完 ' + cats.length + ' 项') : '🏆 ' + L('Who won this round?', '这一轮谁赢了？'))));
      }
      function result() {
        if (!canVote() || (beforeScore && !beforeScore())) return;
        var sc = [0, 0];
        pick.forEach(function (v) { if (v === 2) { sc[0]++; sc[1]++; } else sc[v]++; });
        saved.sc[0] += sc[0]; saved.sc[1] += sc[1]; saved.round++; save();
        addCup(0, sc[0]); addCup(1, sc[1]);
        T().clear(area);
        T().add(area,
          pictureCards(false),
          winnerBox(sc),
          h('p', { class: 'center muted' }, E('Contest so far', '目前总分'), ': ' + n[0] + ' ' + saved.sc[0] + ' : ' + saved.sc[1] + ' ' + n[1]),
          h('p', { class: 'center' },
            pics && pics.every(Boolean) ? h('button', { class: 'btn ghost', onclick: function () { savePics(pics); } }, '💾 ' + L('Save both pictures', '保存两张画')) : null, ' ',
            h('button', { class: 'btn big', onclick: function () { st.prompt = null; setup(); } }, '🎨 ' + L('Next round', '下一轮'))));
      }
      T().show(imports ? h('button', { class: 'back', onclick: setup }, E('← Back to Drawing Contest', '← 回到画画比赛')) : null,
        imports ? head('🖼️', 'Compare drawings', '比较画作', 'Open one drawing for each person. Compare them, then vote together.', '每人选择一张画。一起比较，再一起投票。') :
          head('🗳️', 'Vote time!', '投票时间！', 'Be fair and be kind. Every picture is great!', '要公平，也要友善。每张画都很棒！'), area);
      paint();
    }
    function savePics(pics) {
      var c = document.createElement('canvas'), W = 900, H = 675; c.width = W * 2 + 60; c.height = H + 120;
      var x = c.getContext('2d'); x.fillStyle = '#fff6c8'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#3d2a00'; x.font = 'bold 40px sans-serif'; x.textAlign = 'center';
      x.fillText(st.prompt ? st.prompt.en : '', c.width / 2, 55);
      var left = 2;
      pics.forEach(function (src, p) {
        var im = new Image(); im.onload = function () {
          x.drawImage(im, 20 + p * (W + 20), 90, W, H);
          x.font = 'bold 32px sans-serif'; x.fillText(names()[p], 20 + p * (W + 20) + W / 2, H + 112);
          if (--left === 0) {
            downloadDrawing(c.toDataURL('image/jpeg', 0.9), 'drawing-contest-' + todayISO() + '.jpg');
          }
        }; im.src = src;
      });
    }
    if (readyPics) { st.prompt = readyPrompt; vote(null, false, readyPics, beforeScore); } else setup();
  }

  /* ================= Holiday fun ================= */
  function renderHoliday() {
    var d = DATA, key = T().key('party_holiday');
    var hs = (function () { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } })();
    hs.bingo = hs.bingo || []; hs.done = hs.done || {}; hs.card = hs.card || '';
    function save() { try { localStorage.setItem(key, JSON.stringify(hs)); } catch (e) {} }
    var area = h('div');
    function lines() {
      var L3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
      return L3.filter(function (l) { return l.every(function (i) { return hs.bingo.indexOf(i) >= 0; }); }).length;
    }
    function paint() {
      T().clear(area);
      var nl = lines();
      var card = h('textarea', { class: 'pt-card-text', rows: 5, maxlength: 600, placeholder: L('Dear Roy, I am in Phuket. Today I ...', '亲爱的 Roy，我在普吉。今天我……') });
      card.value = hs.card;
      card.oninput = function () { hs.card = card.value; save(); chk(); };
      var chkBox = h('div', { class: 'pt-check' });
      function chk() {
        var t = card.value.trim(), sents = t.split(/[.!?]+/).filter(function (s) { return s.trim().length > 2; }).length;
        T().clear(chkBox);
        T().add(chkBox,
          h('span', { class: /^[A-Z]/.test(t) ? 'ok' : '' }, (/^[A-Z]/.test(t) ? '✅ ' : '⬜ ') + L('Capital letter', '大写字母')),
          h('span', { class: /[.!?]$/.test(t) ? 'ok' : '' }, (/[.!?]$/.test(t) ? '✅ ' : '⬜ ') + L('Full stop at the end', '句末有句号')),
          h('span', { class: sents >= 3 ? 'ok' : '' }, (sents >= 3 ? '✅ ' : '⬜ ') + L('3 sentences', '3 个句子') + ' (' + sents + ')'));
      }
      chk();
      T().add(area,
        h('div', { class: 'card' },
          h('h2', null, '🏖️ ', E('Beach bingo', '海滩宾果')),
          h('p', { class: 'muted' }, E('Tap a square when you see it on your trip. Get 3 in a row for BINGO!', '旅行中看到了就点一下格子。连成 3 个就是宾果！')),
          h('div', { class: 'pt-bingo' }, d.bingo.map(function (b, i) {
            var on2 = hs.bingo.indexOf(i) >= 0;
            return h('button', { class: 'pt-bsq' + (on2 ? ' on' : ''), onclick: function () {
              var was = lines();
              if (on2) hs.bingo.splice(hs.bingo.indexOf(i), 1); else hs.bingo.push(i);
              save(); if (lines() > was) { confetti(); cheer(); } paint();
            } }, h('span', { class: 'pt-tile-i' }, b.icon), E(b.en, b.zh));
          })),
          nl ? h('p', { class: 'pt-bingo-msg' }, '🎉 BINGO! ' + (nl > 1 ? '× ' + nl : '')) : null),
        h('div', { class: 'card' },
          h('h2', null, '✨ ', E('Little holiday activities', '假期小活动')),
          h('p', { class: 'muted' }, E('All optional. Tick the ones you do.', '都是自选的。做了就打勾。')),
          d.holiday.map(function (a) {
            var done = !!hs.done[a.id];
            return h('div', { class: 'pt-hol' + (done ? ' done' : '') },
              h('span', { class: 'pt-tile-i' }, a.icon),
              h('div', { class: 'pt-hol-t' }, h('b', null, bi(a.title)), h('div', { class: 'small' }, bi(a.text))),
              h('button', { class: 'pt-chipb' + (done ? ' on' : ''), onclick: function () { if (done) delete hs.done[a.id]; else { hs.done[a.id] = todayISO(); cheer(); } save(); paint(); } }, done ? '✅ ' + L('Done', '完成') : L('I did it', '我做了')));
          })),
        h('div', { class: 'card' },
          h('h2', null, '💌 ', E('A postcard to Roy', '给 Roy 的明信片')),
          h('p', { class: 'muted' }, E('Write 3 sentences about your holiday. Where are you? What did you do? What did you eat?', '写 3 句话说说你的假期。你在哪里？做了什么？吃了什么？')),
          card, chkBox,
          hs.sent ? h('p', { class: 'small muted' }, '📮 ' + L('Last sent: ', '上次发送：') + hs.sent) : null,
          h('p', null, h('button', { class: 'btn', onclick: function () {
            var t = card.value.trim(); if (t.length < 10) { alert(L('Write a little more first!', '先多写一点！')); return; }
            T().queue({ id: 'postcard-' + Date.now(), week: 'holiday', activity: 'Postcard to Roy', missed: t });
            hs.sent = new Date().toLocaleString(); save(); cheer(); paint();
          } }, '📮 ' + L('Send to Roy', '发给 Roy')))));
    }
    T().show(backBtn(), head('🏖️', 'Holiday fun', '假期活动', 'Have a wonderful holiday! See you again on 3 January.', '假期愉快！1 月 3 日见。'), area);
    paint();
  }

  /* ================= hooks for app.js ================= */
  function render(parts) {
    if (!cfg()) return T().show(T().backLink(), h('p', null, '…'));
    T().show(h('p', { class: 'muted' }, '…'));
    ready(function () {
      if (!DATA) return T().show(T().backLink(), h('div', { class: 'card empty' }, E('The party could not load. Check the internet and try again.', '派对页面没有加载。请检查网络再试。')));
      var p = parts[1];
      if (p === 'pair' || p === 'judge') return window.PartyPair.open(parts, DATA, pad, renderDraw);
      if (p === 'buzz') renderBuzz(); else if (p === 'memory') renderMemory(); else if (p === 'wheel') renderWheel();
      else if (p === 'draw') renderDraw(); else if (p === 'holiday') renderHoliday(); else renderHub();
    });
  }
  /* a step on the party day's plan */
  function dayStep(date) {
    var c = cfg(); if (!c || date !== c.from) return null;
    return h('li', { class: 'pt-step' }, h('div', { class: 'step-t' }, '🎉 ', E('After the learning: party time with Roy! Games and a drawing contest.', '学完以后：和 Roy 的派对时间！游戏和画画比赛。')),
      h('div', { class: 'step-links' },
        h('a', { class: 'step-link go', href: '#/party' }, '🎉 ' + L('Party page', '派对页面')),
        h('a', { class: 'step-link', href: '#/party/draw' }, '🎨 ' + L('Drawing contest', '画画比赛')),
        h('a', { class: 'step-link', href: '#/party/buzz' }, '🔔 ' + L('Buzzer quiz', '抢答大战'))));
  }
  /* a card at the top of Today */
  function todayCard() {
    var c = cfg(), t = todayISO(); if (!c || t > c.until) return null;
    var party = t <= c.from;
    return h('a', { class: 'card pt-today', href: party ? '#/party' : '#/party/holiday' },
      h('span', { class: 'pt-today-i' }, party ? '🎉' : '🏖️'),
      h('div', null, h('b', null, party ? E('Last class party with Roy!', '和 Roy 的最后一节课派对！') : E('Holiday fun', '假期活动')),
        h('div', { class: 'small muted' }, party ? E('Learn for about 30 minutes, then games and a drawing contest.', '先学大约 30 分钟，然后玩游戏、比赛画画。') : E('Beach bingo, a holiday sketchbook and a postcard to Roy.', '海滩宾果、假期画本，还有给 Roy 的明信片。'))),
      h('span', { class: 'pt-today-go' }, '→'));
  }
  window.TutParty = { on: on, render: render, dayStep: dayStep, todayCard: todayCard };
})();
