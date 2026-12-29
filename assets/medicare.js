{
    const $ = i => document.getElementById(i),
        usd = n => '$' + Math.round(n).toLocaleString('en-US');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dots = (el, n) => {
        el.innerHTML = '<i></i>'.repeat(n);
        return [...el.children]
    };
    const press = (box, b) => {
        for (const x of box.children) x.setAttribute('aria-pressed', x === b)
    };
    // a fixed, scattered order, so dots do not vanish in rows
    const shuffle = seed => {
        const a = [...Array(100).keys()];
        let s = seed * 7919 + 13;
        for (let i = 99; i > 0; i--) {
            s = (s * 16807) % 2147483647;
            const j = s % (i + 1);
            [a[i], a[j]] = [a[j], a[i]]
        }
        return a
    };
    const mix = shuffle(3),
        scatter = i => mix[i];
    // Medicare spending in billions: total and GLP-1 drugs.
    const SPEND = Object.fromEntries(Object.entries(PARTD.years).map(([k, v]) => [k, v.map(x => +x.toFixed(1))]));

    function allocate(amounts, names, colors) {
        const n = amounts.map(Math.floor);
        let left = Math.round(amounts.reduce((a, b) => a + b, 0)) - n.reduce((a, b) => a + b, 0);
        const order = amounts.map((a, i) => i).sort((i, j) => (amounts[j] - n[j]) - (amounts[i] - n[i]));
        for (let i = 0; i < left; i++) n[order[i]]++;
        return n.map((count, i) => ({
            n: count,
            t: names[i] + ' · $' + amounts[i].toFixed(1) + 'B',
            c: colors[i]
        }))
    }
    const coins = $('coins');
    if (coins) {
        const cs = dots(coins, 289),
            box = $('years');
        box.innerHTML = Object.keys(SPEND).map(y => `<button>${y}</button>`).join('');
        const set = y => {
            const [t, g] = SPEND[y].map(Math.round);
            $('total').innerHTML = `$${SPEND[y][0]}<small> billion</small>`;
            cs.forEach((c, i) => {
                const k = 288 - i;
                c.classList.toggle('x', k >= t);
                c.classList.toggle('w', k < t && k >= t - g);
                c.style.transitionDelay = calm ? '0s' : (k % 60) * 6 + 'ms'
            });
            press(box, [...box.children].find(b => b.textContent == y))
        };
        box.onclick = e => e.target.matches('button') && set(e.target.textContent);
        set(2024)
    }

    const pile = $('pile');
    if (pile) {
        const cs = dots(pile, 289),
            W = '#fff',
            G = '#171717',
            B = '#ffd3e3';
        let cur;
        const lay = gs => {
            cur = gs;
            pile.querySelectorAll('p').forEach(p => p.remove());
            const w = pile.clientWidth,
                h = pile.clientHeight,
                L = 30,
                Q = gs.length > 1 ? 14 : 0;
            let d = 60,
                cols;
            const H = () => gs.reduce((s, g) => s + Math.ceil(g.n / cols) * d + L + Q, 0);
            do {
                d -= .5;
                cols = Math.floor(w / d)
            } while (H() > h && d > 5);
            let y = 0,
                k = 0;
            for (const g of gs) {
                const p = document.createElement('p');
                p.textContent = g.t;
                p.style.top = y + 'px';
                pile.append(p);
                y += L;
                for (let i = 0; i < g.n; i++, k++) {
                    const c = cs[k];
                    c.style.width = c.style.height = d - 3 + 'px';
                    c.style.transform = `translate(${(i%cols)*d}px,${y+Math.floor(i/cols)*d}px)`;
                    c.style.background = g.c;
                    c.style.opacity = 1;
                    c.style.transitionDelay = calm ? '0s' : (k % 50) * 5 + 'ms'
                }
                y += Math.ceil(g.n / cols) * d + Q
            }
            for (; k < 289; k++) {
                cs[k].style.opacity = 0;
                cs[k].style.transitionDelay = '0s'
            }
        };
        const V = {
            year: () => {
                const y = $('yr').value,
                    [t, g] = SPEND[y];
                $('yrl').textContent = y;
                $('yr').setAttribute('aria-valuetext', `${y}, $${t} billion`);
                $('pnote').textContent = `One coin is $1 billion. Medicare Part D spent $${t} billion in ${y}.`;
                lay([{
                    t: `GLP-1 drugs, $${g} billion`,
                    n: Math.round(g),
                    c: W
                }, {
                    t: `Everything else, $${(t-g).toFixed(1)} billion`,
                    n: Math.round(t) - Math.round(g),
                    c: G
                }])
            },
            why: () => {
                const f = $('threshold').value;
                const a = PARTD.drivers[f];
                $('pnote').textContent = 'About $1B per coin. Of $' + PARTD.up.toFixed(1) + 'B in increases, ' + (100 * a[0] / PARTD.up).toFixed(1) + '% came from drugs classified as volume driven at ' + f + '%.';
                lay(allocate(a, ['More use', 'New to data', 'Mixed', 'Price'], [G, W, B, '#FFB71B']))
            },
            deal: () => {
                $('pnote').textContent = 'About $1B per coin. White marks drugs selected for negotiation, using their 2024 gross spending.';
                lay(allocate(PARTD.deals, ['From 2026', 'From 2027', 'Other'], [W, W, G]))
            }
        };
        const box = $('sort'),
            show = k => {
                press(box, box.querySelector(`[data-v=${k}]`));
                $('yrbox').style.visibility = k === 'year' ? '' : 'hidden';
                V[k]()
            };
        box.onclick = e => e.target.dataset.v && show(e.target.dataset.v);
        $('yr').addEventListener('input', V.year);
        document.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => {
            $('yr').value = 2024;
            show(b.dataset.sort);
            pile.scrollIntoView({
                block: 'center'
            })
        });
        $('threshold').onchange = () => {show('why');pile.scrollIntoView({block:'center'})};
        const start = PARTD.years[2020][0],
            peak = start + PARTD.up,
            end = PARTD.years[2024][0];
        $('bridge').innerHTML = [
            ['2020', 0, start],
            ['Increases', start, peak],
            ['Decreases', end, peak],
            ['2024', 0, end]
        ].map(([name, a, b], i) => `<div><b>${name}</b><div style="background:${i===2?'#af3812':'#153961'};margin-top:${(peak-b)*.5}px;height:${(b-a)*.5}px"></div><span>${['','+','−',''][i]}$${(b-a).toFixed(1)}B</span></div>`).join('');
        $('effects').textContent = 'Net growth was $' + PARTD.net.toFixed(1) + 'B. For drugs with measurable effects, volume added $' + PARTD.volume.toFixed(1) + 'B and changes in unit spending contributed ' + PARTD.price.toFixed(1) + 'B. New, discontinued and unmatched records account for the remaining $' + (PARTD.net - PARTD.volume - PARTD.price).toFixed(1) + 'B.';
        let w0 = 0;
        new ResizeObserver(() => {
            if (pile.clientWidth !== w0) {
                w0 = pile.clientWidth;
                cur ? lay(cur) : show('why')
            }
        }).observe(pile);
        show('why')
    }

}
