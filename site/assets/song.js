/* Daily songs (Issie, 9 Dec 2026).
   One short rhyming song for each homework day (15-17 Dec), about that day's topic, sung to a well-known tune.
   Songs with extra: true are optional holiday songs (she has no homework 18 Dec to 3 Jan): in My songs only.
   The songs are in data/<student>/songs.json. Each verse line matches one line of the tune.
   "Play the tune" plays the melody (and soft piano chords) and lights up the line to sing.
   She can record herself (kept on this device only) and tap "I sang it!", which goes to the score sheet
   as a row with week "song" (not a score).
   Uses the helpers that app.js shares in window.TUT. */
(function () {
  'use strict';
  function T() { return window.TUT; }
  var DATA = null, WAIT = [];
  fetch('../data/' + window.STUDENT_ID + '/songs.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { DATA = d; WAIT.splice(0).forEach(function (f) { f(); }); })
    .catch(function () { DATA = { tunes: {}, songs: [] }; WAIT.splice(0).forEach(function (f) { f(); }); });
  function ready(f) { if (DATA) f(); else WAIT.push(f); }
  function songOn(date) { return (DATA.songs || []).filter(function (s) { return s.date === date; })[0] || null; }
  function hwSong(date) { var s = songOn(date); return s && !s.extra ? s : null; }

  /* ---------------- sung or not ---------------- */
  function sungKey() { return T().key('songs_sung'); }
  function sungLocal() { try { return JSON.parse(localStorage.getItem(sungKey())) || {}; } catch (e) { return {}; } }
  function sungWhen(s) {
    var mine = sungLocal()[s.date];
    if (mine) return mine;
    var R = T().remote() || {}, hit = (R.song || []).filter(function (r) { return r.date === s.date; })[0];
    return hit ? hit.when : '';
  }
  function markSung(s) {
    var m = sungLocal(), when = new Date().toISOString();
    m[s.date] = when;
    try { localStorage.setItem(sungKey(), JSON.stringify(m)); } catch (e) {}
    T().queue({ id: 'song-' + s.date + '-' + Date.now(), week: 'song', activity: 'Sang the song: ' + s.title.en, missed: s.date });
  }

  /* ---------------- dates ---------------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DOWZ = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  function dParts(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dateEn(iso) { var d = dParts(iso); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function dateZh(iso) { var d = dParts(iso); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + DOWZ[d.getDay()]; }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /* ---------------- the tune (Web Audio) ---------------- */
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(n) { var m = /^([A-G])(#|b)?(\d)$/.exec(n); var semi = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; return 440 * Math.pow(2, (semi - 69) / 12); }
  function parseNotes(s) { return s.split(/\s+/).map(function (t) { var p = t.split(':'); return { n: p[0], b: p[1] ? +p[1] : 1 }; }); }
  var CHORD = { C: ['C3', 'E3', 'G3'], F: ['F3', 'A3', 'C4'], G: ['G2', 'B2', 'D3'], G7: ['G2', 'B2', 'F3'], Am: ['A2', 'C3', 'E3'] };
  function lineBeats(l) { return parseNotes(l.notes).reduce(function (a, x) { return a + x.b; }, 0); }
  var player = null;
  function stopTune() {
    if (!player) return;
    player.timers.forEach(clearTimeout);
    try { player.ctx.close(); } catch (e) {}
    var done = player.onEnd; player = null;
    if (done) done();
  }
  /* Plays every verse in turn. onLine(verse, line) lights up the line being sung. */
  function playTune(s, opts) {
    stopTune();
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    var ctx = new AC(), tune = DATA.tunes[s.tune];
    if (ctx.resume) ctx.resume();
    var spb = 60 / (tune.bpm * (opts.slow ? 0.72 : 1)), t0 = ctx.currentTime + 0.35, t = t0, timers = [];
    var master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    function tone(f, at, dur, vol, type) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.25, dur * 0.97));
      o.connect(g); g.connect(master); o.start(at); o.stop(at + Math.max(0.3, dur) + 0.05);
    }
    function note(n, at, dur) { var f = freq(n); tone(f, at, dur, 0.55, 'triangle'); tone(f * 2, at, dur * 0.6, 0.08, 'sine'); }
    s.verses.forEach(function (v, vi) {
      v.forEach(function (ln, li) {
        var tl = tune.lines[li], start = t;
        timers.push(setTimeout(function () { opts.onLine(vi, li); }, (start - ctx.currentTime) * 1000));
        parseNotes(tl.notes).forEach(function (x) { note(x.n, t, x.b * spb); t += x.b * spb; });
        if (opts.chords) {
          var bars = tl.chords.split('|'), barLen = (t - start) / bars.length;
          bars.forEach(function (bar, bi) {
            var cs = bar.trim().split(/\s+/), each = barLen / cs.length;
            cs.forEach(function (c, ci) { (CHORD[c] || []).forEach(function (n) { tone(freq(n), start + bi * barLen + ci * each, each, 0.1, 'sine'); }); });
          });
        }
      });
      t += spb;   /* a short breath between verses */
    });
    timers.push(setTimeout(function () { stopTune(); }, (t - ctx.currentTime) * 1000 + 300));
    player = { ctx: ctx, timers: timers, onEnd: opts.onEnd };
    return true;
  }

  /* ---------------- recording (kept on this device) ---------------- */
  function idb() {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) return no();
      var r = indexedDB.open('tut_songs', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('rec'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(); };
    });
  }
  function recKey(s) { return T().key('song_' + s.date); }
  function recGet(s) { return idb().then(function (db) { return new Promise(function (ok) { var q = db.transaction('rec').objectStore('rec').get(recKey(s)); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }); }).catch(function () { return null; }); }
  function recPut(s, blob) { return idb().then(function (db) { return new Promise(function (ok) { var tx = db.transaction('rec', 'readwrite'); tx.objectStore('rec').put(blob, recKey(s)); tx.oncomplete = function () { ok(true); }; tx.onerror = function () { ok(false); }; }); }).catch(function () { return false; }); }
  var rec = null;
  function stopRec() { if (rec && rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); }

  /* ---------------- pieces ---------------- */
  function navOn(id) {
    T().S.nav = id;
    Array.prototype.forEach.call(document.querySelectorAll('.nav a[data-nav]'), function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === id); });
  }
  function tuneName(s) { var tn = DATA.tunes[s.tune]; return tn ? tn.name : { en: '', zh: '' }; }

  /* One step in the day's plan (Today and the day page), like the drawing of the day.
     The songs file may still be loading, so the step starts hidden and shows itself when its song is there. */
  function dailyStep(date) {
    var t = T(), h = t.h, li = h('li', { style: 'display:none' });
    ready(function () {
      var s = hwSong(date); if (!s) return;
      var done = !!sungWhen(s), tn = tuneName(s);
      if (done) li.className = 'ok';
      t.add(li, h('div', { class: 'step-t' }, t.E('🎵 Song of the day (sing it!)', '🎵 每日一歌（唱出来！）'), done ? ' ✅' : ''),
        h('div', { class: 'step-links' }, h('a', { class: 'step-link go', href: '#/songs/' + s.date }, '🎤 ' + t.L(s.title.en, s.title.zh))),
        h('div', { class: 'small muted' }, t.E('Tune: ' + tn.en, '曲调：' + tn.zh)));
      li.style.display = '';
    });
    return li;
  }

  function renderList() {
    var t = T(), h = t.h, E = t.E, body = h('div', null, h('p', { class: 'muted' }, '…'));
    navOn('songs');
    t.show(h('div', { class: 'page-head' }, h('h1', null, E('🎵 My songs', '🎵 我的歌')),
      h('p', { class: 'muted' }, E('Short songs about what you learn. Listen to the tune, sing along, record yourself, then tap "I sang it!".',
        '关于你学的内容的小歌。先听曲调，跟着唱，录下自己的声音，然后点“我唱了！”。'))), body);
    ready(function () {
      t.clear(body);
      var today = todayISO(), list = DATA.songs || [];
      if (!list.length) return t.add(body, h('div', { class: 'card' }, E('No songs yet.', '还没有歌。')));
      var n = list.filter(function (s) { return sungWhen(s); }).length;
      function rows(ls) { return h('div', { class: 'card list sg-list' }, ls.map(function (s) {
          var done = sungWhen(s), tn = tuneName(s);
          return h('a', { class: 'sg-row' + (s.date === today ? ' today' : ''), href: '#/songs/' + s.date },
            h('span', { class: 'sg-row-ico' }, done ? '✅' : '🎵'),
            h('span', { class: 'sg-row-body' },
              s.extra ? null : h('span', { class: 'small muted' }, E(dateEn(s.date) + (s.date === today ? '  ·  Today' : ''), dateZh(s.date) + (s.date === today ? '  ·  今天' : ''))),
              h('b', null, E(s.title.en, s.title.zh)),
              h('span', { class: 'small muted' }, E('Tune: ' + tn.en, '曲调：' + tn.zh))),
            h('span', { class: 'fr-go' }, '›'));
        })); }
      var hw = list.filter(function (s) { return !s.extra; }), ex = list.filter(function (s) { return s.extra; });
      t.add(body, h('p', { class: 'sg-count' }, E('⭐ Songs sung: ' + n + ' of ' + list.length, '⭐ 已唱：' + n + ' / ' + list.length)),
        hw.length ? [h('h2', { class: 'sec' }, E('Homework songs', '作业歌')), rows(hw)] : null,
        ex.length ? [h('h2', { class: 'sec' }, E('Extra songs for the holiday (just for fun, no homework)', '假期额外的歌（只是好玩，不是作业）')), rows(ex)] : null);
      if (t.S.who === 'roy') t.add(body, h('p', { class: 'small muted' }, E('✅ = sung (from this device or the score sheet). Recordings stay on her device.', '✅ = 已唱（来自这台设备或成绩表）。录音只保存在她的设备上。')));
    });
  }

  function renderSong(date) {
    var t = T(), h = t.h, E = t.E, L = t.L;
    navOn('songs');
    var holder = h('div', null, h('p', { class: 'muted' }, '…'));
    t.show(t.backLink('#/songs'), holder);
    ready(function () {
      var s = songOn(date);
      t.clear(holder);
      if (!s) return t.add(holder, h('div', { class: 'card' }, E('This song is not ready yet.', '这首歌还没准备好。')));
      var tune = DATA.tunes[s.tune], tn = tune.name, idx = DATA.songs.indexOf(s);
      var prev = DATA.songs[idx - 1], next = DATA.songs[idx + 1];

      /* lyrics: one block per verse, English big and bold, Chinese underneath */
      var lineEls = [];
      var lyrics = h('div', { class: 'card sg-lyrics' }, s.verses.map(function (v, vi) {
        lineEls[vi] = [];
        return h('div', { class: 'sg-verse' },
          s.verses.length > 1 ? h('div', { class: 'sg-vnum' }, E('Verse ' + (vi + 1), '第 ' + (vi + 1) + ' 段')) : null,
          v.map(function (ln, li) {
            var el = h('div', { class: 'sg-line' }, h('div', { class: 'sg-en' }, ln.en), h('div', { class: 'sg-zh', lang: 'zh' }, ln.zh));
            lineEls[vi][li] = el; return el;
          }));
      }));
      function light(vi, li) {
        lineEls.forEach(function (v) { v.forEach(function (el) { el.classList.remove('on'); }); });
        if (vi == null) return;
        var el = lineEls[vi] && lineEls[vi][li];
        if (el) { el.classList.add('on'); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      }

      /* tune controls */
      var slow = false, chords = true;
      var playBtn = h('button', { class: 'btn', type: 'button' }), slowBtn = h('button', { class: 'chip', type: 'button' }), chBtn = h('button', { class: 'chip', type: 'button' });
      function paintCtl() {
        t.clear(playBtn); t.add(playBtn, player ? '⏹ ' + L('Stop', '停止') : '▶ ' + L('Play the tune', '播放曲调'));
        t.clear(slowBtn); t.add(slowBtn, '🐢 ' + L('Slow', '慢速')); slowBtn.classList.toggle('on', slow);
        t.clear(chBtn); t.add(chBtn, '🎹 ' + L('Piano chords', '钢琴和弦')); chBtn.classList.toggle('on', chords);
      }
      function start() {
        var ok = playTune(s, { slow: slow, chords: chords, onLine: light, onEnd: function () { light(null); paintCtl(); } });
        if (!ok) alertBox.style.display = '';
        paintCtl();
      }
      playBtn.onclick = function () { if (player) stopTune(); else start(); };
      slowBtn.onclick = function () { slow = !slow; if (player) start(); paintCtl(); };
      chBtn.onclick = function () { chords = !chords; if (player) start(); paintCtl(); };
      var alertBox = h('p', { class: 'small muted', style: 'display:none' }, E('Sorry, this browser cannot play the tune.', '抱歉，这个浏览器不能播放曲调。'));
      paintCtl();

      /* record */
      var recBox = h('div', { class: 'sg-rec' });
      function paintRec(msg) {
        t.clear(recBox);
        /* No microphone on Roy's sites (his rule): just sing along out loud */
        return t.add(recBox, h('p', { class: 'small muted' }, E('Sing it out loud with the tune!', '跟着曲调大声唱出来吧！')));
        var canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
        if (!canRec) return t.add(recBox, h('p', { class: 'small muted' }, E('Recording does not work in this browser. Just sing out loud!', '这个浏览器不能录音。那就大声唱出来吧！')));
        var recording = rec && rec.date === s.date;
        var b = h('button', { class: 'btn ' + (recording ? 'red' : 'ghost'), type: 'button' }, recording ? '⏹ ' + L('Stop recording', '停止录音') : '🎤 ' + L('Record me singing', '录下我唱歌'));
        b.onclick = function () {
          if (recording) { stopRec(); return; }
          navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
            var mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].filter(function (m) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m); })[0];
            var mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream), bits = [];
            rec = { date: s.date, mr: mr };
            mr.ondataavailable = function (e) { if (e.data && e.data.size) bits.push(e.data); };
            mr.onstop = function () {
              stream.getTracks().forEach(function (x) { x.stop(); });
              rec = null;
              var blob = new Blob(bits, { type: mr.mimeType || mime || 'audio/webm' });
              recPut(s, blob).then(function () { paintRec(); });
            };
            mr.start();
            paintRec();
            if (!player) start();   /* the tune plays so she can sing along */
          }).catch(function () { paintRec(L('The microphone is not allowed. Ask a grown-up to allow it in Settings.', '没有麦克风权限。请大人在设置里打开。')); });
        };
        t.add(recBox, h('div', { class: 'row' }, b), msg ? h('p', { class: 'small', style: 'color:var(--bad-line)' }, msg) : null);
        recGet(s).then(function (blob) {
          if (!blob || (rec && rec.date === s.date)) return;
          var a = h('audio', { controls: true, preload: 'metadata', class: 'sg-audio' });
          a.src = URL.createObjectURL(blob);
          t.add(recBox, h('div', { class: 'sg-mine' }, h('div', { class: 'small' }, E('🎧 Listen to me:', '🎧 听听我唱的：')), a));
        });
      }
      paintRec();

      /* I sang it */
      var doneBox = h('div');
      function paintDone() {
        t.clear(doneBox);
        var when = sungWhen(s);
        if (when) t.add(doneBox, h('div', { class: 'box ans sg-yay' }, E('🌟 Great singing, ' + t.S.student.name + '! You sang this song.', '🌟 唱得真棒，' + t.S.student.name + '！你唱完这首歌了。')));
        var b = h('button', { class: 'btn green big', type: 'button' }, when ? '🎤 ' + L('I sang it again!', '我又唱了一次！') : '✅ ' + L('I sang it!', '我唱了！'));
        b.onclick = function () { stopTune(); markSung(s); paintDone(); };
        t.add(doneBox, h('div', { class: 'row' }, b));
      }
      paintDone();

      /* for the piano */
      var piano = h('details', { class: 'card sg-piano' },
        h('summary', null, E('🎹 For the piano: melody and chords', '🎹 钢琴伴奏：旋律和和弦')),
        h('p', { class: 'small' }, E('Key: C major  ·  Time: ' + tune.time + '  ·  Speed: about ' + tune.bpm + ' beats a minute. Every verse uses the same melody and chords.',
          '调：C 大调  ·  拍号：' + tune.time + '  ·  速度：每分钟大约 ' + tune.bpm + ' 拍。每一段的旋律和和弦都一样。')),
        h('div', { class: 'sg-ptable' }, tune.lines.map(function (tl, li) {
          return h('div', { class: 'sg-prow' },
            h('div', { class: 'sg-plyric' }, (s.verses[0][li] || {}).en || ''),
            h('div', { class: 'sg-pcell' }, h('span', { class: 'sg-plabel' }, L('Chords', '和弦')), h('code', null, tl.chords)),
            h('div', { class: 'sg-pcell' }, h('span', { class: 'sg-plabel' }, L('Melody', '旋律')), h('code', null, parseNotes(tl.notes).map(function (x) { return x.n.replace(/\d/, '') + (x.b !== 1 ? '(' + x.b + ')' : ''); }).join(' '))));
        })),
        h('p', { class: 'small muted' }, E('Numbers in brackets = beats held (no number = 1 beat). G7 = G with F on top.', '括号里的数字 = 拍数（没有数字 = 1 拍）。G7 = G 和弦加 F。')));

      t.add(holder,
        h('div', { class: 'page-head' },
          h('p', { class: 'muted small sg-when' }, s.extra ? E('Extra song, just for fun', '额外的歌，只是好玩') : E(dateEn(s.date), dateZh(s.date))),
          h('h1', null, E('🎵 ' + s.title.en, s.title.zh)),
          h('p', { class: 'muted' }, E('Sing it to the tune of: ' + tn.en, '用这首歌的曲调唱：' + tn.zh))),
        h('div', { class: 'card sg-ctl' },
          h('div', { class: 'sg-steps' }, E('1) Listen to the tune.  2) Sing along: the line to sing lights up.  3) Record yourself if you like.  4) Tap "I sang it!".',
            '1）先听曲调。2）跟着唱：要唱的那一行会亮起来。3）想的话可以录音。4）点“我唱了！”。')),
          h('div', { class: 'row' }, playBtn, slowBtn, chBtn),
          h('p', { class: 'small muted' }, E('No sound on an iPhone or iPad? Turn off silent mode and turn the volume up.', '在 iPhone 或 iPad 上没有声音？关掉静音，把音量调大。')),
          alertBox),
        lyrics,
        h('div', { class: 'card' }, h('h2', { class: 'sec' }, E('🎤 Sing and record', '🎤 唱歌和录音')), recBox,
          h('p', { class: 'small muted' }, E('Your recording stays on this device. Play it to Roy in class!', '录音只保存在这台设备上。上课时放给 Roy 老师听吧！')), doneBox),
        piano,
        h('div', { class: 'row sg-nav' },
          s.book ? s.book.split(' ').map(function (c) { return h('a', { class: 'btn ghost', href: '#/book/' + c }, '📖 ' + L('Main Book ' + c, '主课本 ' + c)); }) : null,
          prev ? h('a', { class: 'btn ghost', href: '#/songs/' + prev.date }, '‹ ' + L('Song before', '上一首')) : null,
          next ? h('a', { class: 'btn ghost', href: '#/songs/' + next.date }, L('Next song', '下一首') + ' ›') : null,
          h('a', { class: 'btn ghost', href: '#/songs' }, '🎵 ' + L('All my songs', '我所有的歌'))));
    });
  }

  window.addEventListener('hashchange', function () { stopTune(); stopRec(); });

  window.TutSong = {
    dailyStep: dailyStep,
    render: function (parts) { if (parts[1]) renderSong(parts[1]); else renderList(); }
  };
})();
