// Trafik ışıkları, trafik levhaları ve sokak adı tabelaları.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, floor, mod, step, mix } from 'three/tsl';
import { Yigin, Kalip, parcaMat } from './yigin.js';
import { BolgeIz } from './bolgeler.js';
import { gece, sokakIsigi } from './ortak.js';
import { rast } from './dokular.js';

const L_ = { h30: 0, h50: 1, h70: 2, girilmez: 3, tekyon: 4, dur: 5, yolver: 6, yaya: 7, park: 8, tram: 9, sag: 10, durak: 11 };
function levhaDoku() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  const g = (i, f) => { x.save(); x.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128); f(); x.restore(); }, D = (r, c) => { x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); }, Y = (s, f, c, y = 6) => { x.fillStyle = c; x.font = `700 ${f}px "Archivo Variable", Arial`; x.fillText(s, 0, y); };
  for (const [i, s] of [[0, '30'], [1, '50'], [2, '70']]) g(i, () => { D(124, '#f4f4f1'); D(119, '#c4161c'); D(88, '#f7f7f4'); Y(s, 112, '#111', 8); });
  g(3, () => { D(124, '#f4f4f1'); D(119, '#c4161c'); x.fillStyle = '#f7f7f4'; x.fillRect(-84, -20, 168, 40); });
  g(4, () => { x.fillStyle = '#f4f4f1'; x.fillRect(-122, -122, 244, 244); x.fillStyle = '#1557a5'; x.fillRect(-114, -114, 228, 228); x.fillStyle = '#f7f7f4'; x.fillRect(-16, -40, 32, 130); x.beginPath(); x.moveTo(0, -96); x.lineTo(56, -26); x.lineTo(-56, -26); x.fill(); });
  g(5, () => { const o = (r, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); }; o(126, '#f4f4f1'); o(117, '#c4161c'); Y('DUR', 88, '#f7f7f4'); });
  const uc = (r, c, ters) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 3; i++) { const a = (ters ? Math.PI / 2 : -Math.PI / 2) + i * Math.PI * 2 / 3; x.lineTo(Math.cos(a) * r, Math.sin(a) * r + (ters ? -28 : 28)); } x.fill(); };
  g(6, () => { uc(146, '#c4161c', true); uc(98, '#f7f7f4', true); });
  g(7, () => { x.fillStyle = '#f4f4f1'; x.fillRect(-122, -122, 244, 244); x.fillStyle = '#1557a5'; x.fillRect(-114, -114, 228, 228); uc(112, '#f7f7f4', false); x.strokeStyle = '#111'; x.fillStyle = '#111'; x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.arc(2, -28, 10, 0, 7); x.fill(); x.beginPath(); x.moveTo(2, -12); x.lineTo(0, 24); x.lineTo(-18, 62); x.moveTo(0, 24); x.lineTo(20, 60); x.moveTo(-22, 12); x.lineTo(2, -6); x.lineTo(24, 10); x.stroke(); });
  g(8, () => { D(124, '#f4f4f1'); D(119, '#c4161c'); D(92, '#1557a5'); x.strokeStyle = '#c4161c'; x.lineWidth = 24; x.beginPath(); x.moveTo(-66, -66); x.lineTo(66, 66); x.stroke(); });
  g(9, () => { uc(146, '#c4161c', false); uc(100, '#f7f7f4', false); x.fillStyle = '#111'; x.fillRect(-26, -20, 52, 62); x.fillStyle = '#f7f7f4'; x.fillRect(-18, -12, 36, 24); x.fillStyle = '#111'; x.fillRect(-34, 46, 68, 7); });
  g(10, () => { D(124, '#f4f4f1'); D(118, '#1557a5'); x.fillStyle = '#f7f7f4'; x.rotate(Math.PI * 0.75); x.fillRect(-13, -30, 26, 100); x.beginPath(); x.moveTo(0, -84); x.lineTo(46, -22); x.lineTo(-46, -22); x.fill(); });
  g(11, () => { x.fillStyle = '#1557a5'; x.fillRect(-122, -122, 244, 244); Y('T1', 130, '#f7f7f4'); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const dokuMat = (t, sx, sy, kes) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, side: THREE.FrontSide }), n = floor(attribute('ek', 'vec4').w), u = vec2(mod(n, sx).add(uv().x).div(sx), float(1).sub(floor(n.div(sx)).add(uv().y.oneMinus()).div(sy))), d = texture(t, u); m.colorNode = d.rgb; if (kes) { m.opacityNode = d.a; m.alphaTest = 0.5; } m.emissiveNode = d.rgb.mul(gece.mul(0.22)).add(sokakIsigi(d.rgb)); return m; };

export class Isaretler {
  constructor(h) {
    this.h = h; this.grup = new THREE.Group(); const r = rast(88), lev = [], dir = [], isk = this.isk = [], kol = [], kutu = [];
    const Y = (x, z) => h.yuzey(x, z) + 0.05 + (h.kaldirimda(x, z) ? 0.13 : 0);
    // --- ışık grupları ---
    const gr = this.gr = [];
    for (const [x, z, l, yon] of h.isiklar) { let g = gr.find(g => Math.hypot(g.x - x, g.z - z) < 42); if (!g) gr.push(g = { x, z, u: [], t0: r() * 40 }); const b = l.find(([, L]) => L > 0.5) || l[0], y = h.yollar[b[0]], q = h.yolNokta(y, Math.min(Math.max(b[1], 0.2), y.L - 0.2)), Y_ = y.t ? 1 : yon; g.u.push({ x: q.x, z: q.z, dx: q.dx * Y_, dz: q.dz * Y_, y, yi: b[0], L: b[1], yon: Y_ }); }
    this.yolIsik = new Map();
    gr.forEach((g, gi) => { const a0 = Math.atan2(g.u[0].dx, g.u[0].dz); for (const u of g.u) { const f = Math.abs(Math.sin(Math.atan2(u.dx, u.dz) - a0)); u.faz = f > 0.64 ? 1 : 0; u.g = g; (this.yolIsik.get(u.yi) || this.yolIsik.set(u.yi, []).get(u.yi)).push(u); } g.cift = g.u.some(u => u.faz); void gi; });
    for (const g of gr) for (const u of g.u) {
      const W = u.y.t ? u.y.w / 2 : u.y.w / 2, p = [u.x - u.dz * (W + 0.55), u.z + u.dx * (W + 0.55)], a = Math.atan2(-u.dx, -u.dz), y = Y(...p); dir.push([p[0], y, p[1], a]);
      const kafa = (x, yy, z) => { kutu.push([x, yy, z, a]); isk.push({ x, y: yy, z, a, u }); }; kafa(p[0] - u.dx * 0.12, y + 2.75, p[1] - u.dz * 0.12);
      if (u.y.n > 1) { kol.push([p[0], y, p[1], a]); const q = [p[0] + u.dz * 3.6, p[1] - u.dx * 3.6]; kafa(q[0] - u.dx * 0.12, y + 5.5, q[1] - u.dz * 0.12); }
      if (h.ekDuvar) h.ekDuvar(p[0], p[1], 0.14, y + 3);
    }
    // --- levhalar ---
    const dik = (yol, L, yan, ad, ters) => { const q = h.yolNokta(yol, L, yan * (yol.w / 2 + 0.5)); if (h.yolBul(q.x, q.z, 0.15, 5) || (!h.kaldirimda(q.x, q.z)) || lev.some(o => Math.hypot(o[0] - q.x, o[2] - q.z) < 7)) return; const s = ters ? -1 : 1; lev.push([q.x - q.dx * 0.05 * s, Y(q.x, q.z), q.z - q.dz * 0.05 * s, Math.atan2(-q.dx * s, -q.dz * s), L_[ad]]); };
    for (const y of h.yollar) {
      if (y.s > 4 || y.L < 16 || y.alt) continue;
      if (y.t && y.s > 1 && y.db > 2) dik(y, y.L - 4, -1, 'girilmez', true), y.da > 2 && r() < 0.6 && dik(y, 4, 1, 'tekyon');
      if (y.s < 3 && y.L > 60) dik(y, y.L * (0.3 + r() * 0.3), 1, y.hiz >= 70 ? 'h70' : y.hiz && y.hiz <= 30 ? 'h30' : 'h50');
      if (y.s >= 2 && y.db > 2) { const k = h.yollar.find(o => o.s < Math.min(2, y.s) && (o.a === y.b || o.b === y.b)); if (k) dik(y, y.L - k.w / 2 - 3, 1, r() < 0.5 ? 'dur' : 'yolver'); }
      if (y.s <= 3 && r() < 0.18) dik(y, y.L * 0.6, 1, 'park');
    }
    for (const [yi, L, isikli] of h.gecitler) if (!isikli) { const y = h.yollar[yi]; if (y.s < 4) { dik(y, Math.max(1, L - 2.4), 1, 'yaya'); if (!y.t) dik(y, Math.min(y.L - 1, L + 2.4), -1, 'yaya', true); } }
    // --- sokak adları ---
    const ad = new Map(), ISIM = []; const M = [-20, 0]; const say = h.yollar.filter(y => y.ad && y.s < 7 && y.L > 12).map(y => [Math.hypot(y.p[0] - M[0], y.p[1] - M[1]), y]).sort((a, b) => a[0] - b[0]); for (const [, y] of say) { const s = y.ad.split(';')[0]; if (!ad.has(s) && ad.size < 256) ad.set(s, ad.size); }
    for (const [, y] of say) { const n = ad.get(y.ad.split(';')[0]); if (n === undefined || y.da < 3) continue; const q = h.yolNokta(y, 2.5, y.w / 2 + 0.6); if (h.yolBul(q.x, q.z, 0.15, 5) || !h.kaldirimda(q.x, q.z) || ISIM.some(o => Math.hypot(o[0] - q.x, o[2] - q.z) < 14)) continue; ISIM.push([q.x, Y(q.x, q.z), q.z, Math.atan2(q.dz, -q.dx), n]); }
    this._ciz(lev, dir, kol, kutu, ISIM, [...ad.keys()]); this.sonTik = -1; this.t = 0; this.sayi = { levha: lev.length, isim: ISIM.length, isik: isk.length };
  }
  _ciz(lev, dir, kol, kutu, isim, adlar) {
    const pm = parcaMat(), ekle = (geo, mat, l, f, golge) => {
      // Statik tabelaları tek bir şehir boyu instance listesi yerine hücrelere böl.
      const hucre = new BolgeIz(160); for (const o of l) hucre.ekle(o[0], o[2], o);
      for (const parca of hucre.hucre.values()) {
        const y = new Yigin(geo.clone(), mat, parca.length, golge); for (const o of parca) f(y, o);
        y.bitir(); y.m.computeBoundingSphere(); y.m.frustumCulled = true; y.m.userData.uzak = 320; this.grup.add(y.m);
      }
    };
    const duz = (y, o) => y.koy(o[0], o[1], o[2], o[3], 1, 1, 1, 1, 1, 1, o[4] || 0);
    const d = new Kalip().sil(0.075, 0.06, 3.5, 0, 1.75, 0, 0x2b2e30, 3).sil(0.13, 0.11, 0.35, 0, 0.17, 0, 0x2b2e30, 3); ekle(d.geo(), pm, dir, duz, true);
    const k = new Kalip().sil(0.1, 0.075, 5.9, 0, 2.95, 0, 0x2b2e30, 3).kutu(3.9, 0.1, 0.1, 1.9, 5.85, 0, 0x2b2e30, 3); ekle(k.geo(), pm, kol, duz, true);
    const b = new Kalip().kutu(0.3, 0.92, 0.2, 0, 0, -0.1, 0x0d0e0f, 1); for (let i = 0; i < 3; i++) b.ekle(new THREE.CylinderGeometry(0.125, 0.125, 0.16, 12, 1, true, -1.9, 3.8).rotateX(Math.PI / 2).translate(0, 0.29 - i * 0.29, 0.07), 0x0d0e0f, 1); ekle(b.geo(), parcaMat({ cift: true }), kutu, duz, true);
    const lm = new THREE.MeshBasicNodeMaterial(); lm.colorNode = attribute('ek', 'vec4').rgb; this.lamba = new Yigin(new THREE.CircleGeometry(0.105, 14).translate(0, 0, 0.012), lm, Math.min(this.isk.length, 1500) * 3 + 1); this.grup.add(this.lamba.m);
    this.isikIz = new BolgeIz(160); for (const o of this.isk) this.isikIz.ekle(o.x, o.z, o);
    const lk = new Kalip().sil(0.032, 0.032, 2.75, 0, 1.38, -0.03, 0x9a9da0, 3, 8); ekle(lk.geo(), pm, lev, duz, true);
    ekle(new THREE.PlaneGeometry(0.62, 0.62).translate(0, 2.45, 0.008), dokuMat(levhaDoku(), 4, 4, true), lev, duz); const arka = new Kalip().ekle(new THREE.CircleGeometry(0.29, 16).rotateY(Math.PI).translate(0, 2.45, 0.002), 0x8b8e91, 3); ekle(arka.geo(), pm, lev, duz);
    const c = document.createElement('canvas'); c.width = 2048; c.height = 4096; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; adlar.forEach((s, i) => { const X = (i % 4) * 512, Y = Math.floor(i / 4) * 64; x.fillStyle = '#f2f2ee'; x.fillRect(X, Y, 512, 64); x.fillStyle = '#12305e'; x.fillRect(X + 4, Y + 4, 504, 56); x.fillStyle = '#f5f5f2'; x.font = '600 38px "Archivo Variable", Arial'; x.fillText(s, X + 256, Y + 34, 480); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    ekle(new Kalip().sil(0.035, 0.035, 3, 0, 1.5, 0, 0x2b2e30, 3, 8).geo(), pm, isim, duz, true); const cift = new THREE.BufferGeometry(), a = new THREE.PlaneGeometry(1.25, 0.2).translate(0.66, 2.86, 0.012), e = new THREE.PlaneGeometry(1.25, 0.2).rotateY(Math.PI).translate(0.66, 2.86, -0.012); const kk = new Kalip().ekle(a).ekle(e).geo(); void cift; ekle(kk, dokuMat(t, 4, 64), isim, duz);
  }
  // 0 yeşil, 1 sarı, 2 kırmızı
  durum(u) { const g = u.g, Y = g.cift ? 17 : 26, K = g.cift ? 17 : 9, T = Y + K + 10, t = (this.t + g.t0) % T; if (u.faz === 0) return t < Y ? 0 : t < Y + 3 ? 1 : 2; const s = t - Y - 5; return s >= 0 && s < K ? 0 : s >= K && s < K + 3 ? 1 : 2; }
  guncelle(dt, p) {
    this.t += dt; const tik = Math.floor(this.t * 4);
    const hareket = p && (!this.sonLamba || Math.hypot(p.x - this.sonLamba.x, p.z - this.sonLamba.z) > 20);
    if (tik === this.sonTik && !hareket) return; this.sonTik = tik;
    if (p) this.sonLamba = { x: p.x, z: p.z };
    const l = this.lamba; l.bas();
    // Uzak lambalar çizilmez; durum() global simülasyon saatinden hesaplanır.
    const yakin = p ? [...this.isikIz.yakin(p.x, p.z, 340)].filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 340) : this.isk;
    for (const o of yakin) { const d = this.durum(o.u); for (let i = 0; i < 3; i++) { const acik = i === 2 - d, c = [[1, 0.05, 0.03], [1, 0.55, 0.05], [0.05, 1, 0.45]][i], g = acik ? 3.4 : 0.035; l.koy(o.x + Math.sin(o.a) * 0, o.y + 0.29 - i * 0.29, o.z, o.a, 1, 1, 1, c[0] * g, c[1] * g, c[2] * g, 0); } } l.bitir();
  }
}
