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
    // Landing page: "Open one at random" opens a project, never the same one twice in a row.
    const luck = $('luck');
    if (luck) {
        const all = ['rent-vs-pay.html', 'medicare-part-d.html', 'medicaid.html', 'ai-rollout.html', 'dummy-book.html', 'root-words.html', 'one-too-many/index.html'];
        let last = '';
        const deal = () => {
            try {
                last = localStorage.getItem('last-project') || last
            } catch (e) {}
            const a = all.filter(p => p !== last);
            luck.href = a[Math.floor(Math.random() * a.length)]
        };
        luck.addEventListener('click', () => {
            last = luck.getAttribute('href');
            try {
                localStorage.setItem('last-project', last)
            } catch (e) {}
            setTimeout(deal, 0)
        });
        addEventListener('pageshow', deal);
        deal()
    }

    // Landing page: every nine seconds one of the seven guests ducks under the table, and comes back up drawn in a different style.
    const seven = document.querySelector('.seven');
    if (seven) {
        const looks = ['', 'paper-', 'ink-'],
            names = ['agnes', 'bram', 'cosima', 'dov', 'edie', 'nkem', 'maud'],
            row = [...seven.children],
            now = row.map(() => 0),
            still = matchMedia('(prefers-reduced-motion: reduce)');
        let last = -1;
        const pick = a => a[Math.floor(Math.random() * a.length)],
            later = (f, ms) => setTimeout(f, ms);
        const duck = () => {
            if (still.matches || document.hidden) return later(duck, 9000);
            const i = pick(row.map((_, n) => n).filter(n => n !== last)),
                to = pick([0, 1, 2].filter(n => n !== now[i])),
                g = row[i],
                img = new Image();
            const go = () => {
                last = i;
                g.className = 'down';
                later(() => {
                    now[i] = to;
                    g.style.background = to ? `url(${img.src}) 0 100%/100% auto no-repeat` : '';
                    g.className = 'up';
                    later(() => {
                        g.className = '';
                        later(duck, 5220)
                    }, 1260)
                }, 2520)
            };
            img.onload = go;
            img.onerror = () => later(duck, 9000);
            img.src = 'assets/' + (to ? 'guests/' + looks[to] + names[i] : 'guests') + '.svg'
        };
        later(duck, 7220)
    }


}
