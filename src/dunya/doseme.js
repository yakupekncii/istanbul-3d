// Yer döşemesi: hangi sokakta hangi taş var, taş ne yöne döşenmiş, nerede çim başlıyor.
// Taşlar doku değil, hesaptır: her taşın kendi numarası, tonu ve eğimi var; yukarıdan bakınca tekrar görünmez.
import * as THREE from 'three/webgpu';
import { texture, uniformArray, positionWorld, mat3, vec2, vec3, float, floor, fract, mix, smoothstep, step, sin, cos, asin, sqrt, abs, max, min, dFdx, dFdy, Fn, If, int, select, normalWorld, normalize, transformNormalToView } from 'three/tsl';
import { rast } from './dokular.js';

export const TAS = { GRANIT: 0, ANDEZIT: 1, KILIT: 2, KARE: 3, YELPAZE: 4, AVLU: 5, SIRA: 6 };
// en, boy, derz (metre), sıra kayması | düzensizlik, pah, eğim, ton oynaması | üç taş rengi (doğrusal) ve payları
const AYAR = [
  [[0.3, 0.2, 0.007, 0.5], [0.12, 0.012, 0.035, 0.3], [0.178, 0.143, 0.126, 0.45], [0.152, 0.148, 0.14, 0.82], [0.098, 0.096, 0.094, 1]],
  [[0.9, 0.45, 0.008, 0.37], [0.6, 0.01, 0.016, 0.3], [0.102, 0.103, 0.103, 0.5], [0.123, 0.12, 0.115, 0.85], [0.079, 0.081, 0.083, 1]],
  [[0.2, 0.1, 0.006, 0.5], [0, 0.009, 0.045, 0.34], [0.158, 0.107, 0.092, 0.5], [0.133, 0.129, 0.12, 0.93], [0.092, 0.088, 0.082, 1]],
  [[0.4, 0.4, 0.007, 0], [0, 0.01, 0.022, 0.26], [0.158, 0.152, 0.14, 0.6], [0.132, 0.128, 0.119, 0.9], [0.104, 0.1, 0.094, 1]],
  [[0.115, 0.1, 0.014, 0.41], [0.5, 0.022, 0.12, 0.5], [0.083, 0.081, 0.079, 0.55], [0.106, 0.101, 0.094, 0.88], [0.058, 0.058, 0.06, 1]],
  [[0.72, 0.5, 0.009, 0.43], [0.7, 0.012, 0.018, 0.26], [0.198, 0.187, 0.165, 0.55], [0.172, 0.163, 0.145, 0.88], [0.142, 0.136, 0.124, 1]],
  [[0.17, 0.11, 0.014, 0.5], [0.5, 0.022, 0.1, 0.5], [0.09, 0.087, 0.083, 0.55], [0.112, 0.106, 0.098, 0.88], [0.063, 0.063, 0.064, 1]],
];

// ---------------- Zemin haritası ----------------
const A = 2, KOS = Math.PI / 24; // 2 m'lik gözler, 7,5 derecelik yön basamakları
let hr = null;
export function zeminHaritasi(h) {
  if (hr) return hr; const W = Math.ceil((h.x1 - h.x0) / A), H = Math.ceil((h.z1 - h.z0) / A), n = W * H, r = rast(55);
  const cim = cimTemizle(h), duvar = new Float32Array(n).fill(99), dYon = new Float32Array(n).fill(-1), aci = new Uint8Array(n), tur = new Uint8Array(n).fill(255), yolTas = new Uint8Array(n), kenar = new Float32Array(n).fill(9), en = new Float32Array(n).fill(1e9);
  const goz = (x, z) => { const i = Math.floor((x - h.x0) / A), j = Math.floor((z - h.z0) / A); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }, yon = (dx, dz) => ((Math.atan2(dz, dx) % Math.PI + Math.PI) % Math.PI);
  // yapı duvarları: yönleri ve uzaklıkları
  const cami = new Uint8Array(n); for (const b of h.binalar) { const p = b.p; for (let i = 0; i < p.length; i += 2) { const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length], L = Math.hypot(bx - ax, bz - az), y = yon(bx - ax, bz - az); for (let t = 0; t <= L; t += 1) { const k = goz(ax + (bx - ax) * t / L, az + (bz - az) * t / L); if (k < 0) continue; duvar[k] = 0; if (L > 3) dYon[k] = y; if (b.t === 1) cami[k] = 1; } } }
  uzaklik(duvar, W, H);
  // sokaklar: kendi şeridine kendi yönünü verir
  const karma = s => rast([...s].reduce((t, c) => t * 31 + c.charCodeAt(0) | 0, 11))();
  h.yollar.forEach((y, no) => {
    if (y.alt || y.s > 6) return; const u = y.ad ? karma(y.ad) : rast(no + 900)(), T = y.s < 3 ? (u < 0.5 ? TAS.ANDEZIT : u < 0.72 ? TAS.GRANIT : TAS.KILIT) : y.s < 6 ? (u < 0.4 ? TAS.KILIT : u < 0.72 ? TAS.KARE : TAS.GRANIT) : u < 0.35 ? TAS.GRANIT : u < 0.55 ? TAS.SIRA : u < 0.78 ? TAS.KARE : TAS.ANDEZIT, P = y.s === 6 ? y.w / 2 + 1.5 : y.w / 2 + (y.s < 3 ? 4.6 : 3.2);
    for (let i = 2; i < y.p.length; i += 2) {
      const ax = y.p[i - 2], az = y.p[i - 1], bx = y.p[i], bz = y.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, q = Math.round(yon(dx, dz) / KOS) % 24;
      if (y.s === 6) { const k = goz((ax + bx) / 2, (az + bz) / 2); if (k < 0 || duvar[k] > 7.5) continue; } // meydandaki yaya yolu sokak değildir
      for (let z = Math.min(az, bz) - P; z <= Math.max(az, bz) + P; z += A) for (let x = Math.min(ax, bx) - P; x <= Math.max(ax, bx) + P; x += A) {
        const k = goz(x, z); if (k < 0) continue; const X = h.x0 + (k % W + 0.5) * A, Z = h.z0 + (Math.floor(k / W) + 0.5) * A, t = Math.max(0, Math.min(L, (X - ax) * dx + (Z - az) * dz)), d = Math.hypot(X - ax - dx * t, Z - az - dz * t) - y.w / 2;
        if (d > P - y.w / 2 + 1.5) continue; if (y.s < 6 && Math.abs(d) < Math.abs(kenar[k]) + 0 || y.s < 6 && d < 0 && d < kenar[k]) kenar[k] = kenar[k] < 0 ? Math.min(kenar[k], d) : d;
        if (d + (y.s === 6 ? 1 : 0) < en[k]) { en[k] = d + (y.s === 6 ? 1 : 0); aci[k] = q; tur[k] = T; yolTas[k] = u < 0.62 ? TAS.YELPAZE : TAS.SIRA; }
      }
    }
  });
  // geri kalan açıklıklar (meydan, avlu): her parça tek yön, çevresindeki yapılara göre
  const yig = new Int32Array(n), gez = new Uint8Array(n); for (let s = 0; s < n; s++) {
    if (gez[s] || tur[s] !== 255 || duvar[s] === 0) continue; let b = 0, e = 0, cm = 0, dv = 0; const his = new Float32Array(12); yig[e++] = s; gez[s] = 1;
    while (b < e) { const k = yig[b++], i = k % W; for (const o of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) { if (o < 0 || o >= n || gez[o]) continue; if (duvar[o] === 0) { if (dYon[o] >= 0) his[Math.round(dYon[o] / KOS) % 12]++; dv++; cm += cami[o]; continue; } if (tur[o] !== 255) { his[aci[o] % 12] += 0.6; continue; } gez[o] = 1; yig[e++] = o; } }
    let q = 0; for (let i = 1; i < 12; i++) if (his[i] + (his[(i + 1) % 12] + his[(i + 11) % 12]) * 0.4 > his[q] + (his[(q + 1) % 12] + his[(q + 11) % 12]) * 0.4) q = i;
    const z = h.z0 + Math.floor(s / W) * A, u = r(), T = cm > dv * 0.55 && e < 3000 ? TAS.AVLU : e > 500 ? (z < 0 ? TAS.GRANIT : TAS.ANDEZIT) : u < 0.45 ? TAS.KARE : u < 0.75 ? TAS.KILIT : TAS.GRANIT; for (let i = 0; i < e; i++) { tur[yig[i]] = T; aci[yig[i]] = q; yolTas[yig[i]] = TAS.YELPAZE; }
  }
  for (let k = 0; k < n; k++) if (tur[k] === 255) tur[k] = TAS.KARE;
  // kır: çim sınırına uzaklık (+ içeride) | duvar dibi | ağaç dibi | yol kenarına uzaklık
  const c = new Float32Array(n), d = new Float32Array(n), HH = h.kiyi, yes = (i, j) => cim[Math.min(HH.h - 1, Math.max(0, j)) * HH.w + Math.min(HH.w - 1, Math.max(0, i))];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i + 0.5) * A / HH.a, v = (j + 0.5) * A / HH.a, a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, q = (yes(a, b) * (1 - s) + yes(a + 1, b) * s) * (1 - t) + (yes(a, b + 1) * (1 - s) + yes(a + 1, b + 1) * s) * t; c[j * W + i] = q >= 0.5 ? 99 : 0; d[j * W + i] = q >= 0.5 ? 0 : 99; }
  uzaklik(c, W, H); uzaklik(d, W, H); let f = new Float32Array(n); for (let k = 0; k < n; k++) f[k] = Math.max(-6, Math.min(6, c[k] ? c[k] - 1 : 1 - d[k]));
  for (let g = 0; g < 2; g++) { const o = f; f = new Float32Array(n); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (const [a, b, w] of [[0, 0, 4], [1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1]]) s += o[Math.min(H - 1, Math.max(0, j + b)) * W + Math.min(W - 1, Math.max(0, i + a))] * w; f[j * W + i] = s / 16; } }
  const V = new Uint8Array(n * 4), D = new Uint8Array(n * 4); for (let k = 0; k < n; k++) { V[k * 4] = Math.max(0, Math.min(255, (f[k] / 8 + 0.5) * 255)); V[k * 4 + 1] = 255 * Math.max(0, 1 - duvar[k] / 5); V[k * 4 + 3] = Math.max(0, Math.min(255, (kenar[k] / 8 + 0.5) * 255)); D[k * 4] = aci[k]; D[k * 4 + 1] = tur[k]; D[k * 4 + 2] = yolTas[k]; D[k * 4 + 3] = 255; }
  const kir = new THREE.DataTexture(V, W, H), tasD = new THREE.DataTexture(D, W, H); kir.magFilter = kir.minFilter = THREE.LinearFilter; tasD.magFilter = tasD.minFilter = THREE.NearestFilter; kir.needsUpdate = tasD.needsUpdate = true;
  // ağaçlar dikilince dipleri toprak ve dökülmüş yaprak olur
  h.agacSerildi = l => { for (const [x, z, R] of l) { const G = Math.min(3.4, 1 + R * 0.42); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const k = goz(x + i * A, z + j * A); if (k < 0) continue; const X = h.x0 + (k % W + 0.5) * A, Z = h.z0 + (Math.floor(k / W) + 0.5) * A, v = 255 * Math.max(0, 1 - Math.hypot(X - x, Z - z) / G / 1.25); V[k * 4 + 2] = Math.min(255, V[k * 4 + 2] + v); } } kir.needsUpdate = true; };
  return hr = { kir, tasD, uv: positionWorld.xz.sub(vec2(h.x0, h.z0)).div(vec2(W * A, H * A)) };
}
function uzaklik(d, W, H) { // iki geçişli uzaklık (metre)
  const K = A * 1.414; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i; let v = d[o]; if (i) v = Math.min(v, d[o - 1] + A); if (j) { v = Math.min(v, d[o - W] + A); if (i) v = Math.min(v, d[o - W - 1] + K); if (i < W - 1) v = Math.min(v, d[o - W + 1] + K); } d[o] = v; }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const o = j * W + i; let v = d[o]; if (i < W - 1) v = Math.min(v, d[o + 1] + A); if (j < H - 1) { v = Math.min(v, d[o + W] + A); if (i < W - 1) v = Math.min(v, d[o + W + 1] + K); if (i) v = Math.min(v, d[o + W - 1] + K); } d[o] = v; }
}
// Haritadaki birkaç metrelik çiçeklikler taşın üstünde yeşil bir leke gibi duruyordu: 10 gözden (160 m²) küçük çim parçası çizilmez, ağaç da dikilmez
function cimTemizle(h) {
  const { w, h: b } = h.kiyi, Y = h.yes, o = new Uint8Array(w * b), g = new Uint8Array(w * b); for (let s = 0; s < w * b; s++) { if (g[s] || Y[s] < 100) continue; const l = [s]; g[s] = 1; for (let q = 0; q < l.length; q++) { const k = l[q], i = k % w; for (const c of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (c >= 0 && c < w * b && !g[c] && Y[c] >= 100) { g[c] = 1; l.push(c); } } if (l.length >= 10) for (const k of l) o[k] = 1; else for (const k of l) Y[k] = 0; } return o;
}

// ---------------- Taş hesabı ----------------
const kar2 = p => { const q = fract(vec3(p.x, p.y, p.x).mul(vec3(0.1031, 0.103, 0.0973))).toVar(); q.addAssign(q.dot(q.yzx.add(33.33))); return fract(vec3(q.x.add(q.y).mul(q.z), q.x.add(q.z).mul(q.y), q.y.add(q.z).mul(q.x))); };
const derzPay = (d, w, f) => w.mul(0.5).sub(d).div(f.max(1e-4)).add(0.5).clamp().mul(min(1, w.div(f.max(1e-4)).mul(1.2)));
let ayar = null;
// yol: 1 ise araç yolunun taşı (yelpaze ya da sıra parke). Döner: renk, dünya yatayında normal sapması, pürüz
export const tasDose = (h, dk, yol = false) => {
  const Z = zeminHaritasi(h); ayar ||= [0, 1, 2, 3, 4].map(i => uniformArray(AYAR.map(a => new THREE.Vector4(...a[i])), 'vec4'));
  const F = dk.foto, P = positionWorld.xz, D = texture(Z.tasD, Z.uv), K = texture(Z.kir, Z.uv), g = texture(F.asfalt.renk, P.div(1.35)).rgb.div(vec3(...F.asfalt.ort)), y = texture(F.asfalt.yuzey, P.div(1.35)), ge = texture(F.asfalt_genis.renk, P.yx.div(23)).r.div(F.asfalt_genis.ort[0]), le = texture(dk.asfalt.normal, P.div(vec2(41, 37))).b.sub(0.84).mul(6), le2 = texture(dk.asfalt.normal, P.yx.div(vec2(9.3, 11.1))).b.sub(0.84).mul(6);
  const son = Fn(() => {
    const T = int(D[yol ? 'b' : 'g'].mul(255).add(0.5)).toVar(), a0 = ayar[0].element(T).toVar(), a1 = ayar[1].element(T).toVar(), w = D.r.mul(255).add(0.5).floor().mul(KOS), c = cos(w).toVar(), s = sin(w).toVar();
    const X = dFdx(P).toVar(), Y = dFdy(P).toVar(), don = v => vec2(v.x.mul(c).add(v.y.mul(s)), v.y.mul(c).sub(v.x.mul(s))), p = don(P).toVar(), fx = abs(don(X)).add(abs(don(Y))).max(1e-4).toVar(), ek = float(0).toVar(), dn = vec2(1, 0).toVar();
    If(T.equal(TAS.KILIT), () => { const uc = v => abs(fract(v).sub(0.5)).mul(4).sub(1), a = p.toVar(); p.x.addAssign(uc(a.y.div(0.1)).mul(0.012)); p.y.addAssign(uc(a.x.div(0.1)).mul(0.012)); })
      .ElseIf(T.equal(TAS.YELPAZE), () => { const E = 1.25, R = 0.8, k = floor(p.x.div(E)), l = p.x.sub(k.add(0.5).mul(E)); ek.assign(k); const a = asin(l.div(R)); p.assign(vec2(a.mul(R).add(E), p.y.sub(sqrt(float(R * R).sub(l.mul(l)))))); dn.assign(vec2(cos(a), sin(a))); });
    const sira = floor(p.y.div(a0.y)).toVar(), hs = kar2(vec2(sira, ek.mul(7).add(3))).toVar(), uu = p.x.div(a0.x).add(fract(sira.mul(a0.w))).add(hs.x.mul(a1.x)).toVar(), kol = floor(uu).toVar(), fu = uu.sub(kol).mul(a0.x).toVar(), fv = p.y.sub(sira.mul(a0.y)).toVar();
    const kk = kar2(vec2(kol.add(ek.mul(131)), sira)).toVar(), k2 = kar2(vec2(sira.add(71), kol.add(ek.mul(131)))).toVar();
    const eU = min(fu, a0.x.sub(fu)), eV = min(fv, a0.y.sub(fv)), derz0 = a0.z.mul(hs.y.mul(0.7).add(0.65)).mul(k2.z.mul(0.7).add(0.65));
    const uz = smoothstep(0.35, 1.1, max(fx.x.div(a0.x), fx.y.div(a0.y))).toVar(), ort = a0.z.div(a0.x).add(a0.z.div(a0.y)), derz = mix(max(derzPay(eU, derz0, fx.x), derzPay(eV, derz0, fx.y)), ort, uz).toVar();
    // üç ton taş, her biri biraz farklı
    const r0 = ayar[2].element(T), r1 = ayar[3].element(T), r2 = ayar[4].element(T), tas = select(kk.x.lessThan(r0.w), r0.rgb, select(kk.x.lessThan(r1.w), r1.rgb, r2.rgb)).mul(kk.y.sub(0.5).mul(a1.w).mul(2).add(1)), ortR = r0.rgb.mul(r0.w).add(r1.rgb.mul(r1.w.sub(r0.w))).add(r2.rgb.mul(r1.w.oneMinus()));
    const renk = mix(tas, ortR, uz).toVar();
    // onarım: sökülüp yeniden döşenmiş yerler (başka parti taş) ve asfaltla kapatılmış kazı izleri
    const yk = floor(vec2(kol.div(floor(float(5.5).div(a0.x))), sira.div(floor(float(6.5).div(a0.y))))), ym = kar2(yk.add(17)).toVar(), y2 = kar2(yk.add(311)).toVar(), yi = vec2(kol, sira).sub(yk.mul(floor(vec2(5.5, 6.5).div(a0.xy)))).mul(a0.xy).toVar(), kutu = (a, b) => step(a.x, yi.x).mul(step(yi.x, b.x)).mul(step(a.y, yi.y)).mul(step(yi.y, b.y));
    const yama = kutu(y2.xy.mul(2), y2.yz.mul(2.6).add(2.2)).mul(step(ym.x, 0.26)).mul(T.equal(TAS.YELPAZE).select(float(0), float(1))).toVar(); renk.mulAssign(mix(vec3(1), mix(vec3(0.74, 0.76, 0.79), vec3(1.22, 1.17, 1.1), step(0.5, ym.y)), yama));
    const kazi = kutu(vec2(y2.x.mul(3), y2.y.mul(1.5)), vec2(y2.x.mul(3).add(0.75), y2.y.mul(1.5).add(2.4).add(y2.z.mul(2)))).mul(step(0.945, ym.z)).mul(T.equal(TAS.YELPAZE).select(float(0), float(1))).toVar();
    // tane, kir, duvar dibi, derzde toprak ve yosun
    const tane = g.r.sub(1).mul(0.42).add(1), lek = ge.mul(0.42).add(0.58).mul(le.mul(0.2).add(1).clamp(0.72, 1.2)), pis = smoothstep(0.1, 0.75, le2).mul(0.24).add(smoothstep(0.25, 1, K.g).mul(0.3)).add(smoothstep(0.56, 0.48, K.a).mul(yol ? 0 : 0.16)), yos = smoothstep(-0.1, 0.6, le2.add(K.g.mul(0.7)).sub(0.25));
    const dRenk = mix(vec3(0.052, 0.046, 0.038), vec3(0.055, 0.066, 0.026), yos.mul(select(T.equal(TAS.KILIT).or(T.greaterThanEqual(TAS.YELPAZE)), float(0.8), float(0.25))));
    renk.assign(mix(renk.mul(tane), dRenk, derz.mul(0.88))); renk.assign(mix(renk, vec3(0.062, 0.061, 0.06).mul(tane), kazi));
    // ezilmiş sakız ve yağ damlaları: yalnız yakında
    const sk = P.mul(1.9), si = floor(sk), sh = kar2(si.add(500)), sd = sk.sub(si).sub(sh.xy.mul(0.7).add(0.15)).length(), sakiz = smoothstep(0.052, 0.036, sd.div(sh.z.mul(0.8).add(0.5))).mul(step(sh.z, 0.42)).mul(smoothstep(0.05, 0.015, max(fx.x, fx.y))).mul(yol ? 0 : 0.42);
    renk.mulAssign(lek.mul(pis.oneMinus()).mul(sakiz.oneMinus()));
    // pah ve taşın kendi eğimi
    const yakn = smoothstep(0.9, 0.2, max(fx.x, fx.y).div(a1.y.mul(1.6))), pah = d => smoothstep(a1.y.mul(1.6), a1.y.mul(0.2), d), nu = pah(eU).mul(step(a0.x.mul(0.5), fu).mul(2).sub(1)), nv = pah(eV).mul(step(a0.y.mul(0.5), fv).mul(2).sub(1)), N0 = vec2(nu, nv).mul(yakn).mul(0.55).add(k2.xy.sub(0.5).mul(a1.z).mul(2).mul(uz.oneMinus())).mul(kazi.oneMinus()), N1 = vec2(N0.x.mul(dn.x).sub(N0.y.mul(dn.y)), N0.x.mul(dn.y).add(N0.y.mul(dn.x))), nd = vec2(N1.x.mul(c).sub(N1.y.mul(s)), N1.x.mul(s).add(N1.y.mul(c))).add(y.xy.mul(2).sub(1).mul(0.42));
    const pur = float(0.74).sub(kk.z.mul(0.13).mul(uz.oneMinus())).add(derz.mul(0.2)).add(y.b.sub(0.8).mul(0.35)).sub(pis.mul(0.1));
    return mat3(renk, vec3(nd, pur), vec3(0));
  })().toVar();
  return { renk: son.element(0), n: son.element(1).xy, pur: son.element(1).z.clamp(0.3, 1), kir: K };
};
// Yatay sapmayı yüzeyin normaline uygula
export const tasNormal = n => transformNormalToView(normalize(normalWorld.add(vec3(n.x, 0, n.y))));
