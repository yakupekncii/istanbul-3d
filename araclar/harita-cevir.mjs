// OpenStreetMap + yükseklik karolarını oyunun okuduğu tek dosyaya çevirir.
// Girdi : veri/ham/osm.json, veri/ham/y_*.png   (npm run harita-cek)
// Çıktı : public/harita/bolge.json + bolge.bin
// Eksenler: x doğu, z güney, y yukarı. Birim metre.
import fs from 'node:fs';
import { BOLGE, KOPRULER, metre } from './bolge.mjs';
import { birles, cikar, kesis, cokgen, kalinlastir, genislet, kirintisiz, sadelestir, yuzeyleriYap, halkaYaz } from './yuzey.mjs';
import { carsiPlani, icte } from './carsi.mjs';

const HAM = 'veri/ham/';
const osm = JSON.parse(fs.readFileSync(HAM + 'osm.json', 'utf8')).elements;
const yuvarla = (v, k = 10) => Math.round(v * k) / k;
const [x0, z1] = metre(BOLGE.guney, BOLGE.bati);
const [x1, z0] = metre(BOLGE.kuzey, BOLGE.dogu);

// ---------- yükseklik: binasız arazi modeli (desimetre) ----------
const dtm = JSON.parse(fs.readFileSync(HAM + 'arazi.json', 'utf8'));
function hamYukseklik(x, z) {
  const u = (BOLGE.lon0 + x / BOLGE.mLon - dtm.bati) / dtm.rx - 0.5, w = (BOLGE.lat0 - z / BOLGE.mLat - dtm.kuzey) / dtm.ry - 0.5;
  const i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j;
  const oku = (i, j) => Math.max(0, dtm.v[Math.max(0, Math.min(dtm.h - 1, j)) * dtm.w + Math.max(0, Math.min(dtm.w - 1, i))]) / 10;
  return (oku(i, j) * (1 - a) + oku(i + 1, j) * a) * (1 - b) + (oku(i, j + 1) * (1 - a) + oku(i + 1, j + 1) * a) * b;
}

// ---------- kıyı: işaretli uzaklık alanı (+ kara, - deniz) ----------
const kiyilar = osm.filter(o => o.type === 'way' && o.tags?.natural === 'coastline')
  .map(o => o.geometry.map(p => metre(p.lat, p.lon)));
// OSM kuralı: çizgi yönünde ilerlerken kara soldadır. z güneye baktığı için sol normal (dz, -dx).
const uc = new Map();
const anahtar = p => p[0].toFixed(2) + ',' + p[1].toFixed(2);
const sg = [];
for (const k of kiyilar) for (let i = 1; i < k.length; i++) {
  const [a, b] = [k[i - 1], k[i]], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  if (L < 0.01) continue;
  const s = { a, dx, dz, L2: L * L, nx: dz / L, nz: -dx / L };
  sg.push(s);
  for (const p of [a, b]) { const u = uc.get(anahtar(p)) || [0, 0]; u[0] += s.nx; u[1] += s.nz; uc.set(anahtar(p), u); }
}
for (const s of sg) { s.na = uc.get(anahtar(s.a)); s.nb = uc.get(anahtar([s.a[0] + s.dx, s.a[1] + s.dz])); }
function kiyiMesafe(x, z) {
  let en = Infinity, isaret = 1;
  for (const s of sg) {
    const px = x - s.a[0], pz = z - s.a[1];
    const t = Math.max(0, Math.min(1, (px * s.dx + pz * s.dz) / s.L2));
    const qx = px - s.dx * t, qz = pz - s.dz * t, d = qx * qx + qz * qz;
    if (d < en) { en = d; const n = t === 0 ? s.na : t === 1 ? s.nb : [s.nx, s.nz]; isaret = qx * n[0] + qz * n[1] >= 0 ? 1 : -1; }
  }
  return Math.sqrt(en) * isaret;
}
const KA = 4, kw = Math.round((x1 - x0) / KA) + 1, kh = Math.round((z1 - z0) / KA) + 1;
const kiyi = new Float32Array(kw * kh);
for (let j = 0; j < kh; j++) for (let i = 0; i < kw; i++) kiyi[j * kw + i] = kiyiMesafe(x0 + i * KA, z0 + j * KA);
const kiyiOku = (x, z) => {
  const u = Math.max(0, Math.min(kw - 1.001, (x - x0) / KA)), v = Math.max(0, Math.min(kh - 1.001, (z - z0) / KA));
  const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * kw + i;
  return (kiyi[o] * (1 - a) + kiyi[o + 1] * a) * (1 - b) + (kiyi[o + kw] * (1 - a) + kiyi[o + kw + 1] * a) * b;
};

// ---------- arazi ----------
const RIHTIM = 1.7;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const AA = 8, aw = Math.round((x1 - x0) / AA) + 1, ah = Math.round((z1 - z0) / AA) + 1;
let arazi = new Float32Array(aw * ah);
for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) arazi[j * aw + i] = Math.max(RIHTIM, hamYukseklik(x0 + i * AA, z0 + j * AA));
// Büyük yapıların (cami, çarşı) çatısından modelde kalan tümsekleri sil: izin altı, çevresindeki zeminden doldurulur.
{
  const ortu = new Uint8Array(aw * ah), PAY = 18;
  for (const o of osm) {
    if (!o.tags?.building) continue;
    for (const g of o.geometry ? [o.geometry] : (o.members || []).filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry)) {
      const p = g.map(q => metre(q.lat, q.lon)); let A = 0; for (let i = 1; i < p.length; i++) A += p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1];
      if (Math.abs(A) / 2 < 2000) continue;
      const X = p.map(q => q[0]), Y = p.map(q => q[1]);
      for (let j = Math.max(0, Math.floor((Math.min(...Y) - PAY - z0) / AA)); j < Math.min(ah, (Math.max(...Y) + PAY - z0) / AA); j++) for (let i = Math.max(0, Math.floor((Math.min(...X) - PAY - x0) / AA)); i < Math.min(aw, (Math.max(...X) + PAY - x0) / AA); i++) {
        const x = x0 + i * AA, z = z0 + j * AA; let ic = false, en = Infinity;
        for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
          const [ax, az] = p[a], [bx, bz] = p[b], dx = bx - ax, dz = bz - az;
          if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) ic = !ic;
          const s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); en = Math.min(en, Math.hypot(x - ax - dx * s, z - az - dz * s));
        }
        if (ic || en < PAY) ortu[j * aw + i] = 1;
      }
    }
  }
  for (let n = 0; n < 600; n++) for (let j = 1; j < ah - 1; j++) for (let i = 1; i < aw - 1; i++) { const o = j * aw + i; if (ortu[o]) arazi[o] = (arazi[o - 1] + arazi[o + 1] + arazi[o - aw] + arazi[o + aw]) / 4; }
}
// Modelin hücre gürültüsünü yumuşat; kıyıda rıhtım kotuna in.
function suz(src, r, f) {
  const ara = new Float32Array(src.length), son = new Float32Array(src.length);
  for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) { const w = []; for (let k = -r; k <= r; k++) w.push(src[j * aw + Math.max(0, Math.min(aw - 1, i + k))]); ara[j * aw + i] = f(w); }
  for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) { const w = []; for (let k = -r; k <= r; k++) w.push(ara[Math.max(0, Math.min(ah - 1, j + k)) * aw + i]); son[j * aw + i] = f(w); }
  return son;
}
const gauss = s => { const r = Math.ceil(s * 2.5), k = []; let t = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); t += v; } return [r, w => w.reduce((a, v, i) => a + v * k[i], 0) / t]; };
arazi = suz(arazi, ...gauss(3.2));
for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) {
  const d = kiyiOku(x0 + i * AA, z0 + j * AA), o = j * aw + i;
  arazi[o] = RIHTIM + (arazi[o] - RIHTIM) * smooth(8, 45, d);
}

// ---------- yardımcılar ----------
const icerde = p => p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1;
const cizgi = o => o.geometry.map(p => metre(p.lat, p.lon));
const alan = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const duz = p => p.flatMap(q => [yuvarla(q[0]), yuvarla(q[1])]);
function halkalar(uyeler) { // ilişkideki parça çizgileri kapalı halkalara bağla
  const par = uyeler.filter(m => m.geometry).map(m => m.geometry.map(p => metre(p.lat, p.lon))), son = [];
  while (par.length) {
    const h = par.shift();
    for (let ok = true; ok && anahtar(h[0]) !== anahtar(h.at(-1));) {
      ok = false;
      for (let i = 0; i < par.length; i++) {
        if (anahtar(par[i][0]) === anahtar(h.at(-1))) { h.push(...par.splice(i, 1)[0].slice(1)); ok = true; break; }
        if (anahtar(par[i].at(-1)) === anahtar(h.at(-1))) { h.push(...par.splice(i, 1)[0].reverse().slice(1)); ok = true; break; }
      }
    }
    if (h.length > 3) son.push(h);
  }
  return son;
}
const karma = n => { let h = (n ^ 0x9e3779b9) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sayi = s => { const v = parseFloat(String(s ?? '').replace(',', '.')); return Number.isFinite(v) ? v : null; };

// ---------- binalar ----------
const binalar = [];
for (const o of osm) {
  const t = o.tags;
  if (!t?.building || t.building === 'no' || t.building === 'ruins' || t.building === 'construction' || t.location === 'underground') continue;
  const dis = o.type === 'way' ? [cizgi(o)] : halkalar(o.members.filter(m => m.role !== 'inner'));
  for (let p of dis) {
    if (p.length < 4) continue;
    p = p.slice(0, -1).filter((q, i, a) => { const r = a[(i + a.length - 1) % a.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 0.25; });
    if (p.length < 3) continue;
    const A = Math.abs(alan(p));
    const mx = p.reduce((s, q) => s + q[0], 0) / p.length, mz = p.reduce((s, q) => s + q[1], 0) / p.length;
    if (A < 9 || !icerde([mx, mz])) continue;
    if (alan(p) < 0) p.reverse();
    const r = karma(o.id), kat = sayi(t['building:levels']);
    let tur = 0, h; // 0 konut, 1 cami, 2 tarihi taş, 3 modern, 4 kule
    if (t.building === 'mosque' || t.name === 'Ayasofya' || (t.amenity === 'place_of_worship' && t.religion === 'muslim')) tur = 1;
    else if (/tower/.test((t.man_made || '') + (t.historic || ''))) tur = 4;
    else if (/church|university|train_station|museum|public|historic|government|synagogue/.test(t.building) || t.historic) tur = 2;
    else if (/hotel|commercial|office|hospital/.test(t.building) && r > 0.45) tur = 3;
    if (sayi(t.height)) h = sayi(t.height);
    else if (tur === 1) h = Math.min(20, 5 + Math.sqrt(A) * 0.32);
    else if (kat) h = kat * 3.2 + 0.9;
    else if (A < 28) h = 3.2 + r;
    else if (tur === 2) h = 9 + r * 6;
    else if (mz < metre(41.0225, 0)[1]) h = (A < 60 ? 3 + Math.floor(r * 3) : 4 + Math.floor(r * 3)) * 3.2 + 0.9; // Galata yakası
    else h = (A < 60 ? 2 + Math.floor(r * 3) : 3 + Math.floor(r * 3)) * 3.2 + 0.9;                                 // tarihi yarımada
    binalar.push({ p: duz(p), h: yuvarla(h), t: tur, ...(t.name ? { ad: t.name } : {}) });
  }
}

// ---------- Kapalıçarşı ve bina altından geçen pasajlar ----------
const carsi = carsiPlani(osm, metre), gecitli = o => o.tags.tunnel === 'building_passage' && ['pedestrian', 'footway', 'steps'].includes(o.tags.highway);
{
  const kes = osm.filter(o => o.type === 'way' && o.tags?.highway && gecitli(o) && !carsi?.icteki.has(o.id)).filter(o => { const p = cizgi(o); let L = 0; p.forEach((q, i) => { if (i) L += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); }); o.L = L; return o.tags.name || L > 12; });
  const alanlar = [...kes.map(o => ({ a: kalinlastir([duz(cizgi(o))], 3.4), eski: 0 })), ...(carsi ? [{ a: carsi.D, eski: 1 }] : [])]; let sayac = 0;
  for (let i = binalar.length - 1; i >= 0; i--) { const b = binalar[i], bx = b.p.filter((_, k) => !(k & 1)), bz = b.p.filter((_, k) => k & 1);
    if (carsi && (icte(carsi.dis, bx.reduce((s, v) => s + v, 0) / bx.length, bz.reduce((s, v) => s + v, 0) / bz.length))) { const A = Math.abs(alan(bx.map((x, k) => [x, bz[k]]))); if (kesis([cokgen(b.p)], carsi.alan).length || A < 250) { binalar.splice(i, 1); continue; } }
    let P = [cokgen(b.p)], oldu = false; for (const { a, eski } of alanlar) { if (!eski && [1, 2, 4].includes(b.t)) continue; if (!kesis(P, a).length) continue; P = cikar(P, a); oldu = true; } if (!oldu) continue; sayac++;
    binalar.splice(i, 1, ...halkaYaz(sadelestir(P)).map(q => ({ ...b, p: q.map(v => yuvarla(v / 100)) })).filter(q => { const l = []; for (let k = 0; k < q.p.length; k += 2) l.push([q.p[k], q.p[k + 1]]); return Math.abs(alan(l)) > 9; })); }
  console.log('pasaj', kes.length, 'açılan bina', sayac, 'çarşı sokağı', carsi?.veri.sokak.length);
}

// ---------- yollar ----------
const SINIF = { trunk: [0, 3.2], motorway: [0, 3.4], primary: [0, 3.15], secondary: [1, 3.1], tertiary: [2, 3.05], residential: [3, 0], unclassified: [3, 0], living_street: [4, 0], service: [5, 0], pedestrian: [6, 0], footway: [7, 0], path: [7, 0], cycleway: [7, 0], steps: [8, 0] };
const SABIT = [0, 0, 0, 5.4, 4.4, 3.6, 5, 2.2, 2.6];
const sinifi = t => SINIF[t.highway.replace('_link', '')];
const altMi = t => t.tunnel === 'yes' && sayi(t.layer) < 0 && sinifi(t)[0] < 3;
const yolHam = osm.filter(o => o.type === 'way' && o.tags?.highway && o.tags.area !== 'yes' && sinifi(o.tags) && o.geometry.length > 1 && (altMi(o.tags) || o.tags.tunnel !== 'yes' && (o.tags.tunnel !== 'building_passage' || gecitli(o))));
const dugum = new Map(); // düğümden çıkan araç yolu kolu sayısı
for (const o of yolHam) if (sinifi(o.tags)[0] <= 5) o.nodes.forEach((n, i) => dugum.set(n, (dugum.get(n) || 0) + (i === 0 || i === o.nodes.length - 1 ? 1 : 2)));

// duvar ızgarası: yolun iki yanındaki binalara uzaklık
const DH = 10, duvarIz = new Map();
for (const b of binalar) for (let i = 0, n = b.p.length; i < n; i += 2) {
  const s = [b.p[i], b.p[i + 1], b.p[(i + 2) % n], b.p[(i + 3) % n]];
  for (let u = Math.floor(Math.min(s[0], s[2]) / DH); u <= Math.max(s[0], s[2]) / DH; u++) for (let v = Math.floor(Math.min(s[1], s[3]) / DH); v <= Math.max(s[1], s[3]) / DH; v++) { const k = u * 1e5 + v; (duvarIz.get(k) || duvarIz.set(k, []).get(k)).push(s); }
}
function bosluk(x, z, dx, dz, en = 16) {
  for (let t = 0; t < en; t += 2.5) { const l = duvarIz.get(Math.floor((x + dx * t) / DH) * 1e5 + Math.floor((z + dz * t) / DH)); if (l) for (const s of l) { const sx = s[2] - s[0], sz = s[3] - s[1], c = dx * sz - dz * sx; if (Math.abs(c) < 1e-9) continue; const a = ((s[0] - x) * sz - (s[1] - z) * sx) / c, u = ((s[0] - x) * dz - (s[1] - z) * dx) / c; if (a > 0 && a < en && u >= 0 && u <= 1) en = a; } }
  return en;
}
const ornek = (p, adim) => { const l = []; for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1], L = Math.hypot(dx, dz); if (L < 0.05) continue; for (let t = Math.min(adim, L) / 2; t < L; t += adim) l.push([p[i - 1][0] + dx * t / L, p[i - 1][1] + dz * t / L, dx / L, dz / L]); } return l; };
const yuzdelik = (l, q) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * q)];

const hazir = [];
for (const o of yolHam) {
  const t = o.tags, link = t.highway.endsWith('_link'), [sinif, serit] = sinifi(t), alt = altMi(t);
  let p = cizgi(o), nd = [...o.nodes]; if (!p.some(icerde)) continue;
  if (t.oneway === '-1') { p.reverse(); nd.reverse(); }
  const tek = t.oneway === 'yes' || t.oneway === '-1' || link || t.junction === 'roundabout';
  let n = sinif < 3 ? sayi(t.lanes) || (link ? 1 : sinif === 0 && tek ? 2 : sinif === 0 ? 4 : 2) : 0;
  let w = sinif < 3 ? Math.max(n * serit + 0.7, 4.4) : SABIT[sinif];
  const or = ornek(p, 4), bos = alt ? 99 : yuzdelik(or.map(([x, z, dx, dz]) => { const a = bosluk(x, z, dz, -dx), b = bosluk(x, z, -dz, dx); return Math.min(a + b, 2 * Math.min(a, b) + 5); }), 0.25);
  if (sinif >= 3 && sinif <= 5) { if (sayi(t.width)) w = Math.max(2.6, Math.min(12, sayi(t.width))); else { const kal = sinif === 3 ? 1.35 : 0.9; w = Math.max(Math.min(3, bos - 0.5), Math.min(sinif === 5 ? 4.4 : tek ? 5.2 : 6.6, bos - 2 * kal)); } }
  else if (sinif < 3 && bos < w + 1.6) w = Math.max(3.2, bos - 1.6);
  if (sinif === 6 && !sayi(t.width)) w = Math.max(3, Math.min(9, bos - 0.8));
  w = Math.max(2, w);
  const parke = /sett|cobble|paving|unhewn/.test(t.surface || '') || (sinif >= 4 && t.surface !== 'asphalt');
  hazir.push({ p, nd, or, w, s: sinif, n, t: tek ? 1 : 0, tas: parke && sinif < 6 ? 1 : 0, alt, ad: t.name, hiz: sayi(t.maxspeed), id: o.id, ic: carsi?.icteki.has(o.id) });
}
// Yan yana giden iki ana yol birbirine binmesin
{
  const iz = new Map(), G = 15, ana = hazir.filter(y => y.s < 3);
  for (const y of ana) for (const q of ornek(y.p, 3)) { const k = Math.floor(q[0] / G) * 1e5 + Math.floor(q[1] / G); (iz.get(k) || iz.set(k, []).get(k)).push([y, q]); }
  for (const y of ana) {
    const sinir = [];
    for (const [x, z, dx, dz] of y.or) { let en = null; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const [o, q] of iz.get((Math.floor(x / G) + a) * 1e5 + Math.floor(z / G) + b) || []) {
      if (o === y || o.alt !== y.alt || Math.abs(dx * q[2] + dz * q[3]) < 0.97) continue; const d = Math.abs((q[0] - x) * -dz + (q[1] - z) * dx), f = Math.abs((q[0] - x) * dx + (q[1] - z) * dz); if (f > 3 || d < 1.5 || d > (y.w + o.w) / 2) continue; const v = 2 * d * y.w / (y.w + o.w) - 0.4; if (en === null || v < en) en = v; }
      if (en !== null) sinir.push(en); }
    if (sinir.length > y.or.length * 0.4) y.w2 = Math.max(3.3, yuzdelik(sinir, 0.5));
  }
  for (const y of ana) if (y.w2 && y.w2 < y.w) y.w = y.w2;
  for (const y of ana) y.n = Math.max(1, Math.min(y.n, Math.floor((y.w - 0.3) / 2.65)));
}
// Kavşaklarda böl: her parça bir düğümden ötekine gider (trafik de bunun üstünde yürür)
const no = new Map(), dno = id => { if (!no.has(id)) no.set(id, no.size); return no.get(id); };
const yollar = [], dugumYeri = new Map();
for (const y of hazir) {
  const kes = [0]; if (y.s <= 5) for (let i = 1; i < y.nd.length - 1; i++) if (dugum.get(y.nd[i]) > 2) kes.push(i); kes.push(y.nd.length - 1);
  for (let k = 1; k < kes.length; k++) {
    const p = y.p.slice(kes[k - 1], kes[k] + 1), a = y.nd[kes[k - 1]], b = y.nd[kes[k]], no_ = yollar.length; let L = 0;
    p.forEach((q, i) => { if (i) L += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); const id = y.nd[kes[k - 1] + i]; (dugumYeri.get(id) || dugumYeri.set(id, []).get(id)).push([no_, L]); });
    yollar.push({ p: duz(p), w: yuvarla(y.w), s: y.s, n: y.n, t: y.t, a: dno(a), b: dno(b), da: dugum.get(a) || 0, db: dugum.get(b) || 0, ...(y.tas ? { tas: 1 } : {}), ...(y.alt ? { alt: 1 } : {}), ...(y.ad ? { ad: y.ad } : {}), ...(y.hiz ? { hiz: y.hiz } : {}), ...(y.ic ? { ic: 1 } : {}) });
  }
}
const tramHam = osm.filter(o => o.type === 'way' && o.tags?.railway === 'tram');
const tramvay = tramHam.map(o => ({ p: duz(cizgi(o)), a: o.nodes[0], b: o.nodes.at(-1), ad: (o.tags.name || '').slice(0, 2), ...(o.tags.service ? { yan: 1 } : {}) }));

// ---------- ek noktalar: ışık, yaya geçidi, durak ----------
const ek = fs.existsSync(HAM + 'osm2.json') ? JSON.parse(fs.readFileSync(HAM + 'osm2.json', 'utf8')).elements : [];
const yolda = o => (dugumYeri.get(o.id) || []).filter(([i]) => yollar[i].s <= 5);
const yer = o => metre(o.lat, o.lon).map(v => yuvarla(v));
const isiklar = [], gecitler = [], duraklar = [];
for (const o of ek) if (o.type === 'node') {
  const t = o.tags;
  if (t.highway === 'traffic_signals') { const l = yolda(o); if (l.length) isiklar.push([...yer(o), l.map(([i, L]) => [i, yuvarla(L)]), t['traffic_signals:direction'] === 'backward' ? -1 : 1]); }
  if (t.highway === 'crossing' || t.crossing || t['traffic_signals'] === 'pedestrian_crossing') { const l = yolda(o); if (l.length) gecitler.push([l[0][0], yuvarla(l[0][1]), /signals/.test((t.crossing || '') + (t['traffic_signals'] || '')) ? 1 : 0]); }
  if (t.railway === 'tram_stop') duraklar.push([...yer(o), t.name || '']);
}
const platformlar = ek.filter(o => o.type === 'way' && o.geometry && (o.tags.railway === 'platform' || o.tags.public_transport === 'platform')).map(o => duz(cizgi(o)));

// ---------- alt geçit koridorları ----------
const DERIN = 4.9, RAMPA = 62, koridor = []; // [ax, az, bx, bz, yarı genişlik, derinlikA, derinlikB, kapalı mı]
{
  const komsu = new Map(); yollar.forEach((y, i) => { if (y.s < 3) for (const d of [y.a, y.b]) (komsu.get(d) || komsu.set(d, []).get(d)).push(i); });
  const derinlik = d => { const t = Math.max(0, Math.min(1, 1 - d / RAMPA)); return DERIN * t * t * (3 - 2 * t); };
  const gez = new Set();
  yollar.forEach((y, i) => { if (!y.alt) return; for (let k = 2; k < y.p.length; k += 2) koridor.push([y.p[k - 2], y.p[k - 1], y.p[k], y.p[k + 1], y.w / 2 + 0.35, DERIN, DERIN, 1]);
    for (const d0 of [y.a, y.b]) { let d = d0, L = 0; if (komsu.get(d).filter(k => yollar[k].alt).length > 1) continue;
      while (L < RAMPA) { const s = (komsu.get(d) || []).find(k => !yollar[k].alt && !gez.has(k)); if (s === undefined) break; gez.add(s); const z = yollar[s], ters = z.b === d, n = z.p.length / 2; z.rampa = 1;
        for (let k = 1; k < n && L < RAMPA; k++) { const g = j => { const m = ters ? n - 1 - j : j; return [z.p[m * 2], z.p[m * 2 + 1]]; }, A = g(k - 1), B = g(k), u = Math.hypot(B[0] - A[0], B[1] - A[1]), par = Math.max(1, Math.ceil(u / 5));
          for (let q = 0; q < par && L < RAMPA; q++) { const a = q / par, b = (q + 1) / par, M = t => [yuvarla(A[0] + (B[0] - A[0]) * t, 100), yuvarla(A[1] + (B[1] - A[1]) * t, 100)]; koridor.push([...M(a), ...M(b), z.w / 2 + 0.35, yuvarla(derinlik(L), 100), yuvarla(derinlik(L + u / par), 100), 0]); L += u / par; } }
        d = ters ? z.a : z.b; } } });
}

// ---------- yüzeyler ----------
const SN = [x0, z0, x1, z1], grupla = f => { const m = new Map(); for (const y of yollar) if (!y.alt && f(y)) { const w = y.w; (m.get(w) || m.set(w, []).get(w)).push(y.p); } return birles([...m].flatMap(([w, l]) => kalinlastir(l, w))); };
const koprukare = k => { const [ax, az] = metre(...k.eksen[0]), son_ = k.eksen.map(q => metre(...q)); return kalinlastir([son_.flat()], k.genislik - 0.9, 'etOpenButt'); };
const kop = birles(KOPRULER.flatMap(koprukare));
const denizSerit = birles(sg.map(s => { const L = Math.sqrt(s.L2), nx = -s.nx * 14, nz = -s.nz * 14, ux = s.dx / L * 0.5, uz = s.dz / L * 0.5; const a = s.a, b = [a[0] + s.dx, a[1] + s.dz], k = 0.95; return cokgen([a[0] - ux + s.nx * k, a[1] - uz + s.nz * k, b[0] + ux + s.nx * k, b[1] + uz + s.nz * k, b[0] + ux + nx, b[1] + uz + nz, a[0] - ux + nx, a[1] - uz + nz]); }));
const deniz = cikar(denizSerit, kop);
const binaA = birles(binalar.map(b => cokgen(b.p)));
const korA = birles(koridor.map(k => kalinlastir([k.slice(0, 4)], k[4] * 2, 'etOpenButt')).flat(), kalinlastir(koridor.filter(k => k[5] > 0.2 && k[6] > 0.2).map(k => k.slice(0, 4)), 0.1)), kapA = birles(koridor.filter(k => k[7]).flatMap(k => kalinlastir([k.slice(0, 4)], k[4] * 2, 'etOpenButt')));
const acikA = cikar(kirintisiz(birles(korA), 0.3), kapA);
const asfHam = grupla(y => y.s <= 5 && !y.tas), parHam = grupla(y => y.s <= 5 && y.tas), genisHam = grupla(y => y.s <= 2), sokHam = grupla(y => y.s === 3 || y.s === 4);
const ray = cikar(birles(kalinlastir(tramvay.map(t => t.p), 2.9)), deniz, acikA);
// iki şerit arası çok dar kalan boşluğu yol say, köşeleri yuvarla
const kapat = a => genislet(genislet(a, 0.9), -0.9);
const yolTum = kapat(birles(asfHam, parHam));
const asfalt = sadelestir(cikar(kapat(asfHam), ray, deniz, acikA)), parke = sadelestir(cikar(yolTum, kapat(asfHam), ray, deniz, acikA));
const arac = birles(yolTum, ray, acikA);
const yayaSerit = genislet(birles(genisHam, ray, acikA), 2.7), yanSerit = genislet(sokHam, 1.35);
const yuksekHam = cikar(kapat(birles(yayaSerit, yanSerit, kop)), arac, deniz, binaA);
const yuksek = sadelestir(kirintisiz(yuksekHam, 0.22));
const bordur = sadelestir(kesis(yuksek, genislet(arac, 0.17))), kaldirim = sadelestir(cikar(yuksek, genislet(arac, 0.17)));
const cAlan = carsi ? cikar(carsi.alan, arac, yuksek) : [];
const yaya = sadelestir(cikar(grupla(y => y.s >= 6), arac, yuksek, deniz, binaA, carsi ? carsi.D : []));
const hucre = new Set(); for (const k of koridor) if (!k[7]) { const r = k[4] + 1; for (let i = Math.floor((Math.min(k[0], k[2]) - r - x0) / AA); i <= (Math.max(k[0], k[2]) + r - x0) / AA; i++) for (let j = Math.floor((Math.min(k[1], k[3]) - r - z0) / AA); j <= (Math.max(k[1], k[3]) + r - z0) / AA; j++) hucre.add(j * (aw - 1) + i); }
const hucreler = [...hucre], delikli = cikar(birles(hucreler.map(k => { const i = k % (aw - 1), j = (k / (aw - 1)) | 0, x = x0 + i * AA, z = z0 + j * AA; return cokgen([x, z, x + AA, z, x + AA, z + AA, x, z + AA]); })), acikA);
const katmanlar = await yuzeyleriYap({ asfalt: [asfalt, SN], parke: [parke, SN], ray: [ray, SN], bordur: [bordur, SN], kaldirim: [kaldirim, SN], yaya: [yaya, SN], carsi: [cAlan, SN], carsidam: [carsi ? carsi.dam : [], SN], alt: [birles(acikA, kapA), SN, 2], tavan: [kapA, SN], arazi: [delikli, SN] });
const kenar = halkaYaz(yuksek), altKenar = halkaYaz(birles(acikA, kapA));

// ---------- yeşil alanlar, 4 m raster ----------
const yesil = new Uint8Array(kw * kh);
function boya(p, deger) {
  let a = Infinity, b = -Infinity; for (const q of p) { a = Math.min(a, q[1]); b = Math.max(b, q[1]); }
  for (let j = Math.max(0, Math.ceil((a - z0) / KA)); j <= Math.min(kh - 1, (b - z0) / KA); j++) {
    const z = z0 + j * KA, kes = [];
    for (let i = 0, k = p.length - 1; i < p.length; k = i++) if ((p[i][1] > z) !== (p[k][1] > z)) kes.push(p[k][0] + (z - p[k][1]) / (p[i][1] - p[k][1]) * (p[i][0] - p[k][0]));
    kes.sort((m, n) => m - n);
    for (let c = 0; c + 1 < kes.length; c += 2) for (let i = Math.max(0, Math.ceil((kes[c] - x0) / KA)); i <= Math.min(kw - 1, (kes[c + 1] - x0) / KA); i++) yesil[j * kw + i] = deger;
  }
}
for (const o of osm) {
  const t = o.tags; if (!t || t.building) continue;
  if (!(/park|garden/.test(t.leisure || '') || /grass|forest|cemetery/.test(t.landuse || '') || /wood|scrub/.test(t.natural || ''))) continue;
  const agacli = /forest|cemetery/.test(t.landuse || '') || /wood/.test(t.natural || '') || t.leisure === 'park';
  for (const p of o.type === 'way' ? [cizgi(o)] : halkalar(o.members.filter(m => m.role !== 'inner'))) boya(p, agacli ? 255 : 160);
}
const agaclar = osm.filter(o => o.type === 'node' && o.tags?.natural === 'tree').flatMap(o => metre(o.lat, o.lon)).map(v => yuvarla(v));

// ---------- köprüler ----------
const kopruler = KOPRULER.map(k => ({ ad: k.ad, w: k.genislik, y: k.yukseklik, p: duz(k.eksen.map(q => metre(...q))) }));

// ---------- yaz ----------
fs.mkdirSync('public/harita', { recursive: true });
const arI = Int16Array.from(arazi, v => Math.round(v * 100)), kiI = Int16Array.from(kiyi, v => Math.round(Math.max(-300, Math.min(300, v)) * 100));
fs.writeFileSync('public/harita/bolge.bin', Buffer.concat([Buffer.from(arI.buffer), Buffer.from(kiI.buffer), Buffer.from(yesil)]));
const cikti = {
  kaynak: '© OpenStreetMap katkıcıları (ODbL)', ad: BOLGE.ad, sinir: [x0, z0, x1, z1], geo: { lat0: BOLGE.lat0, lon0: BOLGE.lon0, mLat: BOLGE.mLat, mLon: BOLGE.mLon },
  arazi: { a: AA, w: aw, h: ah }, kiyi: { a: KA, w: kw, h: kh }, rihtim: RIHTIM,
  kiyilar: kiyilar.map(duz), kopruler, yollar, tramvay, agaclar, isiklar, gecitler, duraklar, platformlar, koridor, delik: hucreler, binalar, ...(carsi ? { carsi: carsi.veri } : {}),
};
// yuzey.bin: önce bütün üçgenler, sonra kenar çizgileri (hepsi cm)
{
  const par = []; let yer_ = 0; const at = a => { const o = yer_, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); par.push(b); yer_ += b.length; if (yer_ % 4) { par.push(Buffer.alloc(4 - yer_ % 4)); yer_ += 4 - yer_ % 4; } return o; };
  const dizin = {}; for (const k in katmanlar) dizin[k] = katmanlar[k].map(t => [yuvarla(t.x, 100), yuvarla(t.z, 100), at(t.p), t.p.length, at(t.p.length < 131000 ? Uint16Array.from(t.i) : t.i), t.i.length]);
  const halka = l => [at(Int32Array.from(l.flat())), l.map(q => q.length)];
  cikti.yuzeyler = dizin; cikti.kenar = halka(kenar); cikti.altKenar = halka(altKenar);
  fs.writeFileSync('public/harita/yuzey.bin', Buffer.concat(par)); console.log('yuzey.bin', yer_, Object.fromEntries(Object.entries(katmanlar).map(([k, l]) => [k, l.reduce((s, t) => s + t.i.length / 3, 0)])), 'koridor', koridor.length, 'ışık', isiklar.length, 'geçit', gecitler.length);
}
fs.writeFileSync('public/harita/bolge.json', JSON.stringify(cikti));
let mn = Infinity, mk = -Infinity; for (const v of arazi) { mn = Math.min(mn, v); mk = Math.max(mk, v); }
const kara = kiyi.reduce((s, v) => s + (v > 0), 0) / kiyi.length;
console.log({ alan: [x1 - x0, z1 - z0].map(Math.round), binalar: binalar.length, yollar: yollar.length, arazi: [mn, mk].map(v => +v.toFixed(1)), karaOrani: +kara.toFixed(2), json: fs.statSync('public/harita/bolge.json').size, bin: fs.statSync('public/harita/bolge.bin').size });
for (const [ad, la, lo] of [['Galata Kulesi', 41.0256, 28.9741], ['Ayasofya', 41.0086, 28.98], ['Süleymaniye', 41.0162, 28.964], ['Haliç ortası', 41.02, 28.9732], ['Boğaz', 41.02, 28.99]]) {
  const [x, z] = metre(la, lo); console.log(ad, 'kıyı', kiyiOku(x, z).toFixed(0), 'yükseklik', arazi[Math.round((z - z0) / AA) * aw + Math.round((x - x0) / AA)].toFixed(1));
}

// ---------- gerçek yer adları ----------
if (fs.existsSync(HAM + 'isim.json')) {
  const l = [], gor = new Set();
  for (const o of JSON.parse(fs.readFileSync(HAM + 'isim.json', 'utf8')).elements) {
    const t = o.tags, c = o.center || o, ad = (t['name:tr'] || t.name).replace(/\s+/g, ' ').trim(), [x, z] = metre(c.lat, c.lon);
    if (!icerde([x, z]) || ad.length > 60 || ad.length < 2 || /[^\u0000-\u024F\u2010-\u2026₺]/.test(ad)) continue; // yalnız Latin harfli adlar
    if (/^(atm|parking|parking_entrance|toilets|bench|fountain|drinking_water|taxi|vending_machine|recycling|doctors|dentist|clinic|shelter|telephone|post_box)$/.test(t.amenity || '') || /^(artwork|information|viewpoint|picnic_site)$/.test(t.tourism || '') || t.office === 'lawyer') continue;
    // 0 dükkân, 1 yeme içme, 2 otel, 3 kurum (binanın kendi adı olabilir)
    const tip = t.shop || t.craft ? 0 : /^(restaurant|cafe|fast_food|bar|pub|ice_cream|biergarten|nightclub)$/.test(t.amenity || '') ? 1 : /^(hotel|hostel|guest_house|motel|apartment)$/.test(t.tourism || '') ? 2 : /^(university|school|college|library|hospital|townhall|police|post_office|theatre|cinema|arts_centre|courthouse|place_of_worship|public_bath|ferry_terminal|marketplace|kindergarten|community_centre|bank)$/.test(t.amenity || '') || /^(museum|attraction|gallery)$/.test(t.tourism || '') || t.office === 'government' || t.office === 'diplomatic' ? 3 : 0;
    const k = ad + Math.round(x / 15) + ',' + Math.round(z / 15); if (gor.has(k)) continue; gor.add(k); l.push([yuvarla(x), yuvarla(z), tip, ad, t.shop || t.craft || t.amenity || t.tourism || t.office || '']);
  }
  fs.writeFileSync('public/harita/isim.json', JSON.stringify(l)); console.log('isim', l.length);
}
