const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const els={}; function el(id){return els[id] ||= {id,value:'',style:{},innerHTML:'',textContent:'',hidden:false,clientWidth:1000,clientHeight:750,offsetHeight:35,addEventListener(e,fn){this[e]=fn},setAttribute(){},getAttribute(){return null},getBoundingClientRect(){return {width:1000,height:750,left:0,top:0}},querySelector(){return null},querySelectorAll(){return []},focus(){},click(){this.onclick?.()},classList:{add(){},remove(){},toggle(){}}};}
const saved=new Map();const ctx=vm.createContext({console,Math,Date,Blob,URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},document:{getElementById:el,createElement:()=>el('generated'),activeElement:null,addEventListener(){}},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},setTimeout(){return 1},clearTimeout(){},addEventListener(){},ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false}),innerWidth:1280,innerHeight:800,devicePixelRatio:1,location:{hash:''},history:{replaceState(a,b,s){ctx.location.hash=s}},performance,alert(){},confirm:()=>true});ctx.window=ctx;
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../fit/fit.bundle.js'),'utf8'),ctx);const run=code=>vm.runInContext(code,ctx);
assert.ok(els.cam.innerHTML.length>100);
run("h.sel={t:'piece',i:'sofa'}; Z();");
assert.match(els.cam.innerHTML,/Nearest:/);assert.match(run("fitNearestReadout(x('sofa'),v.sofa)"),/Closest surface/);
console.log('Initial sample sofa SVG and readable closest surface:',run("fitNearestReadout(x('sofa'),v.sofa)"));
run("x('sofa').rot=45; Z()");assert.match(els.cam.innerHTML,/nearest-clearance/);
console.log('Rotated sofa measurement:',run("fitNearestReadout(x('sofa'),v.sofa)"));
assert.equal(run("a===GEO"),true);
assert.ok([...saved.keys()].every(k=>k.startsWith('wif-demo-')),'demo uses isolated storage');
console.log('Public demo smoke test passed: boot, selected sofa, rotation, shared audited geometry, isolated storage.');

// Reproducible geometry regression checks on the actual public demo engine.
const G=ctx.GEO;
let checks=0; function ok(x,msg){assert.ok(x,msg);checks++} function close(a,b,msg){ok(Math.abs(a-b)<1e-7,msg+': '+a+' vs '+b)}
const R=G.rectPoly, room=(x,y,w,h)=>({name:'Room',kind:'living',p:R(x,y,w,h)}), floor=(rooms=[room(0,0,240,240)],opens=[],blocks=[])=>({rooms,opens,blocks,ceil:96});
const rect={id:'a',name:'Sofa',w:20,d:20,h:30,on:'floor'}, a={id:'a',f:0,x:60,y:60,rot:0};
const b={id:'b',f:0,x:85,y:85,rot:0}, defs={a:rect,b:{...rect,id:'b',name:'Chair'}};
close(G.nearest(floor(),rect,a,[a,b],defs).distance,Math.sqrt(50),'diagonal gap');
close(G.nearest(floor(undefined,[],[{k:'fixed',label:'Counter',x:75,y:75,w:15,h:15}]),rect,a,[a],defs).distance,Math.sqrt(50),'counter corner');
close(G.nearest(floor(),rect,{...a,x:10},[],defs).distance,0,'wall touching');
close(G.nearest(floor(),rect,a,[{...b,x:65,y:65}],defs).distance,0,'overlap');
close(G.nearest(floor(),rect,a,[{...b,f:1}],defs).distance,50,'other floor ignored');
close(G.nearest(floor(),rect,{...a,rot:45},[],defs).distance,60-Math.sqrt(200),'rotated wall');
close(G.edgeGap([0,0],[10,10],[0,10],[10,0]).distance,0,'crossing');
close(G.edgeGap([0,0],[10,0],[5,0],[15,0]).distance,0,'collinear contact');
close(G.edgeGap([0,0],[0,0],[3,4],[3,4]).distance,5,'point segments');
let seed=3471; function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<1500;i++){
 const dx=20+rnd()*70,dy=20+rnd()*70, angle=rnd()*Math.PI*2, c=Math.cos(angle),s=Math.sin(angle);
 const transform=([x,y])=>[x*c-y*s+120,x*s+y*c+120];
 const p=R(-10,-10,20,20).map(transform), q=R(dx-10,dy-10,20,20).map(transform);
 let best=Infinity; for(let j=0;j<4;j++)for(let k=0;k<4;k++)best=Math.min(best,G.edgeGap(p[j],p[(j+1)%4],q[k],q[(k+1)%4]).distance);
 close(best,Math.hypot(dx-20,dy-20),'rigid rotation invariant');
 ok(!G.hit(p,q),'separated polygons');
 ok(G.hit(p,R(-5,-5,10,10).map(transform)),'containment');
}
const entry={t:'door',x:0,y:50,len:36,dir:'v',entry:true,swing:1,hinge:-1}, exit={t:'door',x:200,y:50,len:36,dir:'v'};
const disconnected=floor([room(0,0,100,100),room(100,0,100,100)],[entry,exit]);
ok(G.routes(disconnected,[],1)[0].width===0,'closed partition');
const joined=floor(disconnected.rooms,[entry,exit,{t:'gap',x:100,y:50,dir:'v',len:36}]);
const route=G.routes(joined,[],1);console.log('open routes',route);ok(route.every(r=>r.width>=25),'open passage');
ok(G.routes(joined,[R(92,0,16,100)],1).every(r=>r.width===0),'blocked passage');
ok(G.routes(floor([], [entry,exit]),[],1).length===0,'empty room safe');
ok(G.against(floor(undefined,[entry]),rect,{...a,x:15,y:48}).some(x=>/door/.test(x.text)),'door interference');
ok(G.against(floor(undefined,[],[{k:'fixed',label:'Counter',x:50,y:50,w:50,h:50}]),rect,a).some(x=>/counter/.test(x.text)),'fixed obstacle collision');
ok(G.against(floor(undefined,[],[{k:'low',x:50,y:50,w:50,h:50,hgt:20}]),rect,a).some(x=>/low ceiling/.test(x.text)),'low ceiling');
ok(G.against(floor(),rect,{...a,x:1}).some(x=>/wall/.test(x.text)),'wall crossing');
ok(G.against(floor(),rect,{...a,x:-50}).some(x=>/outside/.test(x.text)),'outside room');
ok(G.doorway({floors:[floor(undefined,[entry])]},0,{...rect,w:40,d:40,h:40},a).some(x=>/front door/.test(x.text)),'door too narrow');
const place={floors:[floor()]};
const spot=G.spot(place,rect,[],defs,24,0);ok(spot&&G.against(place.floors[0],rect,spot).length===0,'automatic placement');
console.log(checks+' checks passed');
// The public bundle includes the same fictional furniture and floor-plan catalog.
let catalog=Object.fromEntries(ctx.t.map(d=>[d.id,d]));
let sims=0; for(const p of ctx.i)for(const [fi,f] of p.floors.entries()){
 const initial=G.check(p,fi,p.layout.filter(x=>x.f===fi),catalog,24);ok(Array.isArray(initial),'sample verdict');
 for(const d of ctx.t.filter(d=>d.on!=='table')){
  const spot=G.spot(p,d,[],catalog,24,fi);
  if(spot) {ok(!G.against(f,d,spot).some(m=>m.sev==='bad'),'automatic placement safe');sims++;}
 }
 let list=ctx.t.filter(d=>d.on==='floor').slice(0,5).map(d=>({id:d.id,f:fi,x:20+rnd()*140,y:20+rnd()*140,rot:rnd()*360}));
 for(let i=0;i<12;i++){list.forEach(l=>{l.x+=rnd()*20-10;l.y+=rnd()*20-10;l.rot+=15;});ok(Array.isArray(G.check(p,fi,list,catalog,24)),'random layout check');for(const l of list){const n=G.nearest(f,catalog[l.id],l,list,catalog);ok(n===null||Number.isFinite(n.distance)&&n.distance>=0,'finite nearest');}sims++;}
}
console.log('Sample/placement simulations:',sims,'; total assertions:',checks);

