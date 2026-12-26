// Şehir trafiği: araçlar gerçek yol ağında yürür, ışıkta durur, öndekine ve oyuncuya çarpmamaya çalışır.
import * as THREE from 'three/webgpu';
import { uv, smoothstep } from 'three/tsl';
import { Yigin } from '../dunya/yigin.js';
import { BolgeIz } from '../dunya/bolgeler.js';
import { camMat, agirTeker, TIPLER, govde, teker, taksiTabela, aracMat } from './arac-model.js';
import { rast } from '../dunya/dokular.js';

const f = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const TAKSI = f('#f2b705'), TURKUAZ = f('#2fa6b5'), BUS = f('#f2b800'), DOLMUS = f('#69b7d8');
const RENK = [['#e9e9e6', 30], ['#c3c6c8', 14], ['#7d8286', 13], ['#17181a', 17], ['#3a3f45', 8], ['#7a1518', 6], ['#1c3557', 6], ['#b9b09c', 3], ['#29402f', 2]].map(([c, a]) => [f(c), a]);
const sec = (l, r) => { let t = l.reduce((s, q) => s + q[1], 0) * r; for (const q of l) if ((t -= q[1]) <= 0) return q[0]; return l[0][0]; };
const CINS = [['taksi', 21], ['sedan', 16], ['steysin', 5], ['hatch', 18], ['kucuk', 6], ['suv', 10], ['minivan', 9], ['panel', 6], ['minibus', 5], ['otobus', 5]];
const IZ = 14;

export class Trafik {
  constructor(h, carp, isaret, paket) {
    Object.assign(this, { h, carp, isaret }); this.r = rast(5150); this.l = []; this.grup = new THREE.Group(); this.hedef = 105; this.carpan = 1; this.engel = []; this.korna = null;
    // yol ağı
    this.uy = h.yollar.map(y => y.s <= 3 && y.L > 1 && !(y.alt && y.L > 300) && (y.t ? y.w >= 2.9 : y.w >= 5)); this.cikis = new Map();
    const ek = (d, y, yon) => (this.cikis.get(d) || this.cikis.set(d, []).get(d)).push([y, yon]);
    h.yollar.forEach((y, i) => { if (!this.uy[i]) return; ek(y.a, y, 1); if (!y.t) ek(y.b, y, -1); });
    // çıkmaza giren yolları ele
    for (let tur = 0; tur < 12; tur++) for (const [d, l] of this.cikis) this.cikis.set(d, l.filter(([y, yon]) => { const u = yon > 0 ? y.b : y.a, o = (this.cikis.get(u) || []).filter(([z]) => z !== y); return o.length > 0 || y.s < 2; }));
    // Doğum adaylarını yolun tamamı yerine mekânsal olarak indeksle.
    this.dogum = new BolgeIz(160);
    for (const [, l] of this.cikis) for (const [y, yon] of l) {
      const adim = 40 / [3, 2.6, 1.6, 0.35][y.s];
      for (let bas = 0; bas < y.L; bas += adim) {
        const son = Math.min(y.L, bas + adim), orta = (bas + son) * 0.5;
        const q = h.yolNokta(y, yon > 0 ? orta : y.L - orta);
        this.dogum.ekle(q.x, q.z, { y, yon, bas, son });
      }
    }
    const mat = aracMat(), isikli = this.isikli = aracMat(0.13); this.mat = mat; this.y = {}; this.cam = {}; const cm = camMat(); for (const t in TIPLER) { if (TIPLER[t].paket) { this.y[t] = this._yig(paket.geo[t], paket.mat, 200, true); continue; } const g = govde(t), n = t === 'otobus' ? 40 : 160; this.y[t] = this._yig(g.geo, t === 'otobus' ? isikli : mat, n, true); this.cam[t] = this._yig(g.cam, cm, n); this.cam[t].m.renderOrder = 5; }
    this.tek = this._yig(teker().geo(), mat, 500, true); this.atek = this._yig(agirTeker().geo(), mat, 500, true); this.ptek = paket.teker.map(g => this._yig(g, paket.mat, 1300, true)); this.tab = this._yig(taksiTabela().geo(), mat, 260); this.iz = new Map();
    { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), u = uv().sub(0.5).abs().mul(2); m.opacityNode = smoothstep(1, 0.62, u.x).mul(smoothstep(1, 0.86, u.y)).mul(0.62); m.fog = false; this.golge = new Yigin(g, m, 620); this.golge.m.receiveShadow = false; this.golge.m.renderOrder = 2; this.golge.m.layers.set(1); this.grup.add(this.golge.m); }
    this._parkKur();
    this.parkIz = new BolgeIz(160); for (const o of this.park) this.parkIz.ekle(o.x, o.z, o);
  }
  _yig(g, m, n, golge) { const y = new Yigin(g, m, n, golge); y.m.layers.set(1); this.grup.add(y.m); return y; }

  // Kaldırım kenarına park etmiş araçlar
  _parkKur() {
    const h = this.h, r = rast(77), P = this.park = [];
    for (const y of h.yollar) {
      if (y.s > 3 || y.s < 2 || !y.t || y.w < 4.6 || y.L < 22 || y.rampa || y.alt) continue; y.park = 1;
      for (let L = 9; L < y.L - 11; L += 5.6 + r() * 1.6) { if (r() < 0.3) continue; const q = h.yolNokta(y, L, y.w / 2 - 0.98); if (h.kopru(q.x, q.z) !== null || h.baskaYolda(q.x, q.z, y, q.dx, q.dz, 3) || h.cizgiGecit.some(c => Math.hypot(c[0] - q.x, c[1] - q.z) < 6) || this.carp.daire(q.x, q.z, 1)) continue;
        const t = sec([['sedan', 4], ['steysin', 1.5], ['hatch', 4.5], ['kucuk', 1.5], ['suv', 3], ['minivan', 2], ['panel', 1]], r()), T = TIPLER[t], a = Math.atan2(q.dx, q.dz) + (r() - 0.5) * 0.05; P.push({ t, x: q.x, z: q.z, a, renk: sec(RENK, r()), s: Math.floor(r() * 900) });
        const S = Math.sin(a), C = Math.cos(a), W = T.W / 2 - 0.05, B = T.L / 2 - 0.05, k = [[W, B], [W, -B], [-W, -B], [-W, B]].map(([u, v]) => [q.x + C * u + S * v, q.z - S * u + C * v]), us = h.yuzey(q.x, q.z) + T.H; for (let i = 0; i < 4; i++) this.carp.ekle(...k[i], ...k[(i + 1) % 4], us); }
    }
  }
  _serit(y, yon) { if (y.park) return 1; const ser = Math.max(1, y.t ? y.n || 1 : Math.floor((y.n || 2) / 2)); return ser; }
  _yan(y, yon, s) { // şeridin yol ortasından sağa uzaklığı (gidiş yönüne göre)
    if (y.t) { if (y.park) return -0.98; const n = y.n || 1, W = y.w - 0.6; return -W / 2 + W / n * (Math.min(s, n - 1) + 0.5); } const n = this._serit(y, yon), W = y.w / 2 - 0.3; return W / n * (Math.min(s, n - 1) + 0.5) + 0.1;
  }
  _nokta(y, yon, L, s) { const q = this.h.yolNokta(y, yon > 0 ? L : y.L - L, this._yan(y, yon, s) * yon); return { x: q.x, z: q.z, dx: q.dx * yon, dz: q.dz * yon }; }
  _dogur(p, ilk) {
    const r = this.r;
    // 50 m hareket toleransı ile yakındaki adayları tekrar kullan; bütün İstanbul'u tarama.
    if (!this.dogumSon || Math.hypot(p.x - this.dogumSon.x, p.z - this.dogumSon.z) > 50) {
      this.dogumSon = { x: p.x, z: p.z }; this.dogumYakin = [...this.dogum.yakin(p.x, p.z, 450)];
    }
    const D = this.dogumYakin; if (!D.length) return;
    for (let k = 0; k < 100; k++) {
      const { y, yon, bas, son } = D[Math.floor(r() * D.length)]; const L = bas + r() * (son - bas), s = Math.floor(r() * this._serit(y, yon)), q = this._nokta(y, yon, L, s), d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 330 || d < (ilk ? 26 : 150)) continue;
      let c = sec(CINS, r()); if (c === 'otobus' && y.s > 1) c = 'sedan'; if (c === 'minibus' && y.s > 2) c = 'hatch'; const t = c === 'taksi' ? (r() < 0.8 ? 'sedan' : 'minivan') : c, T = TIPLER[t]; if (this.l.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 6 + (T.L + o.T.L) / 2) || this.engel.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 12)) continue;
      const renk = c === 'taksi' ? (r() < 0.12 ? TURKUAZ : TAKSI) : c === 'otobus' ? BUS : c === 'minibus' ? DOLMUS : c === 'panel' ? RENK[0][0] : sec(RENK, r());
      const o = { t, T, taksi: c === 'taksi', renk, x: q.x, z: q.z, a: Math.atan2(q.dx, q.dz), v: 5, y: this.h.ayak(q.x, q.z, y.alt || y.rampa ? -9 : undefined), yol: y, yon, L, s, son: null, dur: null, bek: 0, gec: 0, huy: 0.82 + r() * 0.4, don: 0, tek: 0, tohum: Math.floor(r() * 900), fren: 0, eg: 0, sars: 0 }; this.l.push(o); return;
    }
  }
  _ilerlet(o) { // yoldaki hedef noktayı bir adım öteye taşı
    const y = o.yol, eski = o.L; o.L += 0.6; const L = this.isaret.yolIsik.get(y.no); if (L) for (const u of L) { const l = o.yon > 0 ? u.L : y.L - u.L; if (u.yon === o.yon && l > 0.5 && l >= eski && l < o.L) o.dur = u; }
    if (o.L < y.L) return true; const d = o.yon > 0 ? y.b : y.a, s = this._nokta(y, o.yon, y.L, o.s), sec_ = []; for (const [z, yon] of this.cikis.get(d) || []) { if (z === y) continue; const q = this._nokta(z, yon, 0.1, 0), c = q.dx * s.dx + q.dz * s.dz; if (c < -0.6) continue; if (o.T.L > 6 && z.s > 2) continue; sec_.push([[z, yon], [5, 4, 3, 1.1][z.s] * (0.35 + Math.max(0, c + 0.4))]); }
    if (!sec_.length) return false; const [z, yon] = sec(sec_, this.r()); o.L = 0; const n0 = this._serit(y, o.yon), n1 = this._serit(z, yon); o.s = n1 === n0 ? o.s : Math.min(n1 - 1, Math.floor((o.s + 0.5) / n0 * n1)); if (this.r() < 0.15) o.s = Math.floor(this.r() * n1); o.yol = z; o.yon = yon; return true;
  }
  guncelle(dt, p, engeller) { // engeller: [{x, z, r, dx, dz, v, oyuncu}]
    const l = this.l, h = this.h; this.engel = engeller; const hedef = Math.round(this.hedef * this.carpan);
    if (this.ilk === undefined) { this.ilk = 1; for (let i = 0; i < hedef; i++) this._dogur(p, true); } else if (l.length < hedef) this._dogur(p, false);
    // komşuluk ızgarası
    const iz = this.iz; iz.clear(); const koy = (x, z, o) => { const k = Math.floor(x / IZ) * 10007 + Math.floor(z / IZ); const a = iz.get(k); a ? a.push(o) : iz.set(k, [o]); };
    for (const o of l) koy(o.x, o.z, o); for (const e of engeller) koy(e.x, e.z, e);
    for (let i = l.length - 1; i >= 0; i--) {
      const o = l[i], T = o.T, d = Math.hypot(o.x - p.x, o.z - p.z); if (d > 370 || o.sil || (l.length > hedef + 4 && d > 200)) { l.splice(i, 1); continue; }
      const bak = Math.max(T.L * 0.72, 3.6 + o.v * 0.42); let q = this._nokta(o.yol, o.yon, o.L, o.s), say = 0; while (Math.hypot(q.x - o.x, q.z - o.z) < bak && say++ < 30) { if (!this._ilerlet(o)) { o.sil = 1; break; } q = this._nokta(o.yol, o.yon, Math.min(o.L, o.yol.L), o.s); }
      const S = Math.sin(o.a), C = Math.cos(o.a), hx = q.x - o.x, hz = q.z - o.z, H = Math.hypot(hx, hz) || 1, fr = (hx * S + hz * C) / H, sa = (hx * C - hz * S) / H; // sola artı
      const egr = 2 * sa / H, enV = (o.yol.hiz ? Math.min(o.yol.hiz, 60) / 3.6 : [13.5, 12, 10, 6.5][o.yol.s]) * o.huy; let v0 = Math.min(enV, Math.sqrt(3.2 / Math.max(0.004, Math.abs(egr)))); if (fr < 0.2) v0 = Math.min(v0, 2.5);
      // öndeki engel
      let bos = 999, on = 0; const R = Math.min(34, 8 + o.v * 2.2 + T.L / 2), ci = Math.floor(o.x / IZ), cj = Math.floor(o.z / IZ), gr = Math.ceil(R / IZ);
      if (o.gec <= 0) for (let a = -gr; a <= gr; a++) for (let b = -gr; b <= gr; b++) { const L = iz.get((ci + a) * 10007 + cj + b); if (L) for (const e of L) { if (e === o) continue; const ex = e.x - o.x, ez = e.z - o.z, F = ex * S + ez * C; if (e.T && ex * ex + ez * ez < 3.4 && d > 45 && e.t) o.sil = 1; if (F < 0.5 || F > R || Math.abs((e.y ?? o.y) - o.y) > 3) continue; const m = Math.min(1, F / H), yan = ex * C - ez * S - sa * F * m * 0.85, ea = e.T ? Math.cos(e.a - o.a) : e.dx !== undefined ? e.dx * S + e.dz * C : 0, er = e.T ? Math.abs(ea) * e.T.W / 2 + Math.sqrt(1 - Math.min(1, ea * ea)) * e.T.L / 2 : e.r, eb = e.T ? Math.abs(ea) * e.T.L / 2 + Math.sqrt(1 - Math.min(1, ea * ea)) * e.T.W / 2 : e.r; if (Math.abs(yan) > T.W / 2 + er + (ea < -0.5 ? -0.15 : 0.28)) continue; if (ea < -0.5 && Math.abs(yan) > 1.25) continue; const g = F - T.L / 2 - eb; if (g < bos) { bos = g; on = (e.v || 0) * ea; if (e.oyuncu) o.onOyuncu = 1; else o.onOyuncu = 0; } } }
      // kırmızı ışık
      if (o.dur) { const u = o.dur, F = (u.x - o.x) * u.dx + (u.z - o.z) * u.dz; if (F < T.L / 2 - 1.5 || F > 60) { if (F < 0) o.dur = null; } else { const s = this.isaret.durum(u), g = F - T.L / 2 - 1.6; if ((s === 2 || (s === 1 && g > o.v * 1.1)) && g < bos) { bos = Math.max(0, g); on = 0; } } }
      let iv; if (o.sars > 0) { o.sars -= dt; iv = -9; } else { const s0 = 1.7, st = s0 + Math.max(0, o.v * 1.15 + o.v * (o.v - on) / 5.2); iv = 2.1 * (1 - Math.pow(o.v / Math.max(0.5, v0), 4) - (bos < 900 ? (st / Math.max(0.25, bos)) ** 2 : 0)); iv = Math.max(-8, Math.min(2.2, iv)); }
      const es = o.v; o.v = Math.max(0, o.v + iv * dt); if (o.v < 0.25 && iv < 0) o.v = 0; o.fren = iv < -0.6 || o.v < 0.3 ? 1 : 0;
      if (o.v < 0.3 && bos < 6 && !(o.dur && this.isaret.durum(o.dur) === 2)) { o.bek += dt; if (o.bek > 5 && o.onOyuncu && !o.kr) { o.kr = 1; this.kornaCal?.(o, d); } if (o.bek > 9 + o.huy * 4 && !o.onOyuncu) { o.gec = 2.2; o.bek = 0; } } else { o.bek = Math.max(0, o.bek - dt * 2); if (!o.bek) o.kr = 0; } o.gec -= dt;
      // direksiyon: hedefe kıvrıl
      const D = T.aks[1] - T.aks[0], w = Math.max(-0.62, Math.min(0.62, Math.atan(egr * D))); o.don += (w - o.don) * Math.min(1, dt * 7); o.a += o.v * Math.tan(o.don) / D * dt; o.x += Math.sin(o.a) * o.v * dt; o.z += Math.cos(o.a) * o.v * dt; o.tek += o.v * dt / T.r; o.eg += ((o.v - es) / Math.max(dt, 1e-3) * -0.006 - o.eg) * Math.min(1, dt * 6);
    }
  }
  // Oyuncunun arabası ya da kendisi (daireler) trafikle çarpışsın
  it(x, z, r, y) { for (const o of this.ekler ? [...this.l, ...this.ekler] : this.l) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > 9 || Math.abs(dz) > 9 || Math.abs(o.y - y) > 2.5) continue; const S = Math.sin(o.a), C = Math.cos(o.a), f = dx * S + dz * C, s = dx * C - dz * S, W = o.T.W / 2, L = o.T.L / 2, nf = Math.max(-L, Math.min(L, f)), ns = Math.max(-W, Math.min(W, s)); let ef = f - nf, es = s - ns, d = Math.hypot(ef, es); if (d >= r) continue; if (d < 1e-4) { if (W - Math.abs(s) < L - Math.abs(f)) { es = Math.sign(s) || 1; ef = 0; d = -(W - Math.abs(s)); } else { ef = Math.sign(f) || 1; es = 0; d = -(L - Math.abs(f)); } } else { ef /= d; es /= d; } const k = r - d, nx = ef * S + es * C, nz = ef * C - es * S; return [nx * k, nz * k, nx, nz, o]; } return null; }
  ciz(p, dt) {
    for (const t in this.y) { this.y[t].bas(); this.cam[t]?.bas(); } this.tek.bas(); this.atek.bas(); for (const q of this.ptek) q.bas(); this.tab.bas(); this.golge.bas(); const h = this.h, M = this.M || (this.M = new THREE.Matrix4()), A = this.A || (this.A = new THREE.Matrix4()), B = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3();
    const bir = (o, hareket) => {
      const T = TIPLER[o.t], S = Math.sin(o.a), C = Math.cos(o.a); let kal = o.kal || 0, yat = o.yat || 0;
      if (hareket || o.y === undefined) { const Y = (u, v) => h.ayak(o.x + C * u + S * v, o.z - S * u + C * v, o.y), a = T.aks[1], b = T.aks[0], on = Y(0, a), ar = Y(0, b), sl = Y(T.W * 0.42, 0), sg = Y(-T.W * 0.42, 0), k = dt && hareket ? Math.min(1, dt * 12) : 1; const y = Math.max(-5, on + (ar - on) * (a / (a - b))); o.y = o.y === undefined ? y : o.y + (y - o.y) * k; const kk = Math.atan2(on - ar, a - b), yy = Math.atan2(sl - sg, T.W * 0.84); o.kal = kal += (Math.max(-0.3, Math.min(0.3, kk)) - kal) * k; o.yat = yat += (Math.max(-0.2, Math.min(0.2, yy)) - yat) * k; }
      E.set(-kal + (o.eg || 0), o.a, yat); M.makeRotationFromEuler(E); M.setPosition(o.x, o.y, o.z); this.y[o.t].koyM(M, ...o.renk, o.tohum % 997 + (o.fren ? 0.5 : 0) || 0); this.cam[o.t]?.koyM(M, 1, 1, 1, 0); if (o.taksi) { B.makeTranslation(0, T.H + 0.02, T.H > 1.7 ? 0 : -0.05); A.multiplyMatrices(M, B); this.tab.koyM(A, 1, 1, 1, 0); }
      const d = Math.hypot(o.x - p.x, o.z - p.z); if (d > 110) return; B.makeScale(T.W * 1.16, 1, T.L * 1.05); B.setPosition(0, 0.035, 0); A.multiplyMatrices(M, B); this.golge.koyM(A, 1, 1, 1, 0); for (const z of T.aks) for (const s of [-1, 1]) { E.set(o.tek || 0, z > 0 ? (o.don || 0) : 0, 0, 'YXZ'); if (s < 0) { E.y += Math.PI; E.x = -E.x; } B.makeRotationFromEuler(E); B.scale(V.set(T.paket ? T.r : 0.115 * (T.H > 3 ? 1.35 : 1), T.r, T.r)); B.setPosition(s * (T.iz || T.W / 2 - 0.125), T.r, z); A.multiplyMatrices(M, B); (T.paket ? this.ptek[T.tek] : T.H > 2.6 ? this.atek : this.tek).koyM(A, 1, 1, 1, 0); }
    };
    for (const o of this.l) bir(o, true);
    if (!this.pson || Math.hypot(p.x - this.pson.x, p.z - this.pson.z) > 25) { this.pson = { x: p.x, z: p.z }; this.pyak = [...this.parkIz.yakin(p.x, p.z, 215)].filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 215); }
    for (const o of this.pyak) bir(o, false);
    for (const t in this.y) { this.y[t].bitir(); this.cam[t]?.bitir(); } this.tek.bitir(); this.atek.bitir(); for (const q of this.ptek) q.bitir(); this.tab.bitir(); this.golge.bitir();
  }
}
