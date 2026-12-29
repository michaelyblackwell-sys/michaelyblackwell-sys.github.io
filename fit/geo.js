// The checks. No page code in here, so tests/geo.js can run it in Node. Inches, y points down.
var GEO = (function () {
  var OBST = {fixed:1, closet:1, stairs:1, void:1};
  function rectPoly(x, y, w, h) { return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]; }
  // Outline of a placed piece. inst: {x,y} = middle, rot degrees, flip. shrink trims every side a little.
  function outline(def, inst, shrink) {
    var w = inst.w || def.w, d = inst.d || def.d, s = shrink || 0, base = def.poly && !inst.w ? def.poly : rectPoly(0, 0, w, d);
    var fx = (w - 2*s) / w, fy = (d - 2*s) / d, a = (inst.rot || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    return base.map(function (p) {
      var x = (p[0] - w/2) * fx * (inst.flip ? -1 : 1), y = (p[1] - d/2) * fy;
      return [inst.x + x*c - y*n, inst.y + x*n + y*c];
    });
  }
  function box(p) { var b = [1e9,1e9,-1e9,-1e9]; p.forEach(function (q) { b[0]=Math.min(b[0],q[0]); b[1]=Math.min(b[1],q[1]); b[2]=Math.max(b[2],q[0]); b[3]=Math.max(b[3],q[1]); }); return b; }
  function inside(p, x, y) { var r = false; for (var i=0, j=p.length-1; i<p.length; j=i++) { var a=p[i], b=p[j]; if ((a[1]>y) !== (b[1]>y) && x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) r = !r; } return r; }
  function side(a, b, c) { return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]); }
  function cross(a, b, c, d) { var s1=side(a,b,c), s2=side(a,b,d), s3=side(c,d,a), s4=side(c,d,b); return s1*s2 < -1e-6 && s3*s4 < -1e-6; }
  function hit(p, q) {
    var a = box(p), b = box(q); if (a[2]<=b[0] || b[2]<=a[0] || a[3]<=b[1] || b[3]<=a[1]) return false;
    for (var i=0; i<p.length; i++) for (var j=0; j<q.length; j++) if (cross(p[i], p[(i+1)%p.length], q[j], q[(j+1)%q.length])) return true;
    return p.some(function (v) { return inside(q, v[0], v[1]); }) || q.some(function (v) { return inside(p, v[0], v[1]); });
  }
  function hitsLine(p, s) { for (var i=0; i<p.length; i++) if (cross(p[i], p[(i+1)%p.length], s[0], s[1])) return true; return inside(p, s[0][0], s[0][1]) && inside(p, s[1][0], s[1][1]); }
  function area(p) { var a = 0; p.forEach(function (v, i) { var n = p[(i+1)%p.length]; a += v[0]*n[1] - n[0]*v[1]; }); return Math.abs(a/2); }

  // Room edges with doors and open passages cut out. Windows stay walls.
  function walls(floor) {
    var out = [];
    floor.rooms.forEach(function (r) { r.p.forEach(function (a, i) {
      var b = r.p[(i+1)%r.p.length], h = Math.abs(a[1]-b[1]) < .5, v = Math.abs(a[0]-b[0]) < .5;
      if (!h && !v) { out.push([a, b]); return; }
      var k = h ? 0 : 1, at = a[1-k], lo = Math.min(a[k], b[k]), hi = Math.max(a[k], b[k]), cuts = [];
      floor.opens.forEach(function (o) { if (o.t === 'window' || (o.dir === 'h') !== h) return; var c = h ? o.x : o.y; if (Math.abs((h ? o.y : o.x) - at) <= 8) cuts.push([c-o.len/2, c+o.len/2]); });
      cuts.sort(function (x, y) { return x[0]-y[0]; });
      cuts.concat([[hi, hi]]).forEach(function (c) { if (c[0] > lo + .1) { var e = Math.min(c[0], hi); if (e > lo) out.push(h ? [[lo, at],[e, at]] : [[at, lo],[at, e]]); } lo = Math.max(lo, c[1]); });
    }); });
    return out;
  }
  function openRect(o, deep) { return o.dir === 'h' ? rectPoly(o.x-o.len/2, o.y-deep, o.len, deep*2) : rectPoly(o.x-deep, o.y-o.len/2, deep*2, o.len); }
  // The quarter circle a door sweeps.
  function swing(o) {
    if (!o.swing) return null;
    var e = (o.hinge || -1) * o.len/2, along = -(o.hinge || -1), pts = [], hx = o.dir==='h' ? o.x+e : o.x, hy = o.dir==='h' ? o.y : o.y+e;
    pts.push([hx, hy]);
    for (var i=0; i<=6; i++) { var a = i*Math.PI/12, u = Math.cos(a)*o.len*along, t = Math.sin(a)*o.len*o.swing; pts.push(o.dir==='h' ? [hx+u, hy+t] : [hx+t, hy+u]); }
    return pts;
  }
  function nice(v) { v = Math.round(v); return v >= 24 ? Math.floor(v/12) + ' ft' + (v%12 ? ' ' + v%12 + ' in' : '') : v + ' in'; }
  function openName(o) { return (o.name || {window:'window', door:'door', slide:'sliding door', gap:'opening'}[o.t]).replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); }); }

  // Problems one piece has with the building itself.
  function against(floor, def, inst, ws) {
    var p = outline(def, inst, .3), out = [], h = inst.h || def.h, z = def.on === 'wall' ? (inst.z == null ? def.z : inst.z) : 0, top = z + h;
    function add(sev, text) { out.push({sev:sev, ids:[inst.id], text:text}); }
    if (!floor.rooms.some(function (r) { return inside(r.p, inst.x, inst.y) || p.some(function (v) { return inside(r.p, v[0], v[1]); }); })) { add('bad', 'is outside the rooms'); return out; }
    if ((ws || walls(floor)).some(function (s) { return hitsLine(p, s); })) add('bad', 'goes through a wall');
    floor.blocks.forEach(function (b) {
      if (!OBST[b.k] && b.k !== 'low') return;
      if (!hit(p, rectPoly(b.x, b.y, b.w, b.h))) return;
      if (b.k === 'low') { if (top > (b.hgt || 0)) add('bad', 'is taller than the low ceiling (' + nice(b.hgt || 0) + ')'); }
      else if (!(b.k === 'fixed' && z >= 54)) add('bad', b.k === 'void' ? 'hangs over the open edge' : 'overlaps the ' + (b.label || 'closet').toLowerCase());
    });
    floor.opens.forEach(function (o) {
      if (o.t === 'gap') return;
      if (o.t === 'window') { if (top > (o.sill == null ? 30 : o.sill) && hit(p, openRect(o, 12))) add('warn', 'covers part of a window'); return; }
      var s = swing(o);
      if (s && hit(p, s)) add('bad', 'stops the ' + openName(o) + ' from opening');
      else if (hit(p, openRect(o, 16)) && z < 78) add('bad', 'stands in front of the ' + openName(o));
    });
    if (floor.ceil && top > floor.ceil) add('bad', 'is taller than the ceiling (' + nice(floor.ceil) + ')');
    if (def.cmin) { if (!floor.ceil) add('warn', 'needs a ceiling of ' + def.cmin + ' to ' + def.cmax + ' in, and this one isn\'t known'); else if (floor.ceil < def.cmin || floor.ceil > def.cmax) add('bad', 'needs a ceiling of ' + def.cmin + ' to ' + def.cmax + ' in'); }
    if (def.on === 'wall') { var b0 = outline(def, inst), m = [(b0[0][0]+b0[1][0])/2, (b0[0][1]+b0[1][1])/2]; if (!(ws || walls(floor)).some(function (s) { return segDist(m, s) < 3; })) add('warn', 'needs its back on a wall'); }
    return out;
  }
  function segDist(p, s) { var a=s[0], b=s[1], dx=b[0]-a[0], dy=b[1]-a[1], l=dx*dx+dy*dy, t = l ? Math.max(0, Math.min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)) : 0; return Math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy); }

  // Clear floor as a grid, then the widest route from the way in to every door.
  function grid(floor, polys, cell) {
    var b = [1e9,1e9,-1e9,-1e9]; floor.rooms.forEach(function (r) { var q = box(r.p); b = [Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]; });
    var x0=b[0]-10, y0=b[1]-10, w=Math.ceil((b[2]-b[0]+20)/cell), h=Math.ceil((b[3]-b[1]+20)/cell), g=new Uint8Array(w*h);
    function fill(p, v) { var q=box(p), r0=Math.max(0,Math.floor((q[1]-y0)/cell)), r1=Math.min(h-1,Math.ceil((q[3]-y0)/cell));
      for (var r=r0; r<=r1; r++) { var y=y0+(r+.5)*cell, xs=[]; for (var i=0,j=p.length-1;i<p.length;j=i++) if ((p[i][1]>y)!==(p[j][1]>y)) xs.push((p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]);
        xs.sort(function(a,b){return a-b}); for (i=0;i+1<xs.length;i+=2) { var c0=Math.max(0,Math.ceil((xs[i]-x0)/cell-.5)), c1=Math.min(w-1,Math.ceil((xs[i+1]-x0)/cell-.5)-1); for (var c=c0;c<=c1;c++) g[r*w+c]=v; } } }
    floor.rooms.forEach(function (r) { fill(r.p, 1); });
    floor.opens.forEach(function (o) { if (o.t !== 'window') fill(openRect(o, 6), 1); });
    floor.blocks.forEach(function (k) { if (OBST[k.k]) fill(rectPoly(k.x, k.y, k.w, k.h), 0); });
    polys.forEach(function (p) { fill(p, 0); });
    return {g:g, w:w, h:h, x0:x0, y0:y0, cell:cell};
  }
  function dist(G) { // exact distance from each free cell to the nearest blocked one, in cells
    var w=G.w, h=G.h, f=new Float64Array(w*h), n=Math.max(w,h), v=new Int32Array(n+1), z=new Float64Array(n+2), d=new Float64Array(n), i, r, c;
    for (i=0;i<f.length;i++) f[i]=G.g[i]?1e9:0;
    function pass(get, set, len) { var k=0; v[0]=0; z[0]=-1e20; z[1]=1e20; for (var q=1;q<len;q++) { var s; do { s=((get(q)+q*q)-(get(v[k])+v[k]*v[k]))/(2*q-2*v[k]); } while (s<=z[k] && --k>=0); if (k<0) k=0; else k++; v[k]=q; if (k===0) s=-1e20; z[k]=s; z[k+1]=1e20; } k=0; for (q=0;q<len;q++) { while (z[k+1]<q) k++; d[q]=(q-v[k])*(q-v[k])+get(v[k]); } for (q=0;q<len;q++) set(q,d[q]); }
    for (c=0;c<w;c++) pass(function(q){return f[q*w+c]}, function(q,x){f[q*w+c]=x}, h);
    for (r=0;r<h;r++) pass(function(q){return f[r*w+q]}, function(q,x){f[r*w+q]=x}, w);
    for (i=0;i<f.length;i++) f[i]=Math.sqrt(f[i]);
    return f;
  }
  function near(G, F, o, val) { // best cell within reach of a door
    var R=18/G.cell, cx=Math.round((o[0]-G.x0)/G.cell-.5), cy=Math.round((o[1]-G.y0)/G.cell-.5), best=-1, at=-1;
    for (var y=Math.max(0,Math.floor(cy-R));y<=Math.min(G.h-1,cy+R);y++) for (var x=Math.max(0,Math.floor(cx-R));x<=Math.min(G.w-1,cx+R);x++) { var i=y*G.w+x; if (G.g[i] && Math.hypot(x-cx,y-cy)<=R && val[i]>best) { best=val[i]; at=i; } }
    return [at, best];
  }
  function stairFoot(b) { var f=b.foot||'e'; return [b.x + (f==='e'?b.w+6 : f==='w'?-6 : b.w/2), b.y + (f==='s'?b.h+6 : f==='n'?-6 : b.h/2)]; }
  function wayIn(floor) { var e = floor.opens.filter(function (o) { return o.entry; })[0]; if (e) return {at:[e.x,e.y], name:openName(e)}; var s = floor.blocks.filter(function (b) { return b.k==='stairs'; })[0]; if (s) return {at:stairFoot(s), name:'stairs'}; e = floor.opens.filter(function (o) { return o.t==='door'; })[0]; return e ? {at:[e.x,e.y], name:openName(e)} : null; }
  function targets(floor) {
    var a = floor.opens.filter(function (o) { return o.t !== 'window' && !o.entry; }).map(function (o) { return {at:[o.x,o.y], name:openName(o)}; });
    floor.blocks.forEach(function (b) { if (b.k==='stairs') a.push({at:stairFoot(b), name:'stairs'}); });
    return a;
  }
  function routes(floor, polys, cell) {
    var src = wayIn(floor); if (!src) return [];
    var G = grid(floor, polys, cell||1), F = dist(G), w=G.w, best=new Float32Array(F.length).fill(-1), from=new Int32Array(F.length).fill(-1), q=[], s=near(G,F,src.at,F), top=0;
    function push(i,v) { var k=Math.round(v*4); (q[k]=q[k]||[]).push(i); if (k>top) top=k; }
    if (s[0]>=0) { best[s[0]]=s[1]; push(s[0],s[1]); }
    for (; top>=0; top--) while (q[top] && q[top].length) { var i=q[top].pop(); if (Math.round(best[i]*4)!==top) continue; [i-1,i+1,i-w,i+w].forEach(function (n) { if (n<0||n>=F.length||!G.g[n]) return; var v=Math.min(best[i],F[n]); if (v>best[n]+1e-6) { best[n]=v; from[n]=i; push(n,v); } }); }
    return targets(floor).map(function (t) {
      var e=near(G,F,t.at,best); if (e[0]<0||e[1]<=0) return {name:t.name, from:src.name, width:0, at:t.at};
      var c=e[0], m=c, n=0; while (c>=0 && n++<1e6) { if (F[c]<F[m]) m=c; c=from[c]; }
      return {name:t.name, from:src.name, width:(2*e[1]-1)*G.cell, at:[G.x0+(m%w+.5)*G.cell, G.y0+(Math.floor(m/w)+.5)*G.cell]};
    });
  }
  var cache = {};
  function bare(floor, cell) { var k = cell + JSON.stringify([floor.rooms, floor.opens, floor.blocks]); if (!cache[k]) cache[k] = routes(floor, [], cell); return cache[k]; }
  function solid(def, inst) { return def.on !== 'wall'; }

  function doorway(place, fi, def, inst) { // moving day
    var s = (def.part || [inst.w||def.w, inst.d||def.d, inst.h||def.h]).slice().sort(function (a,b) { return a-b; }), out = [], f = place.floors[fi], main = place.floors.filter(function (g) { return g.opens.some(function (o) { return o.entry; }); })[0];
    function say(sev, t) { out.push({sev:sev, ids:[inst.id], text:t, move:1}); }
    var e = main && main.opens.filter(function (o) { return o.entry; })[0];
    if (e && (s[0] > e.len-2 || s[1] > 78)) say('bad', 'won\'t go through the front door (' + nice(e.len) + ')');
    if (f !== main && main) { var st = f.blocks.concat(main.blocks).filter(function (b) { return b.k==='stairs'; })[0]; if (st && st.stairw && s[0] > st.stairw-2) say('bad', 'is too wide for the stairs (' + nice(st.stairw) + ')'); else if (st && st.spiral && s[2] > 54) say('warn', 'has to go up a spiral stair in a piece ' + nice(s[2]) + ' long'); }
    var room = f.rooms.filter(function (r) { return inside(r.p, inst.x, inst.y); })[0];
    if (room && f.rooms.length > 1) { var into = f.opens.filter(function (o) { return o.t !== 'window' && f.rooms.filter(function (r) { return r.p.some(function (a,i) { return segDist([o.x,o.y],[a,r.p[(i+1)%r.p.length]]) < 8; }); }).length > 1 && room.p.some(function (a,i) { return segDist([o.x,o.y],[a,room.p[(i+1)%room.p.length]]) < 8; }); }); var wide = Math.max.apply(null, into.map(function (o) { return o.len; }).concat([0])); if (wide && !room.p.some(function (a,i) { return e && segDist([e.x,e.y],[a,room.p[(i+1)%room.p.length]]) < 8; }) && s[0] > wide-2) say('bad', 'won\'t go through the door to the ' + room.name.toLowerCase() + ' (' + nice(wide) + ')'); }
    return out;
  }

  function check(place, fi, list, defs, min) {
    var floor = place.floors[fi], ws = walls(floor), out = [], polys = {};
    list = list.filter(function (i) { return defs[i.id]; });
    list.forEach(function (i) { polys[i.id] = outline(defs[i.id], i, .3); out = out.concat(against(floor, defs[i.id], i, ws), doorway(place, fi, defs[i.id], i)); });
    for (var a=0; a<list.length; a++) for (var b=a+1; b<list.length; b++) {
      var A=list[a], B=list[b], da=defs[A.id], db=defs[B.id], za=da.on==='wall'?(A.z==null?da.z:A.z):0, zb=db.on==='wall'?(B.z==null?db.z:B.z):0;
      if (za < zb+(B.h||db.h) && zb < za+(A.h||da.h) && hit(polys[A.id], polys[B.id])) out.push({sev:'bad', ids:[A.id,B.id], text:'overlaps'});
    }
    var base = bare(floor, 1), now = routes(floor, list.filter(function (i) { return solid(defs[i.id], i); }).map(function (i) { return polys[i.id]; }), 1), pin = {};
    now.forEach(function (r, i) {
      if (r.width >= min || r.width >= base[i].width - 1.5) return;
      var who = list.filter(function (l) { return solid(defs[l.id], l); }).map(function (l) { var p=polys[l.id]; return [Math.min.apply(null, p.map(function (v, k) { return segDist(r.at, [v, p[(k+1)%p.length]]); })), l.id]; }).sort(function (x,y) { return x[0]-y[0]; })[0];
      var key = (r.width < 3 ? 'x' : 'n') + (who && who[1]);
      if (pin[key]) { pin[key].names.push(r.name); if (r.width < pin[key].width) { pin[key].width = r.width; pin[key].at = r.at; if (r.width < 18) pin[key].sev = 'bad'; } return; }
      out.push(pin[key] = {sev: r.width < 18 ? 'bad' : 'warn', ids: who ? [who[1]] : [], names:[r.name], from:r.from, width:r.width, at:r.at});
    });
    out.forEach(function (o) { if (!o.names) return; var n=o.names.filter(function (x,i,a) { return a.indexOf(x)===i; }), t = n.length>1 ? n.slice(0,-1).join(', the ')+' and the '+n[n.length-1] : n[0]; o.text = o.width < 3 ? 'blocks the way from the ' + o.from + ' to the ' + t : 'leaves only ' + nice(o.width) + ' to walk past, to get to the ' + t; });
    return out;
  }

  // First good spot for a piece: back against a wall, in the kind of room it belongs in.
  function spot(place, def, others, defs, min, onlyFloor, base) {
    var best = null, inst0 = base || {id:def.id};
    var fs = place.floors.map(function (f, i) { return i; }).filter(function (i) { return onlyFloor == null || i === onlyFloor; });
    if (def.room === 'loft') fs.reverse();
    var order = def.room === 'bed' ? ['bed','loft','living'] : def.room === 'loft' ? ['loft','living','bed'] : def.room === 'any' ? ['living','bed','loft'] : ['living','loft'];
    for (var k=0; k<order.length; k++) for (var q=0; q<fs.length; q++) {
      var fi=fs[q], floor=place.floors[fi], ws=walls(floor), here=others.filter(function (o) { return o.f===fi && defs[o.id]; }), hp=here.map(function (o) { return outline(defs[o.id], o, .3); }), c=[];
      var bw = bare(floor, 2);
      floor.rooms.forEach(function (r) {
        if ((r.kind||'living') !== order[k]) return;
        var w=inst0.w||def.w, d=inst0.d||def.d;
        r.p.forEach(function (a, i) {
          var b=r.p[(i+1)%r.p.length], len=Math.hypot(b[0]-a[0],b[1]-a[1]); if (len < Math.min(24, w)) return;
          var ux=(b[0]-a[0])/len, uy=(b[1]-a[1])/len, nx=-uy, ny=ux; // inward for clockwise rooms
          if (!inside(r.p, a[0]+ux*len/2+nx, a[1]+uy*len/2+ny)) { nx=-nx; ny=-ny; }
          var rot=Math.round(Math.atan2(-nx, ny)*180/Math.PI), off=d/2+(def.on==='wall'?.3:1);
          for (var t=w/2+1; t<=len-w/2-1+.01 || t===w/2+1; t+=3) [0].concat(def.flip?[1]:[]).forEach(function (fl) { c.push({rot:(rot+360)%360, flip:fl, x:a[0]+ux*t+nx*off, y:a[1]+uy*t+ny*off, s:Math.min(t-w/2, len-w/2-t)}); });
        });
        if (def.on !== 'wall') { var B=box(r.p); for (var y=B[1]+6; y<B[3]; y+=9) for (var x=B[0]+6; x<B[2]; x+=9) [0,90,180,270].forEach(function (ro) { c.push({rot:ro, flip:0, x:x, y:y, s:500}); }); }
      });
      c.sort(function (a,b) { return a.s-b.s; });
      var tries=0;
      for (var j=0; j<c.length && tries<24; j++) {
        var it=Object.assign({}, inst0, {id:def.id, f:fi, rot:c[j].rot, flip:c[j].flip, x:Math.round(c[j].x*4)/4, y:Math.round(c[j].y*4)/4}), p=outline(def, it, .3);
        if (against(floor, def, it, ws).some(function (m) { return m.sev==='bad' || !/ceiling/.test(m.text); })) continue;
        if (hp.some(function (o, n) { return hit(p, o) && (def.on !== 'wall') === (defs[here[n].id].on !== 'wall'); })) continue;
        if (doorway(place, fi, def, it).some(function (m) { return m.sev==='bad'; })) continue;
        if (def.on === 'wall') return it;
        tries++;
        var walk = here.map(function (o,n) { return solid(defs[o.id]) ? hp[n] : null; }).filter(Boolean), was = here.length ? routes(floor, walk, 2) : bw, now = routes(floor, walk.concat([p]), 2);
        if (now.every(function (r, n) { return r.width >= min || r.width >= was[n].width-2; })) return it;
        if (!best) best = null;
      }
    }
    return best;
  }
  // Longest stretch of living or loft wall with no window, door or fixture on it.
  function clearWall(place) { var best = 0; place.floors.forEach(function (f) { f.rooms.forEach(function (r) { if (r.kind !== 'living' && r.kind !== 'loft') return;
    walls({rooms:[r], opens:f.opens.map(function (o) { return o.t === 'window' ? Object.assign({}, o, {t:'gap'}) : o; })}).forEach(function (s) {
      var h = Math.abs(s[0][1]-s[1][1]) < .5, v = Math.abs(s[0][0]-s[1][0]) < .5; if (!h && !v) { best = Math.max(best, Math.hypot(s[0][0]-s[1][0], s[0][1]-s[1][1])); return; }
      var k = h ? 0 : 1, at = s[0][1-k], lo = Math.min(s[0][k], s[1][k]), hi = Math.max(s[0][k], s[1][k]), cut = [];
      f.blocks.forEach(function (b) { if (b.k === 'out' || b.k === 'low') return; var a0 = h ? b.y : b.x, a1 = a0 + (h ? b.h : b.w), c0 = h ? b.x : b.y, c1 = c0 + (h ? b.w : b.h) , inn = inside(r.p, h ? (lo+hi)/2 : at+1, h ? at+1 : (lo+hi)/2) ? 1 : -1; if (Math.max(a0, Math.min(at, at+12*inn)) < Math.min(a1, Math.max(at, at+12*inn)) - 1) cut.push([c0, c1]); });
      cut.sort(function (a, b) { return a[0]-b[0]; }); cut.concat([[hi, hi]]).forEach(function (c) { best = Math.max(best, Math.min(c[0], hi) - lo); lo = Math.max(lo, c[1]); }); }); }); }); return best; }
  return {clearWall:clearWall, outline:outline, box:box, inside:inside, hit:hit, area:area, walls:walls, swing:swing, openRect:openRect, rectPoly:rectPoly, check:check, against:against, routes:routes, bare:bare, spot:spot, segDist:segDist, nice:nice, doorway:doorway, stairFoot:stairFoot, openName:openName};
})();
if (typeof module !== 'undefined') module.exports = GEO;
