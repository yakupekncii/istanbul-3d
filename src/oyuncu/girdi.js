// Klavye, fare ve oyun kolu.
export const tus = new Set(), basildi = new Set();
export const fare = { dx: 0, dy: 0, teker: 0, son: -9, hassas: 1 };
const YUT = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey) return; if (YUT.includes(e.code)) e.preventDefault(); if (!e.repeat) basildi.add(e.code); tus.add(e.code); });
addEventListener('keyup', e => tus.delete(e.code));
addEventListener('blur', () => tus.clear());
export function fareKur(el) {
  let bas = false;
  el.addEventListener('mousedown', () => { bas = true; if (document.pointerLockElement !== el) el.requestPointerLock?.()?.catch?.(() => {}); });
  addEventListener('mouseup', () => { bas = false; });
  addEventListener('mousemove', e => { if (document.pointerLockElement === el || bas) { fare.dx += e.movementX * fare.hassas; fare.dy += e.movementY * fare.hassas; fare.son = performance.now() / 1000; } });
  el.addEventListener('wheel', e => { fare.teker += Math.sign(e.deltaY); }, { passive: true });
}
const ek = (v, o = 0.14) => Math.abs(v) < o ? 0 : (v - Math.sign(v) * o) / (1 - o);
const ilk = (...k) => k.some(c => tus.has(c)) ? 1 : 0;
let onceki = [];
export function oku() {
  const p = navigator.getGamepads?.().find(g => g?.connected), g = { x: 0, y: 0, gaz: 0, fren: 0, el: 0, kos: 0 };
  g.x = ilk('KeyD', 'ArrowRight') - ilk('KeyA', 'ArrowLeft'); g.y = ilk('KeyW', 'ArrowUp') - ilk('KeyS', 'ArrowDown');
  g.gaz = Math.max(0, g.y); g.fren = Math.max(0, -g.y); g.el = ilk('Space'); g.kos = ilk('ShiftLeft', 'ShiftRight');
  if (p) {
    const b = i => p.buttons[i]?.value || 0; g.x = g.x || ek(p.axes[0]); g.y = g.y || -ek(p.axes[1]); g.gaz = Math.max(g.gaz, b(7)); g.fren = Math.max(g.fren, b(6)); g.el = Math.max(g.el, b(0)); g.kos = Math.max(g.kos, b(1));
    const x = ek(p.axes[2] || 0), y = ek(p.axes[3] || 0); if (x || y) { fare.dx += x * 16; fare.dy += y * 11; fare.son = performance.now() / 1000; }
    if (b(3) && !onceki[3]) basildi.add('KeyE'); if (b(0) && !onceki[0]) basildi.add('Space'); if (b(9) && !onceki[9]) basildi.add('Escape'); onceki = p.buttons.map(q => q.value);
  }
  return g;
}
