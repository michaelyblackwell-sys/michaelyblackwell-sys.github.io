/* Real-data workbench: local, deterministic, bounded. No network or writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.QueueModels=api;})(typeof globalThis==='object'?globalThis:this,function(){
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
 function pushRow(){pushField();if(data.length>LIMITS.rows)fail('CSV row limit exceeded.');data.push(row);row=[];}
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
function daily(data){
 const rows=arrayRows(data,'Daily workload'),seen=new Set();
 const result=rows.map((r,i)=>{if(!plain(r))fail('Daily row '+(i+1)+' is not an object.');const d=dateOnly(r.date??r.day);if(!d)fail('Daily row '+(i+1)+' has invalid date.');if(seen.has(d.date))fail('Duplicate daily date: '+d.date+'.');seen.add(d.date);
  return {date:d.date,time:d.time,arrivals:count(r.arrivals??r.created,'Arrivals '+d.date),closed:r.closed===undefined||r.closed===null||r.closed===''?null:count(r.closed,'Closures '+d.date)};});
 result.sort((a,b)=>a.time-b.time);for(let i=1;i<result.length;i++){if(result[i].time-result[i-1].time!==86400000)fail('Missing calendar dates between '+result[i-1].date+' and '+result[i].date+'. Fill explicitly; zeros are not assumed.');}
 return result;
}
function queueModel(rows,{agents,handle,minutes=360,opening=0,multiplier=1,threshold=1}){
 agents=intRange(agents,1,1000,'Agents');handle=intRange(handle,1,480,'Handling minutes');minutes=intRange(minutes,60,720,'Productive minutes');opening=intRange(opening,0,10000000,'Opening backlog');multiplier=realRange(multiplier,0.1,10,'Demand multiplier');threshold=realRange(threshold,0,30,'Backlog threshold');
 const capacity=Math.floor(agents*minutes/handle);if(capacity<1)fail('Modeled daily capacity is zero. Increase productive time or staffing.');
 let backlog=opening,peak=0,createdTotal=0,closedTotal=0,observedClosed=0,closedKnown=0;
 const days=rows.map(r=>{const starting=backlog,arrivals=Math.round(r.arrivals*multiplier),closed=Math.min(capacity,starting+arrivals);backlog=starting+arrivals-closed;peak=Math.max(peak,backlog);createdTotal+=arrivals;closedTotal+=closed;if(r.closed!==null){observedClosed+=r.closed;closedKnown++;}return {date:r.date,observedArrivals:r.arrivals,observedClosures:r.closed,opening:starting,arrivals,modeledClosed:closed,backlog};});
 return {capacity,peak,ending:backlog,wait:peak/capacity,go:peak/capacity<=threshold&&backlog===0,createdTotal,closedTotal,observedClosed:closedKnown?observedClosed:null,closedKnown,days,assumptions:{agents,handle,minutes,opening,multiplier,threshold}};
}
function recommend(rows,input){let lo=1,hi=1000,res=null;while(lo<=hi){const m=Math.floor((lo+hi)/2);let pass=false;try{pass=queueModel(rows,{...input,agents:m}).go;}catch(e){if(!String(e.message).includes('capacity is zero'))throw e;}if(pass){res=m;hi=m-1;}else lo=m+1;}return res;}
return {LIMITS,parseCSV,parseText,dateOnly,daily,queueModel,recommend};
});
