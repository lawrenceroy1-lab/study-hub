/* Comic strip: "My Journey So Far in Chiang Mai" (Lyra, 9 Dec 2026).
   Four panels (Lawrence, 9 Dec). In each one she draws (finger or Apple Pencil) and writes English in speech, thought and story boxes.
   Saved on the device all the time. "Send to Lawrence" (and leaving a changed panel) sends the panel to the
   score sheet as rows with week "comic"; the picture is split into parts of under 18,000 characters
   (a test on 9 Dec showed 20,000 arrive whole, 40,000 do not). Lawrence sees the comic in his teacher login.
   Uses the helpers that app.js shares in window.TUT. */
(function () {
  'use strict';
  var W = 1200, HH = 900;                 /* drawing size (4:3) */
  var SEND_W = 800, SEND_H = 600, PART = 17000;

  var PANELS = [
    { icon: '🏫', en: 'Lyra at school', zh: 'Lyra 在学校',
      q: { en: 'Draw your school day in Chiang Mai. Who is with you? What are you doing? What do people say?', zh: '画出你在清迈学校的一天。谁和你在一起？你们在做什么？大家说了什么？' },
      starts: ['In August, I started at my new school.', 'Hi, I\'m Lyra. I\'m new here.', 'Can I sit here?', 'My favourite lesson is ...'],
      words: [['classmate', '同学'], ['teacher', '老师'], ['lesson', '课'], ['break time', '课间休息'], ['nervous', '紧张'], ['friendly', '友好的']],
      bubbles: [{ type: 'box', x: 3, y: 3, w: 48 }, { type: 'say', x: 54, y: 40, w: 42 }] },
    { icon: '🛍️', en: 'Lyra at Central Festival', zh: 'Lyra 在 Central Festival',
      q: { en: 'What do you do at Central Festival? Shopping, food, the cinema? Draw it and write what you say.', zh: '你在 Central Festival 做什么？购物、吃东西、看电影？画出来，再写下你说的话。' },
      starts: ['Let\'s get bubble tea!', 'How much is this?', 'I want to buy ...', 'This shop is my favourite.'],
      words: [['shopping mall', '商场'], ['bubble tea', '珍珠奶茶'], ['cinema', '电影院'], ['How much?', '多少钱？'], ['delicious', '好吃的'], ['buy', '买']],
      bubbles: [{ type: 'box', x: 3, y: 3, w: 46 }, { type: 'say', x: 52, y: 40, w: 44 }] },
    { icon: '🏠', en: 'Lyra at home', zh: 'Lyra 在家',
      q: { en: 'What do you do at home after school? Who is there? What comes to your mind? (Use a thought bubble.)', zh: '放学后你在家做什么？谁在家？你心里在想什么？（用想法框。）' },
      starts: ['I\'m home!', 'What\'s for dinner?', 'I miss ...', 'I hope I can ...'],
      words: [['bedroom', '卧室'], ['dinner', '晚饭'], ['homework', '作业'], ['miss', '想念'], ['hope', '希望'], ['tired', '累']],
      bubbles: [{ type: 'say', x: 4, y: 4, w: 42 }, { type: 'think', x: 54, y: 36, w: 40 }] },
    { icon: '💬', en: 'With my friends', zh: '和朋友在一起',
      q: { en: 'Who do you talk to? Draw a conversation with your friends that you remember. Write what each person said, in order.', zh: '你常和谁聊天？画出一次你记得的和朋友的对话。按顺序写出每个人说的话。' },
      starts: ['Where are you from?', 'I\'m from ...', 'Do you want to hang out?', 'That was so funny!'],
      words: [['said', '说'], ['asked', '问'], ['answered', '回答'], ['laughed', '笑了'], ['friend', '朋友'], ['funny', '好笑的']],
      bubbles: [{ type: 'say', x: 3, y: 4, w: 40 }, { type: 'say', x: 56, y: 24, w: 40 }, { type: 'say', x: 3, y: 50, w: 40 }] }
  ];
  var TITLE = 'My Journey So Far in Chiang Mai';

  var COLS = ['#212529', '#ffffff', '#868e96', '#e03131', '#f06595', '#fd7e14', '#fcc419', '#94d82d', '#2f9e44', '#12b886',
    '#4dabf7', '#1c7ed6', '#7048e8', '#ae3ec9', '#8d5524', '#c68642', '#e0ac69', '#ffdbac'];
  var STICKERS = ['😀', '😊', '😂', '😮', '😢', '😍', '🤔', '😴', '👋', '👍', '❤️', '⭐', '✨', '🏫', '📚', '✏️', '🎒', '🛍️', '🧋', '🍜',
    '🍦', '🍕', '🎬', '🏠', '🛏️', '🐶', '🐱', '✈️', '🛵', '🚗', '🐘', '🌸', '🌴', '☀️', '🌧️', '📱', '🎧', '🎁'];

  function T() { return window.TUT; }
  /* CFG: null = the comic; otherwise a one-panel "drawing of the day" { key, panels, daily: {date, ...} } */
  var CFG = null;
  function PL() { return CFG ? CFG.panels : PANELS; }
  var leaveHook = null;
  window.addEventListener('pagehide', function () { if (leaveHook) leaveHook(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && leaveHook) leaveHook(); });

  /* ---------------- saved state ---------------- */
  function ownKey() { return CFG ? CFG.key : T().key('comic'); }
  function studentKey() { return 'tut_' + window.STUDENT_ID + '_comic'; }
  function blankPanel(i) {
    return { ops: [], redo: [], bg: null, rev: 0, sentRev: 0,
      bubbles: PL()[i].bubbles.map(function (b, k) { return { id: 'b' + k, type: b.type, x: b.x, y: b.y, w: b.w, text: '', tail: b.type === 'say' ? (b.x > 40 ? 'r' : 'l') : '' }; }) };
  }
  function load(k) {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(k || ownKey())); } catch (e) {}
    if (!v || !Array.isArray(v.panels)) v = { title: TITLE, panels: [], cur: 0 };
    for (var i = 0; i < PL().length; i++) if (!v.panels[i]) v.panels[i] = blankPanel(i);
    v.panels.forEach(function (p) { p.redo = p.redo || []; p.ops = p.ops || []; p.bubbles = p.bubbles || []; });
    return v;
  }
  var C = null;                            /* the comic being edited */
  function save() {
    var copy = JSON.stringify(C, function (k, v) { return k === 'redo' ? undefined : v; });
    try { localStorage.setItem(ownKey(), copy); return true; } catch (e) { return false; }
  }
  function started(p) { return p.ops.length > 0 || !!p.bg || p.bubbles.some(function (b) { return b.text.trim(); }); }

  /* ---------------- drawing engine ---------------- */
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function width(op, pr) { return op.pr ? Math.max(1, op.s * (0.35 + pr * 1.3)) : op.s; }
  function drawStroke(ctx, op) {
    var p = op.p, n = p.length / 3, pt = function (i) { return [p[i * 3], p[i * 3 + 1], p[i * 3 + 2] / 100]; };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = op.t === 'eraser' ? '#ffffff' : op.c;
    if (op.t === 'marker') ctx.globalAlpha = 0.45;
    if (n === 1) {
      var a = pt(0); ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(a[0], a[1], width(op, a[2]) / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); return;
    }
    if (op.t !== 'pen' || !op.pr) {        /* even width: one smooth path */
      ctx.lineWidth = op.s; ctx.beginPath();
      var s0 = pt(0); ctx.moveTo(s0[0], s0[1]);
      for (var i = 1; i < n - 1; i++) { var c = pt(i), m = mid(c, pt(i + 1)); ctx.quadraticCurveTo(c[0], c[1], m[0], m[1]); }
      var e = pt(n - 1); ctx.lineTo(e[0], e[1]); ctx.stroke();
    } else {                               /* Apple Pencil: width follows the pressure */
      var prev = pt(0);
      for (var j = 1; j < n; j++) {
        var cur = pt(j), from = j === 1 ? prev : mid(pt(j - 1), cur), to = j === n - 1 ? cur : mid(cur, pt(j + 1));
        ctx.lineWidth = width(op, cur[2]);
        ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.quadraticCurveTo(cur[0], cur[1], to[0], to[1]); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function hexRgb(c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function fill(ctx, x, y, color) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= HH) return;
    var img = ctx.getImageData(0, 0, W, HH), d = img.data, i0 = (y * W + x) * 4;
    var r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2], rgb = hexRgb(color), TOL = 60;
    if (Math.abs(r0 - rgb[0]) + Math.abs(g0 - rgb[1]) + Math.abs(b0 - rgb[2]) < 6) return;
    var mask = new Uint8Array(W * HH), stack = [x, y];
    function same(i) { var k = i * 4; return Math.abs(d[k] - r0) + Math.abs(d[k + 1] - g0) + Math.abs(d[k + 2] - b0) <= TOL; }
    while (stack.length) {
      var sy = stack.pop(), sx = stack.pop(), lx = sx;
      while (lx > 0 && !mask[sy * W + lx - 1] && same(sy * W + lx - 1)) lx--;
      var upOpen = false, dnOpen = false;
      for (var cx = lx; cx < W; cx++) {
        var idx = sy * W + cx;
        if (mask[idx] || !same(idx)) break;
        mask[idx] = 1;
        if (sy > 0) { var u = idx - W; if (!mask[u] && same(u)) { if (!upOpen) { stack.push(cx, sy - 1); upOpen = true; } } else upOpen = false; }
        if (sy < HH - 1) { var dn = idx + W; if (!mask[dn] && same(dn)) { if (!dnOpen) { stack.push(cx, sy + 1); dnOpen = true; } } else dnOpen = false; }
      }
    }
    /* grow the fill by 1 pixel so no pale rim is left next to the lines */
    for (var yy = 0; yy < HH; yy++) for (var xx = 0; xx < W; xx++) {
      var q = yy * W + xx; if (mask[q] !== 1) continue;
      if (xx > 0 && !mask[q - 1]) mask[q - 1] = 2; if (xx < W - 1 && !mask[q + 1]) mask[q + 1] = 2;
      if (yy > 0 && !mask[q - W]) mask[q - W] = 2; if (yy < HH - 1 && !mask[q + W]) mask[q + W] = 2;
    }
    for (var z = 0; z < mask.length; z++) if (mask[z]) { var o = z * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }
  function stamp(ctx, op) {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = op.s + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.fillText(op.e, op.x, op.y); ctx.restore();
  }
  function runOp(ctx, op) {
    if (op.t === 'fill') fill(ctx, op.x, op.y, op.c);
    else if (op.t === 'sticker') stamp(ctx, op);
    else drawStroke(ctx, op);
  }
  var bgCache = {};
  function bgImage(src, done) {
    if (!src) return done(null);
    var im = bgCache[src];
    if (im && im.complete) return done(im);
    im = bgCache[src] = new Image();
    im.onload = function () { done(im); }; im.onerror = function () { done(null); };
    im.src = src;
  }
  function paintAll(ctx, p, done) {
    bgImage(p.bg, function (im) {
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, HH);
      if (im) ctx.drawImage(im, 0, 0, W, HH);
      p.ops.forEach(function (op) { runOp(ctx, op); });
      if (done) done();
    });
  }

  /* ---------------- speech, thought and story boxes ---------------- */
  /* Text size follows the panel width (em on a font size set from the width), so the comic looks the same
     on an iPad, a phone and a computer. Long text makes the letters smaller, never spills out. */
  function sizeStage(stage) {
    var w = stage.clientWidth || 600;
    stage.style.fontSize = (w * 0.027) + 'px';
  }
  function fitBubble(el, stage) {
    var inner = el.querySelector('.cm-txt'); if (!inner) return;
    var sh = stage.clientHeight || 1, fs = 1;
    inner.style.fontSize = '1em';
    while (el.offsetHeight > sh * 0.46 && fs > 0.56) { fs -= 0.06; inner.style.fontSize = fs + 'em'; }
  }
  function clampBubble(el, b, stage) {
    var sh = stage.clientHeight || 1, hp = el.offsetHeight / sh * 100;
    b.x = Math.max(0, Math.min(100 - b.w, b.x));
    b.y = Math.max(0, Math.min(100 - hp - 1, b.y));
    el.style.left = b.x + '%'; el.style.top = b.y + '%';
  }
  function bubbleEl(b, editing) {
    var h = T().h, L = T().L;
    var txt = b.text.trim();
    var el = h('div', { class: 'cm-bub cm-' + b.type + (b.tail ? ' tail-' + b.tail : '') + (txt ? '' : ' empty'), style: 'left:' + b.x + '%;top:' + b.y + '%;width:' + b.w + '%' },
      h('div', { class: 'cm-txt' }, txt || (editing ? '✏️ ' + L('Tap to write', '点这里写') : '')),
      b.type === 'think' ? [h('i', { class: 'cm-dot d1' }), h('i', { class: 'cm-dot d2' })] : null);
    return el;
  }
  function placeBubbles(stage, bubbles, editing) {
    [].slice.call(stage.querySelectorAll('.cm-bub')).forEach(function (x) { x.remove(); });
    var els = bubbles.filter(function (b) { return editing || b.text.trim(); }).map(function (b) {
      var el = bubbleEl(b, editing); el._b = b; stage.appendChild(el); return el;
    });
    els.forEach(function (el) { fitBubble(el, stage); if (editing) clampBubble(el, el._b, stage); });
    return els;
  }
  /* A finished panel (picture + boxes), for the whole-comic view and Lawrence's view. */
  function panelView(img, bubbles, label) {
    var h = T().h;
    var stage = h('div', { class: 'cm-stage view' }, img ? h('img', { src: img, alt: label || '' }) : h('canvas', { width: W, height: HH }));
    var lay = function () { if (!stage.isConnected) return; sizeStage(stage); placeBubbles(stage, bubbles, false); };
    setTimeout(lay, 0);
    if (window.ResizeObserver) new ResizeObserver(function () { lay(); }).observe(stage);
    return stage;
  }

  /* ---------------- sending to the score sheet ---------------- */
  function snapshot(p, done) {
    var big = document.createElement('canvas'); big.width = W; big.height = HH;
    paintAll(big.getContext('2d'), p, function () {
      var cv = document.createElement('canvas'); cv.width = SEND_W; cv.height = SEND_H;
      var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, SEND_W, SEND_H); x.drawImage(big, 0, 0, SEND_W, SEND_H);
      var q = 0.72, url = cv.toDataURL('image/jpeg', q);
      while (url.length > PART * 4 && q > 0.3) { q -= 0.12; url = cv.toDataURL('image/jpeg', q); }
      if (url.length > PART * 4) { var s = document.createElement('canvas'); s.width = 560; s.height = 420; s.getContext('2d').drawImage(cv, 0, 0, 560, 420); url = s.toDataURL('image/jpeg', 0.5); }
      done(url);
    });
  }
  function sendPanel(i, done) {
    var p = C.panels[i];
    if (!started(p) || p.rev === p.sentRev || T().S.who === 'roy') { if (done) done(false); return; }
    var rev = p.rev;
    snapshot(p, function (img) {
      var said = p.bubbles.filter(function (b) { return b.text.trim(); });
      var sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      if (CFG && CFG.daily) {
        var dp = JSON.stringify({ k: 'daily:' + CFG.daily.date, t: CFG.daily.date + ' ' + CFG.daily.title.en, when: CFG.daily.date, b: said, img: img }), dn = Math.ceil(dp.length / PART);
        for (var j = 0; j < dn; j++) T().queue({ id: sid + '-' + (j + 1), week: 'drawing', activity: '🎨 Drawing of the day: ' + CFG.daily.date,
          missed: 'DRW|' + sid + '|' + (j + 1) + '/' + dn + '|' + dp.slice(j * PART, (j + 1) * PART) });
        p.sentRev = rev; save(); if (done) done(true); return;
      }
      var payload = JSON.stringify({ n: i + 1, t: C.title, b: said, img: img });
      var parts = Math.ceil(payload.length / PART);
      for (var k = 0; k < parts; k++) {
        T().queue({ id: sid + '-' + (k + 1), week: 'comic', activity: 'Comic: ' + PANELS[i].en + ' (panel ' + (i + 1) + ')',
          missed: 'CMX|' + sid + '|' + (i + 1) + '|' + (k + 1) + '/' + parts + '|' + payload.slice(k * PART, (k + 1) * PART) });
      }
      p.sentRev = rev; save();
      if (done) done(true);
    });
  }
  function sendAll(done) {
    var left = C.panels.map(function (_, i) { return i; }), any = false;
    (function next() { if (!left.length) return done && done(any); sendPanel(left.shift(), function (s) { any = any || s; next(); }); })();
  }
  /* Comic rows from the sheet (any device), newest version of each panel. */
  function remoteComic() {
    var rows = (T().remote().comic || []), groups = {};
    rows.forEach(function (r) {
      var m = /^CMX\|([^|]+)\|(\d+)\|(\d+)\/(\d+)\|([\s\S]*)$/.exec(r.data); if (!m) return;
      var g = groups[m[1]] = groups[m[1]] || { sid: m[1], when: r.when, of: +m[4], parts: {} };
      g.parts[m[3]] = m[5];
    });
    var best = {};
    Object.keys(groups).forEach(function (sid) {
      var g = groups[sid], s = '';
      for (var k = 1; k <= g.of; k++) { if (g.parts[k] == null) return; s += g.parts[k]; }
      var v; try { v = JSON.parse(s); } catch (e) { return; }
      v.when = g.when; v.sid = sid;
      if (!best[v.n] || best[v.n].sid < sid) best[v.n] = v;
    });
    return best;
  }

  /* ---------------- the editor ---------------- */
  function renderEditor(daily) {
    var t = T(), h = t.h, L = t.L, E = t.E;
    var PANELS = PL();
    C = load();
    var cur = Math.min(Math.max(C.cur || 0, 0), PANELS.length - 1);
    var tool = 'pen', color = '#212529', size = 6, sticker = '😀', selected = null;
    var page = h('div', { class: 'cm-page' });
    var cv = h('canvas', { class: 'cm-canvas', width: W, height: HH, 'aria-label': 'drawing area' });
    var ctx = cv.getContext('2d');
    var base = document.createElement('canvas'); base.width = W; base.height = HH;
    var bctx = base.getContext('2d');
    var stage = h('div', { class: 'cm-stage' }, cv);
    var nowTool = h('div', { class: 'cm-now' });
    var status = h('div', { class: 'cm-status small muted' });
    var sheet = h('div', { class: 'cm-sheet' });
    var tabs = h('div', { class: 'cm-tabs' }), promptBox = h('div'), toolbar = h('div', { class: 'cm-tools' }), bubbleBar = h('div', { class: 'cm-addbub' }), nav = h('div', { class: 'row center cm-nav' });
    var P = function () { return C.panels[cur]; };

    function changed() { P().rev = (P().rev || 0) + 1; if (!save()) squeeze(); paintStatus(); paintTabs(); }
    function squeeze() {             /* device storage full: flatten this panel's lines into one picture */
      var url = base.toDataURL('image/jpeg', 0.8);
      P().bg = url; P().ops = []; P().redo = [];
      if (!save()) status.textContent = '⚠️ ' + L('This iPad is full. Tap 📤 Send to Lawrence so your work is safe.', '这台设备存储满了。请点 📤 发给 Lawrence，保存你的作品。');
    }
    function paintStatus() {
      var p = P(), sent = p.rev === p.sentRev && started(p);
      status.textContent = '💾 ' + L('Saved on this device', '已保存在这台设备上') + (sent ? '  ·  📤 ' + L('Lawrence has this version', 'Lawrence 已收到这一版') : '');
    }
    function redrawBase(done) { paintAll(bctx, P(), function () { show(); if (done) done(); }); }
    function show(live) { ctx.globalAlpha = 1; ctx.drawImage(base, 0, 0); if (live) drawStroke(ctx, live); }

    /* --- pointer drawing, with palm rejection while the Apple Pencil is in use --- */
    var curOp = null, lastPen = 0, raf = 0;
    function pos(e) { var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * HH / r.height)]; }
    function pressure(e) { return e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5; }
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'pen') lastPen = Date.now();
      else if (e.pointerType === 'touch' && curOp && curOp.pen) return;           /* palm resting on the screen while the Pencil draws */
      if (curOp) end();                       /* a stroke that never got its "finger up": finish it, never get stuck */
      e.preventDefault(); deselect();
      var xy = pos(e);
      if (tool === 'fill') { var op = { t: 'fill', x: xy[0], y: xy[1], c: color }; P().ops.push(op); P().redo = []; fill(bctx, op.x, op.y, op.c); show(); changed(); return; }
      if (tool === 'sticker') { var so = { t: 'sticker', x: xy[0], y: xy[1], s: Math.max(40, size * 9), e: sticker }; P().ops.push(so); P().redo = []; stamp(bctx, so); show(); changed(); tool = 'pen'; paintTools(); return; }
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      curOp = { t: tool, c: color, s: tool === 'eraser' ? Math.max(size * 3, 24) : (tool === 'marker' ? Math.max(size * 2.5, 14) : size), pr: e.pointerType === 'pen' ? 1 : 0, pen: e.pointerType === 'pen', p: [xy[0], xy[1], Math.round(pressure(e) * 100)], id: e.pointerId };
      show(curOp);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!curOp || e.pointerId !== curOp.id) return;
      e.preventDefault();
      if (e.pointerType === 'pen') lastPen = Date.now();
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      if (!evs.length) evs = [e];
      evs.forEach(function (ev) {
        var xy = pos(ev), n = curOp.p.length;
        if (Math.abs(xy[0] - curOp.p[n - 3]) + Math.abs(xy[1] - curOp.p[n - 2]) < 2) return;
        curOp.p.push(xy[0], xy[1], Math.round(pressure(ev) * 100));
      });
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (curOp) show(curOp); });
    });
    function end(e) {
      if (!curOp || (e && e.pointerId !== curOp.id)) return;
      var op = curOp; curOp = null; delete op.id; delete op.pen;
      P().ops.push(op); P().redo = []; drawStroke(bctx, op); show(); changed();
    }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', end);

    /* --- toolbar --- */
    function paintTools() {
      var t2 = T(); t2.clear(toolbar);
      var toolBtn = function (id, label) { return h('button', { class: 'chip cm-tool' + (tool === id ? ' on' : ''), onclick: function () { tool = id; paintTools(); } }, label); };
      var row1 = h('div', { class: 'cm-trow' },
        toolBtn('pen', '✏️ ' + L('Pen', '笔')), toolBtn('marker', '🖍️ ' + L('Marker', '马克笔')), toolBtn('fill', '🪣 ' + L('Fill', '填色')),
        toolBtn('eraser', '🧽 ' + L('Eraser', '橡皮')), toolBtn('sticker', '⭐ ' + L('Stickers', '贴纸')),
        h('button', { class: 'chip cm-tool', disabled: !P().ops.length, onclick: function () { if (!P().ops.length) return; P().redo.push(P().ops.pop()); redrawBase(); changed(); paintTools(); } }, '↩️ ' + L('Undo', '撤销')),
        h('button', { class: 'chip cm-tool', disabled: !P().redo.length, onclick: function () { if (!P().redo.length) return; var op = P().redo.pop(); P().ops.push(op); runOp(bctx, op); show(); changed(); paintTools(); } }, '↪️ ' + L('Redo', '重做')),
        h('button', { class: 'chip cm-tool', onclick: function () { if (!confirm(L('Clear the drawing in this panel? (Your words stay.)', '清除这一格的画吗？（文字会保留。）'))) return; P().ops = []; P().redo = []; P().bg = null; redrawBase(); changed(); paintTools(); } }, '🗑️ ' + L('Clear', '清除')));
      var sw = h('div', { class: 'cm-trow cm-cols' }, COLS.map(function (c) {
        return h('button', { class: 'cm-sw' + (color === c && tool !== 'eraser' ? ' on' : ''), style: 'background:' + c, 'aria-label': 'colour ' + c, onclick: function () { color = c; if (tool === 'eraser' || tool === 'sticker') tool = 'pen'; paintTools(); } });
      }));
      var pickr = h('input', { type: 'color', class: 'cm-pick', value: color, 'aria-label': 'more colours', title: L('More colours', '更多颜色') });
      pickr.addEventListener('input', function () { color = pickr.value; if (tool === 'eraser' || tool === 'sticker') tool = 'pen'; });
      pickr.addEventListener('change', function () { paintTools(); });
      sw.appendChild(h('label', { class: 'cm-more' }, '🎨', pickr));
      var dot = h('span', { class: 'cm-dotprev', style: 'width:' + Math.min(44, size + 2) + 'px;height:' + Math.min(44, size + 2) + 'px;background:' + (tool === 'eraser' ? '#fff' : color) });
      var range = h('input', { type: 'range', min: 1, max: 40, value: size, class: 'cm-size', 'aria-label': 'size' });
      range.addEventListener('input', function () { size = +range.value; dot.style.width = dot.style.height = Math.min(44, size + 2) + 'px'; });
      var row3 = h('div', { class: 'cm-trow cm-sizerow' }, h('span', { class: 'small' }, L('Size', '粗细')), range, h('span', { class: 'cm-dotbox' }, dot));
      var st = tool === 'sticker' ? h('div', { class: 'cm-trow cm-stickers' }, STICKERS.map(function (s) {
        return h('button', { class: 'cm-stk' + (s === sticker ? ' on' : ''), onclick: function () { sticker = s; paintTools(); } }, s);
      }), h('div', { class: 'small muted cm-full' }, L('Pick a sticker, then tap the picture once. Then you are back to the pen.', '选一个贴纸，再点一下画面。之后会回到笔。'))) : null;
      var tip = tool === 'fill' ? h('div', { class: 'small muted' }, L('Tap inside a shape to colour it in. Close the lines first!', '点一个图形里面给它上色。先把线条连好！')) : null;
      t2.add(toolbar, [row1, sw, row3, st, tip]);
      var names = { pen: ['✏️ Pen', '✏️ 笔'], marker: ['🖍️ Marker', '🖍️ 马克笔'], fill: ['🪣 Fill (tap a shape to colour it)', '🪣 填色（点图形上色）'], eraser: ['🧽 Eraser', '🧽 橡皮'], sticker: ['⭐ Sticker (tap once)', '⭐ 贴纸（点一下）'] };
      nowTool.textContent = L('Now using: ' + names[tool][0], '正在用：' + names[tool][1]);
    }

    /* --- the boxes she writes in --- */
    function paintBubbles() {
      sizeStage(stage);
      placeBubbles(stage, P().bubbles, true).forEach(function (el) {
        var b = el._b;
        if (selected === b) el.classList.add('sel');
        var sx, sy, bx, by, moved = false, pid = null;
        el.addEventListener('pointerdown', function (e) {
          e.preventDefault(); e.stopPropagation(); pid = e.pointerId; moved = false;
          try { el.setPointerCapture(e.pointerId); } catch (err) {}
          sx = e.clientX; sy = e.clientY; bx = b.x; by = b.y;
        });
        el.addEventListener('pointermove', function (e) {
          if (pid !== e.pointerId) return;
          var r = stage.getBoundingClientRect(), dx = (e.clientX - sx) / r.width * 100, dy = (e.clientY - sy) / r.height * 100;
          if (!moved && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 8) return;
          moved = true; b.x = bx + dx; b.y = by + dy; clampBubble(el, b, stage);
        });
        var up = function (e) {
          if (pid !== e.pointerId) return; pid = null;
          if (moved) { changed(); } else select(b);
        };
        el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      });
    }
    function deselect() { if (selected) { selected = null; paintSheet(); paintBubbles(); } }
    function select(b) { selected = b; paintBubbles(); paintSheet(true); }
    function addBubble(type) {
      var b = { id: 'b' + Date.now().toString(36), type: type, x: type === 'box' ? 3 : 30, y: type === 'box' ? 3 : 30, w: type === 'box' ? 48 : 40, text: '', tail: type === 'say' ? 'l' : '' };
      P().bubbles.push(b); changed(); select(b);
    }
    function checkTips(s) {
      s = s.trim(); if (!s) return [];
      var out = [];
      if (!/^[A-Z"'“‘(0-9]/.test(s)) out.push(L('Start with a capital letter.', '开头用大写字母。'));
      if (!/[.!?…"'”’)]$/.test(s)) out.push(L('End with . ! or ?', '结尾加上 . ! 或 ?'));
      if (/(^|\s)i(\s|'|’|$)/.test(s)) out.push(L('"I" is always a capital letter.', '“I”（我）永远要大写。'));
      return out;
    }
    function paintSheet(focus) {
      T().clear(sheet);
      if (!selected) { sheet.className = 'cm-sheet'; return; }
      var b = selected;
      sheet.className = 'cm-sheet open';
      var names = { say: ['💬 Speech bubble', '💬 对话框'], think: ['💭 Thought bubble', '💭 想法框'], box: ['📦 Story box', '📦 旁白框'] };
      var ta = h('textarea', { class: 'cm-ta', maxlength: 140, rows: 3, placeholder: 'Write in English here...' });
      ta.value = b.text;
      var tips = h('div', { class: 'cm-tips' });
      var count = h('span', { class: 'small muted' });
      function upd(first) {
        b.text = ta.value.replace(/[\t\r]/g, ' ');
        count.textContent = b.text.length + ' / 140';
        T().clear(tips);
        var list = checkTips(b.text);
        if (b.text.trim()) T().add(tips, list.length ? list.map(function (x) { return h('div', { class: 'cm-tip' }, '💡 ' + x); }) : h('div', { class: 'cm-tip ok' }, '✅ ' + L('Capital letter and end mark: great!', '大写字母和结尾标点都对了：很棒！')));
        paintBubbles(); if (first === true) return; P().rev++; save(); paintStatus(); paintTabs();
      }
      ta.addEventListener('input', function () { upd(); });
      var p = PANELS[cur];
      var insert = function (w) {
        var s = ta.value, a = ta.selectionStart == null ? s.length : ta.selectionStart;
        var pre = s.slice(0, a), add = (pre && !/\s$/.test(pre) ? ' ' : '') + w;
        ta.value = (pre + add + s.slice(a)).slice(0, 140); upd(); try { ta.focus(); } catch (e) {}
      };
      T().add(sheet, [
        h('div', { class: 'cm-sheet-head' }, h('b', null, L(names[b.type][0], names[b.type][1])),
          h('button', { class: 'btn small green cm-done', onclick: function () { deselect(); } }, '✅ ' + L('Done', '完成'))),
        ta, h('div', { class: 'cm-under' }, count, tips),
        h('div', { class: 'cm-help' }, h('div', { class: 'small' }, h('b', null, L('Sentence ideas (tap to use):', '句子参考（点一下就能用）：'))),
          h('div', { class: 'cm-chips' }, p.starts.map(function (s) { return h('button', { class: 'cm-chip', onclick: function () { insert(s); } }, s); }))),
        h('div', { class: 'cm-help' }, h('div', { class: 'small' }, h('b', null, L('Useful words:', '有用的词：'))),
          h('div', { class: 'cm-chips' }, p.words.map(function (w) { return h('button', { class: 'cm-chip word', onclick: function () { insert(w[0]); } }, h('span', null, w[0]), h('small', { lang: 'zh' }, w[1])); }))),
        h('div', { class: 'cm-trow' },
          h('button', { class: 'chip cm-tool', onclick: function () { b.w = Math.max(22, b.w - 6); changed(); paintBubbles(); } }, '➖ ' + L('Narrower', '窄一点')),
          h('button', { class: 'chip cm-tool', onclick: function () { b.w = Math.min(96, b.w + 6); changed(); paintBubbles(); } }, '➕ ' + L('Wider', '宽一点')),
          b.type === 'say' ? h('button', { class: 'chip cm-tool', onclick: function () { b.tail = { l: 'r', r: 'tl', tl: 'tr', tr: 'l' }[b.tail] || 'l'; changed(); paintBubbles(); } }, '🔄 ' + L('Turn the tail', '转动尾巴')) : null,
          h('button', { class: 'chip cm-tool', onclick: function () { if (b.text.trim() && !confirm(L('Delete this box and its words?', '删除这个框和里面的字吗？'))) return; P().bubbles = P().bubbles.filter(function (x) { return x !== b; }); selected = null; changed(); paintBubbles(); paintSheet(); } }, '🗑️ ' + L('Delete box', '删除这个框'))),
        h('div', { class: 'small muted' }, L('Drag a box with your finger to move it.', '用手指拖动框可以移动它。'))
      ]);
      upd(true);
      if (focus) setTimeout(function () { try { ta.focus({ preventScroll: true }); sheet.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 60);
    }

    function paintTabs() {
      T().clear(tabs);
      PANELS.forEach(function (p, i) {
        var done = started(C.panels[i]);
        tabs.appendChild(h('button', { class: 'cm-tab' + (i === cur ? ' on' : '') + (done ? ' done' : ''), onclick: function () { go(i); } },
          h('span', { class: 'cm-tab-n' }, p.icon + ' ' + (i + 1)), h('span', { class: 'cm-tab-t' }, p.en)));
      });
      tabs.appendChild(h('a', { class: 'cm-tab all', href: '#/comic/all' }, h('span', { class: 'cm-tab-n' }, '📖'), h('span', { class: 'cm-tab-t' }, L('Whole comic', '整本漫画'))));
    }
    function paintPrompt() {
      var p = PANELS[cur];
      T().clear(promptBox);
      if (daily) {
        var fig = daily.sample ? h('figure', { class: 'slide-img cm-sample hidden' }, h('img', { src: '../assets/img/' + daily.sample, alt: 'sample', loading: 'lazy' }),
          h('figcaption', null, L('A picture from your book. Draw it your own way!', '这是你课本里的一幅图。用你自己的方式画！'))) : null;
        T().add(promptBox, h('div', { class: 'box q cm-q' }, h('div', { class: 'cm-q-t' }, p.icon + ' ' + L(p.en, p.zh)),
          h('div', { class: 'cm-q-q' }, p.q.en, h('span', { class: 'zh-sub', lang: 'zh' }, p.q.zh))),
          fig ? h('div', { class: 'row' }, h('button', { class: 'btn blue', onclick: function () { var hid = fig.classList.toggle('hidden'); this.textContent = hid ? '👀 ' + L('See a sample', '看一个例子') : '🙈 ' + L('Hide the sample', '收起例子'); } }, '👀 ' + L('See a sample', '看一个例子'))) : null, fig);
        return;
      }
      T().add(promptBox, h('div', { class: 'box q cm-q' },
        h('div', { class: 'cm-q-t' }, p.icon + ' ' + L('Panel ' + (cur + 1) + ' of ' + PANELS.length + ': ' + p.en, '第 ' + (cur + 1) + ' 格（共 ' + PANELS.length + ' 格）：' + p.zh)),
        h('div', { class: 'cm-q-q' }, p.q.en, h('span', { class: 'zh-sub', lang: 'zh' }, p.q.zh))));
    }
    function paintNav() {
      T().clear(nav);
      if (daily) {
        T().add(nav, [h('a', { class: 'btn ghost', href: t.backLink('#/').getAttribute('href') }, '◀ ' + L('Back', '返回')),
          T().S.who !== 'roy' ? h('button', { class: 'btn green', onclick: function () {
            var btn = this; deselect(); btn.disabled = true;
            sendAll(function () { btn.disabled = false; btn.textContent = '✅ ' + L('Saved and sent to Lawrence!', '已保存并发给 Lawrence！'); paintStatus(); });
          } }, '💾 ' + L('Save and send to Lawrence', '保存并发给 Lawrence')) : null]);
        return;
      }
      T().add(nav, [
        cur > 0 ? h('button', { class: 'btn ghost', onclick: function () { go(cur - 1); } }, '◀ ' + L('Panel ' + cur, '第 ' + cur + ' 格')) : null,
        T().S.who !== 'roy' ? h('button', { class: 'btn blue', onclick: function () {
          var btn = this; deselect(); btn.disabled = true;
          sendAll(function (any) { btn.disabled = false; btn.textContent = any ? '✅ ' + L('Sent to Lawrence!', '已发给 Lawrence！') : '✅ ' + L('Lawrence already has it', 'Lawrence 已经收到了'); paintStatus(); setTimeout(function () { if (btn.isConnected) btn.textContent = '📤 ' + L('Send to Lawrence', '发给 Lawrence'); }, 3000); });
        } }, '📤 ' + L('Send to Lawrence', '发给 Lawrence')) : null,
        cur < PANELS.length - 1 ? h('button', { class: 'btn', onclick: function () { go(cur + 1); } }, L('Next panel', '下一格') + ' ▶')
          : h('a', { class: 'btn green', href: '#/comic/all', onclick: function () { sendAll(); } }, '📖 ' + L('See my whole comic', '看我的整本漫画'))
      ]);
    }
    function go(i) {
      selected = null;
      sendPanel(cur);                       /* leaving a changed panel sends it */
      cur = i; C.cur = i; save();
      paintTabs(); paintPrompt(); paintTools(); paintSheet(); paintNav(); paintStatus();
      redrawBase(function () { paintBubbles(); });
      try { tabs.querySelector('.on').scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
    }

    var titleIn = h('input', { class: 'cm-title-in', maxlength: 60, value: C.title || TITLE, 'aria-label': 'comic title' });
    titleIn.addEventListener('input', function () { C.title = titleIn.value; P().rev++; save(); });

    if (daily) tabs.style.display = 'none';
    t.show(t.backLink('#/'),
      daily ? h('div', { class: 'page-head' }, h('h1', null, '🎨 ', E('Drawing of the day', '每日一画')), h('p', { class: 'muted' }, t.dayLabel(daily.date)))
        : h('div', { class: 'page-head' }, h('h1', null, '🎨 ', E('My comic strip', '我的连环漫画')),
        h('p', { class: 'muted' }, E('Draw each panel any way you like, then write in the boxes in English.', '每一格想怎么画就怎么画，然后在框里用英语写。'))),
      daily ? null : h('div', { class: 'cm-titlebar' }, h('label', { class: 'small muted' }, L('Comic title', '漫画标题')), titleIn),
      tabs, promptBox,
      h('div', { class: 'cm-work' },
        h('div', { class: 'cm-left' }, toolbar),
        h('div', { class: 'cm-right' }, nowTool, stage,
          h('div', { class: 'cm-addbub' }, h('span', { class: 'small' }, h('b', null, L('Add a box:', '加一个框：'))),
            h('button', { class: 'chip cm-tool', onclick: function () { addBubble('say'); } }, '💬 ' + L('Speech', '说话')),
            h('button', { class: 'chip cm-tool', onclick: function () { addBubble('think'); } }, '💭 ' + L('Thought', '想法')),
            h('button', { class: 'chip cm-tool', onclick: function () { addBubble('box'); } }, '📦 ' + L('Story', '旁白'))),
          sheet, status)),
      nav,
      h('div', { class: 'box hint small' }, '✅ ', daily ? L('Good English: a capital letter at the start, and . ! or ? at the end.', '好的英语：开头大写，结尾用 . ! 或 ?。') : L('Good comic English: a capital letter at the start, and . ! or ? at the end. Use full sentences in the story boxes.', '好的漫画英语：开头大写，结尾用 . ! 或 ?。旁白框里写完整的句子。')));

    if (window.ResizeObserver) new ResizeObserver(function () { if (stage.isConnected) paintBubbles(); }).observe(stage);
    t.S.cleanup = function () { sendPanel(cur); };
    leaveHook = function () { if (stage.isConnected) sendPanel(cur); };

    /* On a new device with nothing saved, start from what was last sent from another device. */
    var empty = !C.panels.some(started);
    if (empty && !daily && t.S.who !== 'roy') t.loadRemote(true).then(function () {
      var r = remoteComic(), got = false;
      Object.keys(r).forEach(function (n) { var p = C.panels[n - 1]; if (!p) return; p.bg = r[n].img; p.bubbles = r[n].b || []; p.ops = []; p.rev = p.sentRev = 1; got = true; if (r[n].t) C.title = r[n].t; });
      if (got && stage.isConnected) { save(); titleIn.value = C.title; go(cur); }
    });
    go(cur);
  }

  /* ---------------- whole comic ---------------- */
  function renderAll() {
    var t = T(), h = t.h, L = t.L, E = t.E;
    CFG = null;
    var teacher = t.S.who === 'roy';
    var grid = h('div', { class: 'cm-grid' }), head = h('div');
    function paintLocal() {
      C = load(studentKey());
      t.clear(grid);
      C.panels.forEach(function (p, i) {
        var cv = document.createElement('canvas'); cv.width = W; cv.height = HH;
        paintAll(cv.getContext('2d'), p);
        var st = h('div', { class: 'cm-stage view' }, cv);
        grid.appendChild(h('figure', { class: 'cm-cell' }, st, h('figcaption', null, (i + 1) + '. ' + PANELS[i].en)));
        setTimeout(function () { sizeStage(st); placeBubbles(st, p.bubbles, false); }, 0);
        if (window.ResizeObserver) new ResizeObserver(function () { if (st.isConnected) { sizeStage(st); placeBubbles(st, p.bubbles, false); } }).observe(st);
      });
      t.clear(head); t.add(head, h('h2', { class: 'cm-comic-title' }, C.title || TITLE));
    }
    function paintRemote() {
      var r = remoteComic(), ns = Object.keys(r).sort(function (a, b) { return a - b; });
      t.clear(grid);
      if (!ns.length) { t.add(grid, h('div', { class: 'card empty-today' }, E('Nothing sent yet. When ' + t.S.student.name + ' taps 📤 Send to Lawrence (or moves to the next panel), it shows here.', t.S.student.name + ' 还没有发送。她点 📤 发给 Lawrence（或翻到下一格）后，就会出现在这里。'))); return; }
      var title = r[ns[ns.length - 1]].t || TITLE;
      t.clear(head); t.add(head, h('h2', { class: 'cm-comic-title' }, title));
      PANELS.forEach(function (P0, i) {
        var v = r[i + 1];
        grid.appendChild(h('figure', { class: 'cm-cell' }, v ? panelView(v.img, v.b || [], P0.en) : h('div', { class: 'cm-stage view cm-none' }, h('span', null, L('Not sent yet', '还没发送'))),
          h('figcaption', null, (i + 1) + '. ' + P0.en + (v ? '  ·  ' + v.when : ''))));
      });
    }
    t.show(t.backLink(teacher ? '#/' : '#/comic'),
      h('div', { class: 'page-head' }, h('h1', null, '📖 ', teacher ? E(t.S.student.name + '\'s comic strip', t.S.student.name + ' 的连环漫画') : E('My whole comic', '我的整本漫画')),
        h('p', { class: 'muted' }, teacher ? E('The newest version of each panel that reached your sheet, from any device.', '每一格最新发到你表格里的版本（任何设备）。') : E('Here is your comic so far. Tap a panel number in the editor to change it.', '这是你目前的漫画。回到编辑页点格子编号可以修改。'))),
      teacher ? h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: function () { t.loadRemote(true).then(paintRemote); } }, '🔄 ' + L('Check for new panels', '查看新的格子'))) :
        h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/comic' }, '✏️ ' + L('Keep working', '继续画')),
          h('button', { class: 'btn blue', onclick: function () { var b = this; C = load(); sendAll(function (any) { b.textContent = any ? '✅ ' + L('Sent to Lawrence!', '已发给 Lawrence！') : '✅ ' + L('Lawrence already has it', 'Lawrence 已经收到了'); }); } }, '📤 ' + L('Send to Lawrence', '发给 Lawrence'))),
      head, grid);
    if (teacher) { t.add(grid, h('p', { class: 'muted' }, '…')); t.loadRemote(true).then(paintRemote); }
    else paintLocal();
  }

  /* ---------------- Today card ---------------- */
  function todayCard() {
    var t = T(), h = t.h, L = t.L, E = t.E;
    CFG = null;
    if (t.S.who === 'roy') {
      return h('div', { class: 'card cm-today' }, h('div', { class: 'cm-today-ico' }, '🎨'),
        h('div', { class: 'cm-today-body' }, h('b', null, E(t.S.student.name + '\'s comic strip: ' + TITLE, t.S.student.name + ' 的连环漫画：我在清迈的旅程')),
          h('div', { class: 'small muted' }, L('See the panels she has sent.', '看她发来的格子。'))),
        h('a', { class: 'btn small', href: '#/comic/all' }, '👀 ' + L('Open', '打开')));
    }
    var c = load(studentKey()), n = c.panels.filter(started).length;
    return h('div', { class: 'card cm-today' }, h('div', { class: 'cm-today-ico' }, '🎨'),
      h('div', { class: 'cm-today-body' }, h('b', null, E('Comic strip: ' + TITLE, '连环漫画：我在清迈的旅程')),
        h('div', { class: 'small muted' }, n ? L(n + ' of ' + PANELS.length + ' panels started. Keep going!', '已开始 ' + n + ' / ' + PANELS.length + ' 格。继续加油！') : L('Draw your story since August and write it in English.', '画出你八月以来的故事，用英语写出来。'))),
      h('a', { class: 'btn small', href: '#/comic' }, n ? '✏️ ' + L('Keep going', '继续') : '✏️ ' + L('Start', '开始')));
  }

  /* ---------------- drawing of the day (homework days; data in site/data/<student>/drawdays.json) ---------------- */
  var DAYS = null;
  fetch('../data/' + window.STUDENT_ID + '/drawdays.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) { DAYS = d || {}; }).catch(function () { DAYS = {}; });
  var ICON = { study: '📚', day: '☀️', memory: '💭', free: '🖍️', comic: '💬' };
  function dailyCfg(date) {
    var d = DAYS && DAYS[date]; if (!d) return null;
    return { key: T().key('daily_' + date), daily: { date: date, title: d.title, sample: d.sample },
      panels: [{ icon: ICON[d.kind] || '🎨', en: d.title.en, zh: d.title.zh, q: d.q, starts: STARTS[d.kind] || STARTS.day, words: WORDS[d.kind] || WORDS.day,
        bubbles: [{ type: 'box', x: 3, y: 3, w: 50 }] }] };
  }
  var STARTS = {
    study: ['This picture shows ...', 'This is a ...', 'It works like this: ...', 'The most important word is ...'],
    day: ['Today I ...', 'I felt ... because ...', 'My favourite part was ...', 'Tomorrow I want to ...'],
    memory: ['I remember when ...', 'It was ... years ago.', 'I felt so ...', 'I will never forget ...'],
    free: ['This is ...', 'I like it because ...', 'Look at ...', 'My favourite part is ...']
  };
  var WORDS = {
    study: [['label', '标签'], ['arrow', '箭头'], ['shows', '显示'], ['because', '因为'], ['example', '例子'], ['explain', '解释']],
    day: [['today', '今天'], ['morning', '早上'], ['afternoon', '下午'], ['evening', '晚上'], ['happy', '开心'], ['busy', '忙']],
    memory: [['remember', '记得'], ['ago', '以前'], ['miss', '想念'], ['special', '特别的'], ['family', '家人'], ['favourite', '最喜欢的']],
    free: [['colourful', '彩色的'], ['cute', '可爱的'], ['favourite', '最喜欢的'], ['animal', '动物'], ['friend', '朋友'], ['fun', '好玩的']]
  };
  function dailyStep(date, href) {
    var t = T(), h = t.h, L = t.L, E = t.E, d = DAYS && DAYS[date];
    if (!d) return null;
    var cfg = dailyCfg(date), done = false;
    if (d.kind !== 'comic') { var save0 = CFG; CFG = cfg; done = load().panels.some(started); CFG = save0; }
    var link = d.kind === 'comic' ? '#/comic' : '#/draw/' + date;
    return h('li', { class: done ? 'ok' : null }, h('div', { class: 'step-t' }, E('🎨 Drawing of the day', '🎨 每日一画') , done ? ' ✅' : ''),
      h('div', { class: 'step-links' }, h('a', { class: 'step-link go', href: link }, (ICON[d.kind] || '🎨') + ' ' + L(d.title.en, d.title.zh))));
  }

  window.TutComic = {
    hasComic: window.STUDENT_ID === 'lyra',
    render: function (parts) {
      if (parts[0] === 'draw') { var c = dailyCfg(parts[1]); if (!c) { location.hash = '#/'; return; } CFG = c; renderEditor(c.daily); return; }
      CFG = null;
      if (parts[1] === 'all' || T().S.who === 'roy') renderAll(); else renderEditor();
    },
    todayCard: todayCard, dailyStep: dailyStep, panelView: function (img, b) { return panelView(img, b); },
    ready: function () { return DAYS !== null; }
  };
})();
