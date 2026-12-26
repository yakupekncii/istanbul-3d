// Balıkçılar ve yayalar. Modeller Microsoft Rocketbox (MIT). Hareketler açılışta bir dokuya pişirilir, yüzlerce kişi az çizimle gösterilir.
import * as THREE from 'three/webgpu';
import { attribute, texture, textureLoad, vertexIndex, ivec2, int, vec3, float, floor, fract, mod, mix, sin, cos, normalize, transformNormalToView, uv, hash, varying, step, smoothstep, screenCoordinate, dot } from 'three/tsl';
import { Yigin, Kalip, parcaMat } from '../dunya/yigin.js';
import { BolgeIz } from '../dunya/bolgeler.js';
import { gece } from '../dunya/ortak.js';
import { rast } from '../dunya/dokular.js';

const KOK = import.meta.env.BASE_URL, HIZ = { dur: 2, tel: 1.7, balik: 2, otur: 1.3 };
export async function insanYukle() {
  const [j, bin] = await Promise.all([fetch(KOK + 'model/insan/kalabalik.json').then(r => r.json()), fetch(KOK + 'model/insan/kalabalik.bin').then(r => r.arrayBuffer())]), dl = new THREE.TextureLoader();
  const doku = await Promise.all(j.tip.map(t => dl.loadAsync(KOK + `doku/insan_${t.ad}.webp`))); for (const t of doku) { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; } return { j, bin, doku };
}
// Kemik matrislerinden köşe konumlarını hesapla: satır başına bir kare
function pisir(bin, t, harita) {
  const j = t;
  const { n, nb } = t, al = (K, [o, u]) => new K(bin, o, u), p = al(Float32Array, t.p), nr = al(Int8Array, t.nr), si = al(Uint8Array, t.si), sw = al(Uint8Array, t.sw), mat = al(Float32Array, t.mat), gi = al(Uint8Array, t.gi), u16 = al(Uint16Array, t.uv), H = THREE.DataUtils.toHalfFloat, poz = new Uint16Array(n * j.satir * 4), nor = new Uint8Array(n * j.satir * 4), b1 = H(1), M = new Float32Array(12);
  for (let k = 0; k < j.satir; k++) for (let i = 0; i < n; i++) {
    M.fill(0); for (let q = 0; q < 4; q++) { const w = sw[i * 4 + q] / 255; if (!w) continue; const o = (k * nb + si[i * 4 + q]) * 12; for (let e = 0; e < 12; e++) M[e] += mat[o + e] * w; }
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = nr[i * 4], b = nr[i * 4 + 1], c = nr[i * 4 + 2], o = (k * n + i) * 4; const X = M[0] * a + M[1] * b + M[2] * c, Y = M[4] * a + M[5] * b + M[6] * c, Z = M[8] * a + M[9] * b + M[10] * c, L = Math.hypot(X, Y, Z) || 1;
    poz[o] = H(M[0] * x + M[1] * y + M[2] * z + M[3]); poz[o + 1] = H(M[4] * x + M[5] * y + M[6] * z + M[7]); poz[o + 2] = H(M[8] * x + M[9] * y + M[10] * z + M[11]); poz[o + 3] = b1; nor[o] = (X / L * 0.5 + 0.5) * 255; nor[o + 1] = (Y / L * 0.5 + 0.5) * 255; nor[o + 2] = (Z / L * 0.5 + 0.5) * 255;
  }
  // giysi: x üst, y alt, z saç/örtü dokusu, w baş
  const giy = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const g = gi[i]; giy[i * 4] = g === 2 ? 1 : 0; giy[i * 4 + 1] = g === 1 ? 1 : 0; giy[i * 4 + 2] = g === 3 ? 1 : 0; giy[i * 4 + 3] = g === 0 ? 1 : 0; }
  const c = new OffscreenCanvas(384, 256).getContext('2d', { willReadFrequently: true }); c.drawImage(harita.image, 0, 0, 384, 256); const px = c.getImageData(0, 0, 384, 256).data, ort = [0, 0], say = [0, 0]; for (let i = 0; i < n; i++) { const g = gi[i] === 2 ? 0 : gi[i] === 1 ? 1 : -1; if (g < 0) continue; const o = (Math.min(255, u16[i * 2 + 1] >> 8) * 384 + Math.min(383, Math.floor(u16[i * 2] / 65536 * 384))) * 4; ort[g] += 0.3 * (px[o] / 255) ** 2.2 + 0.6 * (px[o + 1] / 255) ** 2.2 + 0.1 * (px[o + 2] / 255) ** 2.2; say[g]++; }
  const dt = (d, tip) => { const x = new THREE.DataTexture(d, n, j.satir, THREE.RGBAFormat, tip); x.needsUpdate = true; return x; };
  return { t, har: t.har, poz: dt(poz, THREE.HalfFloatType), nor: dt(nor, THREE.UnsignedByteType), harita, ort: ort.map((v, i) => Math.max(0.01, v / Math.max(1, say[i]))), taban: { position: new THREE.BufferAttribute(p, 3), uv: new THREE.BufferAttribute(u16, 2, true), giysi: new THREE.BufferAttribute(giy, 4) }, lod: t.lod.map(l => new THREE.BufferAttribute(al(Uint16Array, l), 1)) };
}
// tek tek seçilme payı; kadınlar toplamda daha çok
const PAY = { kapali: 0.55, ceketli: 0.9, hirkali: 0.7, sortlu: 1.25, miniEtekli: 1.3, pembeli: 1, etekli: 1.1, askili: 1.2, tisortlu: 1.1, elbiseli: 1.2, yesilli: 1.1, turistSort: 0.5, turistTisort: 0.7 }, KADIN = 0.63, TEN = new Set(['sortlu', 'miniEtekli', 'pembeli', 'etekli', 'askili', 'tisortlu', 'elbiseli', 'yesilli', 'turistSort', 'turistTisort']);
const renkler = l => l.map(c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; });
const UST = renkler(['#22252b', '#1d2a44', '#3a3d42', '#6b6f75', '#8a7a63', '#4b2f2a', '#5c1f24', '#2f4236', '#c9c5bb', '#33517a', '#7c8f9f', '#1a1a1c', '#a08a6a', '#584a60']), ALT = renkler(['#1f2a3d', '#2c3d58', '#17181b', '#3b3a38', '#5d5546', '#232327', '#3f5270']), ORTU = renkler(['#7a2f3a', '#28334f', '#c8b79c', '#1c1c1f', '#5f6b52', '#8f6f7d', '#d9d4c9', '#3f5f66']);
const CANLI = renkler(['#b3202d', '#f1ede4', '#1a1a1c', '#d9a02b', '#1f7a5c', '#e0697a', '#24427c', '#8fb8d8', '#d8c3a0', '#7b2d5b', '#e8e3d8', '#c4532d', '#3c3f46', '#5d8f8a']);
class Kalabalik {
  constructor(p, lod, en) {
    const g = new THREE.InstancedBufferGeometry(); for (const a in p.taban) g.setAttribute(a, p.taban[a]); g.setIndex(p.lod[lod]); const ek = ad => { const a = new THREE.InstancedBufferAttribute(new Float32Array(en * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(ad, a); return a; }; this.a = ek('yer'); this.b = ek('kar'); this.u = ek('ustR'); this.v = ek('altR'); this.har = p.har;
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 }), Y = attribute('yer', 'vec4'), K = attribute('kar', 'vec4'), U = attribute('ustR', 'vec4'), A = attribute('altR', 'vec4'), f = floor(K.x), say = floor(K.z), k0 = int(K.y.add(f)), k1 = int(K.y.add(mod(f.add(1), say))), vi = int(vertexIndex), oku = t => mix(textureLoad(t, ivec2(vi, k0)).xyz, textureLoad(t, ivec2(vi, k1)).xyz, fract(K.x));
    const c = cos(Y.w), s = sin(Y.w), don = v => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))), boy = hash(K.w.mul(7.7)).mul(0.11).add(0.94);
    m.positionNode = don(oku(p.poz).mul(boy)).add(Y.xyz); m.normalNode = normalize(varying(transformNormalToView(don(oku(p.nor).mul(2).sub(1)))));
    const t4 = texture(p.harita, uv()), tx = t4.rgb, gi = attribute('giysi', 'vec4'), lum = dot(tx, vec3(0.3, 0.6, 0.1)), boya = (r, o) => r.rgb.mul(lum.div(o).clamp(0.12, 2.3)), kumas = TEN.has(p.t.ad) ? smoothstep(1.12, 1.3, tx.r.div(tx.g.max(0.004))).mul(smoothstep(1.02, 1.15, tx.g.div(tx.b.max(0.004)))).mul(smoothstep(0.02, 0.05, tx.r)).oneMinus() : float(1); let r = mix(tx, boya(U, p.ort[0]), smoothstep(0.4, 0.6, gi.x).mul(U.w).mul(kumas)); r = mix(r, boya(A, p.ort[1]), smoothstep(0.4, 0.6, gi.y).mul(A.w).mul(kumas)); // çıplak kol ve bacak boyanmaz
    if (p.t.ad === 'kapali') { const en = tx.r.max(tx.g).max(tx.b), az = tx.r.min(tx.g).min(tx.b); r = mix(r, U.rgb.mul(1.15).mul(lum.mul(1.25)), smoothstep(0.3, 0.16, en.sub(az).div(en.max(0.02))).mul(smoothstep(0.1, 0.22, lum)).mul(smoothstep(0.4, 0.6, gi.z.add(gi.w)))); }
    const eser = fract(K.z), gur = fract(fract(screenCoordinate.x.mul(0.06711056).add(screenCoordinate.y.mul(0.00583715))).mul(52.9829189)); // eser: kameranın önündekiler erir
    m.colorNode = r; m.opacityNode = mix(float(1), t4.a, smoothstep(0.4, 0.6, gi.z)).mul(step(eser, gur.add(0.001))); m.roughnessNode = mix(float(0.86), float(0.58), gi.w); m.emissiveNode = r.mul(gece).mul(vec3(1, 0.68, 0.4)).mul(0.13);
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.castShadow = lod === 1 || lod === 0; this.m.receiveShadow = true; this.m.layers.set(1); this.g = g; g.instanceCount = 0; this.en = en; this.n = 0;
  }
  bas() { this.n = 0; }
  koy(o, har, kare, eser) { if (this.n >= this.en) return; const [s, c] = this.har[har], i = this.n * 4, a = this.a.array, b = this.b.array; a[i] = o.x; a[i + 1] = o.y; a[i + 2] = o.z; a[i + 3] = o.a; b[i] = ((kare % c) + c) % c; b[i + 1] = s; b[i + 2] = c + Math.min(0.98, eser); b[i + 3] = o.tohum; this.u.array.set(o.ur, i); this.v.array.set(o.ar, i); this.n++; }
  bitir() { this.g.instanceCount = this.n; this.m.visible = this.n > 0; if (this.n) for (const q of [this.a, this.b, this.u, this.v]) q.needsUpdate = true; }
}

// Turist kafilelerinin dolaştığı yerler: Sultanahmet, Kapalıçarşı, Mısır Çarşısı ve Yeni Cami, Galata Kulesi, Gülhane, Karaköy, Beyazıt
const GEZI = [[277, 1521, 330, 3], [-420, 980, 260, 3], [-190, 330, 230, 3], [59, -677, 200, 2], [560, 900, 260, 2], [-60, -330, 180, 1], [-600, 1090, 180, 1], [180, 300, 200, 2]], BAYRAK = [[0.85, 0.08, 0.08], [0.95, 0.75, 0.05], [0.05, 0.35, 0.8], [0.1, 0.6, 0.3], [0.95, 0.4, 0.05]];
export class Insanlar {
  constructor(v, h, carp) {
    Object.assign(this, { h, carp }); this.grup = new THREE.Group(); this.tipler = v.j.tip; this.k = v.j.tip.map((t, i) => { const p = pisir(v.bin, t, v.doku[i]); return [40, 90, 220].map((en, l) => new Kalabalik(p, l, en)); }); for (const k of this.k) for (const q of k) this.grup.add(q.m); this.gec = null; this.r = rast(1453); this.t = 0; this.yay = []; this.kaf = []; this.sabit = []; this.hedef = 110; this.carpan = 1; this.son = null; this._balikci(); { const k = new Kalip(); k.sil(0.011, 0.011, 1.45, 0, 2.3, 0, 0xd8d8d8, 3, 6).kutu(0.42, 0.27, 0.012, 0.21, 2.88, 0, 0xffffff, 0); this.by = new Yigin(k.geo(), parcaMat(), 6, true); this.by.m.layers.set(1); this.grup.add(this.by.m); } for (const k of h.kopruler) if (k.oturan) { this.sabit.push(...k.oturan); this.altK = k; }
  }
  _balikci() {
    const h = this.h, r = rast(34), pm = parcaMat(), olta = [], ip = [], kova = [], tab = [], M = (x, y, z, a, sy = 1) => { const m = new THREE.Matrix4().makeRotationY(a); m.elements[5] = sy; return m.setPosition(x, y, z); };
    const kisi = (x, y, z, a) => { const o = { x, y, z, a, tohum: Math.floor(r() * 9000), tip: Math.floor(r() * 2), har: 'balik', faz: r() * 12 }, S = Math.sin(a), C = Math.cos(a); if (r() < 0.13) { o.har = r() < 0.5 ? 'tel' : 'dur'; o.a += r() * 2 - 1; } this.sabit.push(o); const b = r() * 0.06, aa = a + (r() - 0.5) * 0.12, L = 3.72, X = x + Math.sin(aa) * L, Z = z + Math.cos(aa) * L; olta.push(M(x, y + b, z, aa)); ip.push(M(X, 0, Z, aa, y + 2.93 + b)); if (r() < 0.6) kova.push([x - C * 0.5 - S * 0.25, y, z + S * 0.5 - C * 0.25, r() * 6]); if (r() < 0.16) { const tx = x - S * 1.1 + C * 0.3, tz = z - C * 1.1 - S * 0.3; tab.push([tx, y, tz, a]); if (r() < 0.6) this.sabit.push({ x: tx, y: y - 0.02, z: tz, a, tohum: Math.floor(r() * 9000), tip: Math.floor(r() * 2), har: 'otur', faz: r() * 8 }); } };
    for (const k of h.kopruler) { const g = /Galata/.test(k.ad), l = k.korkuluk; for (let i = 0; i < l.length; i++) { const [x, y, z, a] = l[i], e = i % 4 < 2 ? -1 : 1, ox = -Math.cos(a) * e, oz = Math.sin(a) * e; let t = 0.35 + r() * 0.4; while (t < 2) { if (r() < (g ? 0.8 : 0.16)) { const X = x + Math.sin(a) * t - ox * 0.62, Z = z + Math.cos(a) * t - oz * 0.62; kisi(X, h.ayak(X, Z), Z, Math.atan2(ox, oz)); } t += g ? 0.95 + r() * 0.5 : 2; } } }
    // Karaköy ve Eminönü rıhtımı
    for (const [x0, z0, x1, z1] of [[-330, 60, -160, 200], [60, -330, 330, -180]]) for (let x = x0; x < x1; x += 2.4) for (let z = z0; z < z1; z += 2.4) { const d = h.kiyiya(x, z); if (d < 0.7 || d > 2.6 || r() > 0.3 || h.kopru(x, z) !== null || h.yolBul(x, z, 0.5, 6) || this.carp.daire(x, z, 0.5)) continue; const gx = h.kiyiya(x + 1.5, z) - h.kiyiya(x - 1.5, z), gz = h.kiyiya(x, z + 1.5) - h.kiyiya(x, z - 1.5); if (this.sabit.some(o => Math.hypot(o.x - x, o.z - z) < 1.4)) continue; kisi(x, h.ayak(x, z), z, Math.atan2(-gx, -gz)); }
    const say = (g, l, golge) => { const y = new Yigin(g, pm, Math.max(1, l.length), golge); for (const m of l) y.koyM(m, 1, 1, 1, 0); y.bitir(); y.m.layers.set(1); this.grup.add(y.m); };
    const eg = 0.5236, ok = new Kalip(); ok.sil(0.014, 0.004, 4, 0, 0.93 + 2 * Math.sin(eg), 0.2 + 2 * Math.cos(eg), 0x1a1c20, 3, 5, Math.PI / 2 - eg).sil(0.022, 0.022, 0.5, 0, 0.93 + 0.2 * Math.sin(eg), 0.2 + 0.2 * Math.cos(eg), 0x6d4a2c, 1, 6, Math.PI / 2 - eg).sil(0.045, 0.045, 0.08, 0.02, 0.95, 0.42, 0x8d9296, 3, 8, 0, Math.PI / 2); this.olta = this._yakin(ok.geo(), pm, olta, true); this.ip = this._yakin(new Kalip().kutu(0.007, 1, 0.007, 0, 0.5, 0, 0xc9d2d6, 1).geo(), pm, ip); const kr = [[0.75, 0.75, 0.72], [0.1, 0.25, 0.5], [0.6, 0.12, 0.08], [0.85, 0.7, 0.12], [0.1, 0.35, 0.2]]; const kv = new Yigin(new Kalip().sil(0.13, 0.17, 0.3, 0, 0.15, 0, 0xffffff, 0, 12).sil(0.15, 0.15, 0.01, 0, 0.29, 0, 0x4d6470, 3, 12).geo(), pm, Math.max(1, kova.length), true); for (const [x, y, z, a] of kova) kv.koy(x, y, z, a, 1, 1, 1, ...kr[Math.floor(r() * 5)], 0); kv.bitir(); kv.m.layers.set(1); this.grup.add(kv.m);
    say(new Kalip().kutu(0.36, 0.05, 0.3, 0, 0.44, 0, 0x2c5a8a, 1).kutu(0.03, 0.44, 0.03, -0.15, 0.22, 0.12, 0x999999, 3).kutu(0.03, 0.44, 0.03, 0.15, 0.22, 0.12, 0x999999, 3).kutu(0.03, 0.44, 0.03, -0.15, 0.22, -0.12, 0x999999, 3).kutu(0.03, 0.44, 0.03, 0.15, 0.22, -0.12, 0x999999, 3).geo(), tab.map(([x, y, z, a]) => M(x, y, z, a)), true);
  }
  _yakin(g, mat, l, golge) { const y = new Yigin(g, mat, Math.max(1, l.length), golge); y.m.layers.set(1); y.l = l; this.grup.add(y.m); return y; }
  _giydir(o) { // kişinin modeli ve giysi renkleri tohumundan gelir
    if (o.tt !== undefined) return; const r = rast(o.tohum * 131 + 7), T = this.tipler, balik = o.har === 'balik', er = balik || !o.sivil && o.har === 'otur' && r() < 0.6, kd = !er && r() < KADIN;
    let l = T.map((t, i) => i).filter(i => o.rehber ? T[i].har.bayrak : balik ? T[i].har.balik : o.kaf ? T[i].ad !== 'kapali' && !!T[i].kadin === kd && (kd || !T[i].har.balik || i % 2) : !!T[i].kadin === kd), top = l.reduce((s, i) => s + (PAY[T[i].ad] ?? 1), 0) * r(); o.tt = l.at(-1); for (const i of l) if ((top -= PAY[T[i].ad] ?? 1) <= 0) { o.tt = i; break; }
    const ad = T[o.tt].ad, sec = (L, k) => [...L[Math.floor(r() * L.length)], r() < k ? 0.93 : 0]; o.ur = ad === 'kapali' ? sec(ORTU, 0) : T[o.tt].kadin || o.kaf ? sec(CANLI, 0.68) : sec(UST, 0.72); if (ad === 'kapali') o.ur[3] = 0; o.ar = sec(ALT, ad === 'elbiseli' || ad === 'miniEtekli' ? 0 : 0.6);
  }
  yurunur(x, z) { const h = this.h; if (h.kopruOrtasi(x, z)) return false; return (h.kaldirimda(x, z) || h.yayada(x, z)) && h.gecit(x, z) === null && (h.kiyiya(x, z) > 1.6 || h.kopru(x, z) !== null); }
  _acik(ax, az, bx, bz) { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.6); for (let i = 1; i <= n; i++) if (!this.yurunur(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; const y = this.h.yuzey(ax, az) + 0.6; return this.carp.isin(ax, y, az, bx, y, bz) >= 1 && !this.carp.daire(bx, bz, 0.5); }
  // Yaya geçitlerinin iki kaldırım ucu. Karşıya yalnız buradan geçilir.
  _gecitKur() {
    this.gec = new BolgeIz(64);
    for (const veri of this.h.cizgiGecit) this.gec.ekle(veri[0], veri[1], { veri, hazir: false, g: null });
  }
  * _gecitYakin(o) {
    // Geçit geometrisinin yürünebilirliği yalnızca bir yaya yaklaştığında hesaplanır.
    for (const k of this.gec.yakin(o.x, o.z, 30)) {
      const [x, z, dx, dz, w, yi, L] = k.veri;
      if (Math.abs(x - o.x) > 30 || Math.abs(z - o.z) > 30) continue;
      if (!k.hazir) {
        k.hazir = true;
        const uc = e => { for (let d = w / 2 - 0.4; d < w / 2 + 5; d += 0.3) { const X = x - dz * d * e, Z = z + dx * d * e; if (this.yurunur(X, Z) && this.yurunur(X - dz * 0.7 * e, Z + dx * 0.7 * e)) return [X - dz * 0.5 * e, Z + dx * 0.5 * e]; } return null; };
        const a = uc(1), b = uc(-1); if (a && b) {
          const sap = [a, b].every(([X, Z]) => [-1.1, 1.1].every(q => this.yurunur(X + dx * q, Z + dz * q))) ? 2.2 : 0;
          k.g = { sap, x, z, dx, dz, w, uc: [a, b], isik: (this.isaret?.yolIsik.get(yi) || []).filter(u => Math.abs(u.L - L) < 14) };
        }
      }
      if (k.g) yield k.g;
    }
  }
  _gecilir(g, arabalar) { if (g.isik.length) { if (!g.isik.every(u => this.isaret.durum(u) === 2)) return false; } for (const c of arabalar) { const ex = c.x - g.x, ez = c.z - g.z, d = Math.hypot(ex, ez); if (d > 38) continue; if (d < g.w / 2 + 2.5) { if (c.v > 0.4) return false; continue; } if (c.v > 0.8 && -(ex * Math.sin(c.a) + ez * Math.cos(c.a)) / d > 0.6 && d < 6 + c.v * 3) return false; } return true; }
  _hedefSec(o) {
    const r = this.r; if (!this.gec) this._gecitKur();
    if (r() < 0.45 && !(o.gecS > this.t)) for (const g of this._gecitYakin(o)) { const i = Math.hypot(g.uc[0][0] - o.x, g.uc[0][1] - o.z) < Math.hypot(g.uc[1][0] - o.x, g.uc[1][1] - o.z) ? 0 : 1, a = g.uc[i], sap = (r() - 0.5) * g.sap, X = a[0] + g.dx * sap, Z = a[1] + g.dz * sap; if (!this._acik(o.x, o.z, X, Z)) continue; o.hx = X; o.hz = Z; o.g = { g, i, asama: 0, sap }; return true; }
    for (let k = 0; k < 10; k++) { const a = o.a + (r() - 0.5) * (k < 5 ? 1.1 : 5.5), L = (k < 7 ? 7 : 2.5) + r() * (k < 7 ? 15 : 4), x = o.x + Math.sin(a) * L, z = o.z + Math.cos(a) * L; if (this._acik(o.x, o.z, x, z)) { o.hx = x; o.hz = z; return true; } } o.bek = 1 + r() * 2; return false;
  }
  _dogur(p, yakin) { const r = this.r; for (let k = 0; k < 14; k++) { const a = r() * 6.283, d = (yakin ? 8 : 62) + r() * (yakin ? 110 : 60), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (!this.yurunur(x, z) || this.carp.daire(x, z, 0.5) || (this.h.kopru(x, z) === null && this.h.kiyiya(x, z) < 3)) continue; const y = this.h.ayak(x, z), g = r() < 0.4 ? 2 : 1, dur = r() < 0.2, aa = r() * 6.283; for (let i = 0; i < g; i++) { const X = x + Math.cos(aa) * 0.62 * i, Z = z - Math.sin(aa) * 0.62 * i; if (this.carp.daire(X, Z, 0.4)) continue; this.yay.push({ x: X, z: Z, y, a: dur && i ? aa + Math.PI : aa, v: 0, hv: 1.05 + r() * 0.5, tohum: Math.floor(r() * 9000), faz: r() * 20, bek: dur ? 20 + r() * 40 : 0, tel: r() < 0.12, kac: 0 }); } return; } }
  // Kafile: önde bayraklı rehber yürür, turistler izinden gelir; rehber durunca çevresinde toplanıp dinlerler
  _kafDogur(p, yakin) {
    const r = this.r; for (let k = 0; k < 24; k++) {
      const a = r() * 6.283, d = (yakin ? 14 : 60) + r() * (yakin ? 80 : 55), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (!this.yurunur(x, z) || this.carp.daire(x, z, 1) || this.h.kiyiya(x, z) < 4 || this.h.kopru(x, z) !== null || this.kaf.some(K => Math.hypot(K.l.x - x, K.l.z - z) < 35)) continue; let ac = 0; for (let i = 0; i < 8; i++) if (this.yurunur(x + Math.sin(i * 0.785) * 2.4, z + Math.cos(i * 0.785) * 2.4)) ac++; if (ac < 6) continue;
      const yon = r() * 6.283, kisi = (X, Z, ek) => ({ x: X, z: Z, y: this.h.ayak(X, Z), a: yon, v: 0, hv: 0.82, tohum: Math.floor(r() * 9000), faz: r() * 20, bek: 0, kac: 0, ...ek }), l = kisi(x, z, { rehber: 1, gecS: 1e9, bek: r() < 0.5 ? 12 + r() * 14 : 0 }), K = { l, u: [], iz: [], renk: BAYRAK[Math.floor(r() * BAYRAK.length)] }; l.kaf = K; for (let i = 0; i < 40; i++) K.iz.push([x - Math.sin(yon) * i * 0.4, z - Math.cos(yon) * i * 0.4]);
      const n = 9 + Math.floor(r() * 8); for (let i = 0; i < n; i++) { const s = (i % 3 - 1) * 0.85 + (r() - 0.5) * 0.35, g = 2 + Math.floor(i / 3) * 1.15 + r() * 0.4, X = x - Math.sin(yon) * g + Math.cos(yon) * s, Z = z - Math.cos(yon) * g - Math.sin(yon) * s; if (!this.yurunur(X, Z) || this.carp.daire(X, Z, 0.35)) continue; K.u.push(kisi(X, Z, { kaf: K, s, g, sira: i, tel: r() < 0.22 })); } if (K.u.length < 5) continue; this.kaf.push(K); return;
    }
  }
  _kafile(dt, p) {
    let en = 0; for (const [x, z, R, n] of GEZI) if (Math.hypot(p.x - x, p.z - z) < R) en = Math.max(en, n); const ilk = !this.kafIlk || Math.hypot(p.x - this.kafIlk.x, p.z - this.kafIlk.z) > 150; if (ilk) { this.kaf.length = 0; for (let i = 0; i < en; i++) this._kafDogur(p, true); } this.kafIlk = { x: p.x, z: p.z }; this.kaf = this.kaf.filter(K => Math.hypot(K.l.x - p.x, K.l.z - p.z) < 150); if (!ilk && this.kaf.length < en && this.r() < dt) this._kafDogur(p);
    for (const K of this.kaf) {
      const l = K.l, q = K.iz[0]; if (Math.hypot(l.x - q[0], l.z - q[1]) > 0.4) { K.iz.unshift([l.x, l.z]); if (K.iz.length > 60) K.iz.pop(); } K.t = (K.t ?? 15 + this.r() * 20) - dt; if (K.t < 0 && !(l.bek > 0)) { l.bek = 16 + this.r() * 16; K.t = 45 + this.r() * 40; } const dur = l.bek > 0 && l.v < 0.2;
      if (dur && !K.topla) { K.topla = 1; let sx = 0, sz = 0; for (const o of K.u) { sx += o.x - l.x; sz += o.z - l.z; } K.ya = Math.atan2(sx, sz); } else if (!dur) K.topla = 0; if (dur) { l.hx = undefined; l.don = K.ya; const f = (K.ya - l.a + Math.PI * 5) % (Math.PI * 2) - Math.PI; l.a += f * Math.min(1, dt * 2.5); }
      for (const o of K.u) {
        this._giydir(o); let X, Z; if (dur) { const sat = Math.floor(o.sira / 6), a = K.ya + (o.sira % 6 - 2.5) * 0.42 + sat * 0.2, R = 1.9 + sat * 0.95; X = l.x + Math.sin(a) * R; Z = l.z + Math.cos(a) * R; } else { const i = Math.min(K.iz.length - 2, Math.round(o.g / 0.4)), A = K.iz[i], B = K.iz[i + 1], L = Math.hypot(A[0] - B[0], A[1] - B[1]) || 1, dx = (A[0] - B[0]) / L, dz = (A[1] - B[1]) / L; X = A[0] + dz * o.s; Z = A[1] - dx * o.s; if (!this.yurunur(X, Z)) { X = A[0]; Z = A[1]; } }
        const ex = X - o.x, ez = Z - o.z, d = Math.hypot(ex, ez), hz = d < 0.3 ? 0 : Math.min(2.1, dur ? 0.9 : 0.55 + d * 0.55); o.v += (hz - o.v) * Math.min(1, dt * 4); const don = d < 0.35 ? Math.atan2(l.x - o.x, l.z - o.z) : Math.atan2(ex, ez), f = (don - o.a + Math.PI * 5) % (Math.PI * 2) - Math.PI; o.a += f * Math.min(1, dt * 4); const ax = o.x, az = o.z; if (d > 0.05) { const k = Math.min(1, o.v * dt / d); o.x += ex * k; o.z += ez * k; }
        for (const w of K.u) { if (w === o) continue; const wx = o.x - w.x, wz = o.z - w.z, D = Math.hypot(wx, wz); if (D < 0.6 && D > 0.01) { o.x += wx / D * (0.6 - D) * 0.25; o.z += wz / D * (0.6 - D) * 0.25; } } const c = this.carp.daire(o.x, o.z, 0.28, o.y + 0.5); if (c) { o.x += c[0]; o.z += c[1]; } if (!this.yurunur(o.x, o.z) && this.yurunur(ax, az)) { o.x = ax; o.z = az; } const u = Math.hypot(o.x - p.x, o.z - p.z); if (u < 0.6 && u > 0.01 && p.v !== undefined) { o.x += (o.x - p.x) / u * (0.6 - u); o.z += (o.z - p.z) / u * (0.6 - u); }
        o.y += (Math.max(0.5, this.h.ayak(o.x, o.z)) - o.y) * Math.min(1, dt * 12); o.faz += o.v > 0.15 ? o.v / this.tipler[o.tt].adim * 32 * dt : dt * (o.tel ? HIZ.tel : HIZ.dur);
      }
    }
  }
  guncelle(dt, p, arabalar) { // arabalar: oyuncunun arabası ve trafik
    this.t += dt; const h = this.h, hedef = Math.round(this.hedef * this.carpan), l = this.yay; if (!this.ilk || Math.hypot(p.x - this.ilk.x, p.z - this.ilk.z) > 150) { l.length = 0; for (let i = 0; i < hedef; i++) this._dogur(p, true); } this.ilk = { x: p.x, z: p.z }; for (let i = 0; i < 2 && l.length < hedef; i++) this._dogur(p);
    this._kafile(dt, p); this.yolda = []; for (let i = l.length + this.kaf.length - 1; i >= 0; i--) {
      const o = i < l.length ? l[i] : this.kaf[i - l.length].l, d = Math.hypot(o.x - p.x, o.z - p.z); if (i < l.length && (d > 135 || l.length > hedef + 3)) { l.splice(i, 1); continue; }
      this._giydir(o); const kal = h.kaldirimda(o.x, o.z), G = o.g;
      // yoldaysa ya da araba kaldırıma çıktıysa kenara kaç
      for (const c of arabalar) { if (Math.abs(c.x - o.x) > 14 || Math.abs(c.z - o.z) > 14) continue; const S = Math.sin(c.a), C = Math.cos(c.a), dx = o.x - c.x, dz = o.z - c.z, f = dx * S + dz * C, s = dx * C - dz * S, en = (c.T ? c.T.W / 2 : 0.92) + 0.42, bo = (c.T ? c.T.L / 2 : 2.35) + 0.42;
        if (c.v > 1.5 && f > 0 && f < 3 + c.v * 1.1 && Math.abs(s) < 1.7 && (!kal || h.kaldirimda(c.x, c.z))) { const dn = e => this.yurunur(o.x + C * e * 1.6, o.z - S * e * 1.6), e = (s >= 0 ? 1 : -1) * (dn(s >= 0 ? 1 : -1) || !dn(s >= 0 ? -1 : 1) ? 1 : -1); o.kac = 0.5; o.a = Math.atan2(C * e, -S * e); }
        if (Math.abs(f) < bo && Math.abs(s) < en) { const df = bo - Math.abs(f), ds = en - Math.abs(s), k = Math.min(1, dt * 9), F = df < ds ? Math.sign(f) * df * k : 0, Y = df < ds ? 0 : Math.sign(s) * ds * k; o.x += S * F + C * Y; o.z += C * F - S * Y; if (o.v > 0.3 && c.v < 1) o.a += Math.sign(s || 1) * dt * 1.6; if (o.bek > 0 && c.v < 1) o.bek = 0; } }
      let hz = 0; if (o.kac > 0) { o.kac -= dt; hz = 3.6; if (!G) o.hx = undefined; } else if (o.bek > 0) { o.bek -= dt; o.hx = undefined; o.g = null; } else {
        if (G && G.asama === 1) { const [X, Z] = G.g.uc[G.i]; o.don = Math.atan2(G.g.x - X, G.g.z - Z); if ((G.b = (G.b || 0) + dt) > 0.7 && this._gecilir(G.g, arabalar)) { const u = G.g.uc[1 - G.i]; G.asama = 2; o.hx = u[0] + G.g.dx * G.sap; o.hz = u[1] + G.g.dz * G.sap; } else if (G.b > 60) { o.g = null; o.gecS = this.t + 30; o.hx = undefined; } }
        else if (o.hx === undefined || Math.hypot(o.hx - o.x, o.hz - o.z) < (o.g ? 0.2 : 0.5)) { if (G && G.asama === 0) G.asama = 1; else { if (G) { o.g = null; o.gecS = this.t + 40; } if (this.r() < 0.05) o.bek = 3 + this.r() * 8; else this._hedefSec(o); } }
        if (o.hx !== undefined && !(o.bek > 0) && o.g?.asama !== 1) { hz = o.g?.asama === 2 ? Math.max(1.45, o.hv * 1.15) : o.hv; o.don = Math.atan2(o.hx - o.x, o.hz - o.z); } if (o.don !== undefined) { const f = (o.don - o.a + Math.PI * 5) % (Math.PI * 2) - Math.PI; o.a += f * Math.min(1, dt * 4); if (Math.abs(f) > 1.1) hz *= 0.25; } }
      o.v += (hz - o.v) * Math.min(1, dt * 5); const ex = o.x, ez = o.z; o.x += Math.sin(o.a) * o.v * dt; o.z += Math.cos(o.a) * o.v * dt; const q = this.carp.daire(o.x, o.z, 0.3, o.y + 0.5); if (q) { o.x += q[0]; o.z += q[1]; if (!o.g) o.hx = undefined; } const u = Math.hypot(o.x - p.x, o.z - p.z); if (u < 0.6 && u > 0.01 && p.v !== undefined) { o.x += (o.x - p.x) / u * (0.6 - u); o.z += (o.z - p.z) / u * (0.6 - u); }
      // kaldırımdan yola inme; bir şekilde inmişse en yakın kaldırıma dön
      if (o.g?.asama !== 2) { if (!this.yurunur(o.x, o.z)) { if (this.yurunur(ex, ez)) { o.x = ex; o.z = ez; o.v = 0; o.g = null; o.hx = undefined; o.a += 0.7; } else if (!(o.ara > this.t)) { o.ara = this.t + 0.5; arama: for (let R = 0.6; R < 14; R += 0.8) for (let k = 0; k < 12; k++) { const X = o.x + Math.sin(k * 0.5236) * R, Z = o.z + Math.cos(k * 0.5236) * R; if (this.yurunur(X, Z)) { o.hx = X; o.hz = Z; o.g = null; o.bek = 0; break arama; } } } } }
      const yy = Math.max(0.5, h.ayak(o.x, o.z)); o.y += (yy - o.y) * Math.min(1, dt * 12); o.faz += o.v > 0.15 ? o.v / this.tipler[o.tt].adim * 32 * dt : dt * (o.tel ? HIZ.tel : HIZ.dur); if (!h.kaldirimda(o.x, o.z)) this.yolda.push({ x: o.x, z: o.z, y: o.y, r: 0.55, dx: Math.sin(o.a), dz: Math.cos(o.a), v: o.v });
    }
  }
  ciz(p) {
    for (const k of this.k) for (const q of k) q.bas(); if (!this.son || Math.hypot(p.x - this.son.x, p.z - this.son.z) > 12) { this.son = { x: p.x, z: p.z }; this.yak = this.sabit.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 210); for (const [y, R] of [[this.olta, 190], [this.ip, 70]]) { y.bas(); for (const m of y.l) if (Math.hypot(m.elements[12] - p.x, m.elements[14] - p.z) < R) y.koyM(m, 1, 1, 1, 0); y.bitir(); } }
    const { kam, bas } = this.bakis || {}, L = kam ? Math.hypot(bas.x - kam.x, bas.z - kam.z) : 0, S = kam ? (bas.x - kam.x) / (L || 1) : 0, C = kam ? (bas.z - kam.z) / (L || 1) : 0, K = kam || p;
    const koy = (o, har, faz) => { const d = Math.hypot(o.x - K.x, o.z - K.z); let e = 0; if (kam && d < 14) { const dx = o.x - kam.x, dz = o.z - kam.z, f = dx * S + dz * C, y = Math.abs(dx * C - dz * S); if (f > -1 && f < L - 0.8) e = Math.min(1, Math.max(0, (1.25 - y) / 0.45)); e = Math.max(e, Math.min(1, Math.max(0, (1.7 - d) / 0.7))); } o.es = (o.es ?? e) + (e - (o.es ?? e)) * 0.18; if (o.es > 0.95) return; this._giydir(o); this.k[o.tt][d < 10 ? 0 : d < 30 ? 1 : 2].koy(o, har, faz, o.es); };
    if (this.altK) { const k = this.altK, G = this.h.galata, dt = Math.min(0.1, Math.max(0, this.t - (this.altT ?? this.t))); this.altT = this.t; for (const o of k.altYol) { if (o.u > o.u1) o.yon = -1; else if (o.u < o.u0 + 6) o.yon = 1; o.u += o.yon * o.hv * dt; o.faz = (o.faz || 0) + (this._giydir(o), o.hv / this.tipler[o.tt].adim) * 32 * dt; const A = o.u < G.u0 + 4 ? Math.max(o.a, 22.6) - (o.u > G.u0 + 1 ? (o.u - G.u0 - 1) / 3 * (Math.max(o.a, 22.6) - o.a) : 0) : o.a, t = o.e ? k.L - o.u : o.u, [x, z] = k.yer(t, o.s * A), s = k.par[0], q = o.yon * (o.e ? -1 : 1); if (Math.hypot(x - p.x, z - p.z) < 0.7 && p.v !== undefined && Math.abs(p.y - G.y) < 1) { o.u -= o.yon * o.hv * dt; o.faz -= o.hv / this.tipler[o.tt].adim * 32 * dt; } o.x = x; o.z = z; o.y = this.h.ayak(x, z, 1.7); const h = Math.atan2(s.dx * q, s.dz * q); o.a2 = h; if (Math.hypot(x - K.x, z - K.z) < 170) koy({ __proto__: o, a: h }, 'yuru', o.faz); } }
    for (const o of this.yay) koy(o, o.v > 0.15 ? 'yuru' : o.tel ? 'tel' : 'dur', o.faz); this.by.bas(); for (const K_ of this.kaf) { const l = K_.l, S_ = Math.sin(l.a), C_ = Math.cos(l.a), X = -0.27, Z = 0.16; koy(l, l.v > 0.15 ? 'bayrak' : 'bayrakDur', l.faz); this.by.koy(l.x + X * C_ + Z * S_, l.y, l.z - X * S_ + Z * C_, l.a, 1, 1, 1, ...K_.renk, 0); for (const o of K_.u) koy(o, o.v > 0.15 ? 'yuru' : o.tel ? 'tel' : 'dur', o.faz); } this.by.bitir(); for (const l of [this.yak, this.gemide || []]) for (const o of l) koy(o, o.har, o.faz + this.t * (HIZ[o.har] || 2)); for (const k of this.k) for (const q of k) q.bitir();
  }
}
