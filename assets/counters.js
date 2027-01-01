// The home page. A field of counters rearranges itself into the answer to whichever question is picked.
// Figures: assets/data.js, and the numbers already printed on each project page. MAP (dots inside each county) comes from map.js.
{
const $=q=>document.querySelector(q),field=$('.field'),cv=$('.field canvas'),cx=cv.getContext('2d'),N=720,INK='#f4ecd8',calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone=()=>matchMedia('(max-width:800px)').matches;
const row=(x,y,n,cols,c,d=1)=>Array.from({length:n},(_,i)=>[x+(i%cols),y+d*Math.floor(i/cols),c]);
const line=(x1,y1,x2,y2,c,step=.62)=>{const n=Math.max(1,Math.round(Math.hypot(x2-x1,y2-y1)/step));return Array.from({length:n+1},(_,i)=>[x1+(x2-x1)*i/n,y1+(y2-y1)*i/n,c])};
const ring=(x,y,r,c,n)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i/n*6.2832),y+r*Math.sin(i/n*6.2832),c]);
// Each picture: p = [x, y, colour (0 white, 1 ink, 2 red, 3 blue)], r = counter size, box = its frame, t = labels [html, x, y, align], x = the spot the uninvited guest stands on
const PICS={
rent:(small=phone())=>small?{p:MAP_SMALL,r:.45*MAPSTEP_SMALL,box:[0,-46,868,500],t:[['Garrett, Allegany, Washington',-6,-50,'l'],['Somerset',660,432,'r']],x:[375,440]}:({p:MAP,r:.45*MAPSTEP,box:[0,-26,868,470],t:[['Garrett',0,-30,'l'],['Allegany',108,-30,'l'],['Washington',228,-30,'l'],['Somerset',668,440,'r']],x:[420,440]}),
med:()=>{const g=[[92,'66%','More use',1],[32,'22%','New to data',0],[11,'8%','A mix',0],[5,'4%','Higher prices',0]],p=[],t=[];g.forEach(([n,a,b,c],k)=>{const x=k*7.6;p.push(...row(x,15,n,6,c,-1));t.push([`<b>${a}</b>${b}`,x+2.5,16.0])});return{p,r:.44,box:[-.9,-.8,29.0,20.2],t,x:[24.8,14.5]}},
mcd:(small=phone())=>{const p=[],t=[],S={'Maryland':'MD','District of Columbia':'DC','Virginia':'VA','Pennsylvania':'PA','New Jersey':'NJ','Delaware':'DE','West Virginia':'WV'};PLACES.forEach((q,k)=>{const d=100-q.all[q.all.length-1],x=k*3.5;p.push(...row(x,0,Math.round(d),2,k?0:1));t.push([small?S[q.n]:q.n.replace('District of ','District of<br>'),x+.5,q.n==='District of Columbia'&&!small?-2.65:-2.08]);t.push([`<b>-${d.toFixed(1)}%</b>`,x+.5,14.25,'s'])});return{p,r:.44,box:[-1.45,-3,23.9,19.1],t,x:[.5,15.6]}},
ai:()=>({p:[...row(0,0,40,20,1),...row(0,4.4,340,20,0)],r:.43,box:[-.7,-2.4,23,24.4],t:[['Pilot, 40 reps',-.45,-2.05,'l'],['The other 340 reps',-.45,2.1,'l']],x:[21.6,20.8]}),
cr:()=>({p:[...row(0,0,19,5,1,1.32),...row(8,0,18,5,0,1.32)],r:.38,box:[-1,-1.4,14.8,8.6],t:[['<b>19</b>Flagged for review',2,5.35],['<b>18</b>Not flagged',10,5.35]],x:[13,6.8]}),
fit:()=>{const p=[],outline=(x,y,w,h,c)=>[...line(x,y,x+w,y,c),...line(x+w,y,x+w,y+h,c),...line(x+w,y+h,x,y+h,c),...line(x,y+h,x,y,c)];p.push(...line(0,0,24,0,1),...line(0,0,0,19,1),...line(24,0,24,19,1),...line(0,19,15,19,1),...line(21,19,24,19,1),...line(21,19,21,13,1),...line(21,13,15,19,2),...outline(2,2,10,5,3),...outline(15,2,7,8,1),...outline(5,11,6,5,0),...row(15.5,15.2,24,6,2,.8));return {p,r:.27,box:[-1,-2,26,24],t:[['Sofa',7,7.5],['Bed',18.5,10.5],['Table',8,16.4],['Door clearance',18,20,'s']],x:[25,23]}}};
let dots=[],W=0,H=0,k=1,run=0,now='',picked=-1e4;
// The word tree: the drawing from the first version of this site, and it grows the way the trees on the Root Words page do, up from the ground.
const OAK=[['b','M280 196C262 170 214 176 176 160M280 168C300 146 346 152 384 134M281 138C262 116 222 118 190 100M279 112C298 92 334 92 362 74M280 86C268 66 244 62 222 50'],['r','M272 214C262 232 232 238 206 240M288 214C298 232 328 238 354 240'],['k','M277 20L273 120L268 222L292 222L287 120L283 20Z']],BUDS=[['salário',170,158,20],['salario',391,131,-22],['salaris',184,97,24],['salaire',369,71,-24],['salær',216,47,24]];
const tree=()=>{const small=phone(),kx=small?.92:1.06,ky=small?1.7:1.62,big=small?32:Math.max(40,Math.min(60,innerWidth*.036)),top=big+(small?6:10),foot=small?22:34,s=Math.min((W-16)/((small?396:430)*kx),(H-top-foot)/(222*ky)),cX=W/2,X=x=>cX+(x-280)*kx*s,Y=y=>top+(y-20)*ky*s,fs=small?16.5:Math.max(19,Math.min(27,W/32));
const d=t=>{let i=0;return t.replace(/-?[\d.]+/g,n=>(i++%2?Y(+n):X(+n)).toFixed(1))},ks=Math.max(1,s*(small?1.2:1.1)),t=[['<b>salary</b>',cX,top-big-(small?4:8),'crown',0]],G=Y(222);
let g=OAK.map(([c,q])=>`<path class="${c}" d="${d(q)}"${c==='k'?'':` stroke-width="${(c==='b'?3:5)*ks}"`}/>`).join('');
for(const[w,x,y,a]of BUDS){const l=x<280,bx=X(x),by=Y(y);g+=`<ellipse class="f" cx="${bx}" cy="${by}" rx="${11*ks}" ry="${6.5*ks}" transform="rotate(${a} ${bx} ${by})"/>`;t.push([w,bx+(l?-1:1)*(11*ks+fs*.4),by+ks*2,l?'bud r':'bud l',by/G,fs])}
const p=Array.from({length:60},(_,i)=>[cX,G-(G-top)*i/59,0,1]);return{p,t,x:[cX+Math.min(W/2-34,W*(small?.4:.34)),Y(240)+2],tree:g,G}};
const spread=i=>((i*137.508)%360)/360; // a steady scatter, the same on every visit
// Use actual plot dimensions for both positions and label metrics.
const plot=(q,w,h,small=false)=>{
 const f=PICS[q](small||w<(q==='mcd'?790:680)), [x0,y0,w0,h0]=f.box,pad=small?8:10;
 const bx=Math.min(x0,...f.p.map(d=>d[0]-f.r)),by=Math.min(y0,...f.p.map(d=>d[1]-f.r)),bw=Math.max(x0+w0,...f.p.map(d=>d[0]+f.r))-bx,bh=Math.max(y0+h0,...f.p.map(d=>d[1]+f.r))-by;
 const scale=Math.min((w-pad*2)/bw,(h-(q==='rent'?54:pad*2))/bh),ox=(w-bw*scale)/2-bx*scale,oy=(h-bh*scale)/2-by*scale;
 const labelSize=q==='rent'?Math.min(small?13:16,Math.max(10.6,w/49)):
 q==='mcd'?Math.min(small?12:17,Math.max(10.8,scale*.67)):
 q==='ai'?Math.min(small?14:20,Math.max(11,scale*.78)):
 Math.min(small?14:20,Math.max(11,scale*.72));
 const maxWidth=q==='rent'?Math.min(w-16,Math.max(155,w*.54)):q==='mcd'?3.25*scale:q==='med'?7.1*scale:q==='cr'?6.3*scale:Math.min(w-16,scale*11);
 const dots=f.p.slice(0,N).map(([x,y,c])=>[ox+x*scale,oy+y*scale,f.r*scale,c]);const top=Math.min(...dots.map(d=>d[1]-d[2])),bottom=Math.max(...dots.map(d=>d[1]+d[2]));return{p:dots,t:f.t.map(([h,x,y,a])=>[h,ox+x*scale,q==='rent'?(y<0?Math.max(2,top-labelSize*1.25-4):bottom+4):oy+y*scale,a,null,labelSize,maxWidth]),x:[ox+f.x[0]*scale,oy+f.x[1]*scale]};
};
const layout=q=>{const f=plot(q,Math.max(200,W-66),H,phone());if(W>260)f.x=[W-32,Math.max(60,Math.min(H-4,f.x[1]))];return f};
const COL=['transparent',INK,'#ef906b','#8fc7c6'];
const visualRadius=r=>Math.max(0,r*.91);
const visualStroke=r=>Math.min(1.6,Math.max(.55,r*.22));
const draw=()=>{cx.setTransform(k,0,0,k,0,0);cx.clearRect(0,0,W,H);cx.strokeStyle=INK;for(const d of dots){if(d.r<.4)continue;cx.beginPath();const radius=visualRadius(d.r);cx.arc(d.x,d.y,radius,0,Math.PI*2);if(d.c){cx.fillStyle=COL[d.c];cx.fill()}else{cx.lineWidth=visualStroke(d.r);cx.stroke()}}};
// A native SVG figure for each mobile card: no sticky canvas, no overlapping copy.
const NS='http://www.w3.org/2000/svg',elSVG=(name,attrs={})=>{const e=document.createElementNS(NS,name);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);return e};
const altText={cr:'19 flagged and 18 not flagged, 37 fictional records.',rent:'Maryland map showing four affordable counties out of 24.',ai:'40 pilot representatives and the other 340 representatives.',med:'66 percent more use, 22 percent new to data, 8 percent a mix and 4 percent higher prices.',mcd:()=>PLACES.map(q=>q.n+': '+(q.all[q.all.length-1]-100).toFixed(1)+' percent').join('; '),fit:'Sample room, sofa, bed, table and highlighted doorway clearance.'};
const mobileHeights={rent:208,cr:213,ai:335,med:260,mcd:260,fit:304};
const plain=s=>s.replace(/<br\s*\/?\s*>/gi,' ').replace(/<[^>]+>/g,'');
function splitLabel(h){
 const m=h.match(/^<b>(.*?)<\/b>(.*)$/);if(m)return[{s:plain(m[1]),number:true},...(m[2]?[{s:plain(m[2]),number:false}]:[])];
 return h.split(/<br\s*\/?\s*>/i).map(s=>({s:plain(s),number:false}));
}
function mobileFigure(q,li){
 const w=360,h=mobileHeights[q],f=plot(q,w,h,true),fig=document.createElement('figure');fig.className='chart-figure';fig.setAttribute('role','img');fig.setAttribute('aria-label',typeof altText[q]==='function'?altText[q]():altText[q]);
 const svg=elSVG('svg',{viewBox:'0 0 '+w+' '+h,'aria-hidden':'true',focusable:'false'});
 for(const[x,y,r,c]of f.p){svg.append(elSVG('circle',{cx:x.toFixed(2),cy:y.toFixed(2),r:visualRadius(r).toFixed(2),fill:c?COL[c]:'none',stroke:c?'none':INK,'stroke-width':visualStroke(r).toFixed(2)}))}
 for(const[markup,x,y,align,,fs,maxWidth]of f.t){
  const anchor=align==='l'?'start':align==='r'?'end':'middle',text=elSVG('text',{x:x.toFixed(2),y:(y+fs*.82).toFixed(2),'text-anchor':anchor,'font-size':fs.toFixed(1)});
  let lines=splitLabel(markup);
  if(q==='med'||q==='cr')lines=lines.flatMap(v=>v.number?[v]:(v.s.length>10?[...v.s.split(/ (?=[^ ]+$)/)].map(s=>({s,number:false})):[v]));
  lines.forEach((v,i)=>{const span=elSVG('tspan',{x:x.toFixed(2),dy:i?(fs*1.13).toFixed(1):'0',class:v.number?'numeric':''});span.textContent=v.s;text.append(span)});
  svg.append(text)
 }
 fig.append(svg);li.append(fig)
}
const GROW=1.5,plant=(f,still)=>{const was=field.querySelector('.oak:not(.gone)');if(was){if(f.tree||calm)was.remove();else{was.classList.add('gone');setTimeout(()=>was.remove(),300)}}if(!f.tree)return;const v=document.createElementNS('http://www.w3.org/2000/svg','svg');v.setAttribute('class','oak'+(calm||still?'':' up'));v.setAttribute('aria-hidden','true');v.innerHTML=f.tree;cv.after(v)};
const label=(t,still)=>{field.querySelectorAll('span').forEach(s=>s.remove());for(const[h,x,y,a,up,fs,maxWidth]of t){const s=document.createElement('span');s.innerHTML=h;s.className=a||'';s.style.left=x+'px';s.style.top=y+'px';if(fs)s.style.fontSize=fs+'px';if(maxWidth)s.style.maxWidth=maxWidth+'px';field.append(s);if(up!=null){if(!calm&&!still){s.classList.add('pop');s.style.animationDelay=((1-up)*GROW*.85+.15).toFixed(2)+'s'}}else{s.style.opacity=calm?1:0;if(!calm)setTimeout(()=>s.style.opacity=1,650)}}};
const show=(q,jump)=>{now=q;const f=layout(q);cancelAnimationFrame(run);
// pair counters left to right, so they travel short, calm paths
const a=dots.sort((m,n)=>m.x-n.x||m.y-n.y),order=f.p.map((_,i)=>i).sort((m,n)=>f.p[m][0]-f.p[n][0]||f.p[m][1]-f.p[n][1]),extra=N-f.p.length;let used=0;
a.forEach((d,i)=>{const take=Math.floor((i+1)*f.p.length/N)>Math.floor(i*f.p.length/N);d.a=[d.x,d.y,d.r];if(take){const p=f.p[order[used++]];d.b=[p[0],p[1],p[2]];d.n=p[3]}else{const p=f.p[order[Math.min(used,order.length-1)]];d.b=[p[0],p[1],0];d.n=d.c}d.w=spread(i)*.32});
plant(f,jump);label(f.t,jump);$('.extra').style.transform=`translate(${Math.max(0,Math.min(W-60,f.x[0]-30))}px,${Math.max(0,Math.min(H-60,f.x[1]-59))}px)`;
if(jump||calm){for(const d of dots){[d.x,d.y,d.r]=d.b;d.c=d.n}return draw()}
const t0=performance.now(),T=1050;const step=n=>{let live=0;for(const d of dots){const u=Math.max(0,Math.min(1,(n-t0)/T*1.32-d.w)),e=1-(1-u)**4;if(u<1)live=1;d.x=d.a[0]+(d.b[0]-d.a[0])*e;d.y=d.a[1]+(d.b[1]-d.a[1])*e-Math.sin(e*Math.PI)*22;d.r=d.a[2]+(d.b[2]-d.a[2])*e;if(u>.4)d.c=d.n}draw();if(live)run=requestAnimationFrame(step)};run=requestAnimationFrame(step)};
const size=()=>{const w=field.clientWidth,h=field.clientHeight;if(!w||(w===W&&Math.abs(h-H)<2))return;W=w;H=h;k=Math.min(3,devicePixelRatio||1);cv.width=Math.round(W*k);cv.height=Math.round(H*k);if(!dots.length)dots=Array.from({length:N},(_,i)=>({x:spread(i)*W,y:-40-spread(i*7)*H*.5,r:6,c:i%3?0:1}));show(document.querySelector('.asks li.on')?.dataset.q||now||'cr',!!now&&performance.now()-picked>900)};
const asks=[...document.querySelectorAll('.asks li')],pause=$('#pause');let auto=!calm,timer=0;
for(const li of asks)mobileFigure(li.dataset.q,li);
const mobilePawn=$('.extra').cloneNode(true);mobilePawn.className='mobile-pawn';mobilePawn.removeAttribute('style');mobilePawn.querySelector('em').textContent='One too many';mobilePawn.querySelector('em').style.fontStyle='normal';asks[0].append(mobilePawn);
document.body.classList.add('has-inline-charts');
const pick=li=>{const q=li.dataset.q;asks.forEach(x=>x.classList.toggle('on',x===li));$('.say2 p').innerHTML=li.querySelector('p').innerHTML;$('#openit').href=li.querySelector('a').href;$('#openit').target=li.querySelector('a').target;document.body.dataset.q=q;if(q!==now&&W&&!phone()){picked=performance.now();show(q)}};
const tell=()=>{pause.textContent=auto?'Pause':'Play them all';pause.hidden=calm};
const turn=()=>{clearInterval(timer);if(auto&&!phone())timer=setInterval(()=>{if(!document.hidden)pick(asks[(asks.findIndex(x=>x.classList.contains('on'))+1)%asks.length])},5200);tell()};
const stop=()=>{if(auto){auto=false;turn()}};
asks.forEach(li=>{const a=li.querySelector('a');a.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!phone()){stop();pick(li)}});a.addEventListener('focus',()=>{{stop();pick(li)}})});
pause.onclick=()=>{auto=!auto;turn()};
// phones: the picture stays put while the questions scroll past it
const eye=new IntersectionObserver(es=>{if(phone())for(const e of es)if(e.isIntersecting)pick(e.target)},{rootMargin:'-24% 0px -52% 0px'});asks.forEach(li=>eye.observe(li));
matchMedia('(max-width:800px)').addEventListener('change',turn);pick(asks[0]);const ro=new ResizeObserver(size);ro.observe(field);size();turn();
}
