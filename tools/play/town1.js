const G=__town.G,C=G.club,p=G.player,D=G.inp.down,cr=C.crew;const st=()=>cr.all.map(a=>`${a.pal.k}:${a.shown&&a.vis!==undefined?'':'x'}${a.x.toFixed(0)},${a.y.toFixed(1)},${a.z.toFixed(0)}`).join(' ');const far=()=>cr.on.map(a=>Math.hypot(a.x-p.x,a.z-p.z).toFixed(1)+(Math.abs(a.y-p.y)>1.5?'!':'')).join(' ');
say2('met',C.s.met,'step',G.story.s.step,'idlers',cr.all.filter(a=>a.idler).length);p.jumpTo(-113,-84,3.14);sim(1);await shotNow('p0');walkTo(-113,-92,{R:1,t:10});sim(1);say2('speech',!!G.story.speech);await shotNow('p1');quiet(20);sim(1);say2('met now',C.s.met,far());await shotNow('p2');
walkTo(-113,-75,{R:1,run:true,t:15});say2('walk',where(),far());sim(2);say2('after 2s',far());walkTo(-90,-60,{R:2,run:true,t:20});say2('run',where(),far());await shotNow('p3');
// long run over town
let worst=0,lost=0;const path=[[-40,-50],[0,-34],[0,20],[0,60],[40,90],[0,120]];for(const [x,z] of path){const w=walkTo(x,z,{R:3,run:true,t:30,});const d=Math.max(...cr.on.map(a=>Math.hypot(a.x-p.x,a.z-p.z)));worst=Math.max(worst,d);say2('to',x,z,w[0],where(),far())}
await shotNow('p4');
// roof glide
p.jumpTo(0,30,3);sim(1);const y0=p.y;G.inp.hits.add('jump');let lo=0;const J=G.story.has?.('dash');sim(6,t=>{D.add('Space');D.add('KeyW');p.yaw=3});say2('glide',where(),far(),cr.on.map(a=>a.glide?'g':'-').join(''));await shotNow('p5');sim(8);D.clear();sim(3);say2('landed',where(),far());
return {files:Object.fromEntries(Object.entries(PICS).map(([k,v])=>['town1_'+k+'.jpg',v])),log:LOG}
