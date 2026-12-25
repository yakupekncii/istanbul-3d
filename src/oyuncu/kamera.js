// Arkadan takip eden kamera. Fareyle serbest bakış, duvara girmez.
import * as THREE from 'three/webgpu';
import { fare } from './girdi.js';
const yak = THREE.MathUtils.damp, kis = THREE.MathUtils.clamp;
export class Kamera {
  constructor(kam, harita, carp) { this.k = kam; this.h = harita; this.c = carp; this.yon = 0; this.eg = 0.2; this.uz = 6; this.zoom = 1; this.g = 6; this.hedef = new THREE.Vector3(); this.ilk = true; this.titre = 0; }
  _koy(H, ox, oz, dx, dz, dy, p, G, t0, dt) { // güvertede: tentenin altında kal
    const T = G.tente(p.gz); let Y = H.y + dy * this.g; if (T !== null) Y = Math.min(Y, T + t0 - 0.28); Y = Math.max(Y, G.y + t0 + 0.35); this.k.position.set(ox + dx * this.g, Y, oz + dz * this.g); this.k.lookAt(ox, H.y + 0.12, oz); if (Math.abs(this.k.fov - 56) > 0.02) { this.k.fov = yak(this.k.fov, 56, 4, dt); this.k.updateProjectionMatrix(); }
  }
  izle(dt, p, yon, hiz, arac, serbest = 2) {
    const t = performance.now() / 1000; this.yon -= fare.dx * 0.0026; this.eg = kis(this.eg + fare.dy * 0.0022, -0.32, 1.25); fare.dx = fare.dy = 0;
    if (fare.teker) { this.zoom = kis(this.zoom * Math.pow(1.1, fare.teker), 0.6, 2.4); fare.teker = 0; }
    if (arac && t - fare.son > serbest) { // bir süre sonra aracın arkasına dön
      let d = (yon - this.yon + Math.PI * 5) % (Math.PI * 2) - Math.PI; const g = 1 - Math.exp(-(1.2 + Math.min(3.2, Math.abs(hiz) * 0.16)) * dt); if (hiz > -1) this.yon += d * g; this.eg = yak(this.eg, 0.155, 1.5, dt);
    }
    const y = arac ? 1.15 : 1.5, uz = (arac ? 6.3 + Math.min(1.9, Math.abs(hiz) * 0.035) : 3.1) * this.zoom, H = this.hedef;
    if (this.ilk) { H.set(p.x, p.y + y, p.z); this.ilk = false; } else { H.x = p.x; H.z = p.z; H.y = yak(H.y, p.y + y, 13, dt); }
    const ce = Math.cos(this.eg), dx = -Math.sin(this.yon) * ce, dz = -Math.cos(this.yon) * ce, dy = Math.sin(this.eg);
    const om = arac ? 0 : 0.42, ox = H.x - Math.cos(this.yon) * om, oz = H.z + Math.sin(this.yon) * om; // yürürken hafif omuz üstü
    const o = this.c.isin(ox, H.y, oz, ox + dx * (uz + 0.5), H.y + dy * (uz + 0.5), oz + dz * (uz + 0.5)), u = Math.max(0.7, Math.min(uz, o * (uz + 0.5) - 0.45));
    this.g = u < this.g ? yak(this.g, u, 30, dt) : yak(this.g, u, 4, dt);
    const x = ox + dx * this.g, z = oz + dz * this.g; let Y = H.y + dy * this.g; const ze = Math.max(0, this.h.yuzey(x, z, p.y)); Y = Math.max(Y, ze + 0.45); if (this.h.altta(p.x, p.z, p.y) !== null) { const kp = this.h.kopru(x, z); if (kp !== null) Y = Math.min(Y, kp - 1.75); } const gc = this.h.gecit(x, z); if (gc?.kapali && p.y < this.h.zemin(x, z) - 1.6) Y = Math.min(Y, this.h.zemin(x, z) - 1.35);
    const tv = arac ? null : this.h.carsiTavan(p.x, p.z); if (tv !== null) Y = Math.min(Y, (this.h.carsiTavan(x, z) ?? tv) - 0.35);
    if (p.gemi) { const { v, G } = p.gemi, S = Math.sin(v.a), C = Math.cos(v.a), yer = (X, Z) => [(X - v.x) * C - (Z - v.z) * S, (X - v.x) * S + (Z - v.z) * C], [lx, lz] = yer(ox, oz), [ux, uz_] = yer(ox + dx, oz + dz), t0 = p.y - p.gy - G.y, L = G.isin(lx, H.y - t0, lz, ux - lx, dy, uz_ - lz, this.g + 0.3) - 0.3; if (L < this.g) this.g = Math.max(0.5, L); return this._koy(H, ox, oz, dx, dz, dy, p, G, t0, dt); }
    this.titre = Math.max(0, this.titre - dt * 2.4); const s = this.titre * 0.1; this.k.position.set(x + (Math.random() - 0.5) * s, Y + (Math.random() - 0.5) * s, z + (Math.random() - 0.5) * s);
    this.k.lookAt(H.x + (ox - H.x), H.y + 0.12, H.z + (oz - H.z));
    const f = (arac ? 56 : 52) + (arac ? Math.min(16, Math.abs(hiz) * 0.34) : 0); if (Math.abs(f - this.k.fov) > 0.02) { this.k.fov = yak(this.k.fov, f, 4, dt); this.k.updateProjectionMatrix(); }
  }
}
