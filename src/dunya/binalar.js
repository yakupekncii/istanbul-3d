// Harita izlerinden bina üretir: vitrinli zemin kat, tekrar eden katlar, kiremit ya da düz çatı, kubbe, minare.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, normalWorld, positionWorld, cross, normalize, vec2, vec3, mix, hash, floor, step, transformNormalToView, abs, exp, varying, smoothstep, float, uniformArray, select, dot } from 'three/tsl';
import { DUVAR_ORT } from './foto.js';
import { K, rast } from './dokular.js';
import { gece, lamba } from './ortak.js';
import { Cephe, P } from './cephe.js';
import { adlariDagit } from './isimler.js';
import { ozelBina } from './ozel.js';
import { simgeBina, meydanKur } from './simge.js';

const PARCA = 250, YZ = 4;
const SIVA_RENK = ['#cfc4ae', '#c4ab94', '#bdb3a4', '#a9aea6', '#d2cdc2', '#b68b76', '#c5b08c', '#9ea6aa', '#d9d4c8', '#a8967f', '#b5a89e', '#bfae88', '#8f8a82', '#cbbfb0'];
const AHSAP_RENK = ['#7c4a35', '#5f6f63', '#a08a63', '#6d5a48', '#8f9a94', '#b9a98d'];
const f = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const TENTE = ['#7d1f1c', '#1f3b57', '#d8cfb8', '#2f4a38', '#b5622b', '#8c8f92', '#c9a227'].map(f);
const SR = SIVA_RENK.map(f), AR = AHSAP_RENK.map(f), BEYAZ = [1, 1, 1];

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
  koy(K.TUGLA, 1, 2.5, 1, 1, [0.27, 0.115, 0.075]); koy(K.KESME, 2, 2.6, 1, 0.9, [0.5, 0.45, 0.36]); koy(K.KEMER, 2, 2.6, 1, 0.9, [0.48, 0.43, 0.34]); koy(K.KIREMIT, 4, 2.5, 1, 1, [0.34, 0.135, 0.07]); koy(K.DUZCATI, 5, 4, 0, 0.6); koy(K.AHSAP, 0, 4, 0, 0.2); koy(K.CAM, 0, 4, 0, 0);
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
  const parcalar = new Map(), r = rast(42), grup = new THREE.Group();
  const cephe = grup.userData.cephe = new Cephe(), iz = binaIzi(h), adlar = adlariDagit(h, iz); grup.userData.carsiAd = adlar.carsi;
  for (const b of h.binalar) {
    if (b.t === 4) { if (h.kiyiya(b.p[0], b.p[1]) < 6) continue; if (b.h < 30) b.t = 5; } // metro köprüsünün ayağı henüz yok; surlardaki küçük kuleler düz taş
    if (/Hünkar Kasrı/.test(b.ad)) { b.t = 2; b.h = 9; } const oz = ozelBina(h, b) || simgeBina(h, b, dk); if (oz) { grup.add(oz); continue; }
    const k = Math.floor(b.p[0] / PARCA) + ',' + Math.floor(b.p[1] / PARCA);
    let t = parcalar.get(k); if (!t) parcalar.set(k, t = new Torba());
    bina(t, h, b, r, cephe, iz, adlar.son.get(b.no));
  }
  grup.add(meydanKur(h, dk)); const mat = grup.userData.mat = binaMalzemesi(dk);
  for (const t of parcalar.values()) { const m = new THREE.Mesh(t.geo(), mat); m.castShadow = m.receiveShadow = true; grup.add(m); }
  grup.userData.bitir = () => grup.add(cephe.kur()); h.binalarda = (x, z) => iz(x, z, -1);
  return grup;
}

// "Bu nokta başka bir binanın içinde mi" (bitişik duvarda pencere olmaz)
function binaIzi(h) {
  const m = new Map(), H = 24;
  h.binalar.forEach((b, no) => { let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < b.p.length; i += 2) { a = Math.min(a, b.p[i]); c = Math.max(c, b.p[i]); d = Math.min(d, b.p[i + 1]); e = Math.max(e, b.p[i + 1]); } b.no = no; for (let i = Math.floor(a / H); i <= c / H; i++) for (let j = Math.floor(d / H); j <= e / H; j++) { const k = i * 100003 + j; (m.get(k) || m.set(k, []).get(k)).push(b); } });
  const carsi = { no: -2 }; return (x, z, no) => { if (no !== -1 && h.carsida(x, z)) return carsi; for (const b of m.get(Math.floor(x / H) * 100003 + Math.floor(z / H)) || []) { if (b.no === no) continue; let c = false; const p = b.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; if (c) return b; } return null; };
}

function bina(t, h, b, r, cephe, iz, isim) {
  const q = []; for (let i = b.p.length - 2; i >= 0; i -= 2) q.push([b.p[i], b.p[i + 1]]); // dıştan bakınca soldan sağa
  const n = q.length; let alt = Infinity, ust = -Infinity;
  for (const p of q) { const y = h.zemin(p[0], p[1]); alt = Math.min(alt, y); ust = Math.max(ust, y); }
  let A = 0, mx = 0, mz = 0; for (let i = 0, j = n - 1; i < n; j = i++) { A += q[j][0] * q[i][1] - q[i][0] * q[j][1]; mx += q[i][0] / n; mz += q[i][1] / n; } A = Math.abs(A / 2);
  // Yokuşta: zemin kat üst kottan başlar, altı taş subasman olur
  const taban = alt + (ust - alt) * 0.6, tohum = Math.floor(r() * 1000), s = r();
  let stil, zem, renk = SR[Math.floor(r() * SR.length)];
  if (b.t === 1 || b.t >= 4) { stil = K.KESME; zem = null; renk = [0.95, 0.93, 0.88]; }
  else if (b.t === 2) { stil = s < 0.55 ? K.TAS : K.KESME; zem = K.KEMER; renk = [0.95, 0.9, 0.82]; }
  else if (b.t === 3) { stil = K.CAM; zem = K.VITRIN; renk = BEYAZ; }
  else {
    const kuzey = mz < -330;
    stil = kuzey ? (s < 0.4 ? K.TAS : s < 0.62 ? K.SIVA : s < 0.74 ? K.TUGLA : s < 0.95 ? K.BETON : K.CAM) : (s < 0.32 ? K.SIVA : s < 0.6 ? K.BETON : s < 0.74 ? K.TAS : s < 0.86 ? K.AHSAP : K.TUGLA);
    if (b.h > 16 && stil === K.AHSAP) stil = K.BETON;
    if (stil === K.AHSAP) renk = AR[Math.floor(r() * AR.length)];
    if (stil === K.TUGLA || stil === K.CAM) renk = BEYAZ;
    const z = r(); zem = z < 0.28 ? K.DUKKAN1 : z < 0.52 ? K.DUKKAN2 : z < 0.66 ? K.VITRIN : z < 0.8 ? K.KEMER : K.KAPI;
  }
  if (isim?.duvar.size && b.t === 0 && (zem === K.KEMER || zem === K.KAPI)) zem = r() < 0.5 ? K.DUKKAN1 : K.DUKKAN2; // adı bilinen dükkân varsa zemin kat dükkândır
  const ZK = 4, H = b.t === 1 && A > 900 ? 11.5 : b.h, govde = b.t === 4 ? H - 11 : H, tepe = taban + govde;
  const duvar = (a, c, y0, y1, k, u0, u1, v0, v1) => {
    const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
    const o = t.nokta(a[0], y0, a[1], nx, 0, nz, u0, v0, renk, k, tohum, y0 - taban); t.nokta(c[0], y0, c[1], nx, 0, nz, u1, v0, renk, k, tohum, y0 - taban); t.nokta(c[0], y1, c[1], nx, 0, nz, u1, v1, renk, k, tohum, y1 - taban); t.nokta(a[0], y1, a[1], nx, 0, nz, u0, v1, renk, k, tohum, y1 - taban);
    t.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const tas = zem === null, zk = tas ? 0 : Math.min(ZK, govde), kat = Math.max(0, Math.round((govde - zk) / 3.2));
  const zkat = kat ? zk : govde;
  let cevre = 0;
  for (let i = 0; i < n; i++) {
    const a = q[i], c = q[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) continue;
    const adlar = isim?.duvar.get(i), LV = isim?.levha?.i === i ? isim.levha : null;
    if (LV) { // binanın adı: girişin üstünde levha, kurumlarda çatıda harfler
      const X = (c[0] - a[0]) / L, Z = (c[1] - a[1]) / L, u = L / 2, k = Math.min(L * 0.85 / 4.8, LV.kurum || b.t === 1 ? 1.25 : 0.4 + Math.min(1, LV.ad.length / 22) * 0.55), aci = Math.atan2(-Z, X), yer = o => [a[0] + X * u - Z * o, a[1] + Z * u + X * o], [x, z] = yer(0.14);
      cephe.adli(b.t === 1 || b.t === 2 ? P.KITABE : P.LEVHA, x, taban + Math.min(govde - 0.4, tas ? 3.4 : 3.98), z, aci, k, LV.ad);
      if (LV.kurum && b.t !== 1 && L > 9 && govde > 7) { const n = Math.max(6, LV.ad.length), s = Math.min(1.5, L * 0.92 / 8, L * 0.92 / (n * 0.66)); const [hx, hz] = yer(0.45); cephe.adli(P.HARF, hx, tepe + 0.1, hz, aci, Math.max(0.55, s), LV.ad); }
    }
    if (tas) { const u = cevre / 12; duvar(a, c, alt - 0.5, tepe, stil, u, u + L / 12, (alt - 0.5 - taban) / 9.6, govde / 9.6); cevre += L; continue; }
    const X = (c[0] - a[0]) / L, Z = (c[1] - a[1]) / L, NX = -Z, NZ = X, mxx = (a[0] + c[0]) / 2, mzz = (a[1] + c[1]) / 2, bitisik = !!iz(mxx + NX * 0.7, mzz + NZ * 0.7, b.no), acik = !bitisik && L > 2.2;
    const aks = L < 1.6 || bitisik ? 0 : Math.max(1, Math.round(L / 3)), k0 = Math.floor(r() * 4) / 4, ku = aks ? aks / 4 : 0.006;
    if (taban - alt > 0.05) duvar(a, c, alt - 0.5, taban, K.KESME, 0, L / 12, 0.005, 0.005 + Math.min(0.2, (taban - alt + 0.5) / 9.6));
    duvar(a, c, taban, taban + zkat, zem, k0, k0 + ku, 0.002, 0.998);
    if (kat) duvar(a, c, taban + zk, tepe, stil, k0, k0 + ku, 0, kat / 3);
    if (!acik) continue;
    const kY = (govde - zk) / Math.max(1, kat), aci = Math.atan2(NX, NZ), gw = L / aks, nokta = (u, o) => [a[0] + X * u + NX * o, a[1] + Z * u + NZ * o], bos = !iz(mxx + NX * 4.2, mzz + NZ * 4.2, b.no);
    const kut = (u0, u1, y0, y1, o0, o1, k, s = 0.02) => { // duvardan çıkan bant
      const A0 = nokta(u0, o0), A1 = nokta(u0, o1), B0 = nokta(u1, o0), B1 = nokta(u1, o1), q = (P1, P2, P3, P4, y, ny) => { const o = t.nokta(P1[0], y, P1[1], 0, ny, 0, 0.002, 0.002, renk, k, tohum, y - taban); t.nokta(P2[0], y, P2[1], 0, ny, 0, 0.002 + s, 0.002, renk, k, tohum, y - taban); t.nokta(P3[0], y, P3[1], 0, ny, 0, 0.002 + s, 0.012, renk, k, tohum, y - taban); t.nokta(P4[0], y, P4[1], 0, ny, 0, 0.002, 0.012, renk, k, tohum, y - taban); t.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
      duvar(A1, B1, y0, y1, k, 0.002, 0.002 + s, 0.001, 0.012); duvar(A0, A1, y0, y1, k, 0.002, 0.01, 0.001, 0.012); duvar(B1, B0, y0, y1, k, 0.002, 0.01, 0.001, 0.012); q(A1, B1, B0, A0, y1, 1); q(A0, B0, B1, A1, y0, -1);
    };
    // saçak silmesi ve kat silmesi
    if (stil !== K.CAM && stil !== K.KESME && L > 3) { const cik = stil === K.TAS ? 0.5 : stil === K.BETON ? 0.22 : 0.34; kut(-0.05, L + 0.05, tepe - 0.28, tepe + 0.06, 0, cik, K.SIVA); if (stil === K.TAS) { kut(0, L, tepe - 0.62, tepe - 0.28, 0, cik * 0.55, K.SIVA); if (kat) kut(0, L, taban + zk - 0.16, taban + zk + 0.1, 0, 0.22, K.SIVA); } }
    // cumba: orta akslar üst katlarda dışarı çıkar
    let c0 = -1, c1 = -1, CK = 0; const cs = r();
    if (kat >= 2 && bos && aks >= 2 && L < 16 && cs < 0.42 && (stil === K.SIVA || stil === K.AHSAP || stil === K.BETON || (stil === K.TAS && cs < 0.16))) {
      CK = stil === K.BETON ? 1.05 : 0.85; c0 = aks > 3 ? 1 : 0; c1 = aks > 3 ? aks - 1 : aks; const pay = aks > 3 ? 0.12 : 0.02, u0 = c0 * gw + pay, u1 = c1 * gw - pay, y0 = taban + zk, y1 = tepe - 0.02, A0 = nokta(u0, 0), A1 = nokta(u0, CK), B0 = nokta(u1, 0), B1 = nokta(u1, CK);
      duvar(A1, B1, y0, y1, stil, k0 + c0 / 4, k0 + c1 / 4, 0, kat / 3); duvar(A0, A1, y0, y1, stil, k0, k0 + 0.03, 0, kat / 3); duvar(B1, B0, y0, y1, stil, k0, k0 + 0.03, 0, kat / 3); kut(u0 - 0.04, u1 + 0.04, y0 - 0.14, y0 + 0.02, 0, CK + 0.05, K.SIVA); kut(u0 - 0.06, u1 + 0.06, y1 - 0.12, y1 + 0.12, 0, CK + 0.22, K.SIVA);
    }
    // pencereler
    const ko = Math.round(k0 * 4), tip = { [K.SIVA]: P.SIVA, [K.TUGLA]: P.TUGLA, [K.AHSAP]: P.AHSAP }[stil];
    for (let f = 0; f < kat; f++) for (let j = 0; j < aks; j++) {
      const O = j >= c0 && j < c1 ? CK : 0, [x, z] = nokta((j + 0.5) * gw, O + 0.004), y = taban + zk + f * kY, s = gw / 3, kk = 2 - f % 3, sut = (ko + j) % 4, no = r(); let T = tip;
      if (stil === K.TAS) T = kk === 0 ? P.TASBALKON : kk === 1 ? P.TASKEMER : P.TAS; else if (stil === K.BETON) T = sut % 2 ? (O || !bos ? P.BETON : P.BALKON) : P.BETON;
      if (T === undefined) continue; if (T === P.TASBALKON && (O || !bos || no < 0.45)) T = P.TAS;
      cephe.ekle(T, x, y, z, aci, s, renk[0], renk[1], renk[2], Math.floor(r() * 9973));
      const m = r(); if (m < 0.13) { const [kx, kz] = nokta((j + 0.5) * gw + (r() < 0.5 ? -1 : 1) * gw * 0.36, O); cephe.ekle(P.KLIMA, kx, y + 0.55, kz, aci, 1, 1, 1, 1, 1); } else if (m < 0.18 && f && T !== P.TASBALKON && T !== P.TAS && T !== P.TASKEMER) cephe.ekle(P.CAMASIR, x, y + (T === P.BALKON ? 1.2 : 0.35), z, aci, s * 0.8, 1, 1, 1, 1);
    }
    // gerçek adlar: her ad kendi yerine en yakın boş dükkâna, sığmayan çıkma tabelaya
    const yerli = new Map(); if (adlar) for (const [u, ad] of adlar.sort((m, n) => m[0] - n[0])) { const j0 = Math.min(aks - 1, Math.floor(u / gw)); let j = -1; for (let d = 0; d <= 3 && j < 0; d++) for (const s of [d, -d]) if (j < 0 && j0 + s >= 0 && j0 + s < aks && !yerli.has(j0 + s)) j = j0 + s; if (j >= 0) { yerli.set(j, ad); if (zem !== K.DUKKAN1 && zem !== K.DUKKAN2 && zem !== K.VITRIN) { const [x, z] = nokta((j + 0.5) * gw, 0); cephe.adli(P.TABELA_AD, x, taban - 0.02, z, aci, Math.min(1, gw / 3), ad); } } else if (bos) { const v = Math.floor(r() * 2), [x, z] = nokta(Math.max(0.2, Math.min(L - 0.2, j0 * gw + 0.12)), 0); cephe.adli(P.BAYRAK_AD, x, taban + zk + 0.55 + v * 0.75, z, aci, 1, ad); } }
    // dükkânlar
    if (zem === K.DUKKAN1 || zem === K.DUKKAN2 || zem === K.VITRIN) for (let j = 0; j < aks; j++) {
      const [x, z] = nokta((j + 0.5) * gw, 0), s = gw / 3, m = r(), ad = yerli.get(j), t0 = r(), t1 = Math.floor(r() * 64); ad ? cephe.adli(P.TABELA_AD, x, taban - 0.02, z, aci, s, ad) : cephe.ekle(P.TABELA, x, taban - 0.02, z, aci, s, t0, 1, 1, t1);
      if (m < 0.34 && bos) { const tr = TENTE[Math.floor(r() * TENTE.length)]; cephe.ekle(P.TENTE, x, taban, z, aci, s, tr[0], tr[1], tr[2], 1); } else if (m > 0.86 && !ad) cephe.ekle(P.KEPENK, x, taban + 0.05, z, aci, s, 1, 1, 1, 1);
      if (r() < 0.16 && bos) { const [bx, bz] = nokta(j * gw + 0.12, 0); cephe.ekle(P.BAYRAK, bx, taban + zk + 0.55 + r() * 0.6, bz, aci, 1, r(), 1, 1, Math.floor(r() * 64)); }
    }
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
    const kk = b.t === 1 ? K.KURSUN : (b.t === 2 || r() < 0.25) ? K.KIREMIT : K.DUZCATI, pr = b.t === 1 ? 0.4 : 0.7;
    const v2 = q.map(p => new THREE.Vector2(p[0], p[1])), uc = THREE.ShapeUtils.triangulateShape(v2, []), o = t.p.length / 3;
    for (const p of q) t.nokta(p[0], tepe, p[1], 0, 1, 0, p[0] / YZ, p[1] / YZ, BEYAZ, kk, tohum, 20);
    for (const [a, c, d] of uc) t.i.push(o + a, o + d, o + c);
    for (let i = 0; i < n; i++) duvar(q[i], q[(i + 1) % n], tepe - 0.02, tepe + pr, tas ? K.KESME : K.SIVA, 0.002, 0.012, 0.001, 0.012); // parapet
  }
  if (!egik && b.t !== 1 && A > 40) { const g = (u, v) => [mx + (r() - 0.5) * icR * u, mz + (r() - 0.5) * icR * v], E = () => { const [x, z] = g(1.1, 1.1); return [x, tepe, z]; }; for (let i = 0; i < 1 + r() * 3; i++) cephe.ekle(P.CANAK, ...E(), 2.6 + r() * 0.5, 1, 1, 1, 1, 1); if (r() < 0.5) cephe.ekle(P.BACA, ...E(), r() * 3, 1, ...renk, 1); if (r() < 0.35) { const v = r() < 0.5 ? [0.75, 0.75, 0.72] : [0.2, 0.32, 0.5]; cephe.ekle(P.DEPO, ...E(), 0, 1, ...v, 1); } }
  else if (egik && !kule) { const q0 = q[Math.floor(r() * n)]; cephe.ekle(P.BACA, mx + (q0[0] - mx) * 0.45, tepe + 0.6, mz + (q0[1] - mz) * 0.45, r() * 3, 1, ...renk, 1); if (r() < 0.6) cephe.ekle(P.CANAK, mx + (q0[0] - mx) * 0.3, tepe + 1, mz + (q0[1] - mz) * 0.3, 2.8, 1, 1, 1, 1, 1); }
  if (b.t === 1 && A > 60) cami(t, b, q, A, icR, mx, mz, tepe, taban, tohum, r);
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
