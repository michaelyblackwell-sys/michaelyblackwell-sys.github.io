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
    // Medicaid call center tile.
    const calls = $('calls');
    if (calls) {
        const cs = dots(calls, 100),
            box = $('winters');
        const set = b => {
            const v = +b.dataset.v;
            cs.forEach((c, i) => c.classList.toggle('h', scatter(i) < v));
            $('hung').textContent = v > 20 ? 'At Maryland’s call center, 30 of 100 winter callers hung up before getting through.' : 'A year later, only 9 did. More people reached help.';
            press(box, b)
        };
        box.onclick = e => e.target.matches('button') && set(e.target);
        set(box.children[0])
    }

    // Medicaid enrollment: 100 dots per place, one dot is 1% of the people enrolled at the start.
    const places = $('places');
    if (places) {
        places.innerHTML = PLACES.map(p => `<li${p.n==='Maryland'?' class="md"':''}><div aria-hidden="true">${'<i></i>'.repeat(100)}</div><b></b><span>${p.n}</span></li>`).join('');
        const li = [...places.children],
            order = PLACES.map((_, k) => shuffle(k + 1)),
            mo = $('mo'),
            box = $('who');
        let who = 'all';
        const name = (i) => {
            const s = who === 'all' ? new Date(2023, 2 + i, 1) : new Date(2024, 6 + i, 1);
            return s.toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric'
            })
        };
        const draw = () => {
            const i = +mo.value;
            const counts = $('actual').checked;
            const palette = ['#151515', '#904421', '#174f75', '#006657', '#8e2158', '#644493', '#745700'];
            const lines = PLACES.map((p, k) => {
                const values = p[who].slice(0, i + 1);
                return `<polyline fill="none" stroke="${palette[k]}" stroke-width="${k?2:4}" points="${values.map((v,j)=>[44+540*j/mo.max,25+5*(100-v)].join(',')).join(' ')}"/>`;
            });
            $('trend').innerHTML = '<path d="M44 25H584 M44 75H584 M44 125H584 M44 175H584" stroke="#ccc"/><g font-size="13"><text x="2" y="29">0%</text><text x="2" y="79">−10%</text><text x="2" y="129">−20%</text><text x="2" y="179">−30%</text></g>' + lines.join('');
            $('point').textContent = (who === 'all' ? 'March 2023' : 'July 2024') + ' through ' + name(i);
            $('quality').innerHTML = PLACES.map((p, k) => `<tr><th style="color:${palette[k]}">${p.code}</th><td>${counts?p[who+'Count'][i].toLocaleString('en-US'):(p[who][i]-100).toFixed(1)+'%'}</td><td>${p.quality}</td></tr>`).join('');
            $('mol').textContent = name(i);
            mo.setAttribute('aria-valuetext', name(i));
            li.forEach((l, k) => {
                const v = PLACES[k][who][i],
                    n = Math.round(v),
                    d = (v - 100).toFixed(1);
                l.querySelectorAll('i').forEach((c, j) => c.classList.toggle('x', order[k][j] >= n));
                l.querySelector('b').textContent = i === 0 ? '0%' : (d > 0 ? '+' : '') + d + '%'
            });
            $('mnote').textContent = who === 'all' ? 'Each place starts with 100 dots, everyone enrolled in March 2023. A faded dot is 1% fewer people.' : 'Adults only. Each place starts with 100 dots, the adults enrolled in July 2024, the first month reported.'
        };
        $('actual').onchange = draw;
        const pick = k => {
            who = k;
            mo.max = PLACES[0][k].length - 1;
            mo.value = mo.max;
            press(box, box.querySelector(`[data-v=${k}]`));
            draw()
        };
        box.onclick = e => e.target.dataset.v && pick(e.target.dataset.v);
        mo.addEventListener('input', draw);
        document.querySelectorAll('[data-who]').forEach(b => b.onclick = () => {
            pick(b.dataset.who);
            places.scrollIntoView({
                block: 'center'
            })
        });
        pick('all')
    }

}
