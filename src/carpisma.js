// Bina duvarları ve köprü korkulukları için 2 boyutlu, ızgaralı çarpışma.
import { simgeDuvar, meydanDuvar } from './dunya/simge.js';
const HUCRE = 12;
export class Carpisma {
  constructor(harita) {
    this.h = harita; this.iz = new Map(); this.damga = 0;
    for (const b of harita.binalar) {
      const p = b.p, n = p.length;
      let taban = Infinity;
      for (let i = 0; i < n; i += 2) taban = Math.min(taban, harita.zemin(p[i], p[i + 1]));
      const sd = simgeDuvar(b); if (sd) { for (const s of sd) this.ekle(...s, taban + 12); continue; }
      for (let i = 0; i < n; i += 2) this.ekle(p[i], p[i + 1], p[(i + 2) % n], p[(i + 3) % n], taban + b.h);
    }
    for (const s of meydanDuvar()) this.ekle(...s, harita.zemin(s[0], s[1]) + 5);
    this.altGecitEkle(); this._galata();
    for (const k of harita.kopruler) for (const s of k.par) for (const y of [-1, 1]) {
      const o = (k.w / 2 - 0.4) * y, ADIM = 6;
      for (let t = 0; t < s.l; t += ADIM) {
        const u = Math.min(s.l, t + ADIM), ax = s.ax + s.dx * t - s.dz * o, az = s.az + s.dz * t + s.dx * o, bx = s.ax + s.dx * u - s.dz * o, bz = s.az + s.dz * u + s.dx * o;
        if (harita.kiyiya((ax + bx) / 2, (az + bz) / 2) < 2) this.ekle(ax, az, bx, bz, k.y + 1.1, harita.kopruY(k, s.bas + t) - 0.8);
      }
    }
  }
  _galata() { // alt katın korkulukları ve dükkân önleri
    const h = this.h, G = h.galata; if (!G) return; const k = G.k, s = k.par[0]; for (const y of [1, -1]) for (const e of [0, 1]) { const ts = G.kiyi[y > 0 ? 1 : 0][e], P = (u, a) => { const t = e ? k.L - u : u, o = a * y; return [s.ax + s.dx * t - s.dz * o, s.az + s.dz * t + s.dx * o]; }, d = (u0, a0, u1, a1, ust = 2.5) => { const n = Math.ceil(Math.hypot(u1 - u0, a1 - a0) / 8); for (let i = 0; i < n; i++) this.ekle(...P(u0 + (u1 - u0) * i / n, a0 + (a1 - a0) * i / n), ...P(u0 + (u1 - u0) * (i + 1) / n, a0 + (a1 - a0) * (i + 1) / n), ust, undefined, 1); };
      const U = G.u0 + 2, D = G.dis - 0.12, E = G.dis2 - 0.12; d(ts + 1.2, E, U, E); d(U, E, U, D); d(U, D, G.u1, D); d(ts + 1.2, G.ic + 0.1, G.u0, G.ic + 0.1); d(G.u0, G.ic + 0.1, G.u0, G.on); d(G.u0, G.on + 0.1, G.u1, G.on + 0.1, 3.9); d(G.u1, G.on, G.u1, G.dis, 3.9); }
  }
  altGecitEkle() { // alt geçidin yan duvarları
    const h = this.h; for (const l of h.halkalar(h.altKenar)) for (let i = 0; i < l.length; i += 2) {
      const ax = l[i] / 100, az = l[i + 1] / 100, bx = l[(i + 2) % l.length] / 100, bz = l[(i + 3) % l.length] / 100, g = h.gecit((ax + bx) / 2, (az + bz) / 2); if (!g || g.d < 0.35 || h.gecitIci(ax, az, bx, bz)) continue;
      this.ekle(ax, az, bx, bz, h.zemin((ax + bx) / 2, (az + bz) / 2) + (g.kapali ? -1.2 : 1));
    }
  }
  // alt: bu yüksekliğin altındakini durdurmaz. kat 1: yalnız yüksekliği bilinen ve alçaktaki kişiyi durdurur
  ekle(ax, az, bx, bz, ust, alt = -1e3, kat = 0) {
    const s = { ax, az, bx, bz, ust, alt, kat, d: 0 };
    for (let i = Math.floor(Math.min(ax, bx) / HUCRE); i <= Math.floor(Math.max(ax, bx) / HUCRE); i++)
      for (let j = Math.floor(Math.min(az, bz) / HUCRE); j <= Math.floor(Math.max(az, bz) / HUCRE); j++) {
        const k = i * 100003 + j; let l = this.iz.get(k); if (!l) this.iz.set(k, l = []); l.push(s);
      }
  }
  // Daireyi duvarların dışına iter. Sonuç: [dx, dz, nx, nz] ya da null
  daire(x, z, r, y = -99) {
    this.damga++;
    let ox = 0, oz = 0, nx = 0, nz = 0, var_ = false;
    for (let tur = 0; tur < 2; tur++) {
      const cx = x + ox, cz = z + oz;
      for (let i = Math.floor((cx - r) / HUCRE); i <= Math.floor((cx + r) / HUCRE); i++)
        for (let j = Math.floor((cz - r) / HUCRE); j <= Math.floor((cz + r) / HUCRE); j++) {
          const l = this.iz.get(i * 100003 + j); if (!l) continue;
          for (const s of l) {
            if (y > s.ust || (y === -99 ? s.kat : y < s.alt)) continue;
            const dx = s.bx - s.ax, dz = s.bz - s.az, px = x + ox - s.ax, pz = z + oz - s.az;
            const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz)));
            const qx = px - dx * t, qz = pz - dz * t, d2 = qx * qx + qz * qz;
            if (d2 >= r * r || d2 < 1e-9) continue;
            const d = Math.sqrt(d2), it = (r - d) / d;
            ox += qx * it; oz += qz * it; nx += qx / d; nz += qz / d; var_ = true;
          }
        }
    }
    if (!var_) return null;
    const L = Math.hypot(nx, nz) || 1;
    return [ox, oz, nx / L, nz / L];
  }
  // İki nokta arasında duvar var mı? İlk çarpma oranını (0-1) verir, yoksa 1.
  isin(ax, ay, az, bx, by, bz) {
    let en = 1; this.damga++;
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (HUCRE / 3)));
    for (let k = 0; k <= n; k++) {
      const l = this.iz.get(Math.floor((ax + (bx - ax) * k / n) / HUCRE) * 100003 + Math.floor((az + (bz - az) * k / n) / HUCRE)); if (!l) continue;
      for (const s of l) {
        if (s.d === this.damga) continue; s.d = this.damga;
        const rx = bx - ax, rz = bz - az, sx = s.bx - s.ax, sz = s.bz - s.az, c = rx * sz - rz * sx; if (Math.abs(c) < 1e-9) continue;
        const t = ((s.ax - ax) * sz - (s.az - az) * sx) / c, u = ((s.ax - ax) * rz - (s.az - az) * rx) / c;
        if (t > 0 && t < en && u >= 0 && u <= 1 && ay + (by - ay) * t < s.ust && ay + (by - ay) * t > s.alt) en = t;
      }
    }
    return en;
  }
}
