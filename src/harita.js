// Haritayı yükler ve "burada zemin kaç metre, deniz mi, köprü mü" sorularını yanıtlar.
export async function haritaYukle(ilerle = () => {}) {
  const [j, b, y, ad] = await Promise.all([
    fetch('./harita/bolge.json').then(r => r.json()),
    fetch('./harita/bolge.bin').then(r => r.arrayBuffer()),
    fetch('./harita/yuzey.bin').then(r => r.arrayBuffer()),
    fetch('./harita/isim.json').then(r => r.json()),
  ]);
  ilerle(); j.isimler = ad;
  return new Harita(j, b, y);
}

const yumusak = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Harita {
  constructor(j, bin, yuz) {
    this.yuz = yuz;
    Object.assign(this, j);
    const na = j.arazi.w * j.arazi.h, nk = j.kiyi.w * j.kiyi.h;
    this.yuk = Float32Array.from(new Int16Array(bin, 0, na), v => v / 100);
    this.kiy = Float32Array.from(new Int16Array(bin, na * 2, nk), v => v / 100);
    this.yes = new Uint8Array(bin, (na + nk) * 2, nk);
    [this.x0, this.z0, this.x1, this.z1] = j.sinir;
    for (const k of this.kopruler) {
      k.par = []; let L = 0;
      for (let i = 2; i < k.p.length; i += 2) {
        const ax = k.p[i - 2], az = k.p[i - 1], dx = k.p[i] - ax, dz = k.p[i + 1] - az, l = Math.hypot(dx, dz);
        k.par.push({ ax, az, dx: dx / l, dz: dz / l, l, bas: L }); L += l;
      }
      k.L = L;
    }
    this.korIz = new Map(); for (const k of this.koridor) for (let i = Math.floor((Math.min(k[0], k[2]) - k[4]) / 16); i <= (Math.max(k[0], k[2]) + k[4]) / 16; i++) for (let j = Math.floor((Math.min(k[1], k[3]) - k[4]) / 16); j <= (Math.max(k[1], k[3]) + k[4]) / 16; j++) { const n = i * 100003 + j; (this.korIz.get(n) || this.korIz.set(n, []).get(n)).push(k); }
    this.kal = this._iz(['bordur', 'kaldirim']); this.yay = this._iz(['yaya', 'carsi']); this._galataKur(); this._carsiKur();
    // Rıhtımdaki küçük yapılar iskele ve büfe: tek katlı
    for (const b of this.binalar) if (b.t !== 1 && b.t !== 4 && b.h > 4.6) { const p = b.p, n = p.length; let A = 0, x = 0, z = 0; for (let i = 0; i < n; i += 2) { const k = (i + 2) % n; A += p[i] * p[k + 1] - p[k] * p[i + 1]; x += p[i] * 2 / n; z += p[i + 1] * 2 / n; } if (Math.abs(A) / 2 < 1100 && this.kiyiya(x, z) < 34 && z > -60 && z < 330) b.h = 4.6; }
  }

  // Arazi ağının üçgenleriyle birebir aynı ara değer: yol şeritleri zemine tam oturur.
  zemin(x, z) {
    const { a, w, h } = this.arazi;
    const u = Math.min(w - 1.001, Math.max(0, (x - this.x0) / a)), v = Math.min(h - 1.001, Math.max(0, (z - this.z0) / a));
    const i = u | 0, j = v | 0, s = u - i, t = v - j, o = j * w + i, H = this.yuk;
    return s + t <= 1 ? H[o] + (H[o + 1] - H[o]) * s + (H[o + w] - H[o]) * t
      : H[o + w + 1] + (H[o + w] - H[o + w + 1]) * (1 - s) + (H[o + 1] - H[o + w + 1]) * (1 - t);
  }

  // Kıyıya uzaklık: karada artı, denizde eksi
  kiyiya(x, z) {
    const { a, w, h } = this.kiyi;
    const u = Math.min(w - 1.001, Math.max(0, (x - this.x0) / a)), v = Math.min(h - 1.001, Math.max(0, (z - this.z0) / a));
    const i = u | 0, j = v | 0, s = u - i, t = v - j, o = j * w + i, H = this.kiy;
    return (H[o] * (1 - s) + H[o + 1] * s) * (1 - t) + (H[o + w] * (1 - s) + H[o + w + 1] * s) * t;
  }

  yesil(x, z) {
    const { a, w, h } = this.kiyi, i = Math.round((x - this.x0) / a), j = Math.round((z - this.z0) / a);
    return i < 0 || j < 0 || i >= w || j >= h ? 0 : this.yes[j * w + i];
  }

  // Köprü tablasının yüksekliği; köprü üstünde değilse null
  kopru(x, z) {
    for (const k of this.kopruler) for (const s of k.par) {
      const px = x - s.ax, pz = z - s.az, t = px * s.dx + pz * s.dz;
      if (t < -0.5 || t > s.l + 0.5 || Math.abs(px * -s.dz + pz * s.dx) > k.w / 2) continue;
      return this.kopruY(k, s.bas + t);
    }
    return null;
  }
  kopruY(k, t) { return this.rihtim + (k.y - this.rihtim) * yumusak(0, k.rampa || 85, Math.min(t, k.L - t)); }
  // Galata Köprüsü'nün alt katı. u: yakın uçtan uzaklık, o: eksenden yana uzaklık
  _galataKur() {
    const k = this.kopruler.find(k => /Galata/.test(k.ad)); if (!k || k.par.length !== 1) return; k.y = 5.9; k.rampa = 76; const s = k.par[0], G = this.galata = { k, y: 1.3, u0: 58, kule: 13, on: 15.5, ic: 21.2, dis: 22.8, dis2: 24.4 }; G.u1 = k.L / 2 - 40 - G.kule;
    G.kiyi = [-1, 1].map(y => [0, 1].map(e => { let en = 20; for (let u = 5; u < 56; u += 0.5) { const t = e ? k.L - u : u, o = y * 22.8; if (this.kiyiya(s.ax + s.dx * t - s.dz * o, s.az + s.dz * t + s.dx * o) > 0.6) en = u; } return en; }));
    G.giris = (u, ts) => this.rihtim + 0.02 + (G.y - this.rihtim - 0.02) * Math.min(1, Math.max(0, (u - ts - 1.5) / 7));
  }
  // tramvay yolu ve orta refüj: yaya girmez
  kopruOrtasi(x, z) { const G = this.galata; if (!G) return false; const s = G.k.par[0], px = x - s.ax, pz = z - s.az, t = px * s.dx + pz * s.dz; return t > 40 && t < G.k.L - 40 && Math.abs(px * -s.dz + pz * s.dx) < 10; }
  altKat(x, z) {
    const G = this.galata; if (!G) return null; const k = G.k, s = k.par[0], px = x - s.ax, pz = z - s.az, t = px * s.dx + pz * s.dz, o = px * -s.dz + pz * s.dx, a = Math.abs(o); if (a > G.dis2 || a < 8 || t < 0 || t > k.L) return null;
    const e = t > k.L / 2 ? 1 : 0, u = e ? k.L - t : t; if (u >= G.u0 && u <= G.u1 && a <= G.dis) return G.y; const ts = G.kiyi[o > 0 ? 1 : 0][e]; return a >= G.ic && u >= ts - 1.5 && u <= G.u0 + 2 ? G.giris(u, ts) : null;
  }
  // y yüksekliğindeki biri alt katta mı
  altta(x, z, y) { if (y === undefined) return null; const a = this.altKat(x, z); if (a === null) return null; const k = this.kopru(x, z); return k === null ? (y < a + 2.2 ? a : null) : y < k - 1.6 ? a : null; }

  // Kapalıçarşı sokakları: { p, w, hs, r: tonozun yüksekliği, par, L, acik }
  _carsiKur() {
    const c = this.carsi; if (!c) return; let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < c.dis.length; i += 2) { a = Math.min(a, c.dis[i]); b = Math.max(b, c.dis[i]); d = Math.min(d, c.dis[i + 1]); e = Math.max(e, c.dis[i + 1]); } c.kutu = [a, d, b, e];
    c.sokak.forEach((s, no) => { s.no = no; s.r = s.w * 0.4; s.par = []; let L = 0; const p = s.p; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = Math.hypot(dx, dz); if (l < 0.01) continue; s.par.push({ ax: p[i - 2], az: p[i - 1], dx: dx / l, dz: dz / l, l, bas: L }); L += l; } s.L = L; });
  }
  carsida(x, z) { const c = this.carsi; if (!c || x < c.kutu[0] || x > c.kutu[2] || z < c.kutu[1] || z > c.kutu[3]) return false; const P = c.dis; let k = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if ((P[i + 1] > z) !== (P[j + 1] > z) && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) k = !k; return k; }
  // Sokağın eksenine göre yer: d yana uzaklık, t baştan uzaklık, u uçlara kalan
  carsiYer(s, x, z) { let en = null; s.par.forEach((q, i) => { const px = x - q.ax, pz = z - q.az, t = px * q.dx + pz * q.dz, son = i === s.par.length - 1, k = Math.max(i ? 0 : -1e9, Math.min(son ? 1e9 : q.l, t)), d = Math.hypot(px - q.dx * k, pz - q.dz * k), kk = Math.max(0, Math.min(q.l, t)), dc = Math.hypot(px - q.dx * kk, pz - q.dz * kk); if (!en || dc < en.dc) en = { d, dc, t: q.bas + k, u: Math.min(q.bas + k, s.L - q.bas - k), x: q.ax + q.dx * k, z: q.az + q.dz * k, q }; }); return en; }
  // Üstü örtülü çarşı sokağındaysa tavanın yüksekliği, değilse null
  carsiTavan(x, z) { const c = this.carsi; if (!c || x < c.kutu[0] - 2 || x > c.kutu[2] + 2 || z < c.kutu[1] - 2 || z > c.kutu[3] + 2) return null; let en = null; for (const s of c.sokak) { if (s.acik) continue; const e = this.carsiYer(s, x, z), W = s.w / 2; if (e.d > W || e.u < -0.1) continue; const y = this.zemin(e.x, e.z) + 0.05 + s.hs + s.r * Math.sqrt(1 - (e.d / W) ** 2); if (en === null || y > en) en = y; } return en; }

  // Yarım metrelik ızgarada yüzey izi: kaldırım (yüksek) ve yaya sokakları
  _iz(adlar) {
    const H = 0.5, w = this.kw = Math.ceil((this.x1 - this.x0) / H) + 1, n = Math.ceil((this.z1 - this.z0) / H) + 1, M = new Uint8Array((w * n >> 3) + 1);
    for (const ad of adlar) for (const t of this.karolar(ad)) for (let k = 0; k < t.i.length; k += 3) {
      const X = [], Z = []; for (let q = 0; q < 3; q++) { const o = t.i[k + q] * 2; X.push((t.x + t.p[o] / 100 - this.x0) / H); Z.push((t.z + t.p[o + 1] / 100 - this.z0) / H); }
      const f = (a, b, x, z) => (X[b] - X[a]) * (z - Z[a]) - (Z[b] - Z[a]) * (x - X[a]);
      for (let j = Math.ceil(Math.min(...Z)); j <= Math.max(...Z); j++) for (let i = Math.ceil(Math.min(...X)); i <= Math.max(...X); i++) { const a = f(0, 1, i, j), b = f(1, 2, i, j), c = f(2, 0, i, j); if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) { const o = j * w + i; M[o >> 3] |= 1 << (o & 7); } }
    }
    return M;
  }
  kaldirimda(x, z) { const o = Math.round((z - this.z0) * 2) * this.kw + Math.round((x - this.x0) * 2); return (this.kal[o >> 3] >> (o & 7)) & 1; }
  yayada(x, z) { const o = Math.round((z - this.z0) * 2) * this.kw + Math.round((x - this.x0) * 2); return (this.yay[o >> 3] >> (o & 7)) & 1; }
  karolar(ad) { return this.yuzeyler[ad].map(([x, z, p, np, i, ni]) => ({ x, z, p: new Uint16Array(this.yuz, p, np), i: np < 131000 ? new Uint16Array(this.yuz, i, ni) : new Uint32Array(this.yuz, i, ni) })); }
  halkalar([yer, boylar]) { let o = yer; return boylar.map(n => { const a = new Int32Array(this.yuz, o, n); o += n * 4; return a; }); }

  // Alt geçit: burada yol ne kadar aşağıda, üstü kapalı mı
  gecit(x, z) {
    let en = null; const l = this.korIz.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (!l) return null;
    for (const k of l) { const dx = k[2] - k[0], dz = k[3] - k[1], L = Math.hypot(dx, dz) || 1, px = x - k[0], pz = z - k[1], t = (px * dx + pz * dz) / L; if (t < -0.7 || t > L + 0.7 || Math.abs(px * dz - pz * dx) / L > k[4] + 0.05) continue; const u = Math.min(1, Math.max(0, t / L)), d = k[5] + (k[6] - k[5]) * u; if (!en || d > en.d) en = { d, kapali: k[7] }; }
    return en;
  }
  // Alt geçidin iki parçası arasındaki çizgi duvar değildir: iki yanı da geçidin içinde
  gecitIci(ax, az, bx, bz) { const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) return true; const x = (ax + bx) / 2, z = (az + bz) / 2, n = (bz - az) / L * 0.45, m = -(bx - ax) / L * 0.45; return !!(this.gecit(x + n, z + m) && this.gecit(x - n, z - m)); }
  // Oyuncunun bastığı yer: yolun, kaldırımın ya da alt geçidin üstü
  ayak(x, z, y) { const a = this.altta(x, z, y); if (a !== null) return a; return this.yuzey(x, z, y) + 0.05 + (this.kaldirimda(x, z) ? 0.13 : 0); }

  // Üstünde durulan yüzey. Denizde (köprü yoksa) deniz dibi. y verilirse alt geçidin içi de sayılır.
  yuzey(x, z, y) {
    const a = this.altta(x, z, y); if (a !== null) return a;
    if (y !== undefined) { const g = this.gecit(x, z); if (g) { const u = this.zemin(x, z); if (!g.kapali || y < u - 1.6) return u - g.d; } }
    const k = this.kopru(x, z), kara = this.kiyiya(x, z) > 0;
    if (k !== null) return kara ? Math.max(k, this.zemin(x, z)) : k;
    return kara ? this.zemin(x, z) : -4;
  }
}

export const metre = (geo, lat, lon) => [(lon - geo.lon0) * geo.mLon, -(lat - geo.lat0) * geo.mLat];
