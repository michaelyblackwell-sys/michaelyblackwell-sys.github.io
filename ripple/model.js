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
 function pushRow(){pushField();if(data.length>=751){const e=new Error('Demo import limit exceeded: 750 declared relationships. No data was imported.');e.code='DEMO_LIMIT';throw e;}data.push(row);row=[];}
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
const ROOT='@project-root';
function nodeKey(p){return p===''?ROOT:p;}
function lockGraph(lock){
 if(!plain(lock)||!plain(lock.packages)||![2,3].includes(lock.lockfileVersion))fail('Use a package-lock.json with a v2 or v3 packages map.');
 const entries=Object.entries(lock.packages);if(entries.length>LIMITS.rows||!entries.length)fail('Package map exceeds the supported node limit or is empty.');
 if(!own(lock.packages,''))fail('Package lock must include a root package entry.');
 const packageMap=new Map(),nodes=[],edgeMap=new Map(),warnings=[];
 for(const [p,row]of entries){if(!plain(row)||p.length>LIMITS.id||p.includes('\\')||p.startsWith('/')||p.split('/').some(x=>x==='..'||x==='.')||p===ROOT)fail('Invalid package location in lockfile.');
  const last=p.split(/(?:^|\/)node_modules\//).at(-1)||p;
  const name=str(row.name??(p?last:lock.name||'Project root'),'Package name',1000),version=str(row.version,'Package version',200);
  const n={id:nodeKey(p),name,version,path:p||'(root)',linked:!!row.link,dev:!!row.dev,optional:!!row.optional};packageMap.set(p,{row,n});nodes.push(n);
 }
 function edge(from,to,type,dependency){const key=JSON.stringify([from,to,type]);if(!edgeMap.has(key)){if(edgeMap.size>=LIMITS.edges)fail('Graph exceeds supported edge limit.');edgeMap.set(key,{from,to,type,dependency});}}
 function warning(p,dep,reason){if(warnings.length<5000)warnings.push({consumer:nodeKey(p),dependency:dep,reason});}
 let missing=0;
 function resolve(p,name){let pos=p;while(true){if(pos.split('/').at(-1)!=='node_modules'){const candidate=(pos?pos+'/':'')+'node_modules/'+name;if(packageMap.has(candidate))return candidate;}if(!pos)return null;const idx=pos.lastIndexOf('/');pos=idx<0?'':pos.slice(0,idx);}}
 for(const [p,{row}]of packageMap){
  if(row.link){const dest=row.resolved;if(typeof dest==='string'&&packageMap.has(dest))edge(nodeKey(dest),nodeKey(p),'link','Workspace link');else{missing++;warning(p,String(dest??''),'Unresolved link target.');}}
  for(const [field,type]of [['dependencies','runtime'],['optionalDependencies','optional'],['peerDependencies','peer'],['devDependencies','development']]){
   if(row[field]===undefined)continue;if(!plain(row[field]))fail('Invalid '+field+' for '+(p||'root')+'.');
   for(const dep of Object.keys(row[field])){
    if(!/^(?:@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+$/.test(dep)||dep==='.'||dep==='..')fail('Invalid declared package name.');
    if(type==='runtime'&&plain(row.optionalDependencies)&&own(row.optionalDependencies,dep))continue;
    const found=resolve(p,dep);
    if(found===null){missing++;warning(p,dep,'No resolved package location in lock snapshot ('+type+').');continue;}
    edge(nodeKey(found),nodeKey(p),type,dep);
   }
  }
 }
 return {nodes,edges:[...edgeMap.values()],warnings,missing,format:'npm package-lock v'+lock.lockfileVersion};
}
function edgeGraph(data){
 const rows=arrayRows(data,'Dependency edges'),nodes=new Map(),edges=[],seen=new Set();
 for(let i=0;i<rows.length;i++){const r=rows[i];if(!plain(r))fail('Edge row '+(i+1)+' must be an object.');const from=id(r.from??r.source,'Edge source '+(i+1)),to=id(r.to??r.target,'Edge target '+(i+1)),type=str(r.type,'Relationship type',80)||'dependency';
  for(const key of [from,to])if(!nodes.has(key)){if(nodes.size>=LIMITS.rows)fail('Graph exceeds supported node limit.');nodes.set(key,{id:key,name:key,version:'',path:key});}
  const key=JSON.stringify([from,to,type]);if(!seen.has(key)){seen.add(key);edges.push({from,to,type,dependency:str(r.label??r.reason,'Relationship label',500)});}
 }
 return {nodes:[...nodes.values()],edges,warnings:[],missing:0,format:'Declared dependency edges'};
}
function graph(data){return plain(data)&&plain(data.lock)?lockGraph(data.lock):plain(data)&&plain(data.packages)?lockGraph(data):edgeGraph(data);}
function impact(g,start,types=null){
 const nodes=new Map(g.nodes.map(n=>[n.id,n]));if(!nodes.has(start))fail('Choose a node in the loaded graph.');
 const allowed=types?new Set(types):null,adj=new Map();
 for(const e of g.edges){if(allowed&&!allowed.has(e.type))continue;if(!adj.has(e.from))adj.set(e.from,[]);adj.get(e.from).push(e);}
 const distances=new Map([[start,0]]),prev=new Map(),queue=[start];let scan=0;
 for(let i=0;i<queue.length;i++){const from=queue[i];for(const edge of adj.get(from)||[]){scan++;if(distances.has(edge.to))continue;distances.set(edge.to,distances.get(from)+1);prev.set(edge.to,{id:from,type:edge.type});queue.push(edge.to);}}
 const rows=queue.slice(1).map(key=>({id:key,...nodes.get(key),distance:distances.get(key),previous:prev.get(key).id,relationship:prev.get(key).type}));
 return {start,rows,distances,prev,scannedEdges:scan,direct:rows.filter(r=>r.distance===1).length,indirect:rows.filter(r=>r.distance>1).length};
}
function pathTo(result,key,limit=100){
 if(!result.distances.has(key))return null;const path=[];let at=key;const total=result.distances.get(key)+1;
 while(at!==undefined&&path.length<limit){path.push(at);at=result.prev.get(at)?.id;}
 return {nodes:path.reverse(),truncated:total>limit,total};
}
return {LIMITS,parseCSV,parseText,dateOnly,graph,impact,pathTo};
});
