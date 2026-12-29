var $ = function (i) { return document.getElementById(i); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('wif-' + k)); localStorage.setItem('wif-' + k, JSON.stringify(v)); return true; } catch (e) { return null; } }
// 12'7", 12 7, 12.5ft, 151, 60cm -> inches
function len(t) { t = String(t).trim().toLowerCase().replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"'); var m;
  if ((m = t.match(/^([\d.]+)\s*cm$/))) return m[1] / 2.54; if ((m = t.match(/^([\d.]+)\s*m$/))) return m[1] * 39.37;
  if ((m = t.match(/^([\d.]+)\s*(?:'|ft|feet)\s*(?:([\d.]+)\s*(?:"|''|in|inches)?)?$/)) || (m = t.match(/^(\d+)\s+([\d.]+)$/))) return m[1]*12 + (+m[2]||0);
  return (m = t.match(/^([\d.]+)\s*(?:"|''|in|inches)?$/)) ? +m[1] : NaN; }
function ftin(v) { if (v < 24) return Math.round(v*100)/100 + '"'; v = Math.round(v*4)/4; var f = Math.floor(v/12), i = Math.round((v - f*12)*4)/4; return f + "'" + (i ? ' ' + i + '"' : ''); }

var S = {view:'room', edit:false, sel:null, fi:0, min:24, list:'must', at:{}, corner:null, scale:null};
var places = {}, order = PLACES.map(function (p) { return p.id; }), defs = {}, mine = {};
PLACES.forEach(function (p) { places[p.id] = clone(p); });
function redefs() { defs = {}; PIECES.forEach(function (p) { defs[p.id] = p; }); Object.keys(mine).forEach(function (k) { if (!mine[k].gone) defs[k] = mine[k]; }); }
function P() { return places[S.place]; } function F() { return P().floors[S.fi] || P().floors[0]; }
function here() { return P().layout.filter(function (i) { return i.f === S.fi && defs[i.id]; }); }
function inst(id) { return P().layout.filter(function (i) { return i.id === id; })[0]; }

// ---------- keeping things: this browser right away, the page's private store when it's there ----------
var db = null, assets = null, stamps = store('stamps') || {}, timers = {};
function adopt(key, v) { var k = key.split('/'); if (k[0] === 'places') { places[k[1]] = v; if (order.indexOf(k[1]) < 0) order.push(k[1]); } else if (k[0] === 'pieces') mine[k[1]] = v; else if (key === 'prefs/main') { S.min = v.min || 24; S.list = v.list || 'must'; } }
Object.keys(stamps).forEach(function (k) { var v = store(k); if (v) adopt(k, v); }); redefs();
function value(key) { var k = key.split('/'); return k[0] === 'places' ? places[k[1]] : k[0] === 'pieces' ? mine[k[1]] : {min:S.min, list:S.list}; }
function keep(key) { stamps[key] = Date.now(); var success = store(key, value(key)) && store('stamps', stamps);
if (success) unsaved.delete(key); else unsaved.add(key); note(db ? 'Saving' : 'Saved in this browser'); clearTimeout(timers[key]); timers[key] = setTimeout(function () { timers[key] = 0; push(key); }, 500); }
function push(key) { if (!db) return; db.doc(key).set({json:JSON.stringify(value(key)), at:stamps[key]}).then(function () { note('Saved'); }, function () { note('Saved in this browser only'); }); }
var unsaved = new Set();
function note(t) {
 if (unsaved.size) t='Local save failed. Export a copy.'; $('saved').textContent = t; }
(async function () { try {
  if (!window.claude || !claude.use) return; claude.use('assets').then(function (a) { assets = a; }, function () {});
  var x = await claude.use('db'); if (!x) return; db = x;
  ['places', 'pieces', 'prefs'].forEach(function (c) { db.collection(c).onSnapshot(function (snap) {
    var seen = {}, changed = false;
    snap.docs.forEach(function (d) { var key = c + '/' + d.id, r = d.data(); seen[key] = 1; if (timers[key]) return; if ((r.at||0) > (stamps[key]||0)) { try { adopt(key, JSON.parse(r.json)); } catch (e) { return; } stamps[key] = r.at; store(key, value(key)); changed = true; } else if ((r.at||0) < stamps[key] && !(snap.metadata && snap.metadata.fromCache)) push(key); });
    if (!(snap.metadata && snap.metadata.fromCache)) Object.keys(stamps).forEach(function (k) { if (k.indexOf(c + '/') === 0 && !seen[k] && !timers[k]) push(k); });
    if (changed) { store('stamps', stamps); redefs(); if (!places[S.place] || places[S.place].gone) S.place = order[0]; if (!drag) draw(); }
  }, function () { note('Saved in this browser only'); }); });
} catch (e) { note('Saved in this browser only'); } })();

// ---------- undo ----------
var past = [], last = null;
$('backup').onclick = function(){
 var link=document.createElement('a');
 var url=URL.createObjectURL(new Blob([JSON.stringify({version:1,places:places,pieces:mine,preferences:value('prefs/main'),undo:past})],{type:'application/json'}));
 link.href=url; link.download='FloorPlans.json'; link.click(); setTimeout(function(){URL.revokeObjectURL(url)},2000)
};
function mark() { last = JSON.stringify(P()); }
function commit() { if (last && last !== JSON.stringify(P())) { past.push([S.place, last]); if (past.length > 80) past.shift(); keep('places/' + S.place); } mark(); draw(); }
function undo() { var u = past.pop(); if (!u) return; places[u[0]] = JSON.parse(u[1]); S.place = u[0]; S.sel = null; S.fi = Math.min(S.fi, P().floors.length-1); keep('places/' + S.place); mark(); draw(); }

// ---------- the board ----------
var svg = $('svg'), cam = $('cam'), V = {x:0, y:0, k:1};
function setCam() { cam.setAttribute('transform', 'scale(' + V.k + ') translate(' + -V.x + ' ' + -V.y + ')'); }
function bounds() { var b = [1e9,1e9,-1e9,-1e9]; F().rooms.forEach(function (r) { var q = GEO.box(r.p); b = [Math.min(b[0],q[0]), Math.min(b[1],q[1]), Math.max(b[2],q[2]), Math.max(b[3],q[3])]; }); return b[0] > 1e8 ? [0,0,240,240] : b; }
function fit() { var b = bounds(), W = svg.clientWidth || 600, H = svg.clientHeight || 500, t = $('top').offsetHeight + (innerWidth <= 860 ? 20 : 34), m = innerWidth <= 860 ? 12 : 26; var bt = innerWidth <= 860 ? 62 : 72; V.k = Math.min((W-2*m)/(b[2]-b[0]), (H-t-bt)/(b[3]-b[1])); V.k = Math.max(.3, Math.min(V.k, 8)); V.x = (b[0]+b[2])/2 - W/2/V.k; V.y = (b[1]+b[3])/2 - (t + (H-t-bt)/2)/V.k; setCam(); }
function zoom(f, cx, cy) { var r = svg.getBoundingClientRect(); if (cx == null) { cx = r.left + r.width/2; cy = r.top + r.height/2; } cx -= r.left; cy -= r.top; var k = Math.max(.3, Math.min(14, V.k*f)); V.x += cx/V.k - cx/k; V.y += cy/V.k - cy/k; V.k = k; setCam(); board(); }
function at(e) { var r = svg.getBoundingClientRect(); return [(e.clientX-r.left)/V.k + V.x, (e.clientY-r.top)/V.k + V.y]; }
function pathOf(p) { return 'M' + p.map(function (v) { return v[0].toFixed(1) + ' ' + v[1].toFixed(1); }).join('L') + 'Z'; }
function txt(cls, x, y, size, t, more) { return '<text class="' + cls + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + size.toFixed(1) + '"' + (more||'') + '>' + esc(t) + '</text>'; }
function isSel(t, i) { return S.sel && S.sel.t === t && S.sel.i === i; }
var issues = [];

function board() {
  var f = F(), o = '', u = 1/V.k, fs = 13*u;
  if (f.pic && f.pic.src) o += '<image href="' + esc(f.pic.src) + '" x="' + f.pic.x + '" y="' + f.pic.y + '" width="' + f.pic.w + '" height="' + f.pic.w*f.pic.ratio + '" opacity="' + (S.edit ? 1 : 0) + '" data-pic="1"/>';
  var thru = f.pic && S.edit ? ' style="fill-opacity:.35"' : '';
  f.blocks.forEach(function (b, i) { if (b.k === 'out') o += '<rect class="out" data-b="' + i + '" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '"/>'; });
  f.rooms.forEach(function (r, i) { o += '<path class="wl' + (isSel('room', i) && S.edit ? ' selr' : '') + '" d="' + pathOf(r.p) + '"/>'; });
  f.rooms.forEach(function (r, i) { o += '<path class="rm" data-r="' + i + '"' + thru + ' d="' + pathOf(r.p) + '"/>'; });
  f.blocks.forEach(function (b, i) { if (b.k === 'out') { if (b.label) o += txt('nm o', b.x+b.w/2, b.y+b.h/2+fs/3, fs, b.label); return; }
    var cls = {fixed:'fix', closet:'closet', stairs:'fix', void:'void', low:'low'}[b.k];
    o += '<rect class="' + cls + (isSel('block', i) && S.edit ? ' selr" stroke-width="' + 3*u : '') + '" data-b="' + i + '" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '"' + thru + '/>';
    if (b.k === 'stairs') o += stairs(b); 
    else if (b.label && b.label.length*fs*.5 < b.w+4 && b.h > fs) o += txt('nm' + (b.k==='closet'||b.k==='void' ? ' o' : ''), b.x+b.w/2, b.y+b.h/2+fs/3, fs, b.label);
    else if (b.label && b.label.length*fs*.5 < b.h+4 && b.w > fs) o += txt('nm' + (b.k==='closet'||b.k==='void' ? ' o' : ''), 0, fs/3, fs, b.label, ' transform="translate(' + (b.x+b.w/2) + ' ' + (b.y+b.h/2) + ') rotate(-90)"').replace('x="0.0" y="' + (fs/3).toFixed(1) + '"', 'x="0" y="' + (fs/3).toFixed(1) + '"'); });
  f.opens.forEach(function (q, i) { o += opening(q, i); });
  if (!S.edit) f.rooms.forEach(function (r) { var c = labelAt(r); var w = r.name.split(' '), ls = r.name.length > 14 ? [w.slice(0, Math.ceil(w.length/2)).join(' '), w.slice(Math.ceil(w.length/2)).join(' ')] : [r.name]; ls.forEach(function (s, n) { o += txt('nm', c[0], c[1]+(n-(ls.length-1)/2)*fs*1.2, fs*1.05, s); }); });
  issues = GEO.check(P(), S.fi, here(), defs, S.min);
  here().forEach(function (i) { o += pieceArt(i); });
  o += '<g id="dims">' + dims() + '</g>';
  issues.forEach(function (m) { if (m.at && m.width >= 3) { var R = 15*u; o += '<circle class="pin" cx="' + m.at[0] + '" cy="' + m.at[1] + '" r="' + R + '"/>' + txt('pint', m.at[0], m.at[1]+4.5*u, 13*u, Math.round(m.width) + '"'); } });
  if (S.edit) o += handles(u);
  if (S.scale) o += S.scale.map(function (p) { return '<circle class="hnd" cx="' + p[0] + '" cy="' + p[1] + '" r="' + 5*u + '"/>'; }).join('') + (S.scale[1] ? '<path class="dim" style="stroke:var(--red);stroke-width:' + 3*u + '" d="M' + S.scale[0] + 'L' + S.scale[1] + '"/>' : '');
  var foc = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-p');
  cam.innerHTML = o; if (foc) { var e = cam.querySelector('[data-p="' + CSS.escape(foc) + '"]'); if (e) e.focus({preventScroll:true}); }
}
function labelAt(r) { // roomiest point of a room, away from fixed things
  var b = GEO.box(r.p), best = [-1, (b[0]+b[2])/2, (b[1]+b[3])/2], f = F();
  for (var y=b[1]+10; y<b[3]; y+=14) for (var x=b[0]+10; x<b[2]; x+=14) if (GEO.inside(r.p, x, y)) { var d = 1e9; r.p.forEach(function (a, i) { d = Math.min(d, GEO.segDist([x,y], [a, r.p[(i+1)%r.p.length]])); }); f.blocks.forEach(function (k) { if (k.k!=='low' && k.k!=='out') d = Math.min(d, Math.hypot(Math.max(k.x-x,0,x-k.x-k.w), Math.max(k.y-y,0,y-k.y-k.h))); }); here().forEach(function (i) { var q = GEO.box(GEO.outline(defs[i.id], i)); d = Math.min(d, Math.hypot(Math.max(q[0]-x,0,x-q[2])/2, Math.max(q[1]-y,0,y-q[3])*1.6)); }); if (Math.min(d, 60) > best[0]) best = [Math.min(d, 60), x, y]; }
  return [best[1], best[2]];
}
function stairs(b) { var o = '', i, n;
  if (b.spiral) { var cx=b.x+b.w/2, cy=b.y+b.h/2, r=Math.min(b.w,b.h)/2-1; for (i=0;i<12;i++) o += 'M' + cx + ' ' + cy + 'L' + (cx+r*Math.cos(i*Math.PI/6)) + ' ' + (cy+r*Math.sin(i*Math.PI/6)); return '<circle class="step" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/><path class="step" d="' + o + '"/>'; }
  if (b.foot==='e'||b.foot==='w') { n=Math.round(b.w/10); for (i=1;i<n;i++) o += 'M' + (b.x+i*b.w/n) + ' ' + b.y + 'v' + b.h; } else { n=Math.round(b.h/10); for (i=1;i<n;i++) o += 'M' + b.x + ' ' + (b.y+i*b.h/n) + 'h' + b.w; }
  return '<path class="step" d="' + o + '"/>'; }
function opening(q, i) { var h = q.dir==='h', r = GEO.openRect(q, 3.2), o = '<path class="win' + (isSel('open', i) && S.edit ? ' selr" stroke-width="2' : '') + '" data-o="' + i + '" d="' + pathOf(r) + '"/>';
  if (q.t === 'window') o += '<path class="winl" d="' + (h ? 'M' + (q.x-q.len/2) + ' ' + q.y + 'h' + q.len : 'M' + q.x + ' ' + (q.y-q.len/2) + 'v' + q.len) + '"/>';
  if (q.t === 'slide') o += '<path class="leaf" d="' + (h ? 'M' + (q.x-q.len/2) + ' ' + (q.y-1.2) + 'h' + q.len*.55 + 'M' + (q.x-q.len*.05) + ' ' + (q.y+1.2) + 'h' + q.len*.55 : 'M' + (q.x-1.2) + ' ' + (q.y-q.len/2) + 'v' + q.len*.55 + 'M' + (q.x+1.2) + ' ' + (q.y-q.len*.05) + 'v' + q.len*.55) + '"/>';
  var s = GEO.swing(q); if (s) o += '<path class="swing" d="' + pathOf(s) + '"/><path class="leaf" d="M' + s[0] + 'L' + s[s.length-1] + '"/>';
  if (S.edit) o += '<path data-o="' + i + '" fill="transparent" d="' + pathOf(GEO.openRect(q, 9)) + '"/>';
  return o; }
function pieceArt(i) { var d = defs[i.id], w = i.w||d.w, dd = i.d||d.d, bad = issues.some(function (m) { return m.sev==='bad' && m.ids.indexOf(i.id)>=0; }), sel = isSel('piece', i.id), u = 1/V.k, short = d.s || (d.own ? d.name.slice(0,14) : d.name.split(' ')[0]), fs = 13*u, k = Math.min(w, dd) < 15*u && !sel;
  var big = Math.max(w, dd) > short.length*7.5*u && Math.min(w,dd) > 16*u && !d.round;
  return '<g class="pc' + (bad?' bad':'') + (sel?' sel':'') + '" data-p="' + esc(i.id) + '" tabindex="0" role="button" aria-label="' + esc(d.name + ', ' + ftin(w) + ' by ' + ftin(dd) + (bad ? ', has a problem' : '')) + '" transform="translate(' + i.x + ' ' + i.y + ') rotate(' + i.rot + ')' + (i.flip ? ' scale(-1 1)' : '') + '">' + ART.top(d, w, dd) + '<rect x="' + (-w/2-6*u) + '" y="' + (-dd/2-6*u) + '" width="' + (w+12*u) + '" height="' + (dd+12*u) + '" fill="transparent" style="' + (d.poly || !k ? 'pointer-events:none' : '') + '"/>' + (big ? '<g pointer-events="none" transform="' + (i.flip?'scale(-1 1) ':'') + (d.poly ? 'translate(' + (i.flip?1:-1)*w*.16 + ' ' + -dd*.22 + ') ' : '') + 'rotate(' + (i.rot===180 ? 180 : i.rot===270 ? 180 : 0) + ')' + (dd > w*1.3 && w < short.length*7.5*u ? ' rotate(-90)' : '') + '"><text text-anchor="middle" y="' + fs*.35 + '" font-size="' + fs + '" font-weight="600" fill="' + (d.color==='red'||d.color==='brown'||d.color==='ink' ? 'light-dark(#fff,#14232a)' : '#152a31') + '">' + esc(short) + '</text></g>' : '') + '</g>'; }

// Distances from the chosen piece to whatever is next to it.
function dims() { if (S.edit || !S.sel || S.sel.t !== 'piece') return ''; var i = inst(S.sel.i); if (!i || i.f !== S.fi) return '';
  var segs = GEO.walls(F()).slice(), b = GEO.box(GEO.outline(defs[i.id], i)), o = '', u = 1/V.k;
  function add(p) { p.forEach(function (a, n) { segs.push([a, p[(n+1)%p.length]]); }); }
  F().blocks.forEach(function (k) { if (k.k!=='low' && k.k!=='out') add(GEO.rectPoly(k.x,k.y,k.w,k.h)); }); here().forEach(function (j) { if (j !== i) add(GEO.outline(defs[j.id], j)); });
  var me = GEO.outline(defs[i.id], i);
  [[0,-1],[0,1],[1,-1],[1,1]].forEach(function (s) { var ax=s[0], sg=s[1], lo=b[1-ax]+.5, hi=b[3-ax]-.5, best=1e9, where=0, e=0;
    function on(q, v) { var p0=q[0][1-ax], p1=q[1][1-ax]; return Math.abs(p1-p0)<1e-6 ? (sg>0 ? Math.min(q[0][ax],q[1][ax]) : Math.max(q[0][ax],q[1][ax])) : q[0][ax]+(q[1][ax]-q[0][ax])*(v-p0)/(p1-p0); }
    function edge(v) { var x = null; me.forEach(function (p, n) { var q=[p, me[(n+1)%me.length]], p0=q[0][1-ax], p1=q[1][1-ax]; if (Math.abs(p1-p0) < 1e-6 || v < Math.min(p0,p1) || v > Math.max(p0,p1)) return; var y=on(q, v); if (x == null || (y-x)*sg > 0) x = y; }); return x; }
    segs.forEach(function (q) { var p0=q[0][1-ax], p1=q[1][1-ax], t0=Math.max(lo, Math.min(p0,p1)), t1=Math.min(hi, Math.max(p0,p1)); if (t0 > t1) return;
      var vs = [t0, t1, (t0+t1)/2].concat(me.map(function (p) { return p[1-ax]; }).filter(function (v) { return v > t0 && v < t1; })), got = []; vs.forEach(function (v) { var x = edge(v); if (x != null) got.push([(on(q, v)-x)*sg, v, x]); }); got.sort(function (m, n) { return Math.abs(m[0]-n[0]) < .1 ? Math.abs(m[1]-(t0+t1)/2)-Math.abs(n[1]-(t0+t1)/2) : m[0]-n[0]; }); if (got[0] && got[0][0] > -.6 && got[0][0] < best) { best = got[0][0]; where = got[0][1]; e = got[0][2]; } });
    if (best < 1.6 || best > 400) return; var x1=ax?where:e, y1=ax?e:where, x2=ax?where:e+sg*best, y2=ax?e+sg*best:where;
    o += '<path class="dim" style="stroke-width:' + 1.5*u + '" d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '"/>' + txt('dimt', (x1+x2)/2, (y1+y2)/2+4.5*u, 13*u, ftin(Math.round(best)), ' style="stroke-width:' + 4*u + '"'); });
  return o; }
function handles(u) { var o = '', s = S.sel; if (!s) return o; var f = F();
  if (s.t === 'room' && f.rooms[s.i]) f.rooms[s.i].p.forEach(function (a, n, p) { var b = p[(n+1)%p.length]; o += '<rect class="hnd" data-e="' + n + '" x="' + ((a[0]+b[0])/2-6*u) + '" y="' + ((a[1]+b[1])/2-6*u) + '" width="' + 12*u + '" height="' + 12*u + '"/><circle class="hnd" style="' + (S.corner===n ? 'fill:var(--red)' : '') + '" data-v="' + n + '" cx="' + a[0] + '" cy="' + a[1] + '" r="' + 8*u + '"/>'; });
  if (s.t === 'block' && f.blocks[s.i]) { var b = f.blocks[s.i]; o += '<rect class="hnd" data-c="1" x="' + (b.x+b.w-7*u) + '" y="' + (b.y+b.h-7*u) + '" width="' + 14*u + '" height="' + 14*u + '"/>'; }
  return o; }

// ---------- moving things ----------
var drag = null, fingers = {}, pinch = null;
svg.addEventListener('pointerdown', function (e) {
  fingers[e.pointerId] = e; svg.setPointerCapture(e.pointerId); var ids = Object.keys(fingers);
  if (ids.length === 2) { if (drag && drag.moved) finish(); drag = null; var a=fingers[ids[0]], b=fingers[ids[1]]; pinch = {d:Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY), x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2}; return; }
  var p = at(e), t = e.target;
  if (S.scale) { S.scale.push(p); if (S.scale.length > 2) S.scale = [p]; if (S.scale.length === 2) { board(); panel(); hint('Now type how long that line really is.'); var q = $('scalelen'); if (q) q.focus(); } else board(); return; }
  function g(k) { var x = t.closest('[data-' + k + ']'); return x ? x.getAttribute('data-' + k) : null; }
  drag = {p:p, sx:e.clientX, sy:e.clientY, vx:V.x, vy:V.y, moved:false, kind:'pan'}; if (!last) mark(); var v;
  if (!S.edit) { if ((v = g('p'))) { var i = inst(v); drag.kind = 'piece'; drag.i = i; drag.ox = i.x; drag.oy = i.y; select('piece', v, true); } else drag.clear = true; return; }
  var f = F();
  if ((v = g('v')) != null) { drag.kind='v'; drag.n=+v; S.corner=+v; drag.o=clone(f.rooms[S.sel.i].p); }
  else if ((v = g('e')) != null) { drag.kind='e'; drag.n=+v; drag.o=clone(f.rooms[S.sel.i].p); }
  else if (g('c') != null) { drag.kind='c'; drag.o=clone(f.blocks[S.sel.i]); }
  else if ((v = g('o')) != null) { drag.kind='o'; select('open', +v); drag.o=clone(f.opens[v]); }
  else if ((v = g('b')) != null) { drag.kind='b'; select('block', +v); drag.o=clone(f.blocks[v]); }
  else if ((v = g('r')) != null) { v=+v; var was = isSel('room', v); select('room', v); if (was) { drag.kind='r'; drag.o=clone(f); drag.with = {opens:f.opens.map(function (o) { return f.rooms[v].p.some(function (a,n,p) { return GEO.segDist([o.x,o.y],[a,p[(n+1)%p.length]]) < 6; }); }), blocks:f.blocks.map(function (b) { return GEO.inside(f.rooms[v].p, b.x+b.w/2, b.y+b.h/2); })}; drag.pcs = here().filter(function (i) { return GEO.inside(f.rooms[v].p, i.x, i.y); }).map(function (i) { return [i, i.x, i.y]; }); } }
  else drag.clear = true;
});
function snapTo(v, list, r) { var b = v, d = r; list.forEach(function (q) { if (Math.abs(q-v) < d) { d = Math.abs(q-v); b = q; } }); return b; }
function lines(ax, skip) { var a = []; F().rooms.forEach(function (r, i) { if (i !== skip) r.p.forEach(function (q) { a.push(q[ax], q[ax]-5, q[ax]+5); }); }); return a; }
svg.addEventListener('pointermove', function (e) {
  if (fingers[e.pointerId]) fingers[e.pointerId] = e; var ids = Object.keys(fingers);
  if (pinch && ids.length === 2) { var a=fingers[ids[0]], b=fingers[ids[1]], d=Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY), x=(a.clientX+b.clientX)/2, y=(a.clientY+b.clientY)/2; V.x -= (x-pinch.x)/V.k; V.y -= (y-pinch.y)/V.k; zoom(d/pinch.d, x, y); pinch = {d:d, x:x, y:y}; return; }
  if (!drag) return; if (!drag.moved && Math.hypot(e.clientX-drag.sx, e.clientY-drag.sy) < 5) return; drag.moved = true;
  if (drag.kind === 'pan') { V.x = drag.vx - (e.clientX-drag.sx)/V.k; V.y = drag.vy - (e.clientY-drag.sy)/V.k; setCam(); return; }
  var p = at(e), dx = p[0]-drag.p[0], dy = p[1]-drag.p[1], f = F(), r;
  if (drag.kind === 'piece') { var i = drag.i; i.x = drag.ox+dx; i.y = drag.oy+dy; stick(i); live(i); return; }
  dx = Math.round(dx); dy = Math.round(dy); var near = 7/V.k;
  if (drag.kind === 'v') { r = f.rooms[S.sel.i]; r.p[drag.n] = [snapTo(drag.o[drag.n][0]+dx, lines(0).concat([]), near), snapTo(drag.o[drag.n][1]+dy, lines(1), near)]; }
  if (drag.kind === 'e') { r = f.rooms[S.sel.i]; var n = drag.n, m = (n+1)%r.p.length, A = drag.o[n], B = drag.o[m], hz = Math.abs(A[1]-B[1]) <= Math.abs(A[0]-B[0]), q = hz ? snapTo(A[1]+dy, lines(1, S.sel.i), near)-A[1] : snapTo(A[0]+dx, lines(0, S.sel.i), near)-A[0]; r.p[n] = hz ? [A[0], A[1]+q] : [A[0]+q, A[1]]; r.p[m] = hz ? [B[0], B[1]+q] : [B[0]+q, B[1]]; }
  if (drag.kind === 'c') { f.blocks[S.sel.i].w = Math.max(6, drag.o.w+dx); f.blocks[S.sel.i].h = Math.max(6, drag.o.h+dy); }
  if (drag.kind === 'b') { f.blocks[S.sel.i].x = drag.o.x+dx; f.blocks[S.sel.i].y = drag.o.y+dy; ['x','y'].forEach(function (k, ax) { var b = f.blocks[S.sel.i], s = ax ? b.h : b.w, l = []; f.rooms.forEach(function (r) { r.p.forEach(function (q) { l.push(q[ax], q[ax]-s); }); }); b[k] = snapTo(b[k], l, near); }); }
  if (drag.kind === 'o') hang(f.opens[S.sel.i], drag.o.x+dx, drag.o.y+dy);
  if (drag.kind === 'r') { var o = drag.o, i0 = S.sel.i, bx = GEO.box(o.rooms[i0].p), lx = lines(0, i0), ly = lines(1, i0); var sx = snapTo(bx[0]+dx, lx, near)-bx[0], sy = snapTo(bx[1]+dy, ly, near)-bx[1]; if (sx === dx) sx = snapTo(bx[2]+dx, lx, near)-bx[2]; if (sy === dy) sy = snapTo(bx[3]+dy, ly, near)-bx[3];
    f.rooms[i0].p = o.rooms[i0].p.map(function (q) { return [q[0]+sx, q[1]+sy]; }); f.opens.forEach(function (q, n) { if (drag.with.opens[n]) { q.x=o.opens[n].x+sx; q.y=o.opens[n].y+sy; } }); f.blocks.forEach(function (q, n) { if (drag.with.blocks[n]) { q.x=o.blocks[n].x+sx; q.y=o.blocks[n].y+sy; } }); drag.pcs.forEach(function (q) { q[0].x=q[1]+sx; q[0].y=q[2]+sy; }); }
  board();
});
function hang(o, x, y) { var best = 1e9, f = F(); f.rooms.forEach(function (r) { r.p.forEach(function (a, n) { var b = r.p[(n+1)%r.p.length], h = Math.abs(a[1]-b[1]) < .5, v = Math.abs(a[0]-b[0]) < .5; if (!h && !v) return; var d = GEO.segDist([x,y],[a,b]); if (d < best) { best = d; o.dir = h ? 'h' : 'v'; var k = h ? 0 : 1, lo = Math.min(a[k],b[k])+o.len/2, hi = Math.max(a[k],b[k])-o.len/2, c = lo > hi ? (lo+hi)/2 : Math.max(lo, Math.min(hi, h ? x : y)), mid = [(a[0]+b[0])/2,(a[1]+b[1])/2], out = GEO.inside(r.p, mid[0]+(h?0:1), mid[1]+(h?1:0)) ? -2 : 2; if (h) { o.x = Math.round(c); o.y = a[1]+out; } else { o.y = Math.round(c); o.x = a[0]+out; } if (o.t === 'door' && o.swing) o.swing = o.out ? Math.sign(out) : -Math.sign(out); } }); }); }
function stick(i) { // pull a piece flush to walls and neighbours
  var b = GEO.box(GEO.outline(defs[i.id], i)), near = 7/V.k, xs = [], ys = []; GEO.walls(F()).forEach(function (s) { if (Math.abs(s[0][0]-s[1][0]) < .5 && Math.max(s[0][1],s[1][1]) > b[1] && Math.min(s[0][1],s[1][1]) < b[3]) xs.push(s[0][0]); if (Math.abs(s[0][1]-s[1][1]) < .5 && Math.max(s[0][0],s[1][0]) > b[0] && Math.min(s[0][0],s[1][0]) < b[2]) ys.push(s[0][1]); });
  var gx = snapTo(b[0], xs, near)-b[0] || snapTo(b[2], xs, near)-b[2], gy = snapTo(b[1], ys, near)-b[1] || snapTo(b[3], ys, near)-b[3]; i.x = Math.round((i.x+gx)*4)/4; i.y = Math.round((i.y+gy)*4)/4; }
function live(i) { var e = cam.querySelector('[data-p="' + CSS.escape(i.id) + '"]'); if (!e) return; e.setAttribute('transform', 'translate(' + i.x + ' ' + i.y + ') rotate(' + i.rot + ')' + (i.flip ? ' scale(-1 1)' : '')); var me = GEO.outline(defs[i.id], i, .3), bad = GEO.against(F(), defs[i.id], i).some(function (m) { return m.sev==='bad'; }) || here().some(function (j) { return j!==i && (defs[j.id].on==='wall')===(defs[i.id].on==='wall') && GEO.hit(me, GEO.outline(defs[j.id], j, .3)); }); e.classList.toggle('bad', bad); $('dims').innerHTML = dims(); }
function finish() { commit(); }
function up(e) { delete fingers[e.pointerId]; if (pinch) { if (Object.keys(fingers).length < 2) pinch = null; drag = null; return; } var d = drag; drag = null; if (!d) return; if (d.moved && d.kind !== 'pan') finish(); else if (!d.moved && d.clear && S.sel) { S.sel = null; S.corner = null; draw(); } else if (!d.moved && d.kind !== 'pan') draw(); }
svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
svg.addEventListener('wheel', function (e) { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY*.01), e.clientX, e.clientY); else if (e.deltaMode || (!e.deltaX && Math.abs(e.deltaY) >= 100)) zoom(e.deltaY < 0 ? 1.15 : 1/1.15, e.clientX, e.clientY); else { V.x += e.deltaX/V.k; V.y += e.deltaY/V.k; setCam(); } }, {passive:false});
svg.addEventListener('focusin', function (e) { var g = e.target.closest('[data-p]'); if (g && !isSel('piece', g.getAttribute('data-p')) && !drag) { select('piece', g.getAttribute('data-p')); } });
function select(t, i, quiet) { if (isSel(t, i)) return; S.sel = {t:t, i:i}; S.corner = null; if (!last) mark(); if (quiet) { board(); panel(); } else draw(); }

function turn(i, by) { i.rot = ((i.rot + by) % 360 + 360) % 360; stick(i); commit(); }
document.addEventListener('keydown', function (e) {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || S.view !== 'room') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { S.sel = null; S.scale = null; hint(); draw(); return; } if (!S.sel) return;
  var a = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[e.key], step = e.shiftKey ? 6 : 1, i = S.sel.t === 'piece' && inst(S.sel.i), f = F(); if (!last) mark();
  if (a) { e.preventDefault(); if (i) { i.x += a[0]*step; i.y += a[1]*step; } else if (S.sel.t === 'block') { f.blocks[S.sel.i].x += a[0]*step; f.blocks[S.sel.i].y += a[1]*step; } else if (S.sel.t === 'open') hang(f.opens[S.sel.i], f.opens[S.sel.i].x+a[0]*step, f.opens[S.sel.i].y+a[1]*step); else if (S.sel.t === 'room') { var pp = f.rooms[S.sel.i].p; if (S.corner != null) pp = [pp[S.corner]]; pp.forEach(function (q) { q[0] += a[0]*step; q[1] += a[1]*step; }); } commit(); }
  else if (i && e.key.toLowerCase() === 'r') turn(i, e.shiftKey ? 15 : 90); else if (i && e.key.toLowerCase() === 'f' && defs[i.id].flip) { i.flip = i.flip ? 0 : 1; commit(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); }
});
function remove() { var s = S.sel, f = F(); if (!s) return; if (!last) mark(); if (s.t === 'piece') P().layout = P().layout.filter(function (i) { return i.id !== s.i; }); else if (s.t === 'room' && S.corner != null && f.rooms[s.i].p.length > 3) { f.rooms[s.i].p.splice(S.corner, 1); S.corner = null; commit(); return; } else f[{room:'rooms', open:'opens', block:'blocks'}[s.t]].splice(s.i, 1); S.sel = null; commit(); }

function put(id) { if (!last) mark(); var d = defs[id], s = GEO.spot(P(), d, P().layout, defs, S.min, S.fi, sizeOf(id)) || GEO.spot(P(), d, P().layout, defs, S.min, null, sizeOf(id)); if (!s) { var r = svg.getBoundingClientRect(); s = Object.assign({id:id, f:S.fi, x:Math.round(V.x + r.width/2/V.k), y:Math.round(V.y + r.height/2/V.k), rot:0, flip:0}, sizeOf(id)); hint('No free spot fits the ' + d.name + ', so it\'s in the middle for you to move.'); } else hint(); delete s.s; P().layout.push(s); var other = s.f !== S.fi; S.fi = s.f; S.sel = {t:'piece', i:id}; if (other) fit(); commit(); }
function sizeOf(id) { var d = defs[id], o = d.opts && d.opts[0]; return o ? {id:id, w:o[1], d:o[2]} : {id:id}; }
function putAll() { if (!last) mark(); var out = []; PIECES.concat(Object.values(mine).filter(function (m) { return !m.gone; })).filter(function (d) { return d.on !== 'table' && (d.must || d.own) && !inst(d.id); }).sort(function (a, b) { return b.w*b.d - a.w*a.d; }).forEach(function (d) { var s = GEO.spot(P(), d, P().layout, defs, S.min, null, sizeOf(d.id)); if (s) P().layout.push(s); else out.push(d.name); }); S.sel = null; commit(); hint(out.length ? 'No free spot left for: ' + out.join(', ') + '.' : 'All of your must-haves are in. Drag them where you want them.'); }
var ht; function hint(t) { clearTimeout(ht); $('hint').hidden = !t; $('hint').textContent = t || ''; if (t) ht = setTimeout(function () { $('hint').hidden = true; }, 9000); }

// ---------- side panel ----------
function nameOf(id) { return defs[id] ? defs[id].name : ''; }
function sizeText(d, i) { var w = i && i.w || d.w, dd = i && i.d || d.d; return ftin(w) + ' x ' + ftin(dd) + ', ' + ftin(d.h) + ' high'; }
var word = {found:'Size found', part:'Size partly estimated', guess:'Size is my estimate', own:'Your size'};
function verdict() { var all = []; P().floors.forEach(function (f, n) { GEO.check(P(), n, P().layout.filter(function (i) { return i.f===n; }), defs, S.min).forEach(function (m) { m.f = n; all.push(m); }); }); return all.sort(function (a, b) { return (a.sev==='bad'?0:1) - (b.sev==='bad'?0:1); }); }
function field(id, label, val, more) { return '<label>' + label + '<input id="' + id + '" value="' + esc(val) + '" autocomplete="off"' + (more||'') + '></label>'; }
function pick(id, label, opts, val) { return '<label>' + label + '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0])===String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>'; }
function panel() { var y = $('panel').scrollTop, a = document.activeElement, fid = a && $('panel').contains(a) && a.id; $('panel').innerHTML = S.edit ? editPanel() : roomPanel(); $('panel').scrollTop = y; if (fid && $(fid)) $(fid).focus({preventScroll:true}); }
function roomPanel() {
  var all = verdict(), n = P().layout.filter(function (i) { return defs[i.id]; }).length, h = '', i = S.sel && S.sel.t==='piece' && inst(S.sel.i), d = i && defs[i.id];
  if (d) h += '<section class="sel"><h3>' + esc(d.name) + '</h3><p class="small">' + sizeText(d, i) + '. ' + (d.own ? '' : esc(word[d.size]) + ': ' + esc(d.src) + '.') + (d.note ? ' ' + esc(d.note) : '') + '</p>' + (d.opts ? '<div class="row">' + pick('opt', 'Which size', d.opts.map(function (o, k) { return [k, o[0] + ', ' + o[1] + ' x ' + o[2] + ' in']; }), Math.max(0, d.opts.findIndex(function (o) { return o[1]===i.w && o[2]===i.d; }))) + '</div>' : '') + (d.on==='wall' ? '<div class="row">' + field('zed', 'Height off the floor', ftin(i.z==null?d.z:i.z)) + '</div>' : '') + '<div class="row"><button data-a="turn">Rotate</button><button data-a="tilt">15°</button>' + (d.flip ? '<button data-a="flip">Mirror</button>' : '') + (P().floors.length>1 ? '<button data-a="floor">Move to ' + esc(P().floors[(S.fi+1)%P().floors.length].name.toLowerCase()) + '</button>' : '') + '</div><div class="row" style="margin:0"><button class="link" data-a="life">See it life size</button><button class="link" data-a="del">Take it out</button></div></section>';
  h += '<section><h2>' + (!n ? 'Nothing placed yet' : !all.length ? 'Everything fits' : all.some(function (m) { return m.sev==='bad'; }) ? all.length + (all.length>1 ? ' problems' : ' problem') : all.length + (all.length>1 ? ' things' : ' thing') + ' to check') + '</h2><p class="small">' + (n ? n + ' of your pieces in ' + esc(P().name) + '.' : 'Tap Add on a piece and it goes to the first spot where it fits.') + '</p>' + all.map(function (m, k) { return '<button class="issue ' + m.sev + '" data-i="' + k + '"><b>' + esc(m.ids.map(nameOf).join(' and ') || 'The plan') + '</b> ' + esc(m.text.replace('overlaps', m.ids.length>1 ? 'overlap' : 'overlaps')) + (P().floors.length>1 && m.f !== S.fi ? ' <span class="small">(' + esc(P().floors[m.f].name) + ')</span>' : '') + '</button>'; }).join('') + '</section>';
  var ds = PIECES.concat(Object.keys(mine).filter(function (k) { return !mine[k].gone; }).map(function (k) { return mine[k]; })).filter(function (x) { return x.on !== 'table' && (S.list==='all' || x.must || x.own); });
  h += '<section><div class="row"><h3 style="flex:1;margin:0">Your furniture</h3><button data-a="list" class="' + (S.list==='must'?'on':'') + '">Must-haves</button></div>' + ds.map(function (x) { var p = inst(x.id); return '<div class="piece">' + ART.icon(x) + '<div><b>' + esc(x.name) + '</b><span class="small">' + sizeText(x, p) + (x.size==='guess' ? ' <span class="guess">estimate</span>' : '') + '</span></div>' + (p ? '<button data-find="' + esc(x.id) + '">' + (P().floors.length>1 ? esc(P().floors[p.f].name.split(' ')[0]) : 'Find') + '</button>' : '<button class="go" data-put="' + esc(x.id) + '">Add</button>') + '</div>'; }).join('') + '<div class="row" style="margin:14px 0 0"><button data-a="all">Place all for me</button><button class="link" data-a="clear">Clear this place</button></div></section>';
  h += '<section><details' + (S.adding?' open':'') + '><summary>Add your own piece</summary>' + field('n-name', 'What is it', '', ' maxlength="40"') + '<div class="row" style="margin-top:10px">' + field('n-w', 'Width', '', ' placeholder="60 or 5\' 2"') + field('n-d', 'Depth', '') + field('n-h', 'Height', '') + '</div><div class="row">' + pick('n-on', 'Where it goes', [['floor','On the floor'],['wall','On a wall'],['table','Life Size only']], 'floor') + '<button class="go" data-a="own">Add it</button></div><p class="small" id="n-msg">Plain numbers are inches. 5\' 2, 5ft and 60cm work too.</p>' + Object.keys(mine).filter(function (k) { return !mine[k].gone; }).map(function (k) { return '<div class="row"><span style="flex:1">' + esc(mine[k].name) + '</span><button data-gone="' + esc(k) + '">Delete</button></div>'; }).join('') + '</details></section>';
  h += '<section><h3>About this plan</h3><p class="small">' + esc(P().src || 'You drew this one.') + ' Window sills count as 30 in high until you change them.</p><p class="small">' + (F().ceil ? 'Ceiling ' + ftin(F().ceil) + ' here.' : 'The ceiling height here isn\'t published, so ask on the tour and add it under Edit the rooms.') + '</p><div class="row">' + pick('min', 'Walking space I should keep clear', [[18,'18 in, a squeeze'],[24,'24 in, fine for one person'],[30,'30 in, comfortable'],[36,'36 in, roomy']], S.min) + '</div><div class="row"><button data-a="edit">Edit the rooms</button><button data-a="new">New apartment</button></div></section>';
  return h;
}
function editPanel() { var f = F(), s = S.sel, h = '<section><h2>Edit the rooms</h2><p class="small">Drag walls by the square handles and corners by the round ones. Tap a room, door or counter to change it.</p><div class="row"><button class="go" data-a="done">Done</button></div><div class="row">' + field('pl-name', 'Apartment', P().name) + '</div><div class="row">' + field('fl-name', 'This floor', f.name) + field('fl-ceil', 'Ceiling height', f.ceil ? ftin(f.ceil) : '', ' placeholder="Not known"') + '</div></section>';
  if (s && s.t==='room' && f.rooms[s.i]) { var r = f.rooms[s.i], b = GEO.box(r.p); h += '<section class="sel"><h3>Room</h3><div class="row">' + field('r-name', 'Name', r.name) + pick('r-kind', 'Used as', [['living','Living area'],['bed','Bedroom'],['loft','Loft'],['other','Other']], r.kind) + '</div><div class="row">' + field('r-w', 'Left to right', ftin(b[2]-b[0])) + field('r-h', 'Top to bottom', ftin(b[3]-b[1])) + '</div><div class="row"><button data-a="corner">Add a corner</button><button class="link" data-a="del">' + (S.corner!=null ? 'Delete this corner' : 'Delete room') + '</button></div></section>'; }
  if (s && s.t==='open' && f.opens[s.i]) { var o = f.opens[s.i]; h += '<section class="sel"><h3>' + {door:'Door', slide:'Sliding or closet door', window:'Window', gap:'Open passage'}[o.t] + '</h3><div class="row">' + field('o-name', 'Name', o.name||'') + field('o-len', 'Width', ftin(o.len)) + (o.t==='window' ? field('o-sill', 'Sill height', ftin(o.sill==null?30:o.sill)) : '') + '</div>' + (o.t==='door' ? '<div class="row"><button data-a="hinge">Swap hinge side</button><button data-a="swing">Swing the other way</button><button data-a="entry" class="' + (o.entry?'on':'') + '">Front door</button></div>' : '') + '<button class="link" data-a="del">Delete</button></section>'; }
  if (s && s.t==='block' && f.blocks[s.i]) { var k = f.blocks[s.i]; h += '<section class="sel"><h3>' + {fixed:'Counter or fixture', closet:'Closet or bath', stairs:'Stairs', void:'Open to below', low:'Low ceiling', out:'Balcony or deck'}[k.k] + '</h3><div class="row">' + field('b-label', 'Name', k.label||'') + '</div><div class="row">' + field('b-w', 'Left to right', ftin(k.w)) + field('b-h', 'Top to bottom', ftin(k.h)) + (k.k==='low' ? field('b-hgt', 'Ceiling there', ftin(k.hgt||60)) : '') + (k.k==='stairs' ? field('b-sw', 'Stair width', ftin(k.stairw||34)) : '') + '</div>' + (k.k==='stairs' ? '<div class="row">' + pick('b-foot', 'You step on from the', [['n','top'],['s','bottom'],['w','left'],['e','right']], k.foot) + '<button data-a="spiral" class="' + (k.spiral?'on':'') + '">Spiral</button></div>' : '') + '<button class="link" data-a="del">Delete</button></section>'; }
  h += '<section><h3>Add</h3><div class="row">' + field('a-w', 'Room, left to right', "12'") + field('a-h', 'Top to bottom', "12'") + '<button class="go" data-a="room">Add room</button></div><div class="row">' + [['door','Door'],['slide','Sliding or closet door'],['window','Window'],['gap','Open passage']].map(function (x) { return '<button data-open="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div class="row">' + [['fixed','Counter'],['closet','Closet or bath'],['stairs','Stairs'],['void','Open to below'],['low','Low ceiling'],['out','Balcony']].map(function (x) { return '<button data-block="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></section>';
  h += '<section><h3>Trace a floor plan picture</h3>' + (f.pic ? (S.scale ? '<p class="small">Tap both ends of something whose length is printed on the plan, like one wall.</p>' + (S.scale.length===2 ? '<div class="row">' + field('scalelen', 'Its real length', '', ' placeholder="12\' 7"') + '<button class="go" data-a="scaled">Set scale</button></div>' : '') : '<p class="small">Set the scale, then add rooms over the picture and pull their walls into place.</p><div class="row"><button class="go" data-a="scale">Set the scale</button><button data-a="nopic">Remove picture</button></div>') : '<p class="small">Put in the picture from a listing, mark one known length, and draw over it.</p><button data-a="pic">Choose a picture</button>') + '</section>';
  h += '<section><div class="row"><button data-a="addfloor">Add a floor or loft</button>' + (P().floors.length>1 ? '<button data-a="delfloor">Delete this floor</button>' : '') + '</div><div class="row"><button data-a="copy">Copy this apartment</button>' + (P().real ? '<button data-a="reset">Put back the original plan</button>' : '<button data-a="delplace">' + (S.sure ? 'Tap again to delete' : 'Delete this apartment') + '</button>') + '</div></section>';
  return h; }

function centre() { var r = svg.getBoundingClientRect(); return [Math.round(V.x + r.width/2/V.k), Math.round(V.y + r.height/2/V.k)]; }
function newPlace(from) { var id = 'my' + Date.now().toString(36); places[id] = from || {id:id, name:'New apartment', sub:'', floors:[{name:'Main floor', ceil:null, rooms:[{name:'Living room', kind:'living', p:GEO.rectPoly(0,0,180,144)}], opens:[{t:'door', x:150, y:146, len:36, dir:'h', swing:-1, hinge:1, entry:1, name:'Front door'}], blocks:[]}], layout:[]}; places[id].id = id; delete places[id].real; order.push(id); S.place = id; S.fi = 0; S.sel = null; S.edit = true; mark(); keep('places/' + id); draw(); fit(); }
var act = {
  turn:function () { turn(inst(S.sel.i), 90); }, tilt:function () { turn(inst(S.sel.i), 15); }, flip:function () { var i = inst(S.sel.i); i.flip = i.flip ? 0 : 1; commit(); },
  floor:function () { var i = inst(S.sel.i), to = (S.fi+1)%P().floors.length, rest = P().layout.filter(function (j) { return j!==i; }), s = GEO.spot(P(), defs[i.id], rest, defs, S.min, to, {id:i.id, w:i.w, d:i.d}); if (s) Object.assign(i, {x:s.x, y:s.y, rot:s.rot, flip:s.flip}); else { var b = GEO.box(P().floors[to].rooms[0].p); i.x = (b[0]+b[2])/2; i.y = (b[1]+b[3])/2; } i.f = to; S.fi = to; commit(); fit(); board(); },
  life:function () { showLife(S.sel.i); }, del:remove, all:putAll, clear:function () { mark(); P().layout = []; S.sel = null; commit(); hint('Cleared. Undo brings it back.'); }, list:function () { S.list = S.list==='must' ? 'all' : 'must'; keep('prefs/main'); panel(); },
  edit:function () { S.edit = true; S.sel = null; draw(); }, done:function () { S.edit = false; S.sel = null; S.scale = null; hint(); draw(); }, 'new':function () { newPlace(); },
  own:function () { var n = $('n-name').value.trim(), w = len($('n-w').value), d = len($('n-d').value), h = len($('n-h').value), on = $('n-on').value; if (!n || !(w>0) || !(d>0) || !(h>0)) { $('n-msg').textContent = 'It needs a name and three sizes, like 60 or 5\' 2.'; return; } var id = 'own' + Date.now().toString(36); mine[id] = {id:id, own:1, name:n, w:w, d:d, h:h, kind:'box', color:['yellow','teal','red','brown'][Object.keys(mine).length%4], on:on, z:54, room:'any', size:'own'}; keep('pieces/' + id); redefs(); if (on === 'table') { showLife(id); return; } put(id); },
  corner:function () { var p = F().rooms[S.sel.i].p, b = 0, l = 0; p.forEach(function (a, i) { var n = p[(i+1)%p.length], d = Math.hypot(a[0]-n[0], a[1]-n[1]); if (d > l) { l = d; b = i; } }); var a = p[b], n = p[(b+1)%p.length]; p.splice(b+1, 0, [Math.round((a[0]+n[0])/2), Math.round((a[1]+n[1])/2)]); S.corner = b+1; commit(); },
  hinge:function () { var o = F().opens[S.sel.i]; o.hinge = -(o.hinge||-1); commit(); }, swing:function () { var o = F().opens[S.sel.i]; o.swing = -(o.swing||1); o.out = !o.out; commit(); }, entry:function () { P().floors.forEach(function (f) { f.opens.forEach(function (o) { delete o.entry; }); }); F().opens[S.sel.i].entry = 1; commit(); }, spiral:function () { var b = F().blocks[S.sel.i]; b.spiral = b.spiral ? 0 : 1; commit(); },
  room:function () { var w = len($('a-w').value), h = len($('a-h').value); if (!(w>12) || !(h>12)) { hint('Type both sizes, like 12\' 7.'); return; } var b = bounds(), none = !F().rooms.length; F().rooms.push({name:'Room', kind:'living', p:none ? GEO.rectPoly(0,0,w,h) : GEO.rectPoly(b[2]+5, b[1], w, h)}); S.sel = {t:'room', i:F().rooms.length-1}; commit(); fit(); board(); },
  pic:function () { $('file').click(); }, nopic:function () { delete F().pic; S.scale = null; commit(); }, scale:function () { S.scale = []; hint('Tap one end of a wall whose length you know.'); panel(); },
  scaled:function () { var v = len($('scalelen').value), a = S.scale[0], b = S.scale[1], d = Math.hypot(a[0]-b[0], a[1]-b[1]); if (!(v>0) || d<1) { hint('Type the length, like 12\' 7.'); return; } var k = v/d, q = F().pic; q.w *= k; q.x = 0; q.y = 0; S.scale = null; commit(); picView(); hint('The picture is at true scale now.'); },
  addfloor:function () { P().floors.push({name:'Loft', ceil:null, rooms:[{name:'Loft', kind:'loft', p:GEO.rectPoly(0,0,144,120)}], opens:[], blocks:[]}); S.fi = P().floors.length-1; S.sel = null; commit(); fit(); board(); }, delfloor:function () { P().floors.splice(S.fi, 1); P().layout = P().layout.filter(function (i) { return i.f!==S.fi; }).map(function (i) { if (i.f>S.fi) i.f--; return i; }); S.fi = 0; S.sel = null; commit(); fit(); board(); hint('Deleted. Undo brings it back.'); },
  copy:function () { var c = clone(P()); c.name += ' copy'; newPlace(c); }, reset:function () { var o = clone(PLACES.filter(function (p) { return p.id===S.place; })[0]); o.layout = P().layout; mark(); places[S.place] = o; S.sel = null; S.fi = Math.min(S.fi, o.floors.length-1); commit(); fit(); board(); hint('Original plan is back. Your furniture stayed.'); },
  delplace:function () { if (!S.sure) { S.sure = 1; panel(); setTimeout(function () { S.sure = 0; }, 4000); return; } S.sure = 0; var id = S.place; places[id].gone = 1; keep('places/' + id); order = order.filter(function (x) { return x!==id; }); S.place = order[0]; S.fi = 0; S.sel = null; S.edit = false; last = null; draw(); fit(); board(); }
};
$('panel').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var k = b.dataset; if (!last) mark();
  if (k.a) act[k.a](); else if (k.put) put(k.put); else if (k.find) { S.fi = inst(k.find).f; S.sel = {t:'piece', i:k.find}; draw(); if (innerWidth <= 860) $('panel').scrollTop = 0; }
  else if (k.i != null) { var m = verdict()[k.i]; S.fi = m.f; S.sel = m.ids[0] ? {t:'piece', i:m.ids[0]} : null; draw(); }
  else if (k.gone) { mine[k.gone].gone = 1; keep('pieces/' + k.gone); redefs(); draw(); }
  else if (k.open) { var c = centre(), o = {t:k.open, x:c[0], y:c[1], len:{door:32, slide:60, window:48, gap:60}[k.open], dir:'h', swing:k.open==='door' ? 1 : 0, hinge:-1}; if (k.open==='window') o.sill = 30; hang(o, c[0], c[1]); F().opens.push(o); S.sel = {t:'open', i:F().opens.length-1}; commit(); }
  else if (k.block) { var q = centre(), z = {fixed:[60,25,'Counter'], closet:[48,26,'Closet'], stairs:[36,100,'Stairs'], void:[96,96,'Open to below'], low:[48,96,'Low'], out:[96,54,'Balcony']}[k.block]; F().blocks.push(Object.assign({k:k.block, label:z[2], x:q[0]-z[0]/2, y:q[1]-z[1]/2, w:z[0], h:z[1]}, k.block==='stairs' ? {foot:'s', stairw:34} : k.block==='low' ? {hgt:60} : {})); S.sel = {t:'block', i:F().blocks.length-1}; commit(); } });
$('panel').addEventListener('change', function (e) { var t = e.target, v = t.value, L = len(v), f = F(), s = S.sel, x = s && (s.t==='room' ? f.rooms[s.i] : s.t==='open' ? f.opens[s.i] : s.t==='block' ? f.blocks[s.i] : inst(s.i)); if (!last) mark();
  function n(k, o, min) { if (L >= (min||1)) o[k] = L; }
  switch (t.id) {
    case 'min': S.min = +v; keep('prefs/main'); draw(); return; case 'opt': var o = defs[x.id].opts[v]; x.w = o[1]; x.d = o[2]; stick(x); break; case 'zed': if (L >= 0) x.z = L; break;
    case 'pl-name': P().name = v.trim() || P().name; break; case 'fl-name': f.name = v.trim() || f.name; break; case 'fl-ceil': f.ceil = L > 0 ? L : null; break;
    case 'r-name': x.name = v; break; case 'r-kind': x.kind = v; break; case 'r-w': case 'r-h': if (L > 6) { var ax = t.id==='r-w' ? 0 : 1, b = GEO.box(x.p), k = L/(b[ax+2]-b[ax]); x.p.forEach(function (q) { q[ax] = b[ax] + (q[ax]-b[ax])*k; }); } break;
    case 'o-name': x.name = v; break; case 'o-len': n('len', x, 6); hang(x, x.x, x.y); break; case 'o-sill': if (L >= 0) x.sill = L; break;
    case 'b-label': x.label = v; break; case 'b-w': n('w', x); break; case 'b-h': n('h', x); break; case 'b-hgt': n('hgt', x); break; case 'b-sw': n('stairw', x); break; case 'b-foot': x.foot = v; break; default: return; }
  commit(); });
$('panel').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'scalelen') act.scaled(); else if (e.key === 'Enter' && /^n-/.test(e.target.id)) act.own(); });
function picView() { var q = F().pic; if (!q) return; V.k = Math.min((svg.clientWidth-40)/q.w, (svg.clientHeight-130)/(q.w*q.ratio)); V.x = q.x - 20/V.k; V.y = q.y - 70/V.k; setCam(); board(); }
$('file').addEventListener('change', function () { var file = this.files[0]; this.value = ''; if (!file) return; var im = new Image(), url = URL.createObjectURL(file); im.onerror = function () { hint('That picture wouldn\'t open. Try a JPEG or PNG.'); };
  im.onload = function () { var k = Math.min(1, 1800/Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width*k; c.height = im.height*k; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    c.toBlob(async function (blob) { var src = URL.createObjectURL(blob), kept = false; if (assets) try { var up = await assets.upload(blob); src = '/_blob/' + up.id; kept = true; } catch (e) {} mark(); F().pic = {src:src, x:0, y:0, w:480, ratio:im.height/im.width}; S.scale = []; commit(); picView(); hint(kept ? 'Tap both ends of a wall whose length you know.' : 'I couldn\'t store the picture, so it stays only until you close the page. Your drawing is kept. Tap both ends of a wall whose length you know.'); }, 'image/jpeg', .85); }; im.src = url; });

// ---------- compare ----------
function compare() { var ids = order.filter(function (k) { return places[k] && !places[k].gone; }), ds = PIECES.concat(Object.values(mine).filter(function (m) { return !m.gone; })).filter(function (d) { return d.on !== 'table' && (S.list==='all' || d.must || d.own); }), job = compare.job = {};
  function sq(p) { return Math.round(p.floors.reduce(function (s, f) { return s + f.rooms.reduce(function (t, r) { return t + (r.kind==='other' ? 0 : GEO.area(r.p)); }, 0); }, 0)/144); }
  $('compare').innerHTML = '<h2>The same furniture in each apartment</h2><p style="max-width:70ch">Each square asks: put in alone, is there a spot where this piece clears the walls, doors and windows and leaves ' + S.min + ' in to walk? The first row is the layout you made there.</p><div class="row"><button id="c-list" class="' + (S.list==='must'?'on':'') + '">Must-haves</button></div><div class="scroll"><table><thead><tr><th class="name">Piece</th>' + ids.map(function (k) { return '<th><button class="link" data-go="' + esc(k) + '">' + esc(places[k].name) + '</button><small>' + sq(places[k]) + ' sq ft of floor' + (places[k].floors.length>1 ? ', loft' : '') + '</small></th>'; }).join('') + '</tr></thead><tbody><tr class="sum"><th class="name">Your layout</th>' + ids.map(function (k) { return '<td data-k="' + esc(k) + '">...</td>'; }).join('') + '</tr><tr><th class="name">Longest clear wall<small>Living area or loft, for the projector</small></th>' + ids.map(function (k) { var b = GEO.clearWall(places[k]), dg = Math.floor(b/.8716); return '<td>' + ftin(Math.round(b)) + '<br><span class="small">' + (dg >= 120 ? '120 in picture fits' : 'Picture up to ' + dg + ' in') + '</span></td>'; }).join('') + '</tr>' + ds.map(function (d) { return '<tr><th class="name">' + esc(d.name) + '<small>' + ftin(d.w) + ' x ' + ftin(d.d) + '</small></th>' + ids.map(function (k) { return '<td data-k="' + esc(k) + '" data-d="' + esc(d.id) + '">...</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  var cells = Array.prototype.slice.call($('compare').querySelectorAll('td[data-k]'));
  (function step() { if (compare.job !== job) return; var t = performance.now(); while (cells.length && performance.now()-t < 30) { var c = cells.shift(), p = places[c.dataset.k]; if (c.dataset.d) { var d = defs[c.dataset.d], key = JSON.stringify([d.w,d.d,d.h,S.min,p.floors.map(function (f) { return [f.rooms,f.opens,f.blocks,f.ceil]; })]) + d.id, r = compare.memo[key]; if (r === undefined) { var s = GEO.spot(p, d, [], defs, S.min, null, sizeOf(d.id)); var rm = s && p.floors[s.f].rooms.filter(function (q) { return GEO.inside(q.p, s.x, s.y); })[0]; r = compare.memo[key] = s ? (d.cmin && !p.floors[s.f].ceil ? '?' : rm ? {living:'Living area', bed:'Bedroom', loft:'Loft', other:rm.name}[rm.kind] || rm.name : 'Fits') : ''; } c.textContent = r === '?' ? 'Ask the ceiling height' : r ? 'Fits: ' + r.toLowerCase() : 'No spot'; c.className = r === '?' ? 'yes guess' : r ? 'yes' : 'no'; }
      else { var n = p.layout.filter(function (i) { return defs[i.id]; }).length, all = 0, bad = 0; p.floors.forEach(function (f, i) { GEO.check(p, i, p.layout.filter(function (q) { return q.f===i; }), defs, S.min).forEach(function (m) { all++; if (m.sev==='bad') bad++; }); }); c.innerHTML = !n ? 'Empty<small>Nothing placed</small>' : (bad ? all + ' to fix' : all ? all + ' to check' : 'All fits') + '<small>' + n + ' placed</small>'; } } if (cells.length) setTimeout(step); })(); }
compare.memo = {};
$('compare').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.id === 'c-list') { S.list = S.list==='must' ? 'all' : 'must'; keep('prefs/main'); compare(); } else if (b.dataset.go) { S.place = b.dataset.go; S.fi = 0; S.sel = null; last = null; view('room'); } });

// ---------- views ----------
function draw() { var p = $('place'); p.innerHTML = order.filter(function (k) { return places[k] && !places[k].gone; }).map(function (k) { return '<option value="' + esc(k) + '"' + (k===S.place?' selected':'') + '>' + esc(places[k].name) + '</option>'; }).join('') + '<option value="+">New apartment</option>';
  $('floors').innerHTML = P().floors.length>1 ? P().floors.map(function (f, i) { return '<button data-f="' + i + '" class="' + (i===S.fi?'on':'') + '" aria-pressed="' + (i===S.fi) + '">' + esc(f.name) + '</button>'; }).join('') : ''; $('undo').disabled = !past.length; board(); panel(); store('last', {place:S.place, fi:S.fi}); }
function view(v) { S.view = v; ['room','compare','life'].forEach(function (k) { $(k).hidden = k!==v; $('v-' + k).className = k===v ? 'on' : ''; $('v-' + k).setAttribute('aria-pressed', k===v); }); if (v==='room') { draw(); fit(); board(); } if (v==='compare') compare(); if (v==='life') life(); if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v); }
['room','compare','life'].forEach(function (k) { $('v-' + k).onclick = function () { view(k); }; });
$('place').onchange = function () { if (this.value === '+') { newPlace(); return; } S.place = this.value; S.fi = 0; S.sel = null; S.scale = null; last = null; draw(); fit(); board(); };
$('floors').onclick = function (e) { var b = e.target.closest('button'); if (b) { S.fi = +b.dataset.f; S.sel = null; draw(); fit(); board(); } };
$('zin').onclick = function () { zoom(1.3); }; $('zout').onclick = function () { zoom(1/1.3); }; $('zfit').onclick = function () { fit(); board(); }; $('undo').onclick = undo;
addEventListener('hashchange', function () { var h = location.hash.slice(1); if (/^(room|compare|life)$/.test(h) && h !== S.view) view(h); });
var size = ''; new ResizeObserver(function () { var s = svg.clientWidth + 'x' + svg.clientHeight; if (S.place && s !== size && svg.clientWidth) { size = s; fit(); board(); } }).observe(svg);
function boot() { var l = store('last') || {}; S.place = places[l.place] && !places[l.place].gone ? l.place : order.filter(function (k) { return !places[k].gone; })[0]; S.fi = Math.min(l.fi||0, P().floors.length-1); mark(); var h = location.hash.slice(1); view(/^(room|compare|life)$/.test(h) ? h : 'room'); }
