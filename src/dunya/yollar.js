// Yollar, kaldırımlar, çizgiler, ray yatağı, alt geçit, sokak lambaları ve köprüler.
// Yüzeyler harita aracında tek parçaya birleştirilir (araclar/yuzey.mjs); burada araziye oturtulup boyanır.
import { galataKur, kirliBoya } from './galata.js';
import * as THREE from 'three/webgpu';
import { attribute, texture, positionWorld, normalWorld, mix, vec3, float, step, smoothstep, fract, floor, abs, max, uv, vec2 } from 'three/tsl';
import { yatayNormal, gece, lamba, lambaIsle, sokakIsigi } from './ortak.js';
import { birlestir } from './arazi.js';
import { tasDose, tasNormal, zeminHaritasi } from './doseme.js';
import { rast } from './dokular.js';

export const YOL = 0.05, KAL = 0.18; // yolun ve kaldırımın araziden yüksekliği
const PARCA = 256;

export function yollariKur(h, dk) {
  const grup = new THREE.Group(); yolIzgarasi(h);
  kopru_ = kopruMaskesi(h); const mal = { asfalt: yolMat(h, dk, false), parke: yolMat(h, dk, true), alt: yolMat(h, dk, false, true), ray: rayMat(dk), bordur: bordurMat(dk), kaldirim: kaldirimMat(h, dk), yaya: null, tavan: new THREE.MeshStandardNodeMaterial({ color: 0x6d6a64, roughness: 0.9, side: THREE.DoubleSide }) }; mal.yaya = mal.kaldirim;
  const Y = { asfalt: YOL, parke: YOL, ray: YOL, bordur: KAL, kaldirim: KAL, yaya: 0.035 };
  for (const ad in mal) for (const t of h.karolar(ad)) {
    const n = t.p.length / 2, P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = t.x + t.p[i * 2] / 100, z = t.z + t.p[i * 2 + 1] / 100; P[i * 3] = x; P[i * 3 + 2] = z; P[i * 3 + 1] = ad === 'alt' ? h.zemin(x, z) - (h.gecit(x, z)?.d ?? 0) + YOL : ad === 'tavan' ? h.zemin(x, z) - 1 : yer(h, x, z) + Y[ad]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(t.i, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mal[ad]); m.receiveShadow = true; m.castShadow = false; m.renderOrder = 1; m.userData.uzak = ad === 'asfalt' ? 1500 : ad === 'kaldirim' || ad === 'yaya' ? 1000 : 500; grup.add(m);
  }
  grup.add(kenarKur(h, bordurMat(dk, true)), gecitDuvari(h, dk));
  { const c = cizgiler(h); c.traverse(m => { if (m.isMesh) m.userData.uzak = 380; }); grup.add(c); }
  grup.add(raylar(h));
  for (const k of h.kopruler) grup.add(kopruKur(h, k, dk));
  const l = lambalar(h); lambaIsle(h, l); grup.add(lambaKur(l)); grup.userData.lamba = l.length;
  grup.add(dubalar(h));
  return grup;
}
// Galata Köprüsü'nün üstü: taş yerine yamalı, lekeli asfalt kaldırım ve beton ray yatağı. t köprü boyunca, o eksenden yana uzaklık (metre)
let kopru_ = null;
function kopruMaskesi(h) {
  if (!h.galata) return null; const k = h.galata.k, s = k.par[0], P = positionWorld.xz, x = P.x.sub(s.ax), z = P.y.sub(s.az), t = x.mul(s.dx).add(z.mul(s.dz)), o = z.mul(s.dx).sub(x.mul(s.dz));
  return { t, o, ic: step(30, t).mul(step(t, k.L - 30)).mul(step(o.abs(), k.w / 2 + 0.5)) };
}
// kaba asfalt: dökme yamalar, enine derzler, kir ve balıkçı ıslağı. ray: iki ray arasındaki lekeli beton
function kopruZemini(dk, ray) {
  const { t, o } = kopru_, F = dk.foto, P = positionWorld.xz, f = F[ray ? 'asfalt' : 'asfalt_eski'], D = P.div(ray ? 2.3 : 2.6), y = texture(f.yuzey, D), c = texture(f.renk, D).rgb.div(vec3(...f.ort)), n = (a, b, e) => texture(dk.asfalt.normal, vec2(t.div(a), o.div(b)).add(e)).b.sub(0.84).mul(6), gen = texture(F.asfalt_genis.renk, vec2(t, o).div(17)).r.div(F.asfalt_genis.ort[0]);
  const derz = (B, e) => smoothstep(e, e * 0.4, fract(t.div(B)).sub(0.5).abs().mul(-1).add(0.5).mul(B));
  if (ray) { const pl = floor(t.div(6)), ton = fract(pl.mul(0.618)).mul(0.22).add(0.88), yag = smoothstep(0.25, -0.35, n(9, 1.3, 0.2)).mul(0.35); return [c.mul(0.45).add(0.55).mul(vec3(0.235, 0.218, 0.19)).mul(ton).mul(gen.mul(0.6).add(0.4)).mul(yag.oneMinus()).mul(derz(6, 0.03).mul(0.75).oneMinus()), y]; }
  // yamalar: 7 m'lik gözlerde, yeri ve boyu göze göre değişen dikdörtgenler
  const goz = floor(t.div(7)), yan = step(0, o), h1 = fract(goz.mul(0.754).add(yan.mul(0.37))), h2 = fract(goz.mul(0.5698).add(yan.mul(0.61))), u = fract(t.div(7)).mul(7), a = o.abs(), u0 = h2.mul(2.4).add(0.5), u1 = u0.add(h1.mul(2.6).add(1.1)), a0 = h1.mul(2).add(15.2), a1 = a0.add(h2.mul(2).add(0.9)), var_ = step(h2, 0.42);
  const ic = step(u0, u).mul(step(u, u1)).mul(step(a0, a)).mul(step(a, a1)).mul(var_), uz = u.sub(u0).abs().min(u.sub(u1).abs()).min(a.sub(a0).abs()).min(a.sub(a1).abs()), cev = smoothstep(0.045, 0.02, uz).mul(step(u0.sub(0.05), u)).mul(step(u, u1.add(0.05))).mul(step(a0.sub(0.05), a)).mul(step(a, a1.add(0.05))).mul(var_);
  const islak = smoothstep(0.05, 0.6, n(5.3, 1.9, 0.4)).mul(smoothstep(17.6, 19.6, a)), kir = smoothstep(0.1, 0.7, n(13, 6, 0.7)).mul(0.22), tozlu = smoothstep(16.4, 14.6, a).mul(0.16);
  const r = c.mul(0.5).add(0.5).mul(vec3(0.1, 0.0955, 0.089)).mul(gen.mul(0.75).add(0.25)).mul(tozlu.add(1)).mul(mix(float(1), float(0.66), ic)).mul(cev.mul(0.6).oneMinus()).mul(kir.oneMinus()).mul(islak.mul(0.45).oneMinus()).mul(derz(12, 0.035).mul(0.7).oneMinus());
  return [r, y, islak];
}
function kopruyeUyarla(m, dk, ray) { // köprü üstünde malzemenin yerine geçer
  if (!kopru_) return m; const [r, y, islak = float(0)] = kopruZemini(dk, ray), k = kopru_.ic; m.colorNode = mix(m.colorNode, r, k); m.roughnessNode = mix(m.roughnessNode, y.b.mul(0.35).add(0.6).mul(islak.mul(0.6).oneMinus()).clamp(0.2, 1), k); m.normalNode = mix(m.normalNode, yatayNormal(y, ray ? 0.6 : 0.9, normalWorld), k).normalize(); m.emissiveNode = sokakIsigi(m.colorNode); return m;
}
// Kıyıdan taşan kenar suya düşmesin
const yer = (h, x, z) => { const y = h.yuzey(x, z); return y > -1 ? y : h.rihtim; };

function yolIzgarasi(h) {
  h.yolIz = new Map(); const HC = 20;
  h.yollar.forEach((y, yi) => { y.no = yi; let L = 0; for (let i = 2; i < y.p.length; i += 2) {
    const s = { y, yi, ax: y.p[i - 2], az: y.p[i - 1], bx: y.p[i], bz: y.p[i + 1], bas: L }, P = y.w / 2 + 3; s.l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1e-6; s.dx = (s.bx - s.ax) / s.l; s.dz = (s.bz - s.az) / s.l; L += s.l;
    for (let a = Math.floor((Math.min(s.ax, s.bx) - P) / HC); a <= Math.floor((Math.max(s.ax, s.bx) + P) / HC); a++) for (let b = Math.floor((Math.min(s.az, s.bz) - P) / HC); b <= Math.floor((Math.max(s.az, s.bz) + P) / HC); b++) { const k = a * 100003 + b; (h.yolIz.get(k) || h.yolIz.set(k, []).get(k)).push(s); }
  } y.L = L; });
  h.yolBul = (x, z, pay = 0, sinif = 6, haric = -1) => {
    let en = null, ed = Infinity; for (const s of h.yolIz.get(Math.floor(x / HC) * 100003 + Math.floor(z / HC)) || []) {
      if (s.y.s > sinif || s.yi === haric || s.y.alt) continue; const t = Math.max(0, Math.min(s.l, (x - s.ax) * s.dx + (z - s.az) * s.dz)), d = Math.hypot(x - s.ax - s.dx * t, z - s.az - s.dz * t) - s.y.w / 2;
      if (d < pay && d < ed) { ed = d; en = s; }
    } return en;
  };
  // Bu nokta, y yolunun devamı olmayan başka bir araç yolunun içinde mi (kavşak içi)
  h.baskaYolda = (x, z, y, dx, dz, pay = 0, sinif = 4) => {
    for (const s of h.yolIz.get(Math.floor(x / HC) * 100003 + Math.floor(z / HC)) || []) {
      if (s.yi === y.no || s.y.s > sinif || !!s.y.alt !== !!y.alt) continue;
      if (Math.abs(s.dx * dx + s.dz * dz) > 0.93 && (s.y.a === y.b || s.y.b === y.a || s.y.a === y.a || s.y.b === y.b)) continue;
      const t = (x - s.ax) * s.dx + (z - s.az) * s.dz; if (t < 0 || t > s.l) continue;
      if (Math.abs((x - s.ax) * -s.dz + (z - s.az) * s.dx) < s.y.w / 2 + pay) return s;
    } return null;
  };
  h.yolNokta = (y, L, yan = 0) => { // yol boyunca L metre, sağa yan metre
    let k = 2; const p = y.p; for (; k < p.length - 2; k += 2) { const l = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (L <= l) break; L -= l; }
    const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz) || 1e-6; return { x: p[k - 2] + dx / l * L - dz / l * yan, z: p[k - 1] + dz / l * L + dx / l * yan, dx: dx / l, dz: dz / l };
  };
}

// ---------------- Bordür yüzü ----------------
function kenarKur(h, mat) {
  const g = new THREE.Group(), kume = new Map();
  for (const l of h.halkalar(h.kenar)) { let L = 0; for (let i = 0, n = l.length; i < n; i += 2) {
    const ax = l[i] / 100, az = l[i + 1] / 100, bx = l[(i + 2) % n] / 100, bz = l[(i + 3) % n] / 100, u = Math.hypot(bx - ax, bz - az), par = Math.max(1, Math.ceil(u / 5)); if (u < 0.01) continue;
    const k = Math.floor(ax / PARCA) + ',' + Math.floor(az / PARCA), t = kume.get(k) || kume.set(k, { p: [], u: [], i: [], n: [] }).get(k), nx = -(bz - az) / u, nz = (bx - ax) / u, B = h.yolBul((ax + bx) / 2, (az + bz) / 2, 1.2, 5) ? 0 : 2; // 2: yola bakmayan yüz boyanmaz
    for (let q = 0; q <= par; q++) { const x = ax + (bx - ax) * q / par, z = az + (bz - az) * q / par, y = yer(h, x, z), o = t.p.length / 3; t.p.push(x, y - 0.03, z, x, y + KAL, z); t.u.push(L + u * q / par, B, L + u * q / par, B + 1); t.n.push(-nx, 0, -nz, -nx, 0, -nz); if (q) t.i.push(o - 2, o, o - 1, o - 1, o, o + 1); }
    L += u;
  } }
  for (const t of kume.values()) { const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2)); c.setIndex(t.i); const m = new THREE.Mesh(c, mat); m.receiveShadow = true; g.add(m); }
  return g;
}

// ---------------- Alt geçit duvarları ----------------
function gecitDuvari(h, dk) {
  const p = [], n = [], u = [], I = [], dort = (a, b, y0a, y0b, y1a, y1b, N, L) => { const o = p.length / 3, l = Math.hypot(b[0] - a[0], b[1] - a[1]); p.push(a[0], y0a, a[1], b[0], y0b, b[1], b[0], y1b, b[1], a[0], y1a, a[1]); for (let i = 0; i < 4; i++) n.push(...N); u.push(L, y0a, L + l, y0b, L + l, y1b, L, y1a); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const l of h.halkalar(h.altKenar)) { let L = 0; for (let i = 0; i < l.length; i += 2) {
    const A = [l[i] / 100, l[i + 1] / 100], B = [l[(i + 2) % l.length] / 100, l[(i + 3) % l.length] / 100], u_ = Math.hypot(B[0] - A[0], B[1] - A[1]); if (u_ < 0.02) continue;
    const N = Math.ceil(u_ / 3), nx = (B[1] - A[1]) / u_, nz = -(B[0] - A[0]) / u_;
    for (let q = 0; q < N; q++) {
      const a = [A[0] + (B[0] - A[0]) * q / N, A[1] + (B[1] - A[1]) * q / N], b = [A[0] + (B[0] - A[0]) * (q + 1) / N, A[1] + (B[1] - A[1]) * (q + 1) / N], ga = h.gecit(...a), gb = h.gecit(...b), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, gm = h.gecit(mx, mz) || h.gecit(mx - nx * 0.4, mz - nz * 0.4) || h.gecit(mx + nx * 0.4, mz + nz * 0.4) || ga || gb; if (!gm || gm.d < 0.3 || h.gecitIci(...a, ...b)) continue;
      { const ex = (B[0] - A[0]) / u_ * 0.07, ez = (B[1] - A[1]) / u_ * 0.07; a[0] -= ex; a[1] -= ez; b[0] += ex; b[1] += ez; } // parçalar bindirilir, aradan ışık sızmaz
      const ya = h.zemin(...a), yb = h.zemin(...b), T = gm.kapali ? -0.95 : 0.85, G = 0.28, a2 = [a[0] + nx * G, a[1] + nz * G], b2 = [b[0] + nx * G, b[1] + nz * G];
      dort(a, b, ya - (ga?.d ?? gm.d) - 0.05, yb - (gb?.d ?? gm.d) - 0.05, ya + T, yb + T, [-nx, 0, -nz], L);
      if (!gm.kapali) { dort(a2, b2, ya - 0.1, yb - 0.1, ya + T, yb + T, [nx, 0, nz], L); const o = p.length / 3; p.push(a[0], ya + T, a[1], b[0], yb + T, b[1], b2[0], yb + T, b2[1], a2[0], ya + T, a2[1]); for (let i = 0; i < 4; i++) n.push(0, 1, 0); u.push(L, 0, L + 3, 0, L + 3, 0.3, L, 0.3); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      L += u_ / N;
    }
  } }
  // yol ve tavan parçalarının ek yerlerini arkadan kapatan dolgu
  for (const k of h.koridor) {
    const L = Math.hypot(k[2] - k[0], k[3] - k[1]); if (L < 0.1) continue; const dx = (k[2] - k[0]) / L, dz = (k[3] - k[1]) / L, W = k[4], N = Math.ceil(L / 3);
    for (let q = 0; q < N; q++) {
      const kose = [q, q + 1].flatMap(j => [-1, 1].map(e => { const f = L * j / N; return [k[0] + dx * f - dz * W * e, k[1] + dz * f + dx * W * e, Math.min(Math.max(f, 0.05), L - 0.05), e]; }));
      const d = kose.map(c => h.gecit(k[0] + dx * c[2] - dz * W * 0.9 * c[3], k[1] + dz * c[2] + dx * W * 0.9 * c[3])?.d ?? -1); if (d.some(v => v < 0.3)) continue;
      for (const e of [0, 1]) { const s = e ? 1 : -1, A = kose[e], B = kose[e + 2], dis = c => h.gecit(c[0] - dz * 0.35 * s, c[1] + dx * 0.35 * s); if (dis(A) || dis(B) || dis([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2])) continue; const a = [A[0] - dz * 0.05 * s, A[1] + dx * 0.05 * s], b = [B[0] - dz * 0.05 * s, B[1] + dx * 0.05 * s], T = k[7] ? -0.95 : 0.8, uz = (c, y) => { const X = c[0] + dx * y, Z = c[1] + dz * y; if (!h.gecit(X, Z)) { c[0] = X; c[1] = Z; } }; if (!q) uz(a, -0.7); if (q === N - 1) uz(b, 0.7); const ya = h.zemin(...a), yb = h.zemin(...b); dort(a, b, ya - d[e] - 0.05, yb - d[e + 2] - 0.05, ya + T, yb + T, [dz * s, 0, -dx * s], 0.5); }
      for (const ust of k[7] ? [0, 1] : [0]) { const o = p.length / 3; kose.forEach((c, i) => { p.push(c[0], h.zemin(c[0], c[1]) - (ust ? 0.94 : d[i] + 0.04), c[1]); n.push(0, ust ? -1 : 1, 0); u.push(c[0], c[1]); }); I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    }
  }
  // tünel ağzının üstündeki alın
  const kap = h.koridor.filter(k => k[7]); for (const k of kap) for (const [x, z] of [[k[0], k[1]], [k[2], k[3]]]) {
    if (kap.some(o => o !== k && (Math.hypot(o[0] - x, o[1] - z) < 0.2 || Math.hypot(o[2] - x, o[3] - z) < 0.2))) continue;
    const L = Math.hypot(k[2] - k[0], k[3] - k[1]), dx = (k[2] - k[0]) / L, dz = (k[3] - k[1]) / L, W = k[4], y = h.zemin(x, z), a = [x - dz * W, z + dx * W], b = [x + dz * W, z - dx * W]; dort(a, b, y - 1.05, y - 1.05, y + 0.85, y + 0.85, [dx, 0, dz], 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I);
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), D = texture(dk.asfalt.renk, uv().div(4)).rgb, ek = step(0.012, fract(uv().x.div(3))); const c = D.mul(2.5).add(0.05).mul(vec3(1, 0.98, 0.94)).mul(ek.mul(0.4).add(0.6)); m.colorNode = c; m.roughnessNode = float(0.88); m.emissiveNode = sokakIsigi(c);
  const e = new THREE.Mesh(g, m); e.receiveShadow = e.castShadow = true; return e;
}

// ---------------- Yol çizgileri, geçitler, yamalar, rögarlar ----------------
const AT = 8, HU = {}; // işaret dokusu: 8x8 göz
function isaretDoku() {
  const S = 2048, G = S / AT, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rast(71); let no = 0;
  const goz = (ad, f, en = 1) => { if (no % AT + en > AT) no += AT - no % AT; const i = no % AT, j = Math.floor(no / AT); HU[ad] = [i / AT, 1 - (j + 1) / AT, en / AT, 1 / AT]; x.save(); x.beginPath(); x.rect(i * G, j * G, G * en, G); x.clip(); x.translate(i * G, j * G); f(G, G * en); x.restore(); no += en; };
  goz('boya', () => { x.fillStyle = '#d9d7cf'; x.fillRect(-9, -9, 999, 999); });
  goz('sari', () => { x.fillStyle = '#d8a11e'; x.fillRect(-9, -9, 999, 999); });
  const ok = (f) => () => { x.fillStyle = x.strokeStyle = '#d9d7cf'; x.lineWidth = 26; x.lineJoin = 'miter'; f(); };
  const uc = (X, Y, a, s = 46) => { x.save(); x.translate(X, Y); x.rotate(a); x.beginPath(); x.moveTo(0, -s * 1.25); x.lineTo(s, s * 0.6); x.lineTo(-s, s * 0.6); x.fill(); x.restore(); };
  goz('duz', ok(() => { x.fillRect(115, 80, 26, 172); uc(128, 60, 0); }));
  goz('sag', ok(() => { x.beginPath(); x.moveTo(110, 252); x.lineTo(110, 120); x.quadraticCurveTo(110, 80, 160, 80); x.stroke(); uc(186, 80, Math.PI / 2); }));
  goz('sol', ok(() => { x.beginPath(); x.moveTo(146, 252); x.lineTo(146, 120); x.quadraticCurveTo(146, 80, 96, 80); x.stroke(); uc(70, 80, -Math.PI / 2); }));
  const yama = (t, al) => g => { x.fillStyle = `rgba(${t},${t},${t + 2},${al})`; x.beginPath(); const k = 9; x.moveTo(k + r() * 6, k + r() * 6); x.lineTo(g - k - r() * 8, k + r() * 8); x.lineTo(g - k - r() * 6, g - k - r() * 8); x.lineTo(k + r() * 8, g - k - r() * 6); x.closePath(); x.fill(); x.strokeStyle = 'rgba(14,14,15,.85)'; x.lineWidth = 7; x.stroke(); for (let i = 0; i < 900; i++) { const v = r() < 0.5 ? 255 : 0; x.fillStyle = `rgba(${v},${v},${v},.10)`; x.fillRect(12 + r() * (g - 26), 12 + r() * (g - 26), 2, 2); } };
  goz('yama1', yama(38, 0.88)); goz('yama2', yama(52, 0.8)); goz('yama3', yama(30, 0.8));
  goz('rogar', g => { const m = g / 2; x.fillStyle = 'rgba(30,30,31,.8)'; x.beginPath(); x.arc(m, m, 122, 0, 7); x.fill(); x.fillStyle = '#4b4845'; x.beginPath(); x.arc(m, m, 104, 0, 7); x.fill(); x.strokeStyle = '#2a2826'; x.lineWidth = 6; x.beginPath(); x.arc(m, m, 88, 0, 7); x.stroke(); for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) if (i * i + j * j < 17) { x.fillStyle = '#625e59'; x.fillRect(m + i * 18 - 6, m + j * 18 - 6, 12, 12); } });
  goz('izgara', g => { x.fillStyle = '#3b3937'; x.fillRect(20, 50, g - 40, g - 100); x.fillStyle = '#0b0b0b'; for (let i = 0; i < 9; i++) x.fillRect(34 + i * 22, 64, 11, g - 128); });
  goz('telekom', g => { x.fillStyle = 'rgba(24,23,22,.9)'; x.fillRect(6, 40, g * 2 - 12, g - 80); for (const X of [16, g + 4]) { x.fillStyle = '#575451'; x.fillRect(X, 50, g - 20, g - 100); x.fillStyle = '#6b6762'; for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) { x.save(); x.translate(X + 18 + i * 25, 63 + j * 26); x.rotate((i + j) % 2 ? 0.785 : -0.785); x.fillRect(-9, -2.5, 18, 5); x.restore(); } x.fillStyle = '#1b1a19'; x.fillRect(X + 12, 122, 18, 9); x.fillRect(X + g - 50, 122, 18, 9); } }, 2);
  goz('su', g => { x.fillStyle = '#23211f'; x.fillRect(40, 40, g - 80, g - 80); x.fillStyle = '#5b5752'; x.fillRect(50, 50, g - 100, g - 100); x.strokeStyle = '#35322f'; x.lineWidth = 5; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(60, 66 + i * 21); x.lineTo(g - 60, 66 + i * 21); x.stroke(); } });
  goz('leke', g => { for (let i = 0; i < 26; i++) { const q = x.createRadialGradient(0, 0, 0, 0, 0, 40 + r() * 50); q.addColorStop(0, 'rgba(12,11,10,.22)'); q.addColorStop(1, 'rgba(12,11,10,0)'); x.save(); x.translate(g * 0.25 + r() * g * 0.5, g * 0.25 + r() * g * 0.5); x.fillStyle = q; x.beginPath(); x.arc(0, 0, 80, 0, 7); x.fill(); x.restore(); } });
  goz('iz', g => { for (const X of [70, 186]) { const q = x.createLinearGradient(X - 26, 0, X + 26, 0); q.addColorStop(0, 'rgba(10,10,10,0)'); q.addColorStop(0.5, 'rgba(10,10,10,.5)'); q.addColorStop(1, 'rgba(10,10,10,0)'); x.fillStyle = q; x.fillRect(X - 26, 0, 52, g); } });
  goz('zift', g => { x.strokeStyle = 'rgba(12,12,13,.85)'; x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); let Y = 128; x.moveTo(-5, Y); for (let i = 0; i <= 24; i++) { Y += (r() - 0.5) * 11; Y = Math.min(200, Math.max(56, Y)); x.lineTo(i * (g * 2 + 10) / 24, i === 24 ? 128 : Y); } x.stroke(); }, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

function cizgiler(h) {
  const doku = isaretDoku(), kume = new Map(), r = rast(303), grup = new THREE.Group();
  // Yola yapışan dörtgen: merkez, yön, en, boy. Araziye otursun diye 2,5 m'de bir bölünür.
  const yapis = (kat, ad, x, z, dx, dz, en, boy, alt = false, ters = false, yk = YOL) => {
    const k = kat + Math.floor(x / PARCA) + ',' + Math.floor(z / PARCA), t = kume.get(k) || kume.set(k, { kat, p: [], u: [], i: [] }).get(k), N = Math.max(1, Math.ceil(boy / 2.5)), Y = (X, Z) => (alt ? h.zemin(X, Z) - (h.gecit(X, Z)?.d ?? 0) : yer(h, X, Z)) + yk + (kat ? 0.018 : 0.012);
    const [u0, v0, uw, vh] = HU[ad], e = 0.004; let o = 0; if (ters) { dx = -dx; dz = -dz; }
    for (let i = 0; i <= N; i++) { const f = -boy / 2 + boy * i / N, X = x + dx * f, Z = z + dz * f, lx = X + dz * en / 2, lz = Z - dx * en / 2, rx = X - dz * en / 2, rz = Z + dx * en / 2; o = t.p.length / 3; t.p.push(lx, Y(lx, lz), lz, rx, Y(rx, rz), rz); const v = v0 + e + (vh - e * 2) * i / N; t.u.push(u0 + e, v, u0 + uw - e, v); const q = t.p, enY = Math.max(q[o * 3 + 1], q[o * 3 + 4]), azY = Math.min(q[o * 3 + 1], q[o * 3 + 4]); if (i && Math.max(enY, q[o * 3 - 5], q[o * 3 - 2]) - Math.min(azY, q[o * 3 - 5], q[o * 3 - 2]) < 1.1) t.i.push(o - 2, o - 1, o, o, o - 1, o + 1); }
  };
  for (const y of h.yollar) {
    if (y.s > 5 || y.L < 3) continue; const W = y.w / 2, asf = !y.tas, alt = !!y.alt || y.rampa;
    const yerde = (L, yan) => { const q = h.yolNokta(y, L, yan); return h.baskaYolda(q.x, q.z, y, q.dx, q.dz, 0.3) ? null : q; };
    // boyuna çizgiler
    if (asf && y.s < 3 && y.w > 4) {
      const cz = [], ser = (y.w - 0.6) / y.n;
      for (const e of [-1, 1]) cz.push([e * (W - 0.28), 1, 0.12]);
      for (let i = 1; i < y.n; i++) cz.push([-W + 0.3 + ser * i, !y.t && i * 2 === y.n ? 1 : 0, 0.12]); // ortadaki düz, şerit arası kesik
      for (const [yan, duz, en] of cz) { const B = duz ? 4 : 3, A = duz ? 4 : 9; for (let L = duz ? 2 : 3; L < y.L - B / 2 + 0.1; L += A) { const q = yerde(L, yan); if (q && r() > 0.02) yapis(1, 'boya', q.x, q.z, q.dx, q.dz, en, Math.min(B, duz ? 4.02 : 3), alt); } }
      if (y.L > 34 && y.db > 2 && y.n > 1) for (let i = 0; i < y.n / (y.t ? 1 : 2); i++) { const yan = y.t ? -W + 0.3 + ser * (i + 0.5) : W - 0.3 - ser * (i + 0.5), q = yerde(y.L - 20, yan); if (q) yapis(1, y.t && i === 0 && y.n > 2 ? 'sol' : y.t && i === y.n - 1 && y.n > 1 ? 'sag' : 'duz', q.x, q.z, q.dx, q.dz, 1.7, 3.6, alt); }
    }
    // yamalar, zift, rögar, lastik izi
    if (asf) for (let L = 4 + r() * 12; L < y.L - 3; L += 6 + r() * 17) {
      const s = r(), q = h.yolNokta(y, L, (r() - 0.5) * (y.w - 2)); if (h.gecit(q.x, q.z) && !alt) continue;
      if (s < 0.3) { const en = 0.9 + r() * 1.7; yapis(0, 'yama' + (1 + Math.floor(r() * 3)), q.x, q.z, q.dx, q.dz, Math.min(en, W), 1.2 + r() * 5, alt); }
      else if (s < 0.52) yapis(0, 'zift', q.x, q.z, r() < 0.6 ? q.dz : q.dx, r() < 0.6 ? -q.dx : q.dz, 0.9 + r() * 1.8, 2 + r() * 2.5, alt);
      else if (s < 0.68) yapis(0, 'rogar', q.x, q.z, q.dx, q.dz, 0.85, 0.85, alt);
      else if (s < 0.84) yapis(0, 'leke', q.x, q.z, q.dx, q.dz, 2 + r() * 2, 2.5 + r() * 3, alt);
    }
    if (asf && y.s < 3) for (let L = 14; L < y.L - 4; L += 22 + r() * 14) { const q = yerde(L, W - 0.62); if (q) yapis(0, 'izgara', q.x, q.z, -q.dz, q.dx, 0.55, 0.42, alt); }
    if (asf && y.s < 3 && y.db > 2 && y.L > 18) for (let i = 0; i < y.n; i++) { const q = yerde(y.L - 9 - r() * 3, -W + 0.3 + (y.w - 0.6) / y.n * (i + 0.5)); if (q) yapis(0, 'iz', q.x, q.z, q.dx, q.dz, 2.3, 5 + r() * 4, alt); }
  }
  // kaldırım ve yaya yolu kapakları: telefon menholü, su vanası, yağmur ızgarası
  for (const y of h.yollar) { if (y.s > 6 || y.alt || y.rampa || y.L < 12) continue; for (let L = 5 + r() * 18; L < y.L - 3; L += 11 + r() * 24) { const yan = r() < 0.5 ? -1 : 1, q = h.yolNokta(y, L, y.s < 6 ? (y.w / 2 + 0.95 + r() * 0.5) * yan : (r() - 0.5) * (y.w - 1.5)), kal = h.kaldirimda(q.x, q.z); if (y.s < 6 ? !kal : kal || !h.yayada(q.x, q.z)) continue; if (h.kopru(q.x, q.z) !== null || h.gecit(q.x, q.z)) continue; const u = r(), ad = u < 0.4 ? 'telekom' : u < 0.62 ? 'rogar' : 'su', b = ad === 'telekom' ? 0.72 : ad === 'su' ? 0.42 : 0.8; yapis(0, ad, q.x, q.z, q.dx, q.dz, ad === 'telekom' ? 1.44 : b, b, false, false, kal ? KAL : 0.035); } }
  // yaya geçitleri ve dur çizgileri
  const cizili = [];
  for (const [yi, L, isikli] of h.gecitler) {
    const y = h.yollar[yi], q = h.yolNokta(y, Math.min(Math.max(L, 0.3), y.L - 0.3)); if (y.s > 4 || y.alt || y.rampa && h.gecit(q.x, q.z)?.d > 0.2) continue;
    if (cizili.some(c => Math.hypot(c[0] - q.x, c[1] - q.z) < 3)) continue; cizili.push([q.x, q.z, q.dx, q.dz, y.w, yi, L]); const W = y.w / 2 - 0.35;
    for (let e = -W + 0.25; e <= W - 0.2; e += 1) yapis(1, 'boya', q.x - q.dz * e, q.z + q.dx * e, q.dx, q.dz, 0.5, 3.4);
    if (isikli || y.s < 3) for (const yon of y.t ? [1] : [1, -1]) { const X = q.x - q.dx * 3 * yon, Z = q.z - q.dz * 3 * yon, b = y.t ? 0 : W / 2 * yon, en = y.t ? W * 2 : W - 0.1; if (!h.baskaYolda(X, Z, y, q.dx, q.dz)) yapis(1, 'boya', X - q.dz * b, Z + q.dx * b, -q.dz, q.dx, 0.42, en); }
  }
  h.cizgiGecit = cizili;
  const mat = kat => { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - kat * 2, polygonOffsetUnits: -2 - kat * 4, side: THREE.DoubleSide }), d = texture(doku), P = positionWorld.xz; const as = texture(h.zd.asfalt.renk, P.div(6)).r, eski = texture(h.zd.asfalt.normal, P.div(23)).b; m.colorNode = kat ? d.rgb.mul(as.mul(1.5).add(0.55)) : d.rgb; m.opacityNode = kat ? d.a.mul(smoothstep(0.02, 0.075, as.mul(eski.mul(0.9).add(0.35)))).mul(0.9) : d.a; m.roughnessNode = float(kat ? 0.6 : 0.86); m.emissiveNode = sokakIsigi(m.colorNode); return m; }, mats = [mat(0), mat(1)];
  for (const t of kume.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(t.p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(t.i); const m = new THREE.Mesh(g, mats[t.kat]); m.receiveShadow = true; m.renderOrder = 1 + t.kat; grup.add(m); }
  return grup;
}

// ---------------- Raylar ----------------
function raylar(h) {
  const grup = new THREE.Group(), K = h.galata?.k, S = K?.par[0], bag = [], par = { bas: { p: [], n: [], i: [] }, yan: { p: [], n: [], i: [] } };
  // köprüde ray açıkta durur, sokakta zemine gömülüdür
  const acik = (x, z) => { if (!K || h.kopru(x, z) === null) return 0; const t = (x - S.ax) * S.dx + (z - S.az) * S.dz, u = Math.min(t, K.L - t); return Math.max(0, Math.min(1, (u - 32) / 5)); };
  for (const { p: t } of h.tramvay) for (const r of [-0.72, 0.72]) { let kal = 0; for (let i = 2; i < t.length; i += 2) {
    const ax = t[i - 2], az = t[i - 1], bx = t[i], bz = t[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, N = Math.ceil(L / 3), ic = -Math.sign(r); let once = null;
    const serit = (o, k, e0, y0, e1, y1, nx) => { const v = [[k[0] - dz * e0, k[1] + y0, k[2] + dx * e0], [k[0] - dz * e1, k[1] + y1, k[2] + dx * e1]]; const c = o.p.length / 3; for (const q of v) { o.p.push(...q); o.n.push(...(nx ? [-dz * nx, 0, dx * nx] : [0, 1, 0])); } return c; };
    for (let k = 0; k <= N; k++) {
      const X = ax + dx * L * k / N, Z = az + dz * L * k / N; if (h.gecit(X, Z)) { once = null; continue; }
      const a = acik(X, Z), q = [X, yer(h, X, Z) + YOL, Z], H = 0.022 + a * 0.075, c = [serit(par.bas, q, r - 0.034, H, r + 0.034, H), serit(par.yan, q, r + ic * 0.034, 0.02, r + ic * 0.085, 0.02), serit(par.yan, q, r - 0.034, 0, r - 0.034, H, -1), serit(par.yan, q, r + 0.034, 0, r + 0.034, H, 1)];
      if (once) c.forEach((v, j) => { const o = j ? par.yan : par.bas, w = once[j]; if (j === 1 && a > 0.5) return; o.i.push(w, w + 1, v, v, w + 1, v + 1); }); once = c;
    }
    for (; kal < L; kal += 0.65) { const X = ax + dx * kal, Z = az + dz * kal; if (acik(X, Z) > 0.6) bag.push([X - dz * r, yer(h, X, Z) + YOL, Z + dx * r, Math.atan2(dx, dz)]); } kal -= L;
  } }
  const kur = (o, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setIndex(o.i); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; grup.add(m); }, ofs = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  kur(par.yan, new THREE.MeshStandardNodeMaterial({ color: 0x2b211a, roughness: 0.85, metalness: 0.2, ...ofs })); kur(par.bas, new THREE.MeshStandardNodeMaterial({ color: 0xb4b3af, metalness: 0.9, roughness: 0.3, ...ofs }));
  if (bag.length) { const m = cokla(birlestir([new THREE.BoxGeometry(0.34, 0.035, 0.16).translate(0, 0.018, 0), new THREE.BoxGeometry(0.05, 0.06, 0.07).translate(0.075, 0.05, 0), new THREE.BoxGeometry(0.05, 0.06, 0.07).translate(-0.075, 0.05, 0)]), new THREE.MeshStandardNodeMaterial({ color: 0x3a2b20, roughness: 0.8, metalness: 0.3 }), bag); m.castShadow = false; m.userData.uzak = 160; grup.add(m); }
  return grup;
}

// ---------------- Malzemeler ----------------
function yolMat(h, dk, tas, alt = false) {
  const m = new THREE.MeshStandardNodeMaterial(), P = positionWorld.xz, F = dk.foto, leke = (x, y) => texture(dk.asfalt.normal, vec2(P.x.div(x), P.y.div(y))).b.sub(0.84).mul(6);
  const Z = zeminHaritasi(h), ken = alt ? float(9) : texture(Z.kir, Z.uv).a.sub(0.5).mul(-8), oluk = smoothstep(0.75, 0.05, ken); // ken: bordürden içeri metre. Oluk: kenarda biriken toz ve is
  if (tas) { const t = tasDose(h, dk, true), renk = t.renk.mul(oluk.mul(0.3).oneMinus()); m.colorNode = renk; m.roughnessNode = t.pur; m.normalNode = tasNormal(t.n); m.emissiveNode = sokakIsigi(renk); return m; }
  const orn = (f, uv) => [texture(f.renk, uv).rgb.div(vec3(...f.ort)), texture(f.yuzey, uv)];
  // Aynı doku iki ayrı ölçü ve yönde karışır: tekrar göze batmaz. Üstüne 30 metrelik gerçek lekeler ve lastik izleri biner.
  const a = orn(F.asfalt, P.div(2.7)), b = orn(F.asfalt, vec2(P.x.mul(0.8).sub(P.y.mul(0.6)), P.x.mul(0.6).add(P.y.mul(0.8))).div(2.1)), k = smoothstep(-0.25, 0.25, leke(37, 41)), e = orn(F.asfalt_eski, P.yx.div(3)), ke = smoothstep(0.32, 0.5, leke(23, 19));
  const g = texture(F.asfalt_genis.renk, P.div(30)).rgb.div(vec3(...F.asfalt_genis.ort)), toz = smoothstep(-0.3, 0.6, leke(5.3, 7.1)), y = mix(mix(a[1], b[1], k), e[1], ke);
  const c = mix(mix(a[0], b[0], k), e[0].mul(0.8), ke).mul(g.r.mul(0.75).add(0.25)).mul(vec3(0.074, 0.073, 0.072)).mul(mix(vec3(1), mix(vec3(0.62, 0.6, 0.57), vec3(1.42, 1.34, 1.2), toz), oluk));
  const renk = c.mul(leke(83, 71).mul(0.22).add(1).clamp(0.7, 1.3));
  m.colorNode = renk; m.roughnessNode = y.b.mul(0.55).add(0.4).clamp(0.45, 1); m.normalNode = yatayNormal(y, 0.9, normalWorld); m.emissiveNode = sokakIsigi(renk); return m;
}
// Fotoğraftan taş döşeme: B dokunun gerçek boyu (metre)
function dosemeRengi(dk, ad, B, ton) {
  const f = dk.foto[ad], P = positionWorld.xz, g = dk.foto.asfalt_genis, ge = texture(g.renk, P.yx.div(26)).r.div(g.ort[0]), n = texture(dk.asfalt.normal, P.div(47)).b.sub(0.84).mul(6);
  const c = texture(f.renk, P.div(B)).rgb.div(vec3(...f.ort)); return [c.mul(vec3(...ton)).mul(ge.mul(0.55).add(0.45)).mul(n.mul(0.25).add(1).clamp(0.7, 1.3)), texture(f.yuzey, P.div(B))];
}
function kaldirimMat(h, dk) {
  const m = new THREE.MeshStandardNodeMaterial(), t = tasDose(h, dk), renk = t.renk.mul(t.kir.b.mul(0.22).oneMinus());
  m.colorNode = renk; m.emissiveNode = sokakIsigi(renk); m.roughnessNode = t.pur; m.normalNode = tasNormal(t.n); return kopruyeUyarla(m, dk, false);
}
// Bordür: gri granit; ana kavşak çevresinde İstanbul'un sarı beyaz boyalı taşı
function bordurMat(dk, yuz) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), P = positionWorld.xz, d = texture(dk.asfalt.renk, P.div(2)).r, S = P.x.mul(0.83).add(P.y.mul(0.55)), ek = step(0.03, fract(S.div(0.8)));
  const boyali = step(P.sub(vec3(-20, 0, 0).xy).length(), 330).mul(step(0.86, texture(dk.asfalt.normal, floor(P.div(26)).mul(0.137)).b)).mul(kopru_ ? kopru_.ic.oneMinus() : 1), eski = smoothstep(0.03, 0.07, d);
  const gri = vec3(0.4, 0.39, 0.37).mul(d.mul(4).add(0.62)).mul(ek.mul(0.35).add(0.65)), sari = mix(vec3(0.62, 0.6, 0.55), vec3(0.72, 0.42, 0.03), step(0.5, fract(S.div(1.6))));
  const c = mix(gri, sari, boyali.mul(eski).mul(0.9)); m.colorNode = yuz ? mix(c, gri, step(1.5, uv().y)).mul(mix(float(0.6), float(1), fract(uv().y.mul(0.99)))) : c; m.emissiveNode = sokakIsigi(c); m.roughnessNode = float(0.8); return m;
}
// Ray yatağı: küp taş
function rayMat(dk) {
  const m = new THREE.MeshStandardNodeMaterial(), [renk, y] = dosemeRengi(dk, 'parke', 2.5, [0.15, 0.138, 0.122]);
  m.colorNode = renk; m.emissiveNode = sokakIsigi(renk); m.roughnessNode = y.b.mul(0.6).add(0.36); m.normalNode = yatayNormal(y, 1.3, normalWorld); return kopruyeUyarla(m, dk, true);
}

// ---------------- Köprü: tabla, ayaklar, korkuluk ----------------
function kopruKur(h, k, dk) {
  const gal = h.galata?.k === k, g = new THREE.Group(), P = [], I = [], ADIM = 4, H = gal ? 0.85 : 1.5, ay = [], kor = [], dir = [];
  const kesit = []; for (const s of k.par) for (let t = 0; t < s.l; t += ADIM) kesit.push([s.ax + s.dx * t, s.az + s.dz * t, s.dx, s.dz, s.bas + t]); { const s = k.par.at(-1); kesit.push([s.ax + s.dx * s.l, s.az + s.dz * s.l, s.dx, s.dz, k.L]); }
  kesit.forEach(([x, z, dx, dz, t], i) => {
    const y = h.kopruY(k, t), W = k.w / 2, sol = [x + dz * W, z - dx * W], sag = [x - dz * W, z + dx * W], o = P.length / 3;
    P.push(sol[0], y, sol[1], sag[0], y, sag[1], sag[0], y, sag[1], sag[0], y - H, sag[1], sag[0], y - H, sag[1], sol[0], y - H, sol[1], sol[0], y - H, sol[1], sol[0], y, sol[1]);
    if (i) for (let m = 0; m < 8; m += 2) I.push(o - 8 + m, o + m, o - 8 + m + 1, o - 8 + m + 1, o + m, o + m + 1);
    if (h.kiyiya(x, z) < -6) { if (i % 6 === 0) for (const e of gal ? [-0.13, 0.13] : [-0.34, 0, 0.34]) ay.push([x - dz * k.w * e, y, z + dx * k.w * e, Math.atan2(dx, dz)]); }
    if (h.kiyiya(x, z) < 3) for (const e of [-1, 1]) for (const f of [0, 0.5]) { const a = [x - dz * (W - 0.4) * e + dx * ADIM * f, h.kopruY(k, t + ADIM * f), z + dx * (W - 0.4) * e + dz * ADIM * f, Math.atan2(dx, dz)]; kor.push(a); if (!f) dir.push(a); }
  });
  k.korkuluk = kor;
  const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.setIndex(I); c.computeVertexNormals();
  const mt = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); const kr = gal ? kopruZemini(dk, false)[0] : texture(dk.kaldirim.renk, positionWorld.xz.div(3)).rgb; mt.colorNode = kr; mt.emissiveNode = sokakIsigi(kr); mt.roughnessNode = float(0.85);
  const tabla = new THREE.Mesh(c, mt); tabla.castShadow = tabla.receiveShadow = true; g.add(tabla);
  const beton = new THREE.MeshStandardNodeMaterial({ color: 0x8d8a83, roughness: 0.9 }), demir = new THREE.MeshStandardNodeMaterial({ color: 0x7f9fb2, roughness: 0.55, metalness: 0.1 }), babalar = new THREE.MeshStandardNodeMaterial({ color: 0x8f9c9f, roughness: 0.8 }); if (gal) g.add(galataKur(h, k, dk));
  g.add(cokla(new THREE.CylinderGeometry(1.1, 1.1, 9, 14).translate(0, -5.8, 0), beton, ay));
  if (gal) {
    // Fotoğraflardaki gibi: sekizgen geçmeli dökme kafes, kalın üst küpeşte, kubbe başlıklı kare babalar
    const cb = (y0, z0, y1, z1, e = 0.036) => { const L = Math.hypot(y1 - y0, z1 - z0); return new THREE.BoxGeometry(0.045, e, L).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2); }, kg = [new THREE.BoxGeometry(0.24, 0.1, 2.02).translate(0, 1.21, 1), new THREE.BoxGeometry(0.13, 0.08, 2.02).translate(0, 1.12, 1), new THREE.BoxGeometry(0.1, 0.09, 2.02).translate(0, 0.17, 1)], A0 = 0.215, YG = 0.4325, ZG = 0.5;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const z = (i + 0.5) * ZG, y = A0 + (j + 0.5) * YG, v = []; for (let q = 0; q < 8; q++) { const a = (q + 0.5) * Math.PI / 4; v.push([y + Math.sin(a) * 0.148, z + Math.cos(a) * 0.172]); } v.forEach((p, q) => { const n = v[(q + 1) % 8]; kg.push(cb(...p, ...n)); }); for (const [q, sy, sz] of [[0, 0, 1], [1, 1, 0], [2, 1, 0], [3, 0, -1], [4, 0, -1], [5, -1, 0], [6, -1, 0], [7, 0, 1]]) kg.push(cb(...v[q], sy ? y + sy * YG / 2 : v[q][0] + (v[q][0] > y ? 0.08 : -0.08), sz ? z + sz * ZG / 2 : v[q][1] + (v[q][1] > z ? 0.09 : -0.09))); }
    const Yk = 0.13; g.add(cokla(birlestir(kg), kirliBoya(0x8fbac8, 0.4), kor.map(([x, y, z, a]) => [x, y + Yk, z, a])));
    g.add(cokla(birlestir([new THREE.BoxGeometry(0.34, 1.32, 0.34).translate(0, 0.66, 0), new THREE.BoxGeometry(0.44, 0.24, 0.44).translate(0, 0.12, 0), new THREE.BoxGeometry(0.24, 0.72, 0.38).translate(0, 0.72, 0), new THREE.BoxGeometry(0.38, 0.72, 0.24).translate(0, 0.72, 0), new THREE.BoxGeometry(0.46, 0.08, 0.46).translate(0, 1.35, 0), new THREE.CylinderGeometry(0.17, 0.2, 0.06, 16).translate(0, 1.42, 0), new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1).translate(0, 1.44, 0), new THREE.CylinderGeometry(0.012, 0.03, 0.06, 6).translate(0, 1.65, 0)]), kirliBoya(0x93bcc9, 0.45), dir.map(([x, y, z, a]) => [x, y + Yk, z, a])));
    // tramvay yolunu ayıran alçak parmaklık
    const s = k.par[0], cit = [], P = (t, o) => [s.ax + s.dx * t - s.dz * o, s.az + s.dz * t + s.dx * o], ken = (t, e) => { for (let o = 2.6; o < 7; o += 0.05) if (h.yolBul(...P(t, o * e), 0, 5)) return o * e; return null; }; h.galata.cit = [];
    for (const e of [-1, 1]) { const kn = t => { const a = ken(t, e); return a === null ? null : a - e * (e < 0 ? 0.08 : 0.25); }; for (let t = 48; t + 2 < k.L - 48; t += 2) { const a = kn(t), b = kn(t + 2); if (a === null || b === null) continue; const p = P(t, a), q = P(t + 2, b); if (h.cizgiGecit?.some(c => Math.hypot(c[0] - p[0], c[1] - p[1]) < 9)) continue; const y = h.kopruY(k, t) + YOL; cit.push([p[0], y, p[1], Math.atan2(q[0] - p[0], q[1] - p[1])]); h.galata.cit.push([p[0], p[1], q[0], q[1], y + 1, y - 0.6]); } }
    const cg = [new THREE.BoxGeometry(0.06, 0.05, 2.02).translate(0, 0.98, 1), new THREE.BoxGeometry(0.035, 0.035, 2.02).translate(0, 0.82, 1), new THREE.BoxGeometry(0.035, 0.035, 2.02).translate(0, 0.16, 1), new THREE.BoxGeometry(0.08, 1.06, 0.08).translate(0, 0.53, 0), new THREE.SphereGeometry(0.055, 8, 6).translate(0, 1.09, 0)]; for (let i = 1; i < 16; i++) cg.push(new THREE.BoxGeometry(0.018, 0.66, 0.018).translate(0, 0.49, i / 8)); for (let i = 0; i < 8; i++) cg.push(new THREE.TorusGeometry(0.05, 0.009, 4, 8).rotateY(Math.PI / 2).translate(0, 0.9, i / 4 + 0.125));
    if (cit.length) g.add(cokla(birlestir(cg), new THREE.MeshStandardNodeMaterial({ color: 0x7fa9b8, roughness: 0.5, metalness: 0.2 }), cit));
  } else {
    const kg = [new THREE.BoxGeometry(0.11, 0.08, 2.02).translate(0, 1.13, 1), new THREE.BoxGeometry(0.06, 0.05, 2.02).translate(0, 0.98, 1), new THREE.BoxGeometry(0.06, 0.06, 2.02).translate(0, 0.14, 1), new THREE.BoxGeometry(0.1, 1.1, 0.1).translate(0, 0.55, 0)];
    for (let i = 0; i < 6; i++) for (const e of [1, -1]) kg.push(new THREE.BoxGeometry(0.03, 0.9, 0.035).rotateX(e * 0.38).translate(0, 0.56, (i + 0.5) / 6 * 2)); for (let i = 1; i < 6; i++) kg.push(new THREE.BoxGeometry(0.03, 0.8, 0.03).translate(0, 0.56, i / 6 * 2)); g.add(cokla(birlestir(kg), demir, kor));
  }
  if (!gal) g.add(cokla(birlestir([new THREE.BoxGeometry(0.34, 1.24, 0.34).translate(0, 0.62, 0), new THREE.BoxGeometry(0.44, 0.1, 0.44).translate(0, 1.27, 0), new THREE.CylinderGeometry(0.02, 0.2, 0.16, 4).rotateY(Math.PI / 4).translate(0, 1.4, 0)]), babalar, dir));
  return g;
}
export function cokla(geo, mat, l) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, l.length)), M = new THREE.Matrix4(); m.count = l.length; l.forEach(([x, y, z, a, s = 1], i) => { M.makeRotationY(a); if (s !== 1) M.scale(new THREE.Vector3(s, s, s)); M.setPosition(x, y, z); m.setMatrixAt(i, M); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

// ---------------- Kaldırım kenarındaki dubalar ----------------
function dubalar(h) {
  const g = new THREE.Group(), kume = new Map();
  for (const y of h.yollar) { if (y.s < 1 || y.s > 3 || y.no % 5 > 2 || y.L < 14) continue; for (const yan of [-1, 1]) for (let L = 4; L < y.L - 4; L += 2.1) { const q = h.yolNokta(y, L, (y.w / 2 + 0.38) * yan); if (!h.kaldirimda(q.x, q.z) || h.yolBul(q.x, q.z, 0.1, 5)) continue; const k = Math.floor(q.x / PARCA) + ',' + Math.floor(q.z / PARCA); (kume.get(k) || kume.set(k, []).get(k)).push([q.x, yer(h, q.x, q.z) + KAL, q.z, 0]); } }
  const geo = birlestir([new THREE.CylinderGeometry(0.055, 0.065, 0.62, 8).translate(0, 0.31, 0), new THREE.SphereGeometry(0.085, 8, 6).translate(0, 0.66, 0), new THREE.CylinderGeometry(0.1, 0.11, 0.06, 8).translate(0, 0.03, 0)]), mat = new THREE.MeshStandardNodeMaterial({ color: 0x25272a, roughness: 0.5, metalness: 0.5 });
  for (const l of kume.values()) g.add(cokla(geo, mat, l)); return g;
}

// ---------------- Sokak lambaları ----------------
function lambalar(h) {
  const l = [];
  for (const y of h.yollar) {
    if (!(y.s <= 3 || y.s === 6) || y.alt || y.ic || y.L < 8) continue; let sag = y.no % 2 ? 1 : -1; const buyuk = y.s < 3, ara = buyuk ? 28 : 24;
    for (let L = Math.min(ara / 2, y.L / 2); L < y.L; L += ara) { for (const S of [sag, -sag]) { const q = h.yolNokta(y, L, (y.w / 2 + 0.75) * S); if (h.yolBul(q.x, q.z, 0.35, 5) || h.gecit(q.x, q.z) || h.tramYakin?.(q.x, q.z) || (h.kiyiya(q.x, q.z) < 1.5 && h.kopru(q.x, q.z) === null) || l.some(o => Math.abs(o[0] - q.x) < 9 && Math.abs(o[2] - q.z) < 9)) continue; l.push([q.x, yer(h, q.x, q.z), q.z, Math.atan2(q.dz * S, -q.dx * S), buyuk ? 1.4 : 1]); break; } if (y.t && buyuk) sag = 1; else sag = -sag; }
  }
  return l;
}
function lambaKur(l) {
  const g = new THREE.Group(), kume = new Map();
  for (const q of l) { const k = Math.floor(q[0] / 300) + ',' + Math.floor(q[2] / 300); (kume.get(k) || kume.set(k, []).get(k)).push(q); }
  const direk = birlestir([new THREE.CylinderGeometry(0.05, 0.085, 5.4, 10).translate(0, 2.7, 0), new THREE.CylinderGeometry(0.12, 0.15, 0.7, 8).translate(0, 0.35, 0), new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 5.35, 0], [0, 5.85, 0.06], [0, 6.2, 0.4], [0, 6.27, 0.85], [0, 6.17, 1.3]].map(v => new THREE.Vector3(...v))), 14, 0.04, 7), new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.3, 0.22, 0.72).translate(0, 6.08, 1.5)]);
  const dm = new THREE.MeshStandardNodeMaterial({ color: 0x3c4144, roughness: 0.5, metalness: 0.6 });
  const cm = new THREE.MeshBasicNodeMaterial(); cm.colorNode = lamba.mul(gece.mul(14).add(0.25));
  const cam = new THREE.BoxGeometry(0.2, 0.03, 0.5).translate(0, 6.06, 1.5);
  for (const k of kume.values()) { const a = cokla(direk, dm, k), b = cokla(cam, cm, k); b.castShadow = false; g.add(a, b); }
  return g;
}
