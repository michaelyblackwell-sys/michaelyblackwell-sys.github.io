const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../one-too-many/index.html'),'utf8');
const src=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].at(-1)[1];
function engine(s,newer){const ctx=vm.createContext({console,TextEncoder});vm.runInContext(s.slice(s.indexOf('  const GUESTS'),s.indexOf('  const STYLES'))+s.slice(s.indexOf('  const sha ='),s.indexOf('  const $ ='))+';globalThis.api={makeNight,deal7,play,account,exchange,ending,confront,suspects,GUESTS,LENS,secretState,baseNight,ways'+(newer?',validMove,validKeys,validTell,validShow':'')+'}',ctx);return ctx.api;}
const A=engine(src,true);
const {makeNight,play,confront,exchange,ending,suspects,GUESTS,LENS,secretState}=A;
let count=0,pairs=0,first=[0,0,0],decisives=[0,0,0],legacy=0,corrections=0;
const json=x=>JSON.stringify(x);
for(let e=1;e<=3;e++)for(let you of e===1?[false]:[false,true])for(let slips of e===3?[1,2]:[1])for(let i=0;i<350;i++){
 const seed=i*17737+e*47, opts={evs:e,slips,you,distributed:e>1};
 const n=makeNight(seed,opts); count++;
 assert.equal(json(suspects(n)),json([n.extra]));
 let proof=0, firstProof=false, moves=[];
 for(let j=0;j<e;j++){
  const ns=n.nights[j].notes,L=Object.keys(ns);
  for(const g of L)moves.push({t:'ask',e:j,g});
  let found=false;
  for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++){
    const r=confront(n,j,L[a],L[b]);pairs++;
    if(r.type==='firm'){assert.equal(r.about,n.extra);found=true;}
  }
  if(found){proof++; if(j===0)firstProof=true;decisives[j]++;}
  // Exercise sequential correction and repeat comparisons without rendering stale notes.
  const ps=[];for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++)ps.push({t:'put',e:j,a:L[a],b:L[b]});
  const st=play(n,L.map(g=>({t:'ask',e:j,g})).concat(ps),99);
  for(const sc of st.scenes)if(sc.r){assert.ok(sc.before);assert.ok(!JSON.stringify(exchange(n,sc,0)).includes('undefined')); if(sc.r.type==='slip'||sc.r.type==='told')corrections++; if(sc.r.type==='firm')assert.equal(sc.r.about,n.extra);}
 }
 assert.equal(proof,1); if(firstProof)first[e-1]++;
 const budget=LENS[e===1?'blitz':e===2?'short':'full'].q;
 assert.ok(moves.length+1<=budget);
 let st=play(n,moves.concat([{t:'leave',g:n.extra}]),budget);
 assert.equal(st.over,'found');assert.ok(ending(n,n.extra).every(x=>!x.includes('undefined')));
 if(i<25){
  const old={evs:e,slips,you};
  const n0=makeNight(seed,old);assert.equal(json(suspects(n0)),json([n0.extra]));legacy++;
 }
}
console.log({count,pairs,decisives,first,legacy,corrections});
assert.equal(first[0],350);assert.ok(first[1]<700&&first[2]<1400);
const seats=Object.keys(GUESTS).slice(0,7);
for(const size of [3,4,7]){
 const ids=Array.from({length:size},(_,i)=>'p'+i), players=ids.map((id,i)=>({id,g:seats[i]}));
 const state={no:1,seed:329,players,seats,evs:3}, log=[], mines=ids.map((x,i)=>({key:'key'+i,picks:Object.fromEntries([0,1,2].map(e=>['1.'+e,seats[(i+1)%size]]).concat([['1.v',seats[(i+1)%size]]]))}));
 let ended=false;
 for(let k=0;k<100;k++){
  let added=0, gs=[];
  for(let i=0;i<size;i++){
   const g=secretState(state,log,ids[i],mines[i]);gs.push(g);
   for(const o of g.owe){log.push({...o,from:ids[i]});added++;}
   if(g.phase==='tell'&&!g.evs[g.e].told.some(n=>n.by===g.my)){
     const n=g.role==='extra'?g.base.nights[g.e].notes[g.my]:g.evs[g.e].mem;
     log.push({k:'tell',e:g.e,at:n.at,w:n.w,s:n.s,sAt:n.sAt,i:n.i,from:ids[i]});added++;
   }
  }
  if(gs.every(g=>g.phase==='end')){assert.equal(gs.filter(g=>g.role==='extra').length,1);assert.ok(gs.every(g=>g.extra===gs[0].extra&&g.gone===gs[0].gone));console.log('secret round',size,'players',log.length,'events');ended=true;break;}
  assert.ok(added,'stalled');
 }
 assert.ok(ended);
 const log2=log.map(m=>m.k==='keys'&&m.from===ids[0]?{...m,d:m.d.map(x=>x?'garbage':x)}:m);
 const corrupt=secretState(state,log2,ids[1],mines[1]);assert.notEqual(corrupt.phase,'end');assert.ok(corrupt.waiting.includes(ids[0])); 
}
assert.equal(A.validMove({t:'ask',e:0},seats,3),false);
assert.equal(A.validMove({t:'put',e:0,a:seats[0],b:seats[0]},seats,3),false);

// Exercise the actual lobby reducer and host input guard in isolation.
const ctx=vm.createContext({console,TextEncoder});
const section=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end));
vm.runInContext(section('  const GUESTS','  const STYLES')+section('  const sha =','  const $ =')+
  'let R; const esc=String, FROM_GUESTS=["guest","move","vote","pub","deck1","deck2","keys","dc1","tell","dc2","open","show"]; const lenOf=c=>c.len;'+
  section('  function room_()','  const TABLE =')+section('  function validAction','  function acceptAction')+
  section('  const readyFor','  function lobby()')+
  ';globalThis.net={room:log=>{R={log};return room_();},readyFor,validAction}',ctx);
const net=ctx.net, join=(id)=>({k:"join",id,name:id}), claim=(id,g)=>({k:"guest",from:id,g});
let log=[join("p0"),join("p1"),join("p2"),claim("p0",seats[0]),claim("p1",seats[0]),claim("p2",seats[2])];
let table=net.room(log);assert.equal(net.readyFor(table,3),false);assert.equal(table.people.p1.g,null);
log.push(claim("p1",seats[1]));table=net.room(log);assert.equal(net.readyFor(table,3),true);
log.push({k:"start",mode:"secret",no:1,seed:22,evs:3,seats,players:[0,1,2].map(i=>({id:"p"+i,g:seats[i]}))});
table=net.room(log);
assert.equal(net.validAction({k:"guest",g:seats[3],game:0},"p1",table),false);
assert.equal(net.validAction({k:"keys",game:1,d:["garbage","","garbage"]},"p1",table),false);
assert.equal(net.validAction({k:"vote",h:"a".repeat(64),game:0},"p1",table),false);
assert.equal(net.validAction({k:"vote",h:"a".repeat(64),game:1},"p1",table),true);
log.push({k:"gone",id:"p1"},{k:"back",id:"p1"});assert.equal(net.room(log).people.p1.g,seats[1]);
console.log("Lobby collision, readiness, reserved reconnect and malformed/stale messages passed.");
console.log('All assertions passed.');

