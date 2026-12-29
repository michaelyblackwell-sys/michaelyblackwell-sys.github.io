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
    // Rent map: opens on each area's own entry-level pay (the finding). A salary, slid or typed, switches to one salary everywhere.
    // The board (projects.html) has the map and slider only. The rent page adds the salary box and a card for each county.
    const map = $('map');
    if (map) {
        // Yearly pay after 2026 federal, Maryland, county and payroll taxes, for one person taking the standard deductions. Same method as sql/02_views.sql in the project repository.
        const FED = [
                [0, .1],
                [12400, .12],
                [50400, .22],
                [105700, .24],
                [201775, .32],
                [256225, .35],
                [640600, .37]
            ],
            MD = [
                [0, .02],
                [1000, .03],
                [2000, .04],
                [3000, .0475],
                [100000, .05],
                [125000, .0525],
                [150000, .055],
                [250000, .0575]
            ];
        const tax = (steps, x) => steps.reduce((t, [from, rate], i) => t + rate * Math.max(0, Math.min(x, steps[i + 1] ? steps[i + 1][0] : Infinity) - from), 0);
        const home = (c, s) => {
            const md = Math.max(0, s - 3400 - (s <= 1e5 ? 3200 : s <= 125e3 ? 1600 : s <= 15e4 ? 800 : 0));
            return s - tax(FED, Math.max(0, s - 16100)) - tax(MD, md) - tax(c.l, md) - Math.min(s, 184500) * .062 - s * .0145 - Math.max(0, s - 2e5) * .009
        };
        // The share of take-home pay that may go to rent: 30% (the start, and all the board uses) or 40%.
        const SHARE = [.3, .4, .3];
        let rule = 0;
        // Refresh whole-dollar thresholds whenever rent or the local tax schedule changes.
        for (const c of COUNTIES) {
            c.q = SHARE.slice(0, 2).map(share => {
                let low = 0, high = Math.max(500000, c.r * 150);
                while (low < high) {
                    const mid = Math.floor((low + high) / 2);
                    if (home(c, mid) * share >= 12 * c.r) high = mid;
                    else low = mid + 1;
                }
                return low;
            });
        }
        const need = c => rule === 2 ? c.r * 40 : c.q[rule],
            fair = c => c.e >= need(c);
        const rentFor = (c, s) => (rule === 2 ? s : home(c, s)) / 12 * SHARE[rule],
            up = n => usd(Math.ceil(n / 100) * 100),
            near = n => usd(Math.round(n / 10) * 10);
        map.innerHTML = COUNTIES.map(c => `<path d="${c.d}"><title></title></path>`).join('');
        const ps = [...map.children],
            r = $('pay'),
            box = $('amount'),
            place = $('place');
        let ready = 0,
            salary = null,
            fits = 0,
            chosen = -1;
        const tips = () => ps.forEach((p, i) => {
            const c = COUNTIES[i];
            p.firstChild.textContent = `${c.n}: ${usd(c.r)} a month, takes ${up(need(c))} a year before taxes`;
            if (place) p.setAttribute('aria-label', `${c.n}, ${up(need(c))} a year before taxes`)
        });
        tips();
        const CITY = COUNTIES.find(c => c.n === 'Baltimore City');
        const paint = f => {
            let n = 0;
            ps.forEach((p, i) => {
                const on = f(COUNTIES[i]);
                n += on;
                if (on && ready && !p.classList.contains('o')) {
                    p.classList.add('new');
                    setTimeout(() => p.classList.remove('new'), 220)
                }
                p.classList.toggle('o', on)
            });
            ready = 1;
            fits = n;
            $('count').textContent = n + ' of 24'
        };
        const verdict = () => {
            const v = $('verdict');
            if (!v) return;
            const c = COUNTIES[chosen];
            const pay = salary === null ? c.e : salary,
                cap = rentFor(c, pay),
                ok = pay >= need(c);
            v.textContent = `${salary===null?`Entry-level pay here, ${usd(pay)},`:usd(pay)} brings home ${usd(home(c,pay)/12)} a month. ${rule===2?'The gross income rule allows':'That covers'} ${usd(cap)} in rent, ${ok?'enough for this one-bedroom':`${usd(Math.max(1,c.r-cap))} short`}.`;
            v.classList.toggle('no', !ok)
        };
        const oops = t => {
            if (!box) return;
            $('oops').textContent = t;
            box.setAttribute('aria-invalid', !!t)
        };
        const local = () => {
            salary = null;
            paint(fair);
            $('means').textContent = rule === 2 ? 'places fit a one-bedroom on 30% of local gross pay.' : 'places fit a one-bedroom on their own entry-level pay, after taxes.';
            if ($('home')) $('home').textContent = rule === 2 ? 'This uses income before taxes. Switch to take-home pay for a stricter comparison.' : rule ? 'Baltimore clears it by only $10 a month. The DC suburbs miss by more than $360.' : 'Baltimore misses by about $400 a month. The DC suburbs miss by more than $800.';
            $('local').hidden = true;
            if (box) {
                box.value = '';
                oops('')
            } else $('paylabel').textContent = 'Or try one salary everywhere';
            r.min = 32000;
            r.max = 130000;
            r.step = 100;
            r.value = 60000;
            r.removeAttribute('aria-valuetext');
            verdict()
        };
        // typing: leave the box alone while someone is still writing in it
        const one = (s, typing) => {
            salary = s;
            paint(c => need(c) <= s);
            $('means').textContent = `places would fit a one-bedroom if you earned ${usd(s)} in every one of them.`;
            if ($('home')) $('home').textContent = `In Baltimore City, you’d bring home about ${near(home(CITY,s)/12)} a month. This rule allows ${near(rentFor(CITY,s))} in rent.`;
            $('local').hidden = false;
            r.min = Math.min(32000, s);
            r.max = Math.max(130000, s);
            r.step = s % 100 === 0 ? 100 : 1;
            r.value = s;
            r.setAttribute('aria-valuetext', usd(s) + ' a year');
            if (box) {
                oops('');
                if (!typing) box.value = usd(s).slice(1)
            } else $('paylabel').textContent = usd(s) + ' everywhere';
            verdict()
        };
        r.addEventListener('input', () => one(+r.value));
        $('local').onclick = () => {
            local();
            r.focus()
        };
        const limit = $('rule');
        const setRule = n => {
            rule = n;
            press(limit, limit.children[n]);
            tips();
            if (salary === null) local();
            else one(salary, 1);
            if (chosen >= 0) choose(chosen)
        };
        if (limit)[...limit.children].forEach((b, n) => b.onclick = () => setRule(n));
        document.querySelectorAll('[data-pay]').forEach(b => b.onclick = () => {
            setRule(+b.dataset.rule);
            const t = +b.dataset.pay;
            if (place) choose(-1);
            scrollTo({
                top: 0
            });
            if (calm) return one(t);
            const a = Math.max(34000, t - 9000),
                t0 = performance.now();
            const f = now => {
                const k = Math.max(0, Math.min(1, (now - t0) / 1100));
                one(k === 1 ? t : Math.round((a + (t - a) * (1 - (1 - k) ** 3)) / 100) * 100);
                if (k < 1) requestAnimationFrame(f)
            };
            requestAnimationFrame(f)
        });

        // "$65,000", "65000", "65 000" and "65k" all read as 65000. Anything else is NaN.
        const money = t => {
            const m = /^\$?\s*(\d[\d,\s]*(?:\.\d*)?)\s*(k)?$/i.exec(t.trim());
            return m ? Math.round(parseFloat(m[1].replace(/[,\s]/g, '')) * (m[2] ? 1000 : 1)) : NaN
        };
        if (box) {
            const done = () => {
                const t = box.value.trim(),
                    s = money(t);
                if (!t) return local();
                if (s >= 1000 && s < 10000000) return one(s);
                oops('Type a yearly salary, like 65,000.')
            };
            box.addEventListener('input', () => {
                const s = money(box.value);
                if (s >= 1000 && s < 10000000) one(s, 1);
                else oops('')
            });
            box.addEventListener('change', done);
            box.addEventListener('keydown', e => {
                if (e.key === 'Enter') done()
            });
            box.addEventListener('focus', () => box.select())
        }

        // County card. The outline is drawn on top, so neighbors never cover it.
        let choose = () => {};
        if (place) {
            const NS = 'http://www.w3.org/2000/svg',
                pick = $('pick'),
                order = COUNTIES.map((c, i) => i).sort((a, b) => COUNTIES[a].n.localeCompare(COUNTIES[b].n));
            const line = cls => {
                    const p = document.createElementNS(NS, 'path');
                    p.setAttribute('class', cls);
                    map.append(p);
                    return p
                },
                edge = line('edge'),
                ring = line('ring'),
                dash = line('dash');
            pick.innerHTML += order.map(i => `<option value="${i}">${COUNTIES[i].n}</option>`).join('');
            const mid = c => {
                    const n = c.d.match(/-?[\d.]+/g).map(Number),
                        x = n.filter((_, i) => i % 2 < 1),
                        y = n.filter((_, i) => i % 2);
                    return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]
                },
                mids = COUNTIES.map(mid);
            const stop = i => ps.forEach((p, k) => p.setAttribute('tabindex', k === i ? 0 : -1));
            choose = i => {
                chosen = i;
                pick.value = i < 0 ? '' : i;
                ps.forEach((p, k) => p.setAttribute('aria-pressed', k === i));
                place.parentNode.classList.toggle('picked', i >= 0);
                if (i < 0) {
                    edge.removeAttribute('d');
                    ring.removeAttribute('d');
                    place.innerHTML = '';
                    return
                }
                const c = COUNTIES[i];
                stop(i);
                edge.setAttribute('d', c.d);
                ring.setAttribute('d', c.d);
                place.innerHTML = `<div class="card"><h2>${c.n}</h2><p class="big">${up(need(c))}</p><p class="sub">a year before taxes, the minimum to rent a one-bedroom on your own</p><dl><div><dt>${usd(c.r)}</dt><dd>a month in rent, ${SHARE[rule]*100}% ${rule===2?'of gross pay':'of take-home pay'}</dd></div><div><dt>${usd(home(c,need(c))/12)}</dt><dd>a month left after federal, state, county and payroll taxes</dd></div></dl><p class="also">Following 50/30/20 takes ${usd(c.m)}, with $900 a month of other essentials.</p><p id="verdict"></p><button id="shut" aria-label="Close ${c.n}">×</button></div>`;
                verdict();
                $('shut').onclick = () => {
                    choose(-1);
                    ps[i].focus({
                        preventScroll: true
                    })
                }
            };
            const near = (i, dx, dy) => {
                let best = i,
                    b = 1e9;
                mids.forEach(([x, y], k) => {
                    const u = (x - mids[i][0]) * dx + (y - mids[i][1]) * dy,
                        v = Math.abs((x - mids[i][0]) * dy) + Math.abs((y - mids[i][1]) * dx);
                    if (k !== i && u > 0 && v <= u * 1.5 && u + v * 1.5 < b) {
                        b = u + v * 1.5;
                        best = k
                    }
                });
                return best
            };
            const ARROWS = {
                ArrowLeft: [-1, 0],
                ArrowRight: [1, 0],
                ArrowUp: [0, -1],
                ArrowDown: [0, 1]
            };
            ps.forEach((p, i) => {
                const c = COUNTIES[i];
                p.setAttribute('role', 'button');
                p.addEventListener('click', () => choose(chosen === i ? -1 : i));
                p.addEventListener('focus', () => {
                    stop(i);
                    if (p.matches(':focus-visible')) dash.setAttribute('d', c.d)
                });
                p.addEventListener('blur', () => dash.removeAttribute('d'));
                p.addEventListener('keydown', e => {
                    const a = ARROWS[e.key];
                    if (a) {
                        e.preventDefault();
                        ps[near(i, ...a)].focus()
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        choose(chosen === i ? -1 : i)
                    }
                })
            });
            // Baltimore City is tiny on a phone, so touch screens get a bigger spot to tap
            const city = COUNTIES.findIndex(c => c.n === 'Baltimore City'),
                spot = document.createElementNS(NS, 'circle');
            spot.setAttribute('class', 'spot');
            spot.setAttribute('cx', mids[city][0]);
            spot.setAttribute('cy', mids[city][1]);
            spot.setAttribute('r', 32);
            map.append(spot);
            spot.addEventListener('click', () => choose(chosen === city ? -1 : city));
            pick.addEventListener('change', () => choose(pick.value === '' ? -1 : +pick.value));
            document.addEventListener('keydown', e => {
                if (e.key === 'Escape' && chosen >= 0) {
                    const i = chosen,
                        back = place.contains(document.activeElement);
                    choose(-1);
                    if (back) ps[i].focus({
                        preventScroll: true
                    })
                }
            });
            stop(order[0]);
            choose(-1)
        }
        if ($('compareA')) {
            const a = $('compareA'),
                b = $('compareB');
            for (const menu of [a, b]) {
                for (const c of [...COUNTIES].sort((x, y) => x.n.localeCompare(y.n))) menu.add(new Option(c.n, c.n));
            }
            a.value = 'Baltimore City';
            b.value = 'Montgomery County';

            function compare() {
                const costs = ['benefits', 'retire', 'travel'].map(k => Math.max(0, +$(k).value || 0));
                const split = $('splitRent').checked;
                $('results').innerHTML = [a, b].map(m => {
                    const c = COUNTIES.find(c => c.n === m.value),
                        gross = salary ?? c.e,
                        net = home(c, gross) / 12,
                        price = split ? c.two / 2 : c.r;
                    const remaining = net - price - costs.reduce((a, b) => a + b, 0);
                    return `<article><h3>${c.n}</h3><p>${usd(gross)} salary · ${usd(net)} monthly take-home</p><p>Rent share ${price.toLocaleString('en-US',{style:'currency',currency:'USD'})} · ${(price/net*100).toFixed(1)}% of net</p><strong>${usd(Math.abs(remaining))} ${remaining<0?'short':'left'} per month</strong></article>`;
                }).join('')
            }
            $('comparison').oninput = compare;
            new MutationObserver(compare).observe($('means'), {
                childList: true
            });
            compare()
        }
        local()
    }
    // Names the four counties that fit, on the map itself. Each name shows only while its county is filled in.
    {
        const map = document.getElementById('map');
        if (map) {
            const NS = 'http://www.w3.org/2000/svg',
                phone = matchMedia('(max-width:800px)').matches;
            const at = phone ? {
                'Garrett County': [2, -10, 'start', 'Garrett'],
                'Allegany County': [114, -10, 'start', 'Allegany'],
                'Washington County': [243, -10, 'start', 'Washington'],
                'Somerset County': [652, 462, 'end', 'Somerset']
            } : {
                'Garrett County': [0, -6, 'start', 'Garrett'],
                'Allegany County': [111, -6, 'start', 'Allegany'],
                'Washington County': [227, -6, 'start', 'Washington'],
                'Somerset County': [660, 452, 'end', 'Somerset']
            };
            COUNTIES.forEach((c, i) => {
                const a = at[c.n];
                if (!a) return;
                const t = document.createElementNS(NS, 'text');
                t.setAttribute('x', a[0]);
                t.setAttribute('y', a[1]);
                t.setAttribute('text-anchor', a[2]);
                t.setAttribute('aria-hidden', 'true');
                t.textContent = a[3];
                map.append(t);
                const p = map.querySelectorAll('path')[i],
                    see = () => t.classList.toggle('on', p.classList.contains('o'));
                new MutationObserver(see).observe(p, {
                    attributes: true,
                    attributeFilter: ['class']
                });
                see()
            })
        }
    }

    // 24 counters under the headline number, one for each place. They follow the map.
    {
        const c = document.getElementById('count'),
            d = document.querySelector('.dots');
        if (c && d) {
            d.innerHTML = '<i></i>'.repeat(24);
            const see = () => {
                const n = parseInt(c.textContent);
                [...d.children].forEach((x, i) => x.classList.toggle('o', i < n))
            };
            new MutationObserver(see).observe(c, {
                childList: true
            });
            see()
        }
    }

}
