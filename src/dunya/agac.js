// Ağaçlar: çınar, atkestanesi, ıhlamur, selvi, fıstık çamı, erguvan.
// Gövde ve dallar büyütülür, taç yaprak kümesi kartlarından örülür. Yakın, orta ve uzak biçimi aynı ağaçtan çıkar;
// uzaktaki, ağacın kendi resminin (renk + normal) basıldığı tek karttır. Geçişler piksel piksel karışır.
import * as THREE from 'three/webgpu';
import { attribute, texture, uniform, vec2, vec3, vec4, float, bool, uv, varying, sin, cos, mix, smoothstep, time, positionGeometry, normalGeometry, normalView, positionViewDirection, diffuseContribution, cameraPosition, cameraWorldMatrix, transformNormalToView, interleavedGradientNoise, screenCoordinate, normalize, cross, sqrt, step, positionWorld } from 'three/tsl';
import { rast, gurultu, normalYap } from './dokular.js';
import { sokakIsigi } from './ortak.js';
import { birlestir } from './arazi.js';
import { cokla } from './yollar.js';

const V3 = THREE.Vector3, YU = new V3(0, 1, 0);
const YAKIN = [38, 50], ORTA = [135, 170]; // geçiş aralıkları (metre)
const DOKU = { cinar: 0, kestane: 1, ihlamur: 2, selvi: 3, cam: 4, erguvan: 5, cicek: 6, cinar2: 7 }, KABUK = { cinar: 0, yarik: 1, cam: 2 };

// ---------------- Yaprak kümeleri ----------------
const HUC = 512, SUT = 4, SAT = 2;
function yaprakAtlasi() {
  const W = HUC * SUT, H = HUC * SAT, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), r = rast(9);
  const P2 = Math.PI * 2, renk = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  // yaprak biçimleri: sapı (0,0), ucu yukarıda (0,-1)
  const bicim = {
    cinar() { const u = [[-128, 0.5], [-100, 0.3], [-72, 0.78], [-48, 0.42], [-26, 0.62], [-18, 0.5], [0, 0.86], [18, 0.5], [26, 0.62], [48, 0.42], [72, 0.78], [100, 0.3], [128, 0.5]]; x.moveTo(0, 0); for (const [a, d] of u) x.lineTo(Math.sin(a * 0.01745) * d * 0.86, -0.3 - Math.cos(a * 0.01745) * d * 0.8); },
    ihlamur() { x.moveTo(0, -0.06); x.bezierCurveTo(-0.5, 0.16, -0.62, -0.5, 0, -1); x.bezierCurveTo(0.62, -0.5, 0.5, 0.16, 0, -0.06); },
    erguvan() { x.moveTo(0, -0.1); x.bezierCurveTo(-0.72, 0.24, -0.66, -0.92, 0, -0.86); x.bezierCurveTo(0.66, -0.92, 0.72, 0.24, 0, -0.1); },
    kestane() { x.moveTo(0, 0); x.bezierCurveTo(-0.08, -0.3, -0.3, -0.62, -0.13, -0.88); x.lineTo(0, -1); x.lineTo(0.13, -0.88); x.bezierCurveTo(0.3, -0.62, 0.08, -0.3, 0, 0); },
  };
  const damar = { cinar: [[0, 0.8], [70, 0.62], [-70, 0.62], [32, 0.6], [-32, 0.6]], ihlamur: [[0, 0.95], [38, 0.5], [-38, 0.5], [22, 0.75], [-22, 0.75]], erguvan: [[0, 0.8], [45, 0.6], [-45, 0.6]], kestane: [[0, 0.95]] };
  const yaprak = (ad, px, py, a, b, [h, s, l], golge = true) => {
    x.save(); x.translate(px, py); x.rotate(a); x.scale(b * (0.72 + r() * 0.28), b); // her yaprak biraz yana dönük
    if (golge) { x.save(); x.translate(0.05, 0.08); x.fillStyle = 'rgba(12,20,6,.42)'; x.beginPath(); bicim[ad](); x.fill(); x.restore(); }
    const g = x.createLinearGradient(-0.5, 0, 0.5, -0.3), k = r() < 0.5 ? 1 : -1; g.addColorStop(0, renk(h, s, l + 4 * k)); g.addColorStop(0.49, renk(h, s, l + 1.5 * k)); g.addColorStop(0.51, renk(h, s, l - 2 * k)); g.addColorStop(1, renk(h, s, l - 4.5 * k));
    x.fillStyle = g; x.beginPath(); bicim[ad](); x.fill(); x.strokeStyle = renk(h - 8, s - 6, l + 11, 0.55); x.lineWidth = 0.022;
    const y0 = ad === 'cinar' ? -0.12 : -0.05; for (const [d, L] of damar[ad]) { x.beginPath(); x.moveTo(0, y0); x.lineTo(Math.sin(d * 0.01745) * L, y0 - Math.cos(d * 0.01745) * L * 0.9); x.stroke(); } x.restore();
  };
  const goz = (n, f) => { x.save(); x.beginPath(); x.rect(n % SUT * HUC, Math.floor(n / SUT) * HUC, HUC, HUC); x.clip(); x.translate((n % SUT + 0.5) * HUC, (Math.floor(n / SUT) + 0.5) * HUC); f(); x.restore(); };
  // bir dal ucu: ortadan çıkan sürgünler, üstünde arkadan öne (koyudan açığa) dizilen yapraklar
  const surgun = (n, ad, { adet, boy, ton, sur = 7, uz = 205, bilesik = 0 }) => goz(n, () => {
    const S = Array.from({ length: sur }, (_, i) => ({ a: (i + r() * 0.8) / sur * P2, L: uz * (0.62 + r() * 0.38), e: (r() - 0.5) * 0.9 })), yer = (s, t) => { const a = s.a + s.e * t; return [Math.cos(a) * s.L * t, Math.sin(a) * s.L * t, a]; };
    x.lineCap = 'round'; for (const s of S) { x.strokeStyle = '#4d4030'; for (let i = 0; i < 8; i++) { const [a, b] = yer(s, i / 8), [e, f] = yer(s, (i + 1) / 8); x.lineWidth = 5.5 - i * 0.55; x.beginPath(); x.moveTo(a, b); x.lineTo(e, f); x.stroke(); } }
    for (let i = 0; i < adet; i++) {
      const s = S[Math.floor(r() * sur)], t = Math.pow(r(), 0.65), [px, py, a] = yer(s, t), on = i / adet, b = boy * (0.62 + r() * 0.5) * (1.1 - t * 0.3), d = a + Math.PI / 2 + (r() - 0.5) * 2.5, T = [ton[0] + (r() - 0.5) * 13, ton[1] + (r() - 0.5) * 10, ton[2] * (0.62 + on * 0.5) + (r() - 0.5) * 5];
      const ex = px + (r() - 0.5) * 30, ey = py + (r() - 0.5) * 30;
      if (bilesik) for (const q of [-2, 2, -1, 1, 0].concat(bilesik > 5 ? [-3, 3] : [])) yaprak(ad, ex, ey, d + q * 0.52, b * (1 - Math.abs(q) * 0.13), [T[0], T[1], T[2] + r() * 3], !q); else yaprak(ad, ex, ey, d, b, T);
    }
  });
  surgun(DOKU.cinar, 'cinar', { adet: 112, boy: 68, ton: [84, 36, 33] }); surgun(DOKU.cinar2, 'cinar', { adet: 74, boy: 72, ton: [78, 38, 35], sur: 5, uz: 215 });
  surgun(DOKU.kestane, 'kestane', { adet: 50, boy: 76, ton: [96, 38, 27], bilesik: 7, uz: 190 });
  surgun(DOKU.ihlamur, 'ihlamur', { adet: 190, boy: 46, ton: [88, 37, 32], sur: 8 }); surgun(DOKU.erguvan, 'erguvan', { adet: 160, boy: 47, ton: [92, 30, 34] });
  goz(DOKU.cicek, () => { for (let i = 0; i < 9; i++) { const a = i * 0.7 + r() * 0.5, L = 190 + r() * 40; x.strokeStyle = '#3c2f2b'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * L, Math.sin(a) * L); x.stroke(); for (let k = 0; k < 90; k++) { const t = 0.12 + r() * 0.92, px = Math.cos(a) * L * t + (r() - 0.5) * 34, py = Math.sin(a) * L * t + (r() - 0.5) * 34; x.fillStyle = renk(318 + r() * 14, 40 + r() * 18, 48 + r() * 24); x.beginPath(); x.ellipse(px, py, 5 + r() * 5, 3 + r() * 4, r() * 6, 0, 7); x.fill(); } } });
  // selvi: yukarı bakan pullu sürgünler
  goz(DOKU.selvi, () => { x.lineCap = 'round'; const ince = (px, py, a, L, k, l) => { const e = px + Math.cos(a) * L, f = py + Math.sin(a) * L; x.strokeStyle = renk(88 + r() * 20, 17 + r() * 8, l); x.lineWidth = 3 + k * 2.4; x.beginPath(); x.moveTo(px, py); x.lineTo(e, f); x.stroke(); if (k > 0) for (let i = 0; i < 7; i++) { const t = 0.2 + i / 7 * 0.8; ince(px + (e - px) * t, py + (f - py) * t, a + (i % 2 ? 1 : -1) * (0.35 + r() * 0.35), L * (0.52 - t * 0.2), k - 1, l + r() * 5); } }; for (let i = 0; i < 40; i++) { const px = (r() - 0.5) * 300, py = 235 - r() * 300; ince(px, py, -Math.PI / 2 + px * 0.0012 + (r() - 0.5) * 0.5, 110 + r() * 60, 2, 12 + i / 40 * 13); } });
  // fıstık çamı: iğne püskülleri
  goz(DOKU.cam, () => { x.lineCap = 'round'; for (let i = 0; i < 46; i++) { const a = r() * P2, d = Math.sqrt(r()) * 178, px = Math.cos(a) * d, py = Math.sin(a) * d, l = 16 + i / 46 * 16; for (let k = 0; k < 62; k++) { const b = r() * P2, L = 34 + r() * 30; x.strokeStyle = renk(88 + r() * 20, 30 + r() * 12, l + (r() - 0.4) * 10); x.lineWidth = 1.7; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(b) * L * 0.6, py + Math.sin(b) * L * 0.6 - 7, px + Math.cos(b) * L, py + Math.sin(b) * L - 3); x.stroke(); } } });
  return mipYap(new Uint8Array(x.getImageData(0, 0, W, H).data.buffer), W, H, HUC, 7, true);
}

// Küçük ölçülerde yaprak kaybolmasın: her düzeyde doluluk oranı ilk düzeydekine eşitlenir. Boş piksele komşu rengi yazılır, kenar kararmaz.
function mipYap(d0, W, H, G, N, doluluk) {
  const mip = [{ data: d0, width: W, height: H }], sut = W / G, oran = [];
  { const ort = new Float64Array(sut * H / G * 4), say = new Float64Array(sut * H / G); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, k = Math.floor(y / G) * sut + Math.floor(x / G), a = d0[o + 3]; for (let i = 0; i < 3; i++) ort[k * 4 + i] += d0[o + i] * a; ort[k * 4 + 3] += a; if (a > 100) say[k]++; } for (let k = 0; k < say.length; k++) oran[k] = say[k] / G / G;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, k = Math.floor(y / G) * sut + Math.floor(x / G); if (d0[o + 3] < 6) for (let i = 0; i < 3; i++) d0[o + i] = ort[k * 4 + i] / Math.max(1, ort[k * 4 + 3]); } }
  for (let n = 1; n < N; n++) {
    const { data: s, width: w } = mip[n - 1], W1 = W >> n, H1 = H >> n, G1 = G >> n, d = new Uint8Array(W1 * H1 * 4);
    for (let y = 0; y < H1; y++) for (let x = 0; x < W1; x++) { let r = 0, g = 0, b = 0, a = 0; for (const o of [(y * 2 * w + x * 2) * 4, (y * 2 * w + x * 2 + 1) * 4, ((y * 2 + 1) * w + x * 2) * 4, ((y * 2 + 1) * w + x * 2 + 1) * 4]) { const k = s[o + 3] + 0.5; r += s[o] * k; g += s[o + 1] * k; b += s[o + 2] * k; a += k; } const o = (y * W1 + x) * 4; d[o] = r / a; d[o + 1] = g / a; d[o + 2] = b / a; d[o + 3] = a / 4; }
    if (doluluk) for (let k = 0; k < oran.length; k++) { // eşik üstünde kalan pay aynı olana dek saydamlığı ölçekle
      const X = k % sut * G1, Y = Math.floor(k / sut) * G1, his = new Uint32Array(256); for (let y = 0; y < G1; y++) for (let x = 0; x < G1; x++) his[d[((Y + y) * W1 + X + x) * 4 + 3]]++; let t = 255, s_ = 0; while (t > 1 && s_ < oran[k] * G1 * G1) s_ += his[t--]; const kat = Math.min(3, Math.max(1, 102 / (t + 1)));
      for (let y = 0; y < G1; y++) for (let x = 0; x < G1; x++) { const o = ((Y + y) * W1 + X + x) * 4 + 3; d[o] = Math.min(255, d[o] * kat); }
    }
    mip.push({ data: d, width: W1, height: H1 });
  }
  return mip;
}
function mipDoku(mip, srgb) { const t = new THREE.DataTexture(mip[0].data, mip[0].width, mip[0].height); t.mipmaps = mip; t.generateMipmaps = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }

// ---------------- Kabuk: 1 m x 1 m ----------------
function kabukDokulari() {
  const N = 256, K = 3, renk = new Uint8Array(N * N * 4 * K), nor = new Uint8Array(N * N * 4 * K), a = gurultu(41, 5), b = gurultu(42, 11), c = gurultu(43, 64), e = gurultu(44, 26);
  const fn = [
    (u, v) => { // çınar: dökülen pullar. Krem, zeytin yeşili ve boz yamalar
      const q = (c(u, v) - 0.5) * 0.13, k1 = a(u + 0.03 * Math.sin(v * 19), v * 1) + (b(u, v) - 0.5) * 0.7 + q, k2 = b(u + 0.4, v + 0.2) + (a(u + 0.5, v + 0.3) - 0.5) * 0.9 + q, g = c(u, v) * 14 - 7 + (e(u, v) - 0.5) * 12;
      const [r, y] = k1 > 0.62 ? [[122, 113, 92], 1] : k2 > 0.6 ? [[133, 134, 99], 0.55] : k1 < 0.33 ? [[186, 177, 146], 0] : [[164, 158, 128], 0.25]; return [r[0] + g, r[1] + g, r[2] + g * 0.9, y + c(u, v) * 0.15]; },
    (u, v) => { // boyuna yarıklı kabuk: atkestanesi, ıhlamur, selvi
      const s = u * 11 + (b(u, v * 0.6) - 0.5) * 2.6 + (a(u, v) - 0.5) * 1.5, f = Math.abs(((s % 1) + 1) % 1 - 0.5) * 2, y = Math.pow(1 - f, 0.7) * (0.75 + e(u, v) * 0.4) , t = 0.42 + y * 0.62 + (c(u, v) - 0.5) * 0.22; return [112 * t, 101 * t, 86 * t, y * 1.6 + c(u, v) * 0.2]; },
    (u, v) => { // çam: kızıl boz iri pullar
      const s = u * 6 + (a(u, v) - 0.5) * 1.6, S = Math.floor(s), w = v * 3 + ((S % 2) + 2) % 2 * 0.5 + (b(u, v) - 0.5) * 0.9, d = Math.min(0.5 - Math.abs(s - S - 0.5), (0.5 - Math.abs(w - Math.floor(w) - 0.5)) * 1.7), y = Math.min(1, d / 0.13), t = 0.36 + y * 0.6 + (c(u, v) - 0.5) * 0.24 + (e(u, v) - 0.5) * 0.24; return [132 * t, 106 * t, 88 * t, y * 1.6 + c(u, v) * 0.2]; },
  ], ort = [];
  fn.forEach((f, k) => { const H = new Float32Array(N * N), O = [0, 0, 0]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = f(x / N, y / N), o = (k * N * N + y * N + x) * 4; for (let i = 0; i < 3; i++) { renk[o + i] = Math.max(0, Math.min(255, s[i])); O[i] += renk[o + i] / N / N; } renk[o + 3] = 255; H[y * N + x] = s[3]; } normalYap(H, N, 1.1, () => 0.9, nor, k * N * N * 4); ort.push(O); });
  const dizi = (v, s) => { const t = new THREE.DataArrayTexture(v, N, N, K); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (s) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { renk: dizi(renk, true), nor: dizi(nor, false), ort };
}

// ---------------- Büyütme ----------------
class Ag { // geometri biriktirici. ek: (gölgelik, esneme, faz)
  constructor() { this.p = []; this.n = []; this.u = []; this.e = []; this.i = []; }
  kart(m, nor, yan, b, hucre, merkez, isik, r) { // m ortası, b yarım boyu
    const o = this.p.length / 3, dik = new V3().crossVectors(nor, yan), cu = hucre % SUT / SUT, cv = Math.floor(hucre / SUT) / SAT, f = r(), v = new V3(), N = new V3(), pay = 0.004, ay = r() < 0.5;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.copy(m).addScaledVector(yan, x * b).addScaledVector(dik, y * b); this.p.push(v.x, v.y, v.z); merkez(v, N, nor); this.n.push(N.x, N.y, N.z);
      this.u.push(cu + ((ay ? x : -x) * 0.5 + 0.5) * (1 - pay * 2) / SUT + pay / SUT, cv + ((y * 0.5 + 0.5) * (1 - pay * 2) + pay) / SAT); this.e.push(isik(v), 1, f);
    } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  boru(yol, yar, seg, es0 = 0, es1 = 0) { // yol: noktalar, yar: yarıçaplar
    const t = new V3(), a = new V3(), b = new V3(), rep = Math.max(1, Math.round(yar[0] * 6.283 / 0.9)); let L = 0, o = 0; a.set(1, 0, 0.13).normalize();
    yol.forEach((p, k) => { t.subVectors(yol[Math.min(k + 1, yol.length - 1)], yol[Math.max(0, k - 1)]).normalize(); b.crossVectors(t, a).normalize(); a.crossVectors(b, t).normalize(); if (k) L += p.distanceTo(yol[k - 1]); const O = this.p.length / 3, es = es0 + (es1 - es0) * k / (yol.length - 1);
      for (let i = 0; i <= seg; i++) { const w = i / seg * 6.2832, c = Math.cos(w), s = Math.sin(w), nx = a.x * c + b.x * s, ny = a.y * c + b.y * s, nz = a.z * c + b.z * s; this.p.push(p.x + nx * yar[k], p.y + ny * yar[k], p.z + nz * yar[k]); this.n.push(nx, ny, nz); this.u.push(i / seg * rep, L); this.e.push(k ? 1 : 0.75, es, 0); if (k && i < seg) this.i.push(o + i, O + i, o + i + 1, o + i + 1, O + i, O + i + 1); } o = O; });
  }
}
// Kübik eğri üstünde noktalar, biraz eğri büğrü
const egri = (a, k, b, n, r, sap) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 1 - t, q = sap * Math.sin(t * Math.PI); return new V3(a.x * s * s + 2 * k.x * s * t + b.x * t * t + (r() - 0.5) * q, a.y * s * s + 2 * k.y * s * t + b.y * t * t + (r() - 0.5) * q, a.z * s * s + 2 * k.z * s * t + b.z * t * t + (r() - 0.5) * q); });
const inceli = (a, b, n, us = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * Math.pow(i / n, us));

// Türlerin ölçüleri (metre). H boy, R taç yarıçapı, cat gövdenin çatallandığı yer, lob: yaprak yığınları
const TUR = {
  cinar: { H: 16, R: 5.6, cat: 5, gov: 0.36, alt: 5.8, lob: 17, lr: [1.5, 2.4], kart: 22, kb: [0.75, 1.1], doku: ['cinar', 'cinar', 'cinar2'], kabuk: 0, orta: 0.5, egik: 0.7, tac: [1, 1, 1] },
  kestane: { H: 13, R: 4.6, cat: 2.8, gov: 0.31, alt: 3, lob: 17, lr: [1.5, 2.2], kart: 23, kb: [0.72, 1], doku: ['kestane'], kabuk: 1, orta: 0.5, egik: 0.25, tac: [1, 1, 1] },
  ihlamur: { H: 12, R: 3.7, cat: 3, gov: 0.24, alt: 3, lob: 14, lr: [1.2, 1.9], kart: 23, kb: [0.62, 0.92], doku: ['ihlamur'], kabuk: 1, orta: 0.5, egik: 0.3, sivri: 0.75, tac: [1, 1, 1] },
  cam: { H: 12.5, R: 4.8, cat: 7.4, gov: 0.27, alt: 9, lob: 15, lr: [1.1, 1.7], bas: 0.62, kart: 22, kb: [0.55, 0.85], doku: ['cam'], kabuk: 2, orta: 0.5, egik: 1.3, tac: [1, 1, 1] },
  erguvan: { H: 6.2, R: 2.9, cat: 0.7, gov: 0.13, alt: 1.9, lob: 12, lr: [0.8, 1.3], kart: 19, kb: [0.5, 0.72], doku: ['erguvan'], kabuk: 1, orta: 0.52, egik: 0.5, govde: 3, tac: [1, 1, 1] },
};
TUR.cicekli = { ...TUR.erguvan, doku: ['cicek', 'cicek', 'erguvan'] };

function buyut(ad, tohum) {
  const r = rast(tohum), Y = new Ag(), G = new Ag(), O = new Ag(), OG = new Ag(), rn = (a, b) => a + (b - a) * r(), yon = () => { const y = r() * 2 - 1, a = r() * 6.2832, s = Math.sqrt(1 - y * y); return new V3(Math.cos(a) * s, y, Math.sin(a) * s); };
  if (ad === 'selvi') { // dar sütun: dıştan örtülü, içi koyu
    const H = 14 + r() * 2, R = 0.95 + r() * 0.25, gen = y => { const t = (y - 0.5) / (H - 0.5); return R * Math.pow(Math.max(0, Math.sin(Math.min(1, t * 1.02 + 0.13) * Math.PI)), 0.62) * (1 - t * 0.35); };
    G.boru([new V3(), new V3(0, 0.3, 0), new V3(0, 2, 0), new V3(0, H * 0.7, 0)], [0.27, 0.19, 0.16, 0.05], 8, 0, 0.6); OG.boru([new V3(), new V3(0, 2, 0), new V3(0, H * 0.7, 0)], [0.22, 0.16, 0.05], 5, 0, 0.6);
    const isik = v => { const g = gen(v.y) || 0.1, d = Math.hypot(v.x, v.z) / (g + 0.25); return 0.3 + 0.7 * Math.min(1, Math.max(0, (d - 0.3) / 0.65)); }, mer = (v, N, k) => N.set(v.x, 0.35 + (v.y / H - 0.5) * 0.4, v.z).normalize().multiplyScalar(0.8).addScaledVector(k, 0.35).normalize(), n = 330;
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, y = 0.7 + (H - 1.1) * Math.pow(t, 1.06), a = k * 2.39996, g = gen(y) * rn(0.66, 0.98), b = rn(0.42, 0.62) * (1.05 - t * 0.35), m = new V3(Math.cos(a) * g, y, Math.sin(a) * g), nor = new V3(Math.cos(a), rn(-0.1, 0.4), Math.sin(a)).addScaledVector(yon(), 0.45).normalize(), yan = new V3().crossVectors(YU, nor).normalize(); Y.kart(m, nor, yan, b, DOKU.selvi, mer, isik, r); if (k % 3 === 0) O.kart(m, nor, yan, b * 1.62, DOKU.selvi, mer, isik, r); }
    return { Y, G, O, OG, H: H + 0.4, R: R + 0.7, kabuk: 1, ad };
  }
  const T = TUR[ad], egik = new V3(rn(-1, 1), 0, rn(-1, 1)).normalize().multiplyScalar(T.egik * r()), C = new V3(egik.x * 1.4, (T.alt + T.H) / 2, egik.z * 1.4), hy = (T.H - T.alt) / 2, lob = [];
  // Yaprak yığınları tacın kabuğuna dağılır; boyları ve yerleri düzensiz, aralarında gök görünür
  for (let k = 0; k < T.lob; k++) { const y = 1 - (k + 0.5) / T.lob * 1.82, a = k * 2.39996 + r() * 0.7, s = Math.sqrt(Math.max(0, 1 - y * y)) * (T.sivri ? 1 - Math.max(0, y) * 0.45 : 1), d = rn(0.62, 0.93), R = rn(...T.lr) * (y < -0.4 ? 0.82 : 1); lob.push({ c: new V3(C.x + Math.cos(a) * s * (T.R - R * 0.75) * d, C.y + y * (hy - R * 0.6) * rn(0.85, 1.05), C.z + Math.sin(a) * s * (T.R - R * 0.75) * d), R, B: R * (T.bas || rn(0.72, 0.9)) }); }
  lob.push({ c: C.clone(), R: T.lr[1] * 1.15, B: T.lr[1] * (T.bas || 1), ic: true });
  // Gövde ve ana dallar: her yığına bir dal gider, komşu yığınlar aynı ana daldan ayrılır
  const cat = new V3(egik.x * 0.45, T.cat, egik.z * 0.45), govde = T.govde || 1;
  if (govde === 1) { const K = new V3(egik.x * 0.1 + rn(-0.15, 0.15), T.cat * 0.5, egik.z * 0.1 + rn(-0.15, 0.15)), g = T.gov, yol = egri(new V3(0, -0.25, 0), K, cat, 6, r, 0.16); yol.splice(1, 0, new V3(yol[0].x * 0.7, 0.22, yol[0].z * 0.7)); G.boru(yol, [g * 1.65, g * 1.22, g * 1.04, g * 0.98, g * 0.94, g * 0.9, g * 0.87, g * 0.86], 10, 0, 0.1); OG.boru([yol[0], yol[1], yol[4], cat], [g * 1.6, g * 1.15, g * 0.95, g * 0.86], 6, 0, 0.1); }
  const ana = Array.from({ length: govde > 1 ? 3 : ad === 'cam' ? 6 : 5 }, (_, i) => ({ a: i / (govde > 1 ? 3 : ad === 'cam' ? 6 : 5) * 6.2832 + r() * 0.6, l: [] }));
  for (const L of lob) { if (L.ic) continue; const a = Math.atan2(L.c.z - cat.z, L.c.x - cat.x); ana.reduce((e, d) => Math.cos(d.a - a) > Math.cos(e.a - a) ? d : e).l.push(L); }
  for (const A of ana) { if (!A.l.length) continue; const m = A.l.reduce((s, L) => s.add(L.c), new V3()).divideScalar(A.l.length), bas = govde > 1 ? new V3(Math.cos(A.a) * 0.12, -0.1, Math.sin(A.a) * 0.12) : cat.clone().add(new V3(0, -rn(0, 0.5), 0)), dirsek = bas.clone().lerp(m, 0.62); dirsek.y += (m.y - bas.y) * 0.1; const kk = bas.clone().lerp(dirsek, 0.45); kk.y += ad === 'cam' ? -0.3 : (m.y - bas.y) * 0.12; const g0 = T.gov * (govde > 1 ? 0.8 : 0.62), g1 = g0 * 0.6;
    const yol = egri(bas, kk, dirsek, 5, r, 0.3); G.boru(yol, inceli(g0, g1, 5), 7, 0.1, 0.4); OG.boru([yol[0], yol[2], yol[5]], [g0, g0 * 0.8, g1], 4, 0.1, 0.4);
    for (const L of A.l) { const b0 = yol[r() < 0.35 ? 3 : r() < 0.5 ? 4 : 5], k2 = b0.clone().lerp(L.c, 0.5); k2.y += rn(-0.1, 0.5); const d = egri(b0, k2, L.c, 4, r, 0.28), g2 = g1 * rn(0.5, 0.75); G.boru(d, inceli(g2, g2 * 0.35, 4), 5, 0.4, 0.8); OG.boru([d[0], d[4]], [g2, g2 * 0.35], 3, 0.4, 0.8);
      for (let q = 0; q < 3; q++) { const y = yon(); y.y = Math.abs(y.y) * 0.8 - 0.1; const u = L.c.clone().add(new V3(y.x * L.R, y.y * L.B, y.z * L.R).multiplyScalar(0.8)); G.boru([d[3], d[3].clone().lerp(u, 0.55).add(new V3(0, 0.12, 0)), u], [g2 * 0.42, g2 * 0.3, 0.012], 3, 0.8, 1); } } }
  // Gölgelik: yığının içi ve altı, tacın içi koyu
  const icinde = v => { let e = 1e9; for (const L of lob) e = Math.min(e, Math.hypot((v.x - L.c.x) / L.R, (v.y - L.c.y) / L.B, (v.z - L.c.z) / L.R) / (L.ic ? 0.9 : 1)); return e; };
  const tac = v => Math.hypot((v.x - C.x) / T.R, (v.y - C.y) / hy, (v.z - C.z) / T.R);
  for (const L of lob) for (let k = 0, n = Math.round(T.kart * (L.ic ? 0.5 : 1)); k < n; k++) {
    const d = yon(); if (d.y < -0.3) d.y *= 0.55; const dis = L.c.clone().sub(C).normalize(); if (d.dot(dis) < -0.35) d.addScaledVector(dis, 0.7); d.normalize();
    const m = new V3(L.c.x + d.x * L.R * rn(0.55, 1), L.c.y + d.y * L.B * rn(0.55, 1), L.c.z + d.z * L.R * rn(0.55, 1)), nor = d.clone().multiplyScalar(0.7).addScaledVector(yon(), 0.75).add(new V3(0, 0.3, 0)).normalize(), yan = new V3().crossVectors(yon(), nor).normalize(), b = rn(...T.kb);
    const mer = (v, N, k) => { N.set((v.x - L.c.x) / L.R, (v.y - L.c.y) / L.B, (v.z - L.c.z) / L.R).multiplyScalar(0.6); N.x += (v.x - C.x) / T.R * 0.55; N.y += (v.y - C.y) / hy * 0.55 + 0.12; N.z += (v.z - C.z) / T.R * 0.55; N.normalize().addScaledVector(k, k.dot(N) > 0 ? 0.35 : -0.35).normalize(); };
    const isik = v => { const t = Math.min(1, tac(v)), alt = Math.min(1, Math.max(0, (v.y - L.c.y) / L.B * 0.5 + 0.55)); return Math.min(1, (0.36 + 0.44 * t * t + 0.12 * Math.min(1.4, icinde(v))) * (0.66 + 0.4 * alt)); };
    const h = DOKU[T.doku[Math.floor(r() * T.doku.length)]]; Y.kart(m, nor, yan, b, h, mer, isik, r); if (r() < T.orta) O.kart(m, nor, yan, b * 1.36, h, mer, isik, r);
  }
  let R = 0, H = 0; for (let i = 0; i < Y.p.length; i += 3) { R = Math.max(R, Math.abs(Y.p[i]), Math.abs(Y.p[i + 2])); H = Math.max(H, Y.p[i + 1]); }
  return { Y, G, O, OG, H, R, kabuk: T.kabuk, ad };
}

// ---------------- Uzak kart: ağaç yazılımla çizilir ----------------
const UG = 256, USUT = 6;
function uzakBas(cesit, yap, kabuk) {
  const S = UG * 2, sat = Math.ceil(cesit.length * 2 / USUT), W = USUT * UG, H = sat * UG, renk = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4);
  const Z = new Float32Array(S * S), C = new Uint8Array(S * S * 3), Nn = new Float32Array(S * S * 3);
  cesit.forEach((t, k) => { for (let bak = 0; bak < 2; bak++) {
    Z.fill(-1e9); C.fill(0); const ux = p => bak ? p[2] : p[0], uz = p => bak ? -p[0] : p[2], olc = S / (t.R * 2), oly = S / t.H;
    const ucgenler = (A, yaprak) => { const al = i => { const p = [A.p[i * 3], A.p[i * 3 + 1], A.p[i * 3 + 2]], n = [A.n[i * 3], A.n[i * 3 + 1], A.n[i * 3 + 2]]; return [(ux(p) + t.R) * olc, p[1] * oly, uz(p), ux(n), n[1], uz(n), A.u[i * 2], A.u[i * 2 + 1], A.e[i * 3]]; };
      const M = yap[yaprak ? Math.min(3, Math.max(0, Math.round(Math.log2(HUC / (1.7 * olc))))) : 0], or = kabuk.ort[t.kabuk];
      for (let i = 0; i < A.i.length; i += 3) { const a = al(A.i[i]), b = al(A.i[i + 1]), c = al(A.i[i + 2]), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(S - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(S - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - a[0], py = y + 0.5 - a[1], w1 = (px * (c[1] - a[1]) - (c[0] - a[0]) * py) / D, w2 = ((b[0] - a[0]) * py - px * (b[1] - a[1])) / D, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const o = y * S + x, f = q => a[q] * w0 + b[q] * w1 + c[q] * w2, z = f(2); if (z <= Z[o]) continue; const ao = f(8);
          if (yaprak) { const q = (Math.min(M.height - 1, f(7) * M.height | 0) * M.width + Math.min(M.width - 1, f(6) * M.width | 0)) * 4; if (M.data[q + 3] < 102) continue; for (let e = 0; e < 3; e++) C[o * 3 + e] = M.data[q + e]; } else for (let e = 0; e < 3; e++) C[o * 3 + e] = or[e];
          Z[o] = z; Nn[o * 3] = f(3); Nn[o * 3 + 1] = f(4); Nn[o * 3 + 2] = ao; } } };
    ucgenler(t.G, false); ucgenler(t.Y, true);
    const g = k * 2 + bak, X = g % USUT * UG, Yy = Math.floor(g / USUT) * UG;
    for (let y = 0; y < UG; y++) for (let x = 0; x < UG; x++) { let n = 0; const s = [0, 0, 0, 0, 0, 0]; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = (y * 2 + j) * S + x * 2 + i; if (Z[o] < -1e8) continue; n++; for (let e = 0; e < 3; e++) { s[e] += C[o * 3 + e]; s[e + 3] += Nn[o * 3 + e]; } } const o = ((Yy + y) * W + X + x) * 4, kn = x === 0 || x === UG - 1 || y === UG - 1; renk[o + 3] = nor[o + 3] = kn ? 0 : n * 63.75; if (n) for (let e = 0; e < 3; e++) { renk[o + e] = s[e] / n; nor[o + e] = e < 2 ? (s[e + 3] / n * 0.5 + 0.5) * 255 : s[5] / n * 255; } }
  } });
  return { renk: mipDoku(mipYap(renk, W, H, UG, 6, true), true), nor: mipDoku(mipYap(nor, W, H, UG, 6, false), false), sat };
}

// ---------------- Malzeme ----------------
// Yaprak ışığı geçirir: güneşe karşı bakınca sarı yeşil parlar, gölge yüzü simsiyah kalmaz
class YaprakIsigi extends THREE.PhysicalLightingModel {
  direct({ lightDirection: L, lightColor, reflectedLight }) {
    const nl = normalView.dot(L), on = nl.mul(0.72).add(0.28).clamp(), kars = positionViewDirection.negate().dot(L).clamp(), gec = kars.mul(kars).mul(kars).mul(0.75).add(nl.negate().clamp().mul(0.3)).add(0.06), par = normalView.dot(L.add(positionViewDirection).normalize()).clamp().pow(18).mul(0.02);
    reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseContribution.mul(on).add(diffuseContribution.mul(vec3(1.25, 1.35, 0.45)).mul(gec)).mul(1 / Math.PI).add(par)));
  }
  indirectRadiance() {} indirectSpecular() {}
}
class YaprakMalzemesi extends THREE.MeshStandardNodeMaterial { setupLightingModel() { return new YaprakIsigi(); } }

const goz = uniform(new V3(0, 1e4, 0)); // bakanın yeri: gölge çizilirken de aynı kalır
const yerA = () => attribute('aYer', 'vec4'), olcA = () => attribute('aOlc', 'vec4');
const uzak_ = y => y.xyz.sub(vec3(goz.x, goz.y, goz.z)).length();
const gorun = (y, giris, cikis) => { const d = varying(uzak_(y)), n = interleavedGradientNoise(screenCoordinate.xy); let k = bool(true); if (cikis) k = k.and(n.greaterThanEqual(smoothstep(cikis[0], cikis[1], d))); if (giris) k = k.and(n.lessThan(smoothstep(giris[0], giris[1], d))); return k; };
function yerlestir(m, y, o, giris, cikis) { // ağacı yerine koy, rüzgârda salla
  const e = attribute('ek', 'vec3'), c = cos(y.w), s = sin(y.w), don = v => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))), p = positionGeometry.mul(vec3(o.x, o.y, o.x)), faz = y.x.mul(0.045).add(y.z.mul(0.06));
  const es = sin(time.mul(0.9).sub(faz)).mul(0.6).add(sin(time.mul(1.73).sub(faz.mul(2.1))).mul(0.4)).add(0.5).mul(p.y.mul(p.y)).mul(0.00055), tit = sin(time.mul(3.4).add(e.z.mul(40)).add(faz.mul(9))).mul(e.y.mul(e.y)).mul(0.035);
  m.positionNode = don(p).add(y.xyz).add(vec3(es.add(tit), tit.mul(0.8), es.mul(0.5).sub(tit))); const N = varying(don(normalGeometry)); m.maskNode = gorun(y, giris, cikis); m.maskShadowNode = bool(true); return { N, e };
}
const boya = (c, o) => c.mul(mix(vec3(0.86, 1.02, 0.95), vec3(1.2, 1.02, 0.72), o.w)).mul(o.z); // ağaçtan ağaca ton

export function agaclariKur(h, carpisma) {
  const grup = new THREE.Group(), r = rast(21), yer = [], izg = new Map(), SELVI = 'selvi';
  const cesit = [['cinar', 3], ['cinar', 17], ['cinar', 40], ['kestane', 5], ['ihlamur', 8], ['ihlamur', 23], [SELVI, 6], [SELVI, 12], ['cam', 11], ['erguvan', 14], ['cicekli', 14], ['cam', 29]].map(([a, t]) => buyut(a, t)), turC = {}; cesit.forEach((c, i) => (turC[c.ad] ||= []).push(i));
  // ---- nereye hangi ağaç ----
  const ek = (x, z, ad, s, serbest) => { const T = TUR[ad]?.R || 1.4, R = T * s, H = 8, a = Math.floor(x / H), b = Math.floor(z / H); if (!serbest) for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of izg.get(i * 100003 + j) || []) if (Math.hypot(q[0] - x, q[1] - z) < (q[2] + R) * 0.62) return false; const q = [x, z, R, ad, s]; (izg.get(a * 100003 + b) || izg.set(a * 100003 + b, []).get(a * 100003 + b)).push(q); yer.push(q); return true; };
  const acik = (x, z, ust) => { let R = 2.4; while (R < ust && !carpisma.daire(x, z, R + 0.6)) R += 0.6; return R; }; // yapıya değmeden açılabilecek taç
  const cami = []; for (const b of h.binalar) if (b.t === 1) { let x = 0, z = 0; for (let i = 0; i < b.p.length; i += 2) { x += b.p[i] * 2 / b.p.length; z += b.p[i + 1] * 2 / b.p.length; } cami.push([x, z]); }
  const camiYakin = (x, z) => cami.some(c => Math.hypot(c[0] - x, c[1] - z) < 65);
  for (let i = 0; i < h.agaclar.length; i += 2) { const x = h.agaclar[i], z = h.agaclar[i + 1], t = r(), ad = camiYakin(x, z) && t < 0.4 ? SELVI : t < 0.75 ? 'cinar' : t < 0.9 ? 'ihlamur' : 'kestane', R = acik(x, z, 6.5); ek(x, z, ad, ad === SELVI ? 0.6 + r() * 0.4 : Math.min(1.1, R / TUR[ad].R) * (0.8 + r() * 0.2), true); }
  const yolIz = new Set(); for (const y of h.yollar) if (y.s < 6) for (let i = 2; i < y.p.length; i += 2) { const L = Math.hypot(y.p[i] - y.p[i - 2], y.p[i + 1] - y.p[i - 1]); for (let t = 0; t <= L; t += 2) yolIz.add(Math.round((y.p[i - 2] + (y.p[i] - y.p[i - 2]) * t / L) / 5) + ',' + Math.round((y.p[i - 1] + (y.p[i + 1] - y.p[i - 1]) * t / L) / 5)); }
  // cadde ağaçları: bir cadde boyunca aynı tür, taç cephelere göre budanmış
  for (const y of h.yollar) if (y.s < 3 && !y.alt && !y.rampa && y.L > 20) { const c = rast(y.ad ? [...y.ad].reduce((s, k) => s * 31 + k.charCodeAt(0) | 0, 7) : y.no)(), ad = c < 0.5 ? 'cinar' : c < 0.82 ? 'ihlamur' : 'kestane'; for (const s of [-1, 1]) for (let L = 8 + r() * 6; L < y.L - 6; L += 13 + r() * 6) { if (r() < 0.45) continue; const q = h.yolNokta(y, L, (y.w / 2 + 1.5) * s); if (!h.kaldirimda(q.x, q.z) || h.kopru(q.x, q.z) !== null || h.yolBul(q.x, q.z, 1, 5) || carpisma.daire(q.x, q.z, 2.4)) continue; const R = acik(q.x, q.z, 4.6); if (ek(q.x, q.z, ad, R / TUR[ad].R * (0.86 + r() * 0.2))) yer.at(-1).cukur = Math.atan2(q.dx, q.dz); } }
  for (let z = h.z0; z < h.z1; z += 8) for (let x = h.x0; x < h.x1; x += 8) {
    const px = x + r() * 7, pz = z + r() * 7, y = h.yesil(px, pz), t = r(), u = r();
    if (y < 100 || t > (y > 200 ? 0.72 : 0.16) || h.kiyiya(px, pz) < 5) continue;
    if (yolIz.has(Math.round(px / 5) + ',' + Math.round(pz / 5)) || carpisma.daire(px, pz, 2.2) || h.binalarda?.(px, pz) || h.yayada(px, pz)) continue;
    const kume = Math.sin(px * 0.021 + Math.sin(pz * 0.017) * 2) * 0.5 + 0.5, cm = camiYakin(px, pz), ad = u < (cm ? 0.42 : 0.07) ? SELVI : u < 0.5 + kume * 0.12 ? 'cinar' : u < 0.7 ? 'ihlamur' : u < 0.82 ? 'kestane' : u < 0.82 + kume * 0.11 ? 'cam' : u < 0.955 ? 'erguvan' : u < 0.968 ? 'cicekli' : 'ihlamur';
    const R = acik(px, pz, 7), T = TUR[ad]; ek(px, pz, ad, T ? Math.min(y > 200 ? 1.3 : 0.95, R / T.R) * (0.72 + r() * 0.3) : 0.62 + r() * 0.5);
  }
  for (const [x, z, , ad, s] of yer) { const u = h.yuzey(x, z) + 2.5, g = Math.max(0.12, (TUR[ad]?.gov || 0.2) * s * 0.9); carpisma.ekle(x - g, z, x + g, z, u); carpisma.ekle(x, z - g, x, z + g, u); }
  h.agacYer = yer; h.agacSerildi?.(yer);
  // ---- kopyalar ----
  const N = yer.length, sinir = new THREE.Sphere(new V3(), 1e5), top = new Float32Array(N * 8), liste = cesit.map(() => []);
  yer.forEach(([x, z, , ad, s], i) => { const c = turC[ad], k = c[Math.floor(r() * c.length)]; liste[k].push(i); top.set([x, h.yuzey(x, z) - 0.06, z, r() * 6.283, s, s * (0.92 + r() * 0.2), 0.84 + r() * 0.3, r()], i * 8); });
  const mip = yaprakAtlasi(), yap = mipDoku(mip, true), kab = kabukDokulari(), uzk = uzakBas(cesit, mip, kab), hepsi = [];
  const geo = (A, m) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2)); g.setAttribute('ek', new THREE.Float32BufferAttribute(A.e, 3)); g.setIndex(A.i); g.setAttribute('aYer', m.y); g.setAttribute('aOlc', m.o); g.instanceCount = 0; g.boundingSphere = sinir; return g; };
  const yaprakM = [[null, YAKIN], [YAKIN, ORTA]].map(([gi, ci]) => { const m = new YaprakMalzemesi({ side: THREE.DoubleSide, alphaTest: 0.4, roughness: 1 }), y = yerA(), o = olcA(), { N, e } = yerlestir(m, y, o, gi, ci), t = texture(yap, uv()); m.alphaToCoverage = true; m.colorNode = vec4(boya(t.rgb, varying(o)), t.a); m.normalNode = transformNormalToView(normalize(N)); m.aoNode = varying(e.x); return m; });
  const govdeM = [0, 1, 2].map(k => [[null, YAKIN], [YAKIN, ORTA]].map(([gi, ci], u) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), { N, e } = yerlestir(m, yerA(), olcA(), gi, ci), n = normalize(N), t = texture(kab.nor, uv()).depth(k).xy.mul(2).sub(1), T = normalize(cross(vec3(0, 1, 0.01), n)), a = varying(positionGeometry.y); m.colorNode = texture(kab.renk, uv()).depth(k).rgb.mul(varying(olcA()).z).mul(smoothstep(-0.1, 1.1, a).mul(0.35).add(0.65)); m.normalNode = transformNormalToView(u ? n : normalize(n.add(T.mul(t.x.mul(0.8))).add(vec3(0, t.y.mul(0.8), 0)))); m.aoNode = varying(e.x); return m; }));
  cesit.forEach((c, k) => { const n = liste[k].length; if (!n) return; for (const [d, Y, G] of [[0, c.Y, c.G], [1, c.O, c.OG]]) {
    const oz = { y: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), o: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) }, ms = [new THREE.Mesh(geo(Y, oz), yaprakM[d]), new THREE.Mesh(geo(G, oz), govdeM[c.kabuk][d])];
    for (const m of ms) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; if (!d) m.layers.set(1); grup.add(m); } hepsi.push({ d, l: liste[k], oz, ms });
  } });
  { // uzak kartlar: hepsi tek çizim
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const Y = new Float32Array(N * 4), O = new Float32Array(N * 4), K = new Float32Array(N * 4); liste.forEach((l, k) => l.forEach(i => { Y.set(top.subarray(i * 8, i * 8 + 4), i * 4); O.set(top.subarray(i * 8 + 4, i * 8 + 8), i * 4); K.set([k * 2 + (i & 1), cesit[k].R, cesit[k].H, i & 2 ? 1 : -1], i * 4); })); g.setAttribute('aYer', new THREE.InstancedBufferAttribute(Y, 4)); g.setAttribute('aOlc', new THREE.InstancedBufferAttribute(O, 4)); g.setAttribute('aKart', new THREE.InstancedBufferAttribute(K, 4)); g.instanceCount = N; g.boundingSphere = sinir;
    const m = new YaprakMalzemesi({ side: THREE.DoubleSide, alphaTest: 0.4, roughness: 1 }), y = yerA(), o = olcA(), k = attribute('aKart', 'vec4'), q = positionGeometry, var_ = step(ORTA[0], uzak_(y)), bk = cameraPosition.sub(y.xyz), sag = normalize(vec3(bk.z, 0, bk.x.negate())), on = normalize(bk), yuk = normalize(mix(vec3(0, 1, 0), cross(on, sag), 0.45));
    const kur = (s, u) => y.xyz.add(s.mul(q.x.mul(k.y).mul(o.x)).add(u.mul(q.y.mul(k.z).mul(o.y))).mul(var_)); m.positionNode = kur(sag, yuk);
    m.castShadowPositionNode = kur(normalize(vec3(cameraWorldMatrix.element(0).x, 0, cameraWorldMatrix.element(0).z)), vec3(0, 1, 0)); // gölgede kart güneşe döner
    m.maskNode = gorun(y, ORTA, null); m.maskShadowNode = bool(true); m.alphaToCoverage = true;
    const st = vec2(USUT, uzk.sat), hu = varying(vec2(k.x.mod(USUT), k.x.div(USUT).floor())), T = vec2(uv().x.sub(0.5).mul(varying(k.w)).add(0.5), uv().y).add(hu).div(st), c = texture(uzk.renk, T), n = texture(uzk.nor, T), nx = n.x.mul(2).sub(1).mul(varying(k.w)), ny = n.y.mul(2).sub(1), nz = sqrt(float(1).sub(nx.mul(nx)).sub(ny.mul(ny)).max(0.02));
    m.colorNode = vec4(boya(c.rgb, varying(o)).mul(vec3(0.62, 0.66, 0.7)), c.a); // tek kart kendine gölge düşürmez, farkı renk kapatır
    m.normalNode = transformNormalToView(normalize(varying(sag).mul(nx).add(vec3(0, 1, 0).mul(ny)).add(normalize(varying(vec3(on.x, 0, on.z))).mul(nz)))); m.aoNode = n.z;
    const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.castShadow = e.receiveShadow = true; grup.add(e);
    // Bakan yer değiştirince yakın ve orta ağaçların listesi yeniden kurulur
    const son = new V3(1e9, 0, 0), p = new V3(); const dagit = () => { for (const { d, l, oz, ms } of hepsi) { let n = 0; const a = d ? YAKIN[0] - 5 : -1, b = (d ? ORTA[1] : YAKIN[1]) + 5; for (const i of l) { const o = i * 8, u = Math.hypot(top[o] - p.x, top[o + 1] - p.y, top[o + 2] - p.z); if (u < a || u > b) continue; for (let e = 0; e < 4; e++) { oz.y.array[n * 4 + e] = top[o + e]; oz.o.array[n * 4 + e] = top[o + 4 + e]; } n++; } if (n) { oz.y.needsUpdate = oz.o.needsUpdate = true; } for (const m of ms) { m.geometry.instanceCount = n; m.visible = n > 0; } } };
    e.onBeforeRender = (_, __, kam) => { if (!kam.isPerspectiveCamera) return; p.setFromMatrixPosition(kam.matrixWorld); p.y = Math.abs(p.y); goz.value.copy(p); if (son.distanceTo(p) > 3) { son.copy(p); dagit(); } }; // suyun aynasında kamera ters yandadır
  }
  // kaldırımdaki ağacın dibi: granit çerçeve içinde toprak
  const cuk = yer.filter(q => q.cukur !== undefined).map(q => [q[0], h.ayak(q[0], q[1]), q[1], q.cukur]); if (cuk.length) {
    const K = 0.68, cer = birlestir([[0, K, K * 2 + 0.16, 0.16], [0, -K, K * 2 + 0.16, 0.16], [K, 0, 0.16, K * 2 - 0.16], [-K, 0, 0.16, K * 2 - 0.16]].map(([x, z, a, b]) => new THREE.BoxGeometry(a, 0.3, b).translate(x, -0.115, z))), top_ = new THREE.PlaneGeometry(K * 2, K * 2).rotateX(-Math.PI / 2).translate(0, 0.012, 0), P = positionWorld.xz, F = h.zd.foto.asfalt_eski, t = texture(F.renk, P.div(0.9)).r.div(F.ort[0]);
    const a = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 }), b = new THREE.MeshStandardNodeMaterial({ roughness: 1 }), ca = vec3(0.17, 0.165, 0.155).mul(t.mul(0.5).add(0.5)), cb = mix(vec3(0.05, 0.038, 0.027), vec3(0.13, 0.085, 0.04), smoothstep(1.1, 1.45, t)).mul(t.mul(0.5).add(0.5)); a.colorNode = ca; b.colorNode = cb; a.emissiveNode = sokakIsigi(ca); b.emissiveNode = sokakIsigi(cb);
    for (const [G, M] of [[cer, a], [top_, b]]) { const m = cokla(G, M, cuk), D = new THREE.Matrix4(), X = new V3(), Yk = new V3(), Zz = new V3(); m.castShadow = false; cuk.forEach(([x, y, z, a], i) => { const e = 0.7; Yk.set(h.yuzey(x - e, z) - h.yuzey(x + e, z), e * 2, h.yuzey(x, z - e) - h.yuzey(x, z + e)).normalize(); X.set(Math.cos(a), 0, -Math.sin(a)); Zz.crossVectors(X, Yk).normalize(); X.crossVectors(Yk, Zz); m.setMatrixAt(i, D.makeBasis(X, Yk, Zz).setPosition(x, y, z)); }); // yokuşta yere yatar
      grup.add(m); }
  }
  grup.userData.sayi = N;
  return grup;
}
