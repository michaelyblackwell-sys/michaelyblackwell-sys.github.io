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
const catalog=[{label:'Mira D.',pattern:/mira d\./giu},{label:'mira@example.test',pattern:/mira@example\.test/giu},{label:'202-555-0101',pattern:/(?:\(202\)|202)[ -]?555-0101/gu},{label:'Amélie O’Brien',pattern:/amélie o[’']brien/giu},{label:'amelie@example.test',pattern:/amelie@example\.test/giu},{label:'202-555-0132',pattern:/202-555-0132/gu},{label:'00421',pattern:/00421/gu},{label:'00422',pattern:/00422/gu},{label:'00423',pattern:/00423/gu}];
const norm=s=>s.normalize('NFKC');
const matches=(s,c)=>{c.pattern.lastIndex=0;return c.pattern.test(norm(s));};
let mode='table', past=[], future=[], marks=new Set(), selected=new Set(), current=null;
const rows=()=>mode==='table'?tableRows:textRows;
const cols=()=>mode==='table'?headers:['Fictional text'];
function el(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
function snap(){return {marks:[...marks],selected:[...selected]};}
function restore(s){marks=new Set(s.marks);selected=new Set(s.selected);render();}
function change(fn){past.push(snap());future=[];fn();render();}
function key(r,c){return r+':'+c;}
function csvRow(r){return r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',');}
function copy(){
 const source=rows();
 const tracked=new Set(selected);
 source.forEach((row,r)=>row.forEach((v,c)=>{if(marks.has(key(r,c)))catalog.forEach((t,i)=>{if(matches(v,t))tracked.add(i);});}));
 const result=source.map((row,r)=>row.map((v,c)=>{
  if(marks.has(key(r,c)))return '[REMOVED]';
  for(const id of selected){const regex=catalog[id].pattern;regex.lastIndex=0;v=v.replace(regex,'[REMOVED]');}return v;
 }));
 const bytes=mode==='table'?[csvRow(cols()),...result.map(csvRow)].join('\r\n')+'\r\n':result.map(r=>r[0]).join('\n')+'\n';
 const decoded=new TextDecoder().decode(new TextEncoder().encode(bytes));
 const hits=[];
 for(const id of tracked)if(matches(decoded,catalog[id])){
   result.forEach((row,r)=>row.forEach((v,c)=>{if(matches(v,catalog[id]))hits.push({r,c,id});}));
 }
 return {result,bytes,hits,tracked,ready:(marks.size+selected.size)>0&&hits.length===0};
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
 $('bd-save').disabled=!current.ready;$('bd-report').disabled=!current.ready;$('bd-remaining').disabled=!current.hits.length;
 const verdict=$('bd-verdict');verdict.className='notice'+(current.hits.length?' error':'');
 verdict.replaceChildren(el('strong',current.hits.length?'DOWNLOAD BLOCKED':current.ready?'SAMPLE CHECK PASSED':'MARK WHAT SHOULD BE REMOVED'),el('p',current.hits.length?current.hits.length+' remaining matches of marked values. A value can appear in an unexpected field.':current.ready?'No remaining matches for the selected sample values in the generated copy. This is not proof of anonymity.':'Mark a cell, select a whole column, or choose a sample value to remove everywhere.'));
 const hitList=$('bd-hits');hitList.replaceChildren(...current.hits.map(x=>el('li','Row '+(x.r+1)+' · '+cols()[x.c]+' · matches a marked value')));
}
function reset(next=mode){mode=next;past=[];future=[];marks=new Set();selected=new Set();$('bd-original').checked=false;$('bd-mode').value=mode;render();}
function download(name,bytes,type){const a=el('a');a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);}
$('bd-mode').onchange=e=>reset(e.target.value);
$('bd-reset').onclick=()=>reset();
$('clear-session').addEventListener('click',()=>reset('table'));
$('bd-original').onchange=render;
$('bd-undo').onclick=()=>{if(past.length){future.push(snap());restore(past.pop());}};
$('bd-redo').onclick=()=>{if(future.length){past.push(snap());restore(future.pop());}};
$('bd-remaining').onclick=()=>change(()=>current.hits.forEach(x=>marks.add(key(x.r,x.c))));
$('bd-save').onclick=()=>{const out=copy();if(!out.ready)return;download('Blackout fictional sample.'+(mode==='table'?'csv':'txt'),out.bytes,mode==='table'?'text/csv':'text/plain');};
$('bd-report').onclick=()=>{const out=copy();if(!out.ready)return;download('Blackout fictional sample report.txt','SYNTHETIC SAMPLE ONLY\nMarked cells: '+marks.size+'\nSelected values: '+selected.size+'\nRemaining matches: '+out.hits.length+'\nNo guarantee of anonymity.\n','text/plain');};
reset();
})();
