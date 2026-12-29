// The home page. A field of counters rearranges itself into the answer to whichever question is picked.
// Figures: assets/data.js, and the numbers already printed on each project page. MAP (dots inside each county) comes from map.js.
{
const $=q=>document.querySelector(q),field=$('.field'),cv=$('.field canvas'),cx=cv.getContext('2d'),N=720,INK='#171717',calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone=()=>matchMedia('(max-width:800px)').matches;
const row=(x,y,n,cols,c,d=1)=>Array.from({length:n},(_,i)=>[x+(i%cols),y+d*Math.floor(i/cols),c]);
const line=(x1,y1,x2,y2,c,step=.62)=>{const n=Math.max(1,Math.round(Math.hypot(x2-x1,y2-y1)/step));return Array.from({length:n+1},(_,i)=>[x1+(x2-x1)*i/n,y1+(y2-y1)*i/n,c])};
const ring=(x,y,r,c,n)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i/n*6.2832),y+r*Math.sin(i/n*6.2832),c]);
// Each picture: p = [x, y, colour (0 white, 1 ink, 2 red, 3 blue)], r = counter size, box = its frame, t = labels [html, x, y, align], x = the spot the uninvited guest stands on
const PICS={
rent:()=>phone()?{p:MAP_SMALL,r:.45*MAPSTEP_SMALL,box:[0,-46,868,500],t:[['Garrett, Allegany, Washington',-6,-62,'l'],['Somerset',660,432,'r']],x:[375,440]}:({p:MAP,r:.45*MAPSTEP,box:[0,-26,868,470],t:[['Garrett',0,-30,'l'],['Allegany',108,-30,'l'],['Washington',228,-30,'l'],['Somerset',668,440,'r']],x:[420,440]}),
med:()=>{const g=[[92,'66%','More use',1],[31,'22%','New drugs',0],[11,'8%','A mix',0],[5,'4%','Higher prices',0]],p=[],t=[];g.forEach(([n,a,b,c],k)=>{const x=k*7.6;p.push(...row(x,15,n,6,c,-1));t.push([`<b>${a}</b>${b}`,x+2.5,16.1])});return{p,r:.44,box:[-.6,-.6,28.4,19],t,x:[24.8,14.5]}},
mcd:()=>{const p=[],t=[],S={'Maryland':'MD','District of Columbia':'DC','Virginia':'VA','Pennsylvania':'PA','New Jersey':'NJ','Delaware':'DE','West Virginia':'WV'};PLACES.forEach((q,k)=>{const d=100-q.all[q.all.length-1],x=k*3.5;p.push(...row(x,0,Math.round(d),2,k?0:1));t.push([phone()?S[q.n]:q.n.replace('District of ','District of<br>'),x+.5,q.n[0]==='D'&&!phone()&&q.n!=='Delaware'?-2.45:-1.75]);t.push([`<b>-${d.toFixed(1)}%</b>`,x+.5,Math.ceil(Math.round(d)/2)-.2,'s'])});return{p,r:.44,box:[-1.2,-2.6,23.4,17.6],t,x:[.5,15]}},
ai:()=>({p:[...row(0,0,40,20,1),...row(0,3.6,340,20,0)],r:.43,box:[-.6,-1.9,24,22.4],t:[['Pilot, 40 reps',-.45,-1.75,'l'],['The other 340 reps',-.45,1.95,'l']],x:[21.6,20.05]}),
db:()=>{const man=(x,y,c)=>[...ring(x,y,.95,c,11),...line(x,y+1.5,x,y+4,c),...line(x-.4,y+2.3,x-1.7,y+3.3,c),...line(x+.4,y+2.3,x+1.7,y+3.3,c),...line(x-.3,y+4.5,x-1.2,y+6.3,c),...line(x+.3,y+4.5,x+1.2,y+6.3,c)];
const page=x=>[...line(x,0,x+11,0,1),...line(x+11,.62,x+11,15,1),...line(x+10.4,15,x,15,1),...line(x,14.4,x,.62,1)];
return{p:[...page(0),...page(11.9),...man(3.4,3.4,3),...man(7.6,3.4,0),...line(1.2,11.6,9.8,11.6,0),...line(1.2,13,7,13,0),...man(17.4,5.4,0),...line(13.1,2,21.7,2,0)],r:.29,box:[-.5,-.5,27.9,16],t:[],x:[25.3,15.3]}},
rw:()=>{const p=[],t=[];for(let y=2;y<15;y+=.62){const w=.25+(y-2)*.045;for(let x=-w;x<=w+.01;x+=Math.max(.5,w))p.push([x,y,1])}
const limb=(s,y0,x1,y1)=>{const n=12;for(let i=1;i<=n;i++){const k=i/n;p.push([s*x1*k,y0+(y1-y0)*k-Math.sin(k*3.14)*.7,1])}for(const[a,b]of[[.75,-.1],[1.3,-.65],[1.35,.45],[1.95,-.1]])p.push([s*(x1+a),y1+b,0])};
limb(-1,11.5,7.4,9.6);limb(1,10.4,7.8,8);limb(-1,9,6.4,6);limb(1,7.4,6.2,4.5);limb(-1,6,4.4,2.9);
for(const s of[-1,1])for(let i=0;i<13;i++)p.push([s*(.7+i*.55),15+Math.sin(i/12*1.6)*1.6,1]);
t.push(['<b>salary</b>',0,0]);[['salário',-9.8,9,'r'],['salario',10.2,7.4,'l'],['salaris',-8.8,5.4,'r'],['salaire',8.6,3.9,'l'],['salær',-6.8,2.3,'r']].forEach(x=>t.push(x));return{p,r:.29,box:[-13.4,-.2,27,17.4],t,x:[10.4,16.95]}}};
let dots=[],W=0,H=0,k=1,run=0,now='';
const spread=i=>((i*137.508)%360)/360; // a steady scatter, the same on every visit
const layout=q=>{const f=PICS[q](),[bx,by,bw,bh]=f.box,pad=phone()?14:8,s=Math.min((W-pad*2)/bw,(H-pad*2)/bh),ox=(W-bw*s)/2-bx*s,oy=(H-bh*s)/2-by*s;
return{p:f.p.slice(0,N).map(([x,y,c])=>[ox+x*s,oy+y*s,f.r*s,c]),t:f.t.map(([h,x,y,a])=>[h,ox+x*s,oy+y*s,a]),x:[ox+f.x[0]*s,oy+f.x[1]*s]}};
const COL=['#fff',INK,'#C62F1D','#1F63C6'];
const draw=()=>{cx.setTransform(k,0,0,k,0,0);cx.clearRect(0,0,W,H);cx.lineWidth=1.4;cx.strokeStyle=INK;for(const d of dots){if(d.r<.4)continue;cx.beginPath();cx.arc(d.x,d.y,Math.max(0,d.r-.7),0,7);cx.fillStyle=COL[d.c];cx.fill();if(!d.c)cx.stroke()}};
const label=t=>{field.querySelectorAll('span').forEach(s=>s.remove());for(const[h,x,y,a]of t){const s=document.createElement('span');s.innerHTML=h;s.className=a||'';s.style.left=x+'px';s.style.top=y+'px';s.style.opacity=calm?1:0;field.append(s);if(!calm)setTimeout(()=>s.style.opacity=1,650)}};
const show=(q,jump)=>{now=q;const f=layout(q);cancelAnimationFrame(run);
// pair counters left to right, so they travel short, calm paths
const a=dots.sort((m,n)=>m.x-n.x||m.y-n.y),order=f.p.map((_,i)=>i).sort((m,n)=>f.p[m][0]-f.p[n][0]||f.p[m][1]-f.p[n][1]),extra=N-f.p.length;let used=0;
a.forEach((d,i)=>{const take=Math.floor((i+1)*f.p.length/N)>Math.floor(i*f.p.length/N);d.a=[d.x,d.y,d.r];if(take){const p=f.p[order[used++]];d.b=[p[0],p[1],p[2]];d.n=p[3]}else{const p=f.p[order[Math.min(used,order.length-1)]];d.b=[p[0],p[1],0];d.n=d.c}d.w=spread(i)*.32});
label(f.t);$('.extra').style.transform=`translate(${Math.min(W-60,f.x[0]-30)}px,${Math.min(H-60,f.x[1]-59)}px)`;
if(jump||calm){for(const d of dots){[d.x,d.y,d.r]=d.b;d.c=d.n}return draw()}
const t0=performance.now(),T=1050;const step=n=>{let live=0;for(const d of dots){const u=Math.max(0,Math.min(1,(n-t0)/T*1.32-d.w)),e=1-(1-u)**4;if(u<1)live=1;d.x=d.a[0]+(d.b[0]-d.a[0])*e;d.y=d.a[1]+(d.b[1]-d.a[1])*e-Math.sin(e*Math.PI)*22;d.r=d.a[2]+(d.b[2]-d.a[2])*e;if(u>.4)d.c=d.n}draw();if(live)run=requestAnimationFrame(step)};run=requestAnimationFrame(step)};
const size=()=>{const w=field.clientWidth,h=field.clientHeight;if(!w||(w===W&&Math.abs(h-H)<2))return;W=w;H=h;k=Math.min(2,devicePixelRatio||1);cv.width=W*k;cv.height=H*k;if(!dots.length)dots=Array.from({length:N},(_,i)=>({x:spread(i)*W,y:-40-spread(i*7)*H*.5,r:6,c:i%3?0:1}));show(now||'rent',!!now)};
const asks=[...document.querySelectorAll('.asks li')],pause=$('#pause');let auto=!calm,timer=0;
const pick=li=>{const q=li.dataset.q;asks.forEach(x=>x.classList.toggle('on',x===li));$('.say2 p').innerHTML=li.querySelector('p').innerHTML;$('#openit').href=li.querySelector('a').href;$('#openit').target=li.querySelector('a').target;document.body.dataset.q=q;if(q!==now&&W)show(q)};
const tell=()=>{pause.textContent=auto?'Pause':'Play them all';pause.hidden=calm};
const turn=()=>{clearInterval(timer);if(auto&&!phone())timer=setInterval(()=>{if(!document.hidden)pick(asks[(asks.findIndex(x=>x.classList.contains('on'))+1)%asks.length])},5200);tell()};
const stop=()=>{if(auto){auto=false;turn()}};
asks.forEach(li=>{const a=li.querySelector('a');a.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!phone()){stop();pick(li)}});a.addEventListener('focus',()=>{if(!phone()){stop();pick(li)}})});
pause.onclick=()=>{auto=!auto;turn()};
// phones: the picture stays put while the questions scroll past it
const eye=new IntersectionObserver(es=>{if(phone())for(const e of es)if(e.isIntersecting)pick(e.target)},{rootMargin:'-62% 0px -30% 0px'});asks.forEach(li=>eye.observe(li));
pick(asks[0]);const ro=new ResizeObserver(size);ro.observe(field);size();turn();
}
