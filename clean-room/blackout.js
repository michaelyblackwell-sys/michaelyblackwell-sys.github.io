/* Sample-only demonstration. No arbitrary document parsing, importing or private engine. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const headers=['Name','Email','Phone','ID','Notes'];
const tableRows=[
 ['Mira D.','mira@example.test','202-555-0101','00421','Follow up with Mira D.\nBring notes.'],
 ['MIRA D.','mira@example.test','(202) 555-0101','00422','Morning shift'],
 ['Amélie O’Brien','amelie@example.test','202-555-0132','00423','Bring printed copy']
];
const textRows=[['Message for Mira D.'],['Call 202-555-0101 or email mira@example.test.'],['Follow up with MIRA D. tomorrow.'],['Meeting notes: bring the printed copy.']];
const stressRows=[
 ['Name: Tessa Reed'],['Email: tessa.reed@example.test'],['Also listed as Reed, Tessa'],
 ['Unicode: Tеssa Reed'],['Invisible character: Te\u200bssa Reed'],['Fullwidth: Ｔessa Reed'],
 ['Contact: tessa.reed [at] example [dot] test'],['URL encoding: tessa.reed%40example.test'],
 ['Base64: dGVzc2EucmVlZEBleGFtcGxlLnRlc3Q='],['Reed is also a plant.'],['The meeting starts tomorrow.']
];
const catalog=[{label:'Mira D.',pattern:/mira d\./giu},{label:'mira@example.test',pattern:/mira@example\.test/giu},{label:'202-555-0101',pattern:/(?:\(202\)|202)[ -]?555-0101/gu},{label:'Amélie O’Brien',pattern:/amélie o[’']brien/giu},{label:'amelie@example.test',pattern:/amelie@example\.test/giu},{label:'202-555-0132',pattern:/202-555-0132/gu},{label:'00421',pattern:/00421/gu},{label:'00422',pattern:/00422/gu},{label:'00423',pattern:/00423/gu},
 {label:'Tessa Reed',pattern:/tessa reed/giu,variants:[
  {label:'Reordered name',pattern:/reed, tessa/giu},
  {label:'Mixed-script lookalike',pattern:/Tеssa Reed/gu},
  {label:'Invisible character',pattern:/Te\u200bssa Reed/gu},
  {label:'Unicode compatibility form',pattern:/Ｔessa Reed/gu},
  {label:'Possible name component',pattern:/\bReed\b/gu,lookalike:true}]},
 {label:'tessa.reed@example.test',pattern:/tessa\.reed@example\.test/giu,variants:[
  {label:'Obfuscated email',pattern:/tessa\.reed \[at\] example \[dot\] test/giu},
  {label:'Percent-encoded email',pattern:/tessa\.reed%40example\.test/giu},
  {label:'Base64-encoded email',pattern:/dGVzc2EucmVlZEBleGFtcGxlLnRlc3Q=/gu}]}
];
const matches=(s,c)=>{c.pattern.lastIndex=0;return c.pattern.test(s);};
let mode='table', past=[], future=[], marks=new Set(), selected=new Set(), variantMarks=new Set(), reviewed=new Set(), current=null;
const rows=()=>mode==='table'?tableRows:mode==='stress'?stressRows:textRows;
const cols=()=>mode==='table'?headers:['Fictional text'];
function el(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
function snap(){return {marks:[...marks],selected:[...selected],variantMarks:[...variantMarks],reviewed:[...reviewed]};}
function restore(s){marks=new Set(s.marks);selected=new Set(s.selected);variantMarks=new Set(s.variantMarks);reviewed=new Set(s.reviewed);render();}
function change(fn){past.push(snap());future=[];fn();render();}
function key(r,c){return r+':'+c;}
function hitKey(r,c,id,v){return [r,c,id,v].join(':');}
function csvRow(r){return r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',');}
function copy(){
 const source=rows();
 const tracked=new Set(selected);
 source.forEach((row,r)=>row.forEach((v,c)=>{if(marks.has(key(r,c)))catalog.forEach((t,i)=>{if(matches(v,t))tracked.add(i);});}));
 const result=source.map((row,r)=>row.map((v,c)=>{
  if(marks.has(key(r,c)))return '[REMOVED]';
  for(const id of selected){const regex=catalog[id].pattern;regex.lastIndex=0;v=v.replace(regex,'[REMOVED]');}
  for(const id of tracked)(catalog[id].variants||[]).forEach((x,i)=>{if(variantMarks.has(hitKey(r,c,id,i))){x.pattern.lastIndex=0;v=v.replace(x.pattern,'[REMOVED]');}});return v;
 }));
 const bytes=mode==='table'?[csvRow(cols()),...result.map(csvRow)].join('\r\n')+'\r\n':result.map(r=>r[0]).join('\n')+'\n';
 const decoded=new TextDecoder().decode(new TextEncoder().encode(bytes));
 const hits=[];let retained=0;
 for(const id of tracked){
  if(matches(decoded,catalog[id])) result.forEach((row,r)=>row.forEach((v,c)=>{if(matches(v,catalog[id]))hits.push({r,c,id,variant:-1,label:'Literal match'});}));
  (catalog[id].variants||[]).forEach((rule,i)=>{
   if(!matches(decoded,rule))return;
   result.forEach((row,r)=>row.forEach((v,c)=>{
    if(!matches(v,rule))return;
    // A narrower possible component is already covered by a stronger match in this cell.
    if(rule.lookalike&&hits.some(h=>h.id===id&&h.r===r&&h.c===c))return;
    if(rule.lookalike&&reviewed.has(hitKey(r,c,id,i))){retained++;return;}
    hits.push({r,c,id,variant:i,label:rule.label,lookalike:!!rule.lookalike});
   }));
  });
 }
 return {result,bytes,hits,tracked,retained,ready:(marks.size+selected.size+variantMarks.size)>0&&hits.length===0};
}
function render(){
 current=copy();
 const table=el('table'),h=el('thead'),hr=el('tr');
 cols().forEach(x=>hr.append(el('th',x)));h.append(hr);table.append(h);
 const body=el('tbody');
 rows().forEach((r,ri)=>{const tr=el('tr');r.forEach((v,ci)=>{const td=el('td'),b=el('button',$('bd-original').checked?v:current.result[ri][ci]);b.type='button';b.className='bd-cell';b.setAttribute('aria-pressed',String(marks.has(key(ri,ci))));b.setAttribute('aria-label',cols()[ci]+', row '+(ri+1)+': '+b.textContent);if(current.result[ri][ci]!==v)b.classList.add('bd-redacted');b.onclick=()=>change(()=>{const k=key(ri,ci);marks.has(k)?marks.delete(k):marks.add(k);});td.append(b);tr.append(td);});body.append(tr);});
 table.append(body);$('bd-preview').replaceChildren(table);
 $('bd-columns').replaceChildren(); if(mode==='table')cols().forEach((name,c)=>{const l=el('label'),input=el('input');input.type='checkbox';input.checked=rows().every((_,r)=>marks.has(key(r,c)));input.onchange=()=>change(()=>rows().forEach((_,r)=>input.checked?marks.add(key(r,c)):marks.delete(key(r,c))));l.append(input,document.createTextNode(' '+name));$('bd-columns').append(l);});
 $('bd-terms').replaceChildren();catalog.forEach((t,i)=>{if(!rows().some(r=>r.some(v=>matches(v,t))))return;const l=el('label'),input=el('input');input.type='checkbox';input.checked=selected.has(i);input.onchange=()=>change(()=>input.checked?selected.add(i):selected.delete(i));l.append(input,document.createTextNode(' '+t.label));$('bd-terms').append(l);});
 $('bd-undo').disabled=!past.length;$('bd-redo').disabled=!future.length;
 $('bd-save').disabled=!current.ready;$('bd-report').disabled=!current.ready;$('bd-remaining').disabled=!current.hits.some(h=>h.variant===-1);
 const verdict=$('bd-verdict');verdict.className='notice'+(current.hits.length?' error':'');
 verdict.replaceChildren(el('strong',current.hits.length?'DOWNLOAD BLOCKED':current.ready?'SAMPLE CHECK PASSED':'MARK WHAT SHOULD BE REMOVED'),el('p',current.hits.length?current.hits.length+' remaining '+(current.hits.length===1?'match':'matches')+' of marked values. A value can appear in an unexpected field or disguised form.':current.ready?'No unresolved matches for the selected sample values. '+current.retained+' explicitly retained '+(current.retained===1?'lookalike':'lookalikes')+'. This is not proof of anonymity.':'Mark a cell, select a whole column, or choose a sample value to remove everywhere.'));
 const hitList=$('bd-hits');hitList.replaceChildren(...current.hits.map(x=>{
  const li=el('li'),original=current.result[x.r][x.c];li.append(el('strong','Row '+(x.r+1)+' · '+cols()[x.c]+' · '+x.label),el('p',original));
  if(x.variant>=0){
   const mark=el('button','Mark this match','secondary');mark.type='button';mark.onclick=()=>change(()=>variantMarks.add(hitKey(x.r,x.c,x.id,x.variant)));li.append(mark);
   if(x.lookalike){const keep=el('button','Keep lookalike','secondary');keep.type='button';keep.onclick=()=>change(()=>reviewed.add(hitKey(x.r,x.c,x.id,x.variant)));li.append(keep);}
  }return li;
 }));
}
function reset(next=mode){mode=next;past=[];future=[];marks=new Set();selected=new Set();variantMarks=new Set();reviewed=new Set();$('bd-original').checked=false;$('bd-mode').value=mode;render();}
function download(name,bytes,type){const a=el('a');a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);}
$('bd-mode').onchange=e=>reset(e.target.value);
$('bd-reset').onclick=()=>reset();
$('clear-session').addEventListener('click',()=>reset('table'));
$('bd-original').onchange=render;
$('bd-undo').onclick=()=>{if(past.length){future.push(snap());restore(past.pop());}};
$('bd-redo').onclick=()=>{if(future.length){past.push(snap());restore(future.pop());}};
$('bd-remaining').onclick=()=>change(()=>current.hits.filter(x=>x.variant===-1).forEach(x=>marks.add(key(x.r,x.c))));
$('bd-save').onclick=()=>{const out=copy();if(!out.ready)return;download('Blackout fictional sample.'+(mode==='table'?'csv':'txt'),out.bytes,mode==='table'?'text/csv':'text/plain');};
$('bd-report').onclick=()=>{const out=copy();if(!out.ready)return;download('Blackout fictional sample report.txt','SYNTHETIC SAMPLE ONLY\nMarked cells: '+marks.size+'\nSelected values: '+selected.size+'\nExplicitly marked variants: '+variantMarks.size+'\nReviewed lookalikes: '+out.retained+'\nRemaining matches: '+out.hits.length+'\nNo guarantee of anonymity.\n','text/plain');};
reset();
})();
