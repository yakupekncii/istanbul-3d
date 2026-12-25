// Tramvaylar: T1 ve T5 gerçek hattında, gerçek duraklarında; Beyoğlu'nda nostaljik T2.
import * as THREE from 'three/webgpu';
import { texture, uv } from 'three/tsl';
import { Yigin, Kalip, parcaMat } from '../dunya/yigin.js';
import { gece } from '../dunya/ortak.js';
import { MODUL, modul, pantograf, tramCam } from './tramvay-model.js';

const kis = THREE.MathUtils.clamp;
// Hat parçalarını düğümlerinden birleştir
function hatlar(h) {
  const cik = [];
  for (const ad of ['T1', 'T5', 'T2']) {
    const l = h.tramvay.filter(t => t.ad === ad && !t.yan), der = new Map(), kul = new Set(); for (const t of l) for (const d of [t.a, t.b]) der.set(d, (der.get(d) || 0) + 1);
    for (const bas of der.keys()) { if (der.get(bas) !== 1) continue; let d = bas, p = []; for (;;) { const t = l.find(t => !kul.has(t) && (t.a === d || t.b === d)); if (!t) break; kul.add(t); const q = []; for (let i = 0; i < t.p.length; i += 2) q.push([t.p[i], t.p[i + 1]]); if (t.b === d) q.reverse(); p.push(...(p.length ? q.slice(1) : q)); d = t.a === d ? t.b : t.a; } if (p.length > 1) cik.push({ ad, p }); }
  }
  // haritanın içinde kalan en uzun parça, metrede bir nokta
  for (const t of cik) {
    const m = []; for (let i = 1; i < t.p.length; i++) { const [a, b] = t.p[i - 1], [c, d] = t.p[i], L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L)); for (let k = 0; k < n; k++) m.push([a + (c - a) * k / n, b + (d - b) * k / n]); }
    let en = [], s = []; for (const q of m) { if (q[0] > h.x0 + 25 && q[0] < h.x1 - 25 && q[1] > h.z0 + 25 && q[1] < h.z1 - 25) s.push(q); else { if (s.length > en.length) en = s; s = []; } } t.m = s.length > en.length ? s : en;
  }
  const g = cik.filter(t => t.m.length > 90);
  // sağdan gidiş: kardeş hat sola düşecek yöne çevir
  for (const t of g) { const o = g.find(o => o !== t && o.ad === t.ad); if (!o) continue; let oy = 0; for (let i = 20; i < t.m.length - 20; i += 40) { const [x, z] = t.m[i], [u, v] = t.m[i + 4], dx = u - x, dz = v - z; let en = null, ed = 12; for (const q of o.m) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < ed) { ed = d; en = q; } } if (en) oy += Math.sign((en[0] - x) * -dz + (en[1] - z) * dx); } if (oy > 0) t.m.reverse(); }
  for (const t of g) { // yumuşat ve viraj hızını çıkar
    for (let k = 0; k < 3; k++) t.m = t.m.map((q, i, a) => i && i < a.length - 1 ? [(a[i - 1][0] + q[0] * 2 + a[i + 1][0]) / 4, (a[i - 1][1] + q[1] * 2 + a[i + 1][1]) / 4] : q);
    t.L = t.m.length - 1; const en = t.ad === 'T2' ? 4.5 : 12; t.v = t.m.map((q, i, a) => { const p = a[Math.max(0, i - 6)], n = a[Math.min(a.length - 1, i + 6)], a1 = Math.atan2(q[0] - p[0], q[1] - p[1]), a2 = Math.atan2(n[0] - q[0], n[1] - q[1]); const d = Math.abs((a2 - a1 + Math.PI * 3) % (Math.PI * 2) - Math.PI); return i < 6 || i > a.length - 7 ? en : Math.min(en, Math.max(2.8, Math.sqrt(0.9 * 6 / Math.max(1e-3, d)))); });
    t.dur = []; for (const [x, z, ad] of h.duraklar) { let en2 = 0, ed = 5; t.m.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < ed) { ed = d; en2 = i; } }); if (en2 > 20 && en2 < t.L - 20 && !t.dur.some(q => Math.abs(q[0] - en2) < 60)) t.dur.push([en2, ad]); } t.dur.sort((a, b) => a[0] - b[0]);
  }
  return g;
}

// ---------------- Nostaljik vagon ----------------
function eskiVagon() { // kırmızı krem ahşap vagon
  const k = new Kalip(), L = 8.4, K = 0x8e1a17, B = 0xe9dfc4; k.kutu(2.1, 0.95, L, 0, 1.05, 0, K, 1).kutu(2.14, 0.06, L + 0.04, 0, 1.52, 0, B, 1).kutu(2.02, 1.05, L - 0.1, 0, 2.05, 0, 0xffffff, 2).kutu(2.1, 0.14, L, 0, 2.62, 0, K, 1);
  for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) k.kutu(0.07, 1.06, 0.13, s * 1.02, 2.05, -L / 2 + 0.08 + i * (L - 0.16) / 7, K, 1); for (const z of [-1, 1]) { for (const x of [-0.98, -0.36, 0.36, 0.98]) k.kutu(0.12, 1.06, 0.07, x, 2.05, z * (L / 2 - 0.02), K, 1); k.sil(0.17, 0.17, 0.12, 0, 1.1, z * (L / 2 + 0.05), 0xfff2d0, 5, 16, Math.PI / 2).kutu(1.5, 0.14, 0.25, 0, 0.6, z * (L / 2 + 0.12), 0x1a1a1a, 1); }
  k.kutu(2.3, 0.12, L + 0.5, 0, 2.75, 0, B, 1).kutu(1.2, 0.3, L - 1, 0, 2.93, 0, B, 1).kutu(1.36, 0.06, L - 0.8, 0, 3.1, 0, 0xd8ceb2, 1).kutu(1.7, 0.4, 3.4, 0, 0.45, 0, 0x1b1a19, 1); for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) k.sil(0.36, 0.36, 0.1, s * 0.7, 0.38, z, 0x3a3936, 3, 16, 0, Math.PI / 2); k.kutu(0.05, 0.05, 2.6, 0, 4.2, -0.6, 0x222222, 3).kutu(0.05, 1.1, 0.05, 0, 3.65, 0.6, 0x222222, 3); return k;
}
// Bir dizi 5 modül; T1'de iki dizi birbirine bağlı çalışır
const BES = ['on', 'kapi', 'boji', 'kapi', 'arka'], ARA = MODUL, KANCA = 0.45, DIZI = { T1: [...BES, 'ikiz', 'kapi', 'boji', 'kapi', 'arka'], T5: BES, T2: ['eski'] };
const SATIR = { 'T1 bati': [0, 3 / 8, 1, 4 / 8], 'T1 dogu': [0, 2 / 8, 1, 3 / 8], 'T5 bati': [0, 1 / 8, 1, 2 / 8], 'T5 dogu': [0.25, 4 / 8, 1, 5 / 8] };
export class Tramvay {
  constructor(h, carp, trafik) {
    Object.assign(this, { h, trafik }); this.grup = new THREE.Group(); this.hat = hatlar(h); this.l = []; const mat = trafik.isikli, Y = (g, m, n, golge) => { const y = new Yigin(g, m, n, golge); y.m.layers.set(1); this.grup.add(y.m); return y; };
    const cm = tramCam(); this.y = {}; const ekle = (ad, g, n) => { const c = Y(g.cam, cm, n, false); c.m.renderOrder = 5; this.y[ad] = [Y(g.geo, mat, n, true), c]; };
    for (const a in SATIR) ekle(a, modul('on', { satir: SATIR[a] }), 20); ekle('arka', modul('on', { isik: false }), 80); ekle('kapi', modul('kapi'), 120); ekle('boji', modul('boji'), 80); this.y.eski = [Y(eskiVagon().geo(), mat, 6, true)]; this.y.pan = [Y(pantograf().geo(), mat, 60, true)];
    for (const t of this.hat) { const n = t.ad === 'T2' ? 1 : Math.max(1, Math.round(t.L / 620)); for (let i = 0; i < n; i++) { const L = 80 + (t.L - 100) * (i + 0.5) / n, v = { t, L, v: 6, bek: 0, son: -1, yon: 1, dizi: DIZI[t.ad], par: [] }; v.boy = v.dizi.length * ARA + (v.dizi.length > 5 ? KANCA : 0); { const a = t.m[0], b = t.m.at(-1); v.yazi = t.ad + (b[0] - a[0] - (b[1] - a[1]) > 0 ? ' dogu' : ' bati'); } for (const _ of v.dizi) v.par.push({ x: 0, z: -9999, y: 0, a: 0, v: 0, T: { W: 2.65, L: 6.3, H: 3.4 }, tram: 1 }); this.l.push(v); } }
    trafik.ekler = this.l.flatMap(v => v.par); this._hat(h, carp);
  }
  nokta(t, L) { const i = kis(Math.floor(L), 0, t.L - 1), f = L - i, a = t.m[i], b = t.m[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
  guncelle(dt, p, engeller) {
    for (const v of this.l) {
      const t = v.t; if (v.bek > 0) { v.bek -= dt; v.v = 0; }
      let hz = 99; const on = v.L, F = 0.85; for (let s = 0; s < 90; s += 6) { const i = on + s * v.yon; if (i < 0 || i > t.L) break; hz = Math.min(hz, Math.sqrt(t.v[Math.floor(i)] ** 2 + 2 * F * s)); }
      for (const [q] of t.dur) { const d = (q + Math.max(4, v.boy / 2 - 2) * v.yon - on) * v.yon; if (d < -3 || q === v.son) continue; if (d < 0.6 && v.v < 1.2) { v.son = q; v.bek = 13; } hz = Math.min(hz, d < 0.6 ? 0 : Math.max(0.5, Math.sqrt(2 * F * Math.max(0, d - 0.3)))); }
      for (const o of this.l) if (o !== v && o.t === t) { const d = (o.L - o.boy * v.yon - on) * v.yon; if (d > -v.boy && d < 80) hz = Math.min(hz, Math.sqrt(2 * F * Math.max(0, d - 14))); }
      const bak = Math.min(34, 6 + v.v * 2.6); if (Math.hypot(v.par[0].x - p.x, v.par[0].z - p.z) < 420) { let en = 99; for (let s = 1; s < bak; s += 2) { const [x, z] = this.nokta(t, on + s * v.yon); for (const e of [...engeller, ...this.trafik.l]) if (Math.abs(e.x - x) < 5 && Math.abs(e.z - z) < 5 && Math.hypot(e.x - x, e.z - z) < 1.3 + (e.T ? e.T.W / 2 + 0.25 : e.r)) { en = Math.min(en, s); break; } if (en < 99) break; } if (en < 99) { hz = Math.min(hz, Math.sqrt(2 * 1.6 * Math.max(0, en - 4))); if (en < 14 && v.v > 2) this.zil?.(Math.hypot(v.par[0].x - p.x, v.par[0].z - p.z), v); } }
      if (v.bek <= 0) v.v += kis(hz - v.v, -2.2 * dt, 0.9 * dt); v.L += Math.max(0, v.v) * v.yon * dt;
      if (t.ad === 'T2') { if (v.L > t.L - 6 && v.yon > 0 || v.L < 14 && v.yon < 0) { v.yon *= -1; v.L += v.yon * 1; v.son = -1; v.bek = 10; v.v = 0; } } else if (v.L > t.L - 2) { v.L = v.boy + 2; v.son = -1; }
      v.dizi.forEach((tip, i) => { const m = v.L - (tip === 'eski' ? 4.2 * v.yon : (i + 0.5) * ARA + (i > 4 ? KANCA : 0)), q = v.par[i], [ax, az] = this.nokta(t, m + 2.1), [bx, bz] = this.nokta(t, m - 2.1); q.a = Math.atan2(ax - bx, az - bz); q.x = (ax + bx) / 2; q.z = (az + bz) / 2; const ya = this.h.ayak(ax, az), yb = this.h.ayak(bx, bz); q.y = (ya + yb) / 2; q.eg = Math.atan2(ya - yb, 4.2); q.v = v.v; });
    }
  }
  ciz(p) {
    for (const a in this.y) for (const y of this.y[a]) y.bas(); const M = this.M ||= new THREE.Matrix4(), E = new THREE.Euler();
    for (const v of this.l) v.dizi.forEach((tip, i) => { const q = v.par[i]; if (Math.hypot(q.x - p.x, q.z - p.z) > 900) return; const ters = tip === 'arka'; E.set(ters ? q.eg : -q.eg, q.a + (ters ? Math.PI : 0), 0, 'YXZ'); M.makeRotationFromEuler(E).setPosition(q.x, q.y + (tip === 'eski' ? 0 : 0.05), q.z); for (const y of this.y[tip === 'on' ? v.yazi : tip === 'ikiz' ? 'arka' : tip]) y.koyM(M, 1, 1, 1, v.v < 0.4 ? 0.5 : 0); if (tip === 'boji' && v.t.ad === 'T1') this.y.pan[0].koyM(M, 1, 1, 1, 0); });
    for (const a in this.y) for (const y of this.y[a]) y.bitir();
  }
  // ---------------- Direkler, teller, duraklar ----------------
  _hat(h, carp) {
    const pm = parcaMat(), dir = [], cdir = [], tel = [], dur = []; const say = (g, l, golge) => { if (!l.length) return; const y = new Yigin(g, pm, l.length, golge); for (const m of l) y.koyM(m, 1, 1, 1, 0); y.bitir(); y.m.computeBoundingSphere(); this.grup.add(y.m); };
    const Y = (x, z) => h.yuzey(x, z) + 0.05;
    for (const t of this.hat) {
      if (t.ad === 'T5') { for (const [L, ad] of t.dur) dur.push([t, L, ad]); continue; } /* T5'te havai hat yok */ const E = new THREE.Euler(); let son = -99; for (let i = 0; i + 9 < t.m.length; i += 9) { const [ax, az] = t.m[i], [bx, bz] = t.m[i + 9], ya = Y(ax, az) + 5.62, yb = Y(bx, bz) + 5.62, L = Math.hypot(bx - ax, bz - az); E.set(-Math.atan2(yb - ya, L), Math.atan2(bx - ax, bz - az), 0, 'YXZ'); tel.push(new THREE.Matrix4().makeRotationFromEuler(E).scale(new THREE.Vector3(1, 1, L)).setPosition((ax + bx) / 2, (ya + yb) / 2, (az + bz) / 2)); }
      if (t.ad !== 'T2') for (let i = 6; i + 6 < t.m.length; i++) { if (i - son < 30) continue; const [x, z] = t.m[i], [u, v] = t.m[i + 4], L = Math.hypot(u - x, v - z), dx = (u - x) / L, dz = (v - z) / L; for (const o of [2.35, 2.9, -1.8]) { const X = x - dz * o, Z = z + dx * o; if (h.yolBul(X, Z, 0.25, 6) || carp.daire(X, Z, 0.45) || h.gecit(X, Z)) continue; if (o < 0 && [...dir, ...cdir].some(m => Math.hypot(m.elements[12] - X, m.elements[14] - Z) < 14)) { son = i - 18; break; } son = i; const cift = o < 0 && this.hat.some(w => w !== t && w.ad === t.ad && w.m.some(q => { const px = q[0] - X, pz = q[1] - Z, yn = -px * dz + pz * dx; return Math.abs(px * dx + pz * dz) < 1 && yn < -1.2 && yn > -3.4; })); (cift ? cdir : dir).push(new THREE.Matrix4().makeRotationY(Math.atan2(dx, dz) + (o < 0 ? Math.PI : 0)).setPosition(X, Y(X, Z), Z)); const g = 0.12; carp.ekle(X - g, Z, X + g, Z, Y(X, Z) + 3); break; } }
      for (const [L, ad] of t.dur) dur.push([t, L, ad]);
    }
    say(new Kalip().kutu(0.014, 0.018, 1, 0, 0, 0, 0x101010, 1).kutu(0.014, 0.014, 1, 0, 0.62, 0, 0x101010, 1).geo(), tel);
    // direk: konik gövde, boru konsol ve gergisi, tepede iki kollu lamba. Konsol raya, yani yerel +x'e bakar
    const direk = cift => { const k = new Kalip(), R = 0x26332f, cb = (a, b, r, c = R) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), g = new THREE.CylinderGeometry(r, r, v.length(), 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); k.ekle(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c, 3); };
      k.sil(0.15, 0.085, 8.3, 0, 4.15, 0, R, 3, 12).sil(0.24, 0.2, 0.35, 0, 0.175, 0, R, 3, 12).sil(0.17, 0.17, 0.06, 0, 1.3, 0, R, 3, 12); for (const s of cift ? [1, -1] : [1]) { cb([0, 6.42, 0], [s * 2.75, 6.42, 0], 0.032); cb([0, 7.35, 0], [s * 2.1, 6.45, 0], 0.014); cb([0, 5.85, 0], [s * 1.5, 6.4, 0], 0.022); k.sil(0.045, 0.045, 0.16, s * 0.35, 6.42, 0, 0x7a3b22, 1, 8, 0, Math.PI / 2); cb([s * 2.35, 6.42, 0], [s * 2.35, 6.28, 0], 0.02, 0x7a3b22); cb([s * 1.5, 6.05, 0], [s * 2.35, 5.68, 0], 0.014); cb([s * 1.5, 6.4, 0], [s * 1.5, 6.03, 0], 0.018); }
      for (const s of [1, -1]) { let o = [0, 7.9, 0]; for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI * 0.62, p = [0, 7.9 + Math.sin(a) * 0.5, s * (1 - Math.cos(a)) * 0.75]; cb(o, p, 0.024); o = p; } k.ekle(new THREE.ConeGeometry(0.24, 0.17, 14, 1, true).translate(0, o[1] - 0.06, o[2]), R, 3).ekle(new THREE.SphereGeometry(0.12, 10, 6).translate(0, o[1] - 0.12, o[2]), 0xfff1d8, 5); } return k.geo(); };
    const im = this.trafik.isikli; for (const [l, c] of [[dir, false], [cdir, true]]) { if (!l.length) continue; const y = new Yigin(direk(c), im, l.length, true); for (const m of l) y.koyM(m, 1, 1, 1, 0); y.bitir(); y.m.layers.set(1); this.grup.add(y.m); }
    // durak: çatı, cam, bank, ad tabelası
    const adlar = [...new Set(dur.map(d => d[0].ad + '|' + d[2]))], c = document.createElement('canvas'); c.width = 1024; c.height = 64 * Math.max(8, adlar.length); const x = c.getContext('2d'); x.textBaseline = 'middle'; adlar.forEach((tam, i) => { const [hat, a] = tam.split('|'); x.fillStyle = '#f3f3f0'; x.fillRect(0, i * 64, 1024, 64); x.fillStyle = '#0c5aa6'; x.fillRect(0, i * 64, 92, 64); x.fillStyle = '#fff'; x.font = '700 40px "Archivo Variable", Arial'; x.textAlign = 'center'; x.fillText(hat, 46, i * 64 + 35); x.fillStyle = '#14212b'; x.fillText(a, 550, i * 64 + 35, 860); });
    const tk = new THREE.CanvasTexture(c); tk.colorSpace = THREE.SRGBColorSpace; tk.anisotropy = 8; const tm = new THREE.MeshStandardNodeMaterial({ roughness: 0.4 }), tr = texture(tk, uv()).rgb; tm.colorNode = tr; tm.emissiveNode = tr.mul(gece).mul(0.9);
    // Eminönü'ndeki gibi yeşil camlı kemer çatı, çelik kaburga, cam sırtlık, bank, sarı kabartma şerit
    const sig = new Kalip(), CE = 0x4a5a56, kem = i => { const a = -0.25 + i / 8 * 2.1; return [0.62 - (1 - Math.cos(a)) * 1.55 + 0.05, 2.1 + Math.sin(a) * 0.85]; };
    for (const z of [-3.8, -1.3, 1.3, 3.8]) { sig.sil(0.055, 0.055, 2.15, 0.66, 1.07, z, CE, 3, 10).sil(0.1, 0.1, 0.05, 0.66, 0.025, z, CE, 3, 10); for (let i = 0; i < 8; i++) { const [x0, y0] = kem(i), [x1, y1] = kem(i + 1); sig.ekle(new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0) + 0.02, 0.07, 0.07).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, z), CE, 3); } }
    for (let i = 0; i < 8; i++) { const [x0, y0] = kem(i), [x1, y1] = kem(i + 1); sig.ekle(new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), 0.02, 8.1).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2 + 0.045, 0), i % 2 ? 0x6fa08c : 0x7aab97, 3); }
    for (const y of [0.3, 1.15, 2.0]) sig.kutu(0.04, 0.05, 7.6, 0.66, y, 0, CE, 3); for (const z of [-1.75, 1.75]) { sig.kutu(0.4, 0.05, 1.7, 0.36, 0.47, z, 0x8a9094, 3); for (const e of [-0.7, 0.7]) sig.kutu(0.05, 0.45, 0.05, 0.36, 0.23, z + e, CE, 3); } sig.kutu(0.09, 1.75, 1.15, 0.6, 1.25, -3.05, 0xdfe5e8, 1).kutu(0.02, 1.55, 1, 0.545, 1.27, -3.05, 0x24506e, 1).kutu(0.4, 0.012, 8.2, -1.25, 0.008, 0, 0xb98b1c, 1); for (let z = -4; z < 4.1; z += 0.2) sig.kutu(0.36, 0.012, 0.05, -1.25, 0.018, z, 0xd2a12a, 1);
    const S = [], g2 = []; for (const [t, L, ad] of dur) for (const e of t.ad === 'T1' ? [-3, -1, 1, 3] : [-1, 1]) { const [X0, Z0] = this.nokta(t, L + e * 7), [u, v] = this.nokta(t, L + e * 7 + 2), d = Math.hypot(u - X0, v - Z0), dx = (u - X0) / d, dz = (v - Z0) / d; for (const o of [3.9, 3.4, 4.6, -5.6]) { const X = X0 - dz * o, Z = Z0 + dx * o; if (h.yolBul(X, Z, 0.9, 6) || carp.daire(X, Z, 1.3) || S.some(m => Math.hypot(m.elements[12] - X, m.elements[14] - Z) < 9)) continue; const a = Math.atan2(dx, dz) + (o > 0 ? Math.PI : 0), M = new THREE.Matrix4().makeRotationY(a).setPosition(X, h.ayak(X, Z), Z); S.push(M); const bx = Math.cos(a) * 0.55, bz = -Math.sin(a) * 0.55; carp.ekle(X + bx - dx * 3.7, Z + bz - dz * 3.7, X + bx + dx * 3.7, Z + bz + dz * 3.7, h.yuzey(X, Z) + 2.5); const i = adlar.indexOf(t.ad + '|' + ad), q = new THREE.PlaneGeometry(3.4, 0.36), U = q.attributes.uv, n = Math.max(8, adlar.length); for (let k = 0; k < 4; k++) U.setY(k, 1 - (i + 1 - U.getY(k)) / n); q.rotateY(-Math.PI / 2).translate(-1.27, 2.68, 0).applyMatrix4(M); g2.push(q); break; } }
    say(sig.geo(), S, true); for (const q of g2) { const m = new THREE.Mesh(q, tm); m.layers.set(1); this.grup.add(m); } this.durak = S;
  }
}
