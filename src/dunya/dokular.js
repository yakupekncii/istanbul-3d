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
  function klima(x, y) { kutu(x, y, 74, 58, '#d8d6cf', 240, 'rgb(0,150,0)'); C.fillStyle = '#8d8c87'; C.beginPath(); C.arc(x + 30, y + 29, 21, 0, 7); C.fill(); C.fillStyle = 'rgba(0,0,0,.4)'; C.fillRect(x, y + 58, 74, 8); }
  function korkuluk(x, y, w, h, c = '#1c1d1f') { kutu(x, y + h, w, 16, '#b9b4a9', 245, BOYA); C.fillStyle = 'rgba(0,0,0,.42)'; C.fillRect(x, y + h + 16, w, 22); for (let i = x; i <= x + w - 4; i += 13) kutu(i, y, 4, h, c, 235, METAL); kutu(x, y, w, 7, c, 245, METAL); }

  const BX = 256, BY = S / 3; // bir pencere aksı 3 m, bir kat 3,2 m
  const tablo = [];
  tablo[K.SIVA] = () => {
    zemin('#e6e3dc');
    for (let k = 0; k < 3; k++) { kutu(0, k * BY + BY - 16, S, 14, '#d8d4ca', 170, DUVAR); for (let i = 0; i < 4; i++) { pencere(i * BX + 70, k * BY + 78, 116, 158, { cer: r() < 0.75 ? '#f1f0ec' : '#5b4636', sove: 9, soveR: '#f0ede6' }); if (r() < 0.3) klima(i * BX + 172, k * BY + 262); } }
  };
  tablo[K.TAS] = () => { // Galata'nın 19. yüzyıl apartmanı
    zemin('#ddd3c0');
    for (let y = 0; y < S; y += 57) { C.fillStyle = 'rgba(60,48,30,.16)'; C.fillRect(0, y, S, 3); Y.fillStyle = gri(95); Y.fillRect(0, y, S, 3); }
    for (let i = 0; i < 4; i++) kutu(i * BX - 20, 0, 40, S, '#e6dcc9', 175, DUVAR), i === 0 && kutu(S - 20, 0, 20, S, '#e6dcc9', 175, DUVAR);
    for (let k = 0; k < 3; k++) {
      kutu(0, k * BY + BY - 34, S, 12, '#efe6d4', 230, DUVAR); kutu(0, k * BY + BY - 22, S, 20, '#d9cfba', 195, DUVAR); C.fillStyle = 'rgba(0,0,0,.35)'; C.fillRect(0, k * BY + BY - 2, S, 5);
      for (let i = 0; i < 4; i++) { pencere(i * BX + 78, k * BY + 74, 100, 196, { cer: '#4a3a2c', sove: 15, soveR: '#efe6d5', kemer: k === 1 ? 44 : 0, alinlik: k === 1 ? 0 : 26, denizlik: k !== 0 }); if (k === 0) korkuluk(i * BX + 48, 210, 160, 70); }
    }
  };
  tablo[K.TUGLA] = () => {
    zemin('#a8705a');
    for (let y = 0, s = 0; y < S; y += 8, s++) for (let x = -(s % 2) * 11; x < S; x += 22) { const t = r(); C.fillStyle = `rgb(${142 + t * 46},${88 + t * 28},${70 + t * 22})`; C.fillRect(x, y, 20.5, 6.6); Y.fillStyle = gri(150 + t * 25); Y.fillRect(x, y, 20.5, 6.6); }
    M.fillStyle = 'rgb(0,225,120)'; M.fillRect(0, 0, S, S);
    for (let k = 0; k < 3; k++) { kutu(0, k * BY + BY - 20, S, 16, '#d5c8b0', 220, BOYA); for (let i = 0; i < 4; i++) pencere(i * BX + 76, k * BY + 80, 104, 180, { cer: '#efece4', sove: 13, soveR: '#d9ccb4', kemer: 26 }); }
  };
  tablo[K.AHSAP] = () => { // eski ahşap ev
    zemin('#c9bba2');
    for (let y = 0; y < S; y += 19) { C.fillStyle = `rgba(40,28,16,${0.24 + r() * 0.16})`; C.fillRect(0, y, S, 3); const g = Y.createLinearGradient(0, y, 0, y + 19); g.addColorStop(0, gri(105)); g.addColorStop(1, gri(165)); Y.fillStyle = g; Y.fillRect(0, y, S, 19); }
    for (let k = 0; k < 3; k++) { kutu(0, k * BY + BY - 24, S, 20, '#e8dfcd', 215, DUVAR); for (let i = 0; i < 4; i++) pencere(i * BX + 82, k * BY + 62, 92, 214, { cer: '#f3efe6', sove: 13, soveR: '#efe8d8', alinlik: 16 }); }
  };
  tablo[K.CAM] = () => {
    zemin('#3a4248', 'rgb(0,60,0)');
    for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { const x = i * 128 + 6, y = k * BY + 6; cam(x, y, 116, BY - 78); const t = 26 + r() * 14; kutu(x, y + BY - 72, 116, 60, `rgb(${t},${t + 8},${t + 14})`, 60, 'rgb(0,30,0)'); }
    for (let i = 0; i < 8; i++) kutu(i * 128 - 4, 0, 9, S, '#9aa1a5', 220, METAL); for (let k = 0; k < 3; k++) kutu(0, k * BY - 4, S, 9, '#9aa1a5', 215, METAL);
  };
  tablo[K.KESME] = () => { // cami, medrese, han: kesme küfeki taşı
    zemin('#c9c0ac');
    for (let y = 0, s = 0; y < S; y += 43, s++) for (let x = -(s % 2) * 52; x < S; x += 104) { const t = r(); C.fillStyle = `rgb(${186 + t * 26},${177 + t * 24},${156 + t * 22})`; C.fillRect(x + 1.5, y + 1.5, 101, 40); Y.fillStyle = gri(140 + t * 14); Y.fillRect(x + 2, y + 2, 100, 39); }
    for (let i = 0; i < 4; i += 2) for (let k = 0; k < 3; k += 1.5) pencere(i * BX + 208, k * BY + 110, 96, 250, { cer: '#4c4a44', sove: 17, soveR: '#d8d0bd', kemer: 58, bol: 3 });
  };
  tablo[K.BETON] = () => {
    zemin('#dcd8cf');
    for (let k = 0; k < 3; k++) { kutu(0, k * BY + BY - 30, S, 26, '#c5c0b5', 185, DUVAR); for (let i = 0; i < 4; i++) { if (i % 2) { pencere(i * BX + 46, k * BY + 60, 164, 236, { cer: '#eceae4', sove: 0, denizlik: false, bol: 2 }); korkuluk(i * BX + 14, k * BY + 200, 228, 98, r() < 0.5 ? '#23262a' : '#c9c7c0'); } else { pencere(i * BX + 56, k * BY + 90, 144, 150, { cer: '#eceae4', bol: 3 }); if (r() < 0.55) klima(i * BX + 170, k * BY + 256); } } }
  };
  // zemin katlar: 12 m x 4 m
  const AD = [['LOKANTA', '#7b1f1a'], ['KAHVE', '#2f2018'], ['BAKKAL', '#1d4a2c'], ['BÜFE', '#8a5a12'], ['TERZİ', '#1c2c44'], ['BALIKÇI', '#0f3f55'], ['KUNDURA', '#3a2a22'], ['ECZANE', '#7a1518'], ['KİTAP', '#263b36'], ['BAHARAT', '#8c3b14'], ['MÜZİK', '#241f38'], ['SİMİT', '#75420f']];
  function dukkan(x, w, [ad, c], kapali) {
    kutu(x + 14, 250, w - 28, 734, '#26282a', 60, 'rgb(0,120,0)');
    if (kapali) { for (let y = 262; y < 980; y += 15) { kutu(x + 20, y, w - 40, 12, '#8b9093', 120, 'rgb(0,110,0)'); C.fillStyle = 'rgba(0,0,0,.35)'; C.fillRect(x + 20, y + 12, w - 40, 3); } }
    else {
      const g = C.createLinearGradient(0, 270, 0, 960); g.addColorStop(0, '#8d7350'); g.addColorStop(0.45, '#5d4a35'); g.addColorStop(1, '#2a221b');
      kutu(x + 24, 268, w - 48, 700, g, 40, 'rgb(200,25,0)');
      for (let y = 420; y < 900; y += 118) { C.fillStyle = '#2a2019'; C.fillRect(x + 24, y, (w - 48) * 0.62, 8); for (let a = x + 30; a < x + 20 + (w - 48) * 0.6; a += 16 + r() * 12) { C.fillStyle = `hsl(${r() * 360},${8 + r() * 22}%,${16 + r() * 30}%)`; const h = 40 + r() * 50; C.fillRect(a, y - h, 12, h); } }
      for (const a of [x + 20, x + 24 + (w - 48) * 0.64, x + w - 30]) kutu(a, 262, 9, 714, '#1b1c1e', 110, METAL);
    }
    kutu(x + 8, 120, w - 16, 122, c, 210, 'rgb(70,120,0)');
    for (const ctx of [C, M]) { ctx.font = '600 74px "Archivo Variable", Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ctx === C ? '#f1e8d6' : 'rgb(255,120,0)'; ctx.fillText(ad, x + w / 2, 184, w - 60); }
    C.fillStyle = 'rgba(0,0,0,.5)'; C.fillRect(x + 8, 242, w - 16, 16);
  }
  const ust = (c) => { zemin(c); kutu(0, 0, S, 46, '#cfc7b7', 230, DUVAR); C.fillStyle = 'rgba(0,0,0,.35)'; C.fillRect(0, 46, S, 14); kutu(0, 984, S, 40, '#77736b', 170, 'rgb(0,220,0)'); };
  tablo[K.DUKKAN1] = () => { ust('#d6cfc2'); for (let i = 0; i < 4; i++) dukkan(i * BX, BX, AD[i], i === 2); };
  tablo[K.DUKKAN2] = () => { ust('#cbbfae'); for (let i = 0; i < 4; i++) dukkan(i * BX, BX, AD[4 + i], i === 1); };
  tablo[K.VITRIN] = () => { ust('#b9b7b2'); for (let i = 0; i < 4; i++) dukkan(i * BX, BX, AD[8 + i], false); };
  tablo[K.KEMER] = () => {
    ust('#cfc5b0'); for (let y = 60, s = 0; y < 984; y += 84, s++) for (let x = -(s % 2) * 60; x < S; x += 120) { const t = r(); C.fillStyle = `rgb(${182 + t * 24},${172 + t * 22},${150 + t * 20})`; C.fillRect(x + 2, y + 2, 116, 80); Y.fillStyle = gri(142 + t * 12); Y.fillRect(x + 3, y + 3, 114, 78); }
    for (let i = 0; i < 4; i++) { const x = i * BX + 52, w = 152; sekil(c => { c.moveTo(x - 18, 984); c.lineTo(x - 18, 420); c.ellipse(x + w / 2, 420, w / 2 + 18, 178, 0, Math.PI, 0); c.lineTo(x + w + 18, 984); }, '#e0d7c3', 190, DUVAR); sekil(c => { c.moveTo(x, 984); c.lineTo(x, 420); c.ellipse(x + w / 2, 420, w / 2, 152, 0, Math.PI, 0); c.lineTo(x + w, 984); }, i % 2 ? '#33261b' : '#1b1e20', 45, i % 2 ? TAHTA : CAMM); if (i % 2) for (let a = x + 6; a < x + w; a += 24) kutu(a, 430, 20, 550, '#4a3524', 80, TAHTA); else for (let a = x; a < x + w; a += 26) kutu(a, 300, 5, 684, '#141414', 110, METAL); }
  };
  tablo[K.KAPI] = () => {
    ust('#d9d4ca'); for (let i = 0; i < 4; i++) { const x = i * BX; if (i === 1) { kutu(x + 56, 330, 144, 654, '#e2dccf', 190, DUVAR); kutu(x + 72, 350, 112, 634, '#3b2a1f', 55, TAHTA); for (const y of [390, 600, 800]) kutu(x + 90, y, 76, 140, '#4a3628', 80, TAHTA); kutu(x + 76, 356, 104, 26, '#1b2024', 45, CAMM); } else { pencere(x + 70, 300, 116, 380, { cer: '#e9e6de', sove: 11, soveR: '#ece7dc' }); for (let a = x + 74; a < x + 186; a += 19) kutu(a, 300, 5, 380, '#202224', 200, METAL); } }
  };
  tablo[K.KIREMIT] = () => { // 4 m x 4 m
    zemin('#9b5239', 'rgb(0,205,90)');
    for (let y = 0, s = 0; y < S; y += 64, s++) for (let x = 0; x < S; x += 42.667) { const t = r(), b = r() < 0.1 ? 0.75 : 1; const g = C.createLinearGradient(x, 0, x + 42.7, 0), cc = (k) => `rgb(${(148 + t * 42) * b * k},${(76 + t * 26) * b * k},${(52 + t * 18) * b * k})`; g.addColorStop(0, cc(0.45)); g.addColorStop(0.35, cc(1)); g.addColorStop(0.7, cc(0.9)); g.addColorStop(1, cc(0.4)); C.fillStyle = g; C.fillRect(x, y, 43, 64); C.fillStyle = 'rgba(0,0,0,.4)'; C.fillRect(x, y + 58, 43, 6);
      for (let i = 0; i < 43; i += 3) { Y.fillStyle = gri(70 + 150 * Math.sin(i / 43 * Math.PI)); Y.fillRect(x + i, y, 3, 58); } Y.fillStyle = gri(50); Y.fillRect(x, y + 58, 43, 6); }
  };
  tablo[K.DUZCATI] = () => { zemin('#8f8a82', 'rgb(0,235,160)'); for (let i = 0; i < 5; i++) kutu(0, i * 205, S, 4, 'rgba(40,38,35,.5)', 100); for (let i = 0; i < 60; i++) { C.fillStyle = `rgba(${r() < 0.5 ? '40,36,32' : '190,184,172'},${r() * 0.18})`; C.beginPath(); C.ellipse(r() * S, r() * S, 20 + r() * 90, 12 + r() * 50, r() * 3, 0, 7); C.fill(); } };
  tablo[K.KURSUN] = () => { zemin('#6f7a80', 'rgb(0,125,0)'); for (let x = 0; x < S; x += 64) { kutu(x, 0, 9, S, '#8a959b', 225, 'rgb(0,110,0)'); C.fillStyle = 'rgba(0,0,0,.3)'; C.fillRect(x + 9, 0, 5, S); } for (let y = 0; y < S; y += 256) kutu(0, y, S, 5, '#59646a', 90); };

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
