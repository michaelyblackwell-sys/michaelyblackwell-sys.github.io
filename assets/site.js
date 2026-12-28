{
const $=i=>document.getElementById(i),usd=n=>'$'+Math.round(n).toLocaleString('en-US');
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const dots=(el,n)=>{el.innerHTML='<i></i>'.repeat(n);return [...el.children]};
const press=(box,b)=>{for(const x of box.children)x.setAttribute('aria-pressed',x===b)};
// a fixed, scattered order, so dots do not vanish in rows
const shuffle=seed=>{const a=[...Array(100).keys()];let s=seed*7919+13;for(let i=99;i>0;i--){s=(s*16807)%2147483647;const j=s%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const mix=shuffle(3),scatter=i=>mix[i];

// Landing page: click the coin or slide it along the line. Either way it wipes the words off as it passes, then the projects open.
const way=$('way');
if(way){const c=way.querySelector('i'),words=way.querySelector('span');let x0=null,from=0,at=0,moved=0,run=0,leaving=0;const max=()=>way.clientWidth-c.offsetWidth;
const put=x=>{at=x;c.style.transform=`translateX(${x}px)`;words.style.clipPath=`inset(-9px -9px -9px ${Math.max(-9,x+c.offsetWidth/2-words.offsetLeft)}px)`};
const rest=()=>{cancelAnimationFrame(run);x0=null;at=moved=leaving=0;way.classList.remove('held');c.style.transform=words.style.clipPath=''};
const roll=(to,ms,then)=>{cancelAnimationFrame(run);way.classList.add('held');const a=at,t0=performance.now();const f=now=>{const k=Math.max(0,Math.min(1,(now-t0)/ms));put(a+(to-a)*(k<.5?2*k*k:1-2*(1-k)**2));if(k<1)run=requestAnimationFrame(f);else then()};run=requestAnimationFrame(f)};
const leave=()=>{if(leaving)return;leaving=1;const go=()=>location.href=way.href;if(calm)return go();const m=max();roll(m,Math.max(120,750*(1-at/m)),()=>setTimeout(go,90))};
const where=()=>c.getBoundingClientRect().left-way.getBoundingClientRect().left;
way.draggable=false;way.addEventListener('dragstart',e=>e.preventDefault());
c.addEventListener('pointerdown',e=>{if(leaving||e.button)return;cancelAnimationFrame(run);from=at=where();x0=e.clientX;moved=0;c.setPointerCapture(e.pointerId)});
c.addEventListener('pointermove',e=>{if(x0===null)return;const d=e.clientX-x0;if(Math.abs(d)>5)moved=1;if(moved){way.classList.add('held');put(Math.max(0,Math.min(max(),from+d)))}});
const up=()=>{if(x0===null)return;x0=null;if(!moved)return;if(at>max()*.8)leave();else roll(0,calm?1:300,rest)};
c.addEventListener('pointerup',up);c.addEventListener('pointercancel',()=>{if(x0===null)return;x0=null;roll(0,calm?1:300,rest)});
way.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(moved){moved=0;return}at=where();leave()});
// coming back with the browser's Back button: the words are there again
addEventListener('pageshow',rest)}

// Landing page: the big logo opens a project at random, never the same one twice in a row.
const luck=$('luck');
if(luck){const all=['rent-vs-pay.html','medicare-part-d.html','medicaid.html','ai-rollout.html','dummy-book.html','root-words.html','one-too-many/index.html'];let last='';
const deal=()=>{try{last=localStorage.getItem('last-project')||last}catch(e){}const a=all.filter(p=>p!==last);luck.href=a[Math.floor(Math.random()*a.length)]};
luck.addEventListener('click',()=>{last=luck.getAttribute('href');try{localStorage.setItem('last-project',last)}catch(e){}setTimeout(deal,0)});
addEventListener('pageshow',deal);deal()}

// Landing page: every nine seconds one of the seven guests ducks under the table, and comes back up drawn in a different style.
const seven=document.querySelector('.seven');
if(seven){const looks=['guests.svg','guests-paper.png','guests-ink.png'],row=[...seven.children],now=row.map(()=>0),still=matchMedia('(prefers-reduced-motion: reduce)');let last=-1;
const pick=a=>a[Math.floor(Math.random()*a.length)],later=(f,ms)=>setTimeout(f,ms);
const duck=()=>{if(still.matches||document.hidden)return later(duck,9000);
const i=pick(row.map((_,n)=>n).filter(n=>n!==last)),to=pick([0,1,2].filter(n=>n!==now[i])),g=row[i],img=new Image();
const go=()=>{last=i;g.className='down';later(()=>{now[i]=to;g.style.backgroundImage=`url(${img.src})`;g.className='up';later(()=>{g.className='';later(duck,5220)},1260)},2520)};
img.onload=go;img.onerror=()=>later(duck,9000);img.src='assets/'+looks[to]};
later(duck,7220)}

// Rent map: opens on each area's own entry-level pay (the finding). A salary, slid or typed, switches to one salary everywhere.
// The board (projects.html) has the map and slider only. The rent page adds the salary box and a card for each county.
const map=$('map');
if(map){
// Yearly pay after 2026 federal, Maryland, county and payroll taxes, for one person taking the standard deductions. Same method as sql/02_views.sql in the project repository.
const FED=[[0,.1],[12400,.12],[50400,.22],[105700,.24],[201775,.32],[256225,.35],[640600,.37]],MD=[[0,.02],[1000,.03],[2000,.04],[3000,.0475],[100000,.05],[125000,.0525],[150000,.055],[250000,.0575]];
const tax=(steps,x)=>steps.reduce((t,[from,rate],i)=>t+rate*Math.max(0,Math.min(x,steps[i+1]?steps[i+1][0]:Infinity)-from),0);
const home=(c,s)=>{const md=Math.max(0,s-3400-(s<=1e5?3200:s<=125e3?1600:s<=15e4?800:0));return s-tax(FED,Math.max(0,s-16100))-tax(MD,md)-tax(c.l,md)-Math.min(s,184500)*.062-s*.0145-Math.max(0,s-2e5)*.009};
// The share of take-home pay that may go to rent: 30% (the start, and all the board uses) or 40%.
const SHARE=[.3,.4];let rule=0;const need=c=>c.q[rule],fair=c=>c.e>=need(c);
const rentFor=(c,s)=>home(c,s)/12*SHARE[rule],up=n=>usd(Math.ceil(n/100)*100),near=n=>usd(Math.round(n/10)*10);
map.innerHTML=COUNTIES.map(c=>`<path d="${c.d}"><title></title></path>`).join('');
const ps=[...map.children],r=$('pay'),box=$('amount'),place=$('place');let ready=0,salary=null,fits=0,chosen=-1;
const tips=()=>ps.forEach((p,i)=>{const c=COUNTIES[i];p.firstChild.textContent=`${c.n}: ${usd(c.r)} a month, takes ${up(need(c))} a year before taxes`;if(place)p.setAttribute('aria-label',`${c.n}, ${up(need(c))} a year before taxes`)});tips();
const CITY=COUNTIES.find(c=>c.n==='Baltimore City');
const paint=f=>{let n=0;ps.forEach((p,i)=>{const on=f(COUNTIES[i]);n+=on;if(on&&ready&&!p.classList.contains('o')){p.classList.add('new');setTimeout(()=>p.classList.remove('new'),220)}p.classList.toggle('o',on)});ready=1;fits=n;$('count').textContent=n+' of 24'};
const verdict=()=>{const v=$('verdict');if(!v)return;const c=COUNTIES[chosen];
const pay=salary===null?c.e:salary,cap=rentFor(c,pay),ok=pay>=need(c);
v.textContent=`${salary===null?`Entry-level pay here, ${usd(pay)},`:usd(pay)} brings home ${usd(home(c,pay)/12)} a month. That covers ${usd(cap)} in rent, ${ok?'enough for this one-bedroom':`${usd(Math.max(1,c.r-cap))} short`}.`;v.classList.toggle('no',!ok)};
const oops=t=>{if(!box)return;$('oops').textContent=t;box.setAttribute('aria-invalid',!!t)};
const local=()=>{salary=null;paint(fair);$('means').textContent='places fit a one-bedroom on their own entry-level pay, after taxes.';if($('home'))$('home').textContent=rule?'Baltimore clears it by only $10 a month. The DC suburbs miss by more than $360.':'Baltimore misses by about $400 a month. The DC suburbs miss by more than $800.';$('local').hidden=true;if(box){box.value='';oops('')}else $('paylabel').textContent='Or try one salary everywhere';r.removeAttribute('aria-valuetext');verdict()};
// typing: leave the box alone while someone is still writing in it
const one=(s,typing)=>{salary=s;paint(c=>need(c)<=s);$('means').textContent=`places would fit a one-bedroom if you earned ${usd(s)} in every one of them.`;if($('home'))$('home').textContent=`After taxes you’d bring home about ${near(home(CITY,s)/12)} a month, enough for ${near(rentFor(CITY,s))} in rent.`;$('local').hidden=false;r.value=s;r.setAttribute('aria-valuetext',usd(s)+' a year');if(box){oops('');if(!typing)box.value=usd(s).slice(1)}else $('paylabel').textContent=usd(s)+' everywhere';verdict()};
r.addEventListener('input',()=>one(+r.value));$('local').onclick=()=>{local();r.focus()};
const limit=$('rule');
const setRule=n=>{rule=n;press(limit,limit.children[n]);tips();if(salary===null)local();else one(salary,1);if(chosen>=0)choose(chosen)};
if(limit)[...limit.children].forEach((b,n)=>b.onclick=()=>setRule(n));
document.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>{setRule(+b.dataset.rule);const t=+b.dataset.pay;if(place)choose(-1);scrollTo({top:0});if(calm)return one(t);const a=Math.max(34000,t-9000),t0=performance.now();const f=now=>{const k=Math.max(0,Math.min(1,(now-t0)/1100));one(k===1?t:Math.round((a+(t-a)*(1-(1-k)**3))/100)*100);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)});

// "$65,000", "65000", "65 000" and "65k" all read as 65000. Anything else is NaN.
const money=t=>{const m=/^\$?\s*(\d[\d,\s]*(?:\.\d*)?)\s*(k)?$/i.exec(t.trim());return m?Math.round(parseFloat(m[1].replace(/[,\s]/g,''))*(m[2]?1000:1)):NaN};
if(box){const done=()=>{const t=box.value.trim(),s=money(t);if(!t)return local();if(s>=1000&&s<10000000)return one(s);oops('Type a yearly salary, like 65,000.')};
box.addEventListener('input',()=>{const s=money(box.value);if(s>=10000&&s<10000000)one(s,1);else oops('')});
box.addEventListener('change',done);box.addEventListener('keydown',e=>{if(e.key==='Enter')done()});box.addEventListener('focus',()=>box.select())}

// County card. The outline is drawn on top, so neighbors never cover it.
let choose=()=>{};
if(place){const NS='http://www.w3.org/2000/svg',pick=$('pick'),order=COUNTIES.map((c,i)=>i).sort((a,b)=>COUNTIES[a].n.localeCompare(COUNTIES[b].n));
const line=cls=>{const p=document.createElementNS(NS,'path');p.setAttribute('class',cls);map.append(p);return p},edge=line('edge'),ring=line('ring'),dash=line('dash');
pick.innerHTML+=order.map(i=>`<option value="${i}">${COUNTIES[i].n}</option>`).join('');
const mid=c=>{const n=c.d.match(/-?[\d.]+/g).map(Number),x=n.filter((_,i)=>i%2<1),y=n.filter((_,i)=>i%2);return[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2]},mids=COUNTIES.map(mid);
const stop=i=>ps.forEach((p,k)=>p.setAttribute('tabindex',k===i?0:-1));
choose=i=>{chosen=i;pick.value=i<0?'':i;ps.forEach((p,k)=>p.setAttribute('aria-pressed',k===i));place.parentNode.classList.toggle('picked',i>=0);
if(i<0){edge.removeAttribute('d');ring.removeAttribute('d');place.innerHTML='';return}
const c=COUNTIES[i];stop(i);edge.setAttribute('d',c.d);ring.setAttribute('d',c.d);
place.innerHTML=`<div class="card"><h2>${c.n}</h2><p class="big">${up(need(c))}</p><p class="sub">a year before taxes, the minimum to rent a one-bedroom on your own</p><dl><div><dt>${usd(c.r)}</dt><dd>a month in rent, ${SHARE[rule]*100}% of what you’d bring home</dd></div><div><dt>${usd(home(c,need(c))/12)}</dt><dd>a month left after federal, state, county and payroll taxes</dd></div></dl><p class="also">Following 50/30/20 takes ${usd(c.m)}, with $900 a month of other essentials.</p><p id="verdict"></p><button id="shut" aria-label="Close ${c.n}">×</button></div>`;
verdict();$('shut').onclick=()=>{choose(-1);ps[i].focus({preventScroll:true})}};
const near=(i,dx,dy)=>{let best=i,b=1e9;mids.forEach(([x,y],k)=>{const u=(x-mids[i][0])*dx+(y-mids[i][1])*dy,v=Math.abs((x-mids[i][0])*dy)+Math.abs((y-mids[i][1])*dx);if(k!==i&&u>0&&v<=u*1.5&&u+v*1.5<b){b=u+v*1.5;best=k}});return best};
const ARROWS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
ps.forEach((p,i)=>{const c=COUNTIES[i];p.setAttribute('role','button');
p.addEventListener('click',()=>choose(chosen===i?-1:i));
p.addEventListener('focus',()=>{stop(i);if(p.matches(':focus-visible'))dash.setAttribute('d',c.d)});p.addEventListener('blur',()=>dash.removeAttribute('d'));
p.addEventListener('keydown',e=>{const a=ARROWS[e.key];if(a){e.preventDefault();ps[near(i,...a)].focus()}else if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(chosen===i?-1:i)}})});
// Baltimore City is tiny on a phone, so touch screens get a bigger spot to tap
const city=COUNTIES.findIndex(c=>c.n==='Baltimore City'),spot=document.createElementNS(NS,'circle');spot.setAttribute('class','spot');spot.setAttribute('cx',mids[city][0]);spot.setAttribute('cy',mids[city][1]);spot.setAttribute('r',32);map.append(spot);spot.addEventListener('click',()=>choose(chosen===city?-1:city));
pick.addEventListener('change',()=>choose(pick.value===''?-1:+pick.value));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&chosen>=0){const i=chosen,back=place.contains(document.activeElement);choose(-1);if(back)ps[i].focus({preventScroll:true})}});
stop(order[0]);choose(-1)}
local()}

// Medicare spending in billions: total and GLP-1 drugs.
const SPEND={2020:[194.1,7.2],2021:[213.5,10.2],2022:[239.8,14.2],2023:[275.8,22.6],2024:[288.7,27.9]};
const coins=$('coins');
if(coins){const cs=dots(coins,289),box=$('years');box.innerHTML=Object.keys(SPEND).map(y=>`<button>${y}</button>`).join('');
const set=y=>{const [t,g]=SPEND[y].map(Math.round);$('total').innerHTML=`$${SPEND[y][0]}<small> billion</small>`;cs.forEach((c,i)=>{const k=288-i;c.classList.toggle('x',k>=t);c.classList.toggle('w',k<t&&k>=t-g);c.style.transitionDelay=calm?'0s':(k%60)*6+'ms'});press(box,[...box.children].find(b=>b.textContent==y))};
box.onclick=e=>e.target.matches('button')&&set(e.target.textContent);set(2024)}

const pile=$('pile');
if(pile){const cs=dots(pile,289),W='#fff',G='#C9AE81',B='#4a779f';let cur;
const lay=gs=>{cur=gs;pile.querySelectorAll('p').forEach(p=>p.remove());const w=pile.clientWidth,h=pile.clientHeight,L=30,Q=gs.length>1?14:0;let d=60,cols;const H=()=>gs.reduce((s,g)=>s+Math.ceil(g.n/cols)*d+L+Q,0);do{d-=.5;cols=Math.floor(w/d)}while(H()>h&&d>5);
let y=0,k=0;for(const g of gs){const p=document.createElement('p');p.textContent=g.t;p.style.top=y+'px';pile.append(p);y+=L;for(let i=0;i<g.n;i++,k++){const c=cs[k];c.style.width=c.style.height=d-3+'px';c.style.transform=`translate(${(i%cols)*d}px,${y+Math.floor(i/cols)*d}px)`;c.style.background=g.c;c.style.opacity=1;c.style.transitionDelay=calm?'0s':(k%50)*5+'ms'}y+=Math.ceil(g.n/cols)*d+Q}for(;k<289;k++){cs[k].style.opacity=0;cs[k].style.transitionDelay='0s'}};
const V={year:()=>{const y=$('yr').value,[t,g]=SPEND[y];$('yrl').textContent=y;$('yr').setAttribute('aria-valuetext',`${y}, $${t} billion`);$('pnote').textContent=`One coin is $1 billion. Medicare Part D spent $${t} billion in ${y}.`;lay([{t:`GLP-1 drugs, $${g} billion`,n:Math.round(g),c:W},{t:`Everything else, $${(t-g).toFixed(1)} billion`,n:Math.round(t)-Math.round(g),c:G}])},
why:()=>{$('pnote').textContent='One coin is $1 billion. These are the drugs whose spending rose from 2020 to 2024: $140 billion of increases, before the drugs that fell.';lay([{t:'More use, 66%',n:92,c:G},{t:'New drugs, 22%',n:31,c:W},{t:'A mix, 8%',n:11,c:B},{t:'Higher prices, 4%',n:5,c:'#f08a6c'}])},
deal:()=>{$('pnote').textContent='One coin is $1 billion of 2024 spending. White coins are drugs with a Medicare price set by negotiation, 36% of the total.';lay([{t:'Negotiated price from 2026, $61.3 billion',n:61,c:W},{t:'Negotiated price from 2027, $42.4 billion',n:42,c:W},{t:'Everything else, $185 billion',n:186,c:G}])}};
const box=$('sort'),show=k=>{press(box,box.querySelector(`[data-v=${k}]`));$('yrbox').style.visibility=k==='year'?'':'hidden';V[k]()};
box.onclick=e=>e.target.dataset.v&&show(e.target.dataset.v);$('yr').addEventListener('input',V.year);
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{$('yr').value=2024;show(b.dataset.sort);pile.scrollIntoView({block:'center'})});
let w0=0;new ResizeObserver(()=>{if(pile.clientWidth!==w0){w0=pile.clientWidth;cur?lay(cur):show('why')}}).observe(pile);show('why')}

// Medicaid call center tile.
const calls=$('calls');
if(calls){const cs=dots(calls,100),box=$('winters');const set=b=>{const v=+b.dataset.v;cs.forEach((c,i)=>c.classList.toggle('h',scatter(i)<v));$('hung').textContent=v>20?'At Maryland’s call center, 30 of 100 winter callers hung up before getting through.':'A year later, only 9 did. More people reached help.';press(box,b)};box.onclick=e=>e.target.matches('button')&&set(e.target);set(box.children[0])}

// Medicaid enrollment: 100 dots per place, one dot is 1% of the people enrolled at the start.
const places=$('places');
if(places){places.innerHTML=PLACES.map(p=>`<li${p.n==='Maryland'?' class="md"':''}><div aria-hidden="true">${'<i></i>'.repeat(100)}</div><b></b><span>${p.n}</span></li>`).join('');
const li=[...places.children],order=PLACES.map((_,k)=>shuffle(k+1)),mo=$('mo'),box=$('who');let who='all';const name=(i)=>{const s=who==='all'?new Date(2023,2+i,1):new Date(2024,6+i,1);return s.toLocaleDateString('en-US',{month:'long',year:'numeric'})};
const draw=()=>{const i=+mo.value;$('mol').textContent=name(i);mo.setAttribute('aria-valuetext',name(i));li.forEach((l,k)=>{const v=PLACES[k][who][i],n=Math.round(v),d=(v-100).toFixed(1);l.querySelectorAll('i').forEach((c,j)=>c.classList.toggle('x',order[k][j]>=n));l.querySelector('b').textContent=i===0?'100%':(d>0?'+':'')+d+'%'});
$('mnote').textContent=who==='all'?'Each place starts with 100 dots, everyone enrolled in March 2023. A faded dot is 1% fewer people.':'Adults only. Each place starts with 100 dots, the adults enrolled in July 2024, the first month reported.'};
const pick=k=>{who=k;mo.max=PLACES[0][k].length-1;mo.value=mo.max;press(box,box.querySelector(`[data-v=${k}]`));draw()};
box.onclick=e=>e.target.dataset.v&&pick(e.target.dataset.v);mo.addEventListener('input',draw);
document.querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{pick(b.dataset.who);places.scrollIntoView({block:'center'})});pick('all')}

// Dummy Book: a comic to flip through. Pages are assets/comic/page-1.svg and so on.
const Book=(el,start,say)=>{let at=start,add=false,busy=0;const list=()=>{const p=COMIC.alt.map((_,i)=>i+1);if(add)p.splice(3,0,0);return p};
const one=()=>el.id==='book'&&matchMedia('(max-width:800px)').matches;
const face=(n,side)=>{const p=list(),k=p[n-1],d=document.createElement('div');d.className='pg '+side;if(k===undefined)d.classList.add('none');else if(!k){d.innerHTML='<div class="new">New page</div>'}else{const m=new Image();m.src=`assets/comic/page-${k}.svg`;m.alt=COMIC.alt[k-1];d.append(m);if(COMIC.reveals.includes(k)){const t=document.createElement('i');t.className='mark'+(n%2?' off':'');d.append(t)}}return d};
// left-hand pages are even, so a spread is pages n and n+1 with n even; page 1 sits alone on the right
const left=n=>n-n%2;
const draw=()=>{el.classList.toggle('one',one());el.replaceChildren(...(one()?[face(at,'')]:[face(left(at),'l'),face(left(at)+1,'r')]));say&&say({at,pages:one()?[at]:[left(at),left(at)+1].filter(n=>n>0&&n<=list().length),total:list().length,list:list(),add,last:one()?at>=list().length:left(at)+1>=list().length,first:one()?at===1:at<2})};
const go=d=>{if(busy)return;const T=list().length;if(one()){at=(at-1+d+T)%T+1;draw();return}
const a=left(at);let b=a+2*d;if(b>T)b=0;if(b<0)b=left(T);if(calm||Math.abs(b-a)!==2){at=b||1;draw();return}
busy=1;const f=d>0,leaf=document.createElement('div');leaf.className='leaf';const fr=face(f?a+1:b+1,'r'),bk=face(f?b:a,'l');bk.classList.add('bk');leaf.append(fr,bk);
el.replaceChildren(face(f?a:b,'l'),face(f?b+1:a+1,'r'),leaf);leaf.style.transform=f?'rotateY(0deg)':'rotateY(-180deg)';leaf.getBoundingClientRect();requestAnimationFrame(()=>{leaf.style.transform=f?'rotateY(-180deg)':'rotateY(0deg)'});setTimeout(()=>{busy=0;at=b||1;draw()},580)};
let was=null;const fit=()=>{if(was!==one()){was=one();draw()}};fit();matchMedia('(max-width:800px)').addEventListener('change',fit);
return{go,set:v=>{add=v;at=v?5:4;busy=0;draw()}}};
if($('minibook')){const b=Book($('minibook'),2);$('turnit').onclick=()=>b.go(1);$('minibook').onclick=()=>b.go(1)}
if($('book')){const b=Book($('book'),1,s=>{$('where').textContent=(s.pages.length>1?`Pages ${s.pages[0]} and ${s.pages[1]}`:`Page ${s.pages[0]}`)+` of ${s.total}`;$('prev').disabled=s.first;$('next').disabled=s.last;
const rv=s.pages.filter(n=>COMIC.reveals.includes(s.list[n-1])),m=$('turnmsg');m.classList.toggle('bad',s.add&&rv.length>0);
m.textContent=rv.length?(s.add?`The reveal moved to page ${rv[0]}, a right-hand page. Readers will see it before they get there.`:`Page ${rv[0]} is a reveal, and it waits behind a page turn. Good.`):s.at===1?`The sample is called “${COMIC.title}.” Turn the page.`:''});
$('prev').onclick=()=>b.go(-1);$('next').onclick=()=>b.go(1);$('book').onclick=()=>{if(!$('next').disabled)b.go(1)};$('addpage').onclick=e=>{const v=e.target.getAttribute('aria-pressed')!=='true';e.target.setAttribute('aria-pressed',v);e.target.textContent=v?'Take the page out':'Add a page';b.set(v)};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.key==='ArrowRight'&&!$('next').disabled)b.go(1);if(e.key==='ArrowLeft'&&!$('prev').disabled)b.go(-1)})}

// AI rollout tile.
const reps=$('reps');
if(reps){const cs=dots(reps,380),box=$('waves');const set=b=>{const v=+b.dataset.v;cs.forEach((c,i)=>{c.classList.toggle('o',i<v);c.style.transitionDelay=calm?'0s':i*3+'ms'});$('plan').textContent=v<99?'Start with 40 of 380 sales reps.':'Then all 380, in three waves.';press(box,b)};box.onclick=e=>e.target.matches('button')&&set(e.target);set(box.children[0])}

// AI rollout page: the visitor makes the go or no-go call before each wave.
const crew=$('crew');
if(crew){const cs=dots(crew,380);const S=[
{n:0,m:'Months 1 and 2',t:'Prepare',p:'Name the sponsors, clean the data and say what will be tracked. Nobody has the tool yet.',go:'Start the pilot'},
{n:40,m:'Months 3 to 5',t:'Pilot, then the first gate',p:'40 reps in 4 districts try it. Go only if:',l:['two monthly audits show no compliance misses','70% of pilot users are active every week','reps get back at least 1.5 hours of admin a week'],go:'Go, start wave 1',no:1},
{n:170,m:'Months 6 to 10',t:'Wave 1, then a lighter gate',p:'130 more reps join. Go only if:',l:['the compliance checks still hold','60% of the wave is active weekly by week 4'],go:'Go, start wave 2',no:1},
{n:290,m:'Months 6 to 10',t:'Wave 2, then the last gate',p:'120 more reps join. Go only if:',l:['the compliance checks still hold','60% of the wave is active weekly by week 4'],go:'Go, start wave 3',no:1},
{n:380,m:'Months 10 to 12',t:'Everyone has it. Now make it stick',p:'Retire the old call-note process, change the scorecards and hand the tool to its owners. The goal by month 12 is 60% of users relying on it for most of their calls.',go:'Start over'}];
let k=1;const draw=(f)=>{const s=S[k];cs.forEach((c,i)=>{c.classList.toggle('o',i<s.n);c.style.transitionDelay=calm?'0s':(i%130)*4+'ms'});$('live').textContent=`${s.n} of 380`;$('when').textContent=s.m;
$('gate').innerHTML=`<h2>${s.t}</h2><p>${s.p}</p>${s.l?`<ul>${s.l.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}<div class="pills"><button class="yes" id="yes">${s.go}</button>${s.no?'<button id="no">Not yet</button>':''}</div>`;
$('yes').onclick=()=>{k=(k+1)%S.length;draw(1)};if(s.no)$('no').onclick=()=>{$('gate').innerHTML=`<h2>Good call</h2><p>${k===1?'Fix what missed and test again for 4 weeks. The other 340 reps keep working the old way until it is ready.':'The next wave waits until the last one is really using it.'}</p><div class="pills"><button class="yes" id="yes">Check the gate again</button></div>`;$('yes').onclick=()=>draw(1);$('yes').focus()};if(f)$('yes').focus({preventScroll:true})};draw()}
}
