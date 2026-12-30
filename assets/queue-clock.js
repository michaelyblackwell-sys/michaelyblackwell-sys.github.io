(()=>{
'use strict';
const R=window.QueueModels,$=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>typeof n==='number'?n.toLocaleString('en-US'):'—';
const text=(id,value)=>$(id).textContent=value;
function gate(id,label,type){text(id,label);$(id).className='gate '+type;}
function announce(id,message,error=false){text(id,message);$(id).classList.toggle('real-error',error);}
function debounce(fn,ms=120){let timer;return(...a)=>{clearTimeout(timer);timer=setTimeout(()=>fn(...a),ms);};}
function pagination(state,items,size,prefix){const pages=Math.max(1,Math.ceil(items.length/size));state.page=Math.max(0,Math.min(state.page,pages-1));const start=state.page*size,end=Math.min(items.length,start+size);text(prefix+'Range',items.length?`${fmt(start+1)}–${fmt(end)} of ${fmt(items.length)}`:'No matching records');$(prefix+'Prev').disabled=state.page===0;$(prefix+'Next').disabled=state.page>=pages-1;return items.slice(start,end);}
function navigatePages(prefix,state,render){$(prefix+'Prev').onclick=()=>{state.page--;render();};$(prefix+'Next').onclick=()=>{state.page++;render();};}
function download(name,kind,payload){const blob=new Blob([JSON.stringify({kind,notice:'Local review artifact. No production edits, authorization or execution.',exportedAt:new Date().toISOString(),...payload},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function sourceHTML(meta){if(!meta)return '<span>Local source not loaded.</span>';if(!meta.source?.url)return esc(meta.name||'Local import')+' · browser session only';const format=(s,label)=>{let u;try{u=new URL(s.url);if(u.protocol!=='https:')return '';}catch{return '';}return `<a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a> · SHA-256 ${esc(s.sha256?.slice(0,12)||'not recorded')}…`;};return 'Active source: '+esc(meta.name||'Public snapshot')+' · '+format(meta.source,'Source query / pinned file')+(meta.closureSource?' · '+format(meta.closureSource,'Closure query'):'')+' · Retrieved '+esc(meta.source.retrieved_at?.slice(0,10)||'date not recorded');}
async function publicData(file){const res=await fetch('./assets/'+file+'.json');if(!res.ok)throw Error('Could not load the bundled public snapshot ('+res.status+').');return res.json();}
async function localData(file){if(!file)throw Error('Choose a file.');if(file.size>R.LIMITS.bytes)throw Error('File exceeds the 20 MB safety limit.');const raw=await file.text();return {data:R.parseText(raw,file.name),meta:{name:file.name,scope:'User-provided local file; source and version are not independently verified.'}};}
function fail(id,error){announce(id,error.message||String(error),true);}
function localError(id,field,msg){announce(id,msg,true);if(field){$(field).setAttribute('aria-invalid','true');$(field).setAttribute('aria-describedby',id);$(field).focus();}}
function clearFields(fields){fields.forEach(x=>{$(x).removeAttribute('aria-invalid');$(x).removeAttribute('aria-describedby');});}
/* Queue Clock: observation and scenario ledger are distinct. */
const qu={token:0,rows:null,meta:null,result:null,recommendation:null,ready:false,page:0,version:0};
function quInvalidate(message='Assumptions changed. Run a new scenario.'){qu.ready=false;qu.recommendation=null;$('quResult').hidden=true;$('quApply').disabled=true;$('quRun').disabled=!qu.rows;gate('quGate','RUN SCENARIO','hold');announce('quStatus',message);}
function quSet(rows,meta){qu.rows=rows;qu.meta=meta;$('quSource').innerHTML=sourceHTML(meta);text('quDays',fmt(rows.length));quInvalidate(`Loaded ${fmt(rows.length)} continuous calendar days. Run a modeled replay.`);}
async function loadQueue(){const token=++qu.token;qu.rows=null;quInvalidate('Loading public daily workload…');try{const data=await publicData('nyc-queue');if(token!==qu.token)return;quSet(R.daily(data),data.meta);quRun();}catch(e){if(token===qu.token)fail('quStatus',e);}}
$('quLoad').onclick=loadQueue;$('quFile').onchange=async e=>{if(!e.target.files[0])return;let token=++qu.token;qu.rows=null;quInvalidate('Reading local workload…');try{const {data,meta}=await localData(e.target.files[0]);if(token!==qu.token)return;quSet(R.daily(data),meta);}catch(e){if(token===qu.token)fail('quStatus',e);}};
const quInputs=['quAgents','quHandle','quMinutes','quOpening','quMultiplier','quThreshold'];quInputs.forEach(id=>$(id).oninput=()=>quInvalidate());
function quRun(){if(!qu.rows)return;try{const input={agents:$('quAgents').value,handle:$('quHandle').value,minutes:$('quMinutes').value,opening:$('quOpening').value,multiplier:$('quMultiplier').value,threshold:$('quThreshold').value};const r=R.queueModel(qu.rows,input);qu.result=r;qu.recommendation=R.recommend(qu.rows,input);qu.ready=true;qu.version++;qu.page=0;$('quResult').hidden=false;$('quApply').disabled=r.go||!qu.recommendation||qu.recommendation===r.assumptions.agents;text('quVersion','Demand replay '+qu.version+' · '+fmt(qu.rows.length)+' calendar days');
 text('quArrivalsLabel',qu.meta?.source?'Observed arrivals':'Input arrivals');text('quChartLabel',qu.meta?.source?'Observed arrivals':'Input arrivals');text('quArrivals',fmt(qu.rows.reduce((s,d)=>s+d.arrivals,0)));text('quClosed',r.observedClosed===null?'N/A':fmt(r.observedClosed)+(r.closedKnown<qu.rows.length?'*':''));text('quCapacity',fmt(r.capacity));text('quEnding',fmt(r.ending));gate('quGate',r.go?'MODEL PASSES':'MODEL HOLDS',r.go?'go':'hold');
 text('quDecision',`Peak modeled backlog: ${fmt(r.peak)} tickets (${r.wait.toFixed(2)} capacity-days); ending backlog ${fmt(r.ending)}. ${r.go?'Both modeled checks pass.':'The gate requires the peak threshold and zero ending backlog.'} ${qu.meta?.source&&r.closedKnown<qu.rows.length?'Observed closures are missing on '+fmt(qu.rows.length-r.closedKnown)+' days.':''}`);
 text('quRecommendation',qu.recommendation?`Minimum modeled agents within range: ${fmt(qu.recommendation)} with these assumptions. This is not observed staffing.`:'No modeled staffing level up to 1,000 passes with these assumptions.');
 announce('quStatus','Scenario ready; inputs must be rerun if changed.');quRender();
 }catch(e){quInvalidate();fail('quStatus',e);}}
$('quRun').onclick=quRun;$('quApply').onclick=()=>{if(!qu.ready||!qu.recommendation)return;$('quAgents').value=qu.recommendation;quRun();};
function quRender(){if(!qu.ready)return;const r=qu.result,slice=pagination(qu,r.days,20,'qu'),max=Math.max(r.capacity,...slice.flatMap(d=>[d.observedArrivals,d.backlog]),1);$('quChart').innerHTML=slice.map(d=>`<div class="day"><div class="bars" title="${d.date}: ${fmt(d.observedArrivals)} input, ${fmt(d.backlog)} modeled backlog"><div class="arr" style="height:${d.observedArrivals/max*100}%"></div><div class="back" style="height:${d.backlog/max*100}%"></div><div class="capline" style="bottom:${r.capacity/max*100}%"></div></div><span>${d.date.slice(8)}</span></div>`).join('');$('quChart').setAttribute('aria-label','Input arrivals and modeled remaining backlog by day, up to twenty dates in this window. Exact values are in the table.');$('quRows').innerHTML=slice.map(d=>`<tr><th scope="row">${d.date}</th><td>${fmt(d.observedArrivals)}</td><td>${d.observedClosures===null?'N/A':fmt(d.observedClosures)}</td><td>${fmt(d.arrivals)}</td><td>${fmt(d.modeledClosed)}</td><td><b>${fmt(d.backlog)}</b></td></tr>`).join('');}
navigatePages('qu',qu,quRender);$('quExport').onclick=()=>{if(!qu.ready)return;download('Queue Clock Input and Modeled.json','historical demand replay',{source:qu.meta,result:qu.result,minimumModeledAgents:qu.recommendation,limitation:'Observed closures are not a measure of staff capacity and may involve earlier cohorts.'});};

function loadRollout(){
 const reps=Number($('quCohort').value),rate=Number($('quPerRep').value);
 if(![40,170,290,380].includes(reps)||$('quPerRep').value===''||!Number.isInteger(rate)||rate<0||rate>1000){announce('quRolloutNote','Enter a whole number from 0 to 1,000 requests per 100 reps.',true);return;}
 ++qu.token;
 const rows=Array.from({length:30},(_,i)=>({date:new Date(Date.UTC(2027,0,i+1)).toISOString().slice(0,10),arrivals:Math.round(reps*rate/100),closed:null}));
 // Explicit scenario assumptions; the calendar is illustrative, not the rollout's historical schedule.
 quSet(R.daily(rows),{name:`Fictional rollout · ${reps} reps · ${rate} requests per 100 reps per day`,scope:'30 synthetic calendar days; fixed daily rounded demand. No observed closures.',reps,rate});
 $('quAgents').value=2;$('quHandle').value=30;$('quMinutes').value=360;$('quOpening').value=0;$('quMultiplier').value=1;$('quThreshold').value=1;
 announce('quRolloutNote',`Loaded 30 hypothetical days of ${Math.round(reps*rate/100)} requests per day; two support agents assumed. Adjust below and rerun.`);
 quRun();
}
$('quRollout').onclick=loadRollout;
// Suggest the next cohort when the visitor progresses through the original adoption exercise.
// Do not overwrite a loaded model or imported data.
const live=document.getElementById('live');
function suggestNext(){const current=parseInt(live?.textContent||'0',10);const next=[40,170,290,380].find(n=>n>current)||380;$('quCohort').value=String(next);}
if(live){new MutationObserver(suggestNext).observe(live,{childList:true,subtree:true,characterData:true});suggestNext();}
loadQueue();

})();
