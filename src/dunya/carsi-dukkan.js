// Kapalıçarşı dükkânları: kuyumcu, halıcı, lambacı, çinici, derici, baharatçı, şalcı, kahve. Ölçüler ve tezgâh düzeni fotoğraflara göre.
import * as THREE from 'three/webgpu';
import { Kalip } from './yigin.js';
import { rast } from './dokular.js';

// tur: 0 örnek renginde, 1 kendi rengi, 3 metal, 4 mal dokusu, 5 ışık, 6 tabela
export const D = { KUYUM: 0, HALI: 1, LAMBA: 2, CINI: 3, DERI: 4, BAHARAT: 5, SAL: 6, KAHVE: 7, KEPENK: 8 };
export const TUR_ADI = { jewelry: 0, jeweller: 0, bureau_de_change: 0, carpet: 1, gift: 3, lamps: 2, clothes: 6, bag: 4, leather: 4, spices: 5, confectionery: 5, cafe: 7, restaurant: 7, department_store: 6 };
const G = 2048, H = 4; // 4 x 4 göz

export function malDoku() {
  const c = document.createElement('canvas'); c.width = c.height = G; const x = c.getContext('2d'), S = G / H, r = rast(1461), sec = l => l[Math.floor(r() * l.length)];
  const goz = (n, f) => { x.save(); x.beginPath(); x.rect((n % H) * S, Math.floor(n / H) * S, S, S); x.clip(); x.translate((n % H) * S, Math.floor(n / H) * S); f(); x.restore(); };
  const elmas = (cx, cy, w, h) => { x.beginPath(); x.moveTo(cx, cy - h); x.lineTo(cx + w, cy); x.lineTo(cx, cy + h); x.lineTo(cx - w, cy); x.closePath(); x.fill(); };
  // 0-3 halılar
  [['#7a1418', '#1d2a4d', '#d9b98a', '#c8742d'], ['#1c2b52', '#8f1f22', '#e2cfa4', '#3f7a74'], ['#9c3a1c', '#2b1a14', '#e8d3a0', '#1f4b58'], ['#5b1023', '#c79a4a', '#f0e2c2', '#23395e']].forEach(([a, b, d, e], n) => goz(n, () => {
    x.fillStyle = a; x.fillRect(0, 0, S, S); [[0, d], [10, b], [52, d], [60, e], [72, a]].forEach(([k, R]) => { x.fillStyle = R; x.fillRect(k, k, S - k * 2, S - k * 2); });
    for (let i = 0; i < 17; i++) for (const [X, Y] of [[31, 31 + i * 28], [S - 31, 31 + i * 28], [31 + i * 28, 31], [31 + i * 28, S - 31]]) { x.fillStyle = i % 2 ? d : e; elmas(X, Y, 11, 14); x.fillStyle = a; elmas(X, Y, 4, 6); }
    for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { x.fillStyle = [d, b, e][(i + j * 2) % 3]; const X = 96 + i * 40, Y = 96 + j * 40; elmas(X, Y, 7, 10); x.fillRect(X - 11, Y - 1, 22, 2); }
    for (const [w, h, R] of [[120, 170, b], [98, 144, d], [84, 126, e], [56, 88, a], [26, 44, d]]) { x.fillStyle = R; elmas(S / 2, S / 2, w, h); } for (let i = 0; i < 14; i++) { const q = i / 14 * 6.283; x.fillStyle = i % 2 ? d : a; elmas(S / 2 + Math.cos(q) * 62, S / 2 + Math.sin(q) * 92, 7, 9); }
    x.globalAlpha = 0.1; for (let i = 0; i < S; i += 3) { x.fillStyle = '#000'; x.fillRect(0, i, S, 1); } x.globalAlpha = 1;
  }));
  // 4-5 kuyumcu vitrini: kadife üstünde altın
  [['#3a0d14', '#101010'], ['#14203a', '#e9e2d2']].forEach(([a, b], n) => goz(4 + n, () => { x.fillStyle = a; x.fillRect(0, 0, S, S); for (let j = 0; j < 5; j++) { const Y = j * S / 5; x.fillStyle = b; x.fillRect(0, Y + S / 5 - 7, S, 7); for (let i = 0; i < 8; i++) { const X = 32 + i * 64, g = x.createLinearGradient(X - 20, Y, X + 20, Y + 90); g.addColorStop(0, '#ffe9a0'); g.addColorStop(0.45, '#d79a2b'); g.addColorStop(0.7, '#fff3c4'); g.addColorStop(1, '#a86b14'); x.strokeStyle = x.fillStyle = g; const t = (i + j) % 4; x.lineWidth = 4 + r() * 5; x.beginPath(); if (t === 0) { x.arc(X, Y + 28, 24, 0.1, 3.05); x.stroke(); elmas(X, Y + 66, 9, 13); } else if (t === 1) { x.ellipse(X, Y + 48, 24, 17, 0, 0, 7); x.stroke(); x.beginPath(); x.ellipse(X, Y + 66, 24, 15, 0, 0, 7); x.stroke(); } else if (t === 2) for (let k = 0; k < 3; k++) for (let l = 0; l < 3; l++) { x.beginPath(); x.arc(X - 18 + k * 18, Y + 24 + l * 24, 6.5, 0, 7); x.lineWidth = 3; x.stroke(); } else for (let k = 0; k < 4; k++) x.fillRect(X - 24 + k * 13, Y + 16, 6, 68); } } }));
  // 6-7 çini tabaklar
  for (const n of [6, 7]) goz(n, () => { x.fillStyle = n === 6 ? '#e9e0cc' : '#20344c'; x.fillRect(0, 0, S, S); const tabak = (X, Y, R) => { const [a, b, d] = sec([['#1b3f94', '#c8232b', '#f7f5ee'], ['#12808a', '#1b3f94', '#fbf7ea'], ['#a81e2c', '#e0a526', '#fff8e6'], ['#1f6b3a', '#c8232b', '#f7f5ee'], ['#23214f', '#35a3b5', '#f3efe0']]); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(X + 4, Y + 6, R, 0, 7); x.fill(); for (const [k, R_] of [[1, a], [0.93, d], [0.74, a], [0.7, d]]) { x.fillStyle = R_; x.beginPath(); x.arc(X, Y, R * k, 0, 7); x.fill(); } for (let i = 0; i < 14; i++) { const q = i / 14 * 6.283; x.fillStyle = i % 2 ? b : a; x.beginPath(); x.arc(X + Math.cos(q) * R * 0.83, Y + Math.sin(q) * R * 0.83, R * 0.075, 0, 7); x.fill(); } for (let i = 0; i < 8; i++) { x.save(); x.translate(X, Y); x.rotate(i * 0.7854); x.fillStyle = i % 2 ? b : a; x.beginPath(); x.ellipse(0, -R * 0.38, R * 0.1, R * 0.27, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = b; x.beginPath(); x.arc(X, Y, R * 0.13, 0, 7); x.fill(); }; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) tabak(52 + i * 102, 52 + j * 102, 34 + r() * 16); });
  // 8-9 şal ve kumaş
  for (const n of [8, 9]) goz(n, () => { let X = 0; while (X < S) { const w = 26 + r() * 26, R = sec(['#b3202d', '#d98a1f', '#1d6f76', '#5b2b6e', '#e6dcc4', '#2c4f8f', '#a63f6c', '#5d7d32', '#c2542b', '#222a3a', '#d8b740']); const g = x.createLinearGradient(X, 0, X + w, 0); g.addColorStop(0, '#0007'); g.addColorStop(0.35, '#fff3'); g.addColorStop(1, '#0008'); x.fillStyle = R; x.fillRect(X, 0, w, S); x.fillStyle = '#ffe9b0aa'; for (let y = 14 + r() * 30; y < S; y += n === 8 ? 58 : 34) { elmas(X + w / 2, y, w * 0.24, 9); x.fillRect(X, y + 18, w, 2.5); } x.fillStyle = g; x.fillRect(X, 0, w, S); X += w; } });
  // 10 raf: katlı kumaş, 11 raf: kavanoz ve lokum kutusu
  goz(10, () => { x.fillStyle = '#2a1a10'; x.fillRect(0, 0, S, S); for (let j = 0; j < 6; j++) { const Y = j * S / 6; x.fillStyle = '#6b4426'; x.fillRect(0, Y + 78, S, 8); for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { x.fillStyle = sec(['#b3202d', '#d98a1f', '#1d6f76', '#5b2b6e', '#e6dcc4', '#2c4f8f', '#a63f6c', '#5d7d32']); x.fillRect(5 + i * 85, Y + 10 + k * 11.3, 76, 10); } } });
  goz(11, () => { x.fillStyle = '#3a2413'; x.fillRect(0, 0, S, S); for (let j = 0; j < 5; j++) { const Y = j * S / 5; x.fillStyle = '#7a5230'; x.fillRect(0, Y + 94, S, 9); for (let i = 0; i < 10; i++) { const X = 6 + i * 51, R = sec(['#c0392b', '#e0a030', '#6b3a1a', '#7d9b3a', '#efe0c0', '#a63f6c', '#d2691e', '#3c6e47']); x.fillStyle = R; x.fillRect(X, Y + 26, 42, 68); x.fillStyle = '#ffffff44'; x.fillRect(X + 5, Y + 26, 6, 68); x.fillStyle = '#c9a650'; x.fillRect(X, Y + 16, 42, 11); x.fillStyle = '#fbf6e6'; x.fillRect(X + 8, Y + 50, 26, 22); } } });
  // 12 çanta rafı, 13 lamba duvarı, 14 kahve tezgâhı, 15 ahşap
  goz(12, () => { x.fillStyle = '#4a3a2b'; x.fillRect(0, 0, S, S); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const X = 6 + i * 101, Y = 40 + j * 128, R = sec(['#6b3a1e', '#1a1a1c', '#8c5a2b', '#7d1f22', '#c19a5b', '#2d3b52', '#3d2413']); x.strokeStyle = R; x.lineWidth = 6; x.beginPath(); x.arc(X + 44, Y, 24, 3.14, 6.283); x.stroke(); x.fillStyle = R; x.beginPath(); x.roundRect(X, Y, 90, 68, 9); x.fill(); x.fillStyle = '#ffffff22'; x.fillRect(X, Y, 90, 24); x.fillStyle = '#d9b04a'; x.fillRect(X + 38, Y + 20, 14, 10); x.fillStyle = '#8b6a48'; x.fillRect(X - 6, Y + 72, 101, 7); } });
  goz(13, () => { x.fillStyle = '#241410'; x.fillRect(0, 0, S, S); for (let i = 0; i < 90; i++) { const X = r() * S, Y = r() * S, R = 14 + r() * 22, q = sec(['#ff7a2a', '#2aa7ff', '#ffd23a', '#ff3b4e', '#38d68a', '#b46bff', '#fff0c0']), g = x.createRadialGradient(X, Y, 1, X, Y, R); g.addColorStop(0, '#fff'); g.addColorStop(0.3, q); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); for (let k = 0; k < 9; k++) { x.fillStyle = sec(['#fff8', '#0006']); x.fillRect(X - R / 2 + r() * R, Y - R / 2 + r() * R, 3, 3); } } });
  goz(14, () => { x.fillStyle = '#4b2f1c'; x.fillRect(0, 0, S, S); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#5b3a23' : '#44291a'; x.fillRect(i * 64, 0, 62, S); } x.fillStyle = '#1d1511'; x.fillRect(40, 40, S - 80, 150); x.fillStyle = '#efe3c2'; x.font = '600 34px "Archivo Variable", Arial'; ['Türk kahvesi', 'Çay', 'Salep'].forEach((s, i) => x.fillText(s, 66, 88 + i * 42)); for (let i = 0; i < 10; i++) { x.fillStyle = i % 2 ? '#b87333' : '#d9a066'; x.fillRect(30 + i * 46, 250, 28, 34); x.fillRect(40 + i * 46, 340, 14, 24); } x.fillStyle = '#7a5230'; x.fillRect(0, 284, S, 10); x.fillRect(0, 364, S, 10); });
  goz(15, () => { x.fillStyle = '#5a3820'; x.fillRect(0, 0, S, S); for (let i = 0; i < 400; i++) { x.fillStyle = r() < 0.5 ? '#0001' : '#fff1'; x.fillRect(r() * S, 0, 1 + r() * 4, S); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const uvGoz = (g, n, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => { const U = g.attributes.uv, X = n % H, Y = H - 1 - Math.floor(n / H), p = 0.006; for (let i = 0; i < U.count; i++) U.setXY(i, (X + p + (u0 + U.getX(i) * (u1 - u0)) * (1 - 2 * p)) / H, (Y + p + (v0 + U.getY(i) * (v1 - v0)) * (1 - 2 * p)) / H); return g; };
const levha = (k, n, w, h, x, y, z, rx = 0, ry = 0, u = [0, 0, 1, 1]) => k.ekle(uvGoz(new THREE.PlaneGeometry(w, h), n, ...u).rotateX(rx).rotateY(ry).translate(x, y, z), 0xffffff, 4);
const DER = 1.15, YK = 2.5; // dükkân derinliği, tabelanın altı

function kabuk(k, ahsap = 0x3b2415, arka = 15, uzak = false) { // x -1.5..1.5, z içeri doğru eksi
  for (const s of [-1, 1]) k.kutu(0.17, 3.12, 0.24, s * 1.415, 1.5, -0.02, ahsap, 1).kutu(0.2, 0.3, 0.28, s * 1.4, 0.12, 0, 0xb9b2a2, 1);
  k.kutu(2.68, 0.14, 0.3, 0, 0.03, -0.05, 0xb9b2a2, 1).kutu(3, 0.09, 0.3, 0, 3.05, 0.02, ahsap, 1); k.ekle(new THREE.PlaneGeometry(2.66, 0.5).translate(0, 2.77, 0.09), 0xffffff, 6); k.kutu(2.72, 0.54, 0.1, 0, 2.77, 0.03, ahsap, 1);
  if (uzak) return k; levha(k, arka, 2.7, 3, 0, 1.5, -DER); for (const s of [-1, 1]) levha(k, 15, DER, 3, s * 1.34, 1.5, -DER / 2, 0, -s * Math.PI / 2); k.kutu(2.7, 0.08, DER, 0, 0.06, -DER / 2, 0x6b5a45, 1).kutu(2.7, 0.06, DER, 0, 2.55, -DER / 2, 0xe8dfc8, 1); for (const s of [-0.8, 0, 0.8]) k.kutu(0.5, 0.03, 0.22, s, 2.51, -0.45, 0xfff1d0, 5); return k;
}
const HAL = [0, 1, 2, 3];
const kur = {
  [D.KUYUM](k, uzak) {
    kabuk(k, 0x16110d, 4, uzak); for (const s of [-1, 1]) { levha(k, s > 0 ? 4 : 5, 1.0, 1.75, s * 0.83, 1.6, -0.24, -0.12); k.kutu(1.06, 0.62, 0.42, s * 0.83, 0.4, -0.14, 0x2b1c12, 1).kutu(1.06, 0.05, 0.46, s * 0.83, 0.73, -0.13, 0xc9a24a, 3).kutu(0.045, 1.8, 0.05, s * 0.32, 1.6, 0.06, 0xc9a24a, 3).kutu(0.045, 1.8, 0.05, s * 1.32, 1.6, 0.06, 0xc9a24a, 3).kutu(1.04, 0.05, 0.05, s * 0.83, 2.5, 0.06, 0xc9a24a, 3).kutu(1, 0.04, 0.1, s * 0.83, 2.44, -0.04, 0xfff3d6, 5); }
    if (uzak) k.kutu(0.6, 2.4, 0.05, 0, 1.3, -0.3, 0x2a1d14, 1); else { k.kutu(1.5, 0.95, 0.4, 0, 0.55, -0.85, 0x3a2415, 1); levha(k, 5, 1.5, 0.35, 0, 1.12, -0.8, -0.9, 0, [0, 0, 1, 0.25]); for (const s of [-0.95, -0.7, 0.7, 0.95]) k.sil(0.05, 0.085, 0.2, s, 0.85, 0.02, 0xe9e2d2, 1, 8).sil(0.095, 0.075, 0.025, s, 0.9, 0.03, 0xe0b040, 3, 10); }
  },
  [D.HALI](k, uzak) {
    kabuk(k, 0x4a2c18, 1, uzak); levha(k, 0, 0.86, 1.5, -0.88, 1.75, -0.02); levha(k, 3, 0.86, 1.5, 0.88, 1.75, -0.02); if (uzak) { levha(k, 2, 0.9, 2.4, 0, 1.25, -0.3); return; }
    levha(k, 2, 0.75, 1.9, -0.9, 1.5, -0.75, 0, 0.4); for (let i = 0; i < 7; i++) { const h = 1.1 + (i % 3) * 0.16, g = uvGoz(new THREE.CylinderGeometry(0.1, 0.1, h, 10), HAL[i % 4], 0, 0.1, 1, 0.5); k.ekle(g.rotateX(-0.12).translate(0.45 + (i % 4) * 0.23, h / 2 + 0.08, -0.72 + Math.floor(i / 4) * 0.24), 0xffffff, 4); }
    for (const s of [-0.85, 0.85]) for (let i = 0; i < 6; i++) k.ekle(uvGoz(new THREE.BoxGeometry(0.85, 0.085, 0.5), HAL[(i + (s > 0 ? 2 : 0)) % 4], 0.05, 0.05, 0.95, 0.4).translate(s + (i % 2) * 0.03, 0.14 + i * 0.09, 0.14), 0xffffff, 4);
  },
  [D.LAMBA](k, uzak) {
    kabuk(k, 0x2c1a10, 13, uzak); if (uzak) { levha(k, 13, 2.6, 2.4, 0, 1.3, -0.25); return; } const r = rast(77), R = [0xff6a1e, 0x1f8fff, 0xffc21f, 0xff2d44, 0x27c97a, 0x9a4dff, 0xffe6a8, 0x14b8c4];
    for (let i = 0; i < 30; i++) { const x = -1.2 + r() * 2.4, z = 0.2 - r() * 1.1, y = 1.35 + r() * 1.05, s = 0.075 + r() * 0.085; k.ekle(new THREE.SphereGeometry(s, 9, 7).scale(1, 1.1, 1).translate(x, y, z), R[i % 8], 5); k.sil(s * 0.65, s * 0.2, s * 0.8, x, y + s * 1.3, z, 0x8a6126, 3, 7).sil(0.006, 0.006, 2.55 - y, x, (2.55 + y) / 2, z, 0x3b2a17, 3, 4).sil(0.012, s * 0.4, s * 0.55, x, y - s * 1.3, z, 0x8a6126, 3, 6); }
    for (let i = 0; i < 9; i++) { const x = -1.1 + i * 0.27, z = -0.02 - (i % 2) * 0.24; k.sil(0.07, 0.03, 0.26, x, 0.78, z, 0x9a6d2c, 3, 8); k.ekle(new THREE.SphereGeometry(0.1, 9, 7).translate(x, 0.99, z), R[(i * 3) % 8], 5); } k.kutu(2.6, 0.6, 0.55, 0, 0.35, -0.1, 0x4a2c18, 1);
  },
  [D.CINI](k, uzak) {
    kabuk(k, 0x1f3a4d, 6, uzak); if (uzak) { levha(k, 6, 2.6, 2.4, 0, 1.3, -0.25); return; } for (const s of [-1, 1]) levha(k, 7, 0.75, 2.2, s * 1.05, 1.4, -0.35, 0, -s * 0.75); const R = [0x1b3f94, 0x12808a, 0xa81e2c, 0xe0a526, 0xf3efe0, 0x1f6b3a];
    for (let j = 0; j < 3; j++) { k.kutu(2.6, 0.05, 0.36, 0, 0.42 + j * 0.27, 0.12 - j * 0.24, 0xe6dcc4, 1); for (let i = 0; i < 9; i++) { const x = -1.15 + i * 0.288, y = 0.45 + j * 0.27, z = 0.12 - j * 0.24; k.ekle(new THREE.SphereGeometry(0.11, 10, 5, 0, 6.283, 1.75, 1.39).scale(1, 0.85, 1).translate(x, y + 0.105, z), R[(i + j * 2) % 6], 1); k.sil(0.112, 0.112, 0.012, x, y + 0.09, z, 0xf7f3e6, 1, 10); } } k.kutu(2.6, 0.36, 0.7, 0, 0.2, -0.1, 0x23485c, 1); for (let i = 0; i < 12; i++) levha(k, 6 + i % 2, 0.27, 0.27, -1.24 + (i % 2) * 0.02 + Math.floor(i / 6) * 2.46, 0.95 + (i % 6) * 0.29, 0.125, 0, 0, [0.005 + (i % 5) * 0.2, 0.2, 0.195 + (i % 5) * 0.2, 0.4]);
  },
  [D.DERI](k, uzak) {
    kabuk(k, 0x33241a, 12, uzak); if (uzak) { levha(k, 12, 2.6, 2.4, 0, 1.3, -0.25); return; } const R = [0x6b3a1e, 0x1a1a1c, 0x8c5a2b, 0x7d1f22, 0xc19a5b, 0x2d3b52, 0x3d2413], r = rast(9);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const x = -1.12 + i * 0.373, y = 0.42 + j * 0.62, z = 0.08 - j * 0.13, w = 0.26 + r() * 0.06, h = 0.21 + r() * 0.06, q = R[Math.floor(r() * 7)]; k.kutu(w, h, 0.11, x, y, z, q, 1).kutu(w * 1.02, h * 0.42, 0.125, x, y + h * 0.3, z, q, 1).kutu(0.045, 0.035, 0.14, x, y + h * 0.1, z, 0xd9b04a, 3); k.ekle(new THREE.TorusGeometry(w * 0.3, 0.012, 5, 9, Math.PI).translate(x, y + h / 2, z), q, 1); } for (const j of [0, 1]) k.kutu(2.6, 0.03, 0.03, 0, 1.36 + j * 0.62, -0.02 - j * 0.13, 0x999080, 3);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.kutu(0.05, 0.72, 0.36, s * (1.24 - i * 0.075), 1.95, 0.2, R[(i * 2 + (s > 0 ? 1 : 0)) % 7], 1);
  },
  [D.BAHARAT](k, uzak) {
    kabuk(k, 0x5a3820, 11, uzak); if (uzak) { levha(k, 11, 2.6, 2.4, 0, 1.3, -0.25); return; } const R = [0xb3201a, 0xd9691a, 0xe0a526, 0x6b2412, 0x7d8b2e, 0xc7a15a, 0x8c1c1c, 0xe8c44a, 0x4a3320, 0xd6452b];
    for (let j = 0; j < 3; j++) { k.kutu(2.62, 0.4 + j * 0.2, 0.38, 0, 0.2 + j * 0.1, 0.24 - j * 0.36, 0x6b4426, 1); for (let i = 0; i < 7; i++) { const x = -1.12 + i * 0.373, y = 0.4 + j * 0.2, z = 0.24 - j * 0.36, q = R[(i * 3 + j * 4) % 10]; k.sil(0.15, 0.17, 0.16, x, y + 0.08, z, 0xc9b184, 1, 10).sil(0.155, 0.012, 0.2, x, y + 0.25, z, q, 1, 10); if ((i + j) % 2) k.kutu(0.13, 0.09, 0.006, x, y + 0.36, z + 0.02, 0xf4d838, 1, -0.25); } }
    for (let i = 0; i < 11; i++) { const x = -1.15 + i * 0.23; k.sil(0.035, 0.06, 0.5 + (i % 3) * 0.12, x, 2.2, 0.08, [0x8c1414, 0x4a5a1e, 0x6b1a30][i % 3], 1, 6); }
  },
  [D.SAL](k, uzak) {
    kabuk(k, 0x4a2f3a, 10, uzak); if (uzak) { levha(k, 8, 2.6, 2.4, 0, 1.3, -0.25); return; } for (const s of [-1, 1]) { levha(k, 8, 0.8, 1.9, s * 0.95, 1.55, 0.03, 0, 0, [s > 0 ? 0 : 0.5, 0.1, s > 0 ? 0.4 : 0.9, 0.9]); levha(k, 9, 0.9, 1.9, s * 1.12, 1.5, -0.45, 0, -s * 1.1); k.kutu(0.8, 0.62, 0.5, s * 0.95, 0.35, -0.05, 0x5a3b28, 1); const R = [0xb3202d, 0xd98a1f, 0x1d6f76, 0x5b2b6e, 0xe6dcc4, 0x2c4f8f, 0xa63f6c]; for (let i = 0; i < 10; i++) k.kutu(0.36, 0.045, 0.34, s * 0.95 + (i % 2 ? 0.19 : -0.19), 0.69 + Math.floor(i / 2) * 0.047, 0.02, R[(i * 3 + (s > 0 ? 2 : 0)) % 7], 1); }
    k.kutu(2.6, 0.025, 0.025, 0, 2.5, 0.05, 0xb0a080, 3);
  },
  [D.KAHVE](k, uzak) {
    kabuk(k, 0x3a2415, 14, uzak); if (uzak) { levha(k, 14, 2.6, 2.4, 0, 1.3, -0.25); return; } k.kutu(1.7, 0.95, 0.4, 0.4, 0.55, -0.7, 0x4b2f1c, 1).kutu(1.8, 0.05, 0.48, 0.4, 1.04, -0.7, 0xd8d0bd, 1); for (let i = 0; i < 6; i++) k.sil(0.04, 0.05, 0.12, -0.25 + i * 0.25, 1.12, -0.62, 0xb87333, 3, 8);
    for (const s of [-0.95, 0.05, 0.95]) { k.sil(0.24, 0.24, 0.03, s, 0.62, 0.3, 0xb87333, 3, 14).sil(0.03, 0.03, 0.5, s, 0.36, 0.3, 0x2a1c12, 1, 6).sil(0.14, 0.14, 0.03, s, 0.1, 0.3, 0x2a1c12, 1, 10); for (const e of [-0.36, 0.36]) k.kutu(0.3, 0.07, 0.3, s + e, 0.42, 0.34, 0x8f1f22, 1).kutu(0.26, 0.36, 0.26, s + e, 0.2, 0.34, 0x4b2f1c, 1); for (const e of [-0.09, 0.08]) k.sil(0.03, 0.022, 0.08, s + e, 0.68, 0.3 + e / 2, 0xa8481a, 1, 7); }
  },
  [D.KEPENK](k) { kabuk(k, 0x4b4f52, 15, true); for (let i = 0; i < 15; i++) k.kutu(2.66, 0.155, 0.05, 0, 0.14 + i * 0.163, -0.03, i % 2 ? 0x7e8386 : 0x8b9093, 3); },
};
export const dukkanKalip = (tur, uzak) => { const k = new Kalip(); kur[tur](k, uzak); return k.geo(); };

const HAZIR = ['KUYUMCU', 'ALTIN', 'GÜMÜŞ', 'HALI KİLİM', 'EL HALISI', 'ANTİKA', 'LAMBA', 'AVİZE', 'ÇİNİ SERAMİK', 'HEDİYELİK', 'DERİ ÇANTA', 'DERİ CEKET', 'BAHARAT', 'LOKUM', 'ŞAL PASHMINA', 'İPEK', 'KUMAŞ', 'ÇAY OCAĞI', 'KAHVE', 'BAKIR'];
const HAZIR_TUR = { [D.KUYUM]: [0, 1, 2], [D.HALI]: [3, 4, 5], [D.LAMBA]: [6, 7, 19], [D.CINI]: [8, 9], [D.DERI]: [10, 11], [D.BAHARAT]: [12, 13], [D.SAL]: [14, 15, 16], [D.KAHVE]: [17, 18], [D.KEPENK]: [1, 5, 16] };
export const hazirAd = (tur, r) => { const l = HAZIR_TUR[tur]; return l[Math.floor(r() * l.length)]; };
// Tabela yazıları: önce hazırlar, sonra çarşıdaki gerçek dükkânlar. 4 x 32 göz
export const TB = [4, 32], hazirSay = HAZIR.length;
export function tabelaTahta(gercek) {
  const c = document.createElement('canvas'), W = 512, B = 96; c.width = W * TB[0]; c.height = B * TB[1]; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; const Z = ['#1b1512', '#3a0d14', '#14283d', '#2b1c10', '#0f3a35', '#e9dfc6', '#101010'];
  [...HAZIR, ...gercek].slice(0, TB[0] * TB[1]).forEach((s, i) => { const X = (i % TB[0]) * W, Y = Math.floor(i / TB[0]) * B, z = Z[(i * 5) % 7]; x.fillStyle = z; x.fillRect(X, Y, W, B); x.strokeStyle = '#b8923f'; x.lineWidth = 3; x.strokeRect(X + 6, Y + 6, W - 12, B - 12); x.fillStyle = z === '#e9dfc6' ? '#5b1218' : i % 3 ? '#e8c566' : '#f6efdc'; let b = 56; x.font = `650 ${b}px "Archivo Variable", Arial`; const g = x.measureText(s).width; if (g > W - 40) x.font = `650 ${Math.max(28, b * (W - 40) / g)}px "Archivo Variable", Arial`; x.fillText(s, X + W / 2, Y + B * 0.53, W - 36); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
