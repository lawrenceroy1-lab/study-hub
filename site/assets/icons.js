/* 3D icons (11 Dec 2026): swaps the emoji at the start of menu items, tiles, titles and buttons
   for polished 3D pictures (Microsoft Fluent Emoji 3D, MIT licence) so the site looks the same
   and pretty on every device. Text stays as it is for reading aloud (alt = the emoji). */
(function () {
  var M = {"👩":"1f469","🤿":"1f93f","✖️":"2716-fe0f","✖":"2716-fe0f","🧽":"1f9fd","✌":"270c-fe0f","✌️":"270c-fe0f","🌬️":"1f32c-fe0f","🌬":"1f32c-fe0f","🔲":"1f532","😺":"1f63a","🚝":"1f69d","💥":"1f4a5","🖼":"1f5bc-fe0f","🖼️":"1f5bc-fe0f","😄":"1f604","💾":"1f4be","🔡":"1f521","👣":"1f463","🦒":"1f992","🙋‍♀":"1f64b-200d-2640-fe0f","🙋‍♀️":"1f64b-200d-2640-fe0f","👧":"1f467","🔤":"1f524","🚆":"1f686","🏞":"1f3de-fe0f","🏞️":"1f3de-fe0f","💯":"1f4af","⚫":"26ab","🎤":"1f3a4","🌊":"1f30a","💭":"1f4ad","🧑":"1f9d1","🤝":"1f91d","🟦":"1f7e6","🛏️":"1f6cf-fe0f","🛏":"1f6cf-fe0f","🫨":"1fae8","✏":"270f-fe0f","✏️":"270f-fe0f","🟡":"1f7e1","⛈️":"26c8-fe0f","⛈":"26c8-fe0f","🎯":"1f3af","👍":"1f44d","📜":"1f4dc","🥞":"1f95e","🎎":"1f38e","💇":"1f487","🎵":"1f3b5","🏯":"1f3ef","⛏":"26cf-fe0f","⛏️":"26cf-fe0f","🔆":"1f506","▶️":"25b6-fe0f","▶":"25b6-fe0f","⚡":"26a1","🏠":"1f3e0","👋":"1f44b","🗿":"1f5ff","💨":"1f4a8","🧠":"1f9e0","🗜":"1f5dc-fe0f","🗜️":"1f5dc-fe0f","🤗":"1f917","🌱":"1f331","🔄":"1f504","🧮":"1f9ee","🌿":"1f33f","🫧":"1fae7","🧥":"1f9e5","📖":"1f4d6","📨":"1f4e8","✅":"2705","2️⃣":"0032-fe0f-20e3","🌾":"1f33e","🧳":"1f9f3","🤔":"1f914","👉":"1f449","🐠":"1f420","🌨":"1f328-fe0f","🌨️":"1f328-fe0f","🍬":"1f36c","🟩":"1f7e9","👩‍🌾":"1f469-200d-1f33e","🌞":"1f31e","💻":"1f4bb","📷":"1f4f7","🎧":"1f3a7","😎":"1f60e","🎮":"1f3ae","🪸":"1fab8","⏰":"23f0","🌸":"1f338","🔍":"1f50d","💀":"1f480","🌲":"1f332","☀":"2600-fe0f","☀️":"2600-fe0f","💡":"1f4a1","📉":"1f4c9","👩‍👧‍👦":"1f469-200d-1f467-200d-1f466","📱":"1f4f1","🐦":"1f426","🍨":"1f368","📌":"1f4cc","😴":"1f634","🦣":"1f9a3","🐘":"1f418","🏖️":"1f3d6-fe0f","🏖":"1f3d6-fe0f","👨":"1f468","🪣":"1faa3","➖":"2796","🌏":"1f30f","🪨":"1faa8","🃏":"1f0cf","👨‍👩‍👧‍👦":"1f468-200d-1f469-200d-1f467-200d-1f466","🕳":"1f573-fe0f","🕳️":"1f573-fe0f","🐚":"1f41a","👂":"1f442","🚧":"1f6a7","🌦️":"1f326-fe0f","🌦":"1f326-fe0f","🌶":"1f336-fe0f","🌶️":"1f336-fe0f","🌈":"1f308","🛣":"1f6e3-fe0f","🛣️":"1f6e3-fe0f","🐢":"1f422","🧍":"1f9cd","📺":"1f4fa","⌨️":"2328-fe0f","⌨":"2328-fe0f","🧑‍🔬":"1f9d1-200d-1f52c","🌳":"1f333","🔊":"1f50a","🧑‍🤝‍🧑":"1f9d1-200d-1f91d-200d-1f9d1","💰":"1f4b0","🧋":"1f9cb","👨‍👩‍👧":"1f468-200d-1f469-200d-1f467","🎁":"1f381","😊":"1f60a","🛠️":"1f6e0-fe0f","🛠":"1f6e0-fe0f","📒":"1f4d2","🚌":"1f68c","📤":"1f4e4","👤":"1f464","🥚":"1f95a","🏙️":"1f3d9-fe0f","🏙":"1f3d9-fe0f","🍃":"1f343","🌧":"1f327-fe0f","🌧️":"1f327-fe0f","📄":"1f4c4","🏷️":"1f3f7-fe0f","🏷":"1f3f7-fe0f","💼":"1f4bc","📏":"1f4cf","🏢":"1f3e2","🔑":"1f511","🐼":"1f43c","🙋":"1f64b","➗":"2797","🔎":"1f50e","📈":"1f4c8","🎒":"1f392","🌉":"1f309","🥤":"1f964","📅":"1f4c5","📡":"1f4e1","🧺":"1f9fa","🍕":"1f355","🍂":"1f342","🗾":"1f5fe","📣":"1f4e3","⏸":"23f8-fe0f","⭐":"2b50","✋":"270b","🗂️":"1f5c2-fe0f","🗂":"1f5c2-fe0f","🛍️":"1f6cd-fe0f","🛍":"1f6cd-fe0f","🌫️":"1f32b-fe0f","🌫":"1f32b-fe0f","⛑":"26d1-fe0f","⛑️":"26d1-fe0f","🔺":"1f53a","✂":"2702-fe0f","✂️":"2702-fe0f","🏜️":"1f3dc-fe0f","🏜":"1f3dc-fe0f","🌓":"1f313","🔭":"1f52d","⏱":"23f1-fe0f","⏱️":"23f1-fe0f","💛":"1f49b","🔣":"1f523","🏪":"1f3ea","🧃":"1f9c3","🐟":"1f41f","😍":"1f60d","🙈":"1f648","😢":"1f622","🙏":"1f64f","📘":"1f4d8","➡":"27a1-fe0f","➡️":"27a1-fe0f","📐":"1f4d0","🥵":"1f975","🍚":"1f35a","🍦":"1f366","🌀":"1f300","👩‍👧":"1f469-200d-1f467","🌐":"1f310","⚓":"2693","🔬":"1f52c","🥾":"1f97e","🏛️":"1f3db-fe0f","🏛":"1f3db-fe0f","🎹":"1f3b9","🏅":"1f3c5","🐷":"1f437","💬":"1f4ac","🛤️":"1f6e4-fe0f","🛤":"1f6e4-fe0f","🌡":"1f321-fe0f","🌡️":"1f321-fe0f","🎲":"1f3b2","📊":"1f4ca","🌴":"1f334","⚠":"26a0-fe0f","⚠️":"26a0-fe0f","🪞":"1fa9e","📋":"1f4cb","✍️":"270d-fe0f","✍":"270d-fe0f","🔥":"1f525","🦷":"1f9b7","🛑":"1f6d1","📝":"1f4dd","🌟":"1f31f","🌅":"1f305","👎":"1f44e","🟫":"1f7eb","🚩":"1f6a9","🗒️":"1f5d2-fe0f","🗒":"1f5d2-fe0f","🌥️":"1f325-fe0f","🌥":"1f325-fe0f","💧":"1f4a7","⬛":"2b1b","☕":"2615","🛕":"1f6d5","🛵":"1f6f5","🏥":"1f3e5","🔁":"1f501","🥭":"1f96d","🚦":"1f6a6","🍜":"1f35c","〰":"3030-fe0f","〰️":"3030-fe0f","👨‍🍳":"1f468-200d-1f373","🔷":"1f537","🏆":"1f3c6","📑":"1f4d1","✨":"2728","🗑":"1f5d1-fe0f","🗑️":"1f5d1-fe0f","➕":"2795","♻":"267b-fe0f","♻️":"267b-fe0f","🐱":"1f431","🚲":"1f6b2","🌋":"1f30b","📕":"1f4d5","☄":"2604-fe0f","☄️":"2604-fe0f","🫙":"1fad9","⏪":"23ea","🧒":"1f9d2","👦":"1f466","🧲":"1f9f2","🚢":"1f6a2","◀":"25c0-fe0f","🎈":"1f388","❤":"2764-fe0f","❤️":"2764-fe0f","⚖️":"2696-fe0f","⚖":"2696-fe0f","❄":"2744-fe0f","❄️":"2744-fe0f","🩺":"1fa7a","🐍":"1f40d","⏹":"23f9-fe0f","🏃":"1f3c3","💫":"1f4ab","✈":"2708-fe0f","✈️":"2708-fe0f","🗓️":"1f5d3-fe0f","🗓":"1f5d3-fe0f","☠":"2620-fe0f","☠️":"2620-fe0f","🗺":"1f5fa-fe0f","🗺️":"1f5fa-fe0f","📗":"1f4d7","🧾":"1f9fe","📚":"1f4da","🛢️":"1f6e2-fe0f","🛢":"1f6e2-fe0f","🎉":"1f389","🪜":"1fa9c","🐶":"1f436","👩‍🏫":"1f469-200d-1f3eb","🚗":"1f697","🌍":"1f30d","🚀":"1f680","🦠":"1f9a0","🥳":"1f973","🧊":"1f9ca","🖍️":"1f58d-fe0f","🖍":"1f58d-fe0f","🧹":"1f9f9","💦":"1f4a6","🎬":"1f3ac","👀":"1f440","💎":"1f48e","🏨":"1f3e8","⛰️":"26f0-fe0f","⛰":"26f0-fe0f","🛂":"1f6c2","🪄":"1fa84","📙":"1f4d9","🧪":"1f9ea","🏁":"1f3c1","🦕":"1f995","🎨":"1f3a8","⚪":"26aa","😷":"1f637","🧭":"1f9ed","❓":"2753","🚄":"1f684","☁️":"2601-fe0f","☁":"2601-fe0f","✔":"2714-fe0f","😮":"1f62e","📦":"1f4e6","🔗":"1f517","🕒":"1f552","⬜":"2b1c","🌕":"1f315","🧩":"1f9e9","🤲":"1f932","🇰🇭":"1f1f0-1f1ed","🗳":"1f5f3-fe0f","🗳️":"1f5f3-fe0f","🎓":"1f393","♀":"2640-fe0f","♀️":"2640-fe0f","🟠":"1f7e0","❌":"274c","🔢":"1f522","🌙":"1f319","🖨️":"1f5a8-fe0f","🖨":"1f5a8-fe0f","🏝️":"1f3dd-fe0f","🏝":"1f3dd-fe0f","🇱🇦":"1f1f1-1f1e6","😀":"1f600","🌗":"1f317","👐":"1f450","🏡":"1f3e1","🏚️":"1f3da-fe0f","🏚":"1f3da-fe0f","🚪":"1f6aa","👑":"1f451","📽️":"1f4fd-fe0f","📽":"1f4fd-fe0f","🌒":"1f312","🍽":"1f37d-fe0f","🍽️":"1f37d-fe0f","👥":"1f465","🤖":"1f916","😂":"1f602","📥":"1f4e5","🍳":"1f373","⛅":"26c5","🏮":"1f3ee","👯":"1f46f","🔀":"1f500","📍":"1f4cd","🛟":"1f6df","⭕":"2b55","🏭":"1f3ed","🦴":"1f9b4","🏫":"1f3eb","🧂":"1f9c2","👨‍🏫":"1f468-200d-1f3eb","🪐":"1fa90","🎫":"1f3ab","⚗️":"2697-fe0f","⚗":"2697-fe0f","🔒":"1f512","🙃":"1f643","💪":"1f4aa","⏳":"23f3","😅":"1f605","🔨":"1f528"};
  var KEYS = Object.keys(M).sort(function (a, b) { return b.length - a.length; });
  var BASE = '../assets/img/fx/';
  var SEL = '.ni, .ico, .mp-ico, .subj-ico, .who-ico, .brand, h1, h2, h3, .sec, .step-t, .step-link, .btn, .list-link, .tile, .today-row b, .nav-group, .chip, .pill, .tag, .card > b, .card > strong, summary';
  var SKIP = '.answers, input, textarea, select, .numstrip, .jb-tile, .mtile, .flash .front';
  function lead(s) {
    var t = s.replace(/^\s+/, '');
    for (var i = 0; i < KEYS.length; i++) if (t.indexOf(KEYS[i]) === 0) return KEYS[i];
    return null;
  }
  function firstText(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), n;
    while ((n = w.nextNode())) { if (n.nodeValue.replace(/\s/g, '')) return n; }
    return null;
  }
  function mk(e) {
    var img = document.createElement('img');
    img.className = 'fx'; img.alt = e; img.src = BASE + M[e] + '.webp'; img.decoding = 'async'; img.draggable = false;
    img.onerror = function () { img.replaceWith(document.createTextNode(e)); };
    return img;
  }
  /* Big page titles: every emoji, also at the end ("Hi Daisy 👋"). */
  function fixAll(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (t) {
      var s = t.nodeValue, out = [], buf = '', i = 0, hit = false;
      while (i < s.length) {
        var e = null;
        for (var k = 0; k < KEYS.length; k++) if (s.substr(i, KEYS[k].length) === KEYS[k]) { e = KEYS[k]; break; }
        if (e) { if (buf) out.push(document.createTextNode(buf)); buf = ''; out.push(mk(e)); i += e.length; hit = true; }
        else { buf += s[i]; i++; }
      }
      if (!hit) return;
      if (buf) out.push(document.createTextNode(buf));
      out.forEach(function (x) { t.parentNode.insertBefore(x, t); });
      t.parentNode.removeChild(t);
    });
  }
  function fix(el) {
    if (el.__fx) return; el.__fx = 1;
    if (el.tagName === 'H1' && !(el.closest && el.closest(SKIP))) return fixAll(el);
    if (el.closest && el.closest(SKIP)) return;
    var n = firstText(el); if (!n || (n.parentNode && n.parentNode.classList && n.parentNode.classList.contains('fx-done'))) return;
    var e = lead(n.nodeValue); if (!e) return;
    var i = n.nodeValue.indexOf(e);
    var img = mk(e);
    var after = n.nodeValue.slice(i + e.length);
    n.nodeValue = n.nodeValue.slice(0, i);
    n.parentNode.insertBefore(img, n.nextSibling);
    if (after) img.parentNode.insertBefore(document.createTextNode(after), img.nextSibling);
  }
  var queued = false;
  function run() { queued = false; var els = document.querySelectorAll(SEL); for (var i = 0; i < els.length; i++) fix(els[i]); }
  function later() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(run); } }
  if (!document.documentElement.className.match(/\bt-/)) return;
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
  later();
})();
