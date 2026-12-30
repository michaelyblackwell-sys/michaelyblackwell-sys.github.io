/* Real-data workbench: local, deterministic, bounded. No network or writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RealModels=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const LIMITS={bytes:20*1024*1024,rows:50000,edges:150000,field:100000,id:2048};
const fail=m=>{throw new Error(m);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function str(value,label,max=LIMITS.field,{empty=true}={}){
 if(value===undefined||value===null){if(empty)return '';fail(label+' is required.');}
 if(typeof value!=='string'&&typeof value!=='number')fail(label+' must be a text or number value.');
 const s=String(value);if(s.includes('\0')||s.length>max)fail(label+' exceeds the field limit or contains a NUL character.');
 if(!empty&&!s.trim())fail(label+' is required.');return s;
}
function id(value,label){return str(value,label,LIMITS.id,{empty:false}).trim();}
function count(n,label){if(typeof n==='string'&&!/^\d+$/.test(n.trim()))fail(label+' must be a nonnegative whole number.');if(typeof n!=='string'&&typeof n!=='number')fail(label+' must be a nonnegative whole number.');const x=Number(n);if(!Number.isSafeInteger(x)||x<0||x>10000000)fail(label+' must be between 0 and 10,000,000.');return x;}
function intRange(n,min,max,label){if(n===''||n===null||typeof n==='boolean')fail(label+' is required.');const x=Number(n);if(!Number.isInteger(x)||x<min||x>max)fail(label+' must be a whole number between '+min+' and '+max+'.');return x;}
function realRange(n,min,max,label){if(n===''||n===null||typeof n==='boolean')fail(label+' is required.');const x=Number(n);if(!Number.isFinite(x)||x<min||x>max)fail(label+' must be between '+min+' and '+max+'.');return x;}
function arrayRows(data,label){const rows=Array.isArray(data)?data:data?.rows;if(!Array.isArray(rows))fail(label+' must be a JSON array or object with rows.');if(rows.length>LIMITS.rows)fail(label+' exceeds '+LIMITS.rows.toLocaleString()+' rows.');if(!rows.length)fail(label+' is empty.');return rows;}
function dateOnly(value){if(typeof value!=='string')return null;const match=/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(value);if(!match||match[4]!==undefined&&(+match[4]>23||+match[5]>59||+match[6]>59))return null;const y=+match[1],m=+match[2],d=+match[3];if(y<1900||y>2200)return null;const dt=new Date(Date.UTC(y,m-1,d));if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return null;return {date:match[1]+'-'+match[2]+'-'+match[3],time:dt.getTime()};}
function parseCSV(text){
 if(typeof text!=='string')fail('CSV text required.');if(text.charCodeAt(0)===0xfeff)text=text.slice(1);
 if(text.includes('\0'))fail('CSV contains a NUL character.');
 const data=[];let row=[],field='',inQuote=false,quoted=false,afterQuote=false,line=1;
 function pushField(){if(field.length>LIMITS.field)fail('CSV field limit exceeded near line '+line+'.');if(row.length>=200)fail('CSV supports no more than 200 columns.');row.push(field);field='';quoted=false;afterQuote=false;}
 function pushRow(){pushField();if(data.length>=251){const e=new Error('Demo import limit exceeded: 250 cases. No data was imported.');e.code='DEMO_LIMIT';throw e;}data.push(row);row=[];}
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(inQuote){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{inQuote=false;afterQuote=true;}}else{field+=c;if(c==='\n')line++;}continue;}
  if(afterQuote&&c!==','&&c!=='\n'&&c!=='\r')fail('Unexpected character after closed CSV quote at line '+line+'.');
  if(c==='"'){if(field||quoted)fail('Unexpected CSV quote at line '+line+'.');inQuote=true;quoted=true;continue;}
  if(c===','){pushField();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();line++;continue;}
  field+=c;
 }
 if(inQuote)fail('Unterminated CSV quoted field.');
 if(field||row.length||quoted||afterQuote)pushRow();
 if(data.length<2)fail('CSV needs a header and at least one row.');
 const headers=data.shift().map(x=>x.trim());const seen=new Set();
 for(const h of headers){if(!h||seen.has(h))fail('CSV has an empty or duplicate header.');seen.add(h);}
 return data.map((r,i)=>{if(r.length!==headers.length)fail('CSV row '+(i+2)+' has '+r.length+' fields; expected '+headers.length+'.');const o=Object.create(null);headers.forEach((h,j)=>o[h]=r[j]);return o;});
}
function parseText(text,filename){
 if(typeof text!=='string')fail('Text file required.');if(text.length>LIMITS.bytes)fail('File exceeds 20 MB text limit.');if(filename.toLowerCase().endsWith('.csv'))return parseCSV(text);
 try{return JSON.parse(text.replace(/^\uFEFF/,''));}catch(e){fail('Invalid JSON: '+e.message.slice(0,140));}
}
function cases(data){
 const rows=arrayRows(data,'Cases'),ids=new Set();return rows.map((r,i)=>{
  if(!plain(r))fail('Case row '+(i+1)+' is not an object.');
  const key=id(r.id??r.unique_key,'Case ID at row '+(i+1));if(ids.has(key))fail('Duplicate case ID: '+key.slice(0,120)+'. Nothing was previewed.');ids.add(key);
  if(!own(r,'status'))fail('Case '+key+' is missing status.');if(!own(r,'created_date')&&!own(r,'createdDate')&&!own(r,'created'))fail('Case '+key+' is missing created date.');
  return {id:key,agency:str(r.agency,'Agency',200),category:str(r.category??r.complaint_type,'Category',1000),status:str(r.status,'Status',200),created:str(r.created_date??r.createdDate??r.created,'Created date',100),closed:str(r.closed_date??r.closedDate??r.closed,'Closed date',100),currentTag:r.currentTag===undefined||r.currentTag===null||r.currentTag===''?null:str(r.currentTag,'Current tag',100)};
 });
}
function dryModel(rows,{target,asOf,minAge,category=''}){
 target=str(target,'Hypothetical target tag',100,{empty:false}).trim();const date=dateOnly(asOf);if(!date)fail('Choose a valid date for the snapshot.');minAge=intRange(minAge,0,36500,'Minimum calendar age');
 const active=new Set(['open','assigned','pending','in progress','started','in review','in process']),closed=new Set(['closed','cancelled','canceled','resolved','completed','duplicate','rejected','on hold','hold']);
 const counts={eligible:0,blocked:0,unchanged:0,excluded:0};const result=[],rollback=[];
 for(const row of rows){const d=dateOnly(row.created),state=row.status.trim().toLowerCase(),age=d?Math.floor((date.time-d.time)/86400000):null;let status,reason;
  if(category&&normalize(row.category).toLowerCase()!==normalize(category).toLowerCase()){status='excluded';reason='Outside selected category.';}
  else if(!d||age<0){status='blocked';reason='Invalid or future created date.';}
  else if(row.closed&&active.has(state)){status='blocked';reason='Active status has a closure timestamp; reconcile source state first.';}
  else if(closed.has(state)||row.closed){status='blocked';reason='Closed, held, or closure already recorded.';}
  else if(!active.has(state)){status='blocked';reason='Unmapped source status; manual review required.';}
  else if(age<minAge){status='blocked';reason='Below minimum calendar age.';}
  else if(row.currentTag===target){status='unchanged';reason='Already at hypothetical target.';}
  else{status='eligible';reason='Checks passed.';}
  const r={...row,age,statusClass:status,reason,proposedTag:status==='eligible'?target:row.currentTag};result.push(r);counts[status]++;
  if(status==='eligible')rollback.push({id:row.id,field:'triageTag',expectedCurrent:target,restore:row.currentTag});
 }
 return {rows:result,counts,rollback,assumptions:{target,asOf:date.date,minAge,category}};
}
return {LIMITS,parseCSV,parseText,dateOnly,cases,dryModel};
});
