// All sizes are inches. This is sample data: the furniture and both apartments are made up. Put your own in here.
// size: 'found' = a maker's or shop's own number, 'part' = some of it is an estimate, 'guess' = estimate.
// must: 1 = shown when the list is set to must-haves. on: 'floor' | 'wall' (z = height of its lower edge) | 'table' (Life Size only).
var PIECES = [
  {id:'sofa', s:'Sofa', name:'Angled sofa', w:110.3, d:59.7, h:30, kind:'sofa', color:'red', on:'floor', must:1, room:'living', size:'found', flip:1,
   poly:[[0,0],[72,0],[110.3,32.1],[87.2,59.7],[58.9,36],[0,36]], part:[36,36,30], src:'Sample size', note:'It comes in two modules, so each one goes through a door by itself.'},
  {id:'bed', s:'Bed', name:'Queen bed', w:62, d:82, h:14, kind:'bed', color:'yellow', on:'floor', must:1, room:'bed', size:'found', part:[8,12,82], src:'Sample size', note:'The frame comes apart. The mattress bends.'},
  {id:'projector', s:'Projector', name:'Projector on a stand', w:20, d:12, h:18, kind:'box', color:'ink', on:'floor', must:1, room:'living', size:'found', src:'Sample size', note:'Needs a clear wall in front of it.'},
  {id:'fridge', s:'Fridge', name:'Mini fridge', w:19, d:20, h:33, kind:'fridge', color:'red', on:'floor', must:1, room:'living', size:'guess', src:'A guess from similar ones'},
  {id:'bookcase', s:'Books', name:'Low bookcase', w:32, d:12, h:42, kind:'shelf', color:'red', on:'floor', must:1, room:'any', size:'found', src:'Sample size'},
  {id:'floorlamp', name:'Floor lamp', w:15, d:15, h:60, kind:'lamp', color:'teal', on:'floor', must:1, room:'living', round:1, size:'found', src:'Sample size', note:'Measured across the shade.'},
  {id:'nightstand', name:'Nightstand', w:16, d:14, h:24, kind:'shelf', color:'yellow', on:'floor', must:1, room:'bed', size:'found', src:'Sample size'},
  {id:'futon', s:'Futon', name:'Guest futon', w:39, d:75, h:6, kind:'bed', color:'teal', on:'floor', must:1, room:'loft', size:'part', opts:[['Twin',39,75],['Full',54,75],['Queen',60,80]], src:'Usual mattress sizes', note:'Thickness is an estimate.'},
  {id:'desk', s:'Desk', name:'Desk', w:48, d:24, h:29, kind:'shelf', color:'brown', on:'floor', room:'any', size:'found', src:'Sample size'},
  {id:'polelamp', name:'Floor-to-ceiling lamp', w:12, d:12, h:96, kind:'lamp', color:'yellow', on:'floor', room:'living', round:1, cmin:96, cmax:108, size:'part', part:[12,12,60], src:'Sample size', note:'It only works under a ceiling of 96 to 108 in. Width is an estimate.'},
  {id:'print', name:'Framed print', w:24, d:1.5, h:36, kind:'box', color:'ink', on:'wall', z:48, room:'living', size:'found', src:'Sample size'},
  {id:'hooks', name:'Coat hooks', w:20, d:5, h:12, kind:'hooks', color:'teal', on:'wall', z:60, room:'any', size:'found', src:'Sample size'},
  {id:'speaker', name:'Small speaker', w:4, d:4, h:3.5, kind:'ball', color:'teal', on:'table', must:1, round:1, size:'found', src:'Sample size'},
  {id:'kettle', name:'Kettle', w:9, d:6.5, h:10, kind:'jug', color:'red', on:'table', must:1, size:'found', src:'Sample size'},
  {id:'radio', name:'Pocket radio', w:3, d:.8, h:2.8, kind:'screen', color:'yellow', on:'table', size:'found', src:'Sample size'}
];

// Openings: t door|slide|window|gap, x,y = middle, len, dir h|v, swing -1 up or left, 1 down or right, 0 none,
// hinge -1 left or top end, 1 the other end. Blocks: x,y,w,h and k fixed|closet|stairs|void|out|low.
function door(x,y,len,dir,swing,hinge,more){return Object.assign({t:'door',x:x,y:y,len:len,dir:dir,swing:swing,hinge:hinge},more)}
function op(t,x,y,len,dir,more){return Object.assign({t:t,x:x,y:y,len:len,dir:dir},more)}
function blk(k,label,x,y,w,h,more){return Object.assign({k:k,label:label,x:x,y:y,w:w,h:h},more)}

var PLACES = [
 {id:'loft', name:'Sample loft', sub:'Made-up one-bedroom loft', real:1,
  src:'A made-up plan, for trying the page out.',
  floors:[
   {name:'Main floor', ceil:102, rooms:[
     {name:'Living and kitchen', kind:'living', p:[[0,0],[168,0],[168,276],[0,276]]},
     {name:'Bedroom', kind:'bed', p:[[173,0],[311,0],[311,144],[173,144]]}],
    opens:[op('window',96,-2,84,'h',{sill:30}),op('window',242,-2,60,'h',{sill:30}),door(170.5,122,32,'v',1,1,{name:'Bedroom door'}),door(66,278,36,'h',-1,-1,{name:'Front door',entry:1}),door(170.5,250,30,'v',1,1,{name:'Bathroom door'}),op('slide',276,146.5,60,'h',{name:'Closet'})],
    blocks:[blk('fixed','Counter',143,142,25,88),blk('stairs','Stairs',0,146,36,100,{foot:'s',stairw:34}),blk('closet','Closet',236,149,75,28),blk('closet','Bath',173,182,138,94)]},
   {name:'Loft', ceil:90, rooms:[{name:'Loft', kind:'loft', p:[[0,0],[168,0],[168,112],[0,112]]}],
    opens:[],
    blocks:[blk('stairs','Stairs',0,114,36,100,{foot:'n',stairw:34}),blk('void','Open to below',41,116,127,120)]}],
  layout:[{id:'sofa',f:0,x:138,y:60,rot:90,flip:0},
    {id:'bed',f:0,rot:0,flip:0,x:205,y:42},
    {id:'futon',w:39,d:75,f:1,rot:0,flip:0,x:20.5,y:38.5},
    {id:'bookcase',f:0,rot:0,flip:0,x:17,y:7},
    {id:'fridge',f:0,rot:180,flip:0,x:10.5,y:265},
    {id:'projector',f:0,rot:270,flip:0,x:7,y:25},
    {id:'floorlamp',f:0,rot:180,flip:0,x:144.5,y:267.5},
    {id:'nightstand',f:0,rot:0,flip:0,x:302,y:8}]},
 {id:'flat', name:'Sample flat', sub:'Made-up one-bedroom', real:1,
  src:'A made-up plan, for trying the page out.',
  floors:[
   {name:'Main floor', ceil:null, rooms:[
     {name:'Living and kitchen', kind:'living', p:[[0,0],[150,0],[150,252],[0,252]]},
     {name:'Bedroom', kind:'bed', p:[[155,0],[281,0],[281,132],[155,132]]}],
    opens:[op('slide',84,-2,72,'h',{name:'Balcony door'}),op('window',222,-2,60,'h',{sill:30}),door(152.5,110,32,'v',1,1,{name:'Bedroom door'}),door(118,254,36,'h',-1,1,{name:'Front door',entry:1}),door(152.5,180,30,'v',1,1,{name:'Bathroom door'})],
    blocks:[blk('fixed','Counter',0,140,25,112),blk('closet','Bath',155,137,70,115),blk('closet','Closet',230,137,51,115),blk('out','Balcony',10,-56,130,50)]}],
  layout:[{id:'sofa',f:0,rot:270,flip:0,x:30.75,y:57.75},
    {id:'bed',f:0,rot:0,flip:0,x:187,y:42},
    {id:'futon',w:39,d:75,f:0,rot:180,flip:0,x:45.5,y:213.5},
    {id:'bookcase',f:0,rot:90,flip:0,x:143,y:17},
    {id:'fridge',f:0,rot:90,flip:0,x:139,y:43.5},
    {id:'projector',f:0,rot:0,flip:0,x:11,y:7},
    {id:'floorlamp',f:0,rot:0,flip:0,x:128.5,y:8.5},
    {id:'nightstand',f:0,rot:0,flip:0,x:272,y:8}]}
];
if (typeof module !== 'undefined') module.exports = {PIECES:PIECES, PLACES:PLACES};
