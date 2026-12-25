// Everything that moves, run in one place.
import { Rig } from './rig.js';
import { View } from './view.js';
import { Traffic } from './traffic.js';
import { Trains } from './trains.js';
import { People } from './people.js';
import { Things } from './things.js';
import { Wonders } from './wonders.js';
import { Ground } from '../world/ground.js';
export class Life {
  constructor(E, meta) { this.E = E; this.meta = meta; this.ground = new Ground(meta); this.view = new View(); this.rig = new Rig(E); const S = [E.scene, E.fxScene, E.shadowDyn], n0 = S.map(s => s.children.length); this.traffic = new Traffic(E, meta, this.rig, this.view); this.trains = new Trains(E, meta, this.rig, this.view); E.worlds.town.moving = S.flatMap((s, i) => s.children.slice(n0[i]).map(m => [m, s])); this.people = new People(E, meta, this.rig, this.view, this.traffic, this.trains, this.ground); this.things = new Things(E, meta, this); this.wonders = new Wonders(E, meta, this); this.blockers = []; this.time = 0; }
  update(dt, ctx) { this.time += dt; const c = this.ctx = { hour: 9, jump: false, player: null, ...ctx, blockers: this.blockers }; const p = c.player; if (p?.car) { const v = p.car, s = Math.sin(v.yaw), k = Math.cos(v.yaw); for (const d of [v.len * .38, 0, -v.len * .38]) this.blockers.push({ x: v.x + s * d, z: v.z + k * d, y: v.y, r: v.hw, player: true }); } else if (p && !p.riding) this.blockers.push({ x: p.x, z: p.z, y: p.y, r: p.wide ? .5 : .35, player: true }); this.trains.update(dt, c); this.traffic.closed = this.trains.closed; this.traffic.update(dt, c); this.blockers.length = 0; this.people.update(dt, c); this.things.update(dt, c); this.dt = dt; this.wonders.update(dt, c); }
  // away with the club: only the friends, the wonders and the light effects go on
  away(dt, ctx) { this.time += dt; this.ctx = { ...ctx, blockers: [] }; this.dt = dt; this.blockers.length = 0; this.things.t += dt; const H = this.things.hearts; for (const q of H) q.t += dt; this.things.hearts = H.filter(q => q.t < 1.6); this.wonders.update(dt, this.ctx); }
  draw(cam, player) { if (this.trip) { this.view.update(cam); this.people.draw(); this.wonders.draw(this.dt); this.things.draw(); return; } this.view.update(cam); this.traffic.draw(player); this.trains.draw(); this.people.draw(); this.wonders.draw(this.dt); this.things.draw(); }
}
