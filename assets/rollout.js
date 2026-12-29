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
    // AI rollout tile.
    const reps = $('reps');
    if (reps) {
        const cs = dots(reps, 380),
            box = $('waves');
        const set = b => {
            const v = +b.dataset.v;
            cs.forEach((c, i) => {
                c.classList.toggle('o', i < v);
                c.style.transitionDelay = calm ? '0s' : i * 3 + 'ms'
            });
            $('plan').textContent = v < 99 ? 'Start with 40 of 380 sales reps.' : 'Then all 380, in three waves.';
            press(box, b)
        };
        box.onclick = e => e.target.matches('button') && set(e.target);
        set(box.children[0])
    }

    // AI rollout page: the visitor makes the go or no-go call before each wave.
    const crew = $('crew');
    if (crew) {
        const cs = dots(crew, 380);
        const S = [{
            n: 0,
            m: 'Months 1 and 2',
            t: 'Prepare',
            p: 'Name the sponsors, clean the data and say what will be tracked. Nobody has the tool yet.',
            go: 'Start the pilot'
        }, {
            n: 40,
            m: 'Months 3 to 5',
            t: 'Pilot, then the first gate',
            p: '40 reps in 4 districts try it. Go only if:',
            l: ['two monthly audits show no compliance misses', '70% of pilot users are active every week', 'reps get back at least 1.5 hours of admin a week'],
            go: 'Go, start wave 1',
            no: 1
        }, {
            n: 170,
            m: 'Months 6 to 10',
            t: 'Wave 1, then a lighter gate',
            p: '130 more reps join. Go only if:',
            l: ['the compliance checks still hold', '60% of the wave is active weekly by week 4'],
            go: 'Go, start wave 2',
            no: 1
        }, {
            n: 290,
            m: 'Months 6 to 10',
            t: 'Wave 2, then the last gate',
            p: '120 more reps join. Go only if:',
            l: ['the compliance checks still hold', '60% of the wave is active weekly by week 4'],
            go: 'Go, start wave 3',
            no: 1
        }, {
            n: 380,
            m: 'Months 10 to 12',
            t: 'Everyone has it. Now make it stick',
            p: 'Retire the old call-note process, change the scorecards and hand the tool to its owners. The goal by month 12 is 60% of users relying on it for most of their calls.',
            go: 'Start over'
        }];
        let k = 1,
            retested = false;
        const draw = (f) => {
            const s = S[k];
            cs.forEach((c, i) => {
                c.classList.toggle('o', i < s.n);
                c.style.transitionDelay = calm ? '0s' : (i % 130) * 4 + 'ms'
            });
            $('live').textContent = `${s.n} of 380`;
            $('when').textContent = s.m;
            $('gate').innerHTML = `<h2>${s.t}</h2><p>${s.p}</p>${s.l?`<ul>${s.l.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}<div class="pills"><button class="yes" id="yes">${s.go}</button>${s.no?'<button id="no">Not yet</button>':''}</div>`;
            $('yes').onclick = () => {
                k = (k + 1) % S.length;
                draw(1)
            };
            if (s.no) $('no').onclick = () => {
                $('gate').innerHTML = `<h2>Good call</h2><p>${k===1?'Fix what missed and test again for 4 weeks. The other 340 reps keep working the old way until it is ready.':'The next wave waits until the last one is really using it.'}</p><div class="pills"><button class="yes" id="yes">Check the gate again</button></div>`;
                $('yes').onclick = () => draw(1);
                $('yes').focus()
            };
            if (s.no) {
                const pass = k !== 1 || retested;
                const msg = document.createElement('p');
                msg.textContent = 'Simulated results · ' + (pass ? (k === 1 ? '32 of 40 active weekly, 1.8 hours saved, both audits clean.' : k === 2 ? '85 of 130 active at week four. Audits clean.' : '78 of 120 active at week four. Audits clean.') : '26 of 40 active weekly, 1.2 hours saved, both audits clean. Choose Not yet to retest in four weeks.');
                $('gate').insertBefore(msg, $('yes').parentElement);
                if (!pass) {
                    $('yes').disabled = true;
                    $('no').onclick = () => {
                        retested = true;
                        draw(1)
                    }
                }
            } else retested = false;
            if (f)($('yes').disabled ? $('no') : $('yes')).focus({
                preventScroll: true
            })
        };
        draw()
    }

}

if(document.getElementById('cohorts')){
 const cohorts=[["Pilot", 40, 32, 39, 2], ["Wave 1", 130, 85, 121, 5], ["Wave 2", 120, 78, 112, 5], ["Wave 3", 90, 56, 82, 4]];
 const field=id=>document.getElementById(id);
 field('cohorts').outerHTML='<table><caption>Simulated adoption after rollout</caption><thead><tr><th>Group</th><th>Active</th><th>Trained</th><th>Review</th></tr></thead><tbody>'+cohorts.map(([name,n,a,t,r])=>`<tr><th>${name}</th><td>${a}/${n}</td><td>${t}/${n}</td><td>${r}</td></tr>`).join('')+'</tbody></table>';
 const active=cohorts.reduce((s,r)=>s+r[2],0);
 function update(){
  const [hours,rate,fee]=['savedHours','rate','license'].map(id=>Math.max(0,+field(id).value||0));
  const annual=hours*46*active,cost=380*fee*12;
  const dollars=x=>x.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  field('value').textContent=`${active} active reps · ${annual.toLocaleString('en-US')} hours per year · ${dollars(cost)} in licenses · ${dollars(annual*rate-cost)} net capacity value`;
 }
 for(const id of ['savedHours','rate','license'])field(id).oninput=update;
 update();
}
