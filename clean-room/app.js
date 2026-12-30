'use strict';
const CR=window.CleanRoom,$=id=>document.getElementById(id);
let localGroup=null;let dataset=null,analysis=null,rules=[],selectedColumn=0,rowMode='flagged',page=0,sourceBefore=null,sourceAfter=null,comparison=null,risk=null,privacyReveal=false;
const PER_PAGE=25,fmt=n=>typeof n==='number'?n.toLocaleString('en-US',{maximumFractionDigits:2}):String(n);
function node(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=String(txt);return e;}
function add(parent,...children){for(const c of children)parent.append(c);}
function button(txt,fn,cls){let b=node('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b;}
function table(headers){let t=node('table'),thead=node('thead'),head=node('tr');for(const h of headers){let th=node('th','',h);th.scope='col';head.append(th);}thead.append(head);let body=node('tbody');add(t,thead,body);return {t,body};}
function row(body,values){let tr=node('tr');for(const v of values){let td=node('td');if(v instanceof Node)td.append(v);else td.textContent=String(v??'');tr.append(td);}body.append(tr);return tr;}
function notice(message='',error=false){const n=$('message');n.replaceChildren();if(message)n.append(node('div','notice'+(error?' error':''),message));}
function metric(label,value,description){let e=node('div','metric');add(e,node('span','mono',label),node('strong','',value),node('span','fine',description));return e;}
function setMetrics(id,list){$(id).replaceChildren(...list.map(x=>metric(...x)));}
function bar(pct,isRisk=false){let b=node('span','bar'+(isRisk?' risk':'')),i=node('i');const p=Math.max(0,Math.min(100,pct));i.style.width=p+'%';b.setAttribute('aria-hidden','true');b.append(i);return b;}
function option(sel,value,label){const o=node('option','',label);o.value=value;sel.append(o);}
function selectCols(id,headers,placeholder=true,preferred){let el=$(id),prior=preferred??el.value;el.replaceChildren();if(placeholder)option(el,'','None');for(const h of headers)option(el,h,h);if(headers.includes(prior))el.value=prior;}
function tab(id,focus=false){document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==id);document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===id)));if(focus)$(id).querySelector('h2')?.scrollIntoView({block:'nearest'});notice();}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
const demoHeaders=['record_id','department','site','age_band','amount','email','status','received_date'];
function makeDemo(after=false,reconciliation=false){
  const depts=['Operations','Finance','Support'],sites=['North','West','Central'],ages=['20–29','30–39','40–49','50–59'];
  let rows=[];
  for(let i=0;i<36;i++){let v=[String(1001+i),depts[i%3],sites[Math.floor(i/3)%3],ages[Math.floor(i/9)%4],String(100+(i%7)*25),'person'+(i+1)+'@example.test',i%4?'Complete':'Pending','2026-12-'+String(i%28+1).padStart(2,'0')];rows.push(v);}
  rows[5][5]='';rows[8][1]='operations';rows[10][6]='Pending ';rows[12][4]='n/a';rows[14][4]='1800';rows[17][7]='2026-02-30';rows[20][5]='bad-email';rows[33][3]='';rows.push([...rows[3]]);
  if(reconciliation){rows[12][4]='200';rows[rows.length-1][0]='1037';}
  if(after){rows[0][4]=String(+rows[0][4]+25);rows[1][4]=String(+rows[1][4]-25);rows[6][0]=rows[5][0];rows[9][5]='';}
  return {name:after?'Sample operations · transformed.csv':'Sample operations.csv',headers:[...demoHeaders],data:rows.map((values,id)=>({id,line:id+2,values,width:values.length,extra:[]})),delimiter:',',warnings:[]};
}
function setDataset(ds){dataset=ds;localGroup=null;analysis=CR.analyze(ds,rules);selectedColumn=0;rowMode='flagged';page=0;risk=null;privacyReveal=false;$('inspect-loaded').hidden=false;renderInspection();renderPrivacySource();}
function checkAgain(){if(!dataset)return;analysis=CR.analyze(dataset,rules);page=0;rowMode='flagged';comparison=null;$('compare-loaded').hidden=true;renderInspection();}
function renderInspection(){
  const a=analysis,d=dataset,n=d.data.length; $('dataset-name').textContent=d.name;
  $('dataset-meta').textContent=fmt(n)+' records / '+d.headers.length+' fields';
  const issueCount=a.issues.filter(i=>i.severity==='issue').length,reviewCount=a.issues.length-issueCount,percent=n?100*a.affected.size/n:0;
  setMetrics('metrics',[
    ['RECORDS',fmt(n),'Rows analyzed, not sampled'],
    ['FIELDS',fmt(d.headers.length),'Columns in the header'],
    ['FLAGGED ROWS',fmt(a.affected.size),fmt(percent)+'% of records need attention'],
    ['FINDINGS',fmt(a.issues.length),issueCount+' issue groups · '+reviewCount+' review groups']
  ]);
  $('warnings').textContent=(d.warnings.length?d.warnings.join(' ')+' ':'')+(a.skippedRules? a.skippedRules+' custom checks skipped because the columns are absent.':'');
  renderFindings();renderColumns();renderColumnDetails();renderFilters();renderRows();renderRules();
}
function renderFindings(){
  const root=$('findings');root.replaceChildren();
  const sorted=[...analysis.issues].sort((a,b)=>(a.severity==='issue'?0:1)-(b.severity==='issue'?0:1)||b.rows.length-a.rows.length);
  if(!sorted.length){root.append(node('p','empty','No findings from the built-in and selected checks. This does not guarantee accuracy.'));return;}
  for(const i of sorted){
    const b=node('button','finding');b.type='button';b.addEventListener('click',()=>{rowMode=i.id;$('row-filter').value=i.id;page=0;renderRows();$('rows-title').scrollIntoView({block:'start',behavior:'smooth'});$('row-filter').focus({preventScroll:true});});
    const name=node('div');add(name,node('strong','',i.title),node('small','',i.col===null?'Whole dataset':dataset.headers[i.col]));
    add(b,node('span','badge'+(i.severity==='review'?' review':''),i.severity==='review'?'REVIEW':'ISSUE'),name,node('span','description fine',i.description),node('span','count',fmt(i.rows.length)+' rows →'));
    root.append(b);
  }
}
function renderColumns(){
  const {t,body}=table(['Column','Inferred type','Completeness','Distinct','Flagged rows']);
  for(const c of analysis.columns){
    let complete=dataset.data.length?100*c.filled/dataset.data.length:0,cell=node('div');
    add(cell,bar(complete),node('span','mono',fmt(complete)+'%'));
    let trunc=button(c.header,()=>{selectedColumn=c.col;renderColumnDetails();$('column-details').scrollIntoView({block:'nearest'});});
    row(body,[trunc,c.type,cell,fmt(c.distinct),fmt(c.affected)]);
  }
  $('columns').replaceChildren(t);
}
function renderColumnDetails(){
  const c=analysis.columns[selectedColumn],root=$('column-details');root.replaceChildren();if(!c)return;
  add(root,node('h4','',c.header+' · '+c.type),node('p','fine','Inference based on populated cells. Top values are shown locally only.'));
  const grid=node('div','detail-grid');
  for(const [label,value] of [['EMPTY',fmt(c.blank)],['POPULATED',fmt(c.filled)],['DISTINCT',fmt(c.distinct)],['FLAGGED',fmt(c.affected)]]){let item=node('div');add(item,node('span','mono',label),node('strong','',value));grid.append(item);}
  if(c.stats)for(const [label,value] of [['MIN',c.stats.min],['MEDIAN',c.stats.median],['MAX',c.stats.max],['MEAN',c.stats.mean]]){let item=node('div');add(item,node('span','mono',label),node('strong','',fmt(value)));grid.append(item);}
  root.append(grid);
  let values=node('div','values');values.append(node('span','mono','MOST COMMON VALUES / LOCAL ONLY'));for(const [val,count] of c.top){let item=node('div');add(item,node('span','',val),node('span','mono',fmt(count)));values.append(item);}root.append(values);
  const colIssues=analysis.issues.filter(i=>i.col===c.col);
  if(colIssues.length){const d=node('div','actions');for(const i of colIssues)d.append(button(i.title+' ('+i.rows.length+')',()=>{rowMode=i.id;$('row-filter').value=i.id;page=0;renderRows();$('rows-title').scrollIntoView({block:'start'});},'secondary'));root.append(d);}
}
function renderFilters(){
  const sel=$('row-filter');sel.replaceChildren();option(sel,'flagged','All flagged records');option(sel,'all','All records');option(sel,'clean','No flags');for(const i of analysis.issues)option(sel,i.id,i.title+' / '+(i.col===null?'dataset':dataset.headers[i.col])+' ('+i.rows.length+')');if(localGroup)option(sel,'privacy-local','Selected local privacy group');sel.value=rowMode||'flagged';if(!sel.value){rowMode='flagged';sel.value=rowMode;}
}
function renderRows(){
  let records=dataset.data;
  if(rowMode==='privacy-local')records=records.filter(r=>localGroup?.has(r.id));else if(rowMode==='flagged')records=records.filter(r=>analysis.affected.has(r.id));else if(rowMode==='clean')records=records.filter(r=>!analysis.affected.has(r.id));else if(rowMode!=='all'){let ids=new Set(analysis.issues.find(i=>i.id===rowMode)?.rows||[]);records=records.filter(r=>ids.has(r.id));}
  const pages=Math.max(1,Math.ceil(records.length/PER_PAGE));page=Math.max(0,Math.min(page,pages-1));const offset=page*PER_PAGE;
  const {t,body}=table(['Line',...dataset.headers,'Flags']);
  for(const r of records.slice(offset,offset+PER_PAGE)){
    const flags=(analysis.issueByRow.get(r.id)||[]).map(id=>analysis.issues[Number(id.slice(1))]);
    const tr=node('tr');tr.append(node('td','row-num',r.line));
    r.values.forEach((v,col)=>{let f=flags.some(i=>i.col===col),td=node('td',f?'cell-warn':'',v);if(v===''){let blank=node('span','fine','(empty)');td.append(blank);}td.style.whiteSpace='pre-wrap';td.style.maxWidth='300px';td.style.minWidth='90px';td.style.overflowWrap='anywhere';tr.append(td);});
    let foot=node('td','fine',flags.length?flags.map(i=>i.title).join('; '):'None');if(r.extra.length)foot.append(node('span','', ' · '+r.extra.length+' extra field(s)'));foot.style.whiteSpace='normal';foot.style.minWidth='160px';tr.append(foot);body.append(tr);
  }
  $('row-table').replaceChildren(records.length?t:node('p','empty','No records match this filter.'));
  $('page-info').textContent=records.length?fmt(offset+1)+'–'+fmt(Math.min(offset+PER_PAGE,records.length))+' of '+fmt(records.length):'0 records';
  $('prev').disabled=page===0;$('next').disabled=page>=pages-1;
}
$('row-filter').addEventListener('change',()=>{rowMode=$('row-filter').value;page=0;renderRows();});$('prev').addEventListener('click',()=>{page--;renderRows();});$('next').addEventListener('click',()=>{page++;renderRows();});
$('rule-kind').replaceChildren();for(const [value,label] of Object.entries(CR.kinds))option($('rule-kind'),value,label);
function ruleValueState(){const k=$('rule-kind').value,needed=['min','max','allowed'].includes(k);$('rule-value-wrap').hidden=!needed;$('rule-value').required=needed;$('rule-value').placeholder=k==='allowed'?'Complete|Pending':'0';}
$('rule-kind').addEventListener('change',ruleValueState);ruleValueState();
function renderRules(){
  selectCols('rule-column',dataset.headers,false);
  const root=$('rule-list');root.replaceChildren();
  if(!rules.length)root.append(node('p','empty','No custom checks yet. Start with Not blank or Unique values for an ID column.'));
  for(const r of rules){
    const issue=analysis.issues.find(i=>i.ruleId===r.id),available=dataset.headers.includes(r.column);
    const line=node('div','rule-list-item'),name=node('div');add(name,node('strong','',r.column+' · '+CR.ruleLabel(r)),node('p','',!available?'Missing column; check not run':issue?fmt(issue.rows.length)+' failed records':'Passed on this file'));
    add(line,name,node('span','badge '+(!available?'review':issue?'':'pass'),!available?'SKIPPED':issue?'FAILED':'PASSED'),button('Remove',()=>{rules=CR.validateRules(rules.filter(x=>x.id!==r.id));checkAgain();},'link-button'));root.append(line);
  }
}
$('rule-form').addEventListener('submit',e=>{e.preventDefault();try{rules=CR.validateRules([...rules,{column:$('rule-column').value,kind:$('rule-kind').value,value:$('rule-value').value}]);$('rule-value').value='';checkAgain();notice('Custom check added.');}catch(error){notice(error.message,true);}});
function download(name,content,type){let b=new Blob([content],{type}),a=node('a');let url=URL.createObjectURL(b);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function reportText(r){
  let lines=[r.title,'Generated: '+r.generatedAt,r.privacy,'',''];
  if(r.inspection){let s=r.inspection;lines.push('DATA QUALITY INSPECTION','Records: '+s.rows,'Columns: '+s.columns,'Flagged rows: '+s.flaggedRows,'Finding groups: '+s.issueTypes,'Custom checks run: '+s.checks,'Skipped checks: '+s.skippedChecks,'','COLUMN PROFILE');for(const c of s.fields)lines.push(c.column+' | '+c.inferredType+' | '+c.missing+' missing | '+c.distinct+' distinct | '+c.flaggedRows+' flagged rows');lines.push('','FINDINGS');for(const f of s.findings)lines.push(f.severity.toUpperCase()+' | '+(f.column??'Dataset')+' | '+f.title+' | '+f.flaggedRows+' records');}
  if(r.invariant){let s=r.invariant;lines.push('','THE INVARIANT','Passed: '+s.pass,'Changed: '+s.changed,'Needs review: '+s.review,'');for(const c of s.checks)lines.push(c.status.toUpperCase()+' | '+c.label+' | before '+c.before+' | after '+c.after+' | '+c.explain);}
  if(r.invisibleName){let s=r.invisibleName;lines.push('','THE INVISIBLE NAME','Selected columns: '+s.selectedColumns.join(', '),'k: '+s.threshold,'Records: '+s.rows,'Groups: '+s.groupCount,'Unique records: '+s.uniqueRows,'Records below k: '+s.rowsBelowThreshold,'Groups below k: '+s.groupsBelowThreshold,s.limitation,'','Group size | groups | records');for(const d of s.distribution)lines.push(d.size+' | '+d.groups+' | '+d.rows);}
  lines.push('','Interpretation: Findings are evidence for review, not a guarantee of correctness, anonymity or compliance.','This report uses fictional sample data only.');return lines.join('\n');
}
function saveReport(a,c,r,json=false){let out=CR.report(a,c,r);download('Clean Room Sample Summary.'+(json?'json':'txt'),json?JSON.stringify(out,null,2):reportText(out),json?'application/json':'text/plain;charset=utf-8');notice('Sample summary downloaded. All records are fictional.');}
$('report-text').addEventListener('click',()=>saveReport(analysis,null,null));$('report-json').addEventListener('click',()=>saveReport(analysis,null,null,true));
$('compare-report').addEventListener('click',()=>saveReport(null,comparison,null));$('privacy-report').addEventListener('click',()=>saveReport(null,null,risk));
function renderCompareSource(){
  for(const [prefix,d] of [['before',sourceBefore],['after',sourceAfter]]){$(prefix+'-name').textContent=d?.name||'No CSV selected';$(prefix+'-meta').textContent=d?fmt(d.data.length)+' records / '+d.headers.length+' fields':prefix==='before'?'Original source file':'Transformed or exported file';}
  const ready=!!(sourceBefore&&sourceAfter);$('compare-config').hidden=!ready;$('compare-loaded').hidden=true;comparison=null;$('compare-results').replaceChildren();$('compare-metrics').replaceChildren();
  if(ready){const headers=sourceBefore.headers.filter(h=>sourceAfter.headers.includes(h));for(const id of ['compare-key','compare-numeric','compare-group'])selectCols(id,headers,true);}
}
function reloadCompare(){sourceBefore=makeDemo(false,true);sourceAfter=makeDemo(true,true);renderCompareSource();$('compare-key').value='record_id';$('compare-numeric').value='amount';$('compare-group').value='department';runCompare();notice('Synthetic before/after comparison loaded.');}
$('compare-demo').addEventListener('click',reloadCompare);
function runCompare(){
  try{comparison=CR.compare(sourceBefore,sourceAfter,{key:$('compare-key').value,numeric:$('compare-numeric').value,group:$('compare-group').value,absolute:$('compare-absolute').value,percent:$('compare-percent').value,nullPoints:$('compare-null').value,rules:$('compare-use-rules').checked?rules:[]});
    setMetrics('compare-metrics',[['CHECKS',comparison.checks.length,'Reconciliation tests run'],['PASSED',comparison.pass,'No discrepancy under selected checks'],['CHANGED',comparison.changed,'Meaningful differences found'],['REVIEW',comparison.review,'Insufficient or invalid comparison data']]);
    const {t,body}=table(['Status','Invariant','Before','After','Explanation']);
    let sorted=[...comparison.checks].sort((a,b)=>['changed','review','pass'].indexOf(a.status)-['changed','review','pass'].indexOf(b.status));
    for(const c of sorted){
      let d=node('div','compare-detail',c.explain);const v=c.details;
      if(v){if(v.removed||v.added){d.append(node('div','fine','Removed: '+(v.removed.join(', ')||'none')+' / Added: '+(v.added.join(', ')||'none')));}
      if(v.beforeInvalid!==undefined)d.append(node('div','fine','Invalid: '+v.beforeInvalid+' → '+v.afterInvalid+' · Blank: '+v.beforeBlank+' → '+v.afterBlank));
      if(v.lostCount!==undefined)d.append(node('div','fine','Removed keys: '+v.lostCount+' · Added keys: '+v.gainedCount+' · Count change: '+(v.changedMultiplicity?'yes':'no')));
      if(v.localGroups){d.append(node('div','fine',v.matchedGroups+' matching groups / '+v.changedGroups+' changed groups'));if(v.localGroups.length){let dt=node('details');dt.append(node('summary','', 'Show changed group labels (local only)'));for(const g of v.localGroups)dt.append(node('div','fine',g.label+': '+g.before+' → '+g.after+' (Δ '+g.difference+')'));if(v.changedGroups>v.localGroups.length)dt.append(node('div','fine','First 100 changed groups shown.'));d.append(dt);}}}
      row(body,[node('span','badge '+(c.status==='pass'?'pass':c.status==='review'?'review':''),c.status.toUpperCase()),c.label,c.before,c.after,d]);
    }
    $('compare-results').replaceChildren(t);$('compare-loaded').hidden=false;notice('Reconciliation complete. The selected conditions, not every aspect of the data, have been checked.');
  }catch(error){notice(error.message,true);}
}
$('compare-form').addEventListener('submit',e=>{e.preventDefault();runCompare();});$('compare-form').addEventListener('change',()=>{comparison=null;$('compare-loaded').hidden=true;});
function renderPrivacySource(){
  $('privacy-name').textContent=dataset?.name||'No CSV selected';$('privacy-meta').textContent=dataset?fmt(dataset.data.length)+' records / '+dataset.headers.length+' fields':'Open a dataset to begin.';$('privacy-config').hidden=!dataset;$('privacy-loaded').hidden=true;$('privacy-groups').hidden=true;$('privacy-reveal').textContent='Reveal local values';risk=null;privacyReveal=false;for(const id of ['privacy-distribution','privacy-groups','privacy-metrics'])$(id).replaceChildren();
  const root=$('privacy-columns');root.replaceChildren();if(dataset)for(const h of dataset.headers){const lab=node('label'),check=node('input');check.type='checkbox';check.name='quasi';check.value=h;add(lab,check,node('span','',h));root.append(lab);}
}
function reloadPrivacy(){for(const input of $('privacy-columns').querySelectorAll('input'))input.checked=['department','site','age_band'].includes(input.value);runPrivacy();notice('Synthetic dataset with three possible quasi-identifiers.');}
$('privacy-demo').addEventListener('click',reloadPrivacy);
function runPrivacy(){
  try{const cols=[...$('privacy-columns').querySelectorAll('input:checked')].map(i=>i.value);risk=CR.privacy(dataset,cols,$('privacy-k').value);const {rows,uniqueRows,belowRows,threshold}=risk;
    setMetrics('privacy-metrics',[['RECORDS',fmt(rows),'Analyzed on selected fields'],['GROUPS',fmt(risk.groups),'Distinct selected combinations'],['UNIQUE',fmt(uniqueRows),fmt(rows?100*uniqueRows/rows:0)+'% appear once'],['BELOW k='+threshold,fmt(belowRows),fmt(rows?100*belowRows/rows:0)+'% in small groups']]);
    $('privacy-distribution').replaceChildren();for(const d of risk.distribution){let r=node('div','distribution-row');add(r,node('strong','',fmt(d.size)+(d.size===1?' row':' rows')),bar(rows?100*d.rows/rows:0,d.size<threshold),node('span','mono',fmt(d.groups)+' groups / '+fmt(d.rows)+' rows'));$('privacy-distribution').append(r);}
    if(!risk.distribution.length)$('privacy-distribution').append(node('p','empty','No groups in an empty dataset.'));
    privacyReveal=false;$('privacy-groups').replaceChildren();$('privacy-groups').hidden=true;$('privacy-reveal').textContent='Reveal local values';$('privacy-loaded').hidden=false;notice('Privacy-risk inspection complete. This is not proof of anonymity.');
  }catch(error){notice(error.message,true);}
}
$('privacy-form').addEventListener('submit',e=>{e.preventDefault();runPrivacy();});$('privacy-form').addEventListener('change',()=>{risk=null;privacyReveal=false;$('privacy-loaded').hidden=true;$('privacy-groups').replaceChildren();$('privacy-groups').hidden=true;});
$('privacy-reveal').addEventListener('click',()=>{
  if(!risk)return;privacyReveal=!privacyReveal;$('privacy-groups').hidden=!privacyReveal;$('privacy-reveal').textContent=privacyReveal?'Hide local values':'Reveal local values';$('privacy-groups').replaceChildren();if(!privacyReveal)return;
  let small=risk.localGroups.filter(g=>g.rows.length<risk.threshold),{t,body}=table([...risk.columns,'Group size','Inspect']);
  for(const g of small.slice(0,100)){let b=button('View records',()=>{tab('inspect');localGroup=new Set(g.rows);rowMode='privacy-local';renderFilters();page=0;renderRows();$('rows-title').scrollIntoView({block:'start'});},'link-button');row(body,[...g.values.map(v=>v||'(empty)'),g.rows.length,b]);}
  // Keep row group selection independent of findings/report state.
  $('privacy-groups').replaceChildren(small.length?t:node('p','empty','No groups fall below the selected threshold. This does not guarantee anonymity.'));
  if(small.length>100)$('privacy-groups').append(node('p','fine','Showing first 100 small groups.'));
});

function resetDemo(){
  rules=CR.validateRules([{column:'record_id',kind:'unique'},{column:'amount',kind:'number'}]);
  $('compare-absolute').value='0';$('compare-percent').value='0';$('compare-null').value='0';$('compare-use-rules').checked=true;
  $('privacy-k').value='5';setDataset(makeDemo());reloadCompare();reloadPrivacy();tab('inspect');notice('Synthetic demo loaded. No personal data or file uploads.');
}
$('demo').addEventListener('click',resetDemo);
$('reset').addEventListener('click',resetDemo);
$('clear-session').addEventListener('click',resetDemo);
resetDemo();
