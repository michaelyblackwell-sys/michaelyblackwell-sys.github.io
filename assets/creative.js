'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const layoutLabels={opening:'A wide first panel establishes the setting.',reveal:'A wide final panel gives the reveal more weight.',balanced:'Equal-width panels give each beat similar space.'};
  const comic=$('comic-preview');
  const layoutBtns=[...document.querySelectorAll('button[data-layout]')];
  layoutBtns.forEach(b=>b.addEventListener('click',()=>{
    comic.dataset.layout=b.dataset.layout;
    layoutBtns.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    $('comic-status').textContent=layoutLabels[b.dataset.layout];
  }));
  let rotated=false;
  const x=$('fit-x'),y=$('fit-y');
  function redrawFit(){
    const w=rotated?3:6,h=rotated?6:3;
    x.max=String(12-w);y.max=String(10-h);
    x.value=String(Math.min(Number(x.value),Number(x.max)));y.value=String(Math.min(Number(y.value),Number(y.max)));
    const px=Number(x.value),py=Number(y.value);
    $('fit-x-value').textContent=px+' ft';$('fit-y-value').textContent=py+' ft';
    $('sofa').setAttribute('transform','translate('+(30+px*20)+' '+(12+py*20)+')');
    $('sofa-body').setAttribute('width',w*20);$('sofa-body').setAttribute('height',h*20);
    $('sofa-back').setAttribute('width',w*20-10);
    $('sofa-text').setAttribute('x',w*10);$('sofa-text').setAttribute('y',h*10+6);
    const blocked=px+w>9&&px<12&&py+h>7&&py<10;
    $('sofa-body').setAttribute('fill',blocked?'#e8b1a9':'#b9ded9');
    $('sofa-body').setAttribute('stroke',blocked?'#953e38':'#25524e');
    $('fit-status').textContent=blocked?'Doorway blocked. Move or rotate the sofa.':'Doorway clear.';
    $('fit-rotate').setAttribute('aria-pressed',String(rotated));
  }
  [x,y].forEach(el=>el.addEventListener('input',redrawFit));
  $('fit-rotate').addEventListener('click',()=>{rotated=!rotated;redrawFit()});
  $('fit-reset').addEventListener('click',()=>{rotated=false;x.value='1';y.value='1';redrawFit()});
  redrawFit();
  let stand=true,perched=false;
  const standX=$('stand-x');
  function redrawDesktop(){
    const sx=Number(standX.value);
    $('stand-group').setAttribute('transform','translate('+sx+' 0)');
    $('stand-wood').setAttribute('visibility',stand?'visible':'hidden');
    $('plant-group').setAttribute('transform',stand?'translate(18 0)':'translate(0 72)');
    $('desktop-cat').setAttribute('transform',perched&&stand?'translate('+(sx-25)+' 89)':'translate(60 162)');
    $('stand-x-value').textContent=sx<140?'Left':sx>200?'Right':'Middle';
    $('stand-toggle').textContent=stand?'Stand present':'Stand removed';
    $('stand-toggle').setAttribute('aria-pressed',String(stand));
    $('cat-hop').disabled=!stand;
    $('cat-hop').textContent=perched?'Return to desktop':'Perch on stand';
    $('desktop-status').textContent=perched&&stand?'Cat is perched on the stand. Move it to see the perch follow.':stand?'Cat is on the desktop. The stand is available.':'Cat is on the desktop. No perch is available.';
  }
  standX.addEventListener('input',redrawDesktop);$('cat-hop').addEventListener('click',()=>{if(stand){perched=!perched;redrawDesktop()}});
  $('stand-toggle').addEventListener('click',()=>{stand=!stand;if(!stand)perched=false;redrawDesktop()});redrawDesktop();
  document.querySelectorAll('[data-rule]').forEach(b=>b.addEventListener('click',()=>{$('glitch-status').textContent=b.dataset.rule==='yes'?'Correct: every answer begins with B.':'Try again: the answers do not all end with S. Look at their beginning.'}));
  const wager=$('heist-wager'),answers=[...document.querySelectorAll('[data-answer]')];
  let score=10,used=false,answered=false,lastWrong=false,lockedWager=0;
  function refreshHeist(message){
    $('heist-wager-value').textContent=wager.value+' points';
    wager.disabled=answered||used;
    answers.forEach(a=>a.disabled=answered);
    $('heist-rewind').disabled=used||!answered||!lastWrong;
    $('heist-status').textContent='Score: '+score+' points. '+message;
  }
  wager.addEventListener('input',()=>refreshHeist('One rewind available.'));
  answers.forEach(a=>a.addEventListener('click',()=>{
    if(answered)return;
    if(!used)lockedWager=Number(wager.value);
    lastWrong=a.dataset.answer==='wrong';answered=true;
    score=10+(lastWrong?-(used?2:1)*lockedWager:lockedWager);
    refreshHeist(lastWrong?(used?'Wrong again. The penalty doubles.':'Wrong. You may rewind once.'):'Correct! Mercury has the shortest orbital period.');
  }));
  $('heist-rewind').addEventListener('click',()=>{if(!used&&answered&&lastWrong){used=true;answered=false;score=10;refreshHeist('Rewound. Try again; a second miss costs double.')}});
  $('heist-reset').addEventListener('click',()=>{score=10;used=false;answered=false;lastWrong=false;lockedWager=0;wager.value='3';refreshHeist('One rewind available.')});
  refreshHeist('One rewind available.');
})();