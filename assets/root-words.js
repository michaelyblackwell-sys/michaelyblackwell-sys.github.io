// Root Words: grows any English word as a tree, from its oldest known root up to today.
// On every page it also adds a switch that makes the words on that page clickable.
// Word histories are stored with the site, in assets/words/ (see the note there), and a piece is loaded only when a word needs it.
{
    const here = document.currentScript.src,
        base = here.replace(/[^/]*$/, ''),
        V = /v=(\d+)/.exec(here)?.[0] || '';
    // the first letters of each file in assets/words/, in order
    const STARTS = ["a", "adipo", "alee", "ancho", "aptn", "assumes", "babyw", "bathed", "bibbs", "boardr", "bready", "buste", "capon", "celluliti", "chiku", "clevelande", "communes", "contesta", "courth", "curcum", "decreed", "detergents", "dispensed", "dreadi", "edibles", "enhar", "euryalu", "falst", "filiat", "fords", "fumed", "gentill", "goril", "gup", "hawser", "hipp", "humoure", "importers", "insecto", "itera", "kanye", "kopa", "laury", "limpin", "lulla", "mandated", "mayn", "metres", "moderato", "mukl", "navratn", "nonp", "olivin", "overwhelme", "partyi", "permeant", "piscatori", "porp", "prodigy", "pyramida", "rationa", "repaira", "roadl", "sailers", "schle", "septu", "sibe", "snaked", "speedb", "stewart", "sulliv", "takas", "terro", "tiry", "tresp", "ultr", "vair", "virginian", "webbi", "woof"];
    const files = new Map(),
        calm = matchMedia('(prefers-reduced-motion: reduce)');
    const load = w => {
        let a = 0,
            b = STARTS.length - 1;
        while (a < b) {
            const m = (a + b + 1) >> 1;
            if (STARTS[m] <= w) a = m;
            else b = m - 1
        }
        if (!files.has(a)) {
            const p = fetch(`${base}words/${String(a).padStart(2,'0')}.json?${V}`).then(r => {
                if (!r.ok) throw Error(r.status);
                return r.json()
            });
            p.catch(() => files.delete(a));
            files.set(a, p)
        }
        return files.get(a)
    };
    const get = async w => {
        const f = await load(w),
            e = Object.hasOwn(f.w, w) ? f.w[w] : null;
        return e && {
            f,
            e
        }
    };

    // ---- finding the word behind the word: plurals, -ing, -ed, isn't, Baltimore's ----
    const SHORT = {
        "can't": 'can',
        "won't": 'will',
        "shan't": 'shall',
        "i'm": 'i',
        "let's": 'let'
    };
    const tidy = t => t.normalize('NFC').toLowerCase().replace(/[’‘]/g, "'").replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    const guesses = w => {
        const g = [w];
        if (SHORT[w]) g.unshift(SHORT[w]);
        const p = w.replace(/(n't|'(s|re|ve|ll|d|m))$/, '').replace(/'$/, '');
        if (p !== w) g.push(p);
        const add = (re, ...to) => {
            if (re.test(p))
                for (const t of to) g.push(p.replace(re, t))
        };
        add(/ies$/, 'y');
        add(/(ch|sh|s|x|z)es$/, '$1');
        add(/s$/, '');
        add(/ied$/, 'y');
        add(/([a-z])\1(ed|ing|er|est)$/, '$1');
        add(/(ed|ing|er|est)$/, 'e', '');
        add(/ily$/, 'y');
        add(/ically$/, 'ic');
        add(/ly$/, '', 'le');
        add(/(ness|less|ful|ment)$/, '');
        add(/^(un|re|non|pre)/, '');
        return [...new Set(g)].filter(x => x.length > 1 || x === w)
    };
    const node = (f, i) => {
        const [w, l, g, t, s] = f.n[i];
        return {
            w,
            l: f.l[l],
            g,
            t,
            s: !!s
        }
    };
    const read = (f, a, w) => ({
        word: w,
        g: a[0],
        steps: a[1].map(([i, b, u]) => ({
            ...node(f, i),
            u: u & 1,
            on: u & 2,
            b: (b || []).map(x => node(f, x))
        })),
        n: a[2],
        loans: (a[3] || []).map(x => node(f, x)),
        made: (a[4] || []).map(([p, i]) => ({
            p,
            o: i == null ? null : node(f, i)
        })),
        via: a[5] || null,
        show: a[6] || w
    });
    const find = async raw => {
        const w = tidy(raw);
        if (!w) return null;
        for (const g of guesses(w)) {
            const r = await get(g);
            if (!r) continue;
            const own = [].concat(r.e).filter(Array.isArray).map(a => read(r.f, a, g)),
                to = typeof r.e === 'string' ? r.e : typeof r.e[0] === 'string' ? r.e[0] : null;
            let more = [];
            if (to) {
                const t = await get(to);
                if (t) more = [].concat(t.e).filter(Array.isArray).map(a => read(t.f, a, to))
            }
            if (!own.length && !more.length) continue;
            const all = /^(data|media|people)$/.test(g) ? own.concat(more) : more.concat(own);
            for (const h of all) {
                let v = h.via,
                    n = 0;
                while (v && n++ < 4) {
                    const t = await get(v[0]);
                    const a = t && [].concat(t.e).filter(Array.isArray)[v[1]];
                    if (!a) break;
                    const b = read(t.f, a, v[0]);
                    if (b.steps.some(s => h.steps.some(x => x.w === s.w && x.l === s.l))) break;
                    h.steps.push({
                        w: b.show,
                        l: 'English',
                        g: b.g,
                        b: [],
                        en: b.word
                    }, ...b.steps);
                    h.n = Math.max(h.n, b.n);
                    v = b.via;
                    if (!v && b.made.length && !b.steps.length) h.fork = b.made
                }
                if (h.via && h.made.length < 2) h.made = []
            }
            return {
                asked: w,
                all
            }
        }
        return {
            asked: w,
            all: []
        }
    };

    // ---- drawing ----
    const CSS = `
:host{all:initial}
*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
.rw{color:var(--navy,#0A3257);font:400 17px/1.4 var(--face,'Bricolage Grotesque'),system-ui,sans-serif;text-align:left}
h2,p,ol,ul{margin:0;padding:0}ol,ul{list-style:none}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:inherit}
a{color:inherit;text-underline-offset:4px}
h2:focus{outline:0}
:focus-visible{outline:3px solid currentColor;outline-offset:3px}
.top{max-width:44em;margin:0 auto;text-align:center}
h2{font-weight:800;font-size:clamp(44px,9vw,92px);line-height:1;letter-spacing:-.03em;overflow-wrap:anywhere;font-variant-ligatures:none}h2:focus{outline:0!important}
.top .g{margin-top:10px;font-size:18px;text-wrap:balance}.top .s{margin-top:8px;font-size:15px}
.tabs{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:18px}
.tabs button{border:2px solid;border-radius:24px;min-height:44px;padding:6px 16px;font-weight:600;font-size:15px;line-height:1.2;max-width:17em;text-align:center}
.tabs button[aria-pressed=true]{background:var(--navy,#0A3257);border-color:var(--navy,#0A3257);color:#fff}
.tree{position:relative;padding:34px 0 96px;isolation:isolate}
svg{position:absolute;inset:0;width:100%;height:100%;z-index:-1;overflow:visible}
.tree li.step{display:flex;flex-direction:column-reverse;align-items:center}
.o{font-family:'Old Words Serif',var(--face,'Bricolage Grotesque'),'Times New Roman',serif;font-weight:400;letter-spacing:0}
.knot{margin:15px 0;max-width:min(100%,27em);background:#fff;border:2px solid var(--navy,#0A3257);border-radius:18px;padding:8px 20px 10px;text-align:center}
.knot .w{display:block;font-size:30px;line-height:1.2;overflow-wrap:anywhere}.knot .w:not(.o){font-weight:800;font-size:27px;letter-spacing:-.02em}
.knot .l{display:block;font-weight:600;font-size:15px}.knot .m{display:block;font-size:16px;text-wrap:balance}
.knot i,.leaf i{font-style:normal;font-size:.62em}
.knot.first{background:var(--gold,#C9AE81);border-color:var(--gold,#C9AE81)}
button.w{display:inline-block}.knot button.w{display:block;margin:0 auto;text-align:center}button.w,.leaf button{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}
.leaves{align-self:stretch;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:84px;row-gap:4px;padding:10px 0 2px}
.leaf{padding:5px 0;align-self:end}.leaf:nth-child(odd){text-align:right;padding-right:var(--in)}.leaf:nth-child(even){padding-left:var(--in);margin-top:22px}
.leaf .w{font-size:23px;line-height:1.15;overflow-wrap:anywhere}.leaf .w:not(.o){font-weight:800;font-size:20px;letter-spacing:-.01em}
.leaf span.m{display:block;font-size:14.5px;line-height:1.25}.leaf b{font-weight:600}
.fork{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:16px;max-width:38em;margin:0 auto}
.fork .knot{margin:15px 0;max-width:none}.tree.forked{padding-bottom:24px}
.end{max-width:42em;margin:0 auto;text-align:center;font-size:15px}.end p+p{margin-top:8px}
.none{max-width:30em;margin:0 auto;text-align:center;padding:12px 0 30px}.none p{margin-top:12px}
.grow svg{animation:up var(--t) cubic-bezier(.35,.1,.3,1) both}
.grow .knot,.grow .leaf{animation:in .45s cubic-bezier(.3,1.6,.5,1) both;animation-delay:var(--d,0s)}
@keyframes up{from{clip-path:inset(100% -40px 0 -40px)}to{clip-path:inset(0 -40px 0 -40px)}}
@keyframes in{from{opacity:0;transform:translateY(12px) scale(.94)}}
@media(max-width:620px){.leaves{column-gap:80px}.leaf{--in:0px!important}.leaf .w{font-size:20px}.leaf .w:not(.o){font-size:18px}.knot{padding:7px 15px 9px}.knot .w{font-size:26px}}
@media(prefers-reduced-motion:reduce){.grow svg,.grow .knot,.grow .leaf{animation:none}}
dialog{border:0;padding:0;margin:0 0 0 auto;width:min(720px,100vw);max-width:none;height:100vh;height:100dvh;max-height:none;background:#fff;overscroll-behavior:contain}
dialog::backdrop{background:#061d3599}
.pbar{position:sticky;top:0;z-index:2;background:#fff;display:flex;flex-wrap:wrap;gap:4px 20px;align-items:center;padding:10px 20px;border-bottom:2px solid var(--navy,#0A3257);font-weight:600;font-size:16px}
.pbar button,.pbar a{min-height:44px;display:inline-flex;align-items:center;text-decoration:underline}
.pbar .x{margin-left:auto;font-size:32px;line-height:1;text-decoration:none;width:44px;justify-content:center}
.pbar .act{flex:0 0 calc(100% + 40px);order:9;background:var(--gold,#C9AE81);margin:4px -20px -10px;padding:4px 20px}
.pin{padding:26px 20px 40px}
@media(min-width:621px){dialog[open]{animation:side .3s ease-out}}@keyframes side{from{transform:translateX(60px);opacity:0}}
@media(prefers-reduced-motion:reduce){dialog[open]{animation:none}}
.pill{position:fixed;z-index:60;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;gap:14px;white-space:nowrap;background:var(--navy,#0A3257);color:#fff;border-top:2px solid #fff;padding:3px 20px;padding-bottom:max(3px,env(safe-area-inset-bottom));font-weight:600;font-size:16px}
.pill[hidden]{display:none}.pill button{min-height:44px;padding:0 12px;text-decoration:underline;text-underline-offset:4px}
.pill .keys:not(:focus){position:absolute;width:1px;height:1px;min-height:0;padding:0;overflow:hidden;clip-path:inset(50%)}
.mark{position:fixed;z-index:59;pointer-events:none;border-radius:4px;border:2px solid;display:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;
    const el = (t, c, x) => {
        const e = document.createElement(t);
        if (c) e.className = c;
        if (x != null) e.textContent = x;
        return e
    };
    const fonts = () => {
        if (document.getElementById('rw-css')) return;
        const s = el('style');
        s.id = 'rw-css';
        s.textContent = `@font-face{font-family:'Old Words Serif';src:url(${base}OldWordsSerif.woff2) format('woff2');font-display:swap}@font-face{font-family:'Bricolage Grotesque';src:url(${base}BricolageGrotesque.woff2) format('woff2');font-weight:200 800;font-display:swap}html.rw-over,html.rw-over *{cursor:pointer!important}
.rw-switch{display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0;border:0;background:none;color:inherit;font:600 1em/1.2 inherit;font-family:inherit;font-weight:600;cursor:pointer;white-space:nowrap}
.rw-switch i{flex:none;position:relative;width:42px;height:24px;border:2px solid;border-radius:14px}.rw-switch i:after{content:"";position:absolute;left:3px;top:3px;width:14px;height:14px;border-radius:50%;background:currentColor;transition:transform .2s}
.rw-switch[aria-checked=true] i{background:var(--switch,#C9AE81)}.rw-switch[aria-checked=true] i:after{transform:translateX(18px);background:var(--switch-dot,#0A3257)}
html.rw-on{--dock:52px;scroll-padding-bottom:52px}html.rw-on body{padding-bottom:52px}.t-who nav{display:flex!important;flex-flow:row wrap-reverse;justify-content:flex-end;align-items:center;gap:0 22px}.t-who nav .rw-switch{order:-1}
.rw-side{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:0 26px}@media(prefers-reduced-motion:reduce){.rw-switch i:after{transition:none}}`;
        document.head.append(s)
    };
    const word = (x, go) => {
        const e = x.l === 'English' && go ? el('button', 'w') : el('span', 'w' + (x.l === 'English' ? '' : ' o'));
        const b = el('bdi', null, (x.s ? '*' : '') + x.w);
        e.append(b);
        if (x.t) {
            const i = el('i', null, ' ' + x.t);
            e.append(i)
        }
        if (e.tagName === 'BUTTON') {
            e.type = 'button';
            e.onclick = () => go(x.en || x.w)
        }
        return e
    };
    const quote = g => g ? `“${g}”` : '';
    const rnd = (s, n) => {
        let h = 7;
        for (const c of s) h = (h * 31 + c.codePointAt(0)) % 9973;
        return h % n
    };

    const paint = (box, r, go, k = 0) => {
        box.textContent = '';
        const rw = el('div', 'rw');
        box.append(rw);
        if (!r.all.length) {
            const d = el('div', 'none');
            d.append(el('h2', null, r.asked), el('p', null, `Wiktionary’s data has no history for “${r.asked}” that I could trace.`), el('p', null, 'It may be a name, an abbreviation or simply a word nobody has written up yet. Better an empty plot than an invented tree.'));
            rw.append(d);
            return rw
        }
        const h = r.all[k],
            top = el('div', 'top'),
            hd = el('h2', null, h.show);
        hd.tabIndex = -1;
        top.append(hd);
        if (h.g) top.append(el('p', 'g', h.g));
        if (tidy(h.show) !== r.asked) top.append(el('p', 's', `You picked “${r.asked}”, which comes from “${h.show}”.`));
        if (r.all.length > 1) {
            const t = el('div', 'tabs');
            t.setAttribute('role', 'group');
            t.setAttribute('aria-label', 'Words spelled the same way, with different histories');
            r.all.forEach((x, i) => {
                let g = x.g || x.show;
                g = g.replace(/^(An?|The|To) /, m => m).split(/[;:(]/)[0].trim();
                if (g.length > 42) g = g.slice(0, 42).replace(/[\s,]+\S*$/, '') + '…';
                const b = el('button', null, (x.word !== r.all[0].word || x.word !== r.asked ? x.show + ': ' : '') + g);
                b.type = 'button';
                b.setAttribute('aria-pressed', i === k);
                b.onclick = () => {
                    paint(box, r, go, i).querySelectorAll('.tabs button')[i].focus({
                        preventScroll: true
                    })
                };
                t.append(b)
            });
            top.append(t)
        }
        if (h.made.length > 1) {
            const p = el('p', 's');
            p.append('Made from ');
            h.made.forEach((m, i) => {
                if (i) p.append(i === h.made.length - 1 ? ' and ' : ', ');
                if (/^-|-$/.test(m.p)) {
                    p.append(m.p);
                    return
                }
                const b = el('button', null, m.p);
                b.type = 'button';
                b.style.cssText = 'font-weight:600;text-decoration:underline;padding:8px 2px';
                b.onclick = () => go(m.p);
                p.append(b)
            });
            top.append(p)
        }
        if (h.loans.length) {
            const p = el('p', 's'),
                b = {};
            h.loans.forEach(x => (b[x.w] = b[x.w] || []).push(x));
            p.append('Borrowed from English into ');
            const list = Object.values(b);
            list.forEach((a, i) => {
                if (i) p.append(i === list.length - 1 ? ' and ' : ', ');
                p.append(a.map(x => x.l).join(' and ') + ' ');
                const o = el('bdi', 'o', a[0].w);
                o.style.fontSize = '1.15em';
                p.append(o)
            });
            p.append('.');
            top.append(p)
        }
        rw.append(top);
        const tree = el('div', 'tree'),
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('aria-hidden', 'true');
        tree.append(svg);
        const ol = el('ol');
        ol.setAttribute('aria-label', `Where “${h.show}” comes from, newest first`);
        tree.append(ol);
        h.steps.forEach((x, i) => {
            const li = el('li', 'step'),
                n = el('div', 'knot' + (i === h.steps.length - 1 && !h.fork ? ' first' : ''));
            n.append(word(x, x.en && go));
            n.append(el('span', 'l', (x.u ? 'Perhaps ' : x.on ? 'Built on ' : '') + x.l + (x.s ? ', reconstructed' : '')));
            if (x.g) n.append(el('span', 'm', quote(x.g)));
            li.append(n);
            if (x.b.length) {
                const ul = el('ul', 'leaves');
                ul.setAttribute('aria-label', `Also from ${x.l} ${x.w}`);
                x.b.forEach(y => {
                    const c = el('li', 'leaf');
                    c.style.setProperty('--in', rnd(y.w + y.l, 90) + 'px');
                    c.append(word(y, go));
                    const m = el('span', 'm');
                    m.append(el('b', null, y.l));
                    const g = y.g || x.g;
                    if (g) m.append(', ' + quote(g));
                    c.append(m);
                    ul.append(c)
                });
                li.append(ul)
            }
            ol.append(li)
        });
        const parts = h.fork || (!h.steps.length && h.made.length > 1 ? h.made : null);
        if (parts) {
            const li = el('li'),
                f = el('div', 'fork');
            parts.forEach(m => {
                const n = el('div', 'knot first');
                n.append(word({
                    w: m.p,
                    l: 'English'
                }, /^-|-$/.test(m.p) ? null : go));
                if (m.o) {
                    const s = el('span', 'm');
                    s.append('from ');
                    s.append(el('b', null, m.o.l), ' ');
                    const o = el('bdi', 'o', (m.o.s ? '*' : '') + m.o.w);
                    o.style.fontSize = '1.2em';
                    s.append(o, m.o.g ? ', ' + quote(m.o.g) : '');
                    n.append(s)
                }
                f.append(n)
            });
            li.append(f);
            ol.append(li);
            tree.classList.add('forked')
        }
        rw.append(tree);
        const e = el('div', 'end');
        if (h.steps.some(x => x.s)) e.append(el('p', null, 'A star marks a word nobody ever wrote down. Linguists worked it out by comparing the words that grew from it.'));
        if (h.n > 1) e.append(el('p', null, `Words from the same roots turn up in ${h.n} languages. The branches here are a selection.`));
        const s = el('p'),
            a = el('a', null, `“${h.show}” on Wiktionary`);
        a.href = 'https://en.wiktionary.org/wiki/' + encodeURIComponent(h.show.replace(/ /g, '_')) + '#English';
        s.append('Source: ', a, ', by its contributors, under ');
        const c = el('a', null, 'CC BY-SA 4.0');
        c.href = 'https://creativecommons.org/licenses/by-sa/4.0/';
        s.append(c, '.');
        e.append(s);
        rw.append(e);
        const ink = first => {
            const R = tree.getBoundingClientRect();
            if (!R.width) return;
            const W = R.width,
                H = R.height,
                cx = W / 2,
                at = e => {
                    const b = e.getBoundingClientRect();
                    return {
                        x: b.left - R.left,
                        y: b.top - R.top,
                        w: b.width,
                        h: b.height,
                        b: b.bottom - R.top,
                        r: b.right - R.left
                    }
                };
            const ground = H - 34,
                sway = y => Math.sin(y / 137 + rnd(h.show, 6)) * 7 * Math.min(1, y / 80) * Math.min(1, (ground - y) / 80),
                half = y => 3 + 9 * (y / ground) ** 1.2;
            let p = '';
            const L = [],
                Q = [];
            for (let y = 0; y <= ground; y += 14) {
                L.push(`${(cx+sway(y)-half(y)).toFixed(1)} ${y}`);
                Q.unshift(`${(cx+sway(y)+half(y)).toFixed(1)} ${y}`)
            }
            let br = '',
                lf = '';
            tree.querySelectorAll('.leaf').forEach((n, i) => {
                const w = n.querySelector('.w'),
                    b = at(w),
                    odd = [...n.parentNode.children].indexOf(n) % 2 === 0,
                    cell = at(n);
                const pad = parseFloat(getComputedStyle(n).getPropertyValue(odd ? 'padding-right' : 'padding-left')) || 0;
                const tx = odd ? cell.r - pad + (pad ? 17 : 13) : cell.x + pad - (pad ? 17 : 13),
                    ty = b.y + b.h / 2,
                    y0 = Math.min(ground, ty + 34 + rnd(w.textContent, 14)),
                    x0 = cx + sway(y0);
                br += `M${x0} ${y0}C${x0+(odd?-14:14)} ${y0-20} ${tx+(odd?26:-26)} ${ty+8} ${tx} ${ty}`;
                lf += `<ellipse cx="${tx+(odd?3:-3)}" cy="${ty}" rx="8.5" ry="5" transform="rotate(${odd?24:-24} ${tx} ${ty})"/>`
            });
            if (parts) {
                const f = [...tree.querySelectorAll('.fork .knot')].map(at),
                    y1 = f[0].y;
                f.forEach(k => {
                    br += `M${cx} ${Math.max(0,y1-60)}C${cx} ${y1-24} ${k.x+k.w/2} ${y1-40} ${k.x+k.w/2} ${y1+6}`
                })
            }
            let ro = '';
            if (!parts)
                for (const d of [-1, -.52, .5, 1]) ro += `M${cx+d*7} ${ground-22}C${cx+d*16} ${ground-2} ${cx+d*40} ${ground+4} ${cx+d*78} ${ground+20-Math.abs(d)*4}`;
            svg.innerHTML = (parts ? '' : `<path d="M${Math.max(0,cx-190)} ${ground}H${Math.min(W,cx+190)}" style="stroke:var(--navy,#0A3257)" stroke-width="2"/>`) + `<path d="${br}" fill="none" style="stroke:var(--branch,#b3935f)" stroke-width="3" stroke-linecap="round"/>` + (parts ? h.steps.length ? `<path d="M${cx} 0V${at(tree.querySelector('.fork')).y-46}" style="stroke:var(--navy,#0A3257)" stroke-width="9"/>` : '' : `<path d="${ro}" fill="none" style="stroke:var(--navy,#0A3257)" stroke-width="5" stroke-linecap="round"/><path d="M${L.join('L')}L${Q.join('L')}Z" style="fill:var(--navy,#0A3257)"/>`) + `<g style="fill:var(--gold,#C9AE81);stroke:var(--leaf-line,none);stroke-width:1.5">${lf}</g>`;
            if (first) {
                const t = Math.min(1.9, .7 + H / 1400);
                tree.style.setProperty('--t', t + 's');
                tree.querySelectorAll('.knot,.leaf').forEach(n => {
                    const b = at(n);
                    n.style.setProperty('--d', ((1 - (b.y + b.h / 2) / H) * t * .85).toFixed(2) + 's')
                });
                tree.classList.add('grow')
            }
        };
        ink(!calm.matches);
        let w0 = tree.offsetWidth,
            h0 = tree.offsetHeight;
        new ResizeObserver(() => {
            if (tree.offsetWidth !== w0 || tree.offsetHeight !== h0) {
                w0 = tree.offsetWidth;
                h0 = tree.offsetHeight;
                ink(false)
            }
        }).observe(tree);
        return rw
    };
    const requests = new WeakMap();
    const show = async (box, w, go) => {
        let r;
        const token = Symbol();
        requests.set(box, token);
        box.textContent = 'Looking up ' + w + '…';
        try {
            r = await find(w);
            if (requests.get(box) !== token) return undefined
        } catch (e) {
            if (requests.get(box) !== token) return undefined;
            box.textContent = '';
            const d = el('div', 'rw');
            d.append(el('p', 'none', 'The word histories didn’t load. Check your connection and try again.'));
            box.append(d);
            return null
        }
        if (!r) return null;
        paint(box, r, go);
        return r
    };

    // ---- the panel, the switch and picking words off the page ----
    fonts();
    const host = el('div');
    host.id = 'root-words';
    const sh = host.attachShadow({
        mode: 'open'
    });
    sh.innerHTML = `<style>${CSS}</style><div class="mark"></div><div class="rw pill" hidden><span class="tip">Pick any word</span><button type="button" class="keys">Pick a word with the arrow keys</button><button type="button" class="off">Turn off</button></div><p class="sr" role="status"></p><dialog aria-label="Root Words"><div class="rw pbar"><button type="button" class="back" hidden>Back</button><span class="ttl">Root Words</span><button type="button" class="x" aria-label="Close">×</button><span class="act" hidden></span></div><div class="pin"></div></dialog>`;
    const q = s => sh.querySelector(s),
        dlg = q('dialog'),
        pin = q('.pin'),
        mark = q('.mark'),
        pill = q('.pill'),
        say = q('.sr');
    let trail = [],
        from = null;
    const grow = async w => {
        const r = await show(pin, w, x => {
            trail.push(x);
            grow(x)
        });
        q('.back').hidden = trail.length < 2;
        dlg.scrollTop = 0;
        if (r && dlg.open)(pin.querySelector('h2') || dlg).focus?.({
            preventScroll: true
        });
        return r
    };
    const open = (w, act) => {
        trail = [w];
        from = document.activeElement;
        const a = q('.act');
        a.textContent = '';
        a.hidden = !act;
        if (act) a.append(act);
        pin.textContent = '';
        if (!dlg.open) dlg.showModal();
        document.documentElement.style.overflow = 'hidden';
        grow(w)
    };
    q('.x').onclick = () => dlg.close();
    q('.back').onclick = () => {
        trail.pop();
        grow(trail[trail.length - 1])
    };
    dlg.addEventListener('click', e => {
        if (e.target === dlg) {
            const b = dlg.getBoundingClientRect();
            if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dlg.close()
        }
    });
    dlg.addEventListener('close', () => {
        document.documentElement.style.overflow = '';
        pin.textContent = '';
        hide();
        if (from && from !== document.body && from.isConnected && from !== host) from.focus({
            preventScroll: true
        })
    });
    let on = false;
    try {
        on = localStorage.getItem('root-words') === 'on'
    } catch (e) {}
    const switches = [];
    const set = v => {
        on = v;
        try {
            localStorage.setItem('root-words', v ? 'on' : 'off')
        } catch (e) {}
        switches.forEach(s => s.setAttribute('aria-checked', v));
        pill.hidden = !v;
        document.documentElement.classList.toggle('rw-on', v);
        hide()
    };
    const maker = t => {
        const b = el('button', 'rw-switch');
        b.type = 'button';
        b.setAttribute('role', 'switch');
        b.setAttribute('aria-checked', on);
        b.title = 'When this is on, any word on the page grows into a tree';
        b.append(t, el('i'));
        b.onclick = () => {
            set(!on);
            if (on) say.textContent = 'Root Words is on. Pick any word on the page.'
        };
        switches.push(b);
        return b
    };
    q('.off').onclick = () => {
        set(false);
        say.textContent = 'Root Words is off.'
    };
    const hide = () => {
        mark.style.display = 'none';
        document.documentElement.classList.remove('rw-over')
    };
    const WORD = /\p{L}[\p{L}\p{M}]*(?:['’]\p{L}+)*/gu,
        SKIP = 'script,style,noscript,textarea,select,option,input,svg,[contenteditable=true],#root-words,.rw-switch,[data-contact],#contact,[data-portfolio-home]';
    // the "s" of "GLP-1s" is not a word
    const words = t => [...t.matchAll(WORD)].filter(m => !/\p{N}/u.test(t[m.index - 1] || ''));
    const range = (n, m) => {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        return r
    };
    const under = (x, y) => {
        for (const e of document.elementsFromPoint(x, y).slice(0, 5)) {
            if (e === host) return null;
            if (e.closest(SKIP)) continue;
            for (const n of e.childNodes) {
                if (n.nodeType !== 3 || !n.data.trim()) continue;
                for (const m of words(n.data)) {
                    const r = range(n, m);
                    for (const b of r.getClientRects())
                        if (x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 1 && y <= b.bottom + 1) return {
                            w: m[0],
                            r,
                            e
                        }
                }
            }
        }
        return null
    };
    const light = h => {
        const b = h.r.getBoundingClientRect();
        Object.assign(mark.style, {
            display: 'block',
            left: b.left - 5 + 'px',
            top: b.top - 2 + 'px',
            width: b.width + 10 + 'px',
            height: b.height + 4 + 'px',
            color: getComputedStyle(h.e).color
        })
    };
    let tick = 0;
    document.addEventListener('pointermove', e => {
        if (!on || dlg.open || e.pointerType === 'touch') return;
        cancelAnimationFrame(tick);
        tick = requestAnimationFrame(() => {
            const h = e.composedPath()[0] && !e.composedPath().includes(host) && !e.buttons ? under(e.clientX, e.clientY) : null;
            if (h) light(h);
            else hide();
            document.documentElement.classList.toggle('rw-over', !!h)
        })
    }, {
        passive: true
    });
    addEventListener('scroll', () => {
        if (on && sh.activeElement !== q('.keys')) hide()
    }, {
        passive: true,
        capture: true
    });
    // what the word was sitting on, so a link can still be followed and a button still pressed
    const action = e => {
        const a = e.closest('a[href]');
        if (a) {
            const l = el('a', null, 'That word is in a link. Follow the link');
            l.href = a.href;
            if (a.target) l.target = a.target;
            l.onclick = () => {
                if (a.target || new URL(a.href).pathname === location.pathname) dlg.close()
            };
            return l
        }
        const b = e.closest('button,summary,label,[role=button],[role=tab],[role=option]');
        if (b && !b.disabled) {
            const l = el('button', null, 'That word is on a button. Press the button');
            l.type = 'button';
            l.onclick = () => {
                from = null;
                dlg.close();
                b.click()
            };
            return l
        }
        return null
    };
    let down = null;
    document.addEventListener('pointerdown', e => {
        down = [e.clientX, e.clientY]
    }, true);
    document.addEventListener('click', e => {
        if (!on || dlg.open || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.detail || e.composedPath().includes(host)) return;
        if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
        const s = getSelection();
        if (s && !s.isCollapsed && s.toString().trim().length > 1) return;
        const h = under(e.clientX, e.clientY);
        if (!h) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        light(h);
        open(h.w, action(h.e))
    }, true);
    // by keyboard: Left and Right go word by word, Up and Down go block by block, Enter grows the word
    const keys = q('.keys');
    let list = [],
        at = -1;
    const gather = () => {
        list = [];
        const t = document.createTreeWalker(document.querySelector('dialog[open]') || document.body, 4);
        for (let n; n = t.nextNode();) {
            const e = n.parentElement;
            if (!n.data.trim() || e.closest(SKIP) || e.closest('[aria-hidden=true]') || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden' || e.checkVisibility?.() === false) continue;
            for (const m of words(n.data)) {
                const r = range(n, m);
                if (r.getClientRects().length) list.push({
                    w: m[0],
                    r,
                    e
                })
            }
        }
    };
    const step = i => {
        at = Math.max(0, Math.min(list.length - 1, i));
        const h = list[at];
        if (!h) return;
        const b = h.r.getBoundingClientRect();
        if (b.top < 70 || b.bottom > innerHeight - 90) scrollBy({
            top: b.top - innerHeight / 2,
            behavior: 'instant'
        });
        light(h);
        say.textContent = h.w
    };
    keys.addEventListener('focus', () => {
        gather();
        const i = list.findIndex(h => h.r.getBoundingClientRect().top > 0);
        step(at >= 0 && at < list.length ? at : i)
    });
    keys.addEventListener('blur', hide);
    keys.addEventListener('keydown', e => {
        const k = e.key,
            blk = d => {
                let i = at;
                const p = list[at]?.e;
                while (list[i] && list[i].e === p) i += d;
                if (d < 0 && list[i]) {
                    const p2 = list[i].e;
                    while (list[i - 1] && list[i - 1].e === p2) i--
                }
                return i
            };
        const to = {
            ArrowRight: at + 1,
            ArrowLeft: at - 1,
            ArrowDown: k === 'ArrowDown' ? blk(1) : 0,
            ArrowUp: k === 'ArrowUp' ? blk(-1) : 0,
            Home: 0,
            End: list.length - 1
        } [k];
        if (to != null) {
            e.preventDefault();
            step(to)
        }
    });
    keys.onclick = () => {
        const h = list[at];
        if (h) open(h.w, action(h.e))
    };
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && sh.activeElement === keys) q('.off').focus()
    });

    const place = () => {
        document.body.append(host);
        const nav = document.querySelector('.bar') || document.querySelector('header.top');
        if (nav && nav.matches('.bar')) {
            const s = el('div', 'rw-side');
            s.append(maker('Root words'));
            if (nav.children[1]) s.append(nav.children[1]);
            nav.append(s)
        } else if (nav)(nav.querySelector('nav') || nav).append(maker('Root words'));
        else {
            const l = document.querySelector('.links');
            if (l) {
                const li = el('li');
                li.append(maker('Root words'));
                l.append(li)
            } else document.querySelector('.t-who nav')?.append(maker('Root words'))
        }
        document.querySelectorAll('[data-root-switch]').forEach(x => x.replaceWith(maker(x.textContent)));
        set(on);
        // the Root Words page itself
        const form = document.getElementById('grow'),
            out = document.getElementById('tree');
        if (form && out) {
            const box = out.attachShadow({
                mode: 'open'
            });
            box.innerHTML = `<style>${CSS}</style><div></div>`;
            const inner = box.lastChild,
                inp = form.querySelector('input');
            let recent = [];
            try {
                const saved = JSON.parse(localStorage.getItem('recentWords'));
                if (Array.isArray(saved)) recent = saved.filter(x => typeof x === 'string')
            } catch {}
            const historyBox = document.getElementById('recentWords');
            document.getElementById('exportTree').onclick = () => window.print();
            const go = (w, quiet) => {
                const h = '#' + encodeURIComponent(tidy(w));
                if (location.hash !== h && !quiet) {
                    location.hash = h;
                    return
                }
                inp.value = w;
                return show(inner, w, x => go(x)).then(r => {
                    if (r === undefined) return;
                    if (r && r.all.length) {
                        recent = [tidy(w), ...recent.filter(x => x !== tidy(w))].slice(0, 5);
                        try {
                            localStorage.setItem('recentWords', JSON.stringify(recent))
                        } catch {}
                        historyBox.replaceChildren(...recent.map(x => {
                            const b = el('button', null, x);
                            b.onclick = () => go(x);
                            return b
                        }))
                    }
                    if (r && !quiet) {
                        out.scrollIntoView({
                            behavior: calm.matches ? 'instant' : 'smooth',
                            block: 'start'
                        });
                        inner.querySelector('h2')?.focus({
                            preventScroll: true
                        })
                    }
                    document.title = (r?.all[0]?.show || w) + ' | Root Words | Michael Blackwell'
                })
            };
            const now = () => {
                let w = '';
                try {
                    w = decodeURIComponent(location.hash.slice(1))
                } catch (e) {}
                return tidy(w)
            };
            form.addEventListener('submit', e => {
                e.preventDefault();
                const w = inp.value.trim().split(/\s+/)[0];
                if (tidy(w || '')) go(w);
                else inp.focus()
            });
            document.querySelectorAll('[data-word]').forEach(b => b.onclick = () => go(b.dataset.word));
            addEventListener('hashchange', () => {
                const w = now();
                if (w) {
                    location.hash = '#' + encodeURIComponent(w);
                    go(w)
                }
            });
            go(now() || out.dataset.start, true)
        }
        const mini = document.getElementById('minigrow');
        if (mini) mini.addEventListener('submit', e => {
            e.preventDefault();
            const w = tidy(mini.querySelector('input').value.split(/\s+/).filter(Boolean)[0] || '');
            location.href = 'root-words.html' + (w ? '#' + encodeURIComponent(w) : '')
        })
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place);
    else place();
}
