/* Clean Room sample demonstration engine. Copyright © 2026 Michael Blackwell. All rights reserved. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CleanRoom = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MAX_ROWS = 50000, MAX_COLS = 120, MAX_CELLS = 1000000;
  const missing = v => v == null || String(v).trim() === '';
  const text = v => v == null ? '' : String(v);
  const number = v => {
    let s = text(v).trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) return null;
    const n = Number(s); return Number.isFinite(n) ? n : null;
  };
  function date(v) {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(text(v).trim());
    if (!match) return false;
    const y = +match[1], m = +match[2], d = +match[3];
    if (m < 1 || m > 12 || d < 1) return false;
    const leap = y%4===0 && (y%100!==0 || y%400===0);
    return d <= [31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
  }
  const email = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(v).trim());
  const bool = v => /^(?:true|false|yes|no)$/i.test(text(v).trim());
  const typeTests = {number:v=>number(v)!==null, integer:v=>number(v)!==null&&Number.isSafeInteger(number(v)), date, email, boolean:bool};
  function inferType(values, header) {
    let valid=values.filter(v=>!missing(v));
    if(!valid.length)return 'text';
    if(/(?:^|[ _-])(?:id|code|zip|postal|sku|phone|account)(?:$|[ _-])/i.test(header)||valid.some(v=>/^0\d+$/.test(v.trim())))return 'text';
    for(const t of ['email','date','boolean','number']) {
      if(valid.filter(typeTests[t]).length/valid.length>=.75)return t;
    }
    return 'text';
  }
  const quantile = (a,p)=>{const i=(a.length-1)*p,l=Math.floor(i);return a[l]+(a[Math.ceil(i)]-a[l])*(i-l);};
  function analyze(ds,rules=[]) {
    const issues=[], columns=[], affected=new Set(), issueByRow=new Map();
    function add(kind,title,col,indices,description,severity='issue',ruleId=null) {
      const rows=Array.from(new Set(indices)).sort((a,b)=>a-b); if(!rows.length)return;
      const item={id:'i'+issues.length,kind,title,col,rows,description,severity,ruleId};
      issues.push(item);for(const i of rows){affected.add(i);if(!issueByRow.has(i))issueByRow.set(i,[]);issueByRow.get(i).push(item.id);}
    }
    add('structure','Incorrect field count',null,ds.data.filter(r=>r.width!==ds.headers.length).map(r=>r.id),'One or more rows have a different number of fields than the header. Inspect the source CSV.');
    let fingerprints=new Map();
    for(const r of ds.data){const k=JSON.stringify([r.values,r.extra]);if(!fingerprints.has(k))fingerprints.set(k,[]);fingerprints.get(k).push(r.id);}
    add('duplicate','Duplicate records',null,Array.from(fingerprints.values()).filter(v=>v.length>1).flat(),'All rows in exact duplicate groups are flagged; no rows are deleted.');
    ds.headers.forEach((header,col)=>{
      const vals=ds.data.map(r=>r.values[col]), nonempty=vals.map((v,i)=>({v,i})).filter(e=>!missing(e.v));
      const typ=inferType(vals,header);
      const blanks=vals.map((v,i)=>missing(v)?i:-1).filter(i=>i>=0);
      add('missing','Empty values',col,blanks,'Blank or whitespace-only cells. Some blanks may be intentional.');
      if(typ!=='text') add('type','Mixed formats',col,nonempty.filter(e=>!typeTests[typ](e.v)).map(e=>e.i),'Most populated cells look like '+typ+' values. These do not match that format.');
      add('whitespace','Leading/trailing spaces',col,nonempty.filter(e=>e.v!==e.v.trim()).map(e=>e.i),'Extra spaces can cause failed joins, lookups and inconsistent categories.','review');
      const grouped=new Map(), frequency=new Map();
      for(const {v,i} of nonempty){let k=v.trim().toLocaleLowerCase('en-US');if(!grouped.has(k))grouped.set(k,new Map());let variants=grouped.get(k);if(!variants.has(v.trim()))variants.set(v.trim(),[]);variants.get(v.trim()).push(i);frequency.set(v,(frequency.get(v)||0)+1);}
      add('case','Inconsistent capitalization',col,Array.from(grouped.values()).filter(v=>v.size>1).flatMap(v=>Array.from(v.values()).flat()),'Values are identical after case-folding but appear in different capitalization. Review before merging.','review');
      const numeric=nonempty.map(e=>({n:number(e.v),i:e.i})).filter(e=>e.n!==null);
      let stats=null;
      if(typ==='number'&&numeric.length) {
        const sorted=numeric.map(e=>e.n).sort((a,b)=>a-b), q1=quantile(sorted,.25),median=quantile(sorted,.5),q3=quantile(sorted,.75),iqr=q3-q1,lo=q1-1.5*iqr,hi=q3+1.5*iqr;
        stats={min:sorted[0],max:sorted[sorted.length-1],median,q1,q3,mean:sorted.reduce((a,b)=>a+b,0)/sorted.length};
        if(sorted.length>=8 && iqr>0) add('anomaly','Unusual numeric values',col,numeric.filter(e=>e.n<lo||e.n>hi).map(e=>e.i),'Outside Tukey’s 1.5× interquartile range on '+numeric.length+' valid numbers. An anomaly is not automatically an error.','review');
      }
      columns.push({header,col,type:typ,blank:blanks.length,distinct:frequency.size,filled:nonempty.length,top:Array.from(frequency.entries()).sort((a,b)=>b[1]-a[1]).slice(0,5),stats});
    });
    for(const rule of rules) {
      const col=ds.headers.indexOf(rule.column); if(col<0)continue; const vals=ds.data.map(r=>r.values[col]);let rows=[];
      if(rule.kind==='unique') {
        const map=new Map();vals.forEach((v,i)=>{if(!missing(v)){const k=v.trim();if(!map.has(k))map.set(k,[]);map.get(k).push(i);}});
        rows=Array.from(map.values()).filter(a=>a.length>1).flat();
      } else vals.forEach((v,i)=>{
        let fail=false;
        if(rule.kind==='required')fail=missing(v);
        else if(!missing(v)) {
          switch(rule.kind){
            case 'number':case 'integer':case 'date':case 'email':case 'boolean': fail=!typeTests[rule.kind](v);break;
            case 'min':fail=number(v)===null||number(v)<Number(rule.value);break;
            case 'max':fail=number(v)===null||number(v)>Number(rule.value);break;
            case 'allowed':fail=!String(rule.value).split('|').map(s=>s.trim()).includes(v.trim());break;
          }
        }
        if(fail)rows.push(i);
      });
      add('rule','Required check: '+ruleLabel(rule),col,rows,'A check you defined failed. Blanks are evaluated only by the required rule.','issue',rule.id);
    }
    for(const c of columns){const set=new Set(issues.filter(i=>i.col===c.col).flatMap(i=>i.rows));c.affected=set.size;c.issueCount=issues.filter(i=>i.col===c.col).length;}
    return {ds,columns,issues,affected,issueByRow,checkedRules:rules.filter(r=>ds.headers.includes(r.column)).length,skippedRules:rules.filter(r=>!ds.headers.includes(r.column)).length};
  }
  const kinds={required:'Not blank',unique:'Unique values',number:'Valid number',integer:'Whole number',date:'ISO date',email:'Email format',boolean:'True/false or yes/no',min:'Minimum',max:'Maximum',allowed:'Allowed values'};
  function ruleLabel(r){return (kinds[r.kind]||r.kind)+(['min','max','allowed'].includes(r.kind)?' · '+r.value:'');}
  function validateRules(raw) {
    let list=Array.isArray(raw)?raw:raw?.rules;
    if(!Array.isArray(list)||list.length>150)throw Error('A check profile must contain between 0 and 150 rules.');
    return list.map((r,i)=>{
      if(!r||typeof r.column!=='string'||!r.column||r.column.length>1000||!Object.hasOwn(kinds,r.kind)) throw Error('Invalid rule '+(i+1)+'.');
      let val=r.value==null?'':String(r.value);
      if(['min','max'].includes(r.kind)&&number(val)===null)throw Error('Invalid number in rule '+(i+1)+'.');
      if(r.kind==='allowed'&&(!val.trim()||val.length>5000))throw Error('Invalid allowed values in rule '+(i+1)+'.');
      return {id:'r'+i,column:r.column,kind:r.kind,value:val};
    });
  }
  function compare(before,after,options={}) {
    const checks=[], nA=before.data.length,nB=after.data.length;
    const abs=number(options.absolute)??0, pct=number(options.percent)??0, nullPct=number(options.nullPoints)??0;
    if(abs<0||pct<0||nullPct<0)throw Error('Tolerances must be zero or positive.');
    const fmt=n=>typeof n==='number'&&Number.isFinite(n)?Number(n.toPrecision(10)).toLocaleString('en-US',{maximumSignificantDigits:10}):String(n);
    const near=(a,b)=>Math.abs(b-a)<=Math.max(abs,Math.abs(a)*pct/100,Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b))*8);
    const add=(label,status,a,b,explain,details=null)=>checks.push({label,status,before:a,after:b,explain,details});
    add('Row count',nA===nB?'pass':'changed',nA,nB,'Exact number of data records; row order is irrelevant.');
    const removed=before.headers.filter(h=>!after.headers.includes(h)),added=after.headers.filter(h=>!before.headers.includes(h));
    add('Column set',removed.length||added.length?'changed':'pass',before.headers.length,after.headers.length,'Compares column names, independent of order.',{removed,added});
    const key=options.key;
    if(key){
      const a=before.headers.indexOf(key),b=after.headers.indexOf(key);
      if(a<0||b<0)add('Key: '+key,'review','Unavailable','Unavailable','Selected key must exist in both files.');
      else{
        const collect=(ds,c)=>{let map=new Map(),blanks=0,dupes=0;for(let r of ds.data){let v=r.values[c];if(missing(v)){blanks++;continue;}v=v.trim();map.set(v,(map.get(v)||0)+1);}for(const count of map.values())if(count>1)dupes+=count-1;return {map,blanks,dupes};};
        const A=collect(before,a),B=collect(after,b);
        add('Missing keys: '+key,A.blanks===0&&B.blanks===0?'pass':'changed',A.blanks,B.blanks,'A valid primary key should be populated in both files.');
        add('Repeated keys: '+key,A.dupes===0&&B.dupes===0?'pass':'changed',A.dupes,B.dupes,'Repeated nonblank keys beyond the first occurrence; uniqueness is required in both files.');
        const lost=[...A.map.keys()].filter(k=>!B.map.has(k)),gained=[...B.map.keys()].filter(k=>!A.map.has(k));let sameMultiplicity=[...A.map.entries()].every(([k,v])=>B.map.get(k)===v);
        add('Key population: '+key,lost.length||gained.length||!sameMultiplicity?'changed':'pass',A.map.size,B.map.size,'Distinct nonblank keys and their multiplicities must agree.',{lostCount:lost.length,gainedCount:gained.length,changedMultiplicity:!sameMultiplicity});
      }
    }
    const col=options.numeric;
    if(col){
      const a=before.headers.indexOf(col),b=after.headers.indexOf(col);
      if(a<0||b<0)add('Total: '+col,'review','Unavailable','Unavailable','Selected amount must exist in both files.');
      else {
        function aggregate(ds,ci,gi=-1){let total=0,invalid=0,blank=0,valid=0,groups=new Map();for(const row of ds.data){let v=row.values[ci];if(missing(v)){blank++;continue;}const n=number(v);if(n===null){invalid++;continue;}total+=n;valid++;if(gi>=0){let g=row.values[gi];let k=JSON.stringify([missing(g),g.trim()]);let old=groups.get(k)||{label:missing(g)?'(blank group)':g.trim(),sum:0,count:0};old.sum+=n;old.count++;groups.set(k,old);}}return {total,invalid,valid,blank,groups};}
        const ga=before.headers.indexOf(options.group),gb=after.headers.indexOf(options.group);
        const A=aggregate(before,a,ga),B=aggregate(after,b,gb);
        let qualified=!A.invalid&&!B.invalid&&A.valid>0&&B.valid>0&&Number.isFinite(A.total)&&Number.isFinite(B.total);
        add('Numeric total: '+col,!qualified?'review':near(A.total,B.total)?'pass':'changed',fmt(A.total),fmt(B.total),'Difference must be within max('+fmt(abs)+' absolute, '+fmt(pct)+'% of before). Invalid numeric cells block a pass.',{beforeValid:A.valid,afterValid:B.valid,beforeInvalid:A.invalid,afterInvalid:B.invalid,beforeBlank:A.blank,afterBlank:B.blank});
        if(options.group) {
          if(ga<0||gb<0)add('Totals by '+options.group,'review','Unavailable','Unavailable','Selected grouping column must exist in both files.');
          else{
            const keys=new Set([...A.groups.keys(),...B.groups.keys()]),changed=[];let matched=0;
            for(const k of keys){
              const va=A.groups.get(k),vb=B.groups.get(k),diff=va?.sum!==undefined&&vb?.sum!==undefined?vb.sum-va.sum:null;
              if(!va||!vb||!near(va.sum,vb.sum))changed.push({label:(va||vb).label,before:va?fmt(va.sum):'Absent',after:vb?fmt(vb.sum):'Absent',difference:diff===null?'—':fmt(diff)});
              else matched++;
            }
            add('Totals by '+options.group,!qualified?'review':changed.length?'changed':'pass',A.groups.size,B.groups.size,'All group totals use the same numeric tolerance. Missing and added groups are flagged.',{matchedGroups:matched,changedGroups:changed.length,localGroups:changed.slice(0,100)});
          }
        }
      }
    }
    for(const h of before.headers.filter(h=>after.headers.includes(h))) {
      const a=before.headers.indexOf(h),b=after.headers.indexOf(h);
      const x=nA?100*before.data.filter(r=>missing(r.values[a])).length/nA:0,y=nB?100*after.data.filter(r=>missing(r.values[b])).length/nB:0;
      add('Missing rate: '+h,(!nA||!nB)?'review':Math.abs(x-y)<=nullPct+1e-10?'pass':'changed',fmt(x)+'%',fmt(y)+'%','Percentage-point difference must be ≤ '+fmt(nullPct)+'.');
    }
    if(options.rules?.length){
      const aa=analyze(before,options.rules),bb=analyze(after,options.rules);
      for(const r of options.rules) {
        if(!before.headers.includes(r.column)||!after.headers.includes(r.column)){add('Rule: '+r.column+' · '+kinds[r.kind],'review','Unavailable','Unavailable','Rule requires a column in both files.');continue;}
        const a=aa.issues.find(i=>i.ruleId===r.id)?.rows.length||0,b=bb.issues.find(i=>i.ruleId===r.id)?.rows.length||0;
        add('Rule: '+r.column+' · '+kinds[r.kind],a===0&&b===0?'pass':'changed',a,b,'Rule must pass in both datasets. No rule values are included in reports.');
      }
    }
    return {checks,beforeRows:nA,afterRows:nB,pass:checks.filter(c=>c.status==='pass').length,changed:checks.filter(c=>c.status==='changed').length,review:checks.filter(c=>c.status==='review').length};
  }
  function privacy(ds, selection, threshold=5) {
    if(!Array.isArray(selection)||!selection.length)throw Error('Choose at least one quasi-identifier.');
    const cols=Array.from(new Set(selection)).map(h=>ds.headers.indexOf(h));
    if(cols.some(i=>i<0))throw Error('Choose columns that exist in the current file.');
    const k=Number(threshold);
    if(!Number.isSafeInteger(k)||k<2||k>100)throw Error('Choose a whole-number threshold from 2 to 100.');
    const groups=new Map();
    for(const r of ds.data){
      const values=cols.map(i=>text(r.values[i]).trim());
      const key=JSON.stringify(values);
      if(!groups.has(key))groups.set(key,{values,rows:[]});
      groups.get(key).rows.push(r.id);
    }
    const sorted=Array.from(groups.values()).sort((a,b)=>a.rows.length-b.rows.length);
    let uniqueRows=0,belowRows=0,belowGroups=0;
    const distribution=new Map();
    for(const group of sorted){
      const n=group.rows.length; if(n===1)uniqueRows++;
      if(n<k){belowRows+=n;belowGroups++;}
      const prior=distribution.get(n)||{size:n,groups:0,rows:0};prior.groups++;prior.rows+=n;distribution.set(n,prior);
    }
    return {columns:cols.map(i=>ds.headers[i]),threshold:k,rows:ds.data.length,groups:sorted.length,uniqueRows,belowRows,belowGroups,distribution:[...distribution.values()],localGroups:sorted};
  }
  function report(analysis,comparison,risk){
    const r={title:'Clean Room · Synthetic data quality report',version:1,generatedAt:new Date().toISOString(),privacy:'Fictional sample data only. No raw rows, sample values, source filenames or user-entered check values included.'};
    if(analysis)r.inspection={rows:analysis.ds.data.length,columns:analysis.ds.headers.length,flaggedRows:analysis.affected.size,issueTypes:analysis.issues.length,checks:analysis.checkedRules,skippedChecks:analysis.skippedRules,fields:analysis.columns.map(c=>({column:c.header,inferredType:c.type,missing:c.blank,distinct:c.distinct,flaggedRows:c.affected})),findings:analysis.issues.map(i=>({category:i.kind,column:i.col===null?null:analysis.ds.headers[i.col],flaggedRows:i.rows.length,severity:i.severity,title:i.kind==='rule'?'User-defined check failed':i.title}))};
    if(comparison)r.invariant={beforeRows:comparison.beforeRows,afterRows:comparison.afterRows,pass:comparison.pass,changed:comparison.changed,review:comparison.review,checks:comparison.checks.map(({label,status,before,after,explain})=>({label,status,before,after,explain}))};
    if(risk)r.invisibleName={selectedColumns:risk.columns,threshold:risk.threshold,rows:risk.rows,groupCount:risk.groups,uniqueRows:risk.uniqueRows,rowsBelowThreshold:risk.belowRows,groupsBelowThreshold:risk.belowGroups,distribution:risk.distribution,limitation:"Only observed equivalence classes for selected fields. Not proof of anonymity or compliance."};
    return r;
  }
  return {privacy,analyze,compare,report,validateRules,ruleLabel,kinds,number,date};
});
