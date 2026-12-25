// Cephe parçaları: pencere sövesi, balkon, denizlik, tente, tabela, klima, çatı eşyası.
// Bütün şehrin listesi bellekte durur; yalnız oyuncunun çevresindekiler çizilir.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, floor, mod, mix, step } from 'three/tsl';
import { Yigin, Kalip, parcaMat } from './yigin.js';
import { gece, sokakIsigi } from './ortak.js';
import { YaziAtlas, karma } from './isimler.js';

export const P = { SIVA: 0, TAS: 1, TASKEMER: 2, TASBALKON: 3, TUGLA: 4, AHSAP: 5, BETON: 6, BALKON: 7, KLIMA: 8, TENTE: 9, TABELA: 10, BAYRAK: 11, CANAK: 12, DEPO: 13, BACA: 14, CAMASIR: 15, KEPENK: 16, TABELA_AD: 17, BAYRAK_AD: 18, LEVHA: 19, KITABE: 20, HARF: 21 };
const ADLI = { 17: 0, 18: 1, 19: 2, 20: 3, 21: 4 }; // gerçek adla yazılan türler -> yazı biçimi
const HUC = 96, SINIR = { 0: 9000, 1: 9000, 2: 5000, 3: 5000, 4: 5000, 5: 4000, 6: 6000, 7: 5000, 8: 4000, 9: 2500, 10: 4500, 11: 1800, 12: 2500, 13: 1500, 14: 2500, 15: 1500, 16: 3000, 17: 256, 18: 256, 19: 64, 20: 64, 21: 64 };
const ADLAR = ['LOKANTA', 'KAHVE', 'BAKKAL', 'BÜFE', 'TERZİ', 'BALIKÇI', 'KUNDURA', 'ECZANE', 'KİTABEVİ', 'BAHARATÇI', 'MÜZİK ALETLERİ', 'SİMİT', 'BAKLAVA', 'LOKUM', 'NALBURİYE', 'ELEKTRİK', 'HIRDAVAT', 'AYDINLATMA', 'KUYUMCU', 'SAATÇİ', 'KIRTASİYE', 'TUHAFİYE', 'KUMAŞ', 'ZÜCCACİYE', 'KURUYEMİŞ', 'TURŞUCU', 'DÖNER', 'KEBAP SALONU', 'ÇAY OCAĞI', 'BERBER', 'OTEL', 'EMLAK', 'TELEFON', 'GÖZLÜKÇÜ', 'ÇANTA', 'AYAKKABI', 'OYUNCAK', 'PEYNİRCİ', 'ÇİÇEKÇİ', 'FIRIN', 'KASAP', 'MANAV', 'DÖVİZ', 'HALI KİLİM', 'ANTİKA', 'SAHAF', 'DENİZ MALZ.', 'POMPA', 'RULMAN', 'BOYA', 'ÇORBACI', 'PİDE LAHMACUN', 'BÖREKÇİ', 'KOKOREÇ', 'TATLICI', 'FOTOĞRAF', 'ÇİLİNGİR', 'TESİSAT', 'TÜTÜN', 'BALIK EKMEK', 'MEYHANE', 'PASTANE', 'BİJUTERİ', 'İPLİK DÜĞME'];
const ZEMIN = ['#a3201c', '#17324f', '#1d1d1f', '#e9e5da', '#1f5134', '#f0c419', '#5a2f1b', '#efefef', '#7a1420', '#23364a', '#f2efe6', '#c4571b'];

function tabelaDoku() { // 4 x 16 tabela
  const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  ADLAR.forEach((ad, i) => { const X = (i % 4) * 512, Y = Math.floor(i / 4) * 128, z = ZEMIN[(i * 7) % ZEMIN.length], ac = parseInt(z.slice(1, 3), 16) + parseInt(z.slice(3, 5), 16) > 330; x.fillStyle = z; x.fillRect(X, Y, 512, 128); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(X, Y + 110, 512, 18); x.fillStyle = ac ? (i % 3 ? '#a11d1a' : '#1c2430') : i % 4 ? '#f6f1e4' : '#f3c74a'; x.font = `${i % 2 ? 700 : 600} ${i % 5 === 0 ? 66 : 76}px "Archivo Variable", Arial`; x.fillText(ad, X + 256, Y + 60, 470); if (i % 6 === 2) { x.font = '500 22px "Archivo Variable", Arial'; x.fillText('Toptan ve perakende', X + 256, Y + 112, 400); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

// Bir pencere: x ortası 0, y katın tabanından, z dışarı. Ölçüler boyalı dokudaki pencereyle aynı yerde.
function pencere(k, { w, h, y, cer = 0xf1f0ec, sove = 0, kal = 0.07, bol = 2, denizlik = true, alin = 0, kemer = false, tas = 0, yatay = 0 }) {
  const c = new THREE.PlaneGeometry(w, h); k.ekle(c.translate(0, y + h / 2, 0.018), 0xffffff, 2);
  const K = 0.055, D = 0.045; k.kutu(K, h, D, -w / 2 + K / 2, y + h / 2, 0.03, cer, 1).kutu(K, h, D, w / 2 - K / 2, y + h / 2, 0.03, cer, 1).kutu(w, K, D, 0, y + K / 2, 0.03, cer, 1).kutu(w, K, D, 0, y + h - K / 2, 0.03, cer, 1);
  for (let i = 1; i < bol; i++) k.kutu(K * 1.1, h, D, -w / 2 + w * i / bol, y + h / 2, 0.032, cer, 1); if (yatay) k.kutu(w, K, D, 0, y + h * yatay, 0.032, cer, 1);
  if (sove) { k.kutu(sove, h + 0.02, kal, -w / 2 - sove / 2, y + h / 2, kal / 2, 0xffffff, tas).kutu(sove, h + 0.02, kal, w / 2 + sove / 2, y + h / 2, kal / 2, 0xffffff, tas); if (!kemer) k.kutu(w + sove * 2, sove * 1.15, kal, 0, y + h + sove * 0.55, kal / 2, 0xffffff, tas); }
  if (kemer) { const R = w / 2 + sove, N = 9; for (let i = 0; i < N; i++) { const a = Math.PI * (i + 0.5) / N, L = Math.PI * R / N; const g = new THREE.BoxGeometry(L * 0.98, sove, kal + (i === 4 ? 0.05 : 0)); g.rotateZ(a - Math.PI / 2).translate(Math.cos(a) * (R - sove / 2), y + h + Math.sin(a) * (R - sove / 2) * 0.9, kal / 2); k.ekle(g, 0xffffff, tas); } const g = new THREE.CircleGeometry(w / 2, 14, 0, Math.PI); g.scale(1, 0.9, 1).translate(0, y + h, 0.02); k.ekle(g, 0x2a2622, 2); }
  if (alin) k.kutu(w + sove * 2 + 0.22, 0.09, kal + 0.17, 0, y + h + sove + alin, (kal + 0.17) / 2, 0xffffff, tas).kutu(w + sove * 2 + 0.08, alin, kal + 0.05, 0, y + h + sove + alin / 2, (kal + 0.05) / 2, 0xf2f2f2, tas);
  if (denizlik) k.kutu(w + sove * 2 + 0.16, 0.07, 0.17, 0, y - 0.045, 0.085, 0xf4f1ea, tas);
  return k;
}
function demir(k, w, h, d, y, renk = 0x1b1c1e, ara = 0.13) { // çıkma ve korkuluk
  const n = Math.round(w / ara), m = Math.round(d / ara); for (let i = 0; i <= n; i++) k.kutu(0.018, h, 0.018, -w / 2 + w * i / n, y + h / 2, d, renk, 3); for (const s of [-1, 1]) for (let i = 1; i < m; i++) k.kutu(0.018, h, 0.018, s * w / 2, y + h / 2, d * i / m, renk, 3);
  for (const Y of [y + h, y + 0.08]) { k.kutu(w + 0.04, 0.045, 0.045, 0, Y, d, renk, 3); for (const s of [-1, 1]) k.kutu(0.045, 0.045, d, s * w / 2, Y, d / 2, renk, 3); }
}
function kaliplar() {
  const g = {}; let k;
  g[P.SIVA] = pencere(new Kalip(), { w: 1.36, h: 1.86, y: 0.98, sove: 0.11, kal: 0.07, yatay: 0.72 });
  g[P.TAS] = pencere(new Kalip(), { w: 1.17, h: 2.1, y: 0.42, cer: 0x4a3a2c, sove: 0.18, kal: 0.13, alin: 0.2, yatay: 0.74 });
  k = pencere(new Kalip(), { w: 1.17, h: 1.72, y: 0.42, cer: 0x4a3a2c, sove: 0.18, kal: 0.13, kemer: true, yatay: 0.98 }); k.kutu(0.2, 0.3, 0.26, 0, 2.86, 0.13, 0xffffff, 0); g[P.TASKEMER] = k;
  k = pencere(new Kalip(), { w: 1.17, h: 2.36, y: 0.16, cer: 0x4a3a2c, sove: 0.18, kal: 0.13, alin: 0.18, denizlik: false, yatay: 0.74 }); k.kutu(2.1, 0.14, 0.78, 0, 0.05, 0.39, 0xf2f0ea, 0); for (const s of [-0.75, 0.75]) k.kutu(0.17, 0.42, 0.5, s, -0.22, 0.25, 0xf2f0ea, 0); demir(k, 2.0, 0.9, 0.72, 0.12); g[P.TASBALKON] = k;
  g[P.TUGLA] = pencere(new Kalip(), { w: 1.22, h: 1.8, y: 0.76, sove: 0.15, kal: 0.09, kemer: true, tas: 1, yatay: 0.98 });
  k = pencere(new Kalip(), { w: 1.08, h: 2.0, y: 0.6, cer: 0xf3efe6, sove: 0.13, kal: 0.09, alin: 0.12, tas: 1, yatay: 0.5 }); g[P.AHSAP] = k;
  g[P.BETON] = pencere(new Kalip(), { w: 1.69, h: 1.42, y: 0.95, bol: 3, sove: 0.05, kal: 0.04 });
  k = pencere(new Kalip(), { w: 1.92, h: 2.2, y: 0.42, bol: 2, denizlik: false }); k.kutu(2.72, 0.16, 1.12, 0, 0.0, 0.56, 0xd8d5cc, 0); k.kutu(2.72, 0.32, 0.09, 0, 0.23, 1.08, 0xffffff, 0); for (const s of [-1.31, 1.31]) k.kutu(0.09, 0.32, 1.1, s, 0.23, 0.55, 0xffffff, 0); { const q = new Kalip(); demir(q, 2.6, 0.58, 1.08, 0.36, 0x2b2e31, 0.17); for (let i = 0; i < q.p.length; i += 3) k.p.push(q.p[i], q.p[i + 1], q.p[i + 2]); const o = k.n.length / 3; k.n.push(...q.n); k.r.push(...q.r); k.u.push(...q.u); k.i.push(...q.i.map(v => v + o)); } g[P.BALKON] = k;
  k = new Kalip(); k.kutu(0.82, 0.56, 0.3, 0, 0, 0.22, 0xd9d6cc, 1).sil(0.21, 0.21, 0.02, -0.12, 0, 0.375, 0x57564f, 1, 14, Math.PI / 2).kutu(0.05, 0.3, 0.34, -0.36, -0.33, 0.18, 0x77756f, 3).kutu(0.05, 0.3, 0.34, 0.36, -0.33, 0.18, 0x77756f, 3).kutu(0.04, 1.3, 0.04, 0.46, 0.5, 0.05, 0xcfccc2, 1); g[P.KLIMA] = k;
  k = new Kalip(); { const t = new THREE.PlaneGeometry(2.9, 1.42).rotateX(-1.18).translate(0, 2.86, 0.66); k.ekle(t, 0xffffff, 0); const a = new THREE.PlaneGeometry(2.9, 0.26).translate(0, 2.47, 1.32); k.ekle(a, 0xe2e2e2, 0); for (const s of [-1.4, 1.4]) k.kutu(0.03, 0.03, 1.3, s, 2.5, 0.65, 0x8a8a88, 3); } g[P.TENTE] = k;
  k = new Kalip(); k.kutu(2.86, 0.66, 0.16, 0, 3.32, 0.1, 0xffffff, 1); g[P.TABELA] = k;
  k = new Kalip(); k.kutu(0.09, 0.62, 0.95, 0, 0, 0.72, 0xffffff, 1).kutu(0.03, 0.03, 0.4, 0, 0.2, 0.15, 0x222222, 3); g[P.BAYRAK] = k;
  k = new Kalip(); { const d = new THREE.SphereGeometry(0.62, 14, 5, 0, 6.283, 0, 0.62).rotateX(1.1).translate(0, 0.72, -0.35); k.ekle(d, 0xd4d3ce, 1); k.sil(0.03, 0.03, 0.8, 0, 0.4, 0, 0x777777, 3, 6).kutu(0.03, 0.03, 0.55, 0, 0.98, 0.18, 0x777777, 3); } g[P.CANAK] = k;
  k = new Kalip(); k.sil(0.62, 0.62, 1.25, 0, 1.15, 0, 0xffffff, 0, 16).sil(0.62, 0.2, 0.16, 0, 1.85, 0, 0xffffff, 0, 16); for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) k.kutu(0.06, 0.55, 0.06, a, 0.27, b, 0x6b6a66, 3); g[P.DEPO] = k;
  k = new Kalip(); k.kutu(0.62, 1.7, 0.5, 0, 0.5, 0, 0xffffff, 0).kutu(0.78, 0.1, 0.66, 0, 1.38, 0, 0xcfc9bd, 1).sil(0.1, 0.09, 0.4, -0.14, 1.6, 0, 0x8a4a35, 1, 8).sil(0.1, 0.09, 0.4, 0.16, 1.6, 0, 0x8a4a35, 1, 8); g[P.BACA] = k;
  k = new Kalip(); k.kutu(2.3, 0.015, 0.015, 0, 0.5, 0.62, 0xdddddd, 1); [[-0.85, 0.5, 0.62, 0x9fb0c2], [-0.3, 0.42, 0.78, 0xe8e4da], [0.18, 0.38, 0.5, 0x7a3b3b], [0.62, 0.36, 0.7, 0x46566b], [0.98, 0.26, 0.42, 0xd8c9a6]].forEach(([X, w, h, c]) => k.kutu(w, h, 0.012, X, 0.5 - h / 2, 0.62, c, 1)); g[P.CAMASIR] = k;
  k = new Kalip(); for (let i = 0; i < 17; i++) k.kutu(2.56, 0.155, 0.05, 0, 0.12 + i * 0.165, 0.05, i % 2 ? 0x8d9294 : 0x9a9fa1, 3); k.kutu(0.09, 2.9, 0.12, -1.33, 1.45, 0.06, 0x6f7375, 3).kutu(0.09, 2.9, 0.12, 1.33, 1.45, 0.06, 0x6f7375, 3); g[P.KEPENK] = k;
  g[P.TABELA_AD] = g[P.TABELA]; g[P.BAYRAK_AD] = g[P.BAYRAK];
  k = new Kalip(); k.kutu(4.8, 0.6, 0.1, 0, 0, 0.1, 0xffffff, 1); g[P.LEVHA] = g[P.KITABE] = k;
  k = new Kalip(); k.ekle(new THREE.PlaneGeometry(8, 1).translate(0, 0.5, 0.04), 0xffffff, 1); g[P.HARF] = k;
  return g;
}

export class Cephe {
  constructor() { this.hc = new Map(); this.son = null; this.grup = new THREE.Group(); this.uzak = 230; this.adlar = []; this.adNo = new Map(); }
  // Gerçek adlı parça
  adli(tur, x, y, z, a, sx, ad) { let n = this.adNo.get(ad); if (n === undefined) { this.adNo.set(ad, n = this.adlar.length); this.adlar.push(ad); } this.ekle(tur, x, y, z, a, sx, 1, 1, 1, n); }
  // Bir parça kaydet
  ekle(tur, x, y, z, a, sx, r, g, b, tohum) { const k = Math.floor(x / HUC) * 10007 + Math.floor(z / HUC); let c = this.hc.get(k); if (!c) this.hc.set(k, c = { x: (Math.floor(x / HUC) + 0.5) * HUC, z: (Math.floor(z / HUC) + 0.5) * HUC, l: [] }); c.l.push(tur, x, y, z, a, sx, r, g, b, tohum); }
  kur() {
    for (const c of this.hc.values()) c.l = Float32Array.from(c.l);
    const m = parcaMat({ cift: true }), tm = this._tabelaMat(), g = kaliplar(); this.a0 = new YaziAtlas(8, 32, 512, 128); this.a1 = new YaziAtlas(2, 32, 1024, 128); const ta = this._adMat(this.a0, false), tl = this._adMat(this.a1, true); this.y = {};
    const golge = new Set([P.TASBALKON, P.BALKON, P.TENTE, P.BAYRAK, P.DEPO, P.BACA, P.KLIMA, P.CANAK]);
    for (const t in g) { const Y = this.y[t] = new Yigin(g[t].geo(), ADLI[t] !== undefined ? (+t <= P.BAYRAK_AD ? ta : tl) : +t === P.TABELA || +t === P.BAYRAK ? tm : m, SINIR[t], golge.has(+t)); Y.m.layers.set(1); this.grup.add(Y.m); }
    return this.grup;
  }
  _adMat(at, kes) {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, side: kes ? THREE.FrontSide : THREE.DoubleSide }), n = floor(attribute('ek', 'vec4').w), d = texture(at.t, vec2(mod(n, at.sx).add(uv().x).div(at.sx), float(1).sub(floor(n.div(at.sx)).add(uv().y.oneMinus()).div(at.sy))));
    m.colorNode = d.rgb; if (kes) { m.opacityNode = d.a; m.alphaTest = 0.45; } m.emissiveNode = d.rgb.mul(gece).mul(kes ? 0.8 : 1).add(sokakIsigi(d.rgb).mul(0.4)); return m;
  }
  _tabelaMat() {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, side: THREE.DoubleSide }), e = attribute('ek', 'vec4'), n = floor(e.w), t = tabelaDoku(), u = vec2(mod(n, 4).add(uv().x).div(4), float(1).sub(floor(n.div(4)).add(uv().y.oneMinus()).div(16)));
    const r = attribute('renk', 'vec4'), d = texture(t, u).rgb, c = mix(d, r.rgb, step(2.5, r.w)); m.colorNode = c; m.emissiveNode = c.mul(gece).mul(step(0.4, e.x)).mul(1.1).add(sokakIsigi(c).mul(0.4)); return m;
  }
  izle(p) {
    if (this.son && Math.hypot(p.x - this.son.x, p.z - this.son.z) < 22) return; this.son = { x: p.x, z: p.z };
    for (const t in this.y) this.y[t].bas();
    const yakin = [...this.hc.values()].map(c => [Math.hypot(c.x - p.x, c.z - p.z), c]).filter(q => q[0] < this.uzak + HUC * 0.7).sort((a, b) => a[0] - b[0]);
    // yakındaki gerçek adlar uzaklığa göre sıralanır, sığanlar yazı tahtasına çizilir
    const is = [[], []]; for (const [, c] of yakin) { const l = c.l; for (let i = 0; i < l.length; i += 10) { const b = ADLI[l[i]]; if (b === undefined) continue; const d = Math.hypot(l[i + 1] - p.x, l[i + 3] - p.z); if (d < 190) is[b > 1 ? 1 : 0].push([d, l[i + 9] * 8 + b, b, this.adlar[l[i + 9]]]); } }
    const AT = [this.a0, this.a1]; AT.forEach((a, i) => a.sec(is[i].sort((u, v) => u[0] - v[0]).map(q => q.slice(1))));
    for (const [, c] of yakin) { const l = c.l; for (let i = 0; i < l.length; i += 10) { const b = ADLI[l[i]]; if (b === undefined) continue; const n = AT[b > 1 ? 1 : 0].yer.get(l[i + 9] * 8 + b); if (n !== undefined) this.y[l[i]].koy(l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5], b === 4 ? l[i + 5] : 1, 1, 1, 1, 1, n); else if (!b) this.y[P.TABELA].koy(l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5], 1, 1, 1, 1, 1, karma(this.adlar[l[i + 9]]) % 64); } }
    for (const [, c] of yakin) { const l = c.l; for (let i = 0; i < l.length; i += 10) if (ADLI[l[i]] === undefined) this.y[l[i]].koy(l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5], 1, 1, l[i + 6], l[i + 7], l[i + 8], l[i + 9]); }
    for (const t in this.y) this.y[t].bitir();
  }
}
