(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function txt(tag, cls, t) { var e = el(tag, cls); e.textContent = t; return e; }
var uid = function () { return Math.random().toString(36).slice(2, 10); };

/* ================= storage ================= */
var store = window.nativeStore || {
  load: function () { try { return JSON.parse(localStorage.getItem('pagebook-v1')); } catch (e) { return null; } },
  save: function (d) { try { localStorage.setItem('pagebook-v1', JSON.stringify(d)); } catch (e) {} }
};
var S = null;
var saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(function () { store.save(S); }, 200); }
window.addEventListener('beforeunload', function () { if (S) store.save(S); });
function P(id) { return S.pages[id]; }
function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 1800); }

/* ================= model ================= */
function bk(type, html, x) { var b = { id: uid(), type: type, html: html || '', ind: 0 }; if (x) for (var k in x) b[k] = x[k]; return b; }
function mk(parent, over) {
  var p = { id: uid(), parent: parent || null, title: '', icon: '', cover: '', type: 'page', blocks: [bk('p')], kids: [], ts: Date.now() };
  if (over) for (var k in over) p[k] = over[k];
  S.pages[p.id] = p;
  if (parent) P(parent).kids.push(p.id); else S.roots.push(p.id);
  return p;
}
function dbDefaults(view) {
  var st = { id: uid(), name: '상태', type: 'select', options: [{ n: '할 일', c: 'gray' }, { n: '진행 중', c: 'blue' }, { n: '완료', c: 'green' }] };
  return { type: 'db', view: view || 'table', props: [st, { id: uid(), name: '마감일', type: 'date' }], groupBy: st.id, blocks: [] };
}
function seed() {
  S = { pages: {}, roots: [], openId: null, theme: 'system', accent: '#2383e2', expanded: {}, size: 'm' };
  var home = mk(null, { title: '시작하기', icon: '👋', cover: 'g1' });
  var tasks = mk(home.id, Object.assign({ title: '할 일 관리', icon: '✅' }, dbDefaults('board')));
  var stId = tasks.props[0].id, dtId = tasks.props[1].id;
  [['블록 편집 써보기', '완료'], ['하위 페이지 만들기', '진행 중'], ['보드에서 카드 끌어보기', '할 일'], ['테마 바꿔보기', '할 일']].forEach(function (r, i) {
    var v = {}; v[stId] = r[1]; if (i < 2) v[dtId] = '2026-12-0' + (i + 3);
    mk(tasks.id, { title: r[0], vals: v });
  });
  var ideas = mk(home.id, { title: '아이디어 노트', icon: '💡' });
  ideas.blocks = [bk('p', '여기도 하위 페이지를 계속 만들 수 있어요. 사이드바의 ＋ 버튼이나 <code>/</code> 메뉴의 "하위 페이지"를 써보세요.')];
  var sub = mk(ideas.id, { title: '더 깊은 페이지', icon: '📄' });
  sub.blocks = [bk('p', '페이지 안의 페이지 안의 페이지.')];
  ideas.blocks.push(bk('page', '', { ref: sub.id }), bk('p', ''));
  home.blocks = [
    bk('p', 'Notion처럼 쓰는 <b>로컬 노트 앱</b>입니다. 모든 데이터는 이 컴퓨터에만 저장됩니다.'),
    bk('callout', '왼쪽 사이드바에서 페이지를 만들고, 페이지 안에 하위 페이지를 계속 만들 수 있어요.', { icon: '💡' }),
    bk('h2', '블록 편집'),
    bk('bul', '<code>/</code> 를 입력하면 블록 메뉴가 열립니다'),
    bk('bul', '글자를 드래그하면 서식 도구가 나타납니다 (Ctrl+B / I / U 도 가능)'),
    bk('bul', 'Tab / Shift+Tab 으로 들여쓰기, 줄 왼쪽의 ⋮⋮ 를 끌어서 순서 변경'),
    bk('toggle', '토글을 눌러 펼쳐보세요', { open: false }),
    bk('p', '들여쓰기된 줄은 토글 안에 숨겨집니다.', { ind: 1 }),
    bk('todo', '하위 페이지 만들기', { checked: true }),
    bk('todo', '데이터베이스를 표와 보드로 바꿔 보기'),
    bk('h2', '하위 항목'),
    bk('page', '', { ref: tasks.id }),
    bk('page', '', { ref: ideas.id }),
    bk('hr'),
    bk('p', '')
  ];
  S.openId = home.id; S.expanded[home.id] = true;
}
S = store.load();
if (!S || !S.pages || !S.roots) seed();
S.expanded = S.expanded || {}; S.theme = S.theme || 'system'; S.accent = S.accent || '#2383e2'; S.size = S.size || 'm';
if (!P(S.openId)) S.openId = S.roots[0] || mk(null, {}).id;

function cur() { return P(S.openId); }
function isRow(p) { return !!(p && p.parent && P(p.parent) && P(p.parent).type === 'db'); }
function treeKids(p) { return p.type === 'db' ? [] : p.kids.filter(function (k) { return P(k); }); }
function chain(id) { var a = [], p = P(id); while (p) { a.unshift(p); p = p.parent ? P(p.parent) : null; } return a; }
function touch(p) { (p || cur()).ts = Date.now(); save(); }
function delPage(id) {
  var p = P(id); if (!p) return;
  p.kids.slice().forEach(delPage);
  var par = p.parent && P(p.parent); if (par) par.kids = par.kids.filter(function (k) { return k !== id; });
  S.roots = S.roots.filter(function (k) { return k !== id; });
  delete S.pages[id];
}
function removePage(id) {
  var par = P(id) && P(id).parent;
  delPage(id);
  if (!P(S.openId)) {
    var next = (par && P(par)) ? par : S.roots[0];
    if (!next) next = mk(null, {}).id;
    open(next);
  } else render();
  save();
}
function open(id) {
  if (!P(id)) return;
  S.openId = id; closePop(); closeSlash();
  chain(id).slice(0, -1).forEach(function (a) { S.expanded[a.id] = true; });
  render(); $('#scroll').scrollTop = 0; save();
}
function armBtn(btn, label, fn) {
  var orig = btn.textContent, armed = false, t;
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!armed) { armed = true; btn.classList.add('arm'); btn.textContent = label; t = setTimeout(function () { armed = false; btn.classList.remove('arm'); btn.textContent = orig; }, 2500); return; }
    clearTimeout(t); fn();
  });
}

/* ================= theme ================= */
function applyTheme() {
  var th = S.theme;
  if (th === 'system') th = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = th;
  if (th === 'green') document.documentElement.style.setProperty('--gh', COVERS.gh);
  document.documentElement.dataset.size = S.size;
  setTimeout(function () { if (typeof layoutWin === 'function') layoutWin(); }, 0);
  document.documentElement.style.setProperty('--accent', ((S.theme === 'forest' || S.theme === 'green') && S.accent === '#2383e2') ? (S.theme === 'green' ? '#4fbf86' : '#5fbf7a') : S.accent);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ================= popover ================= */
var popEl = null;
function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
function pop(anchor, build) {
  closePop();
  var d = el('div', 'pop'); build(d); document.body.append(d);
  var r = anchor.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
  var top = r.bottom + 4; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 4);
  d.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px'; d.style.top = top + 'px';
  popEl = d; return d;
}
document.addEventListener('mousedown', function (e) {
  if (popEl && !popEl.contains(e.target)) closePop();
  if (slash.open && !$('#slash').contains(e.target)) closeSlash();
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePop(); closeSlash(); } });
function menuItem(parent, label, fn, cls) {
  var b = el('button', 'it' + (cls ? ' ' + cls : '')); b.append(label instanceof Node ? label : document.createTextNode(label));
  b.onclick = function () { fn(b); }; parent.append(b); return b;
}

var EMOJI = '📄 📝 📚 📌 ✅ ⭐ 💡 🔥 🎯 📅 📊 📁 🧠 🚀 🛠 🎨 🎵 🏠 💼 🌱 ❤ ☕ 🍀 🔖 🧩 🗂 📈 🔬 ✈ 🎮 🍎 🌈 😀 👋 🐱 🌍 ⚡ 🔒 🔔 🧾 🌿 🌳 🍃 🌲 🪴 🌸 🍄 🦋'.split(' ');
var COVERS = {
  g1: 'linear-gradient(120deg,#a1c4fd,#c2e9fb)', g2: 'linear-gradient(120deg,#fbc2eb,#a6c1ee)', g3: 'linear-gradient(120deg,#d4fc79,#96e6a1)',
  g4: 'linear-gradient(120deg,#f6d365,#fda085)', g5: 'linear-gradient(120deg,#cfd9df,#e2ebf0)', g6: 'linear-gradient(120deg,#434343,#000000)',
  g7: 'linear-gradient(120deg,#84fab0,#8fd3f4)', g8: 'linear-gradient(120deg,#a18cd1,#fbc2eb)',
  f1: 'linear-gradient(120deg,#0f3d26,#2f7d4a)', f2: 'linear-gradient(120deg,#0b2a1c,#4a7a3a)', f3: 'linear-gradient(120deg,#1f3d2b,#a3b86c)', f4: 'linear-gradient(160deg,#173a2a,#0d1f17 60%,#33563a)'
};

/* ================= sidebar ================= */
function renderSidebar() {
  var box = $('#tree'); box.innerHTML = '';
  var q = $('#q').value.trim().toLowerCase();
  if (q) {
    Object.keys(S.pages).map(P).filter(function (p) { return (p.title || '제목 없음').toLowerCase().indexOf(q) >= 0; }).forEach(function (p) { box.append(treeRow(p, 0, true)); });
    if (!box.children.length) box.append(txt('div', 'empty', '검색 결과가 없습니다'));
    return;
  }
  S.roots.forEach(function (id) { if (P(id)) addTree(box, P(id), 0); });
}
function addTree(box, p, depth) {
  box.append(treeRow(p, depth, false));
  if (S.expanded[p.id]) treeKids(p).forEach(function (k) { addTree(box, P(k), depth + 1); });
}
function treeRow(p, depth, flat) {
  var r = el('div', 'ti' + (p.id === S.openId ? ' on' : '')); r.style.paddingLeft = (depth * 14 + 2) + 'px';
  var kids = treeKids(p), tg = el('span', 'tg');
  if (!flat && kids.length) { tg.textContent = S.expanded[p.id] ? '▼' : '▶'; tg.style.cursor = 'pointer'; tg.onclick = function (e) { e.stopPropagation(); S.expanded[p.id] = !S.expanded[p.id]; save(); renderSidebar(); }; }
  r.append(tg, txt('span', 'ic', p.icon || (p.type === 'db' ? '▦' : '📄')), txt('span', 'nm', p.title || '제목 없음'));
  var ac = el('span', 'ac');
  if (p.type !== 'db') { var add = txt('button', '', '＋'); add.title = '하위 페이지 추가'; add.onclick = function (e) { e.stopPropagation(); var n = mk(p.id, {}); S.expanded[p.id] = true; open(n.id); setTimeout(function () { var t = $('.ptitle'); if (t) t.focus(); }, 0); }; ac.append(add); }
  var del = txt('button', '', '✕'); del.title = '삭제';
  armBtn(del, '삭제', function () { removePage(p.id); });
  ac.append(del); r.append(ac);
  r.onclick = function () { open(p.id); };
  return r;
}
$('#q').oninput = renderSidebar;
$('#newPage').onclick = function () { var n = mk(null, {}); open(n.id); setTimeout(function () { $('.ptitle').focus(); }, 0); };
$('#newDb').onclick = function () { var n = mk(null, Object.assign({ title: '', icon: '' }, dbDefaults('table'))); open(n.id); setTimeout(function () { $('.ptitle').focus(); }, 0); };
$('#tgl').onclick = function () { document.body.classList.toggle('nosb'); document.body.classList.toggle('sbm'); };
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); document.body.classList.remove('nosb'); $('#q').focus(); }
  if ((e.ctrlKey || e.metaKey) && e.key === '\\') { e.preventDefault(); $('#tgl').click(); }
});

/* settings */
$('#settings').onclick = function () {
  pop(this, function (d) {
    d.append(txt('div', 'lab', '테마'));
    var seg = el('div', 'seg');
    [['system', '시스템'], ['light', '라이트'], ['dark', '다크'], ['sepia', '세피아'], ['forest', '🐠 어항'], ['green', '🪴 온실']].forEach(function (t) {
      var b = txt('button', S.theme === t[0] ? 'on' : '', t[1]); b.onclick = function () { S.theme = t[0]; applyTheme(); save(); [].forEach.call(seg.children, function (c) { c.classList.remove('on'); }); b.classList.add('on'); }; seg.append(b);
    });
    d.append(seg, txt('div', 'lab', '강조 색'));
    var sw = el('div', 'sw');
    ['#2383e2', '#0f9d7a', '#e07a1f', '#d6477a', '#8a5cf6', '#37352f'].forEach(function (c) {
      var b = el('button', S.accent === c ? 'on' : ''); b.style.background = c; b.setAttribute('aria-label', c);
      b.onclick = function () { S.accent = c; applyTheme(); save(); [].forEach.call(sw.children, function (x) { x.classList.remove('on'); }); b.classList.add('on'); }; sw.append(b);
    });
    d.append(sw, txt('div', 'lab', '글자 크기'));
    var sz = el('div', 'seg');
    [['s', '작게'], ['m', '보통'], ['l', '크게']].forEach(function (t) {
      var b = txt('button', S.size === t[0] ? 'on' : '', t[1]); b.onclick = function () { S.size = t[0]; applyTheme(); save(); [].forEach.call(sz.children, function (c) { c.classList.remove('on'); }); b.classList.add('on'); }; sz.append(b);
    });
    d.append(sz, txt('div', 'lab', '데이터'));
    menuItem(d, '백업 파일로 내보내기 (JSON)', function () {
      var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'pagebook-backup.json'; document.body.append(a); a.click(); a.remove(); closePop();
    });
    var imp = menuItem(d, '백업 가져오기 (현재 데이터 덮어쓰기)', function () {}, '');
    var armed = false; imp.onclick = function () {
      if (!armed) { armed = true; imp.textContent = '한 번 더 누르면 파일을 선택합니다'; imp.classList.add('dng'); return; }
      closePop(); $('#fileIn').accept = '.json'; $('#fileIn').onchange = function () {
        var f = this.files[0]; if (!f) return; var fr = new FileReader();
        fr.onload = function () { try { var d2 = JSON.parse(fr.result); if (!d2.pages || !d2.roots) throw 0; S = sanitizeAll(d2); S.expanded = S.expanded || {}; applyTheme(); render(); save(); toast('가져왔습니다'); } catch (e) { toast('올바른 백업 파일이 아닙니다'); } };
        fr.readAsText(f); this.value = '';
      }; $('#fileIn').click();
    };
    if (window.nativeStore && window.nativeStore.path) d.append(txt('div', 'lab', '저장 위치: ' + window.nativeStore.path()));
  });
};

/* ================= top bar ================= */
function renderTop() {
  var c = $('#crumb'); c.innerHTML = '';
  chain(S.openId).forEach(function (p, i, a) {
    var b = txt('button', '', (p.icon ? p.icon + ' ' : '') + (p.title || '제목 없음')); b.onclick = function () { open(p.id); }; c.append(b);
    if (i < a.length - 1) c.append(txt('span', 'sep', '/'));
  });
}

/* ================= page ================= */
function render() { applyTheme(); renderSidebar(); renderTop(); renderPage(); }
function renderPage() { renderPageInner(); layoutWin(); }
function layoutWin() {
  var sp = $('.winspace'), w = $('#win'), pin = $('.pagein'); if (!sp || !w || !pin) return;
  var ti = pin.querySelector('.ptitle');
  if (getComputedStyle(w).display === 'none') { sp.style.display = 'none'; if (ti) ti.style.width = ''; return; }
  var wr = w.getBoundingClientRect(), pr = pin.getBoundingClientRect(), cs = getComputedStyle(pin);
  var ov = Math.max(0, pr.right - parseFloat(cs.paddingRight) - wr.left + 24), h = Math.max(0, wr.bottom - pr.top + 16);
  sp.style.display = 'block'; sp.style.width = ov + 'px'; sp.style.height = (ov ? h : 0) + 'px';
  if (ti) ti.style.width = ov ? 'calc(100% - ' + ov + 'px)' : '';
}
function renderPageInner() {
  var host = $('#page'); host.innerHTML = ''; closeSlash();
  var p = cur(); if (!p) return;
  if (p.cover) {
    var cv = el('div', 'cover'); cv.style.backgroundImage = COVERS[p.cover] || COVERS.g1;
    var cb = el('div', 'cb'); var chg = txt('button', '', '커버 변경'), rm = txt('button', '', '제거');
    chg.onclick = function () { coverPop(chg); }; rm.onclick = function () { p.cover = ''; touch(); renderPage(); };
    cb.append(chg, rm); cv.append(cb); host.append(cv);
  }
  var inn = el('div', 'pagein' + (p.cover ? ' hascover' : '') + (p.icon ? ' hasicon' : '')); host.append(inn);
  var head = el('div', 'phead');
  if (p.icon) { var ic = txt('div', 'picon', p.icon); ic.onclick = function () { iconPop(ic); }; head.append(ic); }
  var act = el('div', 'hact');
  if (!p.icon) { var a1 = txt('button', '', '☺ 아이콘 추가'); a1.onclick = function () { iconPop(a1); }; act.append(a1); }
  if (!p.cover) { var a2 = txt('button', '', '🖼 커버 추가'); a2.onclick = function () { coverPop(a2); }; act.append(a2); }
  head.append(act); inn.append(head);
  var ti = el('input', 'ptitle'); ti.placeholder = '제목 없음'; ti.value = p.title; ti.setAttribute('aria-label', '페이지 제목');
  ti.oninput = function () { p.title = ti.value; touch(p); renderSidebar(); renderTop(); };
  ti.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (p.type === 'db') return; focusBlock(p.blocks[0].id, 0); } };
  inn.append(ti);
  if (p.type === 'db') { renderDb(p, inn); return; }
  if (isRow(p)) inn.append(rowProps(P(p.parent), p));
  var bx = el('div'); bx.id = 'blocks'; inn.append(bx);
  var fl = el('div', 'filler'); fl.onclick = function () {
    var last = p.blocks[p.blocks.length - 1];
    if (last.type !== 'p' || textOf(last.html) !== '') { last = bk('p'); p.blocks.push(last); renderBlocks(last.id, 0); touch(); } else focusBlock(last.id, 0);
  };
  inn.append(fl); setupDrag(bx); renderBlocks();
}
function iconPop(anchor) {
  pop(anchor, function (d) {
    var g = el('div', 'emo');
    EMOJI.forEach(function (e) { var b = txt('button', '', e); b.onclick = function () { cur().icon = e; touch(); closePop(); render(); }; g.append(b); });
    d.append(g);
    if (cur().icon) menuItem(d, '아이콘 제거', function () { cur().icon = ''; touch(); closePop(); render(); }, 'dng');
  });
}
function coverPop(anchor) {
  pop(anchor, function (d) {
    var g = el('div', 'covs');
    Object.keys(COVERS).forEach(function (k) { var b = el('button'); b.style.background = COVERS[k]; b.style.backgroundSize = 'cover'; b.style.backgroundPosition = 'center'; b.setAttribute('aria-label', '커버 ' + k); b.onclick = function () { cur().cover = k; touch(); closePop(); renderPage(); }; g.append(b); });
    d.append(g);
  });
}

/* ================= inline html helpers ================= */
// 허용한 태그(b, i, u, s, strike, code, br)만 남기고 속성은 모두 지운다.
// 정규식 대신 브라우저 파서(template)로 읽어서 <b/onmouseover=..> 같은 변형도 걸러진다.
// template 안의 내용은 화면에 붙지 않으므로 읽는 동안 스크립트가 실행되지 않는다.
var KEEP = { B: 1, I: 1, U: 1, S: 1, STRIKE: 1, CODE: 1, BR: 1 }, DROP = { SCRIPT: 1, STYLE: 1, TEMPLATE: 1, IFRAME: 1, OBJECT: 1, SVG: 1, MATH: 1 };
function cleanNode(n) {
  [].slice.call(n.childNodes).forEach(function (c) {
    if (c.nodeType === 3) return;
    if (c.nodeType !== 1 || DROP[c.tagName.toUpperCase()]) { c.remove(); return; }
    cleanNode(c);
    if (KEEP[c.tagName.toUpperCase()]) { while (c.attributes.length) c.removeAttribute(c.attributes[0].name); }
    else c.replaceWith.apply(c, [].slice.call(c.childNodes));
  });
}
function sanitize(h) {
  var t = document.createElement('template'); t.innerHTML = String(h == null ? '' : h); cleanNode(t.content);
  return t.innerHTML.replace(/&nbsp;/g, ' ');
}
// 백업 파일처럼 밖에서 들어온 데이터는 화면에 그리기 전에 블록 내용을 모두 검사한다.
function sanitizeAll(d) {
  Object.keys(d.pages || {}).forEach(function (k) {
    var p = d.pages[k]; if (!p || typeof p !== 'object') { delete d.pages[k]; return; }
    p.title = String(p.title || ''); p.icon = String(p.icon || '');
    (p.blocks || []).forEach(function (b) { if (b && b.html != null) b.html = sanitize(b.html); });
  });
  return d;
}
function textOf(h) { var d = el('div'); d.innerHTML = h || ''; return d.textContent; }
function caretOf(c) { var s = getSelection(); if (!s.rangeCount) return 0; var r = s.getRangeAt(0), p = r.cloneRange(); p.selectNodeContents(c); p.setEnd(r.startContainer, r.startOffset); return p.toString().length; }
function setCaret(c, off) {
  c.focus(); var r = document.createRange(), w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), n, acc = 0, done = false;
  while ((n = w.nextNode())) { if (acc + n.length >= off) { r.setStart(n, off - acc); done = true; break; } acc += n.length; }
  if (!done) { r.selectNodeContents(c); r.collapse(false); } else r.collapse(true);
  var s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
function atEdge(c, up) {
  var s = getSelection(); if (!s.rangeCount) return true;
  var r = s.getRangeAt(0).cloneRange(); r.collapse(true); var rc = r.getClientRects()[0];
  if (!rc || !rc.height) return true;
  var cr = c.getBoundingClientRect(), lh = parseFloat(getComputedStyle(c).lineHeight) || 24;
  return up ? rc.top - cr.top < lh * 0.9 : cr.bottom - rc.bottom < lh * 0.9;
}
function rowOf(id) { var b = $('#blocks'); return b && b.querySelector('[data-id="' + id + '"]'); }
function focusBlock(id, off) { var row = rowOf(id); if (!row) return; var c = row.querySelector('.ct'); if (c) setCaret(c, off === undefined ? Infinity : off); else row.focus(); }

/* ================= block editor ================= */
var PH = { p: "글을 쓰거나 / 로 블록 추가", h1: '제목 1', h2: '제목 2', h3: '제목 3', todo: '할 일', bul: '목록', num: '목록', quote: '인용', code: '코드', callout: '내용을 입력하세요', toggle: '토글 제목' };
var SLASH = [
  { t: 'p', label: '텍스트', key: 'text p', d: '일반 문단' },
  { t: 'h1', label: '제목 1', key: 'h1 heading', d: '큰 제목' },
  { t: 'h2', label: '제목 2', key: 'h2 heading', d: '중간 제목' },
  { t: 'h3', label: '제목 3', key: 'h3 heading', d: '작은 제목' },
  { t: 'todo', label: '할 일 목록', key: 'todo task check', d: '체크박스' },
  { t: 'bul', label: '글머리 기호', key: 'bullet list', d: '점 목록' },
  { t: 'num', label: '번호 목록', key: 'number list', d: '1, 2, 3 목록' },
  { t: 'toggle', label: '토글', key: 'toggle', d: '접었다 펼치는 목록' },
  { t: 'callout', label: '콜아웃', key: 'callout', d: '강조 상자' },
  { t: 'quote', label: '인용', key: 'quote', d: '인용문' },
  { t: 'code', label: '코드', key: 'code', d: '고정폭 코드 블록' },
  { t: 'hr', label: '구분선', key: 'divider line', d: '섹션 나누기' },
  { t: 'image', label: '이미지', key: 'image img photo', d: '파일 또는 URL' },
  { t: 'subpage', label: '하위 페이지', key: 'page subpage', d: '이 페이지 안에 새 페이지' },
  { t: 'dbtable', label: '데이터베이스 - 표', key: 'database table', d: '표 형태 데이터베이스' },
  { t: 'dbboard', label: '데이터베이스 - 보드', key: 'database board kanban', d: '칸반 보드' },
  { t: 'widgets', label: '위젯 (시계·날씨)', key: 'widget clock weather 위젯 시계 날씨 대시보드', d: '시계, 날씨, 할 일 진행률' },
  { t: 'ai', label: 'AI 도우미', key: 'ai assistant 도우미 요약', d: '요약·다듬기·정리' },
  { t: 'lib', label: '자료 라이브러리', key: 'library 자료 라이브러리', d: '저장한 자료 넣기' }
];
var SHORT = [['# ', 'h1'], ['## ', 'h2'], ['### ', 'h3'], ['- ', 'bul'], ['* ', 'bul'], ['[] ', 'todo'], ['[ ] ', 'todo'], ['1. ', 'num'], ['> ', 'toggle'], ['" ', 'quote'], ['```', 'code']];
var slash = { open: false };
var dragBlock = null;

function renderBlocks(focusId, off) {
  var pg = cur(), box = $('#blocks'); if (!box) return; box.innerHTML = '';
  var cnt = [0, 0, 0, 0, 0], hideAt = -1;
  pg.blocks.forEach(function (b) {
    var ind = b.ind || 0, k;
    for (k = ind + 1; k < 5; k++) cnt[k] = 0;
    if (hideAt >= 0) { if (ind > hideAt) return; hideAt = -1; }
    if (b.type === 'num') cnt[ind]++; else cnt[ind] = 0;
    if (b.type === 'toggle' && !b.open) hideAt = ind;
    var row = el('div', 'blk t-' + b.type + (b.checked ? ' done' : '')); row.dataset.id = b.id; row.style.marginLeft = (ind * 26) + 'px';
    var grip = txt('div', 'grip', '⋮⋮'); grip.draggable = true; grip.title = '끌어서 이동';
    grip.addEventListener('dragstart', function (e) { dragBlock = b; e.dataTransfer.setData('text/plain', b.id); e.dataTransfer.effectAllowed = 'move'; });
    grip.addEventListener('dragend', function () { dragBlock = null; var l = $('.dropline'); if (l) l.remove(); });
    var g = el('div', 'gut');
    if (b.type === 'bul') g.textContent = '•';
    else if (b.type === 'num') g.textContent = cnt[ind] + '.';
    else if (b.type === 'callout') g.textContent = b.icon || '💡';
    else if (b.type === 'todo') { var cb = el('input'); cb.type = 'checkbox'; cb.checked = !!b.checked; cb.setAttribute('aria-label', '완료'); cb.onchange = function () { b.checked = cb.checked; row.classList.toggle('done', b.checked); touch(); }; g.append(cb); }
    else if (b.type === 'toggle') { var tg = txt('button', 'tgl' + (b.open ? ' open' : ''), '▶'); tg.onclick = function () { b.open = !b.open; renderBlocks(b.id, Infinity); touch(); }; g.append(tg); }
    row.append(grip, g);
    if (['hr', 'image', 'page', 'widgets'].indexOf(b.type) >= 0) {
      row.tabIndex = 0; row.onkeydown = function (e) { if (e.target === row) onObjKey(e, b); };
      if (b.type === 'hr') row.append(el('hr'));
      else if (b.type === 'widgets') row.append(widgetEl(b));
      else if (b.type === 'image') row.append(imageEl(b));
      else {
        var t = P(b.ref), a = el('button', 'plink');
        if (t) { a.append(txt('span', '', t.icon || (t.type === 'db' ? '▦' : '📄')), txt('span', '', t.title || '제목 없음')); a.onclick = function () { open(t.id); }; }
        else a.textContent = '삭제된 페이지';
        row.append(a);
      }
    } else {
      var c = el('div', 'ct'); c.contentEditable = 'true'; c.dataset.ph = PH[b.type] || ''; c.innerHTML = b.html;
      c.addEventListener('input', function () { onInput(b, c); });
      c.addEventListener('keydown', function (e) { onKey(e, b, c); });
      c.addEventListener('paste', function (e) { onPaste(e, b, c); });
      row.append(c);
    }
    box.append(row);
  });
  if (focusId) focusBlock(focusId, off);
}
function imageEl(b) {
  var w = el('div', 'img');
  if (b.src) {
    var im = el('img'); im.src = b.src; im.alt = ''; w.append(im);
    var rp = txt('button', 'imgx', '이미지 교체'); rp.onclick = function () { b.src = ''; renderBlocks(); touch(); }; w.append(rp);
  } else {
    var ph = el('div', 'imgph'), up = txt('button', '', '파일 업로드'), url = el('input'); url.type = 'text'; url.placeholder = '이미지 주소(URL) 붙여넣고 Enter'; url.setAttribute('aria-label', '이미지 URL');
    up.onclick = function () {
      var f = $('#fileIn'); f.accept = 'image/*'; f.onchange = function () { var file = f.files[0]; if (!file) return; shrink(file, function (data) { b.src = data; renderBlocks(); touch(); }); f.value = ''; }; f.click();
    };
    url.onkeydown = function (e) { if (e.key === 'Enter') { var v = url.value.trim(); if (v) { b.src = v; renderBlocks(); touch(); } } };
    ph.append(txt('span', '', '🖼'), up, url); w.append(ph);
  }
  return w;
}
function shrink(file, cb) {
  var fr = new FileReader();
  fr.onload = function () {
    var im = new Image(); im.onload = function () {
      var max = 1600, sc = Math.min(1, max / im.width), cv = el('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      cb(cv.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.86));
    }; im.onerror = function () { toast('이미지를 읽을 수 없습니다'); }; im.src = fr.result;
  }; fr.readAsDataURL(file);
}
function syncHtml(b, c) {
  var h = sanitize(c.innerHTML); if (c.textContent === '') { h = ''; if (c.innerHTML !== '') c.innerHTML = ''; }
  b.html = h;
}
function onInput(b, c) {
  syncHtml(b, c);
  var t = c.textContent.replace(/ /g, ' '), pg = cur();
  if (b.type === 'p') {
    if (t === '---') { var i = pg.blocks.indexOf(b); b.type = 'hr'; b.html = ''; var nb = bk('p', '', { ind: b.ind }); pg.blocks.splice(i + 1, 0, nb); renderBlocks(nb.id, 0); touch(); return; }
    for (var k = 0; k < SHORT.length; k++) if (t === SHORT[k][0]) { b.type = SHORT[k][1]; b.html = ''; if (b.type === 'toggle') b.open = true; renderBlocks(b.id, 0); touch(); return; }
  }
  if (t.charAt(0) === '/' && b.type !== 'code') openSlash(b, c, t.slice(1)); else closeSlash();
  touch();
}
function onPaste(e, b, c) {
  e.preventDefault();
  var t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
  if (b.type === 'code') { document.execCommand('insertText', false, t); syncHtml(b, c); touch(); return; }
  var lines = t.split(/\r?\n/).filter(function (x) { return x.trim() !== ''; });
  if (!lines.length) return;
  document.execCommand('insertText', false, lines[0]); syncHtml(b, c);
  if (lines.length > 1) {
    var pg = cur(), i = pg.blocks.indexOf(b), last = null;
    lines.slice(1).forEach(function (l, k) { last = bk('p', l.replace(/&/g, '&amp;').replace(/</g, '&lt;'), { ind: b.ind }); pg.blocks.splice(i + 1 + k, 0, last); });
    renderBlocks(last.id, Infinity);
  }
  touch();
}
function onObjKey(e, b) {
  var pg = cur(), i = pg.blocks.indexOf(b);
  if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); pg.blocks.splice(i, 1); if (!pg.blocks.length) pg.blocks.push(bk('p')); renderBlocks(pg.blocks[Math.max(0, i - 1)].id, Infinity); touch(); }
  else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); focusBlock(pg.blocks[i - 1].id, Infinity); }
  else if (e.key === 'ArrowDown' && i < pg.blocks.length - 1) { e.preventDefault(); focusBlock(pg.blocks[i + 1].id, 0); }
  else if (e.key === 'Enter') { e.preventDefault(); var nb = bk('p'); pg.blocks.splice(i + 1, 0, nb); renderBlocks(nb.id, 0); touch(); }
}
function onKey(e, b, c) {
  if (e.isComposing || e.keyCode === 229) return;
  var pg = cur(), i = pg.blocks.indexOf(b), mod = e.ctrlKey || e.metaKey;
  if (slash.open) {
    if (e.key === 'ArrowDown') { e.preventDefault(); slash.idx = (slash.idx + 1) % slash.items.length; renderSlash(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); slash.idx = (slash.idx - 1 + slash.items.length) % slash.items.length; renderSlash(); return; }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickSlash(slash.items[slash.idx]); return; }
  }
  if (mod && !e.shiftKey && ['b', 'i', 'u'].indexOf(e.key.toLowerCase()) >= 0) { e.preventDefault(); document.execCommand({ b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()]); syncHtml(b, c); touch(); return; }
  if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    e.preventDefault(); var j = e.key === 'ArrowUp' ? i - 1 : i + 1; if (j < 0 || j >= pg.blocks.length) return;
    var off = caretOf(c); pg.blocks.splice(i, 1); pg.blocks.splice(j, 0, b); renderBlocks(b.id, off); touch(); return;
  }
  if (e.key === 'Tab') {
    e.preventDefault(); var o = caretOf(c);
    if (e.shiftKey) b.ind = Math.max(0, (b.ind || 0) - 1); else if (i > 0) b.ind = Math.min(3, (b.ind || 0) + 1);
    renderBlocks(b.id, o); touch(); return;
  }
  if (e.key === 'Enter') {
    if (e.shiftKey) { e.preventDefault(); document.execCommand('insertLineBreak'); syncHtml(b, c); touch(); return; }
    if (b.type === 'code') {
      e.preventDefault();
      if (mod) { var n0 = bk('p'); pg.blocks.splice(i + 1, 0, n0); renderBlocks(n0.id, 0); touch(); } else { document.execCommand('insertText', false, '\n'); syncHtml(b, c); touch(); }
      return;
    }
    e.preventDefault();
    var t = c.textContent;
    if (['bul', 'num', 'todo'].indexOf(b.type) >= 0 && t === '') {
      if (b.ind > 0) b.ind--; else b.type = 'p'; renderBlocks(b.id, 0); touch(); return;
    }
    var o2 = caretOf(c), rest = '', sel = getSelection();
    if (sel.rangeCount) {
      var r = sel.getRangeAt(0).cloneRange(); r.setEnd(c, c.childNodes.length);
      var tmp = el('div'); tmp.append(r.extractContents()); rest = tmp.textContent === '' ? '' : sanitize(tmp.innerHTML);
    }
    syncHtml(b, c);
    var type = ['bul', 'num', 'todo'].indexOf(b.type) >= 0 ? b.type : 'p', ind = b.ind || 0;
    if (b.type === 'toggle' && b.open) ind = Math.min(3, ind + 1);
    var nb = bk(type, rest, { ind: ind }); pg.blocks.splice(i + 1, 0, nb); renderBlocks(nb.id, 0); touch(); return;
  }
  if (e.key === 'Backspace' && getSelection().isCollapsed && caretOf(c) === 0) {
    e.preventDefault();
    if ((b.ind || 0) > 0) { b.ind--; renderBlocks(b.id, 0); touch(); return; }
    if (b.type !== 'p') { b.type = 'p'; renderBlocks(b.id, 0); touch(); return; }
    if (i === 0) return;
    var prev = pg.blocks[i - 1];
    if (['hr', 'image', 'page'].indexOf(prev.type) >= 0) { pg.blocks.splice(i - 1, 1); renderBlocks(b.id, 0); }
    else { var len = textOf(prev.html).length; prev.html += b.html; pg.blocks.splice(i, 1); renderBlocks(prev.id, len); }
    touch(); return;
  }
  if (e.key === 'ArrowUp' && !e.shiftKey && i > 0 && atEdge(c, true)) { e.preventDefault(); focusBlock(pg.blocks[i - 1].id, Infinity); }
  else if (e.key === 'ArrowDown' && !e.shiftKey && i < pg.blocks.length - 1 && atEdge(c, false)) { e.preventDefault(); focusBlock(pg.blocks[i + 1].id, 0); }
}
/* slash menu */
function openSlash(b, c, q) {
  q = q.toLowerCase();
  var items = SLASH.filter(function (s) { return !q || s.label.toLowerCase().indexOf(q) >= 0 || s.key.indexOf(q) >= 0; });
  if (!items.length) { closeSlash(); return; }
  slash = { open: true, b: b, c: c, items: items, idx: 0 }; renderSlash();
  var m = $('#slash'), r = c.getBoundingClientRect(), h = m.offsetHeight, top = r.bottom + 6; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
  m.style.top = top + 'px'; m.style.left = Math.max(8, Math.min(r.left, innerWidth - 276)) + 'px';
}
function renderSlash() {
  var m = $('#slash'); m.innerHTML = ''; m.hidden = false;
  slash.items.forEach(function (it, i) {
    var d = el('div', i === slash.idx ? 'on' : ''); d.append(txt('span', '', it.label), txt('small', '', it.d));
    d.onmousedown = function (e) { e.preventDefault(); pickSlash(it); }; m.append(d);
  });
  var on = m.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function closeSlash() { if (slash.open) { slash.open = false; $('#slash').hidden = true; } }
function pickSlash(it) {
  var b = slash.b; closeSlash(); var pg = cur(), i = pg.blocks.indexOf(b); if (i < 0) return;
  b.html = '';
  if (it.t === 'ai' || it.t === 'lib') { renderBlocks(b.id, 0); openPanel(it.t === 'ai' ? 'assist' : 'lib'); return; }
  if (it.t === 'hr' || it.t === 'widgets') { b.type = it.t; var nb = bk('p', '', { ind: b.ind }); pg.blocks.splice(i + 1, 0, nb); renderBlocks(nb.id, 0); }
  else if (it.t === 'image') { b.type = 'image'; b.src = ''; renderBlocks(b.id); }
  else if (it.t === 'subpage' || it.t === 'dbtable' || it.t === 'dbboard') {
    var np = it.t === 'subpage' ? mk(pg.id, {}) : mk(pg.id, dbDefaults(it.t === 'dbboard' ? 'board' : 'table'));
    b.type = 'page'; b.ref = np.id; S.expanded[pg.id] = true;
    var nb2 = bk('p', '', { ind: b.ind }); pg.blocks.splice(i + 1, 0, nb2); renderBlocks(nb2.id, 0); renderSidebar();
  } else { b.type = it.t; if (it.t === 'toggle') b.open = true; if (it.t === 'callout' && !b.icon) b.icon = '💡'; renderBlocks(b.id, 0); }
  touch();
}
/* drag reorder */
function setupDrag(box) {
  box.addEventListener('dragover', function (e) {
    if (!dragBlock) return; e.preventDefault();
    var t = dropTarget(box, e.clientY), l = box.querySelector('.dropline') || box.appendChild(el('div', 'dropline'));
    l.style.top = t.y + 'px';
  });
  box.addEventListener('drop', function (e) {
    if (!dragBlock) return; e.preventDefault();
    var pg = cur(), t = dropTarget(box, e.clientY), i = pg.blocks.indexOf(dragBlock), j = i + 1;
    while (j < pg.blocks.length && (pg.blocks[j].ind || 0) > (dragBlock.ind || 0)) j++;
    var l = box.querySelector('.dropline'); if (l) l.remove();
    if (t.idx > i && t.idx <= j) { dragBlock = null; return; }
    var grp = pg.blocks.splice(i, j - i), at = t.idx > i ? t.idx - grp.length : t.idx;
    pg.blocks.splice.apply(pg.blocks, [at, 0].concat(grp)); dragBlock = null; renderBlocks(); touch();
  });
}
function dropTarget(box, y) {
  var pg = cur(), rows = [].filter.call(box.children, function (r) { return r.classList.contains('blk'); }), br = box.getBoundingClientRect();
  for (var k = 0; k < rows.length; k++) {
    var r = rows[k].getBoundingClientRect();
    if (y < r.top + r.height / 2) { var bi = pg.blocks.findIndex(function (b) { return b.id === rows[k].dataset.id; }); return { idx: bi, y: r.top - br.top - 1 }; }
  }
  var last = rows[rows.length - 1]; if (!last) return { idx: 0, y: 0 };
  var lr = last.getBoundingClientRect(); return { idx: pg.blocks.length, y: lr.bottom - br.top };
}
/* selection toolbar */
document.addEventListener('selectionchange', function () {
  var f = $('#fmt'), s = getSelection();
  if (!s.rangeCount || s.isCollapsed) { f.hidden = true; return; }
  var n = s.anchorNode, node = n && (n.nodeType === 3 ? n.parentElement : n), c = node && node.closest && node.closest('.ct');
  if (!c) { f.hidden = true; return; }
  var r = s.getRangeAt(0).getBoundingClientRect(); f.hidden = false;
  f.style.left = Math.max(8, Math.min(innerWidth - f.offsetWidth - 8, r.left + r.width / 2 - f.offsetWidth / 2)) + 'px';
  f.style.top = Math.max(8, r.top - f.offsetHeight - 8) + 'px';
});
$('#fmt').addEventListener('mousedown', function (e) { e.preventDefault(); });
$('#fmt').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  var s = getSelection(), n = s.anchorNode, c = (n.nodeType === 3 ? n.parentElement : n).closest('.ct');
  if (b.dataset.c === 'ai') { openPanel('assist', { sel: s.toString().trim() }); return; }
  if (b.dataset.c === 'code') { var t = s.toString().replace(/&/g, '&amp;').replace(/</g, '&lt;'); document.execCommand('insertHTML', false, '<code>' + t + '</code>'); }
  else document.execCommand(b.dataset.c);
  if (c) c.dispatchEvent(new Event('input'));
});

/* ================= database ================= */
function dbRows(db) { return db.kids.map(P).filter(Boolean); }
function optColor(prop, name) { var o = prop.options.find(function (o) { return o.n === name; }); return o ? o.c : 'gray'; }
function tag(name, color) { return txt('span', 'tag c-' + color, name); }
var TAGCOL = ['gray', 'blue', 'green', 'orange', 'red', 'purple', 'pink', 'yellow'];
function selectPop(anchor, prop, curVal, onPick) {
  pop(anchor, function (d) {
    var inp = el('input'); inp.type = 'text'; inp.placeholder = '옵션 검색 또는 새로 만들기'; d.append(inp);
    var list = el('div'); d.append(list);
    function draw() {
      list.innerHTML = ''; var q = inp.value.trim();
      prop.options.filter(function (o) { return !q || o.n.toLowerCase().indexOf(q.toLowerCase()) >= 0; }).forEach(function (o) { menuItem(list, tag(o.n, o.c), function () { closePop(); onPick(o.n); }, o.n === curVal ? 'on' : ''); });
      if (q && !prop.options.some(function (o) { return o.n === q; })) menuItem(list, '＋ "' + q + '" 만들기', function () { prop.options.push({ n: q, c: TAGCOL[prop.options.length % TAGCOL.length] }); save(); closePop(); onPick(q); });
      if (curVal) menuItem(list, '선택 해제', function () { closePop(); onPick(''); }, 'dng');
    }
    inp.oninput = draw; inp.onkeydown = function (e) { if (e.key === 'Enter' && inp.value.trim()) { var q = inp.value.trim(), o = prop.options.find(function (x) { return x.n === q; }); if (!o) { o = { n: q, c: TAGCOL[prop.options.length % TAGCOL.length] }; prop.options.push(o); save(); } closePop(); onPick(o.n); } };
    draw(); setTimeout(function () { inp.focus(); }, 0);
  });
}
function cellEl(db, row, prop, refresh) {
  row.vals = row.vals || {}; var v = row.vals[prop.id];
  function set(val) { row.vals[prop.id] = val; touch(row); }
  if (prop.type === 'checkbox') { var cb = el('input'); cb.type = 'checkbox'; cb.checked = !!v; cb.onchange = function () { set(cb.checked); }; return cb; }
  if (prop.type === 'select') {
    var b = el('button', 'selbtn'); b.append(v ? tag(v, optColor(prop, v)) : txt('span', 'ph', '비어 있음'));
    b.onclick = function (e) { e.stopPropagation(); selectPop(b, prop, v, function (val) { set(val); refresh(); }); }; return b;
  }
  var i = el('input', 'cellin'); i.type = prop.type === 'date' ? 'date' : prop.type === 'number' ? 'number' : 'text'; i.value = v == null ? '' : v;
  i.setAttribute('aria-label', prop.name); i.oninput = function () { set(i.value); }; return i;
}
function rowProps(db, row) {
  var w = el('div', 'rprops'); if (!db.props.length) return w;
  db.props.forEach(function (pr) { var r = el('div', 'rprop'); r.append(txt('label', '', pr.name), cellEl(db, row, pr, renderPage)); w.append(r); });
  return w;
}
function newRow(db, vals) { var r = mk(db.id, { title: '', vals: vals || {} }); save(); return r; }
function propPop(anchor, db, prop, refresh) {
  pop(anchor, function (d) {
    var n = el('input'); n.type = 'text'; n.value = prop.name; n.setAttribute('aria-label', '속성 이름'); n.oninput = function () { prop.name = n.value; save(); }; n.onchange = refresh; d.append(n);
    d.append(txt('div', 'lab', '유형: ' + { text: '텍스트', number: '숫자', select: '선택', date: '날짜', checkbox: '체크박스' }[prop.type]));
    if (prop.type === 'select') {
      d.append(txt('div', 'lab', '옵션'));
      prop.options.forEach(function (o, i) {
        var r = el('div', 'row'); r.append(tag(o.n, o.c)); var sp = el('span'); sp.style.flex = 1; r.append(sp);
        var cc = txt('button', '', '●'); cc.title = '색상 변경'; cc.style.color = 'var(--tc)'; cc.className = 'c-' + o.c; cc.onclick = function () { o.c = TAGCOL[(TAGCOL.indexOf(o.c) + 1) % TAGCOL.length]; save(); refresh(); propPop(anchor, db, prop, refresh); };
        var x = txt('button', '', '✕'); x.onclick = function () { prop.options.splice(i, 1); dbRows(db).forEach(function (rw) { if (rw.vals && rw.vals[prop.id] === o.n) rw.vals[prop.id] = ''; }); save(); refresh(); propPop(anchor, db, prop, refresh); };
        r.append(cc, x); d.append(r);
      });
    }
    var del = menuItem(d, '속성 삭제', function () {}, 'dng'), armed = false;
    del.onclick = function () {
      if (!armed) { armed = true; del.textContent = '한 번 더 누르면 삭제'; return; }
      db.props = db.props.filter(function (x) { return x.id !== prop.id; }); dbRows(db).forEach(function (rw) { if (rw.vals) delete rw.vals[prop.id]; });
      if (db.groupBy === prop.id) db.groupBy = (db.props.find(function (x) { return x.type === 'select'; }) || {}).id; save(); closePop(); refresh();
    };
  });
}
function addPropPop(anchor, db, refresh) {
  pop(anchor, function (d) {
    var n = el('input'); n.type = 'text'; n.placeholder = '속성 이름'; n.setAttribute('aria-label', '속성 이름');
    var s = el('select'); [['text', '텍스트'], ['number', '숫자'], ['select', '선택'], ['date', '날짜'], ['checkbox', '체크박스']].forEach(function (o) { var op = el('option'); op.value = o[0]; op.textContent = o[1]; s.append(op); });
    var go = txt('button', 'it', '속성 추가'); go.style.background = 'var(--accent)'; go.style.color = '#fff'; go.style.justifyContent = 'center';
    go.onclick = function () {
      var pr = { id: uid(), name: n.value.trim() || '속성', type: s.value }; if (pr.type === 'select') { pr.options = [{ n: '옵션 1', c: 'blue' }, { n: '옵션 2', c: 'green' }]; if (!db.groupBy) db.groupBy = pr.id; }
      db.props.push(pr); save(); closePop(); refresh();
    };
    n.onkeydown = function (e) { if (e.key === 'Enter') go.click(); };
    d.append(n, s, go); setTimeout(function () { n.focus(); }, 0);
  });
}
function renderDb(db, inn) {
  var wrap = el('div'); inn.append(wrap);
  function refresh() { wrap.innerHTML = ''; draw(); }
  function draw() {
    var bar = el('div', 'dbbar');
    [['table', '▦ 표'], ['board', '▥ 보드']].forEach(function (v) { var b = txt('button', db.view === v[0] ? 'on' : '', v[1]); b.onclick = function () { db.view = v[0]; save(); refresh(); }; bar.append(b); });
    bar.append(el('span', 'sp'));
    if (db.view === 'board') {
      var sel = el('select'); sel.setAttribute('aria-label', '그룹 기준');
      db.props.filter(function (p) { return p.type === 'select'; }).forEach(function (p) { var o = el('option'); o.value = p.id; o.textContent = '그룹: ' + p.name; if (p.id === db.groupBy) o.selected = true; sel.append(o); });
      sel.onchange = function () { db.groupBy = sel.value; save(); refresh(); }; if (sel.options.length) bar.append(sel);
    }
    var ap = txt('button', '', '＋ 속성'); ap.onclick = function () { addPropPop(ap, db, refresh); }; bar.append(ap);
    var nr = txt('button', 'pri', '새로 만들기'); nr.onclick = function () { var r = newRow(db, db.view === 'board' && db.groupBy ? (function () { var o = {}; var gp = db.props.find(function (p) { return p.id === db.groupBy; }); if (gp && gp.options[0]) o[gp.id] = gp.options[0].n; return o; })() : {}); open(r.id); setTimeout(function () { $('.ptitle').focus(); }, 0); };
    bar.append(nr); wrap.append(bar);
    if (db.view === 'board') drawBoard(); else drawTable();
  }
  function drawTable() {
    var tw = el('div', 'tblwrap'), t = el('table', 'tbl'), hr = el('tr');
    hr.append(txt('th', '', '이름'));
    db.props.forEach(function (p) { var th = el('th'), b = txt('button', '', ({ text: 'Aa ', number: '# ', select: '▾ ', date: '📅 ', checkbox: '☑ ' }[p.type]) + p.name); b.onclick = function () { propPop(b, db, p, refresh); }; th.append(b); hr.append(th); });
    hr.append(el('th', 'dl')); var thead = el('thead'); thead.append(hr); t.append(thead);
    var tb = el('tbody');
    dbRows(db).forEach(function (r) {
      var tr = el('tr'), td = el('td', 'tt'), box = el('div', 'trow'), ti = el('input', 'cellin'); ti.value = r.title; ti.placeholder = '제목 없음'; ti.setAttribute('aria-label', '이름');
      ti.oninput = function () { r.title = ti.value; touch(r); renderSidebar(); };
      var op = txt('button', 'open', '열기'); op.onclick = function () { open(r.id); };
      box.append(txt('span', '', r.icon ? r.icon + ' ' : ''), ti, op); td.append(box); tr.append(td);
      db.props.forEach(function (p) { var c = el('td'); c.append(cellEl(db, r, p, refresh)); tr.append(c); });
      var xx = el('td', 'xx dl'), x = txt('button', '', '✕'); armBtn(x, '삭제', function () { delPage(r.id); save(); renderSidebar(); refresh(); }); xx.append(x); tr.append(xx);
      tb.append(tr);
    });
    t.append(tb); tw.append(t); wrap.append(tw);
    var add = txt('button', 'addrow', '＋ 새로 만들기'); add.onclick = function () { newRow(db); refresh(); var ins = wrap.querySelectorAll('tbody tr .trow .cellin'); if (ins.length) ins[ins.length - 1].focus(); }; wrap.append(add);
    if (!dbRows(db).length) wrap.append(txt('div', 'empty', '아직 항목이 없습니다'));
  }
  function drawBoard() {
    var gp = db.props.find(function (p) { return p.id === db.groupBy && p.type === 'select'; }) || db.props.find(function (p) { return p.type === 'select'; });
    if (!gp) {
      var m = el('div', 'empty'); m.append(txt('div', '', '보드는 "선택" 유형 속성이 필요합니다.'));
      var ab = txt('button', 'pri', '상태 속성 만들기'); ab.style.cssText = 'margin-top:10px;padding:6px 12px;background:var(--accent);color:#fff';
      ab.onclick = function () { var pr = { id: uid(), name: '상태', type: 'select', options: [{ n: '할 일', c: 'gray' }, { n: '진행 중', c: 'blue' }, { n: '완료', c: 'green' }] }; db.props.push(pr); db.groupBy = pr.id; save(); refresh(); };
      m.append(ab); wrap.append(m); return;
    }
    db.groupBy = gp.id;
    var bd = el('div', 'board'), rows = dbRows(db), cols = gp.options.map(function (o) { return { n: o.n, c: o.c }; }); cols.push({ n: '', c: 'gray' });
    var dragRow = null;
    cols.forEach(function (col) {
      var cd = el('div', 'col'), h = el('h4');
      h.append(col.n ? tag(col.n, col.c) : txt('span', '', '미분류'), txt('span', '', String(rows.filter(function (r) { return (r.vals && r.vals[gp.id] || '') === col.n; }).length)));
      cd.append(h);
      cd.ondragover = function (e) { if (dragRow) { e.preventDefault(); cd.classList.add('over'); } };
      cd.ondragleave = function () { cd.classList.remove('over'); };
      cd.ondrop = function (e) { e.preventDefault(); if (dragRow) { dragRow.vals = dragRow.vals || {}; dragRow.vals[gp.id] = col.n; touch(dragRow); dragRow = null; refresh(); } };
      rows.filter(function (r) { return (r.vals && r.vals[gp.id] || '') === col.n; }).forEach(function (r) {
        var cardEl = el('div', 'card'); cardEl.draggable = true;
        cardEl.ondragstart = function (e) { dragRow = r; e.dataTransfer.setData('text/plain', r.id); };
        cardEl.ondragend = function () { dragRow = null; };
        cardEl.onclick = function () { open(r.id); };
        cardEl.append(txt('div', 'ct2', (r.icon ? r.icon + ' ' : '') + (r.title || '제목 없음')));
        var meta = el('div', 'meta');
        db.props.forEach(function (p) { if (p.id === gp.id) return; var v = r.vals && r.vals[p.id]; if (!v) return; if (p.type === 'select') meta.append(tag(v, optColor(p, v))); else if (p.type === 'checkbox') meta.append(txt('span', '', '☑ ' + p.name)); else meta.append(txt('span', '', (p.type === 'date' ? '📅 ' : '') + v)); });
        if (meta.children.length) cardEl.append(meta);
        cd.append(cardEl);
      });
      var ad = txt('button', 'addc', '＋ 새로 만들기'); ad.onclick = function () { var v = {}; v[gp.id] = col.n; newRow(db, v); refresh(); }; cd.append(ad);
      bd.append(cd);
    });
    wrap.append(bd);
  }
  draw();
}

function buildAqua() {
  var host = $('#aqua'); if (!host || host.firstChild) return;
  var seed = 9;
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function f(n) { return +n.toFixed(1); }
  function R(a, b) { return a + rnd() * (b - a); }
  var W = 1600, H = 620;
  function lg(id, stops, x2, y2) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (x2 || 0) + '" y2="' + (y2 == null ? 1 : y2) + '">' + stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>'; }).join('') + '</linearGradient>'; }
  var BODY = {
    clown: 'M52 2C48 -14 22 -26 -6 -22C-26 -19 -38 -9 -44 -3L-44 3C-38 9 -26 19 -6 22C22 26 48 16 52 2Z',
    tang: 'M54 0C48 -22 20 -34 -10 -26C-30 -20 -40 -8 -44 -4L-44 4C-40 8 -30 20 -10 26C20 34 48 22 54 0Z',
    angel: 'M48 0C42 -16 20 -30 -8 -29C-28 -28 -38 -12 -40 0C-38 12 -28 28 -8 29C20 30 42 16 48 0Z',
    tetra: 'M32 0C26 -9 6 -12 -14 -7L-30 0L-14 7C6 12 26 9 32 0Z'
  };
  var ANGELALL = 'M48 0C42 -16 20 -30 22 -24C28 -62 8 -80 -18 -72C-14 -52 -22 -32 -34 -18C-38 -10 -40 -4 -40 0C-40 4 -38 10 -34 18C-22 32 -14 52 -18 72C8 80 28 62 22 24C20 30 42 16 48 0Z';
  var defs = '<defs>' +
    lg('aw', [[0, '#126a70'], [.35, '#0b4a4a'], [.75, '#07302a'], [1, '#04201a']]) +
    lg('ar', [[0, '#d8fffa', .30], [1, '#d8fffa', 0]]) +
    lg('as', [[0, '#7a6f52'], [.5, '#4e4733'], [1, '#2a261b']]) +
    lg('gClown', [[0, '#e8560a'], [.45, '#ff8a22'], [1, '#ffc88a']]) +
    lg('gTang', [[0, '#123f9e'], [.5, '#2f7fe6'], [1, '#8fcdf6']]) +
    lg('gAngel', [[0, '#c9ceca'], [.5, '#eef0e4'], [1, '#d8d6c2']]) +
    lg('gTetra', [[0, '#7f9fb0'], [.5, '#c7dce6'], [1, '#e9f1f4']]) +
    lg('gFinO', [[0, '#ff8a22', .95], [1, '#ff5a0a', .55]], 1, 0) +
    lg('gFinB', [[0, '#1f56c4', .95], [1, '#0e2f80', .6]], 1, 0) +
    lg('gFinS', [[0, '#ffffff', .5], [1, '#cfe0e6', .12]], 1, 0) +
    lg('gKelp1', [[0, '#0f5a3e'], [.6, '#1f8a5c'], [1, '#5cc596']], 1, 0) +
    lg('gKelp2', [[0, '#0b4a3a'], [.6, '#177354'], [1, '#49b088']], 1, 0) +
    lg('gGrass', [[0, '#1a6a44'], [1, '#6fd0a0']]) + lg('gGrassD', [[0, '#06301a'], [1, '#1b7048']]) + lg('gKelp3', [[0, '#052a18'], [.6, '#0c4a2c'], [1, '#1d7a4c']], 1, 0) +
    lg('gRock', [[0, '#5e6f6a'], [1, '#2a3633']]) +
    lg('gFar', [[0, '#1b7a62', .55], [1, '#0e5040', .15]]) +
    lg('aw2', [[0, '#1b8a86'], [.4, '#0d5550'], [.72, '#0a4a3c'], [1, '#07382a']]) + lg('gSurf', [[0, '#eafffb', .55], [1, '#eafffb', 0]]) + lg('gGround', [[0, '#2f8f78'], [.12, '#6d8a62'], [.5, '#7a7352'], [1, '#2c281c']]) + '<radialGradient id="gVig" cx=".5" cy=".55" r=".75"><stop offset=".55" stop-color="#021510" stop-opacity="0"/><stop offset="1" stop-color="#021510" stop-opacity=".6"/></radialGradient>' + '<filter id="fBl3" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter>' + '<radialGradient id="gBub" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".5" stop-color="#bfeff0" stop-opacity=".08"/><stop offset="1" stop-color="#bfeff0" stop-opacity=".35"/></radialGradient>' +
    '<radialGradient id="gGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9ff" stop-opacity=".35"/><stop offset="1" stop-color="#9ff" stop-opacity="0"/></radialGradient>' +
    '<filter id="fBl" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>' +
    '<filter id="fBl2" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="8"/></filter>' +
    '<clipPath id="cpClown"><path d="' + BODY.clown + '"/></clipPath><clipPath id="cpTang"><path d="' + BODY.tang + '"/></clipPath>' +
    '<clipPath id="cpAngel"><path d="' + ANGELALL + '"/></clipPath><clipPath id="cpTetra"><path d="' + BODY.tetra + '"/></clipPath>' +
    '</defs>';
  // fish builders
  function eye(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#f4f6ee" stroke="#0b1012" stroke-width=".9"/><circle cx="' + f(x + r * .15) + '" cy="' + y + '" r="' + f(r * .58) + '" fill="#0b1012"/><circle cx="' + f(x + r * .35) + '" cy="' + f(y - r * .35) + '" r="' + f(r * .2) + '" fill="#fff"/>'; }
  function gloss(cp, x, y, rx, ry) { return '<g clip-path="url(#' + cp + ')"><ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="#fff" opacity=".2"/></g>'; }
  function scales(cp) { var p = '', xx, yy; for (xx = -34; xx < 46; xx += 7) for (yy = -22; yy < 24; yy += 6) p += '<path d="M' + (xx + ((yy / 6) % 2 ? 3.5 : 0)) + ' ' + yy + 'a3.6 3.6 0 0 1 3.6 3.6" />'; return '<g clip-path="url(#' + cp + ')" fill="none" stroke="#000" stroke-opacity=".1" stroke-width=".6">' + p + '</g>'; }
  var FISH = {
    clown: function () {
      var st = ' stroke="#1b0f06" stroke-width="2" stroke-linejoin="round"';
      return '<g class="tail"><path d="M-40 0L-74 -20Q-62 0-74 20Z" fill="url(#gFinO)"' + st + '/></g>' +
        '<path d="M-8 -22C0 -44 30 -46 42 -18Z" fill="url(#gFinO)"' + st + '/><path d="M2 21C8 36 22 36 26 20Z" fill="url(#gFinO)"' + st + '/>' +
        '<path d="' + BODY.clown + '" fill="url(#gClown)"/>' +
        '<g clip-path="url(#cpClown)">' + [[26, 9], [-20, 8], [-44, 5]].map(function (b) { return '<rect x="' + (b[0] - 1.6) + '" y="-30" width="' + (b[1] + 3.2) + '" height="60" fill="#161008"/><rect x="' + b[0] + '" y="-30" width="' + b[1] + '" height="60" fill="#fbf7ee"/>'; }).join('') + '</g>' +
        scales('cpClown') + gloss('cpClown', 8, -13, 34, 7) + '<path d="' + BODY.clown + '" fill="none"' + st + '/>' +
        '<path d="M14 -16Q10 0 14 16" stroke="rgba(0,0,0,.18)" fill="none" stroke-width="1.4"/><path d="M8 8C14 14 22 14 26 10Z" fill="#ff8a22" stroke="#1b0f06" stroke-width="1.2"/>' + eye(40, -6, 4.2);
    },
    tang: function () {
      var st = ' stroke="#0a1744" stroke-width="1.6" stroke-linejoin="round"';
      return '<g class="tail"><path d="M-40 0L-74 -24Q-60 0-74 24Z" fill="#ffd531"' + st + '/></g>' +
        '<path d="M-14 -26C8 -48 34 -44 42 -22Z" fill="url(#gFinB)"' + st + '/><path d="M-4 26C10 44 30 40 36 24Z" fill="url(#gFinB)"' + st + '/>' +
        '<path d="' + BODY.tang + '" fill="url(#gTang)"/>' +
        '<g clip-path="url(#cpTang)"><path d="M-34 -6C-14 -24 22 -26 38 -8C20 -6 12 8 -4 12C-20 16 -32 10 -34 -6Z" fill="#0a1650"/><path d="M-36 -2C-16 -16 16 -18 32 -6" fill="none" stroke="#55a6ff" stroke-width="1" opacity=".5"/></g>' +
        gloss('cpTang', 6, -17, 34, 8) + '<path d="' + BODY.tang + '" fill="none"' + st + '/><path d="M-44 -3C-46 0-46 0-44 3" stroke="#ffd531" stroke-width="5"/>' + eye(42, -7, 4);
    },
    angel: function () {
      return '<g class="tail"><path d="M-36 0L-68 -16Q-58 0-68 16Z" fill="url(#gFinS)" stroke="#8aa" stroke-width=".8"/></g>' +
        '<path d="' + ANGELALL + '" fill="url(#gAngel)"/>' +
        '<g clip-path="url(#cpAngel)">' + [[-20, 7], [4, 8], [28, 6]].map(function (b) { return '<rect x="' + b[0] + '" y="-90" width="' + b[1] + '" height="180" fill="#232321" opacity=".78"/>'; }).join('') + '<ellipse cx="0" cy="-12" rx="30" ry="6" fill="#fff" opacity=".12"/></g>' +
        '<path d="' + ANGELALL + '" fill="none" stroke="#6b7569" stroke-width="1.2" stroke-linejoin="round"/><path d="M-6 -70L-6 -26M6 -74L8 -26M-6 70L-6 26M6 74L8 26" stroke="#fff" stroke-opacity=".3" stroke-width=".8"/>' + eye(36, -4, 3.6);
    },
    tetra: function () {
      return '<g class="tail"><path d="M-28 0L-46 -9L-41 0L-46 9Z" fill="#e0344a" opacity=".8"/></g>' +
        '<path d="' + BODY.tetra + '" fill="url(#gTetra)"/>' +
        '<g clip-path="url(#cpTetra)"><path d="M-30 4C-14 -1 10 -1 34 -2L34 12L-30 12Z" fill="#e0344a" opacity=".9"/><path d="M-30 -2C-10 -5 14 -5 34 -3" stroke="#35e8ff" stroke-width="3" fill="none"/><path d="M-30 -2C-10 -5 14 -5 34 -3" stroke="#d8ffff" stroke-width=".8" fill="none"/></g>' + eye(22, -2, 3.2);
    }
  };
  function trip(p) { return '--x0:' + p.x0 + 'px;--y0:' + p.y0 + 'px;--s0:' + p.s0 + ';--x1:' + p.x1 + 'px;--y1:' + p.y1 + 'px;--s1:' + p.s1 + ';--d:' + p.dur + 's;animation-delay:-' + p.delay + 's'; }
  function fishGroup(type, base, p) {
    var dir = p.x1 > p.x0 ? 1 : -1, tilt = Math.max(5, Math.min(16, Math.atan2(p.y1 - p.y0, Math.abs(p.x1 - p.x0)) * 57.3 * .35));
    return '<g class="swimz" style="' + trip(p) + '"><g class="bob" style="--d:' + f(R(3.5, 6)) + 's;animation-delay:-' + f(rnd() * 5) + 's"><g transform="scale(' + f(dir * base) + ' ' + base + ') rotate(' + f(tilt) + ')">' + FISH[type]() + '</g></g></g>';
  }
  function school(n, base, p) {
    var dir = p.x1 > p.x0 ? 1 : -1, g = '';
    for (var k = 0; k < n; k++) g += '<g transform="translate(' + f(-dir * R(0, 70)) + ' ' + f(R(-24, 24)) + ')"><g class="bob" style="--d:' + f(R(2.4, 4)) + 's;animation-delay:-' + f(rnd() * 4) + 's"><g transform="scale(' + f(dir * base * R(.9, 1.1)) + ' ' + f(base) + ') rotate(10)">' + FISH.tetra() + '</g></g></g>';
    return '<g class="swimz" style="' + trip(p) + '">' + g + '</g>';
  }

  /* ---------- photographic background rendered once on a canvas ---------- */
  function renderBg() {
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var x = cv.getContext('2d'); if (!x) return null;
    var HASF = ('filter' in x), k, n;
    function blurDraw(px, fn) { if (!HASF) { fn(x); return; } var c2 = document.createElement('canvas'); c2.width = W; c2.height = H; fn(c2.getContext('2d')); x.filter = 'blur(' + px + 'px)'; x.drawImage(c2, 0, 0); x.filter = 'none'; }
    var g = x.createLinearGradient(0, 0, 0, H);
    [[0, '#a6efe2'], [.16, '#5fc7b8'], [.42, '#228a80'], [.72, '#0e4f48'], [1, '#04211d']].forEach(function (s) { g.addColorStop(s[0], s[1]); });
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // Snell's window: bright cone of light where the surface is seen from below
    x.save(); x.translate(W * .5, 20); x.scale(1, .52);
    var sw = x.createRadialGradient(0, 0, 0, 0, 0, 640);
    sw.addColorStop(0, 'rgba(240,255,252,.95)'); sw.addColorStop(.45, 'rgba(205,250,242,.72)'); sw.addColorStop(.78, 'rgba(120,214,202,.34)'); sw.addColorStop(.93, 'rgba(40,130,124,.1)'); sw.addColorStop(1, 'rgba(10,70,66,0)');
    x.fillStyle = sw; x.fillRect(-700, -700, 1400, 1400); x.restore();
    // caustic network (water-surface focusing) from a procedural pattern
    var cw = 400, ch = Math.round(cw * H / W), cc = document.createElement('canvas'); cc.width = cw; cc.height = ch;
    var cx2 = cc.getContext('2d'), id = cx2.createImageData(cw, ch), TAU = 6.28318, t0 = 23.7, u, v, c, it, tt, ix, iy, px, py, p;
    for (v = 0; v < ch; v++) for (u = 0; u < cw; u++) {
      px = ((u / cw) * 1.6 % 1) * TAU - 250; py = ((v / ch) * .9 % 1) * TAU - 250; ix = px; iy = py; c = 1;
      for (it = 0; it < 5; it++) { tt = t0 * (1 - 3.5 / (it + 1)); var nx = px + Math.cos(tt - ix) + Math.sin(tt + iy), ny = py + Math.sin(tt - iy) + Math.cos(tt + ix); ix = nx; iy = ny; c += 1 / Math.hypot(px / (Math.sin(ix + tt) / .005), py / (Math.cos(iy + tt) / .005)); }
      c /= 5; c = 1.17 - Math.pow(c, 1.4); c = Math.pow(Math.abs(c), 8); c = Math.min(1, c * .9);
      p = (v * cw + u) * 4; id.data[p] = 235; id.data[p + 1] = 255; id.data[p + 2] = 245; id.data[p + 3] = c * 255;
    }
    cx2.putImageData(id, 0, 0);
    x.save(); x.globalCompositeOperation = 'lighter'; x.imageSmoothingEnabled = true;
    var cm = x.createLinearGradient(0, 0, 0, H); cm.addColorStop(0, 'rgba(0,0,0,1)'); cm.addColorStop(.7, 'rgba(0,0,0,.25)'); cm.addColorStop(1, 'rgba(0,0,0,0)');
    var c3 = document.createElement('canvas'); c3.width = W; c3.height = H; var x3 = c3.getContext('2d');
    x3.imageSmoothingEnabled = true; x3.drawImage(cc, 0, 0, W, H); x3.globalCompositeOperation = 'destination-in'; x3.fillStyle = cm; x3.fillRect(0, 0, W, H);
    x.globalAlpha = .55; x.drawImage(c3, 0, 0); x.restore();
    // god rays fanning down from the window
    x.save(); x.globalCompositeOperation = 'lighter';
    blurDraw(9, function (q) { q.globalCompositeOperation = 'lighter'; for (k = 0; k < 16; k++) { var rx = W * .5 + R(-380, 380), rw = R(14, 70), sk = (rx - W * .5) * .55; q.fillStyle = 'rgba(200,255,245,' + f(R(.04, .1)) + ')'; q.beginPath(); q.moveTo(rx, -10); q.lineTo(rx + rw, -10); q.lineTo(rx + rw + sk + R(-40, 40), H); q.lineTo(rx + sk - 30, H); q.closePath(); q.fill(); } });
    x.restore();
    // suspended particles, with a few out-of-focus bokeh discs
    for (k = 0; k < 260; k++) { x.fillStyle = 'rgba(225,255,248,' + f(R(.08, .5)) + ')'; x.beginPath(); x.arc(R(0, W), R(0, H * .9), R(.5, 1.7), 0, 6.3); x.fill(); }
    blurDraw(5, function (q) { for (k = 0; k < 22; k++) { q.fillStyle = 'rgba(230,255,250,' + f(R(.05, .13)) + ')'; q.beginPath(); q.arc(R(0, W), R(0, H), R(7, 24), 0, 6.3); q.fill(); } });
    // pebbles and sand at the bottom edge: lit from above, speckled, wet highlights
    function pebble(cx, cy, r, ry, col, blur) {
      function draw(q) {
        var gr = q.createRadialGradient(cx - r * .15, cy - ry * .55, r * .05, cx, cy, r * 1.05);
        gr.addColorStop(0, col[0]); gr.addColorStop(.55, col[1]); gr.addColorStop(1, col[2]);
        q.save(); q.beginPath(); q.ellipse(cx, cy, r, ry, 0, 0, 6.3); q.clip(); q.fillStyle = gr; q.fillRect(cx - r, cy - ry, r * 2, ry * 2);
        for (var m = 0; m < Math.round(r * 6); m++) { var a = rnd() * 6.3, d = Math.sqrt(rnd()); q.fillStyle = rnd() < .5 ? 'rgba(255,255,240,' + f(R(.05, .2)) + ')' : 'rgba(0,0,0,' + f(R(.08, .25)) + ')'; q.fillRect(cx + Math.cos(a) * d * r, cy + Math.sin(a) * d * ry, R(.8, 2.6), R(.8, 2.2)); }
        var sh = q.createLinearGradient(0, cy - ry, 0, cy + ry); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.6, 'rgba(0,12,10,.25)'); sh.addColorStop(1, 'rgba(0,12,10,.7)'); q.fillStyle = sh; q.fillRect(cx - r, cy - ry, r * 2, ry * 2);
        q.restore();
        q.strokeStyle = 'rgba(225,255,245,.5)'; q.lineWidth = Math.max(1.4, r * .03); q.lineCap = 'round'; q.beginPath(); q.ellipse(cx, cy, r * .9, ry * .88, 0, 3.55, 5.55); q.stroke();
      }
      if (blur && HASF) { var c4 = document.createElement('canvas'); c4.width = W; c4.height = H; draw(c4.getContext('2d')); x.filter = 'blur(' + blur + 'px)'; x.drawImage(c4, 0, 0); x.filter = 'none'; } else draw(x);
    }
    var PC = [['#8fb3a4', '#4a6f64', '#10201d'], ['#a9b8a0', '#61705c', '#141d18'], ['#9aa59a', '#56635d', '#101a19'], ['#b7ab8a', '#6f6446', '#1a160d'], ['#7e9aa0', '#3f5a60', '#0c1a1d']];
    x.fillStyle = '#0a1a16'; x.fillRect(0, H - 40, W, 40);
    for (k = 0; k < 46; k++) { var sz = R(16, 46); pebble(R(-20, W + 20), H - R(2, 54), sz, sz * R(.45, .62), PC[Math.floor(rnd() * 5)], 0); }
    for (k = 0; k < 14; k++) { var sz2 = R(50, 100); pebble(R(0, W), H - R(10, 46), sz2, sz2 * .5, PC[Math.floor(rnd() * 5)], 1.4); }
    pebble(-30, H + 40, 270, 150, PC[0], 5); pebble(W + 20, H + 50, 300, 160, PC[2], 5); pebble(260, H + 70, 190, 100, PC[3], 6); pebble(W - 300, H + 70, 200, 104, PC[4], 6); pebble(W * .5, H + 120, 330, 150, PC[1], 8);
    // film grain + vignette
    for (k = 0; k < 14000; k++) { x.fillStyle = 'rgba(' + (rnd() < .5 ? '255,255,255' : '0,0,0') + ',' + f(R(.02, .07)) + ')'; x.fillRect(R(0, W), R(0, H), 1.4, 1.4); }
    var vg = x.createRadialGradient(W / 2, H * .35, H * .25, W / 2, H * .45, W * .66); vg.addColorStop(0, 'rgba(2,20,16,0)'); vg.addColorStop(1, 'rgba(2,20,16,.62)'); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    return cv.toDataURL('image/jpeg', .9);
  }
  var bg = null; try { bg = renderBg(); } catch (e) { bg = null; }
  var s = bg ? '<image href="' + bg + '" width="' + W + '" height="' + H + '" preserveAspectRatio="none"/>' : '<rect width="' + W + '" height="' + H + '" fill="url(#aw2)"/>';
  var sh = '';
  for (var i = 0; i < 5; i++) { var rx0 = W * .5 + R(-300, 300), rw = R(40, 90); sh += '<polygon class="ray" style="--d:' + f(R(16, 26)) + 's;animation-delay:-' + f(rnd() * 20) + 's" points="' + f(rx0) + ',0 ' + f(rx0 + rw) + ',0 ' + f(rx0 + rw + (rx0 - W * .5) * .6) + ',' + H + ' ' + f(rx0 + (rx0 - W * .5) * .6 - 40) + ',' + H + '" fill="url(#ar)"/>'; }
  s += '<g filter="url(#fBl2)" style="mix-blend-mode:screen">' + sh + '</g>';
  // plants seen from below: dark, backlit, leaning toward the middle of the picture
  function sway(a, inner) { return '<g class="aw" style="--d:' + f(R(8, 13)) + 's;--a:' + f(a) + 'deg;animation-delay:-' + f(rnd() * 10) + 's;transform-origin:0px 0px">' + inner + '</g>'; }
  function kelpL(h) {
    var segs = 9, p = [], kk, y, dx;
    for (kk = 0; kk <= segs; kk++) { y = -h * kk / segs; dx = Math.sin(kk * 1.05 + h) * 16; p.push([dx, y]); }
    var d = 'M' + p.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join(' L'), lv = '';
    for (kk = 1; kk <= segs; kk++) { var side = kk % 2 ? 1 : -1, q = p[kk], L = 70 - kk * 3.2; lv += '<path d="M' + f(q[0]) + ' ' + f(q[1]) + 'C' + f(q[0] + side * L * .5) + ' ' + f(q[1] - L * .55) + ' ' + f(q[0] + side * L) + ' ' + f(q[1] - L * .3) + ' ' + f(q[0] + side * L * 1.2) + ' ' + f(q[1] + L * .15) + 'C' + f(q[0] + side * L * .6) + ' ' + f(q[1] + L * .25) + ' ' + f(q[0] + side * L * .2) + ' ' + f(q[1] + L * .1) + ' ' + f(q[0]) + ' ' + f(q[1]) + 'Z" fill="url(#' + (kk % 3 === 0 ? 'gKelpB3' : kk % 3 === 1 ? 'gKelpB1' : 'gKelpB2') + ')"/>'; }
    return '<path d="' + d + '" stroke="#083826" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + lv;
  }
  function bladeL(h, wid) { var cx = R(-50, 50); return '<path d="M' + (-wid) + ' 0C' + f(-wid + cx * .3) + ' ' + f(-h * .4) + ' ' + f(cx * .8) + ' ' + f(-h * .75) + ' ' + f(cx) + ' ' + f(-h) + 'C' + f(cx * .6 + wid) + ' ' + f(-h * .7) + ' ' + f(wid * 1.2 + cx * .1) + ' ' + f(-h * .35) + ' ' + wid + ' 0Z" fill="url(#gBladeB)"/>'; }
  var plants = '';
  function placed(x, scl, inner, blur) { var lean = (W / 2 - x) / W * 22; var g2 = '<g transform="translate(' + f(x) + ' ' + (H + 14) + ') rotate(' + f(lean) + ') scale(' + f(scl) + ')">' + sway(R(2.5, 4), inner) + '</g>'; return blur ? '<g filter="url(#fBl3)">' + g2 + '</g>' : g2; }
  [[110, 1.15, 1], [60, 1.4, 1], [1500, 1.2, 1], [1550, 1.45, 1]].forEach(function (p) { plants += placed(p[0], p[1], kelpL(R(330, 440)), true); });
  [260, 430, 640, 960, 1180, 1350].forEach(function (x0) { plants += placed(x0 + R(-30, 30), R(.8, 1.0), kelpL(R(300, 420)), false); });
  for (i = 0; i < 40; i++) { var bx = R(0, W); var tf = ''; for (var b = 0; b < 4; b++) tf += '<g transform="translate(' + f(R(-14, 14)) + ' 0)">' + bladeL(R(80, 200), R(3, 6)) + '</g>'; plants += placed(bx, 1, tf, false); }
  // fish: backlit shapes against the bright surface, approaching from the far water
  var fz = '';
  fz += fishGroup('tang', .5, { x0: 780, y0: 120, s0: .25, x1: -200, y1: 260, s1: 1.2, dur: 56, delay: 0 });
  fz += fishGroup('clown', .55, { x0: 860, y0: 150, s0: .25, x1: 1800, y1: 300, s1: 1.2, dur: 50, delay: 18 });
  fz += fishGroup('angel', .46, { x0: 820, y0: 100, s0: .25, x1: 1850, y1: 200, s1: 1.15, dur: 72, delay: 36 });
  fz += fishGroup('tang', .46, { x0: 720, y0: 140, s0: .25, x1: -240, y1: 340, s1: 1.25, dur: 64, delay: 42 });
  fz += fishGroup('clown', .5, { x0: 790, y0: 130, s0: .25, x1: 1020, y1: 420, s1: 1.3, dur: 46, delay: 26 });
  fz += fishGroup('angel', .44, { x0: 850, y0: 110, s0: .25, x1: -250, y1: 230, s1: 1.2, dur: 82, delay: 10 });
  fz += school(8, .46, { x0: 700, y0: 110, s0: .3, x1: -300, y1: 210, s1: 1.05, dur: 60, delay: 6 }) + school(7, .42, { x0: 900, y0: 120, s0: .3, x1: 1900, y1: 250, s1: 1.05, dur: 68, delay: 32 });
  var bb = '';
  for (i = 0; i < 22; i++) { var br = R(3, 10); bb += '<circle class="bub" cx="' + f(R(20, W - 20)) + '" cy="' + f(R(H - 120, H - 10)) + '" r="' + f(br) + '" fill="url(#gBub)" stroke="#e8fffa" stroke-opacity=".5" stroke-width=".9" style="--d:' + f(R(10, 20)) + 's;animation-delay:-' + f(rnd() * 16) + 's"/>'; }
  for (i = 0; i < 40; i++) bb += '<circle class="plk" cx="' + f(R(0, W)) + '" cy="' + f(R(20, H - 100)) + '" r="' + f(R(.8, 2)) + '" fill="#e6fffb" style="--d:' + f(R(8, 18)) + 's;animation-delay:-' + f(rnd() * 14) + 's"/>';
  host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" focusable="false">' + defs.replace('</defs>', '<linearGradient id="gKelpB1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#042a1a"/><stop offset=".6" stop-color="#0e5a38"/><stop offset="1" stop-color="#3fae78"/></linearGradient><linearGradient id="gKelpB2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#031f14"/><stop offset=".6" stop-color="#0b4a2e"/><stop offset="1" stop-color="#2f9262"/></linearGradient><linearGradient id="gKelpB3" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#021a10"/><stop offset=".6" stop-color="#083c26"/><stop offset="1" stop-color="#247a52"/></linearGradient><linearGradient id="gBladeB" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#031a10"/><stop offset="1" stop-color="#2f9a68" stop-opacity=".9"/></linearGradient></defs>') + s + '<g class="plants">' + plants + '</g><g class="fsil">' + fz + '</g>' + bb + '</svg>';
}

/* ================= AI helpers + 자료 라이브러리 ================= */
S.library = S.library || []; S.aiChat = S.aiChat || [];
var RP = { tab: 'assist', sel: '', whole: false, lib: { q: '', kind: 'all', adding: '' } };
var lastBlockId = null;
document.addEventListener('focusin', function (e) { var r = e.target.closest && e.target.closest('.blk'); if (r && r.dataset.id) lastBlockId = r.dataset.id; });
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function openPanel(tab, opt) { if (tab) RP.tab = tab; if (opt && opt.sel != null) RP.sel = opt.sel; document.body.classList.add('rp'); $('#rp').hidden = false; renderPanel(); }
function closePanel() { document.body.classList.remove('rp'); $('#rp').hidden = true; }
function togglePanel(tab) { if (!$('#rp').hidden && RP.tab === tab) closePanel(); else openPanel(tab); }
$('#openAi').onclick = function () { RP.sel = ''; togglePanel('assist'); };
$('#openLib').onclick = function () { togglePanel('lib'); };
document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && (e.key === 'j' || e.key === 'J')) { e.preventDefault(); var s = getSelection().toString().trim(); if ($('#rp').hidden || RP.tab === 'lib') openPanel('assist', { sel: s }); else closePanel(); } });

/* ---- local text analysis (works without any AI connection) ---- */
var STOP = '그리고 그러나 하지만 때문에 있는 있다 없는 합니다 입니다 하는 하기 대한 통해 위해 이번 그것 이것 우리 모든 같은 또한 the and for that this with from are was have not'.split(' ');
function words(t) { return (String(t).toLowerCase().match(/[가-힣a-z0-9]{2,}/g) || []).map(function (w) { return w.replace(/(에서는|으로는|에서|으로|에게|까지|부터|입니다|합니다|하는|했던|은|는|이|가|을|를|의|에|도|만|로|와|과)$/, ''); }).filter(function (w) { return w.length >= 2 && STOP.indexOf(w) < 0; }); }
function sentences(t) { return String(t).split(/(?<=[.!?。])\s+|\n+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 6; }); }
function summarize(t, n) {
  var ss = sentences(t); if (ss.length <= n) return ss;
  var fr = {}; words(t).forEach(function (w) { fr[w] = (fr[w] || 0) + 1; });
  var sc = ss.map(function (s, i) { var ws = words(s); return { s: s, i: i, v: ws.reduce(function (a, w) { return a + (fr[w] || 0); }, 0) / Math.sqrt(ws.length || 1) }; });
  sc.sort(function (a, b) { return b.v - a.v; });
  return sc.slice(0, n).sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.s; });
}
function polish(t) { return String(t).replace(/[ \t]+/g, ' ').replace(/ +([,.!?])/g, '$1').replace(/([,.!?])(?=[가-힣A-Za-z])/g, '$1 ').replace(/\n{3,}/g, '\n\n').split('\n').map(function (l) { return l.trim(); }).join('\n').trim(); }
function keywords(t, n) { var fr = {}; words(t).forEach(function (w) { fr[w] = (fr[w] || 0) + 1; }); return Object.keys(fr).sort(function (a, b) { return fr[b] - fr[a] || b.length - a.length; }).slice(0, n); }
function pageText(pg) { return pg.blocks.filter(function (b) { return ['hr', 'image', 'page'].indexOf(b.type) < 0; }).map(function (b) { return textOf(b.html); }).filter(Boolean).join('\n'); }
function ctxText() {
  var pg = cur();
  if (RP.sel && !RP.whole) return { text: RP.sel, scope: '선택한 글' };
  return { text: pageText(pg), scope: '페이지 전체' };
}
function insertBlocks(list) {
  var pg = cur(), at = pg.blocks.findIndex(function (b) { return b.id === lastBlockId; });
  if (at < 0) at = pg.blocks.length - 1;
  var last = pg.blocks[at]; if (last && last.type === 'p' && !last.html && list.length) { pg.blocks.splice.apply(pg.blocks, [at, 1].concat(list)); }
  else pg.blocks.splice.apply(pg.blocks, [at + 1, 0].concat(list));
  renderBlocks(); touch(); toast('페이지에 넣었어요');
}
function textToBlocks(t) {
  return String(t).split('\n').filter(function (l) { return l.trim(); }).map(function (l) {
    var m = l.match(/^\s*[-•·]\s+(.*)$/), n = l.match(/^\s*\d+[.)]\s+(.*)$/);
    if (m) return bk('bul', esc(m[1])); if (n) return bk('num', esc(n[1])); return bk('p', esc(l));
  });
}
function copyText(t) { try { navigator.clipboard.writeText(t); toast('복사했어요'); } catch (e) { toast('복사할 수 없어요'); } }

/* ---- AI connection point: set window.PagebookAI = { ask: async function (prompt, ctx) { return '답변' } } later ---- */
var TASKS = [
  { id: 'summary', icon: '📝', label: '요약하기', local: true, prompt: '다음 글을 핵심만 3~5줄로 요약해 주세요.' },
  { id: 'polish', icon: '✏️', label: '문장 다듬기', local: true, prompt: '다음 글의 의미는 유지하고 문장을 매끄럽게 다듬어 주세요.' },
  { id: 'toc', icon: '📑', label: '목차 만들기', local: true, prompt: '다음 글의 구조를 목차로 정리해 주세요.' },
  { id: 'translate', icon: '🌐', label: '영어로 번역', local: false, prompt: '다음 글을 자연스러운 영어로 번역해 주세요.' },
  { id: 'continue', icon: '➕', label: '이어 쓰기', local: false, prompt: '다음 글에 이어질 내용을 같은 어투로 써 주세요.' },
  { id: 'tone', icon: '🎙️', label: '공손한 말투로', local: false, prompt: '다음 글을 공손하고 부드러운 말투로 바꿔 주세요.' }
];
function hasAI() { return !!(window.PagebookAI && typeof window.PagebookAI.ask === 'function'); }
function runTask(task, box) {
  var c = ctxText(), out = '', demo = false;
  box.innerHTML = ''; box.append(txt('div', 'rp-note', c.scope + ' 기준으로 처리해요'));
  function done(text, note) { showResult(box, task.label, text, note); }
  if (!c.text.trim()) { done('', '처리할 글이 없어요. 페이지에 글을 쓰거나 글자를 드래그해서 선택해 보세요.'); return; }
  if (hasAI()) {
    box.append(txt('div', 'rp-note', '처리 중…'));
    Promise.resolve(window.PagebookAI.ask(task.prompt + '\n\n' + c.text, { task: task.id })).then(function (r) { done(String(r || ''), 'AI 응답'); }, function () { done('', 'AI 요청에 실패했어요'); });
    return;
  }
  if (task.id === 'summary') out = summarize(c.text, 3).map(function (s) { return '- ' + s; }).join('\n');
  else if (task.id === 'polish') out = polish(c.text);
  else if (task.id === 'toc') {
    out = cur().blocks.filter(function (b) { return /^h[123]$/.test(b.type); }).map(function (b) { return new Array(+b.type[1]).join('  ') + '- ' + textOf(b.html); }).join('\n');
    if (!out) out = '제목(# ## ###) 블록이 없어서 목차를 만들 수 없어요.';
  } else { box.append(txt('div', 'rp-warn', 'AI가 연결되어야 쓸 수 있는 기능이에요. 지금은 화면과 요청 형식만 준비된 상태예요.')); var d = el('details', 'rp-det'); d.append(txt('summary', '', '연결되면 이렇게 요청해요'), txt('pre', '', task.prompt + '\n\n' + c.text.slice(0, 400) + (c.text.length > 400 ? '…' : ''))); box.append(d); return; }
  done(out, '로컬 처리(AI 연결 전, 간단한 규칙 기반)');
}
function showResult(box, title, text, note) {
  var card = el('div', 'rp-card'); card.append(txt('div', 'rp-h', title));
  if (note) card.append(txt('div', 'rp-note', note));
  if (text) {
    var pre = txt('div', 'rp-res', text); card.append(pre);
    var row = el('div', 'rp-row'), ins = txt('button', 'rp-btn on', '페이지에 넣기'), cp = txt('button', 'rp-btn', '복사');
    ins.onclick = function () { insertBlocks(textToBlocks(text)); }; cp.onclick = function () { copyText(text); }; row.append(ins, cp); card.append(row);
  }
  box.append(card);
}

/* ---- chat (page search until an AI is connected) ---- */
function searchPages(q) {
  var ws = words(q); if (!ws.length) return [];
  return Object.keys(S.pages).map(function (id) {
    var p = S.pages[id], body = (p.title || '') + ' ' + pageText(p), low = body.toLowerCase(), sc = 0;
    ws.forEach(function (w) { var k = 0, i = -1; while ((i = low.indexOf(w, i + 1)) >= 0 && k < 6) { k++; } sc += k + (((p.title || '').toLowerCase().indexOf(w) >= 0) ? 4 : 0); });
    return { p: p, sc: sc };
  }).filter(function (x) { return x.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 4);
}
function chatReply(q) {
  if (hasAI()) return Promise.resolve(window.PagebookAI.ask(q, { page: pageText(cur()) })).then(function (r) { return { text: String(r || '') }; });
  var hits = searchPages(q);
  if (!hits.length) return Promise.resolve({ text: 'AI가 아직 연결되지 않았어요. 지금은 내 페이지 안에서 단어를 찾아 보여드리는데, 이 질문과 맞는 페이지를 찾지 못했어요.' });
  return Promise.resolve({ text: 'AI가 아직 연결되지 않아서, 질문과 관련 있는 내 페이지를 찾아 보여드려요.', pages: hits.map(function (h) { var t = pageText(h.p), w = words(q)[0], i = Math.max(0, t.toLowerCase().indexOf(w)); return { id: h.p.id, title: (h.p.icon ? h.p.icon + ' ' : '') + (h.p.title || '제목 없음'), snip: t.slice(Math.max(0, i - 20), i + 70).replace(/\n/g, ' ') }; }) });
}

/* ---- 자료 라이브러리 ---- */
function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
function addLib(item) { item.id = uid(); item.ts = Date.now(); S.library.unshift(item); save(); renderPanel(); toast('자료에 추가했어요'); }
function addImageFile(file) { if (!/^image\//.test(file.type)) { toast('이미지 파일이 아니에요'); return; } shrink(file, function (data) { addLib({ kind: 'image', title: file.name.replace(/\.[^.]+$/, ''), data: data, size: Math.round(data.length * 0.75) }); }); }
function addAnyFile(file) {
  if (/^image\//.test(file.type)) { addImageFile(file); return; }
  if (file.size > 1.5 * 1048576) { toast('파일은 1.5MB까지 넣을 수 있어요'); return; }
  var fr = new FileReader(); fr.onload = function () { addLib({ kind: 'file', title: file.name, data: fr.result, size: file.size, mime: file.type }); }; fr.readAsDataURL(file);
}
function useLib(it) {
  var b;
  if (it.kind === 'image') b = bk('image', '', { src: it.data });
  else if (it.kind === 'link') b = bk('p', esc('🔗 ' + it.title + ' — ' + it.url));
  else b = bk('p', esc('📎 ' + it.title + ' (' + fmtSize(it.size || 0) + ')'));
  insertBlocks([b]);
}
function downloadLib(it) { var a = el('a'); a.href = it.data; a.download = it.title; document.body.append(a); a.click(); a.remove(); }
function libBody(body) {
  var L = RP.lib, bar = el('div', 'rp-row');
  var bi = txt('button', 'rp-btn', '＋ 이미지'), bl = txt('button', 'rp-btn', '＋ 링크'), bf = txt('button', 'rp-btn', '＋ 파일');
  var fi = $('#fileIn');
  bi.onclick = function () { fi.accept = 'image/*'; fi.multiple = true; fi.onchange = function () { [].forEach.call(fi.files, addImageFile); fi.value = ''; fi.multiple = false; }; fi.click(); };
  bf.onclick = function () { fi.accept = ''; fi.multiple = true; fi.onchange = function () { [].forEach.call(fi.files, addAnyFile); fi.value = ''; fi.multiple = false; }; fi.click(); };
  bl.onclick = function () { L.adding = L.adding === 'link' ? '' : 'link'; renderPanel(); };
  bar.append(bi, bl, bf); body.append(bar);
  if (L.adding === 'link') {
    var f = el('div', 'rp-form'), t = el('input'), u = el('input'), ok = txt('button', 'rp-btn on', '추가');
    t.placeholder = '이름 (선택)'; u.placeholder = 'https://…'; t.type = u.type = 'text';
    ok.onclick = function () { var v = u.value.trim(); if (!/^https?:\/\//i.test(v)) { toast('http(s):// 로 시작하는 주소를 넣어 주세요'); return; } L.adding = ''; addLib({ kind: 'link', title: t.value.trim() || v.replace(/^https?:\/\//, '').slice(0, 40), url: v }); };
    u.onkeydown = function (e) { if (e.key === 'Enter') ok.click(); };
    f.append(t, u, ok); body.append(f);
  }
  var q = el('input', 'rp-search'); q.type = 'search'; q.placeholder = '자료 검색'; q.value = L.q; q.oninput = function () { L.q = q.value; drawGrid(); };
  var chips = el('div', 'rp-chips');
  [['all', '전체'], ['image', '이미지'], ['link', '링크'], ['file', '파일']].forEach(function (k) { var c = txt('button', 'rp-chip' + (L.kind === k[0] ? ' on' : ''), k[1]); c.onclick = function () { L.kind = k[0]; renderPanel(); }; chips.append(c); });
  body.append(q, chips);
  var grid = el('div', 'rp-grid'); body.append(grid);
  function drawGrid() {
    grid.innerHTML = '';
    var items = S.library.filter(function (it) { return (L.kind === 'all' || it.kind === L.kind) && (!L.q || (it.title + ' ' + (it.url || '')).toLowerCase().indexOf(L.q.toLowerCase()) >= 0); });
    if (!items.length) { grid.append(txt('div', 'rp-empty', S.library.length ? '조건에 맞는 자료가 없어요' : '아직 자료가 없어요. 이미지·링크·파일을 모아 두고 페이지에 끼워 넣어 보세요. (파일을 이 칸에 끌어다 놓아도 돼요)')); return; }
    items.forEach(function (it) {
      var c = el('div', 'rp-item'), th = el('div', 'rp-th');
      if (it.kind === 'image') { var im = el('img'); im.src = it.data; im.alt = ''; th.append(im); } else th.append(txt('span', '', it.kind === 'link' ? '🔗' : '📎'));
      var nm = txt('div', 'rp-nm', it.title); nm.contentEditable = 'true'; nm.spellcheck = false; nm.onblur = function () { var v = nm.textContent.trim(); if (v && v !== it.title) { it.title = v; save(); } else nm.textContent = it.title; }; nm.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); nm.blur(); } };
      var meta = txt('div', 'rp-meta', it.kind === 'link' ? it.url.replace(/^https?:\/\//, '').slice(0, 34) : fmtSize(it.size || 0));
      var act = el('div', 'rp-act'), use = txt('button', 'rp-mini on', '넣기'), more = txt('button', 'rp-mini', it.kind === 'link' ? '열기' : '저장'), del = txt('button', 'rp-mini', '삭제');
      use.onclick = function () { useLib(it); };
      more.onclick = function () { if (it.kind === 'link') window.open(it.url, '_blank', 'noopener'); else downloadLib(it); };
      armBtn(del, '삭제', function () { S.library = S.library.filter(function (x) { return x.id !== it.id; }); save(); renderPanel(); });
      act.append(use, more, del); c.append(th, nm, meta, act); grid.append(c);
    });
  }
  drawGrid();
  body.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0) { e.preventDefault(); body.classList.add('drop'); } });
  body.addEventListener('dragleave', function () { body.classList.remove('drop'); });
  body.addEventListener('drop', function (e) { body.classList.remove('drop'); if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); [].forEach.call(e.dataTransfer.files, addAnyFile); } });
  body.append(txt('div', 'rp-note', '자료는 이 컴퓨터에만 저장돼요. 큰 파일은 저장 공간을 많이 써요.'));
}
function assistBody(body) {
  var st = txt('div', 'rp-status ' + (hasAI() ? 'ok' : ''), hasAI() ? '● AI 연결됨' : '○ AI 연결 전 — 지금은 간단한 규칙으로 처리하고, 번역·이어 쓰기는 연결 후 사용할 수 있어요'); body.append(st);
  var c = ctxText(), sc = el('div', 'rp-scope'); sc.append(txt('span', '', '대상: ' + c.scope + ' (' + c.text.length + '자)'));
  if (RP.sel) { var tg = txt('button', 'rp-chip' + (RP.whole ? ' on' : ''), '페이지 전체로'); tg.onclick = function () { RP.whole = !RP.whole; renderPanel(); }; sc.append(tg); }
  body.append(sc);
  var grid = el('div', 'rp-tasks'), res = el('div', 'rp-out');
  TASKS.forEach(function (t) { var b = txt('button', 'rp-task', t.icon + ' ' + t.label); if (!t.local && !hasAI()) b.classList.add('soon'); b.onclick = function () { runTask(t, res); }; grid.append(b); });
  body.append(grid, res);
}
function chatBody(body) {
  body.append(txt('div', 'rp-status ' + (hasAI() ? 'ok' : ''), hasAI() ? '● AI 연결됨' : '○ AI 연결 전 — 질문과 관련된 내 페이지를 찾아 보여줘요'));
  var log = el('div', 'rp-log');
  function draw() {
    log.innerHTML = '';
    if (!S.aiChat.length) log.append(txt('div', 'rp-empty', '내 페이지에 대해 물어보세요. 예: "회의 어디에 적었더라?"'));
    S.aiChat.forEach(function (m) {
      var d = el('div', 'rp-msg ' + m.r); d.append(txt('div', '', m.text));
      (m.pages || []).forEach(function (pg) { var a = el('button', 'rp-link'); a.append(txt('b', '', pg.title), txt('small', '', pg.snip)); a.onclick = function () { open(pg.id); }; d.append(a); });
      log.append(d);
    }); log.scrollTop = log.scrollHeight;
  }
  var f = el('div', 'rp-send'), inp = el('textarea'), go = txt('button', 'rp-btn on', '보내기'), clr = txt('button', 'rp-btn', '비우기');
  inp.rows = 2; inp.placeholder = '질문을 입력하고 Enter';
  function send() { var q = inp.value.trim(); if (!q) return; inp.value = ''; S.aiChat.push({ r: 'me', text: q }); draw(); chatReply(q).then(function (r) { S.aiChat.push({ r: 'ai', text: r.text, pages: r.pages }); S.aiChat = S.aiChat.slice(-40); save(); draw(); }); }
  go.onclick = send; inp.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  clr.onclick = function () { S.aiChat = []; save(); draw(); };
  f.append(inp, go, clr); body.append(log, f); draw();
}
function organizeBody(body) {
  var pg = cur(), out = el('div', 'rp-out'), grid = el('div', 'rp-tasks');
  body.append(txt('div', 'rp-status', '○ 이 페이지를 규칙 기반으로 정리해요 (AI 연결 전)'));
  var items = [
    ['🏷️ 제목 추천', function () {
      var h = pg.blocks.find(function (b) { return /^h[123]$/.test(b.type) && textOf(b.html).trim(); }), ss = sentences(pageText(pg)), kw = keywords(pageText(pg), 3), c = [];
      if (h) c.push(textOf(h.html).trim()); if (ss[0]) c.push(ss[0].slice(0, 24)); if (kw.length) c.push(kw.join(' · '));
      c = c.filter(function (x, i) { return x && c.indexOf(x) === i; });
      out.innerHTML = ''; var card = el('div', 'rp-card'); card.append(txt('div', 'rp-h', '제목 후보'));
      if (!c.length) card.append(txt('div', 'rp-note', '내용이 적어서 추천할 수 없어요'));
      c.forEach(function (t) { var b = txt('button', 'rp-link', t); b.onclick = function () { pg.title = t; touch(); render(); toast('제목을 바꿨어요'); openPanel('org'); }; card.append(b); }); out.append(card);
    }],
    ['#️⃣ 태그 뽑기', function () {
      var kw = keywords(pageText(pg), 6); out.innerHTML = ''; var card = el('div', 'rp-card'); card.append(txt('div', 'rp-h', '추천 태그'));
      if (!kw.length) card.append(txt('div', 'rp-note', '내용이 적어서 뽑을 수 없어요'));
      else { var row = el('div', 'rp-chips'); kw.forEach(function (k) { row.append(txt('span', 'rp-chip on', '#' + k)); }); card.append(row);
        var ap = txt('button', 'rp-btn on', '페이지에 태그 줄 넣기'); ap.onclick = function () { pg.tags = kw; insertBlocks([bk('p', esc(kw.map(function (k) { return '#' + k; }).join(' ')))]); }; card.append(ap); }
      out.append(card);
    }],
    ['☑️ 할 일 뽑기', function () {
      var seen = {}, t = pg.blocks.filter(function (b) { return ['p', 'bul', 'num', 'toggle'].indexOf(b.type) >= 0; }).map(function (b) { return textOf(b.html).trim(); }).filter(function (s) { return s.length >= 4 && /(해야|하기|할 것|TODO|확인|준비|작성|검토|제출|보내|연락|예약)/i.test(s) && !seen[s] && (seen[s] = 1); }).slice(0, 10);
      out.innerHTML = ''; var card = el('div', 'rp-card'); card.append(txt('div', 'rp-h', '찾은 할 일 ' + t.length + '개'));
      if (!t.length) card.append(txt('div', 'rp-note', '"~해야", "확인", "작성" 같은 표현이 있는 문장이 없어요'));
      else { t.forEach(function (s) { card.append(txt('div', 'rp-res', '☐ ' + s)); }); var ap = txt('button', 'rp-btn on', '할 일 목록으로 넣기'); ap.onclick = function () { insertBlocks(t.map(function (s) { return bk('todo', esc(s)); })); }; card.append(ap); }
      out.append(card);
    }],
    ['🔎 비슷한 페이지', function () {
      var kw = keywords(pageText(pg), 5).join(' '), hits = searchPages(kw).filter(function (h) { return h.p.id !== pg.id; });
      out.innerHTML = ''; var card = el('div', 'rp-card'); card.append(txt('div', 'rp-h', '비슷한 페이지'));
      if (!hits.length) card.append(txt('div', 'rp-note', '겹치는 단어가 있는 다른 페이지가 없어요'));
      hits.forEach(function (h) { var a = el('button', 'rp-link'); a.append(txt('b', '', (h.p.icon ? h.p.icon + ' ' : '') + (h.p.title || '제목 없음'))); a.onclick = function () { open(h.p.id); }; card.append(a); }); out.append(card);
    }]
  ];
  items.forEach(function (it) { var b = txt('button', 'rp-task', it[0]); b.onclick = it[1]; grid.append(b); });
  body.append(grid, out);
}
function renderPanel() {
  var r = $('#rp'); if (r.hidden) return; var keep = r.querySelector('.rp-body'), top = keep ? keep.scrollTop : 0; r.innerHTML = '';
  var hd = el('div', 'rp-head'), tabs = el('div', 'rp-tabs');
  [['assist', '✨ 도우미'], ['chat', '💬 채팅'], ['org', '🧹 정리'], ['lib', '🗂 자료']].forEach(function (t) { var b = txt('button', 'rp-tab' + (RP.tab === t[0] ? ' on' : ''), t[1]); b.onclick = function () { RP.tab = t[0]; renderPanel(); }; tabs.append(b); });
  var x = txt('button', 'rp-x', '✕'); x.title = '닫기 (Ctrl+J)'; x.onclick = closePanel; hd.append(tabs, x);
  var body = el('div', 'rp-body'); r.append(hd, body);
  ({ assist: assistBody, chat: chatBody, org: organizeBody, lib: libBody })[RP.tab](body); body.scrollTop = top;
}

/* ================= greenhouse theme: illustrated cover + dashboard widgets ================= */
function ghPhoto() {
  var W = 1600, H = 440, c = document.createElement('canvas'); c.width = W; c.height = H;
  var g = c.getContext('2d'), seed = 23, i, k;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function R(a, b) { return a + rnd() * (b - a); }
  function blur(p) { g.filter = p ? 'blur(' + p + 'px)' : 'none'; }
  function layer(px, fn, comp) {
    var main = g, oc = document.createElement('canvas'); oc.width = W; oc.height = H; g = oc.getContext('2d'); fn();
    main.save(); main.filter = px ? 'blur(' + px + 'px)' : 'none'; main.globalCompositeOperation = comp || 'source-over'; main.drawImage(oc, 0, 0); main.restore(); g = main;
  }
  function hsl(h, s, l, a) { return 'hsla(' + h.toFixed(0) + ',' + s.toFixed(0) + '%,' + l.toFixed(1) + '%,' + (a == null ? 1 : a) + ')'; }
  function leafPath(L, Wd, lobed) {
    var n = 64, i, t, w, pts = [];
    for (i = 0; i <= n; i++) {
      t = i / n; w = Wd * Math.pow(Math.sin(Math.PI * t), .72);
      if (lobed && t > .16 && t < .93) w *= 1 - .6 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 6 + .7)), 7);
      pts.push([w, -t * L]);
    }
    g.beginPath(); g.moveTo(0, 0);
    for (i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]);
    for (i = n; i >= 0; i--) g.lineTo(-pts[i][0], pts[i][1]);
    g.closePath();
  }
  function leaf(x, y, L, Wd, rot, hue, lum, opt) {
    opt = opt || {};
    g.save(); g.translate(x, y); g.rotate(rot * Math.PI / 180);
    leafPath(L, Wd, opt.lobed);
    var gr = g.createLinearGradient(-Wd, 0, Wd, 0);
    gr.addColorStop(0, hsl(hue, 45, lum * .55)); gr.addColorStop(.45, hsl(hue, 48, lum)); gr.addColorStop(1, hsl(hue - 8, 52, lum * 1.45));
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    var hl = g.createRadialGradient(Wd * .45, -L * .6, 2, Wd * .45, -L * .6, L * .6);
    hl.addColorStop(0, 'rgba(255,238,170,' + (opt.spec == null ? .3 : opt.spec) + ')'); hl.addColorStop(1, 'rgba(255,238,170,0)');
    g.fillStyle = hl; g.fillRect(-Wd * 2, -L * 1.2, Wd * 4, L * 1.4);
    g.restore();
    if (!opt.flat) {
      g.strokeStyle = 'rgba(210,255,200,.3)'; g.lineWidth = Math.max(1, L * .012); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L * .94); g.stroke();
      g.strokeStyle = 'rgba(210,255,200,.11)'; g.lineWidth = Math.max(.8, L * .006); g.beginPath();
      for (var v = 1; v < 8; v++) { var yy = -L * v * .11; g.moveTo(0, yy); g.lineTo(Wd * .8, yy - L * .12); g.moveTo(0, yy); g.lineTo(-Wd * .8, yy - L * .12); }
      g.stroke();
    }
    g.restore();
  }
  function frond(x, y, ang, len, hue, lum) {
    var a = ang, cx = x, cy = y, steps = Math.round(len / 5), j;
    for (j = 0; j < steps; j++) {
      a += R(-.01, .035); cx += Math.cos(a) * 5; cy += Math.sin(a) * 5;
      var l = Math.max(6, len * .2 * (1 - j / steps * .8));
      for (var s = -1; s <= 1; s += 2) {
        g.save(); g.translate(cx, cy); g.rotate(a + s * 1.15 + Math.PI / 2);
        g.fillStyle = hsl(hue + R(-6, 6), 46, lum * R(.8, 1.35)); g.beginPath(); g.ellipse(0, -l * .5, l * .17, l * .5, 0, 0, 7); g.fill(); g.restore();
      }
    }
  }
  function vine(x, L, hue, lum, size) {
    var cx = x, cy = -6, j, n = Math.round(L / 14);
    g.strokeStyle = hsl(hue, 40, lum * .8); g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy);
    var pts = [];
    for (j = 0; j < n; j++) { cx += R(-5, 5); cy += 14; g.lineTo(cx, cy); pts.push([cx, cy]); }
    g.stroke();
    pts.forEach(function (p, j) { var side = j % 2 ? 1 : -1; leaf(p[0], p[1], size * R(.8, 1.2), size * .42, side * R(55, 100) + 180, hue + R(-6, 8), lum * R(.9, 1.4), { flat: true, spec: .25 }); });
  }
  function pot(x, y, w, h, tone) {
    var gr = g.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, hsl(16, 55, 16 * tone)); gr.addColorStop(.55, hsl(18, 58, 33 * tone)); gr.addColorStop(1, hsl(22, 60, 45 * tone));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + w * .72, y + h); g.lineTo(x - w * .72, y + h); g.closePath(); g.fill();
    g.fillStyle = hsl(20, 55, 38 * tone); g.fillRect(x - w - 3, y - h * .16, w * 2 + 6, h * .2);
    g.fillStyle = 'rgba(255,220,160,.25)'; g.fillRect(x - w - 3, y - h * .16, w * 2 + 6, 2);
  }
  /* sky / base */
  var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#173c3d'); bg.addColorStop(.5, '#0f2b29'); bg.addColorStop(1, '#06140f');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  var gl = g.createRadialGradient(1200, -40, 10, 1200, -40, 760); gl.addColorStop(0, 'rgba(255,232,170,.95)'); gl.addColorStop(.25, 'rgba(255,205,130,.42)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = gl; g.fillRect(0, 0, W, H);
  var gl2 = g.createRadialGradient(260, 30, 10, 260, 30, 520); gl2.addColorStop(0, 'rgba(130,230,210,.34)'); gl2.addColorStop(1, 'rgba(130,230,210,0)');
  g.fillStyle = gl2; g.fillRect(0, 0, W, H);
  layer(1.6, function () {  for (i = -9; i <= 9; i++) {
    var bx = 800 + i * 170, tx = 800 + i * 70;
    g.strokeStyle = 'rgba(7,22,20,.9)'; g.lineWidth = 9; g.beginPath(); g.moveTo(bx, -10); g.lineTo(tx, 190); g.stroke();
    g.strokeStyle = 'rgba(255,226,170,.32)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bx + 4, -10); g.lineTo(tx + 3, 190); g.stroke();
  }
  [60, 120].forEach(function (yy) { g.strokeStyle = 'rgba(7,22,20,.85)'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy + 8); g.stroke(); g.strokeStyle = 'rgba(255,226,170,.22)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, yy - 3); g.lineTo(W, yy + 5); g.stroke(); });
  });
  layer(18, function () {  for (i = 0; i < 34; i++) {
    var fx = R(-60, W + 60), fy = R(40, H), lit = fx > 800 ? 1 : .6;
    leaf(fx, fy, R(160, 300), R(60, 120), R(-90, 90), R(140, 158), R(13, 22) * lit + 5, { lobed: i % 3 === 0, spec: .12, flat: true });
  }
  });
  layer(5, function () {  for (i = 0; i < 18; i++) vine(R(0, W), R(70, 230), R(130, 150), R(18, 30), R(30, 54));
  for (i = 0; i < 14; i++) leaf(R(0, W), R(150, H + 30), R(150, 250), R(50, 90), R(-60, 60), R(135, 152), R(17, 28), { lobed: i % 2 === 0, spec: .2 });
  });
  layer(2, function () {  var sh = g.createLinearGradient(0, 356, 0, 384); sh.addColorStop(0, '#6b4a30'); sh.addColorStop(.12, '#4a3120'); sh.addColorStop(1, '#1a0f08');
  g.fillStyle = sh; g.fillRect(0, 358, W, 30);
  g.fillStyle = 'rgba(255,215,150,.35)'; g.fillRect(0, 358, W, 2);
  [[230, 40, 54, 1], [520, 34, 46, .9], [1010, 44, 58, 1.05], [1330, 36, 48, .95], [1500, 30, 40, .85]].forEach(function (p, j) {
    for (var q = 0; q < 6; q++) leaf(p[0] + R(-12, 12), 358 - p[2] * .1, R(80, 150), R(24, 40), R(-48, 48), R(130, 150), R(20, 32), { lobed: q % 3 === 0, spec: .3 });
    pot(p[0], 358 - p[2], p[1], p[2], p[3]);
  });
  });
  layer(0.9, function () {  [[140, H + 20, 320, 140, -22], [1450, H + 10, 340, 150, 18], [760, H + 30, 260, 110, -4], [1050, H + 20, 230, 100, 24]].forEach(function (m, j) {
    leaf(m[0], m[1], m[2], m[3], m[4], 146 + j * 2, 19 + j, { lobed: true, spec: .34 });
  });
  for (i = 0; i < 9; i++) frond(R(380, 1220), H + 10, -Math.PI / 2 + R(-.7, .7), R(110, 190), R(128, 148), R(21, 33));
  });
  layer(11, function () {  [[-20, H + 60, 420, 190, 20], [1630, H + 50, 430, 190, -22], [420, H + 80, 300, 130, -10], [1210, H + 80, 300, 120, 12]].forEach(function (m) { leaf(m[0], m[1], m[2], m[3], m[4], 150, 12, { lobed: true, flat: true, spec: .08 }); });
  [[-30, -20, 300, 130, 150], [1640, -30, 300, 120, 215]].forEach(function (m) { leaf(m[0], m[1], m[2], m[3], m[4], 148, 11, { flat: true, spec: .06 }); });
  });
  layer(9, function () {  for (k = 0; k < 8; k++) {
    var sx = 1180 + R(-80, 60), ex = sx - 260 - k * 125, wd = R(26, 70), rg = g.createLinearGradient(sx, 0, ex, H);
    rg.addColorStop(0, 'rgba(255,226,160,.26)'); rg.addColorStop(.7, 'rgba(255,215,140,.07)'); rg.addColorStop(1, 'rgba(255,215,140,0)');
    g.fillStyle = rg; g.beginPath(); g.moveTo(sx - 14, -10); g.lineTo(sx + 14, -10); g.lineTo(ex + wd, H + 10); g.lineTo(ex - wd, H + 10); g.closePath(); g.fill();
  }
  }, 'lighter');
  layer(1.6, function () {  for (i = 0; i < 46; i++) {
    var bx2 = R(0, W), by2 = R(10, H * .85), br = R(9, 36), warm = rnd() < .8, col = warm ? '255,214,140' : '150,240,210', ba = R(.07, .2);
    var bgr = g.createRadialGradient(bx2, by2, 0, bx2, by2, br); bgr.addColorStop(0, 'rgba(' + col + ',' + ba * .6 + ')'); bgr.addColorStop(.8, 'rgba(' + col + ',' + ba + ')'); bgr.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = bgr; g.beginPath(); g.arc(bx2, by2, br, 0, 7); g.fill();
    g.strokeStyle = 'rgba(' + col + ',' + ba * 1.4 + ')'; g.lineWidth = 1.3; g.beginPath(); g.arc(bx2, by2, br * .86, 0, 7); g.stroke();
  }
  }, 'lighter');
  layer(0.7, function () {  for (i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,236,190,' + R(.25, .75).toFixed(2) + ')'; g.beginPath(); g.arc(R(0, W), R(0, H), R(.8, 2.3), 0, 7); g.fill(); }
  }, 'lighter');
    /* mist + grade */
  var ms = g.createLinearGradient(0, H * .45, 0, H); ms.addColorStop(0, 'rgba(150,205,185,0)'); ms.addColorStop(1, 'rgba(150,205,185,.2)');
  g.fillStyle = ms; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(20,110,100,.42)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  var vg = g.createRadialGradient(W / 2, H * .48, H * .35, W / 2, H * .48, W * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  /* film grain */
  var im = g.getImageData(0, 0, W, H), d = im.data;
  for (i = 0; i < d.length; i += 4) { var n = (rnd() - .5) * 15; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  return c.toDataURL('image/jpeg', .9);
}
var _ghCache = null;
Object.defineProperty(COVERS, 'gh', { enumerable: true, configurable: true, get: function () { if (!_ghCache) _ghCache = 'url("' + ghPhoto() + '")'; return _ghCache; } });

/* clock / weather / progress widgets */
var WX = [['월', '☀️', 14, 6], ['화', '⛅', 12, 5], ['수', '🌧️', 9, 4], ['목', '☁️', 10, 3], ['금', '🌤️', 13, 5]];
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function todoStats() {
  var t = 0, d = 0;
  Object.keys(S.pages).forEach(function (id) { (S.pages[id].blocks || []).forEach(function (b) { if (b.type === 'todo') { t++; if (b.checked) d++; } }); });
  return { t: t, d: d };
}
function widgetEl(b) {
  var g = el('div', 'wgrid');
  var ck = el('div', 'wcard wclock'); ck.append(txt('div', 'tm', '--:--:--'), txt('div', 'dt', ''));
  var wx = el('div', 'wcard wwx'), top = el('div', 'wxtop');
  var city = txt('span', 'wxcity', b.city || '서울'); city.contentEditable = 'true'; city.spellcheck = false; city.title = '도시 이름 바꾸기';
  city.oninput = function () { b.city = city.textContent; touch(); };
  city.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); city.blur(); } };
  top.append(city, txt('span', 'wxnow', '12°C'), txt('span', 'wxsample', '예시 데이터'));
  var days = el('div', 'wxdays');
  WX.forEach(function (d) { var c = el('div', 'wxd'); c.append(txt('div', '', d[0]), txt('div', 'wxi', d[1]), txt('div', 'wxt', d[2] + '° / ' + d[3] + '°')); days.append(c); });
  wx.append(top, days);
  var st = todoStats(), pr = el('div', 'wcard wprog'), pct = st.t ? Math.round(st.d * 100 / st.t) : 0;
  var bar = el('div', 'bar'), fill = el('i'); fill.style.width = pct + '%'; bar.append(fill);
  pr.append(txt('div', 'wpt', '할 일 진행률'), txt('div', 'wpn', pct + '%'), bar, txt('div', 'wpd', st.t ? (st.d + ' / ' + st.t + ' 완료') : '할 일 블록이 없어요'));
  g.append(ck, wx, pr);
  tickClock();
  return g;
}
function tickClock() {
  var n = new Date(), ds = n.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  [].forEach.call(document.querySelectorAll('.wclock'), function (c) {
    c.querySelector('.tm').textContent = pad2(n.getHours()) + ':' + pad2(n.getMinutes()) + ':' + pad2(n.getSeconds());
    c.querySelector('.dt').textContent = ds;
  });
}
setInterval(tickClock, 1000);

function makeDash() {
  var h = mk(null, { title: '나의 생산성 관리 시스템', icon: '🪴', cover: 'gh' });
  var tasks = mk(h.id, Object.assign({ title: '오늘의 할 일', icon: '✅' }, dbDefaults('board')));
  var stId = tasks.props[0].id, dtId = tasks.props[1].id;
  [['기획서 초안 쓰기', '진행 중'], ['공부 1시간', '할 일'], ['메일 정리', '완료']].forEach(function (r2, i) {
    var v = {}; v[stId] = r2[1]; v[dtId] = '2026-11-2' + (5 + i); mk(tasks.id, { title: r2[0], vals: v });
  });
  var goals = mk(h.id, { title: '목표 노트', icon: '🎯' });
  goals.blocks = [bk('p', '이번 달 목표를 적어보세요.')];
  h.blocks = [
    bk('widgets'),
    bk('h2', '오늘의 집중'),
    bk('todo', '가장 중요한 일 1개 끝내기'), bk('todo', '운동 또는 산책 20분'), bk('todo', '내일 계획 3줄 쓰기'),
    bk('callout', '시계·날씨 위젯은 <code>/</code> 메뉴의 "위젯"으로 어느 페이지에나 넣을 수 있어요. 날씨는 예시 데이터입니다.', { icon: '🌿' }),
    bk('h2', '프로젝트'),
    bk('page', '', { ref: tasks.id }), bk('page', '', { ref: goals.id }),
    bk('p', '')
  ];
  S.theme = 'green'; S.expanded[h.id] = true;
  open(h.id); toast('대시보드 홈을 만들고 온실 테마로 바꿨어요');
}
$('#newDash').onclick = makeDash;


buildAqua();
applyTheme(); render();
if (window.ResizeObserver) new ResizeObserver(function () { layoutWin(); }).observe($('#main'));
})();
