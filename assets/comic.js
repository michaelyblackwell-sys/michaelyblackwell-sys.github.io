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
    // Dummy Book: a comic to flip through. Pages are assets/comic/page-1.svg and so on.
    const Book = (el, start, say) => {
        let at = start,
            add = false,
            busy = 0;
        const list = () => {
            const p = COMIC.alt.map((_, i) => i + 1);
            if (add) p.splice(3, 0, 0);
            return p
        };
        const one = () => el.id === 'book' && matchMedia('(max-width:800px)').matches;
        const face = (n, side) => {
            const p = list(),
                k = p[n - 1],
                d = document.createElement('div');
            d.className = 'pg ' + side;
            if (k === undefined) d.classList.add('none');
            else if (!k) {
                d.innerHTML = '<div class="new">New page</div>'
            } else {
                const m = new Image();
                m.src = `assets/comic/page-${k}.svg`;
                m.alt = COMIC.alt[k - 1];
                d.append(m);
                if (COMIC.reveals.includes(k)) {
                    const t = document.createElement('i');
                    t.className = 'mark' + (n % 2 ? ' off' : '');
                    d.append(t)
                }
            }
            return d
        };
        // left-hand pages are even, so a spread is pages n and n+1 with n even; page 1 sits alone on the right
        const left = n => n - n % 2;
        const draw = () => {
            el.classList.toggle('one', one());
            el.replaceChildren(...(one() ? [face(at, '')] : [face(left(at), 'l'), face(left(at) + 1, 'r')]));
            say && say({
                at,
                pages: one() ? [at] : [left(at), left(at) + 1].filter(n => n > 0 && n <= list().length),
                total: list().length,
                list: list(),
                add,
                last: one() ? at >= list().length : left(at) + 1 >= list().length,
                first: one() ? at === 1 : at < 2
            })
        };
        const go = d => {
            if (busy) return;
            const T = list().length;
            if (one()) {
                at = (at - 1 + d + T) % T + 1;
                draw();
                return
            }
            const a = left(at);
            let b = a + 2 * d;
            if (b > T) b = 0;
            if (b < 0) b = left(T);
            if (calm || Math.abs(b - a) !== 2) {
                at = b || 1;
                draw();
                return
            }
            busy = 1;
            const f = d > 0,
                leaf = document.createElement('div');
            leaf.className = 'leaf';
            const fr = face(f ? a + 1 : b + 1, 'r'),
                bk = face(f ? b : a, 'l');
            bk.classList.add('bk');
            leaf.append(fr, bk);
            el.replaceChildren(face(f ? a : b, 'l'), face(f ? b + 1 : a + 1, 'r'), leaf);
            leaf.style.transform = f ? 'rotateY(0deg)' : 'rotateY(-180deg)';
            leaf.getBoundingClientRect();
            requestAnimationFrame(() => {
                leaf.style.transform = f ? 'rotateY(-180deg)' : 'rotateY(0deg)'
            });
            setTimeout(() => {
                busy = 0;
                at = b || 1;
                draw()
            }, 580)
        };
        let was = null;
        const fit = () => {
            if (was !== one()) {
                was = one();
                draw()
            }
        };
        fit();
        matchMedia('(max-width:800px)').addEventListener('change', fit);
        return {
            go,
            set: v => {
                add = v;
                at = v ? 5 : 4;
                busy = 0;
                draw()
            }
        }
    };
    if ($('minibook')) {
        const b = Book($('minibook'), 2);
        $('turnit').onclick = () => b.go(1);
        $('minibook').onclick = () => b.go(1)
    }
    if ($('book')) {
        const b = Book($('book'), 1, s => {
            $('where').textContent = (s.pages.length > 1 ? `Pages ${s.pages[0]} and ${s.pages[1]}` : `Page ${s.pages[0]}`) + ` of ${s.total}`;
            $('prev').disabled = s.first;
            $('next').disabled = s.last;
            const rv = s.pages.filter(n => COMIC.reveals.includes(s.list[n - 1])),
                m = $('turnmsg');
            m.classList.toggle('bad', s.add && rv.length > 0);
            m.textContent = rv.length ? (s.add ? `The reveal moved to page ${rv[0]}, a right-hand page. Readers will see it before they get there.` : `Page ${rv[0]} is a reveal, and it waits behind a page turn. Good.`) : s.at === 1 ? `The sample is called “${COMIC.title}.” Turn the page.` : ''
        });
        $('prev').onclick = () => b.go(-1);
        $('next').onclick = () => b.go(1);
        $('book').onclick = () => {
            if (!$('next').disabled) b.go(1)
        };
        $('addpage').onclick = e => {
            const v = e.target.getAttribute('aria-pressed') !== 'true';
            e.target.setAttribute('aria-pressed', v);
            e.target.textContent = v ? 'Take the page out' : 'Add a page';
            b.set(v)
        };
        addEventListener('keydown', e => {
            if (e.target.tagName === 'INPUT') return;
            if (e.key === 'ArrowRight' && !$('next').disabled) b.go(1);
            if (e.key === 'ArrowLeft' && !$('prev').disabled) b.go(-1)
        })
    }


}
