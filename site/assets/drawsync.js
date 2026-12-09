/* Drawing backup (9 Dec 2026, Lawrence): drawings used to live only on the student's own iPad.
   Now every drawing on the device is sent to the score sheet (week "drawing"), old ones too:
   - saved drawings in 🎨 My drawings (key tut_<student>_drawings)
   - every "✏️ Draw it" pad in the Main Book (keys tut_<student>_draw_...), sent again when it changes
   Each one is a small JPEG split into parts of under 17,000 characters (the sheet loses longer cells).
   Nothing on the device is changed or deleted. Lawrence sees them all in his teacher login: 🎨 Drawings.
   Rows: missed column = "DRW|<sid>|<part>/<of>|<json {k, t, when, img}>". Uses window.TUT from app.js. */
(function () {
  'use strict';
  var PART = 17000, PER_RUN = 6;
  function T() { return window.TUT; }
  function sid() { return 'tut_' + window.STUDENT_ID + '_'; }
  function sentKey() { return sid() + 'drawsent'; }
  function lsJSON(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function hashStr(s) { var h = 0; for (var i = 0; i < s.length; i += 7) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '-' + s.length; }

  /* Everything on this device that is a drawing by the student (never Lawrence's own "_roy_" ones). */
  function collect() {
    var out = [], pre = sid();
    var saved = lsJSON(pre + 'drawings', []);
    if (Array.isArray(saved)) saved.forEach(function (d) { if (d && d.img) out.push({ k: 'saved:' + d.id, t: d.title || 'Drawing', when: d.when || '', img: d.img, sig: 'id' }); });
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!k || k.indexOf(pre + 'draw_') !== 0) continue;
      var raw = localStorage.getItem(k), strokes = null;
      try { strokes = JSON.parse(raw); } catch (e) {}
      if (!Array.isArray(strokes) || !strokes.some(function (s) { return s && !s.e && s.p && s.p.length; })) continue;
      var name = k.slice((pre + 'draw_').length), m = /^(.*)_(\d+)$/.exec(name);
      out.push({ k: 'pad:' + name, t: m ? m[1].replace(/^Main Book /, '') + ', page ' + (+m[2] + 1) : name, when: '', strokes: strokes, sig: hashStr(raw) });
    }
    return out;
  }
  function renderPad(strokes) {
    var W = 1000, H = 680, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
    strokes.forEach(function (st) {
      if (!st || !st.p || !st.p.length) return;
      c.strokeStyle = st.e ? '#fff' : st.c; c.lineWidth = st.s; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); st.p.forEach(function (pt, k) { k ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); });
      if (st.p.length === 1) c.lineTo(st.p[0][0] + .1, st.p[0][1]);
      c.stroke();
    });
    return cv;
  }
  function small(src, done) {
    var fit = function (cv0) {
      var w = Math.min(640, cv0.width), h = Math.round(cv0.height * w / cv0.width), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(cv0, 0, 0, w, h);
      var q = 0.6, url = cv.toDataURL('image/jpeg', q);
      while (url.length > PART * 2 && q > 0.25) { q -= 0.1; url = cv.toDataURL('image/jpeg', q); }
      done(url);
    };
    if (src.tagName) return fit(src);
    var im = new Image(); im.onload = function () { fit(im.naturalWidth ? (function () { var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); return c; })() : im); };
    im.onerror = function () { done(null); }; im.src = src;
  }
  var busy = false;
  function sync() {
    var t = T();
    if (busy || !t || !t.S.student || !t.S.who || t.S.who === 'roy') return;
    var sent = lsJSON(sentKey(), {}), todo = collect().filter(function (d) { return sent[d.k] !== d.sig; }).slice(0, PER_RUN);
    if (!todo.length) return;
    busy = true;
    (function next() {
      var d = todo.shift();
      if (!d) { busy = false; return; }
      small(d.strokes ? renderPad(d.strokes) : d.img, function (img) {
        if (img) {
          var payload = JSON.stringify({ k: d.k, t: d.t, when: d.when, img: img });
          var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5), parts = Math.ceil(payload.length / PART);
          var ok = true;
          for (var p = 0; p < parts; p++) ok = t.queue({ id: id + '-' + (p + 1), week: 'drawing', activity: '🎨 Drawing: ' + String(d.t).slice(0, 70), missed: 'DRW|' + id + '|' + (p + 1) + '/' + parts + '|' + payload.slice(p * PART, (p + 1) * PART) }) && ok;
          if (!ok) { busy = false; return; }   /* storage full: try again after the queue has been sent */
        }
        sent[d.k] = d.sig;
        try { localStorage.setItem(sentKey(), JSON.stringify(sent)); } catch (e) {}
        setTimeout(next, 300);
      });
    })();
  }

  /* Lawrence's view: every drawing that reached the sheet, newest version of each, newest first. */
  function fromSheet() {
    var rows = T().remote().drawing || [], groups = {};
    rows.forEach(function (r) {
      var m = /^DRW\|([^|]+)\|(\d+)\/(\d+)\|([\s\S]*)$/.exec(r.data); if (!m) return;
      var g = groups[m[1]] = groups[m[1]] || { id: m[1], when: r.when, of: +m[3], parts: {} };
      g.parts[m[2]] = m[4];
    });
    var best = {};
    Object.keys(groups).forEach(function (id) {
      var g = groups[id], s = '';
      for (var k = 1; k <= g.of; k++) { if (g.parts[k] == null) return; s += g.parts[k]; }
      var v; try { v = JSON.parse(s); } catch (e) { return; }
      v.sent = g.when; v.id = id;
      if (!best[v.k] || best[v.k].id < id) best[v.k] = v;
    });
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
  }
  function renderTeacher() {
    var t = T(), h = t.h, L = t.L, E = t.E, name = t.S.student.name;
    var grid = h('div', { class: 'draw-gallery' }, h('p', { class: 'muted' }, '…'));
    function paint() {
      var list = fromSheet(); t.clear(grid);
      if (!list.length) { t.add(grid, h('div', { class: 'card empty-today' }, E('No drawings have arrived yet. They come in when ' + name + ' opens her page on her own iPad.', name + ' 在自己的 iPad 上打开她的页面后，画就会发过来。'))); return; }
      list.forEach(function (d) {
        var file = (name + ' ' + d.t + ' ' + (d.when || d.sent)).replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').slice(0, 80) + '.jpg';
        grid.appendChild(h('div', { class: 'card draw-card' }, (d.b && d.b.length && window.TutComic) ? window.TutComic.panelView(d.img, d.b) : h('a', { href: d.img, target: '_blank', rel: 'noopener' }, h('img', { src: d.img, alt: d.t })),
          h('div', { class: 'draw-meta' }, h('b', null, d.t), h('div', { class: 'small muted' }, L('Arrived ', '收到 ') + (d.sent || ''))),
          h('div', { class: 'row' }, h('a', { class: 'btn', href: d.img, download: file }, '⬇️ ' + L('Download', '下载')))));
      });
    }
    t.show(t.backLink('#/'),
      h('div', { class: 'page-head' }, h('h1', null, '🎨 ', E(name + '\'s drawings', name + ' 的画')),
        h('p', { class: 'muted' }, E('Every drawing from ' + name + '\'s devices that reached your score sheet, newest first. Tap one to open it big.', name + ' 设备上发到你表格的所有画，最新的在上面。点一下放大。'))),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: function () { t.loadRemote(true).then(paint); } }, '🔄 ' + L('Check for new drawings', '查看新的画'))),
      grid);
    t.loadRemote(true).then(paint);
  }

  window.TutDraw = { sync: sync, renderTeacher: renderTeacher, fromSheet: fromSheet };
  setInterval(sync, 60000);
  window.addEventListener('pagehide', function () { busy = false; sync(); });
})();
