// Araba: yolu tutan ama el freniyle kayan, yokuşu hisseden sürüş.
import * as THREE from 'three/webgpu';
import { Yigin } from '../dunya/yigin.js';
import { TIPLER } from '../trafik/arac-model.js';

const TIP = 'sedan', RENK = [0.3, 0.012, 0.012], DING = 2.8, YARI = 0.325, EN_HIZ = 58, YAPIS = 11.5;
const kis = THREE.MathUtils.clamp, yak = THREE.MathUtils.damp;

export class Araba {
  constructor(paket, harita, carp) {
    Object.assign(this, { h: harita, c: carp });
    this.kok = new THREE.Group(); this.kasa = new THREE.Group(); this.kok.add(this.kasa);
    this.x = this.z = this.y = 0; this.yon = 0; this.vx = this.vz = this.vy = 0; this.don = 0; this.dir = 0; this.devir = 0.2; this.vites = 1; this.havada = false;
    this.yatis = this.kalkis = 0; this.yalpa = this.dalis = 0; this.carpma = 0; this.kayma = 0; this.guvenli = [0, 0, 0]; this.suda = 0;
    this._kur(paket);
  }
  _kur(paket) { // trafikteki sedanın aynısı, kendi rengi ve plakasıyla
    const T = TIPLER[TIP], bir = new THREE.Matrix4(), tek = (g, ana) => { const y = new Yigin(g, paket.mat, 1, true); y.koyM(bir, ...RENK, 0); y.bitir(); ana.add(y.m); return y; };
    const g = paket.geo[TIP].clone(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) if (u.getX(i) > 5) u.setY(i, u.getY(i) + 0.5); // plaka: 34 IST 3453
    this.govde = tek(g, this.kasa); this.teker = [];
    for (const z of T.aks) for (const s of [-1, 1]) { const dis = new THREE.Group(), ic = new THREE.Group(), t = tek(paket.teker[T.tek].clone(), ic); if (s < 0) t.m.rotation.y = Math.PI; t.m.scale.setScalar(T.r); dis.position.set(s * T.iz, T.r, z); dis.add(ic); this.kok.add(dis); this.teker.push({ dis, ic, on: z > 0 }); }
  }
  koy(x, z, yon) { Object.assign(this, { x, z, yon, y: this.h.ayak(x, z), vx: 0, vz: 0, vy: 0, don: 0, suda: 0 }); this.guvenli = [x, z, yon]; }
  get hiz() { return this.vx * Math.sin(this.yon) + this.vz * Math.cos(this.yon); }

  adim(dt, g) { // g: {x, gaz, fren, el}
    const s = Math.sin(this.yon), c = Math.cos(this.yon);
    let ileri = this.vx * s + this.vz * c, yan = this.vx * -c + this.vz * s; // yan: sağa artı
    const V = Math.abs(ileri), h = this.h;
    const yOn = h.ayak(this.x + s * 1.4, this.z + c * 1.4, this.y), yAr = h.ayak(this.x - s * 1.4, this.z - c * 1.4, this.y), zem = Math.max(h.ayak(this.x, this.z, this.y) - 0.13, (yOn + yAr) / 2);
    // direksiyon: hızlandıkça yumuşar
    const enD = 0.62 / (1 + Math.pow(V / 13, 1.35)); this.dir = yak(this.dir, g.x * enD, g.x ? 7 : 11, dt);
    let iv = 0;
    if (!this.havada) {
      // motor ve fren
      const geri = ileri < 0.8 && g.fren > 0 && g.gaz === 0;
      if (g.gaz && ileri > -0.8) iv += g.gaz * 8.6 * Math.max(0, 1 - Math.pow(V / EN_HIZ, 1.6)) * (g.el > 0.5 ? 0.35 : 1);
      if (g.gaz && ileri <= -0.8) iv += 13 * g.gaz;
      if (g.fren) iv += geri ? -4.6 * g.fren * Math.max(0, 1 - V / 11) : -13.5 * g.fren;
      if (g.el > 0.5) iv -= Math.sign(ileri) * Math.min(6.5, V / dt);
      iv -= ileri * 0.055 + Math.sign(ileri) * Math.min(0.28, V / dt); if (!g.gaz && !g.fren) iv -= ileri * 0.12;
      iv -= 9.81 * (yOn - yAr) / 2.8 * (V < 0.4 && !g.gaz && !g.fren ? 0 : 0.85); // yokuş
      ileri += iv * dt; if (V < 0.25 && !g.gaz && !g.fren) ileri = 0;
      // yanal tutuş: lastiğin tuttuğu kadar
      const tut = YAPIS * (g.el > 0.5 ? 0.36 : 1 - 0.3 * Math.min(1, Math.abs(yan) / 7)), dv = kis(-yan, -tut * dt, tut * dt); yan += dv; this.kayma = yak(this.kayma, Math.min(1, Math.max(0, Math.abs(yan) - 1.1) / 5), 9, dt);
      // dönüş: tekerlek açısının istediği, ama yol tutuşunun izin verdiği kadar
      const iste = ileri * Math.tan(this.dir) / DING, sinir = (g.el > 0.5 ? 17 : YAPIS) / Math.max(3, V); this.don = yak(this.don, kis(iste, -sinir, sinir), g.el > 0.5 ? 3.2 : 9, dt);
    } else this.kayma = 0;
    this.yon -= this.don * dt;
    // Yön değişti, hız vektörü kaldığı yerde: kayma kendiliğinden doğar
    const vx = ileri * s - yan * c, vz = ileri * c + yan * s; this.vx = vx; this.vz = vz;
    const ex = this.x, ez = this.z; this.x += vx * dt; this.z += vz * dt;
    // duvarlar
    this.carpma = Math.max(0, this.carpma - dt * 2); const S = Math.sin(this.yon), C = Math.cos(this.yon);
    for (const o of [1.45, 0, -1.45]) {
      const r = this.c.daire(this.x + S * o, this.z + C * o, 0.95, this.y + 0.5); if (!r) continue; this.x += r[0]; this.z += r[1];
      const vn = this.vx * r[2] + this.vz * r[3]; if (vn < 0) { this.vx -= r[2] * vn * 1.22; this.vz -= r[3] * vn * 1.22; this.vx *= 0.985; this.vz *= 0.985; if (vn < -2.5) this.carpma = Math.min(1, -vn / 14); this.don += (o * (C * r[2] - S * r[3])) * vn * 0.05; }
    }
    if (this.trafik) for (const o of [1.45, 0, -1.45]) { const r = this.trafik.it(this.x + S * o, this.z + C * o, 0.95, this.y); if (!r) continue; this.x += r[0]; this.z += r[1]; const T = r[4], vn = (this.vx - Math.sin(T.a) * T.v) * r[2] + (this.vz - Math.cos(T.a) * T.v) * r[3]; if (vn < 0) { this.vx -= r[2] * vn * 0.8; this.vz -= r[3] * vn * 0.8; if (vn < -1.5) { T.sars = 3; this.carpma = Math.min(1, -vn / 12); T.x -= r[2] * 0.12; T.z -= r[3] * 0.12; } } }
    // Dar köşede iki duvar birbirine iterse öbür tarafa geçme: geri dön ve dur
    if (this.c.isin(ex, this.y + 0.5, ez, this.x, this.y + 0.5, this.z) < 1) { this.x = ex; this.z = ez; this.vx *= -0.2; this.vz *= -0.2; }
    this.x = kis(this.x, h.x0 + 30, h.x1 - 30); this.z = kis(this.z, h.z0 + 30, h.z1 - 30);
    // düşey
    if (this.y > zem + 0.12 || (this.havada && this.vy > 0)) { this.vy -= 9.81 * dt; this.y += this.vy * dt; this.havada = this.y > zem; } else this.havada = false;
    if (!this.havada) { const yeni = zem; this.vy = kis((yeni - this.y) / dt, -9, Math.max(0, ileri * (yOn - yAr) / 2.8) + 0.4); if (this.y < yeni || this.y - yeni < 0.12) this.y = yeni; }
    if (this.y < -0.4) { this.suda += dt; this.vx *= 1 - 2 * dt; this.vz *= 1 - 2 * dt; } else { this.suda = 0; if (!this.havada && h.kiyiya(this.x, this.z) > 6 && V > 1 && h.yolBul(this.x, this.z, 0, 5)) this.guvenli = [this.x, this.z, this.yon]; }
    // gövde yaylanması
    const im = (iv || 0); this.dalis = yak(this.dalis, kis(-im * 0.0038, -0.035, 0.05), 7, dt); this.yalpa = yak(this.yalpa, kis(this.don * ileri * 0.0052, -0.07, 0.07), 6, dt);
    this.ileri = ileri; this.iv = iv;
    const kms = Math.abs(ileri) * 3.6, vt = [0, 42, 74, 112, 152, 999]; let vi = 1; while (kms > vt[vi]) vi++; this.vites = ileri < -0.5 ? -1 : vi; const alt = vt[vi - 1] * 0.62, ust = vi === 5 ? 215 : vt[vi]; this.devir = yak(this.devir, kis(0.18 + 0.8 * (kms - alt) / (ust - alt), 0.16, 1), 9, dt);
  }

  ciz(dt, frende, geceMi) {
    const h = this.h, S = Math.sin(this.yon), C = Math.cos(this.yon), Y = (f, y) => { const v = h.ayak(this.x + S * f - C * y, this.z + C * f + S * y, this.y); return v < -1 ? this.y : v; };
    if (!this.havada && this.y > -0.3) { const on = (Y(1.45, 0.8) + Y(1.45, -0.8)) / 2, ar = (Y(-1.45, 0.8) + Y(-1.45, -0.8)) / 2, sa = (Y(1.45, 0.8) + Y(-1.45, 0.8)) / 2, so = (Y(1.45, -0.8) + Y(-1.45, -0.8)) / 2; this.kalkis = yak(this.kalkis, Math.atan2(on - ar, 2.9), 14, dt); this.yatis = yak(this.yatis, Math.atan2(so - sa, 1.6), 14, dt); }
    this.kok.position.set(this.x, this.y + 0.015, this.z); this.kok.rotation.set(-this.kalkis, this.yon, this.yatis, 'YXZ');
    this.kasa.rotation.set(this.dalis, 0, -this.yalpa);
    for (const t of this.teker) { t.ic.rotation.x += (this.ileri || 0) / YARI * dt; if (t.on) t.dis.rotation.y = -this.dir; }
    this.govde.ek.array[3] = frende ? 0.5 : 0; this.govde.ek.needsUpdate = true; // fren lambası
    if (this.isik) this.isik.intensity = geceMi ? 420 : 0;
  }
  isikEkle() { const l = new THREE.SpotLight(0xfff0d8, 0, 75, 0.62, 0.65, 1.7); l.position.set(0, 0.68, 2.4); l.target.position.set(0, -0.6, 18); this.kasa.add(l, l.target); this.isik = l; }
}
