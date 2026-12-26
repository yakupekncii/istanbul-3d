// Harita izlerinden bina üretir: vitrinli zemin kat, tekrar eden katlar, kiremit ya da düz çatı, kubbe, minare.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, normalWorld, positionWorld, cross, normalize, vec2, vec3, mix, hash, floor, step, transformNormalToView, abs, exp, varying, smoothstep, float, uniformArray, select, dot } from 'three/tsl';
import { DUVAR_ORT } from './foto.js';
import { K, rast } from './dokular.js';
import { gece, lamba } from './ortak.js';
import { Cephe, P, ADLAR } from './cephe.js';
import { cepheMalzemesi, TIP, TN, TABAN, FL, F, ORGU, IC } from './cephe-mat.js';
import { adlariDagit } from './isimler.js';
import { ozelBina } from './ozel.js';
import { simgeBina, meydanKur } from './simge.js';

const PARCA = 250, YZ = 4;
const f = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const TENTE = ['#7d1f1c', '#1f3b57', '#d8cfb8', '#2f4a38', '#b5622b', '#8c8f92', '#c9a227'].map(f);
const BEYAZ = [1, 1, 1];
const kremAyar = ([r, g, b]) => [r, r > b ? Math.min(g, b + (r - b) * 0.6) : g, b]; // krem sıva gölgede yeşile çalmasın

export class Torba {
  constructor() { this.p = []; this.n = []; this.u = []; this.r = []; this.b = []; this.i = []; }
  nokta(x, y, z, nx, ny, nz, u, v, renk, k, tohum, yer) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.r.push(...renk); this.b.push(k, tohum, yer); return this.p.length / 3 - 1; }
  geo() { const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('renk', this.r, 3); F('bilgi', this.b, 3); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

export function binaMalzemesi(dk) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const b = attribute('bilgi', 'vec3'), kat = b.x.add(0.5).floor().toInt(), tohum = b.y;
  const renk = texture(dk.renk, uv()).depth(kat), nor = texture(dk.normal, uv()).depth(kat), mas = texture(dk.maske, uv()).depth(kat);
  // Fotoğraf dokusu: [katman, kaç metre, 1 = çizimin yerine geçer, derinlik]
  const F = Array.from({ length: 15 }, () => new THREE.Vector4(0, 4, 0, 0.8)), RY = Array.from({ length: 15 }, () => new THREE.Vector3(1, 1, 1));
  const koy = (k, kt, boy, yer, guc, c) => { F[k].set(kt, boy, yer, guc); if (c) RY[k].set(...c); };
  koy(K.TUGLA, 1, 2.5, 1, 1, [0.27, 0.115, 0.075]); koy(K.KESME, 2, 2.6, 1, 0.9, [0.5, 0.45, 0.36]); koy(K.KEMER, 2, 2.6, 1, 0.9, [0.48, 0.43, 0.34]); koy(K.KIREMIT, 4, 2.5, 1, 1, [0.205, 0.092, 0.058]); koy(K.DUZCATI, 5, 4, 0, 0.6); koy(K.AHSAP, 0, 4, 0, 0.2); koy(K.CAM, 0, 4, 0, 0);
  const fo = uniformArray(F).element(kat), ry = uniformArray(RY).element(kat), fu = select(kat.equal(K.KIREMIT).or(kat.equal(K.DUZCATI)), uv().mul(4), vec2(uv().x.mul(12), positionWorld.y)).div(fo.y), fk = fo.x.add(0.5).floor().toInt();
  // Parlaklık farkı tam, renk farkı kısmen alınır: turuncu tuğlada mavi pay çok küçük olduğundan bölme moraltır
  const fh = texture(dk.foto.renk, fu).depth(fk).rgb, ISIK = vec3(0.2126, 0.7152, 0.0722), fr = mix(vec3(dot(fh, ISIK).div(uniformArray(DUVAR_ORT.map(c => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722)).element(fk))), fh.div(uniformArray(DUVAR_ORT.map(c => new THREE.Vector3(...c))).element(fk)), select(kat.equal(K.TUGLA).or(kat.equal(K.KIREMIT)), 0.12, 0.7)).min(vec3(2.6)), fy = texture(dk.foto.yuzey, fu).depth(fk), fw = smoothstep(0.15, 0.4, mas.b);
  const boya = attribute('renk', 'vec3'), cizim = renk.rgb.mul(mix(vec3(1), boya, mas.b)), yerine = ry.mul(mix(vec3(1), boya, 0.45));
  const taban = mix(cizim, mix(cizim, yerine, fo.z).mul(mix(vec3(1), fr, fo.w.min(1))), fw);
  const N = normalWorld, dik = step(0.99, abs(N.y));
  const T = normalize(mix(cross(vec3(0, 1, 0), N).add(vec3(1e-5, 0, 0)), vec3(1, 0, 0), dik)), B = cross(N, T);
  const n = mix(nor.xy.mul(2).sub(1).mul(1.15), nor.xy.mul(2).sub(1).mul(float(1).sub(fo.z)).add(fy.xy.mul(2).sub(1).mul(fo.w).mul(1.3)), fw);
  m.normalNode = transformNormalToView(normalize(N.add(T.mul(n.x)).add(B.mul(n.y))));
  // Zemine yakın duvarlar biraz kirli
  const Q = positionWorld, boyuna = vec2(Q.x.add(Q.z).div(9), Q.y.div(26)), leke = texture(dk.leke, boyuna).b.mul(0.55).add(texture(dk.leke, vec2(Q.x.sub(Q.z).div(31), Q.y.div(19))).b.mul(0.55));
  m.colorNode = taban.mul(mix(float(0.62), float(1), smoothstep(0, 2.2, b.z))).mul(leke.mul(1.15).add(0.12).clamp(0.55, 1.12));
  m.roughnessNode = mix(mas.g, fy.b.mul(0.5).add(0.48), fw);
  m.metalnessNode = float(0);
  // Pencere ışıkları: her pencere kendi kararını verir
  const hucre = floor(uv().mul(vec2(4, 3))), rs = hash(hucre.x.mul(17.13).add(hucre.y.mul(131.7)).add(tohum.mul(977)));
  const dukkan = step(6.5, b.x).mul(step(b.x, 11.5));
  const yanik = mix(step(0.62, rs), step(0.3, rs), dukkan), ton = hash(rs.mul(5131));
  const isik = mix(vec3(1, 0.5, 0.18), vec3(1, 0.76, 0.48), ton.mul(ton)).mul(ton.mul(0.7).add(0.45));
  const ic = renk.rgb.mul(1.6).add(0.12);
  const sokak = lamba.mul(exp(b.z.negate().div(4.2))).mul(0.3).mul(float(1).sub(dik));
  m.emissiveNode = isik.mul(mas.r).mul(yanik).mul(ic).mul(mix(float(1.7), float(1.35), dukkan)).mul(gece).add(taban.mul(sokak).mul(gece));
  return m;
}

export function binalariKur(h, dk) {
  const parcalar = new Map(), yuzler = new Map(), r = rast(42), grup = new THREE.Group();
  const cephe = grup.userData.cephe = new Cephe(), iz = binaIzi(h), adlar = adlariDagit(h, iz); grup.userData.carsiAd = adlar.carsi;
  for (const b of h.binalar) {
    if (b.t === 4) { if (h.kiyiya(b.p[0], b.p[1]) < 6) continue; if (b.h < 30) b.t = 5; } // metro köprüsünün ayağı henüz yok; surlardaki küçük kuleler düz taş
    if (/Hünkar Kasrı/.test(b.ad)) { b.t = 2; b.h = 9; } const oz = ozelBina(h, b) || simgeBina(h, b, dk); if (oz) { grup.add(oz); continue; }
    const k = Math.floor(b.p[0] / PARCA) + ',' + Math.floor(b.p[1] / PARCA);
    let t = parcalar.get(k); if (!t) parcalar.set(k, t = new Torba());
    if (b.t === 1 || b.t >= 4) { bina(t, h, b, r, cephe, iz, adlar.son.get(b.no)); continue; }
    let y = yuzler.get(k); if (!y) yuzler.set(k, y = new Yuz());
    sokakBina(t, y, h, b, r, cephe, iz, adlar.son.get(b.no));
  }
  grup.add(meydanKur(h, dk)); const mat = grup.userData.mat = binaMalzemesi(dk);
  const cm = cepheMalzemesi(dk); for (const y of yuzler.values()) { const m = new THREE.Mesh(y.geo(), cm); m.castShadow = m.receiveShadow = true; grup.add(m); }
  for (const t of parcalar.values()) { if (!t.p.length) continue; const m = new THREE.Mesh(t.geo(), mat); m.castShadow = m.receiveShadow = true; grup.add(m); }
  grup.userData.bitir = () => grup.add(cephe.kur(dk)); h.binalarda = (x, z) => iz(x, z, -1);
  return grup;
}

// "Bu nokta başka bir binanın içinde mi" (bitişik duvarda pencere olmaz)
function binaIzi(h) {
  const m = new Map(), H = 24;
  h.binalar.forEach((b, no) => { let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < b.p.length; i += 2) { a = Math.min(a, b.p[i]); c = Math.max(c, b.p[i]); d = Math.min(d, b.p[i + 1]); e = Math.max(e, b.p[i + 1]); } b.no = no; for (let i = Math.floor(a / H); i <= c / H; i++) for (let j = Math.floor(d / H); j <= e / H; j++) { const k = i * 100003 + j; (m.get(k) || m.set(k, []).get(k)).push(b); } });
  const carsi = { no: -2 }; return (x, z, no) => { if (no !== -1 && h.carsida(x, z)) return carsi; for (const b of m.get(Math.floor(x / H) * 100003 + Math.floor(z / H)) || []) { if (b.no === no) continue; let c = false; const p = b.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; if (c) return b; } return null; };
}

// Kesme taş yapılar: cami, kule, sur parçası
function bina(t, h, b, r, cephe, iz, isim) {
  const q = []; for (let i = b.p.length - 2; i >= 0; i -= 2) q.push([b.p[i], b.p[i + 1]]); // dıştan bakınca soldan sağa
  const n = q.length; let alt = Infinity, ust = -Infinity;
  for (const p of q) { const y = h.zemin(p[0], p[1]); alt = Math.min(alt, y); ust = Math.max(ust, y); }
  let A = 0, mx = 0, mz = 0; for (let i = 0, j = n - 1; i < n; j = i++) { A += q[j][0] * q[i][1] - q[i][0] * q[j][1]; mx += q[i][0] / n; mz += q[i][1] / n; } A = Math.abs(A / 2);
  // Yokuşta: zemin kat üst kottan başlar, altı taş subasman olur
  const taban = alt + (ust - alt) * 0.6, tohum = Math.floor(r() * 1000), s = r();
  const stil = K.KESME, renk = [0.95, 0.93, 0.88];
  const H = b.t === 1 && A > 900 ? 11.5 : b.h, govde = b.t === 4 ? H - 11 : H, tepe = taban + govde;
  const duvar = (a, c, y0, y1, k, u0, u1, v0, v1) => {
    const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
    const o = t.nokta(a[0], y0, a[1], nx, 0, nz, u0, v0, renk, k, tohum, y0 - taban); t.nokta(c[0], y0, c[1], nx, 0, nz, u1, v0, renk, k, tohum, y0 - taban); t.nokta(c[0], y1, c[1], nx, 0, nz, u1, v1, renk, k, tohum, y1 - taban); t.nokta(a[0], y1, a[1], nx, 0, nz, u0, v1, renk, k, tohum, y1 - taban);
    t.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  let cevre = 0;
  for (let i = 0; i < n; i++) {
    const a = q[i], c = q[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) continue;
    const LV = isim?.levha?.i === i ? isim.levha : null;
    if (LV) { // binanın adı: girişin üstünde levha, kurumlarda çatıda harfler
      const X = (c[0] - a[0]) / L, Z = (c[1] - a[1]) / L, u = L / 2, k = Math.min(L * 0.85 / 4.8, LV.kurum || b.t === 1 ? 1.25 : 0.4 + Math.min(1, LV.ad.length / 22) * 0.55), aci = Math.atan2(-Z, X), yer = o => [a[0] + X * u - Z * o, a[1] + Z * u + X * o], [x, z] = yer(0.14);
      cephe.adli(b.t === 1 || b.t === 2 ? P.KITABE : P.LEVHA, x, taban + Math.min(govde - 0.4, 3.4), z, aci, k, LV.ad);
      if (LV.kurum && b.t !== 1 && L > 9 && govde > 7) { const n = Math.max(6, LV.ad.length), s = Math.min(1.5, L * 0.92 / 8, L * 0.92 / (n * 0.66)); const [hx, hz] = yer(0.45); cephe.adli(P.HARF, hx, tepe + 0.1, hz, aci, Math.max(0.55, s), LV.ad); }
    }
    const u = cevre / 12; duvar(a, c, alt - 0.5, tepe, stil, u, u + L / 12, (alt - 0.5 - taban) / 9.6, govde / 9.6); cevre += L;
  }
  // ---- çatı ----
  let icR = Infinity; for (let i = 0; i < n; i++) { const a = q[i], c = q[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; const tt = Math.max(0, Math.min(1, ((mx - a[0]) * (c[0] - a[0]) + (mz - a[1]) * (c[1] - a[1])) / (L * L))); icR = Math.min(icR, b.t === 1 ? Math.hypot(a[0] + (c[0] - a[0]) * tt - mx, a[1] + (c[1] - a[1]) * tt - mz) : Math.abs((c[0] - a[0]) * (a[1] - mz) - (c[1] - a[1]) * (a[0] - mx)) / L); }
  const disbukey = (() => { let g = 0; for (let i = 0; i < n; i++) { const a = q[i], c = q[(i + 1) % n], d = q[(i + 2) % n], x = (c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0]); if (Math.abs(x) < 0.3) continue; if (g && Math.sign(x) !== g) return false; g = Math.sign(x); } return true; })();
  const kule = b.t === 4, egik = kule || (b.t !== 1 && b.t !== 3 && disbukey && A < 700 && icR > 1.4 && r() < 0.68);
  if (egik) {
    const sac = kule ? 1.1 : 0.45, yk = kule ? 11 : Math.min(3.6, icR * 0.5), kk = kule ? K.KURSUN : K.KIREMIT, d = q.map(([x, z]) => { const X = x - mx, Z = z - mz, L = Math.hypot(X, Z) || 1; return [x + X / L * sac, z + Z / L * sac]; });
    if (kule) for (let i = 0; i < n; i++) { const a = d[i], c = d[(i + 1) % n]; duvar(a, c, tepe - 4.5, tepe, K.KEMER, i / 4, (i + 1) / 4, 0, 1); }
    for (let i = 0; i < n; i++) {
      const a = d[i], c = d[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) continue;
      const nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L, uz = Math.abs((a[0] - mx) * nx + (a[1] - mz) * nz), g = Math.hypot(uz, yk) || 1, NX = nx * yk / g, NY = uz / g, NZ = nz * yk / g, or = ((mx - a[0]) * (c[0] - a[0]) + (mz - a[1]) * (c[1] - a[1])) / L;
      const o = t.nokta(a[0], tepe - 0.05, a[1], NX, NY, NZ, 0, 0, BEYAZ, kk, tohum, 20); t.nokta(c[0], tepe - 0.05, c[1], NX, NY, NZ, L / YZ, 0, BEYAZ, kk, tohum, 20); t.nokta(mx, tepe + yk, mz, NX, NY, NZ, or / YZ, g / YZ, BEYAZ, kk, tohum, 20);
      t.i.push(o, o + 1, o + 2);
    }
  } else {
    const kk = b.t === 1 ? K.KURSUN : r() < 0.25 ? K.KIREMIT : K.DUZCATI, pr = b.t === 1 ? 0.4 : 0.7;
    const v2 = q.map(p => new THREE.Vector2(p[0], p[1])), uc = THREE.ShapeUtils.triangulateShape(v2, []), o = t.p.length / 3;
    for (const p of q) t.nokta(p[0], tepe, p[1], 0, 1, 0, p[0] / YZ, p[1] / YZ, BEYAZ, kk, tohum, 20);
    for (const [a, c, d] of uc) t.i.push(o + a, o + d, o + c);
    for (let i = 0; i < n; i++) duvar(q[i], q[(i + 1) % n], tepe - 0.02, tepe + pr, K.KESME, 0.002, 0.012, 0.001, 0.012); // parapet
  }
  if (!egik && b.t !== 1 && A > 40) { const g = (u, v) => [mx + (r() - 0.5) * icR * u, mz + (r() - 0.5) * icR * v], E = () => { const [x, z] = g(1.1, 1.1); return [x, tepe, z]; }; for (let i = 0; i < 1 + r() * 3; i++) cephe.ekle(P.CANAK, ...E(), 2.6 + r() * 0.5, 1, 1, 1, 1, 1); if (r() < 0.5) cephe.ekle(P.BACA, ...E(), r() * 3, 1, ...renk, 1); if (r() < 0.35) { const v = r() < 0.5 ? [0.75, 0.75, 0.72] : [0.2, 0.32, 0.5]; cephe.ekle(P.DEPO, ...E(), 0, 1, ...v, 1); } }
  else if (egik && !kule) { const q0 = q[Math.floor(r() * n)]; cephe.ekle(P.BACA, mx + (q0[0] - mx) * 0.45, tepe + 0.6, mz + (q0[1] - mz) * 0.45, r() * 3, 1, ...renk, 1); if (r() < 0.6) cephe.ekle(P.CANAK, mx + (q0[0] - mx) * 0.3, tepe + 1, mz + (q0[1] - mz) * 0.3, 2.8, 1, 1, 1, 1, 1); }
  if (b.t === 1 && A > 60) cami(t, b, q, A, icR, mx, mz, tepe, taban, tohum, r);
}

// ---------------- Sokak binaları ----------------
// Köşeleri büyüyen dizilerde tutar: 14 bin binanın duvarı sığsın diye renk ve ölçüler küçük sayılarla saklanır
class Yuz {
  constructor() { this.n = 0; this.m = 0; this.en = 4096; this.a = { p: new Float32Array(this.en * 3), n: new Float32Array(this.en * 3), u: new Float32Array(this.en * 2), r: new Uint8Array(this.en * 4), b: new Float32Array(this.en * 4), o: new Uint16Array(this.en * 4) }; this.i = new Uint32Array(this.en * 2); }
  _buyu() { this.en *= 2; for (const k in this.a) { const e = this.a[k], y = new e.constructor(e.length * 2); y.set(e); this.a[k] = y; } const y = new Uint32Array(this.i.length * 2); y.set(this.i); this.i = y; }
  // P: dört köşe [x, y, z], uv: [u0, u1, v0, v1], b: [tip paketi, tohum, taban, yüzey], o: [aks m, kat m, kat + 64 x aks, pencere oranı]
  dort(P, N, uv, renk, b, o) {
    if (this.n + 4 > this.en) this._buyu(); const { a } = this, n = this.n; for (let k = 0; k < 4; k++) { const c = n + k, [x, y, z] = P[k]; a.p[c * 3] = x; a.p[c * 3 + 1] = y; a.p[c * 3 + 2] = z; a.n[c * 3] = N[0]; a.n[c * 3 + 1] = N[1]; a.n[c * 3 + 2] = N[2]; a.u[c * 2] = uv[k === 1 || k === 2 ? 1 : 0]; a.u[c * 2 + 1] = uv[k > 1 ? 3 : 2]; for (let q = 0; q < 4; q++) a.r[c * 4 + q] = Math.min(1, renk[q]) * 255; a.b[c * 4] = b[0]; a.b[c * 4 + 1] = b[1]; a.b[c * 4 + 2] = y - b[2]; a.b[c * 4 + 3] = b[3]; a.o[c * 4] = o[0] * 1000; a.o[c * 4 + 1] = o[1] * 1000; a.o[c * 4 + 2] = o[2]; a.o[c * 4 + 3] = o[3] * 10000; }
    this.i.set([n, n + 1, n + 2, n, n + 2, n + 3], this.m); this.n += 4; this.m += 6;
  }
  geo() { const g = new THREE.BufferGeometry(), F = (ad, d, s, nr) => g.setAttribute(ad, new THREE.BufferAttribute(d.slice(0, this.n * s), s, nr)), { a } = this; F('position', a.p, 3); F('normal', a.n, 3); F('uv', a.u, 2); F('renk', a.r, 4, true); F('bilgi', a.b, 4); F('olcu', a.o, 4, true); g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.m), 1)); g.computeBoundingSphere(); return g; }
}

const malz = (f, o = ORGU.YOK, fl = 0) => f + 8 * o + fl, paket = (a, b = a, c = a, d = 0) => TN[a] + TABAN * TN[b] + TABAN ** 2 * TN[c] + TABAN ** 3 * (d ? TN[d] : 0), R = l => l.map(f);
// Bina aileleri. aks: pencere aralığı, sac: saçak çıkması, silme: saçak kesiti [dışa, yukarı][]
const AILE = {
  HAN: { aks: 2.9, sac: 0.52, soveR: 0.35, renk: R(['#c9c1ae', '#b4ad9c', '#d3c9b3', '#a39d8f', '#c2b596', '#bdb7aa', '#d8d2c3', '#aaa08a']), silme: [[0, -0.62], [0.1, -0.6], [0.1, -0.36], [0.4, -0.2], [0.52, -0.12], [0.52, 0.05], [0, 0.07]] },
  NOUVEAU: { aks: 2.5, sac: 0.42, soveR: 0.75, renk: R(['#cdbd9b', '#c7a98c', '#b9b8a4', '#d5cdb9', '#a9b0a2', '#c99f86', '#cfc3a6', '#a8acae', '#d9d0b4', '#b7927a']), silme: [[0, -0.4], [0.08, -0.38], [0.16, -0.24], [0.38, -0.12], [0.42, -0.06], [0.42, 0.05], [0, 0.07]] },
  SADE: { aks: 2.4, sac: 0.34, soveR: 0.8, renk: R(['#c79a5b', '#a9584a', '#7f98a6', '#b7b39d', '#c98f7d', '#8a9d82', '#d6c9a8', '#5f7f96', '#b98a5a', '#cbb7a0', '#a39a8c', '#d8d0be']), silme: [[0, -0.26], [0.12, -0.2], [0.3, -0.1], [0.34, -0.05], [0.34, 0.05], [0, 0.07]] },
  APT: { aks: 3.3, sac: 0.24, soveR: 0.3, renk: R(['#cbc3b0', '#b9b5aa', '#c8b795', '#aeb2ae', '#bfa58d', '#d5d0c4', '#a8a291', '#b9a7a0', '#c5bd9f', '#9da5a8', '#d0c0a6', '#b3907c']), silme: [[0, -0.13], [0.24, -0.13], [0.24, 0.05], [0, 0.07]] },
  AHSAP: { aks: 2.0, sac: 0.72, soveR: 0.5, renk: R(['#3f2c20', '#5a4330', '#7a4030', '#6f7a6c', '#8f8468', '#4a4038', '#a99a7c', '#7d8f92', '#5d3626']), silme: [[0, -0.2], [0.05, -0.16], [0.7, -0.06], [0.72, 0.05], [0, 0.07]] },
  TUGLA: { aks: 2.7, sac: 0.36, soveR: 0.85, renk: [[0.27, 0.115, 0.075], [0.33, 0.16, 0.1], [0.22, 0.1, 0.07], [0.3, 0.17, 0.12]], silme: [[0, -0.36], [0.1, -0.34], [0.12, -0.2], [0.32, -0.12], [0.36, 0.05], [0, 0.07]] },
  MODERN: { aks: 3, sac: 0.06, soveR: 0.1, renk: R(['#3c4247', '#8f9496', '#c9c9c4', '#2b2e31', '#6f6a62']), silme: [[0, -0.1], [0.06, -0.1], [0.06, 0.05], [0, 0.06]] },
  TASYAPI: { aks: 3.4, sac: 0.28, soveR: 0.35, renk: R(['#c4baa4', '#b3a993', '#a79f8e']), silme: [[0, -0.34], [0.1, -0.32], [0.24, -0.16], [0.28, 0.05], [0, 0.07]] },
};
function aileSec(b, mx, mz, A, r) {
  if (b.t === 3) return 'MODERN'; if (b.t === 2) return 'TASYAPI'; const s = r(), sec = l => { let t = 0; for (const [ad, p] of l) if (s < (t += p)) return ad; return l[0][0]; }, alcak = b.h < 7.5, yuksek = b.h > 16;
  let a; if (mz < -330) a = A > 380 ? sec([['HAN', 0.5], ['NOUVEAU', 0.16], ['APT', 0.18], ['MODERN', 0.11], ['TUGLA', 0.05]]) : sec([['NOUVEAU', 0.31], ['HAN', 0.21], ['APT', 0.21], ['SADE', 0.17], ['TUGLA', 0.07], ['MODERN', 0.03]]);
  else if (mx > -520 && mz < 950) a = A > 380 ? sec([['HAN', 0.45], ['APT', 0.32], ['MODERN', 0.1], ['TUGLA', 0.07], ['NOUVEAU', 0.06]]) : sec([['APT', 0.35], ['HAN', 0.23], ['SADE', 0.18], ['NOUVEAU', 0.13], ['TUGLA', 0.06], ['AHSAP', 0.05]]);
  else a = A > 380 ? sec([['APT', 0.6], ['HAN', 0.2], ['TUGLA', 0.12], ['MODERN', 0.08]]) : sec([['APT', 0.45], ['SADE', 0.27], ['AHSAP', 0.17], ['TUGLA', 0.06], ['NOUVEAU', 0.05]]);
  if (alcak && a === 'HAN') a = 'SADE'; if (yuksek && (a === 'AHSAP' || a === 'SADE')) a = r() < 0.5 ? 'APT' : 'NOUVEAU'; return a;
}
// Dükkânın içi adına uyar
const ICI = [[/lokanta|kebap|döner|çorba|pide|kokoreç|balık|meyhane|restoran|restaurant|köfte|burger|pizza|sofra|ocakbaş|lahmacun|büfe/i, 11], [/kahve|cafe|kafe|coffee|çay|bistro|\bbar\b|pub|simit|roast/i, 10], [/baklava|lokum|tatlı|pastane|şeker|çikolata|dondurma/i, 3], [/fırın|börek|ekmek|unlu/i, 37], [/baharat|kuruyemiş|turşu|aktar|peynir|şarküteri/i, 2], [/kita[pb]|sahaf|kırtasiye|yayın/i, 4], [/aydınlatma|elektrik|avize|lamba/i, 5], [/kundura|ayakkabı/i, 6], [/kuyum|saat|bijuteri|gümüş|altın|pırlanta/i, 7], [/eczane|eczan|optik|gözlük/i, 8], [/telefon|fotoğraf|bilgisayar|elektronik|müzik/i, 9], [/nalbur|hırdavat|pompa|rulman|boya|tesisat|çilingir|deniz malz|makina/i, 12], [/bakkal|market|tütün|tekel|migros|şok/i, 13], [/hediye|souvenir|oyuncak|gift/i, 14], [/halı|kilim|carpet/i, 15], [/berber|kuaför|güzellik/i, 16], [/döviz|emlak|banka|bank|turizm|sigorta|ofis|büro/i, 17], [/çanta|deri|leather/i, 18], [/züccaciye|mutfak/i, 19], [/manav|kasap/i, 36], [/çiçek/i, 38], [/antika|galeri|sanat/i, 39], [/otel|hotel|hostel|suit/i, 34], [/kumaş|iplik|tuhafiye|perde|tekstil|terzi/i, 1]];
const icKaro = (ad, r) => { const k = ad.toLocaleLowerCase('tr') + ' ' + ad; for (const [d, n] of ICI) if (d.test(k)) return n; return [0, 18, 14, 0, 6, 17][Math.floor(r() * 6)]; };

function sokakBina(t, y, h, b, r, cephe, iz, isim) { // t: çatı torbası, y: duvar yüzleri
  const q = []; for (let i = b.p.length - 2; i >= 0; i -= 2) { q.push([b.p[i], b.p[i + 1]]); }
  const n = q.length, sec = l => l[Math.floor(r() * l.length)]; let alt = Infinity, ust = -Infinity; for (const p of q) { const v = h.zemin(p[0], p[1]); alt = Math.min(alt, v); ust = Math.max(ust, v); }
  let A = 0, mx = 0, mz = 0; for (let i = 0, j = n - 1; i < n; j = i++) { A += q[j][0] * q[i][1] - q[i][0] * q[j][1]; mx += q[i][0] / n; mz += q[i][1] / n; } A = Math.abs(A / 2);
  const taban = Math.max(alt + (ust - alt) * 0.6, ust - 1), tohum = Math.floor(r() * 1000), aile = b.aile = aileSec(b, mx, mz, A, r), S = AILE[aile], govde = b.h, tepe = taban + govde, zk = Math.min(4, govde), kat = Math.max(0, Math.round((govde - zk) / 3.2)), kY = kat ? (govde - zk) / kat : 3.2, sy = kY / 3.2;
  // ---- görünüş: her bina kendi pencere düzenini, rengini, balkonunu seçer ----
  const koy_ = 0.86 + r() * 0.24, sic = (r() - 0.5) * 0.08, ham = sec(S.renk), gri = (ham[0] + ham[1] + ham[2]) / 3, boya = kremAyar(ham.map((v, i) => Math.max(0.01, gri + (v - gri) * 1.4) * 0.88 * koy_ * (1 + sic * (1 - i)))), sr = S.soveR * (0.6 + r() * 0.6), renk = [...boya, Math.min(1, sr)], SV = [0.72, 0.68, 0.6].map((v, i) => boya[i] * (1 - renk[3]) + v * renk[3]), s1 = r(), s2 = r(), s3 = r();
  let kp, m1 = F.SIVA, og = ORGU.YOK, fl = 0, uz = 'S_UZUN', korkuluk = P.ADEMIR, sutun = false;
  if (aile === 'HAN') { kp = sec([['YARIM', 'UZUN', 'BASIK'], ['UZUN', 'UZUN', 'KUCUK'], ['UZUN', 'YARIM', 'UZUN'], ['BASIK', 'BASIK', 'KUCUK'], ['YARIM', 'BASIK', 'UZUN']]); if (s1 < 0.35) kp = [...kp, 'KAPILI']; m1 = s2 < 0.6 ? F.SIVA : F.BETON; og = s2 < 0.75 ? ORGU.KESME : ORGU.YOK; fl = (s3 < 0.7 ? FL.SOL + FL.SAG : 0) + FL.BANT; uz = sec(['S_UZUN', 'S_UCGEN', 'S_YAYLI']); sutun = s1 > 0.5 && kat >= 2; }
  else if (aile === 'NOUVEAU') { kp = sec([['KAPILI', 'BASIK', 'YARIM'], ['UZUN', 'KAPILI', 'BASIK'], ['YARIM', 'UZUN', 'KUCUK'], ['BASIK', 'KAPILI', 'KAPILI']]); if (s1 < 0.3) kp = [kp[0], kp[1], kp[2], 'YARIM']; og = s2 < 0.3 ? ORGU.YIV : ORGU.YOK; fl = (s3 < 0.4 ? FL.SOL + FL.SAG : 0) + FL.BANT; uz = sec(['S_UZUN', 'S_YAYLI']); }
  else if (aile === 'SADE') { kp = sec([['DAR', 'DAR', 'DAR'], ['BASIK', 'BASIK', 'DAR'], ['BASIK', 'DAR', 'KUCUK'], ['DAR', 'BASIK', 'BASIK']]); fl = (s2 < 0.5 ? FL.BANT : 0) + (s3 < 0.25 ? FL.SOL + FL.SAG : 0); }
  else if (aile === 'APT') { const g = s1 < 0.55 ? 'GENIS' : 'ORTA'; kp = [g, g, g, ...(s2 < 0.62 ? ['BALKAPI'] : s2 < 0.75 ? ['ORTA'] : [])]; m1 = s3 < 0.5 ? F.SIVA : F.BETON; og = s3 > 0.72 ? ORGU.MOZAIK : ORGU.YOK; fl = r() < 0.4 ? FL.BANT : 0; korkuluk = sec([P.ADEMIR, P.ADEMIR, P.ADUVAR]); }
  else if (aile === 'AHSAP') { kp = ['AHSAP', 'AHSAP', 'AHSAP']; og = ORGU.TAHTA; fl = FL.BANT + (s2 < 0.5 ? FL.SOL + FL.SAG : 0); }
  else if (aile === 'TUGLA') { kp = sec([['BASIK', 'BASIK', 'BASIK'], ['YARIM', 'BASIK', 'KUCUK'], ['BASIK', 'YARIM', 'YARIM']]); m1 = F.TUGLA; fl = FL.BANT + (s3 < 0.6 ? FL.SOL + FL.SAG : 0); }
  else if (aile === 'MODERN') { kp = s1 < 0.6 ? ['PERDE', 'PERDE', 'PERDE'] : ['SERIT', 'SERIT', 'SERIT']; m1 = F.BETON; og = ORGU.PANEL; }
  else { kp = ['TASKEMER', 'TASKEMER', 'TASKEMER']; m1 = F.KESME; }
  const mU = malz(m1, og, fl), kaba = [...boya.map(v => v * 0.35 + 0.17), 0.1], kor = paket('KOR');
  // zemin katın kaplaması üst katlardan ayrı olabilir
  const tasZ = aile === 'HAN' || (aile === 'NOUVEAU' && s2 < 0.6), renkZ = aile === 'TASYAPI' || tasZ || r() < 0.35 ? renk : [...sec([[0.5, 0.47, 0.41], [0.36, 0.35, 0.33], [0.6, 0.57, 0.5], [0.2, 0.19, 0.18], boya.map(v => v * 0.6)]), renk[3]], mZ = aile === 'TASYAPI' ? malz(F.KESME) : malz(aile === 'TUGLA' && renkZ === renk ? F.TUGLA : F.SIVA, tasZ ? ORGU.RUSTIK : r() < 0.3 ? ORGU.PANEL : ORGU.YOK), konut = r() < (aile === 'AHSAP' || aile === 'SADE' ? 0.42 : aile === 'TASYAPI' ? 0.5 : 0.18) && !isim?.duvar.size;
  // ---- duvarların durumu ----
  const D = q.map((a, i) => { const c = q[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]), X = L ? (c[0] - a[0]) / L : 1, Z = L ? (c[1] - a[1]) / L : 0, bx = (a[0] + c[0]) / 2, bz = (a[1] + c[1]) / 2, bitisik = L > 0.3 && !!iz(bx - Z * 0.7, bz + X * 0.7, b.no); return { a, c, L, X, Z, NX: -Z, NZ: X, bitisik, acik: !bitisik && L > 2.2 }; });
  const kosele = hepsi => D.map((d, i) => { const e = D[(i + n - 1) % n], u = hepsi || !e.bitisik, v = hepsi || !d.bitisik; if (!u && !v) return [0, 0]; if (!u || e.L < 0.05) return [d.NX, d.NZ]; if (!v || d.L < 0.05) return [e.NX, e.NZ]; const k = e.NX * d.NX + e.NZ * d.NZ, g = 1 / Math.max(0.45, 1 + k); return [(e.NX + d.NX) * g, (e.NZ + d.NZ) * g]; }), V = kosele(false), VA = kosele(true);
  const duz = (a, c, y0, y1, N, m, rk) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (y1 - y0 > 0.01) y.dort([[a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]]], N, [0, L, 0, y1 - y0], rk, [kor, tohum, taban, m], [1, 1, 63, 1]); };
  const silme = (i, prof, Y, rk, W = V, m = malz(F.SIVA)) => { const d = D[i], v = W[i], w = W[(i + 1) % n]; for (let k = 1; k < prof.length; k++) { const [o0, y0] = prof[k - 1], [o1, y1] = prof[k], g = Math.hypot(o1 - o0, y1 - y0) || 1, nd = (y1 - y0) / g; y.dort([[d.a[0] + v[0] * o0, Y + y0, d.a[1] + v[1] * o0], [d.c[0] + w[0] * o0, Y + y0, d.c[1] + w[1] * o0], [d.c[0] + w[0] * o1, Y + y1, d.c[1] + w[1] * o1], [d.a[0] + v[0] * o1, Y + y1, d.a[1] + v[1] * o1]], [d.NX * nd, -(o1 - o0) / g, d.NZ * nd], [0, d.L, 0, g], rk, [kor, tohum, taban, m], [1, 1, 63, 1]); } };
  const rs = [...SV, 0.5];
  D.forEach((d, i) => {
    const { a, c, L, X, Z, NX, NZ, bitisik, acik } = d; if (L < 0.05) return; const N = [NX, 0, NZ], aci = Math.atan2(NX, NZ), nokta = (u, o) => [a[0] + X * u + NX * o, a[1] + Z * u + NZ * o], LV = isim?.levha?.i === i ? isim.levha : null, parca = (T, u, o, Y, sx, s = 1, rk = SV, th = Math.floor(r() * 9973)) => { const [x, z] = nokta(u, o); cephe.ekle(T, x, Y, z, aci, sx, rk[0], rk[1], rk[2], th, s); };
    if (LV) { const u = L / 2, k = Math.min(L * 0.85 / 4.8, LV.kurum ? 1.25 : 0.4 + Math.min(1, LV.ad.length / 22) * 0.55), [x, z] = nokta(u, 0.16); cephe.adli(b.t === 2 ? P.KITABE : P.LEVHA, x, taban + Math.min(govde - 0.4, 4.02), z, aci, k, LV.ad); if (LV.kurum && L > 9 && govde > 7) { const m = Math.max(6, LV.ad.length), s = Math.min(1.5, L * 0.92 / 8, L * 0.92 / (m * 0.66)), [hx, hz] = nokta(u, S.sac + 0.05); cephe.adli(P.HARF, hx, tepe + 0.1, hz, aci, Math.max(0.55, s), LV.ad); } }
    if (!acik) { duz(a, c, alt - 0.5, tepe, N, bitisik ? malz(tohum % 5 ? F.SIVA : F.TUGLA) : malz(m1), bitisik ? (tohum % 5 ? kaba : [0.27, 0.13, 0.09, 0]) : renk); if (!bitisik) silme(i, S.silme, tepe, rs); return; }
    const mx2 = (a[0] + c[0]) / 2, mz2 = (a[1] + c[1]) / 2, bos = !iz(mx2 + NX * 4.2, mz2 + NZ * 4.2, b.no), yb = taban + zk;
    // ---- zemin kat: her aks sokağın o noktadaki kotuna oturur ----
    const za = Math.max(1, Math.round(L / 3.2)), gz = L / za, yerli = new Map(), adlar = isim?.duvar.get(i);
    if (adlar) for (const [u, ad] of adlar.sort((m, k) => m[0] - k[0])) { const j0 = Math.min(za - 1, Math.floor(u / gz)); let j = -1; for (let e = 0; e <= 3 && j < 0; e++) for (const s of [e, -e]) if (j < 0 && j0 + s >= 0 && j0 + s < za && !yerli.has(j0 + s)) j = j0 + s; if (j >= 0) yerli.set(j, ad); else if (bos) { const [x, z] = nokta(Math.max(0.2, Math.min(L - 0.2, j0 * gz + 0.12)), 0); cephe.adli(P.BAYRAK_AD, x, yb + 0.55 + Math.floor(r() * 2) * 0.75, z, aci, 1, ad); } }
    const tabelali = new Set(); const kapi = za >= 2 || konut ? Math.floor(r() * za) : -1;
    for (let j = 0; j < za; j++) {
      const p0 = nokta(j * gz, 0), p1 = nokta((j + 1) * gz, 0), e0 = h.zemin(p0[0] + NX * 0.3, p0[1] + NZ * 0.3), e1 = h.zemin(p1[0] + NX * 0.3, p1[1] + NZ * 0.3), ys = Math.min(Math.max(e0, e1) + 0.17, yb), bosluk = yb - ys, uo = (j + 0.5) * gz, ad = yerli.get(j), gs = gz / 3;
      duz(p0, p1, Math.min(e0, e1, alt) - 0.5, ys, N, malz(F.KESME), [0.42, 0.39, 0.33, 0]);
      if (bosluk < 2.6) { duz(p0, p1, ys, yb, N, mZ, renkZ); if (ad && bos) { const [x, z] = nokta(uo, 0); cephe.adli(P.BAYRAK_AD, x, yb + 0.55, z, aci, 1, ad); } continue; }
      const Hc = Math.min(4, bosluk), ks = Hc / 3.2, ps = Hc / 4, dar = Math.max(0.6, Math.min(1.15, gz / 3)), m = r(), t1 = Math.floor(r() * 64), yazi = ad || ADLAR[t1]; let T, karo = 0;
      if (j === kapi && !ad) { T = tasZ || aile === 'TASYAPI' ? 'KAPIKEMER' : 'KAPI'; karo = IC.KAPI + Math.floor(r() * 4); }
      else if (konut && !ad) T = 'ZEMPEN'; else { karo = icKaro(yazi, r); T = !ad && m < 0.13 ? 'KEPENK' : (tasZ || aile === 'TASYAPI') && !ad && m < 0.75 ? 'KEMERV' : [36, 11, 2, 37].includes(karo) && m > 0.45 ? 'ACIK' : m > 0.8 ? 'AHSAPV' : m > 0.45 ? 'FERAH' : 'VITRIN'; if (T === 'KEPENK') karo = IC.KEPENK + Math.floor(r() * 4); }
      y.dort([[p0[0], ys, p0[1]], [p1[0], ys, p1[1]], [p1[0], ys + Hc, p1[1]], [p0[0], ys + Hc, p0[1]]], N, [0, 0.9999, 0, 0.9999], renkZ, [paket(T), tohum + 1000 * (j % 15), ys, mZ + ((j === 0 ? FL.SOL : 0) + (j === za - 1 ? FL.SAG : 0)) * (fl & FL.SOL ? 1 : 0)], [gz, Hc, 1 + 64 * karo, dar]);
      if (yb - ys - Hc > 0.01) { // yokuşun alt yanında dükkânın üstüne ara kat sığar
        const ek = yb - ys - Hc, kt = Math.floor(ek / 2.6), Ta = aile === 'APT' || aile === 'MODERN' ? 'ORTA' : aile === 'TASYAPI' ? 'TASKEMER' : 'DAR'; if (!kt) duz(p0, p1, ys + Hc, yb, N, mZ, renkZ);
        else { y.dort([[p0[0], ys + Hc, p0[1]], [p1[0], ys + Hc, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]]], N, [0, 0.9999, 0, kt], renk, [paket(Ta), tohum + 1000 * (j % 15), taban, malz(m1, og)], [gz, ek / kt, kt + 64, dar]); for (let f = 0; f < kt; f++) parca(Ta === 'ORTA' ? P.DENIZLIK : P['S_' + Ta], uo, 0.002, ys + Hc + f * ek / kt, Ta === 'ORTA' ? dar * 0.74 : dar, ek / kt / 3.2); }
      }
      if (T === 'KAPI' || T === 'KAPIKEMER') { parca(P['S_' + T], uo, 0.002, ys, dar, ks); if (r() < 0.3) parca(P.SAYAC, j * gz + 0.42, 0, ys, 1, 1, SV); continue; }
      if (T === 'ZEMPEN') { parca(P.S_ZEMPEN, uo, 0.002, ys, dar, ks); if (r() < 0.7) parca(P.PARMAKLIK, uo, 0, ys, dar, ks); if (aile === 'SADE' && r() < 0.12) parca(P.CICEK, uo, 0.1, ys, dar, 1); continue; }
      if (T !== 'KEMERV' || ad) tabelali.add(j); const [x, z] = nokta(uo, 0); if (ad) cephe.adli(P.TABELA_AD, x, ys - 0.12, z, aci, gs, ad, ps); else if (T !== 'KEMERV') cephe.ekle(P.TABELA, x, ys - 0.12, z, aci, gs, r(), 1, 1, t1, ps); else if (m < 0.3 && bos) { const [bx, bz] = nokta(j * gz + 0.1, 0); cephe.ekle(P.BAYRAK, bx, yb + 0.5, bz, aci, 1, r(), 1, 1, t1); }
      const kapaliD = T === 'KEPENK'; if (bos && !kapaliD) { const m2 = r(), tr = TENTE[Math.floor(r() * TENTE.length)]; if (T !== 'KEMERV' && m2 < 0.4) cephe.ekle(P.TENTE, x, ys - 0.3, z, aci, gs, tr[0], tr[1], tr[2], 1, ps); if (T !== 'KEMERV' && m2 > 0.72) parca(P.SPOT, uo, 0, ys - 4 + Hc, gs); const yk = (e0 + e1) / 2 + 0.05; if (r() < 0.5 && Math.abs(e1 - e0) < 0.22) { /* dik yokuşta eşya kaldırıma oturmaz */ if (karo === 36 || karo === 2 || karo === 13) parca(P.KASALAR, uo, 0.05, yk, gs * 0.9); else if (karo === 0 || karo === 1 || karo === 18) parca(P.ASKILIK, uo, 0.08, yk, gs * 0.85); else if (karo === 10 || karo === 11) parca(P.MASALAR, uo, 0.05, yk, gs * 0.9); else if (r() < 0.4) parca(P.SAKSILAR, uo, 0.05, yk, gs); } }
      if (r() < 0.1 && bos && !ad) { const [bx, bz] = nokta(j * gz + 0.12, 0); cephe.ekle(P.BAYRAK, bx, yb + 0.55 + r() * 0.6, bz, aci, 1, r(), 1, 1, t1); }
    }
    silme(i, [[0, -0.2], [0.1, -0.18], [0.16, -0.06], [0.16, 0.03], [0, 0.06]], yb, rs);
    silme(i, S.silme, tepe, rs); if (!kat) return;
    // ---- üst katlar ----
    const ak = Math.max(1, Math.round(L / S.aks)), gw = L / ak, ws = Math.max(0.7, Math.min(1.15, gw / S.aks)), duzelt = (l, k) => l.map(v => v === 'BALKAPI' && k ? 'GENIS' : v === 'KAPILI' && k ? 'UZUN' : v), kpD = duzelt(kp, !bos), tipi = (l, f, j) => l[3] && j % 2 ? l[3] : f === 0 ? l[0] : f === kat - 1 ? l[2] : l[1];
    // cumbalar: [ilk aks, son aks, çıkma, köşe payı]
    const cik = [], cs = r(), dortgen = aile === 'NOUVEAU' ? (cs < 0.5 ? 0.45 : 0) : 0;
    if (kat >= 2 && bos && L < 30) {
      if (aile === 'APT' && cs < 0.42 && L > 5) cik.push([0, ak, 0.95, 0]);
      else if ((aile === 'NOUVEAU' && cs < 0.8) || (aile === 'SADE' && cs < 0.55) || (aile === 'AHSAP' && cs < 0.75) || (aile === 'TUGLA' && cs < 0.25)) { const CK = 0.7 + r() * 0.25; if (ak <= 2) cik.push([0, ak, CK, dortgen]); else if (ak <= 5) cik.push(ak === 4 ? [1, 3, CK, dortgen] : [ak === 3 ? 1 : 1, ak - 1, CK, dortgen]); else cik.push([1, 3, CK, dortgen], [ak - 3, ak - 1, CK, dortgen]); }
    }
    const tam = cik[0]?.[0] === 0 && cik[0][1] === ak, og2 = { tip: paket(...kpD) };
    const duvar = (pA, pB, N2, u0, u1, l, g, w, bay = 0) => y.dort([[pA[0], yb, pA[1]], [pB[0], yb, pB[1]], [pB[0], tepe, pB[1]], [pA[0], tepe, pA[1]]], N2, [u0, u1, 0, kat], renk, [l, tohum + 1000 * (i % 8 + bay * 8), taban, mU - (bay ? fl & (FL.SOL + FL.SAG) : 0)], [g, kY, kat + 64 * Math.min(1000, ak), w]);
    if (!tam) duvar(a, c, N, 0, ak, og2.tip, gw, ws); else duz(a, c, yb, tepe, N, malz(m1), renk);
    const kpC = duzelt(kp, true), yer = new Array(ak).fill(null); // aksın pencere ortası: [u, çıkma, aks genişliği, oran]
    for (const [c0, c1, CK, pah] of cik) {
      const u0 = c0 * gw + (c0 ? 0.1 : 0.04), u1 = c1 * gw - (c1 < ak ? 0.1 : 0.04), g = (u1 - u0 - 2 * pah) / (c1 - c0), w = Math.max(0.55, Math.min(1.1, g / S.aks)), A0 = nokta(u0, 0), A1 = nokta(u0 + pah, CK), B1 = nokta(u1 - pah, CK), B0 = nokta(u1, 0), yl = Math.hypot(pah, CK), NA = [(-X * CK + NX * pah) / yl, 0, (-Z * CK + NZ * pah) / yl], NB = [(X * CK + NX * pah) / yl, 0, (Z * CK + NZ * pah) / yl], pen = yl > 0.78 && aile !== 'APT';
      duvar(A1, B1, N, c0, c1, paket(...kpC), g, w, 1); for (const [p, s, M, e] of [[A0, A1, NA, 0], [B1, B0, NB, 1]]) { duvar(p, s, M, 0, 1, pen ? paket('YAN') : kor, yl, 0.92, 1); if (pen) for (let f = 0; f < kat; f++) { const x = (p[0] + s[0]) / 2 + M[0] * 0.002, z = (p[1] + s[1]) / 2 + M[2] * 0.002; cephe.ekle(P.S_YAN, x, yb + f * kY, z, Math.atan2(M[0], M[2]), 0.92, SV[0], SV[1], SV[2], 1, sy); } }
      const halka = (Y0, Y1, e) => { const k = [nokta(u0 - e, 0), nokta(u0 + pah - e * (pah ? 0.5 : 1), CK + e), nokta(u1 - pah + e * (pah ? 0.5 : 1), CK + e), nokta(u1 + e, 0)]; for (const [p, s, M] of [[k[0], k[1], NA], [k[1], k[2], N], [k[2], k[3], NB]]) duz(p, s, Y0, Y1, M, malz(F.SIVA), rs); for (const [Y, ny] of [[Y0, -1], [Y1, 1]]) y.dort(k.map(p => [p[0], Y, p[1]]), [0, ny, 0], [0, u1 - u0, 0, CK], rs, [kor, tohum, taban, malz(F.SIVA)], [1, 1, 63, 1]); };
      halka(yb - 0.16, yb + 0.03, 0.05); if (aile === 'APT') halka(tepe - 0.1, tepe + 0.06, 0.1); else { halka(tepe - 0.24, tepe - 0.08, 0.1); halka(tepe - 0.08, tepe + 0.08, 0.2); }
      if (aile !== 'APT') for (const u of [u0 + pah + 0.18, u1 - pah - 0.18]) if (!tabelali.has(Math.min(za - 1, Math.floor(u / gz)))) parca(P.PAYANDA, u, 0, yb - 0.15, 1);
      for (let j = c0; j < c1; j++) yer[j] = [u0 + pah + (j - c0 + 0.5) * g, CK, g, w];
    }
    const L3 = tam || !sutun || cik.length ? 0 : 2, saksili = r() < 0.12, sutunB = tepe - 0.62 - yb; if (L3) for (let j = 0; j <= ak; j += L3) { const u = Math.max(0.2, Math.min(L - 0.2, j * gw)); parca(P.SUTUNCE, u, 0, yb, 1, sutunB); parca(P.BASLIK, u, 0, tepe - 0.6, 1); }
    for (let f = 0; f < kat; f++) for (let j = 0; j < ak; j++) {
      const ye = yer[j], [u, O, g, w] = ye || [(j + 0.5) * gw, 0, gw, ws], T = tipi(ye ? kpC : kpD, f, j), Y = yb + f * kY, sj = T === 'UZUN' ? uz : T === 'DAR' && s1 < 0.5 ? 'S_DAR2' : 'S_' + T, m = r();
      if (P[sj] !== undefined && TIP[T][4]) parca(P[sj], u, O + 0.002, Y, w, sy); else if (T === 'GENIS' || T === 'ORTA') parca(P.DENIZLIK, u, O, Y, w * TIP[T][0] / 1.95, sy);
      if (T === 'KAPILI') { if (m < 0.55) { parca(P.KBALKON, u, 0, Y, Math.min(1.1, g / 2.3)); parca(P.KDEMIR, u, 0, Y, Math.min(1.1, g / 2.3)); } else parca(P.FRANSIZ, u, 0.02, Y + 0.05, w); if (m < 0.12) parca(P.SAKSI, u, -0.18, Y - 0.05, 0.75); }
      if (T === 'BALKAPI') { const bs = Math.min(1.08, g / 2.9), kr = m < 0.14 ? P.ACAM : korkuluk; parca(P.ABALKON, u, 0, Y, bs, 1, SV); parca(kr, u, 0, Y, bs, kr === P.ACAM ? Math.min(1, (kY - 0.1) / 2.7) : 1, kr === P.ADUVAR || kr === P.ACAM ? boya : SV); if (kr !== P.ACAM) { if (m > 0.82) parca(P.CAMASIR, u, 0.55, Y + 1.05, bs * 0.85, 1, [1, 1, 1]); else if (m > 0.66) parca(P.SAKSI, u, 0, Y, bs); } }
      if (fl & FL.BANT && f && !ye && aile !== 'APT') parca(P.KATSILME, u, 0, Y, g);
      if (saksili && T === 'DAR') parca(P.CICEK, u, O + 0.1, Y, w); if (aile === 'SADE' && s3 > 0.78 && T === 'DAR' && !ye && g > 2.2) parca(P.PANJUR, u, O, Y, w * 0.9, sy, sec([[0.05, 0.12, 0.08], [0.12, 0.07, 0.04], [0.1, 0.16, 0.2]]));
      if (aile !== 'TASYAPI' && aile !== 'MODERN' && T !== 'BALKAPI' && T !== 'KAPILI') { const k = r(); if (k < (aile === 'APT' ? 0.2 : 0.07)) parca(P.KLIMA, u + g * 0.41 * (j % 2 ? -1 : 1), O, Y + 0.5, 0.95, 1, [1, 1, 1]); else if (k > 0.985) parca(P.CEPHECANAK, u + g * 0.44, O, Y + 1, 1); else if (k > 0.965 && f && bos) parca(P.CAMASIR, u, O, Y + 0.35, w * 0.8, 1, [1, 1, 1]); if (aile === 'APT' && s1 > 0.8 && !O && r() < 0.4) parca(P.SIPERLIK, u, O, Y, w * TIP[T][0] / 1.95, sy); }
    }
    if (['HAN', 'AHSAP', 'NOUVEAU'].includes(aile) && !cik.length) { const m = Math.max(1, Math.round(L)); for (let j = 0; j < m; j++) parca(P.DENTIL, (j + 0.5) * L / m, 0, tepe - 0.14, L / m, 1); }
    if (aile !== 'MODERN') { if (r() < 0.6) parca(P.BORU, 0.14, 0, taban + 0.1, 1, govde - 0.6); if (r() < 0.3 && L > 4) for (let j = 0; j < Math.floor(L / 3); j++) parca(P.KABLO, (j + 0.5) * L / Math.floor(L / 3), 0.02, yb - 0.24, L / Math.floor(L / 3)); }
  });
  cati(t, y, { q, n, D, V, VA, A, mx, mz, tepe, aile, S, tohum, r, taban, cephe, SV, boya, renk, rs, kor, silme, duz });
}

function cati(t, y, { q, n, D, V, VA, A, mx, mz, tepe, aile, S, tohum, r, taban, cephe, SV, boya, renk, rs, kor, silme, duz }) {
  const ton = 0.62 + r() * 0.4, KR = [ton, ton * (0.86 + r() * 0.12), ton * (0.78 + r() * 0.16)], yb = tepe + 0.05, kay = (W, o) => q.map((p, i) => [p[0] + W[i][0] * o, p[1] + W[i][1] * o]), dis = kay(V, S.sac);
  const icinde = (x, z, pay = 0.9) => { let c = false, d = 1e9; for (let i = 0, j = n - 1; i < n; j = i++) { const a = q[j], e = q[i]; if ((e[1] > z) !== (a[1] > z) && x < (a[0] - e[0]) * (z - e[1]) / (a[1] - e[1]) + e[0]) c = !c; const dx = e[0] - a[0], dz = e[1] - a[1], s = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * s - x, a[1] + dz * s - z)); } return c && d > pay; };
  const icR = Math.sqrt(A) * 0.6, rast_ = pay => { for (let k = 0; k < 9; k++) { const x = mx + (r() - 0.5) * 2 * icR, z = mz + (r() - 0.5) * 2 * icR; if (icinde(x, z, pay)) return [x, z]; } return null; };
  const yuz = (P, k, rk = BEYAZ) => { // eğik çatı yüzü: ilk iki nokta saçakta
    const a = P[0], c = P[1], L = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1, X = (c[0] - a[0]) / L, Z = (c[2] - a[2]) / L, e = P[2], u = (e[0] - a[0]) * -Z + (e[2] - a[2]) * X, dy = e[1] - a[1], g = Math.hypot(u, dy) || 1, s = u < 0 ? 1 : -1, N = [-Z * dy / g * s, Math.abs(u) / g, X * dy / g * s], o = t.p.length / 3; for (const p of P) { const pu = (p[0] - a[0]) * X + (p[2] - a[2]) * Z, pv = Math.hypot((p[0] - a[0]) * -Z + (p[2] - a[2]) * X, p[1] - a[1]); t.nokta(p[0], p[1], p[2], ...N, pu / YZ, pv / YZ, rk, k, tohum, 20); } for (let i = 2; i < P.length; i++) t.i.push(o, o + i - 1, o + i);
  };
  const duzlem = (pts, Y, k, rk = BEYAZ) => { const uc = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []), o = t.p.length / 3; for (const p of pts) t.nokta(p[0], Y, p[1], 0, 1, 0, p[0] / YZ, p[1] / YZ, rk, k, tohum, 20); for (const [a, c, d] of uc) t.i.push(o + a, o + d, o + c); };
  const gecerli = (ic, en = 0.25) => q.every((p, i) => { const j = (i + 1) % n, X = q[j][0] - p[0], Z = q[j][1] - p[1], L2 = X * X + Z * Z; return L2 < 0.01 || ((ic[j][0] - ic[i][0]) * X + (ic[j][1] - ic[i][1]) * Z) / L2 > en / Math.sqrt(L2); }) && ic.every(p => icinde(p[0], p[1], 0.5));
  // köşe sayısı: düz giden kenarlardaki ara noktalar sayılmaz
  const ks = []; let bukey = true, yon = 0; for (let i = 0; i < n; i++) { const e = D[(i + n - 1) % n], d = D[i], x = e.X * d.Z - e.Z * d.X; if (Math.abs(x) < 0.2 && e.X * d.X + e.Z * d.Z > 0) continue; ks.push(i); if (yon && Math.sign(x) !== yon) bukey = false; yon = Math.sign(x); }
  const s = r(), modern = aile === 'MODERN', kiremit = !modern && s < (aile === 'HAN' ? 0.42 : aile === 'APT' ? 0.5 : aile === 'TASYAPI' ? 0.9 : 0.82), baca = (x, z, Y) => cephe.ekle(P.BACA, x, Y, z, D[0] ? Math.atan2(D[0].NX, D[0].NZ) : 0, 0.8 + r() * 0.5, ...SV, 1);
  if (kiremit && bukey && (ks.length === 4 || A < 300)) {
    const p = (ks.length === 4 ? ks : q.map((_, i) => i)).map(i => dis[i]);
    if (ks.length === 4) { // kırma çatı: mahya uzun eksende
      const U = i => Math.hypot(p[(i + 1) % 4][0] - p[i][0], p[(i + 1) % 4][1] - p[i][1]), k = U(0) + U(2) >= U(1) + U(3) ? 0 : 1, [a, b, c, d] = [0, 1, 2, 3].map(i => p[(i + k) % 4]), kisa = (U((1 + k) % 4) + U((3 + k) % 4)) / 2, uzun = (U(k) + U((2 + k) % 4)) / 2, yk = Math.min(4.2, kisa * 0.24), m0 = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], m1 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], pay = Math.min(0.46, kisa * (r() < 0.75 ? 0.46 : 0.04) / uzun), M = f => [m0[0] + (m1[0] - m0[0]) * f, yb + yk, m0[1] + (m1[1] - m0[1]) * f], E = M(pay), G = M(1 - pay), S3 = v => [v[0], yb, v[1]];
      yuz([S3(a), S3(b), G, E], K.KIREMIT, KR); yuz([S3(b), S3(c), G], K.KIREMIT, KR); yuz([S3(c), S3(d), E, G], K.KIREMIT, KR); yuz([S3(d), S3(a), E], K.KIREMIT, KR);
      const B = M(pay + (1 - 2 * pay) * r()); baca(B[0] + (a[0] - d[0]) * 0.1, B[2] + (a[1] - d[1]) * 0.1, B[1] - kisa * 0.05 - 0.2); if (r() < 0.6) cephe.ekle(P.CANAK, B[0], B[1] - 0.15, B[2], 2.8, 1, 1, 1, 1, 1); if (r() < 0.35) cephe.ekle(P.ANTEN, E[0], E[1] - 0.1, E[2], r() * 3, 1, 1, 1, 1, 1);
      // çatı penceresi ve güneş enerjisi güneye ya da sokağa bakar
      if (kisa > 7 && r() < 0.4) { const nD = uzun > 14 ? 2 : 1, yon2 = r() < 0.5, [e0, e1] = yon2 ? [a, b] : [c, d], L = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), X = (e1[0] - e0[0]) / L, Z = (e1[1] - e0[1]) / L; for (let i = 0; i < nD; i++) { const f2 = (i + 1) / (nD + 1), ox = e0[0] + X * L * f2 + Z * kisa * 0.24, oz = e0[1] + Z * L * f2 - X * kisa * 0.24; cephe.ekle(P.CATIPEN, ox, yb + yk * 0.48, oz, Math.atan2(-Z, X), 1, boya[0], boya[1], boya[2], 1); } }
    } else { const yk = Math.min(3.4, Math.sqrt(A) * 0.2); for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; if (Math.hypot(a[0] - c[0], a[1] - c[1]) > 0.05) yuz([[a[0], yb, a[1]], [c[0], yb, c[1]], [mx, yb + yk, mz]], K.KIREMIT, KR); } baca(mx + 0.8, mz + 0.5, yb + yk * 0.6); }
    return;
  }
  let Y = tepe; const ic1 = kiremit && [3.2, 2.2, 1.3].map(o => [o, kay(VA, -o)]).find(([, p]) => gecerli(p));
  if (ic1) { // büyük ya da girintili bina: çevresi kiremit etek, ortası düz
    const [o, p] = ic1, yk = (o + S.sac) * 0.48; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (D[i].L > 0.05) yuz([[dis[i][0], yb, dis[i][1]], [dis[j][0], yb, dis[j][1]], [p[j][0], yb + yk, p[j][1]], [p[i][0], yb + yk, p[i][1]]], K.KIREMIT, KR); } duzlem(p, yb + yk, r() < 0.5 ? K.DUZCATI : K.KIREMIT, KR); Y = yb + yk;
  } else {
    const koyu = 0.55 + r() * 0.5, pr = modern ? 0.35 : aile === 'APT' ? 0.55 + r() * 0.4 : 0.6; duzlem(q, tepe, K.DUZCATI, r() < 0.25 ? [0.62, 0.34, 0.24] : [koyu, koyu * 0.98, koyu * 0.94]);
    const bal = aile === 'HAN' && r() < 0.6; D.forEach((d, i) => { if (d.L < 0.05) return; if (bal && d.acik) { const m = Math.max(1, Math.round(d.L)); for (let j = 0; j < m; j++) cephe.ekle(P.BALUSTRAD, d.a[0] + d.X * (j + 0.5) * d.L / m - d.NX * 0.13, tepe + 0.02, d.a[1] + d.Z * (j + 0.5) * d.L / m - d.NZ * 0.13, Math.atan2(d.NX, d.NZ), d.L / m, ...SV, 1); } else silme(i, [[0, 0], [0, pr], [-0.22, pr + 0.02], [-0.22, 0]], tepe, d.bitisik ? [0.4, 0.38, 0.35, 0.1] : renk, VA); });
    // geri çekilmiş çatı katı
    const cp = aile === 'APT' && A > 110 && r() < 0.3 && kay(VA, -1.9); if (cp && gecerli(cp, 1.2)) { cp.forEach((p, i) => { const c = cp[(i + 1) % n], L = Math.hypot(c[0] - p[0], c[1] - p[1]), ak = Math.max(1, Math.round(L / 3)); if (L > 0.05) y.dort([[p[0], tepe, p[1]], [c[0], tepe, c[1]], [c[0], tepe + 2.8, c[1]], [p[0], tepe + 2.8, p[1]]], [D[i].NX, 0, D[i].NZ], [0, ak, 0, 0.9999], renk, [L > 2.4 ? paket('GENIS') : kor, tohum + 9000, taban, malz(F.SIVA)], [L / ak, 2.8, 1 + 64 * ak, Math.min(1, L / ak / 3)]); }); Y = tepe + 2.8; duzlem(cp, Y, K.DUZCATI, [koyu, koyu, koyu]); }
  }
  if (A < 40) return; const E = (T, pay, a = r() * 6.28, sx = 1, rk = BEYAZ) => { const p = rast_(pay); if (p) cephe.ekle(T, p[0], Y, p[1], a, sx, ...rk, 1); return p; }, pay = Y > tepe + 0.01 ? 3.6 : 1.1, D0 = D.reduce((a, c) => c.L > a.L ? c : a, D[0]), ek = Math.atan2(D0.NX, D0.NZ);
  if (!modern && Y === tepe && A > 70 && r() < 0.6) { const p = rast_(2.4); if (p) { const C = (u, v) => [p[0] + D0.X * u + D0.NX * v, p[1] + D0.Z * u + D0.NZ * v], k = [C(-1.3, 1.6), C(1.3, 1.6), C(1.3, -1.6), C(-1.3, -1.6)], NN = [[D0.NX, 0, D0.NZ], [D0.X, 0, D0.Z], [-D0.NX, 0, -D0.NZ], [-D0.X, 0, -D0.Z]]; for (let i = 0; i < 4; i++) duz(k[i], k[(i + 1) % 4], tepe, tepe + 2.3, NN[i], malz(F.SIVA), renk); duzlem([...k].reverse(), tepe + 2.32, K.DUZCATI, [0.6, 0.6, 0.6]); } } // merdiven kulesi
  const cok = Math.min(4, 1 + A / 160); for (let i = 0; i < cok * (0.4 + r()); i++) E(P.CANAK, pay, 2.6 + r() * 0.5); if (r() < 0.6) E(P.BACA, pay, ek, 1, SV); if (r() < 0.28 || (aile === 'APT' && r() < 0.4)) for (let i = 0; i < 1 + r() * cok; i++) E(P.GUNES, pay + 0.6, 0); if (r() < 0.4) E(P.YATIKDEPO, pay + 0.3, ek); else if (r() < 0.3) E(P.DEPO, pay, 0, 1, r() < 0.5 ? [0.75, 0.75, 0.72] : [0.2, 0.32, 0.5]); if (r() < 0.45) E(P.ANTEN, pay * 0.6); for (let i = 0; i < r() * cok; i++) E(P.DISUNITE, pay, ek); if (Y === tepe && A > 90 && r() < 0.14) E(P.CARDAK, 2.4, ek);
}

export function donel(t, mx, mz, prof, k, tohum, bol = 20, uk = 1, a0 = 0, a1 = Math.PI * 2, renk = BEYAZ) { // prof: [yarıçap, y][] aşağıdan yukarı
  let vy = 0; const ilk = t.p.length / 3, W = bol + 1;
  prof.forEach(([R, y], j) => {
    const g = prof[Math.max(0, j - 1)], s = prof[Math.min(prof.length - 1, j + 1)], dr = s[0] - g[0], dy = s[1] - g[1], L = Math.hypot(dr, dy) || 1;
    if (j) vy += Math.hypot(R - prof[j - 1][0], y - prof[j - 1][1]);
    for (let i = 0; i <= bol; i++) { const a = a0 + (a1 - a0) * i / bol, c = Math.cos(a), z = Math.sin(a); t.nokta(mx + c * R, y, mz - z * R, c * dy / L, -dr / L, -z * dy / L, i / bol * uk, vy / 9.6, renk, k, tohum, 20); }
    if (j) for (let i = 0; i < bol; i++) { const o = ilk + (j - 1) * W + i; t.i.push(o, o + 1, o + W + 1, o, o + W + 1, o + W); }
  });
}
export const kubbe = (R, y, n = 8, bas = 0.92) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [Math.cos(a) * R, y + Math.sin(a) * R * bas]; });

// Padişah camisi: basamaklanarak yükselen gövde, yarım kubbeler, ana kubbe
function selatin(t, b, q, icR, mx, mz, tepe, taban, tohum) {
  const R = Math.min(icR * 0.5, 14), a0 = yon(q), tas = [0.9, 0.88, 0.83], C = Math.cos, S = Math.sin, D = (a, u) => [mx + C(a) * u, mz - S(a) * u];
  const kare = (yari, y0, y1, pah = 0.16) => { const l = []; for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2, u = yari, v = yari * (1 - pah); l.push([mx + C(a) * u - S(a) * v, mz - S(a) * u - C(a) * v], [mx + C(a) * u + S(a) * v, mz - S(a) * u + C(a) * v]); } const n = l.length, o0 = t.p.length / 3; for (let i = 0; i < n; i++) { const p = l[(n - i) % n], c = l[(n - i - 1 + n) % n], L = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1, nx = -(c[1] - p[1]) / L, nz = (c[0] - p[0]) / L, ic = nx * (p[0] - mx) + nz * (p[1] - mz) < 0 ? -1 : 1, o = t.p.length / 3; for (const [x, y, z, u, v] of [[p[0], y0, p[1], 0, 0], [c[0], y0, c[1], L / 12, 0], [c[0], y1, c[1], L / 12, (y1 - y0) / 9.6], [p[0], y1, p[1], 0, (y1 - y0) / 9.6]]) t.nokta(x, y, z, nx * ic, 0, nz * ic, u, v, tas, K.KESME, tohum, 9); t.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } const o = t.nokta(mx, y1, mz, 0, 1, 0, 0, 0, BEYAZ, K.KURSUN, tohum, 20); for (const p of l) t.nokta(p[0], y1, p[1], 0, 1, 0, (p[0] - mx) / 4, (p[1] - mz) / 4, BEYAZ, K.KURSUN, tohum, 20); for (let i = 0; i < n; i++) t.i.push(o, o + 1 + i, o + 1 + (i + 1) % n); void o0; };
  const kub = (x, z, r, y, bol = 16, kas = 0.28) => { donel(t, x, z, [[r * 1.04, y], [r * 1.04, y + r * kas], [r * 1.12, y + r * kas], [r * 1.12, y + r * kas + 0.25]], K.KESME, tohum, bol, Math.max(1, Math.round(r * 6.3 / 12)), 0, Math.PI * 2, tas); donel(t, x, z, kubbe(r, y + r * kas + 0.2, 8, 0.86), K.KURSUN, tohum, bol, Math.max(2, Math.round(r * 1.6))); donel(t, x, z, [[0.12 + r * 0.012, y + r * (kas + 0.84)], [0.04, y + r * (kas + 0.98) + 0.9]], K.KURSUN, tohum, 6); };
  const T1 = tepe + 5.5, T2 = T1 + 6.5; kare(R * 1.72, tepe - 0.1, T1); kare(R * 1.12, T1 - 0.1, T2, 0.1);
  for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2, c = a + Math.PI / 4; kub(...D(a, R * 1.06), R * 0.72, T1 - 0.3, 24, 0.12); kub(...D(c, R * 1.95), R * 0.33, T1 - 0.2); kub(...D(c, R * 1.42), R * 0.17, T2 - 0.2, 10, 0.9); for (const e of [-1, 1]) kub(...D(a + e * 0.42, R * 1.62), R * 0.26, T1 - 0.4, 12); }
  donel(t, mx, mz, [[R * 1.02, T2 - 0.1], [R * 1.02, T2 + 2.6], [R * 1.08, T2 + 2.6], [R * 1.08, T2 + 3]], K.KESME, tohum, 32, Math.round(R * 6.4 / 9), 0, Math.PI * 2, tas); donel(t, mx, mz, kubbe(R, T2 + 2.9, 12, 0.82), K.KURSUN, tohum, 32, Math.round(R * 1.6)); donel(t, mx, mz, [[0.3, T2 + 2.8 + R * 0.82], [0.22, T2 + 3.6 + R * 0.82], [0.05, T2 + 6 + R * 0.82]], K.KURSUN, tohum, 8);
  // avlu ve yan kanatların küçük kubbeleri
  for (const p of q) { const d = Math.hypot(p[0] - mx, p[1] - mz); if (d > R * 2.3) kub(mx + (p[0] - mx) * (1 - 4.5 / d), mz + (p[1] - mz) * (1 - 4.5 / d), 2.6, tepe - 0.1, 12); }
  minareler(t, b, q, 9999, mx, mz, taban, tohum, tas);
}

const MINARE = { 'Ayasofya': 4, 'Süleymaniye Camii': 4, 'Sultanahmet Camii': 6, 'Yeni Camii': 2, 'Nuruosmaniye Camii': 2, 'Beyazıt Camii': 2, 'Şehzade Camii': 2 };
function cami(t, b, q, A, icR, mx, mz, tepe, taban, tohum, r) {
  if (A > 900 && icR > 11) return selatin(t, b, q, icR, mx, mz, tepe, taban, tohum);
  const R = Math.min(icR * 0.72, 13.5), kas = R * 0.34, kb = tepe + kas, tas = [0.95, 0.93, 0.88];
  donel(t, mx, mz, [[R * 1.05, tepe - 0.2], [R * 1.05, kb]], K.KESME, tohum, 24, Math.max(1, Math.round(R * 6.6 / 12)), 0, Math.PI * 2, tas);
  donel(t, mx, mz, [[R * 1.1, kb], ...kubbe(R, kb + 0.02)], K.KURSUN, tohum, 24, Math.round(R * 1.6));
  donel(t, mx, mz, [[0.16, kb + R * 0.9], [0.05, kb + R * 0.9 + 1 + R * 0.12]], K.KURSUN, tohum, 6);
  if (R > 6) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + yon(q); donel(t, mx + Math.cos(a) * R, mz - Math.sin(a) * R, kubbe(R * 0.62, tepe - 0.1), K.KURSUN, tohum, 16, 10); const c = a + Math.PI / 4; donel(t, mx + Math.cos(c) * R * 1.42, mz - Math.sin(c) * R * 1.42, kubbe(R * 0.3, tepe - 0.1), K.KURSUN, tohum, 12, 5); }
  minareler(t, b, q, A, mx, mz, taban, tohum, tas);
}
function minareler(t, b, q, A, mx, mz, taban, tohum, tas) { // izin merkezden en uzak köşelerinde
  const say = MINARE[b.ad] || (A > 90 ? 1 : 0), ks = q.map(p => [Math.hypot(p[0] - mx, p[1] - mz), p]).sort((a, c) => c[0] - a[0]), sec = [];
  for (const [, p] of ks) { if (sec.length >= say) break; if (sec.every(s => Math.hypot(s[0] - p[0], s[1] - p[1]) > 8)) sec.push(p); }
  const H = say > 1 ? 58 : 17 + Math.min(26, Math.sqrt(A) * 1.05), g = say > 1 ? 1.75 : 1.05;
  for (const [x, z] of sec) {
    const s = taban, G = [[g * 1.35, s - 2], [g * 1.35, s + H * 0.2], [g, s + H * 0.25], [g * 0.94, s + H * 0.6]];
    const ser = y => [[g * 1.0, y - 0.9], [g * 1.7, y], [g * 1.7, y + 1.05], [g * 1.55, y + 1.05], [g * 1.55, y + 0.1], [g * 0.86, y + 0.1]];
    donel(t, x, z, [...G, ...ser(s + H * 0.62), ...(say > 1 ? ser(s + H * 0.73) : []), [g * 0.82, s + H * 0.84]], K.KESME, tohum, 12, 0.18, 0, Math.PI * 2, tas);
    donel(t, x, z, [[g * 1.0, s + H * 0.84], [0.06, s + H * 1.0], [0.05, s + H * 1.03]], K.KURSUN, tohum, 12, 2);
  }
}
const yon = q => Math.atan2(-(q[1][1] - q[0][1]), q[1][0] - q[0][0]);
