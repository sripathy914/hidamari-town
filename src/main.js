import { Engine, U } from './render/engine.js';
import { buildTown } from './world/town.js';
import { Life } from './life/life.js';
import { Game } from './game/game.js';
import { paintSounds } from './game/audio.js';
import { Loading } from './ui/ui.js';
const q = new URLSearchParams(location.search), root = document.getElementById('ui'), canvas = document.getElementById('view'), T = window.__town = { ready: false, U };
(async () => {
  const load = new Loading(root), test = __DEV__ && q.has('test'); let E;
  try { E = T.E = new Engine(canvas, q.get('q') || 'high'); } catch (e) { load.fail('This town needs WebGL 2, which this browser has switched off. Try the newest Chrome, Edge, Firefox or Safari.'); return; }
  E.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  if (__DEV__ && q.has('lab')) { const { lab, vehLab } = await import('./life/lab.js'); await E.paint(+(q.get('tex') || 1024)); q.get('lab') === 'veh' ? vehLab(E) : lab(E, q.get('lab')); load.done(); const loop = t => { requestAnimationFrame(loop); U.uTime.value = t / 1000; E.render(); }; requestAnimationFrame(loop); T.view = v => cam(E, v); T.ready = true; return; }
  const small = Math.min(screen.width, screen.height) < 500 || (navigator.deviceMemory ?? 8) <= 2; await E.paint(+(q.get('tex') || (small ? 512 : 1024)), u => load.set(u * .5)); load.set(.5, 'Building streets and houses…'); const meta = T.meta = await buildTown(E, u => load.set(.5 + u * .28)); load.set(.79, 'Drawing the map…'); await new Promise(f => setTimeout(f, 20)); E.setHour(10.5); const aerial = E.aerial(1536); load.set(.86, 'Waking everybody up…'); await new Promise(f => setTimeout(f, 20)); const life = T.life = new Life(E, meta); const sounds = await paintSounds(u => load.set(.88 + u * .12));
  const G = T.G = new Game(E, meta, life, aerial, sounds, root); load.set(1); G.jump = true; T.aerial = aerial;
  if (test) { // the test driver takes the camera and the clock into its own hands
    G.applyQ(); T.free = true; let last = performance.now(), J = true; const step = dt => { life.update(dt, { hour: E.hour, player: T.player ?? null, jump: J }); J = false; }, loop = t => { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000); last = t; if (T.game) { G.tick(dt); return; } U.uTime.value = t / 1000; if (!T.freeze) step(dt); E.camera.updateMatrixWorld(); life.draw(E.camera); E.render(); }; root.style.display = 'none'; requestAnimationFrame(loop);
    T.view = v => { cam(E, v); if (v.time !== undefined) J = true; if (v.run) { E.camera.updateMatrixWorld(); life.view.update(E.camera); for (let i = 0; i < v.run * 30; i++) step(1 / 30); } };
  load.done(); T.ready = true; } else { T.view = () => { }; G.run(() => { load.done(); T.ready = true; }, load.el); }
})();
function cam(E, v) { if (v.pos) E.camera.position.set(...v.pos); if (v.fov) { E.camera.fov = v.fov; E.camera.updateProjectionMatrix(); } if (v.look) E.camera.lookAt(...v.look); if (v.time !== undefined) { E.setHour(v.time); E.whole = true; E.staticDirty = true; } }
