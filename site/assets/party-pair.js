/* A two-device round. Only the host has the private key. The existing
   drawing queue carries one encrypted JPEG record, never a viewable photo. */
(function () {
  'use strict';
  var KEY = 'tut_daisy_party_pair_v1', RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
  var T = function () { return window.TUT; };
  var h = function () { return T().h.apply(null, arguments); };
  var E = function (a,b) { return T().E(a,b); };
  var L = function (a,b) { return T().L(a,b); };
  var teacher = function () { return T().S.who === 'roy'; };
  function pack(data) {
    var a = new Uint8Array(data), out = '';
    for (var i = 0; i < a.length; i += 4096) out += String.fromCharCode.apply(null, a.subarray(i, i + 4096));
    return btoa(out).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unpack(s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
  function get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } }
  function put(o) { localStorage.setItem(KEY, JSON.stringify(o)); }
  function ttl(r) { return r && Date.now() < r.exp; }
  function board() { return '#/party/judge'; }
  function home() { return h('a', { class: 'back', href: '#/party/draw' }, E('← Drawing Contest', '← 画画比赛')); }
  function info(en, zh) { T().show(home(), h('p', { class: 'card' }, E(en,zh))); }
  var starting = false;
  async function start(p, tw, mins, data) {
    if (!teacher() || !data.prompts[p] || starting) return;
    var old = get();
    if (ttl(old) && !old.scored && !confirm(L('Start a new round instead of the current round?', '要开始新一轮并替换当前这一轮吗？'))) return;
    starting = true;
    try {
      var keys = await crypto.subtle.generateKey({ name:'RSA-OAEP', modulusLength:2048, publicExponent:new Uint8Array([1,0,1]), hash:'SHA-256' }, true, ['encrypt','decrypt']);
      var r = { id: pack(crypto.getRandomValues(new Uint8Array(16))), p: p, tw: tw, mins: mins, exp: Date.now() + 4 * 60 * 60 * 1000,
        pub: pack(await crypto.subtle.exportKey('spki', keys.publicKey)), priv: pack(await crypto.subtle.exportKey('pkcs8', keys.privateKey)) };
      if (!teacher() || location.hash !== '#/party/draw') return;
      put(r); location.hash = board();
    } catch (_) { alert(L('Could not create a round here. Use Compare saved drawings instead.', '无法创建比赛。请改用「比较已保存的画作」。')); }
    finally { starting = false; }
  }
  function invite(r) {
    var url = new URL(location.href);
    url.search = '';
    url.hash = '#/party/pair/' + [r.id,r.p,r.tw,r.mins,r.exp,r.pub].join('/');
    return url.href;
  }
  function prompt(r, data) {
    var p = data.prompts[r.p], tw = data.twists[r.tw];
    return h('div', { class:'card' }, h('h2', null, p.icon + ' ', E(p.en,p.zh)),
      tw && r.tw > 0 ? h('p', null, E(tw.en,tw.zh)) : null,
      h('p', { class:'muted' }, E('Agree when to start. Suggested drawing time: ' + r.mins + ' min.', '约好开始时间。建议画 ' + r.mins + ' 分钟。')));
  }
  function fit(canvas) {
    var c = document.createElement('canvas');
    for (var w = 800; w >= 200; w -= 80) {
      c.width = w; c.height = w * 3 / 4;
      c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
      var s = c.toDataURL('image/jpeg', w > 480 ? .82 : .68);
      if (s.length < 14500) return s;
    }
    return null;
  }
  function asData(bytes) {
    return 'data:image/jpeg;base64,' + pack(bytes).replace(/-/g,'+').replace(/_/g,'/');
  }
  async function seal(r, drawing) {
    var iv = crypto.getRandomValues(new Uint8Array(12)), key = await crypto.subtle.generateKey({name:'AES-GCM',length:256}, true, ['encrypt']);
    var ad = new TextEncoder().encode(r.id);
    var pub = await crypto.subtle.importKey('spki',unpack(r.pub),RSA,false,['encrypt']);
    var bits = await crypto.subtle.exportKey('raw',key);
    var ct = await crypto.subtle.encrypt({name:'AES-GCM',iv:iv,additionalData:ad},key,unpack(drawing.split(',')[1]));
    var wrapped = await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,bits);
    return ['PAIR1',r.id,pack(iv),pack(wrapped),pack(ct)].join('|');
  }
  async function unseal(r, row) {
    var items = row.split('|');
    if (items.length !== 5 || items[0] !== 'PAIR1' || items[1] !== r.id || row.length > 17000) return null;
    var priv = await crypto.subtle.importKey('pkcs8',unpack(r.priv),RSA,false,['decrypt']);
    var bits = await crypto.subtle.decrypt({name:'RSA-OAEP'},priv,unpack(items[3]));
    var key = await crypto.subtle.importKey('raw',bits,'AES-GCM',false,['decrypt']);
    var bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(items[2]),additionalData:new TextEncoder().encode(r.id)},key,unpack(items[4]));
    var a = new Uint8Array(bytes);
    if (a[0] !== 255 || a[1] !== 216) return null;
    return asData(bytes);
  }
  function join(parts, data, pad) {
    var r = { id:parts[2], p:Number(parts[3]), tw:Number(parts[4]), mins:Number(parts[5]), exp:Number(parts[6]), pub:parts[7] };
    if (teacher()) return info('This is the iPad link. Use Open judging on your Mac.', '这是 iPad 链接。请在电脑上打开评审。');
    if (!ttl(r) || !/^[A-Za-z0-9_-]{22}$/.test(r.id || '') || !/^[A-Za-z0-9_-]{390,400}$/.test(r.pub || '') || !data.prompts[r.p] || ![1,2,3,5].includes(r.mins))
      return info('This drawing link has expired or is incomplete. Ask Roy for a new link.', '画画链接已过期或不完整。请向 Roy 要新链接。');
    var box = pad(T().S.student.name, 0), status = h('p', {role:'status'}), pending = null;
    var send = h('button', { class:'btn big', onclick:async function () {
      if (box.empty() || send.disabled) { status.textContent = L('Draw something first.', '请先画点东西。'); return; }
      send.disabled = true;
      try {
        if (!ttl(r)) throw Error();
        var pic = fit(box.cv); if (!pic) throw Error();
        pending = await seal(r,pic);
        var id = 'pair-' + r.id + '-' + pack(crypto.getRandomValues(new Uint8Array(9)));
        if (!T().queue({id:id,week:'drawing',activity:'Paired drawing',missed:pending})) throw Error();
        status.textContent = L('Saved for Roy. Keep this tab open until he sees it.', '已保存给 Roy。请保持页面打开，直到他看到画作。');
        send.textContent = L('Save and send again', '再次保存并发送');
      } catch (_) { status.textContent = L('Could not send. Try again, or use Save drawing (PNG).', '无法发送。请重试，或点「保存画作（PNG）」。'); }
      finally { send.disabled = false; }
    } }, E('Save for judging', '保存供评审'));
    T().show(home(), h('h1', null, E('Your drawing', '你的画作')), prompt(r,data), box.el, h('p',{class:'center'},send), status);
  }
  function judge(data, pad, voting) {
    var r = teacher() ? get() : null;
    if (!ttl(r) || !data.prompts[r.p]) return info('No active round in this teacher browser.', '此老师浏览器没有进行中的比赛。');
    if (r.scored) return info('This round has already been scored. Start a new round in Drawing Contest.', '这一轮已计分。请在画画比赛中开始新的一轮。');
    var own = pad('Roy', 1), previews = h('div', {class:'pt-pads view'}), status = h('p', {role:'status'}),
      link = h('input',{type:'url',readonly:true,value:invite(r),'aria-label':'Daisy’s iPad link',class:'pt-invite'}), loading = false;
    var go = h('button', {class:'btn big',disabled:true,onclick:function () {
      var now = get();
      if (!teacher() || !ttl(now) || now.scored || now.id !== r.id || !now.daisy || !now.roy) return;
      clearInterval(timer);
      voting([now.daisy, now.roy], data.prompts[now.p], function () {
        var saved = get();
        if (!teacher() || !saved || saved.id !== r.id || saved.scored) return false;
        try { saved.scored = true; put(saved); return true; } catch (_) { return false; }
      });
    }}, E('Judge this round', '开始评审'));
    function refresh() {
      T().clear(previews);
      [ ['Daisy',r.daisy],['Roy',r.roy] ].forEach(function (v,i) {
        T().add(previews,h('figure',{class:'pt-pad p'+i}, h('div',{class:'pt-pad-name'},v[0]),
          v[1] ? h('img',{src:v[1],alt:v[0]+' drawing'}) : h('p',{class:'muted'},E('Waiting for drawing…','等待画作…'))));
      });
      go.disabled = !(r.daisy && r.roy);
    }
    var flag = true;
    async function check() {
      if (!flag || loading || !teacher() || location.hash !== board()) return;
      loading = true;
      try {
        await T().loadRemote(true);
        var rows = (T().remote().drawing || []).filter(function (x) { return x.data.indexOf('PAIR1|'+r.id+'|')===0; });
        var next = rows.length ? rows[rows.length-1].data : '';
        if (next && next !== r.received) {
          var pic = await unseal(r,next);
          if (!flag || !teacher() || !pic || !get() || get().id !== r.id) return;
          r.daisy=pic; r.received=next; put(r); refresh();
        }
        if (flag && !r.daisy) status.textContent=L('Waiting for Daisy. Delivery can take a moment.', '正在等待 Daisy。传送可能需要一点时间。');
        else if (flag) status.textContent=L('Daisy’s drawing has arrived.', '已收到 Daisy 的画。');
      } catch (_) { if (flag) status.textContent = L('Could not read the drawing yet. Try Check again.', '暂时无法读取画作。请点「再检查」。'); }
      finally { loading = false; }
    }
    T().show(home(), h('h1',null,E('iPad + Mac judging','iPad + Mac 评审')), prompt(r,data),
      h('div',{class:'card'}, h('p',null,E('Share this round link with Daisy. She opens it on her iPad while signed in and taps Save for judging.', '把比赛链接发给 Daisy。她在 iPad 上登录后打开链接，并点「保存供评审」。')),
        link, h('button',{class:'btn ghost',onclick:async function () { link.select(); try { await navigator.clipboard.writeText(link.value); status.textContent=L('Link copied.','已复制链接。'); } catch (_) {} }},E('Copy iPad link','复制 iPad 链接'))),
      own.el,
      h('button',{class:'btn',onclick:function () {
        if (!teacher() || own.empty()) { status.textContent = L('Draw something first.', '请先画点东西。'); return; }
        try { r.roy = own.cv.toDataURL('image/jpeg',.9); put(r); refresh(); status.textContent=L('Roy’s drawing is saved.','Roy 的画已保存。'); }
        catch (_) { status.textContent=L('Save a PNG instead; device storage is full.','设备空间不足，请改存 PNG。'); }
      }},E('Save Roy’s drawing','保存 Roy 的画')),
      status, h('h2',null,E('Saved drawings','已保存的画作')), previews,
      h('p',{class:'pt-chips'},h('button',{class:'btn ghost',onclick:check},E('Check for Daisy’s drawing','查看 Daisy 的画')),go));
    refresh();
    var timer=setInterval(check,12000);
    T().S.cleanup=function(){flag=false;clearInterval(timer);};
    check();
  }
  window.PartyPair = { start:start, active:function(){return ttl(get()) && !get().scored;},
    open:function(parts,data,pad,voting){ if(parts[1]==='pair') join(parts,data,pad); else judge(data,pad,voting); } };
})();
