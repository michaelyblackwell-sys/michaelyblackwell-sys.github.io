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
 function pushRow(){pushField();if(data.length>=251){const e=new Error('Demo import limit exceeded: 250 requirements per source. No data was imported.');e.code='DEMO_LIMIT';throw e;}data.push(row);row=[];}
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
function oscalRows(data){
 if(!plain(data.catalog))return null;const catalog=data.catalog,rows=[],stack=[{value:catalog,family:'',depth:0}];
 function statements(parts){const output=[],todo=(Array.isArray(parts)?parts:[]).filter(p=>p?.name==='statement').reverse().map(p=>({p,n:0}));let checked=0;while(todo.length){const {p,n}=todo.pop();if(++checked>LIMITS.rows||n>80)fail('OSCAL statement nesting exceeds supported limits.');if(!plain(p))continue;const label=Array.isArray(p.props)?p.props.find(q=>q?.name==='label')?.value:'';if(p.prose!==undefined&&p.prose!=='')output.push('  '.repeat(n)+(label?String(label)+' ':'')+str(p.prose,'OSCAL prose'));if(Array.isArray(p.parts))for(let i=p.parts.length-1;i>=0;i--)todo.push({p:p.parts[i],n:n+1});}return output.join('\n');}
 while(stack.length){const {value,family,depth}=stack.pop();if(depth>80)fail('OSCAL catalog nesting exceeds supported limits.');if(!plain(value))fail('Invalid OSCAL group/control.');const controls=Array.isArray(value.controls)?value.controls:[],groups=Array.isArray(value.groups)?value.groups:[];
  for(let i=controls.length-1;i>=0;i--){const c=controls[i];if(!plain(c))fail('Invalid OSCAL control.');rows.push({id:c.id,title:c.title,text:statements(c.parts),status:Array.isArray(c.props)?c.props.find(p=>p?.name==='status')?.value||'active':'active',family,paramCount:Array.isArray(c.params)?c.params.length:0});if(rows.length>LIMITS.rows)fail('OSCAL controls exceed supported row limit.');stack.push({value:c,family,depth:depth+1});}
  for(let i=groups.length-1;i>=0;i--)stack.push({value:groups[i],family:str(groups[i]?.title,'Group title',500)||family,depth:depth+1});
 }
 return rows;
}
function requirements(data){
 const rows=oscalRows(data)||arrayRows(data,'Requirements');if(!rows.length)fail('No requirements found.');
 const map=new Map();for(let i=0;i<rows.length;i++){const r=rows[i];if(!plain(r))fail('Requirement row '+(i+1)+' is not an object.');const key=id(r.id??r.requirement_id,'Requirement ID at row '+(i+1));if(map.has(key))fail('Duplicate requirement ID: '+key.slice(0,120)+'. No matching was attempted.');
  const text=str(r.text??r.statement??r.requirement,'Requirement text '+key);const status=str(r.status,'Requirement status',100)||'active';
  if(!text.trim()&&status.toLowerCase()!=='withdrawn'&&status.toLowerCase()!=='retired')fail('Requirement '+key+' has no statement or withdrawn/retired status.');
  map.set(key,{id:key,title:str(r.title??r.name??key,'Title',1000),text,status,family:str(r.family,'Family',500),paramCount:r.paramCount===undefined?null:count(r.paramCount,'Parameter count')});
 }
 return map;
}
const normalize=s=>String(s).replace(/\s+/g,' ').trim();
function compare(a,b){
 const items=[],ids=new Set([...a.keys(),...b.keys()]);const stats={added:0,removed:0,changed:0,unchanged:0};
 for(const key of ids){const old=a.get(key),next=b.get(key);let kind;
  if(!old)kind='added';else if(!next)kind='removed';else kind=normalize(old.text)!==normalize(next.text)||normalize(old.title)!==normalize(next.title)||normalize(old.status).toLowerCase()!==normalize(next.status).toLowerCase()||old.paramCount!==next.paramCount?'changed':'unchanged';
  const item={id:key,old:old||null,next:next||null,title:next?.title||old.title,kind};stats[kind]++;items.push(item);
 }
 items.sort((a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}));return {items,stats};
}
return {LIMITS,parseCSV,parseText,dateOnly,requirements,compare};
});
