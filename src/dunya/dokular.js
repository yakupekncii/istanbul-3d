// Bütün yüzey dokuları burada, tarayıcıda çizilir. Dosya indirmek gerekmez.
import * as THREE from 'three/webgpu';

export const rast = (t => () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; });

export function gurultu(tohum, n) { // kenarları birbirine uyan gürültü
  const r = rast(tohum), g = Float32Array.from({ length: n * n }, r);
  return (u, v) => {
    u = ((u % 1) + 1) % 1 * n; v = ((v % 1) + 1) % 1 * n;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % n, j1 = (j + 1) % n;
    return (g[j * n + i] * (1 - s) + g[j * n + i1] * s) * (1 - t) + (g[j1 * n + i] * (1 - s) + g[j1 * n + i1] * s) * t;
  };
}

// Yükseklik dizisinden normal haritası (rg) + pürüzlülük (b)
export function normalYap(H, n, guc, pur, cikti, o = 0, ters = false) {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = H[y * n + (x + n - 1) % n], r = H[y * n + (x + 1) % n], u = H[((y + n - 1) % n) * n + x], d = H[((y + 1) % n) * n + x];
    const nx = (l - r) * guc, ny = (d - u) * guc * (ters ? 1 : -1), L = Math.hypot(nx, ny, 1), k = o + ((ters ? n - 1 - y : y) * n + x) * 4;
    cikti[k] = (nx / L * 0.5 + 0.5) * 255; cikti[k + 1] = (ny / L * 0.5 + 0.5) * 255; cikti[k + 2] = pur(y * n + x) * 255; cikti[k + 3] = 255;
  }
}

function dokuYap(veri, n, renk) {
  const t = new THREE.DataTexture(veri, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (renk) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}

function zeminDoku(n, fn, guc) { // fn(u,v) -> [r,g,b,yükseklik,pürüz]
  const c = new Uint8Array(n * n * 4), m = new Uint8Array(n * n * 4), H = new Float32Array(n * n), P = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, s = fn(x / n, y / n); c[o * 4] = s[0]; c[o * 4 + 1] = s[1]; c[o * 4 + 2] = s[2]; c[o * 4 + 3] = 255; H[o] = s[3]; P[o] = s[4];
  }
  normalYap(H, n, guc, i => P[i], m);
  return { renk: dokuYap(c, n, true), normal: dokuYap(m, n, false) };
}

const gurultuInce = gurultu(8, 512);
// Asfalt çatlakları: rastgele yürüyen, dallanan ince çizgiler
function catlakAlani(n) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), r = rast(31); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.lineCap = 'round';
  const yuru = (px, py, a, w, boy, dal) => { for (let i = 0; i < boy; i++) { const nx = px + Math.cos(a) * 9, ny = py + Math.sin(a) * 9; x.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; x.lineWidth = w * (0.6 + r() * 0.7); for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(nx + ox, ny + oy); x.stroke(); } px = nx; py = ny; a += (r() - 0.5) * 0.9; if (dal && r() < 0.05) yuru(px, py, a + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.6), w * 0.7, boy * 0.35 | 0, dal - 1); } };
  for (let i = 0; i < 5; i++) yuru(r() * n, r() * n, r() * 6.28, 1.9, 46 + r() * 50, 2);
  const d = x.getImageData(0, 0, n, n).data; return Float32Array.from({ length: n * n }, (_, i) => d[i * 4] / 255);
}

export function zeminDokulari() {
  const a = gurultu(1, 256), b = gurultu(2, 24), c = gurultu(3, 6), d = gurultu(4, 90);
  const catlak = catlakAlani(1024);
  const asfalt = zeminDoku(1024, (u, v) => {
    const g = a(u, v), k = b(u, v), l = c(u, v), e = gurultuInce(u, v), ck = catlak[Math.floor(v * 1024) * 1024 + Math.floor(u * 1024)], tas = e > 0.8 ? 26 : e < 0.2 ? -16 : 0, t = (62 + g * 22 + tas + (l - 0.5) * 18 + (k - 0.5) * 12) * (1 - ck * 0.62);
    return [t * 1.01, t, t * 0.975, e * 0.8 + g * 0.5 + k * 0.4 - ck * 2.2, 0.8 + g * 0.12 - l * 0.1];
  }, 1.1);
  // Karo: 4 m. Yarım kaydırmalı granit kaldırım plakası.
  const kaldirim = zeminDoku(512, (u, v) => {
    const sat = Math.floor(v * 10), uu = u * 7 + (sat % 2) * 0.5, i = Math.floor(uu) % 7, fu = uu % 1, fv = (v * 10) % 1;
    const der = Math.min(fu * 0.57, (1 - fu) * 0.57, fv * 0.4, (1 - fv) * 0.4), y = Math.min(1, der / 0.014);
    const ton = ((Math.sin(sat * 91.7 + i * 47.3) * 43758.5) % 1 + 1) % 1, g = a(u, v), t = (118 + ton * 24 + g * 24 + (c(u, v) - 0.5) * 34) * (0.55 + 0.45 * y);
    return [t, t * 0.975, t * 0.93, y * 2 + g * 0.35, 0.8 - ton * 0.12];
  }, 1.3);
  // Karo: 2 m. Eski İstanbul sokaklarının küçük bazalt küp taşı.
  const parke = zeminDoku(512, (u, v) => {
    const vv = v * 18 + Math.sin(u * Math.PI * 2) * 0.45, sat = ((Math.floor(vv) % 18) + 18) % 18, uu = u * 14 + (sat % 2) * 0.5, i = Math.floor(uu) % 14;
    const fu = uu % 1 - 0.5, fv = ((vv % 1) + 1) % 1 - 0.5, r = Math.pow(Math.pow(Math.abs(fu) * 2, 5) + Math.pow(Math.abs(fv) * 2, 5), 0.2);
    const ton = ((Math.sin(sat * 12.9 + i * 78.2) * 43758.5) % 1 + 1) % 1, y = Math.max(0, 1 - Math.pow(r, 6)), g = a(u, v), t = (52 + ton * 40 + g * 18) * (0.42 + 0.58 * Math.min(1, y * 2.2));
    return [t * 1.02, t, t * 0.97, y * 3 + g * 0.3, 0.62 + ton * 0.16 + (1 - y) * 0.2];
  }, 1.2);
  return { asfalt, kaldirim, parke, cimen: cimenDoku() };
}

// Çim: 2 m x 2 m. Üst üste binen ince yapraklar, arada yonca ve kuru sap.
function cimenDoku() {
  const n = 1024, r = rast(63), tuval = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d', { willReadFrequently: true }); }, C = tuval(), Y = tuval(), g = gurultu(64, 9), k = gurultu(65, 23);
  C.fillStyle = '#2b2c18'; C.fillRect(0, 0, n, n); Y.fillStyle = '#000'; Y.fillRect(0, 0, n, n); C.lineCap = Y.lineCap = 'round';
  for (let i = 0; i < 30000; i++) {
    const x = r() * n, y = r() * n, a = r() * 6.283, L = 9 + r() * 17, t = i / 30000, u = g(x / n, y / n), kuru = r() < 0.05 + 0.16 * k(x / n, y / n), l = 13 + t * 17 + (u - 0.5) * 9 + r() * 7, w = 1.5 + r() * 1.5, e = Math.cos(a) * L, f = Math.sin(a) * L, q = (r() - 0.5) * 9;
    C.strokeStyle = kuru ? `hsl(${44 + r() * 10},30%,${l + 10}%)` : `hsl(${72 + r() * 26},${32 + r() * 12}%,${l}%)`; Y.strokeStyle = `rgb(${60 + t * 170},0,0)`;
    for (const ox of x < 30 ? [0, n] : x > n - 30 ? [0, -n] : [0]) for (const oy of y < 30 ? [0, n] : y > n - 30 ? [0, -n] : [0]) for (const c of [C, Y]) { c.lineWidth = w; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + e * 0.5 - q, y + oy + f * 0.5 + q, x + ox + e, y + oy + f); c.stroke(); }
  }
  for (let i = 0; i < 260; i++) { const x = 20 + r() * (n - 40), y = 20 + r() * (n - 40), b = 4 + r() * 3; if (k(x / n, y / n) < 0.5) continue; for (let q = 0; q < 3; q++) { const a = q * 2.094 + i; C.fillStyle = `hsl(${98 + r() * 12},30%,${24 + r() * 7}%)`; C.beginPath(); C.arc(x + Math.cos(a) * b, y + Math.sin(a) * b, b, 0, 7); C.fill(); } }
  const y = Y.getImageData(0, 0, n, n).data, H = Float32Array.from({ length: n * n }, (_, i) => y[i * 4] / 255 * 2), m = new Uint8Array(n * n * 4); normalYap(H, n, 0.75, () => 0.93, m);
  return { renk: dokuYap(new Uint8Array(C.getImageData(0, 0, n, n).data.buffer), n, true), normal: dokuYap(m, n, false) };
}

// ---------------- Dalga dokusu: rastgele yönlü çok sayıda dalganın toplamı ----------------
export function dalgaDokusu(n = 512) {
  const r = rast(77), H = new Float32Array(n * n), dal = [];
  for (let i = 0; i < 90; i++) {
    const k = 2 + Math.pow(r(), 1.6) * 46, aci = (r() - 0.5) * 2.5, kx = Math.round(Math.cos(aci) * k), ky = Math.round(Math.sin(aci) * k), K = Math.hypot(kx, ky) || 1;
    dal.push([kx, ky, r() * 6.283, Math.pow(K, -1.15)]);
  }
  const TAB = 4096, sin = Float32Array.from({ length: TAB }, (_, i) => { const s = Math.sin(i / TAB * Math.PI * 2); return 1 - 2 * Math.pow(Math.abs(Math.sin(i / TAB * Math.PI)), 1.35) + s * 0.1; }); // tepesi sivri dalga
  for (const [kx, ky, f, g] of dal) { const fo = f / 6.283 * TAB; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] += g * sin[(((kx * x + ky * y) / n * TAB + fo) | 0) & (TAB - 1)]; }
  const m = new Uint8Array(n * n * 4); let mn = Infinity, mx = -Infinity; for (const v of H) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  normalYap(H, n, 3.2, i => (H[i] - mn) / (mx - mn), m);
  const t = dokuYap(m, n, false); t.anisotropy = 16; return t;
}

// ---------------- Bina cepheleri: katmanlı doku ----------------
export const K = { SIVA: 0, TAS: 1, TUGLA: 2, AHSAP: 3, CAM: 4, KESME: 5, BETON: 6, DUKKAN1: 7, DUKKAN2: 8, KEMER: 9, KAPI: 10, VITRIN: 11, KIREMIT: 12, DUZCATI: 13, KURSUN: 14 };
const KATMAN = 15;

export function cepheDokulari(ilerle = () => {}) {
  const S = 1024, renk = new Uint8Array(S * S * 4 * KATMAN), nor = new Uint8Array(S * S * 4 * KATMAN), mas = new Uint8Array(S * S * 4 * KATMAN);
  const tuval = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
  const C = tuval(), Y = tuval(), M = tuval(); // renk, yükseklik, maske (r: ışıklı pencere, g: pürüz, b: boyanabilir duvar)
  const g1 = gurultu(11, 128), g2 = gurultu(12, 14), g3 = gurultu(13, 300);
  let r = rast(5);
  const gri = v => `rgb(${v},${v},${v})`;
  const kutu = (x, y, w, h, c, yk, m) => { if (c) { C.fillStyle = c; C.fillRect(x, y, w, h); } if (yk != null) { Y.fillStyle = gri(yk); Y.fillRect(x, y, w, h); } if (m) { M.fillStyle = m; M.fillRect(x, y, w, h); } };
  const DUVAR = 'rgb(0,215,255)', CAMM = 'rgb(255,22,0)', TAHTA = 'rgb(0,150,0)', METAL = 'rgb(0,95,0)', BOYA = 'rgb(0,190,130)';
  const yol = (ctx, f, c) => { ctx.fillStyle = c; ctx.beginPath(); f(ctx); ctx.fill(); };
  const sekil = (f, c, yk, m) => { if (c) yol(C, f, c); if (yk != null) yol(Y, f, gri(yk)); if (m) yol(M, f, m); };

  function cam(x, y, w, h, kemer = 0) {
    const f = c => { c.moveTo(x, y + h); c.lineTo(x, y + kemer); if (kemer) c.ellipse(x + w / 2, y + kemer, w / 2, kemer, 0, Math.PI, 0); else c.lineTo(x + w, y); c.lineTo(x + w, y + h); };
    const g = C.createLinearGradient(x, y, x + w * 0.4, y + h); g.addColorStop(0, '#2b343b'); g.addColorStop(0.5, '#161b20'); g.addColorStop(1, '#22282c');
    sekil(f, g, 40, CAMM);
    C.save(); C.beginPath(); f(C); C.clip();
    if (r() < 0.65) { const t = 0.12 + r() * 0.2; C.fillStyle = `rgba(214,206,190,${0.3 + r() * 0.35})`; C.fillRect(x, y, w * t, h); C.fillRect(x + w * (1 - t), y, w * t, h); } // perde
    if (r() < 0.3) { C.fillStyle = 'rgba(205,200,188,.55)'; C.fillRect(x, y, w, h * (0.2 + r() * 0.5)); }
    C.restore();
  }
  // çerçeveli pencere: derin söve, denizlik, orta kayıt
  function pencere(x, y, w, h, { cer = '#e9e6de', sove = 0, soveR = null, kemer = 0, alinlik = 0, denizlik = true, bol = 2 } = {}) {
    if (sove) sekil(c => { c.moveTo(x - sove, y + h + 4); c.lineTo(x - sove, y + kemer - sove * 0.4); if (kemer) c.ellipse(x + w / 2, y + kemer, w / 2 + sove, kemer + sove, 0, Math.PI, 0); else { c.lineTo(x - sove, y - sove); c.lineTo(x + w + sove, y - sove); } c.lineTo(x + w + sove, y + h + 4); }, soveR, 185, soveR ? DUVAR : null);
    if (alinlik) { kutu(x - sove - 10, y - sove - alinlik, w + sove * 2 + 20, alinlik * 0.55, soveR, 225, DUVAR); kutu(x - sove - 4, y - sove - alinlik * 0.45, w + sove * 2 + 8, alinlik * 0.45, soveR, 195, DUVAR); C.fillStyle = 'rgba(0,0,0,.35)'; C.fillRect(x - sove - 6, y - sove - alinlik * 0.45, w + sove * 2 + 12, 5); }
    cam(x, y, w, h, kemer);
    C.fillStyle = 'rgba(0,0,0,.45)'; C.fillRect(x, y + kemer * 0.6, w, 9); C.fillRect(x, y + kemer * 0.6, 6, h - kemer * 0.6); // söve gölgesi
    const k = 7; for (const [a, b, c, d] of [[x, y + kemer, k, h - kemer], [x + w - k, y + kemer, k, h - kemer], [x, y + h - k, w, k], [x, y + (kemer || 0), w, k], ...Array.from({ length: bol - 1 }, (_, i) => [x + w * (i + 1) / bol - k / 2, y + 4, k, h - 4])]) kutu(a, b, c, d, cer, 70, TAHTA);
    if (denizlik) { kutu(x - sove - 8, y + h + 2, w + sove * 2 + 16, 12, '#cfcac0', 230, 'rgb(0,200,160)'); C.fillStyle = 'rgba(0,0,0,.4)'; C.fillRect(x - sove - 6, y + h + 14, w + sove * 2 + 12, 6); }
  }
  function zemin(taban, pur = DUVAR) { kutu(0, 0, S, S, taban, 128, pur); }

  const BX = 256, BY = S / 3; // bir pencere aksı 3 m, bir kat 3,2 m
  const tablo = [];
  tablo[K.KESME] = () => { // cami, medrese, han: kesme küfeki taşı
    zemin('#c9c0ac');
    for (let y = 0, s = 0; y < S; y += 43, s++) for (let x = -(s % 2) * 52; x < S; x += 104) { const t = r(); C.fillStyle = `rgb(${186 + t * 26},${177 + t * 24},${156 + t * 22})`; C.fillRect(x + 1.5, y + 1.5, 101, 40); Y.fillStyle = gri(140 + t * 14); Y.fillRect(x + 2, y + 2, 100, 39); }
    for (let i = 0; i < 4; i += 2) for (let k = 0; k < 3; k += 1.5) pencere(i * BX + 208, k * BY + 110, 96, 250, { cer: '#4c4a44', sove: 17, soveR: '#d8d0bd', kemer: 58, bol: 3 });
  };
  // zemin katlar: 12 m x 4 m
  const ust = (c) => { zemin(c); kutu(0, 0, S, 46, '#cfc7b7', 230, DUVAR); C.fillStyle = 'rgba(0,0,0,.35)'; C.fillRect(0, 46, S, 14); kutu(0, 984, S, 40, '#77736b', 170, 'rgb(0,220,0)'); };
  tablo[K.KEMER] = () => {
    ust('#cfc5b0'); for (let y = 60, s = 0; y < 984; y += 84, s++) for (let x = -(s % 2) * 60; x < S; x += 120) { const t = r(); C.fillStyle = `rgb(${182 + t * 24},${172 + t * 22},${150 + t * 20})`; C.fillRect(x + 2, y + 2, 116, 80); Y.fillStyle = gri(142 + t * 12); Y.fillRect(x + 3, y + 3, 114, 78); }
    for (let i = 0; i < 4; i++) { const x = i * BX + 52, w = 152; sekil(c => { c.moveTo(x - 18, 984); c.lineTo(x - 18, 420); c.ellipse(x + w / 2, 420, w / 2 + 18, 178, 0, Math.PI, 0); c.lineTo(x + w + 18, 984); }, '#e0d7c3', 190, DUVAR); sekil(c => { c.moveTo(x, 984); c.lineTo(x, 420); c.ellipse(x + w / 2, 420, w / 2, 152, 0, Math.PI, 0); c.lineTo(x + w, 984); }, i % 2 ? '#33261b' : '#1b1e20', 45, i % 2 ? TAHTA : CAMM); if (i % 2) for (let a = x + 6; a < x + w; a += 24) kutu(a, 430, 20, 550, '#4a3524', 80, TAHTA); else for (let a = x; a < x + w; a += 26) kutu(a, 300, 5, 684, '#141414', 110, METAL); }
  };
  tablo[K.KIREMIT] = () => { // 4 m x 4 m
    zemin('#9b5239', 'rgb(0,205,90)');
    for (let y = 0, s = 0; y < S; y += 64, s++) for (let x = 0; x < S; x += 42.667) { const t = r(), b = r() < 0.1 ? 0.75 : 1; const g = C.createLinearGradient(x, 0, x + 42.7, 0), cc = (k) => `rgb(${(148 + t * 42) * b * k},${(76 + t * 26) * b * k},${(52 + t * 18) * b * k})`; g.addColorStop(0, cc(0.45)); g.addColorStop(0.35, cc(1)); g.addColorStop(0.7, cc(0.9)); g.addColorStop(1, cc(0.4)); C.fillStyle = g; C.fillRect(x, y, 43, 64); C.fillStyle = 'rgba(0,0,0,.4)'; C.fillRect(x, y + 58, 43, 6);
      for (let i = 0; i < 43; i += 3) { Y.fillStyle = gri(70 + 150 * Math.sin(i / 43 * Math.PI)); Y.fillRect(x + i, y, 3, 58); } Y.fillStyle = gri(50); Y.fillRect(x, y + 58, 43, 6); }
  };
  tablo[K.DUZCATI] = () => { zemin('#8f8a82', 'rgb(0,235,160)'); for (let i = 0; i < 5; i++) kutu(0, i * 205, S, 4, 'rgba(40,38,35,.5)', 100); for (let i = 0; i < 60; i++) { C.fillStyle = `rgba(${r() < 0.5 ? '40,36,32' : '190,184,172'},${r() * 0.18})`; C.beginPath(); C.ellipse(r() * S, r() * S, 20 + r() * 90, 12 + r() * 50, r() * 3, 0, 7); C.fill(); } };
  tablo[K.KURSUN] = () => { zemin('#6f7a80', 'rgb(0,125,0)'); for (let x = 0; x < S; x += 64) { kutu(x, 0, 9, S, '#8a959b', 225, 'rgb(0,110,0)'); C.fillStyle = 'rgba(0,0,0,.3)'; C.fillRect(x + 9, 0, 5, S); } for (let y = 0; y < S; y += 256) kutu(0, y, S, 5, '#59646a', 90); };

  // ---- cephelerin ardındaki iç mekânlar: 40 karo (0-19 ve 36-39 dükkân, 20-23 kapı, 24-27 kepenk, 28-35 oda) ----
  const N2 = 512, IS = 'rgb(0,150,0)', hs = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`, sec = l => l[Math.floor(r() * l.length)];
  const dik = (x, y, w, h, c) => { C.fillStyle = c; C.fillRect(x, y, w, h); }, daire = (x, y, a, c, b2 = a) => { C.fillStyle = c; C.beginPath(); C.ellipse(x, y, a, b2, 0, 0, 7); C.fill(); }, gol = (x, y, w, h, a = 0.4) => dik(x, y, w, h, `rgba(0,0,0,${a})`);
  const gecis = (x, y, w, h, a, b2, yatay) => { const g = C.createLinearGradient(x, y, yatay ? x + w : x, yatay ? y : y + h); g.addColorStop(0, a); g.addColorStop(1, b2); dik(x, y, w, h, g); };
  // oda kabuğu: duvar, döşeme, tavan ışıkları (tavan alttan bakınca en üst satırdan okunur)
  const kabuk = (duv, yer = '#4a3a2c', isik = 5) => { gecis(0, 0, N2, N2, duv, duv); gecis(0, 0, N2, 90, 'rgba(255,240,210,.35)', 'rgba(255,240,210,0)'); gecis(0, 300, N2, 212, 'rgba(0,0,0,0)', 'rgba(0,0,0,.45)'); dik(0, 468, N2, 44, yer); gol(0, 464, N2, 6); dik(0, 0, N2, 14, '#b9b2a4'); for (let i = 0; i < isik; i++) dik((i + 0.35) * N2 / isik, 0, N2 / isik * 0.3, 12, '#fff6e0'); };
  const raf = (x, y, w, adet, bas, cizer, c = '#3a2a1c') => { for (let i = 0; i < adet; i++) { const Y0 = y + bas * (i + 1); for (let a = x + 3; a < x + w - 5;) a += cizer(a, Y0, bas) + 1; dik(x, Y0, w, 6, c); gol(x, Y0 + 6, w, 9, 0.35); } dik(x - 4, y, 5, bas * adet + 6, c); dik(x + w - 1, y, 5, bas * adet + 6, c); };
  const kutucuk = (h0, h1, sat = 45) => (a, Y0, bas) => { const w = 10 + r() * 16, h = bas * (0.4 + r() * 0.42), hh = h0 + r() * (h1 - h0), l = 26 + r() * 34; dik(a, Y0 - h, w, h, hs(hh, sat * (0.4 + r() * 0.6), l)); dik(a, Y0 - h, 2, h, 'rgba(255,255,255,.18)'); dik(a + 2, Y0 - h * 0.7, w - 4, h * 0.26, hs(hh + 40, 25, 74, 0.75)); return w; };
  const kavanoz = (a, Y0, bas) => { const w = 18 + r() * 6, h = bas * 0.62, c = hs(12 + r() * 40, 55, 24 + r() * 26); dik(a, Y0 - h, w, h, 'rgba(220,220,210,.35)'); dik(a + 2, Y0 - h * 0.8, w - 4, h * 0.8, c); dik(a + 1, Y0 - h - 4, w - 2, 6, '#8b2f1e'); return w + 2; };
  const kitap = (a, Y0, bas) => { const w = 4 + r() * 8, h = bas * (0.55 + r() * 0.3); dik(a, Y0 - h, w, h, hs(r() * 360, 32, 18 + r() * 38)); dik(a + 1, Y0 - h * 0.8, w - 2, 3, 'rgba(240,220,160,.6)'); return w; };
  const ayakkabi = (a, Y0) => { const c = sec(['#1b1715', '#5b3420', '#8a5a34', '#d8d2c4', '#26303c', '#7a1e1e']); C.fillStyle = c; C.beginPath(); C.ellipse(a + 14, Y0 - 5, 14, 5, 0, 0, 7); C.ellipse(a + 7, Y0 - 10, 7, 8, 0, 0, 7); C.fill(); dik(a, Y0 - 2, 28, 2, '#ddd'); return 32; };
  const giysi = (x, y, w, uz) => { dik(x, y, w, 4, '#b9bcbe'); for (let a = x + 3; a < x + w - 16; a += 9 + r() * 6) { const b2 = 15 + r() * 7, h = uz * (0.7 + r() * 0.3); gecis(a, y + 6, b2, h, hs(r() * 360, 10 + r() * 32, 18 + r() * 52), hs(r() * 360, 12, 15 + r() * 28)); gol(a + b2 - 2, y + 6, 3, h, 0.35); } };
  const manken = (x, y, c, c2) => { daire(x, y, 9, '#cbb9a4', 12); C.fillStyle = c; C.beginPath(); C.moveTo(x - 22, y + 20); C.lineTo(x + 22, y + 20); C.lineTo(x + 16, y + 92); C.lineTo(x - 16, y + 92); C.fill(); C.fillStyle = c2; C.beginPath(); C.moveTo(x - 17, y + 90); C.lineTo(x + 17, y + 90); C.lineTo(x + 26, y + 178); C.lineTo(x - 26, y + 178); C.fill(); dik(x - 3, y + 178, 6, 60, '#777'); };
  const tezgah = (y, c, ust2 = '#d9d2c2') => { gecis(30, y, 452, 470 - y, c, '#17120d'); dik(24, y - 8, 464, 10, ust2); gol(30, y + 2, 452, 8); };
  const sarkit = (n, y, c) => { for (let i = 0; i < n; i++) { const x = (i + 0.5) * N2 / n; dik(x - 1, 14, 2, y - 14, '#222'); const g = C.createRadialGradient(x, y + 10, 2, x, y + 10, 60); g.addColorStop(0, 'rgba(255,225,160,.75)'); g.addColorStop(1, 'rgba(255,225,160,0)'); dik(x - 60, y - 50, 120, 120, g); daire(x, y, 14, c, 10); daire(x, y + 8, 8, '#fff3cf', 5); } };
  const masa = (x, y) => { dik(x - 34, y, 68, 7, '#7a5232'); dik(x - 3, y + 7, 6, 60, '#2a2320'); for (const s of [-1, 1]) { dik(x + s * 48 - 9, y - 34, 6, 96, '#2b1d14'); dik(x + s * 48 - 14, y + 16, 28, 6, '#4a2f1e'); } daire(x + 8, y - 5, 6, '#eee', 5); };
  const IC = [
    () => { kabuk('#d8d0c2', '#7b6a55'); giysi(20, 90, 200, 120); giysi(20, 270, 200, 120); giysi(300, 90, 190, 150); manken(262, 180, '#7a2230', '#1d2230'); manken(400, 250, '#d6c7a6', '#46525c'); },
    () => { kabuk('#c9b99e', '#5d4a36'); for (let j = 0; j < 4; j++) { for (let i = 0; i < 17; i++) { const h = hs(r() * 360, 45, 24 + r() * 40); gecis(16 + i * 29, 40 + j * 78, 25, 70, h, hs(r() * 360, 30, 20)); gol(39 + i * 29, 40 + j * 78, 3, 70); } dik(12, 110 + j * 78, 490, 6, '#4a3421'); } tezgah(380, '#6a4a2e'); for (let i = 0; i < 6; i++) dik(50 + i * 70, 358, 60, 14, hs(r() * 360, 45, 45)); },
    () => { kabuk('#b99c70', '#4a3524'); raf(16, 24, 480, 4, 62, kavanoz); for (let i = 0; i < 9; i++) { const x = 34 + i * 55, c = sec([[8, 75, 34], [38, 85, 46], [28, 70, 30], [80, 35, 32], [45, 60, 58], [350, 50, 28]]); C.fillStyle = '#b8a27c'; C.fillRect(x - 24, 378, 48, 90); C.fillStyle = hs(...c); C.beginPath(); C.moveTo(x - 24, 380); C.quadraticCurveTo(x, 318, x + 24, 380); C.fill(); dik(x - 10, 345, 20, 13, '#f4efe0'); } for (let i = 0; i < 14; i++) daire(24 + i * 36, 30, 7, '#7a1c12', 18); },
    () => { kabuk('#e2d3b4', '#6a5038'); raf(20, 30, 472, 3, 70, kutucuk(0, 60, 60), '#8a6a3c'); tezgah(330, '#8c6a3a', '#efe6cf'); for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const x = 36 + i * 50, y = 346 + j * 44; dik(x, y, 44, 34, '#d9d9d6'); for (let a = 0; a < 12; a++) dik(x + 3 + (a % 4) * 10, y + 3 + Math.floor(a / 4) * 10, 8, 8, sec(['#b9782c', '#d99a3a', '#c7566a', '#e9d9c0', '#7d9a45', '#8a4a20'])); } sarkit(4, 60, '#b08a3a'); },
    () => { kabuk('#a88f6c', '#4a3524', 3); raf(14, 20, 230, 6, 70, kitap); raf(262, 20, 236, 6, 70, kitap); dik(120, 410, 270, 60, '#5b3d26'); for (let i = 0; i < 16; i++) dik(126 + i * 16.5, 392 - r() * 8, 14, 24, hs(r() * 360, 35, 40)); },
    () => { kabuk('#6b5a44', '#33281d', 2); for (let i = 0; i < 26; i++) { const x = 20 + r() * 470, y = 60 + r() * 280, a = 9 + r() * 17, h = sec([[40, 90, 72], [30, 90, 60], [0, 65, 48], [190, 60, 50], [120, 40, 45]]); dik(x - 1, 14, 2, y - 14, '#1c1713'); const g = C.createRadialGradient(x, y, 1, x, y, a * 3); g.addColorStop(0, 'rgba(255,220,150,.8)'); g.addColorStop(1, 'rgba(255,200,120,0)'); dik(x - a * 3, y - a * 3, a * 6, a * 6, g); daire(x, y, a, hs(...h), a * 1.15); for (let k = 0; k < 7; k++) daire(x + (r() - 0.5) * a * 1.4, y + (r() - 0.5) * a * 1.6, 2, '#fff4cc'); } tezgah(410, '#4a3626'); },
    () => { kabuk('#cfc8ba', '#6b5b48'); raf(14, 40, 232, 6, 56, ayakkabi, '#a58a63'); raf(264, 40, 234, 6, 56, ayakkabi, '#a58a63'); dik(150, 420, 210, 34, '#7a2a22'); },
    () => { kabuk('#5c1f24', '#3a2a20', 7); for (let j = 0; j < 4; j++) { dik(18, 40 + j * 74, 476, 62, '#7c2b30'); for (let i = 0; i < 26; i++) { C.strokeStyle = sec(['#e8c054', '#f3dc8c', '#c99a33']); C.lineWidth = 2.5; C.beginPath(); C.arc(32 + i * 18, 52 + j * 74, 6 + r() * 3, 0, Math.PI); C.lineTo(32 + i * 18, 84 + j * 74 + r() * 10); C.stroke(); daire(32 + i * 18, 88 + j * 74, 3.5, '#ffe9a0'); } } tezgah(350, '#d8c9a8', '#f7efd8'); for (let i = 0; i < 90; i++) daire(40 + r() * 430, 364 + r() * 50, 3, sec(['#f1cf6a', '#fff', '#d9a63a'])); },
    () => { kabuk('#e9ece9', '#a9aaa4', 6); raf(14, 30, 480, 5, 60, kutucuk(150, 260, 30), '#d5d9d6'); tezgah(372, '#dfe5e0', '#ffffff'); dik(230, 386, 52, 52, '#c0272d'); dik(250, 392, 12, 40, '#fff'); dik(236, 406, 40, 12, '#fff'); },
    () => { kabuk('#cfd3d6', '#6a6c6e', 6); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { dik(22 + i * 53, 36 + j * 76, 42, 62, '#f2f2f0'); dik(34 + i * 53, 44 + j * 76, 18, 36, '#15181c'); gecis(36 + i * 53, 47 + j * 76, 14, 28, hs(r() * 360, 55, 55), hs(r() * 360, 55, 28)); dik(30 + i * 53, 86 + j * 76, 28, 5, '#c23a2a'); } tezgah(372, '#e4e6e8', '#ffffff'); },
    () => { kabuk('#8e7a5e', '#3e2c1e', 0); dik(0, 60, N2, 250, '#6b4630'); for (let i = 0; i < 22; i++) gol(i * 24, 60, 2, 250, 0.25); dik(40, 90, 170, 110, '#1e2320'); for (let i = 0; i < 7; i++) dik(54, 102 + i * 13, 60 + r() * 80, 4, 'rgba(240,235,220,.75)'); raf(270, 84, 214, 3, 62, kutucuk(20, 60, 25)); tezgah(330, '#3b2a1e'); masa(110, 392); masa(300, 402); sarkit(4, 96, '#1c1c1c'); },
    () => { kabuk('#e6e2d6', '#8d7a63', 6); for (let y = 60; y < 300; y += 22) for (let x = 0; x < N2; x += 22) dik(x + 1, y + 1, 20, 20, (x + y) % 3 ? '#efeee8' : '#dfe6e6'); for (let i = 0; i < 6; i++) { dik(20 + i * 82, 74, 72, 48, sec(['#b52a1c', '#d98c1f', '#7a1f16'])); daire(56 + i * 82, 100, 20, '#e9dcc0', 13); daire(56 + i * 82, 98, 13, '#8a4a22', 8); } gecis(60, 180, 44, 150, '#8a4a22', '#5b2a12'); dik(78, 160, 6, 190, '#bbb'); tezgah(330, '#b7bcbf', '#e9edee'); for (let i = 0; i < 8; i++) dik(130 + i * 42, 342, 38, 26, sec(['#c0392b', '#4f7d33', '#d9b04a', '#e6dcc8', '#7a3a1c'])); masa(140, 420); masa(360, 420); },
    () => { kabuk('#a9a79f', '#4d4a44'); for (let i = 0; i < 90; i++) { const x = 18 + r() * 476, y = 40 + r() * 230; C.save(); C.translate(x, y); C.rotate((r() - 0.5) * 0.4); dik(-2, 0, 4, 18 + r() * 24, sec(['#b9bcc0', '#8a8d90', '#c9a13a'])); dik(-5, -8, 10, 10, sec(['#b3261c', '#1d4b8f', '#d8a514', '#222'])); C.restore(); } raf(14, 280, 480, 3, 56, kutucuk(0, 360, 60), '#6b6f72'); },
    () => { kabuk('#cfcabb', '#6b6256', 6); raf(14, 26, 330, 6, 66, kutucuk(0, 360, 80), '#c9c4b6'); dik(362, 60, 134, 400, '#d9dde0'); dik(370, 90, 118, 340, '#233038'); for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) dik(374 + i * 11.5, 104 + j * 66, 9, 46, hs(sec([0, 30, 120, 200, 45]), 75, 45)); },
    () => { kabuk('#c8b48e', '#5b4632'); for (let i = 0; i < 44; i++) { const x = 34 + (i % 11) * 44, y = 60 + Math.floor(i / 11) * 62, h = sec([200, 215, 5, 170, 40]); daire(x, y, 19, hs(h, 60, 34), 19); daire(x, y, 13, '#efe9da'); for (let k = 0; k < 6; k++) daire(x + Math.cos(k * 1.05) * 8, y + Math.sin(k * 1.05) * 8, 3, hs(h + 20, 65, 42)); daire(x, y, 3, '#a3261c'); } raf(14, 300, 480, 2, 74, kavanoz); },
    () => { kabuk('#8f7a5e', '#4a2620', 2); for (let i = 0; i < 5; i++) { const x = 12 + i * 100, h = sec([[5, 60, 26], [350, 45, 22], [215, 40, 24], [25, 50, 30]]); dik(x, 40, 90, 390, hs(...h)); C.strokeStyle = '#d9c08a'; C.lineWidth = 4; C.strokeRect(x + 8, 50, 74, 370); C.lineWidth = 2; C.strokeRect(x + 16, 60, 58, 350); for (let k = 0; k < 6; k++) { C.fillStyle = hs(h[0] + 200, 30, 32); C.beginPath(); C.moveTo(x + 45, 72 + k * 56); C.lineTo(x + 68, 98 + k * 56); C.lineTo(x + 45, 124 + k * 56); C.lineTo(x + 22, 98 + k * 56); C.fill(); daire(x + 45, 98 + k * 56, 7, '#d9c08a'); } } for (let i = 0; i < 6; i++) dik(20 + i * 80, 430, 74, 34, hs(r() * 30, 50, 26)); },
    () => { kabuk('#d9dcda', '#5a5550', 6); for (let i = 0; i < 3; i++) { const x = 30 + i * 160; dik(x, 60, 130, 190, '#6b4a30'); gecis(x + 8, 68, 114, 174, '#cfdadd', '#8fa0a6'); dik(x - 4, 262, 138, 10, '#efefec'); for (let k = 0; k < 8; k++) dik(x + 6 + k * 15, 242, 8, 20, hs(r() * 360, 40, 50)); dik(x + 40, 330, 56, 60, '#1c1c1e'); dik(x + 36, 385, 64, 24, '#2a2a2c'); dik(x + 64, 409, 8, 50, '#aaa'); } },
    () => { kabuk('#d6d8d6', '#77746c', 7); dik(0, 60, N2, 60, '#24476b'); dik(40, 150, 180, 120, '#eef0ee'); dik(52, 162, 156, 96, '#355a7a'); tezgah(330, '#8b6b4a', '#e8e4da'); for (let i = 0; i < 4; i++) { dik(60 + i * 110, 290, 44, 34, '#17191c'); dik(78 + i * 110, 322, 8, 10, '#333'); } daire(430, 210, 34, '#f4f2ea'); C.strokeStyle = '#222'; C.lineWidth = 3; C.beginPath(); C.moveTo(430, 190); C.lineTo(430, 210); C.lineTo(446, 216); C.stroke(); },
    () => { kabuk('#c9bda6', '#5a4836'); for (let j = 0; j < 4; j++) { for (let i = 0; i < 9; i++) { const x = 22 + i * 53, y = 46 + j * 92, c = sec(['#5b3420', '#1d1a18', '#8a2a22', '#b98a50', '#2b3a52', '#d8ccb4']); C.strokeStyle = c; C.lineWidth = 4; C.beginPath(); C.arc(x + 21, y + 20, 13, Math.PI, 0); C.stroke(); gecis(x, y + 20, 42, 46, c, '#120e0b'); dik(x + 16, y + 34, 10, 5, '#d9b75a'); } dik(14, 114 + j * 92, 484, 5, '#8a6d48'); } },
    () => { kabuk('#d2cbbd', '#5d5346', 6); for (let j = 0; j < 5; j++) { for (let i = 0; i < 11; i++) { const x = 38 + i * 43, y = 84 + j * 76, c = sec(['#c0c4c8', '#b5682e', '#d9dcdc', '#7a1e1e', '#e8e2d2', '#2a4a7a']); daire(x, y - 14, 17, c, 15); dik(x - 17, y - 28, 34, 5, 'rgba(255,255,255,.4)'); dik(x - 20, y - 18, 40, 4, '#444'); } dik(12, 86 + j * 76, 488, 5, '#6a5136'); } },
    // kapılar
    () => { dik(0, 0, N2, N2, '#4a2f1c'); for (const x of [14, 262]) { gecis(x, 10, 236, 492, '#6b4427', '#4a2c18'); for (const [y, h] of [[30, 150], [200, 90], [310, 170]]) { gol(x + 26, y, 184, h, 0.5); gecis(x + 34, y + 8, 168, h - 16, '#7a5030', '#553318'); } gecis(x + 44, 44, 148, 122, '#2a3238', '#12171b'); for (let i = 0; i < 6; i++) dik(x + 56 + i * 24, 44, 5, 122, '#17181a'); } gol(252, 0, 8, N2, 0.7); daire(238, 280, 8, '#c9a24a'); daire(274, 280, 8, '#c9a24a'); },
    () => { dik(0, 0, N2, N2, '#1b1d1f'); gecis(20, 20, 472, 472, '#3a4248', '#15191c'); for (let i = 0; i < 9; i++) dik(20 + i * 58, 20, 7, 472, '#0c0d0e'); for (const y of [20, 130, 300, 480]) dik(20, y, 472, 9, '#0c0d0e'); C.strokeStyle = '#0c0d0e'; C.lineWidth = 6; for (let i = 0; i < 8; i++) { C.beginPath(); C.arc(52 + i * 58, 215, 24, 0, 7); C.stroke(); C.beginPath(); C.arc(52 + i * 58, 75, 20, 0, 7); C.stroke(); } dik(252, 0, 9, N2, '#0a0a0b'); daire(280, 330, 8, '#c9b06a', 16); },
    () => { gecis(0, 0, N2, N2, '#7e8588', '#5e6466'); dik(252, 0, 6, N2, '#3a3e40'); for (const x of [30, 286]) { gol(x, 40, 196, 180, 0.18); gol(x, 260, 196, 210, 0.18); } dik(272, 250, 10, 44, '#222'); for (let i = 0; i < 14; i++) dik(r() * 480, r() * 480, 20 + r() * 50, 14 + r() * 30, sec(['rgba(230,226,210,.7)', 'rgba(190,60,40,.5)', 'rgba(60,40,30,.25)'])); },
    () => { gecis(0, 0, N2, N2, '#2f4a3c', '#22352b'); for (const x of [10, 262]) for (const [y, h] of [[20, 200], [240, 110], [370, 120]]) { gol(x + 20, y, 200, h, 0.45); gecis(x + 28, y + 8, 184, h - 16, '#3b5b4a', '#2a4336'); } gol(252, 0, 7, N2, 0.7); for (let i = 0; i < 160; i++) dik(r() * N2, r() * N2, 2 + r() * 5, 6 + r() * 22, 'rgba(170,150,120,.28)'); daire(276, 270, 9, '#b08a3a'); },
    // kepenkler
    ...[['#9aa0a2', 0], ['#8d9294', 1], ['#5f7f96', 0], ['#6b5136', 2]].map(([c, tur]) => () => { dik(0, 0, N2, N2, c); if (tur === 2) { for (let x = 0; x < N2; x += 64) { gecis(x + 3, 0, 58, N2, '#7a5c3c', '#523a22'); gol(x, 0, 4, N2, 0.6); for (const y of [30, 270]) { gol(x + 12, y, 40, 200, 0.3); dik(x + 15, y + 4, 34, 192, '#6b4e31'); } } } else for (let y = 0; y < N2; y += 15) { dik(0, y, N2, 6, 'rgba(255,255,255,.16)'); gol(0, y + 11, N2, 4, 0.42); } dik(0, 492, N2, 20, '#4d5052'); dik(236, 470, 40, 12, '#2a2b2c');
      if (tur === 1) { C.lineCap = 'round'; for (let k = 0; k < 3; k++) { C.strokeStyle = sec(['rgba(30,60,140,.8)', 'rgba(20,20,20,.8)', 'rgba(170,30,50,.8)', 'rgba(30,120,70,.75)']); C.lineWidth = 9 + r() * 8; let x = 50 + r() * 120, y = 170 + k * 90; C.beginPath(); C.moveTo(x, y); for (let i = 0; i < 7; i++) { const X = x + 30 + r() * 25, Y2 = 150 + k * 90 + r() * 90; C.quadraticCurveTo(x + r() * 40, y - 70 + r() * 90, X, Y2); x = X; y = Y2; } C.stroke(); } } for (let i = 0; i < 40; i++) dik(r() * N2, r() * 300, 2 + r() * 3, 40 + r() * 170, 'rgba(70,42,20,.13)'); }),
    // odalar
    () => { kabuk('#cdbd9e', '#6b4a30', 1); dik(40, 230, 190, 220, '#5b3c26'); for (let i = 0; i < 3; i++) dik(50 + i * 60, 240, 52, 100, '#6f4a30'); dik(300, 90, 120, 90, '#7a5a34'); gecis(308, 98, 104, 74, '#8fa3a0', '#5c6b4a'); daire(256, 60, 26, '#fff0c8', 14); dik(290, 350, 200, 90, '#7a3a30'); dik(290, 310, 200, 46, '#8a463a'); },
    () => { kabuk('#d9d6cc', '#8a7f70', 3); dik(20, 60, 470, 100, '#e9e4d6'); for (let i = 0; i < 6; i++) { gol(22 + i * 78, 62, 2, 96, 0.4); dik(88 + i * 78, 110, 4, 18, '#888'); } dik(20, 300, 470, 160, '#b9a27c'); dik(16, 288, 478, 14, '#4a4a4a'); dik(330, 170, 90, 118, '#e6e8e8'); },
    () => { kabuk('#d3d5d2', '#77787a', 6); dik(30, 80, 200, 330, '#8f9698'); for (let i = 0; i < 5; i++) for (let k = 0; k < 12; k++) dik(36 + k * 16, 90 + i * 64, 13, 52, sec(['#24476b', '#1d1d1f', '#7a1e1e', '#4a6b3a'])); dik(270, 300, 210, 14, '#8a6a48'); dik(330, 240, 80, 54, '#121417'); },
    () => { kabuk('#a39a89', '#4a443b', 2); for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) if (r() < 0.8) { const x = 20 + i * 80, y = 120 + j * 68; gecis(x, y, 74, 64, '#a57f52', '#7b5c38'); dik(x + 32, y, 9, 64, 'rgba(210,190,150,.5)'); } },
    () => { kabuk('#c3c7b8', '#7a7468', 1); C.fillStyle = '#8d8577'; for (let i = 0; i < 9; i++) C.fillRect(60 + i * 46, 440 - i * 42, 420 - i * 46, 42); C.strokeStyle = '#1d1d1f'; C.lineWidth = 6; C.beginPath(); C.moveTo(60, 340); C.lineTo(470, -30); C.stroke(); },
    () => { kabuk('#c9b4a4', '#6a4b38', 1); dik(60, 300, 330, 150, '#e6dfd0'); dik(60, 240, 330, 70, '#6b452c'); dik(80, 290, 110, 34, '#f4f0e6'); dik(250, 290, 110, 34, '#f4f0e6'); daire(440, 260, 24, '#ffe9b8', 18); dik(437, 276, 6, 120, '#7a5a34'); },
    () => { kabuk('#b7a079', '#5b3a28', 4); dik(30, 90, 120, 300, '#4a2f1e'); gecis(40, 100, 100, 280, '#93a2a4', '#5c6668'); dik(190, 330, 290, 120, '#6b2a26'); for (let i = 0; i < 4; i++) dik(200 + i * 70, 290, 62, 60, '#7a322c'); sarkit(2, 80, '#b08a3a'); },
    () => { kabuk('#a9a697', '#4a4640', 5); dik(20, 330, 470, 16, '#6b4c30'); for (let i = 0; i < 6; i++) { dik(40 + i * 76, 286, 44, 42, '#2f4a3c'); daire(62 + i * 76, 282, 16, '#8a8d8f', 10); } for (let i = 0; i < 9; i++) dik(30 + i * 52, 60, 40, 170, hs(r() * 360, 20, 40)); },
    // manav, fırın, çiçekçi, antikacı
    () => { kabuk('#b7ae96', '#5a5145', 5); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = 12 + i * 82, y = 160 + j * 78, c = sec([[25, 90, 50], [5, 80, 40], [100, 45, 32], [50, 90, 52], [80, 50, 40], [280, 40, 26], [130, 40, 26]]); dik(x, y + 22, 78, 48, '#8a6a42'); for (let k = 0; k < 34; k++) daire(x + 6 + r() * 66, y + 4 + r() * 30, 7, hs(c[0] + r() * 8, c[1], c[2] + r() * 14)); dik(x, y + 44, 78, 5, '#6a4c2c'); dik(x + 24, y - 12, 32, 18, '#f7f3df'); } },
    () => { kabuk('#d9b98a', '#6a4a30', 5); raf(14, 40, 480, 4, 66, (a, Y0) => { daire(a + 20, Y0 - 11, 20, sec(['#b5742c', '#c98a3c', '#9a5a20']), 11); return 41; }, '#7a5530'); tezgah(330, '#7a5530', '#efe2c4'); for (let i = 0; i < 40; i++) { C.strokeStyle = sec(['#b5742c', '#8a4a1a']); C.lineWidth = 6; C.beginPath(); C.arc(50 + r() * 420, 352 + r() * 40, 11, 0, 7); C.stroke(); } },
    () => { kabuk('#7f8a72', '#4a463c', 3); for (let i = 0; i < 260; i++) { const y = 90 + r() * 340; daire(r() * N2, y, 5 + r() * 9, r() < 0.5 ? hs(100 + r() * 30, 35, 16 + r() * 18) : hs(sec([350, 330, 48, 0, 275, 25]), 70, 45 + r() * 30)); } for (let i = 0; i < 8; i++) dik(14 + i * 63, 410, 46, 56, sec(['#4a5052', '#8a4a30', '#c9c4b6'])); },
    () => { kabuk('#8c7658', '#3e2a1c', 2); for (let i = 0; i < 16; i++) { const x = 14 + r() * 420, y = 30 + r() * 210, w = 40 + r() * 60, h = 40 + r() * 60; dik(x, y, w, h, sec(['#8a6a2c', '#4a2f1c', '#b08a3a'])); gecis(x + 6, y + 6, w - 12, h - 12, hs(r() * 360, 20, 45), hs(r() * 360, 25, 22)); } raf(14, 260, 480, 3, 66, (a, Y0) => { const h = 18 + r() * 30, c = sec(['#b5682e', '#c9b06a', '#d8d2c4', '#3a5a7a', '#5b3420']); daire(a + 13, Y0 - h * 0.4, 12, c, h * 0.4); dik(a + 9, Y0 - h, 8, h * 0.5, c); return 28; }); },
  ];
  const ICKAT = [K.SIVA, K.TAS, K.TUGLA, K.AHSAP, K.CAM, K.BETON, K.DUKKAN1, K.DUKKAN2, K.KAPI, K.VITRIN]; // cephe-mat.js ile aynı sıra
  ICKAT.forEach((k, j) => { tablo[k] = () => { zemin('#000', IS); for (let q = 0; q < 4; q++) { C.save(); C.beginPath(); C.rect((q & 1) * N2, (q >> 1 ? 0 : 1) * N2, N2, N2); C.clip(); C.translate((q & 1) * N2, (q >> 1 ? 0 : 1) * N2); r = rast(700 + j * 4 + q); IC[j * 4 + q](); C.restore(); } }; });

  const H = new Float32Array(S * S);
  tablo.forEach((ciz, k) => {
    r = rast(100 + k); ciz();
    const c = C.getImageData(0, 0, S, S).data, y = Y.getImageData(0, 0, S, S).data, m = M.getImageData(0, 0, S, S).data, o = k * S * S * 4;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const p = (j * S + i) * 4, q = o + ((S - 1 - j) * S + i) * 4, u = i / S, v = j / S, duvar = m[p + 2] / 255;
      // kir, akıntı, yıpranma: yalnız duvarda
      const kir = 1 - duvar * (0.2 * Math.max(0, g2(u, v * 0.5) - 0.35) + 0.1 * (g1(u * 1, v * 0.12) - 0.4) + 0.07 * (g3(u, v) - 0.5));
      renk[q] = c[p] * kir; renk[q + 1] = c[p + 1] * kir; renk[q + 2] = c[p + 2] * kir; renk[q + 3] = 255;
      mas[q] = m[p]; mas[q + 1] = m[p + 1]; mas[q + 2] = m[p + 2]; mas[q + 3] = 255;
      H[j * S + i] = y[p] / 255 + duvar * (g3(u, v) * 0.03 + g1(u, v) * 0.02);
    }
    normalYap(H, S, 5, i => m[i * 4 + 1] / 255, nor, o, true);
    ilerle((k + 1) / KATMAN);
  });
  const dizi = (veri, srgb) => { const t = new THREE.DataArrayTexture(veri, S, S, KATMAN); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { renk: dizi(renk, true), normal: dizi(nor, false), maske: dizi(mas, false) };
}
