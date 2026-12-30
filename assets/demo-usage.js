/* Privacy-minimal portfolio analytics: fixed tool + event only. No imported data. */
(()=>{
  'use strict';
  const origin='https://michaelyblackwell-sys.github.io',endpoint='https://portfolio-demo-counter.michaelyblackwell.workers.dev/count';
  const toolByView=Object.freeze({same:'same-page',dry:'dry-run',ripple:'ripple'});
  const tool=toolByView[document.body.dataset.view];
  const events=new Set(['view','import','near_cap_import','export','sample_export','cap_hit']);
  const toggle=document.getElementById('anonymousUsageOptOut');
  let localOptOut=false;
  try{localOptOut=localStorage.getItem('portfolio-anonymous-usage-opt-out')==='1';}catch{}
  const privacySignal=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
  const disabled=()=>localOptOut||privacySignal();
  if(toggle){toggle.checked=disabled();if(privacySignal()){toggle.disabled=true;toggle.title='Your browser privacy preference is respected.';}
    toggle.addEventListener('change',()=>{localOptOut=toggle.checked;try{localStorage.setItem('portfolio-anonymous-usage-opt-out',localOptOut?'1':'0');}catch{};});
  }
  window.recordDemoUsage=function(event){
    if(disabled()||location.origin!==origin||!tool||!location.pathname.startsWith('/'+tool+'/')||!events.has(event))return;
    // Fixed labels, no user identifiers, cookies, referrer, input sizes or file data. Fail open for functionality.
    try{fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true,headers:{'Content-Type':'text/plain'},body:tool+'|'+event}).catch(()=>{});}catch{}
  };
  window.recordDemoUsage('view');
})();
