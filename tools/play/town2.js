const G=__town.G,C=G.club,p=G.player,cr=C.crew;C.s.met=true;C.town(true);sim(1);const far=()=>cr.on.map(a=>Math.hypot(a.x-p.x,a.z-p.z).toFixed(1)).join(' ');
G.ui.club();G.state='menu';await new Promise(f=>setTimeout(f,300));say2('club page',G.ui.name,document.querySelectorAll('[data-go]').length,'places',document.querySelectorAll('[data-c]').length,'friends',document.querySelectorAll('[data-u]').length,'umbrellas');
document.querySelector('[data-c="riku"]').click();say2('without riku',C.s.with.join());document.querySelector('[data-c="riku"]').click();say2('with riku',C.s.with.join());G.ui.close(true);G.resume();sim(2);say2(far());
const pos=where();await C.go('stars');sim(1);say2('away',!!G.trip,G.trip.q.id);const n1=G.E.renderer.info.memory.geometries;await C.go('maple');sim(1);say2('next place',G.trip.q.id);await C.home();sim(2);say2('home',!G.trip,pos,'->',where(),far(),'geoms',n1,G.E.renderer.info.memory.geometries,'haze',G.E.scene.children.length);await shotNow('p0');
// again and again: memory
const m=[];for(const k of ['cedar','sky','storm','cedar','sky','storm']){await C.go(k);sim(.3);await C.home();sim(.3);m.push(G.E.renderer.info.memory.geometries+'/'+G.E.renderer.info.memory.textures)}say2('memory',m.join(' '));
// vehicles + koi
const mode=()=>p.mode+' '+cr.all.filter(a=>a.shown).length;say2('before koi',mode());if(G.story.has?.('koi')!==false){G.inp.hits.add('koi');sim(4);say2('koi',mode(),far());await shotNow('p1');sim(2);G.inp.hits.add('use');sim(3);say2('off',mode(),far())}
p.jumpTo(0,120,0);sim(1);say2('title');G.toTitle();await new Promise(f=>setTimeout(f,1500));say2(G.state);
return {files:Object.fromEntries(Object.entries(PICS).map(([k,v])=>['town2_'+k+'.jpg',v])),log:LOG}
