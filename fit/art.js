// Drawings of each kind of piece. top(): seen from above, centred on 0,0. front(): w by h, from 0,0.
var ART = (function () {
  function R(x, y, w, h, c, r, k) { return '<rect class="' + (k||'body') + ' ' + (c||'') + '" x="' + x + '" y="' + y + '" width="' + Math.max(0,w) + '" height="' + Math.max(0,h) + '" rx="' + (r||0) + '"/>'; }
  function L(d) { return '<path class="det" d="' + d + '"/>'; }
  function pts(p) { return p.map(function (v) { return v.join(','); }).join(' '); }
  function top(def, w, d) {
    var c = def.color, x = -w/2, y = -d/2, m = Math.min(w, d);
    if (def.kind === 'sofa' && def.poly) { var p = def.poly.map(function (v) { return [v[0]-w/2, v[1]-d/2]; }), b = 8;
      return '<polygon class="body ' + c + '" stroke-linejoin="round" points="' + pts(p) + '"/>' + L('M' + (p[0][0]+b) + ' ' + p[5][1] + 'V' + (p[0][1]+b) + 'H' + (p[1][0]-3) + 'L' + (p[2][0]-b*1.45) + ' ' + p[2][1] + 'L' + (p[3][0]-b*.0) + ' ' + (p[3][1]-b*1.45)) + L('M' + (p[0][0]+b+27) + ' ' + (p[0][1]+b) + 'V' + p[5][1] + 'M' + p[4][0] + ' ' + p[4][1] + 'L' + (p[1][0]-3) + ' ' + (p[1][1]+b)); }
    if (def.kind === 'bed') return R(x, y, w, d, c, 3) + '<g class="nof">' + L('M' + (x+4) + ' ' + (y+d*.27) + 'H' + (x+w-4)) + (w > 45 ? '<rect class="det" x="' + (x+5) + '" y="' + (y+5) + '" width="' + (w/2-8) + '" height="' + d*.17 + '" rx="4"/><rect class="det" x="3" y="' + (y+5) + '" width="' + (w/2-8) + '" height="' + d*.17 + '" rx="4"/>' : '<rect class="det" x="' + (x+7) + '" y="' + (y+5) + '" width="' + (w-14) + '" height="' + d*.17 + '" rx="4"/>') + '</g>';
    if (def.round) return '<circle class="body ' + c + '" r="' + w/2 + '"/><circle class="det" r="' + w*.17 + '"/>';
    if (def.kind === 'shelf') return R(x, y, w, d, c, 1.5) + L('M' + (x+2.5) + ' ' + (y+2.5) + 'H' + (x+w-2.5) + 'V' + (y+d-2.5) + 'H' + (x+2.5) + 'Z');
    if (def.kind === 'fridge') return R(x, y, w, d, c, 3) + L('M' + x + ' ' + (y+d-3.5) + 'H' + (x+w) + 'M' + (x+3) + ' ' + (y+d-1.2) + 'h6');
    if (def.kind === 'hooks') { var s=''; for (var i=0;i<5;i++) s += '<circle class="body ' + ['red','yellow','teal','brown','ink'][i] + '" cx="' + (x+2+i*(w-4)/4) + '" cy="' + (y+d-1.6) + '" r="1.6"/>'; return R(x, y, w, 1.2, 'ink', .5) + s; }
    return R(x, y, w, d, c, Math.min(3, m*.12));
  }
  function front(def, w, h, face) {
    var c = def.color, s = Math.min(w, h) / 10;
    if (face === 'top') return '<g transform="translate(' + w/2 + ' ' + h/2 + ')">' + top(def, w, h) + '</g>';
    if (def.kind === 'sofa') return R(0, 0, w, h*.94, c, h*.3) + R(h*.32, h*.39, w-h*.64, h*.55, c, h*.1) + L('M' + w*.38 + ' ' + h*.39 + 'V' + h*.94 + 'M' + w*.64 + ' ' + h*.39 + 'V' + h*.94) + R(h*.4, h*.94, h*.2, h*.06, 'ink') + R(w-h*.6, h*.94, h*.2, h*.06, 'ink');
    if (def.kind === 'bed') return R(0, 0, w, h*.6, c, h*.1) + R(w*.1, h*.6, w*.05, h*.4, 'ink') + R(w*.85, h*.6, w*.05, h*.4, 'ink');
    if (def.kind === 'lamp') { var t = Math.min(h*.2, w*.7); return R(w/2-.4, t*.8, .8, h-t*.8, 'ink') + '<path class="body ' + c + '" d="M' + w*.22 + ' 0H' + w*.78 + 'L' + w + ' ' + t + 'H0Z"/>' + R(w*.1, h-1.2, w*.8, 1.2, 'ink', .5); }
    if (def.kind === 'fridge') return R(0, 0, w, h*.97, c, w*.14) + L('M0 ' + h*.3 + 'H' + w) + R(w*.82, h*.16, w*.06, h*.11, 'yellow', .4) + R(w*.82, h*.35, w*.06, h*.2, 'yellow', .4) + R(w*.1, h*.97, w*.12, h*.03, 'ink') + R(w*.78, h*.97, w*.12, h*.03, 'ink');
    if (def.kind === 'shelf') return R(0, 0, w, h*.05, c) + R(0, h*.45, w, h*.04, c) + R(0, h*.88, w, h*.05, c) + R(0, 0, w*.05, h, c) + R(w*.95, 0, w*.05, h, c);
    if (def.kind === 'hooks') { var o = '', k = ['red','yellow','teal','brown','ink','red','yellow']; for (var i=0;i<14;i++) o += '<circle class="body ' + k[i%7] + '" cx="' + (1.2+(i%7)*(w-2.4)/6) + '" cy="' + (i<7 ? 1.2 : h-3) + '" r="1.1"/>'; return L('M1.2 1.2L' + w*.2 + ' ' + (h-3) + 'M' + (w-1.2) + ' 1.2L' + w*.8 + ' ' + (h-3) + 'M1 ' + h*.3 + 'H' + (w-1) + 'M1 ' + h*.6 + 'H' + (w-1)) + o; }
    if (def.kind === 'jug') return '<path class="body ' + c + '" d="M' + w*.12 + ' ' + h*.12 + 'H' + w*.8 + 'L' + w*.92 + ' ' + h*.86 + 'H' + w*.02 + 'Z"/>' + R(w*.05, h*.86, w*.85, h*.14, 'ink', s*.6) + R(w*.3, 0, w*.3, h*.12, 'ink', s*.5) + '<path class="body" style="fill:none" d="M' + w*.82 + ' ' + h*.2 + 'H' + w + 'V' + h*.66 + 'H' + w*.89 + '"/>';
    if (def.kind === 'screen') return R(0, 0, w, h, c, s*1.2) + R(w*.14, h*.1, w*.72, h*.8, 'teal', s*.4) + (w > h*1.6 ? '<circle class="body ink" cx="' + w*.07 + '" cy="' + h*.35 + '" r="' + h*.07 + '"/><circle class="body ink" cx="' + w*.93 + '" cy="' + h*.6 + '" r="' + h*.07 + '"/>' : '');
    if (def.kind === 'ball') return R(0, 0, w, h, c, Math.min(w,h)*.45) + L('M' + w*.25 + ' ' + h*.12 + 'H' + w*.75);
    return R(0, 0, w, h, c, s*.8) + L('M' + w*.06 + ' ' + h*.8 + 'H' + w*.94);
  }
  function icon(def) { var w = def.w, h = def.h, k = Math.max(w, h) * 1.12; return '<svg viewBox="' + (w-k)/2 + ' ' + (h-k)/2 + ' ' + k + ' ' + k + '" aria-hidden="true" class="lf" style="stroke-width:' + k/40 + '">' + front(def, w, h) + '</svg>'; }
  return {top:top, front:front, icon:icon};
})();
