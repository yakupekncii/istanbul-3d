// Şehir hattı vapurları. Ölçü ve düzen gerçek vapur fotoğraflarına bakılarak çıkarıldı; burun +z, su çizgisi y = 0.
import * as THREE from 'three/webgpu';
import { Kalip } from './yigin.js';

const BEYAZ = 0xf2f1ea, TURUNCU = 0xe08a12, YESIL = 0x123f2d, KUSAK = 0x1b1815, GUVERTE = 0x2b5a48, AHSAP = 0x6d4526, SIMIT = 0xd23a1c, KARANLIK = 0x0b0c0d, TEL = 0xe9e8e1;

// Gövde biçimi: u kıçtan (0) buruna (1), y yükseklik. Kıç yuvarlak, burun sivri; burun yukarı doğru öne uzar.
function bicim(L, W, H) {
  const z = (u, y) => { const t = Math.max(0, Math.min(1, (y + 1.2) / (H + 1.2))), a = -L / 2 + (1 - t) ** 2 * L * 0.06, b = L / 2 - (1 - t) ** 1.15 * L * 0.085; return a + (b - a) * u; };
  const w = (u, y) => { const t = Math.max(0, Math.min(1, (y + 1.2) / (H + 1.2))), q = Math.min(1, u / 0.11), p = Math.min(1, (1 - u) / (0.44 - 0.12 * t)); return W / 2 * Math.sqrt(Math.max(0, 1 - (1 - q) ** 2.2)) * Math.sin(p * Math.PI / 2) ** (1.15 - 0.4 * t) * (0.8 + 0.2 * Math.min(1, t * 3.2)); };
  return { z, w };
}

function usta(L, W, H) {
  const k = new Kalip(), B = bicim(L, W, H), ara = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), adim = (a, b, m = 1.6) => Math.max(1, Math.ceil(Math.abs(b - a) * L / m));
  const izgara = (P, renk, tur = 1) => { // satır satır noktalardan yüzey
    const v = [], I = [], n = P[0].length; for (const s of P) for (const q of s) v.push(...q); for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(I); g.computeVertexNormals(); k.ekle(g, renk, tur);
  };
  // Gövde sacı: iki yan; y0 ve y1 sayı ya da u'ya bağlı olabilir
  const f = (v, u) => typeof v === 'function' ? v(u) : v;
  const sac = (u0, u1, y0, y1, renk, dis = 0, sat = 1, tur = 1) => { const U = ara(u0, u1, adim(u0, u1)); if (u0 === 0) U.splice(1, 0, 0.004, 0.014); for (const s of [1, -1]) izgara((s > 0 ? U : [...U].reverse()).map(u => ara(0, 1, sat).map(t => { const y = f(y0, u) + (f(y1, u) - f(y0, u)) * t; return [s * (B.w(u, y) + dis), y, B.z(u, y)]; })), renk, tur); };
  // Güverte tabakası: üst, alt ve kenar
  const kat = (u0, u1, y, kal, tasma, ust, kenar = BEYAZ) => { const U = ara(u0, u1, adim(u0, u1, 2)); if (u0 === 0) U.splice(1, 0, 0.004, 0.014); const yan = (u, s) => s * Math.max(0.02, B.w(u, y) + tasma); izgara(U.map(u => [[yan(u, -1), y, B.z(u, y)], [yan(u, 1), y, B.z(u, y)]]), ust); izgara(U.map(u => [[yan(u, 1), y - kal, B.z(u, y)], [yan(u, -1), y - kal, B.z(u, y)]]), kenar); for (const s of [1, -1]) izgara((s > 0 ? U : [...U].reverse()).map(u => [[yan(u, s), y - kal, B.z(u, y)], [yan(u, s), y, B.z(u, y)]]), kenar); for (const [u, s] of [[u0, -1], [u1, 1]]) izgara([[[yan(u, -s), y - kal, B.z(u, y)], [yan(u, -s), y, B.z(u, y)]], [[yan(u, s), y - kal, B.z(u, y)], [yan(u, s), y, B.z(u, y)]]], kenar); };
  // Kamara duvarı: dış hattan 'ic' kadar içeride, iki ucu kapalı
  const duvar = (u0, u1, y0, y1, ic, renk = BEYAZ) => { const U = ara(u0, u1, adim(u0, u1)), y = (y0 + y1) / 2, X = u => Math.max(0.3, B.w(u, y) - ic); for (const s of [1, -1]) izgara((s > 0 ? U : [...U].reverse()).map(u => [[s * X(u), y0, B.z(u, y)], [s * X(u), y1, B.z(u, y)]]), renk); for (const [u, s] of [[u0, -1], [u1, 1]]) izgara([[[-s * X(u), y0, B.z(u, y)], [-s * X(u), y1, B.z(u, y)]], [[s * X(u), y0, B.z(u, y)], [s * X(u), y1, B.z(u, y)]]], renk); };
  const panel = (gen, yuk, r = 0.13) => { const a = gen / 2, b = yuk / 2, s = new THREE.Shape(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); const g = new THREE.ShapeGeometry(s, 2), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / gen + 0.5, P.getY(i) / yuk + 0.5); return g; };
  // Duvara oturan levha dizisi (pencere, kapı boşluğu): duvarın eğimine göre döner
  const dizi = (u0, u1, bas, yM, gen, yuk, ic, yRef, renk = 0xffffff, tur = 2, cerceve = true) => { const n = Math.max(1, Math.round((u1 - u0) * L / bas)); for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + 0.5) / n, e = 0.004, x = B.w(u, yRef) - ic, dx = B.w(u + e, yRef) - B.w(u - e, yRef), dz = B.z(u + e, yRef) - B.z(u - e, yRef), a = Math.atan2(dx, dz); for (const s of [1, -1]) { const don = s > 0 ? Math.PI / 2 + a : -Math.PI / 2 - a, koy = (g, d) => g.rotateY(don).translate(s * (x + d), yM, B.z(u, yRef)); if (cerceve) k.ekle(koy(panel(gen + 0.1, yuk + 0.1, 0.16), 0.02), 0x9a9d9a, 1); k.ekle(koy(panel(gen, yuk), 0.045), renk, tur); } } };
  const cubuk = (a, b, r, renk, tur = 1, kose = 5, r1 = r) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), h = D.length(), g = new THREE.CylinderGeometry(r1, r, h, kose, 1, true).translate(0, h / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize())).translate(...a); k.ekle(g, renk, tur); };
  const simit = (x, y, z, a) => k.ekle(new THREE.TorusGeometry(0.31, 0.085, 5, 12).rotateY(a).translate(x, y, z), SIMIT, 1);
  // Korkuluk: dikmeler, üç sıra boru, istenirse can simitleri
  const korkuluk = (u0, u1, y, ic, yuk = 1.05, sim = 0) => { const n = adim(u0, u1, 1.9), P = ara(u0, u1, n).map(u => [Math.max(0.05, B.w(u, y) - ic), B.z(u, y)]); for (const s of [1, -1]) { P.forEach(([x, z]) => cubuk([s * x, y, z], [s * x, y + yuk, z], 0.028, TEL, 1, 4)); for (let i = 0; i < n; i++) for (const h of [0.4, 0.72, 1]) cubuk([s * P[i][0], y + yuk * h, P[i][1]], [s * P[i + 1][0], y + yuk * h, P[i + 1][1]], h === 1 ? 0.04 : 0.02, TEL, 1, 4); if (sim) { const m = Math.max(1, Math.round((u1 - u0) * L / sim)); for (let i = 0; i < m; i++) { const u = u0 + (u1 - u0) * (i + 0.5) / m; simit(s * (B.w(u, y) - ic + 0.07), y + 0.58, B.z(u, y), Math.PI / 2); } } } };
  const dikme = (u0, u1, bas, y0, y1, ic, r = 0.05) => { const n = Math.max(1, Math.round((u1 - u0) * L / bas)); for (const u of ara(u0, u1, n)) for (const s of [1, -1]) { const x = s * (Math.min(B.w(u, y0), B.w(u, y1)) - ic); cubuk([x, y0, B.z(u, y0)], [x, y1, B.z(u, y0)], r, BEYAZ, 1, 6); } };
  const manika = (x, y, z, h = 1.1, r = 0.26) => k.sil(r, r, h, x, y + h / 2, z, TURUNCU, 1, 10).sil(r * 1.75, r * 1.75, h * 0.3, x, y + h, z, TURUNCU, 1, 12).sil(r * 1.75, r * 0.9, h * 0.12, x, y + h * 1.2, z, TURUNCU, 1, 12);
  const banklar = (u0, u1, y, gen) => { for (let z = B.z(u0, y); z < B.z(u1, y); z += 1.7) for (const s of [1, -1]) k.kutu(gen, 0.07, 0.42, s * (gen / 2 + 0.55), y + 0.46, z, AHSAP, 1).kutu(gen, 0.42, 0.06, s * (gen / 2 + 0.55), y + 0.72, z - 0.22, AHSAP, 1); };
  const bayrak = (y, z) => { cubuk([0, y, z], [0, y + 3, z - 0.9], 0.035, 0xd8d8d2, 1, 5); const g = (q, d, r) => { for (const s of [1, -1]) k.ekle(q.clone().rotateY(s * Math.PI / 2).translate(s * d, y + 2.35, z - 1.62), r, 1); }; g(new THREE.PlaneGeometry(1.65, 1.1), 0.008, 0xd3121d); for (const s of [1, -1]) { const h = new THREE.Shape(); h.absarc(0, 0, 0.275, 0.55, 2 * Math.PI - 0.55, false); h.absarc(0.07, 0, 0.215, 2 * Math.PI - 0.75, 0.75, true); const q = new THREE.ShapeGeometry(h, 8); if (s < 0) q.scale(-1, 1, 1); q.rotateY(s * Math.PI / 2).translate(s * 0.02, y + 2.35, z - 1.42); k.ekle(q, 0xffffff, 1); const y5 = new THREE.CircleGeometry(0.11, 5).rotateY(s * Math.PI / 2).translate(s * 0.02, y + 2.35, z - 1.78); k.ekle(y5, 0xffffff, 1); } };
  return { k, B, sac, kat, duvar, panel, dizi, cubuk, simit, korkuluk, dikme, manika, banklar, bayrak, izgara };
}

export const BUYUK = { L: 62, W: 11.4 }, KUCUK = { L: 34, W: 7.6 };

// Büyük hat vapuru: iki kapalı güverte, üstü açık güverte, kaptan köşkü, baca, ikiz direkler
export function vapur() {
  const { L, W } = BUYUK, H = 6.3, o = usta(L, W, H), { k, B } = o, Z = (u, y) => B.z(u, y), D1 = 1.75, D2 = 4.45, D3 = 7.1;
  const bas = 0.83; // buradan buruna gövde sacı üst güverteye çıkar
  const ust = u => 5.25 + Math.max(0, (u - bas) / (1 - bas)) ** 1.5 * 1.05;
  o.sac(0, 1, -1.2, 0.22, 0x5b2519, 0, 2); o.sac(0, 1, 0.22, 1.05, YESIL, 0, 2);
  o.sac(0, bas, 1.0, D1, KUSAK, 0.14); o.kat(0, bas, D1 + 0.02, 0.05, 0.14, 0x4a4238, KUSAK); o.sac(bas, 1, 1.05, D2, BEYAZ, 0, 4); o.sac(bas, 1, D2, ust, BEYAZ, 0, 2); // burun
  for (const [a, b] of [[0, 0.41], [0.485, 0.545], [0.62, bas]]) o.sac(a, b, D1, D1 + 0.62, BEYAZ, 0.02); o.sac(0.487, 0.543, D1, D2, BEYAZ, 0.05); // küpeşte, ortadaki dolu bölme
  o.sac(bas, 1, u => ust(u) - 0.02, u => ust(u) + 0.12, TURUNCU, 0.06); o.sac(0, 1, D2 - 0.16, D2 + 0.1, TURUNCU, 0.12); // turuncu şeritler
  o.kat(0, bas + 0.01, D1, 0.1, -0.05, 0x5b4a38); o.kat(0, 0.985, D2, 0.16, 0.05, GUVERTE);
  // alt kat: içeride kamara, önünde gezinti yolu
  o.duvar(0.085, bas, D1, D2 - 0.1, 1.25); for (const [a, b] of [[0.1, 0.4], [0.64, 0.825]]) o.dizi(a, b, 1.62, 3.32, 1.05, 1.12, 1.25, (D1 + D2 - 0.1) / 2); for (const [a, b] of [[0.415, 0.482], [0.548, 0.615]]) { o.dizi(a, b, 5, 2.98, 3.7, 2.35, 1.25, (D1 + D2 - 0.1) / 2, KARANLIK, 1, false); }
  o.korkuluk(0.0, 0.41, D1 + 0.6, 0.02, 0.55); o.korkuluk(0.625, 0.815, D1 + 0.6, 0.02, 0.55); o.dikme(0.02, 0.4, 3.4, D1, D2, 0.1); o.dikme(0.63, 0.81, 3.4, D1, D2, 0.1);
  for (const u of [0.412, 0.484, 0.546, 0.618]) for (const s of [1, -1]) k.kutu(0.5, 0.75, 0.5, s * (B.w(u, D1) - 0.4), D1 + 0.4, Z(u, D1), 0x23211f, 1); // babalar
  // üst kat: orta bölüm bordaya kadar kapalı, önü ve kıçı açık
  o.duvar(0.13, 0.68, D2, D3, 0.03); o.dizi(0.145, 0.67, 1.62, 5.95, 1.0, 1.08, 0.03, (D2 + D3) / 2); o.duvar(0.68, 0.8, D2, D3, 1.5); o.dizi(0.69, 0.79, 1.62, 5.95, 1.0, 1.08, 1.5, (D2 + D3) / 2); o.duvar(0.8, 0.875, D2, D3, 0.1); o.dizi(0.806, 0.87, 1.35, 6.05, 0.85, 1.0, 0.1, (D2 + D3) / 2);
  { const u = 0.875, y = (D2 + D3) / 2, x = B.w(u, y) - 0.1, n = 4; for (let i = 0; i < n; i++) { const q = -x + (i + 0.5) * 2 * x / n; k.ekle(o.panel(0.95, 1).translate(q, 6.05, Z(u, y) + 0.04), 0xffffff, 2); } }
  o.duvar(0.045, 0.13, D2, D3, 2.6); for (const s of [1, -1]) for (const [u, d] of [[0.13, -1], [0.68, 1], [0.8, -1]]) { const x = s * (B.w(u, 5) - 0.06), z = Z(u, 5), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, D2, z, x, D2, z + d * 1.9, x, D2 + 1, z + d * 1.3, x, D3 - 0.75, z + d * 0.5, x, D3, z + d * 1.5, x, D3, z], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 5, 3, 4, 5]); g.computeVertexNormals(); k.ekle(g, BEYAZ, 1); }
  o.korkuluk(0.0, 0.125, D2, 0.08, 1.1, 1.5); o.korkuluk(0.685, 0.795, D2, 0.08, 1.1, 1.3); o.dikme(0.015, 0.12, 2.6, D2, D3, 0.12); o.dikme(0.7, 0.79, 2.6, D2, D3, 0.12);
  // üst güverte
  o.kat(0.004, 0.885, D3 + 0.14, 0.16, 0.1, GUVERTE); o.korkuluk(0.004, 0.575, D3 + 0.14, 0.12, 1.1, 1.75); o.banklar(0.1, 0.46, D3 + 0.14, 3.3);
  { const y = 9.65, a = 0.12, b = 0.4; o.kat(a, b, y, 0.1, -0.7, 0xdfe3df); o.dikme(a + 0.01, b - 0.01, 3.4, D3, y - 0.05, 0.85, 0.045); }
  // kaptan köşkü ve yanlarındaki eğik beyaz saclar
  { const y0 = D3 + 0.14, z0 = Z(0.625, D3), z1 = Z(0.725, D3), zo = (z0 + z1) / 2, d = z1 - z0, w = 6.6, y1 = 9.75, kaba = B.w(0.68, D3) + 0.02; k.kutu(w, y1 - y0, d, 0, (y0 + y1) / 2, zo, BEYAZ, 1).kutu(w + 1.1, 0.16, d + 1.2, 0, y1 + 0.06, zo + 0.15, BEYAZ, 1).kutu(kaba * 2, 0.95, 1.7, 0, y0 + 0.45, z1 - 1.1, BEYAZ, 1).kutu(kaba * 2 + 0.05, 0.1, 1.8, 0, y0 + 0.95, z1 - 1.1, TURUNCU, 1);
    for (let i = 0; i < 5; i++) k.ekle(o.panel(1.12, 1.05).translate(-w / 2 + (i + 0.5) * w / 5, y1 - 0.75, z1 + 0.03), 0xffffff, 2); for (const s of [1, -1]) { for (let i = 0; i < 4; i++) k.ekle(o.panel(1.12, 1.05).rotateY(s * Math.PI / 2).translate(s * (w / 2 + 0.03), y1 - 0.75, z0 + (i + 0.5) * d / 4), 0xffffff, 2);
      const x = s * kaba, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, y0 - 0.1, z1, x, y0 + 0.95, z1 - 0.2, x, y0 + 0.95, z1 - 2, x, y0 + 0.6, z0 + 0.6, x, y0 - 0.1, z0 - 1.6], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]); g.computeVertexNormals(); k.ekle(g, BEYAZ, 1); k.ekle(new THREE.SphereGeometry(0.16, 8, 6).translate(s * (kaba - 0.2), y0 + 1.15, z1 - 1), s > 0 ? 0xc01818 : 0x128a3c, 1); }
    // ikiz direk, çapraz kolları, radar, projektör
    for (const s of [1, -1]) { const X = s * 1.35, T = [X, 20.5, zo - 2.1]; o.cubuk([X, y1, zo - 0.4], T, 0.24, TURUNCU, 1, 10, 0.08); o.cubuk([X - 0.55, 15.6, zo - 1.32], [X + 0.55, 15.6, zo - 1.32], 0.045, TURUNCU); o.cubuk(T, [s * 5, D3, zo - 9], 0.012, 0x55585a, 1, 3); o.cubuk(T, [s * 4.6, D3, zo + 4], 0.012, 0x55585a, 1, 3); k.kutu(0.7, 1.5, 1, X, y1 + 0.75, zo - 0.5, TURUNCU, 1); }
    o.cubuk([-1.35, 12.6, zo - 0.85], [1.35, 12.6, zo - 0.85], 0.07, TURUNCU, 1, 6); k.kutu(2, 0.16, 0.22, 0, 13, zo - 0.85, 0xe8e8e4, 1).sil(0.1, 0.1, 0.35, 0, 12.8, zo - 0.85, 0xd8d8d4, 1, 8).sil(0.28, 0.28, 0.4, 2.4, y1 + 0.55, zo + 1.8, 0xdadad6, 3, 12, Math.PI / 2); o.bayrak(D2 + 1, Z(0, D2) + 0.35); }
  for (const [u, y0, ic] of [[0.085, D1, 1.25], [0.045, D2, 2.6]]) { const y = y0 + 1.25, z = Z(u, y0 + 1.3) - 0.05, x = B.w(u, y0 + 1.3) - ic; k.ekle(o.panel(1.3, 2).rotateY(Math.PI).translate(0, y - 0.15, z), 0x3b2a1c, 1); for (const s of [1, -1]) if (x > 1.9) k.ekle(o.panel(Math.min(1.1, x - 1), 1.05).rotateY(Math.PI).translate(s * (x + 0.8) / 2, y + 0.3, z), 0xffffff, 2); }
  // baca: altı turuncu, ortası beyaz, üstü turuncu kuşak ve siyah ağız
  { const z = Z(0.565, D3), oval = (r0, r1, y0, y1, renk) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true).scale(0.72, 1, 1.18); g.translate(0, (y0 + y1) / 2, z - (y0 + y1 - 14.4) * 0.05); k.ekle(g, renk, 1); }, R = y => 2.15 - (y - 7.2) * 0.13; for (const [a, b, c] of [[7.2, 9, TURUNCU], [9, 11.3, BEYAZ], [11.3, 11.85, TURUNCU], [11.85, 12.1, 0x151515]]) oval(R(a), R(b), a, b, c); k.ekle(new THREE.CircleGeometry(R(12), 24).rotateX(-Math.PI / 2).scale(0.72, 1, 1.18).translate(0, 12.02, z - 0.48), 0x101010, 1).sil(0.24, 0.24, 0.7, 0, 12.3, z - 1.2, 0x1a1a1a, 1, 10).sil(0.24, 0.24, 0.7, 0, 12.3, z + 0.1, 0x1a1a1a, 1, 10).kutu(2.4, 1.1, 2.6, 0, 7.8, z - 3.4, TURUNCU, 1); }
  // filikalar ve matafora kolları
  for (const s of [1, -1]) { const u = 0.5, z = Z(u, D3), x = s * (B.w(u, D3) - 1.05), g = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.85, 0.95, 2.9).translate(x, 9.05, z); k.ekle(g, BEYAZ, 1).ekle(new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.87, 0.38, 2.92).translate(x, 9.05, z), 0x7a4a2c, 1); for (const d of [-2.1, 2.1]) { o.cubuk([x - s * 1.1, D3, z + d], [x - s * 0.5, 10.4, z + d], 0.1, BEYAZ, 1, 6); o.cubuk([x - s * 0.5, 10.4, z + d], [x + s * 0.35, 10.5, z + d], 0.09, BEYAZ, 1, 6); o.cubuk([x, 10.45, z + d], [x, 9.1, z + d], 0.025, 0x3a332c, 1, 4); } }
  for (const [u, x] of [[0.86, 1.9], [0.86, -1.9], [0.83, 0], [0.78, 2.6], [0.78, -2.6], [0.47, 1.2], [0.47, -1.2]]) o.manika(x, D3 + 0.1, Z(u, D3), 1, 0.24);
  // ön güverte: ikiz ön direk, ırgat, demir gözü
  for (const s of [1, -1]) { const z = Z(0.905, D2); o.cubuk([s * 1.1, D2, z], [s * 1.1, 15.4, z - 1.3], 0.17, TURUNCU, 1, 9, 0.06); k.sil(0.28, 0.34, 0.8, s * 0.8, D2 + 0.4, Z(0.945, D2), 0x2a2c2d, 3, 10).kutu(0.05, 0.5, 0.9, s * (B.w(0.93, 4.95) + 0.03), 5, Z(0.93, 4.95), 0x141414, 1); const g = new THREE.SphereGeometry(0.42, 8, 6).scale(0.4, 1.1, 0.8).translate(s * (B.w(0.955, 2.9) + 0.05), 2.9, Z(0.955, 2.9)); k.ekle(g, 0x222425, 3); }
  // borda lastikleri
  for (const u of [0.16, 0.26, 0.36, 0.45, 0.58, 0.68, 0.78]) for (const s of [1, -1]) k.ekle(new THREE.TorusGeometry(0.42, 0.16, 6, 12).rotateY(Math.PI / 2).translate(s * (B.w(u, 1.2) + 0.24), 0.95, Z(u, 1.2)), 0x141414, 1);
  return k;
}

// Güvertedeki yolcular: vapura göre yer ve yön; banklarda oturanlar, korkulukta denize bakanlar
export function yolcular(kucuk, r) {
  const { L, W } = kucuk ? KUCUK : BUYUK, B = bicim(L, W, kucuk ? 4 : 6.3), l = [], y = kucuk ? 3.81 : 7.24, [a, b, gen] = kucuk ? [0.08, 0.56, 2.1] : [0.1, 0.46, 3.3]; const koy = (x, Y, z, yon, har) => l.push({ dx: x, dy: Y, dz: z, da: yon, har, faz: r() * 20, tohum: Math.floor(r() * 9000), sivil: 1 });
  for (let z = B.z(a, y); z < B.z(b, y); z += 1.7) for (const s of [1, -1]) for (let i = 0; i < Math.floor(gen / 0.75); i++) if (r() < 0.27) koy(s * (0.95 + i * 0.75), y, z + 0.06, 0, 'otur');
  const kenar = (u0, u1, Y, ic, n) => { for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + 0.2 + r() * 0.6) / n, s = r() < 0.5 ? 1 : -1; koy(s * (B.w(u, Y) - ic), Y, B.z(u, Y), s * Math.PI / 2 + (r() - 0.5) * 1.1, r() < 0.3 ? 'tel' : 'dur'); } }; if (kucuk) kenar(0.1, 0.58, y, 0.6, 4); else { kenar(0.05, 0.56, y, 0.62, 9); kenar(0.69, 0.79, 4.45, 0.6, 4); kenar(0.05, 0.11, 4.45, 0.6, 3); } return l;
}

// Üst güvertenin gezilen alanı (vapura göre): kenarı, bankları, bacası, filikaları ve tentesi
export function guverte(kucuk) {
  const { L, W } = kucuk ? KUCUK : BUYUK, B = bicim(L, W, kucuk ? 4 : 6.3), y = kucuk ? 3.81 : 7.24, Z = u => B.z(u, y), [a, b, gen] = kucuk ? [0.08, 0.56, 2.1] : [0.1, 0.46, 3.3], z0 = Z(0.03) + 0.3, z1 = Z(kucuk ? 0.59 : 0.57) - 0.35, kutu = [];
  for (let z = Z(a); z < Z(b); z += 1.7) for (const s of [1, -1]) kutu.push([Math.min(s * 0.55, s * (gen + 0.55)), z - 0.25, Math.max(s * 0.55, s * (gen + 0.55)), z + 0.21, 0.9]);
  if (!kucuk) { const f = Z(0.565); kutu.push([-1.65, f - 4.8, 1.65, f + 3, 5]); for (const s of [1, -1]) { const x = s * (B.w(0.5, 7.1) - 1.05); kutu.push([x - 0.95, Z(0.5) - 2.95, x + 0.95, Z(0.5) + 2.95, 2.9]); } for (const [u, x] of [[0.47, 1.2], [0.47, -1.2]]) { const z = Z(u); kutu.push([x - 0.4, z - 0.4, x + 0.4, z + 0.4, 1.3]); } }
  const kosk = [-W / 2, Z(kucuk ? 0.62 : 0.6), W / 2, Z(0.9), 3.2], T = kucuk ? [Z(0.06), Z(0.58), 6.06] : [Z(0.12), Z(0.4), 9.55], u = z => (z + L / 2) / (Z(1) + L / 2);
  return { y, tente: z => z > T[0] - 0.4 && z < T[1] + 0.4 ? T[2] : null, bas: [0, Z(a) - 1.1],
    // istenen yeri gezilebilir yere iter
    yer(x, z, yolcu = [], r = 0.28) {
      for (const [a0, b0, a1, b1] of kutu) if (x > a0 - r && x < a1 + r && z > b0 - r && z < b1 + r) { const d = [x - a0 + r, a1 + r - x, z - b0 + r, b1 + r - z], m = d.indexOf(Math.min(...d)); if (m === 0) x = a0 - r; else if (m === 1) x = a1 + r; else if (m === 2) z = b0 - r; else z = b1 + r; }
      for (const o of yolcu) if (o.har !== 'otur' && Math.abs(o.dy - y) < 0.5) { const ex = x - o.dx, ez = z - o.dz, d = Math.hypot(ex, ez); if (d < 0.5 && d > 0.01) { x += ex / d * (0.5 - d); z += ez / d * (0.5 - d); } }
      z = Math.max(z0, Math.min(z1, z)); const w = Math.max(0.2, B.w(u(z), y) - 0.42); return [Math.max(-w, Math.min(w, x)), z];
    },
    // kameranın önünde baca, filika ya da köşk varsa kaçıncı metrede
    isin(x, h, z, dx, dy, dz, en) { for (let t = 0.3; t < en; t += 0.15) { const X = x + dx * t, Z_ = z + dz * t, H = h + dy * t; if (H < y + 0.25) return t; for (const [a0, b0, a1, b1, k] of [kosk, ...kutu]) if (k > 1.2 && H < y + k && X > a0 && X < a1 && Z_ > b0 && Z_ < b1) return t; } return en; } };
}

// Haliç ve kısa hat motoru: tek kapalı kat, üstü tenteli açık güverte
export function motor() {
  const { L, W } = KUCUK, H = 4, o = usta(L, W, H), { k, B } = o, Z = (u, y) => B.z(u, y), D1 = 1.25, D2 = 3.75, bas = 0.8, ust = u => 2.5 + Math.max(0, (u - bas) / (1 - bas)) ** 1.5 * 1.2;
  o.sac(0, 1, -1, 0.18, 0x5b2519, 0, 2); o.sac(0, 1, 0.18, 0.75, 0x17456b, 0, 2); o.sac(0, bas, 0.7, D1, KUSAK, 0.1); o.sac(bas, 1, 0.75, ust, BEYAZ, 0, 3); o.sac(0, bas, D1, D1 + 0.6, BEYAZ, 0.02); o.sac(bas, 1, ust, u => ust(u) + 0.1, 0x1c5a8c, 0.05); o.sac(0, bas, D1 + 0.6, D1 + 0.7, 0x1c5a8c, 0.05); o.kat(0, 0.97, D1, 0.1, -0.04, 0x5b4a38);
  o.duvar(0.13, 0.76, D1, D2 - 0.1, 0.75); o.dizi(0.145, 0.75, 1.55, 2.75, 1.12, 1.05, 0.75, (D1 + D2) / 2); o.korkuluk(0, 0.8, D1 + 0.55, 0.02, 0.5); o.dikme(0.02, 0.78, 3.2, D1, D2, 0.1, 0.04);
  o.kat(0.01, 0.8, D2 + 0.06, 0.14, 0.06, GUVERTE); o.sac(0.01, 0.8, D2 - 0.12, D2 + 0.1, 0x1c5a8c, 0.09); o.korkuluk(0.02, 0.6, D2 + 0.06, 0.1, 1.05, 2); o.banklar(0.08, 0.56, D2 + 0.06, 2.1); o.kat(0.06, 0.58, 6.15, 0.09, -0.35, 0xe6e9e6); o.dikme(0.07, 0.57, 3, D2, 6.1, 0.5, 0.04);
  { const z0 = Z(0.63, D2), z1 = Z(0.74, D2), d = z1 - z0, zo = (z0 + z1) / 2, w = 4; k.kutu(w, 2.2, d, 0, D2 + 1.15, zo, BEYAZ, 1).kutu(w + 0.7, 0.12, d + 0.8, 0, D2 + 2.3, zo + 0.1, BEYAZ, 1); for (let i = 0; i < 4; i++) k.ekle(o.panel(0.85, 0.95).translate(-w / 2 + (i + 0.5) * w / 4, D2 + 1.5, z1 + 0.03), 0xffffff, 2); for (const s of [1, -1]) for (let i = 0; i < 3; i++) k.ekle(o.panel(0.95, 0.95).rotateY(s * Math.PI / 2).translate(s * (w / 2 + 0.03), D2 + 1.5, z0 + (i + 0.5) * d / 3), 0xffffff, 2); o.cubuk([0, D2 + 2.3, zo], [0, 10.2, zo - 0.7], 0.1, BEYAZ, 1, 8, 0.04); o.cubuk([-0.8, 8.4, zo - 0.45], [0.8, 8.4, zo - 0.45], 0.035, BEYAZ); k.kutu(1.2, 0.12, 0.16, 0, D2 + 2.7, zo + 0.5, 0xe8e8e4, 1); }
  o.bayrak(D1 + 0.9, Z(0, D1) + 0.3); for (const u of [0.15, 0.3, 0.45, 0.6, 0.74]) for (const s of [1, -1]) k.ekle(new THREE.TorusGeometry(0.34, 0.13, 6, 12).rotateY(Math.PI / 2).translate(s * (B.w(u, 0.9) + 0.18), 0.7, Z(u, 0.9)), 0x141414, 1); return k;
}
