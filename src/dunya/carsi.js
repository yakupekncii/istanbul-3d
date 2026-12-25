// Kapalıçarşı: haritadaki sokakların üstüne boyalı tonozlar, iki yanda dükkânlar, dışta taş duvar, kapılar ve kiremit çatı.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, floor, mod, mix, step, positionWorld, normalWorld, hash, fract, smoothstep } from 'three/tsl';
import { Yigin, Kalip, parcaMat, turu } from './yigin.js';
import { K, rast } from './dokular.js';
import { gece, yatayNormal, sokakIsigi } from './ortak.js';
import { Torba, donel, kubbe } from './binalar.js';
import { P } from './cephe.js';
import { D, TUR_ADI, malDoku, dukkanKalip, hazirAd, hazirSay, tabelaTahta, TB } from './carsi-dukkan.js';

const GOZ = 4.5, DAM = 6.4, KUME = 70, SICAK = vec3(1, 0.83, 0.6);
const KREM = [0.93, 0.9, 0.83];

// ---- boyalı yüzeyler ----
const doku = (w, h, ciz, tekrar = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; ciz(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; if (tekrar) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const eskit = (x, w, h, n, r) => { for (let i = 0; i < n; i++) { const X = r() * w, Y = r() * h, R = 20 + r() * 110, g = x.createRadialGradient(X, Y, 0, X, Y, R), k = r() < 0.5; g.addColorStop(0, k ? 'rgba(255,250,235,.10)' : 'rgba(70,50,25,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); } };
const yaprak = (x, X, Y, a, L, renk) => { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = renk; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.35, -L * 0.24, L, 0); x.quadraticCurveTo(L * 0.35, L * 0.24, 0, 0); x.fill(); x.restore(); };
function orgu(x, w, h, s) { // fotoğraflardaki lacivert zemin, kırmızı ve beyaz yapraklı kafes
  x.fillStyle = '#28306f'; x.fillRect(0, 0, w, h); for (let j = -1; j <= h / s + 1; j++) for (let i = -1; i <= w / s + 1; i++) { const X = i * s + (j & 1 ? s / 2 : 0), Y = j * s; for (const [a, R] of [[0.62, '#ece4d0'], [Math.PI - 0.62, '#ece4d0'], [-0.62, '#a02733'], [Math.PI + 0.62, '#a02733']]) yaprak(x, X, Y, a, s * 0.56, R); x.fillStyle = '#ece4d0'; x.beginPath(); x.arc(X, Y, s * 0.07, 0, 7); x.fill(); }
}
function tonozDoku() { // yatay: bir göz (4,5 m), dikey: tonozun bir yanından öbürüne
  return doku(1024, 1536, (x, w, h) => {
    const r = rast(3); x.fillStyle = '#e2d6b8'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ebe4d2'); g.addColorStop(0.24, '#e3d5b0'); g.addColorStop(0.5, '#dcc693'); g.addColorStop(0.76, '#e3d5b0'); g.addColorStop(1, '#ebe4d2'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // kemer boyunca desenli kuşak
    for (const X of [0, w]) { x.save(); x.beginPath(); x.rect(X - 104, 0, 208, h); x.clip(); x.translate(X - 104, 0); orgu(x, 208, h, 52); x.restore(); } for (const X of [104, w - 104]) { x.fillStyle = '#f0e8d4'; x.fillRect(X - 5, 0, 10, h); } for (const [X, k] of [[122, 4], [w - 122, 4], [146, 2.5], [w - 146, 2.5]]) { x.fillStyle = k > 3 ? '#8f2630' : '#28306f'; x.fillRect(X - k / 2, 0, k, h); }
    for (let y = 24; y < h; y += 48) for (const X of [134, w - 134]) { x.fillStyle = '#28306f'; x.beginPath(); x.arc(X, y, 5, 0, 7); x.fill(); }
    // tepede madalyon, iki yanda küçük süsler
    const mad = (X, Y, R) => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; yaprak(x, X + Math.cos(a) * R * 0.35, Y + Math.sin(a) * R * 0.35, a, R * 0.62, i % 2 ? '#28306f' : '#8f2630'); } for (const [q, c, l] of [[1.04, '#28306f', 5], [0.4, '#28306f', 4], [0.3, '#8f2630', 6]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.arc(X, Y, R * q, 0, 7); x.stroke(); } for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; x.fillStyle = '#8f2630'; x.beginPath(); x.arc(X + Math.cos(a) * R * 1.14, Y + Math.sin(a) * R * 1.14, 5, 0, 7); x.fill(); } };
    mad(w / 2, h / 2, 128); for (const y of [h * 0.31, h * 0.69]) for (const s of [-1, 1]) { yaprak(x, w / 2, y, s > 0 ? 0 : Math.PI, 190, '#6d2a4a'); yaprak(x, w / 2 + s * 60, y, s > 0 ? -0.5 : Math.PI + 0.5, 90, '#28306f'); yaprak(x, w / 2 + s * 60, y, s > 0 ? 0.5 : Math.PI - 0.5, 90, '#28306f'); }
    // etek kuşağı ve iki yandaki kemerli tepe pencereleri
    for (const y of [0, h]) { x.fillStyle = '#28306f'; x.fillRect(0, y ? h - 26 : 12, w, 14); for (let i = 0; i < w; i += 32) yaprak(x, i, y ? h - 34 : 34, y ? -1.2 : 1.2, 26, '#8f2630'); }
    for (const y of [h * 0.17, h * 0.83]) { x.fillStyle = '#28306f'; x.beginPath(); x.roundRect(w / 2 - 58, y - 104, 116, 208, 58); x.fill(); x.fillStyle = '#f4eedd'; x.beginPath(); x.roundRect(w / 2 - 46, y - 92, 92, 184, 46); x.fill(); x.fillStyle = '#fdfdfb'; x.beginPath(); x.roundRect(w / 2 - 34, y - 80, 68, 160, 34); x.fill(); x.strokeStyle = '#8d8a80'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, y - 80); x.lineTo(w / 2, y + 80); x.moveTo(w / 2 - 34, y - 20); x.lineTo(w / 2 + 34, y - 20); x.moveTo(w / 2 - 34, y + 34); x.lineTo(w / 2 + 34, y + 34); x.stroke(); }
    eskit(x, w, h, 90, r);
  });
}
const alinDoku = () => doku(1024, 1024, (x, w, h) => { orgu(x, w, h, 128); eskit(x, w, h, 60, rast(5)); });
const duvarDoku = () => doku(1024, 512, (x, w, h) => { const r = rast(8); x.fillStyle = '#e2d9c3'; x.fillRect(0, 0, w, h); x.fillStyle = '#28306f'; x.fillRect(0, 70, w, 5); x.fillRect(0, 168, w, 5); x.fillStyle = '#8f2630'; x.fillRect(0, 80, w, 3); x.fillRect(0, 160, w, 3); for (let i = 0; i < 8; i++) { const X = 64 + i * 128; for (const s of [-1, 1]) { yaprak(x, X, 121, s > 0 ? 0 : Math.PI, 56, i % 2 ? '#28306f' : '#8f2630'); yaprak(x, X, 121, s * 0.9 - Math.PI / 2, 30, '#6d2a4a'); yaprak(x, X, 121, s * 0.9 + Math.PI / 2, 30, '#6d2a4a'); } } eskit(x, w, h, 60, r); });

// Çarşının içi gökten az, lambalardan çok ışık alır
const icMat = (renk, ek = {}) => { const m = new THREE.MeshStandardNodeMaterial({ side: ek.cift ? THREE.DoubleSide : THREE.FrontSide }); m.colorNode = renk; m.roughnessNode = ek.puruz || float(0.85); m.aoNode = float(ek.ao ?? 0.5); m.emissiveNode = renk.mul(SICAK).mul(mix(float(ek.isik ?? 0.32), float((ek.isik ?? 0.32) * 0.75), gece)).add(ek.fazla || vec3(0)); return m; };

// ---- kırpılan yüzeyler ----
class Yuzey { // köşe: [x, y, z, u, v]
  constructor() { this.m = new Map(); }
  _al(x, z) { const k = Math.floor(x / KUME) + ',' + Math.floor(z / KUME); return this.m.get(k) || this.m.set(k, { p: [], n: [], u: [], i: [] }).get(k); }
  cok(l, N) { if (l.length < 3) return; const t = this._al(l[0][0], l[0][2]), o = t.p.length / 3; for (const q of l) { t.p.push(q[0], q[1], q[2]); t.n.push(...N); t.u.push(q[3], q[4]); } // yüz normale baksın
    const [a, b, c] = l, x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), d = x * N[0] + y * N[1] + z * N[2] > 0; for (let i = 2; i < l.length; i++) d ? t.i.push(o, o + i - 1, o + i) : t.i.push(o, o + i, o + i - 1); }
  kur(mat, grup, golge = false) { for (const t of this.m.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2)); g.setIndex(t.i); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = golge; m.userData.uzak = 230; grup.add(m); } }
}

export function carsiKur(h, dk, dunya, adlar, carp) {
  const c = h.carsi, grup = new THREE.Group(); if (!c) return grup;
  const cephe = dunya.cephe, r = rast(1461), kapali = c.sokak.filter(s => !s.acik), zem = (x, z) => h.zemin(x, z) + 0.05;
  for (const s of c.sokak) { s.kt = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < s.p.length; i += 2) { s.kt[0] = Math.min(s.kt[0], s.p[i] - s.w); s.kt[1] = Math.min(s.kt[1], s.p[i + 1] - s.w); s.kt[2] = Math.max(s.kt[2], s.p[i] + s.w); s.kt[3] = Math.max(s.kt[3], s.p[i + 1] + s.w); } }
  const yakin = (x0, z0, x1, z1, haric) => kapali.filter(s => s !== haric && s.kt[0] < x1 && s.kt[2] > x0 && s.kt[1] < z1 && s.kt[3] > z0);
  // Nokta sokağın boşluğunun ne kadar içinde (artı: içinde)
  const ic = (s, x, y, z) => { const e = h.carsiYer(s, x, z), W = s.w / 2, yan = W - e.d, uc = e.u + 0.05; if (s.acik) return Math.min(yan, uc); if (yan <= 0) return yan; return Math.min(yan, uc, zem(e.x, e.z) + s.hs + s.r * Math.sqrt(Math.max(0, 1 - (e.d / W) ** 2)) - y); };
  const kirp = (l, ds, pay = 0) => { for (const s of ds) { if (l.length < 3) return l; const f = l.map(q => ic(s, q[0], q[1], q[2]) + pay); if (f.every(v => v <= 0)) continue; const y = []; l.forEach((a, i) => { const j = (i + 1) % l.length, b = l[j], fa = f[i], fb = f[j]; if (fa <= 0) y.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); y.push(a.map((v, k) => v + (b[k] - v) * t)); } }); l = y; } return l; };

  // ---- tonozlar, kemerler, alınlar ----
  const ton = new Yuzey(), kem = new Yuzey(), aln = new Yuzey(), demir = [], fener = [], isiklik = [], N = 14, cati = new Torba(), h0 = [];
  for (const s of kapali) {
    const W = s.w / 2, dugum = []; // eksen boyunca kesitler: köşelerde gönyeli
    const kesit = L => { let k = s.par.findIndex(q => L <= q.bas + q.l + 1e-6); if (k < 0) k = s.par.length - 1; const q = s.par[k], t = Math.min(q.l, Math.max(0, L - q.bas)); let nx = -q.dz, nz = q.dx, m = 1; for (const [o, u] of [[s.par[k - 1], t], [s.par[k + 1], q.l - t]]) if (o && u < 0.02) { nx = -q.dz - o.dz; nz = q.dx + o.dx; const g = Math.hypot(nx, nz) || 1; nx /= g; nz /= g; m = 1 / Math.max(0.5, Math.abs(nx * -q.dz + nz * q.dx)); } const x = q.ax + q.dx * t, z = q.az + q.dz * t; return { x, z, nx: nx * m, nz: nz * m, dx: q.dx, dz: q.dz, y: zem(x, z), L }; };
    const b0 = s.kapi[0] ? 0.55 : 0, b1 = s.L - (s.kapi[1] ? 0.55 : 0), Ls = new Set([b0, b1]); for (let L = b0; L < b1; L += 1.125) Ls.add(L); for (const q of s.par) if (q.bas > b0 && q.bas < b1) Ls.add(q.bas); const G = Math.max(1, Math.round(s.L / GOZ)), GL = s.L / G; const ls = [...Ls].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 0.02); for (const L of ls) dugum.push(kesit(L));
    const nok = (q, i, ic_ = 0) => { const a = Math.PI * i / N, d = -Math.cos(a) * (W - ic_), y = q.y + s.hs + Math.sin(a) * (s.r - ic_); return [q.x + q.nx * d, y, q.z + q.nz * d]; };
    for (let j = 1; j < dugum.length; j++) { const A = dugum[j - 1], B = dugum[j], ds = yakin(Math.min(A.x, B.x) - W, Math.min(A.z, B.z) - W, Math.max(A.x, B.x) + W, Math.max(A.z, B.z) + W, s);
      for (let i = 0; i < N; i++) { const a = Math.PI * (i + 0.5) / N, n = [Math.cos(a) * A.nx, -Math.sin(a), Math.cos(a) * A.nz], g = Math.hypot(...n); ton.cok(kirp([[...nok(A, i), A.L / GL, i / N], [...nok(B, i), B.L / GL, i / N], [...nok(B, i + 1), B.L / GL, (i + 1) / N], [...nok(A, i + 1), A.L / GL, (i + 1) / N]], ds), n.map(v => v / g)); }
      // çatı: iki yana eğimli kiremit
      const mah = Math.max(s.hs + s.r + 1, 7.9), e = W + 1; for (const y of [-1, 1]) { const g = Math.hypot(e, mah - 6.2), nn = [A.nx * y * (mah - 6.2) / g, e / g, A.nz * y * (mah - 6.2) / g], V = (q, d) => [q.x + q.nx * d * y, q.y + 6.2 + (mah - 6.2) * (1 - d / e), q.z + q.nz * d * y, q.L / 4, (e - d) * g / e / 4]; for (let k = 0; k < 5; k++) { const d0 = e * (1 - k / 5), d1 = e * (1 - (k + 1) / 5), l = kirp([V(A, d0), V(B, d0), V(B, d1), V(A, d1)], ds), o = cati.p.length / 3; if (l.length < 3) continue; for (const v of l) cati.nokta(v[0], v[1], v[2], ...nn, v[3], v[4], [1, 1, 1], K.KIREMIT, 7, 20); for (let i = 2; i < l.length; i++) y > 0 ? cati.i.push(o, o + i - 1, o + i) : cati.i.push(o, o + i, o + i - 1); } }
    }
    for (let g = 0; g <= G; g++) { // göz araları: çıkıntılı kemer, gergi demiri, fener
      const L = g * GL, A = kesit(Math.max(0, L - 0.24)), B = kesit(Math.min(s.L, L + 0.24)), M = kesit(L), ds = yakin(M.x - W - 1, M.z - W - 1, M.x + W + 1, M.z + W + 1, s), bos = [0, N].some(i => { const q = nok(M, i, 0.1); return ds.some(o => ic(o, q[0], q[1] + 0.05, q[2]) > -0.25); }); // yan sokağın ağzına denk gelen kemer konmaz
      for (let i = 0; i < N && !bos; i++) { const a = Math.PI * (i + 0.5) / N, n = [Math.cos(a) * M.nx, -Math.sin(a), Math.cos(a) * M.nz], u0 = i / N * 6, u1 = (i + 1) / N * 6; kem.cok(kirp([[...nok(A, i, 0.13), u0, 0.05], [...nok(B, i, 0.13), u0, 0.45], [...nok(B, i + 1, 0.13), u1, 0.45], [...nok(A, i + 1, 0.13), u1, 0.05]], ds), n); for (const [q, y] of [[A, -1], [B, 1]]) kem.cok(kirp([[...nok(q, i, 0.13), u0, 0], [...nok(q, i), u0, 0.13], [...nok(q, i + 1), u1, 0.13], [...nok(q, i + 1, 0.13), u1, 0]], ds), [M.dx * y, 0, M.dz * y]); }
      if (!ds.some(o => ic(o, M.x, M.y + 1, M.z) > -0.3) && g && g < G) demir.push([M.x, M.y + s.hs + 0.1, M.z, Math.atan2(-M.nz, M.nx), s.w]); if (g < G) { const F = kesit(L + GL / 2); fener.push([F.x, F.y + s.hs + 0.25, F.z, s.r]); const mah = Math.max(s.hs + s.r + 1, 7.9), eg = Math.atan2(mah - 6.2, W + 1); if (!ds.some(o => ic(o, F.x, F.y + 1, F.z) > -1)) for (const y of [-1, 1]) isiklik.push([F.x + F.nx * y * W * 0.55, F.y + mah - Math.tan(eg) * W * 0.55 + 0.05, F.z + F.nz * y * W * 0.55, Math.atan2(F.nx * y, F.nz * y), eg]); }
    }
    // kapanan uçlarda desenli alın duvarı
    const halka = Math.hypot(s.p[0] - s.p.at(-2), s.p[1] - s.p.at(-1)) < 0.1;
    for (const e of [0, 1]) { if (s.kapi[e] || halka) continue; const q = kesit(e ? s.L : 0), ds = yakin(q.x - W - 1, q.z - W - 1, q.x + W + 1, q.z + W + 1, s), y = e ? -1 : 1, n = [q.dx * y, 0, q.dz * y]; for (let i = 0; i < N; i++) { const a = nok(q, i), b = nok(q, i + 1), da = -Math.cos(Math.PI * i / N) * W, db = -Math.cos(Math.PI * (i + 1) / N) * W, ks = 4; for (let k = 0; k < ks; k++) { const f = (v, t) => q.y - 0.3 + (v - q.y + 0.3) * t, t0 = k / ks, t1 = (k + 1) / ks, V = (p, d, t) => [p[0], f(p[1], t), p[2], d / 2.6, (f(p[1], t) - q.y) / 2.6]; aln.cok(kirp([V(a, da, t0), V(b, db, t0), V(b, db, t1), V(a, da, t1)], ds, 0.3), n); } } }
  }
  const td = tonozDoku(), tr = texture(td, uv()), pen = smoothstep(0.9, 0.97, tr.b); // yalnız tepe pencerelerinin camı bu kadar beyaz
  ton.kur(icMat(tr.rgb, { isik: 0.34, fazla: tr.rgb.mul(pen).mul(mix(float(2.2), float(0), gece)) }), grup); const ad = alinDoku(); aln.kur(icMat(texture(ad, uv()).rgb, { isik: 0.34 }), grup); kem.kur(icMat(texture(ad, vec2(uv().x, uv().y)).rgb.mul(0.95).add(0.02), { isik: 0.32 }), grup);

  // ---- duvarlar ve dükkânlar ----
  const duv = new Yuzey(), tas = new Torba(), dukkan = [], sokakta = (x, z) => { let en = null, ev = 0; for (const s of c.sokak) { if (x < s.kt[0] || x > s.kt[2] || z < s.kt[1] || z > s.kt[3]) continue; const e = h.carsiYer(s, x, z), v = s.w / 2 - e.d; if (v > ev && e.u > -0.1) { ev = v; en = s; } } return en; };
  const tasDuvar = (a, b, n, y0a, y0b, y1a, y1b, u) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = tas.p.length / 3, z = Math.min(zem(...a), zem(...b)); for (const [p, y, U] of [[a, y0a, u], [b, y0b, u + L / 12], [b, y1b, u + L / 12], [a, y1a, u]]) tas.nokta(p[0], y, p[1], n[0], 0, n[1], U, 0.005 + Math.max(0, y - z) * 0.012, KREM, K.KESME, 3, y - z); tas.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const hal of c.blok) {
    const n = hal.length / 2; for (let i = 0; i < n; i++) {
      const A = [hal[i * 2] / 100, hal[i * 2 + 1] / 100], B = [hal[(i + 1) % n * 2] / 100, hal[(i + 1) % n * 2 + 1] / 100], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.03) continue; const X = (B[0] - A[0]) / L, Z = (B[1] - A[1]) / L, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
      carp.ekle(...A, ...B, zem(mx, mz) + 6.2); let nx = Z, nz = -X, s = sokakta(mx + nx * 0.3, mz + nz * 0.3), dis = !s && !h.carsida(mx + nx * 0.3, mz + nz * 0.3); if (!s && !dis) { nx = -Z; nz = X; s = sokakta(mx + nx * 0.3, mz + nz * 0.3); dis = !s && !h.carsida(mx + nx * 0.3, mz + nz * 0.3); if (!s && !dis) continue; }
      // a -> b: dışarıdan bakınca soldan sağa
      const sol = nx * -Z + nz * X > 0, a = sol ? A : B, b = sol ? B : A, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, aci = Math.atan2(nx, nz), acik = dis || s.acik, at = u => [a[0] + ux * u, a[1] + uz * u], m = L < 2.5 ? 0 : Math.max(1, Math.floor(L / 3.05)), gw = m ? L / m : L, ust = (x, z) => acik ? zem(x, z) + DAM + 0.55 : zem(x, z) + s.hs + 0.75;
      const parca = (u0, u1, y0) => { const p = at(u0), q = at(u1), ya = y0 ?? zem(...p) - 0.6, yb = y0 ?? zem(...q) - 0.6; if (acik) return tasDuvar(p, q, [nx, nz], ya, yb, ust(...p), ust(...q), u0 / 12); const V = (P_, u, y) => { const t = zem(...P_) + s.hs; return [P_[0], y, P_[1], u / 4.4, 1 - (t + 0.35 - y) / 2.2]; }; duv.cok([V(p, u0, ya), V(q, u1, yb), V(q, u1, ust(...q)), V(p, u0, ust(...p))], [nx, 0, nz]); };
      if (!m) { parca(0, L); continue; }
      for (let j = 0; j < m; j++) {
        const u = (j + 0.5) * gw, [x, z] = at(u), y = zem(x, z), arka = [-1, 0, 1].every(k => { const [X_, Z_] = at(u + k * gw * 0.45), q = [X_ - nx * 1.3, Z_ - nz * 1.3]; return !sokakta(...q) && h.carsida(...q); }), on = !dis || !h.binalarda?.(x + nx, z + nz);
        if (!arka || !on || (dis && r() < 0.12)) { parca(j * gw, (j + 1) * gw); if (dis && on) cephe.ekle(P.TASKEMER, x, y + 3.2, z, aci, 0.85, ...KREM, Math.floor(r() * 9973)); continue; }
        parca(j * gw, (j + 1) * gw, y + 3.05); dukkan.push({ x, y, z, a: aci, g: gw / 3, s, dis }); if (dis) cephe.ekle(P.TASKEMER, x, y + 3.2, z, aci, 0.85, ...KREM, Math.floor(r() * 9973));
      }
    }
  }
  duv.kur(icMat(texture(duvarDoku(), uv()).rgb, { isik: 0.3 }), grup);
  // Sokağın adı ne satıldığını söyler; ötekiler karışık
  const AGIR = [[/Kuyumcu|Kalpakçılar|Terzi|Akikçi|Varakçı/, [0, 0, 0, 0, 0, 7, 8]], [/Halıcı|Takkeci|Zenneci/, [1, 1, 1, 6, 3, 7]], [/Yağlıkçı|Perdahçı|Keseci|Fesçi/, [6, 6, 6, 1, 3, 2, 4]], [/Sipahi|Kavaf|Yorgancı|Kürkçü|Bodrum|Parçacı/, [4, 4, 4, 6, 8]], [/Bedesten/, [3, 0, 2, 1, 3, 0]]], GENEL = [0, 1, 2, 3, 4, 5, 6, 6, 3, 2, 8];
  const gercek = [], tut = new Set(); for (const q of dukkan) { const l = (AGIR.find(([d]) => d.test(q.s?.ad || '')) || [0, GENEL])[1]; q.t = l[Math.floor(r() * l.length)]; q.n = hazirAd(q.t, r); }
  for (const [x, z, isim, tur] of adlar) { if (/marketplace|place_of_worship/.test(tur) || gercek.length + hazirSay >= TB[0] * TB[1]) continue; let en = null, ed = 12; for (const q of dukkan) { const d = Math.hypot(q.x - x, q.z - z); if (d < ed && !tut.has(q)) { ed = d; en = q; } } if (!en) continue; tut.add(en); en.t = TUR_ADI[tur] ?? D.CINI; en.n = hazirSay + gercek.length; gercek.push(isim); }
  const mal = malDoku(), tab = tabelaTahta(gercek), dm = (() => {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), R = attribute('renk', 'vec4'), e = attribute('ek', 'vec4'), n = e.w, t4 = turu(4), t5 = turu(5), t6 = turu(6), me = turu(3);
    const T = texture(tab, vec2(mod(n, TB[0]).add(uv().x).div(TB[0]), float(1).sub(floor(n.div(TB[0])).add(uv().y.oneMinus()).div(TB[1])))).rgb, M = texture(mal, uv()).rgb; const re = mix(mix(R.rgb, M.mul(e.rgb), t4), T, t6);
    m.colorNode = re; m.metalnessNode = me.mul(0.75); m.roughnessNode = mix(float(0.7), float(0.32), me); m.aoNode = float(0.55); m.emissiveNode = re.mul(SICAK).mul(mix(float(0.36), float(3.2), t5).add(t6.mul(0.25)).add(me.mul(0.25))); return m;
  })();
  const Y = {}, ek = new THREE.Group(); for (const t of Object.values(D)) for (const u of [0, 1]) { const y = Y[t * 2 + u] = new Yigin(dukkanKalip(t, !!u), dm, u ? 1600 : 260); y.m.layers.set(1); ek.add(y.m); }
  // ---- fener ve gergi demiri ----
  const pm = parcaMat(), fk = new Kalip(); fk.sil(0.012, 0.012, 1, 0, 0.9, 0, 0x2b2118, 3, 4).sil(0.17, 0.05, 0.16, 0, 0.36, 0, 0x7d5a22, 3, 6).sil(0.1, 0.16, 0.34, 0, 0.1, 0, 0xffe2a6, 5, 6).sil(0.05, 0.11, 0.08, 0, -0.1, 0, 0x7d5a22, 3, 6); const fy = new Yigin(fk.geo(), dm, fener.length || 1); for (const [x, y, z, R] of fener) fy.koy(x, y, z, 0.4, 1, Math.max(1, R * 0.62), 1, 1, 1, 1, 0); fy.bitir(); const dy = new Yigin(new Kalip().kutu(1, 0.05, 0.05, 0, 0, 0, 0x2a2320, 3).geo(), pm, demir.length || 1); for (const [x, y, z, a, w] of demir) dy.koy(x, y, z, a, w, 1, 1, 1, 1, 1, 0); dy.bitir(); for (const y of [fy, dy]) { y.m.layers.set(1); ek.add(y.m); }

  // ---- kapılar: sınır çizgisi örtülü bir sokağı kesiyorsa üstü örülür, kemeri ve yazısı konur ----
  const kapi = new Kalip(); let ks = 0; for (const s of kapali) for (const e of [0, 1]) {
    if (!s.kapi[e]) continue; const q = e ? s.par.at(-1) : s.par[0], y = e ? 1 : -1, bx = e ? q.ax + q.dx * (q.l - 0.62) : q.ax + q.dx * 0.62, bz = e ? q.az + q.dz * (q.l - 0.62) : q.az + q.dz * 0.62, dx = q.dx * y, dz = q.dz * y, W = s.w / 2 + 0.55, ux = dz, uz = -dx, zy = zem(bx, bz), H = d => Math.abs(d) >= s.w / 2 ? -0.5 : s.hs + s.r * Math.sqrt(1 - (d / (s.w / 2)) ** 2) - 0.02, tepe = Math.max(DAM + 1, s.hs + s.r + 2.1), aci = Math.atan2(dx, dz); ks++;
    const M = 26; for (let i = 0; i < M; i++) { const d0 = -W + W * 2 * i / M, d1 = -W + W * 2 * (i + 1) / M, p = [bx + ux * d0 + dx * 0.25, bz + uz * d0 + dz * 0.25], o = [bx + ux * d1 + dx * 0.25, bz + uz * d1 + dz * 0.25], p2 = [bx + ux * d0 - dx * 0.4, bz + uz * d0 - dz * 0.4], o2 = [bx + ux * d1 - dx * 0.4, bz + uz * d1 - dz * 0.4]; tasDuvar(p, o, [dx, dz], zy + H(d0), zy + H(d1), zy + tepe, zy + tepe, d0 / 12); tasDuvar(o2, p2, [-dx, -dz], zy + H(d1), zy + H(d0), zy + tepe, zy + tepe, d0 / 12); }
    const kon = (g, renk) => kapi.ekle(g.rotateY(aci).translate(bx, zy, bz), renk, 1), T = 15; for (let i = 0; i < T; i++) { const a = Math.PI * (i + 0.5) / T, Rx = s.w / 2 + 0.17, Ry = s.r + 0.17, L = Math.PI * (Rx + Ry) / 2 / T; kon(new THREE.BoxGeometry(L * 0.97, 0.36, 0.2 + (i === 7 ? 0.08 : 0)).rotateZ(Math.atan2(Math.cos(a) * Ry, -Math.sin(a) * Rx)).translate(Math.cos(a) * Rx, s.hs + Math.sin(a) * Ry, 0.33), i % 2 ? 0xd9d0bc : 0xb7ab93); }
    for (const k of [-1, 1]) { kon(new THREE.BoxGeometry(0.42, s.hs + 0.6, 0.24).translate(k * (s.w / 2 + 0.2), s.hs / 2 - 0.3, 0.33), 0xcfc6b1); kon(new THREE.BoxGeometry(0.56, 0.18, 0.34).translate(k * (s.w / 2 + 0.2), s.hs - 0.05, 0.34), 0xe2dac7); } kon(new THREE.BoxGeometry(W * 2 + 0.3, 0.24, 0.95).translate(0, tepe, 0), 0xd9d0bc); kon(new THREE.BoxGeometry(W * 2, 0.08, 0.7).translate(0, tepe + 0.14, 0), 0x8d8f90);
    const ana = /Kalpakçılar/.test(s.ad), dogu = dx > 0.4, yz = Math.min(tepe - 0.6, s.hs + s.r + 0.95); cephe.adli(P.KITABE, bx + dx * 0.3, zy + yz, bz + dz * 0.3, aci, Math.min(1.5, (s.w + 0.9) / 4.8), ana ? (dogu ? 'Kapalıçarşı Nuruosmaniye Kapısı' : 'Kapalıçarşı Beyazıt Kapısı') : 'Kapalı Çarşı'); cephe.adli(P.KITABE, bx - dx * 0.5, zy + s.hs + s.r * 0.98 + 0.3, bz - dz * 0.5, aci + Math.PI, 0.5, 'Çıkış  Exit');
    for (const k of [-1, 1]) carp.ekle(bx + ux * k * (s.w / 2 + 0.1) - dx * 0.6, bz + uz * k * (s.w / 2 + 0.1) - dz * 0.6, bx + ux * k * (s.w / 2 + 0.1) + dx * 0.4, bz + uz * k * (s.w / 2 + 0.1) + dz * 0.4, zy + 6);
  }
  if (ks) { const y = new Yigin(kapi.geo(), pm, 1, true); y.koy(0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0); y.bitir(); ek.add(y.m); }

  // ---- çatı: blokların üstü kiremit, bedestenlerde kurşun kubbeler ----
  const cm = new Torba(); for (const t of h.karolar('carsidam')) { const o = cm.p.length / 3; for (let i = 0; i < t.p.length; i += 2) { const x = t.x + t.p[i] / 100, z = t.z + t.p[i + 1] / 100; cm.nokta(x, zem(x, z) + DAM, z, 0, 1, 0, x / 4, z / 4, [1, 1, 1], K.KIREMIT, 5, 20); } for (const v of t.i) cm.i.push(o + v); }
  const bed = c.sokak.find(s => /^Cevahir/.test(s.ad)), yon = bed ? Math.atan2(bed.par[0].dz, bed.par[0].dx) : 0; for (const [x, z, isim] of adlar) { const m = /İç Bedesten|Cevahir Bed/i.test(isim) ? [5, 3] : /Sandal Bed/i.test(isim) ? [5, 4] : null; if (!m || h0.some(q => Math.hypot(q[0] - x, q[1] - z) < 30)) continue; h0.push([x, z]); let a = yon; if (Math.abs(Math.cos(a)) < 0.7) a += Math.PI / 2; const A = 6.4; for (let i = 0; i < m[0]; i++) for (let j = 0; j < m[1]; j++) { const u = (i - (m[0] - 1) / 2) * A, v = (j - (m[1] - 1) / 2) * A, X = x + Math.cos(a) * u - Math.sin(a) * v, Z = z + Math.sin(a) * u + Math.cos(a) * v, y = zem(X, Z) + DAM; donel(cm, X, Z, [[3.1, y - 0.1], [3.1, y + 2.1], [3.3, y + 2.1], [3.3, y + 2.35]], K.KESME, 3, 8, 1, 0.39, 0.39 + Math.PI * 2, KREM); donel(cm, X, Z, kubbe(2.95, y + 2.3, 7, 0.8), K.KURSUN, 3, 16, 5); } }
  for (const t of [cati, tas, cm]) { if (!t.p.length) continue; const m = new THREE.Mesh(t.geo(), dunya.mat); m.castShadow = m.receiveShadow = true; grup.add(m); }

  // çatıda tepe camları ve bacalar
  { const k = new Kalip(); k.kutu(0.95, 0.16, 1.15, 0, 0, 0, 0xb9b6ac, 1).kutu(0.8, 0.02, 1, 0, 0.09, 0, 0x31424c, 3); const y = new Yigin(k.geo(), pm, isiklik.length || 1), M = new THREE.Matrix4(), R = new THREE.Matrix4(); for (const [x, yy, z, a, eg] of isiklik) { M.makeRotationY(a).multiply(R.makeRotationX(eg)).setPosition(x, yy, z); y.koyM(M, 1, 1, 1, 0); } y.bitir(); y.m.layers.set(1); ek.add(y.m); }
  for (const q of dukkan) if (r() < 0.12) { const x = q.x - Math.sin(q.a) * 3.2, z = q.z - Math.cos(q.a) * 3.2; if (h.carsida(x, z) && !sokakta(x, z)) cephe.ekle(P.BACA, x, zem(x, z) + DAM, z, r() * 3, 1, ...KREM, 1); }

  // ---- taş döşeme ----
  const K_ = dk.foto.kaldirim, Pz = positionWorld.xz, kf = texture(K_.renk, Pz.div(2.6)).rgb.div(vec3(...K_.ort)).min(vec3(2)), ky = texture(K_.yuzey, Pz.div(2.6)), buy = vec2(Pz.x.div(0.95), Pz.y.div(0.62)), sr = floor(buy.y), px = buy.x.add(sr.mul(0.5)), derz = smoothstep(0, 0.018, fract(px).min(fract(px).oneMinus())).mul(smoothstep(0, 0.026, fract(buy.y).min(fract(buy.y).oneMinus()))), ton_ = hash(floor(px).add(sr.mul(57.3)).add(4000));
  const zr = vec3(0.5, 0.44, 0.35).mul(mix(vec3(1), kf, 0.45)).mul(ton_.mul(0.24).add(0.84)).mul(derz.mul(0.5).add(0.5)), zm = icMat(zr, { isik: 0.24, ao: 0.6, puruz: ky.b.mul(0.35).add(0.2) }); zm.normalNode = yatayNormal(ky, 0.35, normalWorld);
  for (const t of h.karolar('carsi')) { const g = new THREE.BufferGeometry(), p = new Float32Array(t.p.length / 2 * 3), n = new Float32Array(p.length); for (let i = 0; i < t.p.length / 2; i++) { const x = t.x + t.p[i * 2] / 100, z = t.z + t.p[i * 2 + 1] / 100; p[i * 3] = x; p[i * 3 + 1] = zem(x, z); p[i * 3 + 2] = z; n[i * 3 + 1] = 1; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(new THREE.BufferAttribute(t.i, 1)); const m = new THREE.Mesh(g, zm); m.receiveShadow = true; grup.add(m); }

  // Yakındaki dükkânlar ayrıntılı, uzaktakiler sade
  let son = null; grup.userData = { sokaklar: kapali.length, dukkan: dukkan.length, gercek, kapi: ks, ek, izle(p) {
    const uz = Math.hypot(Math.max(c.kutu[0] - p.x, 0, p.x - c.kutu[2]), Math.max(c.kutu[1] - p.z, 0, p.z - c.kutu[3])); ek.visible = uz < 180; if (!ek.visible || (son && Math.hypot(p.x - son.x, p.z - son.z) < 6)) return; son = { x: p.x, z: p.z };
    for (const k in Y) Y[k].bas(); for (const q of dukkan) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 260) continue; const k = q.t * 2 + (d < 42 ? 0 : 1), f = (q.x * 7.31 + q.z * 3.7) % 1, b = 0.86 + Math.abs(f) * 0.2; Y[k].koy(q.x, q.y, q.z, q.a, q.g, 1, 1, b, b, b, q.n); } for (const k in Y) Y[k].bitir();
  } }; return grup;
}
