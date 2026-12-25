// Keyboard, mouse, touch and gamepad, boiled down to: move, look, run, and a set of "just pressed" actions.
const KEYS = { KeyE: 'use', Enter: 'use', Space: 'jump', KeyV: 'view', KeyM: 'map', KeyT: 'time', KeyP: 'photo', KeyN: 'book', Tab: 'book', KeyF: 'bell', KeyH: 'hud', Escape: 'menu', KeyQ: 'dash', KeyR: 'koi', KeyG: 'club', KeyZ: 'zoom' };
export class Input {
  constructor(el) {
    this.el = el; this.down = new Set(); this.hits = new Set(); this.dx = this.dy = this.wheel = 0; this.locked = false; this.on = false; this.stick = [0, 0]; this.touching = false; this.runTouch = false; this.want = false; this.pad = [0, 0]; this.padRun = false; this.was = [];
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '') && e.target.type !== 'range' && e.target.type !== 'checkbox' && e.target.type !== 'radio';
    addEventListener('keydown', e => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (this.on && (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow'))) e.preventDefault(); if (e.repeat) return; this.down.add(e.code); const a = KEYS[e.code]; if (a && !(e.target?.tagName === 'BUTTON' && !this.on && (e.code === 'Enter' || e.code === 'Space'))) this.hits.add(a); this.onkey?.(e); });
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.stick = [0, 0]; });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked) { this.down.clear(); if (this.want) { this.want = false; this.onlost?.(); } } });
    document.addEventListener('pointerlockerror', () => { this.want = false; this.nolock = true; });
    // whatever was pressed last, a finger or a mouse, decides which controls are shown
    addEventListener('pointerdown', e => { const t = e.pointerType === 'touch'; if (t !== this.touching && (t || e.pointerType === 'mouse')) { this.touching = t; this.ontouch?.(t); } }, true);
    el.addEventListener('contextmenu', e => e.preventDefault()); let last = null; const T = this.fingers = new Map();
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { T.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, side: e.clientX < innerWidth * .42 ? 'move' : 'look' }); try { el.setPointerCapture(e.pointerId); } catch { } return; } last = [e.clientX, e.clientY]; if (this.on) { if (!this.locked) this.lock(); if (this.locked || this.nolock) this.hits.add('click'); this.drag = true; } });
    addEventListener('pointermove', e => { const f = T.get(e.pointerId); if (f) { const x = e.clientX, y = e.clientY; if (f.side === 'move') { const dx = x - f.x0, dy = y - f.y0, l = Math.hypot(dx, dy), k = Math.min(1, l / 56); this.stick = l > 6 ? [dx / l * k, -dy / l * k] : [0, 0]; this.runTouch = l > 92; this.onstick?.(f, dx, dy); } else { this.dx += (x - f.x) * 1.9; this.dy += (y - f.y) * 1.9; } f.x = x; f.y = y; return; } if (this.locked) { if (Math.abs(e.movementX) < 400) { this.dx += e.movementX; this.dy += e.movementY; } } else if (this.drag && last) { this.dx += (e.clientX - last[0]) * 1.5; this.dy += (e.clientY - last[1]) * 1.5; last = [e.clientX, e.clientY]; } });
    const up = e => { const f = T.get(e.pointerId); if (f) { if (f.side === 'move') { this.stick = [0, 0]; this.runTouch = false; this.onstick?.(null); } T.delete(e.pointerId); } this.drag = false; last = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  }
  // the browser may refuse to capture the mouse; then dragging turns the view instead
  lock() { if (this.touching || this.nolock || !this.el.requestPointerLock) return; this.want = true; try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(err => { if (err?.name === 'NotSupportedError') { try { this.el.requestPointerLock()?.catch?.(() => { this.want = false; this.nolock = true; }); } catch { this.nolock = true; } } else if (err?.name === 'SecurityError') { this.want = false; this.nolock = true; } }); } catch { this.want = false; this.nolock = true; } }
  free() { this.want = false; if (document.pointerLockElement) document.exitPointerLock(); }
  poll(dt) {
    let g = null; try { g = navigator.getGamepads?.().find?.(p => p?.connected && p.axes.length >= 4) ?? null; } catch { } this.pad = [0, 0]; this.padRun = false; if (!g) return; const z = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84; this.pad = [z(g.axes[0]), -z(g.axes[1])]; this.dx += z(g.axes[2]) * 1150 * dt; this.dy += z(g.axes[3]) * 800 * dt; this.padRun = g.buttons[7]?.pressed || g.buttons[10]?.pressed; const M = { 0: 'jump', 2: 'use', 3: 'view', 1: 'back', 8: 'map', 9: 'menu', 5: 'dash', 4: 'koi', 6: 'bell', 12: 'time', 13: 'photo', 14: 'book', 15: 'club' }; for (const i in M) { const d = !!g.buttons[i]?.pressed; if (d && !this.was[i]) this.hits.add(M[i]); this.was[i] = d; }
  }
  get x() { const d = this.down; return clamp1((d.has('KeyD') ? 1 : 0) - (d.has('KeyA') ? 1 : 0) + this.stick[0] + this.pad[0]); }
  get z() { const d = this.down; return clamp1((d.has('KeyW') || d.has('ArrowUp') ? 1 : 0) - (d.has('KeyS') || d.has('ArrowDown') ? 1 : 0) + this.stick[1] + this.pad[1]); }
  get turn() { const d = this.down; return (d.has('ArrowRight') ? 1 : 0) - (d.has('ArrowLeft') ? 1 : 0); }
  get run() { return this.down.has('ShiftLeft') || this.down.has('ShiftRight') || this.runTouch || this.padRun; }
  get slow() { return this.down.has('KeyC') || this.down.has('ControlLeft'); }
  get hold() { return this.jumpTouch || !!this.was[0]; }
  hit(a) { return this.hits.delete(a); }
  end() { this.hits.clear(); this.dx = this.dy = this.wheel = 0; }
}
const clamp1 = v => Math.max(-1, Math.min(1, v));
