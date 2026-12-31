/* Tutoring site engine.
   One file runs every student page. Content comes from site/data/<student>/*.json.
   Plain JavaScript, no frameworks, no build step. */
(function () {
  'use strict';

  var STUDENT_ID = window.STUDENT_ID;
  var DATA = '../data/' + STUDENT_ID + '/';
  var LESSON_FIRST = STUDENT_ID === 'issie' || STUDENT_ID === 'lyra';
  var SUBJECT_ART = { M: 'maths', maths: 'maths', S: 'science', science: 'science',
    E: 'english', R: 'english', geography: 'geography', SS: 'social', H: 'health' };
  function subjectArt(sb, fallback) {
    var id = sb && SUBJECT_ART[sb.id];
    return LESSON_FIRST && id ? h('img', { class: 'subject-sticker', src: '../assets/img/lesson-stickers/' + id + '.webp',
      width: 52, height: 52, loading: 'lazy', decoding: 'async', alt: '' }) : fallback;
  }
  function moduleArt(m) {
    var code = String((m.book || [])[0] || '').split(':')[0];
    var part = code && codePart(code);
    var sb = (S.student.subjects || []).filter(function (x) { return subjParts(x).indexOf(part) >= 0; })[0];
    var icon = m.icon || '📘';
    return subjectArt(sb, icon + ' ');
  }
  if (STUDENT_ID === 'lyra') document.documentElement.classList.add('lyra-view');
  var S = { student: null, weeks: {}, lang: 'en', cleanup: null, pos: {}, relang: null };
  var main;

  /* ---------------- helpers ---------------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (arguments.length > 2) { for (var a = 1; a < arguments.length; a++) add(el, arguments[a]); return; }
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function key(k) { return 'tut_' + STUDENT_ID + (S.who === 'roy' ? '_roy' : '') + '_' + k; }
  var WHO_KEY = 'tut_' + STUDENT_ID + '_who';
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + pad(sec % 60); }

  /* Display maths without changing the source strings used for scoring or speech. */
  var FRACTION_GLYPHS = {
    '¼': ['1', '4'], '½': ['1', '2'], '¾': ['3', '4'], '⅐': ['1', '7'], '⅑': ['1', '9'],
    '⅒': ['1', '10'], '⅓': ['1', '3'], '⅔': ['2', '3'], '⅕': ['1', '5'], '⅖': ['2', '5'],
    '⅗': ['3', '5'], '⅘': ['4', '5'], '⅙': ['1', '6'], '⅚': ['5', '6'],
    '⅛': ['1', '8'], '⅜': ['3', '8'], '⅝': ['5', '8'], '⅞': ['7', '8']
  };
  /* Match tight fraction notation. Preserve units (m/s), dates with multiple slashes,
     and spaced slashes used to separate labels or table values. */
  var FRACTION_TOKEN = /(^|[^A-Za-z0-9_\/.:-])(?:(?:([−-]?\d+)[ \u00a0]*)?([¼½¾⅐-⅞])|([−-]?\d+[ \u00a0]+)?([−-]?(?:\([0-9abcknxyz +×÷−.\-]{1,35}\)|\d+[abcknxyz]?|[abcknxyz]|分母))[\/⁄]([−-]?(?:\d+[abcknxyz]?|[abcknxyz]|分子))(?![A-Za-z0-9_\/⁄]|\.\d|[-:]\d))/g;
  function rich(str) {
    var frag = document.createDocumentFragment(), last = 0, m;
    str = str == null ? '' : String(str);
    FRACTION_TOKEN.lastIndex = 0;
    while ((m = FRACTION_TOKEN.exec(str))) {
      var pair = m[3] && FRACTION_GLYPHS[m[3]];
      if (!pair && !m[5]) continue;
      var top = pair ? pair[0] : m[5], bottom = pair ? pair[1] : m[6];
      if (!pair && (/^[a-z]$/.test(top) && /^[a-z]$/.test(bottom)) &&
          !/^(?:a\/a|b\/a|x\/x|x\/y|y\/x|n\/n)$/.test(top + '/' + bottom)) continue;
      if (/^\([^\d]*\)$/.test(top) && !/[abcknxyz]/.test(top)) continue;
      if (top.charAt(0) === '(') top = top.slice(1, -1);
      var start = m.index + m[1].length;
      if (start > last) frag.appendChild(document.createTextNode(str.slice(last, start)));
      var fraction = h('span', { class: 'frac', role: 'math', 'aria-label': top + ' over ' + bottom },
        h('span', null, top), h('span', null, bottom));
      var whole = pair ? m[2] : m[4];
      frag.appendChild(whole ? h('span', { class: 'mixed-frac' }, whole.trim() + ' ', fraction) : fraction);
      last = FRACTION_TOKEN.lastIndex;
    }
    if (last < str.length) frag.appendChild(document.createTextNode(str.slice(last)));
    return frag;
  }

  /* ---------------- language ---------------- */
  var UI = {
    en: {
      hi: 'Hi {n}!', thisWeek: 'This Week', anytime: 'Practice Anytime', past: 'Past Weeks', print: 'Print this week',
      back: '← Back', start: 'Start', next: 'Next →', again: 'Play again', check: 'Check', hear: '🔊 Hear it', slow: '🐢 Slow',
      letter: '💡 Letter hint', practice: 'Practice mode', test: 'Test mode', all: 'All words', words: 'words',
      notQuite: 'Not quite. The answer is:', wordIs: 'Not quite. The word is:', tryLater: 'This word will come back later.',
      allCorrect: 'You spelled every word correctly!', testDone: 'Test finished!', yourScore: 'Your score',
      missedWords: 'Words to practise', know: '✅ I know it', learning: '😅 Still learning', shuffle: '🔀 Shuffle',
      tapFlip: 'Tap the card to flip it', knowAll: 'You know all the cards!', practiseLearning: 'Practise the "still learning" cards',
      time: 'Time', best: 'Best time', newBest: 'New best time!', mistakes: 'Mistakes', points: 'points', streak: 'Streak',
      timeUp: "Time's up!", correctOf: 'correct', question: 'Question', of: 'of', finish: 'Finish',
      kwFirst: 'Key words first', ready: "I'm ready to read →", toQs: 'Answer the questions →', readMe: '🔊 Read to me',
      writeTask: 'Write a complete sentence', checklist: 'Checklist', capital: 'Starts with a capital letter', stop: 'Ends with a full stop',
      noNames: 'No names', sense: 'It makes sense (tick this yourself)', done: "I'm finished", model: 'Example answer',
      hint: '💡 Hint', step1: 'Show Step 1', nextStep: 'Show next step', answer: 'Answer', why: '✅ WHY', step: 'Step',
      prev: '← Previous', tryPaper: 'Try it on paper first. Then check each step.',
      tables: 'Times Tables Sprint', chooseTables: 'Choose your tables', accRound: '1. Accuracy round (no timer)', speedRound: '2. Speed round (60 seconds)',
      accFirst: 'Get the answers right first. Then go for speed!', spellingBank: 'All my spelling words', cardsBank: 'All my key words',
      noWeek: 'Your teacher will add this week soon.', loadError: 'Sorry, this page could not load. Check your internet and try again.',
      typeHere: 'Type the word here', saved: 'Your score is saved.', week: 'Week', firstTry: 'right first time',
      groups: 'Choose a list', hwReview: 'Homework Review', hwLog: 'Homework Log', workbook: 'Workbook', morePractice: 'More practice'
    },
    zh: {
      hi: '你好，{n}！', thisWeek: '本周', anytime: '随时练习', past: '以前的周', print: '打印本周',
      back: '← 返回', start: '开始', next: '下一个 →', again: '再玩一次', check: '检查', hear: '🔊 听', slow: '🐢 慢速',
      letter: '💡 字母提示', practice: '练习模式', test: '考试模式', all: '全部单词', words: '个词',
      notQuite: '差一点！正确答案是：', wordIs: '差一点！这个词是：', tryLater: '这个词等一下会再出现。',
      allCorrect: '你把所有单词都拼对了！', testDone: '考试完成！', yourScore: '你的分数',
      missedWords: '要多练习的词', know: '✅ 我会了', learning: '😅 还在学', shuffle: '🔀 打乱',
      tapFlip: '点卡片翻面', knowAll: '你全部都会了！', practiseLearning: '练习“还在学”的卡片',
      time: '时间', best: '最好成绩', newBest: '新纪录！', mistakes: '错误', points: '分', streak: '连对',
      timeUp: '时间到！', correctOf: '题答对', question: '第', of: '题，共', finish: '完成',
      kwFirst: '先学关键词', ready: '我准备好读了 →', toQs: '去回答问题 →', readMe: '🔊 读给我听',
      writeTask: '写一个完整的句子', checklist: '检查表', capital: '句首是大写字母', stop: '句尾有句号',
      noNames: '没有写名字', sense: '句子通顺（自己打勾）', done: '我写完了', model: '参考答案',
      hint: '💡 提示', step1: '显示第 1 步', nextStep: '显示下一步', answer: '答案', why: '✅ 为什么', step: '第几步',
      prev: '← 上一题', tryPaper: '先在纸上做，再一步一步检查。',
      tables: '乘法口诀冲刺', chooseTables: '选择乘法表', accRound: '1. 准确练习（不计时）', speedRound: '2. 速度挑战（60 秒）',
      accFirst: '先做对，再做快！', spellingBank: '我所有的拼写词', cardsBank: '我所有的关键词',
      noWeek: '老师很快会添加本周内容。', loadError: '对不起，页面没有打开。请检查网络再试一次。',
      typeHere: '在这里输入单词', saved: '你的成绩已保存。', week: '周', firstTry: '第一次就对',
      groups: '选择单词表', hwReview: '作业讲评', hwLog: '作业记录', workbook: '练习册', morePractice: '更多练习'
    }
  };
  function bilingual() { return !!(S.student && S.student.bilingual); }
  /* Pages show English AND Chinese together. 17 Dec 2026 (Lawrence): a 中文 on/off switch in the menu; off = English only.
     S.lang is 'both' (Chinese on) or 'en' (Chinese off, and always while printing). Saved per device. */
  var ZH_KEY = 'tut_' + STUDENT_ID + '_zh';
  function dual() { return bilingual() && S.lang === 'both'; }
  /* Join English and Chinese into one line: "Next / 下一个 →", "← Back / 返回". */
  function both(en, zh) {
    en = en == null ? '' : String(en); zh = zh == null ? '' : String(zh);
    if (!zh || zh === en) return en;
    if (/^← /.test(en) && /^← /.test(zh)) zh = zh.slice(2);
    if (/ →$/.test(en) && / →$/.test(zh)) en = en.slice(0, -2);
    return en + ' / ' + zh;
  }
  function T1(k, lang) {
    var own = S.student && S.student.ui && S.student.ui[lang];   /* per-student wording, e.g. gentler feedback */
    if (own && own[k] != null) return own[k];
    var L = UI[lang]; return L[k] != null ? L[k] : UI.en[k];
  }
  function T(k) { return dual() ? both(T1(k, 'en'), T1(k, 'zh')) : T1(k, 'en'); }
  /* Stars instead of marks for students who should not see scores. */
  function scoreText(c, t) { return (S.student && S.student.stars) ? (c ? new Array(Math.min(c, 10) + 1).join('⭐') : '🌱') : c + ' / ' + t; }
  /* Pick text for a value that may be "string" or {en, zh}. */
  function tx(v) {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    return (dual() && v.zh) ? both(v.en || '', v.zh) : (v.en || '');
  }
  /* Instructions, hints and explanations: in 中文 mode show English with Chinese underneath. */
  function bi(v) {
    if (v == null) return null;
    if (typeof v === 'string') return rich(v);
    if (dual() && v.zh) return h('span', null, rich(v.en), h('span', { class: 'zh-sub', lang: 'zh' }, rich(v.zh)));
    return rich(v.en);
  }
  function praise() {
    var en = ['Great job!', 'Well done!', 'Brilliant!', 'You got it!', 'Super!', 'Amazing work!', 'Fantastic!', 'Yes! Keep going!'];
    var zh = ['太棒了！', '做得好！', '真厉害！', '答对了！', '非常好！', '了不起！', '好极了！', '对了！继续加油！'];
    var i = Math.floor(Math.random() * en.length);
    return dual() ? en[i] + ' ' + zh[i] : en[i];
  }

  /* "By completing this I can now..." line at the end of every activity */
  function canNow(a) {
    if (!a || !a.canNow) return null;
    return h('div', { class: 'box teach', style: 'text-align:left' }, h('b', null, '🌟 '), bi(a.canNow));
  }

  /* ---------------- speech ---------------- */
  var voices = [];
  function loadVoices() { try { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; } catch (e) { voices = []; } }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice() {
    var want = (S.student && S.student.voice) || 'en-GB';
    var norm = function (l) { return String(l || '').replace('_', '-'); };
    return voices.filter(function (v) { return norm(v.lang) === want; })[0] ||
      voices.filter(function (v) { return /^en-/.test(norm(v.lang)); })[0] || null;
  }
  /* Play and stop: pressing the same 🔊 button again stops it, and a big ⏹ Stop button shows while audio plays. */
  var speaking = null, stopBar = null;
  function showStop(on) {
    if (!stopBar) {
      stopBar = h('button', { class: 'stopbar hidden', 'aria-label': 'Stop audio', onclick: function () { stopSpeech(); } });
      document.body.appendChild(stopBar);
    }
    stopBar.textContent = '⏹ ' + (dual() ? 'Stop / 停止' : 'Stop');
    stopBar.classList.toggle('hidden', !on);
  }
  function say(text, slow) {
    if (!window.speechSynthesis) return;
    try {
      if (speaking === text + (slow ? '#slow' : '') && (speechSynthesis.speaking || speechSynthesis.pending)) { stopSpeech(); return; }
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var v = pickVoice();
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
      u.rate = slow ? 0.5 : 0.9;
      var me = speaking = text + (slow ? '#slow' : '');
      u.onend = u.onerror = function () { if (speaking === me) { speaking = null; showStop(false); } };
      speechSynthesis.speak(u);
      showStop(true);
    } catch (e) { /* no speech on this device */ }
  }
  function stopSpeech() { speaking = null; try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} if (stopBar) showStop(false); }

  /* ---------------- scores ---------------- */
  var QKEY = key('scoreQueue');
  function localTime() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  /* Login names (25 Nov 2026): teacher LAWRENCE; students DAISY, Lyra, ISSIE (student.json "loginName"). */
  var TEACHER_NAME = 'LAWRENCE';
  function loginName() { return S.student.loginName || S.student.name.toUpperCase(); }
  function whoName() { return S.who === 'roy' ? TEACHER_NAME : loginName(); }
  function record(activity, week, score, total, seconds, missed, wrongItems, codes) {
    var log = lsGet(key('results'), []);
    var rid0 = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    log.unshift({ id: rid0, time: localTime(), who: whoName(), week: week, activity: activity, score: score, total: total,
      seconds: Math.round(seconds || 0), wrong: wrongItems || null, missed: wrongItems ? null : (missed || []), codes: codes || null });
    lsSet(key('results'), log.slice(0, 300));
    var q = lsGet(QKEY, []), rid = rid0;
    q.push({
      id: rid,
      time: localTime(), student: S.who === 'roy' ? TEACHER_NAME + ' (on ' + S.student.name + "'s page)" : S.student.name, week: week, activity: activity,
      score: score, total: total, seconds: Math.round(seconds || 0), missed: (missed || []).join(', ')
    });
    lsSet(QKEY, q);
    flush();
    return rid;
  }
  /* Study clock (9 Dec 2026, Lawrence): a small clock on every lesson page (a Main Book chapter or an activity).
     It counts ACTIVE time only: the page is on screen and was touched in the last 2 minutes.
     When the student leaves the page (or closes or hides it), the time goes to the score sheet as
     "⏱ Time on: <lesson>" (score and total left empty, time in the seconds column), so Lawrence can see
     how long each lesson took. Nothing is sent for Lawrence's own login or from the preview on this computer. */
  var CLK = { key: null, week: '', secs: 0, last: Date.now(), el: null };
  function clockLesson(hash) {
    var p = hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'book' && /^[A-Za-z]+\d+$/.test(p[1] || '')) return { key: 'book/' + p[1], week: 'book' };
    if (p[0] === 'w' && p[1] && p[2] && ['day', 'review', 'reviews'].indexOf(p[2]) < 0) return { key: 'w/' + p[1] + '/' + p[2], week: p[1] };
    return null;
  }
  function clockSave() {
    if (CLK.key && CLK.secs >= 20 && S.who && S.who !== 'roy') {
      var h1 = document.querySelector('main h1') || document.querySelector('h1');
      var label = (h1 ? h1.textContent : CLK.key).replace(/\s+/g, ' ').trim().slice(0, 90);
      var q = lsGet(QKEY, []);
      q.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), time: localTime(), student: S.student.name,
        week: CLK.week, activity: '⏱ Time on: ' + label, score: '', total: '', seconds: Math.round(CLK.secs), missed: 'active study time (page open and used)' });
      lsSet(QKEY, q);
      flush();
    }
    CLK.secs = 0;
  }
  function paintClock() {
    if (!CLK.el) {
      CLK.el = h('div', { class: 'study-clock', title: 'Time on this lesson / 这一课用的时间' });
      var rail = document.querySelector('.side');
      if (rail && NAV) rail.insertBefore(CLK.el, NAV);
      else document.body.appendChild(CLK.el);
    }
    CLK.el.style.display = CLK.key && S.who ? '' : 'none';
    var idle = document.hidden || Date.now() - CLK.last > 120000;
    CLK.el.textContent = '⏱ ' + fmtTime(CLK.secs) + (idle ? ' ⏸' : '');
  }
  function clockRoute() {
    var l = S.revLesson && location.hash==='#/book/'+S.revLesson.id ? null : clockLesson(location.hash);
    if (l && l.key === CLK.key) return;   /* same lesson (for example a language switch): keep counting */
    clockSave();
    CLK.key = l ? l.key : null; CLK.week = l ? l.week : ''; CLK.last = Date.now();
    paintClock();
  }
  setInterval(function () {
    if (CLK.key && !document.hidden && Date.now() - CLK.last <= 120000) CLK.secs += 1;
    if (CLK.el) paintClock();
  }, 1000);
  ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'].forEach(function (e) {
    window.addEventListener(e, function () { CLK.last = Date.now(); }, { passive: true });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) clockSave(); else CLK.last = Date.now(); });
  window.addEventListener('pagehide', clockSave);
  var flushing = false;
  /* Google Form method: each score becomes one form answer, fields separated by tabs. */
  function formLine(r) {
    return [r.time, r.student, r.week, r.activity, r.score, r.total, r.seconds, r.missed, r.id]
      .map(function (v) { return String(v == null ? '' : v).replace(/[\t\n\r]+/g, ' '); }).join('\t');
  }
  function sendBatch(q) {
    var form = window.SCORE_FORM;
    if (form && form.url && form.entry) {
      return Promise.all(q.map(function (r) {
        var body = new URLSearchParams(); body.append(form.entry, formLine(r));
        return fetch(form.url, { method: 'POST', mode: 'no-cors', body: body });
      }));
    }
    return fetch(window.SCORE_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(q) });
  }
  function flush() {
    var ready = window.SCORE_URL || (window.SCORE_FORM && window.SCORE_FORM.url);
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;   /* preview on this computer: never send test scores */
    if (!ready || flushing || navigator.onLine === false) return;
    var q = lsGet(QKEY, []);
    if (!q.length) return;
    flushing = true;
    sendBatch(q)
      .then(function () {
        var sent = {}; q.forEach(function (r) { sent[r.id] = 1; });
        lsSet(QKEY, lsGet(QKEY, []).filter(function (r) { return !sent[r.id]; }));
      })
      .catch(function () { /* offline: keep for later */ })
      .then(function () { flushing = false; });
  }
  window.addEventListener('online', flush);

  /* ---------------- data ---------------- */
  function getJSON(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function loadWeek(id) {
    if (S.weeks[id]) return Promise.resolve(S.weeks[id]);
    return getJSON(DATA + id + '.json').then(function (w) { addAutoReviews(w); S.weeks[id] = w; return w; });
  }
  /* Every homework day with a homework quiz gets its own Homework Review, made from that quiz's questions,
     so she can check and correct her own homework. It opens only after the quiz is submitted. */
  function addAutoReviews(w) {
    return;   /* replaced by Results: wrong answers with the right ones */
    var acts = {}, have = {};
    (w.activities || []).forEach(function (a) { acts[a.id] = a; });
    (w.reviews || []).forEach(function (r) { have[r.date] = true; });
    var extra = [];
    (w.days || []).slice().sort(function (a, b) { return a.date > b.date ? 1 : -1; }).forEach(function (d) {
      if (d.kind !== 'homework' || have[d.date]) return;
      var hw = (d.activities || []).map(function (id) { return acts[id]; }).filter(function (a) { return a && a.type === 'hwquiz' && (a.questions || []).length; });
      if (!hw.length) return;
      extra.push({ id: 'auto-' + d.date, date: d.date, title: d.title || hw[0].title, auto: true, part: hw[0].part,
        hwIds: hw.map(function (a) { return a.id; }),
        pages: hw.map(function (a) {
          return { title: a.title, items: a.questions.map(function (q) {
            return { q: q.q, qzh: q.qzh, ozh: q.ozh, context: q.context, clue: q.clue, options: q.options, answer: q.answer, right: q.options[q.answer], why: q.why, wrong: q.wrong };
          }) };
        }) });
    });
    if (extra.length) w.reviews = (w.reviews || []).concat(extra);
  }
  function hwSubmitted(week, r) {
    return !r.auto || r.hwIds.every(function (id) { var s = lsGet(key('hw_' + week + '_' + id), null); return !!(s && s.submitted); });
  }
  function weekIds() { return (S.student.weeks || []).slice().sort().reverse(); }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function weekLabel(id) {
    var p = id.split('-'), a = new Date(+p[0], +p[1] - 1, +p[2]), b = new Date(a.getTime() + 6 * 864e5);
    var en = a.getDate() + (a.getMonth() === b.getMonth() ? '' : ' ' + MONTHS[a.getMonth()]) + ' to ' + b.getDate() + ' ' + MONTHS[b.getMonth()];
    if (dual()) return both(en, (a.getMonth() + 1) + '月' + a.getDate() + '日至' + (b.getMonth() === a.getMonth() ? '' : (b.getMonth() + 1) + '月') + b.getDate() + '日');
    return en;
  }

  /* ---------------- frame + router ---------------- */
  var ICONS = { spelling: '🔤', flashcards: '🃏', match: '🧩', quiz: '⚡', reading: '📖', guided: '🧮', lesson: '📽️', fillblank: '✍️', keypoints: '🔑', hwquiz: '🏠' };

  /* English with the Chinese in small letters underneath (menus, titles, labels) */
  function E(en, zh) { return dual() && zh ? h('span', { class: 'ez' }, en, h('small', { lang: 'zh' }, zh)) : en; }
  var NAV = null, NAV_TOGGLE = null;
  /* Shared, lightweight outline icons for the left menu. Content art stays unchanged. */
  var MENU_PATHS = {
    menu: 'M4 6h16M4 12h16M4 18h16',
    work: 'M6 4h12a2 2 0 0 1 2 2v14H4V6a2 2 0 0 1 2-2zM9 3h6v4H9zM8 12h8M8 16h8',
    learn: 'M12 5v15M12 5C9 3 5 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-1-9 1z',
    exercises: 'M5 3h14v18H5zM8 7h8M8 11h8M8 15h4',
    extra: 'M12 3l2.3 6.4H21l-5.4 4 2.1 6.6-5.7-4-5.7 4 2.1-6.6-5.4-4h6.7z',
    today: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7',
    results: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16V5M20 16V9',
    homework: 'M6 3h9l3 3v15H6zM15 3v4h4M9 12h6M9 16h6',
    class: 'M3 4h18v13H3zM7 21l5-4 5 4M7 8h10M7 12h6',
    calendar: 'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M7 14h2M12 14h2M17 14h1M7 17h2M12 17h2',
    ask: 'M3 4h18v13H9l-6 4zM9 9a3 3 0 0 1 6 0c0 2-3 2-3 4M12 15v.1',
    words: 'M4 19L10 5l6 14M6.5 13h7M16 5h5M18.5 5v14',
    subjects: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    library: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 3 15-4 1z',
    practice: 'M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9zM12 7a5 5 0 1 0 5 5 5 5 0 0 0-5-5zM12 11h.1',
    arcade: 'M7 7h10c2 0 4 3 5 7s-1 5-3 3l-4-3H9l-4 3c-2 2-4 1-3-3s3-7 5-7zM7 9v5M4.5 11.5h5M16 10h.1M19 13h.1',
    drawings: 'M4 19l1-5L16 3l5 5-11 11zM14 5l5 5M4 19l5-1',
    comic: 'M3 4h18v16l-6-4H3zM7 9h10M7 12h6',
    songs: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-3-3c2 0 3 1 3 3zM21 16a3 3 0 1 1-3-3c2 0 3 1 3 3z',
    party: 'M4 20l4-14 10 10zM14 5l2-2M19 9l2-1M18 5l2-3M11 10l3 3',
    person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-2a8 8 0 0 1 16 0v2'
  };
  function menuIcon(name) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false'); svg.setAttribute('class', 'menu-icon');
    var path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', MENU_PATHS[name] || (name.indexOf('book') === 0 ? MENU_PATHS.learn : MENU_PATHS.homework));
    svg.appendChild(path);
    return svg;
  }
  function closeMobileMenu(restoreFocus) {
    if (!NAV || !NAV_TOGGLE || !window.matchMedia('(max-width: 899px)').matches) return;
    var focusedInMenu = NAV.contains(document.activeElement);
    NAV.classList.remove('mobile-open');
    NAV_TOGGLE.setAttribute('aria-expanded', 'false');
    if (restoreFocus) NAV_TOGGLE.focus();
    else if (focusedInMenu && main) main.focus({ preventScroll: true });
  }
  function frame() {
    NAV = h('nav', { class: 'nav hub-menu', id: 'study-menu', 'aria-label': 'Study navigation' });
    NAV_TOGGLE = h('button', { class: 'menu-toggle', type: 'button', 'aria-controls': 'study-menu', 'aria-expanded': 'false', onclick: function () {
      var open = NAV.classList.toggle('mobile-open');
      NAV_TOGGLE.setAttribute('aria-expanded', String(open));
    } }, menuIcon('menu'), h('span', {class: 'menu-toggle-text'}, E('Menu', '菜单')), h('span', {class: 'menu-chevron', 'aria-hidden': 'true'}));
    NAV.addEventListener('click', function (e) { if (e.target.closest('a')) closeMobileMenu(false); });
    var side = h('aside', { class: 'side', onkeydown: function(e) { if (e.key === 'Escape') closeMobileMenu(true); } },
      h('a', { class: 'brand', href: '#/', onclick: function() { closeMobileMenu(false); } }, h('span', { class: 'brand-dot' }, S.student.name.charAt(0)),
        h('span', null, h('b', null, S.student.name), h('small', null, L('My study space', '我的学习空间')))),
      NAV_TOGGLE, NAV);
    main = h('main', { class: 'wrap', id: 'main', tabindex: '-1' });
    document.body.appendChild(h('div', { class: 'app' }, side, main));
    paintFrame();
  }
  function paintFrame() {
    if (!NAV) return;
    var openGroups = {};
    [].forEach.call(NAV.querySelectorAll('details[data-menu-group]'), function (group) { openGroups[group.getAttribute('data-menu-group')] = group.open; });
    clear(NAV);
    clear(NAV_TOGGLE.querySelector('.menu-toggle-text'));
    add(NAV_TOGGLE.querySelector('.menu-toggle-text'), E('Menu', '菜单'));
    /* 中文 on/off switch stays first inside the menu. */
    if (bilingual() && !window.TEACHER_MODE) {
      var zhOn = S.lang === 'both';
      NAV.appendChild(h('button', { class: 'zh-switch' + (zhOn ? ' on' : ''), 'aria-pressed': zhOn ? 'true' : 'false', title: zhOn ? 'Turn Chinese off' : 'Turn Chinese on',
        onclick: function () { var l = S.lang === 'both' ? 'en' : 'both'; try { localStorage.setItem(ZH_KEY, l); } catch (e) {} setLang(l); } },
        h('span', { class: 'zh-dot' }), h('span', null, '中文 ' + (zhOn ? 'ON' : 'OFF'))));
    }
    var st = S.student, items = [['g', 'My work', '我的功课', 'work'], ['today', '#/', '🏠', 'Today', '今天'], ['results', '#/results', '📊', 'My results', '我的成绩'], ['revision', '#/revision', '📖', 'My revision', '错题复习'], ['practical', 'practical.html', '🧪', 'Practical activities', '实践活动'],
      ['calendar', '#/calendar', '📅', 'Calendar', '日历'], ['ask', '#/ask', '🙋', 'Ask your teacher', '问老师']];
    items.push(['g', 'Learn', '学习', 'learn'], ['subjects', '#/subject', '🗂️', 'Subjects', '科目']);
    if (st.mainBook && splitBooks()) splitBooks().forEach(function (sb) { items.push(['book-' + sb.id, '#/book/' + sb.id, sb.icon || '📖', sb.book.en, sb.book.zh]); });
    else if (st.mainBook) items.push(['book', '#/book', '📖', 'Main Book', '主课本']);
    items.push(['words', '#/words', '🔤', 'Words of the Week', '本周单词']);
    (st.important || []).forEach(function (x) { items.push([x.id, '#/w/' + x.week + '/' + x.id, x.icon || '⭐', x.en, x.zh]); });
    if (st.library) items.push(['library', '#/library', '📚', 'Library', '资料库']);
    items.push(['g', 'Exercises', '练习', 'exercises'], ['homework', '#/homework', '📝', 'Homework', '作业'], ['class', '#/class', '👩‍🏫', 'Class with Roy', '和 Roy 上课']);
    if (st.schoolHomework) items.push(['school', '#/school', '🏫', 'School homework', '学校作业']);
    if (st.reviewPapers && st.reviewPapers.length) { items.push(['g', 'School Review', '学校复习卷', 'homework']); st.reviewPapers.forEach(function (x) { items.push([x.id, '#/w/' + x.week + '/' + x.id, x.icon || '📋', x.en, x.zh]); }); }
    items.push(['g', 'Practise and play', '练习和游戏', 'extra']);
    items.push(['practice', '#/practice', '🎯', 'More practice', '更多练习'], ['arcade', 'arcade.html', '🎮', 'Game Arcade', '游戏厅'], ['drawings', '#/drawings', '🎨', 'My drawings', '我的画']);
    if (window.TutComic && window.TutComic.hasComic) items.push(['comic', '#/comic', '💬', 'My comic strip', '我的连环漫画']);
    if (window.TutSong) items.push(['songs', '#/songs', '🎵', 'My songs', '我的歌']);
    if (window.TutParty && window.TutParty.on()) items.push(['party', '#/party', '🎉', 'Party time', '派对时间']);   /* last class party (party.js) */
    var rows = NAV;
    items.forEach(function (it) {
      if (it[0] === 'g') {
        var group = h('details', { class: 'menu-section', 'data-menu-group': it[3],
          open: openGroups[it[3]] !== undefined ? openGroups[it[3]] : it[3] === 'work' && !location.hash.replace(/^#\/?/, '') });
        var heading = h('summary', { class: 'menu-heading' }, menuIcon(it[3]),
          h('span', { class: 'menu-label' }, E(it[1], it[2])), h('span', { class: 'menu-chevron', 'aria-hidden': 'true' }));
        rows = h('div', { class: 'menu-rows' });
        group.appendChild(heading); group.appendChild(rows); NAV.appendChild(group);
        return;
      }
      rows.appendChild(h('a', { href: it[1], 'data-nav': it[0], class: 'menu-row' + (S.nav === it[0] ? ' on' : ''),
        'aria-current': S.nav === it[0] ? 'location' : null }, menuIcon(it[0] === 'school' ? 'homework' : it[0]), h('span', { class: 'menu-label' }, E(it[3], it[4]))));
    });
    if (S.who) NAV.appendChild(h('button', { class: 'who-chip', onclick: function () { S.who = null; try { localStorage.removeItem(WHO_KEY); } catch (e) {} closeMobileMenu(false); route(); } },
      menuIcon('person'), E(whoName() + ' · ' + 'log out', whoName() + ' · 退出')));
    if (S.who && S.who !== 'roy') NAV.appendChild(h('button', { class: 'who-chip', onclick: function () { S.who = null; S.wantTeacher = true; try { localStorage.removeItem(WHO_KEY); } catch (e) {} closeMobileMenu(false); paintFrame(); route(); } },
      menuIcon('class'), E('Teacher login', '老师登录')));
  }
  function setNav(id) {
    var map = { '': 'today', w: S.nav, log: 'results', subject: 'subjects', tables: 'practice', bank: 'practice' };
    S.nav = map.hasOwnProperty(id) ? map[id] : id;
    if (!NAV) return;
    var links = NAV.querySelectorAll('a[data-nav]');
    /* Exact links for review papers and fixed lessons take precedence over the current section. */
    if (id === 'w') [].forEach.call(links, function (a) { if (a.getAttribute('href') === location.hash) S.nav = a.getAttribute('data-nav'); });
    [].forEach.call(links, function (a) {
      var active = a.getAttribute('data-nav') === S.nav;
      a.classList.toggle('on', active);
      if (active) { a.setAttribute('aria-current', 'location'); var group = a.closest('details'); if (group) group.open = true; }
      else a.removeAttribute('aria-current');
    });
  }
  function clearCourseMenu() {
    if (!NAV) return;
    var existing = NAV.querySelector('.menu-course-context');
    if (existing) existing.remove();
  }
  function courseMenu(parentId, title, groups) {
    if (!NAV) return;
    clearCourseMenu();
    var parent = NAV.querySelector('a[data-nav="' + parentId + '"]');
    if (!parent) return;
    var context = h('div', { class: 'menu-course-context', 'aria-label': tx(title) }, h('b', { class: 'menu-course-title' }, bi(title)));
    groups.forEach(function (g) {
      if (!g.rows.length) return;
      var selected = g.rows.some(function (r) { return r.current; });
      var children = h('div', { class: 'menu-rows' }, g.rows.map(function (r) {
        return h('a', { class: 'menu-row menu-course-row' + (r.current ? ' on' : ''), href: r.href,
          'aria-current': r.current ? 'page' : null }, menuIcon(r.icon || 'learn'), h('span', { class: 'menu-label' }, bi(r.title)));
      }));
      context.appendChild(h('details', { class: 'menu-course-group', open: selected || g.open },
        h('summary', { class: 'menu-heading' }, h('span', { class: 'menu-label' }, bi(g.title)),
          h('span', { class: 'menu-chevron', 'aria-hidden': 'true' })), children));
    });
    if (context.querySelector('[aria-current]')) parent.removeAttribute('aria-current');
    parent.after(context);
    if (window.matchMedia('(min-width: 900px)').matches) {
      var side = NAV, current = context.querySelector('[aria-current]') || parent;
      if (side && current) {
        var box = current.getBoundingClientRect(), rail = side.getBoundingClientRect();
        if (box.bottom > rail.bottom || box.top < rail.top) side.scrollTop += box.top - rail.top - 60;
      }
    }
  }
  function setLang(l) { var restoreFocus = document.activeElement && document.activeElement.classList.contains('zh-switch'); S.lang = l; lsSet(key('lang'), l); paintFrame(); if (restoreFocus && NAV) { var toggle = NAV.querySelector('.zh-switch'); if (toggle) toggle.focus(); } S.relang = location.hash; var y = window.scrollY; route(); setTimeout(function () { window.scrollTo(0, y); }, 300); }
  /* Remember where she is (page, question, answers) so changing language does not start again. */
  function keep(name, fresh, force) {
    var pk = location.hash + '|' + name;
    if (!force && S.relang === location.hash && S.pos[pk]) return S.pos[pk];
    if (!fresh) return null;
    return (S.pos[pk] = fresh());
  }
  /* The next question or card not done yet, after the one on screen (wraps round). -1 = all done. */
  function nextFree(n, i, isDone) {
    for (var s = 1; s < n; s++) { var k = (i + s) % n; if (!isDone(k)) return k; }
    return isDone(i) ? -1 : i;
  }
  /* Number buttons 1, 2, 3 ... to jump to any question or card. */
  function numStrip(n, cur, stateFn, pick) {
    if (n < 2) return null;
    var d = h('div', { class: 'numstrip', role: 'navigation', 'aria-label': 'Jump to' });
    for (var k = 0; k < n; k++) (function (k) {
      var s = stateFn(k);
      d.appendChild(h('button', { class: 'num' + (s ? ' ' + s : '') + (k === cur ? ' on' : ''), onclick: function () { if (k !== cur) pick(k); } }, String(k + 1)));
    })(k);
    setTimeout(function () { var on = d.querySelector('.on'); if (on && d.scrollWidth > d.clientWidth) d.scrollLeft = on.offsetLeft - d.offsetLeft - d.clientWidth / 2 + 21; }, 0);
    return d;
  }

  function show() {
    clear(main);
    for (var i = 0; i < arguments.length; i++) add(main, arguments[i]);
    /* All learner routes have a visible return path, unless the lesson already supplies its own. */
    var hash = location.hash.replace(/^#\/?/, '');
    if (S.who && hash && !main.querySelector('a.back, a.lesson-back')) main.insertBefore(backLink('#/'), main.firstChild);
  }
  /* Back always goes to the page you came from (kept for this tab, even after a reload) */
  var TRAIL_KEY = 'trail_' + (window.STUDENT_ID || '');
  function trail() { try { return JSON.parse(sessionStorage.getItem(TRAIL_KEY)) || []; } catch (e) { return []; } }
  function noteTrail() {
    var t = trail(), cur = location.hash || '#/';
    if (cur === '#' ) cur = '#/';
    if (t.length > 1 && t[t.length - 2] === cur) t.pop();
    else if (t[t.length - 1] !== cur) t.push(cur);
    if (t.length > 40) t = t.slice(-40);
    try { sessionStorage.setItem(TRAIL_KEY, JSON.stringify(t)); } catch (e) {}
  }
  function prevPage() { var t = trail(); return t.length > 1 ? t[t.length - 2] : null; }
  /* 17 Dec 2026: every Back button says where it goes. */
  function backName(hash) {
    var x = (hash || '#/').replace(/^#\/?/, '');
    var m = [[/^$/, 'Home', '首页'], [/^(?:day\/|w\/[^/]+\/day\/)/, 'this day', '这一天'], [/^(?:week\/|w\/[^/]+$)/, 'the week', '这一周'], [/^w\/[^/]+\/(?:reviews|review\/)/, 'the review', '讲评'], [/^w\/[^/]+\//, 'the activity', '活动'], [/^homework/, 'Homework', '作业'], [/^class/, 'Class with Roy', '和 Roy 上课'],
      [/^calendar/, 'the Calendar', '日历'], [/^subject\//, 'the subject', '科目'], [/^book\/[A-Za-z]+\d/, 'the previous lesson', '上一课'], [/^book/, 'the book', '课本'],
      [/^try|^quiz|^act/, 'the quiz', '小测'], [/^party/, 'the party', '派对']].filter(function (r) { return r[0].test(x); })[0];
    return m ? L('← Back to ' + m[1], '← 回到' + m[2]) : T('back');
  }
  function backLink(href) { var to = prevPage() || href || '#/'; return h('a', { class: 'back', href: to }, backName(to)); }

  function route() {
    if (S.cleanup) { try { S.cleanup(); } catch (e) {} S.cleanup = null; }
    stopSpeech();
    clockRoute();
    noteTrail();
    var parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    window.scrollTo(0, 0);
    clearCourseMenu();
    setNav(parts[0] || 'today');
    if (!S.who) return renderWho();
    if (parts[0] === 'homework') return renderDayList('homework');
    if (parts[0] === 'class') return renderDayList('class');
    if (parts[0] === 'calendar') return renderDayList('all');
    if (parts[0] === 'review') return parts[3] ? renderTry(parts[1], parts[2], +parts[3]) : renderResults();   /* Homework Review is now inside My results */
    if (parts[0] === 'res') return renderRes(parts);
    if (parts[0] === 'revision') return renderRevision(parts[1], parts[2]);
    if (parts[0] === 'results' || parts[0] === 'log') return renderResults();
    if (parts[0] === 'practice') return renderPractice();
    if (parts[0] === 'words') return renderWords();
    if (parts[0] === 'mw' && parts[1]) return renderModWords(parts[1], parts[2]);
    if (parts[0] === 'mm' && S.student.mathsMidterm) return renderMM(parts);
    if (parts[0] === 'w' && parts[1]) {
      return loadWeek(parts[1]).then(function (w) {
        if (parts[2] === 'reviews') renderResults();
        else if (parts[2] === 'review') renderReview(w, parts[3]);
        else if (parts[2] === 'day') renderDay(w, parts[3]);
        else if (parts[2]) renderActivity(w, parts[2], S.student.id === 'issie' && parts[3] === 'midterm'); else renderWeek(w, false);
      }).catch(renderError);
    }
    if (parts[0] === 'log') return renderLog();
    if (parts[0] !== 'book' && S.returnTo && location.hash !== S.returnTo.hash) S.returnTo = null;
    if (parts[0] !== 'book') S.modQuiz = null;
    if (parts[0] === 'book') return renderBook(parts[1], parts[2]);
    if (parts[0] === 'subject') return parts[1] ? renderSubject(parts[1], parts[2] || 'overview') : renderSubjects();
    if (parts[0] === 'school') return renderSchool(parts[1], parts[2]);
    if (parts[0] === 'ask') return renderAsk();
    if (parts[0] === 'library') return renderLibrary();
    if (parts[0] === 'drawings') return S.who === 'roy' && window.TutDraw ? window.TutDraw.renderTeacher() : renderDrawings();
    if (parts[0] === 'songs' && window.TutSong) return window.TutSong.render(parts);   /* daily songs live in song.js */
    if ((parts[0] === 'comic' || parts[0] === 'draw') && window.TutComic) return window.TutComic.render(parts);   /* comic + drawing of the day */   /* comic strip lives in comic.js */
    if (parts[0] === 'party' && window.TutParty) return window.TutParty.render(parts);   /* last class party (party.js) */
    if (parts[0] === 'tables') return renderTables();
    if (parts[0] === 'bank') return renderBank(parts[1]);
    renderToday();
  }
  function renderError() { show(h('div', { class: 'card empty' }, h('p', null, T('loadError')), backLink())); }


  /* ---------------- who is working? ---------------- */
  /* Type your name, then tap the name we suggest. Any spelling of the student's name (or a typo) gives
     the student's name; anything close to Lawrence / Roy / teacher gives LAWRENCE (teacher, own saved space). */
  function editDist(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function guessWho(text) {
    var t = String(text || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!t) return null;
    var teacher = ['lawrence', 'laurence', 'lawrance', 'roy', 'troy', 'teacher', 'sir', 'mrroy', 'teacherroy', 'lawrencejose'];
    var near = teacher.some(function (x) { return x.indexOf(t) === 0 && t.length >= 3 || editDist(t, x) <= Math.max(1, Math.floor(x.length / 4)); });
    return near ? 'roy' : 'student';
  }
  /* Teacher PIN (9 Dec 2026, Lawrence): the teacher login needs 7777.
     Light protection only: it stops a student logging in as the teacher by mistake. */
  function teacherPinOk(v) { v = String(v || '').replace(/\s/g, ''); return v === '7777'; }
  function renderWho() {
    var pickWho = function (w) {
      // Keep an incoming deep link through the local identity prompt.
      // Only normalise an empty address to Today; no new login or scoring behaviour.
      var requested = location.hash || '#/';
      S.who = w; lsSet(WHO_KEY, w); paintFrame();
      if (location.hash !== requested) history.replaceState(history.state, '', requested);
      route();
    };
    var askPin = function () {
      clear(sugg); tbtn.style.display = 'none';
      var pin = h('input', { type: 'password', inputmode: 'numeric', class: 'who-input', autocomplete: 'off', placeholder: L('Teacher password', '老师密码'), 'aria-label': 'Teacher password' });
      var msg = h('p', { class: 'small muted' }, E('Only for Lawrence. Your tries are kept apart from ' + S.student.name + "'s results.", '只给 Lawrence 老师用。你做的题不会算进 ' + S.student.name + ' 的成绩。'));
      var go = function () {
        if (teacherPinOk(pin.value)) return pickWho('roy');
        pin.value = ''; clear(msg); add(msg, h('b', { style: 'color:#d23c3c' }, E('Wrong password. Try again.', '密码不对，再试一次。')));
      };
      pin.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      add(sugg, h('p', { class: 'who-ask' }, '👨‍🏫 ' + L('Teacher login', '老师登录')), pin, msg,
        h('div', { class: 'row', style: 'justify-content:center' },
          h('button', { class: 'btn', onclick: go }, L('Log in', '登录')),
          h('button', { class: 'btn ghost', onclick: function () { inp.value = ''; paint(); } }, L('← Back to names', '← 回到名字'))));
      setTimeout(function () { try { pin.focus(); } catch (e) {} }, 50);
    };
    var sugg = h('div', { class: 'who-sugg' });
    var inp = h('input', { type: 'text', class: 'who-input', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false',
      placeholder: L('Type your name here', '在这里输入你的名字'), 'aria-label': 'Your name' });
    var tbtn = h('button', { class: 'btn ghost who-teacher', onclick: function () { askPin(); } }, '👨‍🏫 ' + L('Teacher login', '老师登录'));
    function paint() {
      clear(sugg); tbtn.style.display = '';
      var g = guessWho(inp.value);
      if (!g) return add(sugg, h('p', { class: 'muted small' }, E('Start typing, then tap your name.', '开始输入，然后点你的名字。')));
      add(sugg, h('p', { class: 'who-ask' }, E('Is this what you mean?', '你是指这个名字吗？')),
        h('button', { class: 'who-name', onclick: function () { if (g === 'roy') askPin(); else pickWho(g); } },
          h('span', { class: 'who-ico' }, g === 'roy' ? '👨‍🏫' : '🙋'),
          h('span', null, h('b', null, g === 'roy' ? TEACHER_NAME : loginName()),
            h('small', null, g === 'roy' ? E('Teacher', '老师') : E('Student', '学生'))),
          h('span', { class: 'who-go' }, E('Tap to log in →', '点这里登录 →'))));
    }
    inp.addEventListener('input', paint);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var g = guessWho(inp.value); if (g === 'roy') askPin(); else if (g) pickWho(g); } });
    show(h('div', { class: 'card who' },
      h('div', { class: 'who-logo' }, S.student.name.charAt(0)),
      h('h1', null, E('Log in', '登录')),
      h('p', { class: 'muted' }, E('Type your name. Your homework and results are saved under it.', '输入你的名字。你的作业和成绩会保存在这个名字下。')),
      inp, sugg, tbtn));
    paint();
    if (S.wantTeacher) { S.wantTeacher = false; return askPin(); }
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
  }

  /* ---------------- shared pieces ---------------- */
  /* Chinese under every question and option (q.qzh, q.ozh = {"option text": "中文"}). */
  function QT(q) { return h('span', null, rich(String(q.q)), q.qzh && dual() ? h('span', { class: 'zh-sub', lang: 'zh' }, rich(String(q.qzh))) : null); }
  function OT(q, o) { var z = q.ozh && q.ozh[o]; return h('span', null, rich(String(o)), z && z !== String(o) && dual() ? h('span', { class: 'zh-sub', lang: 'zh' }, rich(z)) : null); }
  /* Every answer explains itself: why the right answer is right, and (when the child picked another) why that one is wrong.
     q.wrong is {"option text": {en, zh}}. */
  function optLabel(o) { o = String(o == null ? '' : o).replace(/[*_`]/g, ''); return o.length <= 32 ? '\u201c' + o + '\u201d' : null; }
  function whyBox(q, your, cls) {
    var right = q.options ? q.options[q.answer] : q.right;
    var bad = your != null && your !== right ? your : null;
    var ww = q.wrongWhy || (bad != null && q.wrong ? q.wrong[bad] : null);
    if (!q.why && !ww) return null;
    var rl = optLabel(right), bl = optLabel(bad);
    return h('div', { class: cls || 'wwhy' },
      q.why ? h('div', { class: 'why-right' }, h('b', null, '\u2705 ' + (rl ? L('Why ' + rl + ' is right: ', '\u4e3a\u4ec0\u4e48 ' + rl + ' \u662f\u5bf9\u7684\uff1a') : L('Why the right answer is right: ', '\u4e3a\u4ec0\u4e48\u6b63\u786e\u7b54\u6848\u662f\u5bf9\u7684\uff1a'))), bi(q.why, true)) : null,
      ww ? h('div', { class: 'why-wrong' }, h('b', null, '\u274c ' + (bl ? L('Why ' + bl + ' is wrong: ', '\u4e3a\u4ec0\u4e48 ' + bl + ' \u662f\u9519\u7684\uff1a') : L('Why your answer is wrong: ', '\u4e3a\u4ec0\u4e48\u4f60\u7684\u7b54\u6848\u662f\u9519\u7684\uff1a'))), bi(ww, true)) : null,
      q.example ? h('div', { class: 'why-ex' }, h('b', null, '💡 ' + L('Example: ', '例子：')), bi(q.example, true)) : null,
      q.img ? picFig(q.img) : null);
  }
  /* 7 Dec 2026: a clue picture shown WITH the question (e.g. a map to read coordinates from) */
  function clueFig(src) { var u = '../assets/img/' + src + '?v=' + IMGV, particle = src === 'lyra/quiz-particles-two-types-no-labels.svg', barGraph = src === 'daisy/quiz-books-december-bars.svg' || src === 'daisy/quiz-fruit-we-ate-bars.svg', im = learningImage(src, particle ? L('Particle diagram', '粒子示意图') : barGraph ? L('Bar graph', '条形图') : ''); if (particle) { im.style.width = '100%'; im.style.maxWidth = '480px'; im.style.height = 'auto'; im.style.margin = '0 auto'; } return h('figure', { class: 'slide-img pic-map clue-fig' }, h('div', { class: 'clue-head' }, particle ? L('Particle diagram: use it to answer', '粒子示意图：用它来答题') : barGraph ? L('Bar graph: use it to answer', '条形图：用它来答题') : '🗺️ ' + L('Clue map: use it to answer', '线索地图：用它来答题')), h('a', { href: u, target: '_blank', rel: 'noopener' }, im), h('div', { class: 'muted small' }, '🔍 ' + (particle || barGraph ? L('Tap the picture to open it big.', '点图片可以放大。') : L('Tap the map to open it big.', '点地图可以放大。')))); }
  /* Only these three source-backed new question clues need first-view fit.
     Respect pupil scrolling immediately and never alter question/score state. */
  function fitNewQuestionClue(area, src) {
    if (src !== 'daisy/map-r17-forest-trail-exact.svg' && src !== 'daisy/sci-21-seasons-studyguide-exact.svg' && src !== 'lyra/quiz-particles-two-types-no-labels.svg' && src !== 'daisy/quiz-books-december-bars.svg' && src !== 'daisy/quiz-fruit-we-ate-bars.svg') return;
    if (innerHeight > 820) return;
    var pic = area.querySelector('img[data-learning-image][src*="' + src + '"]');
    if (!pic) return;
    var active = true, frame = 0, timer = 0, obs = null, events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    function stop() {
      if (!active) return; active = false;
      if (frame) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
      if (obs) obs.disconnect();
      events.forEach(function(e) { window.removeEventListener(e, stop, true); });
      window.removeEventListener('scroll', queue, true); window.removeEventListener('resize', queue);
    }
    function align() {
      frame = 0;
      if (!active || !pic.isConnected) { stop(); return; }
      var rect = pic.getBoundingClientRect(), side = document.querySelector('.side'), sticky = innerWidth < 1120 && side ? side.getBoundingClientRect().bottom + 12 : 14;
      if (rect.bottom > innerHeight - 16 && rect.top > sticky) {
        var distance = Math.min(rect.bottom - innerHeight + 24, rect.top - sticky);
        if (distance > 0) window.scrollBy({top: Math.ceil(distance), behavior: 'instant'});
      }
    }
    function queue() { if (active && !frame) frame = requestAnimationFrame(align); }
    events.forEach(function(e) { window.addEventListener(e, stop, {capture:true, passive:true}); });
    window.addEventListener('scroll', queue, {capture:true, passive:true}); window.addEventListener('resize', queue, {passive:true});
    if (typeof ResizeObserver !== 'undefined') { obs = new ResizeObserver(queue); obs.observe(area); obs.observe(pic); }
    pic.addEventListener('load', queue, {once:true});
    if (pic.decode) pic.decode().then(queue, queue);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
    queue(); timer = setTimeout(stop, 5000);
  }
  /* a picture that explains (only ever shown AFTER the answer: card backs and why boxes) */
  function picFig(src) { var u = '../assets/img/' + src + '?v=' + IMGV, big = /\/map-/.test(src); return h('figure', { class: 'slide-img' + (big ? ' pic-map' : ' pic-small') }, h('a', { href: u, target: '_blank', rel: 'noopener' }, learningImage(src, '')), big ? h('div', { class: 'muted small' }, '🔍 ' + L('Tap the map to open it big.', '点地图可以放大。')) : null); }
  function questionsForAttempt(a, state) {
    var bank = a.questions || [];
    if (!state || !a.priorQuestionCount) return bank;
    /* A future bank may gain questions. An earlier draft or completed try keeps its original prefix. */
    var n = Number(state.total || state.questionCount || (Array.isArray(state.qord) && state.qord.length) || a.priorQuestionCount);
    return Number.isInteger(n) && n > 0 && n < bank.length ? bank.slice(0, n) : bank;
  }
  function hwWrong(a, st) {
    var out = [];
    questionsForAttempt(a, st).forEach(function (q, n) {
      var p = st.ans[n];
      var typed = p != null && p < 0;   /* typed answer that is none of the options */
      if (p !== q.answer) out.push({ q: q.q, img: q.img, qzh: q.qzh, ozh: q.ozh, your: p == null ? null : typed ? ((st.typed && st.typed[n]) || '?') : q.options[p], right: q.options[q.answer], why: q.why, wrongWhy: p == null || typed || !q.wrong ? undefined : q.wrong[q.options[p]] });
    });
    return out;
  }
  function wrongList(items) {
    if (!items || !items.length) return h('div', { class: 'box ans' }, '🌟 ' + L('No mistakes. Everything is right!', '没有错题，全部正确！'));
    return h('div', { class: 'wrong-list' }, h('h3', null, E('Questions to look at again (' + items.length + ')', '要再看一遍的题（' + items.length + '）')),
      items.map(function (x, n) {
        return h('div', { class: 'wrong-item' },
          h('div', { class: 'wq' }, h('span', { class: 'wn' }, String(n + 1)), QT(x)),
          h('div', { class: 'wa bad' }, h('small', null, L('Your answer', '你的答案')), x.your == null ? L('(no answer)', '（没有作答）') : OT(x, x.your)),
          h('div', { class: 'wa good' }, h('small', null, L('Right answer', '正确答案')), OT(x, x.right)),
          whyBox(x, x.your));
      }));
  }

  /* Today's words: a daily must-do card on Today (sheet + typing + sentences), with a day streak */
  /* School homework, sorted into neat groups: can hand in / due date passed (ask the teacher) / done / earlier practice */
  function teacherOk(id) { return lsGet(key('sch_ok_' + id), null); }
  function schoolGroups(b) {
    var g = { can: [], ask: [], done: [], older: [], teacher: [] };
    (b.sheets || []).forEach(function (x) {
      if (x.status === 'hidden') return;
      if (x.status === 'done' || sheetDone(x.id)) return g.done.push(x);
      if (x.status === 'ask') return g.teacher.push(x);
      /* 16 Dec 2026: anything past its due date (not only status "overdue") waits for the teacher's YES */
      if ((x.status === 'overdue' || (x.dueISO && x.dueISO < todayISO())) && !teacherOk(x.id)) return g.ask.push(x);
      if (x.due) return g.can.push(x);
      g.older.push(x);
    });
    g.can.sort(function (a, c) { return (a.dueISO || '') < (c.dueISO || '') ? -1 : 1; });
    return g;
  }
  function howShort(x) {
    if (!x.handIn) return '';
    return /^UPLOAD/.test(x.handIn.en) ? L('upload a document', '上传文档') : /^TYPE/.test(x.handIn.en) ? L('type it and Turn in', '打字后 Turn in') : L('write on paper', '写在纸上');
  }
  function sheetRow(x, extra) {
    return h('div', { class: 'sch-row' }, h('a', { class: 'list-link', href: '#/school/' + x.id },
      h('span', null, (x.icon || '📄') + ' ' + tx(x.title), h('div', { class: 'small muted' }, [x.due ? '📅 ' + tx(x.due) : '', howShort(x) ? '📤 ' + howShort(x) : ''].filter(Boolean).join(' · '))),
      h('span', { class: 'small' }, sheetDone(x.id) ? '✅' : '➡️')), extra || null);
  }
  function schoolBoard(b, again) {
    var g = schoolGroups(b), wrap = h('div', { class: 'sch-board' });
    function sec(cls, title, sub, rows) { return h('div', { class: 'card sch-sec ' + cls }, h('h2', null, title), sub ? h('p', { class: 'small muted' }, sub) : null, rows); }
    if (g.can.length) add(wrap, sec('can', '✅ ' + L('Can hand in', '可以交'), L('Do the one with the nearest date first.', '先做截止日期最近的。'), g.can.map(function (x) { return sheetRow(x); })));
    if (g.ask.length) add(wrap, sec('ask', '⚠️ ' + L('Due date passed: ask your teacher first', '截止日期已过：先问老师'),
      h('div', null, h('p', null, L('Do not do these yet. First ask your teacher:', '先不要做。先问老师：')),
        h('div', { class: 'box q' }, h('b', null, '"Excuse me, teacher. I missed this homework. May I still hand it in?"'), h('div', { class: 'zh-sub', lang: 'zh' }, '"老师，不好意思，这份作业我没交。我现在还可以交吗？"')),
        h('p', { class: 'small muted' }, L('If your teacher says YES, tap the button. It moves to "Can hand in".', '如果老师说可以，就点按钮，它会移到"可以交"。'))),
      g.ask.map(function (x) {
        return sheetRow(x, h('button', { class: 'btn small green', onclick: function () { lsSet(key('sch_ok_' + x.id), { when: localTime() }); record('Teacher said yes to late work: ' + enText(x.title), 'school', 1, 1, 0, []); again(); } }, '👍 ' + L('My teacher said YES', '老师同意了')));
      })));
    if (g.teacher.length) add(wrap, h('details', { class: 'card sch-sec older' }, h('summary', null, '🙋 ' + L('Ask teacher', '问老师') + ' (' + g.teacher.length + ')'),
      h('p', { class: 'small muted' }, L('The due date has passed and these are not on Classroom. Roy will ask the teacher. Nothing to do now.', '截止日期已过，这些不在 Classroom 上。Roy 老师会去问老师，你现在不用做。')), g.teacher.map(function (x) { return sheetRow(x); })));
    if (g.done.length) add(wrap, h('details', { class: 'card sch-sec done' }, h('summary', null, '🎉 ' + L('Done', '已完成') + ' (' + g.done.length + ')'), g.done.map(function (x) { return sheetRow(x); })));
    if (g.older.length) add(wrap, h('details', { class: 'card sch-sec older' }, h('summary', null, '📚 ' + L('Earlier school practice', '以前的学校练习') + ' (' + g.older.length + ')'), g.older.map(function (x) { return sheetRow(x); })));
    return wrap;
  }

  /* =========== ASK YOUR TEACHER (16 Dec 2026, Lawrence) ===========
     data/<student>/ask.json: { updated, sections: [ { id, icon, en, zh, items: [ { id, title:{en,zh}, say:{en,zh} } ] } ] }
     Each item = something the student asks her school teacher (paper homework handed in? next unit slides? word list?).
     Roy edits the file to give the next ask. No items left (or all asked) = "All caught up". */
  var ASK = null;
  function loadAsk() { return ASK ? Promise.resolve(ASK) : getJSON(DATA + 'ask.json').catch(function () { return { sections: [] }; }).then(function (b) { ASK = b; return b; }); }
  function askKey(x) { return key('ask_' + x.id + (x.again ? '_' + x.again : '')); }
  function askPending(b) {
    var n = 0;
    (b.sections || []).forEach(function (sc) { (sc.items || []).forEach(function (x) { if (!lsGet(askKey(x), null)) n++; }); });
    return n;
  }
  /* 16 Dec 2026: school sheets past their due date (not yet okayed by the teacher) also belong in Ask your teacher */
  function lateSchool(b) {
    if (!b || !b.sheets) return [];
    var g = schoolGroups(b), today = todayISO();
    return g.ask.concat(g.can.filter(function (x) { return x.dueISO && x.dueISO < today && !teacherOk(x.id); }));
  }
  function caughtUpBox() {
    return h('div', { class: 'card ask-caught' }, h('h2', null, '🎉 ' + L('All caught up!', '全部完成！')),
      h('p', { class: 'small muted' }, L('Nothing to ask your teacher right now. Roy will add the next one here.', '现在没有要问老师的事。Roy 老师会把下一个放在这里。')));
  }
  function askToday() {
    var box = h('div');
    Promise.all([loadAsk(), S.student.schoolHomework ? loadSchool().catch(function () { return {}; }) : Promise.resolve({})]).then(function (r) {
      var b = r[0], late = lateSchool(r[1]), n = askPending(b) + late.length;
      add(box, h('a', { class: 'card ask-today' + (n ? ' ask-todo' : ''), href: '#/ask' }, h('span', { class: 'ask-ico' }, '🙋'),
        h('span', { class: 'ask-txt' }, h('b', null, L('Ask your teacher', '问老师')),
          h('span', { class: 'small muted' }, n ? L(n + ' thing' + (n > 1 ? 's' : '') + ' to ask', '有 ' + n + ' 件事要问') : L('All caught up ✅', '全部完成 ✅'))),
        h('span', { class: 'fr-go' }, '›')));
    }).catch(function () {});
    return box;
  }
  function renderAsk() {
    S.nav = 'ask'; setNav('ask');
    show(backLink(), h('p', { class: 'muted' }, '…'));
    Promise.all([loadAsk(), S.student.schoolHomework ? loadSchool().catch(function () { return {}; }) : Promise.resolve({})]).then(function (r) {
      var b = r[0], late = lateSchool(r[1]), n = askPending(b) + late.length, secs = (b.sections || []).filter(function (sc) { return (sc.items || []).length; });
      function paint() { renderAsk(); }
      var out = [backLink(), h('h1', null, '🙋 ' + L('Ask your teacher', '问老师')),
        h('div', { class: 'box teach' }, bi({ en: 'Some homework is done on paper and handed in at school. Your teacher can tell you what is finished and what comes next. Read what to say, ask your teacher, then press "I asked". Tell Roy what your teacher said.',
          zh: '有些作业是写在纸上、在学校交的。老师可以告诉你哪些已经完成、接下来做什么。读一读要说的话，去问老师，然后按“我问了”。把老师的回答告诉 Roy 老师。' }))];
      if (!n) out.push(caughtUpBox());
      secs.forEach(function (sc) {
        out.push(h('div', { class: 'card sch-sec ask-sec' }, h('h2', null, (sc.icon || '📚') + ' ' + L(sc.en, sc.zh)),
          (sc.items || []).map(function (x) {
            var d = lsGet(askKey(x), null);
            return h('div', { class: 'ask-item' + (d ? ' ask-done' : '') },
              h('div', { class: 'ask-title' }, tx(x.title)),
              h('div', { class: 'box q' }, h('small', { class: 'muted' }, L('Say to your teacher:', '对老师说：')), h('div', null, h('b', null, bi(x.say)))),
              d ? h('button', { class: 'btn ghost small', onclick: function () { lsSet(askKey(x), null); paint(); } }, '✅ ' + L('Asked on ', '已问：') + d.when + ' (' + L('tap to undo', '点击撤销') + ')')
                : h('button', { class: 'btn small green', onclick: function () { lsSet(askKey(x), { when: localTime() }); paint(); } }, '🙋 ' + L('I asked', '我问了')));
          })));
      });
      /* 16 Dec 2026: school sheets past their due date: ask first, then tap YES and they move back to School homework */
      if (late.length) out.push(h('div', { class: 'card sch-sec ask ask-sec' }, h('h2', null, '⏰ ' + L('Late homework: may I still hand it in?', '迟交的作业：还可以交吗？')),
        h('div', { class: 'box q' }, h('small', { class: 'muted' }, L('Say to your teacher:', '对老师说：')), h('div', null, h('b', null, '"Excuse me, teacher. I missed this homework. May I still hand it in?"'), h('div', { class: 'zh-sub', lang: 'zh' }, '"老师，不好意思，这份作业我没交。我现在还可以交吗？"'))),
        late.map(function (x) {
          return sheetRow(x, h('button', { class: 'btn small green', onclick: function () { lsSet(key('sch_ok_' + x.id), { when: localTime() }); record('Teacher said yes to late work: ' + enText(x.title), 'school', 1, 1, 0, []); paint(); } }, '👍 ' + L('My teacher said YES', '老师同意了')));
        })));
      show.apply(null, out);
    }).catch(renderError);
  }

  /* Today: ONE small line about school homework, so Today stays calm. The details live in Homework and School homework. */
  function schoolToday() {
    if (!S.student.schoolHomework) return null;
    var box = h('div');
    /* 6 Dec 2026: Finder-style folders (› opens, ⌄ closes): before the due date / due date passed (both open), done (closed). */
    loadSchool().then(function (b) {
      /* 16 Dec 2026 (Lawrence): Today stays clean. Only work she can still hand in shows here. Everything past its
         due date, and everything Roy will ask about, lives behind the ONE "Ask your teacher" button (askToday). */
      var g = schoolGroups(b), today = todayISO();
      var before = g.can.filter(function (x) { return !x.dueISO || x.dueISO >= today || teacherOk(x.id); });
      if (!before.length) return;
      function row(x) {
        var sd = x.dueISO ? shortDay(x.dueISO) : null;
        return h('a', { class: 'fold-row', href: '#/school/' + x.id }, h('span', null, (x.icon || '📄') + ' ' + tx(x.title)),
          h('span', { class: 'fr-meta' }, sd ? L(sd.en.replace(/^(\w{3})\w*/, '$1').replace(/(\w{3})\w*$/, '$1'), sd.zh) : '', h('span', { class: 'fr-go' }, '›')));
      }
      var top = h('details', { class: 'card fold-card sch-todo' }, h('summary', null, h('span', null, '🏫 ' + L('School homework', '学校作业') + ': ' + L(before.length + ' to hand in', '还有 ' + before.length + ' 份可以交'))),
        h('div', { class: 'fold-body' }, before.map(row)));
      top.open = true;
      add(box, top);
    }).catch(function () {});
    return box;
  }
  /* Upcoming school tests (student.json "tests"): one small card with the days left and the practice for each. */
  function testsCard(today) {
    var ts = (S.student.tests || []).filter(function (x) { return x.date >= today; });
    if (!ts.length) return null;
    var box = h('div', { class: 'card tests-card' }, h('h2', null, '🎯 ' + L('Tests coming', '快要考试了')));
    ts.forEach(function (x) {
      var days = Math.round((isoDate(x.date) - isoDate(today)) / 864e5);
      var when = days === 0 ? L('TODAY', '今天') : days === 1 ? L('tomorrow', '明天') : L('in ' + days + ' days', days + ' 天后');
      /* 6 Dec 2026: the practice is a folded list of rows (no bubbles); tap the test to open it. */
      var n = (x.links || []).length + (x.book ? 1 : 0);
      var links = h('div', { class: 'fold-body' });
      var row = h('details', { class: 'fold tc-fold' },
        h('summary', null, h('span', null, h('b', null, E(x.en, x.zh)), h('div', { class: 'small muted' }, dayLabel(x.date) + ' · ', h('span', { class: 'tc-when' }, when))),
          h('span', { class: 'fold-n' }, L(n + ' practice', n + ' 项练习'))), links);
      if (x.book) links.appendChild(h('a', { class: 'fold-row', href: '#/book/' + x.book }, h('span', null, '📖 ' + L('Main Book ' + x.book, '主课本 ' + x.book)), h('span', { class: 'fr-go' }, '›')));
      var slots = (x.links || []).map(function () { return links.appendChild(h('span')); });
      (x.links || []).forEach(function (l, k) {
        loadWeek(l[0]).then(function (w) { var a = (w.activities || []).filter(function (q) { return q.id === l[1]; })[0];
          if (a) links.replaceChild(h('a', { class: 'fold-row', href: '#/w/' + l[0] + '/' + l[1] }, h('span', null, (a.icon || '⭐') + ' ' + tx(a.title)), h('span', { class: 'fr-go' }, '›')), slots[k]); }).catch(function () {});
      });
      box.appendChild(row);
    });
    return box;
  }
  /* Review quiz scores (6 Dec 2026): student.json "reviewGoal" {until, by, pass, en, zh}. Shows every School Review
     quiz with tries, best and last score (this device + the score sheet), highlighted until the exams end. */
  function reviewScoreCard(all, today) {
    var g = S.student.reviewGoal, papers = S.student.reviewPapers || [];
    if (!g || !papers.length || today > g.until) return null;
    var pass = g.pass || 80, weeks = {};
    all.forEach(function (x) { weeks[x.w.week] = x.w; });
    var box = h('section', { class: 'card review-goal' });
    function paint() {
      var done = 0, rows = papers.map(function (p) {
        var w = weeks[p.week], a = w && (w.activities || []).filter(function (q) { return q.id === p.id; })[0];
        if (!a) return null;
        var en = typeof a.title === 'string' ? a.title : (a.title || {}).en, tries = [], seen = {};
        var log = []; try { log = JSON.parse(localStorage.getItem('tut_' + STUDENT_ID + '_results') || '[]') || []; } catch (e) {}
        log.forEach(function (r) { if (r.week === p.week && r.activity === en) { seen[r.id] = 1; tries.push({ when: r.time, right: r.score, total: r.total }); } });
        (REMOTE.cls[p.week + '|' + en] || []).forEach(function (t) { if (!t.id || !seen[t.id]) tries.push(t); });
        tries.sort(function (u, v) { return String(u.when) < String(v.when) ? -1 : 1; });
        var pct = function (t) { return t.total ? Math.round(100 * t.right / t.total) : 0; };
        var best = tries.reduce(function (m, t) { return Math.max(m, pct(t)); }, -1), last = tries[tries.length - 1];
        var ok = best >= pass; if (ok) done++;
        var st = ok ? '✅' : tries.length ? '🔁' : '⭕';
        return h('a', { class: 'rg-row' + (ok ? ' ok' : tries.length ? ' try' : ' none'), href: '#/w/' + p.week + '/' + p.id },
          h('span', { class: 'rg-st' }, st),
          h('span', { class: 'rg-name' }, (p.icon || '📋') + ' ', E(p.en, p.zh)),
          h('span', { class: 'rg-score' }, tries.length
            ? L('Best ' + best + '% · last time ' + last.right + ' out of ' + last.total + ' · ' + tries.length + (tries.length === 1 ? ' try' : ' tries'),
                '最好 ' + best + '% · 最近一次 ' + last.total + ' 题对 ' + last.right + ' 题 · ' + tries.length + ' 次')
            : L('Not started', '还没开始')));
      }).filter(Boolean);
      clear(box);
      add(box, h('h2', null, '⭐ ' + L('Review quiz scores: VERY IMPORTANT', '复习小测成绩：非常重要')),
        h('p', { class: 'rg-goal' }, E(g.en, g.zh)),
        h('div', { class: 'rg-bar' }, h('div', { class: 'rg-fill', style: 'width:' + Math.round(100 * done / rows.length) + '%' })),
        h('p', { class: 'small' }, h('b', null, L(done + ' of ' + rows.length + ' done', '已完成 ' + done + ' / ' + rows.length)),
          ' · ' + L('Done = best score ' + pass + '% or more. 🔁 = try again. ⭕ = not started.', '完成 = 最好成绩 ' + pass + '% 或以上。🔁 = 再做一次。⭕ = 还没开始。')),
        h('div', { class: 'rg-list' }, rows));
    }
    paint();
    loadRemote(true).then(function () { if (box.isConnected) paint(); });
    return box;
  }
  function wordsToday(all, today) {
    var seen = {}, wks = [];
    all.forEach(function (x) { if (!seen[x.w.week]) { seen[x.w.week] = 1; wks.push(x.w); } });
    wks.sort(function (a, b) { return a.week < b.week ? 1 : -1; });
    var w = null, ww = null;
    for (var k = 0; k < wks.length; k++) { var a0 = (wks[k].activities || []).filter(function (x) { return x.type === 'wordweek'; })[0]; if (a0 && wks[k].week <= today) { w = wks[k]; ww = a0; break; } }
    if (!ww) return null;
    var pz = S.student.wordsPause;
    if (pz && today <= pz.until) return null; /* paused: nothing on Today */
    var DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], wd = DN[isoDate(today).getDay()];
    if (ww.sheetDays && ww.sheetDays.indexOf(wd) < 0) {
      return h('div', { class: 'card tw-card' }, h('div', { class: 'tw-head' }, h('h2', null, '🔤 ' + L('Words of the Week', '本周单词'))),
        h('p', { class: 'small' }, bi(ww.offDayNote || { en: 'No words sheet today.', zh: '今天不用写单词练习纸。' })),
        h('div', { class: 'row' }, ww.pdf ? h('a', { class: 'btn small ghost', href: '../' + ww.pdf, target: '_blank', rel: 'noopener', download: '' }, '🖨️ ' + L('Worksheet (PDF)', '练习纸（PDF）')) : null,
          h('a', { class: 'btn small ghost', href: '#/w/' + w.week + '/' + ww.id }, '📖 ' + L('My words', '我的单词'))));
    }
    var nW = ww.writeTimes || 3;
    var title = function (id) { var a = actById(w, id); return a ? (typeof a.title === 'string' ? a.title : a.title.en) : '\u0000'; };
    var spT = title(ww.spelling), seT = title(ww.sentences);
    var log = lsGet(key('results'), []), wrote = lsGet(key('ww_wrote'), []);
    function didOn(date) {
      var r = log.filter(function (x) { return (x.time || '').slice(0, 10) === date; });
      return { t: r.some(function (x) { return x.activity.indexOf(spT) === 0; }), s: r.some(function (x) { return x.activity === seT; }), w: wrote.indexOf(date) >= 0 };
    }
    var d0 = didOn(today), streak = 0, dt = new Date();
    for (var n = 0; n < 60; n++) {
      var iso = dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()), dd = didOn(iso);
      if (dd.t || dd.s || dd.w) streak++; else if (n > 0) break;
      dt.setDate(dt.getDate() - 1);
    }
    var row = function (ok, label, action) { return h('div', { class: 'tw-row' + (ok ? ' ok' : '') }, h('span', { class: 'tw-tick' }, ok ? '✅' : '⬜'), h('span', { class: 'tw-label' }, label), action); };
    var go = function (id, txt) { return h('a', { class: 'btn small', href: '#/w/' + w.week + '/' + id }, txt); };
    var allDone = d0.t && d0.s && d0.w;
    return h('div', { class: 'card tw-card' + (allDone ? ' done' : '') },
      h('div', { class: 'tw-head' }, h('h2', null, '🔤 ' + L("Today's words", '今天的单词')),
        streak ? h('span', { class: 'tw-streak' }, '🔥 ' + streak + L(streak === 1 ? ' day' : ' days in a row', ' 天连续')) : null),
      ww.pdf ? h('a', { class: 'btn big tw-print', href: '../' + ww.pdf, target: '_blank', rel: 'noopener', download: '' }, '🖨️ ' + L("Print this week's words sheet (PDF)", '打印本周单词练习纸（PDF）')) : null,
      ww.pdf ? h('p', { class: 'small muted' }, L('Download it, print a copy for every day, write on it, bring it to class.', '下载、每天打印一张、在纸上写、带到课上。')) : null,
      h('p', { class: 'small muted' }, L('Every day, 10 to 15 minutes. Mistakes are OK, just try!', '每天 10 到 15 分钟。错了没关系，试一试！'),
        ww.dictation ? h('span', null, ' 📝 ' + L('Dictation: ', '听写：'), bi(ww.dictation)) : null),
      row(d0.w, E('Write on my sheet: each word ' + nW + ' times, cover, write once', '在练习纸上写：每个词写 ' + nW + ' 遍，盖住写 1 遍'),
        d0.w ? h('span', { class: 'small muted' }, L('Done today', '今天完成了')) : h('button', { class: 'btn small green', onclick: function () {
          wrote.push(today); lsSet(key('ww_wrote'), wrote);
          record('Words sheet written (Words of the Week)', w.week, 1, 1, 0, []);
          route();
        } }, '✍️ ' + L('I wrote it today', '我今天写了'))),
      row(d0.t, E('Type the words', '打字练单词'), go(ww.spelling, '⌨️ ' + L('Go', '去练'))),
      row(d0.s, E('Sentence practice', '句子练习'), go(ww.sentences, '💬 ' + L('Go', '去练'))),
      h('div', { class: 'row' }, h('a', { class: 'btn small ghost', href: '#/w/' + w.week + '/' + ww.id }, '📖 ' + L('My words, meanings and pictures', '我的单词、意思和图片')),
        ww.pdf ? h('a', { class: 'btn small ghost', href: '../' + ww.pdf, target: '_blank', rel: 'noopener', download: '' }, '🖨️ ' + L('Worksheet (PDF)', '练习纸（PDF）')) : null),
      allDone ? h('div', { class: 'praise center' }, '🌟 ' + L('All 3 done today. Amazing!', '今天 3 项全部完成，太棒了！')) : null);
  }
  function allDays() {
    return Promise.all(weekIds().map(function (id) { return loadWeek(id).catch(function () { return null; }); })).then(function (weeks) {
      var all = [];
      weeks.forEach(function (w) { if (w) (w.days || []).forEach(function (d) { if (!inBreak(d.date)) all.push({ w: w, d: d, s: dayStatus(w, d) }); }); });
      all.sort(function (a, b) { return a.d.date > b.d.date ? 1 : -1; });
      return all;
    });
  }
  function actById(w, id) { return (w.activities || []).filter(function (x) { return x.id === id; })[0]; }
  function minutes(d) { var m = /About (\d+) minutes/.exec((d.message && d.message.en) || ''); return m ? +m[1] : null; }
  function chip(text, cls) { return h('span', { class: 'chip ' + (cls || '') }, text); }
  function statusChip(x) {
    if (x.d.kind !== 'homework') return chip(L('Class', '上课'), 'class');
    var s = x.s;
    if (!s) return chip(L('Homework', '作业'));
    if (s.done) return chip('✅ ' + s.right + ' / ' + s.total, 'done');
    if (s.started) return chip(L('Started', '已开始'), 'started');
    if (S.student.breakDays && x.d.date < S.student.breakDays[0] && todayISO() >= S.student.breakDays[0]) return chip(L('Past plan', '过往计划'), 'todo');
    return x.d.date < todayISO() ? chip(L('Not done', '没做'), 'late') : chip(L('To do', '待做'), 'todo');
  }
  /* One line per day: a small calendar badge, then what it is, its title and its status (never in a staggered grid). */
  function isoDate(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dateBadge(iso) {
    var dt = isoDate(iso);
    return h('span', { class: 'dr-cal' }, h('small', null, DAYS_EN[dt.getDay()].slice(0, 3)), h('b', null, String(dt.getDate())),
      h('small', null, MONTHS[dt.getMonth()].slice(0, 3)));
  }
  function dayRow(x) {
    var hw = x.d.kind === 'homework', today = x.d.date === todayISO();
    return h('a', { class: 'day-row' + (today ? ' is-today' : ''), href: '#/w/' + x.w.week + '/day/' + x.d.date, 'data-date': x.d.date },
      dateBadge(x.d.date),
      h('span', { class: 'dr-title' },
        h('span', { class: 'dr-kind ' + (hw ? 'hw' : 'cl') }, (hw ? '🏠 ' + L('Homework', '作业') : '👩‍🏫 ' + L('Class with Roy', '和 Roy 上课')) + (today ? '  ·  ' + L('TODAY', '今天') : '')),
        h('span', { class: 'dr-name' }, tx(x.d.title)),
        h('span', { class: 'dr-meta' }, statusChip(x), (x.d.book || []).length ? h('small', { class: 'muted' }, '📖 ' + x.d.book.join(', ')) : null)));
  }
  /* Last page of every Main Book chapter: "Did you understand this?" Yes / No for each page.
     Every answer goes to the score sheet (week "understand"); a No shows on Roy's next class day page. */
  function understandBox(code, slides) {
    var store = key('und_' + code), saved = lsGet(store, {});
    var pages = slides.map(function (p, k) { return { p: p, k: k }; }).filter(function (x) { return !x.p.check && !x.p.draw && !x.p.isCheck; });
    return h('div', null,
      h('div', { class: 'box teach' }, E('Be honest! For each page, tap ✅ Yes if you understood it, or ❓ No if it is still hard. Roy will go over every No with you in your next class.',
        '要诚实哦！每一页，听懂了就点 ✅ 是，还觉得难就点 ❓ 不是。下次上课 Roy 老师会和你一起再讲每一个“不是”。')),
      h('div', { class: 'und-list' }, pages.map(function (x) {
        var en = typeof x.p.title === 'string' ? x.p.title : x.p.title.en;
        var row = h('div', { class: 'und-row' });
        function paint() {
          clear(row);
          var v = saved[x.k];
          add(row, h('div', { class: 'und-t' }, (x.p.icon ? x.p.icon + ' ' : ''), bi(x.p.title)),
            h('div', { class: 'und-q small muted' }, L('Did you understand this?', '这一页你听懂了吗？')),
            h('div', { class: 'und-btns' },
              h('button', { class: 'btn' + (v === 'y' ? ' green' : ' ghost'), onclick: function () { pick('y'); } }, '✅ ' + L('Yes', '是')),
              h('button', { class: 'btn' + (v === 'n' ? ' orange' : ' ghost'), onclick: function () { pick('n'); } }, '❓ ' + L('No', '不是'))),
            v === 'n' ? h('div', { class: 'small und-note' }, L('Thank you for telling us. Roy will explain this again in class.', '谢谢你告诉我们。Roy 老师上课会再讲一遍。')) : null);
        }
        function pick(v) {
          if (saved[x.k] === v) return;
          saved[x.k] = v; lsSet(store, saved); paint();
          record('Understood: ' + code + ' · ' + en, 'understand', v === 'y' ? 1 : 0, 1, 0, v === 'y' ? [] : ['No']);
        }
        paint();
        return row;
      })));
  }
  /* Every "No" (latest answer per page) between the previous class day and this one. */
  function notUnderstood(fromDate, toDate) {
    var rows = [];
    ['tut_' + STUDENT_ID + '_results'].forEach(function (k) {
      var log = []; try { log = JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) {}
      log.forEach(function (r) { if (r.week === 'understand') rows.push({ when: r.time, act: r.activity, ok: r.score === 1 }); });
    });
    (REMOTE.und || []).forEach(function (r) { rows.push(r); });
    rows.sort(function (p, q) { return String(p.when) < String(q.when) ? -1 : 1; });
    var last = {};
    rows.forEach(function (r) { last[r.act] = r; });
    return Object.keys(last).map(function (k) { return last[k]; }).filter(function (r) {
      var d = String(r.when).slice(0, 10);
      return !r.ok && (!fromDate || d >= fromDate) && d < toDate;   /* a No goes to the NEXT class after it was tapped */
    });
  }
  function goOverBlock(all, d) {
    var cls = all.filter(function (x) { return x.d.kind !== 'homework'; }).map(function (x) { return x.d.date; }).sort();
    var prev = cls.filter(function (c) { return c < d.date; }).pop() || '';
    var list = notUnderstood(prev, d.date);
    if (!list.length) return null;
    return h('div', { class: 'card plan und-goover' },
      h('h2', null, '❓ ' + L('Go over these again', '要再讲一遍的内容')),
      h('p', { class: 'small muted' }, E('She tapped "No, I did not understand" on these pages since the last class. Start the class with them.',
        '上次上课以后，她在这些页面点了“没听懂”。上课先讲这些。')),
      h('ul', { class: 'und-goover-list' }, list.map(function (r) {
        var m = /^Understood: (\S+) · (.*)$/.exec(r.act) || [];
        return h('li', null, m[1] ? h('a', { href: '#/book/' + m[1] }, '📖 ' + m[1] + '  ' + m[2]) : r.act, h('small', { class: 'muted' }, '   ' + niceWhen(r.when)));
      })));
  }
  /* Class day: every try of every quiz on that day (this device, both logins, plus the score sheet), latest first. */
  function classTries(w, a) {
    var en = typeof a.title === 'string' ? a.title : (a.title || {}).en, out = [], seen = {};
    function add1(t) {
      var sg = [t.when, t.right, t.total, t.secs].join('|');
      if ((t.id && seen['i' + t.id]) || seen['s' + sg]) { if (t.wrong) out.forEach(function (o) { if (([o.when, o.right, o.total, o.secs].join('|') === sg || (t.id && o.id === t.id)) && !o.wrong) o.wrong = t.wrong; }); return; }
      if (t.id) seen['i' + t.id] = 1; seen['s' + sg] = 1; out.push(t);
    }
    if (a.type === 'hwquiz') {
      hwTries(w.week, a).forEach(function (t, n) { add1({ when: t.when, right: t.right, total: t.total, secs: t.secs, id: t.id, href: tryHref(w.week, a.id, n + 1) }); });
    } else {
      ['tut_' + STUDENT_ID + '_results', 'tut_' + STUDENT_ID + '_roy_results'].forEach(function (k) {
        var log = []; try { log = JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) {}
        log.forEach(function (r) { if (r.week === w.week && r.activity === en) add1({ when: r.time, right: r.score, total: r.total, secs: r.seconds, id: r.id, wrong: r.wrong, who: r.who }); });
      });
      (REMOTE.cls[w.week + '|' + en] || []).forEach(function (t) { add1(t); });
    }
    out.sort(function (p, q) { return String(p.when) < String(q.when) ? -1 : 1; });
    return out;
  }
  function classTriesBlock(w, acts) {
    var blocks = acts.filter(function (a) { return a.type === 'quiz' || a.type === 'hwquiz'; }).map(function (a) {
      var tries = classTries(w, a);
      if (!tries.length) return null;
      var latest = tries[tries.length - 1];
      return h('div', { class: 'ct-act' },
        h('div', { class: 'ct-title' }, (a.icon || '⚡') + ' ', a.dayQuiz ? dayQuizName(a) : bi(a.title)),
        h('div', { class: 'ct-latest' }, L('Latest try: ', '最新一次：'), h('b', { class: latest.right === latest.total ? 'ts-ok' : 'ts-bad' }, latest.right + ' / ' + latest.total),
          h('small', { class: 'muted' }, '  🕒 ' + niceWhen(latest.when) + '  ⏱️ ' + fmtTime(latest.secs))),
        h('div', { class: 'try-steps ct' }, tries.map(function (t, i) {
          var head = h('summary', { class: 'try-step' + (t === latest ? ' latest' : '') },
            h('b', null, (ORD_EN[i] ? L(ORD_EN[i] + ' try', '第' + ORD_ZH[i] + '次') : L('Try ' + (i + 1), '第 ' + (i + 1) + ' 次')) + ': '),
            h('span', { class: t.right === t.total ? 'ts-ok' : 'ts-bad' }, t.right + ' / ' + t.total),
            h('small', { class: 'muted' }, '  🕒 ' + niceWhen(t.when) + '  ⏱️ ' + fmtTime(t.secs) + (t.who === TEACHER_NAME ? '  (Roy)' : '')),
            t === latest ? h('small', { class: 'ts-latest' }, '  ' + L('latest', '最新')) : null);
          var body;
          if (t.href) body = h('div', { class: 'ct-body' }, h('a', { class: 'step-link go', href: t.href }, '📋 ' + L('See every question and answer', '看每道题和答案')));
          else if (t.wrong && t.wrong.length) body = h('div', { class: 'ct-body' }, t.wrong.map(function (x, n) {
            return h('div', { class: 'wrong-item' },
              h('div', { class: 'wq' }, h('span', { class: 'wn' }, String(n + 1)), QT(x)),
              h('div', { class: 'wa bad' }, h('small', null, L('Her answer', '她的答案')), x.your == null ? L('(no answer)', '（没有作答）') : OT(x, x.your)),
              h('div', { class: 'wa good' }, h('small', null, L('Right answer', '正确答案')), OT(x, x.right)),
              whyBox(x, x.your));
          }));
          else if (t.missedText) body = h('div', { class: 'ct-body' }, h('div', { class: 'small muted' }, L('Questions she got wrong:', '她做错的题：')),
            h('ul', { class: 'ct-missed' }, t.missedText.split(/, (?=Q\d+ )/).map(function (m) { return h('li', null, m); })));
          else body = h('div', { class: 'ct-body small muted' }, t.right === t.total ? L('All right! 🌟', '全对！🌟') : L('Details are on the device she used.', '详细内容在她用的那台设备上。'));
          return h('details', { class: 'ct-try' }, head, body);
        })));
    }).filter(Boolean);
    if (!blocks.length) return null;
    return h('li', null, h('div', { class: 'step-t' }, E('Tries in class today: every score, latest first at the top. Tap a try to see what was wrong.', '今天课上的每次成绩：最新的在上面。点一次看哪里错了。')), blocks);
  }
  /* The plan for one day: what to read, what to practise, what to hand in. Used on Today and on the day page. */
  /* Class day (6 Dec 2026): praise for each homework finished since the last class, then the Main Book pages
     she tapped "No, I did not understand" on (to review with Roy). Shows nothing if there is neither. */
  function shortDay(iso) {
    var p = iso.split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    return { en: DAYS_EN[dt.getDay()] + ' ' + dt.getDate() + ' ' + MONTHS[dt.getMonth()], zh: (dt.getMonth() + 1) + '月' + dt.getDate() + '日' };
  }
  function classPrep(all, x) {
    var d = x.d, box = h('div', { class: 'class-prep' });
    var prev = all.filter(function (y) { return y.d.kind !== 'homework' && y.d.date < d.date; }).map(function (y) { return y.d.date; }).sort().pop() || '';
    function paint() {
      clear(box);
      var done = all.filter(function (y) { return y.d.kind === 'homework' && y.d.date > prev && y.d.date < d.date && y.s && y.s.done; });
      if (done.length) add(box, h('div', { class: 'cp-block cp-done' }, done.map(function (y) {
        var sd = shortDay(y.d.date);
        return h('div', { class: 'cp-line' }, h('span', { class: 'cp-ic' }, '🌟'),
          h('span', null, E('Well done for doing the homework on ' + sd.en + '!', '你完成了' + sd.zh + '的作业，真棒！')),
          h('span', { class: 'cp-score' }, y.s.right + ' / ' + y.s.total));
      })));
      var list = notUnderstood(prev, d.date + '~');
      if (list.length) add(box, h('div', { class: 'cp-block cp-review' },
        h('div', { class: 'cp-h' }, E('To review with Roy', '和 Roy 一起复习')),
        h('div', { class: 'small muted' }, E('You tapped "No, I did not understand" on these pages. Roy will explain them again.', '你在这些页面点了“没听懂”。Roy 老师会再讲一遍。')),
        list.map(function (r) {
          var m = /^Understood: (\S+) · (.*)$/.exec(r.act) || [];
          return h('a', { class: 'fold-row', href: m[1] ? '#/book/' + m[1] : '#/book' }, h('span', null, '📖 ' + (m[1] ? m[1] + '  ' + m[2] : r.act)), h('span', { class: 'fr-go' }, '›'));
        })));
    }
    paint();
    loadRemote(true).then(function () { if (box.isConnected) paint(); }).catch(function () {});
    return box;
  }
  function dayPlan(x, big, all) {
    var w = x.w, d = x.d, s = x.s, hw = d.kind === 'homework';
    var acts = (d.activities || []).map(function (id) { return actById(w, id); }).filter(Boolean);
    var wwA = acts.filter(function (a) { return a.type === 'wordweek'; })[0];
    if (S.student.wordsPause && d.date <= S.student.wordsPause.until) wwA = null;
    acts = acts.filter(function (a) { return a.type !== 'wordweek'; });
    var quizzes = acts.filter(function (a) { return a.type === 'hwquiz'; });
    var practice = acts.filter(function (a) { return a.type !== 'hwquiz'; });
    var link = function (href, label, cls) { return h('a', { class: 'step-link ' + (cls || ''), href: href }, label); };
    var numbered = function (a, n) {
      var title = a.title || '', en = typeof title === 'string' ? title : title.en || '';
      return h('span', null, (a.icon || ICONS[a.type] || '⭐') + ' ' + (/^\d+\./.test(en) ? '' : (n + 1) + '. '), bi(title));
    };
    var book = (d.book || []).map(function (c) { var a = link('#/book/' + c, '📖 ' + c); a.onclick = function () { S.returnTo = { hash: location.hash, label: dayName(d) + ': ' + dayLabel(d.date) }; }; return a; });
    var lastTry = null;
    function quizBtns(a) {
      var tries = hwTries(w.week, a), last = tries[tries.length - 1];
      var draft = lsGet(hwKeys(w.week, a.id).draft, null), href = '#/w/' + w.week + '/' + a.id, btns = [];
      var nm = a.dayQuiz ? dayQuizName(a) : tx(a.title).split(' · ')[0];
      if (draft) btns.push(link(href, '▶️ ' + L('Continue', '继续') + ': ' + nm, 'go'));
      else if (!last) btns.push(link(href, '▶️ ' + L('Start', '开始') + ': ' + nm, 'go'));
      else btns.push(link(tryHref(w.week, a.id, tries.length), '✅ ' + nm + ' · ' + last.right + ' / ' + last.total + ' · ' + L('see every answer', '看每道题'), 'done'),
        link(href, '🔁 ' + L('Try again', '再做一次')));
      if (last) lastTry = tryHref(w.week, a.id, tries.length);
      return btns;
    }
    /* Separate subjects (bookSplit): one step per subject = its own book pages, then its own quiz. Nothing is mixed. */
    var bsplit = splitBooks() && quizzes.some(function (a) { return a.subject; }) ? splitBooks() : null;
    function subjectSteps(cls) {
      var used = {};
      bsplit.forEach(function (sb) {
        var codes = (d.book || []).filter(function (c) { return bookFor(c) === sb; }), qs = quizzes.filter(function (a) { return a.subject === sb.id; });
        if (!codes.length && !qs.length) return;
        qs.forEach(function (a) { used[a.id] = 1; });
        var n = qs.reduce(function (t, a) { return t + (a.questions || []).length; }, 0);
        var bl = codes.map(function (c) { var a = link('#/book/' + c, (sb.icon || '📖') + ' ' + tx(sb.book) + ' ' + c); a.onclick = function () { S.returnTo = { hash: location.hash, label: dayName(d) + ': ' + dayLabel(d.date) }; }; return a; });
        steps.push(h('li', null, h('div', { class: 'step-t' }, (sb.icon || '') + ' ', E(sb.title.en + ': ' + (codes.length ? 'read the ' + sb.book.en + ' pages (each chapter ends with a check quiz and "Did you understand?")' + (qs.length ? ', then ' : '') : '') + (qs.length ? 'the ' + sb.title.en + ' quiz: ' + n + ' questions.' + (cls ? ' The ones you get wrong come back at the end.' : ' Try it as many times as you like.') : ''),
            sb.title.zh + '：' + (codes.length ? '读' + sb.book.zh + '页面（每章最后有检查小测和“你听懂了吗？”）' + (qs.length ? '，然后' : '') : '') + (qs.length ? '做' + sb.title.zh + '小测：' + n + ' 道题。' + (cls ? '做错的题最后会再出现。' : '可以做很多次。') : ''))),
          h('div', { class: 'step-links' }, bl.concat.apply(bl, qs.map(quizBtns)))));
      });
      var rest = quizzes.filter(function (a) { return !used[a.id]; });
      rest.forEach(function (a) { steps.push(h('li', null, h('div', { class: 'step-t' }, bi(a.title)), h('div', { class: 'step-links' }, quizBtns(a)))); });
      if (practice.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Extra practice (optional)', '额外练习（自选）')),
        h('div', { class: 'step-links' }, practice.map(function (a, n) { return link('#/w/' + w.week + '/' + a.id, numbered(a, n)); }))));
      reviewStep();
    }
    function reviewStep() {
      if (quizzes.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Review: look at every answer and the right answers', '讲评：看每道题和正确答案')),
        h('div', { class: 'step-links' }, lastTry ? link(lastTry, '📋 ' + L('Open my Homework Review', '打开我的作业讲评'), 'go')
          : h('span', { class: 'muted small' }, L('Opens after you finish the quiz.', '做完小测后打开。')))));
    }
    function quizSteps(cls) {
      quizzes.forEach(function (a) {
        var tries = hwTries(w.week, a), last = tries[tries.length - 1], n = (a.questions || []).length;
        var draft = lsGet(hwKeys(w.week, a.id).draft, null), href = '#/w/' + w.week + '/' + a.id, btns = [];
        if (draft) btns.push(link(href, '▶️ ' + L('Continue the quiz', '继续做小测'), 'go'));
        else if (!last) btns.push(link(href, '▶️ ' + L('Start the quiz', '开始小测'), 'go'));
        else btns.push(link(tryHref(w.week, a.id, tries.length), '✅ ' + L('Done', '完成') + ' · ' + last.right + ' / ' + last.total + ' · ' + L('see every answer', '看每道题'), 'done'),
          link(href, '🔁 ' + L('Try again', '再做一次')));
        if (last) lastTry = tryHref(w.week, a.id, tries.length);
        steps.push(h('li', null, h('div', { class: 'step-t' }, (cls ? E('Class quiz: ' + n + ' questions. The ones you get wrong come back at the end.', '课堂小测：' + n + ' 道题。做错的题最后会再出现。') : E('Homework quiz: ' + n + ' questions. Try it as many times as you like.', '作业小测：' + n + ' 道题。可以做很多次。'))),
          h('div', { class: 'step-links' }, btns)));
      });
      reviewStep();
    }
    /* Modules (9 Dec 2026, Lawrence): a class day = 6 modules (Lyra 7), each 10 to 15 minutes, each ending with
       "Are you ready for the quiz?" and a 5-question quiz, then one big class quiz (25, 30 or 35 questions).
       A holiday or homework day = one module + its 5-question quiz, about 30 minutes or less.
       day.modules = [{ subject: {en, zh}, icon, book: ['M1', 'B1:1-6'], quiz: id, min }] */
    function moduleSteps() {
      var used = {}, bk = function (it) { var m2 = /^(\w+):(\d+-\d+)$/.exec(it); return '#/book/' + (m2 ? m2[1] + '/' + m2[2] : it); };
      if (!hw) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Look back: last class and your homework mistakes, with Roy', '回顾：上节课和作业错题，和 Roy 一起')),
        h('div', { class: 'step-links' }, link('#/review', '📋 ' + L('Open Homework Review', '打开作业讲评'), 'go'))));
      var wordsOn = S.student.wordsFrom && d.date >= S.student.wordsFrom, games = [];
      d.modules.forEach(function (m, k) {
        var qa = actById(w, m.quiz), n = qa ? (qa.questions || []).length : 0;
        if (qa) used[qa.id] = 1;
        var items = m.book || [], qHref = qa ? '#/w/' + w.week + '/' + qa.id : null;
        var reads = items.map(function (it) {
          var a = link(bk(it), '📖 ' + it.replace(':', ' · p. '));
          a.onclick = function () { S.returnTo = { hash: location.hash, label: dayName(d) + ': ' + dayLabel(d.date) }; S.modQuiz = qHref ? { items: items, quiz: qHref, n: n } : null; };
          return a;
        });
        var gameLinks = wordsOn ? items.map(function (it) {
          var c = it.split(':')[0];
          return link('#/mw/' + c, '🔤 ' + L('Words and games', '单词和游戏') + (LESSON_FIRST ? ' · ' + c : items.length > 1 ? ' ' + c : ''));
        }) : [];
        if (LESSON_FIRST) gameLinks.forEach(function (a) {
          if (!games.some(function (g) { return g.hash === a.hash; })) games.push(a);
        });
        steps.push(h('li', null,
          h('div', { class: 'step-t' }, LESSON_FIRST ? moduleArt(m) : (m.icon || '📘') + ' ', E((m.bonus ? 'Bonus, if there is time: ' : '') + (d.modules.length > 1 ? 'Module ' + (k + 1) + ': ' : '') + (m.subject ? m.subject.en : ''), (m.bonus ? '加分题（有时间再做）：' : '') + (d.modules.length > 1 ? '第 ' + (k + 1) + ' 单元：' : '') + (m.subject ? m.subject.zh : '')),
            m.min ? h('span', { class: 'chip' }, minsText(m.min)) : null, m.read ? h('span', { class: 'chip' }, '📖 ' + L(m.read + ' min reading', '阅读 ' + m.read + ' 分钟')) : null),
          h('div', { class: 'small muted' }, E('Read the pages. At the end, tap "Are you ready for the quiz?"' + (n ? ' (' + n + ' questions).' : '.'), '读完这些页面，最后点“准备好做小测了吗？”' + (n ? '（' + n + ' 道题）。' : '。'))),
          m.studyPractice ? h('details', { class: 'active-study', style: 'margin:8px 0;' },
            h('summary', { class: 'small', style: 'cursor:pointer;font-weight:600;padding:7px 0' }, E('Optional hands-on practice · ' + m.studyPractice.minutes + ' min', '可选动手练习 · ' + m.studyPractice.minutes + ' 分钟')),
            h('p', { class: 'small', style: 'line-height:1.6;margin:8px 0' }, bi(m.studyPractice.task)),
            h('details', { style: 'padding:4px 0' }, h('summary', { class: 'small muted', style: 'cursor:pointer' }, E('Check your work after trying', '试做后再核对')), h('p', { class: 'small', style: 'line-height:1.6;margin:8px 0' }, bi(m.studyPractice.check)))) : null,
          h('div', { class: 'step-links' }, reads.concat(qa ? quizBtns(qa) : [], LESSON_FIRST ? [] : gameLinks))));
      });
      quizzes.filter(function (a) { return !used[a.id]; }).forEach(function (a) {
        var n = (a.questions || []).length;
        /* 17 Dec 2026 (Lawrence): every day ends with this quiz: every module of the day + 5 new questions. */
        if (a.dayQuiz) { steps.push(h('li', null, h('div', { class: 'step-t' }, '🏁 ', E((hw ? 'Day quiz: ' : 'Class quiz: ') + n + ' questions: every module from today' + (a.newQs ? ', plus ' + a.newQs + (a.newQs === 1 ? ' new question' : ' new questions') : '') + '. The ones you get wrong come back at the end.',
            (hw ? '今日小测：' : '课堂小测：') + n + ' 道题：今天的每个单元' + (a.newQs ? '，再加 ' + a.newQs + ' 道新题' : '') + '。做错的题最后会再出现。')),
          h('div', { class: 'step-links' }, quizBtns(a)))); return; }
        steps.push(h('li', null, h('div', { class: 'step-t' }, E((d.bonusQuiz ? 'Bonus, if there is time: ' : '') + (hw ? 'Quiz: ' : 'Big class quiz: ') + n + ' questions from all the modules. The ones you get wrong come back at the end.', (d.bonusQuiz ? '加分题（有时间再做）：' : '') + (hw ? '小测：' : '课堂大测：') + n + ' 道题，来自所有单元。做错的题最后会再出现。')),
          h('div', { class: 'step-links' }, quizBtns(a))));
      });
      if (practice.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Extra practice (optional)', '额外练习（自选）')),
        h('div', { class: 'step-links' }, practice.map(function (a, n) { return link('#/w/' + w.week + '/' + a.id, numbered(a, n)); }))));
      reviewStep();
      if (games.length) steps.push(h('li', { class: 'lesson-extras' },
        h('div', { class: 'step-t' }, E('Words and games (optional)', '单词和游戏（自选）')),
        h('div', { class: 'small muted' }, E('Play after studying the modules.', '学完这些单元后再玩。')),
        h('div', { class: 'step-links' }, games)));
    }
    var steps = [];
    if (d.school && d.school.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('School homework with Roy\'s help: learn how, then copy onto your school paper', '学校作业（Roy 老师的帮助）：先学怎么做，再抄到学校作业纸上')),
      h('div', { class: 'step-links' }, d.school.map(function (x) { return link('#/school/' + x.id, '🏫 ' + tx(x), 'go'); }))));
    if (wwA) steps.push(h('li', null, h('div', { class: 'step-t' }, (wwA.sheetDays ? E('Words day: write your words sheet, then type the words and sentences', '单词日：写单词练习纸，然后打字练单词和句子') : E('Every day: Words of the Week (sheet, typing, sentences)', '每天：本周单词（练习纸、打字、句子）'))),
      h('div', { class: 'step-links' }, link('#/w/' + w.week + '/' + wwA.id, '🔤 ' + L('My words', '我的单词'), 'go'))));
    if (d.modules && d.modules.length) moduleSteps();
    else if (bsplit) {
      if (!hw) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Look back: last class and your homework mistakes, with Roy', '回顾：上节课和作业错题，和 Roy 一起')),
        h('div', { class: 'step-links' }, link('#/review', '📋 ' + L('Open Homework Review', '打开作业讲评'), 'go'))));
      subjectSteps(!hw);
    } else if (hw) {
      if (book.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Read the Main Book', '读主课本')), h('div', { class: 'step-links' }, book)));
      if (practice.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Practise (optional)', '练习（自选）')),
        h('div', { class: 'step-links' }, practice.map(function (a, n) { return link('#/w/' + w.week + '/' + a.id, numbered(a, n)); }))));
      quizSteps(false);
    } else if (quizzes.length) {
      /* 7 Dec 2026 class format: look back, learn on your own (ask Roy when stuck), class quiz, review */
      steps.push(h('li', null, h('div', { class: 'step-t' }, E('Look back: last class and your homework mistakes, with Roy', '回顾：上节课和作业错题，和 Roy 一起')),
        h('div', { class: 'step-links' }, link('#/review', '📋 ' + L('Open Homework Review', '打开作业讲评'), 'go'))));
      if (book.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Learn: go through these Main Book pages on your own. Ask Roy when something is not clear.', '学习：自己看这些主课本页面。有不明白的就问 Roy。')), h('div', { class: 'step-links' }, book)));
      if (practice.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Practise (optional)', '练习（自选）')),
        h('div', { class: 'step-links' }, practice.map(function (a, n) { return link('#/w/' + w.week + '/' + a.id, numbered(a, n)); }))));
      quizSteps(true);
    } else {
      if (book.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Learn with Roy: Main Book', '和 Roy 一起学：主课本')), h('div', { class: 'step-links' }, book)));
      if (acts.length) steps.push(h('li', null, h('div', { class: 'step-t' }, E('Class practice with Roy', '和 Roy 一起练习')),
        h('div', { class: 'step-links' }, acts.map(function (a, n) { return link('#/w/' + w.week + '/' + a.id, numbered(a, n)); }))));
      if (big) { var ct = classTriesBlock(w, acts); if (ct) steps.push(ct); }
    }
    if (hw && window.TutComic && window.TutComic.dailyStep) { var dstep = window.TutComic.dailyStep(d.date); if (dstep) steps.push(dstep); }   /* 🎨 drawing of the day (comic.js) */
    if (hw && window.TutSong) { var sstep = window.TutSong.dailyStep(d.date); if (sstep) steps.push(sstep); }   /* 🎵 song of the day (song.js) */
    if (window.TutParty) { var pstep = window.TutParty.dayStep(d.date); if (pstep) steps.push(pstep); }   /* 🎉 last class party (party.js) */
    var mins = minutes(d);
    return h('div', { class: 'card plan' + (big ? ' big' : '') },
      h('div', { class: 'plan-head' },
        h('div', null, h('div', { class: 'plan-kind' }, hw ? E('Homework', '作业') : E('Class with Roy', '和 Roy 老师上课')),
          h(big ? 'h1' : 'h2', null, dayLabel(d.date)), d.title ? h('p', { class: 'plan-title' }, bi(d.title)) : null),
        statusChip(x)),
      d.note ? h('div', { class: 'box hint day-note' }, bi(d.note)) : null,   /* study notes only: never class times or Roy's own plans */
      hw ? h('div', { class: 'box teach' }, E('Do it here on this website' + (mins ? ', about ' + mins + ' minutes' : '') + '. The only thing to print is the Words of the Week sheet: write on it every day.',
                                              '就在这个网站上做' + (mins ? '，大约 ' + mins + ' 分钟' : '') + '。只需要打印“本周单词”练习纸，每天在上面写。'))
         : (all ? classPrep(all, x) : null),
      steps.length ? h('ol', { class: 'plan-steps' }, steps) : null);
  }

  /* ---------------- Today ---------------- */
  function midtermPrep(all, today) {
    if (S.student.id !== 'issie' || today < '2026-11-30' || today > '2026-12-10') return null;
    var entry = all.filter(function (x) { return x.w.week === '2026-11-30'; })[0];
    if (!entry) return null;
    var week = entry.w;
    function links(items) {
      return h('div', { class: 'step-links' }, items.filter(function (item) {
        return week.activities.some(function (activity) { return activity.id === item[0]; });
      }).map(function (item) {
        return h('a', { class: 'step-link', href: '#/w/' + week.week + '/' + item[0] + '/midterm' },
          E(item[1], item[2]));
      }));
    }
    return h('section', { class: 'card', 'aria-labelledby': 'midterm-prep-title' },
      h('h2', { id: 'midterm-prep-title' }, E('Midterm Prep', '期中复习')),
      h('p', { class: 'muted' }, E('Exams on 8, 9 and 11 December', '考试日期为12月8日、9日和11日')),
      h('h3', null, E('Review by subject', '按科目复习')),
      links([['mid-math', 'Maths review', '数学复习'], ['mid-sci', 'Science review', '科学复习'],
        ['mid-eng', 'English review', '英语复习']]),
      h('h3', null, E('Mixed warm-ups', '综合热身练习')),
      links([['warm8', '8 Dec warm-up', '12月8日热身练习'], ['warm9', '9 Dec warm-up', '12月9日热身练习'],
        ['warm10', '10 Dec warm-up', '12月10日热身练习']]));
  }

  /* 9 Dec 2026: tries Lawrence made on this device while logged in as the student (before the teacher password).
     He ticks his own; they move to his space here and a "void" row tells the sheet reader to skip them everywhere. */
  function oldTriesCard() {
    var SK = 'tut_' + STUDENT_ID + '_results', log = [];
    try { log = JSON.parse(localStorage.getItem(SK) || '[]') || []; } catch (e) {}
    log = log.filter(function (r) { return r && r.id; });
    if (!log.length) return null;
    var box = h('div', { class: 'card' }), picks = {};
    var list = h('div');
    log.forEach(function (r) {
      picks[r.id] = true;
      var cb = h('input', { type: 'checkbox', checked: 'checked', onchange: function () { picks[r.id] = cb.checked; } });
      add(list, h('label', { class: 'small', style: 'display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)' }, cb,
        h('span', null, h('b', null, String(r.activity || '')), h('br'), niceWhen(r.time) + '  ·  ' + (r.total ? r.score + ' / ' + r.total : ''))));
    });
    var go = function () {
      var ids = Object.keys(picks).filter(function (k) { return picks[k]; });
      if (!ids.length) return;
      var q = lsGet(QKEY, []), mine = lsGet(key('results'), []);
      for (var i = 0; i < ids.length; i += 40) q.push({ id: 'void' + Date.now().toString(36) + i, time: localTime(), student: S.student.name, week: 'void',
        activity: 'Teacher: not ' + S.student.name + "'s tries", score: 0, total: 0, seconds: 0, missed: ids.slice(i, i + 40).join(' ') });
      lsSet(QKEY, q);
      lsSet(key('results'), log.filter(function (r) { return picks[r.id]; }).concat(mine).slice(0, 300));
      lsSet(SK, log.filter(function (r) { return !picks[r.id]; }));
      flush();
      clear(box); add(box, h('div', { class: 'box ans' }, E('Done. ' + ids.length + ' tries were taken out of ' + S.student.name + "'s results.", '完成。已从 ' + S.student.name + ' 的成绩中移除 ' + ids.length + ' 次练习。')));
    };
    add(box, h('h2', { class: 'sec' }, '🧹 ' + L('Old tries on this device under ' + S.student.name + "'s name", '这台设备上用 ' + S.student.name + ' 名字做的旧练习')),
      h('p', { class: 'small muted' }, E('Untick any that ' + S.student.name + ' did herself. The ticked ones are yours: they will be taken out of her results.', '把 ' + S.student.name + ' 自己做的取消勾选。勾选的是你做的，会从她的成绩中移除。')),
      list, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: go }, L('These were mine: take them out', '这些是我做的：移除'))));
    return box;
  }

  /* Carry-over (Lawrence, 10 Dec 2026): class-day modules a student did not finish come back on the next homework days.
     Up to 2 a day (1 on light holiday days, student.json "lightDays": [from, to]), oldest first, so a day never gets heavy. */
  function carryOver(all, today) {
    var from = S.student.carryFrom || '2026-12-10', ld = S.student.lightDays, light = ld && today >= ld[0] && today <= ld[1];
    var left = [];
    all.forEach(function (x) {
      if (x.d.kind === 'homework' || !x.d.modules || x.d.date >= today || x.d.date < from) return;
      x.d.modules.forEach(function (m) {
        var a = actById(x.w, m.quiz);
        if (a && !hwTries(x.w.week, a).length) left.push({ x: x, m: m, a: a });
      });
    });
    if (!left.length) return null;
    /* Mix subjects (Lawrence 10 Dec: spread unfinished class work sensibly): take one module of each subject in turn, oldest class first,
       so a day gets e.g. maths + science instead of two maths. */
    var subj = function (o) { return String((o.m.subject && o.m.subject.en) || '').split(':')[0]; }, mixed = [];
    while (left.length) {
      var used = {}, rest = [];
      left.forEach(function (o) { var k = o.x.d.date + '|' + subj(o); if (used[k]) rest.push(o); else { used[k] = 1; mixed.push(o); } });
      left = rest;
    }
    left = mixed;
    var show = left.slice(0, light ? 1 : 2);
    return h('div', { class: 'card carry' },
      h('h2', null, '🔁 ' + L('Finish from class', '把课上没做完的做完')),
      h('p', { class: 'muted small' }, E('You did not finish these in class. Do them today, after today\'s homework.', '这些是课上没做完的。今天做完作业后再做这些。')),
      h('ol', { class: 'steps' }, show.map(function (o) {
        var bl = o.m.book.map(function (c) { var code = c.split(':')[0]; return h('a', { class: 'step-link', href: '#/book/' + code }, '📖 ' + c.replace(':', ' p. ')); });
        return h('li', null, h('div', { class: 'step-t' }, (o.m.icon || '') + ' ', bi(o.m.subject), h('span', { class: 'muted small' }, ' · ' + dayLabel(o.x.d.date))),
          h('div', { class: 'step-links' }, bl.concat([h('a', { class: 'step-link go', href: '#/w/' + o.x.w.week + '/' + o.a.id }, '▶️ ' + L('Start the quiz', '开始小测'))])));
      })),
      left.length > show.length ? h('p', { class: 'muted small' }, E((left.length - show.length) + ' more will come on your next homework days.', '还有 ' + (left.length - show.length) + ' 个会放到之后的作业日。')) : null);
  }

  /* Unfinished work (Lawrence, 17 Dec 2026): anything not finished on an earlier day carries over to the next day,
     labelled "Unfinished from Thu 10 Dec", oldest first, for every student. A homework day with modules carries each
     module on its own; an older homework day carries as one row. student.json "breakDays": [from, to] = no homework
     at all (nothing shows then, and nothing from those days is owed). */
  function inBreak(iso) { var b = S.student.breakDays; return !!(b && iso >= b[0] && iso <= b[1]); }
  function activeWork(iso, today) { var b = S.student.breakDays; return !inBreak(iso) && !(b && today >= b[0] && iso < b[0]); }
  function fromDay(iso) {
    var dt = isoDate(iso), zhw = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][dt.getDay()];
    return { en: 'Unfinished from ' + DAYS_EN[dt.getDay()].slice(0, 3) + ' ' + dt.getDate() + ' ' + MONTHS[dt.getMonth()].slice(0, 3),
      zh: (dt.getMonth() + 1) + '月' + dt.getDate() + '日（' + zhw + '）没做完' };
  }
  function unfinishedItems(all, today) {
    var from = S.student.carryFrom || S.student.lateFrom || '2026-12-10', out = [];
    all.forEach(function (x) {
      if (x.d.date >= today || x.d.date < from || inBreak(x.d.date)) return;
      if (x.d.modules && x.d.modules.length) {
        x.d.modules.forEach(function (m) {
          var a = actById(x.w, m.quiz);
          if (a && !hwTries(x.w.week, a).length) out.push({ x: x, m: m, a: a });
        });
        (x.d.activities || []).forEach(function (id) {
          var a = actById(x.w, id);
          if (a && a.dayQuiz && !hwTries(x.w.week, a).length) out.push({ x: x, a: a, dayQuiz: true });
        });
      } else if (x.d.kind === 'homework' && x.s && !x.s.done) out.push({ x: x });
    });
    return out;
  }
  function unfinishedRow(o) {
    var x = o.x, lab = fromDay(x.d.date), links;
    if (o.m) {
      links = (o.m.book || []).map(function (c) {
        var m2 = /^(\w+):(\d+-\d+)$/.exec(c), a = h('a', { class: 'step-link', href: '#/book/' + (m2 ? m2[1] + '/' + m2[2] : c) }, '📖 ' + c.replace(':', ' · p. '));
        a.onclick = function () { S.returnTo = { hash: location.hash, label: L('Today', '今天') }; S.modQuiz = { items: o.m.book, quiz: '#/w/' + x.w.week + '/' + o.a.id, n: (o.a.questions || []).length }; };
        return a;
      }).concat([h('a', { class: 'step-link go', href: '#/w/' + x.w.week + '/' + o.a.id }, '▶️ ' + L('Start the quiz', '开始小测'))]);
    } else if (o.dayQuiz) links = [h('a', { class: 'step-link go', href: '#/w/' + x.w.week + '/' + o.a.id }, '▶️ ' + L('Open the day quiz', '打开今日小测'))];
    else links = [h('a', { class: 'step-link go', href: '#/w/' + x.w.week + '/day/' + x.d.date }, '▶️ ' + L('Open this homework', '打开这份作业'))];
    return h('div', { class: 'uf-row' },
      h('div', { class: 'uf-from' }, '⏭️ ', E(lab.en, lab.zh)),
      h('div', { class: 'uf-what' }, o.m ? [(o.m.icon || '📘') + ' ', bi(o.m.subject)] : o.dayQuiz ? E('Final day quiz', '今日综合小测') : bi(x.d.title || { en: 'Homework', zh: '作业' }),
        o.m && o.m.min ? h('span', { class: 'chip' }, minsText(o.m.min)) : null),
      h('div', { class: 'step-links' }, links));
  }
  function unfinishedCard(all, today) {
    if (inBreak(today)) {
      var back = all.filter(function (x) { return x.d.date > today && !inBreak(x.d.date); })[0];
      return h('div', { class: 'card uf-card uf-break' }, h('h2', null, '🏖️ ' + L('Holiday: no homework', '假期：没有作业')),
        h('p', { class: 'muted' }, E('Enjoy your break!' + (back ? ' Work starts again on ' + shortDay(back.d.date).en + '.' : ''),
          '好好享受假期！' + (back ? '作业从 ' + shortDay(back.d.date).zh + ' 重新开始。' : ''))));
    }
    var items = unfinishedItems(all, today);
    if (!items.length) return null;
    var first = items.slice(0, 2), rest = items.slice(2);
    return h('div', { class: 'card uf-card' },
      h('h2', null, '⏭️ ' + L('Unfinished work', '没做完的作业') + ' (' + items.length + ')'),
      h('p', { class: 'muted small' }, E('These carried over from earlier days. Do the oldest first, one at a time.', '这些是之前没做完的。先做最早的，一次做一个。')),
      first.map(unfinishedRow),
      rest.length ? h('details', { class: 'uf-more' }, h('summary', null, L(rest.length + ' more, after these', '之后还有 ' + rest.length + ' 个')), rest.map(unfinishedRow)) : null);
  }

  /* One learning encouragement each date; original bilingual lines, not attributed quotations. */
  var DAILY_QUOTES = [
    ['Small steps make big changes.', '小小的一步也能带来大大的改变。'],
    ['Mistakes help your brain grow.', '错误帮助大脑成长。'],
    ['Try once more before you give up.', '放弃前再试一次。'],
    ['Ask a question when you are unsure.', '不确定时就问一个问题。'],
    ['Practice makes a hard task easier.', '练习让困难的任务变容易。'],
    ['Learn a little every day.', '每天学一点。'],
    ['Be proud of your effort.', '为自己的努力感到骄傲。'],
    ['Read carefully, then think.', '仔细阅读，然后思考。'],
    ['Take your time and check your work.', '慢慢来，检查自己的答案。'],
    ['Curiosity is a superpower.', '好奇心是一种超能力。'],
    ['You can learn from every try.', '每一次尝试都能让你学到东西。'],
    ['A good question is a great start.', '一个好问题就是一个好开始。'],
    ['Explain it in your own words.', '用自己的话解释出来。'],
    ['Keep going, even when it feels tricky.', '即使觉得难，也继续努力。'],
    ['Choose progress, not perfection.', '追求进步，不必追求完美。'],
    ['Listen, think, and try.', '倾听、思考、尝试。'],
    ['Give your ideas room to grow.', '给自己的想法成长的空间。'],
    ['A little patience goes a long way.', '一点耐心会有很大帮助。'],
    ['One clear step at a time.', '一步一步，清清楚楚。'],
    ['Share what you discover.', '分享你的新发现。'],
    ['Look for the reason, not only the answer.', '不只看答案，还要找原因。'],
    ['Every day brings something to discover.', '每天都有新的发现。'],
    ['Your ideas matter.', '你的想法很重要。'],
    ['Be kind to yourself as you learn.', '学习时也要善待自己。'],
    ['Keep your mind open to new ideas.', '保持开放心态，接受新想法。'],
    ['Start with what you know.', '从自己已经知道的开始。'],
    ['Check, correct, and celebrate.', '检查、改正，再庆祝进步。'],
    ['Good learning takes practice.', '学得好需要练习。'],
    ['A challenge is a chance to grow.', '挑战是成长的机会。'],
    ['Today is a new chance to learn.', '今天又是学习的新机会。'],
    ['Celebrate the little things you understand.', '为每一个学懂的小知识喝彩。'],
    ['Rest when you need to, then begin again.', '需要时休息一下，再重新开始。']
  ];
  function quoteFor(iso) {
    var day = Math.floor(Date.parse(iso + 'T00:00:00Z') / 86400000), q = DAILY_QUOTES[(day % DAILY_QUOTES.length + DAILY_QUOTES.length) % DAILY_QUOTES.length];
    return h('div', { class: 'home-quote' }, E(q[0], q[1]));
  }
  function homeSubjects() {
    var subjects = S.student.subjects || [];
    if (!subjects.length) return null;
    return h('section', { class: 'home-subjects' },
      h('h1', null, E('Learn by subject', '按科目学习')),
      h('div', { class: 'home-unit-grid' }, subjects.map(function (sb) {
        return h('a', { class: 'home-unit', href: '#/subject/' + sb.id }, h('span', { class: 'home-unit-icon', 'aria-hidden': 'true' }, sb.icon || '📚'),
          h('span', { class: 'home-unit-text' }, h('b', null, bi(sb.title)), h('small', null, E('Lessons and practice', '课程与练习'))),
          h('span', { class: 'home-unit-pill' }, E('Open', '打开')));
      })));
  }
  function renderToday() {
    var holder = h('div', null, h('p', { class: 'muted' }, '…'));
    show(homeSubjects(), h('div', { class: 'home-welcome' },
        h('div', null, h('h2', null, (S.who === 'roy' ? 'Hi Lawrence' : 'Hi ' + S.student.name) + ' 👋'),
          h('p', { class: 'muted small' }, dayLabel(todayISO())), quoteFor(todayISO())),
        S.who !== 'roy' ? h('button', { class: 'btn ghost small', onclick: function () { S.who = null; S.wantTeacher = true; try { localStorage.removeItem(WHO_KEY); } catch (e) {} paintFrame(); route(); } }, '👨‍🏫 ' + L('Teacher login', '老师登录')) : null),
      S.who === 'roy' ? h('div', { class: 'box hint' }, E('Teacher login (LAWRENCE). Your tries are kept apart from ' + loginName() + "'s. Her scores reach your Google Sheet.",
        '老师登录（LAWRENCE）。你做的题和 ' + loginName() + ' 的分开保存。她的成绩会发到你的 Google 表格。')) : null,
      S.who === 'roy' ? oldTriesCard() : null, holder);
    allDays().then(function (all) {
      var today = todayISO();
      var now = all.filter(function (x) { return x.d.date === today; })[0];
      var next = all.filter(function (x) { return x.d.date > today && !inBreak(x.d.date); })[0];
      /* Today stays calm: today's plan first, then one line each for school homework and late work, then the rest. */
      var extras = [window.TutComic && window.TutComic.hasComic ? window.TutComic.todayCard() : null,
        window.TutParty ? window.TutParty.todayCard() : null];
      var out = [h('h2', { class: 'sec' }, E('Today', '今天'))];
      if (!inBreak(today)) out.push(schoolToday(), askToday());
      if (now && !inBreak(today)) out.push(dayPlan(now, false, all));
      else if (!inBreak(today)) out.push(h('div', { class: 'card empty-today' }, E('No homework and no class today. 🎉', '今天没有作业，也没有课。🎉')));
      out.push(unfinishedCard(all, today));   /* "Unfinished from Thu 10 Dec": earlier work carries over to the next day */
      if (next && !now) out.push(h('details', { class: 'card fold-week' }, h('summary', null, E('Coming next: ' + shortDay(next.d.date).en, '接下来：' + shortDay(next.d.date).zh)), dayPlan(next, false, all)));
      if (!inBreak(today)) out.push(h('div', {class:'card revision-card'}, h('h2',null,E('My revision','错题复习')), h('a',{class:'btn ghost',href:'#/revision'},E('Review my mistakes','复习我的错题')), h('a',{class:'btn ghost',href:'practical.html'},E('Practical activities','实践活动'))), reviewScoreCard(all, today), testsCard(today), wordsToday(all, today), midtermPrep(all, today));
      var thisMonday = mondayOf(today);
      var wk = all.filter(function (x) { return mondayOf(x.d.date) === thisMonday; });
      /* The whole week stays one tap away, folded so Today stays calm. */
      if (wk.length) out.push(h('details', { class: 'card fold-week' }, h('summary', null, '🗓️ ' + L('This week', '本周') + ' (' + wk.length + ')'), h('div', { class: 'list' }, wk.map(dayRow))));
      out.push(extras, h('h2', { class: 'sec' }, E('Games and extra practice', '游戏和额外练习')),
        h('a', { class: 'step-link', href: '#/practice' }, '🎯 ', E('Pick a game or practice activity', '选择游戏或练习')));
      clear(holder); add(holder, out);
    }).catch(function () { clear(holder); holder.appendChild(h('p', null, T('loadError'))); });
  }

  /* ---------------- Homework / Class lists ---------------- */
  /* Homework, Class and Calendar pages: a list in date order (one line per day, grouped by week, today marked)
     or a month calendar. The choice is remembered on this device. */
  function renderDayList(kind) {
    var hw = kind === 'homework', cl = kind === 'class';
    var vk = key('view_' + kind), view = lsGet(vk, kind === 'all' ? 'cal' : 'list');
    var title = hw ? E('Homework', '作业') : cl ? E('Class with Roy', '和 Roy 老师上课') : E('Calendar', '日历');
    var sub = hw ? E('Every homework in date order. Do them one by one, oldest first.', '所有作业按日期排列。从最早的开始，一个一个做。')
      : cl ? E('Every class in date order.', '所有课程按日期排列。') : E('All homework and classes.', '所有作业和课程。');
    var body = h('div', null, h('p', { class: 'muted' }, '…'));
    function toggle(v, icon, en, zh) { return h('button', { class: 'chip' + (view === v ? ' on' : ''), onclick: function () { lsSet(vk, v); renderDayList(kind); } }, icon + ' ' + L(en, zh)); }
    show(h('div', { class: 'page-head' }, h('h1', null, title), h('p', { class: 'muted' }, sub)),
      h('div', { class: 'chips view-toggle' }, toggle('list', '📋', 'List', '列表'), toggle('cal', '📅', 'Calendar', '日历')), body);
    allDays().then(function (all) {
      var list = all.filter(function (x) { return hw ? x.d.kind === 'homework' : cl ? x.d.kind !== 'homework' : true; });
      clear(body);
      if (!list.length) return add(body, h('div', { class: 'card' }, L('Nothing here yet.', '这里还没有内容。')));
      if (view === 'cal') return calendarView(list, body);
      if (hw && S.student.schoolHomework) { var sb = h('div'); add(body, h('h2', { class: 'sec' }, '🏫 ' + L('School homework', '学校作业')), sb, h('h2', { class: 'sec' }, '📝 ' + L('Homework with Roy', 'Roy 老师的作业')));
        loadSchool().then(function (b) { add(sb, schoolBoard(b, function () { renderDayList(kind); })); }).catch(function () {}); }
      add(body, dayListByWeek(list));
      var t = todayISO(), target = list.filter(function (x) { return x.d.date >= t; })[0];
      if (target) setTimeout(function () { var el = body.querySelector('[data-date="' + target.d.date + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, 60);
    }).catch(renderError);
  }
  function mondayOf(iso) { var d = isoDate(iso); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayListByWeek(list) {
    var groups = [], cur = null;
    list.forEach(function (x) { var m = mondayOf(x.d.date); if (!cur || cur.m !== m) groups.push(cur = { m: m, items: [] }); cur.items.push(x); });
    var thisMon = mondayOf(todayISO());
    return groups.map(function (g) {
      return h('section', { class: 'week-group' }, h('h2', { class: 'sec' }, (g.m === thisMon ? '⭐ ' + L('This week', '本周') + ': ' : L('Week', '周') + ': ') + weekLabel(g.m)),
        h('div', { class: 'card list' }, g.items.map(dayRow)));
    });
  }
  function calendarView(list, holder) {
    var byDate = {};
    list.forEach(function (x) { (byDate[x.d.date] = byDate[x.d.date] || []).push(x); });
    var today = todayISO();
    function paint(ym) {
      S.calMonth = ym; clear(holder);
      var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1, first = new Date(y, m, 1), offset = (first.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
      var prev = new Date(y, m - 1, 1), next = new Date(y, m + 1, 1);
      var ymOf = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
      var grid = h('div', { class: 'cal-grid' });
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach(function (d, i) { grid.appendChild(h('div', { class: 'cal-dow' }, d, dual() ? h('small', null, ['一', '二', '三', '四', '五', '六', '日'][i]) : null)); });
      for (var b = 0; b < offset; b++) grid.appendChild(h('div', { class: 'cal-cell blank' }));
      for (var day = 1; day <= n; day++) {
        var iso = y + '-' + pad(m + 1) + '-' + pad(day), items = byDate[iso] || [];
        grid.appendChild(h('div', { class: 'cal-cell' + (iso === today ? ' today' : '') + (items.length ? ' has' : '') },
          h('div', { class: 'cal-num' }, String(day)),
          items.map(function (x) {
            var hwk = x.d.kind === 'homework', s = x.s, st = !hwk ? 'cl' : s && s.done ? 'done' : (iso < today && activeWork(iso, today) ? 'late' : 'todo');
            return h('a', { class: 'cal-item ' + st, href: '#/w/' + x.w.week + '/day/' + x.d.date, title: x.d.title && x.d.title.en || '' },
              h('span', { class: 'ci-ico' }, hwk ? (s && s.done ? '✅' : '🏠') : '👩‍🏫'), h('span', { class: 'ci-t' }, x.d.title && x.d.title.en || ''));
          })));
      }
      add(holder, h('div', { class: 'card cal' },
        h('div', { class: 'cal-head' },
          h('button', { class: 'btn ghost', onclick: function () { paint(ymOf(prev)); } }, '‹'),
          h('h2', null, MONTHS[m] + ' ' + y + (dual() ? ' / ' + y + '年' + (m + 1) + '月' : '')),
          h('button', { class: 'btn ghost', onclick: function () { paint(ymOf(next)); } }, '›')),
        grid,
        h('div', { class: 'cal-legend small muted' }, '🏠 ' + L('Homework', '作业') + '   👩‍🏫 ' + L('Class with Roy', '和 Roy 上课') + '   ✅ ' + L('Done', '完成') + '   ' + L('Red = not done yet', '红色 = 还没做'))),
        h('p', { class: 'muted small' }, E('Tap a day to open it. Use the List button to see everything line by line.', '点某一天打开。点“列表”可以一行一行看。')));
    }
    paint(S.calMonth || today.slice(0, 7));
  }

  /* ---------------- one day ---------------- */
  function renderDay(w, date) {
    var d = (w.days || []).filter(function (x) { return x.date === date; })[0];
    if (!d) return renderError();
    if (inBreak(date)) return show(backLink('#/'), h('div', { class: 'card' }, h('h1', null, E('Holiday: no homework', '假期：没有作业')), unfinishedCard([], date)));
    S.nav = d.kind === 'homework' ? 'homework' : 'class'; setNav(S.nav);
    if (d.kind !== 'homework') refreshRemote();
    var x = { w: w, d: d, s: dayStatus(w, d) };
    var r = (w.reviews || []).filter(function (rv) { return rv.date === date && !rv.auto; })[0];
    var goHolder = h('div');
    show(backLink(d.kind === 'homework' ? '#/homework' : '#/class'), goHolder, dayPlan(x, true),
      r ? h('a', { class: 'step-link', href: '#/w/' + w.week + '/review/' + r.id }, '📋 ' + L("Roy's marking of this homework", 'Roy 老师批改的这份作业')) : null);
    if (d.kind !== 'homework') allDays().then(function (all) { var b = goOverBlock(all, d); if (b) add(goHolder, b); }).catch(function () {});
  }

  /* ---------------- My results ---------------- */
  /* My results (7 Dec 2026): EVERYTHING she does in one place, from every device (score sheet + this device), by day,
     newest first: homework (every try), review papers, class quizzes, games, Main Book quick questions and
     "Did you understand?" checks, school jobs. Each line opens the full answers: her answer, right or wrong, the right answer and why. */
  function codesOf(r) {
    var src = r.codes || r.missed || [];
    var txt = Array.isArray(src) ? src.join(', ') : String(r.missedText || src || '');
    if (!Array.isArray(src) || !src.length) txt = String(r.missedText || '');
    var ans = {}, time = {}, status = {}, aid = '', bank = '', m, re = /#(\d+):(\d+|-)(ok|x) (\d+)s/g;
    while ((m = re.exec(txt))) { ans[+m[1] - 1] = m[2] === '-' ? null : +m[2]; time[+m[1] - 1] = +m[4]; status[+m[1] - 1] = m[3]; }
    /* 9 Dec 2026: homework and class quizzes save "Q1:Bx 66s" (letter B = option 2). Read those too, so they open the full review. */
    var re2 = /(?:^|[\s,])Q(\d+):([A-Z]|-|\?)(ok|x) (\d+)s/g;   /* "?" = a typed answer that is none of the options (wrong) */
    while ((m = re2.exec(txt))) { var qi = +m[1] - 1; if (qi in ans) continue; ans[qi] = m[2] === '-' ? null : m[2] === '?' ? -1 : m[2].charCodeAt(0) - 65; time[qi] = +m[4]; status[qi] = m[3]; }
    m = /aid:([^,\s]+)/.exec(txt); if (m) aid = m[1];
    m = /bank:([0-9a-f]{8})/.exec(txt); if (m) bank = m[1];
    return { ans: ans, time: time, aid: aid, status: status, bank: bank, n: Object.keys(ans).length };
  }
  function allResultRows() {
    var rows = [], seen = {};
    function push(r) {
      if (/^Homework review /.test(r.activity)) return;
      var k = r.id ? 'id:' + r.id : r.time + '|' + r.activity + '|' + r.score;
      if (seen[k]) return; seen[k] = 1; rows.push(r);
    }
    lsGet(key('results'), []).forEach(function (r) { if (!/LAWRENCE/i.test(r.who || '')) push({ time: r.time, week: r.week, activity: r.activity, score: r.score, total: r.total, secs: r.seconds || 0, wrong: r.wrong, missed: r.missed, codes: r.codes, id: r.id || '' }); });
    (REMOTE.all || []).forEach(push);
    (REMOTE.und || []).forEach(function (u) { push({ time: u.when, week: 'understand', activity: u.act, score: u.ok ? 1 : 0, total: 1, secs: 0, id: '' }); });
    rows.sort(function (x, y) { return String(x.time) < String(y.time) ? 1 : -1; });
    return rows;
  }

  /* Revision: derived from real attempts. No points or score submissions here.
     If an older question bank cannot be reproduced, never assert which answers were wrong. */
  var REV_MEMORY = {};
  function revisionHref(week, aid) { return '#/revision/' + week + '/' + aid; }
  function revisionTitle(a) { return typeof a.title === 'string' ? a.title : (a.title || {}).en; }
  /* Keep a deterministic bank identity for new tries only; no old score/attempt is rewritten. */
  /* #119: one corrected authored stem retains historical bank identity ONLY
     when the translated prompt, all original choices and keyed answer match.
     Never expose the old wording to a new pupil; this is a saved-attempt compatibility key. */
  function revisionPressureCorrection(q) {
    return q && q.q === "A bottle has three identical holes at different depths below its water surface. Which hole has the greatest water pressure?" && q.qzh === "瓶子水面下不同深度有三个相同的小孔。哪个孔的水压最大？" &&
      Array.isArray(q.options) && q.options.length === 3 && Number.isInteger(q.answer) &&
      q.options[q.answer] === 'the bottom hole' &&
      q.options.slice().sort().join('|') === 'the bottom hole|the middle hole|the top hole';
  }
  function revisionBank(qs) {
    var v=JSON.stringify((qs||[]).map(function(q){var corrected=revisionPressureCorrection(q);return [q.id||'',corrected ? "A tall bottle has three holes. Water squirts furthest from which hole?" : q.q,corrected ? "一个高瓶子上有三个孔。哪个孔喷水最远？" : q.qzh||'',q.options,q.answer];})), h=2166136261;
    for(var i=0;i<v.length;i++){h^=v.charCodeAt(i);h=Math.imul(h,16777619);}
    return ('00000000'+(h>>>0).toString(16)).slice(-8);
  }
  function revisionAttempt(week, a, tries) {
    var last = (tries || hwTries(week, a)).slice(-1)[0];
    if (last) last=Object.assign({},last);
    if (S.who === 'roy') return last;
    allResultRows().forEach(function (r) {
      if (r.week !== week || !/^(Homework|Class quiz|Day quiz): /.test(r.activity) || !(r.total > 0)) return;
      var c = codesOf(r), same=last&&r.id&&r.id===last.id;
      if (same) {
        if (Array.isArray(r.wrong)) last.recordedWrong=r.wrong;
        if (c.aid===a.id && Object.keys(c.status).length) {
          last.recordedStatus=c.status;last.revisionBank=last.revisionBank||c.bank;
          if (last.remote) last.ans=c.ans;
        }
        return;
      }
      if (!c.aid || c.aid !== a.id) return;
      if (last && (String(r.time) < String(last.when) || (String(r.time)===String(last.when) && (!r.id || !last.id || String(r.id)<=String(last.id))))) return;
      last = { id:r.id, when:r.time, right:r.score, total:r.total, secs:r.secs||0, ans:c.ans, recordedStatus:c.status, revisionBank:c.bank, remote:true };
      if(Array.isArray(r.wrong))last.recordedWrong=r.wrong;
    });
    return last;
  }
  function revisionWrong(a, t) {
    if (!t || !t.ans || !Number.isInteger(t.total) || !Number.isInteger(t.right) || t.right < 0 || t.right > t.total) return null;
    var qs = questionsForAttempt(a,t);
    if (qs.length !== t.total || (t.revisionBank && t.revisionBank!==revisionBank(qs))) return null;
    /* Legacy remote details must have every original per-question outcome. A score alone is not evidence. */
    var status=t.recordedStatus;
    if (t.remote && (!status || Object.keys(status).length!==t.total || Object.keys(t.ans).length!==t.total)) return null;
    if(Object.keys(t.ans).some(function(k){return !/^\d+$/.test(k)||+k>=qs.length;}))return null;
    var wrong = [];
    for (var n=0;n<qs.length;n++) {
      if (!qs[n] || !Array.isArray(qs[n].options) || !Number.isInteger(qs[n].answer) || qs[n].answer<0 || qs[n].answer>=qs[n].options.length) return null;
      var pick=t.ans[n],ok=pick===qs[n].answer;
      if(pick!=null&&(!Number.isInteger(pick)||pick < -1||pick>=qs[n].options.length))return null;
      if(status&&Object.keys(status).length&&status[n]!== (ok?'ok':'x'))return null;
      if (!ok) wrong.push({n:n,q:qs[n]});
    }
    if(wrong.length!==t.total-t.right)return null;
    /* On-device summaries preserve the actual missed stems and correct answer. Check them if present. */
    if(Array.isArray(t.recordedWrong)){
      if(t.recordedWrong.length!==wrong.length)return null;
      var old=t.recordedWrong.slice();
      for(var j=0;j<wrong.length;j++){
        var q=wrong[j].q,idx=old.findIndex(function(x){return (x.q===q.q || (revisionPressureCorrection(q) && x.q==="A tall bottle has three holes. Water squirts furthest from which hole?")) && x.right===q.options[q.answer];});
        if(idx<0)return null;old.splice(idx,1);
      }
    }
    return wrong;
  }
  function revisionKey(week,a) { return key('revision_'+week+'_'+a.id); }
  function revisionState(week,a,t) {
    var k=revisionKey(week,a), sig=JSON.stringify([t.id||'',t.when,t.right,t.total,t.ans||{},revisionBank(questionsForAttempt(a,t))]);
    var st=REV_MEMORY[k]||lsGet(k,null);
    if (!st || st.sig!==sig) st={sig:sig,opened:{},read:{},fixed:{},ready:false};
    REV_MEMORY[k]=st; return st;
  }
  function revisionSave(week,a,st) { REV_MEMORY[revisionKey(week,a)]=st; lsSet(revisionKey(week,a),st); }
  function revisionPending(week,a,t) {
    return S.who!=='roy' && t && t.right<t.total && !revisionState(week,a,t).ready;
  }
  function revisionLink(week,a,label) { return h('a',{class:'btn big green',href:revisionHref(week,a.id)}, label||E('Review mistakes before retaking','重测前先复习错题')); }
  function revisionCompleteLesson(ctx) {
    var r=S.revLesson;
    if(r && ctx.back===r.hash && ctx.resume===r.id.replace('/',':') && S.who===r.who) {
      r.st.read[r.id]=true; revisionSave(r.week,r.a,r.st); S.revLesson=null;
    }
  }
  function revisionModules(book,w,a,wrong) {
    var chapters={}, out={}, assigned=[];
    (book.chapters||[]).forEach(function(c){if(c.slides&&c.slides.length) chapters[c.code]=c;});
    function add(code,range) {
      var c=chapters[code]; if(!c) return;
      var id=code+(range?'/'+range:'');
      out[id]={id:id,code:code,title:c.title,range:range};
    }
    function parse(v) {
      if(typeof v!=='string') return;
      var m=/^([A-Za-z]+\d+)(?::(\d+)-(\d+))?$/.exec(v);
      if(!m||!chapters[m[1]]) return;
      var from=+m[2],to=+m[3];
      if(m[2] && (from<1||to<from||to>chapters[m[1]].slides.length)) return;
      assigned.push([m[1],m[2]?from+'-'+to:null]);
    }
    (w.days||[]).forEach(function(d){
      var mods=(d.modules||[]).filter(function(m){return m.quiz===a.id;});
      if(mods.length)mods.forEach(function(m){(m.book||[]).forEach(parse);});
      else if((d.activities||[]).indexOf(a.id)>=0)(d.book||[]).forEach(parse);
    });
    var missing=false;
    (wrong||[]).forEach(function(item){
      var src=item.q.source,c=src&&chapters[src.chapter];
      if(c&&Number.isInteger(src.page)&&src.page>=1&&src.page<=c.slides.length) add(c.code,src.page+'-'+src.page);
      else missing=true;
    });
    if(missing||!wrong) assigned.forEach(function(x){add(x[0],x[1]);});
    return Object.keys(out).map(function(k){return out[k];});
  }
  function renderRevision(week,aid) {
    S.nav='revision';setNav('revision');var here=location.hash, holder=h('div',null,h('p',{class:'muted'},'…'));
    show(h('a',{class:'btn ghost',href:week?'#/revision':'#/'},week?E('All revision','全部复习'):E('Back to Today','回到今天')),h('h1',null,E('My revision','错题复习')),holder);
    if(S.who==='roy'){clear(holder);add(holder,h('p',null,E('The student’s revision list is available in her own login. Teacher practice is separate.','学生的复习列表在她自己的登录中。老师练习单独保存。')));return;}
    function fail(){if(location.hash!==here)return;clear(holder);add(holder,h('div',{class:'box hint'},E('Unable to load revision. Your saved work is unchanged. Try again later.','无法加载复习。已保存的作业不受影响。请稍后再试。')));}
    if(!week||!aid){
      return loadRemote(false).then(function(){
      if(location.hash!==here)return;
      var rows=allResultRows().filter(function(r){return /^(Homework|Class quiz|Day quiz): /.test(r.activity)&&r.total>0;});
      var ids=weekIds().filter(function(id){
        if(rows.some(function(r){return r.week===id;}))return true;
        try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&(k.indexOf(key('hwt_'+id+'_'))===0||k.indexOf(key('hw_'+id+'_'))===0))return true;}}catch(e){}
        return false;
      });
      Promise.all(ids.map(function(id){return loadWeek(id).catch(function(){return null;});})).then(function(weeks){
        if(location.hash!==here)return;clear(holder);
        var open=[],seen={};
        weeks.filter(Boolean).forEach(function(w){(w.activities||[]).forEach(function(a){
          if(a.type!=='hwquiz')return;
          var row=rows.some(function(r){if(r.week!==w.week)return false;var c=codesOf(r);return c.aid?c.aid===a.id:r.activity.replace(/^(Homework|Class quiz|Day quiz): /,'')===revisionTitle(a);});
          var lk=hwKeys(w.week,a.id), legacy=lsGet(lk.old,null);
          if(!row && !(lsGet(lk.tries,[])||[]).length && !(legacy&&legacy.submitted))return;var k=w.week+'|'+a.id;if(seen[k])return;seen[k]=1;
          var t=revisionAttempt(w.week,a);if(t&&t.right<t.total)open.push({w:w,a:a,t:t});
        });});
        open.sort(function(x,y){return String(y.t.when).localeCompare(String(x.t.when));});
        add(holder,h('p',{class:'muted'},E('Start with a recent mistake: review the lesson, correct the missed questions, then take the whole test again. Revision earns no extra points.','从最近的错题开始：复习课程、改正错题，然后重做完整测验。复习不额外加分。')));
        if(!open.length)add(holder,h('div',{class:'box ans'},E('No missed quiz attempts found in the results currently available.','当前可用成绩中没有发现需要复习的小测。')));
        open.forEach(function(x){var st=revisionState(x.w.week,x.a,x.t);add(holder,h('div',{class:'card revision-card'},h('h2',null,bi(x.a.title)),h('p',null,x.t.right+' / '+x.t.total+' · '+x.t.when),revisionLink(x.w.week,x.a,st.ready?E('Ready to retake','可以重测'):E('Start or resume revision','开始或继续复习'))));});
      }).catch(fail); }).catch(fail);
    }
    Promise.all([loadWeek(week),loadBook().catch(function(){return {chapters:[]};}),loadRemote(false)]).then(function(p){
      if(location.hash!==here)return;
      var w=p[0],a=actById(w,aid);
      if(!a||a.type!=='hwquiz')return fail();
      var t=revisionAttempt(week,a), retake='#/w/'+week+'/'+a.id;
      if(!t||t.right===t.total){clear(holder);add(holder,h('div',{class:'box ans'},E('No missed questions on the latest available try.','上一次可用记录没有错题。')),h('a',{class:'btn',href:retake},E('Open quiz','打开小测')));return;}
      var wrong=revisionWrong(a,t), modules=revisionModules(p[1],w,a,wrong), st=revisionState(week,a,t);
      function save(){revisionSave(week,a,st);}
      function paint(){
        clear(holder);add(holder,h('h2',null,bi(a.title)),h('p',{class:'muted'},E('Latest score: ','最近成绩：'),t.right+' / '+t.total));
        if(wrong===null){add(holder,h('div',{class:'box hint'},E('The original detailed answers are unavailable or no longer match this bank. Review the available lesson and retake the test; no mistakes will be guessed.','原答题明细不可用或与当前题库不一致。请复习可用课程并重测；不会猜测错题。')));}
        add(holder,h('h2',null,E('1. Relearn','1. 重新学习')));
        modules.forEach(function(m){
          var opening=h('a',{class:'btn ghost',href:'#/book/'+m.id,onclick:function(){
            st.opened[m.id]=true;save();S.modQuiz=null;S.returnTo={hash:here,label:L('revision','复习')};S.revLesson={week:week,a:a,st:st,id:m.id,hash:here,who:S.who};
          }},m.code+' · ',bi(m.title),m.range?' · '+L('Pages ','页 ')+m.range:'');
          add(holder,h('div',{class:'card revision-card'},opening,h('p',{class:'muted',role:'status'},st.read[m.id]?E('Reviewed','已复习'):E('Read to the end and press Done to return here.','读到最后并按完成，返回这里。'))));
        });
        if(!modules.length)add(holder,h('div',{class:'box teach'},E('No exact lesson link is recorded for this test. Use the explanations for the missed questions below.','这次测验没有记录准确的课程链接，请阅读下面错题的讲解。')));
        if(modules.some(function(m){return !st.read[m.id];})){
          return;
        }
        add(holder,h('h2',null,E('2. Correct the missed questions','2. 改正错题')));
        if(wrong!==null){
          var todo=wrong.filter(function(it){return !st.fixed[it.n];});
          add(holder,h('p',{class:'muted',role:'status'},E('Corrected: ','已改正：'),(wrong.length-todo.length)+' / '+wrong.length));
          if(todo.length){
            var it=todo[0],q=it.q,feedback=h('div',{role:'status'}),buttons=[],clicked=false;
            var old=t.ans[it.n],oldAnswer=old!=null&&old>=0?q.options[old]:null;
            var body=h('div',{class:'card revision-card'},h('h3',null,QT(q)),q.img?clueFig(q.img):null,
              h('details',{class:'box teach',open:!modules.length},h('summary',null,E('Review the explanation','复习讲解')),whyBox(q,oldAnswer),!q.why?h('p',null,E('Correct answer: ','正确答案：'),OT(q,q.options[q.answer])):null));
            buttons=q.options.map(function(o,j){return h('button',{class:'ansbtn c'+(j%4),onclick:function(){
              if(clicked)return;clicked=true;buttons.forEach(function(b){b.disabled=true;});
              var ok=j===q.answer;clear(feedback);
              if(ok){st.fixed[it.n]=true;save();}
              add(feedback,h('div',{class:'box '+(ok?'ans':'bad')},ok?E('Correct!','答对了！'):E('Not yet. Read why and try again.','还不对。看讲解后再试。'),whyBox(q,o)),
                h('button',{class:'btn big',onclick:paint},ok?E('Continue','继续'):E('Try this question again','重试本题')));
            }},OT(q,o));});
            add(body,buttons,feedback);add(holder,body);return;
          }
        }
        st.ready=true;save();S.returnTo=null;S.revLesson=null;
        add(holder,h('h2',null,E('3. Retake the whole quiz','3. 重新完成整份测验')),h('div',{class:'box ans'},wrong===null?E('Review finished. Take a fresh quiz.','复习完成，请重测。'):E('Every recorded missed question is now corrected. Show what you know on a fresh quiz.','记录中的错题均已改正。请通过新测验检验所学。')),h('a',{class:'btn big green',href:retake},E('Retake full quiz','重做完整小测')));
      }
      paint();
    }).catch(fail);
  }

  function renderResults() {
    S.nav = 'results'; setNav('results');
    var body = h('div', null, h('p', { class: 'muted' }, '…'));
    /* Fair points (21 Dec 2026): the same rules as every class site, worked out from her own results.
       Learning points = 10 the first time each question is right, best try only for quizzes; game points
       = the Game Arcade with its 1,000-a-day limit; all three point categories start again on the 1st of each month. */
    var pointsBox = h('div', { class: 'fp-wrap' });
    function fillPoints() {
      if (typeof FairPoints === 'undefined') return;
      var me = (S.who === 'roy' ? 'roy' : STUDENT_ID) + '|tutoring-' + STUDENT_ID;
      FairPoints.setMe(me);
      FairPoints.setLang('zh', function () { return S.lang !== 'en'; });
      var rows = allResultRows().map(function (r) {
        var cd = (r.codes && r.codes[0]) || (Array.isArray(r.missed) ? r.missed[0] : r.missed) || '';
        var m = /#\d+:\d+/.exec(String(cd));
        return { time: r.time, name: me.split('|')[0], cls: 'tutoring-' + STUDENT_ID, unit: r.week, section: '', activity: r.activity,
          score: r.score, total: r.total, item: r.week === 'book' && m ? m[0] : '' };
      });
      pointsBox.innerHTML = FairPoints.myCard(rows) + '<details class="fp-how"><summary>⭐ How points work' + (S.lang !== 'en' ? ' · 分数怎么算' : '') + '</summary>' + FairPoints.explain(true) + '</details>';
    }
    show(h('div', { class: 'page-head' }, h('h1', null, E('My results', '我的成绩')),
      h('p', { class: 'muted' }, E('Everything you do: homework, quizzes, games, the Main Book and your study time. Newest on top. Tap a line to see every question with the right answer, why, a picture and an example.',
        '你做的所有练习：作业、小测、游戏、主课本和学习时间。最新的在上面。点一行看每道题的正确答案、原因、图和例子。'))), pointsBox, body);
    try { fillPoints(); } catch (e) { }
    function paint(all) {
      try { fillPoints(); } catch (e) { }
      var revTitles = {}, weeks = {};
      all.forEach(function (x) { weeks[x.w.week] = x.w; });
      (S.student.reviewPapers || []).forEach(function (p) { var w = weeks[p.week], a = w && actById(w, p.id); if (a) revTitles[enText(a.title)] = 1; });
      function findAct(week, aid, title) {
        var w = weeks[week]; if (!w) return null;
        return (aid && actById(w, aid)) || (w.activities || []).filter(function (x) { return enText(x.title) === title; })[0] || null;
      }
      var raw = allResultRows(), lines = [], grp = {};
      /* Main Book: one line per chapter per day (quick questions together, "did you understand" together) */
      raw.forEach(function (r) {
        var day = String(r.time).slice(0, 10), m;
        if (r.week === 'book' && (m = /^Main Book (\S+): quick questions$/.exec(r.activity))) {
          var k = day + '|q|' + m[1];
          if (!grp[k]) { grp[k] = { time: r.time, kind: 'book', title: L('Main Book ' + m[1] + ': quick questions', '主课本 ' + m[1] + '：快问快答'), score: 0, total: 0, href: '#/res/book/' + m[1] + '/' + day }; lines.push(grp[k]); }
          grp[k].score += r.score; grp[k].total += 1; return;
        }
        if (r.week === 'understand' && (m = /^Understood: (\S+) · (.*)$/.exec(r.activity))) {
          var k2 = day + '|u|' + m[1];
          if (!grp[k2]) { grp[k2] = { time: r.time, kind: 'book', title: L('Main Book ' + m[1] + ': did I understand?', '主课本 ' + m[1] + '：听懂了吗？'), score: 0, total: 0, no: [], pages: {}, book: m[1] }; lines.push(grp[k2]); }
          var g2 = grp[k2]; if (g2.pages[m[2]]) return; g2.pages[m[2]] = 1;
          g2.total += 1; g2.score += r.score; if (!r.score) g2.no.push(m[2]); return;
        }
        if (/^⏱ Time on: /.test(String(r.activity))) {
          lines.push({ time: r.time, kind: 'time', title: String(r.activity).replace(/^⏱ Time on: /, ''), secs: r.secs }); return;
        }
        var title = String(r.activity), kind = revTitles[title] ? 'rev' : /^Homework: /.test(title) ? 'hw' : r.week === 'school' ? 'sch' : /^Words sheet/.test(title) ? 'sch' : 'q';
        var line = { time: r.time, kind: kind, title: title.replace(/^Homework: /, '').replace(/^School homework done: /, ''), score: r.score, total: r.total, secs: r.secs };
        var c = codesOf(r);
        if (kind === 'hw') {
          var a = findAct(r.week, c.aid, title.replace(/^Homework: /, ''));
          if (a) { var tries = hwTries(r.week, a), n = -1; tries.forEach(function (t, j) { if (r.id && t.id === r.id) n = j; });
            if (n < 0) tries.forEach(function (t, j) { if (n < 0 && String(t.when) === String(r.time) && t.right === r.score) n = j; });
            if (n >= 0) line.href = tryHref(r.week, a.id, n + 1); }
        }
        if (line.href) { /* found on this device */ }
        else if (c.n) line.href = '#/res/q/' + r.week + '/' + (c.aid || '-') + '/' + encodeURIComponent(r.id || 't:' + r.time);
        else if (r.id && kind !== 'sch' && ((r.wrong && r.wrong.length) || /Q\d+ /.test(String(r.missedText || (r.missed || []).join(', '))))) {
          var fa = findAct(r.week, '', title); if (fa && fa.questions) line.href = '#/res/m/' + r.week + '/' + fa.id + '/' + r.id;
        }
        if (!line.href && kind !== 'sch') {
          var miss = r.wrong ? r.wrong.map(function (x) { return enText(x.q) + ' (' + L('right: ', '正确：') + enText(x.right) + ')'; }).join(' · ') : (r.missed || []).filter(function (x) { return !/^#|^aid:|^Q\d+:|^try \d|^went back/.test(x); }).join(', ') || String(r.missedText || '').replace(/#\d+:\S+ \d+s,? ?|Q\d+:\S+ \d+s,? ?|try \d+,? ?|went back \d+x,? ?|aid:\S+/g, '').replace(/^[\s,]+|[\s,]+$/g, '');
          if (miss) line.miss = miss;
        }
        lines.push(line);
      });
      clear(body);
      if (!lines.length) return add(body, h('div', { class: 'card' }, L('Nothing yet. Do a quiz and it will show here.', '还没有。做一个小测，就会出现在这里。')));
      var kinds = { time: ['⏱', L('Study', '学习')], rev: ['⭐', L('Review', '复习')], hw: ['🏠', L('Homework', '作业')], sch: ['🏫', L('School', '学校')], q: ['📝', L('Quiz', '小测')], book: ['📖', L('Main Book', '主课本')] };
      var byDay = {}, days = [];
      lines.forEach(function (r) { var d = String(r.time).slice(0, 10); if (!byDay[d]) { byDay[d] = []; days.push(d); } byDay[d].push(r); });
      days.forEach(function (d, n) {
        var f = h('details', { class: 'card fold-card res-day' }, h('summary', null, h('span', null, /^\d{4}-\d{2}-\d{2}$/.test(d) ? dayLabel(d) : d), h('span', { class: 'fold-n' }, String(byDay[d].length))),
          byDay[d].map(function (r) {
            var pct = r.total ? Math.round(100 * r.score / r.total) : 0, done = r.kind === 'sch', isTime = r.kind === 'time';
            if (r.book && !(r.no && r.no.length)) r.href = '#/book/' + r.book;
            var detail = r.no && r.no.length ? h('div', { class: 'res-detail hidden small' }, h('div', null, h('b', null, L('Pages where you tapped "No, not yet": ', '你点了“还没懂”的页面：')), r.no.join(' · ')),
                r.book ? h('a', { class: 'btn ghost', href: '#/book/' + r.book, style: 'margin-top:8px' }, '📖 ' + L('Read ' + r.book + ' again', '再读一遍 ' + r.book)) : null)
              : r.miss ? h('div', { class: 'res-detail hidden small' }, h('b', null, L('To practise again: ', '要再练的：')), r.miss) : null;
            var parts = [h('span', { class: 'rl-time' }, String(r.time).slice(11, 16)),
              h('span', { class: 'rl-kind rl-' + r.kind }, kinds[r.kind][0] + ' ' + kinds[r.kind][1]),
              h('span', { class: 'rl-title' }, r.title),
              h('span', { class: 'rl-secs' }, r.secs && !isTime ? fmtTime(r.secs) : ''),
              isTime ? h('span', { class: 'rl-score time', title: studyTime(r.secs) }, '⏱ ' + fmtTime(r.secs)) : done ? h('span', { class: 'rl-score ok' }, '✅') : h('span', { class: 'rl-score ' + (pct >= 80 ? 'ok' : pct >= 50 ? 'mid' : 'low') }, r.score + ' / ' + r.total + (r.href ? ' ›' : ''))];
            var line = r.href ? h('a', { class: 'res-line', href: r.href }, parts)
              : h(detail ? 'button' : 'div', { class: 'res-line', onclick: detail ? function () { detail.classList.toggle('hidden'); } : null }, parts);
            return h('div', { class: 'res-item' }, line, detail);
          }));
        f.open = n < 3; add(body, f);
      });
    }
    allDays().then(function (all) { paint(all); loadRemote(true).then(function () { if (body.isConnected) paint(all); }); }).catch(renderError);
  }
  /* One quiz try (or one day of Main Book quick questions) as a full page: every question, her answer, right or wrong, the right answer, why. */
  function studyTime(secs) {
    secs = Math.round(secs || 0); var m = Math.floor(secs / 60), x = secs % 60;
    return '⏱ ' + (m ? L(m + ' min ' + x + ' s', m + ' 分 ' + x + ' 秒') : L(x + ' s', x + ' 秒'));
  }
  /* 9 Dec 2026 (Lawrence): never bare answers. Every question in a review (right AND wrong) shows the explanation,
     a picture and a worked example. If the question has none of its own, they come from the Main Book page that
     teaches it: the page is found by matching words, only in the chapters that day or quiz is about. */
  var STOP = ' the and for are but not you your this that with from have has was were what which when where who why how its into than then them they there these those can will would should could does did doing done each every all any some one two three four five six seven eight nine ten more most less only same other also just very much many make made use used using page here about after before both between below above over under again because like look need must out per get got say says said show shows shown tell find found give gives true false right wrong answer answers question questions mean means meaning called number numbers word words '.split(' ');
  var STOPS = {}; STOP.forEach(function (x) { if (x) STOPS[x] = 1; });
  function toks(str) {
    var out = {}; String(str || '').toLowerCase().replace(/<[^>]+>/g, ' ').split(/[^a-z0-9²³]+/).forEach(function (t) {
      if (t.length < 3 || STOPS[t] || /^\d+$/.test(t)) return; out[t.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1')] = 1; });
    return out;
  }
  function slideText(sl) {
    var bits = [tx2(sl.title), tx2(sl.remember)];
    (sl.points || []).forEach(function (p) { bits.push(tx2(p)); });
    if (sl.example) { bits.push(tx2(sl.example.explain)); (sl.example.more || []).forEach(function (m) { bits.push(tx2(m)); }); }
    if (sl.quick) bits.push(sl.quick.q, tx2(sl.quick.why));
    return bits.join(' ');
  }
  function tx2(v) { return v == null ? '' : typeof v === 'string' ? v : (v.en || ''); }
  function chapterCodes(b, w, a) {
    var have = {}, out = [];
    (b.chapters || []).forEach(function (c) { if (c.slides && c.slides.length) have[c.code] = c; });
    function addC(c) { if (have[c] && out.indexOf(c) < 0) out.push(c); }
    if (w && a) {
      (w.days || []).forEach(function (d) { if ((d.activities || []).indexOf(a.id) >= 0) (d.book || []).forEach(addC); });
      var txt = [tx2(a.title), tx2(a.intro), tx2(a.subtitle), tx2(a.canNow)].join(' '), m, re = /\b([A-Z]{1,2}\d{1,2})\b/g;
      while ((m = re.exec(txt))) addC(m[1]);
      if (!out.length && a.part) (b.chapters || []).forEach(function (c) { if (c.part === a.part) addC(c.code); });
    }
    return out;
  }
  function findRef(b, codes, q) {
    var cands = [];
    codes.forEach(function (code) { var ch = (b.chapters || []).filter(function (c) { return c.code === code; })[0];
      (ch && ch.slides || []).forEach(function (sl, i) { cands.push({ ch: ch, i: i, sl: sl, t: toks(slideText(sl)) }); }); });
    if (!cands.length) return null;
    var df = {}; cands.forEach(function (c) { Object.keys(c.t).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
    var qa = toks(q.q), qb = toks((q.options ? q.options[q.answer] : '') + ' ' + tx2(q.why)), best = null, bs = 0;
    cands.forEach(function (c) {
      var sc = 0;
      Object.keys(c.t).forEach(function (k) { var w = Math.log(1 + cands.length / df[k]); if (qa[k]) sc += 2 * w; if (qb[k]) sc += w; });
      if (c.sl.quick && c.sl.quick.q === q.q) sc += 100;
      if (sc > bs) { bs = sc; best = c; }
    });
    best = bs >= 2.5 ? best : null; if (best) best.score = bs;
    return best;
  }
  function bestRef(b, codes, q) {
    var r = codes.length ? findRef(b, codes, q) : null;
    if (r && r.score >= 5) return r;
    /* weak match in that day's chapters: look through the whole book, but only take a clear match */
    var all = (b.chapters || []).filter(function (c) { return c.slides && c.slides.length; }).map(function (c) { return c.code; });
    var r2 = findRef(b, all, q);
    return r2 && r2.score >= 8 && (!r || r2.score > r.score * 1.5) ? r2 : r;
  }
  function addRefs(items, w, a) {
    return loadBook().then(function (b) {
      var codes = chapterCodes(b, w, a);
      items.forEach(function (it) {
        if (it.ref) return;
        var src = it.q && it.q.source;
        if (src && src.chapter && Number.isInteger(src.page)) {
          var ch = (b.chapters || []).filter(function (c) { return c.code === src.chapter; })[0];
          var sl = ch && ch.slides && ch.slides[src.page - 1];
          if (sl) { it.ref = { ch: ch, i: src.page - 1, sl: sl }; return; }
        }
        it.ref = bestRef(b, codes, it.q);
      });
      return items;
    }).catch(function () { return items; });
  }
  function learnBox(q, ref) {
    var sl = ref && ref.i >= 0 ? ref.sl : null;
    var pic = q.img ? null : sl && sl.img ? slideImg(sl.img, !q.example && sl.example && sl.example.img)
      : sl && sl.visual && sl.visual.type !== 'explorer' && VIS[sl.visual.type] ? h('div', { class: 'vis' }, VIS[sl.visual.type](sl.visual)) : null;
    var ex = q.example ? null : sl ? slideExample(sl.example, !!(pic && sl.img)) : null;
    var rem = sl && sl.remember ? h('div', { class: 'box hint' }, h('b', null, '⭐ ' + L('Remember: ', '记住：')), bi(sl.remember, true)) : null;
    var link = ref && ref.ch ? h('a', { class: 'btn ghost rv-read noprint', href: '#/book/' + ref.ch.code },
      '📖 ' + (sl ? L('Read it again: ' + ref.ch.code + ' page ' + (ref.i + 1) + ' (' + tx2(sl.title).replace(/\s+[一-鿿].*$/, '') + ')', '再读一遍：' + ref.ch.code + ' 第 ' + (ref.i + 1) + ' 页') : L('Read it again: ' + ref.ch.code + ' ' + tx2(ref.ch.title), '再读一遍：' + ref.ch.code))) : null;
    if (!pic && !ex && !rem && !link) return null;
    return h('div', { class: 'rv-learn' },
      h('div', { class: 'rv-learn-head' }, '📚 ' + L('Learn it with a picture and an example', '用图和例子来学')),
      pic, rem, ex, link);
  }
  /* One try (or one day of Main Book quick questions) as a full page: every question, her answer, right or wrong, the right answer, why, picture, example. */
  function answerCards(items) {
    return items.map(function (it, i) {
      var q = it.q, pick = it.pick, ok = pick === q.answer, unknown = pick === undefined, typedOwn = pick != null && pick < 0;
      var mineTxt = pick == null ? null : typedOwn ? (it.typed || null) : q.options[pick], rightTxt = q.options[q.answer];
      return h('div', { class: 'card rv-q ' + (ok ? 'ok' : 'bad') },
        h('div', { class: 'rv-qhead' }, h('span', { class: 'wn' }, String(it.n || i + 1)),
          h('span', { class: 'rv-mark' }, ok ? '✅ ' + L('Right', '对') : unknown ? '❌ ' + L('You got this wrong', '这题你做错了') : pick == null ? '⚪ ' + L('No answer', '没有作答') : '❌ ' + L('Wrong', '错')),
          it.secs != null && it.secs !== '' ? h('small', { class: 'muted' }, '⏱️ ' + fmtTime(it.secs)) : null, it.label ? h('small', { class: 'muted' }, it.label) : null),
        q.context ? h('div', { class: 'box teach' }, rich(q.context)) : null, q.clue ? clueFig(q.clue) : null,
        h('div', { class: 'rv-qtext' }, QT(q)),
        h('div', { class: 'rv-sum' },
          !ok && !unknown ? h('div', { class: 'rv-sum-row bad' }, h('b', null, L('Your answer: ', '你的答案：')), typedOwn ? (mineTxt == null ? E('(you typed an answer that is not one of the choices)', '（你输入的答案不是任何一个选项）') : h('span', null, '✏️ \u201c' + mineTxt + '\u201d')) : mineTxt == null ? E('(no answer)', '（没有作答）') : OT(q, mineTxt)) : null,
          h('div', { class: 'rv-sum-row good' }, h('b', null, ok ? L('Your answer (right!): ', '你的答案（对了！）：') : L('Right answer: ', '正确答案：')), OT(q, rightTxt))),
        h('ul', { class: 'rv-opts' }, q.options.map(function (o, j) {
          var mine = pick === j, right = j === q.answer, cls = mine && right ? 'mine right' : mine ? 'mine wrong' : right ? 'right' : '';
          var tag = mine && right ? '✅ ' + L('Your answer. Right!', '你的答案，答对了！') : mine ? '❌ ' + L('Your answer. This is wrong.', '你的答案，这是错的。') : right ? '✅ ' + L('Right answer', '正确答案') : null;
          return h('li', { class: cls }, h('span', { class: 'rv-letter' }, String.fromCharCode(65 + j)), h('span', { class: 'rv-otext' }, OT(q, o)), tag ? h('span', { class: 'rv-tag' }, tag) : null);
        })),
        whyBox(q, pick == null ? null : typedOwn ? (mineTxt || '?') : q.options[pick]),
        learnBox(q, it.ref));
    });
  }
  function renderRes(parts) {
    S.nav = 'results'; setNav('results');
    show(backLink('#/results'), h('p', { class: 'muted' }, '…'));
    var head = function (kindEn, kindZh, title, when, right, total, secs) {
      return h('div', { class: 'card rv-head' }, h('div', { class: 'plan-kind' }, E(kindEn, kindZh)), h('h1', null, title),
        h('div', { class: 'rv-facts' }, h('span', null, '🕒 ' + niceWhen(when)), secs ? h('span', null, '⏱️ ' + L('Time taken: ', '用时：') + fmtTime(secs)) : null),
        h('div', { class: 'rv-score' }, h('b', { class: 'bigscore' }, right + ' / ' + total), h('span', null, '✅ ' + right + ' ' + L('right', '对') + '   ❌ ' + (total - right) + ' ' + L('wrong', '错'))),
        h('div', { class: 'row noprint' }, h('button', { class: 'btn ghost', onclick: function () { window.print(); } }, '🖨️ ' + L('Save as PDF', '存为 PDF'))));
    };
    loadRemote(false).then(function () {
      var rows = allResultRows();
      if (parts[1] === 'book') {
        var code = parts[2], day = parts[3];
        return loadBook().then(function (b) {
          var ch = (b.chapters || []).filter(function (c) { return c.code === code; })[0]; if (!ch) return renderError();
          var first = {}, items = [], when = '';
          rows.slice().reverse().forEach(function (r) {
            if (r.week !== 'book' || r.activity !== 'Main Book ' + code + ': quick questions' || String(r.time).slice(0, 10) !== day) return;
            var c = codesOf(r); Object.keys(c.ans).forEach(function (k) { if (!(k in first)) { first[k] = c.ans[k]; when = when || r.time; } });
          });
          Object.keys(first).sort(function (x, y) { return x - y; }).forEach(function (k) { var sl = ch.slides[+k]; if (sl && sl.quick) items.push({ q: sl.quick, pick: first[k], label: L('Page ', '第 ') + (+k + 1) + L('', ' 页') + ': ' + tx(sl.title), ref: { ch: ch, i: +k, sl: sl } }); });
          var right = items.filter(function (it) { return it.pick === it.q.answer; }).length;
          show(h('div', { class: 'noprint' }, backLink('#/results')), head('Main Book: quick questions (first answer)', '主课本：快问快答（第一次的答案）', code + ' · ' + tx(ch.title), when, right, items.length, 0), answerCards(items));
        });
      }
      var week = parts[2], aid = parts[3], rid = parts[4];
      rid = decodeURIComponent(rid || '');
      var r = rows.filter(function (x) { return x.id ? x.id === rid : 't:' + x.time === rid && codesOf(x).n; })[0]; if (!r) return renderError();
      if (parts[1] === 'm') return loadWeek(week).then(function (w) {
        var a = actById(w, aid); if (!a || !a.questions) return renderError();
        var items = [];
        if (r.wrong && r.wrong.length) r.wrong.forEach(function (x) { var q = a.questions.filter(function (y) { return enText(y.q) === enText(x.q); })[0]; if (q) { var oi = x.your == null ? null : q.options.indexOf(x.your); items.push({ q: q, pick: oi, typed: oi === -1 && x.your !== '?' ? x.your : undefined }); } });
        else String(r.missedText || (r.missed || []).join(', ')).split(/,? (?=Q\d+ )/).forEach(function (bit) {
          var m = /^Q\d+ (.+)$/.exec(bit.trim()); if (!m) return;
          var start = m[1].replace(/\.\.\.$/, '').trim().slice(0, 30);
          var q = a.questions.filter(function (y) { return String(y.q).indexOf(start) === 0; })[0]; if (q && items.every(function (it) { return it.q !== q; })) items.push({ q: q, pick: undefined });
        });
        var attemptBank = a.priorQuestionCount ? questionsForAttempt(a, { total: r.total }) : a.questions;
        var allQ = +r.total === attemptBank.length;
        if (allQ) items = attemptBank.map(function (q) { var m = items.filter(function (it) { return it.q === q; })[0]; return m || { q: q, pick: q.answer }; });
        return addRefs(items, w, a).then(function () { show(h('div', { class: 'noprint' }, backLink('#/results')), head('Quiz review', '小测讲评', a.dayQuiz ? dayQuizName(a) : tx(a.title), r.time, r.score, r.total, r.secs),
          h('div', { class: 'box hint' }, allQ ? E('Every question from this try: the ones you got right (well done!) and the ones to fix, each with why. (The website started saving every answer on 7 December at 7 pm, so for wrong ones your own choice was not saved.)',
            '这次的每一道题：做对的（真棒！）和要改的，每题都有原因。（网站从 12 月 7 日晚上 7 点开始保存每个答案，所以做错的题没有保存你选的答案。）')
            : E('These are the ' + items.length + ' questions you got wrong, with the right answer and why. (The website started saving every answer on 7 December at 7 pm, so the questions you got right in this try were not saved.)',
            '这是你做错的 ' + items.length + ' 道题，有正确答案和原因。（网站从 12 月 7 日晚上 7 点开始保存每个答案，所以这次做对的题没有保存。）')),
          answerCards(items),
          h('div', { class: 'row noprint' }, h('a', { class: 'btn', href: '#/w/' + week + '/' + a.id }, '🔁 ' + L('Try again', '再做一次')))); });
      });
      return loadWeek(week).then(function (w) {
        var c = codesOf(r), a = actById(w, aid !== '-' ? aid : c.aid) || (w.activities || []).filter(function (x) { return enText(x.title) === r.activity; })[0];
        if (!a || !a.questions) return renderError();
        var items = Object.keys(c.ans).sort(function (x, y) { return x - y; }).map(function (k) { return { q: a.questions[+k], pick: c.ans[k], secs: c.time[k], n: +k + 1 }; }).filter(function (it) { return it.q; });
        var nWrong = items.filter(function (it) { return it.pick !== it.q.answer; }).length;
        return addRefs(items, w, a).then(function () { show(h('div', { class: 'noprint' }, backLink('#/results')), head('Quiz review', '小测讲评', a.dayQuiz ? dayQuizName(a) : tx(a.title), r.time, r.score, r.total, r.secs),
          h('div', { class: 'box hint' }, E('Every question from this try, the right ones and the wrong ones. Each one has the explanation, a picture and an example.' + (nWrong ? ' Start with the red ones.' : ''),
            '这次的每一道题，做对的和做错的都在这里。每题都有讲解、图和例子。' + (nWrong ? '先看红色的题。' : ''))),
          answerCards(items),
          h('div', { class: 'row noprint' }, h('a', { class: 'btn', href: '#/w/' + week + '/' + a.id }, '🔁 ' + L('Try again', '再做一次')))); });
      });
    }).catch(renderError);
  }

  /* ---------------- More practice ---------------- */
  /* 10 Dec 2026 redesign (Lawrence: "make it pretty and nice for Daisy"): a friendly hero, three big favourite buttons,
     then every extra activity from all weeks sorted into colourful subject boxes (no week lists). Each box shows 4 at first. */
  var MP_KIND = { spelling: ['🔤', 'Spell it', '拼写'], wordweek: ['🔤', 'Words', '单词'], flashcards: ['🃏', 'Cards', '卡片'], match: ['🧩', 'Game', '游戏'],
    quiz: ['⚡', 'Quiz', '测验'], reading: ['📖', 'Story', '故事'], guided: ['🪜', 'Step by step', '一步一步'], fillblank: ['✏️', 'Fill in', '填空'], sentences: ['⌨️', 'Type it', '打字'] };
  var MP_CATS = [
    ['words', '🔤', 'Spelling and words', '拼写和单词', '#f1eaff', '#7b3fe4'],
    ['typing', '⌨️', 'Type sentences', '打字练句子', '#e8f6ff', '#1d7fc4'],
    ['reading', '📖', 'Reading stories', '阅读故事', '#fff4e5', '#d97a00'],
    ['grammar', '✍️', 'Grammar', '语法', '#ffeef6', '#d63aa6'],
    ['maths', '🔢', 'Maths', '数学', '#e9f9ef', '#1f9d55'],
    ['science', '🔭', 'Science and Social Studies', '科学和社会', '#eef1ff', '#4555c9']];
  function mpCat(a) {
    var t = (a.title && a.title.en) || '';
    if (a.type === 'sentences') return 'typing';
    if (a.type === 'reading') return 'reading';
    if (a.type === 'spelling' || a.type === 'wordweek') return 'words';
    if (a.type === 'guided' || /Fraction|Chapter 4|Maths|Mixed|Unit|Multiply|Divide/.test(t)) return 'maths';
    if (/^(sci|ss)-/.test(a.id) || /Science|Social/.test(t)) return 'science';
    if (/Grammar|Run-on|Context|Story Parts|Conjunction|Fill in|Point of View|Fix the/.test(t)) return 'grammar';
    return 'words';
  }
  /* Tile (10 Dec 2026 polish): soft white card, tinted icon bubble, English title bold with Chinese underneath, small type pill. */
  function mpClean(t, zh) {
    var r = zh ? String(t || '').replace(/^[^：:]{1,8}[：:]\s*/, '') : String(t || '').replace(/^(Flashcards|Spelling|Reading|Grammar|Match Game|Match|Quiz|Science Words|Social Studies|Maths|Typing)\s*:\s*/i, '');
    return r.length > 2 ? r : t;
  }
  function mpTile(w, a, col, tint) {
    var k = MP_KIND[a.type] || ['⭐', 'Practice', '练习'], t = a.title || {};
    return h('a', { class: 'mp-tile', href: '#/w/' + w + '/' + a.id, style: '--mp:' + col + ';--mpt:' + tint },
      h('span', { class: 'mp-ico', 'aria-hidden': 'true' }, a.icon || k[0]),
      h('span', { class: 'mp-txt' },
        h('span', { class: 'mp-name' }, mpClean(t.en || tx(t))),
        t.zh && dual() ? h('span', { class: 'mp-zh' }, mpClean(t.zh, true)) : null,
        h('span', { class: 'mp-chip' }, k[1] + ' · ' + k[2])),
      h('span', { class: 'mp-go', 'aria-hidden': 'true' }, '›'));
  }
  function mpFav(href, ico, en, zh, col, tint) {
    return h('a', { class: 'mp-fav', href: href, style: '--mp:' + col + ';--mpt:' + tint },
      h('span', { class: 'mp-fico', 'aria-hidden': 'true' }, ico),
      h('span', { class: 'mp-txt' }, h('span', { class: 'mp-name' }, en), h('span', { class: 'mp-zh' }, zh)),
      h('span', { class: 'mp-go', 'aria-hidden': 'true' }, '›'));
  }
  function renderPractice() {
    var ids = weekIds();
    var cats = h('div', { class: 'mp-cats' }, h('p', { class: 'muted' }, '…'));
    var pills = h('div', { class: 'mp-pills' });
    var typingLink = mpFav('#/practice', '⌨️', 'Type sentences', '打字练句子', '#1d7fc4', '#e3f2fd');
    show(h('div', { class: 'mp-hero' },
        h('div', { class: 'mp-hero-ico', 'aria-hidden': 'true' }, '🎮'),
        h('div', null, h('h1', null, 'Pick a game, ' + S.student.name + '!'),
          h('p', { class: 'mp-hero-zh' }, '选一个游戏吧，' + S.student.name + '！'),
          h('p', null, 'Extra practice for fun. It is not homework, so play as much as you like.'),
          h('p', { class: 'mp-hero-zh' }, '好玩的额外练习，不是作业，想玩多少都可以。'))),
      h('h2', { class: 'mp-label' }, '⭐ Favourites', h('small', null, '最常用')),
      h('div', { class: 'mp-favs' },
        mpFav('arcade.html', '🎮', 'Game Arcade: play with Roy or on your own', '游戏厅：和 Roy 一起玩，或自己玩', '#e8590c', '#fff1e6'),
        mpFav('#/tables', '✖️', 'Times tables', '乘法表', '#7b3fe4', '#f1eaff'),
        mpFav('#/bank/spelling', '🔤', 'All my spelling words', '我所有的拼写单词', '#d63aa6', '#ffe9f5'),
        typingLink),
      h('h2', { class: 'mp-label' }, '🗂️ Choose a subject', h('small', null, '选一个科目')),
      pills, cats);
    Promise.all(ids.map(function (id) { return loadWeek(id).catch(function () { return null; }); })).then(function (weeks) {
      var seen = {}, groups = {};
      weeks.forEach(function (w) {
        if (!w) return;
        (w.activities || []).forEach(function (a) {
          if (a.type === 'hwquiz' || a.type === 'lesson' || a.type === 'keypoints' || seen[a.id]) return;
          seen[a.id] = 1; var c = mpCat(a); (groups[c] = groups[c] || []).push([w.week, a]);
        });
      });
      var typ = (groups.typing || [])[0]; if (typ) typingLink.setAttribute('href', '#/w/' + typ[0] + '/' + typ[1].id);
      clear(cats);
      MP_CATS.forEach(function (c) {
        var list = groups[c[0]]; if (!list || !list.length || c[0] === 'typing') return;
        var grid = h('div', { class: 'mp-grid' }), more = null;
        list.forEach(function (x, i) { var t = mpTile(x[0], x[1], c[5], c[4]); if (i >= 4) t.classList.add('hidden'); grid.appendChild(t); });
        if (list.length > 4) more = h('button', { class: 'mp-more', style: 'color:' + c[5] + ';border-color:' + c[5], onclick: function () {
          [].forEach.call(grid.querySelectorAll('.mp-tile.hidden'), function (t) { t.classList.remove('hidden'); }); more.remove(); } },
          'Show all ' + list.length + ' · 显示全部 ' + list.length + ' 个');
        var sec = h('section', { class: 'mp-cat', style: '--mp:' + c[5] + ';--mpt:' + c[4] },
          h('div', { class: 'mp-cat-head' }, h('span', { class: 'mp-cico', 'aria-hidden': 'true' }, c[1]),
            h('span', { class: 'mp-txt' }, h('span', { class: 'mp-cat-name' }, c[2]), h('span', { class: 'mp-zh' }, c[3])),
            h('span', { class: 'mp-count' }, String(list.length))), grid, more);
        cats.appendChild(sec);
        pills.appendChild(h('button', { class: 'mp-pill', style: '--mp:' + c[5] + ';--mpt:' + c[4], onclick: function () { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
          h('span', { 'aria-hidden': 'true' }, c[1]), h('span', null, c[2])));
      });
    });
  }

  /* ---------------- home (old, kept for reference) ---------------- */
  function weekBlock(w) {
    var tiles = h('div', { class: 'tiles' });
    var inside = placedIds(w);
    (w.activities || []).filter(function (a) { return !inside[a.id]; }).forEach(function (a) {
      var icon = a.icon || ICONS[a.type] || '⭐';
      tiles.appendChild(h('a', { class: 'tile', href: '#/w/' + w.week + '/' + a.id },
        h('span', { class: 'ico', 'aria-hidden': 'true' }, icon), h('span', null, tx(a.title)),
        a.subtitle ? h('span', { class: 'sub' }, tx(a.subtitle)) : null));
    });
    return h('div', null,
      h('div', { class: 'card week-head' },
        h('h2', null, tx(w.title)),
        h('p', { class: 'muted' }, weekLabel(w.week)),
        w.message ? h('div', { class: 'box teach' }, bi(w.message)) : null),
      featureButtons(w),
      tiles.childNodes.length && featureButtons(w) ? h('h3', { class: 'section-title' }, '➕ ' + L('Optional extra practice (not homework)', '自选练习（不是作业）')) : null,
      tiles);
  }
  function renderHome() {
    var ids = weekIds();
    var thisWeek = h('section', null, h('h2', { class: 'section-title' }, '⭐ ' + T('thisWeek')));
    var past = h('section', null);
    if (!ids.length) thisWeek.appendChild(h('div', { class: 'card empty' }, T('noWeek')));
    else {
      var holder = h('div', null, h('p', { class: 'muted' }, '…'));
      thisWeek.appendChild(holder);
      loadWeek(ids[0]).then(function (w) { clear(holder); holder.appendChild(weekBlock(w)); }).catch(function () { clear(holder); holder.appendChild(h('p', null, T('loadError'))); });
      if (ids.length > 1) {
        past.appendChild(h('h2', { class: 'section-title' }, '📚 ' + T('past')));
        ids.slice(1).forEach(function (id) {
          var link = h('a', { class: 'list-link', href: '#/w/' + id }, h('span', null, weekLabel(id)), h('span', null, '→'));
          past.appendChild(link);
          loadWeek(id).then(function (w) { link.firstChild.textContent = weekLabel(id) + ': ' + tx(w.title); }).catch(function () {});
        });
      }
    }
    var anytime = h('section', null,
      h('h2', { class: 'section-title' }, '🏃 ' + T('anytime')),
      h('div', { class: 'tiles' },
        h('a', { class: 'tile', href: '#/tables' }, h('span', { class: 'ico' }, '✖️'), h('span', null, T('tables'))),
        h('a', { class: 'tile', href: '#/bank/spelling' }, h('span', { class: 'ico' }, '🔤'), h('span', null, T('spellingBank'))),
        h('a', { class: 'tile', href: '#/bank/cards' }, h('span', { class: 'ico' }, '🃏'), h('span', null, T('cardsBank'))),
        S.student.homeworkLog ? h('a', { class: 'tile', href: '#/log' }, h('span', { class: 'ico' }, '📒'), h('span', null, T('hwLog'))) : null));
    var bookBtn = S.student.mainBook ? h('a', { class: 'feature book', href: '#/book' }, h('span', { class: 'fico' }, '📖'),
      h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, L('Main Book', '主课本')), h('span', { class: 'fsub' }, L('Learn every key word, step by step', '一步一步学会每个关键词')))) : null;
    var schoolBtn = S.student.schoolHomework ? h('a', { class: 'feature school', href: '#/school' }, h('span', { class: 'fico' }, '🏫'),
      h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, L('School Homework', '学校作业')), h('span', { class: 'fsub' }, L('Learn it together, then copy onto paper', '一起学，再抄到作业纸上')))) : null;
    /* Separate books per subject: one big book button per subject, no extra subject row. */
    if (S.student.mainBook && splitBooks()) bookBtn = splitBooks().map(function (sb) {
      return h('a', { class: 'feature book', href: '#/book/' + sb.id }, h('span', { class: 'fico' }, sb.icon || '📖'),
        h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, tx(sb.book)), h('span', { class: 'fsub' }, L('Pages, then a check quiz', '先读页面，再做检查小测'))));
    });
    /* Students with "subjects" in student.json get one big button per subject first. */
    var subjects = S.student.subjects && !splitBooks() ? h('div', { class: 'subject-row' }, S.student.subjects.map(function (sb) {
      return h('a', { class: 'feature subject', href: '#/subject/' + sb.id }, h('span', { class: 'fico' }, sb.icon || '📚'),
        h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, tx(sb.title)), sb.sub ? h('span', { class: 'fsub' }, tx(sb.sub)) : null));
    })) : null;
    var libBtn = S.student.library ? h('a', { class: 'feature library', href: '#/library' }, h('span', { class: 'fico' }, '📚'),
      h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, L('Library', '资料库')), h('span', { class: 'fsub' }, L('Download or print every file, any time', '随时下载或打印所有资料')))) : null;
    show(todayCard(), subjects, h('div', { class: 'feature-row' }, bookBtn, schoolBtn, libBtn), thisWeek, anytime, past);
  }

  function renderWeek(w) { show(backLink(), weekBlock(w)); }

  function dayQuizName(a) {
    var daily = /^Day quiz/.test((a.title && a.title.en) || '');
    if (a.displayTitle) return tx(a.displayTitle);
    return L(daily ? 'Day quiz' : 'Class quiz', daily ? '今日小测' : '课堂小测');
  }
  function dayQuizIntro(a, count) {
    var n = a.priorNewQs != null && count === a.priorQuestionCount ? a.priorNewQs : Math.max(0, (a.newQs || 0) - ((a.questions || []).length - count));
    return { en: 'Questions from the modules you studied today' + (n ? ', plus ' + n + ' new question' + (n === 1 ? '' : 's') : '') + '. Answer on your own first. The ones you get wrong come back at the end.',
      zh: '今天学过的单元的题目' + (n ? '，再加 ' + n + ' 道新题' : '') + '。先自己作答。做错的题最后会再出现。' };
  }
  function activityHeader(a, backHref, fromMidterm) {
    var label = a.dayQuiz ? dayQuizName(a) : tx(a.title);
    return [fromMidterm ? h('a', { class: 'back', href: backHref }, E('← Back to Today', '返回今天')) : backLink(backHref), h('h1', null, (a.icon || ICONS[a.type] || '') + ' ' + label),
      a.intro && !a.dayQuiz ? h('div', { class: 'box teach' }, bi(a.intro)) : null];
  }
  function renderActivity(w, id, fromMidterm) {
    var a = (w.activities || []).filter(function (x) { return x.id === id; })[0];
    if (!a) return renderError();
    var ctx = { week: w.week, name: tx(a.title), en: (typeof a.title === 'string' ? a.title : a.title.en), back: fromMidterm ? '#/' : placedIds(w)[a.id] || '#/' };
    var area = h('div');
    show(activityHeader(a, ctx.back, fromMidterm), area);
    var fn = ACT[a.type];
    if (!fn) return area.appendChild(h('p', null, 'Unknown activity.'));
    fn(a, ctx, area);
  }


  /* ================= MATHS MIDTERM (Issie, Grade 6, GO MATH! Vol 2 Ch 7 to 9) =================
     Data: data/<student>/midterm-maths.json (built and answer-checked by a script). Progress: this device only
     (localStorage key 'mm'), plus a copy of each finished practice / exit / diagnostic in the score sheet. */
  var MM = null;
  function mmLoad() { return MM ? Promise.resolve(MM) : getJSON(DATA + S.student.mathsMidterm + '.json').then(function (d) { MM = d; return d; }); }
  function mmStore() { var v = lsGet(key('mm'), null); return v && v.ans ? v : { ans: [], diag: null }; }
  function mmSave(v) { lsSet(key('mm'), v); }
  function mmLog(tid, qid, ok, hint, mode) { var v = mmStore(); v.ans.push({ t: tid, q: qid, ok: ok, h: !!hint, m: mode, ts: localTime() }); v.ans = v.ans.slice(-3000); mmSave(v); }
  function mmTopic(id) { return MM.topics.filter(function (t) { return t.id === id; })[0]; }
  function mmQ(qid) { for (var i = 0; i < MM.topics.length; i++) { var q = MM.topics[i].bank.filter(function (x) { return x.id === qid; })[0]; if (q) return { t: MM.topics[i], q: q }; } return null; }
  /* mastery: at least needCorrect of the last ofLast INDEPENDENT (no hint) answers correct */
  function mmState(tid) {
    var cfg = MM.mastery || { needCorrect: 3, ofLast: 4 };
    var all = mmStore().ans.filter(function (a) { return a.t === tid; });
    var ind = all.filter(function (a) { return !a.h; }), last = ind.slice(-cfg.ofLast), right = last.filter(function (a) { return a.ok; }).length;
    var st = !all.length ? 'new' : (last.length >= cfg.ofLast && right >= cfg.needCorrect ? 'mastered' : 'learning');
    return { st: st, n: all.length, ind: ind.length, indOk: ind.filter(function (a) { return a.ok; }).length, hinted: all.length - ind.length, lastRight: right, lastN: last.length };
  }
  function mmChip(tid) {
    var s = mmState(tid);
    return h('span', { class: 'mm-chip ' + s.st }, s.st === 'mastered' ? '✅ ' + L('Mastered', '已掌握') : s.st === 'learning' ? '🟡 ' + L('Learning', '学习中') + ' ' + s.lastRight + '/' + (MM.mastery || {}).ofLast : '⚪ ' + L('Not started', '未开始'));
  }
  /* number line and coordinate grid pictures for questions */
  function mmFig(f) {
    if (!f) return null;
    var NS = 'http://www.w3.org/2000/svg';
    function el(tag, at, txt) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; }
    var svg;
    if (f.type === 'numline') {
      svg = el('svg', { viewBox: '0 0 520 90', class: 'mm-fig', role: 'img', 'aria-label': 'number line' });
      var n = f.max - f.min, X = function (v) { return 30 + (v - f.min) * 460 / n; };
      svg.appendChild(el('line', { x1: 15, y1: 45, x2: 505, y2: 45, stroke: '#1f2a44', 'stroke-width': 2 }));
      for (var v = f.min; v <= f.max; v++) { svg.appendChild(el('line', { x1: X(v), y1: 38, x2: X(v), y2: 52, stroke: '#1f2a44', 'stroke-width': 2 })); svg.appendChild(el('text', { x: X(v), y: 75, 'text-anchor': 'middle', 'font-size': 15, fill: '#1f2a44' }, v < 0 ? '−' + (-v) : String(v))); }
      var x0 = X(f.at), x1 = f.dir === 'right' ? 505 : 15;
      svg.appendChild(el('line', { x1: x0, y1: 45, x2: x1, y2: 45, stroke: '#2d6cdf', 'stroke-width': 7, 'stroke-linecap': 'round' }));
      svg.appendChild(el('circle', { cx: x0, cy: 45, r: 9, fill: f.closed ? '#2d6cdf' : '#fff', stroke: '#2d6cdf', 'stroke-width': 3 }));
    } else if (f.type === 'grid') {
      var m = f.max || 8, u = 34, o = 40;
      svg = el('svg', { viewBox: '0 0 ' + (o + m * u + 20) + ' ' + (o + m * u + 20), class: 'mm-fig grid', role: 'img', 'aria-label': 'coordinate grid' });
      for (var i = 0; i <= m; i++) {
        svg.appendChild(el('line', { x1: o + i * u, y1: 10, x2: o + i * u, y2: 10 + m * u, stroke: '#d5d9e6' }));
        svg.appendChild(el('line', { x1: o, y1: 10 + i * u, x2: o + m * u, y2: 10 + i * u, stroke: '#d5d9e6' }));
        svg.appendChild(el('text', { x: o + i * u, y: 30 + m * u, 'text-anchor': 'middle', 'font-size': 13 }, String(i)));
        svg.appendChild(el('text', { x: o - 12, y: 14 + (m - i) * u, 'text-anchor': 'end', 'font-size': 13 }, String(i)));
      }
      svg.appendChild(el('line', { x1: o, y1: 10 + m * u, x2: o + m * u, y2: 10 + m * u, stroke: '#1f2a44', 'stroke-width': 2 }));
      svg.appendChild(el('line', { x1: o, y1: 10, x2: o, y2: 10 + m * u, stroke: '#1f2a44', 'stroke-width': 2 }));
      (f.points || []).forEach(function (p) {
        svg.appendChild(el('circle', { cx: o + p.x * u, cy: 10 + (m - p.y) * u, r: 6, fill: '#d23a5a' }));
        svg.appendChild(el('text', { x: o + p.x * u + 9, y: 10 + (m - p.y) * u - 8, 'font-size': 16, 'font-weight': 700, fill: '#d23a5a' }, p.label));
      });
    }
    return h('div', { class: 'mm-figbox' }, svg);
  }
  /* one question: options in a fresh order each time, optional graduated hints, colours and reasons only AFTER answering */
  function mmAsk(q, opt, done) {
    opt = opt || {};
    var order = shuffle(q.options.map(function (_, k) { return k; })), hintsUsed = 0, answered = false, fb = h('div');
    var hints = opt.hints || q.hints || [], hintBox = h('div');
    var btns = order.map(function (k, n) {
      return h('button', { class: 'ansbtn c' + (n % 4), onclick: function () {
        if (answered) return; answered = true;
        var ok = k === q.answer;
        allColour(btns, ok);
        if (hintBtn) hintBtn.disabled = true;
        add(fb, h('div', { class: 'box ' + (ok ? 'ans pop' : 'bad') }, h('div', { class: ok ? 'praise' : 'oops' }, ok ? '✅ ' + praise() : '❌ ' + T('notQuite')),
          !ok ? h('div', { class: 'q-text' }, '✅ ', OT(q, q.options[q.answer])) : null, whyBox(q, q.options[k], 'why-box')));
        if (done) done(ok, hintsUsed > 0, fb);
      } }, h('span', { class: 'shape' }, SHAPES[n % 4]), h('span', null, OT(q, q.options[k])));
    });
    var hintBtn = hints.length ? h('button', { class: 'btn ghost', onclick: function () {
      if (hintsUsed >= hints.length) return;
      add(hintBox, h('div', { class: 'box hint' }, h('b', null, '💡 ' + L('Hint ', '提示 ') + (hintsUsed + 1) + ': '), bi(hints[hintsUsed], true)));
      hintsUsed++; if (hintsUsed >= hints.length) hintBtn.disabled = true;
    } }, '💡 ' + L('Hint', '提示')) : null;
    return h('div', { class: 'mm-q' }, h('div', { class: 'box q' }, QT(q)), mmFig(q.fig), hintBtn ? h('div', { class: 'row' }, hintBtn) : null, hintBox,
      h('div', { class: 'answers two' }, btns), fb);
  }
  /* a run of questions with Next; at the end calls finish(results) */
  function mmRun(area, list, mode, finish, title) {
    var i = 0, res = [];
    function one() {
      clear(area);
      var it = list[i];
      var nextBtn = h('button', { class: 'btn big', disabled: true, onclick: function () { i++; if (i < list.length) one(); else finish(res); } }, i < list.length - 1 ? T('next') : '🏁 ' + L('Finish', '完成'));
      add(area, h('div', { class: 'card' }, h('div', { class: 'stats' }, (title ? title + '   ' : '') + (i + 1) + ' / ' + list.length + '   ✅ ' + res.filter(function (r) { return r.ok; }).length,
        it.t ? h('span', { class: 'small muted' }, '   ' + it.t.lesson + ' ' + it.t.school) : null),
        mmAsk(it.q, { hints: mode === 'practice' ? it.hints : [] }, function (ok, hinted) {
          res.push({ t: it.t, q: it.q, ok: ok, h: hinted }); mmLog(it.t.id, it.q.id, ok, hinted, mode); nextBtn.disabled = false; nextBtn.focus();
        }), h('div', { class: 'row center' }, nextBtn)));
      window.scrollTo(0, 0);
    }
    one();
  }
  function mmResultTable(res) {
    return h('div', { class: 'card list' }, res.map(function (r) {
      return h('a', { class: 'day-row', href: '#/mm/t/' + r.t.id }, h('span', null, r.ok ? '✅' : '❌'), h('span', null, ' ' + r.t.lesson + ' ' + r.t.school), h('span', { class: 'small muted' }, r.h ? '  (' + L('with hint', '用了提示') + ')' : ''));
    }));
  }
  function mmBack() { return MMT ? null : h('a', { class: 'back', href: '#/mm' }, '← ' + L('Maths Midterm', '数学期中')); }
  var MMT = null; /* when set, pages render inside a day activity instead of the whole screen */
  function mmShow() { var a = [].slice.call(arguments); if (MMT) { clear(MMT); add(MMT, a); } else show.apply(null, a); }
  /* ----- home ----- */
  function renderMM(parts) {
    show(h('p', { class: 'muted' }, '…'));
    mmLoad().then(function () {
      if (parts[1] === 't') return mmLesson(mmTopic(parts[2]));
      if (parts[1] === 'diag') return mmDiag();
      if (parts[1] === 'ch') return mmChapter(+parts[2]);
      if (parts[1] === 'mix') return mmMix();
      if (parts[1] === 'cover') return mmCover();
      var v = mmStore(), d = v.diag;
      var weak = MM.topics.filter(function (t) { return mmState(t.id).st !== 'mastered'; });
      var diagWeak = d && d.done ? d.res.filter(function (r) { return !r.ok; }).map(function (r) { return r.t; }) : [];
      var nextT = diagWeak.map(mmTopic).filter(function (t) { return t && mmState(t.id).st !== 'mastered'; })[0] || weak[0];
      show(h('div', { class: 'page-head' }, h('h1', null, '🎯 ' + tx(MM.title)), h('p', { class: 'muted' }, L('Midterm: ', '期中考试：') + MM.examDates)),
        h('div', { class: 'box teach' }, bi(MM.note)),
        h('div', { class: 'card mm-next' }, h('h2', null, '👉 ' + L('Your next step', '下一步')),
          !d || !d.done ? h('p', null, d && !d.done ? L('You have a diagnostic in progress. Carry on from question ' + (d.i + 1) + '.', '诊断测试还没做完，从第 ' + (d.i + 1) + ' 题继续。') : L('Start with the diagnostic: 20 questions, one from each topic. It shows what to practise.', '先做诊断测试：20 道题，每个主题一题，看看要练什么。')) :
            nextT ? h('p', null, L('Practise: ', '练习：') + nextT.lesson + ' ' + nextT.school) : h('p', null, '🌟 ' + L('All 20 topics mastered! Keep fresh with Mixed revision.', '20 个主题全部掌握！用混合复习保持状态。')),
          h('div', { class: 'row wrap' },
            h('a', { class: 'btn big', href: '#/mm/diag' }, '🩺 ' + (d && !d.done ? L('Continue diagnostic', '继续诊断') : d && d.done ? L('Diagnostic again', '再做诊断') : L('Diagnostic', '诊断测试'))),
            nextT ? h('a', { class: 'btn big green', href: '#/mm/t/' + nextT.id }, '📘 ' + nextT.lesson + ' ' + nextT.school) : null,
            h('a', { class: 'btn big blue', href: '#/mm/mix' }, '🔀 ' + L('Mixed revision', '混合复习')))),
        MM.chapters.map(function (c) {
          var ts = MM.topics.filter(function (t) { return t.chapter === c.n; }), m = ts.filter(function (t) { return mmState(t.id).st === 'mastered'; }).length;
          return h('div', { class: 'card' }, h('div', { class: 'tw-head' }, h('h2', null, L('Chapter ' + c.n + ': ' + c.title, '第 ' + c.n + ' 章：' + c.title)), h('span', { class: 'tw-streak' }, m + ' / ' + ts.length + ' ' + L('mastered', '已掌握'))),
            h('div', { class: 'list' }, ts.map(function (t) { return h('a', { class: 'day-row', href: '#/mm/t/' + t.id }, h('b', null, t.lesson + ' '), h('span', { style: 'flex:1' }, t.school), mmChip(t.id)); })),
            h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/mm/ch/' + c.n }, '📝 ' + L('Chapter ' + c.n + ' practice (10 questions)', '第 ' + c.n + ' 章练习（10 题）'))));
        }),
        h('p', { class: 'small muted' }, L('Progress is saved on this device. Finished practice, exit checks and the diagnostic are also sent to Roy.', '进度保存在这台设备上。完成的练习、小测和诊断成绩也会发给 Roy 老师。')),
        S.who === 'roy' ? h('div', { class: 'row' }, h('a', { class: 'btn ghost', href: '#/mm/cover' }, '👨‍🏫 ' + L('Teacher: coverage of the 20 topics', '老师：20 个主题覆盖情况'))) : null);
    }).catch(renderError);
  }
  /* ----- one topic: goal, quick check, words, picture, worked example step by step, guided question, practice, exit check ----- */
  function mmLesson(t) {
    if (!t) return renderError();
    var steps = t.example.steps, k = 0, exBox = h('div'), area = h('div');
    function paintEx() {
      clear(exBox);
      add(exBox, [h('div', { class: 'box q' }, bi({ en: t.example.q, zh: t.example.qzh }, true)),
        h('ol', { class: 'mm-steps' }, steps.slice(0, k).map(function (s) { return h('li', null, bi(s, true), s.why && s.why.en ? h('div', { class: 'small muted' }, '✅ ' + L('Why: ', '为什么：'), bi(s.why, true)) : null); })),
        k < steps.length ? h('button', { class: 'btn', onclick: function () { k++; paintEx(); } }, k ? L('Show the next step', '显示下一步') + ' ▶' : L('Show step 1', '显示第 1 步') + ' ▶')
          : h('div', { class: 'box ans' }, h('b', null, L('Answer: ', '答案：'), rich(t.example.answer)))]);
    }
    paintEx();
    var pre = t.prereq && t.prereq.length ? mmTopic(t.prereq[0]) : null;
    var preQ = pre ? shuffle(pre.bank.slice())[0] : null;
    var guidedFb = h('div');
    function practice() {
      var list = shuffle(t.bank.slice()).map(function (q) { return { t: t, q: q }; });
      mmRun(area, list, 'practice', function (res) {
        var r = res.filter(function (x) { return x.ok; }).length;
        record('Maths Midterm practice ' + t.lesson, 'midterm', r, res.length, 0, res.filter(function (x) { return !x.ok; }).map(function (x) { return x.q.id; }));
        clear(area);
        add(area, h('div', { class: 'card center' }, h('h2', null, '🎉 ' + r + ' / ' + res.length), h('p', null, L('Now try the exit check, or practise again in a new order.', '现在做小测，或者换个顺序再练一次。')),
          h('div', { class: 'row center' }, h('button', { class: 'btn big green', onclick: exit }, '🚪 ' + L('Exit check (3 questions)', '小测（3 题）')),
            h('button', { class: 'btn big ghost', onclick: practice }, '🔁 ' + L('Practise again (new order)', '再练（新顺序）')))));
      }, L('Practice', '练习'));
    }
    function exit() {
      var list = shuffle(t.bank.slice()).slice(0, 3).map(function (q) { return { t: t, q: q }; });
      mmRun(area, list, 'exit', function (res) {
        var r = res.filter(function (x) { return x.ok; }).length;
        record('Maths Midterm exit check ' + t.lesson, 'midterm', r, 3, 0, res.filter(function (x) { return !x.ok; }).map(function (x) { return x.q.id; }));
        var rev = t.revisit ? mmTopic(t.revisit) : null, idx = MM.topics.indexOf(t), nxt = MM.topics[idx + 1];
        clear(area);
        add(area, h('div', { class: 'card center' }, h('h2', null, (r === 3 ? '🌟 ' : r === 2 ? '👍 ' : '💪 ') + r + ' / 3'),
          h('p', { class: 'praise' }, r === 3 ? L('Great! Move on to the next topic.', '太棒了！进入下一个主题。') : r === 2 ? L('Nearly there. Practise a little more, then try again.', '快了！再练一点，然后再试。') : L('Let us go back a step first. Revisit the worked example and the topic before this one.', '先退一步：再看一遍例题和前一个主题。')),
          h('div', { class: 'row center wrap' },
            r === 3 && nxt ? h('a', { class: 'btn big green', href: '#/mm/t/' + nxt.id }, '➡️ ' + nxt.lesson + ' ' + nxt.school) : null,
            r < 3 ? h('button', { class: 'btn big', onclick: practice }, '🔁 ' + L('Practise more', '多练习')) : null,
            r <= 1 && rev ? h('a', { class: 'btn big ghost', href: '#/mm/t/' + rev.id }, '⏪ ' + L('Revisit ', '复习 ') + rev.lesson + ' ' + rev.school) : null,
            h('a', { class: 'btn big ghost', href: '#/mm' }, '🎯 ' + L('All topics', '全部主题')))));
      }, L('Exit check', '小测'));
    }
    mmShow(mmBack(),
      h('div', { class: 'page-head' }, h('h1', null, t.lesson + ' ' + t.school), h('p', { class: 'muted' }, L('Chapter ' + t.chapter + ' · GO MATH! ' + t.lesson + ' ' + t.title + ', page ' + t.page, '第 ' + t.chapter + ' 章 · GO MATH! ' + t.lesson + ' ' + t.title + '，第 ' + t.page + ' 页')), mmChip(t.id)),
      h('div', { class: 'box teach' }, h('b', null, '🎯 ' + L('Goal: ', '目标：')), bi(t.goal, true)),
      preQ ? h('div', { class: 'card' }, h('h3', null, '🧩 ' + L('Quick check before we start (from ' + pre.lesson + ')', '开始前快速检查（来自 ' + pre.lesson + '）')),
        mmAsk(preQ, {}, function (ok, hinted, fb) { mmLog(pre.id, preQ.id, ok, hinted, 'precheck'); if (!ok) add(fb, h('a', { class: 'btn ghost', href: '#/mm/t/' + pre.id }, '⏪ ' + L('Review ', '复习 ') + pre.lesson + ' ' + pre.school + L(' first', ' 先'))); })) : null,
      h('div', { class: 'card' }, h('h3', null, '📖 ' + L('Words to know', '要知道的词')), h('ul', null, t.vocab.map(function (v) { return h('li', null, h('b', null, v.w), ': ', bi({ en: v.en, zh: v.zh })); }))),
      t.img ? slideImg({ src: t.img, caption: t.goal }) : null,
      h('div', { class: 'card' }, h('h3', null, '👣 ' + L('Worked example, one step at a time', '例题，一步一步来')), exBox),
      h('div', { class: 'card' }, h('h3', null, '🤝 ' + L('Your turn, with hints if you need them', '轮到你了，需要可以看提示')),
        mmAsk(t.guided, {}, function (ok, hinted) { mmLog(t.id, t.guided.id + '-g', ok, hinted, 'guided'); add(guidedFb, h('div', { class: 'row' }, h('button', { class: 'btn big', onclick: function () { practice(); area.scrollIntoView(); } }, '✏️ ' + L('Start practice (' + t.bank.length + ' questions)', '开始练习（' + t.bank.length + ' 题）')))); }), guidedFb),
      area,
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: function () { practice(); area.scrollIntoView(); } }, '✏️ ' + L('Practice', '练习')),
        h('button', { class: 'btn ghost', onclick: function () { exit(); area.scrollIntoView(); } }, '🚪 ' + L('Exit check', '小测'))));
  }
  /* ----- diagnostic: one question from every topic; pause and resume on this device ----- */
  function mmDiag() {
    var v = mmStore(), d = v.diag;
    if (!d || d.done) { d = { qs: MM.topics.map(function (t) { return shuffle(t.bank.slice())[0].id; }), i: 0, res: [], done: false }; v.diag = d; mmSave(v); }
    var area = h('div');
    mmShow(mmBack(), h('h1', null, '🩺 ' + L('Diagnostic: all 20 topics', '诊断测试：20 个主题')),
      h('div', { class: 'box teach' }, L('One question from each topic. No hints. You can stop and carry on later on this device.', '每个主题一道题，没有提示。可以中途停下，以后在这台设备上继续。')), area);
    function one() {
      clear(area);
      if (d.i >= d.qs.length) return end();
      var x = mmQ(d.qs[d.i]);
      var nb = h('button', { class: 'btn big', disabled: true, onclick: function () { d.i++; var vv = mmStore(); vv.diag = d; mmSave(vv); one(); } }, T('next'));
      add(area, h('div', { class: 'card' }, h('div', { class: 'stats' }, (d.i + 1) + ' / ' + d.qs.length), mmAsk(x.q, { hints: [] }, function (ok) {
        d.res.push({ t: x.t.id, q: x.q.id, ok: ok }); mmLog(x.t.id, x.q.id, ok, false, 'diagnostic'); var vv = mmStore(); vv.diag = d; mmSave(vv); nb.disabled = false;
      }), h('div', { class: 'row center' }, nb)));
    }
    function end() {
      d.done = true; var vv = mmStore(); vv.diag = d; mmSave(vv);
      var r = d.res.filter(function (x) { return x.ok; }).length;
      record('Maths Midterm diagnostic', 'midterm', r, d.qs.length, 0, d.res.filter(function (x) { return !x.ok; }).map(function (x) { return mmTopic(x.t).lesson; }));
      var rows = d.res.map(function (x) { return { t: mmTopic(x.t), ok: x.ok, h: false }; });
      var weak = rows.filter(function (x) { return !x.ok; });
      add(area, [h('div', { class: 'card center' }, h('h2', null, '🩺 ' + r + ' / ' + d.qs.length),
        h('p', null, weak.length ? L('Practise these topics first (one question is not proof, so practise to make sure):', '先练这些主题（一道题不能说明全部，多练才确定）：') : L('Great start! Now practise each topic to make sure.', '开局很好！再练每个主题确认一下。'))),
        mmResultTable(weak.length ? weak : rows),
        weak.length ? h('div', { class: 'row center' }, h('a', { class: 'btn big green', href: '#/mm/t/' + weak[0].t.id }, '📘 ' + L('Start with ', '从这里开始：') + weak[0].t.lesson + ' ' + weak[0].t.school)) : null]);
    }
    one();
  }
  function mmPick(topics, n, weighted) {
    var pool = [];
    topics.forEach(function (t) { var w = weighted && mmState(t.id).st !== 'mastered' ? 2 : 1; t.bank.forEach(function (q) { for (var i = 0; i < w; i++) pool.push({ t: t, q: q }); }); });
    pool = shuffle(pool); var out = [], seen = {};
    for (var i = 0; i < pool.length && out.length < n; i++) if (!seen[pool[i].q.id]) { seen[pool[i].q.id] = 1; out.push(pool[i]); }
    return out;
  }
  function mmSet(title, list, name) {
    var area = h('div');
    mmShow(mmBack(), h('h1', null, title), h('div', { class: 'box teach' }, bi(MM.note)), area);
    mmRun(area, list, 'revision', function (res) {
      var r = res.filter(function (x) { return x.ok; }).length;
      record(name, 'midterm', r, res.length, 0, res.filter(function (x) { return !x.ok; }).map(function (x) { return x.t.lesson; }));
      clear(area);
      var wrong = res.filter(function (x) { return !x.ok; });
      add(area, [h('div', { class: 'card center' }, h('h2', null, '🏁 ' + r + ' / ' + res.length), h('p', null, wrong.length ? L('Practise the topics you missed:', '练习做错的主题：') : praise())),
        wrong.length ? mmResultTable(wrong) : null, h('div', { class: 'row center' }, h('a', { class: 'btn big ghost', href: '#/mm' }, '🎯 ' + L('All topics', '全部主题')))]);
    });
  }
  function mmChapter(n) { mmSet('📝 ' + L('Chapter ' + n + ' practice', '第 ' + n + ' 章练习'), mmPick(MM.topics.filter(function (t) { return t.chapter === n; }), 10, true), 'Maths Midterm Chapter ' + n + ' practice'); }
  function mmMix() { mmSet('🔀 ' + L('Mixed revision: 20 questions', '混合复习：20 题'), mmPick(MM.topics, 20, true), 'Maths Midterm mixed revision'); }
  /* ----- teacher coverage (Roy's login only; numbers are from THIS device) ----- */
  function mmCover() {
    if (S.who !== 'roy') return renderMM(['mm']);
    var tot = MM.topics.reduce(function (s, t) { return s + t.bank.length; }, 0);
    mmShow(mmBack(), h('h1', null, '👨‍🏫 ' + L('Coverage: 20 topics', '覆盖情况：20 个主题')),
      h('div', { class: 'box hint' }, L('Questions: ' + tot + '. Student numbers here are from THIS device only. Her real results (practice, exit checks, diagnostic) are in your score sheet.', '共 ' + tot + ' 题。这里的学生数据只来自这台设备，她的真实成绩在你的成绩表里。')),
      h('div', { class: 'card', style: 'overflow-x:auto' }, h('table', { class: 'mm-table' },
        h('tr', null, ['Lesson', 'School topic', 'Page', 'Lesson ready', 'Questions', 'QA', 'Answers (no hint right / total)', 'Status'].map(function (x) { return h('th', null, x); })),
        MM.topics.map(function (t) { var s = mmState(t.id); return h('tr', null, h('td', null, t.lesson), h('td', null, t.school), h('td', null, String(t.page)), h('td', null, t.status.content), h('td', null, String(t.bank.length)), h('td', null, t.status.qa), h('td', null, s.indOk + ' / ' + s.ind + (s.hinted ? ' (+' + s.hinted + ' hinted)' : '')), h('td', null, mmChip(t.id))); }))),
      h('p', { class: 'small muted' }, L('Mastery rule: ', '掌握规则：') + MM.mastery.note));
  }
  /* ================= ACTIVITIES ================= */
  var ACT = {};

  /* Maths midterm topics as everyday activities in a week's day plan */
  function mmAct(fn) { return function (a, ctx, area) { MMT = area; mmLoad().then(function () { fn(a); }).catch(function () { add(area, h('p', null, T('loadError'))); }); S.cleanup = function () { MMT = null; }; }; }
  ACT.mmtopic = mmAct(function (a) { mmLesson(mmTopic(a.topic)); });
  ACT.mmdiag = mmAct(function () { mmDiag(); });
  ACT.mmmix = mmAct(function () { mmMix(); });

  /* ---------- Words of the Week: every word with meaning, sound, picture and example; printable sheet; links to typing + sentences ---------- */
  ACT.wordweek = function (a, ctx, area) {
    var link = function (id, label, cls) { return id ? h('a', { class: 'btn big ' + (cls || ''), href: '#/w/' + ctx.week + '/' + id }, label) : null; };
    add(area, [
      a.dictation ? h('div', { class: 'box hint' }, h('b', null, '📝 ' + L('Dictation test with Roy: ', '和 Roy 的听写测试：')), bi(a.dictation, true)) : null,
      h('div', { class: 'box teach' }, h('b', null, '✍️ ' + L('How to practise every day (10 to 15 minutes)', '每天怎么练（10 到 15 分钟）')),
        h('ol', null, (a.how || []).map(function (x) { return h('li', null, bi(x, true)); }))),
      h('div', { class: 'row center wrap' },
        a.pdf ? h('a', { class: 'btn big green', href: '../' + a.pdf, target: '_blank', rel: 'noopener', download: '' }, '🖨️ ' + L('Download the worksheet (PDF)', '下载练习纸（PDF）')) : null,
        link(a.spelling, '⌨️ ' + L('Type the words', '打字练单词')),
        link(a.sentences, '💬 ' + L('Sentence practice', '句子练习'), 'blue'))]);
    var list = h('div', { class: 'ww-list' });
    a.words.forEach(function (w, n) {
      var pic = h('div', { class: 'ww-pic' + (w.img ? '' : ' hidden') },
        w.img ? h('figure', { class: 'ww-img' }, learningImage(w.img, w.word)) : null,
        w.sentence ? h('div', { class: 'ww-sent' }, h('b', null, L('Example: ', '例句：')), bi({ en: w.sentence, zh: w.szh }, true),
          h('button', { class: 'btn ghost small', onclick: function () { say(w.sentence); } }, '🔊')) : null);
      var btn = h('button', { class: 'btn blue small', onclick: function () { var hid = pic.classList.toggle('hidden'); btn.textContent = hid ? '🖼️ ' + L('Explain with a picture', '看图解释') : '🙈 ' + L('Hide', '收起'); } }, '🖼️ ' + L('Explain with a picture', '看图解释'));
      add(list, h('div', { class: 'card ww-word' },
        h('div', { class: 'ww-top' }, h('span', { class: 'ww-n' }, String(n + 1)), h('span', { class: 'ww-w' }, w.word),
          h('button', { class: 'btn ghost small', 'aria-label': 'Hear ' + w.word, onclick: function () { say(w.word); } }, '🔊'),
          h('button', { class: 'btn ghost small', onclick: function () { say(w.word, true); } }, '🐢')),
        w.parts ? h('div', { class: 'ww-parts' }, L('Say it in parts: ', '分开读：') + w.parts) : null,
        h('div', { class: 'ww-mean' }, bi({ en: w.meaning, zh: w.zh })),
        w.img ? null : btn, pic));
    });
    add(area, list);
  };

  /* ---------- Sentence practice: look, cover, type, check (mistakes are OK, just try) ---------- */
  ACT.sentences = function (a, ctx, area) {
    var items = a.items.slice(), i = 0, firstTry = 0, tries = {}, missed = [], t0 = Date.now();
    function clean(w) { return w.toLowerCase().replace(/[^a-z0-9'’-]/g, '').replace(/’/g, "'"); }
    function words(s) { return s.trim().split(/\s+/).filter(Boolean); }
    function look() {
      var it = items[i]; clear(area);
      var big = h('div', { class: 'sent-big' }, words(it.sentence).map(function (w) { return h('span', { class: clean(w) === clean(it.word) ? 'sent-key' : '' }, w + ' '); }));
      add(area, h('div', { class: 'card' },
        h('div', { class: 'stats' }, (i + 1) + ' / ' + items.length + '   ⭐ ' + firstTry),
        h('div', { class: 'quick-head' }, '👀 ' + L('1. Look and read it out loud', '1. 看一看，大声读出来')),
        big, it.zh ? h('div', { class: 'zh', lang: 'zh' }, it.zh) : null,
        h('div', { class: 'row center' }, h('button', { class: 'btn ghost', onclick: function () { say(it.sentence); } }, '🔊 ' + L('Hear it', '听')),
          h('button', { class: 'btn ghost', onclick: function () { say(it.sentence, true); } }, '🐢 ' + L('Slow', '慢速'))),
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: type }, '🙈 ' + L('2. Cover it and type it', '2. 盖住，打出来')))));
    }
    function type() {
      var it = items[i]; clear(area);
      var input = h('textarea', { class: 'sent-input', rows: 2, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: L('Type the sentence here...', '在这里打句子……') });
      var fb = h('div');
      var ctl = h('div', { class: 'row center' }, h('button', { class: 'btn ghost', onclick: look }, '👀 ' + L('Look again', '再看一次')),
          h('button', { class: 'btn big', onclick: function () { if (!input.value.trim()) { input.focus(); return; } ctl.remove(); check(input, fb); } }, '✅ ' + L('Check', '检查')));
      add(area, h('div', { class: 'card' },
        h('div', { class: 'stats' }, (i + 1) + ' / ' + items.length + '   ⭐ ' + firstTry),
        h('div', { class: 'quick-head' }, '⌨️ ' + L('Type it from memory. Mistakes are OK, just try!', '凭记忆打出来。错了没关系，试一试！')),
        h('div', { class: 'muted small' }, L('Key word: ', '关键词：') + it.word),
        input, fb, ctl));
      input.focus();
    }
    function check(input, fb) {
      var it = items[i], typed = input.value.trim();
      if (!typed) { input.focus(); return; }
      tries[i] = (tries[i] || 0) + 1;
      var want = words(it.sentence), got = words(typed), wrong = 0;
      var shown = want.map(function (w, k) { var ok = got[k] != null && clean(got[k]) === clean(w); if (!ok) wrong++; return h('span', { class: ok ? 'w-ok' : 'w-bad' }, w + ' '); });
      if (got.length > want.length) wrong += got.length - want.length;
      var cap = /^[A-Z]/.test(typed), stop = /[.!?]$/.test(typed);
      var perfect = !wrong && cap && stop;
      if (perfect && tries[i] === 1) firstTry++;
      if (!perfect && missed.indexOf(it.word) < 0) missed.push(it.word);
      clear(fb);
      add(fb, h('div', { class: 'box ' + (perfect ? 'ans pop' : 'bad') },
        perfect ? h('div', { class: 'praise' }, '⭐ ' + praise()) : h('div', null, h('b', null, L('Good try! Green is right, red needs fixing:', '很好的尝试！绿色是对的，红色要改：'))),
        h('div', { class: 'sent-big' }, shown),
        h('div', { class: 'small' }, (cap ? '✅' : '❌') + ' ' + L('capital letter at the start', '开头大写'), '   ', (stop ? '✅' : '❌') + ' ' + L('full stop at the end', '结尾句号'),
          '   ', (wrong ? '❌ ' + wrong + L(' word(s) to fix', ' 个词要改') : '✅ ' + L('all words right', '每个词都对'))),
        h('div', { class: 'small muted' }, L('You typed: ', '你打的：') + typed)), !perfect && it.card ? wordCard(it.card) : null);
      add(fb, h('div', { class: 'row center' },
        perfect ? null : h('button', { class: 'btn ghost', onclick: look }, '🔁 ' + L('Look, cover and try again', '再看一次，盖住再试')),
        h('button', { class: 'btn big', onclick: next }, i < items.length - 1 ? T('next') : '🏁 ' + L('Finish', '完成'))));
      input.disabled = true;
    }
    function next() { if (i < items.length - 1) { i++; look(); } else finish(); }
    function finish() {
      var secs = (Date.now() - t0) / 1000;
      record(ctx.en, ctx.week, firstTry, items.length, secs, missed);
      clear(area);
      add(area, h('div', { class: 'card center' },
        h('h2', null, '🎉 ' + L('All sentences done!', '所有句子都完成了！')), h('div', { class: 'bigscore' }, firstTry + ' / ' + items.length),
        h('p', { class: 'small muted' }, L('Perfect on the first try. Every try helps your English grow!', '第一次就全对的句子数。每一次尝试都让你的英语进步！')),
        missed.length ? h('div', { class: 'box hint' }, h('b', null, L('Practise these again: ', '再练练这些：')), missed.join(', ')) : null,
        canNow(a),
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: function () { i = 0; firstTry = 0; tries = {}; missed = []; t0 = Date.now(); look(); } }, T('again')))));
    }
    look();
  };

  /* Words of the Week from the menu: open the newest week that has one */
  function renderWords() {
    Promise.all(weekIds().map(function (id) { return loadWeek(id).catch(function () { return null; }); })).then(function (weeks) {
      for (var k = 0; k < weeks.length; k++) {
        var w = weeks[k]; if (!w) continue;
        var a = (w.activities || []).filter(function (x) { return x.type === 'wordweek'; })[0];
        if (a) { renderActivity(w, a.id); return; }
      }
      show(h('h1', null, E('Words of the Week', '本周单词')), h('p', { class: 'muted' }, E('No words yet this week.', '本周还没有单词。')));
    });
  }

  /* ---------- 1. SPELLING ---------- */
  ACT.spelling = function (a, ctx, area) {
    var groups = a.groups || [];
    var chosen = 'all';
    function words() { return a.words.filter(function (w) { return chosen === 'all' || w.group === chosen; }); }
    function startScreen() {
      clear(area);
      var chips = h('div', { class: 'chips' });
      function paint() {
        clear(chips);
        [{ id: 'all', en: T('all') }].concat(groups).forEach(function (g) {
          var n = a.words.filter(function (w) { return g.id === 'all' || w.group === g.id; }).length;
          chips.appendChild(h('button', { class: 'chip' + (chosen === g.id ? ' on' : ''), style: 'padding:6px 14px',
            onclick: function () { chosen = g.id; paint(); } }, (g.id === 'all' ? g.en : tx(g)) + ' (' + n + ')'));
        });
      }
      paint();
      add(area, [
        groups.length ? h('div', { class: 'card' }, h('h3', null, T('groups')), chips) : null,
        h('div', { class: 'card' },
          h('div', { class: 'box teach' }, bi({ en: 'Practice mode: hear the word, type it, use hints. Missed words come back until you get them all right.', zh: '练习模式：听单词，输入，可以用提示。拼错的词会再出现，直到全部拼对。' })),
          h('div', { class: 'box teach' }, bi({ en: 'Test mode: like a real spelling test. No hints. Each word once. Your score is sent to your teacher.', zh: '考试模式：像真正的听写。没有提示，每个词一次。成绩会发给老师。' })),
          h('div', { class: 'row center' },
            h('button', { class: 'btn big', onclick: function () { run(false); } }, '✏️ ' + T('practice')),
            h('button', { class: 'btn big ghost', onclick: function () { run(true); } }, '📝 ' + T('test'))))
      ]);
    }
    function run(test) {
      var list = shuffle(words().slice());
      var total = list.length, queue = list.slice(), done = 0, cur = null, hintN = 0, waiting = false;
      var missed = [], results = [], t0 = Date.now();
      clear(area);
      var prog = h('div', { class: 'progress' }, h('div'));
      var stats = h('div', { class: 'stats' });
      var sentence = h('div', { class: 'box teach' });
      var hintBox = h('div', { class: 'hint-letters hidden' });
      var input = h('input', { type: 'text', class: 'spell-input', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: T('typeHere'), 'aria-label': T('typeHere') });
      var fb = h('div', { 'aria-live': 'polite' });
      var checkBtn = h('button', { class: 'btn big green', onclick: check }, T('check'));
      var hintBtn = test ? null : h('button', { class: 'btn yellow', onclick: letterHint }, T('letter'));
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); waiting ? next() : check(); } });
      add(area, h('div', { class: 'card' },
        h('div', { class: 'muted small' }, test ? '📝 ' + T('test') : '✏️ ' + T('practice')),
        prog, stats,
        h('div', { class: 'row center' },
          h('button', { class: 'btn big', onclick: function () { speak(false); } }, T('hear')),
          h('button', { class: 'btn ghost', onclick: function () { speak(true); } }, T('slow')), hintBtn),
        sentence, hintBox, input,
        h('div', { class: 'row center' }, checkBtn), fb));
      function speak(slow) { if (cur) say(cur.word + '. ' + (cur.sentence || '') + ' ' + cur.word + '.', slow); }
      function paintStats() {
        prog.firstChild.style.width = (100 * done / total) + '%';
        stats.textContent = '';
        add(stats, [h('span', null, done + ' / ' + total + ' ' + T('words')), !test && missed.length ? h('span', null, T('mistakes') + ': ' + missed.length) : null]);
      }
      function letterHint() {
        if (!cur || waiting) return;
        hintN = Math.min(hintN + 1, cur.word.length - 1);
        hintBox.classList.remove('hidden');
        hintBox.textContent = cur.word.split('').map(function (c, i) { return i < hintN ? c : '_'; }).join(' ');
        input.focus();
      }
      function next() {
        waiting = false; clear(fb); hintN = 0; hintBox.classList.add('hidden');
        if (!queue.length) return finish();
        cur = queue.shift();
        input.value = ''; input.disabled = false; checkBtn.disabled = false;
        clear(sentence);
        if (cur.sentence) {
          var blank = cur.sentence.replace(new RegExp('\\b' + cur.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '______');
          add(sentence, h('div', { class: 'q-text' }, blank));
        }
        if (!test && cur.zh && dual()) add(sentence, h('div', { class: 'small muted' }, '中文：' + cur.zh));
        paintStats();
        speak(false);
        input.focus();
      }
      function check() {
        if (waiting) return next();
        var ans = input.value.trim();
        if (!ans) { input.focus(); return; }
        var ok = ans.toLowerCase() === cur.word.toLowerCase();
        if (test) {
          results.push({ word: cur.word, typed: ans, ok: ok });
          done++; paintStats(); return next();
        }
        waiting = true; input.disabled = true; clear(fb);
        if (ok) {
          done++; paintStats();
          add(fb, h('div', { class: 'box ans pop' }, h('div', { class: 'praise' }, '⭐ ' + praise()), h('div', null, cur.word)));
        } else {
          if (missed.indexOf(cur.word) < 0) missed.push(cur.word);
          queue.push(cur);
          add(fb, h('div', { class: 'box bad shake' }, h('div', { class: 'oops' }, T('wordIs')), h('div', { class: 'spell-input' }, cur.word), h('div', { class: 'small' }, T('tryLater'))));
        }
        add(fb, h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: next }, T('next'))));
        fb.querySelector('button').focus();
      }
      function finish() {
        var secs = (Date.now() - t0) / 1000;
        clear(area);
        if (test) {
          var right = results.filter(function (r) { return r.ok; }).length;
          var wrong = results.filter(function (r) { return !r.ok; });
          record(ctx.en + ' (test)', ctx.week, right, total, secs, wrong.map(function (r) { return r.word; }));
          add(area, h('div', { class: 'card center' },
            h('h2', null, '🎉 ' + T('testDone')), h('div', { class: 'bigscore' }, right + ' / ' + total),
            h('p', { class: 'praise' }, right === total ? praise() : bi({ en: 'Good effort! Practise the words below.', zh: '很努力！练习下面的单词吧。' })),
            h('p', { class: 'small muted' }, T('saved')), canNow(a)));
          if (wrong.length) add(area, h('div', { class: 'card' }, h('h3', null, T('missedWords')),
            wrong.map(function (r) { return h('div', { class: 'box bad' }, h('b', null, r.word), h('span', { class: 'small' }, '  (' + r.typed + ')')); })));
        } else {
          record(ctx.en + ' (practice)', ctx.week, total, total, secs, missed);
          add(area, h('div', { class: 'card center' }, h('h2', null, '🏆 ' + T('allCorrect')), h('p', { class: 'praise' }, praise()),
            missed.length ? h('div', { class: 'box hint' }, h('b', null, T('missedWords') + ': '), missed.join(', ')) : null, canNow(a)));
        }
        add(area, h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: startScreen }, T('again'))));
      }
      next();
    }
    startScreen();
  };

  /* ---------- 2. FLASHCARDS ---------- */
  ACT.flashcards = function (a, ctx, area) {
    var st = keep('cards');
    function round(cards) {
      st = keep('cards', function () { return { deck: shuffle(cards.slice()), i: 0, marks: {}, flipped: false }; }, true);
      paint();
    }
    function nextOpen() { return nextFree(st.deck.length, st.i, function (k) { return st.marks[k] != null; }); }
    function paint() {
      if (st.ended) return end();
      var deck = st.deck, i = st.i, c = deck[i];
      var know = Object.keys(st.marks).filter(function (k) { return st.marks[k]; }).length;
      var learning = Object.keys(st.marks).length - know;
      clear(area);
      var card = h('div', { class: 'flash' + (st.flipped ? ' back' : ''), role: 'button', tabindex: '0', onclick: flip, onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } } });
      if (!st.flipped) {
        add(card, [h('div', { class: 'front' }, c.front),
          h('button', { class: 'btn ghost', style: 'margin-top:14px', onclick: function (e) { e.stopPropagation(); say(c.front); } }, T('hear')),
          h('div', { class: 'tap' }, T('tapFlip'))]);
      } else {
        add(card, [c.img ? picFig(c.img) : null, h('div', { class: 'meaning' }, c.back),
          dual() && (c.zh || c.zhBack) ? h('div', { class: 'zh', lang: 'zh' }, [c.zh, c.zhBack].filter(Boolean).join('：')) : null,
          h('div', { class: 'tap' }, T('tapFlip'))]);
      }
      add(area, h('div', { class: 'card' },
        numStrip(deck.length, i, function (k) { return st.marks[k] == null ? '' : st.marks[k] ? 'ok' : 'warn'; }, function (k) { st.i = k; st.flipped = false; paint(); }),
        h('div', { class: 'stats' }, (i + 1) + ' / ' + deck.length + '   ✅ ' + know + '   😅 ' + learning),
        card,
        h('div', { class: 'row center' },
          h('button', { class: 'btn big red', onclick: function () { mark(false); } }, T('learning')),
          h('button', { class: 'btn big green', onclick: function () { mark(true); } }, T('know'))),
        h('div', { class: 'row center' }, h('button', { class: 'btn ghost', onclick: function () { round(a.cards); } }, T('shuffle')))));
    }
    function flip() { st.flipped = !st.flipped; paint(); }
    function mark(k) {
      st.marks[st.i] = k; st.flipped = false;
      var n = nextOpen();
      if (n < 0) { st.ended = true; return end(); }
      st.i = n; paint();
    }
    function end() {
      var deck = st.deck, learnList = deck.filter(function (_, k) { return st.marks[k] === false; });
      var know = deck.length - learnList.length;
      clear(area);
      add(area, h('div', { class: 'card center' },
        h('h2', null, learnList.length ? '👍 ' + know + ' / ' + deck.length : '🏆 ' + T('knowAll')),
        h('p', { class: 'praise' }, praise()), canNow(a),
        learnList.length ? h('div', { class: 'box hint' }, h('b', null, T('learning') + ': '), learnList.map(function (c) { return c.front; }).join(', ')) : null,
        h('div', { class: 'row center' },
          learnList.length ? h('button', { class: 'btn big', onclick: function () { round(learnList); } }, T('practiseLearning')) : null,
          h('button', { class: 'btn big ghost', onclick: function () { round(a.cards); } }, T('again')))));
    }
    if (st) paint(); else round(a.cards);
  };

  /* ---------- 3. MATCH GAME ---------- */
  ACT.match = function (a, ctx, area) {
    var bestKey = key('best_' + ctx.week + '_' + a.id);
    function game() {
      var n = Math.min(a.size || 6, a.pairs.length);
      var pairs = shuffle(a.pairs.slice()).slice(0, n).map(function (p, idx) { return { id: idx, a: p.a, b: p.b, bzh: p.bzh }; });
      var left = shuffle(pairs.slice()), right = shuffle(pairs.slice());
      var sel = null, matched = 0, mistakes = 0, missed = [], t0 = Date.now(), timer;
      clear(area);
      var clock = h('span', null, '0:00');
      var best = lsGet(bestKey, null);
      var grid = h('div', { class: 'match-grid' });
      add(area, h('div', { class: 'card' },
        h('div', { class: 'stats' }, h('span', null, '⏱️ ', clock), h('span', null, best ? T('best') + ': ' + fmtTime(best) : ''), h('span', { id: 'mm' }, T('mistakes') + ': 0')),
        h('div', { style: 'height:12px' }), grid));
      var tiles = [];
      for (var r = 0; r < n; r++) {
        tiles.push(makeTile(left[r], 'term'));
        tiles.push(makeTile(right[r], 'def'));
      }
      tiles.forEach(function (t) { grid.appendChild(t.el); });
      timer = setInterval(function () { clock.textContent = fmtTime((Date.now() - t0) / 1000); }, 250);
      S.cleanup = function () { clearInterval(timer); };
      function makeTile(p, kind) {
        var t = { p: p, kind: kind, done: false };
        t.el = h('button', { class: 'mtile ' + kind, onclick: function () { tap(t); } }, kind === 'term' ? p.a : h('span', null, p.b, p.bzh && dual() ? h('span', { class: 'zh-sub', lang: 'zh' }, p.bzh) : null));
        return t;
      }
      function tap(t) {
        if (t.done) return;
        if (!sel) { sel = t; t.el.classList.add('sel'); return; }
        if (sel === t) { t.el.classList.remove('sel'); sel = null; return; }
        if (sel.kind === t.kind) { sel.el.classList.remove('sel'); sel = t; t.el.classList.add('sel'); return; }
        var s = sel; sel = null; s.el.classList.remove('sel');
        if (s.p.id === t.p.id) {
          s.done = t.done = true;
          s.el.classList.add('done', 'pop'); t.el.classList.add('done', 'pop');
          matched++;
          if (matched === n) finish();
        } else {
          mistakes++;
          var term = s.kind === 'term' ? s.p.a : t.p.a;
          if (missed.indexOf(term) < 0) missed.push(term);
          document.getElementById('mm').textContent = T('mistakes') + ': ' + mistakes;
          [s, t].forEach(function (x) { x.el.classList.add('wrong', 'shake'); });
          setTimeout(function () { [s, t].forEach(function (x) { x.el.classList.remove('wrong', 'shake'); }); }, 600);
        }
      }
      function finish() {
        clearInterval(timer);
        var secs = (Date.now() - t0) / 1000;
        var isBest = !best || secs < best;
        if (isBest) lsSet(bestKey, Math.round(secs));
        record(ctx.en, ctx.week, n, n, secs, missed);
        setTimeout(function () {
          clear(area);
          add(area, h('div', { class: 'card center' },
            h('h2', null, '🎉 ' + praise()),
            h('div', { class: 'bigscore' }, fmtTime(secs)),
            h('p', { class: 'praise' }, isBest ? '🏅 ' + T('newBest') : T('best') + ': ' + fmtTime(best)),
            h('p', null, T('mistakes') + ': ' + mistakes), canNow(a),
            h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: game }, T('again')))));
        }, 400);
      }
    }
    clear(area);
    add(area, h('div', { class: 'card center' }, h('button', { class: 'btn big', onclick: game }, '▶️ ' + T('start'))));
  };

  /* ---------- 4. QUIZ (speed quiz when timed) ---------- */
  var SHAPES = ['▲', '◆', '●', '■'];
  ACT.quiz = function (a, ctx, area) {
    var timed = a.timed !== false, SECS = a.seconds || 20, timer = null;
    var st = keep('quiz');
    /* time used on the question on screen is added up when she leaves it */
    function leave() { clearInterval(timer); if (st && st.qStart) { st.used[st.i] = (st.used[st.i] || 0) + (Date.now() - st.qStart) / 1000; st.qStart = 0; } }
    S.cleanup = leave;
    function start() {
      st = keep('quiz', function () {
        var pool = a.shuffle === false ? a.questions.slice() : shuffle(a.questions.slice());
        var qs = pool.slice(0, Math.min(a.count || pool.length, pool.length));
        return { qs: qs, i: 0, points: 0, streak: 0, correct: 0, ans: {}, gain: {}, order: {}, used: {}, t0: Date.now() };
      }, true);
      ask();
    }
    function go(k) { leave(); st.i = k; ask(); window.scrollTo(0, 0); }
    function nextQ() { leave(); var n = nextFree(st.qs.length, st.i, function (k) { return st.ans[k] != null; }); if (n < 0) end(); else go(n); }
    function ask() {
      if (st.ended) return end();
      clearInterval(timer);
      var i = st.i, q = st.qs[i];
      if (!st.order[i]) st.order[i] = shuffle(q.options.map(function (_, j) { return j; }));
      var order = st.order[i], right = order.indexOf(q.answer);
      clear(area);
      var bar = h('div', { class: 'progress timerbar' }, h('div', { style: 'width:100%' }));
      var fb = h('div', { 'aria-live': 'polite' });
      var btns = order.map(function (oi, k) {
        return h('button', { class: 'ansbtn c' + (k % 4), onclick: function () { choose(k); } },
          h('span', { class: 'shape', 'aria-hidden': 'true' }, SHAPES[k % 4]), h('span', null, OT(q, q.options[oi])));
      });
      add(area, h('div', { class: 'card' },
        numStrip(st.qs.length, i, function (k) { return st.ans[k] == null ? '' : st.ans[k] === st.order[k].indexOf(st.qs[k].answer) ? 'ok' : 'bad'; }, go),
        h('div', { class: 'stats' }, h('span', null, (i + 1) + ' / ' + st.qs.length),
          timed ? h('span', null, '⭐ ' + st.points + ' ' + T('points')) : h('span', null, '✅ ' + st.correct),
          timed && st.streak > 1 ? h('span', null, '🔥 ' + T('streak') + ' ' + st.streak) : null),
        timed ? bar : h('div', { class: 'progress' }, h('div', { style: 'width:' + (100 * Object.keys(st.ans).length / st.qs.length) + '%' })),
        q.context ? h('div', { class: 'box teach' }, rich(q.context)) : null, q.clue ? clueFig(q.clue) : null,
        h('div', { class: 'box q' }, QT(q)),
        h('div', { class: 'answers' }, btns), fb));
      if (st.ans[i] != null) return result(st.ans[i]);
      st.qStart = Date.now();
      if (timed) {
        timer = setInterval(function () {
          var left = SECS - (st.used[i] || 0) - (Date.now() - st.qStart) / 1000;
          bar.firstChild.style.width = Math.max(0, 100 * left / SECS) + '%';
          if (left <= 0) choose(-1);
        }, 100);
      }
      function choose(k) {
        if (st.ans[i] != null) return;
        leave();
        st.ans[i] = k;
        var ok = k === right, el = st.used[i] || 0;
        if (ok) {
          st.correct++; st.streak++;
          if (timed) { st.gain[i] = Math.round(1000 * (1 - Math.min(el, SECS) / SECS / 2)) + Math.min(st.streak - 1, 5) * 100; st.points += st.gain[i]; }
        } else st.streak = 0;
        result(k);
        fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      function result(k) {
        var ok = k === right, gained = st.gain[i] || 0;
        bar.firstChild.style.width = '0%';
        allColour(btns, ok);
        var left = nextFree(st.qs.length, i, function (n) { return st.ans[n] != null; });
        add(fb, h('div', { class: 'box ' + (ok ? 'ans pop' : 'bad') },
          h('div', { class: ok ? 'praise' : 'oops' }, ok ? '⭐ ' + praise() + (gained ? '  +' + gained : '') : (k < 0 ? '⏰ ' + T('timeUp') + ' ' : '') + T('notQuite')),
          !ok ? h('div', { class: 'q-text' }, '✅ ', OT(q, q.options[q.answer])) : null,
          whyBox(q, k < 0 ? null : q.options[st.order[i][k]], 'why-box')),
          h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: nextQ }, left >= 0 ? T('next') : T('finish'))));
      }
    }
    function end() {
      leave();
      var qs = st.qs, missed = [];
      qs.forEach(function (q, k) { if (st.ans[k] !== st.order[k].indexOf(q.answer)) missed.push('Q' + (k + 1) + ' ' + String(q.q).slice(0, 40)); });
      if (!st.ended) {
        st.ended = true;
        var wrongItems = [];
        qs.forEach(function (q, k) {
          var picked = st.ans[k], oi = picked == null || picked < 0 ? null : st.order[k][picked];
          if (oi !== q.answer) wrongItems.push({ q: q.q, img: q.img, qzh: q.qzh, ozh: q.ozh, your: oi == null ? null : q.options[oi], right: q.options[q.answer], why: q.why, wrongWhy: oi == null || !q.wrong ? undefined : q.wrong[q.options[oi]] });
        });
        /* 7 Dec 2026: every answer goes to the score sheet too, so My results can show the whole quiz on any device */
        var codes = qs.map(function (q, k) { var picked = st.ans[k], oi = picked == null || picked < 0 ? '-' : st.order[k][picked];
          return '#' + (a.questions.indexOf(q) + 1) + ':' + oi + (oi === q.answer ? 'ok' : 'x') + ' ' + Math.round(st.used[k] || 0) + 's'; });
        codes.push('aid:' + a.id);
        record(ctx.en, ctx.week, st.correct, qs.length, (Date.now() - st.t0) / 1000, missed.concat(codes), wrongItems, codes);
      }
      clear(area);
      add(area, h('div', { class: 'card center' },
        h('h2', null, '🏁 ' + (st.correct === qs.length ? praise() : T('yourScore'))),
        timed ? h('div', { class: 'bigscore' }, st.points + ' ' + T('points')) : null,
        h('div', { class: timed ? 'praise' : 'bigscore' }, scoreText(st.correct, qs.length) + (timed ? ' ' + T('correctOf') : '')),
        h('p', { class: 'small muted' }, T('saved')), canNow(a),
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: start }, T('again')))));
    }
    if (st) return ask();
    clear(area);
    add(area, h('div', { class: 'card center' }, h('button', { class: 'btn big', onclick: start }, '▶️ ' + T('start'))));
  };

  /* ---------- 5. READING ---------- */
  ACT.reading = function (a, ctx, area) {
    function keywords() {
      clear(area);
      add(area, h('div', { class: 'card' }, h('h2', null, '🔑 ' + T('kwFirst')),
        a.keywords.map(function (k) {
          return h('div', { class: 'box teach' },
            h('div', { class: 'kw' }, h('b', null, k.word), h('button', { class: 'btn ghost', style: 'min-height:40px;padding:4px 12px', onclick: function () { say(k.word); } }, '🔊')),
            h('div', null, k.meaning), dual() && k.zh ? h('div', { class: 'small', lang: 'zh' }, k.zh) : null);
        }),
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: passage }, T('ready')))));
    }
    function passage() {
      clear(area); window.scrollTo(0, 0);
      add(area, h('div', { class: 'card passage' }, h('h2', null, a.storyTitle || ''),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: function () { say(a.paragraphs.join(' ')); } }, T('readMe')),
          h('button', { class: 'btn ghost', onclick: function () { say(a.paragraphs.join(' '), true); } }, T('slow'))),
        a.paragraphs.map(function (p, i) { return h('p', null, h('span', { class: 'pnum' }, (i + 1)), p); }),
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: questions }, T('toQs')))));
    }
    function questions() {
      var i = 0, correct = 0, missed = [], t0 = Date.now();
      function ask() {
        var q = a.questions[i], answered = false;
        clear(area); window.scrollTo(0, 0);
        var fb = h('div');
        var order = shuffle(q.options.map(function (_, j) { return j; }));
        var right = order.indexOf(q.answer);
        var btns = order.map(function (oi, k) {
          return h('button', { class: 'ansbtn c' + (k % 4), onclick: function () { choose(k); } }, h('span', { class: 'shape' }, SHAPES[k % 4]), h('span', null, OT(q, q.options[oi])));
        });
        add(area, h('div', { class: 'card' },
          h('div', { class: 'stats' }, h('span', null, (i + 1) + ' / ' + a.questions.length), h('button', { class: 'btn ghost', onclick: passage2 }, '📖')),
          h('div', { class: 'box q' }, QT(q)), h('div', { class: 'answers' }, btns), fb));
        function passage2() {
          var d = h('div', { class: 'box teach passage' }, a.paragraphs.map(function (p, n) { return h('p', null, h('span', { class: 'pnum' }, n + 1), p); }));
          area.firstChild.insertBefore(d, area.firstChild.children[1]);
        }
        function choose(k) {
          if (answered) return; answered = true;
          var ok = k === right;
          if (ok) correct++; else missed.push('Q' + (i + 1));
          btns.forEach(function (b, j) { b.disabled = true; b.classList.add(j === right ? 'right' : j === k ? 'picked-wrong' : 'faded'); });
          add(fb, h('div', { class: 'box ' + (ok ? 'ans pop' : 'bad') },
            h('div', { class: ok ? 'praise' : 'oops' }, ok ? '⭐ ' + praise() : T('notQuite')),
            !ok ? h('div', { class: 'q-text' }, OT(q, q.options[q.answer])) : null,
            whyBox(q, q.options[order[k]], 'why-box')),
            h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: function () { i++; i < a.questions.length ? ask() : afterQs(); } }, T('next'))));
        }
      }
      function afterQs() {
        record(ctx.en, ctx.week, correct, a.questions.length, (Date.now() - t0) / 1000, missed);
        a.write ? write(correct) : done(correct);
      }
      ask();
    }
    function write(correct) {
      clear(area); window.scrollTo(0, 0);
      var w = a.write;
      var ta = h('textarea', { rows: '3', 'aria-label': T('writeTask') });
      var sense = h('input', { type: 'checkbox', style: 'width:28px;height:28px;vertical-align:middle' });
      var items = { cap: h('li'), stop: h('li'), names: w.avoidNames ? h('li') : null };
      var fb = h('div');
      function tick(el, ok, label) { el.textContent = (ok ? '✅ ' : '⬜ ') + label; }
      function paint() {
        var t = ta.value.trim();
        tick(items.cap, /^[A-Z]/.test(t), T('capital'));
        tick(items.stop, /[.!?]["”']?$/.test(t), T('stop'));
        if (items.names) tick(items.names, t.length > 0 && !w.avoidNames.some(function (n) { return new RegExp('\\b' + n + '\\b', 'i').test(t); }), T('noNames'));
      }
      ta.addEventListener('input', paint);
      paint();
      add(area, h('div', { class: 'card' },
        h('div', { class: 'muted' }, '✏️ ' + T('writeTask')),
        h('div', { class: 'box q' }, bi(w.prompt)), ta,
        h('h3', null, T('checklist')),
        h('ul', { class: 'check-list' }, items.cap, items.stop, items.names, h('li', null, h('label', null, sense, ' ' + T('sense')))),
        h('div', { class: 'row center' }, h('button', { class: 'btn big green', onclick: function () {
          clear(fb);
          add(fb, h('div', { class: 'box ans pop' }, h('div', { class: 'praise' }, '⭐ ' + praise()), h('b', null, T('model') + ': '), w.model));
          add(fb, h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: function () { done(correct); } }, T('finish'))));
        } }, T('done'))), fb));
    }
    function done(correct) {
      clear(area);
      add(area, h('div', { class: 'card center' }, h('h2', null, '🏆 ' + praise()),
        h('div', { class: 'bigscore' }, scoreText(correct, a.questions.length)),
        h('p', { class: 'small muted' }, T('saved')), canNow(a),
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: keywords }, T('again')))));
    }
    keywords();
  };

  /* Bar model for fraction equations: {parts: 5, shaded: 3, fill: "3", label: "s"}.
     Draws `parts` equal boxes; the first `shaded` are coloured and show `fill`. */
  function barModel(b) {
    var boxes = [];
    for (var k = 0; k < b.parts; k++) {
      boxes.push(h('div', { class: 'barbox' + (k < b.shaded ? ' on' : '') }, k < b.shaded && b.fill ? rich(b.fill) : ''));
    }
    return h('div', { class: 'barmodel', role: 'img', 'aria-label': b.label ? b.label + ' = ' + b.parts + ' parts' : b.parts + ' parts' },
      b.label ? h('div', { class: 'barlabel' }, rich(b.label)) : null, h('div', { class: 'barrow' }, boxes));
  }

  /* ---------- 6. GUIDED ANSWERS ---------- */
  ACT.guided = function (a, ctx, area) {
    var i = 0;
    function item() {
      var it = a.items[i], shown = 0, finished = false;
      clear(area);
      var steps = h('div');
      var hint = h('div');
      var nextBtn = h('button', { class: 'btn blue', onclick: more }, it.steps.length ? T('step1') : L('Show answer', '显示答案'));
      var hintBtn = h('button', { class: 'btn yellow', onclick: function () {
        if (hint.firstChild) return;
        add(hint, h('div', { class: 'box hint pop' }, h('b', null, T('hint') + ': '), bi(it.hint, true)));
        hintBtn.disabled = true;
      } }, T('hint'));
      var section = it.section ? h('div', { class: 'muted small' }, tx(it.section)) : null;
      add(area, h('div', { class: 'card' },
        h('div', { class: 'stats' }, h('span', null, (i + 1) + ' / ' + a.items.length), section),
        h('div', { class: 'box q' }, QT(it)),
        h('p', { class: 'small muted' }, T('tryPaper')),
        h('div', { class: 'row' }, it.hint ? hintBtn : null, nextBtn),
        hint, steps,
        h('div', { class: 'row', style: 'justify-content:space-between;margin-top:20px' },
          h('button', { class: 'btn ghost', disabled: i === 0, onclick: function () { i--; item(); window.scrollTo(0, 0); } }, T('prev')),
          h('button', { class: 'btn ghost', disabled: i === a.items.length - 1, onclick: function () { i++; item(); window.scrollTo(0, 0); } }, T('next')))));
      function more() {
        if (finished) return;
        if (shown < it.steps.length) {
          var s = it.steps[shown];
          var maths = s.math == null ? [] : [].concat(s.math);
          add(steps, h('div', { class: 'box teach step' }, h('b', null, (dual() ? 'Step ' + (shown + 1) + ' / 第 ' + (shown + 1) + ' 步' : 'Step ' + (shown + 1)) + ': '), bi(s, true),
            s.bar ? barModel(s.bar) : null,
            maths.map(function (m) { return h('div', { class: 'math' }, rich(m)); })));
          shown++;
          nextBtn.textContent = shown < it.steps.length ? T('nextStep') : L('Show answer', '显示答案');
        } else {
          finished = true; nextBtn.disabled = true;
          add(steps, h('div', { class: 'box ans step' },
            h('div', { class: 'final' }, T('answer') + ': ', rich(it.answer)),
            it.why ? h('div', { style: 'margin-top:8px' }, h('b', null, T('why') + ': '), bi(it.why, true)) : null,
            h('div', { class: 'praise', style: 'margin-top:6px' }, '⭐ ' + praise())));
          if (i === a.items.length - 1) add(steps, canNow(a));
        }
        steps.lastChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
    item();
  };

  /* =========== HOMEWORK REVIEW, WORKBOOK DAYS, HOMEWORK LOG =========== */
  function L(en, zh) { return dual() ? both(en, zh) : en; }
  var DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DAYS_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  function dayLabel(iso) {
    var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return L(DAYS_EN[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()], (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + DAYS_ZH[d.getDay()]);
  }
  /* Which activities live inside a workbook day or a review (so they are not shown twice), and where "Back" goes. */
  function placedIds(w) {
    var m = {};
    (w.days || []).forEach(function (d) { (d.activities || []).forEach(function (id) { m[id] = '#/w/' + w.week + '/day/' + d.date; }); });
    (w.reviews || []).forEach(function (r) { (r.practice || []).forEach(function (id) { if (!m[id]) m[id] = '#/w/' + w.week + '/review/' + r.id; }); });
    return m;
  }
  /* ---------- What is really finished. A homework day is finished only when its one-try quiz is
     submitted AND its Homework Review is done. Opening a page does not count. ---------- */
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayReview(w, d) { return (w.reviews || []).filter(function (r) { return r.date === d.date; })[0]; }
  function dayHw(w, d) {
    var acts = {}; (w.activities || []).forEach(function (a) { acts[a.id] = a; });
    return (d.activities || []).map(function (id) { return acts[id]; }).filter(function (a) { return a && a.type === 'hwquiz'; });
  }
  function dayStatus(w, d) {
    if (d.kind !== 'homework') return null;
    var hw = dayHw(w, d);
    if (!hw.length) return null;
    var tries = hw.map(function (a) { return hwTries(w.week, a); });
    var quiz = tries.every(function (t) { return t.length > 0; });
    var started = tries.some(function (t) { return t.length > 0; }) || hw.some(function (a) { return !!lsGet(hwKeys(w.week, a.id).draft, null); });
    var r = dayReview(w, d), reviewed = !!(r && selfScore(r));
    var right = 0, total = 0;
    hw.forEach(function (a, n) { var last = tries[n][tries[n].length - 1]; total += last ? last.total : a.questions.length; if (last) right += last.right; });
    return { quiz: quiz, started: started, reviewed: reviewed, done: quiz, review: r, hw: hw, right: right, total: total, tries: tries };
  }
  function statusText(s) {
    if (!s) return '';
    if (s.done) return '✅ ' + L('Done', '完成') + ' · ' + s.right + ' / ' + s.total;
    if (s.started) return '🟠 ' + L('Started, not finished', '已开始，还没完成');
    return '⏳ ' + L('To do', '待做');
  }
  function kindLabel(d) { return d.kind === 'homework' ? '🏠 ' + L('Assigned homework', '布置的作业') : '📘 ' + L('Class with Roy', '和 Roy 老师上课'); }
  /* The "Today" card at the top of the home page: unfinished homework first (in date order), then today. */
  function todayCard() {
    var box = h('div', { class: 'card today' }, h('p', { class: 'muted' }, '…'));
    Promise.all(weekIds().map(function (id) { return loadWeek(id).catch(function () { return null; }); })).then(function (weeks) {
      var all = [];
      weeks.forEach(function (w) { if (w) (w.days || []).forEach(function (d) { if (!inBreak(d.date)) all.push({ w: w, d: d, s: dayStatus(w, d) }); }); });
      all.sort(function (a, b) { return a.d.date > b.d.date ? 1 : -1; });
      var today = todayISO();
      var late = all.filter(function (x) { return x.d.date < today && x.d.date >= (S.student.lateFrom || '') && x.s && !x.s.done && activeWork(x.d.date, today); });
      var now = all.filter(function (x) { return x.d.date === today; })[0];
      var next = all.filter(function (x) { return x.d.date > today && !inBreak(x.d.date); })[0];
      function row(x, lead) {
        var href = '#/w/' + x.w.week + '/day/' + x.d.date, go = x.s && x.s.started ? '▶️ ' + L('Continue', '继续') : '▶️ ' + L('Start', '开始');
        return h('div', { class: 'today-row' },
          h('div', { class: 'today-text' }, h('div', { class: 'today-lead' }, lead),
            h('div', { class: 'today-title' }, kindLabel(x.d) + ': ' + dayLabel(x.d.date)),
            x.d.title ? h('div', { class: 'small' }, tx(x.d.title)) : null,
            x.s ? h('div', { class: 'small' }, statusText(x.s)) : null),
          h('a', { class: 'btn big', href: href }, go));
      }
      clear(box);
      add(box, [h('h2', null, '📅 ' + L('Today', '今天') + ': ' + dayLabel(today)),
        late.length ? [h('div', { class: 'box hint' }, bi({ en: 'Please work in date order. Finish the earliest homework first.', zh: '请按日期顺序做。先完成最早的作业。' })),
          row(late[0], L('Do this first', '先做这个')),
          late.length > 1 ? h('p', { class: 'small muted' }, L('Then: ', '然后：') + late.slice(1).map(function (x) { return dayLabel(x.d.date); }).join(', ')) : null] : null,
        now ? row(now, L('Today', '今天')) : h('p', null, L('No homework or class today.', '今天没有作业，也没有课。')),
        !now && next ? row(next, L('Next', '下一个')) : null]);
    }).catch(function () { clear(box); });
    return box;
  }
  function reviewItems(r) { var out = []; (r.pages || []).forEach(function (pg) { (pg.items || []).forEach(function (it) { out.push({ page: pg, it: it }); }); }); return out; }
  function reviewCount(r) {
    var all = reviewItems(r), right = all.filter(function (x) { return x.it.ok; }).length;
    return { right: right, total: all.length, wrong: all.length - right };
  }
  function starLine(c) { return '⭐ ' + L(c.right + ' of ' + c.total + ' stars', c.total + ' 颗星里得了 ' + c.right + ' 颗'); }
  function reviewStatus(r, week) {
    if (r.auto && !hwSubmitted(week, r)) return '🔒 ' + L('Do the homework quiz first', '先做作业小测');
    if (r.done === false) return '⏳ ' + L('Not done yet', '还没做');
    if (r.missing) return '🟡 ' + L('Part checked', '部分已批改');
    return '✅ ' + L('Done', '完成');
  }
  function featureButtons(w) {
    var out = [];
    if (w.reviews && w.reviews.length) {
      out.push(h('a', { class: 'feature review', href: '#/w/' + w.week + '/reviews' },
        h('span', { class: 'fico', 'aria-hidden': 'true' }, '📋'),
        h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, T('hwReview')), h('span', { class: 'fsub' }, L('Go through each question together', '一题一题一起看')))));
    }
    (w.days || []).slice().sort(function (a, b) { return a.date > b.date ? 1 : -1; }).forEach(function (d) {
      var hw = d.kind === 'homework';
      out.push(h('a', { class: 'feature ' + (hw ? 'homework' : 'workbook'), href: '#/w/' + w.week + '/day/' + d.date },
        h('span', { class: 'fico', 'aria-hidden': 'true' }, hw ? '🏠' : '📘'),
        h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, (hw ? L('Homework', '作业') : L('Class with Roy', '和 Roy 老师上课')) + ': ' + dayLabel(d.date)),
          d.title ? h('span', { class: 'fsub' }, tx(d.title)) : null,
          hw && dayStatus(w, d) ? h('span', { class: 'fsub' }, statusText(dayStatus(w, d))) : null)));
    });
    return out.length ? h('div', { class: 'feature-row' }, out) : null;
  }
  /* Today's Main Book: the chapters taught on this day, copied as buttons into the day page. */
  function dayBook(d) {
    if (!d.book || !d.book.length) return null;
    var row = h('div', { class: 'feature-row' });
    loadBook().then(function (b) {
      d.book.forEach(function (code) {
        var ch = b.chapters.filter(function (c) { return c.code === code; })[0];
        if (!ch) return;
        row.appendChild(h('a', { class: 'feature book', href: '#/book/' + code, onclick: function () { S.returnTo = { hash: location.hash, label: dayName(d) + ': ' + dayLabel(d.date) }; } }, h('span', { class: 'fico' }, '📖'),
          h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, L("Today's Main Book", '今天的主课本') + ': ' + code), h('span', { class: 'fsub' }, tx(ch.title)))));
      });
    }).catch(function () {});
    return h('div', null, h('h2', { class: 'section-title' }, '📖 ' + L("Today's Main Book (teach this first)", '今天的主课本（先讲这个）')), row,
      h('h2', { class: 'section-title' }, '✏️ ' + L("Today's practice", '今天的练习')));
  }
  function dayName(d) { return d.kind === 'homework' ? L('Homework', '作业') : L('Class with Roy', '和 Roy 老师上课'); }
  function actTile(w, id) {
    var a = (w.activities || []).filter(function (x) { return x.id === id; })[0];
    if (!a) return null;
    return h('a', { class: 'tile', href: '#/w/' + w.week + '/' + a.id },
      h('span', { class: 'ico', 'aria-hidden': 'true' }, a.icon || ICONS[a.type] || '⭐'), h('span', null, tx(a.title)),
      a.subtitle ? h('span', { class: 'sub' }, tx(a.subtitle)) : null);
  }
  function renderDayOld(w, date) {
    var d = (w.days || []).filter(function (x) { return x.date === date; })[0];
    if (!d) return renderError();
    var ids = d.activities || [];
    var first = ids[0] && (w.activities || []).filter(function (x) { return x.id === ids[0]; })[0];
    var start = first && first.type === 'lesson' ? h('a', { class: 'feature workbook start', href: '#/w/' + w.week + '/' + first.id },
      h('span', { class: 'fico' }, '▶️'), h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, L('Start here: ', '从这里开始：') + tx(first.title)),
        h('span', { class: 'fsub' }, d.kind === 'homework' ? L('Read this first', '先读这个') : L('Go through this with Roy first', '先和 Roy 老师一起看')))) : null;
    show(backLink(), h('h1', null, (d.kind === 'homework' ? '🏠 ' : '📘 ') + dayName(d) + ': ' + dayLabel(date)),
      d.title ? h('h2', null, tx(d.title)) : null,
      d.message ? h('div', { class: 'box teach' }, bi(d.message)) : null,
      daySteps(w, d),
      dayBook(d),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', onclick: function () { shareLink(location.href, dayName(d) + ': ' + dayLabel(date)); } }, '🔗 ' + L('Share', '分享'))),
      start,
      h('div', { class: 'tiles' }, ids.slice(start ? 1 : 0).map(function (id) { return actTile(w, id); })));
  }
  function daySteps(w, d) {
    if (d.kind !== 'homework') {
      if (d.message) return null;   /* the day's own message already gives the class order */
      return h('div', { class: 'card steps' }, h('div', { class: 'steps-head' }, kindLabel(d)),
        h('ol', null, h('li', null, '📋 ' + L('Homework Review', '作业讲评')), h('li', null, '📖 ' + L('Main Book (below)', '主课本（下面）')),
          h('li', null, '✏️ ' + L('Workbook practice (below)', '练习册（下面）')), h('li', null, '🔁 ' + L('Review the workbook together', '一起讲评练习册'))));
    }
    var s = dayStatus(w, d);
    if (!s) return null;
    var quizHref = '#/w/' + w.week + '/' + s.hw[0].id, revHref = s.review ? '#/w/' + w.week + '/review/' + s.review.id : '#/w/' + w.week + '/reviews';
    var next = s.done ? h('div', { class: 'box ans' }, '✅ ' + L('All 4 steps are finished. Well done!', '4 步都完成了，真棒！'))
      : s.quiz ? h('a', { class: 'btn big', href: revHref }, L('Next: 📋 Homework Review', '下一步：📋 作业讲评'))
      : h('a', { class: 'btn big', href: quizHref }, s.started ? L('Next: continue the homework quiz', '下一步：继续作业小测') : L('After Learn and Practice: 🏠 homework quiz (one try)', '学习和练习之后：🏠 作业小测（只能做一次）'));
    function step(n, text, ok) { return h('li', { class: ok ? 'ok' : '' }, (ok ? '✅ ' : '') + text); }
    return h('div', { class: 'card steps' }, h('div', { class: 'steps-head' }, kindLabel(d) + '  ·  ' + statusText(s)),
      h('ol', null, step(1, '📖 ' + L('Learn: read today\'s Main Book chapters', '学习：读今天的主课本'), false),
        step(2, '✏️ ' + L('Practice: the activities below, in order', '练习：按顺序做下面的活动'), false),
        step(3, '🏠 ' + L('Quiz: the homework quiz, one try', '小测：作业小测，只能做一次'), s.quiz),
        step(4, '📋 ' + L('Review: check every answer and why in Homework Review', '讲评：在作业讲评里检查每个答案和原因'), s.reviewed)),
      h('div', { class: 'row center' }, next));
  }
  function selfScore(r) { return lsGet(key('rv_' + r.id), null); }
  function logTable(rows) {
    return h('table', { class: 'log' },
      h('tr', null, h('th', null, L('Homework', '作业')), h('th', null, L('Status', '状态')), h('th', null, L('Reviewed together', '一起讲评'))),
      rows.map(function (x) {
        var sc = selfScore(x.r);
        return h('tr', null,
          h('td', null, h('a', { href: '#/w/' + x.week + '/review/' + x.r.id }, dayLabel(x.r.date)), h('div', { class: 'small muted' }, tx(x.r.title))),
          h('td', null, reviewStatus(x.r, x.week)),
          h('td', null, sc ? '✅ ' + sc.right + ' / ' + sc.total : L('not yet', '还没有')));
      }));
  }
  function renderReviews(w) {
    var rows = (w.reviews || []).map(function (r) { return { r: r, week: w.week }; });
    show(backLink(), h('h1', null, '📋 ' + T('hwReview')),
      h('div', { class: 'box teach' }, bi({ en: 'Check your own homework, one day at a time, in date order. Answer first, then check the answer and the why, and score yourself. Understand and correct every mistake before class.', zh: '按日期顺序，一天一天地自己检查作业。先自己回答，再看答案和原因，然后给自己打分。上课前把每个错误都弄懂并改正。' })),
      h('div', { class: 'card' }, logTable(rows)),
      rows.map(function (x) {
        var sc = selfScore(x.r), n = reviewItems(x.r).length, locked = !hwSubmitted(w.week, x.r);
        return h('a', { class: 'feature review' + (locked ? ' locked' : ''), href: '#/w/' + w.week + '/review/' + x.r.id },
          h('span', { class: 'fico' }, locked ? '🔒' : '📝'),
          h('span', { class: 'ftext' }, h('span', { class: 'ftitle' }, dayLabel(x.r.date) + ': ' + tx(x.r.title)),
            h('span', { class: 'fsub' }, n + ' ' + L('questions', '道题') + (sc ? '  ·  ✅ ' + sc.right + ' / ' + sc.total : ''))));
      }));
  }
  function renderLog() {
    show(backLink(), h('p', { class: 'muted' }, '…'));
    Promise.all(weekIds().map(loadWeek)).then(function (weeks) {
      var rows = [];
      weeks.forEach(function (w) { (w.reviews || []).forEach(function (r) { rows.push({ r: r, week: w.week }); }); });
      rows.sort(function (a, b) { return a.r.date < b.r.date ? 1 : -1; });
      show(backLink(), h('h1', null, '📒 ' + T('hwLog')),
        h('div', { class: 'card' }, rows.length ? logTable(rows) : h('p', null, L('No homework yet.', '还没有作业。'))));
    }).catch(renderError);
  }
  /* Homework Review: go through each question together. Answer first, then reveal the answer and why, then score yourself. */
  function renderReview(w, id) {
    var r = (w.reviews || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return renderError();
    if (!hwSubmitted(w.week, r)) {
      var day = (w.days || []).filter(function (d) { return d.date === r.date; })[0];
      return show(backLink('#/w/' + w.week + '/reviews'), h('h1', null, '🔒 ' + dayLabel(r.date)),
        h('div', { class: 'box hint' }, bi({ en: 'Do this day\'s homework quiz first. Then come back here to check your answers and correct your mistakes.', zh: '先做这一天的作业小测。做完再回来检查答案、改正错误。' })),
        day ? h('div', { class: 'row center' }, h('a', { class: 'btn big', href: '#/w/' + w.week + '/day/' + day.date }, '🏠 ' + L('Go to the homework', '去做作业'))) : null);
    }
    var items = reviewItems(r);
    var st = keep('review', function () { return { i: 0, marks: {}, t0: Date.now() }; });
    var head = [backLink('#/w/' + w.week + '/reviews'), h('h1', null, '📝 ' + dayLabel(r.date)), h('h2', null, tx(r.title))];
    var area = h('div');
    show(head, r.message ? h('div', { class: 'box teach' }, bi(r.message)) : null, area);
    function one() {
      if (st.ended) return end();
      clear(area);
      var i = st.i, x = items[i], it = x.it, shown = false, picked = null;
      var fb = h('div');
      var opts = it.options ? it.options.map(function (o, k) {
        return h('button', { class: 'ansbtn c' + (k % 4), onclick: function () { if (shown) return; picked = k; reveal(); } }, h('span', { class: 'shape' }, SHAPES[k % 4]), h('span', null, OT(it, o)));
      }) : null;
      function reveal() {
        shown = true; clear(fb);
        var auto = opts && picked != null;
        if (auto) {
          var ok = picked === it.answer; st.marks[i] = ok;
          allColour(opts, ok);
          add(fb, h('div', { class: 'box ' + (ok ? 'ans pop' : 'bad') }, h('div', { class: ok ? 'praise' : 'oops' }, ok ? '✅ ' + praise() : '❌ ' + T('notQuite'))));
        }
        add(fb, h('div', { class: 'box ans' }, h('b', null, '✅ ' + L('Answer: ', '答案：')), rich(it.right),
            it.visual && !it.visualFirst && VIS[it.visual.type] ? h('div', { class: 'vis' }, VIS[it.visual.type](it.visual)) : null),
          it.why ? h('div', { class: 'box teach' }, h('b', null, T('why') + ': '), bi(it.why, true)) : null,
          it.whyWrong ? h('div', { class: 'box hint' }, h('b', null, '🤔 ' + L('Common mistake: ', '常见错误：')), bi(it.whyWrong, true)) : null);
        if (!auto) add(fb, h('div', { class: 'row center' },
          h('button', { class: 'btn big green', onclick: function () { st.marks[i] = true; go(1); } }, '✅ ' + L('I got it right', '我答对了')),
          h('button', { class: 'btn big yellow', onclick: function () { st.marks[i] = false; go(1); } }, '🔁 ' + L('Not yet', '还没对'))));
        else add(fb, h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: function () { go(1); } }, i + 1 < items.length ? T('next') : T('finish'))));
      }
      add(area, h('div', { class: 'card' },
        numStrip(items.length, i, function (k) { return st.marks[k] == null ? '' : st.marks[k] ? 'ok' : 'warn'; }, function (k) { st.i = k; window.scrollTo(0, 0); one(); }),
        h('div', { class: 'stats' }, h('span', null, (i + 1) + ' / ' + items.length), h('span', { class: 'small' }, tx(x.page.title))),
        it.n ? h('div', { class: 'muted small' }, it.n) : null,
        it.context ? h('div', { class: 'box teach' }, rich(it.context)) : null,
        h('div', { class: 'box q' }, QT(it)),
        it.visual && it.visualFirst && VIS[it.visual.type] ? h('div', { class: 'vis' }, VIS[it.visual.type](it.visual)) : null,
        opts ? h('div', { class: 'answers' }, opts) : h('div', { class: 'muted' }, L('Say or write your answer first.', '先说出或写下你的答案。')),
        opts ? null : h('div', { class: 'row center' }, h('button', { class: 'btn big blue', onclick: function () { if (!shown) reveal(); } }, '👀 ' + L('Show the answer', '看答案'))),
        fb,
        h('div', { class: 'row', style: 'justify-content:space-between;margin-top:16px' },
          h('button', { class: 'btn ghost', disabled: i === 0, onclick: function () { go(-1); } }, T('prev')),
          h('button', { class: 'btn ghost', onclick: function () { go(1); } }, L('Skip →', '跳过 →')))));
    }
    function go(d) { st.i += d; window.scrollTo(0, 0); if (st.i >= items.length) { st.i = items.length - 1; st.ended = true; return end(); } if (st.i < 0) st.i = 0; one(); }
    function end() {
      var marks = st.marks;
      var right = Object.keys(marks).filter(function (k) { return marks[k]; }).length, done = Object.keys(marks).length;
      if (!st.recorded) {
        st.recorded = true;
        lsSet(key('rv_' + r.id), { right: right, total: items.length, when: localTime() });
        record('Homework review ' + r.date, w.week, right, items.length, (Date.now() - st.t0) / 1000, Object.keys(marks).filter(function (k) { return !marks[k]; }).map(function (k) { return 'Q' + (+k + 1); }));
      }
      clear(area);
      add(area, h('div', { class: 'card center' }, h('h2', null, '🎉 ' + L('Review finished!', '讲评完成！')),
        h('div', { class: 'bigscore' }, right + ' / ' + items.length), h('p', null, L('You scored yourself. Well done for checking every question!', '这是你给自己打的分。每题都认真检查了，真棒！')),
        done < items.length ? h('p', { class: 'muted' }, L('Skipped: ', '跳过：') + (items.length - done)) : null,
        (r.practice || []).length ? [h('h3', null, '🔁 ' + L('Practise again', '再练一练')), h('div', { class: 'tiles' }, r.practice.map(function (pid) { return actTile(w, pid); }))] : null,
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: function () { st = keep('review', function () { return { i: 0, marks: {}, t0: Date.now() }; }, true); one(); } }, L('Go through again', '再看一遍')))));
    }
    one();
  }

  /* =========== HOMEWORK QUIZ: as many tries as she likes, every try timed and saved for Homework Review =========== */
  ACT.hwquiz = function (a, ctx, area) {
    var K = hwKeys(ctx.week, a.id), tries = hwTries(ctx.week, a);
    var st = lsGet(K.draft, null), qs = questionsForAttempt(a, st), tStart = 0, tick = null;
    var pos = keep('hw');   /* which question is on screen (kept when the language changes) */
    /* 25 Dec 2026 (Lawrence: tests are shuffled and timed, like Moodle and Canvas quizzes): every new try mixes the
       question order and the order of the choices. Answers are still saved by each question's own number and choice,
       so results, My results and the score sheet read them as before. The whole quiz has a time limit (about a minute
       a question, counted only while the quiz is open); at 0 it is sent in by itself. Pupils can jump to any number on
       the right, flag one to check later, and change any answer until they press Submit. */
    var LIMIT = Math.round((a.minutes || Math.max(3, qs.length)) * 60);
    var fixedOpts = /\b(all|none|both|neither) of (the )?(above|these)\b|\b[A-D] and [A-D]\b/i;
    function orders(t) {
      t.questionCount = qs.length;
      t.ans = t.ans || {}; t.time = t.time || {}; t.backs = t.backs || 0;
      if (!t.qord || t.qord.length !== qs.length) t.qord = a.shuffle === false ? qs.map(function (_, n) { return n; }) : shuffle(qs.map(function (_, n) { return n; }));
      t.oord = t.oord || {};
      qs.forEach(function (q, n) {
        if (t.oord[n] && t.oord[n].length === q.options.length) return;
        var idx = q.options.map(function (_, j) { return j; });
        t.oord[n] = a.shuffle === false || q.options.some(function (o) { return fixedOpts.test(String(o)); }) ? idx : shuffle(idx);
      });
      t.flag = t.flag || {};
    }
    function used() { var u = Object.keys(st.time || {}).reduce(function (x, n) { return x + (st.time[n] || 0); }, 0); return u + (tStart ? (Date.now() - tStart) / 1000 : 0); }
    function save() { lsSet(K.draft, st); }
    function stopClock() { if (tStart && st && pos) { var qn = st.qord ? st.qord[pos.i] : pos.i; st.time[qn] = Math.round((st.time[qn] || 0) + (Date.now() - tStart) / 1000); tStart = 0; save(); } clearInterval(tick); }
    function go(n) { stopClock(); if (n < pos.i) { st.backs++; save(); } pos.i = n; ask(); window.scrollTo(0, 0); }
    function begin() {
      if (!st) { qs = a.questions; LIMIT = Math.round((a.minutes || Math.max(3, qs.length)) * 60); st = { ans: {}, time: {}, backs: 0, typed: {}, shown: {}, started: localTime(), questionCount: qs.length }; orders(st); save(); }
      pos = keep('hw', function () { return { i: 0 }; }, true); ask();
    }
    S.cleanup = stopClock;
    if (st) { orders(st); save(); }
    if (st && pos) return ask();
    intro();
    function intro() {
      clear(area);
      var last = revisionAttempt(ctx.week, a, tries);
      add(area, h('div', { class: 'card center' },
        a.classQuiz ? h('div', { class: 'box teach', style: 'text-align:left' }, bi(a.dayQuiz ? dayQuizIntro(a, qs.length) : { en: 'Class quiz. Answer every question on your own first, then press Submit. The ones you get wrong come back at the end, and then we look at every answer together.', zh: '课堂小测。先自己答完每一题，再按“提交”。做错的题最后会再出现，然后我们一起看每道题。' })) :
        h('div', { class: 'box teach', style: 'text-align:left' }, bi({ en: 'You can do this homework as many times as you like. Every try is timed. When you press Submit, the try is saved in 📋 Homework Review with every question, your answer and the right answer.',
          zh: '这份作业可以做很多次。每次都会计时。按“提交”后，这一次会保存在“📋 作业讲评”里，有每道题、你的答案和正确答案。' })),
        h('p', { class: 'muted', style: 'font-weight:700' }, '⏳ ' + L(qs.length + ' questions in ' + Math.round(LIMIT / 60) + ' minutes. The questions and choices are mixed up every try. Tap a number on the right to go back and change an answer before you press Submit.', qs.length + ' 题，' + Math.round(LIMIT / 60) + ' 分钟。每次题目和选项的顺序都会打乱。按右边的题号可以回去改答案，再按“提交”。')),
        last ? h('p', { class: 'muted' }, L('Tries so far: ', '已做次数：') + tries.length + '  ·  ' + L('Last try: ', '上一次：') + last.when + '  ·  ' + last.right + ' / ' + last.total + '  ·  ⏱️ ' + fmtTime(last.secs)) : null,
        h('div', { class: 'row center' },
          (!st && revisionPending(ctx.week,a,last)) ? revisionLink(ctx.week,a) : h('button', { class: 'btn big', onclick: begin }, st ? '▶️ ' + L('Continue this try', '继续这一次') : last ? '🔁 ' + L('Try again', '再做一次') : '▶️ ' + T('start')),
          tries.length ? h('a', { class: 'btn ghost', href: tryHref(ctx.week, a.id, tries.length) }, '📋 ' + L('Review my last try', '看上一次的讲评')) : null)));
    }
    function ask() {
      clear(area); clearInterval(tick);
      orders(st);
      var i = pos.i, qi = st.qord[i], q = qs[qi], oo = st.oord[qi], clock = h('span', { class: 'hw-clock' }, '⏳ ' + fmtTime(Math.max(0, LIMIT - used())));
      tStart = Date.now();
      tick = setInterval(function () {
        var l = LIMIT - used();
        clock.textContent = '⏳ ' + fmtTime(Math.max(0, l)) + ' ' + L('left', '剩余'); clock.classList.toggle('low', l <= 60);
        if (l <= 0) { clearInterval(tick); submit(true); }
      }, 500);
      st.typed = st.typed || {}; st.shown = st.shown || {};
      var btns = oo.map(function (oi, j) {
        return h('button', { class: 'ansbtn c' + (j % 4) + (st.ans[qi] === oi ? ' chosen' : ''), onclick: function () {
          st.ans[qi] = oi; delete st.typed[qi]; save(); btns.forEach(function (b, n) { b.classList.toggle('chosen', n === j); });
          var cell = strip && strip.querySelectorAll('.num')[i]; if (cell) cell.classList.add('done');
          count.textContent = '✏️ ' + Object.keys(st.ans).length + ' ' + L('answered', '已答');
        } }, h('span', { class: 'shape' }, SHAPES[j % 4]), h('span', null, OT(q, q.options[oi])));
      });
      var answered = Object.keys(st.ans).length, count = h('span', null, '✏️ ' + answered + ' ' + L('answered', '已答'));
      var strip = numStrip(qs.length, i, function (n) { var o = st.qord[n]; return (st.ans[o] != null ? 'done' : '') + (st.flag[o] ? ' flag' : ''); }, go);
      if (strip) strip.classList.add('hw-index');
      var flagBtn = h('button', { class: 'btn ghost small' + (st.flag[qi] ? ' on' : ''), onclick: function () {
        st.flag[qi] = !st.flag[qi]; save(); flagBtn.classList.toggle('on', !!st.flag[qi]);
        flagBtn.textContent = st.flag[qi] ? '🚩 ' + L('Flagged to check', '已标记') : '🏳️ ' + L('Flag to check later', '标记，稍后再看');
        var cell = strip && strip.querySelectorAll('.num')[i]; if (cell) cell.classList.toggle('flag', !!st.flag[qi]);
      } }, st.flag[qi] ? '🚩 ' + L('Flagged to check', '已标记') : '🏳️ ' + L('Flag to check later', '标记，稍后再看'));
      /* 25 Dec 2026 (Lawrence's test rule): in a homework or module quiz the child types the answer first (forgiving marking, the
         shared AnswerCheck from the class sites). "Show choices" brings back the buttons. A question that was
         answered with a button, or that cannot be typed, shows the buttons. */
      var typing = canType(q) && !st.shown[qi] && !(st.ans[qi] != null && st.ans[qi] >= 0 && st.typed[qi] == null);
      var answerArea = typing ? typeBox(q, qi, function () { count.textContent = '✏️ ' + Object.keys(st.ans).length + ' ' + L('answered', '已答');
        var cell = strip && strip.querySelectorAll('.num')[i]; if (cell) cell.classList.toggle('done', st.ans[qi] != null); }) : h('div', { class: 'answers' }, btns);
      var side = strip ? h('div', { class: 'hw-side' }, h('div', { class: 'hw-side-t' }, '🔢 ' + L('Questions', '题号')), strip,
        h('div', { class: 'muted small' }, L('Tap a number to go back and change it.', '按题号可以回去修改。'))) : null;
      add(area, h('div', { class: 'card hw-test' },
        h('div', { class: 'stats' }, h('span', null, (i + 1) + ' / ' + qs.length), clock, count),
        h('div', { class: 'hw-wrap' }, h('div', { class: 'hw-main' },
        q.context ? h('div', { class: 'box teach' }, rich(q.context)) : null, q.clue ? clueFig(q.clue) : null,
        h('div', { class: 'box q' }, QT(q)),
        answerArea,
        h('div', { class: 'row center', style: 'margin-top:10px' }, flagBtn),
        h('div', { class: 'row', style: 'justify-content:space-between;margin-top:16px' },
          h('button', { class: 'btn ghost', disabled: i === 0, onclick: function () { go(i - 1); } }, T('prev')),
          i + 1 < qs.length ? h('button', { class: 'btn big', onclick: function () { go(i + 1); } }, T('next')) : null,
          h('button', { class: 'btn big green', onclick: function () { submit(false); } }, '📨 ' + L('Submit', '提交')))), side)));
      fitNewQuestionClue(area, q.clue);
    }
    /* Typeable only when the question makes sense without the choices, and the forgiving checker can tell every
       choice apart (so "its" / "it's", "x > 5" / "x = 5" or "Daisy's" / "Daisys'" stay as buttons). */
    function canType(q) {
      if (typeof AnswerCheck === 'undefined' || !q.options || q.options[q.answer] == null) return false;
      if (!AnswerCheck.typeable(String(q.q), String(q.options[q.answer]))) return false;
      if (/\b(which (one|is right|is correct|is best|is the best|is wrong|of)|these|the following|above|below|choose|pick)\b/i.test(String(q.q))) return false;
      return q.options.every(function (o, j) { return typedPick(q, String(o)) === j; });
    }
    /* Typed text -> the option it means: the right one, a wrong one, or -1 (makes sense as none of them). */
    function typedPick(q, text) {
      var ops = q.options.map(String);
      function others(j) { return ops.filter(function (o, n) { return n !== j; }); }
      var variants = q.answerVariants || [];
      /* Reviewed exact variants, including the translated correct choice, are safe; never match a distractor. */
      var normalize = function (t) { return String(t).trim().toLowerCase().replace(/\s+/g, ' '); };
      var typed = normalize(text), wrongVariants = others(q.answer).reduce(function (out, o) { return out.concat([o, q.ozh && q.ozh[o] || o]); }, []);
      /* Reject a precise translated distractor before permissive numeric matching drops its direction or unit. */
      var exactChoices = ops.map(function(o,j){return normalize(o) === typed || (q.ozh && q.ozh[o] && normalize(q.ozh[o]) === typed) ? j : -1;}).filter(function(j){return j >= 0;});
      if (exactChoices.length === 1) return exactChoices[0];
      if (exactChoices.length > 1) return -1;
      if (variants.some(function (v) { return normalize(v) === typed; }) && !wrongVariants.some(function (v) { return normalize(v) === typed; })) return q.answer;
      if (AnswerCheck.match(text, ops[q.answer], { wrongs: others(q.answer), alts: variants })) return q.answer;
      for (var j = 0; j < ops.length; j++) if (j !== q.answer && AnswerCheck.match(text, ops[j], { wrongs: others(j) })) return j;
      return -1;
    }
    function typeBox(q, i, changed) {
      var inp = h('input', { type: 'text', class: 'spell-input', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false',
        placeholder: dual() ? 'Type your answer · 输入你的答案' : 'Type your answer', 'aria-label': 'Type your answer' });
      inp.value = st.typed[i] || '';
      inp.addEventListener('input', function () {
        var t = inp.value.trim();
        if (!t) { delete st.typed[i]; delete st.ans[i]; }
        else { st.typed[i] = t; st.ans[i] = typedPick(q, t); }
        save(); changed();
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (pos.i + 1 < qs.length) go(pos.i + 1); else submit(false); } });
      return h('div', { class: 'answers' },
        h('div', { class: 'muted small', style: 'font-weight:700' }, '✏️ ', E('Type your answer. Small spelling slips are fine. It is saved as you type.', '输入你的答案。小的拼写错误没关系。边输入边保存。')),
        inp,
        h('div', { class: 'row center', style: 'margin-top:10px' },
          h('button', { class: 'btn ghost', onclick: function () { stopClock(); st.shown[i] = true; save(); ask(); } }, '🔘 ' + L('Show choices', '显示选项'))));
    }
    function submit(timeUp) {
      if (!st) return;
      var left = qs.length - Object.keys(st.ans).length;
      var flagged = (st.qord || []).map(function (o, p) { return st.flag && st.flag[o] ? p + 1 : 0; }).filter(Boolean);
      if (!timeUp && (left || flagged.length) && !confirm((left ? L(left + ' question(s) have no answer. ', '还有 ' + left + ' 题没答。') : '') +
        (flagged.length ? L('Flagged to check: ' + flagged.join(', ') + '. ', '标记的题：' + flagged.join('、') + '。') : '') + L('Submit anyway?', '确定提交吗？'))) return;
      stopClock();
      if (timeUp) alert(L('⏰ Time is up! Your quiz has been sent in.', '⏰ 时间到！小测已提交。'));
      var t = makeTry(a, st, localTime()); t.revisionBank=revisionBank(qs);
      st = null; lsSet(K.draft, null);
      var detail = qs.map(function (q, n) { return 'Q' + (n + 1) + ':' + (t.ans[n] == null ? '-' : t.ans[n] < 0 ? '?' : String.fromCharCode(65 + t.ans[n])) + (t.ans[n] === q.answer ? 'ok' : 'x') + ' ' + (t.time[n] || 0) + 's'; });
      detail.unshift('try ' + tries.length);
      if (t.backs) detail.push('went back ' + t.backs + 'x');
      detail.push('aid:' + a.id); detail.push('bank:' + t.revisionBank);
      t.id = record((a.dayQuiz && /^Day quiz/.test((a.title && a.title.en) || '') ? 'Day quiz: ' : a.classQuiz ? 'Class quiz: ' : 'Homework: ') + ctx.en, ctx.week, t.right, t.total, t.secs, detail, hwWrong(a, t));
      var mine = lsGet(K.tries, []); mine.push(t); lsSet(K.tries, mine);
      tries = hwTries(ctx.week, a);
      done(t);
    }
    function done(t) {
      clear(area); window.scrollTo(0, 0);
      add(area, h('div', { class: 'card center' }, h('h2', null, '✅ ' + (a.classQuiz ? L('Quiz submitted', '小测已提交') : L('Homework submitted', '作业已提交'))),
        h('div', { class: 'bigscore' }, t.right + ' / ' + t.total),
        h('p', { class: 'praise' }, t.right === t.total ? praise() : L('Well done for finishing! Now look at every answer in Homework Review.', '完成了，真棒！现在去作业讲评看看每道题。')),
        h('p', { class: 'muted small' }, L('Try ', '第 ') + tries.length + L('', ' 次') + '  ·  ' + t.when + '  ·  ⏱️ ' + fmtTime(t.secs)),
        t.right < t.total ? h('div', { class: 'box teach', style: 'text-align:left' }, E('Review the lesson, correct the missed questions, then retake the full quiz.', '复习课程，改正错题，再重做完整测验。')) : null,
        h('div', { class: 'row center' },
          t.right < t.total ? (S.who==='roy' ? h('button',{class:'btn ghost',onclick:function(){retryWrong(t);}},E('Review wrong answers','复习错题')) : revisionLink(ctx.week,a)) : null,
          h('a', { class: 'btn ' + (t.right < t.total ? 'ghost' : 'big'), href: tryHref(ctx.week, a.id, tries.length) }, '📋 ' + L('See every answer', '看每道题的答案')),
          (!revisionPending(ctx.week,a,t)) ? h('button', { class: 'btn ghost', onclick: begin }, '🔁 ' + L('Try again', '再做一次')) : null,
          h('a', { class: 'btn ghost', href: (ctx && ctx.back) || '#/' }, (ctx && ctx.back && ctx.back !== '#/') ? L('Back to this day', '回到这一天') : L('Back to Today', '回到今天')))));
    }
    /* 7 Dec 2026: after a try, the wrong ones come back one by one (with the why) until every one is right */
    function retryWrong(t) {
      var queue = qs.map(function (q, n) { return n; }).filter(function (n) { return t.ans[n] !== qs[n].answer; });
      var total = queue.length, firstGo = 0, tries2 = 0, seen = {};
      function one() {
        clear(area); window.scrollTo(0, 0);
        if (!queue.length) {
          record('Wrong ones again: ' + ctx.en, ctx.week, firstGo, total, 0, ['aid:' + a.id, 'answers given ' + tries2], []);
          add(area, h('div', { class: 'card center' }, h('h2', null, '🌟 ' + L('All fixed!', '全部改对了！')),
            h('p', { class: 'praise' }, L('You got every wrong one right in the end. ', '错题最后全都做对了。') + praise()),
            h('p', { class: 'muted' }, L('Right the first time this round: ', '这一轮一次就对：') + firstGo + ' / ' + total),
            h('div', { class: 'row center' },
              h('a', { class: 'btn big', href: tryHref(ctx.week, a.id, tries.length) }, '📋 ' + L('See every answer', '看每道题的答案')),
              h('a', { class: 'btn ghost', href: (ctx && ctx.back) || '#/' }, backName((ctx && ctx.back) || '#/')))));
          return;
        }
        var n = queue[0], q = qs[n], fb = h('div', null), done1 = false;
        var btns = q.options.map(function (o, j) {
          return h('button', { class: 'ansbtn c' + (j % 4), onclick: function () {
            if (done1) return; done1 = true; tries2++;
            var ok = j === q.answer; allColour(btns, ok);
            queue.shift();
            if (ok) { if (!seen[n]) firstGo++; } else { seen[n] = 1; queue.push(n); }
            add(fb, h('div', { class: 'box ' + (ok ? 'ans pop' : 'bad') },
              h('div', { class: ok ? 'praise' : 'oops' }, ok ? '⭐ ' + praise() : T('notQuite') + ' ' + L('It will come back at the end.', '它会在最后再出现。')),
              !ok ? h('div', { class: 'q-text' }, '✅ ', OT(q, q.options[q.answer])) : null,
              whyBox(q, q.options[j], 'why-box')),
              h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: one }, queue.length ? T('next') : T('finish'))));
            fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          } }, h('span', { class: 'shape' }, SHAPES[j % 4]), h('span', null, OT(q, o)));
        });
        add(area, h('div', { class: 'card' },
          h('div', { class: 'stats' }, h('span', null, '🔁 ' + L('Wrong ones again', '再做错题')), h('span', null, L('Left: ', '还剩：') + queue.length)),
          q.context ? h('div', { class: 'box teach' }, rich(q.context)) : null, q.clue ? clueFig(q.clue) : null,
          h('div', { class: 'box q' }, QT(q)),
          h('div', { class: 'answers' }, btns), fb));
      }
      one();
    }
  };

  /* =========== TEACHING LESSON (slides with moving pictures) =========== */
  var SVGNS = 'http://www.w3.org/2000/svg', svgUid = 0;
  function sv(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    for (var k in attrs || {}) el.setAttribute(k, attrs[k]);
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null) continue; el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return el;
  }
  var anims = [];
  function every(ms, fn) {
    /* Educational motion remains, but weak devices render at most 10 updates per second. */
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { fn(); return null; }
    var t = setInterval(function () { if (!document.hidden) fn(); }, Math.max(100, ms));
    anims.push(t); return t;
  }
  function stopAnims() { anims.forEach(clearInterval); anims = []; }
  function arrowDefs(color) {
    var id = 'ah' + (++svgUid);
    var defs = sv('defs', null, sv('marker', { id: id, viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' },
      sv('path', { d: 'M0,0 L10,5 L0,10 z', fill: color || '#1b2a6b' })));
    return { defs: defs, url: 'url(#' + id + ')' };
  }
  function wavePath(amp, cycles, phase, x0, x1, y0) {
    var d = '';
    for (var x = x0; x <= x1; x += 4) {
      var y = y0 - amp * Math.sin(2 * Math.PI * cycles * (x - x0) / (x1 - x0) + phase);
      d += (x === x0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
    }
    return d;
  }
  function label(x, y, text, opts) {
    opts = opts || {};
    return sv('text', { x: x, y: y, 'text-anchor': opts.anchor || 'middle', 'font-size': opts.size || 20, 'font-weight': '700', fill: opts.color || '#1b2a6b' }, text);
  }
  var VIS = {};
  /* A labelled transverse wave: crest, trough, rest position, amplitude, wavelength. Optional moving dot shows the up-and-down vibration. */
  VIS.wave = function (v) {
    var W = 640, H = 300, y0 = 150, amp = v.amp || 70, cyc = v.cycles || 2, x0 = 30, x1 = 610;
    var a = arrowDefs('#c2255c');
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg', role: 'img', 'aria-label': 'wave diagram' }, a.defs);
    svg.appendChild(sv('line', { x1: x0, y1: y0, x2: x1, y2: y0, stroke: '#8a94a8', 'stroke-dasharray': '6 6', 'stroke-width': 2 }));
    var path = sv('path', { d: wavePath(amp, cyc, 0, x0, x1, y0), fill: 'none', stroke: v.color || '#1c7ed6', 'stroke-width': 5, 'stroke-linecap': 'round' });
    svg.appendChild(path);
    var crest1 = x0 + (x1 - x0) * 0.25 / cyc, crest2 = x0 + (x1 - x0) * 1.25 / cyc, trough = x0 + (x1 - x0) * 0.75 / cyc;
    if (v.labels) {
      svg.appendChild(label(crest1, y0 - amp - 14, L('crest', '波峰')));
      svg.appendChild(label(trough, y0 + amp + 30, L('trough', '波谷')));
      svg.appendChild(label(x1 - 4, y0 - 10, L('rest position', '平衡位置'), { anchor: 'end', size: 16, color: '#5c6475' }));
      svg.appendChild(sv('line', { x1: crest2, y1: y0, x2: crest2, y2: y0 - amp + 4, stroke: '#c2255c', 'stroke-width': 3, 'marker-end': a.url, 'marker-start': a.url }));
      svg.appendChild(label(crest2 + 12, y0 - amp / 2, L('amplitude', '振幅'), { anchor: 'start', color: '#c2255c' }));
      var yW = Math.max(18, y0 - amp - 48);
      svg.appendChild(sv('line', { x1: crest1, y1: yW, x2: crest2, y2: yW, stroke: '#2f9e44', 'stroke-width': 3, 'marker-end': a.url, 'marker-start': a.url }));
      svg.appendChild(sv('line', { x1: crest1, y1: yW, x2: crest1, y2: y0 - amp, stroke: '#2f9e44', 'stroke-dasharray': '4 4' }));
      svg.appendChild(sv('line', { x1: crest2, y1: yW, x2: crest2, y2: y0 - amp, stroke: '#2f9e44', 'stroke-dasharray': '4 4' }));
      svg.appendChild(label((crest1 + crest2) / 2, yW - 8, L('wavelength', '波长'), { color: '#2f9e44' }));
    }
    if (v.animate) {
      var phase = 0, dotX = v.dot ? 330 : null, dot = null;
      if (dotX) {
        dot = sv('circle', { r: 11, cx: dotX, cy: y0, fill: '#e8590c', stroke: '#fff', 'stroke-width': 3 });
        svg.appendChild(dot);
        svg.appendChild(label(dotX + 20, 28, '↕ ' + L('vibrates up and down', '上下振动'), { anchor: 'start', size: 17, color: '#e8590c' }));
        svg.appendChild(sv('line', { x1: 40, y1: H - 18, x2: 220, y2: H - 18, stroke: '#1b2a6b', 'stroke-width': 3, 'marker-end': arrowUrl(svg) }));
        svg.appendChild(label(230, H - 12, L('wave travels this way', '波向这边传播'), { anchor: 'start', size: 17 }));
      }
      every(40, function () {
        phase -= 0.12;
        path.setAttribute('d', wavePath(amp, cyc, phase, x0, x1, y0));
        if (dot) dot.setAttribute('cy', (y0 - amp * Math.sin(2 * Math.PI * cyc * (dotX - x0) / (x1 - x0) + phase)).toFixed(1));
      });
    }
    return svg;
  };
  function arrowUrl(svg) { var a = arrowDefs('#1b2a6b'); svg.insertBefore(a.defs, svg.firstChild); return a.url; }
  /* Two or three small moving waves to compare (pitch or loudness). */
  VIS.compare = function (v) {
    var box = h('div', { class: 'compare' });
    (v.items || []).forEach(function (it) {
      var svg = sv('svg', { viewBox: '0 0 640 140', class: 'vis-svg small' });
      svg.appendChild(sv('line', { x1: 20, y1: 70, x2: 620, y2: 70, stroke: '#c5cbd8', 'stroke-dasharray': '5 5' }));
      var p = sv('path', { fill: 'none', stroke: it.color || '#1c7ed6', 'stroke-width': 5, 'stroke-linecap': 'round' });
      svg.appendChild(p);
      var ph = 0;
      p.setAttribute('d', wavePath(it.amp, it.cycles, 0, 20, 620, 70));
      every(40, function () { ph -= 0.1; p.setAttribute('d', wavePath(it.amp, it.cycles, ph, 20, 620, 70)); });
      box.appendChild(h('div', { class: 'compare-item' }, h('div', { class: 'compare-label' }, it.icon ? it.icon + ' ' : '', bi(it.label)), svg,
        it.sound ? h('button', { class: 'btn ghost', onclick: function () { beep(it.sound.hz, it.sound.vol); } }, '🔊 ' + L('Hear it', '听一听')) : null));
    });
    return box;
  };
  /* Longitudinal wave: coils squash together (compression) and spread out (rarefaction) as the wave moves. */
  VIS.longitudinal = function (v) {
    var W = 640, H = 230, n = 46, lines = [], ph = 0;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg', role: 'img', 'aria-label': 'longitudinal wave' });
    for (var i = 0; i < n; i++) { var l = sv('line', { y1: 40, y2: 140, stroke: '#1c7ed6', 'stroke-width': 4, 'stroke-linecap': 'round' }); lines.push(l); svg.appendChild(l); }
    var u = arrowUrl(svg);
    svg.appendChild(sv('line', { x1: 40, y1: 190, x2: 220, y2: 190, stroke: '#1b2a6b', 'stroke-width': 3, 'marker-end': u }));
    svg.appendChild(label(230, 196, L('wave travels this way', '波向这边传播'), { anchor: 'start', size: 17 }));
    svg.appendChild(label(W / 2, 222, '↔ ' + L('particles vibrate in the SAME direction', '粒子振动方向和传播方向相同'), { size: 16, color: '#e8590c' }));
    var cLab = label(0, 28, L('compression', '密部'), { color: '#c2255c', size: 17 });
    var rLab = label(0, 28, L('rarefaction', '疏部'), { color: '#2f9e44', size: 17 });
    if (v.labels !== false) { svg.appendChild(cLab); svg.appendChild(rLab); }
    function draw() {
      var xs = [];
      for (var i = 0; i < n; i++) { var x0 = 30 + i * (580 / (n - 1)); xs.push(x0 + 30 * Math.sin(2 * Math.PI * 2 * i / n + ph)); }
      xs.forEach(function (x, i) { lines[i].setAttribute('x1', x.toFixed(1)); lines[i].setAttribute('x2', x.toFixed(1)); });
      var best = 1e9, bi2 = 0, worst = -1, wi = 0;
      for (var j = 8; j < n - 8; j++) { var gap = xs[j + 1] - xs[j - 1]; if (gap < best) { best = gap; bi2 = j; } if (gap > worst) { worst = gap; wi = j; } }
      cLab.setAttribute('x', xs[bi2].toFixed(1)); rLab.setAttribute('x', xs[wi].toFixed(1));
    }
    draw();
    every(50, function () { ph -= 0.08; draw(); });
    return svg;
  };
  /* A row of people doing a stadium wave: each person only stands up and sits down, but the wave travels along. */
  VIS.stadium = function (v) {
    var row = h('div', { class: 'stadium' }), people = [], ph = 0;
    for (var i = 0; i < 11; i++) { var p = h('span', { class: 'person' + (v.icon ? '' : ' drawn') }, v.icon || ''); people.push(p); row.appendChild(p); }
    every(60, function () {
      ph += 0.18;
      people.forEach(function (p, i) { var up = Math.max(0, Math.sin(ph - i * 0.6)); p.style.transform = 'translateY(' + (-34 * up).toFixed(1) + 'px)'; });
    });
    return h('div', null, row, h('div', { class: 'compare-label center' }, bi(v.caption)));
  };
  /* Steps joined by arrows, one lights up at a time (e.g. the path of sound through the ear). */
  VIS.flow = function (v) {
    var chips = (v.steps || []).map(function (s, si) { return h('div', { class: 'flow-step' }, h('div', { class: 'flow-ico' + (s.icon ? '' : ' num') }, s.icon || String(si + 1)), h('div', { class: 'flow-text' }, bi(s))); });
    var row = h('div', { class: 'flow' });
    chips.forEach(function (c, i) { row.appendChild(c); if (i < chips.length - 1) row.appendChild(h('div', { class: 'flow-arrow', 'aria-hidden': 'true' }, '➜')); });
    var k = 0;
    every(1100, function () { chips.forEach(function (c, i) { c.classList.toggle('lit', i === k); }); k = (k + 1) % chips.length; });
    return row;
  };
  var ATOM = { d: '#343a40', w: '#ffffff', r: '#e03131', b: '#1c7ed6', y: '#fab005', g: '#2f9e44' };
  VIS.particles = function (v) {
    return h('div', { class: 'pbox-grid' }, (v.boxes || []).map(function (bx, bi) {
      var W = 220, H = 170, longest = Math.max.apply(null, (bx.items || ['d']).map(function (x) { return x.length; })), R = longest >= 3 ? 9.5 : 13;
      var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg particle-box', role: 'img', 'aria-label': enText(bx.label) });
      svg.appendChild(sv('rect', { x: 3, y: 3, width: W - 6, height: H - 6, rx: 14, fill: '#fff', stroke: '#1b2a6b', 'stroke-width': 3 }));
      var items = bx.items || [], n = items.length, cols = bx.cols || (n <= 4 ? 2 : 3), rows = Math.ceil(n / cols);
      items.forEach(function (it, k) {
        var c = k % cols, r = Math.floor(k / cols);
        var cx = 22 + ((W - 44) / cols) * (c + 0.5) + ((r % 2) && !bx.neat ? 6 : -2), cy = (H / rows) * (r + 0.5) + ((k * 7) % 3 - 1) * (bx.neat ? 0 : 5);
        var len = it.length, start = cx - (len - 1) * R * 0.85;
        it.split('').forEach(function (a, j) {
          svg.appendChild(sv('circle', { cx: (start + j * R * 1.7).toFixed(1), cy: cy.toFixed(1), r: R, fill: ATOM[a] || '#888', stroke: '#1b2a6b', 'stroke-width': 2.5 }));
        });
      });
      return h('div', { class: 'pbox-item' }, svg, bx.label ? h('div', { class: 'compare-label center' }, bi2(bx.label)) : null);
    }));
  };
  function bi2(v) { return bi(v); }
  VIS.emoji = function (v) {
    return h('div', { class: 'emoji-grid' }, (v.items || []).map(function (it) {
      return h('div', { class: 'emoji-card' + (it.icon ? '' : ' plain') }, it.icon ? h('div', { class: 'emoji-big' }, it.icon) : null, h('div', { class: 'emoji-label' }, bi(it)));
    }));
  };
  VIS.img = function (v) {
    return h('figure', { class: 'slide-img' }, learningImage(v.src, tx(v.caption || '')), v.caption ? h('figcaption', null, bi(v.caption)) : null);
  };
  VIS.formula = function (v) {
    return h('div', { class: 'formula' }, h('div', { class: 'formula-main' }, bi(v.main, true)), v.example ? h('div', { class: 'formula-ex' }, bi(v.example, true)) : null);
  };
  /* Picture-book textures for rock layers, drawn on top of the layer colour.
     bricks = limestone, dots = sandstone, stripes = shale, speckle = granite or old rock. Same pattern every time. */
  function rockTexture(svg, kind, x, y, w, hgt) {
    if (!kind) return;
    var g = sv('g', { opacity: .55 }), k, n = 0;
    if (kind === 'bricks') {
      for (var row = 0; row * 22 < hgt; row++) {
        g.appendChild(sv('line', { x1: x, y1: y + row * 22, x2: x + w, y2: y + row * 22, stroke: '#868e96', 'stroke-width': 2 }));
        for (k = (row % 2) * 30; k < w; k += 60) g.appendChild(sv('line', { x1: x + k, y1: y + row * 22, x2: x + k, y2: Math.min(y + hgt, y + row * 22 + 22), stroke: '#868e96', 'stroke-width': 2 }));
      }
    } else if (kind === 'dots') {
      for (k = 0; k < w * hgt / 260; k++) { n = (k * 7919) % 10007; g.appendChild(sv('circle', { cx: x + 6 + n % (w - 12), cy: y + 5 + (n * 31) % (hgt - 10), r: 1.8, fill: '#7a5c2e' })); }
    } else if (kind === 'stripes') {
      for (k = 8; k < hgt; k += 9) g.appendChild(sv('path', { d: 'M' + x + ',' + (y + k) + ' q ' + w / 4 + ',-4 ' + w / 2 + ',0 t ' + w / 2 + ',0', fill: 'none', stroke: '#212529', 'stroke-width': 1.5 }));
    } else if (kind === 'speckle') {
      var cols = ['#495057', '#f8f9fa', '#e599f7', '#343a40'];
      for (k = 0; k < w * hgt / 120; k++) { n = (k * 6151) % 9973; g.appendChild(sv('rect', { x: x + 4 + n % (w - 10), y: y + 4 + (n * 17) % (hgt - 9), width: 5, height: 4, fill: cols[k % 4] })); }
    }
    svg.appendChild(g);
  }
  /* A picture-book soil profile: grass on top, leaf litter, dark topsoil with roots and a worm,
     subsoil with specks, weathered rock at the bottom. Labels on the right with lines pointing in. */
  VIS.soil = function (v) {
    var W = 640, H = 470, bx = 30, bw = 300, top = 60, Ls = v.layers || [], hs = v.heights || [40, 110, 110, 120];
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg', role: 'img', 'aria-label': 'soil profile' });
    var fills = ['#4a2f17', '#6b4423', '#c98b4f', '#adb5bd'], y = top, mids = [];
    hs.forEach(function (hh, k) {
      svg.appendChild(sv('rect', { x: bx, y: y, width: bw, height: hh, fill: (Ls[k] && Ls[k].color) || fills[k] }));
      mids.push(y + hh / 2); y += hh;
    });
    var yO = top, yA = top + hs[0], yB = yA + hs[1], yC = yB + hs[2], i, n;
    // O: leaf litter
    for (i = 0; i < 18; i++) { n = (i * 53) % 280; svg.appendChild(sv('ellipse', { cx: bx + 12 + n, cy: yO + 10 + (i * 7) % (hs[0] - 16), rx: 9, ry: 4, fill: i % 3 ? '#a0522d' : '#d9a441', transform: 'rotate(' + ((i * 37) % 60 - 30) + ' ' + (bx + 12 + n) + ' ' + (yO + 10 + (i * 7) % (hs[0] - 16)) + ')' })); }
    // A: roots and a worm
    for (i = 0; i < 6; i++) { var rx = bx + 30 + i * 48; svg.appendChild(sv('path', { d: 'M' + rx + ',' + yA + ' q 8,25 -4,50 q -6,20 6,' + (30 + (i % 3) * 10), fill: 'none', stroke: '#e9d8a6', 'stroke-width': 2 })); }
    svg.appendChild(sv('path', { d: 'M' + (bx + 180) + ',' + (yA + 70) + ' q 15,-14 30,0 t 30,0', fill: 'none', stroke: '#f783ac', 'stroke-width': 8, 'stroke-linecap': 'round' }));
    var seed = 12345;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < 40; i++) svg.appendChild(sv('circle', { cx: bx + 5 + rnd() * (bw - 10), cy: yA + 5 + rnd() * (hs[1] - 10), r: 1.6, fill: '#3b2412' }));
    // B: specks and small stones
    for (i = 0; i < 70; i++) svg.appendChild(sv('circle', { cx: bx + 5 + rnd() * (bw - 10), cy: yB + 5 + rnd() * (hs[2] - 10), r: i % 9 ? 1.8 : 5, fill: i % 9 ? '#8a5a2b' : '#868e96' }));
    // C: weathered rock pieces, in a loose grid so they fill the layer
    for (i = 0; i < 15; i++) {
      var cxr = bx + 26 + (i % 5) * ((bw - 52) / 4) + (rnd() - .5) * 16, cyr = yC + 22 + Math.floor(i / 5) * ((hs[3] - 40) / 2) + (rnd() - .5) * 10;
      svg.appendChild(sv('ellipse', { cx: cxr, cy: cyr, rx: 16 + rnd() * 8, ry: 11 + rnd() * 5, fill: i % 2 ? '#868e96' : '#ced4da', stroke: '#495057', 'stroke-width': 2 }));
    }
    // grass on top
    for (i = 0; i < 40; i++) { var gx = bx + 4 + i * 7.4; svg.appendChild(sv('path', { d: 'M' + gx + ',' + top + ' q ' + (i % 2 ? 4 : -4) + ',-' + (18 + (i * 7) % 16) + ' ' + (i % 2 ? 8 : -2) + ',-' + (26 + (i * 5) % 18), fill: 'none', stroke: i % 3 ? '#2f9e44' : '#40c057', 'stroke-width': 3, 'stroke-linecap': 'round' })); }
    svg.appendChild(sv('rect', { x: bx, y: top, width: bw, height: y - top, fill: 'none', stroke: '#1b2a6b', 'stroke-width': 3 }));
    // labels
    mids.forEach(function (my, k) {
      var ly = Ls[k] || {}, lyY = my - (ly.note ? 10 : 0);
      svg.appendChild(sv('line', { x1: bx + bw - 20, y1: my, x2: bx + bw + 30, y2: my, stroke: '#1b2a6b', 'stroke-width': 2 }));
      svg.appendChild(sv('circle', { cx: bx + bw - 20, cy: my, r: 4, fill: '#1b2a6b' }));
      svg.appendChild(label(bx + bw + 36, lyY + 6, tx(ly.label), { anchor: 'start', size: 20 }));
      if (ly.note) svg.appendChild(label(bx + bw + 36, lyY + 28, tx(ly.note), { anchor: 'start', size: 15, color: '#5c6475' }));
    });
    return svg;
  };
  /* Layers from top to bottom (soil horizons, rock layers). Optional: side arrow (younger/older),
     a magma "cut" going up through the layers, and a wavy "gap" line (unconformity) under one layer. */
  VIS.layers = function (v) {
    var Ls = v.layers || [], LH = v.height || 58, W = 640, top = 16, x0 = 20, x1 = v.side ? 470 : 620;
    var H = top + Ls.length * LH + 16;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg', role: 'img', 'aria-label': 'layers' });
    Ls.forEach(function (ly, k) {
      var y = top + k * LH;
      svg.appendChild(sv('rect', { x: x0, y: y, width: x1 - x0, height: LH, fill: ly.color || '#e9ecef', stroke: '#1b2a6b', 'stroke-width': 2 }));
      rockTexture(svg, ly.texture, x0, y, x1 - x0, LH);
      if (ly.dots) for (var d = 0; d < 12; d++) svg.appendChild(sv('circle', { cx: x0 + 300 + ((d * 37) % (x1 - x0 - 320)), cy: y + 12 + ((d * 17) % (LH - 22)), r: 5 + (d % 3) * 2, fill: '#868e96', stroke: '#495057' }));
      svg.appendChild(label(x0 + 14, y + LH / 2 + 7, tx(ly.label), { anchor: 'start', size: 19, color: ly.dark ? '#fff' : '#1b2a6b' }));
    });
    if (v.gap != null) {
      var gy = top + (v.gap + 1) * LH, d = '';
      for (var x = x0; x <= x1; x += 10) d += (x === x0 ? 'M' : 'L') + x + ',' + (gy + (x / 10 % 2 ? -5 : 5)) + ' ';
      svg.appendChild(sv('path', { d: d, fill: 'none', stroke: '#c92a2a', 'stroke-width': 4 }));
      if (v.gapLabel) svg.appendChild(label(x1 - 8, gy - 10, tx(v.gapLabel), { anchor: 'end', size: 17, color: '#c92a2a' }));
    }
    if (v.cut) {
      var cx = v.cut.x || 300;
      svg.appendChild(sv('rect', { x: cx - 16, y: top, width: 32, height: Ls.length * LH, fill: '#f76707', stroke: '#c92a2a', 'stroke-width': 2, opacity: .9 }));
      svg.appendChild(label(cx + 26, top + 24, tx(v.cut.label), { anchor: 'start', size: 17, color: '#c92a2a' }));
    }
    if (v.side) {
      var a = arrowDefs('#1b2a6b'); svg.insertBefore(a.defs, svg.firstChild);
      svg.appendChild(sv('line', { x1: 540, y1: H - 24, x2: 540, y2: top + 26, stroke: '#1b2a6b', 'stroke-width': 4, 'marker-end': a.url }));
      svg.appendChild(label(540, top + 16, tx(v.side.top), { size: 17 }));
      svg.appendChild(label(540, H - 4, tx(v.side.bottom), { size: 17 }));
    }
    return svg;
  };
  /* Ocean floor profile from the beach out to the deep ocean: shelf, slope, rise, abyssal plain (and a trench for an active margin). */
  VIS.seafloor = function (v) {
    var active = v.kind === 'active', W = 640, H = 300, sea = 70;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg', role: 'img', 'aria-label': 'ocean floor' });
    var shelfEnd = active ? 150 : 250;
    var floor = active
      ? 'M0,40 L60,70 L' + shelfEnd + ',95 L210,215 L250,280 L290,215 L330,235 L640,240'
      : 'M0,40 L60,70 L' + shelfEnd + ',100 L330,205 L420,235 L640,245';
    svg.appendChild(sv('rect', { x: 0, y: sea, width: W, height: H - sea, fill: '#d0ebff' }));
    svg.appendChild(sv('path', { d: floor + ' L640,300 L0,300 Z', fill: '#c9a26b', stroke: '#7a5c2e', 'stroke-width': 3 }));
    svg.appendChild(sv('line', { x1: 0, y1: sea, x2: W, y2: sea, stroke: '#1c7ed6', 'stroke-width': 3 }));
    svg.appendChild(label(20, 30, L('land', '陆地'), { anchor: 'start', size: 17 }));
    svg.appendChild(label(W - 10, sea - 8, L('sea level', '海平面'), { anchor: 'end', size: 16, color: '#1c7ed6' }));
    var labs = active
      ? [[105, 125, L('narrow shelf', '窄大陆架')], [170, 170, L('slope', '大陆坡')], [250, 268, L('trench', '海沟')], [480, 228, L('abyssal plain', '深海平原')]]
      : [[150, 128, L('wide shelf', '宽大陆架')], [300, 165, L('slope', '大陆坡')], [390, 215, L('rise', '大陆隆')], [530, 232, L('abyssal plain', '深海平原')]];
    labs.forEach(function (lb) { svg.appendChild(label(lb[0], lb[1], lb[2], { size: 17, color: lb[2] === L('trench', '海沟') ? '#c92a2a' : '#1b2a6b' })); });
    if (active) svg.appendChild(label(40, 62, '🌋', { size: 26 }));
    return svg;
  };
  /* Bar model picture for fraction equations, same as in Guided Answers. */
  VIS.bar = function (v) { return barModel(v); };
  /* Inequality on a number line: open circle for > or <, closed (filled) circle for ≥ or ≤, thick arrow for the solutions. */
  VIS.numline = function (v) {
    var W = 640, H = 150, lo = v.min, hi = v.max, step = (W - 80) / (hi - lo), a = arrowDefs('#2f9e44');
    var X = function (n) { return 40 + (n - lo) * step; };
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg', role: 'img', 'aria-label': 'number line' }, a.defs);
    svg.appendChild(sv('line', { x1: 20, y1: 70, x2: W - 20, y2: 70, stroke: '#1b2a6b', 'stroke-width': 3 }));
    for (var n = lo; n <= hi; n++) {
      svg.appendChild(sv('line', { x1: X(n), y1: 60, x2: X(n), y2: 80, stroke: '#1b2a6b', 'stroke-width': 2 }));
      svg.appendChild(label(X(n), 106, String(n), { size: 18 }));
    }
    if (v.at != null) {
      var end = v.dir === 'left' ? 24 : W - 24;
      svg.appendChild(sv('line', { x1: X(v.at), y1: 70, x2: end, y2: 70, stroke: '#2f9e44', 'stroke-width': 8, 'marker-end': a.url }));
      svg.appendChild(sv('circle', { cx: X(v.at), cy: 70, r: 11, fill: v.closed ? '#2f9e44' : '#ffffff', stroke: '#2f9e44', 'stroke-width': 4 }));
    }
    if (v.label) svg.appendChild(label(W / 2, 34, tx(v.label), { size: 20, color: '#e8590c' }));
    if (v.note) svg.appendChild(label(W / 2, 140, tx(v.note), { size: 16 }));
    return svg;
  };
  /* A divide: rain falls on the high land and runs down one side or the other. */
  VIS.divide = function (v) {
    var W = 640, H = 260, a = arrowDefs('#1c7ed6');
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'vis-svg', role: 'img', 'aria-label': 'divide' }, a.defs);
    svg.appendChild(sv('path', { d: 'M40,230 L320,50 L600,230 Z', fill: '#8ce99a', stroke: '#2b8a3e', 'stroke-width': 3 }));
    svg.appendChild(sv('line', { x1: 320, y1: 20, x2: 320, y2: 60, stroke: '#c92a2a', 'stroke-width': 4, 'stroke-dasharray': '6 5' }));
    svg.appendChild(label(320, 16 + 0, '🌧️', { size: 22 }));
    svg.appendChild(label(320, 85, tx(v.top || { en: 'divide (high land)', zh: '分水岭（高地）' }), { size: 17, color: '#c92a2a' }));
    svg.appendChild(sv('path', { d: 'M300,90 L130,200', stroke: '#1c7ed6', 'stroke-width': 5, fill: 'none', 'marker-end': a.url }));
    svg.appendChild(sv('path', { d: 'M340,90 L510,200', stroke: '#1c7ed6', 'stroke-width': 5, fill: 'none', 'marker-end': a.url }));
    svg.appendChild(label(130, 252, tx(v.left), { size: 17 }));
    svg.appendChild(label(510, 252, tx(v.right), { size: 17 }));
    return svg;
  };
  /* Wave explorer: sliders for amplitude (loudness) and frequency (pitch), with a real sound. */
  VIS.explorer = function () {
    var amp = 50, cyc = 3, ph = 0;
    var svg = sv('svg', { viewBox: '0 0 640 220', class: 'vis-svg' });
    svg.appendChild(sv('line', { x1: 20, y1: 110, x2: 620, y2: 110, stroke: '#c5cbd8', 'stroke-dasharray': '5 5' }));
    var p = sv('path', { fill: 'none', stroke: '#c2255c', 'stroke-width': 5, 'stroke-linecap': 'round' });
    svg.appendChild(p);
    var ampIn = h('input', { type: 'range', min: '10', max: '95', value: String(amp), 'aria-label': 'amplitude' });
    var cycIn = h('input', { type: 'range', min: '1', max: '8', value: String(cyc), 'aria-label': 'frequency' });
    var info = h('div', { class: 'explorer-info' });
    function word(val, lo, hi, a, b, c) { return val < lo ? a : val > hi ? c : b; }
    function paint() {
      p.setAttribute('d', wavePath(amp, cyc, ph, 20, 620, 110));
      info.textContent = '';
      add(info, [h('div', null, '🔊 ' + L('Loudness: ', '响度：') + word(amp, 35, 70, L('quiet', '小'), L('medium', '中'), L('loud', '大'))),
        h('div', null, '🎵 ' + L('Pitch: ', '音调：') + word(cyc, 3, 5, L('low', '低'), L('medium', '中'), L('high', '高')))]);
    }
    ampIn.addEventListener('input', function () { amp = +ampIn.value; paint(); });
    cycIn.addEventListener('input', function () { cyc = +cycIn.value; paint(); });
    paint();
    every(40, function () { ph -= 0.12; p.setAttribute('d', wavePath(amp, cyc, ph, 20, 620, 110)); });
    return h('div', { class: 'explorer' }, svg,
      h('label', { class: 'slider' }, h('span', null, L('Amplitude (taller wave)', '振幅（波更高）')), ampIn),
      h('label', { class: 'slider' }, h('span', null, L('Frequency (more waves)', '频率（波更多）')), cycIn),
      info,
      h('button', { class: 'btn big', onclick: function () { beep(110 * cyc, amp / 100); } }, '🔊 ' + L('Play the sound', '播放声音')));
  };
  var audioCtx = null;
  function beep(hz, vol) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime;
      o.frequency.value = hz; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.01, vol * 0.4), t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 1.25);
    } catch (e) { /* no sound on this device */ }
  }
  /* ⚡ Quick question in the middle of a lesson page: tap A or B, see right away. Not scored. */
  /* Right = every button turns green. Wrong = every button turns red. No mixed colours. */
  function allColour(btns, ok) { btns.forEach(function (b) { b.disabled = true; b.classList.add(ok ? 'right' : 'picked-wrong'); }); }
  function quickBox(q, code, slideNo) {
    /* Study mode: a wrong answer can be tried again (no need to leave the page). Right answer: all green + why. */
    var fb = h('div'), tries = 0, btns;
    function reset() { clear(fb); btns.forEach(function (b) { b.disabled = false; b.classList.remove('right', 'picked-wrong'); }); }
    function showAnswer() {
      clear(fb); allColour(btns, true);
      add(fb, h('div', { class: 'box ans' }, h('div', { class: 'q-text' }, '✅ ', OT(q, q.options[q.answer])), whyBox(q, null, 'why-box')));
    }
    btns = q.options.map(function (o, k) {
      return h('button', { class: 'ansbtn c' + (k % 4), onclick: function () {
        if (this.disabled) return;
        var ok = k === q.answer; tries++;
        if (tries === 1 && code) { var cd = ['#' + slideNo + ':' + k + (ok ? 'ok' : 'x') + ' 0s', 'aid:' + code]; record('Main Book ' + code + ': quick questions', 'book', ok ? 1 : 0, 1, 0, cd, null, cd); }
        allColour(btns, ok); clear(fb);
        if (ok) return add(fb, h('div', { class: 'box ans pop' }, h('div', { class: 'praise' }, '✅ ' + praise()), whyBox(q, q.options[k], 'why-box')));
        var ww = q.wrongWhy || (q.wrong ? q.wrong[q.options[k]] : null);
        add(fb, h('div', { class: 'box bad' }, h('div', { class: 'oops' }, '❌ ' + L('Not quite. Have another go!', '还不对，再试一次！')),
          ww ? h('div', { class: 'why-wrong' }, h('b', null, '❌ ' + L('Why that is wrong: ', '为什么这个是错的：')), bi(ww, true)) : null,
          h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: reset }, '🔁 ' + L('Try again', '再试一次')),
            tries >= 2 ? h('button', { class: 'btn small ghost', onclick: showAnswer }, '👀 ' + L('Show the answer', '看答案')) : null)));
      } }, h('span', { class: 'shape' }, SHAPES[k % 4]), h('span', null, OT(q, q.options[k])));
    });
    return h('div', { class: 'quick' }, h('div', { class: 'quick-head' }, '⚡ ' + L('Quick question!', '快问快答！')),
      h('div', { class: 'box q' }, typeof q.q === 'string' ? QT(q) : bi(q.q, true)), q.img ? picFig(q.img) : null, h('div', { class: 'answers two' }, btns), fb);
  }
  /* ✏️ Drawing pad for Apple Pencil, finger or mouse. Saved on this device. The book picture stays hidden until she has tried. */
  /* ---------- Saved drawings: kept on this device, shown in 🎨 My drawings, can be sent to Roy ---------- */
  var DRAW_MAX = 40;
  function drawings() { var v = lsGet(key('drawings'), []); return Array.isArray(v) ? v : []; }
  function dataUrlToFile(url, name) {
    var p = url.split(','), bin = atob(p[1]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new File([arr], name, { type: 'image/jpeg' });
  }
  function drawingName(dr) { return (whoName() + ' ' + dr.title + ' ' + dr.when).replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').slice(0, 80) + '.jpg'; }
  /* Send to Roy: the iPad/phone share sheet (LINE, Messages...), else a download. */
  function sendDrawing(dr) {
    var name = drawingName(dr);
    try {
      var file = dataUrlToFile(dr.img, name);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], title: dr.title, text: whoName() + ': ' + dr.title }).catch(function () {});
      }
    } catch (e) {}
    var a = h('a', { href: dr.img, download: name }); document.body.appendChild(a); a.click(); a.remove();
  }
  function saveDrawing(cv, title) {
    var img;
    try { img = cv.toDataURL('image/jpeg', 0.75); } catch (e) { return null; }
    var list = drawings(), d = new Date();
    var dr = { id: Date.now().toString(36), title: title || L('Drawing', '画'), when: localTime(), img: img };
    list.unshift(dr);
    while (list.length > DRAW_MAX) list.pop();
    lsSet(key('drawings'), list);
    if (drawings()[0] && drawings()[0].id === dr.id) return dr;
    list.length = Math.max(1, Math.floor(list.length / 2)); lsSet(key('drawings'), list);   /* device storage full: keep the newest */
    return drawings()[0] && drawings()[0].id === dr.id ? dr : null;
  }
  function renderDrawings() {
    var list = drawings();
    show(h('div', { class: 'page-head' }, h('h1', null, '🎨 ' + L('My drawings', '我的画')),
        h('p', { class: 'muted' }, E('Drawings you saved on this device, newest first. Tap Send to Roy to share one.', '在这台设备上保存的画，最新的在上面。点“发给 Roy”分享。'))),
      list.length ? h('div', { class: 'draw-gallery' }, list.map(function (dr) {
        return h('div', { class: 'card draw-card' }, h('img', { src: dr.img, alt: dr.title }),
          h('div', { class: 'draw-meta' }, h('b', null, dr.title), h('div', { class: 'small muted' }, dr.when)),
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { sendDrawing(dr); } }, '📤 ' + L('Send to Roy', '发给 Roy')),
            h('button', { class: 'btn ghost', onclick: function () {
              if (!confirm(L('Delete this drawing?', '删除这幅画吗？'))) return;
              lsSet(key('drawings'), drawings().filter(function (x) { return x.id !== dr.id; })); renderDrawings();
            } }, '🗑️ ' + L('Delete', '删除'))));
      })) : h('div', { class: 'card empty-today' }, E('No saved drawings yet. Find a "✏️ Draw it" page in the Main Book, draw, then tap 💾 Save.', '还没有保存的画。在主课本里找“✏️ 画一画”页，画完点 💾 保存。')));
  }
  /* d.sample = "student/file.svg": a finished example drawing, hidden until the child taps "See a sample". */
  /* Draw it step by step: one instruction at a time; the finished sample button is on every step */
  function drawSteps(steps, src) {
    steps = steps || [];
    var k = 0, box = h('div', { class: 'draw-steps' });
    var fig = src ? h('figure', { class: 'slide-img draw-sample hidden' }, learningImage(src, 'sample drawing'),
      h('figcaption', null, L('A sample. Yours can look different. Draw it in your own way!', '这是一个例子。你的可以不一样，用自己的方式画吧！'))) : null;
    function sampleBtn() {
      if (!fig) return null;
      var b = h('button', { class: 'btn blue', onclick: function () { var hid = fig.classList.toggle('hidden'); b.textContent = hid ? '👀 ' + L('Show the finished sample', '看画好的例子') : '🙈 ' + L('Hide the sample', '收起例子'); } },
        fig.classList.contains('hidden') ? '👀 ' + L('Show the finished sample', '看画好的例子') : '🙈 ' + L('Hide the sample', '收起例子'));
      return h('div', { class: 'row center' }, b);
    }
    function paint() {
      clear(box);
      if (!steps.length) { add(box, [h('p', { class: 'muted small center' }, L('Finished your drawing? Then compare with a sample.', '画完了吗？再和例子比一比。')), sampleBtn()]); return; }
      var last = k === steps.length - 1;
      add(box, [
        h('div', { class: 'quick-head' }, '🪜 ' + L('Step ' + (k + 1) + ' of ' + steps.length, '第 ' + (k + 1) + ' 步，共 ' + steps.length + ' 步')),
        h('div', { class: 'step-nums' }, steps.map(function (_, n) { return h('button', { class: 'chip' + (n === k ? ' on' : n < k ? ' done' : ''), 'aria-label': 'Go to step ' + (n + 1), onclick: function () { k = n; paint(); } }, String(n + 1)); })),
        h('div', { class: 'box teach step-now' }, bi(steps[k], true)),
        h('div', { class: 'row center' },
          h('button', { class: 'btn ghost', disabled: k === 0, onclick: function () { k--; paint(); } }, '◀ ' + L('Step back', '上一步')),
          last ? null : h('button', { class: 'btn', onclick: function () { k++; paint(); } }, L('Next step', '下一步') + ' ▶')),
        last ? h('p', { class: 'muted small center' }, L('Last step done? Then compare with a sample.', '最后一步画完了吗？再和例子比一比。')) : null,
        sampleBtn()]);
    }
    paint();
    return h('div', null, box, fig);
  }
  function drawPad(store, d, example, title, steps) {
    var W = 1000, Hh = 680, strokes = lsGet(store, null), color = '#212529', size = 6, erasing = false, cur = null;
    if (!Array.isArray(strokes)) strokes = [];
    var cv = h('canvas', { class: 'drawpad', width: W, height: Hh, 'aria-label': 'drawing area' });
    var ctx2 = cv.getContext('2d');
    function paint() {
      ctx2.fillStyle = '#fff'; ctx2.fillRect(0, 0, W, Hh);
      strokes.forEach(function (st) {
        ctx2.strokeStyle = st.e ? '#fff' : st.c; ctx2.lineWidth = st.s; ctx2.lineCap = 'round'; ctx2.lineJoin = 'round';
        ctx2.beginPath(); st.p.forEach(function (pt, k) { k ? ctx2.lineTo(pt[0], pt[1]) : ctx2.moveTo(pt[0], pt[1]); });
        if (st.p.length === 1) ctx2.lineTo(st.p[0][0] + .1, st.p[0][1]);
        ctx2.stroke();
      });
    }
    function pos(e) { var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * Hh / r.height)]; }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = { c: color, s: erasing ? 40 : size, e: erasing, p: [pos(e)] }; strokes.push(cur); paint(); });
    cv.addEventListener('pointermove', function (e) { if (!cur) return; e.preventDefault(); cur.p.push(pos(e)); paint(); });
    function end() { if (!cur) return; cur = null; lsSet(store, strokes); }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', end);
    var swatches = h('div', { class: 'chips' });
    var COLS = [['#212529', L('black', '黑')], ['#6b4423', L('brown', '棕')], ['#e8590c', L('orange', '橙')], ['#868e96', L('grey', '灰')], ['#2f9e44', L('green', '绿')], ['#1c7ed6', L('blue', '蓝')], ['#c92a2a', L('red', '红')]];
    function tools() {
      clear(swatches);
      COLS.forEach(function (c) {
        add(swatches, h('button', { class: 'chip swatch' + (!erasing && color === c[0] ? ' on' : ''), style: 'border-color:' + c[0] + ';color:' + c[0], 'aria-label': c[1], onclick: function () { color = c[0]; erasing = false; tools(); } }, '●'));
      });
      add(swatches, [
        h('button', { class: 'chip' + (size === 4 && !erasing ? ' on' : ''), onclick: function () { size = 4; erasing = false; tools(); } }, L('thin', '细')),
        h('button', { class: 'chip' + (size === 10 && !erasing ? ' on' : ''), onclick: function () { size = 10; erasing = false; tools(); } }, L('thick', '粗')),
        h('button', { class: 'chip' + (erasing ? ' on' : ''), onclick: function () { erasing = true; tools(); } }, '🧽 ' + L('eraser', '橡皮')),
        h('button', { class: 'chip', onclick: function () { strokes.pop(); lsSet(store, strokes); paint(); } }, '↩️ ' + L('undo', '撤销')),
        h('button', { class: 'chip', onclick: function () { if (confirm(L('Clear your whole drawing?', '清除整幅画吗？'))) { strokes = []; lsSet(store, strokes); paint(); } } }, '🗑️ ' + L('clear', '清除'))]);
    }
    tools(); paint();
    var ex = example ? h('div', { class: 'hidden' }, example) : null;
    return h('div', { class: 'draw' },
      h('div', { class: 'quick-head' }, '✏️ ' + L('Your turn to draw!', '轮到你画了！')),
      h('div', { class: 'box q' }, bi(d.prompt, true)),
      d.labels ? h('div', { class: 'box hint' }, h('b', null, '🏷️ ' + L('Labels to write: ', '要写的标签：')), d.labels.join('  ·  ')) : null,
      drawSteps(steps, d.sample),
      swatches, cv,
      h('div', { class: 'row center draw-actions' },
        h('button', { class: 'btn green', onclick: function () {
          var dr = saveDrawing(cv, title);
          if (!dr) { alert(L('Could not save. Try deleting old drawings in My drawings.', '保存失败。请在“我的画”里删掉旧的画再试。')); return; }
          this.textContent = '✅ ' + L('Saved in My drawings', '已保存到“我的画”');
          var b = this; setTimeout(function () { b.textContent = '💾 ' + L('Save', '保存'); }, 2500);
        } }, '💾 ' + L('Save', '保存')),
        h('button', { class: 'btn blue', onclick: function () { var dr = saveDrawing(cv, title); if (dr) sendDrawing(dr); } }, '📤 ' + L('Send to Roy', '发给 Roy')),
        h('a', { class: 'btn ghost', href: '#/drawings' }, '🎨 ' + L('My drawings', '我的画'))),
      h('div', { class: 'small muted' }, L('Tap 💾 Save when you finish. Your drawings stay in 🎨 My drawings.', '画完点 💾 保存。你的画会留在“🎨 我的画”里。')),
      ex ? h('div', { class: 'row center' }, h('button', { class: 'btn blue', onclick: function () { ex.classList.toggle('hidden'); } }, '👀 ' + L('Compare with the book picture', '和课本图比一比'))) : null, ex);
  }
  /* A picture on a Main Book page: s.img = { src: "file.svg", alt: {en, zh}, caption: {en, zh} } (files live in assets/img/). */
  /* 15 Dec 2026: im.alts = other versions of the same picture (an older drawing or ChatGPT's).
     The best one (im.src) shows big; the others sit as small tiles to tap or swipe (assets/gallery.js). */
  /* 15 Dec 2026: photo = the example's real-life photo on the same page. It joins this gallery as the big picture
     (no picture sits on its own), and the page's own drawing and its other versions become tiles. */

  /* Current teaching picture: request immediately, reserve its true ratio and offer
     a bounded automatic retry followed by a pupil-visible retry button. No scores
     or login state are touched. Extra gallery versions alone load lazily. */
  var IMAGE_SIZE = {"daisy/r15-4-daisy-lantern-sky.webp":[1200,800],"daisy/r16-4-cat-window-photo.webp":[1200,800],"daisy/ss13-1-writing-grain-sheep.webp":[1200,800],"daisy/ss16-2-numbers-and-time-exact.svg":[1200,800],"daisy/s4-5-three-plate-boundaries-exact.svg":[1200,800],"daisy/ss11-2-education-reward-trade.webp":[1320,880],"daisy/ss11-3-two-farmers.webp":[1320,880],"daisy/ss12-1-grain-tax.webp":[1320,880],"daisy/ss12-3-unequal-law.webp":[1320,880],"daisy/r15-3-lantern-wish.webp":[1320,880],"daisy/r14-4-mochi-call-dad.jpg":[1200,800],"daisy/map-r17-forest-trail-exact.svg":[1200,800],"daisy/sci-21-seasons-studyguide-exact.svg":[1200,800],"daisy/e7-which.svg":[600,310],"daisy/sci-pangaea.svg":[600,300],"daisy/e7-not.svg":[600,270],"daisy/ss7-2-nile-three-seasons.webp":[1200,800],"daisy/e7-careful.svg":[600,325],"daisy/r2-cover.svg":[600,285],"daisy/e4-fanboys.svg":[600,285],"daisy/ss11-1-social-mobility.webp":[1536,1024],"daisy/r16-photo.svg":[600,340],"daisy/ss8-1-kush-nile-tributaries.svg":[1200,800],"daisy/m14-1-backpack-ten-percent-sale.webp":[1536,1024],"daisy/ss17-1-rooftop-meal.webp":[1400,933],"daisy/r8-kitten.svg":[600,340],"daisy/ss12-2-hammurabi-stele-photo.webp":[700,1050],"daisy/r7-ticket.svg":[600,340],"daisy/m19-2-chocolate-area.webp":[1320,880],"daisy/r6-synonym.svg":[600,320],"daisy/s5-slab-pull.svg":[720,470],"daisy/ss5-1-mesopotamia-map.svg":[1200,800],"daisy/m20-5-difference-number-line.webp":[1536,1024],"daisy/m21-3-coordinate-order-no-star.svg":[1536,1024],"daisy/ss7-3-great-pyramid-photo.webp":[1200,750],"daisy/ss7-4-rosetta-stone-photo.webp":[756,1050],"daisy/e4-comma.svg":[600,305],"daisy/sci-mantle.svg":[600,300],"daisy/m3-4-wafer-two-thirds-groups.webp":[1536,1024],"daisy/s2-3-pacific-plates-real-map.svg":[1200,800],"daisy/ss6-4-shaduf-three-stages.webp":[1200,800],"daisy/sci-layers.svg":[600,330],"daisy/r17-forest.svg":[600,340],"daisy/gpt-s5-2b.jpg":[1200,835],"daisy/s11-1-shrinking-puddle.webp":[1200,800],"daisy/e4-why-when-if.svg":[600,290],"daisy/r12-tea.svg":[600,340],"daisy/s7-2-pacific-ring-of-fire-trenches.webp":[1200,726],"daisy/e8-w10-sentence-parts.svg":[720,370],"daisy/ss3-1-foraging-seasons.webp":[1200,800],"daisy/m21-6-coordinate-robot.webp":[1536,1024],"daisy/e8-w11-subject.jpg":[800,600],"daisy/m28-3-square-perimeter-coasters.webp":[1536,1024],"daisy/r11-4-snow-machine.webp":[1536,1024],"daisy/ss13-3-cat-cap-letter-change.webp":[1536,1024],"daisy/r9-medal.svg":[600,340],"daisy/m19-7-sandwich-diagonal.webp":[1320,880],"daisy/m1-whole.svg":[600,290],"daisy/s11-4-world-in-a-drop.webp":[1200,800],"daisy/m19-area-perimeter-gpt.webp":[1200,800],"daisy/e5-suffix.svg":[600,315],"daisy/m25-3-gcf-gift-bags.webp":[1536,1024],"daisy/s5-2-real-coast-breeze.webp":[1500,1000],"daisy/gpt-s4-2-ground-station.jpg":[1200,800],"daisy/m4-check.svg":[600,295],"daisy/ss14-2-hieroglyphs-met.webp":[1200,857],"daisy/r18-food.svg":[600,340],"daisy/s10-granite-basalt-gpt.webp":[1200,800],"daisy/r10-case.svg":[600,340],"daisy/m9-3-fraction-pizza-percent.webp":[1536,1024],"daisy/m17-2-swimming-mean-exact.svg":[1200,660],"daisy/ss17-2-flax-wool.webp":[1280,853],"daisy/m21-5-coordinate-house.webp":[1536,1024],"daisy/s6-7-earthquake-dot-lines-corrected.svg":[1200,800],"daisy/m21-4-plot-rectangle.webp":[1536,1024],"daisy/m15-1-cat-dog-ratio.webp":[1320,880],"daisy/m28-1-pool-perimeter.webp":[1320,880],"daisy/s6-focus-epicentre-mate.jpg":[1200,800],"daisy/m30-drinks.svg":[560,420],"daisy/sci-earth-layers.svg":[600,300],"daisy/s13-4-shells-on-mountain.webp":[1200,800],"daisy/m8-1-tenths-paper-strip.webp":[1536,1024],"daisy/m17-1-fair-sharing.webp":[1320,880],"daisy/ss6-6-thailand-water-storage-irrigation.webp":[1200,800],"daisy/s6-1-fence-that-snapped.svg":[1200,800],"daisy/s9-1-ice-and-root.webp":[1200,800],"daisy/s12-cloud-types-gpt.webp":[1200,800],"daisy/m1-3-equivalent-chocolate-halves.webp":[1536,1024],"daisy/e5-rules.svg":[600,305],"daisy/e8-w10-fragment.jpg":[800,600],"daisy/r8-poster.svg":[600,340],"daisy/r2-first.svg":[600,285],"daisy/e4-join.svg":[600,305],"daisy/sci-convection.svg":[600,300],"daisy/r4-two.svg":[600,300],"daisy/m15-2-ratio-order-beads.webp":[1536,1024],"daisy/ss5-3-ziggurat-city.webp":[1280,853],"daisy/r14-3-mochi.webp":[1536,1024],"daisy/ss7-4-rosetta-three-scripts.svg":[1200,950],"daisy/m29-1-unit-cube-real.webp":[1536,1024],"daisy/s9-4-onion-skin-rock.webp":[1200,800],"daisy/s13-4-fossil-age-verified.webp":[1320,880],"daisy/s8-6-mountain-height-comparison.svg":[1200,800],"daisy/m13-1-juice-shared-equally.webp":[1536,1024],"daisy/m5-steps.svg":[600,310],"daisy/m20-4-boba-number-line.webp":[1536,1024],"daisy/ss6-1-flood-drought-fields.webp":[1200,800],"daisy/e8-w14-limb.jpg":[800,600],"daisy/m1-parts.svg":[600,325],"daisy/ss8-2-kush-trade-gold-rings.jpg":[1200,800],"daisy/ss8-2-kush-nile-trade.webp":[1200,800],"daisy/r2-third.svg":[600,300],"daisy/usgs-plate-boundaries.jpg":[800,546],"daisy/m23-2-squared-chocolates.webp":[1536,1024],"daisy/m17-3-decimal-midpoint.svg":[1200,660],"daisy/s6-6-bouncy-shoe-buildings.webp":[1200,800],"daisy/s6-7-earthquake-dot-lines.svg":[1200,800],"daisy/ss4-1-farming-settlement-reconstruction.webp":[1200,800],"daisy/s5-1-water-density-demo.webp":[1500,906],"daisy/e5-limb.svg":[600,320],"daisy/m20-1-sea-level-negatives.webp":[1536,1024],"daisy/r6-told.svg":[600,320],"daisy/r6-antonym.svg":[600,320],"daisy/r16-3-blur-sharp.webp":[1536,1024],"daisy/r7-happy.svg":[600,340],"daisy/m4-fit.svg":[600,300],"daisy/sci-order-nested.svg":[860,500],"daisy/sci-plates.svg":[600,300],"daisy/s6-5-one-shake-many-dangers.webp":[1200,800],"daisy/ss3-3-settled-farming.webp":[1200,800],"daisy/r10-shop.svg":[600,340],"daisy/e8-w13-icing.jpg":[800,600],"daisy/ss7-1-nile-from-space.webp":[1079,1200],"daisy/ss9-6-wheel-uses.webp":[1536,1024],"daisy/ss16-3-rope-triangle-ramp.svg":[1200,800],"daisy/m4-multiply.jpg":[800,768],"daisy/ss6-3-levee-storage-reconstruction.webp":[1200,800],"daisy/r3-objective.svg":[600,320],"daisy/s13-fish-fossil-formation-gpt.webp":[1200,800],"daisy/m24-3-prime-cat-arrays.webp":[1536,1024],"daisy/m1-improper.svg":[600,290],"daisy/m28-2-perimeter-ribbon-to-scale.svg":[1536,1024],"daisy/s6-4-seismometer-vertical-verified.svg":[1200,800],"daisy/e6-draft.svg":[600,320],"daisy/sci-order.svg":[600,300],"daisy/s9-6-wind-wave-sculptors.webp":[1200,800],"daisy/m6-ribbon.svg":[600,285],"daisy/s8-2-india-meets-asia.webp":[1200,800],"daisy/m7-divide.svg":[600,280],"daisy/m28-2-perimeter-ribbon.webp":[1536,1024],"daisy/s7-5-four-volcano-materials.webp":[1200,800],"daisy/ss6-2-irrigation-canals-reconstruction.webp":[1200,800],"daisy/r11-market.svg":[600,340],"daisy/ss2-2-gmt-thailand-offset.svg":[1200,800],"daisy/m18-rounding-line.svg":[420,193],"daisy/r17-3-stream-trail-map.webp":[1280,853],"daisy/ss9-2-barter.webp":[1536,1024],"daisy/s9-3-deposition-delta-correct.webp":[1536,1024],"daisy/r3-limited.svg":[600,320],"daisy/m5-trap.svg":[600,360],"daisy/s4-6-subduction-trench-volcano.webp":[1200,800],"daisy/e6-fiction.svg":[600,325],"daisy/r7-stage.svg":[600,360],"daisy/m8-2-hundredths-tiles.webp":[1536,1024],"daisy/ss1-2-thailand-coordinate-map.svg":[1200,800],"daisy/gpt-s4-1.jpg":[1200,704],"daisy/e8-w12-personify.jpg":[800,600],"daisy/m-solar.svg":[600,300],"daisy/sci-gps.svg":[600,300],"daisy/ss1-1-latitude-longitude-globes.svg":[1200,800],"daisy/m30-drinks-diagram.svg":[640,420],"daisy/s6-4-quake-machine-line.svg":[1200,800],"daisy/m21-3-coordinate-order.webp":[1536,1024],"daisy/ss4-2-surplus-city-reconstruction.webp":[1200,800],"daisy/r6-context.svg":[600,320],"daisy/m9-1-percent-hundred-lights.webp":[1536,1024],"daisy/gpt-s4-3.jpg":[1200,704],"daisy/ss15-2-bce-ce-order.webp":[1536,1024],"daisy/ss1-3-four-hemispheres.svg":[1200,800],"daisy/ss5-1-mesopotamia-map-headwaters.svg":[1200,800],"daisy/r9-3-swim-lanes.webp":[1280,853],"daisy/gpt-s4-2.jpg":[1200,704],"daisy/s13-1-fossil-types.webp":[1280,853],"daisy/m2-of.svg":[600,275],"daisy/s2-1-accurate-plates-landscapes.svg":[1200,1260],"daisy/s6-drop-cover-hold-gpt.webp":[1200,800],"daisy/m6-steps.svg":[600,270],"daisy/s10-3-deep-earth-squeeze.webp":[1200,800],"daisy/r15-lantern.svg":[600,340],"daisy/gpt-s2-4.jpg":[1200,704],"daisy/s7-7-vesuvius-kilauea-real-photographs.svg":[1200,800],"daisy/e6-mountain.svg":[680,610],"daisy/m5-improper.svg":[600,320],"daisy/r13-fireworks.svg":[600,340],"daisy/ss10-2-egypt-social-hierarchy.webp":[1200,800],"daisy/m19-3-tent-model-triangle.webp":[1320,880],"daisy/r5-summary.svg":[600,290],"daisy/m19-5-rug-missing-side.webp":[1320,880],"daisy/m29-2-volume-sugar-cubes.webp":[1536,1024],"daisy/s7-6-volcano-benefits-monitoring.webp":[1200,800],"daisy/m21-1-park-coordinate-axes.webp":[1400,933],"daisy/gpt-s2-1.jpg":[1200,704],"daisy/e14-2-superlative-sunflowers.webp":[1610,977],"daisy/gpt-s2-3.jpg":[1200,704],"daisy/r8-3-muffin.webp":[1536,1024],"daisy/e8-w15-bush.jpg":[800,600],"daisy/r12-5-red-hat.webp":[1536,1024],"daisy/m24-1-factor-pairs-cupcakes.webp":[1536,1024],"daisy/e8-w9-verbs.jpg":[800,600],"daisy/r3-omniscient.svg":[600,335],"daisy/r6-examples.svg":[600,320],"daisy/m4-times.svg":[600,300],"daisy/gpt-s4-4.jpg":[1200,704],"daisy/s11-cold-tea-condensation-gpt.webp":[1200,800],"daisy/m6-check.svg":[600,300],"daisy/s8-4-nesting-doll-volcano.webp":[1200,800],"daisy/m4-of.jpg":[800,600],"daisy/gpt-s2-2.jpg":[1200,704],"daisy/ss7-5-nile-daily-life.webp":[1200,800],"daisy/m4-of.svg":[600,300],"daisy/ss3-2-domestication.webp":[1200,800],"daisy/gpt-s5-3.jpg":[1200,704],"daisy/gpt-m4-3.jpg":[1200,800],"daisy/m19-6-l-shape-cookie.webp":[1320,880],"daisy/r2-second.svg":[600,290],"daisy/ss16-1-plough-cart.webp":[1200,800],"daisy/s4-7-gondwana-fossil-evidence.webp":[1200,923],"daisy/gpt-s3-4.jpg":[1200,704],"daisy/m4-x-or-div.jpg":[800,600],"daisy/s10-2-beach-layer-cake.webp":[1200,800],"daisy/r9-pool.svg":[600,340],"daisy/s9-3-river-lets-go.webp":[1200,800],"daisy/s7-1-toothpaste-volcano.webp":[1200,800],"daisy/s8-1-tablecloth-mountains.webp":[1200,800],"daisy/gpt-m4-2.jpg":[1200,800],"daisy/s8-7-mountain-life-adaptations.webp":[1280,853],"daisy/ss8-1-kush-nile-geography.svg":[1200,800],"daisy/s14-4-clean-energy-three-sources.webp":[1280,853],"daisy/sci-subduction.svg":[600,320],"daisy/gpt-s1-4.jpg":[1200,704],"daisy/e8-analogy.jpg":[800,600],"daisy/s11-3-four-weather-windows.webp":[1200,800],"daisy/e7-double.svg":[600,320],"daisy/m7-multiply.svg":[600,280],"daisy/ss15-1-life-timeline-generic.webp":[1536,1024],"daisy/s8-5-rising-block-mountain.svg":[1200,800],"daisy/gpt-s5-1.jpg":[1200,704],"daisy/m3-3-share-chocolate-four.webp":[1536,1024],"daisy/gpt-m4-5.jpg":[1200,800],"daisy/m4-divide.jpg":[800,600],"daisy/r18-3-papaya-mango.webp":[1536,1024],"daisy/ss15-3-bce-timeline-exact.svg":[1200,800],"daisy/s9-2-three-stone-movers.webp":[1200,800],"daisy/m5-jugs.svg":[600,305],"daisy/gpt-s1-1.jpg":[1200,704],"daisy/m3-why.svg":[600,280],"daisy/gpt-s3-3.jpg":[1200,704],"daisy/ss8-3-meroe-pyramids-photo.webp":[1200,584],"daisy/gpt-s3-2.jpg":[1200,704],"daisy/r14-cafe.svg":[600,340],"daisy/r14-cafe-two-friends.svg":[600,340],"daisy/s14-2-renewable-nonrenewable.webp":[1536,1024],"daisy/sci-boundaries.svg":[600,300],"daisy/gpt-m4-4.jpg":[1200,800],"daisy/ss14-1-sumerian-cuneiform-met.webp":[1200,900],"daisy/s9-5-rain-cave-palace.webp":[1200,800],"daisy/ss13-2-characters-and-syllables.webp":[1200,800],"daisy/ss8-5-meroe-iron-archaeology.webp":[1200,800],"daisy/s13-3-fossil-detective-desk.webp":[1200,800],"daisy/ss17-3-senet-gameboard-met.webp":[1200,826],"daisy/m20-3-temperature-drops-five.webp":[1536,1024],"daisy/m7-facts.svg":[600,315],"daisy/gpt-s1-2.jpg":[1200,704],"daisy/m27-1-balance-equation.webp":[1536,1024],"daisy/e8-w8-past.jpg":[800,600],"daisy/m7-check.svg":[600,290],"daisy/m19-1-unit-squares.webp":[1320,880],"daisy/s7-3-three-volcano-stories.webp":[1200,800],"daisy/gpt-s3-1.jpg":[1200,704],"daisy/s10-4-rock-ride-loop.webp":[1200,800],"daisy/r10-3-stationery-prices.webp":[1536,1024],"daisy/m14-2-quarter-percent-stars.webp":[1536,1024],"daisy/gpt-s1-3.jpg":[1200,704],"daisy/m2-whole.svg":[600,290],"daisy/gpt-s3-1-cutaways.jpg":[1200,800],"daisy/ss9-1-ancient-specialized-jobs.webp":[1536,1024],"daisy/s7-4-volcano-glass-lift.webp":[1200,800],"daisy/ss2-1-earth-day-night.svg":[1200,800],"daisy/m29-3-volume-two-cubes.webp":[1536,1024],"daisy/ss5-2-fertile-silt-reconstruction.webp":[1200,800],"daisy/e14-1-comparative-height.webp":[1536,1024],"app/icon-192.png":[192,192],"app/icon-180.png":[180,180],"app/icon-gold-512.png":[512,512],"app/icon-gold-192.png":[192,192],"app/icon-gold-180.png":[180,180],"app/icon-512.png":[512,512],"fx/1f469-200d-1f467.webp":[96,96],"fx/1f321-fe0f.webp":[96,96],"fx/1faa3.webp":[96,96],"fx/1f3b5.webp":[96,96],"fx/0032-fe0f-20e3.webp":[96,96],"fx/23f1-fe0f.webp":[96,96],"fx/1f4da.webp":[96,96],"fx/1f3c3.webp":[96,96],"fx/1f506.webp":[96,96],"fx/1f4af.webp":[96,96],"fx/1f697.webp":[96,96],"fx/23ea.webp":[96,96],"fx/2797.webp":[96,96],"fx/1f480.webp":[96,96],"fx/1f43c.webp":[96,96],"fx/1fa9c.webp":[96,96],"fx/1f9f2.webp":[96,96],"fx/26a0-fe0f.webp":[96,96],"fx/23f0.webp":[96,96],"fx/2693.webp":[96,96],"fx/1f3ee.webp":[96,96],"fx/1f992.webp":[96,96],"fx/1f300.webp":[96,96],"fx/1f7e9.webp":[96,96],"fx/1f7eb.webp":[96,96],"fx/2601-fe0f.webp":[96,96],"fx/1f3b9.webp":[96,96],"fx/270d-fe0f.webp":[96,96],"fx/1f4d6.webp":[96,96],"fx/1f50a.webp":[96,96],"fx/1f44d.webp":[96,96],"fx/1f418.webp":[96,96],"fx/1f38e.webp":[96,96],"fx/1f9d2.webp":[96,96],"fx/1f4a1.webp":[96,96],"fx/1f60d.webp":[96,96],"fx/1f463.webp":[96,96],"fx/1f469-200d-1f467-200d-1f466.webp":[96,96],"fx/1f4fa.webp":[96,96],"fx/1f9cb.webp":[96,96],"fx/1f9fe.webp":[96,96],"fx/1f4cf.webp":[96,96],"fx/2708-fe0f.webp":[96,96],"fx/1f422.webp":[96,96],"fx/1f469-200d-1f33e.webp":[96,96],"fx/1f5fe.webp":[96,96],"fx/1f3e2.webp":[96,96],"fx/2620-fe0f.webp":[96,96],"fx/1f30f.webp":[96,96],"fx/1f4fd-fe0f.webp":[96,96],"fx/1f35a.webp":[96,96],"fx/1f9fd.webp":[96,96],"fx/1fa7a.webp":[96,96],"fx/1f60e.webp":[96,96],"fx/1f622.webp":[96,96],"fx/1f44e.webp":[96,96],"fx/1f327-fe0f.webp":[96,96],"fx/1f4d7.webp":[96,96],"fx/1f634.webp":[96,96],"fx/1f4e1.webp":[96,96],"fx/1fad9.webp":[96,96],"fx/1f40d.webp":[96,96],"fx/1f9e5.webp":[96,96],"fx/1f3ed.webp":[96,96],"fx/1f643.webp":[96,96],"fx/1f9f3.webp":[96,96],"fx/26cf-fe0f.webp":[96,96],"fx/1f4f7.webp":[96,96],"fx/1f3ae.webp":[96,96],"fx/2796.webp":[96,96],"fx/1f93f.webp":[96,96],"fx/1f317.webp":[96,96],"fx/1f602.webp":[96,96],"fx/1fab8.webp":[96,96],"fx/26c5.webp":[96,96],"fx/25c0-fe0f.webp":[96,96],"fx/1f442.webp":[96,96],"fx/1f62e.webp":[96,96],"fx/26ab.webp":[96,96],"fx/1f6e3-fe0f.webp":[96,96],"fx/1f468-200d-1f469-200d-1f467.webp":[96,96],"fx/1f511.webp":[96,96],"fx/1f9e9.webp":[96,96],"fx/1f680.webp":[96,96],"fx/2b50.webp":[96,96],"fx/1f4e6.webp":[96,96],"fx/274c.webp":[96,96],"fx/1f449.webp":[96,96],"fx/1f3f7-fe0f.webp":[96,96],"fx/1f9a3.webp":[96,96],"fx/1f4d0.webp":[96,96],"fx/1f44b.webp":[96,96],"fx/1f4a7.webp":[96,96],"fx/270b.webp":[96,96],"fx/1f388.webp":[96,96],"fx/1fae8.webp":[96,96],"fx/1f3d6-fe0f.webp":[96,96],"fx/1f465.webp":[96,96],"fx/1f9cd.webp":[96,96],"fx/1f6d1.webp":[96,96],"fx/1fa84.webp":[96,96],"fx/1f648.webp":[96,96],"fx/1f30a.webp":[96,96],"fx/1f6a6.webp":[96,96],"fx/1f9ee.webp":[96,96],"fx/1f392.webp":[96,96],"fx/1f6e4-fe0f.webp":[96,96],"fx/1f3c5.webp":[96,96],"fx/1f916.webp":[96,96],"fx/1f500.webp":[96,96],"fx/2705.webp":[96,96],"fx/2600-fe0f.webp":[96,96],"fx/1f310.webp":[96,96],"fx/1f605.webp":[96,96],"fx/1f6cf-fe0f.webp":[96,96],"fx/1f9c3.webp":[96,96],"fx/1f3ab.webp":[96,96],"fx/1f469.webp":[96,96],"fx/1fa9e.webp":[96,96],"fx/1f3e8.webp":[96,96],"fx/1f6df.webp":[96,96],"fx/1f53a.webp":[96,96],"fx/1f6aa.webp":[96,96],"fx/1f9b4.webp":[96,96],"fx/1f995.webp":[96,96],"fx/1f3eb.webp":[96,96],"fx/1f4b0.webp":[96,96],"fx/2716-fe0f.webp":[96,96],"fx/2702-fe0f.webp":[96,96],"fx/2728.webp":[96,96],"fx/1f9c2.webp":[96,96],"fx/1f5bc-fe0f.webp":[96,96],"fx/1f3ac.webp":[96,96],"fx/1f487.webp":[96,96],"fx/1f4f1.webp":[96,96],"fx/1f468.webp":[96,96],"fx/1f604.webp":[96,96],"fx/1f3a8.webp":[96,96],"fx/1f4aa.webp":[96,96],"fx/1f33f.webp":[96,96],"fx/1f917.webp":[96,96],"fx/1f501.webp":[96,96],"fx/2753.webp":[96,96],"fx/1f468-200d-1f373.webp":[96,96],"fx/1f5d1-fe0f.webp":[96,96],"fx/1f517.webp":[96,96],"fx/1f3b2.webp":[96,96],"fx/1f9ed.webp":[96,96],"fx/1f393.webp":[96,96],"fx/1f326-fe0f.webp":[96,96],"fx/1f686.webp":[96,96],"fx/1f6a7.webp":[96,96],"fx/26f0-fe0f.webp":[96,96],"fx/1f537.webp":[96,96],"fx/1f3e5.webp":[96,96],"fx/1f64b.webp":[96,96],"fx/1f4ca.webp":[96,96],"fx/1f9f9.webp":[96,96],"fx/1f3a4.webp":[96,96],"fx/1f0cf.webp":[96,96],"fx/1f521.webp":[96,96],"fx/1f31f.webp":[96,96],"fx/1f464.webp":[96,96],"fx/1f389.webp":[96,96],"fx/1f366.webp":[96,96],"fx/1f6e2-fe0f.webp":[96,96],"fx/1f4a6.webp":[96,96],"fx/270c-fe0f.webp":[96,96],"fx/1f331.webp":[96,96],"fx/1f4d1.webp":[96,96],"fx/1faa8.webp":[96,96],"fx/1f3da-fe0f.webp":[96,96],"fx/26d1-fe0f.webp":[96,96],"fx/1f95a.webp":[96,96],"fx/1f5fa-fe0f.webp":[96,96],"fx/1f7e1.webp":[96,96],"fx/1f468-200d-1f3eb.webp":[96,96],"fx/1f308.webp":[96,96],"fx/1f468-200d-1f469-200d-1f467-200d-1f466.webp":[96,96],"fx/1f426.webp":[96,96],"fx/1f975.webp":[96,96],"fx/1f9fa.webp":[96,96],"fx/1fa90.webp":[93,96],"fx/1f4cb.webp":[96,96],"fx/1f4c9.webp":[96,96],"fx/1f3a7.webp":[96,96],"fx/1f1f0-1f1ed.webp":[96,96],"fx/1f467.webp":[96,96],"fx/1f31e.webp":[96,96],"fx/1f522.webp":[96,96],"fx/1f4a5.webp":[96,96],"fx/1f37d-fe0f.webp":[96,96],"fx/1f69d.webp":[96,96],"fx/1f332.webp":[96,96],"fx/1f50e.webp":[96,96],"fx/1f4d2.webp":[96,96],"fx/1f4e4.webp":[96,96],"fx/1f64b-200d-2640-fe0f.webp":[96,96],"fx/1f373.webp":[96,96],"fx/1f9e0.webp":[96,96],"fx/1f9b7.webp":[96,96],"fx/1f1f1-1f1e6.webp":[96,96],"fx/1f3ea.webp":[96,96],"fx/1f4c5.webp":[96,96],"fx/1f96d.webp":[96,96],"fx/1f32b-fe0f.webp":[96,96],"fx/2764-fe0f.webp":[96,96],"fx/1f312.webp":[96,96],"fx/1f9d1-200d-1f52c.webp":[96,96],"fx/1f4ab.webp":[96,96],"fx/1f33e.webp":[96,96],"fx/1f914.webp":[96,96],"fx/1f6b2.webp":[96,96],"fx/2615.webp":[96,96],"fx/1f3dd-fe0f.webp":[96,96],"fx/1f4e8.webp":[96,96],"fx/1f451.webp":[96,96],"fx/270f-fe0f.webp":[96,96],"fx/1f58d-fe0f.webp":[96,96],"fx/1f684.webp":[96,96],"fx/1f5d2-fe0f.webp":[96,96],"fx/1f325-fe0f.webp":[96,96],"fx/1f9d1-200d-1f91d-200d-1f9d1.webp":[96,96],"fx/1f450.webp":[96,96],"fx/1f4dd.webp":[96,96],"fx/1f3c6.webp":[96,96],"fx/1f368.webp":[96,96],"fx/1fae7.webp":[96,96],"fx/1f4ac.webp":[96,96],"fx/1f4a8.webp":[96,96],"fx/1f36c.webp":[96,96],"fx/1f52d.webp":[96,96],"fx/1f313.webp":[96,96],"fx/1f4c4.webp":[96,96],"fx/1f5f3-fe0f.webp":[96,96],"fx/1f305.webp":[96,96],"fx/1f6a9.webp":[96,96],"fx/23f8-fe0f.webp":[96,96],"fx/1f68c.webp":[96,96],"fx/1f3db-fe0f.webp":[96,96],"fx/26c8-fe0f.webp":[96,96],"fx/1f4e5.webp":[96,96],"fx/1f328-fe0f.webp":[96,96],"fx/1f9a0.webp":[96,96],"fx/1f333.webp":[96,96],"fx/26a1.webp":[96,96],"fx/1f50d.webp":[96,96],"fx/1f41f.webp":[96,96],"fx/25b6-fe0f.webp":[96,96],"fx/1f466.webp":[96,96],"fx/1f60a.webp":[96,96],"fx/1f523.webp":[96,96],"fx/1f431.webp":[96,96],"fx/1f4c8.webp":[96,96],"fx/1f4cc.webp":[96,96],"fx/1f4be.webp":[96,96],"fx/1f30b.webp":[96,96],"fx/1f7e0.webp":[96,96],"fx/1f5dc-fe0f.webp":[96,96],"fx/2697-fe0f.webp":[96,96],"fx/1f309.webp":[96,96],"fx/1f355.webp":[96,96],"fx/1f343.webp":[96,96],"fx/1f3af.webp":[96,96],"fx/1f528.webp":[96,96],"fx/2640-fe0f.webp":[96,96],"fx/1f52c.webp":[96,96],"fx/2795.webp":[96,96],"fx/1f46f.webp":[96,96],"fx/1f4ad.webp":[96,96],"fx/1f504.webp":[96,96],"fx/1f4d8.webp":[96,96],"fx/26aa.webp":[96,96],"fx/1f338.webp":[96,96],"fx/1f3c1.webp":[96,96],"fx/2b1b.webp":[96,96],"fx/1f336-fe0f.webp":[96,96],"fx/1f4dc.webp":[96,96],"fx/1f512.webp":[96,96],"fx/1f6c2.webp":[96,96],"fx/1f6f5.webp":[96,96],"fx/1f9ea.webp":[96,96],"fx/1f6a2.webp":[96,96],"fx/1f3d9-fe0f.webp":[96,96],"fx/1f6cd-fe0f.webp":[96,96],"fx/1f532.webp":[96,96],"fx/1f3e0.webp":[96,96],"fx/1f32c-fe0f.webp":[96,96],"fx/1f4bb.webp":[96,96],"fx/1f6d5.webp":[96,96],"fx/1f973.webp":[96,96],"fx/1f420.webp":[96,96],"fx/1f4cd.webp":[96,96],"fx/1f436.webp":[96,96],"fx/1f48e.webp":[96,96],"fx/1f932.webp":[96,96],"fx/1f524.webp":[96,96],"fx/1f41a.webp":[96,96],"fx/1f334.webp":[96,96],"fx/3030-fe0f.webp":[96,96],"fx/1f5c2-fe0f.webp":[96,96],"fx/1f637.webp":[96,96],"fx/1f3de-fe0f.webp":[96,96],"fx/2744-fe0f.webp":[96,96],"fx/2328-fe0f.webp":[96,96],"fx/2b55.webp":[96,96],"fx/1f95e.webp":[96,96],"fx/1f4e3.webp":[96,96],"fx/1f469-200d-1f3eb.webp":[96,96],"fx/1f4d5.webp":[96,96],"fx/1f91d.webp":[96,96],"fx/1f5d3-fe0f.webp":[96,96],"fx/1f9d1.webp":[96,96],"fx/1f525.webp":[96,96],"fx/1f9ca.webp":[96,96],"fx/1f319.webp":[96,96],"fx/1f437.webp":[96,96],"fx/1f964.webp":[96,96],"fx/2714-fe0f.webp":[96,96],"fx/1f5a8-fe0f.webp":[96,96],"fx/1f35c.webp":[96,96],"fx/1f64f.webp":[96,96],"fx/1f3e1.webp":[96,96],"fx/1f4bc.webp":[96,96],"fx/1f5ff.webp":[96,96],"fx/1f30d.webp":[96,96],"fx/1f49b.webp":[96,96],"fx/1f7e6.webp":[96,96],"fx/1f6e0-fe0f.webp":[96,96],"fx/1f63a.webp":[96,96],"fx/27a1-fe0f.webp":[96,96],"fx/23f9-fe0f.webp":[96,96],"fx/2b1c.webp":[96,96],"fx/1f4d9.webp":[96,96],"fx/2604-fe0f.webp":[96,96],"fx/1f3dc-fe0f.webp":[96,96],"fx/1f440.webp":[96,96],"fx/1f381.webp":[96,96],"fx/1f552.webp":[96,96],"fx/1f573-fe0f.webp":[96,96],"fx/267b-fe0f.webp":[96,96],"fx/1f600.webp":[96,96],"fx/1f315.webp":[96,96],"fx/1f342.webp":[96,96],"fx/2696-fe0f.webp":[96,96],"fx/1f97e.webp":[96,96],"fx/23f3.webp":[96,96],"fx/1f3ef.webp":[96,96],"projects/reflection.svg":[1000,667],"projects/soil-erosion.webp":[1000,667],"projects/filter-kitchen-practical-real.webp":[1536,1024],"projects/clay-elephant.webp":[1000,667],"projects/filter.svg":[1000,667],"samples/issie-w15.svg":[600,315],"samples/issie-s3.svg":[600,305],"samples/issie-s2.svg":[600,300],"samples/issie-w14.svg":[600,312],"samples/issie-s1.svg":[600,300],"samples/issie-s5.svg":[600,290],"samples/issie-s4.svg":[600,305],"samples/issie-w12.svg":[600,300],"samples/issie-s6.svg":[1000,667],"samples/fraction-area.svg":[600,305],"samples/story-mountain.svg":[600,330],"samples/lyra-b1-transverse.svg":[600,300],"samples/algebra-tiles.svg":[600,295],"samples/daisy-r6.svg":[600,280],"samples/lyra-b2.svg":[600,318],"samples/lyra-b1-slinky.svg":[600,300],"samples/daisy-r3.svg":[600,295],"samples/inequalities.svg":[600,325],"samples/table-graph.svg":[600,315],"samples/issie-e6.svg":[600,290],"lesson-stickers/science.webp":[104,104],"lesson-stickers/social.webp":[104,104],"lesson-stickers/english.webp":[104,104],"lesson-stickers/health.webp":[104,104],"lesson-stickers/geography.webp":[104,104],"lesson-stickers/maths.webp":[104,104],"theme/daisy-gold-hero.webp":[480,480],"theme/daisy-mark.svg":[48,48],"theme/snow.svg":[180,140],"theme/daisy-hero-xmas.svg":[260,200],"theme/daisy-hero-xmas.webp":[312,440],"theme/lyra-hero-xmas.webp":[429,540],"theme/daisy-gold-garland.svg":[160,44],"theme/daisy-gold-pattern.svg":[220,220],"theme/issie-hero-xmas.webp":[434,540],"theme/issie-hero.webp":[434,540],"theme/confetti.svg":[160,120],"theme/daisy-gold-cat-money.webp":[200,200],"theme/issie-mark.svg":[48,48],"theme/lyra-mark.svg":[48,48],"theme/lyra-hero.webp":[429,540],"theme/issie-hero.svg":[260,200],"theme/lyra-hero.svg":[260,200],"theme/xmas-garland.svg":[160,44],"theme/daisy-gold-cat-cut.webp":[480,480],"theme/lyra-hero-xmas.svg":[260,200],"theme/daisy-gold-mark.svg":[48,48],"theme/issie-hero-xmas.svg":[260,200],"theme/daisy-hero.svg":[260,200],"issie/ans-rio.svg":[910,798],"issie/m11-1-volume-5x4x3.svg":[1200,720],"issie/s8-4-moon-phase-atlas.webp":[1500,1000],"issie/map-chiangmai.svg":[926,616],"issie/h4-2-nutrient-foods.webp":[1536,1024],"issie/w4-cloud.svg":[600,300],"issie/w2-words.svg":[600,310],"issie/m6-machine.svg":[600,290],"issie/w5-1-two-air-columns.webp":[1200,800],"issie/w14-lightning.svg":[600,305],"issie/m16-1-coordinate-lift-example.webp":[1536,1024],"issie/ss17-2-china-laos-railway-illustration.webp":[1200,800],"issie/ss-card-cambodia.svg":[640,350],"issie/w6-station.svg":[600,335],"issie/ss8-4-thai-festival-calendar.webp":[1200,800],"issie/w12-conduction.svg":[600,318],"issie/ans-45-105.svg":[910,777],"issie/s10-3-space-objects-atlas.webp":[1200,800],"issie/e4-2-object-pronoun-receiver.webp":[1200,800],"issie/m3-evaluate.svg":[600,290],"issie/e6-cancel.svg":[600,280],"issie/h1-routes.svg":[800,330],"issie/w6-read.svg":[600,380],"issie/map-clue-world.svg":[1170,686],"issie/map-30s-120e.svg":[926,616],"issie/e6-words.svg":[600,270],"issie/h4-1-healthy-plate-realistic.webp":[1200,800],"issie/e3-model.svg":[600,355],"issie/s2-3-ice-and-wind-carvers.webp":[1200,800],"issie/w7-2-dew-spider-web.webp":[1200,800],"issie/ss7-1-north-isan-landscape.webp":[1200,800],"issie/ans-prime.svg":[1170,686],"issie/s3-2-one-river-basin.webp":[1200,800],"issie/flag-malaysia.svg":[300,200],"issie/w8-2-seaside-inland-seasons.webp":[1200,800],"issie/m3-word-expr.svg":[600,295],"issie/m4-undo-plus.svg":[600,302],"issie/ans-20-55.svg":[910,777],"issie/flag-timor-leste.svg":[300,200],"issie/m15-house.svg":[520,340],"issie/s10-2-rocky-and-giant-planets.webp":[1200,800],"issie/w10-ozone.svg":[600,325],"issie/m5-solutions.svg":[600,280],"issie/map-ottawa.svg":[926,616],"issie/w7-1-ten-seat-air-bus.webp":[1200,800],"issie/m3-like-terms.svg":[600,285],"issie/map-sydney.svg":[926,616],"issie/ss5-3-monsoon-rice-seasons.webp":[1200,800],"issie/m3-exponent.svg":[600,290],"issie/ss-card-timor-leste.svg":[640,350],"issie/h4-3-eight-teaspoons-example.webp":[1200,800],"issie/m17-2-party-age-outlier.webp":[1536,1024],"issie/ss16-1-urban-rural.webp":[1536,1024],"issie/ss5-2-mekong-river-source-map.svg":[1200,800],"issie/ans-36-138.svg":[910,735],"issie/draw-station.jpg":[1152,864],"issie/m8-3-triangle-missing-height.webp":[1536,1024],"issie/w4-3-precipitation-realistic.webp":[1536,1024],"issie/ss11-2-renewable-resources-real.webp":[1536,1024],"issie/ss1-timeline.svg":[800,390],"issie/ss-card-myanmar.svg":[640,350],"issie/m6-graph.svg":[600,305],"issie/m13-2-fruit-tally-real.webp":[1536,1024],"issie/draw-station-gemini.jpg":[1344,756],"issie/ans--80-15.svg":[910,777],"issie/w4-4-cloud-height-shelves.webp":[1200,800],"issie/m11-4-cube-layers-exact.svg":[1200,690],"issie/w3-front.svg":[600,310],"issie/ss7-2-central-south-landscape.webp":[1200,800],"issie/e5-tall.svg":[600,305],"issie/m11-6-composite-l-prism.svg":[1200,720],"issie/w14-compare.svg":[600,325],"issie/m7-3-parallelogram-missing-height.webp":[1536,1024],"issie/w11-anemometer.svg":[600,320],"issie/e5-rules.svg":[600,295],"issie/s7-1-leaning-earth-axis.svg":[1200,800],"issie/map-mumbai.svg":[926,616],"issie/w9-biomes.svg":[600,310],"issie/w5-isobar-spacing-mate.svg":[360,282],"issie/w11-pressure.svg":[600,315],"issie/w14-hurricane.svg":[600,345],"issie/map-30n-75e.svg":[926,616],"issie/ss8-1-water-light-festivals.webp":[1536,1024],"issie/map-indian.svg":[926,658],"issie/w12-radiation.svg":[600,305],"issie/h2-pool.svg":[800,350],"issie/ss1-asean-membership-timeline.svg":[1200,800],"issie/m12-1-mean-cubes-real.webp":[1536,1024],"issie/w6-3-weather-map-training.svg":[1200,800],"issie/m16-2-coordinate-length.svg":[1200,800],"issie/w13-belts.svg":[600,352],"issie/m3-distribute.svg":[600,270],"issie/w8-winds.svg":[600,335],"issie/m6-table.svg":[600,275],"issie/m9-two-copies.svg":[600,450],"issie/ss-card-indonesia.svg":[640,350],"issie/s1-2-organic-inorganic-humus.webp":[1280,853],"issie/s4-3-sand-turns-stone.webp":[1200,800],"issie/e3-steps.svg":[600,300],"issie/h2-areas.svg":[800,290],"issie/ans-code.svg":[1170,728],"issie/ans--30-120.svg":[910,777],"issie/e5-irregular.svg":[600,290],"issie/map-hawaii.svg":[926,574],"issie/w2-1-air-mass-sponge.webp":[1200,800],"issie/ss8-3-asean-foods.webp":[1536,1024],"issie/ss-card-laos.svg":[640,350],"issie/m3-order.svg":[600,290],"issie/ss-card-malaysia.svg":[640,350],"issie/m5-mouth.svg":[600,300],"issie/ss-card-vietnam.svg":[640,350],"issie/ans-london.svg":[910,777],"issie/h3-move.svg":[800,295],"issie/map-arctic.svg":[926,658],"issie/w11-station.svg":[600,315],"issie/w11-windvane.svg":[600,325],"issie/ss15-1-greenhouse-lorry.jpg":[1280,853],"issie/m4-undo-minus.svg":[600,302],"issie/map-45s.svg":[926,574],"issie/s9-3-spring-neap-alignment.svg":[1200,800],"issie/ss15-1-greenhouse-effect-realistic.webp":[1200,800],"issie/ans-30-30.svg":[910,777],"issie/flag-laos.svg":[300,200],"issie/ans-60--150.svg":[910,777],"issie/flag-cambodia.svg":[300,200],"issie/m8-1-half-parallelogram.svg":[1200,800],"issie/s3-3-north-american-divides-usgs.webp":[540,481],"issie/s10-1-planet-line-railway.svg":[1200,800],"issie/s7-2-seasons-orbit-model.svg":[1200,800],"issie/w15-longitude.svg":[600,340],"issie/s8-moon-reflected-light-gpt.webp":[1200,800],"issie/map-80s-15e.svg":[926,616],"issie/ss1-pillars.svg":[800,370],"issie/w15-coordinates.svg":[600,330],"issie/draw-delta.jpg":[1152,864],"issie/ans-60-15.svg":[910,777],"issie/w9-types.svg":[600,310],"issie/ans-60-100.svg":[910,777],"issie/m1-balance.svg":[600,300],"issie/ss13-2-rice-farm-to-table.webp":[1536,1024],"issie/w14-names.svg":[600,300],"issie/s8-3-moon-half-lit-orbit.svg":[1200,800],"issie/m18-3-range-iqr.svg":[1200,800],"issie/h2-throw.svg":[800,360],"issie/ss-card-singapore.svg":[640,350],"issie/ans-0--60.svg":[910,777],"issie/s2-gravity-rockfall-gpt.webp":[1200,800],"issie/m11-2-half-foot-tray.webp":[1500,996],"issie/ans--20-15.svg":[910,777],"issie/e8-2-time-prepositions-clock-calendar.webp":[1536,1024],"issie/ss14-3-ayutthaya-wat-chaiwatthanaram.webp":[1200,800],"issie/s7-3-four-daylight-windows.webp":[1200,800],"issie/e4-object.svg":[600,235],"issie/map-london.svg":[926,616],"issie/w6-3-weather-map-winds-verified.svg":[1200,800],"issie/s11-3-three-rock-kitchens.webp":[1200,800],"issie/h3-door.svg":[800,360],"issie/draw-atmosphere-gemini.jpg":[864,1152],"issie/map-45n-90w.svg":[926,616],"issie/draw-soil.jpg":[1200,904],"issie/ans-45--100.svg":[910,777],"issie/map-60n-15e.svg":[926,616],"issie/m14-3-reading-histogram.webp":[1536,1024],"issie/flag-brunei.svg":[300,200],"issie/ss14-1-angkor-wat-photo.webp":[1200,605],"issie/ans-arctic.svg":[1170,770],"issie/ss13-3-mango-supply-demand-thai.svg":[1536,1024],"issie/ans-25--105.svg":[910,777],"issie/e7-acts.svg":[600,305],"issie/ss10-1-needs-wants.webp":[1536,1024],"issie/w13-breeze.svg":[600,305],"issie/ss10-2-goods-services.webp":[1536,1024],"issie/e5-double.svg":[600,280],"issie/m13-1-books-dot-plot.webp":[1536,1024],"issie/flag-indonesia.svg":[300,200],"issie/w12-convection.svg":[600,318],"issie/w8-latitude.svg":[600,380],"issie/m10-2-cube-six-square-net.webp":[1536,1024],"issie/m7-1-parallelogram-cut.svg":[1200,800],"issie/w3-warm.svg":[600,300],"issie/ss4-religion.svg":[1075,260],"issie/ans-chiangmai.svg":[910,752],"issie/s8-high-low-tide-gpt.webp":[1200,800],"issie/w12-hot-cold.svg":[600,315],"issie/s4-2-erosion-over-time.webp":[1200,800],"issie/w15-grid.svg":[600,310],"issie/w8-3-mountain-catches-rain.webp":[1200,800],"issie/w-precip.svg":[600,562],"issie/w15-latitude.svg":[600,320],"issie/draw-heat.jpg":[1152,864],"issie/w13-jetstream.svg":[600,325],"issie/m18-2-seven-fish-quartiles.webp":[1536,1024],"issie/s8-4-eight-moon-gallery.svg":[1200,800],"issie/ans-mumbai.svg":[910,735],"issie/m18-1-five-number-summary.svg":[1200,800],"issie/w10-gases.svg":[600,310],"issie/flag-myanmar.svg":[300,200],"issie/w3-1-balloon-misty-valley.webp":[1200,800],"issie/ss-card-philippines.svg":[640,350],"issie/w9-lines.svg":[600,320],"issie/s11-1-granite-mineral-specimens.webp":[1536,1024],"issie/e4-1-subject-pronoun-doer.webp":[1200,800],"issie/ans-45s.svg":[1170,686],"issie/ss-card-thailand.svg":[640,350],"issie/m15-lshape.svg":[520,360],"issie/s11-2-mineral-detective-lab.webp":[1200,800],"issie/map-prime.svg":[926,574],"issie/ss14-2-sukhothai-wat-mahathat.webp":[1200,800],"issie/ans-indian.svg":[1170,770],"issie/ans--25-135.svg":[910,777],"issie/e4-cover.svg":[600,260],"issie/w9-zones.svg":[600,315],"issie/s3-2-watershed-complete-divide.svg":[1536,1024],"issie/m4-solution.svg":[600,305],"issie/s13-1-fault-slip-focus.svg":[1200,800],"issie/map-30s-60w.svg":[926,616],"issie/draw-rocks.jpg":[1152,864],"issie/w11-humidity.svg":[600,315],"issie/w3-occluded-stationary.svg":[960,640],"issie/ss11-3-reduce-reuse-recycle-real.webp":[1536,1024],"issie/m11-5-litre-cube.webp":[1500,1000],"issie/flag-philippines.svg":[300,200],"issie/e2-test.svg":[600,310],"issie/w-heatindex.svg":[600,510],"issie/e4-subject.svg":[600,235],"issie/e4-2-object-pronoun-period-verified.svg":[1200,800],"issie/ans--30--60.svg":[910,777],"issie/m16-grid.svg":[600,330],"issie/e1-fewer.svg":[600,305],"issie/map-0-60w.svg":[926,616],"issie/m11-3-missing-height-exact.svg":[1200,720],"issie/e1-avoid.svg":[600,310],"issie/ss6-1-asean-exports.webp":[1400,933],"issie/e1-1-bring-take-board-game.webp":[1536,1024],"issie/s12-3-shield-and-composite.webp":[1200,800],"issie/flag-singapore.svg":[300,200],"issie/ans-hawaii.svg":[910,651],"issie/ss18-2-tourism-benefits-costs.webp":[1280,853],"issie/map-pacific.svg":[926,658],"issie/ans-15-45.svg":[910,777],"issie/ss8-2-asean-family-festivals.webp":[1536,1024],"issie/weather-station-tools.webp":[1536,1024],"issie/m8-1-half-parallelogram-stacked.svg":[1200,800],"issie/ss12-2-whale-island-key.svg":[1200,800],"issie/map-code.svg":[926,616],"issie/s8-2-moon-grows-shrinks.svg":[1200,800],"issie/m5-signs.svg":[600,290],"issie/ss13-3-mango-supply-demand.webp":[1536,1024],"issie/w10-atmosphere.svg":[600,320],"issie/map-rio.svg":[926,616],"issie/s13-3-earthquake-three-moves.webp":[1200,800],"issie/ans-sydney.svg":[910,777],"issie/w11-temperature.svg":[600,315],"issie/ss12-1-compass-rose-exact.svg":[1200,800],"issie/e1-5-teach-learn.webp":[1536,1024],"issie/w13-coriolis.svg":[600,320],"issie/e7-example.svg":[600,285],"issie/ans-ottawa.svg":[910,735],"issie/draw-soil-gemini.jpg":[1344,756],"issie/w3-cold.svg":[600,300],"issie/ss18-2-tourism-coral-verified.webp":[1280,853],"issie/ss18-2-tourism-coral-verified.png":[1024,683],"issie/ans-57-10.svg":[910,845],"issie/flag-thailand.svg":[300,200],"issie/e8-1-prepositions-real-objects.webp":[1536,1024],"issie/w1-troposphere.svg":[600,315],"issie/m8-2-triangle-fabric-area.webp":[1536,1024],"issie/s4-1-early-earth-artist.webp":[1200,800],"issie/s9-2-two-tidal-bulges.svg":[1200,800],"issie/ss15-2-climate-impacts-southeast-asia.webp":[1200,800],"issie/weather-station-tools-precise.webp":[1536,1024],"issie/m3-words.svg":[600,285],"issie/s1-soil-mixture-gpt.webp":[1200,800],"issie/ss-card-brunei.svg":[640,350],"issie/ss4-gov.svg":[800,360],"issie/ans-30-75.svg":[910,777],"issie/s8-6-two-eclipse-lineups.svg":[1200,800],"issie/ans-atlantic.svg":[1170,770],"issie/s3-2-watershed-ridge-correct.webp":[1280,853],"issie/w-watercycle.svg":[600,562],"issie/ans-30s-60w.svg":[910,777],"issie/s10-1-planet-atlas.webp":[1500,1000],"issie/map-atlantic.svg":[926,658],"issie/m14-1-pool-age-histogram.webp":[1536,1024],"issie/weather-station-drawing.svg":[1200,790],"issie/w13-why-wind.svg":[600,335],"issie/s7-3-arctic-daylight-verified.webp":[1320,880],"issie/draw-atmosphere.jpg":[1152,864],"issie/gpt-w4-1.jpg":[1200,800],"issie/ss4-sort.svg":[680,1407],"issie/e3-3-flyer-contrast.webp":[1536,1024],"issie/s12-2-usgs-ring-of-fire.webp":[1046,776],"issie/map-60n-150w.svg":[926,616],"issie/ans-40-30.svg":[910,777],"issie/e1-accept.svg":[600,305],"issie/s5-roadcut-cross-section-gpt.webp":[1200,800],"issie/s9-1-pier-two-sea-levels.webp":[1200,800],"issie/ss7-3-thai-regional-food.webp":[1280,853],"issie/w10-layers.svg":[600,345],"issie/ans-shanghai.svg":[910,735],"issie/m11-4-cube-layers-label-clear.svg":[1200,690],"issie/m10-3-prism-three-face-pairs.webp":[1536,1024],"issie/gpt-w4-2.jpg":[1200,800],"issie/m4-bar.svg":[600,295],"issie/w5-pressure.svg":[600,300],"issie/ans-pacific.svg":[1170,770],"issie/map-shanghai.svg":[926,616],"issie/ss5-1-southeast-asia-mainland-islands.svg":[1200,800],"issie/w13-2-coriolis-correct-bend.svg":[1200,800],"issie/m14-2-pool-histogram.svg":[1200,800],"issie/flag-vietnam.svg":[300,200],"issie/w2-4-air-mass-birthplaces.webp":[1200,800],"issie/ans-45--90.svg":[910,777],"issie/w14-tornado.svg":[600,322],"issie/m7-2-garden-perpendicular-height.webp":[1200,800],"issie/m10-1-three-nets.svg":[1200,800],"issie/w1-weather-climate.svg":[600,315],"issie/ss12-3-map-scale-exact.svg":[1200,800],"issie/map-world.svg":[926,574],"issie/h1-boil.svg":[800,240],"lyra/b8-order.svg":[600,310],"lyra/lyra-b4-1.jpg":[800,600],"lyra/gpt-b5-7.jpg":[1200,800],"lyra/mp3-similar.svg":[760,410],"lyra/f1-7-leaf-building-section.webp":[1200,800],"lyra/f4-2-pollination-two-worlds.webp":[1200,800],"lyra/f2-7-litmus-versus-universal.webp":[1200,800],"lyra/ms5-lines.svg":[528,608],"lyra/e5-2-broken-lamp-circuits.webp":[1200,800],"lyra/a7-temperature.svg":[600,280],"lyra/a6-physical.svg":[600,511],"lyra/ge3-4-waterfall-four-sketches.webp":[1200,800],"lyra/d3-balance.svg":[760,330],"lyra/e5-7-home-electric-safety.webp":[1200,800],"lyra/ge3-waterfall-teaching.webp":[1000,1534],"lyra/e5-circuits.svg":[600,320],"lyra/ms5-rules.svg":[700,434],"lyra/f3-3-yeast-mixture-single-label.jpg":[1400,933],"lyra/ms5-x2.svg":[520,364],"lyra/mp2-2-double-number-line-money.svg":[1200,800],"lyra/e2-4-cup-force-diagram.webp":[1200,800],"lyra/gpt-b5-6.jpg":[1200,800],"lyra/b6-refraction.svg":[600,330],"lyra/lyra-b4-0.jpg":[800,600],"lyra/e2-5-resultant-force-roads.webp":[1200,800],"lyra/a7-melting-point.svg":[600,511],"lyra/lyra-b4-2.jpg":[800,600],"lyra/ma2-tiles.svg":[760,321],"lyra/gpt-ms2-2.jpg":[1200,800],"lyra/d5-metals.svg":[760,345],"lyra/e5-4-trace-the-loop.webp":[1200,800],"lyra/a2-alloy.svg":[600,511],"lyra/mp3-3-similar-triangles-scale.webp":[1536,1024],"lyra/d6-1-periodic-table-city.webp":[1200,800],"lyra/b5-plane-mirror.svg":[600,320],"lyra/mp2-money-readable.svg":[600,406],"lyra/me5-steps.svg":[760,315],"lyra/mf4-mixed.svg":[760,323],"lyra/d2-sides.svg":[760,250],"lyra/ge3-5-famous-waterfalls-real-photos.svg":[1200,800],"lyra/d5-nonmetals.svg":[760,339],"lyra/c4-enzymes.svg":[760,355],"lyra/mf2-pizza-stacked.svg":[760,300],"lyra/b4-transmit.svg":[600,330],"lyra/b8-spectrum.svg":[600,320],"lyra/mp1-unitary-readable.svg":[600,371],"lyra/ge7-balance.svg":[760,376],"lyra/c5-4-nutrient-metro-map.webp":[1200,800],"lyra/f1-4-light-rate-label-verified.svg":[1200,800],"lyra/mp2-graph.svg":[760,500],"lyra/a4-ratio.svg":[600,295],"lyra/a5-equations.svg":[600,295],"lyra/a5-reaction-balanced.svg":[680,377],"lyra/e6-2-compasses-magnetic-field.webp":[1200,800],"lyra/f2-5-metal-acid-duel.webp":[1200,800],"lyra/e7-1-door-moment-plan.webp":[1200,800],"lyra/b2-echo.svg":[600,511],"lyra/ge10-boundary-correct.svg":[880,530],"lyra/e3-6-square-metre-zoom.webp":[1200,800],"lyra/b7-apple.svg":[600,350],"lyra/c4-2-digestive-enzymes-premium.svg":[1200,800],"lyra/a8-cms.svg":[600,285],"lyra/ma4-area.svg":[760,300],"lyra/f2-6-acid-rain-journey.webp":[1200,800],"lyra/b1-vacuum.svg":[600,563],"lyra/mp1-table-readable.svg":[600,407],"lyra/b5-angle-reflection.svg":[600,362],"lyra/b7-dispersion.svg":[600,305],"lyra/mg1-quadrants.svg":[760,483],"lyra/b8-radio.svg":[600,511],"lyra/b2-audible.svg":[600,320],"lyra/ge9-3-chiang-mai-climate-graph.svg":[1200,800],"lyra/mr4-squash.svg":[760,381],"lyra/ge3-4-waterfall-retreat-real.webp":[1536,1024],"lyra/e5-3-voltmeter-ammeter-circuit.webp":[1200,800],"lyra/b8-visible.svg":[600,511],"lyra/me1-balance.svg":[760,345],"lyra/b5-reflected.svg":[600,362],"lyra/f4-3-flower-to-seeds.webp":[1200,800],"lyra/mr2-whole.svg":[760,300],"lyra/c4-2-digestive-enzyme-models.svg":[1200,800],"lyra/ge13-3-migration-push-pull.webp":[1536,1024],"lyra/a2-sort.svg":[600,295],"lyra/b8-infrared.svg":[600,511],"lyra/d6-2-group-one-atoms.webp":[1200,800],"lyra/ge2-transport.svg":[760,363],"lyra/mf5-letters.svg":[760,260],"lyra/f1-4-limiting-factor-graphs.webp":[1200,800],"lyra/c2-protein-fat-real.webp":[1536,1024],"lyra/d7-2-metals-acid-bubbles.webp":[1200,800],"lyra/b4-luminous.svg":[600,330],"lyra/me3-both.svg":[760,333],"lyra/ge12-2-rainforest-layers-correct.webp":[1280,853],"lyra/mp2-money.svg":[760,310],"lyra/f1-5-pondweed-lamp-distance.webp":[1200,800],"lyra/d1-1-chemistry-photo-comparison.webp":[1320,880],"lyra/ms2-turn-readable.svg":[700,300],"lyra/b2-ultrasound.svg":[600,320],"lyra/ge8-evidence.svg":[760,320],"lyra/f3-3-yeast-dough-fermentation.webp":[1536,1024],"lyra/ge6-3-day-around-world-map.webp":[1200,800],"lyra/b4-nonluminous.svg":[600,330],"lyra/ge3-valley.svg":[760,379],"lyra/c1-foods.svg":[760,345],"lyra/b4-opaque.svg":[600,330],"lyra/b1-frequency.svg":[600,320],"lyra/a5-mono-di.svg":[600,300],"lyra/b8-xray-hand.svg":[600,562],"lyra/b7-prism.svg":[600,305],"lyra/a6-mass.svg":[600,290],"lyra/b3-pinna.svg":[600,300],"lyra/f2-ph.svg":[600,320],"lyra/gpt-ms1-1.jpg":[1200,800],"lyra/f1-8-minerals-deficiency-plants.webp":[1536,1024],"lyra/mg5-mid.svg":[760,433],"lyra/c5-2-one-villus-cutaway.webp":[1200,800],"lyra/ge13-1-world-population-milestones.svg":[1200,800],"lyra/e3-3-dam-water-pressure.webp":[1200,800],"lyra/ge12-2-rainforest-layer-climb.webp":[1200,800],"lyra/ge4-5-floodplain-normal-flood.webp":[1536,1024],"lyra/mp4-map-readable.svg":[600,476],"lyra/e4-energy.svg":[600,320],"lyra/ms4-diagonal.svg":[520,472],"lyra/b5-incident.svg":[600,362],"lyra/a6-iron-sulfur.svg":[600,563],"lyra/mv5-triangle.svg":[760,337],"lyra/mr2-diff.svg":[760,329],"lyra/c2-starch-sugar.svg":[760,345],"lyra/c5-1-villi-atlas.webp":[1200,800],"lyra/c3-digestive-system-nih-uk.svg":[1037,1800],"lyra/d1-exothermic-endothermic-packs-gpt.webp":[1200,800],"lyra/mg6-curve.svg":[760,453],"lyra/c1-nutrient-foods-gpt.webp":[1200,800],"lyra/ms3-horizontal.svg":[520,432],"lyra/b1-vibration.svg":[600,325],"lyra/ge11-3-zigzag-longshore-drift.webp":[1200,800],"lyra/a4-count-one.svg":[600,270],"lyra/b1-compression.svg":[600,320],"lyra/e3-pressure-shoe-contact-gpt.webp":[1200,800],"lyra/b4-lightray.svg":[600,330],"lyra/ge2-erosion-2x2.svg":[400,584],"lyra/b3-nerve.svg":[600,300],"lyra/d4-table.svg":[760,300],"lyra/b7-secondary.svg":[600,330],"lyra/b8-ionising.svg":[600,348],"lyra/e5-6-wire-resistance-tunnels.webp":[1200,800],"lyra/f5-1-energy-relay-chain.webp":[1200,800],"lyra/ge12-3-rainforest-loss-protection.webp":[1280,853],"lyra/mp4-plan.svg":[760,350],"lyra/ge14-2-tokyo-night-annotated.svg":[1200,800],"lyra/mr2-3-five-equal-ratio-blocks.webp":[1536,1024],"lyra/mp4-units.svg":[760,420],"lyra/b4-absorb.svg":[600,330],"lyra/a1-liquids.svg":[600,563],"lyra/mf1-area-stacked.svg":[760,381],"lyra/e6-5-turns-and-clips.webp":[1200,800],"lyra/mg3-steep.svg":[760,477],"lyra/mp3-3-similar-triangles-exact-scale.svg":[1536,1024],"lyra/a7-cooling.svg":[600,511],"lyra/e6-magnet.svg":[600,320],"lyra/ge11-1-waves-attack-cliff.webp":[1200,800],"lyra/me4-lines.svg":[760,317],"lyra/d1-5-gas-test-clues.webp":[1200,800],"lyra/ge8-planner.svg":[760,380],"lyra/mf2-pizza.svg":[760,300],"lyra/f1-2-leaf-from-below.webp":[1200,800],"lyra/ge13-2-two-population-pyramids.svg":[1200,800],"lyra/e2-forces.svg":[600,320],"lyra/e2-tug.svg":[600,330],"lyra/ge1-profile.svg":[760,448],"lyra/c3-path.svg":[760,488],"lyra/a4-small-number.svg":[600,300],"lyra/c5-villi.svg":[760,340],"lyra/mp4-map.svg":[760,360],"lyra/a2-separate.svg":[600,563],"lyra/d2-co2.svg":[760,295],"lyra/b2-echolocation.svg":[600,563],"lyra/f5-2-food-web-case-board.webp":[1200,800],"lyra/a7-rule.svg":[600,270],"lyra/b1-wave.svg":[600,320],"lyra/b1-hertz.svg":[600,320],"lyra/b5-lateral.svg":[600,320],"lyra/a2-new.svg":[600,563],"lyra/b1-longitudinal.svg":[600,320],"lyra/a2-capitals.svg":[600,280],"lyra/a2-3questions.svg":[600,300],"lyra/ma4-4-distribute-negative-bracket.webp":[1536,1024],"lyra/b8-emwave.svg":[600,335],"lyra/c2-food-tests-hot-bath.svg":[1536,1024],"lyra/b7-primary.svg":[600,330],"lyra/a4-count-many.svg":[600,290],"lyra/f4-1-flower-half-section.webp":[1200,800],"lyra/b7-spectrum.svg":[600,310],"lyra/ge5-uses.svg":[760,330],"lyra/e8-1-two-spoons-conduction.webp":[1200,800],"lyra/b1-transverse.svg":[600,320],"lyra/mp4-units-readable.svg":[600,574],"lyra/f6-3-finch-beak-generations.webp":[1200,800],"lyra/d4-atom.svg":[760,349],"lyra/ge2-1-real-river-erosion.webp":[1280,853],"lyra/ge4-floodplain.svg":[760,353],"lyra/b3-eardrum.svg":[600,300],"lyra/mp4-6-bearing-lighthouse-exact.svg":[1200,800],"lyra/ma4-3-garden-algebra-area.webp":[1280,655],"lyra/a1-table.svg":[600,285],"lyra/c2-protein-fat.svg":[760,345],"lyra/a1-particles.svg":[600,563],"lyra/b2-loudness.svg":[600,320],"lyra/ma4-2-grid-method-algebra.webp":[1536,1024],"lyra/b6-straw.svg":[600,335],"lyra/ge9-relief.svg":[600,320],"lyra/mp4-5-bedroom-plan-scale.webp":[1536,1024],"lyra/ge7-multiplier.svg":[760,300],"lyra/me2-ways.svg":[760,319],"lyra/f2-2-litmus-two-dishes.webp":[1200,800],"lyra/ge2-2-real-river-transport.webp":[1536,1024],"lyra/mp1-unitary.svg":[760,270],"lyra/b1-rarefaction.svg":[600,320],"lyra/f1-leaf.svg":[600,320],"lyra/b3-cochlea.svg":[600,300],"lyra/ge6-7-ever-given-suez-nasa.webp":[1200,831],"lyra/mr2-4-three-shares-120.webp":[1536,1024],"lyra/b3-canal.svg":[600,300],"lyra/e8-3-infrared-satellite-panels.webp":[1200,800],"lyra/mr1-bar.svg":[760,287],"lyra/mf1-area.svg":[760,381],"lyra/b2-infrasound.svg":[600,320],"lyra/ge1-source-mouth-basin-real.webp":[1280,853],"lyra/ge6-world.svg":[760,373],"lyra/d6-3-halogen-noble-neon.webp":[1200,800],"lyra/a7-boiling-point.svg":[600,563],"lyra/ma2-2-negative-temperature-winter.jpg":[1536,1024],"lyra/a5-ide.svg":[600,300],"lyra/f6-1-twins-mirror-variation.webp":[1200,800],"lyra/c5-5-large-intestine-water.webp":[1200,800],"lyra/e6-3-electromagnet-switch-realistic.webp":[1320,880],"lyra/ms2-orders.svg":[680,1175],"lyra/mf3-kcf.svg":[760,303],"lyra/b5-reflection.svg":[600,362],"lyra/mr3-groups.svg":[760,300],"lyra/c5-3-diffusion-gut-to-blood.webp":[1200,800],"lyra/mp3-4-scale-bedroom-exact.svg":[1200,800],"lyra/ms1-lines.svg":[790,430],"lyra/e6-5-coil-turns-fair-test-realistic.webp":[1320,880],"lyra/ge7-3-samsung-vietnam-locations.svg":[1200,800],"lyra/mf3-kcf-stacked.svg":[760,303],"lyra/b4-translucent.svg":[600,330],"lyra/a8-fair.svg":[600,563],"lyra/mp2-3-miles-km-conversion-graph.webp":[1536,1024],"lyra/ge14-2-tokyo-megacity-night-nasa.webp":[1200,800],"lyra/ma3-machine.svg":[760,263],"lyra/a5-arrow.svg":[600,250],"lyra/c3-jobs.svg":[760,393],"lyra/ge9-3-chiang-mai-climate-premium.svg":[1200,800],"lyra/ge2-erosion.svg":[760,340],"lyra/mp4-plan-readable.svg":[600,555],"lyra/e1-speed.svg":[600,320],"lyra/ge10-boundary.svg":[600,320],"lyra/a7-negative.svg":[600,280],"lyra/ms3-vertical.svg":[520,330],"lyra/b1-medium.svg":[600,325],"lyra/c4-two.svg":[760,345],"lyra/a1-metals.svg":[600,563],"lyra/ge14-3-urban-challenges-solutions.webp":[1280,853],"lyra/mr4-2-pancakes-times-three.webp":[1200,800],"lyra/b2-pitch.svg":[600,320],"lyra/ma2-2-negative-temperature-number-line.webp":[1536,1024],"lyra/ge6-4-global-connections-realistic.webp":[1536,1024],"lyra/mp1-table.svg":[760,348],"lyra/a6-signs.svg":[600,511],"lyra/c4-1-two-digestion-atlas.webp":[1500,1000],"lyra/b3-ossicles.svg":[600,300],"lyra/mf4-mixed-stacked.svg":[760,323],"lyra/b8-uv.svg":[600,563],"lyra/mv4-units.svg":[760,303],"lyra/e7-3-four-everyday-levers.webp":[1200,800],"lyra/d2-5-state-symbols-real.webp":[1536,1024],"lyra/f2-3-neutralisation-flasks.webp":[1200,800],"lyra/b1-amplitude.svg":[600,320],"lyra/mp2-graph-readable.svg":[600,501],"lyra/b5-angle-incidence.svg":[600,362],"lyra/e4-5-tv-energy-river.webp":[1200,800],"lyra/a7-heating.svg":[600,511],"lyra/ms6-describe.svg":[520,438],"lyra/d1-temperature-direction-screens.svg":[1200,800],"lyra/mv1-formulae.svg":[760,339],"lyra/a4-symbols.svg":[600,280],"lyra/d7-1-reactivity-storm-tower.webp":[1200,800],"lyra/ma1-types.svg":[760,300],"lyra/b8-gamma.svg":[600,563],"lyra/c1-food-group-shares.svg":[700,450],"lyra/f6-2-nucleus-to-gene-zoom.webp":[1200,800],"lyra/e5-5-voltage-shared-or-full.webp":[1200,800],"lyra/ge6-1-company-world-map.svg":[1200,800],"lyra/d1-change.svg":[760,340],"lyra/e4-energy-transfer-torch-bag-gpt.webp":[1200,800],"lyra/mp1-graph.svg":[760,500],"lyra/b2-sonar.svg":[600,511],"lyra/mv3-volume.svg":[760,330],"lyra/d3-scale.svg":[760,313],"lyra/ge4-4-oxbow-four-frames.svg":[1200,800],"lyra/ge5-engineering.svg":[760,340],"lyra/ma4-3-garden-algebra-brackets.svg":[1752,897],"lyra/ge11-3-longshore-verified.webp":[1320,880],"lyra/ge1-river-course-gpt.webp":[1200,800],"lyra/ge4-meander.svg":[760,400],"lyra/d7-3-iron-copper-displacement.webp":[1200,800],"lyra/a5-reaction.svg":[600,285],"lyra/e2-4-cup-force-handle-verified.svg":[1200,800],"lyra/ge11-2-headland-through-time.webp":[1200,800],"lyra/ge14-1-valley-city-rooftop-verified.jpg":[1200,800],"lyra/e3-7-straw-air-pressure.webp":[1200,800],"lyra/a1-magnetic.svg":[600,563],"lyra/ge5-3-three-gorges-dam-photo.webp":[1200,800],"lyra/ge10-1-plate-puzzle-map.svg":[1200,800],"lyra/ge3-waterfall.svg":[760,413],"lyra/b3-ear.svg":[600,325],"lyra/mp3-check.svg":[760,420],"lyra/e7-2-balanced-moments-stage.webp":[1200,800],"lyra/ge6-chain.svg":[760,260],"lyra/b2-decibel.svg":[600,300],"lyra/ge5-4-river-loses-oxygen.webp":[1200,800],"lyra/ge1-basin.svg":[760,420],"lyra/a6-chemical.svg":[600,511],"lyra/d1-signs.svg":[760,349],"lyra/gpt-e5-1.jpg":[1200,800],"lyra/b7-mixing.svg":[600,330],"lyra/ms2-turn.svg":[700,340],"lyra/mr3-3-drink-ratio-compare.webp":[1536,1024],"lyra/b4-transparent.svg":[600,330],"lyra/e6-3-electromagnet-off-on.webp":[1200,800],"lyra/mg4-parallel.svg":[760,477],"lyra/mr3-2-ratio-time-units.webp":[1536,1024],"lyra/a8-sugar.svg":[600,511],"lyra/ge4-3-meander-bend-slice.webp":[1200,800],"lyra/c1-eatwell.svg":[760,378],"lyra/gpt-a4-4.jpg":[1200,800],"lyra/e1-3-distance-time-story.svg":[1200,800],"lyra/d2-6-methane-flame-atoms.webp":[1200,800],"lyra/ma6-grid.svg":[760,330],"lyra/ms5-yx.svg":[520,398],"lyra/b5-normal.svg":[600,362],"lyra/mv2-compound.svg":[760,330],"lyra/e6-6-bell-and-speaker.webp":[1200,800],"lyra/e2-3-plane-force-arrows.webp":[1200,800],"lyra/b8-microwave.svg":[600,511],"lyra/e2-6-skydiver-four-moments.webp":[1200,800],"lyra/b1-wavelength.svg":[600,320],"lyra/c5-4-nutrient-transport-four-stages.webp":[1320,990],"lyra/ms1-fold.svg":[620,300],"lyra/ma5-arrows.svg":[760,261],"lyra/f5-3-poison-up-the-chain.webp":[1200,800],"lyra/e8-water-convection-mate.jpg":[1200,800],"lyra/c2-starch-sugar-real.webp":[1536,1024],"lyra/d1-2-six-signs-photo-atlas.webp":[1500,1000],"lyra/e6-4-earth-field-compass.webp":[1200,800],"lyra/ge14-1-valley-becomes-city.webp":[1200,800],"lyra/mp1-graph-readable.svg":[600,475],"lyra/e3-pressure.svg":[600,320],"lyra/c3-digestive-system-nih.webp":[1037,1800],"lyra/ge12-1-tropical-rainforest-locations.svg":[1200,800],"lyra/mg2-table.svg":[760,433],"lyra/gpt-b7-8.jpg":[1200,800],"daisy/words/illegible.jpg":[720,405],"daisy/words/imperfect.jpg":[720,405],"daisy/words/individual.jpg":[720,405],"daisy/words/indent.jpg":[720,405],"daisy/words/illegal.jpg":[720,405],"daisy/words/evaluation.jpg":[720,405],"daisy/words/irresistible.jpg":[720,405],"daisy/words/illustrious.jpg":[720,405],"daisy/words/inability.jpg":[720,405],"daisy/words/immovable.jpg":[720,405],"daisy/words/immobile.jpg":[720,405],"daisy/words/impartial.jpg":[720,405],"daisy/words/congratulate.jpg":[720,405],"daisy/words/insecure.jpg":[720,405],"daisy/words/investigation.jpg":[720,405],"daisy/words/irregular.jpg":[720,405],"daisy/words/inappropriate.jpg":[720,405],"daisy/words/illogical.jpg":[720,405],"daisy/words/irrational.jpg":[720,405],"daisy/words/ineffective.jpg":[720,405],"daisy/words/impolite.jpg":[720,405],"daisy/words/improper.jpg":[720,405],"daisy/words/digest.jpg":[720,405],"daisy/words/inexplicable.jpg":[720,405],"daisy/words/imminent.jpg":[720,405],"daisy/words/irrelevant.jpg":[720,405],"daisy/words/inaudible.jpg":[720,405],"daisy/words/impatient.jpg":[720,405],"theme/gold/cat-07.webp":[238,300],"theme/gold/cat-06.webp":[329,360],"theme/gold/cat-01.webp":[440,560],"theme/gold/cat-03.webp":[155,160],"theme/gold/cat-02.webp":[371,420],"theme/gold/cat-05.webp":[300,277],"theme/gold/cat-09.webp":[512,512],"theme/gold/cat-08.webp":[320,267],"theme/gold/cat-04.webp":[212,240],"issie/words/captivity.jpg":[720,405],"issie/words/billion.jpg":[720,405],"issie/words/venom.jpg":[720,405],"issie/words/confident.jpg":[720,405],"issie/words/shell.jpg":[720,405],"issie/words/disruption.jpg":[720,405],"issie/words/neurons.jpg":[720,405],"issie/words/saltwater.jpg":[720,405],"issie/words/classify.jpg":[720,405],"issie/words/female.jpg":[720,405],"issie/words/personality.jpg":[720,405],"issie/words/perplexing.jpg":[720,405],"issie/words/coral.jpg":[720,405],"issie/words/dissolve.jpg":[720,405],"issie/words/ecologist.jpg":[720,405],"lyra/e5-3-voltmeter-ammeter-example-8v.svg":[1200,800],"issie/m18-2-seven-fish-quartiles-example.svg":[1536,640],"issie/ss4-gov-11.svg":[800,420],"lyra/quiz-particles-two-types-no-labels.svg":[1200,800],"lyra/c5-6-villi-surface-comparison.svg":[1200,800],"lyra/ge3-3-three-river-erosion-processes.svg":[1200,800],"lyra/e1-2-distance-speed-time-triangles.svg":[1200,800],"lyra/e3-2-pressure-box-600n.svg":[1200,800],"lyra/e3-5-pressure-force-area-triangles.svg":[1200,800],"lyra/e4-3-lamp-100j-sankey-exact.svg":[1200,800],"lyra/ge9-1-five-weather-instruments.svg":[1200,800],"lyra/ge10-3-focus-epicentre-fault.svg":[1200,800],"lyra/f1-3-four-uses-of-glucose.svg":[1200,800],"issie/ss8-5-food-geography-trade.jpg":[1200,800],"issie/ss8-6-thai-sharing-meal.jpg":[1200,800],"issie/ss17-1-four-transport-modes.jpg":[1200,800],"issie/m12-2-median-ordered-cards.svg":[1200,640],"issie/m12-3-mode-range-dot-plot.svg":[1200,640],"issie/m15-1-l-shape-split.svg":[1200,640],"issie/e3-1-cake-sale-flyer.svg":[1200,640],"issie/s2-1-rain-hill-sediment.svg":[1200,640],"issie/s2-2-gully-to-delta.svg":[1200,640],"issie/ss10-3-budget-bar-incomplete.svg":[1200,640],"issie/ss17-3-video-call-communication.jpg":[1200,800],"issie/ss6-2-car-trade-thailand-indonesia.svg":[1200,800],"issie/ss6-3-travel-sports-friendship.jpg":[1200,800],"issie/ss9-1-play-and-bin.jpg":[1200,800],"issie/ss9-2-classroom-and-traffic.jpg":[1200,800],"issie/ss9-3-volunteering-vote.jpg":[1200,800],"issie/ss11-1-natural-resources-labelled.svg":[1200,800],"issie/ss13-1-producer-consumer-scenes.jpg":[1200,800],"issie/ss15-3-climate-actions.jpg":[1200,800],"issie/ss16-2-moving-to-city.jpg":[1200,800],"issie/ss16-3-bangkok-city.jpg":[1200,800],"issie/ss18-1-chiang-mai-tourism.jpg":[1200,800],"issie/ss18-3-responsible-tourism.jpg":[1200,800],"daisy/ss10-1-social-class-pyramid.svg":[1200,800],"daisy/ss2-3-time-difference-clocks-exact.svg":[1200,800],"daisy/ss8-7-egypt-kush-photo-comparison.svg":[1200,800],"daisy/ss9-4-writing-clay-oracle-bone.svg":[1200,800],"daisy/s14-1-natural-resources-landscape.svg":[1200,800],"daisy/s14-3-three-resource-habits.svg":[1200,800],"daisy/ss4-3-surplus-specialisation.jpg":[1200,800],"daisy/s9-8-neighbourhood-weathering.jpg":[1200,800],"daisy/ss6-5-shared-canal-rules.jpg":[1200,800],"daisy/ss7-6-mesopotamia-egypt-compare.svg":[1200,800],"daisy/ss8-4-nubian-archer-figurines.jpg":[1200,800],"daisy/ss8-6-kandake-temple-relief.jpg":[1200,800],"daisy/ss9-3-early-river-city.jpg":[1200,800],"daisy/m1-1-pizza-cake-equal-fractions.svg":[1200,720],"daisy/m20-6-negative-real-life.svg":[1200,720],"daisy/m20-7-negative-number-line-exact.svg":[1200,720],"daisy/m21-2-coordinate-two-paths.svg":[1200,720],"daisy/m30-3-drinks-compare-exact.svg":[1200,720],"daisy/quiz-books-december-bars.svg":[1200,720],"daisy/quiz-fruit-we-ate-bars.svg":[1200,720],"daisy/e14-7-animal-record-breakers.webp":[1200,800],"daisy/ss9-7-then-now-three-pairs.webp":[1200,800],"daisy/ss10-3-hereditary-family-roles.webp":[1200,800],"lyra/b8-ionising-wave-reaches-electron.svg":[600,348],"issie/s9-2-two-tidal-bulges-polar-schematic.svg":[1200,800],"lyra/e6-6-bell-contact-circuit.svg":[1200,800],"lyra/c5-2-villus-connected-capillary-network.svg":[1200,800],"daisy/s9-2-three-stone-movers-along-river.webp":[1200,800],"lyra/f4-2-pollen-arrow-stigma.webp":[1200,800],"daisy/m28-1-pool-edge-perimeter.svg":[1200,800],"lyra/c2-protein-fat-colons.webp":[1536,1024],"lyra/ge2-2-river-transport-colons.webp":[1536,1024],"issie/ss8-3-asean-foods-colons.webp":[1536,1024],"issie/h4-2-nutrient-foods-colons.webp":[1536,1024],"issie/ss12-1-compass-rose-colons.svg":[1200,800],"daisy/ss5-2-fertile-silt-colon.webp":[1200,800]};
  function learningImage(src, alt, extra) {
    var dim = IMAGE_SIZE[src] || [1200, 800], url = '../assets/img/' + src + '?v=' + (src === 'daisy/ss15-3-bce-timeline-exact.svg' ? '27-section5-timeline' : IMGV);
    return h('img', { alt: alt || '', width: dim[0], height: dim[1], loading: extra ? 'lazy' : 'eager',
      fetchpriority: extra ? 'low' : 'high', decoding: 'async', 'data-learning-image': '', 'data-image-url': url, src: url });
  }
  function retryLearningImage(img, manual) {
    var n = Number(img.dataset.imageRetries || '0');
    if (manual) n = 0;
    img.dataset.imageRetries = String(n + 1);
    img.loading = 'eager'; img.fetchPriority = 'high';
    img.src = img.dataset.imageUrl + '&retry=' + Date.now();
  }
  document.addEventListener('error', function (ev) {
    var img = ev.target; if (!img.matches || !img.matches('img[data-learning-image]') || !img.isConnected) return;
    if (!img.dataset.imageRetries) { retryLearningImage(img, false); return; }
    var fig = img.closest('figure'); if (!fig || fig.querySelector('.image-retry')) return;
    fig.classList.add('image-load-failed');
    var retry = h('button', { type: 'button', class: 'btn ghost image-retry', onclick: function () {
      retry.remove(); fig.classList.remove('image-load-failed'); retryLearningImage(img, true);
    } }, L('Picture could not load. Tap to retry.', '图片未能加载，点击重试。'));
    fig.appendChild(retry);
  }, true);
  document.addEventListener('load', function (ev) {
    var img = ev.target; if (!img.matches || !img.matches('img[data-learning-image]')) return;
    var fig = img.closest('figure'); if (!fig) return;
    fig.classList.remove('image-load-failed'); var retry = fig.querySelector('.image-retry'); if (retry) retry.remove();
  }, true);

  function slideImg(im, photo) {
    if (!im || !im.src) return null;
    /* 17 Dec 2026: an alt can be {src, alt, caption}, so each version has its own caption; a plain alt is marked as another version. */
    var items = [{ src: im.src, alt: im.alt, caption: im.caption }].concat((im.alts || []).map(function (a) {
      if (a && a.src) return { src: a.src, alt: a.alt || a.caption, caption: a.caption };
      var c = im.caption && typeof im.caption === 'object' ? { en: im.caption.en + ' (another version)', zh: (im.caption.zh || '') + '（另一个版本）' } : im.caption;
      return { src: a, alt: c, caption: c };
    }));
    if (photo && photo.src) items.unshift(photo);
    if (items.length > 1 && typeof Gallery !== 'undefined') {
      var list = items.map(function (it, k) { return oneSlideImg(it, k > 0).outerHTML; });
      var wrap = h('div'); wrap.innerHTML = Gallery.html(list);
      return wrap.firstChild;
    }
    return oneSlideImg(im);
  }
  /* #223: seven source-map layouts have deliberately retained accurate geography.
     The lesson keeps the whole map visible; this in-place reader exposes labels at
     their native 1200px artwork width instead of shrinking them to a phone frame. */
  var READABLE_MAPS = new Set([
    'daisy/map-ss1-2-thailand-coordinate-map-readable.svg',
    'daisy/map-ss5-1-mesopotamia-map-headwaters-readable.svg',
    'issie/map-w6-3-weather-map-winds-verified-readable.svg',
    'issie/map-ss5-1-southeast-asia-mainland-islands-readable.svg',
    'issie/map-ss5-2-mekong-river-source-map-readable.svg',
    'lyra/map-ge7-3-samsung-vietnam-locations-readable.svg',
    'lyra/map-ge12-1-tropical-rainforest-locations-readable.svg'
  ]);
  function openMapDetail(im, trigger) {
    if (document.querySelector('.map-detail-dialog[open]')) return;
    var url = '../assets/img/' + im.src + '?v=' + IMGV;
    var reader = h('dialog', {'class': 'map-detail-dialog', 'aria-labelledby': 'map-detail-title'});
    var mapImage = h('img', {src: url, alt: tx(im.alt || im.caption || ''), width: 1200, height: 800, loading: 'eager', decoding: 'async'});
    var stage = h('div', {'class': 'map-detail-viewport', tabindex: '0', role: 'region',
      'aria-label': L('Scrollable enlarged map', '可滚动的放大地图')}, mapImage);
    var status = h('p', {'class': 'map-detail-status small', role: 'status'});
    var fit = h('button', {type: 'button', 'class': 'btn ghost map-detail-fit', 'aria-pressed': 'false', onclick: function () { setMapScale(false); }}, L('Fit full map', '显示完整地图'));
    var large = h('button', {type: 'button', 'class': 'btn ghost map-detail-large', 'aria-pressed': 'true', onclick: function () { setMapScale(true); }}, L('Large labels', '大字标签'));
    var close = h('button', {type: 'button', 'class': 'btn ghost map-detail-close', onclick: function () { reader.close(); }}, L('Close', '关闭'));
    function setMapScale(expanded) {
      stage.classList.toggle('is-large', expanded);
      fit.setAttribute('aria-pressed', expanded ? 'false' : 'true');
      large.setAttribute('aria-pressed', expanded ? 'true' : 'false');
      status.textContent = expanded
        ? L('Swipe or scroll the map to read every label. Arrow keys work when the map is focused.', '滑动或滚动地图阅读所有标签。地图获得焦点时，也可使用方向键。')
        : L('Full map view. Choose Large labels to read details.', '完整地图视图。选择大字标签阅读细节。');
      stage.scrollLeft = 0; stage.scrollTop = 0;
    }
    var failed = h('p', {'class': 'map-detail-error', hidden: true},
      L('Map could not load. ', '地图未能加载。 '),
      h('a', {href: url, target: '_blank', rel: 'noopener noreferrer'}, L('Open the original map', '打开原始地图')));
    mapImage.addEventListener('error', function () { failed.hidden = false; });
    mapImage.addEventListener('load', function () { failed.hidden = true; });
    add(reader, h('header', {'class': 'map-detail-header'}, h('h2', {id: 'map-detail-title'}, L('Read the map labels', '阅读地图标签')), close),
      h('div', {'class': 'map-detail-buttons'}, fit, large), status, failed, stage,
      im.caption ? h('div', {'class': 'map-detail-caption'}, bi(im.caption)) : null);
    function routeClosed() { if (reader.open) reader.close(); }
    reader.addEventListener('close', function () {
      window.removeEventListener('hashchange', routeClosed);
      reader.remove(); if (trigger.isConnected) trigger.focus({preventScroll: true});
    }, {once:true});
    document.body.appendChild(reader);
    if (typeof reader.showModal !== 'function') { reader.remove(); window.open(url, '_blank', 'noopener'); return; }
    reader.showModal(); setMapScale(true); close.focus({preventScroll:true});
    window.addEventListener('hashchange', routeClosed);
  }
  function mapDetailButton(im) {
    return h('div', {'class': 'map-detail-toolbar noprint'},
      h('button', {type:'button', 'class':'btn ghost map-detail-trigger', 'aria-haspopup':'dialog',
        onclick:function () { openMapDetail(im, this); }},
      L('Read map labels', '阅读地图标签') + '  ＋'));
  }
  function oneSlideImg(im, extra) {
    return h('figure', { class: 'slide-img' },
      READABLE_MAPS.has(im.src) ? mapDetailButton(im) : null,
      h('a', { href: '../assets/img/' + im.src + '?v=' + (im.src === 'daisy/ss15-3-bce-timeline-exact.svg' ? '27-section5-timeline' : IMGV), target: '_blank', rel: 'noopener noreferrer', title: L('Tap to open big', '点一下放大') }, learningImage(im.src, tx(im.alt || im.caption || ''), extra)),
      !READABLE_MAPS.has(im.src) && /\/map-/.test(im.src) ? h('div', { class: 'muted small' }, '🔍 ' + L('Tap the map to open it big.', '点地图可以放大。')) : null,
      im.caption ? h('figcaption', null, bi(im.caption)) : null);
  }
  var IMGV = '26-eager-images';
  /* s.example = { explain: {en, zh}, more: [{en, zh}, ...] }   s.fun = {en, zh}   (same on every student's page) */
  function slideExample(ex, photoInGallery) {
    if (!ex) return null;
    return h('div', { class: 'box example' },
      h('div', { class: 'ex-head' }, '🌟 ' + L('Example', '例子')),
      ex.img && !(photoInGallery && typeof Gallery !== 'undefined') ? slideImg(ex.img) : null,   /* 6 Dec 2026: a real-life photo for the example (optional) */
      ex.explain ? h('div', { class: 'ex-explain' }, bi(ex.explain, true)) : null,
      ex.more && ex.more.length ? h('div', { class: 'ex-more' }, h('b', null, L('More examples: ', '更多例子：')),
        h('ul', null, ex.more.map(function (m) { return h('li', null, bi(m, true)); }))) : null);
  }
  /* 7 Dec 2026: "On the funny side" became "You be the teacher": s.teach = { say: {en, zh}, show: {en, zh}, img } */
  function slideTeach(t) {
    if (!t) return null;
    return h('div', { class: 'box teachit' },
      h('div', { class: 'ti-head' }, '🎓 ' + L('You be the teacher', '你来当老师')),
      h('div', { class: 'ti-sub' }, E('Explain this to your dad, your mum or a friend. Say it like this:', '把这个讲给爸爸、妈妈或朋友听。可以这样说：')),
      h('div', { class: 'ti-say' }, bi(t.say, true)),
      t.show ? h('div', { class: 'ti-show' }, h('b', null, '👐 ' + L('Show them: ', '演示给他们看：')), bi(t.show, true)) : null,
      t.img ? picFig(t.img) : null);
  }
  function slideFun(f, t) {
    if (t) return slideTeach(t);
    if (!f) return null;
    return h('div', { class: 'box fun' }, h('b', null, '😄 ' + L('On the funny side: ', '轻松一下：')), bi(f, true));
  }
  function lessonMathLines(point) {
    return STUDENT_ID === 'lyra' && point.math && point.math.length ? h('div', { class: 'lesson-math-lines' },
      point.math.map(function (step) { return h('div', { class: 'lesson-math-line' }, rich(step)); })) : null;
  }
  ACT.lesson = function (a, ctx, area) {
    var slides = a.slides || [];
    var pageOffset = ctx.pageOffset || 0;
    function checkNumber(k) { return slides.slice(0, k + 1).filter(function (p) { return p.isCheck; }).length; }
    function indexLabel(k) { return slides[k].check ? '✓' : slides[k].isCheck ? 'Q' + checkNumber(k) : String(pageOffset + k + 1); }
    function pageLabel(k) {
      if (slides[k].check) return L('Done', '完成');
      if (slides[k].isCheck) return L('Check ' + checkNumber(k), '检查 ' + checkNumber(k));
      return L('Page ' + (pageOffset + k + 1), '第 ' + (pageOffset + k + 1) + ' 页');
    }
    // Remember only the page number, separately for each book chapter or assigned range.
    var pageKey = ctx.resume && !ctx.revision ? key('lessonPage_' + ctx.resume) : null;
    var st = keep('lesson', function () {
      var last = pageKey ? lsGet(pageKey, 0) : 0;
      return { i: Number.isInteger(last) && last >= 0 && last < slides.length ? last : 0 };
    });
    var open = false;
    S.cleanup = stopAnims;
    function go(k) {
      st.i = Math.max(0, Math.min(slides.length - 1, k));
      if (pageKey) lsSet(pageKey, st.i);
      open = false; window.scrollTo(0, 0); show1();
    }
    function show1() {
      stopAnims();
      clear(area);
      var i = st.i, s = slides[i];
      if (ctx.onPage) ctx.onPage(s.check || s.isCheck ? null : pageOffset + i + 1);
      var dots = h('div', { class: 'dots' }, slides.map(function (_, k) { return h('button', { class: 'dot' + (k === i ? ' on' : k < i ? ' done' : ''), 'aria-label': pageLabel(k), onclick: function () { go(k); } }); }));
      var vis = s.visual && VIS[s.visual.type] ? h('div', { class: 'vis' }, VIS[s.visual.type](s.visual)) : null;
      var pad = s.draw ? drawPad(key('draw_' + (ctx.en || ctx.week) + '_' + i), s.draw, vis, (ctx.en ? ctx.en.replace(/^Main Book /, '') + ': ' : '') + tx(s.title), s.draw && s.draw.steps || s.points) : null;
      if (pad) vis = null;
      var sayText = [tx({ en: s.title.en || s.title })].concat((s.points || []).map(function (p) { return p.en || p; })).join('. ');
      /* Page list: sidebar on wide screens; opens in the reading flow on smaller screens. */
      var panel = h('nav', { class: 'pagepanel' + (open ? ' open' : ''), id: 'lesson-pages', 'aria-label': L('Lesson pages', '课程页面') },
        h('div', { class: 'pp-head' }, h('span', null, '📑 ' + L('Pages', '页面') + ' (' + slides.length + ')'),
          h('button', { class: 'pp-close', 'aria-label': 'Close', onclick: function () { setPages(false); toggle.focus(); } }, '✕')),
        h('ol', { class: 'pp-list' }, slides.map(function (p, k) {
          return h('li', null, h('button', { class: 'pp-item' + (k === i ? ' on' : k < i ? ' done' : ''), onclick: function () { go(k); } },
            h('span', { class: 'pp-n' }, indexLabel(k)), h('span', { class: 'pp-t' }, (p.icon ? p.icon + ' ' : ''), bi(p.title))));
        })),
        ctx.panelExtra ? ctx.panelExtra() : null);
      var toggle = h('button', { class: 'pp-toggle', 'aria-controls': 'lesson-pages', 'aria-expanded': open ? 'true' : 'false',
        onclick: function () { setPages(!open); } }, '📑 ' + (function () {
          var isC = function (p) { return !!(p.isCheck || p.check); }, nT = slides.filter(function (p) { return !isC(p); }).length, nC = slides.length - nT;
          if (isC(s)) { var c1 = slides.slice(0, i + 1).filter(isC).length; return L('Check ' + c1 + ' of ' + nC, '检查 ' + c1 + ' / ' + nC); }
          var t1 = slides.slice(0, i + 1).filter(function (p) { return !isC(p); }).length;
          return L('Teaching page ' + t1 + ' of ' + nT + (nC ? ', then ' + nC + (nC === 1 ? ' check' : ' checks') : ''), '教学页 ' + t1 + ' / ' + nT + (nC ? '，然后 ' + nC + ' 页检查' : ''));
        })());
      function setPages(visible) {
        open = visible; panel.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      }
      var checkPage = s.check ? h('div', null, understandBox(a.code, slides), a.words ? wordsNote(a.code) : null) : null;
      var pointList = !s.draw && s.points && s.points.length ? h('ul', { class: 'slide-points' + (a.code === 'MF5' ? ' fraction-working' : '') }, s.points.map(function (p) { return h('li', null, bi(p, true), lessonMathLines(p)); })) : null;
      var card = h('div', { class: 'card slide pop' },
        dots,
        h('div', { class: 'slide-head' }, h('span', { class: 'slide-num' }, pageLabel(i) + ' · ' + (i + 1) + ' / ' + slides.length),
          h('button', { class: 'btn ghost lesson-read', 'aria-label': L('Read lesson aloud', '朗读课程'), onclick: function () { say(sayText); } }, '🔊 ', E('Listen', '听一听'))),
        h('h2', { class: 'slide-title' }, s.icon ? s.icon + ' ' : '', bi(s.title)),
        checkPage,
        s.draw && s.img && s.img.src === s.draw.sample ? null : slideImg(s.img, s.example && s.example.img),
        vis,
        pointList,
        s.remember ? h('div', { class: 'box hint' }, h('b', null, '⭐ ' + L('Remember: ', '记住：')), bi(s.remember, true)) : null,
        slideExample(s.example, !!(s.img && s.img.src)),
        slideFun(s.fun, s.teach),
        pad,
        s.quick ? quickBox(s.quick, ctx.revision ? null : a.code, i + 1) : null,
        h('div', { class: 'row noprint', style: 'justify-content:space-between;margin-top:18px' },
          h('button', { class: 'btn ghost big', disabled: i === 0, onclick: function () { go(i - 1); } }, T('prev')),
          i < slides.length - 1 ? h('button', { class: 'btn big', onclick: function () { go(i + 1); } }, T('next'))
            : h('a', { class: 'btn big green', href: ctx.back, onclick: function(){revisionCompleteLesson(ctx);} }, '🎉 ' + (ctx.doneText ? tx(ctx.doneText) : L('Done! Now the activities', '完成！现在做练习')))),
        pageKey && i > 0 ? h('div', { class: 'row noprint' },
          h('button', { class: 'btn ghost small lesson-start-over', onclick: function () { go(0); } }, E('Start over', '从头阅读'))) : null,
        i === slides.length - 1 ? canNow(a) : null);
      add(area, h('div', { class: 'lesson-wrap' }, h('div', { class: 'lesson-index-bar noprint' }, toggle), panel, h('div', { class: 'lesson-main' }, card)));
      /* Short viewports: reserve main picture space, then reconcile late layout
         and scroll restoration. Never override a reader who has started interacting. */
      if (window.innerHeight <= 820) {
        var fitActive = true, fitFrame = 0, fitObserver = null, fitTimer = null;
        var stopEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
        function stopInitialFit() {
          if (!fitActive) return;
          fitActive = false;
          if (fitFrame) cancelAnimationFrame(fitFrame);
          if (fitTimer) clearTimeout(fitTimer);
          if (fitObserver) fitObserver.disconnect();
          stopEvents.forEach(function (event) { window.removeEventListener(event, stopInitialFit, true); });
          window.removeEventListener('scroll', queueInitialFit, true);
          window.removeEventListener('resize', queueInitialFit);
        }
        function currentPicture() {
          return Array.from(card.querySelectorAll('img[data-learning-image]')).find(function (m) {
            return !m.closest('.pg-slide[hidden], .hidden, .pg-tile') && m.getBoundingClientRect().width > 0;
          });
        }
        function fitInitialPicture() {
          fitFrame = 0;
          if (!fitActive || !card.isConnected) { stopInitialFit(); return; }
          var pic = currentPicture(); if (!pic) return;
          var r = pic.getBoundingClientRect(), side = document.querySelector('.side'), sticky = 14;
          if (side && innerWidth < 1120) sticky = Math.max(sticky, side.getBoundingClientRect().bottom + 12);
          if (r.bottom > innerHeight - 16 && r.top > sticky) {
            var distance = Math.min(Math.max(r.bottom - innerHeight + 36, card.getBoundingClientRect().top - sticky), r.top - sticky);
            if (distance > 0) window.scrollBy({ top: Math.ceil(distance), behavior: 'instant' });
          }
        }
        function queueInitialFit() {
          if (!fitActive || fitFrame) return;
          fitFrame = requestAnimationFrame(fitInitialPicture);
        }
        stopEvents.forEach(function (event) { window.addEventListener(event, stopInitialFit, { capture: true, passive: true }); });
        window.addEventListener('scroll', queueInitialFit, { capture: true, passive: true });
        window.addEventListener('resize', queueInitialFit, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
          fitObserver = new ResizeObserver(queueInitialFit);
          fitObserver.observe(card);
          var wrapper = card.closest('.lesson-wrap');
          if (wrapper) fitObserver.observe(wrapper);
          document.querySelectorAll('.book-header-nav, .book-header-title, .book-header-share, .book-header-meta, .lesson-index-bar').forEach(function (el) { fitObserver.observe(el); });
        }
        var primaryPicture = currentPicture();
        if (primaryPicture) {
          primaryPicture.addEventListener('load', queueInitialFit, { once: true });
          if (primaryPicture.decode) primaryPicture.decode().then(queueInitialFit, queueInitialFit);
        }
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueInitialFit);
        fitInitialPicture(); queueInitialFit();
        /* Bound the initial alignment window; after this, normal reading scroll is untouched. */
        fitTimer = setTimeout(stopInitialFit, 5000);
      }

    }
    show1();
  };

  /* =========== LIBRARY: dated files to download, every day's work and every Main Book chapter to print =========== */
  function renderLibrary() {
    show(backLink(), h('p', { class: 'muted' }, '…'));
    Promise.all([getJSON(DATA + 'library.json').catch(function () { return { files: [] }; }),
      Promise.all(weekIds().map(function (id) { return loadWeek(id).catch(function () { return null; }); })),
      S.student.mainBook ? loadBook().catch(function () { return null; }) : null]).then(function (res) {
      var files = (res[0].files || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      var days = [];
      var weeksAll = res[1].filter(Boolean);
      weeksAll.forEach(function (w) { (w.days || []).forEach(function (d) { days.push({ w: w, d: d }); }); });
      days.sort(function (a, b) { return a.d.date < b.d.date ? 1 : -1; });
      var book = res[2];
      function row(icon, title, sub, href, btn, dl) {
        return h('div', { class: 'lib-row' }, h('span', { class: 'lib-ico' }, icon),
          h('span', { class: 'lib-text' }, h('span', { class: 'lib-title' }, title), sub ? h('span', { class: 'lib-sub' }, sub) : null),
          h('a', dl ? { class: 'btn', href: href, download: '' } : { class: 'btn ghost', href: href, target: '_blank', rel: 'noopener' }, btn));
      }
      show(backLink(), h('h1', null, '📚 ' + L('Library', '资料库')),
        h('div', { class: 'box teach' }, bi({ en: 'Files to keep and read. Homework is never printed: it is done on this website, under Today and Homework.', zh: '可以保存和阅读的资料。作业不用打印：作业都在这个网站的“今天”和“作业”里完成。' })),
        h('h2', { class: 'section-title' }, '📥 ' + L('Files to download', '可下载的文件')),
        files.length ? h('div', { class: 'lib-list' }, files.map(function (f) {
          return row('📄', tx(f.title), dayLabel(f.date) + (f.from ? '  ·  ' + tx(f.from) : '') + (f.size ? '  ·  ' + f.size : ''), '../' + f.file, '⬇️ ' + L('Download', '下载'), true);
        })) : h('p', { class: 'muted' }, L('No files yet.', '还没有文件。')),
        book ? [h('h2', { class: 'section-title' }, '📖 ' + L('Main Book chapters (print or save as PDF)', '主课本各章（打印或存为 PDF）')),
          h('div', { class: 'lib-list' }, book.chapters.filter(function (c) { return c.slides && c.slides.length; }).map(function (c) {
            return row('📖', c.code + '  ' + tx(c.title), c.slides.length + ' ' + L('pages', '页'), 'print.html?book=' + c.code, '🖨️ ' + L('Open', '打开'));
          }))] : null);
    }).catch(renderError);
  }

  /* =========== MAIN BOOK: one book, chapters by code, not dated =========== */
  var BOOK = null;
  function loadBook() { return BOOK ? Promise.resolve(BOOK) : getJSON(DATA + 'mainbook.json').then(function (b) { BOOK = b; return b; }); }
  /* Separate books per subject (8 Dec 2026): student.json "bookSplit": true + "subjects" [{id, icon, title, book, parts}].
     Maths stays in the Maths Book, science in the Science Book, and so on. */
  function splitBooks() { return S.student.bookSplit && S.student.subjects && S.student.subjects.length ? S.student.subjects : null; }
  function bookFor(code) { var bs = splitBooks(), p = codePart(code); return bs ? bs.filter(function (sb) { return subjParts(sb).indexOf(p) >= 0; })[0] || null : null; }
  /* Reading time (9 Dec 2026, Lawrence): about 2 minutes a page (teaching, picture, example, "You be the teacher"). */
  function readMins(n) { return Math.max(1, Math.round(n * 2)); }
  /* 17 Dec 2026: count teaching pages and check pages separately, because the player goes through both. */
  function pagesLabel(n, k) { return L(n + (n === 1 ? ' teaching page' : ' teaching pages') + (k ? ' + ' + k + (k === 1 ? ' check' : ' checks') : ''), n + ' 页教学' + (k ? ' + ' + k + ' 页检查' : '')); }
  function chPages(c) { return pagesLabel(c.slides.length, (c.check || []).length + 1); }
  function minsText(n) { return '⏱ ' + L('about ' + n + ' min', '约 ' + n + ' 分钟'); }
  function renderBook(code, range) {
    var requestedHash = location.hash;
    show(backLink(), h('p', { class: 'muted' }, '…'));
    loadBook().then(function (b) {
      if (location.hash !== requestedHash) return;
      CODE_PART = CODE_PART || {}; b.chapters.forEach(function (c) { CODE_PART[c.code] = c.part; });
      var bs = splitBooks(), sbk = bs && code ? bs.filter(function (x) { return x.id === code; })[0] : null;
      if (sbk) {
        setNav('book-' + sbk.id);
        var ps = subjParts(sbk);
        return show(backLink(), h('h1', null, (sbk.icon || '📖') + ' ' + tx(sbk.book)),
          h('div', { class: 'box teach' }, E('Read one chapter at a time. Each chapter ends with a short check quiz and a "Did you understand?" page.', '一次读一章。每章最后有一个检查小测和“你听懂了吗？”页面。')),
          b.parts.filter(function (pt) { return ps.indexOf(pt.id) >= 0; }).map(function (pt) {
            return h('div', null, h('h2', { class: 'section-title' }, tx(pt.title)),
              b.chapters.filter(function (c) { return c.part === pt.id; }).map(function (c) {
                var soon = !c.slides || !c.slides.length;
                return h(soon ? 'div' : 'a', { class: 'list-link' + (soon ? ' muted' : ''), href: soon ? null : '#/book/' + c.code },
                  h('span', null, c.code + '  ' + tx(c.title)), h('span', { class: 'small' }, soon ? L('Coming soon', '即将推出') : chPages(c) + ' · ' + minsText(readMins(c.slides.length)) + ' →'));
              }));
          }));
      }
      if (!code && bs) {
        return show(backLink(), h('h1', null, '📖 ' + L('My books', '我的课本')),
          h('div', { class: 'card list' }, bs.map(function (sb) {
            return h('a', { class: 'list-link', href: '#/book/' + sb.id }, h('span', null, (sb.icon || '📖') + ' ' + tx(sb.book)), h('span', { class: 'small' }, '→'));
          })));
      }
      if (code) {
        var ch = b.chapters.filter(function (c) { return c.code === code; })[0];
        if (!ch) return renderError();
        var area = h('div'), shareHash = requestedHash;
        var ret = S.returnTo, pv0 = prevPage();
        if (pv0 && /\/day\//.test(pv0) && (!ret || ret.hash !== pv0)) ret = { hash: pv0, label: L('that day', '那一天') };
        var mine = bookFor(ch.code), home = mine ? '#/book/' + mine.id : '#/book';
        show(h('nav', { class: 'row noprint book-header-nav', 'aria-label': L('Lesson navigation', '课程导航') },
          h('a', { class: 'btn ghost lesson-back', href: pv0 || (ret && ret.hash) || home }, backName(pv0 || (ret && ret.hash) || home)),
          h('a', { class: 'btn ghost lesson-all-units', href: home }, E('All units', '全部单元'))),
          h('h1', { class: 'book-header-title' }, (mine ? (mine.icon || '📖') + ' ' + tx(mine.book) + ' · ' : '📖 ') + ch.code + ' ' + tx(ch.title)),
          h('div', { class: 'row noprint book-header-share' }, h('button', { class: 'btn ghost', onclick: function () { shareLink(new URL(shareHash || '#/book/' + ch.code, location.href).href, 'Main Book ' + ch.code); } }, '🔗 ' + L('Share', '分享'))), area);
        if (mine) setNav('book-' + mine.id);
        var partInfo = b.parts.filter(function (pt) { return pt.id === ch.part; })[0];
        courseMenu(mine ? 'book-' + mine.id : 'book', partInfo ? partInfo.title : { en: 'Main Book', zh: '主课本' }, [{
          title: { en: 'Learn in book order', zh: '按课本顺序学习' }, open: true,
          rows: b.chapters.filter(function (c) { return c.part === ch.part && c.slides && c.slides.length; }).map(function (c) {
            return { href: '#/book/' + c.code, title: { en: c.code + ' ' + c.title.en, zh: c.title.zh }, current: c.code === ch.code, icon: 'learn' };
          })
        }]);
        var ready = b.chapters.filter(function (c) { return c.slides && c.slides.length && (!mine || subjParts(mine).indexOf(c.part) >= 0); }), at = ready.indexOf(ch);
        var pv = ready[at - 1], nx = ready[at + 1];
        var rg = /^(\d+)-(\d+)$/.exec(range || ''), from = rg ? +rg[1] : 1, to = rg ? Math.min(+rg[2], ch.slides.length) : ch.slides.length;
        var part = ch.slides.slice(from - 1, to), endOfCh = to >= ch.slides.length;
        /* Module from a day page (9 Dec 2026): the last pages of the module end with "Are you ready for the quiz?" */
        var mq = S.modQuiz, here = ch.code + (rg ? ':' + from + '-' + to : ''), mi = mq ? mq.items.indexOf(here) : -1;
        if (mi < 0) mq = null;
        var nextIn = mq && mi < mq.items.length - 1 ? mq.items[mi + 1] : null;
        var rev = S.revLesson && ret && ret.hash===S.revLesson.hash && here===S.revLesson.id.replace('/',':');
        add(area, h('div', { class: 'box teach book-header-meta' }, minsText(readMins(part.length)) + ' · ' + pagesLabel(part.length, endOfCh && !rev ? (mq ? 1 : (ch.check || []).length + 1) : 0) + (rg ? ' (p. ' + from + '-' + to + ')' : '') + (rev ? ' · '+L('Revision, no points','复习，不计分') : '')));
        var lessonArea = h('div'); add(area, lessonArea); area = lessonArea;
        var chk = (endOfCh && !mq && !rev ? ch.check || [] : []).map(function (q, k, all) { return { icon: '📝', isCheck: true, title: { en: 'Check quiz: question ' + (k + 1) + ' of ' + all.length, zh: '检查小测：第 ' + (k + 1) + ' 题，共 ' + all.length + ' 题' }, quick: q }; });
        var endSlides = endOfCh && !rev ? [{ icon: '✅', title: { en: 'Did you understand?', zh: '你听懂了吗？' }, check: true }] : [];
        var bk = function (it) { var m2 = /^(\w+):(\d+-\d+)$/.exec(it); return '#/book/' + (m2 ? m2[1] + '/' + m2[2] : it); };
        return ACT.lesson({ slides: part.concat(chk, endSlides), canNow: endOfCh && !rev ? ch.canNow : null, code: ch.code, words: ch.words && ch.words.length ? 1 : 0 }, { back: mq ? (nextIn ? bk(nextIn) : mq.quiz) : ret ? ret.hash : nx ? '#/book/' + nx.code : home, week: 'book', en: 'Main Book ' + ch.code, resume: here, pageOffset: from - 1, revision: !!rev,
          onPage: function (page) {
            shareHash = page ? '#/book/' + ch.code + '/' + page + '-' + page : requestedHash;
            // Preserve the assigned-module and revision range; regular book navigation exposes exactly the selected teaching page.
            // replaceState updates the address without rerunning the lesson or changing its progress/score identity.
            if (page && !mq && !rev && (location.hash === requestedHash || location.hash.indexOf('#/book/' + ch.code + '/') === 0)) {
              history.replaceState(history.state, '', shareHash);
            }
          },
          doneText: mq ? (nextIn ? { en: 'Done! Next in this module: ' + nextIn.replace(':', ' pages '), zh: '完成！本单元下一部分：' + nextIn.replace(':', ' 第 ') } : { en: 'Are you ready for the quiz? Start the ' + mq.n + '-question quiz', zh: '准备好做小测了吗？开始 ' + mq.n + ' 道题的小测' }) : ret ? { en: 'Done! Back to ' + ret.label, zh: '完成！回到 ' + ret.label } : nx ? { en: 'Done! Next chapter: ' + nx.code, zh: '完成！下一章：' + nx.code } : mine ? { en: 'Done! Back to the ' + mine.book.en, zh: '完成！回到' + mine.book.zh } : { en: 'Done! Back to the Main Book', zh: '完成！回到主课本' },
          panelExtra: function () {
            return h('div', { class: 'pp-chapters' },
              pv ? h('a', { class: 'pp-ch', href: '#/book/' + pv.code }, '← ' + pv.code + ' ' + tx(pv.title)) : null,
              nx ? h('a', { class: 'pp-ch', href: '#/book/' + nx.code }, nx.code + ' ' + tx(nx.title) + ' →') : null,
              h('a', { class: 'pp-ch', href: home }, '📖 ' + L('All chapters', '全部章节')));
          } }, area);
      }
      show(backLink(), h('h1', null, '📖 ' + L('Main Book', '主课本')),
        h('div', { class: 'box teach' }, bi(b.intro || { en: 'Learn one chapter at a time with Roy.', zh: '和 Roy 老师一章一章地学。' })),
        b.parts.map(function (pt) {
          return h('div', null, h('h2', { class: 'section-title' }, tx(pt.title)),
            b.chapters.filter(function (c) { return c.part === pt.id; }).map(function (c) {
              var soon = !c.slides || !c.slides.length;
              return h(soon ? 'div' : 'a', { class: 'list-link' + (soon ? ' muted' : ''), href: soon ? null : '#/book/' + c.code },
                h('span', null, c.code + '  ' + tx(c.title)), h('span', { class: 'small' }, soon ? L('Coming soon', '即将推出') : chPages(c) + ' · ' + minsText(readMins(c.slides.length)) + ' →'));
            }));
        }));
    }).catch(renderError);
  }

  /* =========== SCHOOL HOMEWORK: learn each question together, then copy the answer onto the school sheet =========== */
  var SCHOOL = null;
  function loadSchool() { return SCHOOL ? Promise.resolve(SCHOOL) : getJSON(DATA + 'school.json').then(function (b) { SCHOOL = b; return b; }); }
  /* 11 Dec 2026: a sheet with "again": "YYYY-MM-DD" in school.json comes back on Today even if it was marked Done earlier
     (a new Done key), e.g. work the teacher handed back. It stays until she presses Done again. */
  function schKey(id) {
    var x = SCHOOL ? (SCHOOL.sheets || []).filter(function (s) { return s.id === id; })[0] : null;
    return key('sch_' + id + (x && x.again ? '_' + x.again : ''));
  }
  function sheetDone(id) { return lsGet(schKey(id), null); }
  function renderSchool(id, question) {
    var requestedHash = location.hash;
    show(backLink(), h('p', { class: 'muted' }, '…'));
    loadSchool().then(function (b) {
      if (location.hash !== requestedHash) return;
      if (!id) {
        var done = b.sheets.filter(function (x) { return sheetDone(x.id); }).length;
        return show(backLink(), h('h1', null, '🏫 ' + L('School Homework', '学校作业')),
          h('div', { class: 'box teach' }, bi({ en: 'Open a sheet. Go through each question with Roy: learn HOW, then copy the answer onto your school paper. Press Done when the paper is finished.', zh: '打开一份作业。和 Roy 老师一题一题看：先学怎么做，再把答案抄到学校的作业纸上。写完后按“完成”。' })),
          schoolBoard(b, function () { renderSchool(); }));
      }
      var sh = b.sheets.filter(function (x) { return x.id === id; })[0];
      if (!sh) return renderError();
      var qn = /^\d+$/.test(question || '') ? Number(question) : 1;
      var i = Number.isInteger(qn) && qn >= 1 && qn <= sh.items.length ? qn - 1 : 0, area = h('div'), doneBox = h('div');
      function goQuestion(k) {
        i = Math.max(0, Math.min(sh.items.length - 1, k));
        history.replaceState(history.state, '', '#/school/' + id + '/' + (i + 1));
        one(); window.scrollTo(0, 0);
      }
      function paintDone() {
        clear(doneBox);
        var d = sheetDone(sh.id);
        add(doneBox, h('div', { class: 'row center' }, d
          ? h('button', { class: 'btn ghost', onclick: function () { lsSet(schKey(sh.id), null); paintDone(); } }, '✅ ' + L('Done on ', '完成于 ') + d.when + ' (' + L('tap to undo', '点击撤销') + ')')
          : h('button', { class: 'btn big green', onclick: function () {
              lsSet(schKey(sh.id), { when: localTime() }); record('School homework done: ' + enText(sh.title), 'school', 1, 1, 0, []); paintDone();
            } }, '✅ ' + L('Done: I copied it onto my paper', '完成：我已经抄到作业纸上了'))));
      }
      paintDone();
      show(backLink('#/school'), h('h1', null, (sh.icon || '📄') + ' ' + tx(sh.title)),
        sh.intro ? h('div', { class: 'box teach' }, bi(sh.intro, true)) : null,
        sh.due || sh.handIn ? h('div', { class: 'box q' }, sh.due ? h('div', null, h('b', null, '📅 ' + L('Due: ', '截止：')), tx(sh.due)) : null, sh.handIn ? h('div', null, h('b', null, '📤 ' + L('How to hand it in: ', '怎么交：')), bi(sh.handIn)) : null) : null,
        sh.note ? h('div', { class: 'box hint' }, bi(sh.note)) : null, area, doneBox);
      function one() {
        clear(area);
        var it = sh.items[i], steps = h('div'), ans = h('div');
        add(area, h('div', { class: 'card' },
          h('div', { class: 'stats' }, h('span', null, (i + 1) + ' / ' + sh.items.length), it.n ? h('span', { class: 'small' }, it.n) : null),
          h('div', { class: 'progress' }, h('div', { style: 'width:' + (100 * i / sh.items.length) + '%' })),
          h('div', { class: 'box q' }, QT(it)),
          it.clue ? picFig(it.clue) : null,
          it.visual && it.visualFirst && VIS[it.visual.type] ? h('div', { class: 'vis' }, VIS[it.visual.type](it.visual)) : null,
          h('div', { class: 'row center' },
            it.steps || it.help ? h('button', { class: 'btn yellow', onclick: function () {
              if (steps.firstChild) return;
              if (it.help) add(steps, h('div', { class: 'box hint pop' }, h('b', null, '💡 '), bi(it.help, true)));
              (it.steps || []).forEach(function (s, k) {
                add(steps, h('div', { class: 'box teach step' }, h('b', null, L('Step ', '第 ') + (k + 1) + L(': ', ' 步：')), bi(s, true),
                  (s.math == null ? [] : [].concat(s.math)).map(function (m) { return h('div', { class: 'math' }, rich(m)); })));
              });
            } }, '💡 ' + L('How to do it', '怎么做')) : null,
            h('button', { class: 'btn big', onclick: function () {
              if (ans.firstChild) return;
              add(ans, h('div', { class: 'box ans pop' }, h('div', { class: 'small muted' }, '✍️ ' + L('Answer to copy onto your paper:', '抄到作业纸上的答案：')),
                h('div', { class: 'final', style: 'white-space:pre-line' }, rich(it.answer)),
                it.zh ? h('div', { class: 'zh-sub', lang: 'zh' }, rich(it.zh)) : null,
                it.visual && !it.visualFirst && VIS[it.visual.type] ? h('div', { class: 'vis' }, VIS[it.visual.type](it.visual)) : null,
                it.why ? h('div', { style: 'margin-top:8px' }, h('b', null, T('why') + ': '), bi(it.why, true)) : null));
            } }, '✍️ ' + L('Answer to copy', '要抄的答案'))),
          steps, ans,
          h('div', { class: 'row', style: 'justify-content:space-between;margin-top:16px' },
            h('button', { class: 'btn ghost', disabled: i === 0, onclick: function () { goQuestion(i - 1); } }, T('prev')),
            i + 1 < sh.items.length ? h('button', { class: 'btn ghost', onclick: function () { goQuestion(i + 1); } }, T('next'))
              : h('span', { class: 'praise' }, '🏁 ' + L('Last question!', '最后一题！')))));
        fitNewQuestionClue(area, it.clue);
      }
      one();
    }).catch(renderError);
  }

  /* =========== MY KEY POINTS (3 guided lines, saved on this device) =========== */
  ACT.keypoints = function (a, ctx, area) {
    var k = key('kp_' + ctx.week + '_' + a.id), saved = lsGet(k, {});
    var rows = [
      { id: 'words', label: { en: '3 key words', zh: '3 个关键词' }, ph: '___  ___  ___' },
      { id: 'rule', label: { en: '1 rule in one sentence', zh: '一句话规则' }, ph: '...' },
      { id: 'example', label: { en: '1 example', zh: '一个例子' }, ph: '...' }];
    var inputs = {};
    var model = h('div', { class: 'hidden' }, h('div', { class: 'box ans' }, h('b', null, L("Roy's example:", 'Roy 老师的例子：')),
      h('div', null, '🔑 ' + a.model.words), h('div', null, '📏 ' + a.model.rule), h('div', null, '💡 ' + a.model.example)), canNow(a));
    clear(area);
    add(area, h('div', { class: 'card' },
      a.topic ? h('div', { class: 'box q' }, bi(a.topic)) : null,
      rows.map(function (r) {
        var inp = h('input', { type: 'text', value: saved[r.id] || '', placeholder: r.ph, 'aria-label': r.label.en });
        inp.addEventListener('input', function () { saved[r.id] = inp.value; lsSet(k, saved); });
        inputs[r.id] = inp;
        return h('label', { class: 'kp-row' }, h('span', { class: 'kp-label' }, bi(r.label)), inp);
      }),
      h('div', { class: 'row center' }, h('button', { class: 'btn big green', onclick: function () {
        var filled = rows.filter(function (r) { return inputs[r.id].value.trim(); }).length;
        if (filled < 3) { alert(L('Try all 3 lines first. A guess is OK!', '先试着写完 3 行。猜一猜也可以！')); return; }
        model.classList.remove('hidden'); model.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } }, '👀 ' + L("See Roy's example", '看 Roy 老师的例子'))),
      model));
  };

  /* =========== FILL IN THE BLANKS (tap a word from the word bank) =========== */
  ACT.fillblank = function (a, ctx, area) {
    var st = keep('fill');
    function start() {
      st = keep('fill', function () { return { items: a.shuffle === false ? a.items.slice() : shuffle(a.items.slice()), i: 0, ans: {}, banks: {}, correct: 0, t0: Date.now() }; }, true);
      ask();
    }
    function isOk(k) { return String(st.ans[k]).toLowerCase() === String(st.items[k].answer).toLowerCase(); }
    function go(k) { st.i = k; ask(); window.scrollTo(0, 0); }
    function ask() {
      if (st.ended) return end();
      clear(area);
      var i = st.i, it = st.items[i];
      var parts = String(it.text).split('___');
      var blank = h('span', { class: 'blank' }, '?');
      var fb = h('div', { 'aria-live': 'polite' });
      if (!st.banks[i]) st.banks[i] = shuffle((a.bank || []).slice());
      var chips = st.banks[i].map(function (wd) { return h('button', { class: 'chip word', onclick: function () { choose(wd); } }, rich(wd)); });
      add(area, h('div', { class: 'card' },
        numStrip(st.items.length, i, function (k) { return st.ans[k] == null ? '' : isOk(k) ? 'ok' : 'bad'; }, go),
        h('div', { class: 'stats' }, h('span', null, (i + 1) + ' / ' + st.items.length)),
        h('div', { class: 'box q' }, rich(parts[0]), blank, rich(parts.slice(1).join('___')), it.textzh && dual() ? h('span', { class: 'zh-sub', lang: 'zh' }, rich(String(it.textzh).replace(/___/g, '？'))) : null),
        h('div', { class: 'muted small' }, L('Tap the missing word:', '点出缺少的词：')),
        h('div', { class: 'chips' }, chips), fb));
      if (st.ans[i] != null) result();
      function choose(wd) {
        if (st.ans[i] != null) return;
        st.ans[i] = wd;
        if (isOk(i)) st.correct++;
        result();
      }
      function result() {
        var ok = isOk(i);
        clear(blank); add(blank, rich(ok ? st.ans[i] : it.answer));
        blank.classList.add(ok ? 'filled' : 'fixed');
        chips.forEach(function (c, k) { c.disabled = true; if (String(st.banks[i][k]).toLowerCase() === String(it.answer).toLowerCase()) c.classList.add('on'); });
        var left = nextFree(st.items.length, i, function (n) { return st.ans[n] != null; });
        add(fb, h('div', { class: 'box ' + (ok ? 'ans pop' : 'hint') },
          h('div', { class: ok ? 'praise' : 'oops' }, ok ? '⭐ ' + praise() : h('span', null, T('notQuite') + ' ', rich(it.answer))),
          it.why && !(it.card && !ok) ? h('div', null, h('b', null, T('why') + ': '), bi(it.why, true)) : null), it.card && !ok ? wordCard(it.card) : null,
          h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: function () { left < 0 ? end() : go(left); } }, left >= 0 ? T('next') : T('finish'))));
      }
    }
    function end() {
      var missed = st.items.filter(function (_, k) { return !isOk(k); }).map(function (x) { return x.answer; });
      if (!st.ended) { st.ended = true; record(ctx.en, ctx.week, st.correct, st.items.length, (Date.now() - st.t0) / 1000, missed); }
      clear(area);
      add(area, h('div', { class: 'card center' }, h('h2', null, '🏆 ' + praise()), h('div', { class: 'bigscore' }, scoreText(st.correct, st.items.length)),
        h('p', { class: 'small muted' }, T('saved')), canNow(a),
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: start }, T('again')))));
    }
    if (st) return ask();
    clear(area);
    add(area, h('div', { class: 'card center' }, h('button', { class: 'btn big', onclick: start }, '▶️ ' + T('start'))));
  };

  /* ================= MODULE WORDS (Lawrence, 11 Dec 2026) =================
     Every module (Main Book chapter) has its own words: chapter.words = [{ w, en, zh, pic (emoji), s (example sentence with the word), szh }].
     #/mw/<CODE> = the words with pictures and sound, then 4 games built from the same words:
     match, jumbled words, fill the blank, type the sentence. Scores go to the score sheet (week "words"). */
  var WORD_SKILLS = [
    { mode: 'cards', icon: '🃏', t: { en: 'Flashcards', zh: '闪卡' }, k: { en: 'Vocabulary and memory: say the meaning before you flip.', zh: '词汇和记忆：翻卡之前先说出意思。' } },
    { mode: 'match', icon: '🧩', t: { en: 'Match the words', zh: '连连看' }, k: { en: 'Memory: you link each word to its meaning, against the clock.', zh: '记忆力：把每个词和意思连起来，还要计时。' } },
    { mode: 'jumble', icon: '🔀', t: { en: 'Jumbled words', zh: '打乱的字母' }, k: { en: 'Spelling: you build each word letter by letter.', zh: '拼写：一个字母一个字母地拼出单词。' } },
    { mode: 'fill', icon: '✏️', t: { en: 'Fill the blank', zh: '填空' }, k: { en: 'Vocabulary and reading: you choose the word that makes the sentence make sense.', zh: '词汇和阅读：选出让句子说得通的词。' } },
    { mode: 'type', icon: '⌨️', t: { en: 'Type the sentence', zh: '打出句子' }, k: { en: 'Typing speed and accuracy, spelling, capital letters and full stops. Read it out loud first to practise speaking English.', zh: '打字速度和准确度、拼写、大写字母和句号。先大声读出来，练习说英语。' } }];
  function wordsNote(code) {
    return h('div', { class: 'box teach words-note' },
      h('b', null, '🔤 ' + L('Practise the words of this module', '练习本单元的词')),
      h('div', { class: 'small' }, L('Each game uses the same words, so they stick. Pick one or do them all:', '每个游戏都用同样的词，这样记得更牢。选一个，或者全部做：')),
      h('ul', { class: 'skills' }, [{ mode: '', icon: '🖼️', t: { en: 'Words with pictures', zh: '看图学词' }, k: { en: 'Vocabulary: see it, hear it, say it.', zh: '词汇：看一看，听一听，说一说。' } }].concat(WORD_SKILLS).map(function (x) {
        return h('li', null, h('a', { href: '#/mw/' + code + (x.mode ? '/' + x.mode : '') }, x.icon + ' ', bi(x.t)), ': ', bi(x.k));
      })));
  }
  function wordCard(x) {
    return h('div', { class: 'box ans mw-card' }, h('div', { class: 'mw-pic' }, x.pic || '🔤'),
      h('div', null, h('div', null, h('b', { class: 'ww-w' }, x.w), ' ', h('button', { class: 'btn ghost small', onclick: function () { say(x.w); } }, '🔊')),
        bi({ en: x.en, zh: x.zh }), x.s ? h('div', { class: 'small' }, h('b', null, L('Example: ', '例句：')), bi({ en: x.s, zh: x.szh }, true)) : null));
  }
  function renderModWords(code, mode) {
    show(backLink(), h('p', { class: 'muted' }, '…'));
    loadBook().then(function (b) {
      var ch = b.chapters.filter(function (c) { return c.code === code; })[0];
      if (!ch) return renderError();
      var W = ch.words || [], name = ch.code + ' ' + tx(ch.title);
      var back = '#/mw/' + code;
      if (!W.length) return show(backLink(), h('h1', null, '🔤 ' + name), h('p', { class: 'muted' }, E('No words for this module yet.', '这个单元还没有词。')));
      var sk = WORD_SKILLS.filter(function (x) { return x.mode === mode; })[0];
      if (sk) {
        var a, area = h('div'), ctx = { week: 'words', name: name, en: 'Words ' + code + ' · ' + sk.t.en, back: back };
        var byW = {}; W.forEach(function (x) { byW[x.w.toLowerCase()] = x; });
        if (mode === 'cards') a = { type: 'flashcards', cards: W.map(function (x) { return { front: x.w, back: (x.pic ? x.pic + ' ' : '') + x.en, zh: x.zh }; }) };
        if (mode === 'match') a = { type: 'match', size: Math.min(6, W.length), pairs: W.map(function (x) { return { a: x.w, b: x.en, bzh: x.zh }; }) };
        if (mode === 'jumble') a = { type: 'jumble', words: W };
        if (mode === 'fill') a = { type: 'fillblank', bank: W.map(function (x) { return x.w; }), items: W.filter(function (x) { return x.s && x.s.toLowerCase().indexOf(x.w.toLowerCase()) >= 0; }).map(function (x) {
          var at = x.s.toLowerCase().indexOf(x.w.toLowerCase());
          return { text: x.s.slice(0, at) + '___' + x.s.slice(at + x.w.length), answer: x.s.slice(at, at + x.w.length), card: x, why: { en: (x.pic ? x.pic + ' ' : '') + x.w + ' = ' + x.en, zh: x.w + ' = ' + x.zh } }; }) };
        if (mode === 'type') a = { type: 'sentences', items: W.filter(function (x) { return x.s; }).map(function (x) { return { word: x.w, sentence: x.s, zh: x.szh, card: x }; }) };
        var clock = h('span', { class: 'mw-clock' }, '⏱️ 0:00'), t0 = Date.now(), tick = setInterval(function () { if (!clock.isConnected) return clearInterval(tick); clock.textContent = '⏱️ ' + fmtTime((Date.now() - t0) / 1000); }, 500);
        S.cleanup = function () { clearInterval(tick); };
        show(h('a', { class: 'back', href: back }, '← ' + L('Back to the words', '回到单词')), h('h1', null, sk.icon + ' ' + tx(sk.t) + ': ' + ch.code),
          h('div', { class: 'box teach small' }, '💪 ', bi(sk.k)), mode === 'match' ? null : h('div', { class: 'row' }, clock), area);
        return ACT[a.type](a, ctx, area);
      }
      var list = h('div', { class: 'ww-list' });
      W.forEach(function (x, n) {
        add(list, h('div', { class: 'card ww-word mw-word' },
          h('div', { class: 'mw-pic', 'aria-hidden': 'true' }, x.pic || '🔤'),
          h('div', { class: 'mw-body' },
            h('div', { class: 'ww-top' }, h('span', { class: 'ww-n' }, String(n + 1)), h('span', { class: 'ww-w' }, x.w),
              h('button', { class: 'btn ghost small', 'aria-label': 'Hear ' + x.w, onclick: function () { say(x.w); } }, '🔊'),
              h('button', { class: 'btn ghost small', 'aria-label': 'Slow', onclick: function () { say(x.w, true); } }, '🐢')),
            h('div', { class: 'ww-mean' }, bi({ en: x.en, zh: x.zh })),
            x.s ? h('div', { class: 'ww-sent small' }, h('b', null, L('Example: ', '例句：')), bi({ en: x.s, zh: x.szh }, true),
              h('button', { class: 'btn ghost small', onclick: function () { say(x.s); } }, '🔊')) : null)));
      });
      show(backLink(), h('h1', null, '🔤 ' + L('Words', '单词') + ': ' + name),
        h('div', { class: 'box teach' }, E('Tap 🔊 to hear each word, then say it out loud. Then play the games below.', '点 🔊 听每个词，然后大声说出来。再玩下面的游戏。')),
        list,
        h('div', { class: 'card' }, h('h3', null, '🎮 ' + L('Games with these words', '用这些词玩游戏')),
          h('div', { class: 'mw-games' }, WORD_SKILLS.map(function (x) {
            return h('a', { class: 'mw-game', href: '#/mw/' + code + '/' + x.mode }, h('b', null, x.icon + ' ', bi(x.t)), h('span', { class: 'small muted' }, '💪 ', bi(x.k)));
          }))));
    }).catch(renderError);
  }
  /* Jumbled words: tap the letters in the right order. A wrong word comes back at the end. */
  ACT.jumble = function (a, ctx, area) {
    var queue, first, missed, t0, total;
    function start() { queue = shuffle(a.words.slice()); first = 0; missed = []; t0 = Date.now(); total = queue.length; ask(); }
    function mix(w) { var l = w.split(''), m; for (var k = 0; k < 8; k++) { m = shuffle(l.slice()); if (m.join('') !== w) return m; } return m; }
    function ask() {
      clear(area);
      var x = queue[0], word = x.w, letters = mix(word).map(function (c, k) { return { c: c, k: k, used: false }; }), built = [];
      var slots = h('div', { class: 'jb-slots' }), fb = h('div', { 'aria-live': 'polite' }), tiles = h('div', { class: 'chips jb-tiles' });
      function paint() {
        clear(slots); clear(tiles);
        for (var n = 0; n < word.length; n++) add(slots, h('span', { class: 'jb-slot' + (word[n] === ' ' ? ' sp' : '') }, built[n] ? built[n].c : ''));
        letters.forEach(function (t) { add(tiles, h('button', { class: 'chip word jb-tile', disabled: t.used, onclick: function () { t.used = true; built.push(t); paint(); if (built.length === word.length) check(); } }, t.c === ' ' ? '␣' : t.c)); });
      }
      add(area, h('div', { class: 'card' },
        h('div', { class: 'stats' }, (total - queue.length + 1 > total ? total : total - queue.length + 1) + ' / ' + total + '   ⭐ ' + first),
        h('div', { class: 'mw-pic big', 'aria-hidden': 'true' }, x.pic || '🔤'),
        h('div', { class: 'box q' }, bi({ en: x.en, zh: x.zh })),
        h('div', { class: 'row center' }, h('button', { class: 'btn ghost', onclick: function () { say(word); } }, '🔊 ' + L('Hear it', '听'))),
        slots, tiles,
        h('div', { class: 'row center' }, h('button', { class: 'btn ghost', onclick: function () { var t = built.pop(); if (t) { t.used = false; paint(); } } }, '↩️ ' + L('Undo', '撤销')),
          h('button', { class: 'btn ghost', onclick: function () { built.forEach(function (t) { t.used = false; }); built = []; paint(); } }, '🧹 ' + L('Clear', '清除'))),
        fb));
      paint();
      function check() {
        var ok = built.map(function (t) { return t.c; }).join('') === word;
        clear(fb);
        if (ok) { if (!x.missed) first++; queue.shift(); }
        else { x.missed = true; if (missed.indexOf(word) < 0) missed.push(word); queue.push(queue.shift()); }
        add(fb, h('div', { class: 'box ' + (ok ? 'ans pop' : 'bad') }, ok ? h('div', { class: 'praise' }, '⭐ ' + praise()) : h('div', null, h('b', null, T('notQuite') + ' '), word, h('div', { class: 'small' }, L('It will come back at the end.', '它最后会再出现。')))), ok ? null : wordCard(x),
          h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: function () { queue.length ? ask() : end(); } }, queue.length ? T('next') : T('finish'))));
        Array.prototype.forEach.call(tiles.querySelectorAll('button'), function (b) { b.disabled = true; });
      }
    }
    function end() {
      record(ctx.en, ctx.week, first, total, (Date.now() - t0) / 1000, missed);
      a.words.forEach(function (x) { delete x.missed; });
      clear(area);
      add(area, h('div', { class: 'card center' }, h('h2', null, '🏆 ' + praise()), h('div', { class: 'bigscore' }, scoreText(first, total)),
        h('p', { class: 'small muted' }, L('Right on the first try.', '第一次就拼对的词。')),
        missed.length ? h('div', { class: 'box hint' }, h('b', null, L('Practise these again: ', '再练练这些：')), missed.join(', ')) : null,
        h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: start }, T('again')))));
    }
    clear(area);
    add(area, h('div', { class: 'card center' }, h('button', { class: 'btn big', onclick: start }, '▶️ ' + T('start'))));
  };

  /* ---------- 7. TIMES TABLES SPRINT ---------- */
  function renderTables() {
    var sel = lsGet(key('tables'), [2, 3, 4, 5]);
    var area = h('div');
    show(backLink(), h('h1', null, '✖️ ' + T('tables')), h('div', { class: 'box teach' }, T('accFirst')), area);
    function setup() {
      clear(area);
      var chips = h('div', { class: 'chips' });
      function paint() {
        clear(chips);
        for (var n = 2; n <= 12; n++) (function (n) {
          chips.appendChild(h('button', { class: 'chip' + (sel.indexOf(n) >= 0 ? ' on' : ''), onclick: function () {
            var j = sel.indexOf(n); if (j >= 0) { if (sel.length > 1) sel.splice(j, 1); } else sel.push(n);
            sel.sort(function (x, y) { return x - y; }); lsSet(key('tables'), sel); paint();
          } }, '×' + n));
        })(n);
      }
      paint();
      var best = lsGet(key('tt_best_' + sel.join('-')), null);
      add(area, h('div', { class: 'card' }, h('h3', null, T('chooseTables')), chips,
        h('div', { class: 'row' }, h('button', { class: 'btn big', onclick: accuracy }, T('accRound'))),
        h('div', { class: 'row' }, h('button', { class: 'btn big ghost', onclick: speed }, T('speedRound'))),
        best ? h('p', { class: 'muted' }, '🏅 ' + T('best') + ': ' + best) : null));
    }
    function makeQ() { var a = pick(sel), b = 1 + Math.floor(Math.random() * 12); return Math.random() < .5 ? { a: a, b: b } : { a: b, b: a }; }
    function qBox(qEl, input, fb, extra) {
      add(area, h('div', { class: 'card' }, extra, h('div', { class: 'tt-q' }, qEl), input, fb));
    }
    function accuracy() {
      var N = 20, list = [], seen = {};
      while (list.length < N) { var q = makeQ(); var k = q.a + 'x' + q.b; if (!seen[k] || Object.keys(seen).length >= sel.length * 12) { seen[k] = 1; list.push(q); } }
      var queue = list.slice(), firstTry = 0, wrongSet = {}, missed = [], done = 0, cur, t0 = Date.now(), waiting = false;
      clear(area);
      var prog = h('div', { class: 'progress' }, h('div'));
      var qEl = h('span');
      var input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', class: 'spell-input', autocomplete: 'off', 'aria-label': 'answer' });
      var fb = h('div');
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); waiting ? next() : check(); } });
      qBox(qEl, input, fb, [prog]);
      add(area, h('div', { class: 'row center' }, h('button', { class: 'btn big green', onclick: function () { waiting ? next() : check(); } }, T('check'))));
      function next() {
        waiting = false; clear(fb);
        if (!queue.length) return end();
        cur = queue.shift(); qEl.textContent = cur.a + ' × ' + cur.b + ' = ?';
        input.value = ''; input.focus();
        prog.firstChild.style.width = (100 * done / N) + '%';
      }
      function check() {
        if (!input.value.trim()) return;
        var ok = +input.value === cur.a * cur.b, k = cur.a + ' × ' + cur.b;
        if (ok) { done++; if (!wrongSet[k + '#' + cur.id]) firstTry++; add(fb, h('div', { class: 'praise pop center' }, '⭐ ' + praise())); setTimeout(next, 600); waiting = true; }
        else {
          cur.id = cur.id || Math.random(); wrongSet[k + '#' + cur.id] = 1; if (missed.indexOf(k) < 0) missed.push(k);
          queue.push(cur); waiting = true;
          add(fb, h('div', { class: 'box bad shake center' }, k + ' = ' + (cur.a * cur.b)));
        }
      }
      function end() {
        var secs = (Date.now() - t0) / 1000;
        record('Times tables accuracy (' + sel.join(',') + ')', 'anytime', firstTry, N, secs, missed);
        clear(area);
        add(area, h('div', { class: 'card center' }, h('h2', null, '🎯 ' + praise()), h('div', { class: 'bigscore' }, firstTry + ' / ' + N),
          h('p', null, T('firstTry')), missed.length ? h('div', { class: 'box hint' }, missed.join(', ')) : null,
          h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: speed }, T('speedRound')), h('button', { class: 'btn ghost', onclick: setup }, T('back')))));
      }
      next();
    }
    function speed() {
      var SECS = 60, right = 0, wrong = 0, missed = [], cur, t0 = Date.now(), timer;
      clear(area);
      var bar = h('div', { class: 'progress timerbar' }, h('div', { style: 'width:100%' }));
      var stat = h('div', { class: 'stats' });
      var qEl = h('span');
      var input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', class: 'spell-input', autocomplete: 'off', 'aria-label': 'answer' });
      var fb = h('div', { class: 'center', style: 'min-height:48px' });
      qBox(qEl, input, fb, [bar, stat]);
      add(area, h('div', { class: 'row center' }, h('button', { class: 'btn big green', onclick: check }, T('check'))));
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); check(); } });
      function paint() { stat.textContent = '✅ ' + right + '   ❌ ' + wrong; }
      function next() { cur = makeQ(); qEl.textContent = cur.a + ' × ' + cur.b + ' = ?'; input.value = ''; input.focus(); paint(); }
      function check() {
        if (!input.value.trim()) return;
        clear(fb);
        if (+input.value === cur.a * cur.b) { right++; add(fb, h('span', { class: 'praise pop' }, '⭐')); }
        else { wrong++; var k = cur.a + ' × ' + cur.b; if (missed.indexOf(k) < 0) missed.push(k); add(fb, h('span', { class: 'oops' }, k + ' = ' + cur.a * cur.b)); }
        next();
      }
      timer = setInterval(function () {
        var left = SECS - (Date.now() - t0) / 1000;
        bar.firstChild.style.width = Math.max(0, 100 * left / SECS) + '%';
        if (left <= 0) { clearInterval(timer); end(); }
      }, 200);
      S.cleanup = function () { clearInterval(timer); };
      function end() {
        var bk = key('tt_best_' + sel.join('-')), best = lsGet(bk, 0), isBest = right > best;
        if (isBest) lsSet(bk, right);
        record('Times tables speed (' + sel.join(',') + ')', 'anytime', right, right + wrong, SECS, missed);
        clear(area);
        add(area, h('div', { class: 'card center' }, h('h2', null, '⚡ ' + praise()), h('div', { class: 'bigscore' }, right),
          h('p', null, bi({ en: 'correct answers in 60 seconds', zh: '60 秒内答对的题数' })),
          h('p', { class: 'praise' }, isBest ? '🏅 ' + T('newBest') : T('best') + ': ' + best),
          missed.length ? h('div', { class: 'box hint' }, missed.join(', ')) : null,
          h('div', { class: 'row center' }, h('button', { class: 'btn big', onclick: speed }, T('again')), h('button', { class: 'btn ghost', onclick: setup }, T('back')))));
      }
      next();
    }
    setup();
  }

  /* ---------- Practice Anytime word banks ---------- */
  function renderBank(kind) {
    show(backLink(), h('p', { class: 'muted' }, '…'));
    Promise.all(weekIds().map(loadWeek)).then(function (weeks) {
      var area = h('div');
      if (kind === 'spelling') {
        var words = [], groups = [], seen = {};
        weeks.forEach(function (w) {
          w.activities.filter(function (a) { return a.type === 'spelling'; }).forEach(function (a) {
            groups.push({ id: w.week, en: weekLabel(w.week), zh: weekLabel(w.week) });
            a.words.forEach(function (x) { if (!seen[x.word]) { seen[x.word] = 1; words.push({ word: x.word, sentence: x.sentence, zh: x.zh, group: w.week }); } });
          });
        });
        var act = { type: 'spelling', id: 'bank', title: { en: T('spellingBank') }, words: words, groups: groups };
        show(backLink(), h('h1', null, '🔤 ' + T('spellingBank')), area);
        ACT.spelling(act, { week: 'anytime', en: 'All spelling words' }, area);
      } else {
        var cards = [];
        weeks.forEach(function (w) { w.activities.filter(function (a) { return a.type === 'flashcards'; }).forEach(function (a) { cards = cards.concat(a.cards); }); });
        show(backLink(), h('h1', null, '🃏 ' + T('cardsBank')), area);
        ACT.flashcards({ cards: cards }, { week: 'anytime' }, area);
      }
    }).catch(renderError);
  }

  /* ================= PRINT PAGE ================= */
  /* Bilingual students: Chinese under each title, and the instructions (worked steps) in both languages. */
  function zhText(v) { return v && typeof v === 'object' && v.zh ? v.zh : ''; }
  function enText(v) { return v == null ? '' : (typeof v === 'string' ? v : (v.en || '')); }
  function printZh(v) { return bilingual() && zhText(v) ? h('p', { class: 'pzh', lang: 'zh' }, rich(zhText(v))) : null; }
  function printIntro(v) {
    if (!v || !bilingual()) return null;
    return h('div', { class: 'pbox' }, rich(enText(v)), zhText(v) ? h('div', { class: 'pzh', lang: 'zh' }, rich(zhText(v))) : null);
  }

  /* ================= TEACHER ANSWER KEY =================
     A separate, hidden page for the teacher only. One answer key per activity, each on its own printed page.
     Option letters A to D follow the printed worksheet (data order). */
  function renderTeacher() {
    document.body.className = 'print-page';
    document.title = 'Answer key';
    var root = h('div', { class: 'wrap' });
    document.body.appendChild(root);
    S.lang = 'en';
    var ids = weekIds();
    var m = /[?&]w=([0-9-]+)/.exec(location.search);
    var id = m ? m[1] : ids[0];
    var nav = h('div', { class: 'noprint row' },
      h('button', { class: 'btn', onclick: function () { window.print(); } }, '🖨️ Print'),
      ids.map(function (x) { return h('a', { class: 'btn ghost', href: '?w=' + x }, weekLabel(x)); }));
    add(root, nav);
    function stamp(sub) {
      return h('div', { class: 'tkey' }, h('b', null, 'TEACHER COPY ONLY: ANSWER KEY'), ' · 教师用答案 · ', S.student.name + ' · ' + weekLabel(id) + (sub ? ' · ' + sub : ''));
    }
    function both(v, isRich) {
      return [isRich ? rich(enText(v)) : enText(v), zhText(v) ? h('div', { class: 'pzh', lang: 'zh' }, isRich ? rich(zhText(v)) : zhText(v)) : null];
    }
    function mcq(q, n) {
      var L = String.fromCharCode(65 + q.answer);
      return h('div', { class: 'kq' },
        h('div', { class: 'pq' }, (n + 1) + '. ', q.context ? h('div', { style: 'font-weight:400' }, rich(q.context)) : null, rich(q.q)),
        h('div', { class: 'opts' }, q.options.map(function (o, k) {
          var right = k === q.answer;
          return h('div', { class: right ? 'kright' : null }, (right ? '✔ ' : '    ') + String.fromCharCode(65 + k) + ')  ', rich(o));
        })),
        h('div', null, h('b', null, 'Answer: ' + L + ')  '), rich(q.options[q.answer])),
        q.why ? h('div', { class: 'kwhy' }, h('b', null, 'Why: '), both(q.why, true)) : null);
    }
    loadWeek(id).then(function (w) {
      add(root, [h('h1', null, 'Answer key: ' + enText(w.title)), printZh(w.title), stamp(),
        h('p', null, 'Option letters match the printed worksheet. On screen the options are shuffled.'),
        h('ol', null, w.activities.map(function (a) { return h('li', null, enText(a.title)); }))]);
      w.activities.forEach(function (a) {
        var sec = h('section', { class: 'newpage' }, stamp(enText(a.title)), h('h2', null, enText(a.title)), printZh(a.title));
        if (a.type === 'spelling') {
          add(sec, h('table', null, h('tr', null, h('th', null, '#'), h('th', null, 'Word'), h('th', null, '中文'), h('th', null, 'Sentence')),
            a.words.map(function (x, n) { return h('tr', null, h('td', null, n + 1), h('td', null, h('b', null, x.word)), h('td', null, x.zh || ''), h('td', null, x.sentence || '')); })));
        } else if (a.type === 'flashcards') {
          add(sec, h('table', null, h('tr', null, h('th', null, 'Front'), h('th', null, 'Back'), h('th', null, '中文')),
            a.cards.map(function (c) { return h('tr', null, h('td', null, h('b', null, c.front)), h('td', null, c.back), h('td', null, [c.zh, c.zhBack].filter(Boolean).join('：'))); })));
        } else if (a.type === 'match') {
          add(sec, h('table', null, h('tr', null, h('th', null, 'Word'), h('th', null, 'Matches')),
            a.pairs.map(function (p) { return h('tr', null, h('td', null, h('b', null, p.a)), h('td', null, p.b)); })));
        } else if (a.type === 'quiz') {
          add(sec, a.questions.map(mcq));
          add(sec, h('div', { class: 'pbox' }, h('b', null, 'Quick key: '), a.questions.map(function (q, n) { return (n + 1) + ' ' + String.fromCharCode(65 + q.answer); }).join('   ')));
        } else if (a.type === 'reading') {
          add(sec, a.questions.map(mcq));
          if (a.write) add(sec, h('div', { class: 'kq' }, h('div', { class: 'pq' }, (a.questions.length + 1) + '. ', enText(a.write.prompt)), printZh(a.write.prompt),
            h('div', null, h('b', null, 'Model answer: '), a.write.model), h('div', { class: 'small' }, 'Accept any complete sentence that makes sense, starts with a capital letter and ends with a full stop.')));
          add(sec, h('div', { class: 'pbox' }, h('b', null, 'Quick key: '), a.questions.map(function (q, n) { return (n + 1) + ' ' + String.fromCharCode(65 + q.answer); }).join('   ')));
        } else if (a.type === 'guided') {
          a.items.forEach(function (it, n) {
            add(sec, h('div', { class: 'kq' }, h('div', { class: 'pq' }, (n + 1) + '. ', rich(it.q)),
              h('ol', { class: 'ksteps' }, it.steps.map(function (s) {
                return h('li', null, both(s, true), [].concat(s.math == null ? [] : s.math).map(function (mm) { return h('div', { class: 'math' }, rich(mm)); }));
              })),
              h('div', null, h('b', null, h('u', null, 'Answer: ', rich(it.answer)))),
              it.why ? h('div', { class: 'kwhy' }, h('b', null, 'Why: '), both(it.why, true)) : null));
          });
          add(sec, h('div', { class: 'pbox' }, h('b', null, 'Quick key: '), rich(a.items.map(function (it, n) { return (n + 1) + ') ' + it.answer; }).join('   '))));
        }
        add(root, sec);
      });
    }).catch(function () { add(root, h('p', null, 'Could not load this week.')); });
  }

  /* Share a link: the iPad/phone share menu (LINE etc.), or copy it. */
  function shareLink(url, title) {
    if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
    var done = function () { alert(L('Link copied. Paste it into LINE.', '链接已复制，粘贴到 LINE 里。')); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt('Copy this link:', url); });
    else prompt('Copy this link:', url);
  }
  /* Main Book (the lesson as pages) or Workbook (the practice as a worksheet) for one day. */
  function printDay(w, date, part, root, lang) {
    var d = (w.days || []).filter(function (x) { return x.date === date; })[0];
    if (!d) { add(root, h('p', null, 'Could not find this day.')); return; }
    var acts = (d.activities || []).map(function (aid) { return (w.activities || []).filter(function (x) { return x.id === aid; })[0]; }).filter(Boolean);
    var book = part === 'book';
    S.lang = 'en';
    add(root, [
      h('div', { class: 'noprint row' }, h('button', { class: 'btn', onclick: function () { window.print(); } }, '🖨️ Print or save as PDF'),
        h('button', { class: 'btn ghost', onclick: function () { shareLink(location.href, document.title); } }, '🔗 Share'),
        h('span', { class: 'muted small' }, book ? 'Colour on screen, black and white on paper.' : 'Prints in black and white.')),
      h('h1', null, (book ? '📖 Main Book: ' : '📝 Workbook: ') + S.student.name),
      h('h2', null, dayLabel(date) + (d.title ? ': ' + (d.title.en || d.title) : '')), printZh(d.title),
      book ? null : h('p', null, 'Name: ______________________    Date: ______________')
    ]);
    if (book) {
      acts.filter(function (a) { return a.type === 'lesson'; }).forEach(function (a) {
        (a.slides || []).forEach(function (sl, n) {
          var vis = sl.visual && VIS[sl.visual.type] && sl.visual.type !== 'explorer' ? h('div', { class: 'vis' }, VIS[sl.visual.type](sl.visual)) : null;
          add(root, h('div', { class: 'book-slide' },
            h('h3', null, (n + 1) + '. ' + (sl.icon ? sl.icon + ' ' : '') + enText(sl.title)), printZh(sl.title),
            vis,
            slideImg(sl.img),
            h('ul', null, (sl.points || []).map(function (pt) { return h('li', null, rich(enText(pt)), printZh(pt), lessonMathLines(pt)); })),
            sl.example ? h('div', { class: 'pbox' }, h('b', null, '🌟 Example: '), rich(enText(sl.example.explain)), printZh(sl.example.explain),
              (sl.example.more || []).length ? h('div', null, 'More: ' + sl.example.more.map(enText).join(' · ')) : null) : null,
            sl.teach ? h('div', { class: 'pbox' }, h('b', null, '🎓 You be the teacher: '), rich(enText(sl.teach.say)), printZh(sl.teach.say), sl.teach.show ? h('div', null, h('b', null, 'Show them: '), rich(enText(sl.teach.show)), printZh(sl.teach.show)) : null) : sl.fun ? h('div', { class: 'pbox' }, h('b', null, '😄 On the funny side: '), rich(enText(sl.fun)), printZh(sl.fun)) : null,
            sl.remember ? h('div', { class: 'pbox' }, h('b', null, '⭐ Remember: '), rich(enText(sl.remember)), printZh(sl.remember)) : null));
        });
      });
      stopAnims();
      S.lang = lang; return;
    }
    acts.filter(function (a) { return a.type !== 'lesson'; }).forEach(function (a) {
      var title = [h('h2', null, (a.icon ? a.icon + ' ' : '') + enText(a.title)), printZh(a.title), printIntro(a.intro)];
      if (a.type === 'fillblank') {
        add(root, [title, h('div', { class: 'pbox' }, h('b', null, 'Word bank: '), (a.bank || []).join('   ·   ')),
          a.items.map(function (it, n) { return h('div', { class: 'pq' }, (n + 1) + '. ' + it.text.replace('___', '______________')); })]);
      } else if (a.type === 'match') {
        var left = a.pairs.map(function (p) { return p.a; }), right = a.pairs.map(function (p) { return p.b; }).slice().sort();
        add(root, [title, h('p', null, 'Write the letter of the meaning next to each word.'),
          h('table', null, left.map(function (l, n) { return h('tr', null, h('td', null, (n + 1) + '. ' + l), h('td', null, '____'), h('td', null, String.fromCharCode(65 + n) + ') ' + right[n])); }))]);
      } else if (a.type === 'flashcards') {
        add(root, [title, h('p', null, 'Read the word. Cover the meaning. Say it. Check.'),
          h('table', null, a.cards.map(function (c) { return h('tr', null, h('td', null, h('b', null, c.front)), h('td', null, c.back, bilingual() && (c.zh || c.zhBack) ? h('div', { class: 'pzh' }, [c.zh, c.zhBack].filter(Boolean).join('：')) : null)); }))]);
      } else if (a.type === 'quiz' || a.type === 'reading') {
        if (a.type === 'reading') add(root, [h('div', { class: 'newpage' }), title, h('h3', null, a.storyTitle || ''), a.paragraphs.map(function (p, n) { return h('p', null, (n + 1) + '  ' + p); })]);
        else add(root, title);
        a.questions.forEach(function (q, n) {
          add(root, [h('div', { class: 'pq' }, (n + 1) + '. ', q.context ? h('div', { style: 'font-weight:400' }, rich(q.context)) : null, rich(q.q)),
            h('div', { class: 'opts' }, q.options.map(function (o, k) { return h('div', null, '☐ ' + String.fromCharCode(65 + k) + ')  ', rich(o)); }))]);
        });
      } else if (a.type === 'guided') {
        add(root, [title, h('p', null, 'Show your working.')]);
        a.items.forEach(function (it, n) { add(root, [h('div', { class: 'pq' }, (n + 1) + '. ', rich(it.q)), h('div', { class: 'lines' }), h('div', { class: 'lines' })]); });
      } else if (a.type === 'spelling') {
        add(root, [title, h('table', null, a.words.map(function (x, n) { return h('tr', null, h('td', null, n + 1), h('td', null, h('b', null, x.word)), h('td'), h('td')); }))]);
      } else if (a.type === 'keypoints') {
        add(root, [title, a.topic ? h('div', { class: 'pq' }, enText(a.topic)) : null,
          h('div', { class: 'pq' }, '3 key words:'), h('div', { class: 'lines' }),
          h('div', { class: 'pq' }, '1 rule in one sentence:'), h('div', { class: 'lines' }),
          h('div', { class: 'pq' }, '1 example:'), h('div', { class: 'lines' })]);
      }
      if (a.canNow) add(root, h('p', null, '☐ ' + enText(a.canNow)));
    });
    S.lang = lang;
  }

  function renderPrint() {
    document.body.className = 'print-page';
    var m = /[?&]w=([0-9-]+)/.exec(location.search);
    var id = m ? m[1] : weekIds()[0];
    var dm = /[?&]d=([0-9-]+)/.exec(location.search), pm = /[?&]part=(book|work)/.exec(location.search);
    var bm = /[?&]book=([A-Za-z0-9.]+)/.exec(location.search);
    var root = h('div', { class: 'wrap' });
    document.body.appendChild(root);
    var lang = S.lang; S.lang = 'en';
    if (bm) {
      return loadBook().then(function (b) {
        var ch = b.chapters.filter(function (c) { return c.code === bm[1]; })[0];
        printDay({ days: [{ date: '2026-01-01', title: ch.title, activities: ['x'] }], activities: [{ id: 'x', type: 'lesson', slides: ch.slides }] }, '2026-01-01', 'book', root, S.lang);
        var h2 = root.querySelector('h2'); if (h2) h2.textContent = ch.code + ' ' + enText(ch.title);
      });
    }
    loadWeek(id).then(function (w) {
      var answers = [];
      if (dm) return printDay(w, dm[1], pm ? pm[1] : 'work', root, lang);
      add(root, [
        h('div', { class: 'noprint row' }, h('button', { class: 'btn', onclick: function () { window.print(); } }, '🖨️ Print'), h('span', { class: 'muted small' }, 'Prints in black and white.')),
        h('h1', null, S.student.name + ': ' + (w.title.en || w.title)),
        h('p', null, 'Week of ' + weekLabel(w.week)), h('p', null, 'Date: ______________')
      ]);
      w.activities.forEach(function (a) {
        var title = [h('h2', null, a.title.en || a.title), printZh(a.title), printIntro(a.intro)];
        if (a.type === 'spelling') {
          add(root, [title, h('p', null, 'Look, say, cover, write, check.'),
            h('table', null, h('tr', null, h('th', null, '#'), h('th', null, 'Word'), h('th', null, 'Write it'), h('th', null, 'Write it again'), h('th', null, '✔')),
              a.words.map(function (x, n) { return h('tr', null, h('td', null, n + 1), h('td', null, h('b', null, x.word)), h('td'), h('td'), h('td')); }))]);
        } else if (a.type === 'flashcards') {
          add(root, [title, h('table', null, a.cards.map(function (c) { return h('tr', null, h('td', null, h('b', null, c.front)), h('td', null, c.back, bilingual() && c.zh ? h('div', null, c.zh) : null)); }))]);
        } else if (a.type === 'quiz') {
          add(root, title);
          a.questions.forEach(function (q, n) {
            add(root, h('div', { class: 'pq' }, (n + 1) + '. ', q.context ? h('div', { style: 'font-weight:400' }, rich(q.context)) : null, rich(q.q)));
            add(root, h('div', { class: 'opts' }, q.options.map(function (o, k) { return h('div', null, String.fromCharCode(65 + k) + ')  ', rich(o)); })));
          });
          answers.push([a.title.en || a.title, a.questions.map(function (q, n) { return (n + 1) + ' ' + String.fromCharCode(65 + q.answer); }).join('   ')]);
        } else if (a.type === 'reading') {
          add(root, [h('div', { class: 'newpage' }), title,
            h('div', { class: 'pbox' }, h('b', null, 'Key words: '), a.keywords.map(function (k) { return k.word + ' (' + k.meaning + ')'; }).join('; ')),
            h('h3', null, a.storyTitle || ''), a.paragraphs.map(function (p, n) { return h('p', null, (n + 1) + '  ' + p); })]);
          a.questions.forEach(function (q, n) {
            add(root, [h('div', { class: 'pq' }, (n + 1) + '. ', QT(q)), h('div', { class: 'opts' }, q.options.map(function (o, k) { return h('div', null, String.fromCharCode(65 + k) + ')  ', OT(q, o)); }))]);
          });
          if (a.write) add(root, [h('div', { class: 'pq' }, (a.questions.length + 1) + '. ' + a.write.prompt.en), h('div', { class: 'lines' }), h('div', { class: 'lines' }),
            h('p', null, '☐ Capital letter   ☐ Full stop   ☐ Makes sense')]);
          answers.push([a.title.en || a.title, a.questions.map(function (q, n) { return (n + 1) + ' ' + String.fromCharCode(65 + q.answer); }).join('   ')]);
        } else if (a.type === 'guided') {
          add(root, [h('div', { class: 'newpage' }), title, h('p', null, 'Show your working.')]);
          a.items.forEach(function (it, n) { add(root, [h('div', { class: 'pq' }, (n + 1) + '. ', rich(it.q)), h('div', { class: 'lines' }), h('div', { class: 'lines' })]); });
          answers.push([a.title.en || a.title, a.items.map(function (it, n) { return (n + 1) + ') ' + it.answer; }).join('   ')]);
        }
      });
      /* Students with a separate teacher answer key get no answers on their own sheet. */
      if (answers.length && !S.student.separateKey) {
        add(root, [h('div', { class: 'newpage' }), h('h2', null, 'Answers (for checking)')]);
        answers.forEach(function (x) { add(root, h('div', { class: 'pbox' }, h('b', null, x[0] + ': '), rich(x[1]))); });
      }
      S.lang = lang;
    }).catch(function () { add(root, h('p', null, 'Could not load this week.')); });
  }

  /* =========== HOMEWORK TRIES (25 Nov 2026): no limit on tries; every finished try is kept with its time =========== */
  function hwKeys(week, id) { return { old: key('hw_' + week + '_' + id), draft: key('hwd_' + week + '_' + id), tries: key('hwt_' + week + '_' + id) }; }
  function makeTry(a, st, when) {
    var qs = questionsForAttempt(a, st), ans = {}, time = {}, typed = {};
    Object.keys(st.ans || {}).forEach(function (n) { ans[n] = st.ans[n]; });
    Object.keys(st.typed || {}).forEach(function (n) { if (ans[n] != null) typed[n] = st.typed[n]; });
    Object.keys(st.time || {}).forEach(function (n) { time[n] = st.time[n]; });
    var right = qs.filter(function (q, n) { return ans[n] === q.answer; }).length;
    var secs = Object.keys(time).reduce(function (s, n) { return s + (time[n] || 0); }, 0);
    var out = { when: when || '', ans: ans, time: time, secs: secs, right: right, total: qs.length, backs: st.backs || 0 };
    if (Object.keys(typed).length) out.typed = typed;
    return out;
  }
  /* Older one-try homework (saved before 25 Nov) becomes try 1; an unfinished one becomes the current try. */
  function localTries(week, a) {
    var k = hwKeys(week, a.id), tries = lsGet(k.tries, null);
    if (tries) return tries;
    var old = lsGet(k.old, null);
    tries = [];
    if (old && old.submitted) tries.push(makeTry(a, old, old.when));
    else if (old && Object.keys(old.ans || {}).length && !lsGet(k.draft, null)) lsSet(k.draft, { ans: old.ans, time: old.time || {}, backs: old.backs || 0 });
    lsSet(k.tries, tries);
    return tries;
  }
  /* Tries from this device plus every try saved in the score sheet (from any device), oldest first. */
  function hwTries(week, a) {
    var mine = localTries(week, a), title = 'Homework: ' + (typeof a.title === 'string' ? a.title : (a.title || {}).en);
    var far = (REMOTE.rows[week + '|id:' + a.id] || []).concat(REMOTE.rows[week + '|t:' + title] || []);
    if (!far.length) return mine;
    var seen = {}, out = [];
    function sig(t) { return [t.when, t.right, t.total, t.secs].join('|'); }
    mine.concat(far).forEach(function (t) {
      if ((t.id && seen['i' + t.id]) || seen['s' + sig(t)]) return;
      if (t.id) seen['i' + t.id] = 1; seen['s' + sig(t)] = 1; out.push(t);
    });
    out.sort(function (p, q) { return String(p.when) < String(q.when) ? -1 : String(p.when) > String(q.when) ? 1 : 0; });
    return out;
  }
  /* ---- Homework from the score sheet (25 Nov 2026), so Roy and the student see every try on any device ---- */
  var REMOTE = { rows: {}, cls: {}, at: 0, busy: null };
  function csvRows(text) {
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function parseRemote(text) {
    var out = {}, cls = {}, und = [], every = [], comic = [], drawing = [], song = [], rows = csvRows(text), voided = {};
    /* Rows marked by the teacher as his own old tries (week "void", ids in the missed column) never count. */
    rows.forEach(function (r) {
      var c = String(r[1] || '').split('\t');
      if (c.length >= 8 && c[1] === S.student.name && c[2] === 'void') String(c[7] || '').split(/[\s,]+/).forEach(function (x) { if (x) voided[x] = 1; });
    });
    rows.forEach(function (r) {
      var c = String(r[1] || '').split('\t');
      if (c.length < 8 || c[1] !== S.student.name || c[2] === 'void' || (c[8] && voided[c[8]])) return;
      if (c[2] === 'comic') { comic.push({ when: c[0], data: c[7] || '' }); return; }
      if (c[2] === 'song') { song.push({ when: c[0], act: c[3], date: c[7] || '' }); return; }   /* "I sang it" (song.js), not scores */
      if (c[2] === 'drawing') { drawing.push({ when: c[0], data: c[7] || '' }); return; }   /* drawing backups (drawsync.js) */   /* comic strip panels (comic.js), not scores */
      if (c[2] === 'understand') { und.push({ when: c[0], act: c[3], ok: +c[4] === 1 }); return; }
      every.push({ time: c[0], week: c[2], activity: c[3], score: +c[4], total: +c[5], secs: +c[6], missedText: c[7] || '', id: c[8] || '' });
      if (!/^Homework: /.test(c[3])) {   /* class quizzes: score, time and the questions missed */
        var kc = c[2] + '|' + c[3];
        (cls[kc] = cls[kc] || []).push({ when: c[0], right: +c[4], total: +c[5], secs: +c[6], missedText: c[7] || '', id: c[8] || '', remote: true });
        return;
      }
      var t = { when: c[0], right: +c[4], total: +c[5], secs: +c[6], ans: {}, time: {}, backs: 0, id: c[8] || '', remote: true }, aid = '';
      String(c[7] || '').split(', ').forEach(function (bit) {
        var m = /^Q(\d+):([A-Z?-])(ok|x) (\d+)s$/.exec(bit);
        if (m) { var n = +m[1] - 1; if (m[2] === '?') t.ans[n] = -1; else if (m[2] !== '-') t.ans[n] = m[2].charCodeAt(0) - 65; t.time[n] = +m[4]; return; }
        m = /^went back (\d+)x$/.exec(bit); if (m) { t.backs = +m[1]; return; }
        m = /^aid:(.+)$/.exec(bit); if (m) aid = m[1];
      });
      var k = c[2] + (aid ? '|id:' + aid : '|t:' + c[3]);
      (out[k] = out[k] || []).push(t);
    });
    REMOTE.rows = out; REMOTE.cls = cls; REMOTE.und = und; REMOTE.all = every; REMOTE.comic = comic; REMOTE.drawing = drawing; REMOTE.song = song; REMOTE.at = Date.now();
  }
  function loadRemote(force) {
    var u = window.SCORE_READ;
    if (!u || REMOTE.busy || (!force && Date.now() - REMOTE.at < 60000)) return REMOTE.busy || Promise.resolve(false);
    REMOTE.busy = fetch(u + '&t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.text(); })
      .then(function (t) { var before = JSON.stringify(REMOTE.rows); parseRemote(t); return JSON.stringify(REMOTE.rows) !== before; })
      .catch(function () { var first = !REMOTE.at; REMOTE.at = Date.now(); return first; })
      .then(function (changed) { REMOTE.busy = null; return changed; });
    return REMOTE.busy;
  }
  /* After new tries arrive, redraw lists (never in the middle of an activity). */
  function refreshRemote(force) {
    loadRemote(force).then(function (changed) {
      if (!changed) return;
      var p = location.hash.replace(/^#\/?/, '').split('/')[0];
      if (['', 'today', 'homework', 'calendar', 'review', 'subject'].indexOf(p) >= 0 || /\/day\//.test(location.hash)) route();
    });
  }
  function tryHref(week, id, n) { return '#/review/' + week + '/' + id + '/' + n; }
  function niceWhen(s) {
    var m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/.exec(String(s || ''));
    return m ? dayLabel(m[1]) + ', ' + m[2] : String(s || '');
  }
  /* Every finished try of every homework, newest first. */
  function allTries(all, onlyParts) {
    var rows = [], seen = {};
    all.forEach(function (x) {
      if (onlyParts && !dayParts(x.w, x.d).some(function (p) { return onlyParts.indexOf(p) >= 0; })) return;
      if (x.d.kind !== 'homework') return;   /* class-day quizzes show on that class day's page, not here */
      dayHw(x.w, x.d).forEach(function (a) {
        var k = x.w.week + '/' + a.id; if (seen[k]) return; seen[k] = true;
        hwTries(x.w.week, a).forEach(function (t, n) { rows.push({ x: x, a: a, t: t, n: n + 1 }); });
      });
    });
    rows.sort(function (p, q) { return String(p.t.when) < String(q.t.when) ? 1 : -1; });
    return rows;
  }
  function tryRow(r) {
    var wrong = r.t.total - r.t.right;
    return h('a', { class: 'day-row', href: tryHref(r.x.w.week, r.a.id, r.n) },
      dateBadge(r.x.d.date),
      h('span', { class: 'dr-title' },
        h('span', { class: 'dr-kind hw' }, '📋 ' + L('Homework for ', '作业：') + dayLabel(r.x.d.date) + '  ·  ' + L('Try ', '第 ') + r.n + L('', ' 次')),
        h('span', { class: 'dr-name' }, tx(r.a.title)),
        h('span', { class: 'dr-meta' }, chip(r.t.right + ' / ' + r.t.total + (wrong ? '  ·  ' + wrong + ' ' + L('wrong', '错') : '  ·  ' + L('all right', '全对')), wrong ? 'started' : 'done'),
          h('small', { class: 'muted' }, '🕒 ' + niceWhen(r.t.when) + '   ⏱️ ' + fmtTime(r.t.secs)))));
  }
  /* Homework Review: one block per quiz. The latest try on top, then every try's score in order (First try, Second try, ...). */
  var ORD_EN = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  var ORD_ZH = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function tryGroups(rows) {
    var g = {}, order = [];
    rows.forEach(function (r) { var k = r.x.w.week + '/' + r.a.id; if (!g[k]) { g[k] = []; order.push(k); } g[k].push(r); });
    return order.map(function (k) {
      var list = g[k].slice().sort(function (p, q) { return p.n - q.n; }), latest = list[list.length - 1];
      return h('div', { class: 'try-group' }, tryRow(latest),
        list.length > 1 ? h('div', { class: 'try-steps' }, list.map(function (r) {
          var i = r.n - 1, wrong = r.t.total - r.t.right;
          return h('a', { class: 'try-step' + (r === latest ? ' latest' : ''), href: tryHref(r.x.w.week, r.a.id, r.n) },
            h('b', null, (ORD_EN[i] ? L(ORD_EN[i] + ' try', '第' + ORD_ZH[i] + '次') : L('Try ' + r.n, '第 ' + r.n + ' 次')) + ': '),
            h('span', { class: wrong ? 'ts-bad' : 'ts-ok' }, r.t.right + ' / ' + r.t.total),
            h('small', { class: 'muted' }, '  🕒 ' + niceWhen(r.t.when) + '  ⏱️ ' + fmtTime(r.t.secs)),
            r === latest ? h('small', { class: 'ts-latest' }, '  ' + L('latest', '最新')) : null);
        })) : null);
    });
  }
  function renderTryList() {
    S.nav = 'review'; setNav('review'); refreshRemote();
    var body = h('div', null, h('p', { class: 'muted' }, '…'));
    show(h('div', { class: 'page-head' }, h('h1', null, E('📋 Homework Review', '📋 作业讲评')),
      h('p', { class: 'muted' }, E('Every homework you finished, newest first, with the time you finished it and how long it took. Tap one to see every question, your answer and the right answer.',
        '你做完的每份作业，最新的在上面，有完成时间和用时。点一份可以看每道题、你的答案和正确答案。'))), body);
    allDays().then(function (all) {
      var rows = allTries(all);
      clear(body);
      if (!rows.length && window.SCORE_READ && !REMOTE.at) return add(body, h('div', { class: 'card empty' }, E('⏳ Loading your homework…', '⏳ 正在加载你的作业…')));
      if (!rows.length) return add(body, h('div', { class: 'card empty' }, E('No homework finished yet. When you submit a homework quiz, it shows here (on every device).', '还没有做完的作业。提交作业小测后，会出现在这里（每台设备都能看到）。')));
      add(body, h('div', { class: 'card list' }, tryGroups(rows)));
    }).catch(renderError);
  }
  /* One try as a single page: every question, every option, her answer marked right or wrong, the right answer, why. */
  function renderTry(week, aid, n) {
    S.nav = 'results'; setNav('results');
    show(backLink('#/results'), h('p', { class: 'muted' }, '…'));
    loadWeek(week).then(function (w) {
      var a = actById(w, aid);
      if (!a) return renderError();
      var tries = hwTries(week, a), t = tries[n - 1];
      if (!t) return renderError();
      var d = (w.days || []).filter(function (x) { return (x.activities || []).indexOf(aid) >= 0 && x.kind === 'homework'; })[0];
      var wrong = t.total - t.right;
      var items = questionsForAttempt(a, t).map(function (q, i) { return { q: q, pick: t.ans[i] == null ? null : t.ans[i], typed: t.typed && t.typed[i], secs: t.time[i] }; });
      return addRefs(items, w, a).then(function () {
      var nav = function () { return h('div', { class: 'row noprint' },
        n > 1 ? h('a', { class: 'btn ghost', href: tryHref(week, aid, n - 1) }, '‹ ' + L('Try ', '第 ') + (n - 1) + L('', ' 次')) : null,
        n < tries.length ? h('a', { class: 'btn ghost', href: tryHref(week, aid, n + 1) }, L('Try ', '第 ') + (n + 1) + L('', ' 次') + ' ›') : null,
        h('button', { class: 'btn ghost', onclick: function () { window.print(); } }, '🖨️ ' + L('Save as PDF', '存为 PDF')),
        h('a', { class: 'btn', href: '#/w/' + week + '/' + aid }, '🔁 ' + L('Try again', '再做一次'))); };
      show(h('div', { class: 'noprint' }, backLink('#/results')),
        h('div', { class: 'card rv-head' },
          h('div', { class: 'plan-kind' }, E('Homework Review', '作业讲评')),
          h('h1', null, a.dayQuiz ? dayQuizName(a) : tx(a.title)),
          h('div', { class: 'rv-facts' },
            d ? h('span', null, '📅 ' + L('Homework for ', '作业日期：') + dayLabel(d.date)) : null,
            h('span', null, '🕒 ' + L('Finished: ', '完成时间：') + niceWhen(t.when)),
            h('span', null, '⏱️ ' + L('Time taken: ', '用时：') + fmtTime(t.secs)),
            h('span', null, '🔁 ' + L('Try ', '第 ') + n + L(' of ', ' 次，共 ') + tries.length + L('', ' 次'))),
          h('div', { class: 'rv-score' }, h('b', { class: 'bigscore' }, t.right + ' / ' + t.total),
            h('span', null, '✅ ' + t.right + ' ' + L('right', '对') + '   ❌ ' + wrong + ' ' + L('wrong', '错'))),
          nav()),
        answerCards(items),
        h('div', { class: 'rv-foot' }, nav()));
      });
    }).catch(renderError);
  }

  /* =========== SUBJECTS (like a school "course" page): everything for one subject in one place =========== */
  var CODE_PART = null;
  function codePart(code) { return (CODE_PART && CODE_PART[code]) || String(code).replace(/\d.*$/, ''); }
  function dayParts(w, d) {
    var out = [];
    (d.book || []).forEach(function (c) { var p = codePart(c); if (out.indexOf(p) < 0) out.push(p); });
    (d.activities || []).forEach(function (id) { var a = actById(w, id); if (a && a.part && out.indexOf(a.part) < 0) out.push(a.part); });
    return out;
  }
  function actParts(w, a) {
    if (a.part) return [a.part];
    var out = [];
    (w.days || []).forEach(function (d) { if ((d.activities || []).indexOf(a.id) >= 0) dayParts(w, d).forEach(function (p) { if (out.indexOf(p) < 0) out.push(p); }); });
    return out;
  }
  function getSubjects() {
    var book = S.student.mainBook ? loadBook().catch(function () { return null; }) : Promise.resolve(null);
    return book.then(function (b) {
      CODE_PART = {};
      if (b) b.chapters.forEach(function (c) { CODE_PART[c.code] = c.part; });
      if (S.student.subjects && S.student.subjects.length) return { list: S.student.subjects, book: b };
      var icons = ['📘', '📗', '📙', '📕'];
      return { list: ((b && b.parts) || []).map(function (p, i) {
        var t = p.title || {};
        return { id: p.id, icon: icons[i % 4], title: { en: String(t.en || p.id).split(':')[0], zh: String(t.zh || '').split('：')[0] }, parts: [p.id] };
      }), book: b };
    });
  }
  function subjParts(sb) { return sb.parts || [sb.id]; }
  function renderSubjects() {
    S.nav = 'subjects'; setNav('subjects');
    var body = h('div', null, h('p', { class: 'muted' }, '…'));
    show(h('div', { class: 'page-head' }, h('h1', null, E('Subjects', '科目')),
      h('p', { class: 'muted' }, E('Everything for one subject in one place: homework, reviews, classes, Main Book, school homework, practice and files.',
        '一个科目的所有内容都在一起：作业、讲评、课程、主课本、学校作业、练习和资料。'))), body);
    Promise.all([getSubjects(), allDays()]).then(function (res) {
      var subs = res[0].list, all = res[1], today = todayISO();
      clear(body);
      if (!subs.length) return add(body, h('div', { class: 'card' }, L('No subjects yet.', '还没有科目。')));
      add(body, h('div', { class: 'subj-grid' }, subs.map(function (sb) {
        var ps = subjParts(sb), mine = all.filter(function (x) { return dayParts(x.w, x.d).some(function (p) { return ps.indexOf(p) >= 0; }); });
        var todo = mine.filter(function (x) { return x.d.kind === 'homework' && x.s && !x.s.done && activeWork(x.d.date, today); });
        var late = todo.filter(function (x) { return x.d.date < today; }).length;
        var nextUp = mine.filter(function (x) { return x.d.date >= today; })[0];
        var chs = res[0].book ? res[0].book.chapters.filter(function (c) { return ps.indexOf(c.part) >= 0; }).length : 0;
        return h('a', { class: 'subj-card', href: '#/subject/' + sb.id },
          h('div', { class: 'subj-band' }, h('span', { class: 'subj-ico', 'aria-hidden': 'true' }, subjectArt(sb, sb.icon || '📚'))),
          h('div', { class: 'subj-body' },
            h('b', { class: 'subj-title' }, tx(sb.title)),
            h('span', { class: 'small muted' }, todo.length + ' ' + L('homework to do', '份作业待做') + (late ? '  ·  ' + late + ' ' + L('late', '逾期') : '') + '  ·  ' + chs + ' ' + L('chapters', '章')),
            nextUp ? h('span', { class: 'small' }, L('Next: ', '下一个：') + dayLabel(nextUp.d.date) + ' · ' + tx(nextUp.d.title)) : null));
      })));
    }).catch(renderError);
  }
  /* Modules grouped by subject and unit (Lawrence, 17 Dec 2026): on a subject page, every module of that subject,
     under its unit (Main Book part), in date order, with where it stands: done, unfinished, today or coming. */
  function moduleUnits(ps, all, book) {
    var today = todayISO(), groups = {}, order = (book && book.parts ? book.parts.map(function (p) { return p.id; }) : []);
    all.forEach(function (x) {
      (x.d.modules || []).forEach(function (m) {
        var code = String((m.book || [])[0] || '').split(':')[0], part = code ? codePart(code) : '';
        if (!part || ps.indexOf(part) < 0) return;
        if (order.indexOf(part) < 0) order.push(part);
        (groups[part] = groups[part] || []).push({ x: x, m: m });
      });
    });
    var parts = order.filter(function (p) { return groups[p]; });
    if (!parts.length) return null;
    return parts.map(function (p) {
      var pt = book && book.parts ? book.parts.filter(function (q) { return q.id === p; })[0] : null, list = groups[p];
      var done = list.filter(function (o) { var a = actById(o.x.w, o.m.quiz); return a && hwTries(o.x.w.week, a).length; }).length;
      return h('div', { class: 'card mod-unit' },
        h('div', { class: 'mu-head' }, h('b', null, pt ? bi(pt.title) : p), h('span', { class: 'chip' + (done === list.length ? ' done' : '') }, done + ' / ' + list.length + ' ' + L('done', '完成'))),
        h('div', { class: 'list' }, list.map(function (o) {
          var a = actById(o.x.w, o.m.quiz), t = a ? hwTries(o.x.w.week, a) : [], last = t[t.length - 1], d = o.x.d.date;
          var name = { en: String((o.m.subject || {}).en || '').replace(/^[^:]+:\s*/, ''), zh: String((o.m.subject || {}).zh || '').replace(/^[^：]+：\s*/, '') };
          var st = last ? chip('✅ ' + last.right + ' / ' + last.total, 'done')
            : d < today ? (!activeWork(d, today) ? chip(L('Past plan', '过往计划'), 'todo') : chip(L('Unfinished', '没做完'), 'late'))
            : d === today ? chip(L('Today', '今天'), 'started') : chip(L('Coming', '将要做'), 'todo');
          return h('a', { class: 'day-row', href: '#/w/' + o.x.w.week + '/day/' + d },
            dateBadge(d),
            h('span', { class: 'dr-title' },
              h('span', { class: 'dr-kind ' + (o.x.d.kind === 'homework' ? 'hw' : 'cl') }, (o.m.icon || '📘') + ' ' + (o.m.book || []).join(', ')),
              h('span', { class: 'dr-name' }, bi(name)),
              h('span', { class: 'dr-meta' }, st, o.m.min ? h('small', { class: 'muted' }, minsText(o.m.min)) : null)));
        })));
    });
  }
  var SUBJ_TABS = [['overview', '🏠', 'Overview', '概览'], ['homework', '📝', 'Homework', '作业'], ['review', '📋', 'Homework Review', '作业讲评'],
    ['class', '👩‍🏫', 'Classes', '课程'], ['book', '📖', 'Main Book', '主课本'], ['school', '🏫', 'School homework', '学校作业'],
    ['practice', '🎯', 'Practice', '练习'], ['files', '📚', 'Files', '资料']];
  function renderSubject(id, tab) {
    var requestedHash = location.hash;
    S.nav = 'subjects'; setNav('subjects');
    show(backLink('#/subject'), h('p', { class: 'muted' }, '…'));
    Promise.all([getSubjects(), allDays(),
      S.student.schoolHomework ? loadSchool().catch(function () { return null; }) : null,
      getJSON(DATA + 'library.json').catch(function () { return { files: [] }; })]).then(function (res) {
      if (location.hash !== requestedHash) return;
      var sb = res[0].list.filter(function (x) { return x.id === id; })[0];
      if (!sb) return renderError();
      var ps = subjParts(sb), inP = function (p) { return ps.indexOf(p) >= 0; }, book = res[0].book, today = todayISO();
      var days = res[1].filter(function (x) { return dayParts(x.w, x.d).some(inP); });
      var hwDays = days.filter(function (x) { return x.d.kind === 'homework'; }), classDays = days.filter(function (x) { return x.d.kind !== 'homework'; });
      var tries = allTries(res[1], ps);
      var chs = book ? book.chapters.filter(function (c) { return inP(c.part); }) : [];
      var sheets = res[2] ? res[2].sheets.filter(function (x) { return inP(x.part); }) : [];
      var files = (res[3].files || []).filter(function (f) { return inP(f.part); }).sort(function (p, q) { return p.date < q.date ? 1 : -1; });
      var practice = [], seen = {};
      res[1].forEach(function (x) { (x.d.activities || []).forEach(function (aid) {
        var a = actById(x.w, aid); if (!a || a.type === 'hwquiz' || seen[x.w.week + aid]) return;
        if (actParts(x.w, a).some(inP)) { seen[x.w.week + aid] = 1; practice.push({ w: x.w, a: a }); }
      }); });
      var counts = { homework: hwDays.length, review: tries.length, 'class': classDays.length, book: chs.length, school: sheets.length, practice: practice.length, files: files.length + chs.length };
      function subRows(ids) { return SUBJ_TABS.filter(function (t) { return ids.indexOf(t[0]) >= 0 && (t[0] === 'overview' || counts[t[0]]); }).map(function (t) {
        return { href: '#/subject/' + id + '/' + t[0], title: { en: t[2], zh: t[3] }, current: tab === t[0], icon: t[0] === 'practice' ? 'practice' : t[0] === 'book' || t[0] === 'overview' ? 'learn' : 'homework' };
      }); }
      courseMenu('subjects', sb.title, [
        { title: { en: 'Learn', zh: '学习' }, rows: subRows(['overview', 'book', 'class', 'files']), open: true },
        { title: { en: 'Exercises', zh: '练习' }, rows: subRows(['homework', 'review', 'school']) },
        { title: { en: 'Practise and play', zh: '练习和游戏' }, rows: subRows(['practice']) }
      ]);
      var tabs = h('div', { class: 'subj-tabs subject-page-tabs' }, SUBJ_TABS.filter(function (t) { return t[0] === 'overview' || counts[t[0]]; }).map(function (t) {
        return h('a', { class: 'chip' + (tab === t[0] ? ' on' : ''), href: '#/subject/' + id + '/' + t[0] }, t[1] + ' ' + L(t[2], t[3]) + (t[0] !== 'overview' ? ' (' + counts[t[0]] + ')' : ''));
      }));
      function listOrEmpty(arr, fn) { return arr.length ? h('div', { class: 'card list' }, arr.map(fn)) : h('div', { class: 'card empty' }, L('Nothing here yet.', '这里还没有内容。')); }
      function chapterList() {
        return listOrEmpty(chs, function (c) {
          var soon = !c.slides || !c.slides.length;
          return h(soon ? 'div' : 'a', { class: 'list-link' + (soon ? ' muted' : ''), href: soon ? null : '#/book/' + c.code },
            h('span', null, '📖 ' + c.code + '  ' + tx(c.title)), h('span', { class: 'small' }, soon ? L('Coming soon', '即将推出') : chPages(c) + ' · ' + minsText(readMins(c.slides.length)) + ' →'));
        });
      }
      var out = [];
      if (tab === 'overview') {
        var todo = hwDays.filter(function (x) { return x.s && !x.s.done && activeWork(x.d.date, today); });
        var nextClass = classDays.filter(function (x) { return x.d.date >= today; })[0];
        out.push(h('h2', { class: 'sec' }, E('To do', '待做')),
          todo.length ? h('div', { class: 'card list' }, todo.slice(0, 5).map(dayRow)) : h('div', { class: 'card empty-today' }, E('No current homework for this subject. 🎉', '这个科目现在没有作业。🎉')));
        if (nextClass) out.push(h('h2', { class: 'sec' }, E('Next class', '下一节课')), h('div', { class: 'card list' }, dayRow(nextClass)));
        if (tries.length) out.push(h('h2', { class: 'sec' }, E('Latest homework review', '最新的作业讲评')), h('div', { class: 'card list' }, tryGroups(tries).slice(0, 3)));
        var mu = moduleUnits(ps, res[1], book);
        if (mu) out.push(h('h2', { class: 'sec' }, E('Modules by unit', '按单元排列的模块')), mu);
        out.push(h('details', { class: 'card fold-week' }, h('summary', null, E('More for this subject', '这个科目的更多内容')), h('div', { class: 'tiles' }, SUBJ_TABS.slice(1).filter(function (t) { return counts[t[0]]; }).map(function (t) {
          return h('a', { class: 'tile', href: '#/subject/' + id + '/' + t[0] }, h('span', { class: 'ico' }, t[1]), h('span', null, L(t[2], t[3])), h('span', { class: 'sub' }, String(counts[t[0]])));
        }))));
      } else if (tab === 'homework') out.push(dayListByWeek(hwDays));
      else if (tab === 'class') out.push(dayListByWeek(classDays));
      else if (tab === 'review') out.push(tries.length ? h('div', { class: 'card list' }, tryGroups(tries)) : listOrEmpty(tries, tryRow));
      else if (tab === 'book') out.push(chapterList());
      else if (tab === 'school') out.push(listOrEmpty(sheets, function (x) {
        var dn = sheetDone(x.id);
        return h('a', { class: 'list-link', href: '#/school/' + x.id },
          h('span', null, (x.icon || '📄') + ' ' + tx(x.title), h('div', { class: 'small muted' }, tx(x.subject) + ' · ' + x.items.length + ' ' + L('questions', '题'))),
          h('span', { class: 'small' }, dn ? '✅ ' + L('Done', '完成') : '⏳ ' + L('To do', '待完成')));
      }));
      else if (tab === 'practice') out.push(practice.length ? h('div', { class: 'tiles' }, practice.map(function (p) { return actTile(p.w, p.a.id); })) : listOrEmpty([], null));
      else if (tab === 'files') {
        out.push(h('h2', { class: 'sec' }, E('Files', '文件')), listOrEmpty(files, function (f) {
          return h('a', { class: 'list-link', href: '../' + f.file, target: '_blank', rel: 'noopener' },
            h('span', null, '📄 ' + tx(f.title), h('div', { class: 'small muted' }, dayLabel(f.date) + (f.size ? '  ·  ' + f.size : ''))), h('span', { class: 'small' }, '⬇️ ' + L('Open', '打开')));
        }));
        if (chs.length) out.push(h('h2', { class: 'sec' }, E('Main Book chapters to print or save as PDF', '主课本各章（打印或存为 PDF）')), listOrEmpty(chs.filter(function (c) { return c.slides && c.slides.length; }), function (c) {
          return h('a', { class: 'list-link', href: 'print.html?book=' + c.code, target: '_blank', rel: 'noopener' }, h('span', null, '📖 ' + c.code + '  ' + tx(c.title)), h('span', { class: 'small' }, '🖨️ ' + L('Open', '打开')));
        }));
      }
      show(backLink('#/subject'),
        h('div', { class: 'subj-head' }, h('span', { class: 'subj-ico', 'aria-hidden': 'true' }, subjectArt(sb, sb.icon || '📚')), h('div', null, h('h1', null, tx(sb.title)),
          h('p', { class: 'muted small' }, (book ? (book.parts || []).filter(function (p) { return inP(p.id); }).map(function (p) { return tx(p.title); }).join('  ·  ') : '')))),
        tabs, out);
    }).catch(renderError);
  }

  /* Helpers shared with add-on files such as comic.js (9 Dec 2026). */
  window.TUT = {
    S: S, h: h, add: add, clear: clear, L: L, E: E, show: show, dayLabel: dayLabel, backLink: backLink, key: key,
    loadRemote: loadRemote, remote: function () { return REMOTE; },
    queue: function (r) {   /* one sheet row that is not a score */
      var q = lsGet(QKEY, []);
      q.push({ id: r.id, time: localTime(), student: S.who === 'roy' ? TEACHER_NAME + ' (on ' + S.student.name + "'s page)" : S.student.name,
        week: r.week, activity: r.activity, score: '', total: '', seconds: '', missed: r.missed });
      lsSet(QKEY, q);
      var ok = lsGet(QKEY, []).some(function (x) { return x.id === r.id; });   /* false when the device storage is full */
      flush();
      return ok;
    }
  };

  /* ---------------- start ---------------- */
  getJSON(DATA + 'student.json').then(function (st) {
    S.student = st;
    S.lang = 'both';
    try { if (localStorage.getItem(ZH_KEY) === 'en') S.lang = 'en'; } catch (e) {}
    document.title = 'Hi ' + st.name + '!';
    if (st.accent) document.documentElement.style.setProperty('--accent', st.accent);
    if (st.accentSoft) document.documentElement.style.setProperty('--accent-soft', st.accentSoft);
    if (window.TEACHER_MODE) return renderTeacher();
    if (window.PRINT_MODE) return renderPrint();
    S.who = lsGet(WHO_KEY, null);
    frame();
    window.addEventListener('hashchange', function () { S.relang = null; route(); });
    route();
    flush();
    refreshRemote(true);
    if (window.TutDraw) setTimeout(window.TutDraw.sync, 4000);   /* back up drawings on this device to the sheet */
  }).catch(function () {
    document.body.appendChild(h('div', { class: 'wrap empty' }, 'Sorry, this page could not load. Check your internet and try again.'));
  });
})();
